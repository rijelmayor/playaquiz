-- DRAFT: review and apply on a separate PlayAQuiz test database first.
-- No existing rows or policies are modified by this function.
-- This improves atomic persistence, not full authorization: the legacy
-- public table policies and client-reported timing must be hardened separately.
BEGIN;

CREATE OR REPLACE FUNCTION public.paq_save_self_paced_answer(
  p_player_id uuid,
  p_player_token uuid,
  p_question_id uuid,
  p_chosen_option integer,
  p_elapsed_ms integer
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
  player_row public.players%ROWTYPE;
  question_row public.questions%ROWTYPE;
  existing_answer public.answers%ROWTYPE;
  expected_question_id uuid;
  question_count integer;
  next_index integer;
  earned integer;
  correct boolean;
  room_status text;
BEGIN
  IF p_player_id IS NULL OR p_player_token IS NULL OR p_question_id IS NULL
     OR p_chosen_option IS NULL OR p_chosen_option NOT BETWEEN 0 AND 3
     OR p_elapsed_ms IS NULL OR p_elapsed_ms < 0 THEN
    RAISE EXCEPTION 'Invalid answer request';
  END IF;

  SELECT * INTO player_row FROM public.players
    WHERE id = p_player_id AND player_token = p_player_token
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player session not verified'; END IF;

  -- An exact retry after a lost network response returns the recorded result.
  SELECT * INTO existing_answer FROM public.answers
    WHERE question_id = p_question_id AND player_id = p_player_id;
  IF FOUND THEN
    IF existing_answer.session_id IS DISTINCT FROM player_row.session_id
       OR existing_answer.chosen_option IS DISTINCT FROM p_chosen_option THEN
      RAISE EXCEPTION 'This question already has a different recorded answer';
    END IF;
    IF coalesce(player_row.current_q_index, 0) < coalesce((
      SELECT ordered.question_number FROM (
        SELECT id, row_number() OVER (ORDER BY created_at ASC NULLS LAST, id ASC) AS question_number
        FROM public.questions WHERE session_id = player_row.session_id
      ) ordered WHERE ordered.id = p_question_id
    ), 2147483647) THEN
      RAISE EXCEPTION 'Legacy answer and progress require administrator review';
    END IF;
    RETURN jsonb_build_object('is_correct', existing_answer.is_correct,
      'points_earned', existing_answer.points_earned, 'score', player_row.score,
      'correct_count', player_row.correct_count, 'next_index', player_row.current_q_index,
      'completed', player_row.completed, 'already_saved', true);
  END IF;

  IF coalesce(player_row.is_eliminated, false) OR coalesce(player_row.completed, false) THEN
    RAISE EXCEPTION 'Player cannot submit another answer';
  END IF;
  SELECT status INTO room_status FROM public.game_sessions WHERE id = player_row.session_id;
  IF room_status IS DISTINCT FROM 'active' THEN RAISE EXCEPTION 'Game is not active'; END IF;

  SELECT count(*) INTO question_count FROM public.questions WHERE session_id = player_row.session_id;
  SELECT id INTO expected_question_id FROM public.questions
    WHERE session_id = player_row.session_id
    ORDER BY created_at ASC NULLS LAST, id ASC
    OFFSET coalesce(player_row.current_q_index, 0) LIMIT 1;
  IF expected_question_id IS DISTINCT FROM p_question_id THEN
    RAISE EXCEPTION 'Question is out of sequence';
  END IF;
  SELECT * INTO STRICT question_row FROM public.questions WHERE id = p_question_id AND session_id = player_row.session_id;
  IF question_row.correct_option IS NULL OR question_row.correct_option NOT BETWEEN 0 AND 3 THEN
    RAISE EXCEPTION 'Question has no valid answer';
  END IF;
  correct := p_chosen_option = question_row.correct_option;
  -- Preserve original speed bonus: min 30%, max 100%, linear over 35 seconds.
  earned := CASE WHEN correct THEN round(
    coalesce(nullif(question_row.points, 0), 100)
    * greatest(0.3::numeric, least(1.0::numeric, 1 - p_elapsed_ms::numeric / 35000))
  )::integer ELSE 0 END;
  next_index := coalesce(player_row.current_q_index, 0) + 1;

  INSERT INTO public.answers(session_id, question_id, player_id, chosen_option,
    is_correct, points_earned, time_taken_ms)
    VALUES (player_row.session_id, p_question_id, p_player_id, p_chosen_option,
      correct, earned, p_elapsed_ms);

  UPDATE public.players SET score = coalesce(score, 0) + earned,
    correct_count = coalesce(correct_count, 0) + CASE WHEN correct THEN 1 ELSE 0 END,
    current_q_index = next_index,
    completed = next_index >= question_count,
    completed_at = CASE WHEN next_index >= question_count THEN now() ELSE completed_at END
    WHERE id = p_player_id AND player_token = p_player_token
    RETURNING * INTO player_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'Progress could not be saved'; END IF;

  RETURN jsonb_build_object('is_correct', correct, 'points_earned', earned,
    'score', player_row.score, 'correct_count', player_row.correct_count,
    'next_index', player_row.current_q_index, 'completed', player_row.completed,
    'already_saved', false);
END;
$$;

REVOKE ALL ON FUNCTION public.paq_save_self_paced_answer(uuid, uuid, uuid, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.paq_save_self_paced_answer(uuid, uuid, uuid, integer, integer) TO anon, authenticated;
COMMIT;

import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PortalShell } from "@/components/shared/PortalShell";
import { QuotationEditForm } from "@/components/shared/QuotationEditForm";
import type { Quotation } from "@/lib/types/database";

export default async function AdminQuotationEditPage({
  params,
  searchParams
}: {
  params: { id: string };
  searchParams?: { postApproval?: string };
}) {
  const supabase = createClient();
  const { data: quotation, error } = await supabase
    .from("quotations")
    .select("*")
    .eq("quotation_id", params.id)
    .single();
  const { data: sessionData } = await supabase.auth.getSession();
  const { data: person } = sessionData.session
    ? await supabase
        .from("users")
        .select("name")
        .eq("auth_id", sessionData.session.user.id)
        .single()
    : { data: null };
  if (error || !quotation) notFound();

  const postApproval =
    searchParams?.postApproval === "1" ||
    searchParams?.postApproval === "true" ||
    quotation.quotation_status === "accepted";

  return (
    <PortalShell
      active="/admin"
      eyebrow="Admin portal"
      title={postApproval ? "Post-approval quotation revision" : "Edit quotation"}
      roleLabel="Owner"
      personName={person?.name ?? "—"}
    >
      <QuotationEditForm
        quotation={quotation as Quotation}
        returnPath="/admin"
        postApproval={postApproval}
      />
    </PortalShell>
  );
}

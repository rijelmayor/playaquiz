# Accounting portal fix

## What was corrected

- Client/job expenses now include the actual production costs stored on `job_orders`:
  - actual materials
  - actual labor
  - actual logistics
- Posted, non-void `accounting_expenses` linked to a job are also included.
- The dashboard `Client/job expenses` card now shows the combined actual client/job cost total.
- Clicking the `Client/job expenses` card opens the Disbursements tab.
- The client expense breakdown is grouped by client, with totals for materials, labor, logistics, posted expenses, and overall client expenses.
- Current cash position now subtracts actual production job costs (plus paid job-linked accounting expenses), instead of only subtracting `accounting_expenses` rows.
- The cash calculation uses the opening-balance period as the starting point. Since production cost totals do not have a single paid date, the job creation date is used as the period anchor for rolled-up production costs.
- No Supabase schema/migration change is required for this fix.

## Files changed

- `app/accounting/page.tsx`
- `components/accounting/AccountingWorkspace.tsx`

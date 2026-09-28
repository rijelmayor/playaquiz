"use client";

/**
 * Admin-only: revise quotations that are already accepted.
 * Use case: client requests a discount after the project is done.
 * Also provides Download PDF + Send via email for those quotations.
 */

import { AdminQuotationActions } from "@/components/admin/AdminQuotationActions";

export interface PostApprovalQuoteRow {
  job_id: string;
  client_name: string;
  job_status: string;
  quotation_id: string;
  project_job_id: string | null;
  version: number | null;
  total: number;
  discount_amount: number;
  quotation_status: string;
  client_email?: string | null;
}

export function PostApprovalQuotationRevision({
  rows
}: {
  rows: PostApprovalQuoteRow[];
}) {
  if (rows.length === 0) {
    return (
      <div className="space-y-1 px-1 py-2 text-xs text-gray-500">
        <p className="font-medium text-gray-600">
          No quotations available for post-approval revision yet.
        </p>
        <p>
          This list comes from quotations that are{" "}
          <span className="font-semibold">accepted</span>, or from jobs whose
          status is already past quoted (approved, in production, installed,
          paid, closed). Approve a quotation from the job detail first, then
          reopen this panel.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white">
      <div className="border-b border-gray-200 px-4 py-3">
        <p className="text-sm font-semibold text-gray-800">
          Post-approval quotation revision
        </p>
        <p className="mt-0.5 text-[11px] text-gray-500">
          Download or email the current PDF, or revise the accepted quotation
          (e.g. post-project discount). Saving creates a new version; the
          previous one stays superseded for audit history. Contract total
          (quoted_value / final_value) updates to the new total on save.
        </p>
      </div>
      <div className="divide-y divide-gray-100">
        {rows.map((row) => (
          <div
            key={row.quotation_id}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
          >
            <div>
              <p className="text-sm font-medium text-gray-900">
                {row.client_name}
              </p>
              <p className="text-xs text-gray-500">
                {row.project_job_id ?? row.quotation_id.slice(0, 8).toUpperCase()}
                {row.version != null ? ` · v${row.version}` : ""}
                {" · "}
                ₱
                {Number(row.total).toLocaleString("en-PH", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2
                })}
                {Number(row.discount_amount) > 0
                  ? ` (discount ₱${Number(row.discount_amount).toLocaleString("en-PH", { minimumFractionDigits: 2 })})`
                  : ""}
                {" · "}
                <span className="uppercase tracking-wide text-gray-400">
                  {row.quotation_status} · job {row.job_status}
                </span>
              </p>
            </div>
            <AdminQuotationActions
              quotationId={row.quotation_id}
              defaultEmail={row.client_email ?? null}
              editHref={`/admin/quotations/${row.quotation_id}/edit?postApproval=1`}
              showEdit
              editLabel="Revise / apply discount"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

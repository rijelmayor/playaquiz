"use client";

/**
 * Admin Download PDF + Send via email for any quotation by id.
 * Fetches the full quotation + settings at click time so callers
 * only need quotation_id (and optional default email).
 */

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

async function fetchImageBytes(url: string): Promise<Uint8Array | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return new Uint8Array(await res.arrayBuffer());
  } catch {
    return null;
  }
}

export function AdminQuotationActions({
  quotationId,
  defaultEmail = null,
  editHref,
  showEdit = true,
  editLabel = "Edit / Revise"
}: {
  quotationId: string;
  defaultEmail?: string | null;
  editHref?: string;
  showEdit?: boolean;
  editLabel?: string;
}) {
  const supabase = createClient();
  const [downloading, setDownloading] = useState(false);
  const [sending, setSending] = useState(false);
  const [showEmail, setShowEmail] = useState(false);
  const [email, setEmail] = useState(defaultEmail ?? "");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);

  async function buildPdfBytes() {
    const { data: quotation, error: qErr } = await supabase
      .from("quotations")
      .select("*")
      .eq("quotation_id", quotationId)
      .single();

    if (qErr || !quotation) {
      throw new Error(qErr?.message ?? "Quotation not found.");
    }

    const { data: job } = await supabase
      .from("jobs")
      .select("job_name, clients(name, contact, email, location)")
      .eq("job_id", quotation.job_id)
      .maybeSingle();

    const { data: settings } = await supabase
      .from("quotation_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    const { buildQuotationPdfBytes } = await import(
      "@/lib/quotation/buildQuotationPdf"
    );

    const logoResponse = await fetch("/dwlogo.jpg");
    const logoBytes = logoResponse.ok
      ? new Uint8Array(await logoResponse.arrayBuffer())
      : undefined;

    let gcashQrBytes: Uint8Array | undefined;
    if (settings?.gcash_qr_url) {
      const qr = await fetchImageBytes(settings.gcash_qr_url);
      if (qr) gcashQrBytes = qr;
    }

    const created = new Date(quotation.created_at);
    const valid = quotation.valid_until
      ? new Date(quotation.valid_until)
      : new Date(
          created.getTime() + (quotation.valid_days ?? 15) * 86400000
        );

    const client = (job as any)?.clients;
    const jobName =
      (job as any)?.job_name?.trim() ||
      quotation.job_name?.trim() ||
      "Signage Project";

    const bytes = await buildQuotationPdfBytes({
      companyName:
        settings?.company_name ?? "Delight Works Advertising Signages",
      companyAddress:
        settings?.company_address ??
        "2nd Flr, Unit 15, Ellen's Bldg, Jasmin St., Capitol Site, Cebu City",
      companyContact:
        settings?.company_contact ??
        "09569934866/09329848552/09205102720",
      socialMediaAccount: settings?.social_media_account,
      emailAddress: settings?.email_address,
      website: settings?.website,
      logoBytes,
      dateCreated: formatDate(quotation.created_at),
      validUntil: valid.toLocaleDateString("en-PH", {
        year: "numeric",
        month: "short",
        day: "numeric"
      }),
      customerName: client?.name ?? quotation.customer_name ?? "—",
      customerContact: client?.contact ?? quotation.customer_contact ?? null,
      customerEmail: client?.email ?? quotation.customer_email ?? null,
      customerLocation: client?.location ?? quotation.customer_location ?? null,
      projectJobId:
        quotation.project_job_id ??
        quotation.quotation_id.slice(0, 8).toUpperCase(),
      jobName,
      version: quotation.version ?? 1,
      items: quotation.items ?? [],
      servicesNote:
        quotation.services_note ?? settings?.services_note ?? "",
      terms: quotation.terms ?? settings?.terms ?? "",
      additionalNotes: quotation.additional_notes,
      validDays: quotation.valid_days ?? settings?.valid_days ?? 15,
      discountType: quotation.discount_type ?? "none",
      discountValue: Number(quotation.discount_value) || 0,
      discountAmount: Number(quotation.discount_amount) || 0,
      taxEnabled: Boolean(quotation.tax_enabled),
      taxRate: Number(quotation.tax_rate) || 0,
      taxAmount: Number(quotation.tax_amount) || 0,
      otherCharges: Number(quotation.other_charges) || 0,
      otherChargesNote: quotation.other_charges_note,
      paymentTerms: quotation.payment_terms ?? "50_50",
      bankName: settings?.bank_name,
      bankAccountName: settings?.bank_account_name,
      bankAccountNumber: settings?.bank_account_number,
      gcashNumber: settings?.gcash_number,
      gcashAccountName: settings?.gcash_account_name,
      gcashQrBytes
    });

    return {
      bytes,
      fileName: `quotation-${
        quotation.project_job_id ?? quotation.quotation_id.slice(0, 8)
      }-v${quotation.version ?? 1}.pdf`,
      quotation
    };
  }

  async function downloadPdf() {
    if (lock.current) return;
    lock.current = true;
    setDownloading(true);
    setError(null);
    try {
      const { bytes, fileName } = await buildPdfBytes();
      const blob = new Blob([bytes as BlobPart], {
        type: "application/pdf"
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err?.message ?? "Couldn't generate the PDF.");
    } finally {
      setDownloading(false);
      lock.current = false;
    }
  }

  async function sendEmail() {
    if (!email.trim()) {
      setError("Enter a recipient email address.");
      return;
    }
    if (lock.current) return;
    lock.current = true;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/quotations/${quotationId}/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          body?.error ?? body?.message ?? "Failed to send email."
        );
      }
      setStatus(`Sent to ${email.trim()} just now`);
      setShowEmail(false);
    } catch (err: any) {
      setError(err?.message ?? "Failed to send email.");
    } finally {
      setSending(false);
      lock.current = false;
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={downloadPdf}
        disabled={downloading}
        className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:border-cyan-500 disabled:opacity-50"
      >
        {downloading ? "Preparing…" : "Download PDF"}
      </button>

      <button
        type="button"
        onClick={() => setShowEmail((v) => !v)}
        className="rounded-md bg-[#0784c8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#006da9]"
      >
        {status ? "Resend email" : "Send via email"}
      </button>

      {showEdit && editHref && (
        <a
          href={editHref}
          className="rounded-md border border-cyan-600/40 bg-cyan-50 px-3 py-1.5 text-xs font-semibold text-[#087eb9]"
        >
          {editLabel}
        </a>
      )}

      {status && !showEmail && (
        <span className="text-[11px] text-gray-500">{status}</span>
      )}

      {showEmail && (
        <div className="flex w-full flex-wrap items-center gap-1.5">
          <input
            type="email"
            placeholder="client@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-w-0 flex-1 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs sm:w-56 sm:flex-none"
          />
          <button
            type="button"
            onClick={sendEmail}
            disabled={sending}
            className="rounded-md bg-[#0784c8] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            {sending ? "Sending…" : "Send"}
          </button>
        </div>
      )}

      {error && <p className="w-full text-[11px] text-red-600">{error}</p>}
    </div>
  );
}

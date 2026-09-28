"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

const CATEGORIES = [
  { value: "office", label: "Office / general" },
  { value: "utilities", label: "Utilities" },
  { value: "rent", label: "Rent" },
  { value: "supplies", label: "Supplies" },
  { value: "transport", label: "Transport" },
  { value: "payroll", label: "Payroll / wages" },
  { value: "marketing", label: "Marketing" },
  { value: "other", label: "Other" }
];

/**
 * Admin-side office/general expense recording — same `accounting_expenses`
 * table the Accounting portal uses, so records stay in one place.
 */
export function AdminExpenseRecorder({ adminId }: { adminId: string }) {
  const supabase = createClient();
  const router = useRouter();
  const actionLock = useRef(false);
  const today = new Date().toISOString().slice(0, 10);

  const empty = () => ({
    category: "office",
    description: "",
    payee: "",
    amount: "",
    reference_no: "",
    expense_date: today
  });

  const [form, setForm] = useState(empty());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function save() {
    if (actionLock.current) return;
    setError("");
    setSuccess("");

    if (!form.description.trim()) {
      setError("Please enter a description.");
      return;
    }
    if (!Number.isFinite(Number(form.amount)) || Number(form.amount) <= 0) {
      setError("Please enter an amount greater than ₱0.00.");
      return;
    }
    if (!form.expense_date) {
      setError("Please select the expense date.");
      return;
    }
    if (!adminId) {
      setError("Admin user id is missing — sign in again.");
      return;
    }

    actionLock.current = true;
    setBusy(true);

    const payload = {
      category: form.category,
      description: form.description.trim(),
      payee: form.payee.trim() || null,
      amount: Number(form.amount),
      reference_no: form.reference_no.trim() || null,
      expense_date: form.expense_date,
      created_by: adminId,
      status: "paid"
    };

    const result = await supabase.from("accounting_expenses").insert(payload);

    actionLock.current = false;
    setBusy(false);

    if (result.error) {
      setError(`Unable to record expense: ${result.error.message}`);
      return;
    }

    setSuccess("Expense recorded. It will appear in Accounting → Disbursements.");
    setForm(empty());
    router.refresh();
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Record expense</h2>
          <p className="mt-0.5 text-[11px] text-gray-500">
            Office and general spending — same ledger as the Accounting portal.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-[11px] font-medium text-gray-500">
          Category
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900"
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-[11px] font-medium text-gray-500">
          Expense date
          <input
            type="date"
            value={form.expense_date}
            onChange={(e) => setForm({ ...form, expense_date: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900"
          />
        </label>

        <label className="block text-[11px] font-medium text-gray-500 sm:col-span-2">
          Description
          <input
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="What was this expense for?"
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900"
          />
        </label>

        <label className="block text-[11px] font-medium text-gray-500">
          Payee
          <input
            value={form.payee}
            onChange={(e) => setForm({ ...form, payee: e.target.value })}
            placeholder="Vendor / recipient"
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900"
          />
        </label>

        <label className="block text-[11px] font-medium text-gray-500">
          Amount (₱)
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            placeholder="0.00"
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900"
          />
        </label>

        <label className="block text-[11px] font-medium text-gray-500 sm:col-span-2">
          Reference no.
          <input
            value={form.reference_no}
            onChange={(e) => setForm({ ...form, reference_no: e.target.value })}
            placeholder="OR / receipt / check no. (optional)"
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900"
          />
        </label>
      </div>

      {error && (
        <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}
      {success && (
        <p className="mt-3 rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          {success}
        </p>
      )}

      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="rounded-xl bg-gray-900 px-4 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save expense"}
        </button>
      </div>
    </div>
  );
}

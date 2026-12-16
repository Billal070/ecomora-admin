"use client";

import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/admin/Toast";
import {
  AdminEmpty,
  AdminError,
  AdminPageHeader,
  ConfirmDialog,
  StatusPill,
} from "@/components/admin/ui";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  adminReviewWithdrawal,
  fetchAdminWithdrawals,
  type AdminWithdrawalRow,
} from "@/lib/supabase/admin";
import { formatDateTime, formatUSDT, toNumber } from "@/lib/format";

type Filter = "pending" | "approved" | "paid" | "rejected" | "all";
type Action = "approve" | "reject" | "paid";

const FILTERS: Filter[] = ["pending", "approved", "paid", "rejected", "all"];

const METHOD_LABEL: Record<string, string> = {
  usdt_trc20: "USDT (TRC20)",
  binance_id: "Binance ID",
  binance_email: "Binance Email",
};

export default function AdminWithdrawalsPage() {
  const { push } = useToast();
  const [rows, setRows] = useState<AdminWithdrawalRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>("pending");
  const [action, setAction] = useState<{ row: AdminWithdrawalRow; action: Action } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      if (!isSupabaseConfigured()) return;
      const data = await fetchAdminWithdrawals(createClient());
      setRows(data);
      setFailed(false);
    } catch {
      setRows([]);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function confirm(note: string) {
    if (!action) return;
    setBusy(true);
    try {
      await adminReviewWithdrawal(createClient(), action.row.id, action.action, note);
      push(
        action.action === "paid"
          ? "Withdrawal marked paid and debited."
          : action.action === "approve"
            ? "Withdrawal approved."
            : "Withdrawal rejected.",
        action.action === "reject" ? "info" : "success"
      );
      setAction(null);
      await load();
    } catch (e) {
      const message = String((e as { message?: string } | null)?.message ?? "");
      push(
        message.includes("insufficient_balance")
          ? "Customer balance is too low for this payout."
          : message.includes("invalid_status") || message.includes("already_final")
            ? "This request can no longer change that way."
            : "Could not update the request.",
        "error"
      );
    } finally {
      setBusy(false);
    }
  }

  const visible = (rows ?? []).filter((row) => filter === "all" || row.status === filter);
  const counts = Object.fromEntries(
    FILTERS.map((key) => [key, (rows ?? []).filter((row) => key === "all" || row.status === key).length])
  ) as Record<Filter, number>;

  const dialogCopy = (() => {
    if (!action) return { title: "", description: "" };
    const amount = formatUSDT(toNumber(action.row.amount));
    if (action.action === "approve") {
      return {
        title: "Approve withdrawal",
        description: `Marks ${amount} as approved for #${action.row.member_no ?? "—"}. Pay the customer, then mark it paid.`,
      };
    }
    if (action.action === "paid") {
      return {
        title: "Mark as paid",
        description: `Writes a −${amount} withdrawal entry to the ledger and completes the request. Only do this after the payout is sent.`,
      };
    }
    return {
      title: "Reject withdrawal",
      description: `Closes the request and releases the reserved ${amount}. No ledger entry is written.`,
    };
  })();

  return (
    <div>
      <AdminPageHeader
        title="Withdrawals"
        subtitle="Approve, pay or reject payout requests. Marking paid debits the ledger."
      />

      {failed ? <AdminError message="Could not load withdrawals. Please refresh." /> : null}

      <div className="mb-4 flex gap-1.5 overflow-x-auto rounded-2xl border border-line/70 bg-card/70 p-1.5 sm:w-fit">
        {FILTERS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            aria-pressed={filter === key}
            className={`whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold capitalize transition-all ${
              filter === key ? "bg-navy text-white shadow-md shadow-navy/20 dark:bg-primary dark:shadow-primary/25" : "text-slate hover:text-navy"
            }`}
          >
            {key} ({counts[key]})
          </button>
        ))}
      </div>

      {rows === null ? (
        <div className="space-y-2" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-card/70 shadow-card animate-pulse-soft" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <AdminEmpty
          title={filter === "all" ? "No withdrawals yet" : `No ${filter} withdrawals`}
          desc="Payout requests will appear as soon as customers submit them."
        />
      ) : (
        <ul className="space-y-2.5">
          {visible.map((row) => (
            <li
              key={row.id}
              className="rounded-2xl border border-line/60 bg-card/90 p-4 shadow-card backdrop-blur-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-base font-extrabold text-navy">{formatUSDT(toNumber(row.amount))}</p>
                    <span className="rounded-full bg-pale px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate">
                      {METHOD_LABEL[row.method] ?? row.method}
                    </span>
                    <StatusPill status={row.status} />
                  </div>
                  <p className="mt-1 truncate text-xs font-semibold text-slate">
                    #{row.member_no ?? "—"} · {row.user_name ?? "Unnamed"} · {row.user_email ?? "—"}
                  </p>
                  <p className="mt-0.5 break-all font-mono text-[11px] text-slate/90">{row.destination}</p>
                  <p className="mt-0.5 text-[11px] text-slate/80">{formatDateTime(row.created_at)}</p>
                  {row.admin_note ? (
                    <p className="mt-1 text-[11px] italic text-slate">Note: {row.admin_note}</p>
                  ) : null}
                </div>

                {row.status === "pending" || row.status === "approved" ? (
                  <div className="flex flex-wrap gap-2">
                    {row.status === "pending" ? (
                      <button
                        type="button"
                        onClick={() => setAction({ row, action: "approve" })}
                        className="rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-primary/25 transition-opacity hover:opacity-90"
                      >
                        Approve
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setAction({ row, action: "paid" })}
                      className="rounded-xl bg-accent px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-accent/25 transition-opacity hover:opacity-90"
                    >
                      Mark paid
                    </button>
                    <button
                      type="button"
                      onClick={() => setAction({ row, action: "reject" })}
                      className="rounded-xl bg-red-500/10 px-3.5 py-2 text-xs font-bold text-red-500 transition-colors hover:bg-red-500/15"
                    >
                      Reject
                    </button>
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={action !== null}
        title={dialogCopy.title}
        description={dialogCopy.description}
        confirmLabel={action?.action === "paid" ? "Mark paid" : action?.action === "approve" ? "Approve" : "Reject"}
        tone={action?.action === "reject" ? "danger" : action?.action === "paid" ? "accent" : "primary"}
        noteLabel="Admin note (optional)"
        notePlaceholder="Payout reference or reason"
        busy={busy}
        onCancel={() => setAction(null)}
        onConfirm={confirm}
      />
    </div>
  );
}


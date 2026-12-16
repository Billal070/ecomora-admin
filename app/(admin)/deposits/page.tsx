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
  adminReviewDeposit,
  fetchAdminDeposits,
  type AdminDepositRow,
} from "@/lib/supabase/admin";
import { formatDateTime, formatUSDT, shortHash, toNumber } from "@/lib/format";

type Filter = "pending" | "approved" | "rejected" | "all";

const FILTERS: Filter[] = ["pending", "approved", "rejected", "all"];

export default function AdminDepositsPage() {
  const { push } = useToast();
  const [rows, setRows] = useState<AdminDepositRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>("pending");
  const [action, setAction] = useState<{ row: AdminDepositRow; approve: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      if (!isSupabaseConfigured()) return;
      const data = await fetchAdminDeposits(createClient());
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
      await adminReviewDeposit(createClient(), action.row.id, action.approve, note);
      push(
        action.approve ? "Deposit approved and credited." : "Deposit rejected.",
        action.approve ? "success" : "info"
      );
      setAction(null);
      await load();
    } catch (e) {
      const message = String((e as { message?: string } | null)?.message ?? "");
      push(
        message.includes("already_reviewed") ? "This request was already reviewed." : "Could not update the request.",
        "error"
      );
    } finally {
      setBusy(false);
    }
  }

  const visible = (rows ?? []).filter((row) => filter === "all" || row.status === filter);
  const counts = {
    pending: (rows ?? []).filter((row) => row.status === "pending").length,
    approved: (rows ?? []).filter((row) => row.status === "approved").length,
    rejected: (rows ?? []).filter((row) => row.status === "rejected").length,
    all: (rows ?? []).length,
  };

  return (
    <div>
      <AdminPageHeader
        title="Deposits"
        subtitle="Approving a deposit credits the customer ledger exactly once."
      />

      {failed ? <AdminError message="Could not load deposits. Please refresh." /> : null}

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
            <div key={i} className="h-20 rounded-2xl bg-card/70 shadow-card animate-pulse-soft" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <AdminEmpty
          title={filter === "all" ? "No deposits yet" : `No ${filter} deposits`}
          desc="Requests will appear as soon as customers submit them."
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
                      {row.asset} · {row.network}
                    </span>
                    <StatusPill status={row.status} />
                  </div>
                  <p className="mt-1 truncate text-xs font-semibold text-slate">
                    #{row.member_no ?? "—"} · {row.user_name ?? "Unnamed"} · {row.user_email ?? "—"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate/80">
                    {formatDateTime(row.created_at)}
                    {row.tx_hash ? ` · tx ${shortHash(row.tx_hash)}` : " · no tx hash"}
                  </p>
                  {row.destination_value ? (
                    <p className="mt-0.5 break-all font-mono text-[11px] text-slate/90">
                      {row.destination_type === "binance_id"
                        ? "Binance ID"
                        : row.destination_type === "binance_email"
                          ? "Binance email"
                          : "Address"}
                      : {row.destination_value}
                    </p>
                  ) : null}
                  {row.admin_note ? (
                    <p className="mt-1 text-[11px] italic text-slate">Note: {row.admin_note}</p>
                  ) : null}
                </div>

                {row.status === "pending" ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setAction({ row, approve: true })}
                      className="rounded-xl bg-accent px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-accent/25 transition-opacity hover:opacity-90"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => setAction({ row, approve: false })}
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
        title={action?.approve ? "Approve deposit" : "Reject deposit"}
        description={
          action
            ? action.approve
              ? `${formatUSDT(toNumber(action.row.amount))} will be credited to #${action.row.member_no ?? "—"}. This cannot be undone.`
              : "The request is closed without crediting any balance."
            : undefined
        }
        confirmLabel={action?.approve ? "Approve" : "Reject"}
        tone={action?.approve ? "accent" : "danger"}
        noteLabel="Admin note (optional)"
        notePlaceholder="Reason or reference"
        busy={busy}
        onCancel={() => setAction(null)}
        onConfirm={confirm}
      />
    </div>
  );
}


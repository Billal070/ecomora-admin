"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useToast } from "@/components/admin/Toast";
import {
  AdminEmpty,
  AdminError,
  AdminPageHeader,
  ConfirmDialog,
  StatCard,
} from "@/components/admin/ui";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  adminReviewDeposit,
  adminReviewWithdrawal,
  fetchAdminDeposits,
  fetchAdminOverview,
  fetchAdminWithdrawals,
  type AdminDepositRow,
  type AdminOverview,
  type AdminWithdrawalRow,
} from "@/lib/supabase/admin";
import { formatDateTime, formatUSDT, toNumber } from "@/lib/format";

type PendingAction =
  | { kind: "deposit"; row: AdminDepositRow; approve: boolean }
  | { kind: "withdrawal"; row: AdminWithdrawalRow; approve: boolean }
  | null;

export default function AdminDashboardPage() {
  const { push } = useToast();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [deposits, setDeposits] = useState<AdminDepositRow[]>([]);
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawalRow[]>([]);
  const [failed, setFailed] = useState(false);
  const [action, setAction] = useState<PendingAction>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      if (!isSupabaseConfigured()) return;
      const supabase = createClient();
      const [o, d, w] = await Promise.all([
        fetchAdminOverview(supabase),
        fetchAdminDeposits(supabase),
        fetchAdminWithdrawals(supabase),
      ]);
      setOverview(o);
      setDeposits(d);
      setWithdrawals(w);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function confirmAction(note: string) {
    if (!action) return;
    setBusy(true);
    try {
      const supabase = createClient();
      if (action.kind === "deposit") {
        await adminReviewDeposit(supabase, action.row.id, action.approve, note);
      } else {
        await adminReviewWithdrawal(supabase, action.row.id, action.approve ? "approve" : "reject", note);
      }
      push(action.approve ? "Approved." : "Rejected.", action.approve ? "success" : "info");
      setAction(null);
      await load();
    } catch (e) {
      const message = String((e as { message?: string } | null)?.message ?? "");
      push(
        message.includes("insufficient_balance")
          ? "Not enough balance for this payout."
          : "Could not complete the action.",
        "error"
      );
    } finally {
      setBusy(false);
    }
  }

  const pendingDeposits = deposits.filter((row) => row.status === "pending").slice(0, 5);
  const pendingWithdrawals = withdrawals.filter((row) => row.status === "pending").slice(0, 5);

  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div>
      <AdminPageHeader
        title="Dashboard"
        subtitle={`${today} · every customer, request and package in one place.`}
        action={
          <div className="flex gap-2">
            <Link href="/deposits" className="btn-secondary text-sm">
              Review deposits
            </Link>
            <Link href="/withdrawals" className="btn-gradient text-sm">
              Review withdrawals
            </Link>
          </div>
        }
      />

      {failed ? <AdminError message="Could not load the dashboard. Please refresh." /> : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Total users", value: overview ? String(overview.users) : "—", tint: "from-primary to-primary-dark" },
          { label: "Pending deposits", value: overview ? String(overview.pending_deposits) : "—", tint: "from-accent to-[#0d9488]" },
          { label: "Pending withdrawals", value: overview ? String(overview.pending_withdrawals) : "—", tint: "from-secondary to-primary" },
          { label: "Active packages", value: overview ? String(overview.active_investments) : "—", tint: "from-navy to-[#334155] dark:from-slate-600 dark:to-slate-700" },
        ].map((card) => (
          <StatCard key={card.label} label={card.label} value={card.value} tint={card.tint} />
        ))}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Customer balance" value={formatUSDT(toNumber(overview?.total_balance))} hint="All settled ledger rows" />
        <StatCard label="Total deposited" value={formatUSDT(toNumber(overview?.total_deposited))} />
        <StatCard label="Total withdrawn" value={formatUSDT(toNumber(overview?.total_withdrawn))} />
        <StatCard label="Total invested" value={formatUSDT(toNumber(overview?.total_invested))} />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <section className="rounded-[1.5rem] border border-line/60 bg-card/90 p-5 shadow-card-elevated backdrop-blur-sm">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-navy">Pending deposits</h2>
            <Link href="/deposits" className="text-xs font-bold text-primary hover:underline">
              View all
            </Link>
          </div>
          {pendingDeposits.length === 0 ? (
            <AdminEmpty title="No pending deposits" desc="New recharge requests will appear here." />
          ) : (
            <ul className="space-y-2.5">
              {pendingDeposits.map((row) => (
                <li key={row.id} className="rounded-2xl border border-line/60 bg-card px-3.5 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-navy">
                        {formatUSDT(toNumber(row.amount))}{" "}
                        <span className="text-xs font-semibold text-slate">{row.asset}</span>
                      </p>
                      <p className="truncate text-[11px] text-slate">
                        #{row.member_no ?? "—"} · {row.user_name ?? row.user_email ?? "User"}
                      </p>
                      <p className="text-[10px] text-slate/80">{formatDateTime(row.created_at)}</p>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setAction({ kind: "deposit", row, approve: true })}
                        className="rounded-lg bg-accent/10 px-2.5 py-1.5 text-[11px] font-bold text-accent transition-colors hover:bg-accent/15"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => setAction({ kind: "deposit", row, approve: false })}
                        className="rounded-lg bg-red-500/10 px-2.5 py-1.5 text-[11px] font-bold text-red-500 transition-colors hover:bg-red-500/15"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-[1.5rem] border border-line/60 bg-card/90 p-5 shadow-card-elevated backdrop-blur-sm">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-navy">Pending withdrawals</h2>
            <Link href="/withdrawals" className="text-xs font-bold text-primary hover:underline">
              View all
            </Link>
          </div>
          {pendingWithdrawals.length === 0 ? (
            <AdminEmpty title="No pending withdrawals" desc="Payout requests will appear here." />
          ) : (
            <ul className="space-y-2.5">
              {pendingWithdrawals.map((row) => (
                <li key={row.id} className="rounded-2xl border border-line/60 bg-card px-3.5 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-navy">{formatUSDT(toNumber(row.amount))}</p>
                      <p className="truncate text-[11px] text-slate">
                        #{row.member_no ?? "—"} · {row.user_name ?? row.user_email ?? "User"}
                      </p>
                      <p className="truncate text-[10px] text-slate/80">
                        {row.method} · {row.destination}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setAction({ kind: "withdrawal", row, approve: true })}
                        className="rounded-lg bg-primary/10 px-2.5 py-1.5 text-[11px] font-bold text-primary transition-colors hover:bg-primary/15"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => setAction({ kind: "withdrawal", row, approve: false })}
                        className="rounded-lg bg-red-500/10 px-2.5 py-1.5 text-[11px] font-bold text-red-500 transition-colors hover:bg-red-500/15"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {[
          { href: "/users", label: "Users" },
          { href: "/investments", label: "Investments" },
          { href: "/plans", label: "Packages" },
          { href: "/admins", label: "Admins" },
        ].map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="rounded-full border border-line bg-card/80 px-3.5 py-1.5 text-xs font-bold text-navy transition-colors hover:border-primary/40 hover:text-primary"
          >
            {link.label}
          </Link>
        ))}
      </div>

      <ConfirmDialog
        open={action !== null}
        title={action ? `${action.approve ? "Approve" : "Reject"} ${action.kind}` : ""}
        description={
          action
            ? action.approve
              ? action.kind === "deposit"
                ? "The amount is credited to the customer balance immediately."
                : "The request is marked approved. Pay out, then mark it paid on the withdrawals page."
              : "The request is closed without moving any money."
            : undefined
        }
        confirmLabel={action?.approve ? "Approve" : "Reject"}
        tone={action?.approve ? "accent" : "danger"}
        noteLabel="Note (optional)"
        notePlaceholder="Visible to admins only"
        busy={busy}
        onCancel={() => setAction(null)}
        onConfirm={confirmAction}
      />
    </div>
  );
}


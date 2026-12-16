"use client";

import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/admin/Toast";
import {
  AdminEmpty,
  AdminError,
  AdminPageHeader,
  SearchInput,
  StatusPill,
} from "@/components/admin/ui";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  adminAdjustBalance,
  fetchAdminInvestments,
  fetchAdminLedger,
  fetchAdminUsers,
  type AdminInvestmentRow,
  type AdminLedgerRow,
  type AdminUserRow,
} from "@/lib/supabase/admin";
import { formatDate, formatUSDT, toNumber } from "@/lib/format";

export default function AdminUsersPage() {
  const { push } = useToast();
  const [users, setUsers] = useState<AdminUserRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<AdminUserRow | null>(null);

  const [ledger, setLedger] = useState<AdminLedgerRow[] | null>(null);
  const [investments, setInvestments] = useState<AdminInvestmentRow[]>([]);
  const [detailFailed, setDetailFailed] = useState(false);

  const [direction, setDirection] = useState<"credit" | "debit">("credit");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [adjusting, setAdjusting] = useState(false);

  const loadUsers = useCallback(async () => {
    try {
      if (!isSupabaseConfigured()) return;
      const rows = await fetchAdminUsers(createClient());
      setUsers(rows);
      setFailed(false);
    } catch {
      setUsers([]);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const loadDetail = useCallback(async (user: AdminUserRow) => {
    try {
      const supabase = createClient();
      const [entries, allInvestments] = await Promise.all([
        fetchAdminLedger(supabase, user.id),
        fetchAdminInvestments(supabase),
      ]);
      setLedger(entries);
      setInvestments(allInvestments.filter((row) => row.user_id === user.id));
      setDetailFailed(false);
    } catch {
      setLedger([]);
      setInvestments([]);
      setDetailFailed(true);
    }
  }, []);

  function openUser(user: AdminUserRow) {
    setSelected(user);
    setLedger(null);
    setInvestments([]);
    setAmount("");
    setNote("");
    setDirection("credit");
    loadDetail(user);
  }

  async function submitAdjustment() {
    if (!selected) return;
    const parsed = Number(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      push("Enter an amount greater than zero.", "error");
      return;
    }
    setAdjusting(true);
    try {
      const signed = direction === "credit" ? parsed : -parsed;
      const newBalance = await adminAdjustBalance(createClient(), selected.id, signed, note);
      push(`Balance updated to ${formatUSDT(newBalance)}.`, "success");
      setAmount("");
      setNote("");
      const updated = { ...selected, balance: newBalance };
      setSelected(updated);
      setUsers((prev) =>
        (prev ?? []).map((row) => (row.id === selected.id ? { ...row, balance: newBalance } : row))
      );
      await loadDetail(updated);
    } catch (e) {
      const message = String((e as { message?: string } | null)?.message ?? "");
      push(
        message.includes("insufficient_balance")
          ? "This debit would make the balance negative."
          : message.includes("invalid_amount")
            ? "Enter a valid amount."
            : "Could not update the balance.",
        "error"
      );
    } finally {
      setAdjusting(false);
    }
  }

  const normalized = query.trim().toLowerCase();
  const visible = (users ?? []).filter((user) => {
    if (!normalized) return true;
    return [user.member_no, user.display_name, user.email, user.mobile]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(normalized));
  });

  return (
    <div>
      <AdminPageHeader
        title="Users"
        subtitle="Search accounts, inspect activity, and adjust balances with an audit note."
        action={<SearchInput value={query} onChange={setQuery} placeholder="Name, email, ID, mobile" />}
      />

      {failed ? <AdminError message="Could not load users. Please refresh." /> : null}

      {users === null ? (
        <div className="space-y-2" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-2xl bg-card/70 shadow-card animate-pulse-soft" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <AdminEmpty title="No matching users" desc="Try a different search term." />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-[1.5rem] border border-line/60 bg-card/90 shadow-card-elevated backdrop-blur-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line/70 bg-pale/60 text-[11px] uppercase tracking-wider text-slate">
                <tr>
                  <th className="px-4 py-3 font-bold">ID</th>
                  <th className="px-4 py-3 font-bold">Customer</th>
                  <th className="px-4 py-3 font-bold">Mobile</th>
                  <th className="px-4 py-3 text-right font-bold">Balance</th>
                  <th className="px-4 py-3 text-right font-bold">Referrals</th>
                  <th className="px-4 py-3 font-bold">Joined</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {visible.map((user) => (
                  <tr key={user.id} className="border-b border-line/40 last:border-0">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate">
                      #{user.member_no ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-navy">{user.display_name ?? "Unnamed"}</p>
                      <p className="text-[11px] text-slate">{user.email ?? "—"}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate">{user.mobile ?? "—"}</td>
                    <td className="px-4 py-3 text-right font-bold text-navy">
                      {formatUSDT(toNumber(user.balance))}
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-semibold text-slate">
                      {user.referrals}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate">{formatDate(user.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openUser(user)}
                        className="rounded-lg bg-primary/10 px-3 py-1.5 text-[11px] font-bold text-primary transition-colors hover:bg-primary/15"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-2.5 md:hidden">
            {visible.map((user) => (
              <li key={user.id} className="rounded-2xl border border-line/60 bg-card/90 p-4 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-navy">{user.display_name ?? "Unnamed"}</p>
                    <p className="truncate text-[11px] text-slate">{user.email ?? "—"}</p>
                    <p className="mt-0.5 text-[11px] text-slate">
                      #{user.member_no ?? "—"} · {user.mobile ?? "no mobile"}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-extrabold text-navy">{formatUSDT(toNumber(user.balance))}</p>
                    <button
                      type="button"
                      onClick={() => openUser(user)}
                      className="mt-1 rounded-lg bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary"
                    >
                      Manage
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {selected ? (
        <div
          className="fixed inset-0 z-[75] flex items-end justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:items-center"
          onClick={() => setSelected(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-sheet-title"
            onClick={(event) => event.stopPropagation()}
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[1.75rem] border border-line/60 bg-card shadow-panel"
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line/70 bg-card/95 px-5 py-4 backdrop-blur">
              <div className="min-w-0">
                <h2 id="user-sheet-title" className="text-base font-extrabold text-navy">
                  {selected.display_name ?? "Unnamed"}
                </h2>
                <p className="truncate text-[11px] text-slate">
                  #{selected.member_no ?? "—"} · {selected.email ?? "—"} · {selected.mobile ?? "no mobile"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="shrink-0 rounded-lg bg-pale px-2.5 py-1 text-[11px] font-bold text-slate hover:text-navy"
              >
                Close
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: "Balance", value: formatUSDT(toNumber(selected.balance)) },
                  { label: "Invested", value: formatUSDT(toNumber(selected.invested)) },
                  { label: "Reserved", value: formatUSDT(toNumber(selected.reserved)) },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl bg-pale/70 px-3 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate">{stat.label}</p>
                    <p className="mt-0.5 truncate text-sm font-extrabold text-navy">{stat.value}</p>
                  </div>
                ))}
              </div>

              <section>
                <h3 className="mb-2 text-sm font-bold text-navy">Adjust balance</h3>
                <div className="rounded-2xl border border-line/70 p-3.5">
                  <div className="mb-2 flex gap-1.5">
                    {(["credit", "debit"] as const).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setDirection(key)}
                        className={`rounded-lg px-3 py-1.5 text-[11px] font-bold capitalize transition-all ${
                          direction === key
                            ? key === "credit"
                              ? "bg-accent text-white"
                              : "bg-red-500 text-white"
                            : "bg-pale text-slate hover:text-navy"
                        }`}
                      >
                        {key}
                      </button>
                    ))}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <label htmlFor="adjust-amount" className="form-label">
                        Amount (USDT)
                      </label>
                      <input
                        id="adjust-amount"
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        value={amount}
                        onChange={(event) => setAmount(event.target.value)}
                        placeholder="0.00"
                        className="form-input text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="adjust-note" className="form-label">
                        Note
                      </label>
                      <input
                        id="adjust-note"
                        type="text"
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        placeholder="Reason for this change"
                        className="form-input text-sm"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={submitAdjustment}
                    disabled={adjusting}
                    className="btn-gradient mt-3 w-full text-sm disabled:cursor-wait disabled:opacity-70"
                  >
                    {adjusting ? "Updating…" : direction === "credit" ? "Credit balance" : "Debit balance"}
                  </button>
                </div>
              </section>

              <section>
                <h3 className="mb-2 text-sm font-bold text-navy">Owned packages</h3>
                {investments.length === 0 ? (
                  <p className="rounded-xl bg-pale/60 px-3.5 py-3 text-xs text-slate">No packages yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {investments.map((investment) => (
                      <li
                        key={investment.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-line/60 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-navy">{investment.plan_name ?? "Package"}</p>
                          <p className="text-[11px] text-slate">
                            {formatUSDT(toNumber(investment.price_paid))} ·{" "}
                            {toNumber(investment.days_credited)}/{toNumber(investment.duration_days)} days
                          </p>
                        </div>
                        <StatusPill status={investment.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section>
                <h3 className="mb-2 text-sm font-bold text-navy">Recent activity</h3>
                {detailFailed ? <AdminError message="Could not load activity." /> : null}
                {ledger === null ? (
                  <div className="space-y-2" aria-hidden="true">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="h-12 rounded-xl bg-pale animate-pulse-soft" />
                    ))}
                  </div>
                ) : ledger.length === 0 ? (
                  <p className="rounded-xl bg-pale/60 px-3.5 py-3 text-xs text-slate">No ledger rows yet.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {ledger.map((entry) => {
                      const value = toNumber(entry.amount);
                      return (
                        <li
                          key={entry.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-pale/40 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold capitalize text-navy">{entry.kind}</p>
                            <p className="truncate text-[10px] text-slate">
                              {formatDate(entry.created_at)}
                              {entry.note ? ` · ${entry.note}` : ""}
                            </p>
                          </div>
                          <span className={`shrink-0 text-xs font-extrabold ${value < 0 ? "text-navy" : "text-accent"}`}>
                            {value < 0 ? "−" : "+"}
                            {formatUSDT(Math.abs(value))}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}


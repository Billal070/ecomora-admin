"use client";

import { useEffect, useState } from "react";
import {
  AdminEmpty,
  AdminError,
  AdminPageHeader,
  SearchInput,
  StatusPill,
} from "@/components/admin/ui";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { fetchAdminInvestments, type AdminInvestmentRow } from "@/lib/supabase/admin";
import { formatDate, formatUSDT, toNumber } from "@/lib/format";

export default function AdminInvestmentsPage() {
  const [rows, setRows] = useState<AdminInvestmentRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!isSupabaseConfigured()) return;
        const data = await fetchAdminInvestments(createClient());
        if (!cancelled) setRows(data);
      } catch {
        if (!cancelled) {
          setRows([]);
          setFailed(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const normalized = query.trim().toLowerCase();
  const visible = (rows ?? []).filter((row) => {
    if (!normalized) return true;
    return [row.member_no, row.user_name, row.plan_name, row.status]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(normalized));
  });

  const totals = (rows ?? []).reduce(
    (acc, row) => {
      acc.invested += toNumber(row.price_paid);
      acc.earned += toNumber(row.daily_return) * toNumber(row.days_credited);
      return acc;
    },
    { invested: 0, earned: 0 }
  );

  return (
    <div>
      <AdminPageHeader
        title="Investments"
        subtitle={`${rows?.length ?? 0} packages sold · ${formatUSDT(totals.invested)} invested · ${formatUSDT(
          totals.earned
        )} earned so far`}
        action={<SearchInput value={query} onChange={setQuery} placeholder="Customer, package, status" />}
      />

      {failed ? <AdminError message="Could not load investments. Please refresh." /> : null}

      {rows === null ? (
        <div className="space-y-2" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-card/70 shadow-card animate-pulse-soft" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <AdminEmpty
          title="No investments yet"
          desc="Customer purchases will appear here with their progress."
        />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-[1.5rem] border border-line/60 bg-card/90 shadow-card-elevated backdrop-blur-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line/70 bg-pale/60 text-[11px] uppercase tracking-wider text-slate">
                <tr>
                  <th className="px-4 py-3 font-bold">Customer</th>
                  <th className="px-4 py-3 font-bold">Package</th>
                  <th className="px-4 py-3 text-right font-bold">Paid</th>
                  <th className="px-4 py-3 text-right font-bold">Daily</th>
                  <th className="px-4 py-3 font-bold">Progress</th>
                  <th className="px-4 py-3 font-bold">Ends</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => {
                  const days = toNumber(row.duration_days) || 30;
                  const credited = toNumber(row.days_credited);
                  return (
                    <tr key={row.id} className="border-b border-line/40 last:border-0">
                      <td className="px-4 py-3">
                        <p className="font-bold text-navy">{row.user_name ?? "Unnamed"}</p>
                        <p className="text-[11px] text-slate">#{row.member_no ?? "—"}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-navy">{row.plan_name ?? "—"}</td>
                      <td className="px-4 py-3 text-right font-bold text-navy">
                        {formatUSDT(toNumber(row.price_paid))}
                      </td>
                      <td className="px-4 py-3 text-right text-accent">
                        {formatUSDT(toNumber(row.daily_return))}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate">
                        {credited} / {days} days
                      </td>
                      <td className="px-4 py-3 text-xs text-slate">{formatDate(row.ends_at)}</td>
                      <td className="px-4 py-3">
                        <StatusPill status={row.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ul className="space-y-2.5 md:hidden">
            {visible.map((row) => {
              const days = toNumber(row.duration_days) || 30;
              const credited = toNumber(row.days_credited);
              return (
                <li key={row.id} className="rounded-2xl border border-line/60 bg-card/90 p-4 shadow-card">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-navy">{row.plan_name ?? "Package"}</p>
                      <p className="text-[11px] text-slate">
                        {row.user_name ?? "Unnamed"} · #{row.member_no ?? "—"}
                      </p>
                      <p className="mt-1 text-[11px] text-slate">
                        {formatUSDT(toNumber(row.price_paid))} · {credited}/{days} days · ends{" "}
                        {formatDate(row.ends_at)}
                      </p>
                    </div>
                    <StatusPill status={row.status} />
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}


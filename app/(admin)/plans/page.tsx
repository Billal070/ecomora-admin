"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/components/admin/Toast";
import { AdminError, AdminPageHeader } from "@/components/admin/ui";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { adminSetPlan, fetchAdminPlans, type AdminPlanRow } from "@/lib/supabase/admin";
import { formatUSDT, toNumber } from "@/lib/format";

interface Draft {
  price: string;
  daily: string;
  duration: string;
  published: boolean;
}

function toDraft(plan: AdminPlanRow): Draft {
  return {
    price: toNumber(plan.price).toFixed(2),
    daily: toNumber(plan.daily_return).toFixed(2),
    duration: String(toNumber(plan.duration_days) || 30),
    published: plan.is_published,
  };
}

export default function AdminPlansPage() {
  const { push } = useToast();
  const [plans, setPlans] = useState<AdminPlanRow[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!isSupabaseConfigured()) return;
        const data = await fetchAdminPlans(createClient());
        if (cancelled) return;
        setPlans(data);
        setDrafts(Object.fromEntries(data.map((plan) => [plan.id, toDraft(plan)])));
      } catch {
        if (!cancelled) {
          setPlans([]);
          setFailed(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function updateDraft(id: string, patch: Partial<Draft>) {
    setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  }

  async function save(plan: AdminPlanRow) {
    const draft = drafts[plan.id];
    if (!draft) return;
    const price = Number(draft.price);
    const daily = Number(draft.daily);
    const duration = Number(draft.duration);

    if (!Number.isFinite(price) || price <= 0) {
      push("Price must be greater than zero.", "error");
      return;
    }
    if (!Number.isFinite(daily) || daily < 0) {
      push("Daily return cannot be negative.", "error");
      return;
    }
    if (!Number.isFinite(duration) || duration < 1) {
      push("Duration must be at least one day.", "error");
      return;
    }

    setSaving(plan.id);
    try {
      await adminSetPlan(createClient(), {
        id: plan.id,
        price,
        dailyReturn: daily,
        durationDays: Math.round(duration),
        published: draft.published,
      });
      setPlans((prev) =>
        (prev ?? []).map((row) =>
          row.id === plan.id
            ? {
                ...row,
                price,
                daily_return: daily,
                duration_days: Math.round(duration),
                is_published: draft.published,
              }
            : row
        )
      );
      push(`${plan.name} updated.`, "success");
    } catch (e) {
      const message = String((e as { message?: string } | null)?.message ?? "");
      push(
        message.includes("invalid_price") || message.includes("invalid_return") || message.includes("invalid_duration")
          ? "Those values are not valid for a package."
          : "Could not update the package.",
        "error"
      );
    } finally {
      setSaving(null);
    }
  }

  return (
    <div>
      <AdminPageHeader
        title="Packages"
        subtitle="Edit price, daily return, term and visibility. Changes apply to new purchases only."
      />

      {failed ? <AdminError message="Could not load packages. Please refresh." /> : null}

      {plans === null ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-56 rounded-[1.5rem] bg-card/70 shadow-card animate-pulse-soft" />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => {
            const draft = drafts[plan.id] ?? toDraft(plan);
            const total = (Number(draft.daily) || 0) * (Number(draft.duration) || 0);
            return (
              <div
                key={plan.id}
                className="rounded-[1.5rem] border border-line/60 bg-card/90 p-4 shadow-card-elevated backdrop-blur-sm"
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-base font-extrabold text-navy">{plan.name}</h2>
                    <p className="truncate text-[11px] text-slate">
                      {plan.slug ?? "package"} · {formatUSDT(total)} total return
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateDraft(plan.id, { published: !draft.published })}
                    className={`shrink-0 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider transition-colors ${
                      draft.published
                        ? "bg-accent/10 text-accent hover:bg-accent/15"
                        : "bg-slate/10 text-slate hover:bg-slate/15"
                    }`}
                    aria-pressed={draft.published}
                  >
                    {draft.published ? "Published" : "Hidden"}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label htmlFor={`price-${plan.id}`} className="form-label">
                      Price
                    </label>
                    <input
                      id={`price-${plan.id}`}
                      type="number"
                      min="0.01"
                      step="0.01"
                      inputMode="decimal"
                      value={draft.price}
                      onChange={(event) => updateDraft(plan.id, { price: event.target.value })}
                      className="form-input text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor={`daily-${plan.id}`} className="form-label">
                      Daily
                    </label>
                    <input
                      id={`daily-${plan.id}`}
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      value={draft.daily}
                      onChange={(event) => updateDraft(plan.id, { daily: event.target.value })}
                      className="form-input text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor={`days-${plan.id}`} className="form-label">
                      Days
                    </label>
                    <input
                      id={`days-${plan.id}`}
                      type="number"
                      min="1"
                      step="1"
                      inputMode="numeric"
                      value={draft.duration}
                      onChange={(event) => updateDraft(plan.id, { duration: event.target.value })}
                      className="form-input text-sm"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => save(plan)}
                  disabled={saving === plan.id}
                  className="btn-gradient mt-3 w-full text-sm disabled:cursor-wait disabled:opacity-70"
                >
                  {saving === plan.id ? "Saving…" : "Save package"}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}


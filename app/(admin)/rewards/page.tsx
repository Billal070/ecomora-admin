"use client";

import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/admin/Toast";
import {
  AdminEmpty,
  AdminError,
  AdminPageHeader,
  ConfirmDialog,
} from "@/components/admin/ui";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  createReward,
  deleteReward,
  fetchAllRewards,
  updateReward,
  type AdminRewardRow,
  type RewardInput,
} from "@/lib/supabase/admin";
import { formatDate, formatUSDT, toNumber } from "@/lib/format";

interface Draft {
  name: string;
  description: string;
  amount: string;
  link: string;
  active: boolean;
  order: string;
}

const EMPTY_DRAFT: Draft = {
  name: "",
  description: "",
  amount: "0.10",
  link: "",
  active: true,
  order: "0",
};

function toDraft(reward: AdminRewardRow): Draft {
  return {
    name: reward.name,
    description: reward.description ?? "",
    amount: String(toNumber(reward.amount)),
    link: reward.link ?? "",
    active: reward.is_active,
    order: String(toNumber(reward.sort_order)),
  };
}

function parseDraft(draft: Draft): { input?: RewardInput; error?: string } {
  const name = draft.name.trim();
  const amount = Number(draft.amount);
  const order = Number(draft.order);
  const link = draft.link.trim();

  if (name.length < 2 || name.length > 80) return { error: "Name must be 2–80 characters." };
  if (!Number.isFinite(amount) || amount < 0) return { error: "Amount must be zero or more." };
  if (!Number.isFinite(order)) return { error: "Order must be a number." };
  if (link && !/^https?:\/\//i.test(link)) return { error: "The link must start with http:// or https://." };

  return {
    input: {
      name,
      description: draft.description,
      amount: Math.round(amount * 100) / 100,
      link: link || null,
      isActive: draft.active,
      sortOrder: Math.round(order),
    },
  };
}

function RewardFields({
  idPrefix,
  draft,
  onChange,
}: {
  idPrefix: string;
  draft: Draft;
  onChange: (patch: Partial<Draft>) => void;
}) {
  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-name`} className="form-label">
            Name
          </label>
          <input
            id={`${idPrefix}-name`}
            type="text"
            value={draft.name}
            onChange={(event) => onChange({ name: event.target.value })}
            placeholder="Follow our channel"
            className="form-input text-sm"
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-amount`} className="form-label">
            Reward (USDT)
          </label>
          <input
            id={`${idPrefix}-amount`}
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={draft.amount}
            onChange={(event) => onChange({ amount: event.target.value })}
            className="form-input text-sm"
          />
        </div>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-desc`} className="form-label">
          Description (optional)
        </label>
        <textarea
          id={`${idPrefix}-desc`}
          value={draft.description}
          onChange={(event) => onChange({ description: event.target.value })}
          rows={2}
          className="form-input resize-none text-sm"
        />
      </div>

      <div className="grid gap-2 sm:grid-cols-[1fr_100px]">
        <div>
          <label htmlFor={`${idPrefix}-link`} className="form-label">
            Link (optional)
          </label>
          <input
            id={`${idPrefix}-link`}
            type="url"
            value={draft.link}
            onChange={(event) => onChange({ link: event.target.value })}
            placeholder="https://…"
            className="form-input text-sm"
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-order`} className="form-label">
            Order
          </label>
          <input
            id={`${idPrefix}-order`}
            type="number"
            step="1"
            inputMode="numeric"
            value={draft.order}
            onChange={(event) => onChange({ order: event.target.value })}
            className="form-input text-sm"
          />
        </div>
      </div>
    </>
  );
}

export default function RewardsPage() {
  const { push } = useToast();
  const [rows, setRows] = useState<AdminRewardRow[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [newDraft, setNewDraft] = useState<Draft>(EMPTY_DRAFT);
  const [adding, setAdding] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminRewardRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      if (!isSupabaseConfigured()) return;
      const data = await fetchAllRewards(createClient());
      setRows(data);
      setDrafts(Object.fromEntries(data.map((reward) => [reward.id, toDraft(reward)])));
      setFailed(false);
    } catch {
      setRows([]);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function patchDraft(id: string, patch: Partial<Draft>) {
    setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  }

  async function add() {
    const { input, error } = parseDraft(newDraft);
    if (!input) {
      push(error ?? "Check the form.", "error");
      return;
    }
    setAdding(true);
    try {
      await createReward(createClient(), input);
      push("Reward added.", "success");
      setNewDraft({ ...EMPTY_DRAFT, order: String((rows?.length ?? 0) + 1) });
      await load();
    } catch {
      push("Could not add the reward.", "error");
    } finally {
      setAdding(false);
    }
  }

  async function save(row: AdminRewardRow) {
    const draft = drafts[row.id];
    if (!draft) return;
    const { input, error } = parseDraft(draft);
    if (!input) {
      push(error ?? "Check the form.", "error");
      return;
    }
    setSaving(row.id);
    try {
      await updateReward(createClient(), row.id, input);
      push(`${input.name} updated.`, "success");
      await load();
    } catch {
      push("Could not save the reward.", "error");
    } finally {
      setSaving(null);
    }
  }

  async function remove() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteReward(createClient(), deleteTarget.id);
      push("Reward deleted.", "success");
      setDeleteTarget(null);
      await load();
    } catch {
      push("Could not delete the reward.", "error");
    } finally {
      setDeleting(false);
    }
  }

  const activeCount = (rows ?? []).filter((row) => row.is_active).length;

  return (
    <div>
      <AdminPageHeader
        title="Rewards"
        subtitle={`${activeCount} active · ${rows?.length ?? 0} total. Active rewards appear on the customer Rewards page.`}
      />

      {failed ? <AdminError message="Could not load rewards. Please refresh." /> : null}

      <section className="mb-5 rounded-[1.5rem] border border-white bg-card/90 p-4 shadow-card-elevated backdrop-blur-sm">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-navy">Add a reward</h2>
          <button
            type="button"
            onClick={() => setNewDraft((d) => ({ ...d, active: !d.active }))}
            aria-pressed={newDraft.active}
            className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider transition-colors ${
              newDraft.active
                ? "bg-accent/10 text-accent hover:bg-accent/15"
                : "bg-slate/10 text-slate hover:bg-slate/15"
            }`}
          >
            {newDraft.active ? "Active" : "Hidden"}
          </button>
        </div>
        <div className="space-y-3">
          <RewardFields
            idPrefix="new"
            draft={newDraft}
            onChange={(patch) => setNewDraft((d) => ({ ...d, ...patch }))}
          />
        </div>
        <button
          type="button"
          onClick={add}
          disabled={adding}
          className="btn-gradient mt-3 w-full text-sm disabled:cursor-wait disabled:opacity-70"
        >
          {adding ? "Adding…" : "Add reward"}
        </button>
      </section>

      {rows === null ? (
        <div className="space-y-2" aria-hidden="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-56 rounded-[1.5rem] bg-card/70 shadow-card animate-pulse-soft" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <AdminEmpty
          title="No rewards yet"
          desc="Add the first reward above; active ones show up on the customer Rewards page."
        />
      ) : (
        <div className="grid gap-3 xl:grid-cols-2">
          {rows.map((row) => {
            const draft = drafts[row.id] ?? toDraft(row);
            return (
              <section
                key={row.id}
                className="rounded-[1.5rem] border border-white bg-card/90 p-4 shadow-card-elevated backdrop-blur-sm"
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-extrabold text-navy">{row.name}</h2>
                    <p className="text-[11px] text-slate">
                      {formatUSDT(toNumber(row.amount))} · added {formatDate(row.created_at)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => patchDraft(row.id, { active: !draft.active })}
                    aria-pressed={draft.active}
                    className={`shrink-0 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider transition-colors ${
                      draft.active
                        ? "bg-accent/10 text-accent hover:bg-accent/15"
                        : "bg-slate/10 text-slate hover:bg-slate/15"
                    }`}
                  >
                    {draft.active ? "Active" : "Hidden"}
                  </button>
                </div>

                <div className="space-y-3">
                  <RewardFields
                    idPrefix={row.id}
                    draft={draft}
                    onChange={(patch) => patchDraft(row.id, patch)}
                  />
                </div>

                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => save(row)}
                    disabled={saving === row.id}
                    className="btn-gradient flex-1 text-sm disabled:cursor-wait disabled:opacity-70"
                  >
                    {saving === row.id ? "Saving…" : "Save changes"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(row)}
                    className="rounded-xl bg-red-500/10 px-4 text-sm font-bold text-red-500 transition-colors hover:bg-red-500/15"
                  >
                    Delete
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete reward"
        description={
          deleteTarget
            ? `${deleteTarget.name} will disappear from the customer Rewards page. Existing claims stay in the records.`
            : undefined
        }
        confirmLabel="Delete"
        tone="danger"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={remove}
      />
    </div>
  );
}

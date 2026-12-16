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
  createDepositMethod,
  deleteDepositMethod,
  fetchAllDepositMethods,
  updateDepositMethod,
  type AdminDepositMethodRow,
  type DepositMethodInput,
} from "@/lib/supabase/admin";
import { formatDate, toNumber } from "@/lib/format";

interface Draft {
  label: string;
  asset: string;
  network: string;
  address: string;
  instructions: string;
  min: string;
  max: string;
  active: boolean;
  order: string;
  methodType: "crypto" | "binance";
  binanceId: string;
  binanceEmail: string;
}

const EMPTY_DRAFT: Draft = {
  label: "",
  asset: "USDT",
  network: "TRON",
  address: "",
  instructions: "",
  min: "1",
  max: "",
  active: true,
  order: "0",
  methodType: "crypto",
  binanceId: "",
  binanceEmail: "",
};

function toDraft(method: AdminDepositMethodRow): Draft {
  return {
    label: method.label,
    asset: method.asset,
    network: method.network,
    address: method.address ?? "",
    instructions: method.instructions ?? "",
    min: String(toNumber(method.min_amount)),
    max: method.max_amount === null ? "" : String(toNumber(method.max_amount)),
    active: method.is_active,
    order: String(toNumber(method.sort_order)),
    methodType: method.method_type,
    binanceId: method.binance_id ?? "",
    binanceEmail: method.binance_email ?? "",
  };
}

function parseDraft(draft: Draft): { input?: DepositMethodInput; error?: string } {
  const label = draft.label.trim();
  const asset = draft.asset.trim();
  const network = draft.network.trim();
  const address = draft.address.trim();
  const binanceId = draft.binanceId.trim();
  const binanceEmail = draft.binanceEmail.trim();
  const min = Number(draft.min);
  const max = draft.max.trim() === "" ? null : Number(draft.max);
  const order = Number(draft.order);

  if (label.length < 2 || label.length > 60) return { error: "Label must be 2–60 characters." };
  if (!asset || asset.length > 16) return { error: "Enter an asset (USDT, TRX, BTC…)." };
  if (!network || network.length > 32) return { error: "Enter a network (TRON, BEP20…)." };

  if (draft.methodType === "crypto") {
    if (address.length < 10 || address.length > 128) {
      return { error: "Enter a valid deposit address." };
    }
  } else {
    if (address && (address.length < 10 || address.length > 128)) {
      return { error: "The address must be empty or 10–128 characters." };
    }
    if (!binanceId && !binanceEmail) {
      return { error: "Add a Binance ID, a Binance email, or both." };
    }
    if (binanceId && (binanceId.length < 2 || binanceId.length > 64)) {
      return { error: "Binance ID must be 2–64 characters." };
    }
    if (binanceEmail && (binanceEmail.length < 5 || binanceEmail.length > 128 || !binanceEmail.includes("@"))) {
      return { error: "Enter a valid Binance email." };
    }
  }

  if (!Number.isFinite(min) || min <= 0) return { error: "Minimum amount must be greater than zero." };
  if (max !== null && (!Number.isFinite(max) || max < min)) {
    return { error: "Maximum amount must be empty or at least the minimum." };
  }
  if (!Number.isFinite(order)) return { error: "Order must be a number." };

  return {
    input: {
      label,
      asset,
      network,
      address: draft.methodType === "crypto" ? address : "",
      instructions: draft.instructions,
      minAmount: min,
      maxAmount: max,
      isActive: draft.active,
      sortOrder: Math.round(order),
      methodType: draft.methodType,
      binanceId: draft.methodType === "binance" ? binanceId || null : null,
      binanceEmail: draft.methodType === "binance" ? binanceEmail || null : null,
    },
  };
}

function errorMessage(raw: string): string {
  if (raw.includes("deposit_methods_label_uidx") || raw.includes("duplicate key")) {
    return "A deposit method with this label already exists.";
  }
  if (raw.includes("check constraint") || raw.includes("violates check")) {
    return "One of the values is not valid. Check the address, amount and lengths.";
  }
  return "Could not save the deposit method.";
}

function DraftFields({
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
          <label htmlFor={`${idPrefix}-label`} className="form-label">
            Label
          </label>
          <input
            id={`${idPrefix}-label`}
            type="text"
            value={draft.label}
            onChange={(event) => onChange({ label: event.target.value })}
            placeholder="USDT (TRC20)"
            className="form-input text-sm"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor={`${idPrefix}-asset`} className="form-label">
              Asset
            </label>
            <input
              id={`${idPrefix}-asset`}
              type="text"
              value={draft.asset}
              onChange={(event) => onChange({ asset: event.target.value })}
              placeholder="USDT"
              className="form-input text-sm"
            />
          </div>
          <div>
            <label htmlFor={`${idPrefix}-network`} className="form-label">
              Network
            </label>
            <input
              id={`${idPrefix}-network`}
              type="text"
              value={draft.network}
              onChange={(event) => onChange({ network: event.target.value })}
              placeholder="TRON"
              className="form-input text-sm"
            />
          </div>
        </div>
      </div>

      <div>
        <span className="form-label">Method type</span>
        <div className="flex gap-1.5" role="group" aria-label="Method type">
          {(["crypto", "binance"] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => onChange({ methodType: type })}
              aria-pressed={draft.methodType === type}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-bold capitalize transition-all ${
                draft.methodType === type
                  ? "bg-primary text-white shadow-md shadow-primary/25"
                  : "bg-pale text-slate hover:text-navy"
              }`}
            >
              {type === "crypto" ? "Crypto address" : "Binance"}
            </button>
          ))}
        </div>
      </div>

      {draft.methodType === "crypto" ? (
        <div>
          <label htmlFor={`${idPrefix}-address`} className="form-label">
            Deposit address
          </label>
          <input
            id={`${idPrefix}-address`}
            type="text"
            value={draft.address}
            onChange={(event) => onChange({ address: event.target.value })}
            placeholder="T…"
            spellCheck={false}
            className="form-input font-mono text-sm"
          />
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <label htmlFor={`${idPrefix}-binance-id`} className="form-label">
              Binance ID
            </label>
            <input
              id={`${idPrefix}-binance-id`}
              type="text"
              value={draft.binanceId}
              onChange={(event) => onChange({ binanceId: event.target.value })}
              placeholder="123456789"
              spellCheck={false}
              className="form-input font-mono text-sm"
            />
          </div>
          <div>
            <label htmlFor={`${idPrefix}-binance-email`} className="form-label">
              Binance email
            </label>
            <input
              id={`${idPrefix}-binance-email`}
              type="email"
              value={draft.binanceEmail}
              onChange={(event) => onChange({ binanceEmail: event.target.value })}
              placeholder="name@example.com"
              spellCheck={false}
              className="form-input text-sm"
            />
          </div>
          <p className="text-[11px] leading-relaxed text-slate sm:col-span-2">
            The customer can deposit through either the Binance ID or the email. Leave one empty to
            offer only the other.
          </p>
        </div>
      )}

      <div>
        <label htmlFor={`${idPrefix}-instructions`} className="form-label">
          Instructions (optional)
        </label>
        <textarea
          id={`${idPrefix}-instructions`}
          value={draft.instructions}
          onChange={(event) => onChange({ instructions: event.target.value })}
          rows={2}
          placeholder="Shown to the customer under the address"
          className="form-input resize-none text-sm"
        />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div>
          <label htmlFor={`${idPrefix}-min`} className="form-label">
            Min
          </label>
          <input
            id={`${idPrefix}-min`}
            type="number"
            min="0.01"
            step="0.01"
            inputMode="decimal"
            value={draft.min}
            onChange={(event) => onChange({ min: event.target.value })}
            className="form-input text-sm"
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-max`} className="form-label">
            Max
          </label>
          <input
            id={`${idPrefix}-max`}
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={draft.max}
            onChange={(event) => onChange({ max: event.target.value })}
            placeholder="No limit"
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

export default function DepositMethodsPage() {
  const { push } = useToast();
  const [rows, setRows] = useState<AdminDepositMethodRow[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [newDraft, setNewDraft] = useState<Draft>(EMPTY_DRAFT);
  const [adding, setAdding] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminDepositMethodRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      if (!isSupabaseConfigured()) return;
      const data = await fetchAllDepositMethods(createClient());
      setRows(data);
      setDrafts(Object.fromEntries(data.map((method) => [method.id, toDraft(method)])));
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
      await createDepositMethod(createClient(), input);
      push("Deposit method added.", "success");
      setNewDraft({ ...EMPTY_DRAFT, order: String((rows?.length ?? 0) + 1) });
      await load();
    } catch (e) {
      push(errorMessage(String((e as { message?: string } | null)?.message ?? "")), "error");
    } finally {
      setAdding(false);
    }
  }

  async function save(row: AdminDepositMethodRow) {
    const draft = drafts[row.id];
    if (!draft) return;
    const { input, error } = parseDraft(draft);
    if (!input) {
      push(error ?? "Check the form.", "error");
      return;
    }
    setSaving(row.id);
    try {
      await updateDepositMethod(createClient(), row.id, input);
      push(`${input.label} updated.`, "success");
      await load();
    } catch (e) {
      push(errorMessage(String((e as { message?: string } | null)?.message ?? "")), "error");
    } finally {
      setSaving(null);
    }
  }

  async function remove() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDepositMethod(createClient(), deleteTarget.id);
      push("Deposit method deleted.", "success");
      setDeleteTarget(null);
      await load();
    } catch {
      push("Could not delete the deposit method.", "error");
    } finally {
      setDeleting(false);
    }
  }

  const activeCount = (rows ?? []).filter((row) => row.is_active).length;

  return (
    <div>
      <AdminPageHeader
        title="Deposit Methods"
        subtitle={`${activeCount} active · ${rows?.length ?? 0} total. These addresses and limits power the customer Recharge page.`}
      />

      {failed ? <AdminError message="Could not load deposit methods. Please refresh." /> : null}

      {/* Add */}
      <section className="mb-5 rounded-[1.5rem] border border-white bg-white/90 p-4 shadow-card-elevated backdrop-blur-sm">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-navy">Add a deposit method</h2>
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
          <DraftFields idPrefix="new" draft={newDraft} onChange={(patch) => setNewDraft((d) => ({ ...d, ...patch }))} />
        </div>
        <button
          type="button"
          onClick={add}
          disabled={adding}
          className="btn-gradient mt-3 w-full text-sm disabled:cursor-wait disabled:opacity-70"
        >
          {adding ? "Adding…" : "Add deposit method"}
        </button>
      </section>

      {/* Existing */}
      {rows === null ? (
        <div className="space-y-2" aria-hidden="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-64 rounded-[1.5rem] bg-white/70 shadow-card animate-pulse-soft" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <AdminEmpty
          title="No deposit methods yet"
          desc="Add the first address above and it appears on the customer Recharge page immediately."
        />
      ) : (
        <div className="grid gap-3 xl:grid-cols-2">
          {rows.map((row) => {
            const draft = drafts[row.id] ?? toDraft(row);
            return (
              <section
                key={row.id}
                className="rounded-[1.5rem] border border-white bg-white/90 p-4 shadow-card-elevated backdrop-blur-sm"
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-extrabold text-navy">{row.label}</h2>
                    <p className="text-[11px] text-slate">
                      {row.method_type === "binance" ? "Binance" : row.asset} · {row.network} · added{" "}
                      {formatDate(row.created_at)}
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
                  <DraftFields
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
        title="Delete deposit method"
        description={
          deleteTarget
            ? `${deleteTarget.label} will disappear from the customer Recharge page. Past requests keep their records.`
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

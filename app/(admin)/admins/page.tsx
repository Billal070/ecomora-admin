"use client";

import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/admin/Toast";
import { AdminError, AdminPageHeader, ConfirmDialog } from "@/components/admin/ui";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  adminAddAdmin,
  adminRemoveAdmin,
  fetchAdminRoster,
  type AdminRosterRow,
} from "@/lib/supabase/admin";
import { formatDate } from "@/lib/format";

export default function AdminRosterPage() {
  const { push } = useToast();
  const [rows, setRows] = useState<AdminRosterRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [adding, setAdding] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<AdminRosterRow | null>(null);
  const [removing, setRemoving] = useState(false);

  const load = useCallback(async () => {
    try {
      if (!isSupabaseConfigured()) return;
      const supabase = createClient();
      const [roster, user] = await Promise.all([fetchAdminRoster(supabase), supabase.auth.getUser()]);
      setRows(roster);
      setCurrentUserId(user.data.user?.id ?? null);
      setFailed(false);
    } catch {
      setRows([]);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (!email.trim()) return;
    setAdding(true);
    try {
      await adminAddAdmin(createClient(), email);
      push("Admin access granted.", "success");
      setEmail("");
      await load();
    } catch (e) {
      const message = String((e as { message?: string } | null)?.message ?? "");
      push(message.includes("user_not_found") ? "No account uses that email." : "Could not add this admin.", "error");
    } finally {
      setAdding(false);
    }
  }

  async function remove() {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await adminRemoveAdmin(createClient(), removeTarget.user_id);
      push("Admin access removed.", "success");
      setRemoveTarget(null);
      await load();
    } catch (e) {
      const message = String((e as { message?: string } | null)?.message ?? "");
      push(
        message.includes("cannot_remove_self")
          ? "You cannot remove your own admin access."
          : message.includes("last_admin")
            ? "At least one admin must remain."
            : "Could not remove this admin.",
        "error"
      );
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div>
      <AdminPageHeader
        title="Admins"
        subtitle="Only these accounts can open this console. Add teammates by their signup email."
      />

      {failed ? <AdminError message="Could not load the admin list. Please refresh." /> : null}

      <form
        onSubmit={add}
        className="mb-5 flex flex-col gap-2 rounded-[1.5rem] border border-line/60 bg-card/90 p-4 shadow-card sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="admin-email" className="form-label">
            Add admin by email
          </label>
          <input
            id="admin-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@example.com"
            className="form-input text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={adding || !email.trim()}
          className="btn-gradient whitespace-nowrap text-sm disabled:cursor-not-allowed disabled:opacity-60"
        >
          {adding ? "Adding…" : "Add admin"}
        </button>
      </form>

      {rows === null ? (
        <div className="space-y-2" aria-hidden="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-16 rounded-2xl bg-card/70 shadow-card animate-pulse-soft" />
          ))}
        </div>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((row) => {
            const isSelf = row.user_id === currentUserId;
            return (
              <li
                key={row.user_id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/60 bg-card/90 px-4 py-3.5 shadow-card"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-navy">
                    {row.display_name ?? "Unnamed"}
                    {isSelf ? (
                      <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                        You
                      </span>
                    ) : null}
                  </p>
                  <p className="truncate text-[11px] text-slate">
                    {row.email ?? "—"} · #{row.member_no ?? "—"} · added {formatDate(row.added_at)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRemoveTarget(row)}
                  disabled={isSelf || (rows?.length ?? 0) <= 1}
                  className="rounded-lg bg-red-500/10 px-3 py-1.5 text-[11px] font-bold text-red-500 transition-colors hover:bg-red-500/15 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={removeTarget !== null}
        title="Remove admin access"
        description={
          removeTarget
            ? `${removeTarget.email ?? "This account"} will lose access to the console. Their customer account stays untouched.`
            : undefined
        }
        confirmLabel="Remove"
        tone="danger"
        busy={removing}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={remove}
      />
    </div>
  );
}


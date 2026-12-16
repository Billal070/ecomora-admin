"use client";

import { useEffect, useState } from "react";

export function AdminPageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="inline-flex items-center gap-2 rounded-full border border-primary/10 bg-primary/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-primary">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          Admin console
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">{title}</h1>
        {subtitle ? <p className="mt-1 max-w-2xl text-sm text-slate">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tint = "from-primary to-primary-dark",
  icon,
}: {
  label: string;
  value: string;
  hint?: string;
  tint?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-line/60 bg-card/90 p-4 shadow-card backdrop-blur-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate">{label}</p>
          <p className="mt-1 truncate text-xl font-extrabold tracking-tight text-navy">{value}</p>
          {hint ? <p className="mt-0.5 text-[11px] text-slate">{hint}</p> : null}
        </div>
        {icon ? (
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${tint} text-white shadow-md`}
          >
            {icon}
          </span>
        ) : null}
      </div>
    </div>
  );
}

const STATUS_TONE: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-600",
  approved: "bg-primary/10 text-primary",
  rejected: "bg-red-500/10 text-red-500",
  paid: "bg-accent/10 text-accent",
  active: "bg-accent/10 text-accent",
  completed: "bg-primary/10 text-primary",
  cancelled: "bg-slate/10 text-slate",
  settled: "bg-accent/10 text-accent",
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold capitalize ${
        STATUS_TONE[status] ?? "bg-slate/10 text-slate"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}

export function AdminEmpty({ title, desc }: { title: string; desc?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-card/60 px-5 py-10 text-center">
      <p className="text-sm font-bold text-navy">{title}</p>
      {desc ? <p className="mt-1 text-xs text-slate">{desc}</p> : null}
    </div>
  );
}

export function AdminError({ message = "Could not load this data. Please refresh." }: { message?: string }) {
  return (
    <p
      role="alert"
      className="mb-4 rounded-xl border border-red-500/30 bg-red-500/[0.06] px-3.5 py-2.5 text-sm font-medium text-red-600"
    >
      {message}
    </p>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative w-full sm:w-72">
      <svg
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth={2}
        stroke="currentColor"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="form-input pl-9 text-sm"
      />
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  tone = "primary",
  noteLabel,
  notePlaceholder,
  busy,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  tone?: "primary" | "danger" | "accent";
  noteLabel?: string;
  notePlaceholder?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (note: string) => void;
}) {
  const [note, setNote] = useState("");

  useEffect(() => {
    if (open) setNote("");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const toneClass =
    tone === "danger"
      ? "bg-gradient-to-br from-red-600 to-red-700"
      : tone === "accent"
        ? "bg-gradient-to-br from-accent to-[#0d9488]"
        : "btn-gradient";

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/60 p-4 backdrop-blur-sm sm:items-center"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-[1.75rem] border border-line/60 bg-card shadow-panel"
      >
        <div className="border-b border-line/70 px-5 py-4">
          <h2 id="confirm-title" className="text-base font-extrabold text-navy">
            {title}
          </h2>
          {description ? <p className="mt-1 text-[13px] leading-relaxed text-slate">{description}</p> : null}
        </div>
        <div className="p-5">
          {noteLabel ? (
            <label htmlFor="confirm-note" className="form-label">
              {noteLabel}
            </label>
          ) : null}
          {noteLabel ? (
            <textarea
              id="confirm-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={notePlaceholder}
              rows={2}
              className="form-input mb-4 resize-none text-sm"
            />
          ) : null}
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="btn-secondary flex-1 text-sm disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onConfirm(note)}
              disabled={busy}
              className={`${toneClass} flex-1 whitespace-nowrap text-sm disabled:cursor-wait disabled:opacity-70`}
            >
              {busy ? "Working…" : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}


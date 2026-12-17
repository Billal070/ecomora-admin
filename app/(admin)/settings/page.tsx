"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/components/admin/Toast";
import { AdminError, AdminPageHeader } from "@/components/admin/ui";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { fetchAdGateSettings, saveAdGateSettings } from "@/lib/supabase/admin";

export default function SettingsPage() {
  const { push } = useToast();
  const [adUrl, setAdUrl] = useState("");
  const [seconds, setSeconds] = useState("10");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!isSupabaseConfigured()) return;
        const data = await fetchAdGateSettings(createClient());
        if (cancelled) return;
        setAdUrl(data.adUrl);
        setSeconds(data.seconds);
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function save() {
    const url = adUrl.trim();
    const wait = Number(seconds);

    if (url && !/^https?:\/\//i.test(url)) {
      push("The ad link must start with http:// or https://.", "error");
      return;
    }
    if (!Number.isFinite(wait) || wait < 3 || wait > 120) {
      push("The wait time must be between 3 and 120 seconds.", "error");
      return;
    }

    setSaving(true);
    try {
      await saveAdGateSettings(createClient(), { adUrl: url, seconds: Math.round(wait) });
      push("Ad gate settings saved.", "success");
    } catch {
      push("Could not save the settings.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <AdminPageHeader
        title="Settings"
        subtitle="Platform configuration shared with the customer site."
      />

      {failed ? <AdminError message="Could not load the settings. Please refresh." /> : null}

      <section className="max-w-2xl rounded-[1.5rem] border border-white bg-card/90 p-5 shadow-card-elevated backdrop-blur-sm">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary-dark text-white shadow-md shadow-primary/25">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.34 15.84c-.688-.06-1.386-.09-2.09-.09H7.5a4.5 4.5 0 110-9h.75c.704 0 1.402-.03 2.09-.09m0 9.18c.253.962.584 1.892.985 2.783.247.55.06 1.21-.463 1.511l-.657.38c-.551.318-1.26.117-1.527-.461a20.845 20.845 0 01-1.44-4.282m3.102.069a18.03 18.03 0 01-.59-4.59c0-1.586.205-3.124.59-4.59m0 9.18a23.848 23.848 0 018.835 2.535M10.34 6.66a23.847 23.847 0 008.835-2.535m0 0A23.74 23.74 0 0018.795 3m.38 1.125a23.91 23.91 0 011.014 5.395m-1.014 8.855c-.118.38-.245.754-.38 1.125m.38-1.125a23.91 23.91 0 001.014-5.395m0-3.46c.495.413.811 1.035.811 1.73s-.316 1.317-.811 1.73m0-3.46a24.347 24.347 0 010 3.46" />
            </svg>
          </span>
          <div>
            <h2 className="text-base font-bold text-navy">Ad gate</h2>
            <p className="text-[11px] text-slate">
              Shown when a customer claims a package return on the Tasks page.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="ad-url" className="form-label">
              Ad link (Adsterra direct link)
            </label>
            <input
              id="ad-url"
              type="url"
              value={adUrl}
              onChange={(event) => setAdUrl(event.target.value)}
              placeholder="https://www.highperformanceformat.com/…"
              spellCheck={false}
              disabled={loading}
              className="form-input font-mono text-sm"
            />
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate">
              Leave it empty to let claims run without an ad. When set, Claim opens this link in a
              new tab and the button unlocks after the wait time below.
            </p>
          </div>

          <div className="max-w-[220px]">
            <label htmlFor="ad-seconds" className="form-label">
              Wait time (seconds)
            </label>
            <input
              id="ad-seconds"
              type="number"
              min="3"
              max="120"
              step="1"
              inputMode="numeric"
              value={seconds}
              onChange={(event) => setSeconds(event.target.value)}
              disabled={loading}
              className="form-input text-sm"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={save}
          disabled={saving || loading}
          className="btn-gradient mt-4 w-full text-sm disabled:cursor-wait disabled:opacity-70 sm:w-auto"
        >
          {saving ? "Saving…" : "Save settings"}
        </button>
      </section>
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function NoAccessPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      if (isSupabaseConfigured()) {
        await createClient().auth.signOut();
      }
    } catch {
      // Always return to the sign-in form.
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#EFF4FF] via-[#F8FAFF] to-[#EFF6FF] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-8 text-center shadow-card-elevated">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/10 text-red-500">
          <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" strokeWidth={1.6} stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z"
            />
          </svg>
        </div>
        <h1 className="text-xl font-extrabold text-navy">Admin access required</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate">
          This account is signed in but is not on the admin roster. Ask the owner to add your email
          from the Admins page, then sign in again.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <button
            type="button"
            onClick={signOut}
            disabled={busy}
            className="btn-gradient w-full text-sm disabled:cursor-wait disabled:opacity-70"
          >
            {busy ? "Signing out…" : "Sign out"}
          </button>
          <Link href="/login" className="btn-secondary w-full text-sm">
            Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

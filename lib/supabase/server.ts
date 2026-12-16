import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { sessionCookieDefaults } from "./cookies";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, { ...sessionCookieDefaults(), ...options })
            );
          } catch {
            // Called from a Server Component where cookie writes are ignored.
            // Middleware refreshes the session in that case.
          }
        },
      },
    }
  );
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

// True when the request carries Supabase session cookies (including chunked
// `sb-<ref>-auth-token` parts). Lets callers skip the network round-trip when
// there is clearly nothing to verify.
export function hasSessionCookies(all: { name: string }[]): boolean {
  return all.some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
}

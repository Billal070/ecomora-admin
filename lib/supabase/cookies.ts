// Persistent-session cookie defaults shared by every Supabase client.
// `path "/"` + SameSite=Lax keep the admin session alive across refreshes;
// `Secure` is only used over HTTPS so http://localhost keeps working.

export const SESSION_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export interface SessionCookieDefaults {
  path: "/";
  sameSite: "lax";
  secure: boolean;
  maxAge: number;
}

function shouldUseSecureCookies(): boolean {
  if (typeof process !== "undefined" && process.env?.NODE_ENV === "production") {
    return true;
  }
  if (typeof window !== "undefined" && window.location.protocol === "https:") {
    return true;
  }
  return false;
}

export function sessionCookieDefaults(): SessionCookieDefaults {
  return {
    path: "/",
    sameSite: "lax",
    secure: shouldUseSecureCookies(),
    maxAge: SESSION_COOKIE_MAX_AGE,
  };
}

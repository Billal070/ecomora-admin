import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AdminNav from "@/components/admin/AdminNav";
import ThemeToggle from "@/components/admin/ThemeToggle";
import { ToastProvider } from "@/components/admin/Toast";
import { createClient, hasSessionCookies, isSupabaseConfigured } from "@/lib/supabase/server";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();

  if (!isSupabaseConfigured() || !hasSessionCookies(cookieStore.getAll())) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Every admin page is gated by the database roster, not by the URL.
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) {
    redirect("/no-access");
  }

  return (
    <ToastProvider>
      <div className="min-h-screen bg-gradient-to-b from-primary/[0.06] via-pale to-surface">
        <AdminNav email={user.email ?? "admin"} />
        <main className="lg:pl-64">
          <div className="mx-auto w-full max-w-7xl px-4 pb-16 pt-28 sm:px-6 lg:pt-6">
            <div className="mb-3 hidden justify-end lg:flex">
              <ThemeToggle />
            </div>
            {children}
          </div>
        </main>
      </div>
    </ToastProvider>
  );
}

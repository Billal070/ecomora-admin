import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Ecomora Admin",
    template: "%s · Ecomora Admin",
  },
  description: "Ecomora admin console — approvals, customers, packages and payouts.",
  robots: { index: false, follow: false },
};

const THEME_COOKIE = "ecomora-admin-theme";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // The theme lives in a cookie so the server renders the right class on the
  // first paint (no flash) and it survives reloads and restarts.
  const theme = (await cookies()).get(THEME_COOKIE)?.value;
  const dark = theme === "dark";

  return (
    <html
      lang="en"
      className={`${inter.variable}${dark ? " dark" : ""}`}
      suppressHydrationWarning
    >
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}

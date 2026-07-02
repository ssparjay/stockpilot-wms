import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Providers } from "@/components/feedback";
import { ensureSeeded, ensureDemoAccounts } from "@/lib/seed";

export const metadata: Metadata = {
  title: "StockPilot — Warehouse Inventory System",
  description:
    "Scan inbound and outbound stock, manage your masterfile, and monitor inventory in real time.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Kick off schema+seed provisioning in the background WITHOUT blocking page
  // rendering. This guarantees the login page always renders quickly even if
  // the database is slow/unreachable. The login API route awaits its own copy
  // (time-bounded) before validating credentials, so login is reliable while
  // page navigation never hangs.
  // Kick off schema+seed provisioning in the background WITHOUT blocking page
  // rendering. ensureDemoAccounts guarantees the demo logins always work; the
  // login route also awaits it, so login is reliable while navigation never hangs.
  void ensureSeeded().catch(() => {});
  void ensureDemoAccounts().catch(() => {});

  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

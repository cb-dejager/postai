import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { shouldAllowClientSessionGate } from "@/lib/auth/cookies";
import { getCurrentUser } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";
import { AppSessionGate, AppSessionProvider } from "@/components/auth/app-session";

export const dynamic = "force-dynamic";

/** Every page inside (app) requires a verified session in PostgreSQL. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (user) {
    return (
      <AppSessionProvider user={user}>
        <AppShell user={user}>{children}</AppShell>
      </AppSessionProvider>
    );
  }

  if (await shouldAllowClientSessionGate()) {
    return <AppSessionGate>{children}</AppSessionGate>;
  }

  redirect("/login");
}

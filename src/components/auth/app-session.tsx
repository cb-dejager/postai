"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button, Spinner } from "@/components/ui";
import { api, ApiError, clearFallbackSessionToken } from "@/lib/api-client";
import { useI18n } from "@/i18n/provider";
import type { SessionUser } from "@/lib/types";

const AppSessionContext = createContext<SessionUser | null>(null);

export function AppSessionProvider({ user, children }: { user: SessionUser; children: ReactNode }) {
  return <AppSessionContext value={user}>{children}</AppSessionContext>;
}

export function useAppUser(): SessionUser | null {
  return useContext(AppSessionContext);
}

/** If a preview can't send a cookie with its RSC navigation, verify the tab's session via the API. */
export function AppSessionGate({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api<{ user: SessionUser }>("/api/auth/me", { signal })
      .then(({ user }) => {
        if (!signal.aborted) { setUser(user); setUnavailable(false); }
      })
      .catch((error) => {
        if (signal.aborted) return;
        if (!(error instanceof ApiError && error.status === 401)) {
          setUnavailable(true);
          return;
        }
        clearFallbackSessionToken();
        setUser(null);
        const next = `${pathname}${window.location.search}${window.location.hash}`;
        router.replace(`/login?next=${encodeURIComponent(next)}`);
      });
    return () => controller.abort();
  }, [pathname, router, attempt]);

  if (unavailable && !user) {
    return (
      <div className="grid min-h-screen place-content-center justify-items-center gap-4">
        <p>{t("err.generic")}</p>
        <Button icon={<RefreshCw className="size-4" aria-hidden />} onClick={() => { setUnavailable(false); setAttempt((v) => v+1); }}>{t("common.retry")}</Button>
      </div>
    );
  }
  if (!user) return <div className="grid min-h-screen place-items-center" aria-busy="true"><Spinner className="size-7" /></div>;
  return (
    <AppSessionProvider user={user}>
      <AppShell user={user}>{children}</AppShell>
    </AppSessionProvider>
  );
}

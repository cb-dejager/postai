"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, api, clearFallbackSessionToken, setFallbackSessionToken, USER_SESSION_HEADER } from "@/lib/api-client";
import { errorKey, type MessageKey } from "@/i18n/messages";
import type { SessionUser } from "@/lib/types";

type Mode = "register" | "login" | "demo";
type Credentials = { email: string; password: string; name?: string };
// Public example credentials, also shown next to the demo button on the sign-in form.
const exampleAccount = { email: "demo@postai.app", password: "demo1234" };

export function useSignIn(destination: string) {
  const [pending, setPending] = useState<Mode | null>(null);
  const [error, setError] = useState<MessageKey | null>(null);
  const router = useRouter();

  async function signIn(mode: Mode, fields?: Credentials) {
    if (pending) return;
    setPending(mode);
    setError(null);
    try {
      const { user, token } = await api<{ user: SessionUser; token: string }>(
        mode === "register" ? "/api/auth/register" : "/api/auth/login",
        { method: "POST", cookieOnly: true, json: mode === "demo" ? exampleAccount : fields },
      );
      if (!token || !user?.id) throw new ApiError("generic", 502);
      // One request verifies both the freshly issued token and the HttpOnly cookie, if present.
      const session = await api<{ user: SessionUser; cookieActive: boolean }>("/api/auth/me", {
        headers: { [USER_SESSION_HEADER]: token }, cookieOnly: true,
      });
      if (session.user?.id !== user.id) throw new ApiError("unauthorized", 401);
      if (session.cookieActive) clearFallbackSessionToken();
      else setFallbackSessionToken(token);

      // A soft transition retains both the language and an in-memory-only login.
      if (mode === "demo") router.push(destination);
      else router.replace(destination);
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "generic";
      setError(code === "unauthorized" ? "err.cookies_blocked" : errorKey(code));
      setPending(null);
    }
  }

  return { pending, error, clearError: () => setError(null), signIn };
}

import {
  api,
  ApiError,
  clearFallbackSessionToken,
  setFallbackSessionToken,
  USER_SESSION_HEADER,
} from "@/lib/api-client";
import type { SessionUser } from "@/lib/types";

/**
 * Confirms a freshly issued session token (passkey or social sign-in) against
 * /api/auth/me, mirroring the password sign-in: the HttpOnly cookie is
 * preferred, the in-memory fallback token covers cookie-blocked browsers.
 * Returns true when the cookie is active.
 */
export async function establishSession(
  token: string,
  user: SessionUser,
): Promise<boolean> {
  const session = await api<{ user: SessionUser; cookieActive: boolean }>(
    "/api/auth/me",
    {
      headers: { [USER_SESSION_HEADER]: token },
      cookieOnly: true,
    },
  );
  if (session.user?.id !== user.id) throw new ApiError("unauthorized", 401);
  if (session.cookieActive) clearFallbackSessionToken();
  else setFallbackSessionToken(token);
  return session.cookieActive;
}

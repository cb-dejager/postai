import { errorKey, type MessageKey } from "@/i18n/messages";

export const USER_SESSION_HEADER = "x-postai-session";
/** Mirrors ADMIN_HEADER in src/lib/auth/admin.ts (preview gateways may drop it). */
export const ADMIN_SESSION_HEADER = "x-postai-admin";

/**
 * Only used when a verified sign-in cookie did not round-trip. In sandboxed
 * frames even evaluating `window.sessionStorage` can throw a SecurityError.
 * Keep each token private to the current document if the tab store is denied.
 * Never persist credentials to localStorage, URLs or a server module global.
 */
function tabToken(key: string) {
  let memory: string | null | undefined;

  function get() {
    if (typeof window === "undefined") return null;
    if (memory !== undefined) return memory;
    try {
      // Clean up tokens left on disk by older versions. Do not restore these.
      window.localStorage.removeItem(key);
    } catch { /* Not available in some previews. */ }
    try {
      memory = window.sessionStorage.getItem(key) || null;
    } catch {
      memory = null;
    }
    return memory;
  }

  function save(value: string | null) {
    if (typeof window === "undefined") return;
    memory = value;
    try {
      if (value) window.sessionStorage.setItem(key, value);
      else window.sessionStorage.removeItem(key);
    } catch { /* Memory is already updated. */ }
  }

  return { get, set: (value: string) => save(value), clear: () => save(null) };
}

export const adminToken = tabToken("postai.iframe_admin");
const userToken = tabToken("postai.iframe_session");
export const getFallbackSessionToken = userToken.get;
export const setFallbackSessionToken = userToken.set;
export const clearFallbackSessionToken = userToken.clear;

export class ApiError extends Error {
  constructor(readonly code: string, readonly status: number) {
    super(code);
    this.name = "ApiError";
  }
}

type ApiInit = Omit<RequestInit, "body"> & { json?: unknown; body?: BodyInit | null; cookieOnly?: boolean };

/** Same-origin JSON API. User credentials come from the session store; admin
 * requests additionally carry the tab credential so every admin route (not just
 * the print queue) works when the preview proxy drops cookies. */
export async function api<T = unknown>(url: string, init: ApiInit = {}): Promise<T> {
  const { json, headers: initHeaders, body: initBody, cookieOnly, ...rest } = init;
  const headers = new Headers(initHeaders);
  let body = initBody;
  if (json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(json);
  }

  if (!cookieOnly && url.startsWith("/api/") && !url.startsWith("/api/admin/")) {
    const token = userToken.get();
    if (token && !headers.has(USER_SESSION_HEADER)) headers.set(USER_SESSION_HEADER, token);
  }
  if (!cookieOnly && url.startsWith("/api/admin/")) {
    const token = adminToken.get();
    if (token && !headers.has(ADMIN_SESSION_HEADER)) headers.set(ADMIN_SESSION_HEADER, token);
  }
  const response = await fetch(url, {
    ...rest,
    body,
    headers,
    cache: "no-store",
    credentials: "same-origin",
    mode: "same-origin",
    redirect: "error",
  });

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    const code = data && typeof data === "object" && "error" in data && typeof data.error === "string"
      ? data.error
      : "generic";
    throw new ApiError(code, response.status);
  }
  return data as T;
}

export function describeError(error: unknown, t: (key: MessageKey) => string): string {
  return error instanceof ApiError ? t(errorKey(error.code)) : t("err.generic");
}

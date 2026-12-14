import { headers } from "next/headers";

/**
 * Request-aware cookie options for authentication and admin sessions.
 *
 * Inside embedded HTTPS previews (cross-site iframes), browsers drop `SameSite=Lax`
 * and `SameSite=Strict` cookies (and ignore `SameSite=None` without `Secure`).
 * Using `SameSite=None; Secure; Partitioned` (CHIPS) over HTTPS lets httpOnly
 * cookies work both in top-level production tabs and inside cross-site preview iframes,
 * while plain `http://localhost` keeps `SameSite=Lax` so local browsers and curl work.
 */

const LOCAL_HOST_RE = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?$/;

export async function isHttpsRequest(req?: Request): Promise<boolean> {
  if ((process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://")) return true;
  if (req && req.url.startsWith("https://")) return true;

  const h = req ? req.headers : await headers();

  const forwardedProto = h.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (forwardedProto === "https") return true;

  const forwarded = h.get("forwarded")?.toLowerCase() ?? "";
  if (forwarded.includes("proto=https")) return true;

  const origin = h.get("origin")?.toLowerCase() ?? "";
  if (origin.startsWith("https://")) return true;

  const referer = h.get("referer")?.toLowerCase() ?? "";
  if (referer.startsWith("https://")) return true;

  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  if (host && !LOCAL_HOST_RE.test(host) && !origin.startsWith("http://")) {
    return true;
  }

  return false;
}

export interface AuthCookieOptions {
  httpOnly: true;
  path: "/";
  sameSite: "lax" | "none";
  secure: boolean;
  partitioned?: boolean;
  expires?: Date;
  maxAge?: number;
}

export async function authCookieOptions(
  req?: Request,
  timing: { expires?: Date; maxAge?: number } = {},
): Promise<AuthCookieOptions> {
  if (await isHttpsRequest(req)) {
    return {
      httpOnly: true,
      path: "/",
      sameSite: "none",
      secure: true,
      partitioned: true,
      ...timing,
    };
  }
  return {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: false,
    ...timing,
  };
}

/** Uses matching Secure / SameSite / Partitioned attributes so browsers always evict the cookie. */
export async function clearCookieOptions(req?: Request): Promise<AuthCookieOptions> {
  return authCookieOptions(req, { maxAge: 0, expires: new Date(0) });
}

/**
 * Routing hint only, never an authorization check. App Router navigations are fetches
 * (Sec-Fetch-Dest: empty). Next strips its internal Flight headers before a layout runs.
 * A cookie-less navigation must reach AppSessionGate to verify its in-memory credential.
 * A direct unauthenticated document request still gets a 307, and all data stays behind
 * getCurrentUser() on each API. The fallback also handles proxies omitting Fetch Metadata.
 */
export async function shouldAllowClientSessionGate(): Promise<boolean> {
  const h = await headers();
  const dest = h.get("sec-fetch-dest")?.toLowerCase();
  if (dest) return dest === "empty" || dest === "iframe" || dest === "frame";
  return h.get("sec-fetch-mode") === "cors" || h.get("accept")?.includes("text/x-component") === true
    || h.has("rsc") || h.has("next-router-state-tree") || h.has("referer") || /Mozilla\//i.test(h.get("user-agent") ?? "");
}

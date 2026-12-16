/**
 * Safe handling for problem reports (Fase 4).
 *
 * Everything stored about the *technical* side of a report passes through the
 * whitelists here: a pathname (never query/hash/origin) and a small context
 * object (viewport, locale, user agent). Cookies, headers, session tokens,
 * form contents and letter data are never read, let alone stored.
 */

export const MAX_REPORT_ATTACHMENT_BYTES = 1_000_000;

export const REPORT_ATTACHMENT_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
  "text/plain",
] as const;

/**
 * Reduces client input to a same-origin pathname: `/agenda?x=1#y` → `/agenda`.
 * Anything that is not a plain path (protocol-relative URLs, `javascript:`,
 * absolute URLs, over-long values) is rejected instead of stored.
 */
export function sanitizeReportRoute(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value.startsWith("/") || value.startsWith("//") || value.length > 512) return null;
  // Reject traversal in the raw input: URL parsing would silently normalize
  // `/a/../../etc/passwd` to `/etc/passwd` and hide the `..` segments.
  if (value.includes("..")) return null;
  // No whitespace in the raw path: URL parsing would percent-encode it
  // (`/pa th` → `/pa%20th`) and slip past the character check below.
  if (/\s/.test(value)) return null;
  let pathname: string;
  try {
    pathname = new URL(value, "http://localhost").pathname;
  } catch {
    return null;
  }
  if (
    !pathname.startsWith("/") ||
    pathname.length > 255 ||
    pathname.includes("..") ||
    !/^[\x20-\x7e]*$/.test(pathname) ||
    !/^\/[A-Za-z0-9\-_/.%]*$/.test(pathname)
  ) {
    return null;
  }
  return pathname;
}

/** Clamps a viewport to sane integer bounds; invalid input yields null. */
export function sanitizeViewport(raw: unknown): { w: number; h: number } | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { w, h } = raw as { w?: unknown; h?: unknown };
  if (typeof w !== "number" || typeof h !== "number") return null;
  if (!Number.isInteger(w) || !Number.isInteger(h)) return null;
  if (w < 0 || h < 0 || w > 10000 || h > 10000) return null;
  return { w, h };
}

/**
 * Basename only, no path separators, quotes or control characters — the value
 * ends up in a `Content-Disposition` header and on the admin's disk.
 */
export function sanitizeAttachmentName(raw: unknown): string {
  const base = typeof raw === "string" ? raw.split(/[\\/]/).pop() ?? "" : "";
  const cleaned = base
    .replace(/\s+/g, " ")
    .replace(/[\u0000-\u001f\u007f"]/g, "")
    .trim()
    .slice(0, 255);
  return cleaned || "bijlage";
}

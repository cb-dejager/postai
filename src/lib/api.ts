import { NextResponse } from "next/server";
import type { z, ZodType } from "zod";

/**
 * Helpers for Route Handlers. Errors are returned as `{ error: "<code>" }`,
 * where the code is translated on the client (see `errorKey` in i18n/messages).
 */

export function apiError(code: string, status = 400): NextResponse {
  return NextResponse.json({ error: code }, { status });
}

export type ParseResult<S extends ZodType> =
  { ok: true; data: z.infer<S> } | { ok: false; response: NextResponse };

export async function parseBody<S extends ZodType>(
  req: Request,
  schema: S,
): Promise<ParseResult<S>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return { ok: false, response: apiError("invalid_input", 400) };
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, response: apiError("invalid_input", 422) };
  }
  return { ok: true, data: parsed.data as z.infer<S> };
}

/** Drops keys whose value is undefined, so PATCH only touches the fields that were sent. */
export function withoutUndefined<T extends Record<string, unknown>>(
  value: T,
): Partial<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined),
  ) as Partial<T>;
}

/** Public base URL for redirects (Stripe). Uses NEXT_PUBLIC_APP_URL when set, otherwise the request origin. */
export function appBaseUrl(req: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production") {
    throw new Error("NEXT_PUBLIC_APP_URL is required in production");
  }

  // Behind a proxy/preview the request URL can contain the bind address (0.0.0.0),
  // so prefer the public Host header that the browser actually used.
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (host) {
    const isLocal = /^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/.test(host);
    const forwardedProto = req.headers
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim();
    const proto = forwardedProto || (isLocal ? "http" : "https");
    return `${proto}://${host}`;
  }

  return new URL(req.url).origin;
}

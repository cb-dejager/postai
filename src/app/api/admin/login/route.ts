import { NextResponse } from "next/server";
import { apiError, parseBody } from "@/lib/api";
import { checkAdminPassword, createAdminSession, isAdminConfigured } from "@/lib/auth/admin";
import { adminLoginSchema } from "@/lib/validation";
import { clientIp, peekRateLimit, rateLimit, rateLimitedResponse, resetRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Failed attempts only: a correct unlock never consumes the budget. */
const FAIL_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 10;

export async function POST(req: Request) {
  if (!isAdminConfigured()) return apiError("admin_not_configured", 503);
  if (!req.headers.get("content-type")?.startsWith("application/json")) return apiError("invalid_input", 415);
  const parsed = await parseBody(req, adminLoginSchema);
  if (!parsed.ok) return parsed.response;

  // The admin password is a single shared secret: throttle guesses per client IP
  // before running the comparison, and only count failures.
  const failKey = `admin-login-fail:${clientIp(req)}`;
  const locked = peekRateLimit(failKey, MAX_FAILED_ATTEMPTS, FAIL_WINDOW_MS);
  if (!locked.allowed) return rateLimitedResponse(locked, "admin_locked");

  if (!checkAdminPassword(parsed.data.password)) {
    const failed = rateLimit(failKey, MAX_FAILED_ATTEMPTS, FAIL_WINDOW_MS);
    if (!failed.allowed) return rateLimitedResponse(failed, "admin_locked");
    return apiError("admin_wrong_password", 401);
  }

  resetRateLimit(failKey);
  const token = await createAdminSession(req);
  return NextResponse.json({ ok: true, token }, { headers: { "Cache-Control": "private, no-store" } });
}

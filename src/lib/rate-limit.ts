/**
 * Small in-memory sliding-window rate limiter.
 *
 * Protects the free/public endpoints (AI form analysis, free email) and the
 * credential endpoints against abuse. Per-process by design; for a multi-instance
 * deployment swap the Map for Redis behind the same signature.
 *
 * Note on `clientIp`: the **rightmost** `x-forwarded-for` hop is used — the entry
 * added by the single trusted proxy in front of the app (Traefik/appending
 * proxies put the real client last; anything further left is client-supplied and
 * forgeable). Deployments with a proxy *chain* must ensure the rightmost entry is
 * still the real client. The limiter is best-effort hardening, not a security
 * boundary on its own.
 */

import { NextResponse } from "next/server";

const buckets = new Map<string, number[]>();
let lastSweep = Date.now();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

function liveStamps(key: string, windowMs: number): number[] {
  const now = Date.now();
  return (buckets.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
}

function sweep(windowMs: number, now: number): void {
  if (now - lastSweep <= 60_000) return;
  lastSweep = now;
  for (const [entry, stamps] of buckets) {
    const live = stamps.filter((stamp) => now - stamp < windowMs);
    if (live.length) buckets.set(entry, live);
    else buckets.delete(entry);
  }
}

function blocked(stamps: number[], windowMs: number, now: number): RateLimitResult {
  return {
    allowed: false,
    remaining: 0,
    retryAfterSeconds: Math.max(1, Math.ceil((windowMs - (now - stamps[0]!)) / 1000)),
  };
}

/** Consumes one attempt. Returns `allowed: false` once the window is exhausted. */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  sweep(windowMs, now);

  const stamps = liveStamps(key, windowMs);
  if (stamps.length >= limit) {
    buckets.set(key, stamps);
    return blocked(stamps, windowMs, now);
  }

  stamps.push(now);
  buckets.set(key, stamps);
  return { allowed: true, remaining: limit - stamps.length, retryAfterSeconds: 0 };
}

/**
 * Reads the current window without consuming an attempt.
 *
 * Used by the credential endpoints: they must be able to answer "already locked
 * out" *before* running an expensive password hash, while only failed attempts
 * count towards the budget (successful sign-ins never consume it).
 */
export function peekRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  sweep(windowMs, now);

  const stamps = liveStamps(key, windowMs);
  if (stamps.length >= limit) return blocked(stamps, windowMs, now);
  return { allowed: true, remaining: limit - stamps.length, retryAfterSeconds: 0 };
}

/** Forgets the window for `key` (called after a successful credential check). */
export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

/** Best-effort client IP for anonymous endpoints (works behind the preview proxy). */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded.split(",").map((hop) => hop.trim()).filter(Boolean);
    const rightmost = hops[hops.length - 1];
    if (rightmost) return rightmost;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

/** Coarse fingerprint so a single browser cannot dodge the per-IP limit too easily. */
export function guestKey(req: Request): string {
  const ua = (req.headers.get("user-agent") ?? "").slice(0, 60);
  return `${clientIp(req)}|${ua}`;
}

/** Shared helper: 429 JSON response with `Retry-After` for exhausted windows. */
export function rateLimitedResponse(
  result: RateLimitResult,
  code = "rate_limited",
): NextResponse {
  return NextResponse.json(
    { error: code, retryAfterSeconds: result.retryAfterSeconds },
    {
      status: 429,
      headers: { "Retry-After": String(result.retryAfterSeconds), "Cache-Control": "no-store" },
    },
  );
}

/**
 * Small in-memory sliding-window rate limiter.
 *
 * Protects the free/public endpoints (AI form analysis, free email) and the
 * credential endpoints against abuse. Per-process by design; for a multi-instance
 * deployment swap the Map for Redis behind the same signature.
 */

const buckets = new Map<string, number[]>();
let lastSweep = Date.now();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  if (now - lastSweep > 60_000) {
    lastSweep = now;
    for (const [entry, stamps] of buckets) {
      const live = stamps.filter((stamp) => now - stamp < windowMs);
      if (live.length) buckets.set(entry, live);
      else buckets.delete(entry);
    }
  }

  const stamps = (buckets.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
  if (stamps.length >= limit) {
    buckets.set(key, stamps);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((windowMs - (now - stamps[0])) / 1000)),
    };
  }

  stamps.push(now);
  buckets.set(key, stamps);
  return { allowed: true, remaining: limit - stamps.length, retryAfterSeconds: 0 };
}

/** Best-effort client IP for anonymous endpoints (works behind the preview proxy). */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || req.headers.get("x-real-ip")?.trim() || "unknown";
}

/** Coarse fingerprint so a single browser cannot dodge the per-IP limit too easily. */
export function guestKey(req: Request): string {
  const ua = (req.headers.get("user-agent") ?? "").slice(0, 60);
  return `${clientIp(req)}|${ua}`;
}

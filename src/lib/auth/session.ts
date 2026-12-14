import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { authCookieOptions, clearCookieOptions } from "@/lib/auth/cookies";
import type { SessionUser } from "@/lib/types";

/**
 * Cookie-based sessions (with an optional request-header fallback strictly for cross-site
 * preview iframes where browsers such as Safari ITP block all third-party cookies).
 * The database only ever stores the SHA-256 hash of the opaque 256-bit token.
 */

export const SESSION_COOKIE = "postai_session";
export const SESSION_HEADER = "x-postai-session";
const SESSION_TTL_DAYS = 30;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function readSessionToken(): Promise<string | null> {
  // A stale cookie left by an old preview must not shadow a newly verified tab session.
  const explicit = (await headers()).get(SESSION_HEADER)?.trim();
  const token = explicit ?? (await cookies()).get(SESSION_COOKIE)?.value;
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

/** Call from Route Handlers / Server Actions only. Sets the httpOnly cookie and returns the raw token. */
export async function createSession(userId: string, req?: Request): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await db.insert(sessions).values({ id: hashToken(token), userId, expiresAt });

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, await authCookieOptions(req, { expires: expiresAt }));
  return token;
}

export async function destroySession(req?: Request): Promise<void> {
  const token = await readSessionToken();
  if (token) {
    await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
  }
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", await clearCookieOptions(req));
}

/** Returns the signed-in user or null. Safe to call from Server Components, layouts and Route Handlers. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const token = await readSessionToken();
  if (!token) return null;

  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      plan: users.plan,
      freeEmailsUsed: users.freeEmailsUsed,
      emailCredits: users.emailCredits,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, hashToken(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);

  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    plan: row.plan === "pro" ? "pro" : "free",
    freeEmailsUsed: row.freeEmailsUsed ?? 0,
    emailCredits: row.emailCredits ?? 0,
  };
}

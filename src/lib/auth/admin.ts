import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { and, eq, gt, inArray, lte } from "drizzle-orm";
import { db } from "@/db";
import { adminSessions } from "@/db/schema";
import { authCookieOptions, clearCookieOptions } from "@/lib/auth/cookies";

const ADMIN_COOKIE = "postai_admin";
const ADMIN_HEADER = "x-postai-admin";
const MAX_AGE_SECONDS = 12 * 60 * 60;

export function isAdminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD);
}

export function checkAdminPassword(input: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  const digest = (value: string) => createHash("sha256").update(value, "utf8").digest();
  return timingSafeEqual(digest(input), digest(expected));
}

/** A new, revocable random token per login. Password rotation invalidates all prior ids. */
function sessionId(token: string | undefined): string | null {
  const password = process.env.ADMIN_PASSWORD;
  if (!password || !token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return createHmac("sha256", password).update(`admin:v2:${token}`).digest("hex");
}

export async function createAdminSession(req: Request) {
  const token = randomBytes(32).toString("hex");
  const id = sessionId(token);
  if (!id) throw new Error("Admin is not configured");
  const expiresAt = new Date(Date.now() + MAX_AGE_SECONDS * 1000);
  await db.transaction(async (tx) => {
    await tx.delete(adminSessions).where(lte(adminSessions.expiresAt, new Date()));
    await tx.insert(adminSessions).values({ id, expiresAt });
  });
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, token, await authCookieOptions(req, { maxAge: MAX_AGE_SECONDS }));
  return token;
}

/**
 * The optional JSON credential is restricted to same-origin admin POST/PATCH
 * calls, for embedded previews whose proxies also drop custom headers.
 */
async function requestTokens(req?: Request) {
  const [jar, h] = await Promise.all([cookies(), headers()]);
  let bodyToken: string | undefined;
  if (req && req.method !== "GET" && req.headers.get("content-type")?.startsWith("application/json")) {
    const body: unknown = await req.clone().json().catch(() => null);
    if (body && typeof body === "object" && "sessionToken" in body && typeof body.sessionToken === "string") {
      bodyToken = body.sessionToken;
    }
  }
  return { explicit: bodyToken ?? h.get(ADMIN_HEADER)?.trim(), cookie: jar.get(ADMIN_COOKIE)?.value };
}

export async function adminAccess(req?: Request): Promise<"cookie" | "tab" | null> {
  const { explicit, cookie } = await requestTokens(req);
  const token = explicit ?? cookie;
  const id = sessionId(token);
  if (!id) return null;
  const [active] = await db.select({ id: adminSessions.id }).from(adminSessions)
    .where(and(eq(adminSessions.id, id), gt(adminSessions.expiresAt, new Date()))).limit(1);
  if (!active) return null;
  return cookie === token ? "cookie" : "tab";
}

export async function isAdminAuthenticated(req?: Request): Promise<boolean> {
  return (await adminAccess(req)) !== null;
}

export async function destroyAdminSession(req: Request) {
  const { explicit, cookie } = await requestTokens(req);
  const ids = [sessionId(explicit), sessionId(cookie)].filter((id): id is string => id !== null);
  if (ids.length) await db.delete(adminSessions).where(inArray(adminSessions.id, ids));
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, "", await clearCookieOptions(req));
}

import { randomBytes, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { getResolvedSettings } from "@/lib/system-settings";
import { appleClientSecret } from "@/lib/auth/apple-jwt";

/**
 * Server-side Google / Apple sign-in helpers. Everything here talks to the
 * providers only when the operator has stored credentials in the admin
 * settings — without configuration the entry routes simply bounce back to
 * /login and the auth form hides its social buttons.
 */

export type SocialProvider = "google" | "apple";

export interface SocialProfile {
  sub: string;
  email: string | null;
  name: string | null;
}

export interface SocialConfig {
  google: { clientId: string; clientSecret: string } | null;
  apple: { clientId: string; teamId: string; keyId: string; secret: string } | null;
}

export async function getSocialConfig(): Promise<SocialConfig> {
  const s = await getResolvedSettings();
  return {
    google:
      s.googleClientId && s.googleClientSecret
        ? { clientId: s.googleClientId, clientSecret: s.googleClientSecret }
        : null,
    apple:
      s.appleClientId && s.appleTeamId && s.appleKeyId && s.appleSecret
        ? {
            clientId: s.appleClientId,
            teamId: s.appleTeamId,
            keyId: s.appleKeyId,
            secret: s.appleSecret,
          }
        : null,
  };
}

export async function getSocialLoginFlags(): Promise<{
  google: boolean;
  apple: boolean;
}> {
  const config = await getSocialConfig();
  return { google: Boolean(config.google), apple: Boolean(config.apple) };
}

/** Only same-site relative redirects may travel through the OAuth round trip. */
export function safeNext(value: string | null | undefined): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return "/dashboard";
  }
  try {
    const url = new URL(value, "https://postai.invalid");
    if (url.origin !== "https://postai.invalid" || url.pathname.startsWith("//") || url.pathname === "/login" || url.pathname.startsWith("/api/")) {
      return "/dashboard";
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/dashboard";
  }
}

export function redirectUri(req: Request, path: string): string {
  return `${new URL(req.url).origin}${path}`;
}

const OAUTH_STATE_COOKIE = "postai_oauth";

/**
 * Stores the CSRF state plus the post-login destination in one short-lived
 * httpOnly cookie; the query `state` carries only a random nonce.
 */
export function issueOAuthState(
  provider: SocialProvider,
  next: string,
  req: Request,
): { state: string; apply: (res: Response) => void } {
  const state = randomBytes(16).toString("hex");
  const value = JSON.stringify({ p: provider, s: state, n: next });
  const secure = new URL(req.url).protocol === "https:";
  return {
    state,
    apply: (res) => {
      (res as Response & { cookies: { set: (name: string, value: string, opts: Record<string, unknown>) => void } }).cookies.set(
        OAUTH_STATE_COOKIE,
        value,
        {
          httpOnly: true,
          sameSite: "lax",
          secure,
          path: "/",
          maxAge: 600,
        },
      );
    },
  };
}

/** Validates and consumes the state cookie. Returns null on any mismatch. */
export function consumeOAuthState(
  provider: SocialProvider,
  state: string | null,
  req: Request,
): string | null {
  if (!state || !/^[a-f0-9]{32}$/.test(state)) return null;
  const raw = (req as Request & { cookies: { get: (name: string) => { value: string } | undefined } })
    .cookies?.get?.(OAUTH_STATE_COOKIE)?.value;
  if (!raw) return null;
  let parsed: { p?: string; s?: string; n?: string };
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (parsed.p !== provider || typeof parsed.s !== "string" || typeof parsed.n !== "string") return null;
  const a = Buffer.from(parsed.s);
  const b = Buffer.from(state);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return safeNext(parsed.n);
}

export function clearOAuthStateCookie(res: Response): void {
  (res as Response & { cookies: { set: (name: string, value: string, opts: Record<string, unknown>) => void } }).cookies.set(
    OAUTH_STATE_COOKIE,
    "",
    { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 },
  );
}

/* ------------------------------- providers ------------------------------- */

export function buildGoogleAuthUrl(clientId: string, redirectUri: string, state: string): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export function buildAppleAuthUrl(clientId: string, redirectUri: string, state: string): string {
  const url = new URL("https://appleid.apple.com/auth/authorize");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "name email");
  url.searchParams.set("response_mode", "query");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "login");
  return url.toString();
}

async function exchangeGoogleCode(
  config: { clientId: string; clientSecret: string },
  code: string,
  redirectUri: string,
): Promise<SocialProfile> {
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!tokenRes.ok) throw new Error(`google token exchange failed (${tokenRes.status})`);
  const tokens = (await tokenRes.json()) as { access_token?: string };
  if (!tokens.access_token) throw new Error("google token exchange returned no access token");

  const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!infoRes.ok) throw new Error(`google userinfo failed (${infoRes.status})`);
  const info = (await infoRes.json()) as {
    sub?: string;
    email?: string;
    name?: string;
    given_name?: string;
    family_name?: string;
  };
  if (!info.sub) throw new Error("google userinfo returned no subject");
  const composed =
    info.name || [info.given_name, info.family_name].filter(Boolean).join(" ") || null;
  return { sub: info.sub, email: info.email ?? null, name: composed };
}

async function exchangeAppleCode(
  config: { clientId: string; teamId: string; keyId: string; secret: string },
  code: string,
  redirectUri: string,
): Promise<SocialProfile> {
  const clientSecret = appleClientSecret({
    teamId: config.teamId,
    clientId: config.clientId,
    keyId: config.keyId,
    privateKeyP8: config.secret,
  });
  const tokenRes = await fetch("https://appleid.apple.com/auth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      client_id: config.clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!tokenRes.ok) throw new Error(`apple token exchange failed (${tokenRes.status})`);
  const tokens = (await tokenRes.json()) as { id_token?: string };
  if (!tokens.id_token) throw new Error("apple token exchange returned no id_token");

  // The id_token comes straight from Apple's TLS endpoint in our own exchange,
  // so it is consumed without signature re-verification (it is never taken from
  // the client). Decode the claims only.
  const part = tokens.id_token.split(".")[1];
  if (!part) throw new Error("malformed apple id_token");
  const claims = JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as {
    sub?: string;
    email?: string;
  };
  if (!claims.sub) throw new Error("apple id_token has no subject");
  return { sub: claims.sub, email: claims.email ?? null, name: null };
}

export async function exchangeSocialCode(
  provider: SocialProvider,
  code: string,
  redirectUri: string,
): Promise<SocialProfile> {
  const config = await getSocialConfig();
  if (provider === "google") {
    if (!config.google) throw new Error("google login is not configured");
    return exchangeGoogleCode(config.google, code, redirectUri);
  }
  if (!config.apple) throw new Error("apple login is not configured");
  return exchangeAppleCode(config.apple, code, redirectUri);
}

/* ------------------------------ account link ----------------------------- */

/**
 * Resolves the local account for an OAuth profile: existing provider link
 * first, then the same e-mail address, otherwise a fresh account with a random
 * unusable password (social users never type it).
 */
export async function upsertSocialUser(
  provider: SocialProvider,
  profile: SocialProfile,
): Promise<{ userId: string; created: boolean }> {
  const isGoogle = provider === "google";
  const providerMatch = isGoogle
    ? eq(users.googleId, profile.sub)
    : eq(users.appleId, profile.sub);
  const providerValues = isGoogle
    ? { googleId: profile.sub }
    : { appleId: profile.sub };

  const [byProvider] = await db
    .select({ id: users.id })
    .from(users)
    .where(providerMatch)
    .limit(1);
  if (byProvider) return { userId: byProvider.id, created: false };

  const email = profile.email?.trim().toLowerCase() || null;
  if (email && email !== "demo@postai.app") {
    const [byEmail] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (byEmail) {
      await db.update(users).set(providerValues).where(eq(users.id, byEmail.id));
      return { userId: byEmail.id, created: false };
    }
  }

  const fallbackEmail =
    email ?? `${provider}-${profile.sub}@social-login.invalid`;
  const name =
    profile.name?.trim() ||
    (email ? email.split("@")[0] : null) ||
    (provider === "google" ? "Google gebruiker" : "Apple gebruiker");

  const [created] = await db
    .insert(users)
    .values({
      name,
      email: fallbackEmail,
      passwordHash: await hashPassword(randomBytes(32).toString("hex")),
      ...providerValues,
    })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });
  if (created) return { userId: created.id, created: true };

  // Concurrent request won the insert: reuse the row it created.
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, fallbackEmail))
    .limit(1);
  if (!existing) throw new Error("could not create social login account");
  return { userId: existing.id, created: false };
}

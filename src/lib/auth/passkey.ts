import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import type {
  AuthenticationResponseJSON,
  RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { db } from "@/db";
import { users, webauthnCredentials } from "@/db/schema";

/**
 * Passkey (WebAuthn) helpers: RP configuration derived from the request,
 * short-lived challenge cookies shared between the options and verify calls,
 * and thin wrappers around @simplewebauthn/server.
 */

export const PASSKEY_RP_NAME = "PostAI";
const CHALLENGE_COOKIE = "postai_pk_challenge";

/**
 * The origin the browser actually used. Deriving it from `req.url` is not
 * reliable: the Next dev server reports its bind hostname (e.g. 0.0.0.0)
 * instead of the Host the browser sent, and WebAuthn rejects an rpID that is
 * not a suffix of the page origin — so prefer Origin, then Host.
 */
export function passkeyOrigin(req: Request): string {
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      const url = new URL(origin);
      if (url.protocol === "http:" || url.protocol === "https:") return url.origin;
    } catch {
      // fall through to the Host header
    }
  }
  const host = req.headers.get("host");
  if (host) {
    const forwarded = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const protocol =
      forwarded === "http" || forwarded === "https"
        ? forwarded
        : host.startsWith("localhost") || host.startsWith("127.")
          ? "http"
          : "https";
    return `${protocol}://${host}`;
  }
  return new URL(req.url).origin;
}

export function passkeyRpId(req: Request): string {
  return new URL(passkeyOrigin(req)).hostname;
}

type ChallengePayload = {
  mode: "register" | "login";
  challenge: string;
  email: string;
};

type CookieCapableResponse = Response & {
  cookies: {
    set: (
      name: string,
      value: string,
      opts: {
        httpOnly: true;
        sameSite: "lax";
        secure: boolean;
        path: string;
        maxAge: number;
      },
    ) => void;
  };
};

/** Stores the challenge (and target account) until the verify call arrives. */
export function issuePasskeyChallenge(
  mode: ChallengePayload["mode"],
  challenge: string,
  email: string,
  req: Request,
): (res: Response) => void {
  const value = JSON.stringify({ mode, challenge, email } satisfies ChallengePayload);
  const secure = passkeyOrigin(req).startsWith("https:");
  return (res) => {
    (res as CookieCapableResponse).cookies.set(CHALLENGE_COOKIE, value, {
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/",
      maxAge: 600,
    });
  };
}

/** Reads and clears the challenge cookie; returns null on any mismatch. */
export function consumePasskeyChallenge(
  mode: ChallengePayload["mode"],
  req: Request,
): ChallengePayload | null {
  const raw = (
    req as Request & {
      cookies?: { get?: (name: string) => { value: string } | undefined };
    }
  ).cookies?.get?.(CHALLENGE_COOKIE)?.value;
  if (!raw) return null;
  let parsed: ChallengePayload;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (
    parsed.mode !== mode ||
    typeof parsed.challenge !== "string" ||
    typeof parsed.email !== "string"
  ) {
    return null;
  }
  return parsed;
}

export function clearPasskeyChallenge(res: Response): void {
  (res as CookieCapableResponse).cookies.set(CHALLENGE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    path: "/",
    maxAge: 0,
  });
}

export async function registrationOptions(
  req: Request,
  email: string,
  excludeCredentialIds: string[] = [],
): Promise<{ options: Awaited<ReturnType<typeof generateRegistrationOptions>>; challenge: string }> {
  const options = await generateRegistrationOptions({
    rpName: PASSKEY_RP_NAME,
    rpID: passkeyRpId(req),
    userName: email,
    userDisplayName: "",
    authenticatorSelection: {
      residentKey: "preferred",
      userVerification: "preferred",
    },
    excludeCredentials: excludeCredentialIds.map((id) => ({ id })),
  });
  return { options, challenge: options.challenge };
}

export async function authenticationOptions(
  req: Request,
  credentialIds: string[],
  transports: (string | null)[],
): Promise<{ options: Awaited<ReturnType<typeof generateAuthenticationOptions>>; challenge: string }> {
  const options = await generateAuthenticationOptions({
    rpID: passkeyRpId(req),
    allowCredentials: credentialIds.map((id, index) => ({
      id,
      transports: transports[index] ? [transports[index] as string] : undefined,
    })),
    userVerification: "preferred",
  });
  return { options, challenge: options.challenge };
}

export async function verifyRegistration(
  req: Request,
  expectedChallenge: string,
  response: RegistrationResponseJSON,
): Promise<{
  credentialId: string;
  publicKey: string;
  counter: number;
  transports: string | null;
}> {
  const result = await verifyRegistrationResponse({
    response,
    expectedChallenge,
    expectedOrigin: passkeyOrigin(req),
    expectedRPID: passkeyRpId(req),
  });
  if (!result.verified || !result.registrationInfo) {
    throw new Error("passkey registration verification failed");
  }
  const { credential } = result.registrationInfo;
  return {
    credentialId: credential.id,
    publicKey: Buffer.from(credential.publicKey).toString("base64url"),
    counter: credential.counter,
    transports:
      response.response.transports?.join(",") ??
      credential.transports?.join(",") ??
      null,
  };
}

export async function verifyAuthentication(
  req: Request,
  expectedChallenge: string,
  response: AuthenticationResponseJSON,
  stored: { publicKey: string; counter: number; transports: string | null },
): Promise<{ newCounter: number }> {
  const result = await verifyAuthenticationResponse({
    response,
    expectedChallenge,
    expectedOrigin: passkeyOrigin(req),
    expectedRPID: passkeyRpId(req),
    credential: {
      id: response.id,
      publicKey: new Uint8Array(
        Buffer.from(stored.publicKey, "base64url"),
      ),
      counter: stored.counter,
      transports: stored.transports ? stored.transports.split(",") : undefined,
    },
  });
  if (!result.verified) throw new Error("passkey login verification failed");
  return { newCounter: result.authenticationInfo.newCounter };
}

export async function listCredentials(userId: string) {
  return db
    .select({
      id: webauthnCredentials.id,
      transports: webauthnCredentials.transports,
      counter: webauthnCredentials.counter,
      publicKey: webauthnCredentials.publicKey,
    })
    .from(webauthnCredentials)
    .where(eq(webauthnCredentials.userId, userId));
}

export async function updateCredentialCounter(
  credentialId: string,
  counter: number,
): Promise<void> {
  await db
    .update(webauthnCredentials)
    .set({ counter })
    .where(eq(webauthnCredentials.id, credentialId));
}

/** Random unusable password for accounts created through the passkey flow. */
export function placeholderPasswordHashInput(): string {
  return randomBytes(32).toString("hex");
}

export async function findUserByEmail(email: string) {
  const [row] = await db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  return row ?? null;
}

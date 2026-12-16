import { NextResponse } from "next/server";
import { z } from "zod";
import type { AuthenticationResponseJSON } from "@simplewebauthn/server";
import { apiError, parseBody } from "@/lib/api";
import {
  clearPasskeyChallenge,
  consumePasskeyChallenge,
  findUserByEmail,
  listCredentials,
  updateCredentialCounter,
  verifyAuthentication,
} from "@/lib/auth/passkey";
import { createSession } from "@/lib/auth/session";
import { ensureDemoData } from "@/lib/seed";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255).optional(),
  response: z.custom<AuthenticationResponseJSON>(
    (value) =>
      typeof value === "object" &&
      value !== null &&
      typeof (value as AuthenticationResponseJSON).id === "string" &&
      typeof (value as AuthenticationResponseJSON).rawId === "string",
  ),
});

/** POST /api/auth/passkey/login — verifies the assertion and issues a session. */
export async function POST(req: Request) {
  const parsed = await parseBody(req, loginSchema);
  if (!parsed.ok) return parsed.response;

  const challenge = consumePasskeyChallenge("login", req);
  if (!challenge) return apiError("passkey_challenge_expired", 400);

  await ensureDemoData();
  const user = await findUserByEmail(challenge.email);
  if (!user) return apiError("unauthorized", 401);

  const credentials = await listCredentials(user.id);
  const credential = credentials.find((c) => c.id === parsed.data.response.id);
  if (!credential) return apiError("unauthorized", 401);

  let verified: Awaited<ReturnType<typeof verifyAuthentication>>;
  try {
    verified = await verifyAuthentication(req, challenge.challenge, parsed.data.response, {
      publicKey: credential.publicKey,
      counter: credential.counter,
      transports: credential.transports,
    });
  } catch {
    return apiError("passkey_verification_failed", 400);
  }

  await updateCredentialCounter(credential.id, verified.newCounter);
  const token = await createSession(user.id, req);
  const res = NextResponse.json(
    {
      ok: true,
      token,
      user: { id: user.id, name: user.name, email: user.email, plan: "free" },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
  clearPasskeyChallenge(res);
  return res;
}

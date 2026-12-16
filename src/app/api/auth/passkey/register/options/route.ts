import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, parseBody } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import {
  findUserByEmail,
  issuePasskeyChallenge,
  listCredentials,
  registrationOptions,
} from "@/lib/auth/passkey";

export const dynamic = "force-dynamic";

const optionsSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255).optional(),
});

/**
 * POST /api/auth/passkey/register/options — WebAuthn creation options either
 * for signing up (unknown e-mail, no session) or for adding a passkey to the
 * signed-in account.
 */
export async function POST(req: Request) {
  const parsed = await parseBody(req, optionsSchema);
  if (!parsed.ok) return parsed.response;

  const sessionUser = await getCurrentUser();

  if (sessionUser) {
    const credentials = await listCredentials(sessionUser.id);
    const { options, challenge } = await registrationOptions(
      req,
      sessionUser.email,
      credentials.map((c) => c.id),
    );
    const res = NextResponse.json({ options, mode: "add" as const });
    issuePasskeyChallenge("register", challenge, sessionUser.email, req)(res);
    return res;
  }

  const email = parsed.data.email;
  if (!email) return apiError("invalid_input", 422);
  const existing = await findUserByEmail(email);
  if (existing) return apiError("email_taken", 409);

  const { options, challenge } = await registrationOptions(req, email);
  const res = NextResponse.json({ options, mode: "signup" as const });
  issuePasskeyChallenge("register", challenge, email, req)(res);
  return res;
}

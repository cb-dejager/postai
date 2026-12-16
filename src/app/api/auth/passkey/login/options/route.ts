import { NextResponse } from "next/server";
import { z } from "zod";
import { parseBody } from "@/lib/api";
import {
  authenticationOptions,
  findUserByEmail,
  issuePasskeyChallenge,
  listCredentials,
} from "@/lib/auth/passkey";
import { clientIp, rateLimit, rateLimitedResponse } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const optionsSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
});

/** POST /api/auth/passkey/login/options — assertion options for a known account. */
export async function POST(req: Request) {
  const parsed = await parseBody(req, optionsSchema);
  if (!parsed.ok) return parsed.response;

  const limited = rateLimit(`passkey-login:${clientIp(req)}`, 30, 60_000);
  if (!limited.allowed) return rateLimitedResponse(limited, "rate_limited");

  const user = await findUserByEmail(parsed.data.email);
  if (!user) return NextResponse.json({ available: false });

  const credentials = await listCredentials(user.id);
  if (credentials.length === 0) return NextResponse.json({ available: false });

  const { options, challenge } = await authenticationOptions(
    req,
    credentials.map((c) => c.id),
    credentials.map((c) => c.transports),
  );
  const res = NextResponse.json({ available: true, options });
  issuePasskeyChallenge("login", challenge, user.email, req)(res);
  return res;
}

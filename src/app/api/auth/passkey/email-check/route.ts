import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, parseBody } from "@/lib/api";
import { findUserByEmail, listCredentials } from "@/lib/auth/passkey";
import { clientIp, rateLimit, rateLimitedResponse } from "@/lib/rate-limit";
import { ensureDemoData } from "@/lib/seed";

export const dynamic = "force-dynamic";

const emailCheckSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
});

/**
 * POST /api/auth/passkey/email-check — tells the sign-in form whether an
 * account exists (and whether it has a passkey) so the UI can route to the
 * password fallback or the sign-up overlay. Rate-limited per IP because the
 * answer deliberately reveals account existence.
 */
export async function POST(req: Request) {
  const parsed = await parseBody(req, emailCheckSchema);
  if (!parsed.ok) return parsed.response;

  const limited = rateLimit(`passkey-email:${clientIp(req)}`, 30, 60_000);
  if (!limited.allowed) return rateLimitedResponse(limited, "rate_limited");

  // Same guarantee as the password login route: the demo workspace exists on
  // a fresh install before anyone checks for it.
  await ensureDemoData();

  const user = await findUserByEmail(parsed.data.email);
  if (!user) return NextResponse.json({ exists: false, hasPasskey: false });
  const credentials = await listCredentials(user.id);
  return NextResponse.json({ exists: true, hasPasskey: credentials.length > 0 });
}

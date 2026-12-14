import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { apiError, parseBody } from "@/lib/api";
import { verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { ensureDemoClientProfiles, ensureDemoData } from "@/lib/seed";
import { loginSchema } from "@/lib/validation";
import { isProduction } from "@/lib/provider-errors";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const parsed = await parseBody(req, loginSchema);
  if (!parsed.ok) return parsed.response;

  // First visit: make sure the demo workspace exists so "Probeer de demo" always works.
  await ensureDemoData();

  const email = parsed.data.email.trim().toLowerCase();
  if (isProduction() && email === "demo@postai.app")
    return apiError("invalid_credentials", 401);
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (
    !user ||
    !(await verifyPassword(parsed.data.password, user.passwordHash))
  ) {
    return apiError("invalid_credentials", 401);
  }

  await ensureDemoClientProfiles(user.id, user.email);
  const token = await createSession(user.id, req);

  return NextResponse.json(
    {
      ok: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        plan: user.plan === "pro" ? "pro" : "free",
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

import { NextResponse } from "next/server";
import { ensureDemoData } from "@/lib/seed";
import { db } from "@/db";
import { users } from "@/db/schema";
import { apiError, parseBody } from "@/lib/api";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { registerSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const parsed = await parseBody(req, registerSchema);
  if (!parsed.ok) return parsed.response;

  const name = parsed.data.name.trim();
  const email = parsed.data.email.trim().toLowerCase();
  if (email === "demo@postai.app") return apiError("email_taken", 409);

  await ensureDemoData();
  const [user] = await db
    .insert(users)
    .values({
      name,
      email,
      passwordHash: await hashPassword(parsed.data.password),
    })
    .onConflictDoNothing({ target: users.email })
    .returning({
      id: users.id,
      name: users.name,
      email: users.email,
      plan: users.plan,
    });
  if (!user) return apiError("email_taken", 409);

  const token = await createSession(user.id, req);

  return NextResponse.json(
    {
      ok: true,
      token,
      user: { id: user.id, name: user.name, email: user.email, plan: "free" },
    },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}

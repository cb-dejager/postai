import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { apiError, parseBody } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

const nameSchema = z.object({
  name: z.string().trim().min(1).max(120),
});

/**
 * POST /api/auth/name — progressive profiling: the sign-up flow asks for a
 * first name only after the passkey exists; it feeds the dashboard greeting
 * and the mail salutation.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const parsed = await parseBody(req, nameSchema);
  if (!parsed.ok) return parsed.response;

  await db.update(users).set({ name: parsed.data.name }).where(eq(users.id, user.id));
  return NextResponse.json({ ok: true, name: parsed.data.name });
}

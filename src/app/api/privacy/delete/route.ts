import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { apiError, parseBody } from "@/lib/api";
import { destroySession, getCurrentUser } from "@/lib/auth/session";
import { privacyDeleteSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * POST /api/privacy/delete  { confirm: "VERWIJDEREN" | "LÖSCHEN" }
 * Right to erasure (AVG art. 17 / DSGVO art. 17): deletes the account and every
 * related row through ON DELETE CASCADE, then clears the session cookies.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const parsed = await parseBody(req, privacyDeleteSchema);
  if (!parsed.ok) return parsed.response;

  const confirm = parsed.data.confirm.trim().toUpperCase();
  if (confirm !== "VERWIJDEREN" && confirm !== "LÖSCHEN") return apiError("invalid_input", 422);

  // The shared demo workspace is public; it must never be deleted by a visitor.
  if (user.email === "demo@postai.app") return apiError("demo_account_protected", 409);

  await db.delete(users).where(eq(users.id, user.id));
  await destroySession(req);

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

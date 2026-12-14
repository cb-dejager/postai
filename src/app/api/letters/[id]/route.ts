import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { letters } from "@/db/schema";
import { apiError, parseBody, withoutUndefined } from "@/lib/api";
import { canLinkSender } from "@/lib/letters/sender-access";
import { getCurrentUser } from "@/lib/auth/session";
import { toLetterDto } from "@/lib/serializers";
import { UUID_RE, letterUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/** GET /api/letters/:id */
export async function GET(_req: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const { id } = await params;
  if (!UUID_RE.test(id)) return apiError("invalid_id", 400);

  const [row] = await db
    .select()
    .from(letters)
    .where(and(eq(letters.id, id), eq(letters.userId, user.id)))
    .limit(1);

  if (!row) return apiError("not_found", 404);
  return NextResponse.json(toLetterDto(row));
}

/** PATCH /api/letters/:id – partial update (text blocks, title, status draft|ready). */
export async function PATCH(req: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const { id } = await params;
  if (!UUID_RE.test(id)) return apiError("invalid_id", 400);

  const parsed = await parseBody(req, letterUpdateSchema);
  if (!parsed.ok) return parsed.response;

  return db.transaction(async (tx) => {
    const { senderProfileId } = parsed.data;
    if (!await canLinkSender(tx, user.id, senderProfileId)) return apiError("sender_missing", 404);
    const [row] = await tx.update(letters).set({
      ...withoutUndefined(parsed.data),
      ...(senderProfileId !== undefined ? { usesClientProfile: Boolean(senderProfileId) } : {}),
      updatedAt: new Date(),
    }).where(and(eq(letters.id, id), eq(letters.userId, user.id))).returning();
    return row ? NextResponse.json(toLetterDto(row)) : apiError("not_found", 404);
  });
}

/** DELETE /api/letters/:id – existing orders keep their snapshot. */
export async function DELETE(_req: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const { id } = await params;
  if (!UUID_RE.test(id)) return apiError("invalid_id", 400);

  const deleted = await db
    .delete(letters)
    .where(and(eq(letters.id, id), eq(letters.userId, user.id)))
    .returning({ id: letters.id });

  if (deleted.length === 0) return apiError("not_found", 404);
  return NextResponse.json({ ok: true });
}

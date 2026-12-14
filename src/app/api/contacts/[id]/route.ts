import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { contacts } from "@/db/schema";
import { apiError, parseBody, withoutUndefined } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { toContactDto } from "@/lib/serializers";
import { UUID_RE, contactUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/** PATCH /api/contacts/:id */
export async function PATCH(req: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const { id } = await params;
  if (!UUID_RE.test(id)) return apiError("invalid_id", 400);

  const parsed = await parseBody(req, contactUpdateSchema);
  if (!parsed.ok) return parsed.response;

  const [row] = await db
    .update(contacts)
    .set({ ...withoutUndefined(parsed.data), updatedAt: new Date() })
    .where(and(eq(contacts.id, id), eq(contacts.userId, user.id)))
    .returning();

  if (!row) return apiError("not_found", 404);
  return NextResponse.json(toContactDto(row));
}

/** DELETE /api/contacts/:id */
export async function DELETE(_req: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const { id } = await params;
  if (!UUID_RE.test(id)) return apiError("invalid_id", 400);

  const deleted = await db
    .delete(contacts)
    .where(and(eq(contacts.id, id), eq(contacts.userId, user.id)))
    .returning({ id: contacts.id });

  if (deleted.length === 0) return apiError("not_found", 404);
  return NextResponse.json({ ok: true });
}

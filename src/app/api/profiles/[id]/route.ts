import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { clientProfiles } from "@/db/schema";
import { apiError, parseBody, withoutUndefined } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { toClientProfileDto } from "@/lib/serializers";
import { UUID_RE, clientProfileUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/** PATCH /api/profiles/:id – update a sender/client profile. */
export async function PATCH(req: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const { id } = await params;
  if (!UUID_RE.test(id)) return apiError("invalid_id", 400);

  const parsed = await parseBody(req, clientProfileUpdateSchema);
  if (!parsed.ok) return parsed.response;

  const data = parsed.data;
  const patch = withoutUndefined({
    ...data,
    references: data.references ? data.references.filter((ref) => ref.label || ref.value) : undefined,
    signatureDataUrl: data.signatureDataUrl === "" ? null : data.signatureDataUrl,
    updatedAt: new Date(),
  });

  const row = await db.transaction(async (tx) => {
    if (data.isDefault === true) {
      const [target] = await tx.select({ id: clientProfiles.id }).from(clientProfiles)
        .where(and(eq(clientProfiles.id, id), eq(clientProfiles.userId, user.id))).for("update");
      if (!target) return undefined;
      await tx.update(clientProfiles).set({ isDefault: false }).where(eq(clientProfiles.userId, user.id));
    }
    const [updated] = await tx
      .update(clientProfiles)
      .set(patch)
      .where(and(eq(clientProfiles.id, id), eq(clientProfiles.userId, user.id)))
      .returning();
    return updated;
  });

  if (!row) return apiError("not_found", 404);
  return NextResponse.json(toClientProfileDto(row));
}

/** DELETE /api/profiles/:id – delete a sender/client profile. */
export async function DELETE(_req: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const { id } = await params;
  if (!UUID_RE.test(id)) return apiError("invalid_id", 400);

  const deleted = await db
    .delete(clientProfiles)
    .where(and(eq(clientProfiles.id, id), eq(clientProfiles.userId, user.id)))
    .returning({ id: clientProfiles.id });

  if (deleted.length === 0) return apiError("not_found", 404);
  return NextResponse.json({ ok: true });
}

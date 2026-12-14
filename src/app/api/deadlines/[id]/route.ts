import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { deadlines } from "@/db/schema";
import { agendaResponse, deadlineDto, listDeadlines, ownedLetter } from "@/lib/agenda/data";
import { apiError, parseBody } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { deadlineUpdateSchema, UUID_RE } from "@/lib/validation";

export const dynamic = "force-dynamic";
type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return apiError("invalid_id", 400);
  const [item] = await listDeadlines(user.id, id);
  return item ? agendaResponse(item) : apiError("not_found", 404);
}

export async function PATCH(req: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return apiError("invalid_id", 400);
  const parsed = await parseBody(req, deadlineUpdateSchema);
  if (!parsed.ok) return parsed.response;
  const { completed, revision, ...fields } = parsed.data;
  const owner = and(eq(deadlines.id, id), eq(deadlines.userId, user.id));

  return db.transaction(async (tx) => {
    const [previous] = await tx.select().from(deadlines).where(owner).for("update");
    if (!previous) return apiError("not_found", 404);
    if (revision !== undefined && previous.revision !== revision) return apiError("deadline_changed", 409);
    const letterId = fields.letterId === undefined ? previous.letterId : fields.letterId;
    const linked = letterId ? await ownedLetter(tx, user.id, letterId) : null;
    if (letterId && !linked) return apiError("not_found", 404);
    const now = new Date();
    const [changed] = await tx.update(deadlines).set({
      ...fields,
      ...(completed !== undefined ? { completedAt: completed ? previous.completedAt ?? now : null } : {}),
      revision: sql`${deadlines.revision} + 1`,
      updatedAt: now,
    }).where(owner).returning();
    return agendaResponse(deadlineDto(changed, linked));
  });
}

export async function DELETE(req: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);
  const { id } = await context.params;
  if (!UUID_RE.test(id)) return apiError("invalid_id", 400);
  const version = new URL(req.url).searchParams.get("revision");
  if (version !== null && (!/^[1-9]\d*$/.test(version) || Number(version) > 2147483647)) return apiError("invalid_input", 422);
  const owner = and(eq(deadlines.id, id), eq(deadlines.userId, user.id));
  const [deleted] = await db.delete(deadlines)
    .where(and(owner, version ? eq(deadlines.revision, Number(version)) : undefined))
    .returning({ id: deadlines.id });
  if (deleted) return agendaResponse({ ok: true });
  if (version) {
    const [exists] = await db.select({ id: deadlines.id }).from(deadlines).where(owner);
    if (exists) return apiError("deadline_changed", 409);
  }
  return apiError("not_found", 404);
}

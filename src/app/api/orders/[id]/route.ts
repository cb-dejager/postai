import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { letters, orders } from "@/db/schema";
import { apiError, parseBody } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { toOrderDto } from "@/lib/serializers";
import { UUID_RE, orderActionSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/** PATCH /api/orders/:id  { action: "cancel" } – only unpaid orders can be cancelled. */
export async function PATCH(req: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const { id } = await params;
  if (!UUID_RE.test(id)) return apiError("invalid_id", 400);

  const parsed = await parseBody(req, orderActionSchema);
  if (!parsed.ok) return parsed.response;

  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, id), eq(orders.userId, user.id)))
    .limit(1);

  if (!order) return apiError("not_found", 404);
  if (order.status !== "pending_payment") return apiError("order_not_cancellable", 409);

  const now = new Date();
  const [updated] = await db
    .update(orders)
    .set({ status: "cancelled", updatedAt: now })
    .where(eq(orders.id, id))
    .returning();

  if (order.letterId) {
    await db
      .update(letters)
      .set({ status: "ready", updatedAt: now })
      .where(and(eq(letters.id, order.letterId), eq(letters.status, "ordered")));
  }

  return NextResponse.json(toOrderDto(updated));
}

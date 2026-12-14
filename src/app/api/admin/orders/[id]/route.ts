import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { letters, orders } from "@/db/schema";
import { apiError, parseBody } from "@/lib/api";
import { isAdminAuthenticated } from "@/lib/auth/admin";
import { createNotification } from "@/lib/notifications";
import { toOrderDto } from "@/lib/serializers";
import { UUID_RE, adminOrderActionSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

/** A concurrent print operator cannot overwrite an earlier tracking code or shipment date. */
export async function PATCH(req: Request, { params }: RouteContext) {
  if (!(await isAdminAuthenticated(req))) return apiError("admin_unauthorized", 401);
  const { id } = await params;
  if (!UUID_RE.test(id)) return apiError("invalid_id", 400);
  const parsed = await parseBody(req, adminOrderActionSchema);
  if (!parsed.ok) return parsed.response;

  const now = new Date();
  const trackingCode = parsed.data.trackingCode?.trim() || null;
  const updated = await db.transaction(async (tx) => {
    const [order] = await tx.update(orders)
      .set({ status: "sent", sentAt: now, trackingCode, updatedAt: now })
      .where(and(eq(orders.id, id), eq(orders.status, "paid")))
      .returning();
    if (order?.letterId) {
      await tx.update(letters).set({ status: "sent", updatedAt: now }).where(eq(letters.id, order.letterId));
    }
    return order;
  });
  if (!updated) return apiError("order_not_pending", 409);

  await createNotification(updated.userId, "order_sent", {
    title: updated.snapshot.title,
    orderId: updated.id,
    trackingCode: updated.trackingCode ?? null,
  });

  return NextResponse.json(toOrderDto(updated), { headers: { "Cache-Control": "private, no-store" } });
}

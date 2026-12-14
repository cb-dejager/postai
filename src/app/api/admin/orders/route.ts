import { NextResponse } from "next/server";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { orders, users } from "@/db/schema";
import { apiError } from "@/lib/api";
import { adminAccess } from "@/lib/auth/admin";
import { ensureDemoData } from "@/lib/seed";
import { toOrderDto } from "@/lib/serializers";
import type { AdminOrderDto } from "@/lib/types";

export const dynamic = "force-dynamic";

/** GET for normal cookie sessions. POST reads the same queue with a temporary preview credential. */
async function listOrders(req: Request) {
  const access = await adminAccess(req);
  if (!access) return apiError("admin_unauthorized", 401);
  await ensureDemoData();
  const rows = await db
    .select({ order: orders, customerName: users.name, customerEmail: users.email })
    .from(orders)
    .innerJoin(users, eq(users.id, orders.userId))
    .where(inArray(orders.status, ["paid", "sent"]))
    .orderBy(desc(orders.paidAt), desc(orders.createdAt));
  const items: AdminOrderDto[] = rows.map(({ order, customerName, customerEmail }) => ({
    ...toOrderDto(order), customerName, customerEmail,
  }));
  return NextResponse.json({ items, cookieActive: access === "cookie" }, { headers: { "Cache-Control": "private, no-store" } });
}

export const GET = listOrders;
export const POST = listOrders;

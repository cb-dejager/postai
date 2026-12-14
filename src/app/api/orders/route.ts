import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { apiError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { toOrderDto } from "@/lib/serializers";

export const dynamic = "force-dynamic";

/** GET /api/orders – the signed-in user's orders, newest first. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const rows = await db
    .select()
    .from(orders)
    .where(eq(orders.userId, user.id))
    .orderBy(desc(orders.createdAt));

  return NextResponse.json({ items: rows.map(toOrderDto) });
}

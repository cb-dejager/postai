import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import type { NotificationDto, NotificationKind, NotificationPayload } from "@/lib/types";

/** Server-side notification helpers. Copy is rendered client-side in NL or DE. */

export async function createNotification(
  userId: string,
  kind: NotificationKind,
  payload: NotificationPayload = {},
): Promise<void> {
  try {
    await db.insert(notifications).values({
      userId,
      kind,
      payload: payload as Record<string, string | number | null>,
    });
  } catch (error) {
    // Notifications are non-critical: a failure must never break the business action.
    console.error("[notifications] create failed", kind, error instanceof Error ? error.name : "unknown");
  }
}

export async function listNotifications(
  userId: string,
  limit = 15,
): Promise<{ items: NotificationDto[]; unread: number }> {
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(limit);

  const [counts] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));

  return {
    items: rows.map((row) => ({
      id: row.id,
      kind: row.kind === "order_sent" ? "order_sent" : "order_paid",
      payload: (row.payload ?? {}) as NotificationPayload,
      readAt: row.readAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    })),
    unread: Number(counts?.count) || 0,
  };
}

export async function markNotificationRead(userId: string, id: string): Promise<void> {
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.id, id), eq(notifications.userId, userId)));
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
}

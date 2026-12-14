import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, parseBody } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/notifications";
import { UUID_RE } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** GET /api/notifications – newest notifications plus the unread counter. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const data = await listNotifications(user.id);
  return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
}

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("mark_read"), id: z.string().regex(UUID_RE) }),
  z.object({ action: z.literal("mark_all") }),
]);

/** POST /api/notifications – { action: "mark_read", id } | { action: "mark_all" } */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const parsed = await parseBody(req, actionSchema);
  if (!parsed.ok) return parsed.response;

  if (parsed.data.action === "mark_read") {
    await markNotificationRead(user.id, parsed.data.id);
  } else {
    await markAllNotificationsRead(user.id);
  }

  return NextResponse.json(await listNotifications(user.id), { headers: { "Cache-Control": "private, no-store" } });
}

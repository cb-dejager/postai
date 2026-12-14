import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { letters } from "@/db/schema";
import { agendaResponse, letterSummary } from "@/lib/agenda/data";
import { apiError, parseBody } from "@/lib/api";
import { canLinkSender } from "@/lib/letters/sender-access";
import { getCurrentUser } from "@/lib/auth/session";
import { toLetterDto } from "@/lib/serializers";
import { letterCreateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** GET /api/letters – all letters of the signed-in user, newest first. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  if (new URL(req.url).searchParams.get("view") === "picker") {
    const items = await db.select(letterSummary).from(letters)
      .where(eq(letters.userId, user.id)).orderBy(desc(letters.updatedAt));
    return agendaResponse({ items });
  }
  const rows = await db
    .select()
    .from(letters)
    .where(eq(letters.userId, user.id))
    .orderBy(desc(letters.updatedAt));

  return NextResponse.json({ items: rows.map(toLetterDto) });
}

/** POST /api/letters – create a letter (draft or ready). */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const parsed = await parseBody(req, letterCreateSchema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  return db.transaction(async (tx) => {
    if (!await canLinkSender(tx, user.id, data.senderProfileId)) return apiError("sender_missing", 404);
    const [row] = await tx.insert(letters).values({
      ...data, userId: user.id, usesClientProfile: Boolean(data.senderProfileId),
    }).returning();
    return NextResponse.json(toLetterDto(row), { status: 201 });
  });
}

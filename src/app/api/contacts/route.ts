import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { contacts } from "@/db/schema";
import { apiError, parseBody } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { toContactDto } from "@/lib/serializers";
import { contactCreateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** GET /api/contacts – saved recipients (instanties) of the signed-in user. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const rows = await db.select().from(contacts).where(eq(contacts.userId, user.id)).orderBy(asc(contacts.name));
  return NextResponse.json({ items: rows.map(toContactDto) });
}

/** POST /api/contacts */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const parsed = await parseBody(req, contactCreateSchema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  const [row] = await db
    .insert(contacts)
    .values({
      userId: user.id,
      name: data.name,
      line1: data.line1,
      line2: data.line2 ?? "",
      country: data.country ?? "DE",
      category: data.category ?? "other",
      notes: data.notes ?? "",
    })
    .returning();

  return NextResponse.json(toContactDto(row), { status: 201 });
}

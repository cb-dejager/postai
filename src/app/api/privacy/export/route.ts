import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { clientProfiles, contacts, deadlines, letters, orders, users } from "@/db/schema";
import { apiError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/**
 * GET /api/privacy/export
 * AVG/DSGVO right of access + data portability: everything PostAI stores about the
 * account, as a downloadable JSON file. The personal knowledge profile lives in the
 * browser (localStorage) and is added client-side.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const [account] = await db
    .select({ id: users.id, name: users.name, email: users.email, plan: users.plan, createdAt: users.createdAt })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  const [letterRows, contactRows, profileRows, orderRows, deadlineRows] = await Promise.all([
    db.select().from(letters).where(eq(letters.userId, user.id)).orderBy(desc(letters.updatedAt)),
    db.select().from(contacts).where(eq(contacts.userId, user.id)),
    db.select().from(clientProfiles).where(eq(clientProfiles.userId, user.id)),
    db.select().from(orders).where(eq(orders.userId, user.id)).orderBy(desc(orders.createdAt)),
    db.select().from(deadlines).where(eq(deadlines.userId, user.id)),
  ]);

  return NextResponse.json(
    {
      exportedAt: new Date().toISOString(),
      generator: "PostAI — AVG/DSGVO export",
      note:
        "Dit bestand bevat alle gegevens die PostAI over jouw account bewaart. Je lokale profiel (Mijn gegevens) wordt aan de client toegevoegd.",
      account,
      letters: letterRows,
      contacts: contactRows,
      clientProfiles: profileRows,
      orders: orderRows,
      deadlines: deadlineRows,
    },
    {
      headers: {
        "Content-Disposition": `attachment; filename="postai-export-${user.id.slice(0, 8)}.json"`,
        "Cache-Control": "no-store",
      },
    },
  );
}

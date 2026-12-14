import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { clientProfiles } from "@/db/schema";
import { apiError, parseBody } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { ensureDemoClientProfiles } from "@/lib/seed";
import { toClientProfileDto } from "@/lib/serializers";
import { clientProfileCreateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** GET /api/profiles – all saved sender/client profiles for the signed-in user. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  await ensureDemoClientProfiles(user.id, user.email);

  const rows = await db
    .select()
    .from(clientProfiles)
    .where(eq(clientProfiles.userId, user.id))
    .orderBy(desc(clientProfiles.isDefault), asc(clientProfiles.label));

  return NextResponse.json({ items: rows.map(toClientProfileDto) });
}

/** POST /api/profiles – create a new sender/client profile (ideal for accountants & Steuerberater). */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const parsed = await parseBody(req, clientProfileCreateSchema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;

  const references = (data.references ?? []).filter((ref) => ref.label || ref.value);
  const signatureDataUrl = data.signatureDataUrl ? data.signatureDataUrl : null;

  const row = await db.transaction(async (tx) => {
    if (data.isDefault) {
      await tx.update(clientProfiles).set({ isDefault: false }).where(eq(clientProfiles.userId, user.id));
    }
    const [created] = await tx
      .insert(clientProfiles)
      .values({
        userId: user.id,
        label: data.label,
        fullName: data.fullName,
        street: data.street ?? "",
        postalCode: data.postalCode ?? "",
        city: data.city ?? "",
        country: data.country ?? "DE",
        email: data.email ?? "",
        phone: data.phone ?? "",
        birthDate: data.birthDate ?? "",
        references,
        signatureDataUrl,
        isDefault: Boolean(data.isDefault),
      })
      .returning();
    return created;
  });

  return NextResponse.json(toClientProfileDto(row), { status: 201 });
}

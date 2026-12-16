import { NextResponse } from "next/server";
import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import { apiError } from "@/lib/api";
import { isAdminAuthenticated } from "@/lib/auth/admin";
import { invalidateSettingsCache, testStripeConnection } from "@/lib/system-settings";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!(await isAdminAuthenticated(req))) return apiError("admin_unauthorized", 401);
  const result = await testStripeConnection();
  if (result.success) {
    const verifiedAt = new Date();
    await db.insert(systemSettings).values({ id: "default", stripeVerifiedAt: verifiedAt })
      .onConflictDoUpdate({ target: systemSettings.id, set: { stripeVerifiedAt: verifiedAt } });
    invalidateSettingsCache();
  }
  return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
}

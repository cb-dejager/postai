import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import { apiError } from "@/lib/api";
import { isAdminAuthenticated } from "@/lib/auth/admin";
import { invalidateSettingsCache, testOpenAIConnection } from "@/lib/system-settings";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!(await isAdminAuthenticated(req))) return apiError("admin_unauthorized", 401);
  const result = await testOpenAIConnection();
  if (result.success) {
    const verifiedAt = new Date();
    await db.insert(systemSettings).values({ id: "default", openaiVerifiedAt: verifiedAt })
      .onConflictDoUpdate({ target: systemSettings.id, set: { openaiVerifiedAt: verifiedAt } });
    invalidateSettingsCache();
  }
  return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
}

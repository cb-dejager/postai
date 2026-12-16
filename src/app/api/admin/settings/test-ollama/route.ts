import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import { apiError } from "@/lib/api";
import { isAdminAuthenticated } from "@/lib/auth/admin";
import { getResolvedSettings, invalidateSettingsCache, testConfiguredOllamaConnection } from "@/lib/system-settings";
import { ollamaConfigurationFingerprint } from "@/lib/ollama";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: Request) {
  if (!(await isAdminAuthenticated(req))) return apiError("admin_unauthorized", 401);
  const result = await testConfiguredOllamaConnection();
  if (result.success) {
    const verifiedAt = new Date();
    const settings = await getResolvedSettings();
    const fingerprint = ollamaConfigurationFingerprint(settings.ollamaModel);
    await db.insert(systemSettings).values({
      id: "default",
      ollamaVerifiedAt: verifiedAt,
      ollamaVerifiedConfigHash: fingerprint,
    }).onConflictDoUpdate({
      target: systemSettings.id,
      set: { ollamaVerifiedAt: verifiedAt, ollamaVerifiedConfigHash: fingerprint },
    });
  } else {
    await db.insert(systemSettings).values({
      id: "default",
      ollamaVerifiedAt: null,
      ollamaVerifiedConfigHash: null,
    }).onConflictDoUpdate({
      target: systemSettings.id,
      set: { ollamaVerifiedAt: null, ollamaVerifiedConfigHash: null },
    });
  }
  invalidateSettingsCache();
  return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
}

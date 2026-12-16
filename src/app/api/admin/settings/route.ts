import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import { apiError, parseBody, withoutUndefined } from "@/lib/api";
import { isAdminAuthenticated } from "@/lib/auth/admin";
import {
  getSystemSettingsDto,
  invalidateSettingsCache,
} from "@/lib/system-settings";
import { systemSettingsUpdateSchema } from "@/lib/validation";
import { encryptStoredSecret } from "@/lib/secure-settings";

export const dynamic = "force-dynamic";

/** GET /api/admin/settings — retrieve configuration status with masked secrets. */
export async function GET(req: Request) {
  if (!(await isAdminAuthenticated(req)))
    return apiError("admin_unauthorized", 401);
  const dto = await getSystemSettingsDto();
  return NextResponse.json(dto, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

/** PATCH /api/admin/settings — update Stripe & SMTP credentials directly via the dashboard. */
export async function PATCH(req: Request) {
  if (!(await isAdminAuthenticated(req)))
    return apiError("admin_unauthorized", 401);

  const parsed = await parseBody(req, systemSettingsUpdateSchema);
  if (!parsed.ok) return parsed.response;

  const data = withoutUndefined(parsed.data);
  const now = new Date();

  // If secret fields were sent as empty strings or unchanged masks, do not overwrite with empty strings
  const cleaned: Record<string, unknown> = { ...data, updatedAt: now };
  try {
    for (const key of [
      "openaiApiKey",
      "stripeSecretKey",
      "stripeWebhookSecret",
      "smtpPass",
      "googleClientSecret",
      "appleSecret",
    ] as const) {
      const value = data[key];
      if (value === undefined) continue;
      if (value.includes("••••")) {
        delete cleaned[key];
      } else {
        cleaned[key] = value === "" ? null : encryptStoredSecret(value);
      }
    }
  } catch {
    return apiError("settings_encryption_not_configured", 503);
  }

  if ("openaiApiKey" in cleaned || data.openaiModel !== undefined)
    cleaned.openaiVerifiedAt = null;
  if (data.ollamaModel !== undefined) {
    cleaned.ollamaModel = data.ollamaModel || null;
    cleaned.ollamaVerifiedAt = null;
    cleaned.ollamaVerifiedConfigHash = null;
  }
  if (["stripeSecretKey", "stripeWebhookSecret", "stripePublishableKey"].some((key) => key in cleaned)) {
    cleaned.stripeVerifiedAt = null;
    cleaned.stripeWebhookVerifiedAt = null;
  }
  if (["smtpHost", "smtpPort", "smtpSecure", "smtpUser", "smtpPass", "mailFrom"].some((key) => key in cleaned))
    cleaned.smtpVerifiedAt = null;

  await db
    .insert(systemSettings)
    .values({ id: "default", ...cleaned })
    .onConflictDoUpdate({
      target: systemSettings.id,
      set: cleaned,
    });

  invalidateSettingsCache();

  const dto = await getSystemSettingsDto();
  return NextResponse.json(dto, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

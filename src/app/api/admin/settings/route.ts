import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import { apiError, parseBody, withoutUndefined } from "@/lib/api";
import { isAdminAuthenticated } from "@/lib/auth/admin";
import { getSystemSettingsDto, invalidateSettingsCache } from "@/lib/system-settings";
import { systemSettingsUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** GET /api/admin/settings — retrieve configuration status with masked secrets. */
export async function GET() {
  if (!(await isAdminAuthenticated())) return apiError("admin_unauthorized", 401);
  const dto = await getSystemSettingsDto();
  return NextResponse.json(dto, { headers: { "Cache-Control": "private, no-store" } });
}

/** PATCH /api/admin/settings — update Stripe & SMTP credentials directly via the dashboard. */
export async function PATCH(req: Request) {
  if (!(await isAdminAuthenticated())) return apiError("admin_unauthorized", 401);

  const parsed = await parseBody(req, systemSettingsUpdateSchema);
  if (!parsed.ok) return parsed.response;

  const data = withoutUndefined(parsed.data);
  const now = new Date();

  // If secret fields were sent as empty strings or unchanged masks, do not overwrite with empty strings
  const cleaned: Record<string, unknown> = { ...data, updatedAt: now };
  if (data.stripeSecretKey !== undefined && data.stripeSecretKey.includes("••••")) {
    delete cleaned.stripeSecretKey;
  }
  if (data.stripeWebhookSecret !== undefined && data.stripeWebhookSecret.includes("••••")) {
    delete cleaned.stripeWebhookSecret;
  }
  if (data.smtpPass !== undefined && data.smtpPass.includes("••••")) {
    delete cleaned.smtpPass;
  }

  await db
    .insert(systemSettings)
    .values({ id: "default", ...cleaned })
    .onConflictDoUpdate({
      target: systemSettings.id,
      set: cleaned,
    });

  invalidateSettingsCache();

  const dto = await getSystemSettingsDto();
  return NextResponse.json(dto, { headers: { "Cache-Control": "private, no-store" } });
}

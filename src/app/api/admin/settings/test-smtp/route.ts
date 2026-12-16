import { NextResponse } from "next/server";
import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import { apiError, parseBody } from "@/lib/api";
import { isAdminAuthenticated } from "@/lib/auth/admin";
import { invalidateSettingsCache, testSmtpConnection } from "@/lib/system-settings";
import { testSmtpSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** POST /api/admin/settings/test-smtp — verify SMTP connection and optionally send a test email. */
export async function POST(req: Request) {
  if (!(await isAdminAuthenticated(req))) return apiError("admin_unauthorized", 401);

  const parsed = await parseBody(req, testSmtpSchema);
  if (!parsed.ok) return parsed.response;

  if (!parsed.data.to) {
    return NextResponse.json({ success: false, message: "Vul eerst een testontvanger in; een echte testmail moet zijn verstuurd voordat SMTP als gereed wordt gemarkeerd." });
  }

  const result = await testSmtpConnection(parsed.data.to);
  if (result.success) {
    const verifiedAt = new Date();
    await db.insert(systemSettings).values({ id: "default", smtpVerifiedAt: verifiedAt })
      .onConflictDoUpdate({ target: systemSettings.id, set: { smtpVerifiedAt: verifiedAt } });
    invalidateSettingsCache();
  }
  return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
}

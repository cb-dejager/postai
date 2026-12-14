import { NextResponse } from "next/server";
import { apiError, parseBody } from "@/lib/api";
import { isAdminAuthenticated } from "@/lib/auth/admin";
import { testSmtpConnection } from "@/lib/system-settings";
import { testSmtpSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** POST /api/admin/settings/test-smtp — verify SMTP connection and optionally send a test email. */
export async function POST(req: Request) {
  if (!(await isAdminAuthenticated())) return apiError("admin_unauthorized", 401);

  const parsed = await parseBody(req, testSmtpSchema);
  if (!parsed.ok) return parsed.response;

  const result = await testSmtpConnection(parsed.data.to);
  return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
}

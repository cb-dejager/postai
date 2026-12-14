import { NextResponse } from "next/server";
import { apiError, parseBody } from "@/lib/api";
import { checkAdminPassword, createAdminSession, isAdminConfigured } from "@/lib/auth/admin";
import { adminLoginSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isAdminConfigured()) return apiError("admin_not_configured", 503);
  if (!req.headers.get("content-type")?.startsWith("application/json")) return apiError("invalid_input", 415);
  const parsed = await parseBody(req, adminLoginSchema);
  if (!parsed.ok) return parsed.response;
  if (!checkAdminPassword(parsed.data.password)) return apiError("admin_wrong_password", 401);

  const token = await createAdminSession(req);
  return NextResponse.json({ ok: true, token }, { headers: { "Cache-Control": "private, no-store" } });
}

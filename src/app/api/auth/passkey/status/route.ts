import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { listCredentials } from "@/lib/auth/passkey";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/** GET /api/auth/passkey/status — whether the signed-in account has a passkey. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);
  const credentials = await listCredentials(user.id);
  return NextResponse.json({ hasPasskey: credentials.length > 0 }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

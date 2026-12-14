import { NextResponse } from "next/server";
import { getReadiness } from "@/lib/readiness";
import { getCurrentUser } from "@/lib/auth/session";
import { apiError } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await getCurrentUser())) return apiError("unauthorized", 401);
  const readiness = await getReadiness();
  return NextResponse.json(readiness, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

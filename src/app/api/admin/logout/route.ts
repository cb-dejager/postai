import { NextResponse } from "next/server";
import { destroyAdminSession } from "@/lib/auth/admin";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  await destroyAdminSession(req);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

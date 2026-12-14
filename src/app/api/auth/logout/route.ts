import { NextResponse } from "next/server";
import { destroySession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  await destroySession(req);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

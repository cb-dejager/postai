import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { apiError } from "@/lib/api";
import { getCurrentUser, SESSION_COOKIE, SESSION_HEADER } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/** A successful response never echoes a token. The flag lets the browser drop a redundant fallback. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);
  const cookie = (await cookies()).get(SESSION_COOKIE)?.value;
  const explicit = req.headers.get(SESSION_HEADER);
  const cookieActive = Boolean(cookie && (!explicit || explicit === cookie));
  return NextResponse.json({ user, cookieActive }, { headers: { "Cache-Control": "private, no-store" } });
}

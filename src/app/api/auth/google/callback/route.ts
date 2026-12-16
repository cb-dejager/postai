import { NextResponse } from "next/server";
import { createSession } from "@/lib/auth/session";
import {
  clearOAuthStateCookie,
  consumeOAuthState,
  exchangeSocialCode,
  redirectUri,
  upsertSocialUser,
} from "@/lib/auth/social";

export const dynamic = "force-dynamic";

/** GET /api/auth/google/callback — verify state, exchange the code, sign in. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const fail = () => {
    const res = NextResponse.redirect(new URL("/login", url.origin));
    clearOAuthStateCookie(res);
    return res;
  };

  const code = url.searchParams.get("code");
  const next = consumeOAuthState("google", url.searchParams.get("state"), req);
  if (!code || !next) return fail();

  try {
    const profile = await exchangeSocialCode(
      "google",
      code,
      redirectUri(req, "/api/auth/google/callback"),
    );
    const { userId } = await upsertSocialUser("google", profile);
    await createSession(userId, req);
    const res = NextResponse.redirect(new URL(next, url.origin));
    clearOAuthStateCookie(res);
    return res;
  } catch {
    return fail();
  }
}

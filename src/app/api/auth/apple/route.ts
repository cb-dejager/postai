import { NextResponse } from "next/server";
import {
  buildAppleAuthUrl,
  getSocialConfig,
  issueOAuthState,
  redirectUri,
  safeNext,
} from "@/lib/auth/social";

export const dynamic = "force-dynamic";

/** GET /api/auth/apple — start the Apple sign-in round trip. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const config = await getSocialConfig();
  if (!config.apple) {
    return NextResponse.redirect(new URL("/login", url.origin));
  }
  const next = safeNext(url.searchParams.get("next"));
  const { state, apply } = issueOAuthState("apple", next, req);
  const res = NextResponse.redirect(
    buildAppleAuthUrl(
      config.apple.clientId,
      redirectUri(req, "/api/auth/apple/callback"),
      state,
    ),
  );
  apply(res);
  return res;
}

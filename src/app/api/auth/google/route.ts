import { NextResponse } from "next/server";
import {
  buildGoogleAuthUrl,
  getSocialConfig,
  issueOAuthState,
  redirectUri,
  safeNext,
} from "@/lib/auth/social";

export const dynamic = "force-dynamic";

/** GET /api/auth/google — start the Google sign-in round trip. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const config = await getSocialConfig();
  if (!config.google) {
    return NextResponse.redirect(new URL("/login", url.origin));
  }
  const next = safeNext(url.searchParams.get("next"));
  const { state, apply } = issueOAuthState("google", next, req);
  const res = NextResponse.redirect(
    buildGoogleAuthUrl(
      config.google.clientId,
      redirectUri(req, "/api/auth/google/callback"),
      state,
    ),
  );
  apply(res);
  return res;
}

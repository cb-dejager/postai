import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { getOrderOutcome, syncCheckoutSession, type CheckoutOutcome } from "@/lib/payments";
import { UUID_RE } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** GET /api/checkout/outcome – verifies payment outcome for the signed-in user. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError("unauthorized", 401);

  const url = new URL(req.url);
  const sessionId = url.searchParams.get("session_id");
  const orderId = url.searchParams.get("order");
  const plan = url.searchParams.get("plan");

  let outcome: CheckoutOutcome = { kind: "unknown" };
  try {
    if (sessionId) {
      outcome = await syncCheckoutSession(sessionId, user.id);
    } else if (orderId && UUID_RE.test(orderId)) {
      outcome = await getOrderOutcome(orderId, user.id);
    } else if (plan === "pro") {
      outcome = user.plan === "pro" ? { kind: "pro" } : { kind: "unknown" };
    }
  } catch (error) {
    console.error("[checkout outcome] could not verify session", error);
    outcome = { kind: "unknown" };
  }

  return NextResponse.json({ outcome }, { headers: { "Cache-Control": "no-store" } });
}

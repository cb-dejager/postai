import { getCurrentUser } from "@/lib/auth/session";
import { getOrderOutcome, syncCheckoutSession, type CheckoutOutcome } from "@/lib/payments";
import { CheckoutSuccessCard, CheckoutSuccessClient } from "@/components/checkout/checkout-success-client";
import { UUID_RE } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Return page after Stripe Checkout. Verifies the payment with Stripe instead of trusting the redirect. */
export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string; order?: string; plan?: string; demo?: string }>;
}) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  const demo = params.demo === "1";

  if (!user) {
    return (
      <CheckoutSuccessClient
        sessionId={params.session_id}
        order={params.order}
        plan={params.plan}
        demo={demo}
      />
    );
  }

  let outcome: CheckoutOutcome = { kind: "unknown" };
  try {
    if (params.session_id) {
      outcome = await syncCheckoutSession(params.session_id, user.id);
    } else if (params.order && UUID_RE.test(params.order)) {
      outcome = await getOrderOutcome(params.order, user.id);
    } else if (params.plan === "pro") {
      outcome = user.plan === "pro" ? { kind: "pro" } : { kind: "unknown" };
    }
  } catch (error) {
    console.error("[checkout success] could not verify session", error);
    outcome = { kind: "unknown" };
  }

  return <CheckoutSuccessCard outcome={outcome} demo={demo} />;
}

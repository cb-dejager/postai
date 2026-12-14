import { CheckoutView } from "@/components/checkout/checkout-view";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ letterId?: string; profileId?: string; cancelled?: string }>;
}) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);

  return (
    <CheckoutView
      initialLetterId={params.letterId}
      initialProfileId={params.profileId}
      cancelled={params.cancelled === "1"}
      demoMode={!process.env.STRIPE_SECRET_KEY}
      plan={user?.plan}
    />
  );
}

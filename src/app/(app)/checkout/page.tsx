import { CheckoutView } from "@/components/checkout/checkout-view";
import { getCurrentUser } from "@/lib/auth/session";
import { getResolvedSettings, isProviderRecentlyVerified } from "@/lib/system-settings";
import { isProduction } from "@/lib/provider-errors";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ letterId?: string; profileId?: string; cancelled?: string }>;
}) {
  const [user, params, settings] = await Promise.all([
    getCurrentUser(),
    searchParams,
    getResolvedSettings(),
  ]);
  const paymentsReady = Boolean(
    settings.stripeSecretKey?.startsWith("sk_live_") &&
      settings.stripeWebhookSecret &&
      isProviderRecentlyVerified(settings.stripeVerifiedAt) &&
      isProviderRecentlyVerified(settings.stripeWebhookVerifiedAt),
  );

  return (
    <CheckoutView
      initialLetterId={params.letterId}
      initialProfileId={params.profileId}
      cancelled={params.cancelled === "1"}
      paymentsReady={paymentsReady}
      demoMode={!isProduction() && !paymentsReady}
      plan={user?.plan}
    />
  );
}

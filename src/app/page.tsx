import { getCurrentUser } from "@/lib/auth/session";
import { MarketingShell } from "@/components/layout/marketing-shell";
import { LandingPage } from "@/components/landing/landing-page";

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <MarketingShell isLoggedIn={Boolean(user)}>
      <LandingPage />
    </MarketingShell>
  );
}

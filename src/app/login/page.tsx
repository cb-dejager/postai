import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { MarketingShell } from "@/components/layout/marketing-shell";
import { AuthForm } from "@/components/auth/auth-form";
import { getSocialLoginFlags } from "@/lib/auth/social";

export const dynamic = "force-dynamic";

/** Only allow same-origin relative redirects after login. */
function safeNext(value: string | undefined): string {
  const fallback = "/dashboard";
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  try {
    const url = new URL(value, "https://postai.invalid");
    if (url.origin !== "https://postai.invalid" || url.pathname.startsWith("//") || url.pathname === "/login" || url.pathname.startsWith("/api/")) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; next?: string }>;
}) {
  const params = await searchParams;
  const next = safeNext(params.next);

  const user = await getCurrentUser();
  if (user) redirect(next);
  const social = await getSocialLoginFlags();

  return (
    <MarketingShell isLoggedIn={false}>
      <AuthForm key={`${params.mode}:${next}`} initialMode={params.mode === "register" ? "register" : "login"} next={next} social={social} />
    </MarketingShell>
  );
}

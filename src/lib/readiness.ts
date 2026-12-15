import { sql } from "drizzle-orm";
import { db } from "@/db";
import { getResolvedSettings, isProviderRecentlyVerified, type ResolvedSystemSettings } from "@/lib/system-settings";

export type ReadinessItem = {
  id: "database" | "app" | "ai" | "stripe" | "smtp";
  ready: boolean;
  missing: string[];
  actionHref: string;
};

export async function getReadiness() {
  let settings: ResolvedSystemSettings | null = null;
  let settingsReadable = true;
  try {
    settings = await getResolvedSettings();
  } catch {
    settingsReadable = false;
  }
  let databaseReady = false;
  try {
    await db.execute(sql`select 1`);
    databaseReady = true;
  } catch {
    databaseReady = false;
  }

  const appMissing = [
    !process.env.NEXT_PUBLIC_APP_URL?.trim() ? "app_url" : null,
    !process.env.ADMIN_PASSWORD?.trim() ? "admin_password" : null,
    !/^[0-9a-f]{64}$/i.test(process.env.POSTAI_SETTINGS_ENCRYPTION_KEY ?? "") ? "settings_encryption_key" : null,
    !settingsReadable ? "settings_storage" : null,
  ].filter((value): value is string => Boolean(value));

  const aiMissing = settings?.aiProvider === "ollama"
    ? [
        !(settings.ollamaBaseUrl && settings.ollamaModel) ? "ollama_model" : null,
        !isProviderRecentlyVerified(settings.ollamaVerifiedAt) ? "ollama_connection_test" : null,
      ].filter((value): value is string => Boolean(value))
    : [
        !settings?.openaiApiKey ? "api_key" : null,
        !isProviderRecentlyVerified(settings?.openaiVerifiedAt ?? null) ? "connection_test" : null,
      ].filter((value): value is string => Boolean(value));

  const stripeMissing = [
    !settings?.stripeSecretKey ? "secret_key" : null,
    settings?.stripeSecretKey && !settings.stripeSecretKey.startsWith("sk_live_") ? "live_secret_key" : null,
    !settings?.stripeWebhookSecret ? "webhook_signing_secret" : null,
    !isProviderRecentlyVerified(settings?.stripeVerifiedAt ?? null) ? "stripe_connection_test" : null,
    !isProviderRecentlyVerified(settings?.stripeWebhookVerifiedAt ?? null) ? "webhook_test_event" : null,
  ].filter((value): value is string => Boolean(value));

  const smtpMissing = [
    !settings?.smtpHost ? "smtp_host" : null,
    !settings?.mailFrom ? "mail_from" : null,
    !isProviderRecentlyVerified(settings?.smtpVerifiedAt ?? null) ? "send_test_email" : null,
  ].filter((value): value is string => Boolean(value));

  const items: ReadinessItem[] = [
    { id: "database", ready: databaseReady, missing: databaseReady ? [] : ["database_connection"], actionHref: "/admin" },
    { id: "app", ready: appMissing.length === 0, missing: appMissing, actionHref: "/admin" },
    { id: "ai", ready: aiMissing.length === 0, missing: aiMissing, actionHref: "/admin#openai" },
    { id: "stripe", ready: stripeMissing.length === 0, missing: stripeMissing, actionHref: "/admin#stripe" },
    { id: "smtp", ready: smtpMissing.length === 0, missing: smtpMissing, actionHref: "/admin#smtp" },
  ];

  return {
    complete: items.every((item) => item.ready),
    checkedAt: new Date().toISOString(),
    items,
  };
}

import nodemailer from "nodemailer";
import OpenAI from "openai";
import Stripe from "stripe";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import type { SystemSettingsDto } from "@/lib/types";
import { decryptStoredSecret } from "@/lib/secure-settings";
import { isProduction } from "@/lib/provider-errors";
import { ollamaConfigurationFingerprint, testOllamaConnection } from "@/lib/ollama";
import { brandEmailHtml } from "@/lib/email-brand";

export type AiProvider = "openai" | "ollama";

export interface ResolvedSystemSettings {
  /**
   * True when a stored `enc:v1:` secret could not be decrypted (key missing,
   * rotated or malformed). Secrets then resolve to null — possibly falling back
   * to process.env — instead of throwing, so /api/admin/settings stays usable
   * and the operator can overwrite or clear the broken rows from the UI.
   */
  settingsEncryptionBroken: boolean;
  aiProvider: AiProvider;
  ollamaBaseUrl: string;
  ollamaModel: string;
  ollamaVerifiedAt: string | null;
  openaiApiKey: string | null;
  openaiModel: string;
  openaiVerifiedAt: string | null;
  stripeVerifiedAt: string | null;
  stripeWebhookVerifiedAt: string | null;
  smtpVerifiedAt: string | null;
  stripePublishableKey: string | null;
  stripeSecretKey: string | null;
  stripeWebhookSecret: string | null;
  smtpHost: string | null;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string | null;
  smtpPass: string | null;
  mailFrom: string | null;
  googleClientId: string | null;
  googleClientSecret: string | null;
  appleClientId: string | null;
  appleTeamId: string | null;
  appleKeyId: string | null;
  appleSecret: string | null;
  updatedAt: string | null;
}

type SettingsCache = { data: ResolvedSystemSettings; timestamp: number } | null;
// The cache lives on globalThis: route handlers and pages compile into
// separate server bundles (each with its own module instance), and a plain
// module-level variable would let an admin PATCH invalidate only its own copy —
// the login page would keep serving stale flags until the TTL expired.
const globalStore = globalThis as typeof globalThis & {
  __postaiSettingsCache?: SettingsCache;
};
const CACHE_TTL_MS = 10_000; // 10 seconds cache to avoid DB roundtrips on every request
export const PROVIDER_VERIFICATION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export function isProviderRecentlyVerified(value: string | null): boolean {
  if (!value) return false;
  const age = Date.now() - Date.parse(value);
  return Number.isFinite(age) && age >= 0 && age <= PROVIDER_VERIFICATION_MAX_AGE_MS;
}

export function invalidateSettingsCache() {
  globalStore.__postaiSettingsCache = null;
}

export async function getResolvedSettings(): Promise<ResolvedSystemSettings> {
  const now = Date.now();
  const cachedSettings = globalStore.__postaiSettingsCache ?? null;
  if (cachedSettings && now - cachedSettings.timestamp < CACHE_TTL_MS) {
    return cachedSettings.data;
  }

  let dbRow: typeof systemSettings.$inferSelect | undefined;
  try {
    const [row] = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.id, "default"))
      .limit(1);
    dbRow = row;
  } catch (err) {
    // Database might not be migrated yet or in tests
  }

  // A decryption failure must never take down checkout, the webhook, e-mail or
  // the admin settings screen itself: record it and treat the secret as absent.
  let settingsEncryptionBroken = false;
  const readSecret = (value: string | null | undefined): string | null => {
    try {
      return decryptStoredSecret(value);
    } catch {
      settingsEncryptionBroken = true;
      return null;
    }
  };

  const configuredProvider = dbRow?.aiProvider ?? process.env.AI_PROVIDER;
  const resolved: ResolvedSystemSettings = {
    aiProvider: configuredProvider === "ollama" ? "ollama" : "openai",
    ollamaBaseUrl: process.env.OLLAMA_BASE_URL?.trim() || "http://ollama:11434",
    ollamaModel: dbRow?.ollamaModel || process.env.OLLAMA_MODEL?.trim() || "",
    ollamaVerifiedAt: (() => {
      if (!dbRow?.ollamaVerifiedAt || !dbRow.ollamaVerifiedConfigHash) return null;
      try {
        return dbRow.ollamaVerifiedConfigHash === ollamaConfigurationFingerprint(dbRow.ollamaModel || process.env.OLLAMA_MODEL?.trim() || "")
          ? dbRow.ollamaVerifiedAt.toISOString()
          : null;
      } catch {
        return null;
      }
    })(),
    openaiApiKey:
      readSecret(dbRow?.openaiApiKey) ||
      process.env.OPENAI_API_KEY ||
      null,
    openaiModel: dbRow?.openaiModel || process.env.OPENAI_MODEL || "gpt-4o",
    openaiVerifiedAt: dbRow?.openaiVerifiedAt?.toISOString() ?? null,
    stripeVerifiedAt: dbRow?.stripeVerifiedAt?.toISOString() ?? null,
    stripeWebhookVerifiedAt: dbRow?.stripeWebhookVerifiedAt?.toISOString() ?? null,
    smtpVerifiedAt: dbRow?.smtpVerifiedAt?.toISOString() ?? null,
    stripePublishableKey:
      dbRow?.stripePublishableKey ||
      process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ||
      null,
    stripeSecretKey:
      readSecret(dbRow?.stripeSecretKey) ||
      process.env.STRIPE_SECRET_KEY ||
      null,
    stripeWebhookSecret:
      readSecret(dbRow?.stripeWebhookSecret) ||
      process.env.STRIPE_WEBHOOK_SECRET ||
      null,
    smtpHost: dbRow?.smtpHost || process.env.SMTP_HOST || null,
    smtpPort:
      dbRow?.smtpPort ??
      (process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587),
    smtpSecure: dbRow?.smtpSecure ?? process.env.SMTP_SECURE === "true",
    smtpUser: dbRow?.smtpUser || process.env.SMTP_USER || null,
    smtpPass:
      readSecret(dbRow?.smtpPass) || process.env.SMTP_PASS || null,
    mailFrom: dbRow?.mailFrom || process.env.MAIL_FROM || null,
    googleClientId: dbRow?.googleClientId || process.env.GOOGLE_CLIENT_ID || null,
    googleClientSecret:
      readSecret(dbRow?.googleClientSecret) ||
      process.env.GOOGLE_CLIENT_SECRET ||
      null,
    appleClientId: dbRow?.appleClientId || process.env.APPLE_CLIENT_ID || null,
    appleTeamId: dbRow?.appleTeamId || process.env.APPLE_TEAM_ID || null,
    appleKeyId: dbRow?.appleKeyId || process.env.APPLE_KEY_ID || null,
    appleSecret: readSecret(dbRow?.appleSecret) || process.env.APPLE_SECRET || null,
    updatedAt: dbRow?.updatedAt ? dbRow.updatedAt.toISOString() : null,
    // Assigned last: the secret reads above run while the literal is built and
    // may flip this flag.
    settingsEncryptionBroken,
  };

  globalStore.__postaiSettingsCache = { data: resolved, timestamp: now };
  return resolved;
}

export function maskSecret(secret: string | null | undefined): string {
  if (!secret) return "";
  const str = secret.trim();
  if (str.length <= 8) return "••••••••";
  return `${str.slice(0, 7)}••••••••${str.slice(-4)}`;
}

export async function getSystemSettingsDto(): Promise<SystemSettingsDto> {
  const s = await getResolvedSettings();
  return {
    settingsEncryptionBroken: s.settingsEncryptionBroken,
    aiProvider: s.aiProvider,
    ollamaConfigured: Boolean(s.ollamaBaseUrl && s.ollamaModel),
    ollamaModel: s.ollamaModel,
    ollamaVerifiedAt: s.ollamaVerifiedAt,
    openaiConfigured: Boolean(s.openaiApiKey),
    openaiApiKeyMasked: maskSecret(s.openaiApiKey),
    openaiModel: s.openaiModel,
    openaiVerifiedAt: s.openaiVerifiedAt,
    stripeConfigured: Boolean(s.stripeSecretKey),
    stripeLiveMode: Boolean(s.stripeSecretKey?.startsWith("sk_live_")),
    stripeWebhookConfigured: Boolean(s.stripeWebhookSecret),
    stripeVerifiedAt: s.stripeVerifiedAt,
    stripeWebhookVerifiedAt: s.stripeWebhookVerifiedAt,
    smtpVerifiedAt: s.smtpVerifiedAt,
    stripePublishableKey: s.stripePublishableKey || "",
    stripeSecretKeyMasked: maskSecret(s.stripeSecretKey),
    stripeWebhookSecretMasked: maskSecret(s.stripeWebhookSecret),
    smtpConfigured: Boolean(s.smtpHost && s.mailFrom),
    smtpHost: s.smtpHost || "",
    smtpPort: s.smtpPort,
    smtpSecure: s.smtpSecure,
    smtpUser: s.smtpUser || "",
    smtpPassMasked: maskSecret(s.smtpPass),
    mailFrom: s.mailFrom || "",
    googleLoginConfigured: Boolean(s.googleClientId && s.googleClientSecret),
    googleClientId: s.googleClientId || "",
    googleClientSecretMasked: maskSecret(s.googleClientSecret),
    appleLoginConfigured: Boolean(
      s.appleClientId && s.appleTeamId && s.appleKeyId && s.appleSecret,
    ),
    appleClientId: s.appleClientId || "",
    appleTeamId: s.appleTeamId || "",
    appleKeyId: s.appleKeyId || "",
    appleSecretMasked: maskSecret(s.appleSecret),
    updatedAt: s.updatedAt,
  };
}

export async function getDynamicStripe(): Promise<Stripe | null> {
  const s = await getResolvedSettings();
  if (!s.stripeSecretKey) return null;
  return new Stripe(s.stripeSecretKey);
}

export async function testConfiguredOllamaConnection(): Promise<{ success: boolean; message: string }> {
  const settings = await getResolvedSettings();
  if (!settings.ollamaModel) return { success: false, message: "Vul eerst de Ollama-modeltag in." };
  return testOllamaConnection(settings.ollamaModel);
}

export async function testOpenAIConnection(): Promise<{ success: boolean; message: string }> {
  const s = await getResolvedSettings();
  if (!s.openaiApiKey) return { success: false, message: "Voeg eerst een OpenAI API-sleutel toe." };
  try {
    const client = new OpenAI({ apiKey: s.openaiApiKey, timeout: 10_000, maxRetries: 0 });
    const result = await client.chat.completions.create({
      model: s.openaiModel,
      messages: [{ role: "user", content: "Reply with exactly OK." }],
      max_completion_tokens: 5,
      store: false,
    });
    if (!result.choices[0]?.message?.content?.trim())
      return { success: false, message: `OpenAI bereikte model ${s.openaiModel}, maar gaf geen antwoord.` };
    return { success: true, message: `OpenAI API en model ${s.openaiModel} hebben een testantwoord gegeven.` };
  } catch {
    return { success: false, message: `OpenAI-test mislukt. Controleer of de sleutel en het model (${s.openaiModel}) geldig zijn en toegang hebben.` };
  }
}

export async function testStripeConnection(): Promise<{ success: boolean; message: string }> {
  const s = await getResolvedSettings();
  if (!s.stripeSecretKey) return { success: false, message: "Voeg eerst de Stripe Secret Key toe." };
  if (isProduction() && !s.stripeSecretKey.startsWith("sk_live_"))
    return { success: false, message: "Productiebetalingen vereisen een live Stripe-sleutel met prefix sk_live_. Test-sleutels worden niet als gereed gemarkeerd." };
  if (!s.stripeWebhookSecret) return { success: false, message: "Voeg eerst de Stripe Webhook Signing Secret toe." };
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (!baseUrl) return { success: false, message: "NEXT_PUBLIC_APP_URL ontbreekt op de server." };
  const webhookUrl = `${baseUrl}/api/stripe/webhook`;
  const requiredEvents = [
    "checkout.session.completed",
    "checkout.session.async_payment_succeeded",
    "checkout.session.async_payment_failed",
    "checkout.session.expired",
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
  ];
  try {
    const stripe = new Stripe(s.stripeSecretKey);
    const endpoints = await stripe.webhookEndpoints.list({ limit: 100 });
    const endpoint = endpoints.data.find((item) => item.url === webhookUrl && item.status === "enabled");
    if (!endpoint) {
      return { success: false, message: `Maak in Stripe een ingeschakelde webhook aan voor ${webhookUrl}. Abonneer op: ${requiredEvents.join(", ")}.` };
    }
    const enabledEvents = new Set<string>(endpoint.enabled_events as string[]);
    const missingEvents = requiredEvents.filter((event) => !enabledEvents.has(event));
    if (missingEvents.length) {
      return { success: false, message: `Voeg deze webhook-events toe: ${missingEvents.join(", ")}.` };
    }

    // Exercise the same Checkout write permission used by purchases, then expire
    // the private test session immediately. If cleanup fails, it expires in 60 min.
    let testSession: Stripe.Checkout.Session;
    try {
      testSession = await stripe.checkout.sessions.create({
        mode: "payment",
        allowed_payment_method_types: ["ideal", "sepa_debit", "paypal", "card"],
        line_items: [{
          quantity: 1,
          price_data: {
            currency: "eur",
            unit_amount: 100,
            product_data: { name: "PostAI integration check — expires automatically" },
          },
        }],
        success_url: `${baseUrl}/checkout/success?provider_test=1`,
        cancel_url: `${baseUrl}/checkout?provider_test=1`,
        expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
        metadata: { kind: "provider_readiness_test" },
      });
    } catch {
      return { success: false, message: "Stripe API kon de webhookinstellingen lezen, maar geen Checkout-sessie aanmaken. Controleer de API-rechten en geactiveerde betaalmethoden." };
    }

    try {
      await stripe.checkout.sessions.expire(testSession.id);
    } catch {
      return { success: false, message: "Stripe Checkout kan een sessie aanmaken, maar de testlink kon niet direct worden verlopen. Deze sessie verloopt automatisch binnen 60 minuten; controleer de Stripe-rechten." };
    }
    return { success: true, message: "Stripe API, Checkout-aanmaak en webhookconfiguratie zijn getest. De tijdelijke testsessie is direct verlopen; stuur nog een webhook-testevent om de handtekening te verifiëren." };
  } catch (error) {
    return { success: false, message: error instanceof Error ? `Stripe-test mislukt: ${error.message}` : "Stripe-test mislukt." };
  }
}

export async function testSmtpConnection(
  targetEmail?: string,
): Promise<{ success: boolean; message: string }> {
  const s = await getResolvedSettings();
  if (!s.smtpHost) {
    return { success: false, message: "Geen SMTP-host geconfigureerd." };
  }
  if (!s.mailFrom) {
    return {
      success: false,
      message: "Geen afzender e-mailadres (MAIL_FROM) geconfigureerd.",
    };
  }

  const transporter = nodemailer.createTransport({
    host: s.smtpHost,
    port: s.smtpPort,
    secure: s.smtpSecure,
    auth:
      s.smtpUser && s.smtpPass
        ? { user: s.smtpUser, pass: s.smtpPass }
        : undefined,
    connectionTimeout: 8000,
  });

  try {
    await transporter.verify();
  } catch (error) {
    const msg =
      error instanceof Error ? error.message : "SMTP-verificatie mislukt";
    return { success: false, message: `SMTP verbinding mislukt: ${msg}` };
  }

  if (targetEmail) {
    try {
      await transporter.sendMail({
        from: s.mailFrom,
        to: targetEmail,
        subject: "PostAI — Testbericht SMTP Server",
        text: "Dit is een automatisch testbericht vanaf je PostAI installatie. Je uitgaande mailserver werkt perfect!",
        html: brandEmailHtml({
          title: "Testbericht SMTP Server",
          paragraphs: ["Dit is een automatisch testbericht vanaf je PostAI installatie. Je uitgaande mailserver werkt perfect!"],
          note: "PostAI",
        }),
      });
      return {
        success: true,
        message: `Verbinding geslaagd en testmail verstuurd naar ${targetEmail}!`,
      };
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : "Fout bij verzenden testmail";
      return {
        success: false,
        message: `Verbinding geslaagd, maar verzenden mislukt: ${msg}`,
      };
    }
  }

  return { success: true, message: "SMTP verbinding succesvol geverifieerd!" };
}

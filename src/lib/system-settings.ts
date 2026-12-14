import nodemailer from "nodemailer";
import Stripe from "stripe";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import type { SystemSettingsDto } from "@/lib/types";
import { decryptStoredSecret } from "@/lib/secure-settings";

export interface ResolvedSystemSettings {
  stripePublishableKey: string | null;
  stripeSecretKey: string | null;
  stripeWebhookSecret: string | null;
  smtpHost: string | null;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string | null;
  smtpPass: string | null;
  mailFrom: string | null;
  updatedAt: string | null;
}

let cachedSettings: { data: ResolvedSystemSettings; timestamp: number } | null =
  null;
const CACHE_TTL_MS = 10_000; // 10 seconds cache to avoid DB roundtrips on every request

export function invalidateSettingsCache() {
  cachedSettings = null;
}

export async function getResolvedSettings(): Promise<ResolvedSystemSettings> {
  const now = Date.now();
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

  const resolved: ResolvedSystemSettings = {
    stripePublishableKey:
      dbRow?.stripePublishableKey ||
      process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ||
      null,
    stripeSecretKey:
      decryptStoredSecret(dbRow?.stripeSecretKey) ||
      process.env.STRIPE_SECRET_KEY ||
      null,
    stripeWebhookSecret:
      decryptStoredSecret(dbRow?.stripeWebhookSecret) ||
      process.env.STRIPE_WEBHOOK_SECRET ||
      null,
    smtpHost: dbRow?.smtpHost || process.env.SMTP_HOST || null,
    smtpPort:
      dbRow?.smtpPort ??
      (process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587),
    smtpSecure: dbRow?.smtpSecure ?? process.env.SMTP_SECURE === "true",
    smtpUser: dbRow?.smtpUser || process.env.SMTP_USER || null,
    smtpPass:
      decryptStoredSecret(dbRow?.smtpPass) || process.env.SMTP_PASS || null,
    mailFrom: dbRow?.mailFrom || process.env.MAIL_FROM || null,
    updatedAt: dbRow?.updatedAt ? dbRow.updatedAt.toISOString() : null,
  };

  cachedSettings = { data: resolved, timestamp: now };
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
    stripeConfigured: Boolean(s.stripeSecretKey),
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
    updatedAt: s.updatedAt,
  };
}

export async function getDynamicStripe(): Promise<Stripe | null> {
  const s = await getResolvedSettings();
  if (!s.stripeSecretKey) return null;
  return new Stripe(s.stripeSecretKey);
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

"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  CreditCard,
  KeyRound,
  Mail,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useToast } from "@/components/ui/toast";
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  Spinner,
} from "@/components/ui";
import { api, describeError } from "@/lib/api-client";
import type { SystemSettingsDto } from "@/lib/types";

export function AdminSettings() {
  const { t } = useI18n();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingSmtp, setTestingSmtp] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [testEmail, setTestEmail] = useState("");
  const [settings, setSettings] = useState<SystemSettingsDto | null>(null);

  // Form states
  const [stripePublishableKey, setStripePublishableKey] = useState("");
  const [stripeSecretKey, setStripeSecretKey] = useState("");
  const [stripeWebhookSecret, setStripeWebhookSecret] = useState("");

  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [mailFrom, setMailFrom] = useState("");

  useEffect(() => {
    let cancelled = false;
    api<SystemSettingsDto>("/api/admin/settings")
      .then((data) => {
        if (cancelled) return;
        setSettings(data);
        setStripePublishableKey(data.stripePublishableKey);
        setStripeSecretKey(data.stripeSecretKeyMasked);
        setStripeWebhookSecret(data.stripeWebhookSecretMasked);
        setSmtpHost(data.smtpHost);
        setSmtpPort(data.smtpPort);
        setSmtpSecure(data.smtpSecure);
        setSmtpUser(data.smtpUser);
        setSmtpPass(data.smtpPassMasked);
        setMailFrom(data.mailFrom);
      })
      .catch((err) => {
        if (!cancelled) toast.error(describeError(err, t));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [t, toast]);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setTestResult(null);
    try {
      const updated = await api<SystemSettingsDto>("/api/admin/settings", {
        method: "PATCH",
        json: {
          stripePublishableKey: stripePublishableKey.trim() || undefined,
          stripeSecretKey: stripeSecretKey.trim() || undefined,
          stripeWebhookSecret: stripeWebhookSecret.trim() || undefined,
          smtpHost: smtpHost.trim() || undefined,
          smtpPort: Number(smtpPort) || 587,
          smtpSecure,
          smtpUser: smtpUser.trim() || undefined,
          smtpPass: smtpPass || undefined,
          mailFrom: mailFrom.trim() || undefined,
        },
      });
      setSettings(updated);
      setStripeSecretKey(updated.stripeSecretKeyMasked);
      setStripeWebhookSecret(updated.stripeWebhookSecretMasked);
      setSmtpPass(updated.smtpPassMasked);
      toast.success(t("admin.settingsSaved"));
    } catch (err) {
      toast.error(describeError(err, t));
    } finally {
      setSaving(false);
    }
  }

  async function handleTestSmtp() {
    setTestingSmtp(true);
    setTestResult(null);
    try {
      const res = await api<{ success: boolean; message: string }>(
        "/api/admin/settings/test-smtp",
        {
          method: "POST",
          json: { to: testEmail.trim() || undefined },
        },
      );
      setTestResult(res);
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    } catch (err) {
      toast.error(describeError(err, t));
    } finally {
      setTestingSmtp(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <Spinner className="size-8" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Systeem & Credentials"
        title="Systeeminstellingen"
        description="Beheer je Stripe betalingen en uitgaande SMTP mailserver direct in de database. Je hoeft geen serverbestanden of .env handmatig aan te passen."
      />

      <form onSubmit={handleSave} className="space-y-8">
        {/* Stripe Configuration */}
        <Card className="p-6 sm:p-7 space-y-6">
          <div className="flex items-start justify-between gap-4 border-b border-line pb-5">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[#6f42ec]/10 text-accent">
                <CreditCard className="size-5" aria-hidden />
              </span>
              <div>
                <h2 className="text-base font-bold text-ink">
                  Stripe Betalingen (iDEAL, PayPal, SEPA, Cards)
                </h2>
                <p className="mt-0.5 text-xs text-mute">
                  Activeer iDEAL, PayPal en SEPA in je Stripe Dashboard en vul
                  hier je API-keys in.
                </p>
              </div>
            </div>
            {settings?.stripeConfigured ? (
              <Badge tone="success">
                <CheckCircle2 className="size-3.5" aria-hidden />
                Geconfigureerd & Actief
              </Badge>
            ) : (
              <Badge tone="warning">Niet geconfigureerd (Demo-modus)</Badge>
            )}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Stripe Publishable Key (optioneel)"
              htmlFor="stripe-pub-key"
              hint="Begint met pk_live_ of pk_test_"
            >
              <Input
                id="stripe-pub-key"
                value={stripePublishableKey}
                onChange={(e) => setStripePublishableKey(e.target.value)}
                placeholder="pk_test_..."
                autoComplete="off"
              />
            </Field>

            <Field
              label="Stripe Secret Key"
              htmlFor="stripe-secret-key"
              hint="Begint met sk_live_ of sk_test_"
            >
              <Input
                id="stripe-secret-key"
                type="password"
                value={stripeSecretKey}
                onChange={(e) => setStripeSecretKey(e.target.value)}
                placeholder="sk_test_..."
                autoComplete="off"
              />
            </Field>

            <Field
              label="Stripe Webhook Signing Secret"
              htmlFor="stripe-webhook-secret"
              className="sm:col-span-2"
              hint="Begint met whsec_ — te vinden onder Developers > Webhooks in Stripe"
            >
              <Input
                id="stripe-webhook-secret"
                type="password"
                value={stripeWebhookSecret}
                onChange={(e) => setStripeWebhookSecret(e.target.value)}
                placeholder="whsec_..."
                autoComplete="off"
              />
            </Field>
          </div>
        </Card>

        {/* SMTP Mailserver Configuration */}
        <Card className="p-6 sm:p-7 space-y-6">
          <div className="flex items-start justify-between gap-4 border-b border-line pb-5">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-mint text-mint-deep">
                <Mail className="size-5" aria-hidden />
              </span>
              <div>
                <h2 className="text-base font-bold text-ink">
                  Uitgaande Mailserver (SMTP)
                </h2>
                <p className="mt-0.5 text-xs text-mute">
                  Wordt gebruikt voor het versturen van gratis e-mails met
                  ingevulde formulieren en brief-PDF&apos;s.
                </p>
              </div>
            </div>
            {settings?.smtpConfigured ? (
              <Badge tone="success">
                <CheckCircle2 className="size-3.5" aria-hidden />
                SMTP Actief
              </Badge>
            ) : (
              <Badge tone="warning">Geen SMTP (Demo-modus)</Badge>
            )}
          </div>

          <div className="grid gap-5 sm:grid-cols-3">
            <Field
              label="SMTP Server Host"
              htmlFor="smtp-host"
              className="sm:col-span-2"
            >
              <Input
                id="smtp-host"
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
                placeholder="smtp.resend.com of mail.postai.app"
                autoComplete="off"
              />
            </Field>

            <Field label="Poort" htmlFor="smtp-port">
              <Input
                id="smtp-port"
                type="number"
                value={smtpPort}
                onChange={(e) => setSmtpPort(Number(e.target.value))}
                placeholder="587"
              />
            </Field>

            <Field label="Gebruikersnaam" htmlFor="smtp-user">
              <Input
                id="smtp-user"
                value={smtpUser}
                onChange={(e) => setSmtpUser(e.target.value)}
                placeholder="resend / postmaster@..."
                autoComplete="off"
              />
            </Field>

            <Field label="Wachtwoord / API Key" htmlFor="smtp-pass">
              <Input
                id="smtp-pass"
                type="password"
                value={smtpPass}
                onChange={(e) => setSmtpPass(e.target.value)}
                placeholder="re_••••••••"
                autoComplete="off"
              />
            </Field>

            <Field label="Afzender (MAIL_FROM)" htmlFor="mail-from">
              <Input
                id="mail-from"
                value={mailFrom}
                onChange={(e) => setMailFrom(e.target.value)}
                placeholder="PostAI <noreply@postai.app>"
              />
            </Field>

            <div className="sm:col-span-3 flex items-center gap-2 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={smtpSecure}
                  onChange={(e) => setSmtpSecure(e.target.checked)}
                  className="size-4 rounded border-line accent-accent"
                />
                SSL/TLS Forceren (Secure connectie — meestal aangevinkt bij
                poort 465)
              </label>
            </div>
          </div>

          {/* Test connection row */}
          <div className="rounded-2xl border border-line bg-paper p-4 space-y-3">
            <p className="text-xs font-semibold text-ink">Verbinding testen</p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex-1">
                <Input
                  id="test-email-target"
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="Typ optioneel e-mailadres voor testbericht..."
                  className="h-10 text-xs sm:text-sm"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={testingSmtp}
                disabled={testingSmtp || !smtpHost}
                onClick={handleTestSmtp}
                icon={<RefreshCw className="size-3.5" aria-hidden />}
              >
                Test Verbinding & Stuur Testmail
              </Button>
            </div>

            {testResult ? (
              <p
                className={`text-xs font-medium p-2.5 rounded-xl ${testResult.success ? "bg-mint text-mint-deep" : "bg-[#fff1f2] text-[#be123c]"}`}
              >
                {testResult.message}
              </p>
            ) : null}
          </div>
        </Card>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="submit"
            size="lg"
            variant="primary"
            loading={saving}
            icon={<KeyRound className="size-4" aria-hidden />}
          >
            Instellingen Opslaan in Database
          </Button>
        </div>
      </form>
    </div>
  );
}

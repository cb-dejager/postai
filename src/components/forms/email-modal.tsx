"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CreditCard, Crown, Mail, Send, Sparkles } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useAppUser } from "@/components/auth/app-session";
import { useToast } from "@/components/ui/toast";
import { Modal } from "@/components/ui/modal";
import { Badge, Button, Field, Input, Textarea } from "@/components/ui";
import { ApiError, api, describeError } from "@/lib/api-client";
import { FREE_EMAILS_PER_ACCOUNT } from "@/lib/pricing";

/**
 * Free email delivery of the generated print PDF.
 * Enforces the 3-email free quota for signed-in users (with seamless payment
 * options when reached) and the 1-email trial quota for the public guest tool.
 */
export function EmailModal({
  open,
  onClose,
  defaultTo,
  defaultSubject,
  defaultText,
  letterId,
  getPdf,
  endpoint = "/api/send-email",
  senderName,
}: {
  open: boolean;
  onClose: () => void;
  defaultTo: string;
  defaultSubject: string;
  defaultText: string;
  letterId?: string;
  getPdf: () => Promise<{ base64: string; filename: string }>;
  endpoint?: string;
  senderName?: string;
}) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const appUser = useAppUser();
  /** The guest tool posts to the unauthenticated endpoint with its own quota. */
  const isGuest = endpoint === "/api/public/send-email";

  const [to, setTo] = useState(defaultTo);
  const [subject, setSubject] = useState(defaultSubject);
  const [text, setText] = useState(defaultText);
  const [sending, setSending] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [buyingCredits, setBuyingCredits] = useState<null | "single" | "bundle_10">(null);
  const [error, setError] = useState<string | null>(null);

  const isPro = appUser?.plan === "pro";
  const credits = appUser?.emailCredits ?? 0;
  const freeUsed = appUser?.freeEmailsUsed ?? 0;
  const freeRemaining = Math.max(0, FREE_EMAILS_PER_ACCOUNT - freeUsed);

  async function buyCredits(bundle: "single" | "bundle_10") {
    setBuyingCredits(bundle);
    try {
      const res = await api<{ url: string }>("/api/checkout", {
        method: "POST",
        json: { kind: "email_credits", bundle },
      });
      window.location.assign(res.url);
    } catch (err) {
      toast.error(describeError(err, t));
      setBuyingCredits(null);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError(null);
    try {
      const pdf = await getPdf();
      const result = await api<{ ok: boolean; demo: boolean; freeEmailsRemaining?: number | null }>(endpoint, {
        method: "POST",
        json: {
          to: to.trim(),
          subject: subject.trim(),
          text: text.trim(),
          pdfBase64: pdf.base64,
          filename: pdf.filename,
          ...(letterId ? { letterId } : {}),
          ...(senderName ? { senderName } : {}),
          locale,
        },
      });
      toast.success(t(result.demo ? "mail.sentDemo" : "mail.sent"));
      onClose();
    } catch (err) {
      if (
        err instanceof ApiError &&
        (err.status === 402 ||
          err.code === "email_quota_exceeded" ||
          err.code === "guest_email_quota_exceeded")
      ) {
        setQuotaExceeded(true);
      } else {
        setError(describeError(err, t));
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("mail.title")}
      description={t("mail.subtitle")}
      footer={
        <>
          <Button variant="outline" disabled={sending} onClick={onClose}>
            {t("common.cancel")}
          </Button>
          {!quotaExceeded ? (
            <Button type="submit" form="send-email-form" loading={sending} icon={<Send className="size-4" aria-hidden />}>
              {t("mail.send")}
            </Button>
          ) : null}
        </>
      }
    >
      {/* Quota indicator */}
      <div className="mb-4">
        {isGuest ? (
          <p className="flex items-center gap-2 rounded-xl bg-mint px-3.5 py-2.5 text-xs font-semibold text-mint-deep">
            <Mail className="size-4 shrink-0" aria-hidden />
            {t("mail.guestNote")}
          </p>
        ) : isPro ? (
          <Badge tone="success">
            <Crown className="size-3.5" aria-hidden />
            Pro · Onbeperkt e-mails
          </Badge>
        ) : credits > 0 ? (
          <Badge tone="brand">
            <Sparkles className="size-3.5" aria-hidden />
            {t("mail.creditsRemaining", { count: credits })}
          </Badge>
        ) : freeRemaining > 0 ? (
          <p className="flex items-center gap-2 rounded-xl bg-mint px-3.5 py-2.5 text-xs font-semibold text-mint-deep">
            <Mail className="size-4 shrink-0" aria-hidden />
            {t("mail.remainingFree", { count: freeRemaining, total: FREE_EMAILS_PER_ACCOUNT })}
          </p>
        ) : null}
      </div>

      {quotaExceeded && isGuest ? (
        <div className="space-y-4 rounded-2xl border border-line bg-paper p-5">
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#fef6e7] text-[#8f5b0a]">
              <Sparkles className="size-4" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-bold text-ink">{t("mail.guestQuotaExceeded")}</p>
              <p className="mt-1 text-xs leading-relaxed text-mute">{t("mail.guestQuotaExceededDesc")}</p>
            </div>
          </div>
          <div className="text-center pt-1">
            <Link
              href="/login?mode=register"
              onClick={onClose}
              className="text-xs font-semibold text-accent hover:underline inline-flex items-center gap-1"
            >
              <Crown className="size-3" aria-hidden />
              {t("mail.guestQuotaCta")}
            </Link>
          </div>
        </div>
      ) : quotaExceeded ? (
        <div className="space-y-4 rounded-2xl border border-line bg-paper p-5">
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#fef6e7] text-[#8f5b0a]">
              <Sparkles className="size-4" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-bold text-ink">{t("mail.quotaExceeded")}</p>
              <p className="mt-1 text-xs leading-relaxed text-mute">{t("mail.quotaExceededDesc")}</p>
            </div>
          </div>

          <div className="grid gap-2.5 pt-2 sm:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={buyingCredits === "single"}
              disabled={buyingCredits !== null}
              onClick={() => buyCredits("single")}
              icon={<CreditCard className="size-3.5" aria-hidden />}
            >
              {t("mail.buySingle")}
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={buyingCredits === "bundle_10"}
              disabled={buyingCredits !== null}
              onClick={() => buyCredits("bundle_10")}
              icon={<Sparkles className="size-3.5 text-accent-bright" aria-hidden />}
            >
              {t("mail.buyBundle")}
            </Button>
          </div>

          <div className="text-center pt-2">
            <Link
              href="/checkout#pro"
              onClick={onClose}
              className="text-xs font-semibold text-accent hover:underline inline-flex items-center gap-1"
            >
              <Crown className="size-3" aria-hidden />
              Of kies Pro voor onbeperkt e-mailen & print-voorrang
            </Link>
          </div>
        </div>
      ) : (
        <form id="send-email-form" onSubmit={submit} className="space-y-4">
          <Field label={t("mail.to")} htmlFor="mail-to">
            <Input
              id="mail-to"
              type="email"
              required
              maxLength={255}
              autoComplete="email"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              placeholder="vermieter@beispiel.de"
            />
          </Field>
          <Field label={t("mail.subject")} htmlFor="mail-subject">
            <Input
              id="mail-subject"
              required
              maxLength={200}
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
            />
          </Field>
          <Field label={t("mail.body")} htmlFor="mail-body">
            <Textarea id="mail-body" rows={4} required maxLength={2000} value={text} onChange={(event) => setText(event.target.value)} />
          </Field>
          {error ? (
            <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 ring-1 ring-rose-200">
              {error}
            </p>
          ) : null}
        </form>
      )}
    </Modal>
  );
}

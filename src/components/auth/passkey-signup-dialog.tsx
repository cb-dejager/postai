"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Sparkles, UserRound, X } from "lucide-react";
import { startRegistration } from "@simplewebauthn/browser";
import { useI18n } from "@/i18n/provider";
import { Button, Field, Input } from "@/components/ui";
import { api, ApiError } from "@/lib/api-client";
import { errorKey, type MessageKey } from "@/i18n/messages";
import { establishSession } from "@/lib/auth/client-session";
import type { SessionUser } from "@/lib/types";

type Step = "passkey" | "name";

/**
 * Multi-step sign-up overlay for an unknown e-mail address: first the passkey
 * (the account's only credential), then — only once that works — a casual
 * first-name question that feeds the dashboard greeting and mail salutation.
 */
export function PasskeySignupDialog({
  email,
  next,
  onClose,
  onLegacyRegister,
}: {
  email: string;
  next: string;
  onClose: () => void;
  /** Fallback for browsers without WebAuthn support. */
  onLegacyRegister: () => void;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [step, setStep] = useState<Step>("passkey");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [firstName, setFirstName] = useState("");

  async function setupPasskey() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const { options } = await api<{
        options: Parameters<typeof startRegistration>[0]["optionsJSON"];
      }>("/api/auth/passkey/register/options", {
        method: "POST",
        json: { email },
        cookieOnly: true,
      });
      const response = await startRegistration({ optionsJSON: options });
      const result = await api<{
        ok: boolean;
        token: string;
        user: SessionUser;
      }>("/api/auth/passkey/register", {
        method: "POST",
        json: { email, response },
        cookieOnly: true,
      });
      if (!result.token || !result.user?.id) throw new ApiError("generic", 502);
      await establishSession(result.token, result.user);
      setStep("name");
    } catch (err) {
      if (err instanceof ApiError && err.code === "email_taken") {
        onLegacyRegister();
        return;
      }
      const code = err instanceof ApiError ? err.code : "generic";
      setError(errorKey(code));
    } finally {
      setBusy(false);
    }
  }

  async function finish(saveName: boolean) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const name = firstName.trim();
      if (saveName && name) {
        await api("/api/auth/name", {
          method: "POST",
          json: { name },
          cookieOnly: true,
        });
      }
      router.replace(next);
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "generic";
      setError(errorKey(code));
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink/45 p-4 backdrop-blur-sm"
      role="presentation"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="passkey-signup-title"
        className="w-full max-w-md rounded-[1.4rem] border border-line bg-white p-6 shadow-[0_30px_80px_-30px_rgba(21,31,61,0.55)] sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
              {step === "passkey" ? (
                <KeyRound className="size-5" aria-hidden />
              ) : (
                <UserRound className="size-5" aria-hidden />
              )}
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-mute">
                {email}
              </p>
              <h2
                id="passkey-signup-title"
                className="mt-0.5 text-lg font-bold tracking-[-0.02em] text-ink"
              >
                {step === "passkey" ? t("auth.signupTitle") : t("auth.nameStepTitle")}
              </h2>
            </div>
          </div>
          <button
            type="button"
            aria-label={t("common.close")}
            onClick={onClose}
            disabled={busy}
            className="grid size-9 shrink-0 place-items-center rounded-full border border-line text-mute transition hover:border-ink hover:text-ink disabled:opacity-50"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        {step === "passkey" ? (
          <div className="mt-5 space-y-4">
            <p className="text-sm leading-relaxed text-mute">{t("auth.signupText")}</p>
            <Button
              size="lg"
              className="w-full"
              loading={busy}
              onClick={() => void setupPasskey()}
              icon={<Sparkles className="h-4 w-4" aria-hidden />}
            >
              {t("auth.setupPasskey")}
            </Button>
            <button
              type="button"
              onClick={onLegacyRegister}
              disabled={busy}
              className="w-full text-center text-sm font-semibold text-accent hover:text-accent-deep"
            >
              {t("auth.switchToRegister")}
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <p className="text-sm leading-relaxed text-mute">{t("auth.nameStepText")}</p>
            <Field label={t("auth.namePlaceholder")} htmlFor="signup-first-name">
              <Input
                id="signup-first-name"
                value={firstName}
                maxLength={120}
                autoComplete="given-name"
                autoFocus
                placeholder={t("auth.namePlaceholder")}
                onChange={(event) => setFirstName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void finish(true);
                }}
              />
            </Field>
            {error && (
              <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {t(error)}
              </p>
            )}
            <div className="flex gap-2">
              <Button
                size="lg"
                className="flex-1"
                loading={busy}
                onClick={() => void finish(true)}
              >
                {t("common.save")}
              </Button>
              <Button
                size="lg"
                variant="outline"
                disabled={busy}
                onClick={() => void finish(false)}
              >
                {t("auth.skipForNow")}
              </Button>
            </div>
          </div>
        )}

        {step === "passkey" && error && (
          <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {t(error)}
          </p>
        )}
      </div>
    </div>
  );
}

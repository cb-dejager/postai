"use client";

import { useEffect, useState } from "react";
import { KeyRound, ShieldCheck, X } from "lucide-react";
import { startRegistration } from "@simplewebauthn/browser";
import { useI18n } from "@/i18n/provider";
import { Button } from "@/components/ui";
import { api, ApiError } from "@/lib/api-client";

const DISMISS_KEY = "postai.passkeyPromptDismissed";

/**
 * Progressive nudge for password-era accounts: once signed in, offer to add a
 * passkey so the next sign-in is one tap. Shown only when the account has no
 * passkey yet and the visitor has not dismissed it.
 */
export function PasskeyPrompt() {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      // Storage unavailable: still show the prompt.
    }
    if (dismissed) return;
    api<{ hasPasskey: boolean }>("/api/auth/passkey/status")
      .then((status) => {
        if (!cancelled && !status.hasPasskey) setVisible(true);
      })
      .catch(() => {
        // Not signed in or endpoint unavailable — stay quiet.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Ignore — the prompt simply shows again next visit.
    }
    setVisible(false);
  }

  async function setup() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const { options } = await api<{
        options: Parameters<typeof startRegistration>[0]["optionsJSON"];
      }>("/api/auth/passkey/register/options", { method: "POST", json: {} });
      const response = await startRegistration({ optionsJSON: options });
      await api("/api/auth/passkey/register", {
        method: "POST",
        json: { response },
      });
      setDone(true);
    } catch (err) {
      if (!(err instanceof ApiError && err.code === "email_taken")) setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (!visible) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[1.2rem] border border-accent/25 bg-[#f5f3ff]/70 px-4 py-3.5 sm:px-5">
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-accent ring-1 ring-accent/20">
          {done ? (
            <ShieldCheck className="size-[18px]" aria-hidden />
          ) : (
            <KeyRound className="size-[18px]" aria-hidden />
          )}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold text-ink">
            {done ? t("dash.passkeyDone") : t("dash.passkeyTitle")}
          </p>
          {!done ? (
            <p className="mt-0.5 text-xs leading-relaxed text-mute">{t("dash.passkeyText")}</p>
          ) : null}
          {failed ? (
            <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
              {t("auth.passkeyFailed")}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {!done ? (
          <Button size="sm" loading={busy} onClick={() => void setup()}>
            {t("dash.passkeyCta")}
          </Button>
        ) : null}
        <button
          type="button"
          aria-label={t("dash.passkeyDismiss")}
          onClick={dismiss}
          className="grid size-8 place-items-center rounded-full text-mute transition hover:bg-white hover:text-ink"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

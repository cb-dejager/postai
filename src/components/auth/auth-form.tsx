"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Mail,
  Play,
  User,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Button, Field, Input } from "@/components/ui";
import { PasswordInput } from "@/components/auth/password-input";
import { useSignIn } from "@/hooks/use-sign-in";
import { startAuthentication, browserSupportsPasskeys } from "@simplewebauthn/browser";
import { PasskeySignupDialog } from "@/components/auth/passkey-signup-dialog";
import { establishSession } from "@/lib/auth/client-session";
import { errorKey, type MessageKey } from "@/i18n/messages";
import type { SessionUser } from "@/lib/types";
import {
  api,
  ApiError,
  clearFallbackSessionToken,
  getFallbackSessionToken,
} from "@/lib/api-client";

function subscribeNoop() {
  return () => {};
}

export function AuthForm({
  initialMode,
  next,
  social,
}: {
  initialMode: "login" | "register";
  next: string;
  /** Which provider buttons the admin has configured (server-provided). */
  social?: { google: boolean; apple: boolean };
}) {
  const { t } = useI18n();
  const router = useRouter();
  const { pending, error, clearError, signIn } = useSignIn(next);
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const isRegister = mode === "register";
  const [loginStep, setLoginStep] = useState<"email" | "passkey" | "password">("email");
  // The submit handler only exists after hydration; keeping the button disabled
  // until then stops a pre-hydration click from triggering a native navigation
  // that wipes the form state. Server snapshot false, client snapshot true.
  const hydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const [signupOpen, setSignupOpen] = useState(false);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [passkeyPending, setPasskeyPending] = useState(false);
  const [passkeyFailed, setPasskeyFailed] = useState(false);
  const [flowError, setFlowError] = useState<MessageKey | null>(null);
  const demoEnabled = process.env.NODE_ENV !== "production";
  const hasSocial = Boolean(social?.google || social?.apple);

  useEffect(() => {
    if (!getFallbackSessionToken() || pending) return;
    const controller = new AbortController();
    api("/api/auth/me", { signal: controller.signal })
      .then(() => {
        if (!controller.signal.aborted) router.replace(next);
      })
      .catch((err) => {
        if (
          !controller.signal.aborted &&
          err instanceof ApiError &&
          err.status === 401
        )
          clearFallbackSessionToken();
      });
    return () => controller.abort();
  }, [next, router, pending]);

  const shownError = error ?? flowError;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (isRegister) {
      void signIn("register", { email, password, name });
      return;
    }
    if (loginStep === "email") {
      void continueWithEmail();
      return;
    }
    if (loginStep === "password") {
      void signIn("login", { email, password });
    }
    // The passkey step signs in automatically; it has no submit button.
  }

  /** Email-first routing: unknown → sign-up overlay, known → passkey or password. */
  async function continueWithEmail() {
    if (checkingEmail) return;
    setCheckingEmail(true);
    clearError();
    setFlowError(null);
    const normalized = email.trim().toLowerCase();
    try {
      const status = await api<{ exists: boolean; hasPasskey: boolean }>(
        "/api/auth/passkey/email-check",
        { method: "POST", json: { email: normalized }, cookieOnly: true },
      );
      if (!status.exists) {
        if (!(await browserSupportsPasskeys())) {
          router.push(`/login?mode=register&next=${encodeURIComponent(next)}`);
          return;
        }
        setSignupOpen(true);
        return;
      }
      if (status.hasPasskey && (await browserSupportsPasskeys())) {
        setLoginStep("passkey");
        void runPasskeyLogin();
        return;
      }
      setLoginStep("password");
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "generic";
      setFlowError(errorKey(code));
    } finally {
      setCheckingEmail(false);
    }
  }

  async function runPasskeyLogin() {
    setPasskeyPending(true);
    setPasskeyFailed(false);
    clearError();
    try {
      const status = await api<{
        available: boolean;
        options?: Parameters<typeof startAuthentication>[0]["optionsJSON"];
      }>("/api/auth/passkey/login/options", {
        method: "POST",
        json: { email: email.trim().toLowerCase() },
        cookieOnly: true,
      });
      if (!status.available || !status.options) {
        setLoginStep("password");
        return;
      }
      const response = await startAuthentication({ optionsJSON: status.options });
      const result = await api<{ ok: boolean; token: string; user: SessionUser }>(
        "/api/auth/passkey/login",
        { method: "POST", json: { email: email.trim().toLowerCase(), response }, cookieOnly: true },
      );
      if (!result.token || !result.user?.id) throw new ApiError("generic", 502);
      await establishSession(result.token, result.user);
      router.replace(next);
    } catch {
      // Cancellation (NotAllowedError) and API failures both land here: show
      // the fallback options instead of trapping the user.
      setPasskeyFailed(true);
    } finally {
      setPasskeyPending(false);
    }
  }

  return (
    <section className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-9 sm:px-8 sm:py-14 lg:grid-cols-2 lg:py-16">
      <div className="hidden text-center lg:block">
        <Image
          src="/images/postai-envelope.webp"
          width={1520}
          height={1320}
          alt=""
          unoptimized
          loading="eager"
          className="mx-auto w-full max-w-[420px]"
        />
        <p className="mx-auto mt-3 max-w-[420px] text-balance text-[2.1rem] font-bold leading-tight tracking-[-0.04em] text-ink">
          {t("landing.heroSubtitle")}
        </p>
      </div>
      <div className="mx-auto w-full max-w-[460px]">
        <div className="cb-card cb-card-glow p-6 sm:p-9">
          <h1 className="text-[1.8rem] font-bold tracking-[-0.035em] text-ink">
            {isRegister ? t("auth.registerTitle") : t("auth.loginTitle")}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-mute">
            {isRegister ? t("auth.registerSubtitle") : t("auth.loginSubtitle")}
          </p>
          <form onSubmit={submit} className="mt-7 space-y-4">
            {isRegister && (
              <Field label={t("auth.name")} htmlFor="auth-name">
                <div className="relative">
                  <User
                    className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-mute"
                    aria-hidden
                  />
                  <Input
                    id="auth-name"
                    name="name"
                    className="h-12 pl-11"
                    autoComplete="name"
                    minLength={2}
                    maxLength={120}
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              </Field>
            )}
            {isRegister || loginStep === "email" ? (
              <Field label={t("auth.email")} htmlFor="auth-email">
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-mute"
                    aria-hidden
                  />
                  <Input
                    id="auth-email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    className="h-12 pl-11"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </Field>
            ) : null}

            {!isRegister && loginStep === "password" ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-paper px-3.5 py-2.5">
                <span className="truncate text-sm text-ink-2">{email}</span>
                <button
                  type="button"
                  onClick={() => {
                    clearError();
                    setLoginStep("email");
                  }}
                  className="shrink-0 text-xs font-semibold text-accent hover:text-accent-deep"
                >
                  {t("auth.otherEmail")}
                </button>
              </div>
            ) : null}

            {!isRegister && loginStep === "passkey" ? (
              <div className="space-y-3 rounded-2xl border border-line bg-paper p-4 text-center">
                <p className="text-sm font-semibold text-ink">{t("auth.passkeyTitle")}</p>
                <p className="text-xs leading-relaxed text-mute">
                  {passkeyPending ? t("auth.passkeyPending") : t("auth.passkeyText")}
                </p>
                {passkeyFailed ? (
                  <p role="alert" className="text-xs font-medium text-rose-700">
                    {t("auth.passkeyFailed")}
                  </p>
                ) : null}
                <div className="flex flex-wrap justify-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={passkeyPending}
                    onClick={() => void runPasskeyLogin()}
                  >
                    {t("auth.passkeyRetry")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={passkeyPending}
                    onClick={() => {
                      clearError();
                      setPasskeyFailed(false);
                      setLoginStep("password");
                    }}
                  >
                    {t("auth.usePassword")}
                  </Button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearError();
                    setPasskeyFailed(false);
                    setLoginStep("email");
                  }}
                  className="text-xs font-semibold text-accent underline underline-offset-2"
                >
                  {t("auth.otherEmail")}
                </button>
              </div>
            ) : null}
            {isRegister || loginStep === "password" ? (
            <Field
              label={t("auth.password")}
              htmlFor="auth-password"
              hint={isRegister ? t("auth.passwordHint") : undefined}
              className={isRegister || loginStep === "password" ? undefined : "hidden"}
            >
              <PasswordInput
                id="auth-password"
                name="password"
                autoComplete={isRegister ? "new-password" : "current-password"}
                minLength={isRegister ? 8 : 1}
                maxLength={200}
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearError();
                }}
              />
            </Field>
            ) : null}
            {shownError && (
              <div
                role="alert"
                className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              >
                <p>{t(shownError)}</p>
                {shownError === "err.cookies_blocked" && (
                  <a
                    className="mt-1 inline-flex items-center gap-1 font-bold underline"
                    href={window.location.href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t("auth.openNewTab")}
                    <ExternalLink className="size-4" aria-hidden />
                  </a>
                )}
              </div>
            )}
            {isRegister || loginStep !== "passkey" ? (
              <Button
                type="submit"
                size="lg"
                className="w-full"
                loading={pending === mode || checkingEmail}
                disabled={!hydrated || pending !== null || checkingEmail}
              >
                {isRegister
                  ? t("auth.submitRegister")
                  : loginStep === "email"
                    ? t("auth.continueBtn")
                    : t("auth.submitLogin")}
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            ) : null}
          </form>
          {hasSocial && (
            <>
              <div className="my-5 flex items-center gap-3 text-[11px] font-bold tracking-[0.12em] text-faint uppercase">
                <span className="h-px flex-1 bg-line" />
                {t("auth.or")}
                <span className="h-px flex-1 bg-line" />
              </div>
              <div className="space-y-2.5">
                {social?.google && (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="w-full"
                    disabled={pending !== null}
                    onClick={() =>
                      // Full browser navigation: the API route 302s to Google.
                      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                      window.location.assign(
                        `/api/auth/google?next=${encodeURIComponent(next)}`,
                      )
                    }
                    icon={<GoogleGIcon />}
                  >
                    {t("auth.continueWithGoogle")}
                  </Button>
                )}
                {social?.apple && (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="w-full"
                    disabled={pending !== null}
                    onClick={() =>
                      // Full browser navigation: the API route 302s to Apple.
                      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                      window.location.assign(
                        `/api/auth/apple?next=${encodeURIComponent(next)}`,
                      )
                    }
                    icon={<AppleIcon />}
                  >
                    {t("auth.continueWithApple")}
                  </Button>
                )}
              </div>
            </>
          )}
          {demoEnabled && (
            <>
              <div className="my-5 flex items-center gap-3 text-[11px] font-bold tracking-[0.12em] text-faint uppercase">
                <span className="h-px flex-1 bg-line" />
                {t("auth.or")}
                <span className="h-px flex-1 bg-line" />
              </div>
              <Button
                variant="outline"
                size="lg"
                className="w-full"
                loading={pending === "demo"}
                disabled={pending !== null}
                onClick={() => signIn("demo")}
                icon={
                  <Play
                    className="size-4 fill-accent text-accent"
                    aria-hidden
                  />
                }
              >
                {t("auth.demoButton")}
              </Button>
              <p className="mt-3 text-center text-xs leading-relaxed text-mute">
                {t("auth.demoHint")}
              </p>
            </>
          )}
          <p className="mt-6 text-center text-sm text-mute">
            {isRegister ? t("auth.hasAccount") : t("auth.noAccount")}{" "}
            <button
              type="button"
              disabled={pending !== null}
              onClick={() => {
                clearError();
                setLoginStep("email");
                setPasskeyFailed(false);
                setMode(isRegister ? "login" : "register");
              }}
              className="font-semibold text-accent hover:text-accent-deep"
            >
              {isRegister
                ? t("auth.switchToLogin")
                : t("auth.switchToRegister")}
            </button>
          </p>

          {signupOpen && !isRegister ? (
            <PasskeySignupDialog
              email={email.trim().toLowerCase()}
              next={next}
              onClose={() => setSignupOpen(false)}
              onLegacyRegister={() => {
                setSignupOpen(false);
                setMode("register");
              }}
            />
          ) : null}
        </div>
        {isRegister && (
          <Link
            href="/juridisch#voorwaarden"
            className="mt-5 block text-center text-xs leading-relaxed text-mute hover:underline"
          >
            {t("auth.terms")}
          </Link>
        )}
        <div className="mt-5 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-mute hover:text-ink"
          >
            <ArrowLeft className="size-4" aria-hidden />
            {t("auth.backHome")}
          </Link>
        </div>
      </div>
    </section>
  );
}

function GoogleGIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65Z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19Z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
      <path d="M16.365 1.43c0 1.14-.47 2.2-1.23 3.01-.79.84-2.07 1.49-3.11 1.4-.13-1.1.45-2.28 1.19-3.05.79-.83 2.15-1.45 3.15-1.36Zm4.425 7.27c-.16.1-2.42 1.39-2.39 4.14.03 3.27 2.86 4.36 2.89 4.37-.02.07-.45 1.55-1.49 3.07-1.04 1.52-2.13 3.03-3.83 3.06-1.67.03-2.21-.99-4.11-.99-1.9 0-2.49.96-4.06 1.02-1.64.06-2.9-1.64-3.95-3.15C1.66 16.98.28 11.53 2.28 8.17c1-1.67 2.78-2.73 4.7-2.76 1.61-.03 3.13 1.08 4.11 1.08.98 0 2.81-1.33 4.75-1.13.81.03 3.1.33 4.56 2.58Z" />
    </svg>
  );
}

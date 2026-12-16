"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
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
import {
  api,
  ApiError,
  clearFallbackSessionToken,
  getFallbackSessionToken,
} from "@/lib/api-client";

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

  function submit(event: FormEvent) {
    event.preventDefault();
    void signIn(mode, { email, password, name: isRegister ? name : undefined });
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
          <form method="post" onSubmit={submit} className="mt-7 space-y-4">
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
            <Field
              label={t("auth.password")}
              htmlFor="auth-password"
              hint={isRegister ? t("auth.passwordHint") : undefined}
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
            {error && (
              <div
                role="alert"
                className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              >
                <p>{t(error)}</p>
                {error === "err.cookies_blocked" && (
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
            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={pending === mode}
              disabled={pending !== null}
            >
              {isRegister ? t("auth.submitRegister") : t("auth.submitLogin")}
              <ArrowRight className="size-4" aria-hidden />
            </Button>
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
                setMode(isRegister ? "login" : "register");
              }}
              className="font-semibold text-accent hover:text-accent-deep"
            >
              {isRegister
                ? t("auth.switchToLogin")
                : t("auth.switchToRegister")}
            </button>
          </p>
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

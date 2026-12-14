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
}: {
  initialMode: "login" | "register";
  next: string;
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

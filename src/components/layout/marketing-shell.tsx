"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, LockKeyhole, Menu, ShieldCheck, X } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { CookieNotice } from "@/components/layout/cookie-notice";
import { FlagPair } from "@/components/ui/flags";
import { api, ApiError, clearFallbackSessionToken, getFallbackSessionToken } from "@/lib/api-client";

const SignedIn = createContext(false);
export const usePublicSession = () => useContext(SignedIn);

/** Official CollaBrains wordmark, paired with the PostAI product tag. */
export function BrandMark({
  className = "", inverted = false, compact = false, showProductTag = true,
}: {
  className?: string;
  inverted?: boolean;
  compact?: boolean;
  showProductTag?: boolean;
}) {
  return (
    <span className={`inline-flex shrink-0 items-center ${compact ? "gap-2" : "gap-2 min-[420px]:gap-3"} ${className}`}>
      <Image
        src={inverted ? "/logo/collabrains-logo-wit.png" : "/logo/collabrains-logo.png"}
        alt="CollaBrains"
        width={130}
        height={52}
        loading="eager"
        className={`shrink-0 object-contain ${compact ? "h-[34px] w-[84px] sm:h-[38px] sm:w-[94px]" : "h-[34px] w-[84px] min-[420px]:h-[38px] min-[420px]:w-[94px] lg:h-11 lg:w-[108px]"}`}
      />
      {showProductTag && <span className={`inline-flex items-center rounded-full font-extrabold tracking-[-.025em] ${compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-0.5 text-xs sm:text-[13px]"}
        ${inverted ? "border border-white/20 bg-white/10 text-white" : "border border-accent/15 bg-brand-50 text-accent-deep"}`}>PostAI</span>}
    </span>
  );
}

const nav = [
  { href: "/#hoe-het-werkt", label: "nav.howItWorks" },
  { href: "/#termijnen", label: "nav.deadlines" },
  { href: "/#voor-wie", label: "nav.forWhom" },
  { href: "/gratis", label: "nav.freeTool" },
  { href: "/#prijzen", label: "nav.pricing" },
  { href: "/admin", label: "Admin" },
] as const;

export function MarketingShell({ children, isLoggedIn }: { children: ReactNode; isLoggedIn: boolean }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [tabActive, setTabActive] = useState(false);
  const header = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const signedIn = isLoggedIn || tabActive;
  const accountUrl = signedIn ? "/dashboard" : "/login";
  const accountLabel = t(signedIn ? "nav.toDashboard" : "nav.login");
  const startUrl = signedIn ? "/generator" : "/login?mode=register&next=/generator";
  const startLabel = t(signedIn ? "nav.generator" : "nav.startFree");

  useEffect(() => {
    if (isLoggedIn || pathname === "/login" || !getFallbackSessionToken()) return;
    const controller = new AbortController();
    api("/api/auth/me", { signal: controller.signal })
      .then(() => { if (!controller.signal.aborted) setTabActive(true); })
      .catch((error) => {
        if (!controller.signal.aborted && error instanceof ApiError && error.status === 401) clearFallbackSessionToken();
      });
    return () => controller.abort();
  }, [isLoggedIn, pathname]);

  useEffect(() => {
    if (!open) return;
    function close(event: KeyboardEvent) {
      if (event.key === "Escape") { setOpen(false); menuButton.current?.focus(); }
    }
    function outside(event: PointerEvent) {
      if (!header.current?.contains(event.target as Node)) setOpen(false);
    }
    window.addEventListener("keydown", close);
    window.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("keydown", close);
      window.removeEventListener("pointerdown", outside);
    };
  }, [open]);

  const links = nav.map(({ href, label }) => (
    <Link key={href} href={href} className={`nav-pill-link ${label === "Admin" ? "nav-admin" : ""}`}
      onClick={() => setOpen(false)}>
      {label === "Admin" ? <><ShieldCheck className="mr-1.5 size-4" aria-hidden />Admin</> : t(label)}
    </Link>
  ));

  return (
    <SignedIn value={signedIn}>
      <div className="public-shell flex min-h-screen flex-col">
        <CookieNotice />
        <header ref={header} className="site-header-shell sticky top-0 z-40">
          <div className="wrap relative">
            <div className="site-header-inner">
              <Link href="/" aria-label="CollaBrains PostAI" className="inline-flex shrink-0 items-center sm:pl-1" onClick={() => setOpen(false)}>
                <BrandMark />
              </Link>
              <nav className="desktop-nav-menu hidden lg:inline-flex" aria-label={t("nav.main")}>{links}</nav>
              <div className="public-controls flex shrink-0 items-center gap-2 sm:gap-2.5">
                <LanguageSwitcher />
                <Link href={accountUrl} className="hidden h-[42px] items-center gap-2 rounded-full border border-line-strong bg-white px-4 text-[13.5px] font-bold text-ink transition hover:border-ink min-[530px]:inline-flex">
                  <LockKeyhole className="size-[15px] text-accent" aria-hidden />{accountLabel}
                </Link>
                <Link href={startUrl} className="hidden h-[42px] items-center gap-2 rounded-full bg-graphite px-5 text-[13.5px] font-bold text-white shadow-[0_9px_18px_-12px_#16151a88] transition hover:-translate-y-px hover:bg-[#2b2a32] min-[725px]:inline-flex">
                  {startLabel}<ArrowRight className="size-4" aria-hidden />
                </Link>
                <button type="button" aria-label={t(open ? "nav.closeMenu" : "nav.openMenu")} ref={menuButton} aria-controls="mobile-nav" aria-expanded={open}
                  className="grid size-10 place-items-center rounded-full border border-line-strong bg-white text-ink transition hover:border-ink lg:hidden" onClick={() => setOpen(!open)}>
                  {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
                </button>
              </div>
            </div>
            {open && (
              <nav id="mobile-nav" aria-label={t("nav.main")} className="mobile-nav animate-modal-in absolute top-full z-10 mt-2 grid max-h-[calc(100dvh-6.5rem)] gap-1 overflow-y-auto rounded-[1.35rem] border border-line bg-white p-3 shadow-[0_22px_58px_-22px_#16151a55] lg:hidden">
                {links}
                <Link href="/juridisch#privacy" className="nav-pill-link" onClick={() => setOpen(false)}>{t("footer.privacy")}</Link>
                <div className="mt-1 flex flex-wrap items-center justify-center gap-2 border-t border-line pt-3 text-[13px] font-bold">
                  <Link href={accountUrl} onClick={() => setOpen(false)} className="inline-flex h-11 flex-1 items-center justify-center rounded-full border border-line-strong px-3 text-ink">{accountLabel}</Link>
                  <Link href={startUrl} onClick={() => setOpen(false)} className="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-graphite px-3 whitespace-nowrap text-white">{startLabel}</Link>
                </div>
              </nav>
            )}
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="site-footer mt-auto">
          <div className="wrap py-10">
            <div className="flex flex-col items-start justify-between gap-6 border-b border-line pb-7 md:flex-row md:items-center">
              <div className="space-y-3">
                <Link className="inline-flex" href="/"><BrandMark /></Link>
                <p className="max-w-md text-sm leading-relaxed text-mute">{t("landing.heroSubtitle")}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="chip"><FlagPair size="xs" /> · DIN 5008</span>
                <Link href={accountUrl} className="chip hover:border-ink hover:text-ink">{accountLabel}<ArrowRight className="size-3.5" aria-hidden /></Link>
              </div>
            </div>
            <div className="mt-6 flex flex-col items-start justify-between gap-4 text-[13px] text-mute sm:flex-row sm:items-center">
              <p>{t("footer.text", { year: new Date().getFullYear() })}</p>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 font-semibold">
                <Link href="/admin" className="hover:text-ink">Admin</Link>
                <Link href="/juridisch#privacy" className="hover:text-ink">{t("footer.privacy")}</Link>
                <Link href="/juridisch#voorwaarden" className="hover:text-ink">{t("footer.terms")}</Link>
                <Link href="/juridisch#colofon" className="hover:text-ink">{t("footer.imprint")}</Link>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </SignedIn>
  );
}

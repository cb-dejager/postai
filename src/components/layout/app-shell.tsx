"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  BookOpenText,
  Building2,
  CalendarDays,
  Crown,
  FileText,
  Flag,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import type { MessageKey } from "@/i18n/messages";
import { AgendaProvider, useAgenda } from "@/components/agenda/agenda-provider";
import { AgendaEditor } from "@/components/agenda/deadline-editor";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { NotificationBell } from "@/components/layout/notification-bell";
import { ReadinessNotice } from "@/components/layout/readiness-notice";
import { CookieNotice } from "@/components/layout/cookie-notice";
import { BrandMark } from "@/components/layout/marketing-shell";
import { api, clearFallbackSessionToken } from "@/lib/api-client";
import { formatMoney, PRO_PRICE_CENTS } from "@/lib/pricing";
import type { SessionUser } from "@/lib/types";

const mainNav = [
  { href: "/dashboard", labelKey: "nav.dashboard", icon: LayoutDashboard },
  { href: "/generator?mode=letter", labelKey: "nav.generator", icon: Sparkles },
  { href: "/sjablonen", labelKey: "nav.templates", icon: BookOpenText },
  { href: "/brieven", labelKey: "nav.letters", icon: FileText },
  { href: "/agenda", labelKey: "nav.agenda", icon: CalendarDays },
  { href: "/contacten", labelKey: "nav.contacts", icon: Users },
  { href: "/clienten", labelKey: "nav.clients", icon: Building2 },
  { href: "/bestellingen", labelKey: "nav.orders", icon: Package },
  { href: "/profiel", labelKey: "nav.profile", icon: UserRound },
  { href: "/probleem-melden", labelKey: "nav.report", icon: Flag },
] as const satisfies ReadonlyArray<{ href: string; labelKey: MessageKey; icon: typeof LayoutDashboard }>;

export function AppShell({ user, children }: { user: SessionUser; children: ReactNode }) {
  return (
    <AgendaProvider key={user.id}>
      <Workspace user={user}>{children}</Workspace>
      <AgendaEditor />
    </AgendaProvider>
  );
}

function Workspace({ user, children }: { user: SessionUser; children: ReactNode }) {
  const { reminders } = useAgenda();
  const { t, locale } = useI18n();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Escape closes the mobile/tablet drawer, matching the public navigation.
  useEffect(() => {
    if (!drawerOpen) return;
    function close(event: KeyboardEvent) {
      if (event.key === "Escape") setDrawerOpen(false);
    }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [drawerOpen]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const logout = async () => {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } finally {
      clearFallbackSessionToken();
      // A full document reset also forgets memory-only profile and session data.
      window.location.replace(window.location.origin);
    }
  };

  const navigation = (onNavigate?: () => void) => (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3.5" aria-label={t("nav.sectionMain")}>
      <p className="px-3 pb-2 pt-1 text-[11px] font-bold uppercase tracking-[0.12em] text-faint">
        {t("nav.sectionMain")}
      </p>
      {mainNav.map((item) => {
        const active = isActive(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`group flex min-h-10 items-center gap-3 rounded-[0.85rem] px-3 py-2 text-[14px] transition ${
              active
                ? "bg-[#f5f3ff] font-bold text-accent ring-1 ring-[#6f42ec1f]"
                : "font-semibold text-ink-2 hover:bg-[#f5f4f1] hover:text-ink"
            }`}
          >
            <Icon
              className={`h-[18px] w-[18px] transition ${active ? "text-accent" : "text-mute group-hover:text-ink"}`}
              aria-hidden="true"
            />
            {t(item.labelKey)}
            {item.href === "/agenda" && reminders.length > 0 && (
              <span aria-hidden="true" title={t("agenda.attention", { count: reminders.length })} className="ml-auto inline-grid h-[22px] min-w-[22px] place-content-center rounded-full bg-brand-100 px-1.5 text-[11px] font-extrabold text-accent-deep tabular-nums">
                {reminders.length}
              </span>
            )}
          </Link>
        );
      })}

      <p className="px-3 pb-2 pt-6 text-[11px] font-bold uppercase tracking-[0.12em] text-faint">
        {t("nav.sectionAdmin")}
      </p>
      <Link
        href="/admin"
        onClick={onNavigate}
        className="group flex min-h-10 items-center gap-3 rounded-[0.85rem] px-3 py-2 text-[14px] font-semibold text-accent transition hover:bg-[#f5f3ff] hover:text-accent-deep"
      >
        <ShieldCheck className="h-[18px] w-[18px] text-accent" aria-hidden="true" />
        {t("nav.admin")}
      </Link>
    </nav>
  );

  const sidebarFooter = (
    <div className="space-y-3 border-t border-line p-3.5">
      <div className="panel-dark relative overflow-hidden p-4 [@media(max-height:750px)]:hidden shadow-[0_18px_36px_-22px_#16151a99]">
        <div
          className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[#6f42ec]/40 blur-2xl"
          aria-hidden="true"
        />
        <div className="relative flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#c4b5fd]">
          <Crown className="h-3.5 w-3.5" aria-hidden="true" />
          {user.plan === "pro" ? t("nav.planPro") : t("nav.planFree")}
        </div>
        {user.plan !== "pro" ? (
          <>
            <p className="relative mt-1.5 text-sm font-semibold leading-snug text-white tabular-nums">
              Pro · {formatMoney(PRO_PRICE_CENTS, locale)} {t("landing.perMonth")}
            </p>
            <Link
              href="/checkout#pro"
              onClick={() => setDrawerOpen(false)}
              className="relative mt-3 inline-flex h-8 items-center rounded-full bg-white px-3.5 text-xs font-bold text-ink transition hover:bg-paper"
            >
              {t("nav.upgrade")} →
            </Link>
          </>
        ) : null}
      </div>

      <div className="flex items-center gap-3 rounded-2xl border border-line bg-paper px-2.5 py-2">
        <div className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent-deep">
          {user.name.charAt(0).toUpperCase()}
          <span
            className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#22a06b] ring-2 ring-paper"
            aria-hidden="true"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-semibold text-ink">{user.name}</p>
          <p className="truncate text-xs text-mute">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={logout}
          aria-label={t("common.logout")}
          title={t("common.logout")}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-mute transition hover:bg-[#fff1f2] hover:text-[#be123c]"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <CookieNotice />
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 flex-col border-r border-line bg-white/92 backdrop-blur-xl lg:flex">
        <div className="flex h-[4.5rem] items-center justify-between gap-2 border-b border-line px-4">
          <Link href="/dashboard" aria-label="CollaBrains PostAI" className="min-w-0">
            <BrandMark compact />
          </Link>
          <div className="flex shrink-0 items-center gap-1.5"><NotificationBell /><LanguageSwitcher className="shrink-0" /></div>
        </div>
        <div className="flex flex-1 flex-col overflow-hidden pt-4">{navigation()}</div>
        {sidebarFooter}
      </aside>

      {/* Mobile top bar */}
      <header className="site-header-shell sticky top-0 z-30 lg:hidden">
        <div className="wrap">
          <div className="site-header-inner">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={t("nav.openMenu")}
              className="grid h-10 w-10 place-items-center rounded-full border border-line-strong bg-white text-ink transition hover:border-ink"
            >
              <span className="relative">
                <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
                {reminders.length > 0 && <span aria-hidden className="absolute -top-1 -right-1.5 size-2 rounded-full bg-accent ring-2 ring-white" />}
              </span>
            </button>
            <Link href="/dashboard" aria-label="CollaBrains PostAI">
              <BrandMark compact />
            </Link>
            <div className="flex items-center gap-1.5">
              <NotificationBell />
              <LanguageSwitcher />
            </div>
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="animate-fade-in absolute inset-0 bg-ink/45 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={t("nav.sectionMain")}
            className="animate-toast-in absolute inset-y-0 left-0 flex w-80 max-w-[85vw] flex-col border-r border-line bg-white shadow-[0_26px_70px_-24px_#16151a57]"
          >
            <div className="flex h-[4.5rem] items-center justify-between border-b border-line px-4">
              <BrandMark compact />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label={t("nav.closeMenu")}
                className="grid h-9 w-9 place-items-center rounded-full border border-line text-mute transition hover:border-ink hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex flex-1 flex-col overflow-hidden pt-4">{navigation(() => setDrawerOpen(false))}</div>
            {sidebarFooter}
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-72">
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
          <ReadinessNotice />
          {children}
        </main>
      </div>
    </div>
  );
}

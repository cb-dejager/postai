"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Flag, KeyRound, LockKeyhole, Printer, RefreshCw, ShieldCheck } from "lucide-react";
import type { MessageKey } from "@/i18n/messages";
import { useI18n } from "@/i18n/provider";
import { useToast } from "@/components/ui/toast";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { BrandMark } from "@/components/layout/marketing-shell";
import { Badge, Button, Card, EmptyState, Field, Skeleton } from "@/components/ui";
import { PasswordInput } from "@/components/auth/password-input";
import { adminToken, ApiError, describeError } from "@/lib/api-client";
import { listPrintOrders, lockPrintQueue, unlockPrintQueue } from "@/lib/admin-client";
import type { AdminOrderDto } from "@/lib/types";
import { PrintQueue } from "@/components/admin/print-queue";
import { ReportTriage } from "@/components/admin/report-triage";
import { AdminSettings } from "@/components/admin/admin-settings";

type AdminView =
  | { screen: "checking" | "unavailable" }
  | { screen: "locked"; message?: MessageKey }
  | { screen: "open"; orders: AdminOrderDto[] };

export function AdminDashboard({ hasSession }: { hasSession: boolean }) {
  const { t } = useI18n();
  const toast = useToast();
  const [view, setView] = useState<AdminView>({ screen: hasSession ? "checking" : "locked" });
  const [attempt, setAttempt] = useState(0);
  const [locking, setLocking] = useState(false);
  const [adminTab, setAdminTab] = useState<"print" | "reports" | "settings">("print");

  // Do not rerun the auth request on language changes or replace an active login with an old 401.
  useEffect(() => {
    let scrollTimer: number | undefined;
    const selectSettingsFromHash = () => {
      const hash = window.location.hash;
      if (!["#openai", "#stripe", "#smtp"].includes(hash)) return;
      setAdminTab("settings");
      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    };
    selectSettingsFromHash();
    window.addEventListener("hashchange", selectSettingsFromHash);
    return () => {
      window.removeEventListener("hashchange", selectSettingsFromHash);
      window.clearTimeout(scrollTimer);
    };
  }, []);

  useEffect(() => {
    if (view.screen !== "open" || adminTab !== "settings") return;
    const target = window.location.hash.slice(1);
    if (!["openai", "stripe", "smtp"].includes(target)) return;
    const timer = window.setTimeout(() => document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    return () => window.clearTimeout(timer);
  }, [view.screen, adminTab]);

  useEffect(() => {
    if (!hasSession && !attempt && !adminToken.get()) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function restore() {
      try {
        let orders;
        try {
          orders = await listPrintOrders(signal);
        } catch (error) {
          if (signal.aborted || !(error instanceof ApiError && error.status === 401 && adminToken.get())) throw error;
          adminToken.clear();
          orders = await listPrintOrders(signal);
        }
        if (!signal.aborted) setView({ screen: "open", orders });
      } catch (error) {
        if (signal.aborted) return;
        setView({ screen: error instanceof ApiError && error.status === 401 ? "locked" : "unavailable" });
      }
    }
    void restore();
    return () => controller.abort();
  }, [hasSession, attempt]);

  function expire() {
    adminToken.clear();
    setView({ screen: "locked", message: "admin.expired" });
  }

  async function lock() {
    setLocking(true);
    try {
      await lockPrintQueue();
      setView({ screen: "locked" });
      toast.info(t("admin.loggedOut"));
    } catch (error) {
      toast.error(describeError(error, t));
    } finally {
      setLocking(false);
    }
  }

  return (
    <div className="min-h-screen">
      <header className="site-header-shell sticky top-0 z-30">
        <div className="wrap">
          <div className="site-header-inner">
            <div className="flex items-center gap-4">
              <Link href="/" aria-label="CollaBrains PostAI" className="inline-flex"><BrandMark /></Link>
              <span className="hidden sm:inline-flex"><Badge tone="neutral"><ShieldCheck className="size-3.5" aria-hidden />Admin</Badge></span>
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <LanguageSwitcher />
              {view.screen === "open" ? (
                <>
                  <Link href="/dashboard" className="hidden rounded-full border border-line-strong bg-white px-4 py-2 text-[13px] font-semibold text-ink transition hover:border-ink md:inline-flex">
                    {t("nav.toDashboard")}
                  </Link>
                  <Button size="sm" variant="primary" aria-label={t("admin.lock")} loading={locking} onClick={lock} icon={<LockKeyhole className="size-4" aria-hidden />} className="max-sm:size-9 max-sm:p-0">
                    <span className="hidden sm:inline">{t("admin.lock")}</span>
                  </Button>
                </>
              ) : <Link href="/login" className="hidden rounded-full border border-line-strong px-4 py-2 text-[13px] font-semibold text-ink hover:border-ink sm:block">{t("nav.login")}</Link>}
            </div>
          </div>
        </div>
      </header>
      <main className="wrap py-7 lg:py-10">
        {view.screen === "open" ? (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div role="tablist" aria-label="Admin secties" className="inline-flex rounded-full border border-line bg-paper p-1 text-xs font-semibold">
                <button
                  type="button"
                  role="tab"
                  aria-selected={adminTab === "print"}
                  onClick={() => setAdminTab("print")}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 transition ${
                    adminTab === "print" ? "bg-graphite text-white font-bold shadow-xs" : "text-mute hover:text-ink"
                  }`}
                >
                  <Printer className="size-3.5" aria-hidden />
                  {t("admin.tabPrint")}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={adminTab === "reports"}
                  onClick={() => setAdminTab("reports")}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 transition ${
                    adminTab === "reports" ? "bg-graphite text-white font-bold shadow-xs" : "text-mute hover:text-ink"
                  }`}
                >
                  <Flag className="size-3.5" aria-hidden />
                  {t("admin.tabReports")}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={adminTab === "settings"}
                  onClick={() => setAdminTab("settings")}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 transition ${
                    adminTab === "settings" ? "bg-graphite text-white font-bold shadow-xs" : "text-mute hover:text-ink"
                  }`}
                >
                  <KeyRound className="size-3.5" aria-hidden />
                  {t("admin.tabSettings")}
                </button>
              </div>
            </div>

            {adminTab === "print" ? (
              <PrintQueue initialOrders={view.orders} onExpire={expire} />
            ) : adminTab === "reports" ? (
              <ReportTriage />
            ) : (
              <AdminSettings />
            )}
          </div>
        ) : view.screen === "checking" ? (
          <div className="mx-auto max-w-md pt-12"><Card className="p-8"><Skeleton className="h-44 w-full" /></Card></div>
        ) : view.screen === "unavailable" ? (
          <div className="mx-auto max-w-md pt-12">
            <EmptyState icon={RefreshCw} title={t("admin.access")} description={t("admin.loadFailed")}
              action={<Button variant="outline" onClick={() => setAttempt((value) => value + 1)}>{t("common.retry")}</Button>} />
          </div>
        ) : (
          <AdminUnlockCard onUnlocked={(orders) => setView({ screen: "open", orders })} message={view.screen === "locked" ? view.message : undefined} />
        )}
      </main>
    </div>
  );
}

function AdminUnlockCard({ onUnlocked, message }: { onUnlocked: (orders: AdminOrderDto[]) => void; message?: MessageKey }) {
  const { t } = useI18n();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function unlock(event: FormEvent) {
    event.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    try {
      await unlockPrintQueue(password);
      onUnlocked(await listPrintOrders());
    } catch (err) {
      setError(describeError(err, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md pt-10">
      <Card className="p-7 sm:p-8">
        <span className="grid size-12 place-items-center rounded-2xl bg-[#6f42ec]/10 text-accent ring-1 ring-[#6f42ec]/25">
          <ShieldCheck className="size-6" aria-hidden />
        </span>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-ink">{t("admin.loginTitle")}</h1>
        <p className="mt-2 text-sm leading-relaxed text-mute">{t("admin.loginHelp")}</p>
        <form onSubmit={unlock} className="mt-6 space-y-4">
          <Field label={t("admin.password")} htmlFor="admin-password">
            <PasswordInput id="admin-password" value={password} onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••" required />
          </Field>
          {error || (message && !password) ? (
            <p role="alert" className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error || (message && t(message))}</p>
          ) : null}
          <Button size="lg" type="submit" loading={busy} className="w-full">
            {t("admin.unlock")}{!busy && <ArrowRight className="size-4" aria-hidden />}
          </Button>
        </form>
      </Card>
      <div className="mt-6 text-center">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-mute hover:text-ink"><ArrowLeft className="size-4" aria-hidden />{t("auth.backHome")}</Link>
      </div>
    </div>
  );
}

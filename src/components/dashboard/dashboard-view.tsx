"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, BookOpenText, ChevronRight, Clock, FileText, Info, Mail, Package, RefreshCw, Send, Sparkles, Users, type LucideIcon } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useAppUser } from "@/components/auth/app-session";
import { PasskeyPrompt } from "@/components/auth/passkey-prompt";
import { useCollection } from "@/hooks/use-collection";
import { DashboardAgenda } from "@/components/agenda/dashboard-agenda";
import { useProfile } from "@/hooks/use-profile";
import { isProfileComplete } from "@/lib/profile/repository";
import { Button, Card, EmptyState, LinkButton, Skeleton } from "@/components/ui";
import { LetterStatusBadge, OrderStatusBadge } from "@/components/status-badges";
import { DinA4PreviewModal } from "@/components/letters/din-a4-preview";
import { orderSnapshotToPrintableLetter } from "@/lib/letters/layout";
import { formatDate } from "@/lib/format";
import { formatMoney } from "@/lib/pricing";
import type { LetterDto, OrderDto } from "@/lib/types";

export function DashboardView({ userName }: { userName?: string }) {
  const { t, locale } = useI18n();
  const appUser = useAppUser();
  const letters = useCollection<LetterDto>("/api/letters");
  const orders = useCollection<OrderDto>("/api/orders");
  const { profile, status } = useProfile();
  const [preview, setPreview] = useState<OrderDto | null>(null);
  const firstName = (userName ?? appUser?.name ?? "").split(" ")[0];
  const demo = appUser?.email === "demo@postai.app";
  const unavailable = letters.status === "error" || orders.status === "error";

  const stats = [
    { label: t("dash.statLetters"), count: letters.items.length, icon: FileText, tone: "bg-brand-50 text-accent" },
    { label: t("dash.statDrafts"), count: letters.items.filter((l) => l.status === "draft").length, icon: Clock, tone: "bg-[#fff5e3] text-[#aa650f]" },
    { label: t("dash.statInTransit"), count: orders.items.filter((o) => o.status === "paid").length, icon: Package, tone: "bg-accent-soft text-accent-deep" },
    { label: t("dash.statSent"), count: orders.items.filter((o) => o.status === "sent").length, icon: Send, tone: "bg-mint text-mint-deep" },
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      <section className="relative isolate overflow-hidden rounded-[1.55rem] border border-line bg-white px-5 py-6 sm:p-8">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_58%_135%_at_94%_58%,#e3dafa,transparent)]" />
        <Image src="/images/postai-envelope.webp" width={1520} height={1320} unoptimized alt="" className="absolute top-1/2 right-[3%] -z-10 hidden w-[29%] max-w-[285px] -translate-y-1/2 md:block" />
        <div className="md:max-w-[66%]">
          <span className="eyebrow">{t("nav.sectionMain")}</span>
          <h1 className="mt-2 text-3xl font-bold tracking-[-0.04em] text-ink sm:text-[2.4rem]">{t("dash.greeting", { name: firstName })}</h1>
          <p className="mt-2 text-sm leading-relaxed text-mute sm:text-[15px]">{t("dash.subtitle")}</p>
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <LinkButton href="/generator?mode=letter" icon={<Sparkles className="size-4" aria-hidden />} className="max-sm:w-full">{t("dash.quickNew")}</LinkButton>
            <LinkButton href="/sjablonen" variant="outline" icon={<BookOpenText className="size-4 text-accent" aria-hidden />} className="max-sm:w-full">{t("dash.quickTemplates")}</LinkButton>
          </div>
        </div>
      </section>

      {demo || (status === "ready" && !isProfileComplete(profile)) ? (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[13px] text-ink-2">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
            <p>{t(demo ? "dash.profileReminder" : "prof.incomplete")}</p>
          </div>
          <Link href="/profiel" className="inline-flex shrink-0 items-center gap-1.5 font-bold text-accent-deep hover:underline">
            {t(demo ? "nav.profile" : "dash.profileCta")}<ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      ) : null}

      <PasskeyPrompt />

      {unavailable ? <EmptyState icon={RefreshCw} title={t("err.generic")} action={<Button onClick={() => { void letters.reload(); void orders.reload(); }}>{t("common.retry")}</Button>} /> : (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
            {stats.map(({ label, icon: Icon, count, tone }) => (
              <Card key={label} className="relative p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-mute">{label}</p>
                  <span className={`grid size-9 shrink-0 place-items-center rounded-xl max-sm:absolute max-sm:right-4 max-sm:bottom-3 max-sm:size-8 ${tone}`}><Icon className="size-[17px]" aria-hidden /></span>
                </div>
                <div className="mt-2.5 text-[1.8rem] leading-none font-bold tracking-[-.03em] text-ink tabular-nums">
                  {letters.isLoading || orders.isLoading ? <Skeleton className="h-7 w-10" /> : count}
                </div>
              </Card>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <DashboardAgenda />
            <Card className="min-w-0 p-5 sm:p-6">
              <ListTitle label={t("dash.recentLetters")} href="/brieven" />
              {letters.isLoading ? <ListSkeleton /> : letters.items.length === 0 ? (
                <EmptyState icon={FileText} title={t("letters.empty")} description={t("letters.emptyText")} action={<LinkButton size="sm" href="/generator?mode=letter">{t("nav.generator")}</LinkButton>} />
              ) : (
                <ul className="divide-y divide-line">
                  {letters.items.slice(0, 4).map((letter) => (
                    <li key={letter.id}>
                      <Link href={`/brieven/${letter.id}`} className="block rounded-xl py-3.5 hover:bg-paper sm:px-2">
                        <Row icon={FileText} title={letter.title || t("letters.untitled")} subtitle={`${letter.recipientName || t("common.none")} · ${formatDate(letter.updatedAt, locale)}`}>
                          <LetterStatusBadge status={letter.status} />
                        </Row>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card className="min-w-0 p-5 sm:p-6 xl:col-span-2">
              <ListTitle label={t("dash.recentOrders")} href="/bestellingen" />
              {orders.isLoading ? <ListSkeleton /> : orders.items.length === 0 ? (
                <EmptyState icon={Package} title={t("orders.empty")} description={t("orders.emptyText")} />
              ) : (
                <ul className="divide-y divide-line">
                  {orders.items.slice(0, 5).map((order) => (
                    <li key={order.id}>
                      <button type="button" aria-haspopup="dialog" onClick={() => setPreview(order)} className="w-full rounded-xl py-3.5 text-left hover:bg-paper sm:px-2">
                        <Row icon={Mail} title={order.snapshot.title} subtitle={`${formatMoney(order.amountCents, locale)} · ${formatDate(order.createdAt, locale)}`}>
                          <OrderStatusBadge status={order.status} />
                        </Row>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-brand-200 bg-brand-50/85 p-5 text-sm">
        <div className="flex items-center gap-3"><Users className="size-5 shrink-0 text-accent" aria-hidden /><p>{t("dash.quickContactText")}</p></div>
        <LinkButton variant="outline" size="sm" href="/contacten">{t("nav.contacts")}<ArrowRight className="size-4" aria-hidden /></LinkButton>
      </div>
      <DinA4PreviewModal open={!!preview} onClose={() => setPreview(null)} title={preview?.snapshot.title ?? ""}
        letter={preview ? orderSnapshotToPrintableLetter(preview.snapshot) : null} fileName={`postai-${preview?.id.slice(0, 8)}.pdf`} />
    </div>
  );
}

function Row({ title, subtitle, icon: Icon, children }: { title: string; subtitle: string; icon: LucideIcon; children: React.ReactNode }) {
  return (
    <span className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
      <span className="row-span-2 grid size-9 place-items-center rounded-xl bg-paper text-mute sm:row-span-1"><Icon className="size-4" aria-hidden /></span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold text-ink">{title}</span>
        <span className="mt-1 block truncate text-xs text-mute">{subtitle}</span>
      </span>
      <span>{children}</span>
    </span>
  );
}

function ListTitle({ label, href }: { label: string; href: string }) {
  const { t } = useI18n();
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-1.5 border-b border-line pb-4">
      <h2 className="font-bold tracking-tight text-ink">{label}</h2>
      <Link href={href} className="inline-flex items-center gap-0.5 text-[13px] font-semibold text-accent-deep hover:underline">{t("dash.viewAll")}<ChevronRight className="size-3.5" aria-hidden /></Link>
    </div>
  );
}

function ListSkeleton() {
  return <div className="space-y-3">{[1, 2, 3, 4].map((key) => <Skeleton key={key} className="h-12" />)}</div>;
}

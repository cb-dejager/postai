"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  BellRing,
  CalendarArrowDown,
  CalendarCheck,
  CalendarDays,
  LoaderCircle,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { usePublicSession } from "@/components/layout/marketing-shell";
import { useSignIn } from "@/hooks/use-sign-in";
import { Badge, Button, LinkButton } from "@/components/ui";
import { DayInput } from "@/components/agenda/day-input";
import { ReminderField } from "@/components/agenda/reminder-field";
import { CalendarExport } from "@/components/agenda/calendar-export";
import {
  displayDay,
  reminderDate,
  shiftDay,
  todayInPostZone,
  validDay,
} from "@/lib/agenda/dates";
import type { ReminderDays } from "@/lib/agenda/types";
import type { CalendarEntry } from "@/lib/agenda/ical";

/** Interactive local example only. Never touches the authenticated user's letters or calendar. */
export function AgendaExample() {
  const { t, locale } = useI18n();
  const active = usePublicSession();
  const { pending, signIn, error } = useSignIn("/agenda");
  const [today] = useState(() => todayInPostZone());
  const [date, setDate] = useState(() => shiftDay(today, 10));
  const [lead, setLead] = useState<ReminderDays>(3);
  const [preview, setPreview] = useState<CalendarEntry | null>(null);
  const valid = validDay(date) && date >= today;
  const alertDate = valid && reminderDate(date, lead);
  const title = t("agenda.exampleName");

  function exportExample() {
    if (!valid) return;
    setPreview({
      id: `voorbeeld-${date}-${lead ?? "off"}`,
      title,
      revision: 1,
      updatedAt: new Date().toISOString(),
      dueOn: date,
      remindDays: lead,
    });
  }

  return (
    <section
      id="termijnen"
      className="wrap pb-16 sm:pb-24"
      aria-labelledby="agenda-example-title"
    >
      <div className="relative isolate grid items-center gap-8 overflow-hidden rounded-[1.7rem] border border-[#ded8f7] bg-[linear-gradient(118deg,#f9f8ff_12%,#f1edff_60%,#e6dfff)] p-5 sm:p-9 lg:grid-cols-[1fr_1.06fr] lg:gap-16 lg:p-12">
        <div className="relative min-w-0">
          <span className="eyebrow">{t("agenda.publicKicker")}</span>
          <h2
            id="agenda-example-title"
            className="mt-3.5 text-[clamp(1.85rem,3.15vw,2.75rem)] leading-[1.12] font-bold tracking-[-.045em] text-balance text-ink"
          >
            {t("agenda.publicTitle")}
          </h2>
          <p className="mt-4 max-w-[49ch] text-[15px] leading-[1.7] text-pretty text-[#595466] sm:text-base">
            {t("agenda.publicText")}
          </p>
          <div className="mt-6">
            {active ? (
              <LinkButton href="/agenda">
                {t("agenda.viewAll")}
                <ArrowRight size={16} aria-hidden />
              </LinkButton>
            ) : process.env.NODE_ENV === "production" ? (
              <LinkButton href="/login">
                {t("nav.login")}
                <ArrowRight size={16} aria-hidden />
              </LinkButton>
            ) : (
              <Button
                onClick={() => signIn("demo")}
                disabled={pending !== null}
              >
                {t("agenda.publicAction")}
                {pending ? (
                  <LoaderCircle
                    size={16}
                    aria-hidden
                    className="animate-spin"
                  />
                ) : (
                  <ArrowRight size={16} aria-hidden />
                )}
              </Button>
            )}
            {error && (
              <p role="alert" className="mt-2 text-sm text-rose-800">
                {t(error)}{" "}
                <Link className="font-bold underline" href="/login">
                  {t("nav.login")}
                </Link>
              </p>
            )}
          </div>
        </div>
        <div className="relative min-w-0 rounded-[1.4rem] border border-line bg-white p-5 shadow-[0_20px_55px_-35px_#5b32d677] sm:p-7">
          <span aria-hidden="true" className="pointer-events-none absolute -top-3 right-3 grid size-[58px] rotate-6 place-items-center rounded-2xl bg-[#f2edff] text-accent shadow-sm ring-1 ring-accent/10 sm:-top-5 sm:right-5 sm:size-[76px]">
            <CalendarDays className="size-8 sm:size-10" strokeWidth={1.5} />
          </span>
          <Badge tone="brand">{t("agenda.example")}</Badge>
          <h3 className="mt-2 max-w-[26ch] pr-[68px] text-[17px] font-bold tracking-tight text-ink sm:text-lg">
            {title}
          </h3>
          <div className="mt-5 grid min-w-0 grid-cols-1 gap-3 border-t border-line pt-5 min-[540px]:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]">
            <DayInput
              id="example-date"
              label={t("agenda.exampleDate")}
              value={date}
              min={today}
              onChange={setDate}
            />
            <ReminderField value={lead} onChange={setLead} />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p
              className="inline-flex items-center gap-2 text-[13px] font-semibold text-ink-2"
              aria-live="polite"
            >
              {alertDate ? (
                <BellRing className="size-[17px] text-accent" aria-hidden />
              ) : (
                <CalendarCheck
                  className="size-[17px] text-accent"
                  aria-hidden
                />
              )}
              {!valid
                ? t("err.invalid_input")
                : alertDate
                  ? alertDate <= today
                    ? t("agenda.now")
                    : displayDay(alertDate, locale, "full")
                  : t("agenda.none")}
            </p>
            <Button
              onClick={exportExample}
              variant="outline"
              size="sm"
              disabled={!valid}
              icon={
                <CalendarArrowDown className="size-4 text-accent" aria-hidden />
              }
            >
              {t("agenda.icsOne")}
            </Button>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-mute">
            {t("agenda.exampleTest")}
          </p>
        </div>
      </div>
      {preview && (
        <CalendarExport entries={[preview]} close={() => setPreview(null)} />
      )}
    </section>
  );
}

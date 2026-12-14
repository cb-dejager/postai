"use client";

import { CalendarDays } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Field, Input } from "@/components/ui";
import { displayDay, MAX_DATE, MIN_DATE, validDay } from "@/lib/agenda/dates";

/**
 * A native accessible date input with an unambiguous localized label while at rest.
 * Once focused, the browser provides its own keyboard and mobile date controls.
 */
export function DayInput({ id, label, value, min = MIN_DATE, onChange }: {
  id: string;
  label: string;
  value: string;
  min?: string;
  onChange: (day: string) => void;
}) {
  const { locale, t } = useI18n();
  const valid = validDay(value);
  return (
    <Field label={label} htmlFor={id} className="min-w-0">
      <div className="@container/day relative">
        <Input id={id} type="date" required value={value} lang={locale} min={min} max={MAX_DATE}
          onChange={(event) => onChange(event.target.value)}
          onClick={(event) => {
            // showPicker may not be permitted in a third-party preview. Focus and native editing still work.
            try { event.currentTarget.showPicker?.(); } catch { /* native controls remain available */ }
          }}
          className="peer h-11 min-w-0 max-w-full cursor-pointer" />
        <span aria-hidden className={`pointer-events-none absolute inset-px flex items-center justify-between gap-1 rounded-[.85rem] bg-white px-3.5 text-[13px] font-medium peer-focus:hidden ${valid ? "text-ink" : "text-mute"}`}>
          {valid ? <>
            <span className="whitespace-nowrap @min-[200px]/day:hidden">{displayDay(value, locale, "date")}</span>
            <span className="hidden whitespace-nowrap @min-[200px]/day:inline">{displayDay(value, locale, "long")}</span>
          </> : <span className="truncate">{t("agenda.pickDay")}</span>}
          <CalendarDays aria-hidden className="size-4 shrink-0 text-accent" />
        </span>
      </div>
    </Field>
  );
}

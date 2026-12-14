"use client";

import { useId } from "react";
import { Bell, BellOff } from "lucide-react";
import { Field, Select } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import { reminderChoices, type ReminderDays } from "@/lib/agenda/types";

export function ReminderField({ value, onChange, disabled }: {
  value: ReminderDays;
  onChange: (next: ReminderDays) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const { t } = useI18n();
  const Icon = value === null ? BellOff : Bell;
  return (
    <Field label={t("agenda.reminder")} htmlFor={id} className="min-w-0">
      <div className="relative">
        <Icon aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-accent" />
        <Select id={id} value={value ?? "off"} disabled={disabled} className="h-11 min-w-0 pl-10"
          onChange={(event) => onChange(reminderChoices.find((day) => String(day) === event.target.value) ?? null)}>
          <option value="off">{t("agenda.none")}</option>
          {reminderChoices.map((days) => (
            <option key={days} value={days}>{t(days === 0 ? "agenda.sameDay" : days === 1 ? "agenda.dayBefore" : "agenda.daysBefore", { count: days })}</option>
          ))}
        </Select>
      </div>
    </Field>
  );
}

import type { Locale } from "@/i18n/messages";
import type { Deadline, ReminderDays } from "./types";

export const MIN_DATE = "1900-01-01";
export const MAX_DATE = "2199-12-31";
export const POST_ZONE = "Europe/Amsterdam";
const dayMs = 86_400_000;
const officeDay = new Intl.DateTimeFormat("sv-SE", { timeZone: POST_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

/** Calendar dates are civil dates, not timestamps. NL and DE share the same civil clock. */
export function todayInPostZone(now = new Date()) {
  return officeDay.format(now);
}

export function validDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < MIN_DATE || value > MAX_DATE) return false;
  const day = new Date(value);
  return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === value;
}

export function shiftDay(day: string, number: number) {
  return new Date(Date.parse(day) + number * dayMs).toISOString().slice(0, 10);
}

export function daysUntil(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / dayMs);
}

export function monthStart(day: string) {
  return day.slice(0, 7) + "-01";
}

export function shiftMonth(day: string, months: number) {
  const first = new Date(monthStart(day));
  first.setUTCMonth(first.getUTCMonth() + months);
  return first.toISOString().slice(0, 10);
}

/** Fixed six-week rows, starting Monday, without DST-induced missing or duplicate days. */
export function calendarGrid(day: string) {
  const first = monthStart(day);
  const offset = (new Date(first).getUTCDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => shiftDay(first, i - offset));
}

const formats = {
  date: { day: "numeric", month: "short", year: "numeric" },
  long: { day: "numeric", month: "long", year: "numeric" },
  month: { month: "long", year: "numeric" },
  shortMonth: { month: "short" },
  weekday: { weekday: "short" },
  full: { weekday: "long", day: "numeric", month: "long", year: "numeric" },
} as const;

const formatters = new Map<string, Intl.DateTimeFormat>();
export function displayDay(day: string, locale: Locale, style: keyof typeof formats = "date") {
  const key = `${locale}:${style}`;
  let fmt = formatters.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale === "nl" ? "nl-NL" : "de-DE", { ...formats[style], timeZone: "UTC" });
    formatters.set(key, fmt);
  }
  return fmt.format(new Date(day));
}

export function reminderDate(dueOn: string, lead: ReminderDays) {
  return lead === null ? null : shiftDay(dueOn, -lead);
}

export function isReminderActive(item: Deadline, today: string) {
  const start = reminderDate(item.dueOn, item.remindDays);
  return !item.completedAt && start !== null && start <= today;
}

export function orderByDueDate(a: Deadline, b: Deadline) {
  return a.dueOn.localeCompare(b.dueOn) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
}

/** Absolute alarm time at 09:00 Amsterdam/Berlin, including spring and autumn DST changes. */
export function calendarAlarmUTC(on: string) {
  const atNineUTC = Date.parse(`${on}T09:00:00Z`);
  const localHour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: POST_ZONE }).format(atNineUTC));
  return new Date(atNineUTC - (localHour - 9) * 3_600_000);
}

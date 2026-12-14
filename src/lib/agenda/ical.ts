import { calendarAlarmUTC, reminderDate, shiftDay } from "./dates";
import type { DeadlineFields } from "./types";

export type CalendarEntry = Pick<DeadlineFields, "title" | "dueOn" | "remindDays"> & {
  id: string;
  revision: number;
  updatedAt: string;
};
const encoder = new TextEncoder();

function text(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\r\n?|\n/g, "\\n").replace(/[,;]/g, "\\$&");
}

/** RFC 5545 lines are at most 75 *bytes*, including the continuation space. */
function fold(value: string) {
  let bytes = 0;
  let out = "";
  for (const ch of value) {
    const width = encoder.encode(ch).length;
    if (bytes + width > 75) {
      out += "\r\n ";
      bytes = 1;
    }
    out += ch;
    bytes += width;
  }
  return out;
}

const stamp = (instant: Date) => instant.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

/** Static, private all-day events. Exclude notes, addresses, profile, body and source text by design. */
export function toCalendar(entries: readonly CalendarEntry[], now = new Date()) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CollaBrains//PostAI//EN", "CALSCALE:GREGORIAN"];
  for (const item of entries) {
    const label = text(`PostAI · ${item.title}`);
    lines.push(
      "BEGIN:VEVENT", `UID:${item.id}@postai.app`, `DTSTAMP:${stamp(now)}`,
      `LAST-MODIFIED:${stamp(new Date(item.updatedAt))}`, `SEQUENCE:${item.revision}`,
      `DTSTART;VALUE=DATE:${item.dueOn.replaceAll("-", "")}`,
      `DTEND;VALUE=DATE:${shiftDay(item.dueOn, 1).replaceAll("-", "")}`,
      `SUMMARY:${label}`, "CLASS:PRIVATE", "TRANSP:TRANSPARENT",
    );
    const day = reminderDate(item.dueOn, item.remindDays);
    if (day) {
      const alarm = calendarAlarmUTC(day);
      if (alarm > now) {
        lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `TRIGGER;VALUE=DATE-TIME:${stamp(alarm)}`, `DESCRIPTION:${label}`, "END:VALARM");
      }
    }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function downloadCalendar(entries: readonly CalendarEntry[]) {
  if (!entries.length) return;
  const blob = new Blob([toCalendar(entries)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = entries.length === 1 ? `postai-${entries[0].dueOn}.ics` : "postai-agenda.ics";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

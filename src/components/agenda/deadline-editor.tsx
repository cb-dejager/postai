"use client";

import { useId, useState, type FormEvent } from "react";
import { CalendarCheck, CalendarPlus, FileText, Info, Trash2 } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useCollection } from "@/hooks/use-collection";
import { Button, Field, IconButton, Input, Select, Textarea } from "@/components/ui";
import { Modal } from "@/components/ui/modal";
import { describeError } from "@/lib/api-client";
import { displayDay, validDay, shiftDay, reminderDate } from "@/lib/agenda/dates";
import type { DeadlineHint, LinkedLetter, ReminderDays } from "@/lib/agenda/types";
import { useAgenda, type EditorRequest } from "./agenda-provider";
import { DayInput } from "./day-input";
import { ReminderField } from "./reminder-field";

export function AgendaEditor() {
  const { editor } = useAgenda();
  return editor ? <DeadlineEditor key={editor.item?.id ?? "new"} request={editor} /> : null;
}

function LetterPicker({ value, initial, onChange }: {
  value: string | null;
  initial?: LinkedLetter | null;
  onChange: (item: LinkedLetter | null) => void;
}) {
  const { t } = useI18n();
  const { items, isLoading, status, reload } = useCollection<LinkedLetter>("/api/letters?view=picker");
  const options = initial && !items.some((item) => item.id === initial.id) ? [initial, ...items] : items;
  return (
    <Field htmlFor="deadline-letter" label={`${t("agenda.letter")} (${t("common.optional")})`}>
      <Select id="deadline-letter" value={value ?? ""} disabled={isLoading}
        onChange={(event) => onChange(options.find((item) => item.id === event.target.value) ?? null)}>
        <option value="">{isLoading ? t("common.loading") : t("agenda.withoutLetter")}</option>
        {options.map((item) => <option key={item.id} value={item.id}>{item.title}{item.recipientName && ` · ${item.recipientName}`}</option>)}
      </Select>
      {status === "error" && <button type="button" className="text-sm font-semibold text-accent-deep underline" onClick={reload}>{t("common.retry")}</button>}
    </Field>
  );
}

export function HintSource({ hint }: { hint: DeadlineHint }) {
  const { t } = useI18n();
  const { today } = useAgenda();
  return (
    <div className="rounded-2xl border border-brand-100 bg-brand-50/70 p-3.5 text-[13px] leading-relaxed text-ink-2">
      <p className="font-semibold text-accent-deep">{t(hint.example ? "agenda.fromExample" : "agenda.fromSource")}</p>
      <blockquote className="my-1 text-[15px] font-bold text-ink">“{hint.phrase}”</blockquote>
      <p>{t(hint.exclusive ? "agenda.exclusive" : "agenda.verify")}</p>
      {hint.date < today && <p className="mt-1 font-bold text-[#945711]">{t("agenda.oldHint")}</p>}
    </div>
  );
}

function DeadlineEditor({ request }: { request: EditorRequest }) {
  const { item, fixedLetter, draft, hint } = request;
  const { t, locale } = useI18n();
  const { busy, save, remove, setEditor, today } = useAgenda();
  const [name, setName] = useState(item?.title ?? request.title?.slice(0, 180) ?? "");
  const initialDay = hint ? (hint.date < today || hint.exclusive ? "" : hint.date) : today;
  const [date, setDate] = useState(item?.dueOn ?? request.date ?? initialDay);
  const [days, setDays] = useState<ReminderDays>(item ? item.remindDays : 3);
  const [note, setNote] = useState(item?.note ?? "");
  const [letterId, setLetterId] = useState(item?.letterId ?? fixedLetter?.id ?? null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const formId = useId();
  const saving = busy.has(item?.id ?? "new");
  const reminder = validDay(date) ? reminderDate(date, days) : null;
  const close = () => { if (!saving) setEditor(null); };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (!name.trim() || !validDay(date)) { setError(t("err.invalid_input")); return; }
    setError("");
    try {
      await save({ title: name.trim(), dueOn: date, note: note.trim(), remindDays: days, letterId }, request);
    } catch (err) {
      setError(describeError(err, t));
    }
  }

  async function confirmDelete() {
    if (!item || saving) return;
    try { await remove(item); } catch (err) { setError(describeError(err, t)); }
  }

  if (deleting && item) {
    return (
      <Modal open onClose={close} title={t("agenda.removeTitle")} description={t("agenda.removeText")} size="sm" footer={<>
        <Button variant="outline" disabled={saving} onClick={() => { setDeleting(false); setError(""); }}>{t("common.cancel")}</Button>
        <Button variant="danger" loading={saving} onClick={confirmDelete}>{t("dialog.deleteConfirm")}</Button>
      </>}>
        <p className="break-words rounded-xl bg-paper p-3 text-sm font-semibold">{item.title} · {displayDay(item.dueOn, locale)}</p>
        {error && <p className="mt-2 text-sm text-rose-800" role="alert">{error}</p>}
      </Modal>
    );
  }

  return (
    <Modal open onClose={close} title={t(item ? "agenda.edit" : "agenda.new")} description={t(draft ? "agenda.savesDraft" : "agenda.notOnPaper")}
      footer={<>
        <div className="flex items-center justify-between gap-3 sm:mr-auto">
          {item && <IconButton label={t("common.delete")} tone="danger" disabled={saving} onClick={() => { setError(""); setDeleting(true); }}>
            <Trash2 aria-hidden className="size-[18px]" />
          </IconButton>}
          <Button variant="ghost" disabled={saving} className="max-sm:ml-auto" onClick={close}>{t("common.cancel")}</Button>
        </div>
        <Button type="submit" form={formId} loading={saving} disabled={!name.trim() || !validDay(date)}
          icon={item ? <CalendarCheck className="size-4" aria-hidden /> : <CalendarPlus className="size-4" aria-hidden />}>
          {t(item ? "common.save" : draft ? "agenda.createBoth" : "agenda.create")}
        </Button>
      </>}>
      <form id={formId} onSubmit={submit}>
        <fieldset className="min-w-0 space-y-4" disabled={saving}>
          {hint && <HintSource hint={hint} />}
          <Field htmlFor="deadline-title" label={t("agenda.name")}>
            <Input id="deadline-title" autoComplete="off" placeholder={t("agenda.namePlaceholder")} required maxLength={180} value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
            <DayInput id="deadline-day" label={t("agenda.date")} value={date} onChange={setDate} />
            <ReminderField value={days} onChange={setDays} />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {([ [0, "agenda.today"], [1, "agenda.tomorrow"], [7, "agenda.nextWeek"] ] as const).map(([n, label]) => {
              const next = shiftDay(today, n);
              return <button type="button" key={n} onClick={() => setDate(next)} aria-pressed={date === next}
                className="rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-semibold text-ink-2 transition hover:border-brand-300 aria-pressed:border-brand-200 aria-pressed:bg-brand-50 aria-pressed:text-accent-deep">{t(label)}</button>;
            })}
          </div>
          {validDay(date) && date < today ? <p role="status" className="rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">{t("agenda.past")}</p> : reminder && !item?.completedAt ? (
            <p className="flex items-center gap-2 text-xs font-medium text-mute"><Info className="size-3.5 shrink-0" aria-hidden />
              {reminder <= today ? t("agenda.now") : t("agenda.from", { date: displayDay(reminder, locale, "long") })}
            </p>
          ) : null}
          {fixedLetter || draft ? (
            <div className="flex items-center gap-2 rounded-xl bg-paper px-3 py-2.5 text-xs text-ink-2">
              <FileText className="size-4 shrink-0 text-accent" aria-hidden /><span className="truncate">{fixedLetter?.title ?? draft?.title}</span>
            </div>
          ) : <LetterPicker value={letterId} initial={item?.letter} onChange={(letter) => {
            setLetterId(letter?.id ?? null);
            if (letter && !name.trim()) setName(letter.title.slice(0, 180));
          }} />}
          <Field label={`${t("agenda.note")} (${t("common.optional")})`} htmlFor="deadline-note">
            <Textarea id="deadline-note" rows={2} value={note} maxLength={800} placeholder={t("agenda.notePlaceholder")} onChange={(event) => setNote(event.target.value)} />
          </Field>
          {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-sm text-rose-800">{error}</p>}
        </fieldset>
      </form>
    </Modal>
  );
}

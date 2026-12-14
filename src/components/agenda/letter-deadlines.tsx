"use client";

import Link from "next/link";
import { CalendarDays, CalendarPlus, ChevronRight, Pencil, RefreshCw } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import type { DeadlineHint, LinkedLetter } from "@/lib/agenda/types";
import { displayDay } from "@/lib/agenda/dates";
import type { NewLetter } from "@/lib/validation";
import { Button, Card, IconButton, Skeleton } from "@/components/ui";
import { useAgenda } from "./agenda-provider";
import { HintSource } from "./deadline-editor";
import { CompletionButton, DeadlineBadge } from "./deadline-row";

interface LetterDeadlinesProps {
  letter?: LinkedLetter;
  draft?: NewLetter;
  hint?: DeadlineHint | null;
  analyzed?: boolean;
  disabled?: boolean;
  onDraftSaved?: (id: string) => void;
}

/** A suggestion is not a reminder. Nothing enters the agenda until the user confirms the modal. */
export function LetterDeadlines({ letter, draft, hint, analyzed, disabled, onDraftSaved }: LetterDeadlinesProps) {
  const { t, locale } = useI18n();
  const { items, setEditor, status, busy, refresh } = useAgenda();
  const linked = letter ? items.filter((item) => item.letterId === letter.id) : [];
  const suggested = !linked.length && hint;

  function schedule() {
    const recipient = letter?.recipientName || draft?.recipientName;
    setEditor({
      fixedLetter: letter,
      draft: letter ? undefined : draft,
      title: recipient ? t("agenda.forRecipient", { name: recipient }) : letter?.title ?? draft?.title,
      hint: suggested || null,
      onSaved: (created) => {
        if (!letter && created.letterId) onDraftSaved?.(created.letterId);
      },
    });
  }

  if (status === "loading") return <Skeleton className="h-16 w-full rounded-2xl" />;
  if (status === "error") return <Button variant="outline" onClick={refresh} icon={<RefreshCw size={15} aria-hidden />}>{t("nav.agenda")} · {t("common.retry")}</Button>;

  return (
    <Card className="min-w-0 space-y-3 p-5" role="group" aria-label={t("nav.agenda")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-2 text-sm font-bold text-ink">
          <CalendarDays className="size-[18px] text-accent" aria-hidden />{t(linked.length ? "agenda.savedLink" : "nav.agenda")}
        </h2>
        {linked.length > 0 && <Link href="/agenda" className="inline-flex items-center text-xs font-bold text-accent-deep hover:underline">{t("agenda.viewAll")}<ChevronRight className="ml-1 size-3.5" aria-hidden /></Link>}
      </div>
      {linked.length ? (
        <ul className="divide-y divide-line border-y border-line">
          {linked.map((item) => (
            <li key={item.id} className="flex items-center gap-1 py-2.5">
              <div className="min-w-0 flex-1 space-y-1 text-[13px]">
                <p className="font-semibold break-words text-ink">{item.title}</p>
                <time className="block text-xs text-mute" dateTime={item.dueOn}>{displayDay(item.dueOn, locale, "long")}</time>
                <DeadlineBadge item={item} />
              </div>
              <IconButton label={t("agenda.editItem", { title: item.title })} disabled={busy.has(item.id) || disabled} onClick={() => setEditor({ item, fixedLetter: letter })}><Pencil size={15} aria-hidden /></IconButton>
              <CompletionButton item={item} />
            </li>
          ))}
        </ul>
      ) : suggested ? <HintSource hint={suggested} /> : (
        <p className="text-[13px] leading-relaxed text-mute">{t(analyzed ? "agenda.missing" : "agenda.noHint")}</p>
      )}
      <Button variant={suggested ? "primary" : "outline"} size="sm" onClick={schedule} disabled={disabled} icon={<CalendarPlus className="size-4" aria-hidden />}>
        {t(suggested ? "agenda.schedule" : "agenda.add")}
      </Button>
    </Card>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { BookOpenText, Copy, FilePlus2, FileText, Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useToast } from "@/components/ui/toast";
import { Badge, Button, Card, EmptyState, IconButton, Input, LinkButton, PageHeader, Select, Skeleton } from "@/components/ui";
import { Modal } from "@/components/ui/modal";
import { useAgenda } from "@/components/agenda/agenda-provider";
import { displayDay } from "@/lib/agenda/dates";
import { CalendarDays } from "lucide-react";
import { LetterStatusBadge } from "@/components/status-badges";
import { useCollection } from "@/hooks/use-collection";
import { api, describeError } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import type { LetterDto, LetterStatus } from "@/lib/types";

export function LettersList() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const agenda = useAgenda();
  const nextDeadlines = useMemo(() => {
    const next = new Map<string, string>();
    for (const item of agenda.items) {
      if (!item.completedAt && item.letterId && !next.has(item.letterId)) next.set(item.letterId, item.dueOn);
    }
    return next;
  }, [agenda.items]);
  const { items, setItems, status, reload, isLoading } = useCollection<LetterDto>("/api/letters");

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | LetterStatus>("all");
  const [pendingDelete, setPendingDelete] = useState<LetterDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [creatingBlank, setCreatingBlank] = useState(false);

  async function createBlank() {
    setCreatingBlank(true);
    try {
      const created = await api<LetterDto>("/api/letters", {
        method: "POST",
        json: {
          title: t("letters.blankTitle"),
          body: t("letters.blankBody"),
          sourceKind: "none",
          status: "draft",
        },
      });
      router.push(`/brieven/${created.id}`);
    } catch (error) {
      toast.error(describeError(error, t));
      setCreatingBlank(false);
    }
  }

  async function duplicate(source: LetterDto) {
    if (source.senderMissing) { toast.error(t("err.sender_missing")); return; }
    const tempId = `tmp-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const copyTitle = `${source.title || t("letters.untitled")} ${t("letters.copySuffix")}`.slice(0, 200);
    setItems((current) => [
      { ...source, id: tempId, title: copyTitle, status: "draft", createdAt: now, updatedAt: now },
      ...current,
    ]);
    try {
      const created = await api<LetterDto>("/api/letters", {
        method: "POST",
        json: {
          title: copyTitle,
          sourceKind: "none",
          extraInstruction: source.extraInstruction,
          senderProfileId: source.senderProfileId,
          recipientName: source.recipientName,
          recipientLine1: source.recipientLine1,
          recipientLine2: source.recipientLine2,
          reference: source.reference,
          subject: source.subject,
          body: source.body,
          summary: source.summary,
          status: "draft",
        },
      });
      setItems((current) => current.map((item) => (item.id === tempId ? created : item)));
      toast.success(t("letters.duplicated"));
    } catch (error) {
      setItems((current) => current.filter((item) => item.id !== tempId));
      toast.error(describeError(error, t));
    }
  }

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((letter) => {
      if (filter !== "all" && letter.status !== filter) return false;
      if (!needle) return true;
      return [letter.title, letter.subject, letter.recipientName].some((value) => value.toLowerCase().includes(needle));
    });
  }, [items, query, filter]);

  async function confirmDelete() {
    const target = pendingDelete;
    if (!target) return;
    const previous = items;
    setDeleting(true);
    // Optimistic: remove immediately, restore if the server refuses.
    setItems((current) => current.filter((letter) => letter.id !== target.id));
    setPendingDelete(null);
    try {
      await api(`/api/letters/${target.id}`, { method: "DELETE" });
      void agenda.refresh();
      toast.success(t("letters.deleted"));
    } catch (error) {
      setItems(previous);
      toast.error(describeError(error, t));
    } finally {
      setDeleting(false);
    }
  }

  const filterOptions: Array<{ value: "all" | LetterStatus; label: string }> = [
    { value: "all", label: t("letters.filterAll") },
    { value: "draft", label: t("letters.statusDraft") },
    { value: "ready", label: t("letters.statusReady") },
    { value: "ordered", label: t("letters.statusOrdered") },
    { value: "sent", label: t("letters.statusSent") },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("letters.title")}
        description={t("letters.subtitle")}
        actions={
          <>
            <LinkButton href="/sjablonen" variant="outline" icon={<BookOpenText className="h-4 w-4" aria-hidden="true" />}>
              {t("letters.fromTemplate")}
            </LinkButton>
            <Button variant="outline" loading={creatingBlank} onClick={createBlank} icon={<FilePlus2 className="h-4 w-4" aria-hidden="true" />}>
              {t("letters.newBlank")}
            </Button>
            <LinkButton href="/generator?mode=letter" icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
              {t("nav.generator")}
            </LinkButton>
          </>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <Input
              className="pl-10"
              placeholder={t("letters.searchPlaceholder")}
              aria-label={t("common.search")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <Select
            className="sm:w-56"
            aria-label={t("common.status")}
            value={filter}
            onChange={(event) => setFilter(event.target.value as "all" | LetterStatus)}
          >
            {filterOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>

        {status === "error" ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-600">{t("err.generic")}</p>
            <Button variant="outline" className="mt-4" onClick={() => void reload()} icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}>
              {t("common.retry")}
            </Button>
          </div>
        ) : isLoading ? (
          <div className="space-y-4 p-5">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4">
                <Skeleton className="h-10 w-10 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-1/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
                <Skeleton className="h-6 w-24 rounded-full" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={FileText}
              title={t("letters.empty")}
              description={t("letters.emptyText")}
              action={<LinkButton href="/generator?mode=letter" icon={<Plus className="h-4 w-4" aria-hidden="true" />}>{t("nav.generator")}</LinkButton>}
            />
          </div>
        ) : filtered.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">{t("common.noResults")}</p>
        ) : (
          <div className="@container">
            <table aria-label={t("letters.title")} className="block w-full table-fixed text-left text-sm @min-[800px]:table">
              <thead className="hidden bg-paper text-[11px] font-bold tracking-[.09em] text-mute uppercase @min-[800px]:table-header-group">
                <tr>
                  <th scope="col" className="px-4 py-3">{t("letters.colLetter")}</th>
                  <th scope="col" className="w-[23%] px-4 py-3">{t("letters.colRecipient")}</th>
                  <th scope="col" className="w-[18%] px-4 py-3">{t("letters.colStatus")}</th>
                  <th scope="col" className="w-[16%] px-4 py-3">{t("letters.colUpdated")}</th>
                  <th scope="col" className="w-[148px] px-4 py-3 text-right">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="block divide-y divide-line bg-white @min-[800px]:table-row-group">
                {filtered.map((letter) => (
                  <tr key={letter.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 p-4 transition hover:bg-paper/70 @min-[800px]:table-row @min-[800px]:[&>td]:p-4">
                    <td className="min-w-0 basis-full">
                      <Link href={`/brieven/${letter.id}`} className="block truncate font-bold text-ink hover:text-accent-deep" title={letter.title}>
                        {letter.title || t("letters.untitled")}
                      </Link>
                      <p className="mt-0.5 truncate text-xs text-mute">{letter.subject || t("common.none")}</p>
                    </td>
                    <td className="min-w-0 basis-full text-[13px] text-ink-2">
                      <p className="truncate" title={letter.recipientName}><span className="@min-[800px]:hidden">{t("orders.to")}: </span>{letter.recipientName || t("common.none")}</p>
                    </td>
                    <td>
                      <LetterStatusBadge status={letter.status} />
                      {letter.kind === "form" ? (
                        <Badge tone="brand" className="mt-1.5">{t("form.badge")}</Badge>
                      ) : null}
                      {nextDeadlines.has(letter.id) && <Link href={`/brieven/${letter.id}`} className="mt-1.5 flex items-center gap-1 text-[11px] font-bold text-accent-deep hover:underline" title={t("nav.agenda")}>
                        <CalendarDays className="size-3" aria-hidden />{displayDay(nextDeadlines.get(letter.id)!, locale)}
                      </Link>}
                    </td>
                    <td className="text-xs text-mute">{formatDate(letter.updatedAt, locale)}</td>
                    <td className="ml-auto">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/brieven/${letter.id}`}
                          aria-label={t("common.edit")}
                          title={t("common.edit")}
                          className="grid h-9 w-9 place-items-center rounded-full text-mute transition hover:bg-canvas hover:text-ink"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </Link>
                        <IconButton
                          label={t("common.copy")}
                          disabled={letter.id.startsWith("tmp-")}
                          onClick={() => duplicate(letter)}
                        >
                          <Copy className="h-4 w-4" aria-hidden="true" />
                        </IconButton>
                        <IconButton
                          label={t("common.delete")}
                          tone="danger"
                          disabled={letter.id.startsWith("tmp-")}
                          onClick={() => setPendingDelete(letter)}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        title={t("letters.deleteTitle")}
        description={[t("letters.deleteText"), agenda.items.some((item) => item.letterId === pendingDelete?.id) && t("agenda.linkDetached")].filter(Boolean).join(" ")}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setPendingDelete(null)}>
              {t("dialog.cancelAction")}
            </Button>
            <Button variant="danger" loading={deleting} onClick={confirmDelete}>
              {t("dialog.deleteConfirm")}
            </Button>
          </>
        }
      />
    </div>
  );
}

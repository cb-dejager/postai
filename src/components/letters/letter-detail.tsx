"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Copy, Download, FileText, Mail, Printer, Send, Trash2, CheckCircle2, Save, Paperclip } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useToast } from "@/components/ui/toast";
import { Modal } from "@/components/ui/modal";
import { Button, Card, EmptyState, Field, IconButton, Input, Kicker, LinkButton, Skeleton } from "@/components/ui";
import { LetterStatusBadge } from "@/components/status-badges";
import { DinA4Preview } from "@/components/letters/din-a4-preview";
import { FormA4Preview } from "@/components/forms/form-a4-preview";
import { FormFieldsEditor, type EditableFormField } from "@/components/forms/form-fields-editor";
import { EmailModal } from "@/components/forms/email-modal";
import { LetterDeadlines } from "@/components/agenda/letter-deadlines";
import { useAgenda } from "@/components/agenda/agenda-provider";
import { LetterFields } from "@/components/letters/letter-fields";
import { SenderSelect } from "@/components/profiles/sender-select";
import { useLetterLink } from "@/hooks/use-letter-link";
import { storedSenderKey, useSenderProfiles } from "@/hooks/use-sender-profiles";
import { ApiError, api, describeError } from "@/lib/api-client";
import { formatDateTime, formatLetterDate, slugify } from "@/lib/format";
import { unfilledPlaceholders } from "@/lib/letters/preflight";
import { createLetterPdf, downloadLetterPdf } from "@/lib/pdf/din5008-pdf";
import { downloadFormPdf, formPdfBase64, renderFormBody } from "@/lib/pdf/form-pdf";
import type { FormFieldDto, LetterContent, LetterDto } from "@/lib/types";

function pickContent(letter: LetterDto): LetterContent {
  return {
    recipientName: letter.recipientName,
    recipientLine1: letter.recipientLine1,
    recipientLine2: letter.recipientLine2,
    reference: letter.reference,
    subject: letter.subject,
    body: letter.body,
    summary: letter.summary,
  };
}

export function LetterDetail({ id, initialProfileId }: { id: string; initialProfileId?: string }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const agenda = useAgenda();
  const [letter, setLetter] = useState<LetterDto | null>(null);
  const senders = useSenderProfiles(storedSenderKey(letter, initialProfileId), id);
  const letterLink = useLetterLink(senders.selectedKey);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "notfound" | "error">("loading");
  const [draft, setDraft] = useState<LetterContent | null>(null);
  const [fields, setFields] = useState<EditableFormField[]>([]);
  const [recipientEmail, setRecipientEmail] = useState("");
  const [emailOpen, setEmailOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [showWindow, setShowWindow] = useState(true);
  const [showFoldMarks, setShowFoldMarks] = useState(true);
  const [busy, setBusy] = useState<null | "save" | "ready" | "order" | "pdf" | "copy" | "delete">(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const load = useCallback(async () => {
    setLoadState("loading");
    try {
      const data = await api<LetterDto>(`/api/letters/${id}`);
      setLetter(data);
      setDraft(pickContent(data));
      setTitle(data.title);
      setFields(data.formFields ?? []);
      setRecipientEmail(data.recipientEmail ?? "");
      setLoadState("ready");
    } catch (error) {
      setLoadState(error instanceof ApiError && error.code === "not_found" ? "notfound" : "error");
    }
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    api<LetterDto>(`/api/letters/${id}`)
      .then((data) => {
        if (cancelled) return;
        setLetter(data);
        setDraft(pickContent(data));
        setTitle(data.title);
        setFields(data.formFields ?? []);
        setRecipientEmail(data.recipientEmail ?? "");
        setLoadState("ready");
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadState(error instanceof ApiError && error.code === "not_found" ? "notfound" : "error");
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const dirty =
    letter !== null &&
    draft !== null &&
    ((senders.ready && (letter.senderMissing || letter.senderProfileId !== senders.profileId)) || title !== letter.title || JSON.stringify(draft) !== JSON.stringify(pickContent(letter)) || (letter.kind === "form" && (recipientEmail !== (letter.recipientEmail ?? "") || JSON.stringify(fields) !== JSON.stringify(letter.formFields ?? []))));
  const unresolvedPlaceholders = draft
    ? unfilledPlaceholders([
        title, draft.subject, draft.recipientName, draft.recipientLine1, draft.recipientLine2, draft.reference, draft.body,
        senders.sender.name, senders.sender.street, senders.sender.postalCode, senders.sender.city, senders.sender.email, senders.sender.phone,
      ])
    : [];

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  /** Optimistic save: the local letter is updated immediately and rolled back on failure. */
  async function persist(extra: { status?: "draft" | "ready" } = {}): Promise<boolean> {
    if (!letter || !draft || !senders.ready) return false;
    const cleaned = fields.filter((f) => f.label.trim()).map((f) => ({ id: f.id, label: f.label.trim(), value: f.value.trim() }));
    const patch = letter.kind === "form"
      ? { ...draft, senderProfileId: senders.profileId, title: title.trim() || letter.title, formFields: cleaned, recipientEmail: recipientEmail.trim(), body: renderFormBody(title.trim() || letter.title, cleaned), ...extra }
      : { ...draft, senderProfileId: senders.profileId, title: title.trim() || letter.title, ...extra };
    const previous = letter;
    setLetter({ ...letter, ...patch, senderMissing: false, updatedAt: new Date().toISOString() });
    try {
      const updated = await api<LetterDto>(`/api/letters/${id}`, { method: "PATCH", json: patch });
      setLetter(updated);
      setTitle(updated.title);
      void agenda.refresh();
      return true;
    } catch (error) {
      setLetter(previous);
      toast.error(describeError(error, t));
      return false;
    }
  }

  async function onSave(event?: FormEvent) {
    event?.preventDefault();
    setBusy("save");
    const ok = await persist();
    setBusy(null);
    if (ok) toast.success(t("letters.saved"));
  }

  async function markReady() {
    if (unresolvedPlaceholders.length > 0) {
      toast.error(t("err.unfinished_template"));
      return;
    }
    setBusy("ready");
    const ok = await persist({ status: "ready" });
    setBusy(null);
    if (ok) toast.success(t("letters.markedReady"));
  }

  async function goToCheckout() {
    if (unresolvedPlaceholders.length > 0) {
      toast.error(t("err.unfinished_template"));
      return;
    }
    if (!draft?.body.trim()) {
      toast.error(t("err.letter_empty"));
      return;
    }
    setBusy("order");
    if (dirty) {
      const ok = await persist({ status: "ready" });
      if (!ok) {
        setBusy(null);
        return;
      }
    }
    router.push(letterLink("/checkout", id));
  }

  async function openEmail() {
    if (unresolvedPlaceholders.length > 0) {
      toast.error(t("err.unfinished_template"));
      return;
    }
    if (!senders.ready || busy !== null) return;
    if (dirty) {
      setBusy("save");
      const saved = await persist();
      setBusy(null);
      if (!saved) return;
    }
    setEmailOpen(true);
  }

  async function duplicate() {
    if (!draft || !letter) return;
    setBusy("copy");
    try {
      const created = await api<LetterDto>("/api/letters", {
        method: "POST",
        json: {
          ...draft,
          senderProfileId: senders.profileId,
          title: `${(title || letter.title).trim()} ${t("letters.copySuffix")}`.slice(0, 200),
          sourceKind: "none",
          extraInstruction: letter.extraInstruction,
          status: "draft",
        },
      });
      toast.success(t("letters.duplicated"));
      router.push(letterLink(`/brieven/${created.id}`));
    } catch (error) {
      toast.error(describeError(error, t));
      setBusy(null);
    }
  }

  const formPrintable = letter && draft ? {
    sender: senders.sender,
    formTitle: title || letter.title,
    reference: draft.reference,
    fields: fields.filter((f) => f.label.trim()).map((f) => ({
      id: f.id,
      label: f.label.trim(),
      value: f.value.trim(),
      x: (f as FormFieldDto).x,
      y: (f as FormFieldDto).y,
      width: (f as FormFieldDto).width,
      fontSize: (f as FormFieldDto).fontSize,
    })),
    date: formatLetterDate(),
    recipient: { name: draft.recipientName, line1: draft.recipientLine1, line2: draft.recipientLine2 },
    backgroundImage: letter.formImageBase64 ?? null,
    overlayMode: Boolean(letter.formImageBase64 && fields.some((f) => (f as FormFieldDto).x !== undefined)),
  } : null;

  async function emailPdf(): Promise<{ base64: string; filename: string }> {
    if (!draft) throw new Error("no draft");
    if (letter?.kind === "form" && formPrintable) return formPdfBase64(formPrintable);
    const doc = await createLetterPdf({ sender: senders.sender, content: draft, date: formatLetterDate() }, showFoldMarks);
    const uri = doc.output("datauristring") as string;
    return { base64: uri.split(",")[1] ?? "", filename: `brief-${slugify(title || draft.subject || "brief")}.pdf` };
  }

  async function downloadPdf() {
    if (!draft || !letter) return;
    setBusy("pdf");
    try {
      if (letter.kind === "form" && formPrintable) {
        await downloadFormPdf(formPrintable, `formulier-${slugify(title || "formulier")}.pdf`);
      } else {
        await downloadLetterPdf(
          { sender: senders.sender, content: draft, date: formatLetterDate() },
          `brief-${slugify(title || draft.subject || "brief")}.pdf`,
          showFoldMarks,
        );
      }
      toast.success(t("gen.pdfReady"));
    } catch {
      toast.error(t("admin.printFailed"));
    } finally {
      setBusy(null);
    }
  }

  async function confirmDelete() {
    setBusy("delete");
    try {
      await api(`/api/letters/${id}`, { method: "DELETE" });
      toast.success(t("letters.deleted"));
      router.replace("/brieven");
      router.refresh();
    } catch (error) {
      toast.error(describeError(error, t));
      setBusy(null);
      setDeleteOpen(false);
    }
  }

  if (loadState === "loading") {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton className="h-8 w-72" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <Skeleton className="h-[32rem] rounded-2xl lg:col-span-2" />
          <Skeleton className="h-[32rem] rounded-2xl lg:col-span-3" />
        </div>
      </div>
    );
  }

  if (loadState === "notfound" || loadState === "error" || !letter || !draft) {
    return (
      <div className="space-y-6">
        <BackLink label={t("letters.backToList")} />
        <EmptyState
          icon={FileText}
          title={loadState === "error" ? t("err.generic") : t("letters.notFound")}
          description={loadState === "error" ? undefined : t("err.not_found")}
          action={
            loadState === "error" ? (
              <Button variant="outline" onClick={() => void load()}>
                {t("common.retry")}
              </Button>
            ) : (
              <LinkButton href="/brieven" variant="outline">
                {t("letters.backToList")}
              </LinkButton>
            )
          }
        />
      </div>
    );
  }

  const sourceLabel =
    letter.sourceKind === "none" ? t("letters.noSource") : letter.sourceFileName ?? t("letters.sourceLabel");
  const ordered = letter.status === "sent" || letter.status === "ordered";
  const letterForPreview = { sender: senders.sender, content: draft, date: formatLetterDate() };

  return (
    <div className="space-y-6">
      <BackLink label={t("letters.backToList")} />
      {unresolvedPlaceholders.length > 0 ? (
        <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950">
          {t("err.unfinished_template")}
        </p>
      ) : null}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <LetterStatusBadge status={letter.status} />
            {dirty ? (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
                {t("letters.unsaved")}
              </span>
            ) : null}
          </div>
          <h1 className="truncate text-2xl font-semibold tracking-[-0.03em] text-ink sm:text-[2rem]">
            {letter.title || t("letters.untitled")}
          </h1>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
              {sourceLabel}
            </span>
            <span>
              {t("letters.lastEdited")}: {formatDateTime(letter.updatedAt, locale)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            loading={busy === "ready"}
            disabled={!senders.ready || unresolvedPlaceholders.length > 0 || busy !== null || letter.status === "ready" || ordered}
            onClick={markReady}
            icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
          >
            {t("letters.markReady")}
          </Button>
          <Button
            variant="primary"
            loading={busy === "save"}
            disabled={!senders.ready || !dirty || busy !== null}
            onClick={() => onSave()}
            icon={<Save className="h-4 w-4" aria-hidden="true" />}
          >
            {t("common.save")}
          </Button>
          <IconButton label={t("common.copy")} onClick={duplicate} disabled={busy !== null || !senders.ready}>
            <Copy className="h-4 w-4" aria-hidden="true" />
          </IconButton>
          <IconButton label={t("common.delete")} tone="danger" onClick={() => setDeleteOpen(true)} disabled={busy !== null}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <form onSubmit={onSave} className="min-w-0 space-y-6 lg:col-span-2">
          <LetterDeadlines letter={letter} hint={letter.deadlineHint} disabled={busy !== null} />
          <Card className="space-y-5 p-5 sm:p-6">
            <Field label={t("gen.senderSelect")} htmlFor="detail-sender">
              <SenderSelect
                id="detail-sender"
                options={senders.options}
                value={senders.selectedKey}
                onChange={(key) => { senders.setSelectedKey(key); toast.info(t("sender.review")); }}
                disabled={busy !== null}
              />
            </Field>
            <Field label={t("field.title")} htmlFor="title">
              <Input id="title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} disabled={busy !== null} />
            </Field>
            {letter.kind === "form" ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t("field.recipientName")} htmlFor="detail-form-rcp-name">
                    <Input id="detail-form-rcp-name" value={draft.recipientName} onChange={(e) => setDraft({ ...draft, recipientName: e.target.value })} maxLength={200} disabled={busy !== null} />
                  </Field>
                  <Field label={t("mail.to")} htmlFor="detail-form-rcp-email">
                    <Input id="detail-form-rcp-email" type="email" value={recipientEmail} onChange={(e) => setRecipientEmail(e.target.value)} maxLength={255} disabled={busy !== null} />
                  </Field>
                  <Field label={t("field.recipientLine1")} htmlFor="detail-form-rcp-l1">
                    <Input id="detail-form-rcp-l1" value={draft.recipientLine1} onChange={(e) => setDraft({ ...draft, recipientLine1: e.target.value })} maxLength={200} disabled={busy !== null} />
                  </Field>
                  <Field label={t("field.recipientLine2")} htmlFor="detail-form-rcp-l2">
                    <Input id="detail-form-rcp-l2" value={draft.recipientLine2} onChange={(e) => setDraft({ ...draft, recipientLine2: e.target.value })} maxLength={200} disabled={busy !== null} />
                  </Field>
                </div>
                <FormFieldsEditor fields={fields} onChange={setFields} disabled={busy !== null} />
              </>
            ) : (
              <LetterFields value={draft} onChange={setDraft} disabled={busy !== null} />
            )}
          </Card>

          {letter.summary ? (
            <Card className="p-5 sm:p-6">
              <Kicker>{t("letters.summaryLabel")}</Kicker>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">{letter.summary}</p>
            </Card>
          ) : null}

          {letter.extraInstruction ? (
            <Card className="p-5 sm:p-6">
              <Kicker>{t("letters.instructionLabel")}</Kicker>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">“{letter.extraInstruction}”</p>
            </Card>
          ) : null}
        </form>

        <div className="min-w-0 space-y-5 lg:col-span-3">
          <Card className="flex flex-wrap items-center gap-3 p-4">
            {ordered ? <LinkButton href="/bestellingen" variant="secondary" icon={<Send className="size-4" aria-hidden />}>{t("nav.orders")}</LinkButton> : <Button
              variant="accent"
              loading={busy === "order"}
              disabled={busy !== null || !senders.ready || unresolvedPlaceholders.length > 0}
              onClick={goToCheckout}
              icon={<Send className="h-4 w-4" aria-hidden="true" />}
            >
              {t("letters.order")}
            </Button>}
            <Button
              variant="primary"
              loading={busy === "pdf"}
              disabled={!senders.ready || (busy !== null && busy !== "pdf")}
              onClick={downloadPdf}
              icon={<Download className="h-4 w-4" aria-hidden="true" />}
            >
              {t("common.downloadPdf")}
            </Button>
            <Button
              variant="secondary"
              disabled={!senders.ready || busy !== null || unresolvedPlaceholders.length > 0}
              onClick={() => void openEmail()}
              icon={<Mail className="h-4 w-4" aria-hidden="true" />}
            >
              {t("form.emailButton")}
            </Button>
            <Button variant="outline" disabled={!senders.ready} onClick={() => window.print()} icon={<Printer className="h-4 w-4" aria-hidden="true" />}>
              {t("common.print")}
            </Button>
            <div className="ml-auto flex items-center gap-3 text-xs font-medium text-slate-600">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showWindow}
                  onChange={(event) => setShowWindow(event.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                {t("gen.toggleWindow")}
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showFoldMarks}
                  onChange={(event) => setShowFoldMarks(event.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                {t("gen.toggleFolds")}
              </label>
            </div>
          </Card>

          <div className="lg:sticky lg:top-6">
            {senders.loading ? <Skeleton className="aspect-[210/297] rounded-2xl" /> : senders.missing ? (
              <EmptyState icon={FileText} title={t("sender.pick")} description={t("err.sender_missing")} />
            ) : letter.kind === "form" && formPrintable ? (
              <FormA4Preview form={formPrintable} />
            ) : (
              <DinA4Preview letter={letterForPreview} showWindow={showWindow} showFoldMarks={showFoldMarks} />
            )}
          </div>
        </div>
      </div>

      {emailOpen && (letter.kind === "form" ? formPrintable !== null : draft !== null) && (
        <EmailModal
          open
          onClose={() => setEmailOpen(false)}
          defaultTo={recipientEmail || senders.sender.email}
          defaultSubject={title || letter.title}
          defaultText={t(letter.kind === "form" ? "form.emailDefaultText" : "mail.letterBody", { title: title || letter.title })}
          letterId={id}
          getPdf={emailPdf}
        />
      )}

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={t("letters.deleteTitle")}
        description={[t("letters.deleteText"), agenda.items.some((item) => item.letterId === id) && t("agenda.linkDetached")].filter(Boolean).join(" ")}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              {t("dialog.cancelAction")}
            </Button>
            <Button variant="danger" loading={busy === "delete"} onClick={confirmDelete}>
              {t("dialog.deleteConfirm")}
            </Button>
          </>
        }
      />
    </div>
  );
}

function BackLink({ label }: { label: string }) {
  return (
    <Link href="/brieven" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      {label}
    </Link>
  );
}

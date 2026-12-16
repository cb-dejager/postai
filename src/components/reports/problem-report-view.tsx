"use client";

import { useEffect, useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { Download, Flag, Paperclip, Send } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useToast } from "@/components/ui/toast";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Textarea,
} from "@/components/ui";
import { api, describeError } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import {
  MAX_REPORT_ATTACHMENT_BYTES,
  REPORT_ATTACHMENT_TYPES,
} from "@/lib/reports";
import type { ProblemReportDto } from "@/lib/types";
import {
  REPORT_CATEGORY_LABELS as CATEGORY_LABELS,
  REPORT_PRIORITY_LABELS as PRIORITY_LABELS,
  REPORT_STATUS_LABELS as STATUS_LABELS,
  REPORT_STATUS_TONES as STATUS_TONES,
} from "@/components/reports/labels";

const ATTACHMENT_ACCEPT = REPORT_ATTACHMENT_TYPES.join(",");

export function ProblemReportView() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const pathname = usePathname();

  const [items, setItems] = useState<ProblemReportDto[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState<ProblemReportDto["category"]>("bug");
  const [priority, setPriority] = useState<ProblemReportDto["priority"]>("normal");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    api<{ items: ProblemReportDto[] }>("/api/reports", { signal: controller.signal })
      .then((result) => setItems(result.items))
      .catch(() => {
        if (!controller.signal.aborted) setItems([]);
      });
    return () => controller.abort();
  }, []);

  function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0] ?? null;
    setFormError(null);
    if (!picked) {
      setFile(null);
      return;
    }
    if (picked.size > MAX_REPORT_ATTACHMENT_BYTES) {
      setFormError(t("err.attachment_too_large"));
      event.target.value = "";
      return;
    }
    if (!(REPORT_ATTACHMENT_TYPES as readonly string[]).includes(picked.type)) {
      setFormError(t("err.attachment_unsupported"));
      event.target.value = "";
      return;
    }
    setFile(picked);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setFormError(null);
    setLoading(true);
    try {
      const body = new FormData();
      body.set("subject", subject);
      body.set("category", category);
      body.set("priority", priority);
      body.set("description", description);
      body.set("route", pathname ?? "/");
      body.set(
        "context",
        JSON.stringify({
          viewport: { w: window.innerWidth, h: window.innerHeight },
          locale,
          userAgent: navigator.userAgent.slice(0, 200),
        }),
      );
      if (file) body.set("attachment", file);
      const created = await api<ProblemReportDto>("/api/reports", {
        method: "POST",
        body,
      });
      setItems((current) => [created, ...(current ?? [])]);
      setSubject("");
      setDescription("");
      setFile(null);
      const input = document.getElementById("report-attachment") as HTMLInputElement | null;
      if (input) input.value = "";
      toast.success(t("report.created"));
    } catch (error) {
      setFormError(describeError(error, t));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-7">
      <PageHeader title={t("report.title")} description={t("report.lead")} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Card className="h-fit p-5 sm:p-6">
          <form onSubmit={submit} className="space-y-4" aria-label={t("report.title")}>
            <Field label={t("report.subject")} htmlFor="report-subject">
              <Input
                id="report-subject"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                required
                minLength={3}
                maxLength={160}
                autoComplete="off"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t("report.category")} htmlFor="report-category">
                <Select
                  id="report-category"
                  value={category}
                  onChange={(event) =>
                    setCategory(event.target.value as ProblemReportDto["category"])
                  }
                >
                  {(Object.keys(CATEGORY_LABELS) as ProblemReportDto["category"][]).map(
                    (value) => (
                      <option key={value} value={value}>
                        {t(CATEGORY_LABELS[value])}
                      </option>
                    ),
                  )}
                </Select>
              </Field>
              <Field label={t("report.priority")} htmlFor="report-priority">
                <Select
                  id="report-priority"
                  value={priority}
                  onChange={(event) =>
                    setPriority(event.target.value as ProblemReportDto["priority"])
                  }
                >
                  {(Object.keys(PRIORITY_LABELS) as ProblemReportDto["priority"][]).map(
                    (value) => (
                      <option key={value} value={value}>
                        {t(PRIORITY_LABELS[value])}
                      </option>
                    ),
                  )}
                </Select>
              </Field>
            </div>
            <Field
              label={t("report.description")}
              htmlFor="report-description"
              hint={t("report.descriptionHint")}
            >
              <Textarea
                id="report-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                required
                minLength={10}
                maxLength={4000}
                rows={5}
              />
            </Field>
            <Field
              label={t("report.attachment")}
              htmlFor="report-attachment"
              hint={t("report.attachmentHint")}
              error={formError}
            >
              <div className="flex items-center gap-3 rounded-xl border border-line-strong bg-paper px-3 py-2.5">
                <Paperclip className="size-4 shrink-0 text-mute" aria-hidden />
                <input
                  id="report-attachment"
                  type="file"
                  accept={ATTACHMENT_ACCEPT}
                  onChange={onPick}
                  className="block w-full text-sm text-ink file:mr-3 file:rounded-full file:border-0 file:bg-white file:px-3 file:py-1 file:text-xs file:font-semibold file:text-ink ring-1 ring-line"
                />
              </div>
            </Field>
            <Button type="submit" loading={loading} icon={<Send className="size-4" aria-hidden />}>
              {t("report.submit")}
            </Button>
          </form>
        </Card>

        <section aria-label={t("report.listTitle")} className="space-y-4">
          <h2 className="text-base font-bold tracking-tight text-ink">{t("report.listTitle")}</h2>
          {items === null ? (
            <Card className="p-5">
              <div className="h-24 animate-pulse rounded-xl bg-canvas" />
            </Card>
          ) : items.length === 0 ? (
            <EmptyState icon={Flag} title={t("report.empty")} />
          ) : (
            <ul className="space-y-3">
              {items.map((report) => (
                <li key={report.id}>
                  <Card className="p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="min-w-0 font-bold text-ink">{report.subject}</p>
                      <Badge tone={STATUS_TONES[report.status]}>
                        {t(STATUS_LABELS[report.status])}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-mute">
                      {t(CATEGORY_LABELS[report.category])} · {t(PRIORITY_LABELS[report.priority])}{" "}
                      · {formatDate(report.createdAt, locale)}
                      {report.route ? ` · ${t("report.page")}: ${report.route}` : ""}
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink-2">
                      {report.description}
                    </p>
                    {report.hasAttachment && report.attachmentName ? (
                      <a
                        href={`/api/reports/${report.id}/attachment`}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-accent-deep transition hover:border-ink hover:text-ink"
                      >
                        <Download className="size-3.5" aria-hidden />
                        {report.attachmentName}
                      </a>
                    ) : null}
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Badge, Button, Card, EmptyState, Select, Skeleton } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { adminToken, api, ApiError, describeError } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import {
  REPORT_CATEGORY_LABELS,
  REPORT_PRIORITY_LABELS,
  REPORT_STATUS_LABELS,
  REPORT_STATUS_TONES,
} from "@/components/reports/labels";
import type { AdminProblemReportDto, ReportStatus } from "@/lib/types";

const STATUSES: ReportStatus[] = ["new", "in_progress", "resolved", "closed"];

/**
 * Admin triage for problem reports: newest first, status changes inline,
 * attachment download through the authorized route (cookie or tab credential).
 */
export function ReportTriage() {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [items, setItems] = useState<AdminProblemReportDto[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [updating, setUpdating] = useState<string | null>(null);

  async function load(signal?: AbortSignal) {
    const token = adminToken.get();
    const result = await api<{ items: AdminProblemReportDto[] }>(
      "/api/admin/reports",
      token
        ? { method: "POST", json: { sessionToken: token }, signal }
        : { signal },
    );
    return result.items;
  }

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setItems(rows);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);

  async function changeStatus(report: AdminProblemReportDto, status: ReportStatus) {
    if (status === report.status || updating) return;
    setUpdating(report.id);
    try {
      const token = adminToken.get();
      const updated = await api<AdminProblemReportDto>(`/api/admin/reports/${report.id}`, {
        method: "PATCH",
        json: { status, ...(token ? { sessionToken: token } : {}) },
      });
      setItems((current) =>
        (current ?? []).map((row) =>
          row.id === report.id ? { ...row, status: updated.status, updatedAt: updated.updatedAt } : row,
        ),
      );
    } catch (error) {
      toast.error(describeError(error, t));
    } finally {
      setUpdating(null);
    }
  }

  async function download(report: AdminProblemReportDto) {
    try {
      const token = adminToken.get();
      const response = await fetch(`/api/reports/${report.id}/attachment`, {
        credentials: "same-origin",
        headers: token ? { "x-postai-admin": token } : {},
      });
      if (!response.ok) throw new ApiError("not_found", response.status);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = report.attachmentName ?? "bijlage";
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(describeError(error, t));
    }
  }

  if (failed) {
    return (
      <EmptyState
        icon={RefreshCw}
        title={t("admin.loadFailed")}
        action={
          <Button
            variant="outline"
            onClick={() => {
              setFailed(false);
              setItems(null);
              void load()
                .then(setItems)
                .catch(() => setFailed(true));
            }}
          >
            {t("common.retry")}
          </Button>
        }
      />
    );
  }

  if (items === null) {
    return (
      <Card className="p-5">
        <Skeleton className="h-40 w-full" />
      </Card>
    );
  }

  if (items.length === 0) {
    return <EmptyState icon={RefreshCw} title={t("admin.reportsEmpty")} />;
  }

  return (
    <ul className="space-y-3">
      {items.map((report) => (
        <li key={report.id}>
          <Card className="p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-ink">{report.subject}</p>
                  <Badge tone={REPORT_STATUS_TONES[report.status]}>
                    {t(REPORT_STATUS_LABELS[report.status])}
                  </Badge>
                  <Badge tone="neutral">{t(REPORT_CATEGORY_LABELS[report.category])}</Badge>
                  <Badge tone={report.priority === "high" ? "danger" : "neutral"}>
                    {t(REPORT_PRIORITY_LABELS[report.priority])}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-mute">
                  {t("admin.reportBy")}: {report.reporterName} &lt;{report.reporterEmail}&gt; ·{" "}
                  {formatDate(report.createdAt, locale)}
                  {report.route ? ` · ${t("report.page")}: ${report.route}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <label className="sr-only" htmlFor={`report-status-${report.id}`}>
                  {t("admin.reportStatusLabel")}
                </label>
                <Select
                  id={`report-status-${report.id}`}
                  value={report.status}
                  disabled={updating === report.id}
                  onChange={(event) => void changeStatus(report, event.target.value as ReportStatus)}
                  className="h-9 w-auto min-w-40 text-xs"
                >
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {t(REPORT_STATUS_LABELS[status])}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink-2">
              {report.description}
            </p>

            {report.context || report.attachmentName ? (
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-mute">
                {report.context?.viewport ? (
                  <span>
                    {t("admin.reportContext")}: {report.context.viewport.w}×
                    {report.context.viewport.h}
                    {report.context.locale ? ` · ${report.context.locale}` : ""}
                    {report.context.userAgent ? ` · ${report.context.userAgent.slice(0, 80)}` : ""}
                  </span>
                ) : null}
                {report.hasAttachment && report.attachmentName ? (
                  <button
                    type="button"
                    onClick={() => void download(report)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 font-semibold text-accent-deep transition hover:border-ink hover:text-ink"
                  >
                    <Download className="size-3.5" aria-hidden />
                    {t("admin.reportDownload")}: {report.attachmentName}
                  </button>
                ) : null}
              </div>
            ) : null}
          </Card>
        </li>
      ))}
    </ul>
  );
}

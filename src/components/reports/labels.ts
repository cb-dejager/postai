import type { MessageKey } from "@/i18n/messages";
import type { ProblemReportDto } from "@/lib/types";

/** Shared label/tone maps for problem reports (visitor view + admin triage). */
export const REPORT_STATUS_LABELS: Record<ProblemReportDto["status"], MessageKey> = {
  new: "report.stNew",
  in_progress: "report.stInProgress",
  resolved: "report.stResolved",
  closed: "report.stClosed",
};

export const REPORT_STATUS_TONES: Record<
  ProblemReportDto["status"],
  "info" | "warning" | "success" | "neutral"
> = {
  new: "info",
  in_progress: "warning",
  resolved: "success",
  closed: "neutral",
};

export const REPORT_CATEGORY_LABELS: Record<ProblemReportDto["category"], MessageKey> = {
  bug: "report.catBug",
  improvement: "report.catImprovement",
  account: "report.catAccount",
  payment: "report.catPayment",
  other: "report.catOther",
};

export const REPORT_PRIORITY_LABELS: Record<ProblemReportDto["priority"], MessageKey> = {
  low: "report.prLow",
  normal: "report.prNormal",
  high: "report.prHigh",
};

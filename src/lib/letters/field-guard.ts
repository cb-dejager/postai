/**
 * Consistency guard for filled form fields.
 *
 * A form result must never show a label/value mismatch (e.g. the value of
 * "Beschäftigte seit" containing "Gesamtnettoeinkommen", or the form title
 * sitting in the Arbeitgeber row). The signature of that bug is deterministic:
 * a value that is exactly the label of another row (or of the form itself).
 *
 * Every write path runs through `repairFields` so misaligned data can never
 * reach the database, the A4 preview or a printed letter; `detectFieldIssues`
 * powers the in-editor warning so a human sees the same rule before saving.
 */

export interface LabelValuePair {
  label: string;
  value: string;
}

export type FieldIssueKind =
  /** Empty label — the row cannot be rendered or matched to the original form. */
  | "empty_label"
  /** The value is (a copy of) a field label: another row's label or its own. */
  | "label_as_value"
  /** The value is the form title — text lifted from the document header. */
  | "value_is_title";

export interface FieldIssue {
  index: number;
  kind: FieldIssueKind;
}

function normalize(text: string): string {
  return text.trim().toLowerCase();
}

/** Flags rows whose value cannot be a real answer for its label. */
export function detectFieldIssues(
  fields: ReadonlyArray<LabelValuePair>,
  options: { title?: string } = {},
): FieldIssue[] {
  const title = options.title ? normalize(options.title) : "";
  const labels = new Set<string>();
  for (const field of fields) {
    const label = normalize(field.label);
    if (label) labels.add(label);
  }

  const issues: FieldIssue[] = [];
  fields.forEach((field, index) => {
    const label = normalize(field.label);
    const value = normalize(field.value);
    if (!label) {
      issues.push({ index, kind: "empty_label" });
      return;
    }
    if (!value) return;
    if (value === label || labels.has(value)) {
      issues.push({ index, kind: "label_as_value" });
      return;
    }
    if (title && value === title) {
      issues.push({ index, kind: "value_is_title" });
    }
  });
  return issues;
}

/**
 * Returns the field list with misalignment damage removed: rows without a label
 * are dropped, values that are actually labels (or the form title) are cleared.
 * Values are never invented — a cleared cell stays empty for the user to fill.
 */
export function repairFields<T extends LabelValuePair>(
  fields: ReadonlyArray<T>,
  options: { title?: string } = {},
): T[] {
  const issues = detectFieldIssues(fields, options);
  const bad = new Map<number, FieldIssue["kind"]>();
  for (const issue of issues) bad.set(issue.index, issue.kind);

  const repaired: T[] = [];
  fields.forEach((field, index) => {
    const kind = bad.get(index);
    if (kind === "empty_label") return;
    if (kind === "label_as_value" || kind === "value_is_title") {
      repaired.push({ ...field, value: "" });
      return;
    }
    repaired.push({ ...field });
  });
  return repaired;
}

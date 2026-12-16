import { test } from "node:test";
import assert from "node:assert/strict";
import { detectFieldIssues, repairFields } from "../src/lib/letters/field-guard";
import { letterCreateSchema } from "../src/lib/validation";

const MISALIGNED = [
  { label: "Vollständiger Name", value: "Julian de Jager" },
  { label: "Arbeitgeber", value: "Kein Offizielles Formular" },
  { label: "Beschäftigte seit", value: "Gesamtnettoeinkommen" },
  { label: "Gesamtnettoeinkommen", value: "" },
  { label: "Beruf", value: "Freiwillige Mieterselbstauskunft" },
];

test("detects a value that is another row's label (the off-by-one signature)", () => {
  const issues = detectFieldIssues(MISALIGNED, { title: "Freiwillige Mieterselbstauskunft" });
  assert.deepEqual(issues, [
    { index: 2, kind: "label_as_value" },
    { index: 4, kind: "value_is_title" },
  ]);
});

test("detects a value that equals its own label", () => {
  const issues = detectFieldIssues([
    { label: "Zweck", value: "Zweck" },
    { label: "Ort", value: "Aachen" },
  ]);
  assert.deepEqual(issues, [{ index: 0, kind: "label_as_value" }]);
});

test("flags empty labels", () => {
  const issues = detectFieldIssues([
    { label: "  ", value: "etwas" },
    { label: "Ort", value: "Aachen" },
  ]);
  assert.deepEqual(issues, [{ index: 0, kind: "empty_label" }]);
});

test("clean field sets produce no issues", () => {
  assert.deepEqual(
    detectFieldIssues([
      { label: "Name", value: "Julian de Jager" },
      { label: "Straße", value: "Achterweg 15" },
      { label: "PLZ Ort", value: "26831 Bunde" },
      { label: "Arbeitgeber", value: "" },
    ]),
    [],
  );
});

test("repair clears mismatched values and drops label-less rows, never invents data", () => {
  const repaired = repairFields(MISALIGNED, { title: "Freiwillige Mieterselbstauskunft" });
  assert.deepEqual(repaired, [
    { label: "Vollständiger Name", value: "Julian de Jager" },
    // Not a label or the form title, so an unverifiable value stays untouched.
    { label: "Arbeitgeber", value: "Kein Offizielles Formular" },
    { label: "Beschäftigte seit", value: "" },
    { label: "Gesamtnettoeinkommen", value: "" },
    { label: "Beruf", value: "" },
  ]);
  const withEmpty = repairFields([
    { label: "", value: "x" },
    { label: "Ort", value: "Aachen" },
  ]);
  assert.deepEqual(withEmpty, [{ label: "Ort", value: "Aachen" }]);
});

test("repair leaves clean data untouched and preserves extra properties", () => {
  const clean = [
    { id: "f1", label: "Name", value: "Sanne de Vries", x: 41, y: 25.8 },
    { id: "f2", label: "Straße", value: "Keizersgracht 100 B", width: 20 },
  ];
  assert.deepEqual(repairFields(clean), clean);
});

test("letter create schema clears misaligned form fields at the API boundary", () => {
  const parsed = letterCreateSchema.safeParse({
    title: "Freiwillige Mieterselbstauskunft",
    kind: "form",
    subject: "Freiwillige Mieterselbstauskunft",
    body: "Test",
    formFields: MISALIGNED.map((field, index) => ({ id: `f${index + 1}`, ...field })),
  });
  assert.ok(parsed.success, parsed.success ? "" : JSON.stringify(parsed.error.issues));
  if (!parsed.success) return;
  assert.deepEqual(
    parsed.data.formFields?.map(({ label, value }) => ({ label, value })),
    [
      { label: "Vollständiger Name", value: "Julian de Jager" },
      { label: "Arbeitgeber", value: "Kein Offizielles Formular" },
      { label: "Beschäftigte seit", value: "" },
      { label: "Gesamtnettoeinkommen", value: "" },
      // The schema cannot see the form title — the title rule runs on every fill
      // result in fillFormFromDocument (covered by the repair test above).
      { label: "Beruf", value: "Freiwillige Mieterselbstauskunft" },
    ],
  );
});

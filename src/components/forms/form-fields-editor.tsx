"use client";

import { Plus, Trash2 } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Button, Field, IconButton, Input } from "@/components/ui";
import { detectFieldIssues } from "@/lib/letters/field-guard";

export interface EditableFormField {
  id: string;
  label: string;
  value: string;
}

/** Review table for AI-filled rows. Every value stays editable before printing or sending. */
export function FormFieldsEditor({
  fields,
  onChange,
  disabled = false,
}: {
  fields: EditableFormField[];
  onChange: (next: EditableFormField[]) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();

  function update(id: string, patch: Partial<EditableFormField>) {
    onChange(fields.map((field) => (field.id === id ? { ...field, ...patch } : field)));
  }

  function remove(id: string) {
    onChange(fields.filter((field) => field.id !== id));
  }

  function add() {
    onChange([...fields, { id: `field-${Date.now()}`, label: "", value: "" }]);
  }

  // Rows whose value is exactly a field label are the label/value mismatch bug —
  // flag them loudly so the wrong pairing can never be printed or sent silently.
  const suspicious = new Set(
    detectFieldIssues(fields)
      .filter((issue) => issue.kind !== "empty_label")
      .map((issue) => fields[issue.index]?.id),
  );

  return (
    <div className="space-y-3">
      {fields.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-paper px-4 py-5 text-center text-sm text-mute">
          {t("form.noFields")}
        </p>
      ) : null}
      {fields.map((field) => (
        <div key={field.id} className="grid gap-2 sm:grid-cols-[minmax(0,5fr)_minmax(0,7fr)_auto] sm:items-end">
          <Field label={t("form.fieldLabel")} htmlFor={`label-${field.id}`}>
            <Input
              id={`label-${field.id}`}
              value={field.label}
              disabled={disabled}
              maxLength={120}
              onChange={(event) => update(field.id, { label: event.target.value })}
            />
          </Field>
          <Field
            label={t("form.fieldValue")}
            htmlFor={`value-${field.id}`}
            error={suspicious.has(field.id) ? t("form.suspiciousValue") : null}
          >
            <Input
              id={`value-${field.id}`}
              value={field.value}
              disabled={disabled}
              maxLength={500}
              placeholder={t("form.emptyValue")}
              onChange={(event) => update(field.id, { value: event.target.value })}
            />
          </Field>
          <IconButton
            label={t("form.removeField")}
            tone="danger"
            disabled={disabled}
            onClick={() => remove(field.id)}
            className="justify-self-end"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled || fields.length >= 60}
        onClick={add}
        icon={<Plus className="h-4 w-4" aria-hidden="true" />}
      >
        {t("form.addField")}
      </Button>
    </div>
  );
}

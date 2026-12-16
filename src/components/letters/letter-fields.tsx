"use client";

import type { ChangeEvent } from "react";
import { useI18n } from "@/i18n/provider";
import { Field, Input, Textarea } from "@/components/ui";
import { RecipientAddress } from "@/components/ui/recipient-address";
import type { LetterContent } from "@/lib/types";
import { BODY_SOFT_LIMIT_CHARS } from "@/lib/letters/layout";

/** Editable DIN 5008 text blocks. Fully controlled, so the live preview updates instantly. */
export function LetterFields({
  value,
  onChange,
  disabled = false,
}: {
  value: LetterContent;
  onChange: (next: LetterContent) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();

  const set =
    (key: keyof LetterContent) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange({ ...value, [key]: event.target.value });

  const tooLong = value.body.length > BODY_SOFT_LIMIT_CHARS;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <RecipientAddress
          idPrefix="recipient"
          className="sm:col-span-2"
          label={t("field.recipientAddress")}
          value={{ name: value.recipientName, line1: value.recipientLine1, line2: value.recipientLine2 }}
          onChange={(next) =>
            onChange({ ...value, recipientName: next.name, recipientLine1: next.line1, recipientLine2: next.line2 })
          }
          disabled={disabled}
        />
        <Field label={t("field.reference")} htmlFor="reference" className="sm:col-span-2">
          <Input id="reference" value={value.reference} onChange={set("reference")} disabled={disabled} />
        </Field>
      </div>

      <Field label={t("field.subject")} htmlFor="subject">
        <Input id="subject" value={value.subject} onChange={set("subject")} disabled={disabled} />
      </Field>

      <Field
        label={t("field.body")}
        htmlFor="body"
        hint={t("field.charCount", { count: value.body.length })}
        error={tooLong ? t("gen.tooLong") : null}
      >
        <Textarea
          id="body"
          rows={13}
          value={value.body}
          onChange={set("body")}
          disabled={disabled}
          aria-invalid={tooLong || undefined}
        />
      </Field>
    </div>
  );
}

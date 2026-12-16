"use client";

import { useState } from "react";
import { Check, Pencil, X } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Button, Field, Textarea } from "@/components/ui";
import { formatAddressBlock, parseAddressBlock, type ParsedAddress } from "@/lib/address";

export type RecipientAddressValue = ParsedAddress;

/**
 * Compact recipient address: one highlighted block (name / street / postal+city)
 * with a pencil to edit it as a single field. On save the block is parsed with
 * the official Dutch and German address formats, so three loose inputs become one.
 */
export function RecipientAddress({
  idPrefix,
  label,
  value,
  onChange,
  disabled = false,
  className = "",
}: {
  idPrefix: string;
  label: string;
  value: RecipientAddressValue;
  onChange: (next: RecipientAddressValue) => void;
  disabled?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  const empty = !value.name.trim() && !value.line1.trim() && !value.line2.trim();

  function startEditing() {
    setDraft(formatAddressBlock(value));
    setEditing(true);
  }

  function save() {
    onChange(parseAddressBlock(draft));
    setEditing(false);
  }

  function cancel() {
    setEditing(false);
  }

  return (
    <div className={className}>
      <Field
        label={label}
        htmlFor={editing ? `${idPrefix}-input` : `${idPrefix}-edit`}
        hint={editing ? t("field.recipientAddressHint") : undefined}
      >
        {editing ? (
          <div className="space-y-3 rounded-[1.1rem] border border-accent/35 bg-white p-3 shadow-[0_14px_34px_-26px_#6f42ec66]">
            <Textarea
              id={`${idPrefix}-input`}
              rows={4}
              value={draft}
              maxLength={700}
              autoFocus
              placeholder={t("field.recipientAddressPlaceholder")}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault();
                  save();
                }
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Button id={`${idPrefix}-save`} size="sm" onClick={save} icon={<Check className="h-4 w-4" aria-hidden="true" />}>
                {t("common.save")}
              </Button>
              <Button id={`${idPrefix}-cancel`} size="sm" variant="outline" onClick={cancel} icon={<X className="h-4 w-4" aria-hidden="true" />}>
                {t("common.cancel")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-[1.1rem] border border-line bg-white px-4 py-3">
            <div id={`${idPrefix}-display`} className="min-h-[3.25rem] min-w-0 flex-1 text-sm leading-relaxed">
              {empty ? (
                <p className="text-mute">{t("field.recipientAddressEmpty")}</p>
              ) : (
                <>
                  {value.name.trim() ? <p className="font-semibold text-ink">{value.name.trim()}</p> : null}
                  {value.line1.trim() ? <p className="text-ink-2">{value.line1.trim()}</p> : null}
                  {value.line2.trim() ? <p className="text-ink-2">{value.line2.trim()}</p> : null}
                </>
              )}
            </div>
            <button
              type="button"
              id={`${idPrefix}-edit`}
              onClick={startEditing}
              disabled={disabled}
              aria-label={t("field.recipientEdit")}
              title={t("field.recipientEdit")}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line-strong bg-paper text-ink-2 transition hover:border-ink hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </Field>
    </div>
  );
}

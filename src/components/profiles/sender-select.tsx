"use client";

import { useI18n } from "@/i18n/provider";
import { Select } from "@/components/ui";
import { countryFlagEmoji } from "@/components/ui/flags";
import { LOADING_PROFILE_KEY, MISSING_PROFILE_KEY, type SenderOption } from "@/hooks/use-sender-profiles";

export function SenderSelect({ id = "sender-profile", options, value, onChange, disabled = false, className = "" }: {
  id?: string;
  options: SenderOption[];
  value: string;
  onChange: (key: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const missing = value === MISSING_PROFILE_KEY;
  const loading = value === LOADING_PROFILE_KEY;
  return (
    <div className="min-w-0">
      <Select id={id} value={value} disabled={disabled || loading} onChange={(event) => onChange(event.target.value)}
        aria-label={t("gen.senderSelect")} aria-invalid={missing || undefined} className={className}>
        {(loading || missing) && <option disabled value={value}>{t(loading ? "common.loading" : "sender.pick")}</option>}
        {options.map((option) => (
          <option key={option.key} value={option.key}>
            {`${countryFlagEmoji(option.country)} ${option.isLocal ? `${t("gen.senderLocal")} — ` : ""}${option.label}`}
          </option>
        ))}
      </Select>
      {missing && <p role="alert" className="mt-2 text-xs leading-relaxed text-rose-800">{t("err.sender_missing")}</p>}
    </div>
  );
}

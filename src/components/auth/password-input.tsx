"use client";

import { useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Input } from "@/components/ui";

export function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  const { t } = useI18n();
  const Toggle = visible ? EyeOff : Eye;
  return (
    <div className="relative">
      <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-mute" aria-hidden />
      <Input {...props} type={visible ? "text" : "password"} className="h-12 pl-11 pr-12" />
      <button
        type="button"
        disabled={props.disabled}
        onClick={() => setVisible((value) => !value)}
        aria-label={t(visible ? "common.hidePassword" : "common.showPassword")}
        aria-pressed={visible}
        className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-full text-mute hover:bg-paper hover:text-ink"
      >
        <Toggle className="size-4" aria-hidden />
      </button>
    </div>
  );
}

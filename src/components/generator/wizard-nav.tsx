"use client";

import type { LucideIcon } from "lucide-react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Button } from "@/components/ui";

export interface WizardStepItem {
  label: string;
  icon: LucideIcon;
}

/**
 * Clickable step indicator for the generator wizard. The first and last step
 * can be jumped to directly (the transient "analyzing" step never can), so a
 * visitor always sees where they are and can move back and forward per view.
 */
export function WizardSteps({
  steps,
  currentIndex,
  onSelect,
}: {
  steps: WizardStepItem[];
  currentIndex: number;
  onSelect?: (index: number) => void;
}) {
  const { t } = useI18n();

  return (
    <ol
      className="grid gap-2 sm:gap-3"
      style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
      aria-label={t("common.steps")}
    >
      {steps.map((item, index) => {
        const done = index < currentIndex;
        const active = index === currentIndex;
        const jumpable = Boolean(onSelect) && !active && (index === 0 || index === steps.length - 1);
        const Icon = item.icon;
        const shortLabel = index === steps.length - 1 ? t("gen.reviewShort") : item.label;
        const body = (
          <>
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${
                done ? "bg-mint-deep text-white" : active ? "bg-accent text-white" : "bg-canvas text-mute"
              }`}
            >
              {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
            </span>
            <span className="sm:hidden">{shortLabel}</span>
            <span className="hidden truncate sm:inline">{item.label}</span>
          </>
        );
        const baseClass = `flex w-full items-center gap-2.5 rounded-full border px-3 py-2 text-sm font-semibold transition max-sm:flex-col max-sm:justify-center max-sm:gap-1 max-sm:rounded-2xl max-sm:px-1 max-sm:text-[11px] ${
          active
            ? "border-[#6f42ec3d] bg-[#f5f3ff] text-accent-deep"
            : done
              ? "border-[#1d7a5730] bg-mint text-mint-deep"
              : "border-line bg-white text-mute"
        }`;

        return (
          <li key={item.label}>
            {jumpable ? (
              <button
                type="button"
                onClick={() => onSelect?.(index)}
                className={`${baseClass} hover:border-accent/60 hover:text-accent-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent`}
              >
                {body}
              </button>
            ) : (
              <div className={baseClass} aria-current={active ? "step" : undefined}>
                {body}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Back/next footer for one wizard view. On phones it sticks to the bottom of
 * the screen while scrolling; on larger screens it sits inline under the view.
 */
export function WizardNav({
  onBack,
  onNext,
  nextLabel,
  nextDisabled = false,
  nextHidden = false,
}: {
  onBack?: () => void;
  onNext?: () => void;
  nextLabel: string;
  nextDisabled?: boolean;
  nextHidden?: boolean;
}) {
  const { t } = useI18n();
  if (!onBack && nextHidden) return null;

  return (
    <div className="sticky bottom-0 z-30 flex items-center justify-between gap-3 rounded-2xl border border-line bg-white/95 px-3 py-3 shadow-[0_-14px_34px_-28px_#16151a77] backdrop-blur sm:static sm:rounded-none sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 sm:shadow-none sm:backdrop-blur-none">
      {onBack ? (
        <Button variant="outline" onClick={onBack} icon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}>
          {t("common.back")}
        </Button>
      ) : (
        <span aria-hidden="true" />
      )}
      {nextHidden ? null : (
        <Button
          variant="primary"
          onClick={onNext}
          disabled={nextDisabled}
          icon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
          className="sm:order-last"
        >
          {nextLabel}
        </Button>
      )}
    </div>
  );
}

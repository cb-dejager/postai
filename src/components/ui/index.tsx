import Link from "next/link";
import { Loader2, type LucideIcon } from "lucide-react";
import { CountryFlag } from "@/components/ui/flags";
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

/**
 * UI primitives styled in the calm warm-paper, graphite & violet CollaBrains design language.
 */

type ButtonVariant = "primary" | "secondary" | "accent" | "outline" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const buttonBase =
  "inline-flex max-w-full items-center justify-center gap-2 rounded-full border text-center leading-tight font-semibold transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:cursor-not-allowed disabled:opacity-55 active:scale-[0.985] [&>svg]:shrink-0";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "border-graphite bg-graphite text-white shadow-[0_10px_24px_-14px_#16151a99] hover:-translate-y-px hover:border-[#2b2a32] hover:bg-[#2b2a32] hover:shadow-[0_14px_30px_-14px_#16151a99]",
  accent:
    "border-accent bg-accent text-white shadow-[0_12px_26px_-14px_#6f42ec99] hover:-translate-y-px hover:border-accent-deep hover:bg-accent-deep hover:shadow-[0_16px_32px_-14px_#5b32d6aa]",
  secondary:
    "border-[#6f42ec2b] bg-[#f5f3ff] text-accent-deep hover:border-[#6f42ec52] hover:bg-accent-soft",
  outline:
    "border-line-strong bg-white text-ink hover:border-ink",
  ghost:
    "border-transparent bg-transparent text-ink-2 hover:bg-[#16151a0d] hover:text-ink",
  danger:
    "border-[#dc2626] bg-[#dc2626] text-white shadow-[0_10px_22px_-14px_#dc262688] hover:border-[#b91c1c] hover:bg-[#b91c1c]",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-[13px]",
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-6 text-[15px]",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  icon,
  className = "",
  children,
  disabled,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${buttonBase} ${buttonVariants[variant]} ${buttonSizes[size]} ${className}`}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : icon}
      {children}
    </button>
  );
}

/** Circular icon-only button with an accessible label. */
export function IconButton({
  label,
  children,
  className = "",
  tone = "default",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; tone?: "default" | "danger" }) {
  const toneClass =
    tone === "danger"
      ? "text-mute hover:bg-[#fff1f2] hover:text-[#be123c]"
      : "text-mute hover:bg-[#f2f1ee] hover:text-ink";
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid h-9 w-9 place-items-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-40 ${toneClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

const inputClass =
  "w-full rounded-[0.9rem] border border-line-strong bg-white px-4 py-2.5 text-sm text-ink transition placeholder:text-faint focus:border-accent focus:outline-none focus:ring-4 focus:ring-[#7c5cf524] disabled:bg-paper disabled:text-mute aria-[invalid=true]:border-[#dc5a5a]";

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className = "",
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label htmlFor={htmlFor} className="block text-[13.5px] font-semibold text-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-xs font-medium text-[#c43e3e]">{error}</p>
      ) : hint ? (
        <p className="text-xs text-mute">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${inputClass} ${className}`} {...props} />;
}

export function Textarea({ className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${inputClass} resize-y leading-relaxed ${className}`} {...props} />;
}

export function Select({ className = "", children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${inputClass} pr-9 ${className}`} {...props}>
      {children}
    </select>
  );
}

export type BadgeTone = "neutral" | "brand" | "success" | "warning" | "danger" | "info" | "accent";

const badgeTones: Record<BadgeTone, string> = {
  neutral: "bg-canvas text-ink-2 ring-line",
  brand: "bg-[#f5f3ff] text-accent-deep ring-[#6f42ec2b]",
  success: "bg-mint text-mint-deep ring-[#1d7a5726]",
  warning: "bg-[#fef6e7] text-[#8f5b0a] ring-[#d99a2b38]",
  danger: "bg-[#fff1f2] text-[#be123c] ring-[#be123c26]",
  info: "bg-accent-soft text-accent-deep ring-[#6f42ec30]",
  accent: "bg-accent-soft text-accent-deep ring-[#6f42ec30]",
};

export function Badge({
  tone = "neutral",
  children,
  className = "",
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${badgeTones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/** Country flag badge (NL / DE) using crisp inline SVGs. */
export function CountryBadge({ country }: { country: "NL" | "DE" }) {
  const title = country === "NL" ? "Nederland" : "Deutschland";
  return (
    <span
      title={title}
      aria-label={title}
      className="inline-flex h-6 items-center justify-center rounded-full border border-line-strong bg-white px-2 shadow-[0_1px_2px_#16151a0a]"
    >
      <CountryFlag country={country} size="sm" />
      <span className="sr-only">{country}</span>
    </span>
  );
}

/** Navigation styled as a CollaBrains pill button. */
export function LinkButton({
  href,
  variant = "primary",
  size = "md",
  icon,
  className = "",
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={`${buttonBase} ${buttonVariants[variant]} ${buttonSizes[size]} ${className}`}>
      {icon}
      {children}
    </Link>
  );
}

export function Card({
  className = "",
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div
      className={`rounded-[1.4rem] border border-line bg-white shadow-[0_18px_46px_-36px_#16151a38] ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mb-2.5">{eyebrow}</p> : null}
        <h1 className="text-[1.75rem] font-semibold leading-[1.15] tracking-[-0.03em] text-ink sm:text-[2.15rem]">
          {title}
        </h1>
        {description ? <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-mute">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[1.4rem] border border-dashed border-line-strong bg-paper/90 px-6 py-14 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#f5f3ff] text-accent ring-1 ring-[#6f42ec24]">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-5 text-base font-semibold tracking-[-0.015em] text-ink">{title}</h3>
      {description ? <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-mute">{description}</p> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <span className={`block animate-pulse rounded-xl bg-[#16151a12] ${className}`} aria-hidden="true" />;
}

export function Spinner({ className = "" }: { className?: string }) {
  return <Loader2 className={`h-5 w-5 animate-spin text-accent ${className}`} aria-label="Laden" />;
}

export function Kicker({ children }: { children: ReactNode }) {
  return <span className="eyebrow">{children}</span>;
}

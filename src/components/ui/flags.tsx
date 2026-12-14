/**
 * Crisp inline SVG flags for the Netherlands (NL) and Germany (DE).
 * Inline SVGs render reliably across Windows, macOS, Linux, iOS and Android
 * (unlike flag emojis, which Windows renders as plain "NL" / "DE" letters).
 */

export type FlagCode = "NL" | "DE" | "nl" | "de";
type FlagSize = "xs" | "sm" | "md";

const sizeClasses: Record<FlagSize, string> = {
  xs: "h-[11px] w-[16px] rounded-[2px]",
  sm: "h-[13px] w-[19px] rounded-[3px]",
  md: "h-[15px] w-[22px] rounded-[3px]",
};

export function CountryFlag({
  country,
  size = "sm",
  className = "",
  label,
}: {
  country: FlagCode;
  size?: FlagSize;
  className?: string;
  label?: string;
}) {
  const code = country.toUpperCase() as "NL" | "DE";
  const accessible = label !== undefined;

  return (
    <svg
      viewBox="0 0 24 16"
      role={accessible ? "img" : undefined}
      aria-label={accessible ? label : undefined}
      aria-hidden={accessible ? undefined : true}
      className={`inline-block shrink-0 overflow-hidden shadow-[0_0_0_1px_rgba(22,21,26,0.16)] ${sizeClasses[size]} ${className}`}
    >
      {code === "NL" ? (
        <>
          <rect width="24" height="5.333" y="0" fill="#AE1C28" />
          <rect width="24" height="5.334" y="5.333" fill="#FFFFFF" />
          <rect width="24" height="5.333" y="10.667" fill="#21468B" />
        </>
      ) : (
        <>
          <rect width="24" height="5.333" y="0" fill="#16151A" />
          <rect width="24" height="5.334" y="5.333" fill="#DD0000" />
          <rect width="24" height="5.333" y="10.667" fill="#FFCE00" />
        </>
      )}
    </svg>
  );
}

/** Shows the Dutch and German flags side by side. */
export function FlagPair({
  size = "sm",
  className = "",
  label = "Nederland & Duitsland",
}: {
  size?: FlagSize;
  className?: string;
  label?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`} aria-label={label}>
      <CountryFlag country="NL" size={size} />
      <CountryFlag country="DE" size={size} />
    </span>
  );
}

/** Emoji fallback exclusively for native HTML <option> labels (where SVGs cannot render). */
export function countryFlagEmoji(country: FlagCode): string {
  return country.toUpperCase() === "NL" ? "🇳🇱" : "🇩🇪";
}

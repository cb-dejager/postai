/**
 * One-field recipient address handling for Dutch and German official address formats.
 *
 * People type an address the way it appears on an envelope or in a form:
 *
 *   NL:  "Julian de Jager\nAchterweg 15\n26831 Bunde"        (naam / straat / postcode plaats)
 *   DE:  "Julian de Jager\nAchterweg 15\n26831 Bunde"        (Name / Straße / PLZ Ort)
 *   One-liners: "Achterweg 15, 26831 Bunde" or "Naam, Straat 12, 1234 AB Plaats"
 *
 * `parseAddressBlock` maps any of those onto the three stored address lines,
 * and `formatAddressBlock` renders them back for editing.
 */

export interface ParsedAddress {
  name: string;
  line1: string;
  line2: string;
}

/** Whole line is a Dutch postcode ("1234 AB") optionally followed by the city. */
const NL_POSTAL_LINE = /^\d{4}\s?[A-Z]{2}(?:\s+\S.*)?$/i;
/** Whole line is a German PLZ ("12345") optionally followed by the city. */
const DE_POSTAL_LINE = /^\d{5}(?:\s+\S.*)?$/;
/** "Straße 12", "Keizersgracht 100 B", "Bahnhofstraße 1a" — a space before the house number keeps names like "3M GmbH" out. */
const STREET_LINE = /\s\d+[a-z]?(?:\s|$)/i;
/** Single-line fallback: everything before the postal code, then "PLZ Place". */
const SINGLE_LINE = /^(.*\S)\s+(\d{4}\s?[A-Z]{2}|\d{5})\s+(.+)$/i;

function isPostalLine(line: string): boolean {
  return NL_POSTAL_LINE.test(line) || DE_POSTAL_LINE.test(line);
}

function lastStreetIndex(lines: string[]): number {
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    if (STREET_LINE.test(lines[index])) return index;
  }
  return -1;
}

/**
 * Parse a pasted or typed address block into name / street / postal+city.
 * Accepts multi-line input, comma-separated one-liners and both NL + DE postal formats.
 * Never throws: unknown layouts degrade to the safest line assignment.
 */
export function parseAddressBlock(input: string): ParsedAddress {
  let lines = input
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 1) {
    const commaParts = lines[0]
      .split(/\s*,\s*/)
      .map((part) => part.trim())
      .filter(Boolean);
    if (commaParts.length > 1) {
      lines = commaParts;
    } else {
      const single = lines[0].match(SINGLE_LINE);
      if (single) lines = [single[1], `${single[2]} ${single[3]}`];
    }
  }

  if (lines.length === 0) return { name: "", line1: "", line2: "" };
  if (lines.length === 1) {
    // One line with no postal code: a street stays a street, anything else is the name.
    return STREET_LINE.test(lines[0])
      ? { name: "", line1: lines[0], line2: "" }
      : { name: lines[0], line1: "", line2: "" };
  }

  const postalIndex = lines.findIndex(isPostalLine);
  if (postalIndex === -1) {
    // No postal code at all: the last street-like line is the street, the rest the name.
    const streetIndex = lastStreetIndex(lines);
    if (streetIndex === -1) return { name: lines.join(" "), line1: "", line2: "" };
    return {
      name: lines.slice(0, streetIndex).join(" "),
      line1: lines[streetIndex],
      line2: lines.slice(streetIndex + 1).join(" "),
    };
  }

  const before = lines.slice(0, postalIndex);
  const streetIndex = lastStreetIndex(before);
  const line2 = lines.slice(postalIndex).join(" ");
  if (streetIndex === -1) return { name: before.join(" "), line1: "", line2 };
  return {
    name: [...before.slice(0, streetIndex), ...before.slice(streetIndex + 1)].join(" "),
    line1: before[streetIndex],
    line2,
  };
}

/** Render stored address lines back into the single editing field. */
export function formatAddressBlock(value: ParsedAddress): string {
  return [value.name, value.line1, value.line2]
    .map((part) => part.trim())
    .filter(Boolean)
    .join("\n");
}

/** Splits a stored "PLZ/Postcode + place" line back into its two parts. */
export function splitPostalCity(line2: string): { postalCode: string; city: string } {
  const value = line2.trim();
  if (!value) return { postalCode: "", city: "" };
  const nl = value.match(/^(\d{4}\s?[A-Z]{2})\s+(.+)$/i);
  if (nl) return { postalCode: nl[1].toUpperCase().replace(/^(\d{4})([A-Z]{2})$/, "$1 $2"), city: nl[2].trim() };
  const de = value.match(/^(\d{5})\s+(.+)$/);
  if (de) return { postalCode: de[1], city: de[2].trim() };
  const space = value.indexOf(" ");
  if (space === -1) return { postalCode: value, city: "" };
  return { postalCode: value.slice(0, space).trim(), city: value.slice(space + 1).trim() };
}

/** Detects the country from a postal line: "1234 AB Place" → NL, "12345 Place" → DE. */
export function detectAddressCountry(line2: string): "NL" | "DE" | null {
  const value = line2.trim();
  if (/^\d{4}\s?[A-Z]{2}(\s|$)/i.test(value)) return "NL";
  if (/^\d{5}(\s|$)/.test(value)) return "DE";
  return null;
}

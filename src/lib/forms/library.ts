import type { Country, FormFieldDto } from "@/lib/types";

/**
 * Recognisable paper forms people actually receive by e-mail or WhatsApp.
 * Supports exact visual overlay on the original form scan (Stirling-PDF style)
 * so organizations receive their exact layout filled with crisp computer text.
 */

export type FieldSource =
  | "fullName"
  | "firstName"
  | "lastName"
  | "birthDate"
  | "street"
  | "postalCity"
  | "postalCode"
  | "city"
  | "phone"
  | "email"
  | "iban"
  | "empty";

export interface TemplateField {
  label: { nl: string; de: string };
  source: FieldSource;
  /** Percentage position (0-100) on original form page for visual overlay */
  x?: number;
  y?: number;
  width?: number;
  fontSize?: number;
}

export interface BuiltInForm {
  id: string;
  country: Country;
  name: { nl: string; de: string };
  description: { nl: string; de: string };
  title: { nl: string; de: string };
  imagePath?: string;
  fields: TemplateField[];
}

const de = (nl: string, german = nl) => ({ nl, de: german });

export const BUILT_IN_FORMS: BuiltInForm[] = [
  {
    id: "de-mieterselbstauskunft",
    country: "DE",
    name: de("Mieterselbstauskunft", "Mieterselbstauskunft"),
    description: de(
      "Synthetisch demonstratieformulier, geen officieel document. Echte uploads behouden hun eigen formulierindeling.",
      "Synthetische Demoansicht, kein offizielles Formular. Hochgeladene Dokumente behalten ihr eigenes Layout.",
    ),
    title: de("Freiwillige Mieterselbstauskunft", "Freiwillige Mieterselbstauskunft"),
    imagePath: "/images/sample-mieterselbstauskunft.png",
    fields: [
      { label: de("Name", "Name"), source: "lastName", x: 41, y: 25.8, width: 20 },
      { label: de("Vorname", "Vorname"), source: "firstName", x: 41, y: 28.8, width: 20 },
      { label: de("Geburtsdatum", "Geburtsdatum"), source: "birthDate", x: 41, y: 31.8, width: 20 },
      { label: de("Staatsangehörigkeit", "Staatsangehörigkeit"), source: "empty", x: 41, y: 34.8, width: 20 },
      { label: de("Familienstand", "Familienstand"), source: "empty", x: 41, y: 37.8, width: 20 },
      { label: de("Straße", "Straße"), source: "street", x: 41, y: 41.2, width: 20 },
      { label: de("Postleitzahl, Ort", "Postleitzahl, Ort"), source: "postalCity", x: 41, y: 44.5, width: 20 },
      { label: de("Telefon", "Telefon"), source: "phone", x: 41, y: 47.7, width: 20 },
      { label: de("Email", "E-Mail"), source: "email", x: 41, y: 50.8, width: 20 },
      { label: de("Arbeitgeber", "Arbeitgeber"), source: "empty", x: 41, y: 54.0, width: 20 },
      { label: de("Beruf", "Beruf"), source: "empty", x: 41, y: 57.2, width: 20 },
      { label: de("beschäftigt seit", "beschäftigt seit"), source: "empty", x: 41, y: 60.4, width: 20 },
      { label: de("Gesamtnettoeinkommen", "Gesamtnettoeinkommen"), source: "empty", x: 41, y: 63.6, width: 20 },
      { label: de("Anzahl einziehender Personen", "Anzahl einziehender Personen"), source: "empty", x: 28.5, y: 70.2, width: 6 },
      { label: de("Raucher (Ja/Nein)", "Raucher (Ja/Nein)"), source: "empty", x: 53.5, y: 76.2, width: 10 },
      { label: de("Haustiere", "Haustiere"), source: "empty", x: 82.5, y: 76.2, width: 10 },
      { label: de("Haftpflichtversicherung (Ja/Nein)", "Haftpflichtversicherung (Ja/Nein)"), source: "empty", x: 43.5, y: 79.5, width: 10 },
      { label: de("Gewünschter Mietbeginn", "Gewünschter Mietbeginn"), source: "empty", x: 47.0, y: 85.8, width: 20 },
    ],
  },
  {
    id: "de-kfz-schadenmeldung",
    country: "DE",
    name: de("Autoschade melden", "Kfz-Schadenmeldung"),
    description: de(
      "Schademelding aan je autoverzekering na een aanrijding of parkeerschade.",
      "Schadenmeldung an die Kfz-Versicherung nach Unfall oder Parkschaden.",
    ),
    title: de("Schadenmeldung Kraftfahrtversicherung", "Schadenmeldung Kraftfahrtversicherung"),
    fields: [
      { label: de("Versicherungsnehmer", "Versicherungsnehmer"), source: "fullName" },
      { label: de("Geburtsdatum", "Geburtsdatum"), source: "birthDate" },
      { label: de("Anschrift", "Anschrift"), source: "postalCity" },
      { label: de("Telefon", "Telefon"), source: "phone" },
      { label: de("Email", "E-Mail"), source: "email" },
      { label: de("Versicherungsscheinnummer", "Versicherungsscheinnummer"), source: "empty" },
      { label: de("Kennzeichen", "Kennzeichen"), source: "empty" },
      { label: de("Fahrzeug (Marke/Modell)", "Fahrzeug (Marke/Modell)"), source: "empty" },
      { label: de("Schadendatum", "Schadendatum"), source: "empty" },
      { label: de("Schadenort", "Schadenort"), source: "empty" },
      { label: de("Schadenhergang", "Schadenhergang"), source: "empty" },
      { label: de("Polizei aufgenommen (Ja/Nein)", "Polizei aufgenommen (Ja/Nein)"), source: "empty" },
      { label: de("Gegnerische Versicherung", "Gegnerische Versicherung"), source: "empty" },
      { label: de("Geschätzter Schaden (EUR)", "Geschätzter Schaden (EUR)"), source: "empty" },
    ],
  },
  {
    id: "de-sepa-lastschrift",
    country: "DE",
    name: de("SEPA-incassomachtiging", "SEPA-Lastschriftmandat"),
    description: de(
      "Machtiging voor maandelijkse incasso, bijvoorbeeld huur of energie.",
      "Mandat für monatliche Abbuchungen, z. B. Miete oder Energie.",
    ),
    title: de("SEPA-Lastschriftmandat", "SEPA-Lastschriftmandat"),
    fields: [
      { label: de("Kontoinhaber", "Kontoinhaber"), source: "fullName" },
      { label: de("Anschrift", "Anschrift"), source: "postalCity" },
      { label: de("IBAN", "IBAN"), source: "iban" },
      { label: de("BIC (indien nodig)", "BIC (falls nötig)"), source: "empty" },
      { label: de("Kreditinstitut", "Kreditinstitut"), source: "empty" },
      { label: de("Mandatsreferenz", "Mandatsreferenz"), source: "empty" },
      { label: de("Gläubiger-ID", "Gläubiger-ID"), source: "empty" },
      { label: de("Verwendungszweck", "Verwendungszweck"), source: "empty" },
      { label: de("Ort, Datum", "Ort, Datum"), source: "empty" },
    ],
  },
  {
    id: "nl-huurdersverklaring",
    country: "NL",
    name: de("Huurdersverklaring", "Mietererklärung (NL)"),
    description: de(
      "Inkomens- en huurdersgegevens die Nederlandse verhuurders opvragen.",
      "Einkommens- und Mieterangaben, die niederländische Vermieter anfragen.",
    ),
    title: de("Huurdersverklaring en inkomensgegevens", "Mieterklärung und Einkommensangaben"),
    fields: [
      { label: de("Naam", "Name"), source: "fullName" },
      { label: de("Geboortedatum", "Geburtsdatum"), source: "birthDate" },
      { label: de("Adres", "Adresse"), source: "street" },
      { label: de("Postcode en woonplaats", "PLZ und Wohnort"), source: "postalCity" },
      { label: de("Telefoon", "Telefon"), source: "phone" },
      { label: de("E-mailadres", "E-Mail"), source: "email" },
      { label: de("Huidige huurprijs (EUR)", "Aktuelle Miete (EUR)"), source: "empty" },
      { label: de("Werkgever", "Arbeitgeber"), source: "empty" },
      { label: de("Bruto jaarinkomen (EUR)", "Bruttojahreseinkommen (EUR)"), source: "empty" },
      { label: de("Aantal inwonenden", "Anzahl Bewohner"), source: "empty" },
      { label: de("Gewenste ingangsdatum", "Gewünschter Einzug"), source: "empty" },
    ],
  },
];

export interface TemplateProfile {
  fullName: string;
  street: string;
  postalCode: string;
  city: string;
  phone?: string;
  email?: string;
  birthDate?: string;
  references?: Array<{ label: string; value: string }>;
}

function splitName(fullName: string): { first: string; last: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { first: parts[0] ?? "", last: "" };
  return { first: parts[0], last: parts.slice(1).join(" ") };
}

function valueFor(source: FieldSource, profile: TemplateProfile): string {
  const iban = profile.references?.find((ref) => /iban/i.test(ref.label))?.value ?? "";
  switch (source) {
    case "fullName":
      return profile.fullName.trim();
    case "firstName":
      return splitName(profile.fullName).first;
    case "lastName":
      return splitName(profile.fullName).last;
    case "birthDate":
      return profile.birthDate?.trim() ?? "";
    case "street":
      return profile.street.trim();
    case "postalCode":
      return profile.postalCode.trim();
    case "city":
      return profile.city.trim();
    case "postalCity":
      return [profile.postalCode.trim(), profile.city.trim()].filter(Boolean).join(" ");
    case "phone":
      return profile.phone?.trim() ?? "";
    case "email":
      return profile.email?.trim() ?? "";
    case "iban":
      return iban;
    default:
      return "";
  }
}

/** Builds editable rows for a chosen built-in form, prefilled from the visitor's details. */
export function fillBuiltInForm(
  form: BuiltInForm,
  locale: "nl" | "de",
  profile: TemplateProfile,
): { title: string; fields: FormFieldDto[]; imagePath?: string } {
  return {
    title: form.title[locale],
    imagePath: form.imagePath,
    fields: form.fields.map((field, index) => ({
      id: `${form.id}-${index + 1}`,
      label: field.label[locale],
      value: valueFor(field.source, profile),
      x: field.x,
      y: field.y,
      width: field.width,
      fontSize: field.fontSize,
    })),
  };
}

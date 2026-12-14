import type { Locale } from "@/i18n/messages";
import type { Profile } from "@/lib/profile/repository";
import type { Country, LetterContent } from "@/lib/types";

export type TemplateCategory = "tax" | "cancel" | "benefits" | "pension" | "traffic" | "crossborder" | "legal";

export interface LetterTemplate {
  id: string;
  country: Country;
  category: TemplateCategory;
  name: Record<Locale, string>;
  description: Record<Locale, string>;
  recommendedRegistered: boolean;
  defaultRecipient: {
    name: string;
    line1: string;
    line2: string;
  };
  reference: string;
  subject: string;
  body: string;
  summary: string;
}

export const LETTER_TEMPLATES: LetterTemplate[] = [
  {
    id: "de-einspruch-steuer",
    country: "DE",
    category: "tax",
    name: {
      nl: "Bezwaar tegen Steuerbescheid (Einspruch)",
      de: "Einspruch gegen Einkommensteuerbescheid",
    },
    description: {
      nl: "Tijdig pro-forma bezwaar binnen 1 maand bij het Finanzamt, met ruimte om de motivering na te sturen.",
      de: "Fristwahrender Einspruch innerhalb eines Monats beim Finanzamt – Begründung wird nachgereicht.",
    },
    recommendedRegistered: true,
    defaultRecipient: {
      name: "Finanzamt Aachen-Innenstadt",
      line1: "Lothringerstraße 44",
      line2: "52070 Aachen",
    },
    reference: "Steuer-ID: {{steuerId}}",
    subject: "Einspruch gegen den Einkommensteuerbescheid 2025",
    body: [
      "Sehr geehrte Damen und Herren,",
      "",
      "hiermit lege ich fristgerecht Einspruch gegen meinen Einkommensteuerbescheid für das Jahr 2025 vom [Datum des Bescheids] ein.",
      "",
      "Der Bescheid weicht von meiner eingereichten Erklärung ab, insbesondere hinsichtlich der Werbungskosten aus meiner grenzüberschreitenden Tätigkeit. Die ausführliche Begründung sowie ergänzende Nachweise reiche ich innerhalb von vier Wochen nach.",
      "",
      "Bitte bestätigen Sie mir den fristgerechten Eingang dieses Einspruchs schriftlich.",
      "",
      "Bei Rückfragen erreichen Sie mich unter {{contactLine}}.",
      "",
      "Mit freundlichen Grüßen",
      "",
      "{{fullName}}",
    ].join("\n"),
    summary: "Pro-forma Einspruch tegen de Duitse inkomstenbelastingaanslag 2025 om de wettelijke termijn van één maand veilig te stellen.",
  },
  {
    id: "de-fristverlaengerung",
    country: "DE",
    category: "tax",
    name: {
      nl: "Uitstel aanvragen bij Finanzamt (Fristverlängerung)",
      de: "Antrag auf Fristverlängerung / Stundung",
    },
    description: {
      nl: "Formeel verzoek om extra tijd voor het aanleveren van belastingaangifte of gevraagde bewijsstukken.",
      de: "Formeller Antrag auf Verlängerung der Abgabe- oder Einreichungsfrist beim Finanzamt.",
    },
    recommendedRegistered: false,
    defaultRecipient: {
      name: "Finanzamt [Ort]",
      line1: "[Straße und Hausnummer]",
      line2: "[PLZ Ort]",
    },
    reference: "Steuer-ID: {{steuerId}}",
    subject: "Antrag auf Fristverlängerung bis zum [gewünschtes Datum]",
    body: [
      "Sehr geehrte Damen und Herren,",
      "",
      "bezugnehmend auf Ihr Schreiben vom [Datum] bitte ich höflich um eine Verlängerung der gesetzten Frist bis zum [gewünschtes Datum].",
      "",
      "Mir liegen derzeit noch nicht alle erforderlichen Bescheinigungen aus den Niederlanden bzw. von Dritten vollständig vor. Sobald die Unterlagen eingegangen sind, reiche ich diese umgehend bei Ihnen ein.",
      "",
      "Sollte meinem Antrag nicht entsprochen werden können, bitte ich um eine kurze schriftliche Rückmeldung.",
      "",
      "Vielen Dank für Ihr Verständnis.",
      "",
      "Mit freundlichen Grüßen",
      "",
      "{{fullName}}",
    ].join("\n"),
    summary: "Verzoek aan het Finanzamt om verlenging van de inlevertermijn in afwachting van buitenlandse jaaropgaven of stukken.",
  },
  {
    id: "de-kuendigung-vertrag",
    country: "DE",
    category: "cancel",
    name: {
      nl: "Duits contract opzeggen (Kündigung)",
      de: "Fristgerechte Kündigung eines Vertrags",
    },
    description: {
      nl: "Geschikt voor mobiel, internet, sportschool, energie of verzekering — inclusief verzoek om schriftelijke bevestiging.",
      de: "Für Mobilfunk, Internet, Fitnessstudio, Energie oder Versicherung inkl. Bestätigungsbitte.",
    },
    recommendedRegistered: true,
    defaultRecipient: {
      name: "[Name des Anbieters]",
      line1: "[Straße / Postfach]",
      line2: "[PLZ Ort]",
    },
    reference: "Kundennummer: {{klantnummer}}",
    subject: "Fristgerechte Kündigung meines Vertrags (Nr. [Vertragsnummer])",
    body: [
      "Sehr geehrte Damen und Herren,",
      "",
      "hiermit kündige ich meinen bestehenden Vertrag mit der Vertragsnummer [Vertragsnummer] ordentlich und fristgerecht zum nächstmöglichen Zeitpunkt.",
      "",
      "Zugleich widerrufe ich das Ihnen erteilte SEPA-Lastschriftmandat (IBAN: {{iban}}) mit Wirkung zum Vertragsende.",
      "",
      "Bitte senden Sie mir innerhalb von 14 Tagen eine schriftliche Kündigungsbestätigung unter Angabe des genauen Beendigungsdatums an meine oben genannte Anschrift oder per E-Mail an {{email}}.",
      "",
      "Mit freundlichen Grüßen",
      "",
      "{{fullName}}",
    ].join("\n"),
    summary: "Opzegging van een Duits doorlopend contract per eerstvolgende vervaldatum, inclusief intrekking SEPA-machtiging.",
  },
  {
    id: "de-eu-ewr-bescheinigung",
    country: "DE",
    category: "crossborder",
    name: {
      nl: "Aanvraag inkomensverklaring / EU-EWR",
      de: "Anforderung Bescheinigung EU/EWR",
    },
    description: {
      nl: "Speciaal voor grensarbeiders die onbeperkte belastingplicht in Duitsland aanvragen via het formulier EU/EWR.",
      de: "Speziell für Grenzgänger zur Beantragung der unbeschränkten Steuerpflicht in Deutschland.",
    },
    recommendedRegistered: false,
    defaultRecipient: {
      name: "Belastingdienst / Kantoor Buitenland",
      line1: "Postbus 2577",
      line2: "6401 DB Heerlen",
    },
    reference: "BSN: {{bsn}}",
    subject: "Verzoek om ondertekening Bescheinigung EU/EWR belastingjaar 2025",
    body: [
      "Geachte heer/mevrouw,",
      "",
      "Als grensarbeider heb ik ten behoeve van mijn Duitse aangifte inkomstenbelasting over 2025 een ondertekende Bescheinigung EU/EWR nodig.",
      "",
      "In de bijlage ontvangt u het volledig ingevulde formulier. Mijn wereldinkomen in Nederland over 2025 bedroeg € [bedrag]. Ik verzoek u vriendelijk het formulier te waarmerken en retour te zenden naar:",
      "",
      "{{fullName}}, {{street}}, {{postalCode}} {{city}}",
      "",
      "Bij voorbaat dank voor uw medewerking.",
      "",
      "Met vriendelijke groet,",
      "",
      "{{fullName}}",
    ].join("\n"),
    summary: "Aanvraag bij Belastingdienst Buitenland (Heerlen) voor het waarmerken van de Duitse Bescheinigung EU/EWR.",
  },
  {
    id: "de-rentenauskunft",
    country: "DE",
    category: "pension",
    name: {
      nl: "Duits pensioenoverzicht & Kontenklärung",
      de: "Antrag auf Kontenklärung & Rentenauskunft",
    },
    description: {
      nl: "Vraag een volledig overzicht op inclusief meegetelde arbeidsjaren in Nederland.",
      de: "Ausführliche Rentenauskunft inklusive Anerkennung niederländischer Versicherungszeiten.",
    },
    recommendedRegistered: false,
    defaultRecipient: {
      name: "Deutsche Rentenversicherung Bund",
      line1: "Ruhrstraße 2",
      line2: "10709 Berlin",
    },
    reference: "Geburtsdatum: {{birthDate}}",
    subject: "Antrag auf Kontenklärung und aktuelle Rentenauskunft",
    body: [
      "Sehr geehrte Damen und Herren,",
      "",
      "hiermit beantrage ich eine aktuelle Rentenauskunft sowie die Durchführung einer Kontenklärung für mein Versicherungskonto (Versicherungsnummer: [RV-Nummer]).",
      "",
      "Da ich ebenfalls Versicherungszeiten in den Niederlanden (SVB / AOW) zurückgelegt habe, bitte ich um Übersendung der entsprechenden Formulare für die zwischenstaatliche Zeitenprüfung.",
      "",
      "Für Rückfragen erreichen Sie mich unter {{contactLine}}.",
      "",
      "Mit freundlichen Grüßen",
      "",
      "{{fullName}}",
    ].join("\n"),
    summary: "Aanvraag bij de Deutsche Rentenversicherung voor pensioenoverzicht en grensoverschrijdende Kontenklärung.",
  },
  {
    id: "de-kindergeld",
    country: "DE",
    category: "benefits",
    name: {
      nl: "Kindergeld wijziging of bewijsstukken",
      de: "Kindergeld – Einreichung von Nachweisen",
    },
    description: {
      nl: "Lever school-, studie- of kinderbijslagbewijzen (SVB) netjes aan bij de Familienkasse.",
      de: "Schul-, Studien- oder niederländische SVB-Nachweise geordnet bei der Familienkasse einreichen.",
    },
    recommendedRegistered: true,
    defaultRecipient: {
      name: "Familienkasse Rheinland / Düsseldorf",
      line1: "Postfach 10 12 34",
      line2: "40003 Düsseldorf",
    },
    reference: "Steuer-ID: {{steuerId}}",
    subject: "Nachweise zum Kindergeldanspruch (Kindergeld-Nr. [Nummer])",
    body: [
      "Sehr geehrte Damen und Herren,",
      "",
      "bezugnehmend auf Ihr Schreiben vom [Datum] übersende ich Ihnen anbei die angeforderten Unterlagen zur Prüfung meines Kindergeldanspruchs (u. a. Bescheid der niederländischen SVB / aktuelle Schulbescheinigung).",
      "",
      "Meine Bankverbindung für etwaige Auszahlungen lautet weiterhin: IBAN {{iban}}.",
      "",
      "Bitte informieren Sie mich schriftlich über die weitere Bearbeitung.",
      "",
      "Mit freundlichen Grüßen",
      "",
      "{{fullName}}",
    ].join("\n"),
    summary: "Aanbiedingsbrief voor het indienen van gevraagde Kindergeld-bewijsstukken bij de Familienkasse.",
  },
  {
    id: "de-bussgeld",
    country: "DE",
    category: "traffic",
    name: {
      nl: "Bezwaar Duitse verkeersboete (Einspruch)",
      de: "Einspruch gegen Bußgeldbescheid",
    },
    description: {
      nl: "Binnen 2 weken bezwaar maken bij de Bußgeldstelle en inzage vragen in het meetprotocol / de flitsfoto.",
      de: "Fristgerechter Einspruch innerhalb von zwei Wochen mit Bitte um Messprotokoll und Beweisfoto.",
    },
    recommendedRegistered: true,
    defaultRecipient: {
      name: "Bußgeldstelle [Stadt / Kreis]",
      line1: "[Straße / Postfach]",
      line2: "[PLZ Ort]",
    },
    reference: "Aktenzeichen: [Aktenzeichen]",
    subject: "Einspruch gegen den Bußgeldbescheid vom [Datum]",
    body: [
      "Sehr geehrte Damen und Herren,",
      "",
      "gegen den Bußgeldbescheid vom [Datum] (Aktenzeichen [Aktenzeichen], zugestellt am [Zustelldatum]) lege ich hiermit fristgerecht Einspruch ein.",
      "",
      "Zur Prüfung des Tatvorwurfs bitte ich um Übersendung des vollständigen Beweisfotos sowie des Eichscheins und Messprotokolls des eingesetzten Messgeräts.",
      "",
      "Eine ausführliche Begründung behalte ich mir nach Erhalt der Unterlagen vor.",
      "",
      "Mit freundlichen Grüßen",
      "",
      "{{fullName}}",
    ].join("\n"),
    summary: "Tijdig bezwaar tegen een Duitse verkeersboete (binnen 14 dagen) met verzoek om flitsfoto en ijkrapport.",
  },
  {
    id: "nl-bezwaar-belasting",
    country: "NL",
    category: "tax",
    name: {
      nl: "Bezwaarschrift Belastingdienst",
      de: "Einspruch gegen niederländischen Steuerbescheid",
    },
    description: {
      nl: "Formeel bezwaarschrift (binnen 6 weken na dagtekening) tegen een aanslag inkomstenbelasting.",
      de: "Formeller Einspruch (binnen 6 Wochen) gegen einen Bescheid des niederländischen Belastingdienst.",
    },
    recommendedRegistered: true,
    defaultRecipient: {
      name: "Belastingdienst",
      line1: "Postbus 2523",
      line2: "6401 GB Heerlen",
    },
    reference: "BSN: {{bsn}}",
    subject: "Bezwaarschrift tegen aanslag inkomstenbelasting 2025",
    body: [
      "Geachte heer/mevrouw,",
      "",
      "Hierbij maak ik tijdig (pro forma) bezwaar tegen de aanslag inkomstenbelasting over het jaar 2025, met aanslagnummer [aanslagnummer] en dagtekening [dagtekening].",
      "",
      "Ik kan mij niet verenigen met de vastgestelde berekening, onder meer ten aanzien van de aftrek ter voorkoming van dubbele belasting en de opgegeven aftrekposten. Ik verzoek u mij een termijn van vier weken te verlenen om dit bezwaarschrift nader te motiveren.",
      "",
      "Tevens verzoek ik u om gehoord te worden indien u voornemens bent mijn bezwaar (gedeeltelijk) af te wijzen.",
      "",
      "Met vriendelijke groet,",
      "",
      "{{fullName}}",
    ].join("\n"),
    summary: "Pro-forma bezwaarschrift bij de Nederlandse Belastingdienst tegen de aanslag inkomstenbelasting 2025.",
  },
  {
    id: "nl-uitstel-betaling",
    country: "NL",
    category: "tax",
    name: {
      nl: "Verzoek uitstel van betaling (NL)",
      de: "Antrag auf Zahlungsaufschub (Niederlande)",
    },
    description: {
      nl: "Vraag kort uitstel of een betalingsregeling aan bij de Belastingdienst of een andere schuldeiser.",
      de: "Kurzen Zahlungsaufschub oder Ratenzahlung beim Belastingdienst bzw. Gläubiger beantragen.",
    },
    recommendedRegistered: false,
    defaultRecipient: {
      name: "Belastingdienst Invordering",
      line1: "Postbus 100",
      line2: "6400 AC Heerlen",
    },
    reference: "BSN: {{bsn}}",
    subject: "Verzoek om uitstel van betaling / betalingsregeling",
    body: [
      "Geachte heer/mevrouw,",
      "",
      "Hierbij verzoek ik u vriendelijk om vier maanden uitstel van betaling voor de aanslag met betalingskenmerk [betalingskenmerk] ter hoogte van € [bedrag].",
      "",
      "Door tijdelijke schommelingen in mijn inkomsten ben ik op dit moment niet in staat het volledige bedrag ineens te voldoen. Ik verwacht het openstaande bedrag uiterlijk op [datum] volledig te kunnen betalen, of desgewenst in gelijke maandelijkse termijnen.",
      "",
      "Graag ontvang ik een schriftelijke bevestiging van uw besluit.",
      "",
      "Met vriendelijke groet,",
      "",
      "{{fullName}}",
    ].join("\n"),
    summary: "Formeel verzoek om 4 maanden uitstel van betaling of een betalingsregeling.",
  },
  {
    id: "nl-herziening-toeslagen",
    country: "NL",
    category: "benefits",
    name: {
      nl: "Herziening zorg- of kinderopvangtoeslag",
      de: "Überprüfung niederländischer Zulagen (Toeslagen)",
    },
    description: {
      nl: "Geef een gewijzigd (buitenlands) toetsingsinkomen of situatie schriftelijk door aan Dienst Toeslagen.",
      de: "Geändertes Einkommen oder Grenzgänger-Status schriftlich an Dienst Toeslagen melden.",
    },
    recommendedRegistered: false,
    defaultRecipient: {
      name: "Dienst Toeslagen",
      line1: "Postbus 4510",
      line2: "6401 JA Heerlen",
    },
    reference: "BSN: {{bsn}}",
    subject: "Verzoek om herziening toeslagen 2026",
    body: [
      "Geachte heer/mevrouw,",
      "",
      "Hierbij verzoek ik u de berekening van mijn zorgtoeslag / kinderopvangtoeslag over 2026 te herzien. Per [ingangsdatum] is mijn geschatte toetsingsinkomen gewijzigd naar € [bedrag] in verband met werkzaamheden in Duitsland / Nederland.",
      "",
      "Voor eventuele uitbetalingen kunt u gebruikmaken van rekeningnummer {{iban}}. Op verzoek stuur ik aanvullende loonstroken graag direct na.",
      "",
      "Met vriendelijke groet,",
      "",
      "{{fullName}}",
    ].join("\n"),
    summary: "Verzoek aan Dienst Toeslagen om de toeslagberekening 2026 aan te passen aan het nieuwe inkomen.",
  },
  {
    id: "nl-opzegbrief",
    country: "NL",
    category: "cancel",
    name: {
      nl: "Formele opzegbrief (NL)",
      de: "Formelle Kündigung (Niederlande)",
    },
    description: {
      nl: "Zeg een abonnement, lidmaatschap of verzekering rechtsgeldig op inclusief intrekking incasso.",
      de: "Abo, Mitgliedschaft oder Versicherung in den Niederlanden rechtsgültig kündigen.",
    },
    recommendedRegistered: true,
    defaultRecipient: {
      name: "[Naam organisatie]",
      line1: "[Straat + huisnummer / Postbus]",
      line2: "[Postcode + plaats]",
    },
    reference: "Klantnummer: {{klantnummer}}",
    subject: "Opzegging abonnement / overeenkomst",
    body: [
      "Geachte heer/mevrouw,",
      "",
      "Hierbij zeg ik mijn overeenkomst met klant- of polisnummer {{klantnummer}} op tegen de eerstvolgende mogelijke datum, met inachtneming van de geldende opzegtermijn.",
      "",
      "Daarnaast trek ik per de einddatum van de overeenkomst mijn machtiging voor automatische incasso van rekeningnummer {{iban}} in.",
      "",
      "Ik ontvang graag binnen 14 dagen een schriftelijke bevestiging van deze opzegging met vermelding van de exacte einddatum via {{email}} of per post.",
      "",
      "Met vriendelijke groet,",
      "",
      "{{fullName}}",
    ].join("\n"),
    summary: "Schriftelijke opzegging van een Nederlandse overeenkomst of verzekering met verzoek om bevestiging.",
  },
  {
    id: "nl-ingebrekestelling",
    country: "NL",
    category: "legal",
    name: {
      nl: "Ingebrekestelling (14-dagen termijn)",
      de: "Mahnung / Fristsetzung (14 Tage, NL)",
    },
    description: {
      nl: "Stel een leverancier, verhuurder of opdrachtgever officieel in gebreke met een laatste hersteltermijn.",
      de: "Offizielle Inverzugsetzung eines Anbieters oder Vermieters in den Niederlanden.",
    },
    recommendedRegistered: true,
    defaultRecipient: {
      name: "[Naam bedrijf / verhuurder]",
      line1: "[Straat + huisnummer]",
      line2: "[Postcode + plaats]",
    },
    reference: "Referentie: {{klantnummer}}",
    subject: "Ingebrekestelling – verzoek tot nakoming binnen 14 dagen",
    body: [
      "Geachte heer/mevrouw,",
      "",
      "Ondanks eerdere verzoeken heeft u tot op heden niet voldaan aan uw verplichting uit onze overeenkomst van [datum], te weten: [korte omschrijving van het gebrek of openstaande bedrag].",
      "",
      "Hierbij stel ik u nog éénmaal in de gelegenheid om binnen 14 dagen na dagtekening van deze brief alsnog volledig na te komen. Indien ik binnen deze termijn geen bevredigende oplossing of betaling op {{iban}} ontvang, bent u van rechtswege in verzuim en behoud ik mij alle verdere rechten voor.",
      "",
      "Ik vertrouw erop dat u het niet zover laat komen.",
      "",
      "Met vriendelijke groet,",
      "",
      "{{fullName}}",
    ].join("\n"),
    summary: "Aangetekende ingebrekestelling met een laatste wettelijke termijn van 14 dagen voor nakoming.",
  },
];

function findRef(profile: Profile, pattern: RegExp, fallback: string): string {
  const hit = profile.references.find((ref) => pattern.test(ref.label) && ref.value.trim().length > 0);
  return hit ? hit.value.trim() : fallback;
}

/** Fills a template's placeholders using the chosen sender/client User Knowledge profile. */
export function fillTemplate(template: LetterTemplate, profile: Profile, today: string): LetterContent {
  const isDe = template.country === "DE";
  const contactLine =
    [profile.phone.trim(), profile.email.trim()].filter(Boolean).join(isDe ? " oder " : " of ") ||
    (isDe ? "[Telefon / E-Mail]" : "[telefoon / e-mail]");

  const vars: Record<string, string> = {
    fullName: profile.fullName.trim() || (isDe ? "[Ihr Name]" : "[Uw naam]"),
    street: profile.street.trim() || (isDe ? "[Straße Nr.]" : "[Straat + nr.]"),
    postalCode: profile.postalCode.trim() || (isDe ? "[PLZ]" : "[Postcode]"),
    city: profile.city.trim() || (isDe ? "[Ort]" : "[Woonplaats]"),
    email: profile.email.trim() || "[e-mail]",
    phone: profile.phone.trim() || "[telefoon]",
    birthDate: profile.birthDate.trim() || (isDe ? "[Geburtsdatum]" : "[geboortedatum]"),
    steuerId: findRef(profile, /steuer/i, "[Steuer-ID]"),
    bsn: findRef(profile, /bsn/i, "[BSN]"),
    iban: findRef(profile, /iban/i, "[IBAN]"),
    klantnummer: findRef(profile, /klant|kunden|polis|lid/i, isDe ? "[Kundennummer]" : "[klantnummer]"),
    contactLine,
    today,
  };

  const replace = (text: string) =>
    text.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => (key in vars ? vars[key] : ""));

  return {
    recipientName: template.defaultRecipient.name,
    recipientLine1: template.defaultRecipient.line1,
    recipientLine2: template.defaultRecipient.line2,
    reference: replace(template.reference),
    subject: replace(template.subject),
    body: replace(template.body),
    summary: template.summary,
  };
}

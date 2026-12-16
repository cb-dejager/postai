/**
 * Central translation dictionary (Dutch + German) and locale configuration.
 * Keys are flat and grouped by area. Add a key here in BOTH languages.
 * Placeholders use {name} syntax, e.g. t("dash.greeting", { name: "Jan" }).
 */

import { agendaMessages } from "./agenda";

export const LOCALES = ["nl", "de"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "nl";
export const LOCALE_COOKIE = "postai_locale";

export function isLocale(value: unknown): value is Locale {
  return value === "nl" || value === "de";
}

type Entry = { nl: string; de: string };

export const messages = {
  ...agendaMessages,
  // ── Common ────────────────────────────────────────────────
  "common.appName": { nl: "PostAI", de: "PostAI" },
  "app.offline": { nl: "Je bent offline. Opgeslagen pagina’s met persoonlijke gegevens worden niet offline bewaard.", de: "Sie sind offline. Seiten mit persönlichen Daten werden nicht offline gespeichert." },
  "common.save": { nl: "Opslaan", de: "Speichern" },
  "common.saving": { nl: "Opslaan…", de: "Speichern…" },
  "common.cancel": { nl: "Annuleren", de: "Abbrechen" },
  "common.delete": { nl: "Verwijderen", de: "Löschen" },
  "common.edit": { nl: "Bewerken", de: "Bearbeiten" },
  "common.close": { nl: "Sluiten", de: "Schließen" },
  "common.back": { nl: "Terug", de: "Zurück" },
  "common.loading": { nl: "Laden…", de: "Lädt…" },
  "common.search": { nl: "Zoeken", de: "Suchen" },
  "common.logout": { nl: "Uitloggen", de: "Abmelden" },
  "common.login": { nl: "Inloggen", de: "Anmelden" },
  "common.optional": { nl: "optioneel", de: "optional" },
  "common.required": { nl: "Verplicht", de: "Pflichtfeld" },
  "common.noResults": {
    nl: "Geen resultaten gevonden.",
    de: "Keine Ergebnisse gefunden.",
  },
  "common.print": { nl: "Afdrukken", de: "Drucken" },
  "common.downloadPdf": { nl: "Download PDF", de: "PDF herunterladen" },
  "common.retry": { nl: "Opnieuw proberen", de: "Erneut versuchen" },
  "common.country.NL": { nl: "Nederland", de: "Niederlande" },
  "common.country.DE": { nl: "Duitsland", de: "Deutschland" },
  "common.country.short.NL": { nl: "NL", de: "NL" },
  "common.country.short.DE": { nl: "DE", de: "DE" },
  "common.updatedAt": { nl: "Bijgewerkt", de: "Aktualisiert" },
  "common.actions": { nl: "Acties", de: "Aktionen" },
  "common.status": { nl: "Status", de: "Status" },
  "common.date": { nl: "Datum", de: "Datum" },
  "common.amount": { nl: "Bedrag", de: "Betrag" },
  "common.open": { nl: "Openen", de: "Öffnen" },
  "common.none": { nl: "—", de: "—" },
  "common.close_x": { nl: "Sluiten", de: "Schließen" },
  "common.demo": { nl: "Demo", de: "Demo" },
  "common.new": { nl: "Nieuw", de: "Neu" },

  // ── Errors (codes returned by the API) ───────────────────
  "err.generic": {
    nl: "Er ging iets mis. Probeer het opnieuw.",
    de: "Etwas ist schiefgegaan. Bitte versuchen Sie es erneut.",
  },
  "err.unauthorized": {
    nl: "Log eerst in om verder te gaan.",
    de: "Bitte melden Sie sich zuerst an.",
  },
  "err.invalid_credentials": {
    nl: "E-mailadres of wachtwoord klopt niet.",
    de: "E-Mail-Adresse oder Passwort ist falsch.",
  },
  "err.email_taken": {
    nl: "Er bestaat al een account met dit e-mailadres.",
    de: "Für diese E-Mail-Adresse existiert bereits ein Konto.",
  },
  "err.invalid_input": {
    nl: "Controleer de ingevulde gegevens.",
    de: "Bitte prüfen Sie Ihre Eingaben.",
  },
  "err.invalid_id": { nl: "Ongeldige verwijzing.", de: "Ungültige Referenz." },
  "err.not_found": {
    nl: "Dit item bestaat niet (meer).",
    de: "Dieser Eintrag existiert nicht (mehr).",
  },
  "err.file_required": {
    nl: "Upload eerst een foto of PDF.",
    de: "Bitte laden Sie zuerst ein Foto oder eine PDF hoch.",
  },
  "err.file_type": {
    nl: "Alleen JPG, PNG, WEBP of PDF is toegestaan.",
    de: "Nur JPG, PNG, WEBP oder PDF ist erlaubt.",
  },
  "err.file_too_large": {
    nl: "Het bestand is groter dan 10 MB.",
    de: "Die Datei ist größer als 10 MB.",
  },
  "err.ai_failed": {
    nl: "De AI kon deze brief niet verwerken. Probeer een scherpere foto.",
    de: "Die KI konnte diesen Brief nicht verarbeiten. Bitte versuchen Sie ein schärferes Foto.",
  },
  "err.ai_busy": {
    nl: "De lokale AI verwerkt al een aanvraag. Probeer het over enkele ogenblikken opnieuw.",
    de: "Die lokale KI verarbeitet bereits eine Anfrage. Bitte versuchen Sie es gleich erneut.",
  },
  "err.ollama_pdf_pages": {
    nl: "Deze lokale AI verwerkt PDF's tot en met 4 pagina's. Splits het document op en probeer het opnieuw.",
    de: "Diese lokale KI verarbeitet PDFs mit höchstens 4 Seiten. Teilen Sie das Dokument und versuchen Sie es erneut.",
  },
  "err.ollama_document_invalid": {
    nl: "De PDF of afbeelding kon niet veilig voor de lokale AI worden voorbereid. Probeer een andere scan.",
    de: "Das PDF oder Bild konnte nicht sicher für die lokale KI vorbereitet werden. Bitte versuchen Sie einen anderen Scan.",
  },
  "err.ollama_ocr_failed": {
    nl: "De lokale tekstherkenning kon te weinig tekst lezen. Probeer een scherpere scan of typ de belangrijkste gegevens over.",
    de: "Die lokale Texterkennung konnte zu wenig Text lesen. Bitte versuchen Sie einen schärferen Scan oder geben Sie die wichtigsten Angaben ein.",
  },
  "err.stirling_pdf_pages": {
    nl: "Dit document bevat te veel pagina’s om veilig voor AI voor te bereiden. Splits het document en probeer het opnieuw.",
    de: "Dieses Dokument hat zu viele Seiten, um sicher für die KI vorbereitet zu werden. Teilen Sie das Dokument und versuchen Sie es erneut.",
  },
  "err.stirling_pdf_failed": {
    nl: "Het document kon niet privé worden voorbereid. Probeer het opnieuw of upload een andere scan.",
    de: "Das Dokument konnte nicht privat vorbereitet werden. Bitte versuchen Sie es erneut oder laden Sie einen anderen Scan hoch.",
  },
  "err.provider_not_configured": {
    nl: "Deze dienst is nog niet geconfigureerd. Neem contact op met de beheerder.",
    de: "Dieser Dienst ist noch nicht konfiguriert. Bitte kontaktieren Sie den Administrator.",
  },
  "err.checkout_failed": {
    nl: "Betaling kon niet worden gestart. Probeer het later opnieuw.",
    de: "Die Zahlung konnte nicht gestartet werden. Bitte versuchen Sie es später erneut.",
  },
  "err.letter_empty": {
    nl: "De brief is nog leeg. Vul eerst een tekst in.",
    de: "Der Brief ist noch leer. Bitte ergänzen Sie zuerst den Text.",
  },
  "err.letter_already_sent": {
    nl: "Deze brief is al verzonden.",
    de: "Dieser Brief wurde bereits versendet.",
  },
  "err.order_not_cancellable": {
    nl: "Deze bestelling kan niet meer worden geannuleerd.",
    de: "Diese Bestellung kann nicht mehr storniert werden.",
  },
  "err.admin_not_configured": {
    nl: "ADMIN_PASSWORD is niet ingesteld op de server.",
    de: "ADMIN_PASSWORD ist auf dem Server nicht konfiguriert.",
  },
  "err.admin_wrong_password": {
    nl: "Onjuist admin-wachtwoord.",
    de: "Falsches Admin-Passwort.",
  },
  "err.admin_unauthorized": {
    nl: "Admin-toegang vereist.",
    de: "Admin-Zugang erforderlich.",
  },
  "err.profile_incomplete": {
    nl: "Vul je naam en adres in bij Mijn gegevens.",
    de: "Bitte ergänzen Sie Name und Adresse unter Meine Daten.",
  },
  "err.stripe_session": {
    nl: "De betaalsessie kon niet worden opgehaald.",
    de: "Die Zahlungssitzung konnte nicht abgerufen werden.",
  },
  "err.cookies_blocked": {
    nl: "Je sessie kon niet worden bevestigd. Probeer opnieuw of open PostAI in een nieuw tabblad.",
    de: "Ihre Sitzung konnte nicht bestätigt werden. Versuchen Sie es erneut oder öffnen Sie PostAI in einem neuen Tab.",
  },
  "auth.openNewTab": { nl: "Open in nieuw tabblad", de: "In neuem Tab öffnen" },

  // ── Language switcher ────────────────────────────────────
  "lang.label": { nl: "Taal", de: "Sprache" },
  "lang.nl": { nl: "Nederlands", de: "Niederländisch" },
  "lang.de": { nl: "Duits", de: "Deutsch" },

  // ── Marketing / landing ──────────────────────────────────
  "nav.howItWorks": { nl: "Hoe het werkt", de: "So funktioniert’s" },
  "nav.pricing": { nl: "Prijzen", de: "Preise" },
  "nav.login": { nl: "Inloggen", de: "Anmelden" },
  "nav.startFree": { nl: "Gratis starten", de: "Kostenlos starten" },
  "nav.toDashboard": { nl: "Naar dashboard", de: "Zum Dashboard" },
  "landing.badge": {
    nl: "Voor expats, grensarbeiders, ZZP’ers & boekhouders",
    de: "Für Expats, Grenzgänger, Selbstständige & Steuerberater",
  },
  "landing.heroTitle": {
    nl: "Nooit meer stress van Duitse of Nederlandse formulieren.",
    de: "Nie wieder Stress mit deutschen oder niederländischen Formularen.",
  },
  "landing.heroSubtitle": {
    nl: "Foto maken, AI vult in, wij doen hem op de post.",
    de: "Foto machen, KI füllt aus, wir bringen ihn zur Post.",
  },
  "landing.heroText": {
    nl: "Upload een foto of PDF van een officiële brief. Onze AI leest hem, vult je eigen gegevens in, schrijft een formeel antwoord in DIN 5008-formaat en verstuurt het per PostNL of Deutsche Post.",
    de: "Laden Sie ein Foto oder eine PDF Ihres Behördenbriefs hoch. Unsere KI liest ihn, füllt Ihre Daten ein, formuliert eine Antwort im DIN-5008-Format und versendet sie über PostNL oder die Deutsche Post.",
  },
  "landing.ctaPrimary": {
    nl: "Start je eerste brief",
    de: "Ersten Brief starten",
  },
  "landing.ctaSecondary": { nl: "Hoe werkt het?", de: "So funktioniert’s" },
  "landing.proof1": {
    nl: "AVG/DSGVO-proof opslag",
    de: "DSGVO-konforme Speicherung",
  },
  "landing.proof2": {
    nl: "Print & verzending in NL en DE",
    de: "Druck & Versand in NL und DE",
  },
  "landing.proof3": { nl: "Ook aangetekend", de: "Auch als Einschreiben" },
  "landing.previewLabel": {
    nl: "Voorbeeld: AI-antwoord",
    de: "Beispiel: KI-Antwort",
  },
  "landing.previewSubject": {
    nl: "Bezwaar tegen aanslag 2025",
    de: "Einspruch gegen Steuerbescheid 2025",
  },
  "landing.previewBody": {
    nl: "Geachte heer/mevrouw,\n\nHierbij teken ik tijdig bezwaar aan tegen de aanslag van 14 maart. De motivering stuur ik uiterlijk 30 april na.\n\nMet vriendelijke groet,\nJan de Vries",
    de: "Sehr geehrte Damen und Herren,\n\nhiermit lege ich fristgerecht Einspruch gegen den Steuerbescheid vom 14. März ein. Die Begründung reiche ich bis zum 30. April nach.\n\nMit freundlichen Grüßen\nJan de Vries",
  },
  "landing.stepsEyebrow": { nl: "Hoe het werkt", de: "So funktioniert’s" },
  "landing.stepsTitle": {
    nl: "In 3 stappen naar een verzonden brief",
    de: "In 3 Schritten zum versendeten Brief",
  },
  "landing.step1Title": {
    nl: "Foto of PDF uploaden",
    de: "Foto oder PDF hochladen",
  },
  "landing.step1Text": {
    nl: "Maak een foto van de brief of upload de PDF. Zeg in één zin wat je wilt, bijvoorbeeld “vraag uitstel van betaling”.",
    de: "Fotografieren Sie den Brief oder laden Sie das PDF hoch. Sagen Sie in einem Satz, was Sie wollen, z. B. „Bitte um Zahlungsaufschub“.",
  },
  "landing.step2Title": {
    nl: "AI leest en vult in",
    de: "KI liest und füllt aus",
  },
  "landing.step2Text": {
    nl: "De AI leest de brief, vult jouw gegevens in en schrijft een net antwoord. Jij kijkt mee in de A4-preview en past aan wat je nog wilt.",
    de: "Die KI liest den Brief, trägt Ihre Daten ein und formuliert eine höfliche Antwort. Sie sehen alles in der A4-Vorschau und ändern noch, was Sie möchten.",
  },
  "landing.step3Title": {
    nl: "Betalen, wij printen & versturen",
    de: "Bezahlen – wir drucken & versenden",
  },
  "landing.step3Text": {
    nl: "Kies standaard of aangetekend en betaal met iDEAL, PayPal, SEPA of creditcard. Wij printen, vouwen en versturen — jij hoeft niets meer te doen.",
    de: "Wählen Sie Standard oder Einschreiben und zahlen Sie per iDEAL, PayPal, SEPA oder Kreditkarte. Wir drucken, falzen und versenden — mehr ist nicht zu tun.",
  },
  "landing.audienceTitle": {
    nl: "Gemaakt voor wie met twee landen leeft",
    de: "Gemacht für alle, die zwischen zwei Ländern leben",
  },
  "landing.aud1Title": { nl: "Expats", de: "Expats" },
  "landing.aud1Text": {
    nl: "Belasting, verzekering en gemeente in een nieuw land, zonder taalbarrière.",
    de: "Steuer, Versicherung und Behörden im neuen Land – ohne Sprachbarriere.",
  },
  "landing.aud2Title": { nl: "Grensarbeiders", de: "Grenzgänger" },
  "landing.aud2Text": {
    nl: "Dubbele belasting, pensioen en zorgverzekering tussen NL en DE.",
    de: "Doppelbesteuerung, Rente und Krankenversicherung zwischen NL und DE.",
  },
  "landing.aud3Title": {
    nl: "Boekhouders & steueradviseurs",
    de: "Buchhalter & Steuerberater",
  },
  "landing.aud3Text": {
    nl: "Brieven voor cliënten sneller opstellen en versturen, desgewenst aangetekend.",
    de: "Mandantenbriefe schneller erstellen und versenden – auf Wunsch eingeschrieben.",
  },
  "landing.aud4Title": {
    nl: "ZZP’ers & kleine bedrijven",
    de: "Selbstständige & Kleinunternehmen",
  },
  "landing.aud4Text": {
    nl: "Bezwaren, aanmaningen en correspondentie afhandelen zonder administratieve rompslomp.",
    de: "Einsprüche, Mahnungen und Korrespondenz ohne Verwaltungsaufwand.",
  },
  "landing.pricingEyebrow": { nl: "Prijzen", de: "Preise" },
  "landing.pricingTitle": {
    nl: "Transparante prijzen, geen verrassingen",
    de: "Transparente Preise, keine Überraschungen",
  },
  "landing.pricingSubtitle": {
    nl: "Betaal per brief of kies het Pro-abonnement als je regelmatig post verstuurt.",
    de: "Zahlen Sie pro Brief oder wählen Sie das Pro-Abo bei regelmäßigem Versand.",
  },
  "landing.planStandardName": { nl: "Standaard brief", de: "Standardbrief" },
  "landing.planStandardDesc": {
    nl: "A4 geprint, in C6/5-envelop met vensterfolie, verstuurd via PostNL (NL) of Deutsche Post (DE).",
    de: "A4 gedruckt, im C6/5-Fensterkuvert, versendet über PostNL (NL) oder Deutsche Post (DE).",
  },
  "landing.planRegisteredName": { nl: "Aangetekend", de: "Einschreiben" },
  "landing.planRegisteredDesc": {
    nl: "Dezelfde brief, met track & trace en handtekening bij aflevering.",
    de: "Derselbe Brief, mit Sendungsverfolgung und Empfangsbestätigung.",
  },
  "landing.planProName": { nl: "Pro-abonnement", de: "Pro-Abo" },
  "landing.planProDesc": {
    nl: "Onbeperkt brieven klaarzetten, voorrang bij het printen en opgeslagen ontvangers.",
    de: "Unbegrenzt Briefe vorbereiten, Vorrang beim Drucken und gespeicherte Empfänger.",
  },
  "landing.perLetter": { nl: "per brief", de: "pro Brief" },
  "landing.perMonth": { nl: "per maand", de: "pro Monat" },
  "landing.popular": { nl: "Meest gekozen", de: "Beliebteste Wahl" },
  "landing.planCta": { nl: "Kies standaard", de: "Standard wählen" },
  "landing.planRegisteredCta": {
    nl: "Kies aangetekend",
    de: "Einschreiben wählen",
  },
  "landing.planProCta": { nl: "Start Pro", de: "Pro starten" },
  "landing.vat": { nl: "Inclusief btw", de: "Inkl. MwSt." },
  "landing.ctaTitle": {
    nl: "Welke brief ligt er nu bij jou op tafel?",
    de: "Welcher Brief liegt bei Ihnen noch auf dem Tisch?",
  },
  "landing.ctaText": {
    nl: "Upload ‘m en zie binnen een minuut wat PostAI ervan maakt. Gratis te proberen, zonder creditcard.",
    de: "Laden Sie ihn hoch und sehen Sie in einer Minute, was PostAI daraus macht. Kostenlos testen, ohne Kreditkarte.",
  },
  "landing.stat1": {
    nl: "minuten tot klaar antwoord",
    de: "Minuten bis zur fertigen Antwort",
  },
  "landing.stat2": { nl: "DIN 5008-formaat", de: "DIN-5008-Format" },
  "landing.stat3": { nl: "betaalmethoden", de: "Zahlungsmethoden" },
  "landing.featAi": {
    nl: "AI-antwoord in DIN 5008-formaat",
    de: "KI-Antwort im DIN-5008-Format",
  },
  "landing.featWindow": {
    nl: "Klaar voor C6/5-vensterenvelop",
    de: "Passend für C6/5-Fensterkuvert",
  },
  "landing.featPay": {
    nl: "Betalen met iDEAL, PayPal, SEPA of creditcard",
    de: "Zahlung per iDEAL, PayPal, SEPA oder Kreditkarte",
  },
  "landing.featRegistered": {
    nl: "Aflevering met handtekening",
    de: "Zustellung mit Unterschrift",
  },
  "landing.featTrack": {
    nl: "Track & trace-code bij verzending",
    de: "Sendungsnummer zur Verfolgung",
  },
  "landing.featPro": {
    nl: "Onbeperkt brieven klaarzetten",
    de: "Unbegrenzt Briefe vorbereiten",
  },
  "landing.featPriority": {
    nl: "Voorrang bij het printen",
    de: "Vorrang beim Drucken",
  },
  "landing.featAddress": {
    nl: "Opgeslagen ontvangers & profiel",
    de: "Gespeicherte Empfänger & Profil",
  },
  "privacy.title": {
    nl: "Jouw privacy, volgens AVG/DSGVO",
    de: "Ihre Privatsphäre, nach DSGVO",
  },
  "privacy.text": {
    nl: "Je persoonlijke profiel blijft in deze browser, tenzij je het naar je afzenderprofielen kopieert. Voor documentvoorbereiding verwerkt de private Stirling-PDF-service van PostAI je upload tijdelijk; we bewaren de scan niet als apart bestand. Bij AI-analyse gaat het document met de gekozen profielgegevens naar de geconfigureerde AI-provider. Opgeslagen brieven en bestellingen kunnen wel persoonsgegevens bevatten.",
    de: "Ihr persönliches Profil bleibt in diesem Browser, außer Sie kopieren es in Ihre Absenderprofile. Zur Dokumentvorbereitung verarbeitet der private Stirling-PDF-Dienst von PostAI Ihre Datei vorübergehend; wir speichern den Scan nicht als separate Datei. Bei der KI-Analyse wird das Dokument mit den gewählten Profildaten an den konfigurierten KI-Anbieter übermittelt. Gespeicherte Briefe und Bestellungen können personenbezogene Daten enthalten.",
  },
  "privacy.accept": { nl: "Begrepen", de: "Verstanden" },
  "footer.text": {
    nl: "© {year} PostAI · Alle rechten voorbehouden",
    de: "© {year} PostAI · Alle Rechte vorbehalten",
  },
  "footer.privacy": { nl: "Privacy", de: "Datenschutz" },
  "footer.terms": { nl: "Voorwaarden", de: "AGB" },
  "footer.imprint": { nl: "Colofon", de: "Impressum" },

  // ── Auth ─────────────────────────────────────────────────
  "auth.loginTitle": { nl: "Welkom terug", de: "Willkommen zurück" },
  "auth.registerTitle": {
    nl: "Maak je account aan",
    de: "Erstellen Sie Ihr Konto",
  },
  "auth.loginSubtitle": {
    nl: "Log in om je brieven, ontvangers en verzendingen te beheren.",
    de: "Melden Sie sich an, um Briefe, Empfänger und Versendungen zu verwalten.",
  },
  "auth.registerSubtitle": {
    nl: "Gratis en binnen een minuut klaar. Je betaalt alleen per verzonden brief.",
    de: "Kostenlos und in einer Minute startklar. Sie zahlen nur pro versendetem Brief.",
  },
  "auth.name": { nl: "Volledige naam", de: "Vollständiger Name" },
  "auth.email": { nl: "E-mailadres", de: "E-Mail-Adresse" },
  "auth.password": { nl: "Wachtwoord", de: "Passwort" },
  "auth.passwordHint": {
    nl: "Minimaal 8 tekens.",
    de: "Mindestens 8 Zeichen.",
  },
  "auth.submitLogin": { nl: "Inloggen", de: "Anmelden" },
  "auth.submitRegister": { nl: "Account aanmaken", de: "Konto erstellen" },
  "auth.noAccount": { nl: "Nog geen account?", de: "Noch kein Konto?" },
  "auth.hasAccount": { nl: "Al een account?", de: "Bereits registriert?" },
  "auth.switchToRegister": {
    nl: "Registreer je gratis",
    de: "Jetzt kostenlos registrieren",
  },
  "auth.switchToLogin": { nl: "Log in", de: "Jetzt anmelden" },
  "auth.demoButton": { nl: "Probeer de demo", de: "Demo ausprobieren" },
  "auth.demoHint": {
    nl: "Demo-account: demo@postai.app · wachtwoord demo1234",
    de: "Demo-Konto: demo@postai.app · Passwort demo1234",
  },
  "auth.terms": {
    nl: "Door te registreren ga je akkoord met onze voorwaarden en privacyverklaring (AVG/DSGVO).",
    de: "Mit der Registrierung akzeptieren Sie unsere AGB und Datenschutzerklärung (DSGVO).",
  },
  "auth.backHome": {
    nl: "Terug naar de startpagina",
    de: "Zurück zur Startseite",
  },
  "auth.or": { nl: "of", de: "oder" },

  // ── App shell / navigation ───────────────────────────────
  "nav.dashboard": { nl: "Dashboard", de: "Dashboard" },
  "nav.generator": { nl: "Nieuwe brief", de: "Neuer Brief" },
  "nav.letters": { nl: "Mijn brieven", de: "Meine Briefe" },
  "nav.contacts": { nl: "Ontvangers", de: "Empfänger" },
  "nav.orders": { nl: "Verzendingen", de: "Versendungen" },
  "nav.profile": { nl: "Mijn gegevens", de: "Meine Daten" },
  "nav.report": { nl: "Probleem melden", de: "Problem melden" },
  // ── Problem reporting (Fase 4) ───────────────────────────
  "report.title": { nl: "Probleem melden", de: "Problem melden" },
  "report.lead": {
    nl: "Loop je vast of werkt iets niet? Laat het ons weten — het liefst met een screenshot erbij.",
    de: "Läuft etwas fest oder funktioniert etwas nicht? Lassen Sie es uns wissen – am besten mit einem Screenshot.",
  },
  "report.subject": { nl: "Onderwerp", de: "Betreff" },
  "report.category": { nl: "Categorie", de: "Kategorie" },
  "report.description": { nl: "Wat gaat er mis?", de: "Was ist passiert?" },
  "report.descriptionHint": {
    nl: "Omschrijf wat je deed en wat je verwachtte.",
    de: "Beschreiben Sie, was Sie getan haben und was Sie erwartet haben.",
  },
  "report.priority": { nl: "Prioriteit", de: "Priorität" },
  "report.attachment": { nl: "Bijlage (optioneel)", de: "Anhang (optional)" },
  "report.attachmentHint": {
    nl: "Screenshot of pdf, maximaal 1 MB.",
    de: "Screenshot oder PDF, maximal 1 MB.",
  },
  "report.submit": { nl: "Melding versturen", de: "Meldung senden" },
  "report.created": {
    nl: "Bedankt! Je melding is verstuurd.",
    de: "Danke! Ihre Meldung wurde gesendet.",
  },
  "report.listTitle": { nl: "Jouw meldingen", de: "Ihre Meldungen" },
  "report.empty": {
    nl: "Nog geen meldingen. Loop je ergens op vast? Meld het hierboven.",
    de: "Noch keine Meldungen. Stoßen Sie irgendwo an? Melden Sie es oben.",
  },
  "report.page": { nl: "Pagina", de: "Seite" },
  "report.attachmentDl": {
    nl: "Bijlage downloaden",
    de: "Anhang herunterladen",
  },
  "report.stNew": { nl: "Nieuw", de: "Neu" },
  "report.stInProgress": { nl: "In behandeling", de: "In Bearbeitung" },
  "report.stResolved": { nl: "Opgelost", de: "Aufgelöst" },
  "report.stClosed": { nl: "Gesloten", de: "Geschlossen" },
  "report.catBug": { nl: "Fout", de: "Fehler" },
  "report.catImprovement": { nl: "Verbetering", de: "Verbesserung" },
  "report.catAccount": { nl: "Account", de: "Account" },
  "report.catPayment": { nl: "Betaling", de: "Zahlung" },
  "report.catOther": { nl: "Overig", de: "Sonstiges" },
  "report.prLow": { nl: "Laag", de: "Niedrig" },
  "report.prNormal": { nl: "Normaal", de: "Normal" },
  "report.prHigh": { nl: "Hoog", de: "Hoch" },
  "nav.admin": { nl: "Admin print-dashboard", de: "Admin-Druckzentrum" },
  "nav.sectionMain": { nl: "Werkruimte", de: "Arbeitsbereich" },
  "nav.sectionAdmin": { nl: "Beheer", de: "Verwaltung" },
  "nav.openMenu": { nl: "Menu openen", de: "Menü öffnen" },
  "nav.closeMenu": { nl: "Menu sluiten", de: "Menü schließen" },
  "nav.planFree": { nl: "Gratis plan", de: "Gratis-Tarif" },
  "nav.planPro": { nl: "Pro-abonnement", de: "Pro-Abo" },
  "nav.upgrade": { nl: "Upgrade naar Pro", de: "Auf Pro upgraden" },

  // ── Dashboard ────────────────────────────────────────────
  "dash.greeting": { nl: "Hallo, {name}", de: "Hallo, {name}" },
  "dash.subtitle": {
    nl: "Al je brieven, verzendingen en openstaande acties in één overzicht.",
    de: "Alle Briefe, Versendungen und offenen Aufgaben auf einen Blick.",
  },
  "dash.statLetters": { nl: "Brieven totaal", de: "Briefe gesamt" },
  "dash.statDrafts": { nl: "Concepten", de: "Entwürfe" },
  "dash.statInTransit": { nl: "In verwerking", de: "In Bearbeitung" },
  "dash.statSent": { nl: "Verzonden", de: "Versendet" },
  "dash.quickNew": { nl: "Nieuwe brief maken", de: "Neuen Brief erstellen" },
  "dash.quickNewText": {
    nl: "Foto of PDF uploaden en laten beantwoorden.",
    de: "Foto oder PDF hochladen und beantworten lassen.",
  },
  "dash.quickContact": {
    nl: "Ontvanger toevoegen",
    de: "Empfänger hinzufügen",
  },
  "dash.quickContactText": {
    nl: "Sla vaak gebruikte adressen op om sneller een brief te maken.",
    de: "Speichern Sie häufig verwendete Adressen für Ihre nächsten Briefe.",
  },
  "dash.recentLetters": { nl: "Recente brieven", de: "Neueste Briefe" },
  "dash.recentOrders": {
    nl: "Recente verzendingen",
    de: "Neueste Versendungen",
  },
  "dash.viewAll": { nl: "Alles bekijken", de: "Alle anzeigen" },
  "dash.profileReminder": {
    nl: "Je bekijkt de gedeelde demo. Gebruik hier alleen voorbeeldgegevens.",
    de: "Sie nutzen die gemeinsame Demo. Bitte verwenden Sie nur Beispieldaten.",
  },
  "dash.profileCta": { nl: "Gegevens invullen", de: "Daten eintragen" },
  "dash.tipTitle": { nl: "Tip", de: "Tipp" },
  "dash.tipText": {
    nl: "Sla terugkerende instanties op als ontvanger. Dan vult de AI het adres automatisch in.",
    de: "Speichern Sie wiederkehrende Behörden als Empfänger. Die KI füllt die Adresse dann automatisch aus.",
  },

  // ── Letters ──────────────────────────────────────────────
  "letters.title": { nl: "Mijn brieven", de: "Meine Briefe" },
  "letters.subtitle": {
    nl: "Alle concepten, klaargezette en verzonden brieven.",
    de: "Alle Entwürfe, vorbereiteten und versendeten Briefe.",
  },
  "letters.searchPlaceholder": {
    nl: "Zoek op titel, onderwerp of ontvanger…",
    de: "Nach Titel, Betreff oder Empfänger suchen…",
  },
  "letters.filterAll": { nl: "Alle", de: "Alle" },
  "letters.empty": { nl: "Nog geen brieven", de: "Noch keine Briefe" },
  "letters.emptyText": {
    nl: "Maak je eerste brief met de AI-generator. Foto maken, AI vult in, wij versturen.",
    de: "Erstellen Sie Ihren ersten Brief mit dem KI-Generator. Foto machen, KI füllt aus, wir versenden.",
  },
  "letters.untitled": { nl: "Naamloze brief", de: "Unbenannter Brief" },
  "letters.colLetter": { nl: "Brief", de: "Brief" },
  "letters.colRecipient": { nl: "Ontvanger", de: "Empfänger" },
  "letters.colStatus": { nl: "Status", de: "Status" },
  "letters.colUpdated": { nl: "Bijgewerkt", de: "Aktualisiert" },
  "letters.deleteTitle": { nl: "Brief verwijderen?", de: "Brief löschen?" },
  "letters.deleteText": {
    nl: "Deze brief wordt definitief verwijderd. Bestaande bestellingen blijven bewaard.",
    de: "Dieser Brief wird endgültig gelöscht. Bestehende Bestellungen bleiben erhalten.",
  },
  "letters.deleted": { nl: "Brief verwijderd", de: "Brief gelöscht" },
  "letters.created": { nl: "Concept opgeslagen", de: "Entwurf gespeichert" },
  "letters.saved": {
    nl: "Wijzigingen opgeslagen",
    de: "Änderungen gespeichert",
  },
  "letters.markReady": {
    nl: "Markeer als klaar",
    de: "Als versandbereit markieren",
  },
  "letters.markedReady": {
    nl: "Brief is klaar voor verzending",
    de: "Brief ist versandbereit",
  },
  "letters.order": { nl: "Verzenden", de: "Versenden" },
  "letters.backToList": {
    nl: "Terug naar mijn brieven",
    de: "Zurück zu meinen Briefen",
  },
  "letters.unsaved": {
    nl: "Niet-opgeslagen wijzigingen",
    de: "Ungespeicherte Änderungen",
  },
  "letters.sourceLabel": { nl: "Bronbestand", de: "Quelldatei" },
  "letters.instructionLabel": { nl: "Jouw instructie", de: "Ihre Anweisung" },
  "letters.summaryLabel": {
    nl: "Samenvatting van het origineel",
    de: "Zusammenfassung des Originals",
  },
  "letters.noSource": { nl: "Handmatig opgesteld", de: "Manuell erstellt" },
  "letters.notFound": { nl: "Brief niet gevonden", de: "Brief nicht gefunden" },
  "letters.statusDraft": { nl: "Concept", de: "Entwurf" },
  "letters.statusReady": { nl: "Klaar voor verzending", de: "Versandbereit" },
  "letters.statusOrdered": { nl: "Besteld", de: "Bestellt" },
  "letters.statusSent": { nl: "Verzonden", de: "Versendet" },
  "letters.lastEdited": { nl: "Laatst bewerkt", de: "Zuletzt bearbeitet" },
  "letters.reviewTitle": {
    nl: "Controleer en pas aan",
    de: "Prüfen und anpassen",
  },
  "letters.reviewText": {
    nl: "Alle velden zijn bewerkbaar. De preview past zich direct aan.",
    de: "Alle Felder sind bearbeitbar. Die Vorschau passt sich sofort an.",
  },

  // ── Fields ───────────────────────────────────────────────
  "field.recipientName": { nl: "Naam ontvanger", de: "Name des Empfängers" },
  "field.recipientLine1": {
    nl: "Straat + huisnummer",
    de: "Straße + Hausnummer",
  },
  "field.recipientLine2": { nl: "Postcode + plaats", de: "PLZ + Ort" },
  "field.recipientAddress": { nl: "Adres ontvanger", de: "Adresse des Empfängers" },
  "field.recipientEdit": { nl: "Adres bewerken", de: "Adresse bearbeiten" },
  "field.recipientAddressEmpty": {
    nl: "Nog geen adres. Tik op het potlood om het in te vullen.",
    de: "Noch keine Adresse. Tippen Sie auf den Stift, um sie einzutragen.",
  },
  "field.recipientAddressPlaceholder": {
    nl: "Naam\nStraat 12\n1234 AB Plaats",
    de: "Name\nMusterstraße 12\n12345 Berlin",
  },
  "field.recipientAddressHint": {
    nl: "Typ of plak het volledige adres — naam, straat en postcode/plaats. Nederlandse en Duitse adressen worden herkend en ingedeeld.",
    de: "Adresse eingeben oder einfügen — Name, Straße und PLZ/Ort. Niederländische und deutsche Adressen werden erkannt und zugeordnet.",
  },
  "field.reference": { nl: "Referentie / kenmerk", de: "Referenz / Zeichen" },
  "field.subject": { nl: "Onderwerp", de: "Betreff" },
  "field.body": { nl: "Brieftekst", de: "Brieftext" },
  "field.title": { nl: "Titel (intern)", de: "Titel (intern)" },
  "field.summary": { nl: "Samenvatting", de: "Zusammenfassung" },
  "field.fullName": { nl: "Volledige naam", de: "Vollständiger Name" },
  "field.street": { nl: "Straat + huisnummer", de: "Straße + Hausnummer" },
  "field.postalCode": { nl: "Postcode", de: "PLZ" },
  "field.city": { nl: "Woonplaats", de: "Wohnort" },
  "field.country": { nl: "Land", de: "Land" },
  "field.email": { nl: "E-mailadres", de: "E-Mail-Adresse" },
  "field.phone": { nl: "Telefoon", de: "Telefon" },
  "field.birthDate": { nl: "Geboortedatum", de: "Geburtsdatum" },
  "field.category": { nl: "Categorie", de: "Kategorie" },
  "field.notes": { nl: "Notities", de: "Notizen" },
  "field.charCount": { nl: "{count} tekens", de: "{count} Zeichen" },

  // ── Generator ────────────────────────────────────────────
  "gen.title": { nl: "AI-briefgenerator", de: "KI-Briefgenerator" },
  "gen.subtitle": {
    nl: "Upload je brief, laat de AI hem lezen en controleer het antwoord in DIN 5008-formaat.",
    de: "Brief hochladen, von der KI lesen lassen und die Antwort im DIN-5008-Format prüfen.",
  },
  "gen.stepUpload": { nl: "Upload", de: "Upload" },
  "gen.stepAnalyze": { nl: "AI-analyse", de: "KI-Analyse" },
  "gen.stepReview": { nl: "Controle & print", de: "Prüfung & Druck" },
  "gen.dropTitle": {
    nl: "Sleep je foto of PDF hierheen",
    de: "Foto oder PDF hierher ziehen",
  },
  "gen.dropText": {
    nl: "Of klik om te kiezen · JPG, PNG, WEBP of PDF tot 10 MB",
    de: "Oder Datei auswählen · JPG, PNG, WEBP oder PDF bis 10 MB",
  },
  "gen.tipPhoto": {
    nl: "Tip: fotografeer de hele brief bij daglicht.",
    de: "Tipp: Fotografieren Sie den ganzen Brief bei Tageslicht.",
  },
  "gen.selectedFile": { nl: "Geselecteerd: {name}", de: "Ausgewählt: {name}" },
  "gen.removeFile": { nl: "Bestand verwijderen", de: "Datei entfernen" },
  "gen.instructionLabel": {
    nl: "Wat wil je met deze brief bereiken?",
    de: "Was möchten Sie mit diesem Brief erreichen?",
  },
  "gen.instructionPlaceholder": {
    nl: "bijv. “Zeg dit contract op per 1 september” of “Vraag uitstel van betaling”",
    de: "z. B. „Vertrag zum 1. September kündigen“ oder „Bitte um Zahlungsaufschub“",
  },
  "gen.contactLabel": {
    nl: "Ontvanger uit je lijst (optioneel)",
    de: "Empfänger aus Ihrer Liste (optional)",
  },
  "gen.contactNone": {
    nl: "Geen — de AI bepaalt de ontvanger",
    de: "Keiner – die KI ermittelt den Empfänger",
  },
  "gen.analyze": { nl: "Analyseer met AI", de: "Mit KI analysieren" },
  "gen.analyzing": {
    nl: "AI leest je brief…",
    de: "Die KI liest Ihren Brief…",
  },
  "gen.stepRead": { nl: "Document lezen", de: "Dokument lesen" },
  "gen.stepProfile": {
    nl: "Profielgegevens koppelen",
    de: "Profildaten einbinden",
  },
  "gen.stepDraft": {
    nl: "Antwoord opstellen in DIN 5008",
    de: "Antwort im DIN-5008-Format formulieren",
  },
  "gen.demoBanner": {
    nl: "Voorbeeldmodus: dit is een voorbeeldantwoord. Je upload is niet door AI uitgelezen.",
    de: "Beispielmodus: Dies ist eine Musterantwort. Ihre Datei wurde nicht von der KI analysiert.",
  },
  "gen.welcomeKicker": { nl: "Nieuw document", de: "Neues Dokument" },
  "gen.nextResult": {
    nl: "Volgende: resultaat controleren",
    de: "Weiter: Ergebnis prüfen",
  },
  "gen.welcomeTitle": { nl: "Wat wil je doen?", de: "Was möchten Sie tun?" },
  "gen.welcomeSub": {
    nl: "Kies wat je vandaag wilt maken. Je stapt daarna stap voor stap door het proces heen.",
    de: "Wählen Sie, was Sie heute erstellen möchten. Danach gehen Sie Schritt für Schritt durch den Prozess.",
  },
  "gen.welcomeLetter": { nl: "Brief versturen", de: "Brief verschicken" },
  "gen.welcomeLetterDesc": {
    nl: "De AI schrijft je brief op maat; jij kiest de ontvanger, de verzending en de betaling.",
    de: "Die KI schreibt Ihren Brief individuell; Sie wählen Empfänger, Versand und Bezahlung.",
  },
  "gen.welcomeForm": { nl: "Formulier invullen", de: "Formular ausfüllen" },
  "gen.welcomeFormDesc": {
    nl: "Upload een formulier of kies een voorbeeld — wij vullen je gegevens netjes in.",
    de: "Formular hochladen oder ein Beispiel wählen — wir füllen Ihre Daten sauber ein.",
  },
  "gen.profileMissing": {
    nl: "Je profiel is nog niet compleet. Vul je naam en adres in bij Mijn gegevens.",
    de: "Ihr Profil ist noch unvollständig. Ergänzen Sie Name und Adresse unter Meine Daten.",
  },
  "gen.profileLink": { nl: "Naar Mijn gegevens", de: "Zu Meine Daten" },
  "gen.prevPage": { nl: "Vorige pagina", de: "Vorherige Seite" },
  "gen.nextPage": { nl: "Volgende pagina", de: "Nächste Seite" },
  "gen.pageOf": {
    nl: "Pagina {page} van {total}",
    de: "Seite {page} von {total}",
  },
  "gen.addressTooLong": {
    nl: "Het adres past niet in het envelopvenster. Kort het adres in voordat je print.",
    de: "Die Adresse passt nicht in das Umschlagfenster. Bitte vor dem Druck kürzen.",
  },
  "gen.previewTitle": { nl: "Live DIN A4-preview", de: "Live-Vorschau DIN A4" },
  "gen.windowHint": {
    nl: "Vensterzone C6/5: 20 mm links, 45 mm van boven",
    de: "Sichtfenster C6/5: 20 mm links, 45 mm von oben",
  },
  "gen.tooLong": {
    nl: "Let op: de brief is erg lang en past mogelijk niet op één A4-pagina.",
    de: "Achtung: Der Brief ist sehr lang und passt womöglich nicht auf eine DIN-A4-Seite.",
  },
  "gen.saveDraft": { nl: "Opslaan als concept", de: "Als Entwurf speichern" },
  "gen.update": { nl: "Bijwerken", de: "Aktualisieren" },
  "gen.generatePdf": {
    nl: "Genereer Print-klare PDF",
    de: "Druckfertige PDF erzeugen",
  },
  "gen.printNow": { nl: "Direct afdrukken", de: "Direkt drucken" },
  "gen.orderNow": {
    nl: "Naar verzending & betaling",
    de: "Zu Versand & Zahlung",
  },
  "gen.restart": { nl: "Nieuwe brief starten", de: "Neuen Brief starten" },
  "gen.back": { nl: "Terug naar upload", de: "Zurück zum Upload" },
  "gen.pdfReady": { nl: "PDF gedownload", de: "PDF heruntergeladen" },
  "gen.analysisDone": {
    nl: "Analyse voltooid — controleer het antwoord.",
    de: "Analyse abgeschlossen – bitte prüfen Sie die Antwort.",
  },
  "gen.lastStepHint": {
    nl: "Print of verstuur de brief rechtstreeks vanuit deze stap.",
    de: "Drucken oder versenden Sie den Brief direkt aus diesem Schritt.",
  },

  // ── Profile ──────────────────────────────────────────────
  "prof.title": { nl: "Mijn gegevens", de: "Meine Daten" },
  "prof.subtitle": {
    nl: "Dit zijn je afzendergegevens. PostAI gebruikt ze om je brieven in te vullen.",
    de: "PostAI verwendet diese Absenderdaten, um Ihre Briefe auszufüllen.",
  },
  "prof.sampleBanner": {
    nl: "Je gebruikt een demoaccount. Vul hier alleen voorbeeldgegevens in.",
    de: "Sie verwenden ein Demokonto. Bitte verwenden Sie nur Beispieldaten.",
  },
  "prof.sectionPersonal": {
    nl: "Persoonlijke gegevens",
    de: "Persönliche Daten",
  },
  "prof.sectionAddress": { nl: "Adres", de: "Adresse" },
  "prof.sectionContact": { nl: "Contact", de: "Kontakt" },
  "prof.sectionReferences": {
    nl: "Klantnummers & referenties",
    de: "Kundennummern & Referenzen",
  },
  "prof.referencesHint": {
    nl: "Vrije velden voor bijvoorbeeld Steuer-ID, BSN, IBAN of polisnummer.",
    de: "Freie Felder, z. B. für Steuer-ID, BSN, IBAN oder Versicherungsnummer.",
  },
  "prof.refLabel": { nl: "Veldnaam", de: "Feldname" },
  "prof.refValue": { nl: "Waarde", de: "Wert" },
  "prof.refAdd": { nl: "Veld toevoegen", de: "Feld hinzufügen" },
  "prof.refRemove": { nl: "Veld verwijderen", de: "Feld entfernen" },
  "prof.refEmpty": {
    nl: "Nog geen referenties. Voeg bijvoorbeeld je Steuer-ID of klantnummer toe.",
    de: "Noch keine Referenzen. Fügen Sie z. B. Ihre Steuer-ID oder Kundennummer hinzu.",
  },
  "prof.saved": {
    nl: "Gegevens opgeslagen op dit apparaat",
    de: "Daten auf diesem Gerät gespeichert",
  },
  "prof.reset": { nl: "Alle gegevens wissen", de: "Alle Daten löschen" },
  "prof.resetConfirm": {
    nl: "Alle profielgegevens op dit apparaat verwijderen?",
    de: "Alle Profildaten auf diesem Gerät löschen?",
  },
  "prof.resetDone": { nl: "Profiel gewist", de: "Profil gelöscht" },
  "prof.storageNote": {
    nl: "Je persoonlijke profiel blijft in deze browser.",
    de: "Ihr persönliches Profil bleibt in diesem Browser.",
  },
  "prof.incomplete": {
    nl: "Naam en adres zijn nodig voor een correcte brief.",
    de: "Name und Adresse werden für einen korrekten Brief benötigt.",
  },
  "prof.privacyTitle": { nl: "Privacy & AVG/DSGVO", de: "Datenschutz & DSGVO" },
  "prof.privacyText": {
    nl: "Je gegevens worden alleen gebruikt om je brief op te stellen en te versturen en worden nooit verkocht. Je kunt ze altijd inzien, wijzigen of wissen. Gevoelige nummers (BSN, Steuer-ID, IBAN) worden alleen gebruikt als je brief dat vraagt.",
    de: "Ihre Daten werden ausschließlich für Erstellung und Versand Ihres Briefs verwendet und nie verkauft. Sie können sie jederzeit einsehen, ändern oder löschen. Sensible Nummern (BSN, Steuer-ID, IBAN) werden nur verwendet, wenn Ihr Brief dies verlangt.",
  },
  "prof.privacyLink": {
    nl: "Lees de privacyverklaring",
    de: "Datenschutzerklärung lesen",
  },

  // ── Contacts ─────────────────────────────────────────────
  "contacts.title": { nl: "Ontvangers", de: "Empfänger" },
  "contacts.subtitle": {
    nl: "Instanties zoals de Belastingdienst, het Finanzamt, je zorgverzekeraar of werkgever.",
    de: "Behörden wie Finanzamt, Krankenkasse, Rentenversicherung oder Arbeitgeber.",
  },
  "contacts.add": { nl: "Ontvanger toevoegen", de: "Empfänger hinzufügen" },
  "contacts.newTitle": { nl: "Nieuwe ontvanger", de: "Neuer Empfänger" },
  "contacts.editTitle": {
    nl: "Ontvanger bewerken",
    de: "Empfänger bearbeiten",
  },
  "contacts.empty": { nl: "Nog geen ontvangers", de: "Noch keine Empfänger" },
  "contacts.emptyText": {
    nl: "Sla instanties op om brieven sneller te maken. De AI gebruikt het adres automatisch.",
    de: "Speichern Sie Behörden, um Briefe schneller zu erstellen. Die KI übernimmt die Adresse automatisch.",
  },
  "contacts.created": {
    nl: "Ontvanger toegevoegd",
    de: "Empfänger hinzugefügt",
  },
  "contacts.updated": {
    nl: "Ontvanger bijgewerkt",
    de: "Empfänger aktualisiert",
  },
  "contacts.deleted": { nl: "Ontvanger verwijderd", de: "Empfänger gelöscht" },
  "contacts.deleteTitle": {
    nl: "Ontvanger verwijderen?",
    de: "Empfänger löschen?",
  },
  "contacts.deleteText": {
    nl: "Deze ontvanger wordt uit je adresboek verwijderd.",
    de: "Dieser Empfänger wird aus Ihrem Adressbuch entfernt.",
  },
  "contacts.cat.tax": { nl: "Belasting", de: "Steuern" },
  "contacts.cat.insurance": { nl: "Verzekering", de: "Versicherung" },
  "contacts.cat.pension": { nl: "Pensioen", de: "Rente" },
  "contacts.cat.employer": { nl: "Werkgever", de: "Arbeitgeber" },
  "contacts.cat.bank": { nl: "Bank", de: "Bank" },
  "contacts.cat.government": {
    nl: "Gemeente / overheid",
    de: "Kommune / Behörde",
  },
  "contacts.cat.other": { nl: "Overig", de: "Sonstiges" },
  "contacts.writeLetter": { nl: "Nieuwe brief", de: "Neuer Brief" },

  // ── Orders ───────────────────────────────────────────────
  "orders.title": { nl: "Verzendingen", de: "Versendungen" },
  "orders.subtitle": {
    nl: "Al je betaalde brieven en hun verzendstatus.",
    de: "Alle bezahlten Briefe und ihr Versandstatus.",
  },
  "orders.empty": {
    nl: "Nog geen verzendingen",
    de: "Noch keine Versendungen",
  },
  "orders.emptyText": {
    nl: "Zodra je een brief afrekent, zie je hier de status en de track & trace-code.",
    de: "Sobald Sie einen Brief bezahlen, sehen Sie hier Status und Sendungsnummer.",
  },
  "orders.cancel": { nl: "Bestelling annuleren", de: "Bestellung stornieren" },
  "orders.cancelTitle": {
    nl: "Bestelling annuleren?",
    de: "Bestellung stornieren?",
  },
  "orders.cancelText": {
    nl: "Alleen bestellingen die nog niet betaald zijn, kunnen worden geannuleerd.",
    de: "Nur noch nicht bezahlte Bestellungen können storniert werden.",
  },
  "orders.cancelled": {
    nl: "Bestelling geannuleerd",
    de: "Bestellung storniert",
  },
  "orders.tracking": { nl: "Track & trace", de: "Sendungsnummer" },
  "orders.trackingPending": {
    nl: "Nog niet verzonden",
    de: "Noch nicht versendet",
  },
  "orders.colOrder": { nl: "Bestelling", de: "Bestellung" },
  "orders.colMethod": { nl: "Verzending", de: "Versand" },
  "orders.colAmount": { nl: "Bedrag", de: "Betrag" },
  "orders.colStatus": { nl: "Status", de: "Status" },
  "orders.colDate": { nl: "Datum", de: "Datum" },
  "orders.status.pending_payment": {
    nl: "Wacht op betaling",
    de: "Zahlung ausstehend",
  },
  "orders.status.paid": {
    nl: "Betaald · in verwerking",
    de: "Bezahlt · in Bearbeitung",
  },
  "orders.status.sent": { nl: "Verzonden", de: "Versendet" },
  "orders.status.cancelled": { nl: "Geannuleerd", de: "Storniert" },
  "orders.status.failed": {
    nl: "Betaling mislukt",
    de: "Zahlung fehlgeschlagen",
  },
  "orders.methodStandard": { nl: "Standaard brief", de: "Standardbrief" },
  "orders.methodRegistered": { nl: "Aangetekend", de: "Einschreiben" },
  "orders.carrierPostnl": { nl: "PostNL", de: "PostNL" },
  "orders.carrierDeutschePost": { nl: "Deutsche Post", de: "Deutsche Post" },
  "orders.payNow": { nl: "Betaal nu", de: "Jetzt bezahlen" },
  "orders.to": { nl: "Aan", de: "An" },

  // ── Checkout ─────────────────────────────────────────────
  "checkout.title": { nl: "Afrekenen", de: "Zur Kasse" },
  "checkout.subtitle": {
    nl: "Kies hoe je brief verstuurd wordt. Veilig betalen via Stripe.",
    de: "Wählen Sie, wie Ihr Brief versendet wird. Sicher bezahlen über Stripe.",
  },
  "checkout.selectLetter": { nl: "1. Kies de brief", de: "1. Brief auswählen" },
  "checkout.selectLetterText": {
    nl: "Kies de brief die je wilt laten printen en versturen.",
    de: "Wählen Sie den Brief, der gedruckt und versendet werden soll.",
  },
  "checkout.noLetters": {
    nl: "Je hebt nog geen brief klaarstaan.",
    de: "Sie haben noch keinen versandbereiten Brief.",
  },
  "checkout.noLetterCta": {
    nl: "Maak eerst een brief",
    de: "Erstellen Sie zuerst einen Brief",
  },
  "checkout.shippingTitle": { nl: "2. Verzendmethode", de: "2. Versandart" },
  "checkout.standardTitle": { nl: "Standaard brief", de: "Standardbrief" },
  "checkout.standardText": {
    nl: "Geprint op A4, in C6/5-envelop, verstuurd via PostNL (NL) of Deutsche Post (DE).",
    de: "Gedruckt auf A4, im C6/5-Kuvert, versendet über PostNL (NL) oder Deutsche Post (DE).",
  },
  "checkout.registeredTitle": { nl: "Aangetekend", de: "Einschreiben" },
  "checkout.registeredText": {
    nl: "Track & trace en handtekening bij aflevering.",
    de: "Sendungsverfolgung und Unterschrift bei Zustellung.",
  },
  "checkout.recommended": {
    nl: "Met track & trace",
    de: "Mit Sendungsverfolgung",
  },
  "checkout.carrierFor": {
    nl: "Verzonden via {carrier}",
    de: "Versand über {carrier}",
  },
  "checkout.summary": { nl: "Overzicht", de: "Übersicht" },
  "checkout.summaryLetter": { nl: "Brief", de: "Brief" },
  "checkout.sender": { nl: "Afzender", de: "Absender" },
  "checkout.recipient": { nl: "Ontvanger", de: "Empfänger" },
  "checkout.shipping": { nl: "Verzending", de: "Versand" },
  "checkout.total": { nl: "Totaal", de: "Gesamt" },
  "checkout.vatNote": { nl: "Inclusief btw", de: "Inkl. MwSt." },
  "checkout.payButton": {
    nl: "Veilig betalen · {amount}",
    de: "Sicher bezahlen · {amount}",
  },
  "checkout.payMethods": {
    nl: "iDEAL · PayPal · SEPA-incasso · creditcard",
    de: "iDEAL · PayPal · SEPA-Lastschrift · Kreditkarte",
  },
  "checkout.secureNote": {
    nl: "Je betaalt via Stripe Checkout. Wij slaan je betaalgegevens nooit op.",
    de: "Sie bezahlen über Stripe Checkout. Wir speichern Ihre Zahlungsdaten nie.",
  },
  "checkout.senderMissing": {
    nl: "Vul eerst je naam en adres in bij Mijn gegevens.",
    de: "Bitte ergänzen Sie zuerst Name und Adresse unter Meine Daten.",
  },
  "checkout.demoBanner": {
    nl: "Demo: er wordt geen bedrag afgeschreven en er gaat geen echte brief op de post.",
    de: "Demo: Es wird kein Geld abgebucht und kein echter Brief verschickt.",
  },
  "checkout.cancelled": {
    nl: "Betaling geannuleerd. Je brief staat nog klaar.",
    de: "Zahlung abgebrochen. Ihr Brief ist weiterhin gespeichert.",
  },
  "checkout.demoTitle": {
    nl: "Demobestelling gelukt",
    de: "Demobestellung abgeschlossen",
  },
  "checkout.demoText": {
    nl: "Je testbrief staat bij je verzendingen.",
    de: "Den Testbrief finden Sie unter Ihren Sendungen.",
  },
  "checkout.demoButton": {
    nl: "Demo afrekenen · {amount}",
    de: "Testbestellung · {amount}",
  },
  "checkout.demoSubtitle": {
    nl: "Kies een brief en probeer een verzendmethode.",
    de: "Wählen Sie einen Brief und testen Sie eine Versandart.",
  },
  "gen.reviewShort": { nl: "Controle", de: "Prüfung" },
  "gen.referenceOption": {
    nl: "Klantnummers en referenties meesturen",
    de: "Kundennummern und Referenzen mitsenden",
  },
  "gen.referenceHint": {
    nl: "Laat dit uit als je BSN, Steuer-ID of IBAN niet nodig is.",
    de: "Deaktiviert lassen, wenn BSN, Steuer-ID und IBAN nicht erforderlich sind.",
  },
  "checkout.proTitle": {
    nl: "Of kies het Pro-abonnement",
    de: "Oder wählen Sie das Pro-Abo",
  },
  "checkout.proText": {
    nl: "Onbeperkt brieven klaarzetten en voorrang bij het printen.",
    de: "Unbegrenzt Briefe vorbereiten und Vorrang beim Drucken.",
  },
  "checkout.proCta": {
    nl: "Abonneer · {price} per maand",
    de: "Abonnieren · {price} pro Monat",
  },
  "checkout.success.paidTitle": {
    nl: "Bedankt! Je betaling is ontvangen.",
    de: "Vielen Dank! Ihre Zahlung ist eingegangen.",
  },
  "checkout.success.paidText": {
    nl: "Je brief staat in de printwachtrij. Volg de status en eventuele track & trace-code bij je verzendingen.",
    de: "Ihr Brief ist in der Druckwarteschlange. Den Status und gegebenenfalls die Sendungsnummer finden Sie unter Ihren Sendungen.",
  },
  "checkout.success.pendingTitle": {
    nl: "Je betaling wordt verwerkt",
    de: "Ihre Zahlung wird verarbeitet",
  },
  "checkout.success.pendingText": {
    nl: "De betaling is nog niet bevestigd. Bij een SEPA-incasso kan dit enkele werkdagen duren. Volg de status bij je verzendingen.",
    de: "Die Zahlung wurde noch nicht bestätigt. Eine SEPA-Lastschrift kann mehrere Werktage dauern. Den Status finden Sie unter Ihren Sendungen.",
  },
  "checkout.success.failedTitle": {
    nl: "De betaling is niet gelukt",
    de: "Die Zahlung ist fehlgeschlagen",
  },
  "checkout.success.failedText": {
    nl: "Je brief staat nog klaar. Probeer het opnieuw met een andere betaalmethode.",
    de: "Ihr Brief ist weiterhin gespeichert. Versuchen Sie es erneut mit einer anderen Zahlungsmethode.",
  },
  "checkout.success.proTitle": {
    nl: "Welkom bij Pro!",
    de: "Willkommen bei Pro!",
  },
  "checkout.success.proText": {
    nl: "Je Pro-abonnement is actief. De verzendkosten betaal je per brief.",
    de: "Ihr Pro-Abo ist aktiv. Die Versandkosten bezahlen Sie pro Brief.",
  },
  "checkout.success.unknown": {
    nl: "We konden je betaling niet terugvinden. Neem contact op als je al hebt betaald.",
    de: "Wir konnten Ihre Zahlung nicht finden. Bitte melden Sie sich, falls Sie bereits bezahlt haben.",
  },
  "checkout.success.toOrders": {
    nl: "Naar mijn verzendingen",
    de: "Zu meinen Versendungen",
  },
  "checkout.success.toDashboard": { nl: "Naar dashboard", de: "Zum Dashboard" },

  // ── Admin ────────────────────────────────────────────────
  "admin.title": { nl: "Print-dashboard", de: "Druck-Dashboard" },
  "admin.subtitle": {
    nl: "Betaalde bestellingen, print-PDF’s en verzendstatus in één overzicht.",
    de: "Bezahlte Bestellungen, Druck-PDFs und Versandstatus im Überblick.",
  },
  "admin.loginTitle": { nl: "Admin-toegang", de: "Admin-Zugang" },
  "admin.loginText": {
    nl: "Voer het admin-wachtwoord in om verder te gaan.",
    de: "Geben Sie das Admin-Passwort ein, um fortzufahren.",
  },
  "admin.password": { nl: "Admin-wachtwoord", de: "Admin-Passwort" },
  "admin.unlock": { nl: "Ontgrendelen", de: "Entsperren" },
  "admin.lock": { nl: "Vergrendelen", de: "Sperren" },
  "admin.filterPaid": { nl: "Te versturen", de: "Zu versenden" },
  "admin.filterSent": { nl: "Verstuurd", de: "Versendet" },
  "admin.filterAll": { nl: "Alle betaald", de: "Alle bezahlt" },
  "admin.metricToSend": { nl: "Te printen", de: "Zu drucken" },
  "admin.metricSent": { nl: "Verstuurd", de: "Versendet" },
  "admin.metricRevenue": { nl: "Omzet (betaald)", de: "Umsatz (bezahlt)" },
  "admin.metricCountries": {
    nl: "NL / DE verdeling",
    de: "Verteilung NL / DE",
  },
  "admin.colOrder": { nl: "Order", de: "Auftrag" },
  "admin.colCustomer": { nl: "Klant", de: "Kunde" },
  "admin.colRecipient": { nl: "Ontvanger", de: "Empfänger" },
  "admin.colCountry": { nl: "Land", de: "Land" },
  "admin.colMethod": { nl: "Verzending", de: "Versand" },
  "admin.colPaid": { nl: "Betaald op", de: "Bezahlt am" },
  "admin.downloadPdf": {
    nl: "Download Print-PDF",
    de: "Print-PDF herunterladen",
  },
  "admin.markSent": {
    nl: "Markeer als Verstuurd",
    de: "Als Versendet markieren",
  },
  "admin.markSentTitle": {
    nl: "Markeer als verstuurd",
    de: "Als versendet markieren",
  },
  "admin.markSentText": {
    nl: "Optioneel: voeg de track & trace-code toe van PostNL of Deutsche Post.",
    de: "Optional: Sendungsnummer von PostNL oder Deutsche Post eintragen.",
  },
  "admin.trackingLabel": { nl: "Track & trace-code", de: "Sendungsnummer" },
  "admin.marked": {
    nl: "Bestelling gemarkeerd als verstuurd",
    de: "Bestellung als versendet markiert",
  },
  "admin.pdfDone": {
    nl: "Print-PDF gedownload",
    de: "Druck-PDF heruntergeladen",
  },
  "admin.empty": {
    nl: "Geen betaalde bestellingen",
    de: "Keine bezahlten Bestellungen",
  },
  "admin.emptyText": {
    nl: "Klik op Vernieuwen om nieuwe bestellingen op te halen.",
    de: "Klicken Sie auf „Aktualisieren“, um neue Aufträge abzurufen.",
  },
  "admin.printHint": {
    nl: "Print op A4 zonder schaalaanpassing. Vensterzone: 20 mm links, 45 mm van boven.",
    de: "Auf A4 ohne Skalierung drucken. Sichtfenster: 20 mm links, 45 mm von oben.",
  },
  "admin.sentOn": { nl: "Verstuurd op {date}", de: "Versendet am {date}" },
  "admin.loggedOut": { nl: "Admin vergrendeld", de: "Admin gesperrt" },
  "admin.room": { nl: "Postkamer", de: "Poststelle" },
  "admin.refresh": { nl: "Vernieuwen", de: "Aktualisieren" },
  "admin.paid": { nl: "Betaald", de: "Bezahlt" },
  "admin.selectAll": {
    nl: "Selecteer alle te versturen brieven in beeld",
    de: "Alle angezeigten offenen Briefe auswählen",
  },
  "admin.selectOne": {
    nl: "Selecteer order {id}",
    de: "Auftrag {id} auswählen",
  },
  "admin.selected": { nl: "{count} geselecteerd", de: "{count} ausgewählt" },
  "admin.clear": { nl: "Selectie wissen", de: "Auswahl aufheben" },
  "admin.bundle": {
    nl: "Download printbundel",
    de: "Druckstapel herunterladen",
  },
  "admin.bundleHelp": {
    nl: "Print enkelzijdig op A4. Elke brief begint op een nieuw vel. Markeer de verzendingen daarna per brief.",
    de: "Einseitig auf A4 drucken. Jeder Brief beginnt auf einem neuen Blatt. Markieren Sie den Versand danach für jeden Brief einzeln.",
  },
  "admin.bundleOk": {
    nl: "Printbundel van {count} brieven gedownload",
    de: "Druckstapel mit {count} Briefen heruntergeladen",
  },
  "admin.printFailed": {
    nl: "De PDF kon niet worden gemaakt. Controleer of het adres in het venster past en de handtekening geldig is.",
    de: "Die PDF konnte nicht erstellt werden. Bitte prüfen Sie Adressfeld und Unterschrift.",
  },
  "admin.shortSearch": {
    nl: "Zoek order, naam of code",
    de: "Auftrag, Name oder Code",
  },
  "admin.done": {
    nl: "Alle brieven zijn verstuurd",
    de: "Alle Briefe wurden versendet",
  },
  "admin.noSent": {
    nl: "Nog geen brieven verstuurd",
    de: "Noch keine Briefe versendet",
  },
  "admin.clearFilters": { nl: "Filters wissen", de: "Filter zurücksetzen" },
  "admin.expired": {
    nl: "Je sessie is verlopen. Log opnieuw in om verder te gaan.",
    de: "Ihre Sitzung ist abgelaufen. Bitte melden Sie sich erneut an.",
  },
  "admin.loadFailed": {
    nl: "De printwachtrij kon niet worden geladen. Probeer het opnieuw.",
    de: "Die Druckwarteschlange konnte nicht geladen werden. Bitte versuchen Sie es erneut.",
  },
  "admin.confirm": {
    nl: "Geef de brief eerst af bij {carrier}. Deze stap kun je niet ongedaan maken.",
    de: "Geben Sie den Brief zuerst bei {carrier} ab. Dieser Schritt lässt sich nicht rückgängig machen.",
  },
  "admin.loginHelp": {
    nl: "Log in om betaalde brieven te printen en verzendingen te verwerken.",
    de: "Melden Sie sich an, um bezahlte Briefe zu drucken und den Versand zu bearbeiten.",
  },
  "admin.settingsSaved": {
    nl: "Systeeminstellingen succesvol opgeslagen in de database.",
    de: "Systemeinstellungen erfolgreich in der Datenbank gespeichert.",
  },
  "admin.encryptionBroken": {
    nl: "Opgeslagen geheimen konden niet worden ontsleuteld met de huidige POSTAI_SETTINGS_ENCRYPTION_KEY. Vul de sleutel opnieuw in of voer nieuwe waarden in om ze te overschrijven.",
    de: "Gespeicherte Geheimnisse konnten mit dem aktuellen POSTAI_SETTINGS_ENCRYPTION_KEY nicht entschlüsselt werden. Geben Sie den Schlüssel erneut ein oder überschreiben Sie die Werte mit neuen Eingaben.",
  },
  "admin.tabPrint": { nl: "Printwachtrij", de: "Druckwarteschlange" },
  "admin.tabReports": { nl: "Meldingen", de: "Meldungen" },
  "admin.reportsEmpty": { nl: "Geen meldingen.", de: "Keine Meldungen." },
  "admin.reportBy": { nl: "Melder", de: "Melder" },
  "admin.reportStatusLabel": {
    nl: "Status wijzigen",
    de: "Status ändern",
  },
  "admin.reportDownload": { nl: "Bijlage", de: "Anhang" },
  "admin.reportContext": {
    nl: "Technische context",
    de: "Technischer Kontext",
  },
  "admin.tabSettings": {
    nl: "Systeem & Credentials",
    de: "System & Anmeldedaten",
  },
  "admin.sentAction": { nl: "Als verstuurd", de: "Als versendet" },
  "admin.total": { nl: "Totaalbedrag", de: "Gesamtbetrag" },
  "admin.byCountry": { nl: "Per land", de: "Nach Land" },
  "admin.access": { nl: "Beveiligde toegang", de: "Geschützter Zugang" },
  "err.order_not_pending": {
    nl: "Deze order staat niet meer in de wachtrij. Het overzicht is vernieuwd.",
    de: "Dieser Auftrag ist nicht mehr in der Warteschlange. Die Ansicht wurde aktualisiert.",
  },
  "common.refresh": { nl: "Vernieuwen", de: "Aktualisieren" },
  "common.resetSearch": { nl: "Zoekopdracht wissen", de: "Suche löschen" },
  "nav.forWhom": { nl: "Voor wie", de: "Für wen" },
  "nav.main": { nl: "Hoofdmenu", de: "Hauptmenü" },
  "landing.intro": {
    nl: "Je slimme postassistent",
    de: "Ihr intelligenter Postassistent",
  },
  "landing.mailOptions": {
    nl: "Via PostNL of Deutsche Post, ook aangetekend.",
    de: "Mit PostNL oder der Deutschen Post, auch als Einschreiben.",
  },
  "landing.stepNumber": { nl: "Stap {step}", de: "Schritt {step}" },
  "landing.desk": {
    nl: "Een brief met vensterenvelop op een bureau",
    de: "Ein Brief mit Fensterumschlag auf einem Schreibtisch",
  },
  "landing.footnote": {
    nl: "Kies je verzendmethode bij het afrekenen.",
    de: "Wählen Sie die Versandart an der Kasse.",
  },
  "landing.answerReady": { nl: "Antwoord klaar", de: "Antwort fertig" },
  "landing.readyToMail": { nl: "Klaar voor verzending", de: "Versandbereit" },
  "landing.readByAi": { nl: "Gelezen door AI", de: "Von KI gelesen" },
  "landing.preview": {
    nl: "Bekijk voorbeeldbrief",
    de: "Beispielbrief ansehen",
  },
  "landing.previewTo": {
    nl: "Belastingdienst",
    de: "Finanzamt Aachen-Innenstadt",
  },
  "landing.perMail": {
    nl: "Vanaf {price} per brief",
    de: "Ab {price} pro Brief",
  },
  "landing.noSubscription": {
    nl: "Geen abonnement nodig",
    de: "Kein Abo nötig",
  },
  "landing.freeToTry": {
    nl: "Gratis proberen — pas betalen bij verzending",
    de: "Kostenlos testen — erst beim Versand zahlen",
  },
  "landing.stepsStart": { nl: "In 3 stappen naar", de: "In 3 Schritten zum" },
  "landing.stepsEnd": { nl: "een verzonden brief", de: "versendeten Brief" },
  "landing.step1": { nl: "Upload je brief", de: "Brief hochladen" },
  "landing.step2": {
    nl: "AI stelt je antwoord op",
    de: "KI erstellt die Antwort",
  },
  "landing.step3": {
    nl: "Wij printen en versturen",
    de: "Wir drucken und versenden",
  },
  "landing.short1": {
    nl: "Maak een foto of upload een PDF. Vertel wat je wilt regelen, zoals uitstel aanvragen.",
    de: "Fotografieren Sie den Brief oder laden Sie eine PDF hoch. Beschreiben Sie kurz Ihr Anliegen.",
  },
  "landing.short2": {
    nl: "Controleer de antwoordbrief met je gegevens en zet de reactiedatum in je agenda.",
    de: "Prüfen Sie das vorausgefüllte Schreiben und tragen Sie die Antwortfrist in Ihren Kalender ein.",
  },
  "landing.short3": {
    nl: "Kies standaard of aangetekend. Wij versturen je brief via PostNL of Deutsche Post.",
    de: "Wählen Sie Standard oder Einschreiben. Wir versenden mit PostNL oder der Deutschen Post.",
  },
  "auth.redirecting": {
    nl: "Je werkruimte wordt geopend…",
    de: "Ihr Arbeitsbereich wird geöffnet…",
  },
  "prof.savedTemp": {
    nl: "Browseropslag is geblokkeerd. Je gegevens blijven beschikbaar tot je dit venster herlaadt of sluit.",
    de: "Der Browserspeicher ist blockiert. Ihre Angaben bleiben bis zum Neuladen oder Schließen dieses Fensters verfügbar.",
  },
  "prof.complete": {
    nl: "Naam en adres ingevuld",
    de: "Name und Adresse ausgefüllt",
  },

  // ── Dialogs ──────────────────────────────────────────────
  "dialog.confirm": { nl: "Bevestigen", de: "Bestätigen" },
  "dialog.deleteConfirm": { nl: "Ja, verwijderen", de: "Ja, löschen" },
  "dialog.cancelAction": { nl: "Nee, terug", de: "Nein, zurück" },

  // ── Phase 2: Navigation, templates, client profiles, signature, legal ──
  "nav.templates": { nl: "Sjablonen", de: "Vorlagen" },
  "nav.clients": { nl: "Afzenderprofielen", de: "Absenderprofile" },
  "common.copy": { nl: "Dupliceren", de: "Duplizieren" },
  "common.preview": { nl: "Bekijk A4", de: "A4-Vorschau" },
  "common.all": { nl: "Alle", de: "Alle" },
  "common.showPassword": { nl: "Toon wachtwoord", de: "Passwort anzeigen" },
  "common.hidePassword": { nl: "Verberg wachtwoord", de: "Passwort verbergen" },
  "common.exportCsv": { nl: "Exporteer CSV", de: "CSV exportieren" },
  "common.csvReady": {
    nl: "CSV-bestand gedownload",
    de: "CSV-Datei heruntergeladen",
  },
  "common.steps": { nl: "Stappen", de: "Schritte" },

  "landing.badgeFilled": { nl: "AI heeft ingevuld", de: "KI hat ausgefüllt" },
  "landing.fastPrint": {
    nl: "Print-klaar binnen 1 werkdag",
    de: "Druckfertig innerhalb 1 Werktags",
  },
  "landing.toolkitEyebrow": {
    nl: "Alles-in-één werkruimte",
    de: "Alles-in-einem-Arbeitsbereich",
  },
  "landing.toolkitTitle": {
    nl: "Meer dan scannen: van sjabloon tot getekende envelop",
    de: "Mehr als Scannen: von der Vorlage bis zum unterschriebenen Kuvert",
  },
  "landing.toolkitText": {
    nl: "Of je nu één bezwaar tegen het Finanzamt stuurt of wekelijks post verzorgt voor tientallen cliënten — PostAI combineert AI-uitlezing, officiële NL/DE-sjablonen, handtekeningen en cliëntdossiers op één plek.",
    de: "Ob ein einzelner Einspruch beim Finanzamt oder wöchentliche Post für dutzende Mandanten – PostAI vereint KI-Analyse, offizielle NL/DE-Vorlagen, Unterschriften und Mandantenprofile an einem Ort.",
  },
  "landing.toolkitPoint1": {
    nl: "12 kant-en-klare NL & DE sjablonen met automatische profielinvulling",
    de: "12 fertige NL- & DE-Vorlagen mit automatischer Profilbefüllung",
  },
  "landing.toolkitPoint2": {
    nl: "Cliënt- en bedrijfsprofielen voor boekhouders & Steuerberater",
    de: "Mandanten- und Firmenprofile für Buchhalter & Steuerberater",
  },
  "landing.toolkitPoint3": {
    nl: "Eigen digitale handtekening + DIN 5008 vouwmarkeringen op elke PDF",
    de: "Eigene digitale Unterschrift + DIN-5008-Falzmarken auf jeder PDF",
  },
  "landing.toolkitCta": {
    nl: "Bekijk alle functies in de demo",
    de: "Alle Funktionen in der Demo ansehen",
  },

  "gen.sampleIntro": {
    nl: "Probeer een voorbeeld:",
    de: "Mit einem Beispiel testen:",
  },
  "gen.sampleDe": { nl: "Fictief Duits voorbeeld", de: "Fiktives deutsches Muster" },
  "gen.sampleNl": { nl: "Fictief Nederlands voorbeeld", de: "Fiktives niederländisches Muster" },
  "gen.sampleLoaded": {
    nl: "Voorbeeldbrief geladen — klik op Analyseer met AI.",
    de: "Beispielbrief geladen – klicken Sie auf Mit KI analysieren.",
  },
  "gen.orManual": {
    nl: "Liever zonder scan starten?",
    de: "Lieber ohne Scan starten?",
  },
  "gen.browseTemplates": { nl: "Kies een sjabloon", de: "Vorlage wählen" },
  "gen.startBlank": { nl: "Blanco brief", de: "Leerer Brief" },
  "gen.senderSelect": { nl: "Afzenderprofiel", de: "Absenderprofil" },
  "gen.senderLocal": {
    nl: "Mijn gegevens (lokaal)",
    de: "Meine Daten (lokal)",
  },
  "gen.toggleWindow": { nl: "Vensterzone C6/5", de: "Sichtfenster C6/5" },
  "gen.toggleFolds": { nl: "Vouwmarkeringen", de: "Falzmarken" },

  "letters.newBlank": { nl: "Blanco brief", de: "Leerer Brief" },
  "letters.fromTemplate": { nl: "Uit sjabloon", de: "Aus Vorlage" },
  "letters.duplicated": { nl: "Kopie aangemaakt", de: "Kopie erstellt" },
  "letters.copySuffix": { nl: "(kopie)", de: "(Kopie)" },
  "letters.blankTitle": { nl: "Nieuwe brief", de: "Neuer Brief" },
  "letters.blankBody": {
    nl: "Geachte heer/mevrouw,\n\n\n\nMet vriendelijke groet,\n\n",
    de: "Sehr geehrte Damen und Herren,\n\n\n\nMit freundlichen Grüßen\n\n",
  },

  "prof.sectionSignature": {
    nl: "Digitale handtekening",
    de: "Digitale Unterschrift",
  },
  "prof.signatureHint": {
    nl: "Teken met muis of vinger. De handtekening wordt transparant onderaan je DIN 5008-brieven en print-PDF’s geplaatst.",
    de: "Zeichnen Sie mit Maus oder Finger. Die Unterschrift wird transparent unter Ihre DIN-5008-Briefe und Druck-PDFs gesetzt.",
  },
  "prof.signatureClear": { nl: "Wis handtekening", de: "Unterschrift löschen" },
  "prof.signatureEmpty": {
    nl: "Nog geen handtekening gezet (optioneel)",
    de: "Noch keine Unterschrift gespeichert (optional)",
  },
  "prof.signatureSaved": {
    nl: "Handtekening staat klaar om op te slaan",
    de: "Unterschrift bereit zum Speichern",
  },
  "prof.signaturePlaceholder": {
    nl: "Teken hier uw handtekening",
    de: "Hier unterschreiben",
  },
  "prof.syncCloud": {
    nl: "Kopieer naar afzenderprofielen (cloud)",
    de: "In Absenderprofile kopieren (Cloud)",
  },
  "prof.syncedCloud": {
    nl: "Je gegevens zijn als afzenderprofiel opgeslagen",
    de: "Angaben als Absenderprofil gespeichert",
  },

  "tpl.title": { nl: "Sjablonen & formulieren", de: "Vorlagen & Formulare" },
  "tpl.subtitle": {
    nl: "Start zonder scan met beproefde Nederlandse en Duitse brieven. Uw profielgegevens worden automatisch ingevuld.",
    de: "Starten Sie ohne Scan mit bewährten niederländischen und deutschen Briefen. Ihre Profildaten werden automatisch eingesetzt.",
  },
  "tpl.searchPlaceholder": {
    nl: "Zoek op bezwaar, kündigung, toeslag, EU/EWR…",
    de: "Nach Einspruch, Kündigung, Kindergeld, EU/EWR suchen…",
  },
  "tpl.use": { nl: "Gebruik sjabloon", de: "Vorlage verwenden" },
  "tpl.registeredTip": { nl: "Tip: aangetekend", de: "Tipp: Einschreiben" },
  "tpl.created": {
    nl: "Brief aangemaakt vanuit sjabloon",
    de: "Brief aus Vorlage erstellt",
  },
  "tpl.fillAs": { nl: "Invullen namens", de: "Ausfüllen für" },
  "tpl.cat.tax": { nl: "Belasting", de: "Steuern" },
  "tpl.cat.cancel": { nl: "Opzegging", de: "Kündigung" },
  "tpl.cat.benefits": {
    nl: "Toeslagen & Kindergeld",
    de: "Zulagen & Kindergeld",
  },
  "tpl.cat.pension": { nl: "Pensioen", de: "Rente" },
  "tpl.cat.traffic": { nl: "Verkeer & boetes", de: "Verkehr & Bußgeld" },
  "tpl.cat.crossborder": { nl: "Grensarbeid", de: "Grenzgänger" },
  "tpl.cat.legal": { nl: "Juridisch", de: "Rechtliches" },

  "clients.title": {
    nl: "Afzenderprofielen",
    de: "Absenderprofile",
  },
  "clients.subtitle": {
    nl: "Beheer de persoonlijke of zakelijke gegevens namens wie je brieven opstelt.",
    de: "Verwalten Sie persönliche oder geschäftliche Angaben der Person oder Firma, in deren Namen Sie schreiben.",
  },
  "clients.add": { nl: "Profiel toevoegen", de: "Profil hinzufügen" },
  "clients.importLocal": {
    nl: "Importeer Mijn gegevens",
    de: "Meine Daten importieren",
  },
  "clients.newTitle": {
    nl: "Nieuw afzenderprofiel",
    de: "Neues Absenderprofil",
  },
  "clients.editTitle": {
    nl: "Afzenderprofiel bewerken",
    de: "Absenderprofil bearbeiten",
  },
  "clients.label": { nl: "Dossiernaam / label", de: "Aktenname / Bezeichnung" },
  "clients.labelPlaceholder": {
    nl: "bijv. Privé Aachen of Cliënt: De Bakker B.V.",
    de: "z. B. Privat Aachen oder Mandant: Müller GmbH",
  },
  "clients.defaultBadge": { nl: "Standaard", de: "Standard" },
  "clients.setDefault": {
    nl: "Als standaard instellen",
    de: "Als Standard festlegen",
  },
  "clients.hasSignature": { nl: "Handtekening", de: "Unterschrift" },
  "clients.empty": {
    nl: "Nog geen afzenderprofielen",
    de: "Noch keine Absenderprofile",
  },
  "clients.emptyText": {
    nl: "Voeg een profiel toe voor jezelf, een bedrijf of iemand namens wie je schrijft, of neem je gegevens over uit Mijn gegevens.",
    de: "Fügen Sie ein Profil für sich, ein Unternehmen oder eine Person hinzu, in deren Namen Sie schreiben, oder übernehmen Sie Ihre Angaben aus Meine Daten.",
  },
  "clients.created": { nl: "Profiel aangemaakt", de: "Profil erstellt" },
  "clients.updated": { nl: "Profiel bijgewerkt", de: "Profil aktualisiert" },
  "clients.deleted": { nl: "Profiel verwijderd", de: "Profil gelöscht" },
  "clients.deleteTitle": { nl: "Profiel verwijderen?", de: "Profil löschen?" },
  "clients.deleteText": {
    nl: "Dit afzenderprofiel wordt verwijderd. Bestaande brieven en bestellingen blijven behouden.",
    de: "Dieses Absenderprofil wird gelöscht. Bestehende Briefe und Bestellungen bleiben erhalten.",
  },
  "clients.refsCount": { nl: "{count} referenties", de: "{count} Referenzen" },

  "admin.searchPlaceholder": {
    nl: "Zoek op order #, klant, ontvanger of track & trace…",
    de: "Nach Auftrag #, Kunde, Empfänger oder Sendungsnr. suchen…",
  },
  "admin.countryAll": { nl: "NL + DE", de: "NL + DE" },
  "orders.previewTitle": {
    nl: "DIN 5008 · Bestelde brief",
    de: "DIN 5008 · Bestellter Brief",
  },

  "dash.quickTemplates": { nl: "Sjabloon kiezen", de: "Vorlage wählen" },
  "dash.quickTemplatesText": {
    nl: "12 officiële NL/DE-brieven direct vooringevuld.",
    de: "12 offizielle NL/DE-Briefe direkt vorausgefüllt.",
  },

  "legal.title": {
    nl: "Privacy, voorwaarden & colofon",
    de: "Datenschutz, AGB & Impressum",
  },
  "legal.subtitle": {
    nl: "Heldere afspraken volgens de Europese AVG / DSGVO.",
    de: "Klare Regeln gemäß europäischer DSGVO.",
  },

  // ── Form filling (photo of a paper form) ─────────────────
  "form.badge": { nl: "Formulier", de: "Formular" },
  "form.tabLetter": { nl: "Brief beantwoorden", de: "Brief beantworten" },
  "form.tabForm": { nl: "Formulier invullen", de: "Formular ausfüllen" },
  "form.title": { nl: "Formulier invullen", de: "Formular ausfüllen" },
  "form.subtitle": {
    nl: "Fotografeer een papieren formulier — ook scheef of vergeeld — en laat de AI het invullen met je profielgegevens. Jij controleert alles.",
    de: "Fotografieren Sie ein Papierformular – auch schief oder vergilbt – und lassen Sie die KI es mit Ihren Profildaten ausfüllen. Sie prüfen alles.",
  },
  "form.dropHint": {
    nl: "JPG, PNG, WEBP (ook iPhone-HEIC, wordt automatisch omgezet) of PDF · max. 10 MB",
    de: "JPG, PNG, WEBP (auch iPhone-HEIC, wird automatisch umgewandelt) oder PDF · max. 10 MB",
  },
  "form.sampleMieter": {
    nl: "Mieterselbstauskunft (DE)",
    de: "Mieterselbstauskunft (DE)",
  },
  "form.instructionLabel": {
    nl: "Aanvullingen voor dit formulier",
    de: "Ergänzungen für dieses Formular",
  },
  "form.instructionPlaceholder": {
    nl: "bijv. “2 personen, geen huisdieren, niet-roker, gewenste huurstart 01.04.2026”",
    de: "z. B. „2 Personen, keine Haustiere, Nichtraucher, gewünschter Mietbeginn 01.04.2026“",
  },
  "form.analyze": { nl: "Formulier uitlezen", de: "Formular einlesen" },
  "form.analyzing": {
    nl: "AI leest je formulier…",
    de: "Die KI liest Ihr Formular…",
  },
  "form.analysisDone": {
    nl: "Formulier uitgelezen — controleer alle velden.",
    de: "Formular eingelesen – bitte prüfen Sie alle Felder.",
  },
  "form.summaryLabel": {
    nl: "Wat de AI herkende",
    de: "Was die KI erkannt hat",
  },
  "form.fieldsTitle": { nl: "Ingevulde velden", de: "Ausgefüllte Felder" },
  "form.fieldLabel": { nl: "Veld", de: "Feld" },
  "form.fieldValue": { nl: "Waarde", de: "Wert" },
  "form.emptyValue": {
    nl: "Leeg laten of zelf invullen…",
    de: "Leer lassen oder selbst ausfüllen…",
  },
  "form.suspiciousValue": {
    nl: "Deze waarde lijkt de naam van een ander veld — controleer of dit klopt.",
    de: "Dieser Wert sieht aus wie die Bezeichnung eines anderen Feldes — bitte prüfen.",
  },
  "form.addField": { nl: "Veld toevoegen", de: "Feld hinzufügen" },
  "form.removeField": { nl: "Veld verwijderen", de: "Feld entfernen" },
  "form.noFields": {
    nl: "Nog geen velden herkend. Voeg handmatig een veld toe.",
    de: "Noch keine Felder erkannt. Fügen Sie manuell ein Feld hinzu.",
  },
  "form.recipientTitle": {
    nl: "Ontvanger (voor post of e-mail)",
    de: "Empfänger (für Post oder E-Mail)",
  },
  "form.previewTitle": {
    nl: "Live A4-preview: ingevuld formulier",
    de: "Live-Vorschau A4: ausgefülltes Formular",
  },
  "form.saveDraft": {
    nl: "Opslaan als formulier",
    de: "Als Formular speichern",
  },
  "form.saved": { nl: "Formulier opgeslagen", de: "Formular gespeichert" },
  "form.generatePdf": {
    nl: "Genereer Print-klare PDF",
    de: "Druckfertige PDF erzeugen",
  },
  "form.orderNow": { nl: "Per post versturen", de: "Per Post versenden" },
  "form.emailButton": { nl: "Gratis per e-mail", de: "Kostenlos per E-Mail" },
  "form.restart": { nl: "Nieuw formulier", de: "Neues Formular" },
  "form.demoBanner": {
    nl: "Voorbeeldmodus: velden zijn ingevuld met je profiel en de voorbeeldinstructie. Lege velden zijn niet verzonnen.",
    de: "Beispielmodus: Felder wurden mit Ihrem Profil und der Beispielanweisung ausgefüllt. Leere Felder wurden nicht erfunden.",
  },
  "form.honestyNote": {
    nl: "Controleer alles voor verzending. Onjuiste gegevens kunnen tot afwijzing of opzegging leiden.",
    de: "Bitte prüfen Sie alles vor dem Versand. Falsche Angaben können zur Ablehnung oder Kündigung führen.",
  },
  "form.viewOriginalOverlay": {
    nl: "Origineel formulier (Stirling-stijl)",
    de: "Original-Formular (Stirling-Stil)",
  },
  "form.viewTableLayout": {
    nl: "DIN A4 tabelformaat",
    de: "DIN-A4-Tabellenformat",
  },
  "form.originalLayoutPreserved": {
    nl: "Originele formulieropmaak 100% behouden",
    de: "Originales Formular-Layout zu 100% erhalten",
  },
  "form.cleanTableMode": {
    nl: "Strakke DIN A4 tabel",
    de: "Klares DIN-A4-Tabellenlayout",
  },
  "mail.quotaExceeded": {
    nl: "Je hebt je 3 gratis e-mails gebruikt.",
    de: "Sie haben Ihre 3 kostenlosen E-Mails aufgebraucht.",
  },
  "mail.quotaExceededDesc": {
    nl: "Kies een losse verzending (€ 0,95), een e-mailbundel (10 voor € 4,95) of een Pro-abonnement om onbeperkt te mailen.",
    de: "Wählen Sie einen Einzelversand (0,95 €), ein E-Mail-Paket (10 für 4,95 €) oder das Pro-Abo für unbegrenzten Versand.",
  },
  "mail.guestNote": {
    nl: "1 gratis proefmail per bezoeker — daarna een gratis account (3 e-mails).",
    de: "1 kostenlose Test-Mail pro Besucher — danach ein gratis Konto (3 E-Mails).",
  },
  "mail.guestQuotaExceeded": {
    nl: "Je gratis proefmail is gebruikt.",
    de: "Ihre kostenlose Test-Mail wurde verwendet.",
  },
  "mail.guestQuotaExceededDesc": {
    nl: "Maak een gratis account voor 3 gratis e-mails, of ga verder met downloaden en printen — dat blijft gratis.",
    de: "Erstellen Sie ein kostenloses Konto für 3 Gratis-E-Mails, oder laden Sie herunter und drucken Sie weiter — das bleibt gratis.",
  },
  "mail.guestQuotaCta": {
    nl: "Gratis account aanmaken",
    de: "Gratis Konto erstellen",
  },
  "mail.remainingFree": {
    nl: "Nog {count} van {total} gratis e-mails over",
    de: "Noch {count} von {total} kostenlosen E-Mails übrig",
  },
  "mail.buySingle": {
    nl: "1 e-mail verzenden · € 0,95",
    de: "1 E-Mail senden · 0,95 €",
  },
  "mail.buyBundle": {
    nl: "E-mailbundel (10 voor € 4,95)",
    de: "E-Mail-Paket (10 für 4,95 €)",
  },
  "mail.creditsRemaining": {
    nl: "{count} e-mailcredits beschikbaar",
    de: "{count} E-Mail-Guthaben verfügbar",
  },
  // ── Free email delivery ──────────────────────────────────
  "mail.title": {
    nl: "Gratis per e-mail versturen",
    de: "Kostenlos per E-Mail versenden",
  },
  "mail.subtitle": {
    nl: "De print-PDF gaat als bijlage mee. Ideaal om te proberen of voor een verhuurder die mail accepteert.",
    de: "Die Druck-PDF geht als Anhang mit. Ideal zum Ausprobieren oder für Vermieter, die E-Mail akzeptieren.",
  },
  "mail.freeNote": {
    nl: "Gratis, onbeperkt proberen. Geen postverzending, geen track & trace.",
    de: "Kostenlos und unverbindlich. Kein Postversand, keine Sendungsverfolgung.",
  },
  "mail.to": {
    nl: "E-mailadres ontvanger",
    de: "E-Mail-Adresse des Empfängers",
  },
  "mail.subject": { nl: "Onderwerp", de: "Betreff" },
  "mail.body": { nl: "Bericht", de: "Nachricht" },
  "mail.send": { nl: "E-mail versturen", de: "E-Mail senden" },
  "mail.sent": {
    nl: "E-mail met PDF-bijlage verzonden",
    de: "E-Mail mit PDF-Anhang versendet",
  },
  "mail.sentDemo": {
    nl: "Demo: e-mail niet echt verzonden (geen SMTP of demo-account)",
    de: "Demo: E-Mail nicht wirklich versendet (kein SMTP oder Demo-Konto)",
  },
  "err.email_failed": {
    nl: "De e-mail kon niet worden verzonden. Probeer het later opnieuw.",
    de: "Die E-Mail konnte nicht gesendet werden. Bitte versuchen Sie es später erneut.",
  },
  "err.guest_email_quota_exceeded": {
    nl: "Je gratis proefmail is gebruikt. Maak een gratis account voor 3 gratis e-mails.",
    de: "Ihre kostenlose Test-Mail wurde verwendet. Erstellen Sie ein kostenloses Konto für 3 Gratis-E-Mails.",
  },
  "err.too_many_requests": {
    nl: "Te veel e-mails in korte tijd. Probeer het over een uur opnieuw.",
    de: "Zu viele E-Mails in kurzer Zeit. Bitte versuchen Sie es in einer Stunde erneut.",
  },
  "err.rate_limited": {
    nl: "Even geduld: te veel verzoeken in korte tijd. Probeer het straks opnieuw.",
    de: "Bitte warten: zu viele Anfragen in kurzer Zeit. Versuchen Sie es später erneut.",
  },
  "err.login_locked": {
    nl: "Te veel inlogpogingen. Probeer het over 15 minuten opnieuw.",
    de: "Zu viele Anmeldeversuche. Bitte versuchen Sie es in 15 Minuten erneut.",
  },
  "err.admin_locked": {
    nl: "Te veel foute admin-wachtwoorden. Wacht 15 minuten en probeer opnieuw.",
    de: "Zu viele falsche Admin-Passwörter. Bitte 15 Minuten warten und erneut versuchen.",
  },
  "err.attachment_too_large": {
    nl: "De bijlage is te groot: maximaal 1 MB.",
    de: "Der Anhang ist zu groß: maximal 1 MB.",
  },
  "err.attachment_unsupported": {
    nl: "Dit bestandstype kan niet als bijlage. Denk aan een screenshot (png/jpg), pdf of tekstbestand.",
    de: "Dieser Dateityp kann nicht als Anhang. Denken Sie an einen Screenshot (png/jpg), ein PDF oder eine Textdatei.",
  },
  // ── Landing: forms + free email ──────────────────────────
  "landing.formEyebrow": {
    nl: "Nieuw: formulieren + gratis e-mail",
    de: "Neu: Formulare + Gratis-E-Mail",
  },
  "landing.formTitle": {
    nl: "Scheve foto van een formulier? Wij vullen hem in.",
    de: "Schiefes Foto eines Formulars? Wir füllen es aus.",
  },
  "landing.formText": {
    nl: "Upload een foto van een papieren formulier — zoals een Mieterselbstauskunft — en de AI vult hem in met je profiel. Gratis per e-mail versturen om het te proberen, of betaald per post met track & trace.",
    de: "Laden Sie ein Foto eines Papierformulars hoch – z. B. eine Mieterselbstauskunft – und die KI füllt es mit Ihrem Profil aus. Kostenlos per E-Mail versenden zum Ausprobieren oder bezahlt per Post mit Sendungsverfolgung.",
  },
  "landing.formPoint1": {
    nl: "AI leest scheve of oude foto's en vult je gegevens in",
    de: "KI liest schiefe oder alte Fotos und trägt Ihre Daten ein",
  },
  "landing.formPoint2": {
    nl: "Gratis per e-mail met PDF-bijlage — altijd, voor iedereen",
    de: "Kostenlos per E-Mail mit PDF-Anhang – immer, für alle",
  },
  "landing.formPoint3": {
    nl: "Betaald per post via PostNL of Deutsche Post, ook aangetekend",
    de: "Bezahlt per Post über PostNL oder Deutsche Post, auch als Einschreiben",
  },
  "landing.formCta": {
    nl: "Probeer een formulier",
    de: "Formular ausprobieren",
  },
  "form.emailDefaultText": {
    nl: "In de bijlage vindt u het ingevulde formulier als PDF: {title}.",
    de: "Im Anhang finden Sie das ausgefüllte Formular als PDF: {title}.",
  },
  "admin.mixedBundle": {
    nl: "Selecteer alleen brieven of alleen formulieren voor één printbundel.",
    de: "Wählen Sie für einen Druckstapel nur Briefe oder nur Formulare aus.",
  },
  "guest.eyebrow": {
    nl: "Gratis proberen · geen account nodig",
    de: "Kostenlos testen · kein Konto nötig",
  },
  "guest.title": {
    nl: "Formulierfoto uploaden, gratis laten invullen.",
    de: "Formularfoto hochladen, kostenlos ausfüllen lassen.",
  },
  "guest.subtitle": {
    nl: "Maak een foto van een papieren formulier — ook scheef of met slecht licht. De AI vult je gegevens in, jij downloadt de PDF of mailt hem gratis naar de verhuurder of instantie.",
    de: "Fotografieren Sie ein Papierformular – auch schief oder bei schlechtem Licht. Die KI trägt Ihre Daten ein, Sie laden die PDF herunter oder mailen sie kostenlos an Vermieter oder Behörde.",
  },
  "guest.pill1": { nl: "Ook iPhone-HEIC foto's", de: "Auch iPhone-HEIC-Fotos" },
  "guest.pill2": { nl: "Gratis per e-mail", de: "Kostenlos per E-Mail" },
  "guest.pill3": { nl: "Niets opgeslagen", de: "Nichts gespeichert" },
  "guest.stepUpload": { nl: "Uploaden", de: "Hochladen" },
  "guest.stepAnalyze": { nl: "AI vult in", de: "KI füllt aus" },
  "guest.stepReview": { nl: "Download of mail", de: "Download oder Mail" },
    "guest.senderAddress": { nl: "Naam en adres", de: "Name und Adresse" },
  "cookie.title": { nl: "Cookies", de: "Cookies" },
  "cookie.text": {
    nl: "PostAI gebruikt alleen noodzakelijke cookies om je sessie te laten werken — geen tracking of advertenties.",
    de: "PostAI verwendet nur notwendige Cookies, damit deine Sitzung funktioniert — kein Tracking, keine Werbung.",
  },
  "cookie.link": { nl: "Lees meer in de cookieverklaring", de: "Mehr im Cookie-Hinweis lesen" },
  "cookie.accept": { nl: "Akkoord", de: "Akzeptieren" },
  "auth.continueWithGoogle": { nl: "Doorgaan met Google", de: "Mit Google fortfahren" },
  "auth.continueWithApple": { nl: "Doorgaan met Apple", de: "Mit Apple fortfahren" },
  "auth.continueBtn": { nl: "Verder", de: "Weiter" },
  "auth.passkeyTitle": { nl: "Inloggen met je passkey", de: "Mit Passkey anmelden" },
  "auth.passkeyText": {
    nl: "Je browser vraagt om je vingerafdruk, gezicht of beveiligingssleutel.",
    de: "Ihr Browser fragt nach Fingerabdruck, Gesicht oder Sicherheitsschlüssel.",
  },
  "auth.passkeyPending": { nl: "Wacht op je passkey…", de: "Warte auf Ihren Passkey…" },
  "auth.passkeyFailed": {
    nl: "Dat lukte niet. Probeer opnieuw of gebruik je wachtwoord.",
    de: "Das hat nicht geklappt. Versuchen Sie es erneut oder verwenden Sie Ihr Passwort.",
  },
  "auth.passkeyRetry": { nl: "Opnieuw proberen", de: "Erneut versuchen" },
  "auth.usePassword": { nl: "Wachtwoord gebruiken", de: "Passwort verwenden" },
  "auth.otherEmail": { nl: "Ander e-mailadres", de: "Andere E-Mail-Adresse" },
  "auth.signupTitle": { nl: "Account aanmaken", de: "Konto erstellen" },
  "auth.signupText": {
    nl: "Je e-mailadres is nieuw. In één stap een account met een passkey — geen wachtwoord nodig.",
    de: "Ihre E-Mail-Adresse ist neu. In einem Schritt ein Konto mit einem Passkey – kein Passwort nötig.",
  },
  "auth.setupPasskey": { nl: "Passkey instellen", de: "Passkey einrichten" },
  "auth.nameStepTitle": { nl: "Hoe heet je?", de: "Wie heißt du?" },
  "auth.nameStepText": {
    nl: "Alleen je voornaam — voor je dashboard en de aanhef in je e-mails.",
    de: "Nur Ihr Vorname – für Ihr Dashboard und die Anrede in Ihren E-Mails.",
  },
  "auth.namePlaceholder": { nl: "Voornaam", de: "Vorname" },
  "auth.skipForNow": { nl: "Straks", de: "Später" },
  "auth.nameSaved": { nl: "Fijn je te ontmoeten, {name}!", de: "Schön, Sie kennenzulernen, {name}!" },
  "dash.passkeyTitle": { nl: "Inloggen met één tik", de: "Mit einem Klick anmelden" },
  "dash.passkeyText": {
    nl: "Zet een passkey op zodat je de volgende keer inlogt zonder wachtwoord — met je vingerafdruk, gezicht of sleutel.",
    de: "Richten Sie einen Passkey ein und melden Sie sich beim nächsten Mal ohne Passwort an – mit Fingerabdruck, Gesicht oder Schlüssel.",
  },
  "dash.passkeyCta": { nl: "Passkey instellen", de: "Passkey einrichten" },
  "dash.passkeyDone": {
    nl: "Klaar! De volgende keer log je in met je passkey.",
    de: "Fertig! Beim nächsten Mal melden Sie sich mit Ihrem Passkey an.",
  },
  "dash.passkeyDismiss": { nl: "Niet nu", de: "Jetzt nicht" },
"guest.yourDetails": { nl: "Jouw gegevens", de: "Ihre Daten" },
  "guest.senderNeeded": {
    nl: "Plak je naam en adres in één vak — bijvoorbeeld Jan de Vries, Lindenstraße 14, 52064 Aachen. Dan vullen wij het formulier meteen voor je in.",
    de: "Fügen Sie Name und Adresse in einem Feld ein – z. B. Jan de Vries, Lindenstraße 14, 52064 Aachen. Dann füllen wir das Formular sofort für Sie aus.",
  },
  "guest.done": {
    nl: "Formulier ingevuld — controleer de velden.",
    de: "Formular ausgefüllt – bitte Felder prüfen.",
  },
  "guest.demoBanner": {
    nl: "Voorbeeldmodus: alleen je eigen gegevens zijn ingevuld. Onbekende velden zijn bewust leeg gelaten.",
    de: "Beispielmodus: nur Ihre eigenen Daten wurden eingetragen. Unbekannte Felder bleiben bewusst leer.",
  },
  "guest.summaryLabel": {
    nl: "Wat de AI herkende",
    de: "Was die KI erkannt hat",
  },
  "guest.formFallbackTitle": {
    nl: "Ingevuld formulier",
    de: "Ausgefülltes Formular",
  },
  "guest.emailBody": {
    nl: "In de bijlage vindt u het ingevulde formulier als PDF: {title}.",
    de: "Im Anhang finden Sie das ausgefüllte Formular als PDF: {title}.",
  },
  "guest.privacyNote": {
    nl: "Je upload wordt alleen op dit moment gelezen. Er wordt niets opgeslagen zonder account.",
    de: "Ihr Upload wird nur für diesen Moment gelesen. Ohne Konto wird nichts gespeichert.",
  },
  "guest.postalTitle": {
    nl: "Liever per post verzonden?",
    de: "Lieber per Post versenden?",
  },
  "guest.postalText": {
    nl: "Met een gratis account laten we het formulier op A4 printen en per PostNL of Deutsche Post versturen — ook aangetekend, met track & trace.",
    de: "Mit einem kostenlosen Konto drucken wir das Formular auf A4 und versenden es per PostNL oder Deutsche Post – auch als Einschreiben mit Sendungsverfolgung.",
  },
  "guest.postalCta": {
    nl: "Gratis account aanmaken",
    de: "Kostenloses Konto erstellen",
  },
  "guest.benefit1": {
    nl: "Geen account, geen abonnement",
    de: "Kein Konto, kein Abo",
  },
  "guest.benefit2": {
    nl: "Ook scheve en donkere foto's",
    de: "Auch schiefe und dunkle Fotos",
  },
  "guest.benefit3": {
    nl: "Jij controleert elk veld",
    de: "Sie prüfen jedes Feld",
  },
  "guest.accountCta": {
    nl: "Zelf je vaste gegevens opslaan en vaker versturen? Met een account vult PostAI alles automatisch in en verstuurt het per post.",
    de: "Ihre Stammdaten speichern und öfter senden? Mit einem Konto füllt PostAI alles automatisch aus und versendet per Post.",
  },
  "guest.accountCtaButton": { nl: "Gratis starten", de: "Kostenlos starten" },
  "guest.pickForm": {
    nl: "Of kies direct een formulier — geen foto nodig",
    de: "Oder wählen Sie direkt ein Formular – kein Foto nötig",
  },
  "guest.pickFormHint": {
    nl: "We vullen je naam, adres en geboortedatum alvast in. Je past de rest zelf aan.",
    de: "Name, Adresse und Geburtsdatum werden vorausgefüllt. Den Rest passen Sie selbst an.",
  },
  "gen.pickFormHint": {
    nl: "Direct voorgevuld met het gekozen afzenderprofiel — daarna per post of e-mail versturen.",
    de: "Direkt mit dem gewählten Absenderprofil vorausgefüllt – danach per Post oder E-Mail versenden.",
  },
  "gen.templateApplied": {
    nl: "Formulier voorgevuld met je profiel — controleer de velden.",
    de: "Formular mit Ihrem Profil vorausgefüllt – bitte Felder prüfen.",
  },
  "privacy.exportTitle": {
    nl: "Mijn gegevens downloaden (AVG/DSGVO)",
    de: "Meine Daten herunterladen (DSGVO)",
  },
  "privacy.exportText": {
    nl: "Ontvang een JSON-bestand met je account, brieven, ontvangers, afzenderprofielen, termijnen en bestellingen.",
    de: "Erhalten Sie eine JSON-Datei mit Konto, Briefen, Empfängern, Absenderprofilen, Fristen und Bestellungen.",
  },
  "privacy.exportCta": {
    nl: "Download mijn data",
    de: "Meine Daten herunterladen",
  },
  "privacy.exportDone": {
    nl: "Gegevensbestand gedownload",
    de: "Datendatei heruntergeladen",
  },
  "privacy.deleteTitle": {
    nl: "Account en gegevens verwijderen",
    de: "Konto und Daten löschen",
  },
  "privacy.deleteText": {
    nl: "Dit verwijdert je account, brieven, ontvangers, afzenderprofielen, termijnen en bestellingen definitief. Deze actie kan niet ongedaan worden gemaakt.",
    de: "Dies löscht Konto, Briefe, Empfänger, Absenderprofile, Fristen und Bestellungen endgültig. Diese Aktion kann nicht rückgängig gemacht werden.",
  },
  "privacy.deleteConfirmLabel": {
    nl: "Typ {keyword} om te bevestigen",
    de: "Geben Sie {keyword} ein, um zu bestätigen",
  },
  "privacy.deleteKeyword": { nl: "VERWIJDEREN", de: "LÖSCHEN" },
  "privacy.deleteCta": {
    nl: "Verwijder mijn account",
    de: "Mein Konto löschen",
  },
  "privacy.deleteDone": {
    nl: "Account en gegevens verwijderd",
    de: "Konto und Daten gelöscht",
  },
  "privacy.demoProtected": {
    nl: "Het demo-account is beschermd en kan niet worden verwijderd.",
    de: "Das Demo-Konto ist geschützt und kann nicht gelöscht werden.",
  },
  "privacy.rights": {
    nl: "Je hebt recht op inzage, correctie en verwijdering. Deze twee knoppen regelen dat direct.",
    de: "Sie haben Recht auf Auskunft, Berichtigung und Löschung. Diese beiden Schaltflächen erledigen das direkt.",
  },
  "notif.title": { nl: "Meldingen", de: "Benachrichtigungen" },
  "notif.open": { nl: "Meldingen openen", de: "Benachrichtigungen öffnen" },
  "notif.empty": {
    nl: "Nog geen meldingen",
    de: "Noch keine Benachrichtigungen",
  },
  "notif.emptyText": {
    nl: "Zodra een betaling binnenkomt of een brief verstuurd is, zie je het hier.",
    de: "Sobald eine Zahlung eingeht oder ein Brief versendet wird, erscheint es hier.",
  },
  "notif.markAll": { nl: "Alles gelezen", de: "Alle gelesen" },
  "notif.new": { nl: "{count} nieuw", de: "{count} neu" },
  "notif.orderPaid": {
    nl: "Betaling ontvangen · {title}",
    de: "Zahlung eingegangen · {title}",
  },
  "notif.orderPaidText": {
    nl: "We printen en versturen je brief binnen één werkdag.",
    de: "Wir drucken und versenden Ihren Brief innerhalb eines Werktags.",
  },
  "notif.orderSent": {
    nl: "Brief verzonden · {title}",
    de: "Brief versendet · {title}",
  },
  "notif.orderSentText": {
    nl: "Track & trace: {code}",
    de: "Sendungsnummer: {code}",
  },
  "notif.orderSentNoCode": {
    nl: "Je brief is overgedragen aan PostNL of Deutsche Post.",
    de: "Ihr Brief wurde an PostNL oder Deutsche Post übergeben.",
  },
  "notif.viewOrders": { nl: "Bekijk verzendingen", de: "Sendungen ansehen" },
  "err.demo_account_protected": {
    nl: "Het demo-account kan niet worden verwijderd.",
    de: "Das Demo-Konto kann nicht gelöscht werden.",
  },
  "guest.templateSummary": {
    nl: "Formulier vooraf ingevuld met je gegevens. Controleer en vul de resterende velden aan.",
    de: "Formular mit Ihren Daten vorausgefüllt. Bitte prüfen und restliche Felder ergänzen.",
  },
  "mail.letterBody": {
    nl: "In de bijlage vindt u de PDF van de brief: {title}.",
    de: "Im Anhang finden Sie das PDF des Schreibens: {title}.",
  },
  "err.unfinished_template": {
    nl: "Vul eerst alle velden tussen vierkante haken in voordat je deze brief per e-mail of post verstuurt.",
    de: "Bitte füllen Sie zuerst alle Platzhalter in eckigen Klammern aus, bevor Sie den Brief per E-Mail oder Post versenden.",
  },
  "nav.freeTool": { nl: "Gratis tool", de: "Gratis-Tool" },
  "landing.formFreeCta": {
    nl: "Gratis proberen zonder account",
    de: "Kostenlos ohne Konto testen",
  },
  "landing.formFreeNote": {
    nl: "Vult je gegevens in en mailt gratis — geen account nodig.",
    de: "Füllt Ihre Daten ein und mailt kostenlos – kein Konto nötig.",
  },
} satisfies Record<string, Entry>;

export type MessageKey = keyof typeof messages;
export type Vars = Record<string, string | number>;

export function translate(
  locale: Locale,
  key: MessageKey,
  vars?: Vars,
): string {
  const entry: Entry | undefined = messages[key];
  // Defensive: a dynamic key from data must never crash the whole client tree.
  if (!entry) {
    if (process.env.NODE_ENV !== "production")
      console.error("[i18n] missing key", key);
    return String(key);
  }
  let text = entry[locale] ?? entry.nl;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.split(`{${name}}`).join(String(value));
    }
  }
  return text;
}

/** Maps an API error code (e.g. "invalid_credentials") to its message key. */
export function errorKey(code: string): MessageKey {
  const key = `err.${code}`;
  return (key in messages ? key : "err.generic") as MessageKey;
}

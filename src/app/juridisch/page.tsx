import Link from "next/link";
import { ArrowLeft, FileText, Landmark, ShieldCheck } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { getServerT } from "@/i18n/server";
import { MarketingShell } from "@/components/layout/marketing-shell";
import { FlagPair } from "@/components/ui/flags";
import { Card } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function LegalPage() {
  const [user, { locale, t }] = await Promise.all([getCurrentUser(), getServerT()]);
  const isDe = locale === "de";

  return (
    <MarketingShell isLoggedIn={Boolean(user)}>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6 lg:py-16">
        <div>
          <Link href="/" className="flex w-fit items-center gap-1.5 text-sm font-semibold text-mute transition hover:text-ink">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t("auth.backHome")}
          </Link>
          <p className="eyebrow mt-5">AVG / DSGVO</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-ink sm:text-4xl">{t("legal.title")}</h1>
          <p className="mt-2 text-base text-mute">{t("legal.subtitle")}</p>
        </div>

        <Card id="privacy" className="scroll-mt-24 space-y-4 p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="text-xl font-semibold text-slate-950">
              {isDe ? "Datenschutzerklärung (DSGVO)" : "Privacyverklaring (AVG / DSGVO)"}
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">{t("privacy.text")}</p>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600">
            <li>
              {isDe
                ? "Lokales Profil („Meine Daten“): wird ausschließlich im localStorage Ihres Browsers gespeichert und lässt sich jederzeit löschen."
                : "Lokaal profiel (“Mijn gegevens”): wordt uitsluitend opgeslagen in de localStorage van uw browser en kan op elk moment worden gewist."}
            </li>
            <li>
              {isDe
                ? "Notwendige Speicherung: PostAI verwendet die httpOnly-Sitzungscookies für Anmeldung/Sicherheit und einen Sprach-Cookie für Ihre Spracheinstellung. Es gibt keine Analyse- oder Marketing-Cookies. Die App speichert keine Briefe oder Kontodaten offline."
                : "Noodzakelijke opslag: PostAI gebruikt httpOnly-sessiecookies voor inloggen en beveiliging en een taalcookie voor je taalkeuze. Er zijn geen analytics- of marketingcookies. Brieven en accountgegevens worden niet offline opgeslagen."}
            </li>
            <li>
              {isDe
                ? "Absenderprofile, Briefe & Bestellungen: werden verschlüsselt übertragen und in PostgreSQL gespeichert, geschützt durch httpOnly-Sitzungen."
                : "Afzenderprofielen, brieven en bestellingen: worden beveiligd opgeslagen in PostgreSQL, afgeschermd met httpOnly-sessiecookies."}
            </li>
            <li>
              {isDe
                ? "KI-Verarbeitung: Je nach aktiver, vom Administrator getesteter Einstellung werden hochgeladene Scans/PDFs an OpenAI übermittelt oder auf dem PostAI-Host durch Ollama verarbeitet. Es gibt keinen automatischen Anbieterwechsel; Uploads werden nicht dauerhaft als Datei archiviert."
                : "AI-verwerking: afhankelijk van de door de beheerder ingestelde en geteste provider worden uploads naar OpenAI gestuurd of op de PostAI-host met Ollama verwerkt. Er is geen automatische fallback naar een andere provider; uploads worden niet blijvend als losse bestanden bewaard."}
            </li>
            <li>
              {isDe
                ? "Fristen: Zu Ihrem Konto speichern wir Titel, Aktionstag, Erinnerungszeitraum, optionale Notiz und Briefverknüpfung. Einen Datumsvorschlag speichern wir mit dem Brief. Erst wenn Sie ihn bestätigen, erscheint ein Eintrag im Kalender. Wird der Brief gelöscht, bleibt die Aufgabe separat erhalten. Löschen Sie sie bei Bedarf im Fristenkalender. Im geteilten Demokonto bitte nur Beispieldaten verwenden."
                : "Agenda: bij je account bewaren we de titel, actiedatum, gekozen herinnering, optionele notitie en koppeling met een brief. Een datumvoorstel bewaren we bij de brief. Pas na jouw bevestiging verschijnt er een taak in je agenda. Verwijder je de brief, dan blijft de taak apart bestaan. Je kunt die verwijderen in Mijn agenda. Gebruik in de gedeelde demo alleen voorbeeldgegevens."}
            </li>
            <li>
              {isDe
                ? "Kalenderexport: Die .ics-Datei entsteht in Ihrem Browser. Sie enthält Termine, zukünftige Erinnerungen und auf Wunsch die Titel, jedoch keine Brieftexte oder Notizen. Der Import in Ihre Kalender-App ist einmalig. Ändern oder löschen Sie den importierten Termin dort separat."
                : "Kalenderexport: de browser maakt het .ics-bestand met datums, toekomstige herinneringen en desgewenst titels, zonder briefinhoud of notities. Na import beheert je agenda-app een aparte kopie. Wijzig of verwijder die kopie ook daar."}
            </li>
            <li>
              {isDe
                ? "Zahlungen: Abwicklung über Stripe Checkout (iDEAL, PayPal, SEPA-Lastschrift, Kreditkarte). PostAI speichert keine Zahlungsdaten."
                : "Betalingen: verlopen via Stripe Checkout (iDEAL, PayPal, SEPA-incasso, creditcard). PostAI slaat zelf geen bank- of kaartgegevens op."}
            </li>
          </ul>
        </Card>

        <Card id="voorwaarden" className="scroll-mt-24 space-y-4 p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent-50 text-accent-600">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="text-xl font-semibold text-slate-950">
              {isDe ? "Allgemeine Geschäftsbedingungen (AGB)" : "Algemene voorwaarden"}
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            {isDe
              ? "PostAI unterstützt Sie bei der Formulierung, Formatierung (DIN 5008) und dem physischen Versand von Briefen über PostNL und die Deutsche Post. Die automatisch erzeugten Texte stellen keine individuelle Rechts- oder Steuerberatung dar. Bitte prüfen Sie Empfängeradresse, Fristen, Beträge und Inhalt vor dem Versand sorgfältig."
              : "PostAI ondersteunt u bij het opstellen, opmaken (DIN 5008) en fysiek versturen van brieven via PostNL en Deutsche Post. Automatisch gegenereerde teksten en sjablonen vormen geen individueel juridisch of fiscaal advies. Controleer ontvangersadres, termijnen, bedragen en inhoud altijd zorgvuldig voordat u verzendt."}
          </p>
          <p className="text-sm leading-relaxed text-slate-600">
            {isDe
              ? "Preise inkl. MwSt.: Standardbrief € 4,95 · Einschreiben € 11,95 · Pro-Abo € 14,95/Monat (monatlich kündbar)."
              : "Prijzen inclusief btw: standaard brief € 4,95 · aangetekend / Einschreiben € 11,95 · Pro-abonnement € 14,95 per maand (maandelijks opzegbaar)."}
          </p>
        </Card>

        <Card id="colofon" className="scroll-mt-24 space-y-4 p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-700">
              <Landmark className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="text-xl font-semibold text-slate-950">{isDe ? "Impressum" : "Colofon"}</h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            <span className="inline-flex items-center gap-2 font-medium text-ink">
              CollaBrains PostAI · Cross-Border Mail Service
              <FlagPair size="xs" />
            </span>
            <br />
            {isDe
              ? "Kontakt: support@postai.app · Diese Vorlage kann vor dem Produktivbetrieb um Ihre vollständigen Handelsregister- und USt-IdNr.-Angaben ergänzt werden."
              : "Contact: support@postai.app · Vul voor livegang uw volledige KvK-/Handelsregisternummer, btw-identificatienummer en vestigingsadres aan."}
          </p>
        </Card>
      </div>
    </MarketingShell>
  );
}

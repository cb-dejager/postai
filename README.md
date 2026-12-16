# PostAI – brieven met AI, geprint & verstuurd

Tweetalige (NL/DE) Next.js-app voor expats, grensarbeiders, ZZP'ers en boekhouders.
Upload een foto of PDF van een officiële brief, laat AI (gpt-4o) het antwoord opstellen in
DIN 5008-formaat, controleer het in de live A4-preview en laat het printen en versturen via
PostNL of Deutsche Post.

## Stack

- Next.js 16 (App Router) + React 19 + Tailwind CSS 4 + Lucide icons
- PostgreSQL via Drizzle ORM (`src/db/schema.ts`)
- Authenticatie: e-mail/wachtwoord (scrypt), httpOnly sessie-cookie, sessies gehasht in de database
- OpenAI `gpt-4o` (foto's en PDF's); alleen lokale ontwikkeling heeft demo-fallback zonder API-sleutel, productie faalt gesloten
- Stripe Checkout: iDEAL, PayPal, SEPA Direct Debit en creditcard (+ Pro-abonnement)
- jsPDF voor de print-klare DIN 5008-PDF; `@media print` voor het afdrukken van de A4-preview

## Snel starten

Vereist Node.js 24 (zie `engines` in `package.json`; CI en de Dockerfile gebruiken dezelfde versie).

```bash
cp .env.example .env.local   # vul lokale configuratie in
npm ci
# Na beoordeling van de versiebeheerste SQL-migratie, voor een lege lokale database:
npm run db:migrate
npm run dev
```

Gebruik nooit `drizzle-kit push` tegen productie. De versiebeheerste migratiereeks wordt in CI op een geïsoleerde PostgreSQL 16-testdatabase toegepast via de Playwright global setup. Test schemawijzigingen lokaal alleen op een aparte database waarvan de naam eindigt op `_test`; bekijk SQL-migraties voordat je ze op een andere omgeving toepast.

Op `/` opent **Probeer de demo** de gedeelde voorbeeldwerkruimte (`demo@postai.app` / `demo1234`). Gebruik hier alleen fictieve gegevens. Voor dit account worden OpenAI en Stripe niet aangeroepen, ook wanneer er live sleutels staan. De envelop opent een lokale voorbeeldbrief zonder login.

## Sessies en preview

- E-mailaccounts en beheer gebruiken aparte sessies. De website gebruikt HttpOnly-cookies. In een ingesloten HTTPS-preview zijn ze beveiligd en gepartitioneerd.
- Als de browser de cookie niet terugstuurt, kan het tabblad een tijdelijk sessietoken gebruiken. De app slaat geen nieuwe sessietokens op in localStorage. Als ook sessionStorage geweigerd wordt, blijft het token alleen in het actieve document. Intern navigeren blijft mogelijk; na volledig herladen is opnieuw inloggen nodig.
- Het persoonlijke profiel is in deze browser per account gescheiden. Bij geblokkeerde opslag meldt de app dat het tijdelijk in het geheugen blijft. Cliëntprofielen worden apart in PostgreSQL opgeslagen. Klantnummers en referenties doorgeven aan de generator is optioneel.
- Beheersessies zijn willekeurig per login, maximaal 12 uur geldig en op de server intrekbaar. Gebruik **Vergrendelen** na het werk. Rotatie van `ADMIN_PASSWORD` maakt oude sessies ongeldig. Beheer databaseschema's uitsluitend met beoordeelde, versiebeheerste Drizzle-migraties.

## Agenda en herinneringen

- De agenda-tabellen en datum-/afzenderkoppelingen zitten in het schema en de versiebeheerste Drizzle-migratie. Nieuwe demo-werkruimtes krijgen bij aanmaak zes voorbeelden. De datumweergave en herinneringen gaan uit van de Nederlandse/Duitse kalenderdag.
- De generator vraagt met `includeDeadline=1` een optioneel `deadlineHint` naast de gebruikelijke briefvelden. Het model levert met Structured Outputs een kort citaat; PostAI haalt hieruit alleen een expliciete datum met jaartal. De app berekent geen wettelijke termijnen of bezorggaranties. Controleer de uitkomst aan de hand van het origineel. Alleen de twee meegeleverde scans (gecontroleerd op inhoud) leveren in de demo een voorbeeldvoorstel.
- Kies **In agenda zetten**, controleer de actiedatum en kies een herinnering. Bij ‘vóór’ of een verlopen datum vul je zelf een dag in. Een nieuw concept en de bijbehorende taak worden in één transactie opgeslagen. Alleen een verwijzing naar het gekozen cliëntprofiel wordt bij de brief bewaard. Bij verwijdering van dat profiel moet je een nieuwe afzender kiezen en de brief controleren.
- Onder `/agenda` kun je ook losse taken plannen en meerdere acties aan dezelfde brief koppelen. De beveiligde routes `/api/deadlines` en `/api/deadlines/[id]` ondersteunen lezen, aanmaken, wijzigen en verwijderen. Wijzigingen vanuit de app bevatten een revisienummer om overschrijven vanuit een oud tabblad te voorkomen. Het verwijderen van een brief verbreekt alleen de koppeling. Afronden van een taak blijft een expliciete keuze, ook na betaling of verzending.
- De zijbalk en de tab **Herinneringen** tonen openstaande taken vanaf 0, 1, 3, 7 of 14 dagen voor de actiedatum. Er worden geen e-mails of pushberichten verzonden. Exporteer één taak of alle openstaande termijnen vanaf vandaag naar een **.ics**-bestand. Het bestand bevat afspraken van een hele dag en, voor zover nog toekomstig, meldingen om 09.00 uur Amsterdam/Berlijn met zomertijdcorrectie. Controleer na import of de kalenderapp deze meldingen ondersteunt. De export bevat geen notities, bijlagen of profielvelden. Je kunt ook de titels verbergen. Dit is eenmalige import, geen synchronisatie.

## Printwachtrij

1. Open `/admin`, ontgrendel met het geconfigureerde `ADMIN_PASSWORD` en filter op land, status of zoekterm.
2. Controleer een individuele A4 of selecteer meerdere open orders en kies **Download printbundel**. Print enkelzijdig op A4, ware grootte (100%), zonder extra marges of kop-/voetteksten. Iedere brief begint op een eigen vel.
3. Een download is geen verzendbevestiging. Printen, inpakken en afgeven bij PostNL of Deutsche Post zijn handmatige stappen, geen automatische boeking bij de vervoerder. Markeer alleen werkelijk afgegeven brieven als verstuurd en voeg desgewenst de track & trace-code toe. Testorders zijn niet voor fysieke verzending bedoeld.


## Omgevingsvariabelen

| Variabele | Doel |
| --- | --- |
| `DATABASE_URL` | PostgreSQL-verbinding |
| `NEXT_PUBLIC_APP_URL` | Publieke basis-URL voor Stripe-redirects (bijv. `https://postai.example.com`) |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | AI-analyse (productie vereist een geldige sleutel) |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | Stripe Checkout en ondertekende webhook (productie vereist configuratie) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | E-mailtransport; productie verstuurt geen gesimuleerde e-mails |
| `POSTAI_SETTINGS_ENCRYPTION_KEY` | Vereiste stabiele 32-byte hex-sleutel voor encryptie van admin-opgeslagen Stripe/SMTP geheimen |
| `ADMIN_PASSWORD` | Sterk uniek wachtwoord voor toegang tot `/admin` |
| `AI_PROVIDER` | `openai` (standaard) of `ollama`; wisselt de actieve AI-provider |
| `OLLAMA_BASE_URL` / `OLLAMA_MODEL` | Optionele self-hosted Ollama (server-side, nooit `NEXT_PUBLIC_*`); zie `.env.example` |
| `STIRLING_PDF_BASE_URL` | Optionele Stirling-PDF-service voor OCR; leeg = ingebouwde OCR |
| `TEST_DATABASE_URL` | **Alleen testen:** lokale PostgreSQL-URL die eindigt op `_test`; vereist voor `npm run test:e2e` |

## Stripe

1. Activeer in het Stripe Dashboard **iDEAL**, **PayPal** en **SEPA Direct Debit**.
2. Voeg een webhook toe op `https://<jouw-domein>/api/stripe/webhook` met de events
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `checkout.session.async_payment_failed`, `checkout.session.expired`,
   `customer.subscription.created`, `customer.subscription.updated` en
   `customer.subscription.deleted`.
3. Zet het signing secret in `STRIPE_WEBHOOK_SECRET` of de afgeschermde admininstellingen.

Productie vereist echte Stripe-configuratie; zonder provider wordt checkout geweigerd. iDEAL en SEPA zijn asynchrone betaalmethoden; de webhook synchroniseert de bestelstatus. Betaalde email-credit Checkout Sessions worden idempotent verwerkt. De succespagina verifieert de betaling ook zelf bij Stripe. Bewaar `POSTAI_SETTINGS_ENCRYPTION_KEY` stabiel en beveiligd; verlies of wijziging van de sleutel maakt opgeslagen geheimen onleesbaar.

## Projectstructuur

```
src/
  app/
    page.tsx                  Landingspagina
    login/                    Inloggen / registreren / demo
    (app)/                    Beveiligde dashboard-layout met sidebar
      dashboard/              Overzicht met statistieken en openstaande termijnen
      agenda/                 Maandkalender, herinneringen en lokale iCalendar-export
      generator/              AI brief-generator (upload / 1-klik voorbeeldbrieven → analyse → preview/PDF)
      sjablonen/              12 tweetalige NL/DE briefsjablonen met automatische profielinvulling
      brieven/                Brieven: lijst, blanco brief, dupliceren, bewerken, verwijderen
      contacten/              Ontvangers / instanties (CRUD)
      clienten/               Cliënt- & afzenderprofielen in PostgreSQL (CRUD, voor boekhouders/Steuerberater)
      bestellingen/           Verzendingen, A4-snapshotpreview, PDF-herdownload en annuleren
      checkout/               Verzendkeuze, afzenderwissel en betaling (+ succes-pagina)
      profiel/                Mijn gegevens (User Knowledge localStorage + handtekening-canvas + cloud-kopie + AVG-banner)
    juridisch/                Tweetalige privacyverklaring (AVG/DSGVO), voorwaarden en colofon
    admin/                    Print-dashboard (ADMIN_PASSWORD, zoek-/landfilter, A4-preview, Print-PDF, CSV-export)
    api/                      Route Handlers (auth, deadlines, letters, contacts, profiles, orders, checkout, webhook, admin)
  components/                 UI-kit, layout, landing, generator, dashboard, admin, …
  lib/
    auth/                     Wachtwoorden, sessies, admin-toegang
    agenda/                   Datumcontrole, agenda-opslag, voorbeelden en iCalendar
    letters/                  OpenAI-integratie en DIN 5008-layout
    pdf/                      jsPDF-export
    profile/repository.ts     Profielopslag (localStorage) — wissel naar Supabase hier
    payments.ts               Stripe-logica
    seed.ts                   Demo-data
  i18n/                       NL/DE-woordenboek en taalschakelaar
  db/                         Drizzle-schema en client
```

## Meldingencentrum

- **Bel in de app-shell** (desktop-zijbalk én mobiele header) met ongelezen-teller en een
  tweetalige feed. Tekst wordt client-side in NL/DE samengesteld; de database bewaart alleen
  `kind` (`order_paid` / `order_sent`) en een kleine payload.
- **Automatisch aangemaakt** bij een geslaagde betaling (`markOrderPaid`, ook vanuit de
  Stripe-webhook) en wanneer de printkamer een bestelling op *verstuurd* zet (inclusief
  track & trace-code).
- **API:** `GET /api/notifications` (nieuwste items + ongelezen teller) en
  `POST /api/notifications` met `{ action: "mark_all" }` of `{ action: "mark_read", id }`.
- **Robuustheid:** meldingen zijn niet-kritisch (fouten blokkeren nooit een betaling) en de
  vertaalfunctie valt terug op de sleutel in plaats van de hele client te laten crashen.

## Dashboard: formulier-bibliotheek & AVG-selfservice

- **Formulier-bibliotheek in het dashboard:** het tabblad *Formulier invullen* in `/generator`
  biedt naast een foto nu ook de vier herkenbare formulieren (Mieterselbstauskunft,
  Kfz-Schadenmeldung, SEPA-Lastschriftmandat, Huurdersverklaring). Ze worden voorgevuld met het
  gekozen **afzenderprofiel** (ook cliënt/mandant, inclusief geboortedatum, telefoon, e-mail en
  IBAN) via `src/lib/forms/library.ts` — geen AI-call nodig. Daarna opslaan, gratis mailen of
  **per post** afrekenen via de normale checkout (snapshot bewaart de velden voor de printkamer).
- **AVG/DSGVO-selfservice** (`/profiel`):
  - `GET /api/privacy/export` → JSON-download met account, brieven, ontvangers, cliëntprofielen,
    termijnen en bestellingen (plus het lokale kennisprofiel, client-side toegevoegd).
  - `POST /api/privacy/delete` → recht op vergetelheid: verwijdert account en alle gerelateerde
    rijen via cascade en logt uit. Bevestiging vereist `VERWIJDEREN`/`LÖSCHEN`; het gedeelde
    demo-account is beschermd (`409`).

## Publieke gratis tool (/gratis)

- **Zonder account:** `/gratis` laat iedereen een formulierfoto uploaden, automatisch laten invullen
  en de PDF downloaden of **gratis per e-mail** versturen. Bedoeld als vrijblijvende kennismaking
  en als SEO-landingspagina (opgenomen in `sitemap.xml`, toegestaan in `robots.txt`).
- **Niets opgeslagen:** de publieke routes `POST /api/public/fill-form` en
  `POST /api/public/send-email` schrijven niet naar de database; ze gebruiken geen account en
  bewaren de upload niet. De AI-route draait voor gasten altijd in voorbeeldmodus.
- **Misbruikbeveiliging:** `src/lib/rate-limit.ts` begrenst per bezoeker (IP + user-agent)
  op 5 AI-analyses en 5 e-mailpogingen per uur, plus **1 gratis proefmail per bezoeker per
  24 uur** (`FREE_EMAILS_PER_GUEST`, alleen geslaagde verzendingen tellen; bij een
  bezelfout wordt de proefmail teruggegeven). Daarnaast geldt een proces-brede vangnetlimiet
  van 60 gast-e-mails per uur, zodat spoofed `X-Forwarded-For`-adressen het totaal niet
  onbeperkt kunnen maken. Ingelogde gebruikers hebben een eigen limiet van 20 e-mails per
  uur en 40 AI-analyses per uur. Mislukte inlogpogingen zijn beperkt tot 10 per 15 minuten
  per IP (en e-mailadres voor klantaccounts); geslaagde logins tellen niet mee.
- **Formulieren-bibliotheek:** naast een foto kan iedereen direct een herkenbaar formulier kiezen
  (Mieterselbstauskunft, Kfz-Schadenmeldung, SEPA-Lastschriftmandat, Huurdersverklaring).
  Deze worden deterministisch voorgevuld uit de eigen gegevens
  (`src/lib/forms/library.ts`) — zonder AI-call, dus direct en gratis.
- **Conversiepad:** na het invullen biedt de pagina een gratis account aan, waarmee hetzelfde
  formulier ook per post (PostNL/Deutsche Post, optioneel aangetekend) verstuurd kan worden.

## Formulieren invullen + gratis e-mail

- **E-mail voor elk document:** ook gewone brieven kunnen vanuit `/brieven/[id]` gratis per
  e-mail worden verstuurd (zelfde `/api/send-email`, PDF met DIN 5008-opmaak).

- **Foto uploaden:** `/generator` heeft nu de tabbladen *Brief beantwoorden* en *Formulier invullen*.
  iPhone-HEIC wordt automatisch naar JPEG omgezet en grote camerafoto's worden verkleind
  voor betrouwbare AI-uitlezing (`src/lib/images/prepare.ts`).
- **AI-analyse:** `POST /api/fill-form` (multipart: `file`, `instruction`, `profile`, `locale`)
  gebruikt `gpt-4o` met Structured Outputs en vult uitsluitend vanuit profiel + instructie in.
  Onbekende velden blijven leeg; zonder sleutel (of voor het demo-account) volgt een
  gemarkeerd voorbeeld tijdens lokale ontwikkeling. In productie faalt de functie gesloten
  als OpenAI ontbreekt. De meegeleverde `sample-mieterselbstauskunft.png` wordt lokaal via de
  bestands-hash herkend voor een realistische demo.
- **Gratis e-mail:** `POST /api/send-email` (`to`, `subject`, `text`, `pdfBase64`, `filename`,
  optioneel `letterId`) verstuurt de print-PDF als bijlage via SMTP. Limiet: 10 e-mails per
  uur per gebruiker. Zonder `SMTP_HOST`/`MAIL_FROM` retourneert lokale ontwikkeling `{ demo: true }`
  zonder te verzenden; productie meldt dat de provider ontbreekt. Configureer SPF/DKIM/DMARC voor
  je afzenderdomein.
- **Per post:** een ingevuld formulier wordt als brief van het type `form` opgeslagen
  (`kind`, `formFields`, `recipientEmail` op `letters`) en loopt via de normale checkout.
  De betaalde snapshot bevat de gestructureerde velden, zodat het admin-dashboard exact
  dezelfde tabel afdrukt. Selecteer voor een printbundel alleen brieven of alleen formulieren.

## Van localStorage naar Supabase

Het profiel wordt opgeslagen via de interface `ProfileRepository` in
`src/lib/profile/repository.ts`. Implementeer een `supabaseProfileRepository` met dezelfde
methoden (`get`, `save`, `clear`) en wijs de export `profileRepository` ernaartoe. De UI hoeft
niet te wijzigen.

## Controles

Vereist **Node.js 24** (zoals CI en de Dockerfile; `package.json` geeft dit aan via `engines`).

```bash
npm run lint        # ESLint over src/, tests/ en scripts/
npm run typecheck   # tsc --noEmit
npx next typegen
npm run build       # productie-build (standalone)
```

### Testen

- **Unit** — `npm run test:unit`. Draait `tests/*.test.ts` met de ingebouwde Node-testrunner en heeft **geen** database of server nodig (o.a. rate-limiting, instellingen-encryptie, provider-fail-closed, OCR- en webhook-handtekeningen).
- **E2E** — Playwright; verwacht een lokale server op `http://localhost:3000` en een eigen **testdatabase**, niet je productiedatabase:
  1. Maak een lege PostgreSQL-database aan waarvan de naam eindigt op `_test` (bijv. `postai_test`).
  2. Zet `TEST_DATABASE_URL` in je shell of `.env.local`, bijvoorbeeld `postgresql://postai:postai@127.0.0.1:5432/postai_test`. Zonder deze variabele weigert de Playwright-configuratie te starten; de global setup voert de Drizzle-migraties uit en wist de synthetische data na afloop (`npm run test:reset` wist handmatig).
  3. Installeer eenmalig `npx playwright install --with-deps chromium`.
  4. `npm run test:e2e` voor de volledige suite (`--workers=1`), of een deelset: `npx playwright test tests/agenda.spec.ts tests/preview.spec.ts --workers=1`.

Gebruik een eigen lokaal `ADMIN_PASSWORD` en laat `OPENAI_API_KEY` en `STRIPE_SECRET_KEY` leeg om ook de volledige gesimuleerde ordertest te draaien. Deze maakt een uniek tijdelijk account aan en verwijdert het met de testorders in een `finally`-blok. De tests dekken o.a. geblokkeerde opslag in een iframe, vergrendelen, taalwisseling, mobiele navigatie, pagina-aantallen, adrespositie en de zichtbaarheid van de verzendcode. De agendatests controleren onder meer accountscheiding, datums en zomertijd, cliëntkeuze, verwijderen en opnieuw openen van termijnen en de inhoud van de export.

CI (`.github/workflows/ci.yml`) draait al het bovenop een geïsoleerde PostgreSQL 16-service en bouwt daarna de productie-image; een PR naar `main` moet volledig groen zijn.

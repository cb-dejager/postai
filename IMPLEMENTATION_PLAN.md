# PostAI — aanvullend implementatie- en acceptatieplan

Datum: 14 december 2026
Doelbranch: `production-readiness`

## Huidige uitgangssituatie

- Bestaande app: Next.js 16, PostgreSQL/Drizzle, accountsessies en één globale beheerder; OpenAI is de enige AI-adapter. Er zijn geen organisatie-/tenantrollen.
- Er is geen bestaande Q&A/chat- of kennisbankmodule aangetroffen.
- Afzenderprofielen bestaan al als CRUD (`client_profiles`), met meerdere profielen en default-keuze. Het huidige datamodel bevat naam, adres, land, telefoon/e-mail, referenties en handtekening; geen organisatie, website, logo, huisstijl of schrijfstijl. De URL-/database-naam `client_profiles` is intern en kan zonder publieke API-breuk blijven bestaan.
- De app heeft al app-iconen en viewport theme-color, maar geen gecontroleerde installable-PWA manifest/service-worker/offline-flow.
- De getoonde PostAI-mail is daadwerkelijk niet professioneel: de Duitse begeleidende tekst sluit zelf af, waarna PostAI nog een Nederlandstalige accountvoet toevoegt. De PDF bevat open templatevelden (`[Datum]`, `[gewünschtes Datum]`, `[Ort]`, `[Steuer-ID]`). Bestaande verzendpreflight vangt maar enkele specifieke placeholders af; e-mail en sommige andere uitgaande routes delen die controle niet.
- De PostAI-generator geeft bij ontbrekende providerconfiguratie een duidelijke foutmelding. De getoonde Ollama-instellingen komen van een andere host dan `postai.collabrains.nl`; ze bewijzen niet dat PostAI die provider kan bereiken of dat het endpoint veilig is.
- Uit de eerdere audit blijven live asset-404’s en ontbrekende securityheaders open. De lokale typecheck, lint, 7 unittests, Drizzle-check en productiebuild zijn groen. De volledige E2E-run is niet groen/afgerond.
- Er bestaan al omvangrijke lokale wijzigingen. Die blijven behouden; geen reset, rebase of force-push.

## Gefaseerde uitvoering

### Fase 0 — voorkomen dat onvolledige/onjuiste brieven worden verzonden

1. Eén gedeelde placeholder-preflight voor bekende templatevelden; aanroepen vóór bestellen/verzenden en in de UI.
2. Toestaan om een onaf concept te bewaren en als concept-PDF te bekijken, maar niet om ongemerkt per post/e-mail te versturen.
3. Professionele, per taal gelokaliseerde begeleidende e-mailtekst; geen dubbele afsluiting en geen onverwachte Nederlandstalige voetregel in een Duitse mail.
4. Controle van PDF- en mailweergave op echte inhoud; geen juridische claims toevoegen die niet uit bron of gebruiker komen.

### Fase 1 — AI-provider/Ollama (PostAI-only, zonder serverinstallatie)

Status 15 december 2026: Ollama now serves the existing letter-generation and form-fill flows with text-only structured JSON. Documents are rasterized (PDFs up to four pages) and locally OCR-processed using bundled Dutch/German Tesseract data before text is sent to the model. Synthetic image/PDF OCR and unit/build checks pass. No Ollama host/model was installed, selected, pulled, capacity-tested, or deployed; the production model setting must stay unselected until those gates pass.

1. Een server-side provider-adapter naast de bestaande OpenAI-adapter; beheerdersinstellingen afgeschermd en versleuteld, zonder URL/keys in clientbundles of logs.
2. Huidige scope is document-naar-brief en form-filling via één text model. Q&A/embeddings zijn niet geïmplementeerd en zijn niet onderdeel van deze modelconfiguratie.
3. Ollama-verbindingstest, versiedetectie, `/api/tags` modelstatus en begrijpelijke fouten. Begrensde HTTP-timeouts en request-/contextlimieten.
4. Eén gedeelde semaphore voor OCR/inference (maximaal één zware taak), korte `keep_alive: 0`, kleine context/outputlimiet en geen automatische gelijktijdige model-loads.
5. Providerselectie alleen voor een expliciete PostAI-gebruiker/configuratie; organisaties bestaan nog niet. Geen stille fallback naar een externe provider of model.
6. Geen Ollama-installatie/modelpull/hostwijziging. Eerst read-only controleren: versie, endpoint-toegang, vrije RAM/disk, `ollama ps`, containerlijst en actuele CPU/RAM-belasting op uitsluitend de toegestane host.
7. No model tag has been selected. Earlier registry research is not a recommendation or a compatibility test; choose an exact text-only tag only after checking the pinned Ollama version, structured-JSON behavior, license, current host capacity and representative task quality.
8. Model file size does not establish runtime RAM. The host snapshot showed 7.8 GiB total and 4.4 GiB available, which is not enough evidence to approve inference alongside OCR and existing services. Do not pull a model or activate this provider until fresh live measurements and an acceptance run show adequate headroom.

### Fase 2 — Q&A en kenniscontext

1. Nieuwe functionaliteit, niet een uitbreiding van een bestaande Q&A: eerst begrensde MVP met taalherkenning NL/DE/en-GB, duidelijke onzekerheid en verduidelijkingsvraag.
2. Geen antwoord zonder relevante bron; bronfragmenten zichtbaar tonen. Geen standaard toegang tot brieven/profielen: alleen expliciet door gebruiker geselecteerde context.
3. Als gesprekken bewaard worden: tenant-/user-isolatie, retentie, privacy-export/-verwijdering en opt-in voor context uit eerdere interacties.
4. Praktijkset met representatieve Nederlandse, Duitse en Engelse vragen, ontbrekende informatie, onjuiste aannames en bronloze vragen; geen juridische geldigheidsclaims.
5. Embeddings pas toevoegen wanneer er werkelijk doorzoekbare gebruikersdocumenten en een getest retrievalbeleid zijn; `bge-m3` is geen generatief model.

### Fase 3 — PWA en offline gedrag

1. Manifest, install metadata, bestaande logo-iconen, juiste kleuren en standalone display.
2. Service worker cachet alleen versiegebonden statische assets; geen HTML/API/brief/PDF/accountgegevens in cache.
3. Offline-badge en herstelstatus, safe-area-aware mobiele shell en iOS/Android/desktop checks.
4. Automatische of handmatige installatie op fysieke iOS/Android-apparaten kan hier niet worden bewezen; BrowserStack/echte apparaten zijn geen beschikbare tool. Web-manifest, Lighthouse/Playwright en mobiele viewport zijn wel te testen.

### Fase 4 — Probleem melden

1. Additieve Drizzle-migratie voor rapporten met owner, onderwerp, categorie, omschrijving, prioriteit, veilige technische context, route, status en tijdstempels.
2. Maximaal begrensde optionele bijlage in afgeschermde opslag; nooit publieke URL. Geen cookies, headers, sessietokens, secrets, formulierinhoud of volledige klantbrieven automatisch meesturen.
3. Gebruikersformulier en eigen overzicht; admin-only triage met statussen Nieuw/In behandeling/Opgelost/Gesloten. Owner-isolatie en autorisatietests.
4. Migratie eerst op de geïsoleerde test-DB; productie pas na gecontroleerde PostAI-back-up en rollbackplan.

### Fase 5 — afzenderprofielen en e-mail

1. Publieke labels overal “Afzenderprofielen”; bestaande meerdere profielen en standaardkeuze behouden.
2. Additieve, optionele bedrijfseigenschappen (bedrijf/contactpersoon, website, logo, stijl, juridische tekst); nooit placeholders invullen met verzonnen waarden.
3. Afzenderprofiel expliciet selecteren in mail-compose; backend controleert dat de profiel-ID van dezelfde gebruiker is.
4. E-mailweergave: beperkte, veilige HTML-template met plain-text equivalent, responsieve breedte, escaped tekst en locale aanhef/afsluiting. Alleen echte profieldata toevoegen; juridische disclaimer alleen configureerbaar en als tekst.
5. Tests voor NL/DE/EN, lange namen, ontbrekende velden, mobiel, mailclient fallback en template-placeholders.

### Fase 6 — locale/datum/tijd/valuta

1. Bestaande NL/DE-locale uitbreiden met `en-GB`; voorkeur bewaren en vertalingen volledig aanvullen.
2. Gedeelde `Intl.DateTimeFormat`/`Intl.NumberFormat`-helpers (Europe/Amsterdam of expliciete gebruikerszone), ISO-datums in DB behouden.
3. Vervang hardcoded datums in UI, PDF/e-mail en testfixtures gericht; zakelijke DIN-brieven blijven de formaatconventie van het land/ontvanger volgen.
4. Tests op NL/DE/EN, DST-overgangen, ISO-datumgrenzen en lege/ongeldige waarden.

### Fase 7 — privacy/cookies

1. Broncode- en runtime-inventaris van cookies, local/session storage, analytics en externe scripts.
2. Als uitsluitend noodzakelijke sessie-/taalcookies bestaan: geen toestemmingsbanner; leg opslag transparant uit in privacy/cookiepagina.
3. Alleen wanneer niet-noodzakelijke tracking wordt aangetroffen en behouden: blokkeren tot toestemming, weigeren even gemakkelijk maken en toestemming wijzigen/intrekken. Geen tracking toevoegen.
4. AVG/ePrivacy-implementatie is technische ondersteuning, geen juridisch advies; finale juridische toets door de verantwoordelijke organisatie.

### Fase 8 — release

1. Complete test-suite, regressie-, autorisatie-/isolatie-, mobile- en providerfouttests; typecheck, lint, unit, DB-check, build en security review.
2. Back-up-integriteit/rollback volgens bestaand PostAI-Dokploy-proces controleren vóór een release.
3. Push/deployment alleen naar het bestaande PostAI-project na groene gates. Andere CollaBrains-projecten, containers, databases, domeinen, proxies en gedeelde providerconfiguratie blijven buiten scope.
4. Na deployment HTTPS/health, hoofdflows en provider-readiness verifiëren. Zonder server-/GitHub-/Dokploy-toegang kan dat laatste niet door deze sessie worden uitgevoerd.

## Externe verificatiebronnen

- Ollama API (existing structured chat integration): https://docs.ollama.com/api/chat
- Older model registry links above were removed from this plan as recommendations. No model has been selected; check exact candidate metadata, license and compatibility only after the server capacity gate.

## Release-blockers / benodigde externe verificatie

- De read-only preflight van de bestaande PostAI-host (CBHQ002) rapporteerde 4 CPU-threads, 7.8 GiB RAM, 4.4 GiB vrij op dat moment, geen GPU, geen Ollama listener/container/model. Geen model is geïnstalleerd of gedownload.
- PR #8 production-readiness CI was groen vóór deze OCR-wijzigingen. Deze branch-update vereist opnieuw groene CI.
- Geen geauthenticeerde admin Ollama-test, echte modelinference, production deploy, backup-integriteitscheck/restore-drill of VPN-toegang tot een andere host uitgevoerd.
- Geen live provider-/mail-/betalingssleutels gebruikt of gevraagd. De huidige lokale OCR-/modelcode heeft synthetische unit tests; geen echte klantdocumenten zijn gebruikt.

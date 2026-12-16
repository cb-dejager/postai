> **Historisch document** — gearchiveerd op 2026-12-16 omdat de actuele projectstatus in [CHANGELOG.md](../CHANGELOG.md) en de merged PRs staat. Niet langer bijgewerkt; zie alleen nog voor naslag.

# PostAI — auditrapport (status 2026-12-02)

## Samenvatting

De lokale production-build en de gerichte asset-, PWA- en browsercontroles slagen. Ontbrekende marketing-/sample-assets zijn in de lokale worktree aanwezig en de PWA bewaart uitsluitend statische publieke assets plus de data-vrije offlinepagina. De productie-omgeving is **niet** bijgewerkt: op de laatste live-controle waren `/api/health` en `/sw.js` bereikbaar (HTTP 200), maar diverse vereiste afbeeldingen/logo’s gaven nog steeds HTTP 404.

De volledige E2E-suite is niet groen en niet afgerond. Een gerichte suite met vier relevante generator-/gratis-formulierflows slaagde nadat de Playwright-devserver correct was gestart. Een daaropvolgende run van alle 39 E2E-tests liep vast/werd na 20 minuten afgebroken: 13 waren geslaagd, 5 waren gefaald en de 19e test was nog bezig; de resterende tests zijn niet uitgevoerd. Daarom is er geen basis om E2E als volledig geslaagd te rapporteren.

Er is niets gecommit of gedeployed voor deze audit. De bestaande lokale wijzigingen, untracked bestanden en herstelpunten zijn behouden. Deploy is geblokkeerd op Dokploy/SSH-toegang; de bestaande productieprojecten of gedeelde infrastructuur zijn niet aangeraakt.

## Geaudite scope en lokale wijzigingen

- Statische asset-audit toegevoegd/uitgebreid: 167 bron-/stijlbestanden gescand; 11 unieke statische assetverwijzingen gevonden. Zowel lokale bestanden als de productie-standalone `public/`-payload worden gecontroleerd. Met `ASSET_BASE_URL` kan de audit ook HTTP-status en content-type van de gevonden publieke routes controleren.
- Ontbrekende lokale illustratie-/sample-/logo-assets zijn toegevoegd. Sample-uploadbestandsnamen zijn afgestemd op de echte PNG-bestanden. Verwijzingen naar missende stapillustraties zijn vervangen door Lucide-iconen; bestaande huisstijl is aangehouden.
- PWA-serviceworker lokaal bijgewerkt naar `postai-static-v3`: naast fingerprinted Next-assets en PWA-iconen kunnen nu alleen vaste publieke `/images/`-bestanden worden gecachet. API-routes, privégegevens en gepersonaliseerde HTML worden niet aan de assetcache toegevoegd.
- Bijbehorende PWA-smoke controleert manifest en iconen, serviceworkerregistratie, cache-allowlist, offlinepagina, herstel bij online komen en mobiele overflow.
- In deze voortzetting zijn de lokale asset-audit aangevuld met live-URL-controles; de marketing-wordmark wordt eager geladen. Een niet meer gebruikte CSS-regel is verwijderd.

## Validatie

| Controle | Resultaat |
|---|---|
| `npm run typecheck` | Geslaagd |
| `npm run lint` | Geslaagd |
| `npm run test:unit` | Geslaagd: 10/10 |
| `npm run build` | Geslaagd; production-build en TypeScript-check voltooid |
| `npm run test:assets` | Geslaagd: 11 verwijzingen aanwezig in bron én standalone-payload |
| Asset HTTP-check tegen lokale production-server | Geslaagd: 11/11 HTTP 200 met image-content-type |
| Lokale responsive browsercontrole (eerder uitgevoerd) | 16 routes × 5 viewports = 80 controles; 0 horizontale overflow, kapotte afbeeldingen, asset-HTTP-fouten of browserfouten |
| `npm run test:pwa` tegen Docker-equivalente lokale standalone-payload | Geslaagd: worker geactiveerd, `postai-static-v3`, 17 cache-items, offline-fallback, online-herstel, mobiel 412 px, geen browserfouten |
| Gerichte Playwright-run (na starten van de juiste devserver) | Geslaagd: 4/4 gekozen sample-/generator-/gratis-formulierflows |
| Volledige Playwright-suite | **Niet geslaagd/niet afgerond**; details hieronder |
| `git diff --check` | Geslaagd |

De 80 route-/viewport-controles en bijbehorende screenshots staan in `.audit-tmp/asset-audit-after/`. Eerdere live-screenshots staan in `.audit-tmp/asset-audit-before/`.

### E2E: resterende fouten en onzekerheden

De gerichte run gebruikte de lokale geïsoleerde `_test`-database en een verse Next-devserver; vier gekozen tests slaagden. De daaropvolgende volledige run bevatte 39 tests, maar liep na circa 20 minuten nog bij test 19. In de output waren 13 successen en 5 failures zichtbaar. De suite werd niet als geslaagd beschouwd; tests 20–39 zijn niet geverifieerd.

Zichtbare failure-signalen uit Playwright-traces:

- publieke termijnvoorbeeld: de navigatielink werd tijdens herhaalde DOM-navigatie losgekoppeld;
- deadline na formulieranalyse: afzenderprofiel bleef in de status `loading`;
- mobiele agenda: verwachte lege starttoestand verscheen niet;
- generatorbrowserflow: de demo-loginactie ontbrak in die volledige run, hoewel de gerichte run met dezelfde flow slaagde;
- dashboardbrief: `#print-area` werd niet zichtbaar;
- dashboard-formulier: test bleef op `/generator?mode=form` in plaats van naar `/checkout` te gaan.

Deze punten vragen afzonderlijke diagnose; ze zijn niet stilzwijgend als assetproblemen gerepareerd. De traces en foutcontexten zijn tijdelijk aanwezig in `test-results/` (gitignored). Een eerdere gerichte poging die onbedoeld de reeds draaiende standalone-productionserver hergebruikte, was ongeldig voor de dev-only demo-login; die werd gestopt en de gekozen tests zijn opnieuw tegen de devserver uitgevoerd.

## Productiecontrole en uitrolstatus

Laatste read-only controle op `https://postai.collabrains.nl`:

- `/api/health`: HTTP 200.
- `/sw.js`: HTTP 200; dit bewijst niet dat de nieuwe lokale worker in productie draait.
- `/images/postai-envelope.webp`, `/images/crossborder-desk.webp`, `/images/sample-finanzamt-brief.png` en `/logo/collabrains-logo.png`: HTTP 404. Eerdere checks vonden ook 404’s voor het Nederlandse sample, partner-API-icoon en het tweede CollaBrains-logo. Het Mieterselbstauskunft-sample en PWA-iconen gaven eerder 200.
- Geen productie-deploy of productieconfiguratie-aanpassing uitgevoerd; live versie/commit is niet vastgesteld.

Lokale build en PWA-verificatie zijn geen productie-uitrol. De Dockerfile kopieert `public/` en `.next/static` naar de standalone-runner; de lokale smoke is na dezelfde packaging-stap uitgevoerd.

## Git-, herstel- en toegangsstatus

- Repository: `cb-dejager/postai`, branch `production-readiness`.
- HEAD en laatst bevestigde remote SHA: `7119b140bdb3b19d03edc803596f74a1ca0a03da` (met eerder gepushte commits `46bb48a9c9cd84ef3b6ea5a4a84f3534b1a8a1fa` en `7119b140bdb3b19d03edc803596f74a1ca0a03da`).
- Deze audit heeft geen commit aangemaakt en niets gepusht. De worktree bevat veel bestaande wijzigingen die niet veilig tot een auditcommit te reduceren zijn zonder inhoudelijke scheiding; ze zijn behouden.
- Herstelpunt `.audit-tmp/asset-audit-restorepoint/` is behouden. Geen reset, clean, force-push of destructieve opruiming uitgevoerd.
- Dokploy-connector is niet beschikbaar in deze sessie. Een eerdere SSH-poging met de beschikbare RSA-sleutel kreeg `Permission denied (publickey)`; er is geen servercommando uitgevoerd. Behandel die sleutel als mogelijk blootgesteld en roteer hem. Geen ruwe private key, PAT of wachtwoord via chat delen.

## Vereiste vervolgstappen

1. Herstel/autoriseer een veilige toegang tot uitsluitend het bestaande Dokploy-project PostAI; roteer de eerder gebruikte SSH-sleutel via een veilig kanaal.
2. Diagnoseer de zes zichtbare E2E-problemen afzonderlijk; voer daarna de volledige suite opnieuw uit met een verse lokale devserver en de geïsoleerde testdatabase.
3. Scheid relevante auditwijzigingen van alle reeds aanwezige worktree-wijzigingen en review elk bestand voordat er een beperkte commit wordt gemaakt.
4. Pas na succesvolle review de niet-force push en deploy uitsluitend naar het bestaande PostAI-project toe; verifieer vervolgens live assets, health, serviceworker/cachebeleid en kernroutes.

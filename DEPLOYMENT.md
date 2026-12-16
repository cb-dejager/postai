# PostAI production deployment: cbhq002

**Status (2026-12-15): not verified as deployed on cbhq002; no Ollama or model has been installed or downloaded by this work. Stirling-PDF integration in this branch is code/configuration only: no Stirling image has been built, and no service has been started or tested against production.** This document describes the code-backed target and the gated release procedure. It must not be treated as a report that the host, DNS, TLS, NetBird, Dockploy project, or backup has been verified.

## Code review and actual AI requirements

- Repository base: `main` merge commit `24dcfbb642ede9377f17fb13e578a7ba9b6c3312` (PR #6, https://github.com/cb-dejager/postai/pull/6).
- GitHub Actions run `49625404562` completed successfully. Its steps included the full API/integration/browser tests, unit/schema/asset/dependency checks, production build, Alpine runtime-image build, and PWA browser audit.
- The only Ollama inference consumers are `src/lib/letters/ai.ts` and `src/lib/letters/forms.ts`. They analyze uploaded scans/photos/PDFs and return schema-validated letter/form data.
- Ollama now receives **text only**: scanned pages are rendered (PDFs: maximum four pages) and processed locally with Tesseract.js using bundled Dutch and German trained data. OCR does not use a third-party CDN; the temporary language-data directory is removed after each OCR job. Extracted text is capped at 24,000 characters, empty/near-empty OCR is rejected, and OCR/document processing is single-flight.
- A text-only local LLM with JSON-schema output is therefore sufficient; a vision model is no longer required for these workflows. The admin connection test checks an already-installed model using `/api/tags`, then verifies a small text + JSON-schema response. It deliberately never pulls a model.
- There is no code-backed Ollama use for general chat, code generation, code analysis, embeddings, or RAG. Do not pull text/code/embedding models for those absent features. OCR accuracy and model output still require acceptance checks against representative, synthetic Dutch and German documents; OCR text is fallible and is explicitly treated as untrusted source material.
- The previous `qwen2.5vl:3b` admin example is not required for the current OCR-to-text route and remains unapproved/uninstalled. No text model has been selected. Select a text-only model only after fresh live capacity checks, version/structured-output compatibility verification, and acceptance testing.
- Compose pins Ollama to `ollama/ollama:0.40.22` (GitHub release `v0.40.22`, published 2026-12-05). Do not silently change the pin. The service is CPU-only, limited by `OLLAMA_CPU_LIMIT` / `OLLAMA_MEMORY_LIMIT`, and configured for one parallel request, one loaded model and `keep_alive: 0`.

## Target topology present in `compose.yaml`

- Compose project is named `postai` unless the deployment controller explicitly overrides it. The live project name must be discovered before any command is run; never create a competing project by guessing a Dokploy-generated name.
- `db`: PostAI-only PostgreSQL with persistent `postai_pgdata`, healthcheck, and only the private `postai-internal` network.
- `web`: PostAI app, DB-backed healthcheck, private DB/Ollama access on `postai-internal`, private Stirling access on `stirling-private`, and external `dokploy-network` only for the existing Dokploy/Traefik ingress.
- `stirling-pdf`: enabled by default, pinned to Stirling-PDF `v3.6.1` with a custom build adding the Dutch Tesseract package. It uses `restart: unless-stopped`, and web waits for its healthcheck. No host port is published; only `web` and Stirling share the isolated, egress-disabled `stirling-private` network. There are no persistent document volumes; its scratch directory is a 512 MiB tmpfs. Initial ceilings are 1 CPU, 2 GiB memory and 256 PIDs; these are provisional and require host-specific capacity validation. Login is disabled only because the API is not exposed beyond that private network. The runtime settings disable analytics/metrics and cap multipart uploads at 10 MiB.
- Document preparation is shared across letter generation and both signed-in/public form flows: PDFs are OCR-prepared, images are first converted to PDF, and the searchable PDF is passed to the selected AI provider. Local Ollama still receives extracted text only. PostAI's bundled OCR path remains the fallback when Stirling is not configured outside Compose.
- `ollama`: opt-in Compose profile `ollama`, its own persistent `postai_ollama` volume, CPU/memory/PID limits and API healthcheck. It has `expose: 11434`, **no `ports:` mapping**, and no membership in `dokploy-network`. Its second, unpublished `ollama-egress` bridge is for model-registry downloads; PostAI calls it over `postai-internal`.
- `migrate`: one-shot Drizzle migration, gated before `web` starts. Production migrations require a verified PostAI database backup first.
- Required host-specific settings and all secrets remain in the existing approved Dokploy secret/environment store or a root-only server-side file outside Git. Never commit `.env`, model credentials, production dumps or admin/encryption keys.

## Host preflight findings and remaining gates

An operator ran the read-only preflight on 2026-12-15. The supplied output verifies the short hostname as `CBHQ002`, Ubuntu 24.04.5, 4 CPU threads, 7.8 GiB RAM with 4.4 GiB available at that instant, 2 GiB swap with none used, about 165 GiB free on the Docker filesystem, and no NVIDIA GPU. The host clock reported NTP synchronized. Docker 29.10.1 and Compose 5.8.1 are present; `dokploy-network` is an attachable Swarm overlay.

The existing PostAI Compose project is already present: its `web` and `db` services were running and healthy; `migrate` had exited; PostgreSQL uses its own named persistent volume. No PostAI Ollama container or Ollama model volume was present, and no host listener was found on TCP/11434. Therefore reuse the existing PostAI/Dokploy project; do not create a second app/DB stack. The supplied host check also returned HTTP 200 from the approved HTTPS hostname with successful TLS verification. NetBird reported the daemon connected and one local route; the central policy was not checked in the management UI.

**Capacity gate:** the default Ollama Compose ceiling is 4 GiB, while the host snapshot showed only 4.4 GiB available and no swap in use. Giving Ollama the whole ceiling could leave roughly 0.4 GiB available before model runtime/context needs or changes in other services. The OCR worker also consumes CPU and memory, and no sustained combined OCR + text-inference capacity test has been run. This is not an acceptable production safety margin. No Ollama service was started and no model was pulled. Do not deploy/pull a production model on the current measured headroom; a text-only model may be smaller but is not presumed safe without measured load testing.

The earlier `SERVER_INVENTORY.md` and old deployment prose conflict about whether the app existed; the operator's supplied live preflight now resolves that point for this snapshot. However, the exact Dokploy source/config path, protected backup destination, and a verified PostAI backup/restore drill remain unknown. Do not touch the existing Compose project until its controller/source is identified and a PostAI backup is integrity-checked.

The current Compose resource defaults (2 CPU and 4 GiB memory) are ceilings, not a capacity finding. No GPU is assumed. Do not choose/pull a model based only on advertised model-file size. The host check script is read-only; it never reads container environment values or database contents, changes services, pulls images/models, modifies NetBird, or accesses another server.

## Gated rollout after preflight review

1. **Resolve state:** identify the existing Dokploy PostAI project, its exact Compose project name, domain/router, secret store, named DB volume, and deployment source/commit. Reuse the existing project if present; do not create a duplicate. Keep all unrelated applications, networks, volumes, proxy/VPN configuration and databases untouched.
2. **Decide capacity/model:** use the preflight plus sustained host/container metrics. Select one text-only Ollama model for the implemented document-analysis tasks only. Confirm the pinned Ollama version supports the exact model tag and its JSON-schema output. Record tag, digest/registry metadata, license, expected model disk, configured memory/CPU ceilings and acceptance result here before pull. Leave provider selection on its prior setting until all tests pass.
3. **Back up:** create and integrity-check a PostAI-specific PostgreSQL dump and a protected release/config record. Keep secrets in Dokploy; do not export secrets to the repository or logs. Store encrypted/off-host backup according to the owner-controlled backup destination. Model weights are reproducible cache data; record exact model tag and re-pull it on recovery rather than silently backing up other projects' data.
4. **Review deployment diff:** use the existing Dokploy app and `compose.yaml`. Ensure only the named PostAI project gets the Ollama profile. There must be no host publish for port 11434, no shared `one-cb` dependency, and no changes to shared NetBird/Caddy/Authentik configuration.
5. **Install/pull:** enable the profile only in the existing PostAI deployment; wait for the Ollama healthcheck; pull exactly the approved model into `postai_ollama`. Do not bulk-pull suggested model lists. Do not enable AI provider selection yet.
6. **Configure/test:** set `OLLAMA_BASE_URL=http://ollama:11434` and the approved exact `OLLAMA_MODEL` in the protected environment. In `/admin`, select Ollama, save, run the text + JSON **Test Ollama** check, and only then allow the configuration's verification/readiness gate to pass. Exercise synthetic/non-customer Dutch and German scans/PDFs through the actual letter and form endpoints; inspect OCR output quality and confirm `demo: false` plus schema-valid responses. Never use a real customer's document as a smoke fixture.
7. **Security/persistence:** verify `docker inspect` shows no published 11434 port and Ollama is absent from `dokploy-network`; verify only the PostAI web container can reach its internal Ollama service. Restart only the PostAI stack and confirm Postgres data/model presence and all healthchecks. Confirm NetBird remains connected and policies/routes are unchanged.
8. **Backup/restore drill:** restore the PostAI dump into a separate isolated temporary PostAI test database (not another application's database), verify application schema/data, document the recovery result, then remove only the explicitly named temporary test resources. Do not declare production recovery tested until this has succeeded.
9. **Release acceptance:** HTTPS `https://postai.collabrains.nl`, valid TLS, `/api/health`, admin settings test, actual generation, service health/restart, persistence, no 11434 public listener, NetBird health, and unchanged unrelated Compose/Swarm services all pass. Record command outputs with secrets and customer data redacted.

## Recovery and rollback principles

- Stop using Ollama by reverting the provider selection in PostAI first. A model/Ollama rollback must not drop `postai_ollama` or `postai_pgdata`.
- Re-deploy the previous approved PostAI image/configuration through the existing Dokploy project and verify HTTPS/health. Do not run `docker compose down -v`, prune commands, broad restart commands, or generic volume cleanup.
- Database restoration is a separately authorized, destructive action: first identify the exact PostAI database container/project, verify the selected dump with `pg_restore --list` and a checksum, and restore to an isolated test DB before any production restore. Never restore another project's dump or overwrite the live DB automatically.
- Protect the stable `POSTAI_SETTINGS_ENCRYPTION_KEY` outside Git and independently from the database backup; encrypted settings cannot be recovered without it.

## Current completion status

- Code and CI: PR #6 is merged; PR #7 added the host preflight and Compose healthcheck. Its GitHub CI run `49634516023` passed.
- Host preflight: operator-supplied snapshot received on 2026-12-15; findings and the RAM safety stop are recorded above. No private IP address is recorded here.
- DNS/HTTPS and the local NetBird daemon were observed healthy in that snapshot; NetBird central policies were not verified.
- Existing PostAI web/DB services are healthy and Postgres has its own persistent volume; exact Dokploy source/config and backup destination remain to be identified.
- Ollama install/model pull/provider configuration/deployment/backup restore drill: not performed.
- Do not report the definition of done as satisfied until the RAM gate, verified backup/restore, actual AI acceptance and network/renewed health checks pass.

# PostAI production deployment: cbhq002

**Status (2026-12-15): not verified as deployed on cbhq002; no Ollama or model has been installed or downloaded by this work.** This document describes the code-backed target and the gated release procedure. It must not be treated as a report that the host, DNS, TLS, NetBird, Dockploy project, or backup has been verified.

## Code review and actual AI requirements

- Repository base: `main` merge commit `24dcfbb642ede9377f17fb13e578a7ba9b6c3312` (PR #6, https://github.com/cb-dejager/postai/pull/6).
- GitHub Actions run `49625404562` completed successfully. Its steps included the full API/integration/browser tests, unit/schema/asset/dependency checks, production build, Alpine runtime-image build, and PWA browser audit.
- The only Ollama inference consumers found in source are `src/lib/letters/ai.ts` and `src/lib/letters/forms.ts`. They analyze an uploaded scan/photo/PDF and return schema-validated letter/form data. The same configured Ollama model must support **vision input and structured JSON output**. PDF pages are rasterized before inference, with a four-page cap.
- There is no code-backed Ollama use for general chat, code generation, code analysis, embeddings, or RAG. Do not pull text/code/embedding models for those absent features.
- The admin connection test checks an installed model using `/api/tags`, then performs a small vision + JSON-schema inference. It deliberately does not pull a model. Admin settings must select the model and explicitly pass this test before the production provider is enabled.
- `qwen2.5vl:3b` is an example shown in the admin UI, not a model that has been approved or installed. It is only a candidate for the document-vision path. Final model selection is blocked on live cbhq002 capacity, compatibility and an acceptance run. A text-only model is not sufficient for scanned-document input.
- Compose pins Ollama to `ollama/ollama:0.40.22` (GitHub release `v0.40.22`, published 2026-12-05). Do not silently change the pin. The service is CPU-only, limited by `OLLAMA_CPU_LIMIT` / `OLLAMA_MEMORY_LIMIT`, and configured for one parallel request, one loaded model and `keep_alive: 0`.

## Target topology present in `compose.yaml`

- Compose project is named `postai` unless the deployment controller explicitly overrides it. The live project name must be discovered before any command is run; never create a competing project by guessing a Dokploy-generated name.
- `db`: PostAI-only PostgreSQL with persistent `postai_pgdata`, healthcheck, and only the private `postai-internal` network.
- `web`: PostAI app, DB-backed healthcheck, private DB/Ollama access on `postai-internal`, and external `dokploy-network` only for the existing Dokploy/Traefik ingress.
- `ollama`: opt-in Compose profile `ollama`, its own persistent `postai_ollama` volume, CPU/memory/PID limits and API healthcheck. It has `expose: 11434`, **no `ports:` mapping**, and no membership in `dokploy-network`. Its second, unpublished `ollama-egress` bridge is for model-registry downloads; PostAI calls it over `postai-internal`.
- `migrate`: one-shot Drizzle migration, gated before `web` starts. Production migrations require a verified PostAI database backup first.
- Required host-specific settings and all secrets remain in the existing approved Dokploy secret/environment store or a root-only server-side file outside Git. Never commit `.env`, model credentials, production dumps or admin/encryption keys.

## Unresolved host facts — stop before install or pull

The repository has conflicting historical statements: `SERVER_INVENTORY.md` (2026-12-14) says it observed no PostAI production containers/router and records host alias `collabrains-production`, while the older `DEPLOYMENT.md` text asserted an existing PostAI deployment. Neither report proves that `cbhq002` is the same machine or reflects its current state. The inventory also records a time-sync discrepancy and elevated swap use at that observation. No current NetBird status/policy, live CPU/RAM/disk, GPU, Dockploy project identity, host port binding, or backup/restore result is available to this session.

Run only this read-only script next, on the host explicitly named `cbhq002`:

```bash
bash scripts/postai-ollama-host-preflight.sh
```

It refuses to query Docker unless the lower-cased short hostname is exactly `cbhq002` (so `CBHQ002` is accepted). It inspects only safe metadata for PostAI-named containers, volumes and networks, never environment values or database contents. If exactly one running PostAI `web` and `ollama` service are found, it makes a read-only `/api/tags` request from the web container and prints only model names/sizes. It does not install packages, start/stop services, pull images/models, modify NetBird, or access another server. It reports NetBird client connectivity and local VPN interface data; central NetBird policy still must be checked in the self-hosted management UI at `https://vpn.collabrains.nl`.

Stop and review the results if any of these apply:

1. the host identity differs, Docker/Dockploy is unavailable, `dokploy-network` is absent, or a Compose/PostAI project or volume name conflicts with the intended isolated stack;
2. the current PostAI app/database/routers are already present and their owner-managed configuration is not identified;
3. TLS/DNS, the system clock, NetBird connectivity, or the required backup location is unhealthy;
4. available memory/disk/CPU cannot safely accommodate the selected vision model while preserving capacity for existing services.

The current Compose resource defaults (2 CPU and 4 GiB memory) are ceilings, not a capacity finding. No GPU is assumed. Do not choose/pull a model based only on advertised model-file size.

## Gated rollout after preflight review

1. **Resolve state:** identify the existing Dokploy PostAI project, its exact Compose project name, domain/router, secret store, named DB volume, and deployment source/commit. Reuse the existing project if present; do not create a duplicate. Keep all unrelated applications, networks, volumes, proxy/VPN configuration and databases untouched.
2. **Decide capacity/model:** use the preflight plus sustained host/container metrics. Select one vision-capable Ollama model for the implemented document-analysis tasks only. Confirm the pinned Ollama version supports the exact model tag and its JSON-schema output. Record tag, digest/registry metadata, license, expected model disk, configured memory/CPU ceilings and acceptance result here before pull. Leave provider selection on its prior setting until all tests pass.
3. **Back up:** create and integrity-check a PostAI-specific PostgreSQL dump and a protected release/config record. Keep secrets in Dokploy; do not export secrets to the repository or logs. Store encrypted/off-host backup according to the owner-controlled backup destination. Model weights are reproducible cache data; record exact model tag and re-pull it on recovery rather than silently backing up other projects' data.
4. **Review deployment diff:** use the existing Dokploy app and `compose.yaml`. Ensure only the named PostAI project gets the Ollama profile. There must be no host publish for port 11434, no shared `one-cb` dependency, and no changes to shared NetBird/Caddy/Authentik configuration.
5. **Install/pull:** enable the profile only in the existing PostAI deployment; wait for the Ollama healthcheck; pull exactly the approved model into `postai_ollama`. Do not bulk-pull suggested model lists. Do not enable AI provider selection yet.
6. **Configure/test:** set `OLLAMA_BASE_URL=http://ollama:11434` and the approved exact `OLLAMA_MODEL` in the protected environment. In `/admin`, select Ollama, save, run **Test Ollama + vision**, and only then allow the configuration's verification/readiness gate to pass. Exercise a synthetic/non-customer scan through the actual letter and form endpoints and confirm `demo: false` and schema-valid output. Never use a real customer's document as a smoke fixture.
7. **Security/persistence:** verify `docker inspect` shows no published 11434 port and Ollama is absent from `dokploy-network`; verify only the PostAI web container can reach its internal Ollama service. Restart only the PostAI stack and confirm Postgres data/model presence and all healthchecks. Confirm NetBird remains connected and policies/routes are unchanged.
8. **Backup/restore drill:** restore the PostAI dump into a separate isolated temporary PostAI test database (not another application's database), verify application schema/data, document the recovery result, then remove only the explicitly named temporary test resources. Do not declare production recovery tested until this has succeeded.
9. **Release acceptance:** HTTPS `https://postai.collabrains.nl`, valid TLS, `/api/health`, admin settings test, actual generation, service health/restart, persistence, no 11434 public listener, NetBird health, and unchanged unrelated Compose/Swarm services all pass. Record command outputs with secrets and customer data redacted.

## Recovery and rollback principles

- Stop using Ollama by reverting the provider selection in PostAI first. A model/Ollama rollback must not drop `postai_ollama` or `postai_pgdata`.
- Re-deploy the previous approved PostAI image/configuration through the existing Dokploy project and verify HTTPS/health. Do not run `docker compose down -v`, prune commands, broad restart commands, or generic volume cleanup.
- Database restoration is a separately authorized, destructive action: first identify the exact PostAI database container/project, verify the selected dump with `pg_restore --list` and a checksum, and restore to an isolated test DB before any production restore. Never restore another project's dump or overwrite the live DB automatically.
- Protect the stable `POSTAI_SETTINGS_ENCRYPTION_KEY` outside Git and independently from the database backup; encrypted settings cannot be recovered without it.

## Current completion status

- Code and CI: complete at the referenced `main` commit; PR #6 CI passed.
- Host preflight: not yet run on `cbhq002` in this session.
- NetBird/Dokploy/live DNS/TLS/resources: unverified.
- Ollama install/model pull/provider configuration/deployment/backup restore drill: not performed.
- Do not report the definition of done as satisfied until the post-preflight acceptance and restore drill pass.

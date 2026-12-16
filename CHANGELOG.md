# Changelog

## 2026-12-16 — Remove host Node.js requirement from connectivity check

- Operator ran the CBHQ002 connectivity check; it stopped safely before any network request because Node.js is not installed on the host. No host/container connectivity was measured and no settings changed. Host diagnostics showed no failed systemd units or recent OOM event, with 4.1 GiB available RAM but 1.6/2 GiB swap in use.
- Updated the read-only check to use Python 3's standard library for the CBHQ002 host probe while retaining Node for the existing PostAI web container. Added CI syntax/help/wrong-host checks; mocked the Python GET probe locally.
- Do not run model inference while swap use remains high. The updated connectivity check remains pending on CBHQ002.

## 2026-12-16 — Verified private Ollama bind; make apply idempotent

- Operator ran the polling helper successfully: Ollama reported listening on the one-cb NetBird IPv4 and `/api/version` GET passed. A subsequent read-only inventory confirmed models/API are reachable through that interface; no model inference or selection occurred.
- A repeated `--apply` initially returned a confusing refusal because its managed drop-in already existed. The updated helper verified the exact managed file, drop-in priority, effective `OLLAMA_HOST`, listener and API, then returned `ALREADY_CONFIGURED` without restarting when the operator reran it.
- The CBHQ002 host/container connectivity check and model/app acceptance remain pending.

## 2026-12-16 — Wait for Ollama's private listener before rollback

- Latest operator logs show Ollama did bind the NetBird address, then the helper restarted it back to loopback. The host remains healthy and loopback-only after rollback. This points to the helper checking `ss` too early during Ollama startup.
- Updated listener verification to poll for up to 20 seconds, allow only the approved private address plus loopback, stop immediately on unexpected addresses, and print the observed listener on timeout. The revised helper has not been run on one-cb.

## 2026-12-16 — Respect existing Ollama systemd drop-in ordering

- Operator's first guarded apply failed closed and rolled back. Read-only output showed an existing `bind-localhost.conf` loaded after the helper's `90-postai-netbird.conf`, leaving Ollama healthy and loopback-only. No public listener or persistent helper drop-in remained.
- Updated the helper to use a later `zz-postai-netbird.conf`, verify systemd loads it last and resolves the effective `OLLAMA_HOST` to the approved NetBird address before restarting Ollama. Existing administrator drop-ins remain untouched; conflict means remove the new file and do not restart.
- The revised helper has not yet been copied to or run on one-cb. Ollama remains loopback-only.

## 2026-12-16 — Guarded one-cb Ollama private-bind helper (not run on host)

- Added `scripts/postai-one-cb-ollama-netbird-bind.sh`. Its default mode is read-only; explicit `--apply --confirm-netbird-policy` writes one systemd drop-in to bind the existing native Ollama service to the verified private NetBird IPv4 only, restarts only `ollama.service`, then verifies the listener and GET-only API. It fails closed on wrong host, unexpected listener, loaded model, existing administrator drop-in, or wildcard exposure. It does not alter firewall/NetBird policy, models, PostAI/Dokploy, or other services.
- Operator-provided one-cb inventory: Ollama 0.32.13, 4 CPU threads, 6.5 GiB available RAM, 82 GiB disk available, no GPU, loopback-only listener, and no loaded model (about 12 MiB current / 24 MiB peak service memory). No cleanup or model selection is justified by this snapshot; `qwen3:1.7b` remains an unvalidated candidate.
- Operator confirmed the NetBird ACL permits CBHQ002 to one-cb TCP/11434. The helper has only been syntax/help/wrong-host-guard tested in the sandbox; it was not run on one-cb. App endpoint/provider configuration and model quality/capacity tests remain pending.

## 2026-12-15 — Phase 3 audit and verification (local only; release blocked)

- The requested `AUDIT_REPORT.md` is not present in the checkout. Reviewed the checked-in project/deployment guidance and ran the project’s static checks, tests, production build, and local production-asset smoke checks. No reproducible application-code defect was identified, so no application source or test was changed.
- The active session branch is `arena/c1de9872-postai`; `production-readiness` is a separate remote branch at the starting commit. Branch switching and pushing to a different branch are unavailable in this session. No push or deployment was performed.
- On Node 24.24.0 after deterministic `npm ci`: typecheck, lint, 7 unit tests, Drizzle migration consistency check, production build, and production dependency audit passed. The production build compiled all 17 page-route entries (including the dynamic letter page); build metadata used a dummy database URL only and no live database was accessed.
- The 37-test Playwright E2E run used an ephemeral in-memory PGlite database and synthetic test data: 17 passed, 2 were skipped because the signed Stripe integration tests require local test-only Stripe credentials, and 18 browser-driven tests could not start because Playwright’s Chromium executable and required system libraries are absent. The 18 failures were browser-launch errors, not observed app assertions. Do not treat the E2E suite as complete.
- All checked-in PWA manifest, service-worker, offline HTML, logo icons, and image assets returned HTTP 200 from the local production server. Browser-level service-worker/offline installation and responsive inspection across five viewport sizes remain unverified.
- Dokploy documentation records a historic host alias and Dokploy version, but no Dokploy URL/CLI/API authorization was found in the current workspace. No Dokploy, server, database, volume, or other infrastructure was accessed or changed.

## 2026-12-02 — Disposable PostgreSQL integration validation and demo asset repair (local only)

- Ran an isolated PostgreSQL 17.12 test container on the existing server, using a 512 MiB cap, dedicated temporary network, no volume, and loopback-only published port through SSH tunnel. Applied the current Drizzle migration successfully. Ran three Playwright integration tests: duplicate credit webhook idempotency, subscription active/past_due/canceled plus mismatched subscription protection, and admin Stripe/SMTP secret encryption at rest; all passed.
- Stopped the temporary DB and tunnel; a fresh read-only inventory confirmed the test container/network/volume and all temporary local ports were gone. No PostAI production resource or other existing project changed; only synthetic test records were used and discarded with the container.
- The archived source lacked two referenced image files. Added a watermarked synthetic non-official Mieterselbstauskunft demo image and a generic synthetic WebP test fixture, updated the hash and description, and verified both form API tests pass.
- Installed Chromium and required browser libraries in the workspace. A targeted agenda browser test passed. A full Playwright run was attempted but did not finish within the 15-minute tool limit; several browser page-load tests timed out in the local Next dev environment. Full E2E is still incomplete.
- Node 24.23.0 unit tests, typecheck, lint, Drizzle consistency check, and production build pass. No production DB migration, external provider, transaction, email, deployment, or GitHub push occurred.
- Implementation/tests committed locally as `30ad098`; validation status synced in `2312be6`. Private GitHub authorization remains unavailable, so neither commit has been pushed.

## 2026-12-02 — Isolated Docker/Dokploy packaging draft (local only)

- Added a Node 24 multi-stage Dockerfile with Next.js standalone runtime, non-root web user, separate opt-in migration target, and build-time public URL/Stripe key inputs. Added `.dockerignore` that excludes environment files, the source ZIP, and the inspected-but-unneeded helper artifact.
- Added `compose.yaml` for isolated PostAI PostgreSQL, internal-only DB network, web on the verified Dokploy network, Traefik HTTPS/redirect labels, DB-backed healthchecks, persistent volume, restart policies, bounded JSON logs, and an explicit manual-migration profile.
- Set Next.js standalone output and made Drizzle load `.env.local`/`.env` for local migration commands. Production still must run the migration as a reviewed one-shot before exposing the web service.
- Node 24.23.0 unit tests (6), `db:check`, typecheck, lint, and production build pass after these config changes. Compose YAML parses with PyYAML. Docker build/Compose validation is not possible because Docker is unavailable locally; no image was built or deployed.
- Added `tsx` as a direct pinned dev dependency for the unit-test script. `npm audit --omit=dev` is clean; full audit reports four moderate dev-only findings through Drizzle Kit's `@esbuild-kit` dependency chain. A forced fix proposes a breaking downgrade and was not applied.
- Committed locally as `cd140e6` on `production-readiness`; the private canonical GitHub repo is still unauthorized, so no push occurred.

## 2026-12-02 — Post-commit server state recheck (read-only)

- Rechecked the existing server over SSH. The host clock remains 2026-12-14 UTC (12 days ahead of the session date). Direct Docker-socket access is denied to the SSH identity; passwordless sudo permits read-only Docker inventory.
- Confirmed no PostAI containers, volumes, or networks currently exist. Existing production project containers were visible but left untouched. Updated server/project records; no production changes were made.

## 2026-12-02 — Production safety, payment, encryption, and test phase (local only)

- Added fail-closed production behavior for absent providers, restricted shared demo-account/seed flows in production, and aligned Stripe checkout/webhook credential resolution.
- Added AES-256-GCM encryption for admin-entered Stripe/SMTP secrets; production refuses legacy plaintext secrets. Added subscription state fields, subscription webhook handling, and transactional idempotent email-credit grants keyed by Stripe Checkout Session ID.
- Made Drizzle configuration consume `DATABASE_URL`; generated a reviewed baseline migration for 11 tables and subscription/credit-grant fields. Migration is not applied.
- Added six focused unit tests for secure-settings cryptography and missing OpenAI behavior for letter/form generation. Node 24.23.0 tests, `db:check`, typecheck, lint, and production build pass with placeholder DB/app settings. No real DB or external provider was used.
- Database-backed webhook idempotency/subscription tests remain blocked because this workspace has no Docker, `psql`, or local PostgreSQL. Existing Playwright E2E tests also await a disposable isolated Postgres DB. The generated migration remains unexecuted.
- Updated project/deployment/next-action records. Changes remain local; private GitHub authorization is still missing; no push, production data change, financial transaction, email, or deployment occurred.

## 2026-12-02 — Initial production-readiness audit (local only)

- Verified public source archive at commit `782a2d3be65d304685ff5159c9db561ee9e5deb3`; ZIP integrity, size, SHA-256, and member paths checked. Preserved original ZIP and expanded source in the working repository.
- Recorded the server's OS, Docker/Compose, Dokploy, Traefik, domains, networks, database/volume layout, backups, and resources in `SERVER_INVENTORY.md` using read-only SSH commands.
- Confirmed Node 24 typecheck and production build pass. Recorded two existing ESLint errors and provider/demo behavior requiring production hardening.
- No PostAI service, database, volume, or route was deployed. No live provider action or customer-data test was performed.
- Push to the requested private canonical repository is blocked by missing GitHub authorization. Changes remain local on the `production-readiness` branch; the public mirror was not modified.

## 2026-12-02 — Initial source extraction and static checks (local only)

- Expanded the verified archive at repository root while retaining the original ZIP and adding its checksum sidecar. No provider credentials were introduced.
- Generated `package-lock.json` for deterministic dependency installation.
- Minimal ESLint fixes: escaped the JSX apostrophe in the admin settings copy and replaced the synchronous overlay effect with a derived initial preference.
- Node 24.23.0 `npm ci`, `npm run typecheck`, `npm run lint`, and `next build` passed. Playwright discovered 34 tests; full browser tests await an isolated local Postgres test database.
- Static audit identified demo-mode fallback, Stripe idempotency/lifecycle, secret-at-rest, and Drizzle URL/migration gaps; these are listed in `PROJECT_STATUS.md` and `NEXT_ACTION.md`.
- Still local only: the requested private GitHub repository is not authorized; no production PostAI changes were made.

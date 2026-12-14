# Changelog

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

# Changelog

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

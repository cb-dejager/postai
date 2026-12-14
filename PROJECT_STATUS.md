# PostAI project status

**As of 2026-12-02 (Arena session date).** Local verification only. The server clock observed during the earlier inventory reported 2026-12-14 UTC and appeared 12 days ahead; confirm before relying on release or TLS timestamps.

## Source and repository

- The supplied archive is preserved at repository root as `postai-nextjs-web-application.zip`; SHA-256 is `da790bf7d318366311c30a181674fcb30ce0a98855721eff8f413c1f3f7c7415` with a sidecar checksum. ZIP integrity and all 257 member paths were checked.
- The source came from the accessible public mirror `https://github.com/cb-dejager/postai`, branch `main`, initial upload commit `782a2d3be65d304685ff5159c9db561ee9e5deb3`. Owner's requested permanent repository is private `CollaBrains-eu/postai`; it is not authorized in this session. HTTPS could not obtain access and SSH returned `Permission denied (publickey)` after host fingerprint verification. Do not publish to the public mirror.
- Local branch: `production-readiness`; source-ingestion commit `13b3e0b`, safety/payment/migration/tests commit `899b403`, server recheck commit `e9fe839`, and Docker packaging commit `cd140e6`. Working tree is clean after these local commits. No push or deployment has occurred.

## Product and verification

- Existing Next.js 16 / React 19 PostAI application and its PostgreSQL/Drizzle, credentials-based user/admin auth, OpenAI, Stripe, SMTP, PDF, order/print administration, NL/DE UI, privacy endpoints, and agenda are retained.
- Current production safety changes fail closed for missing OpenAI, SMTP, Stripe, app URL, or encryption-key configuration; shared demo account/checkouts/seeding are restricted to development. Admin-entered Stripe and SMTP secrets are AES-256-GCM encrypted at rest. Email-credit grants use a unique Checkout Session ID and a database transaction. Subscription status is synchronized from relevant Stripe subscription webhook events.
- Drizzle now reads `DATABASE_URL`. The generated baseline migration is `drizzle/0000_large_jean_grey.sql` with migration metadata. It creates 11 tables, including subscription fields and `stripe_credit_grants`. It has passed Drizzle's consistency check, but has **not** been applied to a PostgreSQL instance or tested against a live DB.
- Focused unit tests currently cover encrypted-secret round-trip/authentication, tamper and invalid-key rejection, production plaintext rejection, and production OpenAI-missing behavior for letter/form generation. Node 24.23.0: all 6 tests pass; `db:check`, typecheck, lint, and production build pass using placeholder local DB URL and app URL. These do not validate PostgreSQL connectivity, actual webhook transactions, subscription persistence, SMTP delivery, Stripe, OpenAI, or production deployment.
- Five existing Playwright suites discover 34 tests. Full E2E/browser flows are still pending an isolated PostgreSQL test DB. No database server or Docker is available in the workspace. Webhook credit idempotency and subscription lifecycle have code/migration review but still need disposable-DB integration tests.
- `npm audit --omit=dev` reports zero production dependency vulnerabilities. Full `npm audit` reports four moderate findings in the dev-only Drizzle Kit dependency chain (`@esbuild-kit`/esbuild); npm's forced fix would downgrade Drizzle Kit to a breaking old release. Track for a compatible Drizzle Kit update rather than force-downgrading.
- The source did not originally include Docker packaging or migration history; `package-lock.json` was generated locally. Local Node 24 Dockerfile, `.dockerignore`, and Compose packaging are now drafted, including standalone output, isolated Postgres, health/log/restart settings, Traefik labels, and an opt-in migration service. This packaging has not been built or run because Docker is unavailable in the workspace; no isolated PostAI server resources exist.

## Integrations and owner configuration

- No live Stripe, SMTP, or OpenAI credentials were read or tested. No financial transaction or email was sent.
- Before live setup, the owner must provide provider credentials through Dockploy's protected environment/secret facility (or through the admin settings UI for Stripe/SMTP, which requires `POSTAI_SETTINGS_ENCRYPTION_KEY`). Do not send credentials through chat or commit them. Encryption key must be stable and backed up securely outside the repository; rotating it requires a planned secret re-encryption/migration.
- Stripe/SMTP database-stored legacy plaintext secrets are rejected in production. Existing production use must therefore not be enabled until database values are encrypted via the admin interface or re-entered securely after configuring the key.

## Existing server and launch blockers

- Read-only host, Docker/Compose, Dokploy, proxy, domains, networks, database/volume, backup, and resource facts are in `SERVER_INVENTORY.md`. Existing projects and databases were not modified for PostAI.
- `postai.collabrains.nl` resolves to the host but has no PostAI router or trusted certificate. Confirm domain approval before enabling it.
- Existing backup systems are for other projects. PostAI needs its own isolated database, protected backups, integrity checks, and restore drill before launch.
- A fresh read-only server check at 2026-12-14 02:17 UTC confirmed no PostAI containers, volumes, or networks; `sudo -n docker` is required because the SSH user cannot directly access Docker's socket. No PostAI Compose project/database/router was created. The host clock is still 12 days ahead of the Arena date, and previously observed high swap use should be checked/monitored.
- Legal copy in the app is product copy, not legal approval. Privacy/terms, data retention/deletion, processor/controller agreements, consumer/payment/shipping disclosures, and postal fulfillment still require owner/legal review.

# PostAI project status

**As of 2026-12-02 (Arena session date).** Local verification only. The server clock observed during the earlier inventory reported 2026-12-14 UTC and appeared 12 days ahead; confirm before relying on release or TLS timestamps.

## Source and repository

- The supplied archive is preserved at repository root as `postai-nextjs-web-application.zip`; SHA-256 is `da790bf7d318366311c30a181674fcb30ce0a98855721eff8f413c1f3f7c7415` with a sidecar checksum. ZIP integrity and all 257 member paths were checked.
- The source came from the accessible public mirror `https://github.com/cb-dejager/postai`, branch `main`, initial upload commit `782a2d3be65d304685ff5159c9db561ee9e5deb3`. Owner's requested permanent repository is private `CollaBrains-eu/postai`; it is not authorized in this session. HTTPS could not obtain access and SSH returned `Permission denied (publickey)` after host fingerprint verification. Do not publish to the public mirror.
- Local branch: `production-readiness`; source-ingestion commit `13b3e0b`, safety/payment/migration commit `899b403`, server recheck `e9fe839`, Docker packaging `cd140e6`, status sync `1d9d224`, integration/demo-asset phase `30ad098`, and validation-status sync `2312be6`. The working tree is clean after local commits. No push or deployment has occurred.

## Product and verification

- Existing Next.js 16 / React 19 PostAI application and its PostgreSQL/Drizzle, credentials-based user/admin auth, OpenAI, Stripe, SMTP, PDF, order/print administration, NL/DE UI, privacy endpoints, and agenda are retained.
- Current production safety changes fail closed for missing OpenAI, SMTP, Stripe, app URL, or encryption-key configuration; shared demo account/checkouts/seeding are restricted to development. Admin-entered Stripe and SMTP secrets are AES-256-GCM encrypted at rest. Email-credit grants use a unique Checkout Session ID and a database transaction. Subscription status is synchronized from relevant Stripe subscription webhook events.
- Drizzle reads `DATABASE_URL`. The generated baseline migration is `drizzle/0000_large_jean_grey.sql` with migration metadata. It creates 11 tables, including subscription fields and `stripe_credit_grants`. It passed `db:check` and was applied successfully to a disposable PostgreSQL 17.12 test container; it has not been applied to production.
- Focused unit tests cover encrypted-secret round-trip/authentication, tamper and invalid-key rejection, production plaintext rejection, and missing-OpenAI behavior for letter/form generation. Node 24.23.0: all 6 pass. Three DB-backed Playwright integration tests also passed against the isolated PostgreSQL instance: duplicate paid Checkout Session delivery granted credits once; subscription active → past_due → canceled updated entitlement and rejected a different subscription ID; admin Stripe/SMTP secrets were encrypted at rest and decrypted correctly.
- The baseline migration was actually applied to PostgreSQL 17.12 in a temporary, resource-capped container with no persistent volume, a private test network, loopback-only host binding, and synthetic data. The container, network, and SSH tunnel were removed after tests; a follow-up inventory confirmed no QA or PostAI production resources remain. No production DB or customer data was touched.
- The supplied archive/repository lacked two image files referenced by both UI and existing tests. Added a synthetic, watermarked, explicitly non-official German demo form and a generic synthetic WebP test fixture; updated the deterministic demo hash and copy. The two sample/unknown-form API tests now pass.
- Node 24.23.0 `db:check`, typecheck, lint, production build, and six unit tests pass. A full 37-test Playwright run was attempted but not completed (the 15-minute tool limit was reached); several browser flows timed out waiting for page `load` in the local Next dev environment. Browser system dependencies were installed in the workspace, and a targeted agenda browser test plus the API/db integration tests passed. Full UI/E2E verification remains outstanding.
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

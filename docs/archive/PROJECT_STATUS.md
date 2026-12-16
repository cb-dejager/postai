> **Historisch document** — gearchiveerd op 2026-12-16 omdat de actuele projectstatus in [CHANGELOG.md](../CHANGELOG.md) en de merged PRs staat. Niet langer bijgewerkt; zie alleen nog voor naslag.

# PostAI project status

## 2026-12-16 — CBHQ002 connectivity check needs host Python fallback

- The operator ran the existing GET-only check, which stopped at its preflight because Node.js is absent on CBHQ002. It made no network request. Host diagnostics showed no failed units or recent OOM, 4.1 GiB available RAM, and 1.6/2 GiB swap used; SSH is responsive again.
- The script now uses Python 3's standard library on the host and keeps Node only for the PostAI web container probe. Locally validated syntax, help, wrong-host guard, and mocked Python host probe. This updated revision has not yet run on CBHQ002; use a new checkout after merge, not either older temporary clone.
- The next gate is GET-only connectivity from both CBHQ002 host and web container; model inference/provider configuration remain gated.

## 2026-12-16 — one-cb Ollama private bind verified

- Operator ran the updated `zz-` helper successfully. Ollama bound to the one-cb NetBird IPv4, the GET-only `/api/version` check passed, and a fresh read-only inventory reported the API/models reachable via that interface. The idempotent rerun returned `RESULT=ALREADY_CONFIGURED` with no restart. No models were loaded, pulled, selected, or inferred; no firewall, NetBird policy, unrelated service, or PostAI setting changed.
- CBHQ002 host/container connectivity and model acceptance remain pending. The approved small text-model candidate remains untested and unselected.

## 2026-12-16 — one-cb Ollama route preparation (no host changes)

- Operator supplied a read-only one-cb inventory: 4 CPU threads, 7.8 GiB RAM / 6.5 GiB available, 4 GiB swap / ~584 MiB used, 82 GiB root disk available, no GPU; native Ollama 0.32.13 active on loopback only. `ollama ps` showed no loaded model; systemd memory was ~12 MiB current / ~24 MiB peak. Installed models include `qwen3:1.7b`, a candidate only; no model was selected, loaded, removed, or inference-tested.
- Operator confirmed the NetBird policy allows the intended CBHQ002 -> one-cb TCP/11434 flow. `scripts/postai-one-cb-ollama-netbird-bind.sh` is a guarded helper with read-only default and explicit apply; it was not run on the host. No host, Ollama, firewall, NetBird, Dokploy, or PostAI setting was changed by this work.
- Next gates: run/inspect the helper's plan on one-cb, explicitly apply the NetBird-only bind if correct, then use the existing CBHQ002 host/container connectivity check. Do synthetic model structured-output and memory tests before selecting or configuring the model. Do not remove model files or unrelated services as RAM cleanup.

## 2026-12-15 — Phase 3 verification update (local only)

- Active Arena branch: `arena/c1de9872-postai`, starting at `7119b140bdb3b19d03edc803596f74a1ca0a03da`. The remote `production-readiness` branch exists at that starting commit, but it is not the active branch. No branch switch, push, or deployment occurred; this verification record is committed locally on the active branch.
- The requested `AUDIT_REPORT.md` is absent. The current source has 17 page-route entries in the successful Next.js production build. No application-code defect was reproduced.
- Node 24.24.0 with `npm ci`: typecheck, ESLint, all 7 unit tests, `db:check`, production build, and `npm audit --omit=dev` passed (0 production dependency findings). Full `npm audit` continues to report four moderate development-tool dependency findings, previously traced to Drizzle Kit’s legacy esbuild-kit chain; no forced dependency downgrade was applied.
- Full Playwright run: 37 tests discovered; 17 passed, 2 Stripe webhook tests skipped for lack of isolated test-only Stripe credentials, and 18 browser tests failed before test execution because the Playwright Chromium binary/system libraries are unavailable. An ephemeral in-memory PGlite database was used solely for local tests with synthetic data; it is not a substitute for production PostgreSQL. The full E2E suite remains incomplete.
- Static local HTTP smoke checks returned 200 for the manifest, service worker, offline fallback, all logo icons, and both image assets. The database-backed `/api/health` check returned 500 because no PostgreSQL server was running for that production-server smoke check. Browser-level PWA/offline behavior and five-viewport responsive checks remain outstanding.
- Dokploy clues are documentation-only: `SERVER_INVENTORY.md` names the historical SSH alias `collabrains-production` and records Dokploy v0.31.11; `DEPLOYMENT.md`/`compose.yaml` describe PostAI services and the previously used public app domain. No current Dokploy management URL, CLI, or API authorization was found. Existing notes contain conflicting historical server/deployment observations; live status is unknown. No infrastructure was contacted or changed.

**As of 2026-12-02 (earlier inventory).** Local verification only. The server clock observed during the earlier inventory reported 2026-12-14 UTC and appeared 12 days ahead; confirm before relying on release or TLS timestamps.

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

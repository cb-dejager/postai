# PostAI project status

**As of 2026-12-02 (Arena session date).** This is a verified local audit state; the server clock observed during inventory reported 2026-12-14 UTC and appears 12 days ahead.

## Source and repository

- The supplied archive is preserved at repository root as `postai-nextjs-web-application.zip`; SHA-256 is `da790bf7d318366311c30a181674fcb30ce0a98855721eff8f413c1f3f7c7415` and a sidecar checksum is recorded. ZIP integrity passed; all 257 members were checked and no absolute or parent-traversal paths were found.
- Source is extracted at repository root without deleting the archive. Accessible upstream is `https://github.com/cb-dejager/postai`, public branch `main`, initial upload commit `782a2d3be65d304685ff5159c9db561ee9e5deb3`; local working branch is `production-readiness`.
- Owner's stated canonical destination is private `CollaBrains-eu/postai`. It is **not authorized in this session**: HTTPS cannot obtain a GitHub username/token and SSH returns `Permission denied (publickey)` after GitHub's official host fingerprint was verified. Arena reports the GitHub connector unsupported and no apps connected. No source or server inventory has been pushed to the public mirror.

## Product and validation

- Existing Next.js 16 / React 19 PostAI app retained; PostgreSQL/Drizzle, credentials-based user/admin auth, OpenAI, Stripe, SMTP, PDF generation, order/print administration, NL/DE UI, privacy endpoints, and agenda are present.
- On Node 24.23.0, dependency installation, `npm run typecheck`, `npm run lint`, and `next build` pass after two minimal lint fixes (escaped JSX apostrophe; derive overlay preference rather than setting React state synchronously in an effect).
- Playwright discovers 34 tests across five suites. They are primarily demo/test-mode flows; execution is pending an isolated PostgreSQL test database. Docker is unavailable in this workspace, so no local container test database was started.
- The source lacked a Dockerfile, Compose project, `.dockerignore`, committed package lock, and Drizzle migration history. A package lock was generated locally.
- No PostAI container is deployed. `postai.collabrains.nl` resolves to the CollaBrains host, but no PostAI router/certificate exists. No PostAI server records or volumes have been created.

## Production readiness findings

- `.env.example` and `drizzle.config.json` contain a local `postgres:postgres` URI; the Drizzle config must read `DATABASE_URL` before container migration/setup.
- Absent OpenAI credentials yield sample AI output. Absent Stripe credentials can mark real-user checkout as paid in demo mode. Absent SMTP returns demo success without sending. The public free-form endpoint forces demo AI even if a real key is configured. Production needs fail-closed behavior for non-demo traffic, and no simulated outcome may be represented as real.
- Stripe/SMTP credentials can be saved by `/api/admin/settings` to `system_settings`; source inspection found no encryption-at-rest. OpenAI, DB URL, and admin password are environment-only. The webhook and success-page verification use env-only Stripe access while checkout supports DB-entered Stripe settings. Email-credit webhook/session application is not idempotent and can increment credits more than once. Subscription lifecycle events are not handled, so cancellations/renewals need verification/fix before charging real customers.
- No live Stripe, SMTP, or OpenAI credentials were read or tested. No financial transaction or e-mail was sent. Legal content in the app is product copy, not legal approval.

## Existing server

- Read-only inventory is recorded in `SERVER_INVENTORY.md`. Existing production applications and databases were not modified for PostAI.
- Existing backup systems are for CollaBrains/other projects, not PostAI. PostAI needs its own backup and restore validation before production use.

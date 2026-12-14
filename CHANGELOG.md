# Changelog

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

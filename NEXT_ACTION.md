# Next actions

1. **Private GitHub authorization (blocking for required push):** owner to connect/authorize `CollaBrains-eu/postai` through a secure supported integration. Do not push to public `cb-dejager/postai`; never ask for a token/private key in chat. Local work is preserved on `production-readiness`.
2. Finish only verified production issues:
   - use `DATABASE_URL` in Drizzle config and generate reviewed versioned SQL migrations from the current schema;
   - fail closed for real-user checkout/AI/mail in production when provider credentials are absent; keep demo/test mode explicitly isolated and non-financial;
   - resolve plaintext admin-stored Stripe/SMTP secret handling, DB-versus-env Stripe mismatch, webhook credit idempotency, and subscription cancellation/status lifecycle before live payment credentials;
   - add focused tests for these conditions.
3. Add minimum packaging: Node 24 multi-stage Dockerfile, `.dockerignore`, lockfile-based scripts, Compose/Dokploy project with isolated PostAI PostgreSQL volume/internal network, web+DB healthchecks, restart policies, structured logs, and Traefik HTTPS labels matching the existing proxy.
4. Start a disposable **isolated** PostgreSQL test database where available, run Playwright flows, and verify PDF/order/admin behavior using synthetic accounts and mocked or absent live providers. Do not use production data.
5. Confirm `postai.collabrains.nl` as the intended public host; DNS points at the server but no router or trusted certificate is active. Plan separate PostAI backups and test restore. Confirm private container registry access and an explicit release/tag process.
6. Publish the initial documentation/source-ingestion commit to the authorized private repo. After every local phase update this file, `PROJECT_STATUS.md`, and `CHANGELOG.md`, commit, and push only to the private canonical target.
7. Only after code/config tests and owner-provided secrets are in place: take and validate fresh PostAI database/source backups; deploy only PostAI through Dockploy; verify TLS, health, admin login, PDF generation and actual OpenAI/Stripe/SMTP integrations with authorized test accounts. No fake payment, AI, or email success in production.
8. Record remaining legal/commercial review items (privacy notice, terms, controller/processor agreements, consumer/payment/shipping disclosures, retention/deletion, postal fulfillment); do not describe legal copy as approved.

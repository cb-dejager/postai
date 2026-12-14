# PostAI deployment notes

**State:** local Docker/Compose packaging has been built and exercised in an isolated, temporary validation project; production deployment is not performed. This document records verified target facts and the safe intended procedure, not a claim that PostAI is installed.

## Target shape

- Deploy as a separate Dokploy Compose project named `postai`.
- Use a PostAI-specific Postgres database and named volume on a private internal network. Do not connect PostAI to CollaBrains, Dokploy, Authentik, Zammad, or WordPress databases/volumes.
- Web container is the only service attached to the external `dokploy-network`; Postgres is not publicly exposed.
- Existing Traefik-compatible labels use entrypoints `web` and `websecure`, TLS resolver `letsencrypt`, and service port 3000. The owner approved `postai.collabrains.nl` for this separate project in the current conversation; DNS previously resolved to the target server, but the router/certificate still needs post-deployment verification.
- Local packaging: `Dockerfile` uses Node `24.23.0-alpine` multi-stage build and Next standalone output; `compose.yaml` defines Postgres `17.12-alpine`, isolated DB, web and opt-in one-shot migration services, DB-backed health checks, restart/log policies, and the verified `dokploy-network`/Traefik pattern. The Docker image build completed; Compose config parsed successfully. A separately named test-only Compose project verified healthy Postgres and app containers, HTTP 200 from `/api/health`, DB connectivity, and persistence across DB-container recreation. The production `compose.yaml` was not launched. Temporary test image, containers, network, volume, and build context were removed. Before release, verify upstream manifests and pin approved image digests for immutable reproducibility.
- Configure `POSTAI_DOMAIN`, `NEXT_PUBLIC_APP_URL`, `DATABASE_URL=postgresql://postai:<URL-encoded-password>@db:5432/postai`, and the matching `POSTGRES_PASSWORD` in Dokploy. The public hostname remains subject to owner approval.
- Inject all secrets through Dokploy's protected project environment/secret settings. Never commit a production `.env`, secret, production dump, registry token, or provider key.
- Required runtime settings include `DATABASE_URL`, `NEXT_PUBLIC_APP_URL`, a strong `ADMIN_PASSWORD`, and stable 32-byte hex `POSTAI_SETTINGS_ENCRYPTION_KEY`. Configure provider keys for OpenAI, Stripe, and SMTP through approved protected controls. Back up the encryption key securely outside Git; encrypted DB settings cannot be read without it.
- Current baseline SQL is `drizzle/0000_large_jean_grey.sql`. It is generated and `db:check` passes, but it has not been run against PostgreSQL. Apply only against a fresh isolated PostAI test database first; production migrations require a reviewed backup and explicit project verification.

## Release / rollback procedure (to finalize)

1. Publish an approved, tagged release from the private canonical repo only; build an immutable container image and push to the authorized registry. Development commits must not automatically replace production.
2. Before deployment, verify current PostAI Compose project, healthy DB/app, backup timer, and available disk/memory. Make and integrity-check a private PostAI database dump and source/release backup.
3. Start only the PostAI database, wait for its health check, run the opt-in `migrate` service once (`docker compose --profile manual-migration run --rm migrate`), verify success, then start/deploy the web service. Confirm this sequencing in Dokploy before launch. Never use an unreviewed schema-push against production.
4. Deploy only the `postai` project through Dokploy; preserve volumes, secrets, existing networks, and all other projects.
5. Verify container health, `/api/health`, HTTPS/TLS for the approved host, admin login, PDF generation, no demo-provider result for real accounts, and controlled real-provider test flows with authorized accounts.
6. If health or smoke checks fail, redeploy the prior immutable image tag and verify service health. Do not automatically restore the database unless a separately reviewed data recovery is required.

## Current state

The owner approved the separate PostAI project and `postai.collabrains.nl`. A dedicated GitHub deploy key is authorized for the requested repository, and a non-mutating push dry-run for `production-readiness` succeeded. The branch has not yet been pushed. No Dokploy project or production Compose stack has been deployed; protect all existing services, databases, volumes, networks, domains, and proxy configuration.

# PostAI deployment notes

**State:** PostAI is deployed as a separate Dokploy Compose project at `https://postai.collabrains.nl`. The initial deployment uses the `production-readiness` branch; the homepage, verified HTTPS, database-backed health endpoint, migration gate, and DB-volume persistence have been checked. Provider integrations remain in demo mode until the owner configures provider credentials.

## Target shape

- Deploy as a separate Dokploy Compose project named `postai`.
- Use a PostAI-specific Postgres database and named volume on a private internal network. Do not connect PostAI to CollaBrains, Dokploy, Authentik, Zammad, or WordPress databases/volumes.
- Web container is the only service attached to the external `dokploy-network`; Postgres is not publicly exposed.
- Existing Traefik-compatible labels use entrypoints `web` and `websecure`, TLS resolver `letsencrypt`, and service port 3000. The owner approved `postai.collabrains.nl`; it now resolves to the target and presents a valid Let's Encrypt certificate.
- Packaging: `Dockerfile` uses Node `24.23.0-alpine` multi-stage build and Next standalone output; `compose.yaml` defines Postgres `17.12-alpine`, a private DB network, persistent named volume, a one-shot migration service that must complete before web starts, DB-backed health checks, restart/log policies, and Traefik labels. The production Compose project is deployed through Dokploy. Separate validation resources from the earlier test run were removed. Before future releases, verify upstream manifests and pin approved image digests for immutable reproducibility.
- Configure `POSTAI_DOMAIN`, `NEXT_PUBLIC_APP_URL`, `DATABASE_URL=postgresql://postai:<URL-encoded-password>@db:5432/postai`, and the matching `POSTGRES_PASSWORD` in Dokploy. The public hostname remains subject to owner approval.
- Inject all secrets through Dokploy's protected project environment/secret settings. Never commit a production `.env`, secret, production dump, registry token, or provider key.
- Required runtime settings include `DATABASE_URL`, `NEXT_PUBLIC_APP_URL`, a strong `ADMIN_PASSWORD`, and stable 32-byte hex `POSTAI_SETTINGS_ENCRYPTION_KEY`. Configure provider keys for OpenAI, Stripe, and SMTP through approved protected controls. Back up the encryption key securely outside Git; encrypted DB settings cannot be read without it.
- Baseline SQL is `drizzle/0000_large_jean_grey.sql`. The Dokploy `migrate` service completed successfully against the new PostAI-only PostgreSQL database before the web service started. Future schema changes should follow a reviewed backup and migration procedure; never use an unreviewed schema-push against production.

## Release / rollback procedure (to finalize)

1. Publish an approved, tagged release from the owner-authorized repository; build an immutable container image and push to the authorized registry. Development commits must not automatically replace production.
2. Before deployment, verify current PostAI Compose project, healthy DB/app, backup timer, and available disk/memory. Make and integrity-check a private PostAI database dump and source/release backup.
3. The Compose dependency graph starts only PostAI's database first, runs the one-shot `migrate` service, and starts web only after migration succeeds. Verify that ordering on each release. Never use an unreviewed schema-push against production.
4. Deploy only the `postai` project through Dokploy; preserve volumes, secrets, existing networks, and all other projects.
5. Verify container health, `/api/health`, HTTPS/TLS for the approved host, admin login, PDF generation, no demo-provider result for real accounts, and controlled real-provider test flows with authorized accounts.
6. If health or smoke checks fail, redeploy the prior immutable image tag and verify service health. Do not automatically restore the database unless a separately reviewed data recovery is required.

## Current state

- Dokploy project `PostAI` is deployed as an independent Compose service and database. The app was built from branch `production-readiness` at commit `1f549c2`; later changes to this file are documentation-only.
- `https://postai.collabrains.nl/` returns HTTP 200 with TLS verification successful. `/api/health` returns `{"ok":true}` and performs a database `SELECT 1`.
- The app container and PostgreSQL container are healthy; the migration service exited successfully. A temporary persistence marker survived recreation of only the PostAI DB container and was then removed.
- OpenAI, Stripe, and SMTP credentials are not configured, so provider actions remain in demo mode. The required app/database secrets are stored in Dokploy; a restricted-permission backup file exists on the host outside Git.
- Existing CollaBrains, Zammad, Authentik, WordPress, and Dokploy databases/volumes were not used by PostAI. Protect all existing services, databases, volumes, networks, domains, and proxy configuration.

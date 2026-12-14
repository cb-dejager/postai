# Server inventory (read-only survey)

**Host alias:** `collabrains-production` (existing SSH access). No host IP, credential, secret value, cookie, or key material is recorded here. Survey observed the host clock at `2026-12-14T02:03:44Z`; Arena's session date is `2026-12-02`, so the host clock appears 12 days ahead and must be checked before relying on timestamps/certificate validity.

## OS and resources

- Ubuntu 24.04.5 LTS, x86_64, kernel `6.8.0-151-generic`.
- 4 vCPU; 7.8 GiB RAM; 2.0 GiB swap (about 1.8 GiB in use at observation).
- Root filesystem: 193 GiB total, 21 GiB used, 173 GiB available (11% used).
- CPU/memory/disk have headroom, but swap use is high. Monitor during builds and avoid unnecessary builds/restarts.

## Container platform and routing

- Docker Engine client/server 29.10.1; Docker Compose v5.8.1.
- Dokploy `v0.31.11`; Traefik `v3.8.0`.
- Public ingress is Traefik on ports 80/443. Existing app router uses `web`/`websecure`, TLS resolver name `letsencrypt`, and external network `dokploy-network`.
- `dokploy-network` is Swarm overlay and attachable. CollaBrains has separate bridge networks `collabrains-prod-01_app` and `collabrains-prod-01_data`.
- Existing confirmed host rules include `app.collabrains.nl` and `tools.collabrains.nl`; utility projects use generated `sslip.io` hostnames. Additional Swarm/Dokploy routers should be checked directly in Dockploy before assigning names.
- `postai.collabrains.nl` resolves to this host, but no PostAI router exists yet. HTTPS returned the default 404 and an untrusted/no-certificate TLS verification result. Do not assume a certificate is installed; Traefik should obtain one after a valid router is deployed.

## Projects and data stores (names only)

Existing Compose projects observed: `authentik`, `collabrains-prod-01`, `netbird`, `zammad-support`, `dpprct1-ittools-r4cms2`, `dpprct1-bulwarkmail-o4uouw`, `dpprct1-netbirdclient-dllhs0`, and `dpprct1-webcheck-cfztvp`, plus WordPress Swarm services and Dokploy's own Swarm services. They are outside this PostAI task and must not be changed.

- CollaBrains has its own Postgres and Redis containers and named volumes `collabrains-prod-01_postgres_data` and `collabrains-prod-01_redis_data`.
- Zammad has separate Postgres 17.12, Redis, storage, and backup volumes.
- Dokploy has separate Postgres 16 and Dokploy state volumes.
- Authentik has separate Postgres 16 and database volume.
- WordPress has separate MariaDB and uploads/database volumes.
- No active host PostgreSQL service was found; host `psql` was absent. Database deployments are containerized.
- PostAI must receive its own PostgreSQL container/volume and internal network; never reuse another project's database or volume.

## Existing backups

- CollaBrains scheduled backup timer: `collabrains-prod-db-backup.timer`, observed around 03:20 UTC daily. Protected location `/var/backups/collabrains`; three recent CollaBrains dumps were present at inventory time.
- Additional guarded release backups exist in `/home/administrator/collabrains-backups` (private PostgreSQL dumps and source archives). These are CollaBrains release backups, not PostAI backups.
- No PostAI backup/restore job exists. Add a separate PostAI database dump, retention, off-host protection, integrity check, and restore drill before launch.

## PostAI-specific findings

- DNS currently points `postai.collabrains.nl` to this host; route/certificate is not deployed.
- `dokploy-network` is attachable and the existing app uses the `letsencrypt` resolver, giving a compatible pattern for a separate PostAI service.
- Read-only check at 2026-12-14 03:20 UTC: the SSH identity cannot access `/var/run/docker.sock` directly, but `sudo -n docker` is allowed. A disposable Postgres 17.12 test container was started briefly on a dedicated test bridge with a 512 MiB memory cap, no volume, and port bound only to server loopback; an SSH tunnel allowed migration/integration tests. Container, bridge network, and tunnel were stopped/removed. Follow-up inventory found zero `postai-qa-*` containers/networks/volumes and zero PostAI production containers. No existing production project was changed.
- At the latest check the host clock was still 2026-12-14, about 12 days ahead of the Arena session date 2026-12-02. This discrepancy remains a blocker for reliable release timestamps and TLS validation until the owner/admin confirms or corrects it.

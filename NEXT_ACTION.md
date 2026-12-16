# Next actions

## one-cb Ollama private route (2026-12-16; pending)

1. Replace the old one-cb helper with the revised `scripts/postai-one-cb-ollama-netbird-bind.sh` from the current PR/merge. The first version failed safely because `bind-localhost.conf` loaded after its `90-` drop-in; Ollama is still active and loopback-only.
2. Run the revised helper's read-only plan. It should show `zz-postai-netbird.conf`; only if it verifies this file will load last and the effective OLLAMA_HOST becomes the private NetBird address should the explicit `--apply --confirm-netbird-policy` restart `ollama.service`. If it reports a conflict, stop and inspect drop-in ordering; do not hand-edit/retry blindly.
3. On CBHQ002, run `scripts/postai-one-cb-connectivity-check.sh`. Continue only if both host and PostAI web container pass the GET-only probe. Do not adjust Docker routing/firewall automatically if the container path fails.
4. Test the existing small text candidate `qwen3:1.7b` with synthetic Dutch/German document text, schema output, repeated requests and memory measurements. It is not approved until quality, compatibility with Ollama 0.32.13, and capacity pass.
5. Only after those checks, configure the existing PostAI Dokploy app's protected `OLLAMA_BASE_URL`/`OLLAMA_MODEL` values and use `/admin` to verify the selected provider. Keep local Compose Ollama profile off. Do not remove models or unrelated services to chase RAM; the live snapshot showed no model loaded and a small idle Ollama process.

## Latest Phase 3 blockers (2026-12-15)

1. Run the complete Playwright suite once a compatible Chromium executable and its Linux runtime libraries are available. Current E2E result is 17 passed, 2 skipped, and 18 stopped at browser launch; the responsive five-viewport review and browser-level PWA/offline checks are not complete.
2. The session is bound to `arena/c1de9872-postai`; do not switch branches. The requested `production-readiness` remote remains at the starting commit and cannot be updated from this session. Integrate the validated changes on the authorized branch in a later session that is actually bound to that branch.
3. Dokploy remains a hard verification/deployment blocker: project/service health, webhook/Auto Deploy state, current database/volume state, and live deployment status could not be checked. Do not deploy until an authorized Dokploy management connection is available and the PostAI-only target, backups, and persistence are verified.
4. `AUDIT_REPORT.md` was not present. Create or obtain the intended audit source if the remaining code-review items are expected to be tracked there.

## Other owner follow-up

1. **Validate deployment packaging:** `Dockerfile`, `.dockerignore`, and `compose.yaml` describe the Node 24 standalone web image, isolated PostAI PostgreSQL volume/internal network, DB-backed checks, logging/restart, Traefik HTTPS route, and opt-in migration job. Docker is unavailable locally; verify packaging and migration sequencing in a future isolated environment.
2. **Finalize owner-controlled configuration:** confirm the public domain and set the stable encryption key/admin password in Dokploy's protected settings; configure OpenAI, Stripe, and SMTP only through approved secure controls. Never store credentials in Git/docs/chat. Verify with authorized test accounts before claiming provider functionality.
3. Confirm private registry access and implement a separate PostAI backup schedule, retention, off-host protection, integrity check, and tested restore. Check the previously recorded server clock discrepancy and resource/swap before rollout.
4. Deploy **only PostAI** after source access, complete tests, owner config, backups, domain approval, and release artefacts are ready. Verify health, HTTPS/TLS, admin login, PDF/order flows, real provider flows, and rollback readiness. No production DB changes, destructive actions, or live charges without explicit authorization.
5. Review the four moderate, development-only npm audit advisories in Drizzle Kit's esbuild-kit dependency chain. Production dependency audit is clean; do not run `npm audit fix --force`, which proposes a breaking Drizzle Kit downgrade.
6. Record remaining legal/commercial obligations: privacy notice, terms, controller/processor agreements, retention/deletion, consumer/payment/shipping disclosures, and postal fulfillment. Do not describe existing legal copy as approved.

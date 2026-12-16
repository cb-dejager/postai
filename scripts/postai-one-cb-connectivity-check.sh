#!/usr/bin/env bash
# Read-only PostAI (CBHQ002) -> one-cb Ollama connectivity preflight.
# Automatically handles sudo/Docker permissions, discovers the PostAI web
# container, retries probes, and compares host vs container routing. It never
# changes Ollama, NetBird, firewall, Docker networks, Compose, or PostAI settings.
set -Eeuo pipefail

readonly EXPECTED_HOST="cbhq002"
readonly OLLAMA_BASE="http://100.65.187.183:11434"

usage() {
  cat <<'HELP'
Usage: bash scripts/postai-one-cb-connectivity-check.sh

Run on CBHQ002. The script uses sudo if needed, finds the unique running PostAI
web container, then makes read-only GET requests to Ollama /api/version and
/api/tags from CBHQ002 and from that container. It retries once and prints the
underlying network error and a diagnosis. It never sends inference requests or
loads a model, and never changes any host, Docker, VPN, firewall or app setting.

Share the output only. It contains API version and model names/sizes, not secrets.
HELP
}

if [[ "${1:-}" == "--help" || "${1:-}" == "-h" ]]; then
  usage
  exit 0
fi

fail() { printf 'STOP: %s\n' "$*" >&2; exit 2; }

host_short="$(hostname -s 2>/dev/null || hostname)"
if [[ "${host_short,,}" != "$EXPECTED_HOST" ]]; then
  fail "Run this on CBHQ002; detected '$host_short'. No network or service checks were made."
fi

if (( EUID != 0 )); then
  command -v sudo >/dev/null 2>&1 || fail "Docker access needs sudo, but sudo is unavailable."
  exec sudo -- bash "$0" "$@"
fi

command -v docker >/dev/null 2>&1 || fail "Docker CLI is not installed."
docker info >/dev/null 2>&1 || fail "Docker daemon is not accessible even through sudo. No changes made."
command -v python3 >/dev/null 2>&1 || fail "Python 3 is required for bounded, read-only host HTTP checks."

mapfile -t web_ids < <(docker ps -q --filter 'label=com.docker.compose.service=web')
postai_web_ids=()
for id in "${web_ids[@]}"; do
  details="$(docker inspect --format '{{.Name}}|{{index .Config.Labels "com.docker.compose.project"}}|{{index .Config.Labels "com.docker.compose.service"}}' "$id" 2>/dev/null || true)"
  IFS='|' read -r name project service <<< "$details"
  if [[ "${service:-}" == "web" && ( "${project,,}" == *postai* || "${name,,}" == *postai* ) ]]; then
    postai_web_ids+=("$id")
    postai_web_name="$name"
  fi
done

if (( ${#postai_web_ids[@]} != 1 )); then
  printf 'Detected PostAI web containers: %s\n' "${#postai_web_ids[@]}" >&2
  for id in "${postai_web_ids[@]}"; do docker inspect --format '{{.Name}}' "$id" >&2 || true; done
  fail "Expected exactly one running PostAI web container; no container was started or changed."
fi
readonly WEB_ID="${postai_web_ids[0]}"

printf 'host=%s\npostai_web_container=%s (%s)\nollama_target=%s\n' \
  "$host_short" "$WEB_ID" "$postai_web_name" "$OLLAMA_BASE"
printf '\n== Route lookup from CBHQ002 (read-only) ==\n'
if command -v ip >/dev/null 2>&1; then
  ip route get 100.65.187.183 2>&1 || true
else
  echo 'iproute2=not-installed; skipping route display'
fi

read -r -d '' NODE_PROBE <<'NODE' || true
const base = process.argv[1];
const timeout = 5000;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
  let lastError;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const get = async path => {
        const response = await fetch(`${base}/${path}`, {
          method: "GET",
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(timeout),
        });
        const body = await response.text();
        if (!response.ok) throw new Error(`${path}: HTTP ${response.status} ${body.slice(0, 160)}`);
        return JSON.parse(body);
      };
      const version = await get("api/version");
      const tags = await get("api/tags");
      const models = Array.isArray(tags.models)
        ? tags.models.map(({ name, size }) => ({ name, size }))
        : [];
      console.log(JSON.stringify({ ok: true, attempt, version: version.version ?? "unknown", models }));
      return;
    } catch (error) {
      lastError = error;
      if (attempt < 2) await sleep(1000);
    }
  }
  const cause = lastError?.cause;
  console.error(JSON.stringify({
    ok: false,
    error: lastError?.message ?? "request failed",
    causeCode: cause?.code ?? null,
    cause: cause?.message ?? null,
  }));
  process.exit(1);
})().catch(error => { console.error(error.message); process.exit(1); });
NODE

read -r -d '' PY_PROBE <<'PY' || true
import json
import sys
import time
import urllib.error
import urllib.request

base = sys.argv[1].rstrip("/")
timeout = 5

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

opener = urllib.request.build_opener(NoRedirect)

def get_json(path):
    request = urllib.request.Request(f"{base}/{path}", method="GET")
    with opener.open(request, timeout=timeout) as response:
        if response.status != 200:
            raise RuntimeError(f"{path}: HTTP {response.status}")
        return json.loads(response.read(1_000_000))

last_error = None
for attempt in range(1, 3):
    try:
        version = get_json("api/version")
        tags = get_json("api/tags")
        models = [
            {"name": model.get("name"), "size": model.get("size")}
            for model in tags.get("models", [])
        ]
        print(json.dumps({
            "ok": True,
            "attempt": attempt,
            "version": version.get("version", "unknown"),
            "models": models,
        }, ensure_ascii=False))
        sys.exit(0)
    except Exception as error:
        last_error = error
        if attempt < 2:
            time.sleep(1)

print(json.dumps({
    "ok": False,
    "error": str(last_error) if last_error else "request failed",
    "causeCode": getattr(last_error, "code", None),
}, ensure_ascii=False), file=sys.stderr)
sys.exit(1)
PY

probe_host() {
  printf '\n== Ollama API from CBHQ002 host (GET only) ==\n'
  python3 -c "$PY_PROBE" "$OLLAMA_BASE"
}

probe_web() {
  printf '\n== Ollama API from PostAI web container (GET only) ==\n'
  docker exec "$WEB_ID" node -e "$NODE_PROBE" "$OLLAMA_BASE"
}

host_ok=0
web_ok=0
probe_host && host_ok=1 || true
probe_web && web_ok=1 || true

printf '\n== Result ==\n'
if (( host_ok && web_ok )); then
  echo 'RESULT=REACHABLE_FROM_HOST_AND_POSTAI_WEB'
  echo 'Only API version/model inventory was read; no model inference was run.'
elif (( host_ok && !web_ok )); then
  echo 'RESULT=DOCKER_TO_NETBIRD_ROUTE_BLOCKED_OR_ISOLATED'
  echo 'The CBHQ002 host can reach Ollama but PostAI web cannot. This script will not change Docker routing or firewall rules.'
elif (( !host_ok && !web_ok )); then
  echo 'RESULT=OLLAMA_NOT_REACHABLE_FROM_CBHQ002'
  echo 'Check the one-cb listener and approved NetBird policy manually. This script will not alter one-cb, NetBird, or firewall settings.'
else
  echo 'RESULT=WEB_REACHABLE_HOST_PROBE_FAILED'
  echo 'The container reached Ollama while the host probe did not; review the route lookup and probe errors.'
fi

echo 'No configuration, service, network, firewall, or model state was changed.'

#!/usr/bin/env bash
# Read-only capacity and Ollama inventory for a proposed private PostAI->one-cb route.
# This script never changes NetBird, firewall, Docker, Ollama, or other services.
set -Eeuo pipefail

readonly EXPECTED_HOST="one-cb"
readonly OLLAMA_PORT="11434"

if [[ "${1:-}" == "--help" ]]; then
  cat <<'HELP'
Usage: bash scripts/postai-one-cb-ollama-preflight.sh

Run on the host whose short hostname is exactly one-cb. This is a read-only
inventory for evaluating a possible private PostAI-to-Ollama route. It reports
CPU/RAM/swap/disk/GPU, NetBird daemon/interface summary, TCP/11434 listen
addresses, Ollama-named container metadata only, and (if reachable on loopback
or this host's NetBird IPv4) Ollama version and installed model names/sizes.

It does not inspect container environment variables, other containers' details,
volumes, databases, peer lists, central NetBird policy, or customer data. It
never starts/stops/restarts containers, pulls images/models, or changes config.
Share only the reported summary; never share credentials or private keys.
HELP
  exit 0
fi

host_short="$(hostname -s 2>/dev/null || hostname)"
printf 'host=%s\n' "$host_short"
if [[ "${host_short,,}" != "$EXPECTED_HOST" ]]; then
  echo "STOP: expected host '$EXPECTED_HOST'; no services were queried." >&2
  exit 2
fi

printf '\n%s\n' '== Host capacity (read-only) =='
printf 'cpu_threads='; getconf _NPROCESSORS_ONLN 2>/dev/null || echo unknown
if command -v free >/dev/null 2>&1; then
  free -h | awk 'NR==1 || NR==2 || NR==3 {print}'
else
  awk '/^(MemTotal|MemAvailable|SwapTotal|SwapFree):/ {print}' /proc/meminfo
fi
printf 'root_disk='; df -hP / | awk 'NR==2 {print "size=" $2, "used=" $3, "available=" $4, "use=" $5}'
if command -v nvidia-smi >/dev/null 2>&1; then
  printf 'gpu='; nvidia-smi --query-gpu=name,memory.total,memory.free --format=csv,noheader 2>/dev/null || echo query-failed
else
  echo 'gpu=not-detected (no GPU assumed)'
fi

printf '\n%s\n' '== NetBird summary (no peer list or policy changes) =='
netbird_ip=""
if command -v netbird >/dev/null 2>&1; then
  status="$(netbird status 2>&1 || true)"
  if [[ -n "$status" ]]; then
    printf '%s\n' "$status" | awk 'BEGIN{IGNORECASE=1} /daemon status:|management:|signal:|relays:|netbird ip:|peers count:/ {print}'
  else
    echo 'netbird_status=unavailable'
  fi
else
  echo 'netbird_cli=not-found'
fi
if ip link show wt0 >/dev/null 2>&1; then
  netbird_ip="$(ip -4 -o addr show dev wt0 2>/dev/null | awk 'NR==1 {sub(/\/.*/, "", $4); print $4}')"
  printf 'netbird_interface_ipv4=%s\n' "${netbird_ip:-none}"
  printf 'netbird_interface_routes='; ip -4 route show dev wt0 2>/dev/null | wc -l
else
  echo 'netbird_interface=wt0-not-present'
fi
echo 'netbird_policy_check=must be reviewed separately in the NetBird management UI; no policy is changed by this script.'

printf '\n%s\n' '== Listener and matching Ollama container metadata only =='
if command -v ss >/dev/null 2>&1; then
  listeners="$(ss -H -ltn "sport = :${OLLAMA_PORT}" 2>/dev/null | awk '{print $4}' || true)"
  if [[ -n "$listeners" ]]; then
    printf 'tcp_11434_listeners=%s\n' "$(printf '%s\n' "$listeners" | paste -sd, -)"
  else
    echo 'tcp_11434_listeners=none'
  fi
else
  echo 'tcp_11434_listeners=ss-unavailable'
fi

if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  matches="$(docker ps -a --format '{{.Names}}|{{.Image}}|{{.Status}}|{{.Ports}}' 2>/dev/null | awk -F'|' 'tolower($1 " " $2 " " $4) ~ /ollama|11434/ {print}')"
  if [[ -n "$matches" ]]; then
    printf '%s\n' "$matches" | sed 's/^/matching_container=/'
  else
    echo 'ollama_container=none-matched-by-name-image-or-port'
  fi
  docker_root="$(docker info --format '{{.DockerRootDir}}' 2>/dev/null || true)"
  if [[ -n "$docker_root" ]]; then
    printf 'docker_root_disk='; df -hP "$docker_root" | awk 'NR==2 {print "size=" $2, "used=" $3, "available=" $4, "use=" $5}'
  fi
else
  echo 'docker=unavailable-or-not-authorized-read-only'
fi

print_version() {
  local payload="$1"
  if command -v python3 >/dev/null 2>&1; then
    printf '%s' "$payload" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("version", "unknown"))' 2>/dev/null | sed 's/^/ollama_version=/' || echo 'ollama_version=unparseable'
  elif command -v jq >/dev/null 2>&1; then
    printf '%s' "$payload" | jq -r '.version // "unknown"' 2>/dev/null | sed 's/^/ollama_version=/' || echo 'ollama_version=unparseable'
  else
    echo 'ollama_version=json-parser-unavailable'
  fi
}

probe_ollama() {
  local label="$1" base="$2" version_json tags_json
  [[ -n "$base" ]] || return 1
  version_json="$(curl --silent --show-error --connect-timeout 2 --max-time 5 "${base}/api/version" 2>/dev/null)" || return 1
  tags_json="$(curl --silent --show-error --connect-timeout 2 --max-time 5 "${base}/api/tags" 2>/dev/null)" || return 1
  printf 'ollama_endpoint_probe=%s\n' "$label"
  print_version "$version_json"
  if command -v python3 >/dev/null 2>&1; then
    printf '%s' "$tags_json" | python3 -c 'import json,sys; d=json.load(sys.stdin); print("ollama_models=" + json.dumps([{"name":m.get("name"),"size":m.get("size")} for m in d.get("models", [])], ensure_ascii=False))' 2>/dev/null || echo 'ollama_models=unparseable'
  elif command -v jq >/dev/null 2>&1; then
    printf '%s' "$tags_json" | jq -c '[.models[]? | {name, size}]' 2>/dev/null | sed 's/^/ollama_models=/' || echo 'ollama_models=unparseable'
  else
    echo 'ollama_models=json-parser-unavailable'
  fi
  return 0
}

printf '\n%s\n' '== Local Ollama API (GET only; no inference) =='
probe_ollama loopback 'http://127.0.0.1:11434' || {
  if [[ -n "$netbird_ip" ]]; then
    probe_ollama netbird-interface "http://${netbird_ip}:${OLLAMA_PORT}" || echo 'ollama_api=unreachable-on-loopback-and-own-NetBird-interface'
  else
    echo 'ollama_api=unreachable-on-loopback; no NetBird IPv4 to probe'
  fi
}

printf '\n%s\n' 'RESULT=read-only inventory complete; no config/service/network/model changes and no inference request performed.\n'

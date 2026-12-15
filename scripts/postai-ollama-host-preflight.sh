#!/usr/bin/env bash
# Read-only PostAI/cbhq002 preflight. This script never installs, pulls, starts,
# stops, changes, or removes anything. It never reads container env or app data.
set -Eeuo pipefail

readonly EXPECTED_HOST="cbhq002"
readonly DOMAIN="postai.collabrains.nl"
readonly DOKPLOY_NETWORK="dokploy-network"

if [[ "${1:-}" == "--help" ]]; then
  cat <<'HELP'
Usage: bash scripts/postai-ollama-host-preflight.sh

Run on cbhq002 using the already-approved host access method. It is read-only.
It reports host identity/time, CPU/RAM/swap/disk/GPU, Docker/Compose, only
PostAI-labelled containers/volumes/networks, the existing Dokploy ingress
network, NetBird status/IP summary, the PostAI hostname's DNS/HTTPS health, and
whether host TCP/11434 is already listening. It does not expose env values,
credentials, database contents, NetBird keys, or inspect one-cb.

If the machine is not exactly cbhq002, it stops before querying Docker.
HELP
  exit 0
fi

host_short="$(hostname -s 2>/dev/null || hostname)"
printf 'host=%s\n' "$host_short"
# Linux may capitalize the configured short hostname; compare ASCII case-insensitively.
if [[ "${host_short,,}" != "$EXPECTED_HOST" ]]; then
  echo "STOP: expected host '$EXPECTED_HOST'; no host services were queried." >&2
  exit 2
fi

if command -v timedatectl >/dev/null 2>&1; then
  printf 'clock='; date -u '+%Y-%m-%dT%H:%M:%SZ'
  timedatectl show --property=NTPSynchronized --property=Timezone --value 2>/dev/null | sed -n '1,2p' || true
else
  printf 'clock='; date -u '+%Y-%m-%dT%H:%M:%SZ'
  echo 'ntp_status=timedatectl-unavailable'
fi

printf '\n%s\n' '== Host resources (read-only) =='
printf 'cpu_threads='; getconf _NPROCESSORS_ONLN 2>/dev/null || echo unknown
if command -v free >/dev/null 2>&1; then free -h | awk 'NR==1 || NR==2 || NR==3 {print}'
else awk '/^(MemTotal|MemAvailable|SwapTotal|SwapFree):/ {print}' /proc/meminfo; fi
if command -v uptime >/dev/null 2>&1; then uptime
fi

if command -v nvidia-smi >/dev/null 2>&1; then
  echo 'gpu='; nvidia-smi --query-gpu=name,memory.total,memory.free --format=csv,noheader 2>/dev/null || echo 'nvidia-smi-query-failed'
else
  echo 'gpu=nvidia-smi-not-available (no GPU assumed)'
fi

if ! command -v docker >/dev/null 2>&1; then
  echo 'STOP: Docker CLI not found.' >&2
  exit 3
fi
DOCKER=(docker)
if ! docker info >/dev/null 2>&1; then
  if command -v sudo >/dev/null 2>&1 && sudo -n docker info >/dev/null 2>&1; then
    DOCKER=(sudo -n docker)
  else
    echo 'STOP: cannot query Docker without changing permissions. Use the already-approved host access method.' >&2
    exit 4
  fi
fi

printf '\n%s\n' '== Docker / Compose =='
"${DOCKER[@]}" version --format 'docker_client={{.Client.Version}} docker_server={{.Server.Version}}' 2>/dev/null || "${DOCKER[@]}" version | sed -n '1,12p'
"${DOCKER[@]}" compose version 2>/dev/null || echo 'docker_compose_plugin=unavailable'
docker_root="$("${DOCKER[@]}" info --format '{{.DockerRootDir}}' 2>/dev/null || true)"
if [[ -n "$docker_root" ]]; then
  printf 'docker_root_disk='; df -hP "$docker_root" | awk 'NR==2 {print "size=" $2, "used=" $3, "available=" $4, "use=" $5}'
else
  echo 'docker_root_disk=unavailable'
fi
printf '\n%s\n' '== Existing PostAI Compose resources only (names/metadata, never env values) =='
postai_ids="$("${DOCKER[@]}" ps -aq --filter name=postai 2>/dev/null || true)"
postai_count=0
postai_web_id=
postai_web_count=0
postai_ollama_id=
postai_ollama_count=0
while IFS= read -r cid; do
  [[ -n "$cid" ]] || continue
  details="$("${DOCKER[@]}" inspect --format '{{.Name}}|{{index .Config.Labels "com.docker.compose.project"}}|{{index .Config.Labels "com.docker.compose.service"}}|{{.Config.Image}}|{{.State.Status}}|{{if .State.Health}}{{.State.Health.Status}}{{else}}no-healthcheck{{end}}|{{range $n,$v := .NetworkSettings.Networks}}{{$n}},{{end}}|{{range .Mounts}}{{if .Name}}{{.Name}}{{else}}{{.Type}}{{end}}:{{.Destination}},{{end}}|{{range $p,$v := .NetworkSettings.Ports}}{{$p}}={{range $v}}{{.HostIp}}:{{.HostPort}} {{end}}{{end}}' "$cid" 2>/dev/null || true)"
  IFS='|' read -r name project service image state health networks mounts published <<< "$details"
  if [[ "${project,,}" == *postai* || "${name,,}" == *postai* ]]; then
    postai_count=$((postai_count+1))
    printf 'container=%s project=%s service=%s image=%s state=%s health=%s networks=%s mounts=%s published=%s\n' \
      "$name" "${project:-none}" "${service:-none}" "${image:-unknown}" "${state:-unknown}" "${health:-unknown}" "${networks:-none}" "${mounts:-none}" "${published:-none}"
    if [[ "${service:-}" == "web" && "$state" == "running" ]]; then postai_web_id="$cid"; postai_web_count=$((postai_web_count+1)); fi
    if [[ "${service:-}" == "ollama" && "$state" == "running" ]]; then postai_ollama_id="$cid"; postai_ollama_count=$((postai_ollama_count+1)); fi
    if [[ ("${service:-}" == "web" || "${service:-}" == "db") && "$state" == "running" ]]; then
      "${DOCKER[@]}" stats --no-stream --format "postai_${service}_live_usage cpu={{.CPUPerc}} memory={{.MemUsage}}" "$cid" 2>/dev/null || true
    fi
    if [[ "${service:-}" == "ollama" && "$state" == "running" ]]; then
      if "${DOCKER[@]}" exec "$cid" ollama --version >/dev/null 2>&1; then
        printf 'postai_ollama_version='; "${DOCKER[@]}" exec "$cid" ollama --version 2>/dev/null | tr '\n' ' '; echo
        echo 'postai_ollama_models (names/sizes only):'
        "${DOCKER[@]}" exec "$cid" ollama list 2>/dev/null | sed -n '1,20p' || true
        "${DOCKER[@]}" stats --no-stream --format 'postai_ollama_live_usage cpu={{.CPUPerc}} memory={{.MemUsage}}' "$cid" 2>/dev/null || true
      fi
    fi
  fi
done <<< "$postai_ids"
if (( postai_count == 0 )); then echo 'postai_compose_containers=none-found'; fi
if (( postai_web_count == 1 && postai_ollama_count == 1 )); then
  echo 'postai_backend_to_ollama_api=model names/sizes only'
  "${DOCKER[@]}" exec "$postai_web_id" node -e 'fetch("http://ollama:11434/api/tags", {signal: AbortSignal.timeout(5000)}).then(async r => {if (!r.ok) throw Error(`HTTP ${r.status}`); const j=await r.json(); console.log(JSON.stringify((j.models || []).map(m => ({name:m.name, size:m.size}))))}).catch(e => {console.error(e.name + ": " + e.message); process.exit(1)})' 2>&1 || echo 'postai_backend_to_ollama_api=FAILED'
elif (( postai_web_count > 0 || postai_ollama_count > 0 )); then
  echo 'postai_backend_to_ollama_api=skipped; not exactly one web and one Ollama container'
fi

printf '\n%s\n' 'PostAI-labelled named volumes (names/labels only; no mountpoint paths):'
volume_count=0
while IFS= read -r vid; do
  [[ -n "$vid" ]] || continue
  vinfo="$("${DOCKER[@]}" volume inspect --format '{{.Name}}|{{index .Labels "com.docker.compose.project"}}|{{index .Labels "com.docker.compose.volume"}}|{{.Driver}}' "$vid" 2>/dev/null || true)"
  IFS='|' read -r vname vproject vlogical vdriver <<< "$vinfo"
  if [[ "${vproject,,}" == *postai* || "${vname,,}" == *postai* ]]; then
    volume_count=$((volume_count+1))
    printf 'volume=%s project=%s logical_name=%s driver=%s\n' "$vname" "${vproject:-none}" "${vlogical:-none}" "${vdriver:-unknown}"
  fi
done < <("${DOCKER[@]}" volume ls -q --filter name=postai 2>/dev/null || true)
if (( volume_count == 0 )); then echo 'postai_compose_volumes=none-found'; fi

printf '\n%s\n' 'PostAI-labelled Compose networks (metadata only):'
network_count=0
while IFS= read -r nid; do
  [[ -n "$nid" ]] || continue
  ninfo="$("${DOCKER[@]}" network inspect --format '{{.Name}}|{{index .Labels "com.docker.compose.project"}}|{{index .Labels "com.docker.compose.network"}}|{{.Driver}}|{{.Scope}}|{{.Attachable}}' "$nid" 2>/dev/null || true)"
  IFS='|' read -r nname nproject nlogical ndriver nscope nattach <<< "$ninfo"
  if [[ "${nproject,,}" == *postai* || "${nname,,}" == *postai* ]]; then
    network_count=$((network_count+1))
    printf 'network=%s project=%s logical_name=%s driver=%s scope=%s attachable=%s\n' "$nname" "${nproject:-none}" "${nlogical:-none}" "${ndriver:-unknown}" "${nscope:-unknown}" "${nattach:-unknown}"
  fi
done < <("${DOCKER[@]}" network ls -q --filter name=postai 2>/dev/null || true)
if (( network_count == 0 )); then echo 'postai_compose_networks=none-found'; fi

printf '\n%s\n' '== Required ingress network (inspect only) =='
if "${DOCKER[@]}" network inspect "$DOKPLOY_NETWORK" >/dev/null 2>&1; then
  "${DOCKER[@]}" network inspect --format 'network={{.Name}} driver={{.Driver}} scope={{.Scope}} attachable={{.Attachable}}' "$DOKPLOY_NETWORK"
else echo "network=$DOKPLOY_NETWORK not-found"; fi

printf '\n%s\n' '== NetBird client (summary only) =='
if command -v netbird >/dev/null 2>&1; then
  nb_status="$(netbird status 2>&1 || true)"
  if [[ -n "$nb_status" ]]; then
    printf '%s\n' "$nb_status" | awk 'BEGIN{IGNORECASE=1} /daemon status:|management:|signal:|relays:|netbird ip:|peers count:|routes:/ {print}'
  else echo 'netbird_status=command-returned-no-summary'; fi
  if ip link show wt0 >/dev/null 2>&1; then
    printf 'netbird_interface_ipv4='; ip -4 -o addr show dev wt0 | awk '{print $4}' | paste -sd, -
    printf 'netbird_interface_routes='; ip -4 route show dev wt0 2>/dev/null | wc -l
  else echo 'netbird_interface=wt0-not-present'; fi
else echo 'netbird_cli=not-found'; fi
echo 'netbird_policy_check=must be confirmed in the self-hosted NetBird management UI; this host-only script cannot attest central policy.'

printf '\n%s\n' '== Requested hostname / TLS / health (read-only GET) =='
if command -v getent >/dev/null 2>&1; then
  dns_answers="$(getent ahostsv4 "$DOMAIN" 2>/dev/null | awk '!seen[$1]++ {print $1}' | paste -sd, - || true)"
  printf 'dns_answers=%s\n' "${dns_answers:-none}"
fi
if command -v curl >/dev/null 2>&1; then
  curl --silent --show-error --connect-timeout 5 --max-time 12 --output /dev/null \
    --write-out 'https_status=%{http_code} remote_ip=%{remote_ip} tls_verify_result=%{ssl_verify_result}\n' \
    "https://${DOMAIN}/api/health" 2>&1 || echo 'https_check=failed'
else echo 'https_check=curl-not-found'; fi

printf '\n%s\n' '== Host listener on TCP 11434 (no process args shown) =='
if command -v ss >/dev/null 2>&1; then
  listeners="$(ss -H -ltn 'sport = :11434' 2>/dev/null | awk '{print $4}' || true)"
  if [[ -n "$listeners" ]]; then printf 'tcp_11434_listeners=%s\n' "$(printf '%s' "$listeners" | paste -sd, -)"; else echo 'tcp_11434_listeners=none'; fi
else echo 'tcp_11434_listeners=ss-unavailable'; fi

printf '\n%s\n' 'RESULT=read-only host preflight complete; no image/model pulls, container actions, config changes, secrets, or one-cb access.'

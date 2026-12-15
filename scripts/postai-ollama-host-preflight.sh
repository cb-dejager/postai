#!/usr/bin/env bash
# Read-only, PostAI-scoped host preflight for the proposed CPU-only Ollama service.
# It does not install packages, pull models, change Compose, restart containers,
# inspect container environment variables, or modify volumes/data.
set -Eeuo pipefail

readonly EXPECTED_CONTAINERS=(
  postai-mxjgsq-web-1
  postai-mxjgsq-db-1
  postai-mxjgsq-migrate-1
  postai-mxjgsq-ollama-1
)
readonly DB_DATA_PATH='/var/lib/postgresql/data'

if [[ "${1:-}" == '--help' ]]; then
  cat <<'HELP'
Usage: bash scripts/postai-ollama-host-preflight.sh

Run on the existing Dokploy host, as an account that can read Docker metadata.
This is read-only and restricted to the named PostAI containers. It never prints
container environment values, credentials, database contents, or host filesystem paths.
No containers, images, volumes, services, or files are changed.
HELP
  exit 0
fi

if ! command -v docker >/dev/null 2>&1; then
  echo 'BLOCKED: Docker CLI is not installed or not on PATH.' >&2
  exit 2
fi
if ! docker info >/dev/null 2>&1; then
  echo 'BLOCKED: this account cannot query the Docker daemon. Do not change socket permissions; run through the already-approved host access method.' >&2
  exit 3
fi

read_mem_kib() {
  awk -v key="$1" '$1 == key ":" { print $2; exit }' /proc/meminfo
}

mem_total_kib="$(read_mem_kib MemTotal)"
mem_available_kib="$(read_mem_kib MemAvailable)"
swap_total_kib="$(read_mem_kib SwapTotal)"
swap_free_kib="$(read_mem_kib SwapFree)"
cpu_count="$(getconf _NPROCESSORS_ONLN 2>/dev/null || printf 'unknown')"
docker_root="$(docker info --format '{{.DockerRootDir}}' 2>/dev/null || true)"

printf '%s\n' 'PostAI CPU-only Ollama preflight (read-only)'
printf 'host_cpu_threads=%s\n' "$cpu_count"
printf 'host_mem_total_gib=%.2f\n' "$(awk -v n="$mem_total_kib" 'BEGIN {print n/1048576}')"
printf 'host_mem_available_gib=%.2f\n' "$(awk -v n="$mem_available_kib" 'BEGIN {print n/1048576}')"
printf 'host_swap_total_gib=%.2f\n' "$(awk -v n="$swap_total_kib" 'BEGIN {print n/1048576}')"
printf 'host_swap_free_gib=%.2f\n' "$(awk -v n="$swap_free_kib" 'BEGIN {print n/1048576}')"
if [[ -n "$docker_root" ]]; then
  printf 'docker_root_filesystem='; df -hP "$docker_root" | awk 'NR==2 {print "size=" $2, "used=" $3, "available=" $4, "use=" $5}'
else
  echo 'docker_root_filesystem=unavailable'
fi

printf '\n%s\n' 'PostAI containers (only exact expected names; environment values are never read):'
found_db=''
found_any=0
for name in "${EXPECTED_CONTAINERS[@]}"; do
  cid="$(docker ps -aq --filter "name=^/${name}$" | head -n 1)"
  if [[ -z "$cid" ]]; then
    printf '%s=not-found\n' "$name"
    continue
  fi
  found_any=1
  info="$(docker inspect --format '{{.Name}} state={{.State.Status}} health={{if .State.Health}}{{.State.Health.Status}}{{else}}n/a{{end}} project={{index .Config.Labels "com.docker.compose.project"}} service={{index .Config.Labels "com.docker.compose.service"}} memory_limit_bytes={{.HostConfig.Memory}} cpu_quota={{.HostConfig.NanoCpus}} mounts={{range .Mounts}}{{if .Name}}{{.Name}}{{else}}{{.Type}}{{end}}->{{.Destination}};{{end}}' "$cid")"
  printf '%s\n' "$info"
  if [[ "$name" == 'postai-mxjgsq-db-1' ]]; then
    found_db="$cid"
    docker stats --no-stream --format 'db_cpu={{.CPUPerc}} db_memory={{.MemUsage}}' "$cid" 2>/dev/null || true
  elif [[ "$name" == 'postai-mxjgsq-web-1' ]]; then
    docker stats --no-stream --format 'web_cpu={{.CPUPerc}} web_memory={{.MemUsage}}' "$cid" 2>/dev/null || true
  elif [[ "$name" == 'postai-mxjgsq-ollama-1' ]]; then
    docker stats --no-stream --format 'ollama_cpu={{.CPUPerc}} ollama_memory={{.MemUsage}}' "$cid" 2>/dev/null || true
    if docker exec "$cid" ollama --version >/dev/null 2>&1; then
      printf 'ollama_version='; docker exec "$cid" ollama --version 2>/dev/null | tr '\n' ' '; echo
      echo 'ollama_models (names/sizes only):'
      docker exec "$cid" ollama list 2>/dev/null | sed -n '1,12p' || true
    fi
  fi
done

if [[ -n "$found_db" ]]; then
  db_volume="$(docker inspect --format "{{range .Mounts}}{{if eq .Destination \"$DB_DATA_PATH\"}}{{.Name}}{{end}}{{end}}" "$found_db")"
  if [[ -n "$db_volume" ]]; then
    printf '\npostgres_data_volume_name=%s\n' "$db_volume"
    docker volume inspect --format 'postgres_volume_driver={{.Driver}} postgres_volume_scope={{.Scope}}' "$db_volume" 2>/dev/null || true
  else
    printf '\npostgres_data_volume_name=NOT_A_NAMED_VOLUME_AT_%s\n' "$DB_DATA_PATH"
  fi
fi

if [[ "$found_any" -eq 0 ]]; then
  echo 'WARNING: none of the exact expected PostAI container names were found; no alternate projects were searched.'
fi

if (( mem_available_kib < 4 * 1024 * 1024 )); then
  echo 'CAPACITY_RECOMMENDATION=STOP: less than 4 GiB currently available; do not start Ollama on this host without a reviewed resource plan.'
elif (( swap_total_kib > 0 && swap_free_kib < swap_total_kib / 2 )); then
  echo 'CAPACITY_RECOMMENDATION=CAUTION: more than half of swap is in use; verify sustained memory headroom before enabling CPU inference.'
else
  echo 'CAPACITY_RECOMMENDATION=PRELIMINARY_ONLY: this snapshot is not a load test; permit only one loaded model and one inference request at a time.'
fi

echo 'RESULT=read-only preflight complete; no secrets, container environment values, database contents, or other projects were accessed.'

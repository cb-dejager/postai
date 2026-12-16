#!/usr/bin/env bash
# Safe one-command PostAI/Ollama/Stirling diagnostic for CBHQ002.
# Runs existing read-only preflights and the synthetic OCR smoke test. It never
# pulls/selects a model, sends inference, edits configuration, or changes services.
set -Eeuo pipefail

readonly EXPECTED_HOST="cbhq002"
readonly SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"

usage() {
  cat <<'HELP'
Usage: bash scripts/postai-cbhq002-self-check.sh

Run on CBHQ002 after the PostAI deployment is healthy. This orchestrates:
  1. PostAI host/stack resource and health preflight (read-only)
  2. PostAI-to-one-cb Ollama connectivity/model inventory over the configured
     private NetBird address (GET-only; no inference)
  3. Synthetic Dutch/German image-to-PDF and Stirling OCR smoke test

It does not use a public Ollama endpoint, inspect secrets, install/copy OCR data,
select or pull models, change Dokploy/Compose/NetBird/firewall settings, or
restart containers. Run scripts/postai-one-cb-ollama-preflight.sh separately on
one-cb to inspect its current capacity and installed-model inventory before any
model-selection decision.
HELP
}

if [[ "${1:-}" == "--help" || "${1:-}" == "-h" ]]; then
  usage
  exit 0
fi

host_short="$(hostname -s 2>/dev/null || hostname)"
printf 'host=%s\n' "$host_short"
if [[ "${host_short,,}" != "$EXPECTED_HOST" ]]; then
  echo "STOP: expected host '$EXPECTED_HOST'; no checks were run." >&2
  exit 2
fi

failures=()
run_check() {
  local name="$1" script="$2" status
  printf '\n===== %s =====\n' "$name"
  if bash "$SCRIPT_DIR/$script"; then
    printf 'CHECK_%s=PASS\n' "${name//[^A-Za-z0-9]/_}"
  else
    status=$?
    printf 'CHECK_%s=FAIL exit=%s\n' "${name//[^A-Za-z0-9]/_}" "$status"
    failures+=("$name (exit $status)")
  fi
}

run_check "PostAI host preflight" "postai-ollama-host-preflight.sh"
run_check "Private one-cb Ollama connectivity" "postai-one-cb-connectivity-check.sh"
run_check "Synthetic NL-DE Stirling OCR" "stirling-pdf-live-smoke.sh"

printf '\n===== Summary =====\n'
if (( ${#failures[@]} == 0 )); then
  echo 'RESULT=ALL_SAFE_CHECKS_PASSED'
  echo 'Model selection remains manual and must follow a fresh one-cb capacity/compatibility check.'
  exit 0
fi
printf 'RESULT=CHECKS_FAILED count=%s\n' "${#failures[@]}"
printf 'failed_check=%s\n' "${failures[@]}"
echo 'No automatic repair was attempted. Review the failing check and the existing one-cb read-only preflight before changing anything.'
exit 1

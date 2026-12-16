#!/usr/bin/env bash
# Guarded helper to expose the existing native Ollama service on one-cb's
# verified private NetBird IPv4 only. Default mode is a read-only plan.
# It never edits firewall/NetBird policy, models, other services, or PostAI.
set -Eeuo pipefail
umask 077

readonly EXPECTED_HOST="one-cb"
readonly EXPECTED_NETBIRD_IP="100.65.187.183"
readonly OLLAMA_PORT="11434"
readonly DROPIN_DIR="/etc/systemd/system/ollama.service.d"
readonly DROPIN_FILE="$DROPIN_DIR/zz-postai-netbird.conf"

usage() {
  cat <<'HELP'
Usage:
  bash scripts/postai-one-cb-ollama-netbird-bind.sh
  sudo bash scripts/postai-one-cb-ollama-netbird-bind.sh --apply --confirm-netbird-policy

Run on one-cb. The default is read-only and prints a proposed, host-guarded
change. --apply creates one systemd drop-in for the existing native Ollama
service, binds it only to the verified NetBird IPv4 address 100.65.187.183,
then restarts only ollama.service and verifies the listener and GET-only API. The
systemd drop-in orders Ollama after the existing NetBird service/network-online.

Apply requires confirmation that the NetBird management policy permits the
intended CBHQ002 -> one-cb TCP/11434 flow. The helper does not modify NetBird,
firewall rules, PostAI/Dokploy, other services, installed models, or model
selection. It refuses to overwrite an existing same-name drop-in, verifies
that its zz-prefixed override is the last-loaded unit drop-in and that the
effective OLLAMA_HOST is the intended private address, and requires Ollama to
be idle before restart. After restarting, it polls up to 20 seconds for the
private listener to become ready, printing the observed listener if it times
out. It overrides only OLLAMA_HOST; earlier administrator
drop-ins remain untouched. No model is loaded or inference run.

Rollback: remove only /etc/systemd/system/ollama.service.d/zz-postai-netbird.conf,
run systemctl daemon-reload, then restart ollama.service. This restores the
previous service environment; verify the API is loopback-only afterwards.
HELP
}

mode="plan"
policy_confirmed=0
for arg in "$@"; do
  case "$arg" in
    --help|-h) usage; exit 0 ;;
    --apply) mode="apply" ;;
    --confirm-netbird-policy) policy_confirmed=1 ;;
    *) printf 'STOP: unknown argument: %s\n' "$arg" >&2; usage >&2; exit 2 ;;
  esac
done

fail() { printf 'STOP: %s\n' "$*" >&2; exit 2; }

classify_listener() {
  local listener_output="$1"
  awk -v expected="${EXPECTED_NETBIRD_IP}:${OLLAMA_PORT}" '
    $4 == expected {found=1; next}
    $4 == "127.0.0.1:11434" || $4 == "[::1]:11434" || NF == 0 {next}
    {bad=1}
    END {
      if (bad) print "unexpected"
      else if (found) print "ready"
      else print "waiting"
    }
  ' <<<"$listener_output"
}

host_short="$(hostname -s 2>/dev/null || hostname)"
printf 'host=%s\n' "$host_short"
[[ "${host_short,,}" == "$EXPECTED_HOST" ]] || fail "Run only on '$EXPECTED_HOST'; no service or network checks were made."

for cmd in ip ss systemctl curl ollama sleep; do
  command -v "$cmd" >/dev/null 2>&1 || fail "Required command '$cmd' is missing; no changes made."
done

if [[ "$mode" == "apply" ]]; then
  (( policy_confirmed == 1 )) || fail "--apply requires --confirm-netbird-policy after confirming the NetBird ACL."
  (( EUID == 0 )) || fail "Run --apply with sudo. The default plan needs no sudo."
fi

ip -4 -o addr show dev wt0 2>/dev/null | awk -v expected="$EXPECTED_NETBIRD_IP" '
  { split($4, a, "/"); if (a[1] == expected) found=1 }
  END { exit(found ? 0 : 1) }
' || fail "wt0 does not have the verified NetBird IPv4 $EXPECTED_NETBIRD_IP; no changes made."

systemctl is-active --quiet netbird.service || fail "netbird.service is not active; no changes made."
systemctl is-active --quiet ollama.service || fail "ollama.service is not active; this helper supports only the existing native service."
exec_start="$(systemctl show ollama.service --property=ExecStart --value 2>/dev/null || true)"
[[ "$exec_start" == *"ollama"*"serve"* ]] || fail "ollama.service ExecStart is not the expected native 'ollama serve'; refusing to change it."

listener_lines="$(ss -H -ltn "sport = :$OLLAMA_PORT" 2>/dev/null || true)"
[[ -n "$listener_lines" ]] || fail "Nothing is listening on TCP/$OLLAMA_PORT; no changes made."
if grep -Eq '(^|[[:space:]])(0\.0\.0\.0|\*|\[::\]):11434([[:space:]]|$)' <<<"$listener_lines"; then
  fail "Ollama already listens on a wildcard address. Refusing to widen or rewrite the listener."
fi
if ! awk -v expected="${EXPECTED_NETBIRD_IP}:11434" '
  $4 != "127.0.0.1:11434" && $4 != "[::1]:11434" && $4 != expected {bad=1}
  END { if (bad) exit 1; exit 0 }
' <<<"$listener_lines"; then
  fail "Unexpected process/address is listening on TCP/$OLLAMA_PORT; inspect it manually."
fi

if [[ -e "$DROPIN_FILE" ]]; then
  expected_dropin="$(printf '[Unit]\nWants=network-online.target netbird.service\nAfter=network-online.target netbird.service\n\n[Service]\nEnvironment="OLLAMA_HOST=%s:%s"' "$EXPECTED_NETBIRD_IP" "$OLLAMA_PORT")"
  existing_dropin="$(cat "$DROPIN_FILE" 2>/dev/null || true)"
  [[ "$existing_dropin" == "$expected_dropin" ]] || fail "The managed drop-in path exists with different contents; refusing to overwrite it."
  dropin_paths="$(systemctl show ollama.service --property=DropInPaths --value 2>/dev/null || true)"
  [[ "${dropin_paths##* }" == "$DROPIN_FILE" ]] || fail "Existing private-bind drop-in is not the last-loaded override; inspect systemd configuration."
  effective_environment="$(systemctl show ollama.service --property=Environment --value 2>/dev/null || true)"
  effective_ollama_host="$(tr ' ' '\n' <<<"$effective_environment" | sed -n 's/^OLLAMA_HOST=//p' | tail -n 1)"
  [[ "$effective_ollama_host" == "${EXPECTED_NETBIRD_IP}:${OLLAMA_PORT}" ]] || fail "Existing drop-in is not the effective OLLAMA_HOST; no changes made."
  current_listener="$(ss -H -ltn "sport = :$OLLAMA_PORT" 2>/dev/null || true)"
  [[ "$(classify_listener "$current_listener")" == "ready" ]] || fail "Existing drop-in is present but the private listener is not verified; no changes made."
  curl --silent --show-error --fail --connect-timeout 2 --max-time 5 "http://${EXPECTED_NETBIRD_IP}:${OLLAMA_PORT}/api/version" >/dev/null || fail "Existing private listener failed its GET-only API check."
  printf 'ollama_listener=%s\n' "$(awk '{print $4}' <<<"$current_listener" | paste -sd, -)"
  echo 'RESULT=ALREADY_CONFIGURED; no restart or configuration change performed.'
  exit 0
fi

if [[ "$mode" == "plan" ]]; then
  printf 'ollama_listener_before=%s\n' "$(awk '{print $4}' <<<"$listener_lines" | paste -sd, -)"
  printf 'ollama_service=active (native serve detected)\n'
  printf 'ollama_idle_processes:\n'
  ollama ps
  cat <<PLAN

PLAN=read-only
PROPOSED_BIND=${EXPECTED_NETBIRD_IP}:${OLLAMA_PORT}
PROPOSED_DROP_IN=${DROPIN_FILE}
NOT_CHANGED=firewall, NetBird policy, models, other services, PostAI/Dokploy
To apply after the policy review, run:
  sudo bash $0 --apply --confirm-netbird-policy
PLAN
  exit 0
fi

[[ ! -e "$DROPIN_FILE" ]] || fail "$DROPIN_FILE already exists; refusing to overwrite administrator configuration."
ollama_processes="$(ollama ps 2>&1)" || fail "Could not safely query ollama ps; no changes made."
if ! grep -Eq '^NAME[[:space:]]+ID[[:space:]]+SIZE' <<<"$ollama_processes"; then
  printf '%s\n' "$ollama_processes" >&2
  fail "Could not parse ollama ps; no changes made."
fi
if grep -Eq '^[^[:space:]]+[[:space:]]+[^[:space:]]+[[:space:]]+[0-9]' <<<"$ollama_processes"; then
  fail "A model appears to be loaded. Wait for inference to finish and unload it before restarting Ollama."
fi
main_pid="$(systemctl show ollama.service --property=MainPID --value 2>/dev/null || true)"
[[ "$main_pid" =~ ^[1-9][0-9]*$ ]] || fail "Could not identify the active Ollama service process; no changes made."
listener_processes="$(ss -H -ltnp "sport = :$OLLAMA_PORT" 2>/dev/null || true)"
grep -Eq "pid=${main_pid}([,)]|$)" <<<"$listener_processes" || fail "The TCP/$OLLAMA_PORT listener is not verified as ollama.service PID $main_pid; no changes made."

mkdir -p "$DROPIN_DIR"
cat > "$DROPIN_FILE" <<EOF
[Unit]
Wants=network-online.target netbird.service
After=network-online.target netbird.service

[Service]
Environment="OLLAMA_HOST=${EXPECTED_NETBIRD_IP}:${OLLAMA_PORT}"
EOF
chmod 0644 "$DROPIN_FILE"

remove_dropin() {
  rm -f "$DROPIN_FILE"
  systemctl daemon-reload || true
}
rollback_dropin() {
  remove_dropin
  systemctl restart ollama.service || true
}
if ! systemctl daemon-reload; then
  remove_dropin
  fail "systemd rejected the new drop-in; it was removed before restarting Ollama."
fi

dropin_paths="$(systemctl show ollama.service --property=DropInPaths --value 2>/dev/null || true)"
last_dropin="${dropin_paths##* }"
if [[ "$last_dropin" != "$DROPIN_FILE" ]]; then
  remove_dropin
  fail "The new drop-in is not the last-loaded Ollama override; no service restart was attempted."
fi

effective_environment="$(systemctl show ollama.service --property=Environment --value 2>/dev/null || true)"
effective_ollama_host="$(tr ' ' '\n' <<<"$effective_environment" | sed -n 's/^OLLAMA_HOST=//p' | tail -n 1)"
if [[ "$effective_ollama_host" != "${EXPECTED_NETBIRD_IP}:${OLLAMA_PORT}" ]]; then
  remove_dropin
  fail "systemd's effective OLLAMA_HOST is not the approved NetBird address; the drop-in was removed without restarting Ollama."
fi

if ! systemctl restart ollama.service; then
  rollback_dropin
  fail "Ollama restart failed; the new drop-in was removed and the previous service config restored where possible."
fi

verify_listener=""
listener_state="waiting"
for attempt in {1..20}; do
  verify_listener="$(ss -H -ltn "sport = :$OLLAMA_PORT" 2>/dev/null || true)"
  listener_state="$(awk -v expected="${EXPECTED_NETBIRD_IP}:11434" '
    $4 == expected {found=1; next}
    $4 == "127.0.0.1:11434" || $4 == "[::1]:11434" || NF == 0 {next}
    {bad=1}
    END {
      if (bad) print "unexpected"
      else if (found) print "ready"
      else print "waiting"
    }
  ' <<<"$verify_listener")"
  [[ "$listener_state" == "ready" || "$listener_state" == "unexpected" ]] && break
  sleep 1
done
if [[ "$listener_state" != "ready" ]]; then
  printf 'listener_verification=%s\n' "$listener_state" >&2
  if [[ -n "$verify_listener" ]]; then
    printf '%s\n' "$verify_listener" >&2
  else
    echo 'listener_output=empty' >&2
  fi
  rollback_dropin
  fail "Expected private listener did not become ready within 20 seconds, or an unexpected address appeared; attempted rollback."
fi
if ! curl --silent --show-error --fail --connect-timeout 2 --max-time 5 "http://${EXPECTED_NETBIRD_IP}:${OLLAMA_PORT}/api/version" >/dev/null; then
  rollback_dropin
  fail "GET-only API check failed; attempted rollback. Inspect ollama.service and host firewall manually."
fi

printf 'ollama_listener_after=%s\n' "$(awk '{print $4}' <<<"$verify_listener" | paste -sd, -)"
printf 'ollama_api_get=pass\n'
printf 'RESULT=NETBIRD_ONLY_BIND_CONFIGURED\n'
printf 'No models were loaded/pulled/selected; no firewall, NetBird policy, other service, or PostAI setting was changed.\n'

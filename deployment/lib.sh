# Shared helpers for the host-side deployment and backup scripts.
# Sourced, not run:  . "$(dirname "$0")/lib.sh"
#
# Everything here runs on the Linux server itself, outside Docker.

# project root = the directory holding docker-compose.yml and .env
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
IMAGE="mba-prep"

log() { printf '%s  %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"; }
die() { log "ERROR: $*" >&2; exit 1; }

# Read KEY=VALUE lines from an env file into the environment without executing
# it -- `source .env` would run anything in the file and mangle a password
# containing $, spaces or backticks. Variables already set in the environment win.
load_env() {
  local file="${1:-${ENV_FILE:-$PROJECT_ROOT/.env}}" line key val
  [ -f "$file" ] || die "no env file at $file (copy .env.example to .env)"
  while IFS= read -r line || [ -n "$line" ]; do
    line="${line#"${line%%[![:space:]]*}"}"
    [[ -z $line || $line == \#* || $line != *=* ]] && continue
    key="${line%%=*}"
    key="${key%"${key##*[![:space:]]}"}"
    [[ $key =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] || continue
    val="${line#*=}"
    val="${val#"${val%%[![:space:]]*}"}"
    val="${val%"${val##*[![:space:]]}"}"
    if [[ ${#val} -ge 2 && ( $val == \"*\" || $val == \'*\' ) ]]; then
      val="${val:1:${#val}-2}"
    fi
    [ -z "${!key+x}" ] && export "$key=$val"
  done < "$file"

  DB_HOST="${DB_HOST:-127.0.0.1}"
  DB_PORT="${DB_PORT:-3306}"
  DB_NAME="${DB_NAME:-mba_prep}"
  DB_USER="${DB_USER:-root}"
  DB_PASSWORD="${DB_PASSWORD:-}"
  # host.docker.internal only resolves inside the container; from the host
  # itself the same MySQL is on loopback
  [ "$DB_HOST" = "host.docker.internal" ] && DB_HOST=127.0.0.1

  HOST_APP_LOG_DIR="${HOST_APP_LOG_DIR:-/server/mba_prep/application_logs}"
  HOST_BACKUP_DIR="${HOST_BACKUP_DIR:-/server/mba_prep/database_backups}"
  HOST_DEPLOY_LOG_DIR="${HOST_DEPLOY_LOG_DIR:-/server/mba_prep/deployment_logs}"
  APP_PORT="${APP_PORT:-8001}"
}

# Write a MySQL option file holding the credentials, readable only by us, and
# print its path. Passing -pPASSWORD instead would show the password in `ps`.
# Caller removes it (see cleanup traps).
#   mysql_cnf USER PASSWORD
mysql_cnf() {
  local f
  f="$(mktemp "${TMPDIR:-/tmp}/mba-prep-mysql.XXXXXX")"
  chmod 600 "$f"
  local pw="${2//\\/\\\\}"; pw="${pw//\"/\\\"}"
  printf '[client]\nhost="%s"\nport=%s\nuser="%s"\npassword="%s"\n' \
    "$DB_HOST" "$DB_PORT" "$1" "$pw" > "$f"
  printf '%s' "$f"
}

# Run a MySQL client tool (mysql, mysqldump) with an option file. Uses the
# server's own client if installed, otherwise the official image.
#   mysql_tool CNF TOOL [args...]
mysql_tool() {
  local cnf="$1" tool="$2"; shift 2
  if command -v "$tool" >/dev/null 2>&1; then
    "$tool" --defaults-extra-file="$cnf" "$@"
  else
    docker run --rm -i --network host -v "$cnf:/tmp/client.cnf:ro" \
      "${MYSQL_CLIENT_IMAGE:-mysql:8.4}" "$tool" --defaults-extra-file=/tmp/client.cnf "$@"
  fi
}

# MariaDB's mysqldump rejects MySQL-only flags such as --set-gtid-purged.
is_mariadb_client() {
  command -v mysqldump >/dev/null 2>&1 && mysqldump --version 2>/dev/null | grep -qi mariadb
}

file_size() { stat -c %s "$1" 2>/dev/null || stat -f %z "$1"; }

# Poll the app's health endpoint until it answers 200 or the timeout passes.
#   wait_healthy [seconds]
wait_healthy() {
  local timeout="${1:-120}" waited=0 url="http://127.0.0.1:${APP_PORT}/api/health"
  while [ "$waited" -lt "$timeout" ]; do
    if curl -fsS --max-time 5 "$url" >/dev/null 2>&1; then
      log "healthy: $(curl -fsS --max-time 5 "$url")"
      return 0
    fi
    sleep 3; waited=$((waited + 3))
  done
  log "not healthy after ${timeout}s: $(curl -sS --max-time 5 "$url" 2>&1 || true)"
  return 1
}

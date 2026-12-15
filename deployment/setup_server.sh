#!/usr/bin/env bash
# One-time server preparation: create the persistent directories with the
# ownership the container and the backup job need. Safe to re-run.
#
#   sudo deployment/setup_server.sh [BACKUP_OWNER]
#
# BACKUP_OWNER is the account whose cron runs backup_db.sh (default: the user
# who ran sudo). Paths come from .env (HOST_*), defaulting to /server/mba_prep/...
set -euo pipefail
. "$(dirname "$0")/lib.sh"
load_env

[ "$(id -u)" = 0 ] || die "run with sudo"
APP_UID="${APP_UID:-10002}"     # the container's user -- matches the Dockerfile
OWNER="${1:-${SUDO_USER:-root}}"

# written by the container
install -d -m 750 -o "$APP_UID" -g "$(id -g "$OWNER")" "$HOST_APP_LOG_DIR"
log "created $HOST_APP_LOG_DIR (owner uid $APP_UID)"

# written by the backup cron job; dumps are private to the owner
install -d -m 700 -o "$OWNER" "$HOST_BACKUP_DIR"
for t in daily weekly monthly; do install -d -m 700 -o "$OWNER" "$HOST_BACKUP_DIR/$t"; done
install -d -m 755 -o "$OWNER" "$HOST_DEPLOY_LOG_DIR"
log "created $HOST_BACKUP_DIR/{daily,weekly,monthly} and $HOST_DEPLOY_LOG_DIR (owner $OWNER)"

chmod 600 "$PROJECT_ROOT/.env"
chown "$OWNER" "$PROJECT_ROOT/.env"
log ".env set to mode 600"

systemctl is-enabled docker >/dev/null 2>&1 || { systemctl enable docker; log "docker enabled at boot"; }
log "done -- next: install deployment/nginx/mba-prep.conf, the logrotate rules and the cron entries"

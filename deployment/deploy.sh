#!/usr/bin/env bash
# Update the running portal to the latest approved code.
#
#   deployment/deploy.sh             backup, pull, build, restart, verify
#   deployment/deploy.sh --no-pull   deploy the code already checked out
#
# Steps:
#   1. back up the database
#   2. git pull (fast-forward only)
#   3. build the new image, keeping the running one tagged :previous
#   4. check the configuration
#   5. replace the container
#   6. wait for /api/health -- which also proves the database connection
#   7. smoke-test the UI, and that the API refuses a signed-out write
# If 6 or 7 fails the previous image is put back automatically.
#
# Logs, backups and the database are all outside the container, so nothing
# here can touch them. Output is also written to HOST_DEPLOY_LOG_DIR.
set -euo pipefail
. "$(dirname "$0")/lib.sh"
load_env
cd "$PROJECT_ROOT"

PULL=1
[ "${1:-}" = "--no-pull" ] && PULL=0
git -C "$PROJECT_ROOT" rev-parse --git-dir >/dev/null 2>&1 || PULL=0

mkdir -p "$HOST_DEPLOY_LOG_DIR"
LOGFILE="$HOST_DEPLOY_LOG_DIR/deploy_$(date +%Y-%m-%d_%H-%M-%S).log"
exec > >(tee -a "$LOGFILE") 2>&1
log "deploy started by ${SUDO_USER:-$USER} -- log: $LOGFILE"

command -v docker >/dev/null || die "docker is not installed"
docker compose version >/dev/null 2>&1 || die "the docker compose plugin is not installed"
for d in "$HOST_APP_LOG_DIR" "$HOST_BACKUP_DIR"; do
  [ -d "$d" ] || die "$d does not exist -- run deployment/setup_server.sh first"
done

# 1. backup -- SKIP_BACKUP=1 only for an emergency fix when MySQL itself is down,
# or for the very first deploy before the database has any tables
if [ "${SKIP_BACKUP:-0}" = 1 ]; then
  log "WARNING: SKIP_BACKUP=1 -- deploying without a fresh backup"
else
  log "step 1/7: database backup"
  "$PROJECT_ROOT/deployment/backup/backup_db.sh" pre-deploy
fi

# 2. code
if [ "$PULL" = 1 ]; then
  log "step 2/7: git pull"
  git pull --ff-only
fi
REV="$(git rev-parse --short HEAD 2>/dev/null || date +%Y%m%d-%H%M%S)"
log "deploying revision $REV"

# 3. image
log "step 3/7: build"
if docker image inspect "$IMAGE:latest" >/dev/null 2>&1; then
  docker tag "$IMAGE:latest" "$IMAGE:previous"
  HAVE_PREVIOUS=1
else
  HAVE_PREVIOUS=0
fi
docker compose build --pull app

# 4. configuration
log "step 4/7: check configuration"
docker compose config --quiet

# 5. container
log "step 5/7: restart"
docker compose up -d --no-build app

rollback() {
  if [ "$HAVE_PREVIOUS" = 1 ]; then
    log "rolling back to the previous image"
    docker tag "$IMAGE:previous" "$IMAGE:latest"
    docker compose up -d --no-build --force-recreate app
    wait_healthy 120 && log "rolled back -- the previous version is running" \
      || log "the previous version is not healthy either -- check the database and logs"
  fi
  die "deploy of $REV failed; see $LOGFILE and: docker compose logs app"
}

# 6. health + database
log "step 6/7: health check"
wait_healthy 120 || { docker compose logs --tail 50 app; rollback; }

# 7. smoke test: the UI shell loads, public data answers, and a write without
# a sign-in is refused -- a build that accepted it would let anybody edit content
log "step 7/7: smoke test"
curl -fsS --max-time 10 "http://127.0.0.1:${APP_PORT}/" | grep -q '<div id="root">' \
  || { log "the UI did not load"; rollback; }
curl -fsS --max-time 10 "http://127.0.0.1:${APP_PORT}/api/companies" >/dev/null \
  || { log "/api/companies did not answer"; rollback; }
code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 -X POST -H 'Content-Type: application/json' \
  -d '{"title":"x","url":"x"}' "http://127.0.0.1:${APP_PORT}/api/resources")"
[ "$code" = 401 ] || { log "POST /api/resources answered $code without a sign-in (expected 401)"; rollback; }

docker tag "$IMAGE:latest" "$IMAGE:$REV"
log "deploy of $REV complete"
log "previous image kept as $IMAGE:previous -- undo with deployment/rollback.sh"
# keep the newest five revision tags
docker image ls "$IMAGE" --format '{{.Tag}}' | grep -vE '^(latest|previous)$' | tail -n +6 \
  | while read -r tag; do docker image rm "$IMAGE:$tag" >/dev/null 2>&1 || true; done

#!/usr/bin/env bash
# Put an earlier application image back into service.
#
#   deployment/rollback.sh            the image that ran before the last deploy
#   deployment/rollback.sh 3f2c1ab    a specific revision (docker image ls mba-prep)
#
# Only the application changes. The database is NOT rolled back: tables are
# only ever added, so an older image runs against a newer database. If the
# data itself has to go back, that is a restore -- see backup/restore_db.sh.
set -euo pipefail
. "$(dirname "$0")/lib.sh"
load_env
cd "$PROJECT_ROOT"

TAG="${1:-previous}"
docker image inspect "$IMAGE:$TAG" >/dev/null 2>&1 \
  || die "no image $IMAGE:$TAG -- available: $(docker image ls "$IMAGE" --format '{{.Tag}}' | tr '\n' ' ')"

mkdir -p "$HOST_DEPLOY_LOG_DIR"
exec > >(tee -a "$HOST_DEPLOY_LOG_DIR/rollback_$(date +%Y-%m-%d_%H-%M-%S).log") 2>&1

log "rolling back to $IMAGE:$TAG"
docker tag "$IMAGE:$TAG" "$IMAGE:latest"
docker compose up -d --no-build --force-recreate app
wait_healthy 120 || die "rolled-back container is not healthy: docker compose logs app"
log "rollback complete -- running $IMAGE:$TAG"
log "note: the next deploy.sh rebuilds from the checked-out code; check out the matching commit first if needed"

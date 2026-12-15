#!/usr/bin/env bash
# Restore a backup made by backup_db.sh.
#
#   restore_db.sh --test [DUMP|latest]
#       Prove a backup restores: load it into a scratch database
#       (<DB_NAME>_restore_test), compare every table's row count with the
#       .tables.tsv written alongside the dump, then drop the scratch copy.
#       Touches nothing in production. Run weekly from cron.
#
#   restore_db.sh DUMP TARGET_DB
#       Load a dump into a separate database, e.g. a staging copy. Refuses to
#       write into the production database.
#
#   restore_db.sh --production DUMP
#       Replace the production database with the dump. Asks you to type the
#       database name, takes a safety backup first, and stops the app while the
#       restore runs. Try the same dump with --test first.
#
# Connects as RESTORE_DB_USER / RESTORE_DB_PASSWORD (falling back to DB_*),
# which must be allowed to DROP and CREATE tables in the target database.
set -euo pipefail
. "$(dirname "$0")/../lib.sh"
load_env

usage() { sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }

MODE=staging
case "${1:-}" in
  --test) MODE=test; shift ;;
  --production) MODE=production; shift ;;
  -h|--help|"") usage ;;
esac

DUMP="${1:-}"
if [ "$MODE" = test ] && { [ -z "$DUMP" ] || [ "$DUMP" = latest ]; }; then
  DUMP="$(ls -1t "$HOST_BACKUP_DIR"/daily/"${DB_NAME}"_*.sql.gz 2>/dev/null | head -n 1 || true)"
  [ -n "$DUMP" ] || die "no backups found in $HOST_BACKUP_DIR/daily"
fi
[ -f "$DUMP" ] || die "dump not found: $DUMP"

case "$MODE" in
  test) TARGET="${DB_NAME}_restore_test" ;;
  production) TARGET="$DB_NAME" ;;
  staging)
    TARGET="${2:-}"
    [ -n "$TARGET" ] || usage
    [ "$TARGET" != "$DB_NAME" ] || die "$TARGET is the production database -- use --production"
    ;;
esac
[[ $TARGET =~ ^[A-Za-z0-9_]+$ ]] || die "database name must be letters, digits and _ only"

CNF="$(mysql_cnf "${RESTORE_DB_USER:-$DB_USER}" "${RESTORE_DB_PASSWORD:-$DB_PASSWORD}")"
trap 'rm -f "$CNF"' EXIT
sql() { mysql_tool "$CNF" mysql -N -B -e "$1"; }

gzip -t "$DUMP" || die "$DUMP is not a valid gzip file"

if [ "$MODE" = production ]; then
  echo "This REPLACES every table in '$DB_NAME' on $DB_HOST with the contents of"
  echo "  $DUMP"
  read -r -p "Type the database name to continue: " answer
  [ "$answer" = "$DB_NAME" ] || die "not confirmed -- nothing changed"

  log "safety backup of the current database first"
  "$(dirname "$0")/backup_db.sh" pre-restore

  if docker compose -f "$PROJECT_ROOT/docker-compose.yml" ps -q app >/dev/null 2>&1; then
    log "stopping the app"
    docker compose -f "$PROJECT_ROOT/docker-compose.yml" stop app
    trap 'rm -f "$CNF"; log "starting the app"; docker compose -f "$PROJECT_ROOT/docker-compose.yml" start app' EXIT
  fi
fi

log "restoring $(basename "$DUMP") into $TARGET on $DB_HOST"
sql "CREATE DATABASE IF NOT EXISTS \`$TARGET\` CHARACTER SET utf8mb4"
gunzip -c "$DUMP" | mysql_tool "$CNF" mysql "$TARGET"
log "restore finished"

TSV="${DUMP%.sql.gz}.tables.tsv"
FAIL=0
if [ -f "$TSV" ]; then
  while IFS=$'\t' read -r table expected; do
    [ "$table" = table ] && continue
    got="$(sql "SELECT COUNT(*) FROM \`$TARGET\`.\`$table\`" 2>/dev/null || echo missing)"
    if [ "$got" = "$expected" ]; then
      printf '  %-24s %10s  ok\n' "$table" "$got"
    else
      printf '  %-24s %10s  expected %s\n' "$table" "$got" "$expected"
      FAIL=1
    fi
  done < "$TSV"
else
  log "no $(basename "$TSV") next to the dump -- row counts not checked"
fi

if [ "$MODE" = test ]; then
  sql "DROP DATABASE \`$TARGET\`"
  RESULT=$([ "$FAIL" = 0 ] && echo passed || echo FAILED)
  printf '%s,%s,%s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$(basename "$DUMP")" "$RESULT" \
    >> "$HOST_BACKUP_DIR/restore_tests.csv"
  log "restore test $RESULT for $(basename "$DUMP") (scratch database dropped)"
fi
exit "$FAIL"

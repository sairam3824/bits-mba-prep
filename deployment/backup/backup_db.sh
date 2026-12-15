#!/usr/bin/env bash
# Dump the production MySQL database to the server's backup directory.
#
#   backup_db.sh              scheduled run: always a daily backup; on Sundays it
#                             is also kept as a weekly one, on the 1st of the
#                             month as a monthly one
#   backup_db.sh pre-deploy   one-off backup before an update (kept with the dailies)
#   backup_db.sh manual       one-off backup on request (kept with the dailies)
#
# Runs on the host from cron (see crontab.example), independently of Docker.
# For every dump it writes:
#   <tier>/mba_prep_YYYY-MM-DD_HH-MM.sql.gz      the dump itself
#   <tier>/mba_prep_YYYY-MM-DD_HH-MM.tables.tsv  table -> exact row count
#   inventory.csv                                one line per file, success or failure
set -euo pipefail
. "$(dirname "$0")/../lib.sh"
load_env

KIND="${1:-scheduled}"
case "$KIND" in
  scheduled|pre-deploy|pre-restore|manual) ;;
  *) die "usage: $0 [scheduled|pre-deploy|pre-restore|manual]" ;;
esac

ROOT="$HOST_BACKUP_DIR"
INVENTORY="$ROOT/inventory.csv"
STAMP="$(date +%Y-%m-%d_%H-%M)"
BASE="${DB_NAME}_${STAMP}"
[ -e "$ROOT/daily/$BASE.sql.gz" ] && BASE="${BASE}-$(date +%S)"
DUMP="$ROOT/daily/$BASE.sql.gz"
PARTIAL="$ROOT/daily/.$BASE.sql.gz.partial"

mkdir -p "$ROOT/daily" "$ROOT/weekly" "$ROOT/monthly"
# dumps contain user emails and password hashes: not readable by other server users
umask 077

if command -v flock >/dev/null 2>&1; then
  exec 9>"$ROOT/.backup.lock"
  flock -n 9 || die "another backup is already running"
fi

CNF="$(mysql_cnf "${BACKUP_DB_USER:-$DB_USER}" "${BACKUP_DB_PASSWORD:-$DB_PASSWORD}")"

record() {  # record FILE TYPE STATUS [OFFSITE]
  local f="$1" size=""
  [ -f "$f" ] && size="$(file_size "$f")"
  if [ ! -f "$INVENTORY" ]; then
    echo "filename,backup_date,database,size_bytes,type,status,location,offsite" > "$INVENTORY"
  fi
  printf '%s,%s,%s,%s,%s,%s,%s,%s\n' "$(basename "$f")" "$(date '+%Y-%m-%d %H:%M:%S')" \
    "$DB_NAME" "$size" "$2" "$3" "$(dirname "$f")" "${4:-}" >> "$INVENTORY"
}

TYPE="$KIND"
[ "$KIND" = scheduled ] && TYPE=daily

# Any exit before the dump is recorded as a success is logged as a failure.
DUMP_RECORDED=0
finish() {
  rm -f "$CNF" "$PARTIAL"
  if [ "$DUMP_RECORDED" != 1 ]; then
    record "$DUMP" "$TYPE" failed || true
    log "backup FAILED -- see messages above"
  fi
}
trap finish EXIT

log "backing up $DB_NAME on $DB_HOST:$DB_PORT -> $DUMP"

DUMP_FLAGS=(--single-transaction --quick --routines --triggers
            --no-tablespaces --default-character-set=utf8mb4)
is_mariadb_client || DUMP_FLAGS+=(--set-gtid-purged=OFF)

mysql_tool "$CNF" mysqldump "${DUMP_FLAGS[@]}" "$DB_NAME" | gzip -6 > "$PARTIAL"

# A dump cut off half-way still gunzips; only the trailer proves it finished.
gzip -t "$PARTIAL"
gunzip -c "$PARTIAL" | tail -n 1 | grep -q 'Dump completed' \
  || { log "dump has no completion trailer -- truncated"; false; }
mv "$PARTIAL" "$DUMP"

# Exact per-table row counts, for the restore test to compare against.
TABLES="$(mysql_tool "$CNF" mysql -N -B -e \
  "SELECT table_name FROM information_schema.tables
   WHERE table_schema = '$DB_NAME' AND table_type = 'BASE TABLE' ORDER BY table_name")"
UNION=""
for t in $TABLES; do
  UNION+="${UNION:+ UNION ALL }SELECT '$t', COUNT(*) FROM \`$DB_NAME\`.\`$t\`"
done
{
  printf 'table\trows\n'
  if [ -n "$UNION" ]; then mysql_tool "$CNF" mysql -N -B -e "$UNION"; fi
} > "$ROOT/daily/$BASE.tables.tsv"

record "$DUMP" "$TYPE" success
DUMP_RECORDED=1
log "ok: $(basename "$DUMP") ($(file_size "$DUMP") bytes, $(echo "$TABLES" | wc -w | tr -d ' ') tables)"

promote() {
  local tier="$1"
  for ext in sql.gz tables.tsv; do
    ln "$ROOT/daily/$BASE.$ext" "$ROOT/$tier/$BASE.$ext" 2>/dev/null \
      || cp -p "$ROOT/daily/$BASE.$ext" "$ROOT/$tier/$BASE.$ext"
  done
  record "$ROOT/$tier/$BASE.sql.gz" "$tier" success
  log "kept as $tier backup"
}
if [ "$KIND" = scheduled ]; then
  if [ "$(date +%u)" = 7 ]; then promote weekly; fi
  if [ "$(date +%d)" = 01 ]; then promote monthly; fi
fi

# Retention: keep the newest N of each tier (by count, so a run of failed
# backups never deletes the last good ones). Only after a successful dump.
prune() {
  local tier="$1" keep="$2" old
  old="$(ls -1t "$ROOT/$tier/${DB_NAME}_"*.sql.gz 2>/dev/null | tail -n +"$((keep + 1))" || true)"
  for f in $old; do
    rm -f "$f" "${f%.sql.gz}.tables.tsv"
    log "pruned $tier/$(basename "$f")"
  done
}
prune daily   "${BACKUP_KEEP_DAILY:-14}"
prune weekly  "${BACKUP_KEEP_WEEKLY:-8}"
prune monthly "${BACKUP_KEEP_MONTHLY:-12}"

# Off-server copy. No --delete: a wiped local directory must never wipe the remote copy.
if [ -n "${BACKUP_OFFSITE_TARGET:-}" ]; then
  if rsync -a --exclude '.*' "$ROOT/" "$BACKUP_OFFSITE_TARGET"; then
    log "copied to $BACKUP_OFFSITE_TARGET"
    record "$DUMP" offsite success "$BACKUP_OFFSITE_TARGET"
  else
    log "WARNING: off-server copy to $BACKUP_OFFSITE_TARGET failed"
    record "$DUMP" offsite failed "$BACKUP_OFFSITE_TARGET"
    exit 2
  fi
else
  log "WARNING: BACKUP_OFFSITE_TARGET is not set -- no off-server copy made"
fi

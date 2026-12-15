# MBA Prep Portal — Server Deployment

Same layout and process as the TA dashboard (TA_Project), so one administrator can run both on one server.

| | TA dashboard | MBA Prep portal |
|---|---|---|
| Image / container | `bits-dashboard` | `mba-prep` |
| Loopback port (Nginx → app) | 8000 | **8001** |
| Container UID | 10001 | **10002** |
| Database | `bits_research` | **`mba_prep`** |
| Server folders | `/server/...` | **`/server/mba_prep/...`** |
| Nightly backup / restore test | 02:30 / Sun 04:00 | **03:00 / Sun 04:30** |

## What runs where

```
Browser ──HTTPS──▶ Nginx (443) ──▶ 127.0.0.1:8001 ──▶ container "mba-prep"
                                                        ├─ FastAPI (backend/app)  /api/*
                                                        └─ built React UI         everything else
                                                              │
                                                              ▼
                                                        MySQL 8 (outside Docker, DB_HOST in .env)
```

Nothing that holds data lives in the container:

| Host path (default) | Holds | Written by |
|---|---|---|
| MySQL `mba_prep` | all content, users, sessions, audit log | the app |
| `/server/mba_prep/application_logs` | `app.log` | the container (uid 10002) |
| `/server/mba_prep/database_backups/{daily,weekly,monthly}` | `.sql.gz` dumps + row counts, `inventory.csv`, `restore_tests.csv` | cron (`backup_db.sh`) |
| `/server/mba_prep/deployment_logs` | deploy / rollback / backup logs | the scripts |
| `/server/mba_prep/app` | this repository + `.env` | you |

## Requirements

- Linux server with Docker Engine + the compose plugin, Nginx, `curl`, `gzip`, `rsync` (for the off-server copy)
- MySQL 8 reachable from the server. A MySQL client on the host is optional (the scripts fall back to the `mysql:8.4` image).
- A TLS certificate for the portal's host name

## 1. Database (database administrator)

```sql
CREATE DATABASE mba_prep CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- the application: data only, plus CREATE so it can add tables on start-up
CREATE USER 'mba_prep_app'@'%' IDENTIFIED BY '<strong password>';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, INDEX, REFERENCES ON mba_prep.* TO 'mba_prep_app'@'%';

-- backups: read-only
CREATE USER 'mba_prep_backup'@'%' IDENTIFIED BY '<strong password>';
GRANT SELECT, SHOW VIEW, TRIGGER, LOCK TABLES, EVENT ON mba_prep.* TO 'mba_prep_backup'@'%';

-- restores and the weekly restore test (needs DROP/CREATE; also on the scratch DB)
CREATE USER 'mba_prep_restore'@'%' IDENTIFIED BY '<strong password>';
GRANT ALL PRIVILEGES ON mba_prep.* TO 'mba_prep_restore'@'%';
GRANT ALL PRIVILEGES ON mba_prep_restore_test.* TO 'mba_prep_restore'@'%';
```

The tables are created automatically on first start (`backend/sql/schema.sql`); running that file by hand is optional.
Replace `'%'` with the server's address where possible.

## 2. First install

```bash
sudo mkdir -p /server/mba_prep && sudo chown "$USER" /server/mba_prep
git clone <repo-url> /server/mba_prep/app      # or rsync the project folder
cd /server/mba_prep/app

cp .env.example .env
nano .env        # DB_HOST / DB_USER / DB_PASSWORD, BACKUP_*, RESTORE_*, BACKUP_OFFSITE_TARGET
                 # (VITE_DATA_MODE is ignored on the server: the image always builds in "api" mode)

sudo deployment/setup_server.sh            # folders + ownership, .env -> mode 600
SKIP_BACKUP=1 deployment/deploy.sh         # first deploy: nothing to back up yet
```

If MySQL runs on the same server, set `DB_HOST=host.docker.internal` and make sure MySQL listens on an address the Docker bridge can reach.

### Create the first admin

Accounts are created by an admin; there is no self sign-up on the server.

```bash
docker compose exec app python backend/manage_users.py add you@pilani.bits-pilani.ac.in --role admin --name "Your Name"
# asks for the password twice
```

After that, admins add faculty, contributors and students from **Admin → Users**. Leave the password empty
there and the server generates one, shown once for you to pass on. Bulk CSV: `Email,Role,Auth Provider,Name,Password`.

Other commands: `manage_users.py list`, `manage_users.py reset-password EMAIL` (also unlocks the account and signs it out everywhere).

### Nginx

```bash
sudo cp deployment/nginx/mba-prep.conf /etc/nginx/sites-available/
sudo ln -s /etc/nginx/sites-available/mba-prep.conf /etc/nginx/sites-enabled/
sudoedit /etc/nginx/sites-available/mba-prep.conf     # host name + certificate paths
sudo nginx -t && sudo systemctl reload nginx
```

Keep port 8001 closed in the firewall; only 80/443 are public.

### Log rotation and backups

```bash
sudo cp deployment/logrotate/mba-prep /etc/logrotate.d/mba-prep
sudo logrotate --debug /etc/logrotate.d/mba-prep        # dry run

crontab -e        # as the backup owner; paste deployment/backup/crontab.example
deployment/backup/backup_db.sh manual                     # check one now
deployment/backup/restore_db.sh --test latest             # and that it restores
```

## 3. Updating (every release)

```bash
cd /server/mba_prep/app
deployment/deploy.sh
```

It runs, in order: database backup → `git pull --ff-only` → build (the running image is kept as `mba-prep:previous`)
→ config check → restart → wait for `/api/health` (proves the DB connection) → smoke test
(UI loads, `/api/companies` answers, an unauthenticated write gets **401**). If the health check or smoke test fails it
**rolls back automatically**. Log: `/server/mba_prep/deployment_logs/deploy_<time>.log`.

`deployment/deploy.sh --no-pull` deploys what is already checked out.

## 4. Rolling back

```bash
deployment/rollback.sh              # the version before the last deploy
docker image ls mba-prep            # list kept revisions
deployment/rollback.sh 3f2c1ab      # a specific one
```

Only the application goes back. The database is never rolled back by this (tables are only ever added). To put
**data** back, restore a backup:

```bash
deployment/backup/restore_db.sh --test <dump.sql.gz>         # always first
deployment/backup/restore_db.sh <dump.sql.gz> mba_prep_staging   # into a separate database
deployment/backup/restore_db.sh --production <dump.sql.gz>   # asks you to type the DB name, takes a
                                                             # safety backup, stops the app meanwhile
```

## 5. Day to day

| Task | Command |
|---|---|
| Status / health | `docker compose ps` · `curl -s 127.0.0.1:8001/api/health` |
| Live logs | `docker compose logs -f app` · `tail -f /server/mba_prep/application_logs/app.log` |
| Restart | `docker compose restart app` |
| Who signed in / changed what | `SELECT * FROM audit_log ORDER BY at DESC LIMIT 50;` |
| Backup status | `/server/mba_prep/database_backups/inventory.csv`, `restore_tests.csv` |
| Unlock an account | `docker compose exec app python backend/manage_users.py reset-password EMAIL` |

## Security notes

- Passwords are stored as scrypt hashes; sessions are random tokens in an HttpOnly, SameSite=Lax cookie (Secure over
  HTTPS), stored only as SHA-256. Sessions end after 120 idle minutes or 12 hours.
- 5 wrong passwords in a row lock an account for 15 minutes; Nginx also rate-limits `/api/auth/login`.
- Writes from another website's origin are refused (403). Reading content is public, like the original portal;
  every write needs the right role (admin / faculty / contributor), checked on the server.
- `VITE_GEMINI_API_KEY`, if passed as a build arg, is visible to anyone in the browser bundle. Leave it empty unless
  that is acceptable.
- Google sign-in is not available in this mode (it relied on Supabase); everyone signs in with email + password.

## Developing locally

| | Command | Data |
|---|---|---|
| Frontend only | `npm run dev` | in-browser test database (`VITE_DATA_MODE=local`) |
| Full stack, hot reload | `./run.sh dev` | backend on :8000 + Vite on :5173 against the MySQL in `.env` |
| Production-style | `./run.sh` | one process on :8000, built UI |

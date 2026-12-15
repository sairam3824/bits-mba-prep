# BITS Pilani MBA Placement Prep

A student-led placement preparation portal for the BITS Pilani MBA (Analytics) programme. Students practise interview questions, browse curated resources, read interview experiences by company, and see faculty recommendations. Faculty, contributors and admins manage the content.

## Features

- **Question bank**: interview questions with filters for company, topic, domain and difficulty, plus an ideal approach for each.
- **Companies**: company profiles with roles, sector, logos and the interview experiences shared for each company.
- **Interview experiences**: contributors write up their interviews, and admins approve each one before it is published.
- **Resources**: curated study material grouped by subject and source.
- **Faculty recommendations**: faculty post recommended material and advice.
- **Analytics**: charts of the question bank, such as the number of questions per topic (Recharts).
- **AI assistant** (optional): a chat widget backed by Google Gemini.
- **Role-based access**: separate views for `student`, `contributor`, `faculty` and `admin`.
- **Admin panel**: content management, approval of pending submissions, user management and bulk CSV upload.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite 7, Tailwind CSS, lucide-react, Recharts |
| Backend | FastAPI, SQLAlchemy, PyMySQL, Uvicorn (Python 3) |
| Database | MySQL 8, Supabase (optional), or an in-browser test database |
| Deployment | Docker / Docker Compose behind Nginx; Netlify for the frontend only |

## Data modes

Set `VITE_DATA_MODE` in `.env` to choose where the app keeps its data:

| Mode | What it uses | When to use it |
|---|---|---|
| `local` | An in-browser test database with sample data and test logins | Trying the app on a laptop, with no backend |
| `api` | This repository's FastAPI + MySQL backend at `/api` | Production / server |
| `supabase` | A Supabase project (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) | Hosted alternative to the backend |

## Getting started

### Prerequisites

- Node.js 20+ and npm
- Python 3.10+ (only for the backend)
- MySQL 8 (only for `api` mode)

### 1. Configure

```bash
cp .env.example .env
```

`.env.example` documents every setting. Keep `VITE_DATA_MODE=local` to start without a backend.

### 2a. Frontend only, with test data (quickest)

```bash
npm install
npm run dev
```

Open http://localhost:5173. In local mode you can sign in with any of these accounts. The password is not checked.

| Email | Role |
|---|---|
| `admin@test.local` | admin |
| `faculty@test.local` | faculty |
| `contributor@test.local` | contributor |
| `student@test.local` | student |

### 2b. Full stack (FastAPI + MySQL)

Fill in the `DB_*` settings in `.env`, then:

```bash
./run.sh dev   # API on :8000 with reload, Vite with hot reload on :5173
./run.sh       # production-style: builds the UI and serves API + UI on :8000
```

`run.sh` creates `.venv` and installs `backend/requirements.txt` the first time it runs. The tables are created automatically on start-up from `backend/sql/schema.sql`.

Create the first admin account:

```bash
.venv/bin/python backend/manage_users.py add you@example.com --role admin --name "Your Name"
.venv/bin/python backend/manage_users.py list
.venv/bin/python backend/manage_users.py reset-password you@example.com
```

The script asks for the password interactively.

### Optional integrations

| Variable | Purpose |
|---|---|
| `VITE_GEMINI_API_KEY` | Turns on the AI chat assistant. The key ends up in the browser bundle, so use a restricted key. |
| `VITE_LOGO_DEV_TOKEN` | logo.dev publishable token used to fetch company logos during bulk upload. |

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check and build the frontend into `dist/` |
| `npm run preview` | Serve the built frontend |
| `./run.sh [dev]` | Run the backend and frontend together (see above) |

## Project structure

```
.
├── src/                    React frontend
│   ├── components/         Pages and UI (QuestionBank, Companies, AdminPanel, ...)
│   └── lib/                Data layer: localDb, apiDb, supabaseDb, seed data, Gemini client
├── backend/
│   ├── app/                FastAPI app: auth, content, experiences and user routes
│   ├── sql/schema.sql      MySQL schema
│   └── manage_users.py     Command-line account management
├── supabase/schema.sql     Schema for the Supabase mode
├── deployment/             Server setup, deploy/rollback, backups, Nginx and logrotate config
├── Dockerfile
├── docker-compose.yml
└── run.sh                  Local runner
```

## Deployment

The production setup runs one Docker container (FastAPI serving both `/api` and the built React UI) behind Nginx, with MySQL outside the container:

```
Browser ──HTTPS──▶ Nginx ──▶ 127.0.0.1:8001 ──▶ container "mba-prep" ──▶ MySQL 8
```

```bash
docker compose up -d --build
docker compose exec app python backend/manage_users.py add you@example.com --role admin
```

[`deployment/DEPLOYMENT.md`](deployment/DEPLOYMENT.md) covers the full guide: database users, server setup, TLS, deploy and rollback scripts, and the nightly backup and restore tests.

The frontend can also go on Netlify on its own (`netlify.toml`) using `local` or `supabase` mode.

## Contributing

1. Fork the repository and create a branch.
2. Make your changes and run `npm run build` to check that it type-checks and builds.
3. Open a pull request describing the change.

Never commit `.env` or any credentials. It is already listed in `.gitignore`.

## License

Released under the [MIT License](LICENSE).

The BITS Pilani name and logo belong to Birla Institute of Technology and Science, Pilani, and the MIT License does not cover them. This is a student-led project, not an official institute product.

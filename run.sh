#!/usr/bin/env bash
# Run the portal on a laptop.
#   ./run.sh          production-style: one process, API + built UI on :8000 (needs MySQL from .env)
#   ./run.sh dev      API on :8000 + Vite with hot reload on :5173 (set VITE_DATA_MODE=api in .env)
#   npm run dev       frontend only, with the in-browser test database (VITE_DATA_MODE=local)
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -d .venv ]; then
  python3 -m venv .venv
  .venv/bin/pip install -q -r backend/requirements.txt
fi

if [ "${1:-}" = "dev" ]; then
  .venv/bin/python -m uvicorn app.main:app --app-dir backend --port 8000 --reload &
  API=$!
  trap 'kill $API 2>/dev/null || true' EXIT
  VITE_DATA_MODE=api npx vite
else
  # always rebuild: a dist/ left by `npm run build` in local mode would not talk to the API
  [ -d node_modules ] || npm install --no-audit --no-fund
  VITE_DATA_MODE=api npm run build
  exec .venv/bin/python -m uvicorn app.main:app --app-dir backend --port 8000
fi

#!/bin/sh
# Container start-up: create any missing tables once, then hand over to uvicorn.
# Running it here, in one process, stops several workers racing to do it.
# If MySQL is unreachable this exits non-zero and Docker's restart policy retries.
set -e

python -c "import sys; sys.path.insert(0, 'backend'); from app.db import ensure_schema; ensure_schema()"

exec "$@"

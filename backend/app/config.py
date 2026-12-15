"""Settings, read from the environment or the project-root .env."""
import os
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[2]


def _load_dotenv():
    """Read KEY=VALUE lines from the project-root .env. Real environment
    variables win, so `DB_PASSWORD=... ./run.sh` still overrides the file."""
    path = ROOT / ".env"
    if not path.is_file():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, val = line.partition("=")
        os.environ.setdefault(key.strip(), val.strip().strip('"').strip("'"))


_load_dotenv()


def _env(name: str, default: str) -> str:
    """An empty value counts as unset, like ${X:-...} in deployment/lib.sh."""
    return os.getenv(name) or default


DB_USER = _env("DB_USER", "root")
DB_PASSWORD = _env("DB_PASSWORD", "")
DB_HOST = _env("DB_HOST", "127.0.0.1")
DB_PORT = _env("DB_PORT", "3306")
DB_NAME = _env("DB_NAME", "mba_prep")

# quote, not quote_plus: SQLAlchemy decodes with plain unquote
DATABASE_URL = (
    f"mysql+pymysql://{quote(DB_USER, safe='')}:{quote(DB_PASSWORD, safe='')}"
    f"@{DB_HOST}:{DB_PORT}/{DB_NAME}?charset=utf8mb4"
)

# Set by docker-compose.yml to a mounted server directory; unset on a laptop,
# where logs go to the console only.
LOG_DIR = os.getenv("APP_LOG_DIR") or None

# A session ends after this long without a request, or this many hours after
# sign-in, whichever comes first.
SESSION_IDLE_MINUTES = int(_env("SESSION_IDLE_MINUTES", "120"))
SESSION_MAX_HOURS = int(_env("SESSION_MAX_HOURS", "12"))
# this many wrong passwords in a row locks the account for LOGIN_LOCK_MINUTES
LOGIN_MAX_FAILURES = int(_env("LOGIN_MAX_FAILURES", "5"))
LOGIN_LOCK_MINUTES = int(_env("LOGIN_LOCK_MINUTES", "15"))

# only the Vite dev server needs CORS; in production the UI is same-origin
CORS_ORIGINS = [
    o.strip()
    for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if o.strip()
]

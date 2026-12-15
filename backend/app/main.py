import logging
from contextlib import asynccontextmanager
from logging.handlers import WatchedFileHandler
from pathlib import Path
from urllib.parse import urlsplit

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .config import CORS_ORIGINS, LOG_DIR, ROOT
from .db import ensure_schema, q
from .routers import auth as auth_routes, content, experiences, users


def _configure_file_logging():
    """Copy logs into LOG_DIR as well as the console, so they outlive the
    container. WatchedFileHandler: the host's logrotate rotates the file
    (deployment/logrotate/mba-prep) and every worker reopens it."""
    if not LOG_DIR:
        return
    fmt = logging.Formatter("%(asctime)s %(levelname)s %(name)s: %(message)s")
    root = logging.getLogger()
    root.setLevel(logging.INFO)
    if not root.handlers:
        console = logging.StreamHandler()
        console.setFormatter(fmt)
        root.addHandler(console)
    try:
        Path(LOG_DIR).mkdir(parents=True, exist_ok=True)
        handler = WatchedFileHandler(Path(LOG_DIR) / "app.log")
    except OSError as exc:
        logging.getLogger("mba_prep.logging").error("cannot write logs to %s (%s); console only", LOG_DIR, exc)
        return
    handler.setFormatter(fmt)
    for name in ("", "uvicorn", "uvicorn.access"):
        logging.getLogger(name).addHandler(handler)


_configure_file_logging()


@asynccontextmanager
async def lifespan(_app):
    ensure_schema()
    yield


app = FastAPI(title="BITS Pilani MBA Placement Prep", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _origin(url: str) -> str:
    u = urlsplit(url)
    port = u.port or {"http": 80, "https": 443}.get(u.scheme)
    return f"{u.scheme}://{(u.hostname or '').lower()}:{port}"


@app.middleware("http")
async def same_origin_writes(request: Request, call_next):
    """Refuse a state-changing API request sent from another website (a second
    lock behind the SameSite=Lax session cookie)."""
    if request.method not in ("GET", "HEAD", "OPTIONS") and request.url.path.startswith("/api/"):
        origin = request.headers.get("origin")
        own = f"{request.url.scheme}://{request.headers.get('host', '')}"
        allowed = {_origin(own)} | {_origin(o) for o in CORS_ORIGINS}
        if origin and _origin(origin) not in allowed:
            return JSONResponse({"detail": "Cross-site request refused."}, status_code=403)
    return await call_next(request)


app.include_router(auth_routes.router)
app.include_router(content.router)
app.include_router(experiences.router)
app.include_router(users.router)


@app.get("/api/health")
def health():
    """Docker's health check and deploy.sh poll this. 503 when MySQL is unreachable."""
    try:
        counts = q("SELECT (SELECT COUNT(*) FROM company) AS companies, (SELECT COUNT(*) FROM question) AS questions")[0]
    except Exception as exc:  # any driver error means the same thing here
        logging.getLogger("mba_prep.health").warning("database check failed: %s", exc)
        return JSONResponse({"status": "error", "database": "unreachable"}, status_code=503)
    return {"status": "ok", "database": "ok", **counts}


# Serve the built React app when present, so one process runs in production.
# In the image it sits at /app/frontend/dist; on a laptop, at the project's dist/.
DIST = next((p for p in (ROOT / "frontend" / "dist", ROOT / "dist") if p.is_dir()), None)
if DIST:
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{full_path:path}")
    def spa(full_path: str):
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(404, "Not found")
        if full_path:
            candidate = (DIST / full_path).resolve()
            if candidate.is_relative_to(DIST.resolve()) and candidate.is_file():
                return FileResponse(candidate)
        return FileResponse(DIST / "index.html")

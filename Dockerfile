# BITS Pilani MBA Placement Prep -- application image.
#
# Holds the code and its dependencies only. The MySQL database, logs and
# backups all live outside the container (see docker-compose.yml), so the image
# can be rebuilt or replaced without touching any data.

# ---- stage 1: build the React bundle -------------------------------------
FROM node:22-alpine AS frontend
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html vite.config.ts tsconfig.json tailwind.config.js postcss.config.js ./
COPY public/ public/
COPY src/ src/
# The server build talks to the backend in this image, never to the browser-only
# test database. A Gemini key, if given, ends up in the public JS bundle.
ARG VITE_GEMINI_API_KEY=""
ENV VITE_DATA_MODE=api \
    VITE_GEMINI_API_KEY=${VITE_GEMINI_API_KEY}
RUN npm run build

# ---- stage 2: the runtime -------------------------------------------------
FROM python:3.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    WEB_CONCURRENCY=2

WORKDIR /app

COPY backend/requirements.txt backend/requirements.txt
RUN pip install -r backend/requirements.txt

COPY backend/ backend/
COPY --from=frontend /build/dist frontend/dist
COPY deployment/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

# Fixed UID so the server administrator can chown the mounted log directory to it.
ARG APP_UID=10002
RUN useradd --uid "${APP_UID}" --no-create-home --shell /usr/sbin/nologin mbaprep \
 && mkdir -p /logs \
 && chown mbaprep /logs \
 && chmod 755 /usr/local/bin/docker-entrypoint.sh
USER mbaprep

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=4)" || exit 1

ENTRYPOINT ["docker-entrypoint.sh"]
# --proxy-headers: Nginx terminates TLS and forwards the original scheme/client IP.
CMD ["uvicorn", "app.main:app", "--app-dir", "backend", "--host", "0.0.0.0", "--port", "8000", \
     "--proxy-headers", "--forwarded-allow-ips", "*"]

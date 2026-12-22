# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS web
WORKDIR /src/apps/web
COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci
COPY apps/web/ ./
RUN npm run build

FROM rust:1-bookworm AS api
WORKDIR /src
COPY Cargo.toml Cargo.lock ./
COPY apps/api ./apps/api
RUN cargo build --release --locked -p bao-api

FROM debian:bookworm-slim AS runtime
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    nginx \
    python3 \
    supervisor \
  && rm -rf /var/lib/apt/lists/* \
  && rm -f /etc/nginx/sites-enabled/default \
  && useradd --system --uid 10001 --home-dir /data --shell /usr/sbin/nologin bao \
  && mkdir -p /data /backups \
  && chown -R bao:bao /data /backups

COPY --from=web /src/apps/web/dist/ /usr/share/nginx/html/
COPY --from=api /src/target/release/bao-api /usr/local/bin/bao-api
COPY tools/backup.py deploy/daily_backup.py /opt/bao/
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/supervisord.conf /etc/supervisor/supervisord.conf

EXPOSE 80
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1/health || exit 1

CMD ["supervisord", "-c", "/etc/supervisor/supervisord.conf"]

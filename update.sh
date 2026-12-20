#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
test -s .env && test -s docker-compose.yml || { echo "Missing .env or docker-compose.yml. Restore the installation first." >&2; exit 1; }
docker compose config --quiet
docker compose pull --policy "${BAO_PULL_POLICY:-always}"
docker compose up -d --pull never --wait --wait-timeout 120
docker compose exec -T bao curl -fsS http://127.0.0.1/health >/dev/null
echo "BAO is healthy. Existing .env and database volume retained."

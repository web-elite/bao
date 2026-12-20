#!/usr/bin/env sh
# Pull the newest image and recreate the container.
# The bao-data volume is kept. Never passes -v.
set -eu

cd "$(dirname "$0")"

if docker compose version >/dev/null 2>&1; then
  compose="docker compose"
elif command -v docker-compose >/dev/null 2>&1; then
  compose="docker-compose"
else
  echo "Docker Compose was not found." >&2
  exit 1
fi

$compose pull
$compose up -d --remove-orphans
echo "BAO updated. Data in volume bao-data was kept."

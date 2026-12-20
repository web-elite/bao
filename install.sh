#!/usr/bin/env bash
# Interactive installer for a Linux server with Docker Compose v2.
set -euo pipefail
umask 077
die() { printf '%s\n' "$*" >&2; exit 1; }
for tool in docker curl openssl; do
  command -v "$tool" >/dev/null || die "Missing prerequisite: $tool"
done
docker info >/dev/null || die "Cannot connect to Docker. Check permissions and the Docker service."
docker compose version >/dev/null || die "Docker Compose v2 is required."
docker compose up --help | grep -- '--wait-timeout' >/dev/null || die "Update Docker Compose for --wait-timeout support."

dir=${BAO_DIR:-/opt/bao}
proxy=${BAO_PROXY:-caddy}
case "$proxy" in caddy|external) ;; *) die "Use BAO_PROXY=caddy or external." ;; esac
[[ "$dir" = /* && "$dir" != / ]] || die "BAO_DIR must be an absolute installation directory."
mkdir -p "$dir"
cd "$dir"
for file in .env docker-compose.yml docker-compose.override.yml Caddyfile update.sh; do
  [[ ! -e "$file" && ! -L "$file" ]] || die "Existing installation or file: $dir/$file. Use $dir/update.sh instead."
done
if docker volume inspect bao-data >/dev/null 2>&1 || docker container inspect bao >/dev/null 2>&1; then
  die "Existing BAO data or container found. Restore the original .env and run update.sh."
fi
read -r -p "دامنه بائو (مثلاً bao.example.com): " domain || die "A domain is required."
domain=${domain#https://}
domain=${domain%/}
domain=${domain,,}
[[ ${#domain} -le 253 && "$domain" =~ ^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])?$ ]] || die "Invalid domain. Enter a DNS name without port or path."

tmp=$(mktemp -d .bao-install.XXXXXXXX)
trap 'rm -rf -- "$tmp"' EXIT
for file in docker-compose.yml update.sh; do
  if [[ -n ${BAO_SOURCE_DIR:-} ]]; then
    cp "$BAO_SOURCE_DIR/$file" "$tmp/$file"
  else
    curl -fsSL --proto '=https' --retry 3 "https://raw.githubusercontent.com/web-elite/bao/main/$file" -o "$tmp/$file"
  fi
done
token=$(openssl rand -hex 32)
key=$(openssl rand -base64 32)
[[ ${#token} = 64 && ${#key} = 44 ]] || die "Key generation failed."
cat > "$tmp/.env" <<ENV
BAO_HTTP_PORT=127.0.0.1:8080
BAO_VERSION=latest
BAO_ORIGINS=https://$domain
BAO_SECURE_COOKIE=true
BAO_ADMIN_TOKEN=$token
BAO_SETTINGS_KEY=$key
BAO_DAILY_LIMIT=1000
ENV
if [[ "$proxy" = caddy ]]; then
  printf '%s {\n  reverse_proxy bao:80\n}\n' "$domain" > "$tmp/Caddyfile"
  cat > "$tmp/docker-compose.override.yml" <<'COMPOSE'
services:
  caddy:
    image: caddy:2-alpine
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy-data:/data
      - caddy-config:/config
    depends_on:
      bao:
        condition: service_healthy
volumes:
  caddy-data:
  caddy-config:
COMPOSE
fi
chmod 600 "$tmp/.env"
chmod 700 "$tmp/update.sh"
(cd "$tmp" && docker compose config --quiet)
mv "$tmp/.env" .
mv "$tmp"/* .
printf 'Settings saved in %s/.env. Keep a private backup.\n' "$dir"
if [[ -t 1 ]]; then printf 'Admin token: %s\n' "$token"; fi
./update.sh
printf 'Admin: https://%s/admin\nGoogle callback: https://%s/auth/google/callback\n' "$domain" "$domain"
if [[ "$proxy" = external ]]; then
  echo "Configure your HTTPS reverse proxy to http://127.0.0.1:8080."
else
  echo "Caddy requests TLS automatically. Check DNS and inbound ports 80/443."
fi

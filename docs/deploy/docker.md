# Docker deployment

The repository builds one image with the web client, the Rust API and Nginx.
GitHub Actions publishes it to GitHub Container Registry (GHCR) on every push
to `main` and on version tags.

- Image: `ghcr.io/web-elite/bao:latest`
- Data: SQLite file `/data/bao.sqlite` inside the named volume `bao-data`
- Container port: `80` (web and `/api` proxy); host port is set in `.env`

## Quick install on Linux x86-64

Use a server with Bash, curl, OpenSSL and a running Docker Engine with a current
Compose v2 plugin. Point the domain's DNS at the server first. For automatic
HTTPS, make ports 80 and 443 available to Caddy. Review [install.sh](../../install.sh)
before running it as root.

```bash
sudo bash -c "$(curl -fsSL https://raw.githubusercontent.com/web-elite/bao/main/install.sh)"
```

If aaPanel, Nginx or another proxy already handles HTTPS, run this instead:

```bash
sudo BAO_PROXY=external bash -c "$(curl -fsSL https://raw.githubusercontent.com/web-elite/bao/main/install.sh)"
```

Enter just the domain. The installer binds BAO to 127.0.0.1:8080, sets the HTTPS
origin and secure cookies, creates independent random admin and encryption keys
and keeps them in /opt/bao/.env with mode 600. Save a private backup. The admin
token is printed only on a terminal. Find it again with
`sudo grep '^BAO_ADMIN_TOKEN=' /opt/bao/.env`. Never share this output.
Set third-party credentials and models in /admin. In external proxy mode route
the domain to http://127.0.0.1:8080 as described below. Automatic mode uses
a Compose override with persistent Caddy certificate storage.

Update an installed copy with `sudo /opt/bao/update.sh`. This pulls and starts
the images, waits for health and keeps local configuration, keys and volumes.
For older manual installations without update.sh, run
`cd /opt/bao && sudo docker compose pull && sudo docker compose up -d --wait`.
The installer refuses to overwrite an existing deployment. If the first startup
fails after files were saved, correct the error and run the update command.


## 1. First push and image build

Push the repository to GitHub. Open the **Actions** tab and wait for
**Docker image** to finish.

Then open the package page (GitHub profile or organization → **Packages** →
`bao` → **Package settings**) and set its visibility to **Public** for the
simplest server install. If you keep it private, log in on the server:

```sh
docker login ghcr.io -u <github-username>
# Password: a GitHub token with read:packages
```

## 2. Install on the server

```sh
mkdir -p /opt/bao && cd /opt/bao
curl -fsSLO https://raw.githubusercontent.com/web-elite/bao/main/docker-compose.yml
curl -fsSL https://raw.githubusercontent.com/web-elite/bao/main/.env.example -o .env
chmod 600 .env
```

Edit `.env`:

- Set `BAO_ORIGINS` to the exact public URL, for example
  `https://bao.example.com` (no trailing slash).
- Set `BAO_SECURE_COOKIE=true` when you use HTTPS.
- Generate `BAO_ADMIN_TOKEN` and `BAO_SETTINGS_KEY` separately with
  `openssl rand -base64 32`. Back up `BAO_SETTINGS_KEY`.
- Set `DARICHEAI_BASE_URL`, `DARICHEAI_API_KEY` and `BAO_MODELS`, or leave them
  empty and enter them later in `/admin`.

Start:

```sh
docker compose up -d
docker compose ps
curl -fsS http://127.0.0.1:8080/health
```

In aaPanel, open **Docker → Compose**. Add a project whose compose file is
`/opt/bao/docker-compose.yml`. Keep `.env` in the same folder as the compose
file. The project should become healthy and stay running.

## 3. Domain and HTTPS in aaPanel

1. Create the website for your domain in aaPanel and issue an SSL certificate.
2. Add a reverse proxy to `http://127.0.0.1:8080`.
3. In the site Nginx config, turn off buffering so streamed replies arrive:

```nginx
client_max_body_size 4m;
proxy_buffering off;
proxy_cache off;
proxy_read_timeout 300s;
```

4. Set `BAO_ORIGINS=https://your-domain.com` and `BAO_SECURE_COOKIE=true` in
   `.env`, then apply:

```sh
cd /opt/bao
docker compose up -d
```

Do not open the internal port `8180`. Only container port `80` is published.

## 4. Update without losing data

The database is stored in the Docker named volume `bao-data`. Replacing or
recreating the container does not touch this volume.

From SSH:

```sh
cd /opt/bao
./update.sh
```

`update.sh` pulls the newest `latest` image, recreates the container and keeps
the volume. To pin a version, set `BAO_VERSION=<version-tag>` in `.env` and run
the same script.

In aaPanel, use the Compose project's **Update** / **Rebuild** button after the
new image is pulled (or run `update.sh` once). Data stays in `bao-data`.

Never run `docker compose down -v`: the `-v` flag deletes the volume and all
user data.

## 5. Backup and restore

### Daily Docker snapshots

The current Compose file mounts the dedicated `bao-backups` volume.
For the default Docker SQLite database, the backup process checks every 15
minutes, writes the first successful snapshot of each UTC day, and keeps
seven days of dated snapshots in `/backups/daily`. Temporary chats are
removed before the snapshot is published. The process does not export
the settings key. Store a separate protected copy of the matching .env,
and transfer encrypted snapshots off the host. A local volume cannot
protect against host loss. Monitor free space and supervisor logs.
Set BAO_DAILY_BACKUP=false in .env to disable automated snapshots.

Existing installations retain their original Compose file during updates.
Merge the new environment variable and volume entries into that file before
updating if you want to enable automatic backups. Verify the result with
`docker compose exec -T bao ls -l /backups/daily`. Use `docker cp` to
extract a specific snapshot into a private directory on the host.

### Online SQLite snapshots

With Python 3.9+ on the Linux Docker host, copy [backup.py](../../tools/backup.py)
to /opt/bao/tools/backup.py. Create a private directory with
`install -d -m 700 /var/backups/bao`. For a local Docker volume, this example
root crontab runs at 03:15 server time:

```cron
15 3 * * * mountpoint=$(docker volume inspect -f '{{.Mountpoint}}' bao-data) && /usr/bin/python3 /opt/bao/tools/backup.py "$mountpoint/bao.sqlite" "/var/backups/bao/bao-$(date +\%F-\%H\%M).sqlite"
```

Test the command manually first (remove the backslashes before percent signs
outside cron). Monitor job failures and available space. The helper uses the
SQLite online backup API, checks integrity and foreign keys, and publishes by
hard link to a new filename only. Use a destination filesystem supporting hard
links. Copies contain private data. Encrypt and rotate them off-host and keep
the matching settings key separately in a secret store.

Restore with `python3 tools/backup.py snapshot.sqlite isolated/bao.sqlite`
into a fresh private directory. Use an isolated instance with the matching
BAO_SETTINGS_KEY. Never point a restore at the running volume.
For a synthetic drill from the repository root, run `cargo build --locked`
then `python -B tools/restore_drill.py`. This checks account login, the
conversation list, memory and encrypted settings on a second SQLite database.

### Offline volume backup

Backup the database and `.env`:

```sh
cd /opt/bao
docker compose stop bao
docker run --rm -v bao-data:/data -v "$PWD:/backup" debian:bookworm-slim \
  tar czf /backup/bao-data-$(date +%F).tgz -C /data .
docker compose start bao
cp .env backup-env-$(date +%F).txt
```

Stopping the container for a moment makes the SQLite copy complete, including
its WAL file. Keep backups and the `.env` file (especially `BAO_SETTINGS_KEY`)
in a safe place.

Restore the archive:

```sh
cd /opt/bao
docker compose down
docker run --rm -v bao-data:/data -v "$PWD:/backup" debian:bookworm-slim \
  sh -c 'tar xzf /backup/bao-data-YYYY-MM-DD.tgz -C /data'
docker compose up -d
```

## 6. PostgreSQL (optional)

For larger deployments use a managed PostgreSQL instance and create its
database. Then in `.env` set:

```dotenv
DATABASE_URL=postgres://user:password@host:5432/bao
```

Remove the `DATABASE_URL` override from `docker-compose.yml` (or set it in the
service `environment`) and recreate the container: `docker compose up -d`.
Back up PostgreSQL with its normal tools.

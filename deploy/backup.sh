#!/usr/bin/env bash
# Daily backup of the ChirpStack database and the Kisan Mitra readings. Run from the deploy folder, e.g. from cron.
# Copy the backups folder off this server too: a backup on the same disk does not survive the disk.
set -euo pipefail
cd "$(dirname "$0")"
out="backups/$(date +%F)"
mkdir -p "$out"
docker compose exec -T postgres pg_dump -U chirpstack chirpstack | gzip > "$out/chirpstack.sql.gz"
docker compose cp km-backend:/app/data "$out/km-data"
find backups -mindepth 1 -maxdepth 1 -type d -mtime +14 -exec rm -rf {} +
echo "Backup written to $out"

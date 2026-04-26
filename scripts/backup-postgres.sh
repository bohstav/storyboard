#!/usr/bin/env bash
set -euo pipefail

# Nightly Postgres backup → MinIO (storyboard-backups bucket).
# Run via cron: 0 2 * * * /path/to/backup-postgres.sh
#
# Required env vars (or defaults from docker-compose):
#   PGHOST, PGUSER, PGDATABASE, PGPASSWORD
#   MINIO_ENDPOINT, MINIO_ACCESS_KEY, MINIO_SECRET_KEY
#   BACKUP_BUCKET (default: storyboard-backups)
#   BACKUP_RETENTION_DAYS (default: 30)

PGHOST="${PGHOST:-postgres}"
PGUSER="${PGUSER:-storyboard}"
PGDATABASE="${PGDATABASE:-storyboard}"
export PGPASSWORD="${PGPASSWORD:-storyboard}"

MINIO_ENDPOINT="${MINIO_ENDPOINT:-http://minio:9000}"
MINIO_ACCESS_KEY="${MINIO_ACCESS_KEY:-minioadmin}"
MINIO_SECRET_KEY="${MINIO_SECRET_KEY:-minioadmin}"
BACKUP_BUCKET="${BACKUP_BUCKET:-storyboard-backups}"
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"

TIMESTAMP=$(date -u +%Y%m%d_%H%M%S)
DUMP_FILE="/tmp/storyboard_${TIMESTAMP}.sql.gz"

echo "[backup] Starting Postgres dump at $(date -u +%Y-%m-%dT%H:%M:%SZ)"

pg_dump -h "$PGHOST" -U "$PGUSER" -d "$PGDATABASE" \
  --no-owner --no-privileges --format=plain | gzip > "$DUMP_FILE"

DUMP_SIZE=$(stat -c%s "$DUMP_FILE" 2>/dev/null || stat -f%z "$DUMP_FILE")
echo "[backup] Dump created: ${DUMP_FILE} (${DUMP_SIZE} bytes)"

# Configure mc alias
mc alias set backup "$MINIO_ENDPOINT" "$MINIO_ACCESS_KEY" "$MINIO_SECRET_KEY" --api S3v4 2>/dev/null

# Create bucket if it doesn't exist
mc mb --ignore-existing "backup/${BACKUP_BUCKET}" 2>/dev/null

# Upload
OBJECT_KEY="postgres/${TIMESTAMP}.sql.gz"
mc cp "$DUMP_FILE" "backup/${BACKUP_BUCKET}/${OBJECT_KEY}"
echo "[backup] Uploaded to ${BACKUP_BUCKET}/${OBJECT_KEY}"

# Clean up local file
rm -f "$DUMP_FILE"

# Remove backups older than retention period
CUTOFF_DATE=$(date -u -d "-${BACKUP_RETENTION_DAYS} days" +%Y%m%d 2>/dev/null || \
  date -u -v-${BACKUP_RETENTION_DAYS}d +%Y%m%d)

echo "[backup] Pruning backups older than ${CUTOFF_DATE} (${BACKUP_RETENTION_DAYS} days)"
mc ls "backup/${BACKUP_BUCKET}/postgres/" --json 2>/dev/null | \
  jq -r '.key // empty' | while read -r key; do
    FILE_DATE=$(echo "$key" | grep -oP '^\d{8}' || true)
    if [ -n "$FILE_DATE" ] && [ "$FILE_DATE" -lt "$CUTOFF_DATE" ]; then
      mc rm "backup/${BACKUP_BUCKET}/postgres/${key}" && \
        echo "[backup] Pruned old backup: ${key}"
    fi
  done

echo "[backup] Complete at $(date -u +%Y-%m-%dT%H:%M:%SZ)"

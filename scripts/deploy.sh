#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

cd "$PROJECT_DIR"

echo "=== StoryBoard Deploy ==="
echo "Project dir: $PROJECT_DIR"

if ! command -v docker &>/dev/null; then
  echo "ERROR: docker not found. Install Docker first."
  exit 1
fi

if ! docker compose version &>/dev/null && ! docker-compose version &>/dev/null; then
  echo "ERROR: docker compose not found."
  exit 1
fi

COMPOSE_CMD="docker compose"
if ! docker compose version &>/dev/null; then
  COMPOSE_CMD="docker-compose"
fi

if [ ! -f .env.production ]; then
  echo "ERROR: .env.production not found. Copy .env.production.example and fill in values."
  exit 1
fi

echo "Building and starting services..."
$COMPOSE_CMD --env-file .env.production build
$COMPOSE_CMD --env-file .env.production up -d

echo "Waiting for services to be healthy..."
sleep 10

echo "Running database migrations..."
$COMPOSE_CMD --env-file .env.production exec -T app node -e "
const { execSync } = require('child_process');
try { execSync('npx drizzle-kit push', { stdio: 'inherit' }); }
catch(e) { console.error('Migration failed:', e.message); process.exit(1); }
"

echo "Initializing MinIO bucket..."
$COMPOSE_CMD --env-file .env.production exec -T app node --import tsx scripts/init-minio.ts || echo "MinIO init skipped (may already be initialized)"

echo ""
echo "=== Deploy Complete ==="
echo "App: https://storyboard.symadmin.info"
echo ""
echo "Check status: $COMPOSE_CMD ps"
echo "View logs:    $COMPOSE_CMD logs -f app"

#!/usr/bin/env bash
# Recreate the API and web containers. Prefers GHCR pull; falls back to a
# local build. Called from GitHub Actions after the image publish, or
# manually on the VPS.
set -euo pipefail
cd "$(dirname "$0")"

if [[ ! -f .env.prod ]]; then
  echo "Missing .env.prod — copy from .env.prod.example and fill secrets" >&2
  exit 1
fi

# The browser profile mount must exist before compose starts the container.
mkdir -p data/waze-profile

PULL_OK=1
docker compose -f docker-compose.prod.yml --env-file .env.prod pull api web || PULL_OK=0
if [[ "$PULL_OK" == "1" ]]; then
  echo "==> Using pulled images"
else
  echo "==> Pull failed — building locally"
  docker compose -f docker-compose.prod.yml --env-file .env.prod build api web
fi

echo "==> Recreate stack"
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --remove-orphans --wait

echo "==> Prune dangling images"
docker image prune -f >/dev/null || true

echo "==> Status"
docker compose -f docker-compose.prod.yml --env-file .env.prod ps
echo "DEPLOY_OK"

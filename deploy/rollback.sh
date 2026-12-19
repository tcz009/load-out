#!/usr/bin/env bash
# Roll the LOAD OUT container back to an image already present on the NAS.
# Usage: ./deploy/rollback.sh load-out:v1.0.0
set -Eeuo pipefail
TARGET="${1:?pass an image tag such as load-out:v1.0.0}"
PORT="${LOAD_OUT_PORT:-8115}"
if ! docker image inspect "$TARGET" >/dev/null 2>&1; then
  echo "Image not found locally: $TARGET" >&2
  exit 1
fi
docker tag "$TARGET" load-out:latest
docker compose up -d --no-build
for _ in $(seq 1 25); do
  if curl -fsS --max-time 2 "http://127.0.0.1:${PORT}/healthz" 2>/dev/null | grep -q '"ok":true'; then
    echo "Rolled back to $TARGET"
    docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.version"}}' "$TARGET" | sed 's/^/version: /'
    exit 0
  fi
  sleep 1
done
echo "Health did not return after rollback to $TARGET" >&2
exit 1

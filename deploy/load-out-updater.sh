#!/usr/bin/env bash
# Pull-based auto-updater for the LOAD OUT static game on the NAS.
# Installed as /opt/load-out/deploy/load-out-updater.sh and run by systemd every two minutes.
set -Eeuo pipefail
umask 022

REPO_DIR="${LOAD_OUT_DIR:-/opt/load-out}"
PORT="${LOAD_OUT_PORT:-8115}"
STATUS_DIR="$REPO_DIR/.deploy"
LOG="$STATUS_DIR/updater.log"
LOCK="/var/lock/load-out-updater.lock"
mkdir -p "$STATUS_DIR"

exec 9>"$LOCK"
flock -n 9 || exit 0

log() {
  printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*" >> "$LOG"
}

cd "$REPO_DIR"
if ! git fetch --quiet --depth=1 origin main; then
  log "git fetch failed; continuing with the current image"
  exit 0
fi
REMOTE="$(git rev-parse FETCH_HEAD)"
LOCAL="$(git rev-parse HEAD)"
if [ "$REMOTE" = "$LOCAL" ]; then
  exit 0
fi

if [ -n "$(git status --porcelain)" ]; then
  log "worktree is dirty; refusing to update"
  exit 1
fi

NEW_VERSION="$(git show "$REMOTE:VERSION" | tr -d '[:space:]')"
if ! printf '%s' "$NEW_VERSION" | grep -qE '^[0-9]+\.[0-9]+\.[0-9]+$'; then
  log "invalid VERSION at $REMOTE; refusing to update"
  exit 1
fi

PREV_ID="$(docker inspect --format '{{.Image}}' load-out 2>/dev/null || true)"
git reset --hard "$REMOTE" >/dev/null
log "updating $LOCAL -> $REMOTE (v$NEW_VERSION)"

if ! docker build \
  --label "org.opencontainers.image.title=LOAD OUT – Event Crew Simulator" \
  --label "org.opencontainers.image.version=$NEW_VERSION" \
  --label "org.opencontainers.image.revision=$REMOTE" \
  -t "load-out:v$NEW_VERSION" -t load-out:latest . >>"$LOG" 2>&1; then
  log "docker build failed; leaving the current container alone"
  exit 1
fi

if ! docker compose up -d --no-build >>"$LOG" 2>&1; then
  log "docker compose up failed; rolling back"
  if [ -n "$PREV_ID" ]; then
    docker tag "$PREV_ID" load-out:latest
    docker compose up -d --no-build >>"$LOG" 2>&1 || true
  fi
  exit 1
fi

HEALTHY=0
for _ in $(seq 1 25); do
  if curl -fsS --max-time 2 "http://127.0.0.1:${PORT}/healthz" 2>/dev/null | grep -q '"ok":true'; then
    HEALTHY=1
    break
  fi
  sleep 1
done

if [ "$HEALTHY" != 1 ]; then
  log "health check failed; rolling back"
  if [ -n "$PREV_ID" ]; then
    docker tag "$PREV_ID" load-out:latest
    docker compose up -d --no-build >>"$LOG" 2>&1 || true
  fi
  exit 1
fi

printf '{"service":"load-out","version":"%s","commit":"%s","deployedAt":"%s","url":"http://127.0.0.1:%s"}\n' \
  "$NEW_VERSION" "$REMOTE" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$PORT" > "$STATUS_DIR/status.json"
log "healthy: v$NEW_VERSION is live"

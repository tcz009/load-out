#!/usr/bin/env bash
# Pull-based auto-updater for the LOAD OUT static game on the NAS.
# Installed at /opt/load-out/deploy/load-out-updater.sh and run by systemd every two minutes.
# It only deploys an exact main commit after its CI workflow has succeeded.
set -Eeuo pipefail
umask 022

REPO_DIR="${LOAD_OUT_DIR:-/opt/load-out}"
PORT="${LOAD_OUT_PORT:-8115}"
REPO_SLUG="tcz009/load-out"
STATUS_DIR="$REPO_DIR/.deploy"
LOG="$STATUS_DIR/updater.log"
LOCK="/var/lock/load-out-updater.lock"
mkdir -p "$STATUS_DIR"

exec 9>"$LOCK"
flock -n 9 || exit 0

log() {
  printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*" >> "$LOG"
}

write_status() {
  python3 - "$STATUS_DIR/status.json" "$@" <<'PY'
import datetime
import json
import sys
path, state, version, commit, message = sys.argv[1:6]
payload = {
    "service": "load-out",
    "status": state,
    "version": version,
    "commit": commit,
    "updatedAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    "message": message,
}
with open(path, "w", encoding="utf-8") as handle:
    json.dump(payload, handle, ensure_ascii=False)
    handle.write("\n")
PY
}

rollback() {
  local prev_ref="$1"
  local prev_id="$2"
  git reset --hard "$prev_ref" >/dev/null 2>&1 || true
  if [ -n "$prev_id" ]; then
    docker tag "$prev_id" load-out:latest
    docker compose up -d --no-build >>"$LOG" 2>&1 || true
  fi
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
PREV_VERSION="$(git show "$LOCAL:VERSION" 2>/dev/null | tr -d '[:space:]' || printf 'unknown')"

# Production only receives a commit after the CI workflow has succeeded for that exact SHA.
CI_FILE="$STATUS_DIR/ci-last.json"
if ! curl -fsS --max-time 15 -H 'Accept: application/vnd.github+json' \
  "https://api.github.com/repos/${REPO_SLUG}/actions/workflows/ci.yml/runs?head_sha=${REMOTE}&event=push&branch=main&per_page=20" \
  -o "$CI_FILE.tmp"; then
  rm -f "$CI_FILE.tmp"
  echo "$REMOTE:unavailable" > "$STATUS_DIR/ci-note"
  log "CI status unavailable for $REMOTE; waiting"
  write_status waiting "$PREV_VERSION" "$LOCAL" "CI status unavailable"
  exit 0
fi
mv "$CI_FILE.tmp" "$CI_FILE"
CI_STATE="$(python3 - "$CI_FILE" "$REMOTE" <<'PY'
import json
import sys
try:
    data = json.load(open(sys.argv[1], encoding="utf-8"))
    runs = [run for run in data.get("workflow_runs", []) if run.get("head_sha") == sys.argv[2] and run.get("head_branch") == "main" and run.get("event") == "push"]
    if any(run.get("status") == "completed" and run.get("conclusion") == "success" for run in runs):
        print("success")
    elif any(run.get("status") in ("queued", "in_progress", "waiting", "requested", "pending") for run in runs):
        print("pending")
    else:
        print("missing")
except Exception:
    print("unavailable")
PY
)"
CI_NOTE="$REMOTE:$CI_STATE"
if [ "$(cat "$STATUS_DIR/ci-note" 2>/dev/null || true)" != "$CI_NOTE" ]; then
  echo "$CI_NOTE" > "$STATUS_DIR/ci-note"
  log "CI state for $REMOTE: $CI_STATE"
fi
if [ "$CI_STATE" != "success" ]; then
  write_status waiting "$NEW_VERSION" "$REMOTE" "Waiting for CI ($CI_STATE)"
  exit 0
fi

PREV_ID="$(docker inspect --format '{{.Image}}' load-out 2>/dev/null || true)"
git reset --hard "$REMOTE" >/dev/null
log "updating $LOCAL -> $REMOTE (v$NEW_VERSION)"

BUILD_ARGS=(
  --label "org.opencontainers.image.title=LOAD OUT – Event Crew Simulator"
  --label "org.opencontainers.image.version=$NEW_VERSION"
  --label "org.opencontainers.image.revision=$REMOTE"
  -t "load-out:v$NEW_VERSION" -t load-out:latest
)
if ! docker build "${BUILD_ARGS[@]}" . >>"$LOG" 2>&1; then
  # A cached npm layer can survive normal invalidation with a missing optional
  # native binding (seen on Alpine with Rolldown). Retry once from a clean build.
  log "docker build failed; retrying once with --no-cache"
  if ! docker build --no-cache "${BUILD_ARGS[@]}" . >>"$LOG" 2>&1; then
    log "docker build failed after no-cache retry; restoring the previous checkout and container"
    git reset --hard "$LOCAL" >/dev/null 2>&1 || true
    write_status failed "$PREV_VERSION" "$LOCAL" "docker build failed for $REMOTE"
    exit 1
  fi
fi

if ! docker compose up -d --no-build >>"$LOG" 2>&1; then
  log "docker compose up failed; rolling back"
  rollback "$LOCAL" "$PREV_ID"
  write_status failed "$PREV_VERSION" "$LOCAL" "compose failed for $REMOTE; previous image restored"
  exit 1
fi

HEALTHY=0
for _ in $(seq 1 25); do
  HEALTH="$(curl -fsS --max-time 2 "http://127.0.0.1:${PORT}/healthz" 2>/dev/null || true)"
  SERVED_VERSION="$(curl -fsS --max-time 2 "http://127.0.0.1:${PORT}/version.json" 2>/dev/null | python3 -c 'import json,sys; print(json.load(sys.stdin).get("version", ""))' 2>/dev/null || true)"
  INDEX_HTML="$(curl -fsS --max-time 2 "http://127.0.0.1:${PORT}/" 2>/dev/null || true)"
  ASSET="$(printf '%s' "$INDEX_HTML" | grep -oE 'assets/index-[A-Za-z0-9_-]+\.js' | head -1 || true)"
  ASSET_OK=0
  if [ -n "$ASSET" ] && curl -fsS --max-time 3 "http://127.0.0.1:${PORT}/$ASSET" -o /dev/null 2>/dev/null; then
    ASSET_OK=1
  fi
  if printf '%s' "$HEALTH" | grep -q '"ok":true' && [ "$SERVED_VERSION" = "$NEW_VERSION" ] && [ "$ASSET_OK" = 1 ]; then
    HEALTHY=1
    break
  fi
  sleep 1
done

if [ "$HEALTHY" != 1 ]; then
  log "health/version/asset check failed; rolling back the previous image"
  rollback "$LOCAL" "$PREV_ID"
  write_status failed "$PREV_VERSION" "$LOCAL" "health check failed for $REMOTE; previous image restored"
  exit 1
fi

write_status success "$NEW_VERSION" "$REMOTE" "healthy; CI green"
log "healthy: v$NEW_VERSION is live from $REMOTE"

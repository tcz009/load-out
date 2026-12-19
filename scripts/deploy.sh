#!/usr/bin/env bash
# Deploy LOAD OUT to the NAS by pulling the pushed main branch and rebuilding its Docker image.
#
# Requirements:
#   HOST=<nas> SSH_KEY=<key> ./scripts/deploy.sh
# Optional:
#   INSTALL_UPDATER=1  install/refresh the systemd auto-update units
#   ENABLE_TAILSCALE=1 add the HTTPS tailnet Serve mapping on port 9481
#   SKIP_PUSH=1        deploy current origin/main without pushing
set -Eeuo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
: "${HOST:?set HOST to the NAS address}"
: "${SSH_KEY:?set SSH_KEY to the SSH private key}"
[ -r "$SSH_KEY" ] || { echo "SSH_KEY is not readable: $SSH_KEY" >&2; exit 1; }

APP_PORT="${LOAD_OUT_PORT:-8115}"
TAILSCALE_PORT="${TAILSCALE_PORT:-9481}"
SSH=(ssh -i "$SSH_KEY" -o BatchMode=yes -o ConnectTimeout=10 "root@$HOST")

say() { printf '\n== %s\n' "$*"; }

say "local checks"
npm run check
npm run version:check

if [ "${SKIP_PUSH:-0}" != 1 ]; then
  if [ -n "$(git status --porcelain)" ]; then
    echo "Working tree is dirty. Commit before deploying." >&2
    exit 1
  fi
  say "push main"
  git push origin main
fi

say "sync the NAS checkout"
if ! "${SSH[@]}" '[ -d /opt/load-out/.git ]'; then
  "${SSH[@]}" 'git clone https://github.com/tcz009/load-out.git /opt/load-out'
else
  "${SSH[@]}" 'cd /opt/load-out && git fetch --quiet origin main && git reset --hard FETCH_HEAD'
fi

say "build and start the tagged image"
"${SSH[@]}" 'cd /opt/load-out && chmod 755 deploy/load-out-updater.sh && V=$(tr -d "[:space:]" < VERSION) && docker build --label "org.opencontainers.image.title=LOAD OUT – Event Crew Simulator" --label "org.opencontainers.image.version=$V" --label "org.opencontainers.image.revision=$(git rev-parse HEAD)" -t "load-out:v$V" -t load-out:latest . && docker compose up -d --no-build'

say "health"
OK=0
for _ in $(seq 1 30); do
  if curl -fsS --max-time 3 "http://$HOST:$APP_PORT/healthz" 2>/dev/null | grep -q '"ok":true'; then
    OK=1
    break
  fi
  sleep 2
done
if [ "$OK" != 1 ]; then
  echo "Health check failed at http://$HOST:$APP_PORT/healthz" >&2
  exit 1
fi

if [ "${INSTALL_UPDATER:-0}" = 1 ]; then
  say "install the two-minute auto-updater"
  scp -i "$SSH_KEY" -o BatchMode=yes deploy/load-out-updater.service deploy/load-out-updater.timer "root@$HOST:/etc/systemd/system/"
  "${SSH[@]}" 'systemctl daemon-reload && systemctl enable --now load-out-updater.timer'
fi

if [ "${ENABLE_TAILSCALE:-0}" = 1 ]; then
  say "add Tailscale Serve HTTPS route"
  "${SSH[@]}" "tailscale serve --bg --https=$TAILSCALE_PORT http://127.0.0.1:$APP_PORT"
fi

say "done"
echo "LAN:       http://$HOST:$APP_PORT/"
echo "Tailnet:   https://thinkomv.taile5163d.ts.net:$TAILSCALE_PORT/  (when ENABLE_TAILSCALE=1)"
echo "Version:   $(cat VERSION)"
echo "Rollback:  docker tag load-out:v<PREVIOUS> load-out:latest && docker compose up -d --no-build"

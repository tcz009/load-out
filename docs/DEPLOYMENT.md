# Deployment runbook — LOAD OUT

## Fast release workflow (exact-SHA preflight)

- Push a candidate to a `release/*` or `fix/release-*` branch at the beginning of visual review. The CI workflow runs the full 14-shard browser regression, fast/unit/build checks, container health and release gate on this exact commit. The discovery step validates exact per-test coverage, and each shard mixes Chromium and WebKit so slow software-renderer specs do not accumulate in one tail. Every test remains included.
- Only after the candidate succeeds, and the owner approves the visual release, fast-forward main to that exact commit (do not create a different merge commit). If main has moved, update the candidate and rerun its full preflight.
- Main CI independently checks the Actions API for a completed successful candidate CI run in this repository for the **identical SHA**, requiring all 14 successful regression shards, fast checks, browser cache, container health and release gate. It reruns fast/build and container health on main. An absent, failed, incomplete, wrong-SHA or unverifiable candidate falls back to full browser regression on main. A targeted/fast-only success is never sufficient.
- The updater still waits for successful CI on the exact main push SHA and verifies the existing NAS service health and version. Never reset saves, create a second installation, or bypass a failed validation. The main image publish remains separate.

## Live endpoints

| Route | Address | Notes |
|---|---|---|
| Tailnet HTTPS / PWA | `https://nas.example.ts.net:9481/` (example) | Tailscale Serve, tailnet only (no Funnel). Best iPhone URL; HTTPS enables service worker + Home Screen install. |
| LAN HTTP | `http://192.168.1.10:8115/` (example) | Plain HTTP on the home LAN. Playable, but browsers only enable PWA install/service worker on HTTPS or localhost. |
| Health | `/healthz` | Returns `{"ok":true,"service":"load-out"}` |
| Version | `/version.json` | `{"name":"LOAD OUT – Event Crew Simulator","version":"<VERSION>"}` |

The NAS address, port and tailnet port are operational choices, configurable through the environment variables in this runbook; they are not hard-coded into the app.

## How it is hosted

- **Repository:** <https://github.com/tcz009/load-out> (public).
- **NAS checkout:** `/opt/load-out`, a clone of `main`.
- **Container:** `load-out`, image `load-out:latest` (with an additional immutable `load-out:v<version>` tag for rollback).
- **Ports:** container listens on 8080 internally; host publishes `${LOAD_OUT_BIND_IP:-0.0.0.0}:${LOAD_OUT_PORT:-8115}:8080`.
- **Build:** `Dockerfile` multi-stage: Node 22 builds the Vite bundle; `nginxinc/nginx-unprivileged:1.29-alpine` serves `dist/` with a strict CSP.
- **Data:** none on the server. Game progress lives in the browser’s `localStorage`; no Docker volume is needed.
- **Health:** Docker healthcheck plus compose healthcheck call `/healthz`.

Nothing else on the NAS is changed. `load-out` has its own container name, port, checkout and systemd updater.

## GitHub automation

`.github/workflows/ci.yml` runs on every push/PR:

1. `npm ci`
2. `npm run check` (typecheck + unit tests + level replay validation)
3. `npm run version:check` + `npm run build`
4. Playwright E2E on Chromium and WebKit
5. A Docker build + boot/health/version smoke test

`.github/workflows/publish-image.yml` pushes `ghcr.io/tcz009/load-out:v<version>`, `:sha-<short>` and `:latest` on `main`. The NAS does not depend on GHCR; the automatic updater builds from the public source.

## First deployment (already done for v1.0.0)

On the Mac from the repository root:

```sh
HOST=192.168.1.10 SSH_KEY="$HOME/.ssh/your_nas_key" \
  INSTALL_UPDATER=1 ENABLE_TAILSCALE=1 ./scripts/deploy.sh
```

What that does:

1. Runs local `npm run check` and `npm run version:check`; requires a clean git tree; pushes `main`.
2. Clones `https://github.com/tcz009/load-out.git` to `/opt/load-out` if absent, otherwise fetches and hard-resets to `origin/main`.
3. Builds `load-out:v<version>` and `load-out:latest` on the NAS, runs `docker compose up -d --no-build`, and waits for `/healthz`.
4. Copies `deploy/load-out-updater.{service,timer}` to `/etc/systemd/system`, reloads systemd and enables/starts the timer.
5. Adds the tailnet-only route `9481 → http://127.0.0.1:8115` with `tailscale serve --bg --https=9481 …`.

`scripts/deploy.sh` is the operator-run manual path: it runs local checks and pushes, but it does not wait for GitHub CI. The automatic updater (above) is the CI-gated route and is the one that watches `main` continuously.

If the local git tree is dirty, commit first. To deploy without pushing, set `SKIP_PUSH=1`.

## Automatic updates

Installed unit paths:

```
/etc/systemd/system/load-out-updater.service
/etc/systemd/system/load-out-updater.timer
/opt/load-out/deploy/load-out-updater.sh
```

`load-out-updater.timer` runs the oneshot service every two minutes (and two minutes after boot). The script:

1. takes `/var/lock/load-out-updater.lock` with `flock`;
2. fetches `origin main`; exits quietly if the commit is unchanged;
3. refuses a dirty worktree or a non-semver `VERSION`;
4. asks the GitHub API for the `ci.yml` runs for that exact commit SHA. It only proceeds when one has **conclusion=success**; queued/in-progress runs leave it in `waiting` state and it checks again on the next tick. This is what makes CI a deployment gate;
5. snapshots the current checkout and container image id;
6. hard-resets `/opt/load-out` to the fetched commit;
7. builds and tags `load-out:v<version>` + `load-out:latest` with OCI version/revision labels; if the cached build fails, retries **once with `--no-cache`** before treating the build as failed (this recovers the stale npm/optional native-binding layer seen in v1.3.0);
8. runs `docker compose up -d --no-build` and polls for up to 25 s for: `/healthz` `ok:true`, `/version.json` matching the new `VERSION`, and the JS asset named by the served `index.html` returning 200;
9. on any build/start/health failure, restores the previous checkout (and therefore its compose config), retags the previous image id as `load-out:latest`, brings the old container back, and writes a `failed` status — so the next tick can retry safely;
10. on success writes `/opt/load-out/.deploy/status.json` with `status:"success"`, version, commit, message and UTC time, and appends to `/opt/load-out/.deploy/updater.log`.

`.deploy/ci-last.json` stores the last GitHub CI response for debugging. The timer only reads the public GitHub APIs; no GitHub token or secret is stored on the NAS. If the repository becomes private, the API query would need a read token supplied outside the repo.

Check it:

```sh
ssh root@192.168.1.10 'systemctl is-enabled load-out-updater.timer; systemctl status load-out-updater.timer --no-pager; tail -20 /opt/load-out/.deploy/updater.log'
```

The updater only writes inside `/opt/load-out`, `/var/lock/load-out-updater.lock`, and the `load-out` container. It does not touch other containers or services.

## Verified deployment records

### v1.3.0 — 20 Dec 2026, 04:15:38Z

First CI run `50535822613` for `adb1870` failed only the WebKit pickup test (56 passed, 1 skipped, 1 failed): a tap could land before Three.js refreshed a newly dropped piece's `matrixWorld`. `f52aed1` made `syncPieces()` commit the piece-root matrix immediately and added a deterministic no-rAF regression test. Final CI run `50569711345` for `f52aed1` was **success** at 03:01:40Z (quality and docker); image-publish run `50569711431` succeeded at 02:20:18Z.

The two-minute updater then hit a **poisoned cached npm layer** on the NAS: `npm ci` reused a layer missing `@rolldown/binding-linux-x64-musl`; `vite build` failed and each tick restored the healthy v1.2.1 container. A clean `docker build --no-cache` from `f52aed1` succeeded. That image was tagged `load-out:v1.3.0` and `load-out:latest`, the checkout was reset to `f52aed1`, and `docker compose up -d --no-build` recreated the container. `.deploy/status.json` was set to `success`, version 1.3.0, revision `f52aed1`, timestamp 04:15:38Z; container health `healthy`; the updater timer was restarted and is active.

Live tailnet: `/healthz` ok; `/version.json` = 1.3.0; JS `assets/index-cYFN-2cN.js` 200; Chromium smoke saw v1.3.0, 8 modes, Flip (up 0 / yaw 3), crew notes and no page errors. Tag `v1.3.0` points at `f52aed1`.

This deploy was **not** fully automatic. v1.4.0's updater adds a single `--no-cache` retry after a failed cached build so the next occurrence self-heals without manual image promotion.

### v1.2.1 — 19 Dec 2026, 17:42:33Z

Music-only update: the owner-supplied 44.35s “Doors, Horn, Lovely” take replaced the 20.8s edit. The first CI attempt on `bc9a2bd` failed the level-1 slow-runner 3-star timing check; a deterministic-clock fix and wider timeout (`22096fa`) followed. CI run `50514824168` for `22096fa` completed **success** at 17:38:42Z (quality and docker), and image-publish run `50514824100` succeeded. The two-minute updater deployed after its exact-SHA CI gate: `.deploy/status.json` = `success`, version `1.2.1`, timestamp 17:42:33Z, message `healthy; CI green`. `/opt/load-out` HEAD and the image OCI revision are `22096fa`, OCI version `1.2.1`; the container is **healthy** and images are tagged `load-out:v1.2.1` + `load-out:latest`. Tag `v1.2.1` points at `22096fa`.

Live tailnet checks: `/version.json` = 1.2.1; JS `assets/index-j03exJHU.js` 200; the MP3 is 1,085,911 bytes and SHA-256 `e045c973…e332` (exact supplied file); Gaffer GLB 200 (3,342,452 bytes); `/sw.js` 200. A live Playwright smoke in Chromium and WebKit saw v1.2.1, 8 modes, 29 thumbnails, the Blender Gaffer and a 44.32s looping music buffer with no page errors. Chromium offline reload still loaded both.

### v1.2.0 — 19 Dec 2026, 16:06:07Z

CI run `50505875569` for `0d09dbe` (Job 001 polish, Suno theme, Blender Gaffer) completed **success** at 16:01:01Z; both `quality` and `docker` jobs passed. The image-publish run `50505875706` also succeeded for the same SHA. The two-minute updater passed the exact-SHA CI gate and deployed on its next tick: `.deploy/status.json` = `success`, version `1.2.0`, timestamp 16:06:07Z, message `healthy; CI green`. `/opt/load-out` HEAD and the container OCI revision are `0d09dbe`, OCI version is `1.2.0`; the container is **healthy** and has tags `load-out:v1.2.0` and `load-out:latest`.

Live tailnet checks: `/healthz` ok, `/version.json` = 1.2.0, hashed JS `assets/index-DAn15LGH.js` 200, the Suno loop 200 (528,471 bytes), the Gaffer GLB 200 (3,342,452 bytes), `/sw.js` 200. A live Playwright smoke on Chromium and WebKit saw v1.2.0, 8 modes, 29 thumbnails, the Blender Gaffer and the looping music. Chromium's offline reload still booted v1.2.0 with both the Gaffer and music loaded. Tag `v1.2.0` points at `0d09dbe`.

### v1.1.0 — 19 Dec 2026, 11:27:17Z

CI run `50479584606` (`9370fdb`, Fuller Loads + bundled Gaffer voice) completed successfully at 11:23:04Z. The already-active timer then did the rest by itself: it held the commit at `waiting` while CI was still pending, passed the exact-SHA CI gate on a later tick, rebuilt, recreated the container and wrote `status:success` at 11:27:17Z. Container health is `healthy`; `/version.json` is `1.1.0`; the live PWA serves a voice clip at `/audio/voice/d900f2a60b75.m4a` (HTTP 200). `/opt/load-out` HEAD and the image revision are both `9370fdb`. This was the first fully automatic CI-gated deploy.

### v1.0.0 — earlier deployment and transition notes

19 Dec 2026, review-hardening commit `3d55ba9`: the old timer was paused for the transition, the new CI-gated updater was executed only after the exact-SHA `ci.yml` run (`50472777296`) was green, then the timer was restarted. Result: `/opt/load-out` HEAD `3d55ba9`, image label version `1.0.0` and revision `3d55ba9`, `.deploy/status.json` `status:success`, Docker health `healthy` at 10:02:30Z, timer active with the next tick scheduled. The previous CI attempt on `a302fe0` failed because the Festival test exceeded a 120 s per-test timeout on the slower GitHub runner; the limit is now 300 s.

## Manual deploy / rebuild

```sh
HOST=192.168.1.10 SSH_KEY="$HOME/.ssh/your_nas_key" ./scripts/deploy.sh
```

`scripts/deploy.sh` checks, pushes, updates the NAS checkout and builds by version tag. For a local-only rebuild without GitHub:

```sh
ssh root@192.168.1.10 'cd /opt/load-out && docker compose up -d --build'
```

## Rollback

Images keep their version tag. List them:

```sh
ssh root@192.168.1.10 'docker images load-out --format "{{.Tag}}\t{{.ID}}\t{{.CreatedSince}}"'
```

Roll back to any previous version tag already on the NAS:

```sh
ssh root@192.168.1.10 '/opt/load-out/deploy/rollback.sh load-out:v1.0.0'
```

That retags the chosen image as `load-out:latest`, recreates the container and polls health. The updater could re-deploy `main` on its next pass; for a permanent rollback, make a revert commit on `main` so the automatic path also stays rolled back. If the auto-updater itself put a bad build live, its own failure path already restored the previous image id.

## Inspecting the live container

```sh
ssh root@192.168.1.10 'docker inspect load-out --format "{{.Config.Image}} {{.State.Health.Status}} {{index .Config.Labels \"org.opencontainers.image.version\"}}"'
ssh root@192.168.1.10 'curl -fsS http://127.0.0.1:8115/healthz; echo; curl -fsS http://127.0.0.1:8115/version.json'
curl -fsS https://nas.example.ts.net:9481/healthz
```

## Versioning

- `VERSION` is the release number; `package.json` and `package-lock.json` must match. `npm run version:check` enforces this.
- The UI shows `v<VERSION>` in the top bar and the Settings About card; `/version.json` and the container’s OCI label expose the same value.
- Bump all three consistently (e.g. `npm version 1.0.1 --no-git-tag-version`, then write `VERSION`), commit and push. The NAS updater picks it up on its next two-minute tick.
- Use annotated git tags for releases: `git tag -a v1.0.0 -m "LOAD OUT v1.0.0" && git push origin v1.0.0`.

## Security / privacy notes

- Docker base images are pinned by digest; GitHub Actions are pinned by commit SHA; `npm ci` uses the lockfile. Review dependency updates deliberately.

- No server-side secrets, accounts, analytics or outbound requests from the game.
- Nginx sets CSP `default-src 'self'`, `script-src 'self'`, `worker-src 'self' blob:`, `connect-src 'self'`, and refuses framing. Fonts are system-only (no remote imports).
- The HTTPS route is tailnet-only. Do not add Funnel or a public tunnel without a decision: it would expose the game and open its URL to internet traffic.
- The public repository contains only game code/assets and generic deployment instructions. SSH keys and host credentials stay in the owner’s workspace; no secrets are stored in the repo or container image.
- The demo tailnet URL is not a secure place for account data because the game has no accounts. Progress is tied to the browser profile and origin.

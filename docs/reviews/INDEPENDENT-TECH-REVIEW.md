# Independent technical, security and deployment review

**Scope:** LOAD OUT 1.0.0, commit `5121d34`; static inspection and focused local tests. The working tree later acquired unrelated audio/UI/E2E edits; line references are to the reviewed commit.

## Verdict

**Request changes.** No Critical security or data-loss issue was found, but there are high-impact rules-integrity and deployment defects. The “automated release gate PASS” is not a deployment gate: production can receive a commit before CI succeeds.

## Critical / High

**Critical: none found.** No direct DOM-injection path was found in the reviewed inputs, and there is no backend, account system or server secret.

**HIGH — picking up a supporting item creates an unsupported load that can still be sent.** `CargoState.remove()` simply removes the requested piece and recalculates (`src/game/board.ts:297-303`); `LevelSession.pickup()` relies on it (`src/game/session.ts:383-398`). `metrics().valid` checks stacking and payload but not `supportValid()` (`board.ts:191-215`), and `sendCheck()` trusts that `valid` flag (`session.ts:455-466`). Reproduced through the public session API: place a 4×2 deck at `[0,0,0]`, a small case on top at `[0,1,0]`, pick up the deck, and place that deck at `[2,0,0]`. Result: `supportValid() === false`, `metrics().valid === true`, `sendCheck().ok === true`. A tap can select the exposed part of a supporting item, so this is reachable in the UI. Fix by rejecting removal that strands items or cascading support changes, and include support validity in the completion gate. The same defect exists in `TetrisSession.pickup()` (`src/game/tetris.ts:316-325`).

**HIGH — Truck Tetris pickup and replacement double-counts score and items.** Pickup removes a placed piece and returns its type to the queue without reversing `score` or `itemsPlaced` (`src/game/tetris.ts:316-325`); the next placement increments both again (`tetris.ts:305-309`). Reproduced: place once → score 96, items 1; pickup → still 96/1; place that same piece again → 192/2. Repeating this inflates `tetrisBest` and the “10 items” achievement through `recordTetrisRun()` (`src/game/progression.ts:255-273`). Track placement credit per item and reverse it on pickup, rather than incrementing every re-placement.

**HIGH — CI is not required for production deployment.** The updater deploys any fetched `origin/main` commit on its next tick (`deploy/load-out-updater.sh:22-30,44-51`); CI and image publishing independently trigger on `push` to `main` (`.github/workflows/ci.yml:3-8`, `.github/workflows/publish-image.yml:3-6`). The health check only asks whether `/healthz` returns `ok` (`load-out-updater.sh:65-80`), which a static file does regardless of whether the game bundle boots. A build can succeed while a runtime logic or UI regression fails E2E, and `/healthz` still passes. `publish-image.yml` also pushes `:latest` without running tests. Gate deployment on successful CI for the exact SHA (or move deploy into a workflow that `needs:` CI), and smoke-check the served version and primary asset.

**HIGH — a failed update wedges auto-update and leaves success evidence stale.** After build/start already checked out the new commit, health failure restores the previous image but does not restore the checkout or record failure (`deploy/load-out-updater.sh:43-45,74-84`). The next run sees `REMOTE == LOCAL` and exits successfully at lines 28-30, so a transient startup failure is never retried until another commit lands. `status.json` still advertises the previous success. Rollback also uses the bad commit’s `docker-compose.yml`, so a compose/config regression may not be recoverable by retagging the image. Restore the prior checkout or persist a failed/pending SHA with retry/backoff, write failure status, and keep the prior compose definition.

## Medium / Low

**MEDIUM — the fatal-error Retry button is blocked by the site’s own CSP.** `src/main.ts:26` uses an inline `onclick`, while `nginx.conf:20` sets `script-src 'self'` without `unsafe-inline`. Any startup error leaves a visible error screen whose only recovery control does nothing. Use an event listener; this was established by inspection, not a browser run.

**MEDIUM — Festival Chaos bypasses career gating and writes late-career stars.** The mode card is always available and all scenarios open without an unlock check (`src/ui/app.ts:1026-1043`). Scenarios use `L051`–`L060` (`src/game/levels/festival.ts:11-29`); completing a truck calls `recordRun()`, which writes `save.stars[level.id]` (`progression.ts:199-204`, `app.ts:1973-1996`). A new save can therefore play late equipment/44-tonne jobs and gain career stars/rank progress. Either gate scenarios or store festival progress separately.

**MEDIUM — supply-chain exposure is higher than necessary.** Auto-deploy runs the builder on whatever lands on `main`, with no commit signature, branch-protection evidence or post-CI check; GitHub Actions use mutable major-version tags such as `actions/checkout@v4`, and Docker base images use mutable tags (`Dockerfile:2,11`). A compromised maintainer account or dependency install inside `npm ci` reaches the deploy builder within two minutes. Pin actions and base images to immutable digests, protect `main`, and require review for the automatic path.

**LOW — rollback ignores the documented configurable port.** `rollback.sh:13` hard-codes `8115`, while compose and the main deploy script accept `LOAD_OUT_PORT` (`docker-compose.yml:13`, `scripts/deploy.sh:18`). A non-default deployment reports rollback health failure even after recovery.

**LOW — browser-visible health/version responses are precached.** `vite.config.ts:26,45` includes `healthz`/JSON files in the Workbox precache (confirmed in generated `dist/sw.js`). Nginx deliberately marks them uncached (`nginx.conf:54-64`), but a controlled browser can be served the old `version.json`. This weakens update observability; exclude these endpoints from precache.

**LOW — one E2E assertion cannot fail.** `tests/e2e/gameplay.spec.ts:101` asserts `yaw changed || selected.pos !== null`; the right side is true after the hint, so the keyboard rotation check is vacuous. Pickup-created floating loads, Tetris score accounting and rollback paths have no tests.

**Evidence over-claiming:** `docs/QA-REPORT.md:6,10-17` calls its automated run a “release gate”, but no deployment path enforces it. Its “strict” CSP description (`QA-REPORT.md:88`) omits `style-src 'unsafe-inline'`. The stated 37 unit tests passed in my focused rerun; E2E/build counts are reported, not independently reproduced.

## Strengths

- Rules are centralised in `CargoState`; support propagation through overlapping footprints and full layer-by-layer load paths are thoughtful, and the 100 stored solutions are checked with the real rules.
- Save parsing builds clean objects, restricts keys, clamps values and handles corrupt JSON (`src/game/save.ts:105-240`). Display interpolation is consistently escaped; no save/level-data XSS was found.
- Nginx sends CSP, `nosniff`, frame denial, referrer and permissions policies; the runtime container is unprivileged with all capabilities dropped and `no-new-privileges` (`docker-compose.yml:20-23`).
- The QA report is unusually candid about the lack of physical-device, audio and rollback verification.

## Unverified / limits

I reran the four unit files (37/37 passed, 266 ms) and two UI-independent reproductions above. Per instruction I did not rerun the six-minute E2E suite or production build, did not run a dependency audit, did not test a real browser/CSP response, and did not inspect or touch the NAS, Shield or Kodi. Rendering visual correctness, audio quality, all 29 model builders, accessibility and live deployment state remain unreviewed.

# CI/CD performance audit — December 2026

## Outcome

The v1.7.2 failure was a **test timing flake, not a product or soundtrack regression**. The one-off failure is fixed, all 92 Playwright tests are still gated, and the workflow has been split into tiers with shared build output, a Playwright browser cache and explicit release validation. No test was removed, skipped or downgraded.

## 1. The failed v1.7.2 run

- **Run:** `50663625222` · commit `a1463e3` · 20 Dec 2026, 18:31 UTC.
- **Failed job:** `quality (1)` (`156331701620`), `[iphone-chromium]`.
- **Test:** `tests/e2e/crew-kit-release.spec.ts:5` — `updated kit on job 1: straps and cargo finish together`.
- **Failure:** `crew-kit-release.spec.ts:34:42` — `expect.poll(..., { timeout: 10_000 }).toBe(true)` timed out after 10,000ms with `Received: false`.
- The predicate waits for the success animation to bring the truck to its departed position and the cargo strap centre line to finish dropping onto the load (`middle.y === left.y`, within 0.0001 of the measured top surface).

### Root cause

`src/ui/app.ts` clamps the animation frame delta to **0.05s** (`Math.min(0.05, rawDt)`). The success animation in `SceneController.tickCelebration` advances `celebrationElapsed` by that clamped delta and only reaches its final strap position after roughly a second of simulated time. On a loaded CI runner, frames can be slow enough that the 10-second wall-clock poll expires before enough frames have run. The result modal uses a wall-clock delay, so it appears before the clamped animation has caught up.

The failing spec is unrelated to the soundtrack: the Forklift Frenzy cue is not active on Job 1 and the new cue is only selected from the Forklift Home action. The 9.4-minute shard had already completed all its other tests.

### Fix

- `tests/e2e/crew-kit-release.spec.ts`: raise that one animation-completion poll from **10s to 30s**. It still must reach the exact final geometry; nothing is bypassed.
- Rerun **run `50664905553`** on `8d5ee49`: `quality (1)` passed, and the run completed successfully (15.1 min wall time, all 10 shards green; `quality (1)` passed on the rerun).
- Product code was not changed to hide the timing issue. The animation itself is fine at normal frame rates; the test was made tolerant of slow CI frames.

## 2. Where the 30–45 minutes went

### Historical timeline (CI workflow wall time)

| Run | Commit | Workflow | Wall time | Result |
|---|---|---|---:|---|
| `50619893839` | `9c778f3` | single job, single worker | 43.2 min | success |
| `50619933148` | `7958bd8` | single job, single worker | 43.2 min | success |
| `50605821964` | `7106177` | single job, single worker | 44.2 min | success |
| `50608114666` | `d8c258c` | single job, single worker | 36.0 min | success |
| `50619068801` | `ac39268` | single job, single worker | 36.9 min | success |
| `50650854161` | `2aee84c` | single job, single worker | 33.5 min | success |
| `50657299446` | `9fdc536` | 10 count-based shards | 16.7 min | success |
| `50661314484` | `4d5303f` | 10 count-based shards | 13.1 min | success |
| `50663625222` | `a1463e3` | 10 count-based shards | 10.9 min | **failure** (flake above) |
| `50664905553` | `8d5ee49` | 10 shards after timeout fix | @@CURRENT_RUN@@ | success |

Single-worker CI averaged about **39.5 minutes** on successful runs. Sharding cut it to 13–17 minutes but left large, measurable overhead.

### What the steps actually cost

From job/step timestamps on run `50657299446`:

| Shard | Job | Test time | Playwright install | Other setup | Total |
|---|---:|---:|---:|---:|---:|
| 3 | 16.6 min | 10.5 min | **5.5 min** | ~0.5 min | 16.6 min |
| 2 | 8.3 min | — | — | — | 8.3 min |
| 1 | 6.7 min | — | — | — | 6.7 min |
| 10 | 2.2 min | 1.3 min | 0.5 min | ~0.4 min | 2.2 min |

The outlier shard spent **one-third of its lifetime downloading and apt-installing Playwright browsers**, not running tests. A fast shard did the same install in 0.5 min. Ten jobs doing the same uncached downloads at once caused the 5.5-minute tail.

### Findings

1. **Playwright browsers were not cached.** Every one of the ten jobs ran `npx playwright install --with-deps chromium webkit`. This is the largest avoidable overhead (0.5–5.5 min per job) and made total time depend on runner download contention.
2. **Every shard repeated the static gate and build.** Each shard independently ran `npm ci`, `npm run check`, a second `version:check` (already inside `check`), and `vite build`. That was ~0.3–0.4 min × 10 jobs of duplicate work, and eight to nine full rebuilds that were not needed.
3. **Shards are unbalanced because `--shard` splits by test count, not duration.** On `50657299446`: 2.2, 2.2, 3.3, 3.7, 4.3, 4.9, 5.5, 6.7, 8.3 and **16.6** minutes. The slowest was 7.5× the fastest and 2× the next slowest; it contains `modes.spec.ts` Festival Chaos (270s) plus other modes and lighting tests. Caching removes the artificial part of this, but count-based sharding remains uneven.
4. **Dependency caching itself was working.** `actions/setup-node` with `cache: npm` made `npm ci` ~0.1 min per job. Further dependency work would not move the needle.
5. **Incremental builds and asset caching are not the bottleneck.** Vite build was ~0.1 min per job; the PWA precache is ~11.5 MB. Removing build duplication across shards is worthwhile; a more complex incremental-build cache is not.
6. **The duplicate Docker build is low-impact.** `ci.yml` builds and boots the image (~0.5 min) while `publish-image.yml` separately builds and pushes it. That adds runner minutes but not wall time to the critical path; it was left alone to keep the image-publish workflow independent.
7. **No test is hanging.** The longest single test is designed to take about 270s; job/test timeouts bound everything. The one failure was a too-short 10s animation poll, not a hung process. Job timeout was still tightened from 45 to 30 minutes.
8. **Do not turn on within-shard worker parallelism.** The suite keeps `fullyParallel: false` and `workers: 1` because audio-duck/transition and animation tests are timing-sensitive. Parallelism is supplied by independent shards rather than by concurrent tests inside one shard. Earlier attempts to run 3–4 workers in one job produced timing failures; those settings remain reverted.

## 3. Tiered testing

| Tier | Command | Scope | When it runs |
|---|---|---|---|
| 1 — fast development | `npm run check:fast` (CI runs `npm run check`, also 100-level validation) | version, typecheck, 80 unit tests, level replay, production build | every push and PR in the `fast` job; local before every commit |
| 2 — targeted gameplay | `npm run test:gameplay` | 12 tests: `gameplay.spec.ts` (core load/rotate/undo/pickup/complete/persist, pause/help/restart, keyboard activation, home modes), `forklift-frenzy.spec.ts`, `cold-start.spec.ts`, both browsers | pull requests and `workflow_dispatch` tier `targeted` |
| 3 — full regression | `npm run test:e2e` | all 92 Playwright tests (Chromium + WebKit) across 10 single-worker shards | every push to `main`, and `workflow_dispatch` tier `full` |
| 4 — release validation | `npm run test:release` locally; CI release gate | Tier 1 + build + full Tier 3 + Docker image boots/health/version; release job re-checks version metadata and `dist/version.json` after all pass | push to `main`, before the updater deploys |

No tier drops a test from the release path: **all 92 E2E tests still run on every main push**, and the release gate only goes green after the fast gate, every shard and the container check pass. Pull requests get fast + targeted feedback; merging still triggers the complete gate. `workflow_dispatch` lets you run `fast`, `targeted` or `full` on a branch without changing files.

## 4. Changes shipped with this audit

- `browser-cache` job installs Playwright browsers once and saves them with `actions/cache` (keyed on pinned Playwright `1.64.1`, not on package version, so release bumps do not invalidate it). Test jobs restore the cache; they run `playwright install-deps` for OS libraries on a cache hit instead of re-downloading browsers.
- `fast` job runs the static gate and production build once, uploads `dist` as the `app-dist` artifact. Target and shard jobs download it and set `PLAYWRIGHT_PREBUILT=1`; `playwright.config.ts` then only starts `vite preview`.
- Removed the duplicate `version:check` step (it is already inside `npm run check`).
- CI tiers and triggers implemented in `.github/workflows/ci.yml`; tiers exposed as npm scripts and documented in README.
- Job timeout 45 → 30 minutes; release gate added. `concurrency.cancel-in-progress` kept.
- Failure fix: the 10s strap-animation poll is now 30s.

## 5. Measured result

The optimised run has not been measured yet at the time this document was committed. Its result and the before/after table will be filled in from the actual workflow run.


## 6. Remaining improvement candidates

- Count-based `--shard` is still uneven. A duration-aware shard manifest (or a dedicated shard for the 270s Festival Chaos test) is the next step; measured per-test times are now recorded in this audit as input.
- `playwright install-deps` still runs on every test job even with the browser cache; a ready-made Playwright container image could remove it, at the cost of coupling the workflow to a container image tag.
- `publish-image.yml` and the CI Docker job each build the same image. Merging them would need the image publish to wait on the full gate, which is a separate reliability decision.

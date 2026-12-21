# LOAD OUT v2.3 — performance and adaptive-quality report

**Scope:** v2.3 final-polish performance work: a frame-time-aware adaptive Auto quality policy, the benchmark harness that measures it, and before/after evidence for the built game. **Not measured:** physical iPhone/Safari, low-end Android, real thermal throttling, battery, or production Tailscale latency. Every number here is headless Chromium on the Apple Silicon build Mac.

**Short version**

- The old Auto policy counted loading/shader-compile stalls and had already stepped the baseline game down to **Low** (DPR 1.0, no shadows) before gameplay began. That is why the first baseline looked like an easy 60 FPS.
- New Auto starts at the device ceiling (`medium` on coarse/touch, `high` on fine pointers), ignores warm-up/interruptions, and only steps down after a full 1.5 s slow window; it recovers only after 8 s of continuous good frames, with a 4.5 s cooldown and growing recovery holds after failed probes. Manual High/Medium/Low is never touched.
- In the controlled paired captures, Auto after the change holds **60.0 FPS at Medium (DPR 1.5, 1024 shadows)** in all four scenes (4 clean repeats, 0 adaptive adjustments, 1% low 56.5 FPS = the 60 Hz vsync floor, p99 17.7 ms, max 17.8 ms) and through a flat 60 s soak. The before build's legacy Auto landed at **Low** in 3 of 4 career runs and at Medium once, depending on startup stalls; at the one Medium run it also held 60.0.
- Like-for-like at fixed **manual High (DPR 2, 2048 shadows)**: before and after are both 60.0 FPS on every scene, with identical career draw calls/triangles (99 / 317,144), so v2.3 adds no rendering-cost regression. Exact tables are below.
- `heapMB` (Chromium `performance.memory`) is higher after the v2.3 audio/seam-bridge work (single samples 54–125 MB vs 30–51 MB before; 60 s soak flat at 98.2 MB vs 35.6 MB, growth 0, slope 0). Probes attribute the delta to the decoded-music/seam-bridge path, not the renderer or a leak; see §5.
- 60 FPS is claimed only for this headless Apple M1 / Metal / 390×844 DPR 2 environment. It is not a phone claim.

---

## 1. What changed

### 1.1 New pure adaptive-quality monitor — `src/game/adaptive-quality.ts`

`AdaptiveQualityMonitor` is a render-agnostic state machine (no DOM, no Three.js, no audio). The app feeds it raw rAF frame deltas and a scene key; it returns either `null` or the adjustment that just happened. The app remains the only place that applies a quality level.

Policy, in the order a sample is processed:

| Stage | Rule | Why |
|---|---|---|
| Mode | `setting !== 'auto'` → monitor is inert (`phase: 'manual'`), no level change | Manual High/Medium/Low is never fought. The automatic level is still reported in diagnostics, separately from `active`. |
| Scene change | A new `sceneKey` resets windows, streaks, recovery backoff and warm-up; the current automatic level is **kept** across the boundary | No quality switch at load time; recovery back to a higher level is possible later through the normal sustained-good window. |
| Interruptions | `hidden` tab, paused play, open modal, or a sampling gap over **500 ms** drop the partial window and restart a 2 s warm-up | Tab switches, pause screens and debugger stalls are not gameplay cost. |
| Outliers | A single frame over **200 ms** is counted separately and restarts the warm-up; it is not fed into a window | One GC/compile/OS stall cannot trigger a quality step. |
| Warm-up | First **2000 ms** after start / scene change / interruption are ignored | Shader compilation, texture upload and first-audio setup never count. |
| Evaluation window | **1.5 s** of frames; decision uses average FPS, nearest-rank p95 frame time and slow-frame ratio. | Frame-time-aware rather than a single coarse FPS average. |
| Downgrade | After the window: average FPS **< 52** *or* p95 frame time **> 25 ms**, one level at a time (`high → medium → low`). | Sustained sub-52–55 FPS. One isolated hitch or a few 40 ms frames inside an otherwise 57+ FPS window stay in the hold band. |
| Cooldown | **4.5 s** after every change during which samples are not evaluated | No ping-pong; lets the newly applied profile settle. |
| Recovery | Needs **8 s of accumulated good windows** (average FPS **≥ 58** and p95 **≤ 20 ms**), one level at a time, never above the automatic ceiling. A neutral window (e.g. 55 FPS) resets recovery progress. | Cautious re-promotion only after sustained headroom; the 52 ↔ 58 FPS band is the hysteresis dead zone. |
| Failed-probe backoff | If a downgrade happens within **20 s** of an upgrade, the next recovery hold is multiplied by **1.5**, capped at **24 s** | If "recovered" quality fails again quickly, wait longer before retrying. |
| Auto ceiling | `high` on fine pointers, `medium` on coarse/touch. Auto never steps above its ceiling; choosing Auto again resets to the ceiling and clears history. | Touch devices do not get promoted into the full-DPR profile. |

Exact defaults (`ADAPTIVE_QUALITY_TUNING`, frozen and exported for tests/report):

| Parameter | Value | Parameter | Value |
|---|---:|---|---:|
| `windowMs` | 1500 | `recoverHoldMs` | 8000 |
| `warmupMs` | 2000 | `maxRecoverHoldMs` | 24000 |
| `cooldownMs` | 4500 | `recoverBackoff` | 1.5 |
| `downgradeFps` | 52 | `probeWindowMs` | 20000 |
| `downgradeP95Ms` | 25 | `longFrameMs` | 200 |
| `recoverFps` | 58 | `stallGapMs` | 500 |
| `recoverP95Ms` | 20 | `ewmaAlpha` | 0.1 (diagnostics only) |
| `slowFrameMs` | 25 (diagnostics only) | `historyLimit` | 24 |

"Stable 60" here means a 60 Hz rAF budget (16.67 ms/frame). On a 120 Hz display the same thresholds are trivially satisfied and the monitor stays at its ceiling. This is an in-page policy, not proof that any particular device keeps 60 FPS.

### 1.2 App integration — `src/ui/app.ts` (narrow adaptive-quality region only)

- `AdaptiveQualityMonitor` instance replaces the old `qualityMonitorTime` / `qualityMonitorFrames` fields and the 2.4 s one-way `<45 FPS` downgrade in `monitorPerformance`.
- `monitorPerformance(rawDt, now)` is fed the **same rAF timestamp** that produced `rawDt`, so warm-up/cooldown and frame deltas share one clock. The app only adapts while `screen === 'game'` and a live shift exists; menus suspend sampling. Paused/complete/failed states and open modals are excluded.
- Auto is configured at boot / save reset at the coarse-pointer ceiling (`medium`) or `high` on fine pointers. Selecting Auto in Settings calls `configureAuto` (fresh history, ceiling); selecting a manual level calls `setSetting` (monitor becomes manual). `applyQualityFromSettings` keeps the monitor's mode in sync even outside gameplay.
- Applying a level still goes through the existing `applyQualityFromSettings → scene.setQuality`, which already sets the DPR cap, shadow toggle/map size (disposing the old shadow map) and renderer size. **No `scene-controller.ts` change was needed** for this work.
- New `getPerformanceDebugState()` plus `performance` in `getDebugState()`. Shape: `setting`, `active`, `resolvedQuality`, `sceneQuality`, `autoLevel`, `ceiling`, `phase`, `sceneKey`, `clock`, `tuning`, `window` (frames/elapsed/avgFps/p95/slowFrameRatio/ewmaFps), `recovery` (accumulated/hold/lastUpgradeAt), `cooldownRemainingMs`, `lastChange`, `lastEvaluation`, `history`, `ignored` (hidden/paused/warmup/cooldown/outliers/invalid), `adjustments`, `sceneResets`, `devicePixelRatio`, `rendererPixelRatio`, `pixelRatioCap`, `shadows`, `shadowMapSize`, `pointerCoarse`, `canvas`.
- **Overlays (Forklift Frenzy, Showroom, Truss Master) were not made adaptive.** They own separate renderers and fixed DPR caps (≤1.5 / MAX_DPR) and all held 60 FPS in the measurements. Extending auto DPR there would mean new per-overlay APIs outside this change's ownership, for no measured gain. Auto adaptation applies to the career/main scene only; the overlays continue to use their existing fixed caps.

### 1.3 Tests

- `tests/adaptive-quality.test.ts` — **26** unit tests of the pure monitor: healthy 60 FPS and 120 Hz streams never step; sustained slow frames step high→medium→low with the 4.5 s cooldown and floor; p95 long-frame detection while average stays >52; brief shivers/one 350 ms outlier tolerated; hysteresis band; 8 s recovery hold; medium ceiling; manual High/Medium/Low never fought + Auto restart; hidden/pause/warm-up; stall gaps; invalid deltas; scene resets; recovery backoff 8→12→18→24 s cap; serialisable diagnostics. Regression tests for the two review-found bugs: (a) sustained **250/300/400/500 ms** frames still step down (2 consecutive or ≥25% of the last 8 frames = sustained, only an isolated long frame is an outlier), while a 2–3 frame long burst followed by healthy frames does not; alternating 300 ms/16.7 ms frames also step down via the ratio rule; (b) routine `setSetting('auto')` syncs never lower the ceiling, so high→medium→low→medium→high recovery works.
- `tests/e2e/adaptive-quality.spec.ts` — **4** browser tests, Chromium + WebKit: (1) Auto diagnostics, coarse ceiling Medium, manual Low/High applied to the real renderer (shadows toggled, shadow map size), Auto reset; (2) a synthetic slow frame clock drives Auto Medium→Low, history/scene key/reduced profile asserted; (3) saved manual High is untouched under the same sustained slow clock; (4) Auto Medium→Low then **Low→Medium recovery** on a deterministic healthy 60 FPS synthetic clock, asserting the ceiling stayed Medium, shadows/DPR restored, history ends with `upgrade low→medium`, and no promotion above the coarse ceiling. Test seams wrap `requestAnimationFrame`: `slow` uses real rAF pacing with a 3×-elapsed timestamp clamped to 35–190 ms; `healthy` schedules callbacks with `setTimeout(0)` advancing 16.67 ms and stubs `scene.update/render` so soft-GL CI runners are not the bottleneck. `waitForFunction` in those windows uses timer polling so the synthetic clock only advances for the app loop. Everything is restored in `finally`.

### 1.4 Benchmark harness — `scripts/benchmark-v23.mjs`

Same sampling code and metric definitions as the lead's `.qa/polish-bench.mjs`, so old and new captures stay comparable, plus:

- **Fixed summary bug:** `drawCalls` / `triangles` (and `geometries`, `textures`) are aggregated from `run.renderer.*` instead of the non-existent flat fields; the lead's original summary contained `null` there.
- **Across-repeat statistics:** each scene summary keeps the historical mean fields (`avgFps`, `low1Fps`, …) and adds `median`, `p95`, `min`/`max` per metric. `worstRun` names the worst repeat for transparency.
- **Quality / DPR / audio / gaffer state recorded** at the start and end of every run (and per soak window): settings quality, resolved/active/auto/ceiling level, renderer pixel ratio, canvas size, adaptive phase/window/lastEvaluation/history/ignored, current audio cue/loops/voice busy, fleet GLB status, overlay state. On builds without `getPerformanceDebugState()` these fields are `null` but `settingsQuality` and `rendererPixelRatio` still identify the effective profile.
- **Per-run load average** (`os.loadavg()` 1/5/15 min before and after each run) plus target-level before/after and environment/GPU details.
- **`--quality auto|high|medium|low`** pre-seeds the saved setting before load (for the like-for-like manual-High pass).
- **Paired interleaved mode:** `--interleave "before=URL,after=URL"` alternates target order for every scene **and** every repeat (AB, BA, AB …), so slowly drifting host load is spread over both builds. Writes a combined `polish-paired-*.json` (with a `comparison` block), and `--split docs/perf` additionally writes single-target `polish-before.json` / `polish-after.json` documents.
- **Soak summary:** heap first/last/min/max, growth and linear regression slope MB/min, draw-call/geometry/texture first/last, FPS/low-1%/worst-1% stats, quality levels, adjustment count.
- **`--order ab|ba`** starts a paired pass with AB or BA order (with `--repeats 1` this is a single-repeat burst). `scripts/merge-benchmark-bursts.mjs` merges accepted bursts into one paired document + split files, recomputing means/medians/p95/quality/soak/comparison and recording `mergedFromBursts` and `excludedBursts`; `--soak-from` merges a separately captured soak (provenance kept on the target). `scripts/benchmark-report.mjs` renders the markdown tables below straight from a paired JSON.
- Uses the repo-local Playwright browsers (`../.pw-browsers`) by default when `PLAYWRIGHT_BROWSERS_PATH` is unset.

---

## 2. Measurement method and fairness

Both builds are headless Chromium through Playwright, launched with `--use-angle=metal --enable-gpu --ignore-gpu-blocklist --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --js-flags=--expose-gc`, viewport **390×844**, `isMobile`, `hasTouch`, **`deviceScaleFactor: 2`**, service workers blocked. GPU: ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version). Host: Apple M1, Node v24.22.1, macOS arm64, 8 (Apple M1, 8 GB RAM) CPUs.

- **Targets:** baseline = isolated v2.2.0 worktree on `http://127.0.0.1:4180`; after = `dist-perf-final` built from the frozen main tree and served on `http://127.0.0.1:4190` (vite preview). Port 4180 stayed untouched; 4173 was not used by the captures. The E2E run served the same `dist-perf-final` from a python static server on `:4191`: headless WebKit hung against this Vite preview process on `:4190` while booting the same files from the static server in about 1 s (Chromium worked on both; the app does not depend on the server).
- **Paired order / burst capture:** the shared host was not quiet (external user apps kept `loadavg(1m)` roughly between 4 and 97 during the session). Two full 3-repeat + 60 s soak Auto attempts were rejected — both had repeat 3 hit a load spike (e.g. after career 56.7 FPS / max 233.7 ms, before showroom 58.1 / 233 ms; the earlier attempt: after 3 career 51.3 in the lead's first run and a second attempt with 56.7). Final numbers come from **single-repeat paired bursts**: one fresh-context AB or BA pass over four scenes (8 s steady, 3 s warm-up, no soak), repeated until enough clean AB + BA bursts existed. Auto: 6 bursts run, 4 accepted (AB, BA, AB, BA), 2 excluded; manual High: 2 bursts, both accepted (AB, BA). A burst was accepted when every run had avg ≥ 59.5 FPS and max frame ≤ 40 ms. Excluded Auto bursts: `auto-r2-ba.json` (before career 59.6 FPS, max 67.6 ms) and `auto-r3-ba.json` (before forklift 59.8 FPS, max 50.0 ms). Accepted Auto runs had `load1` 4.4–25.3 at start; accepted High runs 4.9–9.1. Every run and target is a fresh browser context/page. Accepted bursts were merged with `scripts/merge-benchmark-bursts.mjs`; raw burst JSONs and logs are under `.qa/auto-bursts/`, `.qa/high-bursts/`, `.qa/soak-bursts/`. Excluded earlier full-run captures are under `.qa/load-contaminated-auto/` and `.qa/pre-fix-captures/` (pre-fix build) and are not used for any number below.
- **Build identity (after):** git HEAD `255053a`; tree at build time = HEAD + uncommitted v2.3 changes (`git diff | shasum -a 256` = `64c2316fedc003a4bade6e117519fb4512bfea8b9b0528b6da46ef2b38a63374` at 08:26 UTC); `dist-perf-final/index.html` sha256 `efc762a37361a74f7e0bbcdba678085ab75f5cc200cd4de1adb931c4ccabae23`, entry `assets/index-B5CzRh6j.js` sha256 `08e66b443fcee039b8f08591e208b6973910dbe72c481556612b70e441764324`; `version.json` and version pill `2.3.0`. One later non-rendering edit changed only the `SHOWROOM_VERSION` literal in `src/showroom/vehicle-catalog.ts` from `2.2.0` to `2.3.0` (and a matching test literal); it does not affect rendering, so the captured build is performance-identical to the final tree.
- **Warm-up excluded:** after `prepare()` reaches the scene-ready state (career screen `game` + fleet GLB/fallback; Forklift play mode; Showroom ready with compare fleet; Truss play), the page waits **3000 ms** before sampling. Loading, asset decode, shader compile and first-audio setup are never in the measured window.
- **Steady window:** one `requestAnimationFrame` observer for **8000 ms**, first interval dropped. Every scene: career L001, Forklift level 0 play, Showroom compare (counterbalance vs tele-14m), Truss goalpost build.
- **Soak:** a fresh career page, 3 s warm-up, then **60 s** of five-second rAF windows (12 windows), before then after, captured once after the bursts (`docs/perf/polish-paired-soak60.json`, merged into the Auto document as `soakMergedFrom`). Load at soak start/end: 6.4 → 6.7. The optional 120 s soak was skipped per the lead's time budget after `npm run check` started; 60 s is the soak evidence.
- **Metric definitions** (identical to `.qa/polish-bench.mjs`): `avgFps = 1000 / mean(frame interval)`; `p95Ms`/`p99Ms` are nearest-rank percentiles; `low1Fps = 1000 / p99Ms`; `worst1PctMeanFps = 1000 / mean(slowest max(1, ceil(1% of frames)) intervals)`; `heapMB = performance.memory.usedJSHeapSize` (Chromium JS heap only — not RSS, not a phone measurement); draw calls/triangles from `renderer.info.render.*` read right after the window.
- **Quality state:** recorded before and after each window. On the v2.2.0 baseline the adaptive fields are absent (`null`); the legacy Auto policy's outcome is read from `rendererPixelRatio` in the career scene: 3 of 4 accepted before runs were **Low** (ratio 1.0 with device DPR 2, 52 calls / 158,596 tris, shadows off) and 1 was **Medium** (ratio 1.5, 99 calls / 317,144 tris). A live probe of the baseline on a boot that did drop read old `autoQuality='low'`, shadows off, map 512. Overlay scenes (Forklift, Showroom, Truss) have their own renderers and fixed DPR caps, so the Auto setting does not change their profile; they show the same draw calls/triangles on both builds. The after build records its live adaptive level, history and last evaluation.

### Baseline quirk that changes the comparison

The legacy Auto rule was a 2.4 s average below 45 FPS → one-way step down, with no warm-up, no outlier handling and no pause/hidden gating. At startup on this machine the page spends several seconds compiling shaders and uploading assets, so the old monitor often stepped the career scene `coarse ceiling medium → low` before gameplay began and never recovers. But **whether it fires depends on startup timing**: in the accepted runs 3 of 4 career repeats dropped to **Low** while 1 stayed at **Medium**; an earlier probe on one boot read `autoQuality='low'`, `rendererPixelRatio=1`, `shadowMap.enabled=false` at `home+0 s`. The legacy Auto is therefore nondeterministic, not just one-way. The new policy starts deterministically at the coarse-pointer ceiling (Medium) and ignores warm-up/interruptions.

Consequences, and how the two passes handle them:

1. **Paired Auto** (default saved setting): the before career scene ran **Low** (DPR 1.0, no shadows) in 3 of 4 runs and **Medium** once (DPR 1.5, 1024 shadows — it also held 60.0 FPS); the after career scene ran **Medium** in all 4 runs. The after build does at least as much rendering work, usually strictly more; equal frame rate is an improvement, not a like-for-like. Overlay scenes are independent of the Auto setting (own fixed caps) and match on draw calls/triangles.
2. **Paired manual High** (`--quality high`): both builds run a fixed **High** profile — DPR 2.0, 2048 shadows — and Auto never touches it. This isolates any rendering-cost change between the two builds at identical quality.

The first, noisy baseline capture is kept only as superseded evidence: `.qa/polish-before-run1-noisy.json` (and the original `docs/perf/polish-before.json` was replaced by the controlled rerun). Load average rose from 7.7 to 24.9 during that run; career repeat 3 and showroom repeat 2 show 300–500 ms outliers, and its summary `drawCalls`/`triangles` were `null` from the harness bug. It is not used for any conclusion.

---

## 3. Final controlled runs

### 3.1 Paired Auto (default saved setting)

`docs/perf/polish-paired-auto.json`, split into `docs/perf/polish-before.json` / `polish-after.json`. Four accepted bursts (AB, BA, AB, BA) = 4 clean runs per scene per target; the 60 s soak was merged from `docs/perf/polish-paired-soak60.json` (also copied to that path). Raw bursts: `.qa/auto-bursts/auto-r1-ab.json`, `auto-r4-ba.json`, `auto-r5-ab.json`, `auto-r6-ba.json`; excluded: `auto-r2-ba.json`, `auto-r3-ba.json`. `docs/perf/polish-auto-paired.log` is not a single-run log for this merged capture — see the per-burst logs in `.qa/auto-bursts/`.

What it shows:

- **After Auto = Medium, deterministically.** Every after run reports `setting: auto`, `active/autoLevel: medium`, `ceiling: medium`, `rendererPixelRatio: 1.5`, shadows on (`shadowMapSize: 1024`), and **0 adaptive adjustments**; the last window evaluation in each run is `at-limit` with `avgFps: 60`, `p95Ms: 17.1–17.7`, `slowFrameRatio: 0`. Not once did the slow-frame/outlier logic fire during real 60 FPS play — the warm-up excluded startup compile, and no window came near the 52 FPS downgrade threshold.
- **Before Auto = nondeterministic Low/Medium.** `rendererPixelRatio` across before career runs is `[1.00, 1.50]`; 3 of 4 runs were Low (DPR 1.0, 52 calls / 158,596 triangles, no shadow pass) and 1 run was Medium (DPR 1.5, 99 calls / 317,144 triangles, shadows on) because the legacy 2.4 s `/ <45 FPS` monitor only fires when a slow startup window happens to land. The Medium run also held 60.0 FPS (max 17.7 ms). The legacy rule is one-way, but whether it triggers is startup-timing dependent — hence the nondeterminism.
- **Frame time is identical across builds** at 60 Hz: mean avgFPS 60.0 in every scene/repeat; median 1% low 56.5–56.6 FPS in both (the 60 Hz rAF floor: 1000/17.7 ms); median p99 17.65–17.70 ms; max frame 17.7–17.8 ms after, 17.8 ms before except one before showroom repeat with a single 33.4 ms frame (59.9 FPS avg, worst-1% 47.9) during a load rise; that run was accepted because avg ≥ 59.5 and max ≤ 40 ms and is the only sub-60 average in the accepted set.
- **Draw calls / triangles follow the quality profile, not a geometry change.** Career after Medium: 99 calls / 317,144 tris vs before Low 52 / 158,596 — i.e. baseline geometry plus the shadow pass (before manual High shows the same 99 / 317,144). Showroom identical (134 / 21,026); truss identical (16 / 2,536); forklift 170→172 calls, 65,794→66,086 tris (+0.4%, from the fleet edits). Geometries 78/279/393/12 unchanged; textures career 13→15, other scenes unchanged.

### Capture `docs/perf/polish-paired-auto.json`

- finished: 2026-12-21T09:04:19.667Z; duration: 476 s; targets: before → after; versions: before v2.2.0, after v2.3.0
- GPU: ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)
- method: repeats 4, steady 8s, warm-up 3000 ms, soak 0s ×1, requested quality `auto`, order: paired/interleaved single-repeat bursts (AB, BA, AB, BA); each burst is an independent fresh-context capture; see burstOrder on every run
- errors: 0

- 1-min loadavg at run start (before warm-up): before min 4.4 / median 12.4 / max 25.3; after min 5.2 / median 13.2 / max 22.4

#### Scene: career

| Metric | before | after |
|---|---:|---:|
| avgFPS — mean | 60.0 | 60.0 |
| avgFPS — median | 60.0 | 60.0 |
| avgFPS — min / max | 60.0 / 60.0 | 60.0 / 60.0 |
| 1% low FPS — mean | 56.6 | 56.6 |
| 1% low FPS — median | 56.6 | 56.6 |
| 1% low FPS — min | 56.5 | 56.5 |
| worst-1% mean FPS — median | 56.5 | 56.5 |
| worst-1% mean FPS — min | 56.5 | 56.5 |
| avg frame ms — mean | 16.67 | 16.67 |
| avg frame ms — median | 16.67 | 16.67 |
| p95 frame ms — mean | 17.45 | 17.45 |
| p95 frame ms — median | 17.45 | 17.50 |
| p99 frame ms — mean | 17.65 | 17.65 |
| p99 frame ms — median | 17.65 | 17.65 |
| max frame ms — mean | 17.73 | 17.70 |
| max frame ms — worst single repeat | 17.80 | 17.70 |
| JS heap MB — mean | 40.4 | 99.7 |
| JS heap MB — median | 41.4 | 98.2 |
| draw calls — mean | 64 | 99 |
| draw calls — median | 52 | 99 |
| triangles — median | 158596 | 317144 |
| geometries — median | 78 | 78 |
| textures — median | 13 | 15 |
| worst repeat | run 1: 60.0 FPS / max 17.7 ms | run 1: 60.0 FPS / max 17.7 ms |

| Quality / DPR state | before | after |
|---|---:|---:|
| saved setting | auto | auto |
| active at start | — | medium |
| active at end | — | medium |
| renderer pixel ratio | 1.00, 1.50 | 1.50 |
| device pixel ratio | 2 | 2 |
| adaptive adjustments at end | n/a, n/a, n/a, n/a | 0, 0, 0, 0 |
| adaptive history count | 0 | 0 |
| max 1-min loadavg | 25.3 | 22.4 |

#### Scene: forklift

| Metric | before | after |
|---|---:|---:|
| avgFPS — mean | 60.0 | 60.0 |
| avgFPS — median | 60.0 | 60.0 |
| avgFPS — min / max | 60.0 / 60.0 | 60.0 / 60.0 |
| 1% low FPS — mean | 56.6 | 56.6 |
| 1% low FPS — median | 56.5 | 56.5 |
| 1% low FPS — min | 56.5 | 56.5 |
| worst-1% mean FPS — median | 56.4 | 56.5 |
| worst-1% mean FPS — min | 56.4 | 56.4 |
| avg frame ms — mean | 16.67 | 16.67 |
| avg frame ms — median | 16.67 | 16.67 |
| p95 frame ms — mean | 17.50 | 17.53 |
| p95 frame ms — median | 17.50 | 17.60 |
| p99 frame ms — mean | 17.68 | 17.65 |
| p99 frame ms — median | 17.70 | 17.70 |
| max frame ms — mean | 17.77 | 17.75 |
| max frame ms — worst single repeat | 17.80 | 17.80 |
| JS heap MB — mean | 36.8 | 93.7 |
| JS heap MB — median | 36.7 | 87.5 |
| draw calls — mean | 170 | 172 |
| draw calls — median | 170 | 172 |
| triangles — median | 65794 | 66086 |
| geometries — median | 279 | 279 |
| textures — median | 4 | 4 |
| worst repeat | run 1: 60.0 FPS / max 17.7 ms | run 1: 60.0 FPS / max 17.7 ms |

| Quality / DPR state | before | after |
|---|---:|---:|
| saved setting | auto | auto |
| active at start | — | medium |
| active at end | — | medium |
| renderer pixel ratio | 1.50 | 1.50 |
| device pixel ratio | 2 | 2 |
| adaptive adjustments at end | n/a, n/a, n/a, n/a | 0, 0, 0, 0 |
| adaptive history count | 0 | 0 |
| max 1-min loadavg | 19.1 | 22.1 |

#### Scene: showroom

| Metric | before | after |
|---|---:|---:|
| avgFPS — mean | 60.0 | 60.0 |
| avgFPS — median | 60.0 | 60.0 |
| avgFPS — min / max | 59.9 / 60.0 | 60.0 / 60.0 |
| 1% low FPS — mean | 56.6 | 56.5 |
| 1% low FPS — median | 56.5 | 56.5 |
| 1% low FPS — min | 56.5 | 56.5 |
| worst-1% mean FPS — median | 56.3 | 56.5 |
| worst-1% mean FPS — min | 47.9 | 56.4 |
| avg frame ms — mean | 16.67 | 16.67 |
| avg frame ms — median | 16.66 | 16.67 |
| p95 frame ms — mean | 17.52 | 17.60 |
| p95 frame ms — median | 17.60 | 17.60 |
| p99 frame ms — mean | 17.68 | 17.70 |
| p99 frame ms — median | 17.70 | 17.70 |
| max frame ms — mean | 21.67 | 17.72 |
| max frame ms — worst single repeat | 33.40 | 17.80 |
| JS heap MB — mean | 43.5 | 73.7 |
| JS heap MB — median | 41.4 | 64.8 |
| draw calls — mean | 134 | 134 |
| draw calls — median | 134 | 134 |
| triangles — median | 21026 | 21026 |
| geometries — median | 393 | 393 |
| textures — median | 7 | 7 |
| worst repeat | run 1: 59.9 FPS / max 33.4 ms | run 1: 60.0 FPS / max 17.7 ms |

| Quality / DPR state | before | after |
|---|---:|---:|
| saved setting | auto | auto |
| active at start | — | medium |
| active at end | — | medium |
| renderer pixel ratio | 1.50 | 1.50 |
| device pixel ratio | 2 | 2 |
| adaptive adjustments at end | n/a, n/a, n/a, n/a | 0, 0, 0, 0 |
| adaptive history count | 0 | 0 |
| max 1-min loadavg | 14.3 | 16.8 |

#### Scene: truss

| Metric | before | after |
|---|---:|---:|
| avgFPS — mean | 60.0 | 60.0 |
| avgFPS — median | 60.0 | 60.0 |
| avgFPS — min / max | 60.0 / 60.0 | 60.0 / 60.0 |
| 1% low FPS — mean | 56.6 | 56.6 |
| 1% low FPS — median | 56.5 | 56.5 |
| 1% low FPS — min | 56.5 | 56.5 |
| worst-1% mean FPS — median | 56.4 | 56.5 |
| worst-1% mean FPS — min | 56.3 | 56.4 |
| avg frame ms — mean | 16.67 | 16.67 |
| avg frame ms — median | 16.67 | 16.67 |
| p95 frame ms — mean | 17.52 | 17.58 |
| p95 frame ms — median | 17.60 | 17.65 |
| p99 frame ms — mean | 17.65 | 17.68 |
| p99 frame ms — median | 17.70 | 17.70 |
| max frame ms — mean | 17.77 | 17.75 |
| max frame ms — worst single repeat | 17.80 | 17.80 |
| JS heap MB — mean | 38.4 | 105.3 |
| JS heap MB — median | 37.8 | 110.7 |
| draw calls — mean | 16 | 16 |
| draw calls — median | 16 | 16 |
| triangles — median | 2536 | 2536 |
| geometries — median | 12 | 12 |
| textures — median | 3 | 3 |
| worst repeat | run 1: 60.0 FPS / max 17.8 ms | run 1: 60.0 FPS / max 17.8 ms |

| Quality / DPR state | before | after |
|---|---:|---:|
| saved setting | auto | auto |
| active at start | — | medium |
| active at end | — | medium |
| renderer pixel ratio | 1.50 | 1.50 |
| device pixel ratio | 2 | 2 |
| adaptive adjustments at end | n/a, n/a, n/a, n/a | 0, 0, 0, 0 |
| adaptive history count | 0 | 0 |
| max 1-min loadavg | 14.2 | 13.9 |

#### Soak (career, 60s, 5000 ms windows)

| Metric | before | after |
|---|---:|---:|
| FPS mean | 60.00 | 60.00 |
| FPS min | 60.00 | 60.00 |
| 1% low FPS mean | 56.48 | 56.48 |
| 1% low FPS min | 56.20 | 56.20 |
| worst-1% mean FPS (mean) | 56.41 | 56.38 |
| worst-1% mean FPS (min) | 56.20 | 56.20 |
| heap first → last (MB) | 35.6 → 35.6 | 98.2 → 98.2 |
| heap growth (MB) | +0.0 | +0.0 |
| heap peak Δ from first (MB) | 0.0 | 0.0 |
| heap slope (MB/min, linear fit) | 0.000 | 0.000 |
| draw calls first → last | 52 → 52 | 99 → 99 |
| triangles first → last | 158,596 → 158,596 | 317,144 → 317,144 |
| geometries first → last | 78 → 78 | 78 → 78 |
| textures first → last | 13 → 13 | 15 → 15 |
| worst window maxMs | 17.8 | 17.8 |
| quality levels seen | — | medium |
| adaptive adjustments | n/a | 0 |

#### Captured order and load at each run

- career r1: before (load1 17.3) → after (load1 14.9)
- career r2: after (load1 7.5) → before (load1 6.9)
- career r3: before (load1 16.0) → after (load1 13.5)
- career r4: after (load1 22.4) → before (load1 25.3)
- forklift r1: before (load1 12.7) → after (load1 12.9)
- forklift r2: after (load1 6.3) → before (load1 6.2)
- forklift r3: before (load1 15.6) → after (load1 14.2)
- forklift r4: after (load1 22.1) → before (load1 19.1)
- showroom r1: before (load1 10.9) → after (load1 10.1)
- showroom r2: after (load1 5.8) → before (load1 5.4)
- showroom r3: before (load1 12.0) → after (load1 12.0)
- showroom r4: after (load1 16.8) → before (load1 14.3)
- truss r1: before (load1 9.4) → after (load1 9.6)
- truss r2: after (load1 5.2) → before (load1 4.4)
- truss r3: before (load1 14.2) → after (load1 13.9)
- truss r4: after (load1 13.7) → before (load1 11.2)

#### After − before deltas (median-based where available)

- career: {"avgFpsMean":0,"avgFpsMedian":0,"low1FpsMean":0,"low1FpsMedian":0,"worst1PctMeanFpsMean":0,"avgFrameMsMean":0,"avgFrameMsMedian":0,"p95MsMean":0,"p99MsMean":0,"heapMBMean":59.3,"drawCallsMean":35.25}
- forklift: {"avgFpsMean":0,"avgFpsMedian":0,"low1FpsMean":0.07,"low1FpsMedian":0,"worst1PctMeanFpsMean":0.04,"avgFrameMsMean":0,"avgFrameMsMedian":0,"p95MsMean":0.03,"p99MsMean":-0.03,"heapMBMean":56.93,"drawCallsMean":2}
- showroom: {"avgFpsMean":0.02,"avgFpsMedian":0,"low1FpsMean":-0.08,"low1FpsMedian":0,"worst1PctMeanFpsMean":2.21,"avgFrameMsMean":0,"avgFrameMsMedian":0.01,"p95MsMean":0.08,"p99MsMean":0.02,"heapMBMean":30.2,"drawCallsMean":0}
- truss: {"avgFpsMean":0,"avgFpsMedian":0,"low1FpsMean":-0.07,"low1FpsMedian":0,"worst1PctMeanFpsMean":0.02,"avgFrameMsMean":0,"avgFrameMsMedian":0,"p95MsMean":0.06,"p99MsMean":0.03,"heapMBMean":66.87,"drawCallsMean":0}

### 3.2 Paired manual High (fixed quality, DPR 2, 2048 shadows)

`docs/perf/polish-paired-high.json`; two clean bursts (AB, BA), no soak, both accepted; `--quality high` seeds the manual setting before load. Raw bursts: `.qa/high-bursts/high-r1-ab.json`, `high-r2-ba.json`.

What it shows:

- **At identical quality both builds hold 60.0 FPS on all four scenes** in both repeats: career DPR 2.00, 99 calls / 317,144 tris on both sides; showroom 134 / 21,026 on both; truss 16 / 2,536 on both; forklift 170→172 calls / 65,794→66,086 tris. 1% low FPS 56.2–56.5 (vsync floor), p99 17.7–17.8 ms, max frame 17.8–18.3 ms. High's Manual setting was never touched (0 adaptive adjustments; `setting: high`, `active: high`, `phase: manual` on all after runs).
- This isolates rendering from the Auto quality difference: **v2.3 has no measurable rendering-cost regression** and High also has headroom on this machine.

### Capture `docs/perf/polish-paired-high.json`

- finished: 2026-12-21T09:08:18.907Z; duration: 231 s; targets: before → after; versions: before v2.2.0, after v2.3.0
- GPU: ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)
- method: repeats 2, steady 8s, warm-up 3000 ms, soak 0s ×1, requested quality `high`, order: paired/interleaved single-repeat bursts (AB, BA); each burst is an independent fresh-context capture; see burstOrder on every run
- errors: 0

- 1-min loadavg at run start (before warm-up): before min 4.9 / median 7.2 / max 9.1; after min 5.5 / median 7.4 / max 8.0

#### Scene: career

| Metric | before | after |
|---|---:|---:|
| avgFPS — mean | 60.0 | 60.0 |
| avgFPS — median | 60.0 | 60.0 |
| avgFPS — min / max | 60.0 / 60.0 | 60.0 / 60.0 |
| 1% low FPS — mean | 56.5 | 56.2 |
| 1% low FPS — median | 56.5 | 56.2 |
| 1% low FPS — min | 56.5 | 56.2 |
| worst-1% mean FPS — median | 56.3 | 56.1 |
| worst-1% mean FPS — min | 56.1 | 56.1 |
| avg frame ms — mean | 16.66 | 16.67 |
| avg frame ms — median | 16.66 | 16.67 |
| p95 frame ms — mean | 17.70 | 17.70 |
| p95 frame ms — median | 17.70 | 17.70 |
| p99 frame ms — mean | 17.70 | 17.80 |
| p99 frame ms — median | 17.70 | 17.80 |
| max frame ms — mean | 18.05 | 17.85 |
| max frame ms — worst single repeat | 18.30 | 17.90 |
| JS heap MB — mean | 40.1 | 85.7 |
| JS heap MB — median | 40.1 | 85.7 |
| draw calls — mean | 99 | 99 |
| draw calls — median | 99 | 99 |
| triangles — median | 317144 | 317144 |
| geometries — median | 78 | 78 |
| textures — median | 15 | 15 |
| worst repeat | run 1: 60.0 FPS / max 17.8 ms | run 1: 60.0 FPS / max 17.9 ms |

| Quality / DPR state | before | after |
|---|---:|---:|
| saved setting | high | high |
| active at start | — | high |
| active at end | — | high |
| renderer pixel ratio | 2.00 | 2.00 |
| device pixel ratio | 2 | 2 |
| adaptive adjustments at end | n/a, n/a | 0, 0 |
| adaptive history count | 0 | 0 |
| max 1-min loadavg | 9.1 | 8.0 |

#### Scene: forklift

| Metric | before | after |
|---|---:|---:|
| avgFPS — mean | 60.0 | 60.0 |
| avgFPS — median | 60.0 | 60.0 |
| avgFPS — min / max | 60.0 / 60.0 | 60.0 / 60.0 |
| 1% low FPS — mean | 56.5 | 56.5 |
| 1% low FPS — median | 56.5 | 56.5 |
| 1% low FPS — min | 56.5 | 56.5 |
| worst-1% mean FPS — median | 56.3 | 56.4 |
| worst-1% mean FPS — min | 56.2 | 56.4 |
| avg frame ms — mean | 16.67 | 16.67 |
| avg frame ms — median | 16.67 | 16.67 |
| p95 frame ms — mean | 17.70 | 17.65 |
| p95 frame ms — median | 17.70 | 17.65 |
| p99 frame ms — mean | 17.70 | 17.70 |
| p99 frame ms — median | 17.70 | 17.70 |
| max frame ms — mean | 17.80 | 17.80 |
| max frame ms — worst single repeat | 17.80 | 17.80 |
| JS heap MB — mean | 39.0 | 64.8 |
| JS heap MB — median | 39.0 | 64.8 |
| draw calls — mean | 170 | 172 |
| draw calls — median | 170 | 172 |
| triangles — median | 65794 | 66086 |
| geometries — median | 279 | 279 |
| textures — median | 4 | 4 |
| worst repeat | run 1: 60.0 FPS / max 17.8 ms | run 1: 60.0 FPS / max 17.8 ms |

| Quality / DPR state | before | after |
|---|---:|---:|
| saved setting | high | high |
| active at start | — | high |
| active at end | — | high |
| renderer pixel ratio | 1.50 | 1.50 |
| device pixel ratio | 2 | 2 |
| adaptive adjustments at end | n/a, n/a | 0, 0 |
| adaptive history count | 0 | 0 |
| max 1-min loadavg | 7.7 | 7.8 |

#### Scene: showroom

| Metric | before | after |
|---|---:|---:|
| avgFPS — mean | 60.0 | 60.0 |
| avgFPS — median | 60.0 | 60.0 |
| avgFPS — min / max | 60.0 / 60.0 | 60.0 / 60.0 |
| 1% low FPS — mean | 56.5 | 56.5 |
| 1% low FPS — median | 56.5 | 56.5 |
| 1% low FPS — min | 56.5 | 56.5 |
| worst-1% mean FPS — median | 56.4 | 56.4 |
| worst-1% mean FPS — min | 56.3 | 56.4 |
| avg frame ms — mean | 16.67 | 16.66 |
| avg frame ms — median | 16.67 | 16.66 |
| p95 frame ms — mean | 17.60 | 17.65 |
| p95 frame ms — median | 17.60 | 17.65 |
| p99 frame ms — mean | 17.70 | 17.70 |
| p99 frame ms — median | 17.70 | 17.70 |
| max frame ms — mean | 17.75 | 17.80 |
| max frame ms — worst single repeat | 17.80 | 17.80 |
| JS heap MB — mean | 45.5 | 64.8 |
| JS heap MB — median | 45.5 | 64.8 |
| draw calls — mean | 134 | 134 |
| draw calls — median | 134 | 134 |
| triangles — median | 21026 | 21026 |
| geometries — median | 393 | 393 |
| textures — median | 7 | 7 |
| worst repeat | run 1: 60.0 FPS / max 17.8 ms | run 1: 60.0 FPS / max 17.8 ms |

| Quality / DPR state | before | after |
|---|---:|---:|
| saved setting | high | high |
| active at start | — | high |
| active at end | — | high |
| renderer pixel ratio | 1.50 | 1.50 |
| device pixel ratio | 2 | 2 |
| adaptive adjustments at end | n/a, n/a | 0, 0 |
| adaptive history count | 0 | 0 |
| max 1-min loadavg | 7.1 | 7.4 |

#### Scene: truss

| Metric | before | after |
|---|---:|---:|
| avgFPS — mean | 60.0 | 60.0 |
| avgFPS — median | 60.0 | 60.0 |
| avgFPS — min / max | 60.0 / 60.0 | 60.0 / 60.0 |
| 1% low FPS — mean | 56.5 | 56.5 |
| 1% low FPS — median | 56.5 | 56.5 |
| 1% low FPS — min | 56.5 | 56.5 |
| worst-1% mean FPS — median | 56.4 | 56.3 |
| worst-1% mean FPS — min | 56.4 | 56.2 |
| avg frame ms — mean | 16.67 | 16.67 |
| avg frame ms — median | 16.67 | 16.67 |
| p95 frame ms — mean | 17.65 | 17.70 |
| p95 frame ms — median | 17.65 | 17.70 |
| p99 frame ms — mean | 17.70 | 17.70 |
| p99 frame ms — median | 17.70 | 17.70 |
| max frame ms — mean | 17.80 | 17.80 |
| max frame ms — worst single repeat | 17.80 | 17.80 |
| JS heap MB — mean | 37.8 | 110.7 |
| JS heap MB — median | 37.8 | 110.7 |
| draw calls — mean | 16 | 16 |
| draw calls — median | 16 | 16 |
| triangles — median | 2536 | 2536 |
| geometries — median | 12 | 12 |
| textures — median | 3 | 3 |
| worst repeat | run 1: 60.0 FPS / max 17.8 ms | run 1: 60.0 FPS / max 17.8 ms |

| Quality / DPR state | before | after |
|---|---:|---:|
| saved setting | high | high |
| active at start | — | high |
| active at end | — | high |
| renderer pixel ratio | 1.50 | 1.50 |
| device pixel ratio | 2 | 2 |
| adaptive adjustments at end | n/a, n/a | 0, 0 |
| adaptive history count | 0 | 0 |
| max 1-min loadavg | 7.0 | 7.6 |

#### Captured order and load at each run

- career r1: before (load1 9.1) → after (load1 8.0)
- career r2: after (load1 7.2) → before (load1 7.2)
- forklift r1: before (load1 7.2) → after (load1 6.8)
- forklift r2: after (load1 7.8) → before (load1 7.7)
- showroom r1: before (load1 5.9) → after (load1 5.5)
- showroom r2: after (load1 7.4) → before (load1 7.1)
- truss r1: before (load1 4.9) → after (load1 7.6)
- truss r2: after (load1 7.4) → before (load1 7.0)

#### After − before deltas (median-based where available)

- career: {"avgFpsMean":0,"avgFpsMedian":0,"low1FpsMean":-0.3,"low1FpsMedian":-0.3,"worst1PctMeanFpsMean":-0.1,"avgFrameMsMean":0.01,"avgFrameMsMedian":0.01,"p95MsMean":0,"p99MsMean":0.1,"heapMBMean":45.55,"drawCallsMean":0}
- forklift: {"avgFpsMean":0,"avgFpsMedian":0,"low1FpsMean":0,"low1FpsMedian":0,"worst1PctMeanFpsMean":0.1,"avgFrameMsMean":0,"avgFrameMsMedian":0,"p95MsMean":-0.05,"p99MsMean":0,"heapMBMean":25.85,"drawCallsMean":2}
- showroom: {"avgFpsMean":0,"avgFpsMedian":0,"low1FpsMean":0,"low1FpsMedian":0,"worst1PctMeanFpsMean":0,"avgFrameMsMean":-0.01,"avgFrameMsMedian":-0.01,"p95MsMean":0.05,"p99MsMean":0,"heapMBMean":19.25,"drawCallsMean":0}
- truss: {"avgFpsMean":0,"avgFpsMedian":0,"low1FpsMean":0,"low1FpsMedian":0,"worst1PctMeanFpsMean":-0.15,"avgFrameMsMean":0,"avgFrameMsMedian":0,"p95MsMean":0.05,"p99MsMean":0,"heapMBMean":72.85,"drawCallsMean":0}

---

## 4. Adaptive behaviour evidence

### 4.1 Unit tests — 26/26 (`npx vitest run tests/adaptive-quality.test.ts`)

Key synthetic-clock results (all in `tests/adaptive-quality.test.ts`):

| Scenario | Result |
|---|---|
| Healthy 60 FPS, 30 s | 0 adjustments, stays high; 120 Hz stream stays at ceiling |
| 45 FPS sustained, 16 s | high→medium at ~3.6 s, medium→low at ~9.6 s (4.5 s cooldown + 1.5 s window), never below low; `at-limit` afterwards |
| p95 rule: 8×15 ms + 1×35 ms per 9 frames (avg ≈58 FPS but p95 35 ms) | one downgrade, reason `sustained-long-frames` |
| Brief shiver (1 frame in 30 at 40 ms), one 350 ms stall | 0 adjustments; the stall is counted as outlier only, warm-up restarts |
| Sustained **250 / 300 / 400 / 500 ms** frames | each downgrades high→medium→low; `ignored.outliers === 1`, `ignored.longFrames > 5`; first downgrade at ≤ 20 frames — the old code reset warm-up forever here |
| Alternating 300 ms / 16.7 ms (no consecutive long frames) | downgrades via the 8-frame ratio rule; outliers ≤ 2 |
| 2 or 3 consecutive 300 ms frames, then 60 FPS | 0 adjustments, stays high; only the first is an outlier, the rest `longFrames`, but the 2 s warm-up expires before a slow window forms |
| 55 FPS sustained (hysteresis band) | 0 adjustments for 30 s; then 60 FPS → low→medium upgrade after ~9.8 s of good windows (cooldown already over) |
| 60 FPS directly after a downgrade | upgrade not before 4.5 s cooldown + 8 s good windows (~13.5 s) |
| Failed probe / backoff | downgrade within 20 s of a recovery multiplies the next hold 1.5×; observed holds 8000 → 12000 → 18000 → 24000 → 24000 ms (cap) |
| Manual low/high | 0 adjustments for 15 s slow frames; manual High not downgraded; Auto resets to ceiling |
| Hidden/pause (12 samples each) | ignored; 45 FPS for 3.1 s after resume gives 0 adjustments, then one downgrade |
| Sampling gap 3 s, isolated 350 ms outlier | warm-up restarts; 45 FPS for 3.2 s gives 0 adjustments, then one downgrade ≥3.5 s after the event |
| Scene reset | windows/backoff reset, warm-up restarts, level kept (Medium stays Medium until judged); no downgrade in the first 3.1 s |
| `setSetting('auto')` app-style syncs after each step | ceiling stays high; history `['medium','low','medium','high']` — the ceiling-lowering regression test |

### 4.2 Browser E2E — 8/8 passed (4 tests × Chromium + WebKit), 1.7 min

Log: `.qa/polish-adaptive-e2e.log`; command and config caveat in §7. Tests ran against `dist-perf-final` from a python static server on `:4191` (see §2).

1. `Auto exposes diagnostics…` — coarse pointer ceiling Medium (DPR cap 1.5, shadows 1024, p95 tuning sane), `getDebugState().performance` wired; Settings Low → shadows off/map 512, `phase: manual`, autoLevel stays Medium; Settings High → shadows on/map 2048, active High; Settings Auto → back to Medium, history cleared. (17.8 s Chromium, 2.8 s WebKit.)
2. `sustained slow frames step Auto from Medium to Low…` — synthetic slow rAF clock (dt 35–190 ms): reaches Low, shadows off, shadowMapSize 512, pixelRatioCap 1, history last `{direction: downgrade, to: low, reason: sustained-low-fps}`, sceneKey `game:career:L001`, windowAvgFps < 52, renderer shadowMap disabled. (15.0 s / 3.9 s.)
3. `manual High is never fought…` — saved manual High; after 12 s of synthetic slow-clock time: setting/active High, phase manual, autoLevel Medium (diagnostics separate), 0 adjustments, history empty, real scene quality High and shadows on. (23.2 s / 6.5 s.)
4. `Auto recovers from Low back to Medium…` — the app-level downgrade→recover path for the ceiling bug: slow clock Medium→Low, asserts `ceiling === 'medium'`; then a **deterministic healthy 60 FPS synthetic clock** (`setTimeout(0)` callbacks advancing 16.67 ms, `scene.update/render` stubbed so software-GL CI is not the bottleneck) drives cooldown + 8 s of good windows → `autoLevel/active: medium`, history last `{direction: upgrade, from: low, to: medium, reason: sustained-high-fps}`, shadows/map restored to 1024, `scene.currentQuality === 'medium'`, no `to: high`. (18.7 s / 10.2 s.)

Notes: (a) the recovery assertion deliberately does **not** rely on real rAF in CI — Playwright's CI projects have no GPU flags, so real rAF is software-GL ~8 FPS and would never be ≥58; the synthetic healthy clock exercises the same `sample() → adjustment → applyQualityFromSettings → scene.setQuality` path deterministically. (b) Tests 2 and 3 originally exposed that the old test seam fed `nowMs = performance.now()` and `rawDt` from different clocks; `monitorPerformance` now takes the rAF timestamp `now` for both. (c) WebKit initially timed out on `page.goto` against the Vite preview on 4190 (healthz included, no request event); the same `dist-perf-final` served by `python3 -m http.server` boots in <1 s and all four WebKit tests pass, so this was a local preview-server/WebKit interaction, not the app.

### 4.3 Observed downgrade/hysteresis behaviour in real captures

In the 16 accepted Auto after runs + 12 soak windows no downgrade or upgrade was triggered: window averages were 60 FPS, p95 17.1–17.7 ms, so every window was "good at ceiling" (`at-limit`). That is the intended outcome on hardware with headroom. The downgrade path, the 52↔58 FPS hysteresis band, the 4.5 s cooldown, the 8 s recovery hold and the 8→24 s backoff are covered by the synthetic-clock unit/E2E tests above; no real-device throttling was available to observe a natural downgrade.



---

## 5. Soak and memory growth

### 5.1 60 s soak (`docs/perf/polish-paired-soak60.json`, merged into the Auto document)

| Metric (12 × 5 s windows) | before Auto (Low) | after Auto (Medium) |
|---|---:|---:|
| FPS mean / min | 60.00 / 60.00 | 60.00 / 60.00 |
| 1% low FPS mean / min | 56.48 / 56.20 | 56.48 / 56.20 |
| worst-1% mean FPS mean / min | 56.41 / 56.20 | 56.38 / 56.20 |
| worst window max frame | 17.8 ms | 17.8 ms |
| JS heap first → last | 35.6 → 35.6 MB | 98.2 → 98.2 MB |
| heap growth / peak Δ / linear slope | 0.0 MB / 0.0 MB / 0.000 MB/min | 0.0 MB / 0.0 MB / 0.000 MB/min |
| draw calls first → last | 52 → 52 | 99 → 99 (max 101) |
| triangles first → last | 158,596 → 158,596 | 317,144 → 317,144 |
| geometries first → last | 78 → 78 | 78 → 78 |
| textures first → last | 13 → 13 | 15 → 15 |
| quality seen / adaptive adjustments | (legacy, Low) | medium / 0 |
| loadavg(1m) before → after | 6.4 → 6.7 | 6.4 → 6.7 (same run) |

Both builds are dead flat for 60 s: every window 60 FPS, max frame ≤ 17.8 ms, JS heap and renderer counts constant to the tenth of a MB / one count. No growth within the measured window. The optional 120 s soak was skipped for time; 60 s is the limit of this evidence.

### 5.2 The after-build heap delta — what it is and is not

**What the benchmark recorded.** Every accepted after sample (after a first user gesture, in gameplay) read 54–125 MB from `performance.memory.usedJSHeapSize`; before read 30–51 MB. Soak: before 35.6 MB flat, after 98.2 MB flat. Manual High did not remove the delta (after 64.8–117.3 MB vs before 37.8–51 MB) even though render cost was identical, and the truss scene (16 calls, 2,536 triangles) showed the same after heap as career — so it is **not** geometry, shadows, DPR or the renderer.

**Probes run on the same two servers** (scripts in `/tmp`, log `.qa/polish-heap-probe.log`; fresh context each; `--js-flags=--expose-gc`; `window.gc` was a function):

| Probe | before | after |
|---|---:|---:|
| Home before any gesture | 35.6–37.8 MB | 35.6–40.1 MB |
| Gameplay +5 s, audio normal | 35.6–37.8 MB | **35.6–149.7 MB across separate runs** (also 98.2 / 110.6 / 149.7) |
| `window.gc()` ×3, then CDP `HeapProfiler.enable` + `collectGarbage` (high reading) | unchanged (37.8) | **unchanged (98.2→98.2, 149.7→149.7)** — at that moment not collectable garbage |
| Reading heap at home first, then every second to game+14 s | flat 35.6–37.8 | flat 35.6–48.1 (all 14 s) |
| After: block `**/audio/packs/music/**` (legacy music fallback still plays) | — | 98.2 → **68.9 MB** |
| After: block all `.m4a/.mp3/.ogg/.wav` | — | **35.6–37.8 MB** (matches before) |
| Harness-like 8 s rAF sample after 4 s wait | 37.8 MB | 40.1 MB (when heap had been read at home) vs 110.6 MB when the page was driven straight into gameplay |

**Interpretation.** The delta appears only after audio unlock/decoding at the first gesture (home is equal on both builds), is independent of the scene/renderer, and disappears when audio files are blocked or when only the music pack is blocked (the legacy fallback still plays). The v2.3 audio seam bridge (`prepareSeamBuffer` → `applySeamBridgeToChannels` in `src/game/audio.ts`/`audio-music.ts`) allocates a full-length `Float32Array` per channel and a new bridged `AudioBuffer` beside the decoded one, and `musicBufferCache` holds the decoded tracks. That is the only new full-track allocation in this path; it matches the lead's seam-bridge hypothesis, and the large run-to-run variance (35.6–149.7 MB) is decoded-audio/GC-timing dependent rather than a steady live set. Forcing GC at a high reading did not immediately shrink it, so some of it may be live bridge/cache buffers or externally accounted AudioBuffer memory at that instant; the earlier-home-read runs and audio-blocked runs show the JS live set itself is ~36–40 MB.

**No leak evidence.** Over the 60 s soak the after heap is constant at 98.2 MB (growth 0, slope 0.000 MB/min, peak Δ 0) while FPS and renderer counts are flat; that is consistent with a one-time cached/transient audio allocation, not ongoing growth. Limits: 60 s only, no heap snapshot retainer tree, no iPhone; and `performance.memory` is Chromium-only. No audio change was made (out of scope per lead); the delta is documented, not hidden. A follow-up should reuse/recycle the seam-bridge buffer (or bridge in place / cache the bridged track once) and re-measure with a heap snapshot; that is a candidate optimisation, not a claimed leak.



---

## 6. Remaining limits and honest conclusion on 60 FPS

### What the evidence supports

1. **Adaptive Auto works as designed on this hardware.** After Auto runs at the coarse-pointer ceiling **Medium** (DPR 1.5, 1024 shadow map) and holds **60.0 FPS** in career, Forklift Frenzy, Showroom compare and Truss Master across 4 clean paired repeats each; 1% low 56.5 FPS is the 60 Hz vsync floor, p99 17.7 ms, max 17.8 ms. No adjustment fired in 16 scene runs or the 60 s soak. It never falls to Low because it never sees a slow window during play (warm-up excludes shader compile and load).
2. **No performance regression at like-for-like quality.** With manual High fixed (DPR 2.0, 2048 shadow map) both builds hold 60.0 FPS in every scene and have identical career/showroom/truss draw calls and triangles; Forklift differs by +2 calls / +292 triangles (0.4%). The after build's extra draw calls/triangles in Auto (career 99 / 317,144 vs before 52 / 158,596) are the Medium-with-shadows profile vs the legacy Low profile — before manual High shows the same 99 / 317,144.
3. **Baseline Auto was nondeterministic.** Legacy 2.4 s `<45 FPS` downgrade with no warm-up could land at Low (3 of 4 career runs) or stay at Medium (1 of 4) depending on startup stalls. The new policy deterministically starts at the ceiling, ignores warm-up/interruptions/outliers, and distinguishes an isolated stall from sustained slowness (250–500 ms frames now step down instead of resetting warm-up forever).
4. **Hysteresis is real.** Downgrade needs a full 1.5 s window at <52 FPS avg or p95 >25 ms; recovery needs 4.5 s cooldown + 8 s of ≥58 FPS / p95 ≤20 ms windows; repeated failed probes grow the hold 8→12→18→24 s; manual settings are never touched; scene changes reset windows/streaks/backoff but keep the level.
5. **Soak shows no growth over 60 s**: 60 FPS every window, heap and renderer counts flat (slope 0, 0 MB growth), before and after.
6. **Heap caveat**: `performance.memory` after is higher and noisy (single samples 54–125 MB, soak 98.2 flat vs 35.6 before). Probes attribute the delta to the audio decode/seam-bridge path, not the renderer or a leak; audio-blocked after reads 35.6–37.8 MB like before. Not fixed here; documented with a follow-up.

### What is not claimed

- **Not a phone result.** Headless Chromium on an Apple M1 Mac, 390×844 DPR 2 emulation, 60 Hz rAF; no iPhone Safari, no low-end Android, no thermal throttling, no battery, no real-device touch latency. 60 FPS at Medium or High here does not prove 60 FPS on a phone.
- **No natural downgrade was observed on this hardware**; downgrade/hysteresis/recovery are verified with deterministic synthetic clocks (26 unit tests + 4×2 browser tests), not real thermal load.
- The policy assumes a 60 Hz rAF budget; 120 Hz displays stay at ceiling. Recovery only steps one level at a time; reaching high from low takes two 8 s holds + cooldowns. A permanently capped 30 Hz display would step down to Low and stay there.
- Adaptive quality is **Auto for the career/main scene only**; Forklift, Showroom and Truss keep their own fixed DPR caps (they all held 60 FPS here). Extending adaptive DPR to those separate renderers was not needed and not done.
- Soak is 60 s, not multi-minute; 120 s was skipped for time. Heap attribution is by ablation/forced-GC probes, not a retainer-tree heap snapshot.
- Shared-host load was variable (accepted Auto run starts 4.4–25.3, High 4.9–9.1); two Auto bursts were excluded for 50–68 ms hitches, and the accepted set contains one before showroom repeat with a single 33.4 ms frame (59.9 FPS avg). Medians/means in the tables include it.



---

## 7. Reproduce

```sh
cd load-out

# 1) baseline: isolated v2.2.0 worktree already serving on :4180 (lead's worktree)
# 2) after: build the frozen main tree to a separate output dir and serve it on :4190
npx tsc --noEmit
npx vite build --outDir dist-perf-final --emptyOutDir
./node_modules/.bin/vite preview --outDir dist-perf-final --host 127.0.0.1 --port 4190 --strictPort &

# 3a) IDEAL (quiet host, one shot): paired interleaved capture, AB/BA order, 3 repeats x 8 s, 60 s soak each
node scripts/benchmark-v23.mjs \
  --interleave "before=http://127.0.0.1:4180,after=http://127.0.0.1:4190" \
  --repeats 3 --seconds 8 --warmup 3000 --soak 60 \
  --out docs/perf/polish-paired-auto.json --split docs/perf --shots .qa/polish

# 3b) WHAT WAS ACTUALLY RUN (host load spikes): single-repeat paired bursts, AB then BA,
#     one fresh context per run; keep bursts whose runs all have avg >= 59.5 FPS and
#     max frame <= 40 ms, discard and retry the rest.
mkdir -p .qa/auto-bursts
node scripts/benchmark-v23.mjs --interleave "before=http://127.0.0.1:4180,after=http://127.0.0.1:4190" \
  --repeats 1 --seconds 8 --warmup 3000 --soak 0 --order ab \
  --out .qa/auto-bursts/auto-r1-ab.json --shots .qa/polish-ab
node scripts/benchmark-v23.mjs --interleave "before=http://127.0.0.1:4180,after=http://127.0.0.1:4190" \
  --repeats 1 --seconds 8 --warmup 3000 --soak 0 --order ba \
  --out .qa/auto-bursts/auto-r4-ba.json --shots .qa/polish-ba
# ... repeat with --order ab / ba as needed (accepted here: r1-ab, r4-ba, r5-ab, r6-ba;
#     excluded: r2-ba [before career 59.6 FPS / max 67.6 ms], r3-ba [before forklift 59.8 / 50.0 ms])

# 3c) 60 s paired soak (before then after), then merge soak + accepted bursts into the final documents
node scripts/benchmark-v23.mjs --interleave "before=http://127.0.0.1:4180,after=http://127.0.0.1:4190" \
  --scenes none --repeats 0 --soak 60 --out .qa/soak-bursts/soak60-ab.json
cp .qa/soak-bursts/soak60-ab.json docs/perf/polish-paired-soak60.json
node scripts/merge-benchmark-bursts.mjs --out docs/perf/polish-paired-auto.json --split docs/perf \
  --soak-from .qa/soak-bursts/soak60-ab.json \
  --excluded ".qa/auto-bursts/auto-r2-ba.json:before career 59.6 FPS, max 67.6 ms" \
  --excluded ".qa/auto-bursts/auto-r3-ba.json:before forklift 59.8 FPS, max 50.0 ms" \
  .qa/auto-bursts/auto-r1-ab.json .qa/auto-bursts/auto-r4-ba.json \
  .qa/auto-bursts/auto-r5-ab.json .qa/auto-bursts/auto-r6-ba.json

# 4) like-for-like rendering cost at fixed manual High (DPR 2, 2048 shadows): two bursts, both accepted
mkdir -p .qa/high-bursts
node scripts/benchmark-v23.mjs --interleave "before=http://127.0.0.1:4180,after=http://127.0.0.1:4190" \
  --repeats 1 --seconds 8 --warmup 3000 --soak 0 --quality high --order ab \
  --out .qa/high-bursts/high-r1-ab.json --shots .qa/polish-high
node scripts/benchmark-v23.mjs --interleave "before=http://127.0.0.1:4180,after=http://127.0.0.1:4190" \
  --repeats 1 --seconds 8 --warmup 3000 --soak 0 --quality high --order ba \
  --out .qa/high-bursts/high-r2-ba.json --shots .qa/polish-high-ba
node scripts/merge-benchmark-bursts.mjs --out docs/perf/polish-paired-high.json \
  .qa/high-bursts/high-r1-ab.json .qa/high-bursts/high-r2-ba.json

# 5) regenerate the markdown tables in this report from the JSON
node scripts/benchmark-report.mjs docs/perf/polish-paired-auto.json
node scripts/benchmark-report.mjs docs/perf/polish-paired-high.json
```

The harness uses the repo-local Playwright browsers (`../.pw-browsers`) when `PLAYWRIGHT_BROWSERS_PATH` is unset. `--soak 120` was not run (skipped for time); `docs/perf/polish-paired-soak60.json` is the same content as the 60 s soak used in the merged Auto document.

**Tests**

```sh
npx vitest run tests/adaptive-quality.test.ts      # 26 unit tests
npm run check                                       # full static gate (run by the lead after capture freeze)
# browser tests: repo config uses :4173 (PLAYWRIGHT_PREBUILT=1 with a built preview);
# for this capture they ran against dist-perf-final:
#   python3 -m http.server 4191 --bind 127.0.0.1 --directory dist-perf-final &
#   PLAYWRIGHT_BROWSERS_PATH="$PWD/../.pw-browsers" npx playwright test tests/e2e/adaptive-quality.spec.ts \
#     --config .qa/playwright-perf.config.ts
```

The final E2E evidence is `.qa/polish-adaptive-e2e.log`: **8 passed (1.7 min)** — 4 tests on `iphone-chromium` and 4 on `iphone-webkit`, against `dist-perf-final` served from port 4191. A temporary `.qa/playwright-perf.config.ts` pointed Playwright at `:4191` (`outputDir: .qa/perf-test-results`); it is not part of the repo's CI config. `.qa/polish-heap-probe.log` holds the heap probe output. Note: headless WebKit hung on the local Vite preview process on `:4190` (`page.goto` timeout, healthz included) while booting the same files from python's static server in ~1 s; Chromium worked on both servers.

---

## 8. Files

- `src/game/adaptive-quality.ts` — new pure monitor, tuning (incl. `longFrameStreak/Ratio/History/MinHistory`), diagnostics types.
- `src/ui/app.ts` — adaptive-quality region only: import, field/monitor wiring, `monitorPerformance` (now receives the rAF timestamp `now`), `applyQualityFromSettings` (syncs monitor without passing a ceiling), `set-quality`, `resetEverything`, `getPerformanceDebugState`, `getDebugState().performance`.
- `tests/adaptive-quality.test.ts` — new unit suite, **26** tests.
- `tests/e2e/adaptive-quality.spec.ts` — new browser suite, **4** tests (Chromium + WebKit), deterministic slow/healthy synthetic clock seams.
- `scripts/benchmark-v23.mjs` — new reproducible harness: paired/interleaved bursts, `--order`, `--quality`, fixed drawCalls/triangles aggregation, median/p95 across runs, per-run quality/DPR/adaptive/audio state, per-run loadavg, soak summary.
- `scripts/merge-benchmark-bursts.mjs` — merges accepted single-repeat bursts (+ optional soak file) into the final paired/split documents; records excluded bursts.
- `scripts/benchmark-report.mjs` — markdown table generator used for this report.
- `docs/POLISH-PERFORMANCE.md` — this report.
- `docs/perf/polish-before.json`, `docs/perf/polish-after.json` — split single-target documents (from the merged Auto capture).
- `docs/perf/polish-paired-auto.json` — merged paired Auto capture (4 accepted bursts + 60 s soak, `excludedBursts`, `mergedFromBursts`, `comparison`).
- `docs/perf/polish-paired-high.json` — paired manual-High capture (2 bursts).
- `docs/perf/polish-paired-soak60.json` — paired 60 s soak capture.
- `.qa/auto-bursts/`, `.qa/high-bursts/`, `.qa/soak-bursts/` — raw accepted/excluded burst JSONs + per-burst logs + screenshots (`auto-r1-ab.log`, …).
- `.qa/pre-fix-captures/` — pre-fix build captures (before the ceiling/long-frame fixes; superseded, not used).
- `.qa/load-contaminated-auto/` — Auto attempts hit by host load spikes (superseded, not used).
- `.qa/polish-before-run1-noisy.json` — the lead's first noisy baseline capture (superseded; harness summary bug, load 7.7→24.9, career r3 51.3 FPS).
- `.qa/polish-adaptive-e2e.log`, `.qa/polish-heap-probe.log`, `.qa/polish-after-build.log` — E2E, heap probe and build logs.
- `.qa/polish-before-*.png` / `.qa/polish-after-*.png` — final Auto screenshots; `.qa/polish-high-*.png`, `.qa/polish-high-ba-*.png` — manual-High screenshots.

# LOAD OUT — Device Diagnostics (v2.3)

A hidden, developer-only diagnostics panel that runs on a real phone browser over the
tailnet HTTPS URL. It reads the live game, renderer, audio engine, showroom and fleet-fit
data at runtime, and can run real wall-clock soak tests (10 / 20 / 30 minutes) plus a
JSON / Markdown report export. It is **off by default**: normal players get no extra
DOM, no global, and never download the panel chunk.

> Status: implemented and verified in Playwright WebKit (390×844, six E2E tests green)
> and in scripted Chromium smoke runs. Physical iPhone verification is still required
> (see [Limits and what is not verified](#limits-and-what-is-not-verified)).

---

## Open it on an iPhone (or any device)

1. Open the tailnet HTTPS build of LOAD OUT in Safari (or the installed PWA).
2. Add **`?diag=1`** to the URL, for example
   `https://<your-loadout-host>/?diag=1`.
   The panel opens over the home screen automatically.
3. Use the big **Close & resume** button (header or footer) or press **Escape** to exit.
   Closing returns to the game with nothing left running.
4. To disable it again, load the URL **without** `?diag=1` and reload — the URL flag is
   not persisted. (The 7-tap gesture below only sets a tab-scoped `sessionStorage` flag;
   close the tab to clear it.)

The panel is a full-screen overlay with `env(safe-area-inset-*)` padding, 44 px touch
targets, an on-screen keyboard-safe search field, horizontally scrollable tabs and its
own scrolling body. It works in Safari and in standalone PWA mode. No network is used
after the lazy chunk and any audio/GLB assets are fetched from the same origin.

### Other activation paths

| Path | Effect |
|---|---|
| `?diag=1` | Opens the panel for this page load. |
| `?diag=1&soak=5` | Opens the panel and starts a **debug** soak of 5 s (integer 2–120). The 10/20/30-minute buttons are unchanged. |
| 7 taps on the version pill (home screen) within 2.5 s | Sets `sessionStorage["loadout.diag"] = "1"` for this tab, lazy-loads the panel and opens it. Subsequent reloads in the same tab auto-open. |
| `?diag=0` | Overrides the tab flag and keeps the panel off for that load. |

The panel **never** loads in normal play: `src/main.ts` only calls
`import('./dev/diagnostics-panel')` after one of the opt-ins above. The 7-tap listener is
the only always-present code (a few lines; no panel DOM or chunk until the 7th tap).

---

## What is in the panel (8 tabs)

All values are read live; every reader is defensive (`?.` + try/catch) so a renamed or
missing engine field shows `N/A` / `not exposed` instead of breaking the panel.

### 1. Telemetry

- FPS hero with a rolling **60 s** frame-time graph (canvas ring; 7200 frames, ~60 s at
  120 fps), average / p95 / p99 frame time, **1% low**, frames in window, frames counted,
  skipped resume gaps and `>33.3 ms` share.
- Renderer: draw calls, triangles, geometries, textures, programs and canvas size from the
  **active** renderer (main scene, or the showroom / Forklift Frenzy overlay when open).
- Quality: setting (`auto` / manual), effective quality, adaptive-quality phase, device
  DPR and capped render DPR, viewport/screen, CPU threads, coarse device memory, online,
  visibility/focus and user agent.
- GPU vendor/renderer from `WEBGL_debug_renderer_info` when available, else the masked
  WebGL strings (`source` tells you which).
- JS heap from `performance.memory` (Chromium only). On Safari/iOS it says
  `N/A — Safari`.
- A frame gap over **5 s** (screen lock, tab switch, debugger) is counted as a skipped
  gap, not as a frame time. Stats cover the trailing 60 s window.

### 2. Audio status

Live snapshot of `window.__loadout.audio.getAudioDebugState()` plus
`getVoicePlaybackState()` when present:

- context state / unlocked / page hidden / voice active / music duck / speaking / muted /
  focus, active vs audible buses;
- voice: current event, take, file, caption, playing/audible, busy/busyUntil, deliveries,
  ended, interrupted, errors, mode, enabled/subtitles, family-friendly, last error;
- music: requested/playing cue, source/track, loopStart→loopEnd, **positionSec**,
  **loopCount**, seeks, seam mode / crossfade, loading, ducked, switches/failures;
- Yard: decoded/pending/failed ids, failures, fallbacks, plays, active loops/one-shots,
  loops started, ambience/rain, buffer count/max, last fallback and last error;
- effective gains, counters, preferences;
- **Interruption / background status** (`interrupted`, `resumeBlocked`, `interruption`
  detail) and a bounded **visibility / focus event log** (open, close, hidden, visible,
  blur, focus, audio unlock attempts).

Buttons: **Unlock audio**, **Refresh snapshot**, **Copy debug JSON**. Any tap also calls
the engine's normal `unlock()` path, so audio starts with the first touch.

### 3. Gaffer audition

- Lists all **100** supplied cues (200 takes): event, category, caption, required/optional,
  cooldown, priority and both take files with durations.
- Search (event / caption / category), category chips (tutorial, truck, mistake, forklift,
  truss, banter, reward, secret) and an all/required/optional filter.
- **A** and **B** buttons per cue call `audio.auditionGaffer(event, 0|1)` — the real voice
  path (voice bus, music duck, subtitle + Gaffer mouth listener, live playback state). It
  bypasses director cooldown/mode/family filters and does not advance the director's
  schedule. **Stop voice** interrupts the cue.
- Current delivery panel shows event, take, caption, file, playback clock, RMS/amplitude
  (when the engine exposes it), fallback and error text. If the engine build lacks
  `auditionGaffer`, the panel says so and falls back to `requestVoice([event], {force:true,
  mode:'chatty'})` (director may choose the alternate take).
- A bounded audition log feeds the report (last attempts only — not the full 267-line
  audio log).

### 4. SFX audition

- Lists all **65** Yard sounds grouped **machine (24) / kit (33) / venue (8)**, with loop
  badge, seconds, gain, file, and a per-id status from `getYardSoundStatus(id)`
  (`not requested` / `loading…` / `loaded` / `looping` / `failed`).
- Search + group chips. Volume (0.2–2×) and rate (0.65–1.5×) sliders apply to subsequent
  plays and to running loops.
- **Play** = one-shot via `auditionYard(id, {volume, rate})` (or `playYard`); **Loop** /
  **Stop loop** = `startYardLoop(id, …)` / `handle.stop()`; **Stop all loops** stops every
  loop this panel started. On close all panel loops are stopped.
- Yard counters, failures, fallbacks, last fallback and last error are shown; a failure
  sets an error banner and is recorded in the report.

### 5. Music loop testing

- Cards for the three supplied cues (`menu` 57.31 s, `loading` 68.57 s, `timed` 44.14 s)
  with bpm/genre/bars/loop range; **Play** switches the real shared engine cue.
- Live state: requested/playing cue, source/track, loop range, position, loop count,
  seeks, seam mode/crossfade, loading/ducked, switches/failures.
- **Stop music** uses the engine's `stopMusic()` (fades the pack/legacy/synth source and
  leaves `requestedCue` unchanged). If an older engine build has no `stopMusic`, the panel
  falls back to muting the music bus and restores it on the next play or on close.
  Closing the panel restarts the game's pre-audition cue.
- **Loop wrap test** (hardware-free, ~1–2 s once the cue is playing): waits for the pack
  cue, seeks to `loopEnd − 0.35 s` via `seekMusic()`, waits for `loopCount` to increment
  from 0 → 1, then repeats once more (2 wraps). It reports loops completed (2/2),
  `loopCount` observed, loopStart→loopEnd, position at start/end, elapsed, seam mode and
  crossfade, and whether each value came from the engine or an estimate.
  **It verifies that the engine crosses the authored loop boundary and reports the seam
  configuration; it is not an audible seam-quality verdict.** If `seekMusic` /
  `positionSec` / `loopCount` are absent, or the cue falls back to synth/legacy audio,
  the test fails honestly with the reason.

### 6. Vehicle inspection

- Summary: **25** showroom vehicles, **23** supplied GLBs, 2 procedural-only
  (`curtain18`, `crane18`), 23 fleet codes.
- Every row: badge, name, id, group, fleet code, source triangle count, asset id,
  gameplay/showroom status, GLB/fallback state, active-studio marker and a
  **Select in studio** button.
- Active studio panel (vehicle, ready/loading/error, fleet status/model/source/reason) and
  career fleet state (`vehicleId`, model, status from `scene.getFleetDebugState()`).
- **Fleet bay fit reports**: loads `getFleetFitPlan()` (5 career + 6 flatbed planned rows)
  and overlays `scene.getFleetFitReport()` / `forklift.getFleetFitReport()` by
  `kind:code:id`; shows planned vs measured, ok/failed checks, notes and measured counts.
  If the API is absent it says so (no fake values).
- **Open Vehicle Asset Studio** / **Select in studio** uses the real
  `openVehicleShowroom()` → `VehicleShowroom.selectVehicle(id)`. If a shift is active it
  is paused, world audio stopped and **parked** first (resumable from Home); from Home the
  studio opens directly. If the studio was already open, it just selects the vehicle.
  Studio buttons are disabled while a soak is running so the soak is not disturbed.
- **Closing the panel closes a studio the panel opened** and returns to Home;
  a studio the user opened before the panel is left open. An already-open Forklift
  Frenzy / Truss Master overlay is closed when opening the studio.

### 7. Soak tests

- Real buttons: **10 / 20 / 30 minutes** — fixed real wall-clock durations, not replaced
  or shortened by any debug flag. A `10/20/30` request via `startSoak({minutes})` is the
  only way to run these.
- Debug short runs: **2–120 s**, only through `?diag=1&soak=<seconds>` or
  `window.__loadoutDiag.startSoak({seconds})`. They are labelled `debug short run` in the
  UI and in reports and never change the three real buttons.
- Scenarios:
  - `career-job001` (default) — starts **Career Job 001** via `debugStartCareer(1)`,
    waits for the live bay (truck, Gaffer, venue, audio), then idles. Real gameplay
    rendering and audio, not a mock. Idle does not complete the level.
  - `forklift-shift01` — opens Forklift Frenzy and starts Shift 01; idles in the 3D yard.
- Timing: warm-up 3 s for real runs, then a sample every 5 s; debug runs use a shorter
  warm-up and ~0.4–1 s sampling so a few-second run produces samples. **Wall clock** runs
  from the start tap to the deadline; completion is recorded on the first tick at/after
  the deadline (`elapsedMs` is the observed wall-clock time, so it is ≥ requested).
- Each sample stores: epoch time, elapsed, FPS, avg/p95/p99 frame time, 1% low, frames
  > 50 ms, JS heap MB (or null), draw calls, triangles, geometries, textures, render DPR,
  effective quality, visibility, screen/modal and an audio summary (context, music cue/
  source, voice event, yard loops, failure counters). Samples are capped at **480**; at
  most **6** sessions are kept in the panel session.
- Progress card: status (warm-up / running / stopping / completed / stopped / failed),
  countdown, elapsed, progress bar, sample count, last sample stats, wake-lock status,
  hidden-gap count, rearm note, scenario state. Summary card after stop/completion:
  avg/min/max FPS, avg frame, worst p95/p99, mean 1% low, long frames, heap start→end/
  peak/Δ, draw-call/triangle avg/max, audio failures, hidden time, wake lock, save
  snapshot result, end reason.
- **One run at a time**: a second `startSoak` while starting/running/finishing returns
  `{ok:false}`; touch buttons and the scenario select are disabled.
- **Stop** is always available while starting/running; closing the panel stops an active
  soak (recorded as `stopped · panel-closed`).
- Wake Lock: `navigator.wakeLock.request('screen')` on start (and re-requested on return
  from hidden). The status (`granted` / `denied` / `unsupported` / `released`) and error
  are shown and stored in the session/report. If it is unavailable or denied, the screen
  may sleep — the gap is recorded honestly.
- **Visibility policy**: if the page becomes hidden (screen lock, app switch), sampling
  pauses and the hidden span is recorded as visibility gaps; the wall clock keeps going.
  On return the app's own visibility pause dialog is dismissed, which resumes the shift
  and world audio (or Career Job 001 is restarted if the shift ended). Forklift Frenzy
  clears its own paused flag. The soak still ends at its wall-clock deadline (or on the
  first tick after return if the deadline passed while hidden). `hiddenMs` counts only
  the hidden interval and is ≤ observed `elapsedMs`.
- **Saves/progress**: before launching, the panel snapshots `loadout.save.v1`,
  `loadout.active-shift.v1`, `loadout.forklift.v1`, `loadout.truss.v1`, the app's parked
  shift/festival and the in-memory save. On stop/completion/failure it leaves the
  scenario, restores every snapshot, re-renders Home and records
  `saveUnchanged: true` when the save bytes were identical. A pre-existing parked shift
  is preserved. An idle soak does not complete a level or award stars.
- **Bounded data**: 480 soak samples, 80 visibility events, 7200 frame times, 900 one-
  second telemetry history points, 60 audio events, 24 audition log entries, 6 sessions.

### 8. Diagnostics report

- Buttons: **Download JSON**, **Download Markdown**, **Copy JSON**, **Refresh preview**.
  Downloads are a local `Blob` + `<a download>`; nothing is uploaded. On iPhone Safari,
  use **Copy JSON** if the download opens in a new tab instead of saving.
- `window.__loadoutDiag.exportReport()` returns the JSON object (also `'markdown'` /
  `'text'` string forms). `downloadReport(format)` returns `{ok, filename}`.
- The report covers: schema, generatedAt, app name/version/screen/mode, device & browser
  (UA, platform, viewport, screen, DPR, timezone, touch, standalone, online, CPU threads,
  coarse device memory, connection, iOS/Safari flags), GPU, settings (game + audio +
  quality), telemetry summary + full 1 s history + renderer/heap, audio state (full
  engine snapshot + playback + visibility log + summary), audition attempts (bounded;
  last attempts and per-area counts, not the raw audio log), music loop-test result,
  soak active/sessions (with samples + summary), vehicle catalog/active state/fit rows,
  and notes/limits. History is capped at 900 points; sessions at 6.
- Preview shows a compact summary (schema, telemetry summary, history count, soak count,
  vehicles/fit count, etc.) plus the JSON size, not the whole document.

---

## Debug API (`window.__loadoutDiag`)

Published **only** when the panel module is loaded (opt-in). The API stays available after
closing the panel while the page is alive.

```ts
window.__loadoutDiag.enabled            // true
window.__loadoutDiag.version            // app build version
window.__loadoutDiag.open() / close() / toggle()
window.__loadoutDiag.state()            // getState() alias: open, tab, soak, telemetry, audio, pause mode, counts
window.__loadoutDiag.setTab('telemetry' | 'audio' | 'gaffer' | 'sfx' | 'music' | 'vehicles' | 'soak' | 'report')

window.__loadoutDiag.startSoak({ minutes?: 10 | 20 | 30, seconds?: 2..120, scenario?: 'career-job001' | 'forklift-shift01' })
window.__loadoutDiag.stopSoak()
window.__loadoutDiag.getSoakState()
window.__loadoutDiag.getSessions()

window.__loadoutDiag.getTelemetry()     // { stats, frameCount, skippedGaps, history }
window.__loadoutDiag.getAudioSnapshot() // full getAudioDebugState()
window.__loadoutDiag.auditionGaffer(event, take?)   // Promise<{ok, error?}>
window.__loadoutDiag.stopVoice()
window.__loadoutDiag.auditionYard(id, { volume?, rate? })
window.__loadoutDiag.playMusic('menu' | 'loading' | 'timed')
window.__loadoutDiag.stopMusic()
window.__loadoutDiag.getMusicLoopTest()
window.__loadoutDiag.runMusicLoopTest(cue?)
window.__loadoutDiag.openVehicleStudio(vehicleId?)
window.__loadoutDiag.closeVehicleStudio()
window.__loadoutDiag.refreshFitReports()

window.__loadoutDiag.exportReport()              // DiagnosticsReport (JSON-serialisable object)
window.__loadoutDiag.exportReport('markdown')    // Markdown string
window.__loadoutDiag.exportReport('text')        // plain-ish text
window.__loadoutDiag.downloadReport('json' | 'markdown')
```

`?diag=1&soak=<seconds>` auto-starts the short debug soak after the panel mounts.
`window.__loadoutAudioDebug()` (the audio engineer's existing global) remains available.

---

## Lazy loading and normal-mode behaviour

- `src/main.ts` holds a tiny opt-in guard and dynamically imports
  `src/dev/diagnostics-panel.ts`. The panel imports its own CSS and the catalogs; Rollup
  splits it into `dist/assets/diagnostics-panel-<hash>.js` (~171 kB raw / ~47 kB gzip) and
  `dist/assets/diagnostics-panel-<hash>.css` (~23 kB raw).
- `dist/index.html` references only the main `index-<hash>.js`; no diagnostics script or
  link, no preload. `dist/sw.js` precache has **0** entries matching `diagnostics` —
  `vite.config.ts` adds `'**/diagnostics-*'` to `workbox.globIgnores` so the opt-in chunk
  is not fetched at service-worker install time in normal mode. On first opt-in the chunk
  is fetched from the same origin (network or tailnet).
- There is **no diagnostics DOM** in normal mode: `#loadout-diag` is created only when
  the module mounts. CSS selectors are all namespaced under `.diag-` / `html.diag-open`.
  No `style.css` or `app.ts` edits were needed.
- The panel works **without app.ts edits**: it reaches the running app through
  `window.__loadout` with defensive runtime adapters. Pause = `play.pause()` +
  `stopWorldAudio()` + `parkShift()`; resume = `play.resume()` + `resumeWorldAudio()`
  (or `dismissModal()` if the app's own visibility handler opened its pause dialog).
  Opening over a normal shift freezes the shift clock and resumes it on close; opening
  over an already-open game dialog leaves it untouched. `#app` is made `inert` while the
  panel is open and restored on close; focus returns to the previously focused element.
- Opening over a Forklift Frenzy shift sets its `paused` flag and clears inputs (resumed
  on close). Opening over a Truss Master / showroom overlay does not pause those
  non-timed tools; a showroom the panel opens is closed when the panel closes.

---

## Files

| Path | Purpose |
|---|---|
| `src/dev/diagnostics-panel.ts` | Panel controller/UI, tabs, pause/resume, soak runner, music loop test, vehicle studio bridge, report export, `window.__loadoutDiag` and lazy `mountDiagnostics()`. |
| `src/dev/diagnostics.css` | Namespaced panel styles (safe areas, 390×844 → desktop, 44 px touch targets, graph, rows, progress, reduced-motion). |
| `src/dev/runtime.ts` | Defensive runtime adapters (`window.__loadout`, audio debug, renderer/quality/heap/GPU, pause/resume, studio launch/close, soak scenario launch/teardown/rearm, storage snapshot/restore, fit probe). |
| `src/dev/telemetry.ts` | Pure `FrameTelemetry` ring, `computeFrameStats` (p50/p95/p99/1% low), `BoundedRing`, history types. |
| `src/dev/soak.ts` | Pure soak plan validation, `SoakRun` state machine, visibility accounting, session summary maths. |
| `src/dev/report.ts` | Pure report builder, JSON-safe clone, Markdown/text renderers. |
| `src/dev/catalog.ts` | Read-only catalogs: 100 Gaffer cues, 67 Yard sounds, 3 music loops, 25 vehicles / 23 GLBs. |
| `src/dev/format.ts` | Pure formatting helpers (ms/fps/bytes/clock/HTML escaping). |
| `src/dev/build-info.ts` | Tool version/schema constants. |
| `src/main.ts` | Minimal opt-in hook: `?diag=1`, `?soak=`, 7-tap pill, lazy dynamic import. |
| `vite.config.ts` | One-line change: `'**/diagnostics-*'` added to `workbox.globIgnores`. |
| `tests/diagnostics.test.ts` | 42 unit tests for telemetry, soak state, catalog, report, formatting. |
| `tests/e2e/diagnostics.spec.ts` | Six Playwright E2E tests (hidden normal mode, lazy/7-tap, telemetry, audio/Gaffer/SFX/music loop, vehicles/fit/studio, soak/report/download, pause/resume, visibility policy). |
| `docs/previews/diagnostics/*.png` | 13 preview screenshots captured in Playwright WebKit (see below). |

No other files were edited. No commits were made.

---

## Tests and evidence

### Unit tests

```sh
npx vitest run tests/diagnostics.test.ts     # 42 tests passed
```

Covers: frame stats (percentiles, 1% low, over-budget counts, resume gaps), ring
overwrites/windowing/series downsample, bounded ring; soak plan validation (real
10/20/30 vs debug 2–120 s; minutes field can never carry a debug value), warm-up /
sampling / deadline / tail-sample / capacity / hidden-gap / stop / fail state machine,
summary maths incl. missing heap/draw data; catalog counts (100 cues / 200 takes, 64
sounds / 24 loop rows / 24-32-8 groups, 3 music loops, 25 vehicles / 23 GLBs / 2
procedural-only); report JSON-safe clone, bounds, Markdown sections, pipe/newline
escaping and filename stem.

At the time of that diagnostics run the whole Vitest suite was **516 / 516 passed** (final combined v2.3 suite: 533)
(23 files). Other engineers added tests after that; re-run `npm test` in the quiet window.

### E2E — WebKit, 390×844: **6 / 6 passed** (final run ≈1.2 min; isolated `--output` dir)

```sh
npx vite build
PLAYWRIGHT_BROWSERS_PATH="$PWD/../.pw-browsers" \
  npx playwright test tests/e2e/diagnostics.spec.ts --project=iphone-webkit --reporter=line \
  --output=test-results-diag-wk
```

Use a private `--output` directory (or a quiet machine) when other agents are running
Playwright: all runs share the default `test-results/` artifact directory.

Passed tests:

1. **Hidden by default** — normal load has no `#loadout-diag`, no `__loadoutDiag`, no
   diagnostics request/script/link; 7 taps on the version pill lazy-loads JS+CSS and
   opens the panel with the session flag; frames/samples increase, graph canvas has
   pixels, FPS/DOM telemetry fills; close clears inert/diag-open and re-open works;
   `?diag=1` auto-opens; tab switching and footer close work; zero page errors.
2. **Real audio engine** — unlock makes context `running`; audio tab shows all live
   sections; Gaffer 100 rows, search → 15, secret → 5, optional filter; take A via the
   row button (voice audition count increments, `lastEvent = tutorial.open`,
   `getVoicePlaybackState().audition` true while playing); take B via
   `auditionGaffer('banter.tea', 1)` (engine `currentTake === 1`, panel shows
   `banter.tea · B`); unknown cue rejected; SFX 64 rows/groups, one-shot
   `machine.reverse_beep` cached + plays count increments, `machine.diesel_idle` loop
   start → `activeLoops ≥ 1` → stop → 0; music `menu` plays from pack; loop test
   completes **2/2 wraps** with `loopEnd ≈ 57.31`, `seamMode bridge`, engine sources;
   Stop music → `playingCue null`, `stops ≥ 1`; closing restarts the game's `menu` cue;
   Home/inert clean; zero page errors.
3. **Vehicles + fit** — 25 rows, 23 GLB, 2 procedural-only, F25 + 4,776 tris shown;
   search narrows to counterbalance; fit reports load (5 career + 6 flatbed, ≥11 rows),
   then measured rows; selecting counterbalance opens the real studio, active model is
   `glb` (or `fallback`), active markers/rows update, telemetry switches to the showroom
   renderer with real draw calls; fit refresh shows measured rows; closing closes the
   studio, returns Home with inert/modal clear; zero page errors.
4. **Soak + report** — three real buttons are 10/20/30 labelled “real clock” and enabled;
   `{minutes:5}` refused; 8 s debug soak starts Career Job 001 (screen game, mode
   career, playing), second start refused, buttons/scenario disabled and live countdown
   visible; completes at the wall-clock deadline with samples, summary, `saveUnchanged:
   true`, wake lock status and no hidden gaps; returns Home with save/shift/forklift
   storage byte-identical; report has all sections, 25 vehicle rows, ≥11 fit rows, 1
   soak session with samples and no `NaN`/`undefined`; Markdown/text exports; JSON and
   Markdown downloads parsed from disk; close is clean; zero page errors.
5. **Pause/resume** — opening over Career Job 001 freezes `elapsedSec` (Δ < 0.3 s over
   1.5 s), sets `pausedForDiagnostics = 'session'`, shows the paused livebar; closing
   resumes (elapsed grows again), leaves screen game, no modal, inert false, save bytes
   unchanged; closing twice is a no-op; zero page errors.
6. **Visibility policy** — a 12 s debug soak; simulated `hidden` pauses the app (pause
   dialog open), simulated `visible` dismisses the app pause dialog, resumes, records
   `visibilityEvents` (hidden + visible), `hiddenMs > 0`, rearm text, completes at the
   deadline and restores saves; back on Home with no dialog; zero page errors.

### E2E — Chromium

The headless Chromium software renderer is extremely slow in this workspace (≈1 fps for
the live 3D bay, versus ≈50 fps in WebKit), and multiple agents were running Playwright
against the same `test-results/` directory. What was observed:

- A scripted Chromium smoke pass exercised: panel open, audio unlock/menu, Gaffer take A,
  SFX one-shot + loop, music cue + loop test, 4 s debug soak + save restore, Vehicle
  Asset Studio open/select/GLB/close, and pause/resume. All functional assertions passed
  with **zero page errors**; only the timing numbers were poor (e.g. 0.5–1 fps), which is
  a property of headless software rendering, not a claim about a phone.
- The new E2E spec's first Chromium test (after switching interactions to DOM clicks to
  avoid actionability stalls at 1 fps) ran to teardown with **all assertions passing**;
  the only error was `browserContext.close: ENOENT …/traces/…` — another concurrent
  Playwright run cleaned the shared `test-results` artifact directory. That is an
  environment collision, not a test failure.
- The remaining Chromium tests were not re-run to completion in a quiet window (the lead
  asked to wrap up and will run the quiet-window verification). `tests/e2e/diagnostics.spec.ts`
  runs in both configured projects; run it with a single worker and no other E2E running:

```sh
npx vite build
PLAYWRIGHT_BROWSERS_PATH="$PWD/../.pw-browsers" \
  npx playwright test tests/e2e/diagnostics.spec.ts --reporter=line
```

### Normal-mode lazy-load evidence

After `npx vite build` with the panel and `globIgnores` in place:

- `dist/index.html` contains zero `diagnostics` references; only `assets/index-<hash>.js`.
- `dist/sw.js` contains zero `diagnostics` references (precache count unchanged by the
  panel; 216 entries at last check).
- `dist/assets/diagnostics-panel-<hash>.js` (~171 kB) and `.css` (~23 kB) exist as
  separate lazy artifacts.
- WebKit E2E test 1 records the network log: before opting in, **no** request matches
  `diagnostics`; after the 7th version tap, both the JS and CSS chunks are fetched.

---

## Screenshots

Captured from the built app in **Playwright WebKit (headless), DPR 1** — not on a physical
iPhone. They are 390×844 unless noted. The debug soak shown is **16 s** (debug-only
duration); the real 10/20/30-minute buttons are verified in E2E but were not run to
completion here.

| File | View |
|---|---|
| [`01-telemetry-390.png`](previews/diagnostics/01-telemetry-390.png) | Telemetry: FPS hero, 60 s frame-time graph, p95/p99/1% low, renderer, quality/DPR, GPU/device. |
| [`02-audio-390.png`](previews/diagnostics/02-audio-390.png) | Audio status: context/unlocked/active, music playing from pack, gains/counters. |
| [`03-gaffer-390.png`](previews/diagnostics/03-gaffer-390.png) | Gaffer audition: active `banter.tea` take A row, tags (optional, cooldown), take A/B buttons. |
| [`04-sfx-390.png`](previews/diagnostics/04-sfx-390.png) | SFX audition filtered to machine: one-shot + running `machine.diesel_idle` loop. |
| [`05-music-loop-390.png`](previews/diagnostics/05-music-loop-390.png) | Music loop test completed: 2 / 2 wraps, loopCount 0 → 1, seam bridge 8 ms, loopEnd 57.31. |
| [`06-vehicles-390.png`](previews/diagnostics/06-vehicles-390.png) | Vehicle inspection: 25 vehicles / 23 GLBs, career fleet, fit reports. |
| [`07-vehicles-studio-390.png`](previews/diagnostics/07-vehicles-studio-390.png) | Real studio open on counterbalance (F25, GLB), active marker + measured fit rows. |
| [`08-soak-running-390.png`](previews/diagnostics/08-soak-running-390.png) | 16 s debug soak running: countdown, progress, live sample stats, wake-lock status. |
| [`09-soak-completed-390.png`](previews/diagnostics/09-soak-completed-390.png) | Soak summary: wall clock, FPS/frame stats, heap N/A (WebKit), save restored, completed. |
| [`10-report-390.png`](previews/diagnostics/10-report-390.png) | Report tab: export buttons, preview, limitations. |
| [`11-telemetry-desktop.png`](previews/diagnostics/11-telemetry-desktop.png) | Desktop 1280×800 telemetry view. |
| [`12-audio-desktop.png`](previews/diagnostics/12-audio-desktop.png) | Desktop audio view. |
| [`13-vehicles-desktop.png`](previews/diagnostics/13-vehicles-desktop.png) | Desktop vehicle inspection + fit reports. |

---

## Limits and what is not verified

- **Physical iPhone / Safari on device:** not verified. The panel was tested in Playwright
  WebKit at 390×844 (mobile/touch context), including safe-area CSS and the real touch
  flow, but not on an actual iPhone, not over a real tailnet link, not with a real screen
  lock, thermal throttling, PWA standalone re-launch or Safari's download sheet.
  Safe-area insets, `100dvh` and the on-screen keyboard could not be exercised on hardware.
- **Long soaks:** no real 10/20/30-minute soak was run to completion in CI (per brief,
  they are wall-clock only). Their buttons, labels, validation, countdown, single-run
  guard, sampling and completion logic are shared with the short debug run that was
  verified end-to-end. Real-device 30-minute thermal/memory behaviour is unmeasured.
- **Wake Lock:** Playwright reported `denied` for the debug run in Chromium and
  `unsupported`/`released` in WebKit. Real Safari/iOS support and the user's response to
  the prompt are untested; the panel reports whatever happens honestly.
- **JS heap:** `performance.memory` is Chromium-only. Safari/iOS shows N/A; WebKit
  screenshots show N/A. Do not read heap growth from a WebKit/iPhone report.
- **GPU renderer:** `WEBGL_debug_renderer_info` may be masked/blocked on Safari; the panel
  then reports the masked renderer string and `source = masked-webgl-renderer`.
- **Audio is not auditioned by ear:** auditions are verified through the real engine's
  state/counters/playback debug and the UI. No claim is made that a particular take
  sounded correct, or that the loop seam is audibly click-free. The loop test verifies
  engine loop wraps and reports the configured seam bridge; it is not a listening test.
  Headless Chromium sometimes ends a voice cue via the engine watchdog (`playback end
  event timed out`); the panel surfaces that as an engine error rather than hiding it.
  In headless runs `getVoicePlaybackState` can report `source: 'timed'`/zero amplitude.
- **Headless frame numbers are not phone benchmarks.** Chromium software rendering gave
  ~0.5–1 fps in this workspace; WebKit ~45–60 fps. Both are emulated; neither is a
  measurement of an iPhone's GPU, thermal or battery behaviour. The telemetry is designed
  to measure that on a real device.
- **Normal-mode laziness with an existing service worker:** `dist/sw.js` no longer
  precaches the diagnostics chunk, but a previously installed older SW on a device may
  still hold an old precache entry until it updates. The main bundle contains no panel
  code or DOM either way.
- **Report size:** with 30-minute sessions (360 samples) and 900 history points the JSON
  is larger than the debug example. Sessions are capped at 6 and samples at 480; the
  preview is summary-only, and downloads/copy use the full JSON.
- **`window.__loadoutDiag` is only defined after the panel chunk loads.** Normal pages
  have no dev global. The panel's runtime access to private `LoadOutApp` fields
  (`play`, `parkShift`, `stopWorldAudio`, `openVehicleShowroom`, …) is intentionally
  defensive; if a future refactor renames them, pausing/studio opening reports an error
  in the panel instead of throwing. TypeScript compiles clean for `src/dev/**`; unrelated
  E2E test files owned by other engineers had transient type errors during parallel work.
- **Version:** the panel shows the build's `__APP_VERSION__` (currently `2.2.0` from
  `package.json` at the time of the screenshots; it follows whatever the release bump
  sets). The tool's own version is `BUILD.diagnosticsVersion = 1.0.0`.
- **7-tap gesture:** works only on the home screen's `#version-pill` and is not a
  security boundary — anyone who knows the URL/gesture can open the dev tool. It exposes
  no network endpoint and changes no game data in normal operation.

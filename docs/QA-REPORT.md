# QA report — v1.0.0

**Date:** 19 December 2026  
**Build under test:** 1.0.0 (`VERSION` = package version)  
**Host:** Apple Silicon Mac; Node 24 tooling; headless Chromium and Playwright WebKit  
**Verdict:** automated unit, level and browser gates PASS after two independent specialist reviews. All critical/high review findings were fixed. A physical iPhone and human playtesting remain unverified — see the last section.

## Automated gate

| Gate | Command | Result |
|---|---|---|
| Version consistency | `npm run version:check` | PASS (VERSION, package.json, package-lock.json) |
| TypeScript | `npm run typecheck` | PASS, no errors |
| Unit suite | `npm run test` | **40/40 passed**, 4 files |
| Level replay validation | `npm run validate:levels` | **100/100 career levels PASS**, 1,737 required placements + 33 bonus kits replayed through `CargoState`, 29/29 equipment, 5/5 vehicles, 10/10 locations |
| Production build | `npm run build` | PASS — JS 976.00 kB / 234.77 kB gzip; CSS 38.31 kB / 9.08 kB gzip; Workbox precache 18 entries / 1,363.10 KiB |
| Browser E2E | `npm run test:e2e` | **29 passed, 1 skipped, 0 failed** (30 tests across Chromium and WebKit) |

The E2E suite builds the production bundle and serves it from `vite preview` before running. Browser contexts are touch-enabled mobile viewports (390×844); the 320 and landscape tests resize the live game.

### End-to-end scenarios (Chromium and WebKit unless noted)

1. Home shell, eight mode cards, 29 3D thumbnails, PWA manifest and no horizontal overflow.
2. **Real touch-style gameplay on level 1:** select, pointer-drag the ghost, rotate, undo, hint, place, tap a placed 3D item to pick it back up, finish all six items, send, get three stars, persist to localStorage and reload.
3. **Keyboard button activation:** focus chip → Enter select → focus Rotate → Enter rotates without placing → H → Enter drops. This replaces the original blocker where Enter/Space on any focused dock button dropped a piece.
4. Pause → help → pause card → resume, hint + place, pause → restart, pause → quit to home.
5. **Perfect Load:** unlocked level 3, optional bonus kit, target 18% reached, three stars, result 3 and the brief's 80+ balance gate met (balance 93).
6. **Daily Shift:** date-seeded ID matching the current UTC date, completion and `daily[YYYY-MM-DD]` record.
7. **Truck Tetris:** queue is three, refills after placement, scores, `Clock Off` result and `stats.tetrisBest` update.
8. **Festival Chaos:** fresh save is refused with the job-060 toast; after setting 59 completed jobs the three-truck scenario runs, `festivalClears.weekender = 1`, final `Festival cleared!`.
9. **Nightmare Shift:** 12 jobs, warning copy, hidden surprise reveals mid-load and the hidden counter falls to zero.
10. **Get Out:** countdown ticks, forced expiry opens the timeout screen, retry restarts.
11. **Landscape:** 844×390 gives a side-dock layout; canvas sits between dock and HUD; no horizontal overflow.
12. **320×568 layout:** Send's right edge stays inside the 320 px viewport, dock action scroll width ≤ client width, no page overflow.
13. **Reduced motion:** checkbox persists, `reduce-motion` class is applied and the home scene's auto-orbit is off.
14. **Offline PWA (Chromium):** service worker controls the page; context offline → reload still boots home with 29 thumbnails. *Skipped by design in WebKit; real iOS Safari remains a device check.*
15. **axe-core WCAG 2 A/AA + 2.1 AA:** zero serious/critical violations on home, level brief, playfield, pause, settings, career and crew.

The final both-browser run on this host took 8.1 minutes (Chromium's software WebGL makes the Festival scenario the slowest test); the WebKit portion is much faster.

## Independent review and resolution

Two independent specialist subagents reviewed the previous commit (`5121d34`) from separate context: one on gameplay/mobile UX/accessibility, one on technical/security/deployment. Reports are in [`docs/reviews/`](reviews/); [RESOLUTION.md](reviews/RESOLUTION.md) maps every finding to a fix or a declared limitation.

Fixes made in response include:

- Keyboard activation of focused buttons; chip/hint focus goes to a focusable, described playfield.
- Reduced motion now stops 3D camera drift, ambient/Gaffer idle, confetti, wheel celebration and ghost pulsing (doors/tail-lift remain functional).
- 320 px dock clipping fixed.
- Pickup cannot strand items; support validity is part of `metrics().valid`; undo is rolled back if refused.
- Tetris pickup reverses score/items/wave so re-placing cannot farm stars.
- Perfect Load follows its brief: three stars need balance 80+ **and** the utilisation target.
- Festival Chaos is locked until career job 060 is available and no longer writes locked career stars.
- Pause → Help returns to the pause card; festival stage completion has a Quit to home option.
- Tail-lift and wheeled-case audio wired; 18 SFX total.
- Fatal-error Retry no longer uses a CSP-blocked inline handler.
- Auto-update requires a successful CI run for the exact commit SHA; health check also verifies version and the served JS asset; failure restores the previous checkout/image and writes a status that allows retries.
- Actions pinned by commit SHA; Docker bases pinned by digest; health/version removed from precache.

The independent UX reviewer also demonstrated that auto-assist is generous (greedy select-and-accept solved 77/100 level checks). It was intentionally left as a mobile-friendly assist; this remains a design limitation, not a rules bug. Full screen-reader playability is also not claimed: the playfield now has a live ghost readout and predictable keyboard focus, but no non-visual coordinate-placement mode.

## Rules and content verification

- 100 career levels, sequential `L001`–`L100`, every manifest backed by a stored solution.
- Each newly introduced equipment type is present in its introduction level; no piece appears before its unlock level.
- Every required solution and every optional Perfect Load solution replays through the same `CargoState.place()` call used at runtime: bounds, collision, allowed orientation, full support, stack-load limits, payload and level balance.
- `CargoState.remove()` refuses removal that would leave another piece unsupported. `metrics().valid` is false when `supportValid()` is false, so a stranded load cannot pass `sendCheck()`.
- 12 Nightmare levels replay as valid; `fragile_run` jobs contain genuine fragile kit; `surprise` jobs have a manifest-backed hidden type.
- Daily generator is deterministic for a date and varies across dates; its stored solution replays.
- Level fill grows from 13% of cells on level 1 to 60% on level 100; item counts range from 3 to 41.
- 29 equipment types, 5 vehicles, 10 locations are all represented in the career bank.
- 33 Perfect Load levels have optional bonus solutions verified to reach their target percentage.

Full per-level table: [LEVEL-VALIDATION.md](LEVEL-VALIDATION.md).

## Real interaction details covered

- Pointer dragging of the ghost and release-to-place use the actual canvas raycaster and grid snapping.
- Tapping a placed item's projected 3D centre picks it up (`page.touchscreen.tap`); picking up a supporting item is refused with feedback.
- Rotation via the UI and keyboard changes the live orientation and re-validates the ghost.
- Keyboard covers R (rotate), T (tip), U (undo), H (hint), Enter/Space (drop on the playfield), `[`/`]` layers, arrows, C reset and Escape (pause/close).
- 3D door animation is allowed to finish in tests; open door leaves hide after ~0.9 s so the cutaway is clear, then close on `Strap & Send`.
- Save survives reload; reloaded home shows earned stars and the next unlocked job.
- Timer/pause/resume is exercised; expiry produces a retry flow.
- Offline CacheStorage is real Workbox precache, not a page-load check.

## Performance measurements (headless, not a phone)

`requestAnimationFrame` measurements over 3 s, 390×844 at device scale factor 2, after intro and on the largest 44 t level (L061):

| Browser | Home | 44 t gameplay | Notes |
|---|---:|---:|---|
| Playwright WebKit (Safari engine) | **60.1 fps** (181 frames / 3,012 ms) | **60.3 fps** (181 / 3,002 ms) | Headless macOS host |
| Playwright Chromium | 15.0 fps (45 / 3,004 ms) | 14.7 fps (45 / 3,052 ms) | Software-rendered headless context, not a phone GPU |

Chromium is not a meaningful FPS target in this environment. Auto quality drops medium→low after sustained <45 fps; high/medium/low use 2×/1.5×/1× pixel caps and 2048/1024/no shadows. Chromium JS heap after L061 was ~17.6 MB used / 30.6 MB total (JS heap only, not GPU or browser process memory).

Bundle: 976 kB minified JS (235 kB gzip), including levels, data and Three.js. After install, Workbox serves the 1.36 MiB precache offline. There are no external font, image, analytics or audio requests. The build prints Vite's >500 kB chunk advisory by design; no split was added because the game is a single offline experience.

## Accessibility / UX checks after review

- axe-core (WCAG 2.0/2.1 A/AA tags) serious/critical violations: **0** on all seven scanned screens.
- Contrast fixes covered brief copy, manifest counts, settings helper text, locked career rows, vehicle labels, modal kicker, dock meter helper text and more.
- Semantic buttons, icon `aria-label`s, `aria-pressed` on kit/livery controls, dialog roles, Tab trap/focus restore, live Gaffer/toast/ghost readout and native form controls are used.
- Buttons now keep normal Enter/Space activation while a kit is selected. Selecting a kit or hint moves focus to the canvas; Enter there drops the preview. Focus ring behavior is native.
- Camera tools are 44 px, layer arrows 40 px; key actions are 46+ px. Some text (dock helper, meter labels, small chips) is 9–11 px on a 390 px phone and merits a real-device read.
- `prefers-reduced-motion` plus the in-app setting: CSS animation is suppressed by the media query; the scene controller stops camera orbit/ambient/Gaffer idle/confetti/ghost pulse when the setting is on. Functional doors/tail-lift still animate so the game remains usable.
- Separate music, effects and voice sliders; voice on/off; family-friendly language; haptics; quality.
- 320/375/390/430 px home and game fit checks passed; landscape 844×390 passes the side-dock test.

## Security / deployment checks

- No runtime backend, third-party scripts, external font/CDN imports, analytics, authentication or server-side secrets.
- Nginx CSP is same-origin for scripts/connect/media/workers and only relaxes `style-src` with `'unsafe-inline'` for inline style attributes; plus `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy` and `Permissions-Policy`.
- Static-only container: unprivileged nginx, dropped Linux capabilities, `no-new-privileges`, healthcheck, port 8080 internal.
- Docker bases pinned by digest; Actions pinned by SHA; `npm ci` uses the lockfile.
- Saved state is local-device data only; loader normalises fields and clamps numbers.
- Auto-deploy requires green CI for the exact main SHA; updater health-check includes `/healthz`, `/version.json` == built version, and 200 for the JS asset named by the served HTML. Failed deployment restores previous checkout/image; `.deploy/status.json` records waiting/failed/success.

## Live deployment verification (19 Dec 2026)

- NAS `load-out` container: `healthy`; image label version `1.0.0`; health 200 at LAN `http://192.168.1.179:8115/` and tailnet `https://thinkomv.taile5163d.ts.net:9481/`.
- Tailscale Serve status: `https://thinkomv.taile5163d.ts.net:9481 (tailnet only) → http://127.0.0.1:8115`.
- Updater timer enabled/active; manual trigger with no remote change completed with exit 0.
- Live HTTPS Chromium smoke: status 200, 29 thumbnails, 8 modes, version `v1.0.0`, service-worker controller true, no console errors.
- Live headers confirmed CSP, `Permissions-Policy`, `Referrer-Policy`, `X-Content-Type-Options` and `X-Frame-Options`.
- CI run `50472777296` for review-hardened commit `3d55ba9` concluded **success** (the previous CI attempt on `a302fe0` failed because the Festival Chromium test exceeded the old 120 s per-test timeout on the slower GitHub runner; the limit was raised to 300 s and the run re-triggered).
- The old timer was paused while transitioning to the new CI-gated updater. After CI was green, the new updater script was run, reset `/opt/load-out` to `3d55ba9`, built, recreated the container, verified health/version/asset and wrote `.deploy/status.json` = `{"status":"success","version":"1.0.0","commit":"3d55ba9…","message":"healthy; CI green"}` at 10:01:44Z. Container health was `healthy` at 10:02:30Z. The timer was then restarted and is active.
- Residual transition note: the first deployed updater predates the CI gate. During this upgrade the timer was paused and the new script was invoked only after CI success; every subsequent automatic tick uses the gated script.

## Not verified / known limits

1. **No physical iPhone was available.** Playwright WebKit is Safari's engine but not iOS Safari. Real-device checks still needed: standalone safe-area, pinch/touch feel, audio unlock after a real tap, `speechSynthesis` voices, haptics (iOS lacks Vibration API), Add to Home Screen, installability, SW update, thermal/battery and long-session memory.
2. **No Android or desktop manual pass.** Chromium E2E passed but hardware GPU/audio were not used.
3. **No 60 FPS claim on real hardware.** WebKit headless measured ~60 fps on this Mac, not on a phone.
4. **No human playtesting.** Retention, difficulty and fun are not established. The independent greedy simulation shows auto-assist is generous (77/100); it is a design limitation.
5. **Audio not listening-tested.** The 18 SFX/synth loop have not been balanced on phone speakers; loudness is software-mixed.
6. **Accessibility is not complete.** Zero axe serious/critical is not full WCAG conformance; the playfield has no full non-visual placement mode. Many labels are small (9–11 px) and need a device/low-vision pass.
7. **No formal penetration test.** Review was static and focused; no dependency audit beyond the lockfile and pins.
8. **Rollback of a bad live release was not deliberately triggered.** The branch is implemented/reviewed; script syntax checked. The success/update path is observed live.

## Evidence commands

```sh
npm run check
npm run version:check
npm run build
npm run test:e2e
# NAS
ssh root@192.168.1.179 'docker inspect load-out --format "{{.State.Health.Status}}"; cat /opt/load-out/.deploy/status.json'
```

Raw run logs and the Playwright HTML report are generated locally (`playwright-report/`, ignored). Live QA state is exposed by `/healthz`, `/version.json`, the container's OCI label and `.deploy/status.json`.

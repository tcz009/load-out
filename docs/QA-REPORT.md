# QA report — v1.0.0

**Date:** 19 December 2026  
**Build under test:** 1.0.0 (`VERSION` = package version)  
**Host:** Apple Silicon Mac, Node 24 for tooling, Chrome and Playwright WebKit headless for browser runs  
**Verdict:** automated release gate PASS. Not yet verified on a physical iPhone; see “Not verified” below.

## Automated gate

| Gate | Command | Result |
|---|---|---|
| TypeScript | `npm run typecheck` | PASS, no errors |
| Unit suite | `npm run test` | **37/37 passed**, 4 files, 0.9 s |
| Level replay validation | `npm run validate:levels` | **100/100 career levels PASS**, 1,737 required placements + 33 bonus kits replayed through `CargoState`, 29/29 equipment, 5/5 vehicles, 10/10 locations |
| Browser E2E | `npm run test:e2e` | **23 passed, 1 skipped, 0 failed** (24 tests across Chromium and WebKit) |
| Version consistency | `npm run version:check` | PASS (VERSION, package.json, package-lock.json) |
| Production build | `npm run build` | PASS — JS 973.46 kB / 234.15 kB gzip, CSS 38.04 kB / 9.02 kB gzip, precache 20 files / 1,360.42 KiB |

The E2E suite builds the production bundle and serves it from `vite preview` before running. Every browser test uses a touch-enabled 390×844 mobile context.

### End-to-end scenarios (both Chromium and WebKit unless noted)

1. Home shell, eight mode cards, 29 3D thumbnails, PWA manifest and no horizontal overflow.
2. **Real touch-style gameplay on level 1:** select, drag with pointer events, rotate, undo, hint, place, tap a placed 3D item to pick it back up, complete all six items, send, receive a three-star result, persist to localStorage and reload.
3. Pause → help → resume, hint + place, pause → restart (run clears), pause → quit to home.
4. **Perfect Load:** unlocks on level 3, exposes the optional kit, fills required + bonus kit via the live UI, reaches the 18% target and earns three stars.
5. **Daily Shift:** date-seeded level ID, same manifest on the current UTC date, completes and writes `daily[YYYY-MM-DD]`.
6. **Truck Tetris:** queue has three slots, refills after placement, scores, and `Clock Off` produces a result and updates `stats.tetrisBest`.
7. **Festival Chaos:** three trucks in sequence, next-truck card between stages, final `Festival cleared!` and `festivalClears.weekender = 1`.
8. **Nightmare Shift:** 12 jobs, warning copy, surprise item hidden (~20 items to start) then revealed midway, hidden counter goes to zero.
9. **Get Out:** countdown exists and ticks; forcing expiry opens the “Time’s got you” screen; “Have another go” restarts.
10. **Landscape:** 844×390 gives a side-dock layout; the canvas is between the dock and HUD, no horizontal overflow.
11. **Offline PWA (Chromium):** service worker ready and controlling; context offline → reload still boots home with all 29 thumbnails. *Skipped by design in WebKit; iOS Safari PWA must be checked on a device.*
12. **axe-core WCAG 2 A/AA + 2.1 AA scan:** zero serious/critical violations on home, level brief, playfield, pause, settings, career and crew screens.

The suite first passed all 3 gameplay tests on WebKit in 22 s; the full both-browser run took 6.0 minutes, with the Chromium Festival test being the slowest (software-rendered WebGL).

## Rules and content verification

- 100 career levels, sequential `L001`–`L100`, every manifest backed by a stored solution.
- Each newly introduced equipment type is present in its introduction level; no piece appears before its unlock level.
- Every required solution and every optional Perfect Load solution replays through the same `CargoState.place()` call used at runtime: bounds, collision, allowed orientation, full support, stack-load limits, payload and level balance.
- 12 Nightmare levels replay as valid; `fragile_run` jobs contain genuine fragile kit; `surprise` jobs have a manifest-backed hidden type.
- Daily generator is deterministic for a date and varies across dates; its stored solution replays.
- Level fill grows from 13% of cells on level 1 to 60% on level 100; item counts range from 3 to 41.
- 29 equipment types × catalogs, 5 vehicles, 10 locations are all represented in the career bank.
- 33 Perfect Load levels have optional bonus solutions verified to reach their target percentage.

Full per-level table and latest timestamp: [LEVEL-VALIDATION.md](LEVEL-VALIDATION.md).

## Real interaction details covered

- Pointer dragging of the ghost and release-to-place uses the actual canvas raycaster and grid snapping.
- Tapping a placed item’s projected 3D centre picks it up (verified with `page.touchscreen.tap`).
- Rotation via the UI changes the live orientation and re-validates the ghost.
- Keyboard input covers R (rotate), H (hint), U (undo), Enter (place), Escape (pause/close) and layout shortcuts.
- In the test run, the 3D door animation was allowed to finish; open door leaves hide after ~0.9 s so the cutaway is clear, then close on `Strap & Send`.
- Save survives reload. A reloaded home shows the earned stars and next unlocked job.
- Timer/pause/resume is exercised; expiry produces a retry flow.
- Offline/CacheStorage is real Workbox precache, not a page-load check.

## Performance measurements (headless, not a phone)

Measured with `requestAnimationFrame` over 3 s, viewport 390×844 at device scale factor 2, after the intro and on the biggest vehicle level (L061, 44 t):

| Browser | Home rAF | 44 t gameplay rAF | Notes |
|---|---:|---:|---|
| Playwright WebKit (Safari engine) | **60.1 fps** (181 frames / 3,012 ms) | **60.3 fps** (181 / 3,002 ms) | Headless macOS host |
| Playwright Chromium | 15.0 fps (45 / 3,004 ms) | 14.7 fps (45 / 3,052 ms) | Software-rendered headless context, not a phone GPU |

Chromium in this headless environment is not a meaningful FPS target. The auto-quality monitor downgrades from medium to low after sustained <45 fps; the manual low/high profiles use 1×/2× caps with 512/no shadows vs 2048 shadows. Chromium’s JS heap after loading L061 was ~17.6 MB used / 30.6 MB total — JS heap only, not GPU texture or browser process memory.

Bundle: 973 kB minified JS (234 kB gzip) including levels, data and Three.js. First-load network is compressed static files; after install, Workbox serves the 1.36 MiB precache offline. There are no external font, image, analytics, or audio requests.

## Accessibility / UX checks

- axe-core (WCAG 2.0/2.1 A & AA tags) serious/critical violations: **0** on all seven scanned screens.
- Contrast was adjusted during QA (brief copy, manifest counts, settings helper text, locked career rows, vehicle-card labels) until axe passed.
- Semantic buttons, `aria-label` for icon-only buttons, `aria-pressed` on kit chips/livery selectors, `role="dialog" aria-modal="true"`, focus trap, focus restore, `aria-live` Gaffer bubble, toast region and `role="status"` are used.
- Large touch targets: 42–52 px icon/action controls, 50+ px nav items, 48+ px primary buttons. Bottom nav and key actions sit in one-thumb reach.
- `prefers-reduced-motion` and the in-app “Reduce motion” setting suppress interface animation and camera drift.
- Separate music, effects and voice sliders, voice on/off, family-friendly language and haptics toggles.
- Text remains readable at 320 px width via flexible grids; there is no horizontal page scroll in landscape or portrait tests.

## Security / deployment checks

- No runtime backend, no third-party scripts, no external font/CDN imports, no analytics, no authentication, no server-side secrets.
- Nginx sends a strict same-origin CSP, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, and restrictive `Permissions-Policy`.
- Static-only container: dropped Linux capabilities, `no-new-privileges`, unprivileged nginx, health check and 8080-only port.
- Saved state is local-device data only; the loader normalises fields and clamps numbers.
- Docker image built from a clean context; see the deployment log for the live health/version/tag evidence.

## Not verified / known limits

1. **No physical iPhone was available to this session.** Playwright WebKit is Safari’s engine but is not iOS Safari. Real iPhone verification is still required for: safe-area layout in standalone mode, pinch/touch feel, sound unlock after a real tap, `speechSynthesis` voices, haptics (iOS Safari generally lacks the Vibration API), Add to Home Screen, installability, service-worker update behaviour, thermal/battery use and long-session memory.
2. **No Android device or desktop browser manual pass.** Chromium E2E passed, but hardware GPU/audio were not used.
3. **60 FPS on a real phone is not claimed.** WebKit headless measured ~60 fps, but this Mac test is not a phone benchmark. The low and auto profiles exist for slower devices.
4. **Human playtesting / enjoyment is not measured.** The automated suite proves rules, flows and interactions, not fun or long-term retention.
5. **Audio is syntactically and functionally implemented, not listening-tested.** The original synth loop and 17 SFX have not been subjectively balanced on iPhone speakers; loudness is software-mixed only.
6. **GHCR publish workflow:** the workflow is written; whether the registry job passes after the first GitHub push should be checked in the Actions tab. The NAS auto-updater uses the public source repo and local Docker build, so GHCR is not a dependency.
7. **No formal pen-test / full WCAG audit.** Security review is a static-app review, and axe does not catch every accessibility issue.
8. **Auto-updater first-run and rollback path** are verified in the deployment log once deployed; actual rollback of a bad release was not deliberately triggered on the live container.

## Evidence commands

```sh
npm run check
npm run version:check
npm run build
npm run test:e2e
```

Raw run logs and Playwright HTML report are generated on the build machine (`playwright-report/`, ignored by git). The live QA state is reported by `/healthz`, `/version.json` and Docker image labels.

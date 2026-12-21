# LOAD OUT — Integrated v2.0 development roadmap

**Checkpoint baseline:** v1.7.3, tag `v1.7.3`, commit `4c07e69` (live at https://thinkomv.taile5163d.ts.net:9481/).
**Recovery:** `git checkout v1.7.3` (tag) or reset to `4c07e69`. Existing save keys (`loadout.save.v2`, `loadout.forklift.v1`) are not renamed or migrated.
**Programme:** three previously planned developments delivered as one coordinated update inside the existing app.
**State at v2.0.0 release:** all three modules implemented and integrated; 225 unit tests + 100-level validation + manifest check pass; 4/4 new v2 E2E pass in Chromium + WebKit (full 96-test gate via CI). Final exact-SHA CI and NAS deployment evidence are recorded in the release follow-up/QA report. The previous tag `v1.7.3` (commit `4c07e69`) is the proven rollback checkpoint.

## v2.3 final polish (current)

- [x] **Audio:** movement-only castors; real banter scheduling + repetition pressure valve; 100-cue audit **90 triggered / 10 unused**; voice & Yard fallbacks; interruption/background/resume; 8 ms seam bridge; limiter/high-pass; analyser voice clock.
- [x] **Gaffer:** caption→viseme lip sync (14 visemes, ARPAbet lexicon, coarticulation), audio-clock/amplitude drive, blink/idle/reaction queue, 16 subtitle overlay screenshots.
- [x] **Fleet:** career grounded-wheel bay fit; flatbed/SF44 grid alignment and collision proofs; FF010 async cargo re-seat; 11/11 fit rows ok.
- [x] **Performance:** frame-time adaptive Auto quality (warm-up/outlier/hysteresis/recovery/backoff); paired controlled Metal benchmarks; see [POLISH-PERFORMANCE.md](POLISH-PERFORMANCE.md).
- [x] **Diagnostics:** hidden lazy device panel (`?diag=1`/7 taps): telemetry, audio/audition, loop test, vehicle inspection, 10/20/30m soak, report export; [DEVICE-DIAGNOSTICS.md](DEVICE-DIAGNOSTICS.md).
- [x] **Review fixes:** adaptive ceiling/recovery + sustained-long-frame; banter starvation; audit truthfulness; SF44 async cargo; docs/version 2.3.0.
- [ ] **Final gate:** full unit/E2E, CI, tag/deploy (recorded in release evidence).

## v2.2 audio upgrade (historical)

- [x] **Audio packs read and verified** — Gaffer 100 (100 cues / 200 takes), Yard (64 effects), Night Shift (3 loops), READMEs/manifests/playback modules read; supplier `check.mjs` and `npm run audio:check` pass.
- [x] **Actual game wiring** — 92/100 Gaffer cues and 52/64 Yard sounds live on real state-gated triggers; music menu/loading/timed policy and fallback; reasons for 8 + 12 honestly unused assets.
- [x] **Mixer, subtitles, mouth sync, repetition/overlap/banter controls** — full preferences migrated in `loadout.save.v1`; optional subtitles; A/B takes; single voice lock; ducking −9 dB music / −6 dB loops/ambience; backgrounding.
- [x] **Performance + regression** — 350 unit tests, 9/9 audio E2E Chromium + 9/9 WebKit, 122-test E2E inventory, audio loading/memory evidence; physical iPhone remains unverified (see [AUDIO-INTEGRATION.md](AUDIO-INTEGRATION.md)).
- [x] **Docs/version** — v2.2.0, [AUDIO-INTEGRATION.md](AUDIO-INTEGRATION.md), [AUDIO-PERFORMANCE.md](AUDIO-PERFORMANCE.md), generated [AUDIO-PACKS.md](AUDIO-PACKS.md), audio manifest, changelog/README.

## Phase tracker

- [x] **Phase 1 — Audit and baseline.** Inspected app shell (`src/ui/app.ts`), modes, Forklift Frenzy (`src/forklift/*`), `CargoState`, equipment/vehicle data, procedural renderers, audio, saves, mobile CSS, tests and tiered CI. Baseline: 80 unit tests, 92 Playwright tests, 100 career levels passing; v1.7.3 live.
- [x] **Phase 2 — Modular replacement artwork.** Stable asset IDs, machine-readable manifest, versioned URLs/cache busting, missing-file fallback, external-override support, asset register, art style guide, replacement guide, artwork shopping list. *Owner: asset-architect.*
- [x] **Phase 3 — Vehicle library and showroom.** Reusable vehicle catalog, new forklift/telehandler machinery, attachments, interactive 3D inspection studio, livery/colour/animation tests, stats/comparison/clean mode. *Owner: showroom-engineer.*
- [x] **Phase 4 — Forklift integration.** Open the showroom from Home; ensure upgraded view models do not change current Forklift gameplay physics, collision or saves.
- [x] **Phase 5 — Shared construction engine.** Data-driven truss components, connection points/compatibility, occupancy, magnetic snapping, rotation, undo/redo, hints and validation. Goalpost first.
- [x] **Phase 6 — Truss Master and technical drawings.** 20 validated levels, reference/ghost/orthographic/exploded drawings, dimensions and labels.
- [x] **Phase 7 — Modes and Blueprint Studio.** Build It, Missing Piece, Fix It, Against the Clock, Limited Stock, Memory Build, Get Out, Free Build, Daily Blueprint; reusable structure editor with save/import/export/equipment list/playable challenge.
- [x] **Phase 8 — Graphics, audio and performance.** Brand integration, responsive overlays, lazy loading, DPR caps, shared geometry, sound effects, completion celebration, performance measurements.
- [x] **Phase 9 — Independent QA and regression.** Full existing suite + new unit/browser tests; asset replacement proof (image, texture, model); accessibility, save compatibility, security, device-vs-emulation notes.
- [x] **Phase 10 — Docs and delivery.** Required documents, QA report, version 2.0.0, commit, green CI, tag, NAS deploy, live smoke.

## Workstream ownership / write scopes

| Workstream | Files | Owner |
|---|---|---|
| Asset system + art docs | `src/assets/**`, `public/assets/**`, `tests/assets.test.ts`, `docs/ASSET-REGISTER.md`, `ART-STYLE-GUIDE.md`, `ARTWORK-REPLACEMENT-GUIDE.md`, `ARTWORK-REQUIREMENTS.md` | asset-architect |
| Vehicle showroom | `src/showroom/**`, `tests/showroom.test.ts`, `docs/VEHICLE-LIBRARY.md` | showroom-engineer |
| Truss Master + Studio | `src/truss/**`, `tests/truss*.test.ts`, `docs/CONSTRUCTION-ENGINE.md`, `docs/BLUEPRINT-STUDIO.md` | truss-engineer |
| Research | `docs/RESEARCH-V2.md` | research-specialist |
| App shell, integration, QA/release | `src/ui/app.ts`, `src/style.css`, `README.md`, `CHANGELOG.md`, `docs/QA-REPORT.md`, `docs/PERFORMANCE-REPORT.md`, workflows, versions | lead |

All overlays follow one contract: constructor `(host, {audio, voice?, onExit})`, own fixed root/canvas + WebGL renderer, `update(dt)`, `destroy()`, optional `getDebugState()`. The app drives exactly one active overlay from the existing rAF loop; leaving an overlay restores Home and the menu theme. No second app, container or router.

## Integration decisions

- Keep the current 8 core LOAD OUT modes untouched; add two first-class launch cards on Home for **Truss Master** and **Vehicle Studio**, alongside the existing Forklift Frenzy card. Built from the same app, branding and deployment.
- Reuse `AudioEngine`, `GafferVoice`, Gaffer model, existing forklift/flatbed rigs, equipment data and CSS tokens; never duplicate audio contexts or saved state.
- New modes own separate localStorage keys and never touch existing save structures.
- Three.js scene resources must be released on close; DPR capped (showroom/truss ≤1.5–2); geometry shared; tests still run one worker per shard.
- A feature is only marked complete when it has code, a working UI path, validation/test evidence and an honest limitation note.

## Definition of done for v2.0.0

1. Three new experiences open from Home, work at 390×844 and desktop, close cleanly, and leave existing game saves/modes intact.
2. Truss Master has 20 rule-validated levels and all nine requested mode behaviours.
3. Asset replacement is real: manifest IDs resolve to files, version changes bust caches, missing files fall back, and an image/texture/model replacement is demonstrated.
4. Unit, targeted gameplay, full 92+ browser regression and release validation are green on the exact release commit.
5. Required docs exist, the version is bumped, NAS deploy reports success and the live URL serves the new version.
6. QA report states what was proven in browser emulation versus what still needs physical-device testing.

## Current known constraints / honest scope guards

- Forklift, telehandler and truss mechanics are simplified entertainment systems, not training, engineering approval or load-chart calculations.
- No new external 3D asset packs or paid tools were introduced in this pass; procedural geometry remains the fallback while the manifest defines replacement slots for GLB/glTF art.
- **Not delivered:** vehicle GLB/asset-pipeline integration (16 `model.vehicle/*` and livery/material atlas slots are planned only; the showroom still uses procedural rigs), final externally produced replacement art, and device-measured 60fps. See docs/QA-REPORT.md for the full gap list.
- Physical-iPhone Safari performance, touch feel and thermal behaviour remain unverified until device testing.

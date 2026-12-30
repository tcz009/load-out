# LOAD OUT — Event Crew Simulator

**Load it. Stack it. Strap it. Send it.**
*A Cockney Entertainment Game — beta.*

LOAD OUT is a bright, original, mobile-first 3D truck-loading puzzle game. You are part of a British event crew: pick up steel decks, flight cases, speaker stacks, truss, barriers, fences and other familiar kit, rotate and tip it into the right van, keep the weight balanced, then strap it down and send the driver on their way.

[**▶ Play the free demo**](https://tcz009.github.io/load-out/)

Three jobs: load the lorries (**First Day, First Deck** in the Transit, then **Let There Be Bass** in the Luton), build the **Pit Barriers** in front of the stage, and put in the **Toilet Compound** with the forklift. Play in your browser without an account or a download. Demo progress stays on this device.

- **Source:** <https://github.com/tcz009/load-out>
- **Current beta candidate:** v3.4.37 (private beta candidate; release/device acceptance pending) — see [CHANGELOG.md](CHANGELOG.md)
- **Featured Field to Festival:** direct Home guided route, checkpoint-staged real kit loading, crew batches plus manual signature tasks, saved completion and next Full Shift. Full manual still available. Local beta.
- **Crew career dispatch:** choose the next load, core qualification, game ticket assessment or graded department shift; completed eligible shifts add one-time hire-budget bonuses. Practice remains open and event profits are separate. Local beta.
- **Festival manager shift:** choose crew for six timed virtual radio calls, plus two optional cleaning calls if waste kit is installed, watch their actual travel and completion, and earn a practice score without changing the career ledger. Local beta.
- **Living festival practice preview:** opt in after opening a park show; four crew and twelve independent guests use original jointed in-world actor meshes with role clothing and closer inspection, and choose actual installed amenities based on fictional needs, wait, complete activities and change mood. Inspect tasks and guest experience, pause or speed up, resume locally, and close through the existing show lifecycle. No extra payout. See [research roadmap](docs/LIVING-FESTIVAL-RESEARCH.md).
- **Own Your Event:** manage exact hire orders and crew logistics; build festivals and numbered exhibition halls. See [managed event gameplay](docs/CREATIVE-EVENT-MANAGEMENT.md) and [Exhibition Crew](docs/EXHIBITION-EVENT-MANAGEMENT.md).
- **Operations Manual:** [complete game index](docs/OPERATIONS-MANUAL.md), with searchable kit, jobs, rewards, voices, sound effects, films, links and a clearly labelled development roadmap.
- **Test evidence:** [docs/QA-REPORT.md](docs/QA-REPORT.md)

![LOAD OUT home screen](docs/screenshots/home.png)

![A fully loaded Christmas 44-tonne truck in v1.1](docs/screenshots/fuller-load.png)

*v1.1 Fuller Loads: level 100's 50 required items complete at 71% fill — before the optional bonus kit.*

## What's in the game

- **Festival operations (v3.3.0):** new paired barrier logistics and solid perimeter shifts, upper FOH telehandler delivery, 21 graded crew boards, three new 3D Followspot performances, artist changeover and fault recovery, game hire quotes with expedited delivery fees, six club-inspired editable room layouts, and a rare spoken Jim phone joke. See the [changelog](CHANGELOG.md) and [QA evidence](docs/QA-REPORT.md).

- **Crew progression (v3.2.0):** 15 barrier shifts, four flooring shifts, three site-access shifts, two shopping-centre kiosk Chippy Crew jobs and 18 training-yard exercises for six fictional game-only plant/height tickets. Progression saves per shift, and new challenges include direct drag/rotation, route planning, blocked approaches and sorted strike. See [the crew progression audit](docs/CREW-SHIFT-PROGRESSION-AUDIT.md) for remaining department plans. Training Yard now uses native moving game machinery and abstract exercises, not real machinery qualification or operational instruction.

- **v3.0.0 career previews:** Field to Festival crew-assisted builds; London Eye NYE lighting dollies, Drone Show Crew and Pontoon Crew; The Full Shift touring-day prototype with artist changeovers and exact return manifests. Own Your Event includes managed deliveries, crew staffing, client contracts, ratings and game-only power rules. The Help library separates actual walkthroughs from concept/showcase films. The Gaffer uses original animated clips in the compact comms strip at briefing, load secured, shift forecast and departure, with Jim recordings, captions and a skip option. The gameplay stays visible. These are private review features; physical-device acceptance and final release approval remain required.

- **8 modes:** Career, Tea Break, Get Out, Truck Tetris, Perfect Load, Festival Chaos, Daily Shift and Nightmare Shift. (Festival Chaos opens once career job 060 is available; the other modes are open from the start.)

- **Master-plan pass (v2.4.0):** fair two-stage hints (free nudge, then an Assisted placement capped at two stars), compact Home with one Workshop shelf, a filtered late-game Kit tray, modal-safe Gaffer captions, ten chapter-boss twists on L010–L100, and **Split Load**: six late-Career jobs (S001–S006) across two vehicles with one shared manifest, fleet tabs, independent weight/payload and balance, and full undo/save support. See [CHANGELOG.md](CHANGELOG.md).
- **Truss Master + Blueprint Studio (v2.0):** a new 3D construction puzzle reached from Home. Build 20 validated rigs from **199 truss, rigging, base, ballast, clamp, lighting, PA, stage, LED, pipe-drape and show-kit components** with real connection ports, magnetic ghost snapping, rotation, undo/redo, hints and stock. The Combined Kit Inventory adds 17 reviewed definitions (four extra lights, a chain motor, five PA pieces, two modular LED cabinets, two deck panels, a separate stage leg, steps and a clip-on handrail). Nine modes: Build It, Missing Piece, Fix It, Against the Clock, Limited Stock, Memory Build, Get Out, Free Build and Daily Blueprint. The Blueprint Viewer offers full-colour/ghost 3D, ISO/front/side/plan views, dimensions, labels, exploded view, SVG sheets and full-screen zoom/pan. Blueprint Studio lets you build, validate, save, import/export and play your own designs; its LED wall kit loads eight real `led-cabinet-500` units. The 3D-kit handover adds cosmetic kit-bench dressing, the flat-black base plate art and a clip-paced 32-beat Power On demo. Pipe & Drape Kit v2 adds four independent bay parts with a six-piece Studio starter and three packed truck carriers mapping to exactly one bay. See [PIPE-DRAPE-KIT-V2.md](docs/PIPE-DRAPE-KIT-V2.md), [COMPLETE-HANDOVER-CANDIDATE.md](docs/COMPLETE-HANDOVER-CANDIDATE.md), See [COMBINED-KIT-INVENTORY.md](docs/COMBINED-KIT-INVENTORY.md), [BLUEPRINT-3D-KIT-HANDOVER.md](docs/BLUEPRINT-3D-KIT-HANDOVER.md), [CONSTRUCTION-ENGINE.md](docs/CONSTRUCTION-ENGINE.md) and [BLUEPRINT-STUDIO.md](docs/BLUEPRINT-STUDIO.md).
- **Fleet Showroom (v2.1; renamed v2.4):** a 3D showroom in the same app — **25 vehicles** (6 forklifts, 3 telehandlers, 16 commercial): 360° orbit/zoom/pan, preset views, colours/liveries, mast/tilt/side-shift, telehandler boom/attachments/steering, beacon/lights, live triangle/draw-call/FPS stats, compare mode, wireframe/collision/attachment overlays, clean presentation mode and PNG export. 23 vehicles now render the supplied **DeepSeek Fleet v1.1 GLBs**, with the original procedural rigs as the visible loading/offline fallback; curtain18 and crane18 deliberately remain procedural. See [VEHICLE-LIBRARY.md](docs/VEHICLE-LIBRARY.md) and [FLEET-V1.1-INTEGRATION.md](docs/FLEET-V1.1-INTEGRATION.md).
- **DeepSeek Fleet v1.1 vehicle integration (v2.1):** all **23 supplied GLB models** are wired — the **5 career trucks**, **6 Forklift Frenzy flatbeds** and **4 active forklift machines** use them in real scenes, plus 7 extra showroom candidates. 23 explicit ID mappings feed a lazy loader with 12 MB runtime-cached art (not install-time precache), safe disposal, honest GLB/fallback state and zero-changes to physics, collision, controls, progression or saves. The supplied node pivots drive wheels, mast, boom, forks, doors and lift; see the [integration report](docs/FLEET-V1.1-INTEGRATION.md).
- **Audio integration (v2.2, polished in v2.3):** all three owner-supplied audio packs are live: **100-cue / 200-take Gaffer dialogue** (90 cues triggered from reachable states; 10 accounted unused), the 64-sound **Yard** library (52 wired; the remaining 12 have no playable mechanic; all 56 non-venue sounds now have procedural fallbacks), and the **3-track Night Shift score** (UK garage menus/garage, funky breaks loading, drum & bass timed). Lazy on-demand loading (7 unique audio files ≈4.4 MB on a cold Home → first career shift vs 23 MB total), single voice lock with A/B takes, cooldowns, **real banter scheduling after the previous optional line ends** with recent-history pressure valve, optional subtitles, **caption→viseme lip sync driven by the real audio clock/analyser**, music/ambience ducking, interruption/background recovery, master high-pass + soft limiter, 8 ms measured loop-seam bridge, full mixer + mute-all persistence. See [AUDIO-INTEGRATION.md](docs/AUDIO-INTEGRATION.md), [AUDIO-PERFORMANCE.md](docs/AUDIO-PERFORMANCE.md) and [the 100-cue audit](docs/previews/audio-v2.3/cue-audit.md).
- **v2.3 final polish:** castors only roll during actual movement; 100-cue audit accounts for every line (90 triggered, 10 unused with reasons); graceful voice and Yard fallbacks; music loop seam bridged with measured boundary data; Gaffer gets audio-driven visemes, irregular blinking, breathing/idle and a priority reaction queue; all five career trucks have grounded wheels and all six flatbeds align to the cargo grid (SF44 two-level step fixed); frame-time-aware Auto quality with hysteresis/recovery; controlled before/after Metal benchmarks; and a hidden **Developer Diagnostics** panel for physical-iPhone testing (`?diag=1` or seven taps on the version pill: telemetry, audio status/audition, all 100 Gaffer lines A/B, all 64 SFX, music-loop testing, vehicles, 10/20/30-minute soaks and JSON/Markdown export). See [V2.3-FINAL-POLISH.md](docs/V2.3-FINAL-POLISH.md), [POLISH-PERFORMANCE.md](docs/POLISH-PERFORMANCE.md), [DEVICE-DIAGNOSTICS.md](docs/DEVICE-DIAGNOSTICS.md) and [FLEET-FIT-V2.3-ADDENDUM.md](docs/FLEET-FIT-V2.3-ADDENDUM.md).
- **Modular replacement artwork (v2.1):** **120-entry** machine-readable asset manifest (75 production, 2 fallback, 2 placeholder, 41 planned) with stable IDs, versioned cache-busting URLs, overrides, fallbacks/placeholders and validation. All **24 models** are production GLBs (Gaffer + 23 fleet vehicles); equipment thumbnails, the Home wordmark and every supplied vehicle GLB resolve through the registry. The 41 remaining planned artwork slots stay available for the next graphics delivery. Guides: [ASSET-REGISTER.md](docs/ASSET-REGISTER.md), [ARTWORK-REPLACEMENT-GUIDE.md](docs/ARTWORK-REPLACEMENT-GUIDE.md), [ARTWORK-REQUIREMENTS.md](docs/ARTWORK-REQUIREMENTS.md), [ART-STYLE-GUIDE.md](docs/ART-STYLE-GUIDE.md).

- **Forklift Frenzy: Flatbed Challenge (v1.7):** a playable third-person forklift mode from Home — 10 shifts, 5 forklifts (including future Telehandler), 6 British flatbeds, rear-wheel steering, working mast/forks/tilt/side-shift, pick-up/release, stack validation, balance, timer, cameras, mobile joystick controls, Gaffer banksman and saved stars. Its soundtrack is the owner-supplied **Saturday Morning Swagger**.
- **100 career jobs** across 10 chapters and 10 bright locations, from a Transit in the warehouse to a 44-tonne articulated lorry and a Christmas panto load-in.
- **Fuller Loads (v1.1):** after the two tutorial jobs the trucks are properly packed. Required fill averages **26%** across jobs 3–10, **38%** across 21–40 and **68%** across 81–100 (up from 15%, 26% and 53%); lists run 5–57 items (was 3–41). Job 100 is 71% required, 82% with its bonus kit.
- **5 vehicles:** Transit panel van, 3.5 t Luton, 7.5 t rigid, 18 t rigid and 44-tonne articulated lorry. Unlockable paint liveries and Gaffer crew kit come from stars.
- **33 pieces of recognisable event kit**, including Steeldeck and lighter Alideck variants, each with dimensions, weight, top-load limit, fragility, stacking behaviour and permitted rotations — not coloured cubes.
- **Crew-realistic handling (v1.3):** wheeled cases get **Flip** for three poses — wheels-up on top, wheels-down locked as a base, or side-on with castors facing the rear doors. A base must be flat and locked before anything stacks on it.
- **Clearer controls (v1.3):** the big action becomes **DROP HERE / BLOCKED HERE** while a kit is selected, tap the selected kit again to cancel, and the tools now show **Layer 1/4** and a **VIEW** camera rail.
- **Crew roles & tidy stack (v1.4):** briefs and Help use the crew's own shorthand — **Handbag**, **Stacker**, **Flipper**, **Padded speaker**, **Bare deck**, **Truss** and **Loose legs**. The manifest line shows a live **TIDY %** for heavy-low, stacker-high stacking, and the result score includes a tidy-stack bonus.
- **Bare decks (v1.4):** Steeldeck and Alideck come in four sizes with no legs attached — legs travel separately. Flip a deck flat, upside down or on edge. Steel is around 1.7× heavier than aluminium; use steel low and Ali high.
- **Lock-screen audio (v1.4):** music, SFX and the Gaffer voice stop when the phone locks or the page is hidden, then resume when you return.
- **7 ranks:** Newbie → Event Crew → Experienced Crew → Forklift Driver → Crew Chief → Site Manager → The Gaffer.
- **98 Perfect Load bonus kits** (every job after the two tutorials), **12 Nightmare Shift twists**, **3 multi-truck Festival scenarios**, a **date-seeded Daily Shift** and an endless **Truck Tetris** queue. Perfect Load now shows its full-load target on the HUD Space meter.
- **3-star scoring**, achievements, daily streak, records and local save.
- **Animated, Blender-polished Gaffer** with the supplied **Gaffer 100** dialogue pack (100 events × two performances, 90 triggered in-game), caption→viseme lip sync from the real playback clock/analyser, irregular blink/idle/reaction queue, optional subtitles and 139 legacy fallback clips. Voice is local playback only — no device TTS or paid API at runtime.
- **Supplied Night Shift soundtrack and Yard SFX** replace the old primary music/SFX: UK garage menu, funky breaks loading, drum & bass timed loops; 52 wired machinery/kit/venue effects. Old Suno themes, procedural synth and 18 legacy SFX remain as fallbacks.
- **10 animated 3D environments**, animated truck doors, spinning wheels and a working tail lift.
- **Installable PWA** with offline cache, safe-area support, portrait and landscape layouts, reduced motion, keyboard controls and axe-tested screens.
- **No ads, no pay-to-win, no account, no analytics.**

## Play it

Open the [demo](https://tcz009.github.io/load-out/) on your phone or computer. Touch, mouse and keyboard controls are supported. The demo is browser-only. For the full game and offline home-screen installation, run your own copy over HTTPS (see [Run and test locally](#run-and-test-locally)).

### Controls

| Action | Touch | Keyboard |
|---|---|---|
| Pick a kit | Tap a manifest chip | Tab to a chip, press Enter |
| Move the ghost | Drag on the truck | Arrow keys |
| Drop it | Tap **DROP HERE**, or tap the truck on a green ghost | Enter / Space |
| Rotate / tip / flip | Rotate, Tip or Flip (wheeled cases) buttons | R / T |
| Move preview up/down a layer | ↑ and ↓ tools above the truck | ] / [ |
| Pick a placed item back up | Tap it | — |
| Cancel selected kit | Tap the selected manifest card again | — |
| Undo | Undo button | U or ⌘/Ctrl+Z |
| Hint | Hint button | H |
| Orbit / zoom camera | Drag empty truck floor; pinch; side buttons | — |
| Pause / close | HUD pause button / Esc | Esc |
| Reset camera | ◎ camera button | C |

**Tips:** green preview means the piece is supported, fits, is within the payload and obeys every top-load/fragile rule. Red means something is wrong — the text tells you what. You can move a placed item any time by tapping it. The balance meter turns green when the centre of gravity meets that level's minimum; the space meter simply reports how full the truck is.

## The Gaffer

The Gaffer is an original Cockney crew chief in a hi-vis and hard hat. He points at the truck, nods, waves, cheers, shrugs and delivers short subtitles. v2.2 adds the owner-supplied **The Gaffer 100** pack: 100 events with two performances (A/B), local MP3 only, state-gated triggers, A/B alternation, cooldowns, repeat prevention, banter frequency modes, and a single-speaker lock so lines never overlap. Optional subtitles are on by default; with them on and voice off you still get text-only captions. His mouth and expression animates on the actual start/end of each cue. **Settings → Family-friendly language** still filters the five secret lines. Voiceovers play a bundled local clip set; no external speech service, account or paid API is used at runtime.

The existing Cockney Voice service was investigated and deliberately **not** made a runtime dependency. It is offline-friendly, has no external audio requests and no account. See [docs/RESEARCH.md](docs/RESEARCH.md#5-cockney-voice-reuse-investigation) for that decision and the future pre-rendered-clip route.

## Screens

| | |
|---|---|
| ![Gameplay](docs/screenshots/gameplay.png) | ![Result](docs/screenshots/result.png) |
| Loading a shift | Three-star result and Gaffer reaction |
| ![Landscape](docs/screenshots/landscape.png) | ![Career](docs/screenshots/career.png) |
| Landscape side-dock layout | 100-job career ladder |

## Run and test locally

Requires Node 22 or newer and npm.

```sh
npm ci
npm run dev          # Vite dev server on http://localhost:5180
npm run build        # typecheck + production bundle in dist/
npm run preview      # production preview on http://localhost:4173
npm run check:fast   # Tier 1: version check, typecheck, unit tests, audio + asset checks (a few seconds)
npm run check        # Tier 1 + 100-level replay validation
npm run test:gameplay # Tier 2: targeted core gameplay, Forklift Frenzy and cold-start E2E
npm run test:e2e     # Tier 3: full 156-test regression, Chromium + WebKit
npm run test:release # Tier 4: check + production build + full regression
npm run version:check
npm run validate:levels
```

**CI tiers:** every push runs the fast gate (typecheck, unit tests, 100-level validation, production build); pull requests also run the targeted gameplay tier; pushes to `main` run the full 14-shard regression, the Docker health check and the release validation gate. `workflow_dispatch` can run `fast`, `targeted` or `full` on a branch. All registered browser regression tests run in Chromium + WebKit against the production build before the updater deploys. See [docs/CI-PERFORMANCE-AUDIT.md](docs/CI-PERFORMANCE-AUDIT.md).

The local Playwright setup looks for browsers at `../.pw-browsers` if `PLAYWRIGHT_BROWSERS_PATH` is unset. Otherwise install browsers with `npx playwright install chromium webkit`.

Useful developer commands:

```sh
npm run levels                  # regenerate the 100 career levels + Perfect kits
npx tsx scripts/generate-nightmare.ts
npx tsx scripts/generate-icons.py   # uses Python + Pillow (bundled runtime works too)
```

The generator writes `src/game/levels/career.ts`, `src/game/levels/nightmare.ts` and the level validation report; never hand-edit generated level files.

## Level editor / developer tools

v1.0 includes a reproducible data pipeline rather than a separate level-editor UI:

- `scripts/generate-levels.ts` is the level-building tool: chapter titles, writers' briefs, vehicle/location schedule, fill curve, introduction guarantees, balance checks, Perfect Load kit extraction.
- `scripts/validate-levels.ts` replays and reports every stored solution through the live `CargoState` rule engine and writes [docs/LEVEL-VALIDATION.md](docs/LEVEL-VALIDATION.md).
- The running game exposes a read-only diagnostics surface for QA at `window.__loadout.getDebugState()` plus debug start/progress helpers. A separate hidden **Developer Diagnostics** panel is off by default and loaded only on `?diag=1`, a `soak=` short-run option, or seven fast taps on the version pill; it is excluded from PWA precache. See [DEVICE-DIAGNOSTICS.md](docs/DEVICE-DIAGNOSTICS.md). The Playwright suite uses only the public UI for gameplay, with world-to-screen helpers for real pointer/touch verification.
- All equipment, vehicle, level and mode data is normal TypeScript data in `src/game/`, so new content can be added without touching render or UI code.

## Technical architecture

- **Rendering:** Three.js r187, WebGL2, supplied Fleet v1.1 GLB vehicles (vertex-coloured PBR, tintable paint material) over procedural rounded-box fallbacks/environments; shared geometry/materials, lazy loading and bounded DPR.
- **App:** Vite 8 + TypeScript 5.9, zero runtime framework.
- **Rules:** deterministic 3D cargo grid (`CargoState`) with AABB collision, support, load-path distribution, centre-of-gravity balance and payload limits. No rigid-body physics engine — deliberately.
- **Audio:** one shared unlocked Web Audio context with master/music/machinery+effects/ambience/voice buses and a central speech duck holder. Supplied Night Shift score, Gaffer 100 director voice pack and Yard SFX are on-demand (runtime-cached, not precached); old Suno theme, synth SFX and legacy Gaffer clips remain fallbacks. Optional subtitles; no device speech synthesis or paid API.
- **PWA:** `vite-plugin-pwa` / Workbox precache; installable manifest and maskable icons; service-worker offline shell.
- **Persistence:** versioned localStorage with defensive normalisation and corrupt-save backup.
- **Deployment:** multi-stage Docker build + unprivileged nginx; GitHub Actions test/publish (Actions pinned by SHA, base images by digest); NAS pull-based auto-updater that only deploys a commit after CI succeeds for that exact SHA, with content health checks and automatic rollback.
- **Level data:** 100 deterministic generator-created career levels with guaranteed rule-valid stored solutions; optional bonus solutions for 98 Perfect Load shifts; 12 night shifts; date-seeded daily generator. Required fill is 14% at level 1 and 71% at level 100; item counts run 5–57.

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/RESEARCH.md](docs/RESEARCH.md), [docs/RESEARCH-V2.md](docs/RESEARCH-V2.md), [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), [docs/PERFORMANCE-REPORT.md](docs/PERFORMANCE-REPORT.md), [docs/QA-REPORT.md](docs/QA-REPORT.md) and [docs/DEVELOPMENT-ROADMAP.md](docs/DEVELOPMENT-ROADMAP.md). v2.0 guides: [ASSET-REGISTER.md](docs/ASSET-REGISTER.md), [ART-STYLE-GUIDE.md](docs/ART-STYLE-GUIDE.md), [ARTWORK-REPLACEMENT-GUIDE.md](docs/ARTWORK-REPLACEMENT-GUIDE.md), [ARTWORK-REQUIREMENTS.md](docs/ARTWORK-REQUIREMENTS.md), [VEHICLE-LIBRARY.md](docs/VEHICLE-LIBRARY.md), [CONSTRUCTION-ENGINE.md](docs/CONSTRUCTION-ENGINE.md), [BLUEPRINT-STUDIO.md](docs/BLUEPRINT-STUDIO.md). v2.1–v2.3 guides: [FLEET-V1.1-INTEGRATION.md](docs/FLEET-V1.1-INTEGRATION.md), [AUDIO-INTEGRATION.md](docs/AUDIO-INTEGRATION.md), [AUDIO-PERFORMANCE.md](docs/AUDIO-PERFORMANCE.md), [AUDIO-PACKS.md](docs/AUDIO-PACKS.md), [V2.3-FINAL-POLISH.md](docs/V2.3-FINAL-POLISH.md), [POLISH-PERFORMANCE.md](docs/POLISH-PERFORMANCE.md), [DEVICE-DIAGNOSTICS.md](docs/DEVICE-DIAGNOSTICS.md), [FLEET-FIT-V2.3-ADDENDUM.md](docs/FLEET-FIT-V2.3-ADDENDUM.md).

## Deployment in one paragraph

`Dockerfile` builds the static app with Node 22, then copies `dist` into `nginxinc/nginx-unprivileged`. `docker-compose.yml` runs it as container `load-out`, publishes the configured port (default 8115), and has a `/healthz` check. On the NAS, `/opt/load-out` is a clone of `main`; the installed `load-out-updater.timer` checks GitHub every two minutes. When a new commit is found it resets the clone, rebuilds and tags `load-out:v<version>`, recreates the compose service, verifies `/healthz` and rolls back to the previous image if anything fails. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the exact commands, Tailscale Serve route, manual deploy and rollback steps.

## Safety note

Weight distribution, stacking, fragility, load securing and payload are simplified puzzle rules for entertainment. Truss construction, ballast/outrigger behaviour, telehandler boom/reach, vehicle handling and capacity displays are stylised game systems, not load charts, structural calculations or engineering approval. LOAD OUT is **not** professional load-planning, lifting, rigging, transport-safety or event-safety guidance. Real loads and rigs must follow current legislation, risk assessments, manufacturer instructions and competent-person advice.

## Ownership and licences

© 2026 Cockney Entertainment. All game design, level data, writing, procedural 3D models, environments, icons and sound effects were created for this project. The LOAD OUT theme “Doors, Horn, Lovely” was generated for the project with Suno on its Pro plan. The 23 vehicle GLBs were supplied to the project by the owner as the DeepSeek Fleet v1.1 package (20 December 2026), and the Gaffer 100, Yard and Night Shift audio packs were supplied by the owner on the same date. No separate licence files accompanied those deliveries, so redistribution terms should be confirmed with the owner. No third-party fonts or other audio are bundled. Runtime dependencies are Three.js (MIT); build/test tooling is MIT/Apache-2.0 and does not ship in the app bundle. The `Cockney Entertainment` name and LOAD OUT branding are original project branding.

The walk of Jim and the 3D crew is adapted from motion capture in "The 100STYLE Dataset - Ian Mason" (https://www.ianxmason.com/100style/), used under CC BY 4.0. Changes: a few strides and one stop were taken from the recording, averaged, and fitted to Jim's own skeleton and feet, then to each crew member's.

The crew's voices (everyone but Jim) are computer-made with Kyutai Pocket TTS (https://huggingface.co/kyutai/pocket-tts), used under CC BY 4.0. Most are based on recordings from the CSTR VCTK Corpus by Junichi Yamagishi, Christophe Veaux and Kirsten MacDonald, Centre for Speech Technology Research, University of Edinburgh (https://datashare.ed.ac.uk/handle/10283/3443), used under CC BY 4.0. Changes: new lines were spoken in those voices, then levelled and trimmed. None of the people recorded endorse this game.

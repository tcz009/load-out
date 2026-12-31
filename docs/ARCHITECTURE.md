# Architecture

## Shape of the app

LOAD OUT is a static, offline-capable single-page PWA. There is no game server, login, database or runtime API. Everything the player sees — meshes, textures, levels, music and effects — is generated or packaged in the repository.

```
index.html
  └─ src/main.ts                      starts LoadOutApp, error screen, debug handle
       ├─ src/ui/app.ts               screens, modals, modes, input, layout, saves
       ├─ src/style.css               mobile-first visual system
       ├─ src/game/…                  pure rules, data, modes, save, audio
       └─ src/render/…                Three.js scene, models, environments, Gaffer
```

## Pure game layer (`src/game/`)

| Module | Responsibility |
|---|---|
| `types.ts` | Shared domain types: equipment, vehicles, levels, placements, run results. |
| `equipment.ts` | 29 equipment definitions: grid dimensions, weight, top-load limit, fragility, permitted rotation, colours, introduction level. |
| `vehicles.ts` | Five British vehicle classes with cargo cells, payload, unlock level, cab style and tail-lift flag. |
| `locations.ts` | Ten venue themes: sky, ground, accents, weather setting. |
| `orientation.ts` | Runtime orientation maths: yaw, up-axis roll, allowed orientations and rendering quaternion. |
| `board.ts` | **The single source of rules.** `CargoState` handles bounds, collisions, full-footprint support, load paths, top-load limits, payload, centre of gravity, placements and suggestions. |
| `session.ts` | `LevelSession`: fixed-manifest run with undo snapshots, ghost, hint, timer, stars, results, surprise reveal. |
| `tetris.ts` | `TetrisSession`: endless three-slot queue, score, undo, deadlock detection and result. |
| `levels/generator.ts` | Deterministic seeded packing generator. It only makes moves through `CargoState`, so a generated manifest always has a rule-valid solution. Also peels topmost items into optional Perfect Load kits. |
| `levels/career.ts` | Generated 100-level bank plus chapter titles. **Do not hand-edit**; regenerate with `npm run levels`. |
| `levels/nightmare.ts` | Generated 12 Nightmare Shift definitions. |
| `levels/daily.ts` | Date-seeded daily puzzle (same UTC date → same puzzle on every device). |
| `levels/festival.ts` | Three multi-truck scenario definitions referencing career jobs. |
| `save.ts` | Versioned localStorage schema, tolerant normalisation, corrupt-save backup, write/read/reset. |
| `progression.ts` | Ranks, livery/crew-kit unlocks, 19 achievements, daily streak, record keeping and achievement evaluation. |
| `audio.ts` | Web Audio-decoded Suno theme loop + procedural SFX; bundled-m4a Gaffer voice clip player (no device TTS, no external runtime APIs). |
| `dialogue.ts` | Gaffer lines with clean/cheeky variants for the family-friendly setting; exports the complete text list used to build the clip bank. |
| `voice-clips.ts` | Generated text → clip mapping for all 139 Gaffer lines (AAC clips in `public/audio/voice`). |
| `rng.ts` | FNV-1a + Mulberry32 deterministic RNG. |

### Rule summary

A candidate piece is legal when:

1. its orientation is allowed for that equipment;
2. it is inside the cargo grid and no occupied cell overlaps;
3. **every** bottom cell has a floor or a piece directly beneath it;
4. the total vehicle payload is not exceeded;
5. every support it rests on can carry the new load after distributing the candidate's weight through overlapping support footprints and every load path below it;
6. any fragile item (`topLoadKg = 0`) never receives anything on top.

Removing a placed item is refused when it would leave any other piece floating; a loaded state also fails `metrics().valid` if `supportValid()` is false. This is checked again by `sendCheck()`.

Balance is not a legality test while moving a piece. It never stops a truck leaving. It earns a few points and the Balanced Brew badge, and only a `tight_balance` job needs it for a star. `balanceMin` is only the target the level tools use for a stored solution. The score is intentionally a simplified radial score — 100 is dead centre — not a real-world axle-load calculation.

### Completion & stars

`LevelSession.sendCheck()` requires every required item placed and a valid load. `secureAndComplete()` then:

- **Tidy** (`LevelSession.tidyPct()`) is the share of kit packed snug: at least half of its cab end and half of one side tight against other kit or the truck. A piece in the spot the job's own plan gives it always counts. No kilograms in it. `TIDY_TARGET` is 70.
- **Normal modes:** 1★ = complete; 2★ = tidy ≥ 70% (and balance ≥ 70 on a `tight_balance` job); 3★ = also elapsed time ≤ par time.
- **Perfect Load:** 1★ = complete; 2★ = as above; 3★ = also reach the `perfectTarget` percentage of cargo cells.
- **Get Out** uses the same rules, but the session's countdown is `level.timeLimit`; reaching zero ends the run. Career/Tea/Perfect/Daily/Nightmare are untimed, though par time still earns the third star.
- Space utilisation is `occupied item cells / total vehicle cargo cells` and is shown on every HUD. Perfect Load targets are derived from the validated bonus solution.
- Scoring rewards occupied cells, a tidy load, balance (a little), level number, spare time and stars.

### Level generation

`scripts/generate-levels.ts` builds 100 levels from chapter tables. Each attempt:

1. picks a fresh deterministic RNG stream (`LOAD-OUT-CAREER-<n>-<attempt>`);
2. places each newly introduced equipment type at least once;
3. adds weighted random kit from the unlocked pool, preferring the lowest legal layer and near-centre balance, always through the real `CargoState.canPlace()` / `place()`;
4. stops near the target fill for that level, then rejects low balance, stack or payload failures;
5. for every job after the two tutorials, tries peeling topmost items to make an optional bonus kit for Perfect Load; the target budget compensates for that bonus so the required load still gets fuller.

The generated `solution` is stored in each level. `scripts/validate-levels.ts` and `tests/levels.test.ts` replay every required and optional placement through the same rule engine. A level that cannot be replayed fails CI.

Progression pacing (career):

| Levels | Vehicle available | Equipment introduced |
|---|---|---|
| 1–8 | Transit Panel Van | Steeldeck 4×2, small flight case, ratchet strap, medium case, short legs, 4×4 deck, long legs, 8×2 deck, PA speaker, cable trunk, large case, subwoofer, pallet |
| 9–20 | 3.5 t Luton Van | 8×4 deck, pipe & drape, lighting case (fragile), short truss, pedestrian barrier |
| 21–40 | 7.5 t Rigid | cable ramp, moving-head case (fragile), long truss, equipment crate, line-array dolly, stillage, chair stack, Heras fence, fence foot, scaffold tubes |
| 41–60 | 18 t Rigid | wheeled flight case, everything unlocked by 43 |
| 61–100 | 44 t Articulated lorry | all 29 types, largest grids, 12 Nightmare shifts live separately |

Required fill after the v1.1 pass averages 14% for tutorial job 1, 26% across jobs 3–10, 29% across 11–20, 38% across 21–40, 49% across 41–60, 58% across 61–80 and 68% across 81–100. Job 100 is 71% required (82% with its bonus kit). Item counts run 5–57. New vehicles reset the relative fill so the absolute job size keeps growing. Actual metadata is in each level.

### Modes

| Mode | Session type | Special handling |
|---|---|---|
| Career | `LevelSession('career')` | Unlock next job on completion; result's primary action starts next job. |
| Tea Break | `LevelSession('tea')` | No countdown. Pick any unlocked career job. |
| Get Out | `LevelSession('getout')` | Countdown = `level.timeLimit`; timeout screen with retry/home. |
| Truck Tetris | `TetrisSession` | Three-slot replenishing queue; `Clock Off` finishes a run; natural deadlock auto-finishes. |
| Perfect Load | `LevelSession('perfect')` | Adds optional manifest; 98 jobs after the tutorials now have a bonus kit; the HUD Space label shows `Full <target>%` with a marker. With a tidy load, hitting the utilisation target upgrades to 3★. |
| Festival Chaos | chained `LevelSession('festival')` | Three scenarios; unlocks once job 060 is available so it cannot grant locked career stars. Result card becomes "Next truck" until the final truck; records a scenario clear. |
| Daily Shift | `LevelSession('daily')` | `getDailyLevel(UTC date)`; date stamped on the result and in `save.daily`; streak updates. |
| Nightmare Shift | `LevelSession('nightmare')` | 12 generated twist levels; `surprise` hides one manifest count until a threshold and plays a reveal event. |

## Rendering layer (`src/render/`)

- **`scene-controller.ts`** — owns the WebGL renderer, camera, lights, environment/vehicle caches, piece sync, ghost preview, raycasting, camera orbit/zoom, adaptive framing, quality settings, tail-lift call, door closing, confetti and the result celebration. It never changes rules.
- **`model-builder.ts`** — collects rounded boxes, cylinders and spheres into a single vertex-coloured merged mesh per model. One shared `MeshStandardMaterial` (vertex colours) is used for opaque form; text labels are separate textured planes. This keeps the dozens of placed items to a small draw-call count.
- **`equipment-models.ts`** — 29 original procedural models built around real silhouettes: aluminium-edged decks and legs, cases with corners/latches/wheels, PA grilles, subwoofer cones, truss lattice, crowd barriers, Heras panel, cable ramp, stillage, pallet, pipe & drape bundle, scaffold tube bundle, chair stack, crate and strap bag.
- **`vehicle-model.ts`** — builds the Transit, Luton, 7.5 t, 18 t and 44 t cabs, chassis, axles, open cutaway cargo beds, rear door leaves, tail lift and livery. Walls dynamically show only on the far camera side. Doors stay clear while loading and swing in for the send-off; wheels spin; tail lift rises.
- **`gaffer-model.ts`** — binds the Blender-polished `gaffer-rig.glb` (19 named parts and crew-kit vertex recolouring) to the blink, mouth-flap, idle bob and wave/cheer/nod/point/shrug reactions; a procedural Gaffer is still the fetch-failure fallback.
- **`environment-models.ts`** — ten procedural venue sets (warehouse, London street, exhibition, arena, football stadium, festival field, backstage bay, night shift, muddy festival, Christmas production) with animated clouds, flags, Ferris wheel, rain, snow, spotlights, fairy lights and more.
- **`thumbnails.ts`** — one-off small renders for the manifest/brief chips; the temporary renderer is disposed afterwards.

### Performance strategy

- No post-processing passes and no HDR textures. A single directional shadow caster plus hemisphere/rim light.
- Equipment is merged into one mesh per prototype; repeated items clone shared geometry.
- Environment sets are built once per location and cached for the session.
- **Quality profiles:** High (2× pixel cap, 2048 shadow map), Medium (1.5×, 1024), Low (1×, no shadows). Auto starts lower on coarse-pointer devices and downgrades one tier after 2.4 s of sustained <45 FPS. Manual setting is respected.
- Canvas dimensions track the live playfield only (between HUD and dock or beside the landscape dock), so the world is reframed rather than cropped.
- `prefers-reduced-motion` and the in-game toggle suppress UI animation/transition and 3D auto camera drift/ambient/confetti motion; functional door/tail-lift motion remains.

## App controller (`src/ui/app.ts`)

- One class owns screen routing, modal stack, focus restore, toast region, pointer gesture state, keyboard controls, save writes and the animation loop.
- **Home:** 3D hero with auto-orbit, rank strip, next-job CTA, date pill, eight mode cards.
- **Career:** ten chapter `<details>` lists with level rows, locks and stars. Only the current chapter starts open.
- **Crew Locker:** fleet cards (SVG truck), liveries, Gaffer kits, achievements.
- **Settings:** three audio sliders, independent voice/family-friendly/haptics/reduced-motion switches, quality buttons, install help, safety note, reset with confirmation.
- **Gameplay:** HUD (mode, title, progress bar, timer/par, help/pause), dock (manifest chips, balance + space meters, action buttons, send), ghost layer preview, layer +/- tools, camera tools, Gaffer speech bubble.
- **Pointer gestures:** selected kit → drag ghost / release to place; no selection → drag to orbit, tap a placed item to pick it up; two-finger pinch zoom. Camera buttons cover the same operations when a ghost is selected.
- **Keyboard:** R rotate, T tip, H hint, U/⌘Z undo, Enter/Space drop, [ and ] layer, arrows nudge, C reset camera, Escape pause; full Tab wrap inside modals.
- **Session safety:** pausing/hidden tab freezes the timer; timeouts disable play and open a retry modal; starting/restarting/quitting clears timers and selection; result context keeps the data needed by replay/next.

### Save shape

`SaveData` version 1 is JSON in localStorage under `loadout.save.v1`:

```
version, stars {levelId: 0–3}, records {bestStars, bestScore, bestTimeSec, plays, lastMode},
daily {YYYY-MM-DD: {stars, score, completedAt}}, achievements {id: timestamp},
settings {...}, stats {jobsCompleted, itemsLoaded, totalTimeSec, tetrisBest, tetrisItemsBest,
dailyStreak, lastDailyDate}, modes {mode: completions}, festivalClears {scenarioId: count}
```

`readSave` is defensive: malformed JSON is backed up at `loadout.save.v1.corrupt-backup`, then a clean default is returned. Numbers are clamped, unknown star keys dropped, timestamps ignored if invalid. Bad storage cannot prevent boot.

## Deployment topology

- Multi-stage Dockerfile: Node 22 builds the Vite bundle; `nginxinc/nginx-unprivileged` serves `dist` on port 8080. Static, no volumes required.
- `nginx.conf` adds CSP, immutable asset caching, no-cache shell/SW/version, health and gzip.
- GitHub Actions runs unit/level/E2E checks, builds and smoke-tests the image, and publishes dated tags to GHCR (Actions pinned by commit, Docker bases by digest).
- On the NAS: `/opt/load-out` is a clone of `main`; a systemd timer runs `deploy/load-out-updater.sh` every two minutes. It fetches, verifies a clean tree and semver, and requires a successful `ci.yml` run for that exact SHA via the GitHub API before building. It then builds and tags the image, recreates compose, and polls `/healthz`, `/version.json` and the served JS asset; on failure it restores the previous checkout/image and compose definition. See `docs/DEPLOYMENT.md`.

## Audio (v2.2)

One shared, gesture-unlocked Web Audio context feeds master → music / machinery+effects / ambience / voice buses. `src/game/audio.ts` is the runtime barrel; `audio-director.ts` (Gaffer 100 state-gated selection), `audio-music.ts` (menu/loading/timed policy with legacy + synth fallback), `audio-yard.ts` (lazy 64-sound mixer, loops, ambience, rain) and `audio-settings.ts` (gain/duck maths) are pure/owned modules. UI wiring, subtitles and event eligibility live in `src/ui/audio-mapping.ts`, `src/ui/subtitles.ts`, `src/ui/app.ts`, `src/truss/truss-master.ts` and `src/forklift/forklift-frenzy.ts`. Full report: [AUDIO-INTEGRATION.md](AUDIO-INTEGRATION.md).

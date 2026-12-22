# Blueprint & 3D kit handover — integration notes

Source: `LOAD OUT - DeepSeek Blueprint and 3D Kit Handover.zip` (21 Dec 2026, 20:05), checked
against main `6e4984c`. This ZIP is the only Blueprint handover used for this pass; the
`START-HERE.md` rules were followed. Work is on `feat/blueprint-3d-kit-handover`. No merge,
NAS deployment or public-demo change was made.

## What is shipped

- `public/assets/blueprint-kit/models/` — handover GLBs: four-plate loaded dolly, flat
  black base plate, low deck top, short deck leg, boom mic stand, Mojo-style barrier,
  stage hazer, plus the assembled low-deck fit reference.
- `public/assets/blueprint-kit/images/` — approved matching thumbnails, square joiner
  references and the Cockney Entertainment LED wall artwork.
- `public/assets/blueprint-kit/audio/` — five one-shot spot effects: base plate clang,
  truss snap, LED panel snap, hazer puff, rig power on. The stereo preview mixes are not
  shipped and are not played in game.
- `docs/handover-3d-kit/` — the exact handover design JSONs, build cues and START-HERE for
  provenance.

## Existing IDs and art

- All 17 legacy Blueprint IDs and the Combined Kit IDs are unchanged. `led-panel`, every
  deck and every stage leg keep their old definitions. The legacy LED-panel save opens and
  validates unchanged.
- `base-plate` remains the one-and-only single-piece plate (same socket, ground occupancy
  and save key). Its visual is the supplied flat black GLB plate, scaled to the existing
  footprint. No `led-panel` duplicate was added.
- Box `corner-2way` / `corner-3way` use the supplied square four-chord procedural cage.
  There is one rendering path — the matching joiner GLBs are not layered on top.
- Cosmetic "Kit bench" components (new IDs, no sockets, `cosmetic: true`, not counted in
  structural support/stability rules): `low-deck-top`, `short-deck-leg`,
  `boom-mic-stand`, `mojo-front-barrier`, `stage-hazer`. They show supplied thumbnails in
  the build bench's **Kit bench** palette tab. Official deck/leg art was not replaced.
- The four short legs and low deck top stay separate pieces; the assembled low deck is a
  fit reference only.

## Truck stock

- New catalog-only truck item `base_plate_dolly` — **Base Plate Dolly — Four Loaded**
  (unlock 101, not in any generated career manifest). It is one truck cargo object;
  its GLB names `Removable_base_plate_1…4` and four blue casters. The manifest weight is 52 kg;
  no new unloading flow was introduced.
- Its `blueprintKit` maps to `{ componentId: 'base-plate', count: 4 }`: one loose plate is
  the existing single `base-plate` piece. This is mapping information, not an unloading
  mechanic. The existing `led_dolly` eight-cabinet mapping remains unchanged.
- Thumbnail: `equipment.thumb.base_plate_dolly` (160 × 160, registry asset count 123).
  An in-engine procedural fallback models the silver frame, four blue casters and four
  black plates.

## Clip-paced 32-beat demo

Hub → **Play Power On demo** (normal entry: Home → Truss Master → hub). It never edits,
loads into or auto-builds a player's saved design or Studio engine.

- Cue timings come from `Reference/build-cues.json` at 25 fps: first beat 0.12 s, last
  13.28 s, build end 13.6 s. Power On then runs 7.2 s.
- Beats 1–22 are the validated 22-piece LED-wall/PA design in legal Studio order: two
  **base plates first** (beats 1–2), then uprights (3–4), square corners (5–6), top span,
  three clamps, **eight separate `led-cabinet-500` placements** (9–16), moving wash,
  blinder, two ground subs. The eight panels are eight real pieces, never the legacy
  `led-panel`.
- Beats 23–32 are the clip's ten **cinematic props** after the 22 real placements: four
  short legs, low deck top, reversed boom mic, three Mojo barriers, hazer. They are
  positioned as loose set dressing in metres, not added to the blueprint design.
- The camera frames the growing rig beat by beat (with a portrait-aspect correction).
- Live build spots: base plate clang on plates, truss snap on frame/clamp snaps,
  LED panel snap on each cabinet, hazer puff on the hazer, rig power on on reveal. They are
  individual files, never the stereo preview montage, and respect `sound` and the mixer's
  SFX/mute gains. Existing music and Gaffer takes are untouched. A small `kitSpots` log is
  in the debug state for QA.

## Power On finish

`POWER_ON_SECONDS = 7.2`, logo at 2.15 s, hazer from 2.25 s, centre at 4.9 s, push at
5.35 s.

1. The eight LED faces do the supplied quad-colour sweep. From 2.15 s the approved
   Cockney Entertainment wall art resolves across the 4 × 2 wall via edge-to-edge UV planes
   (the procedural glow geometry has no UV attribute).
2. Fixtures hold a steady **blue moving-wash beam** and a **warm blinder**. There is no
   pulse or strobe.
3. The stage hazer emits 18 low mist puffs from the supplied model's actual nozzle
   (world-space `origin`; local `-0.2175, 0.1805, 0.0100`) drifting low. The origin is
   asserted against the model's own matrix in the browser test.
4. Camera swings wide both ways, returns to centre (yaw 0), then pushes in. During the
   final push the foreground mic stem is cleared so the logo stays readable. On end or
   Skip, `stopPowerOn` restores the exact pre-reveal camera and light levels.
5. **Skip**, Escape, context loss and screen changes stop the reveal immediately. With
   reduced motion the reveal is a static logo + wall frame (no beams/haze or camera move),
   and automatic challenge celebrations remain suppressed as before. The normal challenge
   result, score, achievements, saved state and buttons are untouched.

## Verification

- `npm run check`: typecheck, **564 unit tests / 29 files**, 100-level replay, audio pack
  check, asset register (123 assets) all pass; production build passes.
- `tests/blueprint-handover-3d.test.ts`: legacy IDs, 17 old Blueprint IDs, 74-component
  count, 5 cosmetic bench pieces, starter order/centring, both supplied design JSONs
  import + validate, 32 cues / 22 real pieces / 8 separate LEDs / 10 props, dolly cargo
  mapping + named GLB plates, spot-effect presence.
- Chromium and iPhone-sized WebKit (390 × 844):
  - `blueprint-handover-3d.spec.ts`: old LED save opens; 22-piece design imports,
    validates, saves and reopens after reload; both base plates precede uprights; bench
    thumbnails + models load; eight-cabinet starter still centred/valid.
  - `blueprint-handover-3d-demo.spec.ts`: real-time 32-beat demo, base plates first,
    eight distinct LED labels, 22 + 10 counts, 2 beams, logo, nozzle-exact haze, centre
    yaw and inward push, mic clear, camera restored to the exact pre-reveal values, saved
    storage untouched; Replay + Skip path also restores.
  - supplied `blueprint-power-on.spec.ts`: progressive kit reveal + Skip restores Studio
    and design; challenge reveal + reduced-motion static path, result retains earned stars.
  - existing `kit-inventory.spec.ts` and `v2-truss-master.spec.ts` regressions pass.
- Short clip with sound: `.loadout-review/blueprint-3d-kit-working-clip.*` (recorded from
  the built Chromium preview; see final report).
- **Physical iPhone: not tested.** WebKit at 390 × 844 is headless emulation, not a
  physical device or iOS Safari. No physical-device performance, haptics or touch claim.

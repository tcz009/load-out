# Final Crew Workshop handover — candidate notes

Source: `LOAD OUT - FINAL Crew Workshop DeepSeek Handover.zip` (22 Dec 2026 00:35) plus the
`LOAD OUT - Jim Gaffer Crew Voice Pack.zip`. This supersedes the earlier single-queue Barrier
Crew package. Branch `feat/final-crew-workshop` from audited `a336b35`.

## Integrated

- **Barrier Crew** — all five shifts via Home → Crew Workshop: Open the Gates (peds),
  Front of Stage (Mojo), Keep the Crossing Clear (Chapter 8), Secure the Service Lane (Met /
  L-shaped lane) and Fence the Perimeter (Heras feet then panels). Pick/fit, undo, replay.
- **Cable Crew** — 3 guided cable runs, 2 ramps, wrong-shortcut and premature-test rejection,
  actual reel/ramp sounds, stage power-up, replay.
- **LED Technician** — 4×2 wall from the 4×2 plan, eight separate cabinets, rear
  daisy-chain (feed + seven links), power-on with the Cockney Entertainment wall art,
  optional fault test (isolate/swap/retest, changing fault) and rebuild.
- **Five approved cosmetic Blueprint kit references** (`review-ped-barrier`,
  `review-chapter-8`, `review-met-barrier`, `review-ped-stack`, `review-met-stillage`) with
  their supplied PNG/GLB files. No existing cargo/blueprint IDs are replaced.
- **25 approved Jim Crew voice cues** from the voice pack are copied into
  `public/audio/packs/gaffer/crew/`, registered in
  `src/game/audio-data/crew-voice-cues.json` and appended only to the audio lookup/director
  (the original 100-cue manifest stays untouched). Cues are requested on the matching
  Barrier intro/done, Cable shortcut/ramps/early/done, LED build/rear/power and fault events.
- **Version 2.5.0** (VERSION, package, asset manifest and generated docs). Existing 100-cue
  audio contract remains valid; the audio check now validates 25 single-take Crew cues and
  the manifest records 292 audio files.

## Verification

- `npm run check`: typecheck, 572 unit tests / 31 files, 100-level replay, audio check
  (100 base cues / 200 takes + 25 Crew voice cues / 64 sounds / 3 tracks; 292 files), asset
  register (132 assets); production build.
- Supplied `tests/e2e/barrier-crew-open-gates.spec.ts` and
  `tests/e2e/crew-workshop-handover.spec.ts`: **4/4 Chromium + 4/4 WebKit**.
- Previous candidate e2e suites (Show Ready, Followspot Operator, Over the Barrier,
  Gaffer cinematics, dropside, pipe/drape) had passed on the prior candidate and were not
  changed except for the added Crew voice calls. Re-run as part of the before-deploy gate.

## Pending before deployment

- Physical iPhone Safari/Home Screen smoke across all Crew Workshop shifts, PWA update on
  the existing NAS origin and verification that stale service workers update without
  clearing progress. Emulation does not count.
- Keep one NAS install; do not merge/deploy until Tommy approves.
- See `IPHONE-ACCEPTANCE-CHECKLIST.md` for the device steps and add the Crew Workshop runs
  listed there.

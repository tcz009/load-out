# Festival & Band Complete Handover — incoming scope audit (not integrated yet)

Source: `LOAD OUT - Festival and Band Complete DeepSeek Handover.zip` (22 Dec 2026 04:39).
Branch `feat/festival-band-handover` from `feat/festival-expansion` at `b9b16bf`.

## Read first

145 matched candidates: 112 festival pieces (headline stage, festoon, site infrastructure,
seating/flooring/power) plus 33 band/backline pieces. They are not yet wired on this branch.
The six Seating, Flooring and Power Crew shifts are already integrated at `b9b16bf`; this
branch must not reapply those patches or duplicate their assets.

## Pre-integration ID audit

- All 145 candidate IDs were checked against the live Blueprint component list and
  equipment list: **0 collisions**.
- The six existing `review-*` Crew references remain separate. Do not add band-boom-mic
  as a new item (reference only; reuse existing `boom-mic-stand`). Do not add assembled
  drumkit, seating row references, power cover poses or other assembly references as stock.
- Cargo carriers must use the manifest `contains`/`suggestedUnpack` contents and consume
  only their own case: the 12 backline flightcases stay linked to their individual pieces.
  No duplicate assembled stock.
- Existing IDs, saves, fixed stock counts and all earlier Crew/Show Ready/Followspot/
  Gaffer jobs remain untouched.

## Required next work (not yet done on this branch)

1. Copy only approved latest 160px PNGs and matching GLBs into runtime paths; add
   manifest-backed Blueprint and equipment entries without duplicates; register thumbnails,
   validate stock mappings, and choose load-on-demand for the large 145-model set.
2. Implement a flagship Field to Festival job from the design direction in `START HERE.md`:
   site prep, barriers/flooring, telehandler unloading, main stage + smaller seated stage,
   PA/lights/LED, band backline, festoon, camping, crew cabins, toilets/showers, food/bars
   and staged power-up to a night-time show finale. Build must be one piece at a time,
   with Gaffer voice/captions, effects, correct mobile layout and no misleading real-world
   engineering claims.
3. Full artwork/stock/socket audit, performance measurement, Chromium + WebKit tests,
   physical iPhone checklist, docs/changelog. No main merge or NAS deployment.

Current branch contains **no gameplay or asset registration changes** for this incoming pack.

## 2.7.0 update

All 145 candidate assets are now registered: 101 festival/backline Blueprint entries with exact thumbnails and GLBs, and 29 cargo carriers with contents metadata. Existing IDs and stock are unchanged; references remain excluded. The flagship Field to Festival job, Mojo sequence, Gaffer/effects finale and save/resume flow are still pending.

## Field to Festival — playable board added

Home → Crew Workshop → Field to Festival now runs a 45-piece single-step build board: site plan, trackway, Heras perimeter, telehandler delivery, headline stage, seated lounge, LED/lights/PA, backline, festoon, camping, welfare, food/bar, two power feeds, four individual Mojo barriers with a labelled clear pit and crowd outside, then power-up night finale. Progress is saved at every step in localStorage and resumes after reload; Restart and Exit work. Existing approved Gaffer cues/captions and audio effects are used at stage starts/finale. Chromium + WebKit e2e passed (45 tasks, resume at step 12, Mojo stage, finale, restart, Home).

This is a 2D site-build board: it uses the new catalogue labels/visual programme but not the full 3D asset set inside the job, and does not simulate crane/vehicle paths. It is not yet the full AAA 3D flagship described in the brief.

## 2.8.0 — Gaffer Festival Voiceover

All 38 approved Jim recordings are installed (63 crew/festival cues; advert excluded). Field to Festival now uses the approved festival briefing, resume, per-group, Mojo-complete, show and complete cues; temporary unrelated cues are removed and the Mojo count is four. Seating/Flooring/Power have their approved start/complete and wrong-option cues. Missing: actual audible playback, mute/ducking, offline and all-settings device tests; physical iPhone; full 3D flagship still pending.

## 3D Field to Festival — first integrated pass

The 45-step board now builds a Three.js perspective scene from the registered GLBs: 43 real model placements (ground trackway, fence panels, scaffold stillage, stage decks/trusses, lounge seating, LED, line arrays, lights, backline, festoon, marquee/tents/cabins/food/power, four Mojo barriers) plus the existing T9 telehandler GLB and a night-time spotlights/star reveal. OrbitControls provides drag orbit, wheel/pinch zoom and pan. Existing `loadout.field-to-festival.v1` step saves still resume; Next is gated until all kit models have loaded. PWA install precache excludes the 145 festival GLBs/PNGs and caches them lazily (precache 34.3 MB, down from 77.7 MB).

**Interaction now:** pick up the next piece, then click its pulsing 3D PLACE HERE target (projected from the real world position). Placement advances only on the target, and Next is disabled while a piece is held; saves still advance only after actual placement. **Still pending:** telehandler driving/animation interaction, crowd/crew choreography, some simplified stage assembly and AAA polish vs the reel. Chromium and WebKit passed the 45-step pickup/placement/resume/finale e2e. Major-stage screenshots: `.loadout-review/festival-3d-stage-1.png`, `-7`, `-13`, `-21`, `-28`, `-39`, `-44`, `-45`.

## 3D telehandler interaction

The unload step is now playable: while holding the scaffold stillage the T9 drive pad appears and the player drives with four direction buttons. The PLACE target stays hidden until the T9 is within 2.6 m of the landing ring. Chromium isolated telehandler drive test passed (-8,6.4 → up/up/right → -6.8,4.0 → target → step 8); WebKit full 45-step e2e passed after the change. Chromium full e2e is still slow/headless-flaky after a reload under all-145 GLB loading; last full run timed out waiting for the post-reload placement target. Work remains: reduce reload/load cost further, add crew/crowd choreography and improve stage assembly.

## 3D performance + crowd pass

Field to Festival now loads only the 31 distinct GLBs its build plan needs instead of the 145-asset catalogue on each open/reload. Full Chromium 45-step e2e (including T9 delivery, pickup target and step-12 reload) then passed in 4.2 min (previously 8-10 min and timing out). WebKit passed after the same change (9.9s). Added 44 crowd silhouettes outside the four Mojo barriers and a high night-show camera; WebKit recaptured the finale. Screenshot: `.loadout-review/festival-field-3d-night-crowd.png`.

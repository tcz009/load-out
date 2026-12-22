# Field to Festival — visual takeover review candidate
Base handover: 4e8872963a20d28956f0c397a8dc000a5407af49, branch feat/festival-band-handover.
Separate branch: feat/festival-visual-takeover. No merge, deployment or NAS writes.

## Changes
- Preserve the v1 local save and 45 named build checkpoints; each now has explicit model placements and a crew placement animation. The 45 steps are build tasks, not 45 individual components.
- 1,186 individually placed visual parts, 88 distinct model types, including existing procedural mesh fence/foot and seven approved scene-only reference assets. No new inventory definitions or duplicate registered stock.
- The approved 20m-style main stage and separate 10m seated lounge, scaffold feet/standards/ledgers/decks, square corner junctions, roof, scrims, 40 main LED panels and two wings, flown arrays, subs, FOH and delay, full existing band backline, fencing, festoon, infrastructure and power routes. Individual four three-bay front-of-stage barrier sections, open pit and crowd outside.
- Correct visual scene on normal job entry, actual source GLBs and normalized footprint, instancing rather than separate repeated meshes, bounded loader concurrency, desktop contact shadows and simpler phone rendering. On-demand rendering when idle. Missing model is an explicit load failure, not a primitive substitution.
- Night reveal uses actual Cockney Entertainment artwork across the LED cabinets, moving beams and haze, performers and separate standing and seated audiences.
- Explicit Site and Main Stage camera buttons plus close telehandler free/fork view and zoom. T9 delivery still has the original directional gameplay and save/checkpoint rules; the scaffold stillage follows the actual fork socket. Loaded flatbed staging art, not a new inventory stock-accounting simulation.
- Forklift Frenzy: direct FREE CAM, independent orbit, mouse wheel/two-finger pinch and explicit +/- zoom, Fork View/creep preserved, return to Follow. Near perimeter the chase camera raises to keep clearance rather than collapsing into machine. Camera-only edits, no driving physics changes.
- Generic visible front-of-stage/pit barrier names; existing internal IDs retained. Three regenerated Gaffer cues use the approved Jim - Cockney London voice and matching text/durations. No replacement of other voice packs or artwork.
- Phone caption stays in the festival panel instead of duplicating the global overlay.

## Verification
- Final npm run check: 582 tests in 34 files, 100-level replay, 330 audio file checks, 161-asset register, and final production build all passed.
- Desktop Chrome real app, restored step-45 save: both site and close-up stage cameras actually rendered the new scene and showed the night effects; phone-size view also rendered. Those shots are real app screenshots, not the source animation. Physical iPhone Safari remains open.
- The first Playwright software-rendered run was stopped for slowness. Optimised candidate then passed the complete 45-task normal-entry flow in hardware-accelerated Chrome and mobile-sized WebKit at 390×844: save at task 12, reload, T9 delivery, night reveal, restart, Home, no horizontal overflow or page errors. Direct event-driven browser probes also passed forklift free camera, zoom, fork-view toggle/return, and close telehandler camera and actual delivery in both engines. These automate real UI button handlers; actual touch feel, audible playback/mute/ducking/offline and physical iPhone remain required for release.
- Brockwell, stadium and Weekender remain separate scene references awaiting playable integration. The flagship is significantly improved but not yet final AAA or full stock-accounting simulation.

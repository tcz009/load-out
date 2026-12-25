# Stadium jobs handoff

- **Branch:** `fix/claude-stadium` (local only: not pushed, merged or deployed)
- **Base:** `80ba488` (v3.4.36 candidate)
- **Code commit:** `10205d30f0b0776780da3aca042dc0206894fa4b` (this report is the commit after it)

## Faults reproduced in the original build, then fixed

| Job | Before | Now |
| --- | --- | --- |
| Station to Stadium | Lorry drove through stillages and jumped back to the yard; forklift rode inside the flatbed and teleported | Lorry drives a real loop; one forklift at each end lifts, carries and sets down each stillage |
| | Banksman never left the vehicle | Cab door opens; the banksman gets out, guides and gets back in |
| | Crowd crossed Amber 03 (and Blue 05 on the way out), then vanished | 28 guests walk round every barrier, station door to arena door and back |
| Summer Changeover | Flooring appeared in one frame; no crew | Twelve crew roll out 18 Terram strips, then lay 216 white sheets by hand |
| | Stage, dirt and seats slid in or changed shape | Every piece travels on its tagged pallet, is carried, placed, and goes back to the same pallet |
| | Forklift crossed the kerb; the pedestrian crossing lay in its route | Separate plant and crew gaps in the kerb |
| | Flooring corner and retracted west banks sat on the track | Both clear of the red track; no grass on it |

## Results

- **Normal play through the Workshop menu, Chrome, phone (390×844) and desktop (1440×900), full motion:**
  - Exterior: ten manual deliveries, both drawings, crowd in and out, ten returns, 100/100. About 3,580 motion samples per size: 0 jumps, 0 walks through solids, 0 stalls, 0 page errors. Played at 4×; single runs also at 1× and 2×.
  - Changeover: all 50 orders over five events, 100/100 each, all stock returned. About 14,600 samples per size: same zeros. Played at 8×.
- **Unit tests:** 84 stadium and jobs-index tests, and 1,061 in the rest of the suite, all pass. The stadium tests step every 1/60 s tick of every order.
- **Browser specs:** stadium-exterior, stadium-changeover, stadium-bowl and the new stadium-motion pass in Chrome and WebKit.
- **Also pass:** typecheck, production build, version, 100-level, audio, asset and media-index checks.

## Changes the player will notice

- Orders take time to carry out. Exterior speed is 1×, 2× or 4×; changeover is 1×, 2× (default), 4× or 8×, and its orders can be queued. At 1× one changeover order takes roughly 30 seconds to 4½ minutes.
- Stage must go in before PA, and dirt before markers, reversed on the way out. A wrong tap explains this and costs nothing. Save format and scoring are unchanged.
- Leaving mid-order keeps the order; on return it is shown finished.

## Not verified or still open

- No physical iPhone, and no frame-rate measurement on a slow phone. If a phone can't keep up, the crew run slower instead of skipping.
- After the long playthroughs, two small changes were made: the changeover follow camera, and a deferred exterior resize (WebKit reported an error). The specs were rerun on that build, plus one exterior run per size; the full-length playthroughs were not.
- WebKit ran on the installed build 2388, not the 2370 this Playwright version asks for. Nothing was downloaded.
- The rest of the browser suite was not run, only the stadium specs.
- Crew can overlap each other, and carried loads can overlap other carried loads. Fixed objects, vehicles and set-down kit are solid.
- Changeover pallets go to tagged yard bays. They are not loaded into the parked trucks, though the manifest still says "Truck return bay".
- One person can carry a stage deck. This is a game, not a handling method.
- No audience is drawn at the five changeover events.

## Changed files

     docs/GAME-WORLD-RULES.md                       |   3 +-
     docs/STADIUM-SUMMER-CHANGEOVER.md              |   7 ++
     src/stadium-exterior/exterior-job.ts           |  27 +++---
     src/stadium-exterior/exterior-layout.ts        |  73 ++++++++++++++++
     src/stadium-exterior/exterior-people.ts        |  28 ++++++
     src/stadium-exterior/exterior-scene.ts         | 195 +++++++++++++++++++++++++++---------------
     src/stadium-exterior/exterior-sim.ts           | 206 +++++++++++++++++++++++++++++++++++++++++++++
     src/stadium-exterior/exterior.css              |   4 +
     src/stadium/site-motion.ts                     |  54 ++++++++++++
     src/stadium/stadium-bowl.ts                    |  17 +++-
     src/stadium/stadium-changeover-job.ts          |  35 +++++---
     src/stadium/stadium-changeover-scene.ts        | 155 ++++++++++++++--------------------
     src/stadium/stadium-changeover-state.ts        |  12 ++-
     src/stadium/stadium-changeover.css             |   4 +
     src/stadium/stadium-kit-art.ts                 |  73 ++++++++++++++++
     src/stadium/stadium-kits.ts                    | 104 +++++++++++++++++++++++
     src/stadium/stadium-sim.ts                     | 203 ++++++++++++++++++++++++++++++++++++++++++++
     tests/e2e/stadium-motion.spec.ts               |  22 +++++
     tests/fixtures/changeover-play.ts              |  58 +++++++++++++
     tests/fixtures/exterior-play.ts                |  51 +++++++++++
     tests/stadium-changeover-concert-build.test.ts |   5 ++
     tests/stadium-changeover-concert-cover.test.ts |   5 ++
     tests/stadium-changeover-floor.test.ts         |  54 ++++++++++++
     tests/stadium-changeover-football.test.ts      |   5 ++
     tests/stadium-changeover-midsummer.test.ts     |   5 ++
     tests/stadium-changeover-uncover.test.ts       |   5 ++
     tests/stadium-exterior-crew.test.ts            |  32 +++++++
     tests/stadium-exterior-motion.test.ts          |  31 +++++++
     28 files changed, 1281 insertions(+), 192 deletions(-)

## Screenshots (actual gameplay)

- [changeover-athletics-clear-track](changeover-athletics-clear-track.jpg)
- [changeover-baseball](changeover-baseball.jpg)
- [changeover-football-restored](changeover-football-restored.jpg)
- [changeover-motorsport](changeover-motorsport.jpg)
- [changeover-phone](changeover-phone.jpg)
- [changeover-stage-build](changeover-stage-build.jpg)
- [changeover-terram](changeover-terram.jpg)
- [changeover-white-flooring](changeover-white-flooring.jpg)
- [exterior-arrival-crowd](exterior-arrival-crowd.jpg)
- [exterior-complete](exterior-complete.jpg)
- [exterior-crossing-hold](exterior-crossing-hold.jpg)
- [exterior-crowd-leaving](exterior-crowd-leaving.jpg)
- [exterior-loading](exterior-loading.jpg)
- [exterior-phone](exterior-phone.jpg)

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

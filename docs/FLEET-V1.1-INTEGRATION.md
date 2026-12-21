# LOAD OUT — DeepSeek Fleet v1.1 vehicle integration

**Status:** implemented and verified on Chromium + WebKit as v2.1.0; included as the checkpoint `9ec3786` in the v2.2.0 audio release branch. **Not a real-device FPS or 60 FPS proof.**

**v2.3 update:** the career bay-fit / wheel-grounding and SF44 overhang gaps recorded below are resolved by the v2.3 fit work — see [FLEET-FIT-V2.3-ADDENDUM.md](FLEET-FIT-V2.3-ADDENDUM.md) for measured before/after rows, screenshots and collision proofs. This page remains the v2.1 Fleet integration history.

## What is wired

All **23 supplied GLBs** are used. 16 planned slots + 7 showroom candidates are mapped explicitly (never by filename); see `src/render/fleet-glb.ts` (`FLEET_MODELS`, `SHOWROOM_FLEET_MODEL`, `CAREER_FLEET_MODEL`, `FORKLIFT_FLEET_MODEL`, `FLATBED_FLEET_MODEL`) and `public/assets/asset-manifest.json`.

| Gameplay family | Models |
|---|---|
| Career LOAD OUT (5 enclosed) | `transit→PV35`, `luton→LU35`, `rigid7_5→BX75`, `rigid18→BX18`, `artic44→AB44` |
| Forklift Frenzy flatbeds (6) | `dropside35→DS35`, `flatbed75→FB75`, `rigid18→FB18`, `rigid26→FB26`, `artic44→AF44`, `stepframe→SF44` |
| Forklift machines (4 active + T9 showroom-only) | `counterbalance→F25`, `compact-electric→E18`, `heavy-duty→H30`, `rough-terrain→RT`; `telehandler→T9` remains `future:true`, never built in a level |
| Extra showroom candidates | D35 diesel-35, H50 heavy-5t, TC tele-compact, T14 tele-14m; new CS44 curtainsider44, LC26 crane26, BX26 box26, BX18 box18, AB44 box44, LU35 luton, PV35 transit-panel |
| Deliberately procedural | `curtain18` and `crane18` keep their procedural rigs — CS44/LC26 are not substituted for them |

Showroom grew from 18 to **25 vehicles** (6 forklifts, 3 telehandlers, 16 commercial); 23 use the supplied GLB and 2 stay procedural. T9 remains showroom-only.

## Key implementation facts

- **Lazy loader:** `src/render/fleet-glb.ts` fetches the versioned asset URL only when a vehicle is selected/built. It parses the real GLB, exposes explicit nodes, wheels, paint materials and stats. Each instance owns its geometry/materials and has a safe `dispose()`; stale loads are ignored. Missing/corrupt/offline GLBs leave the procedural rig visible; fleet state is truthful (`procedural|loading|glb|fallback`, reason, hiddenProcedural).
- **Career enclosed fit:** rotate source cab +Z to game −Z (Y=π); per-axis fit art to the unchanged internal bay using source deck width/length and roof/deck interior height (PV35 sx/sy/sz 2.176/2.397/1.420; LU35 2.022/1.871/1.989; BX75 1.741/1.994/2.074; BX18 2.176/1.994/1.738; AB44 2.176/2.392/1.213). Deck front-left→(0,0,0), rear doors +Z. **No gameplay grid/collision dimensions changed.** Cutaway hides `Roof` while loading, respects camera-side walls and hides closed doors; BX75's slat roller shutter rolls with door state, tail lifts follow the existing lift/stow state, wheels spin local X. **Known tradeoff:** exact bay-height fit leaves wheel bottoms below GROUND_Y by 0.57–1.87 m; full-view headless screenshots showed body overhang covering the road line and it was judged acceptable, but it is not a physics/art-perfect solution.
- **Flatbeds:** pure translation, no flip/scale: deck centre translated to existing deck centre at `BED_TOP=1.07`. SF44 aligns the main low `Deck1` (9.49 m) and keeps `Deck0` as the +0.341 m step; `deckSurfaceY()` handles visual cargo height on the upper step only. **Known gaps:** AF44/SF44 visuals are longer than the grid collision box (forklift can visually clip overhang); SF44 upper step sits outside the grid; some wheels are 0.04–0.18 m off/into the ground because pure translation preserves source geometry.
- **Forklifts:** +Z, no scale. Live pivots drive `Steer_*`/`Wheel_*`, `MastTilt`, `SlideRails`/`Carriage`, `SideShift`, `Tines`, `Beacon*`, `ForkSocket`. Fork contact height is calibrated to the old procedural fork-top curve `0.3175 + lift × spec.liftTravel`; carried cargo parents to `ForkSocket`; old pickup thresholds/BED_TOP/handling stay authoritative. Existing attachments and work-lights remain; T9 never enters gameplay. The supplied machines are shorter than the old procedural rigs (e.g. mast 2.17 vs 3.4 m) so the follow camera reads correctly but the machine appears smaller; at full lift the supplied carriage rises above its short mast exactly as its demo clip does.
- **Optimisation/loading:** 23 GLBs (~12 MB) are excluded from install-time precache and fetched lazily through the versioned CacheFirst store `loadout-fleet-glb-v2.1.0` (first play caches for offline). Shared materials/geometry where safe; wheel/spin and pivot updates avoid per-frame allocations. No changes to saves, progression, collision rules or physics.

## Verification

- Unit tests: `tests/fleet-assets.test.ts` (10: real manifest/files/hash, explicit mapping, F25/FB18/PV35 real GLB parse, paint/vertex-colour/wireframe, disposal, 404/corrupt), `tests/fleet-gameplay.test.ts` (13: all 5 careers, 4 machines, 6 flatbeds, transform maths, cutaway/door/slat/tail-lift/wheels, fallback, stale load, T9 refusal), `tests/showroom.test.ts` (58 incl. 15 GLB-layer tests across 23 real parses). All green inside the **346-test** v2.2 suite.
- Browser E2E: `tests/e2e/fleet-gameplay.spec.ts` **6/6** (Chromium + WebKit) — all ten Forklift shifts cover every active machine/flatbed and never T9; career Job001 PV35 GLB; missing/corrupt fallbacks. Updated `tests/e2e/v2-showroom.spec.ts` **4/4** (Chromium + WebKit) — F25 GLB, T9/T14, compare and 404/corrupt fallback.
- Live evidence in this repo: clean-view showroom screenshots for all 23 GLBs under `docs/previews/fleet-v1.1/showroom/`; gameplay after screenshots in `.qa/fleet-after-*.png`; Fleet asset/perf JSON under `.qa/fleet-*`.
- Real browser run: all 5 career + all 4 active machines + all 6 flatbeds reached `status:'glb'`, zero page errors; procedural count hidden once; fallback status on 404/corrupt verified.

## Performance — honest status

Deterministic renderer counters from the captured runs:

| Scene | Before (procedural) | After (GLB) | Change |
|---|---:|---:|---|
| Showroom single F25 | 193 calls · 3,950 tris · 110 geometries | 62 calls · 10,138 tris · 139 geometries | **calls −68%**, tris +157% |
| Showroom compare F25+T14 | 709 calls · 13,450 tris | 134 calls · 21,026 tris | **calls −81%** |
| Forklift Shift 01 (F25+DS35) | 351 calls · 53,494 tris · 225 geometries | 170 calls · 65,794 tris · 279 geometries | **calls −52%**, tris +23% |
| Career Job 001 (PV35) | 31 calls · 173,904 tris · 44 geometries | 52 calls · 158,596 tris · 78 geometries | calls +21, tris −9% |

**Do not quote the captured after-FPS numbers as a comparison:** the after capture ran while two other heavy Playwright runs were active (load 20–24), while the before run was idle, so the wall-clock after figures (4.8–13.9 fps) are load-contaminated and not like-for-like. Baseline captured on 21:56: showroom single 57.8 / compare 35.7 / Forklift 20.5 / Career 8.2 fps. **An idle rerun was still pending when the audio upgrade was supplied.** The deterministic draw-call reductions above are valid; sustained 60 FPS is **not claimed**.

## Known artwork/quality gaps

- No replacement livery/material atlases (paint material can be tinted; livery accent roles remain procedural-only); supplied GLBs use solid PBR + vertex colours and up to 8 materials.
- No new hero model art beyond Fleet v1.1; 41 planned artwork slots (backgrounds, portraits, badges, etc.) remain for the next external delivery. All 23 supplied models now have production manifest entries.
- AF44/SF44 length overhang and minor flatbed wheel-ground offsets; career fit wheels below GROUND_Y as above; T9/TC have no stabiliser nodes; the showroom reports these honestly.
- Physical iPhone Safari/FPS/thermal/battery unverified; all measurements are headless Chromium on this Mac. 
- The original v2.0 QA gap (“no vehicle GLB replacement”) is now closed in code/tests; prior archived v2.0 sections below stay as historical record.

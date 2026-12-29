# LOAD OUT v2.3 — Fleet fit addendum (career bay fit + SF44 alignment)

**Scope:** cosmetic fit of the supplied DeepSeek Fleet v1.1 GLBs inside the
existing career bays and Forklift Frenzy flatbeds. **No playable dimension,
cargo grid, collision rule, door/lift behaviour, camera framing, save or
progression was changed.** This file supplements
[FLEET-V1.1-INTEGRATION.md](FLEET-V1.1-INTEGRATION.md), whose "known gaps"
(wheels below `GROUND_Y`, stretched per-axis fit, AF44/SF44 overhang, SF44 step
outside the grid, flatbed wheel offsets) are addressed here.

Implementation: `src/render/fleet-fit.ts` (pure fit plans, geometry warp,
measurement and report builders), called from
`src/render/vehicle-model.ts` (`activateFleetModel`) and
`src/forklift/forklift-rigs.ts` (`activateFleet` / `deckSurfaceY`).

---

## 1. Career enclosed trucks — "suspension fit"

### What changed

The v1.1 fit was a single non-uniform scale `(W/deckWidth, H/interiorHeight,
D/deckLength)` about the deck centre. It put the deck floor at bay floor 0 and
the roof underside at bay ceiling `H`, but the whole truck below the deck was
stretched by the same 1.87–2.40× Y factor, so the wheels (which sit 0.89–1.24 m
below the deck in the source art) landed **0.57–1.87 m below `GROUND_Y`
(−1.1)** and the chassis cut through the road line.

The new fit keeps X/Z and everything above the deck exactly as before, and
re-maps **only the below-deck band**:

- Above the deck: `worldY = H/interior × (sourceY − deckY)` — deck floor at
  `0`, roof underside at `H`, walls still fill the bay height.
- Below the deck: source ground (y = 0) lands on `GROUND_Y = −1.1` and the deck
  stays at `0`, i.e. the 0.89–1.24 m source ground-clearance band is compressed
  into the 1.1 m gap between road and bay floor. In source space that is a
  linear compression by `k = 1.1 / (sy × deckY)` (0.469–0.660).
- Node origins in the below-deck band are re-seated through the same map, so
  wheel hubs, steering pivots and the tail-lift hinge stay on the warped
  surface (`Steer_*`, `LiftHinge`, `Kingpin`, trailer `Bogie*`).
- Wheels are never warped. Each hangs on an `Axle_*` node above its `Steer_*`
  node that cancels the uneven scale (`mountWheels`), so it is round at every
  angle, radius `r × 1.1/deckY` (updated 28 Dec 2026).

Exact recorded transform per truck (`rotationY = π`; `position` is `glb.root`):

| code | vehicle | sx | sy | sz | position (x,y,z) | below-deck k |
|---|---|---:|---:|---:|---|---:|
| PV35 | transit | 2.1763 | 2.3966 | 1.4205 | (2, −2.133, −0.243) | 0.5161 |
| LU35 | luton | 2.0222 | 1.8709 | 1.9886 | (2, −1.665, −0.340) | 0.6607 |
| BX75 | rigid7_5 | 1.7406 | 1.9936 | 2.0737 | (2, −2.219, −0.355) | 0.4960 |
| BX18 | rigid18 | 2.1758 | 1.9936 | 1.7378 | (2.5, −2.352, −0.297) | 0.4660 |
| AB44 | artic44 | 2.1758 | 2.3923 | 1.2126 | (2.5, −2.966, −1.665) | 0.3725 |

(`position.y` is still `−sy×deckY`; it is the *old* source-ground height. The
warp maps source ground to −1.1, so the wheel bottom is now `GROUND_Y`.)

### Measured before → after

| code | wheel bottom before | wheel bottom after | delta before | delta after |
|---|---:|---:|---:|---:|
| PV35 | −2.133 | −1.100 | −1.033 | 0.000 |
| LU35 | −1.665 | −1.100 | −0.565 | 0.000 |
| BX75 | −2.219 | −1.100 | −1.119 | 0.000 |
| BX18 | −2.352 | −1.100 | −1.252 | 0.000 |
| AB44 | −2.966 | −1.100 | −1.867 | 0.000 |

Unchanged and re-measured after the fit:

| code | deck probe Y | roof underside | deck gap to `GROUND_Y` before → after | full AABB |
|---|---:|---:|---|---|
| PV35 | 0.000 | 4.000 | 2.133 → 1.100 | x[−0.884,4.884] y[−1.1,4.743] z[−3.532,5.327] |
| LU35 | 0.000 | 4.000 | 1.665 → 1.100 | x[−0.679,4.679] y[−1.1,4.195] z[−4.945,10.129] |
| BX75 | 0.000 | 5.000 | 2.219 → 1.100 | x[−0.591,4.591] y[−1.1,5.207] z[−5.156,12.263] |
| BX18 | 0.000 | 5.000 | 2.352 → 1.100 | x[−0.739,5.739] y[−1.1,5.207] z[−4.321,13.734] |
| AB44 | 0.000 | 6.000 | 2.966 → 1.100 | x[−0.739,5.739] y[−1.1,6.328] z[−4.473,15.279] |

- **Cargo support:** deck fills the full bay `[0,W]×[0,D]` at Y=0; ray probes at
  the four bay corners, mid-edges and centre all return 0.000. Shipped career
  placements (55 / 100 / 273 / 420 / 1787 pieces across the 100 shifts) touch
  every bay edge and top cell (max top = 4/4/5/5/6 = H) and all are inside the bay.
- **Wheels:** every wheel bottom is on `GROUND_Y` (max |delta| = 0.000 m;
  tolerance 0.02 m). Lowest non-wheel geometry is ~0.32–0.34 m above the road
  (was up to ~0.38 m below it on PV35/BX75/BX18).
- **Walls:** wall outer faces stay within 0.16–0.25 m of the bay wall plane
  (the wall's own thickness; tolerance 0.30 m).
- **Doors:** closed leaves sit entirely behind the cargo bay (`closedMinZ`
  5.121 / 7.170 / 9.117 / 11.149 / 15.104 vs D = 5/7/9/11/15; overhang
  0.26–0.46 m), and the loading pose hides every leaf / BX75 roller slat.
  `Roof` stays hidden while loading and only returns for the closed send-off.

### Tradeoffs / limits (kept honest)

- The fit is intentionally non-uniform: width is still stretched by ~1.74–2.18
  and the taller rigid/artic body by ~1.2–2.4 in Y; that is what filling the
  fixed bay requires. The new part is that the below-deck band is compressed
  instead of hanging below the road.
- Tyres are circular through a whole turn, steered or not, also when a job
  scales the whole lorry unevenly. A moving lorry uses `setDriving(true)` (or
  `setWheelTravel(metres)` on a flatbed): its wheels turn by the road covered.
  `tests/fleet-wheels.test.ts` measures every wheel every 15 degrees.
- The cab still extends in front of the bay (`front` 3.53–5.16 m) — unchanged
  from v1.1, framed out by the hero view and expected by the full view.
  Tail lifts still extend behind the doors (rear overhang 0.33–3.26 m).
- Low-speed floor-pick/camera framing uses the same `[W,H,D]` bounding volume
  as before, so nothing about picking or camera fit moved.

---

## 2. Flatbeds — grid fit + three overhang fixes + SF44 two-level deck

### What changed

`fitFlatbedGlb` replaces the pure 3-arg translation:

- **X:** physical deck top width (`zone width + 0.095` in source) is scaled to
  the grid width `W = grid[0] × 0.5`.
- **Y:** `sy = BED_TOP / deckTopSourceY`, so the deck top stays at `BED_TOP`
  (1.07) **and** source ground (source wheel bottom 0) lands on y = 0. This
  removes the old ±0.04–0.18 m floating/sunk wheels.
- **Z:** the physical deck top length (`zone length + 0.18`) is scaled to
  `L = grid[2] × 0.5`, so the deck covers the cargo grid from edge to edge.
- **Cab containment:** the existing forklift blocking envelope is unchanged:
  x ∈ ±(W/2 + 0.58), z ∈ [−L/2 − 0.55, L/2 + 3.15]. Where the scaled cab would
  poke past the front allowance (`L/2 + 3.15`), only geometry **in front of the
  loading surface** is compressed along Z (a continuous piecewise-linear map
  starting at the deck/cab boundary); the deck itself is never touched:
  - DS35: cab z-compression ×0.937 (front tip 5.862 → 5.650)
  - FB75: ×0.914 (front tip 6.697 → 6.400)
  - SF44: ×0.930 (front tip 8.360 → 8.150)
  - FB18 / FB26 / AF44: already inside the envelope, no cab compression.
- **Tyres:** hang on the same `Axle_*` nodes as the career lorries, so they are
  circular at every angle.
- **SF44 two-level deck:** the low `Deck1` is scaled to cover the rear 80% of
  the cargo grid (`z ∈ [−5, +3]`) and the raised `Deck0` the front 20%
  (`z ∈ [+3, +5.383]`, deck run-out slightly past the grid front). The step
  lands **exactly on the cargo-cell boundary at local z = +3.0 m** (grid row 16
  of 20): rows 0–15 are on the low deck at 1.07, rows 16–19 on the raised deck
  at 1.476. `deckSurfaceY` switches at z = 3.0, so every cell-aligned cargo
  footprint is unambiguously on one surface; a manual footprint that straddles
  the step uses the documented centre fallback. `upperDeck` is now read from
  the fitted geometry (y 1.476, startZ 3.0, endZ 5.383), not a hard-coded gap.

### Measured flatbed fit

| code | sx | sy | sz | root position (x,y,z) | deck top probe | wheel delta | bounds z | front / rear overhang |
|---|---:|---:|---:|---|---:|---:|---|---|
| DS35 | 1.2060 | 1.2022 | 1.3514 | (0, 0, 2.609) | 1.070 | 0.000 | [−2.672, 5.650] | 3.150 / 0.172 |
| FB75 | 1.2537 | 0.9614 | 1.4381 | (0, 0, 3.366) | 1.070 | 0.000 | [−3.433, 6.400] | 3.150 / 0.183 |
| FB18 | 1.2537 | 0.9068 | 1.1521 | (0, 0, 3.843) | 1.070 | 0.000 | [−3.896, 6.511] | 2.761 / 0.146 |
| FB26 | 1.4626 | 0.9068 | 1.0316 | (0, 0, 4.334) | 1.070 | 0.000 | [−4.381, 6.722] | 2.472 / 0.131 |
| AF44 | 1.4626 | 0.8629 | 0.7968 | (0, 0, 6.022) | 1.070 | 0.000 | [−5.101, 7.867] | 2.867 / 0.101 |
| SF44 | 1.4626 | 1.1902 | 0.8273 | (0, 0, 6.444) | 1.070 low / 1.476 raised | 0.000 | [−5.105, 8.150] | 3.150 / 0.105 |

All six: total x half-width 1.598 / 1.866 / 1.866 / 2.177 / 2.177 / 2.177
(inside the ±(W/2+0.58) = 1.83–2.33 side envelope). Every visual AABB is inside
the existing blocking envelope with ≤0.02 m tolerance, and `bounds.min.y = 0`
(no geometry below the ground plane).

### Before → after: overhang, support and wheel contact

| code | old z range | new z range | old front / rear overhang vs grid | new front / rear |
|---|---|---|---|---|
| DS35 | [−1.977, 4.247] | [−2.672, 5.650] | 1.747 / −0.523 (deck only 3.52 m) | 3.150 / 0.172 |
| FB75 | [−2.387, 4.657] | [−3.433, 6.400] | 1.407 / −0.863 (deck only 4.34 m) | 3.150 / 0.183 |
| FB18 | [−3.382, 5.652] | [−3.896, 6.511] | 1.902 / 0.368 | 2.761 / 0.146 |
| FB26 | [−4.247, 6.517] | [−4.381, 6.722] | 2.267 / 0.003 | 2.472 / 0.131 |
| AF44 | [−6.402, 9.874] | [−5.101, 7.867] | **4.874 / 1.402** | 2.867 / 0.101 |
| SF44 | [−4.962, 11.314] | [−5.105, 8.150] | **6.314 / −0.038** | 3.150 / 0.105 |

| code | old wheel contact | new | old deck support x / z | new deck support x / z |
|---|---|---|---|---|
| DS35 | +0.180 (floating) | 0.000 | ±0.989 / ±1.76 | ±1.25 / [−2.5, 2.5] |
| FB75 | −0.043 (sunk) | 0.000 | ±1.149 / ±2.17 | ±1.50 / [−3.25, 3.25] |
| FB18 | −0.110 (sunk) | 0.000 | ±1.149 / ±3.165 | ±1.50 / [−3.75, 3.75] |
| FB26 | −0.110 (sunk) | 0.000 | ±1.149 / ±4.03 | ±1.75 / [−4.25, 4.25] |
| AF44 | −0.170 (sunk) | 0.000 | ±1.149 / ±6.185 | ±1.75 / [−5, 5] |
| SF44 | +0.171 (floating) | 0.000 | ±1.149; low ±4.745; upper [4.925, 7.625] | ±1.75; low [−5, 3.0]; upper [3.0, 5.383] |

- **SF44 before:** the raised deck sat at z 4.925–7.625, i.e. 2.625 m beyond the
  front edge of the 10 m grid (the raised deck was unusable for grid cargo) and
  the tractor reached z = 11.314 (6.314 m beyond the front grid edge, 3.16 m
  outside the 8.15 blocking line). **After:** low deck 7.0 m (rear), raised deck
  at the front cell rows with a 0.406 m step; the whole trailer + tractor fits
  z ∈ [−5.105, 8.150].
- **SF44 FF010 real placement:** 10 auto-placed pieces, 10 supported — 9 on the
  low main deck, the front-row deck-legs bundle (z 4.0–4.5) on the raised
  deck at 1.476. No shipped placement straddles the step. Probe at z=2.75
  reads 1.070; at z=3.25 reads 1.476; the step riser lip itself reads 1.491 at
  z=3.0 (1.3 cm above the raised deck; noted in the report).
- **AF44:** now entirely inside the blocking envelope (was 4.87 m past the
  front grid edge and 1.40 m past the rear allowance).
- **Cargo at edges:** `flight_small` placed at all four grid corner cells (plus
  both sides of the SF44 step) is accepted by `CargoState` and its footprint
  centre probes the expected surface (1.07, or 1.476 on the SF44 front rows).
- **Async GLB activation edge (fixed):** `loadFleetModel()` is fire-and-forget, so
  a front-row SF44 piece released while the stepframe GLB is still in flight is
  first seated with `deckSurfaceY() = BED_TOP`. When the GLB fit activates,
  `ForkliftFrenzy.reseatTruckCargo(rig)` re-seats every already-loaded piece on
  the fitted deck surface for its footprint (`deckSurfaceY(localZ, depth) +
  stack offset`); the front-row deck-legs bundle moves up by exactly the 0.406 m
  step. Flat-deck trucks compute the same Y as before, so the pass is a no-op
  there. Covered by the third `fleet-fit` E2E test (route-gated stepframe GLB;
  fails with a 0.406 m Y gap without the worker, passes with it).
- **Collision unchanged:** `stepForklift` still blocks exactly at
  x = truck.x ± (gridW/2 + 0.58) and z ∈ [−gridL/2 − 0.55, gridL/2 + 3.15]
  (proved from both sides of the rectangle in the browser E2E); `rig.width`,
  `rig.length`, `rig.height`, `CargoState` grids and all level data are untouched.

### Tradeoffs / limits

- The flatbed art is stretched in X to cover the wider cargo grids (sx
  1.21–1.46); this matches the procedural flatbed width and is what puts the
  edge cells on solid deck. Cab noses on DS35/FB75/SF44 are compressed in Z
  by 6–9% to respect the existing +3.15 m blocking allowance rather than
  changing collision.
- The SF44 raised deck runs 0.383 m past the cargo grid front (under the cab
  gap); the step riser is 1.3 cm above the raised deck.
- Flatbed procedural fallback is unchanged; `getFitReport()` returns null
  until a GLB has activated.

---

## 3. Machine-readable fit report API

`src/render/fleet-fit.ts` exports the pure builders; the rigs expose live rows:

| accessor | returns |
|---|---|
| `window.__loadout.scene.getFleetFitReport()` | `{ scope: 'career', rows: FleetFitReport[] }` — 0 rows before a rig exists, 1 measured row once the active career GLB has activated |
| `window.__loadout.forklift.getFleetFitReport()` | `{ scope: 'forklift', levelId, rows: FleetFitReport[] }` — one row per truck in the active shift |
| `getDebugState().fleet.fit` (app) / `scene.getFleetDebugState().fit` | same career row inside the existing debug state |
| `forklift.getDebugState().fleet.fit` and `.fleet.flatbeds[i].fit` | same flatbed rows |
| `import { getFleetFitPlan } from './src/render/fleet-fit'` | 11 static plan rows (5 career + 6 flatbeds, `measured:false`) for diagnostics without building rigs |
| `vehicleRig.getFitReport()` / `flatbedRig.getFitReport()` | defensive copy of the row, or null while procedural |

Row shape (`FleetFitReport`, JSON-safe):

```
{ kind: 'career'|'flatbed', id, code, label, measured, ok,
  grid: [W,H,D], bay: {min,max}, bounds: {min,max}|null, envelope: {min,max},
  transform: {scale:[x,y,z], position:[x,y,z], rotationY}|null,
  deckY, deckActualY, groundY, upperDeck: {y,startZ,endZ}|null,
  wheelContactDelta, wheelContact: [{tag,bottomY,delta}],
  doorClearance: {closedMinZ,closedMaxZ,beyondGridZ,openHidden}|null,
  cargoSupport: {x:[min,max], z:[min,max], edgeSupported, shortfall:[rear,front,left,right]},
  cargoPlacement: {levels,pieces,supportedPieces,x,y,z}|null,
  overhang: {front,rear,side,belowGround},
  checks: [{name,ok,tolerance,actual}], notes: [string] }
```

Coordinate convention: career rows use bay coordinates (`x∈[0,W]`, `z∈[0,D]`,
`y=0` bay floor); flatbed rows use truck-local metres (`x∈±W/2`,
`z∈±L/2`, `y=0` ground, deck at 1.07). `ok` is true only when every `checks[]`
entry passes; the measured reports for all 11 vehicles are in
[`docs/previews/fleet-v2.3/fit-report.json`](previews/fleet-v2.3/fit-report.json).

---

## 4. Verification (as run in the v2.3 polish window)

- `tests/fleet-fit.test.ts` — **13 tests, pass**: constants/plan (11 rows), career
  transforms, grounding, deck/roof/walls/doors/cargo probes, cargo edge and
  step alignment, flatbed fit/containment/support, SF44 two-level + FF010
  placement, truck-local measurement when the rig is placed in the yard,
  pose-independent open-door cutaway, fallback/dispose, defensive copies.
- `tests/fleet-gameplay.test.ts` — **13 tests, pass**: updated flatbed
  expectations (fit transform recorded, deck on grid, wheels grounded,
  silhouette in envelope, SF44 step and FF010 placement); the existing mapping,
  fallback, doors, slats, tail lift and wheel-spin coverage is unchanged.
- Full unit suite at that checkpoint: **`npx vitest run` → 23 files, 520 tests passed** (final combined v2.3 suite: 533);
  `npx tsc --noEmit` clean; `npx vite build` succeeds.
- `tests/e2e/fleet-fit.spec.ts` — **Chromium: 3/3 passed (35.4 s)** against the
  freshly built `dist` (served statically on a private port for this check,
  because the shared 4173 preview had been stopped and the remaining 4190
  preview served a stale bundle). It covers all five career levels, all ten
  forklift shifts (six flatbeds), every live report with `ok:true`, the debug
  state copies, `stepForklift` boundary probes on both sides of the old
  blocking rectangle, and the SF44 delayed-GLB re-seat (route-gated stepframe
  GLB; red→green confirmed: without the re-seat hook the new test fails by the
  0.406 m step, with it passes). WebKit was not re-run in this window — left
  for the quiet-window `npm run test:e2e` suite along with the untouched
  existing `fleet-gameplay.spec.ts`.
- Browser capture run (`docs/previews/fleet-v2.3/`): all 11 measured rows
  reported `ok:true` in a real Chromium session; **0 page errors**; all 10
  shifts and five career levels rendered from GLB. `fit-report.json` in that
  folder holds the 11 unit-measured rows + static plan + the browser-collected
  rows, and `ff010` records the 10 placed FF010 pieces (0 failed).
- Screenshot evidence under `docs/previews/fleet-v2.3/` (1280×800 headless
  Chromium from the built preview, 35 PNGs + `fit-report.json`):
  - 5 × `career-*-open.png`, 5 × `career-*-full.png`, 5 × `career-*-wheels.png`,
    5 × `career-*-side.png` (low side-on wheel views); loaded
    `career-job001-pv35-loaded.png` and `career-L041-bx18-loaded.png`.
  - 10 × `forklift-FF001..FF010-*-open.png` (covers DS35, FB75, FB18, FB26,
    AF44, SF44); `forklift-FF001-dropside35-loaded.png` (real pickup/release);
    `forklift-FF010-stepframe-loaded.png` (10/10 cargo, step in use).
- No commits were made. Files changed for this work:
  `src/render/fleet-fit.ts` (new), `src/render/vehicle-model.ts`,
  `src/forklift/forklift-rigs.ts`, geometry/debug lines of
  `src/forklift/forklift-frenzy.ts` (`getFleetFitReport()` + `fit` fields only),
  `src/render/scene-controller.ts` (`getFleetFitReport()` + `fit` field only),
  `tests/fleet-fit.test.ts` (new), `tests/fleet-gameplay.test.ts`,
  `tests/e2e/fleet-fit.spec.ts` (new),
  `docs/FLEET-FIT-V2.3-ADDENDUM.md` (new), `docs/previews/fleet-v2.3/` (new).

### How to re-run

```
npx vitest run tests/fleet-fit.test.ts tests/fleet-gameplay.test.ts
npx vite build && npm run preview            # preview on 127.0.0.1:4173
PLAYWRIGHT_PREBUILT=1 npx playwright test tests/e2e/fleet-fit.spec.ts
```

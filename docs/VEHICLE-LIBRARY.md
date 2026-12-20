# LOAD OUT — Vehicle Library & Vehicle Asset Studio

**Status:** v2.1.0 · showroom implementation, supplied Fleet v1.1 GLB integration and measured library reference · 2026-12-20
**Scope:** `src/showroom/**`, `src/render/fleet-glb.ts` (shared loader, owned by the lead), `tests/showroom.test.ts`, `tests/e2e/v2-showroom.spec.ts`, this document.
**Owner:** showroom-engineer (task-6). Manifest, README, CHANGELOG, shared loader, gameplay files and the build are lead-owned.

---

## 1. What this is (and what it is not)

The Vehicle Asset Studio is a self-contained overlay opened from Home. It shows every vehicle in
the LOAD OUT fleet on one lit turntable and lets you orbit, pose, recolour, compare, inspect and
export it. v2.1 adds the **supplied DeepSeek Fleet v1.1 GLB** models.

- **23 of the 25 catalog slots map to a supplied Fleet v1.1 GLB** (`SHOWROOM_FLEET_MODEL`,
  `src/render/fleet-glb.ts`). The GLB is fetched lazily through the shared `loadFleetGlb()` when a
  slot is selected or compared; the original procedural rig is shown while it loads and stays as
  the fallback for missing/corrupt files.
- **`curtain18` and `crane18` have no supplied GLB** and stay procedural-only. They are not
  substitutes for `curtainsider44` (CS44) or `crane26` (LC26).
- **Every slot still has an original procedural Three.js fallback** built in-engine by
  `src/showroom/showroom-models.ts` (reusing the existing forklift/flatbed rigs). It is what you
  see during the load, on a fallback, or for the two procedural-only slots.
- **Truthful provenance.** `getDebugState().fleet` (+ `compareFleet`) says which layer is active;
  the inspector, caption chip, compare table and `stats` block all follow it. Nothing claims a GLB
  is active while the procedural rig is shown, and nothing claims "procedural only" while a
  supplied GLB is on screen.
- Not a load chart, engineering tool, gameplay editor or collision editor. Payload / lift figures
  are showroom class envelopes. Posed motion is illustrative, driven by the supplied GLB clips.
- Not a texture-atlas showcase: the supplied GLBs use flat PBR colour materials plus vertex
  colours; textures = 0.

## 2. Supplied Fleet v1.1 GLB integration

### 2.1 Mapping (single source of truth: `src/render/fleet-glb.ts`)

The catalog entry's `fleet` field mirrors `SHOWROOM_FLEET_MODEL[vehicle.id]` (a unit test asserts
equality for all 25 slots). 23 codes in, 23 unique catalog entries out.

| Slot | Fleet code | Asset ID | GLB file |
|---|---|---|---|
| `compact-electric` | E18 | `model.forklift.compact-electric` | `public/assets/models/forklifts/compact-electric.glb` |
| `counterbalance` | F25 | `model.forklift.counterbalance` | `public/assets/models/forklifts/counterbalance.glb` |
| `diesel-35` | D35 | `model.forklift.diesel-35` | `public/assets/models/forklift/diesel-35.glb` |
| `heavy-duty` | H30 | `model.forklift.heavy-duty` | `public/assets/models/forklifts/heavy-duty.glb` |
| `heavy-5t` | H50 | `model.forklift.heavy-5t` | `public/assets/models/forklift/heavy-5t.glb` |
| `rough-terrain` | RT | `model.forklift.rough-terrain` | `public/assets/models/forklifts/rough-terrain.glb` |
| `tele-compact` | TC | `model.telehandler.compact` | `public/assets/models/telehandlers/compact.glb` |
| `tele-9m` | T9 | `model.forklift.telehandler` | `public/assets/models/forklifts/telehandler.glb` |
| `tele-14m` | T14 | `model.telehandler.14m` | `public/assets/models/telehandlers/tele-14m.glb` |
| `dropside35` | DS35 | `model.flatbed.dropside35` | `public/assets/models/flatbeds/dropside35.glb` |
| `flatbed75` | FB75 | `model.flatbed.flatbed75` | `public/assets/models/flatbeds/flatbed75.glb` |
| `rigid18` | FB18 | `model.flatbed.rigid18` | `public/assets/models/flatbeds/rigid18.glb` |
| `rigid26` | FB26 | `model.flatbed.rigid26` | `public/assets/models/flatbeds/rigid26.glb` |
| `artic44` | AF44 | `model.flatbed.artic44` | `public/assets/models/flatbeds/artic44.glb` |
| `stepframe` | SF44 | `model.flatbed.stepframe` | `public/assets/models/flatbeds/stepframe.glb` |
| `box75` | BX75 | `model.forklift.rigid7_5` | `public/assets/models/vehicles/rigid7_5.glb` |
| `box44` | AB44 | `model.vehicle.artic44` | `public/assets/models/vehicles/artic44.glb` |
| `box18` | BX18 | `model.vehicle.rigid18` | `public/assets/models/vehicles/rigid18.glb` |
| `box26` | BX26 | `model.vehicle.box26` | `public/assets/models/vehicles/box26.glb` |
| `curtainsider44` | CS44 | `model.vehicle.curtainsider44` | `public/assets/models/vehicles/curtainsider44.glb` |
| `crane26` | LC26 | `model.vehicle.crane26` | `public/assets/models/vehicles/crane26.glb` |
| `luton` | LU35 | `model.vehicle.luton` | `public/assets/models/vehicles/luton.glb` |
| `transit-panel` | PV35 | `model.vehicle.transit` | `public/assets/models/vehicles/transit.glb` |

`curtain18` (C08) and `crane18` (C09) have `fleet: null` and no mapping. `tele-9m` stays
showroom-only (never gameplay). New candidate slots are `showroom-variant`. The 10 gameplay ids
are unchanged from v2.0.

### 2.2 Lifecycle (`src/showroom/fleet-rig.ts`)

`FleetVehicleRig` wraps one procedural `ShowroomRigHandle` (`base`) and implements the same
handle contract, so orbit, framing, compare, clean view, screenshots and stats keep working
regardless of which layer is active. The showroom's `rigA` / `rigB` are these wrappers.

States per slot (`FleetDebugState.status`):

| status | visible layer | meaning |
|---|---|---|
| `loading` | procedural (`base.root.visible = true`) | lazy `loadFleetGlb(code)` is in flight |
| `glb` | supplied GLB (`base.root.visible = false`) | parsed + attached; procedural root contributes **zero draw calls** |
| `fallback` | procedural | mapped GLB missing / rejected / corrupt; `reason` records why |
| `procedural` | procedural | no supplied GLB is mapped (`curtain18`, `crane18`) |

- `requestFleet()` is called once when a slot is mounted (vehicle select / compare enable) and is
  a no-op for the unmapped slots. The loader is never called eagerly.
- **Tokens / stale safety:** every request takes a token. If the slot is disposed (vehicle
  switched, compare off, overlay closed, or a newer request supersedes it), a late-resolving
  `FleetGlb` is `dispose()`d immediately and never attached; no state event fires after dispose.
- **Fallback is total:** 404, network reject, a synchronously throwing loader, or a corrupt GLB
  body is caught, recorded in `fleet.reason`, and the procedural rig stays/returns visible and
  fully usable. `getDebugState().errors` stays empty for handled fallbacks (no uncaught errors).
  `requestFleet()` can be called again to retry a failed slot (tested: 404 → fallback → retry → glb).
- **Dispose:** both layers are released; the GLB's `FleetGlb.dispose()` clears its node maps,
  paint materials and GPU resources; our attachment clones, marker/proxy geometry, materials,
  textures and lights are disposed too. `dispose()` is idempotent and safe during a pending load.
- **Zero procedural draw calls while GLB is active:** the procedural root stays parented (so a
  fallback/retry can restore it) but `base.root.visible = false`, so Three.js skips the whole
  subtree. Measured in headless Chrome (F25): 29 visible model meshes, 0 of them under the
  procedural root; `renderer.info.render.calls` 62 (29 GLB meshes through shadow + main passes +
  stage) versus **193** draw calls for the procedural fallback (107 meshes).
- **Stats / framing:** after attach, `modelStatsA/B` becomes the GLB layer's measured stats
  (tris, vertices, meshes, materials, textures 0, lights, bounds, dimensions); `handleFleetChange`
  re-applies finish/overlays, re-frames the camera to the new bounds (keeping the current orbit
  angles), refreshes inspector/caption/finish/compare cards and the stabiliser availability. It
  does not rebuild the controls DOM, so an in-progress slider drag keeps focus.
- **Shadows / lighting:** all GLB meshes cast + receive; three-point studio rig is unchanged.
  Beacon materials (`Beacon9` / `Beacon1` / `Beacon2`) and the supplied `lights` material get
  emissive pulses plus point lights added at the supplied beacon nodes and two front work-light
  points. Lights in rig = 3 for single-beacon machines (beacon + 2 work), 4 for twin-beacon trucks.

### 2.3 Orientation and fit in the showroom

The showroom keeps the supplied source axes directly: **Y up, +Z is the vehicle front**
(forks / boom / cab). GLBs are placed at their natural metre scale with ground at y = 0 and the
wrapper root positioned by the studio's framing from the measured bounding box. This matches the
procedural showroom convention (cab at +Z, forks toward +Z, "Rear" shows the rear doors).

The START-HERE guidance to rotate flatbeds/enclosed vehicles 180° and fit enclosed bodies to the
5×5×11 bay applies to the **career gameplay** bay; the showroom does not fit to a gameplay grid
and does not distort the vehicle. Bays/gameplay collision are untouched by this task.

### 2.4 Control calibration (taken from the supplied GLB clips, not guessed)

Constants are exported from `fleet-rig.ts` and asserted in tests.

| Family | Control | Supplied-node mapping |
|---|---|---|
| Forklift | mast lift 0..1 | `SlideRails.position.y += 1.18 × lift`; `Carriage.position.y += 1.18 × lift` (rest 0.29) |
| Forklift | mast tilt −6°..+12° | `MastTilt.rotation.x = −tilt` (same sign as the procedural rig) |
| Forklift | side shift −1..1 | `SideShift.position.x += 0.14 × shift` |
| Forklift | steer | rear `Steer_BackL/R` yaw = `steer × maxSteerRadians` (0.52 rad); front wheels stay straight |
| Tele | boom elevation 0..max | `BoomElevation.rotation.x = −elevation` |
| Tele | boom extension 0..1 | every `Extension_k` node `.z += slide × extend` — TC 1.951 (1 node, `Extension_0`), T9 2.326 (2 nodes), T14 2.686 (3 nodes) |
| Tele | attachment tilt −22°..+26° | `AttachmentTilt.rotation.x = elevation − tilt` → forks stay level when tilt = 0; positive tilt raises the tips |
| Tele | steering program | front / four-wheel / crab factors on `Steer_FL/FR/BL/BR`; same factors and max steer as the procedural rig |
| Tele T14 only | stabilisers | `Leg-1` z +0.83, `Leg1` z −0.83; pads counter-rotate; `Pad-1`/`Pad1` y −0.279; damped (instant under reduced motion) |
| Trucks | steer | `Steer_FrontL/R` yaw; `Steer_Drive*` / `Steer_Trailer*` are not steered by the front-axle program |
| LC26 crane | crane 0..1 | `Slew` y +0.83; `InnerBoom` z −0.19; `Knuckle` z +1.89; `Extension` offset (−0.41, −0.584) |
| LC26 outriggers | stabilisers | `Outrigger-1` x −0.71, `Outrigger1` x +0.71; `Foot-1`/`Foot1` y −0.59 |
| All | wheels | every `Wheel_*` spins around local X (`roll`, 4.2–4.8 rad/s in the spin test); steering is on the `Steer_*` parents |

`tele-handler` hydraulic/clip motion is cosmetic. Live metrics for the GLB layer come from the
supplied pivots: forklift `carriageHeightM` = `ForkSocket` height (0.175 m at rest, 2.65 m posed at
lift 1 + tilt 10°); tele `tipHeightM` / `tipReachM` from the fork-tip anchor (4.03 m reach at rest
for T14; 8.42 m / 6.66 m at 50° elevation, 0.8 extension); truck metrics are steer/roll only.

### 2.5 Colour, vertex colours, livery, wireframe

- Colour swatches call `FleetGlb.setPaint(hex)` — **only the supplied `paint` material** changes.
  The other supplied materials (`trim`, `rubber`, `lights`, `metallic`, glass, beacon) keep their
  white base colour and `vertexColors: true`, so all supplied trim/rubber/glass detail is
  preserved. Verified live: `/tmp`-style test asserts paint `#7b5ce6`, trim `#ffffff`,
  `vertexColors true`.
- The supplied GLBs have **no livery material**. Livery colour roles (accent / cab / stripe) apply
  to the procedural fallback only; the Finish panel shows an honest note while a GLB is active.
- Wireframe applies to supplied GLB materials and our cloned attachment materials; it never
  touches the shared `mat()` cache (the fallback/other rigs keep their materials).
- Attachments: **`pallet-forks` = the supplied GLB's own forks** (`Tines` on forklifts,
  `ForkFrame` on telehandlers). The other four (`bucket`, `extended-forks`, `lifting-jib`,
  `material-handling`) are the studio's original procedural carriage attachments, mounted on the
  supplied fork heel (`SideShift` for forklifts, `AttachmentTilt` for telehandlers) with the
  supplied fork mesh hidden. They follow lift/tilt/shift/boom/tilt through the node hierarchy.
  See §6 for the honest note shown in the inspector.

### 2.6 Debug / UI contract additions (v2.1)

- `getDebugState().fleet` and `getDebugState().compareFleet`:
  ```ts
  { model: 'F25' | 'T9' | ... | null,
    status: 'glb' | 'loading' | 'fallback' | 'procedural',
    assetId: 'model.forklift.counterbalance' | null,
    source: 'DeepSeek Fleet v1.1' | 'procedural',
    reason: string | null }
  ```
  `model` stays the mapped code even in `fallback`/`loading`; `reason` is a human-readable
  `GLB unavailable — showing the procedural fallback: ...` in fallback and `null` otherwise.
- `getDebugState().stats` / `compareStats` follow the **active** layer: `assetKind` is
  `'fleet-glb'` when a GLB is attached else `'procedural'`; `modelVersion` is
  `Fleet v1.1 · asset v1.1.0 · <code>` or `Showroom v2.1.0 · procedural`; `status`, `source`,
  `provenance` are dynamic. `triangles` etc. are the active layer's measured stats.
- `compareSummary` now has **14 rows** including `Active model` (`GLB · T9`,
  `Procedural fallback · F25 GLB unavailable`, `Loading … GLB · procedural fallback`,
  `Procedural only`).
- Root `[data-vs-root]` gets `data-fleet="glb|loading|fallback|procedural"`.
- New/updated DOM hooks: `[data-vs="fleet-pill"]` (inspector pill, now dynamic and classed
  `vs-pill-fleet` / `vs-pill-loading` / `vs-pill-fallback` / `vs-pill-procedural`),
  `[data-vs="caption-source"]`, `[data-vs="active-model"]`, `[data-vs="fleet-asset"]`.
  Existing hooks are unchanged. `[data-vs-control="stabiliser"]` is `disabled` (and
  `aria-disabled="true"`) when the active GLB has no outrigger nodes.
- Library cards for the 23 mapped slots show a small `GLB` tag next to the existing `SHOWROOM`
  tag; the library note now reads: “Supplied DeepSeek Fleet v1.1 GLBs load lazily; the original
  procedural rigs remain the fallback. No texture atlases.”

## 3. Library at a glance (25 entries)

**6 forklifts · 3 telehandlers · 16 commercial.** Badges F01–F06, T01–T03, C01–C16.
The table's numbers are **measured**. `Fallback` = procedural rig with default pallet forks;
`GLB` = supplied DeepSeek Fleet v1.1 model with default forks. Column cells are
`triangles / meshes / materials`, fallback also `textures / lights`. Dimensions are metres
(L × W × H) of the active model's bounding box.

| Slot | Code | Badge | Group | Status | Fallback tris / meshes / mats / tex / lights | GLB tris / meshes / mats | Fallback L × W × H | GLB L × W × H |
|---|---|---|---|---|---|---|---|---|
| `compact-electric` | E18 | F01 | forklift | gameplay | 1924 / 108 / 34 / 1 / 4 | 4636 / 29 / 6 | 3.85 × 1.13 × 3.23 | 3.53 × 1.32 × 2.43 |
| `counterbalance` | F25 | F02 | forklift | gameplay | 1912 / 107 / 33 / 1 / 4 | 4776 / 29 / 6 | 4.40 × 1.29 × 3.53 | 3.81 × 1.4 × 2.53 |
| `diesel-35` | D35 | F03 | forklift | showroom | 2332 / 127 / 42 / 1 / 4 | 4940 / 29 / 6 | 4.72 × 1.76 × 4.13 | 4 × 1.46 × 2.57 |
| `heavy-duty` | H30 | F04 | forklift | gameplay | 1948 / 110 / 34 / 1 / 4 | 4908 / 29 / 6 | 5.05 × 1.55 × 4.33 | 4 × 1.48 × 2.57 |
| `heavy-5t` | H50 | F05 | forklift | showroom | 2328 / 135 / 40 / 1 / 4 | 5124 / 29 / 6 | 5.70 × 2.03 × 4.73 | 4.34 × 1.84 × 2.67 |
| `rough-terrain` | RT | F06 | forklift | gameplay | 1912 / 107 / 33 / 1 / 4 | 5872 / 30 / 7 | 4.65 × 1.29 × 3.93 | 4.71 × 1.82 × 2.89 |
| `tele-compact` | TC | T01 | telehandler | showroom | 4920 / 263 / 62 / 1 / 4 | 5148 / 30 / 7 | 5.76 × 2.25 × 2.83 | 4.73 × 2.33 × 2.75 |
| `tele-9m` | T9 | T02 | telehandler | showroom | 5216 / 277 / 62 / 1 / 4 | 5192 / 31 / 7 | 8.25 × 2.57 × 3.01 | 5.51 × 2.33 × 2.75 |
| `tele-14m` | T14 | T03 | telehandler | showroom | 5216 / 277 / 62 / 1 / 4 | 5444 / 36 / 7 | 9.75 × 2.85 × 3.13 | 6.26 × 2.33 × 2.75 |
| `dropside35` | DS35 | C01 | commercial | gameplay | 1492 / 81 / 36 / 2 / 3 | 5228 / 25 / 8 | 7.79 × 3.11 × 2.98 | 6.22 × 2.65 × 2.83 |
| `flatbed75` | FB75 | C02 | commercial | gameplay | 1492 / 81 / 36 / 2 / 3 | 5688 / 22 / 8 | 9.20 × 3.68 × 2.98 | 7.04 × 2.98 × 3.27 |
| `rigid18` | FB18 | C03 | commercial | gameplay | 1492 / 81 / 36 / 2 / 3 | 5856 / 22 / 8 | 10.13 × 3.68 × 2.98 | 9.03 × 2.98 × 3.27 |
| `rigid26` | FB26 | C04 | commercial | gameplay | 1812 / 90 / 36 / 2 / 3 | 7220 / 28 / 8 | 11.07 × 4.18 × 2.98 | 10.76 × 2.98 × 3.27 |
| `artic44` | AF44 | C05 | commercial | gameplay | 2132 / 99 / 36 / 2 / 3 | 11540 / 52 / 8 | 12.50 × 4.30 × 2.98 | 16.28 × 2.98 × 3.89 |
| `stepframe` | SF44 | C06 | commercial | gameplay | 1884 / 96 / 37 / 2 / 3 | 11696 / 52 / 8 | 12.50 × 4.18 × 2.98 | 16.28 × 2.98 × 3.89 |
| `box75` | BX75 | C07 | commercial | showroom-variant | 2044 / 127 / 49 / 2 / 3 | 6564 / 47 / 8 | 9.20 × 3.68 × 3.63 | 8.4 × 2.98 × 3.73 |
| `curtain18` | — | C08 | commercial | showroom-variant | 2344 / 152 / 49 / 2 / 3 | — | 10.26 × 3.68 × 3.56 | — |
| `crane18` | — | C09 | commercial | showroom-variant | 2908 / 124 / 56 / 2 / 3 | — | 10.13 × 3.68 × 4.76 | — |
| `curtainsider44` | CS44 | C10 | commercial | showroom-variant | 2984 / 170 / 49 / 2 / 3 | 13932 / 171 / 8 | 12.76 × 4.30 × 3.57 | 16.29 × 2.98 × 3.89 |
| `crane26` | LC26 | C11 | commercial | showroom-variant | 3228 / 133 / 56 / 2 / 3 | 7928 / 42 / 8 | 11.07 × 4.18 × 4.76 | 10.76 × 2.98 × 3.73 |
| `box26` | BX26 | C12 | commercial | showroom-variant | 2364 / 136 / 49 / 2 / 3 | 7608 / 41 / 8 | 11.07 × 4.18 × 3.63 | 12.12 × 2.98 × 3.79 |
| `box18` | BX18 | C13 | commercial | showroom-variant | 2044 / 127 / 49 / 2 / 3 | 6316 / 35 / 8 | 10.13 × 3.68 × 3.63 | 10.39 × 2.98 × 3.79 |
| `box44` | AB44 | C14 | commercial | showroom-variant | 2684 / 145 / 49 / 2 / 3 | 11596 / 63 / 8 | 12.54 × 4.30 × 3.63 | 16.29 × 2.98 × 3.89 |
| `luton` | LU35 | C15 | commercial | showroom-variant | 2236 / 143 / 51 / 2 / 3 | 5452 / 35 / 8 | 8.46 × 3.11 × 4.03 | 7.58 × 2.65 × 3.13 |
| `transit-panel` | PV35 | C16 | commercial | showroom-variant | 2044 / 127 / 49 / 2 / 3 | 5636 / 38 / 8 | 7.79 × 3.11 × 3.63 | 6.24 × 2.65 × 2.87 |

Sums: procedural fallbacks total **62,892 triangles**; supplied GLBs total **158,300 triangles**
(measured, equal to `FLEET_MODELS[*].triangles` in every case). Both are larger than the v2.0
18-vehicle procedural-only set. GLB triangle counts are interestingly *larger* than the fallback
for most entries but with far fewer meshes (e.g. F25: 4,776 tris / 29 meshes vs 1,912 / 107), so
the GLB layer is cheaper to draw.

> The `curtain18` and `crane18` fallbacks are the original v2.0 procedural variants and have no
> supplied GLB. New candidate fallbacks (`curtainsider44`, `crane26`, `box26`, `box18`, `box44`,
> `luton`, `transit-panel`) reuse the existing flatbed builders with a box / curtain / crane body
> or a Luton stand-in.

## 4. Catalog groups and entries

### 4.1 Forklifts (6) — all mapped to GLBs

`compact-electric` (E18), `counterbalance` (F25), `diesel-35` (D35), `heavy-duty` (H30),
`heavy-5t` (H50), `rough-terrain` (RT). Gameplay status: compact-electric, counterbalance,
heavy-duty, rough-terrain. `diesel-35` and `heavy-5t` stay showroom-only classes (they now show
the supplied D35 / H50 GLB as well as their procedural fallback).

Supplied GLBs include the mast/carriage pivots, rear steering and dual beacons/lamps as
described in §2.4. Class labels/lift envelopes remain showroom class labels, not load charts.

### 4.2 Telehandlers (3) — all showroom-only, all mapped

`tele-compact` (TC, 6 m class), `tele-9m` (T9, 9 m class), `tele-14m` (T14, 14 m class).
All three have boom elevation, extension, attachment tilt, steering programs (front / four-wheel
/ crab), 5 interchangeable attachments, auto demo and class-envelope body styling.

**Honest stabiliser gap:** only the supplied **T14** GLB has `Leg-1` / `Pad-1` / `Leg1` / `Pad1`
outrigger nodes. The supplied **TC** and **T9** GLBs have none. When a TC/T9 GLB is active the
Stabilisers toggle is disabled with a title explaining this; it stays functional on the T14 GLB
and on all procedural fallbacks. `getDebugState().metrics.stabiliserAmount` stays 0 when the GLB
has no legs; `fleet`/`stats` truthfully show `glb`.

### 4.3 Commercial (16)

**Six gameplay flatbeds** (same ids/data as v2.0, now supplied GLBs + procedural fallback):
`dropside35` (DS35), `flatbed75` (FB75), `rigid18` (FB18), `rigid26` (FB26), `artic44` (AF44),
`stepframe` (SF44). GLB-only extras: SF44/AF44 `Kingpin`, bogie and trailer steer nodes exist;
the studio steers the front axle only (the supplied `Turn`/kingpin clip is not an interactive
control).

**Original showroom variants:** `box75` (C07) maps to the supplied BX75 GLB and keeps its
procedural box-body fallback. **Procedural-only entries (no GLB):** `curtain18` (C08) and
`crane18` (C09), both unchanged from v2.0 and not replaced by CS44 / LC26.

**Seven new supplied candidate slots (C10–C16), all `showroom-variant`, showroom-only:**

| Slot | Badge | GLB | Procedural fallback (honest stand-in) |
|---|---|---|---|
| `curtainsider44` | C10 | CS44 — 44 t curtainsider | curtainsider body on `buildFlatbed(FLATBEDS.artic44)` |
| `crane26` | C11 | LC26 — 26 t flatbed + knuckle crane + outriggers | showroom loader crane on `buildFlatbed(FLATBEDS.rigid26)` |
| `box26` | C12 | BX26 — 26 t box van | box body on `buildFlatbed(FLATBEDS.rigid26)` |
| `box18` | C13 | BX18 — 18 t box van | box body on `buildFlatbed(FLATBEDS.rigid18)` |
| `box44` | C14 | AB44 — 44 t articulated box van | box body on `buildFlatbed(FLATBEDS.artic44)` |
| `luton` | C15 | LU35 — 3.5 t Luton van | **Luton stand-in**: box body + over-cab pod + tail-lift platform on `buildFlatbed(FLATBEDS.dropside35)` (new `trim: 'luton'`) |
| `transit-panel` | C16 | PV35 — 3.5 t panel van | **box-body stand-in** on `buildFlatbed(FLATBEDS.dropside35)` (not a van body) |

`crane26` gets `features.crane = true` and `features.stabilisers = true`; the crane slider drives
LC26's `Slew` / `InnerBoom` / `Knuckle` / `Extension`, the stabiliser toggle drives its four
outrigger/foot nodes. `crane18` (procedural) remains the separate 18 t crane. All new entries have
no attachments; `transit-panel` and `luton` reuse the 3.5T dropside chassis. Their catalog
`dimensions` match the measured procedural fallback bounding boxes (including decal planes); GLB
envelopes differ and are shown in the inspector once the GLB attaches.

### 4.4 Statuses & provenance fields

- `status`: `gameplay` (10 ids: 4 forklifts + 6 flatbeds, unchanged), `showroom` (3 telehandlers),
  `showroom-variant` (box75, curtain18, crane18 + the 7 new candidates).
- `assetKind`: `'fleet-glb'` for the 23 mapped slots (supplied GLB + procedural fallback),
  `'procedural'` for curtain18 / crane18.
- `source`: `DeepSeek Fleet v1.1 GLB (<CODE>) via src/render/fleet-glb.ts; procedural fallback:
  <rig>` for mapped slots; the original procedural source for the two unmapped slots.
- `caveats`: every mapped entry carries `fleetNote(<CODE>)` (“Supplied model: DeepSeek Fleet v1.1
  GLB <CODE> … loaded lazily; the original procedural rig stays as the fallback … Paint colour
  tints only the supplied paint material; vertex colours are preserved.”) plus the class-envelope
  note; unmapped entries carry the explicit “no supplied DeepSeek Fleet v1.1 GLB is mapped to this
  slot” note. `curtain18`/`crane18` caveats still say they are separate procedural entries.
- `provenanceLine()` is catalog-level steady state; the live `stats.provenance` and inspector
  `Provenance` row are dynamic (§2.6).

## 5. Procedural fallback rigs (unchanged contracts)

Everything in v2.0's procedural contracts remains true for the fallback layer; this section is
the condensed reference.

- **Builders:** `buildForkliftHandle` (6), `buildTelehandlerHandle` (3) and `buildFlatbedHandle`
  (flatbed + `box` / `curtain` / `crane` / new `luton` trims) → `buildShowroomRig(vehicle)`.
  The rig owns every material clone, decal/plate canvas texture, light, proxy, marker and
  geometry; `dispose()` releases them. Shared `mat()` originals are never attached.
- **Materials:** cloned copies; body `#…` colours + livery roles (`body/accent/cab/stripe/light`)
  apply to cloned materials only; the shared gameplay-rig materials never change. Forklift /
  telehandler have one canvas decal (`vs-brand-<id>` 640×168); commercial adds a plate
  (`vs-plate-…` 256×64). Wireframe / collision proxy / markers are `userData.vsOverlay` and are
  excluded from measured stats even when visible.
- **Forklift:** mast lift → carriage + chains; tilt; side shift; rear-wheel steering; wheel spin;
  5 attachments. (fallback constants `liftTravel`, `tilt` via `mastPivot.rotation.x = −tiltRad`).
- **Telehandler:** boom elevation, extension, head tilt (positive = tips up), stabilisers,
  steering programs, 5 attachments, auto-fit framing to the live tip. `teleForkTip` /
  `teleTipDistance` remain the analytic class-envelope helpers (not used for GLB metrics).
- **Commercial:** steer front axle, spin all wheels, crane fold/deploy (`crane18` +
  `crane26` fallback), stabilisers on the crane fallback, box / curtain / crane / luton bodies.
- **Overlays:** wireframe, collision proxy (coarse boxes), attachment markers (canvas label
  sprites + rings). For the GLB layer these are rebuilt on the supplied nodes: prox boxes follow
  `MastTilt` / `SideShift` (forklift), `BoomElevation` / `AttachmentTilt` (tele) with a boom box
  that re-scales with extension, or the truck hull + supplied deck centre (`FLEET_MODELS.deck` /
  `deckSize`); markers sit at fork tip, mast top / boom pivot, hitch, CG and (LC26) crane base.
  Toggling either overlay never changes `stats` (tested against all 23 GLBs).
- **Attachments:** 5 ids — `pallet-forks` (default), `bucket`, `extended-forks`, `lifting-jib`,
  `material-handling`. In GLB mode the four non-default groups are cloned procedural attachments
  anchored to the fork heel; see §2.5. In the fallback they are the original carriage-mounted
  groups.

## 6. Controls, compare, clean view, screenshots

- **Desktop** (width ≥ 1024 px or short landscape): library rail · stage · inspector/controls
  column; **mobile**: stage + tabbed dock (Library / Controls / Finish / Info). All controls from
  v2.0 are unchanged: orbit (drag, wheel/pinch, arrow keys, +/−, pan mode), views (Front/Side/Rear/
  3-4/Reset, keys 1–4/0), steer slider + wheels steer/spin test, beacon, lights, mast lift / tilt /
  side shift, boom elevation / extension / attachment tilt, steer programs, stabiliser, crane,
  attachment chips, auto demo (3.2 s loop, rest → pose at 1.6 s → rest), colour swatches, liveries,
  overlays, clean view, PNG screenshot, compare mode (A/B select, swap, 14-row table), reduced
  motion (damped vs instant), full keyboard shortcuts and focus management.
- **Auto demo** still drives the shared `ControlState`; the fleet layer maps those values through
  §2.4. `spinTest` drives steering sweep + wheel roll on GLB nodes too.
- **Compare:** both slots load their own GLB independently with separate tokens; either/both may
  be procedural (loading/fallback/procedural-only). Stats, metrics and `compareSummary` follow the
  active layer per slot. `Active model` rows: e.g. `GLB · T9` vs `GLB · T14`.
- **Clean view** hides chrome but not the model; **screenshot** exports the stage canvas with the
  caption/footer (now includes active source wording where shown); overlays excluded by default.
- **Reduced motion:** `prefers-reduced-motion` switches orbit damping and stabiliser damping to
  instant. (In the CDP check `reducedMotion` was true after emulation on desktop; emulation is
  reset when navigating with mobile metrics — not an app-state issue.)
- **Accessibility:** root is `role="dialog" aria-modal="true" aria-label="Vehicle Asset Studio"`
  after the host's `activateOverlay`; background shell inert; `data-layout`, `data-tab`, stage
  `role=application` canvas, live region announcements, 44 px controls, no horizontal overflow at
  390×844 (measured `scrollWidth == innerWidth == 390`). Disabled stabiliser toggle has
  `aria-disabled="true"` + title explanation.

## 7. Integration contract

### 7.1 Public API (`src/showroom/vehicle-showroom.ts`)

`new VehicleShowroom(host, { audio, onExit })` → `root`, `update(dt)`, `destroy()`,
`getDebugState()`, plus public methods used by UI/e2e/debug: `selectVehicle(id)`, `setView(view)`,
`resetView()`, `setCompare(id|null)`, `setOverlay(name,on)`, `setColor(id)`, `setLivery(id)`,
`setAttachment(id)`, `setControls(partial)`, `setCleanMode(on)`, `takeScreenshot()`. Unchanged
from v2.0. New exports: `FleetVehicleRig`, `createFleetRig`, `FORKLIFT_CALIBRATION`,
`TELE_EXTENSION_CALIBRATION`, `T14_STABILISER_CALIBRATION`, `CRANE_CALIBRATION`, `FleetRigOptions`,
`FleetDebugState`, `FleetSourceStatus`.

`src/showroom/fleet-rig.ts` exports: `FleetVehicleRig` (implements `ShowroomRigHandle`),
`createFleetRig(vehicle, base, { load?, onChange? })`, calibration constants; `fleetState`,
`fleet`, `activeSource`, `mappedCode()`, `stabilisersAvailable()`, `requestFleet()`, `dispose()`.
Default `load` is `loadFleetGlb` from `src/render/fleet-glb.ts` (not modified).

### 7.2 Wiring from Home (lead-owned, unchanged here)

`src/ui/app.ts` dynamically imports `VehicleShowroom`, calls `activateOverlay(root,'Vehicle Asset
Studio','open-vehicle-showroom')`, drives `showroom.update(dt)` from its frame loop, and on
`onExit` destroys it. No changes were made to app.ts or any lead-owned file. The host needs the
same manifest entries as the 16 original slots plus the 7 candidate ids from the lead's manifest
work (already present in `public/assets/models/**` and `asset-manifest.generated.ts` at handoff
time). `SHOWROOM_FLEET_MODEL` comes from the shared loader.

### 7.3 Framing / camera behaviour

Unchanged from v2.0, now fed by the active layer's bounds/metrics: fit distance from measured
bounding sphere + FOV, stage-rect aspect; tele live tip auto-fit; compare rigs placed left/right
of the look target on the camera-right axis; orbit keeps azimuth/elevation on view presets and
`refreshFraming` after fleet state changes keeps the current orbit angles while fitting new
bounds. `MAX_PULLBACK` etc. remain.

### 7.4 `getDebugState()` additions

See §2.6. Full shape (v2.1) = v2.0 shape + `fleet: FleetDebugState`, `compareFleet:
FleetDebugState | null`; `compareSummary` 14 rows; `stats`/`compareStats` active-aware; new root
`data-fleet`. All existing fields/hook names remain. Example after F25 loads:
```json
"fleet": { "model":"F25","status":"glb","assetId":"model.forklift.counterbalance",
           "source":"DeepSeek Fleet v1.1","reason":null },
"stats": { "triangles":4776,"meshes":29,"materials":6,"textures":0,"lights":3,
           "assetKind":"fleet-glb","modelVersion":"Fleet v1.1 · asset v1.1.0 · F25", "...": "..." }
```
Fallback example: `fleet.status:"fallback"`, `stats.assetKind:"procedural"`, `stats.triangles`
1,912 (F25 fallback), `fleet.reason` begins `GLB unavailable — showing the procedural fallback:`.

### 7.5 Stable UI hooks (new/changed only)

| Selector | Meaning |
|---|---|
| `[data-vs-root]` `data-fleet` | active source status (`glb`,`loading`,`fallback`,`procedural`) |
| `[data-vs="fleet-pill"]` | inspector pill: `GLB · F25`, `LOADING GLB · F25`, `FALLBACK · F25`, `PROCEDURAL ONLY` |
| `[data-vs="caption-source"]` | caption chip, same wording, `data-fleet` set |
| `[data-vs="active-model"]` | inspector “Active model” value |
| `[data-vs="fleet-asset"]` | `CODE · asset.id` or `—` |
| `[data-vs="livery-glb-note"]` | Finish note shown while a GLB is active |
| `.vs-tag-glb`, `.vs-vehicle-tags` | library `GLB` tag / stacking wrapper |
| `[data-vs-control="stabiliser"]` | now can be `disabled` (active GLB without leg nodes) |

All existing selectors from v2.0 (vehicle cards, controls, outputs, overlays, compare, clean,
screenshot, captions) are unchanged.

## 8. Tests and evidence

### 8.1 Unit tests — `tests/showroom.test.ts` (58 tests, Vitest node, no WebGL)

Run: `node_modules/.bin/vitest run tests/showroom.test.ts` → **58 passed** (≈3.7 s).
`npx tsc --noEmit` → clean.

- **43 catalog/stats/orbit/procedural tests** (v2.0's 41 updated + 2 new): 25 entries 6/3/16,
  badges unique; 7 candidates’ builds/features/caveats; `SHOWROOM_FLEET_MODEL` mirror test (23
  keys, every code used once, equals `FLEET_MODELS` count, curtain18/crane18 unmapped);
  v2.1.0 provenance honesty per mapped/unmapped slot; compare rows 14 including `Active model`
  (`GLB · F25`, fallback, loading, procedural); all 25 fallback rigs build with finite bounds,
  floor contact, measured envelope == catalog dims; textures, material isolation, attachment
  exclusivity, lift/tilt/steer, tele class tips & steering modes, stabiliser, crane, overlays.
- **15 new fleet-layer tests** (live GLB parse via the real shared `loadFleetGlb`, `fetch` stubbed
  to serve `public/assets/models/**`; no mocked geometry):
  1. lazy loader: never called before `requestFleet`; unmapped `curtain18` stays `procedural`
     with a reason and zero loader calls; mapped slot starts `loading` before request.
  2. F25 attach: `loading → glb` events, state fields; base root parented but hidden; stats =
     4,776 tris / 29 meshes / 6 mats / 0 textures; bounds/dims; **visible mesh count 29 = drawCalls,
     0 from base**; `computeModelStats(rig.root)` matches; rest `carriageHeightM` 0.175.
  3. forklift controls: lift (SlideRails/Carriage), tilt, side shift, rear steer, wheel roll +
     spin sweep; back to rest.
  4. forklift attachments: supplied `Tines` visible only for `pallet-forks`; each of the four
     procedural groups mounts/alone visible; lift still moves attachment; stats unchanged.
  5. T9 tele: elevation 30°, extend 0.5 → Extension_0/1 `.z`, head level at +30°, tilt 10° →
     +20°; tip height/reach rise; front/four/crab steering; no Leg nodes → stabiliser unavailable
     & amount 0; bucket replaces ForkFrame, tip metrics finite.
  6. T14: 3 extension stages, leg/pad angles + pad drop at stabiliser=1, returns to 0; tip reach
     grows by ≈ 3 × slide; T14 is stabiliser-capable.
  7. trucks: FB18 front steer only (Drive0L not steered), all wheels spin; LC26 crane slew/
     inner/knuckle/extension and outrigger/foot offsets; return to rest.
  8. all 23 supplied slots: attach each real GLB → stats equal `FLEET_MODELS` triangles, meshes,
     materials, lights, 0 textures, ground ~0, base hidden, visible mesh count = stats.meshes,
     0 from base; pose frame safe.
  9. paint-only recolour + vertex colours preserved; livery does not touch trim; fallback still
     gets colours.
  10. wireframe / collision proxy / markers on GLB: proxies > 2, markers > 2, stats unchanged
      (tris/verts/meshes/drawCalls), toggles off; markers include hidden overlay objects.
  11. beacon/lights emissive thresholds on supplied materials.
  12. 404 → `fallback` reason, procedural stats & full controls usages; retry → `loading → glb`,
      procedural hidden again.
  13. corrupt payload → fallback; sync-throwing loader → fallback; async reject → fallback; no
      throws; procedural usable.
  14. stale loads: dispose while loading (late GLB disposed once, never attached, no emit after
      dispose); two requests (first stale disposed, second attaches); vehicle switch (old slot’s
      late GLB disposed; new slot attaches).
  15. dispose safety: 3 attach/dispose cycles; holder cleared, GLB root detached, paint materials
      cleared, double dispose + post-dispose request safe.
  (The suite also includes the compare-rows checks in the 43 above.)

### 8.2 E2E spec — `tests/e2e/v2-showroom.spec.ts` (updated, **not run by me**)

The lead runs the Playwright suite. The spec now has two tests:
1. updated v2.0 flow: wordmark `?v=2.1.0`; 25 vehicle ids; waits for F25 `glb`, asserts
   `fleet` fields, 4,776 tris, 29 meshes, `data-fleet`, caption/pill text; T9 `glb` 5,192 tris;
   boom 55 metrics; bucket; disabled stabiliser for T9; compare T14 `glb` 5,444 tris with
   `Active model` = `GLB · T9` / `GLB · T14` and 14 rows; clean mode; exit/focus/inert.
2. new fallback flow: `page.route` 404 for `counterbalance.glb*` and 200+crap for
   `compact-electric.glb*`; waits for `fallback`, checks `fleet`/reason/`data-fleet`/caption/pill,
   procedural triangle range & usable lift; then selects `tele-9m` → loads its GLB normally;
   no page errors.

### 8.3 Manual browser check (headless Chrome 159 via CDP, Vite dev, isolated copy)

Not the Playwright suite. Done on an isolated copy (`/tmp/loadout-verify`, dev server
`http://127.0.0.1:5199`) because the lead was concurrently editing lead-owned files on the
working tree. 1440×900 desktop + 390×844 mobile; `prefers-reduced-motion` emulation; 0
`pageerror`s and 0 console errors.

- F25: `fleet=glb`, 4,776 tris / 29 meshes / 6 mats / 0 tex / 3 lights; visible model meshes 29,
  from procedural root 0; `renderer.info.render.calls` 62; `stats.drawCallsLive` 62; base hidden.
  Pose: lift 1 + tilt 10° + shift 0.7 + steer 0.6 → `carriageHeightM` 2.65, `effectiveSteerDeg`
  17.876°, `SlideRails.y` 1.18, `Carriage.y` 1.47, `SideShift.x` 0.098, `MastTilt.x` −0.175.
- T9: 5,192 tris / 31 meshes; 55° + 0.7 extend → `tipHeightM` 5.577, `tipReachM` 3.628; bucket
  mounted and rendered (screenshot); stabiliser toggle `disabled`/`aria-disabled=true` with
  explanation.
- T14: 5,444 tris / 36 meshes; 50° + 0.8 + stabiliser → `tipHeightM` 8.419, `tipReachM` 6.663,
  `stabiliserAmount` 0.632 after a couple of slow SwiftShader frames (node test proves the
  1.0 pose: Leg-1 z 0.83, pads y −1.019). Screenshots show the outrigger pads.
- LC26: 7,928 tris / 42 meshes; crane 1 + stabiliser → `Slew` y 0.83, `Knuckle` z 1.89,
  `Extension` (−1.27, −1.81), `Outrigger-1.x` −1.87, `Foot-1.y` −1.11,
  `stabiliserAmount` 0.984→1 (polled).
- CS44: 13,932 tris / 171 meshes, 8 materials; compare T9 vs T14: both `glb`; compare triangles
  5,192/5,444; `Active model` row `GLB · T9` / `GLB · T14`; 14 rows.
- Fallback (blocked `counterbalance.glb*`): `fallback` with reason `GLB unavailable — showing the
  procedural fallback: Fleet F25 network failure (...): Failed to fetch`; 1,912 tris / 107 meshes;
  `assetKind procedural`; caption `FALLBACK · F25`; visible meshes 107 (all from base), renderer
  calls 193 (vs 62 for GLB); procedural lift worked (`carriageHeightM` 2.71 at lift 1).
- Mobile 390×844: 25 vehicle cards/23 GLB tags, no horizontal overflow (`scrollWidth 390`),
  info tab pill `GLB · F25`, active model string; screenshots captured for library/info/controls.
- Note: headless SwiftShader is slow for heavy scenes (e.g. ~0.1–0.5 s/frame in compare); some
  timing probes in the first pass read metrics before a frame applied. Re-polled checks and the
  node tests confirm the values above. Not verified on real iPhone / WebKit / physical GPU.

### 8.4 Not run by me

- Playwright E2E (`tests/e2e/v2-showroom.spec.ts`): updated but left to the lead.
- `npm run build` / full `npm run check` / commit: lead-owned. I ran only
  `tests/showroom.test.ts`, `npx tsc --noEmit`, and the dev-server CDP checks. I deleted my
  temporary inspection scripts (`src/showroom/__inspect*.ts`, `tests/__fleet-smoke.test.ts`,
  `tests/__measure.test.ts`, `tests/__docmeasure.test.ts`).

## 9. Honest gaps and limitations

1. **No GLB testing of every browser.** Verified on Chromium headless + SwiftShader only. Real
   Safari/WebKit GLB parsing may surface codec/GPU quirks; no Playwright run yet (lead).
2. **TC and T9 supplied GLBs have no stabiliser legs.** The control is disabled with an honest
   explanation; T14 and every procedural fallback keep working stabilisers. `tele-compact`'s
   catalog `features.stabilisers` stays `true` because its procedural fallback has them.
3. **Livery on GLB**: supplied GLBs have only `paint` + vertex-coloured trim/rubber/glass/lights;
   livery colour roles affect the procedural fallback only. The Finish panel says so while a GLB
   is active. Body colour swatches work on the GLB paint material.
4. **Attachments on GLB**: only `pallet-forks` is supplied geometry; the other four mounts are the
   studio's own procedural carriage groups anchored to the fork heel (inspector says so). Bucket
   teeth etc. are not GLB-authored.
5. **GLB motion is illustrative**, rebuilt from supplied clips and pivots (not a physics or load
   chart). Forklift lift uses both SlideRails + Carriage (+1.18 each); boom extension applies the
   supplied per-stage slide to each `Extension_k` node. Auto-demo loop timings are unchanged from
   v2.0. Kingpin articulation (`Turn` clip on AF44/SF44) is not an interactive control.
6. **Envelopes differ between layers.** Catalog `dimensions`, payload, lift class and the class
   labels describe the showroom class / fallback; the inspector's "Measured envelope" is the
   active layer's measured bounds. A GLB can be smaller (F25: 3.81×1.40×2.53 m) than the
   procedural fallback (4.40×1.29×3.53 m). That is honest, not a bug.
7. **Textures = 0 for supplied GLBs.** They use flat PBR colour + vertex colours; no atlas or
   replacement texture is claimed.
8. **Fleet runtime perf under headless SwiftShader is poor** (compare mode 2–4 fps, slow frame
   pacing). Real GPU performance not measured; per-frame draw calls are 62 (F25 GLB) vs 193
   (F25 procedural) in the same harness.
9. **New candidate fallbacks are stand-ins**, especially `transit-panel` (box body, not a van)
   and `luton` (box + over-cab pod + simple tail-lift platform). Documented in their caveats.
10. **`curtain18` / `crane18` are not replaced** by CS44 / LC26; they remain separate
    procedural-only entries as instructed.
11. **Not touched**: manifest, README, CHANGELOG, `src/render/fleet-glb.ts`, gameplay files,
    V2_META (`showroomVehicles` should become 25 — lead).

## 10. File map

| File | Role |
|---|---|
| `src/showroom/fleet-rig.ts` | **New.** `FleetLayer` (GLB calibration, attachments, overlays, lights, metrics) + `FleetVehicleRig` (lazy load with tokens, fallback, state, handle API) + calibration constants. |
| `src/showroom/vehicle-showroom.ts` | Wrapper rigs; fleet state handling / UI truthfulness / active-aware stats & compare; caption & pill; stabiliser availability; new data hooks. |
| `src/showroom/vehicle-catalog.ts` | 25 entries, `fleet` field, `assetKind` (`fleet-glb`/`procedural`), `fleetNote`, new candidates incl. `luton` trim, v2.1.0, `FLEET_ASSET_VERSION`. |
| `src/showroom/showroom-types.ts` | `FleetDebugState`, `FleetSourceStatus`; `ShowroomDebugState.fleet` / `compareFleet`; tilt comment corrected. |
| `src/showroom/vehicle-stats.ts` | `CompareSubject.fleet`; 14-row `compareRows` incl. `Active model`. |
| `src/showroom/showroom-models.ts` | `luton` trim (over-cab pod + tail-lift); exports `addMarker`, `addProxyBox`, `makeProxyMaterial` for reuse. |
| `src/showroom/showroom.css` | Fleet pill/chip/tag styles, disabled toggle, `.vs-fleet-note`, `.vs-vehicle-tags`. |
| `tests/showroom.test.ts` | 58 tests: updated catalog/provenance/compare + 15 new live-GLB/fallback/stale/dispose tests. |
| `tests/e2e/v2-showroom.spec.ts` | Updated 2-test Playwright spec (GLB happy path + fallback/corrupt path). |
| `docs/VEHICLE-LIBRARY.md` | This document. |
| `src/render/fleet-glb.ts` (lead) | Shared loader: `FLEET_MODELS`, `SHOWROOM_FLEET_MODEL`, `loadFleetGlb`, `FleetGlb` — read only, not edited. |
| `public/assets/models/**` (lead) | 23 supplied GLBs, manifest entries `model.*` (v1.1.0) — not edited here. |

— End of document. Maintained by showroom-engineer. For v2.0's long-form procedural rig notes,
the relevant contracts are summarised in §5; git history of this file has the full v2.0 text.

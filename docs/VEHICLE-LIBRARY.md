# LOAD OUT — Vehicle Library & Vehicle Asset Studio

**Status:** v2.0.0 · showroom implementation and measured library reference · 2026-12-20
**Owner:** showroom-engineer (task-2) · **Scope:** `src/showroom/**`, `tests/showroom.test.ts`, this document.
**Files:** `src/showroom/vehicle-catalog.ts`, `src/showroom/vehicle-stats.ts`, `src/showroom/orbit.ts`, `src/showroom/attachments.ts`, `src/showroom/telehandler-rig.ts`, `src/showroom/showroom-models.ts`, `src/showroom/vehicle-showroom.ts`, `src/showroom/showroom-types.ts`, `src/showroom/showroom.css` · `tests/showroom.test.ts` · `docs/VEHICLE-LIBRARY.md`.

---

## 1. What this is (and what it is not)

The **Vehicle Asset Studio** is a developer-facing, interactive 3D vehicle library delivered as a
self-contained overlay for LOAD OUT v2.0. It reuses the existing Forklift Frenzy procedural rigs
(`buildForklift`, `buildFlatbed`) without changing them, adds new showroom machinery, and wraps
every machine in one inspection / animation / compare / debug contract.

**Provenance — read this first**

- **Every one of the 18 library entries is an original procedural Three.js model** generated in the
  browser by this repository. There is **no GLB, glTF, OBJ or Blender source file** for any vehicle,
  and nothing here is an imported or downloaded asset pack.
- The inspector labels every vehicle `PROCEDURAL`; the provenance line reads
  `Procedural · v2.0.0 · <status> · no GLB/Blender source`. No tool output is faked: screenshots are
  real WebGL canvas captures composited with a brand footer, and the stats below are measured from
  the built rigs by `computeModelStats()`.
- The two "texture" maps per commercial vehicle (and one per forklift/telehandler) are **runtime
  canvas-drawn decals** (brand badge and number plate) — not external art. Other surfaces are flat
  PBR colour materials.
- Payload, lift and reach figures are **showroom class envelopes** for presentation. They are not
  load charts, engineering ratings, stability calculations or gameplay tuning.
- **New machines are showroom-only.** The 3.5T diesel, 5T heavy, three telehandler classes and the
  box / curtainsider / loader-crane commercial variants are **not** wired into Forklift Frenzy
  gameplay, physics, collision, levels or saves. Existing forklift/flatbed data and physics are
  unchanged. The legacy `FORKLIFTS["telehandler"]` row remains a future gameplay placeholder and is
  not used by the showroom.

---

## 2. Library at a glance

**18 vehicles in three groups:** 6 forklifts · 3 telehandlers · 9 commercial (the 6 existing flatbeds
plus 3 showroom body / crane variants).

Measurements are taken from the built in-engine rig in its rest pose with the **default pallet forks**
and **stowed stabilisers**, **including** the runtime decal planes and work-light point lights,
**excluding** the hidden collision proxies and attachment markers. Totals: **45,308 triangles**,
**81,271 vertices** across all 18 vehicles. Node measurement uses a tiny 2D-canvas stub so the
decal textures exist exactly as they do in the browser; the same numbers are asserted by the Vitest
suite.

### At a glance

| Catalog ID | Group | Default attachment | Tris | Vertices | Status |
|---|---|---|---:|---:|---|
| `compact-electric` | forklift | pallet-forks | 1,924 | 3,492 | gameplay |
| `counterbalance` | forklift | pallet-forks | 1,912 | 3,468 | gameplay |
| `diesel-35` | forklift | pallet-forks | 2,332 | 4,208 | showroom |
| `heavy-duty` | forklift | pallet-forks | 1,948 | 3,540 | gameplay |
| `heavy-5t` | forklift | pallet-forks | 2,328 | 4,256 | showroom |
| `rough-terrain` | forklift | pallet-forks | 1,912 | 3,468 | gameplay |
| `tele-compact` | telehandler | pallet-forks | 4,920 | 8,864 | showroom |
| `tele-9m` | telehandler | pallet-forks | 5,216 | 9,384 | showroom |
| `tele-14m` | telehandler | pallet-forks | 5,216 | 9,384 | showroom |
| `dropside35` | commercial | none | 1,492 | 2,676 | gameplay |
| `flatbed75` | commercial | none | 1,492 | 2,676 | gameplay |
| `rigid18` | commercial | none | 1,492 | 2,676 | gameplay |
| `rigid26` | commercial | none | 1,812 | 3,200 | gameplay |
| `artic44` | commercial | none | 2,132 | 3,724 | gameplay |
| `stepframe` | commercial | none | 1,884 | 3,344 | gameplay |
| `box75` | commercial | none | 2,044 | 3,780 | showroom-variant |
| `curtain18` | commercial | none | 2,344 | 4,380 | showroom-variant |
| `crane18` | commercial | none | 2,908 | 4,751 | showroom-variant |

### 2.1 Forklifts (6)

| Catalog ID | Badge | Name | Class label | Payload class | Lift class | Measured L × W × H (m) | Triangles | Vertices | Meshes | Materials | Textures | Lights | Status |
|---|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---|
| `compact-electric` | F01 | Compact Electric Warehouse | 1.5 t · electric · 3.1 m mast | 1,500 kg | 3.1 m | 3.85 × 1.13 × 3.23 | 1,924 | 3,492 | 108 | 34 | 1 | 4 | gameplay |
| `counterbalance` | F02 | Standard Counterbalance | 2.5 t · LPG or electric · 3.4 m mast | 2,500 kg | 3.4 m | 4.40 × 1.29 × 3.53 | 1,912 | 3,468 | 107 | 33 | 1 | 4 | gameplay |
| `diesel-35` | F03 | 3.5T Diesel Counterbalance | 3.5 t · diesel · 4.0 m mast | 3,500 kg | 4 m | 4.72 × 1.76 × 4.13 | 2,332 | 4,208 | 127 | 42 | 1 | 4 | showroom |
| `heavy-duty` | F04 | Heavy-Duty Counterbalance | 3.0 t class · 4.2 m mast | 3,000 kg | 4.2 m | 5.05 × 1.55 × 4.33 | 1,948 | 3,540 | 110 | 34 | 1 | 4 | gameplay |
| `heavy-5t` | F05 | 5T Heavy Counterbalance | 5.0 t class · 4.6 m mast | 5,000 kg | 4.6 m | 5.70 × 2.03 × 4.73 | 2,328 | 4,256 | 135 | 40 | 1 | 4 | showroom |
| `rough-terrain` | F06 | Rough-Terrain Forklift | 2.6 t · 4WD · 3.8 m mast | 2,600 kg | 3.8 m | 4.65 × 1.29 × 3.93 | 1,912 | 3,468 | 107 | 33 | 1 | 4 | gameplay |

- `compact-electric`, `counterbalance`, `heavy-duty`, `rough-terrain` reuse the existing
  `FORKLIFTS` gameplay specs via `buildForklift(spec)` — **status `gameplay`** (shared rig).
- `diesel-35` and `heavy-5t` are **showroom-only** classes built with `buildForklift()` from
  showroom specs plus extra trim (exhaust stack, intake, side steps, mirrors, wider bumper, roof work
  lights; extra counterweight slabs, buttresses, second beacon and lower lamps for the 5T).
- Dimensions include the showroom mirrors / work-light bar and the pallet forks.

### 2.2 Telehandlers (3) — new procedural rigs

| Catalog ID | Badge | Name | Class label | Payload class | Lift class | Measured L × W × H (m) | Triangles | Vertices | Meshes | Materials | Textures | Lights | Status |
|---|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---|
| `tele-compact` | T01 | Compact Telehandler | 2.6 t · 6.0 m lift · 4.1 m reach | 2,600 kg | 6 m | 5.76 × 2.25 × 2.83 | 4,920 | 8,864 | 263 | 62 | 1 | 4 | showroom |
| `tele-9m` | T02 | 9 m Telehandler | 3.5 t · 9.0 m lift · 6.8 m reach | 3,500 kg | 9 m | 8.25 × 2.57 × 3.01 | 5,216 | 9,384 | 277 | 62 | 1 | 4 | showroom |
| `tele-14m` | T03 | 14 m Telehandler | 4.0 t · 14.0 m lift · 11.1 m reach | 4,000 kg | 14 m | 9.75 × 2.85 × 3.13 | 5,216 | 9,384 | 277 | 62 | 1 | 4 | showroom |

All three are **showroom-only**. Their fork-tip lift at maximum boom elevation and full extension
matches the class name: **6.01 m**, **9.04 m**, **13.96 m** (`teleForkTip()` in
`src/showroom/telehandler-rig.ts`; asserted in tests). Class reach (fork tip at zero elevation, full
extension): **4.1 m / 6.8 m / 11.1 m**. `tele-compact` has two front stabilisers; `tele-9m` and
`tele-14m` have four.

### 2.3 Commercial (9)

| Catalog ID | Badge | Name | Class label | Payload class | Lift class | Measured L × W × H (m) | Triangles | Vertices | Meshes | Materials | Textures | Lights | Status |
|---|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---|
| `dropside35` | C01 | 3.5T Dropside | 3.5 t GVW · 2 axles · 5.0 m bed | 1,400 kg | — | 7.79 × 3.11 × 2.98 | 1,492 | 2,676 | 81 | 36 | 2 | 3 | gameplay |
| `flatbed75` | C02 | 7.5T Flatbed | 7.5 t GVW · 2 axles · 6.5 m bed | 3,600 kg | — | 9.20 × 3.68 × 2.98 | 1,492 | 2,676 | 81 | 36 | 2 | 3 | gameplay |
| `rigid18` | C03 | 18T Rigid Flatbed | 18 t GVW · 2 axles · 7.5 m bed | 9,000 kg | — | 10.13 × 3.68 × 2.98 | 1,492 | 2,676 | 81 | 36 | 2 | 3 | gameplay |
| `rigid26` | C04 | 26T Rigid Flatbed | 26 t GVW · 3 axles · 8.5 m bed | 13,000 kg | — | 11.07 × 4.18 × 2.98 | 1,812 | 3,200 | 90 | 36 | 2 | 3 | gameplay |
| `artic44` | C05 | 44T Articulated Flatbed | 44 t GCW · 3 axles · 10.0 m bed | 22,000 kg | — | 12.50 × 4.30 × 2.98 | 2,132 | 3,724 | 99 | 36 | 2 | 3 | gameplay |
| `stepframe` | C06 | Step-Frame Trailer | Low-deck trailer · 3 axles · 10.0 m bed | 24,000 kg | — | 12.50 × 4.18 × 2.98 | 1,884 | 3,344 | 96 | 37 | 2 | 3 | gameplay |
| `box75` | C07 | 7.5T Box Van | 7.5 t GVW · 2 axles · 2.4 m box body | 3,000 kg | — | 9.20 × 3.68 × 3.63 | 2,044 | 3,780 | 127 | 49 | 2 | 3 | showroom-variant |
| `curtain18` | C08 | 18T Curtainsider | 18 t GVW · 2 axles · 2.5 m curtainsider body | 8,000 kg | — | 10.26 × 3.68 × 3.56 | 2,344 | 4,380 | 152 | 49 | 2 | 3 | showroom-variant |
| `crane18` | C09 | 18T Flatbed + Loader Crane | 18 t GVW · 2 axles · folded knuckle loader crane | 7,000 kg | — | 10.13 × 3.68 × 4.76 | 2,908 | 4,751 | 124 | 56 | 2 | 3 | showroom-variant |

- `dropside35`, `flatbed75`, `rigid18`, `rigid26`, `artic44`, `stepframe` reuse `FLATBEDS` through
  `buildFlatbed(spec)` — **status `gameplay`** (shared rig). Catalog ids are the `FLATBEDS` keys;
  the `spec.id` values keep their `forklift-…` prefix, and the `plate` strings come from `FLATBEDS`.
- `box75`, `curtain18`, `crane18` are **showroom variants** on existing flatbed chassis: a 2.38 m box
  body with roller shutter, a tensioned curtainsider with roof bows and rear doors, and a
  rear-mounted knuckle loader crane (fold / unfold slider) respectively. They are not gameplay
  trucks: no cargo grid, physics or interior.
- Each commercial vehicle has **2 textures**: the brand decal and its number plate.
- Flatbeds show the existing 6 entries at their real rig sizes; the extra width/length comes from
  the existing mirror/beacon/cab geometry, not from new gameplay dimensions.

---

## 3. Attachments (`src/showroom/attachments.ts`)

All attachments are modelled in the existing forklift **carriage frame** (origin at carriage centre,
+Z out along the tines), so the same five fit every forklift and every telehandler. Commercial
vehicles have no carriage and list no attachments.

| ID | Name | Control kind | Notes |
|---|---|---|---|
| `pallet-forks` | Pallet Forks | `tines` | Forklifts reuse the **actual built-in gameplay fork meshes** pulled from `rig.carriage`; telehandlers get newly modelled tines. |
| `extended-forks` | Extended Forks | `tines` | Long tines (+1.15 m) with sliding lock collar, sleeve and hazard tip band. |
| `bucket` | General-Purpose Bucket | `bucket` | Wide bucket (1.78 / 2.02 / 2.20 m by telehandler class; 1.90 m on forklifts) with cutting edge, five teeth and hazard plates. Tilt curls / dumps. |
| `lifting-jib` | Lifting Jib | `jib` | Fixed jib arm, tip block, pulley, chain drop, hook and red safety latch. |
| `material-handling` | Material Handling Clamp | `clamp` | Cross-beam hydraulic clamp with rubber pads, closing cylinder and hazard chevrons. |

Switching is a visibility swap on pre-built groups (no geometry rebuild); the stats in this document
are measured with `pallet-forks` mounted. Changing the attachment therefore changes the visible
triangle count on screen, while the inspector keeps reporting the default-attachment measurement.
Attachment tilt (`-22° … +26°`) rotates the carriage (forklift) or tilt head (telehandler) — for the
bucket this curls/dumps; for the clamp it tilts the whole clamp.

---

## 4. Rig parts and animation contracts

Common to every rig handle returned by `buildShowroomRig(vehicle)` (`src/showroom/showroom-models.ts`):

```ts
interface ShowroomRigHandle {
  vehicle: ShowroomVehicle;
  root: THREE.Group;
  stats: ModelStats;                      // measured once (default attachment; overlays excluded)
  update(frame: { controls: ControlState; dt: number; time: number; reducedMotion: boolean }): void;
  setColors(bodyHex: string, livery: ResolvedLivery): void;
  setWireframe(on: boolean): void;
  setCollisionProxy(on: boolean): void;
  setMarkers(on: boolean): void;
  getMetrics(): LiveMetrics;
  dispose(): void;
}
```

### 4.1 Material isolation, colour and livery

`buildForklift` / `buildFlatbed` use a module-level `mat()` material cache. The studio therefore
**clones every material on the finished rig** before recolouring, wireframing or adding lights, and
tags the clones by role:

| Role | Forklift / telehandler | Commercial |
|---|---|---|
| `body` | body panels, counterweight, boom sections | deck / bed / box / curtain body |
| `accent` | roof slats, body stripe, boom stripes, hubs (livery) | crane structure (fixed hazard yellow, not a livery role) |
| `cab` | — | cab paint (livery) |
| `stripe` | — | stripe / band colour (livery) |
| `light` | material colour `#fff5bc` → emissive work lights | same |

- **Body colour swatches**: per-vehicle `Factory finish` + 8 shared colours (`sunburst`, `signal`,
  `flame`, `forest`, `teal`, `cobalt`, `violet`, `arctic`). Applied to the `body` role.
- **Liveries** (`factory`, `night-crew`, `showtime`, `arctic`, `hazard`): forklift / telehandler
  liveries change the `accent` role; commercial liveries change `cab` + `stripe`. Livery is a
  material colour grade, **not** a wrapped print texture.
- Test `clones shared materials so colour / wireframe never leak into gameplay rigs` proves the
  shared `mat('#ffb81c', 0.68, 0.04)` instance keeps its original colour and `wireframe = false`
  after the showroom recolours and switches to wireframe.

### 4.2 Forklift contract (counterbalance, 6 entries)

Reused `buildForklift` fields: `root`, `wheels[{pivot, spin, rear}]`, `mastPivot`, `carriage`,
`chains`, `beaconMaterial`, `liftTravel`. Showroom additions:

- **Attachments** are children of `carriage` (`group.userData.vsAttachment = id`; one visible at a
  time). The six built-in fork meshes are detached from `carriage` and reused as `pallet-forks`.
- **Wheels**: `rear.pivot.rotation.y = steer × 0.52 rad`; front pivot stays 0 (rear-wheel steer, as
  in gameplay). Spin test: all `spin.rotation.x = roll`, `roll += dt × 4.8` while `spinTest`.
- **Mast**: `mastPivot.rotation.x = -degToRad(mastTiltDeg)`; `carriage.position.y = 0.34 + lift ×
  liftTravel`; `carriage.position.x = sideShift × 0.30`; `carriage.rotation.x = -tiltRad × 0.35`;
  chains scale to the mast top exactly as in gameplay.
- **Lights**: beacon (existing + extra 5T beacon) shares the cloned `beaconMaterial`; work lights
  are the existing `#fff5bc` lamp meshes plus a new roof light bar. Heartbeat pulse in `update`
  (steady glow under reduced motion). Headlights: point lights at the `#fff5bc` meshes (max 3).
- **Decals**: brand badge planes on both body flanks (`x = ±(bodyWidth/2 + 0.043)`); no plate.
- **Sizes**: widths differ by kind (electric 1.04, standard 1.20, heavy 1.46 + showroom belly bars);
  get real numbers from `stats`.

### 4.3 Telehandler contract (`src/showroom/telehandler-rig.ts`)

Parts (names are stable for tests / debug):

- `vs-wheel-pivot-front-*` / `vs-wheel-pivot-rear-*` → `vs-wheel-spin-*`: four chunky wheels with
  14 block-tread lugs each, steer pivots and spin groups.
- `vs-boom-pivot`: rotates about X; three telescopic section groups:
  - outer (fixed on boom pivot), mid (child, `position.z = (L0 − overlap) + extend × slide1`),
    inner (child of mid, `position.z = (L1 − overlap) + extend × slide2`).
  - `tipMount` → `vs-attachment-head` (`rotation.x = -degToRad(attachmentTiltDeg)`) →
    `vs-attachment-mount` (all five attachments) → `vs-fork-tip-anchor`.
- `vs-stabiliser-0…3` → `vs-stabiliser-leg-*`: outrigger pivots fold up (`rotation.z = ±1.44 ×
  stow`) and retract their legs (`leg.scale.y = 1 − 0.70 × stow`) when stowed; deployed at
  `rotation.z = 0`, pad on the floor. Retraction is damped (≈7.5/s) unless reduced motion.
- **Hydraulics**: two lift rams between chassis clevises and the boom underside (re-oriented every
  frame via `placeRam`), two tilt rams between the boom tip and the head bracket, and an extension
  rod sliding along the outer section. All three move with elevation / extension / tilt.
- **Boom**: `elevation` 0…`maxElevationDeg` (64° / 66° / 70° by class), extension 0…1. The camera
  auto-fits the live fork tip (see §6.3).
- **Steering programs** (`steerMode`): `front` → front +angle, rear 0; `four` → front +angle, rear
  −angle; `crab` → both +angle (`steerFactors()` in the catalog; full angle 0.56 rad).
- **Spin test** sweeps steering `sin(time × 1.55) × 0.85` and rolls the wheels.
- **Lighting**: beacon material + point light; cab headlights and roof work lights are `#fff5bc`
  lamps with showroom point lights.
- **Metrics** (`getMetrics()`): live `tipHeightM`, `tipReachM` (fork-tip anchor world position,
  relative to the rig origin), `boomElevationDeg`, `boomExtend`, `attachmentTiltDeg`,
  `stabiliserAmount`, `effectiveSteerDeg`, `rollRad`.
- **Canonical pose numbers**: `teleForkTip(spec, extend, elevationRad, tiltRad)` reproduces the tip
  position analytically; tests compare it to the measured live metric. At full extension / max
  elevation / tilt 0 the height is 6.01 m, 9.04 m, 13.96 m for the three classes.

### 4.4 Commercial contract

Reused `buildFlatbed`: `root`, `wheels`, `beaconMaterial`, `width`, `length`, `height` (= bed top
1.07 m from `BED_TOP`). Showroom additions:

- Front two wheel groups are wrapped in `vs-wheel-pivot-front-*` groups so the front axle can steer:
  `pivot.rotation.y = steer × 0.46 rad`. All wheels spin (`wheel.rotation.x = roll`).
- **Trims** (`trim` in the catalog build descriptor): `box` adds the box body, roller shutter,
  lights, mud flaps and underrun guards; `curtain` adds corner posts, roof bows, three curtain panels
  per side, straps/buckles, rear doors with lock rods; `crane` adds the loader crane.
- **Loader crane** (`vs-crane` → `vs-crane-lower` → `vs-crane-upper` → `vs-crane-ext` →
  `vs-crane-hook`): `crane` slider 0…1 folds/deploys; lower angle 1.62→0.95 rad, upper relative
  2.97→0.80 rad, extension slides +0.72 m, crane slews, and the hook group counter-rotates so the
  hook always hangs vertically. **No load chart, no crane outriggers, no load physics** — cosmetic
  motion only.
- **Lights**: beacon point light at the cloned beacon material; the two existing `#fff5bc` headlights
  become switchable emissive work lights with point lights. 3 lights in total (1 beacon + 2
  headlights).
- **Decals**: brand badge on both cab doors; front plate on the bumper and rear plate on the bed
  underrun (`0.5 × 0.125 m`, 256×64 canvas) — for box/curtain variants the rear plate sits on the
  rear door.
- **Stats** include the trim body and both plates.

### 4.5 Overlays (developer tools)

- **Wireframe**: toggles `wireframe` on every cloned material (not the shared cache, not decals).
- **Collision proxy**: box meshes (`userData.vsProxy = true`, `vsOverlay = true`) wired to follow
  the animation — chassis, mast (child of `mastPivot`), carriage/attachment proxy (child of
  `carriage`), telehandler boom proxy (child of `boomPivot`, length set from `teleTipDistance`),
  head proxy, stabiliser beam proxies, commercial cab/bed/body/crane boxes. All proxy meshes are
  hidden at rest and toggled together.
- **Attachment-point markers**: cyan rings + dot + canvas-label sprites: `Tine tip`, `Mast top`,
  `Hitch`, `CG` (forklifts); `Fork tip`, `Boom pivot`, `Mount`, `Hitch`, `CG`, `Stab pad`
  (telehandlers); `Bed front`, `Bed rear`, `Hitch`, `CG`, `Crane base` (commercial).
- **Stats invariant**: `computeModelStats()` skips any subtree tagged `userData.vsOverlay = true`, so
  triangles / vertices / meshes / textures do not change when any overlay is on (tested; 584 live
  draw calls with all overlays on vs 193 without, while the model stats stay 5,216 / 9,384 / 277).
- **Clean mode** forces all three overlays off (and hides chrome) without losing the developer's
  requested toggles; `getDebugState().overlays` reports the effective state and
  `requestedOverlays` the saved selection.

---

## 5. Showroom UX & controls

Full-screen fixed root `.vs-root[data-vs-root]` with a full-bleed canvas. The renderer aims its
viewport/scissor at the measured **stage window** between the chrome (top bar + caption strip, side
panels or mobile sheet, view bar) so the 3D subject is never hidden under UI. The canvas itself
remains full-screen.

### Desktop (`data-layout="desktop"`: width ≥ 1024 px, or landscape ≤ 640 px tall)

- Top bar: brand, **Compare**, **Clean view**, **Save PNG**, **Exit studio** (all 44 px high).
- Left **Library**: grouped Forklifts / Telehandlers / Commercial cards with badge, short name,
  compact class meta, `SHOWROOM` tag for non-gameplay rigs, active highlight.
- Right **Inspector**: Compare stats (when comparing) → Model facts (name, class, tagline, pills,
  measured envelope, triangles, vertices, meshes, materials, live draw calls, frame triangles, FPS,
  frame time, texture info + texture list, payload class, lift class, rig lights, overlay note, drive,
  model version / source / status / provenance, live sample, honest notes, disclaimer) → Finish
  (body colour swatches, livery list + description) → Animation lab (attachments, showcase motion
  toggles, sliders, steering program, developer overlays).
- Bottom-centre **view bar**: Front, Side, Rear, 3/4, Reset · −, +, Pan.
- Stage caption pill (badge/name/class/status) sits in its own strip above the 3D stage.
- Short landscape windows (≤ 680 px tall) switch to a compact layout (narrower panels, truncated
  caption, icon-only Reset, tighter view buttons).

### Mobile (`data-layout="mobile"`: width < 1024 px and not short-landscape)

- Top bar: brand + 44 px icon buttons (Compare, Clean view, Save PNG, Exit) with accessible labels.
- Full-width stage between the caption strip and the view bar, then a bottom **dock** with four tabs:
  **Library**, **Controls**, **Finish**, **Info**.
- Tapping a tab opens a scrollable bottom sheet (max 40 dvh / 360 px). Tapping the active tab again
  collapses it to give the 3D stage the whole screen. On the Info tab the compare table and model
  facts sit together; on Controls the animation lab + developer overlays sit together.
- The view bar compresses: Front / Side / Rear / 3-4 / Reset icon / − / + / Pan icon — fits exactly at
  390 px with zero horizontal scroll (`scrollWidth === clientWidth === 372`).
- At 390 × 844: `innerWidth = 390`, `documentElement.scrollWidth = 390`, root scroll = 390 × 844; no
  page or panel horizontal overflow in any tab, compare mode or clean mode (measured).

### Interaction

| Input | Behaviour |
|---|---|
| Drag (mouse left / one finger) | 360° orbit (azimuth wraps; elevation clamped 0.03…1.32 rad) |
| Wheel / pinch | Zoom (0.0014 × clamped deltaY; pinch ratio of two pointers); 0.28×…2.7× fitted distance |
| Shift+drag, right/middle-drag, **Pan** toggle + drag, two-finger drag | Pan in the camera screen plane, clamped to the anchor |
| Double-click / Reset / `0` / Home | Back to the 3/4 fitted view, pan cleared |
| Front / Side / Rear / 3-4 / keys `1`–`4` | Preset views with per-view perspective-safe fit |
| `+`/`-` (or =/_), zoom buttons | Zoom in/out |
| `P` / Pan button | Toggle pan mode for left-drag / one finger |
| Arrows (Shift = pan; in pan mode always pan) | Orbit / pan by keyboard |
| `C` | Toggle clean presentation view |
| `Esc` | Exit clean view → else exit the studio (`onExit`) |
| `Tab` / focus ring | All controls are real buttons / labelled selects / native range inputs; canvas is a `role=application` with keyboard help in its aria-label |

**Animation lab** (state is shared by both rigs in compare mode; attachments, colour and livery apply
to vehicle A only):

- **Attachments** (forklift + telehandler): chips for the 5 attachments + description of the active one.
- **Wheel spin + steer** toggle: spins wheels, sweeps steering (manual steer is bypassed while on).
- **Beacon**, **Work lights**, **Stabilisers** (telehandler), **Auto demo** toggles.
- **Steer** slider (−1…1, shown in degrees; bypassed by the spin test; moving it stops the spin test).
- Forklift: **Mast lift** (0…1 → live carriage height m), **Mast tilt** (−6°…+12°), **Side shift**
  (−1…1 → ±0.30 m).
- Telehandler: **Boom elevation** (0…64/66/70°), **Boom extension** (0…1, live tip height in the
  readout), **Attachment tilt** (−22°…+26°), **Steering program** (Front / Four-wheel / Crab).
- Crane variant: **Loader crane** (0…1 fold → deploy).
- **Auto demo**: scripted showcase loop — telehandler raises and extends the boom, tilts the head
  and deploys stabilisers; forklifts lift, tilt and side-shift; crane folds/unfolds. Any manual
  control stops the demo and **restores the pre-demo snapshot** (then applies the user's change).

### Compare mode

- Top-bar **Compare** toggles a second rig (default: next vehicle in the same group). The stage
  banner shows `A name · VS · B name`, a **Swap A/B** icon button and a grouped `<select>` to pick
  vehicle B (grouped by Forklifts / Telehandlers / Commercial).
- The two rigs are placed **on the camera's right axis at ±offset** (`offset = projectedHalfWidth +
  gap/2`), so A is always screen-left and B screen-right, even from the Side view and while orbiting
  — no overlap. Orbit/zoom/pan still work; view presets refit both.
- **Compare stats** table: Group, Class, Payload class, Lift class, Envelope (measured), Triangles,
  Vertices, Meshes, Textures, Attachments, Drive, Model status, Model version. 13 rows.
- A/B swap keeps controls (clamped for the new A) and resets A's colour/livery/attachment to its
  defaults. Turning compare off disposes rig B and frees its GPU resources.

### Clean presentation mode

- Enter from **Clean view** (or `C`): the top bar, library, inspector, view bar, dock, caption and
  compare banner disappear, all developer overlays are suppressed, and the renderer viewport expands
  to the whole root (1440×900 or 390×844). Only a small translucent **Exit clean view** pill
  (44 px, top-right, safe-area aware) remains; focus moves to it; `Esc` returns to the studio and
  restores focus + overlays. (Rings/floor remain — they are part of the presentation stage.)

### Screenshot export (PNG)

- **Save PNG** button or `takeScreenshot()`: re-renders the current stage synchronously, copies the
  stage region from the WebGL drawing buffer to an offscreen 2D canvas scaled to **960–1600 px wide**,
  and adds a branded footer strip: amber rules, `LOAD OUT · VEHICLE ASSET STUDIO`, vehicle/compare
  line, triangle count, `PROCEDURAL · MODEL v2.0.0 · NO GLB SOURCE · IN-ENGINE CAPTURE`.
- Downloads via an `<a download>` blob (`load-out-vehicle-<id>.png`, or
  `load-out-vehicle-<a>-vs-<b>.png` in compare mode); falls back to a data URL if `toBlob` fails.
  Returns `ScreenshotInfo { filename, bytes, width, height, downloadAttempted, downloaded, at }`;
  `getDebugState().screenshotCount / lastScreenshot` record it. Verified via CDP: the button wrote
  `load-out-vehicle-counterbalance.png` (1,417,507 bytes, 1600×1465) to the download folder.
- The capture is the 3D stage only (never UI chrome), so it works in normal and clean mode. On
  systems where a download is blocked, the overlay reports it in the toast and `lastScreenshot`; the
  composed image is still created.

### Accessibility & responsiveness

- Every interactive control is a native `<button>`, `<select>` or `<input type="range">`; toggle
  buttons use `aria-pressed`; the compare select has a label; range inputs have labels + live
  `<output>` values and `aria-valuetext`; the canvas has `role="application"` plus a full
  interaction aria-label; the toast and a visually hidden polite live region announce selection,
  view, attachment and clean-mode changes; clean mode manages focus; icon-only buttons carry
  `aria-label` + `title`.
- **44 px minimum targets** (audited across 61 controls on desktop, 55 in compare, 35/33/31/17/19 on
  mobile tabs/compare; 0 smaller, 0 unnamed).
- **Safe areas**: top bar, panels, dock and exit pill use `env(safe-area-inset-*)` with `max()`
  fallbacks; panels are inside 12 px gutters; no page scroll.
- **Reduced motion**: `prefers-reduced-motion: reduce` (CSS + `matchMedia` listener) removes
  transitions, makes camera view/ease changes instant, makes the beacon pulse steady and the
  stabiliser stow instant. Explicit wheel-spin / boom tests still run because the user requested
  them. Emulated in CDP: `reducedMotion` became true and Rear view landed at 180° in the same frame.
- **No overflow**: `documentElement.scrollWidth === innerWidth` at 1440×900, 1024×768, 844×390 and
  390×844 (and 768×1024); panels scroll internally (`overflow-y: auto; overscroll-behavior: contain`).

---

## 6. Integration contract

### 6.1 Public API (`src/showroom/vehicle-showroom.ts`)

```ts
export interface ShowroomOptions {
  audio: AudioEngine;      // the app's existing engine (no second AudioContext is created)
  onExit: () => void;      // called from Exit / Esc; the host closes and calls destroy()
}

export class VehicleShowroom {
  readonly root: HTMLDivElement;
  constructor(host: HTMLElement, options: ShowroomOptions);
  update(dt: number): void;              // host's existing rAF loop drives everything
  destroy(): void;                       // removes root + listeners; disposes all GPU resources
  getDebugState(): ShowroomDebugState;   // plain-object snapshot for E2E/debug
  // convenience / debug hooks used by the UI:
  selectVehicle(id: string): boolean;
  setView(view: 'front' | 'side' | 'rear' | '3q' | 'reset'): void;
  resetView(): void;
  setCompare(secondId: string | null): void;
  setOverlay(name: 'wireframe' | 'collisionProxy' | 'attachmentMarkers', on: boolean): void;
  setColor(colorId: string): void;
  setLivery(liveryId: string): void;
  setAttachment(id: AttachmentId): void;
  setControls(partial: Partial<ControlState>): void;
  setCleanMode(on: boolean): void;
  takeScreenshot(): Promise<ScreenshotInfo | null>;
}
```

**No internal rAF loop, timers for rendering, or WebGL context of its own beyond the single
`THREE.WebGLRenderer` it owns.** CSS is imported by the TS module (`import './showroom.css'`).

### 6.2 Wiring from Home (lead-owned files)

```ts
// Home click handler:
this.showroom = new VehicleShowroom(this.appEl, {
  audio: this.audio,
  onExit: () => this.closeShowroom(),     // closeShowroom: showroom.destroy(); showroom = null; restore Home
});
window.__loadout.showroom = this.showroom; // expose for debug / E2E (lead adds this assignment)

// in the existing rAF loop (alongside `if (this.forklift) this.forklift.update(dt)`):
if (this.showroom) this.showroom.update(dt);

// closeShowroom:
this.showroom?.destroy();
this.showroom = null;
```

`destroy()` removes the overlay, disconnects observers/listeners, disposes all rig + stage
geometries/materials/textures (including cloned materials and canvas decal textures), calls
`renderer.dispose()` and `forceContextLoss()`. Verified by creating, destroying and recreating a
studio in the same page (1 root, fresh `ready: true`, 1,912 triangles) with zero errors. No
localStorage keys are read or written. `audio.play()` is wrapped in try/catch; failures never break
the studio.

### 6.3 Framing / camera behaviour

- Rig bounding boxes come from **measured stats bounds** (not centred on the origin). Single mode
  normalises the box centre to world origin and sets the look-at target to
  `[0, halfHeight × 0.9, 0]`; compare mode positions the two box centres left/right by
  `projectedHalfWidth + COMPARE_GAP/2` along the camera-right axis.
- `fitDistanceFor(az, el, aspect)` uses projected half-extents + a depth term (to avoid perspective
  cropping) + 3% margin, clamped 3.2…80 m. Presets (Front/Side/Rear/3-4) each get their own fit.
- **Live pose framing**: each frame, telehandler metrics (`tipHeightM`, `tipReachM`) grow the
  framing box if the boom tip leaves the rest envelope; the camera scales its goal + current
  distance together (preserving the user's relative zoom) and lifts the target, so a raised boom
  never leaves the stage; lowering it returns to the rest fit. Compare mode applies this to both
  rigs. Test evidence: at 9 m telehandler, boom 64°, extend 0.9, Side view → camera distance 16.0 m,
  target y 4.1 m, bucket tip fully in frame.
- `OrbitRig` (`src/showroom/orbit.ts`) is pure and unit-tested: wrap/shortest-delta angles, fit
  distance, orbit/zoom/pan clamping, damping (15/s) and instant snap under reduced motion.
  `orbit` in debug state = current smoothed state; `orbitGoal` = target state.

### 6.4 Debug state (`getDebugState()`)

Plain JSON-serialisable object; stable for E2E assertions:

```
open, ready, error, destroyed,
vehicleId, vehicleName, group, vehicleIds[18],
compare: { enabled, secondId, secondName },
cleanMode, view ('front'|'side'|'rear'|'3q'|'free'),
orbit: { azimuth, polar, elevation, azimuthDeg, elevationDeg, distance, target:[x,y,z] },   // radians; polar = elevation above horizon
orbitGoal: { azimuth, elevation, distance, target },
colorId, colorHex, liveryId, attachmentId (effective),
controls: { steer, spinTest, beacon, lights, lift, mastTiltDeg, sideShift, boomExtend,
            boomElevationDeg, attachmentTiltDeg, stabiliser, steerMode, attachmentId, crane, demo },
overlays: { wireframe, collisionProxy, attachmentMarkers },   // effective (clean mode forces false)
requestedOverlays: { ... },
stats: { triangles, vertices, meshes, materials, textures, textureDetails[], lights, drawCalls,
         dimensions:{lengthM,widthM,heightM}, bounds:{min,max},
         drawCallsLive, trianglesLive, fps, frameMs, frames,
         modelVersion, source, status, assetKind, provenance } | null,
compareStats: same | null,
metrics: { tipHeightM, tipReachM, carriageHeightM, boomElevationDeg, boomExtend,
           attachmentTiltDeg, stabiliserAmount, effectiveSteerDeg, rollRad } | null,
compareMetrics: same | null,
compareSummary: [{ label, a, b }],   // 13 rows while comparing, [] otherwise
screenshotCount, lastScreenshot: {filename,bytes,width,height,downloadAttempted,downloaded,at} | null,
reducedMotion,
viewport: { width, height, dpr, mode, stage:{x,y,width,height} },
mobile: { tab, panelOpen, dockVisible },
errors: string[]
```

`stats.fps/frameMs/frames` come from a 30-frame rolling mean (`FrameRateMeter`) fed by `update(dt)`.
`drawCallsLive` / `trianglesLive` come from `renderer.info.render` for the latest frame (includes
shadow-map passes). `renderer.info.memory` values are read too.

### 6.5 Stable UI hooks (`data-vs-*`)

| Selector | Purpose |
|---|---|
| `[data-vs-root]` | fixed overlay root (`data-layout`, `data-tab`, `data-clean`, `data-compare`, `data-pan`, `data-vehicle`, `data-ready`) |
| `[data-vs-vehicle="<id>"]` | library vehicle button (`aria-pressed` active) |
| `[data-vs-group="forklift|telehandler|commercial"]` | library group |
| `[data-vs-tab="library|controls|finish|info"]` | mobile dock tabs |
| `[data-vs-action="compare|clean|close-clean|screenshot|exit|reset|zoom-in|zoom-out|view-front|view-side|view-rear|view-3q|pan-mode|swap-compare"]` | toolbars |
| `[data-vs-control="steer|spin|beacon|lights|lift|tilt|sideShift|boomExtend|boomElevation|attachmentTilt|stabiliser|demo|crane"]` | ranges (`input`) and toggle buttons (click) |
| `[data-vs-control="steerMode-front|steerMode-four|steerMode-crab"]` | steering program buttons |
| `[data-vs-attachment="pallet-forks|extended-forks|bucket|lifting-jib|material-handling"]` | attachment chips |
| `[data-vs-color="factory|sunburst|signal|flame|forest|teal|cobalt|violet|arctic"]` | colour swatches |
| `[data-vs-livery="factory|night-crew|showtime|arctic|hazard"]` | livery buttons |
| `[data-vs-overlay="wireframe|collisionProxy|attachmentMarkers"]` | developer overlay toggles |
| `[data-vs="compare-select"]` | vehicle B `<select>` (grouped optgroups) |
| `[data-vs-live="drawCalls|trianglesLive|fps|frameMs|sample"]` | live readout spans |
| `[data-vs-out="steer|lift|tilt|sideShift|boomElevation|boomExtend|attachmentTilt|crane|color"]` | control readouts |

Range inputs are native sliders; to set one from Playwright either focus + arrow keys or use the
native value setter and dispatch `input` (bubbling). All buttons are clickable via normal
`locator.click()`.

---

## 7. Tests and evidence

### Unit tests — `tests/showroom.test.ts` (Vitest, node environment, no WebGL)

**41 tests, all passing** (`npx vitest run tests/showroom.test.ts`):

- **Catalog (12 tests)**: 18 unique entries in 6 / 3 / 9 groups; all six existing flatbeds map to
  `FLATBEDS` payloads/plates; 3.5T diesel + 5T heavy present; telehandler classes 6 / 9 / 14 m with
  boom, stabilisers, three steering programs, all five attachments; livery/colour resolution;
  factory-first palette; steering helpers; formatting; card meta; honesty contract (procedural only,
  v2.0.0, the "No GLB, glTF or Blender source" note on every entry, no false "gameplay" status for
  showroom-only classes).
- **Stats helpers (7 tests)**: indexed/non-indexed triangle counting; visible-only stats with
  materials/textures/lights/bounds; overlay exclusion (even when visible); hidden geometry in
  `countModelTriangles`; material dedupe; texture description; compare rows; FrameRateMeter rolling
  window.
- **Orbit maths (8 tests)**: wrap/delta, fit-distance monotonicity with radius/aspect/margin,
  camera position at front/side/rear, presets, orbit & elevation clamps, zoom limits, preset match &
  damping convergence, pan direction + anchor clamps + reset, reduced-motion snap, camera write.
- **Procedural rigs (14 tests)**: all 18 rigs build with finite bounds, floor contact `−0.02…0.02 m`,
  catalog envelope == measured envelope (±0.011 m); texture names/dimensions (640×168 brand,
  256×64 plate); overlay stats invariant; material-cache isolation for colour + wireframe; one
  attachment visible at a time; mast lift/tilt/side-shift/steer; wheel spin test across four wheels;
  telehandler fork-tip lift matches 6 / 9 / 14 m class (live metric vs analytic `teleForkTip`);
  front/four/crab steering splits; stabiliser deploy/stow + damping + reduced-motion snap; commercial
  front-axle steer + spin + crane fold/deploy/hook vertical; overlay defaults & hidden-at-rest;
  `ControlState` shape.

### Type check

`npx tsc --noEmit` reports **zero errors in `src/showroom/**` and `tests/showroom.test.ts`**
(project-wide, only unrelated in-progress modules may report).

### Browser self-check (headless Chrome via CDP; **not** the lead's Playwright suite)

During development I drove a temporary preview harness (deleted before handoff) in headless Chrome
159 on macOS with `Emulation.setDeviceMetricsOverride` and touch emulation. Results:

- **Viewports**: 1440×900, 1024×768, 844×390 (compact landscape), 768×1024, 390×844 — zero document
  overflow; all interactive controls ≥ 44 px and named; no panel/card overflow; view bar fits at
  390 px (372/372) and 1024 px.
- **Interaction**: click tele-9m → 5,216 tris; attachment bucket; boom 64° + extension 0.9 +
  stabilisers → live `tipHeightM` 7.66 at mid values, camera auto-fit; Side view az 90°; reset 36°;
  colour cobalt (#2d6fe0) + Showtime; wireframe + proxy + markers (stats unchanged 5,216 / 9,384 /
  277; overlays 584 draw calls); compare tele-9m vs tele-14m then vs crane18 (13 rows); swap; compare
  off; clean → stage 1440×900, overlays off, focus on Exit pill; Escape → restored, focus on Clean;
  screenshot button wrote a 1600×1465 PNG; mouse drag orbit (36° → 7°, elevation 22°, view `free`);
  wheel zoom (9.36 → 13.1 m); keyboard `2` → side 90°, ArrowRight → 98°, `0` → 36°; touch drag orbit
  on 390×844 (36° → 10°); demo runs (spin/beacon/lift/boom animate) and any manual control stops it
  and restores the snapshot; reduced motion emulation → `reducedMotion: true`, Rear view at 180° in
  the same frame; compare Side view puts the two rigs side by side with no overlap; destroy →
  root removed, `destroyed: true, open: false`; recreate in the same host → ready with 1,912 tris.
- **Console errors**: 0 across all runs (`Runtime.exceptionThrown` / error logs / `console.error`).
- **Screenshots reviewed**: default desktop forklift, heavy 5T compare, 9 m telehandler at 64° with
  bucket & stabilisers (Side), crane18 deployed, box/curtain/crane finish, overlays, clean mode,
  mobile 390 library / controls / finish / info / compare / collapsed / clean, 1024×768, 844×390.
- **Not run by me**: Playwright E2E (lead owns), physical iOS/Android devices, Firefox/Safari (the
  tests run in node; rendering was checked only in Chromium).

---

## 8. Honest gaps and limitations

1. **No imported assets.** No GLB/glTF/Blender source exists for any vehicle. All geometry is
   procedural Three.js; the "texture info" in the inspector lists the runtime canvas decal/plate
   maps, not external art. Livery is a material colour grade, not a printed wrap.
2. **New vehicles are showroom-only.** 3.5T diesel, 5T heavy, telehandlers, box75, curtain18 and
   crane18 are not selectable in Forklift Frenzy, have no gameplay physics/collision, and are not in
   any save. Existing gameplay rigs share only their geometry builder — data, physics, collision and
   saves are untouched (materials are cloned before any showroom change).
3. **Payload / lift / reach are display class envelopes**, not load charts. Telehandler boom and
   stabiliser motion is cosmetic; there is no stability or load-moment calculation and the
   stabilisers do not have to be deployed before raising the boom. The crane has no outriggers and
   no load chart.
4. **Telehandler class numbers are tuned to the geometry** (6.01 / 9.04 / 13.96 m fork-tip lift at max
   elevation + full extension, tilt 0) — measurements in this document reflect the in-engine rig, not
   any real machine.
5. **Box / curtain variants are exterior-only solids** — no interior, no cargo grid, no door
   animation. The box is a box body; curtains are solid panels with straps/bows. Plates show
   `VS75 BOX`, `VS18 CUR`, `VS18 CRN`.
6. **Collision proxies are coarse boxes** for visual/debug reference (chassis, mast, boom, head,
   carriage/attachment, stabilisers, cab, body/crane). They are not physics colliders and are not
   used for hit detection.
7. **Stats are measured with the default pallet forks** and stowed stabilisers. Switching attachment
   or raising the boom changes the live frame's triangle/draw-call counts, while the inspector's
   model stats remain the default-attachment measurement (documented in the card as "measured").
   `drawCallsLive`/`trianglesLive` reflect the real frame (including shadow passes).
8. **FPS numbers are environment-dependent.** Headless Chrome SwiftShader readings (20–60 fps) are
   not representative of real devices; no physical phone/tablet performance measurement was made by
   this workstream. DPR is capped at 1.75 (1.5 on coarse pointers); shadow map 2048 (1024 coarse);
   geometry per rig 1.5k–5.2k triangles; no post-processing, no external network requests.
9. **Screenshot export** captures the 3D stage (what is between the chrome) at 960–1600 px wide plus
   the brand footer; the download is a blob `<a download>` and may be blocked in embedded webviews
   (reported in toast + `lastScreenshot.downloaded`). Footer text uses the loaded `Nunito` fallback
   stack — in the headless self-check the system fallback was used. Export is always a clean 3D
   frame; UI chrome is never included.
10. **Reduced motion** makes camera transitions instant and beacon/out-of-range motion steady but
    still runs user-initiated wheel spin / boom / stabiliser tests (explicit animation controls).
11. **Heavy assets compare**: two large trucks side by side on a 390 px portrait stage are small by
    geometry (long vehicles in a narrow viewport); collapsing the sheet helps, rotating to landscape
    gives the compact three-column layout with the full stage. Compare view defaults to two rigs on
    the same camera (not split-screen per-vehicle cameras).
12. **Wheel spin does not drive the vehicle**; there is no drive-around mode in the studio, and the
    gameplay forklift physics/controls are untouched.
13. **Temporary preview harness removed.** The CDP self-check ran against a localStorage-free
    `src/showroom/__preview.*` page that is deleted; only the library, tests and this document remain
    in the deliverable. Home integration, Playwright coverage and final release QA belong to the
    lead's files (`src/ui/app.ts`, `src/style.css`, E2E tests, QA report).

---

## 9. File map

| File | Role |
|---|---|
| `src/showroom/vehicle-catalog.ts` | Pure catalog: 18 vehicles, groups, colours, liveries, attachments, steering helpers, formatters. No THREE/DOM. |
| `src/showroom/showroom-types.ts` | Shared public types: `ControlState`, `OverlayState`, `ShowroomDebugState`, `ScreenshotInfo`, `ShowroomOptions`. |
| `src/showroom/vehicle-stats.ts` | Pure stats: `computeModelStats`, triangle counting, texture details, `compareRows`, `FrameRateMeter`. |
| `src/showroom/orbit.ts` | Pure orbit camera rig: presets, fit distance, orbit/zoom/pan, damping, reduced-motion snap. |
| `src/showroom/attachments.ts` | Five carriage-frame attachments (pallet forks, extended forks, bucket, lifting jib, handling clamp). |
| `src/showroom/telehandler-rig.ts` | Three telehandler classes: wheels, cab, telescopic boom, rams, tilt head, stabilisers, `teleForkTip`. |
| `src/showroom/showroom-models.ts` | Rig assembly: forklift/telehandler/flatbed adapters, material cloning + roles, decals, plates, lights, polygon proxies, markers, crane/box/curtain trim, handle contract. |
| `src/showroom/vehicle-showroom.ts` | `VehicleShowroom` overlay: renderer, scene, input, UI, compare, clean, screenshot, debug state. |
| `src/showroom/showroom.css` | Scoped studio chrome: desktop/compact/mobile layouts, safe areas, 44 px targets, focus, reduced motion. |
| `tests/showroom.test.ts` | 41 pure tests (catalog, stats, orbit, procedural rigs). |
| `docs/VEHICLE-LIBRARY.md` | This document. |

For any future asset-replacement work: the vehicle entries are the stable IDs (`compact-electric`,
`counterbalance`, `diesel-35`, `heavy-duty`, `heavy-5t`, `rough-terrain`, `tele-compact`, `tele-9m`,
`tele-14m`, `dropside35`, `flatbed75`, `rigid18`, `rigid26`, `artic44`, `stepframe`, `box75`,
`curtain18`, `crane18`). If an imported GLB is ever added, it must be labelled as imported and
`assetKind`/`version`/`source` updated honestly — nothing in this build pretends to be one.

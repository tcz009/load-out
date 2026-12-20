# Truss Master — Construction Engine

**Module:** `src/truss/**` · **Overlay:** `TrussMaster` · **Tests:** `tests/truss.test.ts`, `tests/truss-master.test.ts`
**Delivered for:** LOAD OUT v2.0 (Phase 5–7). Stylised entertainment puzzle — **not** engineering advice, a load chart or a substitute for a qualified rigger.

The Truss Master vertical slice is one self-contained overlay that owns its WebGL renderer, its UI, its data model and its own localStorage keys. It never edits the existing LOAD OUT save keys (`loadout.save.v2`, `loadout.forklift.v1`) and never opens a second audio context — it plays SFX through the shared `AudioEngine`.

---

## 1. Architecture at a glance

```
src/truss/
  types.ts          Vec3/GridPos, PlacedPiece, LevelDef, Issue, helpers (pure)
  components.ts     52-part catalogue + orientation bases + canonicalisation + world ports (pure)
  placement.ts      occupancy keys, port mating index, structure validation, checkPlacement, diff (pure)
  engine.ts         ConstructionEngine: stock, place/remove, undo/redo, snap candidates, hints, goals (pure)
  levels.ts         data-driven builder DSL + 20 career blueprints (pure)
  modes.ts          9 modes, run configs, Missing Piece / Fix It plans, stars, scoring, daily seed (pure)
  progress.ts       localStorage profile: stars, best, achievements, daily streak, settings (pure + injectable Storage)
  drawings.ts       equipment list, dimensions, exploded offsets, SVG front/side/plan/iso + sheet + CSV (pure)
  studio.ts         Blueprint Studio design model, validation, import/export, library persistence (pure)
  scene.ts          Three.js presentation layer: shared geometry, ghost/blueprint groups, camera, confetti
  truss-master.ts   TrussMaster overlay: DOM, screens, pointer/keyboard, palette, viewer, Studio, results
  truss.css         All overlay styling, responsive + safe areas (imported from truss-master.ts)
  index.ts          Public entry point and re-exports
tests/
  truss.test.ts         engine, catalogue, goalpost, all 20 levels, drawings (31 tests)
  truss-master.test.ts  modes, plans, stars, daily, progress, Studio, import/export (35 tests)
docs/
  CONSTRUCTION-ENGINE.md (this file)
  BLUEPRINT-STUDIO.md
```

**Purity boundary.** Every file above except `scene.ts`, `truss-master.ts`, `truss.css` and `index.ts` is pure TypeScript: no Three.js, no DOM, no `window`. The pure layers are unit-tested in Node with Vitest through `tests/truss*.test.ts`. `index.ts` re-exports both the overlay and the pure API.

**Units.** One lattice cell is **0.5 m** (`GRID_UNIT_M = 0.5`). Anchors and port positions are integer grid cells; the 3D layer multiplies by 0.5 when building geometry. `mToGrid()` / `gridToM()` convert. The renderer works in metres; engine state is always in grid cells.

---

## 2. Component schema (`ComponentDef`)

| Field | Meaning |
|---|---|
| `id`, `name`, `short` | Stable id (`box-2`, `box-corner-2way`), full name, palette label. Ids are the export/import contract — never rename them in a save-compatible change. |
| `category` | `truss` · `junction` · `coupler` · `rigging` · `support` · `clamp` · `fixture` · `led` |
| `family` | `box` · `tri` · `ladder` (truss cross-section / socket family) |
| `shape` + `variant` | Renderer/geometry switch + shape variant (`corner-2way`, `tee`, `cross`, `corner-3way`, `curve-90`, `tower`, …) |
| `paletteGroup`, `paletteOrder` | Palette tab (`support`, `box`, `tri`, `ladder`, `rigging`, `lighting`) and sort order. Supports are the first tab. |
| `weightKg`, `ballastKg` | Rigging weight used by the equipment list & stability report. Ballast blocks add 25 kg of `ballastKg`. |
| `span` / `height` | Grid cells along local +X for trusses, or height for `tower-mast`. |
| `orientationMode` | `axis` (6: +X, +Z, −X, −Z, +Y, −Y) · `yaw` (4) · `cube` (24 proper rotations) · `fixed` (1). |
| `ports` | Local connection points: `{ id, pos, dir, kind, gender, trussEnd?, mount? }`. `dir` is the **outward** direction. |
| `occupancy` | Lattice claim: `truss`, `node`, `ground`, `tower`, `outrigger`, `fixture`, `led`, `nodeAux`. |
| `support` / `stabiliser` / `tags` | Ground anchors for the connectivity graph; stabilisers for the 3 m rule; search/tag metadata. |

### 2.1 Catalogue (52 components)

- **Straight truss sections — 21.** `box`, `tri`, `ladder` × `0.5, 1, 1.5, 2, 2.5, 3, 4 m` (ids like `box-2`, `tri-2.5`, `ladder-0.5`). Two **male spigots** at local `[0,0,0]` (dir −X) and `[span,0,0]` (dir +X). Weights: box 5.6 kg/m, tri 4.3, ladder 3.4.
- **Junctions — 15.** Per family: `corner-2way` (90° L, 2 sockets), `corner-3way` (3 sockets: −Y, +X, +Z), `tee` (3: ±X, +Z), `cross` (4: ±X, ±Z), `curve-90` (2: +X, +Z, swept arc). All `cube` orientation except `curve-90` (`yaw`). Female sockets.
- **In-line couplers — 3.** `{family}-coupler`: female sockets at ±X, `axis` orientation. Joins two male spigots end-to-end; the "spigot + pin / R-clip" is modelled on the coupler body.
- **Rigging — 4.** `brace-30`, `brace-45`, `brace-90` (angled corner gussets) and `safety-clip` (R-clip). Each claims an `aux` slot on a junction or coupler node; one rigging item per node.
- **Supports — 4.** `base-plate` (universal socket facing +Y, `ground` occupancy, `support`), `tower-mast` (2 m self-supporting mast with a universal top socket; `tower` occupancy, `support`), `outrigger` (1.5 m ground leg, `yaw` 4, `stabiliser`), `ballast` (25 kg block, `ground`, `stabiliser`).
- **Clamp — 1.** `clamp`: half-coupler, `mount` male socket facing −Y + `fixture` female socket facing +Y; `fixed` orientation.
- **Fixtures / LED — 4.** `light-par` (LED par wash, 3.2 kg), `light-beam` (moving-head beam, 5.8 kg), `led-panel` (2 m × 1 m, `led` occupancy 4×2 cells, 9.5 kg), `ring-hoop` (1.5 m LED hoop, 4.0 kg). All are `yaw` (0..3) with a single `fixture` male socket facing −Y and hang below their anchor.

### 2.2 Orientation bases and canonicalisation

`basisFor(mode, index)` returns a right-handed axis basis `{ex, ey, ez}` (local X→ex, Y→ey, Z→ez); `localToWorld()` / `rotateVec()` transform ports and offsets. The 24 cube bases are generated from every ordered pair of perpendicular axis directions (`ex × ey = ez`). Yaw = the four bases with `ey = +Y`. Axis = `+X, +Z, −X, −Z, +Y, −Y`.

`canonicalizePlacement(comp, {componentId, anchor, orientation})` removes representation duplicates so two players who build the same thing get the same key:

- Linear trusses and couplers always run **+X, +Z or +Y from their low end**; a truss built from its far end is walked to the low end and flipped (e.g. anchor `[8,4,0]`, −X → anchor `[4,4,0]`, +X).
- Cube-mode junctions collapse rotations with the same **socket-direction set** to the lowest matching rotation (a corner has 12 distinct L orientations; symmetric labels collapse).
- Yaw/fixed pieces keep their index.

`pieceKey(p)` = `` `${componentId}@${x},${y},${z}#${orientation}` `` of the canonical placement. Target matching, blueprint diffs, ghost lookup, hints and Studio selection all use canonical keys. `worldPortsFor()` returns world ports, **including generated clamp mount points** for horizontal trusses: at local x = 2, 4, 6, … cells (one every metre) strictly before the end; vertical trusses expose no clamp mounts in this simplified model.

---

## 3. Connection model

### 3.1 Port mating

A pair of ports can mate iff:

1. **Position** — same world position (exactly, integer grid).
2. **Direction** — opposite: `dot(a.worldDir, b.worldDir) ≤ −0.999`. Socket directions are *outward*, so a truss spigot pointing +X plugs into a socket pointing −X.
3. **Kind** — `a.kind === b.kind` **or either is `universal`** (only base plates and tower masts carry universal sockets, so any truss family can stand on them).
4. **Gender** — one male and one female (`either` would also match, unused by the current catalogue).

Everything else is an explicit, explainable failure. `describeIncompatibility()` powers the feedback; `explainNoPlacement()` covers the "no snap candidate" case:

| Attempt | Issue code | Example message |
|---|---|---|
| Light / LED onto a bare truss mount | `incompatible-port` | "That is a bare truss mount. Clip a half-coupler clamp there first, then hang the fixture." |
| Tri truss into a box corner socket | `incompatible-port` | "Socket mismatch: this needs a box truss connection, not a tri truss one." |
| Two truss spigots directly | `incompatible-port` | "Two spigots cannot join directly. Fit a junction or an in-line coupler." |
| Piece into a connected socket | `port-busy` | "That socket is already connected." |
| Free spigot touching another part without a junction/coupler | `unjointed-end` | "That truss end is touching another part without a junction or coupler. Fit a connector there." |
| Nothing to connect to | `not-connected` | "That part has nothing to connect to. Snap it to a free, matching socket." |
| Attached only to an ungrounded cluster | `not-grounded` | "That part is not connected to a grounded support yet." |
| Stock exhausted in a stock mode | `no-stock` | "No Box truss 2 m left in stock. Remove one to reuse it." |
| Lattice overlap | `occupied` | "That space is taken by Box truss 2 m." |
| Outside the build zone / off-grid / wrong height | `out-of-bounds`, `bad-anchor` | "That would stick outside the build zone." / "Base plates, masts, outriggers and ballast must sit on the ground." |

**Port-bucket matching.** At each world position, `buildIndex()` runs a tiny exhaustive maximum matching over compatible opposite-direction pairs. This is what makes stacked ports at one node work: at a clamped mount the bucket contains the truss mount (+Y, mount, female), the clamp mount (−Y, mount, male), the clamp fixture socket (+Y, fixture, female) and the fixture spigot (−Y, fixture, male) — the two compatible pairs match and the "incompatible" opposite pairs are simply not chosen. Only **unmatched truss-end spigots** are then inspected for `incompatible-port` / `unjointed-end`.

### 3.2 Typical chains

- Base plate `socket` (universal, +Y) ↔ truss `start` spigot (−Y) → truss stands vertically (`orientation 4`).
- Truss top spigot (+Y) ↔ junction socket (−Y) — a `corner-2way`, `corner-3way` or `tee` rotated so one socket faces the tower; the remaining sockets face the beams.
- Truss spigots at both ends ↔ two junction/coupler sockets.
- Horizontal truss mount (generated, +Y, kind `mount`) ↔ clamp `mount` (−Y) ↔ clamp `fixture` (+Y) ↔ fixture `fixture` (−Y) → light/LED/hoop.
- `universal` sockets on base plates/masts also let a tri or ladder leg stand on any base.
- **No mounting on vertical trusses** (clamps attach only to generated horizontal mounts) — documented limitation.
- **One clamp = one fixture**: the single fixture socket can be consumed once.
- **One rigging aux per junction node**: braces, R-clips share the `aux:{x}:{y}:{z}` key.
- LED panels claim a 4×2-cell screen volume (`led:` keys), so two LEDs hung 1 m apart with 2 m panels are rejected as overlapping.

### 3.3 Occupancy keys

| Piece | Keys |
|---|---|
| Truss | `e:x,y,z:axis` for every unit edge cell along the span + `n:x,y,z` for every **interior** node. End nodes stay free so junctions/couplers can sit there. |
| Junction / coupler | `n:x,y,z` |
| Base / ballast | `gn:x,z` (ground cell) |
| Tower mast | `gn:x,z` + vertical edge cells + interior nodes |
| Outrigger | `gn` for the 3 ground cells ahead of its support anchor |
| LED | `led:x,y,z` for its 4×2 cell screen volume (symmetric for yaw 0/2, 1/3) |
| Brace / R-clip | `aux:x,y,z` |
| Clamp / lights / hoop | none — policed purely by sockets |

Endpoints of trusses are free in occupancy; clashes there are caught by port analysis or the unjointed-end rule.

### 3.4 Grounding, attachments and stability

`buildIndex(pieces, grid?)` builds an undirected graph:

- **Roots** — `base-plate` and `tower-mast` (`support: true`).
- **Mate edges** — every matched port pair.
- **Attachments** — `outrigger` is attached to a support at the same anchor; `ballast` to a support within Chebyshev distance 1 (ground); `brace`/`safety-clip` to the junction/coupler at the same anchor.

A piece is **grounded** iff reachable from a root. Every ungrounded piece produces an `unsupported` error. A non-empty structure with no support produces `no-support`.

**Stability rule.** Structure height is the highest socket/anchor above ground (grid Y × 0.5 m; truss centre line, not cross-section thickness). If **height ≥ 3.0 m** and there is no `outrigger` or `ballast` (`stabiliser: true`), validation emits `needs-stabiliser`. This is why the lighting tower (4 m), festival entrance (4 m), corporate stand (3 m), outdoor structure (4 m), concert/festival/arena/stadium (4 m/6 m) targets include stabilisers. `stabilityFromIndex()` also reports weight, ballast kg, supports, lights, LED count and hoops for the HUD and equipment list.

`validateStructure(pieces, grid)` returns `{ ok, issues, report, index }`; `buildIndex()` is also used by `checkPlacement()` for single-placement validation, so **the snap preview, hint solver, blueprint targets, Studio validation and imports all pass through the same rules**.

### 3.5 The single-placement check (`checkPlacement`)

1. Component exists, orientation in range, anchor integers; canonicalise.
2. Stock (when the context has a stock ledger) → `no-stock`.
3. Bounds: anchor, all occupancy cells and all world ports inside `grid` (`width × depth × height` cells) → `out-of-bounds`.
4. Occupancy keys vs the current index → `occupied`.
5. Ground pieces must have `anchor.y === 0` → `bad-anchor`.
6. Support adjacency: outrigger needs a support at its anchor; ballast a support within 1; brace/clip a junction/coupler at its anchor → `needs-support` / `no-aux`.
7. For every candidate port, inspect opposite existing ports at that position: free compatible → mate; compatible but mated → `port-busy`; opposite but incompatible → `incompatible-port`.
8. Unmatched candidate truss ends must not touch other parts; existing free truss ends at positions the candidate touches must be mated by it → `unjointed-end`.
9. Grounding: the new piece must be a support itself, or be mated to a grounded existing piece, or attach (outrigger/ballast/brace) to a grounded part → `not-connected` / `not-grounded`.
10. Return `{ ok, issues, placement (canonical), comp, mates }`; errors are de-duplicated by code+message.

---

## 4. `ConstructionEngine`

```ts
new ConstructionEngine({ grid, target?, initialPieces?, stock? })
```

| Member | Behaviour |
|---|---|
| `pieces`, `stock`, `grid`, `target`, `initialPieces`, `initialStock` | Live state. `stock === null` = unlimited/full palette. `stock` is a `{componentId: remaining}` ledger for Limited Stock / Missing Piece. |
| `check(raw)` | `checkPlacement` against the current index without mutating. |
| `place(raw)` → `{ ok, piece?, key?, issues }` | Validates with `checkPlacement`, canonicalises, pushes an undo snapshot, decrements stock, clears redo. A rejected placement never mutates state. |
| `remove(key)` → `{ ok, piece?, issues }` | Removes by canonical key, returns stock, pushes undo snapshot. |
| `undo()`, `redo()`, `canUndo`, `canRedo`, `reset()`, `load({pieces?, stock?})` | Snapshot stack (up to 200); `reset()` restores `initialPieces` + `initialStock` and clears history. |
| `getIndex()` | Cached `BuildIndex` (rebuilt on any mutation). |
| `getCandidates(componentId)` | Every **valid** magnetic snap candidate for that part in the current state; cached per revision. Sorted target matches first, then orientation, then key. |
| `pickCandidate(componentId, hitGrid)` | Nearest candidate to the pointer (grid units). Blueprint-matching candidates get a −1.6 grid pull; acceptance radius is 8 cells (13 for a target match), so a tap far from the rig does not snap to a random socket. |
| `rotateCandidate(componentId, current, dir, hitGrid?)` | Cycle candidates that share the current anchor (also used by reasoning/tests). |
| `explainNoPlacement(componentId, hitGrid)` | Friendly reason when `pickCandidate` is null (uses the nearest port / support context). |
| `evaluateGoal(targetOverride?)` | `{ diff, structureOk, issues, report, complete, structureReady }`. `complete` requires a **non-empty** target, an exact target multiset and a structurally valid rig. Free Build (empty target) never auto-completes. |
| `getMissingKeys()` | Canonical keys of blueprint pieces currently missing (used for target-match scoring & ghost). |

**Snapshot** = `{ pieces, stock }`. Undo includes stock, so undoing a placement returns the part to Limited Stock; redo takes it again. A successful placement, removal, undo or redo resets the current hint/preview and the UI rotation offset.

### 4.1 Magnetic snap candidates

`getCandidates(comp)` (all validated by `checkPlacement`):

1. **Socket-driven (`kind: 'port'`)** — for every existing **free** port × every orientation of the candidate × each candidate port: if kinds/genders are compatible and directions oppose, compute the anchor `free.worldPos − rotate(basis, q.pos)`; keep integer anchors; canonicalise and de-duplicate. This covers: truss to base/junction/coupler; corner/junction onto a free spigot; clamp onto a generated mount; fixture onto a clamp socket; coupler onto a free spigot. It also lets a junction mate multiple spigots at once (the full `checkPlacement` pass sees all coincident ports).
2. **Ground (`kind: 'ground'`)** — for `base-plate` and `tower-mast`: every free ground cell (`gn`) inside the grid.
3. **Support-mounted (`kind: 'support'`)** — `outrigger`: for each support × 4 yaws; `ballast`: free ground cells within Chebyshev 1 of a support.
4. **Node rigging (`kind: 'aux'`)** — `brace-*` / `safety-clip`: at every junction/coupler anchor.

Each candidate carries `{ placement, key, focus (centre of the piece's extents, grid units), kind, mates, targetMatch }`. The overlay picks the candidate nearest the raycast hit (converted to grid units) with the target-match bonus. **Rotate** (`Turn L/R`, `R` / `Shift+R`, or the big buttons) cycles candidates at the current preview anchor when more than one orientation fits there; otherwise it shifts a rotation offset applied at the same anchor on the next pick. After a placement the offset returns to 0.

### 4.2 Hints and the solvability proof

`computeHint(engine, target)`:

1. Compute the target diff. If there are **extra pieces** not on the blueprint (wrong or stray pieces, including Fix It faults), the hint is `{ kind: 'remove', piece, key }` — remove the first stray.
2. Otherwise scan the missing target pieces **in target order** for the first one whose exact canonical pose is in `engine.getCandidates(componentId)`; return `{ kind: 'place', piece, key }`.
3. Otherwise `{ kind: 'none', message }` (already complete, or the player has painted themselves into a corner → undo/reset).

`hint()` in the overlay increments `stats.hints`, draws a pulsing gold ghost at the hinted pose (`scene.setHint`) or a gold selection box around the stray piece, and speaks an existing Gaffer clip ("Here you go. One little nudge in the right direction."). Every hint is a legal move; the player still has to make it.

`solveWithHints(engine, target)` repeatedly applies hints through the real `place()` / `remove()` rules until complete (bounded). This is the **solvability proof** used by the tests:

- Every career target is valid (`validateStructure`), every target piece is placeable in order, and the hint solver builds all 20 blueprints from empty with `placed === pieces.length`, `removed === 0`.
- Every level × mode configuration (140 combinations: build, missing, fix, limited, clock, memory, daily) solves via the same rules from its configured initial state.
- Missing Piece plans (pre-built prefix + missing stock) solve; Fix It plans (2 faults) solve after removing both wrong pieces and placing the two correct ones.

`orderTargetPieces(rawPieces, grid)` turns an authoring-order target (or a shuffled imported one) into a real build order by repeatedly placing the first raw piece that passes `engine.check()`. `levels.ts` runs it at module load; if a blueprint can't be ordered it logs loudly and the tests fail.

### 4.3 `diffPlacement(placed, target)`

Multiset difference over canonical keys: `{ matched, total, missing, extra, missingKeys, extraKeys, exact }`. Feeds the HUD ("Blueprint 9 / 12"), ghost selection (ghost = missing target pieces), hints (extras first), `getMissingKeys()` and result logic. A wrong fixture swapped at the right anchor counts as one extra + one missing.

---

## 5. Modes (`modes.ts`)

Nine modes, all driven by the same engine. `buildRunConfig(mode, level, {dateKey?})` returns a `ModeRunConfig { target, initialPieces, initialStock, timed, timeLimitSec, exitRequired, previewSec, blueprintHiddenAtStart, starsEnabled, showGhostAtStart, dailyDate?, faults }`.

| # | Mode | id | Start | Inventory | Timing | How a run ends | Stars |
|---|---|---|---|---|---|---|---|
| 1 | **Build It** (default) | `build` | empty | full palette | none | target matched + valid | 3★ no hints & ≤2 wrong taps · 2★ ≤1 hint & ≤5 · else 1★ |
| 2 | **Missing Piece** | `missing` | pre-built prefix | stock = missing pieces only | none | target matched + valid | as Build It |
| 3 | **Fix It** | `fix` | target with 2 faults | full palette | none | wrong pieces removed, correct parts placed | as Build It |
| 4 | **Against the Clock** | `clock` | empty | full palette | countdown `par.timeSec` | auto-completes on target match; timeout = fail | 3★ ≥50% time left · 2★ ≥20% · else 1★ |
| 5 | **Limited Stock** | `limited` | empty | stock = exact target multiset | none | target matched + valid | as Build It |
| 6 | **Memory Build** | `memory` | empty; blueprint shown `previewSec`, then hidden | full palette | preview + optional peeks | target matched + valid | 3★ 0 peeks & ≤2 wrong · 2★ ≤2 peeks/attempts & ≤6 · else 1★ |
| 7 | **Get Out** | `getout` | empty | full palette | countdown | target match **arms GET OUT**; must press GET OUT before time runs out; timeout = fail | 3★ out with ≥50% left · 2★ ≥20% · else 1★ |
| 8 | **Free Build** | `free` | empty sandbox (no target) | full palette | none | never auto-completes; "Save it to Blueprint Studio" | sandbox — no stars, no score |
| 9 | **Daily Blueprint** | `daily` | date-seeded blueprint | full palette | none | target matched + valid | as Build It; first completion of the day is the ranked attempt, replays unranked; consecutive days build a streak |

### 5.1 Missing Piece plan

`getMissingPlan(level)` (cached): let `k` start at `min(5, max(2, ceil(n × 0.22)))` and shrink to 1. The pre-built rig is the target prefix `[0, n−k)`; the missing pieces are the target suffix `[n−k, n)`; stock = counts of the missing pieces. Because a target is a valid build order, any prefix is a valid rig and the suffix solves in order — the plan is still proven with `solveWithHints` before being accepted (fallback: no pre-built pieces with full blueprint stock).

### 5.2 Fix It plan

`getFixPlan(level)` (cached) injects exactly two faults into the target at the same anchors/orientations:

1. **Fixture swap** — the first `light-par` ↔ `light-beam` (or, if neither exists, `led-panel` → `light-par`); both use the same `fixture` socket, so the rig still connects, it's just wrong.
2. **Short truss** — the last truss in the target that has a shorter catalogue sibling is replaced by the next size down of the same family, keeping its anchor and orientation (e.g. `box-4` → `box-3`, 0.5 m…1 m shorter). The far end no longer reaches its junction, so the rest of that branch becomes disconnected/wrong until the part is swapped back.

The fix is: compare with the blueprint, remove the two wrong pieces, place the two correct ones. Hints remove both extras first, then place both missing parts. `ModeRunConfig.faults` lists `{ index, expected, actual, note, kind }` for the HUD/description.

### 5.3 Daily Blueprint

- `dateKeyOf(date)` → local `YYYY-MM-DD`; `previousDateKey()` handles month / year / leap boundaries.
- `dailyIndexFor(dateKey)` = `hashString('loadout-truss-daily:' + dateKey) % LEVELS.length`; `getDailyLevel(dateKey)` returns a copy of the chosen blueprint with `id: daily-<date>`, `kind: 'daily'`, name `Daily Blueprint · <level>`.
- Same date → same blueprint for every crew; the hub shows the date, streak, best streak and today's ranked result.
- `applyRunResult` records the **first completed daily run of the day** in `daily.history[dateKey]`, sets `lastDate/lastStars`, and updates the streak: previous calendar day completed → `streak + 1`; a gap → reset to 1; same-day replays never change the record. `dailyDone(progress, dateKey)` checks today's record. History is trimmed to 60 dates.
- Daily runs are untimed Build It rules with full palette + ghost.

### 5.4 Stars & scoring

`computeStars(cfg, stats)` implements the table above. `stats: { hints, errors, peeks, elapsedSec, remainingSec, completed, exited }`. `errors` counts rejected placements (invalid taps / failed snaps); it does not count valid-but-off-blueprint placements (those are surfaced through the diff/HUD and hints).

`scoreRun(cfg, stats, stars)` = `600 + 300×stars + timeBonus − (100×hints + 75×peeks + 25×errors)`, clamped ≥100; `timeBonus = min(600, remaining×4)` for timed modes or `min(600, max(0, limit − elapsed)×2)` for untimed modes; 0 when incomplete or when `stars === 0`. Free Build always scores 0.

`starRuleText(cfg)` gives the HUD/result reminder.

### 5.5 Free Build → Studio

`Save it to Blueprint Studio` validates the current rig (`validateStructure`, ≥2 pieces), creates a design from the placed pieces (`loadout.truss.studio.v1`), records the `studio-designer` achievement and opens that design in the Studio editor. Free Build can build on the `FREE_BUILD_LEVEL` workspace (30×24×16 cells); the Studio can also start from a blank grid or from a copy of any career blueprint.

---

## 6. The 20 blueprints (`levels.ts`)

All are `schema: 'loadout.truss.level'`, `version: 1`, `kind: 'career'`, authored through a small rig DSL (`Rig`: `stack`, `cornerTowers`, `gridTop`, `beam`, `junction`, `light`, `led`, `hoop`, `outrigger`, `ballast`, `brace`, `clip`, `mast`) and finalised by `orderTargetPieces`. `par.timeSec = max(60, 30 + 6 × pieces)`.

| # | Name | id | Parts | Grid (cells) | Top of steel | Family | Theme | Diff | Par |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Goalpost | `goalpost` | 12 | 22×10×10 | 2.0 m | box | warehouse | 1 | 102 s |
| 2 | Entrance Arch | `entrance-arch` | 18 | 26×16×12 | 2.5 m | box | festival | 2 | 138 s |
| 3 | Square Exhibition Stand | `square-exhibition-stand` | 26 | 22×22×10 | 2.0 m | box | expo | 2 | 186 s |
| 4 | DJ Booth Surround | `dj-booth-surround` | 30 | 24×20×12 | 2.0 m | ladder | night | 2 | 210 s |
| 5 | Lighting Tower | `lighting-tower` | 16 | 26×20×14 | 4.0 m | tri | night | 2 | 126 s |
| 6 | Rectangular Grid | `rectangular-grid` | 32 | 26×22×12 | 2.5 m | box | expo | 2 | 222 s |
| 7 | Exhibition Cube | `exhibition-cube` | 34 | 24×24×12 | 2.5 m | box | expo | 2 | 234 s |
| 8 | Multi-Section Stand | `multi-section-stand` | 38 | 28×15×12 | 2.0 m | box | expo | 3 | 258 s |
| 9 | Circular Rig | `circular-rig` | 44 | 28×28×14 | 3.0 m | box (curved) | festival | 3 | 294 s |
| 10 | Festival Entrance | `festival-entrance` | 19 | 28×20×16 | 4.0 m | box | festival | 3 | 144 s |
| 11 | LED Surround | `led-surround` | 34 | 24×24×12 | 2.5 m | box | night | 3 | 234 s |
| 12 | Corporate Stand | `corporate-stand` | 39 | 28×15×14 | 3.0 m | ladder | expo | 3 | 264 s |
| 13 | Exhibition Island | `exhibition-island` | 47 | 26×26×12 | 2.5 m | box | expo | 4 | 312 s |
| 14 | Grid with Internal Junctions | `grid-with-internal-junctions` | 49 | 28×28×12 | 2.5 m | box | arena | 4 | 324 s |
| 15 | Outdoor Structure | `outdoor-structure` | 47 | 30×22×16 | 4.0 m | box | outdoor | 4 | 312 s |
| 16 | Multi-Level Stand | `multi-level-stand` | 34 | 26×24×18 | 4.0 m | box | expo | 4 | 234 s |
| 17 | Concert Stage | `concert-stage` | 45 | 30×22×16 | 4.0 m | box | arena | 4 | 300 s |
| 18 | Festival Stage | `festival-stage` | 56 | 34×22×16 | 4.0 m | box | festival | 5 | 366 s |
| 19 | Arena | `arena` | 57 | 30×30×16 | 4.0 m | box | arena | 5 | 372 s |
| 20 | Stadium | `stadium` | 75 | 34×26×16 | 6.0 m | box (4 m + coupler + 2 m towers) | arena | 5 | 480 s |

**Coverage notes**

- **Goalpost (level 1)** is the proof-of-concept: 2 base plates, two 2 m box legs, two 90° corners (`{-Y,+X}` and `{-Y,−X}`), one 4 m box beam, a 45° corner gusset, two clamps and two fixtures (par + moving head) — 12 parts, 2.0 m top of steel, 4.0 m clear span, 5.0 × 1.0 × 2.5 m drawing envelope.
- Families: box is the mainstay; **ladder** carries DJ Booth Surround and Corporate Stand; **tri** carries Lighting Tower; every junction type appears across the set (`corner-2way`, `corner-3way`, `tee`, `cross`, `curve-90`, `box/tri/ladder-coupler`, including a `tri-coupler` in Lighting Tower and `box-coupler` in the Stadium's 6 m towers). Braces (`brace-45`, `brace-90`) and `safety-clip` appear in the relevant levels; `tower-mast`, `outrigger`, `ballast`, `led-panel`, `ring-hoop`, `light-par`, `light-beam`, `clamp`, `brace-30` are all in the catalogue (the first ten are used by the 20 career blueprints; `brace-30` is palette-only).
- Grid `width/depth/height` is in **cells** (0.5 m). Targets keep at least a 5-cell margin where outriggers/ballast extend.
- Themes drive the 3D environment colours only (`warehouse`, `festival`, `expo`, `arena`, `night`, `outdoor`).
- Every blueprint lists `skills[]` and `technicalNotes` (shown in the data, used in docs/tests).
- The 20 names follow the requested brief: goalpost, entrance arch, square exhibition stand, DJ booth surround, lighting tower, rectangular grid, exhibition cube, multi-section stand, circular rig, festival entrance, LED surround, corporate stand, exhibition island, grid with internal junctions, outdoor structure, multi-level stand, concert stage, festival stage, arena, stadium.

## 7. Blueprint viewer & drawings (`drawings.ts`, `scene.ts` viewer)

The viewer is an in-overlay mode over the same 3D canvas (so it is always generated from the same target data). It is available from play (Build It, Missing Piece, Fix It, Against the Clock, Limited Stock, Get Out, Daily) and from the Studio; it is intentionally disabled in Memory Build (use Peek) and Free Build (no target).

- **Full colour** target vs **Ghost** overlay (transparent cyan); **exploded** slider 0–100% (pure `explodedOffset(piece, rigCenter, factor)`; fixtures lift +3.2 grid, clamps +2.0, rigging +2.4, supports slide out, structure lifts slightly).
- Views **Iso / Front / Side / Plan**. Iso is a perspective orbit; Front/Side/Plan switch to an `OrthographicCamera` (drag = pan, wheel/pinch = zoom, Reset). Zoom buttons and keyboard +/- also work.
- **Labels / Dimensions** toggle the SVG drawing; the **Drawing** panel shows the current view's SVG (component labels + overall W/D/H dimension lines), the equipment list (quantities, weights, lights/LED/hoops/clamps/braces counts), and download buttons for the current view SVG, a full 4-view sheet SVG and (via CSV in the Studio) the equipment CSV.
- `drawingSvg(pieces, view, opts)` → standalone SVG string; `drawingSheetSvg(pieces, title)` → 4 views + schedule; `equipmentCsv(pieces)`.
- `dimensionsOf(pieces)` = overall envelope from the same `placementExtent` values that frame the camera: goalpost = **5.0 m W × 1.0 m D × 2.5 m H**, 12 parts, 82.4 kg (2 × base 8.5 kg, 2 × box-2 11.2 kg, box-4 22.4 kg, 2 × corner 4.5 kg, brace 1.4 kg, 2 × clamp 0.6 kg, par 3.2 kg, beam 5.8 kg).
- Full-screen uses the Fullscreen API on the overlay root (`⛶ Full screen`); if refused, a toast explains. All rendering resources are shared per component (`geoCache`: body geometry + optional emissive glow geometry) and disposed in `TrussScene.dispose()`; DPR is capped at **1.5**; shadow map is 1024 and uses `PCFShadowMap` (Three r187 removed `PCFSoftShadowMap`).

**Exploded + ghost + front** from the delivered smoke run: 3D ghost pieces separate from the frame, LED halos and lamp discs glow, and the SVG front elevation shows labels/dimensions.

---

## 8. Progression & storage (`progress.ts`)

**Keys (separate from existing saves):**

- `loadout.truss.v1` — the progression profile.
- `loadout.truss.studio.v1` — the Blueprint Studio design library.

`TrussProgress` (v1):

```ts
{
  version: 1,
  stars: Record<levelId, 0..3>,                 // best stars per career blueprint
  best: Record<levelId, { stars, bestScore, bestTimeSec, hints, errors, completions, lastPlayedAt }>,
  modes: Partial<Record<modeId, { played, completed, bestScore, bestStars }>>,
  achievements: string[],
  daily: { lastDate, lastStars, streak, bestStreak, history: Record<dateKey, DailyRecord> },
  stats: { runs, completions, hints, errors, peeks, totalScore, studioSaved, studioPlays },
  settings: { ghost, sound, familyFriendly },
  lastLevelId, lastMode
}
```

- **Unlocking:** level 1 is open; level `i` unlocks when level `i−1` has ≥1 star. `isLevelUnlocked`, `unlockedLevelCount`, `totalStars`, `levelsCompleted`.
- **`applyRunResult(progress, input)`** is pure (clones first, never mutates the input): updates mode stats, level best/stars (never lowers), unlocks the next level (`unlockedLevelId`), evaluates/–unions achievements, daily record/streak, stats. Returns `{ progress, newAchievements, newBest, starsImproved, dailyRanked, unlockedLevelId }`. Studio challenges (`studio: true`) count as a Build It mode run + `studioPlays`, never as a career level record. Failed runs count as played, not completed, and never touch stars/best/daily history.
- **Achievements (14):** first-rig, goalpost, clean-build, no-hints-five, halfway, rig-master, all-modes, speed-runner, get-out-clean, memory-ace, stock-keeper, daily-streak-3, studio-designer, studio-played. `evaluateAchievements(progress)` derives satisfied ids; unlocks are unioned so they never regress.
- **Storage:** `loadProgress(storage?)`, `saveProgress(progress, storage?) → boolean`, `clearProgress(storage?)`. Default storage is `window.localStorage`; an injectable `StorageLike` is used in tests. Corrupt JSON / wrong types / unknown ids / out-of-range values are sanitised (`sanitizeProgress`); storage exceptions (private mode, quota) never break play — the run still works in memory and save returns `false`.
- `updateSettings(progress, patch)` for the ghost/sound settings; the overlay reads `progress.settings.sound` before calling `audio.play` / `voice.speak`.
- Save is written on every finished run and every Studio save; the hub re-reads on entry.

**Gaffer & audio.** SFX go through the shared `AudioEngine.play(name)` (`click`, `select`, `place`, `invalid`, `rotate`, `tip`, `undo`, `pickup`, `complete`, `star`, `tick`). Gaffer lines are existing bundled voice-clip texts (checked against `GAFFER_VOICE_CLIPS`); if a line has a clip **and** a `GafferVoice` was supplied in options (and sound is on), it is spoken; otherwise the same line shows as a subtitle — never device TTS. `TrussMasterOptions.voice` is optional, so the overlay works with `{ audio, onExit }` alone. Subtitles always appear for ~3–5 s. Requested-phrase usage is via existing lines such as "Lovely jubbly!", "Textbook. Keep it coming.", "Beautiful. Tight, tidy and solid.", "Three stars! That’s a proper load. Beautiful work.", "Solid. Not a show-off yet, but solid.", "Nice job. Solid and balanced. One more push for a classic.", "It’s in. I’ve seen neater, but it’s in. Next time, make it sing.", "Here you go. One little nudge in the right direction.", "That won’t fit there. Have another look.", "Time’s up! Shake it off. Have another go.", "Fresh shift. Let’s have it."

---

## 9. `TrussMaster` overlay contract

```ts
import { TrussMaster } from './truss';

const truss = new TrussMaster(hostElement, {
  audio,            // shared AudioEngine
  voice,            // optional shared GafferVoice — omitted = subtitle only
  onExit: () => { /* parent destroys after calling onExit */ },
  storage,          // optional StorageLike (defaults to localStorage)
  now,              // optional () => Date (daily seed / tests)
});

// in the existing app rAF loop, while the overlay is active:
truss.update(dt);   // clamps dt, advances timers/camera/celebration/confetti, renders

// on close:
truss.destroy();    // listeners, timers, fullscreen, scene.dispose(), renderer.dispose(), root.remove()
```

It appends `<div class="tm-root" data-testid="truss-root">` to `host`, fixed full-screen (`position: fixed; inset: 0; z-index: 80`), owns one `<canvas class="tm-canvas">` + `THREE.WebGLRenderer`, and contains its own hub → play → Studio → viewer → result flows. The app shell only needs to mount/unmount it and drive `update(dt)`; `onExit` fires from the ✕ / close buttons (call `destroy()` in the handler like the Forklift Frenzy overlay).

**Screens:** `hub` (mode grid, 20-blueprint grid with locks/stars/best, daily card, Studio CTA, achievements) → `play` (HUD chips, palette, toolbar, hint banner, Gaffer subtitle, GET OUT button, result layer) → `studio` (Blueprint Studio) → `viewer` (blueprint viewer). Screen/phase are reflected on the root as `data-screen="hub|play|studio"`, `data-phase="preview|playing|ready-exit|result"`, plus `.is-blueprint-open`, `.is-getout-ready`, `.is-memory-preview`, `.is-fullscreen`.

**Controls**

- **Pointer/touch on the canvas:** tap = place the selected part at the magnetic snap (or quick-pick when tapping a ghost with no part selected; or select a Studio piece); drag = orbit (perspective) / pan (orthographic viewer); pinch = zoom; wheel = zoom. Hover (mouse) shows the green snap preview. Remove mode: tap a placed part to take it off (stock returns).
- **Palette:** collapsible bottom-left sheet; group tabs `Supports · Box · Tri · Ladder · Rigging · Lighting`; parts show stock counts in stock modes; selecting a part opens its description. Auto-switches to the first group that has stock.
- **Toolbar:** Undo, Redo, Turn L, Turn R, Hint (or Peek in Memory / Save in Free), Remove (hidden in Free), Reset, View (camera reset). In Studio: Undo, Redo, Turn L/R (selected piece), Delete, View. Buttons are large touch targets; keyboard `R` / `Shift+R`, `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z` / `Ctrl+Y`, `H`, `Delete`, `Esc` (close viewer / clear selection / deselect), `Space/Enter` = GET OUT when armed.
- **Top bar:** back to hub, mode + blueprint label, Ghost toggle, Blueprint viewer button, close overlay. In the viewer: close (back arrow or ✕ Close), display segmented control, view segmented control, Exploded slider, Labels, Dimensions, Drawing panel toggle, Spin, zoom −/+, Reset, Full screen. In the Studio: hub, title, close.
- **Studio:** name + theme fields; Save, Validate, Preview, ▶ Play challenge; New, Designs library, Duplicate, Delete, Import JSON, Export design JSON, Export level JSON, Export equipment CSV; validation box; equipment list; selection helper (drag to move, Turn, Delete). Tap a piece to select; drag it (more than 7 px) to move with snapping; with a palette part selected, tap a valid spot to place. Import opens a modal with a textarea + file picker; errors are listed inline.
- **Result layer:** headline, animated 3-star row, score/time/hints-or-peeks/wrong taps, new-best/achievement/unlock/daily badges, Gaffer quote, star rule reminder, and Next blueprint / Replay / Back to Studio / Hub buttons. Timeout/failed results show "Time’s up!" or "The gates locked!" with 0 stars.
- **Completion feedback:** camera fly-around + orbit, confetti (`InstancedMesh` 160 quads), per-fixture light cones with hue cycling, LED/hoop/lamp emissive pulsing, point light, celebratory `complete` + `star` SFX, and a Gaffer line (voice clip if available, otherwise subtitle).

**Safe areas / responsive:** paddings use `env(safe-area-inset-*)`; portrait ≤760 px gets a 2-column mode grid, single-column level list, palette + toolbar side-by-side at the bottom, and a top-anchored Studio sheet; ≤1000 px Studio stacking; landscape short screens (≤600 px height, ≥600 px wide) switch the toolbar to a bottom row and lift the palette; `prefers-reduced-motion` shortens animations. Touch targets are ≥42–48 px.

**DPR & performance:** DPR capped at 1.5; merged per-component geometry shared across placed, ghost, target, preview and hint meshes; materials shared; groups rebuilt only when a signature changes; candidate cache per engine revision; `ResizeObserver` + window resize; `renderer.dispose()` + `forceContextLoss()` on destroy; no network requests.

**QA / automation API (also see `BLUEPRINT-STUDIO.md`)**

- `getDebugState(): TrussMasterDebugState` — screen, phase, mode, levelId/name, blueprintOpen, selectedComponent, paletteGroup/open, removeMode, ghostEnabled, placed pieces, counts (`placedCount`, `targetCount`, `matched`, `missingCount`, `extraCount`), structureOk, complete, issues, hints, errors, peeks, elapsed/remaining, getoutReady, result, progress, studio, viewer, camera, hubMode, `palette` (id/name/stock list).
- `debugStartLevel(levelId, mode='build')`, `debugOpenMode(mode)`, `debugGoHub()`, `debugSelectComponent(id)`, `debugPlace(componentId, anchor, orientation)`, `debugAutoSolve({ exit?: boolean })` (uses the real hint + placement rules, ends at the result layer; presses GET OUT for Get Out unless `exit:false`), `debugGetOut()`, `debugExpireTimer()`, `debugOpenBlueprint(view?)`, `debugCloseBlueprint()`, `debugSetViewer(view)`, `debugOpenStudio(designId?)`, `debugSaveDesign()`, `debugPlayStudio()`, `debugStudioAdd(componentId, anchor, orientation)`, `debugReplay()`.
- Stable `data-testid`s: `truss-root`, `truss-canvas`, `truss-topbar`, `truss-hub`, `truss-modes`, `truss-mode-<id>`, `truss-level-<levelId>`, `truss-mode-detail`, `truss-daily-panel`, `truss-start-daily`, `truss-free-panel`, `truss-start-free`, `truss-open-studio`, `truss-achievements`, `truss-hud`, `truss-progress`, `truss-progress-text`, `truss-timer`, `truss-timer-text`, `truss-ghost-toggle`, `truss-blueprint-btn`, `truss-hub-btn`, `truss-exit`, `truss-mode-chip`, `truss-level-title`, `truss-palette`, `truss-palette-toggle`, `truss-tab-<group>`, `truss-part-<componentId>`, `truss-part-info`, `truss-clear-selection`, `truss-toolbar`, `truss-undo`, `truss-redo`, `truss-rotate-ccw`, `truss-rotate-cw`, `truss-hint`, `truss-remove`, `truss-reset`, `truss-camera-reset`, `truss-save-free`, `truss-getout`, `truss-getout-btn`, `truss-banner`, `truss-memory-banner`, `truss-issues`, `truss-gaffer`, `truss-toast`, `truss-result-layer`, `truss-result`, `truss-result-headline`, `truss-result-stars` (`data-stars`), `truss-result-score`, `truss-result-next`, `truss-result-replay`, `truss-result-hub`, `truss-result-studio`, `truss-viewer`, `truss-viewer-close`, `truss-viewer-close-bottom`, `truss-viewer-colour`, `truss-viewer-ghost`, `truss-viewer-view-iso|front|side|plan`, `truss-viewer-explode`, `truss-viewer-labels`, `truss-viewer-dims`, `truss-viewer-drawings-toggle`, `truss-viewer-drawings`, `truss-viewer-drawing`, `truss-viewer-autorotate`, `truss-viewer-zoom-in|zoom-out`, `truss-viewer-reset`, `truss-viewer-fullscreen`, `truss-viewer-download-svg`, `truss-viewer-download-sheet`, `truss-studio`, `truss-studio-toggle`, `truss-studio-name`, `truss-studio-theme`, `truss-studio-save`, `truss-studio-validate`, `truss-studio-preview`, `truss-studio-play`, `truss-studio-new`, `truss-studio-library`, `truss-studio-duplicate`, `truss-studio-delete`, `truss-studio-import`, `truss-studio-export-design`, `truss-studio-export-level`, `truss-studio-export-csv`, `truss-studio-validation`, `truss-studio-equipment`, `truss-studio-selected`, `truss-studio-rotate-ccw`, `truss-studio-rotate-cw`, `truss-studio-delete-selected`, `truss-delete-selected`, `truss-studio-library-list`, `truss-studio-open-<id>`, `truss-import`, `truss-import-text`, `truss-import-file`, `truss-import-submit`, `truss-import-cancel`, `truss-import-error`.

**Browser smoke evidence (not committed).** Because the lead owns Playwright and the shared server, the module was additionally exercised in an isolated headless Chromium (CDP, temp bundle, own port) at 1280×800 and 390×844/844×390: hub renders; mode selection; Build It start; palette select; real pointer tap placed a base plate (off-blueprint extra surfaced); reset; 9-piece mid-build; Hint (banner + gold hint); blueprint viewer (iso→front, ghost, exploded 100%, SVG drawing, equipment list) and close; `debugAutoSolve` → 2★ result (hint=1) + achievements + next unlock; hub refresh; Get Out auto-exit → 3★; timeout → 0★ "Time’s up!"; Studio open → validate → save → preview → Play challenge → auto-solve → back to Studio; mobile portrait hub/play, mobile landscape play. No page errors or uncaught exceptions. (These screenshots/logs live in `/tmp/truss-smoke`, not in the repo; the committed proof is the Vitest suite + `tsc`.)

---

## 10. Adding things

### Add a component

1. Append a `ComponentDef` in `components.ts` (or extend a generator loop): stable `id`, `category`, `shape`/`variant`, `family` if truss, `orientationMode`, `ports` (outward dirs, compatible `kind`/`gender`), `occupancy`, `weightKg`, palette metadata. Every port `pos/dir` must be axis-aligned integers / unit vectors.
2. Add a geometry branch in `scene.ts` `buildPieceGeometry()` for the new `shape` (or reuse an existing shape); add a glyph to `PALETTE_GLYPH` in `truss-master.ts` if you want something prettier than the category fallback.
3. Add the id to the catalogue test if it's a required deliverable. No other registries exist — palette, engine, snapping and validation read the catalogue.

### Add a level

1. Add a `function myLevel(): LevelDraft` in `levels.ts`, build with `new Rig(grid, family)` (supports first; towers `stack`/`cornerTowers`; roof `gridTop(xs, zs, y)`; fixtures at generated mount positions). Return `{ id, name, tagline, description, difficulty, theme, grid, raw, skills, technicalNotes }`.
2. Register it in `DRAFTS` (order = level number; unlocking follows array order; the 20-level tests currently assert the exact `LEVEL_IDS` list, so update that test if the roster changes).
3. Run the suite: structure validation, target ordering and the hint solver prove it. A blueprint that can't be ordered logs `[truss] Level "…" has pieces that cannot be placed in order`.
4. Never hand-edit a target order: `finalize()` calls `orderTargetPieces`.

### Add a mode

1. Add the id to `TrussModeId`, a `TrussModeDef` entry in `TRUSS_MODES`, and a `case` in `buildRunConfig` describing initial pieces/stock/timers/preview/flags.
2. Add star rules to `computeStars` and (if timed) handle `timed`/`exitRequired` in the overlay; add HUD copy/banner. Add a solve test across all 20 levels (the existing mode loop is the template).

### Add an achievement

Add to `ACHIEVEMENTS` and a condition in `evaluateAchievements`; `applyRunResult` unions newly satisfied ids automatically.

---

## 11. Tests & commands

```bash
cd load-out
npx tsc --noEmit
npx vitest run tests/truss.test.ts tests/truss-master.test.ts
```

Last run: **`tsc --noEmit` clean; 66 tests passing (31 + 35), ~16 s** (Vitest node environment; pure imports only — `truss-master.ts`/`scene.ts` are not imported by tests so Three.js/CSS never loads in Node).

What the suites prove:

- **`tests/truss.test.ts` (31)** — 52-part catalogue completeness & required ids; orientation bases are proper rotations; generated mount positions; canonicalisation (either-end trusses, symmetric junctions, octant corners); goalpost validated, placeable and hint-solved from empty; snap candidates (ground/socket/clamp) and target-sticky picking; beam bridging two corners; bare-mount light rejection with clamp message; tri-in-box and spigot-to-spigot rejection + coupler fix; occupancy overlaps/out-of-bounds/off-grid/bad-height; undo/redo/reset with stock; limited-stock engine; hints remove strays first and are always legal; diff multiset; broken-state issues; stabiliser rule; node rigging & outrigger cells; shuffled target ordering; exactly 20 levels with the required ids; **every blueprint structure-valid, target order legal, hint-solved from scratch**; coverage of all three truss families and requested part types; height/stabiliser/difficulty progression; equipment list, dimensions, SVG labels/dims (all 4 views, no NaN), drawing sheet, exploded offsets, CSV.
- **`tests/truss-master.test.ts` (35)** — nine modes and their rule differences; run-config differences; mode star rules and score monotonicity; missing plan (pre-built, stocked, solvable) for all 20; Fix It two-fault plan for all 20 (fixture + short truss, hints remove then place, 2 removals + 2 placements); **140 level × mode solves** (7 modes × 20 levels) via the real rules; Free Build sandbox; daily date keys & leap/month boundaries, deterministic seed, valid daily, date spread; progress purity, best/star retention, unlocks, achievements across modes/Studio, daily streaks & same-day replay, sanitisation, storage round-trip & key isolation, broken-storage fallback; Studio create/validate/starter→playable/solvability/round-trip, validation errors (empty, unnamed, duplicate, floating, unstable, out-of-grid, bare LED), design-from-level, JSON exports/imports both schemas, shuffled import, malformed/oversized/structurally impossible rejection, library upsert/list/duplicate/delete/sanitise, custom challenge level, out-of-grid.

---

## 12. Known limitations & honest scope guards

- **Stylised, not engineering.** Weights, the 3 m stabiliser rule and socket compatibility are simplified game rules. No load charts, wind loading, steel stress, deflection, anchor/ballast engineering, safety sign-off or real truss product dimensions beyond the 0.5 m grid abstraction.
- **Axis-aligned lattice.** Trusses are horizontal/vertical along X/Z/Y; there are no diagonal truss runs. `corner-30 / 45 / 90` are implemented as **90° junctions (`corner-2way`), a curved 90° corner (`curve-90`) and 30°/45°/90° rigging gussets** (braces), not 30°/45° truss path elbows. `brace-30` is palette-only (no career target needs it).
- **Clamp mounts only on horizontal trusses**, generated every metre (excluding the ends). Vertical tower legs have no side mounts; fixtures attach via horizontal arms/beams. A clamp holds one fixture; a junction holds one rigging aux item. LED panels hang from one clamp rather than two hangers (occupancy is still 4×2 cells so neighbouring panels can't overlap).
- **Grounding = graph connectivity** to a base plate/tower mast; there is no toppling physics, sway or base-width calculation. Outriggers/ballast only need to sit next to a support (ballast on a free ground cell within one cell; outrigger starts at a support node) and count as stabilisers. A 3 m+ rig needs one; it does not scale with weight.
- **No free-form rotation:** 90° lattice snaps only; the 24 cube rotations apply to junctions/couplers, truss axis has 6 directions (canonical +X/+Z/+Y), fixtures yaw in 90° steps. No arbitrary angles, no roll for lights/LEDs.
- **Shapes are simplified stylised geometry** (generated tubes/boxes): a truss section reads as a truss (4/3/2 chords + lattice + end frames), junctions as hubs with socket stubs, LEDs as glowing panels. They are not manufacturer-accurate CAD.
- **"Missing Piece" & "Fix It" plans are deterministic** (last k target pieces; first fixture swap + last shortenable truss). They are proven solvable, but they are not hand-tuned per level for narrative; `Fix It` has exactly two faults on every blueprint.
- **Daily Blueprint** picks one of the 20 career targets via a date hash (no separately generated daily geometry); ranked attempt = first completion of the local calendar day (local timezone, from the injected clock / `new Date()`); replays are unranked and still grant stars only via the first recorded daily (career stars are not touched by daily runs).
- **Progress lives in localStorage only** — no cloud sync, no cross-device transfer; a private/incognito context or full quota means runs play but do not persist. Sanitisation drops malformed saved designs instead of repairing them.
- **Audio/voice:** SFX depend on the shared `AudioEngine` being unlocked by a user gesture (the overlay calls `audio.unlock()` on first click/pointerdown). Gaffer voice plays only if the lead passes `voice` and the phrase has a bundled clip; otherwise subtitles only. No new voice clips were generated. Music cues are left to the app shell (the overlay never changes the music cue).
- **Full-screen** uses the Fullscreen API and may be refused in some embedded/headless contexts (toast shown); the viewer remains usable in-window.
- **Browser QA** was done by the lead's Playwright and by the author's temporary isolated headless-Chromium smoke (not committed, outside the shared server/Playwright suite). No physical-iPhone Safari/touch/thermal verification was done in this workstream; iOS safe-area behaviour is CSS-only. WebGL context loss is prevented/observed with a toast; the renderer relies on Three r187's context-restore handling.
- **Memory Build:** the blueprint viewer button is unavailable and the "Hint" tool becomes "Peek" (2.8 s strong ghost, counts a peek). The preview timer pauses if you open the in-run Blueprint? — it cannot be opened in Memory Build at all; the preview runs on the canvas before play and is not pausable.
- **Get Out:** once the target matches, GET OUT is armed; removing/undoing a piece before pressing it reverts to building. Timer keeps running while viewing the blueprint in timed modes (the viewer is not a pause).
- **Score/stars** are game heuristics; `scoreRun`/`computeStars` are unit-tested but not tuned against telemetry.
- **Studio import** accepts `loadout.truss.level` v1 and `loadout.truss.design` v1 only; a level file is converted into an editable Studio design (id = level id when free; name/difficulty/theme kept; `kind` becomes `studio`), then "Play challenge" turns it back into a level. It is not added to the 20-career progression.
- The temporary smoke harness was run with SwiftShader in a sandbox-limited environment; real-GPU frame rate on low-end phones is unmeasured. Geometry is merged per component and DPR is capped at 1.5, but the Stadium target (75 parts) builds ~75 body meshes + glow meshes + ghost copies; that is the heaviest scene.
- Tests import only pure modules; the DOM/Three wiring (`scene.ts`, `truss-master.ts`) is covered by typecheck + the smoke/lead Playwright, not by Vitest.

---

## 13. Integration checklist for the app shell

1. `import { TrussMaster } from './truss';` (or from `./truss/index`) and `import type { AudioEngine, GafferVoice } from '../game/audio';`.
2. On the Home launch card: like `openForkliftFrenzy()`, set `this.audio.setMusicCue(...)` as desired, then
   ```ts
   this.truss = new TrussMaster(this.appEl, {
     audio: this.audio,
     voice: this.voice,                 // optional; subtitles still work without it
     onExit: () => this.closeTrussMaster(),
     // storage / now are optional test hooks
   });
   ```
   `closeTrussMaster()` should call `this.truss.destroy(); this.truss = null; this.showScreen('home');` and restore the menu music cue.
3. In the existing rAF loop, alongside `this.forklift?.update(dt)`, add `this.truss?.update(dt)` (the overlay does nothing on its own; it has no separate rAF).
4. Guard re-entry (`if (this.truss) return;`) and ensure Home is restored by the existing `goHome()` when exiting. The overlay is fixed full-screen with `z-index: 80`, so it covers the app shell; its own top bar provides back-to-hub and close.
5. Run `npx tsc --noEmit`, `npx vitest run tests/truss.test.ts tests/truss-master.test.ts`, then a Playwright smoke using `data-testid`s or `getDebugState()` / `debugStartLevel('goalpost','build')` → `debugAutoSolve()` → result selectors. No other setup, no new dependencies, no network.

---

*Truss Master is a simplified entertainment construction game for LOAD OUT v2.0. All structures, weights and rules are stylised game data and must not be used for real event rigging.*

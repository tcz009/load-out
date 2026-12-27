# Blueprint Studio — design, validate, export, play

**Where:** LOAD OUT → Truss Master → **Open Blueprint Studio** (hub card) or **✏️ Blueprint Studio** from the hub.
**Code:** `src/truss/studio.ts` (pure model + import/export + library), `src/truss/truss-master.ts` (UI), `src/truss/scene.ts` (3D), `src/truss/drawings.ts` (equipment list, CSV, SVG).
**Tests:** `tests/truss-master.test.ts` → *Blueprint Studio* describe block; `tests/truss.test.ts` → drawing outputs.

Blueprint Studio is the reusable structure editor inside the Truss Master overlay. It uses the **same component catalogue, magnetic snapping, occupancy, port matcher, grounding and stability rules** as the construction puzzle — a design is simply a target without a blueprint. Anything you can build in the Studio can be saved, exported, imported, drawn, equipped, and played as a Build It challenge.

---

## Drawing School (v3.2.1)

Open **Drawing School** from Truss Master, or **Draw in 2D** in any Studio project, including the room presets. The editable plan uses the same 0.5 m construction grid and exact component placements as the actual 3D model. Select a kit symbol, elevation and orientation option, then tap the plan or enter X/Z positions. For room kit the existing furniture footprint and aisle rules apply; for rigs the exact anchor must have a legal connection candidate. No hidden snapping to another grid point. Select existing symbols to rotate or delete; use Undo/Redo to correct errors. The layer filter and numbered symbols reference the live kit schedule with game hire credits. Name the drawing directly in the desk. Measure two grid points; use zoom/fit to inspect detail. The teaching panel tracks drawing, measuring and saving during the session. Save the existing shared design, export the existing multi-view SVG drawing sheet and kit CSV; return to the real 3D model or play a validated rig as a challenge. Indoor layouts can preview and run the show in Studio; they are not structural challenges. These are game drawings only, not engineering or venue approval. Annotation and dedicated whole-site contract drafting are future work.

## 1. At a glance

**Design it → Try it → Build it.** One bar carries the three steps on both the 3D Studio and the flat drawing desk (`src/truss/blueprint-steps.ts`). All of it happens in the game.

1. **Design it**: place kit in 3D, or draw it flat (**Draw in 2D** / **3D view**). Same design either way.
2. **Try it**: `tryDesign` says in plain words whether it stands up and connects. A design with lights or screens then switches its show on; a faulty part is picked out. The answer goes away as soon as the design changes.
3. **Build it**: a rig becomes a build job with stars (section 7). Room and festival-site plans do not turn into build jobs yet.

A design that passes also offers **Take it to your event**: it is saved, then handed to Own Your Event as one set of kit under "Your Blueprint designs" (`src/venues/blueprint-rigs.ts`), in any park, field, stadium, arena or hall the venue seeds make. The event keeps its own copy, so changing or deleting the drawing later never changes a saved event.

Files, imports and the barrier kit review live under **More**.

- **Build** with the full 52-part palette on a half-metre lattice (default grid 30 × 24 × 16 cells = 15 × 12 × 8 m; configurable through JSON import: 10–48 wide/deep, 8–28 high).
- **Select / drag / rotate / delete** pieces with snapping; Undo/Redo stack.
- **Name + theme** (Warehouse, Festival, Expo, Arena, Night, Outdoor).
- **Save** locally to `loadout.truss.studio.v1` (separate from progression and from existing LOAD OUT saves).
- **Try it** live against the real construction rules and show exactly what is wrong.
- **Preview** in the blueprint viewer (full-colour / ghost / exploded, iso/front/side/plan, labels, dimensions, SVG drawing sheet, equipment list).
- **Equipment list** with quantities, unit weights, totals, lights/LED/hoops/clamps/braces counts and ballast — also exportable as CSV.
- **Export / import JSON**: design files (`loadout.truss.design` v1) and playable level definitions (`loadout.truss.level` v1).
- **Build it**: converts the validated design into a Build It challenge with stars, score, hints, ghost, the works.
- **Designs library**: multiple saved designs, duplicate, delete, copy a career blueprint into the Studio.

---

## 2. Opening the Studio & layout

**Hub → Open Blueprint Studio** or, after a Free Build, **Save it to Blueprint Studio** (which validates the rig and opens it for editing).

Opening the Studio when there are no saved designs creates a **Starter Goalpost** draft (11 parts: 2 base plates, two 2 m box legs, two 90° corners, a 4 m box beam, two clamps, a par wash, a moving beam) and marks it unsaved. If saved designs exist, the most recently updated one opens. An unsaved draft survives a trip to the hub or the blueprint viewer; it is discarded when you start a **New** design or leave the overlay.

| Region | What it does |
|---|---|
| **Top bar** | back to hub, `BLUEPRINT STUDIO` + design name, stars summary, close overlay |
| **Studio panel** (left on wide screens, top sheet on narrow) | collapsible header (✏️ Blueprint Studio · name · parts · Unsaved/Saved), name field, the three steps (always visible, even collapsed), theme select, Save / Preview / Draw in 2D, New / Designs (n) / Duplicate / Delete, More (import, design file, level file, kit list, barrier kit review), validation box, selection helper, equipment list, designs library |
| **3D canvas** | the design; tap a part to select; drag a part (>7 px) to move it with snapping; with a palette part selected, tap a valid spot to place |
| **Palette** (bottom) | same 6 tabs and parts as the puzzle; unlimited stock; selecting a part deselects the current piece |
| **Toolbar** (right, becomes a bottom row in short landscape) | Undo, Redo, Turn L, Turn R (selected piece), Delete, View (camera reset) |
| **Blueprint viewer** | opened by **Preview**; same viewer as the puzzle (colour/ghost/exploded/views/SVG/drawings/equipment); close returns to the Studio |

The Studio panel header is always visible. On small screens it can be collapsed with its header (▾/▴) to reveal the canvas; the palette can be collapsed the same way.

### 2.1 Controls

| Action | How |
|---|---|
| Place a part | pick it in the palette → tap/click a valid spot on the rig (green snap preview on mouse hover) |
| Select a piece | palette cleared → tap/click a placed piece (yellow selection box; the panel shows its name) |
| Move a piece | drag a selected/unselected placed piece (>7 px) — it lifts, snapping preview follows, release places it if valid or puts it back |
| Rotate a piece | select it → **Turn L / Turn R** (toolbar or the selected-piece buttons), or `R` / `Shift+R`; also cycles the snap-preview candidates when a palette part is selected and no piece is selected |
| Delete a piece | select it → **Delete** button or `Delete` / `Backspace` |
| Undo / Redo | toolbar, `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z` or `Ctrl+Y` |
| Cancel selection | `Esc`, the palette ✕ (clear part), or tap empty ground |
| Camera | drag orbit, wheel/pinch zoom, **View** resets the iso view; preview uses the viewer controls |

Every placement, move, rotation and delete goes through `ConstructionEngine.place/remove` → the magnetic-snap candidate check → `checkPlacement`. If a drag lands where nothing valid snaps, the piece returns to its original pose and a toast explains ("No valid snap there — piece returned to its spot."). **Turn** on a selected piece tries each other legal orientation at the same anchor and keeps the first that passes; if none fit it restores the original and says "No other rotation fits at that spot.".

### 2.2 Live validation & save state

- The panel shows `● Unsaved` / `✓ Saved` in the header and a validation box: **✓ Ready** (green) or **● Needs attention** (orange) with up to five error lines and "+n more".
- The validation box also shows parts, overall envelope (W × D × H m) and weight; **Build it** says what is wrong instead of starting until `validateDesign(...).canPlay` is true.
- **Save** is allowed for drafts (in-progress designs) — it stores the current pieces, name, theme, grid and timestamps; Try it reports what's missing. The name is required (toast "Give the design a name before saving."). Saving updates/creates the library entry, writes `loadout.truss.studio.v1`, records the `studio-designer` achievement on first save and shows a toast.
- The library list (Designs) is newest-first with name, parts, valid/draft tag and date; open (click row) or delete (✕) per row. **Duplicate** saves and opens a copy named `… copy`; **Delete** removes the current design from the library (or discards an unsaved draft) and opens the next saved design or a fresh blank one.
- **New** creates a blank design on the current grid/theme.
- Theme changes recolour the 3D environment immediately and are saved in the design.

---

## 3. Data formats

Both formats are plain JSON, English-only, versioned, and validated on import. **Canonical placements** are expected: trusses run +X, +Z or +Y from their low end; junction orientations are the canonical cube indices. Imports are normalised and re-ordered through the real rules, so a hand-written or shuffled file can still be accepted if it describes a legal rig. Export always writes canonical, ordered pieces.

### 3.1 Design file — `loadout.truss.design` v1 (`DesignDef`)

```json
{
  "schema": "loadout.truss.design",
  "version": 1,
  "id": "design-1",
  "name": "Starter Goalpost",
  "description": "A tiny two-leg goalpost with two lights to edit, extend and play.",
  "theme": "warehouse",
  "grid": { "width": 30, "depth": 20, "height": 14 },
  "pieces": [
    { "componentId": "base-plate", "anchor": [11, 0, 10], "orientation": 0 },
    { "componentId": "box-2", "anchor": [11, 0, 10], "orientation": 4 },
    { "componentId": "box-corner-2way", "anchor": [11, 4, 10], "orientation": 2 },
    { "componentId": "box-4", "anchor": [11, 4, 10], "orientation": 0 },
    { "componentId": "box-corner-2way", "anchor": [19, 4, 10], "orientation": 7 },
    { "componentId": "base-plate", "anchor": [19, 0, 10], "orientation": 0 },
    { "componentId": "box-2", "anchor": [19, 0, 10], "orientation": 4 },
    { "componentId": "clamp", "anchor": [13, 4, 10], "orientation": 0 },
    { "componentId": "light-par", "anchor": [13, 4, 10], "orientation": 0 },
    { "componentId": "clamp", "anchor": [17, 4, 10], "orientation": 0 },
    { "componentId": "light-beam", "anchor": [17, 4, 10], "orientation": 0 }
  ],
  "createdAt": 0,
  "updatedAt": 0,
  "tags": []
}
```

| Field | Rules |
|---|---|
| `schema` | exactly `"loadout.truss.design"` |
| `version` | exactly `1` |
| `id` | string, ≤64 chars; used for the level id when played (`studio-<id>`). Imported ids that collide with a saved design get a new `design-N` id. |
| `name` | 1–60 chars (required by Save; imported names trimmed/sliced) |
| `description` | optional, ≤400 chars |
| `theme` | `warehouse` · `festival` · `expo` · `arena` · `night` · `outdoor` (unknown → `warehouse` on import) |
| `grid` | three integers: width/depth 10–48 cells, height 8–28 cells (0.5 m cells) |
| `pieces` | array of `{ componentId, anchor: [x,y,z], orientation }`; max 220 pieces; anchors integers (grid cells); `componentId` from the catalogue; `orientation` integer in the component's range; every part's cells/ports within the grid |
| `createdAt`, `updatedAt` | epoch ms (import sets `updatedAt = now` if missing) |
| `tags` | optional string array (≤8), kept for round-trip |

The saved library file (`loadout.truss.studio.v1`) is `{ "version": 1, "designs": DesignDef[] }` (up to 100 designs). `loadDesigns()` accepts either that object or a bare array and **drops entries that are corrupt / have invalid pieces / the wrong schema** rather than loading partial garbage.

### 3.2 Level definition — `loadout.truss.level` v1 (`LevelDef`)

This is the same format as the 20 career blueprints (`src/truss/levels.ts`), so anything that plays a career level can play an imported/exported one.

```json
{
  "schema": "loadout.truss.level",
  "version": 1,
  "id": "studio-design-1",
  "name": "Starter Goalpost",
  "tagline": "Your design, your challenge.",
  "description": "A blueprint designed in Blueprint Studio.",
  "difficulty": 2,
  "theme": "warehouse",
  "grid": { "width": 30, "depth": 20, "height": 14 },
  "pieces": [
    { "componentId": "base-plate", "anchor": [11, 0, 10], "orientation": 0 },
    { "componentId": "base-plate", "anchor": [19, 0, 10], "orientation": 0 },
    { "componentId": "box-2", "anchor": [11, 0, 10], "orientation": 4 },
    { "componentId": "box-2", "anchor": [19, 0, 10], "orientation": 4 },
    { "componentId": "box-corner-2way", "anchor": [11, 4, 10], "orientation": 2 },
    { "componentId": "box-corner-2way", "anchor": [19, 4, 10], "orientation": 7 },
    { "componentId": "box-4", "anchor": [11, 4, 10], "orientation": 0 },
    { "componentId": "clamp", "anchor": [13, 4, 10], "orientation": 0 },
    { "componentId": "clamp", "anchor": [17, 4, 10], "orientation": 0 },
    { "componentId": "light-par", "anchor": [13, 4, 10], "orientation": 0 },
    { "componentId": "light-beam", "anchor": [17, 4, 10], "orientation": 0 }
  ],
  "par": { "timeSec": 96, "buildSeconds": 96 },
  "kind": "studio"
}
```

| Field | Import rules |
|---|---|
| `schema` / `version` | exactly `"loadout.truss.level"` / `1` |
| `name` | non-empty, trimmed, ≤60 chars |
| `tagline` | optional, ≤140 chars (default "Imported blueprint") |
| `description` | optional, ≤600 chars |
| `difficulty` | optional 1–5 (default 2) |
| `theme` | optional, known theme or `warehouse` |
| `grid` | same limits as designs (10–48 wide/deep, 8–28 high) |
| `pieces` | ≥2; validated + structure-validated + ordered (see §4) |
| `par` | optional `{ timeSec, buildSeconds }`; `timeSec` must be ≥20 if given, otherwise computed `max(60, 30 + 6 × parts)` |
| `id` | optional, must match `^[a-z0-9][a-z0-9-]{0,58}$` (case-insensitive); otherwise `imported-<slug>` |
| `skills`, `technicalNotes` | optional, trimmed by importer |
| `kind` | always `studio` for imported/Studio levels (`career`, `daily`, `free` are internal) |

Studio's **Export level JSON** runs the equivalent of `designToLevel(design)`: it requires the design to be playable first, otherwise the toast explains why and nothing downloads. `designToLevel` returns a `LevelDef` with `id: studio-<designId>`, `kind: 'studio'`, `par.timeSec = max(60, 30 + 6 × pieces)` and pieces in a legal build order. `studioChallengeLevel({ id, name, grid, pieces, theme?, description? })` builds the same thing for programmatic use.

### 3.3 Ids, anchors, orientations — quick reference

- `anchor` = `[x, y, z]` in **grid cells** (1 cell = 0.5 m); the piece's local origin. For a truss this is its start corner; for a junction/coupler the node; for a base plate the ground socket; for a clamp a truss mount point; for a fixture the clamp anchor; for a brace/R-clip the junction node.
- `orientation` per mode:
  - `axis` (trusses, couplers): `0=+X, 1=+Z, 2=−X, 3=−Z, 4=+Y, 5=−Y` (canonical trusses use `0`, `1` or `4` only; −X/−Z/−Y forms are canonicalised by walking to the other end).
  - `yaw` (curve-90, outrigger, fixtures, LED, hoop): `0,1,2,3` = local +X → `+X, +Z, −X, −Z`. For fixtures/LED/hoop the aim/screen faces local +Z: yaw 0 faces +Z, 1 faces −X, 2 faces −Z, 3 faces +X. Outriggers extend along local +X from their support anchor.
  - `cube` (junctions): 0–23 proper cube rotations; identity is 0. `findOrientationForDirs(comp, worldDirs)` (exported from `components.ts`) finds the canonical rotation for a desired socket set — easiest way to author a corner by hand. E.g. a goalpost left top corner `{down, +X}` = `box-corner-2way` orientation **2**; right top `{down, −X}` = orientation **7**.
  - `fixed` (base, tower mast, ballast, clamp, brace, safety-clip): 0 only.
- Mounts: a horizontal truss gives clamp mounts every metre (local x = 2, 4, 6 … cells before its end). A clamp's anchor must equal one of those world mount positions. A fixture's anchor must equal a clamp anchor. Anchors are integer grid cells — e.g. goalpost clamp anchors are `[13,4,10]` and `[17,4,10]` on the 4 m beam anchored at `[11,4,10]`.
- LED panels occupy 4×2 cells below the anchor; anchors 4 cells (2 m) apart tile a wall without overlap.
- Outrigger anchors at a base/mast node; it claims the 3 ground cells ahead of it. Ballast sits on a free ground cell within Chebyshev 1 of a base/mast. Braces/clips share one `aux` slot per junction node.

---

## 4. Validation — the rules an import / Studio design must pass

`validateDesign(design)` → `{ ok, errors, warnings, pieceCount, canPlay, summary: { widthM, depthM, heightM, weightKg, lights, leds, stock } }`.
`canPlay = ok && pieces.length >= 2`. The validation box in the Studio calls the same function; **Build it** requires `canPlay`.

1. **Schema** — `schema === 'loadout.truss.design'`, `version === 1`; the grid within 10–48 × 10–48 × 8–28 cells.
2. **Name** — non-empty, ≤60 characters.
3. **Catalogue** — every `componentId` exists; every `anchor` is three integers; every `orientation` is an integer inside the component's orientation range.
4. **Bounds** — every anchor, occupancy cell and world port is inside the grid.
5. **Occupancy** — no two pieces claim the same lattice keys (same base cell, overlapping truss edges, duplicate junction node, shared clamp/aux slot, overlapping LED volume, truss through an occupied node, ballast/base on the same ground cell …).
6. **Connection** — opposite coincident ports must be compatible (same kind or universal; male↔female); a used socket can only be used once; a free truss spigot may not touch another part without a junction/coupler; an unmatched spigot needs a compatible free socket.
7. **Grounding** — every piece must be reachable (via mated ports, outrigger/ballast support adjacency or brace/clip attachment) from a **base plate** or **tower mast**; an empty rig needs at least one support.
8. **Stability** — a rig whose top of steel is **≥ 3.0 m** needs at least one outrigger or ballast. (Height is measured to the highest socket/anchor.)
9. **Build order** — `orderTargetPieces(pieces, grid)` must be able to place every piece in some legal sequence (supports first, then pieces that snap onto grounded parts). This is normally implied by 5–8, but is checked explicitly.
10. **Size** — at least 2 pieces; at most 220 pieces.

**Import** (`importLevelJson`, `importDesignJson`, `importAnyBlueprint`) performs the same checks and returns **all** problems it can find at once, not just the first. Example errors:

- `That file is not valid JSON.` · `The file is empty.` · `File is too large (501 KB); the limit is 488 KB.`
- `"schema" must be "loadout.truss.level" (got "nope").` · `"version" must be 1.`
- `"grid" must be { width, depth, height } within 10–48 wide/deep and 8–28 high.`
- `Piece 3: unknown component "mystery".`
- `Piece 1 (Base plate 0.5 m): "anchor" must be three integers on the 0.5 m grid.`
- `Piece 2 (Base plate 0.5 m): orientation 99 is out of range (0–0).`
- `Duplicate Base plate 0.5 m at the same spot.` · `That space is taken by …` · `… overlaps …`
- `Box truss 2 m is not connected to a grounded support yet.` · `Every rig needs a base plate or tower mast on the ground.`
- `Height 3.5 m needs a stabiliser. Add an outrigger leg or a ballast block.`
- `That is a bare truss mount. Clip a half-coupler clamp there first, then hang the fixture.`
- `These pieces cannot be assembled in a legal order (supports first, then snapped connections).`
- `A playable level needs at least two pieces.`

**Limits & safety:** files over **500,000 characters** are refused before JSON parsing; more than 220 pieces is an error; numeric anchors beyond ±200 are rejected; imported text is only ever rendered through escaping (never injected as HTML); no `eval`, no network, no external references. A **level** import is converted to a design (`designFromLevel`-style; id kept when free, name/difficulty/theme kept) and saved to the library so it can be edited & played; a **design** import is stored under a fresh id if its id is already taken. Bad JSON displays inline in the import modal and changes nothing.

### 4.1 Round-trip guarantees

- design → `exportDesignJson` → `importDesignJson` → same id, name, description, theme, grid, pieces (canonical), timestamps kept.
- level → `exportLevelJson` → `importLevelJson` → same id/name/theme/difficulty/grid; pieces canonicalised & in a legal build order; `kind` normalised to `studio`; `par.timeSec` preserved when valid.
- career level → `designFromLevel` → Studio → `designToLevel` → same pieces (canonical, re-ordered), same grid, same theme.
- A shuffled target passes through `importLevelJson` and still solves through the real hint solver.
- Import is **idempotent in meaning**: two files with the same physical rig (e.g. truss built from the other end) normalise to the same canonical piece keys.

---

## 5. Import / export in the UI

**⇧ Import JSON** opens a modal with a large textarea and a file picker:

- Paste text or choose a `.json` file (the file is read as text; ≤500,001 characters kept). `Import & validate` runs `importAnyBlueprint` on the text.
- On failure: the errors are shown inline (`data-testid="truss-import-error"`), the sound is `invalid`, the modal stays open for editing.
- On success: the modal closes; a design is added to the library and opened in the editor; a toast says either `Imported design "…".` or `Imported level "…" as a Studio design — hit Play challenge to run it.`; the `Import JSON` entry works from any Studio state; cancel/Esc closes without changes.
- Both schemas are auto-detected from the `schema` field. Unknown schemas get `Unknown blueprint schema … Expected "loadout.truss.level" or "loadout.truss.design".`

**⇩ Exports** (all via a temporary Blob download; a toast confirms `Downloaded <file>`):

| Button | File | Content |
|---|---|---|
| ⇩ Design JSON | `<id>-design.json` | current design (`exportDesignJson`) |
| ⇩ Level JSON | `<id>-level.json` | `designToLevel(current)` — only when the design is playable, otherwise the toast names the first validation error |
| ⇩ Equipment CSV | `<id>-equipment.csv` | `component_id,name,category,quantity,unit_weight_kg,total_weight_kg` |
| viewer ⇩ `<view> SVG` | `<title>-<view>.svg` | current drawing view, labels + dimensions |
| viewer ⇩ Sheet | `<title>-sheet.svg` | four-view drawing sheet + equipment schedule |

If the browser blocks the download (rare), a toast says `Download is not available in this browser.` Nothing leaves the device.

---

## 6. Equipment list, drawings, and preview

- **Equipment list** (`equipmentList` / `equipmentSummary`): one line per `componentId` in palette order with quantity, unit weight and line total; summary totals weight, ballast kg, supports, stabilisers, lights, LED panels, hoops, clamps, braces, pieces and envelope dimensions. The Studio panel shows the list live; the CSV exports it.
- **Preview** opens the blueprint viewer on the current design (even a draft): full-colour / ghost 3D, exploded slider, iso/front/side/plan (ortho with pan/zoom), labels & dimensions, per-view SVG drawing, equipment list, download buttons, full-screen. Closing the viewer returns to the Studio with camera/selection restored. The draft stays in the editor.
- **Drawings** (`drawings.ts`, pure): front elevation (X vs Y), side elevation (Z vs Y), plan (X vs Z), isometric; goalpost: W 5.0 m × D 1.0 m × H 2.5 m, 12 parts, 82.4 kg. Labels are one callout per component type with counts (e.g. `Box 4 m`, `90° corner ×2`, `Half-coupler ×2`, `Par wash`, `Beam head`); dimension lines show envelope width/depth/height in metres; LED panels are gradient rectangles, lamps are glowing discs with beam rays, junction circles encode variant marks (L/T/+/curve), braces/R-clips/ballast/outriggers have their own marks. The footer reads "not for construction".
- **Starter Goalpost**: 11 parts, 5.0 × 1.0 × 2.5 m envelope, 81.0 kg, valid & playable as `studio-design-1`.

---

## 7. Playing a Studio design

**Build it** (starts only when the design passes):

1. Saves the current design to the library (so the result "Back to Studio" returns to it).
2. Builds `designToLevel(design)` → a `LevelDef` with `id: studio-<designId>`, `name`, `description`, same theme/grid/ordered pieces, `par.timeSec = max(60, 30 + 6 × parts)`, `kind: 'studio'`.
3. Starts it in **Build It** rules: untimed, full palette, ghost of missing pieces, blueprint viewer, hints, Undo/Redo, reset, 3★ rubric (no hints, ≤2 wrong taps). The top bar says `Build It · Studio challenge · <name>`; the level is **not** one of the 20 career levels and doesn't affect career stars/unlocks.
4. On completion the normal result layer appears with stars/score; **all results count as a Build It run** plus `stats.studioPlays` and the `studio-played` achievement; no career-level record is written (`stars[studio-…]` stays empty). Bonus: 2★/3★ results do not unlock career levels.
5. Result buttons: **Replay** (same custom level), **Back to Studio** (returns to the editor with its saved design), **Hub**.
6. Failed/timeout does not happen in Studio challenges (untimed); you can only leave via Hub/Back to Studio (top bar) — the run is simply abandoned.

The same flow is reachable programmatically: `debugOpenStudio()`, `debugStudioAdd(...)`, `debugSaveDesign()`, `debugPlayStudio()`, `debugAutoSolve()`, `debugGoHub()`.

---

## 8. Public data API (`src/truss/studio.ts`)

```ts
// Design model
createDesign(init?: Partial<DesignDef> & { existingIds?: string[]; now?: number }): DesignDef
starterDesign(existingIds?: string[], now?: number): DesignDef
nextDesignId(existing: Array<{ id: string }>): string        // "design-1", "design-2", …
slugify(text: string): string
DEFAULT_STUDIO_GRID, STUDIO_GRID_LIMITS, STUDIO_MAX_PIECES (220), STUDIO_MAX_FILE_CHARS (500_000)
DESIGN_SCHEMA, DESIGN_VERSION

// Validation + conversion
validateDesign(design: DesignDef): DesignValidation             // { ok, errors, warnings, pieceCount, canPlay, summary }
validatePieceArray(raw: unknown): { pieces: PlacedPiece[]; errors: string[] }
designToLevel(design: DesignDef): LevelDef                      // studio-<id>, ordered, validated when played
designFromLevel(level: LevelDef, existingIds?: string[], now?: number): DesignDef
designStats(design: DesignDef): { pieces, valid, widthM, heightM, weightKg }

// JSON
exportDesignJson(design, pretty?): string
exportLevelJson(level, pretty?): string
importDesignJson(text): ImportResult<DesignDef>
importLevelJson(text): ImportResult<LevelDef>
importAnyBlueprint(text): ImportResult<{ kind:'design'; design } | { kind:'level'; level }>
//   ImportResult<T> = { ok: true; value: T } | { ok: false; errors: string[] }

// Local library
loadDesigns(storage?): DesignDef[]          // sanitises; corrupt entries dropped
saveDesigns(designs, storage?): boolean
upsertDesign(designs, design): DesignDef[]  // new array, newest-updated first
deleteDesign(designs, id): DesignDef[]
duplicateDesign(designs, id, now?): DesignDef[]
```

`studioChallengeLevel({ id, name, description?, grid, pieces, theme? })` (from `modes.ts`) builds a `LevelDef` for any piece list; `designToLevel` uses it.

**Library storage:** `loadout.truss.studio.v1` → `{ version: 1, designs: DesignDef[] }`. Written on Save, Build it, Take it to your event, Duplicate, Delete and imports. Storage failures are non-fatal: a toast `Design updated for this session — storage is unavailable.` and the design stays editable in memory. The library is capped at 100 designs on load/save.

---

## 9. Studio QA selectors & debug state

**`getDebugState().studio`** (while `screen === 'studio'`): `{ id, name, dirty, selectedKey, designCount, valid, errors, equipmentLines, dragActive }`. Other relevant fields: `placedCount`, `placed`, `selectedComponent`, `palette`, `camera`. In play with a Studio challenge: `studioRun: true`, `levelId: 'studio-<id>'`, `mode: 'build'`.

**Studio `data-testid`s**

`truss-studio`, `truss-studio-toggle`, `truss-studio-name` (input), `truss-studio-theme` (select), `truss-studio-topname`, `truss-studio-save`, `truss-studio-validate`, `truss-studio-preview`, `truss-studio-play` (disabled until valid), `truss-studio-new`, `truss-studio-library`, `truss-studio-library-list`, `truss-studio-open-<id>`, `truss-studio-duplicate`, `truss-studio-delete`, `truss-studio-import`, `truss-studio-export-design`, `truss-studio-export-level`, `truss-studio-export-csv`, `truss-studio-validation` (`data-valid`), `truss-studio-selected` (`data-selected="1|0"`), `truss-studio-rotate-ccw`, `truss-studio-rotate-cw`, `truss-studio-delete-selected`, `truss-studio-equipment`; toolbar: `truss-undo`, `truss-redo`, `truss-rotate-ccw`, `truss-rotate-cw`, `truss-delete-selected`, `truss-camera-reset`; palette: `truss-tab-<group>`, `truss-part-<componentId>`, `truss-palette-toggle`, `truss-clear-selection`; import modal: `truss-import`, `truss-import-text`, `truss-import-file`, `truss-import-submit`, `truss-import-cancel`, `truss-import-error`; viewer: `truss-viewer`, `truss-viewer-close-bottom`, `truss-viewer-view-<view>`, `truss-viewer-ghost`, `truss-viewer-colour`, `truss-viewer-explode`, `truss-viewer-labels`, `truss-viewer-dims`, `truss-viewer-drawings`, `truss-viewer-drawing`, `truss-viewer-download-svg`, `truss-viewer-download-sheet`, `truss-viewer-fullscreen`; result: `truss-result`, `truss-result-studio`.

**Debug methods useful for Studio QA**

```ts
tm.debugOpenStudio(designId?);              // hub → studio
tm.debugStudioAdd('base-plate', [11,0,10]); // place via real rules; returns boolean
tm.debugSaveDesign();                       // save current design
tm.debugPlayStudio();                       // validate + start Build It challenge
tm.debugAutoSolve({ exit: true });          // solve the challenge via hints → result
tm.debugOpenBlueprint(); / tm.debugCloseBlueprint();
tm.debugSetViewer('front' | 'side' | 'plan' | 'iso');
tm.getDebugState();                         // full snapshot
```

Suggested browser flow: hub → `truss-open-studio` → (optionally `truss-studio-new`) → pick a palette part → click/tap positions (or `debugStudioAdd` for deterministic setup) → `truss-studio-validate` → `truss-studio-save` → `truss-studio-preview` → close viewer → `truss-studio-play` → `debugAutoSolve()` or play for real → `truss-result-studio` → back in Studio. Import: `truss-studio-import` → fill `truss-import-text` → click `truss-import-submit`; failure shows `truss-import-error`, success closes the modal and opens the design.

---

## 10. Tests & evidence

`npx vitest run tests/truss-master.test.ts` — the **Blueprint Studio** describe block covers:

- design creation/ids/defaults; starter validity + playable conversion + level JSON round-trip; validation errors (empty, unnamed, duplicate, floating, unstable ≥3 m, out-of-grid, unknown component, bare LED on a mount); copy of a career blueprint; design & level JSON round-trips, `importAnyBlueprint` auto-detect, shuffled target re-ordering; malformed/unsafe/impossible import rejections (bad JSON, empty, wrong schema/version, bad grid, unknown component, non-integer anchor, orientation out of range, floating, overlap, oversized file, bad design pieces); library persistence/upsert/duplicate/delete/corruption/sanitisation/broken storage; `studioChallengeLevel` solvable; out-of-grid geometry.
- `tests/truss.test.ts` covers equipment list quantities/weights, dimensions (goalpost 5.0 × 1.0 × 2.5 m, 82.4 kg), SVG 4 views with labels/dimensions/no NaN, sheet composition, exploded offsets, CSV.
- Total: **66 tests green**, `tsc --noEmit` clean (~16 s for both suites in Node).
- Author smoke (temp, not committed): Studio open → validate → save (achievement "Blueprint Designer") → preview (viewer ISO / drawing / equipment) → close → `debugPlayStudio` → auto-solve → result → Back to Studio; mobile 390×844 hub/play render; see `CONSTRUCTION-ENGINE.md §11`.

---

## 11. Limitations & notes

- **Draft saving is allowed**; "valid" only matters for Build it, Take it to your event and Export level. Invalid designs are saved as drafts and labelled `draft` in the library.
- **No undo after reload / no version history:** one Undo/Redo stack per Studio session; saving overwrites the design in place (Duplicate makes a copy first). No autosave — closing the overlay with an unsaved draft loses it.
- **Moving a piece that supports others** (e.g. a tower leg or a base) removes it first; pieces above it become ungrounded and may fail validation until moved/rebuilt. The drag preview only accepts a snap if the moved piece itself can be validly connected/grounded in that state, otherwise it returns to its original spot. Moving a base plate of a multi-tower rig can therefore fail until other pieces are adjusted; use Delete + rebuild or move smaller parts (beams, fixtures) first.
- **Rotation:** Turn cycles the 24 cube orientations for junctions; most rotations won't fit in a constrained spot (toast shown, original restored). Trusses are axis-aligned only (X/Z/Y), fixtures yaw in 90° steps.
- **Grid limits** are enforced on import; the Studio UI does not offer a grid-size picker (designs keep the grid of the design they were created from: new = 30×24×16, starter = 30×20×14, copied career level = its grid). To change a grid, edit the JSON and import it.
- **Import of a level does not add it to the 20-career progression** — it becomes a Studio design and a Studio challenge (`studio-…`), with no career stars/unlocks. There is no way to overwrite a career blueprint from the Studio.
- **Equipment weights are stylised** and per-piece constants from the catalogue (no per-metre variation beyond truss length, no accessories, no real product masses). Drawings are simple schematic SVG (no hidden lines, no section views, no CAD precision); a "drawing sheet" is a fixed 1440 × 1240 layout of four 720 × 520 views + schedule.
- **The Studio is a single shared 3D scene**, not a separate renderer; opening Preview or starting a challenge reuses the same canvas. The draft design in memory is preserved when returning from Preview; when returning from a challenge it is reloaded from the saved library.
- **File downloads** depend on browser support for Blob/download attributes; headless tests should call the pure export functions or read the library storage rather than assert on a real file save.
- **No multi-select, copy/paste, align tools, layers or text annotations.** No collaborative sharing or server storage — JSON files are the transport.
- The Studio's live 3D is subject to the same lightweight rules as the puzzle (no physics, sees `CONSTRUCTION-ENGINE.md §12` for the full list).

---

*Blueprint Studio is part of Truss Master, a simplified entertainment construction game for LOAD OUT v2.0. Designs are stylised game data — not construction drawings or engineering plans.*

## Corporate room Blueprint (development candidate)

From the Truss Master hub, choose **Hotel conference** (16 × 12 m), **Gala ballroom** (20 × 16 m), or **Empty function room** (14 × 12 m). Each creates a blank editable room in the existing Studio. Room shells and marked paths are scenery only, not hire stock. The Room strip groups existing chair/AV/deck/uplight pieces plus one native dressed banquet table and one 1 m parquet dancefloor panel. Build tile-by-tile and seat-by-seat. The regular stage and pipe/drape tabs remain available.

Room furniture snaps onto the half-metre floor grid, with footprint/overlap and marked entrance/central conference aisle checks. Use the existing Turn, drag, Delete, Undo/Redo, and Save controls, Plan/3D or Preview; room layout saves retain the existing design schema and preset tag. The room lighting preview is cosmetic and enabled only with placed uplights and a valid game layout. The separate structural challenge conversion is intentionally unavailable for room layouts. Structural components retain their original socket checks. No room checks imply real venue capacity, structural, electrical or egress compliance.

**Personalised aftermovie:** On a valid saved room, open the aftermovie settings, enter your event and venue names, and record a silent 10-second video from the actual game scene. Installed uplights can appear in the preview; choose a Director sequence (fly-in, orbit, detail and/or lit reveal). Reduced-motion preference keeps the shot static. Download the clip or explicitly store it on the current device; reopen saved clips from the same room design. No external upload or generated footage is used. Browser recording support is checked before starting.

### Club presets and additional furniture

Two fictional original indoor venues are available: **Old School Warehouse Rave** (20 × 18 m, 1990s-inspired industrial hall) and **Modern Industrial Club** (24 × 18 m, contemporary ribbed steel hall). Place the reusable DJ console, separately place existing record decks or CDJs and mixer on its surface, and build individual period horn cabinets or existing touring PA cabinets. Each matching raised top requires its game base. The Room palette also includes folding trestle, poseur and buffet tables. Night preview uses actual placed light/laser effects, haze and a stylised batched crowd only in DJ-equipped club layouts; separate fixtures are visual game props, not a laser or crowd-safety simulator. Existing save/undo/rotation and local Director recording remain available. The plan includes written new Gaffer briefs and verified existing select/snap/undo/rotate/drawing recordings; new club-specific dialogue remains unrecorded.

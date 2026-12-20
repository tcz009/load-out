# LOAD OUT v2.0 — research notes: box truss, build UX, artwork pipeline, showroom and offline cache

**Research date:** 20 December 2026
**Scope:** design input for LOAD OUT v2.0 — Truss Master, Blueprint Studio, the Vehicle Asset Studio and the replacement-artwork pipeline.
**Companion document:** [RESEARCH.md](RESEARCH.md) covers the v1 casual-puzzle survey and the Three.js/Vite technology choice; this document does not repeat it.
**Evidence labels used below:** **read** — the page was fetched and read; **reported** — search-index or listing summary only (the page was unreachable, truncated or rate-limited); **tested** — measured or observed in this repository on 20 December 2026 (read-only; no Playwright run). All sources were accessed on 20 December 2026.

> **Not engineering approval.** Truss construction and vehicle handling in LOAD OUT are **simplified entertainment, not engineering approval**. Nothing in this document or in the game is a structural design, a load chart, a lift plan, a safe-stage sign-off or training material. Real truss, stage-roof, rigging and plant work must be designed, installed, inspected and signed off by competent people to manufacturer instructions, manufacturer load tables and applicable standards. The values below are sanity checks for game balance and art direction only.

## Headline recommendations

| # | Area | Recommendation |
|---|---|---|
| 1 | Truss kit | One coherent "290 mm box-truss class" kit on a 0.5 m grid: 1/2/3/4 m straights at roughly 6/10.8/15.6/20.3 kg (the cargo weights already in `equipment.ts` track TAF FT34 within 0.4 kg), plus 0.5 m 2/3/4-way corners at 4.5/5.9/7.4 kg. Keep the existing 1.2 m tray corner for freight only. |
| 2 | Connections are the puzzle | Model real 4-tube **ports** and joints, not generic voxels. Each joint consumes one connection kit; show pins/clips seating; completion requires every joint pinned. "Fix It" = missing pins; "Limited Stock" = kit budget. |
| 3 | Stability is a labelled toy | Base plate + symmetrical outriggers + ballast + build height + wind zone + span feed a three-band *game* stability meter. Never print a factor of safety, a real load rating or the word "safe" as a verdict. |
| 4 | Mobile interaction | Tap-to-arm + drag with an authoritative destination ghost; generous but bounded snap (~1 cell, sticky); explicit 48–56 px rotate/undo buttons in thumb zones; one-finger orbit **only on empty canvas**, two-finger zoom/pan; unlimited undo. |
| 5 | Artwork manifest | One registry/manifest with stable IDs and a **changing URL on every byte change**: Vite-imported assets get content hashes; public override slots get a versioned filename or `?v=<hash>`. Never put an unversioned replaceable file under the current 1-year `/assets/` cache. |
| 6 | GLB policy | Procedural geometry stays the baseline and the fallback. Ship replacement art as plain GLB with WebP textures first. Only add Draco/meshopt/KTX2 after adding `'wasm-unsafe-eval'` to the CSP and self-hosting + precaching the decoder files — they are otherwise blocked/absent offline. |
| 7 | Lazy loading | Dynamically `import()` Truss Master and Vehicle Studio at launch; load heavy GLBs on demand; reserve the canvas aspect; render a poster/procedural placeholder immediately; dispose GPU resources on close/swap. |
| 8 | Showroom | Reuse the existing forklift/flatbed rigs. Orbit + view presets + colour/livery swatches + attachment/animation controls + comparison table + clean mode + PNG export. All controls ≥44 px, no hover-only affordances. |
| 9 | PWA update risk | The current `autoUpdate` configuration activates a new service worker immediately (`skipWaiting` + `clientsClaim`) but the open page is never reloaded (no `virtual:pwa-register` import). Move to a prompt-based update between shifts, or add an explicit update gate; also handle failed lazy-chunk imports with a one-shot reload. |
| 10 | Precache budget | Precache the shell and small assets; runtime-cache large optional artwork with `ExpirationPlugin` and `purgeOnQuotaError`. Current cap is 6 MiB per file (Workbox default 2 MiB); files over the cap are silently skipped. Add a build-time assertion that every registered built-in asset is in the precache or explicitly runtime-cached. |
| 11 | Cache headers | Hashed/versioned assets: `Cache-Control: public, max-age=31536000, immutable`. `index.html`, `sw.js`, `registerSW.js`, `manifest.webmanifest`, `version.json`, `assets-manifest.json`: no-cache. Overrides must be versioned or served outside `/assets/`. |
| 12 | Honest limits | No physical-iPhone test, no real load-chart validation, no benchmark of a shipped v2 GLB. Everything below is research + static inspection; browser/device QA is still required. |

---

## 1. Real box truss: modules, corners and connections

The most useful manufacturer family for the game is the 290 mm square "F34 class" box truss, because two independent catalogues give matching lengths, weights and connection conventions. It is a representative family, not a universal standard: sizes range from 100 mm decorative truss to 520 mm heavy-duty truss.

### 1.1 What the catalogues actually say

| Element | Representative real specification | Source / grade |
|---|---|---|
| Box section | TAF FT34: 290 mm square; 50 × 2 mm chords, 20 × 2 mm braces; EN AW-6082 T6; lengths up to 5 m; certified spans up to 12 m. | [TAF FT34](https://www.taf-uk.com/ft-truss/ft34-aluminium-box-truss-290x290mm) — read |
| Straight weights | FT34: 1 m **6.1 kg**, 2 m **10.8 kg**, 3 m **15.6 kg**, 4 m **20.3 kg** (also 0.21 m 3.5 kg to 5 m 25.1 kg). | [TAF FT34 segment table](https://eu.taf.cz/quicklock-truss/ft34-es/ft34-50), [TAF FT34-21](https://www.taf-uk.com/ft-truss/ft34/ft34-21) — read / reported |
| Cross-check brand | Global Truss F34PL (3 mm wall): 2.5 m **12.2 kg**, 3 m **16 kg**, 4 m **21 kg**; 2500/3000/4000 × 290 × 290 mm. | [F34 PL 250](https://globaltruss.de/en/F34-PL-250cm/F34250PL), [300](https://globaltruss.de/en/F34-PL-300cm/F34300PL), [400](https://globaltruss.de/en/F34-PL-400cm/F34400PL) — read |
| 2-way 90° corner | FT34-C21: 0.5 × 0.5 m envelope, **4.5 kg**, 1 connection kit included. | [TAF FT34-C21](https://eu.taf.cz/quicklock-truss/ft34-es/ft34-c21) — read |
| 3-way 90° corner | FT34-C30: 0.5 × 0.5 m, **5.9 kg**, 2 connection kits included. T-junction T35: 5.9 kg, 2 kits. | [TAF FT34-C30](https://eu.taf.cz/quicklock-truss/ft34-es/ft34-c30), [T35](https://eu.taf.cz/quicklock-truss/ft34-es/ft34-t35) — read |
| 4-way cross | FT34-C41: 0.5 × 0.5 m, **7.4 kg**, 3 connection kits included. | [TAF FT34-C41](https://eu.taf.cz/quicklock-truss/ft34-es/ft34-c41) — read |
| Multi-way hub | FT34-MCB: 0.5 m, **4.7 kg**, "up to six ways", delivered with 2 connection sets; extra sets on request. | [TAF FT34-MCB](https://eu.taf.cz/quicklock-truss/ft34-es/ft34-mcb) — read |
| Corner range | 2-way 45°/60°/90°/120°/135°; rounded 90°; 3-way 90°; 3-way T; 4-way cross; 4-way T; 5-way T; 6-way cross; 172.5° roof corner; levelling base; circular sections. | [TAF FT34 product tree](https://www.taf-uk.com/ft-truss/ft34-aluminium-box-truss-290x290mm) — read |
| Brand variation | Global Truss F34C21 is 6 kg (500 × 500 × 290 mm), C30 6.85 kg (500 × 500 × 500 mm), C41-B 8.8 kg. Same 0.5 m family, slightly heavier. | [F34C21](https://globaltruss.de/en/F34-2-way-corner-C21-900/F34C21), [F34C30](https://globaltruss.de/en/F34-3-way-corner-C30-900/F34C30) and search listing for C41-B — reported |
| Connection type | "Quicklock"/conical spigot: conical connectors go into the main tubes, conical steel pins are fitted (hammer allowed), then safety clips / R-clips secure the pins. FT is compatible with Eurotruss and Global Truss; PT with Prolyte; LT (conical + bolted) with Litec. | [TAF types of connection](https://eu.taf.cz/types-of-taf-connections-en) — read |
| Other real connection systems | Bolted/plated: aligned end plates, typically four M16 × 40 8.8 bolts + nuts and tools. Fork truss: male/female fork ends joined by a safety pin + clip or nut. | [TAF types of connection](https://eu.taf.cz/types-of-taf-connections-en) — read |

**What this means for a puzzle:** the real connector count scales with the number of ways — a 2-way corner ships with 1 kit, a 3-way with 2, a 4-way with 3, and a straight segment with 1. That is a natural, manufacturer-grounded resource rule for the game's "connection kit" inventory.

### 1.2 Shape and scale observations

- 0.5 m is the natural quantum for corners and for a grid: every 2/3/4-way corner in this family has a 0.5 m envelope; straights come in 1 m, 2 m, 3 m and 4 m multiples of that.
- A corner is a **hub**, not a block of floor: a 2-way turn, a 3-way 3-D corner, and a 4-way cross all occupy one 0.5 m cell but expose different ports.
- Existing cargo values in [`src/game/equipment.ts`](../src/game/equipment.ts) already match the real straights closely: truss_1m 6 kg vs 6.1 kg, truss_short (2 m) 11 kg vs 10.8 kg, truss_3m 16 kg vs 15.6 kg, truss_long (4 m) 20 kg vs 20.3 kg. The existing `truss_corner` (dims [2, 1, 2], 18 kg, blurb "on a transport tray") is freight packaging, not a construction piece: do not reuse its 1.2 m footprint or 18 kg for loose corners. Truss Master should own a separate **0.5 m construction grid**; the existing 0.6 m cargo grid and its data stay untouched.
- A real *connection kit* is not just a pin: it is the spigot/conical connector set plus pins and clips for the joint. In the game, "kit" is an abstract single-joint consumable; "pins" are the visible safety check.

### 1.3 Applied to LOAD OUT

1. **Canonical Truss Master kit (same family across all modes and Blueprint Studio):**
   - Straights: 1 m / 2 m / 3 m / 4 m = 2 / 4 / 6 / 8 cells at 0.5 m; weights 6 / 10.8 / 15.6 / 20.3 kg (round to 6 / 11 / 16 / 20 to reuse the existing cargo figures, or keep real-catalogue decimals as the "spec" value; pick one and test it).
   - Corners (0.5 m = 1 cell): `corner2` 90° 4.5 kg, `corner3` 90° 5.9 kg, `corner4` 90° cross 7.4 kg. Add `T` variants later if Blueprint Studio wants more shapes; keep career levels to 90° corners so the grid stays legible.
   - `mcb` (4.7 kg, 6-way hub) is a good "advanced" unlock for Free Build/Studio, not an early-level piece.
2. **Data model — ports, not voxels.** Each piece defines `ports: { axis: 'x'|'y'|'z', dir: 1|-1 }[]` in local space plus `lengthCells`. A straight has two opposite ports; a 2-way corner has two perpendicular ports; a 3-way corner has three mutually perpendicular ports; a 4-way cross has four. Rotation maps the port vectors on 90° steps. A joint is valid only when two ports share a cell face with opposite directions and the same axis. This one rule gives turn, T, cross, tower and 3-D corner behaviour without bespoke cases.
3. **Joint hardware.** One connection kit per joint; starting stock = sum of included kits (straight 1, corner2 1, corner3 2, corner4 3). Every valid joint shows a small "pins 4/4" badge; fitting pins plays a short click and a slide animation. A joint can be "connected but unpinned" as a fault state for **Fix It** and for completion checks. Auto-fit pins on normal placement (valid joint = pinned), so the player only interacts with pins when a level asks them to.
4. **Card and completion rules.** In the Build It / goal modes, every exposed port must be terminated by a corner, base or another piece (no dangling ends); all joints pinned; every piece reachable from a base/support; every piece used (for "use the kit" goals). Free Build may allow open ends if the player wants to extend. Reasons should be explicit strings: "No free port", "Not connected to a tower", "Pins missing: 3/4", "Kit stock empty".
5. **Do not quote load charts.** The game can say "certified real-world spans are typically up to 12 m for this class" in an About/Help factoid, but in-game span limits are **game balance**, labelled "LOAD OUT rig rule". Actual capacity depends on span, load distribution, supports and manufacturer tables that the game does not reproduce.
6. **Keep the disclaimer visible.** Add the "simplified entertainment, not engineering approval" sentence to the Truss Master Help sheet and the completion card; do not call a finished build "structurally safe".

---

## 2. Bases, outriggers, ballast and safe-stage basics

This is the safety-sensitive surface of the feature. The right research move is to borrow the **shape of the real concerns** (wide base, ballast, wind, monitoring) and keep the simulation deliberately small and clearly labelled.

### 2.1 What the sources say

| Finding | Evidence | Grade |
|---|---|---|
| Outdoor supported equipment must be fit for purpose; designers must account for **wind loading**, ground strength and slope. | HSE, [Outdoor equipment to support speaker clusters, lights etc](https://www.hse.gov.uk/event-safety/outdoor-equipment.htm) | read |
| Outdoor systems use "a base of sufficient size, with sufficient ballast loaded onto the base, to provide for an appropriate factor of safety to prevent overturning. Some specialist structures rely on base area rather than ballast." Guy ropes may be needed; equipment may be de-rated for wind; build to design/manufacturer instructions. | same HSE page | read |
| Ballast must remain in place while the structure is in use; protect ballast and winches from tampering; monitor and measure local weather and know what to do in adverse conditions; an exclusion zone "in the order of 1.5 times the tower height" may be prudent where weather arrangements are not in place. | same HSE page | read |
| Do not use equipment intended exclusively for indoor use outdoors: it is often designed to resist overturning in only one direction and may not handle wind or the bending loads added by restraint/ballast or out-of-plumb erection. | same HSE page | read |
| Wind uplift can reduce bearing pressure at support points and therefore frictional resistance to sliding; structures with large openings or open sides see significantly higher wind loads than closed structures. | IStructE, [Temporary demountable structures — Winter 2020/21 considerations](https://www.istructe.org/resources/guidance/temporary-demountable-structures-winter-2020-21/) | reported (search summary) |
| ANSI E1.21-2024 sets minimum design and performance parameters for temporary structures at outdoor events; engineering documentation should state operating limits, including the unfactored service-level design wind speed. | [ANSI E1.21-2024 overview](https://blog.ansi.org/ansi/ansi-e1-21-2024-temporary-structures-outdoor-events/) | reported (page returned 403 on fetch) |
| HSE's page points readers to BS 7905-2:2000 for aluminium and steel trusses and towers, and to the IStructE *Temporary demountable structures* guidance. | [HSE page](https://www.hse.gov.uk/event-safety/outdoor-equipment.htm), [IStructE TDS](https://www.istructe.org/resources/guidance/temporary-demountable-structures-design-use/) | read / reported |
| F34 female base plate: 300 × 300 × 50 mm, **1.9 kg**, 4-point, aluminium. | [Global Truss F34BASEF](https://globaltruss.de/en/F34-base-plate-female/F34BASEF) | read |
| Steel base plate, 990 × 330 × 8 mm, **19.32 kg**, for F24/F31–F34 and telescope systems. | [Global Truss Base Plate 99 × 33 cm, Thomann](https://www.thomann.co.uk/global_truss_base_plate_99x33cm_black.htm) | read |
| Outrigger for ballast, F34BSB2, for F34 "Base New Style": shipping data 1570 × 460 × 170 mm, **42 kg**; spindle feet give a higher load than its predecessor. | [Global Truss F34BSB2](https://globaltruss.de/en/Outrigger-for-Ballast-steel-MKII/F34BSB2) | read (search summary for the load claim) |
| A manufacturer wind-ballast worked example uses a 1.2 safety factor and arrives at, for that illustrated rig, required ballast of 1,370 kg at A and 270 kg at B. | Global Truss GLOBALPEDIA (PDF linked from Global Truss product pages; direct fetch returned 404 during this review) | reported (search-index snippet only) |

### 2.2 Plain-language safe-stage configuration basics

- **Footprint first, then ballast.** A small base plate on its own is light (1.9 kg aluminium); stability against overturning comes from a wider base (outriggers / large steel base) and from ballast held down on it. Ballast placed anywhere else, or stacked in the middle, does much less.
- **Ballast stays put.** It is part of the structure for as long as the structure is up; removing it during use is a hazard, not a shortcut.
- **Wind is the main sideways load; area is the multiplier.** Open, tall and banner/screen-like structures catch more wind. Wind uplift also reduces the friction that stops a base sliding.
- **Keep it level, plumb and on ground that can take the load.**
- **Indoor kit is not outdoor kit.** Outdoor work needs systems designed for it, with operating limits and weather monitoring.
- **A competent person owns the design.** The game should never imply that passing its toy check means any real rig is safe.

### 2.3 Applied to LOAD OUT

1. **Stability kit pieces.** Add a `base-plate` (1 cell; aluminium ~2 kg default), `steel-base` (optional heavy option, ~19 kg), `outrigger` (1.57 m ≈ 3 cells per side, 42 kg, with spindle feet that visibly drop when deployed), and `ballast` blocks (20 kg stage weights in 20 kg steps; tie the art to the existing `weight_skate` — 20 cast-iron weights — without changing that cargo item's data). Ballast only snaps onto the base/outrigger area.
2. **A toy stability calculation, not a physics claim.** Expose these inputs: footprint half-width from base + deployed outriggers, total ballast mass on that base, tower height, supported span/cantilever beyond the last support, wind zone (0–3), exposed banner/screen area. Output **three bands** — `RIG OK`, `MARGINAL`, `NO GO` — plus a one-line reason ("Deploy both outriggers", "Add ballast", "Span too long for one tower", "Wind too strong — strike"). Do not print a factor of safety, kN, or "safe". Balance the numbers by playtest, not by copying an engineering formula.
3. **Hard game rules that mirror the real concerns:**
   - No floating or disconnected pieces; every piece must reach a base plate through the port graph.
   - A tower cannot accept truss until its base plate and **both** outriggers are placed (symmetry).
   - No ballast may be removed while the structure is standing; removing it invalidates the build and the stability band drops. In **Limited Stock / Fix It** levels, missing ballast or a one-sided outrigger is the fault to find.
   - A cantilever beyond N cells with no support fails early levels; later levels may allow a longer toy span if the stability band stays `RIG OK`.
   - In wind levels, a gust step raises the wind zone; if it exceeds the rig's band, the level enters `STRIKE` (a "get off the rig" moment) instead of pretending to simulate a collapse. This mirrors HSE's "monitor the weather and know what to do" without faking failure modes.
4. **Teach it by level, not by lecture.** Levels 1–3: indoor rig, base plates only. Level ~7: outriggers. Level ~10: ballast (heavy low, on the outrigger). Level ~12+: wind/banner area. The Help sheet has a five-line "Why ballast?" card with the HSE-like bullet list and the disclaimer. Fix It uses the same reasoning in reverse.
5. **Copy discipline.** Use "LOAD OUT rig rule" or "game stability check" in UI. Do not use "certified", "compliant", "safe" as a result label. The Help and About text must say: "LOAD OUT's truss and stability checks are simplified entertainment, not engineering approval. Real temporary structures need a competent person, the manufacturer's instructions and load tables, and the applicable standards."
6. **Do not add a fake collapse animation that looks like a real failure mode.** `STRIKE` is a game state with a clear "wind limit reached" message; celebration only on a valid build.

---

## 3. Mobile construction and building-puzzle UX

The target is a one-thumb-friendly 3D build puzzle at 390 × 844 and in landscape. The evidence points to a small set of rules: large targets, direct manipulation with a trustworthy destination preview, an explicit path for precision, generous undo, and a camera that does not fight the build.

### 3.1 Evidence

| Pattern | Finding | Source / grade |
|---|---|---|
| Touch target size | Buttons need a hit region of at least **44 × 44 pt**. Apple's game-control guidance: frequently used controls ≥ 44 × 44 pt; secondary controls such as menus ≥ 28 × 28 pt. Material recommends 48 × 48 dp. | [Apple HIG Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons), [Apple HIG Game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls), [Material minimum interactive size](https://developer.android.com/reference/kotlin/androidx/compose/material/minimumInteractiveComponentSize.modifier) — read |
| Thumb zones | Put frequent controls near the thumbs, avoid the centre and the regions used for movement/camera, and put secondary controls (menus, help) at the top. | [Apple HIG Game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls), [WWDC26: Make your game great with touch](https://developer.apple.com/videos/play/wwdc2026/358/) — read |
| Drag feedback | Show a translucent drag image promptly; highlight a destination only while it can accept; show an explicit refusal sign when it cannot; handle invalid drops by returning or fading the item; support undo; offer non-drag alternatives. | [Apple HIG Drag and drop](https://developer.apple.com/design/human-interface-guidelines/drag-and-drop) — read |
| Grab → preview → drop | Clear signifiers and feedback at each stage: grabbed state, preview before drop, clear drop-zone activation, easy reversal. | [NN/g: Drag-and-Drop: How to Design for Ease of Use](https://www.nngroup.com/articles/drag-drop/) — reported (summary) |
| Preview must be a promise | The finger-following piece and the destination ghost are different messages. Lift the dragged piece above the fingertip; make preview and drop use the *same* rule; avoid snapping across an occupied plot to a distant target; make "nowhere" a valid outcome (ghost removed, X, reason like "Plot occupied"); test boundaries and edges before release. | [A Drag Preview Is a Promise About Where the Piece Will Land](https://medium.com/@DesignbyAeth/a-drag-preview-is-a-promise-about-where-the-piece-will-land-ff33b6da1ab5) — read |
| Precision-heavy touch is stressful | Poly Bridge 2 uses drag-to-build and two-finger pan / pinch zoom; a mobile review complains that adjusting "a few millimetres" with a finger is stressful. | [Poly Bridge 2 guide](https://www.jaqly.com/apps/game/poly_bridge_2), [Google Play listing/reviews](https://play.google.com/store/apps/details?id=com.drycactus.polybridge2&hl=ja) — reported |
| Simple verb + orbit + undo | Townscaper's controls are place/remove by click, drag to rotate the camera, and undo/redo; press praised the touch controls and endless undo. | [Townscaper controls](https://www.trueachievements.com/walkthroughfull.aspx?walkthroughid=3478), [Android Police round-up](https://www.androidpolice.com/16-new-android-games-from-the-last-week-the-best-worst-and-everything-in-between-101721-102421/) — reported |
| Forgiving auto-snap, plus an escape hatch | Tiny Glade snaps modules automatically; Ctrl temporarily disables snap; undo is persistent and visually deconstructs. | [Tiny Glade beginner guide](https://www.switchbladegaming.com/cozy-games/tiny-glade-guide/), [Rock Paper Shotgun](https://www.rockpapershotgun.com/i-made-the-witchy-cottage-of-my-dreams-in-tiny-glade) — reported |
| Orbit/pan convention | Three.js `OrbitControls`: one finger = rotate, two fingers = dolly + pan; damping requires `update()` in the render loop. `<model-viewer>`: camera-controls, default target at the model's bounding-box centre, animated interpolation between orbits, tap-to-focus, pan target dot, and an explicit re-centring recommendation. | [OrbitControls docs](https://github.com/mrdoob/three.js/blob/ab6386854db0dcebd9800b95a9a5effde6071b19/docs/pages/OrbitControls.html), [model-viewer staging & cameras](https://modelviewer.dev/examples/stagingandcameras/) — read |
| Pointer handling | `setPointerCapture` keeps delivering pointer events when the contact moves off the element; implicit release on `pointerup`/`pointercancel`. Handle `pointercancel`. | [MDN Pointer events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events) — read |
| Dismissal and motion | Modals should dismiss with Esc, the Back gesture/button and assistive technology. Reduced-motion preferences should cut camera swoops and big pan/zoom animations. | [Chrome: dismiss platform controls](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/platform-controls-dismiss-dialog), [MDN prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion) — read |

### 3.2 Applied to LOAD OUT — Truss Master controls

1. **Layout and hit areas.** Use a 3D canvas behind a HUD. Top bar: Exit, level name/star goal, Help, Undo/Redo. Bottom tray: piece cards ≥ 64 px tall in a horizontal scroller. Bottom-right cluster (thumb zone): **Rotate ⟲ / ⟳**, **Remove**, **Hint**; primary "Check / Finish" only where a mode needs it. Everything tappable ≥ 48 × 48 CSS px (minimum 44), gap ≥ 8 px, safe-area insets respected, `100dvh`/`100svh` handling, no critical control in the centre-bottom build area. Secondary controls (Help, Exit) at the top.
2. **Gesture map (touch):**
   - **Tap a tray piece** → arm it; **tap a valid port/cell** → place it. This tap-to-place path is the precision and accessibility alternative to dragging.
   - **Drag from the tray or from a placed piece** → ghost follows; release commits only a valid placement.
   - **Tap a placed piece** → select; its inspector offers Rotate ⟲/⟳, Remove and pin state. Dragging a placed piece moves it.
   - **One-finger drag on empty canvas** → orbit; **pinch** → zoom; **two-finger drag** → pan. Camera orbiting is locked while a piece is being dragged. A visible **Reset view** button and double-tap on empty canvas re-frame the build.
   - **Tap a joint badge** → open the tiny joint card (pins 4/4). Normal placement auto-fits pins; the badge is status and a Fix It target.
   - **Keyboard (desktop):** R rotate, Shift+R reverse rotate, Ctrl/Cmd+Z undo, Shift+Ctrl/Cmd+Z redo, Esc cancel/exit, arrows orbit, +/- zoom, Enter confirm; every action also has a visible button. Keep `pointercancel` and release-outside handling via pointer capture.
3. **One placement resolver for preview and commit.** `resolvePlacement(piece, pointer, state)` returns either `{ok, pose, joints, reason}` or `{ok:false, reason}`. The ghost renders that result and the drop applies exactly it. Never let the visual snap and the commit use different rules.
4. **Snap rules that feel magnetic without lying:**
   - Candidate search: nearest free port within about 1 cell / ~48 screen px; score by exact port alignment first, then distance; keep the current candidate until the pointer leaves it by a small hysteresis band (~12 px) to stop flicker at boundaries.
   - Never reach across an occupied cell or more than one cell to find "somewhere".
   - Snap to the cell under the *piece's* anchor point, not the finger. On touch, offset the dragged piece above the fingertip by a consistent ~48 px and keep the destination ghost on the board.
   - Valid ghost: translucent destination piece plus highlighted connector rings/pins; invalid: no destination ghost, red outline, X and a short reason chip ("No free port", "Pins 3/4", "Needs base plate", "Kit stock empty", "Span too long").
   - Invalid release returns the piece with a 120–160 ms ease, changes nothing, costs nothing, and never "helpfully" jumps to another cell. A failed drop must be cheap.
   - Rotation is explicit. If exactly one orientation can fit, you may auto-turn the ghost and say "Turned to fit"; if several fit, keep the player's orientation and let them rotate.
5. **Undo, redo, reset.** Unlimited or ≥ 50-step undo/redo as command history; both on-screen buttons and shortcuts. Undo also restores kit stock, ballast state and pin state. "Reset view" is separate from "Undo".
6. **Feedback and accessibility.** Visible press states on every control; audio click through the existing `AudioEngine`; subtle snap pulse; no screen shake. Colour is never the only cue (outline + icon + text). `prefers-reduced-motion` replaces camera transitions and celebration motion with cuts/fades. Canvas gets an accessible label and a "How to play" text list; overlay is a real dialog/full-screen layer that closes on Esc/Back and restores focus to its launch card. No hover-only affordances.
7. **Mode notes (using the roadmap's nine modes):**
   - **Build It / Free Build:** full placement loop; Free Build never fails, stability meter still shown.
   - **Missing Piece:** show 3 large candidate pieces (≥ 64 px), one tap to fill; no dragging needed.
   - **Fix It:** pre-build a rig with missing pins, one wrong corner, a missing outrigger or short ballast; pulse problems softly after ~8 s so nobody has to hunt a pixel; tapping the joint or base opens the fix.
   - **Against the Clock:** pause timers when `document.hidden` or the overlay closes; never make fine rotation the bottleneck; keep generous thresholds.
   - **Memory Build:** show the blueprint, then build with a "peek" count; don't hide controls.
   - **Limited Stock:** keep the remaining kit/ballast counts always visible and warn when a placement would consume the last unit.
   - **Daily Blueprint:** shareable seeded ID, same rules as Build It.
8. **Deliberate test moments** (for the QA pass, browser-emulated at minimum): empty cell beside an occupied one; boundary between two ports; target near each screen edge; 390 × 844 portrait and landscape; thumb over the target; slow drag and fast flick; invalid release; rotate-then-place; undo after pins; pointercancel from a system gesture. Physical-iPhone feel remains unverified.

---

## 4. Browser artwork replacement pipeline (Vite → GLB → cache)

### 4.1 Baseline measured in this repository (tested, 20 Dec 2026, before v2 edits)

| Fact | Value / observation |
|---|---|
| Build output | `dist` ≈ 12 MB; main JS chunk `dist/assets/index-Cu_8aXU0.js` = 1,264,748 bytes (uncompressed); `dist/assets/gaffer-rig-CUHXV7w3.glb` = 3,342,452 bytes |
| Service worker precache | `dist/sw.js` has 207 precache entries; `gaffer-rig-*.glb` is among them |
| Vite config | `base: './'`; `__APP_VERSION__` from `package.json`; emits `version.json`; `globPatterns` includes `glb`, audio, images, html/js/css; `maximumFileSizeToCacheInBytes: 6 * 1024 * 1024` |
| Existing GLB pattern | `src/render/gaffer-model.ts` uses `new URL('./gaffer-rig.glb', import.meta.url).href` with a procedural fallback on failure — this is the pattern to copy for statically imported built-in GLBs |
| Nginx cache policy | `location /assets/ { expires 1y; }` — this also covers anything placed in `public/assets/` (copied to `dist/assets/` unhashed). `sw.js`, `registerSW.js`, `manifest.webmanifest`, `version.json` get `expires -1`; SPA fallback `expires -1` |
| CSP | `script-src 'self'` (no `'wasm-unsafe-eval'`); `worker-src 'self' blob:`; `img-src 'self' data: blob:`; `connect-src 'self'` |
| Workbox default | `maximumFileSizeToCacheInBytes` default is 2,097,152 bytes in the installed `workbox-build` typings/schema; this repo raises it to 6 MiB |
| PWA registration | `dist/registerSW.js` only calls `navigator.serviceWorker.register('./sw.js', { scope: './' })`; no `virtual:pwa-register` import exists in `src`, so there is no page-reload hook on update |

### 4.2 Vite's asset rules (what gets hashed and what does not)

- **Imported assets** (JS import or static `new URL('./file', import.meta.url)`) join the build graph, get content-hashed filenames and are processed by plugins. `new URL` must have a static string; Vite transforms it. ([Vite static asset handling](https://vite.dev/guide/assets))
- **`public/` assets** keep exact file names and are copied to the dist root as-is; the docs recommend importing assets unless you specifically need stable names. Reference them via a base-aware URL. ([Vite static asset handling](https://vite.dev/guide/assets))
- **Long-term caching** works by combining a very long `max-age` with a changed filename on every content change (hash or version). HTML/SW entry points must not be cached that way. ([web.dev: Make use of long-term caching](https://web.dev/articles/use-long-term-caching), [Love your cache](https://web.dev/articles/love-your-cache))
- **Consequence for replacement art:** a replaceable file in `public/assets/` under the current nginx rule is served for one year from the same URL. Changing its bytes will not reach a returning player. Either make its name/query change, or serve it under a non-long-cached location.

### 4.3 GLB/glTF optimisation and decoder choices

- **Export as GLB** (single binary glTF 2.0) with PBR materials; load with three.js `GLTFLoader` (supports `KHR_draco_mesh_compression`, `KHR_texture_basisu`, `EXT_meshopt_compression` when the matching decoder is attached). ([three.js GLTFLoader](https://threejs.org/docs/index.html#examples/en/loaders/GLTFLoader))
- **Inspect first, then optimise.** `gltf-transform inspect model.glb` reports geometry/texture/draw-call hot spots; the one-step `gltf-transform optimize in.glb out.glb --compress draco --texture-compress webp` and individual commands (`meshopt`, `draco`, `webp`, `etc1s`, `uastc`, `resize`, `prune`, `join`, `simplify`, …) are documented. ([glTF Transform CLI](https://gltf-transform.dev/cli)) For geometry-heavy files, `gltfpack` from meshoptimizer is an alternative (`-c` compressed, `-cc` stronger compression, EXT_meshopt_compression). ([gltfpack](https://meshoptimizer.org/gltf/))

| Compression | What it needs at runtime | Fit for LOAD OUT v2.0 now |
|---|---|---|
| Plain GLB + **WebP** textures (`--texture-compress webp`, `EXT_texture_webp`) | Browser's native WebP decoder; GLTFLoader handles the extension; no extra decoder files, no CSP change | **Recommended default** for replacement art. Small stylised models do not need more. |
| **meshopt** geometry (`--compress meshopt`, `EXT_meshopt_compression`) | `MeshoptDecoder` (`three/examples/jsm/libs/meshopt_decoder.module.js`, 29,256 B locally) plus WebAssembly → CSP must allow `'wasm-unsafe-eval'`; self-host the module and precache it | Good second step for geometry-heavy GLBs — only after the CSP/decoder work below |
| **Draco** geometry (`KHR_draco_mesh_compression`) | `DRACOLoader` + decoder files from three's package: `draco_decoder.wasm` 192,420 B + `draco_wasm_wrapper.js` 58,456 B (+ 512 KB JS fallback), self-hosted at a pinned path; WASM CSP | Not worth it for the small procedural-style kit |
| **KTX2 / Basis Universal** textures (`KHR_texture_basisu`) | `KTX2Loader` + `basis_transcoder.js` 57,529 B + `basis_transcoder.wasm` 527,333 B, `setTranscoderPath(...)`, `detectSupport(renderer)`; WASM CSP; decoder files must be precached for offline | Later option for large photographic textures; overkill for flat-colour PBR art |

- **CSP matters.** WebAssembly compilation is gated on `'wasm-unsafe-eval'` (or `'unsafe-eval'`) in `script-src`. ([W3C Content Security Policy Level 3, script-src](https://www.w3.org/TR/CSP3/#script-src)) The current `script-src 'self'` will block the WASM decoders that three r187 ships for Draco/Basis/meshopt. If you enable them, add `'wasm-unsafe-eval'` to `nginx.conf` **and** ensure the decoder `.wasm`/`.js` files are served from the same origin and listed in the precache.
- **Dispose on replace.** three.js does not free GPU resources for geometries, materials or textures until `dispose()` is called; call it when switching models, closing overlays or replacing art. ([three.js: How to dispose of objects](https://threejs.org/manual/#en/how-to-dispose-of-objects))
- **Size guidance.** A practitioner guide for 3D product pages recommends poster-first loading, deferring the viewer, reserving aspect ratio, testing on mid-range Android and a rough 3–8 MB mobile model range with 2K textures. That range is for photoreal product shots; LOAD OUT's stylised low-poly art should aim far lower. Treat it as an upper bound, not a target. ([Solaya: 3D product page load speed](https://blog.solaya.ai/blog/3d-product-page-load-speed), [model-viewer Lighthouse example](https://modelviewer.dev/examples/lighthouse2.html) — reported)

### 4.4 Fallbacks, replacement at runtime and lazy loading

- **Keep the procedural baseline.** Existing `buildForklift` / `buildFlatbed` rigs and the truss renderer are the zero-fetch default; a GLB *upgrades* the look when available. This is already the Gaffer pattern (procedural fallback on fetch failure). It also means missing/bad replacement art can never break play.
- **Fallback chain:** runtime override → built-in GLB (if registered) → procedural model. If the GLB fails to parse or 404s, silently keep the fallback, log once, never show a blank canvas.
- **Swap safely:** load into a detached object first, validate bounds/materials, then swap; tag each load with a generation token and ignore late responses; dispose the old object's geometry/materials/textures after swap; share materials where possible.
- **Lazy loading:** dynamically `import()` the two new overlays so the Home bundle does not grow and neither overlay's code is parsed on first paint; Vite/Rollup will split them and share `three` as a common chunk. ([Vite dynamic import](https://vite.dev/guide/features)) Warm the imports on idle or on hover/focus of the launch cards if desired; never construct a WebGL context until the overlay opens. Load GLBs on overlay open / model selection, not at boot.
- **Reserve the space:** give the canvas a fixed aspect-ratio wrapper so moving from a poster/procedural placeholder to the viewer causes no layout shift. ([Solaya](https://blog.solaya.ai/blog/3d-product-page-load-speed), [model-viewer Lighthouse example](https://modelviewer.dev/examples/lighthouse2.html) — reported)

### 4.5 Applied to LOAD OUT — manifest, versioning and cache busting

1. **One source of truth.** The `src/assets` registry (the replacement-artwork workstream) owns stable IDs; a build step emits a machine-readable `assets-manifest.json` with at least: `schemaVersion`, `appVersion`, `revision` (aggregate content hash), `generatedAt`, and per entry `{ id, kind, url, bytes, sha256, fallback, builtin: boolean }`. `version.json` stays the deploy smoke endpoint; the manifest is the artwork contract.
2. **URLs must change when bytes change.**
   - Built-in artwork imported through Vite → content-hashed filenames (`/assets/name-<hash>.glb`) and precached with `revision: null`-style hashed URLs.
   - Public override slots → versioned filename (`/artwork/overrides/<id>.<hash8>.<ext>`) **or** `?v=<hash8>`; do not rely on an unversioned public file.
   - Do not put unversioned replaceable files in `public/assets/` while nginx keeps `expires 1y` on `/assets/`. Move override slots to `/artwork/` with short/no caching, or keep them versioned.
3. **Cache headers to finish the job.** `/assets/` hashed files: `Cache-Control: public, max-age=31536000, immutable`. HTML, `sw.js`, `registerSW.js`, `manifest.webmanifest`, `version.json`, `assets-manifest.json`: no-cache. Add MIME types for `.glb` (`model/gltf-binary`), `.wasm` (`application/wasm`) and `.webp` if not already served correctly. (lead scope: `nginx.conf`.)
4. **Choose one cache-busting convention and align the SW with it.** Workbox's precache route matches the precached URL; by default it only ignores `utm_*` and `fbclid` query parameters. If a registered asset is requested as `/assets/x.glb?v=hash`, either precache exactly that URL, use hashed filenames instead (cleaner), or set `ignoreURLParametersMatching: [/.*/]` in the `workbox` config. ([workbox-precaching](https://developer.chrome.com/docs/workbox/modules/workbox-precaching)) Verify the actual offline request path in a test.
5. **GLB defaults.** Ship plain GLB + WebP textures for any v2 replacement art; no Draco/KTX2/meshopt until the CSP + decoder files + precache + extension test exist. Add a test that fails if a registered GLB declares an extension whose decoder is not configured (inspect `extensionsUsed` in the GLB JSON chunk or via gltf-transform).
6. **Budgets and a guard.** Current precache total is about 11.5 MB (207 entries) before v2 art. Suggested v2 limits: hero vehicle GLB ≤ 1.5 MB, small prop/attachment GLB ≤ 0.5 MB, textures ≤ 1024² (2048 only for a hero), total precache ≤ ~16–20 MB unless a deliberate decision says otherwise. Add a build check that (a) every manifest entry's file exists, (b) its size is under the per-file cap, and (c) it is in the precache or explicitly in a runtime-cached allow-list. Remember files over `maximumFileSizeToCacheInBytes` are skipped, not failed.
7. **Prove replacement, don't assume it.** Automated proof for the QA pass: swap one registered image and one GLB with altered bytes under the same ID → build → manifest `revision`, URL and SW precache revision all change; first load gets the new bytes; old cache is removed after activation; a missing override falls back to the procedural model with no error UI. Include a screenshot of the replaced art.
8. **Docs for authors.** The replacement guide should state the manifest schema, the drop-in folder/naming rule, the hashing step (script or `npm run build`), the acceptance checks, and that unversioned stable paths are only allowed in the no-cache override location.

---

## 5. Vehicle showroom interaction patterns

### 5.1 Evidence

| Pattern | Evidence | Grade |
|---|---|---|
| Configurator anatomy | Toyota Mirai WebGL experience: six exterior colours plus wheel options, 360° interior views with colour/accent options, up to ten hotspots with pop-ups and animated camera zooms into the feature, day/night environment, an X-ray powertrain view, mobile-friendly. | [Groove Jones: Toyota Mirai WebGL configurator](https://www.groovejones.com/toyota-mirai-webgl) — read |
| Preset views and annotations | A dealer vehicle configurator offers preset camera views such as "Full view", "Wheels" or "Steering wheel" and annotations for features; also true-scale mobile AR. | [Product3D vehicle configurator](https://product3d.io/en/solutions/vehicles/) — reported (page returned truncated; summary from listing) |
| Orbit/camera behaviour | `<model-viewer>`: camera-controls, initial `camera-orbit`, auto-interpolated orbit transitions, default target = bounding-box centre, tap-to-focus, click-off resets to centre, pan sets a visible target dot, and an explicit recommendation to add your own re-centre logic. | [model-viewer staging & cameras](https://modelviewer.dev/examples/stagingandcameras/) — read |
| Embeddable viewer controls | Sketchfab Viewer API exposes annotations, GUI controls and orbit constraints (for example `orbit_constraint_pan` to stop panning) and camera limits. | [Sketchfab Viewer API](https://sketchfab.com/developers/viewer/initialization) — reported |
| three.js orbit defaults | `OrbitControls` = orbit + dolly + pan; touch mapping one-finger rotate / two-finger dolly-pan; damping needs `controls.update()` every frame. | [OrbitControls docs](https://github.com/mrdoob/three.js/blob/ab6386854db0dcebd9800b95a9a5effde6071b19/docs/pages/OrbitControls.html) — read |
| Load speed | Poster first, defer viewer until viewport/interaction, reserve the aspect ratio, test on a mid-range Android; screenshots and clean UI are part of the "showroom" value. | [Solaya](https://blog.solaya.ai/blog/3d-product-page-load-speed), [model-viewer Lighthouse example](https://modelviewer.dev/examples/lighthouse2.html) — reported |
| Screenshot export | `canvas.toBlob(callback, type, quality)` produces a Blob for download; for a WebGL canvas, either render immediately before capture or construct the renderer with `preserveDrawingBuffer: true` (the context attribute is chosen at creation). | [MDN: HTMLCanvasElement.toBlob](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob), [three.js WebGLRenderer](https://threejs.org/docs/index.html#api/en/renderers/WebGLRenderer) — read |

### 5.2 Applied to LOAD OUT — Vehicle Asset Studio

1. **Reuse, don't fork, the rigs.** Drive the studio from the existing `FORKLIFTS`, `FLATBEDS`, `buildForklift` and `buildFlatbed` (showroom-owned adapters for telehandler/attachments on top). Keep a view-only `ShowcaseSpec`: id, name, class/role, blurb, stat rows (with units and a "game values" note), colour options, livery options, camera presets, animation controls, attachment points. Never change gameplay physics to suit a camera.
2. **One screen, clear hierarchy.**
   - Desktop: model switcher rail on the left; canvas centre; detail panel on the right (identity, stats, colours, livery, actions).
   - 390 × 844: top bar (Back, title, Clean, Help), reserved-aspect canvas for roughly half the viewport, horizontal model chips, bottom sheet with name/blurb, stat rows, ≥ 44 px colour swatches, action row. Safe-area padding; sheet scrolls; no important control hidden under the thumb.
   - Model chips show a name (and class), not only a tiny icon; mark locked/future vehicles honestly if they are not selectable.
3. **Camera controls.** One-finger drag = orbit around the model centre; pinch = zoom; two-finger drag = pan (optional; can be disabled, as Sketchfab's orbit constraint does). Damped, clamped (polar angle, distance), with a visible **Reset view** and double-tap-empty re-centre. Provide labelled presets: **3/4 hero, Side, Front, Top, Detail (forks/mast or boom)**. Animate preset transitions over 300–450 ms with ease; a reduced-motion preference changes them instantly. Auto-rotate turntable is an opt-in toggle, off by default. No orbit jump when switching models: reset to the hero view, or preserve the yaw only if it reads clearly.
4. **Colour and livery.** Tapping a swatch applies instantly to the body/accent materials (livery patterns as a small segmented control). Swatches are at least 44 × 44 px, carry a name, use a selected ring **and** a check mark, and expose `aria-pressed`. Give neutrals enough contrast on the panel; don't signal selection by colour alone. Keep the selection in memory per model; if persisted, use a new showroom-only key.
5. **Animation and attachment controls.** Expose hydraulic/boom/attachment tests as big press-and-hold buttons or sliders with clear labels and units: raise/lower forks, tilt carriage, extend/retract boom, cycle attachment. A "Run test" button plays a scripted 3–5 s cycle (raise, tilt, lower) so a player can compare vehicles. For attachments, show a short name + compatible-vehicle list, update the visual and the stats card, and note when a stat is a game value.
6. **Anatomy / hotspot layer.** A toggle shows 3–5 labelled hotspots or an X-ray-style overlay (lift path, fork envelope, attachment footprint, counterweight) that opens a one-line explanation card — inspired by the Mirai's X-ray and hotspots, kept to a handful. Make the points real tabbable buttons with text, not mystery circles. This is also where collision/attachment overlay can live in a read-only, clearly labelled form.
7. **Comparison.** Let the player pick A and B (two vehicles) and show a side-by-side table of the same stat rows with differences highlighted (higher/lower arrows) and colour chips; a "swap" control toggles which model is on the canvas. Prefer one canvas + a table over two WebGL contexts; if two canvases are used, cap DPR lower and verify on mobile. Stats come from one data source, not from rendered strings.
8. **Clean mode and PNG export.** Clean mode hides every panel and keeps a small exit/restore chip. Capture: hide UI, render, then `canvas.toBlob('image/png')` and download as `loadout-studio-<id>-<colour>.png` with a success toast. For reliability use `preserveDrawingBuffer: true` on the studio renderer (or render in the same task immediately before capture); dispose/restore state afterwards. No screen capture API, no server.
9. **Performance and lifecycle.** This overlay owns its renderer/canvas per the integration contract. Cap DPR at ≤ 2 (1.5–2 is the roadmap bound); cheap shadows or none; pause the loop when the document is hidden or the overlay is closed; reuse procedural rig geometries/materials between models; dispose anything model-specific on switch and everything on `destroy()` (listeners, rAF, renderer, context). No duplicate `AudioContext`; route beeps/horn through the existing audio engine. Use a procedural placeholder immediately; a GLB upgrade, if any, swaps in without blocking.
10. **Entry/exit and accessibility.** Open from a Home launch card; Esc and Back close; focus returns to the launch card. Every icon button has an accessible name; the stats table is real text; colour names are read; keyboard users can orbit (arrows), zoom (+/-), switch models (brackets or arrow list), reset (R) and toggle clean mode (C). Physical touch feel on iPhone remains to be tested.

---

## 6. Offline PWA asset caching and cache invalidation

### 6.1 How the current setup behaves (tested by reading the built output and config)

- `vite.config.ts`: `VitePWA({ registerType: 'autoUpdate', injectRegister: 'auto', workbox: { globPatterns: [... 'glb'], navigateFallback: 'index.html', cleanupOutdatedCaches: true, clientsClaim: true, skipWaiting: true, maximumFileSizeToCacheInBytes: 6 MiB } })`.
- `dist/registerSW.js` registers `./sw.js` on load; there is **no** `virtual:pwa-register` import in `src`. So on a new deployment the new service worker installs, precaches changed entries, calls `skipWaiting()`, activates, claims the open page with `clientsClaim` — but the already-open page is **not** reloaded. The old page keeps its old JS and its old hashed chunk URLs in memory.
- `dist/sw.js` precaches 207 entries at the time of measurement (before v2 changes), including the 3.34 MB Gaffer GLB. Workbox's content-hash revisions cover non-hashed URLs; Vite-hashed URLs are listed with `revision: null` and treated as immutable.
- `cleanupOutdatedCaches: true` means old precache entries are deleted when the new SW activates. Combined with the no-reload behaviour above, an old page whose lazy chunk was removed by the new SW can fail to import it (`Failed to fetch dynamically imported module`) until the page reloads.
- `maximumFileSizeToCacheInBytes` is raised from the Workbox default of 2,097,152 bytes to 6,291,456 bytes; larger files are silently left out of the precache.

### 6.2 What the platform documentation says

- **Precache mechanics.** `workbox-precaching` reads the precache manifest (each entry has `url` + `revision`); new or revised entries are fetched during the new SW's `install`; only when it activates does it serve them; during `activate` it removes entries no longer in the manifest. The precache route is cache-first. Hashed URLs are best used with `revision: null`; for unhashed files Workbox appends a build-time content-hash cache key. ([workbox-precaching](https://developer.chrome.com/docs/workbox/modules/workbox-precaching))
- **URL parameters.** By default, requests with `utm_*` or `fbclid` parameters are matched to the precached entry without the parameter. Other query strings are not ignored unless `ignoreURLParametersMatching` is configured, e.g. `[/.*/]`. ([workbox-precaching](https://developer.chrome.com/docs/workbox/modules/workbox-precaching))
- **Updates and open tabs.** By default an updated SW waits until every controlled tab is closed or navigates. To update immediately, Workbox documents the pattern: page listens for `waiting`, asks the user, sends `SKIP_WAITING` (`messageSkipWaiting()`), then reloads in a `controlling` handler — noting that the app may want to save transient state before reload. ([Workbox: Handle service worker updates immediately](https://developer.chrome.com/docs/workbox/handling-service-worker-updates))
- **`autoUpdate` warning.** vite-plugin-pwa's auto-update mode forces `clientsClaim` and `skipWaiting`, and warns that users can lose data in open tabs; automatic page reload additionally needs the `virtual:pwa-register` module and `registerSW({ immediate: true })`. ([vite-plugin-pwa: Automatic reload](https://vite-pwa-org.netlify.app/guide/auto-update))
- **Outdated caches.** Vite PWA enables `cleanupOutdatedCaches` by default for `generateSW` and recommends leaving it on; each build's precache manifest only changes revisions for files whose content changed. ([vite-plugin-pwa: Automatic reload — Cleanup Outdated Caches](https://vite-pwa-org.netlify.app/guide/auto-update))
- **Runtime caching and quota.** `ExpirationPlugin({ maxEntries, maxAgeSeconds, purgeOnQuotaError: true })` bounds runtime caches; browsers set their own storage limits (Chrome incognito is around 100 MB), and opaque cross-origin responses are quota-inflated — not an issue for same-origin LOAD OUT art. `navigator.storage.estimate()` exposes approximate usage. ([Workbox: Understanding storage quota](https://developer.chrome.com/docs/workbox/understanding-storage-quota))
- **Versioned cache names.** A hand-written SW can version its Cache Storage names and delete all caches except the current one in `activate`; this is the same invalidation shape Workbox implements. ([MDN: CycleTracker service worker](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Tutorials/CycleTracker/Service_workers))

### 6.3 Applied to LOAD OUT

1. **Update policy: prompt between shifts, not mid-puzzle.** Recommended: change to `registerType: 'prompt'`, import `virtual:pwa-register` in the app entry, and show a small "New version ready — reload between shifts" toast when `onNeedRefresh` fires. Only call the update callback when the player accepts (and only when no overlay is open or after state is saved). Keep `cleanupOutdatedCaches: true`; keep `clientsClaim: true` (the reloaded page should be controlled immediately). If the team keeps `autoUpdate` for simplicity, then (a) add the `virtual:pwa-register` hook, (b) auto-reload only on `controlling` when idle, after persisting state, and (c) treat a lazy-chunk import failure as "stale version": one-shot reload with a session guard, then a "Please reload" message. Do not leave the current "new SW claims old page silently" behaviour for v2's lazy chunks.
2. **Precache what the offline promise needs.** Keep the shell, no-external-font CSS, main JS, `three` chunk, existing Gaffer/audio, procedural code and small registered artwork in precache. If new GLBs are small enough, add them by extending `globPatterns` only for the extensions actually shipped (`webp`, `glb`; add `ktx2`, `wasm` only if the decoder route is enabled). Do not add broad patterns that would sweep in optional art you intend to runtime-cache.
3. **Runtime-cache optional high-fidelity art.** Register a `CacheFirst` route for `/artwork/` or optional models with `cacheName: 'loadout-art-v2'` and `ExpirationPlugin({ maxEntries: 40, maxAgeSeconds: 30 * 24 * 60 * 60, purgeOnQuotaError: true })`. The procedural model is the fallback if the art is not cached and the network is down. Built-in replacement art that users expect offline must be precached instead. ([Workbox storage quota](https://developer.chrome.com/docs/workbox/understanding-storage-quota))
4. **Assert the precache manifest at build time.** After the Vite build, parse `dist/sw.js` (or generate the manifest through `workbox-build`) and fail the check when a built-in registered asset is missing from the precache, larger than the per-file cap, or when the total precache exceeds the chosen budget (suggest ≤ ~16–20 MB). This catches the silent "over 6 MiB → not precached" failure that otherwise only shows up offline. Current total is ~11.5 MB; report the new total in the QA notes.
5. **Config for query-string cache busting.** If any asset URL carries `?v=<hash>` and is also precached, set `ignoreURLParametersMatching: [/.*/]` in the `workbox` config, or avoid the query for precached files (hashed filenames are cleaner and already handled by Workbox's `revision: null` path). Write an offline test for the exact URL the app requests. Do not assume the default parameter handling covers `v=`.
6. **HTTP cache headers, keyed to the new pipeline.**
   - Hashed `/assets/*`: `Cache-Control: public, max-age=31536000, immutable` (currently `expires 1y`; add `immutable`).
   - Versioned overrides: same long cache is fine because the URL changes.
   - Unversioned override slots or manifest files: `no-cache` (or a short max-age) and outside `/assets/` if unversioned.
   - `index.html`, `sw.js`, `registerSW.js`, `manifest.webmanifest`, `version.json`, `assets-manifest.json`: no-cache.
   - Verify correct MIME types for new extensions. (lead scope: `nginx.conf`.)
7. **Version surfaces stay aligned.** `package.json` version → `VERSION` → `__APP_VERSION__` → `version.json` → manifest `appVersion`. A bump changes the build, SW content and precache revisions. Add the assets manifest revision to the QA smoke so a deploy is not called good just because `version.json` changed while the artwork manifest stayed stale.
8. **Offline QA matrix for the QA pass** (not run by this research task):
   - Fresh profile → load once → go offline → reload → Home works, Truss Master opens, Vehicle Studio opens, a registered GLB/image renders.
   - One online launch of an optional runtime-cached model, then offline → model available; a never-fetched optional model → procedural fallback, no blocking error.
   - Build A → install → build B with one changed asset → open under A → prompt appears (or the documented update path) → accept → new asset served; `caches.keys()` no longer lists A's precache; old hashed chunks no longer requested.
   - Simulate an old page importing a deleted lazy chunk → the one-shot reload path is triggered and recovers; no infinite reload loop.
   - `version.json` and `assets-manifest.json` are not stale after deploy; Home's About card shows the new version.
   - Storage: `navigator.storage.estimate()` before/after; total precache printed; no opaque responses cached.
9. **What stays out of scope.** No background sync, push, offline analytics, or cross-origin CDN. LOAD OUT remains a static same-origin PWA; the only new offline surface is registered art. If a future CDN is introduced, revisit CORS/opaque responses and the CSP together.

---

## 7. Suggested implementation order and open questions

### 7.1 Order (smallest dependencies first)

1. **Asset registry + generated manifest + hash/version rule + build assertion** (asset-architect, with lead on nginx). This unblocks both the showroom and any Truss Master art slots without shipping binaries.
2. **Truss port graph + kit data + placement resolver + undo/redo** (truss-engineer) using the weights and corner inventory above. Get the goalpost and "no loose ends / all pinned" completion right first.
3. **Stability toy + base/outrigger/ballast kit + Fix It faults**; layer wind in later levels.
4. **Vehicle Studio** reusing rigs, then camera presets, colours, animation/attachment tests, comparison table, clean mode, PNG export.
5. **Lead integration:** launch cards, overlay lifecycle, PWA update prompt, CSP/cache headers, version bump.
6. **QA:** 390 × 844 + landscape + desktop; touch-emulated tests for snap/boundary/invalid/undo; offline matrix above; replacement proof (image + GLB); physical-iPhone checklist left open honestly.

### 7.2 What this research did not establish

- No physical-iPhone Safari test, thermal test or real touch-feel measurement.
- No real load charts or structural validation: the toy stability bands must be treated as game balance. The GLOBALPEDIA ballast example is reported from a search snippet only; its PDF link returned 404 on direct fetch.
- No evidence that one control scheme is universally best for building puzzles on mobile; the proposal is a synthesis of Apple/Material HIG, drag-preview research, and the controls of Poly Bridge 2, Townscaper and Tiny Glade.
- No benchmark of a shipped v2 GLB on a mid-range phone; the size guidance is from secondary practitioner sources plus local file measurements.
- `'wasm-unsafe-eval'` and decoder behaviour on iOS Safari WebKit (and the site's CSP) were not tested in this task; treat the Draco/meshopt/KTX2 route as "requires a spike with CSP + offline tests".
- Real corner kit counts are taken from TAF's product listings; other manufacturers bundle connectors differently. The game's "one kit per joint" is a simplification.

### 7.3 Closing note on tone

The research points to a richer, more physical LOAD OUT — real-feeling spigots, a proper 0.5 m corner cube, ballast on outriggers and a showroom that lets players inspect the fleet — without turning a bright casual game into a structural-engineering simulator. The line to hold is explicit: **truss construction and vehicle handling are simplified entertainment, not engineering approval.** Say it in the Help sheets, in the docs, and whenever a score could be mistaken for a real-world verdict.

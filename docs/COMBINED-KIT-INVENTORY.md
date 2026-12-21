# Combined Kit Inventory integration

Checklist source: [`docs/COMBINED-KIT-INVENTORY.json`](COMBINED-KIT-INVENTORY.json), copied
unchanged from the supplied `LOAD OUT - Combined Kit Inventory.zip` (17:00, 21 December 2026).
The zip's offline **Bench/** models and `Open Kit Inventory.html` are review-only and are
not shipped. Its three Bench helpers (`bench-box-1m`, `bench-tri-1m`, `bench-ladder-1m`)
are not components and are not reachable from the game catalog.

## Existing Blueprint IDs (17) — retained, no art swap

`box-corner-2way`, `box-corner-3way`, `box-tee`, `box-cross`, `box-curve-90`,
`light-beam`, `led-panel`, `tri-corner-2way`, `tri-corner-3way`, `tri-tee`, `tri-cross`,
`tri-curve-90`, `ladder-corner-2way`, `ladder-corner-3way`, `ladder-tee`, `ladder-cross`,
`ladder-curve-90`.

These IDs, their orientations, ports and collisions are unchanged. The inventory model
bounds are a visual reference, not a renderer swap: box/tri/ladder junction models are
centred around their socket axes, while the game anchors them on lattice nodes, and the
existing fixture envelopes are deliberately larger than the physical art. No existing
procedural artwork (including every steel deck and the legacy LED panel) was replaced.

The legacy `led-panel` remains the 2 m × 1 m assembly: four-cell wide, two-cell high,
hanging below its anchor. Existing values keep working in old saves and old blueprints.

## Reviewed new Blueprint definitions (17 candidates)

| Inventory ID | Decision | Game rule added |
|---|---|---|
| light-moving-wash | Enabled | Half-coupler fixture socket; yaw |
| light-moving-profile | Enabled | Half-coupler fixture socket; yaw |
| light-led-batten | Enabled | Half-coupler fixture socket; yaw |
| light-audience-blinder | Enabled | Half-coupler fixture socket; yaw |
| rig-chain-motor | Enabled | Rigging category; half-coupler fixture socket; yaw |
| pa-flying-frame | Enabled | Fixture socket + speaker seat; yaw |
| pa-flown-array-box | Enabled | Speaker male top / female bottom sockets; yaw |
| pa-ground-sub | Enabled | Floor-standing support; yaw; speaker seat on top |
| pa-front-fill | Enabled | Half-coupler fixture socket; yaw |
| pa-stack-adapter | Enabled | Speaker male base / female seat; fixed |
| led-cabinet-500 | Enabled | 1×1 cell screen; LED edge sockets on four sides; clamp hanger |
| led-cabinet-1000 | Enabled | 1×2 cell screen; LED edge sockets on four sides; clamp hanger |
| steel-deck-8x4 | Enabled | 4×2 depth deck block, four separate stage-leg sockets |
| light-deck-4x4 | Enabled | 2×2 depth deck block, four separate stage-leg sockets |
| stage-leg-low | Enabled | Floor-standing support, male top into a deck socket |
| stage-steps | Enabled | Floor-standing support unit |
| stage-handrail | Enabled | Two-foot rail clips onto deck top-edge sockets; yaw |

New palette groups: **PA** (5 definitions) and **Stage** (5 definitions).
New lighting fixtures join the existing Lighting group; the chain motor joins Rigging.

### Stage rules

Decks do not support themselves: a deck is only valid when all four underside sockets
have a separate `stage-leg-low` beneath them. A bare deck reports missing stage legs
instead of silently floating. The four legs are ordinary grounded supports.
Deck top edges expose `stage-edge` sockets; the two-foot clip-on handrail only becomes
grounded when both feet seat on those sockets (and rotate with the edge it serves).

### LED wall rule

A new 2 m × 1 m wall is eight real `led-cabinet-500` units. Each cabinet owns one
screen cell and has `led-edge` sockets; horizontal and vertical sockets sit on separate
virtual planes so a cabinet next to a truss mount does not clash. A wall is suspended by
a single half-coupler clamp at the leftmost top cabinet anchor. The clamp count is not a
new stock item: **the LED dolly's `blueprintKit` is exactly 8 × `led-cabinet-500`**.

The **LED wall kit (8 cabinets)** button in Blueprint Studio loads the authored eight-
cabinet starter on a goalpost and marks the design unsaved. It does not use or count a
second `led-panel` assembly.

## Truck inventory review (3 transport entries)

| Inventory ID | Decision |
|---|---|
| cable-trunk | Matched to existing truck equipment `cable_trunk`; no duplicate added |
| touring-rack | Added as catalog-only truck kit `touring_rack` (101 unlock, not generated into jobs) |
| led-dolly | Added as catalog-only truck kit `led_dolly` (101 unlock); carries 8 × `led-cabinet-500` via `blueprintKit` |

The two new truck entries have bespoke procedural cargo models and 160 px thumbnail assets
in the asset registry. They do not alter the 100 career manifests, the split-load jobs or
the existing steel-deck artwork. `led_dolly` has `topLoadKg: 0` because its eight
cabinets are the load, not a stacking platform.

## Verification run

- `tests/kit-inventory.test.ts`: checklist counts, 17 legacy IDs, enabled set, bench
  exclusion, legacy starter/`led-panel` save validation, 8-cabinet wall in legal order,
  four-socket deck rule and truck stock mapping.
- Real game (Chromium, built preview): loaded a pre-existing 34-part `LED Surround`
  Blueprint containing four legacy `led-panel` pieces (valid); opened PA and Stage
  palettes; loaded the 8-cabinet LED wall kit (16 parts, valid); added a
  `light-moving-wash` through the Studio add action, rotated it through the Turn Right
  button to orientation 1 (still valid); saved as **Combined Kit LED Wall**; reloaded
  the page and reopened it (8 cabinets + moving wash, valid).
- iPhone-size 390 × 844: palette groups wrap into two rows, document scroll width is
  390 px (no horizontal overflow); PA palette and the eight-cabinet LED wall kit both
  render and validate.
- Screenshots are in `.loadout-review/inventory-*.png` in the workspace (not in the
  shipped bundle).
- Still not verified: physical iPhone Safari and generated jobs that actually unload
  individual LED cabinets from the dolly.

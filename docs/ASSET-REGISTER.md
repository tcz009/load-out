# LOAD OUT v2.0 — Asset Register

> **Generated file.** Built from `public/assets/asset-manifest.json` by `scripts/generate-asset-register.ts`. Do not edit by hand: change the manifest, then run `npx tsx scripts/generate-asset-register.ts`.

- **Manifest version:** `3.4.42` · schema v1 · target game version `2.2.0` · updated 2026-12-24T14:35:00Z
- **Assets:** 506 total — 464 production, 1 fallback, 1 placeholder, 40 planned
- **Runtime entry point:** `src/assets/index.ts` (`assetUrl`, `getAsset`, `loadAsset`, `resolveAsset`, `registerAsset`, `overrideAsset`, `reportAssetFailure`)
- **Related docs:** [Artwork replacement guide](./ARTWORK-REPLACEMENT-GUIDE.md) · [Artwork requirements / shopping list](./ARTWORK-REQUIREMENTS.md) · [Art style guide](./ART-STYLE-GUIDE.md) · [Research notes](./RESEARCH-ART-PIPELINE.md)

## How to read this register

Every replaceable artwork asset has a **stable ID** (never rename it), a display name, a documented location, a purpose, its current dimensions and aspect, recommended supply resolution, format, transparency, maximum size, associated screens, replacement instructions, version, status and licence. 3D model entries also carry a full **3D contract** table.

### Status legend

| Status | Meaning |
|---|---|
| `production` | Original shipped artwork, or final replacement art signed off. Safe to use as-is. |
| `fallback` | Usable vector/backup artwork made for v2.0. Shipped and ready to use now, but not final replacement art. |
| `placeholder` | Deliberately labelled placeholder art. The image itself says PLACEHOLDER; do not present it as finished art. |
| `planned` | A slot with a target path and no shipped file yet. `assetUrl()` serves a fallback or a generated placeholder; models report `available: false` so the procedural rig is kept. |

### Priority legend

| Priority | Meaning |
|---|---|
| `P0` | Launch-critical identity and hero art. Do these first. |
| `P1` | High-impact v2.0 polish: primary icons, loading, key vehicle/reward art. |
| `P2` | Worthwhile upgrades: environment plates, UI skins, equipment thumbnails, secondary 3D. |
| `P3` | Nice-to-have polish: favicons, optional 3D optimisation, atmosphere sprites. |

### Paths and cache busting

- **Registry path** (`path` in the manifest) is relative to the public root: `assets/...` or `icons/...` are files under `public/`; `bundled: true` entries live under `src/` and are hashed by Vite (equipment thumbnails and the Gaffer GLB).
- **Cache busting:** `assetUrl(id)` appends `?v=<cacheToken>`. The token defaults to the top-level `manifestVersion` (`3.4.42`). Bump `manifestVersion` whenever any shipped file changes; never reuse a version for different bytes. `data:` and `blob:` URLs are never rewritten.
- **Fallbacks:** resolution order is runtime override → primary file → `fallback` chain → generated labelled placeholder (images) / `available: false` (models). A URL that fails to load is remembered and skipped on the next call.
- **Per-asset `version`:** content revision of that entry (`0.0.0` while planned). Bump it with `manifestVersion` when the bytes change.
- **Offline / PWA:** `public/assets/**` is copied as-is and precached through Workbox `globPatterns`. `vite.config.ts` sets `ignoreURLParametersMatching: [/.*/]`, so the `?v=` query still matches the precached URL. When the first **WebP** artwork ships, add `webp` to `workbox.globPatterns` (PNG, SVG and GLB are covered today). The manifest JSON is not fetched at runtime — it is compiled into the JS bundle from `src/assets/asset-manifest.generated.ts`.

## At a glance

| Category | Assets | Production | Fallback | Placeholder | Planned | Priority mix |
|---|---:|---:|---:|---:|---:|---|
| Brand & logos (`brand`) | 3 | 2 | 1 | 0 | 0 | P0:1 P1:2 P2:0 P3:0 |
| App & UI icons (`icon`) | 7 | 6 | 0 | 0 | 1 | P0:0 P1:2 P2:4 P3:1 |
| Menu & mode cards (`menu`) | 9 | 0 | 0 | 0 | 9 | P0:0 P1:9 P2:0 P3:0 |
| Backgrounds (`background`) | 69 | 66 | 0 | 0 | 3 | P0:1 P1:66 P2:2 P3:0 |
| Controls & buttons (`control`) | 2 | 0 | 0 | 0 | 2 | P0:0 P1:0 P2:2 P3:0 |
| UI panels & frames (`ui`) | 1 | 0 | 0 | 0 | 1 | P0:0 P1:0 P2:0 P3:1 |
| Character art & Gaffer 3D (`character`) | 4 | 2 | 0 | 0 | 2 | P0:2 P1:0 P2:1 P3:1 |
| Equipment thumbnails (`equipment`) | 356 | 356 | 0 | 0 | 0 | P0:0 P1:57 P2:299 P3:0 |
| Vehicles, liveries & 3D models (`vehicle`) | 32 | 30 | 0 | 0 | 2 | P0:0 P1:17 P2:8 P3:7 |
| Badges & rewards (`reward`) | 4 | 0 | 0 | 1 | 3 | P0:0 P1:1 P2:2 P3:1 |
| Loading artwork (`loading`) | 2 | 0 | 0 | 0 | 2 | P0:0 P1:1 P2:1 P3:0 |
| Environment backdrops (`environment`) | 12 | 2 | 0 | 0 | 10 | P0:0 P1:0 P2:12 P3:0 |
| Promo & social artwork (`promo`) | 3 | 0 | 0 | 0 | 3 | P0:2 P1:0 P2:1 P3:0 |
| Particle sprites (`particle`) | 2 | 0 | 0 | 0 | 2 | P0:0 P1:0 P2:1 P3:1 |
| **Total** | **506** | **464** | **1** | **1** | **40** | P0:6 P1:155 P2:333 P3:12 |

## 3D model contracts at a glance

Full 3D contracts (physical dimensions, coordinate system, scale, pivot/origin, animations, bones/nodes, materials, collision, attachments, loading/connection points, budget, runtime) are in each model entry below.

| Asset ID | Display name | Status | Priority | File / target | Format | Budget |
|---|---|---|---|---|---|---|
| `model.equipment.blms-sensor-barrier` | BLMS-style sensor pit barrier | `production` | P2 | `public/assets/blms-kit/models/blms-sensor-barrier.glb` | GLB | 2,150 triangles, 11 draw primitives; 512 KiB maximum. |
| `model.equipment.blms-junction` | BLMS junction box | `production` | P2 | `public/assets/blms-kit/models/blms-junction.glb` | GLB | 1,932 triangles, 7 draw primitives; 512 KiB maximum. |
| `model.equipment.blms-controller` | BLMS monitoring controller | `production` | P2 | `public/assets/blms-kit/models/blms-controller.glb` | GLB | 7,046 triangles, 7 draw primitives; 512 KiB maximum. |
| `model.equipment.blms-flightcase` | BLMS transport flightcase | `production` | P2 | `public/assets/blms-kit/models/blms-flightcase.glb` | GLB | 3,720 triangles, 6 draw primitives; 512 KiB maximum. |
| `model.equipment.touring-sleeper-coach` | Artist sleeper tour coach | `production` | P2 | `public/assets/touring-transport/models/touring-sleeper-coach.glb` | GLB | 20,000 triangles, 14 material primitives; 1.2 MiB maximum. |
| `model.equipment.touring-sleeper-double-deck` | Double-deck sleeper tour coach | `production` | P2 | `public/assets/touring-transport/models/touring-sleeper-double-deck.glb` | GLB | 24,000 triangles, 14 material primitives; 1.2 MiB maximum. |
| `model.equipment.touring-loading-bay` | Marked equipment loading bay | `production` | P2 | `public/assets/touring-transport/models/touring-loading-bay.glb` | GLB | 4,000 triangles, 3 material primitives; 1.2 MiB maximum. |
| `model.equipment.entry-lineup-gate` | Festival line-up gate | `production` | P2 | `public/assets/festival-entrance-kit/models/entry-lineup-gate.glb` | GLB | 3,500 triangles, 4 draw primitives; 1 MiB maximum. |
| `model.equipment.entry-turnstile` | Festival turnstile gate | `production` | P2 | `public/assets/festival-entrance-kit/models/entry-turnstile.glb` | GLB | 4,014 triangles, 6 draw primitives; 1 MiB maximum. |
| `model.equipment.fair-ferris-wheel` | Fairground big wheel | `production` | P2 | `public/assets/festival-entrance-kit/models/fair-ferris-wheel.glb` | GLB | 19,288 triangles, 29 draw primitives; 1 MiB maximum. |
| `model.equipment.fair-dodgems` | Fairground dodgems | `production` | P2 | `public/assets/festival-entrance-kit/models/fair-dodgems.glb` | GLB | 19,206 triangles, 18 draw primitives; 1 MiB maximum. |
| `model.equipment.security-crew` | Festival security crew pair | `production` | P2 | `public/assets/security-kit/models/security-crew.glb` | GLB | 11,280 triangles, 14 draw primitives; 512 KiB maximum. |
| `model.equipment.security-checkin-desk` | Security check-in desk | `production` | P2 | `public/assets/security-kit/models/security-checkin-desk.glb` | GLB | 2,972 triangles, 13 draw primitives; 512 KiB maximum. |
| `model.equipment.security-radio-case` | Security pass and radio case | `production` | P2 | `public/assets/security-kit/models/security-radio-case.glb` | GLB | 4,144 triangles, 11 draw primitives; 512 KiB maximum. |
| `model.equipment.mojo-high-fence` | Clear high fence | `production` | P2 | `public/assets/mojo-special/models/mojo-high-fence.glb` | GLB | 512 KiB maximum. |
| `model.equipment.mojo-sight-screen` | Barrier sight screen section | `production` | P2 | `public/assets/mojo-special/models/mojo-sight-screen.glb` | GLB | 512 KiB maximum. |
| `model.equipment.mojo-security-walkway` | Continuous security walkway | `production` | P2 | `public/assets/mojo-special/models/mojo-security-walkway.glb` | GLB | 512 KiB maximum. |
| `model.equipment.mojo-serving-front` | Modular serving bar front | `production` | P2 | `public/assets/mojo-special/models/mojo-serving-front.glb` | GLB | 512 KiB maximum. |
| `model.equipment.mojo-serving-corner` | Hinged serving corner | `production` | P2 | `public/assets/mojo-special/models/mojo-serving-corner.glb` | GLB | 512 KiB maximum. |
| `model.equipment.cleaning-litter-bin` | Event litter bin | `production` | P2 | `public/assets/cleaning-kit/models/cleaning-litter-bin.glb` | GLB | 1,892 triangles; 512 KiB maximum. |
| `model.equipment.cleaning-wheelie-bin` | Wheelie bin | `production` | P2 | `public/assets/cleaning-kit/models/cleaning-wheelie-bin.glb` | GLB | 1,276 triangles; 512 KiB maximum. |
| `model.equipment.cleaning-skip` | Open steel waste skip | `production` | P2 | `public/assets/cleaning-kit/models/cleaning-skip.glb` | GLB | 1,452 triangles; 512 KiB maximum. |
| `model.equipment.cleaning-cart` | Cleaning trolley and litter-picker kit | `production` | P2 | `public/assets/cleaning-kit/models/cleaning-cart.glb` | GLB | 1,300 triangles; 512 KiB maximum. |
| `model.equipment.medical-tent` | Medical welfare tent | `production` | P2 | `public/assets/medical-kit/models/medical-tent.glb` | GLB | 2,958 triangles, 11 draw primitives; 512 KiB maximum. |
| `model.equipment.medical-crew` | Medical crew pair | `production` | P2 | `public/assets/medical-kit/models/medical-crew.glb` | GLB | 6,544 triangles, 11 draw primitives; 512 KiB maximum. |
| `model.equipment.medical-ambulance` | Medical support ambulance | `production` | P2 | `public/assets/medical-kit/models/medical-ambulance.glb` | GLB | 6,168 triangles, 16 draw primitives; 512 KiB maximum. |
| `model.venue.lambden-exterior` | Lambden Palace, from the street | `production` | P2 | `public/assets/models/venues/lambden-exterior.glb` | GLB | Under 26,000 triangles, 15 draw primitives; 1.53 MB maximum. |
| `model.equipment.prolight-mirror-ball` | Mirror ball & scenic goalpost | `production` | P2 | `public/assets/prolight-kit/models/prolight-mirror-ball.glb` | GLB | Under 512 KiB; compact original materials. |
| `model.equipment.prolight-pinspot` | Focused pinspot | `production` | P2 | `public/assets/prolight-kit/models/prolight-pinspot.glb` | GLB | Under 512 KiB; compact original materials. |
| `model.equipment.prolight-led-starcloth` | LED starcloth & support frame | `production` | P2 | `public/assets/prolight-kit/models/prolight-led-starcloth.glb` | GLB | Under 512 KiB; compact original materials. |
| `model.equipment.prolight-uv-bar` | UV effect bar | `production` | P2 | `public/assets/prolight-kit/models/prolight-uv-bar.glb` | GLB | Under 512 KiB; compact original materials. |
| `model.equipment.prolight-gobo-projector` | Gobo image projector | `production` | P2 | `public/assets/prolight-kit/models/prolight-gobo-projector.glb` | GLB | Under 512 KiB; compact original materials. |
| `model.equipment.prolight-battery-uplight` | Battery uplight | `production` | P2 | `public/assets/prolight-kit/models/prolight-battery-uplight.glb` | GLB | Under 512 KiB; compact original materials. |
| `model.equipment.prolight-led-tape` | LED tape & scenic channel panel | `production` | P2 | `public/assets/prolight-kit/models/prolight-led-tape.glb` | GLB | Under 512 KiB; compact original materials. |
| `model.equipment.prolight-confetti-unit` | Confetti visual-effects unit | `production` | P2 | `public/assets/prolight-kit/models/prolight-confetti-unit.glb` | GLB | Under 512 KiB; compact original materials. |
| `model.equipment.prolight-co2-plume` | CO₂-style visual plume unit | `production` | P2 | `public/assets/prolight-kit/models/prolight-co2-plume.glb` | GLB | Under 512 KiB; compact original materials. |
| `model.equipment.pit-straight-1m` | 1m aluminium pit barrier | `production` | P2 | `public/assets/blueprint-kit/models/pit-straight-1m.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-angle-45` | 45° aluminium pit barrier | `production` | P2 | `public/assets/blueprint-kit/models/pit-angle-45.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-angle-22p5` | 22.5° aluminium pit barrier | `production` | P2 | `public/assets/blueprint-kit/models/pit-angle-22p5.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-angle-11p25` | 11.25° aluminium pit barrier | `production` | P2 | `public/assets/blueprint-kit/models/pit-angle-11p25.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-angle-5p63` | 5.63° aluminium pit barrier | `production` | P2 | `public/assets/blueprint-kit/models/pit-angle-5p63.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-reverse-angle` | Reverse angle aluminium pit barrier | `production` | P2 | `public/assets/blueprint-kit/models/pit-reverse-angle.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-flexible` | Flexi aluminium pit barrier | `production` | P2 | `public/assets/blueprint-kit/models/pit-flexible.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-gate-1m` | Single front-of-stage gate | `production` | P2 | `public/assets/blueprint-kit/models/pit-gate-1m.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-cable-gate` | Cable-entry pit gate | `production` | P2 | `public/assets/blueprint-kit/models/pit-cable-gate.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-snake-gate` | Snake gate pit section | `production` | P2 | `public/assets/blueprint-kit/models/pit-snake-gate.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-gate-2m` | 2m front-of-stage gate | `production` | P2 | `public/assets/blueprint-kit/models/pit-gate-2m.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-end-left` | Stage-left pit end piece | `production` | P2 | `public/assets/blueprint-kit/models/pit-end-left.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-end-right` | Stage-right pit end piece | `production` | P2 | `public/assets/blueprint-kit/models/pit-end-right.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-folded` | Folded aluminium pit barrier | `production` | P2 | `public/assets/blueprint-kit/models/pit-folded.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-dolly-empty` | Empty pit transport dolly | `production` | P2 | `public/assets/blueprint-kit/models/pit-dolly-empty.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-dolly-loaded` | Loaded dolly · nine folded pit barriers | `production` | P2 | `public/assets/blueprint-kit/models/pit-dolly-loaded.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.queue-belt-chrome-black` | Chrome queue belt run · black | `production` | P2 | `public/assets/blueprint-kit/models/queue-belt-chrome-black.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.queue-belt-chrome-red` | Chrome queue belt run · red | `production` | P2 | `public/assets/blueprint-kit/models/queue-belt-chrome-red.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.steelshield-panel-high` | SteelShield-style high panel | `production` | P2 | `public/assets/blueprint-kit/models/steelshield-panel-high.glb` | GLB | Under 256 KiB; no external textures. |
| `model.equipment.steelshield-panel-low` | SteelShield-style low panel | `production` | P2 | `public/assets/blueprint-kit/models/steelshield-panel-low.glb` | GLB | Under 256 KiB; no external textures. |
| `model.equipment.steelshield-pedestrian-gate` | SteelShield-style pedestrian gate | `production` | P2 | `public/assets/blueprint-kit/models/steelshield-pedestrian-gate.glb` | GLB | Under 256 KiB; no external textures. |
| `model.equipment.steelshield-vehicle-gate` | SteelShield-style vehicle gate | `production` | P2 | `public/assets/blueprint-kit/models/steelshield-vehicle-gate.glb` | GLB | Under 256 KiB; no external textures. |
| `model.equipment.mojo-transport-stillage` | Stage barrier transport stillage | `production` | P2 | `public/assets/blueprint-kit/models/mojo-transport-stillage.glb` | GLB | Under 256 KiB; no external textures. |
| `model.equipment.steelshield-transport-stillage` | SteelShield transport stillage | `production` | P2 | `public/assets/blueprint-kit/models/steelshield-transport-stillage.glb` | GLB | Under 256 KiB; no external textures. |
| `model.equipment.stage-hardware-tin` | Green hardware ammo tin | `production` | P2 | `public/assets/blueprint-kit/models/stage-hardware-tin.glb` | GLB | Under 256 KiB; no external textures. |
| `model.gaffer` | Gaffer character model (GLB) | `production` | P3 | `src/render/gaffer-rig.glb` | GLB | 76,996 triangles, 16 meshes, 2,090,472 bytes. Within 80k triangle and 2.5 MB targets. |
| `model.equipment.cable-ramp-pallet` | Pallet · 8 cable ramps | `production` | P2 | `public/assets/festival-kit/models/cable-ramp-pallet.glb` | GLB | 254,344 bytes; 512 KiB maximum. |
| `model.equipment.pallet-steel` | Steel Slatted Pallet | `production` | P2 | `public/assets/festival-kit/models/pallet-steel.glb` | GLB | 254,344 bytes; 512 KiB maximum. |
| `model.equipment.pallet-euro` | Euro Timber Pallet | `production` | P2 | `public/assets/festival-kit/models/pallet-euro.glb` | GLB | 254,344 bytes; 512 KiB maximum. |
| `model.equipment.pallet` | UK Timber Pallet | `production` | P2 | `public/assets/festival-kit/models/pallet.glb` | GLB | 254,344 bytes; 512 KiB maximum. |
| `model.vehicle.transit` | Transit Panel Van 3D model (GLB) | `production` | P1 | `public/assets/models/vehicles/transit.glb` | GLB | 5,636 triangles, 442,588 bytes, ≤ 8 materials, no atlas textures. |
| `model.vehicle.luton` | 3.5 Tonne Luton Van 3D model (GLB) | `production` | P1 | `public/assets/models/vehicles/luton.glb` | GLB | 5,452 triangles, 437,404 bytes, ≤ 8 materials, no atlas textures. |
| `model.vehicle.rigid7_5` | 7.5 Tonne Rigid Truck 3D model (GLB) | `production` | P2 | `public/assets/models/vehicles/rigid7_5.glb` | GLB | 6,564 triangles, 548,464 bytes, ≤ 8 materials, no atlas textures. |
| `model.vehicle.rigid18` | 18 Tonne Rigid Truck 3D model (GLB) | `production` | P2 | `public/assets/models/vehicles/rigid18.glb` | GLB | 6,316 triangles, 504,820 bytes, ≤ 8 materials, no atlas textures. |
| `model.vehicle.artic44` | 44 Tonne Articulated Lorry 3D model (GLB) | `production` | P1 | `public/assets/models/vehicles/artic44.glb` | GLB | 11,596 triangles, 873,948 bytes, ≤ 8 materials, no atlas textures. |
| `model.forklift.counterbalance` | Standard Counterbalance 3D model (GLB) | `production` | P2 | `public/assets/models/forklifts/counterbalance.glb` | GLB | 4,776 triangles, 366,420 bytes, ≤ 8 materials, no atlas textures — within the replacement budget. |
| `model.forklift.compact-electric` | Compact Electric Warehouse 3D model (GLB) | `production` | P2 | `public/assets/models/forklifts/compact-electric.glb` | GLB | 4,636 triangles, 354,292 bytes, ≤ 8 materials, no atlas textures — within the replacement budget. |
| `model.forklift.heavy-duty` | Heavy-Duty Counterbalance 3D model (GLB) | `production` | P2 | `public/assets/models/forklifts/heavy-duty.glb` | GLB | 4,908 triangles, 376,392 bytes, ≤ 8 materials, no atlas textures — within the replacement budget. |
| `model.forklift.rough-terrain` | Rough-Terrain Forklift 3D model (GLB) | `production` | P2 | `public/assets/models/forklifts/rough-terrain.glb` | GLB | 5,872 triangles, 451,776 bytes, ≤ 8 materials, no atlas textures — within the replacement budget. |
| `model.forklift.telehandler` | Telehandler 3D model (GLB) | `production` | P2 | `public/assets/models/forklifts/telehandler.glb` | GLB | 5,192 triangles, 403,272 bytes, ≤ 8 materials, no atlas textures — within the replacement budget. |
| `model.flatbed.dropside35` | 3.5T Dropside 3D model (GLB) | `production` | P3 | `public/assets/models/flatbeds/dropside35.glb` | GLB | 5,228 triangles, 410,120 bytes, ≤ 8 materials, no atlas textures. |
| `model.flatbed.flatbed75` | 7.5T Flatbed 3D model (GLB) | `production` | P3 | `public/assets/models/flatbeds/flatbed75.glb` | GLB | 5,688 triangles, 439,872 bytes, ≤ 8 materials, no atlas textures. |
| `model.flatbed.rigid18` | 18T Rigid Flatbed 3D model (GLB) | `production` | P3 | `public/assets/models/flatbeds/rigid18.glb` | GLB | 5,856 triangles, 452,952 bytes, ≤ 8 materials, no atlas textures. |
| `model.flatbed.rigid26` | 26T Rigid Flatbed 3D model (GLB) | `production` | P3 | `public/assets/models/flatbeds/rigid26.glb` | GLB | 7,220 triangles, 548,500 bytes, ≤ 8 materials, no atlas textures. |
| `model.flatbed.artic44` | 44T Articulated Flatbed 3D model (GLB) | `production` | P3 | `public/assets/models/flatbeds/artic44.glb` | GLB | 11,540 triangles, 856,828 bytes, ≤ 8 materials, no atlas textures. |
| `model.flatbed.stepframe` | Step-Frame Trailer 3D model (GLB) | `production` | P3 | `public/assets/models/flatbeds/stepframe.glb` | GLB | 11,696 triangles, 869,948 bytes, ≤ 8 materials, no atlas textures. |
| `model.forklift.diesel-35` | 3.5T Diesel Counterbalance 3D model (GLB) | `production` | P1 | `public/assets/models/forklifts/diesel-35.glb` | GLB | 4,940 triangles, 377,716 bytes, ≤ 8 materials, no atlas textures — within the replacement budget. |
| `model.forklift.heavy-5t` | 5T Heavy Counterbalance 3D model (GLB) | `production` | P1 | `public/assets/models/forklifts/heavy-5t.glb` | GLB | 5,124 triangles, 389,268 bytes, ≤ 8 materials, no atlas textures — within the replacement budget. |
| `model.telehandler.compact` | Compact Telehandler 3D model (GLB) | `production` | P1 | `public/assets/models/telehandlers/compact.glb` | GLB | 5,148 triangles, 399,692 bytes, ≤ 8 materials, no atlas textures — within the replacement budget. |
| `model.telehandler.14m` | 14 m Telehandler 3D model (GLB) | `production` | P1 | `public/assets/models/telehandlers/tele-14m.glb` | GLB | 5,444 triangles, 429,496 bytes, ≤ 8 materials, no atlas textures — within the replacement budget. |
| `model.vehicle.curtainsider44` | 44T Curtainsider 3D model (GLB) | `production` | P1 | `public/assets/models/vehicles/curtainsider44.glb` | GLB | 13,932 triangles, 1,143,300 bytes, ≤ 8 materials, no atlas textures. |
| `model.vehicle.crane26` | 26T Flatbed + Loader Crane 3D model (GLB) | `production` | P1 | `public/assets/models/vehicles/crane26.glb` | GLB | 7,928 triangles, 614,484 bytes, ≤ 8 materials, no atlas textures. |
| `model.vehicle.box26` | 26T Box Van 3D model (GLB) | `production` | P1 | `public/assets/models/vehicles/box26.glb` | GLB | 7,608 triangles, 594,704 bytes, ≤ 8 materials, no atlas textures. |
| `model.equipment.pit-mega-exit` | Mega Exit emergency vehicle double gate | `production` | P2 | `public/assets/blueprint-kit/models/pit-mega-exit.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-g3-black-1m` | G3-style black 1m pit section | `production` | P2 | `public/assets/blueprint-kit/models/pit-g3-black-1m.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-straight-half-silver` | Silver half-metre pit section | `production` | P2 | `public/assets/blueprint-kit/models/pit-straight-half-silver.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-g3-black-half` | G3-style black half-metre pit section | `production` | P2 | `public/assets/blueprint-kit/models/pit-g3-black-half.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-reverse-22p5` | Reverse 22.5° aluminium pit barrier | `production` | P2 | `public/assets/blueprint-kit/models/pit-reverse-22p5.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-snake-runner` | Narrow Snake Runner | `production` | P2 | `public/assets/blueprint-kit/models/pit-snake-runner.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-wedge-5p5` | Narrow 5.5° wedge | `production` | P2 | `public/assets/blueprint-kit/models/pit-wedge-5p5.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-vario-30` | Vario corner · +30° game preset | `production` | P2 | `public/assets/blueprint-kit/models/pit-vario-30.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-vario-reverse-30` | Vario corner · −30° game preset | `production` | P2 | `public/assets/blueprint-kit/models/pit-vario-reverse-30.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-flex-60` | Flex corner · +60° game preset | `production` | P2 | `public/assets/blueprint-kit/models/pit-flex-60.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.equipment.pit-flex-reverse-60` | Flex corner · −60° game preset | `production` | P2 | `public/assets/blueprint-kit/models/pit-flex-reverse-60.glb` | GLB | Under 512 KiB; compact embedded textures and material batches. |
| `model.vehicle.plant-lowloader-kit` | Plant transporter kit for SF44 | `production` | P1 | `public/assets/site-service-kit/models/plant-lowloader-kit.glb` | GLB | 20950 triangles, 37 draw calls, 747044 bytes. |
| `model.equipment.plant-tie-strap` | Plant tie-down strap | `production` | P1 | `public/assets/site-service-kit/models/plant-tie-strap.glb` | GLB | 1376 triangles, 7 draw calls, 64036 bytes. |
| `model.vehicle.f25-gas-kit` | F25 forklift, gas powered | `production` | P1 | `public/assets/site-service-kit/models/f25-gas-kit.glb` | GLB | 3840 triangles, 11 draw calls, 158780 bytes. |
| `model.vehicle.truck-forklift` | Truck-mounted forklift | `production` | P1 | `public/assets/site-service-kit/models/truck-forklift.glb` | GLB | 10344 triangles, 29 draw calls, 404440 bytes. |
| `model.equipment.forklift-gas-cylinder` | Forklift gas cylinder | `production` | P1 | `public/assets/site-service-kit/models/forklift-gas-cylinder.glb` | GLB | 2044 triangles, 4 draw calls, 78192 bytes. |
| `model.equipment.gas-cylinder-cage` | Gas cylinder cage | `production` | P1 | `public/assets/site-service-kit/models/gas-cylinder-cage.glb` | GLB | 2770 triangles, 8 draw calls, 184084 bytes. |
| `model.equipment.stage-rolling-riser` | Rolling riser, 8 × 4 ft | `production` | P1 | `public/assets/festival-kit/models/stage-rolling-riser.glb` | GLB | 7178 triangles, 17 draw calls, 131348 bytes. |
| `model.equipment.stage-riser-steps` | Riser access steps with handrails | `production` | P1 | `public/assets/festival-kit/models/stage-riser-steps.glb` | GLB | 2376 triangles, 3 draw calls, 75564 bytes. |
| `model.equipment.stage-deck-trolley-empty` | Deck trolley, empty | `production` | P1 | `public/assets/festival-kit/models/stage-deck-trolley-empty.glb` | GLB | 8994 triangles, 19 draw calls, 175936 bytes. |
| `model.equipment.stage-deck-trolley-loaded` | Deck trolley with seven decks | `production` | P1 | `public/assets/festival-kit/models/stage-deck-trolley-loaded.glb` | GLB | 18640 triangles, 26 draw calls, 176644 bytes. |
| `model.equipment.stage-fan` | Stage fan on its case | `production` | P1 | `public/assets/festival-kit/models/stage-fan.glb` | GLB | 7232 triangles, 4 draw calls, 245544 bytes. |
| `model.equipment.stage-impact-driver` | Cordless impact driver | `production` | P1 | `public/assets/festival-kit/models/stage-impact-driver.glb` | GLB | 2389 triangles, 3 draw calls, 92556 bytes. |
| `model.equipment.stage-marking-tape` | Floor marking tape and marks | `production` | P1 | `public/assets/festival-kit/models/stage-marking-tape.glb` | GLB | 884 triangles, 4 draw calls, 37864 bytes. |
| `model.equipment.stage-warning-tape` | Warning tape and posts | `production` | P1 | `public/assets/festival-kit/models/stage-warning-tape.glb` | GLB | 1812 triangles, 3 draw calls, 50720 bytes. |
| `model.equipment.stage-ballast-block` | Tall concrete ballast block | `production` | P1 | `public/assets/festival-kit/models/stage-ballast-block.glb` | GLB | 628 triangles, 1 draw calls, 32096 bytes. |
| `model.equipment.crowd-barrier-mesh` | Mesh-filled crowd barrier | `production` | P1 | `public/assets/festival-kit/models/crowd-barrier-mesh.glb` | GLB | 2856 triangles, 3 draw calls, 102732 bytes. |
| `model.equipment.stage-running-order-board` | Running order board | `production` | P1 | `public/assets/festival-kit/models/stage-running-order-board.glb` | GLB | 780 triangles, 3 draw calls, 31036 bytes. |
| `model.equipment.show-drone` | Show drone (crowd version) | `production` | P1 | `public/assets/festival-kit/models/show-drone.glb` | GLB | 712 triangles, 6 draw calls, 35288 bytes. |
| `model.equipment.show-drone-close` | Show drone (close-up version) | `production` | P1 | `public/assets/festival-kit/models/show-drone-close.glb` | GLB | 5430 triangles, 6 draw calls, 188052 bytes. |
| `model.equipment.led-mesh-panel-500` | LED mesh panel, 500 mm | `production` | P1 | `public/assets/festival-kit/models/led-mesh-panel-500.glb` | GLB | 1224 triangles, 2 draw calls, 45032 bytes. |
| `model.equipment.led-mesh-panel-1000` | LED mesh panel, 1000 mm | `production` | P1 | `public/assets/festival-kit/models/led-mesh-panel-1000.glb` | GLB | 1720 triangles, 2 draw calls, 67860 bytes. |
| `model.equipment.stage-riser-skirt-hung` | Riser skirt, hung | `production` | P1 | `public/assets/festival-kit/models/stage-riser-skirt-hung.glb` | GLB | 2200 triangles, 1 draw calls, 57724 bytes. |
| `model.equipment.stage-riser-skirt-rolled` | Riser skirt, rolled and tied | `production` | P1 | `public/assets/festival-kit/models/stage-riser-skirt-rolled.glb` | GLB | 2036 triangles, 1 draw calls, 71936 bytes. |
| `model.equipment.stage-lighting-cart` | Lighting cart | `production` | P1 | `public/assets/festival-kit/models/stage-lighting-cart.glb` | GLB | 14500 triangles, 27 draw calls, 254832 bytes. |
| `model.equipment.wheel-pod-light` | Pod light | `production` | P1 | `public/assets/festival-kit/models/wheel-pod-light.glb` | GLB | 13364 triangles, 22 draw calls, 498888 bytes; a light in use draws one frame and one state of the straps, at most 12196 triangles. |
| `model.equipment.wheel-pod-light-far` | Pod light (plainer, for far off) | `production` | P1 | `public/assets/festival-kit/models/wheel-pod-light-far.glb` | GLB | 4952 triangles, 6 draw calls, 268224 bytes; one of the two frames is drawn. |
| `model.equipment.heras-green-cloth` | Green cloth for a Heras panel | `production` | P1 | `public/assets/festival-kit/models/heras-green-cloth.glb` | GLB | 2948 triangles, 2 draw calls, 117220 bytes. |
| `model.equipment.crew-phone` | Crew phone | `production` | P1 | `public/assets/festival-kit/models/crew-phone.glb` | GLB | 476 triangles, 2 draw calls, 33240 bytes. |
| `model.equipment.event-mat` | Event mat | `production` | P1 | `public/assets/festival-kit/models/event-mat.glb` | GLB | 596 triangles, 6 draw calls, 38636 bytes. |
| `model.equipment.event-mat-pallet` | Pallet of event mats | `production` | P1 | `public/assets/festival-kit/models/event-mat-pallet.glb` | GLB | 1584 triangles, 4 draw calls, 89876 bytes. |
| `model.equipment.event-mat-field` | Event matting, laid | `production` | P1 | `public/assets/festival-kit/models/event-mat-field.glb` | GLB | 40 triangles, 1 draw calls, 37836 bytes. |
| `model.equipment.strapping-tool` | Hand strapping tool | `production` | P1 | `public/assets/festival-kit/models/strapping-tool.glb` | GLB | 1720 triangles, 3 draw calls, 56416 bytes. |
| `model.equipment.strapping-trolley` | Strapping reel trolley | `production` | P1 | `public/assets/festival-kit/models/strapping-trolley.glb` | GLB | 5938 triangles, 5 draw calls, 208408 bytes. |
| `model.equipment.pallet-strap-loop` | Pallet strap, one loop | `production` | P1 | `public/assets/festival-kit/models/pallet-strap-loop.glb` | GLB | 528 triangles, 2 draw calls, 27820 bytes. |
| `model.equipment.strap-offcut` | Strap offcut | `production` | P1 | `public/assets/festival-kit/models/strap-offcut.glb` | GLB | 116 triangles, 1 draw calls, 7716 bytes. |
| `model.equipment.fork-extensions` | Fork extensions, pair | `production` | P1 | `public/assets/festival-kit/models/fork-extensions.glb` | GLB | 1512 triangles, 4 draw calls, 73308 bytes. |
| `model.equipment.fork-extensions-stored` | Fork extensions, stored | `production` | P1 | `public/assets/festival-kit/models/fork-extensions-stored.glb` | GLB | 1624 triangles, 5 draw calls, 77076 bytes. |
| `model.vehicle.festival-vip-saloon` | VIP saloon | `production` | P1 | `public/assets/festival-kit/models/festival-vip-saloon.glb` | GLB | 14269 triangles, 6 draw calls, 330968 bytes. |
| `model.vehicle.festival-vip-limo` | Stretch limousine | `production` | P1 | `public/assets/festival-kit/models/festival-vip-limo.glb` | GLB | 15325 triangles, 6 draw calls, 363892 bytes. |
| `model.vehicle.festival-vip-minibus` | Blacked-out minibus | `production` | P1 | `public/assets/festival-kit/models/festival-vip-minibus.glb` | GLB | 16746 triangles, 6 draw calls, 396076 bytes. |
| `model.equipment.work-gloves` | Work gloves and sleeve | `production` | P1 | `public/assets/festival-kit/models/work-gloves.glb` | GLB | 2346 triangles for a grip, 484 for the sleeve, 144108 bytes for the file. |
| `model.equipment.seating-stacking-chair` | Padded stacking chair | `production` | P1 | `public/assets/festival-kit/models/seating-stacking-chair.glb` | GLB | 1416 triangles, 1 draw call, 58388 bytes. |
| `model.equipment.seating-chair-stack-mover` | Chair stack mover | `production` | P1 | `public/assets/festival-kit/models/seating-chair-stack-mover.glb` | GLB | 2420 triangles, 3 draw calls, 111608 bytes. |
| `model.equipment.festival-litter` | Festival litter set | `production` | P1 | `public/assets/festival-kit/models/festival-litter.glb` | GLB | 1455 triangles, 8 draw calls, 68048 bytes. |
| `model.crew.terry` | Terry, site crew | `production` | P1 | `public/assets/models/crew/terry-3a644291.glb` | GLB | 22616 triangles, 2 draw calls, 1201516 bytes. |
| `model.crew.lee` | Lee, event security | `production` | P1 | `public/assets/models/crew/lee-42a4fe49.glb` | GLB | 27637 triangles, 3 draw calls, 1203464 bytes. |
| `model.crew.dog` | Security dog | `production` | P1 | `public/assets/models/crew/dog-868cea30.glb` | GLB | 13128 triangles, 1 draw call, 1064980 bytes. |
| `model.crew.pigeon` | Pigeon | `production` | P1 | `public/assets/models/crew/pigeon-ea2d3e41.glb` | GLB | 10084 triangles, 13 draw calls however many birds, 337568 bytes. |
| `model.crew.rat` | Site rat | `production` | P1 | `public/assets/models/crew/rat-cb442309.glb` | GLB | 5986 triangles near, 1853 far, 80 for the chip, 392476 bytes. |
| `model.crew.sam` | Sam, health and safety | `production` | P1 | `public/assets/models/crew/sam-e1cefd16.glb` | GLB | 24174 triangles, 3 draw calls, 1289504 bytes. |
| `model.crew.dj` | The DJ | `production` | P1 | `public/assets/models/crew/dj-c2571238.glb` | GLB | 24098 triangles near, 3 draw calls near, 1387408 bytes. |
| `model.crew.rosa` | Rosa from the food van | `production` | P1 | `public/assets/models/crew/rosa-7100549f.glb` | GLB | 23620 triangles near, 3 draw calls near, 1323124 bytes. |
| `model.crew.maya` | Maya, stage manager | `production` | P1 | `public/assets/models/crew/maya-8fdac99c.glb` | GLB | 33692 triangles near, 3 draw calls near, 1495628 bytes. |
| `model.crew.colin` | Colin, truck driver | `production` | P1 | `public/assets/models/crew/colin-87b1de39.glb` | GLB | 22378 triangles, 2 draw calls, 1297320 bytes. |
| `model.crew.sound` | The sound man | `production` | P1 | `public/assets/models/crew/sound-adae4c92.glb` | GLB | 24742 triangles, 3 draw calls, 1185796 bytes. |
| `model.crew.medic` | The medic | `production` | P1 | `public/assets/models/crew/medic-a4786704.glb` | GLB | 24766 triangles, 3 draw calls, 1162464 bytes. |
| `model.crew.jake` | Jake, the young lad | `production` | P1 | `public/assets/models/crew/jake-6c1949ac.glb` | GLB | 24460 triangles near, 3 draw calls near, 1307256 bytes. |
| `model.crew.rigger` | The rigger | `production` | P1 | `public/assets/models/crew/rigger-f3a4c8f9.glb` | GLB | 34944 triangles near, 3 draw calls near, 1689996 bytes. |
| `model.vehicle.dustbin-lorry` | Dustbin lorry | `production` | P1 | `public/assets/cleaning-kit/models/dustbin-lorry.glb` | GLB | 23064 triangles, 23 draw calls, 701544 bytes. |
| `model.equipment.big-wheeled-bin` | Big four-wheeled bin | `production` | P1 | `public/assets/cleaning-kit/models/big-wheeled-bin.glb` | GLB | 9172 triangles, 13 draw calls, 310852 bytes. |
| `model.equipment.refuse-bags` | Black refuse bags | `production` | P1 | `public/assets/cleaning-kit/models/refuse-bags.glb` | GLB | 5018 triangles, 7 draw calls, 177144 bytes. |
| `model.equipment.rig-pickle-control` | Pickle motor control | `production` | P1 | `public/assets/blueprint-kit/models/rig-pickle-control.glb` | GLB | 6200 triangles, 4 parts, 142764 bytes. |
| `model.equipment.rig-rope-pulley` | Rope and pulley | `production` | P2 | `public/assets/blueprint-kit/models/rig-rope-pulley.glb` | GLB | 5152 triangles, 3 parts, 119956 bytes. |
| `model.equipment.rig-kit-bag` | Rope and kit bag | `production` | P2 | `public/assets/blueprint-kit/models/rig-kit-bag.glb` | GLB | 6944 triangles, 2 parts, 178072 bytes. |
| `model.equipment.rig-tag-line` | Tag line | `production` | P2 | `public/assets/blueprint-kit/models/rig-tag-line.glb` | GLB | 5436 triangles, 3 parts, 123284 bytes. |
| `model.equipment.rig-beam-padding` | Beam-edge padding | `production` | P1 | `public/assets/blueprint-kit/models/rig-beam-padding.glb` | GLB | 4588 triangles, 2 parts, 109760 bytes. |
| `model.equipment.cable-flight-case` | Cable flight case | `production` | P1 | `public/assets/blueprint-kit/models/cable-flight-case.glb` | GLB | 17544 triangles, 11 parts, 426516 bytes. |

## 1. Brand & logos (`brand`)

| Asset ID | Display name | Status | Priority | Version | Format | Location / target |
|---|---|---|---|---|---|---|
| `brand.logo.wordmark` | LOAD OUT wordmark lockup | `production` | P0 | 2.0.0 | WEBP | `public/assets/brand/load-out-wordmark.webp` |
| `brand.logo.mark` | LOAD OUT square mark | `fallback` | P1 | 1.0.0 | SVG | `public/assets/brand/load-out-mark.svg` |
| `brand.studio.cockney-lockup` | Cockney Entertainment gold bowler mark | `production` | P1 | 1.0.0 | PNG | `public/assets/brand/cockney-entertainment-gold.png` |

### `brand.logo.wordmark` — LOAD OUT wordmark lockup

- **Status:** `production` · **Priority:** P0 · **Version:** 2.0.0
- **Location / filename:** `public/assets/brand/load-out-wordmark.webp` (registry path `assets/brand/load-out-wordmark.webp`; served from the public root, 44.3 KB)
- **Purpose:** Primary LOAD OUT lockup: boot screen, home hero, results and social cards.
- **Screens:** `boot`, `home`, `results`, `share`, `promo`
- **Dimensions / aspect:** 960 × 300 px · 16:5
- **Recommended resolution:** 1920 × 600 px
- **Format / transparency / max size:** WEBP · transparency required · 150.0 KB max (shipped 44.3 KB)
- **Replacement instructions:** Deliver a transparent 1920×600 SVG, PNG or WebP. Save over public/assets/brand/load-out-wordmark.svg (or .png/.webp), update path/format/status/version, bump manifestVersion, regenerate docs and run tests (guide §5).
- **License:** Original LOAD OUT artwork © Cockney Entertainment.
- **Source:** Approved illustrated LOAD OUT wordmark.
- **Creative direction:** Refine the cream / sunshine-yellow / navy wordmark into premium dimensional lettering: chunky rounded forms, glossy highlight, one small crate or truck motif, unmistakable LOAD OUT reading and Cockney cheer. Transparent background, no baked scene.
- **Notes:** Optimised transparent WebP.
- **Tags:** `logo`, `brand`, `wordmark`, `webp`

### `brand.logo.mark` — LOAD OUT square mark

- **Status:** `fallback` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/brand/load-out-mark.svg` (registry path `assets/brand/load-out-mark.svg`; served from the public root, 3.1 KB)
- **Purpose:** Compact square LOAD OUT mark for boot/loading, install prompts and anywhere the full wordmark will not fit.
- **Screens:** `boot`, `loading`, `install`, `share`, `showroom`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 1024 × 1024 px
- **Format / transparency / max size:** SVG · transparency optional · 120.0 KB max (shipped 3.1 KB)
- **Replacement instructions:** Deliver a 1024×1024 PNG/WebP or SVG. Save over public/assets/brand/load-out-mark.svg (or .png/.webp), update path/format/status/version, bump manifestVersion, regenerate docs and run tests (guide §5).
- **License:** Original LOAD OUT v2.0 fallback artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Created for v2.0 as a vector fallback; not final replacement art.
- **Creative direction:** Polish the stacked LOAD OUT tile into a glossy app-style badge: rounded electric-blue tile, three cargo crates, cream/yellow lettering, EVENT CREW SIMULATOR ribbon. Must stay legible at 48 px. Transparent corners or full-bleed opaque tile both acceptable.
- **Notes:** Vector fallback ready to use now. The tile has rounded transparent corners.
- **Tags:** `logo`, `brand`, `mark`, `svg`, `fallback`

### `brand.studio.cockney-lockup` — Cockney Entertainment gold bowler mark

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/brand/cockney-entertainment-gold.png` (registry path `assets/brand/cockney-entertainment-gold.png`; served from the public root, 87.8 KB)
- **Purpose:** Designed Cockney Entertainment studio lockup to replace the text-only CE brand line in the menu header.
- **Screens:** `menu-header`, `boot`, `promo`
- **Dimensions / aspect:** 256 × 227 px · 256:227
- **Recommended resolution:** 256 × 227 px
- **Format / transparency / max size:** PNG · transparency optional · 120.0 KB max (shipped 87.8 KB)
- **Replacement instructions:** Use approved original studio artwork and retain a compact mark for the menu.
- **License:** Original user-supplied Cockney Entertainment studio artwork.
- **Source:** Golden Bowler Cockney Title Card.png, approved gold hat and moustache mark, cropped to header size.
- **Creative direction:** Gold bowler and moustache on deep blue, paired with accessible studio name in the header.
- **Notes:** The LOAD OUT app icon and wordmark are unchanged.
- **Tags:** `logo`, `brand`, `studio`, `cockney`

## 2. App & UI icons (`icon`)

| Asset ID | Display name | Status | Priority | Version | Format | Location / target |
|---|---|---|---|---|---|---|
| `icon.app.512` | PWA app icon 512 (master) | `production` | P1 | 2.0.0 | PNG | `public/icons/icon-512.png` |
| `icon.app.maskable-512` | PWA maskable app icon | `production` | P1 | 2.0.0 | PNG | `public/icons/icon-maskable-512.png` |
| `icon.app.180` | Apple touch icon 180 | `production` | P2 | 2.0.0 | PNG | `public/icons/icon-180.png` |
| `icon.app.192` | PWA app icon 192 | `production` | P2 | 2.0.0 | PNG | `public/icons/icon-192.png` |
| `icon.app.favicon-32` | Favicon 32 | `production` | P3 | 2.0.0 | PNG | `public/icons/favicon-32.png` |
| `icon.app.svg` | Scalable app icon SVG | `production` | P2 | 1.0.0 | SVG | `public/icons/icon.svg` |
| `icon.ui.navigation-set` | Bottom navigation icon set (4 glyphs) | `planned` | P2 | 0.0.0 | SVG | target `public/assets/ui/nav-icons.svg` |

### `icon.app.512` — PWA app icon 512 (master)

- **Status:** `production` · **Priority:** P1 · **Version:** 2.0.0
- **Location / filename:** `public/icons/icon-512.png` (registry path `icons/icon-512.png`; served from the public root, 123.9 KB)
- **Purpose:** Main PWA / home-screen icon; currently a 1024×1024 master registered against the 512×512 manifest slot.
- **Screens:** `install`, `home-screen`, `pwa`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 1024 × 1024 px
- **Format / transparency / max size:** PNG · transparency optional · 256.0 KB max (shipped 123.9 KB)
- **Replacement instructions:** Overwrite public/icons/icon-512.png with a 1024×1024 PNG (same filename keeps index.html and vite.config.ts PWA references valid), bump version + manifestVersion, then run tests and npm run build (guide §6).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Approved illustrated Gaffer icon, optimised for installation.
- **Creative direction:** Optional refresh of the existing truck-loaded-with-crates icon in the premium 3D house style: bold sunshine-yellow truck, stacked blue/orange/lime crates, electric-blue gradient tile, soft highlight. Keep it readable at 48 px; no tiny text.
- **Notes:** Keep at least 512×512. The file name stays icon-512.png so no HTML or PWA manifest edit is needed.
- **Tags:** `icon`, `pwa`, `app-icon`

### `icon.app.maskable-512` — PWA maskable app icon

- **Status:** `production` · **Priority:** P1 · **Version:** 2.0.0
- **Location / filename:** `public/icons/icon-maskable-512.png` (registry path `icons/icon-maskable-512.png`; served from the public root, 217.3 KB)
- **Purpose:** Android / Chrome adaptive (maskable) home-screen icon with full-bleed background and safe-zone content.
- **Screens:** `install`, `home-screen`, `android-adaptive`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 1024 × 1024 px
- **Format / transparency / max size:** PNG · transparency opaque · 320.0 KB max (shipped 217.3 KB)
- **Replacement instructions:** Overwrite public/icons/icon-maskable-512.png with a 1024×1024 opaque PNG, keep all key art inside the 80% safe circle, bump version + manifestVersion, run tests and npm run build (guide §6).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Approved illustrated Gaffer icon, optimised for installation.
- **Creative direction:** Opaque electric-blue tile with the truck and stacked crates kept inside the central 80% safe circle (40% radius) so launcher masks never clip the cab or crates. No transparent pixels, no text outside the safe zone.
- **Notes:** Safe zone: circle of radius 40% of the icon width (outer 10% may be cropped). Check with Chrome DevTools → Application → Icons → “Show only the minimum safe area” or maskable.app.
- **Tags:** `icon`, `pwa`, `maskable`, `app-icon`

### `icon.app.180` — Apple touch icon 180

- **Status:** `production` · **Priority:** P2 · **Version:** 2.0.0
- **Location / filename:** `public/icons/icon-180.png` (registry path `icons/icon-180.png`; served from the public root, 58.9 KB)
- **Purpose:** iOS home-screen bookmark icon referenced by index.html.
- **Screens:** `install`, `ios-home-screen`
- **Dimensions / aspect:** 180 × 180 px · 1:1
- **Recommended resolution:** 180 × 180 px
- **Format / transparency / max size:** PNG · transparency opaque · 64.0 KB max (shipped 58.9 KB)
- **Replacement instructions:** Overwrite public/icons/icon-180.png at exactly 180×180 (export from the 1024 master), bump version + manifestVersion, regenerate docs and run tests + build (guide §6).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Approved illustrated Gaffer icon, optimised for installation.
- **Creative direction:** Export at 180×180 from the refreshed 1024 master; opaque square (iOS applies its own rounded mask), no transparency needed.
- **Tags:** `icon`, `ios`, `apple-touch`

### `icon.app.192` — PWA app icon 192

- **Status:** `production` · **Priority:** P2 · **Version:** 2.0.0
- **Location / filename:** `public/icons/icon-192.png` (registry path `icons/icon-192.png`; served from the public root, 23.8 KB)
- **Purpose:** Small PWA icon declared in the web app manifest (192×192).
- **Screens:** `install`, `home-screen`, `pwa`
- **Dimensions / aspect:** 192 × 192 px · 1:1
- **Recommended resolution:** 192 × 192 px
- **Format / transparency / max size:** PNG · transparency optional · 64.0 KB max (shipped 23.8 KB)
- **Replacement instructions:** Overwrite public/icons/icon-192.png at exactly 192×192 (export from the 1024 master), bump version + manifestVersion, regenerate docs and run tests + build (guide §6).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Approved illustrated Gaffer icon, optimised for installation.
- **Creative direction:** Export at 192×192 from the refreshed 1024 master; keep the truck silhouette and colours readable at 48 px.
- **Tags:** `icon`, `pwa`, `app-icon`

### `icon.app.favicon-32` — Favicon 32

- **Status:** `production` · **Priority:** P3 · **Version:** 2.0.0
- **Location / filename:** `public/icons/favicon-32.png` (registry path `icons/favicon-32.png`; served from the public root, 2.8 KB)
- **Purpose:** Browser tab favicon declared in index.html.
- **Screens:** `browser-tab`, `bookmark`
- **Dimensions / aspect:** 32 × 32 px · 1:1
- **Recommended resolution:** 32 × 32 px
- **Format / transparency / max size:** PNG · transparency optional · 12.0 KB max (shipped 2.8 KB)
- **Replacement instructions:** Overwrite public/icons/favicon-32.png at 32×32 (or 64×64 for a sharper source), bump version + manifestVersion, regenerate docs and run tests + build (guide §6).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Approved illustrated Gaffer icon, optimised for installation.
- **Creative direction:** Simple 32×32 export of the LOAD OUT tile: blue rounded square, yellow truck/crate silhouette. Avoid fine detail at this size.
- **Tags:** `icon`, `favicon`

### `icon.app.svg` — Scalable app icon SVG

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/icons/icon.svg` (registry path `icons/icon.svg`; served from the public root, 2.5 KB)
- **Purpose:** Vector app icon served to browsers that accept SVG favicons; also the reference artwork for icon exports.
- **Screens:** `browser-tab`, `install`, `pwa`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** SVG · transparency optional · 20.0 KB max (shipped 2.5 KB)
- **Replacement instructions:** Overwrite public/icons/icon.svg with an optimised 512×512-viewBox SVG (≤ 20 KB), bump version + manifestVersion, regenerate docs and run tests + build (guide §6).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing original LOAD OUT vector icon (v1.x).
- **Creative direction:** Updated vector version of the truck-and-crates app icon matching the refreshed PNG icons: same palette, shapes and layout at 512×512, clean vector edges, no embedded raster.
- **Tags:** `icon`, `svg`, `app-icon`

### `icon.ui.navigation-set` — Bottom navigation icon set (4 glyphs)

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/ui/nav-icons.svg` (registry path `assets/ui/nav-icons.svg`)
- **Purpose:** Four navigation icons (Home, Career, Crew, Settings) to replace the unicode glyphs in the bottom navigation bar.
- **Screens:** `home`, `career`, `crew`, `settings`, `navigation`
- **Dimensions / aspect:** Target 256 × 64 px · 4:1
- **Recommended resolution:** 256 × 64 px
- **Format / transparency / max size:** SVG · transparency required · 60.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 256×64 SVG at public/assets/ui/nav-icons.svg; set path "assets/ui/nav-icons.svg", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Horizontal 4:1 strip, 64×64 per cell in this order: Home (crate-house / truck), Career (route or star), Crew (hard hat / clipboard), Settings (cog). Chunky rounded 2-tone icons, navy with a yellow accent on transparent, readable at 24–28 px. Consistent stroke weight, no text.
- **Tags:** `icon`, `navigation`, `ui`

## 3. Menu & mode cards (`menu`)

| Asset ID | Display name | Status | Priority | Version | Format | Location / target |
|---|---|---|---|---|---|---|
| `menu.mode.career` | Career mode card icon | `planned` | P1 | 0.0.0 | WEBP | target `public/assets/menu/mode-career.webp` |
| `menu.mode.tea` | Tea Break mode card icon | `planned` | P1 | 0.0.0 | WEBP | target `public/assets/menu/mode-tea.webp` |
| `menu.mode.getout` | Get Out mode card icon | `planned` | P1 | 0.0.0 | WEBP | target `public/assets/menu/mode-getout.webp` |
| `menu.mode.tetris` | Truck Tetris mode card icon | `planned` | P1 | 0.0.0 | WEBP | target `public/assets/menu/mode-tetris.webp` |
| `menu.mode.perfect` | Perfect Load mode card icon | `planned` | P1 | 0.0.0 | WEBP | target `public/assets/menu/mode-perfect.webp` |
| `menu.mode.festival` | Festival Chaos mode card icon | `planned` | P1 | 0.0.0 | WEBP | target `public/assets/menu/mode-festival.webp` |
| `menu.mode.daily` | Daily Shift mode card icon | `planned` | P1 | 0.0.0 | WEBP | target `public/assets/menu/mode-daily.webp` |
| `menu.mode.nightmare` | Nightmare Shift mode card icon | `planned` | P1 | 0.0.0 | WEBP | target `public/assets/menu/mode-nightmare.webp` |
| `menu.card.forklift-frenzy` | Forklift Frenzy card illustration | `planned` | P1 | 0.0.0 | WEBP | target `public/assets/menu/forklift-frenzy-card.webp` |

### `menu.mode.career` — Career mode card icon

- **Status:** `planned` · **Priority:** P1 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/menu/mode-career.webp` (registry path `assets/menu/mode-career.webp`)
- **Purpose:** Illustrated sticker for the Career mode card: 100 jobs. Seven ranks. One Gaffer.
- **Screens:** `home`, `career`, `mode-brief`
- **Dimensions / aspect:** Target 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** WEBP · transparency required · 150.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 512×512 WEBP at public/assets/menu/mode-career.webp; set path "assets/menu/mode-career.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Bold 3D-sticker icon on a transparent background, built around a chunky gold star wearing a tiny yellow hard hat, with a small ladder or route tick. Accent colour #ffd43b; thick navy keyline (8–10 px at 512), soft inner highlight, warm toy-like shading. No text, no emoji; must read at 48 px and sit beside the other seven mode icons.
- **Tags:** `menu`, `mode-card`, `icon`, `career`

### `menu.mode.tea` — Tea Break mode card icon

- **Status:** `planned` · **Priority:** P1 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/menu/mode-tea.webp` (registry path `assets/menu/mode-tea.webp`)
- **Purpose:** Illustrated sticker for the Tea Break mode card: Any unlocked job. No countdown. Par still counts for ★★★.
- **Screens:** `home`, `career`, `mode-brief`
- **Dimensions / aspect:** Target 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** WEBP · transparency required · 150.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 512×512 WEBP at public/assets/menu/mode-tea.webp; set path "assets/menu/mode-tea.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Bold 3D-sticker icon on a transparent background, built around a steaming crew mug with a biscuit on the saucer. Accent colour #ff8b45; thick navy keyline (8–10 px at 512), soft inner highlight, warm toy-like shading. No text, no emoji; must read at 48 px and sit beside the other seven mode icons.
- **Tags:** `menu`, `mode-card`, `icon`, `tea`

### `menu.mode.getout` — Get Out mode card icon

- **Status:** `planned` · **Priority:** P1 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/menu/mode-getout.webp` (registry path `assets/menu/mode-getout.webp`)
- **Purpose:** Illustrated sticker for the Get Out mode card: Beat the clock and shut those doors.
- **Screens:** `home`, `career`, `mode-brief`
- **Dimensions / aspect:** Target 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** WEBP · transparency required · 150.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 512×512 WEBP at public/assets/menu/mode-getout.webp; set path "assets/menu/mode-getout.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Bold 3D-sticker icon on a transparent background, built around a stopwatch with a red “time’s up” quarter segment and little motion ticks. Accent colour #ff536f; thick navy keyline (8–10 px at 512), soft inner highlight, warm toy-like shading. No text, no emoji; must read at 48 px and sit beside the other seven mode icons.
- **Tags:** `menu`, `mode-card`, `icon`, `getout`

### `menu.mode.tetris` — Truck Tetris mode card icon

- **Status:** `planned` · **Priority:** P1 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/menu/mode-tetris.webp` (registry path `assets/menu/mode-tetris.webp`)
- **Purpose:** Illustrated sticker for the Truck Tetris mode card: Endless incoming kit. How far can you go?
- **Screens:** `home`, `career`, `mode-brief`
- **Dimensions / aspect:** Target 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** WEBP · transparency required · 150.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 512×512 WEBP at public/assets/menu/mode-tetris.webp; set path "assets/menu/mode-tetris.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Bold 3D-sticker icon on a transparent background, built around a neat 3×3 block of bright stacked cargo crates, tumbling in from above. Accent colour #30bdf5; thick navy keyline (8–10 px at 512), soft inner highlight, warm toy-like shading. No text, no emoji; must read at 48 px and sit beside the other seven mode icons.
- **Tags:** `menu`, `mode-card`, `icon`, `tetris`

### `menu.mode.perfect` — Perfect Load mode card icon

- **Status:** `planned` · **Priority:** P1 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/menu/mode-perfect.webp` (registry path `assets/menu/mode-perfect.webp`)
- **Purpose:** Illustrated sticker for the Perfect Load mode card: Squeeze in the bonus kit. Chase the target.
- **Screens:** `home`, `career`, `mode-brief`
- **Dimensions / aspect:** Target 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** WEBP · transparency required · 150.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 512×512 WEBP at public/assets/menu/mode-perfect.webp; set path "assets/menu/mode-perfect.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Bold 3D-sticker icon on a transparent background, built around a glowing target ring with a purple gem / diamond crate locked in the centre. Accent colour #8a5cff; thick navy keyline (8–10 px at 512), soft inner highlight, warm toy-like shading. No text, no emoji; must read at 48 px and sit beside the other seven mode icons.
- **Tags:** `menu`, `mode-card`, `icon`, `perfect`

### `menu.mode.festival` — Festival Chaos mode card icon

- **Status:** `planned` · **Priority:** P1 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/menu/mode-festival.webp` (registry path `assets/menu/mode-festival.webp`)
- **Purpose:** Illustrated sticker for the Festival Chaos mode card: Load a run of trucks. Keep the crew moving.
- **Screens:** `home`, `career`, `mode-brief`
- **Dimensions / aspect:** Target 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** WEBP · transparency required · 150.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 512×512 WEBP at public/assets/menu/mode-festival.webp; set path "assets/menu/mode-festival.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Bold 3D-sticker icon on a transparent background, built around a bold music note in front of festival bunting and a tiny truss tower. Accent colour #36cb81; thick navy keyline (8–10 px at 512), soft inner highlight, warm toy-like shading. No text, no emoji; must read at 48 px and sit beside the other seven mode icons.
- **Tags:** `menu`, `mode-card`, `icon`, `festival`

### `menu.mode.daily` — Daily Shift mode card icon

- **Status:** `planned` · **Priority:** P1 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/menu/mode-daily.webp` (registry path `assets/menu/mode-daily.webp`)
- **Purpose:** Illustrated sticker for the Daily Shift mode card: A fresh seeded job every UTC day.
- **Screens:** `home`, `career`, `mode-brief`
- **Dimensions / aspect:** Target 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** WEBP · transparency required · 150.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 512×512 WEBP at public/assets/menu/mode-daily.webp; set path "assets/menu/mode-daily.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Bold 3D-sticker icon on a transparent background, built around a smiling sun rising over a tear-off calendar page. Accent colour #ffb220; thick navy keyline (8–10 px at 512), soft inner highlight, warm toy-like shading. No text, no emoji; must read at 48 px and sit beside the other seven mode icons.
- **Tags:** `menu`, `mode-card`, `icon`, `daily`

### `menu.mode.nightmare` — Nightmare Shift mode card icon

- **Status:** `planned` · **Priority:** P1 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/menu/mode-nightmare.webp` (registry path `assets/menu/mode-nightmare.webp`)
- **Purpose:** Illustrated sticker for the Nightmare Shift mode card: Extra kit, fragile loads, wrong motors.
- **Screens:** `home`, `career`, `mode-brief`
- **Dimensions / aspect:** Target 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** WEBP · transparency required · 150.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 512×512 WEBP at public/assets/menu/mode-nightmare.webp; set path "assets/menu/mode-nightmare.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Bold 3D-sticker icon on a transparent background, built around a crescent moon with a naughty glowing crate and stars on a deep purple night. Accent colour #32226b; thick navy keyline (8–10 px at 512), soft inner highlight, warm toy-like shading. No text, no emoji; must read at 48 px and sit beside the other seven mode icons.
- **Tags:** `menu`, `mode-card`, `icon`, `nightmare`

### `menu.card.forklift-frenzy` — Forklift Frenzy card illustration

- **Status:** `planned` · **Priority:** P1 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/menu/forklift-frenzy-card.webp` (registry path `assets/menu/forklift-frenzy-card.webp`)
- **Purpose:** Hero illustration for the Forklift Frenzy home card, replacing the tractor emoji: a cheerful counterbalance forklift lifting a flight case in the yard.
- **Screens:** `home`
- **Dimensions / aspect:** Target 1280 × 720 px · 16:9
- **Recommended resolution:** 1280 × 720 px
- **Format / transparency / max size:** WEBP · transparency required · 350.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1280×720 WEBP at public/assets/menu/forklift-frenzy-card.webp; set path "assets/menu/forklift-frenzy-card.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** 3D-render-style yellow counterbalance forklift with raised mast and forks carrying a wrapped flight case, subtle dust puffs and speed lines, transparent background, bright palette. Readable when cropped to 96×96 on the card; no text or logos.
- **Tags:** `menu`, `forklift`, `card`

## 4. Backgrounds (`background`)

| Asset ID | Display name | Status | Priority | Version | Format | Location / target |
|---|---|---|---|---|---|---|
| `bg.menu.home` | Home screen hero backdrop | `planned` | P0 | 0.0.0 | WEBP | target `public/assets/backgrounds/home-hero.webp` |
| `bg.results.podium` | Results celebration backdrop | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/backgrounds/results-celebration.webp` |
| `bg.career.map` | Career map chapter backdrop | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/backgrounds/career-map.webp` |
| `ui.home.flagship-preview` | Field to Festival featured preview | `production` | P1 | 1.0.0 | PNG | `public/assets/ui/field-to-festival-preview.png` |
| `ui.job.nye-riverside` | NYE Pyro Crew job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/nye-riverside.webp` |
| `ui.job.signal-round` | Signal Check job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/signal-round.webp` |
| `ui.job.sort-cage-round` | Sort It Out job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/sort-cage-round.webp` |
| `ui.job.yellow-folding` | Folding Kit job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/yellow-folding.webp` |
| `ui.job.red-can-round` | Red Can Round job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/red-can-round.webp` |
| `ui.job.water-round` | Water Round job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/water-round.webp` |
| `ui.job.cable-crew` | Cable Crew job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/cable-crew.webp` |
| `ui.job.nye-crew` | Big Wheelie NYE job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/nye-crew.webp` |
| `ui.job.drone-crew` | Drone Show Crew job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/drone-crew.webp` |
| `ui.job.pontoon-crew` | Pontoon Crew job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/pontoon-crew.webp` |
| `ui.job.stadium-changeover` | Stadium Summer Changeover job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/stadium-changeover.webp` |
| `ui.job.telehandler` | Telehandler Crew job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/telehandler.webp` |
| `ui.job.plant-drop` | Plant Drop: Forklift Pair job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/plant-drop.webp` |
| `ui.job.fizzy-pop-run` | Fizzy Pop Run job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/fizzy-pop-run.webp` |
| `ui.job.field-to-festival` | Field to Festival job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/field-to-festival.webp` |
| `ui.crew.jim` | Jim on the crew wall | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/crew/jim.webp` |
| `ui.crew.terry` | Terry on the crew wall | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/crew/terry.webp` |
| `ui.crew.jake` | Jake on the crew wall | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/crew/jake.webp` |
| `ui.crew.rigger` | Rigger on the crew wall | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/crew/rigger.webp` |
| `ui.crew.maya` | Maya on the crew wall | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/crew/maya.webp` |
| `ui.crew.dj` | DJ on the crew wall | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/crew/dj.webp` |
| `ui.crew.colin` | Colin on the crew wall | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/crew/colin.webp` |
| `ui.crew.rosa` | Rosa on the crew wall | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/crew/rosa.webp` |
| `ui.crew.lee` | Lee on the crew wall | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/crew/lee.webp` |
| `ui.crew.sam` | Sam on the crew wall | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/crew/sam.webp` |
| `ui.crew.medic` | Medic on the crew wall | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/crew/medic.webp` |
| `ui.crew.sound` | Sound engineer on the crew wall | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/crew/sound.webp` |
| `ui.home.lorry` | Lorry game picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/home/lorry.webp` |
| `ui.home.jim` | Jim on the big Home card | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/home/jim.webp` |
| `ui.job.main-stage-build` | Main Stage Full Barrier Build job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/main-stage-build.webp` |
| `ui.job.car-park` | Car Park Open job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/car-park.webp` |
| `ui.job.chair-clear-up` | Chair Clear-up job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/chair-clear-up.webp` |
| `ui.job.changeover` | Band Changeover: Stage Crew job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/changeover.webp` |
| `ui.job.chippy-crew` | Chippy Crew job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/chippy-crew.webp` |
| `ui.job.flooring-crew` | Flooring Crew job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/flooring-crew.webp` |
| `ui.job.lamp-focus` | Lamp Focus: Scissor Lift job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/lamp-focus.webp` |
| `ui.job.led-flown` | Flown Wall job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/led-flown.webp` |
| `ui.job.led-ground-stack` | Ground Stack job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/led-ground-stack.webp` |
| `ui.job.led-technician` | LED Technician job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/led-technician.webp` |
| `ui.job.patch-crew` | Patch Crew job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/patch-crew.webp` |
| `ui.job.plant-yard` | Plant Training Yard job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/plant-yard.webp` |
| `ui.job.power-crew` | Power Crew job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/power-crew.webp` |
| `ui.job.rig-prep` | Rigging Prep job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/rig-prep.webp` |
| `ui.job.rubbish-round` | Rubbish Round job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/rubbish-round.webp` |
| `ui.job.seating-crew` | Seating Crew job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/seating-crew.webp` |
| `ui.job.site-access` | Site Access Crew job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/site-access.webp` |
| `ui.job.stadium-exterior` | Station to Stadium job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/stadium-exterior.webp` |
| `ui.job.stadium-pyro` | Stadium Pyro Crew job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/stadium-pyro.webp` |
| `ui.job.toilet-compound` | Toilet Compound job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/toilet-compound.webp` |
| `ui.job.truss-hoists` | Truss and Hoists job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/truss-hoists.webp` |
| `ui.job.truss-master` | Truss Master job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/truss-master.webp` |
| `ui.job.vehicle-showroom` | Fleet Showroom job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/vehicle-showroom.webp` |
| `ui.job.venue-takeover` | Venue Generator job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/venue-takeover.webp` |
| `ui.job.barrier-shift` | Barrier Crew job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/barrier-shift.webp` |
| `ui.job.dispatch-picker` | Touring Deliveries job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/dispatch-picker.webp` |
| `ui.job.forklift-frenzy` | Flatbed Challenge job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/forklift-frenzy.webp` |
| `ui.job.lighting-rig` | After Hours: Lighting Rig job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/lighting-rig.webp` |
| `ui.job.roof-lamps` | Roof Lamps: Cherry Picker job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/roof-lamps.webp` |
| `ui.job.scenic-shift` | Scenic Shift: The Get-In job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/scenic-shift.webp` |
| `ui.job.followspot` | Followspot Operator job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/followspot.webp` |
| `ui.job.show-control` | Show Control job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/show-control.webp` |
| `ui.job.kit-showroom` | Kit Showroom job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/kit-showroom.webp` |
| `ui.job.advanced-rigging` | Advanced Rigging Contracts job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/advanced-rigging.webp` |
| `ui.job.empties` | Empties job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/empties.webp` |
| `ui.job.first-rig` | My First Rig job picture | `production` | P1 | 1.0.0 | WEBP | `public/assets/ui/jobs/first-rig.webp` |

### `bg.menu.home` — Home screen hero backdrop

- **Status:** `planned` · **Priority:** P0 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/backgrounds/home-hero.webp` (registry path `assets/backgrounds/home-hero.webp`)
- **Purpose:** Painted hero backdrop behind the home screen truck and bottom sheet: a bright event warehouse bay at golden hour.
- **Screens:** `home`
- **Dimensions / aspect:** Target 1920 × 1080 px · 16:9
- **Recommended resolution:** 1920 × 1080 px
- **Format / transparency / max size:** WEBP · transparency opaque · 500.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1920×1080 WEBP at public/assets/backgrounds/home-hero.webp; set path "assets/backgrounds/home-hero.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Use docs/screenshots/home.png as the layout reference: sunny sky-blue top fading to electric blue and sunshine yellow, open roller doors, bunting and stacked crates in the distance. Keep the lower third calm and low-contrast (the bottom sheet covers it) and reserve a clear area at top-left for the wordmark and centre for the 3D truck. No text, no logos, no characters. Must crop safely to 9:16 (centre) and 4:3.
- **Notes:** Mobile crop: keep the focal truck and open sky inside the central 56% width so a 390×844 portrait crop still reads.
- **Tags:** `background`, `home`, `hero`

### `bg.results.podium` — Results celebration backdrop

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/backgrounds/results-celebration.webp` (registry path `assets/backgrounds/results-celebration.webp`)
- **Purpose:** Confetti-lit stage backdrop for star results, reward reveals and share cards.
- **Screens:** `results`, `forklift-results`, `share`
- **Dimensions / aspect:** Target 1920 × 1080 px · 16:9
- **Recommended resolution:** 1920 × 1080 px
- **Format / transparency / max size:** WEBP · transparency opaque · 500.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1920×1080 WEBP at public/assets/backgrounds/results-celebration.webp; set path "assets/backgrounds/results-celebration.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Electric blue → purple stage wash with a central sunburst, floating out-of-focus crates, ribbons and confetti bokeh in sunshine yellow, orange, lime and pink. Keep the centre calm for the star card and result copy; no text, no logos, no characters.
- **Tags:** `background`, `results`, `celebration`

### `bg.career.map` — Career map chapter backdrop

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/backgrounds/career-map.webp` (registry path `assets/backgrounds/career-map.webp`)
- **Purpose:** Illustrated venue-route map backdrop behind the 100-job career list.
- **Screens:** `career`
- **Dimensions / aspect:** Target 1920 × 1080 px · 16:9
- **Recommended resolution:** 1920 × 1080 px
- **Format / transparency / max size:** WEBP · transparency opaque · 450.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1920×1080 WEBP at public/assets/backgrounds/career-map.webp; set path "assets/backgrounds/career-map.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Flat, playful illustrated route from a London warehouse through theatres, arenas, stadiums and muddy festival fields. Cream base with soft electric-blue linework and small yellow/orange/lime landmark accents, deliberately low contrast so navy chapter and job text stays readable. No labels, no numbers, no characters.
- **Tags:** `background`, `career`, `map`

### `ui.home.flagship-preview` — Field to Festival featured preview

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/field-to-festival-preview.png` (registry path `assets/ui/field-to-festival-preview.png`; served from the public root, 190.3 KB)
- **Purpose:** Compact actual game scene preview for the direct guided Field to Festival launch card.
- **Screens:** `home`
- **Dimensions / aspect:** 480 × 303 px · 160:101
- **Recommended resolution:** 480 × 303 px
- **Format / transparency / max size:** PNG · transparency opaque · 256.0 KB max (shipped 190.3 KB)
- **Replacement instructions:** Recapture the actual current completed game camera, no generated scene or external artwork; resize for a compact card and update manifest.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** Actual Chromium game canvas from the v3.4.14 visual staging test before final beam attenuation; reduced resolution for UI.
- **Tags:** `home`, `festival`, `preview`, `actual-gameplay`

### `ui.job.nye-riverside` — NYE Pyro Crew job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/nye-riverside.webp` (registry path `assets/ui/jobs/nye-riverside.webp`; served from the public root, 18.6 KB)
- **Purpose:** NYE Pyro Crew on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 18.6 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.signal-round` — Signal Check job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/signal-round.webp` (registry path `assets/ui/jobs/signal-round.webp`; served from the public root, 20.8 KB)
- **Purpose:** Signal Check on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 20.8 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.sort-cage-round` — Sort It Out job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/sort-cage-round.webp` (registry path `assets/ui/jobs/sort-cage-round.webp`; served from the public root, 19.8 KB)
- **Purpose:** Sort It Out on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 19.8 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.yellow-folding` — Folding Kit job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/yellow-folding.webp` (registry path `assets/ui/jobs/yellow-folding.webp`; served from the public root, 16.7 KB)
- **Purpose:** Folding Kit on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 16.7 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.red-can-round` — Red Can Round job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/red-can-round.webp` (registry path `assets/ui/jobs/red-can-round.webp`; served from the public root, 23.5 KB)
- **Purpose:** Red Can Round on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 23.5 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.water-round` — Water Round job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/water-round.webp` (registry path `assets/ui/jobs/water-round.webp`; served from the public root, 16.0 KB)
- **Purpose:** Water Round on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 16.0 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.cable-crew` — Cable Crew job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/cable-crew.webp` (registry path `assets/ui/jobs/cable-crew.webp`; served from the public root, 24.7 KB)
- **Purpose:** Cable Crew on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 24.7 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.nye-crew` — Big Wheelie NYE job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/nye-crew.webp` (registry path `assets/ui/jobs/nye-crew.webp`; served from the public root, 13.1 KB)
- **Purpose:** Big Wheelie NYE on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 13.1 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.drone-crew` — Drone Show Crew job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/drone-crew.webp` (registry path `assets/ui/jobs/drone-crew.webp`; served from the public root, 11.7 KB)
- **Purpose:** Drone Show Crew on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 11.7 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.pontoon-crew` — Pontoon Crew job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/pontoon-crew.webp` (registry path `assets/ui/jobs/pontoon-crew.webp`; served from the public root, 11.8 KB)
- **Purpose:** Pontoon Crew on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 11.8 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.stadium-changeover` — Stadium Summer Changeover job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/stadium-changeover.webp` (registry path `assets/ui/jobs/stadium-changeover.webp`; served from the public root, 22.3 KB)
- **Purpose:** Stadium Summer Changeover on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 22.3 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.telehandler` — Telehandler Crew job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/telehandler.webp` (registry path `assets/ui/jobs/telehandler.webp`; served from the public root, 15.7 KB)
- **Purpose:** Telehandler Crew on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 15.7 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.plant-drop` — Plant Drop: Forklift Pair job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/plant-drop.webp` (registry path `assets/ui/jobs/plant-drop.webp`; served from the public root, 20.9 KB)
- **Purpose:** Plant Drop: Forklift Pair on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 20.9 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.fizzy-pop-run` — Fizzy Pop Run job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/fizzy-pop-run.webp` (registry path `assets/ui/jobs/fizzy-pop-run.webp`; served from the public root, 15.6 KB)
- **Purpose:** Fizzy Pop Run on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 15.6 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.field-to-festival` — Field to Festival job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/field-to-festival.webp` (registry path `assets/ui/jobs/field-to-festival.webp`; served from the public root, 17.7 KB)
- **Purpose:** Field to Festival on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 17.7 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.crew.jim` — Jim on the crew wall

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/crew/jim.webp` (registry path `assets/ui/crew/jim.webp`; served from the public root, 25.7 KB)
- **Purpose:** Jim, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Screens:** `crew`
- **Dimensions / aspect:** 480 × 560 px · 6:7
- **Recommended resolution:** 480 × 560 px
- **Format / transparency / max size:** WEBP · transparency required · 80.0 KB max (shipped 25.7 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `crew`, `portrait`

### `ui.crew.terry` — Terry on the crew wall

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/crew/terry.webp` (registry path `assets/ui/crew/terry.webp`; served from the public root, 22.8 KB)
- **Purpose:** Terry, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Screens:** `crew`
- **Dimensions / aspect:** 480 × 560 px · 6:7
- **Recommended resolution:** 480 × 560 px
- **Format / transparency / max size:** WEBP · transparency required · 80.0 KB max (shipped 22.8 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `crew`, `portrait`

### `ui.crew.jake` — Jake on the crew wall

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/crew/jake.webp` (registry path `assets/ui/crew/jake.webp`; served from the public root, 21.7 KB)
- **Purpose:** Jake, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Screens:** `crew`
- **Dimensions / aspect:** 480 × 560 px · 6:7
- **Recommended resolution:** 480 × 560 px
- **Format / transparency / max size:** WEBP · transparency required · 80.0 KB max (shipped 21.7 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `crew`, `portrait`

### `ui.crew.rigger` — Rigger on the crew wall

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/crew/rigger.webp` (registry path `assets/ui/crew/rigger.webp`; served from the public root, 19.4 KB)
- **Purpose:** Rigger, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Screens:** `crew`
- **Dimensions / aspect:** 480 × 560 px · 6:7
- **Recommended resolution:** 480 × 560 px
- **Format / transparency / max size:** WEBP · transparency required · 80.0 KB max (shipped 19.4 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `crew`, `portrait`

### `ui.crew.maya` — Maya on the crew wall

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/crew/maya.webp` (registry path `assets/ui/crew/maya.webp`; served from the public root, 18.4 KB)
- **Purpose:** Maya, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Screens:** `crew`
- **Dimensions / aspect:** 480 × 560 px · 6:7
- **Recommended resolution:** 480 × 560 px
- **Format / transparency / max size:** WEBP · transparency required · 80.0 KB max (shipped 18.4 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `crew`, `portrait`

### `ui.crew.dj` — DJ on the crew wall

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/crew/dj.webp` (registry path `assets/ui/crew/dj.webp`; served from the public root, 25.3 KB)
- **Purpose:** DJ, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Screens:** `crew`
- **Dimensions / aspect:** 480 × 560 px · 6:7
- **Recommended resolution:** 480 × 560 px
- **Format / transparency / max size:** WEBP · transparency required · 80.0 KB max (shipped 25.3 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `crew`, `portrait`

### `ui.crew.colin` — Colin on the crew wall

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/crew/colin.webp` (registry path `assets/ui/crew/colin.webp`; served from the public root, 28.5 KB)
- **Purpose:** Colin, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Screens:** `crew`
- **Dimensions / aspect:** 480 × 560 px · 6:7
- **Recommended resolution:** 480 × 560 px
- **Format / transparency / max size:** WEBP · transparency required · 80.0 KB max (shipped 28.5 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `crew`, `portrait`

### `ui.crew.rosa` — Rosa on the crew wall

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/crew/rosa.webp` (registry path `assets/ui/crew/rosa.webp`; served from the public root, 20.8 KB)
- **Purpose:** Rosa, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Screens:** `crew`
- **Dimensions / aspect:** 480 × 560 px · 6:7
- **Recommended resolution:** 480 × 560 px
- **Format / transparency / max size:** WEBP · transparency required · 80.0 KB max (shipped 20.8 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `crew`, `portrait`

### `ui.crew.lee` — Lee on the crew wall

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/crew/lee.webp` (registry path `assets/ui/crew/lee.webp`; served from the public root, 23.0 KB)
- **Purpose:** Lee, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Screens:** `crew`
- **Dimensions / aspect:** 480 × 560 px · 6:7
- **Recommended resolution:** 480 × 560 px
- **Format / transparency / max size:** WEBP · transparency required · 80.0 KB max (shipped 23.0 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `crew`, `portrait`

### `ui.crew.sam` — Sam on the crew wall

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/crew/sam.webp` (registry path `assets/ui/crew/sam.webp`; served from the public root, 21.9 KB)
- **Purpose:** Sam, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Screens:** `crew`
- **Dimensions / aspect:** 480 × 560 px · 6:7
- **Recommended resolution:** 480 × 560 px
- **Format / transparency / max size:** WEBP · transparency required · 80.0 KB max (shipped 21.9 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `crew`, `portrait`

### `ui.crew.medic` — Medic on the crew wall

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/crew/medic.webp` (registry path `assets/ui/crew/medic.webp`; served from the public root, 18.2 KB)
- **Purpose:** Medic, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Screens:** `crew`
- **Dimensions / aspect:** 480 × 560 px · 6:7
- **Recommended resolution:** 480 × 560 px
- **Format / transparency / max size:** WEBP · transparency required · 80.0 KB max (shipped 18.2 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `crew`, `portrait`

### `ui.crew.sound` — Sound engineer on the crew wall

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/crew/sound.webp` (registry path `assets/ui/crew/sound.webp`; served from the public root, 16.8 KB)
- **Purpose:** Sound engineer, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Screens:** `crew`
- **Dimensions / aspect:** 480 × 560 px · 6:7
- **Recommended resolution:** 480 × 560 px
- **Format / transparency / max size:** WEBP · transparency required · 80.0 KB max (shipped 16.8 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `crew`, `portrait`

### `ui.home.lorry` — Lorry game picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/home/lorry.webp` (registry path `assets/ui/home/lorry.webp`; served from the public root, 83.2 KB)
- **Purpose:** The lorry game part loaded, on the big Home card and the job brief.
- **Screens:** `home`, `brief`
- **Dimensions / aspect:** 1200 × 750 px · 8:5
- **Recommended resolution:** 1200 × 750 px
- **Format / transparency / max size:** WEBP · transparency opaque · 160.0 KB max (shipped 83.2 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `home`, `lorry`

### `ui.home.jim` — Jim on the big Home card

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/home/jim.webp` (registry path `assets/ui/home/jim.webp`; served from the public root, 47.1 KB)
- **Purpose:** Jim cut out, standing out of the top of the big yellow card on Home.
- **Screens:** `home`
- **Dimensions / aspect:** 700 × 780 px · 35:39
- **Recommended resolution:** 700 × 780 px
- **Format / transparency / max size:** WEBP · transparency required · 120.0 KB max (shipped 47.1 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `home`, `jim`

### `ui.job.main-stage-build` — Main Stage Full Barrier Build job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/main-stage-build.webp` (registry path `assets/ui/jobs/main-stage-build.webp`; served from the public root, 17.3 KB)
- **Purpose:** Main Stage Full Barrier Build on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 17.3 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.car-park` — Car Park Open job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/car-park.webp` (registry path `assets/ui/jobs/car-park.webp`; served from the public root, 16.0 KB)
- **Purpose:** Car Park Open on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 16.0 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.chair-clear-up` — Chair Clear-up job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/chair-clear-up.webp` (registry path `assets/ui/jobs/chair-clear-up.webp`; served from the public root, 14.7 KB)
- **Purpose:** Chair Clear-up on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 14.7 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.changeover` — Band Changeover: Stage Crew job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/changeover.webp` (registry path `assets/ui/jobs/changeover.webp`; served from the public root, 25.8 KB)
- **Purpose:** Band Changeover: Stage Crew on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 25.8 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.chippy-crew` — Chippy Crew job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/chippy-crew.webp` (registry path `assets/ui/jobs/chippy-crew.webp`; served from the public root, 8.0 KB)
- **Purpose:** Chippy Crew on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 8.0 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.flooring-crew` — Flooring Crew job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/flooring-crew.webp` (registry path `assets/ui/jobs/flooring-crew.webp`; served from the public root, 15.8 KB)
- **Purpose:** Flooring Crew on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 15.8 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.lamp-focus` — Lamp Focus: Scissor Lift job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/lamp-focus.webp` (registry path `assets/ui/jobs/lamp-focus.webp`; served from the public root, 12.6 KB)
- **Purpose:** Lamp Focus: Scissor Lift on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 12.6 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.led-flown` — Flown Wall job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/led-flown.webp` (registry path `assets/ui/jobs/led-flown.webp`; served from the public root, 8.7 KB)
- **Purpose:** Flown Wall on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 8.7 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.led-ground-stack` — Ground Stack job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/led-ground-stack.webp` (registry path `assets/ui/jobs/led-ground-stack.webp`; served from the public root, 8.6 KB)
- **Purpose:** Ground Stack on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 8.6 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.led-technician` — LED Technician job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/led-technician.webp` (registry path `assets/ui/jobs/led-technician.webp`; served from the public root, 8.7 KB)
- **Purpose:** LED Technician on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 8.7 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.patch-crew` — Patch Crew job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/patch-crew.webp` (registry path `assets/ui/jobs/patch-crew.webp`; served from the public root, 7.2 KB)
- **Purpose:** Patch Crew on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 7.2 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.plant-yard` — Plant Training Yard job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/plant-yard.webp` (registry path `assets/ui/jobs/plant-yard.webp`; served from the public root, 20.5 KB)
- **Purpose:** Plant Training Yard on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 20.5 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.power-crew` — Power Crew job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/power-crew.webp` (registry path `assets/ui/jobs/power-crew.webp`; served from the public root, 17.0 KB)
- **Purpose:** Power Crew on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 17.0 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.rig-prep` — Rigging Prep job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/rig-prep.webp` (registry path `assets/ui/jobs/rig-prep.webp`; served from the public root, 11.9 KB)
- **Purpose:** Rigging Prep on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 11.9 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.rubbish-round` — Rubbish Round job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/rubbish-round.webp` (registry path `assets/ui/jobs/rubbish-round.webp`; served from the public root, 17.7 KB)
- **Purpose:** Rubbish Round on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 17.7 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.seating-crew` — Seating Crew job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/seating-crew.webp` (registry path `assets/ui/jobs/seating-crew.webp`; served from the public root, 10.8 KB)
- **Purpose:** Seating Crew on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 10.8 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.site-access` — Site Access Crew job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/site-access.webp` (registry path `assets/ui/jobs/site-access.webp`; served from the public root, 12.4 KB)
- **Purpose:** Site Access Crew on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 12.4 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.stadium-exterior` — Station to Stadium job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/stadium-exterior.webp` (registry path `assets/ui/jobs/stadium-exterior.webp`; served from the public root, 9.6 KB)
- **Purpose:** Station to Stadium on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 9.6 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.stadium-pyro` — Stadium Pyro Crew job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/stadium-pyro.webp` (registry path `assets/ui/jobs/stadium-pyro.webp`; served from the public root, 11.8 KB)
- **Purpose:** Stadium Pyro Crew on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 11.8 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.toilet-compound` — Toilet Compound job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/toilet-compound.webp` (registry path `assets/ui/jobs/toilet-compound.webp`; served from the public root, 15.6 KB)
- **Purpose:** Toilet Compound on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 15.6 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.truss-hoists` — Truss and Hoists job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/truss-hoists.webp` (registry path `assets/ui/jobs/truss-hoists.webp`; served from the public root, 12.4 KB)
- **Purpose:** Truss and Hoists on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 12.4 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.truss-master` — Truss Master job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/truss-master.webp` (registry path `assets/ui/jobs/truss-master.webp`; served from the public root, 12.5 KB)
- **Purpose:** Truss Master on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 12.5 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.vehicle-showroom` — Fleet Showroom job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/vehicle-showroom.webp` (registry path `assets/ui/jobs/vehicle-showroom.webp`; served from the public root, 9.1 KB)
- **Purpose:** Fleet Showroom on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 9.1 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.venue-takeover` — Venue Generator job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/venue-takeover.webp` (registry path `assets/ui/jobs/venue-takeover.webp`; served from the public root, 21.6 KB)
- **Purpose:** Venue Generator on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 21.6 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.barrier-shift` — Barrier Crew job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/barrier-shift.webp` (registry path `assets/ui/jobs/barrier-shift.webp`; served from the public root, 16.3 KB)
- **Purpose:** Barrier Crew on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 16.3 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.dispatch-picker` — Touring Deliveries job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/dispatch-picker.webp` (registry path `assets/ui/jobs/dispatch-picker.webp`; served from the public root, 21.3 KB)
- **Purpose:** Touring Deliveries on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 21.3 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.forklift-frenzy` — Flatbed Challenge job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/forklift-frenzy.webp` (registry path `assets/ui/jobs/forklift-frenzy.webp`; served from the public root, 7.2 KB)
- **Purpose:** Flatbed Challenge on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 7.2 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.lighting-rig` — After Hours: Lighting Rig job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/lighting-rig.webp` (registry path `assets/ui/jobs/lighting-rig.webp`; served from the public root, 22.4 KB)
- **Purpose:** After Hours: Lighting Rig on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 22.4 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.roof-lamps` — Roof Lamps: Cherry Picker job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/roof-lamps.webp` (registry path `assets/ui/jobs/roof-lamps.webp`; served from the public root, 22.0 KB)
- **Purpose:** Roof Lamps: Cherry Picker on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 22.0 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.scenic-shift` — Scenic Shift: The Get-In job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/scenic-shift.webp` (registry path `assets/ui/jobs/scenic-shift.webp`; served from the public root, 19.4 KB)
- **Purpose:** Scenic Shift: The Get-In on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 19.4 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.followspot` — Followspot Operator job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/followspot.webp` (registry path `assets/ui/jobs/followspot.webp`; served from the public root, 7.4 KB)
- **Purpose:** Followspot Operator on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 7.4 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.show-control` — Show Control job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/show-control.webp` (registry path `assets/ui/jobs/show-control.webp`; served from the public root, 5.8 KB)
- **Purpose:** Show Control on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 5.8 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.kit-showroom` — Kit Showroom job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/kit-showroom.webp` (registry path `assets/ui/jobs/kit-showroom.webp`; served from the public root, 2.9 KB)
- **Purpose:** Kit Showroom on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 2.9 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.advanced-rigging` — Advanced Rigging Contracts job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/advanced-rigging.webp` (registry path `assets/ui/jobs/advanced-rigging.webp`; served from the public root, 15.5 KB)
- **Purpose:** Advanced Rigging Contracts on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 15.5 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.empties` — Empties job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/empties.webp` (registry path `assets/ui/jobs/empties.webp`; served from the public root, 13.0 KB)
- **Purpose:** Empties on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 13.0 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

### `ui.job.first-rig` — My First Rig job picture

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/ui/jobs/first-rig.webp` (registry path `assets/ui/jobs/first-rig.webp`; served from the public root, 12.3 KB)
- **Purpose:** My First Rig on its card, as the job looks when it opens.
- **Screens:** `home`, `workshop`
- **Dimensions / aspect:** 480 × 300 px · 8:5
- **Recommended resolution:** 480 × 300 px
- **Format / transparency / max size:** WEBP · transparency opaque · 50.0 KB max (shipped 12.3 KB)
- **Replacement instructions:** Run node scripts/menu-pictures/shoot.mjs, which takes it again from the running game.
- **License:** Original LOAD OUT game render © Cockney Entertainment — project-owned.
- **Source:** The running game, by scripts/menu-pictures/shoot.mjs.
- **Tags:** `job`

## 5. Controls & buttons (`control`)

| Asset ID | Display name | Status | Priority | Version | Format | Location / target |
|---|---|---|---|---|---|---|
| `control.button.primary-skin` | Primary button 9-slice skin | `planned` | P2 | 0.0.0 | PNG | target `public/assets/ui/button-primary.png` |
| `control.button.action-icons` | Dock action icon strip (5 icons) | `planned` | P2 | 0.0.0 | SVG | target `public/assets/ui/action-icons.svg` |

### `control.button.primary-skin` — Primary button 9-slice skin

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/ui/button-primary.png` (registry path `assets/ui/button-primary.png`)
- **Purpose:** Glossy sunshine-yellow primary call-to-action skin (9-slice) to replace the CSS-only primary buttons.
- **Screens:** `home`, `results`, `modals`, `dialogs`
- **Dimensions / aspect:** Target 1024 × 384 px · 8:3
- **Recommended resolution:** 1024 × 384 px
- **Format / transparency / max size:** PNG · transparency required · 256.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1024×384 PNG at public/assets/ui/button-primary.png; set path "assets/ui/button-primary.png", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Rounded pill button, navy keyline, yellow → orange gradient with top highlight and a chunky bottom lip shadow. Keep the centre flat/tileable and text-safe; transparent outside the pill. Export with 9-slice insets 96, 80, 96, 80 (left, top, right, bottom) and record them here for the integrator. No baked text.
- **Notes:** 9-slice insets (left, top, right, bottom) = 96, 80, 96, 80 px on the 1024×384 master (scaled 0.5 for @1x).
- **Tags:** `control`, `button`, `9-slice`, `ui`

### `control.button.action-icons` — Dock action icon strip (5 icons)

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/ui/action-icons.svg` (registry path `assets/ui/action-icons.svg`)
- **Purpose:** Icons for the five dock actions: Rotate, Tip, Undo, Hint and Strap & Send.
- **Screens:** `gameplay-dock`
- **Dimensions / aspect:** Target 640 × 128 px · 5:1
- **Recommended resolution:** 640 × 128 px
- **Format / transparency / max size:** SVG · transparency required · 80.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 640×128 SVG at public/assets/ui/action-icons.svg; set path "assets/ui/action-icons.svg", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Horizontal 5:1 strip, 128×128 cells in this order: Rotate (circular arrow), Tip (up/down arrows + crate), Undo (curved back arrow), Hint (lightbulb), Strap & Send (ratchet strap + check arrow). Chunky 2-tone icons in navy on cream with a yellow/orange accent, rounded terminals, consistent weight, transparent background, no text.
- **Tags:** `control`, `icon`, `gameplay`, `actions`

## 6. UI panels & frames (`ui`)

| Asset ID | Display name | Status | Priority | Version | Format | Location / target |
|---|---|---|---|---|---|---|
| `ui.panel.dock-frame` | Dock / sheet panel 9-slice frame | `planned` | P3 | 0.0.0 | PNG | target `public/assets/ui/panel-frame.png` |

### `ui.panel.dock-frame` — Dock / sheet panel 9-slice frame

- **Status:** `planned` · **Priority:** P3 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/ui/panel-frame.png` (registry path `assets/ui/panel-frame.png`)
- **Purpose:** Cream rounded panel frame (9-slice) that gives sheets, modals and the dock a crafted, toy-like finish.
- **Screens:** `gameplay-dock`, `home`, `modals`
- **Dimensions / aspect:** Target 1024 × 1024 px · 1:1
- **Recommended resolution:** 1024 × 1024 px
- **Format / transparency / max size:** PNG · transparency required · 300.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1024×1024 PNG at public/assets/ui/panel-frame.png; set path "assets/ui/panel-frame.png", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Cream paper-like panel with a navy keyline, a subtle top highlight and a chunky darker blue bottom lip; decorative corner screws or crate tick marks kept inside the corner slices. Flat/tileable centre so it stretches cleanly; transparent outside the rounded corners. Export with 9-slice insets 96, 96, 96, 96 and record them here. No baked text.
- **Notes:** 9-slice insets (left, top, right, bottom) = 96, 96, 96, 96 px on the 1024×1024 master.
- **Tags:** `ui`, `panel`, `9-slice`, `dock`

## 7. Character art & Gaffer 3D (`character`)

| Asset ID | Display name | Status | Priority | Version | Format | Location / target |
|---|---|---|---|---|---|---|
| `character.gaffer.portrait` | Illustrated Gaffer portrait | `production` | P0 | 2.0.0 | WEBP | `public/assets/characters/gaffer-portrait.webp` |
| `character.gaffer.expressions` | Gaffer reaction expression sheet (6 poses) | `planned` | P0 | 0.0.0 | WEBP | target `public/assets/characters/gaffer-expressions.webp` |
| `character.gaffer.fullbody` | Gaffer full-body render | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/characters/gaffer-fullbody.webp` |
| `model.gaffer` | Gaffer character model (GLB) | `production` | P3 | 2.0.0 | GLB | `src/render/gaffer-rig.glb` |

### `character.gaffer.portrait` — Illustrated Gaffer portrait

- **Status:** `production` · **Priority:** P0 · **Version:** 2.0.0
- **Location / filename:** `public/assets/characters/gaffer-portrait.webp` (registry path `assets/characters/gaffer-portrait.webp`; served from the public root, 190.2 KB)
- **Purpose:** Square Gaffer portrait card for the crew locker, dialogue panels, results and share cards. The current file is a clearly labelled placeholder illustration.
- **Screens:** `crew-locker`, `dialogue`, `results`, `showroom`, `home`
- **Dimensions / aspect:** 1024 × 1024 px · 1:1
- **Recommended resolution:** 1024 × 1024 px
- **Format / transparency / max size:** WEBP · transparency optional · 512.0 KB max (shipped 190.2 KB)
- **Replacement instructions:** Deliver a 1024×1024 (2048×2048 welcome) PNG/WebP. Save as public/assets/characters/gaffer-portrait.webp, update path/format, set status "production" and version "1.0.0", bump manifestVersion, regenerate docs and run tests (guide §5).
- **License:** Original LOAD OUT artwork © Cockney Entertainment.
- **Source:** Approved Gaffer welcome illustration.
- **Creative direction:** Warm, premium 3D-render look at the Gaffer: chunky friendly head-and-shoulders, sunshine-yellow hard hat with CE badge, lime hi-vis jacket, brown moustache and rosy cheeks, bright sky-blue backdrop with soft stage-light bokeh. Keep clear space around the head; NO text or placeholder banner in the final art. Transparent background or the sky backdrop are both fine.
- **Notes:** Optimised transparent WebP.
- **Tags:** `character`, `gaffer`, `portrait`, `webp`

### `character.gaffer.expressions` — Gaffer reaction expression sheet (6 poses)

- **Status:** `planned` · **Priority:** P0 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/characters/gaffer-expressions.webp` (registry path `assets/characters/gaffer-expressions.webp`)
- **Purpose:** Six expressive Gaffer portraits — idle, wave, cheer, point, nod, shrug — for dialogue bubbles, results reactions and reward moments; maps to the runtime reactions in src/render/gaffer-model.ts.
- **Screens:** `dialogue`, `results`, `crew-locker`
- **Dimensions / aspect:** Target 1536 × 1024 px · 3:2
- **Recommended resolution:** 1536 × 1024 px
- **Format / transparency / max size:** WEBP · transparency required · 600.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1536×1024 WEBP at public/assets/characters/gaffer-expressions.webp; set path "assets/characters/gaffer-expressions.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Fallback:** `character.gaffer.portrait` (used when this slot is planned or its file fails to load)
- **Creative direction:** 3 columns × 2 rows, one 512×512 cell per expression in this order: idle, wave, cheer, point, nod, shrug. Must match the final Gaffer portrait and GLB exactly in costume, lighting and framing (yellow CE hard hat, lime hi-vis, brown moustache). Transparent background; keep the head and gesture fully inside each cell; no cell borders, no text.
- **Notes:** Cell order: row 1 = idle, wave, cheer; row 2 = point, nod, shrug. Falls back to the labelled portrait placeholder until delivered.
- **Tags:** `character`, `gaffer`, `expressions`, `sprite-sheet`

### `character.gaffer.fullbody` — Gaffer full-body render

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/characters/gaffer-fullbody.webp` (registry path `assets/characters/gaffer-fullbody.webp`)
- **Purpose:** Full-body Gaffer for the crew locker hero, showroom host and promo layouts.
- **Screens:** `crew-locker`, `showroom`, `promo`, `loading`
- **Dimensions / aspect:** Target 1200 × 1800 px · 2:3
- **Recommended resolution:** 1200 × 1800 px
- **Format / transparency / max size:** WEBP · transparency required · 600.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1200×1800 WEBP at public/assets/characters/gaffer-fullbody.webp; set path "assets/characters/gaffer-fullbody.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Full-body 3D-style render matching the GLB: lime hi-vis jacket with reflective bands, yellow hard hat with CE badge, boots, clipboard in the left hand, a friendly grin. Transparent background, soft optional contact shadow under the boots; no text, no extra props.
- **Tags:** `character`, `gaffer`, `fullbody`

### `model.gaffer` — Gaffer character model (GLB)

- **Status:** `production` · **Priority:** P3 · **Version:** 2.0.0
- **Location / filename:** `src/render/gaffer-rig.glb` (registry path `src/render/gaffer-rig.glb`; bundled by Vite from source, 1.99 MB)
- **Purpose:** Animated crew chief 3D model shown beside the truck during shifts, briefings and results. GafferRig falls back to its procedural model if the GLB cannot load.
- **Screens:** `gameplay-dock`, `briefing`, `results`, `showroom`
- **Format / max size:** GLB · max 4.00 MB · shipped 1.99 MB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** OPTIONAL polish/optimisation only. Deliver a GLB 2.0 with the same required node names, facing +Z, origin at the feet, ≤ 4 MB and ≤ 80k triangles. Replace src/render/gaffer-rig.glb, verify all required nodes exist, bump version + manifestVersion, run typecheck + tests (guide §8).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original icon-matched Blender sculpt, batched for gameplay and retaining the existing expression rig.
- **Notes:** Orange vest and pearl helmet from the LOAD OUT icon, with the crew palette retained. Keep the exact node names in the model spec: GafferRig looks them up by name and silently falls back if any are missing.
- **Tags:** `3d`, `model`, `gaffer`, `glb`, `character`

**3D contract — `model.gaffer`**

| Field | Requirement |
|---|---|
| Physical dimensions | 2.47 W × 3.95 H × 1.49 D game units (X −1.29…+1.18, Y +0.02…+3.97, Z −0.70…+0.79). Feet sit at y ≈ 0.02; the clipboard adds width on the −X side. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward (the Gaffer faces +Z), −X to the character’s right. Units are stylised game units (≈ metres), following Khronos glTF 2.0 §3.4. |
| Scale | 1.0 at export (1 unit = 1 game unit). Runtime scales the root 0.78–0.95; do not bake a global scale or non-uniform node scale. |
| Pivot | Root node "gaffer" at the ground between the feet (y = 0 origin plane, x = 0 centre line). |
| Origin | World/local (0,0,0) = floor between the boots. SceneController sets a truck-side staging mark that clears the gesture and door envelopes; GafferRig yaws toward the camera. |
| Animations | No baked clips (0 animations, 0 skins). GafferRig animates named nodes procedurally: idle bob/breath, talk (mouth + teeth), blink (eye scale.y), wave, cheer, point, nod, shrug and head tracking. |
| Bones | None — rigid node hierarchy (no armature, no skin). |
| Bones / nodes | Required: gaffer, gaffer_body, gaffer_head, gaffer_arm_left, gaffer_arm_right, gaffer_eye_left, gaffer_eye_right, brow_left, brow_right, mouth, teeth. Clipboard stays on the left arm. |
| Materials | Baked vertex palette for body, head and arms. Runtime remaps only vest, seams, reflective strips, helmet shell and rim; navy and blue markings stay unchanged. |
| Collision | None. No physics collider; the Gaffer is non-interactive scenery/character only. Do not add colliders. |
| Attachments | Clipboard: gaffer_clipboard_node under gaffer_arm_left (X ≈ −0.68…−1.29, Y ≈ 0.56…1.29, Z 0.02…0.25). Chest name badge gaffer_badge_name and hard-hat badge gaffer_badge_ce are textured quads; keep those node names and anchors. |
| Loading points | None. The Gaffer is not a cargo carrier; no snap or load points are read. |
| Connection points | None. Only the ground-root anchor at (0,0,0); the head world position is read for subtitle projection via GafferRig.getHeadWorld(). |
| Budget | 76,996 triangles, 16 meshes, 2,090,472 bytes. Within 80k triangle and 2.5 MB targets. |
| Runtime / consumer | src/render/gaffer-model.ts (GafferRig) loads new URL("./gaffer-rig.glb", import.meta.url) through GLTFLoader.parseAsync and falls back to its procedural GafferRig. Registry ID: model.gaffer; assetUrl("model.gaffer") returns the Vite-hashed URL. |
| Textures | Embedded clipboard texture only if present; the face and kit use geometry and vertex colours. |

## 8. Equipment thumbnails (`equipment`)

| Asset ID | Display name | Status | Priority | Version | Format | Location / target |
|---|---|---|---|---|---|---|
| `equipment.thumb.blms-sensor-barrier` | BLMS-style sensor pit barrier | `production` | P2 | 1.0.0 | PNG | `public/assets/blms-kit/images/blms-sensor-barrier.png` |
| `model.equipment.blms-sensor-barrier` | BLMS-style sensor pit barrier | `production` | P2 | 1.0.0 | GLB | `public/assets/blms-kit/models/blms-sensor-barrier.glb` |
| `equipment.thumb.blms-junction` | BLMS junction box | `production` | P2 | 1.0.0 | PNG | `public/assets/blms-kit/images/blms-junction.png` |
| `model.equipment.blms-junction` | BLMS junction box | `production` | P2 | 1.0.0 | GLB | `public/assets/blms-kit/models/blms-junction.glb` |
| `equipment.thumb.blms-controller` | BLMS monitoring controller | `production` | P2 | 1.0.0 | PNG | `public/assets/blms-kit/images/blms-controller.png` |
| `model.equipment.blms-controller` | BLMS monitoring controller | `production` | P2 | 1.0.0 | GLB | `public/assets/blms-kit/models/blms-controller.glb` |
| `equipment.thumb.blms-flightcase` | BLMS transport flightcase | `production` | P2 | 1.0.0 | PNG | `public/assets/blms-kit/images/blms-flightcase.png` |
| `model.equipment.blms-flightcase` | BLMS transport flightcase | `production` | P2 | 1.0.0 | GLB | `public/assets/blms-kit/models/blms-flightcase.glb` |
| `equipment.thumb.touring-sleeper-coach` | Artist sleeper tour coach | `production` | P2 | 1.0.0 | PNG | `public/assets/touring-transport/images/touring-sleeper-coach.png` |
| `model.equipment.touring-sleeper-coach` | Artist sleeper tour coach | `production` | P2 | 1.0.0 | GLB | `public/assets/touring-transport/models/touring-sleeper-coach.glb` |
| `equipment.thumb.touring-sleeper-double-deck` | Double-deck sleeper tour coach | `production` | P2 | 1.0.0 | PNG | `public/assets/touring-transport/images/touring-sleeper-double-deck.png` |
| `model.equipment.touring-sleeper-double-deck` | Double-deck sleeper tour coach | `production` | P2 | 1.0.0 | GLB | `public/assets/touring-transport/models/touring-sleeper-double-deck.glb` |
| `equipment.thumb.touring-loading-bay` | Marked equipment loading bay | `production` | P2 | 1.0.0 | PNG | `public/assets/touring-transport/images/touring-loading-bay.png` |
| `model.equipment.touring-loading-bay` | Marked equipment loading bay | `production` | P2 | 1.0.0 | GLB | `public/assets/touring-transport/models/touring-loading-bay.glb` |
| `equipment.thumb.entry-lineup-gate` | Festival line-up gate | `production` | P2 | 1.1.0 | PNG | `public/assets/festival-entrance-kit/images/entry-lineup-gate.png` |
| `model.equipment.entry-lineup-gate` | Festival line-up gate | `production` | P2 | 1.1.0 | GLB | `public/assets/festival-entrance-kit/models/entry-lineup-gate.glb` |
| `equipment.thumb.entry-turnstile` | Festival turnstile gate | `production` | P2 | 1.1.0 | PNG | `public/assets/festival-entrance-kit/images/entry-turnstile.png` |
| `model.equipment.entry-turnstile` | Festival turnstile gate | `production` | P2 | 1.1.0 | GLB | `public/assets/festival-entrance-kit/models/entry-turnstile.glb` |
| `equipment.thumb.fair-ferris-wheel` | Fairground big wheel | `production` | P2 | 1.0.0 | PNG | `public/assets/festival-entrance-kit/images/fair-ferris-wheel.png` |
| `model.equipment.fair-ferris-wheel` | Fairground big wheel | `production` | P2 | 1.0.0 | GLB | `public/assets/festival-entrance-kit/models/fair-ferris-wheel.glb` |
| `equipment.thumb.fair-dodgems` | Fairground dodgems | `production` | P2 | 1.0.0 | PNG | `public/assets/festival-entrance-kit/images/fair-dodgems.png` |
| `model.equipment.fair-dodgems` | Fairground dodgems | `production` | P2 | 1.0.0 | GLB | `public/assets/festival-entrance-kit/models/fair-dodgems.glb` |
| `equipment.thumb.security-crew` | Festival security crew pair | `production` | P2 | 1.0.0 | PNG | `public/assets/security-kit/images/security-crew.png` |
| `model.equipment.security-crew` | Festival security crew pair | `production` | P2 | 1.0.0 | GLB | `public/assets/security-kit/models/security-crew.glb` |
| `equipment.thumb.security-checkin-desk` | Security check-in desk | `production` | P2 | 1.0.0 | PNG | `public/assets/security-kit/images/security-checkin-desk.png` |
| `model.equipment.security-checkin-desk` | Security check-in desk | `production` | P2 | 1.0.0 | GLB | `public/assets/security-kit/models/security-checkin-desk.glb` |
| `equipment.thumb.security-radio-case` | Security pass and radio case | `production` | P2 | 1.0.0 | PNG | `public/assets/security-kit/images/security-radio-case.png` |
| `model.equipment.security-radio-case` | Security pass and radio case | `production` | P2 | 1.0.0 | GLB | `public/assets/security-kit/models/security-radio-case.glb` |
| `equipment.thumb.mojo-high-fence` | Clear high fence | `production` | P2 | 1.0.0 | PNG | `public/assets/mojo-special/images/mojo-high-fence.png` |
| `model.equipment.mojo-high-fence` | Clear high fence | `production` | P2 | 1.0.0 | GLB | `public/assets/mojo-special/models/mojo-high-fence.glb` |
| `equipment.thumb.mojo-sight-screen` | Barrier sight screen section | `production` | P2 | 1.0.0 | PNG | `public/assets/mojo-special/images/mojo-sight-screen.png` |
| `model.equipment.mojo-sight-screen` | Barrier sight screen section | `production` | P2 | 1.0.0 | GLB | `public/assets/mojo-special/models/mojo-sight-screen.glb` |
| `equipment.thumb.mojo-security-walkway` | Continuous security walkway | `production` | P2 | 1.0.0 | PNG | `public/assets/mojo-special/images/mojo-security-walkway.png` |
| `model.equipment.mojo-security-walkway` | Continuous security walkway | `production` | P2 | 1.0.0 | GLB | `public/assets/mojo-special/models/mojo-security-walkway.glb` |
| `equipment.thumb.mojo-serving-front` | Modular serving bar front | `production` | P2 | 1.0.0 | PNG | `public/assets/mojo-special/images/mojo-serving-front.png` |
| `model.equipment.mojo-serving-front` | Modular serving bar front | `production` | P2 | 1.0.0 | GLB | `public/assets/mojo-special/models/mojo-serving-front.glb` |
| `equipment.thumb.mojo-serving-corner` | Hinged serving corner | `production` | P2 | 1.0.0 | PNG | `public/assets/mojo-special/images/mojo-serving-corner.png` |
| `model.equipment.mojo-serving-corner` | Hinged serving corner | `production` | P2 | 1.0.0 | GLB | `public/assets/mojo-special/models/mojo-serving-corner.glb` |
| `equipment.thumb.cleaning-litter-bin` | Event litter bin | `production` | P2 | 1.0.0 | PNG | `public/assets/cleaning-kit/images/cleaning-litter-bin.png` |
| `model.equipment.cleaning-litter-bin` | Event litter bin | `production` | P2 | 1.0.0 | GLB | `public/assets/cleaning-kit/models/cleaning-litter-bin.glb` |
| `equipment.thumb.cleaning-wheelie-bin` | Wheelie bin | `production` | P2 | 1.0.0 | PNG | `public/assets/cleaning-kit/images/cleaning-wheelie-bin.png` |
| `model.equipment.cleaning-wheelie-bin` | Wheelie bin | `production` | P2 | 1.0.0 | GLB | `public/assets/cleaning-kit/models/cleaning-wheelie-bin.glb` |
| `equipment.thumb.cleaning-skip` | Open steel waste skip | `production` | P2 | 1.0.0 | PNG | `public/assets/cleaning-kit/images/cleaning-skip.png` |
| `model.equipment.cleaning-skip` | Open steel waste skip | `production` | P2 | 1.0.0 | GLB | `public/assets/cleaning-kit/models/cleaning-skip.glb` |
| `equipment.thumb.cleaning-cart` | Cleaning trolley and litter-picker kit | `production` | P2 | 1.0.0 | PNG | `public/assets/cleaning-kit/images/cleaning-cart.png` |
| `model.equipment.cleaning-cart` | Cleaning trolley and litter-picker kit | `production` | P2 | 1.0.0 | GLB | `public/assets/cleaning-kit/models/cleaning-cart.glb` |
| `equipment.thumb.medical-tent` | Medical welfare tent | `production` | P2 | 1.0.0 | PNG | `public/assets/medical-kit/images/medical-tent.png` |
| `model.equipment.medical-tent` | Medical welfare tent | `production` | P2 | 1.0.0 | GLB | `public/assets/medical-kit/models/medical-tent.glb` |
| `equipment.thumb.medical-crew` | Medical crew pair | `production` | P2 | 1.0.0 | PNG | `public/assets/medical-kit/images/medical-crew.png` |
| `model.equipment.medical-crew` | Medical crew pair | `production` | P2 | 1.0.0 | GLB | `public/assets/medical-kit/models/medical-crew.glb` |
| `equipment.thumb.medical-ambulance` | Medical support ambulance | `production` | P2 | 1.0.0 | PNG | `public/assets/medical-kit/images/medical-ambulance.png` |
| `model.equipment.medical-ambulance` | Medical support ambulance | `production` | P2 | 1.0.0 | GLB | `public/assets/medical-kit/models/medical-ambulance.glb` |
| `equipment.thumb.prolight-mirror-ball` | Mirror ball & scenic goalpost | `production` | P2 | 1.0.0 | PNG | `public/assets/prolight-kit/images/prolight-mirror-ball.png` |
| `model.equipment.prolight-mirror-ball` | Mirror ball & scenic goalpost | `production` | P2 | 1.0.0 | GLB | `public/assets/prolight-kit/models/prolight-mirror-ball.glb` |
| `equipment.thumb.prolight-pinspot` | Focused pinspot | `production` | P2 | 1.0.0 | PNG | `public/assets/prolight-kit/images/prolight-pinspot.png` |
| `model.equipment.prolight-pinspot` | Focused pinspot | `production` | P2 | 1.0.0 | GLB | `public/assets/prolight-kit/models/prolight-pinspot.glb` |
| `equipment.thumb.prolight-led-starcloth` | LED starcloth & support frame | `production` | P2 | 1.0.0 | PNG | `public/assets/prolight-kit/images/prolight-led-starcloth.png` |
| `model.equipment.prolight-led-starcloth` | LED starcloth & support frame | `production` | P2 | 1.0.0 | GLB | `public/assets/prolight-kit/models/prolight-led-starcloth.glb` |
| `equipment.thumb.prolight-uv-bar` | UV effect bar | `production` | P2 | 1.0.0 | PNG | `public/assets/prolight-kit/images/prolight-uv-bar.png` |
| `model.equipment.prolight-uv-bar` | UV effect bar | `production` | P2 | 1.0.0 | GLB | `public/assets/prolight-kit/models/prolight-uv-bar.glb` |
| `equipment.thumb.prolight-gobo-projector` | Gobo image projector | `production` | P2 | 1.0.0 | PNG | `public/assets/prolight-kit/images/prolight-gobo-projector.png` |
| `model.equipment.prolight-gobo-projector` | Gobo image projector | `production` | P2 | 1.0.0 | GLB | `public/assets/prolight-kit/models/prolight-gobo-projector.glb` |
| `equipment.thumb.prolight-battery-uplight` | Battery uplight | `production` | P2 | 1.0.0 | PNG | `public/assets/prolight-kit/images/prolight-battery-uplight.png` |
| `model.equipment.prolight-battery-uplight` | Battery uplight | `production` | P2 | 1.0.0 | GLB | `public/assets/prolight-kit/models/prolight-battery-uplight.glb` |
| `equipment.thumb.prolight-led-tape` | LED tape & scenic channel panel | `production` | P2 | 1.0.0 | PNG | `public/assets/prolight-kit/images/prolight-led-tape.png` |
| `model.equipment.prolight-led-tape` | LED tape & scenic channel panel | `production` | P2 | 1.0.0 | GLB | `public/assets/prolight-kit/models/prolight-led-tape.glb` |
| `equipment.thumb.prolight-confetti-unit` | Confetti visual-effects unit | `production` | P2 | 1.0.0 | PNG | `public/assets/prolight-kit/images/prolight-confetti-unit.png` |
| `model.equipment.prolight-confetti-unit` | Confetti visual-effects unit | `production` | P2 | 1.0.0 | GLB | `public/assets/prolight-kit/models/prolight-confetti-unit.glb` |
| `equipment.thumb.prolight-co2-plume` | CO₂-style visual plume unit | `production` | P2 | 1.0.0 | PNG | `public/assets/prolight-kit/images/prolight-co2-plume.png` |
| `model.equipment.prolight-co2-plume` | CO₂-style visual plume unit | `production` | P2 | 1.0.0 | GLB | `public/assets/prolight-kit/models/prolight-co2-plume.glb` |
| `equipment.thumb.pit-straight-1m` | 1m aluminium pit barrier | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-straight-1m.png` |
| `model.equipment.pit-straight-1m` | 1m aluminium pit barrier | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-straight-1m.glb` |
| `equipment.thumb.pit-angle-45` | 45° aluminium pit barrier | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-angle-45.png` |
| `model.equipment.pit-angle-45` | 45° aluminium pit barrier | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-angle-45.glb` |
| `equipment.thumb.pit-angle-22p5` | 22.5° aluminium pit barrier | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-angle-22p5.png` |
| `model.equipment.pit-angle-22p5` | 22.5° aluminium pit barrier | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-angle-22p5.glb` |
| `equipment.thumb.pit-angle-11p25` | 11.25° aluminium pit barrier | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-angle-11p25.png` |
| `model.equipment.pit-angle-11p25` | 11.25° aluminium pit barrier | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-angle-11p25.glb` |
| `equipment.thumb.pit-angle-5p63` | 5.63° aluminium pit barrier | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-angle-5p63.png` |
| `model.equipment.pit-angle-5p63` | 5.63° aluminium pit barrier | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-angle-5p63.glb` |
| `equipment.thumb.pit-reverse-angle` | Reverse angle aluminium pit barrier | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-reverse-angle.png` |
| `model.equipment.pit-reverse-angle` | Reverse angle aluminium pit barrier | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-reverse-angle.glb` |
| `equipment.thumb.pit-flexible` | Flexi aluminium pit barrier | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-flexible.png` |
| `model.equipment.pit-flexible` | Flexi aluminium pit barrier | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-flexible.glb` |
| `equipment.thumb.pit-gate-1m` | Single front-of-stage gate | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-gate-1m.png` |
| `equipment.thumb.pit-cable-gate` | Cable-entry pit gate | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-cable-gate.png` |
| `model.equipment.pit-gate-1m` | Single front-of-stage gate | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-gate-1m.glb` |
| `model.equipment.pit-cable-gate` | Cable-entry pit gate | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-cable-gate.glb` |
| `equipment.thumb.pit-snake-gate` | Snake gate pit section | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-snake-gate.png` |
| `model.equipment.pit-snake-gate` | Snake gate pit section | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-snake-gate.glb` |
| `equipment.thumb.pit-gate-2m` | 2m front-of-stage gate | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-gate-2m.png` |
| `model.equipment.pit-gate-2m` | 2m front-of-stage gate | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-gate-2m.glb` |
| `equipment.thumb.pit-end-left` | Stage-left pit end piece | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-end-left.png` |
| `model.equipment.pit-end-left` | Stage-left pit end piece | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-end-left.glb` |
| `equipment.thumb.pit-end-right` | Stage-right pit end piece | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-end-right.png` |
| `model.equipment.pit-end-right` | Stage-right pit end piece | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-end-right.glb` |
| `equipment.thumb.pit-folded` | Folded aluminium pit barrier | `production` | P2 | 1.1.0 | PNG | `public/assets/blueprint-kit/images/pit-folded.png` |
| `model.equipment.pit-folded` | Folded aluminium pit barrier | `production` | P2 | 1.1.0 | GLB | `public/assets/blueprint-kit/models/pit-folded.glb` |
| `equipment.thumb.pit-dolly-empty` | Empty pit transport dolly | `production` | P2 | 1.1.0 | PNG | `public/assets/blueprint-kit/images/pit-dolly-empty.png` |
| `model.equipment.pit-dolly-empty` | Empty pit transport dolly | `production` | P2 | 1.1.0 | GLB | `public/assets/blueprint-kit/models/pit-dolly-empty.glb` |
| `equipment.thumb.pit-dolly-loaded` | Loaded dolly · nine folded pit barriers | `production` | P2 | 1.1.0 | PNG | `public/assets/blueprint-kit/images/pit-dolly-loaded.png` |
| `model.equipment.pit-dolly-loaded` | Loaded dolly · nine folded pit barriers | `production` | P2 | 1.1.0 | GLB | `public/assets/blueprint-kit/models/pit-dolly-loaded.glb` |
| `equipment.thumb.queue-belt-chrome-black` | Chrome queue belt run · black | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/queue-belt-chrome-black.png` |
| `model.equipment.queue-belt-chrome-black` | Chrome queue belt run · black | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/queue-belt-chrome-black.glb` |
| `equipment.thumb.queue-belt-chrome-red` | Chrome queue belt run · red | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/queue-belt-chrome-red.png` |
| `model.equipment.queue-belt-chrome-red` | Chrome queue belt run · red | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/queue-belt-chrome-red.glb` |
| `equipment.thumb.steelshield-panel-high` | SteelShield-style high panel | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/steelshield-panel-high.png` |
| `model.equipment.steelshield-panel-high` | SteelShield-style high panel | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/steelshield-panel-high.glb` |
| `equipment.thumb.steelshield-panel-low` | SteelShield-style low panel | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/steelshield-panel-low.png` |
| `model.equipment.steelshield-panel-low` | SteelShield-style low panel | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/steelshield-panel-low.glb` |
| `equipment.thumb.steelshield-pedestrian-gate` | SteelShield-style pedestrian gate | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/steelshield-pedestrian-gate.png` |
| `model.equipment.steelshield-pedestrian-gate` | SteelShield-style pedestrian gate | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/steelshield-pedestrian-gate.glb` |
| `equipment.thumb.steelshield-vehicle-gate` | SteelShield-style vehicle gate | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/steelshield-vehicle-gate.png` |
| `model.equipment.steelshield-vehicle-gate` | SteelShield-style vehicle gate | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/steelshield-vehicle-gate.glb` |
| `equipment.thumb.mojo-transport-stillage` | Stage barrier transport stillage | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/mojo-transport-stillage.png` |
| `model.equipment.mojo-transport-stillage` | Stage barrier transport stillage | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/mojo-transport-stillage.glb` |
| `equipment.thumb.steelshield-transport-stillage` | SteelShield transport stillage | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/steelshield-transport-stillage.png` |
| `model.equipment.steelshield-transport-stillage` | SteelShield transport stillage | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/steelshield-transport-stillage.glb` |
| `equipment.thumb.stage-hardware-tin` | Green hardware ammo tin | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/stage-hardware-tin.png` |
| `model.equipment.stage-hardware-tin` | Green hardware ammo tin | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/stage-hardware-tin.glb` |
| `equipment.thumb.steeldeck_4x2` | Steeldeck 4 × 2 thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/steeldeck_4x2.png` |
| `equipment.thumb.flight_small` | Small Flight Case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/flight_small.png` |
| `equipment.thumb.ratchet_strap` | Ratchet Strap Bag thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/ratchet_strap.png` |
| `equipment.thumb.flight_medium` | Medium Flight Case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/flight_medium.png` |
| `equipment.thumb.deck_legs_short` | Deck Legs — Short thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/deck_legs_short.png` |
| `equipment.thumb.steeldeck_4x4` | Steeldeck 4 × 4 thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/steeldeck_4x4.png` |
| `equipment.thumb.deck_legs_long` | Deck Legs — Long thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/deck_legs_long.png` |
| `equipment.thumb.steeldeck_8x2` | Steeldeck 8 × 2 thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/steeldeck_8x2.png` |
| `equipment.thumb.pa_speaker` | PA Speaker thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/pa_speaker.png` |
| `equipment.thumb.cable_trunk` | Cable Trunk thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/cable_trunk.png` |
| `equipment.thumb.touring_rack` | Touring Rack on Castors thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/touring_rack.png` |
| `equipment.thumb.led_dolly` | LED Panel Dolly thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/led_dolly.png` |
| `equipment.thumb.base_plate_dolly` | Base Plate Dolly thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/base_plate_dolly.png` |
| `equipment.thumb.cargo-pipe-drape-pole-case` | Wheeled Pole Case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/cargo-pipe-drape-pole-case.png` |
| `equipment.thumb.cargo-pipe-drape-bag` | Zipped Drape Bag thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/cargo-pipe-drape-bag.png` |
| `equipment.thumb.cargo-pipe-drape-base-trolley` | Two-Base Trolley thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/cargo-pipe-drape-base-trolley.png` |
| `equipment.thumb.flight_large` | Large Flight Case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/flight_large.png` |
| `equipment.thumb.subwoofer` | Subwoofer thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/subwoofer.png` |
| `equipment.thumb.pallet` | UK Timber Pallet | `production` | P2 | 2.0.0 | PNG | `public/assets/festival-kit/images/pallet.png` |
| `equipment.thumb.steeldeck_8x4` | Steeldeck 8 × 4 thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/steeldeck_8x4.png` |
| `equipment.thumb.pipe_drape` | Pipe & Drape Bundle thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/pipe_drape.png` |
| `equipment.thumb.lighting_case` | Lighting Case — Fragile thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/lighting_case.png` |
| `equipment.thumb.truss_short` | Truss — 2 m thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/truss_short.png` |
| `equipment.thumb.pedestrian_barrier` | Pedestrian Barrier thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/pedestrian_barrier.png` |
| `equipment.thumb.cable_ramp` | Cable Ramp thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/cable_ramp.png` |
| `equipment.thumb.cable-ramp-pallet` | Pallet · 8 cable ramps | `production` | P2 | 1.0.0 | PNG | `public/assets/festival-kit/images/cable-ramp-pallet.png` |
| `model.equipment.cable-ramp-pallet` | Pallet · 8 cable ramps | `production` | P2 | 1.0.0 | GLB | `public/assets/festival-kit/models/cable-ramp-pallet.glb` |
| `model.equipment.pallet-steel` | Steel Slatted Pallet | `production` | P2 | 1.0.0 | GLB | `public/assets/festival-kit/models/pallet-steel.glb` |
| `equipment.thumb.pallet-steel` | Steel Slatted Pallet | `production` | P2 | 1.0.0 | PNG | `public/assets/festival-kit/images/pallet-steel.png` |
| `model.equipment.pallet-euro` | Euro Timber Pallet | `production` | P2 | 1.0.0 | GLB | `public/assets/festival-kit/models/pallet-euro.glb` |
| `equipment.thumb.pallet-euro` | Euro Timber Pallet | `production` | P2 | 1.0.0 | PNG | `public/assets/festival-kit/images/pallet-euro.png` |
| `model.equipment.pallet` | UK Timber Pallet | `production` | P2 | 2.0.0 | GLB | `public/assets/festival-kit/models/pallet.glb` |
| `equipment.thumb.moving_head_case` | Moving-Head Case — Fragile thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/moving_head_case.png` |
| `equipment.thumb.truss_long` | Truss — 4 m thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/truss_long.png` |
| `equipment.thumb.equipment_crate` | Equipment Crate thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/equipment_crate.png` |
| `equipment.thumb.line_array_dolly` | Line-Array Speaker Dolly thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/line_array_dolly.png` |
| `equipment.thumb.stillage` | Blue Stillage thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/stillage.png` |
| `equipment.thumb.furniture_stack` | Stacked Event Chairs thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/furniture_stack.png` |
| `equipment.thumb.heras_fence` | Heras Fence Panel thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/heras_fence.png` |
| `equipment.thumb.fence_foot` | Heras Fence Foot thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/fence_foot.png` |
| `equipment.thumb.scaffold_tubes` | Scaffold Tube Bundle thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/scaffold_tubes.png` |
| `equipment.thumb.alideck_4x4` | Alideck 4 × 4 thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/alideck_4x4.png` |
| `equipment.thumb.alideck_4x2` | Alideck 4 × 2 thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/alideck_4x2.png` |
| `equipment.thumb.alideck_8x4` | Alideck 8 × 4 thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/alideck_8x4.png` |
| `equipment.thumb.alideck_8x2` | Alideck 8 × 2 thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/alideck_8x2.png` |
| `equipment.thumb.flight_wheeled` | Wheeled Flight Case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/flight_wheeled.png` |
| `equipment.thumb.ladder_step` | Folding Stepladder thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/ladder_step.png` |
| `equipment.thumb.ladder_extension` | Extension Ladder thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/ladder_extension.png` |
| `equipment.thumb.truss_1m` | Truss — 1 m thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/truss_1m.png` |
| `equipment.thumb.truss_3m` | Truss — 3 m thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/truss_3m.png` |
| `equipment.thumb.truss_corner` | Truss — 90° Corner thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/truss_corner.png` |
| `equipment.thumb.cdj_case` | CDJ Flight Case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/cdj_case.png` |
| `equipment.thumb.laptop_case` | Laptop Case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/laptop_case.png` |
| `equipment.thumb.speaker_stand_bag` | Speaker Stand Bag thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/speaker_stand_bag.png` |
| `equipment.thumb.scenic_flat_tall` | Scenic Flat — 8 × 4 ft thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/scenic_flat_tall.png` |
| `equipment.thumb.scenic_flat_half` | Scenic Flat — 4 × 4 ft thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/scenic_flat_half.png` |
| `equipment.thumb.tv_case` | TV Screen Flight Case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/tv_case.png` |
| `equipment.thumb.weight_skate` | Weight Skate XL — 20 Stage Weights thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/weight_skate.png` |
| `equipment.thumb.pedestrian-barrier-stillage` | pedestrian barrier stillage thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/pedestrian-barrier-stillage.png` |
| `equipment.thumb.heras-stillage` | heras stillage thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/heras-stillage.png` |
| `equipment.thumb.foh-lighting-desk-case` | foh lighting desk case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/foh-lighting-desk-case.png` |
| `equipment.thumb.foh-sound-desk-case` | foh sound desk case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/foh-sound-desk-case.png` |
| `equipment.thumb.dj-turntable-case` | dj turntable case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/dj-turntable-case.png` |
| `equipment.thumb.dj-mixer-case` | dj mixer case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/dj-mixer-case.png` |
| `equipment.thumb.festoon-reel-loaded` | Packed festoon reel thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/festoon-reel-loaded.png` |
| `equipment.thumb.festoon-spares-case` | Festoon spare lamp case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/festoon-spares-case.png` |
| `equipment.thumb.festival-stillage` | Scaffold transport stillage thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/festival-stillage.png` |
| `equipment.thumb.band-drum-case` | Bass drum road case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/band-drum-case.png` |
| `equipment.thumb.band-tom-case` | Tom & snare flight case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/band-tom-case.png` |
| `equipment.thumb.band-hardware-case` | Drum hardware trunk thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/band-hardware-case.png` |
| `equipment.thumb.band-cymbal-case` | Cymbal road case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/band-cymbal-case.png` |
| `equipment.thumb.band-guitar-case` | Guitar flight case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/band-guitar-case.png` |
| `equipment.thumb.band-bass-case` | Bass guitar flight case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/band-bass-case.png` |
| `equipment.thumb.band-amp-case` | Guitar combo flight case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/band-amp-case.png` |
| `equipment.thumb.band-bass-amp-case` | Bass stack flight case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/band-bass-amp-case.png` |
| `equipment.thumb.band-keyboard-case` | Keyboard flight case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/band-keyboard-case.png` |
| `equipment.thumb.band-mic-case` | Microphone & stand trunk thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/band-mic-case.png` |
| `equipment.thumb.band-pedal-case` | Pedal / DI case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/band-pedal-case.png` |
| `equipment.thumb.band-wedge-case` | Monitor flight case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/band-wedge-case.png` |
| `equipment.thumb.seating-folded-chair` | Folding chair (folded) thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/seating-folded-chair.png` |
| `equipment.thumb.seating-vip-folded-chair` | VIP chair (folded) thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/seating-vip-folded-chair.png` |
| `equipment.thumb.seating-chair-trolley-empty` | Empty chair trolley thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/seating-chair-trolley-empty.png` |
| `equipment.thumb.seating-chair-trolley-loaded` | Trolley · 24 folding chairs thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/seating-chair-trolley-loaded.png` |
| `equipment.thumb.seating-vip-trolley-loaded` | Trolley · 24 VIP chairs thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/seating-vip-trolley-loaded.png` |
| `equipment.thumb.seating-grandstand-seat-stillage` | Stillage · 24 tip-up seats thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/seating-grandstand-seat-stillage.png` |
| `equipment.thumb.seating-grandstand-tier-pack` | Carrier · 3 tier modules thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/seating-grandstand-tier-pack.png` |
| `equipment.thumb.flooring-pallet-empty` | Empty flooring pallet thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/flooring-pallet-empty.png` |
| `equipment.thumb.flooring-pedestrian-pallet-loaded` | Pallet · 8 white sheets thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/flooring-pedestrian-pallet-loaded.png` |
| `equipment.thumb.flooring-heavy-pallet-loaded` | Pallet · 5 trackway mats thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/flooring-heavy-pallet-loaded.png` |
| `equipment.thumb.flooring-pedestrian-ramp-stack` | Stack · 2 pedestrian ramps thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/flooring-pedestrian-ramp-stack.png` |
| `equipment.thumb.flooring-heavy-ramp-stack` | Stack · 2 heavy ramps thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/flooring-heavy-ramp-stack.png` |
| `equipment.thumb.power-cable-reel` | Cable reel thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/power-cable-reel.png` |
| `equipment.thumb.power-cable-basket-loaded` | Loaded power cable basket thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/power-cable-basket-loaded.png` |
| `equipment.thumb.led-stack-hardware-stillage` | LED ground support stillage | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/led-stack-hardware-stillage.png` |
| `equipment.thumb.led-flying-hardware-case` | LED flying hardware flight case | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/led-flying-hardware-case.png` |
| `equipment.thumb.rig-motor-compact-case` | Compact chain motor flight case | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/rig-motor-compact-case.png` |
| `equipment.thumb.rig-motor-standard-case` | Standard chain motor flight case | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/rig-motor-standard-case.png` |
| `equipment.thumb.rig-motor-heavy-case` | Large touring chain motor flight case | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/rig-motor-heavy-case.png` |
| `equipment.thumb.rig-truss-hardware-case` | Truss hardware flightcase | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/rig-truss-hardware-case.png` |
| `equipment.thumb.audio-microphone-case` | Microphone flightcase | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/audio-microphone-case.png` |
| `equipment.thumb.control-audio-rack` | Audio control flight rack | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/control-audio-rack.png` |
| `equipment.thumb.control-lighting-rack` | Lighting & motor control flight rack | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/control-lighting-rack.png` |
| `equipment.thumb.control-video-rack` | Video control flight rack | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/control-video-rack.png` |
| `equipment.thumb.wireless-performer-case` | Wireless performer microphone case | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/wireless-performer-case.png` |
| `equipment.thumb.wireless-aerial-case` | RF paddle aerial twin case | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/wireless-aerial-case.png` |
| `equipment.thumb.wireless-iem-case` | In-ear monitor flightcase | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/wireless-iem-case.png` |
| `equipment.thumb.comms-radio-case` | Crew radio and charger case | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/comms-radio-case.png` |
| `equipment.thumb.comms-intercom-case` | Crew intercom flightcase | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/comms-intercom-case.png` |
| `equipment.thumb.signal-audio-trunk` | Audio signal cable trunk | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/signal-audio-trunk.png` |
| `equipment.thumb.signal-lighting-trunk` | Lighting cable trunk | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/signal-lighting-trunk.png` |
| `equipment.thumb.signal-video-trunk` | Video & network cable trunk | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/signal-video-trunk.png` |
| `equipment.thumb.rig-sling-trunk` | Sling and safety bond trunk | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/rig-sling-trunk.png` |
| `equipment.thumb.rig-lifting-hardware-case` | Lifting hardware flightcase | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/rig-lifting-hardware-case.png` |
| `equipment.thumb.rig-motor-accessory-case` | Motor accessory flightcase | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/rig-motor-accessory-case.png` |
| `equipment.thumb.v3-protective-case-small` | Compact protective hard case thumbnail | `production` | P2 | 1.0.0 | PNG | `public/assets/festival-kit/images/v3-protective-case-small.png` |
| `equipment.thumb.v3-protective-case-roller` | Protective carry-on roller case thumbnail | `production` | P2 | 1.0.0 | PNG | `public/assets/festival-kit/images/v3-protective-case-roller.png` |
| `equipment.thumb.v3-protective-case-large` | Large protective touring roller case thumbnail | `production` | P2 | 1.0.0 | PNG | `public/assets/festival-kit/images/v3-protective-case-large.png` |
| `equipment.thumb.v3-engineer-mobile-case` | Engineer mobile five-drawer flightcase thumbnail | `production` | P2 | 1.0.0 | PNG | `public/assets/festival-kit/images/v3-engineer-mobile-case.png` |
| `equipment.thumb.v3-light-hybrid-twin-case` | Hybrid fixture twin flightcase thumbnail | `production` | P2 | 1.0.0 | PNG | `public/assets/festival-kit/images/v3-light-hybrid-twin-case.png` |
| `equipment.thumb.v3-light-wash-quad-case` | Four pixel-wash fixture flightcase thumbnail | `production` | P2 | 1.0.0 | PNG | `public/assets/festival-kit/images/v3-light-wash-quad-case.png` |
| `equipment.thumb.v3-light-outdoor-single-case` | Heavy profile single flightcase thumbnail | `production` | P2 | 1.0.0 | PNG | `public/assets/festival-kit/images/v3-light-outdoor-single-case.png` |
| `equipment.thumb.v3-light-batten-triple-case` | Triple LED batten flightcase thumbnail | `production` | P2 | 1.0.0 | PNG | `public/assets/festival-kit/images/v3-light-batten-triple-case.png` |
| `equipment.thumb.v3-combination-ladder` | Three-section aluminium combination ladder · packed thumbnail | `production` | P2 | 1.0.0 | PNG | `public/assets/festival-kit/images/v3-combination-ladder.png` |
| `equipment.thumb.room-banquet-table` | Round banquet table | `production` | P2 | 1.0.0 | SVG | `public/assets/blueprint-kit/images/room-banquet-table.svg` |
| `equipment.thumb.room-dancefloor-panel` | Modular oak dancefloor panel | `production` | P2 | 1.0.0 | SVG | `public/assets/blueprint-kit/images/room-dancefloor-panel.svg` |
| `equipment.thumb.room-trestle-table` | Folding trestle table | `production` | P2 | 1.0.0 | SVG | `public/assets/blueprint-kit/images/room-trestle-table.svg` |
| `equipment.thumb.room-poseur-table` | Bar-height poseur table | `production` | P2 | 1.0.0 | SVG | `public/assets/blueprint-kit/images/room-poseur-table.svg` |
| `equipment.thumb.room-buffet-table` | Dressed buffet table | `production` | P2 | 1.0.0 | SVG | `public/assets/blueprint-kit/images/room-buffet-table.svg` |
| `equipment.thumb.room-stage-riser` | Raised DJ stage | `production` | P2 | 1.0.0 | SVG | `public/assets/blueprint-kit/images/room-stage-riser.svg` |
| `equipment.thumb.room-laser-stand` | Show effects tower | `production` | P2 | 1.0.0 | SVG | `public/assets/blueprint-kit/images/room-laser-stand.svg` |
| `equipment.thumb.room-dj-console` | DJ console | `production` | P2 | 1.0.0 | SVG | `public/assets/blueprint-kit/images/room-dj-console.svg` |
| `equipment.thumb.room-horn-sub` | Old-school horn-loaded bass bin | `production` | P2 | 1.0.0 | SVG | `public/assets/blueprint-kit/images/room-horn-sub.svg` |
| `equipment.thumb.room-horn-top` | Old-school mid/high cabinet | `production` | P2 | 1.0.0 | SVG | `public/assets/blueprint-kit/images/room-horn-top.svg` |
| `equipment.thumb.room-laser-fixture` | Show laser fixture | `production` | P2 | 1.0.0 | SVG | `public/assets/blueprint-kit/images/room-laser-fixture.svg` |
| `equipment.package.set-headline` | Outdoor headline stage assembled preview | `production` | P2 | 1.0.0 | WEBP | `public/assets/creative-packages/set-headline.webp` |
| `equipment.package.set-arena` | Indoor headline stage assembled preview | `production` | P2 | 1.0.0 | WEBP | `public/assets/creative-packages/set-arena.webp` |
| `equipment.package.set-scaffold-platform` | System scaffold stage platform assembled preview | `production` | P2 | 1.0.0 | WEBP | `public/assets/creative-packages/set-scaffold-platform.webp` |
| `equipment.package.set-lounge` | Live lounge stage and AV assembled preview | `production` | P2 | 1.0.0 | WEBP | `public/assets/creative-packages/set-lounge.webp` |
| `equipment.package.set-production` | Headline production system assembled preview | `production` | P2 | 1.0.0 | WEBP | `public/assets/creative-packages/set-production.webp` |
| `equipment.package.set-pa-screens` | Headline PA and screens assembled preview | `production` | P2 | 1.0.0 | WEBP | `public/assets/creative-packages/set-pa-screens.webp` |
| `equipment.package.set-backline` | Full band backline assembled preview | `production` | P2 | 1.0.0 | WEBP | `public/assets/creative-packages/set-backline.webp` |
| `equipment.package.set-seats` | Seating bank assembled preview | `production` | P2 | 1.0.0 | WEBP | `public/assets/creative-packages/set-seats.webp` |
| `equipment.package.set-expo` | Shell scheme stand assembled preview | `production` | P2 | 1.0.0 | WEBP | `public/assets/creative-packages/set-expo.webp` |
| `equipment.package.set-expo-drape` | Pipe and drape AV stand assembled preview | `production` | P2 | 1.0.0 | WEBP | `public/assets/creative-packages/set-expo-drape.webp` |
| `equipment.package.set-expo-island` | Open island AV stand assembled preview | `production` | P2 | 1.0.0 | WEBP | `public/assets/creative-packages/set-expo-island.webp` |
| `equipment.package.set-indoor-power` | Indoor house distribution assembled preview | `production` | P2 | 1.0.0 | WEBP | `public/assets/creative-packages/set-indoor-power.webp` |
| `equipment.package.set-power` | Generator and distribution assembled preview | `production` | P2 | 1.0.0 | WEBP | `public/assets/creative-packages/set-power.webp` |
| `equipment.package.set-pit` | Front-of-stage barrier bank assembled preview | `production` | P2 | 1.0.0 | WEBP | `public/assets/creative-packages/set-pit.webp` |
| `equipment.thumb.pit-mega-exit` | Mega Exit emergency vehicle double gate | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-mega-exit.png` |
| `model.equipment.pit-mega-exit` | Mega Exit emergency vehicle double gate | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-mega-exit.glb` |
| `equipment.thumb.pit-g3-black-1m` | G3-style black 1m pit section | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-g3-black-1m.png` |
| `model.equipment.pit-g3-black-1m` | G3-style black 1m pit section | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-g3-black-1m.glb` |
| `equipment.thumb.pit-straight-half-silver` | Silver half-metre pit section | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-straight-half-silver.png` |
| `model.equipment.pit-straight-half-silver` | Silver half-metre pit section | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-straight-half-silver.glb` |
| `equipment.thumb.pit-g3-black-half` | G3-style black half-metre pit section | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-g3-black-half.png` |
| `model.equipment.pit-g3-black-half` | G3-style black half-metre pit section | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-g3-black-half.glb` |
| `equipment.thumb.pit-reverse-22p5` | Reverse 22.5° aluminium pit barrier | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-reverse-22p5.png` |
| `model.equipment.pit-reverse-22p5` | Reverse 22.5° aluminium pit barrier | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-reverse-22p5.glb` |
| `equipment.thumb.pit-snake-runner` | Narrow Snake Runner | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-snake-runner.png` |
| `model.equipment.pit-snake-runner` | Narrow Snake Runner | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-snake-runner.glb` |
| `equipment.thumb.pit-wedge-5p5` | Narrow 5.5° wedge | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-wedge-5p5.png` |
| `model.equipment.pit-wedge-5p5` | Narrow 5.5° wedge | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-wedge-5p5.glb` |
| `equipment.thumb.pit-vario-30` | Vario corner · +30° game preset | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-vario-30.png` |
| `model.equipment.pit-vario-30` | Vario corner · +30° game preset | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-vario-30.glb` |
| `equipment.thumb.pit-vario-reverse-30` | Vario corner · −30° game preset | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-vario-reverse-30.png` |
| `model.equipment.pit-vario-reverse-30` | Vario corner · −30° game preset | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-vario-reverse-30.glb` |
| `equipment.thumb.pit-flex-60` | Flex corner · +60° game preset | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-flex-60.png` |
| `model.equipment.pit-flex-60` | Flex corner · +60° game preset | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-flex-60.glb` |
| `equipment.thumb.pit-flex-reverse-60` | Flex corner · −60° game preset | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/pit-flex-reverse-60.png` |
| `model.equipment.pit-flex-reverse-60` | Flex corner · −60° game preset | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/pit-flex-reverse-60.glb` |
| `model.equipment.plant-tie-strap` | Plant tie-down strap | `production` | P1 | 1.0.0 | GLB | `public/assets/site-service-kit/models/plant-tie-strap.glb` |
| `model.equipment.forklift-gas-cylinder` | Forklift gas cylinder | `production` | P1 | 1.0.0 | GLB | `public/assets/site-service-kit/models/forklift-gas-cylinder.glb` |
| `model.equipment.gas-cylinder-cage` | Gas cylinder cage | `production` | P1 | 1.0.0 | GLB | `public/assets/site-service-kit/models/gas-cylinder-cage.glb` |
| `model.equipment.stage-rolling-riser` | Rolling riser, 8 × 4 ft | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/stage-rolling-riser.glb` |
| `model.equipment.stage-riser-steps` | Riser access steps with handrails | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/stage-riser-steps.glb` |
| `model.equipment.stage-deck-trolley-empty` | Deck trolley, empty | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/stage-deck-trolley-empty.glb` |
| `model.equipment.stage-deck-trolley-loaded` | Deck trolley with seven decks | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/stage-deck-trolley-loaded.glb` |
| `model.equipment.stage-fan` | Stage fan on its case | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/stage-fan.glb` |
| `model.equipment.stage-impact-driver` | Cordless impact driver | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/stage-impact-driver.glb` |
| `model.equipment.stage-marking-tape` | Floor marking tape and marks | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/stage-marking-tape.glb` |
| `model.equipment.stage-warning-tape` | Warning tape and posts | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/stage-warning-tape.glb` |
| `model.equipment.stage-ballast-block` | Tall concrete ballast block | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/stage-ballast-block.glb` |
| `model.equipment.crowd-barrier-mesh` | Mesh-filled crowd barrier | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/crowd-barrier-mesh.glb` |
| `model.equipment.stage-running-order-board` | Running order board | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/stage-running-order-board.glb` |
| `model.equipment.show-drone` | Show drone (crowd version) | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/show-drone.glb` |
| `model.equipment.show-drone-close` | Show drone (close-up version) | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/show-drone-close.glb` |
| `model.equipment.led-mesh-panel-500` | LED mesh panel, 500 mm | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/led-mesh-panel-500.glb` |
| `model.equipment.led-mesh-panel-1000` | LED mesh panel, 1000 mm | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/led-mesh-panel-1000.glb` |
| `model.equipment.stage-riser-skirt-hung` | Riser skirt, hung | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/stage-riser-skirt-hung.glb` |
| `model.equipment.stage-riser-skirt-rolled` | Riser skirt, rolled and tied | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/stage-riser-skirt-rolled.glb` |
| `model.equipment.stage-lighting-cart` | Lighting cart | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/stage-lighting-cart.glb` |
| `model.equipment.wheel-pod-light` | Pod light | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/wheel-pod-light.glb` |
| `model.equipment.wheel-pod-light-far` | Pod light (plainer, for far off) | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/wheel-pod-light-far.glb` |
| `model.equipment.heras-green-cloth` | Green cloth for a Heras panel | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/heras-green-cloth.glb` |
| `model.equipment.crew-phone` | Crew phone | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/crew-phone.glb` |
| `model.equipment.event-mat` | Event mat | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/event-mat.glb` |
| `model.equipment.event-mat-pallet` | Pallet of event mats | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/event-mat-pallet.glb` |
| `model.equipment.event-mat-field` | Event matting, laid | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/event-mat-field.glb` |
| `model.equipment.strapping-tool` | Hand strapping tool | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/strapping-tool.glb` |
| `model.equipment.strapping-trolley` | Strapping reel trolley | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/strapping-trolley.glb` |
| `model.equipment.pallet-strap-loop` | Pallet strap, one loop | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/pallet-strap-loop.glb` |
| `model.equipment.strap-offcut` | Strap offcut | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/strap-offcut.glb` |
| `model.equipment.fork-extensions` | Fork extensions, pair | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/fork-extensions.glb` |
| `model.equipment.fork-extensions-stored` | Fork extensions, stored | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/fork-extensions-stored.glb` |
| `model.equipment.work-gloves` | Work gloves and sleeve | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/work-gloves.glb` |
| `model.equipment.seating-stacking-chair` | Padded stacking chair | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/seating-stacking-chair.glb` |
| `model.equipment.seating-chair-stack-mover` | Chair stack mover | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/seating-chair-stack-mover.glb` |
| `model.equipment.festival-litter` | Festival litter set | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/festival-litter.glb` |
| `model.crew.terry` | Terry, site crew | `production` | P1 | 1.0.0 | GLB | `public/assets/models/crew/terry-3a644291.glb` |
| `model.crew.lee` | Lee, event security | `production` | P1 | 1.0.0 | GLB | `public/assets/models/crew/lee-42a4fe49.glb` |
| `model.crew.dog` | Security dog | `production` | P1 | 1.0.0 | GLB | `public/assets/models/crew/dog-868cea30.glb` |
| `model.crew.pigeon` | Pigeon | `production` | P1 | 1.0.0 | GLB | `public/assets/models/crew/pigeon-ea2d3e41.glb` |
| `model.crew.rat` | Site rat | `production` | P1 | 1.0.0 | GLB | `public/assets/models/crew/rat-cb442309.glb` |
| `model.crew.sam` | Sam, health and safety | `production` | P1 | 1.0.0 | GLB | `public/assets/models/crew/sam-e1cefd16.glb` |
| `model.crew.dj` | The DJ | `production` | P1 | 1.0.0 | GLB | `public/assets/models/crew/dj-c2571238.glb` |
| `model.crew.rosa` | Rosa from the food van | `production` | P1 | 1.0.0 | GLB | `public/assets/models/crew/rosa-7100549f.glb` |
| `model.crew.maya` | Maya, stage manager | `production` | P1 | 1.0.0 | GLB | `public/assets/models/crew/maya-8fdac99c.glb` |
| `model.crew.colin` | Colin, truck driver | `production` | P1 | 1.0.0 | GLB | `public/assets/models/crew/colin-87b1de39.glb` |
| `model.crew.sound` | The sound man | `production` | P1 | 1.0.0 | GLB | `public/assets/models/crew/sound-adae4c92.glb` |
| `model.crew.medic` | The medic | `production` | P1 | 1.0.0 | GLB | `public/assets/models/crew/medic-a4786704.glb` |
| `model.crew.jake` | Jake, the young lad | `production` | P1 | 1.0.0 | GLB | `public/assets/models/crew/jake-6c1949ac.glb` |
| `model.crew.rigger` | The rigger | `production` | P1 | 1.0.0 | GLB | `public/assets/models/crew/rigger-f3a4c8f9.glb` |
| `model.equipment.big-wheeled-bin` | Big four-wheeled bin | `production` | P1 | 1.0.0 | GLB | `public/assets/cleaning-kit/models/big-wheeled-bin.glb` |
| `model.equipment.refuse-bags` | Black refuse bags | `production` | P1 | 1.0.0 | GLB | `public/assets/cleaning-kit/models/refuse-bags.glb` |
| `model.equipment.rig-pickle-control` | Pickle motor control | `production` | P1 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/rig-pickle-control.glb` |
| `equipment.thumb.rig-pickle-control` | Pickle motor control | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/rig-pickle-control.png` |
| `model.equipment.rig-rope-pulley` | Rope and pulley | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/rig-rope-pulley.glb` |
| `equipment.thumb.rig-rope-pulley` | Rope and pulley | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/rig-rope-pulley.png` |
| `model.equipment.rig-kit-bag` | Rope and kit bag | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/rig-kit-bag.glb` |
| `equipment.thumb.rig-kit-bag` | Rope and kit bag | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/rig-kit-bag.png` |
| `model.equipment.rig-tag-line` | Tag line | `production` | P2 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/rig-tag-line.glb` |
| `equipment.thumb.rig-tag-line` | Tag line | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/rig-tag-line.png` |
| `model.equipment.rig-beam-padding` | Beam-edge padding | `production` | P1 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/rig-beam-padding.glb` |
| `equipment.thumb.rig-beam-padding` | Beam-edge padding | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/rig-beam-padding.png` |
| `model.equipment.cable-flight-case` | Cable flight case | `production` | P1 | 1.0.0 | GLB | `public/assets/blueprint-kit/models/cable-flight-case.glb` |
| `equipment.thumb.cable-flight-case` | Cable flight case | `production` | P2 | 1.0.0 | PNG | `public/assets/blueprint-kit/images/cable-flight-case.png` |

### `equipment.thumb.blms-sensor-barrier` — BLMS-style sensor pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blms-kit/images/blms-sensor-barrier.png` (registry path `assets/blms-kit/images/blms-sensor-barrier.png`; served from the public root, 49.6 KB)
- **Purpose:** Fictional original barrier monitoring inventory and scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 49.6 KB)
- **Replacement instructions:** Preserve game dimensions, original asset identity and matching model thumbnail.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Three.js game artwork; generic fictional barrier monitoring visuals, no vendor assets copied.
- **Notes:** Game-only decorative kit; no actual crowd pressure readings, calculations, installation or operating guidance.
- **Tags:** `blms-sensor-barrier`, `security-scenery`, `blms-monitoring`

### `model.equipment.blms-sensor-barrier` — BLMS-style sensor pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blms-kit/models/blms-sensor-barrier.glb` (registry path `assets/blms-kit/models/blms-sensor-barrier.glb`; served from the public root, 262.7 KB)
- **Purpose:** Fictional original barrier monitoring inventory and scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 262.7 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions, original asset identity and matching model thumbnail.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Three.js game artwork; generic fictional barrier monitoring visuals, no vendor assets copied.
- **Notes:** Game-only decorative kit; no actual crowd pressure readings, calculations, installation or operating guidance.
- **Tags:** `blms-sensor-barrier`, `security-scenery`, `blms-monitoring`

**3D contract — `model.equipment.blms-sensor-barrier`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 1.031 × 1.203 × 1.231 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; scenic prop. |
| Bones | None. |
| Bones / nodes | 11 original material-based mesh primitives. |
| Materials | Original compact material palette. |
| Collision | Game-only approximate decorative footprint. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; decorative prop. |
| Budget | 2,150 triangles, 11 draw primitives; 512 KiB maximum. |
| Runtime / consumer | Original on-demand game inventory model; no real monitoring functionality. |

### `equipment.thumb.blms-junction` — BLMS junction box

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blms-kit/images/blms-junction.png` (registry path `assets/blms-kit/images/blms-junction.png`; served from the public root, 35.5 KB)
- **Purpose:** Fictional original barrier monitoring inventory and scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 35.5 KB)
- **Replacement instructions:** Preserve game dimensions, original asset identity and matching model thumbnail.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Three.js game artwork; generic fictional barrier monitoring visuals, no vendor assets copied.
- **Notes:** Game-only decorative kit; no actual crowd pressure readings, calculations, installation or operating guidance.
- **Tags:** `blms-junction`, `security-scenery`, `blms-monitoring`

### `model.equipment.blms-junction` — BLMS junction box

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blms-kit/models/blms-junction.glb` (registry path `assets/blms-kit/models/blms-junction.glb`; served from the public root, 70.9 KB)
- **Purpose:** Fictional original barrier monitoring inventory and scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 70.9 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions, original asset identity and matching model thumbnail.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Three.js game artwork; generic fictional barrier monitoring visuals, no vendor assets copied.
- **Notes:** Game-only decorative kit; no actual crowd pressure readings, calculations, installation or operating guidance.
- **Tags:** `blms-junction`, `security-scenery`, `blms-monitoring`

**3D contract — `model.equipment.blms-junction`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 0.256 × 0.189 × 0.290 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; scenic prop. |
| Bones | None. |
| Bones / nodes | 7 original material-based mesh primitives. |
| Materials | Original compact material palette. |
| Collision | Game-only approximate decorative footprint. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; decorative prop. |
| Budget | 1,932 triangles, 7 draw primitives; 512 KiB maximum. |
| Runtime / consumer | Original on-demand game inventory model; no real monitoring functionality. |

### `equipment.thumb.blms-controller` — BLMS monitoring controller

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blms-kit/images/blms-controller.png` (registry path `assets/blms-kit/images/blms-controller.png`; served from the public root, 41.1 KB)
- **Purpose:** Fictional original barrier monitoring inventory and scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 41.1 KB)
- **Replacement instructions:** Preserve game dimensions, original asset identity and matching model thumbnail.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Three.js game artwork; generic fictional barrier monitoring visuals, no vendor assets copied.
- **Notes:** Game-only decorative kit; no actual crowd pressure readings, calculations, installation or operating guidance.
- **Tags:** `blms-controller`, `security-scenery`, `blms-monitoring`

### `model.equipment.blms-controller` — BLMS monitoring controller

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blms-kit/models/blms-controller.glb` (registry path `assets/blms-kit/models/blms-controller.glb`; served from the public root, 246.8 KB)
- **Purpose:** Fictional original barrier monitoring inventory and scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 246.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions, original asset identity and matching model thumbnail.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Three.js game artwork; generic fictional barrier monitoring visuals, no vendor assets copied.
- **Notes:** Game-only decorative kit; no actual crowd pressure readings, calculations, installation or operating guidance.
- **Tags:** `blms-controller`, `security-scenery`, `blms-monitoring`

**3D contract — `model.equipment.blms-controller`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 0.6483 × 0.943 × 0.538 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; scenic prop. |
| Bones | None. |
| Bones / nodes | 7 original material-based mesh primitives. |
| Materials | Original compact material palette. |
| Collision | Game-only approximate decorative footprint. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; decorative prop. |
| Budget | 7,046 triangles, 7 draw primitives; 512 KiB maximum. |
| Runtime / consumer | Original on-demand game inventory model; no real monitoring functionality. |

### `equipment.thumb.blms-flightcase` — BLMS transport flightcase

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blms-kit/images/blms-flightcase.png` (registry path `assets/blms-kit/images/blms-flightcase.png`; served from the public root, 29.8 KB)
- **Purpose:** Fictional original barrier monitoring inventory and scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 29.8 KB)
- **Replacement instructions:** Preserve game dimensions, original asset identity and matching model thumbnail.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Three.js game artwork; generic fictional barrier monitoring visuals, no vendor assets copied.
- **Notes:** Game-only decorative kit; no actual crowd pressure readings, calculations, installation or operating guidance.
- **Tags:** `blms-flightcase`, `security-scenery`, `blms-monitoring`

### `model.equipment.blms-flightcase` — BLMS transport flightcase

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blms-kit/models/blms-flightcase.glb` (registry path `assets/blms-kit/models/blms-flightcase.glb`; served from the public root, 127.6 KB)
- **Purpose:** Fictional original barrier monitoring inventory and scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 127.6 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions, original asset identity and matching model thumbnail.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Three.js game artwork; generic fictional barrier monitoring visuals, no vendor assets copied.
- **Notes:** Game-only decorative kit; no actual crowd pressure readings, calculations, installation or operating guidance.
- **Tags:** `blms-flightcase`, `security-scenery`, `blms-monitoring`

**3D contract — `model.equipment.blms-flightcase`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 0.696 × 0.481 × 0.5112 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; scenic prop. |
| Bones | None. |
| Bones / nodes | 6 original material-based mesh primitives. |
| Materials | Original compact material palette. |
| Collision | Game-only approximate decorative footprint. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; decorative prop. |
| Budget | 3,720 triangles, 6 draw primitives; 512 KiB maximum. |
| Runtime / consumer | Original on-demand game inventory model; no real monitoring functionality. |

### `equipment.thumb.touring-sleeper-coach` — Artist sleeper tour coach

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/touring-transport/images/touring-sleeper-coach.png` (registry path `assets/touring-transport/images/touring-sleeper-coach.png`; served from the public root, 207.3 KB)
- **Purpose:** Original fictional artist transport and separate equipment loading yard.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`, `tour-day`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 207.3 KB)
- **Replacement instructions:** Preserve native game dimensions, materials and matching thumbnail.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender mesh and product render from native geometry, no manufacturer artwork.
- **Notes:** Game-only scenic hire stock; no real operating or loading guidance.
- **Tags:** `touring-sleeper-coach`, `touring-transport`

### `model.equipment.touring-sleeper-coach` — Artist sleeper tour coach

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/touring-transport/models/touring-sleeper-coach.glb` (registry path `assets/touring-transport/models/touring-sleeper-coach.glb`; served from the public root, 721.1 KB)
- **Purpose:** Original fictional artist transport and separate equipment loading yard.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`, `tour-day`
- **Format / max size:** GLB · max 1.20 MB · shipped 721.1 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve native game dimensions, materials and matching thumbnail.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender mesh and product render from native geometry, no manufacturer artwork.
- **Notes:** Game-only scenic hire stock; no real operating or loading guidance.
- **Tags:** `touring-sleeper-coach`, `touring-transport`

**3D contract — `model.equipment.touring-sleeper-coach`**

| Field | Requirement |
|---|---|
| Physical dimensions | Conservative game envelope: 3.07 × 3.87 × 13.35 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; coach nose faces +Z. |
| Animations | None; scenic parked prop. |
| Bones | None. |
| Bones / nodes | One compact mesh; 14 material-based mesh primitives maximum. |
| Materials | Original compact PBR material palette. |
| Collision | Separate approximate native rectangular game footprint. |
| Attachments | None. |
| Loading points | None; artist coach is not the playable cargo vehicle. |
| Connection points | None; decorative marked apron. |
| Budget | 20,000 triangles, 14 material primitives; 1.2 MiB maximum. |
| Runtime / consumer | On-demand native game inventory; matching original product artwork. |

### `equipment.thumb.touring-sleeper-double-deck` — Double-deck sleeper tour coach

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/touring-transport/images/touring-sleeper-double-deck.png` (registry path `assets/touring-transport/images/touring-sleeper-double-deck.png`; served from the public root, 215.7 KB)
- **Purpose:** Original fictional artist transport and separate equipment loading yard.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`, `tour-day`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 215.7 KB)
- **Replacement instructions:** Preserve native game dimensions, materials and matching thumbnail.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender mesh and product render from native geometry, no manufacturer artwork.
- **Notes:** Game-only scenic hire stock; no real operating or loading guidance.
- **Tags:** `touring-sleeper-double-deck`, `touring-transport`

### `model.equipment.touring-sleeper-double-deck` — Double-deck sleeper tour coach

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/touring-transport/models/touring-sleeper-double-deck.glb` (registry path `assets/touring-transport/models/touring-sleeper-double-deck.glb`; served from the public root, 845.5 KB)
- **Purpose:** Original fictional artist transport and separate equipment loading yard.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`, `tour-day`
- **Format / max size:** GLB · max 1.20 MB · shipped 845.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve native game dimensions, materials and matching thumbnail.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender mesh and product render from native geometry, no manufacturer artwork.
- **Notes:** Game-only scenic hire stock; no real operating or loading guidance.
- **Tags:** `touring-sleeper-double-deck`, `touring-transport`

**3D contract — `model.equipment.touring-sleeper-double-deck`**

| Field | Requirement |
|---|---|
| Physical dimensions | Conservative game envelope: 3.07 × 4.23 × 13.35 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; coach nose faces +Z. |
| Animations | None; scenic parked prop. |
| Bones | None. |
| Bones / nodes | One compact mesh; 14 material-based mesh primitives maximum. |
| Materials | Original compact PBR material palette. |
| Collision | Separate approximate native rectangular game footprint. |
| Attachments | None. |
| Loading points | None; artist coach is not the playable cargo vehicle. |
| Connection points | None; decorative marked apron. |
| Budget | 24,000 triangles, 14 material primitives; 1.2 MiB maximum. |
| Runtime / consumer | On-demand native game inventory; matching original product artwork. |

### `equipment.thumb.touring-loading-bay` — Marked equipment loading bay

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/touring-transport/images/touring-loading-bay.png` (registry path `assets/touring-transport/images/touring-loading-bay.png`; served from the public root, 170.9 KB)
- **Purpose:** Original fictional artist transport and separate equipment loading yard.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`, `tour-day`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 170.9 KB)
- **Replacement instructions:** Preserve native game dimensions, materials and matching thumbnail.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender mesh and product render from native geometry, no manufacturer artwork.
- **Notes:** Game-only scenic hire stock; no real operating or loading guidance.
- **Tags:** `touring-loading-bay`, `touring-transport`

### `model.equipment.touring-loading-bay` — Marked equipment loading bay

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/touring-transport/models/touring-loading-bay.glb` (registry path `assets/touring-transport/models/touring-loading-bay.glb`; served from the public root, 44.1 KB)
- **Purpose:** Original fictional artist transport and separate equipment loading yard.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`, `tour-day`
- **Format / max size:** GLB · max 1.20 MB · shipped 44.1 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve native game dimensions, materials and matching thumbnail.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender mesh and product render from native geometry, no manufacturer artwork.
- **Notes:** Game-only scenic hire stock; no real operating or loading guidance.
- **Tags:** `touring-loading-bay`, `touring-transport`

**3D contract — `model.equipment.touring-loading-bay`**

| Field | Requirement |
|---|---|
| Physical dimensions | Conservative game envelope: 3.8 × 0.1 × 15.8 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; coach nose faces +Z. |
| Animations | None; scenic parked prop. |
| Bones | None. |
| Bones / nodes | One compact mesh; 3 material-based mesh primitives maximum. |
| Materials | Original compact PBR material palette. |
| Collision | Separate approximate native rectangular game footprint. |
| Attachments | None. |
| Loading points | None; artist coach is not the playable cargo vehicle. |
| Connection points | None; decorative marked apron. |
| Budget | 4,000 triangles, 3 material primitives; 1.2 MiB maximum. |
| Runtime / consumer | On-demand native game inventory; matching original product artwork. |

### `equipment.thumb.entry-lineup-gate` — Festival line-up gate

- **Status:** `production` · **Priority:** P2 · **Version:** 1.1.0
- **Location / filename:** `public/assets/festival-entrance-kit/images/entry-lineup-gate.png` (registry path `assets/festival-entrance-kit/images/entry-lineup-gate.png`; served from the public root, 293.2 KB)
- **Purpose:** Fictional festival entrance and fairground scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 293.2 KB)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game artwork, inspired by public reference catalogues without functional mechanisms.
- **Notes:** Game-only scenery and inventory; not real access-control or ride operating guidance.
- **Tags:** `entry-lineup-gate`, `festival-entrance-kit`

### `model.equipment.entry-lineup-gate` — Festival line-up gate

- **Status:** `production` · **Priority:** P2 · **Version:** 1.1.0
- **Location / filename:** `public/assets/festival-entrance-kit/models/entry-lineup-gate.glb` (registry path `assets/festival-entrance-kit/models/entry-lineup-gate.glb`; served from the public root, 180.8 KB)
- **Purpose:** Fictional festival entrance and fairground scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Format / max size:** GLB · max 1.00 MB · shipped 180.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game artwork, inspired by public reference catalogues without functional mechanisms.
- **Notes:** Game-only scenery and inventory; not real access-control or ride operating guidance.
- **Tags:** `entry-lineup-gate`, `festival-entrance-kit`

**3D contract — `model.equipment.entry-lineup-gate`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 1.132 × 1.205 × 2.282 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | Game-controlled articulated native front/rear gate leaves or cross rotor. |
| Bones | None. |
| Bones / nodes | Original meshes with separately named moving parts; rigid gate pivots. |
| Materials | Original compact material palette. |
| Collision | Game-only approximate decorative footprint. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; decorative prop. |
| Budget | 3,500 triangles, 4 draw primitives; 1 MiB maximum. |
| Runtime / consumer | Original on-demand game inventory; model matching art, no operational simulation. |

### `equipment.thumb.entry-turnstile` — Festival turnstile gate

- **Status:** `production` · **Priority:** P2 · **Version:** 1.1.0
- **Location / filename:** `public/assets/festival-entrance-kit/images/entry-turnstile.png` (registry path `assets/festival-entrance-kit/images/entry-turnstile.png`; served from the public root, 270.5 KB)
- **Purpose:** Fictional festival entrance and fairground scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 270.5 KB)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game artwork, inspired by public reference catalogues without functional mechanisms.
- **Notes:** Game-only scenery and inventory; not real access-control or ride operating guidance.
- **Tags:** `entry-turnstile`, `festival-entrance-kit`

### `model.equipment.entry-turnstile` — Festival turnstile gate

- **Status:** `production` · **Priority:** P2 · **Version:** 1.1.0
- **Location / filename:** `public/assets/festival-entrance-kit/models/entry-turnstile.glb` (registry path `assets/festival-entrance-kit/models/entry-turnstile.glb`; served from the public root, 205.2 KB)
- **Purpose:** Fictional festival entrance and fairground scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Format / max size:** GLB · max 1.00 MB · shipped 205.2 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game artwork, inspired by public reference catalogues without functional mechanisms.
- **Notes:** Game-only scenery and inventory; not real access-control or ride operating guidance.
- **Tags:** `entry-turnstile`, `festival-entrance-kit`

**3D contract — `model.equipment.entry-turnstile`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 1.132 × 1.328 × 2.282 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | Game-controlled articulated native front/rear gate leaves or cross rotor. |
| Bones | None. |
| Bones / nodes | Original meshes with separately named moving parts; rigid gate pivots. |
| Materials | Original compact material palette. |
| Collision | Game-only approximate decorative footprint. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; decorative prop. |
| Budget | 4,014 triangles, 6 draw primitives; 1 MiB maximum. |
| Runtime / consumer | Original on-demand game inventory; model matching art, no operational simulation. |

### `equipment.thumb.fair-ferris-wheel` — Fairground big wheel

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-entrance-kit/images/fair-ferris-wheel.png` (registry path `assets/festival-entrance-kit/images/fair-ferris-wheel.png`; served from the public root, 335.8 KB)
- **Purpose:** Fictional festival entrance and fairground scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 335.8 KB)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game artwork, inspired by public reference catalogues without functional mechanisms.
- **Notes:** Game-only scenery and inventory; not real access-control or ride operating guidance.
- **Tags:** `fair-ferris-wheel`, `festival-entrance-kit`

### `model.equipment.fair-ferris-wheel` — Fairground big wheel

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-entrance-kit/models/fair-ferris-wheel.glb` (registry path `assets/festival-entrance-kit/models/fair-ferris-wheel.glb`; served from the public root, 815.7 KB)
- **Purpose:** Fictional festival entrance and fairground scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Format / max size:** GLB · max 1.00 MB · shipped 815.7 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game artwork, inspired by public reference catalogues without functional mechanisms.
- **Notes:** Game-only scenery and inventory; not real access-control or ride operating guidance.
- **Tags:** `fair-ferris-wheel`, `festival-entrance-kit`

**3D contract — `model.equipment.fair-ferris-wheel`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 17.17 × 17.375 × 7.15 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | Named visual pivots for scenic animation. |
| Bones | None. |
| Bones / nodes | 29 material-based mesh primitives. |
| Materials | Original compact material palette. |
| Collision | Game-only approximate decorative footprint. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; decorative prop. |
| Budget | 19,288 triangles, 29 draw primitives; 1 MiB maximum. |
| Runtime / consumer | Original on-demand game inventory; model matching art, no operational simulation. |

### `equipment.thumb.fair-dodgems` — Fairground dodgems

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-entrance-kit/images/fair-dodgems.png` (registry path `assets/festival-entrance-kit/images/fair-dodgems.png`; served from the public root, 274.6 KB)
- **Purpose:** Fictional festival entrance and fairground scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 274.6 KB)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game artwork, inspired by public reference catalogues without functional mechanisms.
- **Notes:** Game-only scenery and inventory; not real access-control or ride operating guidance.
- **Tags:** `fair-dodgems`, `festival-entrance-kit`

### `model.equipment.fair-dodgems` — Fairground dodgems

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-entrance-kit/models/fair-dodgems.glb` (registry path `assets/festival-entrance-kit/models/fair-dodgems.glb`; served from the public root, 778.0 KB)
- **Purpose:** Fictional festival entrance and fairground scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Format / max size:** GLB · max 1.00 MB · shipped 778.0 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game artwork, inspired by public reference catalogues without functional mechanisms.
- **Notes:** Game-only scenery and inventory; not real access-control or ride operating guidance.
- **Tags:** `fair-dodgems`, `festival-entrance-kit`

**3D contract — `model.equipment.fair-dodgems`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 13.897 × 5.294 × 10.323 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | Named visual pivots for scenic animation. |
| Bones | None. |
| Bones / nodes | 18 material-based mesh primitives. |
| Materials | Original compact material palette. |
| Collision | Game-only approximate decorative footprint. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; decorative prop. |
| Budget | 19,206 triangles, 18 draw primitives; 1 MiB maximum. |
| Runtime / consumer | Original on-demand game inventory; model matching art, no operational simulation. |

### `equipment.thumb.security-crew` — Festival security crew pair

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/security-kit/images/security-crew.png` (registry path `assets/security-kit/images/security-crew.png`; served from the public root, 252.4 KB)
- **Purpose:** Fictional festival gatehouse scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 252.4 KB)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game artwork; generic event staff and props.
- **Notes:** Game-only scenery and inventory; not operational security advice.
- **Tags:** `security-crew`, `security-scenery`

### `model.equipment.security-crew` — Festival security crew pair

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/security-kit/models/security-crew.glb` (registry path `assets/security-kit/models/security-crew.glb`; served from the public root, 306.7 KB)
- **Purpose:** Fictional festival gatehouse scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Format / max size:** GLB · max 512.0 KB · shipped 306.7 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game artwork; generic event staff and props.
- **Notes:** Game-only scenery and inventory; not operational security advice.
- **Tags:** `security-crew`, `security-scenery`

**3D contract — `model.equipment.security-crew`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 1.593 × 1.792 × .384 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; scenic prop. |
| Bones | None. |
| Bones / nodes | 14 material-based mesh primitives. |
| Materials | Original compact material palette. |
| Collision | Game-only approximate decorative footprint. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; decorative prop. |
| Budget | 11,280 triangles, 14 draw primitives; 512 KiB maximum. |
| Runtime / consumer | Original on-demand game inventory; model matching art, no operational simulation. |

### `equipment.thumb.security-checkin-desk` — Security check-in desk

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/security-kit/images/security-checkin-desk.png` (registry path `assets/security-kit/images/security-checkin-desk.png`; served from the public root, 245.2 KB)
- **Purpose:** Fictional festival gatehouse scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 245.2 KB)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game artwork; generic event staff and props.
- **Notes:** Game-only scenery and inventory; not operational security advice.
- **Tags:** `security-checkin-desk`, `security-scenery`

### `model.equipment.security-checkin-desk` — Security check-in desk

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/security-kit/models/security-checkin-desk.glb` (registry path `assets/security-kit/models/security-checkin-desk.glb`; served from the public root, 138.6 KB)
- **Purpose:** Fictional festival gatehouse scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Format / max size:** GLB · max 512.0 KB · shipped 138.6 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game artwork; generic event staff and props.
- **Notes:** Game-only scenery and inventory; not operational security advice.
- **Tags:** `security-checkin-desk`, `security-scenery`

**3D contract — `model.equipment.security-checkin-desk`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 1.56 × 1.115 × .724 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; scenic prop. |
| Bones | None. |
| Bones / nodes | 13 material-based mesh primitives. |
| Materials | Original compact material palette. |
| Collision | Game-only approximate decorative footprint. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; decorative prop. |
| Budget | 2,972 triangles, 13 draw primitives; 512 KiB maximum. |
| Runtime / consumer | Original on-demand game inventory; model matching art, no operational simulation. |

### `equipment.thumb.security-radio-case` — Security pass and radio case

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/security-kit/images/security-radio-case.png` (registry path `assets/security-kit/images/security-radio-case.png`; served from the public root, 317.7 KB)
- **Purpose:** Fictional festival gatehouse scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 317.7 KB)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game artwork; generic event staff and props.
- **Notes:** Game-only scenery and inventory; not operational security advice.
- **Tags:** `security-radio-case`, `security-scenery`

### `model.equipment.security-radio-case` — Security pass and radio case

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/security-kit/models/security-radio-case.glb` (registry path `assets/security-kit/models/security-radio-case.glb`; served from the public root, 154.8 KB)
- **Purpose:** Fictional festival gatehouse scenery.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Format / max size:** GLB · max 512.0 KB · shipped 154.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game artwork; generic event staff and props.
- **Notes:** Game-only scenery and inventory; not operational security advice.
- **Tags:** `security-radio-case`, `security-scenery`

**3D contract — `model.equipment.security-radio-case`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: .72 × .711 × .5625 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; scenic prop. |
| Bones | None. |
| Bones / nodes | 11 material-based mesh primitives. |
| Materials | Original compact material palette. |
| Collision | Game-only approximate decorative footprint. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; decorative prop. |
| Budget | 4,144 triangles, 11 draw primitives; 512 KiB maximum. |
| Runtime / consumer | Original on-demand game inventory; model matching art, no operational simulation. |

### `equipment.thumb.mojo-high-fence` — Clear high fence

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/mojo-special/images/mojo-high-fence.png` (registry path `assets/mojo-special/images/mojo-high-fence.png`; served from the public root, 217.5 KB)
- **Purpose:** Original event scenery or catering game kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 217.5 KB)
- **Replacement instructions:** Preserve recognisable geometry, footprint and matching image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender art based on manufacturer visual reference https://mojobarriers.com/products/bar-barrier-fencing/high-fence/
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.
- **Tags:** `mojo-high-fence`, `mojo-special`

### `model.equipment.mojo-high-fence` — Clear high fence

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/mojo-special/models/mojo-high-fence.glb` (registry path `assets/mojo-special/models/mojo-high-fence.glb`; served from the public root, 78.8 KB)
- **Purpose:** Original event scenery or catering game kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 78.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve recognisable geometry, footprint and matching image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender art based on manufacturer visual reference https://mojobarriers.com/products/bar-barrier-fencing/high-fence/
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.
- **Tags:** `mojo-high-fence`, `mojo-special`

**3D contract — `model.equipment.mojo-high-fence`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 1 × 2.4 × 1.25 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; interactive game camera and lights. |
| Bones | None. |
| Bones / nodes | Three to six original material-based draw objects. |
| Materials | Original aluminium, steel, polymer or panel palette. |
| Collision | Game placement footprint; no real engineering specification. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; ground placement. |
| Budget | 512 KiB maximum. |
| Runtime / consumer | On-demand hire asset and matching 512px inventory art. |

### `equipment.thumb.mojo-sight-screen` — Barrier sight screen section

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/mojo-special/images/mojo-sight-screen.png` (registry path `assets/mojo-special/images/mojo-sight-screen.png`; served from the public root, 198.4 KB)
- **Purpose:** Original event scenery or catering game kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 198.4 KB)
- **Replacement instructions:** Preserve recognisable geometry, footprint and matching image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender art based on manufacturer visual reference https://mojobarriers.com/products/systems/security-features/
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.
- **Tags:** `mojo-sight-screen`, `mojo-special`

### `model.equipment.mojo-sight-screen` — Barrier sight screen section

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/mojo-special/models/mojo-sight-screen.glb` (registry path `assets/mojo-special/models/mojo-sight-screen.glb`; served from the public root, 75.7 KB)
- **Purpose:** Original event scenery or catering game kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 75.7 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve recognisable geometry, footprint and matching image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender art based on manufacturer visual reference https://mojobarriers.com/products/systems/security-features/
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.
- **Tags:** `mojo-sight-screen`, `mojo-special`

**3D contract — `model.equipment.mojo-sight-screen`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 1 × 2.38 × 1.25 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; interactive game camera and lights. |
| Bones | None. |
| Bones / nodes | Three to six original material-based draw objects. |
| Materials | Original aluminium, steel, polymer or panel palette. |
| Collision | Game placement footprint; no real engineering specification. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; ground placement. |
| Budget | 512 KiB maximum. |
| Runtime / consumer | On-demand hire asset and matching 512px inventory art. |

### `equipment.thumb.mojo-security-walkway` — Continuous security walkway

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/mojo-special/images/mojo-security-walkway.png` (registry path `assets/mojo-special/images/mojo-security-walkway.png`; served from the public root, 114.0 KB)
- **Purpose:** Original event scenery or catering game kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 114.0 KB)
- **Replacement instructions:** Preserve recognisable geometry, footprint and matching image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender art based on manufacturer visual reference https://mojobarriers.com/products/systems/security-features/
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.
- **Tags:** `mojo-security-walkway`, `mojo-special`

### `model.equipment.mojo-security-walkway` — Continuous security walkway

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/mojo-special/models/mojo-security-walkway.glb` (registry path `assets/mojo-special/models/mojo-security-walkway.glb`; served from the public root, 18.6 KB)
- **Purpose:** Original event scenery or catering game kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 18.6 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve recognisable geometry, footprint and matching image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender art based on manufacturer visual reference https://mojobarriers.com/products/systems/security-features/
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.
- **Tags:** `mojo-security-walkway`, `mojo-special`

**3D contract — `model.equipment.mojo-security-walkway`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 3 × 0.42 × 1 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; interactive game camera and lights. |
| Bones | None. |
| Bones / nodes | Three to six original material-based draw objects. |
| Materials | Original aluminium, steel, polymer or panel palette. |
| Collision | Game placement footprint; no real engineering specification. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; ground placement. |
| Budget | 512 KiB maximum. |
| Runtime / consumer | On-demand hire asset and matching 512px inventory art. |

### `equipment.thumb.mojo-serving-front` — Modular serving bar front

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/mojo-special/images/mojo-serving-front.png` (registry path `assets/mojo-special/images/mojo-serving-front.png`; served from the public root, 179.6 KB)
- **Purpose:** Original event scenery or catering game kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 179.6 KB)
- **Replacement instructions:** Preserve recognisable geometry, footprint and matching image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender art based on manufacturer visual reference https://mojobarriers.com/products/bar-barrier-fencing/bar-barrier/
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.
- **Tags:** `mojo-serving-front`, `mojo-special`

### `model.equipment.mojo-serving-front` — Modular serving bar front

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/mojo-special/models/mojo-serving-front.glb` (registry path `assets/mojo-special/models/mojo-serving-front.glb`; served from the public root, 25.6 KB)
- **Purpose:** Original event scenery or catering game kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 25.6 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve recognisable geometry, footprint and matching image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender art based on manufacturer visual reference https://mojobarriers.com/products/bar-barrier-fencing/bar-barrier/
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.
- **Tags:** `mojo-serving-front`, `mojo-special`

**3D contract — `model.equipment.mojo-serving-front`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 1 × 1.18 × 1.2 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; interactive game camera and lights. |
| Bones | None. |
| Bones / nodes | Three to six original material-based draw objects. |
| Materials | Original aluminium, steel, polymer or panel palette. |
| Collision | Game placement footprint; no real engineering specification. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; ground placement. |
| Budget | 512 KiB maximum. |
| Runtime / consumer | On-demand hire asset and matching 512px inventory art. |

### `equipment.thumb.mojo-serving-corner` — Hinged serving corner

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/mojo-special/images/mojo-serving-corner.png` (registry path `assets/mojo-special/images/mojo-serving-corner.png`; served from the public root, 177.6 KB)
- **Purpose:** Original event scenery or catering game kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 177.6 KB)
- **Replacement instructions:** Preserve recognisable geometry, footprint and matching image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender art based on manufacturer visual reference https://mojobarriers.com/products/bar-barrier-fencing/bar-barrier/
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.
- **Tags:** `mojo-serving-corner`, `mojo-special`

### `model.equipment.mojo-serving-corner` — Hinged serving corner

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/mojo-special/models/mojo-serving-corner.glb` (registry path `assets/mojo-special/models/mojo-serving-corner.glb`; served from the public root, 23.4 KB)
- **Purpose:** Original event scenery or catering game kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 23.4 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve recognisable geometry, footprint and matching image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender art based on manufacturer visual reference https://mojobarriers.com/products/bar-barrier-fencing/bar-barrier/
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.
- **Tags:** `mojo-serving-corner`, `mojo-special`

**3D contract — `model.equipment.mojo-serving-corner`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 0.95 × 1.12 × 0.30 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; interactive game camera and lights. |
| Bones | None. |
| Bones / nodes | Three to six original material-based draw objects. |
| Materials | Original aluminium, steel, polymer or panel palette. |
| Collision | Game placement footprint; no real engineering specification. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; ground placement. |
| Budget | 512 KiB maximum. |
| Runtime / consumer | On-demand hire asset and matching 512px inventory art. |

### `equipment.thumb.cleaning-litter-bin` — Event litter bin

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/cleaning-kit/images/cleaning-litter-bin.png` (registry path `assets/cleaning-kit/images/cleaning-litter-bin.png`; served from the public root, 191.9 KB)
- **Purpose:** Original event cleaning and waste hire game kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 191.9 KB)
- **Replacement instructions:** Preserve recognisable geometry, footprint and matching image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game art, generic lettering and materials.
- **Notes:** Game-only visual stock. Footprints are virtual; no waste capacity or real operating specification.
- **Tags:** `cleaning-litter-bin`, `cleaning-kit`

### `model.equipment.cleaning-litter-bin` — Event litter bin

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/cleaning-kit/models/cleaning-litter-bin.glb` (registry path `assets/cleaning-kit/models/cleaning-litter-bin.glb`; served from the public root, 83.8 KB)
- **Purpose:** Original event cleaning and waste hire game kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 83.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve recognisable geometry, footprint and matching image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game art, generic lettering and materials.
- **Notes:** Game-only visual stock. Footprints are virtual; no waste capacity or real operating specification.
- **Tags:** `cleaning-litter-bin`, `cleaning-kit`

**3D contract — `model.equipment.cleaning-litter-bin`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 0.62 × 1.13 × 0.62 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; interactive game camera and lights. |
| Bones | None. |
| Bones / nodes | 4 material-based draw objects. |
| Materials | Original compact architectural material palette. |
| Collision | Game placement footprint; no real engineering specification. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; ground placement. |
| Budget | 1,892 triangles; 512 KiB maximum. |
| Runtime / consumer | Original on-demand hire model and matching inventory art. |

### `equipment.thumb.cleaning-wheelie-bin` — Wheelie bin

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/cleaning-kit/images/cleaning-wheelie-bin.png` (registry path `assets/cleaning-kit/images/cleaning-wheelie-bin.png`; served from the public root, 194.5 KB)
- **Purpose:** Original event cleaning and waste hire game kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 194.5 KB)
- **Replacement instructions:** Preserve recognisable geometry, footprint and matching image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game art, generic lettering and materials.
- **Notes:** Game-only visual stock. Footprints are virtual; no waste capacity or real operating specification.
- **Tags:** `cleaning-wheelie-bin`, `cleaning-kit`

### `model.equipment.cleaning-wheelie-bin` — Wheelie bin

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/cleaning-kit/models/cleaning-wheelie-bin.glb` (registry path `assets/cleaning-kit/models/cleaning-wheelie-bin.glb`; served from the public root, 58.7 KB)
- **Purpose:** Original event cleaning and waste hire game kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 58.7 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve recognisable geometry, footprint and matching image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game art, generic lettering and materials.
- **Notes:** Game-only visual stock. Footprints are virtual; no waste capacity or real operating specification.
- **Tags:** `cleaning-wheelie-bin`, `cleaning-kit`

**3D contract — `model.equipment.cleaning-wheelie-bin`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 0.68 × 1.15 × 0.84 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; interactive game camera and lights. |
| Bones | None. |
| Bones / nodes | 6 material-based draw objects. |
| Materials | Original compact architectural material palette. |
| Collision | Game placement footprint; no real engineering specification. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; ground placement. |
| Budget | 1,276 triangles; 512 KiB maximum. |
| Runtime / consumer | Original on-demand hire model and matching inventory art. |

### `equipment.thumb.cleaning-skip` — Open steel waste skip

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/cleaning-kit/images/cleaning-skip.png` (registry path `assets/cleaning-kit/images/cleaning-skip.png`; served from the public root, 178.5 KB)
- **Purpose:** Original event cleaning and waste hire game kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 178.5 KB)
- **Replacement instructions:** Preserve recognisable geometry, footprint and matching image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game art, generic lettering and materials.
- **Notes:** Game-only visual stock. Footprints are virtual; no waste capacity or real operating specification.
- **Tags:** `cleaning-skip`, `cleaning-kit`

### `model.equipment.cleaning-skip` — Open steel waste skip

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/cleaning-kit/models/cleaning-skip.glb` (registry path `assets/cleaning-kit/models/cleaning-skip.glb`; served from the public root, 68.5 KB)
- **Purpose:** Original event cleaning and waste hire game kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 68.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve recognisable geometry, footprint and matching image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game art, generic lettering and materials.
- **Notes:** Game-only visual stock. Footprints are virtual; no waste capacity or real operating specification.
- **Tags:** `cleaning-skip`, `cleaning-kit`

**3D contract — `model.equipment.cleaning-skip`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 2.04 × 1.35 × 3.94 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; interactive game camera and lights. |
| Bones | None. |
| Bones / nodes | 7 material-based draw objects. |
| Materials | Original compact architectural material palette. |
| Collision | Game placement footprint; no real engineering specification. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; ground placement. |
| Budget | 1,452 triangles; 512 KiB maximum. |
| Runtime / consumer | Original on-demand hire model and matching inventory art. |

### `equipment.thumb.cleaning-cart` — Cleaning trolley and litter-picker kit

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/cleaning-kit/images/cleaning-cart.png` (registry path `assets/cleaning-kit/images/cleaning-cart.png`; served from the public root, 208.6 KB)
- **Purpose:** Original event cleaning and waste hire game kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 208.6 KB)
- **Replacement instructions:** Preserve recognisable geometry, footprint and matching image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game art, generic lettering and materials.
- **Notes:** Game-only visual stock. Footprints are virtual; no waste capacity or real operating specification.
- **Tags:** `cleaning-cart`, `cleaning-kit`

### `model.equipment.cleaning-cart` — Cleaning trolley and litter-picker kit

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/cleaning-kit/models/cleaning-cart.glb` (registry path `assets/cleaning-kit/models/cleaning-cart.glb`; served from the public root, 68.8 KB)
- **Purpose:** Original event cleaning and waste hire game kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 68.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve recognisable geometry, footprint and matching image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game art, generic lettering and materials.
- **Notes:** Game-only visual stock. Footprints are virtual; no waste capacity or real operating specification.
- **Tags:** `cleaning-cart`, `cleaning-kit`

**3D contract — `model.equipment.cleaning-cart`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 0.96 × 1.5 × 1.18 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; interactive game camera and lights. |
| Bones | None. |
| Bones / nodes | 9 material-based draw objects. |
| Materials | Original compact architectural material palette. |
| Collision | Game placement footprint; no real engineering specification. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; ground placement. |
| Budget | 1,300 triangles; 512 KiB maximum. |
| Runtime / consumer | Original on-demand hire model and matching inventory art. |

### `equipment.thumb.medical-tent` — Medical welfare tent

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/medical-kit/images/medical-tent.png` (registry path `assets/medical-kit/images/medical-tent.png`; served from the public root, 263.1 KB)
- **Purpose:** Fictional scenic event medical welfare kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 263.1 KB)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game art; generic first aid signage, no protected emblem.
- **Notes:** Game-only visual scenery and inventory; not real medical advice, care, emergency or safety planning.
- **Tags:** `medical-tent`, `medical-welfare`

### `model.equipment.medical-tent` — Medical welfare tent

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/medical-kit/models/medical-tent.glb` (registry path `assets/medical-kit/models/medical-tent.glb`; served from the public root, 142.0 KB)
- **Purpose:** Fictional scenic event medical welfare kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Format / max size:** GLB · max 512.0 KB · shipped 142.0 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game art; generic first aid signage, no protected emblem.
- **Notes:** Game-only visual scenery and inventory; not real medical advice, care, emergency or safety planning.
- **Tags:** `medical-tent`, `medical-welfare`

**3D contract — `model.equipment.medical-tent`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 6.19 × 3.382 × 6.299 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; interactive game camera and day/dusk lights. |
| Bones | None. |
| Bones / nodes | 19 material-based mesh primitives. |
| Materials | Original compact architectural material palette. |
| Collision | Decorative preview only, no gameplay boundary or real engineering specification. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; decorative exterior. |
| Budget | 2,958 triangles, 11 draw primitives; 512 KiB maximum. |
| Runtime / consumer | Original on-demand game inventory; model matching art, no operational simulation. |

### `equipment.thumb.medical-crew` — Medical crew pair

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/medical-kit/images/medical-crew.png` (registry path `assets/medical-kit/images/medical-crew.png`; served from the public root, 250.2 KB)
- **Purpose:** Fictional scenic event medical welfare kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 250.2 KB)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game art; generic first aid signage, no protected emblem.
- **Notes:** Game-only visual scenery and inventory; not real medical advice, care, emergency or safety planning.
- **Tags:** `medical-crew`, `medical-welfare`

### `model.equipment.medical-crew` — Medical crew pair

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/medical-kit/models/medical-crew.glb` (registry path `assets/medical-kit/models/medical-crew.glb`; served from the public root, 157.8 KB)
- **Purpose:** Fictional scenic event medical welfare kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Format / max size:** GLB · max 512.0 KB · shipped 157.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game art; generic first aid signage, no protected emblem.
- **Notes:** Game-only visual scenery and inventory; not real medical advice, care, emergency or safety planning.
- **Tags:** `medical-crew`, `medical-welfare`

**3D contract — `model.equipment.medical-crew`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 1.565 × 1.771 × 0.334 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; interactive game camera and day/dusk lights. |
| Bones | None. |
| Bones / nodes | 19 material-based mesh primitives. |
| Materials | Original compact architectural material palette. |
| Collision | Decorative preview only, no gameplay boundary or real engineering specification. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; decorative exterior. |
| Budget | 6,544 triangles, 11 draw primitives; 512 KiB maximum. |
| Runtime / consumer | Original on-demand game inventory; model matching art, no operational simulation. |

### `equipment.thumb.medical-ambulance` — Medical support ambulance

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/medical-kit/images/medical-ambulance.png` (registry path `assets/medical-kit/images/medical-ambulance.png`; served from the public root, 243.4 KB)
- **Purpose:** Fictional scenic event medical welfare kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 243.4 KB)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game art; generic first aid signage, no protected emblem.
- **Notes:** Game-only visual scenery and inventory; not real medical advice, care, emergency or safety planning.
- **Tags:** `medical-ambulance`, `medical-welfare`

### `model.equipment.medical-ambulance` — Medical support ambulance

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/medical-kit/models/medical-ambulance.glb` (registry path `assets/medical-kit/models/medical-ambulance.glb`; served from the public root, 278.2 KB)
- **Purpose:** Fictional scenic event medical welfare kit.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Format / max size:** GLB · max 512.0 KB · shipped 278.2 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions and matching original image.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original Blender game art; generic first aid signage, no protected emblem.
- **Notes:** Game-only visual scenery and inventory; not real medical advice, care, emergency or safety planning.
- **Tags:** `medical-ambulance`, `medical-welfare`

**3D contract — `model.equipment.medical-ambulance`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 2.52 × 2.695 × 5.875 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; facade faces +Z. |
| Animations | None; interactive game camera and day/dusk lights. |
| Bones | None. |
| Bones / nodes | 19 material-based mesh primitives. |
| Materials | Original compact architectural material palette. |
| Collision | Decorative preview only, no gameplay boundary or real engineering specification. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; decorative exterior. |
| Budget | 6,168 triangles, 16 draw primitives; 512 KiB maximum. |
| Runtime / consumer | Original on-demand game inventory; model matching art, no operational simulation. |

### `equipment.thumb.prolight-mirror-ball` — Mirror ball & scenic goalpost

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/prolight-kit/images/prolight-mirror-ball.png` (registry path `assets/prolight-kit/images/prolight-mirror-ball.png`; served from the public root, 195.0 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 195.0 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game props inspired by public professional lighting categories, not vendor models
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.
- **Tags:** `prolight-mirror-ball`, `prolight-effects`

### `model.equipment.prolight-mirror-ball` — Mirror ball & scenic goalpost

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/prolight-kit/models/prolight-mirror-ball.glb` (registry path `assets/prolight-kit/models/prolight-mirror-ball.glb`; served from the public root, 292.5 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 292.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game props inspired by public professional lighting categories, not vendor models
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.
- **Tags:** `prolight-mirror-ball`, `prolight-effects`

**3D contract — `model.equipment.prolight-mirror-ball`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.61 × 2.7 × 0.75 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor centred. |
| Origin | Floor centre with aperture along local +Z. |
| Animations | Game-only light/particle visuals; mirror rotor animates separately in room preview. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game footprint, not a real engineering specification. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | No engineered connector data. |
| Budget | Under 512 KiB; compact original materials. |
| Runtime / consumer | Room Blueprint, Own Your Event and Kit Showroom. |

### `equipment.thumb.prolight-pinspot` — Focused pinspot

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/prolight-kit/images/prolight-pinspot.png` (registry path `assets/prolight-kit/images/prolight-pinspot.png`; served from the public root, 228.1 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 228.1 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game props inspired by public professional lighting categories, not vendor models
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.
- **Tags:** `prolight-pinspot`, `prolight-effects`

### `model.equipment.prolight-pinspot` — Focused pinspot

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/prolight-kit/models/prolight-pinspot.glb` (registry path `assets/prolight-kit/models/prolight-pinspot.glb`; served from the public root, 180.0 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 180.0 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game props inspired by public professional lighting categories, not vendor models
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.
- **Tags:** `prolight-pinspot`, `prolight-effects`

**3D contract — `model.equipment.prolight-pinspot`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 0.27 × 0.31 × 0.26 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor centred. |
| Origin | Floor centre with aperture along local +Z. |
| Animations | Game-only light/particle visuals; mirror rotor animates separately in room preview. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game footprint, not a real engineering specification. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | No engineered connector data. |
| Budget | Under 512 KiB; compact original materials. |
| Runtime / consumer | Room Blueprint, Own Your Event and Kit Showroom. |

### `equipment.thumb.prolight-led-starcloth` — LED starcloth & support frame

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/prolight-kit/images/prolight-led-starcloth.png` (registry path `assets/prolight-kit/images/prolight-led-starcloth.png`; served from the public root, 301.4 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 301.4 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game props inspired by public professional lighting categories, not vendor models
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.
- **Tags:** `prolight-led-starcloth`, `prolight-effects`

### `model.equipment.prolight-led-starcloth` — LED starcloth & support frame

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/prolight-kit/models/prolight-led-starcloth.glb` (registry path `assets/prolight-kit/models/prolight-led-starcloth.glb`; served from the public root, 318.1 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 318.1 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game props inspired by public professional lighting categories, not vendor models
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.
- **Tags:** `prolight-led-starcloth`, `prolight-effects`

**3D contract — `model.equipment.prolight-led-starcloth`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 3 × 2.21 × 0.5 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor centred. |
| Origin | Floor centre with aperture along local +Z. |
| Animations | Game-only light/particle visuals; mirror rotor animates separately in room preview. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game footprint, not a real engineering specification. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | No engineered connector data. |
| Budget | Under 512 KiB; compact original materials. |
| Runtime / consumer | Room Blueprint, Own Your Event and Kit Showroom. |

### `equipment.thumb.prolight-uv-bar` — UV effect bar

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/prolight-kit/images/prolight-uv-bar.png` (registry path `assets/prolight-kit/images/prolight-uv-bar.png`; served from the public root, 173.7 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 173.7 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game props inspired by public professional lighting categories, not vendor models
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.
- **Tags:** `prolight-uv-bar`, `prolight-effects`

### `model.equipment.prolight-uv-bar` — UV effect bar

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/prolight-kit/models/prolight-uv-bar.glb` (registry path `assets/prolight-kit/models/prolight-uv-bar.glb`; served from the public root, 262.4 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 262.4 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game props inspired by public professional lighting categories, not vendor models
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.
- **Tags:** `prolight-uv-bar`, `prolight-effects`

**3D contract — `model.equipment.prolight-uv-bar`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1 × 0.11 × 0.15 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor centred. |
| Origin | Floor centre with aperture along local +Z. |
| Animations | Game-only light/particle visuals; mirror rotor animates separately in room preview. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game footprint, not a real engineering specification. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | No engineered connector data. |
| Budget | Under 512 KiB; compact original materials. |
| Runtime / consumer | Room Blueprint, Own Your Event and Kit Showroom. |

### `equipment.thumb.prolight-gobo-projector` — Gobo image projector

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/prolight-kit/images/prolight-gobo-projector.png` (registry path `assets/prolight-kit/images/prolight-gobo-projector.png`; served from the public root, 249.1 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 249.1 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game props inspired by public professional lighting categories, not vendor models
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.
- **Tags:** `prolight-gobo-projector`, `prolight-effects`

### `model.equipment.prolight-gobo-projector` — Gobo image projector

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/prolight-kit/models/prolight-gobo-projector.glb` (registry path `assets/prolight-kit/models/prolight-gobo-projector.glb`; served from the public root, 301.9 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 301.9 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game props inspired by public professional lighting categories, not vendor models
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.
- **Tags:** `prolight-gobo-projector`, `prolight-effects`

**3D contract — `model.equipment.prolight-gobo-projector`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 0.31 × 0.34 × 0.41 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor centred. |
| Origin | Floor centre with aperture along local +Z. |
| Animations | Game-only light/particle visuals; mirror rotor animates separately in room preview. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game footprint, not a real engineering specification. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | No engineered connector data. |
| Budget | Under 512 KiB; compact original materials. |
| Runtime / consumer | Room Blueprint, Own Your Event and Kit Showroom. |

### `equipment.thumb.prolight-battery-uplight` — Battery uplight

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/prolight-kit/images/prolight-battery-uplight.png` (registry path `assets/prolight-kit/images/prolight-battery-uplight.png`; served from the public root, 290.0 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 290.0 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game props inspired by public professional lighting categories, not vendor models
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.
- **Tags:** `prolight-battery-uplight`, `prolight-effects`

### `model.equipment.prolight-battery-uplight` — Battery uplight

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/prolight-kit/models/prolight-battery-uplight.glb` (registry path `assets/prolight-kit/models/prolight-battery-uplight.glb`; served from the public root, 205.3 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 205.3 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game props inspired by public professional lighting categories, not vendor models
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.
- **Tags:** `prolight-battery-uplight`, `prolight-effects`

**3D contract — `model.equipment.prolight-battery-uplight`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 0.23 × 0.26 × 0.25 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor centred. |
| Origin | Floor centre with aperture along local +Z. |
| Animations | Game-only light/particle visuals; mirror rotor animates separately in room preview. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game footprint, not a real engineering specification. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | No engineered connector data. |
| Budget | Under 512 KiB; compact original materials. |
| Runtime / consumer | Room Blueprint, Own Your Event and Kit Showroom. |

### `equipment.thumb.prolight-led-tape` — LED tape & scenic channel panel

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/prolight-kit/images/prolight-led-tape.png` (registry path `assets/prolight-kit/images/prolight-led-tape.png`; served from the public root, 200.9 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 200.9 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game props inspired by public professional lighting categories, not vendor models
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.
- **Tags:** `prolight-led-tape`, `prolight-effects`

### `model.equipment.prolight-led-tape` — LED tape & scenic channel panel

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/prolight-kit/models/prolight-led-tape.glb` (registry path `assets/prolight-kit/models/prolight-led-tape.glb`; served from the public root, 412.2 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 412.2 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game props inspired by public professional lighting categories, not vendor models
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.
- **Tags:** `prolight-led-tape`, `prolight-effects`

**3D contract — `model.equipment.prolight-led-tape`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 2 × 0.64 × 0.25 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor centred. |
| Origin | Floor centre with aperture along local +Z. |
| Animations | Game-only light/particle visuals; mirror rotor animates separately in room preview. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game footprint, not a real engineering specification. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | No engineered connector data. |
| Budget | Under 512 KiB; compact original materials. |
| Runtime / consumer | Room Blueprint, Own Your Event and Kit Showroom. |

### `equipment.thumb.prolight-confetti-unit` — Confetti visual-effects unit

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/prolight-kit/images/prolight-confetti-unit.png` (registry path `assets/prolight-kit/images/prolight-confetti-unit.png`; served from the public root, 238.1 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 238.1 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game props inspired by public professional lighting categories, not vendor models
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.
- **Tags:** `prolight-confetti-unit`, `prolight-effects`

### `model.equipment.prolight-confetti-unit` — Confetti visual-effects unit

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/prolight-kit/models/prolight-confetti-unit.glb` (registry path `assets/prolight-kit/models/prolight-confetti-unit.glb`; served from the public root, 166.5 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 166.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game props inspired by public professional lighting categories, not vendor models
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.
- **Tags:** `prolight-confetti-unit`, `prolight-effects`

**3D contract — `model.equipment.prolight-confetti-unit`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 0.35 × 0.55 × 0.41 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor centred. |
| Origin | Floor centre with aperture along local +Z. |
| Animations | Game-only light/particle visuals; mirror rotor animates separately in room preview. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game footprint, not a real engineering specification. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | No engineered connector data. |
| Budget | Under 512 KiB; compact original materials. |
| Runtime / consumer | Room Blueprint, Own Your Event and Kit Showroom. |

### `equipment.thumb.prolight-co2-plume` — CO₂-style visual plume unit

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/prolight-kit/images/prolight-co2-plume.png` (registry path `assets/prolight-kit/images/prolight-co2-plume.png`; served from the public root, 244.8 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 244.8 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game props inspired by public professional lighting categories, not vendor models
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.
- **Tags:** `prolight-co2-plume`, `prolight-effects`

### `model.equipment.prolight-co2-plume` — CO₂-style visual plume unit

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/prolight-kit/models/prolight-co2-plume.glb` (registry path `assets/prolight-kit/models/prolight-co2-plume.glb`; served from the public root, 151.8 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 151.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game props inspired by public professional lighting categories, not vendor models
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.
- **Tags:** `prolight-co2-plume`, `prolight-effects`

**3D contract — `model.equipment.prolight-co2-plume`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 0.3 × 0.49 × 0.36 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor centred. |
| Origin | Floor centre with aperture along local +Z. |
| Animations | Game-only light/particle visuals; mirror rotor animates separately in room preview. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game footprint, not a real engineering specification. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | No engineered connector data. |
| Budget | Under 512 KiB; compact original materials. |
| Runtime / consumer | Room Blueprint, Own Your Event and Kit Showroom. |

### `equipment.thumb.pit-straight-1m` — 1m aluminium pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-straight-1m.png` (registry path `assets/blueprint-kit/images/pit-straight-1m.png`; served from the public root, 75.5 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 75.5 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-straight-1m`, `barrier-variants`

### `model.equipment.pit-straight-1m` — 1m aluminium pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-straight-1m.glb` (registry path `assets/blueprint-kit/models/pit-straight-1m.glb`; served from the public root, 232.4 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 232.4 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-straight-1m`, `barrier-variants`

**3D contract — `model.equipment.pit-straight-1m`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.031 × 1.203 × 1.231 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-angle-45` — 45° aluminium pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-angle-45.png` (registry path `assets/blueprint-kit/images/pit-angle-45.png`; served from the public root, 66.8 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 66.8 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-angle-45`, `barrier-variants`

### `model.equipment.pit-angle-45` — 45° aluminium pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-angle-45.glb` (registry path `assets/blueprint-kit/models/pit-angle-45.glb`; served from the public root, 229.8 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 229.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-angle-45`, `barrier-variants`

**3D contract — `model.equipment.pit-angle-45`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.3833 × 1.2076 × 1.1404 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-angle-22p5` — 22.5° aluminium pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-angle-22p5.png` (registry path `assets/blueprint-kit/images/pit-angle-22p5.png`; served from the public root, 85.0 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 85.0 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-angle-22p5`, `barrier-variants`

### `model.equipment.pit-angle-22p5` — 22.5° aluminium pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-angle-22p5.glb` (registry path `assets/blueprint-kit/models/pit-angle-22p5.glb`; served from the public root, 229.0 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 229.0 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-angle-22p5`, `barrier-variants`

**3D contract — `model.equipment.pit-angle-22p5`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.2317 × 1.2057 × 1.2081 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-angle-11p25` — 11.25° aluminium pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-angle-11p25.png` (registry path `assets/blueprint-kit/images/pit-angle-11p25.png`; served from the public root, 69.9 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 69.9 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-angle-11p25`, `barrier-variants`

### `model.equipment.pit-angle-11p25` — 11.25° aluminium pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-angle-11p25.glb` (registry path `assets/blueprint-kit/models/pit-angle-11p25.glb`; served from the public root, 264.9 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 264.9 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-angle-11p25`, `barrier-variants`

**3D contract — `model.equipment.pit-angle-11p25`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.137 × 1.2044 × 1.2823 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-angle-5p63` — 5.63° aluminium pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-angle-5p63.png` (registry path `assets/blueprint-kit/images/pit-angle-5p63.png`; served from the public root, 71.9 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 71.9 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-angle-5p63`, `barrier-variants`

### `model.equipment.pit-angle-5p63` — 5.63° aluminium pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-angle-5p63.glb` (registry path `assets/blueprint-kit/models/pit-angle-5p63.glb`; served from the public root, 264.9 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 264.9 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-angle-5p63`, `barrier-variants`

**3D contract — `model.equipment.pit-angle-5p63`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.0854 × 1.2037 × 1.2569 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-reverse-angle` — Reverse angle aluminium pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-reverse-angle.png` (registry path `assets/blueprint-kit/images/pit-reverse-angle.png`; served from the public root, 66.6 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 66.6 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-reverse-angle`, `barrier-variants`

### `model.equipment.pit-reverse-angle` — Reverse angle aluminium pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-reverse-angle.glb` (registry path `assets/blueprint-kit/models/pit-reverse-angle.glb`; served from the public root, 219.8 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 219.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-reverse-angle`, `barrier-variants`

**3D contract — `model.equipment.pit-reverse-angle`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.4522 × 1.2076 × 1.1404 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-flexible` — Flexi aluminium pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-flexible.png` (registry path `assets/blueprint-kit/images/pit-flexible.png`; served from the public root, 64.7 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 64.7 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-flexible`, `barrier-variants`

### `model.equipment.pit-flexible` — Flexi aluminium pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-flexible.glb` (registry path `assets/blueprint-kit/models/pit-flexible.glb`; served from the public root, 272.4 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 272.4 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-flexible`, `barrier-variants`

**3D contract — `model.equipment.pit-flexible`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.2881 × 1.2064 × 1.3631 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-gate-1m` — Single front-of-stage gate

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-gate-1m.png` (registry path `assets/blueprint-kit/images/pit-gate-1m.png`; served from the public root, 69.6 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 69.6 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-gate-1m`, `barrier-variants`

### `equipment.thumb.pit-cable-gate` — Cable-entry pit gate

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-cable-gate.png` (registry path `assets/blueprint-kit/images/pit-cable-gate.png`; served from the public root, 80.1 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 80.1 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art inspired by public Mojo cable-entry gate reference; no manufacturer artwork reused.
- **Notes:** Raised perforated leaf and visible lower opening; visual game asset only, not real crowd or cable safety instructions.
- **Tags:** `pit-cable-gate`, `barrier-variants`, `cable-pass-through`

### `model.equipment.pit-gate-1m` — Single front-of-stage gate

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-gate-1m.glb` (registry path `assets/blueprint-kit/models/pit-gate-1m.glb`; served from the public root, 232.8 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 232.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-gate-1m`, `barrier-variants`

**3D contract — `model.equipment.pit-gate-1m`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.031 × 1.203 × 1.231 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `model.equipment.pit-cable-gate` — Cable-entry pit gate

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-cable-gate.glb` (registry path `assets/blueprint-kit/models/pit-cable-gate.glb`; served from the public root, 239.3 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 239.3 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art inspired by public Mojo cable-entry gate reference; no manufacturer artwork reused.
- **Notes:** Raised perforated leaf and visible lower opening; visual game asset only, not real crowd or cable safety instructions.
- **Tags:** `pit-cable-gate`, `barrier-variants`, `cable-pass-through`

**3D contract — `model.equipment.pit-cable-gate`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.073 × 1.181 × 1.190 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-snake-gate` — Snake gate pit section

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-snake-gate.png` (registry path `assets/blueprint-kit/images/pit-snake-gate.png`; served from the public root, 60.5 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 60.5 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-snake-gate`, `barrier-variants`

### `model.equipment.pit-snake-gate` — Snake gate pit section

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-snake-gate.glb` (registry path `assets/blueprint-kit/models/pit-snake-gate.glb`; served from the public root, 271.2 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 271.2 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-snake-gate`, `barrier-variants`

**3D contract — `model.equipment.pit-snake-gate`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.1692 × 1.211 × 1.231 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-gate-2m` — 2m front-of-stage gate

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-gate-2m.png` (registry path `assets/blueprint-kit/images/pit-gate-2m.png`; served from the public root, 94.2 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 94.2 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-gate-2m`, `barrier-variants`

### `model.equipment.pit-gate-2m` — 2m front-of-stage gate

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-gate-2m.glb` (registry path `assets/blueprint-kit/models/pit-gate-2m.glb`; served from the public root, 265.0 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 265.0 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-gate-2m`, `barrier-variants`

**3D contract — `model.equipment.pit-gate-2m`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 2.031 × 1.203 × 1.231 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-end-left` — Stage-left pit end piece

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-end-left.png` (registry path `assets/blueprint-kit/images/pit-end-left.png`; served from the public root, 50.1 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 50.1 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-end-left`, `barrier-variants`

### `model.equipment.pit-end-left` — Stage-left pit end piece

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-end-left.glb` (registry path `assets/blueprint-kit/models/pit-end-left.glb`; served from the public root, 211.2 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 211.2 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-end-left`, `barrier-variants`

**3D contract — `model.equipment.pit-end-left`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 0.724 × 1.1953 × 1.231 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-end-right` — Stage-right pit end piece

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-end-right.png` (registry path `assets/blueprint-kit/images/pit-end-right.png`; served from the public root, 51.0 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 51.0 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-end-right`, `barrier-variants`

### `model.equipment.pit-end-right` — Stage-right pit end piece

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-end-right.glb` (registry path `assets/blueprint-kit/models/pit-end-right.glb`; served from the public root, 211.2 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 211.2 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-end-right`, `barrier-variants`

**3D contract — `model.equipment.pit-end-right`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 0.724 × 1.1953 × 1.231 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-folded` — Folded aluminium pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.1.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-folded.png` (registry path `assets/blueprint-kit/images/pit-folded.png`; served from the public root, 78.2 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 78.2 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Reauthored original game art using user horizontal folded dolly visual reference; no manufacturer artwork reused.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-folded`, `barrier-variants`

### `model.equipment.pit-folded` — Folded aluminium pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.1.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-folded.glb` (registry path `assets/blueprint-kit/models/pit-folded.glb`; served from the public root, 228.1 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 228.1 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Reauthored original game art using user horizontal folded dolly visual reference; no manufacturer artwork reused.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-folded`, `barrier-variants`

**3D contract — `model.equipment.pit-folded`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 0.996 × 0.1081 × 1.19 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-dolly-empty` — Empty pit transport dolly

- **Status:** `production` · **Priority:** P2 · **Version:** 1.1.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-dolly-empty.png` (registry path `assets/blueprint-kit/images/pit-dolly-empty.png`; served from the public root, 19.4 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 19.4 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Reauthored original game art using user horizontal folded dolly visual reference; no manufacturer artwork reused.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-dolly-empty`, `barrier-variants`

### `model.equipment.pit-dolly-empty` — Empty pit transport dolly

- **Status:** `production` · **Priority:** P2 · **Version:** 1.1.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-dolly-empty.glb` (registry path `assets/blueprint-kit/models/pit-dolly-empty.glb`; served from the public root, 96.4 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 96.4 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Reauthored original game art using user horizontal folded dolly visual reference; no manufacturer artwork reused.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-dolly-empty`, `barrier-variants`

**3D contract — `model.equipment.pit-dolly-empty`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.265 × 1.7 × 1.478 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-dolly-loaded` — Loaded dolly · nine folded pit barriers

- **Status:** `production` · **Priority:** P2 · **Version:** 1.1.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-dolly-loaded.png` (registry path `assets/blueprint-kit/images/pit-dolly-loaded.png`; served from the public root, 73.4 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 73.4 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Reauthored original game art using user horizontal folded dolly visual reference; no manufacturer artwork reused.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-dolly-loaded`, `barrier-variants`

### `model.equipment.pit-dolly-loaded` — Loaded dolly · nine folded pit barriers

- **Status:** `production` · **Priority:** P2 · **Version:** 1.1.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-dolly-loaded.glb` (registry path `assets/blueprint-kit/models/pit-dolly-loaded.glb`; served from the public root, 463.0 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 463.0 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Reauthored original game art using user horizontal folded dolly visual reference; no manufacturer artwork reused.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-dolly-loaded`, `barrier-variants`

**3D contract — `model.equipment.pit-dolly-loaded`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.265 × 1.7 × 1.478 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.queue-belt-chrome-black` — Chrome queue belt run · black

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/queue-belt-chrome-black.png` (registry path `assets/blueprint-kit/images/queue-belt-chrome-black.png`; served from the public root, 9.4 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 9.4 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `queue-belt-chrome-black`, `barrier-variants`

### `model.equipment.queue-belt-chrome-black` — Chrome queue belt run · black

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/queue-belt-chrome-black.glb` (registry path `assets/blueprint-kit/models/queue-belt-chrome-black.glb`; served from the public root, 40.8 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 40.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `queue-belt-chrome-black`, `barrier-variants`

**3D contract — `model.equipment.queue-belt-chrome-black`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.56 × 0.99 × 0.28 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.queue-belt-chrome-red` — Chrome queue belt run · red

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/queue-belt-chrome-red.png` (registry path `assets/blueprint-kit/images/queue-belt-chrome-red.png`; served from the public root, 9.2 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 9.2 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `queue-belt-chrome-red`, `barrier-variants`

### `model.equipment.queue-belt-chrome-red` — Chrome queue belt run · red

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/queue-belt-chrome-red.glb` (registry path `assets/blueprint-kit/models/queue-belt-chrome-red.glb`; served from the public root, 40.8 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 40.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art based on Arena public description and user visual references
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `queue-belt-chrome-red`, `barrier-variants`

**3D contract — `model.equipment.queue-belt-chrome-red`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.56 × 0.99 × 0.28 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.steelshield-panel-high` — SteelShield-style high panel

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/steelshield-panel-high.png` (registry path `assets/blueprint-kit/images/steelshield-panel-high.png`; served from the public root, 48.8 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Dimensions / aspect:** 360 × 280 px · 9:7
- **Recommended resolution:** 360 × 280 px
- **Format / transparency / max size:** PNG · transparency required · 64.0 KB max (shipped 48.8 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game-native procedural kit authored for Barrier Logistics
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.
- **Tags:** `steelshield-panel-high`, `barrier-logistics`

### `model.equipment.steelshield-panel-high` — SteelShield-style high panel

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/steelshield-panel-high.glb` (registry path `assets/blueprint-kit/models/steelshield-panel-high.glb`; served from the public root, 51.7 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Format / max size:** GLB · max 256.0 KB · shipped 51.7 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game-native procedural kit authored for Barrier Logistics
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.
- **Tags:** `steelshield-panel-high`, `barrier-logistics`

**3D contract — `model.equipment.steelshield-panel-high`**

| Field | Requirement |
|---|---|
| Physical dimensions | Stylised game stock envelope, not a real equipment rating. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Ground-centred. |
| Origin | Ground centre. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Ground-centred model used by game drawing. |
| Budget | Under 256 KiB; no external textures. |
| Runtime / consumer | src/barrier/logistics-shift.ts and Blueprint kit model cache. |

### `equipment.thumb.steelshield-panel-low` — SteelShield-style low panel

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/steelshield-panel-low.png` (registry path `assets/blueprint-kit/images/steelshield-panel-low.png`; served from the public root, 53.9 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Dimensions / aspect:** 360 × 280 px · 9:7
- **Recommended resolution:** 360 × 280 px
- **Format / transparency / max size:** PNG · transparency required · 64.0 KB max (shipped 53.9 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game-native procedural kit authored for Barrier Logistics
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.
- **Tags:** `steelshield-panel-low`, `barrier-logistics`

### `model.equipment.steelshield-panel-low` — SteelShield-style low panel

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/steelshield-panel-low.glb` (registry path `assets/blueprint-kit/models/steelshield-panel-low.glb`; served from the public root, 51.7 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Format / max size:** GLB · max 256.0 KB · shipped 51.7 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game-native procedural kit authored for Barrier Logistics
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.
- **Tags:** `steelshield-panel-low`, `barrier-logistics`

**3D contract — `model.equipment.steelshield-panel-low`**

| Field | Requirement |
|---|---|
| Physical dimensions | Stylised game stock envelope, not a real equipment rating. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Ground-centred. |
| Origin | Ground centre. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Ground-centred model used by game drawing. |
| Budget | Under 256 KiB; no external textures. |
| Runtime / consumer | src/barrier/logistics-shift.ts and Blueprint kit model cache. |

### `equipment.thumb.steelshield-pedestrian-gate` — SteelShield-style pedestrian gate

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/steelshield-pedestrian-gate.png` (registry path `assets/blueprint-kit/images/steelshield-pedestrian-gate.png`; served from the public root, 44.8 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Dimensions / aspect:** 360 × 280 px · 9:7
- **Recommended resolution:** 360 × 280 px
- **Format / transparency / max size:** PNG · transparency required · 64.0 KB max (shipped 44.8 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game-native procedural kit authored for Barrier Logistics
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.
- **Tags:** `steelshield-pedestrian-gate`, `barrier-logistics`

### `model.equipment.steelshield-pedestrian-gate` — SteelShield-style pedestrian gate

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/steelshield-pedestrian-gate.glb` (registry path `assets/blueprint-kit/models/steelshield-pedestrian-gate.glb`; served from the public root, 64.8 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Format / max size:** GLB · max 256.0 KB · shipped 64.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game-native procedural kit authored for Barrier Logistics
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.
- **Tags:** `steelshield-pedestrian-gate`, `barrier-logistics`

**3D contract — `model.equipment.steelshield-pedestrian-gate`**

| Field | Requirement |
|---|---|
| Physical dimensions | Stylised game stock envelope, not a real equipment rating. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Ground-centred. |
| Origin | Ground centre. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Ground-centred model used by game drawing. |
| Budget | Under 256 KiB; no external textures. |
| Runtime / consumer | src/barrier/logistics-shift.ts and Blueprint kit model cache. |

### `equipment.thumb.steelshield-vehicle-gate` — SteelShield-style vehicle gate

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/steelshield-vehicle-gate.png` (registry path `assets/blueprint-kit/images/steelshield-vehicle-gate.png`; served from the public root, 57.8 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Dimensions / aspect:** 360 × 280 px · 9:7
- **Recommended resolution:** 360 × 280 px
- **Format / transparency / max size:** PNG · transparency required · 64.0 KB max (shipped 57.8 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game-native procedural kit authored for Barrier Logistics
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.
- **Tags:** `steelshield-vehicle-gate`, `barrier-logistics`

### `model.equipment.steelshield-vehicle-gate` — SteelShield-style vehicle gate

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/steelshield-vehicle-gate.glb` (registry path `assets/blueprint-kit/models/steelshield-vehicle-gate.glb`; served from the public root, 89.2 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Format / max size:** GLB · max 256.0 KB · shipped 89.2 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game-native procedural kit authored for Barrier Logistics
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.
- **Tags:** `steelshield-vehicle-gate`, `barrier-logistics`

**3D contract — `model.equipment.steelshield-vehicle-gate`**

| Field | Requirement |
|---|---|
| Physical dimensions | Stylised game stock envelope, not a real equipment rating. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Ground-centred. |
| Origin | Ground centre. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Ground-centred model used by game drawing. |
| Budget | Under 256 KiB; no external textures. |
| Runtime / consumer | src/barrier/logistics-shift.ts and Blueprint kit model cache. |

### `equipment.thumb.mojo-transport-stillage` — Stage barrier transport stillage

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/mojo-transport-stillage.png` (registry path `assets/blueprint-kit/images/mojo-transport-stillage.png`; served from the public root, 15.0 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Dimensions / aspect:** 360 × 280 px · 9:7
- **Recommended resolution:** 360 × 280 px
- **Format / transparency / max size:** PNG · transparency required · 64.0 KB max (shipped 15.0 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game-native procedural kit authored for Barrier Logistics
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.
- **Tags:** `mojo-transport-stillage`, `barrier-logistics`

### `model.equipment.mojo-transport-stillage` — Stage barrier transport stillage

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/mojo-transport-stillage.glb` (registry path `assets/blueprint-kit/models/mojo-transport-stillage.glb`; served from the public root, 41.8 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Format / max size:** GLB · max 256.0 KB · shipped 41.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game-native procedural kit authored for Barrier Logistics
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.
- **Tags:** `mojo-transport-stillage`, `barrier-logistics`

**3D contract — `model.equipment.mojo-transport-stillage`**

| Field | Requirement |
|---|---|
| Physical dimensions | Stylised game stock envelope, not a real equipment rating. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Ground-centred. |
| Origin | Ground centre. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Ground-centred model used by game drawing. |
| Budget | Under 256 KiB; no external textures. |
| Runtime / consumer | src/barrier/logistics-shift.ts and Blueprint kit model cache. |

### `equipment.thumb.steelshield-transport-stillage` — SteelShield transport stillage

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/steelshield-transport-stillage.png` (registry path `assets/blueprint-kit/images/steelshield-transport-stillage.png`; served from the public root, 53.0 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Dimensions / aspect:** 360 × 280 px · 9:7
- **Recommended resolution:** 360 × 280 px
- **Format / transparency / max size:** PNG · transparency required · 64.0 KB max (shipped 53.0 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game-native procedural kit authored for Barrier Logistics
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.
- **Tags:** `steelshield-transport-stillage`, `barrier-logistics`

### `model.equipment.steelshield-transport-stillage` — SteelShield transport stillage

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/steelshield-transport-stillage.glb` (registry path `assets/blueprint-kit/models/steelshield-transport-stillage.glb`; served from the public root, 48.9 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Format / max size:** GLB · max 256.0 KB · shipped 48.9 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game-native procedural kit authored for Barrier Logistics
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.
- **Tags:** `steelshield-transport-stillage`, `barrier-logistics`

**3D contract — `model.equipment.steelshield-transport-stillage`**

| Field | Requirement |
|---|---|
| Physical dimensions | Stylised game stock envelope, not a real equipment rating. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Ground-centred. |
| Origin | Ground centre. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Ground-centred model used by game drawing. |
| Budget | Under 256 KiB; no external textures. |
| Runtime / consumer | src/barrier/logistics-shift.ts and Blueprint kit model cache. |

### `equipment.thumb.stage-hardware-tin` — Green hardware ammo tin

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/stage-hardware-tin.png` (registry path `assets/blueprint-kit/images/stage-hardware-tin.png`; served from the public root, 10.2 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Dimensions / aspect:** 360 × 280 px · 9:7
- **Recommended resolution:** 360 × 280 px
- **Format / transparency / max size:** PNG · transparency required · 64.0 KB max (shipped 10.2 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game-native procedural kit authored for Barrier Logistics
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.
- **Tags:** `stage-hardware-tin`, `barrier-logistics`

### `model.equipment.stage-hardware-tin` — Green hardware ammo tin

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/stage-hardware-tin.glb` (registry path `assets/blueprint-kit/models/stage-hardware-tin.glb`; served from the public root, 32.0 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Format / max size:** GLB · max 256.0 KB · shipped 32.0 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game-native procedural kit authored for Barrier Logistics
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.
- **Tags:** `stage-hardware-tin`, `barrier-logistics`

**3D contract — `model.equipment.stage-hardware-tin`**

| Field | Requirement |
|---|---|
| Physical dimensions | Stylised game stock envelope, not a real equipment rating. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Ground-centred. |
| Origin | Ground centre. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Ground-centred model used by game drawing. |
| Budget | Under 256 KiB; no external textures. |
| Runtime / consumer | src/barrier/logistics-shift.ts and Blueprint kit model cache. |

### `equipment.thumb.steeldeck_4x2` — Steeldeck 4 × 2 thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/steeldeck_4x2.png` (registry path `src/render/equipment-thumbs/steeldeck_4x2.png`; bundled by Vite from source, 7.0 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Steeldeck 4 × 2.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 7.0 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/steeldeck_4x2.png; set path to "assets/equipment/thumbs/steeldeck_4x2.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Steeldeck 4 × 2 matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `steeldeck_4x2`

### `equipment.thumb.flight_small` — Small Flight Case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/flight_small.png` (registry path `src/render/equipment-thumbs/flight_small.png`; bundled by Vite from source, 15.7 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Small Flight Case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 15.7 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/flight_small.png; set path to "assets/equipment/thumbs/flight_small.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Small Flight Case matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `flight_small`

### `equipment.thumb.ratchet_strap` — Ratchet Strap Bag thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/ratchet_strap.png` (registry path `src/render/equipment-thumbs/ratchet_strap.png`; bundled by Vite from source, 15.9 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Ratchet Strap Bag.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 15.9 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/ratchet_strap.png; set path to "assets/equipment/thumbs/ratchet_strap.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Ratchet Strap Bag matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `ratchet_strap`

### `equipment.thumb.flight_medium` — Medium Flight Case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/flight_medium.png` (registry path `src/render/equipment-thumbs/flight_medium.png`; bundled by Vite from source, 14.1 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Medium Flight Case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 14.1 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/flight_medium.png; set path to "assets/equipment/thumbs/flight_medium.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Medium Flight Case matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `flight_medium`

### `equipment.thumb.deck_legs_short` — Deck Legs — Short thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/deck_legs_short.png` (registry path `src/render/equipment-thumbs/deck_legs_short.png`; bundled by Vite from source, 8.3 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Deck Legs — Short.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 8.3 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/deck_legs_short.png; set path to "assets/equipment/thumbs/deck_legs_short.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Deck Legs — Short matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `deck_legs_short`

### `equipment.thumb.steeldeck_4x4` — Steeldeck 4 × 4 thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/steeldeck_4x4.png` (registry path `src/render/equipment-thumbs/steeldeck_4x4.png`; bundled by Vite from source, 6.9 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Steeldeck 4 × 4.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 6.9 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/steeldeck_4x4.png; set path to "assets/equipment/thumbs/steeldeck_4x4.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Steeldeck 4 × 4 matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `steeldeck_4x4`

### `equipment.thumb.deck_legs_long` — Deck Legs — Long thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/deck_legs_long.png` (registry path `src/render/equipment-thumbs/deck_legs_long.png`; bundled by Vite from source, 6.1 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Deck Legs — Long.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 6.1 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/deck_legs_long.png; set path to "assets/equipment/thumbs/deck_legs_long.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Deck Legs — Long matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `deck_legs_long`

### `equipment.thumb.steeldeck_8x2` — Steeldeck 8 × 2 thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/steeldeck_8x2.png` (registry path `src/render/equipment-thumbs/steeldeck_8x2.png`; bundled by Vite from source, 5.8 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Steeldeck 8 × 2.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 5.8 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/steeldeck_8x2.png; set path to "assets/equipment/thumbs/steeldeck_8x2.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Steeldeck 8 × 2 matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `steeldeck_8x2`

### `equipment.thumb.pa_speaker` — PA Speaker thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/pa_speaker.png` (registry path `src/render/equipment-thumbs/pa_speaker.png`; bundled by Vite from source, 11.4 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the PA Speaker.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 11.4 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/pa_speaker.png; set path to "assets/equipment/thumbs/pa_speaker.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the PA Speaker matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `pa_speaker`

### `equipment.thumb.cable_trunk` — Cable Trunk thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/cable_trunk.png` (registry path `src/render/equipment-thumbs/cable_trunk.png`; bundled by Vite from source, 14.4 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Cable Trunk.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 14.4 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Cable Trunk matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `cable_trunk`

### `equipment.thumb.touring_rack` — Touring Rack on Castors thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/touring_rack.png` (registry path `src/render/equipment-thumbs/touring_rack.png`; bundled by Vite from source, 1.6 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Touring Rack on Castors.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 1.6 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Touring Rack on Castors matching the in-game 3D model: dark transport kit, bright studio lighting, transparent background, no floor shadow. 160×160 bundled thumbnail.
- **Notes:** Combined Kit Inventory — new truck stock (catalog only; not in generated career manifests).
- **Tags:** `equipment`, `thumbnail`, `touring_rack`

### `equipment.thumb.led_dolly` — LED Panel Dolly thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/led_dolly.png` (registry path `src/render/equipment-thumbs/led_dolly.png`; bundled by Vite from source, 1.4 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the LED Panel Dolly.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 1.4 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the LED Panel Dolly matching the in-game 3D model: dark transport kit, bright studio lighting, transparent background, no floor shadow. 160×160 bundled thumbnail.
- **Notes:** Combined Kit Inventory — new truck stock (catalog only; not in generated career manifests).
- **Tags:** `equipment`, `thumbnail`, `led_dolly`

### `equipment.thumb.base_plate_dolly` — Base Plate Dolly thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/base_plate_dolly.png` (registry path `src/render/equipment-thumbs/base_plate_dolly.png`; bundled by Vite from source, 14.4 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Base Plate Dolly — Four Loaded.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 14.4 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Approved LOAD OUT Blueprint and 3D kit handover (21 Dec 2026).
- **Creative direction:** Crisp isometric thumbnail of the loaded four-plate base plate dolly: galvanised silver frame, four blue castors, stacked flat black plates, transparent background. 160×160 bundled thumbnail.
- **Notes:** Handover 3D kit — one truck cargo object for the loaded dolly; each loose base plate maps to the existing base-plate Blueprint piece (catalog only; not in generated career manifests).
- **Tags:** `equipment`, `thumbnail`, `base_plate_dolly`

### `equipment.thumb.cargo-pipe-drape-pole-case` — Wheeled Pole Case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/cargo-pipe-drape-pole-case.png` (registry path `src/render/equipment-thumbs/cargo-pipe-drape-pole-case.png`; bundled by Vite from source, 8.7 KB)
- **Purpose:** Wheeled pole case thumbnail for the Pipe & Drape carrier with two uprights and one crossbar.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 8.7 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Approved LOAD OUT Complete Pipe and Drape Kit v2 (21 Dec 2026).
- **Creative direction:** Exact supplied 160×160 bundled thumbnail from the Complete Pipe and Drape Kit v2 handover; transparent background.
- **Notes:** Handover Pipe & Drape v2 — one of three cargo carriers that pack one bay.
- **Tags:** `equipment`, `thumbnail`, `cargo-pipe-drape-pole-case`

### `equipment.thumb.cargo-pipe-drape-bag` — Zipped Drape Bag thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/cargo-pipe-drape-bag.png` (registry path `src/render/equipment-thumbs/cargo-pipe-drape-bag.png`; bundled by Vite from source, 13.9 KB)
- **Purpose:** Zipped drape bag thumbnail for the Pipe & Drape carrier holding one folded black drape.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 13.9 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Approved LOAD OUT Complete Pipe and Drape Kit v2 (21 Dec 2026).
- **Creative direction:** Exact supplied 160×160 bundled thumbnail from the Complete Pipe and Drape Kit v2 handover; transparent background.
- **Notes:** Handover Pipe & Drape v2 — one of three cargo carriers that pack one bay.
- **Tags:** `equipment`, `thumbnail`, `cargo-pipe-drape-bag`

### `equipment.thumb.cargo-pipe-drape-base-trolley` — Two-Base Trolley thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/cargo-pipe-drape-base-trolley.png` (registry path `src/render/equipment-thumbs/cargo-pipe-drape-base-trolley.png`; bundled by Vite from source, 25.0 KB)
- **Purpose:** Two-base trolley thumbnail for the Pipe & Drape carrier holding two weighted bases. Not the four-plate truss dolly.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 25.0 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Approved LOAD OUT Complete Pipe and Drape Kit v2 (21 Dec 2026).
- **Creative direction:** Exact supplied 160×160 bundled thumbnail from the Complete Pipe and Drape Kit v2 handover; transparent background.
- **Notes:** Handover Pipe & Drape v2 — one of three cargo carriers that pack one bay.
- **Tags:** `equipment`, `thumbnail`, `cargo-pipe-drape-base-trolley`

### `equipment.thumb.flight_large` — Large Flight Case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/flight_large.png` (registry path `src/render/equipment-thumbs/flight_large.png`; bundled by Vite from source, 14.9 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Large Flight Case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 14.9 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/flight_large.png; set path to "assets/equipment/thumbs/flight_large.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Large Flight Case matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `flight_large`

### `equipment.thumb.subwoofer` — Subwoofer thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/subwoofer.png` (registry path `src/render/equipment-thumbs/subwoofer.png`; bundled by Vite from source, 14.4 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Subwoofer.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 14.4 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/subwoofer.png; set path to "assets/equipment/thumbs/subwoofer.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Subwoofer matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `subwoofer`

### `equipment.thumb.pallet` — UK Timber Pallet

- **Status:** `production` · **Priority:** P2 · **Version:** 2.0.0
- **Location / filename:** `public/assets/festival-kit/images/pallet.png` (registry path `assets/festival-kit/images/pallet.png`; served from the public root, 138.8 KB)
- **Purpose:** Original open-deck game pallet for catalogue inspection and cargo visuals.
- **Screens:** `kit-showroom`, `forklift-frenzy`, `truck-loading`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 138.8 KB)
- **Replacement instructions:** Retain matching open fork apertures, deck slats, blocks and runners.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original native LOAD OUT model; rendered directly from indexed GLB in Blender.
- **Notes:** Illustrative game visual, not actual load rating or engineering specification.
- **Tags:** `pallet`, `forklift`

### `equipment.thumb.steeldeck_8x4` — Steeldeck 8 × 4 thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/steeldeck_8x4.png` (registry path `src/render/equipment-thumbs/steeldeck_8x4.png`; bundled by Vite from source, 6.4 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Steeldeck 8 × 4.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 6.4 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/steeldeck_8x4.png; set path to "assets/equipment/thumbs/steeldeck_8x4.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Steeldeck 8 × 4 matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `steeldeck_8x4`

### `equipment.thumb.pipe_drape` — Pipe & Drape Bundle thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/pipe_drape.png` (registry path `src/render/equipment-thumbs/pipe_drape.png`; bundled by Vite from source, 12.6 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Pipe & Drape Bundle.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 12.6 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/pipe_drape.png; set path to "assets/equipment/thumbs/pipe_drape.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Pipe & Drape Bundle matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `pipe_drape`

### `equipment.thumb.lighting_case` — Lighting Case — Fragile thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/lighting_case.png` (registry path `src/render/equipment-thumbs/lighting_case.png`; bundled by Vite from source, 13.0 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Lighting Case — Fragile.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 13.0 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/lighting_case.png; set path to "assets/equipment/thumbs/lighting_case.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Lighting Case — Fragile matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `lighting_case`

### `equipment.thumb.truss_short` — Truss — 2 m thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/truss_short.png` (registry path `src/render/equipment-thumbs/truss_short.png`; bundled by Vite from source, 19.2 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Truss — 2 m.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 19.2 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/truss_short.png; set path to "assets/equipment/thumbs/truss_short.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Truss — 2 m matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `truss_short`

### `equipment.thumb.pedestrian_barrier` — Pedestrian Barrier thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/pedestrian_barrier.png` (registry path `src/render/equipment-thumbs/pedestrian_barrier.png`; bundled by Vite from source, 9.1 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Pedestrian Barrier.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 9.1 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/pedestrian_barrier.png; set path to "assets/equipment/thumbs/pedestrian_barrier.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Pedestrian Barrier matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `pedestrian_barrier`

### `equipment.thumb.cable_ramp` — Cable Ramp thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/cable_ramp.png` (registry path `src/render/equipment-thumbs/cable_ramp.png`; bundled by Vite from source, 6.9 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Cable Ramp.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 6.9 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_ramp.png; set path to "assets/equipment/thumbs/cable_ramp.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Cable Ramp matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `cable_ramp`

### `equipment.thumb.cable-ramp-pallet` — Pallet · 8 cable ramps

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/images/cable-ramp-pallet.png` (registry path `assets/festival-kit/images/cable-ramp-pallet.png`; served from the public root, 249.0 KB)
- **Purpose:** Packed existing game cargo used in Ramp Round-Up forklift shift.
- **Screens:** `kit-showroom`, `forklift-frenzy`, `truck-loading`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 249.0 KB)
- **Replacement instructions:** Retain eight original ramp sections and one timber pallet, matching thumbnail and game envelope.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original native LOAD OUT cable ramp and pallet geometry, shared indexed GLB; actual model rendered in Blender.
- **Notes:** Eight cable_ramp items and one timber pallet, virtual game dimensions/mass; no actual load plan or load rating.
- **Tags:** `cable-ramp-pallet`, `cable_ramp`, `pallet`, `forklift`

### `model.equipment.cable-ramp-pallet` — Pallet · 8 cable ramps

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/cable-ramp-pallet.glb` (registry path `assets/festival-kit/models/cable-ramp-pallet.glb`; served from the public root, 248.4 KB)
- **Purpose:** Packed existing game cargo used in Ramp Round-Up forklift shift.
- **Screens:** `kit-showroom`, `forklift-frenzy`, `truck-loading`
- **Format / max size:** GLB · max 512.0 KB · shipped 248.4 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Retain eight original ramp sections and one timber pallet, matching thumbnail and game envelope.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original native LOAD OUT cable ramp and pallet geometry, shared indexed GLB; actual model rendered in Blender.
- **Notes:** Eight cable_ramp items and one timber pallet, virtual game dimensions/mass; no actual load plan or load rating.
- **Tags:** `cable-ramp-pallet`, `cable_ramp`, `pallet`, `forklift`

**3D contract — `model.equipment.cable-ramp-pallet`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual envelope: 1.44 × 0.695 × 0.95 m. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; 0.5m-cell cargo fit. |
| Animations | None; native forklift movement. |
| Bones | None. |
| Bones / nodes | Three shared indexed mesh assets, eight ramp occurrences, pallet and straps. |
| Materials | Original compact vertex-coloured palette. |
| Collision | 3 × 2 × 2 game cells, no real engineering specification. |
| Attachments | Original packed visual, no gameplay strap physics. |
| Loading points | Game forklift carrier only. |
| Connection points | None. |
| Budget | 254,344 bytes; 512 KiB maximum. |
| Runtime / consumer | On-demand registered packed model and original procedural fallback, same eight pieces. |

### `model.equipment.pallet-steel` — Steel Slatted Pallet

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/pallet-steel.glb` (registry path `assets/festival-kit/models/pallet-steel.glb`; served from the public root, 21.5 KB)
- **Purpose:** Original open-deck game pallet for catalogue inspection and cargo visuals.
- **Screens:** `kit-showroom`, `forklift-frenzy`, `truck-loading`
- **Format / max size:** GLB · max 512.0 KB · shipped 21.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Retain matching open fork apertures, deck slats, blocks and runners.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original native LOAD OUT model; rendered directly from indexed GLB in Blender.
- **Notes:** Illustrative game visual, not actual load rating or engineering specification.
- **Tags:** `pallet`, `forklift`, `pallet-steel`

**3D contract — `model.equipment.pallet-steel`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.20 × 0.16 × 1.00 m |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; 0.5m-cell cargo fit. |
| Animations | None; native forklift movement. |
| Bones | None. |
| Bones / nodes | Single original indexed vertex-coloured open-deck mesh. |
| Materials | Original compact vertex-coloured palette. |
| Collision | Legacy virtual cargo envelope; no physics change. |
| Attachments | None. |
| Loading points | Illustrative open fork channels; game collision independent. |
| Connection points | None. |
| Budget | 254,344 bytes; 512 KiB maximum. |
| Runtime / consumer | On-demand registered native model; matching open-deck procedural geometry. |

### `equipment.thumb.pallet-steel` — Steel Slatted Pallet

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/images/pallet-steel.png` (registry path `assets/festival-kit/images/pallet-steel.png`; served from the public root, 134.0 KB)
- **Purpose:** Original open-deck game pallet for catalogue inspection and cargo visuals.
- **Screens:** `kit-showroom`, `forklift-frenzy`, `truck-loading`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 134.0 KB)
- **Replacement instructions:** Retain matching open fork apertures, deck slats, blocks and runners.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original native LOAD OUT model; rendered directly from indexed GLB in Blender.
- **Notes:** Illustrative game visual, not actual load rating or engineering specification.
- **Tags:** `pallet`, `forklift`, `pallet-steel`

### `model.equipment.pallet-euro` — Euro Timber Pallet

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/pallet-euro.glb` (registry path `assets/festival-kit/models/pallet-euro.glb`; served from the public root, 45.4 KB)
- **Purpose:** Original open-deck game pallet for catalogue inspection and cargo visuals.
- **Screens:** `kit-showroom`, `forklift-frenzy`, `truck-loading`
- **Format / max size:** GLB · max 512.0 KB · shipped 45.4 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Retain matching open fork apertures, deck slats, blocks and runners.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original native LOAD OUT model; rendered directly from indexed GLB in Blender.
- **Notes:** Illustrative game visual, not actual load rating or engineering specification.
- **Tags:** `pallet`, `forklift`, `pallet-euro`

**3D contract — `model.equipment.pallet-euro`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.20 × 0.144 × 0.80 m |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; 0.5m-cell cargo fit. |
| Animations | None; native forklift movement. |
| Bones | None. |
| Bones / nodes | Single original indexed vertex-coloured open-deck mesh. |
| Materials | Original compact vertex-coloured palette. |
| Collision | Legacy virtual cargo envelope; no physics change. |
| Attachments | None. |
| Loading points | Illustrative open fork channels; game collision independent. |
| Connection points | None. |
| Budget | 254,344 bytes; 512 KiB maximum. |
| Runtime / consumer | On-demand registered native model; matching open-deck procedural geometry. |

### `equipment.thumb.pallet-euro` — Euro Timber Pallet

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/images/pallet-euro.png` (registry path `assets/festival-kit/images/pallet-euro.png`; served from the public root, 125.3 KB)
- **Purpose:** Original open-deck game pallet for catalogue inspection and cargo visuals.
- **Screens:** `kit-showroom`, `forklift-frenzy`, `truck-loading`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 125.3 KB)
- **Replacement instructions:** Retain matching open fork apertures, deck slats, blocks and runners.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original native LOAD OUT model; rendered directly from indexed GLB in Blender.
- **Notes:** Illustrative game visual, not actual load rating or engineering specification.
- **Tags:** `pallet`, `forklift`, `pallet-euro`

### `model.equipment.pallet` — UK Timber Pallet

- **Status:** `production` · **Priority:** P2 · **Version:** 2.0.0
- **Location / filename:** `public/assets/festival-kit/models/pallet.glb` (registry path `assets/festival-kit/models/pallet.glb`; served from the public root, 57.5 KB)
- **Purpose:** Original open-deck game pallet for catalogue inspection and cargo visuals.
- **Screens:** `kit-showroom`, `forklift-frenzy`, `truck-loading`
- **Format / max size:** GLB · max 512.0 KB · shipped 57.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Retain matching open fork apertures, deck slats, blocks and runners.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original native LOAD OUT model; rendered directly from indexed GLB in Blender.
- **Notes:** Illustrative game visual, not actual load rating or engineering specification.
- **Tags:** `pallet`, `forklift`

**3D contract — `model.equipment.pallet`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.20 × 0.15 × 1.00 m |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | Original approximate 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; 0.5m-cell cargo fit. |
| Animations | None; native forklift movement. |
| Bones | None. |
| Bones / nodes | Single original indexed vertex-coloured open-deck mesh. |
| Materials | Original compact vertex-coloured palette. |
| Collision | Legacy virtual cargo envelope; no physics change. |
| Attachments | None. |
| Loading points | Illustrative open fork channels; game collision independent. |
| Connection points | None. |
| Budget | 254,344 bytes; 512 KiB maximum. |
| Runtime / consumer | On-demand registered native model; matching open-deck procedural geometry. |

### `equipment.thumb.moving_head_case` — Moving-Head Case — Fragile thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/moving_head_case.png` (registry path `src/render/equipment-thumbs/moving_head_case.png`; bundled by Vite from source, 13.7 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Moving-Head Case — Fragile.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 13.7 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/moving_head_case.png; set path to "assets/equipment/thumbs/moving_head_case.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Moving-Head Case — Fragile matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `moving_head_case`

### `equipment.thumb.truss_long` — Truss — 4 m thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/truss_long.png` (registry path `src/render/equipment-thumbs/truss_long.png`; bundled by Vite from source, 14.5 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Truss — 4 m.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 14.5 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/truss_long.png; set path to "assets/equipment/thumbs/truss_long.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Truss — 4 m matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `truss_long`

### `equipment.thumb.equipment_crate` — Equipment Crate thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/equipment_crate.png` (registry path `src/render/equipment-thumbs/equipment_crate.png`; bundled by Vite from source, 12.9 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Equipment Crate.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 12.9 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/equipment_crate.png; set path to "assets/equipment/thumbs/equipment_crate.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Equipment Crate matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `equipment_crate`

### `equipment.thumb.line_array_dolly` — Line-Array Speaker Dolly thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/line_array_dolly.png` (registry path `src/render/equipment-thumbs/line_array_dolly.png`; bundled by Vite from source, 15.5 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Line-Array Speaker Dolly.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 15.5 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/line_array_dolly.png; set path to "assets/equipment/thumbs/line_array_dolly.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Line-Array Speaker Dolly matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `line_array_dolly`

### `equipment.thumb.stillage` — Blue Stillage thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/stillage.png` (registry path `src/render/equipment-thumbs/stillage.png`; bundled by Vite from source, 17.2 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Blue Stillage.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 17.2 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/stillage.png; set path to "assets/equipment/thumbs/stillage.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Blue Stillage matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `stillage`

### `equipment.thumb.furniture_stack` — Stacked Event Chairs thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/furniture_stack.png` (registry path `src/render/equipment-thumbs/furniture_stack.png`; bundled by Vite from source, 11.7 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Stacked Event Chairs.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 11.7 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/furniture_stack.png; set path to "assets/equipment/thumbs/furniture_stack.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Stacked Event Chairs matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `furniture_stack`

### `equipment.thumb.heras_fence` — Heras Fence Panel thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/heras_fence.png` (registry path `src/render/equipment-thumbs/heras_fence.png`; bundled by Vite from source, 11.3 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Heras Fence Panel.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 11.3 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/heras_fence.png; set path to "assets/equipment/thumbs/heras_fence.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Heras Fence Panel matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `heras_fence`

### `equipment.thumb.fence_foot` — Heras Fence Foot thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/fence_foot.png` (registry path `src/render/equipment-thumbs/fence_foot.png`; bundled by Vite from source, 11.3 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Heras Fence Foot.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 11.3 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/fence_foot.png; set path to "assets/equipment/thumbs/fence_foot.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Heras Fence Foot matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `fence_foot`

### `equipment.thumb.scaffold_tubes` — Scaffold Tube Bundle thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/scaffold_tubes.png` (registry path `src/render/equipment-thumbs/scaffold_tubes.png`; bundled by Vite from source, 9.8 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Scaffold Tube Bundle.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 9.8 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/scaffold_tubes.png; set path to "assets/equipment/thumbs/scaffold_tubes.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Scaffold Tube Bundle matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `scaffold_tubes`

### `equipment.thumb.alideck_4x4` — Alideck 4 × 4 thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/alideck_4x4.png` (registry path `src/render/equipment-thumbs/alideck_4x4.png`; bundled by Vite from source, 6.3 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Alideck 4 × 4.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 6.3 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/alideck_4x4.png; set path to "assets/equipment/thumbs/alideck_4x4.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Alideck 4 × 4 matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `alideck_4x4`

### `equipment.thumb.alideck_4x2` — Alideck 4 × 2 thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/alideck_4x2.png` (registry path `src/render/equipment-thumbs/alideck_4x2.png`; bundled by Vite from source, 6.3 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Alideck 4 × 2.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 6.3 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/alideck_4x2.png; set path to "assets/equipment/thumbs/alideck_4x2.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Alideck 4 × 2 matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `alideck_4x2`

### `equipment.thumb.alideck_8x4` — Alideck 8 × 4 thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/alideck_8x4.png` (registry path `src/render/equipment-thumbs/alideck_8x4.png`; bundled by Vite from source, 6.0 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Alideck 8 × 4.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 6.0 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/alideck_8x4.png; set path to "assets/equipment/thumbs/alideck_8x4.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Alideck 8 × 4 matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `alideck_8x4`

### `equipment.thumb.alideck_8x2` — Alideck 8 × 2 thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/alideck_8x2.png` (registry path `src/render/equipment-thumbs/alideck_8x2.png`; bundled by Vite from source, 5.4 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Alideck 8 × 2.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 5.4 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/alideck_8x2.png; set path to "assets/equipment/thumbs/alideck_8x2.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Alideck 8 × 2 matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `alideck_8x2`

### `equipment.thumb.flight_wheeled` — Wheeled Flight Case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/flight_wheeled.png` (registry path `src/render/equipment-thumbs/flight_wheeled.png`; bundled by Vite from source, 13.7 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Wheeled Flight Case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 13.7 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/flight_wheeled.png; set path to "assets/equipment/thumbs/flight_wheeled.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Wheeled Flight Case matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `flight_wheeled`

### `equipment.thumb.ladder_step` — Folding Stepladder thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/ladder_step.png` (registry path `src/render/equipment-thumbs/ladder_step.png`; bundled by Vite from source, 9.7 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Folding Stepladder.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 9.7 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/ladder_step.png; set path to "assets/equipment/thumbs/ladder_step.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Folding Stepladder matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `ladder_step`

### `equipment.thumb.ladder_extension` — Extension Ladder thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/ladder_extension.png` (registry path `src/render/equipment-thumbs/ladder_extension.png`; bundled by Vite from source, 6.2 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Extension Ladder.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 6.2 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/ladder_extension.png; set path to "assets/equipment/thumbs/ladder_extension.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Extension Ladder matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `ladder_extension`

### `equipment.thumb.truss_1m` — Truss — 1 m thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/truss_1m.png` (registry path `src/render/equipment-thumbs/truss_1m.png`; bundled by Vite from source, 19.8 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Truss — 1 m.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 19.8 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/truss_1m.png; set path to "assets/equipment/thumbs/truss_1m.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Truss — 1 m matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `truss_1m`

### `equipment.thumb.truss_3m` — Truss — 3 m thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/truss_3m.png` (registry path `src/render/equipment-thumbs/truss_3m.png`; bundled by Vite from source, 16.4 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Truss — 3 m.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 16.4 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/truss_3m.png; set path to "assets/equipment/thumbs/truss_3m.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Truss — 3 m matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `truss_3m`

### `equipment.thumb.truss_corner` — Truss — 90° Corner thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/truss_corner.png` (registry path `src/render/equipment-thumbs/truss_corner.png`; bundled by Vite from source, 15.4 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Truss — 90° Corner.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 15.4 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/truss_corner.png; set path to "assets/equipment/thumbs/truss_corner.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Truss — 90° Corner matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `truss_corner`

### `equipment.thumb.cdj_case` — CDJ Flight Case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/cdj_case.png` (registry path `src/render/equipment-thumbs/cdj_case.png`; bundled by Vite from source, 9.5 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the CDJ Flight Case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 9.5 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cdj_case.png; set path to "assets/equipment/thumbs/cdj_case.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the CDJ Flight Case matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `cdj_case`

### `equipment.thumb.laptop_case` — Laptop Case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/laptop_case.png` (registry path `src/render/equipment-thumbs/laptop_case.png`; bundled by Vite from source, 10.2 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Laptop Case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 10.2 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/laptop_case.png; set path to "assets/equipment/thumbs/laptop_case.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Laptop Case matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `laptop_case`

### `equipment.thumb.speaker_stand_bag` — Speaker Stand Bag thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/speaker_stand_bag.png` (registry path `src/render/equipment-thumbs/speaker_stand_bag.png`; bundled by Vite from source, 7.1 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Speaker Stand Bag.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 7.1 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/speaker_stand_bag.png; set path to "assets/equipment/thumbs/speaker_stand_bag.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Speaker Stand Bag matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `speaker_stand_bag`

### `equipment.thumb.scenic_flat_tall` — Scenic Flat — 8 × 4 ft thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/scenic_flat_tall.png` (registry path `src/render/equipment-thumbs/scenic_flat_tall.png`; bundled by Vite from source, 5.4 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Scenic Flat — 8 × 4 ft.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 5.4 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/scenic_flat_tall.png; set path to "assets/equipment/thumbs/scenic_flat_tall.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Scenic Flat — 8 × 4 ft matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `scenic_flat_tall`

### `equipment.thumb.scenic_flat_half` — Scenic Flat — 4 × 4 ft thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/scenic_flat_half.png` (registry path `src/render/equipment-thumbs/scenic_flat_half.png`; bundled by Vite from source, 7.5 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Scenic Flat — 4 × 4 ft.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 7.5 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/scenic_flat_half.png; set path to "assets/equipment/thumbs/scenic_flat_half.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Scenic Flat — 4 × 4 ft matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `scenic_flat_half`

### `equipment.thumb.tv_case` — TV Screen Flight Case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/tv_case.png` (registry path `src/render/equipment-thumbs/tv_case.png`; bundled by Vite from source, 14.4 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the TV Screen Flight Case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 14.4 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/tv_case.png; set path to "assets/equipment/thumbs/tv_case.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the TV Screen Flight Case matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `tv_case`

### `equipment.thumb.weight_skate` — Weight Skate XL — 20 Stage Weights thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/weight_skate.png` (registry path `src/render/equipment-thumbs/weight_skate.png`; bundled by Vite from source, 20.4 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Weight Skate XL — 20 Stage Weights.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 20.4 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/weight_skate.png; set path to "assets/equipment/thumbs/weight_skate.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Weight Skate XL — 20 Stage Weights matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `weight_skate`

### `equipment.thumb.pedestrian-barrier-stillage` — pedestrian barrier stillage thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/pedestrian-barrier-stillage.png` (registry path `src/render/equipment-thumbs/pedestrian-barrier-stillage.png`; bundled by Vite from source, 20.1 KB)
- **Purpose:** Inventory thumbnail for pedestrian-barrier-stillage.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 20.1 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Approved LOAD OUT Equipment and Truss Handover (21 Dec 2026).
- **Creative direction:** Supplied 160px Equipment & Truss Handover PNG.
- **Notes:** Equipment & Truss Handover catalogue-only cargo carrier.
- **Tags:** `equipment`, `thumbnail`, `pedestrian-barrier-stillage`

### `equipment.thumb.heras-stillage` — heras stillage thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/heras-stillage.png` (registry path `src/render/equipment-thumbs/heras-stillage.png`; bundled by Vite from source, 32.1 KB)
- **Purpose:** Inventory thumbnail for heras-stillage.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 32.1 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Approved LOAD OUT Equipment and Truss Handover (21 Dec 2026).
- **Creative direction:** Supplied 160px Equipment & Truss Handover PNG.
- **Notes:** Equipment & Truss Handover catalogue-only cargo carrier.
- **Tags:** `equipment`, `thumbnail`, `heras-stillage`

### `equipment.thumb.foh-lighting-desk-case` — foh lighting desk case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/foh-lighting-desk-case.png` (registry path `src/render/equipment-thumbs/foh-lighting-desk-case.png`; bundled by Vite from source, 9.4 KB)
- **Purpose:** Inventory thumbnail for foh-lighting-desk-case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 9.4 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Approved LOAD OUT Equipment and Truss Handover (21 Dec 2026).
- **Creative direction:** Supplied 160px Equipment & Truss Handover PNG.
- **Notes:** Equipment & Truss Handover catalogue-only cargo carrier.
- **Tags:** `equipment`, `thumbnail`, `foh-lighting-desk-case`

### `equipment.thumb.foh-sound-desk-case` — foh sound desk case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/foh-sound-desk-case.png` (registry path `src/render/equipment-thumbs/foh-sound-desk-case.png`; bundled by Vite from source, 8.9 KB)
- **Purpose:** Inventory thumbnail for foh-sound-desk-case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 8.9 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Approved LOAD OUT Equipment and Truss Handover (21 Dec 2026).
- **Creative direction:** Supplied 160px Equipment & Truss Handover PNG.
- **Notes:** Equipment & Truss Handover catalogue-only cargo carrier.
- **Tags:** `equipment`, `thumbnail`, `foh-sound-desk-case`

### `equipment.thumb.dj-turntable-case` — dj turntable case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/dj-turntable-case.png` (registry path `src/render/equipment-thumbs/dj-turntable-case.png`; bundled by Vite from source, 10.6 KB)
- **Purpose:** Inventory thumbnail for dj-turntable-case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 10.6 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Approved LOAD OUT Equipment and Truss Handover (21 Dec 2026).
- **Creative direction:** Supplied 160px Equipment & Truss Handover PNG.
- **Notes:** Equipment & Truss Handover catalogue-only cargo carrier.
- **Tags:** `equipment`, `thumbnail`, `dj-turntable-case`

### `equipment.thumb.dj-mixer-case` — dj mixer case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/dj-mixer-case.png` (registry path `src/render/equipment-thumbs/dj-mixer-case.png`; bundled by Vite from source, 6.2 KB)
- **Purpose:** Inventory thumbnail for dj-mixer-case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 6.2 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Approved LOAD OUT Equipment and Truss Handover (21 Dec 2026).
- **Creative direction:** Supplied 160px Equipment & Truss Handover PNG.
- **Notes:** Equipment & Truss Handover catalogue-only cargo carrier.
- **Tags:** `equipment`, `thumbnail`, `dj-mixer-case`

### `equipment.thumb.festoon-reel-loaded` — Packed festoon reel thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/festoon-reel-loaded.png` (registry path `src/render/equipment-thumbs/festoon-reel-loaded.png`; bundled by Vite from source, 14.8 KB)
- **Purpose:** Inventory thumbnail for Packed festoon reel.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 14.8 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.
- **Tags:** `equipment`, `thumbnail`, `festoon-reel-loaded`

### `equipment.thumb.festoon-spares-case` — Festoon spare lamp case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/festoon-spares-case.png` (registry path `src/render/equipment-thumbs/festoon-spares-case.png`; bundled by Vite from source, 8.8 KB)
- **Purpose:** Inventory thumbnail for Festoon spare lamp case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 8.8 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.
- **Tags:** `equipment`, `thumbnail`, `festoon-spares-case`

### `equipment.thumb.festival-stillage` — Scaffold transport stillage thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/festival-stillage.png` (registry path `src/render/equipment-thumbs/festival-stillage.png`; bundled by Vite from source, 11.8 KB)
- **Purpose:** Inventory thumbnail for Scaffold transport stillage.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 11.8 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.
- **Tags:** `equipment`, `thumbnail`, `festival-stillage`

### `equipment.thumb.band-drum-case` — Bass drum road case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/band-drum-case.png` (registry path `src/render/equipment-thumbs/band-drum-case.png`; bundled by Vite from source, 10.8 KB)
- **Purpose:** Inventory thumbnail for Bass drum road case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 10.8 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.
- **Tags:** `equipment`, `thumbnail`, `band-drum-case`

### `equipment.thumb.band-tom-case` — Tom & snare flight case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/band-tom-case.png` (registry path `src/render/equipment-thumbs/band-tom-case.png`; bundled by Vite from source, 12.2 KB)
- **Purpose:** Inventory thumbnail for Tom & snare flight case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 12.2 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.
- **Tags:** `equipment`, `thumbnail`, `band-tom-case`

### `equipment.thumb.band-hardware-case` — Drum hardware trunk thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/band-hardware-case.png` (registry path `src/render/equipment-thumbs/band-hardware-case.png`; bundled by Vite from source, 9.9 KB)
- **Purpose:** Inventory thumbnail for Drum hardware trunk.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 9.9 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.
- **Tags:** `equipment`, `thumbnail`, `band-hardware-case`

### `equipment.thumb.band-cymbal-case` — Cymbal road case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/band-cymbal-case.png` (registry path `src/render/equipment-thumbs/band-cymbal-case.png`; bundled by Vite from source, 8.9 KB)
- **Purpose:** Inventory thumbnail for Cymbal road case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 8.9 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.
- **Tags:** `equipment`, `thumbnail`, `band-cymbal-case`

### `equipment.thumb.band-guitar-case` — Guitar flight case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/band-guitar-case.png` (registry path `src/render/equipment-thumbs/band-guitar-case.png`; bundled by Vite from source, 7.3 KB)
- **Purpose:** Inventory thumbnail for Guitar flight case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 7.3 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.
- **Tags:** `equipment`, `thumbnail`, `band-guitar-case`

### `equipment.thumb.band-bass-case` — Bass guitar flight case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/band-bass-case.png` (registry path `src/render/equipment-thumbs/band-bass-case.png`; bundled by Vite from source, 7.1 KB)
- **Purpose:** Inventory thumbnail for Bass guitar flight case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 7.1 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.
- **Tags:** `equipment`, `thumbnail`, `band-bass-case`

### `equipment.thumb.band-amp-case` — Guitar combo flight case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/band-amp-case.png` (registry path `src/render/equipment-thumbs/band-amp-case.png`; bundled by Vite from source, 12.1 KB)
- **Purpose:** Inventory thumbnail for Guitar combo flight case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 12.1 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.
- **Tags:** `equipment`, `thumbnail`, `band-amp-case`

### `equipment.thumb.band-bass-amp-case` — Bass stack flight case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/band-bass-amp-case.png` (registry path `src/render/equipment-thumbs/band-bass-amp-case.png`; bundled by Vite from source, 8.3 KB)
- **Purpose:** Inventory thumbnail for Bass stack flight case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 8.3 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.
- **Tags:** `equipment`, `thumbnail`, `band-bass-amp-case`

### `equipment.thumb.band-keyboard-case` — Keyboard flight case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/band-keyboard-case.png` (registry path `src/render/equipment-thumbs/band-keyboard-case.png`; bundled by Vite from source, 6.8 KB)
- **Purpose:** Inventory thumbnail for Keyboard flight case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 6.8 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.
- **Tags:** `equipment`, `thumbnail`, `band-keyboard-case`

### `equipment.thumb.band-mic-case` — Microphone & stand trunk thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/band-mic-case.png` (registry path `src/render/equipment-thumbs/band-mic-case.png`; bundled by Vite from source, 9.3 KB)
- **Purpose:** Inventory thumbnail for Microphone & stand trunk.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 9.3 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.
- **Tags:** `equipment`, `thumbnail`, `band-mic-case`

### `equipment.thumb.band-pedal-case` — Pedal / DI case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/band-pedal-case.png` (registry path `src/render/equipment-thumbs/band-pedal-case.png`; bundled by Vite from source, 9.1 KB)
- **Purpose:** Inventory thumbnail for Pedal / DI case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 9.1 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.
- **Tags:** `equipment`, `thumbnail`, `band-pedal-case`

### `equipment.thumb.band-wedge-case` — Monitor flight case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/band-wedge-case.png` (registry path `src/render/equipment-thumbs/band-wedge-case.png`; bundled by Vite from source, 10.5 KB)
- **Purpose:** Inventory thumbnail for Monitor flight case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 10.5 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.
- **Tags:** `equipment`, `thumbnail`, `band-wedge-case`

### `equipment.thumb.seating-folded-chair` — Folding chair (folded) thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/seating-folded-chair.png` (registry path `src/render/equipment-thumbs/seating-folded-chair.png`; bundled by Vite from source, 9.3 KB)
- **Purpose:** Inventory thumbnail for Folding chair (folded).
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 9.3 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Transport pose of seating-folding-chair, not additional inventory.
- **Tags:** `equipment`, `thumbnail`, `seating-folded-chair`

### `equipment.thumb.seating-vip-folded-chair` — VIP chair (folded) thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/seating-vip-folded-chair.png` (registry path `src/render/equipment-thumbs/seating-vip-folded-chair.png`; bundled by Vite from source, 14.6 KB)
- **Purpose:** Inventory thumbnail for VIP chair (folded).
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 14.6 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Transport pose of seating-vip-padded-chair, not additional inventory.
- **Tags:** `equipment`, `thumbnail`, `seating-vip-folded-chair`

### `equipment.thumb.seating-chair-trolley-empty` — Empty chair trolley thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/seating-chair-trolley-empty.png` (registry path `src/render/equipment-thumbs/seating-chair-trolley-empty.png`; bundled by Vite from source, 11.7 KB)
- **Purpose:** Inventory thumbnail for Empty chair trolley.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 11.7 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Transport carrier; no seat stock.
- **Tags:** `equipment`, `thumbnail`, `seating-chair-trolley-empty`

### `equipment.thumb.seating-chair-trolley-loaded` — Trolley · 24 folding chairs thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/seating-chair-trolley-loaded.png` (registry path `src/render/equipment-thumbs/seating-chair-trolley-loaded.png`; bundled by Vite from source, 24.7 KB)
- **Purpose:** Inventory thumbnail for Trolley · 24 folding chairs.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 24.7 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Loaded carrier for Conference Call; exact 24-chair variant.
- **Tags:** `equipment`, `thumbnail`, `seating-chair-trolley-loaded`

### `equipment.thumb.seating-vip-trolley-loaded` — Trolley · 24 VIP chairs thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/seating-vip-trolley-loaded.png` (registry path `src/render/equipment-thumbs/seating-vip-trolley-loaded.png`; bundled by Vite from source, 26.8 KB)
- **Purpose:** Inventory thumbnail for Trolley · 24 VIP chairs.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 26.8 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Loaded carrier for VIP shift; exact 24-chair variant.
- **Tags:** `equipment`, `thumbnail`, `seating-vip-trolley-loaded`

### `equipment.thumb.seating-grandstand-seat-stillage` — Stillage · 24 tip-up seats thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/seating-grandstand-seat-stillage.png` (registry path `src/render/equipment-thumbs/seating-grandstand-seat-stillage.png`; bundled by Vite from source, 17.5 KB)
- **Purpose:** Inventory thumbnail for Stillage · 24 tip-up seats.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 17.5 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Proposed transport asset: six banks of four existing tip-up seat models; no separate cargo stock until assigned.
- **Tags:** `equipment`, `thumbnail`, `seating-grandstand-seat-stillage`

### `equipment.thumb.seating-grandstand-tier-pack` — Carrier · 3 tier modules thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/seating-grandstand-tier-pack.png` (registry path `src/render/equipment-thumbs/seating-grandstand-tier-pack.png`; bundled by Vite from source, 15.5 KB)
- **Purpose:** Inventory thumbnail for Carrier · 3 tier modules.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 15.5 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylized nested module transport reference, not a real load plan; one of each existing tier.
- **Tags:** `equipment`, `thumbnail`, `seating-grandstand-tier-pack`

### `equipment.thumb.flooring-pallet-empty` — Empty flooring pallet thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/flooring-pallet-empty.png` (registry path `src/render/equipment-thumbs/flooring-pallet-empty.png`; bundled by Vite from source, 12.8 KB)
- **Purpose:** Inventory thumbnail for Empty flooring pallet.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 12.8 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Carrier reference only.
- **Tags:** `equipment`, `thumbnail`, `flooring-pallet-empty`

### `equipment.thumb.flooring-pedestrian-pallet-loaded` — Pallet · 8 white sheets thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/flooring-pedestrian-pallet-loaded.png` (registry path `src/render/equipment-thumbs/flooring-pedestrian-pallet-loaded.png`; bundled by Vite from source, 18.8 KB)
- **Purpose:** Inventory thumbnail for Pallet · 8 white sheets.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 18.8 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Eight actual sheet models, not separate stock.
- **Tags:** `equipment`, `thumbnail`, `flooring-pedestrian-pallet-loaded`

### `equipment.thumb.flooring-heavy-pallet-loaded` — Pallet · 5 trackway mats thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/flooring-heavy-pallet-loaded.png` (registry path `src/render/equipment-thumbs/flooring-heavy-pallet-loaded.png`; bundled by Vite from source, 10.8 KB)
- **Purpose:** Inventory thumbnail for Pallet · 5 trackway mats.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 10.8 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Five actual mat models, not separate stock.
- **Tags:** `equipment`, `thumbnail`, `flooring-heavy-pallet-loaded`

### `equipment.thumb.flooring-pedestrian-ramp-stack` — Stack · 2 pedestrian ramps thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/flooring-pedestrian-ramp-stack.png` (registry path `src/render/equipment-thumbs/flooring-pedestrian-ramp-stack.png`; bundled by Vite from source, 11.6 KB)
- **Purpose:** Inventory thumbnail for Stack · 2 pedestrian ramps.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 11.6 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Two actual edge ramps.
- **Tags:** `equipment`, `thumbnail`, `flooring-pedestrian-ramp-stack`

### `equipment.thumb.flooring-heavy-ramp-stack` — Stack · 2 heavy ramps thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/flooring-heavy-ramp-stack.png` (registry path `src/render/equipment-thumbs/flooring-heavy-ramp-stack.png`; bundled by Vite from source, 11.5 KB)
- **Purpose:** Inventory thumbnail for Stack · 2 heavy ramps.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 11.5 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Two actual edge ramps.
- **Tags:** `equipment`, `thumbnail`, `flooring-heavy-ramp-stack`

### `equipment.thumb.power-cable-reel` — Cable reel thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/power-cable-reel.png` (registry path `src/render/equipment-thumbs/power-cable-reel.png`; bundled by Vite from source, 16.8 KB)
- **Purpose:** Inventory thumbnail for Cable reel.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 16.8 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Reusable cable carrier art; do not duplicate existing cable equipment.
- **Tags:** `equipment`, `thumbnail`, `power-cable-reel`

### `equipment.thumb.power-cable-basket-loaded` — Loaded power cable basket thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/power-cable-basket-loaded.png` (registry path `src/render/equipment-thumbs/power-cable-basket-loaded.png`; bundled by Vite from source, 18.7 KB)
- **Purpose:** Inventory thumbnail for Loaded power cable basket.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 18.7 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Festival & Band Complete DeepSeek Handover (22 Dec 2026).
- **Creative direction:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Transport bundle only, not extra lead stock.
- **Tags:** `equipment`, `thumbnail`, `power-cable-basket-loaded`

### `equipment.thumb.led-stack-hardware-stillage` — LED ground support stillage

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/led-stack-hardware-stillage.png` (registry path `assets/blueprint-kit/images/led-stack-hardware-stillage.png`; served from the public root, 24.7 KB)
- **Purpose:** LED rigging cargo thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 24.7 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT LED rigging artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.
- **Tags:** `led-stack-hardware-stillage`

### `equipment.thumb.led-flying-hardware-case` — LED flying hardware flight case

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/led-flying-hardware-case.png` (registry path `assets/blueprint-kit/images/led-flying-hardware-case.png`; served from the public root, 18.5 KB)
- **Purpose:** LED rigging cargo thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 18.5 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT LED rigging artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.
- **Tags:** `led-flying-hardware-case`

### `equipment.thumb.rig-motor-compact-case` — Compact chain motor flight case

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/rig-motor-compact-case.png` (registry path `assets/blueprint-kit/images/rig-motor-compact-case.png`; served from the public root, 28.9 KB)
- **Purpose:** LED rigging cargo thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 28.9 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT LED rigging artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.
- **Tags:** `rig-motor-compact-case`

### `equipment.thumb.rig-motor-standard-case` — Standard chain motor flight case

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/rig-motor-standard-case.png` (registry path `assets/blueprint-kit/images/rig-motor-standard-case.png`; served from the public root, 26.6 KB)
- **Purpose:** LED rigging cargo thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 26.6 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT LED rigging artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.
- **Tags:** `rig-motor-standard-case`

### `equipment.thumb.rig-motor-heavy-case` — Large touring chain motor flight case

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/rig-motor-heavy-case.png` (registry path `assets/blueprint-kit/images/rig-motor-heavy-case.png`; served from the public root, 25.0 KB)
- **Purpose:** LED rigging cargo thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 25.0 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT LED rigging artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.
- **Tags:** `rig-motor-heavy-case`

### `equipment.thumb.rig-truss-hardware-case` — Truss hardware flightcase

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/rig-truss-hardware-case.png` (registry path `assets/blueprint-kit/images/rig-truss-hardware-case.png`; served from the public root, 25.4 KB)
- **Purpose:** Compact truss hardware flightcase thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 25.4 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT hand tool artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links pins, R-clips and hammer; open view adds no stock.
- **Tags:** `rig-truss-hardware-case`

### `equipment.thumb.audio-microphone-case` — Microphone flightcase

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/audio-microphone-case.png` (registry path `assets/blueprint-kit/images/audio-microphone-case.png`; served from the public root, 16.5 KB)
- **Purpose:** Six-slot microphone flightcase thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 16.5 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT microphone artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links six handheld vocal microphones; open view adds no stock.
- **Tags:** `audio-microphone-case`

### `equipment.thumb.control-audio-rack` — Audio control flight rack

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/control-audio-rack.png` (registry path `assets/blueprint-kit/images/control-audio-rack.png`; served from the public root, 12.9 KB)
- **Purpose:** Show-control rack thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 12.9 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT show-control artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One rack links individual electronic modules, open view adds no separate stock.
- **Tags:** `control-audio-rack`

### `equipment.thumb.control-lighting-rack` — Lighting & motor control flight rack

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/control-lighting-rack.png` (registry path `assets/blueprint-kit/images/control-lighting-rack.png`; served from the public root, 12.6 KB)
- **Purpose:** Show-control rack thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 12.6 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT show-control artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One rack links individual electronic modules, open view adds no separate stock.
- **Tags:** `control-lighting-rack`

### `equipment.thumb.control-video-rack` — Video control flight rack

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/control-video-rack.png` (registry path `assets/blueprint-kit/images/control-video-rack.png`; served from the public root, 12.8 KB)
- **Purpose:** Show-control rack thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 12.8 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT show-control artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One rack links individual electronic modules, open view adds no separate stock.
- **Tags:** `control-video-rack`

### `equipment.thumb.wireless-performer-case` — Wireless performer microphone case

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/wireless-performer-case.png` (registry path `assets/blueprint-kit/images/wireless-performer-case.png`; served from the public root, 15.1 KB)
- **Purpose:** Wireless and crew comms case thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 15.1 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT comms artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual equipment, open view adds no separate stock.
- **Tags:** `wireless-performer-case`

### `equipment.thumb.wireless-aerial-case` — RF paddle aerial twin case

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/wireless-aerial-case.png` (registry path `assets/blueprint-kit/images/wireless-aerial-case.png`; served from the public root, 15.4 KB)
- **Purpose:** Wireless and crew comms case thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 15.4 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT comms artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual equipment, open view adds no separate stock.
- **Tags:** `wireless-aerial-case`

### `equipment.thumb.wireless-iem-case` — In-ear monitor flightcase

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/wireless-iem-case.png` (registry path `assets/blueprint-kit/images/wireless-iem-case.png`; served from the public root, 16.5 KB)
- **Purpose:** Wireless and crew comms case thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 16.5 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT comms artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual equipment, open view adds no separate stock.
- **Tags:** `wireless-iem-case`

### `equipment.thumb.comms-radio-case` — Crew radio and charger case

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/comms-radio-case.png` (registry path `assets/blueprint-kit/images/comms-radio-case.png`; served from the public root, 15.0 KB)
- **Purpose:** Wireless and crew comms case thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 15.0 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT comms artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual equipment, open view adds no separate stock.
- **Tags:** `comms-radio-case`

### `equipment.thumb.comms-intercom-case` — Crew intercom flightcase

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/comms-intercom-case.png` (registry path `assets/blueprint-kit/images/comms-intercom-case.png`; served from the public root, 15.1 KB)
- **Purpose:** Wireless and crew comms case thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 15.1 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT comms artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual equipment, open view adds no separate stock.
- **Tags:** `comms-intercom-case`

### `equipment.thumb.signal-audio-trunk` — Audio signal cable trunk

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/signal-audio-trunk.png` (registry path `assets/blueprint-kit/images/signal-audio-trunk.png`; served from the public root, 15.8 KB)
- **Purpose:** Packed signal cable trunk thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 15.8 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT signal cable artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual leads; open view adds no separate stock.
- **Tags:** `signal-audio-trunk`

### `equipment.thumb.signal-lighting-trunk` — Lighting cable trunk

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/signal-lighting-trunk.png` (registry path `assets/blueprint-kit/images/signal-lighting-trunk.png`; served from the public root, 15.6 KB)
- **Purpose:** Packed signal cable trunk thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 15.6 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT signal cable artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual leads; open view adds no separate stock.
- **Tags:** `signal-lighting-trunk`

### `equipment.thumb.signal-video-trunk` — Video & network cable trunk

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/signal-video-trunk.png` (registry path `assets/blueprint-kit/images/signal-video-trunk.png`; served from the public root, 15.7 KB)
- **Purpose:** Packed signal cable trunk thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 15.7 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT signal cable artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual leads; open view adds no separate stock.
- **Tags:** `signal-video-trunk`

### `equipment.thumb.rig-sling-trunk` — Sling and safety bond trunk

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/rig-sling-trunk.png` (registry path `assets/blueprint-kit/images/rig-sling-trunk.png`; served from the public root, 14.4 KB)
- **Purpose:** Packed rigging hardware flightcase thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 14.4 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT lifting accessory artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual game equipment; open view adds no separate stock.
- **Tags:** `rig-sling-trunk`

### `equipment.thumb.rig-lifting-hardware-case` — Lifting hardware flightcase

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/rig-lifting-hardware-case.png` (registry path `assets/blueprint-kit/images/rig-lifting-hardware-case.png`; served from the public root, 15.9 KB)
- **Purpose:** Packed rigging hardware flightcase thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 15.9 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT lifting accessory artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual game equipment; open view adds no separate stock.
- **Tags:** `rig-lifting-hardware-case`

### `equipment.thumb.rig-motor-accessory-case` — Motor accessory flightcase

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/rig-motor-accessory-case.png` (registry path `assets/blueprint-kit/images/rig-motor-accessory-case.png`; served from the public root, 17.2 KB)
- **Purpose:** Packed rigging hardware flightcase thumbnail
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 17.2 KB)
- **Replacement instructions:** Replace this PNG only after reviewing the matching GLB and regenerating the asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT lifting accessory artwork
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual game equipment; open view adds no separate stock.
- **Tags:** `rig-motor-accessory-case`

### `equipment.thumb.v3-protective-case-small` — Compact protective hard case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/images/v3-protective-case-small.png` (registry path `assets/festival-kit/images/v3-protective-case-small.png`; served from the public root, 14.1 KB)
- **Purpose:** Inventory thumbnail for Compact protective hard case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 14.1 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT v3 touring kit (22 December 2026).
- **Creative direction:** Transparent PNG rendered from the matching original 3D cargo model.
- **Notes:** Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.
- **Tags:** `equipment`, `thumbnail`, `v3-protective-case-small`

### `equipment.thumb.v3-protective-case-roller` — Protective carry-on roller case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/images/v3-protective-case-roller.png` (registry path `assets/festival-kit/images/v3-protective-case-roller.png`; served from the public root, 12.7 KB)
- **Purpose:** Inventory thumbnail for Protective carry-on roller case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 12.7 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT v3 touring kit (22 December 2026).
- **Creative direction:** Transparent PNG rendered from the matching original 3D cargo model.
- **Notes:** Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.
- **Tags:** `equipment`, `thumbnail`, `v3-protective-case-roller`

### `equipment.thumb.v3-protective-case-large` — Large protective touring roller case thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/images/v3-protective-case-large.png` (registry path `assets/festival-kit/images/v3-protective-case-large.png`; served from the public root, 11.5 KB)
- **Purpose:** Inventory thumbnail for Large protective touring roller case.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 11.5 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT v3 touring kit (22 December 2026).
- **Creative direction:** Transparent PNG rendered from the matching original 3D cargo model.
- **Notes:** Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.
- **Tags:** `equipment`, `thumbnail`, `v3-protective-case-large`

### `equipment.thumb.v3-engineer-mobile-case` — Engineer mobile five-drawer flightcase thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/images/v3-engineer-mobile-case.png` (registry path `assets/festival-kit/images/v3-engineer-mobile-case.png`; served from the public root, 6.5 KB)
- **Purpose:** Inventory thumbnail for Engineer mobile five-drawer flightcase.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 6.5 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT v3 touring kit (22 December 2026).
- **Creative direction:** Transparent PNG rendered from the matching original 3D cargo model.
- **Notes:** Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.
- **Tags:** `equipment`, `thumbnail`, `v3-engineer-mobile-case`

### `equipment.thumb.v3-light-hybrid-twin-case` — Hybrid fixture twin flightcase thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/images/v3-light-hybrid-twin-case.png` (registry path `assets/festival-kit/images/v3-light-hybrid-twin-case.png`; served from the public root, 10.6 KB)
- **Purpose:** Inventory thumbnail for Hybrid fixture twin flightcase.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 10.6 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT v3 touring kit (22 December 2026).
- **Creative direction:** Transparent PNG rendered from the matching original 3D cargo model.
- **Notes:** Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.
- **Tags:** `equipment`, `thumbnail`, `v3-light-hybrid-twin-case`

### `equipment.thumb.v3-light-wash-quad-case` — Four pixel-wash fixture flightcase thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/images/v3-light-wash-quad-case.png` (registry path `assets/festival-kit/images/v3-light-wash-quad-case.png`; served from the public root, 9.9 KB)
- **Purpose:** Inventory thumbnail for Four pixel-wash fixture flightcase.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 9.9 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT v3 touring kit (22 December 2026).
- **Creative direction:** Transparent PNG rendered from the matching original 3D cargo model.
- **Notes:** Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.
- **Tags:** `equipment`, `thumbnail`, `v3-light-wash-quad-case`

### `equipment.thumb.v3-light-outdoor-single-case` — Heavy profile single flightcase thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/images/v3-light-outdoor-single-case.png` (registry path `assets/festival-kit/images/v3-light-outdoor-single-case.png`; served from the public root, 8.2 KB)
- **Purpose:** Inventory thumbnail for Heavy profile single flightcase.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 8.2 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT v3 touring kit (22 December 2026).
- **Creative direction:** Transparent PNG rendered from the matching original 3D cargo model.
- **Notes:** Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.
- **Tags:** `equipment`, `thumbnail`, `v3-light-outdoor-single-case`

### `equipment.thumb.v3-light-batten-triple-case` — Triple LED batten flightcase thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/images/v3-light-batten-triple-case.png` (registry path `assets/festival-kit/images/v3-light-batten-triple-case.png`; served from the public root, 10.0 KB)
- **Purpose:** Inventory thumbnail for Triple LED batten flightcase.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 10.0 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT v3 touring kit (22 December 2026).
- **Creative direction:** Transparent PNG rendered from the matching original 3D cargo model.
- **Notes:** Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.
- **Tags:** `equipment`, `thumbnail`, `v3-light-batten-triple-case`

### `equipment.thumb.v3-combination-ladder` — Three-section aluminium combination ladder · packed thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/images/v3-combination-ladder.png` (registry path `assets/festival-kit/images/v3-combination-ladder.png`; served from the public root, 9.5 KB)
- **Purpose:** Inventory thumbnail for Three-section aluminium combination ladder · packed.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 9.5 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/cable_trunk.png; set path to "assets/equipment/thumbs/cable_trunk.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT v3 access kit (22 December 2026).
- **Creative direction:** Transparent PNG rendered from the matching original 3D cargo model.
- **Notes:** Original LOAD OUT access/plant game visual. No real-world equipment rating or operating instruction.
- **Tags:** `equipment`, `thumbnail`, `v3-combination-ladder`

### `equipment.thumb.room-banquet-table` — Round banquet table

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/room-banquet-table.svg` (registry path `assets/blueprint-kit/images/room-banquet-table.svg`; served from the public root, 1.0 KB)
- **Purpose:** Cloth-dressed round banquet table for freely editable indoor room layouts.
- **Screens:** `blueprint-studio`, `room-blueprint`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 160 × 160 px
- **Format / transparency / max size:** SVG · transparency required · 20.0 KB max (shipped 1.0 KB)
- **Replacement instructions:** Keep artwork consistent with the actual room component and regenerate the asset register after updates.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT room Blueprint vector artwork
- **Creative direction:** Original 160px scalable equipment illustration matching procedural room model.
- **Notes:** Individual cosmetic Blueprint kit, not additional truck cargo.
- **Tags:** `room-banquet-table`, `room-blueprint`

### `equipment.thumb.room-dancefloor-panel` — Modular oak dancefloor panel

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/room-dancefloor-panel.svg` (registry path `assets/blueprint-kit/images/room-dancefloor-panel.svg`; served from the public root, 876 B)
- **Purpose:** Single modular parquet dancefloor tile for freely editable indoor layouts.
- **Screens:** `blueprint-studio`, `room-blueprint`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 160 × 160 px
- **Format / transparency / max size:** SVG · transparency required · 20.0 KB max (shipped 876 B)
- **Replacement instructions:** Keep artwork consistent with the actual room component and regenerate the asset register after updates.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT room Blueprint vector artwork
- **Creative direction:** Original 160px scalable equipment illustration matching procedural room model.
- **Notes:** Individual cosmetic Blueprint kit, not additional truck cargo.
- **Tags:** `room-dancefloor-panel`, `room-blueprint`

### `equipment.thumb.room-trestle-table` — Folding trestle table

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/room-trestle-table.svg` (registry path `assets/blueprint-kit/images/room-trestle-table.svg`; served from the public root, 904 B)
- **Purpose:** Original folding conference and service table.
- **Screens:** `blueprint-studio`, `room-blueprint`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 160 × 160 px
- **Format / transparency / max size:** SVG · transparency required · 20.0 KB max (shipped 904 B)
- **Replacement instructions:** Keep artwork consistent with the actual room component and regenerate the asset register after updates.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT room Blueprint vector artwork
- **Creative direction:** Original 160px vector equipment illustration matching procedural room component.
- **Notes:** Individual cosmetic kit in the room Blueprint, not additional truck cargo.
- **Tags:** `room-trestle-table`, `room-blueprint`

### `equipment.thumb.room-poseur-table` — Bar-height poseur table

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/room-poseur-table.svg` (registry path `assets/blueprint-kit/images/room-poseur-table.svg`; served from the public root, 818 B)
- **Purpose:** Original standing-height table for reception and club rooms.
- **Screens:** `blueprint-studio`, `room-blueprint`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 160 × 160 px
- **Format / transparency / max size:** SVG · transparency required · 20.0 KB max (shipped 818 B)
- **Replacement instructions:** Keep artwork consistent with the actual room component and regenerate the asset register after updates.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT room Blueprint vector artwork
- **Creative direction:** Original 160px vector equipment illustration matching procedural room component.
- **Notes:** Individual cosmetic kit in the room Blueprint, not additional truck cargo.
- **Tags:** `room-poseur-table`, `room-blueprint`

### `equipment.thumb.room-buffet-table` — Dressed buffet table

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/room-buffet-table.svg` (registry path `assets/blueprint-kit/images/room-buffet-table.svg`; served from the public root, 968 B)
- **Purpose:** Original rectangular catering table with linen skirt.
- **Screens:** `blueprint-studio`, `room-blueprint`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 160 × 160 px
- **Format / transparency / max size:** SVG · transparency required · 20.0 KB max (shipped 968 B)
- **Replacement instructions:** Keep artwork consistent with the actual room component and regenerate the asset register after updates.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT room Blueprint vector artwork
- **Creative direction:** Original 160px vector equipment illustration matching procedural room component.
- **Notes:** Individual cosmetic kit in the room Blueprint, not additional truck cargo.
- **Tags:** `room-buffet-table`, `room-blueprint`

### `equipment.thumb.room-stage-riser` — Raised DJ stage

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/room-stage-riser.svg` (registry path `assets/blueprint-kit/images/room-stage-riser.svg`; served from the public root, 808 B)
- **Purpose:** Fictional raised platform with separate DJ console above.
- **Screens:** `blueprint-studio`, `room-blueprint`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 160 × 160 px
- **Format / transparency / max size:** SVG · transparency required · 20.0 KB max (shipped 808 B)
- **Replacement instructions:** Keep artwork consistent with the actual room component and regenerate the asset register after updates.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT room Blueprint vector artwork
- **Creative direction:** Original 160px vector equipment illustration matching procedural room component.
- **Notes:** Individual cosmetic kit in the room Blueprint, not additional truck cargo.
- **Tags:** `room-stage-riser`, `room-blueprint`

### `equipment.thumb.room-laser-stand` — Show effects tower

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/room-laser-stand.svg` (registry path `assets/blueprint-kit/images/room-laser-stand.svg`; served from the public root, 858 B)
- **Purpose:** Separate fictional show fixture support tower.
- **Screens:** `blueprint-studio`, `room-blueprint`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 160 × 160 px
- **Format / transparency / max size:** SVG · transparency required · 20.0 KB max (shipped 858 B)
- **Replacement instructions:** Keep artwork consistent with the actual room component and regenerate the asset register after updates.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT room Blueprint vector artwork
- **Creative direction:** Original 160px vector equipment illustration matching procedural room component.
- **Notes:** Individual cosmetic kit in the room Blueprint, not additional truck cargo.
- **Tags:** `room-laser-stand`, `room-blueprint`

### `equipment.thumb.room-dj-console` — DJ console

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/room-dj-console.svg` (registry path `assets/blueprint-kit/images/room-dj-console.svg`; served from the public root, 855 B)
- **Purpose:** Original separate console with a surface for existing DJ kit.
- **Screens:** `blueprint-studio`, `room-blueprint`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 160 × 160 px
- **Format / transparency / max size:** SVG · transparency required · 20.0 KB max (shipped 855 B)
- **Replacement instructions:** Keep artwork consistent with the actual room component and regenerate the asset register after updates.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT room Blueprint vector artwork
- **Creative direction:** Original 160px vector equipment illustration matching procedural room component.
- **Notes:** Individual cosmetic kit in the room Blueprint, not additional truck cargo.
- **Tags:** `room-dj-console`, `room-blueprint`

### `equipment.thumb.room-horn-sub` — Old-school horn-loaded bass bin

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/room-horn-sub.svg` (registry path `assets/blueprint-kit/images/room-horn-sub.svg`; served from the public root, 1.1 KB)
- **Purpose:** Original period-inspired bass enclosure for fictional rave and club scenes.
- **Screens:** `blueprint-studio`, `room-blueprint`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 160 × 160 px
- **Format / transparency / max size:** SVG · transparency required · 20.0 KB max (shipped 1.1 KB)
- **Replacement instructions:** Keep artwork consistent with the actual room component and regenerate the asset register after updates.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT room Blueprint vector artwork
- **Creative direction:** Original 160px vector equipment illustration matching procedural room component.
- **Notes:** Individual cosmetic kit in the room Blueprint, not additional truck cargo.
- **Tags:** `room-horn-sub`, `room-blueprint`

### `equipment.thumb.room-horn-top` — Old-school mid/high cabinet

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/room-horn-top.svg` (registry path `assets/blueprint-kit/images/room-horn-top.svg`; served from the public root, 972 B)
- **Purpose:** Original period-inspired separate mid/high cabinet model.
- **Screens:** `blueprint-studio`, `room-blueprint`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 160 × 160 px
- **Format / transparency / max size:** SVG · transparency required · 20.0 KB max (shipped 972 B)
- **Replacement instructions:** Keep artwork consistent with the actual room component and regenerate the asset register after updates.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT room Blueprint vector artwork
- **Creative direction:** Original 160px vector equipment illustration matching procedural room component.
- **Notes:** Individual cosmetic kit in the room Blueprint, not additional truck cargo.
- **Tags:** `room-horn-top`, `room-blueprint`

### `equipment.thumb.room-laser-fixture` — Show laser fixture

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/room-laser-fixture.svg` (registry path `assets/blueprint-kit/images/room-laser-fixture.svg`; served from the public root, 1010 B)
- **Purpose:** Original fictional show-lighting game prop.
- **Screens:** `blueprint-studio`, `room-blueprint`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 160 × 160 px
- **Format / transparency / max size:** SVG · transparency required · 20.0 KB max (shipped 1010 B)
- **Replacement instructions:** Keep artwork consistent with the actual room component and regenerate the asset register after updates.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT room Blueprint vector artwork
- **Creative direction:** Original 160px vector equipment illustration matching procedural room component.
- **Notes:** Individual cosmetic kit in the room Blueprint, not additional truck cargo.
- **Tags:** `room-laser-fixture`, `room-blueprint`

### `equipment.package.set-headline` — Outdoor headline stage assembled preview

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/creative-packages/set-headline.webp` (registry path `assets/creative-packages/set-headline.webp`; served from the public root, 15.6 KB)
- **Purpose:** Preview the whole build set at its default quantity rather than a loose part.
- **Screens:** `own-your-event`
- **Dimensions / aspect:** 384 × 256 px · 3:2
- **Recommended resolution:** 384 × 256 px
- **Format / transparency / max size:** WEBP · transparency required · 64.0 KB max (shipped 15.6 KB)
- **Replacement instructions:** Regenerate from actual CreativeScene geometry when package composition changes.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Native CreativeScene geometry rendered by scripts/bake-creative-package-thumbnails.mjs.
- **Tags:** `set-headline`, `build-set`, `assembled-preview`

### `equipment.package.set-arena` — Indoor headline stage assembled preview

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/creative-packages/set-arena.webp` (registry path `assets/creative-packages/set-arena.webp`; served from the public root, 20.3 KB)
- **Purpose:** Preview the whole build set at its default quantity rather than a loose part.
- **Screens:** `own-your-event`
- **Dimensions / aspect:** 384 × 256 px · 3:2
- **Recommended resolution:** 384 × 256 px
- **Format / transparency / max size:** WEBP · transparency required · 64.0 KB max (shipped 20.3 KB)
- **Replacement instructions:** Regenerate from actual CreativeScene geometry when package composition changes.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Native CreativeScene geometry rendered by scripts/bake-creative-package-thumbnails.mjs.
- **Tags:** `set-arena`, `build-set`, `assembled-preview`

### `equipment.package.set-scaffold-platform` — System scaffold stage platform assembled preview

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/creative-packages/set-scaffold-platform.webp` (registry path `assets/creative-packages/set-scaffold-platform.webp`; served from the public root, 11.2 KB)
- **Purpose:** Preview the whole build set at its default quantity rather than a loose part.
- **Screens:** `own-your-event`
- **Dimensions / aspect:** 384 × 256 px · 3:2
- **Recommended resolution:** 384 × 256 px
- **Format / transparency / max size:** WEBP · transparency required · 64.0 KB max (shipped 11.2 KB)
- **Replacement instructions:** Regenerate from actual CreativeScene geometry when package composition changes.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Native CreativeScene geometry rendered by scripts/bake-creative-package-thumbnails.mjs.
- **Tags:** `set-scaffold-platform`, `build-set`, `assembled-preview`

### `equipment.package.set-lounge` — Live lounge stage and AV assembled preview

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/creative-packages/set-lounge.webp` (registry path `assets/creative-packages/set-lounge.webp`; served from the public root, 13.5 KB)
- **Purpose:** Preview the whole build set at its default quantity rather than a loose part.
- **Screens:** `own-your-event`
- **Dimensions / aspect:** 384 × 256 px · 3:2
- **Recommended resolution:** 384 × 256 px
- **Format / transparency / max size:** WEBP · transparency required · 64.0 KB max (shipped 13.5 KB)
- **Replacement instructions:** Regenerate from actual CreativeScene geometry when package composition changes.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Native CreativeScene geometry rendered by scripts/bake-creative-package-thumbnails.mjs.
- **Tags:** `set-lounge`, `build-set`, `assembled-preview`

### `equipment.package.set-production` — Headline production system assembled preview

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/creative-packages/set-production.webp` (registry path `assets/creative-packages/set-production.webp`; served from the public root, 7.0 KB)
- **Purpose:** Preview the whole build set at its default quantity rather than a loose part.
- **Screens:** `own-your-event`
- **Dimensions / aspect:** 384 × 256 px · 3:2
- **Recommended resolution:** 384 × 256 px
- **Format / transparency / max size:** WEBP · transparency required · 64.0 KB max (shipped 7.0 KB)
- **Replacement instructions:** Regenerate from actual CreativeScene geometry when package composition changes.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Native CreativeScene geometry rendered by scripts/bake-creative-package-thumbnails.mjs.
- **Tags:** `set-production`, `build-set`, `assembled-preview`

### `equipment.package.set-pa-screens` — Headline PA and screens assembled preview

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/creative-packages/set-pa-screens.webp` (registry path `assets/creative-packages/set-pa-screens.webp`; served from the public root, 6.6 KB)
- **Purpose:** Preview the whole build set at its default quantity rather than a loose part.
- **Screens:** `own-your-event`
- **Dimensions / aspect:** 384 × 256 px · 3:2
- **Recommended resolution:** 384 × 256 px
- **Format / transparency / max size:** WEBP · transparency required · 64.0 KB max (shipped 6.6 KB)
- **Replacement instructions:** Regenerate from actual CreativeScene geometry when package composition changes.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Native CreativeScene geometry rendered by scripts/bake-creative-package-thumbnails.mjs.
- **Tags:** `set-pa-screens`, `build-set`, `assembled-preview`

### `equipment.package.set-backline` — Full band backline assembled preview

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/creative-packages/set-backline.webp` (registry path `assets/creative-packages/set-backline.webp`; served from the public root, 6.4 KB)
- **Purpose:** Preview the whole build set at its default quantity rather than a loose part.
- **Screens:** `own-your-event`
- **Dimensions / aspect:** 384 × 256 px · 3:2
- **Recommended resolution:** 384 × 256 px
- **Format / transparency / max size:** WEBP · transparency required · 64.0 KB max (shipped 6.4 KB)
- **Replacement instructions:** Regenerate from actual CreativeScene geometry when package composition changes.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Native CreativeScene geometry rendered by scripts/bake-creative-package-thumbnails.mjs.
- **Tags:** `set-backline`, `build-set`, `assembled-preview`

### `equipment.package.set-seats` — Seating bank assembled preview

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/creative-packages/set-seats.webp` (registry path `assets/creative-packages/set-seats.webp`; served from the public root, 19.6 KB)
- **Purpose:** Preview the whole build set at its default quantity rather than a loose part.
- **Screens:** `own-your-event`
- **Dimensions / aspect:** 384 × 256 px · 3:2
- **Recommended resolution:** 384 × 256 px
- **Format / transparency / max size:** WEBP · transparency required · 64.0 KB max (shipped 19.6 KB)
- **Replacement instructions:** Regenerate from actual CreativeScene geometry when package composition changes.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Native CreativeScene geometry rendered by scripts/bake-creative-package-thumbnails.mjs.
- **Tags:** `set-seats`, `build-set`, `assembled-preview`

### `equipment.package.set-expo` — Shell scheme stand assembled preview

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/creative-packages/set-expo.webp` (registry path `assets/creative-packages/set-expo.webp`; served from the public root, 10.5 KB)
- **Purpose:** Preview the whole build set at its default quantity rather than a loose part.
- **Screens:** `own-your-event`
- **Dimensions / aspect:** 384 × 256 px · 3:2
- **Recommended resolution:** 384 × 256 px
- **Format / transparency / max size:** WEBP · transparency required · 64.0 KB max (shipped 10.5 KB)
- **Replacement instructions:** Regenerate from actual CreativeScene geometry when package composition changes.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Native CreativeScene geometry rendered by scripts/bake-creative-package-thumbnails.mjs.
- **Tags:** `set-expo`, `build-set`, `assembled-preview`

### `equipment.package.set-expo-drape` — Pipe and drape AV stand assembled preview

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/creative-packages/set-expo-drape.webp` (registry path `assets/creative-packages/set-expo-drape.webp`; served from the public root, 9.7 KB)
- **Purpose:** Preview the whole build set at its default quantity rather than a loose part.
- **Screens:** `own-your-event`
- **Dimensions / aspect:** 384 × 256 px · 3:2
- **Recommended resolution:** 384 × 256 px
- **Format / transparency / max size:** WEBP · transparency required · 64.0 KB max (shipped 9.7 KB)
- **Replacement instructions:** Regenerate from actual CreativeScene geometry when package composition changes.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Native CreativeScene geometry rendered by scripts/bake-creative-package-thumbnails.mjs.
- **Tags:** `set-expo-drape`, `build-set`, `assembled-preview`

### `equipment.package.set-expo-island` — Open island AV stand assembled preview

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/creative-packages/set-expo-island.webp` (registry path `assets/creative-packages/set-expo-island.webp`; served from the public root, 8.8 KB)
- **Purpose:** Preview the whole build set at its default quantity rather than a loose part.
- **Screens:** `own-your-event`
- **Dimensions / aspect:** 384 × 256 px · 3:2
- **Recommended resolution:** 384 × 256 px
- **Format / transparency / max size:** WEBP · transparency required · 64.0 KB max (shipped 8.8 KB)
- **Replacement instructions:** Regenerate from actual CreativeScene geometry when package composition changes.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Native CreativeScene geometry rendered by scripts/bake-creative-package-thumbnails.mjs.
- **Tags:** `set-expo-island`, `build-set`, `assembled-preview`

### `equipment.package.set-indoor-power` — Indoor house distribution assembled preview

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/creative-packages/set-indoor-power.webp` (registry path `assets/creative-packages/set-indoor-power.webp`; served from the public root, 9.2 KB)
- **Purpose:** Preview the whole build set at its default quantity rather than a loose part.
- **Screens:** `own-your-event`
- **Dimensions / aspect:** 384 × 256 px · 3:2
- **Recommended resolution:** 384 × 256 px
- **Format / transparency / max size:** WEBP · transparency required · 64.0 KB max (shipped 9.2 KB)
- **Replacement instructions:** Regenerate from actual CreativeScene geometry when package composition changes.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Native CreativeScene geometry rendered by scripts/bake-creative-package-thumbnails.mjs.
- **Tags:** `set-indoor-power`, `build-set`, `assembled-preview`

### `equipment.package.set-power` — Generator and distribution assembled preview

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/creative-packages/set-power.webp` (registry path `assets/creative-packages/set-power.webp`; served from the public root, 10.4 KB)
- **Purpose:** Preview the whole build set at its default quantity rather than a loose part.
- **Screens:** `own-your-event`
- **Dimensions / aspect:** 384 × 256 px · 3:2
- **Recommended resolution:** 384 × 256 px
- **Format / transparency / max size:** WEBP · transparency required · 64.0 KB max (shipped 10.4 KB)
- **Replacement instructions:** Regenerate from actual CreativeScene geometry when package composition changes.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Native CreativeScene geometry rendered by scripts/bake-creative-package-thumbnails.mjs.
- **Tags:** `set-power`, `build-set`, `assembled-preview`

### `equipment.package.set-pit` — Front-of-stage barrier bank assembled preview

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/creative-packages/set-pit.webp` (registry path `assets/creative-packages/set-pit.webp`; served from the public root, 3.6 KB)
- **Purpose:** Preview the whole build set at its default quantity rather than a loose part.
- **Screens:** `own-your-event`
- **Dimensions / aspect:** 384 × 256 px · 3:2
- **Recommended resolution:** 384 × 256 px
- **Format / transparency / max size:** WEBP · transparency required · 64.0 KB max (shipped 3.6 KB)
- **Replacement instructions:** Regenerate from actual CreativeScene geometry when package composition changes.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Native CreativeScene geometry rendered by scripts/bake-creative-package-thumbnails.mjs.
- **Tags:** `set-pit`, `build-set`, `assembled-preview`

### `equipment.thumb.pit-mega-exit` — Mega Exit emergency vehicle double gate

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-mega-exit.png` (registry path `assets/blueprint-kit/images/pit-mega-exit.png`; served from the public root, 55.4 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 55.4 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art inspired by public Mojo Mega Exit 3D product views; no manufacturer artwork reused.
- **Notes:** Green paired doors, black perforated side panels and dark threshold. Fictional game art, not engineered access guidance.
- **Tags:** `pit-mega-exit`, `barrier-variants`, `vehicle-access`

### `model.equipment.pit-mega-exit` — Mega Exit emergency vehicle double gate

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-mega-exit.glb` (registry path `assets/blueprint-kit/models/pit-mega-exit.glb`; served from the public root, 314.6 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 314.6 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original game art inspired by public Mojo Mega Exit 3D product views; no manufacturer artwork reused.
- **Notes:** Green paired doors, black perforated side panels and dark threshold. Fictional game art, not engineered access guidance.
- **Tags:** `pit-mega-exit`, `barrier-variants`, `vehicle-access`

**3D contract — `model.equipment.pit-mega-exit`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 4.370 × 1.265 × 1.303 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-g3-black-1m` — G3-style black 1m pit section

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-g3-black-1m.png` (registry path `assets/blueprint-kit/images/pit-g3-black-1m.png`; served from the public root, 79.0 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 79.0 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-g3-black-1m`, `barrier-variants`

### `model.equipment.pit-g3-black-1m` — G3-style black 1m pit section

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-g3-black-1m.glb` (registry path `assets/blueprint-kit/models/pit-g3-black-1m.glb`; served from the public root, 244.9 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 244.9 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-g3-black-1m`, `barrier-variants`

**3D contract — `model.equipment.pit-g3-black-1m`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.031 × 1.203 × 1.231 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-straight-half-silver` — Silver half-metre pit section

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-straight-half-silver.png` (registry path `assets/blueprint-kit/images/pit-straight-half-silver.png`; served from the public root, 51.9 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 51.9 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-straight-half-silver`, `barrier-variants`

### `model.equipment.pit-straight-half-silver` — Silver half-metre pit section

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-straight-half-silver.glb` (registry path `assets/blueprint-kit/models/pit-straight-half-silver.glb`; served from the public root, 244.8 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 244.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-straight-half-silver`, `barrier-variants`

**3D contract — `model.equipment.pit-straight-half-silver`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 0.531 × 1.203 × 1.231 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-g3-black-half` — G3-style black half-metre pit section

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-g3-black-half.png` (registry path `assets/blueprint-kit/images/pit-g3-black-half.png`; served from the public root, 46.0 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 46.0 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-g3-black-half`, `barrier-variants`

### `model.equipment.pit-g3-black-half` — G3-style black half-metre pit section

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-g3-black-half.glb` (registry path `assets/blueprint-kit/models/pit-g3-black-half.glb`; served from the public root, 244.9 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 244.9 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-g3-black-half`, `barrier-variants`

**3D contract — `model.equipment.pit-g3-black-half`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 0.531 × 1.203 × 1.231 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-reverse-22p5` — Reverse 22.5° aluminium pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-reverse-22p5.png` (registry path `assets/blueprint-kit/images/pit-reverse-22p5.png`; served from the public root, 72.9 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 72.9 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-reverse-22p5`, `barrier-variants`

### `model.equipment.pit-reverse-22p5` — Reverse 22.5° aluminium pit barrier

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-reverse-22p5.glb` (registry path `assets/blueprint-kit/models/pit-reverse-22p5.glb`; served from the public root, 229.9 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 229.9 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-reverse-22p5`, `barrier-variants`

**3D contract — `model.equipment.pit-reverse-22p5`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.2668 × 1.2057 × 1.2081 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-snake-runner` — Narrow Snake Runner

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-snake-runner.png` (registry path `assets/blueprint-kit/images/pit-snake-runner.png`; served from the public root, 70.7 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 70.7 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-snake-runner`, `barrier-variants`

### `model.equipment.pit-snake-runner` — Narrow Snake Runner

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-snake-runner.glb` (registry path `assets/blueprint-kit/models/pit-snake-runner.glb`; served from the public root, 275.9 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 275.9 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-snake-runner`, `barrier-variants`

**3D contract — `model.equipment.pit-snake-runner`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.0155 × 1.2135 × 1.231 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-wedge-5p5` — Narrow 5.5° wedge

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-wedge-5p5.png` (registry path `assets/blueprint-kit/images/pit-wedge-5p5.png`; served from the public root, 42.1 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 42.1 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-wedge-5p5`, `barrier-variants`

### `model.equipment.pit-wedge-5p5` — Narrow 5.5° wedge

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-wedge-5p5.glb` (registry path `assets/blueprint-kit/models/pit-wedge-5p5.glb`; served from the public root, 277.2 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 277.2 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.
- **Tags:** `pit-wedge-5p5`, `barrier-variants`

**3D contract — `model.equipment.pit-wedge-5p5`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 0.5448 × 1.2037 × 1.2433 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-vario-30` — Vario corner · +30° game preset

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-vario-30.png` (registry path `assets/blueprint-kit/images/pit-vario-30.png`; served from the public root, 76.7 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 76.7 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Static selectable game angle preset, not a continuously articulated or engineered installation.
- **Tags:** `pit-vario-30`, `barrier-variants`

### `model.equipment.pit-vario-30` — Vario corner · +30° game preset

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-vario-30.glb` (registry path `assets/blueprint-kit/models/pit-vario-30.glb`; served from the public root, 262.4 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 262.4 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Static selectable game angle preset, not a continuously articulated or engineered installation.
- **Tags:** `pit-vario-30`, `barrier-variants`

**3D contract — `model.equipment.pit-vario-30`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.2881 × 1.2064 × 1.3631 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-vario-reverse-30` — Vario corner · −30° game preset

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-vario-reverse-30.png` (registry path `assets/blueprint-kit/images/pit-vario-reverse-30.png`; served from the public root, 77.9 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 77.9 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Static selectable game angle preset, not a continuously articulated or engineered installation.
- **Tags:** `pit-vario-reverse-30`, `barrier-variants`

### `model.equipment.pit-vario-reverse-30` — Vario corner · −30° game preset

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-vario-reverse-30.glb` (registry path `assets/blueprint-kit/models/pit-vario-reverse-30.glb`; served from the public root, 262.4 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 262.4 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Static selectable game angle preset, not a continuously articulated or engineered installation.
- **Tags:** `pit-vario-reverse-30`, `barrier-variants`

**3D contract — `model.equipment.pit-vario-reverse-30`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 1.3346 × 1.2064 × 1.3694 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-flex-60` — Flex corner · +60° game preset

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-flex-60.png` (registry path `assets/blueprint-kit/images/pit-flex-60.png`; served from the public root, 71.6 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 71.6 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Static selectable game angle preset, not a continuously articulated or engineered installation.
- **Tags:** `pit-flex-60`, `barrier-variants`

### `model.equipment.pit-flex-60` — Flex corner · +60° game preset

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-flex-60.glb` (registry path `assets/blueprint-kit/models/pit-flex-60.glb`; served from the public root, 206.2 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 206.2 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Static selectable game angle preset, not a continuously articulated or engineered installation.
- **Tags:** `pit-flex-60`, `barrier-variants`

**3D contract — `model.equipment.pit-flex-60`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 0.927 × 1.1325 × 0.2897 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `equipment.thumb.pit-flex-reverse-60` — Flex corner · −60° game preset

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/pit-flex-reverse-60.png` (registry path `assets/blueprint-kit/images/pit-flex-reverse-60.png`; served from the public root, 73.1 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Dimensions / aspect:** 360 × 320 px · 9:8
- **Recommended resolution:** 360 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 128.0 KB max (shipped 73.1 KB)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Static selectable game angle preset, not a continuously articulated or engineered installation.
- **Tags:** `pit-flex-reverse-60`, `barrier-variants`

### `model.equipment.pit-flex-reverse-60` — Flex corner · −60° game preset

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/pit-flex-reverse-60.glb` (registry path `assets/blueprint-kit/models/pit-flex-reverse-60.glb`; served from the public root, 206.2 KB)
- **Purpose:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 206.2 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Keep the appearance and exact model scale; regenerate matching inventory artwork and asset register.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Original LOAD OUT game geometry inspired by public Mojo Barrier visual references. No vendor files or renderings reused.
- **Notes:** Static selectable game angle preset, not a continuously articulated or engineered installation.
- **Tags:** `pit-flex-reverse-60`, `barrier-variants`

**3D contract — `model.equipment.pit-flex-reverse-60`**

| Field | Requirement |
|---|---|
| Physical dimensions | Approximate game visual bounds: 0.8907 × 1.1325 × 0.2895 m; not a manufacturer specification. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 source unit = 1 stylised game metre. |
| Pivot | Floor datum at panel centreline; transport and queue variants centred. |
| Origin | Floor datum at panel centreline; transport and queue variants centred. |
| Animations | None; logistics shift animates the whole model. |
| Bones | None. |
| Bones / nodes | Original grouped meshes batched by material. |
| Materials | Compact original PBR palette. |
| Collision | Game plan and stock model are authoritative. |
| Attachments | None. |
| Loading points | None; fictional game stock markers only. |
| Connection points | Fictional visual game connectors where applicable, not real joint instructions. |
| Budget | Under 512 KiB; compact embedded textures and material batches. |
| Runtime / consumer | Barrier Logistics, Blueprint, Own Your Event and Showroom. |

### `model.equipment.plant-tie-strap` — Plant tie-down strap

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/site-service-kit/models/plant-tie-strap.glb` (registry path `assets/site-service-kit/models/plant-tie-strap.glb`; served from the public root, 62.5 KB)
- **Purpose:** Visible tie-down.
- **Screens:** `plant-drop`
- **Format / max size:** GLB · max 128.0 KB · shipped 62.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions, named moving parts and anchors. File sha256 e943cdd5194384a37abe3e86698b1eef68de1903493293c6eb6dc29bb6fa2a0c.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT asset set 2, approval number 2. Accepted by the owner on 2026-12-26 for gameplay testing only; not accepted for release.
- **Notes:** Ratchet strap that stretches between two points. Origin at the ring end.
- **Tags:** `site-service-kit`, `plant`, `approval-2`

**3D contract — `model.equipment.plant-tie-strap`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.088 × 0.0641 × 1.0704 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Handle, Webbing, End_B |
| Materials | Solid and small-texture PBR materials; see metadata. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | Anchor_B, Anchor_A |
| Connection points | None. |
| Budget | 1376 triangles, 7 draw calls, 64036 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.forklift-gas-cylinder` — Forklift gas cylinder

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/site-service-kit/models/forklift-gas-cylinder.glb` (registry path `assets/site-service-kit/models/forklift-gas-cylinder.glb`; served from the public root, 76.4 KB)
- **Purpose:** Counted fuel stock for the gas F25.
- **Screens:** `plant-drop`
- **Format / max size:** GLB · max 128.0 KB · shipped 76.4 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions, named moving parts and anchors. File sha256 e70a74d229ceccc39a8acda903dbf7c4c7c402a5d77a6e88f34f130e5b467d89.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT asset set 2, approval number 4. Accepted by the owner on 2026-12-26 for gameplay testing only; not accepted for release.
- **Notes:** Original exchangeable cylinder for the gas F25. One counted stock item, full or empty by game state. No real brand or handling information. Game art only.
- **Tags:** `site-service-kit`, `plant`, `approval-4`

**3D contract — `model.equipment.forklift-gas-cylinder`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.318 × 0.813 × 0.3173 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | No moving parts. |
| Materials | Solid and small-texture PBR materials; see metadata. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Anchor_Base |
| Loading points | None. |
| Connection points | Anchor_HandCollar |
| Budget | 2044 triangles, 4 draw calls, 78192 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.gas-cylinder-cage` — Gas cylinder cage

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/site-service-kit/models/gas-cylinder-cage.glb` (registry path `assets/site-service-kit/models/gas-cylinder-cage.glb`; served from the public root, 179.8 KB)
- **Purpose:** Where forklift cylinders are kept and counted.
- **Screens:** `plant-drop`
- **Format / max size:** GLB · max 256.0 KB · shipped 179.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions, named moving parts and anchors. File sha256 795606794f8107833b991a656db25edd501f5d54aedfd5bc5214edc1035e3f44.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT asset set 2, approval number 5. Accepted by the owner on 2026-12-26 for gameplay testing only; not accepted for release.
- **Notes:** Original lockable mesh cage for six counted forklift cylinders. Game art only, not a storage standard.
- **Tags:** `site-service-kit`, `plant`, `approval-5`

**3D contract — `model.equipment.gas-cylinder-cage`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.36 × 1.3013 × 0.9848 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Door, Latch |
| Materials | Solid and small-texture PBR materials; see metadata. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | Slot_1, Slot_2, Slot_3, Slot_4, Slot_5, Slot_6 |
| Connection points | Anchor_Crew |
| Budget | 2770 triangles, 8 draw calls, 184084 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.stage-rolling-riser` — Rolling riser, 8 × 4 ft

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/stage-rolling-riser.glb` (registry path `assets/festival-kit/models/stage-rolling-riser.glb`; served from the public root, 128.3 KB)
- **Purpose:** The wheeled deck a band is set up on side stage, then rolled into place.
- **Screens:** `band-changeover`
- **Format / max size:** GLB · max 256.0 KB · shipped 128.3 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Lattice-sided 8 × 4 ft deck on four castor legs, 0.9 m high. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.stage-rolling-riser`**

| Field | Requirement |
|---|---|
| Physical dimensions | 2.45 × 0.90 × 1.25 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Leg_FL/FR/BL/BR lift out; under each: Castor_* turns about Y, Wheel_* spins about X, Brake_* turns about X (rest is off, +2.2 rad is on). |
| Materials | 1 PBR material: KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | Deck top is y 0.90. |
| Connection points | Lattice rails share bolt holes with stage-deck-trolley decks. |
| Budget | 7178 triangles, 17 draw calls, 131348 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.stage-riser-steps` — Riser access steps with handrails

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/stage-riser-steps.glb` (registry path `assets/festival-kit/models/stage-riser-steps.glb`; served from the public root, 73.8 KB)
- **Purpose:** Short steps that go up to the rolling riser.
- **Screens:** `band-changeover`
- **Format / max size:** GLB · max 256.0 KB · shipped 73.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Three treads, 0.9 m rise, green edge tape, a handrail each side. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.stage-riser-steps`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.09 × 1.85 × 0.98 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, middle of the top edge; steps come down towards +Z. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Handrail_Left, Handrail_Right lift off. |
| Materials | 1 PBR material: KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | None. |
| Connection points | The z = 0 face sits against the edge of stage-rolling-riser (its front edge is z 0.61). |
| Budget | 2376 triangles, 3 draw calls, 75564 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.stage-deck-trolley-empty` — Deck trolley, empty

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/stage-deck-trolley-empty.glb` (registry path `assets/festival-kit/models/stage-deck-trolley-empty.glb`; served from the public root, 171.8 KB)
- **Purpose:** Wheels decks on and off the stage.
- **Screens:** `band-changeover`
- **Format / max size:** GLB · max 256.0 KB · shipped 171.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Wheeled 8 × 4 ft bed with a black end frame and push bar at each end. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.stage-deck-trolley-empty`**

| Field | Requirement |
|---|---|
| Physical dimensions | 2.71 × 1.73 × 1.25 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | EndFrame_Left, EndFrame_Right; Leg_*, Castor_*, Wheel_*, Brake_* as on stage-rolling-riser. |
| Materials | 1 PBR material: KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Push bars at y 1.02, x ±1.34. |
| Loading points | First deck sits at y 0.57; each deck adds 0.1705 m. |
| Connection points | None. |
| Budget | 8994 triangles, 19 draw calls, 175936 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.stage-deck-trolley-loaded` — Deck trolley with seven decks

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/stage-deck-trolley-loaded.glb` (registry path `assets/festival-kit/models/stage-deck-trolley-loaded.glb`; served from the public root, 172.5 KB)
- **Purpose:** The same trolley stacked for the push.
- **Screens:** `band-changeover`
- **Format / max size:** GLB · max 256.0 KB · shipped 172.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Seven loose 8 × 4 ft decks, each its own node sharing one mesh. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.stage-deck-trolley-loaded`**

| Field | Requirement |
|---|---|
| Physical dimensions | 2.71 × 1.76 × 1.27 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Deck_1 (bottom) to Deck_7 (top) lift off one at a time; the rest as stage-deck-trolley-empty. |
| Materials | 1 PBR material: KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Push bars at y 1.02, x ±1.34. |
| Loading points | Deck_1 to Deck_7. |
| Connection points | None. |
| Budget | 18640 triangles, 26 draw calls, 176644 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.stage-fan` — Stage fan on its case

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/stage-fan.glb` (registry path `assets/festival-kit/models/stage-fan.glb`; served from the public root, 239.8 KB)
- **Purpose:** Side-stage fan that moves haze and cools the band.
- **Screens:** `band-changeover`
- **Format / max size:** GLB · max 256.0 KB · shipped 239.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Round fan in an eight-sided front, on a yoke and a black flight case. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.stage-fan`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.69 × 1.13 × 0.52 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre; blows towards +Z. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Head tilts about X, Blades (inside Head) spin about Z, Yoke turns about Y. Case can be hidden to use the fan alone. |
| Materials | 1 PBR material: KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | None. |
| Connection points | Yoke stands on the case top at y 0.518. |
| Budget | 7232 triangles, 4 draw calls, 245544 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.stage-impact-driver` — Cordless impact driver

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/stage-impact-driver.glb` (registry path `assets/festival-kit/models/stage-impact-driver.glb`; served from the public root, 90.4 KB)
- **Purpose:** Crew tool for bolting decks and legs.
- **Screens:** `band-changeover`, `rigger`
- **Format / max size:** GLB · max 256.0 KB · shipped 90.4 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Generic charcoal and cream tool with a socket bit. No maker. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.stage-impact-driver`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.09 × 0.24 × 0.21 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground under the battery, so it can stand on a deck; bit points to +Z. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Bit spins about Z, Trigger squeezes along -Z. |
| Materials | 1 PBR material: KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Anchor_Hand (grip), Anchor_BitTip (socket face). |
| Loading points | None. |
| Connection points | None. |
| Budget | 2389 triangles, 3 draw calls, 92556 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.stage-marking-tape` — Floor marking tape and marks

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/stage-marking-tape.glb` (registry path `assets/festival-kit/models/stage-marking-tape.glb`; served from the public root, 37.0 KB)
- **Purpose:** Tape roll and the marks that show where a riser lands.
- **Screens:** `band-changeover`
- **Format / max size:** GLB · max 256.0 KB · shipped 37.0 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Bright green roll plus a torn corner mark and a cross mark. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.stage-marking-tape`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.60 × 0.05 × 0.19 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Each piece on the ground at its own origin. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Roll, Mark_Corner, Mark_Cross are separate pieces to clone on their own. |
| Materials | 2 PBR materials: MarkingTape, KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | None. |
| Connection points | Mark_Corner turns about the outside of its corner; recolour with the MarkingTape material. |
| Budget | 884 triangles, 4 draw calls, 37864 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.stage-warning-tape` — Warning tape and posts

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/stage-warning-tape.glb` (registry path `assets/festival-kit/models/stage-warning-tape.glb`; served from the public root, 49.5 KB)
- **Purpose:** Keeps people out from under the lift and back from a stage edge.
- **Screens:** `rigger`
- **Format / max size:** GLB · max 256.0 KB · shipped 49.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Two weighted posts and a strip reading CAUTION / KEEP CLEAR. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.stage-warning-tape`**

| Field | Requirement |
|---|---|
| Physical dimensions | 2.38 × 1.07 × 0.38 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground under Post_A. |
| Origin | Ground level at the model origin. |
| Animations | Sag morph target on Tape. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Post_A, Post_B, Tape. Set Tape.scale.x and the WarningTape map.repeat.x to (length / 2) so the lettering is never stretched; morph Sag 1 = 0.25 m of droop (the file opens at 1). |
| Materials | 2 PBR materials: KitPaint, WarningTape. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Tape fixes at y 1.00 on each post. |
| Loading points | None. |
| Connection points | Tape starts at its origin and runs 2 m along +X. |
| Budget | 1812 triangles, 3 draw calls, 50720 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.stage-ballast-block` — Tall concrete ballast block

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/stage-ballast-block.glb` (registry path `assets/festival-kit/models/stage-ballast-block.glb`; served from the public root, 31.3 KB)
- **Purpose:** Heavy block seen under the stage, holding the roof legs down.
- **Screens:** `rigger`
- **Format / max size:** GLB · max 256.0 KB · shipped 31.3 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Cast block with fork slots and two sunk lifting loops. Larger, plainer companion to festival-ballast. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.stage-ballast-block`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.50 × 1.28 × 0.75 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | No moving parts. |
| Materials | 1 PBR material: KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Lifting loops at x ±0.42, y 1.28. |
| Loading points | Fork slots at x ±0.36, 0.20 wide and 0.09 high. |
| Connection points | None. |
| Budget | 628 triangles, 1 draw calls, 32096 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.crowd-barrier-mesh` — Mesh-filled crowd barrier

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/crowd-barrier-mesh.glb` (registry path `assets/festival-kit/models/crowd-barrier-mesh.glb`; served from the public root, 100.3 KB)
- **Purpose:** Pedestrian barrier filled with welded mesh.
- **Screens:** `barrier-crew`
- **Format / max size:** GLB · max 256.0 KB · shipped 100.3 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Same height and length class as the plain pedestrian barrier, with hooks one end and eyes the other. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.crowd-barrier-mesh`**

| Field | Requirement |
|---|---|
| Physical dimensions | 2.33 × 1.10 × 0.66 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Foot_Left, Foot_Right swing about Y. |
| Materials | 1 PBR material: KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | None. |
| Connection points | Anchor_HookEnd and Anchor_EyeEnd; barriers join every 2.31 m along X. |
| Budget | 2856 triangles, 3 draw calls, 102732 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.stage-running-order-board` — Running order board

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/stage-running-order-board.glb` (registry path `assets/festival-kit/models/stage-running-order-board.glb`; served from the public root, 30.3 KB)
- **Purpose:** Shows the game’s own made-up running order.
- **Screens:** `band-changeover`
- **Format / max size:** GLB · max 256.0 KB · shipped 30.3 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Clipboard with a blank sheet, clip, marker and folding back leg. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.stage-running-order-board`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.35 × 0.50 × 0.04 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, middle of the bottom edge; faces +Z. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Prop opens about X (0.42 rad stands it, with the board leaned back 0.2 rad). |
| Materials | 2 PBR materials: KitPaint, BoardFace. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | None. |
| Connection points | Face has its own BoardFace material with 0 to 1 picture coordinates, 0.297 × 0.408 m, for a canvas texture. |
| Budget | 780 triangles, 3 draw calls, 31036 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.show-drone` — Show drone (crowd version)

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/show-drone.glb` (registry path `assets/festival-kit/models/show-drone.glb`; served from the public root, 34.5 KB)
- **Purpose:** Light version for whole fields of drones.
- **Screens:** `drone-crew`
- **Format / max size:** GLB · max 256.0 KB · shipped 34.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Frosted body that glows, red and grey propeller pairs, black legs. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.show-drone`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.47 × 0.13 × 0.43 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre; battery lead at -Z. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Prop_FL_Grey, Prop_BR_Grey, Prop_FR_Red, Prop_BL_Red spin about Y, each pair the opposite way. |
| Materials | 2 PBR materials: KitPaint, DroneLamp. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | None. |
| Connection points | Lamp has its own DroneLamp material: set emissive to colour the light. Four meshes in all (Frame, Lamp, two propellers) for instancing. |
| Budget | 712 triangles, 6 draw calls, 35288 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.show-drone-close` — Show drone (close-up version)

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/show-drone-close.glb` (registry path `assets/festival-kit/models/show-drone-close.glb`; served from the public root, 183.6 KB)
- **Purpose:** Same drone for the pit bench and close cameras.
- **Screens:** `drone-crew`
- **Format / max size:** GLB · max 256.0 KB · shipped 183.6 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** As show-drone with motors, screws, leads and curved legs. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.show-drone-close`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.47 × 0.15 × 0.43 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre; battery lead at -Z. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Same names as show-drone. |
| Materials | 2 PBR materials: KitPaint, DroneLamp. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | None. |
| Connection points | Same as show-drone. |
| Budget | 5430 triangles, 6 draw calls, 188052 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.led-mesh-panel-500` — LED mesh panel, 500 mm

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/led-mesh-panel-500.glb` (registry path `assets/festival-kit/models/led-mesh-panel-500.glb`; served from the public root, 44.0 KB)
- **Purpose:** See-through screen panel, seen from behind on stage.
- **Screens:** `led-crew`
- **Format / max size:** GLB · max 256.0 KB · shipped 44.0 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Open louvre panel in the same 500 mm family as led-cabinet-500. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.led-mesh-panel-500`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.50 × 0.50 × 0.09 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Panel centre, as led-cabinet-500 (not the ground). |
| Origin | Panel centre. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | No moving parts. |
| Materials | 2 PBR materials: KitPaint, Screen. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | None. |
| Connection points | Same width, height and front plane as led-cabinet-500. Screen has its own Screen material with 0 to 1 picture coordinates over the whole panel. |
| Budget | 1224 triangles, 2 draw calls, 45032 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.led-mesh-panel-1000` — LED mesh panel, 1000 mm

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/led-mesh-panel-1000.glb` (registry path `assets/festival-kit/models/led-mesh-panel-1000.glb`; served from the public root, 66.3 KB)
- **Purpose:** See-through screen panel, seen from behind on stage.
- **Screens:** `led-crew`
- **Format / max size:** GLB · max 256.0 KB · shipped 66.3 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Open louvre panel in the same 500 mm family as led-cabinet-1000. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.led-mesh-panel-1000`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.50 × 1.00 × 0.09 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Panel centre, as led-cabinet-1000 (not the ground). |
| Origin | Panel centre. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | No moving parts. |
| Materials | 2 PBR materials: KitPaint, Screen. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | None. |
| Connection points | Same width, height and front plane as led-cabinet-1000. Screen has its own Screen material with 0 to 1 picture coordinates over the whole panel. |
| Budget | 1720 triangles, 2 draw calls, 67860 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.stage-riser-skirt-hung` — Riser skirt, hung

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/stage-riser-skirt-hung.glb` (registry path `assets/festival-kit/models/stage-riser-skirt-hung.glb`; served from the public root, 56.4 KB)
- **Purpose:** Black cloth that hides the legs once the riser is in place.
- **Screens:** `band-changeover`
- **Format / max size:** GLB · max 256.0 KB · shipped 56.4 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Heavy black cloth in soft folds for the long edge of a 0.9 m riser. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.stage-riser-skirt-hung`**

| Field | Requirement |
|---|---|
| Physical dimensions | 2.44 × 0.89 × 0.11 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, under the middle of the top edge; cloth faces +Z. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Skirt drops from its top edge (squash scale.y to show it being let down). |
| Materials | 1 PBR material: KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | None. |
| Connection points | Top edge at y 0.90. Hang it at z 0.612 on stage-rolling-riser; scale.x by 0.5 for the short edge. |
| Budget | 2200 triangles, 1 draw calls, 57724 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.stage-riser-skirt-rolled` — Riser skirt, rolled and tied

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/stage-riser-skirt-rolled.glb` (registry path `assets/festival-kit/models/stage-riser-skirt-rolled.glb`; served from the public root, 70.3 KB)
- **Purpose:** The same cloth as carried and packed.
- **Screens:** `band-changeover`
- **Format / max size:** GLB · max 256.0 KB · shipped 70.3 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Rolled cloth with two ties. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.stage-riser-skirt-rolled`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.89 × 0.14 × 0.24 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre; roll lies along X. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | No moving parts. |
| Materials | 1 PBR material: KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Ties at x ±0.24 are the hand positions. |
| Loading points | None. |
| Connection points | None. |
| Budget | 2036 triangles, 1 draw calls, 71936 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.stage-lighting-cart` — Lighting cart

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/stage-lighting-cart.glb` (registry path `assets/festival-kit/models/stage-lighting-cart.glb`; served from the public root, 248.9 KB)
- **Purpose:** Rolls a whole row of moving lights on or off in one push.
- **Screens:** `band-changeover`
- **Format / max size:** GLB · max 256.0 KB · shipped 248.9 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** 4 m low truss on six braked castors, uprights and a double push rail, black cloth on the ends. Comes without lights. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.stage-lighting-cart`**

| Field | Requirement |
|---|---|
| Physical dimensions | 4.32 × 1.26 × 0.83 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre; long side along X. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Castor_*, Wheel_*, Brake_* under Leg_FL/FR/ML/MR/BL/BR; EndCloth_Left, EndCloth_Right lift off. |
| Materials | 1 PBR material: KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Push rails at y 1.20, running 0.16 m past each end. |
| Loading points | Socket_Top_1 to 4 for light-moving-profile, Socket_Base_1 to 4 for light-moving-wash. Add the light as a child with scale 1.7 and position y -0.303; the socket already turns it upright. |
| Connection points | None. |
| Budget | 14500 triangles, 27 draw calls, 254832 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.wheel-pod-light` — Pod light

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/wheel-pod-light.glb` (registry path `assets/festival-kit/models/wheel-pod-light.glb`; served from the public root, 487.2 KB)
- **Purpose:** The light that goes in a pod of the big wheel: a big moving light and a strobe strapped to a low wheeled platform.
- **Screens:** `nye-crew`
- **Format / max size:** GLB · max 512.0 KB · shipped 487.2 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-wheel-light.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-wheel-light.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** The platform is 0.70 × 1.20 m: the length is a GUESS (UNIT in src/nye/wheelie-plan.ts follows it). The game writes the pod number on the two white cards. Game art only.
- **Tags:** `festival-kit`, `big-wheel-kit`

**3D contract — `model.equipment.wheel-pod-light`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.75 × 1.27 × 1.21 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre; the strobe end is +Z, whoever pushes stands at -Z. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Castor_*, Wheel_*, Brake_* for FL/FR/BL/BR; Yoke turns, Head tilts in it; Strobe and Glass light up. Show Frame or Silver, and Straps or Slack, never both. |
| Materials | 4 PBR materials: KitPaint, Lens, StrobeFace, StrobeWarm. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Hands go on the back of the lamp (y 1.12) or the back of the box (y 0.50); the front of the board is at y 0.33. |
| Loading points | None. |
| Connection points | None. |
| Budget | 13364 triangles, 22 draw calls, 498888 bytes; a light in use draws one frame and one state of the straps, at most 12196 triangles. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.wheel-pod-light-far` — Pod light (plainer, for far off)

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/wheel-pod-light-far.glb` (registry path `assets/festival-kit/models/wheel-pod-light-far.glb`; served from the public root, 261.9 KB)
- **Purpose:** The light that goes in a pod of the big wheel: the plainer one, from about 8 metres on.
- **Screens:** `nye-crew`
- **Format / max size:** GLB · max 288.0 KB · shipped 261.9 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-wheel-light.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-wheel-light.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** The platform is 0.70 × 1.20 m: the length is a GUESS (UNIT in src/nye/wheelie-plan.ts follows it). The game writes the pod number on the two white cards. Game art only.
- **Tags:** `festival-kit`, `big-wheel-kit`

**3D contract — `model.equipment.wheel-pod-light-far`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.75 × 1.27 × 1.20 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre; the strobe end is +Z, whoever pushes stands at -Z. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | WheelPodLight with Body, Lit and Frame or Silver: show one frame. |
| Materials | 4 PBR materials: KitPaint, Lens, StrobeFace, StrobeWarm. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Hands go on the back of the lamp (y 1.12) or the back of the box (y 0.50); the front of the board is at y 0.33. |
| Loading points | None. |
| Connection points | None. |
| Budget | 4952 triangles, 6 draw calls, 268224 bytes; one of the two frames is drawn. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.heras-green-cloth` — Green cloth for a Heras panel

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/heras-green-cloth.glb` (registry path `assets/festival-kit/models/heras-green-cloth.glb`; served from the public root, 114.5 KB)
- **Purpose:** Netting that stops people seeing through a fence.
- **Screens:** `barrier-crew`, `toilet-compound`
- **Format / max size:** GLB · max 256.0 KB · shipped 114.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** See-through green netting with hems, eyelets and cable ties. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.heras-green-cloth`**

| Field | Requirement |
|---|---|
| Physical dimensions | 3.01 × 1.92 × 0.12 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Same point as the panel: bottom of its legs, middle. The cloth is on the +Z face. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Cloth and Ties can be shown separately. |
| Materials | 2 PBR materials: HerasCloth, KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | None. |
| Connection points | Same origin as the crew Heras panel (3.0 × 1.99 m): add it as a child of the panel. Uses its own HerasCloth material, opacity 0.90. |
| Budget | 2948 triangles, 2 draw calls, 117220 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.crew-phone` — Crew phone

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/crew-phone.glb` (registry path `assets/festival-kit/models/crew-phone.glb`; served from the public root, 32.5 KB)
- **Purpose:** Something for a crew member to look at or talk into.
- **Screens:** `crew`
- **Format / max size:** GLB · max 256.0 KB · shipped 32.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Original phone with a call-list screen and an invented site plan. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.crew-phone`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.07 × 0.15 × 0.01 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Palm point on the back, 59 mm above the bottom edge; screen faces +Z, top is +Y. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | None. |
| Materials | 2 PBR materials: KitPaint, PhoneScreen. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Origin is where the palm sits on the back. |
| Loading points | None. |
| Connection points | Screen has its own PhoneScreen material; both faces share one picture: emissiveMap.offset.x 0 is the call list, 0.5 is the site plan. |
| Budget | 476 triangles, 2 draw calls, 33240 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.event-mat` — Event mat

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/event-mat.glb` (registry path `assets/festival-kit/models/event-mat.glb`; served from the public root, 37.7 KB)
- **Purpose:** Grey plastic mat that is laid by hand to make a clean floor or walkway.
- **Screens:** `yard`, `site-crew`
- **Format / max size:** GLB · max 256.0 KB · shipped 37.7 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Square 1.22 m mat, 38 mm thick, about 20 kg, fine tread on top and an open ribbed core underneath. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.event-mat`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.22 × 0.04 × 1.22 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, under the middle of the 1.118 m top plate (not the middle of the whole mat). |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Fastener_1 to 4: quarter turn about y locks them. |
| Materials | 2 PBR materials: KitPaint, EventMat. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Hold it on edge by any side; the ribs show on the back. |
| Loading points | Lay on a 1.118 m grid, all facing the same way: the under-lips on -X and -Z slide below the next mats and the tops finish flush. |
| Connection points | None. |
| Budget | 596 triangles, 6 draw calls, 38636 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.event-mat-pallet` — Pallet of event mats

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/event-mat-pallet.glb` (registry path `assets/festival-kit/models/event-mat-pallet.glb`; served from the public root, 87.8 KB)
- **Purpose:** A delivery of sixty mats.
- **Screens:** `yard`, `site-crew`
- **Format / max size:** GLB · max 256.0 KB · shipped 87.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Two stacks of thirty mats, 1.14 m of matting on a 2.44 m timber pallet, strapped. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.event-mat-pallet`**

| Field | Requirement |
|---|---|
| Physical dimensions | 2.45 × 1.28 × 1.24 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre; long side along X. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Stack_A, Stack_B, Straps can be hidden. To take mats off the top, call geometry.setDrawRange(0, 66 * matsLeft) on a stack with its own geometry copy. |
| Materials | 2 PBR materials: KitPaint, EventMat. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Forks go in from the long side, between the two middle bearers. |
| Loading points | None. |
| Connection points | About 1.2 tonnes. |
| Budget | 1584 triangles, 4 draw calls, 89876 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.event-mat-field` — Event matting, laid

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/event-mat-field.glb` (registry path `assets/festival-kit/models/event-mat-field.glb`; served from the public root, 36.9 KB)
- **Purpose:** Cheap floor for covering whole yards.
- **Screens:** `yard`
- **Format / max size:** GLB · max 256.0 KB · shipped 36.9 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Four by four mats laid and locked, with small dark fasteners at the joints. One mesh, one material, 40 triangles. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.event-mat-field`**

| Field | Requirement |
|---|---|
| Physical dimensions | 4.47 × 0.04 × 4.47 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre; top at y 0.038. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | None. |
| Materials | 1 PBR material: EventMat. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Repeat every 4.472 m in X and Z with one InstancedMesh: any area is one draw. |
| Loading points | Loose mats line up with it at the same 1.118 m pitch. |
| Connection points | None. |
| Budget | 40 triangles, 1 draw calls, 37836 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.strapping-tool` — Hand strapping tool

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/strapping-tool.glb` (registry path `assets/festival-kit/models/strapping-tool.glb`; served from the public root, 55.1 KB)
- **Purpose:** Pulls a plastic strap tight round a pallet and seals it.
- **Screens:** `yard`, `site-crew`
- **Format / max size:** GLB · max 256.0 KB · shipped 55.1 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** One combined hand tensioner and sealer for plastic strap. Size taken from public listings of 12 to 19 mm tools (385 × 62 × 207 mm); the strap path is widened to 32 mm to suit the straps on the matting pallet. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.strapping-tool`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.10 × 0.21 × 0.39 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, middle of the foot plate; handle towards -Z. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | TensionLever: rotate about x, 0 at rest, pump between -0.7 and +0.4. SealLever: rotate about x, 0 at rest, +1.0 is sealed. |
| Materials | 1 PBR material: KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Grip is the hand point on the rear handle; TensionLever_Hold and SealLever_Hold move with the levers. |
| Loading points | StrapPath: the strap passes here, along z. |
| Connection points | None. |
| Budget | 1720 triangles, 3 draw calls, 56416 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.strapping-trolley` — Strapping reel trolley

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/strapping-trolley.glb` (registry path `assets/festival-kit/models/strapping-trolley.glb`; served from the public root, 203.5 KB)
- **Purpose:** Carries the strap, the hand tool and spare buckles round the yard.
- **Screens:** `yard`, `site-crew`
- **Format / max size:** GLB · max 256.0 KB · shipped 203.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Two-wheeled dispenser with a 406 mm core reel and an open tool tray, about 1 m high as public listings give. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.strapping-trolley`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.53 × 1.02 × 0.88 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, below the reel; the strap comes off towards +Z. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Reel turns about x; Wheel_L and Wheel_R turn about x; StrapTail can be hidden. |
| Materials | 1 PBR material: KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Handle is the push point; ToolTray is where the hand tool sits (turn it 90 degrees about y). |
| Loading points | None. |
| Connection points | Tip it back about the wheel axle at y 0.105, z -0.19. |
| Budget | 5938 triangles, 5 draw calls, 208408 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.pallet-strap-loop` — Pallet strap, one loop

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/pallet-strap-loop.glb` (registry path `assets/festival-kit/models/pallet-strap-loop.glb`; served from the public root, 27.2 KB)
- **Purpose:** One strap going on or coming off the matting pallet.
- **Screens:** `yard`, `site-crew`
- **Format / max size:** GLB · max 256.0 KB · shipped 27.2 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Black 32 mm strap round the matting pallet and under its top boards, with buckle and tail. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.pallet-strap-loop`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.05 × 1.17 × 1.24 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Same origin height as event-mat-pallet: ground, under the middle of the load. |
| Origin | Ground level at the model origin. |
| Animations | Slack morph target on Strap and Buckle. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Morph Slack on Strap and Buckle: 0 is pulled tight (the file opens at 0), 0.14 lifts the strap into the hand tool standing on the load, 1 is loose. Buckle can be hidden until it is sealed. |
| Materials | 1 PBR material: KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | None. |
| Connection points | To band a pallet: hide Straps on event-mat-pallet, then add this at x -0.93, -0.33, 0.29 and 0.89. |
| Budget | 528 triangles, 2 draw calls, 27820 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.strap-offcut` — Strap offcut

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/strap-offcut.glb` (registry path `assets/festival-kit/models/strap-offcut.glb`; served from the public root, 7.5 KB)
- **Purpose:** Litter left after a pallet is cut open.
- **Screens:** `yard`, `cleaners`
- **Format / max size:** GLB · max 256.0 KB · shipped 7.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Snipped flat piece of the same black strap. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.strap-offcut`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.03 × 0.04 × 0.44 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre; lies along Z. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | No moving parts. |
| Materials | 1 PBR material: KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None. |
| Budget | 116 triangles, 1 draw calls, 7716 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.fork-extensions` — Fork extensions, pair

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/fork-extensions.glb` (registry path `assets/festival-kit/models/fork-extensions.glb`; served from the public root, 71.6 KB)
- **Purpose:** Slip over the forks of the F25 to reach a deeper load.
- **Screens:** `yard`, `barrier-crew`
- **Format / max size:** GLB · max 256.0 KB · shipped 71.6 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** Steel sleeves with 5 mm plate, open at the heel, tapered at the tip, worn paint. 1.775 m from heel to tip: the 1.135 m fork fills 63.9 percent, above the usual 60 percent rule (AS 2359.15, also given in a truck maker manual). Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.fork-extensions`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.91 × 0.08 × 1.89 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, between the two heels. Each sleeve origin: heel, middle of the fork, at the fork top. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Sleeve_L and Sleeve_R slide along z; Pin_L and Pin_R slide out along x and stay with their sleeve. |
| Materials | 1 PBR material: KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Hands go round the heel cheeks or under the tip. |
| Loading points | For the F25 put each sleeve at x = fork spread, y = fork height, z = 1.525 in the machine frame. |
| Connection points | The sleeve adds 5 mm above the fork and hangs 75 mm below fork height, so keep the fork at 0.105 or higher inside a pocket with a 0.03 floor. |
| Budget | 1512 triangles, 4 draw calls, 73308 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.fork-extensions-stored` — Fork extensions, stored

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/fork-extensions-stored.glb` (registry path `assets/festival-kit/models/fork-extensions-stored.glb`; served from the public root, 75.3 KB)
- **Purpose:** The pair put away in the yard.
- **Screens:** `yard`
- **Format / max size:** GLB · max 256.0 KB · shipped 75.3 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-changeover-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-changeover-kit.py. Proportions studied from the owner’s own site photos; no maker, company or event name is copied.
- **Notes:** The same two sleeves lying flat on two timber bearers with the pins in. Game art only.
- **Tags:** `festival-kit`, `changeover-kit`

**3D contract — `model.equipment.fork-extensions-stored`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.52 × 0.16 × 1.92 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground centre; sleeves lie along Z. |
| Origin | Ground level at the model origin. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Same names as fork-extensions, plus Bearers. |
| Materials | 1 PBR material: KitPaint. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Same as fork-extensions. |
| Loading points | None. |
| Connection points | None. |
| Budget | 1624 triangles, 5 draw calls, 77076 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.work-gloves` — Work gloves and sleeve

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/work-gloves.glb` (registry path `assets/festival-kit/models/work-gloves.glb`; served from the public root, 140.7 KB)
- **Purpose:** Hands for close-ups on hands-on jobs: gripping a pin, gripping a handle or tube, and flat on a surface.
- **Screens:** `rigger`
- **Format / max size:** GLB · max 150.0 KB · shipped 140.7 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real sizes, node names and material names. Rebuild with scripts/bake-work-gloves.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-work-gloves.py. Own cartoon design; no maker is copied.
- **Notes:** One right hand in three poses. The left hand is the same shape mirrored. Drive it with src/plant/work-gloves.ts. Game art only.
- **Tags:** `festival-kit`, `hands`

**3D contract — `model.equipment.work-gloves`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.12 × 0.23 × 0.07 m for the flat hand; the sleeve is 0.19 m long. |
| Coordinate system | glTF 2.0 right-handed. +X out of the thumb side, +Y from elbow to hand, +Z out of the palm. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Middle of what is held. Flat: on the surface under the palm. Sleeve: in the wrist. |
| Origin | Middle of what is held. |
| Animations | None. Swap the pose node. |
| Bones | None — one mesh for each pose. |
| Bones / nodes | Grip_Pin (round a 28 mm bar), Grip_Handle (round a 46 mm bar), Flat, Sleeve. All four sit on the origin; show one pose and place Sleeve at the wrist. |
| Materials | 5 plain colours: Leather, Patch, Cuff, Sleeve, Band. |
| Collision | Not supplied. |
| Attachments | The sleeve goes on at (0, -0.105, back of the hand); see WRIST and BACK in src/plant/work-gloves.ts. |
| Loading points | None. |
| Connection points | The held bar runs along X through the origin. |
| Budget | 2346 triangles for a grip, 484 for the sleeve, 144108 bytes for the file. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.seating-stacking-chair` — Padded stacking chair

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/seating-stacking-chair.glb` (registry path `assets/festival-kit/models/seating-stacking-chair.glb`; served from the public root, 57.0 KB)
- **Purpose:** The chair lifted, stacked and wheeled away in Chair Clear-up, drawn as instances.
- **Screens:** `chair-clear-up`
- **Format / max size:** GLB · max 72.0 KB · shipped 57.0 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real size, the ground pivot and how one sits on the next. Rebuild with scripts/bake-stacking-chair.py, which stops if a stacked pair would cut into each other.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-stacking-chair.py. Own plain design; no maker is copied.
- **Notes:** Each chair in a stack sits 0.12 m above and 0.012 m in front of the one below. Game art only.
- **Tags:** `festival-kit`, `seating`

**3D contract — `model.equipment.seating-stacking-chair`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.575 × 0.832 × 0.579 m; seat top at 0.455 m. |
| Coordinate system | glTF 2.0 right-handed, +Y up. Whoever sits in it faces +Z. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, under the middle of the seat. |
| Origin | Ground, under the middle of the seat. |
| Animations | None. |
| Bones | None — one rigid mesh. |
| Bones / nodes | stacking-chair |
| Materials | One small colour strip shared by every part. |
| Collision | Not supplied. The job's plan owns the footprint, 0.6 × 0.6 m. |
| Attachments | None. |
| Loading points | None. |
| Connection points | The next chair in a stack goes at (0, 0.12, 0.012). |
| Budget | 1416 triangles, 1 draw call, 58388 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.seating-chair-stack-mover` — Chair stack mover

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/seating-chair-stack-mover.glb` (registry path `assets/festival-kit/models/seating-chair-stack-mover.glb`; served from the public root, 109.0 KB)
- **Purpose:** The two-wheel frame that carries one stack of chairs to the bay in Chair Clear-up.
- **Screens:** `chair-clear-up`
- **Format / max size:** GLB · max 128.0 KB · shipped 109.0 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real size, the pivot, the axle, the two wheel parts and how a stack sits on it. Rebuild with scripts/bake-chair-stack-mover.py, which stops if it would cut into a stack of ten.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-chair-stack-mover.py. Own plain design; no maker is copied.
- **Notes:** The middle of the stack stands 0.43 m in front of the frame. It tips about the axle, 0.11 m up and 0.10 m behind the frame. Game art only.
- **Tags:** `festival-kit`, `seating`

**3D contract — `model.equipment.seating-chair-stack-mover`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.49 × 1.291 × 0.82 m; arms at 0.372 m. |
| Coordinate system | glTF 2.0 right-handed, +Y up. It is pushed towards +Z. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, under the middle of the frame. |
| Origin | Ground, under the middle of the frame. |
| Animations | None. |
| Bones | None — a rigid frame and two wheels that turn about X. |
| Bones / nodes | chair-stack-mover, wheel-left, wheel-right |
| Materials | One small colour strip shared by every part. |
| Collision | Not supplied. MOVER in src/chairs/chair-job.ts owns the footprint, which grows as a stack leans back. |
| Attachments | Grips at (±0.09, 1.27, -0.055). |
| Loading points | A stack stands at (0, 0, 0.43), facing +Z. |
| Connection points | None. |
| Budget | 2420 triangles, 3 draw calls, 111608 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.festival-litter` — Festival litter set

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/festival-litter.glb` (registry path `assets/festival-kit/models/festival-litter.glb`; served from the public root, 66.5 KB)
- **Purpose:** What guests drop and the cleaning crew clears.
- **Screens:** `field-to-festival`, `creative-event`
- **Format / max size:** GLB · max 128.0 KB · shipped 66.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions, named moving parts and pivots. Rebuild with scripts/bake-festival-life.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-festival-life.py. No real make, badge or logo.
- **Notes:** Eight small shapes drawn as shared instances, one draw each.
- **Tags:** `festival-kit`, `living-festival`, `litter`

**3D contract — `model.equipment.festival-litter`**

| Field | Requirement |
|---|---|
| Physical dimensions | Cups, plate, tray, bottle, can and napkin at true size, up to 0.23 m. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, under the middle of each piece. |
| Origin | Ground, under the middle of each piece. |
| Animations | None. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | litter-cup, litter-cup-tipped, litter-cup-crushed, litter-plate, litter-tray, litter-bottle, litter-can, litter-napkin |
| Materials | One small colour strip shared by every part; lamps glow. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None. |
| Budget | 1455 triangles, 8 draw calls, 68048 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.crew.terry` — Terry, site crew

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/models/crew/terry-3a644291.glb` (registry path `assets/models/crew/terry-3a644291.glb`; served from the public root, 1.27 MB)
- **Purpose:** Site crew person with bones and a talking face, worn over the plain working figure.
- **Screens:** `car-park-shift`
- **Format / max size:** GLB · max 1.34 MB · shipped 1.27 MB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Rebuild with scripts/crew-3d/make.sh. Keep the bone and face shape names.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Terry's approved pictures turned into a raw model with Rodin 2.5, then rebuilt, boned and given a face by scripts/crew-3d.
- **Notes:** If it does not load, the plain figure stays.
- **Tags:** `crew`, `terry`, `talking-face`

**3D contract — `model.crew.terry`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.83 m tall. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, between the boots. |
| Origin | Ground, between the boots. |
| Animations | None in the file. Moved by src/render/crew-skin.ts. |
| Bones | 54, Jim's names. |
| Bones / nodes | Body and Head skins |
| Materials | Two, colour, roughness and bumps each. |
| Collision | Not supplied. The plain figure owns it. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None. |
| Budget | 22616 triangles, 2 draw calls, 1201516 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.crew.lee` — Lee, event security

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/models/crew/lee-42a4fe49.glb` (registry path `assets/models/crew/lee-42a4fe49.glb`; served from the public root, 1.15 MB)
- **Purpose:** Security on the gate with bones and a talking face, worn over the plain working figure in Car Park Open.
- **Screens:** `car-park-shift`
- **Format / max size:** GLB · max 1.43 MB · shipped 1.15 MB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Rebuild with scripts/crew-3d/make.sh. Keep the bone and face shape names.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Lee's picture turned into a raw model with Rodin 2.5, given Terry's hands in his own skin colour, then rebuilt, boned and given a face by scripts/crew-3d.
- **Notes:** If it does not load, the plain figure stays.
- **Tags:** `crew`, `lee`, `talking-face`

**3D contract — `model.crew.lee`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.90 m tall. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, between the boots. |
| Origin | Ground, between the boots. |
| Animations | None in the file. Moved by src/render/crew-skin.ts. |
| Bones | 54, Jim's names. |
| Bones / nodes | Body, Head and Kit skins, with a lighter far figure |
| Materials | Three: body, head, and plain-coloured kit (radio, earpiece). |
| Collision | Not supplied. The plain figure owns it. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None. |
| Budget | 27637 triangles, 3 draw calls, 1203464 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.crew.dog` — Security dog

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/models/crew/dog-868cea30.glb` (registry path `assets/models/crew/dog-868cea30.glb`; served from the public root, 1.02 MB)
- **Purpose:** The guard dog on the car park gate with Lee: walks, sits, watches and wags.
- **Screens:** `car-park`
- **Format / max size:** GLB · max 1.43 MB · shipped 1.02 MB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Rebuild with scripts/crew-3d/dog.py. Keep the bone names and the blink shape.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** The approved dog picture turned into a raw model with Rodin 2.5, then lightened, recoloured, boned and given eyelids by scripts/crew-3d/dog.py.
- **Notes:** If it does not load, the gate has no dog and the job plays on.
- **Tags:** `crew`, `dog`, `security`

**3D contract — `model.crew.dog`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.92 m to the ear tips, 1.33 m nose to tail. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, under the middle of the body. |
| Origin | Ground, under the middle of the body. |
| Animations | None in the file. Moved by src/render/guard-dog.ts. |
| Bones | 25, all standing straight up at rest. |
| Bones / nodes | One skin |
| Materials | One: colour and bumps. |
| Collision | A box from src/site-service/gate-dog.ts, tail not counted. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None. |
| Budget | 13128 triangles, 1 draw call, 1064980 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.crew.pigeon` — Pigeon

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/models/crew/pigeon-ea2d3e41.glb` (registry path `assets/models/crew/pigeon-ea2d3e41.glb`; served from the public root, 329.7 KB)
- **Purpose:** The pigeons feeding in the car park: they walk, peck, go up when a car or a person comes close, and come back.
- **Screens:** `car-park`
- **Format / max size:** GLB · max 488.3 KB · shipped 329.7 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Rebuild with scripts/crew-3d/pigeon.py. Keep the part names.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Built and painted from the approved pigeon picture by scripts/crew-3d/pigeon.py.
- **Notes:** If it does not load, there are no pigeons and the job plays on.
- **Tags:** `crew`, `pigeon`

**3D contract — `model.crew.pigeon`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.30 m tall, 0.32 m beak to tail, 0.66 m across open wings. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, under the feet. |
| Origin | Ground, under the feet. |
| Animations | None in the file. Moved by src/render/pigeons.ts. |
| Bones | None: eleven loose parts, each turning about its own joint. |
| Bones / nodes | Body, Head, Tail, two legs, two folded wings, two open wings in two parts each |
| Materials | Three: feathers, neck and eye, all from one picture. |
| Collision | None. They get out of the way. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None. |
| Budget | 10084 triangles, 13 draw calls however many birds, 337568 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.crew.rat` — Site rat

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/models/crew/rat-cb442309.glb` (registry path `assets/models/crew/rat-cb442309.glb`; served from the public root, 383.3 KB)
- **Purpose:** The rats that come out when a site is left dirty and run off when it is cleaned. In the Rubbish Round.
- **Screens:** `living-festival`, `rubbish-round`
- **Format / max size:** GLB · max 400.0 KB · shipped 383.3 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Rebuild with scripts/crew-3d/rat.py. Keep the part and bone names.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Built and painted from the approved rat picture by scripts/crew-3d/rat.py.
- **Notes:** Up to five at once, as many as the rubbish is worth. If it does not load, there are no rats and the job plays on.
- **Tags:** `crew`, `rat`

**3D contract — `model.crew.rat`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.23 m nose to rump, 0.18 m tail, 0.19 m to the ear tips on all fours. A little bigger than a real rat. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, under the feet. |
| Origin | Ground, under the feet. |
| Animations | None in the file. Moved by src/render/rat-figure.ts. |
| Bones | 37, all with no turn at rest. |
| Bones / nodes | SiteRat, Rat (near), RatFar (light), Chip |
| Materials | Four: coat, ear (lets the light through) and wet (eyes, nose, teeth) from one picture, and cut-out fluff from a small second one. |
| Collision | None. They keep clear of solids by themselves. |
| Attachments | Chip in the hands or mouth. |
| Loading points | None. |
| Connection points | None. |
| Budget | 5986 triangles near, 1853 far, 80 for the chip, 392476 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.crew.sam` — Sam, health and safety

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/models/crew/sam-e1cefd16.glb` (registry path `assets/models/crew/sam-e1cefd16.glb`; served from the public root, 1.23 MB)
- **Purpose:** The health and safety man with bones and a talking face, worn over the plain working figure in the Living festival.
- **Screens:** `living-festival`
- **Format / max size:** GLB · max 1.43 MB · shipped 1.23 MB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Rebuild with scripts/crew-3d/make.sh. Keep the bone and face shape names.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Sam's picture turned into a raw model with Rodin 2.5, given Terry's hands, a stern look, glasses, hat, goggles, lanyard and pens, then rebuilt, boned and given a face by scripts/crew-3d.
- **Notes:** If it does not load, the plain figure stays.
- **Tags:** `crew`, `sam`, `talking-face`

**3D contract — `model.crew.sam`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.80 m tall. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, between the boots. |
| Origin | Ground, between the boots. |
| Animations | None in the file. Moved by src/render/crew-skin.ts. |
| Bones | 54, Jim's names. |
| Bones / nodes | Body, Head and Kit skins, with a lighter far figure |
| Materials | Three: body, head, and plain-coloured kit (hat, goggles, glasses, lanyard, pens). |
| Collision | Not supplied. The plain figure owns it. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None. |
| Budget | 24174 triangles, 3 draw calls, 1289504 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.crew.dj` — The DJ

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/models/crew/dj-c2571238.glb` (registry path `assets/models/crew/dj-c2571238.glb`; served from the public root, 1.32 MB)
- **Purpose:** The DJ with bones and a talking face, worn over the plain figure behind the decks on the main stage.
- **Screens:** `working-site`
- **Format / max size:** GLB · max 1.43 MB · shipped 1.32 MB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Rebuild with scripts/crew-3d/make.sh. Keep the bone and face shape names.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** The DJ's picture turned into a raw model with Rodin 2.5, skin and eyes cleaned, with headphones, wrist bands and hoops added, then rebuilt, boned and given a face by scripts/crew-3d.
- **Notes:** If it does not load, the plain figure stays.
- **Tags:** `crew`, `dj`, `talking-face`

**3D contract — `model.crew.dj`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.66 m tall. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, between the boots. |
| Origin | Ground, between the boots. |
| Animations | None in the file. Moved by src/render/crew-skin.ts. |
| Bones | 54, Jim's names. |
| Bones / nodes | Body, Head and Kit skins, with a lighter far figure |
| Materials | Three: body, head, and plain-coloured kit (headphones, wrist bands, hoops). |
| Collision | Not supplied. The plain figure owns it. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None. |
| Budget | 24098 triangles near, 3 draw calls near, 1387408 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.crew.rosa` — Rosa from the food van

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/models/crew/rosa-7100549f.glb` (registry path `assets/models/crew/rosa-7100549f.glb`; served from the public root, 1.26 MB)
- **Purpose:** Rosa with bones, a talking face and eyes that move, worn over the plain figure behind the food van's counter on the main stage site.
- **Screens:** `working-site`
- **Format / max size:** GLB · max 1.43 MB · shipped 1.26 MB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Rebuild with scripts/crew-3d/make.sh. Keep the bone and face shape names.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Rosa's picture turned into a raw model with Rodin 2.5, skin cleaned, with a plait, a towel and a phone added, then rebuilt, boned and given a face by scripts/crew-3d.
- **Notes:** If it does not load, the plain figure stays.
- **Tags:** `crew`, `rosa`, `talking-face`

**3D contract — `model.crew.rosa`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.6 m tall. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, between the boots. |
| Origin | Ground, between the boots. |
| Animations | None in the file. Moved by src/render/crew-skin.ts. |
| Bones | 54, Jim's names. |
| Bones / nodes | Body, Head and Kit skins, with a lighter far figure |
| Materials | Three: body, head, and plain-coloured kit (plait, towel, phone). |
| Collision | Not supplied. The plain figure owns it. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None. |
| Budget | 23620 triangles near, 3 draw calls near, 1323124 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.crew.maya` — Maya, stage manager

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/models/crew/maya-8fdac99c.glb` (registry path `assets/models/crew/maya-8fdac99c.glb`; served from the public root, 1.43 MB)
- **Purpose:** Stage manager with bones and a talking face, worn over the plain working figure in the Living festival.
- **Screens:** `living-festival`
- **Format / max size:** GLB · max 1.43 MB · shipped 1.43 MB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Rebuild with scripts/crew-3d/make.sh. Keep the bone and face shape names.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Maya's approved pictures turned into a raw model with Rodin 2.5, given a new head from Terry's, then rebuilt, boned and given a face by scripts/crew-3d.
- **Notes:** If it does not load, the plain figure stays.
- **Tags:** `crew`, `maya`, `talking-face`

**3D contract — `model.crew.maya`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.78 m tall in the hard hat. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, between the boots. |
| Origin | Ground, between the boots. |
| Animations | None in the file. Moved by src/render/crew-skin.ts. |
| Bones | 54, Jim's names. |
| Bones / nodes | Body, Head and Kit skins, with a lighter far figure |
| Materials | Three: body, head, and plain-coloured kit (hat, curls, headset, radio). |
| Collision | Not supplied. The plain figure owns it. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None. |
| Budget | 33692 triangles near, 3 draw calls near, 1495628 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.crew.colin` — Colin, truck driver

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/models/crew/colin-87b1de39.glb` (registry path `assets/models/crew/colin-87b1de39.glb`; served from the public root, 1.24 MB)
- **Purpose:** Truck driver in a flat cap with a big beard, with bones, a talking face and eyes that move, at the wheel of the first vehicle over the new road at the end of Flooring Crew.
- **Screens:** `flooring-crew`
- **Format / max size:** GLB · max 1.34 MB · shipped 1.24 MB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Rebuild with scripts/crew-3d/make.sh. Keep the bone and face shape names.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Colin's approved picture, smoothed, turned into a raw model with Rodin 2.5, then rebuilt, boned and given a face by scripts/crew-3d.
- **Notes:** If it does not load, the plain driver stays and the picture keeps to the truck.
- **Tags:** `crew`, `colin`, `talking-face`

**3D contract — `model.crew.colin`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.74 m tall in the cap. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, between the boots. |
| Origin | Ground, between the boots. |
| Animations | None in the file. Moved by src/render/crew-skin.ts. |
| Bones | 54, Jim's names. |
| Bones / nodes | Body and Head skins, with a lighter far figure |
| Materials | Two: body and head. |
| Collision | Not supplied. The plain figure owns it. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None. |
| Budget | 22378 triangles, 2 draw calls, 1297320 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.crew.sound` — The sound man

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/models/crew/sound-adae4c92.glb` (registry path `assets/models/crew/sound-adae4c92.glb`; served from the public root, 1.13 MB)
- **Purpose:** Festival sound engineer with a black beard, moustache and top bun, headphones with one cup off the ear, faded black T-shirt, dark shorts, and a torch and two rolls of tape on the belt, with bones, a talking face and eyes that move. Ready for a job, not in one yet.
- **Screens:** `site-crew`
- **Format / max size:** GLB · max 1.34 MB · shipped 1.13 MB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Rebuild with scripts/crew-3d/make.sh. Keep the bone and face shape names.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Sculpted by scripts/crew-3d after the sound man's approved drawing, with no new outside work. Only the skeleton, forearms and hands come from a copy of Colin's raw model.
- **Notes:** If it does not load, the plain figure stays.
- **Tags:** `crew`, `sound`, `talking-face`

**3D contract — `model.crew.sound`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.81 m tall with the bun, 1.72 m without. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, between the shoes. |
| Origin | Ground, between the shoes. |
| Animations | None in the file. Moved by src/render/crew-skin.ts. |
| Bones | 54, Jim's names. |
| Bones / nodes | Body, Head and Kit skins, with a lighter far figure |
| Materials | Three: body, head, and plain-coloured kit (belt, buckle, torch, tape, laces). |
| Collision | Not supplied. The plain figure owns it. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None. |
| Budget | 24742 triangles, 3 draw calls, 1185796 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.crew.medic` — The medic

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/models/crew/medic-a4786704.glb` (registry path `assets/models/crew/medic-a4786704.glb`; served from the public root, 1.11 MB)
- **Purpose:** On-site medic in a green uniform with a first-aid pouch and purple gloves on the belt, black hair in a ponytail, with bones, a talking face and eyes that move. Ready for a job, not in one yet.
- **Screens:** `site-crew`
- **Format / max size:** GLB · max 1.34 MB · shipped 1.11 MB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Rebuild with scripts/crew-3d/make.sh. Keep the bone and face shape names.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** A remodel of a copy of Maya's raw model, with no new outside work: clothes, hair and face reshaped after the medic's drawing, and collar, belt, pouch and gloves made, by scripts/crew-3d.
- **Notes:** If it does not load, the plain figure stays.
- **Tags:** `crew`, `medic`, `talking-face`

**3D contract — `model.crew.medic`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.64 m tall. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, between the boots. |
| Origin | Ground, between the boots. |
| Animations | None in the file. Moved by src/render/crew-skin.ts. |
| Bones | 54, Jim's names. |
| Bones / nodes | Body, Head and Kit skins, with a lighter far figure |
| Materials | Three: body, head, and plain-coloured kit (collar, belt, pouch, gloves, patches, loose hair). |
| Collision | Not supplied. The plain figure owns it. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None. |
| Budget | 24766 triangles, 3 draw calls, 1162464 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.crew.jake` — Jake, the young lad

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/models/crew/jake-6c1949ac.glb` (registry path `assets/models/crew/jake-6c1949ac.glb`; served from the public root, 1.25 MB)
- **Purpose:** Young site hand in a white hat, puffer jacket and an orange hi-vis vest hung half on, with bones, a talking face and eyes that move. Works the pit barriers with Terry.
- **Screens:** `site-crew`
- **Format / max size:** GLB · max 1.34 MB · shipped 1.25 MB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Rebuild with scripts/crew-3d/make.sh. Keep the bone and face shape names.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Jake's approved picture turned into a raw model with Rodin 2.5. The head is reshaped to the picture on Terry's raw head, and hat, vest and chain are made, by scripts/crew-3d.
- **Notes:** If it does not load, the plain figure stays.
- **Tags:** `crew`, `jake`, `talking-face`

**3D contract — `model.crew.jake`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.76 m tall, and the hat adds about 8 cm. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, between the boots. |
| Origin | Ground, between the boots. |
| Animations | None in the file. Moved by src/render/crew-skin.ts. |
| Bones | 54, Jim's names. |
| Bones / nodes | Body, Head and Kit skins, with a lighter far figure |
| Materials | Three: body, head, and plain-coloured kit (hat, vest, chain). |
| Collision | Not supplied. The plain figure owns it. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None. |
| Budget | 24460 triangles near, 3 draw calls near, 1307256 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.crew.rigger` — The rigger

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/models/crew/rigger-f3a4c8f9.glb` (registry path `assets/models/crew/rigger-f3a4c8f9.glb`; served from the public root, 1.61 MB)
- **Purpose:** Rigger in a climbing helmet and full harness, with bones and a talking face, who comes down a rope at the end of Truss and Hoists.
- **Screens:** `truss-hoists`
- **Format / max size:** GLB · max 1.72 MB · shipped 1.61 MB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Rebuild with scripts/crew-3d/make.sh. Keep the bone and face shape names.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** The rigger's approved picture turned into a raw model with Rodin 2.5, then rebuilt, boned, given a face and dressed in helmet and harness by scripts/crew-3d.
- **Notes:** If it does not load, nobody comes down and the points follow at once.
- **Tags:** `crew`, `rigger`, `talking-face`

**3D contract — `model.crew.rigger`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.70 m tall in the helmet. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, between the boots. |
| Origin | Ground, between the boots. |
| Animations | None in the file. Moved by src/render/crew-skin.ts. |
| Bones | 54, Jim's names. |
| Bones / nodes | Body, Head and Kit skins, with a lighter far figure |
| Materials | Three: body, head, and plain-coloured kit (helmet, strap, harness, rope, pouch, spanners). |
| Collision | Not supplied. The plain figure owns it. |
| Attachments | Chest ring of the harness, for a rope: extras.ring on the top node. |
| Loading points | None. |
| Connection points | None. |
| Budget | 34944 triangles near, 3 draw calls near, 1689996 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.big-wheeled-bin` — Big four-wheeled bin

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/cleaning-kit/models/big-wheeled-bin.glb` (registry path `assets/cleaning-kit/models/big-wheeled-bin.glb`; served from the public root, 303.6 KB)
- **Purpose:** The big bin that black bags go into and the dustbin lorry tips.
- **Screens:** `rubbish-round`
- **Format / max size:** GLB · max 384.0 KB · shipped 303.6 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions, named moving parts and pivots. Rebuild with scripts/bake-refuse-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-refuse-kit.py. No real make, council, badge or logo.
- **Notes:** Hook lip on the front, hinged lid, two braked and two plain swivel wheels, and three heaps of bags to show how full it is.
- **Tags:** `cleaning-kit`, `rubbish-round`, `bin`

**3D contract — `model.equipment.big-wheeled-bin`**

| Field | Requirement |
|---|---|
| Physical dimensions | 1.41 × 1.32 × 1.26 m (width over lifting pins × height × depth over lip and handle). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, middle of the bin; the hook lip faces +Z, the lid hinge is at the back. |
| Origin | Ground, middle of the bin; the hook lip faces +Z, the lid hinge is at the back. |
| Animations | None baked. The game opens the lid and turns the wheels. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Body, Lid, Castor_FL/FR/BL/BR > CastorWheel_*, Fill_1, Fill_2, Fill_3 (show one, or none) |
| Materials | One small colour strip shared by every part; lamps glow. |
| Collision | Not supplied. The gameplay session owns collision. |
| Attachments | HookPoint rests on the lorry lift. |
| Loading points | DropPoint, over the open top. |
| Connection points | PushPoint, where a crew member pushes from. |
| Budget | 9172 triangles, 13 draw calls, 310852 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.refuse-bags` — Black refuse bags

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/cleaning-kit/models/refuse-bags.glb` (registry path `assets/cleaning-kit/models/refuse-bags.glb`; served from the public root, 173.0 KB)
- **Purpose:** New, open, full and piled black bags, and the bag and rubbish inside a site litter bin.
- **Screens:** `rubbish-round`
- **Format / max size:** GLB · max 192.0 KB · shipped 173.0 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions, named moving parts and pivots. Rebuild with scripts/bake-refuse-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-refuse-kit.py. No real make, council, badge or logo.
- **Notes:** Seven separate pieces drawn as shared instances, one draw each. bag-liner and bin-rubbish fit cleaning-litter-bin; raise bin-rubbish to fill it.
- **Tags:** `cleaning-kit`, `rubbish-round`, `bags`

**3D contract — `model.equipment.refuse-bags`**

| Field | Requirement |
|---|---|
| Physical dimensions | Full bag 0.58 × 0.73 × 0.63 m; flat bag 0.73 × 0.95 m; roll 0.38 m long. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, under the middle of each piece. bag-liner shares the litter bin origin; bin-rubbish sits at its own rim height. |
| Origin | Ground, under the middle of each piece. bag-liner shares the litter bin origin; bin-rubbish sits at its own rim height. |
| Animations | None. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | bag-roll, bag-flat, bag-liner, bin-rubbish, bag-open, bag-full, bag-pile |
| Materials | One small colour strip shared by every part; lamps glow. |
| Collision | Not supplied. The gameplay session owns collision. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None. |
| Budget | 5018 triangles, 7 draw calls, 177144 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.equipment.rig-pickle-control` — Pickle motor control

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/rig-pickle-control.glb` (registry path `assets/blueprint-kit/models/rig-pickle-control.glb`; served from the public root, 139.4 KB)
- **Purpose:** A small hand control on its own lead: green for up, red for down. The rigger runs a chain motor from where they stand. In the rigger’s right hand at the hoist control in Truss and Hoists, and on the kit shelf.
- **Screens:** `blueprint-studio`, `kit-showroom`, `truss-hoists`
- **Format / max size:** GLB · max 192.0 KB · shipped 139.4 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real size, the pivot and the part names. Rebuild with scripts/bake-rigging-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-rigging-kit.py. Own plain design; no maker is copied.
- **Notes:** Plain colours, no pictures, no maker’s name. Game art only, not lifting advice.
- **Tags:** `rigging-kit`, `rig-pickle-control`

**3D contract — `model.equipment.rig-pickle-control`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.359 × 0.047 × 0.254 m with its lead coiled; the control itself is about 0.17 m long. |
| Coordinate system | glTF 2.0 right-handed, +Y up. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, under the middle. |
| Origin | Ground, under the middle. |
| Animations | No clips. The two buttons slide in and out along the local Z of pickle. |
| Bones | None. |
| Bones / nodes | pickle, button-up, button-down, lead |
| Materials | Plain colours, no textures. |
| Collision | Not supplied. |
| Attachments | Plugged into the hoist control: src/hoists/pickle.ts. |
| Loading points | None. |
| Connection points | Plugged into the hoist control: src/hoists/pickle.ts. |
| Budget | 6200 triangles, 4 parts, 142764 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `equipment.thumb.rig-pickle-control` — Pickle motor control

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/rig-pickle-control.png` (registry path `assets/blueprint-kit/images/rig-pickle-control.png`; served from the public root, 48.9 KB)
- **Purpose:** Stock picture on the kit shelf.
- **Screens:** `blueprint-studio`, `kit-showroom`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 48.9 KB)
- **Replacement instructions:** Render again from the model with scripts/bake-rigging-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-rigging-kit.py. Own plain design; no maker is copied.
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.
- **Tags:** `rigging-kit`, `rig-pickle-control`

### `model.equipment.rig-rope-pulley` — Rope and pulley

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/rig-rope-pulley.glb` (registry path `assets/blueprint-kit/models/rig-rope-pulley.glb`; served from the public root, 117.1 KB)
- **Purpose:** A coil of rope and a single pulley with a hook, for hauling a strap or a light up to whoever is working above. Kit shelf. No job uses it yet.
- **Screens:** `blueprint-studio`, `kit-showroom`
- **Format / max size:** GLB · max 192.0 KB · shipped 117.1 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real size, the pivot and the part names. Rebuild with scripts/bake-rigging-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-rigging-kit.py. Own plain design; no maker is copied.
- **Notes:** Plain colours, no pictures, no maker’s name. Game art only, not lifting advice.
- **Tags:** `rigging-kit`, `rig-rope-pulley`

**3D contract — `model.equipment.rig-rope-pulley`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.372 × 0.052 × 0.651 m. |
| Coordinate system | glTF 2.0 right-handed, +Y up. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, under the middle. |
| Origin | Ground, under the middle. |
| Animations | No clips. The wheel turns about its own axle. |
| Bones | None. |
| Bones / nodes | pulley, wheel, rope |
| Materials | Plain colours, no textures. |
| Collision | Not supplied. |
| Attachments | None yet. |
| Loading points | None. |
| Connection points | None yet. |
| Budget | 5152 triangles, 3 parts, 119956 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `equipment.thumb.rig-rope-pulley` — Rope and pulley

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/rig-rope-pulley.png` (registry path `assets/blueprint-kit/images/rig-rope-pulley.png`; served from the public root, 49.8 KB)
- **Purpose:** Stock picture on the kit shelf.
- **Screens:** `blueprint-studio`, `kit-showroom`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 49.8 KB)
- **Replacement instructions:** Render again from the model with scripts/bake-rigging-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-rigging-kit.py. Own plain design; no maker is copied.
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.
- **Tags:** `rigging-kit`, `rig-rope-pulley`

### `model.equipment.rig-kit-bag` — Rope and kit bag

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/rig-kit-bag.glb` (registry path `assets/blueprint-kit/models/rig-kit-bag.glb`; served from the public root, 173.9 KB)
- **Purpose:** An open canvas bag with a stiff base and carry straps. Rope, straps and shackles go up in the basket in it. Kit shelf. No job uses it yet.
- **Screens:** `blueprint-studio`, `kit-showroom`
- **Format / max size:** GLB · max 192.0 KB · shipped 173.9 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real size, the pivot and the part names. Rebuild with scripts/bake-rigging-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-rigging-kit.py. Own plain design; no maker is copied.
- **Notes:** Plain colours, no pictures, no maker’s name. Game art only, not lifting advice.
- **Tags:** `rigging-kit`, `rig-kit-bag`

**3D contract — `model.equipment.rig-kit-bag`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.374 × 0.503 × 0.426 m. |
| Coordinate system | glTF 2.0 right-handed, +Y up. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, under the middle. |
| Origin | Ground, under the middle. |
| Animations | No clips. None: the rope can be hidden for an empty bag. |
| Bones | None. |
| Bones / nodes | bag, rope |
| Materials | Plain colours, no textures. |
| Collision | Not supplied. |
| Attachments | None yet. |
| Loading points | None. |
| Connection points | None yet. |
| Budget | 6944 triangles, 2 parts, 178072 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `equipment.thumb.rig-kit-bag` — Rope and kit bag

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/rig-kit-bag.png` (registry path `assets/blueprint-kit/images/rig-kit-bag.png`; served from the public root, 69.0 KB)
- **Purpose:** Stock picture on the kit shelf.
- **Screens:** `blueprint-studio`, `kit-showroom`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 69.0 KB)
- **Replacement instructions:** Render again from the model with scripts/bake-rigging-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-rigging-kit.py. Own plain design; no maker is copied.
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.
- **Tags:** `rigging-kit`, `rig-kit-bag`

### `model.equipment.rig-tag-line` — Tag line

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/rig-tag-line.glb` (registry path `assets/blueprint-kit/models/rig-tag-line.glb`; served from the public root, 120.4 KB)
- **Purpose:** A light rope with a snap hook. Clipped to a load, it lets somebody on the floor keep it from swinging. Kit shelf. No job uses it yet.
- **Screens:** `blueprint-studio`, `kit-showroom`
- **Format / max size:** GLB · max 192.0 KB · shipped 120.4 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real size, the pivot and the part names. Rebuild with scripts/bake-rigging-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-rigging-kit.py. Own plain design; no maker is copied.
- **Notes:** Plain colours, no pictures, no maker’s name. Game art only, not lifting advice.
- **Tags:** `rigging-kit`, `rig-tag-line`

**3D contract — `model.equipment.rig-tag-line`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.451 × 0.073 × 0.217 m coiled. |
| Coordinate system | glTF 2.0 right-handed, +Y up. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, under the middle. |
| Origin | Ground, under the middle. |
| Animations | No clips. The gate of the hook swings about its pin. |
| Bones | None. |
| Bones / nodes | line, hook, gate |
| Materials | Plain colours, no textures. |
| Collision | Not supplied. |
| Attachments | None yet. |
| Loading points | None. |
| Connection points | None yet. |
| Budget | 5436 triangles, 3 parts, 123284 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `equipment.thumb.rig-tag-line` — Tag line

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/rig-tag-line.png` (registry path `assets/blueprint-kit/images/rig-tag-line.png`; served from the public root, 57.1 KB)
- **Purpose:** Stock picture on the kit shelf.
- **Screens:** `blueprint-studio`, `kit-showroom`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 57.1 KB)
- **Replacement instructions:** Render again from the model with scripts/bake-rigging-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-rigging-kit.py. Own plain design; no maker is copied.
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.
- **Tags:** `rigging-kit`, `rig-tag-line`

### `model.equipment.rig-beam-padding` — Beam-edge padding

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/rig-beam-padding.glb` (registry path `assets/blueprint-kit/models/rig-beam-padding.glb`; served from the public root, 107.2 KB)
- **Purpose:** A thick quilted sleeve tied round a steel beam, so its edges cannot rub the strap. Round the roof steel under every strap in Truss and Hoists, and on the kit shelf.
- **Screens:** `blueprint-studio`, `kit-showroom`, `truss-hoists`
- **Format / max size:** GLB · max 192.0 KB · shipped 107.2 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real size, the pivot and the part names. Rebuild with scripts/bake-rigging-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-rigging-kit.py. Own plain design; no maker is copied.
- **Notes:** Plain colours, no pictures, no maker’s name. Game art only, not lifting advice.
- **Tags:** `rigging-kit`, `rig-beam-padding`

**3D contract — `model.equipment.rig-beam-padding`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.217 × 0.219 × 0.220 m, round a beam 0.2 m deep. |
| Coordinate system | glTF 2.0 right-handed, +Y up. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Middle of the beam. |
| Origin | Middle of the beam. |
| Animations | No clips. None. |
| Bones | None. |
| Bones / nodes | pad, ties |
| Materials | Plain colours, no textures. |
| Collision | Not supplied. |
| Attachments | padGeometry in src/hoists/truss-rig-art.ts puts it round the beam. |
| Loading points | None. |
| Connection points | padGeometry in src/hoists/truss-rig-art.ts puts it round the beam. |
| Budget | 4588 triangles, 2 parts, 109760 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `equipment.thumb.rig-beam-padding` — Beam-edge padding

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/rig-beam-padding.png` (registry path `assets/blueprint-kit/images/rig-beam-padding.png`; served from the public root, 87.1 KB)
- **Purpose:** Stock picture on the kit shelf.
- **Screens:** `blueprint-studio`, `kit-showroom`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 87.1 KB)
- **Replacement instructions:** Render again from the model with scripts/bake-rigging-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-rigging-kit.py. Own plain design; no maker is copied.
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.
- **Tags:** `rigging-kit`, `rig-beam-padding`

### `model.equipment.cable-flight-case` — Cable flight case

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/models/cable-flight-case.glb` (registry path `assets/blueprint-kit/models/cable-flight-case.glb`; served from the public root, 416.5 KB)
- **Purpose:** A wheeled black flight case for long cable: silver edging, ball corners, sprung handles and twist latches let into the panels, a hinged lid and a pile of black cable inside. The trunk in Cable Crew, and on the kit shelf.
- **Screens:** `blueprint-studio`, `kit-showroom`, `cable-crew`
- **Format / max size:** GLB · max 512.0 KB · shipped 416.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve real size, the hinge and the part names. Rebuild with scripts/bake-cable-case.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-cable-case.py. Own plain design; no maker is copied.
- **Notes:** Plain colours, no pictures, no maker’s name. Supplied with the lid open. What the slot in each end is for is not known: nothing uses it.
- **Tags:** `cable-case`, `cable-flight-case`

**3D contract — `model.equipment.cable-flight-case`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.669 × 0.794 × 1.249 m with the lid shut; the sizes are TRUNK in src/cable/cable-plan.ts. |
| Coordinate system | glTF 2.0 right-handed, +Y up. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, under the middle. |
| Origin | Ground, under the middle. |
| Animations | No clips. lid turns about Z at its hinge, 0 shut to 1.68 open; castor-1..4 swivel about Y; wheel-1..4 roll about X. |
| Bones | None. |
| Bones / nodes | box, lid, castor-1..4, wheel-1..4, cable |
| Materials | Plain colours, no textures. |
| Collision | TRUNK_BODY in src/cable/cable-plan.ts. |
| Attachments | None. |
| Loading points | Two sprung handles on each side and each end. |
| Connection points | None. A job that lays its own cable leaves out the cable part. |
| Budget | 17544 triangles, 11 parts, 426516 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `equipment.thumb.cable-flight-case` — Cable flight case

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/assets/blueprint-kit/images/cable-flight-case.png` (registry path `assets/blueprint-kit/images/cable-flight-case.png`; served from the public root, 80.8 KB)
- **Purpose:** Stock picture on the kit shelf.
- **Screens:** `blueprint-studio`, `kit-showroom`
- **Dimensions / aspect:** 320 × 320 px · 1:1
- **Recommended resolution:** 320 × 320 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 80.8 KB)
- **Replacement instructions:** Render again from the model with scripts/bake-cable-case.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-cable-case.py. Own plain design; no maker is copied.
- **Creative direction:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.
- **Tags:** `cable-case`, `cable-flight-case`

## 9. Vehicles, liveries & 3D models (`vehicle`)

| Asset ID | Display name | Status | Priority | Version | Format | Location / target |
|---|---|---|---|---|---|---|
| `model.vehicle.transit` | Transit Panel Van 3D model (GLB) | `production` | P1 | 1.1.0 | GLB | `public/assets/models/vehicles/transit.glb` |
| `model.vehicle.luton` | 3.5 Tonne Luton Van 3D model (GLB) | `production` | P1 | 1.1.0 | GLB | `public/assets/models/vehicles/luton.glb` |
| `model.vehicle.rigid7_5` | 7.5 Tonne Rigid Truck 3D model (GLB) | `production` | P2 | 1.1.0 | GLB | `public/assets/models/vehicles/rigid7_5.glb` |
| `model.vehicle.rigid18` | 18 Tonne Rigid Truck 3D model (GLB) | `production` | P2 | 1.1.0 | GLB | `public/assets/models/vehicles/rigid18.glb` |
| `model.vehicle.artic44` | 44 Tonne Articulated Lorry 3D model (GLB) | `production` | P1 | 1.1.0 | GLB | `public/assets/models/vehicles/artic44.glb` |
| `vehicle.livery.atlas` | Truck livery & decal atlas | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/vehicles/livery-atlas.webp` |
| `vehicle.material.atlas` | Vehicle PBR material texture set | `planned` | P3 | 0.0.0 | WEBP | target `public/assets/vehicles/vehicle-material-atlas.webp` |
| `model.forklift.counterbalance` | Standard Counterbalance 3D model (GLB) | `production` | P2 | 1.1.0 | GLB | `public/assets/models/forklifts/counterbalance.glb` |
| `model.forklift.compact-electric` | Compact Electric Warehouse 3D model (GLB) | `production` | P2 | 1.1.0 | GLB | `public/assets/models/forklifts/compact-electric.glb` |
| `model.forklift.heavy-duty` | Heavy-Duty Counterbalance 3D model (GLB) | `production` | P2 | 1.1.0 | GLB | `public/assets/models/forklifts/heavy-duty.glb` |
| `model.forklift.rough-terrain` | Rough-Terrain Forklift 3D model (GLB) | `production` | P2 | 1.1.0 | GLB | `public/assets/models/forklifts/rough-terrain.glb` |
| `model.forklift.telehandler` | Telehandler 3D model (GLB) | `production` | P2 | 1.1.0 | GLB | `public/assets/models/forklifts/telehandler.glb` |
| `model.flatbed.dropside35` | 3.5T Dropside 3D model (GLB) | `production` | P3 | 1.1.0 | GLB | `public/assets/models/flatbeds/dropside35.glb` |
| `model.flatbed.flatbed75` | 7.5T Flatbed 3D model (GLB) | `production` | P3 | 1.1.0 | GLB | `public/assets/models/flatbeds/flatbed75.glb` |
| `model.flatbed.rigid18` | 18T Rigid Flatbed 3D model (GLB) | `production` | P3 | 1.1.0 | GLB | `public/assets/models/flatbeds/rigid18.glb` |
| `model.flatbed.rigid26` | 26T Rigid Flatbed 3D model (GLB) | `production` | P3 | 1.1.0 | GLB | `public/assets/models/flatbeds/rigid26.glb` |
| `model.flatbed.artic44` | 44T Articulated Flatbed 3D model (GLB) | `production` | P3 | 1.1.0 | GLB | `public/assets/models/flatbeds/artic44.glb` |
| `model.flatbed.stepframe` | Step-Frame Trailer 3D model (GLB) | `production` | P3 | 1.1.0 | GLB | `public/assets/models/flatbeds/stepframe.glb` |
| `model.forklift.diesel-35` | 3.5T Diesel Counterbalance 3D model (GLB) | `production` | P1 | 1.1.0 | GLB | `public/assets/models/forklifts/diesel-35.glb` |
| `model.forklift.heavy-5t` | 5T Heavy Counterbalance 3D model (GLB) | `production` | P1 | 1.1.0 | GLB | `public/assets/models/forklifts/heavy-5t.glb` |
| `model.telehandler.compact` | Compact Telehandler 3D model (GLB) | `production` | P1 | 1.1.0 | GLB | `public/assets/models/telehandlers/compact.glb` |
| `model.telehandler.14m` | 14 m Telehandler 3D model (GLB) | `production` | P1 | 1.1.0 | GLB | `public/assets/models/telehandlers/tele-14m.glb` |
| `model.vehicle.curtainsider44` | 44T Curtainsider 3D model (GLB) | `production` | P1 | 1.1.0 | GLB | `public/assets/models/vehicles/curtainsider44.glb` |
| `model.vehicle.crane26` | 26T Flatbed + Loader Crane 3D model (GLB) | `production` | P1 | 1.1.0 | GLB | `public/assets/models/vehicles/crane26.glb` |
| `model.vehicle.box26` | 26T Box Van 3D model (GLB) | `production` | P1 | 1.1.0 | GLB | `public/assets/models/vehicles/box26.glb` |
| `model.vehicle.plant-lowloader-kit` | Plant transporter kit for SF44 | `production` | P1 | 1.0.0 | GLB | `public/assets/site-service-kit/models/plant-lowloader-kit.glb` |
| `model.vehicle.f25-gas-kit` | F25 forklift, gas powered | `production` | P1 | 1.0.0 | GLB | `public/assets/site-service-kit/models/f25-gas-kit.glb` |
| `model.vehicle.truck-forklift` | Truck-mounted forklift | `production` | P1 | 1.0.0 | GLB | `public/assets/site-service-kit/models/truck-forklift.glb` |
| `model.vehicle.festival-vip-saloon` | VIP saloon | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/festival-vip-saloon.glb` |
| `model.vehicle.festival-vip-limo` | Stretch limousine | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/festival-vip-limo.glb` |
| `model.vehicle.festival-vip-minibus` | Blacked-out minibus | `production` | P1 | 1.0.0 | GLB | `public/assets/festival-kit/models/festival-vip-minibus.glb` |
| `model.vehicle.dustbin-lorry` | Dustbin lorry | `production` | P1 | 1.0.0 | GLB | `public/assets/cleaning-kit/models/dustbin-lorry.glb` |

### `model.vehicle.transit` — Transit Panel Van 3D model (GLB)

- **Status:** `production` · **Priority:** P1 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/vehicles/transit.glb` (registry path `assets/models/vehicles/transit.glb`; served from the public root, 432.2 KB)
- **Purpose:** High-fidelity drop-in GLB for the Transit Panel Van (“Little Legend”). Replaces the procedural VehicleRig in the showroom and, once signed off, in gameplay; the procedural rig stays as fallback.
- **Screens:** `gameplay`, `showroom`, `job-brief`, `home`, `results`
- **Format / max size:** GLB · max 6.00 MB · shipped 432.2 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/vehicles/transit.glb; set path "assets/models/vehicles/transit.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied PV35.glb (5,636 tris, 442,588 bytes); career gameplay fit + procedural fallback.
- **Creative direction:** Bright stylised 3D truck matching the in-game Transit: panel van cab, cab colour #eff7ff, stripe #ffd42e, cargo bay 4 × 4 × 5 units (W × H × D), no tail lift, door decal “LOAD OUT · CREW 01”, 6 unlockable liveries. Keep the cargo bay open so cargo and straps stay visible; separate door leaves, wheels and tail lift as named nodes. Toy-like proportions, clean bevels, sunny studio feel; no baked ground or road.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json PV35; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `3d`, `model`, `vehicle`, `glb`, `truck`, `transit`, `fleet-v1.1`, `enclosed`

**3D contract — `model.vehicle.transit`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 PV35: 5,636 triangles, 442,588 bytes. Metre-scale source envelope; deck zone 1.838 × 3.52 (W × L). |
| Coordinate system | glTF 2.0 right-handed, +Y up; source cab/front is +Z. Career gameplay rotates the supplied enclosed truck 180° about Y so the cab is at −Z and rear doors open at +Z, matching the existing vehicle bay. |
| Scale | Career gameplay fits the enclosed GLB to the unchanged playable bay: art is scaled from its deck zone and interior height; the bay grid is never distorted. Source metre scale is used directly in the showroom. |
| Pivot | Root PV35 at source ground y=0; Deck0 from fleet.json; Roof, Wall*, Door* and TailLift nodes remain separate for cutaway and transport poses. |
| Origin | Career bay origin is the front-left cargo floor corner (0, 0, 0) of the unchanged internal grid; rear doors are at +Z (z = D). Source deck corners are mapped to that bay. |
| Animations | Supplied clips: Steer, Operate (0/1.6/3.2 s illustrative rest→demo→rest). Live gameplay drives wheel spin, doors, roof cutaway and tail lift from existing VehicleRig state; demo clips do not run over gameplay. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | PV35 (root), PV35, Beacon1, Beacon2, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_Drive0L, Wheel_Drive0L, Steer_Drive0R, Wheel_Drive0R, Deck0, Roof, Wall-1_0, Slider1_0, Wall1_1, Door-1, Door1 |
| Materials | ≤ 8 PBR materials; paint recoloured for showroom colours, vertex colours preserved; vertex-coloured trim/glass/rubber/metal are not replaced. |
| Collision | No GLB mesh collider. Existing grid-based cargo legality, floor pick, bounds and VehicleRig geometry remain authoritative. Roof is hidden for the cutaway, not removed from the asset. |
| Attachments | No gameplay attachments. Cutaway hides Roof while loading so cargo remains visible; closed doors never obscure gameplay; tail lift is stowed for transport and shown for loading. PV35 sliding side door/Wall nodes remain separate. |
| Loading points | Existing internal cargo grid is unchanged: 4 × 4 × 5 (W × H × D). Pickup floor, collision grid and payload rules are untouched. |
| Connection points | Steer_* → Wheel_* pairs; Doors, Roof, Wall*, TailLift/LiftHinge and PV35 Slider; wheel spin is local X. VehicleRig door/camera-side/lift/wheel API remains authoritative. |
| Budget | 5,636 triangles, 442,588 bytes, ≤ 8 materials, no atlas textures. |
| Runtime / consumer | Lazy Fleet v1.1 GLB through src/render/fleet-glb.ts, attached as a visual overlay in src/render/vehicle-model.ts; the procedural VehicleRig stays as the fallback (and for showroom entries without a substitute). |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint slot only is tinted; glass/trim/rubber/metallic/lights remain supplied. |
| Cargo grid | Internal grid is unchanged: 4 × 4 × 5 (W × H × D). Do not distort the playable bay to match art; cargo and collision rules remain grid-based. |

### `model.vehicle.luton` — 3.5 Tonne Luton Van 3D model (GLB)

- **Status:** `production` · **Priority:** P1 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/vehicles/luton.glb` (registry path `assets/models/vehicles/luton.glb`; served from the public root, 427.2 KB)
- **Purpose:** High-fidelity drop-in GLB for the 3.5 Tonne Luton Van (“The Workhorse”). Replaces the procedural VehicleRig in the showroom and, once signed off, in gameplay; the procedural rig stays as fallback.
- **Screens:** `gameplay`, `showroom`, `job-brief`, `home`, `results`
- **Format / max size:** GLB · max 6.00 MB · shipped 427.2 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/vehicles/luton.glb; set path "assets/models/vehicles/luton.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied LU35.glb (5,452 tris, 437,404 bytes); career gameplay fit + procedural fallback.
- **Creative direction:** Bright stylised 3D truck matching the in-game Luton: Luton cab with over-cab pod, cab colour #f8fbff, stripe #ff8a1e, cargo bay 4 × 4 × 7 units (W × H × D), tail lift fitted, door decal “LOAD OUT · CREW 02”, 6 unlockable liveries. Keep the cargo bay open so cargo and straps stay visible; separate door leaves, wheels and tail lift as named nodes. Toy-like proportions, clean bevels, sunny studio feel; no baked ground or road.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json LU35; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `3d`, `model`, `vehicle`, `glb`, `truck`, `luton`, `fleet-v1.1`, `enclosed`

**3D contract — `model.vehicle.luton`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 LU35: 5,452 triangles, 437,404 bytes. Metre-scale source envelope; deck zone 1.9780000000000002 × 3.52 (W × L). |
| Coordinate system | glTF 2.0 right-handed, +Y up; source cab/front is +Z. Career gameplay rotates the supplied enclosed truck 180° about Y so the cab is at −Z and rear doors open at +Z, matching the existing vehicle bay. |
| Scale | Career gameplay fits the enclosed GLB to the unchanged playable bay: art is scaled from its deck zone and interior height; the bay grid is never distorted. Source metre scale is used directly in the showroom. |
| Pivot | Root LU35 at source ground y=0; Deck0 from fleet.json; Roof, Wall*, Door* and TailLift nodes remain separate for cutaway and transport poses. |
| Origin | Career bay origin is the front-left cargo floor corner (0, 0, 0) of the unchanged internal grid; rear doors are at +Z (z = D). Source deck corners are mapped to that bay. |
| Animations | Supplied clips: Steer, Operate, Stow, Lower (0/1.6/3.2 s illustrative rest→demo→rest). Live gameplay drives wheel spin, doors, roof cutaway and tail lift from existing VehicleRig state; demo clips do not run over gameplay. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | LU35 (root), LU35, Beacon1, Beacon2, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_Drive0L, Wheel_Drive0L, Steer_Drive0R, Wheel_Drive0R, Deck0, Roof, Shelf, Wall-1_0, Wall1_0, Door-1, Door1, LiftHinge, TailLift, LiftSurface |
| Materials | ≤ 8 PBR materials; paint recoloured for showroom colours, vertex colours preserved; vertex-coloured trim/glass/rubber/metal are not replaced. |
| Collision | No GLB mesh collider. Existing grid-based cargo legality, floor pick, bounds and VehicleRig geometry remain authoritative. Roof is hidden for the cutaway, not removed from the asset. |
| Attachments | No gameplay attachments. Cutaway hides Roof while loading so cargo remains visible; closed doors never obscure gameplay; tail lift is stowed for transport and shown for loading. PV35 sliding side door/Wall nodes remain separate. |
| Loading points | Existing internal cargo grid is unchanged: 4 × 4 × 7 (W × H × D). Pickup floor, collision grid and payload rules are untouched. |
| Connection points | Steer_* → Wheel_* pairs; Doors, Roof, Wall*, TailLift/LiftHinge and PV35 Slider; wheel spin is local X. VehicleRig door/camera-side/lift/wheel API remains authoritative. |
| Budget | 5,452 triangles, 437,404 bytes, ≤ 8 materials, no atlas textures. |
| Runtime / consumer | Lazy Fleet v1.1 GLB through src/render/fleet-glb.ts, attached as a visual overlay in src/render/vehicle-model.ts; the procedural VehicleRig stays as the fallback (and for showroom entries without a substitute). |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint slot only is tinted; glass/trim/rubber/metallic/lights remain supplied. |
| Cargo grid | Internal grid is unchanged: 4 × 4 × 7 (W × H × D). Do not distort the playable bay to match art; cargo and collision rules remain grid-based. |

### `model.vehicle.rigid7_5` — 7.5 Tonne Rigid Truck 3D model (GLB)

- **Status:** `production` · **Priority:** P2 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/vehicles/rigid7_5.glb` (registry path `assets/models/vehicles/rigid7_5.glb`; served from the public root, 535.6 KB)
- **Purpose:** High-fidelity drop-in GLB for the 7.5 Tonne Rigid Truck (“The Big Friendly Rigid”). Replaces the procedural VehicleRig in the showroom and, once signed off, in gameplay; the procedural rig stays as fallback.
- **Screens:** `gameplay`, `showroom`, `job-brief`, `home`, `results`
- **Format / max size:** GLB · max 6.00 MB · shipped 535.6 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/vehicles/rigid7_5.glb; set path "assets/models/vehicles/rigid7_5.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied BX75.glb (6,564 tris, 548,464 bytes); career gameplay fit + procedural fallback.
- **Creative direction:** Bright stylised 3D truck matching the in-game 7.5 Tonne: rigid cab, cab colour #ffc42e, stripe #1462f0, cargo bay 4 × 5 × 9 units (W × H × D), tail lift fitted, door decal “LOAD OUT · CREW 07”, 6 unlockable liveries. Keep the cargo bay open so cargo and straps stay visible; separate door leaves, wheels and tail lift as named nodes. Toy-like proportions, clean bevels, sunny studio feel; no baked ground or road.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json BX75; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `3d`, `model`, `vehicle`, `glb`, `truck`, `rigid7_5`, `fleet-v1.1`, `enclosed`

**3D contract — `model.vehicle.rigid7_5`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 BX75: 6,564 triangles, 548,464 bytes. Metre-scale source envelope; deck zone 2.298 × 4.34 (W × L). |
| Coordinate system | glTF 2.0 right-handed, +Y up; source cab/front is +Z. Career gameplay rotates the supplied enclosed truck 180° about Y so the cab is at −Z and rear doors open at +Z, matching the existing vehicle bay. |
| Scale | Career gameplay fits the enclosed GLB to the unchanged playable bay: art is scaled from its deck zone and interior height; the bay grid is never distorted. Source metre scale is used directly in the showroom. |
| Pivot | Root BX75 at source ground y=0; Deck0 from fleet.json; Roof, Wall*, Door* and TailLift nodes remain separate for cutaway and transport poses. |
| Origin | Career bay origin is the front-left cargo floor corner (0, 0, 0) of the unchanged internal grid; rear doors are at +Z (z = D). Source deck corners are mapped to that bay. |
| Animations | Supplied clips: Steer, Operate, Stow, Lower (0/1.6/3.2 s illustrative rest→demo→rest). Live gameplay drives wheel spin, doors, roof cutaway and tail lift from existing VehicleRig state; demo clips do not run over gameplay. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | BX75 (root), BX75, Beacon1, Beacon2, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_Drive0L, Wheel_Drive0L, Steer_Drive0R, Wheel_Drive0R, Deck0, Roof, Wall-1_0, Wall1_0, Slat00, Slat01, Slat02, Slat03, Slat04, Slat05, Slat06, Slat07, Slat08, Slat09, Slat10, Slat11, Slat12, Slat13, Slat14, Slat15, LiftHinge, TailLift, LiftSurface |
| Materials | ≤ 8 PBR materials; paint recoloured for showroom colours, vertex colours preserved; vertex-coloured trim/glass/rubber/metal are not replaced. |
| Collision | No GLB mesh collider. Existing grid-based cargo legality, floor pick, bounds and VehicleRig geometry remain authoritative. Roof is hidden for the cutaway, not removed from the asset. |
| Attachments | No gameplay attachments. Cutaway hides Roof while loading so cargo remains visible; closed doors never obscure gameplay; tail lift is stowed for transport and shown for loading. PV35 sliding side door/Wall nodes remain separate. |
| Loading points | Existing internal cargo grid is unchanged: 4 × 5 × 9 (W × H × D). Pickup floor, collision grid and payload rules are untouched. |
| Connection points | Steer_* → Wheel_* pairs; Doors, Roof, Wall*, TailLift/LiftHinge and PV35 Slider; wheel spin is local X. VehicleRig door/camera-side/lift/wheel API remains authoritative. |
| Budget | 6,564 triangles, 548,464 bytes, ≤ 8 materials, no atlas textures. |
| Runtime / consumer | Lazy Fleet v1.1 GLB through src/render/fleet-glb.ts, attached as a visual overlay in src/render/vehicle-model.ts; the procedural VehicleRig stays as the fallback (and for showroom entries without a substitute). |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint slot only is tinted; glass/trim/rubber/metallic/lights remain supplied. |
| Cargo grid | Internal grid is unchanged: 4 × 5 × 9 (W × H × D). Do not distort the playable bay to match art; cargo and collision rules remain grid-based. |

### `model.vehicle.rigid18` — 18 Tonne Rigid Truck 3D model (GLB)

- **Status:** `production` · **Priority:** P2 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/vehicles/rigid18.glb` (registry path `assets/models/vehicles/rigid18.glb`; served from the public root, 493.0 KB)
- **Purpose:** High-fidelity drop-in GLB for the 18 Tonne Rigid Truck (“The Heavy Mover”). Replaces the procedural VehicleRig in the showroom and, once signed off, in gameplay; the procedural rig stays as fallback.
- **Screens:** `gameplay`, `showroom`, `job-brief`, `home`, `results`
- **Format / max size:** GLB · max 6.00 MB · shipped 493.0 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/vehicles/rigid18.glb; set path "assets/models/vehicles/rigid18.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied BX18.glb (6,316 tris, 504,820 bytes); career gameplay fit + procedural fallback.
- **Creative direction:** Bright stylised 3D truck matching the in-game 18 Tonne: rigid cab, cab colour #f45b9d, stripe #ffe14a, cargo bay 5 × 5 × 11 units (W × H × D), tail lift fitted, door decal “LOAD OUT · CREW 18”, 6 unlockable liveries. Keep the cargo bay open so cargo and straps stay visible; separate door leaves, wheels and tail lift as named nodes. Toy-like proportions, clean bevels, sunny studio feel; no baked ground or road.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json BX18; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `3d`, `model`, `vehicle`, `glb`, `truck`, `rigid18`, `fleet-v1.1`, `enclosed`

**3D contract — `model.vehicle.rigid18`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 BX18: 6,316 triangles, 504,820 bytes. Metre-scale source envelope; deck zone 2.298 × 6.33 (W × L). |
| Coordinate system | glTF 2.0 right-handed, +Y up; source cab/front is +Z. Career gameplay rotates the supplied enclosed truck 180° about Y so the cab is at −Z and rear doors open at +Z, matching the existing vehicle bay. |
| Scale | Career gameplay fits the enclosed GLB to the unchanged playable bay: art is scaled from its deck zone and interior height; the bay grid is never distorted. Source metre scale is used directly in the showroom. |
| Pivot | Root BX18 at source ground y=0; Deck0 from fleet.json; Roof, Wall*, Door* and TailLift nodes remain separate for cutaway and transport poses. |
| Origin | Career bay origin is the front-left cargo floor corner (0, 0, 0) of the unchanged internal grid; rear doors are at +Z (z = D). Source deck corners are mapped to that bay. |
| Animations | Supplied clips: Steer, Operate, Stow, Lower (0/1.6/3.2 s illustrative rest→demo→rest). Live gameplay drives wheel spin, doors, roof cutaway and tail lift from existing VehicleRig state; demo clips do not run over gameplay. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | BX18 (root), BX18, Beacon1, Beacon2, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_Drive0L, Wheel_Drive0L, Steer_Drive0R, Wheel_Drive0R, Deck0, Roof, Wall-1_0, Wall1_0, Door-1, Door1, LiftHinge, TailLift, LiftSurface |
| Materials | ≤ 8 PBR materials; paint recoloured for showroom colours, vertex colours preserved; vertex-coloured trim/glass/rubber/metal are not replaced. |
| Collision | No GLB mesh collider. Existing grid-based cargo legality, floor pick, bounds and VehicleRig geometry remain authoritative. Roof is hidden for the cutaway, not removed from the asset. |
| Attachments | No gameplay attachments. Cutaway hides Roof while loading so cargo remains visible; closed doors never obscure gameplay; tail lift is stowed for transport and shown for loading. PV35 sliding side door/Wall nodes remain separate. |
| Loading points | Existing internal cargo grid is unchanged: 5 × 5 × 11 (W × H × D). Pickup floor, collision grid and payload rules are untouched. |
| Connection points | Steer_* → Wheel_* pairs; Doors, Roof, Wall*, TailLift/LiftHinge and PV35 Slider; wheel spin is local X. VehicleRig door/camera-side/lift/wheel API remains authoritative. |
| Budget | 6,316 triangles, 504,820 bytes, ≤ 8 materials, no atlas textures. |
| Runtime / consumer | Lazy Fleet v1.1 GLB through src/render/fleet-glb.ts, attached as a visual overlay in src/render/vehicle-model.ts; the procedural VehicleRig stays as the fallback (and for showroom entries without a substitute). |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint slot only is tinted; glass/trim/rubber/metallic/lights remain supplied. |
| Cargo grid | Internal grid is unchanged: 5 × 5 × 11 (W × H × D). Do not distort the playable bay to match art; cargo and collision rules remain grid-based. |

### `model.vehicle.artic44` — 44 Tonne Articulated Lorry 3D model (GLB)

- **Status:** `production` · **Priority:** P1 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/vehicles/artic44.glb` (registry path `assets/models/vehicles/artic44.glb`; served from the public root, 853.5 KB)
- **Purpose:** High-fidelity drop-in GLB for the 44 Tonne Articulated Lorry (“The Festival Flagship”). Replaces the procedural VehicleRig in the showroom and, once signed off, in gameplay; the procedural rig stays as fallback.
- **Screens:** `gameplay`, `showroom`, `job-brief`, `home`, `results`
- **Format / max size:** GLB · max 6.00 MB · shipped 853.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/vehicles/artic44.glb; set path "assets/models/vehicles/artic44.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied AB44.glb (11,596 tris, 873,948 bytes); career gameplay fit + procedural fallback.
- **Creative direction:** Bright stylised 3D truck matching the in-game 44 Tonne: articulated tractor unit, cab colour #7a54ff, stripe #46e07d, cargo bay 5 × 6 × 15 units (W × H × D), tail lift fitted, door decal “LOAD OUT · CREW 44”, 6 unlockable liveries. Keep the cargo bay open so cargo and straps stay visible; separate door leaves, wheels and tail lift as named nodes. Toy-like proportions, clean bevels, sunny studio feel; no baked ground or road.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json AB44; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `3d`, `model`, `vehicle`, `glb`, `truck`, `artic44`, `fleet-v1.1`, `enclosed`

**3D contract — `model.vehicle.artic44`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 AB44: 11,596 triangles, 873,948 bytes. Metre-scale source envelope; deck zone 2.298 × 12.370000000000001 (W × L). |
| Coordinate system | glTF 2.0 right-handed, +Y up; source cab/front is +Z. Career gameplay rotates the supplied enclosed truck 180° about Y so the cab is at −Z and rear doors open at +Z, matching the existing vehicle bay. |
| Scale | Career gameplay fits the enclosed GLB to the unchanged playable bay: art is scaled from its deck zone and interior height; the bay grid is never distorted. Source metre scale is used directly in the showroom. |
| Pivot | Root AB44 at source ground y=0; Deck0 from fleet.json; Roof, Wall*, Door* and TailLift nodes remain separate for cutaway and transport poses. |
| Origin | Career bay origin is the front-left cargo floor corner (0, 0, 0) of the unchanged internal grid; rear doors are at +Z (z = D). Source deck corners are mapped to that bay. |
| Animations | Supplied clips: Steer, Turn, Operate (0/1.6/3.2 s illustrative rest→demo→rest). Live gameplay drives wheel spin, doors, roof cutaway and tail lift from existing VehicleRig state; demo clips do not run over gameplay. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | AB44 (root), AB44, Beacon1, Beacon2, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_Drive0L, Wheel_Drive0L, Steer_Drive0R, Wheel_Drive0R, Steer_Drive1L, Wheel_Drive1L, Steer_Drive1R, Wheel_Drive1R, Kingpin, Bogie0, Steer_Trailer0L, Wheel_Trailer0L, Steer_Trailer0R, Wheel_Trailer0R, Bogie1, Steer_Trailer1L, Wheel_Trailer1L, Steer_Trailer1R, Wheel_Trailer1R, Bogie2, Steer_Trailer2L, Wheel_Trailer2L, Steer_Trailer2R, Wheel_Trailer2R, Deck0, Roof, Wall-1_0, Wall1_0, Door-1, Door1 |
| Materials | ≤ 8 PBR materials; paint recoloured for showroom colours, vertex colours preserved; vertex-coloured trim/glass/rubber/metal are not replaced. |
| Collision | No GLB mesh collider. Existing grid-based cargo legality, floor pick, bounds and VehicleRig geometry remain authoritative. Roof is hidden for the cutaway, not removed from the asset. |
| Attachments | No gameplay attachments. Cutaway hides Roof while loading so cargo remains visible; closed doors never obscure gameplay; tail lift is stowed for transport and shown for loading. PV35 sliding side door/Wall nodes remain separate. |
| Loading points | Existing internal cargo grid is unchanged: 5 × 6 × 15 (W × H × D). Pickup floor, collision grid and payload rules are untouched. |
| Connection points | Steer_* → Wheel_* pairs; Doors, Roof, Wall*, TailLift/LiftHinge and PV35 Slider; wheel spin is local X. VehicleRig door/camera-side/lift/wheel API remains authoritative. |
| Budget | 11,596 triangles, 873,948 bytes, ≤ 8 materials, no atlas textures. |
| Runtime / consumer | Lazy Fleet v1.1 GLB through src/render/fleet-glb.ts, attached as a visual overlay in src/render/vehicle-model.ts; the procedural VehicleRig stays as the fallback (and for showroom entries without a substitute). |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint slot only is tinted; glass/trim/rubber/metallic/lights remain supplied. |
| Cargo grid | Internal grid is unchanged: 5 × 6 × 15 (W × H × D). Do not distort the playable bay to match art; cargo and collision rules remain grid-based. |

### `vehicle.livery.atlas` — Truck livery & decal atlas

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/vehicles/livery-atlas.webp` (registry path `assets/vehicles/livery-atlas.webp`)
- **Purpose:** Paint and decal atlas for the five career trucks and six unlockable liveries: door decals, CE marks, stripe shapes, hazard chevrons and cab badges.
- **Screens:** `showroom`, `gameplay`
- **Dimensions / aspect:** Target 2048 × 2048 px · 1:1
- **Recommended resolution:** 2048 × 2048 px
- **Format / transparency / max size:** WEBP · transparency required · 800.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 2048×2048 WEBP at public/assets/vehicles/livery-atlas.webp; set path "assets/vehicles/livery-atlas.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Top-down UV atlas with clearly separated islands: cab colour panels and stripe shapes for the six liveries (lime, tangerine, grape, sunshine, ocean, santa), “LOAD OUT · CREW 01/02/07/18/44” door decals, CE badge, hazard and reflector strips. Flat albedo only (no baked lighting), crisp edges, no real-world brands. Should be legible at 20 px.
- **Notes:** Pair with model.vehicle.* GLBs once they exist; the procedural rig keeps using palette colours until then.
- **Tags:** `vehicle`, `livery`, `decal`, `atlas`

### `vehicle.material.atlas` — Vehicle PBR material texture set

- **Status:** `planned` · **Priority:** P3 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/vehicles/vehicle-material-atlas.webp` (registry path `assets/vehicles/vehicle-material-atlas.webp`)
- **Purpose:** Shared PBR texture set (base colour, roughness, subtle metal flake and road dirt) for the vehicle GLBs and the procedural fallback.
- **Screens:** `showroom`, `gameplay`
- **Dimensions / aspect:** Target 2048 × 2048 px · 1:1
- **Recommended resolution:** 2048 × 2048 px
- **Format / transparency / max size:** WEBP · transparency opaque · 900.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 2048×2048 WEBP at public/assets/vehicles/vehicle-material-atlas.webp; set path "assets/vehicles/vehicle-material-atlas.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Neutral tileable maps in four quadrants: painted metal with subtle flake, rubber tyre, brushed metal, dusty chassis/glass grime. No baked lighting, no text, no livery colours, no brand marks. Seamless at tile edges.
- **Notes:** One atlas shared by all truck models; tint in-engine for liveries.
- **Tags:** `vehicle`, `material`, `pbr`, `texture`

### `model.forklift.counterbalance` — Standard Counterbalance 3D model (GLB)

- **Status:** `production` · **Priority:** P2 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/forklifts/counterbalance.glb` (registry path `assets/models/forklifts/counterbalance.glb`; served from the public root, 357.8 KB)
- **Purpose:** Drop-in GLB for the Standard Counterbalance in Forklift Frenzy and the Vehicle Asset Studio; the procedural rig in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · shipped 357.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/forklifts/counterbalance.glb; set path "assets/models/forklifts/counterbalance.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied F25.glb (4,776 tris, 366,420 bytes); Forklift Frenzy machine + showroom; procedural fallback.
- **Creative direction:** Bright, friendly stylised forklift matching the Counterbalance: body #ffb81c, accent #24335c, tall clear-view mast and rear-wheel steer. Chunky toy proportions, clean bevels, glass overhead guard, beacon; separate moving mast, carriage, forks and wheels. No baked yard or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json F25; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `3d`, `model`, `vehicle`, `forklift`, `glb`, `counterbalance`, `fleet-v1.1`

**3D contract — `model.forklift.counterbalance`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 F25: 4,776 triangles, 366,420 bytes. Metre-scale source envelope is recorded in fleet.json; forklift proportions are supplied by the fleet art, not the old procedural envelope. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward (forks and cab point +Z); ground at y=0. Showroom uses the supplied axes; gameplay keeps the machine facing +Z. |
| Scale | Showroom uses source metre scale. Gameplay keeps the existing arcade physics, steering and collision rules; the fork contact surface is calibrated from ForkSocket to existing pickup and BED_TOP values. |
| Pivot | Root F25 at ground y=0 under the chassis; ForkSocket is the visual anchor at (0, 0.175, ~2.1). |
| Origin | Source origin (0, 0, 0) = ground contact under the chassis centre. Wheel pivots carry local X spin; steering parents rotate about Y. |
| Animations | Supplied clips: Steer, Tilt, Operate, Shift (rest at 0/3.2 s, illustrative mid-pose at 1.6 s). Live controls drive the named pivots directly; demo clips never play over active gameplay. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | F25 (root), F25, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_BackL, Wheel_BackL, Steer_BackR, Wheel_BackR, Beacon9, MastTilt, SlideRails, Carriage, SideShift, Tines, ForkSocket |
| Materials | ≤ 8 PBR materials. Paint material is recoloured for showroom liveries; vertex colours and all non-paint materials are preserved. |
| Collision | No GLB mesh collider. Existing arcade bounds, truck hit boxes, fork pickup rules and wheelbase handling are unchanged; procedural rig is the fallback. |
| Attachments | Original attachments and work-light controls are retained. ForkSocket anchors pallet forks/carried cargo; Tines/ForkFrame and AttachmentTilt are kept as separate visual nodes. |
| Loading points | Pickup thresholds and BED_TOP = 1.07 are unchanged. ForkSocket and Carriage are the fork-contact reference used to calibrate the visual anchor. |
| Connection points | Steer_* parents carry Wheel_* spin about local X; MastTilt → SlideRails → Carriage → SideShift → Tines (forklifts); BoomElevation → Extension_* → AttachmentTilt → ForkFrame (telehandlers). |
| Budget | 4,776 triangles, 366,420 bytes, ≤ 8 materials, no atlas textures — within the replacement budget. |
| Runtime / consumer | Lazy Fleet v1.1 GLB through src/render/fleet-glb.ts; procedural fallback remains in src/forklift/forklift-rigs.ts for active gameplay. |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint is a separate material slot. No baked ground. |
| Cargo grid | No cargo grid on a machine. Existing Forklift Frenzy pickup/release thresholds, BED_TOP and machine physics are unchanged. |

### `model.forklift.compact-electric` — Compact Electric Warehouse 3D model (GLB)

- **Status:** `production` · **Priority:** P2 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/forklifts/compact-electric.glb` (registry path `assets/models/forklifts/compact-electric.glb`; served from the public root, 346.0 KB)
- **Purpose:** Drop-in GLB for the Compact Electric Warehouse in Forklift Frenzy and the Vehicle Asset Studio; the procedural rig in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · shipped 346.0 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/forklifts/compact-electric.glb; set path "assets/models/forklifts/compact-electric.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied E18.glb (4,636 tris, 354,292 bytes); Forklift Frenzy machine + showroom; procedural fallback.
- **Creative direction:** Bright, friendly stylised forklift matching the Compact Electric: body #28c7a5, accent #123c4a, tall clear-view mast and rear-wheel steer. Chunky toy proportions, clean bevels, glass overhead guard, beacon; separate moving mast, carriage, forks and wheels. No baked yard or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json E18; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `3d`, `model`, `vehicle`, `forklift`, `glb`, `compact-electric`, `fleet-v1.1`

**3D contract — `model.forklift.compact-electric`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 E18: 4,636 triangles, 354,292 bytes. Metre-scale source envelope is recorded in fleet.json; forklift proportions are supplied by the fleet art, not the old procedural envelope. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward (forks and cab point +Z); ground at y=0. Showroom uses the supplied axes; gameplay keeps the machine facing +Z. |
| Scale | Showroom uses source metre scale. Gameplay keeps the existing arcade physics, steering and collision rules; the fork contact surface is calibrated from ForkSocket to existing pickup and BED_TOP values. |
| Pivot | Root E18 at ground y=0 under the chassis; ForkSocket is the visual anchor at (0, 0.175, ~2.1). |
| Origin | Source origin (0, 0, 0) = ground contact under the chassis centre. Wheel pivots carry local X spin; steering parents rotate about Y. |
| Animations | Supplied clips: Steer, Tilt, Operate, Shift (rest at 0/3.2 s, illustrative mid-pose at 1.6 s). Live controls drive the named pivots directly; demo clips never play over active gameplay. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | E18 (root), E18, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_BackL, Wheel_BackL, Steer_BackR, Wheel_BackR, Beacon9, MastTilt, SlideRails, Carriage, SideShift, Tines, ForkSocket |
| Materials | ≤ 8 PBR materials. Paint material is recoloured for showroom liveries; vertex colours and all non-paint materials are preserved. |
| Collision | No GLB mesh collider. Existing arcade bounds, truck hit boxes, fork pickup rules and wheelbase handling are unchanged; procedural rig is the fallback. |
| Attachments | Original attachments and work-light controls are retained. ForkSocket anchors pallet forks/carried cargo; Tines/ForkFrame and AttachmentTilt are kept as separate visual nodes. |
| Loading points | Pickup thresholds and BED_TOP = 1.07 are unchanged. ForkSocket and Carriage are the fork-contact reference used to calibrate the visual anchor. |
| Connection points | Steer_* parents carry Wheel_* spin about local X; MastTilt → SlideRails → Carriage → SideShift → Tines (forklifts); BoomElevation → Extension_* → AttachmentTilt → ForkFrame (telehandlers). |
| Budget | 4,636 triangles, 354,292 bytes, ≤ 8 materials, no atlas textures — within the replacement budget. |
| Runtime / consumer | Lazy Fleet v1.1 GLB through src/render/fleet-glb.ts; procedural fallback remains in src/forklift/forklift-rigs.ts for active gameplay. |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint is a separate material slot. No baked ground. |
| Cargo grid | No cargo grid on a machine. Existing Forklift Frenzy pickup/release thresholds, BED_TOP and machine physics are unchanged. |

### `model.forklift.heavy-duty` — Heavy-Duty Counterbalance 3D model (GLB)

- **Status:** `production` · **Priority:** P2 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/forklifts/heavy-duty.glb` (registry path `assets/models/forklifts/heavy-duty.glb`; served from the public root, 367.6 KB)
- **Purpose:** Drop-in GLB for the Heavy-Duty Counterbalance in Forklift Frenzy and the Vehicle Asset Studio; the procedural rig in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · shipped 367.6 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/forklifts/heavy-duty.glb; set path "assets/models/forklifts/heavy-duty.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied H30.glb (4,908 tris, 376,392 bytes); Forklift Frenzy machine + showroom; procedural fallback.
- **Creative direction:** Bright, friendly stylised forklift matching the Heavy Counterbalance: body #f26b3a, accent #31264d, tall clear-view mast and rear-wheel steer. Chunky toy proportions, clean bevels, glass overhead guard, beacon; separate moving mast, carriage, forks and wheels. No baked yard or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json H30; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `3d`, `model`, `vehicle`, `forklift`, `glb`, `heavy-duty`, `fleet-v1.1`

**3D contract — `model.forklift.heavy-duty`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 H30: 4,908 triangles, 376,392 bytes. Metre-scale source envelope is recorded in fleet.json; forklift proportions are supplied by the fleet art, not the old procedural envelope. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward (forks and cab point +Z); ground at y=0. Showroom uses the supplied axes; gameplay keeps the machine facing +Z. |
| Scale | Showroom uses source metre scale. Gameplay keeps the existing arcade physics, steering and collision rules; the fork contact surface is calibrated from ForkSocket to existing pickup and BED_TOP values. |
| Pivot | Root H30 at ground y=0 under the chassis; ForkSocket is the visual anchor at (0, 0.175, ~2.1). |
| Origin | Source origin (0, 0, 0) = ground contact under the chassis centre. Wheel pivots carry local X spin; steering parents rotate about Y. |
| Animations | Supplied clips: Steer, Tilt, Operate, Shift (rest at 0/3.2 s, illustrative mid-pose at 1.6 s). Live controls drive the named pivots directly; demo clips never play over active gameplay. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | H30 (root), H30, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_BackL, Wheel_BackL, Steer_BackR, Wheel_BackR, Beacon9, MastTilt, SlideRails, Carriage, SideShift, Tines, ForkSocket |
| Materials | ≤ 8 PBR materials. Paint material is recoloured for showroom liveries; vertex colours and all non-paint materials are preserved. |
| Collision | No GLB mesh collider. Existing arcade bounds, truck hit boxes, fork pickup rules and wheelbase handling are unchanged; procedural rig is the fallback. |
| Attachments | Original attachments and work-light controls are retained. ForkSocket anchors pallet forks/carried cargo; Tines/ForkFrame and AttachmentTilt are kept as separate visual nodes. |
| Loading points | Pickup thresholds and BED_TOP = 1.07 are unchanged. ForkSocket and Carriage are the fork-contact reference used to calibrate the visual anchor. |
| Connection points | Steer_* parents carry Wheel_* spin about local X; MastTilt → SlideRails → Carriage → SideShift → Tines (forklifts); BoomElevation → Extension_* → AttachmentTilt → ForkFrame (telehandlers). |
| Budget | 4,908 triangles, 376,392 bytes, ≤ 8 materials, no atlas textures — within the replacement budget. |
| Runtime / consumer | Lazy Fleet v1.1 GLB through src/render/fleet-glb.ts; procedural fallback remains in src/forklift/forklift-rigs.ts for active gameplay. |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint is a separate material slot. No baked ground. |
| Cargo grid | No cargo grid on a machine. Existing Forklift Frenzy pickup/release thresholds, BED_TOP and machine physics are unchanged. |

### `model.forklift.rough-terrain` — Rough-Terrain Forklift 3D model (GLB)

- **Status:** `production` · **Priority:** P2 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/forklifts/rough-terrain.glb` (registry path `assets/models/forklifts/rough-terrain.glb`; served from the public root, 441.2 KB)
- **Purpose:** Drop-in GLB for the Rough-Terrain Forklift in Forklift Frenzy and the Vehicle Asset Studio; the procedural rig in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · shipped 441.2 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/forklifts/rough-terrain.glb; set path "assets/models/forklifts/rough-terrain.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied RT.glb (5,872 tris, 451,776 bytes); Forklift Frenzy machine + showroom; procedural fallback.
- **Creative direction:** Bright, friendly stylised forklift matching the Rough Terrain: body #f2bc22, accent #1e4a37, tall clear-view mast and rear-wheel steer. Chunky toy proportions, clean bevels, glass overhead guard, beacon; separate moving mast, carriage, forks and wheels. No baked yard or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json RT; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `3d`, `model`, `vehicle`, `forklift`, `glb`, `rough-terrain`, `fleet-v1.1`

**3D contract — `model.forklift.rough-terrain`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 RT: 5,872 triangles, 451,776 bytes. Metre-scale source envelope is recorded in fleet.json; forklift proportions are supplied by the fleet art, not the old procedural envelope. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward (forks and cab point +Z); ground at y=0. Showroom uses the supplied axes; gameplay keeps the machine facing +Z. |
| Scale | Showroom uses source metre scale. Gameplay keeps the existing arcade physics, steering and collision rules; the fork contact surface is calibrated from ForkSocket to existing pickup and BED_TOP values. |
| Pivot | Root RT at ground y=0 under the chassis; ForkSocket is the visual anchor at (0, 0.175, ~2.1). |
| Origin | Source origin (0, 0, 0) = ground contact under the chassis centre. Wheel pivots carry local X spin; steering parents rotate about Y. |
| Animations | Supplied clips: Steer, Tilt, Operate, Shift (rest at 0/3.2 s, illustrative mid-pose at 1.6 s). Live controls drive the named pivots directly; demo clips never play over active gameplay. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | RT (root), RT, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_BackL, Wheel_BackL, Steer_BackR, Wheel_BackR, Beacon9, MastTilt, SlideRails, Carriage, SideShift, Tines, ForkSocket |
| Materials | ≤ 8 PBR materials. Paint material is recoloured for showroom liveries; vertex colours and all non-paint materials are preserved. |
| Collision | No GLB mesh collider. Existing arcade bounds, truck hit boxes, fork pickup rules and wheelbase handling are unchanged; procedural rig is the fallback. |
| Attachments | Original attachments and work-light controls are retained. ForkSocket anchors pallet forks/carried cargo; Tines/ForkFrame and AttachmentTilt are kept as separate visual nodes. |
| Loading points | Pickup thresholds and BED_TOP = 1.07 are unchanged. ForkSocket and Carriage are the fork-contact reference used to calibrate the visual anchor. |
| Connection points | Steer_* parents carry Wheel_* spin about local X; MastTilt → SlideRails → Carriage → SideShift → Tines (forklifts); BoomElevation → Extension_* → AttachmentTilt → ForkFrame (telehandlers). |
| Budget | 5,872 triangles, 451,776 bytes, ≤ 8 materials, no atlas textures — within the replacement budget. |
| Runtime / consumer | Lazy Fleet v1.1 GLB through src/render/fleet-glb.ts; procedural fallback remains in src/forklift/forklift-rigs.ts for active gameplay. |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint is a separate material slot. No baked ground. |
| Cargo grid | No cargo grid on a machine. Existing Forklift Frenzy pickup/release thresholds, BED_TOP and machine physics are unchanged. |

### `model.forklift.telehandler` — Telehandler 3D model (GLB)

- **Status:** `production` · **Priority:** P2 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/forklifts/telehandler.glb` (registry path `assets/models/forklifts/telehandler.glb`; served from the public root, 393.8 KB)
- **Purpose:** Drop-in GLB for the Telehandler in Forklift Frenzy and the Vehicle Asset Studio; the procedural rig in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · shipped 393.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/forklifts/telehandler.glb; set path "assets/models/forklifts/telehandler.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied T9.glb (5,192 tris, 403,272 bytes); showroom candidate; generic gameplay slot stays disabled; procedural fallback.
- **Creative direction:** Bright, friendly stylised forklift matching the Telehandler: body #fa5c43, accent #20475a, telescopic boom and big tyres. Chunky toy proportions, clean bevels, glass overhead guard, beacon; separate moving mast, carriage, forks and wheels. No baked yard or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json T9; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `3d`, `model`, `vehicle`, `forklift`, `glb`, `telehandler`, `fleet-v1.1`

**3D contract — `model.forklift.telehandler`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 T9: 5,192 triangles, 403,272 bytes. Metre-scale source envelope is recorded in fleet.json; telehandler proportions are supplied by the fleet art, not the old procedural envelope. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward (forks and cab point +Z); ground at y=0. Showroom uses the supplied axes; gameplay keeps the machine facing +Z. |
| Scale | Showroom uses source metre scale. Gameplay keeps the existing arcade physics, steering and collision rules; the fork contact surface is calibrated from ForkSocket to existing pickup and BED_TOP values. |
| Pivot | Root T9 at ground y=0 under the chassis; ForkSocket is the visual anchor at (-0.16, 0.255, 3.0). |
| Origin | Source origin (0, 0, 0) = ground contact under the chassis centre. Wheel pivots carry local X spin; steering parents rotate about Y. |
| Animations | Supplied clips: Steer, Operate (rest at 0/3.2 s, illustrative mid-pose at 1.6 s). Live controls drive the named pivots directly; demo clips never play over active gameplay. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | T9 (root), T9, Steer_BL, Wheel_BL, Steer_BR, Wheel_BR, Steer_FL, Wheel_FL, Steer_FR, Wheel_FR, Beacon9, BoomElevation, Extension_0, Extension_1, AttachmentTilt, ForkFrame, ForkSocket |
| Materials | ≤ 8 PBR materials. Paint material is recoloured for showroom liveries; vertex colours and all non-paint materials are preserved. |
| Collision | No GLB mesh collider. Existing arcade bounds, truck hit boxes, fork pickup rules and wheelbase handling are unchanged; procedural rig is the fallback. |
| Attachments | Original attachments and work-light controls are retained. ForkSocket anchors pallet forks/carried cargo; Tines/ForkFrame and AttachmentTilt are kept as separate visual nodes. |
| Loading points | Pickup thresholds and BED_TOP = 1.07 are unchanged. ForkSocket and Carriage are the fork-contact reference used to calibrate the visual anchor. |
| Connection points | Steer_* parents carry Wheel_* spin about local X; MastTilt → SlideRails → Carriage → SideShift → Tines (forklifts); BoomElevation → Extension_* → AttachmentTilt → ForkFrame (telehandlers). |
| Budget | 5,192 triangles, 403,272 bytes, ≤ 8 materials, no atlas textures — within the replacement budget. |
| Runtime / consumer | Lazy Fleet v1.1 GLB through src/render/fleet-glb.ts; procedural fallback remains in src/forklift/forklift-rigs.ts and is showroom-only; generic telehandler gameplay slot stays disabled.. |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint is a separate material slot. No baked ground. |
| Cargo grid | No cargo grid on a machine. Existing Forklift Frenzy pickup/release thresholds, BED_TOP and machine physics are unchanged. |

### `model.flatbed.dropside35` — 3.5T Dropside 3D model (GLB)

- **Status:** `production` · **Priority:** P3 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/flatbeds/dropside35.glb` (registry path `assets/models/flatbeds/dropside35.glb`; served from the public root, 400.5 KB)
- **Purpose:** Drop-in GLB for the 3.5T Dropside flatbed used in Forklift Frenzy; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · shipped 400.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/flatbeds/dropside35.glb; set path "assets/models/flatbeds/dropside35.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied DS35.glb (5,228 tris, 410,120 bytes); Forklift Frenzy flatbed + procedural fallback.
- **Creative direction:** Bright stylised dropside truck matching the in-game rig: cab #ffb81c, body #3473c8, open cargo deck 5 × 4 × 10 cells, no tail lift. Keep the deck clear for cargo, separate wheels and cab, toy-like proportions; no baked ground or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json DS35; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `3d`, `model`, `vehicle`, `flatbed`, `glb`, `dropside35`, `fleet-v1.1`

**3D contract — `model.flatbed.dropside35`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 DS35: 5,228 triangles, 410,120 bytes. Source metre-scale deck zone: centre (0, 0.89, -1.931), 1.9780000000000002 × 3.52 (W × L). |
| Coordinate system | glTF 2.0 right-handed, +Y up; source cabs and decks point +Z with ground y=0. Forklift Frenzy also uses cab +Z and deck centred at origin; the supplied orientation is preserved after translating the deck centre to the existing BED_TOP deck. |
| Scale | The supplied deck is translated so its centre meets the existing playable deck centre at y = BED_TOP = 1.07; the playable grid is not changed. SF44 uses its two deck zones separately. |
| Pivot | Root DS35 at ground y=0; Deck0 centre from fleet.json (0, 0.89, -1.931). Steering/wheel nodes are separate. |
| Origin | Source origin at ground y=0 under the chassis. Gameplay translates the deck centre to the existing deck centre (0, BED_TOP, 0), keeping the playable grid centred. |
| Animations | Supplied clips: Steer, Operate. Live wheel spin runs on local X under the supplied steer parents; the showroom spin test also exercises this; no conflicting clips are played. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | DS35 (root), DS35, Beacon1, Beacon2, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_Drive0L, Wheel_Drive0L, Steer_Drive0R, Wheel_Drive0R, Deck0, Sideboard-1, Sideboard1, Tailboard |
| Materials | ≤ 8 PBR materials; paint recoloured by showroom colours, vertex colours preserved; rubber, glass, metallic, lights and beacon materials shared per instance. |
| Collision | No GLB mesh collider. Existing FlatbedRig root, width/length/height, loading-zone bounds and truck collision remain authoritative. |
| Attachments | No attachments on flatbeds. Existing cargo stack maths and BED_TOP stay authoritative; all six procedural flatbed rigs remain the fallback. |
| Loading points | Existing Forklift Frenzy grid and BED_TOP = 1.07 are unchanged. Deck floor zones from fleet.json are aligned to the existing deck centre; SF44 keeps its stepped decks. |
| Connection points | Steer_* → Wheel_* pairs; steering axle(s) from the supplied hierarchy; Arrow/control, spin and beacon controls remain. Chains/straps and cargo physics stay on the existing rig. |
| Budget | 5,228 triangles, 410,120 bytes, ≤ 8 materials, no atlas textures. |
| Runtime / consumer | Lazy Fleet v1.1 GLB via src/render/fleet-glb.ts, attached by src/forklift/forklift-rigs.ts/forklift-frenzy.ts; original buildFlatbed stays as the fallback. |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint slot only is tinted for liveries. |
| Cargo grid | Existing Forklift Frenzy flatbed grid (cells × 0.5 m) and BED_TOP remain unchanged; only the visual truck is replaced. |

### `model.flatbed.flatbed75` — 7.5T Flatbed 3D model (GLB)

- **Status:** `production` · **Priority:** P3 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/flatbeds/flatbed75.glb` (registry path `assets/models/flatbeds/flatbed75.glb`; served from the public root, 429.6 KB)
- **Purpose:** Drop-in GLB for the 7.5T Flatbed flatbed used in Forklift Frenzy; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · shipped 429.6 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/flatbeds/flatbed75.glb; set path "assets/models/flatbeds/flatbed75.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied FB75.glb (5,688 tris, 439,872 bytes); Forklift Frenzy flatbed + procedural fallback.
- **Creative direction:** Bright stylised flatbed truck matching the in-game rig: cab #e94b3e, body #2f68c9, open cargo deck 6 × 4 × 13 cells, no tail lift. Keep the deck clear for cargo, separate wheels and cab, toy-like proportions; no baked ground or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json FB75; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `3d`, `model`, `vehicle`, `flatbed`, `glb`, `flatbed75`, `fleet-v1.1`

**3D contract — `model.flatbed.flatbed75`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 FB75: 5,688 triangles, 439,872 bytes. Source metre-scale deck zone: centre (0, 1.113, -2.3409999999999997), 2.298 × 4.34 (W × L). |
| Coordinate system | glTF 2.0 right-handed, +Y up; source cabs and decks point +Z with ground y=0. Forklift Frenzy also uses cab +Z and deck centred at origin; the supplied orientation is preserved after translating the deck centre to the existing BED_TOP deck. |
| Scale | The supplied deck is translated so its centre meets the existing playable deck centre at y = BED_TOP = 1.07; the playable grid is not changed. SF44 uses its two deck zones separately. |
| Pivot | Root FB75 at ground y=0; Deck0 centre from fleet.json (0, 1.113, -2.3409999999999997). Steering/wheel nodes are separate. |
| Origin | Source origin at ground y=0 under the chassis. Gameplay translates the deck centre to the existing deck centre (0, BED_TOP, 0), keeping the playable grid centred. |
| Animations | Supplied clips: Steer. Live wheel spin runs on local X under the supplied steer parents; the showroom spin test also exercises this; no conflicting clips are played. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | FB75 (root), FB75, Beacon1, Beacon2, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_Drive0L, Wheel_Drive0L, Steer_Drive0R, Wheel_Drive0R, Deck0 |
| Materials | ≤ 8 PBR materials; paint recoloured by showroom colours, vertex colours preserved; rubber, glass, metallic, lights and beacon materials shared per instance. |
| Collision | No GLB mesh collider. Existing FlatbedRig root, width/length/height, loading-zone bounds and truck collision remain authoritative. |
| Attachments | No attachments on flatbeds. Existing cargo stack maths and BED_TOP stay authoritative; all six procedural flatbed rigs remain the fallback. |
| Loading points | Existing Forklift Frenzy grid and BED_TOP = 1.07 are unchanged. Deck floor zones from fleet.json are aligned to the existing deck centre; SF44 keeps its stepped decks. |
| Connection points | Steer_* → Wheel_* pairs; steering axle(s) from the supplied hierarchy; Arrow/control, spin and beacon controls remain. Chains/straps and cargo physics stay on the existing rig. |
| Budget | 5,688 triangles, 439,872 bytes, ≤ 8 materials, no atlas textures. |
| Runtime / consumer | Lazy Fleet v1.1 GLB via src/render/fleet-glb.ts, attached by src/forklift/forklift-rigs.ts/forklift-frenzy.ts; original buildFlatbed stays as the fallback. |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint slot only is tinted for liveries. |
| Cargo grid | Existing Forklift Frenzy flatbed grid (cells × 0.5 m) and BED_TOP remain unchanged; only the visual truck is replaced. |

### `model.flatbed.rigid18` — 18T Rigid Flatbed 3D model (GLB)

- **Status:** `production` · **Priority:** P3 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/flatbeds/rigid18.glb` (registry path `assets/models/flatbeds/rigid18.glb`; served from the public root, 442.3 KB)
- **Purpose:** Drop-in GLB for the 18T Rigid Flatbed flatbed used in Forklift Frenzy; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · shipped 442.3 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/flatbeds/rigid18.glb; set path "assets/models/flatbeds/rigid18.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied FB18.glb (5,856 tris, 452,952 bytes); Forklift Frenzy flatbed + procedural fallback.
- **Creative direction:** Bright stylised flatbed truck matching the in-game rig: cab #2ac3a1, body #2b5cb8, open cargo deck 6 × 5 × 15 cells, no tail lift. Keep the deck clear for cargo, separate wheels and cab, toy-like proportions; no baked ground or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json FB18; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `3d`, `model`, `vehicle`, `flatbed`, `glb`, `rigid18`, `fleet-v1.1`

**3D contract — `model.flatbed.rigid18`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 FB18: 5,856 triangles, 452,952 bytes. Source metre-scale deck zone: centre (0, 1.18, -3.336), 2.298 × 6.33 (W × L). |
| Coordinate system | glTF 2.0 right-handed, +Y up; source cabs and decks point +Z with ground y=0. Forklift Frenzy also uses cab +Z and deck centred at origin; the supplied orientation is preserved after translating the deck centre to the existing BED_TOP deck. |
| Scale | The supplied deck is translated so its centre meets the existing playable deck centre at y = BED_TOP = 1.07; the playable grid is not changed. SF44 uses its two deck zones separately. |
| Pivot | Root FB18 at ground y=0; Deck0 centre from fleet.json (0, 1.18, -3.336). Steering/wheel nodes are separate. |
| Origin | Source origin at ground y=0 under the chassis. Gameplay translates the deck centre to the existing deck centre (0, BED_TOP, 0), keeping the playable grid centred. |
| Animations | Supplied clips: Steer. Live wheel spin runs on local X under the supplied steer parents; the showroom spin test also exercises this; no conflicting clips are played. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | FB18 (root), FB18, Beacon1, Beacon2, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_Drive0L, Wheel_Drive0L, Steer_Drive0R, Wheel_Drive0R, Deck0 |
| Materials | ≤ 8 PBR materials; paint recoloured by showroom colours, vertex colours preserved; rubber, glass, metallic, lights and beacon materials shared per instance. |
| Collision | No GLB mesh collider. Existing FlatbedRig root, width/length/height, loading-zone bounds and truck collision remain authoritative. |
| Attachments | No attachments on flatbeds. Existing cargo stack maths and BED_TOP stay authoritative; all six procedural flatbed rigs remain the fallback. |
| Loading points | Existing Forklift Frenzy grid and BED_TOP = 1.07 are unchanged. Deck floor zones from fleet.json are aligned to the existing deck centre; SF44 keeps its stepped decks. |
| Connection points | Steer_* → Wheel_* pairs; steering axle(s) from the supplied hierarchy; Arrow/control, spin and beacon controls remain. Chains/straps and cargo physics stay on the existing rig. |
| Budget | 5,856 triangles, 452,952 bytes, ≤ 8 materials, no atlas textures. |
| Runtime / consumer | Lazy Fleet v1.1 GLB via src/render/fleet-glb.ts, attached by src/forklift/forklift-rigs.ts/forklift-frenzy.ts; original buildFlatbed stays as the fallback. |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint slot only is tinted for liveries. |
| Cargo grid | Existing Forklift Frenzy flatbed grid (cells × 0.5 m) and BED_TOP remain unchanged; only the visual truck is replaced. |

### `model.flatbed.rigid26` — 26T Rigid Flatbed 3D model (GLB)

- **Status:** `production` · **Priority:** P3 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/flatbeds/rigid26.glb` (registry path `assets/models/flatbeds/rigid26.glb`; served from the public root, 535.6 KB)
- **Purpose:** Drop-in GLB for the 26T Rigid Flatbed flatbed used in Forklift Frenzy; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · shipped 535.6 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/flatbeds/rigid26.glb; set path "assets/models/flatbeds/rigid26.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied FB26.glb (7,220 tris, 548,500 bytes); Forklift Frenzy flatbed + procedural fallback.
- **Creative direction:** Bright stylised flatbed truck matching the in-game rig: cab #f16a44, body #1750a6, open cargo deck 7 × 5 × 17 cells, no tail lift. Keep the deck clear for cargo, separate wheels and cab, toy-like proportions; no baked ground or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json FB26; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `3d`, `model`, `vehicle`, `flatbed`, `glb`, `rigid26`, `fleet-v1.1`

**3D contract — `model.flatbed.rigid26`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 FB26: 7,220 triangles, 548,500 bytes. Source metre-scale deck zone: centre (0, 1.18, -4.2010000000000005), 2.298 × 8.06 (W × L). |
| Coordinate system | glTF 2.0 right-handed, +Y up; source cabs and decks point +Z with ground y=0. Forklift Frenzy also uses cab +Z and deck centred at origin; the supplied orientation is preserved after translating the deck centre to the existing BED_TOP deck. |
| Scale | The supplied deck is translated so its centre meets the existing playable deck centre at y = BED_TOP = 1.07; the playable grid is not changed. SF44 uses its two deck zones separately. |
| Pivot | Root FB26 at ground y=0; Deck0 centre from fleet.json (0, 1.18, -4.2010000000000005). Steering/wheel nodes are separate. |
| Origin | Source origin at ground y=0 under the chassis. Gameplay translates the deck centre to the existing deck centre (0, BED_TOP, 0), keeping the playable grid centred. |
| Animations | Supplied clips: Steer. Live wheel spin runs on local X under the supplied steer parents; the showroom spin test also exercises this; no conflicting clips are played. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | FB26 (root), FB26, Beacon1, Beacon2, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_Drive0L, Wheel_Drive0L, Steer_Drive0R, Wheel_Drive0R, Steer_Drive1L, Wheel_Drive1L, Steer_Drive1R, Wheel_Drive1R, Deck0 |
| Materials | ≤ 8 PBR materials; paint recoloured by showroom colours, vertex colours preserved; rubber, glass, metallic, lights and beacon materials shared per instance. |
| Collision | No GLB mesh collider. Existing FlatbedRig root, width/length/height, loading-zone bounds and truck collision remain authoritative. |
| Attachments | No attachments on flatbeds. Existing cargo stack maths and BED_TOP stay authoritative; all six procedural flatbed rigs remain the fallback. |
| Loading points | Existing Forklift Frenzy grid and BED_TOP = 1.07 are unchanged. Deck floor zones from fleet.json are aligned to the existing deck centre; SF44 keeps its stepped decks. |
| Connection points | Steer_* → Wheel_* pairs; steering axle(s) from the supplied hierarchy; Arrow/control, spin and beacon controls remain. Chains/straps and cargo physics stay on the existing rig. |
| Budget | 7,220 triangles, 548,500 bytes, ≤ 8 materials, no atlas textures. |
| Runtime / consumer | Lazy Fleet v1.1 GLB via src/render/fleet-glb.ts, attached by src/forklift/forklift-rigs.ts/forklift-frenzy.ts; original buildFlatbed stays as the fallback. |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint slot only is tinted for liveries. |
| Cargo grid | Existing Forklift Frenzy flatbed grid (cells × 0.5 m) and BED_TOP remain unchanged; only the visual truck is replaced. |

### `model.flatbed.artic44` — 44T Articulated Flatbed 3D model (GLB)

- **Status:** `production` · **Priority:** P3 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/flatbeds/artic44.glb` (registry path `assets/models/flatbeds/artic44.glb`; served from the public root, 836.7 KB)
- **Purpose:** Drop-in GLB for the 44T Articulated Flatbed flatbed used in Forklift Frenzy; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · shipped 836.7 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/flatbeds/artic44.glb; set path "assets/models/flatbeds/artic44.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied AF44.glb (11,540 tris, 856,828 bytes); Forklift Frenzy flatbed + procedural fallback.
- **Creative direction:** Bright stylised articulated flatbed matching the in-game rig: cab #ffcb38, body #1e4ca4, open cargo deck 7 × 6 × 20 cells, no tail lift. Keep the deck clear for cargo, separate wheels and cab, toy-like proportions; no baked ground or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json AF44; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `3d`, `model`, `vehicle`, `flatbed`, `glb`, `artic44`, `fleet-v1.1`

**3D contract — `model.flatbed.artic44`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 AF44: 11,540 triangles, 856,828 bytes. Source metre-scale deck zone: centre (0, 0.16199999999999992, -4.94), 2.298 × 12.370000000000001 (W × L). |
| Coordinate system | glTF 2.0 right-handed, +Y up; source cabs and decks point +Z with ground y=0. Forklift Frenzy also uses cab +Z and deck centred at origin; the supplied orientation is preserved after translating the deck centre to the existing BED_TOP deck. |
| Scale | The supplied deck is translated so its centre meets the existing playable deck centre at y = BED_TOP = 1.07; the playable grid is not changed. SF44 uses its two deck zones separately. |
| Pivot | Root AF44 at ground y=0; Deck0 centre from fleet.json (0, 0.16199999999999992, -4.94). Steering/wheel nodes are separate. |
| Origin | Source origin at ground y=0 under the chassis. Gameplay translates the deck centre to the existing deck centre (0, BED_TOP, 0), keeping the playable grid centred. |
| Animations | Supplied clips: Steer, Turn. Live wheel spin runs on local X under the supplied steer parents; the showroom spin test also exercises this; no conflicting clips are played. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | AF44 (root), AF44, Beacon1, Beacon2, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_Drive0L, Wheel_Drive0L, Steer_Drive0R, Wheel_Drive0R, Steer_Drive1L, Wheel_Drive1L, Steer_Drive1R, Wheel_Drive1R, Kingpin, Bogie0, Steer_Trailer0L, Wheel_Trailer0L, Steer_Trailer0R, Wheel_Trailer0R, Bogie1, Steer_Trailer1L, Wheel_Trailer1L, Steer_Trailer1R, Wheel_Trailer1R, Bogie2, Steer_Trailer2L, Wheel_Trailer2L, Steer_Trailer2R, Wheel_Trailer2R, Deck0 |
| Materials | ≤ 8 PBR materials; paint recoloured by showroom colours, vertex colours preserved; rubber, glass, metallic, lights and beacon materials shared per instance. |
| Collision | No GLB mesh collider. Existing FlatbedRig root, width/length/height, loading-zone bounds and truck collision remain authoritative. |
| Attachments | No attachments on flatbeds. Existing cargo stack maths and BED_TOP stay authoritative; all six procedural flatbed rigs remain the fallback. |
| Loading points | Existing Forklift Frenzy grid and BED_TOP = 1.07 are unchanged. Deck floor zones from fleet.json are aligned to the existing deck centre; SF44 keeps its stepped decks. |
| Connection points | Steer_* → Wheel_* pairs; steering axle(s) from the supplied hierarchy; Arrow/control, spin and beacon controls remain. Chains/straps and cargo physics stay on the existing rig. |
| Budget | 11,540 triangles, 856,828 bytes, ≤ 8 materials, no atlas textures. |
| Runtime / consumer | Lazy Fleet v1.1 GLB via src/render/fleet-glb.ts, attached by src/forklift/forklift-rigs.ts/forklift-frenzy.ts; original buildFlatbed stays as the fallback. |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint slot only is tinted for liveries. |
| Cargo grid | Existing Forklift Frenzy flatbed grid (cells × 0.5 m) and BED_TOP remain unchanged; only the visual truck is replaced. |

### `model.flatbed.stepframe` — Step-Frame Trailer 3D model (GLB)

- **Status:** `production` · **Priority:** P3 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/flatbeds/stepframe.glb` (registry path `assets/models/flatbeds/stepframe.glb`; served from the public root, 849.6 KB)
- **Purpose:** Drop-in GLB for the Step-Frame Trailer flatbed used in Forklift Frenzy; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · shipped 849.6 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/flatbeds/stepframe.glb; set path "assets/models/flatbeds/stepframe.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied SF44.glb (11,696 tris, 869,948 bytes); Forklift Frenzy flatbed + procedural fallback.
- **Creative direction:** Bright stylised step-frame trailer matching the in-game rig: cab #e3405a, body #3d4fa5, open cargo deck 7 × 6 × 20 cells, no tail lift. Keep the deck clear for cargo, separate wheels and cab, toy-like proportions; no baked ground or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json SF44; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `3d`, `model`, `vehicle`, `flatbed`, `glb`, `stepframe`, `fleet-v1.1`

**3D contract — `model.flatbed.stepframe`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 SF44: 11,696 triangles, 869,948 bytes. Source metre-scale deck zone: centre (0, 0.16199999999999992, -0.10499999999999998), 2.298 × 2.6999999999999997 (W × L). |
| Coordinate system | glTF 2.0 right-handed, +Y up; source cabs and decks point +Z with ground y=0. Forklift Frenzy also uses cab +Z and deck centred at origin; the supplied orientation is preserved after translating the deck centre to the existing BED_TOP deck. |
| Scale | The supplied deck is translated so its centre meets the existing playable deck centre at y = BED_TOP = 1.07; the playable grid is not changed. SF44 uses its two deck zones separately. |
| Pivot | Root SF44 at ground y=0; Deck0 centre from fleet.json (0, 0.16199999999999992, -0.10499999999999998). Steering/wheel nodes are separate. |
| Origin | Source origin at ground y=0 under the chassis. Gameplay translates the deck centre to the existing deck centre (0, BED_TOP, 0), keeping the playable grid centred. |
| Animations | Supplied clips: Steer, Turn. Live wheel spin runs on local X under the supplied steer parents; the showroom spin test also exercises this; no conflicting clips are played. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | SF44 (root), SF44, Beacon1, Beacon2, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_Drive0L, Wheel_Drive0L, Steer_Drive0R, Wheel_Drive0R, Steer_Drive1L, Wheel_Drive1L, Steer_Drive1R, Wheel_Drive1R, Kingpin, Bogie0, Steer_Trailer0L, Wheel_Trailer0L, Steer_Trailer0R, Wheel_Trailer0R, Bogie1, Steer_Trailer1L, Wheel_Trailer1L, Steer_Trailer1R, Wheel_Trailer1R, Bogie2, Steer_Trailer2L, Wheel_Trailer2L, Steer_Trailer2R, Wheel_Trailer2R, Deck0, Deck1 |
| Materials | ≤ 8 PBR materials; paint recoloured by showroom colours, vertex colours preserved; rubber, glass, metallic, lights and beacon materials shared per instance. |
| Collision | No GLB mesh collider. Existing FlatbedRig root, width/length/height, loading-zone bounds and truck collision remain authoritative. |
| Attachments | No attachments on flatbeds. Existing cargo stack maths and BED_TOP stay authoritative; all six procedural flatbed rigs remain the fallback. |
| Loading points | Existing Forklift Frenzy grid and BED_TOP = 1.07 are unchanged. Deck floor zones from fleet.json are aligned to the existing deck centre; SF44 keeps its stepped decks. |
| Connection points | Steer_* → Wheel_* pairs; steering axle(s) from the supplied hierarchy; Arrow/control, spin and beacon controls remain. Chains/straps and cargo physics stay on the existing rig. |
| Budget | 11,696 triangles, 869,948 bytes, ≤ 8 materials, no atlas textures. |
| Runtime / consumer | Lazy Fleet v1.1 GLB via src/render/fleet-glb.ts, attached by src/forklift/forklift-rigs.ts/forklift-frenzy.ts; original buildFlatbed stays as the fallback. |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint slot only is tinted for liveries. |
| Cargo grid | Existing Forklift Frenzy flatbed grid (cells × 0.5 m) and BED_TOP remain unchanged; only the visual truck is replaced. |

### `model.forklift.diesel-35` — 3.5T Diesel Counterbalance 3D model (GLB)

- **Status:** `production` · **Priority:** P1 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/forklifts/diesel-35.glb` (registry path `assets/models/forklifts/diesel-35.glb`; served from the public root, 368.9 KB)
- **Purpose:** Supplied DeepSeek Fleet v1.1 D35 candidate used in the Vehicle Asset Studio. Shows the real supplied geometry without substituting it for a different class.
- **Screens:** `showroom`
- **Format / max size:** GLB · max 5.00 MB · shipped 368.9 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Already delivered by DeepSeek Fleet v1.1 — no external action required beyond optional future art revisions.
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied D35.glb (4,940 tris, 377,716 bytes); Forklift Frenzy machine + showroom; procedural fallback.
- **Creative direction:** Owner-supplied GLB; original vertex-coloured geometry retained. Procedural fallback remains for missing/corrupt/offline loads.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json D35; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `glb`, `fleet-v1.1`, `vehicle`, `forklift`

**3D contract — `model.forklift.diesel-35`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 D35: 4,940 triangles, 377,716 bytes. Metre-scale source envelope is recorded in fleet.json; forklift proportions are supplied by the fleet art, not the old procedural envelope. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward (forks and cab point +Z); ground at y=0. Showroom uses the supplied axes; gameplay keeps the machine facing +Z. |
| Scale | Showroom uses source metre scale. Gameplay keeps the existing arcade physics, steering and collision rules; the fork contact surface is calibrated from ForkSocket to existing pickup and BED_TOP values. |
| Pivot | Root D35 at ground y=0 under the chassis; ForkSocket is the visual anchor at (0, 0.175, ~2.1). |
| Origin | Source origin (0, 0, 0) = ground contact under the chassis centre. Wheel pivots carry local X spin; steering parents rotate about Y. |
| Animations | Supplied clips: Steer, Tilt, Operate, Shift (rest at 0/3.2 s, illustrative mid-pose at 1.6 s). Live controls drive the named pivots directly; demo clips never play over active gameplay. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | D35 (root), D35, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_BackL, Wheel_BackL, Steer_BackR, Wheel_BackR, Beacon9, MastTilt, SlideRails, Carriage, SideShift, Tines, ForkSocket |
| Materials | ≤ 8 PBR materials. Paint material is recoloured for showroom liveries; vertex colours and all non-paint materials are preserved. |
| Collision | No GLB mesh collider. Existing arcade bounds, truck hit boxes, fork pickup rules and wheelbase handling are unchanged; procedural rig is the fallback. |
| Attachments | Original attachments and work-light controls are retained. ForkSocket anchors pallet forks/carried cargo; Tines/ForkFrame and AttachmentTilt are kept as separate visual nodes. |
| Loading points | Pickup thresholds and BED_TOP = 1.07 are unchanged. ForkSocket and Carriage are the fork-contact reference used to calibrate the visual anchor. |
| Connection points | Steer_* parents carry Wheel_* spin about local X; MastTilt → SlideRails → Carriage → SideShift → Tines (forklifts); BoomElevation → Extension_* → AttachmentTilt → ForkFrame (telehandlers). |
| Budget | 4,940 triangles, 377,716 bytes, ≤ 8 materials, no atlas textures — within the replacement budget. |
| Runtime / consumer | Lazy Fleet v1.1 GLB through src/render/fleet-glb.ts; procedural fallback remains in src/forklift/forklift-rigs.ts for active gameplay. |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint is a separate material slot. No baked ground. |
| Cargo grid | No cargo grid on a machine. Existing Forklift Frenzy pickup/release thresholds, BED_TOP and machine physics are unchanged. |

### `model.forklift.heavy-5t` — 5T Heavy Counterbalance 3D model (GLB)

- **Status:** `production` · **Priority:** P1 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/forklifts/heavy-5t.glb` (registry path `assets/models/forklifts/heavy-5t.glb`; served from the public root, 380.1 KB)
- **Purpose:** Supplied DeepSeek Fleet v1.1 H50 candidate used in the Vehicle Asset Studio. Shows the real supplied geometry without substituting it for a different class.
- **Screens:** `showroom`
- **Format / max size:** GLB · max 5.00 MB · shipped 380.1 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Already delivered by DeepSeek Fleet v1.1 — no external action required beyond optional future art revisions.
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied H50.glb (5,124 tris, 389,268 bytes); Forklift Frenzy machine + showroom; procedural fallback.
- **Creative direction:** Owner-supplied GLB; original vertex-coloured geometry retained. Procedural fallback remains for missing/corrupt/offline loads.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json H50; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `glb`, `fleet-v1.1`, `vehicle`, `forklift`

**3D contract — `model.forklift.heavy-5t`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 H50: 5,124 triangles, 389,268 bytes. Metre-scale source envelope is recorded in fleet.json; forklift proportions are supplied by the fleet art, not the old procedural envelope. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward (forks and cab point +Z); ground at y=0. Showroom uses the supplied axes; gameplay keeps the machine facing +Z. |
| Scale | Showroom uses source metre scale. Gameplay keeps the existing arcade physics, steering and collision rules; the fork contact surface is calibrated from ForkSocket to existing pickup and BED_TOP values. |
| Pivot | Root H50 at ground y=0 under the chassis; ForkSocket is the visual anchor at (0, 0.175, ~2.1). |
| Origin | Source origin (0, 0, 0) = ground contact under the chassis centre. Wheel pivots carry local X spin; steering parents rotate about Y. |
| Animations | Supplied clips: Steer, Tilt, Operate, Shift (rest at 0/3.2 s, illustrative mid-pose at 1.6 s). Live controls drive the named pivots directly; demo clips never play over active gameplay. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | H50 (root), H50, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_BackL, Wheel_BackL, Steer_BackR, Wheel_BackR, Beacon9, MastTilt, SlideRails, Carriage, SideShift, Tines, ForkSocket |
| Materials | ≤ 8 PBR materials. Paint material is recoloured for showroom liveries; vertex colours and all non-paint materials are preserved. |
| Collision | No GLB mesh collider. Existing arcade bounds, truck hit boxes, fork pickup rules and wheelbase handling are unchanged; procedural rig is the fallback. |
| Attachments | Original attachments and work-light controls are retained. ForkSocket anchors pallet forks/carried cargo; Tines/ForkFrame and AttachmentTilt are kept as separate visual nodes. |
| Loading points | Pickup thresholds and BED_TOP = 1.07 are unchanged. ForkSocket and Carriage are the fork-contact reference used to calibrate the visual anchor. |
| Connection points | Steer_* parents carry Wheel_* spin about local X; MastTilt → SlideRails → Carriage → SideShift → Tines (forklifts); BoomElevation → Extension_* → AttachmentTilt → ForkFrame (telehandlers). |
| Budget | 5,124 triangles, 389,268 bytes, ≤ 8 materials, no atlas textures — within the replacement budget. |
| Runtime / consumer | Lazy Fleet v1.1 GLB through src/render/fleet-glb.ts; procedural fallback remains in src/forklift/forklift-rigs.ts for active gameplay. |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint is a separate material slot. No baked ground. |
| Cargo grid | No cargo grid on a machine. Existing Forklift Frenzy pickup/release thresholds, BED_TOP and machine physics are unchanged. |

### `model.telehandler.compact` — Compact Telehandler 3D model (GLB)

- **Status:** `production` · **Priority:** P1 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/telehandlers/compact.glb` (registry path `assets/models/telehandlers/compact.glb`; served from the public root, 390.3 KB)
- **Purpose:** Supplied DeepSeek Fleet v1.1 TC candidate used in the Vehicle Asset Studio. Shows the real supplied geometry without substituting it for a different class.
- **Screens:** `showroom`
- **Format / max size:** GLB · max 5.00 MB · shipped 390.3 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Already delivered by DeepSeek Fleet v1.1 — no external action required beyond optional future art revisions.
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied TC.glb (5,148 tris, 399,692 bytes); showroom candidate; generic gameplay slot stays disabled; procedural fallback.
- **Creative direction:** Owner-supplied GLB; original vertex-coloured geometry retained. Procedural fallback remains for missing/corrupt/offline loads.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json TC; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `glb`, `fleet-v1.1`, `vehicle`, `telehandler`

**3D contract — `model.telehandler.compact`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 TC: 5,148 triangles, 399,692 bytes. Metre-scale source envelope is recorded in fleet.json; telehandler proportions are supplied by the fleet art, not the old procedural envelope. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward (forks and cab point +Z); ground at y=0. Showroom uses the supplied axes; gameplay keeps the machine facing +Z. |
| Scale | Showroom uses source metre scale. Gameplay keeps the existing arcade physics, steering and collision rules; the fork contact surface is calibrated from ForkSocket to existing pickup and BED_TOP values. |
| Pivot | Root TC at ground y=0 under the chassis; ForkSocket is the visual anchor at (-0.16, 0.255, 2.55). |
| Origin | Source origin (0, 0, 0) = ground contact under the chassis centre. Wheel pivots carry local X spin; steering parents rotate about Y. |
| Animations | Supplied clips: Steer, Operate (rest at 0/3.2 s, illustrative mid-pose at 1.6 s). Live controls drive the named pivots directly; demo clips never play over active gameplay. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | TC (root), TC, Steer_BL, Wheel_BL, Steer_BR, Wheel_BR, Steer_FL, Wheel_FL, Steer_FR, Wheel_FR, Beacon9, BoomElevation, Extension_0, AttachmentTilt, ForkFrame, ForkSocket |
| Materials | ≤ 8 PBR materials. Paint material is recoloured for showroom liveries; vertex colours and all non-paint materials are preserved. |
| Collision | No GLB mesh collider. Existing arcade bounds, truck hit boxes, fork pickup rules and wheelbase handling are unchanged; procedural rig is the fallback. |
| Attachments | Original attachments and work-light controls are retained. ForkSocket anchors pallet forks/carried cargo; Tines/ForkFrame and AttachmentTilt are kept as separate visual nodes. |
| Loading points | Pickup thresholds and BED_TOP = 1.07 are unchanged. ForkSocket and Carriage are the fork-contact reference used to calibrate the visual anchor. |
| Connection points | Steer_* parents carry Wheel_* spin about local X; MastTilt → SlideRails → Carriage → SideShift → Tines (forklifts); BoomElevation → Extension_* → AttachmentTilt → ForkFrame (telehandlers). |
| Budget | 5,148 triangles, 399,692 bytes, ≤ 8 materials, no atlas textures — within the replacement budget. |
| Runtime / consumer | Lazy Fleet v1.1 GLB through src/render/fleet-glb.ts; procedural fallback remains in src/forklift/forklift-rigs.ts and is showroom-only; generic telehandler gameplay slot stays disabled.. |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint is a separate material slot. No baked ground. |
| Cargo grid | No cargo grid on a machine. Existing Forklift Frenzy pickup/release thresholds, BED_TOP and machine physics are unchanged. |

### `model.telehandler.14m` — 14 m Telehandler 3D model (GLB)

- **Status:** `production` · **Priority:** P1 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/telehandlers/tele-14m.glb` (registry path `assets/models/telehandlers/tele-14m.glb`; served from the public root, 419.4 KB)
- **Purpose:** Supplied DeepSeek Fleet v1.1 T14 candidate used in the Vehicle Asset Studio. Shows the real supplied geometry without substituting it for a different class.
- **Screens:** `showroom`
- **Format / max size:** GLB · max 5.00 MB · shipped 419.4 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Already delivered by DeepSeek Fleet v1.1 — no external action required beyond optional future art revisions.
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied T14.glb (5,444 tris, 429,496 bytes); showroom candidate; generic gameplay slot stays disabled; procedural fallback.
- **Creative direction:** Owner-supplied GLB; original vertex-coloured geometry retained. Procedural fallback remains for missing/corrupt/offline loads.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json T14; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `glb`, `fleet-v1.1`, `vehicle`, `telehandler`

**3D contract — `model.telehandler.14m`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 T14: 5,444 triangles, 429,496 bytes. Metre-scale source envelope is recorded in fleet.json; telehandler proportions are supplied by the fleet art, not the old procedural envelope. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward (forks and cab point +Z); ground at y=0. Showroom uses the supplied axes; gameplay keeps the machine facing +Z. |
| Scale | Showroom uses source metre scale. Gameplay keeps the existing arcade physics, steering and collision rules; the fork contact surface is calibrated from ForkSocket to existing pickup and BED_TOP values. |
| Pivot | Root T14 at ground y=0 under the chassis; ForkSocket is the visual anchor at (-0.16, 0.255, 3.44). |
| Origin | Source origin (0, 0, 0) = ground contact under the chassis centre. Wheel pivots carry local X spin; steering parents rotate about Y. |
| Animations | Supplied clips: Steer, Operate, Stabilise (rest at 0/3.2 s, illustrative mid-pose at 1.6 s). Live controls drive the named pivots directly; demo clips never play over active gameplay. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | T14 (root), T14, Steer_BL, Wheel_BL, Steer_BR, Wheel_BR, Steer_FL, Wheel_FL, Steer_FR, Wheel_FR, Beacon9, BoomElevation, Extension_0, Extension_1, Extension_2, AttachmentTilt, ForkFrame, ForkSocket, Leg-1, Pad-1, Leg1, Pad1 |
| Materials | ≤ 8 PBR materials. Paint material is recoloured for showroom liveries; vertex colours and all non-paint materials are preserved. |
| Collision | No GLB mesh collider. Existing arcade bounds, truck hit boxes, fork pickup rules and wheelbase handling are unchanged; procedural rig is the fallback. |
| Attachments | Original attachments and work-light controls are retained. ForkSocket anchors pallet forks/carried cargo; Tines/ForkFrame and AttachmentTilt are kept as separate visual nodes. |
| Loading points | Pickup thresholds and BED_TOP = 1.07 are unchanged. ForkSocket and Carriage are the fork-contact reference used to calibrate the visual anchor. |
| Connection points | Steer_* parents carry Wheel_* spin about local X; MastTilt → SlideRails → Carriage → SideShift → Tines (forklifts); BoomElevation → Extension_* → AttachmentTilt → ForkFrame (telehandlers). |
| Budget | 5,444 triangles, 429,496 bytes, ≤ 8 materials, no atlas textures — within the replacement budget. |
| Runtime / consumer | Lazy Fleet v1.1 GLB through src/render/fleet-glb.ts; procedural fallback remains in src/forklift/forklift-rigs.ts and is showroom-only; generic telehandler gameplay slot stays disabled.. |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint is a separate material slot. No baked ground. |
| Cargo grid | No cargo grid on a machine. Existing Forklift Frenzy pickup/release thresholds, BED_TOP and machine physics are unchanged. |

### `model.vehicle.curtainsider44` — 44T Curtainsider 3D model (GLB)

- **Status:** `production` · **Priority:** P1 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/vehicles/curtainsider44.glb` (registry path `assets/models/vehicles/curtainsider44.glb`; served from the public root, 1.09 MB)
- **Purpose:** Supplied DeepSeek Fleet v1.1 CS44 candidate used in the Vehicle Asset Studio. Shows the real supplied geometry without substituting it for a different class.
- **Screens:** `showroom`
- **Format / max size:** GLB · max 6.00 MB · shipped 1.09 MB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Already delivered by DeepSeek Fleet v1.1 — no external action required beyond optional future art revisions.
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied CS44.glb (13,932 tris, 1,143,300 bytes); career gameplay fit + procedural fallback.
- **Creative direction:** Owner-supplied GLB; original vertex-coloured geometry retained. Procedural fallback remains for missing/corrupt/offline loads.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json CS44; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `glb`, `fleet-v1.1`, `vehicle`, `enclosed`

**3D contract — `model.vehicle.curtainsider44`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 CS44: 13,932 triangles, 1,143,300 bytes. Metre-scale source envelope; deck zone 2.298 × 12.370000000000001 (W × L). |
| Coordinate system | glTF 2.0 right-handed, +Y up; source cab/front is +Z. Career gameplay rotates the supplied enclosed truck 180° about Y so the cab is at −Z and rear doors open at +Z, matching the existing vehicle bay. |
| Scale | Career gameplay fits the enclosed GLB to the unchanged playable bay: art is scaled from its deck zone and interior height; the bay grid is never distorted. Source metre scale is used directly in the showroom. |
| Pivot | Root CS44 at source ground y=0; Deck0 from fleet.json; Roof, Wall*, Door* and TailLift nodes remain separate for cutaway and transport poses. |
| Origin | Career bay origin is the front-left cargo floor corner (0, 0, 0) of the unchanged internal grid; rear doors are at +Z (z = D). Source deck corners are mapped to that bay. |
| Animations | Supplied clips: Steer, Turn, Operate (0/1.6/3.2 s illustrative rest→demo→rest). Live gameplay drives wheel spin, doors, roof cutaway and tail lift from existing VehicleRig state; demo clips do not run over gameplay. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | CS44 (root), CS44, Beacon1, Beacon2, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_Drive0L, Wheel_Drive0L, Steer_Drive0R, Wheel_Drive0R, Steer_Drive1L, Wheel_Drive1L, Steer_Drive1R, Wheel_Drive1R, Kingpin, Bogie0, Steer_Trailer0L, Wheel_Trailer0L, Steer_Trailer0R, Wheel_Trailer0R, Bogie1, Steer_Trailer1L, Wheel_Trailer1L, Steer_Trailer1R, Wheel_Trailer1R, Bogie2, Steer_Trailer2L, Wheel_Trailer2L, Steer_Trailer2R, Wheel_Trailer2R, Deck0, Roof, Curtain_-1_00, Curtain_-1_01, Curtain_-1_02, Curtain_-1_03, Curtain_-1_04, Curtain_-1_05, Curtain_-1_06, Curtain_-1_07, Curtain_-1_08, Curtain_-1_09, Curtain_-1_10, Curtain_-1_11, Curtain_-1_12, Curtain_-1_13, Curtain_-1_14, Curtain_-1_15, Curtain_-1_16, Curtain_-1_17, Post_-1_1, Post_-1_2, Post_-1_3, Curtain_1_00, Curtain_1_01, Curtain_1_02, Curtain_1_03, Curtain_1_04, Curtain_1_05, Curtain_1_06, Curtain_1_07, Curtain_1_08, Curtain_1_09, Curtain_1_10, Curtain_1_11, Curtain_1_12, Curtain_1_13, Curtain_1_14, Curtain_1_15, Curtain_1_16, Curtain_1_17, Post_1_1, Post_1_2, Post_1_3, Door-1, Door1 |
| Materials | ≤ 8 PBR materials; paint recoloured for showroom colours, vertex colours preserved; vertex-coloured trim/glass/rubber/metal are not replaced. |
| Collision | No GLB mesh collider. Existing grid-based cargo legality, floor pick, bounds and VehicleRig geometry remain authoritative. Roof is hidden for the cutaway, not removed from the asset. |
| Attachments | No gameplay attachments. Cutaway hides Roof while loading so cargo remains visible; closed doors never obscure gameplay; tail lift is stowed for transport and shown for loading. PV35 sliding side door/Wall nodes remain separate. |
| Loading points | Existing internal cargo grid is unchanged: 5 × 6 × 15 (W × H × D). Pickup floor, collision grid and payload rules are untouched. |
| Connection points | Steer_* → Wheel_* pairs; Doors, Roof, Wall*, TailLift/LiftHinge and PV35 Slider; wheel spin is local X. VehicleRig door/camera-side/lift/wheel API remains authoritative. |
| Budget | 13,932 triangles, 1,143,300 bytes, ≤ 8 materials, no atlas textures. |
| Runtime / consumer | Lazy Fleet v1.1 GLB through src/render/fleet-glb.ts, attached as a visual overlay in src/render/vehicle-model.ts; the procedural VehicleRig stays as the fallback (and for showroom entries without a substitute). |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint slot only is tinted; glass/trim/rubber/metallic/lights remain supplied. |
| Cargo grid | Internal grid is unchanged: 5 × 6 × 15 (W × H × D). Do not distort the playable bay to match art; cargo and collision rules remain grid-based. |

### `model.vehicle.crane26` — 26T Flatbed + Loader Crane 3D model (GLB)

- **Status:** `production` · **Priority:** P1 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/vehicles/crane26.glb` (registry path `assets/models/vehicles/crane26.glb`; served from the public root, 600.1 KB)
- **Purpose:** Supplied DeepSeek Fleet v1.1 LC26 candidate used in the Vehicle Asset Studio. Shows the real supplied geometry without substituting it for a different class.
- **Screens:** `showroom`
- **Format / max size:** GLB · max 6.00 MB · shipped 600.1 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Already delivered by DeepSeek Fleet v1.1 — no external action required beyond optional future art revisions.
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied LC26.glb (7,928 tris, 614,484 bytes); Forklift Frenzy flatbed + procedural fallback.
- **Creative direction:** Owner-supplied GLB; original vertex-coloured geometry retained. Procedural fallback remains for missing/corrupt/offline loads.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json LC26; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `glb`, `fleet-v1.1`, `vehicle`, `flatbed`

**3D contract — `model.vehicle.crane26`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 LC26: 7,928 triangles, 614,484 bytes. Source metre-scale deck zone: centre (0, 1.18, -4.886), 2.298 × 6.69 (W × L). |
| Coordinate system | glTF 2.0 right-handed, +Y up; source cabs and decks point +Z with ground y=0. Forklift Frenzy also uses cab +Z and deck centred at origin; the supplied orientation is preserved after translating the deck centre to the existing BED_TOP deck. |
| Scale | The supplied deck is translated so its centre meets the existing playable deck centre at y = BED_TOP = 1.07; the playable grid is not changed. SF44 uses its two deck zones separately. |
| Pivot | Root LC26 at ground y=0; Deck0 centre from fleet.json (0, 1.18, -4.886). Steering/wheel nodes are separate. |
| Origin | Source origin at ground y=0 under the chassis. Gameplay translates the deck centre to the existing deck centre (0, BED_TOP, 0), keeping the playable grid centred. |
| Animations | Supplied clips: Steer, Operate, Stabilise. Live wheel spin runs on local X under the supplied steer parents; the showroom spin test also exercises this; no conflicting clips are played. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | LC26 (root), LC26, Beacon1, Beacon2, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_Drive0L, Wheel_Drive0L, Steer_Drive0R, Wheel_Drive0R, Steer_Drive1L, Wheel_Drive1L, Steer_Drive1R, Wheel_Drive1R, Slew, InnerBoom, RamA, Knuckle, RamB, Extension, Outrigger-1, Foot-1, Outrigger1, Foot1, Deck0 |
| Materials | ≤ 8 PBR materials; paint recoloured by showroom colours, vertex colours preserved; rubber, glass, metallic, lights and beacon materials shared per instance. |
| Collision | No GLB mesh collider. Existing FlatbedRig root, width/length/height, loading-zone bounds and truck collision remain authoritative. |
| Attachments | No attachments on flatbeds. Existing cargo stack maths and BED_TOP stay authoritative; all six procedural flatbed rigs remain the fallback. |
| Loading points | Existing Forklift Frenzy grid and BED_TOP = 1.07 are unchanged. Deck floor zones from fleet.json are aligned to the existing deck centre; SF44 keeps its stepped decks. |
| Connection points | Steer_* → Wheel_* pairs; steering axle(s) from the supplied hierarchy; Arrow/control, spin and beacon controls remain. Chains/straps and cargo physics stay on the existing rig. |
| Budget | 7,928 triangles, 614,484 bytes, ≤ 8 materials, no atlas textures. |
| Runtime / consumer | Lazy Fleet v1.1 GLB via src/render/fleet-glb.ts, attached by src/forklift/forklift-rigs.ts/forklift-frenzy.ts; original buildFlatbed stays as the fallback. |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint slot only is tinted for liveries. |
| Cargo grid | Existing Forklift Frenzy flatbed grid (cells × 0.5 m) and BED_TOP remain unchanged; only the visual truck is replaced. |

### `model.vehicle.box26` — 26T Box Van 3D model (GLB)

- **Status:** `production` · **Priority:** P1 · **Version:** 1.1.0
- **Location / filename:** `public/assets/models/vehicles/box26.glb` (registry path `assets/models/vehicles/box26.glb`; served from the public root, 580.8 KB)
- **Purpose:** Supplied DeepSeek Fleet v1.1 BX26 candidate used in the Vehicle Asset Studio. Shows the real supplied geometry without substituting it for a different class.
- **Screens:** `showroom`
- **Format / max size:** GLB · max 6.00 MB · shipped 580.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Already delivered by DeepSeek Fleet v1.1 — no external action required beyond optional future art revisions.
- **License:** Supplied by the project owner for LOAD OUT as the DeepSeek Fleet v1.1 package (20 December 2026). No separate licence file was included; confirm redistribution terms with the owner before external release.
- **Source:** DeepSeek Fleet v1.1 — supplied BX26.glb (7,608 tris, 594,704 bytes); career gameplay fit + procedural fallback.
- **Creative direction:** Owner-supplied GLB; original vertex-coloured geometry retained. Procedural fallback remains for missing/corrupt/offline loads.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json BX26; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.
- **Tags:** `glb`, `fleet-v1.1`, `vehicle`, `enclosed`

**3D contract — `model.vehicle.box26`**

| Field | Requirement |
|---|---|
| Physical dimensions | DeepSeek Fleet v1.1 BX26: 7,608 triangles, 594,704 bytes. Metre-scale source envelope; deck zone 2.298 × 8.06 (W × L). |
| Coordinate system | glTF 2.0 right-handed, +Y up; source cab/front is +Z. Career gameplay rotates the supplied enclosed truck 180° about Y so the cab is at −Z and rear doors open at +Z, matching the existing vehicle bay. |
| Scale | Career gameplay fits the enclosed GLB to the unchanged playable bay: art is scaled from its deck zone and interior height; the bay grid is never distorted. Source metre scale is used directly in the showroom. |
| Pivot | Root BX26 at source ground y=0; Deck0 from fleet.json; Roof, Wall*, Door* and TailLift nodes remain separate for cutaway and transport poses. |
| Origin | Career bay origin is the front-left cargo floor corner (0, 0, 0) of the unchanged internal grid; rear doors are at +Z (z = D). Source deck corners are mapped to that bay. |
| Animations | Supplied clips: Steer, Operate, Stow, Lower (0/1.6/3.2 s illustrative rest→demo→rest). Live gameplay drives wheel spin, doors, roof cutaway and tail lift from existing VehicleRig state; demo clips do not run over gameplay. |
| Bones | None — supplied rigid node hierarchy (no armature or skin). |
| Bones / nodes | BX26 (root), BX26, Beacon1, Beacon2, Steer_FrontL, Wheel_FrontL, Steer_FrontR, Wheel_FrontR, Steer_Drive0L, Wheel_Drive0L, Steer_Drive0R, Wheel_Drive0R, Steer_Drive1L, Wheel_Drive1L, Steer_Drive1R, Wheel_Drive1R, Deck0, Roof, Wall-1_0, Wall1_0, Door-1, Door1, LiftHinge, TailLift, LiftSurface |
| Materials | ≤ 8 PBR materials; paint recoloured for showroom colours, vertex colours preserved; vertex-coloured trim/glass/rubber/metal are not replaced. |
| Collision | No GLB mesh collider. Existing grid-based cargo legality, floor pick, bounds and VehicleRig geometry remain authoritative. Roof is hidden for the cutaway, not removed from the asset. |
| Attachments | No gameplay attachments. Cutaway hides Roof while loading so cargo remains visible; closed doors never obscure gameplay; tail lift is stowed for transport and shown for loading. PV35 sliding side door/Wall nodes remain separate. |
| Loading points | Existing internal cargo grid is unchanged: — (showroom candidate) (W × H × D). Pickup floor, collision grid and payload rules are untouched. |
| Connection points | Steer_* → Wheel_* pairs; Doors, Roof, Wall*, TailLift/LiftHinge and PV35 Slider; wheel spin is local X. VehicleRig door/camera-side/lift/wheel API remains authoritative. |
| Budget | 7,608 triangles, 594,704 bytes, ≤ 8 materials, no atlas textures. |
| Runtime / consumer | Lazy Fleet v1.1 GLB through src/render/fleet-glb.ts, attached as a visual overlay in src/render/vehicle-model.ts; the procedural VehicleRig stays as the fallback (and for showroom entries without a substitute). |
| Textures | No replacement atlas textures. Solid PBR materials plus vertex colours; paint slot only is tinted; glass/trim/rubber/metallic/lights remain supplied. |
| Cargo grid | Internal grid is unchanged: — (showroom candidate) (W × H × D). Do not distort the playable bay to match art; cargo and collision rules remain grid-based. |

### `model.vehicle.plant-lowloader-kit` — Plant transporter kit for SF44

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/site-service-kit/models/plant-lowloader-kit.glb` (registry path `assets/site-service-kit/models/plant-lowloader-kit.glb`; served from the public root, 729.5 KB)
- **Purpose:** Plant delivery and collection trailer.
- **Screens:** `plant-drop`
- **Format / max size:** GLB · max 960.0 KB · shipped 729.5 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions, named moving parts and anchors. File sha256 88b19ef34a8181d62ce10267f4ef9e47e95e698a3799eed7501fa7e21bb04dd8.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT asset set 2, approval number 1. Accepted by the owner on 2026-12-26 for gameplay testing only; not accepted for release.
- **Notes:** Original ramps, deck and rigging that attach to the approved SF44 trailer. Game art only.
- **Tags:** `site-service-kit`, `plant`, `approval-1`

**3D contract — `model.vehicle.plant-lowloader-kit`**

| Field | Requirement |
|---|---|
| Physical dimensions | 2.57 × 3.028 × 12.8214 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Fitting: place at its host node, not on the ground: Kingpin. |
| Origin | Origin of the host node. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Ramp_L, Toe_L, RampRam_L_Rod, RampRam_L_Barrel, RampLatch_L, RearLeg_L, Ramp_R, Toe_R, RampRam_R_Rod, RampRam_R_Barrel, RampLatch_R, RearLeg_R, Ramp_Neck, Winch_Drum, Locker_L, Locker_R |
| Materials | Solid and small-texture PBR materials; see metadata. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | Anchor_RampRam_L_Tip, Anchor_RampRam_L_Base, Anchor_RampRam_R_Tip, Anchor_RampRam_R_Base, Anchor_WinchLine |
| Loading points | Tie_L01, Tie_L02, Tie_L03, Tie_L04, Tie_L05, Tie_L06, Tie_L07, Tie_L08, Tie_L09, Tie_L10, Tie_L11, Tie_L12 |
| Connection points | Anchor_CrewRampL, Anchor_CrewRampR, Anchor_Banksman, Anchor_CrewTieL, Anchor_CrewTieR |
| Budget | 20950 triangles, 37 draw calls, 747044 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.vehicle.f25-gas-kit` — F25 forklift, gas powered

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/site-service-kit/models/f25-gas-kit.glb` (registry path `assets/site-service-kit/models/f25-gas-kit.glb`; served from the public root, 155.1 KB)
- **Purpose:** Gas version of the standard counterbalance.
- **Screens:** `plant-drop`
- **Format / max size:** GLB · max 256.0 KB · shipped 155.1 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions, named moving parts and anchors. File sha256 286ecddbf380f15e1877fd89c2a179a56202ed2b96d24c2815d75f67b0d6eb67.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT asset set 2, approval number 3. Accepted by the owner on 2026-12-26 for gameplay testing only; not accepted for release.
- **Notes:** Approved F25 counterbalance with a rear gas cylinder on a swing-out cradle. Driving, mast, tilt and side-shift stay exactly as they are. Game art only.
- **Tags:** `site-service-kit`, `plant`, `approval-3`

**3D contract — `model.vehicle.f25-gas-kit`**

| Field | Requirement |
|---|---|
| Physical dimensions | 0.918 × 0.4215 × 0.391 m (width × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Fitting: place at its host node, not on the ground: F25. |
| Origin | Origin of the host node. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Cradle_Swing |
| Materials | Solid and small-texture PBR materials; see metadata. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | Anchor_CylinderSeat |
| Connection points | Anchor_CrewExchange |
| Budget | 3840 triangles, 11 draw calls, 158780 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.vehicle.truck-forklift` — Truck-mounted forklift

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/site-service-kit/models/truck-forklift.glb` (registry path `assets/site-service-kit/models/truck-forklift.glb`; served from the public root, 395.0 KB)
- **Purpose:** The forklift that rides on the back of the SteelShield crew's own lorry.
- **Screens:** `barrier-logistics`
- **Format / max size:** GLB · max 512.0 KB · shipped 395.0 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions, named moving parts and the lorry fittings. Rebuild with scripts/bake-truck-forklift.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-truck-forklift.py. Drawn from the general shape of the type; no maker name, badge or livery.
- **Notes:** Three wheels, mast that slides forward between low front legs, operator on the left. Hangs on the lorry by its forks. Game art only.
- **Tags:** `site-service-kit`, `barrier-logistics`, `plant`

**3D contract — `model.vehicle.truck-forklift`**

| Field | Requirement |
|---|---|
| Physical dimensions | 2.24 × 2.36 × 3.21 m (width × height × length), forks in. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | On the ground midway between the two front wheels; forks point to +Z. |
| Origin | Ground, front axle. |
| Animations | None baked. States set named joints. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | WheelFrontLeft, WheelFrontRight, SteerRear, WheelRear, MastReach, MastInner, Carriage, Forks, SteeringWheel, Beacon |
| Materials | Solid PBR materials, no textures. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | ForkSocket |
| Connection points | LorryMount (LorryPockets, LorryChains), SeatPoint |
| Budget | 10344 triangles, 29 draw calls, 404440 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.vehicle.festival-vip-saloon` — VIP saloon

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/festival-vip-saloon.glb` (registry path `assets/festival-kit/models/festival-vip-saloon.glb`; served from the public root, 323.2 KB)
- **Purpose:** Brings two VIP guests to the festival drop-off.
- **Screens:** `field-to-festival`, `creative-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 323.2 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions, named moving parts and pivots. Rebuild with scripts/bake-festival-life.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-festival-life.py. No real make, badge or logo.
- **Notes:** Original luxury saloon with dark glass and a rear door that opens at the kerb.
- **Tags:** `festival-kit`, `living-festival`, `vip`

**3D contract — `model.vehicle.festival-vip-saloon`**

| Field | Requirement |
|---|---|
| Physical dimensions | 2.23 × 1.49 × 5.40 m (width over mirrors × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, middle of the car; front points to +Z, kerb side is +X. |
| Origin | Ground, middle of the car; front points to +Z, kerb side is +X. |
| Animations | None baked. The game turns the wheels and opens the door. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Body, DoorPassenger, Wheel_FL, Wheel_FR, Wheel_BL, Wheel_BR |
| Materials | One small colour strip shared by every part; lamps glow. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | None. |
| Connection points | KerbPoint |
| Budget | 14269 triangles, 6 draw calls, 330968 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.vehicle.festival-vip-limo` — Stretch limousine

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/festival-vip-limo.glb` (registry path `assets/festival-kit/models/festival-vip-limo.glb`; served from the public root, 355.4 KB)
- **Purpose:** Brings four VIP guests to the festival drop-off.
- **Screens:** `field-to-festival`, `creative-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 355.4 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions, named moving parts and pivots. Rebuild with scripts/bake-festival-life.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-festival-life.py. No real make, badge or logo.
- **Notes:** The VIP saloon with a longer middle, sharing its lamps, wheels, doors and trim.
- **Tags:** `festival-kit`, `living-festival`, `vip`

**3D contract — `model.vehicle.festival-vip-limo`**

| Field | Requirement |
|---|---|
| Physical dimensions | 2.23 × 1.50 × 9.00 m (width over mirrors × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, middle of the car; front points to +Z, kerb side is +X. |
| Origin | Ground, middle of the car; front points to +Z, kerb side is +X. |
| Animations | None baked. The game turns the wheels and opens the door. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Body, DoorPassenger, Wheel_FL, Wheel_FR, Wheel_BL, Wheel_BR |
| Materials | One small colour strip shared by every part; lamps glow. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | None. |
| Connection points | KerbPoint |
| Budget | 15325 triangles, 6 draw calls, 363892 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.vehicle.festival-vip-minibus` — Blacked-out minibus

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/festival-kit/models/festival-vip-minibus.glb` (registry path `assets/festival-kit/models/festival-vip-minibus.glb`; served from the public root, 386.8 KB)
- **Purpose:** Brings five VIP guests to the festival drop-off.
- **Screens:** `field-to-festival`, `creative-event`
- **Format / max size:** GLB · max 512.0 KB · shipped 386.8 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions, named moving parts and pivots. Rebuild with scripts/bake-festival-life.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-festival-life.py. No real make, badge or logo.
- **Notes:** Black minibus with blacked-out windows and a sliding side door.
- **Tags:** `festival-kit`, `living-festival`, `vip`

**3D contract — `model.vehicle.festival-vip-minibus`**

| Field | Requirement |
|---|---|
| Physical dimensions | 2.55 × 2.71 × 6.31 m (width over mirrors × height × length). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, middle of the car; front points to +Z, kerb side is +X. |
| Origin | Ground, middle of the car; front points to +Z, kerb side is +X. |
| Animations | None baked. The game turns the wheels and slides the door. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Body, DoorSlide, Wheel_FL, Wheel_FR, Wheel_BL, Wheel_BR |
| Materials | One small colour strip shared by every part; lamps glow. |
| Collision | Not supplied. Use bounds; the gameplay session owns collision. |
| Attachments | None. |
| Loading points | None. |
| Connection points | KerbPoint |
| Budget | 16746 triangles, 6 draw calls, 396076 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

### `model.vehicle.dustbin-lorry` — Dustbin lorry

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/assets/cleaning-kit/models/dustbin-lorry.glb` (registry path `assets/cleaning-kit/models/dustbin-lorry.glb`; served from the public root, 685.1 KB)
- **Purpose:** Rear-loading lorry that lifts, tips and takes away the site rubbish.
- **Screens:** `rubbish-round`
- **Format / max size:** GLB · max 768.0 KB · shipped 685.1 KB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Preserve game dimensions, named moving parts and pivots. Rebuild with scripts/bake-refuse-kit.py.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned.
- **Source:** Original LOAD OUT artwork, scripts/bake-refuse-kit.py. No real make, council, badge or logo.
- **Notes:** Teal and cream lorry with an open hopper, a bin lift with hooks, a packer blade and a tailgate that swings up. Moved by src/refuse/refuse-rig.ts.
- **Tags:** `cleaning-kit`, `rubbish-round`, `lorry`

**3D contract — `model.vehicle.dustbin-lorry`**

| Field | Requirement |
|---|---|
| Physical dimensions | 3.06 × 3.49 × 9.18 m (width over mirrors × height × length); 2.50 m wide body. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. |
| Scale | 1 unit = 1 game metre. |
| Pivot | Ground, middle of the lorry; front points to +Z, kerb side is +X. |
| Origin | Ground, middle of the lorry; front points to +Z, kerb side is +X. |
| Animations | None baked. The game turns the wheels, works the lift, packer, lever and tailgate. |
| Bones | None — rigid node hierarchy. |
| Bones / nodes | Body, Cab, Steer_FrontL/R > Wheel_FrontL/R, Steer_DriveL/R > Wheel_DriveL/R, Steer_RearL/R > Wheel_RearL/R (right-hand wheels sit in a Face_ node turned half round), Tailgate > LiftArms > LiftComb > BinSocket, Tailgate > PackerCarriage > PackerBlade, LiftLever, HopperLoad, TailgateRam_L/R, TailgateRod_L/R, Beacon_CabL/R, Beacon_RearL/R |
| Materials | One small colour strip shared by every part; lamps glow. Beacon lenses have a copy of it, so they can flash. |
| Collision | Not supplied. The gameplay session owns collision. |
| Attachments | BinSocket carries a hooked big-wheeled-bin. |
| Loading points | HopperLoad shows bags lying in the hopper. |
| Connection points | BinStand, LeverPoint, CabPoint |
| Budget | 23064 triangles, 23 draw calls, 701544 bytes. |
| Runtime / consumer | Load on demand only. Never precache. |

## 10. Badges & rewards (`reward`)

| Asset ID | Display name | Status | Priority | Version | Format | Location / target |
|---|---|---|---|---|---|---|
| `reward.badge.placeholder` | Reward badge — labelled placeholder | `placeholder` | P3 | 1.0.0 | SVG | `public/assets/rewards/badge-placeholder.svg` |
| `reward.badge.achievements` | Achievement badge sheet (19 badges) | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/rewards/achievement-badges.webp` |
| `reward.badge.rank-set` | Rank insignia set (7 ranks) | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/rewards/rank-insignia.webp` |
| `reward.badge.star-set` | Star rating sprite (4 states) | `planned` | P1 | 0.0.0 | WEBP | target `public/assets/rewards/star-set.webp` |

### `reward.badge.placeholder` — Reward badge — labelled placeholder

- **Status:** `placeholder` · **Priority:** P3 · **Version:** 1.0.0
- **Location / filename:** `public/assets/rewards/badge-placeholder.svg` (registry path `assets/rewards/badge-placeholder.svg`; served from the public root, 2.4 KB)
- **Purpose:** Clearly labelled sunburst medal stand-in used as the fallback for badge and reward slots until official badge art is supplied.
- **Screens:** `results`, `achievements`, `crew-locker`, `forklift-results`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** SVG · transparency required · 256.0 KB max (shipped 2.4 KB)
- **Replacement instructions:** No replacement needed for the placeholder itself. Prefer delivering the specific badge slots (reward.badge.achievements, reward.badge.rank-set, reward.badge.star-set); this file remains their fallback. If edited in place, bump version + manifestVersion and run tests (guide §5).
- **License:** Original LOAD OUT v2.0 placeholder artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Placeholder illustration created for v2.0; explicitly labelled BADGE PLACEHOLDER on the artwork.
- **Creative direction:** This is a deliberate labelled placeholder, not final art. If the fallback itself is redesigned, keep the word PLACEHOLDER visible and stay in the gold/navy/orange house palette.
- **Notes:** Used as the manifest fallback for reward.badge.achievements and reward.badge.rank-set. Keep the PLACEHOLDER label until real art replaces those slots.
- **Tags:** `reward`, `badge`, `placeholder`, `fallback`

### `reward.badge.achievements` — Achievement badge sheet (19 badges)

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/rewards/achievement-badges.webp` (registry path `assets/rewards/achievement-badges.webp`)
- **Purpose:** Nineteen achievement badge illustrations (one per achievement: first shift, three-star, balance, no-hints, modes, mileage, star collector, livery lover, crew chief, The Gaffer and more) for the Crew locker and unlock toasts.
- **Screens:** `achievements`, `crew-locker`, `results`
- **Dimensions / aspect:** Target 1600 × 1280 px · 5:4
- **Recommended resolution:** 1600 × 1280 px
- **Format / transparency / max size:** WEBP · transparency required · 900.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1600×1280 WEBP at public/assets/rewards/achievement-badges.webp; set path "assets/rewards/achievement-badges.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Fallback:** `reward.badge.placeholder` (used when this slot is planned or its file fails to load)
- **Creative direction:** Premium die-cut medal badges in the bright house palette, 5 columns × 4 rows of 320×320 cells. One distinct symbol per achievement (star, tea mug, stopwatch, scales, target, sun, moon, crown, truck, hard hat, 100 rosette). Navy keyline, gold/orange base with accent colour per theme, soft gloss; transparent background; no baked labels. Final row has 4 badges.
- **Notes:** Falls back to the labelled placeholder badge until delivered. Reading order: left-to-right, top-to-bottom following ACHIEVEMENTS in src/game/progression.ts.
- **Tags:** `reward`, `badge`, `achievements`, `sprite-sheet`

### `reward.badge.rank-set` — Rank insignia set (7 ranks)

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/rewards/rank-insignia.webp` (registry path `assets/rewards/rank-insignia.webp`)
- **Purpose:** Seven rank insignia — Newbie, Event Crew, Experienced Crew, Forklift Driver, Crew Chief, Site Manager, The Gaffer — for the home rank strip, career and results.
- **Screens:** `home`, `career`, `results`, `crew-locker`
- **Dimensions / aspect:** Target 1792 × 256 px · 7:1
- **Recommended resolution:** 1792 × 256 px
- **Format / transparency / max size:** WEBP · transparency required · 500.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1792×256 WEBP at public/assets/rewards/rank-insignia.webp; set path "assets/rewards/rank-insignia.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Fallback:** `reward.badge.placeholder` (used when this slot is planned or its file fails to load)
- **Creative direction:** Horizontal 7:1 strip, 256×256 cells in rank order. Escalating craft and status: Newbie hi-vis patch → Event Crew lanyard → Experienced Crew tool belt → Forklift Driver forks/steering wheel → Crew Chief clipboard → Site Manager radio/blueprint → The Gaffer golden hard hat and crown. Navy keyline, shared family look, transparent background, no text.
- **Notes:** Falls back to the labelled placeholder badge until delivered. Order follows RANKS in src/game/progression.ts (index 0→6).
- **Tags:** `reward`, `badge`, `ranks`, `sprite-sheet`

### `reward.badge.star-set` — Star rating sprite (4 states)

- **Status:** `planned` · **Priority:** P1 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/rewards/star-set.webp` (registry path `assets/rewards/star-set.webp`)
- **Purpose:** Polished star icons in four states — empty, bronze (1★), silver (2★), gold (3★) — to replace the unicode ★ glyphs in results, career and the home rank strip.
- **Screens:** `results`, `career`, `home`, `forklift-hub`, `job-brief`
- **Dimensions / aspect:** Target 1024 × 256 px · 4:1
- **Recommended resolution:** 1024 × 256 px
- **Format / transparency / max size:** WEBP · transparency required · 400.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1024×256 WEBP at public/assets/rewards/star-set.webp; set path "assets/rewards/star-set.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Horizontal 4:1 strip, 256×256 cells in this order: empty (pale navy outline), bronze 1★, silver 2★, gold 3★. Chunky rounded 5-point stars with a bevel, top highlight, subtle sparkle and navy keyline; transparent background; no text. Gold must clearly out-shine bronze.
- **Notes:** No manifest fallback: while planned, assetUrl() returns a labelled data-URI placeholder so the UI never shows a broken image.
- **Tags:** `reward`, `badge`, `stars`, `sprite-sheet`

## 11. Loading artwork (`loading`)

| Asset ID | Display name | Status | Priority | Version | Format | Location / target |
|---|---|---|---|---|---|---|
| `loading.backdrop` | Boot / loading backdrop | `planned` | P1 | 0.0.0 | WEBP | target `public/assets/loading/boot-backdrop.webp` |
| `loading.truck-art` | Loading truck illustration | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/loading/truck-art.webp` |

### `loading.backdrop` — Boot / loading backdrop

- **Status:** `planned` · **Priority:** P1 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/loading/boot-backdrop.webp` (registry path `assets/loading/boot-backdrop.webp`)
- **Purpose:** Full-bleed loading image shown while the PWA boots, behind the LOAD OUT mark and the “Packing the van…” line.
- **Screens:** `boot`, `loading`
- **Dimensions / aspect:** Target 1920 × 1080 px · 16:9
- **Recommended resolution:** 1920 × 1080 px
- **Format / transparency / max size:** WEBP · transparency opaque · 500.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1920×1080 WEBP at public/assets/loading/boot-backdrop.webp; set path "assets/loading/boot-backdrop.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** A bright warehouse loading bay at golden hour: open roller door, loaded truck silhouette with crates, warm yellow bay lights against an electric-blue sky. Keep the upper-left/centre dark-ish and calm for the cream wordmark and loading text; no text, no logos, no characters. Must crop safely to 9:16 centre for phones.
- **Notes:** Mobile crop: keep the focal truck and sky inside the central 56% width.
- **Tags:** `loading`, `boot`, `backdrop`

### `loading.truck-art` — Loading truck illustration

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/loading/truck-art.webp` (registry path `assets/loading/truck-art.webp`)
- **Purpose:** Transparent illustrated truck with stacked kit to sit above the loading screen and in share/promo art.
- **Screens:** `loading`, `promo`, `share`
- **Dimensions / aspect:** Target 1600 × 900 px · 16:9
- **Recommended resolution:** 1600 × 900 px
- **Format / transparency / max size:** WEBP · transparency required · 500.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1600×900 WEBP at public/assets/loading/truck-art.webp; set path "assets/loading/truck-art.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Bright 3D-render-style loaded Luton truck with rear doors open, kit visible inside, a couple of crates and a hard hat on the tail lift, warm sun glow and a soft contact shadow. Isolated on a transparent background; no text.
- **Tags:** `loading`, `truck`, `illustration`

## 12. Environment backdrops (`environment`)

| Asset ID | Display name | Status | Priority | Version | Format | Location / target |
|---|---|---|---|---|---|---|
| `model.venue.lambden-exterior` | Lambden Palace, from the street | `production` | P2 | 2.0.0 | GLB | `public/assets/models/venues/lambden-exterior.glb` |
| `env.thumb.lambden-exterior` | Lambden Palace, from the street | `production` | P2 | 2.0.0 | PNG | `public/assets/venue-previews/lambden-exterior.png` |
| `env.backdrop.warehouse` | Event Warehouse sky backdrop | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/environment/warehouse-sky.webp` |
| `env.backdrop.london_street` | London Streets sky backdrop | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/environment/london_street-sky.webp` |
| `env.backdrop.exhibition` | Exhibition Centre sky backdrop | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/environment/exhibition-sky.webp` |
| `env.backdrop.arena` | Concert Arena sky backdrop | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/environment/arena-sky.webp` |
| `env.backdrop.stadium` | Football Stadium sky backdrop | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/environment/stadium-sky.webp` |
| `env.backdrop.festival` | Festival Field sky backdrop | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/environment/festival-sky.webp` |
| `env.backdrop.backstage` | Backstage Loading Bay sky backdrop | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/environment/backstage-sky.webp` |
| `env.backdrop.night_shift` | London Night Shift sky backdrop | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/environment/night_shift-sky.webp` |
| `env.backdrop.muddy_field` | Muddy Festival sky backdrop | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/environment/muddy_field-sky.webp` |
| `env.backdrop.christmas` | Christmas Production sky backdrop | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/environment/christmas-sky.webp` |

### `model.venue.lambden-exterior` — Lambden Palace, from the street

- **Status:** `production` · **Priority:** P2 · **Version:** 2.0.0
- **Location / filename:** `public/assets/models/venues/lambden-exterior.glb` (registry path `assets/models/venues/lambden-exterior.glb`; served from the public root, 1.08 MB)
- **Purpose:** The made-up old London theatre seen from the street, by day and at dusk.
- **Screens:** `blueprint-studio`
- **Format / max size:** GLB · max 1.53 MB · shipped 1.08 MB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Remake both files together with scripts/bake-lambden-palace.py; keep the size on the ground and never copy a real building.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned. Invented building and name.
- **Source:** Original Blender model and textures, all generated by scripts/bake-lambden-palace.py.
- **Notes:** An invented theatre: honey brick, teal tiles, a shell-shaped window and a gold lamb on the roof.
- **Tags:** `lambden-exterior`, `theatre`, `venue`

**3D contract — `model.venue.lambden-exterior`**

| Field | Requirement |
|---|---|
| Physical dimensions | 22 × 22.73 × 17.02 m in the game. |
| Coordinate system | glTF 2.0 +Y up. |
| Scale | 1 unit to 1 game metre. |
| Pivot | Ground centre. |
| Origin | Floor centre; the front faces +Z. |
| Animations | None; interactive game camera and day/dusk lights. |
| Bones | None. |
| Bones / nodes | 15 parts, one for each material. |
| Materials | 15 materials; brick, tile, slate, stone, paving and window light carry small textures. |
| Collision | Decorative preview only, no gameplay boundary or real engineering specification. |
| Attachments | None. |
| Loading points | None. |
| Connection points | None; decorative exterior. |
| Budget | Under 26,000 triangles, 15 draw primitives; 1.53 MB maximum. |
| Runtime / consumer | Lazy on-demand single-renderer scene; dispose on return to room. |

### `env.thumb.lambden-exterior` — Lambden Palace, from the street

- **Status:** `production` · **Priority:** P2 · **Version:** 2.0.0
- **Location / filename:** `public/assets/venue-previews/lambden-exterior.png` (registry path `assets/venue-previews/lambden-exterior.png`; served from the public root, 398.5 KB)
- **Purpose:** The made-up old London theatre seen from the street, by day and at dusk.
- **Screens:** `blueprint-studio`
- **Dimensions / aspect:** 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 512.0 KB max (shipped 398.5 KB)
- **Replacement instructions:** Remake both files together with scripts/bake-lambden-palace.py; keep the size on the ground and never copy a real building.
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned. Invented building and name.
- **Source:** Original Blender model and textures, all generated by scripts/bake-lambden-palace.py.
- **Notes:** An invented theatre: honey brick, teal tiles, a shell-shaped window and a gold lamb on the roof.
- **Tags:** `lambden-exterior`, `theatre`, `venue`

### `env.backdrop.warehouse` — Event Warehouse sky backdrop

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/environment/warehouse-sky.webp` (registry path `assets/environment/warehouse-sky.webp`)
- **Purpose:** Painted sky and horizon plate for Event Warehouse — Racking, roller doors and the smell of fresh flight cases.
- **Screens:** `gameplay`, `job-brief`, `home`
- **Dimensions / aspect:** Target 1920 × 1080 px · 16:9
- **Recommended resolution:** 1920 × 1080 px
- **Format / transparency / max size:** WEBP · transparency opaque · 450.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1920×1080 WEBP at public/assets/environment/warehouse-sky.webp; set path "assets/environment/warehouse-sky.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Wide sky, distant skyline and horizon matching the Event Warehouse venue: Racking, roller doors and the smell of fresh flight cases. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.
- **Tags:** `environment`, `sky`, `backdrop`, `warehouse`

### `env.backdrop.london_street` — London Streets sky backdrop

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/environment/london_street-sky.webp` (registry path `assets/environment/london_street-sky.webp`)
- **Purpose:** Painted sky and horizon plate for London Streets — Bright terraces, a red bus and a parking spot that is definitely not a loading bay.
- **Screens:** `gameplay`, `job-brief`, `home`
- **Dimensions / aspect:** Target 1920 × 1080 px · 16:9
- **Recommended resolution:** 1920 × 1080 px
- **Format / transparency / max size:** WEBP · transparency opaque · 450.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1920×1080 WEBP at public/assets/environment/london_street-sky.webp; set path "assets/environment/london_street-sky.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Wide sky, distant skyline and horizon matching the London Streets venue: Bright terraces, a red bus and a parking spot that is definitely not a loading bay. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.
- **Tags:** `environment`, `sky`, `backdrop`, `london_street`

### `env.backdrop.exhibition` — Exhibition Centre sky backdrop

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/environment/exhibition-sky.webp` (registry path `assets/environment/exhibition-sky.webp`)
- **Purpose:** Painted sky and horizon plate for Exhibition Centre — Big banners, shiny floors and a million badges on lanyards.
- **Screens:** `gameplay`, `job-brief`, `home`
- **Dimensions / aspect:** Target 1920 × 1080 px · 16:9
- **Recommended resolution:** 1920 × 1080 px
- **Format / transparency / max size:** WEBP · transparency opaque · 450.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1920×1080 WEBP at public/assets/environment/exhibition-sky.webp; set path "assets/environment/exhibition-sky.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Wide sky, distant skyline and horizon matching the Exhibition Centre venue: Big banners, shiny floors and a million badges on lanyards. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.
- **Tags:** `environment`, `sky`, `backdrop`, `exhibition`

### `env.backdrop.arena` — Concert Arena sky backdrop

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/environment/arena-sky.webp` (registry path `assets/environment/arena-sky.webp`)
- **Purpose:** Painted sky and horizon plate for Concert Arena — House lights down, stage lights up. The crowd is already humming.
- **Screens:** `gameplay`, `job-brief`, `home`
- **Dimensions / aspect:** Target 1920 × 1080 px · 16:9
- **Recommended resolution:** 1920 × 1080 px
- **Format / transparency / max size:** WEBP · transparency opaque · 450.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1920×1080 WEBP at public/assets/environment/arena-sky.webp; set path "assets/environment/arena-sky.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Wide sky, distant skyline and horizon matching the Concert Arena venue: House lights down, stage lights up. The crowd is already humming. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.
- **Tags:** `environment`, `sky`, `backdrop`, `arena`

### `env.backdrop.stadium` — Football Stadium sky backdrop

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/environment/stadium-sky.webp` (registry path `assets/environment/stadium-sky.webp`)
- **Purpose:** Painted sky and horizon plate for Football Stadium — Green pitch, tall floodlights and a matchday roar in the distance.
- **Screens:** `gameplay`, `job-brief`, `home`
- **Dimensions / aspect:** Target 1920 × 1080 px · 16:9
- **Recommended resolution:** 1920 × 1080 px
- **Format / transparency / max size:** WEBP · transparency opaque · 450.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1920×1080 WEBP at public/assets/environment/stadium-sky.webp; set path "assets/environment/stadium-sky.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Wide sky, distant skyline and horizon matching the Football Stadium venue: Green pitch, tall floodlights and a matchday roar in the distance. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.
- **Tags:** `environment`, `sky`, `backdrop`, `stadium`

### `env.backdrop.festival` — Festival Field sky backdrop

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/environment/festival-sky.webp` (registry path `assets/environment/festival-sky.webp`)
- **Purpose:** Painted sky and horizon plate for Festival Field — Marquees, bunting, distant drums. The summer is going to be a good one.
- **Screens:** `gameplay`, `job-brief`, `home`
- **Dimensions / aspect:** Target 1920 × 1080 px · 16:9
- **Recommended resolution:** 1920 × 1080 px
- **Format / transparency / max size:** WEBP · transparency opaque · 450.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1920×1080 WEBP at public/assets/environment/festival-sky.webp; set path "assets/environment/festival-sky.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Wide sky, distant skyline and horizon matching the Festival Field venue: Marquees, bunting, distant drums. The summer is going to be a good one. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.
- **Tags:** `environment`, `sky`, `backdrop`, `festival`

### `env.backdrop.backstage` — Backstage Loading Bay sky backdrop

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/environment/backstage-sky.webp` (registry path `assets/environment/backstage-sky.webp`)
- **Purpose:** Painted sky and horizon plate for Backstage Loading Bay — Concrete, cable runs and a sign that says “quiet please”. Good luck with that.
- **Screens:** `gameplay`, `job-brief`, `home`
- **Dimensions / aspect:** Target 1920 × 1080 px · 16:9
- **Recommended resolution:** 1920 × 1080 px
- **Format / transparency / max size:** WEBP · transparency opaque · 450.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1920×1080 WEBP at public/assets/environment/backstage-sky.webp; set path "assets/environment/backstage-sky.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Wide sky, distant skyline and horizon matching the Backstage Loading Bay venue: Concrete, cable runs and a sign that says “quiet please”. Good luck with that. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.
- **Tags:** `environment`, `sky`, `backdrop`, `backstage`

### `env.backdrop.night_shift` — London Night Shift sky backdrop

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/environment/night_shift-sky.webp` (registry path `assets/environment/night_shift-sky.webp`)
- **Purpose:** Painted sky and horizon plate for London Night Shift — Neon reflections, lit windows and the best parking the city ever gives you.
- **Screens:** `gameplay`, `job-brief`, `home`
- **Dimensions / aspect:** Target 1920 × 1080 px · 16:9
- **Recommended resolution:** 1920 × 1080 px
- **Format / transparency / max size:** WEBP · transparency opaque · 450.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1920×1080 WEBP at public/assets/environment/night_shift-sky.webp; set path "assets/environment/night_shift-sky.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Wide sky, distant skyline and horizon matching the London Night Shift venue: Neon reflections, lit windows and the best parking the city ever gives you. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.
- **Tags:** `environment`, `sky`, `backdrop`, `night_shift`

### `env.backdrop.muddy_field` — Muddy Festival sky backdrop

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/environment/muddy_field-sky.webp` (registry path `assets/environment/muddy_field-sky.webp`)
- **Purpose:** Painted sky and horizon plate for Muddy Festival — The show must go on. Your boots may never recover.
- **Screens:** `gameplay`, `job-brief`, `home`
- **Dimensions / aspect:** Target 1920 × 1080 px · 16:9
- **Recommended resolution:** 1920 × 1080 px
- **Format / transparency / max size:** WEBP · transparency opaque · 450.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1920×1080 WEBP at public/assets/environment/muddy_field-sky.webp; set path "assets/environment/muddy_field-sky.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Wide sky, distant skyline and horizon matching the Muddy Festival venue: The show must go on. Your boots may never recover. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.
- **Tags:** `environment`, `sky`, `backdrop`, `muddy_field`

### `env.backdrop.christmas` — Christmas Production sky backdrop

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/environment/christmas-sky.webp` (registry path `assets/environment/christmas-sky.webp`)
- **Purpose:** Painted sky and horizon plate for Christmas Production — Fairy lights, fake snow and a panto load-in with extra sparkle.
- **Screens:** `gameplay`, `job-brief`, `home`
- **Dimensions / aspect:** Target 1920 × 1080 px · 16:9
- **Recommended resolution:** 1920 × 1080 px
- **Format / transparency / max size:** WEBP · transparency opaque · 450.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1920×1080 WEBP at public/assets/environment/christmas-sky.webp; set path "assets/environment/christmas-sky.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Wide sky, distant skyline and horizon matching the Christmas Production venue: Fairy lights, fake snow and a panto load-in with extra sparkle. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.
- **Tags:** `environment`, `sky`, `backdrop`, `christmas`

## 13. Promo & social artwork (`promo`)

| Asset ID | Display name | Status | Priority | Version | Format | Location / target |
|---|---|---|---|---|---|---|
| `promo.og-image` | Open Graph / social share card | `planned` | P0 | 0.0.0 | PNG | target `public/assets/promo/og-image.png` |
| `promo.key-art` | Key art / hero illustration | `planned` | P0 | 0.0.0 | WEBP | target `public/assets/promo/key-art.webp` |
| `promo.story-card` | Vertical story / poster card | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/promo/story-card.webp` |

### `promo.og-image` — Open Graph / social share card

- **Status:** `planned` · **Priority:** P0 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/promo/og-image.png` (registry path `assets/promo/og-image.png`)
- **Purpose:** Social share / Open Graph card showing the LOAD OUT wordmark, the Gaffer and a loaded truck with the tagline “Pack it. Stack it. Strap it. Send it.”
- **Screens:** `share`, `social`, `store`
- **Dimensions / aspect:** Target 1200 × 630 px · 40:21
- **Recommended resolution:** 1200 × 630 px
- **Format / transparency / max size:** PNG · transparency opaque · 800.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1200×630 PNG at public/assets/promo/og-image.png; set path "assets/promo/og-image.png", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** 1200×630 landscape card: sunny event yard, loaded truck with crates and truss, Gaffer pointing cheerfully, LOAD OUT wordmark top-left, tagline as a small ribbon. Use the exact brand palette (electric blue #0b63f6, sunshine yellow #ffd43b, cream #fff8e7, navy #0b1e4d). Keep the key content inside the central 1000×520 safe area; no text smaller than 24 px. Deliver PNG, crisp and high contrast.
- **Tags:** `promo`, `og-image`, `social`, `share`

### `promo.key-art` — Key art / hero illustration

- **Status:** `planned` · **Priority:** P0 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/promo/key-art.webp` (registry path `assets/promo/key-art.webp`)
- **Purpose:** Master key illustration: the Gaffer directing a loaded truck in a sunlit event yard with stacked decks, flight cases and truss.
- **Screens:** `promo`, `store`, `press`, `home`
- **Dimensions / aspect:** Target 2560 × 1440 px · 16:9
- **Recommended resolution:** 2560 × 1440 px
- **Format / transparency / max size:** WEBP · transparency opaque · 1.50 MB max (not shipped yet)
- **Replacement instructions:** Supply 2560×1440 WEBP at public/assets/promo/key-art.webp; set path "assets/promo/key-art.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Premium bright 3D-illustration key art. Hero: a smiling Luton truck packed with steeldecks, flight cases and truss; the Gaffer in lime hi-vis and yellow hard hat directs from the tail lift; stacked crates, bunting and stage lighting in a sunlit festival yard. Electric blue sky, sunshine yellow highlights, orange/lime/purple accents. Composition must crop to 16:9, 9:16 and 1:1; no text in the master (the wordmark is overlaid separately).
- **Notes:** Master for promo.og-image, promo.story-card and store listings.
- **Tags:** `promo`, `key-art`, `hero`

### `promo.story-card` — Vertical story / poster card

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/promo/story-card.webp` (registry path `assets/promo/story-card.webp`)
- **Purpose:** Vertical poster for stories, Shorts covers and print flyers.
- **Screens:** `social`, `promo`
- **Dimensions / aspect:** Target 1080 × 1920 px · 9:16
- **Recommended resolution:** 1080 × 1920 px
- **Format / transparency / max size:** WEBP · transparency opaque · 900.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1080×1920 WEBP at public/assets/promo/story-card.webp; set path "assets/promo/story-card.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Portrait crop of the key art: LOAD OUT wordmark at the top, loaded truck and Gaffer in the middle, tagline “LOAD IT. STACK IT. STRAP IT. SEND IT.” near the bottom. Keep 96 px clear safe margins top/bottom and avoid critical content in the outer 12% sides. Bright sunny palette, no small text.
- **Tags:** `promo`, `story`, `poster`

## 14. Particle sprites (`particle`)

| Asset ID | Display name | Status | Priority | Version | Format | Location / target |
|---|---|---|---|---|---|---|
| `particle.confetti-atlas` | Confetti sprite atlas (4×4) | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/particles/confetti-atlas.webp` |
| `particle.dust-atlas` | Tyre dust / smoke sprite atlas (4×4) | `planned` | P3 | 0.0.0 | WEBP | target `public/assets/particles/dust-atlas.webp` |

### `particle.confetti-atlas` — Confetti sprite atlas (4×4)

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/particles/confetti-atlas.webp` (registry path `assets/particles/confetti-atlas.webp`)
- **Purpose:** 4×4 sprite sheet of confetti shapes (rectangles, streamers, stars, dots) for results and reward celebrations.
- **Screens:** `results`, `celebrations`, `reward-reveal`
- **Dimensions / aspect:** Target 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** WEBP · transparency required · 180.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 512×512 WEBP at public/assets/particles/confetti-atlas.webp; set path "assets/particles/confetti-atlas.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** 4×4 grid, 128×128 cells with 4 px transparent padding. Bright house palette (electric blue, sunshine yellow, orange, lime, purple, pink), flat-shaded with a small highlight edge, slightly varied rotation per cell. Transparent background, no text, no borders.
- **Tags:** `particle`, `confetti`, `sprite-sheet`

### `particle.dust-atlas` — Tyre dust / smoke sprite atlas (4×4)

- **Status:** `planned` · **Priority:** P3 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/particles/dust-atlas.webp` (registry path `assets/particles/dust-atlas.webp`)
- **Purpose:** Soft dust puffs for forklift drifting, braking and loading-yard atmosphere.
- **Screens:** `forklift-gameplay`
- **Dimensions / aspect:** Target 512 × 512 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** WEBP · transparency required · 120.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 512×512 WEBP at public/assets/particles/dust-atlas.webp; set path "assets/particles/dust-atlas.webp", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** 4×4 grid of soft white/cream dust puffs at varying sizes and densities, 128×128 cells with transparent background and feathered edges. Neutral grey-white so it can be tinted warm in-engine; no hard edges, no text.
- **Tags:** `particle`, `dust`, `smoke`, `sprite-sheet`

## Runtime API (for integrators)

```ts
import { assetUrl, getAsset, loadAsset, resolveAsset, overrideAsset, createAssetRegistry } from './assets';

img.src = assetUrl('brand.logo.wordmark');            // assets/brand/load-out-wordmark.svg?v=2.0.0
const meta = getAsset('character.gaffer.portrait');  // manifest entry
const resolved = resolveAsset('character.gaffer.expressions'); // { url, source, viaFallback, placeholder, ... }
const loaded = await loadAsset('model.gaffer');       // fetch -> ArrayBuffer (or custom loader)
overrideAsset('brand.logo.wordmark', 'https://cdn.example/wordmark.webp'); // session preview
```

See [ARTWORK-REPLACEMENT-GUIDE.md](./ARTWORK-REPLACEMENT-GUIDE.md) for the full workflow and [src/assets/registry.ts](../src/assets/registry.ts) for JSDoc on every method.


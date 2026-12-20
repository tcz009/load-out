# LOAD OUT v2.0 — Asset Register

> **Generated file.** Built from `public/assets/asset-manifest.json` by `scripts/generate-asset-register.ts`. Do not edit by hand: change the manifest, then run `npx tsx scripts/generate-asset-register.ts`.

- **Manifest version:** `2.0.0` · schema v1 · target game version `2.0.0` · updated 2026-12-20
- **Assets:** 113 total — 52 production, 2 fallback, 2 placeholder, 57 planned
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
- **Cache busting:** `assetUrl(id)` appends `?v=<cacheToken>`. The token defaults to the top-level `manifestVersion` (`2.0.0`). Bump `manifestVersion` whenever any shipped file changes; never reuse a version for different bytes. `data:` and `blob:` URLs are never rewritten.
- **Fallbacks:** resolution order is runtime override → primary file → `fallback` chain → generated labelled placeholder (images) / `available: false` (models). A URL that fails to load is remembered and skipped on the next call.
- **Per-asset `version`:** content revision of that entry (`0.0.0` while planned). Bump it with `manifestVersion` when the bytes change.
- **Offline / PWA:** `public/assets/**` is copied as-is and precached through Workbox `globPatterns`. `vite.config.ts` sets `ignoreURLParametersMatching: [/.*/]`, so the `?v=` query still matches the precached URL. When the first **WebP** artwork ships, add `webp` to `workbox.globPatterns` (PNG, SVG and GLB are covered today). The manifest JSON is not fetched at runtime — it is compiled into the JS bundle from `src/assets/asset-manifest.generated.ts`.

## At a glance

| Category | Assets | Production | Fallback | Placeholder | Planned | Priority mix |
|---|---:|---:|---:|---:|---:|---|
| Brand & logos (`brand`) | 3 | 0 | 2 | 0 | 1 | P0:1 P1:1 P2:1 P3:0 |
| App & UI icons (`icon`) | 7 | 6 | 0 | 0 | 1 | P0:0 P1:2 P2:4 P3:1 |
| Menu & mode cards (`menu`) | 9 | 0 | 0 | 0 | 9 | P0:0 P1:9 P2:0 P3:0 |
| Backgrounds (`background`) | 3 | 0 | 0 | 0 | 3 | P0:1 P1:0 P2:2 P3:0 |
| Controls & buttons (`control`) | 2 | 0 | 0 | 0 | 2 | P0:0 P1:0 P2:2 P3:0 |
| UI panels & frames (`ui`) | 1 | 0 | 0 | 0 | 1 | P0:0 P1:0 P2:0 P3:1 |
| Character art & Gaffer 3D (`character`) | 4 | 1 | 0 | 1 | 2 | P0:2 P1:0 P2:1 P3:1 |
| Equipment thumbnails (`equipment`) | 45 | 45 | 0 | 0 | 0 | P0:0 P1:0 P2:45 P3:0 |
| Vehicles, liveries & 3D models (`vehicle`) | 18 | 0 | 0 | 0 | 18 | P0:0 P1:3 P2:8 P3:7 |
| Badges & rewards (`reward`) | 4 | 0 | 0 | 1 | 3 | P0:0 P1:1 P2:2 P3:1 |
| Loading artwork (`loading`) | 2 | 0 | 0 | 0 | 2 | P0:0 P1:1 P2:1 P3:0 |
| Environment backdrops (`environment`) | 10 | 0 | 0 | 0 | 10 | P0:0 P1:0 P2:10 P3:0 |
| Promo & social artwork (`promo`) | 3 | 0 | 0 | 0 | 3 | P0:2 P1:0 P2:1 P3:0 |
| Particle sprites (`particle`) | 2 | 0 | 0 | 0 | 2 | P0:0 P1:0 P2:1 P3:1 |
| **Total** | **113** | **52** | **2** | **2** | **57** | P0:6 P1:17 P2:78 P3:12 |

## 3D model contracts at a glance

Full 3D contracts (physical dimensions, coordinate system, scale, pivot/origin, animations, bones/nodes, materials, collision, attachments, loading/connection points, budget, runtime) are in each model entry below.

| Asset ID | Display name | Status | Priority | File / target | Format | Budget |
|---|---|---|---|---|---|---|
| `model.gaffer` | Gaffer character model (GLB) | `production` | P3 | `src/render/gaffer-rig.glb` | GLB | Current: 121,648 triangles, 66,687 vertices, 31 nodes, 18 mesh nodes, 9 materials, 2 embedded PNG textures, 3.2 MB. Replacement target: ≤ 80k triangles, ≤ 2.5 MB, same node contract. |
| `model.vehicle.transit` | Transit Panel Van 3D model (GLB) | `planned` | P1 | target `public/assets/models/vehicles/transit.glb` | GLB | Target ≤ 120,000 triangles, ≤ 6 MB, ≤ 8 materials per GLB; keep the bay geometry open and wheels / doors / tail lift as separate nodes. |
| `model.vehicle.luton` | 3.5 Tonne Luton Van 3D model (GLB) | `planned` | P1 | target `public/assets/models/vehicles/luton.glb` | GLB | Target ≤ 120,000 triangles, ≤ 6 MB, ≤ 8 materials per GLB; keep the bay geometry open and wheels / doors / tail lift as separate nodes. |
| `model.vehicle.rigid7_5` | 7.5 Tonne Rigid Truck 3D model (GLB) | `planned` | P2 | target `public/assets/models/vehicles/rigid7_5.glb` | GLB | Target ≤ 120,000 triangles, ≤ 6 MB, ≤ 8 materials per GLB; keep the bay geometry open and wheels / doors / tail lift as separate nodes. |
| `model.vehicle.rigid18` | 18 Tonne Rigid Truck 3D model (GLB) | `planned` | P2 | target `public/assets/models/vehicles/rigid18.glb` | GLB | Target ≤ 120,000 triangles, ≤ 6 MB, ≤ 8 materials per GLB; keep the bay geometry open and wheels / doors / tail lift as separate nodes. |
| `model.vehicle.artic44` | 44 Tonne Articulated Lorry 3D model (GLB) | `planned` | P1 | target `public/assets/models/vehicles/artic44.glb` | GLB | Target ≤ 120,000 triangles, ≤ 6 MB, ≤ 8 materials per GLB; keep the bay geometry open and wheels / doors / tail lift as separate nodes. |
| `model.forklift.counterbalance` | Standard Counterbalance 3D model (GLB) | `planned` | P2 | target `public/assets/models/forklifts/counterbalance.glb` | GLB | Target ≤ 60,000 triangles, ≤ 4 MB, ≤ 8 materials per GLB; the procedural rig remains the fallback. |
| `model.forklift.compact-electric` | Compact Electric Warehouse 3D model (GLB) | `planned` | P2 | target `public/assets/models/forklifts/compact-electric.glb` | GLB | Target ≤ 60,000 triangles, ≤ 4 MB, ≤ 8 materials per GLB; the procedural rig remains the fallback. |
| `model.forklift.heavy-duty` | Heavy-Duty Counterbalance 3D model (GLB) | `planned` | P2 | target `public/assets/models/forklifts/heavy-duty.glb` | GLB | Target ≤ 60,000 triangles, ≤ 4 MB, ≤ 8 materials per GLB; the procedural rig remains the fallback. |
| `model.forklift.rough-terrain` | Rough-Terrain Forklift 3D model (GLB) | `planned` | P2 | target `public/assets/models/forklifts/rough-terrain.glb` | GLB | Target ≤ 60,000 triangles, ≤ 4 MB, ≤ 8 materials per GLB; the procedural rig remains the fallback. |
| `model.forklift.telehandler` | Telehandler 3D model (GLB) | `planned` | P2 | target `public/assets/models/forklifts/telehandler.glb` | GLB | Target ≤ 60,000 triangles, ≤ 4 MB, ≤ 8 materials per GLB; the procedural rig remains the fallback. |
| `model.flatbed.dropside35` | 3.5T Dropside 3D model (GLB) | `planned` | P3 | target `public/assets/models/flatbeds/dropside35.glb` | GLB | Target ≤ 80,000 triangles, ≤ 5 MB, ≤ 8 materials per GLB; procedural rig remains the fallback. |
| `model.flatbed.flatbed75` | 7.5T Flatbed 3D model (GLB) | `planned` | P3 | target `public/assets/models/flatbeds/flatbed75.glb` | GLB | Target ≤ 80,000 triangles, ≤ 5 MB, ≤ 8 materials per GLB; procedural rig remains the fallback. |
| `model.flatbed.rigid18` | 18T Rigid Flatbed 3D model (GLB) | `planned` | P3 | target `public/assets/models/flatbeds/rigid18.glb` | GLB | Target ≤ 80,000 triangles, ≤ 5 MB, ≤ 8 materials per GLB; procedural rig remains the fallback. |
| `model.flatbed.rigid26` | 26T Rigid Flatbed 3D model (GLB) | `planned` | P3 | target `public/assets/models/flatbeds/rigid26.glb` | GLB | Target ≤ 80,000 triangles, ≤ 5 MB, ≤ 8 materials per GLB; procedural rig remains the fallback. |
| `model.flatbed.artic44` | 44T Articulated Flatbed 3D model (GLB) | `planned` | P3 | target `public/assets/models/flatbeds/artic44.glb` | GLB | Target ≤ 80,000 triangles, ≤ 5 MB, ≤ 8 materials per GLB; procedural rig remains the fallback. |
| `model.flatbed.stepframe` | Step-Frame Trailer 3D model (GLB) | `planned` | P3 | target `public/assets/models/flatbeds/stepframe.glb` | GLB | Target ≤ 80,000 triangles, ≤ 5 MB, ≤ 8 materials per GLB; procedural rig remains the fallback. |

## 1. Brand & logos (`brand`)

| Asset ID | Display name | Status | Priority | Version | Format | Location / target |
|---|---|---|---|---|---|---|
| `brand.logo.wordmark` | LOAD OUT wordmark lockup | `fallback` | P0 | 1.0.0 | SVG | `public/assets/brand/load-out-wordmark.svg` |
| `brand.logo.mark` | LOAD OUT square mark | `fallback` | P1 | 1.0.0 | SVG | `public/assets/brand/load-out-mark.svg` |
| `brand.studio.cockney-lockup` | Cockney Entertainment studio lockup | `planned` | P2 | 0.0.0 | SVG | target `public/assets/brand/cockney-entertainment-lockup.svg` |

### `brand.logo.wordmark` — LOAD OUT wordmark lockup

- **Status:** `fallback` · **Priority:** P0 · **Version:** 1.0.0
- **Location / filename:** `public/assets/brand/load-out-wordmark.svg` (registry path `assets/brand/load-out-wordmark.svg`; served from the public root, 2.7 KB)
- **Purpose:** Primary LOAD OUT lockup: boot screen, home hero, results and social cards.
- **Screens:** `boot`, `home`, `results`, `share`, `promo`
- **Dimensions / aspect:** 960 × 300 px · 16:5
- **Recommended resolution:** 1920 × 600 px
- **Format / transparency / max size:** SVG · transparency required · 150.0 KB max (shipped 2.7 KB)
- **Replacement instructions:** Deliver a transparent 1920×600 SVG, PNG or WebP. Save over public/assets/brand/load-out-wordmark.svg (or .png/.webp), update path/format/status/version, bump manifestVersion, regenerate docs and run tests (guide §5).
- **License:** Original LOAD OUT v2.0 fallback artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Created for v2.0 as a vector fallback; not final replacement art.
- **Creative direction:** Refine the cream / sunshine-yellow / navy wordmark into premium dimensional lettering: chunky rounded forms, glossy highlight, one small crate or truck motif, unmistakable LOAD OUT reading and Cockney cheer. Transparent background, no baked scene.
- **Notes:** Vector fallback ready to use now. Text uses a system rounded font stack, so no font licence is needed. A raster supply must keep alpha.
- **Tags:** `logo`, `brand`, `wordmark`, `svg`, `fallback`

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

### `brand.studio.cockney-lockup` — Cockney Entertainment studio lockup

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/brand/cockney-entertainment-lockup.svg` (registry path `assets/brand/cockney-entertainment-lockup.svg`)
- **Purpose:** Designed Cockney Entertainment studio lockup to replace the text-only CE brand line in the menu header.
- **Screens:** `menu-header`, `boot`, `promo`
- **Dimensions / aspect:** Target 1440 × 240 px · 6:1
- **Recommended resolution:** 1440 × 240 px
- **Format / transparency / max size:** SVG · transparency required · 120.0 KB max (not shipped yet)
- **Replacement instructions:** Supply 1440×240 SVG at public/assets/brand/cockney-entertainment-lockup.svg; set path "assets/brand/cockney-entertainment-lockup.svg", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §5).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot — not supplied yet.
- **Creative direction:** Playful premium production-company stamp: CE monogram plus COCKNEY ENTERTAINMENT wordmark, navy/cream with a sunshine-yellow accent. It must sit quietly beside the LOAD OUT wordmark and never out-shout it. Vector, transparent background.
- **Tags:** `logo`, `brand`, `studio`, `cockney`

## 2. App & UI icons (`icon`)

| Asset ID | Display name | Status | Priority | Version | Format | Location / target |
|---|---|---|---|---|---|---|
| `icon.app.512` | PWA app icon 512 (master) | `production` | P1 | 1.0.0 | PNG | `public/icons/icon-512.png` |
| `icon.app.maskable-512` | PWA maskable app icon | `production` | P1 | 1.0.0 | PNG | `public/icons/icon-maskable-512.png` |
| `icon.app.180` | Apple touch icon 180 | `production` | P2 | 1.0.0 | PNG | `public/icons/icon-180.png` |
| `icon.app.192` | PWA app icon 192 | `production` | P2 | 1.0.0 | PNG | `public/icons/icon-192.png` |
| `icon.app.favicon-32` | Favicon 32 | `production` | P3 | 1.0.0 | PNG | `public/icons/favicon-32.png` |
| `icon.app.svg` | Scalable app icon SVG | `production` | P2 | 1.0.0 | SVG | `public/icons/icon.svg` |
| `icon.ui.navigation-set` | Bottom navigation icon set (4 glyphs) | `planned` | P2 | 0.0.0 | SVG | target `public/assets/ui/nav-icons.svg` |

### `icon.app.512` — PWA app icon 512 (master)

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/icons/icon-512.png` (registry path `icons/icon-512.png`; served from the public root, 109.8 KB)
- **Purpose:** Main PWA / home-screen icon; currently a 1024×1024 master registered against the 512×512 manifest slot.
- **Screens:** `install`, `home-screen`, `pwa`
- **Dimensions / aspect:** 1024 × 1024 px · 1:1
- **Recommended resolution:** 1024 × 1024 px
- **Format / transparency / max size:** PNG · transparency optional · 256.0 KB max (shipped 109.8 KB)
- **Replacement instructions:** Overwrite public/icons/icon-512.png with a 1024×1024 PNG (same filename keeps index.html and vite.config.ts PWA references valid), bump version + manifestVersion, then run tests and npm run build (guide §6).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing original LOAD OUT app icon (v1.x); file is currently 1024×1024 although the PWA manifest declares 512×512.
- **Creative direction:** Optional refresh of the existing truck-loaded-with-crates icon in the premium 3D house style: bold sunshine-yellow truck, stacked blue/orange/lime crates, electric-blue gradient tile, soft highlight. Keep it readable at 48 px; no tiny text.
- **Notes:** Keep at least 512×512. The file name stays icon-512.png so no HTML or PWA manifest edit is needed.
- **Tags:** `icon`, `pwa`, `app-icon`

### `icon.app.maskable-512` — PWA maskable app icon

- **Status:** `production` · **Priority:** P1 · **Version:** 1.0.0
- **Location / filename:** `public/icons/icon-maskable-512.png` (registry path `icons/icon-maskable-512.png`; served from the public root, 193.7 KB)
- **Purpose:** Android / Chrome adaptive (maskable) home-screen icon with full-bleed background and safe-zone content.
- **Screens:** `install`, `home-screen`, `android-adaptive`
- **Dimensions / aspect:** 1024 × 1024 px · 1:1
- **Recommended resolution:** 1024 × 1024 px
- **Format / transparency / max size:** PNG · transparency opaque · 320.0 KB max (shipped 193.7 KB)
- **Replacement instructions:** Overwrite public/icons/icon-maskable-512.png with a 1024×1024 opaque PNG, keep all key art inside the 80% safe circle, bump version + manifestVersion, run tests and npm run build (guide §6).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing original LOAD OUT maskable icon (v1.x), 1024×1024 opaque.
- **Creative direction:** Opaque electric-blue tile with the truck and stacked crates kept inside the central 80% safe circle (40% radius) so launcher masks never clip the cab or crates. No transparent pixels, no text outside the safe zone.
- **Notes:** Safe zone: circle of radius 40% of the icon width (outer 10% may be cropped). Check with Chrome DevTools → Application → Icons → “Show only the minimum safe area” or maskable.app.
- **Tags:** `icon`, `pwa`, `maskable`, `app-icon`

### `icon.app.180` — Apple touch icon 180

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/icons/icon-180.png` (registry path `icons/icon-180.png`; served from the public root, 29.7 KB)
- **Purpose:** iOS home-screen bookmark icon referenced by index.html.
- **Screens:** `install`, `ios-home-screen`
- **Dimensions / aspect:** 180 × 180 px · 1:1
- **Recommended resolution:** 180 × 180 px
- **Format / transparency / max size:** PNG · transparency opaque · 64.0 KB max (shipped 29.7 KB)
- **Replacement instructions:** Overwrite public/icons/icon-180.png at exactly 180×180 (export from the 1024 master), bump version + manifestVersion, regenerate docs and run tests + build (guide §6).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing original LOAD OUT app icon export (v1.x).
- **Creative direction:** Export at 180×180 from the refreshed 1024 master; opaque square (iOS applies its own rounded mask), no transparency needed.
- **Tags:** `icon`, `ios`, `apple-touch`

### `icon.app.192` — PWA app icon 192

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `public/icons/icon-192.png` (registry path `icons/icon-192.png`; served from the public root, 32.2 KB)
- **Purpose:** Small PWA icon declared in the web app manifest (192×192).
- **Screens:** `install`, `home-screen`, `pwa`
- **Dimensions / aspect:** 192 × 192 px · 1:1
- **Recommended resolution:** 192 × 192 px
- **Format / transparency / max size:** PNG · transparency optional · 64.0 KB max (shipped 32.2 KB)
- **Replacement instructions:** Overwrite public/icons/icon-192.png at exactly 192×192 (export from the 1024 master), bump version + manifestVersion, regenerate docs and run tests + build (guide §6).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing original LOAD OUT app icon export (v1.x).
- **Creative direction:** Export at 192×192 from the refreshed 1024 master; keep the truck silhouette and colours readable at 48 px.
- **Tags:** `icon`, `pwa`, `app-icon`

### `icon.app.favicon-32` — Favicon 32

- **Status:** `production` · **Priority:** P3 · **Version:** 1.0.0
- **Location / filename:** `public/icons/favicon-32.png` (registry path `icons/favicon-32.png`; served from the public root, 2.4 KB)
- **Purpose:** Browser tab favicon declared in index.html.
- **Screens:** `browser-tab`, `bookmark`
- **Dimensions / aspect:** 32 × 32 px · 1:1
- **Recommended resolution:** 32 × 32 px
- **Format / transparency / max size:** PNG · transparency optional · 12.0 KB max (shipped 2.4 KB)
- **Replacement instructions:** Overwrite public/icons/favicon-32.png at 32×32 (or 64×64 for a sharper source), bump version + manifestVersion, regenerate docs and run tests + build (guide §6).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing original LOAD OUT favicon (v1.x).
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
| `character.gaffer.portrait` | Gaffer portrait — labelled placeholder | `placeholder` | P0 | 1.0.0 | SVG | `public/assets/characters/gaffer-portrait-placeholder.svg` |
| `character.gaffer.expressions` | Gaffer reaction expression sheet (6 poses) | `planned` | P0 | 0.0.0 | WEBP | target `public/assets/characters/gaffer-expressions.webp` |
| `character.gaffer.fullbody` | Gaffer full-body render | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/characters/gaffer-fullbody.webp` |
| `model.gaffer` | Gaffer character model (GLB) | `production` | P3 | 1.0.0 | GLB | `src/render/gaffer-rig.glb` |

### `character.gaffer.portrait` — Gaffer portrait — labelled placeholder

- **Status:** `placeholder` · **Priority:** P0 · **Version:** 1.0.0
- **Location / filename:** `public/assets/characters/gaffer-portrait-placeholder.svg` (registry path `assets/characters/gaffer-portrait-placeholder.svg`; served from the public root, 6.5 KB)
- **Purpose:** Square Gaffer portrait card for the crew locker, dialogue panels, results and share cards. The current file is a clearly labelled placeholder illustration.
- **Screens:** `crew-locker`, `dialogue`, `results`, `showroom`, `home`
- **Dimensions / aspect:** 1024 × 1024 px · 1:1
- **Recommended resolution:** 1024 × 1024 px
- **Format / transparency / max size:** SVG · transparency optional · 512.0 KB max (shipped 6.5 KB)
- **Replacement instructions:** Deliver a 1024×1024 (2048×2048 welcome) PNG/WebP. Save as public/assets/characters/gaffer-portrait.webp, update path/format, set status "production" and version "1.0.0", bump manifestVersion, regenerate docs and run tests (guide §5).
- **License:** Original LOAD OUT v2.0 placeholder artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Placeholder illustration created for v2.0; explicitly labelled PLACEHOLDER on the artwork.
- **Creative direction:** Warm, premium 3D-render look at the Gaffer: chunky friendly head-and-shoulders, sunshine-yellow hard hat with CE badge, lime hi-vis jacket, brown moustache and rosy cheeks, bright sky-blue backdrop with soft stage-light bokeh. Keep clear space around the head; NO text or placeholder banner in the final art. Transparent background or the sky backdrop are both fine.
- **Notes:** The artwork itself says PLACEHOLDER and names this asset ID. Do not ship it as final art.
- **Tags:** `character`, `gaffer`, `portrait`, `placeholder`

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

- **Status:** `production` · **Priority:** P3 · **Version:** 1.0.0
- **Location / filename:** `src/render/gaffer-rig.glb` (registry path `src/render/gaffer-rig.glb`; bundled by Vite from source, 3.19 MB)
- **Purpose:** Animated crew chief 3D model shown beside the truck during shifts, briefings and results. GafferRig falls back to its procedural model if the GLB cannot load.
- **Screens:** `gameplay-dock`, `briefing`, `results`, `showroom`
- **Format / max size:** GLB · max 4.00 MB · shipped 3.19 MB · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** OPTIONAL polish/optimisation only. Deliver a GLB 2.0 with the same required node names, facing +Z, origin at the feet, ≤ 4 MB and ≤ 80k triangles. Replace src/render/gaffer-rig.glb, verify all required nodes exist, bump version + manifestVersion, run typecheck + tests (guide §8).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing Blender-authored Gaffer GLB (v1.x), loaded via new URL() in src/render/gaffer-model.ts.
- **Notes:** Current GLB is production and shippable. Keep the exact node names in the model spec: GafferRig looks them up by name and silently falls back if any are missing.
- **Tags:** `3d`, `model`, `gaffer`, `glb`, `character`

**3D contract — `model.gaffer`**

| Field | Requirement |
|---|---|
| Physical dimensions | 2.47 W × 3.95 H × 1.49 D game units (X −1.29…+1.18, Y +0.02…+3.97, Z −0.70…+0.79). Feet sit at y ≈ 0.02; the clipboard adds width on the −X side. |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward (the Gaffer faces +Z), −X to the character’s right. Units are stylised game units (≈ metres), following Khronos glTF 2.0 §3.4. |
| Scale | 1.0 at export (1 unit = 1 game unit). Runtime scales the root 0.78–0.95; do not bake a global scale or non-uniform node scale. |
| Pivot | Root node "gaffer" at the ground between the feet (y = 0 origin plane, x = 0 centre line). |
| Origin | World/local (0,0,0) = floor between the boots. GafferRig positions the root beside the truck at root.position.set(W + 0.85…1.5, GROUND_Y, …) and yaws it toward the camera. |
| Animations | No baked clips (0 animations, 0 skins). GafferRig animates named nodes procedurally: idle bob/breath, talk (mouth + teeth), blink (eye scale.y), wave, cheer, point, nod, shrug and head tracking. |
| Bones | None — rigid node hierarchy (no armature, no skin). |
| Bones / nodes | REQUIRED parts: gaffer (root), gaffer_body, gaffer_head, gaffer_arm_left, gaffer_arm_right, gaffer_eye_left, gaffer_eye_right, brow_left, brow_right, mouth, teeth. Supporting nodes: gaffer_clipboard_node and gaffer_clipboard_mesh under gaffer_arm_left; gaffer_badge_name; gaffer_badge_ce; eye_left_glint/iris/pupil/white and eye_right_glint/iris/pupil/white. Current file: 31 nodes, 18 meshes. |
| Materials | 9 materials: matte PBR cloth/skin/hair (roughness 0.58–0.9, metalness 0–0.08), two unlit textured materials (embedded PNG face/eye detail), and COLOR_0 vertex colours on the hi-vis/trim/hat primitives. GafferRig recolours five CREW_KITS[0] colours (#d8ff37 hi-vis, #d9e3f0 trim, #ffd52d hat, plus two darkened hi-vis/hat shades) for the five crew kits — keep those keys or update recolourGafferTemplate(). |
| Collision | None. No physics collider; the Gaffer is non-interactive scenery/character only. Do not add colliders. |
| Attachments | Clipboard: gaffer_clipboard_node under gaffer_arm_left (X ≈ −0.68…−1.29, Y ≈ 0.56…1.29, Z 0.02…0.25). Chest name badge gaffer_badge_name and hard-hat badge gaffer_badge_ce are textured quads; keep those node names and anchors. |
| Loading points | None. The Gaffer is not a cargo carrier; no snap or load points are read. |
| Connection points | None. Only the ground-root anchor at (0,0,0); the head world position is read for subtitle projection via GafferRig.getHeadWorld(). |
| Budget | Current: 121,648 triangles, 66,687 vertices, 31 nodes, 18 mesh nodes, 9 materials, 2 embedded PNG textures, 3.2 MB. Replacement target: ≤ 80k triangles, ≤ 2.5 MB, same node contract. |
| Runtime / consumer | src/render/gaffer-model.ts (GafferRig) loads new URL("./gaffer-rig.glb", import.meta.url) through GLTFLoader.parseAsync and falls back to its procedural GafferRig. Registry ID: model.gaffer; assetUrl("model.gaffer") returns the Vite-hashed URL. |
| Textures | 2 embedded PNG base-colour textures (face/eye details). No external image files, no KTX2, no Draco — plain glTF 2.0 with KHR_materials_unlit. |

## 8. Equipment thumbnails (`equipment`)

| Asset ID | Display name | Status | Priority | Version | Format | Location / target |
|---|---|---|---|---|---|---|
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
| `equipment.thumb.flight_large` | Large Flight Case thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/flight_large.png` |
| `equipment.thumb.subwoofer` | Subwoofer thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/subwoofer.png` |
| `equipment.thumb.pallet` | Timber Pallet thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/pallet.png` |
| `equipment.thumb.steeldeck_8x4` | Steeldeck 8 × 4 thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/steeldeck_8x4.png` |
| `equipment.thumb.pipe_drape` | Pipe & Drape Bundle thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/pipe_drape.png` |
| `equipment.thumb.lighting_case` | Lighting Case — Fragile thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/lighting_case.png` |
| `equipment.thumb.truss_short` | Truss — 2 m thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/truss_short.png` |
| `equipment.thumb.pedestrian_barrier` | Pedestrian Barrier thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/pedestrian_barrier.png` |
| `equipment.thumb.cable_ramp` | Cable Ramp thumbnail | `production` | P2 | 1.0.0 | PNG | `src/render/equipment-thumbs/cable_ramp.png` |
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

### `equipment.thumb.pallet` — Timber Pallet thumbnail

- **Status:** `production` · **Priority:** P2 · **Version:** 1.0.0
- **Location / filename:** `src/render/equipment-thumbs/pallet.png` (registry path `src/render/equipment-thumbs/pallet.png`; bundled by Vite from source, 15.3 KB)
- **Purpose:** Manifest chip and cargo-picker thumbnail for the Timber Pallet.
- **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Dimensions / aspect:** 160 × 160 px · 1:1
- **Recommended resolution:** 512 × 512 px
- **Format / transparency / max size:** PNG · transparency required · 200.0 KB max (shipped 15.3 KB)
- **Replacement instructions:** Supply 512×512 transparent PNG/WebP at public/assets/equipment/thumbs/pallet.png; set path to "assets/equipment/thumbs/pallet.png" and remove "bundled": true; set status "production" and bump version + manifestVersion; src/render/thumbnails.ts already reads this registry, so no code change is needed; regenerate docs + run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §7).
- **License:** Original LOAD OUT artwork © Cockney Entertainment — project-owned; not for redistribution.
- **Source:** Existing baked equipment thumbnail (v1.x), rendered from the 3D cargo model.
- **Creative direction:** Crisp isometric thumbnail of the Timber Pallet matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.
- **Tags:** `equipment`, `thumbnail`, `pallet`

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

## 9. Vehicles, liveries & 3D models (`vehicle`)

| Asset ID | Display name | Status | Priority | Version | Format | Location / target |
|---|---|---|---|---|---|---|
| `model.vehicle.transit` | Transit Panel Van 3D model (GLB) | `planned` | P1 | 0.0.0 | GLB | target `public/assets/models/vehicles/transit.glb` |
| `model.vehicle.luton` | 3.5 Tonne Luton Van 3D model (GLB) | `planned` | P1 | 0.0.0 | GLB | target `public/assets/models/vehicles/luton.glb` |
| `model.vehicle.rigid7_5` | 7.5 Tonne Rigid Truck 3D model (GLB) | `planned` | P2 | 0.0.0 | GLB | target `public/assets/models/vehicles/rigid7_5.glb` |
| `model.vehicle.rigid18` | 18 Tonne Rigid Truck 3D model (GLB) | `planned` | P2 | 0.0.0 | GLB | target `public/assets/models/vehicles/rigid18.glb` |
| `model.vehicle.artic44` | 44 Tonne Articulated Lorry 3D model (GLB) | `planned` | P1 | 0.0.0 | GLB | target `public/assets/models/vehicles/artic44.glb` |
| `vehicle.livery.atlas` | Truck livery & decal atlas | `planned` | P2 | 0.0.0 | WEBP | target `public/assets/vehicles/livery-atlas.webp` |
| `vehicle.material.atlas` | Vehicle PBR material texture set | `planned` | P3 | 0.0.0 | WEBP | target `public/assets/vehicles/vehicle-material-atlas.webp` |
| `model.forklift.counterbalance` | Standard Counterbalance 3D model (GLB) | `planned` | P2 | 0.0.0 | GLB | target `public/assets/models/forklifts/counterbalance.glb` |
| `model.forklift.compact-electric` | Compact Electric Warehouse 3D model (GLB) | `planned` | P2 | 0.0.0 | GLB | target `public/assets/models/forklifts/compact-electric.glb` |
| `model.forklift.heavy-duty` | Heavy-Duty Counterbalance 3D model (GLB) | `planned` | P2 | 0.0.0 | GLB | target `public/assets/models/forklifts/heavy-duty.glb` |
| `model.forklift.rough-terrain` | Rough-Terrain Forklift 3D model (GLB) | `planned` | P2 | 0.0.0 | GLB | target `public/assets/models/forklifts/rough-terrain.glb` |
| `model.forklift.telehandler` | Telehandler 3D model (GLB) | `planned` | P2 | 0.0.0 | GLB | target `public/assets/models/forklifts/telehandler.glb` |
| `model.flatbed.dropside35` | 3.5T Dropside 3D model (GLB) | `planned` | P3 | 0.0.0 | GLB | target `public/assets/models/flatbeds/dropside35.glb` |
| `model.flatbed.flatbed75` | 7.5T Flatbed 3D model (GLB) | `planned` | P3 | 0.0.0 | GLB | target `public/assets/models/flatbeds/flatbed75.glb` |
| `model.flatbed.rigid18` | 18T Rigid Flatbed 3D model (GLB) | `planned` | P3 | 0.0.0 | GLB | target `public/assets/models/flatbeds/rigid18.glb` |
| `model.flatbed.rigid26` | 26T Rigid Flatbed 3D model (GLB) | `planned` | P3 | 0.0.0 | GLB | target `public/assets/models/flatbeds/rigid26.glb` |
| `model.flatbed.artic44` | 44T Articulated Flatbed 3D model (GLB) | `planned` | P3 | 0.0.0 | GLB | target `public/assets/models/flatbeds/artic44.glb` |
| `model.flatbed.stepframe` | Step-Frame Trailer 3D model (GLB) | `planned` | P3 | 0.0.0 | GLB | target `public/assets/models/flatbeds/stepframe.glb` |

### `model.vehicle.transit` — Transit Panel Van 3D model (GLB)

- **Status:** `planned` · **Priority:** P1 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/models/vehicles/transit.glb` (registry path `assets/models/vehicles/transit.glb`)
- **Purpose:** High-fidelity drop-in GLB for the Transit Panel Van (“Little Legend”). Replaces the procedural VehicleRig in the showroom and, once signed off, in gameplay; the procedural rig stays as fallback.
- **Screens:** `gameplay`, `showroom`, `job-brief`, `home`, `results`
- **Format / max size:** GLB · max 6.00 MB · not shipped yet · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/vehicles/transit.glb; set path "assets/models/vehicles/transit.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot; the procedural VehicleRig in src/render/vehicle-model.ts remains the fallback.
- **Creative direction:** Bright stylised 3D truck matching the in-game Transit: panel van cab, cab colour #eff7ff, stripe #ffd42e, cargo bay 4 × 4 × 5 units (W × H × D), no tail lift, door decal “LOAD OUT · CREW 01”, 6 unlockable liveries. Keep the cargo bay open so cargo and straps stay visible; separate door leaves, wheels and tail lift as named nodes. Toy-like proportions, clean bevels, sunny studio feel; no baked ground or road.
- **Notes:** Procedural reference: src/render/vehicle-model.ts (VehicleRig), cargo grid 4 × 4 × 5. No GLB is shipped for this vehicle yet.
- **Tags:** `3d`, `model`, `vehicle`, `glb`, `truck`, `transit`

**3D contract — `model.vehicle.transit`**

| Field | Requirement |
|---|---|
| Physical dimensions | Cargo bay 4 × 4 × 5 units (W × H × D). Overall with cab, wheels and tail lift ≈ 7.5 L × 4.6 W × 5.3 H units. 1 unit = 1 cargo cell (≈ 0.5 m of real kit). |
| Coordinate system | glTF 2.0 right-handed, +Y up. Cargo bay spans x 0…4, y 0…4, z 0…5; rear doors are at +Z (z = 5) and the cab projects toward −Z. Origin at the front-left corner of the cargo floor. |
| Scale | 1.0 at export; 1 unit = 1 cargo cell. Do not bake a global scale. Keep the bay exactly 4 × 4 × 5 units so CargoState cell positions and cargo models still line up. |
| Pivot | Root node "vehicle-transit" pivots at the cargo-floor front-left corner (0, 0, 0). |
| Origin | (0, 0, 0) = top of the cargo floor at the front-left corner. Ground/road sits at y ≈ −1.1 (GROUND_Y); rear threshold at z = 5. |
| Animations | No baked clips required. VehicleRig animates procedural nodes: wheel spin (rig.wheels), rear door leaves (vehicle-door-left / vehicle-door-right, 0 → 1.93 rad), no tail lift on this vehicle, departure roof. Keep those nodes separate and their pivots at the hinges/mounts. |
| Bones | None — rigid node hierarchy (no armature or skin). |
| Bones / nodes | Required: vehicle-transit (root), vehicle-body, vehicle-cab, vehicle-departure-roof, vehicle-wall--1, vehicle-wall-1, vehicle-door-left, vehicle-door-right. Wheels are separate spinning groups exposed through rig.wheels. |
| Materials | Stylised PBR: painted cab (#eff7ff), accent stripe (#ffd42e), dark tyres, light metal trim, blue-tinted glass, warm lamps. Six unlockable liveries (lime, tangerine, grape, sunshine, ocean, santa) recolour cab/stripe; keep paint slots tintable or expose named material slots. No baked ground or road. |
| Collision | No mesh collider. Cargo legality is grid-based in CargoState; keep the bay clear above the floor for placed cargo and do not add physics proxies. |
| Attachments | Door leaves hinge at x = 0.06 and x = 4 − 0.06, z = 5 + 0.08; no tail lift on this vehicle. |
| Loading points | Cargo grid 4 × 4 × 5 integer cells from (0, 0, 0) on the cargo floor; the rear loading aperture spans the full bay at z = 5. Cargo items are bottom-centre anchored by CargoState. |
| Connection points | Rear door hinge line at z = 5 + 0.08, x = 0.06 / 4 − 0.06; cab joins the cargo box at z = 0. Keep the bay-floor origin and rear plane (z = 5) unchanged. |
| Budget | Target ≤ 120,000 triangles, ≤ 6 MB, ≤ 8 materials per GLB; keep the bay geometry open and wheels / doors / tail lift as separate nodes. |
| Runtime / consumer | Procedural fallback: src/render/vehicle-model.ts (VehicleRig). Planned showroom/gameplay consumer reads assetUrl("model.vehicle.transit") once shipped; resolveAsset() reports available:false while planned. |
| Cargo grid | 4 × 4 × 5 cells (W × H × D); payload 900 kg; unlock level 1. |

### `model.vehicle.luton` — 3.5 Tonne Luton Van 3D model (GLB)

- **Status:** `planned` · **Priority:** P1 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/models/vehicles/luton.glb` (registry path `assets/models/vehicles/luton.glb`)
- **Purpose:** High-fidelity drop-in GLB for the 3.5 Tonne Luton Van (“The Workhorse”). Replaces the procedural VehicleRig in the showroom and, once signed off, in gameplay; the procedural rig stays as fallback.
- **Screens:** `gameplay`, `showroom`, `job-brief`, `home`, `results`
- **Format / max size:** GLB · max 6.00 MB · not shipped yet · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/vehicles/luton.glb; set path "assets/models/vehicles/luton.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot; the procedural VehicleRig in src/render/vehicle-model.ts remains the fallback.
- **Creative direction:** Bright stylised 3D truck matching the in-game Luton: Luton cab with over-cab pod, cab colour #f8fbff, stripe #ff8a1e, cargo bay 4 × 4 × 7 units (W × H × D), tail lift fitted, door decal “LOAD OUT · CREW 02”, 6 unlockable liveries. Keep the cargo bay open so cargo and straps stay visible; separate door leaves, wheels and tail lift as named nodes. Toy-like proportions, clean bevels, sunny studio feel; no baked ground or road.
- **Notes:** Procedural reference: src/render/vehicle-model.ts (VehicleRig), cargo grid 4 × 4 × 7. No GLB is shipped for this vehicle yet.
- **Tags:** `3d`, `model`, `vehicle`, `glb`, `truck`, `luton`

**3D contract — `model.vehicle.luton`**

| Field | Requirement |
|---|---|
| Physical dimensions | Cargo bay 4 × 4 × 7 units (W × H × D). Overall with cab, wheels and tail lift ≈ 9.3 L × 4.6 W × 5.2 H units. 1 unit = 1 cargo cell (≈ 0.5 m of real kit). |
| Coordinate system | glTF 2.0 right-handed, +Y up. Cargo bay spans x 0…4, y 0…4, z 0…7; rear doors are at +Z (z = 7) and the cab projects toward −Z. Origin at the front-left corner of the cargo floor. |
| Scale | 1.0 at export; 1 unit = 1 cargo cell. Do not bake a global scale. Keep the bay exactly 4 × 4 × 7 units so CargoState cell positions and cargo models still line up. |
| Pivot | Root node "vehicle-luton" pivots at the cargo-floor front-left corner (0, 0, 0). |
| Origin | (0, 0, 0) = top of the cargo floor at the front-left corner. Ground/road sits at y ≈ −1.1 (GROUND_Y); rear threshold at z = 7. |
| Animations | No baked clips required. VehicleRig animates procedural nodes: wheel spin (rig.wheels), rear door leaves (vehicle-door-left / vehicle-door-right, 0 → 1.93 rad), tail lift (vehicle-tail-lift, liftY −0.86 → liftTarget), departure roof. Keep those nodes separate and their pivots at the hinges/mounts. |
| Bones | None — rigid node hierarchy (no armature or skin). |
| Bones / nodes | Required: vehicle-luton (root), vehicle-body, vehicle-cab, vehicle-departure-roof, vehicle-wall--1, vehicle-wall-1, vehicle-door-left, vehicle-door-right, vehicle-tail-lift. Wheels are separate spinning groups exposed through rig.wheels. |
| Materials | Stylised PBR: painted cab (#f8fbff), accent stripe (#ff8a1e), dark tyres, light metal trim, blue-tinted glass, warm lamps. Six unlockable liveries (lime, tangerine, grape, sunshine, ocean, santa) recolour cab/stripe; keep paint slots tintable or expose named material slots. No baked ground or road. |
| Collision | No mesh collider. Cargo legality is grid-based in CargoState; keep the bay clear above the floor for placed cargo and do not add physics proxies. |
| Attachments | Door leaves hinge at x = 0.06 and x = 4 − 0.06, z = 7 + 0.08; tail lift mounts at z = 7 + 0.24 with the deck at y ≈ −0.86. |
| Loading points | Cargo grid 4 × 4 × 7 integer cells from (0, 0, 0) on the cargo floor; the rear loading aperture spans the full bay at z = 7; tail lift presents at y ≈ −0.86, z = 7 + 0.24. Cargo items are bottom-centre anchored by CargoState. |
| Connection points | Rear door hinge line at z = 7 + 0.08, x = 0.06 / 4 − 0.06; tail-lift mount at z = 7 + 0.24; cab joins the cargo box at z = 0. Keep the bay-floor origin and rear plane (z = 7) unchanged. |
| Budget | Target ≤ 120,000 triangles, ≤ 6 MB, ≤ 8 materials per GLB; keep the bay geometry open and wheels / doors / tail lift as separate nodes. |
| Runtime / consumer | Procedural fallback: src/render/vehicle-model.ts (VehicleRig). Planned showroom/gameplay consumer reads assetUrl("model.vehicle.luton") once shipped; resolveAsset() reports available:false while planned. |
| Cargo grid | 4 × 4 × 7 cells (W × H × D); payload 1000 kg; unlock level 9. |

### `model.vehicle.rigid7_5` — 7.5 Tonne Rigid Truck 3D model (GLB)

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/models/vehicles/rigid7_5.glb` (registry path `assets/models/vehicles/rigid7_5.glb`)
- **Purpose:** High-fidelity drop-in GLB for the 7.5 Tonne Rigid Truck (“The Big Friendly Rigid”). Replaces the procedural VehicleRig in the showroom and, once signed off, in gameplay; the procedural rig stays as fallback.
- **Screens:** `gameplay`, `showroom`, `job-brief`, `home`, `results`
- **Format / max size:** GLB · max 6.00 MB · not shipped yet · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/vehicles/rigid7_5.glb; set path "assets/models/vehicles/rigid7_5.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot; the procedural VehicleRig in src/render/vehicle-model.ts remains the fallback.
- **Creative direction:** Bright stylised 3D truck matching the in-game 7.5 Tonne: rigid cab, cab colour #ffc42e, stripe #1462f0, cargo bay 4 × 5 × 9 units (W × H × D), tail lift fitted, door decal “LOAD OUT · CREW 07”, 6 unlockable liveries. Keep the cargo bay open so cargo and straps stay visible; separate door leaves, wheels and tail lift as named nodes. Toy-like proportions, clean bevels, sunny studio feel; no baked ground or road.
- **Notes:** Procedural reference: src/render/vehicle-model.ts (VehicleRig), cargo grid 4 × 5 × 9. No GLB is shipped for this vehicle yet.
- **Tags:** `3d`, `model`, `vehicle`, `glb`, `truck`, `rigid7_5`

**3D contract — `model.vehicle.rigid7_5`**

| Field | Requirement |
|---|---|
| Physical dimensions | Cargo bay 4 × 5 × 9 units (W × H × D). Overall with cab, wheels and tail lift ≈ 11.3 L × 4.6 W × 6.2 H units. 1 unit = 1 cargo cell (≈ 0.5 m of real kit). |
| Coordinate system | glTF 2.0 right-handed, +Y up. Cargo bay spans x 0…4, y 0…5, z 0…9; rear doors are at +Z (z = 9) and the cab projects toward −Z. Origin at the front-left corner of the cargo floor. |
| Scale | 1.0 at export; 1 unit = 1 cargo cell. Do not bake a global scale. Keep the bay exactly 4 × 5 × 9 units so CargoState cell positions and cargo models still line up. |
| Pivot | Root node "vehicle-rigid7_5" pivots at the cargo-floor front-left corner (0, 0, 0). |
| Origin | (0, 0, 0) = top of the cargo floor at the front-left corner. Ground/road sits at y ≈ −1.1 (GROUND_Y); rear threshold at z = 9. |
| Animations | No baked clips required. VehicleRig animates procedural nodes: wheel spin (rig.wheels), rear door leaves (vehicle-door-left / vehicle-door-right, 0 → 1.93 rad), tail lift (vehicle-tail-lift, liftY −0.86 → liftTarget), departure roof. Keep those nodes separate and their pivots at the hinges/mounts. |
| Bones | None — rigid node hierarchy (no armature or skin). |
| Bones / nodes | Required: vehicle-rigid7_5 (root), vehicle-body, vehicle-cab, vehicle-departure-roof, vehicle-wall--1, vehicle-wall-1, vehicle-door-left, vehicle-door-right, vehicle-tail-lift. Wheels are separate spinning groups exposed through rig.wheels. |
| Materials | Stylised PBR: painted cab (#ffc42e), accent stripe (#1462f0), dark tyres, light metal trim, blue-tinted glass, warm lamps. Six unlockable liveries (lime, tangerine, grape, sunshine, ocean, santa) recolour cab/stripe; keep paint slots tintable or expose named material slots. No baked ground or road. |
| Collision | No mesh collider. Cargo legality is grid-based in CargoState; keep the bay clear above the floor for placed cargo and do not add physics proxies. |
| Attachments | Door leaves hinge at x = 0.06 and x = 4 − 0.06, z = 9 + 0.08; tail lift mounts at z = 9 + 0.24 with the deck at y ≈ −0.86. |
| Loading points | Cargo grid 4 × 5 × 9 integer cells from (0, 0, 0) on the cargo floor; the rear loading aperture spans the full bay at z = 9; tail lift presents at y ≈ −0.86, z = 9 + 0.24. Cargo items are bottom-centre anchored by CargoState. |
| Connection points | Rear door hinge line at z = 9 + 0.08, x = 0.06 / 4 − 0.06; tail-lift mount at z = 9 + 0.24; cab joins the cargo box at z = 0. Keep the bay-floor origin and rear plane (z = 9) unchanged. |
| Budget | Target ≤ 120,000 triangles, ≤ 6 MB, ≤ 8 materials per GLB; keep the bay geometry open and wheels / doors / tail lift as separate nodes. |
| Runtime / consumer | Procedural fallback: src/render/vehicle-model.ts (VehicleRig). Planned showroom/gameplay consumer reads assetUrl("model.vehicle.rigid7_5") once shipped; resolveAsset() reports available:false while planned. |
| Cargo grid | 4 × 5 × 9 cells (W × H × D); payload 3000 kg; unlock level 21. |

### `model.vehicle.rigid18` — 18 Tonne Rigid Truck 3D model (GLB)

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/models/vehicles/rigid18.glb` (registry path `assets/models/vehicles/rigid18.glb`)
- **Purpose:** High-fidelity drop-in GLB for the 18 Tonne Rigid Truck (“The Heavy Mover”). Replaces the procedural VehicleRig in the showroom and, once signed off, in gameplay; the procedural rig stays as fallback.
- **Screens:** `gameplay`, `showroom`, `job-brief`, `home`, `results`
- **Format / max size:** GLB · max 6.00 MB · not shipped yet · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/vehicles/rigid18.glb; set path "assets/models/vehicles/rigid18.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot; the procedural VehicleRig in src/render/vehicle-model.ts remains the fallback.
- **Creative direction:** Bright stylised 3D truck matching the in-game 18 Tonne: rigid cab, cab colour #f45b9d, stripe #ffe14a, cargo bay 5 × 5 × 11 units (W × H × D), tail lift fitted, door decal “LOAD OUT · CREW 18”, 6 unlockable liveries. Keep the cargo bay open so cargo and straps stay visible; separate door leaves, wheels and tail lift as named nodes. Toy-like proportions, clean bevels, sunny studio feel; no baked ground or road.
- **Notes:** Procedural reference: src/render/vehicle-model.ts (VehicleRig), cargo grid 5 × 5 × 11. No GLB is shipped for this vehicle yet.
- **Tags:** `3d`, `model`, `vehicle`, `glb`, `truck`, `rigid18`

**3D contract — `model.vehicle.rigid18`**

| Field | Requirement |
|---|---|
| Physical dimensions | Cargo bay 5 × 5 × 11 units (W × H × D). Overall with cab, wheels and tail lift ≈ 13.3 L × 5.6 W × 6.2 H units. 1 unit = 1 cargo cell (≈ 0.5 m of real kit). |
| Coordinate system | glTF 2.0 right-handed, +Y up. Cargo bay spans x 0…5, y 0…5, z 0…11; rear doors are at +Z (z = 11) and the cab projects toward −Z. Origin at the front-left corner of the cargo floor. |
| Scale | 1.0 at export; 1 unit = 1 cargo cell. Do not bake a global scale. Keep the bay exactly 5 × 5 × 11 units so CargoState cell positions and cargo models still line up. |
| Pivot | Root node "vehicle-rigid18" pivots at the cargo-floor front-left corner (0, 0, 0). |
| Origin | (0, 0, 0) = top of the cargo floor at the front-left corner. Ground/road sits at y ≈ −1.1 (GROUND_Y); rear threshold at z = 11. |
| Animations | No baked clips required. VehicleRig animates procedural nodes: wheel spin (rig.wheels), rear door leaves (vehicle-door-left / vehicle-door-right, 0 → 1.93 rad), tail lift (vehicle-tail-lift, liftY −0.86 → liftTarget), departure roof. Keep those nodes separate and their pivots at the hinges/mounts. |
| Bones | None — rigid node hierarchy (no armature or skin). |
| Bones / nodes | Required: vehicle-rigid18 (root), vehicle-body, vehicle-cab, vehicle-departure-roof, vehicle-wall--1, vehicle-wall-1, vehicle-door-left, vehicle-door-right, vehicle-tail-lift. Wheels are separate spinning groups exposed through rig.wheels. |
| Materials | Stylised PBR: painted cab (#f45b9d), accent stripe (#ffe14a), dark tyres, light metal trim, blue-tinted glass, warm lamps. Six unlockable liveries (lime, tangerine, grape, sunshine, ocean, santa) recolour cab/stripe; keep paint slots tintable or expose named material slots. No baked ground or road. |
| Collision | No mesh collider. Cargo legality is grid-based in CargoState; keep the bay clear above the floor for placed cargo and do not add physics proxies. |
| Attachments | Door leaves hinge at x = 0.06 and x = 5 − 0.06, z = 11 + 0.08; tail lift mounts at z = 11 + 0.24 with the deck at y ≈ −0.86. |
| Loading points | Cargo grid 5 × 5 × 11 integer cells from (0, 0, 0) on the cargo floor; the rear loading aperture spans the full bay at z = 11; tail lift presents at y ≈ −0.86, z = 11 + 0.24. Cargo items are bottom-centre anchored by CargoState. |
| Connection points | Rear door hinge line at z = 11 + 0.08, x = 0.06 / 5 − 0.06; tail-lift mount at z = 11 + 0.24; cab joins the cargo box at z = 0. Keep the bay-floor origin and rear plane (z = 11) unchanged. |
| Budget | Target ≤ 120,000 triangles, ≤ 6 MB, ≤ 8 materials per GLB; keep the bay geometry open and wheels / doors / tail lift as separate nodes. |
| Runtime / consumer | Procedural fallback: src/render/vehicle-model.ts (VehicleRig). Planned showroom/gameplay consumer reads assetUrl("model.vehicle.rigid18") once shipped; resolveAsset() reports available:false while planned. |
| Cargo grid | 5 × 5 × 11 cells (W × H × D); payload 8000 kg; unlock level 41. |

### `model.vehicle.artic44` — 44 Tonne Articulated Lorry 3D model (GLB)

- **Status:** `planned` · **Priority:** P1 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/models/vehicles/artic44.glb` (registry path `assets/models/vehicles/artic44.glb`)
- **Purpose:** High-fidelity drop-in GLB for the 44 Tonne Articulated Lorry (“The Festival Flagship”). Replaces the procedural VehicleRig in the showroom and, once signed off, in gameplay; the procedural rig stays as fallback.
- **Screens:** `gameplay`, `showroom`, `job-brief`, `home`, `results`
- **Format / max size:** GLB · max 6.00 MB · not shipped yet · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/vehicles/artic44.glb; set path "assets/models/vehicles/artic44.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot; the procedural VehicleRig in src/render/vehicle-model.ts remains the fallback.
- **Creative direction:** Bright stylised 3D truck matching the in-game 44 Tonne: articulated tractor unit, cab colour #7a54ff, stripe #46e07d, cargo bay 5 × 6 × 15 units (W × H × D), tail lift fitted, door decal “LOAD OUT · CREW 44”, 6 unlockable liveries. Keep the cargo bay open so cargo and straps stay visible; separate door leaves, wheels and tail lift as named nodes. Toy-like proportions, clean bevels, sunny studio feel; no baked ground or road.
- **Notes:** Procedural reference: src/render/vehicle-model.ts (VehicleRig), cargo grid 5 × 6 × 15. No GLB is shipped for this vehicle yet.
- **Tags:** `3d`, `model`, `vehicle`, `glb`, `truck`, `artic44`

**3D contract — `model.vehicle.artic44`**

| Field | Requirement |
|---|---|
| Physical dimensions | Cargo bay 5 × 6 × 15 units (W × H × D). Overall with cab, wheels and tail lift ≈ 18.3 L × 5.6 W × 7.2 H units. 1 unit = 1 cargo cell (≈ 0.5 m of real kit). |
| Coordinate system | glTF 2.0 right-handed, +Y up. Cargo bay spans x 0…5, y 0…6, z 0…15; rear doors are at +Z (z = 15) and the cab projects toward −Z. Origin at the front-left corner of the cargo floor. |
| Scale | 1.0 at export; 1 unit = 1 cargo cell. Do not bake a global scale. Keep the bay exactly 5 × 6 × 15 units so CargoState cell positions and cargo models still line up. |
| Pivot | Root node "vehicle-artic44" pivots at the cargo-floor front-left corner (0, 0, 0). |
| Origin | (0, 0, 0) = top of the cargo floor at the front-left corner. Ground/road sits at y ≈ −1.1 (GROUND_Y); rear threshold at z = 15. |
| Animations | No baked clips required. VehicleRig animates procedural nodes: wheel spin (rig.wheels), rear door leaves (vehicle-door-left / vehicle-door-right, 0 → 1.93 rad), tail lift (vehicle-tail-lift, liftY −0.86 → liftTarget), departure roof. Keep those nodes separate and their pivots at the hinges/mounts. |
| Bones | None — rigid node hierarchy (no armature or skin). |
| Bones / nodes | Required: vehicle-artic44 (root), vehicle-body, vehicle-cab, vehicle-departure-roof, vehicle-wall--1, vehicle-wall-1, vehicle-door-left, vehicle-door-right, vehicle-tail-lift. Wheels are separate spinning groups exposed through rig.wheels. |
| Materials | Stylised PBR: painted cab (#7a54ff), accent stripe (#46e07d), dark tyres, light metal trim, blue-tinted glass, warm lamps. Six unlockable liveries (lime, tangerine, grape, sunshine, ocean, santa) recolour cab/stripe; keep paint slots tintable or expose named material slots. No baked ground or road. |
| Collision | No mesh collider. Cargo legality is grid-based in CargoState; keep the bay clear above the floor for placed cargo and do not add physics proxies. |
| Attachments | Door leaves hinge at x = 0.06 and x = 5 − 0.06, z = 15 + 0.08; tail lift mounts at z = 15 + 0.24 with the deck at y ≈ −0.86; tractor–trailer gap 1.05 units at z ∈ [−1.05, 0]. |
| Loading points | Cargo grid 5 × 6 × 15 integer cells from (0, 0, 0) on the cargo floor; the rear loading aperture spans the full bay at z = 15; tail lift presents at y ≈ −0.86, z = 15 + 0.24. Cargo items are bottom-centre anchored by CargoState. |
| Connection points | Rear door hinge line at z = 15 + 0.08, x = 0.06 / 5 − 0.06; tail-lift mount at z = 15 + 0.24; artic coupling gap at z ∈ [−1.05, 0]. Keep the bay-floor origin and rear plane (z = 15) unchanged. |
| Budget | Target ≤ 120,000 triangles, ≤ 6 MB, ≤ 8 materials per GLB; keep the bay geometry open and wheels / doors / tail lift as separate nodes. |
| Runtime / consumer | Procedural fallback: src/render/vehicle-model.ts (VehicleRig). Planned showroom/gameplay consumer reads assetUrl("model.vehicle.artic44") once shipped; resolveAsset() reports available:false while planned. |
| Cargo grid | 5 × 6 × 15 cells (W × H × D); payload 24000 kg; unlock level 61. |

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

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/models/forklifts/counterbalance.glb` (registry path `assets/models/forklifts/counterbalance.glb`)
- **Purpose:** Drop-in GLB for the Standard Counterbalance in Forklift Frenzy and the Vehicle Asset Studio; the procedural rig in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · not shipped yet · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/forklifts/counterbalance.glb; set path "assets/models/forklifts/counterbalance.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot; procedural buildForklift() in src/forklift/forklift-rigs.ts remains the fallback.
- **Creative direction:** Bright, friendly stylised forklift matching the Counterbalance: body #ffb81c, accent #24335c, tall clear-view mast and rear-wheel steer. Chunky toy proportions, clean bevels, glass overhead guard, beacon; separate moving mast, carriage, forks and wheels. No baked yard or text.
- **Notes:** Procedural reference: buildForklift() in src/forklift/forklift-rigs.ts. Wheelbase 1.9, fork length 1.35, mast height 3.4, lift travel ≥ 1.6. No GLB shipped yet.
- **Tags:** `3d`, `model`, `vehicle`, `forklift`, `glb`, `counterbalance`

**3D contract — `model.forklift.counterbalance`**

| Field | Requirement |
|---|---|
| Physical dimensions | Authored to the procedural footprint: wheelbase 1.9 units, fork length 1.35 units, mast height 3.4 units; overall ≈ 4.2 L × 1.7 W × 3.4 H units (1 unit = 0.5 m cargo cell). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward (forks and mast face +Z). Origin at ground level under the chassis centre. |
| Scale | 1.0 at export; 1 unit = 1 game unit (0.5 m cargo cell). Do not bake a global scale. |
| Pivot | Root at ground level (y = 0) under the chassis centre, midway between the front and rear axles. |
| Origin | (0, 0, 0) = ground contact plane under the chassis centre. Wheel pivots sit at y = wheel radius; fork carriage rests at y ≈ 0.34 with cargo carried at BED_TOP = 1.07. |
| Animations | Procedural, not baked: wheel spin and rear-wheel steer, mast lift, carriage travel, fork tilt, side-shift, chain and hydraulic-ram motion, beacon pulse (ForkliftRig). Keep moving parts as separate nodes. |
| Bones | None — rigid node hierarchy (no armature or skin). |
| Bones / nodes | Root "forklift-counterbalance"; separate groups for wheels (pivot + spin, rear-wheel-steer flag), mastPivot, carriage, fork pair, chains and beacon. Forks must travel with the carriage; the telehandler needs a boom group instead of a fixed mast. |
| Materials | Stylised PBR: body #ffb81c, accent #24335c, dark chassis, rubber tyres, light metal mast/forks, glass guard, bright beacon. Keep body paint as a tintable material slot. |
| Collision | No mesh collider. Arcade driving and load pickup use fork-tip / load boxes; keep carriage and fork geometry aligned with the existing fork tip and BED_TOP (1.07) so snapping still works. |
| Attachments | Fork pair and carriage hang on mastPivot; telehandler pairs a telescopic boom with the same carriage; beacon sits on the overhead guard; wheels slide into the four wheel pivots. |
| Loading points | Cargo rests on the forks at BED_TOP = 1.07; fork tips project forward along +Z by forkLength units from the carriage; the carriage travels along the mast for lift. |
| Connection points | Mast base pivot at the chassis front; carriage slides on the mast; fork heels lock to the carriage; wheel pivots at ±track and ±wheelbase/2 around the origin. |
| Budget | Target ≤ 60,000 triangles, ≤ 4 MB, ≤ 8 materials per GLB; the procedural rig remains the fallback. |
| Runtime / consumer | Forklift Frenzy rig: src/forklift/forklift-rigs.ts (buildForklift). Planned slot; no GLB shipped. The showroom consumes it once delivered. |
| Drive specification | Kind counterbalance; max speed 4.1–4.8 units/s (spec in FORKLIFTS); mast height 3.4; fork length 1.35; wheelbase 1.9. |

### `model.forklift.compact-electric` — Compact Electric Warehouse 3D model (GLB)

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/models/forklifts/compact-electric.glb` (registry path `assets/models/forklifts/compact-electric.glb`)
- **Purpose:** Drop-in GLB for the Compact Electric Warehouse in Forklift Frenzy and the Vehicle Asset Studio; the procedural rig in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · not shipped yet · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/forklifts/compact-electric.glb; set path "assets/models/forklifts/compact-electric.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot; procedural buildForklift() in src/forklift/forklift-rigs.ts remains the fallback.
- **Creative direction:** Bright, friendly stylised forklift matching the Compact Electric: body #28c7a5, accent #123c4a, tall clear-view mast and rear-wheel steer. Chunky toy proportions, clean bevels, glass overhead guard, beacon; separate moving mast, carriage, forks and wheels. No baked yard or text.
- **Notes:** Procedural reference: buildForklift() in src/forklift/forklift-rigs.ts. Wheelbase 1.5, fork length 1.2, mast height 3.1, lift travel ≥ 1.6. No GLB shipped yet.
- **Tags:** `3d`, `model`, `vehicle`, `forklift`, `glb`, `compact-electric`

**3D contract — `model.forklift.compact-electric`**

| Field | Requirement |
|---|---|
| Physical dimensions | Authored to the procedural footprint: wheelbase 1.5 units, fork length 1.2 units, mast height 3.1 units; overall ≈ 3.6 L × 1.7 W × 3.1 H units (1 unit = 0.5 m cargo cell). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward (forks and mast face +Z). Origin at ground level under the chassis centre. |
| Scale | 1.0 at export; 1 unit = 1 game unit (0.5 m cargo cell). Do not bake a global scale. |
| Pivot | Root at ground level (y = 0) under the chassis centre, midway between the front and rear axles. |
| Origin | (0, 0, 0) = ground contact plane under the chassis centre. Wheel pivots sit at y = wheel radius; fork carriage rests at y ≈ 0.34 with cargo carried at BED_TOP = 1.07. |
| Animations | Procedural, not baked: wheel spin and rear-wheel steer, mast lift, carriage travel, fork tilt, side-shift, chain and hydraulic-ram motion, beacon pulse (ForkliftRig). Keep moving parts as separate nodes. |
| Bones | None — rigid node hierarchy (no armature or skin). |
| Bones / nodes | Root "forklift-compact-electric"; separate groups for wheels (pivot + spin, rear-wheel-steer flag), mastPivot, carriage, fork pair, chains and beacon. Forks must travel with the carriage; the telehandler needs a boom group instead of a fixed mast. |
| Materials | Stylised PBR: body #28c7a5, accent #123c4a, dark chassis, rubber tyres, light metal mast/forks, glass guard, bright beacon. Keep body paint as a tintable material slot. |
| Collision | No mesh collider. Arcade driving and load pickup use fork-tip / load boxes; keep carriage and fork geometry aligned with the existing fork tip and BED_TOP (1.07) so snapping still works. |
| Attachments | Fork pair and carriage hang on mastPivot; telehandler pairs a telescopic boom with the same carriage; beacon sits on the overhead guard; wheels slide into the four wheel pivots. |
| Loading points | Cargo rests on the forks at BED_TOP = 1.07; fork tips project forward along +Z by forkLength units from the carriage; the carriage travels along the mast for lift. |
| Connection points | Mast base pivot at the chassis front; carriage slides on the mast; fork heels lock to the carriage; wheel pivots at ±track and ±wheelbase/2 around the origin. |
| Budget | Target ≤ 60,000 triangles, ≤ 4 MB, ≤ 8 materials per GLB; the procedural rig remains the fallback. |
| Runtime / consumer | Forklift Frenzy rig: src/forklift/forklift-rigs.ts (buildForklift). Planned slot; no GLB shipped. The showroom consumes it once delivered. |
| Drive specification | Kind electric; max speed 4.1–4.8 units/s (spec in FORKLIFTS); mast height 3.1; fork length 1.2; wheelbase 1.5. |

### `model.forklift.heavy-duty` — Heavy-Duty Counterbalance 3D model (GLB)

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/models/forklifts/heavy-duty.glb` (registry path `assets/models/forklifts/heavy-duty.glb`)
- **Purpose:** Drop-in GLB for the Heavy-Duty Counterbalance in Forklift Frenzy and the Vehicle Asset Studio; the procedural rig in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · not shipped yet · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/forklifts/heavy-duty.glb; set path "assets/models/forklifts/heavy-duty.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot; procedural buildForklift() in src/forklift/forklift-rigs.ts remains the fallback.
- **Creative direction:** Bright, friendly stylised forklift matching the Heavy Counterbalance: body #f26b3a, accent #31264d, tall clear-view mast and rear-wheel steer. Chunky toy proportions, clean bevels, glass overhead guard, beacon; separate moving mast, carriage, forks and wheels. No baked yard or text.
- **Notes:** Procedural reference: buildForklift() in src/forklift/forklift-rigs.ts. Wheelbase 2.3, fork length 1.6, mast height 4.2, lift travel ≥ 1.6. No GLB shipped yet.
- **Tags:** `3d`, `model`, `vehicle`, `forklift`, `glb`, `heavy-duty`

**3D contract — `model.forklift.heavy-duty`**

| Field | Requirement |
|---|---|
| Physical dimensions | Authored to the procedural footprint: wheelbase 2.3 units, fork length 1.6 units, mast height 4.2 units; overall ≈ 4.8 L × 1.7 W × 4.2 H units (1 unit = 0.5 m cargo cell). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward (forks and mast face +Z). Origin at ground level under the chassis centre. |
| Scale | 1.0 at export; 1 unit = 1 game unit (0.5 m cargo cell). Do not bake a global scale. |
| Pivot | Root at ground level (y = 0) under the chassis centre, midway between the front and rear axles. |
| Origin | (0, 0, 0) = ground contact plane under the chassis centre. Wheel pivots sit at y = wheel radius; fork carriage rests at y ≈ 0.34 with cargo carried at BED_TOP = 1.07. |
| Animations | Procedural, not baked: wheel spin and rear-wheel steer, mast lift, carriage travel, fork tilt, side-shift, chain and hydraulic-ram motion, beacon pulse (ForkliftRig). Keep moving parts as separate nodes. |
| Bones | None — rigid node hierarchy (no armature or skin). |
| Bones / nodes | Root "forklift-heavy-duty"; separate groups for wheels (pivot + spin, rear-wheel-steer flag), mastPivot, carriage, fork pair, chains and beacon. Forks must travel with the carriage; the telehandler needs a boom group instead of a fixed mast. |
| Materials | Stylised PBR: body #f26b3a, accent #31264d, dark chassis, rubber tyres, light metal mast/forks, glass guard, bright beacon. Keep body paint as a tintable material slot. |
| Collision | No mesh collider. Arcade driving and load pickup use fork-tip / load boxes; keep carriage and fork geometry aligned with the existing fork tip and BED_TOP (1.07) so snapping still works. |
| Attachments | Fork pair and carriage hang on mastPivot; telehandler pairs a telescopic boom with the same carriage; beacon sits on the overhead guard; wheels slide into the four wheel pivots. |
| Loading points | Cargo rests on the forks at BED_TOP = 1.07; fork tips project forward along +Z by forkLength units from the carriage; the carriage travels along the mast for lift. |
| Connection points | Mast base pivot at the chassis front; carriage slides on the mast; fork heels lock to the carriage; wheel pivots at ±track and ±wheelbase/2 around the origin. |
| Budget | Target ≤ 60,000 triangles, ≤ 4 MB, ≤ 8 materials per GLB; the procedural rig remains the fallback. |
| Runtime / consumer | Forklift Frenzy rig: src/forklift/forklift-rigs.ts (buildForklift). Planned slot; no GLB shipped. The showroom consumes it once delivered. |
| Drive specification | Kind heavy; max speed 4.1–4.8 units/s (spec in FORKLIFTS); mast height 4.2; fork length 1.6; wheelbase 2.3. |

### `model.forklift.rough-terrain` — Rough-Terrain Forklift 3D model (GLB)

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/models/forklifts/rough-terrain.glb` (registry path `assets/models/forklifts/rough-terrain.glb`)
- **Purpose:** Drop-in GLB for the Rough-Terrain Forklift in Forklift Frenzy and the Vehicle Asset Studio; the procedural rig in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · not shipped yet · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/forklifts/rough-terrain.glb; set path "assets/models/forklifts/rough-terrain.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot; procedural buildForklift() in src/forklift/forklift-rigs.ts remains the fallback.
- **Creative direction:** Bright, friendly stylised forklift matching the Rough Terrain: body #f2bc22, accent #1e4a37, tall clear-view mast and rear-wheel steer. Chunky toy proportions, clean bevels, glass overhead guard, beacon; separate moving mast, carriage, forks and wheels. No baked yard or text.
- **Notes:** Procedural reference: buildForklift() in src/forklift/forklift-rigs.ts. Wheelbase 2.05, fork length 1.45, mast height 3.8, lift travel ≥ 1.6. No GLB shipped yet.
- **Tags:** `3d`, `model`, `vehicle`, `forklift`, `glb`, `rough-terrain`

**3D contract — `model.forklift.rough-terrain`**

| Field | Requirement |
|---|---|
| Physical dimensions | Authored to the procedural footprint: wheelbase 2.05 units, fork length 1.45 units, mast height 3.8 units; overall ≈ 4.4 L × 1.7 W × 3.8 H units (1 unit = 0.5 m cargo cell). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward (forks and mast face +Z). Origin at ground level under the chassis centre. |
| Scale | 1.0 at export; 1 unit = 1 game unit (0.5 m cargo cell). Do not bake a global scale. |
| Pivot | Root at ground level (y = 0) under the chassis centre, midway between the front and rear axles. |
| Origin | (0, 0, 0) = ground contact plane under the chassis centre. Wheel pivots sit at y = wheel radius; fork carriage rests at y ≈ 0.34 with cargo carried at BED_TOP = 1.07. |
| Animations | Procedural, not baked: wheel spin and rear-wheel steer, mast lift, carriage travel, fork tilt, side-shift, chain and hydraulic-ram motion, beacon pulse (ForkliftRig). Keep moving parts as separate nodes. |
| Bones | None — rigid node hierarchy (no armature or skin). |
| Bones / nodes | Root "forklift-rough-terrain"; separate groups for wheels (pivot + spin, rear-wheel-steer flag), mastPivot, carriage, fork pair, chains and beacon. Forks must travel with the carriage; the telehandler needs a boom group instead of a fixed mast. |
| Materials | Stylised PBR: body #f2bc22, accent #1e4a37, dark chassis, rubber tyres, light metal mast/forks, glass guard, bright beacon. Keep body paint as a tintable material slot. |
| Collision | No mesh collider. Arcade driving and load pickup use fork-tip / load boxes; keep carriage and fork geometry aligned with the existing fork tip and BED_TOP (1.07) so snapping still works. |
| Attachments | Fork pair and carriage hang on mastPivot; telehandler pairs a telescopic boom with the same carriage; beacon sits on the overhead guard; wheels slide into the four wheel pivots. |
| Loading points | Cargo rests on the forks at BED_TOP = 1.07; fork tips project forward along +Z by forkLength units from the carriage; the carriage travels along the mast for lift. |
| Connection points | Mast base pivot at the chassis front; carriage slides on the mast; fork heels lock to the carriage; wheel pivots at ±track and ±wheelbase/2 around the origin. |
| Budget | Target ≤ 60,000 triangles, ≤ 4 MB, ≤ 8 materials per GLB; the procedural rig remains the fallback. |
| Runtime / consumer | Forklift Frenzy rig: src/forklift/forklift-rigs.ts (buildForklift). Planned slot; no GLB shipped. The showroom consumes it once delivered. |
| Drive specification | Kind rough; max speed 4.1–4.8 units/s (spec in FORKLIFTS); mast height 3.8; fork length 1.45; wheelbase 2.05. |

### `model.forklift.telehandler` — Telehandler 3D model (GLB)

- **Status:** `planned` · **Priority:** P2 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/models/forklifts/telehandler.glb` (registry path `assets/models/forklifts/telehandler.glb`)
- **Purpose:** Drop-in GLB for the Telehandler in Forklift Frenzy and the Vehicle Asset Studio; the procedural rig in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · not shipped yet · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/forklifts/telehandler.glb; set path "assets/models/forklifts/telehandler.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot; procedural buildForklift() in src/forklift/forklift-rigs.ts remains the fallback.
- **Creative direction:** Bright, friendly stylised forklift matching the Telehandler: body #fa5c43, accent #20475a, telescopic boom and big tyres. Chunky toy proportions, clean bevels, glass overhead guard, beacon; separate moving mast, carriage, forks and wheels. No baked yard or text.
- **Notes:** Procedural reference: buildForklift() in src/forklift/forklift-rigs.ts. Wheelbase 2.5, fork length 1.7, mast height 4.6, lift travel ≥ 1.6. No GLB shipped yet.
- **Tags:** `3d`, `model`, `vehicle`, `forklift`, `glb`, `telehandler`

**3D contract — `model.forklift.telehandler`**

| Field | Requirement |
|---|---|
| Physical dimensions | Authored to the procedural footprint: wheelbase 2.5 units, fork length 1.7 units, mast height 4.6 units; overall ≈ 5.1 L × 1.7 W × 4.6 H units (1 unit = 0.5 m cargo cell). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward (forks and mast face +Z). Origin at ground level under the chassis centre. |
| Scale | 1.0 at export; 1 unit = 1 game unit (0.5 m cargo cell). Do not bake a global scale. |
| Pivot | Root at ground level (y = 0) under the chassis centre, midway between the front and rear axles. |
| Origin | (0, 0, 0) = ground contact plane under the chassis centre. Wheel pivots sit at y = wheel radius; fork carriage rests at y ≈ 0.34 with cargo carried at BED_TOP = 1.07. |
| Animations | Procedural, not baked: wheel spin and rear-wheel steer, mast lift, carriage travel, fork tilt, side-shift, chain and hydraulic-ram motion, beacon pulse (ForkliftRig). Keep moving parts as separate nodes. |
| Bones | None — rigid node hierarchy (no armature or skin). |
| Bones / nodes | Root "forklift-telehandler"; separate groups for wheels (pivot + spin, rear-wheel-steer flag), mastPivot, carriage, fork pair, chains and beacon. Forks must travel with the carriage; the telehandler needs a boom group instead of a fixed mast. |
| Materials | Stylised PBR: body #fa5c43, accent #20475a, dark chassis, rubber tyres, light metal mast/forks, glass guard, bright beacon. Keep body paint as a tintable material slot. |
| Collision | No mesh collider. Arcade driving and load pickup use fork-tip / load boxes; keep carriage and fork geometry aligned with the existing fork tip and BED_TOP (1.07) so snapping still works. |
| Attachments | Fork pair and carriage hang on mastPivot; telehandler pairs a telescopic boom with the same carriage; beacon sits on the overhead guard; wheels slide into the four wheel pivots. |
| Loading points | Cargo rests on the forks at BED_TOP = 1.07; fork tips project forward along +Z by forkLength units from the carriage; the carriage travels along the mast for lift. |
| Connection points | Mast base pivot at the chassis front; carriage slides on the mast; fork heels lock to the carriage; wheel pivots at ±track and ±wheelbase/2 around the origin. |
| Budget | Target ≤ 60,000 triangles, ≤ 4 MB, ≤ 8 materials per GLB; the procedural rig remains the fallback. |
| Runtime / consumer | Forklift Frenzy rig: src/forklift/forklift-rigs.ts (buildForklift). Planned slot; no GLB shipped. The showroom consumes it once delivered. |
| Drive specification | Kind telehandler; max speed 4.1–4.8 units/s (spec in FORKLIFTS); mast height 4.6; fork length 1.7; wheelbase 2.5. |

### `model.flatbed.dropside35` — 3.5T Dropside 3D model (GLB)

- **Status:** `planned` · **Priority:** P3 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/models/flatbeds/dropside35.glb` (registry path `assets/models/flatbeds/dropside35.glb`)
- **Purpose:** Drop-in GLB for the 3.5T Dropside flatbed used in Forklift Frenzy; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · not shipped yet · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/flatbeds/dropside35.glb; set path "assets/models/flatbeds/dropside35.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Creative direction:** Bright stylised dropside truck matching the in-game rig: cab #ffb81c, body #3473c8, open cargo deck 5 × 4 × 10 cells, no tail lift. Keep the deck clear for cargo, separate wheels and cab, toy-like proportions; no baked ground or text.
- **Notes:** Procedural reference: buildFlatbed() in src/forklift/forklift-rigs.ts. Internal spec ID forklift-dropside35; grid 5 × 4 × 10; payload 1400 kg. No GLB shipped yet.
- **Tags:** `3d`, `model`, `vehicle`, `flatbed`, `glb`, `dropside35`

**3D contract — `model.flatbed.dropside35`**

| Field | Requirement |
|---|---|
| Physical dimensions | Deck: 2.5 W × 5.0 L units (5 × 10 cargo cells of 0.5 units); cargo stack height 4 cells; deck top at y = 1.07 (BED_TOP). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. The deck is centred on the origin in X/Z; the cab sits toward −Z and the open loading end toward +Z. |
| Scale | 1.0 at export; 1 unit = 1 game unit (0.5 m cargo cell). Do not bake a global scale; keep the deck exactly W × D cells so CargoState cells line up. |
| Pivot | Root "flatbed-forklift-dropside35" at ground level under the centre of the deck (x = 0, z = 0). |
| Origin | (0, 0, 0) = ground plane at the deck centre; deck spans x ±width/2, z ±length/2 with its top surface at y = 1.07. |
| Animations | No baked clips required. Wheels are separate spinning groups (rig.wheels) and the beacon pulses via beaconMaterial; cab and body stay rigid. |
| Bones | None — rigid node hierarchy (no armature or skin). |
| Bones / nodes | Required: flatbed-forklift-dropside35 (root), deck floor + side/perimeter rails, cab, wheels[], beacon. Keep the deck surface free of protrusions above y = 1.07 inside the cargo footprint. |
| Materials | Stylised PBR: cab #ffb81c, body #3473c8, stripe #ffd43b, dark chassis/tyres, light metal, glass. Keep body paint tintable; no baked road or ground. |
| Collision | No mesh collider. Loads are validated on the grid; keep the cargo deck flat and clear and do not add physics proxies. |
| Attachments | Cab at the −Z end; wheels at ±track / ±axle positions; beacon on the cab/overhead rail; side rails are visual only and must not block side loading. |
| Loading points | Cargo grid 5 × 4 × 10 cells on the deck; fork access from both sides and the +Z rear; items rest bottom-centre at y = 1.07. |
| Connection points | Deck centre origin; cab joins the deck at the −Z end; wheel pivots at axle positions; keep deck top at BED_TOP = 1.07. |
| Budget | Target ≤ 80,000 triangles, ≤ 5 MB, ≤ 8 materials per GLB; procedural rig remains the fallback. |
| Runtime / consumer | Forklift Frenzy flatbed rig: src/forklift/forklift-rigs.ts (buildFlatbed). Planned slot; no GLB shipped. The showroom consumes it once delivered. |

### `model.flatbed.flatbed75` — 7.5T Flatbed 3D model (GLB)

- **Status:** `planned` · **Priority:** P3 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/models/flatbeds/flatbed75.glb` (registry path `assets/models/flatbeds/flatbed75.glb`)
- **Purpose:** Drop-in GLB for the 7.5T Flatbed flatbed used in Forklift Frenzy; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · not shipped yet · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/flatbeds/flatbed75.glb; set path "assets/models/flatbeds/flatbed75.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Creative direction:** Bright stylised flatbed truck matching the in-game rig: cab #e94b3e, body #2f68c9, open cargo deck 6 × 4 × 13 cells, no tail lift. Keep the deck clear for cargo, separate wheels and cab, toy-like proportions; no baked ground or text.
- **Notes:** Procedural reference: buildFlatbed() in src/forklift/forklift-rigs.ts. Internal spec ID forklift-flatbed75; grid 6 × 4 × 13; payload 3600 kg. No GLB shipped yet.
- **Tags:** `3d`, `model`, `vehicle`, `flatbed`, `glb`, `flatbed75`

**3D contract — `model.flatbed.flatbed75`**

| Field | Requirement |
|---|---|
| Physical dimensions | Deck: 3.0 W × 6.5 L units (6 × 13 cargo cells of 0.5 units); cargo stack height 4 cells; deck top at y = 1.07 (BED_TOP). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. The deck is centred on the origin in X/Z; the cab sits toward −Z and the open loading end toward +Z. |
| Scale | 1.0 at export; 1 unit = 1 game unit (0.5 m cargo cell). Do not bake a global scale; keep the deck exactly W × D cells so CargoState cells line up. |
| Pivot | Root "flatbed-forklift-flatbed75" at ground level under the centre of the deck (x = 0, z = 0). |
| Origin | (0, 0, 0) = ground plane at the deck centre; deck spans x ±width/2, z ±length/2 with its top surface at y = 1.07. |
| Animations | No baked clips required. Wheels are separate spinning groups (rig.wheels) and the beacon pulses via beaconMaterial; cab and body stay rigid. |
| Bones | None — rigid node hierarchy (no armature or skin). |
| Bones / nodes | Required: flatbed-forklift-flatbed75 (root), deck floor + side/perimeter rails, cab, wheels[], beacon. Keep the deck surface free of protrusions above y = 1.07 inside the cargo footprint. |
| Materials | Stylised PBR: cab #e94b3e, body #2f68c9, stripe #ffd43b, dark chassis/tyres, light metal, glass. Keep body paint tintable; no baked road or ground. |
| Collision | No mesh collider. Loads are validated on the grid; keep the cargo deck flat and clear and do not add physics proxies. |
| Attachments | Cab at the −Z end; wheels at ±track / ±axle positions; beacon on the cab/overhead rail; side rails are visual only and must not block side loading. |
| Loading points | Cargo grid 6 × 4 × 13 cells on the deck; fork access from both sides and the +Z rear; items rest bottom-centre at y = 1.07. |
| Connection points | Deck centre origin; cab joins the deck at the −Z end; wheel pivots at axle positions; keep deck top at BED_TOP = 1.07. |
| Budget | Target ≤ 80,000 triangles, ≤ 5 MB, ≤ 8 materials per GLB; procedural rig remains the fallback. |
| Runtime / consumer | Forklift Frenzy flatbed rig: src/forklift/forklift-rigs.ts (buildFlatbed). Planned slot; no GLB shipped. The showroom consumes it once delivered. |

### `model.flatbed.rigid18` — 18T Rigid Flatbed 3D model (GLB)

- **Status:** `planned` · **Priority:** P3 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/models/flatbeds/rigid18.glb` (registry path `assets/models/flatbeds/rigid18.glb`)
- **Purpose:** Drop-in GLB for the 18T Rigid Flatbed flatbed used in Forklift Frenzy; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · not shipped yet · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/flatbeds/rigid18.glb; set path "assets/models/flatbeds/rigid18.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Creative direction:** Bright stylised flatbed truck matching the in-game rig: cab #2ac3a1, body #2b5cb8, open cargo deck 6 × 5 × 15 cells, no tail lift. Keep the deck clear for cargo, separate wheels and cab, toy-like proportions; no baked ground or text.
- **Notes:** Procedural reference: buildFlatbed() in src/forklift/forklift-rigs.ts. Internal spec ID forklift-rigid18; grid 6 × 5 × 15; payload 9000 kg. No GLB shipped yet.
- **Tags:** `3d`, `model`, `vehicle`, `flatbed`, `glb`, `rigid18`

**3D contract — `model.flatbed.rigid18`**

| Field | Requirement |
|---|---|
| Physical dimensions | Deck: 3.0 W × 7.5 L units (6 × 15 cargo cells of 0.5 units); cargo stack height 5 cells; deck top at y = 1.07 (BED_TOP). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. The deck is centred on the origin in X/Z; the cab sits toward −Z and the open loading end toward +Z. |
| Scale | 1.0 at export; 1 unit = 1 game unit (0.5 m cargo cell). Do not bake a global scale; keep the deck exactly W × D cells so CargoState cells line up. |
| Pivot | Root "flatbed-forklift-rigid18" at ground level under the centre of the deck (x = 0, z = 0). |
| Origin | (0, 0, 0) = ground plane at the deck centre; deck spans x ±width/2, z ±length/2 with its top surface at y = 1.07. |
| Animations | No baked clips required. Wheels are separate spinning groups (rig.wheels) and the beacon pulses via beaconMaterial; cab and body stay rigid. |
| Bones | None — rigid node hierarchy (no armature or skin). |
| Bones / nodes | Required: flatbed-forklift-rigid18 (root), deck floor + side/perimeter rails, cab, wheels[], beacon. Keep the deck surface free of protrusions above y = 1.07 inside the cargo footprint. |
| Materials | Stylised PBR: cab #2ac3a1, body #2b5cb8, stripe #ffd43b, dark chassis/tyres, light metal, glass. Keep body paint tintable; no baked road or ground. |
| Collision | No mesh collider. Loads are validated on the grid; keep the cargo deck flat and clear and do not add physics proxies. |
| Attachments | Cab at the −Z end; wheels at ±track / ±axle positions; beacon on the cab/overhead rail; side rails are visual only and must not block side loading. |
| Loading points | Cargo grid 6 × 5 × 15 cells on the deck; fork access from both sides and the +Z rear; items rest bottom-centre at y = 1.07. |
| Connection points | Deck centre origin; cab joins the deck at the −Z end; wheel pivots at axle positions; keep deck top at BED_TOP = 1.07. |
| Budget | Target ≤ 80,000 triangles, ≤ 5 MB, ≤ 8 materials per GLB; procedural rig remains the fallback. |
| Runtime / consumer | Forklift Frenzy flatbed rig: src/forklift/forklift-rigs.ts (buildFlatbed). Planned slot; no GLB shipped. The showroom consumes it once delivered. |

### `model.flatbed.rigid26` — 26T Rigid Flatbed 3D model (GLB)

- **Status:** `planned` · **Priority:** P3 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/models/flatbeds/rigid26.glb` (registry path `assets/models/flatbeds/rigid26.glb`)
- **Purpose:** Drop-in GLB for the 26T Rigid Flatbed flatbed used in Forklift Frenzy; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · not shipped yet · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/flatbeds/rigid26.glb; set path "assets/models/flatbeds/rigid26.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Creative direction:** Bright stylised flatbed truck matching the in-game rig: cab #f16a44, body #1750a6, open cargo deck 7 × 5 × 17 cells, no tail lift. Keep the deck clear for cargo, separate wheels and cab, toy-like proportions; no baked ground or text.
- **Notes:** Procedural reference: buildFlatbed() in src/forklift/forklift-rigs.ts. Internal spec ID forklift-rigid26; grid 7 × 5 × 17; payload 13000 kg. No GLB shipped yet.
- **Tags:** `3d`, `model`, `vehicle`, `flatbed`, `glb`, `rigid26`

**3D contract — `model.flatbed.rigid26`**

| Field | Requirement |
|---|---|
| Physical dimensions | Deck: 3.5 W × 8.5 L units (7 × 17 cargo cells of 0.5 units); cargo stack height 5 cells; deck top at y = 1.07 (BED_TOP). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. The deck is centred on the origin in X/Z; the cab sits toward −Z and the open loading end toward +Z. |
| Scale | 1.0 at export; 1 unit = 1 game unit (0.5 m cargo cell). Do not bake a global scale; keep the deck exactly W × D cells so CargoState cells line up. |
| Pivot | Root "flatbed-forklift-rigid26" at ground level under the centre of the deck (x = 0, z = 0). |
| Origin | (0, 0, 0) = ground plane at the deck centre; deck spans x ±width/2, z ±length/2 with its top surface at y = 1.07. |
| Animations | No baked clips required. Wheels are separate spinning groups (rig.wheels) and the beacon pulses via beaconMaterial; cab and body stay rigid. |
| Bones | None — rigid node hierarchy (no armature or skin). |
| Bones / nodes | Required: flatbed-forklift-rigid26 (root), deck floor + side/perimeter rails, cab, wheels[], beacon. Keep the deck surface free of protrusions above y = 1.07 inside the cargo footprint. |
| Materials | Stylised PBR: cab #f16a44, body #1750a6, stripe #ffd43b, dark chassis/tyres, light metal, glass. Keep body paint tintable; no baked road or ground. |
| Collision | No mesh collider. Loads are validated on the grid; keep the cargo deck flat and clear and do not add physics proxies. |
| Attachments | Cab at the −Z end; wheels at ±track / ±axle positions; beacon on the cab/overhead rail; side rails are visual only and must not block side loading. |
| Loading points | Cargo grid 7 × 5 × 17 cells on the deck; fork access from both sides and the +Z rear; items rest bottom-centre at y = 1.07. |
| Connection points | Deck centre origin; cab joins the deck at the −Z end; wheel pivots at axle positions; keep deck top at BED_TOP = 1.07. |
| Budget | Target ≤ 80,000 triangles, ≤ 5 MB, ≤ 8 materials per GLB; procedural rig remains the fallback. |
| Runtime / consumer | Forklift Frenzy flatbed rig: src/forklift/forklift-rigs.ts (buildFlatbed). Planned slot; no GLB shipped. The showroom consumes it once delivered. |

### `model.flatbed.artic44` — 44T Articulated Flatbed 3D model (GLB)

- **Status:** `planned` · **Priority:** P3 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/models/flatbeds/artic44.glb` (registry path `assets/models/flatbeds/artic44.glb`)
- **Purpose:** Drop-in GLB for the 44T Articulated Flatbed flatbed used in Forklift Frenzy; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · not shipped yet · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/flatbeds/artic44.glb; set path "assets/models/flatbeds/artic44.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Creative direction:** Bright stylised articulated flatbed matching the in-game rig: cab #ffcb38, body #1e4ca4, open cargo deck 7 × 6 × 20 cells, no tail lift. Keep the deck clear for cargo, separate wheels and cab, toy-like proportions; no baked ground or text.
- **Notes:** Procedural reference: buildFlatbed() in src/forklift/forklift-rigs.ts. Internal spec ID forklift-artic44; grid 7 × 6 × 20; payload 22000 kg. No GLB shipped yet.
- **Tags:** `3d`, `model`, `vehicle`, `flatbed`, `glb`, `artic44`

**3D contract — `model.flatbed.artic44`**

| Field | Requirement |
|---|---|
| Physical dimensions | Deck: 3.5 W × 10.0 L units (7 × 20 cargo cells of 0.5 units); cargo stack height 6 cells; deck top at y = 1.07 (BED_TOP). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. The deck is centred on the origin in X/Z; the cab sits toward −Z and the open loading end toward +Z. |
| Scale | 1.0 at export; 1 unit = 1 game unit (0.5 m cargo cell). Do not bake a global scale; keep the deck exactly W × D cells so CargoState cells line up. |
| Pivot | Root "flatbed-forklift-artic44" at ground level under the centre of the deck (x = 0, z = 0). |
| Origin | (0, 0, 0) = ground plane at the deck centre; deck spans x ±width/2, z ±length/2 with its top surface at y = 1.07. |
| Animations | No baked clips required. Wheels are separate spinning groups (rig.wheels) and the beacon pulses via beaconMaterial; cab and body stay rigid. |
| Bones | None — rigid node hierarchy (no armature or skin). |
| Bones / nodes | Required: flatbed-forklift-artic44 (root), deck floor + side/perimeter rails, cab, wheels[], beacon. Keep the deck surface free of protrusions above y = 1.07 inside the cargo footprint. |
| Materials | Stylised PBR: cab #ffcb38, body #1e4ca4, stripe #ffd43b, dark chassis/tyres, light metal, glass. Keep body paint tintable; no baked road or ground. |
| Collision | No mesh collider. Loads are validated on the grid; keep the cargo deck flat and clear and do not add physics proxies. |
| Attachments | Cab at the −Z end; wheels at ±track / ±axle positions; beacon on the cab/overhead rail; side rails are visual only and must not block side loading. |
| Loading points | Cargo grid 7 × 6 × 20 cells on the deck; fork access from both sides and the +Z rear; items rest bottom-centre at y = 1.07. |
| Connection points | Deck centre origin; artic coupling at the cab/trailer gap toward −Z; wheel pivots at axle positions; keep deck top at BED_TOP = 1.07. |
| Budget | Target ≤ 80,000 triangles, ≤ 5 MB, ≤ 8 materials per GLB; procedural rig remains the fallback. |
| Runtime / consumer | Forklift Frenzy flatbed rig: src/forklift/forklift-rigs.ts (buildFlatbed). Planned slot; no GLB shipped. The showroom consumes it once delivered. |

### `model.flatbed.stepframe` — Step-Frame Trailer 3D model (GLB)

- **Status:** `planned` · **Priority:** P3 · **Version:** 0.0.0
- **Location / filename:** Not shipped — target `public/assets/models/flatbeds/stepframe.glb` (registry path `assets/models/flatbeds/stepframe.glb`)
- **Purpose:** Drop-in GLB for the Step-Frame Trailer flatbed used in Forklift Frenzy; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Screens:** `forklift-gameplay`, `showroom`
- **Format / max size:** GLB · max 5.00 MB · not shipped yet · aspect/resolution: n/a (3D model — see contract)
- **Replacement instructions:** Deliver a GLB 2.0 that matches the model spec below. Save at public/assets/models/flatbeds/stepframe.glb; set path "assets/models/flatbeds/stepframe.glb", status "production", version "1.0.0"; bump manifestVersion; regenerate docs and run tests (docs/ARTWORK-REPLACEMENT-GUIDE.md §8).
- **License:** To be recorded on delivery: supplier, tool and licence. Must permit Cockney Entertainment to ship, modify and market LOAD OUT.
- **Source:** Planned v2.0 slot; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Creative direction:** Bright stylised step-frame trailer matching the in-game rig: cab #e3405a, body #3d4fa5, open cargo deck 7 × 6 × 20 cells, no tail lift. Keep the deck clear for cargo, separate wheels and cab, toy-like proportions; no baked ground or text.
- **Notes:** Procedural reference: buildFlatbed() in src/forklift/forklift-rigs.ts. Internal spec ID forklift-stepframe; grid 7 × 6 × 20; payload 24000 kg. No GLB shipped yet.
- **Tags:** `3d`, `model`, `vehicle`, `flatbed`, `glb`, `stepframe`

**3D contract — `model.flatbed.stepframe`**

| Field | Requirement |
|---|---|
| Physical dimensions | Deck: 3.5 W × 10.0 L units (7 × 20 cargo cells of 0.5 units); cargo stack height 6 cells; deck top at y = 1.07 (BED_TOP). |
| Coordinate system | glTF 2.0 right-handed, +Y up, +Z forward. The deck is centred on the origin in X/Z; the cab sits toward −Z and the open loading end toward +Z. |
| Scale | 1.0 at export; 1 unit = 1 game unit (0.5 m cargo cell). Do not bake a global scale; keep the deck exactly W × D cells so CargoState cells line up. |
| Pivot | Root "flatbed-forklift-stepframe" at ground level under the centre of the deck (x = 0, z = 0). |
| Origin | (0, 0, 0) = ground plane at the deck centre; deck spans x ±width/2, z ±length/2 with its top surface at y = 1.07. |
| Animations | No baked clips required. Wheels are separate spinning groups (rig.wheels) and the beacon pulses via beaconMaterial; cab and body stay rigid. |
| Bones | None — rigid node hierarchy (no armature or skin). |
| Bones / nodes | Required: flatbed-forklift-stepframe (root), deck floor + side/perimeter rails, cab, wheels[], beacon. Keep the deck surface free of protrusions above y = 1.07 inside the cargo footprint. |
| Materials | Stylised PBR: cab #e3405a, body #3d4fa5, stripe #ffd43b, dark chassis/tyres, light metal, glass. Keep body paint tintable; no baked road or ground. |
| Collision | No mesh collider. Loads are validated on the grid; keep the cargo deck flat and clear and do not add physics proxies. |
| Attachments | Cab at the −Z end; wheels at ±track / ±axle positions; beacon on the cab/overhead rail; side rails are visual only and must not block side loading. |
| Loading points | Cargo grid 7 × 6 × 20 cells on the deck; fork access from both sides and the +Z rear; items rest bottom-centre at y = 1.07. |
| Connection points | Deck centre origin; cab joins the deck at the −Z end; wheel pivots at axle positions; keep deck top at BED_TOP = 1.07. |
| Budget | Target ≤ 80,000 triangles, ≤ 5 MB, ≤ 8 materials per GLB; procedural rig remains the fallback. |
| Runtime / consumer | Forklift Frenzy flatbed rig: src/forklift/forklift-rigs.ts (buildFlatbed). Planned slot; no GLB shipped. The showroom consumes it once delivered. |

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


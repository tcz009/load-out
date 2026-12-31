# LOAD OUT v2.0 — Artwork Requirements (Prioritised Shopping List)

> **Generated file.** Built from `public/assets/asset-manifest.json` by `scripts/generate-asset-register.ts`. Do not edit by hand: update the manifest, then regenerate. The IDs, specs and fallbacks here match the runtime registry exactly.

Manifest version `3.4.42` · 506 assets (40 planned slots + 466 shipped assets that can be upgraded).

## How to use this list

1. Work top-down: **P0 → P1 → P2 → P3**. Every tier is self-contained; P0 and P1 give the biggest visible v2.0 lift.
2. Each brief below is sized and formatted for a 2D artist or an external ChatGPT image session. The full art direction is in [ART-STYLE-GUIDE.md](./ART-STYLE-GUIDE.md); the exact delivery, version-bump and rollback steps are in [ARTWORK-REPLACEMENT-GUIDE.md](./ARTWORK-REPLACEMENT-GUIDE.md).
3. **Shipped assets** (`production`, `fallback`, `placeholder`) already work. Their brief is an optional upgrade; keep the current file as the fallback when you replace it.
4. **Planned slots** are already wired to safe fallbacks: image slots show a clearly labelled data-URI placeholder (or an existing asset when a `fallback` is listed) and 3D model slots report `available: false` so the existing procedural rig stays in charge.
5. A slot is done only when the file exists at the target path, its manifest entry is updated (path, status, version), `manifestVersion` is bumped, the docs are regenerated and `npm run check` passes.

## Priority summary

| Priority | Meaning | Total | Planned slots | Shipped (upgrade optional) |
|---|---|---:|---:|---:|
| **P0** | Launch-critical identity and hero art. Do these first. | 6 | 4 | 2 |
| **P1** | High-impact v2.0 polish: primary icons, loading, key vehicle/reward art. | 155 | 11 | 144 |
| **P2** | Worthwhile upgrades: environment plates, UI skins, equipment thumbnails, secondary 3D. | 333 | 22 | 311 |
| **P3** | Nice-to-have polish: favicons, optional 3D optimisation, atmosphere sprites. | 12 | 3 | 9 |

## Coverage check

Every artwork family the game can show has at least one registry entry:

| Artwork family | Registry category / IDs | Assets | P0 | P1 | P2 | P3 |
|---|---|---:|---:|---:|---:|---:|
| Brand & logos | `brand.*` | 3 | 1 | 2 | 0 | 0 |
| App & UI icons | `icon.*` | 7 | 0 | 2 | 4 | 1 |
| Menu & mode cards | `menu.*` | 9 | 0 | 9 | 0 | 0 |
| Backgrounds | `background.*` | 69 | 1 | 66 | 2 | 0 |
| Controls & buttons | `control.*` | 2 | 0 | 0 | 2 | 0 |
| UI panels & frames | `ui.*` | 1 | 0 | 0 | 0 | 1 |
| Character art & Gaffer 3D | `character.*` | 4 | 2 | 0 | 1 | 1 |
| Equipment icons / thumbnails | `equipment.*` | 356 | 0 | 57 | 299 | 0 |
| Vehicles, liveries & 3D models | `vehicle.*` | 32 | 0 | 17 | 8 | 7 |
| Badges & rewards | `reward.*` | 4 | 0 | 1 | 2 | 1 |
| Loading artwork | `loading.*` | 2 | 0 | 1 | 1 | 0 |
| Environment backdrops | `environment.*` | 12 | 0 | 0 | 12 | 0 |
| Promo & social artwork | `promo.*` | 3 | 2 | 0 | 1 | 0 |
| Particle sprites | `particle.*` | 2 | 0 | 0 | 1 | 1 |
Family map: **logos** → `brand.*`; **icons / buttons** → `icon.*`, `control.*`, `ui.*`; **menu** → `menu.*`; **backgrounds / loading / env** → `background.*`, `loading.*`, `environment.*`; **character portraits & expressions** → `character.gaffer.portrait`, `character.gaffer.expressions`, `character.gaffer.fullbody`; **equipment icons / thumbnails** → `equipment.thumb.*`; **vehicle liveries / materials** → `vehicle.livery.atlas`, `vehicle.material.atlas`; **badges / rewards** → `reward.*`; **promo** → `promo.*`; **particles** → `particle.*`; **3D models** → `model.gaffer`, `model.vehicle.*`, `model.forklift.*`, `model.flatbed.*`.

## Shopping list by priority

### P0 — Launch-critical identity and hero art. Do these first.

*6 assets · 4 planned slots · 2 optional upgrades of shipped assets.*

#### `brand.logo.wordmark` — LOAD OUT wordmark lockup

- **Today:** production shipped — optional upgrade (`public/assets/brand/load-out-wordmark.webp`) · **Version:** 2.0.0 · **Screens:** `boot`, `home`, `results`, `share`, `promo`
- **Supply:** 1920 × 600 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 150.0 KB
- **Goes to:** replace `public/assets/brand/load-out-wordmark.webp` or add the new file at the path in the register
- **Why:** Primary LOAD OUT lockup: boot screen, home hero, results and social cards.
- **Art brief:** Refine the cream / sunshine-yellow / navy wordmark into premium dimensional lettering: chunky rounded forms, glossy highlight, one small crate or truck motif, unmistakable LOAD OUT reading and Cockney cheer. Transparent background, no baked scene.
- **Notes:** Optimised transparent WebP.

#### `bg.menu.home` — Home screen hero backdrop

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `home`
- **Supply:** 1920 × 1080 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 500.0 KB
- **Goes to:** `public/assets/backgrounds/home-hero.webp` (then set `path` to `assets/backgrounds/home-hero.webp`)
- **Why:** Painted hero backdrop behind the home screen truck and bottom sheet: a bright event warehouse bay at golden hour.
- **Art brief:** Use docs/screenshots/home.png as the layout reference: sunny sky-blue top fading to electric blue and sunshine yellow, open roller doors, bunting and stacked crates in the distance. Keep the lower third calm and low-contrast (the bottom sheet covers it) and reserve a clear area at top-left for the wordmark and centre for the 3D truck. No text, no logos, no characters. Must crop safely to 9:16 (centre) and 4:3.
- **Notes:** Mobile crop: keep the focal truck and open sky inside the central 56% width so a 390×844 portrait crop still reads.

#### `character.gaffer.portrait` — Illustrated Gaffer portrait

- **Today:** production shipped — optional upgrade (`public/assets/characters/gaffer-portrait.webp`) · **Version:** 2.0.0 · **Screens:** `crew-locker`, `dialogue`, `results`, `showroom`, `home`
- **Supply:** 1024 × 1024 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: optional · max 512.0 KB
- **Goes to:** replace `public/assets/characters/gaffer-portrait.webp` or add the new file at the path in the register
- **Why:** Square Gaffer portrait card for the crew locker, dialogue panels, results and share cards. The current file is a clearly labelled placeholder illustration.
- **Art brief:** Warm, premium 3D-render look at the Gaffer: chunky friendly head-and-shoulders, sunshine-yellow hard hat with CE badge, lime hi-vis jacket, brown moustache and rosy cheeks, bright sky-blue backdrop with soft stage-light bokeh. Keep clear space around the head; NO text or placeholder banner in the final art. Transparent background or the sky backdrop are both fine.
- **Notes:** Optimised transparent WebP.

#### `character.gaffer.expressions` — Gaffer reaction expression sheet (6 poses)

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `dialogue`, `results`, `crew-locker`
- **Supply:** 1536 × 1024 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 600.0 KB
- **Goes to:** `public/assets/characters/gaffer-expressions.webp` (then set `path` to `assets/characters/gaffer-expressions.webp`)
- **Why:** Six expressive Gaffer portraits — idle, wave, cheer, point, nod, shrug — for dialogue bubbles, results reactions and reward moments; maps to the runtime reactions in src/render/gaffer-model.ts.
- **Art brief:** 3 columns × 2 rows, one 512×512 cell per expression in this order: idle, wave, cheer, point, nod, shrug. Must match the final Gaffer portrait and GLB exactly in costume, lighting and framing (yellow CE hard hat, lime hi-vis, brown moustache). Transparent background; keep the head and gesture fully inside each cell; no cell borders, no text.
- **Fallback until delivered:** `character.gaffer.portrait`
- **Notes:** Cell order: row 1 = idle, wave, cheer; row 2 = point, nod, shrug. Falls back to the labelled portrait placeholder until delivered.

#### `promo.og-image` — Open Graph / social share card

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `share`, `social`, `store`
- **Supply:** 1200 × 630 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 800.0 KB
- **Goes to:** `public/assets/promo/og-image.png` (then set `path` to `assets/promo/og-image.png`)
- **Why:** Social share / Open Graph card showing the LOAD OUT wordmark, the Gaffer and a loaded truck with the tagline “Pack it. Stack it. Strap it. Send it.”
- **Art brief:** 1200×630 landscape card: sunny event yard, loaded truck with crates and truss, Gaffer pointing cheerfully, LOAD OUT wordmark top-left, tagline as a small ribbon. Use the exact brand palette (electric blue #0b63f6, sunshine yellow #ffd43b, cream #fff8e7, navy #0b1e4d). Keep the key content inside the central 1000×520 safe area; no text smaller than 24 px. Deliver PNG, crisp and high contrast.

#### `promo.key-art` — Key art / hero illustration

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `promo`, `store`, `press`, `home`
- **Supply:** 2560 × 1440 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 1.50 MB
- **Goes to:** `public/assets/promo/key-art.webp` (then set `path` to `assets/promo/key-art.webp`)
- **Why:** Master key illustration: the Gaffer directing a loaded truck in a sunlit event yard with stacked decks, flight cases and truss.
- **Art brief:** Premium bright 3D-illustration key art. Hero: a smiling Luton truck packed with steeldecks, flight cases and truss; the Gaffer in lime hi-vis and yellow hard hat directs from the tail lift; stacked crates, bunting and stage lighting in a sunlit festival yard. Electric blue sky, sunshine yellow highlights, orange/lime/purple accents. Composition must crop to 16:9, 9:16 and 1:1; no text in the master (the wordmark is overlaid separately).
- **Notes:** Master for promo.og-image, promo.story-card and store listings.

### P1 — High-impact v2.0 polish: primary icons, loading, key vehicle/reward art.

*155 assets · 11 planned slots · 144 optional upgrades of shipped assets.*

#### `brand.logo.mark` — LOAD OUT square mark

- **Today:** fallback shipped — optional upgrade (`public/assets/brand/load-out-mark.svg`) · **Version:** 1.0.0 · **Screens:** `boot`, `loading`, `install`, `share`, `showroom`
- **Supply:** 1024 × 1024 px · SVG recommended (PNG, WebP or SVG accepted) · transparency: optional · max 120.0 KB
- **Goes to:** replace `public/assets/brand/load-out-mark.svg` or add the new file at the path in the register
- **Why:** Compact square LOAD OUT mark for boot/loading, install prompts and anywhere the full wordmark will not fit.
- **Art brief:** Polish the stacked LOAD OUT tile into a glossy app-style badge: rounded electric-blue tile, three cargo crates, cream/yellow lettering, EVENT CREW SIMULATOR ribbon. Must stay legible at 48 px. Transparent corners or full-bleed opaque tile both acceptable.
- **Notes:** Vector fallback ready to use now. The tile has rounded transparent corners.

#### `brand.studio.cockney-lockup` — Cockney Entertainment gold bowler mark

- **Today:** production shipped — optional upgrade (`public/assets/brand/cockney-entertainment-gold.png`) · **Version:** 1.0.0 · **Screens:** `menu-header`, `boot`, `promo`
- **Supply:** 256 × 227 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: optional · max 120.0 KB
- **Goes to:** replace `public/assets/brand/cockney-entertainment-gold.png` or add the new file at the path in the register
- **Why:** Designed Cockney Entertainment studio lockup to replace the text-only CE brand line in the menu header.
- **Art brief:** Gold bowler and moustache on deep blue, paired with accessible studio name in the header.
- **Notes:** The LOAD OUT app icon and wordmark are unchanged.

#### `icon.app.512` — PWA app icon 512 (master)

- **Today:** production shipped — optional upgrade (`public/icons/icon-512.png`) · **Version:** 2.0.0 · **Screens:** `install`, `home-screen`, `pwa`
- **Supply:** 1024 × 1024 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: optional · max 256.0 KB
- **Goes to:** replace `public/icons/icon-512.png` or add the new file at the path in the register
- **Why:** Main PWA / home-screen icon; currently a 1024×1024 master registered against the 512×512 manifest slot.
- **Art brief:** Optional refresh of the existing truck-loaded-with-crates icon in the premium 3D house style: bold sunshine-yellow truck, stacked blue/orange/lime crates, electric-blue gradient tile, soft highlight. Keep it readable at 48 px; no tiny text.
- **Notes:** Keep at least 512×512. The file name stays icon-512.png so no HTML or PWA manifest edit is needed.

#### `icon.app.maskable-512` — PWA maskable app icon

- **Today:** production shipped — optional upgrade (`public/icons/icon-maskable-512.png`) · **Version:** 2.0.0 · **Screens:** `install`, `home-screen`, `android-adaptive`
- **Supply:** 1024 × 1024 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 320.0 KB
- **Goes to:** replace `public/icons/icon-maskable-512.png` or add the new file at the path in the register
- **Why:** Android / Chrome adaptive (maskable) home-screen icon with full-bleed background and safe-zone content.
- **Art brief:** Opaque electric-blue tile with the truck and stacked crates kept inside the central 80% safe circle (40% radius) so launcher masks never clip the cab or crates. No transparent pixels, no text outside the safe zone.
- **Notes:** Safe zone: circle of radius 40% of the icon width (outer 10% may be cropped). Check with Chrome DevTools → Application → Icons → “Show only the minimum safe area” or maskable.app.

#### `menu.mode.career` — Career mode card icon

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `home`, `career`, `mode-brief`
- **Supply:** 512 × 512 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 150.0 KB
- **Goes to:** `public/assets/menu/mode-career.webp` (then set `path` to `assets/menu/mode-career.webp`)
- **Why:** Illustrated sticker for the Career mode card: 100 jobs. Seven ranks. One Gaffer.
- **Art brief:** Bold 3D-sticker icon on a transparent background, built around a chunky gold star wearing a tiny yellow hard hat, with a small ladder or route tick. Accent colour #ffd43b; thick navy keyline (8–10 px at 512), soft inner highlight, warm toy-like shading. No text, no emoji; must read at 48 px and sit beside the other seven mode icons.

#### `menu.mode.tea` — Tea Break mode card icon

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `home`, `career`, `mode-brief`
- **Supply:** 512 × 512 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 150.0 KB
- **Goes to:** `public/assets/menu/mode-tea.webp` (then set `path` to `assets/menu/mode-tea.webp`)
- **Why:** Illustrated sticker for the Tea Break mode card: Any unlocked job. No countdown. Par still counts for ★★★.
- **Art brief:** Bold 3D-sticker icon on a transparent background, built around a steaming crew mug with a biscuit on the saucer. Accent colour #ff8b45; thick navy keyline (8–10 px at 512), soft inner highlight, warm toy-like shading. No text, no emoji; must read at 48 px and sit beside the other seven mode icons.

#### `menu.mode.getout` — Get Out mode card icon

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `home`, `career`, `mode-brief`
- **Supply:** 512 × 512 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 150.0 KB
- **Goes to:** `public/assets/menu/mode-getout.webp` (then set `path` to `assets/menu/mode-getout.webp`)
- **Why:** Illustrated sticker for the Get Out mode card: Beat the clock and shut those doors.
- **Art brief:** Bold 3D-sticker icon on a transparent background, built around a stopwatch with a red “time’s up” quarter segment and little motion ticks. Accent colour #ff536f; thick navy keyline (8–10 px at 512), soft inner highlight, warm toy-like shading. No text, no emoji; must read at 48 px and sit beside the other seven mode icons.

#### `menu.mode.tetris` — Truck Tetris mode card icon

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `home`, `career`, `mode-brief`
- **Supply:** 512 × 512 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 150.0 KB
- **Goes to:** `public/assets/menu/mode-tetris.webp` (then set `path` to `assets/menu/mode-tetris.webp`)
- **Why:** Illustrated sticker for the Truck Tetris mode card: Endless incoming kit. How far can you go?
- **Art brief:** Bold 3D-sticker icon on a transparent background, built around a neat 3×3 block of bright stacked cargo crates, tumbling in from above. Accent colour #30bdf5; thick navy keyline (8–10 px at 512), soft inner highlight, warm toy-like shading. No text, no emoji; must read at 48 px and sit beside the other seven mode icons.

#### `menu.mode.perfect` — Perfect Load mode card icon

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `home`, `career`, `mode-brief`
- **Supply:** 512 × 512 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 150.0 KB
- **Goes to:** `public/assets/menu/mode-perfect.webp` (then set `path` to `assets/menu/mode-perfect.webp`)
- **Why:** Illustrated sticker for the Perfect Load mode card: Squeeze in the bonus kit. Chase the target.
- **Art brief:** Bold 3D-sticker icon on a transparent background, built around a glowing target ring with a purple gem / diamond crate locked in the centre. Accent colour #8a5cff; thick navy keyline (8–10 px at 512), soft inner highlight, warm toy-like shading. No text, no emoji; must read at 48 px and sit beside the other seven mode icons.

#### `menu.mode.festival` — Festival Chaos mode card icon

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `home`, `career`, `mode-brief`
- **Supply:** 512 × 512 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 150.0 KB
- **Goes to:** `public/assets/menu/mode-festival.webp` (then set `path` to `assets/menu/mode-festival.webp`)
- **Why:** Illustrated sticker for the Festival Chaos mode card: Load a run of trucks. Keep the crew moving.
- **Art brief:** Bold 3D-sticker icon on a transparent background, built around a bold music note in front of festival bunting and a tiny truss tower. Accent colour #36cb81; thick navy keyline (8–10 px at 512), soft inner highlight, warm toy-like shading. No text, no emoji; must read at 48 px and sit beside the other seven mode icons.

#### `menu.mode.daily` — Daily Shift mode card icon

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `home`, `career`, `mode-brief`
- **Supply:** 512 × 512 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 150.0 KB
- **Goes to:** `public/assets/menu/mode-daily.webp` (then set `path` to `assets/menu/mode-daily.webp`)
- **Why:** Illustrated sticker for the Daily Shift mode card: A fresh seeded job every UTC day.
- **Art brief:** Bold 3D-sticker icon on a transparent background, built around a smiling sun rising over a tear-off calendar page. Accent colour #ffb220; thick navy keyline (8–10 px at 512), soft inner highlight, warm toy-like shading. No text, no emoji; must read at 48 px and sit beside the other seven mode icons.

#### `menu.mode.nightmare` — Nightmare Shift mode card icon

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `home`, `career`, `mode-brief`
- **Supply:** 512 × 512 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 150.0 KB
- **Goes to:** `public/assets/menu/mode-nightmare.webp` (then set `path` to `assets/menu/mode-nightmare.webp`)
- **Why:** Illustrated sticker for the Nightmare Shift mode card: Extra kit, fragile loads, wrong motors.
- **Art brief:** Bold 3D-sticker icon on a transparent background, built around a crescent moon with a naughty glowing crate and stars on a deep purple night. Accent colour #32226b; thick navy keyline (8–10 px at 512), soft inner highlight, warm toy-like shading. No text, no emoji; must read at 48 px and sit beside the other seven mode icons.

#### `menu.card.forklift-frenzy` — Forklift Frenzy card illustration

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `home`
- **Supply:** 1280 × 720 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 350.0 KB
- **Goes to:** `public/assets/menu/forklift-frenzy-card.webp` (then set `path` to `assets/menu/forklift-frenzy-card.webp`)
- **Why:** Hero illustration for the Forklift Frenzy home card, replacing the tractor emoji: a cheerful counterbalance forklift lifting a flight case in the yard.
- **Art brief:** 3D-render-style yellow counterbalance forklift with raised mast and forks carrying a wrapped flight case, subtle dust puffs and speed lines, transparent background, bright palette. Readable when cropped to 96×96 on the card; no text or logos.

#### `model.vehicle.transit` — Transit Panel Van 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/vehicles/transit.glb`) · **Version:** 1.1.0 · **Screens:** `gameplay`, `showroom`, `job-brief`, `home`, `results`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 6.00 MB
- **Goes to:** replace `public/assets/models/vehicles/transit.glb` or add the new file at the path in the register
- **Why:** High-fidelity drop-in GLB for the Transit Panel Van (“Little Legend”). Replaces the procedural VehicleRig in the showroom and, once signed off, in gameplay; the procedural rig stays as fallback.
- **Art brief:** Bright stylised 3D truck matching the in-game Transit: panel van cab, cab colour #eff7ff, stripe #ffd42e, cargo bay 4 × 4 × 5 units (W × H × D), no tail lift, door decal “LOAD OUT · CREW 01”, 6 unlockable liveries. Keep the cargo bay open so cargo and straps stay visible; separate door leaves, wheels and tail lift as named nodes. Toy-like proportions, clean bevels, sunny studio feel; no baked ground or road.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json PV35; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.vehicle.luton` — 3.5 Tonne Luton Van 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/vehicles/luton.glb`) · **Version:** 1.1.0 · **Screens:** `gameplay`, `showroom`, `job-brief`, `home`, `results`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 6.00 MB
- **Goes to:** replace `public/assets/models/vehicles/luton.glb` or add the new file at the path in the register
- **Why:** High-fidelity drop-in GLB for the 3.5 Tonne Luton Van (“The Workhorse”). Replaces the procedural VehicleRig in the showroom and, once signed off, in gameplay; the procedural rig stays as fallback.
- **Art brief:** Bright stylised 3D truck matching the in-game Luton: Luton cab with over-cab pod, cab colour #f8fbff, stripe #ff8a1e, cargo bay 4 × 4 × 7 units (W × H × D), tail lift fitted, door decal “LOAD OUT · CREW 02”, 6 unlockable liveries. Keep the cargo bay open so cargo and straps stay visible; separate door leaves, wheels and tail lift as named nodes. Toy-like proportions, clean bevels, sunny studio feel; no baked ground or road.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json LU35; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.vehicle.artic44` — 44 Tonne Articulated Lorry 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/vehicles/artic44.glb`) · **Version:** 1.1.0 · **Screens:** `gameplay`, `showroom`, `job-brief`, `home`, `results`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 6.00 MB
- **Goes to:** replace `public/assets/models/vehicles/artic44.glb` or add the new file at the path in the register
- **Why:** High-fidelity drop-in GLB for the 44 Tonne Articulated Lorry (“The Festival Flagship”). Replaces the procedural VehicleRig in the showroom and, once signed off, in gameplay; the procedural rig stays as fallback.
- **Art brief:** Bright stylised 3D truck matching the in-game 44 Tonne: articulated tractor unit, cab colour #7a54ff, stripe #46e07d, cargo bay 5 × 6 × 15 units (W × H × D), tail lift fitted, door decal “LOAD OUT · CREW 44”, 6 unlockable liveries. Keep the cargo bay open so cargo and straps stay visible; separate door leaves, wheels and tail lift as named nodes. Toy-like proportions, clean bevels, sunny studio feel; no baked ground or road.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json AB44; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.forklift.diesel-35` — 3.5T Diesel Counterbalance 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/forklifts/diesel-35.glb`) · **Version:** 1.1.0 · **Screens:** `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 5.00 MB
- **Goes to:** replace `public/assets/models/forklifts/diesel-35.glb` or add the new file at the path in the register
- **Why:** Supplied DeepSeek Fleet v1.1 D35 candidate used in the Vehicle Asset Studio. Shows the real supplied geometry without substituting it for a different class.
- **Art brief:** Owner-supplied GLB; original vertex-coloured geometry retained. Procedural fallback remains for missing/corrupt/offline loads.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json D35; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.forklift.heavy-5t` — 5T Heavy Counterbalance 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/forklifts/heavy-5t.glb`) · **Version:** 1.1.0 · **Screens:** `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 5.00 MB
- **Goes to:** replace `public/assets/models/forklifts/heavy-5t.glb` or add the new file at the path in the register
- **Why:** Supplied DeepSeek Fleet v1.1 H50 candidate used in the Vehicle Asset Studio. Shows the real supplied geometry without substituting it for a different class.
- **Art brief:** Owner-supplied GLB; original vertex-coloured geometry retained. Procedural fallback remains for missing/corrupt/offline loads.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json H50; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.telehandler.compact` — Compact Telehandler 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/telehandlers/compact.glb`) · **Version:** 1.1.0 · **Screens:** `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 5.00 MB
- **Goes to:** replace `public/assets/models/telehandlers/compact.glb` or add the new file at the path in the register
- **Why:** Supplied DeepSeek Fleet v1.1 TC candidate used in the Vehicle Asset Studio. Shows the real supplied geometry without substituting it for a different class.
- **Art brief:** Owner-supplied GLB; original vertex-coloured geometry retained. Procedural fallback remains for missing/corrupt/offline loads.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json TC; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.telehandler.14m` — 14 m Telehandler 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/telehandlers/tele-14m.glb`) · **Version:** 1.1.0 · **Screens:** `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 5.00 MB
- **Goes to:** replace `public/assets/models/telehandlers/tele-14m.glb` or add the new file at the path in the register
- **Why:** Supplied DeepSeek Fleet v1.1 T14 candidate used in the Vehicle Asset Studio. Shows the real supplied geometry without substituting it for a different class.
- **Art brief:** Owner-supplied GLB; original vertex-coloured geometry retained. Procedural fallback remains for missing/corrupt/offline loads.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json T14; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.vehicle.curtainsider44` — 44T Curtainsider 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/vehicles/curtainsider44.glb`) · **Version:** 1.1.0 · **Screens:** `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 6.00 MB
- **Goes to:** replace `public/assets/models/vehicles/curtainsider44.glb` or add the new file at the path in the register
- **Why:** Supplied DeepSeek Fleet v1.1 CS44 candidate used in the Vehicle Asset Studio. Shows the real supplied geometry without substituting it for a different class.
- **Art brief:** Owner-supplied GLB; original vertex-coloured geometry retained. Procedural fallback remains for missing/corrupt/offline loads.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json CS44; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.vehicle.crane26` — 26T Flatbed + Loader Crane 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/vehicles/crane26.glb`) · **Version:** 1.1.0 · **Screens:** `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 6.00 MB
- **Goes to:** replace `public/assets/models/vehicles/crane26.glb` or add the new file at the path in the register
- **Why:** Supplied DeepSeek Fleet v1.1 LC26 candidate used in the Vehicle Asset Studio. Shows the real supplied geometry without substituting it for a different class.
- **Art brief:** Owner-supplied GLB; original vertex-coloured geometry retained. Procedural fallback remains for missing/corrupt/offline loads.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json LC26; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.vehicle.box26` — 26T Box Van 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/vehicles/box26.glb`) · **Version:** 1.1.0 · **Screens:** `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 6.00 MB
- **Goes to:** replace `public/assets/models/vehicles/box26.glb` or add the new file at the path in the register
- **Why:** Supplied DeepSeek Fleet v1.1 BX26 candidate used in the Vehicle Asset Studio. Shows the real supplied geometry without substituting it for a different class.
- **Art brief:** Owner-supplied GLB; original vertex-coloured geometry retained. Procedural fallback remains for missing/corrupt/offline loads.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json BX26; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `reward.badge.star-set` — Star rating sprite (4 states)

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `results`, `career`, `home`, `forklift-hub`, `job-brief`
- **Supply:** 1024 × 256 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 400.0 KB
- **Goes to:** `public/assets/rewards/star-set.webp` (then set `path` to `assets/rewards/star-set.webp`)
- **Why:** Polished star icons in four states — empty, bronze (1★), silver (2★), gold (3★) — to replace the unicode ★ glyphs in results, career and the home rank strip.
- **Art brief:** Horizontal 4:1 strip, 256×256 cells in this order: empty (pale navy outline), bronze 1★, silver 2★, gold 3★. Chunky rounded 5-point stars with a bevel, top highlight, subtle sparkle and navy keyline; transparent background; no text. Gold must clearly out-shine bronze.
- **Notes:** No manifest fallback: while planned, assetUrl() returns a labelled data-URI placeholder so the UI never shows a broken image.

#### `loading.backdrop` — Boot / loading backdrop

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `boot`, `loading`
- **Supply:** 1920 × 1080 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 500.0 KB
- **Goes to:** `public/assets/loading/boot-backdrop.webp` (then set `path` to `assets/loading/boot-backdrop.webp`)
- **Why:** Full-bleed loading image shown while the PWA boots, behind the LOAD OUT mark and the “Packing the van…” line.
- **Art brief:** A bright warehouse loading bay at golden hour: open roller door, loaded truck silhouette with crates, warm yellow bay lights against an electric-blue sky. Keep the upper-left/centre dark-ish and calm for the cream wordmark and loading text; no text, no logos, no characters. Must crop safely to 9:16 centre for phones.
- **Notes:** Mobile crop: keep the focal truck and sky inside the central 56% width.

#### `ui.home.flagship-preview` — Field to Festival featured preview

- **Today:** production shipped — optional upgrade (`public/assets/ui/field-to-festival-preview.png`) · **Version:** 1.0.0 · **Screens:** `home`
- **Supply:** 480 × 303 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 256.0 KB
- **Goes to:** replace `public/assets/ui/field-to-festival-preview.png` or add the new file at the path in the register
- **Why:** Compact actual game scene preview for the direct guided Field to Festival launch card.
- **Art brief:** Compact actual game scene preview for the direct guided Field to Festival launch card.

#### `ui.job.nye-riverside` — NYE Pyro Crew job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/nye-riverside.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/nye-riverside.webp` or add the new file at the path in the register
- **Why:** NYE Pyro Crew on its card, as the job looks when it opens.
- **Art brief:** NYE Pyro Crew on its card, as the job looks when it opens.

#### `ui.job.signal-round` — Signal Check job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/signal-round.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/signal-round.webp` or add the new file at the path in the register
- **Why:** Signal Check on its card, as the job looks when it opens.
- **Art brief:** Signal Check on its card, as the job looks when it opens.

#### `ui.job.sort-cage-round` — Sort It Out job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/sort-cage-round.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/sort-cage-round.webp` or add the new file at the path in the register
- **Why:** Sort It Out on its card, as the job looks when it opens.
- **Art brief:** Sort It Out on its card, as the job looks when it opens.

#### `ui.job.yellow-folding` — Folding Kit job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/yellow-folding.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/yellow-folding.webp` or add the new file at the path in the register
- **Why:** Folding Kit on its card, as the job looks when it opens.
- **Art brief:** Folding Kit on its card, as the job looks when it opens.

#### `ui.job.red-can-round` — Red Can Round job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/red-can-round.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/red-can-round.webp` or add the new file at the path in the register
- **Why:** Red Can Round on its card, as the job looks when it opens.
- **Art brief:** Red Can Round on its card, as the job looks when it opens.

#### `ui.job.water-round` — Water Round job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/water-round.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/water-round.webp` or add the new file at the path in the register
- **Why:** Water Round on its card, as the job looks when it opens.
- **Art brief:** Water Round on its card, as the job looks when it opens.

#### `ui.job.cable-crew` — Cable Crew job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/cable-crew.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/cable-crew.webp` or add the new file at the path in the register
- **Why:** Cable Crew on its card, as the job looks when it opens.
- **Art brief:** Cable Crew on its card, as the job looks when it opens.

#### `ui.job.nye-crew` — Big Wheelie NYE job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/nye-crew.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/nye-crew.webp` or add the new file at the path in the register
- **Why:** Big Wheelie NYE on its card, as the job looks when it opens.
- **Art brief:** Big Wheelie NYE on its card, as the job looks when it opens.

#### `ui.job.drone-crew` — Drone Show Crew job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/drone-crew.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/drone-crew.webp` or add the new file at the path in the register
- **Why:** Drone Show Crew on its card, as the job looks when it opens.
- **Art brief:** Drone Show Crew on its card, as the job looks when it opens.

#### `ui.job.pontoon-crew` — Pontoon Crew job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/pontoon-crew.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/pontoon-crew.webp` or add the new file at the path in the register
- **Why:** Pontoon Crew on its card, as the job looks when it opens.
- **Art brief:** Pontoon Crew on its card, as the job looks when it opens.

#### `ui.job.stadium-changeover` — Stadium Summer Changeover job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/stadium-changeover.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/stadium-changeover.webp` or add the new file at the path in the register
- **Why:** Stadium Summer Changeover on its card, as the job looks when it opens.
- **Art brief:** Stadium Summer Changeover on its card, as the job looks when it opens.

#### `ui.job.telehandler` — Telehandler Crew job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/telehandler.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/telehandler.webp` or add the new file at the path in the register
- **Why:** Telehandler Crew on its card, as the job looks when it opens.
- **Art brief:** Telehandler Crew on its card, as the job looks when it opens.

#### `ui.job.plant-drop` — Plant Drop: Forklift Pair job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/plant-drop.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/plant-drop.webp` or add the new file at the path in the register
- **Why:** Plant Drop: Forklift Pair on its card, as the job looks when it opens.
- **Art brief:** Plant Drop: Forklift Pair on its card, as the job looks when it opens.

#### `ui.job.fizzy-pop-run` — Fizzy Pop Run job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/fizzy-pop-run.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/fizzy-pop-run.webp` or add the new file at the path in the register
- **Why:** Fizzy Pop Run on its card, as the job looks when it opens.
- **Art brief:** Fizzy Pop Run on its card, as the job looks when it opens.

#### `ui.job.field-to-festival` — Field to Festival job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/field-to-festival.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/field-to-festival.webp` or add the new file at the path in the register
- **Why:** Field to Festival on its card, as the job looks when it opens.
- **Art brief:** Field to Festival on its card, as the job looks when it opens.

#### `model.vehicle.plant-lowloader-kit` — Plant transporter kit for SF44

- **Today:** production shipped — optional upgrade (`public/assets/site-service-kit/models/plant-lowloader-kit.glb`) · **Version:** 1.0.0 · **Screens:** `plant-drop`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 960.0 KB
- **Goes to:** replace `public/assets/site-service-kit/models/plant-lowloader-kit.glb` or add the new file at the path in the register
- **Why:** Plant delivery and collection trailer.
- **Art brief:** Plant delivery and collection trailer.
- **Notes:** Original ramps, deck and rigging that attach to the approved SF44 trailer. Game art only.

#### `model.equipment.plant-tie-strap` — Plant tie-down strap

- **Today:** production shipped — optional upgrade (`public/assets/site-service-kit/models/plant-tie-strap.glb`) · **Version:** 1.0.0 · **Screens:** `plant-drop`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 128.0 KB
- **Goes to:** replace `public/assets/site-service-kit/models/plant-tie-strap.glb` or add the new file at the path in the register
- **Why:** Visible tie-down.
- **Art brief:** Visible tie-down.
- **Notes:** Ratchet strap that stretches between two points. Origin at the ring end.

#### `model.vehicle.f25-gas-kit` — F25 forklift, gas powered

- **Today:** production shipped — optional upgrade (`public/assets/site-service-kit/models/f25-gas-kit.glb`) · **Version:** 1.0.0 · **Screens:** `plant-drop`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/site-service-kit/models/f25-gas-kit.glb` or add the new file at the path in the register
- **Why:** Gas version of the standard counterbalance.
- **Art brief:** Gas version of the standard counterbalance.
- **Notes:** Approved F25 counterbalance with a rear gas cylinder on a swing-out cradle. Driving, mast, tilt and side-shift stay exactly as they are. Game art only.

#### `model.vehicle.truck-forklift` — Truck-mounted forklift

- **Today:** production shipped — optional upgrade (`public/assets/site-service-kit/models/truck-forklift.glb`) · **Version:** 1.0.0 · **Screens:** `barrier-logistics`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/site-service-kit/models/truck-forklift.glb` or add the new file at the path in the register
- **Why:** The forklift that rides on the back of the SteelShield crew's own lorry.
- **Art brief:** The forklift that rides on the back of the SteelShield crew's own lorry.
- **Notes:** Three wheels, mast that slides forward between low front legs, operator on the left. Hangs on the lorry by its forks. Game art only.

#### `model.equipment.forklift-gas-cylinder` — Forklift gas cylinder

- **Today:** production shipped — optional upgrade (`public/assets/site-service-kit/models/forklift-gas-cylinder.glb`) · **Version:** 1.0.0 · **Screens:** `plant-drop`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 128.0 KB
- **Goes to:** replace `public/assets/site-service-kit/models/forklift-gas-cylinder.glb` or add the new file at the path in the register
- **Why:** Counted fuel stock for the gas F25.
- **Art brief:** Counted fuel stock for the gas F25.
- **Notes:** Original exchangeable cylinder for the gas F25. One counted stock item, full or empty by game state. No real brand or handling information. Game art only.

#### `model.equipment.gas-cylinder-cage` — Gas cylinder cage

- **Today:** production shipped — optional upgrade (`public/assets/site-service-kit/models/gas-cylinder-cage.glb`) · **Version:** 1.0.0 · **Screens:** `plant-drop`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/site-service-kit/models/gas-cylinder-cage.glb` or add the new file at the path in the register
- **Why:** Where forklift cylinders are kept and counted.
- **Art brief:** Where forklift cylinders are kept and counted.
- **Notes:** Original lockable mesh cage for six counted forklift cylinders. Game art only, not a storage standard.

#### `model.equipment.stage-rolling-riser` — Rolling riser, 8 × 4 ft

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/stage-rolling-riser.glb`) · **Version:** 1.0.0 · **Screens:** `band-changeover`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/stage-rolling-riser.glb` or add the new file at the path in the register
- **Why:** The wheeled deck a band is set up on side stage, then rolled into place.
- **Art brief:** The wheeled deck a band is set up on side stage, then rolled into place.
- **Notes:** Lattice-sided 8 × 4 ft deck on four castor legs, 0.9 m high. Game art only.

#### `model.equipment.stage-riser-steps` — Riser access steps with handrails

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/stage-riser-steps.glb`) · **Version:** 1.0.0 · **Screens:** `band-changeover`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/stage-riser-steps.glb` or add the new file at the path in the register
- **Why:** Short steps that go up to the rolling riser.
- **Art brief:** Short steps that go up to the rolling riser.
- **Notes:** Three treads, 0.9 m rise, green edge tape, a handrail each side. Game art only.

#### `model.equipment.stage-deck-trolley-empty` — Deck trolley, empty

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/stage-deck-trolley-empty.glb`) · **Version:** 1.0.0 · **Screens:** `band-changeover`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/stage-deck-trolley-empty.glb` or add the new file at the path in the register
- **Why:** Wheels decks on and off the stage.
- **Art brief:** Wheels decks on and off the stage.
- **Notes:** Wheeled 8 × 4 ft bed with a black end frame and push bar at each end. Game art only.

#### `model.equipment.stage-deck-trolley-loaded` — Deck trolley with seven decks

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/stage-deck-trolley-loaded.glb`) · **Version:** 1.0.0 · **Screens:** `band-changeover`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/stage-deck-trolley-loaded.glb` or add the new file at the path in the register
- **Why:** The same trolley stacked for the push.
- **Art brief:** The same trolley stacked for the push.
- **Notes:** Seven loose 8 × 4 ft decks, each its own node sharing one mesh. Game art only.

#### `model.equipment.stage-fan` — Stage fan on its case

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/stage-fan.glb`) · **Version:** 1.0.0 · **Screens:** `band-changeover`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/stage-fan.glb` or add the new file at the path in the register
- **Why:** Side-stage fan that moves haze and cools the band.
- **Art brief:** Side-stage fan that moves haze and cools the band.
- **Notes:** Round fan in an eight-sided front, on a yoke and a black flight case. Game art only.

#### `model.equipment.stage-impact-driver` — Cordless impact driver

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/stage-impact-driver.glb`) · **Version:** 1.0.0 · **Screens:** `band-changeover`, `rigger`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/stage-impact-driver.glb` or add the new file at the path in the register
- **Why:** Crew tool for bolting decks and legs.
- **Art brief:** Crew tool for bolting decks and legs.
- **Notes:** Generic charcoal and cream tool with a socket bit. No maker. Game art only.

#### `model.equipment.stage-marking-tape` — Floor marking tape and marks

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/stage-marking-tape.glb`) · **Version:** 1.0.0 · **Screens:** `band-changeover`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/stage-marking-tape.glb` or add the new file at the path in the register
- **Why:** Tape roll and the marks that show where a riser lands.
- **Art brief:** Tape roll and the marks that show where a riser lands.
- **Notes:** Bright green roll plus a torn corner mark and a cross mark. Game art only.

#### `model.equipment.stage-warning-tape` — Warning tape and posts

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/stage-warning-tape.glb`) · **Version:** 1.0.0 · **Screens:** `rigger`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/stage-warning-tape.glb` or add the new file at the path in the register
- **Why:** Keeps people out from under the lift and back from a stage edge.
- **Art brief:** Keeps people out from under the lift and back from a stage edge.
- **Notes:** Two weighted posts and a strip reading CAUTION / KEEP CLEAR. Game art only.

#### `model.equipment.stage-ballast-block` — Tall concrete ballast block

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/stage-ballast-block.glb`) · **Version:** 1.0.0 · **Screens:** `rigger`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/stage-ballast-block.glb` or add the new file at the path in the register
- **Why:** Heavy block seen under the stage, holding the roof legs down.
- **Art brief:** Heavy block seen under the stage, holding the roof legs down.
- **Notes:** Cast block with fork slots and two sunk lifting loops. Larger, plainer companion to festival-ballast. Game art only.

#### `model.equipment.crowd-barrier-mesh` — Mesh-filled crowd barrier

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/crowd-barrier-mesh.glb`) · **Version:** 1.0.0 · **Screens:** `barrier-crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/crowd-barrier-mesh.glb` or add the new file at the path in the register
- **Why:** Pedestrian barrier filled with welded mesh.
- **Art brief:** Pedestrian barrier filled with welded mesh.
- **Notes:** Same height and length class as the plain pedestrian barrier, with hooks one end and eyes the other. Game art only.

#### `model.equipment.stage-running-order-board` — Running order board

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/stage-running-order-board.glb`) · **Version:** 1.0.0 · **Screens:** `band-changeover`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/stage-running-order-board.glb` or add the new file at the path in the register
- **Why:** Shows the game’s own made-up running order.
- **Art brief:** Shows the game’s own made-up running order.
- **Notes:** Clipboard with a blank sheet, clip, marker and folding back leg. Game art only.

#### `model.equipment.show-drone` — Show drone (crowd version)

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/show-drone.glb`) · **Version:** 1.0.0 · **Screens:** `drone-crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/show-drone.glb` or add the new file at the path in the register
- **Why:** Light version for whole fields of drones.
- **Art brief:** Light version for whole fields of drones.
- **Notes:** Frosted body that glows, red and grey propeller pairs, black legs. Game art only.

#### `model.equipment.show-drone-close` — Show drone (close-up version)

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/show-drone-close.glb`) · **Version:** 1.0.0 · **Screens:** `drone-crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/show-drone-close.glb` or add the new file at the path in the register
- **Why:** Same drone for the pit bench and close cameras.
- **Art brief:** Same drone for the pit bench and close cameras.
- **Notes:** As show-drone with motors, screws, leads and curved legs. Game art only.

#### `model.equipment.led-mesh-panel-500` — LED mesh panel, 500 mm

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/led-mesh-panel-500.glb`) · **Version:** 1.0.0 · **Screens:** `led-crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/led-mesh-panel-500.glb` or add the new file at the path in the register
- **Why:** See-through screen panel, seen from behind on stage.
- **Art brief:** See-through screen panel, seen from behind on stage.
- **Notes:** Open louvre panel in the same 500 mm family as led-cabinet-500. Game art only.

#### `model.equipment.led-mesh-panel-1000` — LED mesh panel, 1000 mm

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/led-mesh-panel-1000.glb`) · **Version:** 1.0.0 · **Screens:** `led-crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/led-mesh-panel-1000.glb` or add the new file at the path in the register
- **Why:** See-through screen panel, seen from behind on stage.
- **Art brief:** See-through screen panel, seen from behind on stage.
- **Notes:** Open louvre panel in the same 500 mm family as led-cabinet-1000. Game art only.

#### `model.equipment.stage-riser-skirt-hung` — Riser skirt, hung

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/stage-riser-skirt-hung.glb`) · **Version:** 1.0.0 · **Screens:** `band-changeover`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/stage-riser-skirt-hung.glb` or add the new file at the path in the register
- **Why:** Black cloth that hides the legs once the riser is in place.
- **Art brief:** Black cloth that hides the legs once the riser is in place.
- **Notes:** Heavy black cloth in soft folds for the long edge of a 0.9 m riser. Game art only.

#### `model.equipment.stage-riser-skirt-rolled` — Riser skirt, rolled and tied

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/stage-riser-skirt-rolled.glb`) · **Version:** 1.0.0 · **Screens:** `band-changeover`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/stage-riser-skirt-rolled.glb` or add the new file at the path in the register
- **Why:** The same cloth as carried and packed.
- **Art brief:** The same cloth as carried and packed.
- **Notes:** Rolled cloth with two ties. Game art only.

#### `model.equipment.stage-lighting-cart` — Lighting cart

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/stage-lighting-cart.glb`) · **Version:** 1.0.0 · **Screens:** `band-changeover`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/stage-lighting-cart.glb` or add the new file at the path in the register
- **Why:** Rolls a whole row of moving lights on or off in one push.
- **Art brief:** Rolls a whole row of moving lights on or off in one push.
- **Notes:** 4 m low truss on six braked castors, uprights and a double push rail, black cloth on the ends. Comes without lights. Game art only.

#### `model.equipment.wheel-pod-light` — Pod light

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/wheel-pod-light.glb`) · **Version:** 1.0.0 · **Screens:** `nye-crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/wheel-pod-light.glb` or add the new file at the path in the register
- **Why:** The light that goes in a pod of the big wheel: a big moving light and a strobe strapped to a low wheeled platform.
- **Art brief:** The light that goes in a pod of the big wheel: a big moving light and a strobe strapped to a low wheeled platform.
- **Notes:** The platform is 0.70 × 1.20 m: the length is a GUESS (UNIT in src/nye/wheelie-plan.ts follows it). The game writes the pod number on the two white cards. Game art only.

#### `model.equipment.wheel-pod-light-far` — Pod light (plainer, for far off)

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/wheel-pod-light-far.glb`) · **Version:** 1.0.0 · **Screens:** `nye-crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 288.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/wheel-pod-light-far.glb` or add the new file at the path in the register
- **Why:** The light that goes in a pod of the big wheel: the plainer one, from about 8 metres on.
- **Art brief:** The light that goes in a pod of the big wheel: the plainer one, from about 8 metres on.
- **Notes:** The platform is 0.70 × 1.20 m: the length is a GUESS (UNIT in src/nye/wheelie-plan.ts follows it). The game writes the pod number on the two white cards. Game art only.

#### `model.equipment.heras-green-cloth` — Green cloth for a Heras panel

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/heras-green-cloth.glb`) · **Version:** 1.0.0 · **Screens:** `barrier-crew`, `toilet-compound`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/heras-green-cloth.glb` or add the new file at the path in the register
- **Why:** Netting that stops people seeing through a fence.
- **Art brief:** Netting that stops people seeing through a fence.
- **Notes:** See-through green netting with hems, eyelets and cable ties. Game art only.

#### `model.equipment.crew-phone` — Crew phone

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/crew-phone.glb`) · **Version:** 1.0.0 · **Screens:** `crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/crew-phone.glb` or add the new file at the path in the register
- **Why:** Something for a crew member to look at or talk into.
- **Art brief:** Something for a crew member to look at or talk into.
- **Notes:** Original phone with a call-list screen and an invented site plan. Game art only.

#### `model.equipment.event-mat` — Event mat

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/event-mat.glb`) · **Version:** 1.0.0 · **Screens:** `yard`, `site-crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/event-mat.glb` or add the new file at the path in the register
- **Why:** Grey plastic mat that is laid by hand to make a clean floor or walkway.
- **Art brief:** Grey plastic mat that is laid by hand to make a clean floor or walkway.
- **Notes:** Square 1.22 m mat, 38 mm thick, about 20 kg, fine tread on top and an open ribbed core underneath. Game art only.

#### `model.equipment.event-mat-pallet` — Pallet of event mats

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/event-mat-pallet.glb`) · **Version:** 1.0.0 · **Screens:** `yard`, `site-crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/event-mat-pallet.glb` or add the new file at the path in the register
- **Why:** A delivery of sixty mats.
- **Art brief:** A delivery of sixty mats.
- **Notes:** Two stacks of thirty mats, 1.14 m of matting on a 2.44 m timber pallet, strapped. Game art only.

#### `model.equipment.event-mat-field` — Event matting, laid

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/event-mat-field.glb`) · **Version:** 1.0.0 · **Screens:** `yard`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/event-mat-field.glb` or add the new file at the path in the register
- **Why:** Cheap floor for covering whole yards.
- **Art brief:** Cheap floor for covering whole yards.
- **Notes:** Four by four mats laid and locked, with small dark fasteners at the joints. One mesh, one material, 40 triangles. Game art only.

#### `model.equipment.strapping-tool` — Hand strapping tool

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/strapping-tool.glb`) · **Version:** 1.0.0 · **Screens:** `yard`, `site-crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/strapping-tool.glb` or add the new file at the path in the register
- **Why:** Pulls a plastic strap tight round a pallet and seals it.
- **Art brief:** Pulls a plastic strap tight round a pallet and seals it.
- **Notes:** One combined hand tensioner and sealer for plastic strap. Size taken from public listings of 12 to 19 mm tools (385 × 62 × 207 mm); the strap path is widened to 32 mm to suit the straps on the matting pallet. Game art only.

#### `model.equipment.strapping-trolley` — Strapping reel trolley

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/strapping-trolley.glb`) · **Version:** 1.0.0 · **Screens:** `yard`, `site-crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/strapping-trolley.glb` or add the new file at the path in the register
- **Why:** Carries the strap, the hand tool and spare buckles round the yard.
- **Art brief:** Carries the strap, the hand tool and spare buckles round the yard.
- **Notes:** Two-wheeled dispenser with a 406 mm core reel and an open tool tray, about 1 m high as public listings give. Game art only.

#### `model.equipment.pallet-strap-loop` — Pallet strap, one loop

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/pallet-strap-loop.glb`) · **Version:** 1.0.0 · **Screens:** `yard`, `site-crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/pallet-strap-loop.glb` or add the new file at the path in the register
- **Why:** One strap going on or coming off the matting pallet.
- **Art brief:** One strap going on or coming off the matting pallet.
- **Notes:** Black 32 mm strap round the matting pallet and under its top boards, with buckle and tail. Game art only.

#### `model.equipment.strap-offcut` — Strap offcut

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/strap-offcut.glb`) · **Version:** 1.0.0 · **Screens:** `yard`, `cleaners`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/strap-offcut.glb` or add the new file at the path in the register
- **Why:** Litter left after a pallet is cut open.
- **Art brief:** Litter left after a pallet is cut open.
- **Notes:** Snipped flat piece of the same black strap. Game art only.

#### `model.equipment.fork-extensions` — Fork extensions, pair

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/fork-extensions.glb`) · **Version:** 1.0.0 · **Screens:** `yard`, `barrier-crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/fork-extensions.glb` or add the new file at the path in the register
- **Why:** Slip over the forks of the F25 to reach a deeper load.
- **Art brief:** Slip over the forks of the F25 to reach a deeper load.
- **Notes:** Steel sleeves with 5 mm plate, open at the heel, tapered at the tip, worn paint. 1.775 m from heel to tip: the 1.135 m fork fills 63.9 percent, above the usual 60 percent rule (AS 2359.15, also given in a truck maker manual). Game art only.

#### `model.equipment.fork-extensions-stored` — Fork extensions, stored

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/fork-extensions-stored.glb`) · **Version:** 1.0.0 · **Screens:** `yard`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/fork-extensions-stored.glb` or add the new file at the path in the register
- **Why:** The pair put away in the yard.
- **Art brief:** The pair put away in the yard.
- **Notes:** The same two sleeves lying flat on two timber bearers with the pins in. Game art only.

#### `model.vehicle.festival-vip-saloon` — VIP saloon

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/festival-vip-saloon.glb`) · **Version:** 1.0.0 · **Screens:** `field-to-festival`, `creative-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/festival-vip-saloon.glb` or add the new file at the path in the register
- **Why:** Brings two VIP guests to the festival drop-off.
- **Art brief:** Brings two VIP guests to the festival drop-off.
- **Notes:** Original luxury saloon with dark glass and a rear door that opens at the kerb.

#### `model.vehicle.festival-vip-limo` — Stretch limousine

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/festival-vip-limo.glb`) · **Version:** 1.0.0 · **Screens:** `field-to-festival`, `creative-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/festival-vip-limo.glb` or add the new file at the path in the register
- **Why:** Brings four VIP guests to the festival drop-off.
- **Art brief:** Brings four VIP guests to the festival drop-off.
- **Notes:** The VIP saloon with a longer middle, sharing its lamps, wheels, doors and trim.

#### `model.vehicle.festival-vip-minibus` — Blacked-out minibus

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/festival-vip-minibus.glb`) · **Version:** 1.0.0 · **Screens:** `field-to-festival`, `creative-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/festival-vip-minibus.glb` or add the new file at the path in the register
- **Why:** Brings five VIP guests to the festival drop-off.
- **Art brief:** Brings five VIP guests to the festival drop-off.
- **Notes:** Black minibus with blacked-out windows and a sliding side door.

#### `model.equipment.work-gloves` — Work gloves and sleeve

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/work-gloves.glb`) · **Version:** 1.0.0 · **Screens:** `rigger`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 150.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/work-gloves.glb` or add the new file at the path in the register
- **Why:** Hands for close-ups on hands-on jobs: gripping a pin, gripping a handle or tube, and flat on a surface.
- **Art brief:** Hands for close-ups on hands-on jobs: gripping a pin, gripping a handle or tube, and flat on a surface.
- **Notes:** One right hand in three poses. The left hand is the same shape mirrored. Drive it with src/plant/work-gloves.ts. Game art only.

#### `model.equipment.seating-stacking-chair` — Padded stacking chair

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/seating-stacking-chair.glb`) · **Version:** 1.0.0 · **Screens:** `chair-clear-up`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 72.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/seating-stacking-chair.glb` or add the new file at the path in the register
- **Why:** The chair lifted, stacked and wheeled away in Chair Clear-up, drawn as instances.
- **Art brief:** The chair lifted, stacked and wheeled away in Chair Clear-up, drawn as instances.
- **Notes:** Each chair in a stack sits 0.12 m above and 0.012 m in front of the one below. Game art only.

#### `model.equipment.seating-chair-stack-mover` — Chair stack mover

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/seating-chair-stack-mover.glb`) · **Version:** 1.0.0 · **Screens:** `chair-clear-up`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 128.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/seating-chair-stack-mover.glb` or add the new file at the path in the register
- **Why:** The two-wheel frame that carries one stack of chairs to the bay in Chair Clear-up.
- **Art brief:** The two-wheel frame that carries one stack of chairs to the bay in Chair Clear-up.
- **Notes:** The middle of the stack stands 0.43 m in front of the frame. It tips about the axle, 0.11 m up and 0.10 m behind the frame. Game art only.

#### `model.equipment.festival-litter` — Festival litter set

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/festival-litter.glb`) · **Version:** 1.0.0 · **Screens:** `field-to-festival`, `creative-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 128.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/festival-litter.glb` or add the new file at the path in the register
- **Why:** What guests drop and the cleaning crew clears.
- **Art brief:** What guests drop and the cleaning crew clears.
- **Notes:** Eight small shapes drawn as shared instances, one draw each.

#### `model.crew.terry` — Terry, site crew

- **Today:** production shipped — optional upgrade (`public/assets/models/crew/terry-3a644291.glb`) · **Version:** 1.0.0 · **Screens:** `car-park-shift`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.34 MB
- **Goes to:** replace `public/assets/models/crew/terry-3a644291.glb` or add the new file at the path in the register
- **Why:** Site crew person with bones and a talking face, worn over the plain working figure.
- **Art brief:** Site crew person with bones and a talking face, worn over the plain working figure.
- **Notes:** If it does not load, the plain figure stays.

#### `model.crew.lee` — Lee, event security

- **Today:** production shipped — optional upgrade (`public/assets/models/crew/lee-42a4fe49.glb`) · **Version:** 1.0.0 · **Screens:** `car-park-shift`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.43 MB
- **Goes to:** replace `public/assets/models/crew/lee-42a4fe49.glb` or add the new file at the path in the register
- **Why:** Security on the gate with bones and a talking face, worn over the plain working figure in Car Park Open.
- **Art brief:** Security on the gate with bones and a talking face, worn over the plain working figure in Car Park Open.
- **Notes:** If it does not load, the plain figure stays.

#### `model.crew.dog` — Security dog

- **Today:** production shipped — optional upgrade (`public/assets/models/crew/dog-868cea30.glb`) · **Version:** 1.0.0 · **Screens:** `car-park`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.43 MB
- **Goes to:** replace `public/assets/models/crew/dog-868cea30.glb` or add the new file at the path in the register
- **Why:** The guard dog on the car park gate with Lee: walks, sits, watches and wags.
- **Art brief:** The guard dog on the car park gate with Lee: walks, sits, watches and wags.
- **Notes:** If it does not load, the gate has no dog and the job plays on.

#### `model.crew.pigeon` — Pigeon

- **Today:** production shipped — optional upgrade (`public/assets/models/crew/pigeon-ea2d3e41.glb`) · **Version:** 1.0.0 · **Screens:** `car-park`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 488.3 KB
- **Goes to:** replace `public/assets/models/crew/pigeon-ea2d3e41.glb` or add the new file at the path in the register
- **Why:** The pigeons feeding in the car park: they walk, peck, go up when a car or a person comes close, and come back.
- **Art brief:** The pigeons feeding in the car park: they walk, peck, go up when a car or a person comes close, and come back.
- **Notes:** If it does not load, there are no pigeons and the job plays on.

#### `model.crew.rat` — Site rat

- **Today:** production shipped — optional upgrade (`public/assets/models/crew/rat-cb442309.glb`) · **Version:** 1.0.0 · **Screens:** `living-festival`, `rubbish-round`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 400.0 KB
- **Goes to:** replace `public/assets/models/crew/rat-cb442309.glb` or add the new file at the path in the register
- **Why:** The rats that come out when a site is left dirty and run off when it is cleaned. In the Rubbish Round.
- **Art brief:** The rats that come out when a site is left dirty and run off when it is cleaned. In the Rubbish Round.
- **Notes:** Up to five at once, as many as the rubbish is worth. If it does not load, there are no rats and the job plays on.

#### `model.crew.sam` — Sam, health and safety

- **Today:** production shipped — optional upgrade (`public/assets/models/crew/sam-e1cefd16.glb`) · **Version:** 1.0.0 · **Screens:** `living-festival`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.43 MB
- **Goes to:** replace `public/assets/models/crew/sam-e1cefd16.glb` or add the new file at the path in the register
- **Why:** The health and safety man with bones and a talking face, worn over the plain working figure in the Living festival.
- **Art brief:** The health and safety man with bones and a talking face, worn over the plain working figure in the Living festival.
- **Notes:** If it does not load, the plain figure stays.

#### `model.crew.dj` — The DJ

- **Today:** production shipped — optional upgrade (`public/assets/models/crew/dj-c2571238.glb`) · **Version:** 1.0.0 · **Screens:** `working-site`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.43 MB
- **Goes to:** replace `public/assets/models/crew/dj-c2571238.glb` or add the new file at the path in the register
- **Why:** The DJ with bones and a talking face, worn over the plain figure behind the decks on the main stage.
- **Art brief:** The DJ with bones and a talking face, worn over the plain figure behind the decks on the main stage.
- **Notes:** If it does not load, the plain figure stays.

#### `model.crew.rosa` — Rosa from the food van

- **Today:** production shipped — optional upgrade (`public/assets/models/crew/rosa-7100549f.glb`) · **Version:** 1.0.0 · **Screens:** `working-site`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.43 MB
- **Goes to:** replace `public/assets/models/crew/rosa-7100549f.glb` or add the new file at the path in the register
- **Why:** Rosa with bones, a talking face and eyes that move, worn over the plain figure behind the food van's counter on the main stage site.
- **Art brief:** Rosa with bones, a talking face and eyes that move, worn over the plain figure behind the food van's counter on the main stage site.
- **Notes:** If it does not load, the plain figure stays.

#### `model.crew.maya` — Maya, stage manager

- **Today:** production shipped — optional upgrade (`public/assets/models/crew/maya-8fdac99c.glb`) · **Version:** 1.0.0 · **Screens:** `living-festival`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.43 MB
- **Goes to:** replace `public/assets/models/crew/maya-8fdac99c.glb` or add the new file at the path in the register
- **Why:** Stage manager with bones and a talking face, worn over the plain working figure in the Living festival.
- **Art brief:** Stage manager with bones and a talking face, worn over the plain working figure in the Living festival.
- **Notes:** If it does not load, the plain figure stays.

#### `model.crew.colin` — Colin, truck driver

- **Today:** production shipped — optional upgrade (`public/assets/models/crew/colin-87b1de39.glb`) · **Version:** 1.0.0 · **Screens:** `flooring-crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.34 MB
- **Goes to:** replace `public/assets/models/crew/colin-87b1de39.glb` or add the new file at the path in the register
- **Why:** Truck driver in a flat cap with a big beard, with bones, a talking face and eyes that move, at the wheel of the first vehicle over the new road at the end of Flooring Crew.
- **Art brief:** Truck driver in a flat cap with a big beard, with bones, a talking face and eyes that move, at the wheel of the first vehicle over the new road at the end of Flooring Crew.
- **Notes:** If it does not load, the plain driver stays and the picture keeps to the truck.

#### `model.crew.sound` — The sound man

- **Today:** production shipped — optional upgrade (`public/assets/models/crew/sound-adae4c92.glb`) · **Version:** 1.0.0 · **Screens:** `site-crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.34 MB
- **Goes to:** replace `public/assets/models/crew/sound-adae4c92.glb` or add the new file at the path in the register
- **Why:** Festival sound engineer with a black beard, moustache and top bun, headphones with one cup off the ear, faded black T-shirt, dark shorts, and a torch and two rolls of tape on the belt, with bones, a talking face and eyes that move. Ready for a job, not in one yet.
- **Art brief:** Festival sound engineer with a black beard, moustache and top bun, headphones with one cup off the ear, faded black T-shirt, dark shorts, and a torch and two rolls of tape on the belt, with bones, a talking face and eyes that move. Ready for a job, not in one yet.
- **Notes:** If it does not load, the plain figure stays.

#### `model.crew.medic` — The medic

- **Today:** production shipped — optional upgrade (`public/assets/models/crew/medic-a4786704.glb`) · **Version:** 1.0.0 · **Screens:** `site-crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.34 MB
- **Goes to:** replace `public/assets/models/crew/medic-a4786704.glb` or add the new file at the path in the register
- **Why:** On-site medic in a green uniform with a first-aid pouch and purple gloves on the belt, black hair in a ponytail, with bones, a talking face and eyes that move. Ready for a job, not in one yet.
- **Art brief:** On-site medic in a green uniform with a first-aid pouch and purple gloves on the belt, black hair in a ponytail, with bones, a talking face and eyes that move. Ready for a job, not in one yet.
- **Notes:** If it does not load, the plain figure stays.

#### `model.crew.jake` — Jake, the young lad

- **Today:** production shipped — optional upgrade (`public/assets/models/crew/jake-6c1949ac.glb`) · **Version:** 1.0.0 · **Screens:** `site-crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.34 MB
- **Goes to:** replace `public/assets/models/crew/jake-6c1949ac.glb` or add the new file at the path in the register
- **Why:** Young site hand in a white hat, puffer jacket and an orange hi-vis vest hung half on, with bones, a talking face and eyes that move. Works the pit barriers with Terry.
- **Art brief:** Young site hand in a white hat, puffer jacket and an orange hi-vis vest hung half on, with bones, a talking face and eyes that move. Works the pit barriers with Terry.
- **Notes:** If it does not load, the plain figure stays.

#### `model.crew.rigger` — The rigger

- **Today:** production shipped — optional upgrade (`public/assets/models/crew/rigger-f3a4c8f9.glb`) · **Version:** 1.0.0 · **Screens:** `truss-hoists`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.72 MB
- **Goes to:** replace `public/assets/models/crew/rigger-f3a4c8f9.glb` or add the new file at the path in the register
- **Why:** Rigger in a climbing helmet and full harness, with bones and a talking face, who comes down a rope at the end of Truss and Hoists.
- **Art brief:** Rigger in a climbing helmet and full harness, with bones and a talking face, who comes down a rope at the end of Truss and Hoists.
- **Notes:** If it does not load, nobody comes down and the points follow at once.

#### `model.vehicle.dustbin-lorry` — Dustbin lorry

- **Today:** production shipped — optional upgrade (`public/assets/cleaning-kit/models/dustbin-lorry.glb`) · **Version:** 1.0.0 · **Screens:** `rubbish-round`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 768.0 KB
- **Goes to:** replace `public/assets/cleaning-kit/models/dustbin-lorry.glb` or add the new file at the path in the register
- **Why:** Rear-loading lorry that lifts, tips and takes away the site rubbish.
- **Art brief:** Rear-loading lorry that lifts, tips and takes away the site rubbish.
- **Notes:** Teal and cream lorry with an open hopper, a bin lift with hooks, a packer blade and a tailgate that swings up. Moved by src/refuse/refuse-rig.ts.

#### `model.equipment.big-wheeled-bin` — Big four-wheeled bin

- **Today:** production shipped — optional upgrade (`public/assets/cleaning-kit/models/big-wheeled-bin.glb`) · **Version:** 1.0.0 · **Screens:** `rubbish-round`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 384.0 KB
- **Goes to:** replace `public/assets/cleaning-kit/models/big-wheeled-bin.glb` or add the new file at the path in the register
- **Why:** The big bin that black bags go into and the dustbin lorry tips.
- **Art brief:** The big bin that black bags go into and the dustbin lorry tips.
- **Notes:** Hook lip on the front, hinged lid, two braked and two plain swivel wheels, and three heaps of bags to show how full it is.

#### `model.equipment.refuse-bags` — Black refuse bags

- **Today:** production shipped — optional upgrade (`public/assets/cleaning-kit/models/refuse-bags.glb`) · **Version:** 1.0.0 · **Screens:** `rubbish-round`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 192.0 KB
- **Goes to:** replace `public/assets/cleaning-kit/models/refuse-bags.glb` or add the new file at the path in the register
- **Why:** New, open, full and piled black bags, and the bag and rubbish inside a site litter bin.
- **Art brief:** New, open, full and piled black bags, and the bag and rubbish inside a site litter bin.
- **Notes:** Seven separate pieces drawn as shared instances, one draw each. bag-liner and bin-rubbish fit cleaning-litter-bin; raise bin-rubbish to fill it.

#### `model.equipment.rig-pickle-control` — Pickle motor control

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/rig-pickle-control.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `truss-hoists`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 192.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/rig-pickle-control.glb` or add the new file at the path in the register
- **Why:** A small hand control on its own lead: green for up, red for down. The rigger runs a chain motor from where they stand. In the rigger’s right hand at the hoist control in Truss and Hoists, and on the kit shelf.
- **Art brief:** A small hand control on its own lead: green for up, red for down. The rigger runs a chain motor from where they stand. In the rigger’s right hand at the hoist control in Truss and Hoists, and on the kit shelf.
- **Notes:** Plain colours, no pictures, no maker’s name. Game art only, not lifting advice.

#### `model.equipment.rig-beam-padding` — Beam-edge padding

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/rig-beam-padding.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `truss-hoists`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 192.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/rig-beam-padding.glb` or add the new file at the path in the register
- **Why:** A thick quilted sleeve tied round a steel beam, so its edges cannot rub the strap. Round the roof steel under every strap in Truss and Hoists, and on the kit shelf.
- **Art brief:** A thick quilted sleeve tied round a steel beam, so its edges cannot rub the strap. Round the roof steel under every strap in Truss and Hoists, and on the kit shelf.
- **Notes:** Plain colours, no pictures, no maker’s name. Game art only, not lifting advice.

#### `model.equipment.cable-flight-case` — Cable flight case

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/cable-flight-case.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `cable-crew`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/cable-flight-case.glb` or add the new file at the path in the register
- **Why:** A wheeled black flight case for long cable: silver edging, ball corners, sprung handles and twist latches let into the panels, a hinged lid and a pile of black cable inside. The trunk in Cable Crew, and on the kit shelf.
- **Art brief:** A wheeled black flight case for long cable: silver edging, ball corners, sprung handles and twist latches let into the panels, a hinged lid and a pile of black cable inside. The trunk in Cable Crew, and on the kit shelf.
- **Notes:** Plain colours, no pictures, no maker’s name. Supplied with the lid open. What the slot in each end is for is not known: nothing uses it.

#### `ui.crew.jim` — Jim on the crew wall

- **Today:** production shipped — optional upgrade (`public/assets/ui/crew/jim.webp`) · **Version:** 1.0.0 · **Screens:** `crew`
- **Supply:** 480 × 560 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 80.0 KB
- **Goes to:** replace `public/assets/ui/crew/jim.webp` or add the new file at the path in the register
- **Why:** Jim, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Art brief:** Jim, chest up, for the crew wall. The same picture blacked out is their outline until they are met.

#### `ui.crew.terry` — Terry on the crew wall

- **Today:** production shipped — optional upgrade (`public/assets/ui/crew/terry.webp`) · **Version:** 1.0.0 · **Screens:** `crew`
- **Supply:** 480 × 560 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 80.0 KB
- **Goes to:** replace `public/assets/ui/crew/terry.webp` or add the new file at the path in the register
- **Why:** Terry, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Art brief:** Terry, chest up, for the crew wall. The same picture blacked out is their outline until they are met.

#### `ui.crew.jake` — Jake on the crew wall

- **Today:** production shipped — optional upgrade (`public/assets/ui/crew/jake.webp`) · **Version:** 1.0.0 · **Screens:** `crew`
- **Supply:** 480 × 560 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 80.0 KB
- **Goes to:** replace `public/assets/ui/crew/jake.webp` or add the new file at the path in the register
- **Why:** Jake, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Art brief:** Jake, chest up, for the crew wall. The same picture blacked out is their outline until they are met.

#### `ui.crew.rigger` — Rigger on the crew wall

- **Today:** production shipped — optional upgrade (`public/assets/ui/crew/rigger.webp`) · **Version:** 1.0.0 · **Screens:** `crew`
- **Supply:** 480 × 560 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 80.0 KB
- **Goes to:** replace `public/assets/ui/crew/rigger.webp` or add the new file at the path in the register
- **Why:** Rigger, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Art brief:** Rigger, chest up, for the crew wall. The same picture blacked out is their outline until they are met.

#### `ui.crew.maya` — Maya on the crew wall

- **Today:** production shipped — optional upgrade (`public/assets/ui/crew/maya.webp`) · **Version:** 1.0.0 · **Screens:** `crew`
- **Supply:** 480 × 560 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 80.0 KB
- **Goes to:** replace `public/assets/ui/crew/maya.webp` or add the new file at the path in the register
- **Why:** Maya, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Art brief:** Maya, chest up, for the crew wall. The same picture blacked out is their outline until they are met.

#### `ui.crew.dj` — DJ on the crew wall

- **Today:** production shipped — optional upgrade (`public/assets/ui/crew/dj.webp`) · **Version:** 1.0.0 · **Screens:** `crew`
- **Supply:** 480 × 560 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 80.0 KB
- **Goes to:** replace `public/assets/ui/crew/dj.webp` or add the new file at the path in the register
- **Why:** DJ, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Art brief:** DJ, chest up, for the crew wall. The same picture blacked out is their outline until they are met.

#### `ui.crew.colin` — Colin on the crew wall

- **Today:** production shipped — optional upgrade (`public/assets/ui/crew/colin.webp`) · **Version:** 1.0.0 · **Screens:** `crew`
- **Supply:** 480 × 560 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 80.0 KB
- **Goes to:** replace `public/assets/ui/crew/colin.webp` or add the new file at the path in the register
- **Why:** Colin, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Art brief:** Colin, chest up, for the crew wall. The same picture blacked out is their outline until they are met.

#### `ui.crew.rosa` — Rosa on the crew wall

- **Today:** production shipped — optional upgrade (`public/assets/ui/crew/rosa.webp`) · **Version:** 1.0.0 · **Screens:** `crew`
- **Supply:** 480 × 560 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 80.0 KB
- **Goes to:** replace `public/assets/ui/crew/rosa.webp` or add the new file at the path in the register
- **Why:** Rosa, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Art brief:** Rosa, chest up, for the crew wall. The same picture blacked out is their outline until they are met.

#### `ui.crew.lee` — Lee on the crew wall

- **Today:** production shipped — optional upgrade (`public/assets/ui/crew/lee.webp`) · **Version:** 1.0.0 · **Screens:** `crew`
- **Supply:** 480 × 560 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 80.0 KB
- **Goes to:** replace `public/assets/ui/crew/lee.webp` or add the new file at the path in the register
- **Why:** Lee, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Art brief:** Lee, chest up, for the crew wall. The same picture blacked out is their outline until they are met.

#### `ui.crew.sam` — Sam on the crew wall

- **Today:** production shipped — optional upgrade (`public/assets/ui/crew/sam.webp`) · **Version:** 1.0.0 · **Screens:** `crew`
- **Supply:** 480 × 560 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 80.0 KB
- **Goes to:** replace `public/assets/ui/crew/sam.webp` or add the new file at the path in the register
- **Why:** Sam, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Art brief:** Sam, chest up, for the crew wall. The same picture blacked out is their outline until they are met.

#### `ui.crew.medic` — Medic on the crew wall

- **Today:** production shipped — optional upgrade (`public/assets/ui/crew/medic.webp`) · **Version:** 1.0.0 · **Screens:** `crew`
- **Supply:** 480 × 560 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 80.0 KB
- **Goes to:** replace `public/assets/ui/crew/medic.webp` or add the new file at the path in the register
- **Why:** Medic, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Art brief:** Medic, chest up, for the crew wall. The same picture blacked out is their outline until they are met.

#### `ui.crew.sound` — Sound engineer on the crew wall

- **Today:** production shipped — optional upgrade (`public/assets/ui/crew/sound.webp`) · **Version:** 1.0.0 · **Screens:** `crew`
- **Supply:** 480 × 560 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 80.0 KB
- **Goes to:** replace `public/assets/ui/crew/sound.webp` or add the new file at the path in the register
- **Why:** Sound engineer, chest up, for the crew wall. The same picture blacked out is their outline until they are met.
- **Art brief:** Sound engineer, chest up, for the crew wall. The same picture blacked out is their outline until they are met.

#### `ui.home.lorry` — Lorry game picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/home/lorry.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `brief`
- **Supply:** 1200 × 750 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 160.0 KB
- **Goes to:** replace `public/assets/ui/home/lorry.webp` or add the new file at the path in the register
- **Why:** The lorry game part loaded, on the big Home card and the job brief.
- **Art brief:** The lorry game part loaded, on the big Home card and the job brief.

#### `ui.home.jim` — Jim on the big Home card

- **Today:** production shipped — optional upgrade (`public/assets/ui/home/jim.webp`) · **Version:** 1.0.0 · **Screens:** `home`
- **Supply:** 700 × 780 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 120.0 KB
- **Goes to:** replace `public/assets/ui/home/jim.webp` or add the new file at the path in the register
- **Why:** Jim cut out, standing out of the top of the big yellow card on Home.
- **Art brief:** Jim cut out, standing out of the top of the big yellow card on Home.

#### `ui.job.main-stage-build` — Main Stage Full Barrier Build job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/main-stage-build.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/main-stage-build.webp` or add the new file at the path in the register
- **Why:** Main Stage Full Barrier Build on its card, as the job looks when it opens.
- **Art brief:** Main Stage Full Barrier Build on its card, as the job looks when it opens.

#### `ui.job.car-park` — Car Park Open job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/car-park.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/car-park.webp` or add the new file at the path in the register
- **Why:** Car Park Open on its card, as the job looks when it opens.
- **Art brief:** Car Park Open on its card, as the job looks when it opens.

#### `ui.job.chair-clear-up` — Chair Clear-up job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/chair-clear-up.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/chair-clear-up.webp` or add the new file at the path in the register
- **Why:** Chair Clear-up on its card, as the job looks when it opens.
- **Art brief:** Chair Clear-up on its card, as the job looks when it opens.

#### `ui.job.changeover` — Band Changeover: Stage Crew job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/changeover.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/changeover.webp` or add the new file at the path in the register
- **Why:** Band Changeover: Stage Crew on its card, as the job looks when it opens.
- **Art brief:** Band Changeover: Stage Crew on its card, as the job looks when it opens.

#### `ui.job.chippy-crew` — Chippy Crew job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/chippy-crew.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/chippy-crew.webp` or add the new file at the path in the register
- **Why:** Chippy Crew on its card, as the job looks when it opens.
- **Art brief:** Chippy Crew on its card, as the job looks when it opens.

#### `ui.job.flooring-crew` — Flooring Crew job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/flooring-crew.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/flooring-crew.webp` or add the new file at the path in the register
- **Why:** Flooring Crew on its card, as the job looks when it opens.
- **Art brief:** Flooring Crew on its card, as the job looks when it opens.

#### `ui.job.lamp-focus` — Lamp Focus: Scissor Lift job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/lamp-focus.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/lamp-focus.webp` or add the new file at the path in the register
- **Why:** Lamp Focus: Scissor Lift on its card, as the job looks when it opens.
- **Art brief:** Lamp Focus: Scissor Lift on its card, as the job looks when it opens.

#### `ui.job.led-flown` — Flown Wall job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/led-flown.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/led-flown.webp` or add the new file at the path in the register
- **Why:** Flown Wall on its card, as the job looks when it opens.
- **Art brief:** Flown Wall on its card, as the job looks when it opens.

#### `ui.job.led-ground-stack` — Ground Stack job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/led-ground-stack.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/led-ground-stack.webp` or add the new file at the path in the register
- **Why:** Ground Stack on its card, as the job looks when it opens.
- **Art brief:** Ground Stack on its card, as the job looks when it opens.

#### `ui.job.led-technician` — LED Technician job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/led-technician.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/led-technician.webp` or add the new file at the path in the register
- **Why:** LED Technician on its card, as the job looks when it opens.
- **Art brief:** LED Technician on its card, as the job looks when it opens.

#### `ui.job.patch-crew` — Patch Crew job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/patch-crew.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/patch-crew.webp` or add the new file at the path in the register
- **Why:** Patch Crew on its card, as the job looks when it opens.
- **Art brief:** Patch Crew on its card, as the job looks when it opens.

#### `ui.job.plant-yard` — Plant Training Yard job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/plant-yard.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/plant-yard.webp` or add the new file at the path in the register
- **Why:** Plant Training Yard on its card, as the job looks when it opens.
- **Art brief:** Plant Training Yard on its card, as the job looks when it opens.

#### `ui.job.power-crew` — Power Crew job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/power-crew.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/power-crew.webp` or add the new file at the path in the register
- **Why:** Power Crew on its card, as the job looks when it opens.
- **Art brief:** Power Crew on its card, as the job looks when it opens.

#### `ui.job.rig-prep` — Rigging Prep job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/rig-prep.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/rig-prep.webp` or add the new file at the path in the register
- **Why:** Rigging Prep on its card, as the job looks when it opens.
- **Art brief:** Rigging Prep on its card, as the job looks when it opens.

#### `ui.job.rubbish-round` — Rubbish Round job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/rubbish-round.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/rubbish-round.webp` or add the new file at the path in the register
- **Why:** Rubbish Round on its card, as the job looks when it opens.
- **Art brief:** Rubbish Round on its card, as the job looks when it opens.

#### `ui.job.seating-crew` — Seating Crew job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/seating-crew.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/seating-crew.webp` or add the new file at the path in the register
- **Why:** Seating Crew on its card, as the job looks when it opens.
- **Art brief:** Seating Crew on its card, as the job looks when it opens.

#### `ui.job.site-access` — Site Access Crew job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/site-access.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/site-access.webp` or add the new file at the path in the register
- **Why:** Site Access Crew on its card, as the job looks when it opens.
- **Art brief:** Site Access Crew on its card, as the job looks when it opens.

#### `ui.job.stadium-exterior` — Station to Stadium job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/stadium-exterior.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/stadium-exterior.webp` or add the new file at the path in the register
- **Why:** Station to Stadium on its card, as the job looks when it opens.
- **Art brief:** Station to Stadium on its card, as the job looks when it opens.

#### `ui.job.stadium-pyro` — Stadium Pyro Crew job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/stadium-pyro.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/stadium-pyro.webp` or add the new file at the path in the register
- **Why:** Stadium Pyro Crew on its card, as the job looks when it opens.
- **Art brief:** Stadium Pyro Crew on its card, as the job looks when it opens.

#### `ui.job.toilet-compound` — Toilet Compound job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/toilet-compound.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/toilet-compound.webp` or add the new file at the path in the register
- **Why:** Toilet Compound on its card, as the job looks when it opens.
- **Art brief:** Toilet Compound on its card, as the job looks when it opens.

#### `ui.job.truss-hoists` — Truss and Hoists job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/truss-hoists.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/truss-hoists.webp` or add the new file at the path in the register
- **Why:** Truss and Hoists on its card, as the job looks when it opens.
- **Art brief:** Truss and Hoists on its card, as the job looks when it opens.

#### `ui.job.truss-master` — Truss Master job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/truss-master.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/truss-master.webp` or add the new file at the path in the register
- **Why:** Truss Master on its card, as the job looks when it opens.
- **Art brief:** Truss Master on its card, as the job looks when it opens.

#### `ui.job.vehicle-showroom` — Fleet Showroom job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/vehicle-showroom.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/vehicle-showroom.webp` or add the new file at the path in the register
- **Why:** Fleet Showroom on its card, as the job looks when it opens.
- **Art brief:** Fleet Showroom on its card, as the job looks when it opens.

#### `ui.job.venue-takeover` — Venue Generator job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/venue-takeover.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/venue-takeover.webp` or add the new file at the path in the register
- **Why:** Venue Generator on its card, as the job looks when it opens.
- **Art brief:** Venue Generator on its card, as the job looks when it opens.

#### `ui.job.barrier-shift` — Barrier Crew job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/barrier-shift.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/barrier-shift.webp` or add the new file at the path in the register
- **Why:** Barrier Crew on its card, as the job looks when it opens.
- **Art brief:** Barrier Crew on its card, as the job looks when it opens.

#### `ui.job.dispatch-picker` — Touring Deliveries job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/dispatch-picker.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/dispatch-picker.webp` or add the new file at the path in the register
- **Why:** Touring Deliveries on its card, as the job looks when it opens.
- **Art brief:** Touring Deliveries on its card, as the job looks when it opens.

#### `ui.job.forklift-frenzy` — Flatbed Challenge job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/forklift-frenzy.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/forklift-frenzy.webp` or add the new file at the path in the register
- **Why:** Flatbed Challenge on its card, as the job looks when it opens.
- **Art brief:** Flatbed Challenge on its card, as the job looks when it opens.

#### `ui.job.lighting-rig` — After Hours: Lighting Rig job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/lighting-rig.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/lighting-rig.webp` or add the new file at the path in the register
- **Why:** After Hours: Lighting Rig on its card, as the job looks when it opens.
- **Art brief:** After Hours: Lighting Rig on its card, as the job looks when it opens.

#### `ui.job.roof-lamps` — Roof Lamps: Cherry Picker job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/roof-lamps.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/roof-lamps.webp` or add the new file at the path in the register
- **Why:** Roof Lamps: Cherry Picker on its card, as the job looks when it opens.
- **Art brief:** Roof Lamps: Cherry Picker on its card, as the job looks when it opens.

#### `ui.job.scenic-shift` — Scenic Shift: The Get-In job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/scenic-shift.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/scenic-shift.webp` or add the new file at the path in the register
- **Why:** Scenic Shift: The Get-In on its card, as the job looks when it opens.
- **Art brief:** Scenic Shift: The Get-In on its card, as the job looks when it opens.

#### `ui.job.followspot` — Followspot Operator job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/followspot.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/followspot.webp` or add the new file at the path in the register
- **Why:** Followspot Operator on its card, as the job looks when it opens.
- **Art brief:** Followspot Operator on its card, as the job looks when it opens.

#### `ui.job.show-control` — Show Control job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/show-control.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/show-control.webp` or add the new file at the path in the register
- **Why:** Show Control on its card, as the job looks when it opens.
- **Art brief:** Show Control on its card, as the job looks when it opens.

#### `ui.job.kit-showroom` — Kit Showroom job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/kit-showroom.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/kit-showroom.webp` or add the new file at the path in the register
- **Why:** Kit Showroom on its card, as the job looks when it opens.
- **Art brief:** Kit Showroom on its card, as the job looks when it opens.

#### `ui.job.advanced-rigging` — Advanced Rigging Contracts job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/advanced-rigging.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/advanced-rigging.webp` or add the new file at the path in the register
- **Why:** Advanced Rigging Contracts on its card, as the job looks when it opens.
- **Art brief:** Advanced Rigging Contracts on its card, as the job looks when it opens.

#### `ui.job.empties` — Empties job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/empties.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/empties.webp` or add the new file at the path in the register
- **Why:** Empties on its card, as the job looks when it opens.
- **Art brief:** Empties on its card, as the job looks when it opens.

#### `ui.job.first-rig` — My First Rig job picture

- **Today:** production shipped — optional upgrade (`public/assets/ui/jobs/first-rig.webp`) · **Version:** 1.0.0 · **Screens:** `home`, `workshop`
- **Supply:** 480 × 300 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 50.0 KB
- **Goes to:** replace `public/assets/ui/jobs/first-rig.webp` or add the new file at the path in the register
- **Why:** My First Rig on its card, as the job looks when it opens.
- **Art brief:** My First Rig on its card, as the job looks when it opens.

### P2 — Worthwhile upgrades: environment plates, UI skins, equipment thumbnails, secondary 3D.

*333 assets · 22 planned slots · 311 optional upgrades of shipped assets.*

#### `equipment.thumb.blms-sensor-barrier` — BLMS-style sensor pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blms-kit/images/blms-sensor-barrier.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/blms-kit/images/blms-sensor-barrier.png` or add the new file at the path in the register
- **Why:** Fictional original barrier monitoring inventory and scenery.
- **Art brief:** Fictional original barrier monitoring inventory and scenery.
- **Notes:** Game-only decorative kit; no actual crowd pressure readings, calculations, installation or operating guidance.

#### `model.equipment.blms-sensor-barrier` — BLMS-style sensor pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blms-kit/models/blms-sensor-barrier.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blms-kit/models/blms-sensor-barrier.glb` or add the new file at the path in the register
- **Why:** Fictional original barrier monitoring inventory and scenery.
- **Art brief:** Fictional original barrier monitoring inventory and scenery.
- **Notes:** Game-only decorative kit; no actual crowd pressure readings, calculations, installation or operating guidance.

#### `equipment.thumb.blms-junction` — BLMS junction box

- **Today:** production shipped — optional upgrade (`public/assets/blms-kit/images/blms-junction.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/blms-kit/images/blms-junction.png` or add the new file at the path in the register
- **Why:** Fictional original barrier monitoring inventory and scenery.
- **Art brief:** Fictional original barrier monitoring inventory and scenery.
- **Notes:** Game-only decorative kit; no actual crowd pressure readings, calculations, installation or operating guidance.

#### `model.equipment.blms-junction` — BLMS junction box

- **Today:** production shipped — optional upgrade (`public/assets/blms-kit/models/blms-junction.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blms-kit/models/blms-junction.glb` or add the new file at the path in the register
- **Why:** Fictional original barrier monitoring inventory and scenery.
- **Art brief:** Fictional original barrier monitoring inventory and scenery.
- **Notes:** Game-only decorative kit; no actual crowd pressure readings, calculations, installation or operating guidance.

#### `equipment.thumb.blms-controller` — BLMS monitoring controller

- **Today:** production shipped — optional upgrade (`public/assets/blms-kit/images/blms-controller.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/blms-kit/images/blms-controller.png` or add the new file at the path in the register
- **Why:** Fictional original barrier monitoring inventory and scenery.
- **Art brief:** Fictional original barrier monitoring inventory and scenery.
- **Notes:** Game-only decorative kit; no actual crowd pressure readings, calculations, installation or operating guidance.

#### `model.equipment.blms-controller` — BLMS monitoring controller

- **Today:** production shipped — optional upgrade (`public/assets/blms-kit/models/blms-controller.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blms-kit/models/blms-controller.glb` or add the new file at the path in the register
- **Why:** Fictional original barrier monitoring inventory and scenery.
- **Art brief:** Fictional original barrier monitoring inventory and scenery.
- **Notes:** Game-only decorative kit; no actual crowd pressure readings, calculations, installation or operating guidance.

#### `equipment.thumb.blms-flightcase` — BLMS transport flightcase

- **Today:** production shipped — optional upgrade (`public/assets/blms-kit/images/blms-flightcase.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/blms-kit/images/blms-flightcase.png` or add the new file at the path in the register
- **Why:** Fictional original barrier monitoring inventory and scenery.
- **Art brief:** Fictional original barrier monitoring inventory and scenery.
- **Notes:** Game-only decorative kit; no actual crowd pressure readings, calculations, installation or operating guidance.

#### `model.equipment.blms-flightcase` — BLMS transport flightcase

- **Today:** production shipped — optional upgrade (`public/assets/blms-kit/models/blms-flightcase.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blms-kit/models/blms-flightcase.glb` or add the new file at the path in the register
- **Why:** Fictional original barrier monitoring inventory and scenery.
- **Art brief:** Fictional original barrier monitoring inventory and scenery.
- **Notes:** Game-only decorative kit; no actual crowd pressure readings, calculations, installation or operating guidance.

#### `equipment.thumb.touring-sleeper-coach` — Artist sleeper tour coach

- **Today:** production shipped — optional upgrade (`public/assets/touring-transport/images/touring-sleeper-coach.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`, `tour-day`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/touring-transport/images/touring-sleeper-coach.png` or add the new file at the path in the register
- **Why:** Original fictional artist transport and separate equipment loading yard.
- **Art brief:** Original fictional artist transport and separate equipment loading yard.
- **Notes:** Game-only scenic hire stock; no real operating or loading guidance.

#### `model.equipment.touring-sleeper-coach` — Artist sleeper tour coach

- **Today:** production shipped — optional upgrade (`public/assets/touring-transport/models/touring-sleeper-coach.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`, `tour-day`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.20 MB
- **Goes to:** replace `public/assets/touring-transport/models/touring-sleeper-coach.glb` or add the new file at the path in the register
- **Why:** Original fictional artist transport and separate equipment loading yard.
- **Art brief:** Original fictional artist transport and separate equipment loading yard.
- **Notes:** Game-only scenic hire stock; no real operating or loading guidance.

#### `equipment.thumb.touring-sleeper-double-deck` — Double-deck sleeper tour coach

- **Today:** production shipped — optional upgrade (`public/assets/touring-transport/images/touring-sleeper-double-deck.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`, `tour-day`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/touring-transport/images/touring-sleeper-double-deck.png` or add the new file at the path in the register
- **Why:** Original fictional artist transport and separate equipment loading yard.
- **Art brief:** Original fictional artist transport and separate equipment loading yard.
- **Notes:** Game-only scenic hire stock; no real operating or loading guidance.

#### `model.equipment.touring-sleeper-double-deck` — Double-deck sleeper tour coach

- **Today:** production shipped — optional upgrade (`public/assets/touring-transport/models/touring-sleeper-double-deck.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`, `tour-day`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.20 MB
- **Goes to:** replace `public/assets/touring-transport/models/touring-sleeper-double-deck.glb` or add the new file at the path in the register
- **Why:** Original fictional artist transport and separate equipment loading yard.
- **Art brief:** Original fictional artist transport and separate equipment loading yard.
- **Notes:** Game-only scenic hire stock; no real operating or loading guidance.

#### `equipment.thumb.touring-loading-bay` — Marked equipment loading bay

- **Today:** production shipped — optional upgrade (`public/assets/touring-transport/images/touring-loading-bay.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`, `tour-day`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/touring-transport/images/touring-loading-bay.png` or add the new file at the path in the register
- **Why:** Original fictional artist transport and separate equipment loading yard.
- **Art brief:** Original fictional artist transport and separate equipment loading yard.
- **Notes:** Game-only scenic hire stock; no real operating or loading guidance.

#### `model.equipment.touring-loading-bay` — Marked equipment loading bay

- **Today:** production shipped — optional upgrade (`public/assets/touring-transport/models/touring-loading-bay.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`, `tour-day`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.20 MB
- **Goes to:** replace `public/assets/touring-transport/models/touring-loading-bay.glb` or add the new file at the path in the register
- **Why:** Original fictional artist transport and separate equipment loading yard.
- **Art brief:** Original fictional artist transport and separate equipment loading yard.
- **Notes:** Game-only scenic hire stock; no real operating or loading guidance.

#### `equipment.thumb.entry-lineup-gate` — Festival line-up gate

- **Today:** production shipped — optional upgrade (`public/assets/festival-entrance-kit/images/entry-lineup-gate.png`) · **Version:** 1.1.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/festival-entrance-kit/images/entry-lineup-gate.png` or add the new file at the path in the register
- **Why:** Fictional festival entrance and fairground scenery.
- **Art brief:** Fictional festival entrance and fairground scenery.
- **Notes:** Game-only scenery and inventory; not real access-control or ride operating guidance.

#### `model.equipment.entry-lineup-gate` — Festival line-up gate

- **Today:** production shipped — optional upgrade (`public/assets/festival-entrance-kit/models/entry-lineup-gate.glb`) · **Version:** 1.1.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.00 MB
- **Goes to:** replace `public/assets/festival-entrance-kit/models/entry-lineup-gate.glb` or add the new file at the path in the register
- **Why:** Fictional festival entrance and fairground scenery.
- **Art brief:** Fictional festival entrance and fairground scenery.
- **Notes:** Game-only scenery and inventory; not real access-control or ride operating guidance.

#### `equipment.thumb.entry-turnstile` — Festival turnstile gate

- **Today:** production shipped — optional upgrade (`public/assets/festival-entrance-kit/images/entry-turnstile.png`) · **Version:** 1.1.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/festival-entrance-kit/images/entry-turnstile.png` or add the new file at the path in the register
- **Why:** Fictional festival entrance and fairground scenery.
- **Art brief:** Fictional festival entrance and fairground scenery.
- **Notes:** Game-only scenery and inventory; not real access-control or ride operating guidance.

#### `model.equipment.entry-turnstile` — Festival turnstile gate

- **Today:** production shipped — optional upgrade (`public/assets/festival-entrance-kit/models/entry-turnstile.glb`) · **Version:** 1.1.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.00 MB
- **Goes to:** replace `public/assets/festival-entrance-kit/models/entry-turnstile.glb` or add the new file at the path in the register
- **Why:** Fictional festival entrance and fairground scenery.
- **Art brief:** Fictional festival entrance and fairground scenery.
- **Notes:** Game-only scenery and inventory; not real access-control or ride operating guidance.

#### `equipment.thumb.fair-ferris-wheel` — Fairground big wheel

- **Today:** production shipped — optional upgrade (`public/assets/festival-entrance-kit/images/fair-ferris-wheel.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/festival-entrance-kit/images/fair-ferris-wheel.png` or add the new file at the path in the register
- **Why:** Fictional festival entrance and fairground scenery.
- **Art brief:** Fictional festival entrance and fairground scenery.
- **Notes:** Game-only scenery and inventory; not real access-control or ride operating guidance.

#### `model.equipment.fair-ferris-wheel` — Fairground big wheel

- **Today:** production shipped — optional upgrade (`public/assets/festival-entrance-kit/models/fair-ferris-wheel.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.00 MB
- **Goes to:** replace `public/assets/festival-entrance-kit/models/fair-ferris-wheel.glb` or add the new file at the path in the register
- **Why:** Fictional festival entrance and fairground scenery.
- **Art brief:** Fictional festival entrance and fairground scenery.
- **Notes:** Game-only scenery and inventory; not real access-control or ride operating guidance.

#### `equipment.thumb.fair-dodgems` — Fairground dodgems

- **Today:** production shipped — optional upgrade (`public/assets/festival-entrance-kit/images/fair-dodgems.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/festival-entrance-kit/images/fair-dodgems.png` or add the new file at the path in the register
- **Why:** Fictional festival entrance and fairground scenery.
- **Art brief:** Fictional festival entrance and fairground scenery.
- **Notes:** Game-only scenery and inventory; not real access-control or ride operating guidance.

#### `model.equipment.fair-dodgems` — Fairground dodgems

- **Today:** production shipped — optional upgrade (`public/assets/festival-entrance-kit/models/fair-dodgems.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.00 MB
- **Goes to:** replace `public/assets/festival-entrance-kit/models/fair-dodgems.glb` or add the new file at the path in the register
- **Why:** Fictional festival entrance and fairground scenery.
- **Art brief:** Fictional festival entrance and fairground scenery.
- **Notes:** Game-only scenery and inventory; not real access-control or ride operating guidance.

#### `equipment.thumb.security-crew` — Festival security crew pair

- **Today:** production shipped — optional upgrade (`public/assets/security-kit/images/security-crew.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/security-kit/images/security-crew.png` or add the new file at the path in the register
- **Why:** Fictional festival gatehouse scenery.
- **Art brief:** Fictional festival gatehouse scenery.
- **Notes:** Game-only scenery and inventory; not operational security advice.

#### `model.equipment.security-crew` — Festival security crew pair

- **Today:** production shipped — optional upgrade (`public/assets/security-kit/models/security-crew.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/security-kit/models/security-crew.glb` or add the new file at the path in the register
- **Why:** Fictional festival gatehouse scenery.
- **Art brief:** Fictional festival gatehouse scenery.
- **Notes:** Game-only scenery and inventory; not operational security advice.

#### `equipment.thumb.security-checkin-desk` — Security check-in desk

- **Today:** production shipped — optional upgrade (`public/assets/security-kit/images/security-checkin-desk.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/security-kit/images/security-checkin-desk.png` or add the new file at the path in the register
- **Why:** Fictional festival gatehouse scenery.
- **Art brief:** Fictional festival gatehouse scenery.
- **Notes:** Game-only scenery and inventory; not operational security advice.

#### `model.equipment.security-checkin-desk` — Security check-in desk

- **Today:** production shipped — optional upgrade (`public/assets/security-kit/models/security-checkin-desk.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/security-kit/models/security-checkin-desk.glb` or add the new file at the path in the register
- **Why:** Fictional festival gatehouse scenery.
- **Art brief:** Fictional festival gatehouse scenery.
- **Notes:** Game-only scenery and inventory; not operational security advice.

#### `equipment.thumb.security-radio-case` — Security pass and radio case

- **Today:** production shipped — optional upgrade (`public/assets/security-kit/images/security-radio-case.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/security-kit/images/security-radio-case.png` or add the new file at the path in the register
- **Why:** Fictional festival gatehouse scenery.
- **Art brief:** Fictional festival gatehouse scenery.
- **Notes:** Game-only scenery and inventory; not operational security advice.

#### `model.equipment.security-radio-case` — Security pass and radio case

- **Today:** production shipped — optional upgrade (`public/assets/security-kit/models/security-radio-case.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/security-kit/models/security-radio-case.glb` or add the new file at the path in the register
- **Why:** Fictional festival gatehouse scenery.
- **Art brief:** Fictional festival gatehouse scenery.
- **Notes:** Game-only scenery and inventory; not operational security advice.

#### `equipment.thumb.mojo-high-fence` — Clear high fence

- **Today:** production shipped — optional upgrade (`public/assets/mojo-special/images/mojo-high-fence.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/mojo-special/images/mojo-high-fence.png` or add the new file at the path in the register
- **Why:** Original event scenery or catering game kit.
- **Art brief:** Original event scenery or catering game kit.
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.

#### `model.equipment.mojo-high-fence` — Clear high fence

- **Today:** production shipped — optional upgrade (`public/assets/mojo-special/models/mojo-high-fence.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/mojo-special/models/mojo-high-fence.glb` or add the new file at the path in the register
- **Why:** Original event scenery or catering game kit.
- **Art brief:** Original event scenery or catering game kit.
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.

#### `equipment.thumb.mojo-sight-screen` — Barrier sight screen section

- **Today:** production shipped — optional upgrade (`public/assets/mojo-special/images/mojo-sight-screen.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/mojo-special/images/mojo-sight-screen.png` or add the new file at the path in the register
- **Why:** Original event scenery or catering game kit.
- **Art brief:** Original event scenery or catering game kit.
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.

#### `model.equipment.mojo-sight-screen` — Barrier sight screen section

- **Today:** production shipped — optional upgrade (`public/assets/mojo-special/models/mojo-sight-screen.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/mojo-special/models/mojo-sight-screen.glb` or add the new file at the path in the register
- **Why:** Original event scenery or catering game kit.
- **Art brief:** Original event scenery or catering game kit.
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.

#### `equipment.thumb.mojo-security-walkway` — Continuous security walkway

- **Today:** production shipped — optional upgrade (`public/assets/mojo-special/images/mojo-security-walkway.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/mojo-special/images/mojo-security-walkway.png` or add the new file at the path in the register
- **Why:** Original event scenery or catering game kit.
- **Art brief:** Original event scenery or catering game kit.
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.

#### `model.equipment.mojo-security-walkway` — Continuous security walkway

- **Today:** production shipped — optional upgrade (`public/assets/mojo-special/models/mojo-security-walkway.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/mojo-special/models/mojo-security-walkway.glb` or add the new file at the path in the register
- **Why:** Original event scenery or catering game kit.
- **Art brief:** Original event scenery or catering game kit.
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.

#### `equipment.thumb.mojo-serving-front` — Modular serving bar front

- **Today:** production shipped — optional upgrade (`public/assets/mojo-special/images/mojo-serving-front.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/mojo-special/images/mojo-serving-front.png` or add the new file at the path in the register
- **Why:** Original event scenery or catering game kit.
- **Art brief:** Original event scenery or catering game kit.
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.

#### `model.equipment.mojo-serving-front` — Modular serving bar front

- **Today:** production shipped — optional upgrade (`public/assets/mojo-special/models/mojo-serving-front.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/mojo-special/models/mojo-serving-front.glb` or add the new file at the path in the register
- **Why:** Original event scenery or catering game kit.
- **Art brief:** Original event scenery or catering game kit.
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.

#### `equipment.thumb.mojo-serving-corner` — Hinged serving corner

- **Today:** production shipped — optional upgrade (`public/assets/mojo-special/images/mojo-serving-corner.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/mojo-special/images/mojo-serving-corner.png` or add the new file at the path in the register
- **Why:** Original event scenery or catering game kit.
- **Art brief:** Original event scenery or catering game kit.
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.

#### `model.equipment.mojo-serving-corner` — Hinged serving corner

- **Today:** production shipped — optional upgrade (`public/assets/mojo-special/models/mojo-serving-corner.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/mojo-special/models/mojo-serving-corner.glb` or add the new file at the path in the register
- **Why:** Original event scenery or catering game kit.
- **Art brief:** Original event scenery or catering game kit.
- **Notes:** Scenic game placement only; not actual safety, engineering or certification advice. Serving front and corner are catering-only.

#### `equipment.thumb.cleaning-litter-bin` — Event litter bin

- **Today:** production shipped — optional upgrade (`public/assets/cleaning-kit/images/cleaning-litter-bin.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/cleaning-kit/images/cleaning-litter-bin.png` or add the new file at the path in the register
- **Why:** Original event cleaning and waste hire game kit.
- **Art brief:** Original event cleaning and waste hire game kit.
- **Notes:** Game-only visual stock. Footprints are virtual; no waste capacity or real operating specification.

#### `model.equipment.cleaning-litter-bin` — Event litter bin

- **Today:** production shipped — optional upgrade (`public/assets/cleaning-kit/models/cleaning-litter-bin.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/cleaning-kit/models/cleaning-litter-bin.glb` or add the new file at the path in the register
- **Why:** Original event cleaning and waste hire game kit.
- **Art brief:** Original event cleaning and waste hire game kit.
- **Notes:** Game-only visual stock. Footprints are virtual; no waste capacity or real operating specification.

#### `equipment.thumb.cleaning-wheelie-bin` — Wheelie bin

- **Today:** production shipped — optional upgrade (`public/assets/cleaning-kit/images/cleaning-wheelie-bin.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/cleaning-kit/images/cleaning-wheelie-bin.png` or add the new file at the path in the register
- **Why:** Original event cleaning and waste hire game kit.
- **Art brief:** Original event cleaning and waste hire game kit.
- **Notes:** Game-only visual stock. Footprints are virtual; no waste capacity or real operating specification.

#### `model.equipment.cleaning-wheelie-bin` — Wheelie bin

- **Today:** production shipped — optional upgrade (`public/assets/cleaning-kit/models/cleaning-wheelie-bin.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/cleaning-kit/models/cleaning-wheelie-bin.glb` or add the new file at the path in the register
- **Why:** Original event cleaning and waste hire game kit.
- **Art brief:** Original event cleaning and waste hire game kit.
- **Notes:** Game-only visual stock. Footprints are virtual; no waste capacity or real operating specification.

#### `equipment.thumb.cleaning-skip` — Open steel waste skip

- **Today:** production shipped — optional upgrade (`public/assets/cleaning-kit/images/cleaning-skip.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/cleaning-kit/images/cleaning-skip.png` or add the new file at the path in the register
- **Why:** Original event cleaning and waste hire game kit.
- **Art brief:** Original event cleaning and waste hire game kit.
- **Notes:** Game-only visual stock. Footprints are virtual; no waste capacity or real operating specification.

#### `model.equipment.cleaning-skip` — Open steel waste skip

- **Today:** production shipped — optional upgrade (`public/assets/cleaning-kit/models/cleaning-skip.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/cleaning-kit/models/cleaning-skip.glb` or add the new file at the path in the register
- **Why:** Original event cleaning and waste hire game kit.
- **Art brief:** Original event cleaning and waste hire game kit.
- **Notes:** Game-only visual stock. Footprints are virtual; no waste capacity or real operating specification.

#### `equipment.thumb.cleaning-cart` — Cleaning trolley and litter-picker kit

- **Today:** production shipped — optional upgrade (`public/assets/cleaning-kit/images/cleaning-cart.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/cleaning-kit/images/cleaning-cart.png` or add the new file at the path in the register
- **Why:** Original event cleaning and waste hire game kit.
- **Art brief:** Original event cleaning and waste hire game kit.
- **Notes:** Game-only visual stock. Footprints are virtual; no waste capacity or real operating specification.

#### `model.equipment.cleaning-cart` — Cleaning trolley and litter-picker kit

- **Today:** production shipped — optional upgrade (`public/assets/cleaning-kit/models/cleaning-cart.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/cleaning-kit/models/cleaning-cart.glb` or add the new file at the path in the register
- **Why:** Original event cleaning and waste hire game kit.
- **Art brief:** Original event cleaning and waste hire game kit.
- **Notes:** Game-only visual stock. Footprints are virtual; no waste capacity or real operating specification.

#### `equipment.thumb.medical-tent` — Medical welfare tent

- **Today:** production shipped — optional upgrade (`public/assets/medical-kit/images/medical-tent.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/medical-kit/images/medical-tent.png` or add the new file at the path in the register
- **Why:** Fictional scenic event medical welfare kit.
- **Art brief:** Fictional scenic event medical welfare kit.
- **Notes:** Game-only visual scenery and inventory; not real medical advice, care, emergency or safety planning.

#### `model.equipment.medical-tent` — Medical welfare tent

- **Today:** production shipped — optional upgrade (`public/assets/medical-kit/models/medical-tent.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/medical-kit/models/medical-tent.glb` or add the new file at the path in the register
- **Why:** Fictional scenic event medical welfare kit.
- **Art brief:** Fictional scenic event medical welfare kit.
- **Notes:** Game-only visual scenery and inventory; not real medical advice, care, emergency or safety planning.

#### `equipment.thumb.medical-crew` — Medical crew pair

- **Today:** production shipped — optional upgrade (`public/assets/medical-kit/images/medical-crew.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/medical-kit/images/medical-crew.png` or add the new file at the path in the register
- **Why:** Fictional scenic event medical welfare kit.
- **Art brief:** Fictional scenic event medical welfare kit.
- **Notes:** Game-only visual scenery and inventory; not real medical advice, care, emergency or safety planning.

#### `model.equipment.medical-crew` — Medical crew pair

- **Today:** production shipped — optional upgrade (`public/assets/medical-kit/models/medical-crew.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/medical-kit/models/medical-crew.glb` or add the new file at the path in the register
- **Why:** Fictional scenic event medical welfare kit.
- **Art brief:** Fictional scenic event medical welfare kit.
- **Notes:** Game-only visual scenery and inventory; not real medical advice, care, emergency or safety planning.

#### `equipment.thumb.medical-ambulance` — Medical support ambulance

- **Today:** production shipped — optional upgrade (`public/assets/medical-kit/images/medical-ambulance.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/medical-kit/images/medical-ambulance.png` or add the new file at the path in the register
- **Why:** Fictional scenic event medical welfare kit.
- **Art brief:** Fictional scenic event medical welfare kit.
- **Notes:** Game-only visual scenery and inventory; not real medical advice, care, emergency or safety planning.

#### `model.equipment.medical-ambulance` — Medical support ambulance

- **Today:** production shipped — optional upgrade (`public/assets/medical-kit/models/medical-ambulance.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`, `field-to-festival`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/medical-kit/models/medical-ambulance.glb` or add the new file at the path in the register
- **Why:** Fictional scenic event medical welfare kit.
- **Art brief:** Fictional scenic event medical welfare kit.
- **Notes:** Game-only visual scenery and inventory; not real medical advice, care, emergency or safety planning.

#### `model.venue.lambden-exterior` — Lambden Palace, from the street

- **Today:** production shipped — optional upgrade (`public/assets/models/venues/lambden-exterior.glb`) · **Version:** 2.0.0 · **Screens:** `blueprint-studio`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 1.53 MB
- **Goes to:** replace `public/assets/models/venues/lambden-exterior.glb` or add the new file at the path in the register
- **Why:** The made-up old London theatre seen from the street, by day and at dusk.
- **Art brief:** The made-up old London theatre seen from the street, by day and at dusk.
- **Notes:** An invented theatre: honey brick, teal tiles, a shell-shaped window and a gold lamb on the roof.

#### `env.thumb.lambden-exterior` — Lambden Palace, from the street

- **Today:** production shipped — optional upgrade (`public/assets/venue-previews/lambden-exterior.png`) · **Version:** 2.0.0 · **Screens:** `blueprint-studio`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/venue-previews/lambden-exterior.png` or add the new file at the path in the register
- **Why:** The made-up old London theatre seen from the street, by day and at dusk.
- **Art brief:** The made-up old London theatre seen from the street, by day and at dusk.
- **Notes:** An invented theatre: honey brick, teal tiles, a shell-shaped window and a gold lamb on the roof.

#### `equipment.thumb.prolight-mirror-ball` — Mirror ball & scenic goalpost

- **Today:** production shipped — optional upgrade (`public/assets/prolight-kit/images/prolight-mirror-ball.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/prolight-kit/images/prolight-mirror-ball.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.

#### `model.equipment.prolight-mirror-ball` — Mirror ball & scenic goalpost

- **Today:** production shipped — optional upgrade (`public/assets/prolight-kit/models/prolight-mirror-ball.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/prolight-kit/models/prolight-mirror-ball.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.

#### `equipment.thumb.prolight-pinspot` — Focused pinspot

- **Today:** production shipped — optional upgrade (`public/assets/prolight-kit/images/prolight-pinspot.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/prolight-kit/images/prolight-pinspot.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.

#### `model.equipment.prolight-pinspot` — Focused pinspot

- **Today:** production shipped — optional upgrade (`public/assets/prolight-kit/models/prolight-pinspot.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/prolight-kit/models/prolight-pinspot.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.

#### `equipment.thumb.prolight-led-starcloth` — LED starcloth & support frame

- **Today:** production shipped — optional upgrade (`public/assets/prolight-kit/images/prolight-led-starcloth.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/prolight-kit/images/prolight-led-starcloth.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.

#### `model.equipment.prolight-led-starcloth` — LED starcloth & support frame

- **Today:** production shipped — optional upgrade (`public/assets/prolight-kit/models/prolight-led-starcloth.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/prolight-kit/models/prolight-led-starcloth.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.

#### `equipment.thumb.prolight-uv-bar` — UV effect bar

- **Today:** production shipped — optional upgrade (`public/assets/prolight-kit/images/prolight-uv-bar.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/prolight-kit/images/prolight-uv-bar.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.

#### `model.equipment.prolight-uv-bar` — UV effect bar

- **Today:** production shipped — optional upgrade (`public/assets/prolight-kit/models/prolight-uv-bar.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/prolight-kit/models/prolight-uv-bar.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.

#### `equipment.thumb.prolight-gobo-projector` — Gobo image projector

- **Today:** production shipped — optional upgrade (`public/assets/prolight-kit/images/prolight-gobo-projector.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/prolight-kit/images/prolight-gobo-projector.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.

#### `model.equipment.prolight-gobo-projector` — Gobo image projector

- **Today:** production shipped — optional upgrade (`public/assets/prolight-kit/models/prolight-gobo-projector.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/prolight-kit/models/prolight-gobo-projector.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.

#### `equipment.thumb.prolight-battery-uplight` — Battery uplight

- **Today:** production shipped — optional upgrade (`public/assets/prolight-kit/images/prolight-battery-uplight.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/prolight-kit/images/prolight-battery-uplight.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.

#### `model.equipment.prolight-battery-uplight` — Battery uplight

- **Today:** production shipped — optional upgrade (`public/assets/prolight-kit/models/prolight-battery-uplight.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/prolight-kit/models/prolight-battery-uplight.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.

#### `equipment.thumb.prolight-led-tape` — LED tape & scenic channel panel

- **Today:** production shipped — optional upgrade (`public/assets/prolight-kit/images/prolight-led-tape.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/prolight-kit/images/prolight-led-tape.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.

#### `model.equipment.prolight-led-tape` — LED tape & scenic channel panel

- **Today:** production shipped — optional upgrade (`public/assets/prolight-kit/models/prolight-led-tape.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/prolight-kit/models/prolight-led-tape.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.

#### `equipment.thumb.prolight-confetti-unit` — Confetti visual-effects unit

- **Today:** production shipped — optional upgrade (`public/assets/prolight-kit/images/prolight-confetti-unit.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/prolight-kit/images/prolight-confetti-unit.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.

#### `model.equipment.prolight-confetti-unit` — Confetti visual-effects unit

- **Today:** production shipped — optional upgrade (`public/assets/prolight-kit/models/prolight-confetti-unit.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/prolight-kit/models/prolight-confetti-unit.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.

#### `equipment.thumb.prolight-co2-plume` — CO₂-style visual plume unit

- **Today:** production shipped — optional upgrade (`public/assets/prolight-kit/images/prolight-co2-plume.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/prolight-kit/images/prolight-co2-plume.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.

#### `model.equipment.prolight-co2-plume` — CO₂-style visual plume unit

- **Today:** production shipped — optional upgrade (`public/assets/prolight-kit/models/prolight-co2-plume.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/prolight-kit/models/prolight-co2-plume.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Fictional visual game equipment only; no installation, electrical, gas or pyrotechnic instruction.

#### `equipment.thumb.pit-straight-1m` — 1m aluminium pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-straight-1m.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-straight-1m.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-straight-1m` — 1m aluminium pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-straight-1m.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-straight-1m.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-angle-45` — 45° aluminium pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-angle-45.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-angle-45.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-angle-45` — 45° aluminium pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-angle-45.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-angle-45.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-angle-22p5` — 22.5° aluminium pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-angle-22p5.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-angle-22p5.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-angle-22p5` — 22.5° aluminium pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-angle-22p5.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-angle-22p5.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-angle-11p25` — 11.25° aluminium pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-angle-11p25.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-angle-11p25.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-angle-11p25` — 11.25° aluminium pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-angle-11p25.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-angle-11p25.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-angle-5p63` — 5.63° aluminium pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-angle-5p63.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-angle-5p63.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-angle-5p63` — 5.63° aluminium pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-angle-5p63.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-angle-5p63.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-reverse-angle` — Reverse angle aluminium pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-reverse-angle.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-reverse-angle.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-reverse-angle` — Reverse angle aluminium pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-reverse-angle.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-reverse-angle.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-flexible` — Flexi aluminium pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-flexible.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-flexible.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-flexible` — Flexi aluminium pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-flexible.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-flexible.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-gate-1m` — Single front-of-stage gate

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-gate-1m.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-gate-1m.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-cable-gate` — Cable-entry pit gate

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-cable-gate.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-cable-gate.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Raised perforated leaf and visible lower opening; visual game asset only, not real crowd or cable safety instructions.

#### `model.equipment.pit-gate-1m` — Single front-of-stage gate

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-gate-1m.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-gate-1m.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-cable-gate` — Cable-entry pit gate

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-cable-gate.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-cable-gate.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Raised perforated leaf and visible lower opening; visual game asset only, not real crowd or cable safety instructions.

#### `equipment.thumb.pit-snake-gate` — Snake gate pit section

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-snake-gate.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-snake-gate.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-snake-gate` — Snake gate pit section

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-snake-gate.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-snake-gate.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-gate-2m` — 2m front-of-stage gate

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-gate-2m.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-gate-2m.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-gate-2m` — 2m front-of-stage gate

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-gate-2m.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-gate-2m.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-end-left` — Stage-left pit end piece

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-end-left.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-end-left.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-end-left` — Stage-left pit end piece

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-end-left.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-end-left.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-end-right` — Stage-right pit end piece

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-end-right.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-end-right.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-end-right` — Stage-right pit end piece

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-end-right.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-end-right.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-folded` — Folded aluminium pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-folded.png`) · **Version:** 1.1.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-folded.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-folded` — Folded aluminium pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-folded.glb`) · **Version:** 1.1.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-folded.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-dolly-empty` — Empty pit transport dolly

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-dolly-empty.png`) · **Version:** 1.1.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-dolly-empty.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-dolly-empty` — Empty pit transport dolly

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-dolly-empty.glb`) · **Version:** 1.1.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-dolly-empty.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-dolly-loaded` — Loaded dolly · nine folded pit barriers

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-dolly-loaded.png`) · **Version:** 1.1.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-dolly-loaded.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-dolly-loaded` — Loaded dolly · nine folded pit barriers

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-dolly-loaded.glb`) · **Version:** 1.1.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-dolly-loaded.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.queue-belt-chrome-black` — Chrome queue belt run · black

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/queue-belt-chrome-black.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/queue-belt-chrome-black.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.queue-belt-chrome-black` — Chrome queue belt run · black

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/queue-belt-chrome-black.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/queue-belt-chrome-black.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.queue-belt-chrome-red` — Chrome queue belt run · red

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/queue-belt-chrome-red.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/queue-belt-chrome-red.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.queue-belt-chrome-red` — Chrome queue belt run · red

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/queue-belt-chrome-red.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/queue-belt-chrome-red.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.steelshield-panel-high` — SteelShield-style high panel

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/steelshield-panel-high.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Supply:** 360 × 280 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/steelshield-panel-high.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.

#### `model.equipment.steelshield-panel-high` — SteelShield-style high panel

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/steelshield-panel-high.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/steelshield-panel-high.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.

#### `equipment.thumb.steelshield-panel-low` — SteelShield-style low panel

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/steelshield-panel-low.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Supply:** 360 × 280 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/steelshield-panel-low.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.

#### `model.equipment.steelshield-panel-low` — SteelShield-style low panel

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/steelshield-panel-low.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/steelshield-panel-low.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.

#### `equipment.thumb.steelshield-pedestrian-gate` — SteelShield-style pedestrian gate

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/steelshield-pedestrian-gate.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Supply:** 360 × 280 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/steelshield-pedestrian-gate.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.

#### `model.equipment.steelshield-pedestrian-gate` — SteelShield-style pedestrian gate

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/steelshield-pedestrian-gate.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/steelshield-pedestrian-gate.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.

#### `equipment.thumb.steelshield-vehicle-gate` — SteelShield-style vehicle gate

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/steelshield-vehicle-gate.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Supply:** 360 × 280 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/steelshield-vehicle-gate.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.

#### `model.equipment.steelshield-vehicle-gate` — SteelShield-style vehicle gate

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/steelshield-vehicle-gate.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/steelshield-vehicle-gate.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.

#### `equipment.thumb.mojo-transport-stillage` — Stage barrier transport stillage

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/mojo-transport-stillage.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Supply:** 360 × 280 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/mojo-transport-stillage.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.

#### `model.equipment.mojo-transport-stillage` — Stage barrier transport stillage

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/mojo-transport-stillage.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/mojo-transport-stillage.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.

#### `equipment.thumb.steelshield-transport-stillage` — SteelShield transport stillage

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/steelshield-transport-stillage.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Supply:** 360 × 280 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/steelshield-transport-stillage.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.

#### `model.equipment.steelshield-transport-stillage` — SteelShield transport stillage

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/steelshield-transport-stillage.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/steelshield-transport-stillage.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.

#### `equipment.thumb.stage-hardware-tin` — Green hardware ammo tin

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/stage-hardware-tin.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Supply:** 360 × 280 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/stage-hardware-tin.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.

#### `model.equipment.stage-hardware-tin` — Green hardware ammo tin

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/stage-hardware-tin.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 256.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/stage-hardware-tin.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Game art only; no structural specification, operating instruction or stock rating.

#### `icon.app.180` — Apple touch icon 180

- **Today:** production shipped — optional upgrade (`public/icons/icon-180.png`) · **Version:** 2.0.0 · **Screens:** `install`, `ios-home-screen`
- **Supply:** 180 × 180 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 64.0 KB
- **Goes to:** replace `public/icons/icon-180.png` or add the new file at the path in the register
- **Why:** iOS home-screen bookmark icon referenced by index.html.
- **Art brief:** Export at 180×180 from the refreshed 1024 master; opaque square (iOS applies its own rounded mask), no transparency needed.

#### `icon.app.192` — PWA app icon 192

- **Today:** production shipped — optional upgrade (`public/icons/icon-192.png`) · **Version:** 2.0.0 · **Screens:** `install`, `home-screen`, `pwa`
- **Supply:** 192 × 192 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: optional · max 64.0 KB
- **Goes to:** replace `public/icons/icon-192.png` or add the new file at the path in the register
- **Why:** Small PWA icon declared in the web app manifest (192×192).
- **Art brief:** Export at 192×192 from the refreshed 1024 master; keep the truck silhouette and colours readable at 48 px.

#### `icon.app.svg` — Scalable app icon SVG

- **Today:** production shipped — optional upgrade (`public/icons/icon.svg`) · **Version:** 1.0.0 · **Screens:** `browser-tab`, `install`, `pwa`
- **Supply:** 512 × 512 px · SVG recommended (PNG, WebP or SVG accepted) · transparency: optional · max 20.0 KB
- **Goes to:** replace `public/icons/icon.svg` or add the new file at the path in the register
- **Why:** Vector app icon served to browsers that accept SVG favicons; also the reference artwork for icon exports.
- **Art brief:** Updated vector version of the truck-and-crates app icon matching the refreshed PNG icons: same palette, shapes and layout at 512×512, clean vector edges, no embedded raster.

#### `icon.ui.navigation-set` — Bottom navigation icon set (4 glyphs)

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `home`, `career`, `crew`, `settings`, `navigation`
- **Supply:** 256 × 64 px · SVG recommended (PNG, WebP or SVG accepted) · transparency: required · max 60.0 KB
- **Goes to:** `public/assets/ui/nav-icons.svg` (then set `path` to `assets/ui/nav-icons.svg`)
- **Why:** Four navigation icons (Home, Career, Crew, Settings) to replace the unicode glyphs in the bottom navigation bar.
- **Art brief:** Horizontal 4:1 strip, 64×64 per cell in this order: Home (crate-house / truck), Career (route or star), Crew (hard hat / clipboard), Settings (cog). Chunky rounded 2-tone icons, navy with a yellow accent on transparent, readable at 24–28 px. Consistent stroke weight, no text.

#### `bg.results.podium` — Results celebration backdrop

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `results`, `forklift-results`, `share`
- **Supply:** 1920 × 1080 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 500.0 KB
- **Goes to:** `public/assets/backgrounds/results-celebration.webp` (then set `path` to `assets/backgrounds/results-celebration.webp`)
- **Why:** Confetti-lit stage backdrop for star results, reward reveals and share cards.
- **Art brief:** Electric blue → purple stage wash with a central sunburst, floating out-of-focus crates, ribbons and confetti bokeh in sunshine yellow, orange, lime and pink. Keep the centre calm for the star card and result copy; no text, no logos, no characters.

#### `bg.career.map` — Career map chapter backdrop

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `career`
- **Supply:** 1920 × 1080 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 450.0 KB
- **Goes to:** `public/assets/backgrounds/career-map.webp` (then set `path` to `assets/backgrounds/career-map.webp`)
- **Why:** Illustrated venue-route map backdrop behind the 100-job career list.
- **Art brief:** Flat, playful illustrated route from a London warehouse through theatres, arenas, stadiums and muddy festival fields. Cream base with soft electric-blue linework and small yellow/orange/lime landmark accents, deliberately low contrast so navy chapter and job text stays readable. No labels, no numbers, no characters.

#### `control.button.primary-skin` — Primary button 9-slice skin

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `home`, `results`, `modals`, `dialogs`
- **Supply:** 1024 × 384 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 256.0 KB
- **Goes to:** `public/assets/ui/button-primary.png` (then set `path` to `assets/ui/button-primary.png`)
- **Why:** Glossy sunshine-yellow primary call-to-action skin (9-slice) to replace the CSS-only primary buttons.
- **Art brief:** Rounded pill button, navy keyline, yellow → orange gradient with top highlight and a chunky bottom lip shadow. Keep the centre flat/tileable and text-safe; transparent outside the pill. Export with 9-slice insets 96, 80, 96, 80 (left, top, right, bottom) and record them here for the integrator. No baked text.
- **Notes:** 9-slice insets (left, top, right, bottom) = 96, 80, 96, 80 px on the 1024×384 master (scaled 0.5 for @1x).

#### `control.button.action-icons` — Dock action icon strip (5 icons)

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `gameplay-dock`
- **Supply:** 640 × 128 px · SVG recommended (PNG, WebP or SVG accepted) · transparency: required · max 80.0 KB
- **Goes to:** `public/assets/ui/action-icons.svg` (then set `path` to `assets/ui/action-icons.svg`)
- **Why:** Icons for the five dock actions: Rotate, Tip, Undo, Hint and Strap & Send.
- **Art brief:** Horizontal 5:1 strip, 128×128 cells in this order: Rotate (circular arrow), Tip (up/down arrows + crate), Undo (curved back arrow), Hint (lightbulb), Strap & Send (ratchet strap + check arrow). Chunky 2-tone icons in navy on cream with a yellow/orange accent, rounded terminals, consistent weight, transparent background, no text.

#### `character.gaffer.fullbody` — Gaffer full-body render

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `crew-locker`, `showroom`, `promo`, `loading`
- **Supply:** 1200 × 1800 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 600.0 KB
- **Goes to:** `public/assets/characters/gaffer-fullbody.webp` (then set `path` to `assets/characters/gaffer-fullbody.webp`)
- **Why:** Full-body Gaffer for the crew locker hero, showroom host and promo layouts.
- **Art brief:** Full-body 3D-style render matching the GLB: lime hi-vis jacket with reflective bands, yellow hard hat with CE badge, boots, clipboard in the left hand, a friendly grin. Transparent background, soft optional contact shadow under the boots; no text, no extra props.

#### `equipment.thumb.steeldeck_4x2` — Steeldeck 4 × 2 thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/steeldeck_4x2.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/steeldeck_4x2.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Steeldeck 4 × 2.
- **Art brief:** Crisp isometric thumbnail of the Steeldeck 4 × 2 matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.flight_small` — Small Flight Case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/flight_small.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/flight_small.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Small Flight Case.
- **Art brief:** Crisp isometric thumbnail of the Small Flight Case matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.ratchet_strap` — Ratchet Strap Bag thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/ratchet_strap.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/ratchet_strap.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Ratchet Strap Bag.
- **Art brief:** Crisp isometric thumbnail of the Ratchet Strap Bag matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.flight_medium` — Medium Flight Case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/flight_medium.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/flight_medium.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Medium Flight Case.
- **Art brief:** Crisp isometric thumbnail of the Medium Flight Case matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.deck_legs_short` — Deck Legs — Short thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/deck_legs_short.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/deck_legs_short.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Deck Legs — Short.
- **Art brief:** Crisp isometric thumbnail of the Deck Legs — Short matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.steeldeck_4x4` — Steeldeck 4 × 4 thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/steeldeck_4x4.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/steeldeck_4x4.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Steeldeck 4 × 4.
- **Art brief:** Crisp isometric thumbnail of the Steeldeck 4 × 4 matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.deck_legs_long` — Deck Legs — Long thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/deck_legs_long.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/deck_legs_long.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Deck Legs — Long.
- **Art brief:** Crisp isometric thumbnail of the Deck Legs — Long matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.steeldeck_8x2` — Steeldeck 8 × 2 thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/steeldeck_8x2.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/steeldeck_8x2.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Steeldeck 8 × 2.
- **Art brief:** Crisp isometric thumbnail of the Steeldeck 8 × 2 matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.pa_speaker` — PA Speaker thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/pa_speaker.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/pa_speaker.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the PA Speaker.
- **Art brief:** Crisp isometric thumbnail of the PA Speaker matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.cable_trunk` — Cable Trunk thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/cable_trunk.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/cable_trunk.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Cable Trunk.
- **Art brief:** Crisp isometric thumbnail of the Cable Trunk matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.touring_rack` — Touring Rack on Castors thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/touring_rack.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/touring_rack.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Touring Rack on Castors.
- **Art brief:** Crisp isometric thumbnail of the Touring Rack on Castors matching the in-game 3D model: dark transport kit, bright studio lighting, transparent background, no floor shadow. 160×160 bundled thumbnail.
- **Notes:** Combined Kit Inventory — new truck stock (catalog only; not in generated career manifests).

#### `equipment.thumb.led_dolly` — LED Panel Dolly thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/led_dolly.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/led_dolly.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the LED Panel Dolly.
- **Art brief:** Crisp isometric thumbnail of the LED Panel Dolly matching the in-game 3D model: dark transport kit, bright studio lighting, transparent background, no floor shadow. 160×160 bundled thumbnail.
- **Notes:** Combined Kit Inventory — new truck stock (catalog only; not in generated career manifests).

#### `equipment.thumb.base_plate_dolly` — Base Plate Dolly thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/base_plate_dolly.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/base_plate_dolly.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Base Plate Dolly — Four Loaded.
- **Art brief:** Crisp isometric thumbnail of the loaded four-plate base plate dolly: galvanised silver frame, four blue castors, stacked flat black plates, transparent background. 160×160 bundled thumbnail.
- **Notes:** Handover 3D kit — one truck cargo object for the loaded dolly; each loose base plate maps to the existing base-plate Blueprint piece (catalog only; not in generated career manifests).

#### `equipment.thumb.cargo-pipe-drape-pole-case` — Wheeled Pole Case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/cargo-pipe-drape-pole-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/cargo-pipe-drape-pole-case.png` or add the new file at the path in the register
- **Why:** Wheeled pole case thumbnail for the Pipe & Drape carrier with two uprights and one crossbar.
- **Art brief:** Exact supplied 160×160 bundled thumbnail from the Complete Pipe and Drape Kit v2 handover; transparent background.
- **Notes:** Handover Pipe & Drape v2 — one of three cargo carriers that pack one bay.

#### `equipment.thumb.cargo-pipe-drape-bag` — Zipped Drape Bag thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/cargo-pipe-drape-bag.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/cargo-pipe-drape-bag.png` or add the new file at the path in the register
- **Why:** Zipped drape bag thumbnail for the Pipe & Drape carrier holding one folded black drape.
- **Art brief:** Exact supplied 160×160 bundled thumbnail from the Complete Pipe and Drape Kit v2 handover; transparent background.
- **Notes:** Handover Pipe & Drape v2 — one of three cargo carriers that pack one bay.

#### `equipment.thumb.cargo-pipe-drape-base-trolley` — Two-Base Trolley thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/cargo-pipe-drape-base-trolley.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/cargo-pipe-drape-base-trolley.png` or add the new file at the path in the register
- **Why:** Two-base trolley thumbnail for the Pipe & Drape carrier holding two weighted bases. Not the four-plate truss dolly.
- **Art brief:** Exact supplied 160×160 bundled thumbnail from the Complete Pipe and Drape Kit v2 handover; transparent background.
- **Notes:** Handover Pipe & Drape v2 — one of three cargo carriers that pack one bay.

#### `equipment.thumb.flight_large` — Large Flight Case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/flight_large.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/flight_large.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Large Flight Case.
- **Art brief:** Crisp isometric thumbnail of the Large Flight Case matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.subwoofer` — Subwoofer thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/subwoofer.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/subwoofer.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Subwoofer.
- **Art brief:** Crisp isometric thumbnail of the Subwoofer matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.pallet` — UK Timber Pallet

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/images/pallet.png`) · **Version:** 2.0.0 · **Screens:** `kit-showroom`, `forklift-frenzy`, `truck-loading`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/festival-kit/images/pallet.png` or add the new file at the path in the register
- **Why:** Original open-deck game pallet for catalogue inspection and cargo visuals.
- **Art brief:** Original open-deck game pallet for catalogue inspection and cargo visuals.
- **Notes:** Illustrative game visual, not actual load rating or engineering specification.

#### `equipment.thumb.steeldeck_8x4` — Steeldeck 8 × 4 thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/steeldeck_8x4.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/steeldeck_8x4.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Steeldeck 8 × 4.
- **Art brief:** Crisp isometric thumbnail of the Steeldeck 8 × 4 matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.pipe_drape` — Pipe & Drape Bundle thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/pipe_drape.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/pipe_drape.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Pipe & Drape Bundle.
- **Art brief:** Crisp isometric thumbnail of the Pipe & Drape Bundle matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.lighting_case` — Lighting Case — Fragile thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/lighting_case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/lighting_case.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Lighting Case — Fragile.
- **Art brief:** Crisp isometric thumbnail of the Lighting Case — Fragile matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.truss_short` — Truss — 2 m thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/truss_short.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/truss_short.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Truss — 2 m.
- **Art brief:** Crisp isometric thumbnail of the Truss — 2 m matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.pedestrian_barrier` — Pedestrian Barrier thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/pedestrian_barrier.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/pedestrian_barrier.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Pedestrian Barrier.
- **Art brief:** Crisp isometric thumbnail of the Pedestrian Barrier matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.cable_ramp` — Cable Ramp thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/cable_ramp.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/cable_ramp.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Cable Ramp.
- **Art brief:** Crisp isometric thumbnail of the Cable Ramp matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.cable-ramp-pallet` — Pallet · 8 cable ramps

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/images/cable-ramp-pallet.png`) · **Version:** 1.0.0 · **Screens:** `kit-showroom`, `forklift-frenzy`, `truck-loading`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/festival-kit/images/cable-ramp-pallet.png` or add the new file at the path in the register
- **Why:** Packed existing game cargo used in Ramp Round-Up forklift shift.
- **Art brief:** Packed existing game cargo used in Ramp Round-Up forklift shift.
- **Notes:** Eight cable_ramp items and one timber pallet, virtual game dimensions/mass; no actual load plan or load rating.

#### `model.equipment.cable-ramp-pallet` — Pallet · 8 cable ramps

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/cable-ramp-pallet.glb`) · **Version:** 1.0.0 · **Screens:** `kit-showroom`, `forklift-frenzy`, `truck-loading`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/cable-ramp-pallet.glb` or add the new file at the path in the register
- **Why:** Packed existing game cargo used in Ramp Round-Up forklift shift.
- **Art brief:** Packed existing game cargo used in Ramp Round-Up forklift shift.
- **Notes:** Eight cable_ramp items and one timber pallet, virtual game dimensions/mass; no actual load plan or load rating.

#### `model.equipment.pallet-steel` — Steel Slatted Pallet

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/pallet-steel.glb`) · **Version:** 1.0.0 · **Screens:** `kit-showroom`, `forklift-frenzy`, `truck-loading`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/pallet-steel.glb` or add the new file at the path in the register
- **Why:** Original open-deck game pallet for catalogue inspection and cargo visuals.
- **Art brief:** Original open-deck game pallet for catalogue inspection and cargo visuals.
- **Notes:** Illustrative game visual, not actual load rating or engineering specification.

#### `equipment.thumb.pallet-steel` — Steel Slatted Pallet

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/images/pallet-steel.png`) · **Version:** 1.0.0 · **Screens:** `kit-showroom`, `forklift-frenzy`, `truck-loading`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/festival-kit/images/pallet-steel.png` or add the new file at the path in the register
- **Why:** Original open-deck game pallet for catalogue inspection and cargo visuals.
- **Art brief:** Original open-deck game pallet for catalogue inspection and cargo visuals.
- **Notes:** Illustrative game visual, not actual load rating or engineering specification.

#### `model.equipment.pallet-euro` — Euro Timber Pallet

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/pallet-euro.glb`) · **Version:** 1.0.0 · **Screens:** `kit-showroom`, `forklift-frenzy`, `truck-loading`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/pallet-euro.glb` or add the new file at the path in the register
- **Why:** Original open-deck game pallet for catalogue inspection and cargo visuals.
- **Art brief:** Original open-deck game pallet for catalogue inspection and cargo visuals.
- **Notes:** Illustrative game visual, not actual load rating or engineering specification.

#### `equipment.thumb.pallet-euro` — Euro Timber Pallet

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/images/pallet-euro.png`) · **Version:** 1.0.0 · **Screens:** `kit-showroom`, `forklift-frenzy`, `truck-loading`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 512.0 KB
- **Goes to:** replace `public/assets/festival-kit/images/pallet-euro.png` or add the new file at the path in the register
- **Why:** Original open-deck game pallet for catalogue inspection and cargo visuals.
- **Art brief:** Original open-deck game pallet for catalogue inspection and cargo visuals.
- **Notes:** Illustrative game visual, not actual load rating or engineering specification.

#### `model.equipment.pallet` — UK Timber Pallet

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/models/pallet.glb`) · **Version:** 2.0.0 · **Screens:** `kit-showroom`, `forklift-frenzy`, `truck-loading`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/festival-kit/models/pallet.glb` or add the new file at the path in the register
- **Why:** Original open-deck game pallet for catalogue inspection and cargo visuals.
- **Art brief:** Original open-deck game pallet for catalogue inspection and cargo visuals.
- **Notes:** Illustrative game visual, not actual load rating or engineering specification.

#### `equipment.thumb.moving_head_case` — Moving-Head Case — Fragile thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/moving_head_case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/moving_head_case.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Moving-Head Case — Fragile.
- **Art brief:** Crisp isometric thumbnail of the Moving-Head Case — Fragile matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.truss_long` — Truss — 4 m thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/truss_long.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/truss_long.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Truss — 4 m.
- **Art brief:** Crisp isometric thumbnail of the Truss — 4 m matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.equipment_crate` — Equipment Crate thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/equipment_crate.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/equipment_crate.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Equipment Crate.
- **Art brief:** Crisp isometric thumbnail of the Equipment Crate matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.line_array_dolly` — Line-Array Speaker Dolly thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/line_array_dolly.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/line_array_dolly.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Line-Array Speaker Dolly.
- **Art brief:** Crisp isometric thumbnail of the Line-Array Speaker Dolly matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.stillage` — Blue Stillage thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/stillage.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/stillage.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Blue Stillage.
- **Art brief:** Crisp isometric thumbnail of the Blue Stillage matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.furniture_stack` — Stacked Event Chairs thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/furniture_stack.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/furniture_stack.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Stacked Event Chairs.
- **Art brief:** Crisp isometric thumbnail of the Stacked Event Chairs matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.heras_fence` — Heras Fence Panel thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/heras_fence.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/heras_fence.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Heras Fence Panel.
- **Art brief:** Crisp isometric thumbnail of the Heras Fence Panel matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.fence_foot` — Heras Fence Foot thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/fence_foot.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/fence_foot.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Heras Fence Foot.
- **Art brief:** Crisp isometric thumbnail of the Heras Fence Foot matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.scaffold_tubes` — Scaffold Tube Bundle thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/scaffold_tubes.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/scaffold_tubes.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Scaffold Tube Bundle.
- **Art brief:** Crisp isometric thumbnail of the Scaffold Tube Bundle matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.alideck_4x4` — Alideck 4 × 4 thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/alideck_4x4.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/alideck_4x4.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Alideck 4 × 4.
- **Art brief:** Crisp isometric thumbnail of the Alideck 4 × 4 matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.alideck_4x2` — Alideck 4 × 2 thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/alideck_4x2.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/alideck_4x2.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Alideck 4 × 2.
- **Art brief:** Crisp isometric thumbnail of the Alideck 4 × 2 matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.alideck_8x4` — Alideck 8 × 4 thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/alideck_8x4.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/alideck_8x4.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Alideck 8 × 4.
- **Art brief:** Crisp isometric thumbnail of the Alideck 8 × 4 matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.alideck_8x2` — Alideck 8 × 2 thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/alideck_8x2.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/alideck_8x2.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Alideck 8 × 2.
- **Art brief:** Crisp isometric thumbnail of the Alideck 8 × 2 matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.flight_wheeled` — Wheeled Flight Case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/flight_wheeled.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/flight_wheeled.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Wheeled Flight Case.
- **Art brief:** Crisp isometric thumbnail of the Wheeled Flight Case matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.ladder_step` — Folding Stepladder thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/ladder_step.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/ladder_step.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Folding Stepladder.
- **Art brief:** Crisp isometric thumbnail of the Folding Stepladder matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.ladder_extension` — Extension Ladder thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/ladder_extension.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/ladder_extension.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Extension Ladder.
- **Art brief:** Crisp isometric thumbnail of the Extension Ladder matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.truss_1m` — Truss — 1 m thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/truss_1m.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/truss_1m.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Truss — 1 m.
- **Art brief:** Crisp isometric thumbnail of the Truss — 1 m matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.truss_3m` — Truss — 3 m thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/truss_3m.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/truss_3m.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Truss — 3 m.
- **Art brief:** Crisp isometric thumbnail of the Truss — 3 m matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.truss_corner` — Truss — 90° Corner thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/truss_corner.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/truss_corner.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Truss — 90° Corner.
- **Art brief:** Crisp isometric thumbnail of the Truss — 90° Corner matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.cdj_case` — CDJ Flight Case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/cdj_case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/cdj_case.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the CDJ Flight Case.
- **Art brief:** Crisp isometric thumbnail of the CDJ Flight Case matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.laptop_case` — Laptop Case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/laptop_case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/laptop_case.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Laptop Case.
- **Art brief:** Crisp isometric thumbnail of the Laptop Case matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.speaker_stand_bag` — Speaker Stand Bag thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/speaker_stand_bag.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/speaker_stand_bag.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Speaker Stand Bag.
- **Art brief:** Crisp isometric thumbnail of the Speaker Stand Bag matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.scenic_flat_tall` — Scenic Flat — 8 × 4 ft thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/scenic_flat_tall.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/scenic_flat_tall.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Scenic Flat — 8 × 4 ft.
- **Art brief:** Crisp isometric thumbnail of the Scenic Flat — 8 × 4 ft matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.scenic_flat_half` — Scenic Flat — 4 × 4 ft thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/scenic_flat_half.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/scenic_flat_half.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Scenic Flat — 4 × 4 ft.
- **Art brief:** Crisp isometric thumbnail of the Scenic Flat — 4 × 4 ft matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.tv_case` — TV Screen Flight Case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/tv_case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/tv_case.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the TV Screen Flight Case.
- **Art brief:** Crisp isometric thumbnail of the TV Screen Flight Case matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `equipment.thumb.weight_skate` — Weight Skate XL — 20 Stage Weights thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/weight_skate.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/weight_skate.png` or add the new file at the path in the register
- **Why:** Manifest chip and cargo-picker thumbnail for the Weight Skate XL — 20 Stage Weights.
- **Art brief:** Crisp isometric thumbnail of the Weight Skate XL — 20 Stage Weights matching the in-game 3D model: same silhouette, proportions and colours, bright studio lighting, transparent background, no floor shadow. 512×512 master, legible at 56 px.
- **Notes:** Bundled by Vite via import.meta.glob in src/assets/bundled.ts; the current 160×160 PNG carries a content hash in production.

#### `model.vehicle.rigid7_5` — 7.5 Tonne Rigid Truck 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/vehicles/rigid7_5.glb`) · **Version:** 1.1.0 · **Screens:** `gameplay`, `showroom`, `job-brief`, `home`, `results`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 6.00 MB
- **Goes to:** replace `public/assets/models/vehicles/rigid7_5.glb` or add the new file at the path in the register
- **Why:** High-fidelity drop-in GLB for the 7.5 Tonne Rigid Truck (“The Big Friendly Rigid”). Replaces the procedural VehicleRig in the showroom and, once signed off, in gameplay; the procedural rig stays as fallback.
- **Art brief:** Bright stylised 3D truck matching the in-game 7.5 Tonne: rigid cab, cab colour #ffc42e, stripe #1462f0, cargo bay 4 × 5 × 9 units (W × H × D), tail lift fitted, door decal “LOAD OUT · CREW 07”, 6 unlockable liveries. Keep the cargo bay open so cargo and straps stay visible; separate door leaves, wheels and tail lift as named nodes. Toy-like proportions, clean bevels, sunny studio feel; no baked ground or road.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json BX75; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.vehicle.rigid18` — 18 Tonne Rigid Truck 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/vehicles/rigid18.glb`) · **Version:** 1.1.0 · **Screens:** `gameplay`, `showroom`, `job-brief`, `home`, `results`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 6.00 MB
- **Goes to:** replace `public/assets/models/vehicles/rigid18.glb` or add the new file at the path in the register
- **Why:** High-fidelity drop-in GLB for the 18 Tonne Rigid Truck (“The Heavy Mover”). Replaces the procedural VehicleRig in the showroom and, once signed off, in gameplay; the procedural rig stays as fallback.
- **Art brief:** Bright stylised 3D truck matching the in-game 18 Tonne: rigid cab, cab colour #f45b9d, stripe #ffe14a, cargo bay 5 × 5 × 11 units (W × H × D), tail lift fitted, door decal “LOAD OUT · CREW 18”, 6 unlockable liveries. Keep the cargo bay open so cargo and straps stay visible; separate door leaves, wheels and tail lift as named nodes. Toy-like proportions, clean bevels, sunny studio feel; no baked ground or road.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json BX18; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `vehicle.livery.atlas` — Truck livery & decal atlas

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `showroom`, `gameplay`
- **Supply:** 2048 × 2048 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 800.0 KB
- **Goes to:** `public/assets/vehicles/livery-atlas.webp` (then set `path` to `assets/vehicles/livery-atlas.webp`)
- **Why:** Paint and decal atlas for the five career trucks and six unlockable liveries: door decals, CE marks, stripe shapes, hazard chevrons and cab badges.
- **Art brief:** Top-down UV atlas with clearly separated islands: cab colour panels and stripe shapes for the six liveries (lime, tangerine, grape, sunshine, ocean, santa), “LOAD OUT · CREW 01/02/07/18/44” door decals, CE badge, hazard and reflector strips. Flat albedo only (no baked lighting), crisp edges, no real-world brands. Should be legible at 20 px.
- **Notes:** Pair with model.vehicle.* GLBs once they exist; the procedural rig keeps using palette colours until then.

#### `model.forklift.counterbalance` — Standard Counterbalance 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/forklifts/counterbalance.glb`) · **Version:** 1.1.0 · **Screens:** `forklift-gameplay`, `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 5.00 MB
- **Goes to:** replace `public/assets/models/forklifts/counterbalance.glb` or add the new file at the path in the register
- **Why:** Drop-in GLB for the Standard Counterbalance in Forklift Frenzy and the Vehicle Asset Studio; the procedural rig in src/forklift/forklift-rigs.ts remains the fallback.
- **Art brief:** Bright, friendly stylised forklift matching the Counterbalance: body #ffb81c, accent #24335c, tall clear-view mast and rear-wheel steer. Chunky toy proportions, clean bevels, glass overhead guard, beacon; separate moving mast, carriage, forks and wheels. No baked yard or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json F25; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.forklift.compact-electric` — Compact Electric Warehouse 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/forklifts/compact-electric.glb`) · **Version:** 1.1.0 · **Screens:** `forklift-gameplay`, `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 5.00 MB
- **Goes to:** replace `public/assets/models/forklifts/compact-electric.glb` or add the new file at the path in the register
- **Why:** Drop-in GLB for the Compact Electric Warehouse in Forklift Frenzy and the Vehicle Asset Studio; the procedural rig in src/forklift/forklift-rigs.ts remains the fallback.
- **Art brief:** Bright, friendly stylised forklift matching the Compact Electric: body #28c7a5, accent #123c4a, tall clear-view mast and rear-wheel steer. Chunky toy proportions, clean bevels, glass overhead guard, beacon; separate moving mast, carriage, forks and wheels. No baked yard or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json E18; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.forklift.heavy-duty` — Heavy-Duty Counterbalance 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/forklifts/heavy-duty.glb`) · **Version:** 1.1.0 · **Screens:** `forklift-gameplay`, `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 5.00 MB
- **Goes to:** replace `public/assets/models/forklifts/heavy-duty.glb` or add the new file at the path in the register
- **Why:** Drop-in GLB for the Heavy-Duty Counterbalance in Forklift Frenzy and the Vehicle Asset Studio; the procedural rig in src/forklift/forklift-rigs.ts remains the fallback.
- **Art brief:** Bright, friendly stylised forklift matching the Heavy Counterbalance: body #f26b3a, accent #31264d, tall clear-view mast and rear-wheel steer. Chunky toy proportions, clean bevels, glass overhead guard, beacon; separate moving mast, carriage, forks and wheels. No baked yard or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json H30; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.forklift.rough-terrain` — Rough-Terrain Forklift 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/forklifts/rough-terrain.glb`) · **Version:** 1.1.0 · **Screens:** `forklift-gameplay`, `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 5.00 MB
- **Goes to:** replace `public/assets/models/forklifts/rough-terrain.glb` or add the new file at the path in the register
- **Why:** Drop-in GLB for the Rough-Terrain Forklift in Forklift Frenzy and the Vehicle Asset Studio; the procedural rig in src/forklift/forklift-rigs.ts remains the fallback.
- **Art brief:** Bright, friendly stylised forklift matching the Rough Terrain: body #f2bc22, accent #1e4a37, tall clear-view mast and rear-wheel steer. Chunky toy proportions, clean bevels, glass overhead guard, beacon; separate moving mast, carriage, forks and wheels. No baked yard or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json RT; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.forklift.telehandler` — Telehandler 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/forklifts/telehandler.glb`) · **Version:** 1.1.0 · **Screens:** `forklift-gameplay`, `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 5.00 MB
- **Goes to:** replace `public/assets/models/forklifts/telehandler.glb` or add the new file at the path in the register
- **Why:** Drop-in GLB for the Telehandler in Forklift Frenzy and the Vehicle Asset Studio; the procedural rig in src/forklift/forklift-rigs.ts remains the fallback.
- **Art brief:** Bright, friendly stylised forklift matching the Telehandler: body #fa5c43, accent #20475a, telescopic boom and big tyres. Chunky toy proportions, clean bevels, glass overhead guard, beacon; separate moving mast, carriage, forks and wheels. No baked yard or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json T9; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `reward.badge.achievements` — Achievement badge sheet (19 badges)

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `achievements`, `crew-locker`, `results`
- **Supply:** 1600 × 1280 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 900.0 KB
- **Goes to:** `public/assets/rewards/achievement-badges.webp` (then set `path` to `assets/rewards/achievement-badges.webp`)
- **Why:** Nineteen achievement badge illustrations (one per achievement: first shift, three-star, balance, no-hints, modes, mileage, star collector, livery lover, crew chief, The Gaffer and more) for the Crew locker and unlock toasts.
- **Art brief:** Premium die-cut medal badges in the bright house palette, 5 columns × 4 rows of 320×320 cells. One distinct symbol per achievement (star, tea mug, stopwatch, scales, target, sun, moon, crown, truck, hard hat, 100 rosette). Navy keyline, gold/orange base with accent colour per theme, soft gloss; transparent background; no baked labels. Final row has 4 badges.
- **Fallback until delivered:** `reward.badge.placeholder`
- **Notes:** Falls back to the labelled placeholder badge until delivered. Reading order: left-to-right, top-to-bottom following ACHIEVEMENTS in src/game/progression.ts.

#### `reward.badge.rank-set` — Rank insignia set (7 ranks)

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `home`, `career`, `results`, `crew-locker`
- **Supply:** 1792 × 256 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 500.0 KB
- **Goes to:** `public/assets/rewards/rank-insignia.webp` (then set `path` to `assets/rewards/rank-insignia.webp`)
- **Why:** Seven rank insignia — Newbie, Event Crew, Experienced Crew, Forklift Driver, Crew Chief, Site Manager, The Gaffer — for the home rank strip, career and results.
- **Art brief:** Horizontal 7:1 strip, 256×256 cells in rank order. Escalating craft and status: Newbie hi-vis patch → Event Crew lanyard → Experienced Crew tool belt → Forklift Driver forks/steering wheel → Crew Chief clipboard → Site Manager radio/blueprint → The Gaffer golden hard hat and crown. Navy keyline, shared family look, transparent background, no text.
- **Fallback until delivered:** `reward.badge.placeholder`
- **Notes:** Falls back to the labelled placeholder badge until delivered. Order follows RANKS in src/game/progression.ts (index 0→6).

#### `loading.truck-art` — Loading truck illustration

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `loading`, `promo`, `share`
- **Supply:** 1600 × 900 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 500.0 KB
- **Goes to:** `public/assets/loading/truck-art.webp` (then set `path` to `assets/loading/truck-art.webp`)
- **Why:** Transparent illustrated truck with stacked kit to sit above the loading screen and in share/promo art.
- **Art brief:** Bright 3D-render-style loaded Luton truck with rear doors open, kit visible inside, a couple of crates and a hard hat on the tail lift, warm sun glow and a soft contact shadow. Isolated on a transparent background; no text.

#### `env.backdrop.warehouse` — Event Warehouse sky backdrop

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `gameplay`, `job-brief`, `home`
- **Supply:** 1920 × 1080 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 450.0 KB
- **Goes to:** `public/assets/environment/warehouse-sky.webp` (then set `path` to `assets/environment/warehouse-sky.webp`)
- **Why:** Painted sky and horizon plate for Event Warehouse — Racking, roller doors and the smell of fresh flight cases.
- **Art brief:** Wide sky, distant skyline and horizon matching the Event Warehouse venue: Racking, roller doors and the smell of fresh flight cases. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.

#### `env.backdrop.london_street` — London Streets sky backdrop

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `gameplay`, `job-brief`, `home`
- **Supply:** 1920 × 1080 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 450.0 KB
- **Goes to:** `public/assets/environment/london_street-sky.webp` (then set `path` to `assets/environment/london_street-sky.webp`)
- **Why:** Painted sky and horizon plate for London Streets — Bright terraces, a red bus and a parking spot that is definitely not a loading bay.
- **Art brief:** Wide sky, distant skyline and horizon matching the London Streets venue: Bright terraces, a red bus and a parking spot that is definitely not a loading bay. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.

#### `env.backdrop.exhibition` — Exhibition Centre sky backdrop

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `gameplay`, `job-brief`, `home`
- **Supply:** 1920 × 1080 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 450.0 KB
- **Goes to:** `public/assets/environment/exhibition-sky.webp` (then set `path` to `assets/environment/exhibition-sky.webp`)
- **Why:** Painted sky and horizon plate for Exhibition Centre — Big banners, shiny floors and a million badges on lanyards.
- **Art brief:** Wide sky, distant skyline and horizon matching the Exhibition Centre venue: Big banners, shiny floors and a million badges on lanyards. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.

#### `env.backdrop.arena` — Concert Arena sky backdrop

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `gameplay`, `job-brief`, `home`
- **Supply:** 1920 × 1080 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 450.0 KB
- **Goes to:** `public/assets/environment/arena-sky.webp` (then set `path` to `assets/environment/arena-sky.webp`)
- **Why:** Painted sky and horizon plate for Concert Arena — House lights down, stage lights up. The crowd is already humming.
- **Art brief:** Wide sky, distant skyline and horizon matching the Concert Arena venue: House lights down, stage lights up. The crowd is already humming. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.

#### `env.backdrop.stadium` — Football Stadium sky backdrop

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `gameplay`, `job-brief`, `home`
- **Supply:** 1920 × 1080 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 450.0 KB
- **Goes to:** `public/assets/environment/stadium-sky.webp` (then set `path` to `assets/environment/stadium-sky.webp`)
- **Why:** Painted sky and horizon plate for Football Stadium — Green pitch, tall floodlights and a matchday roar in the distance.
- **Art brief:** Wide sky, distant skyline and horizon matching the Football Stadium venue: Green pitch, tall floodlights and a matchday roar in the distance. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.

#### `env.backdrop.festival` — Festival Field sky backdrop

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `gameplay`, `job-brief`, `home`
- **Supply:** 1920 × 1080 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 450.0 KB
- **Goes to:** `public/assets/environment/festival-sky.webp` (then set `path` to `assets/environment/festival-sky.webp`)
- **Why:** Painted sky and horizon plate for Festival Field — Marquees, bunting, distant drums. The summer is going to be a good one.
- **Art brief:** Wide sky, distant skyline and horizon matching the Festival Field venue: Marquees, bunting, distant drums. The summer is going to be a good one. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.

#### `env.backdrop.backstage` — Backstage Loading Bay sky backdrop

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `gameplay`, `job-brief`, `home`
- **Supply:** 1920 × 1080 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 450.0 KB
- **Goes to:** `public/assets/environment/backstage-sky.webp` (then set `path` to `assets/environment/backstage-sky.webp`)
- **Why:** Painted sky and horizon plate for Backstage Loading Bay — Concrete, cable runs and a sign that says “quiet please”. Good luck with that.
- **Art brief:** Wide sky, distant skyline and horizon matching the Backstage Loading Bay venue: Concrete, cable runs and a sign that says “quiet please”. Good luck with that. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.

#### `env.backdrop.night_shift` — London Night Shift sky backdrop

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `gameplay`, `job-brief`, `home`
- **Supply:** 1920 × 1080 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 450.0 KB
- **Goes to:** `public/assets/environment/night_shift-sky.webp` (then set `path` to `assets/environment/night_shift-sky.webp`)
- **Why:** Painted sky and horizon plate for London Night Shift — Neon reflections, lit windows and the best parking the city ever gives you.
- **Art brief:** Wide sky, distant skyline and horizon matching the London Night Shift venue: Neon reflections, lit windows and the best parking the city ever gives you. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.

#### `env.backdrop.muddy_field` — Muddy Festival sky backdrop

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `gameplay`, `job-brief`, `home`
- **Supply:** 1920 × 1080 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 450.0 KB
- **Goes to:** `public/assets/environment/muddy_field-sky.webp` (then set `path` to `assets/environment/muddy_field-sky.webp`)
- **Why:** Painted sky and horizon plate for Muddy Festival — The show must go on. Your boots may never recover.
- **Art brief:** Wide sky, distant skyline and horizon matching the Muddy Festival venue: The show must go on. Your boots may never recover. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.

#### `env.backdrop.christmas` — Christmas Production sky backdrop

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `gameplay`, `job-brief`, `home`
- **Supply:** 1920 × 1080 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 450.0 KB
- **Goes to:** `public/assets/environment/christmas-sky.webp` (then set `path` to `assets/environment/christmas-sky.webp`)
- **Why:** Painted sky and horizon plate for Christmas Production — Fairy lights, fake snow and a panto load-in with extra sparkle.
- **Art brief:** Wide sky, distant skyline and horizon matching the Christmas Production venue: Fairy lights, fake snow and a panto load-in with extra sparkle. Put sun, cloud or stage-light detail in the upper two-thirds; keep the lower 40% calm and uncluttered so the procedural 3D yard set and truck sit cleanly in front. No text, no characters, no truck.
- **Notes:** Sits behind the procedural 3D yard set; the current palette is defined in src/game/locations.ts.

#### `promo.story-card` — Vertical story / poster card

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `social`, `promo`
- **Supply:** 1080 × 1920 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 900.0 KB
- **Goes to:** `public/assets/promo/story-card.webp` (then set `path` to `assets/promo/story-card.webp`)
- **Why:** Vertical poster for stories, Shorts covers and print flyers.
- **Art brief:** Portrait crop of the key art: LOAD OUT wordmark at the top, loaded truck and Gaffer in the middle, tagline “LOAD IT. STACK IT. STRAP IT. SEND IT.” near the bottom. Keep 96 px clear safe margins top/bottom and avoid critical content in the outer 12% sides. Bright sunny palette, no small text.

#### `particle.confetti-atlas` — Confetti sprite atlas (4×4)

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `results`, `celebrations`, `reward-reveal`
- **Supply:** 512 × 512 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 180.0 KB
- **Goes to:** `public/assets/particles/confetti-atlas.webp` (then set `path` to `assets/particles/confetti-atlas.webp`)
- **Why:** 4×4 sprite sheet of confetti shapes (rectangles, streamers, stars, dots) for results and reward celebrations.
- **Art brief:** 4×4 grid, 128×128 cells with 4 px transparent padding. Bright house palette (electric blue, sunshine yellow, orange, lime, purple, pink), flat-shaded with a small highlight edge, slightly varied rotation per cell. Transparent background, no text, no borders.

#### `equipment.thumb.pedestrian-barrier-stillage` — pedestrian barrier stillage thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/pedestrian-barrier-stillage.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/pedestrian-barrier-stillage.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for pedestrian-barrier-stillage.
- **Art brief:** Supplied 160px Equipment & Truss Handover PNG.
- **Notes:** Equipment & Truss Handover catalogue-only cargo carrier.

#### `equipment.thumb.heras-stillage` — heras stillage thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/heras-stillage.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/heras-stillage.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for heras-stillage.
- **Art brief:** Supplied 160px Equipment & Truss Handover PNG.
- **Notes:** Equipment & Truss Handover catalogue-only cargo carrier.

#### `equipment.thumb.foh-lighting-desk-case` — foh lighting desk case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/foh-lighting-desk-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/foh-lighting-desk-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for foh-lighting-desk-case.
- **Art brief:** Supplied 160px Equipment & Truss Handover PNG.
- **Notes:** Equipment & Truss Handover catalogue-only cargo carrier.

#### `equipment.thumb.foh-sound-desk-case` — foh sound desk case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/foh-sound-desk-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/foh-sound-desk-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for foh-sound-desk-case.
- **Art brief:** Supplied 160px Equipment & Truss Handover PNG.
- **Notes:** Equipment & Truss Handover catalogue-only cargo carrier.

#### `equipment.thumb.dj-turntable-case` — dj turntable case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/dj-turntable-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/dj-turntable-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for dj-turntable-case.
- **Art brief:** Supplied 160px Equipment & Truss Handover PNG.
- **Notes:** Equipment & Truss Handover catalogue-only cargo carrier.

#### `equipment.thumb.dj-mixer-case` — dj mixer case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/dj-mixer-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/dj-mixer-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for dj-mixer-case.
- **Art brief:** Supplied 160px Equipment & Truss Handover PNG.
- **Notes:** Equipment & Truss Handover catalogue-only cargo carrier.

#### `equipment.thumb.festoon-reel-loaded` — Packed festoon reel thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/festoon-reel-loaded.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/festoon-reel-loaded.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Packed festoon reel.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.

#### `equipment.thumb.festoon-spares-case` — Festoon spare lamp case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/festoon-spares-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/festoon-spares-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Festoon spare lamp case.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.

#### `equipment.thumb.festival-stillage` — Scaffold transport stillage thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/festival-stillage.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/festival-stillage.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Scaffold transport stillage.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.

#### `equipment.thumb.band-drum-case` — Bass drum road case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/band-drum-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/band-drum-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Bass drum road case.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.

#### `equipment.thumb.band-tom-case` — Tom & snare flight case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/band-tom-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/band-tom-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Tom & snare flight case.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.

#### `equipment.thumb.band-hardware-case` — Drum hardware trunk thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/band-hardware-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/band-hardware-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Drum hardware trunk.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.

#### `equipment.thumb.band-cymbal-case` — Cymbal road case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/band-cymbal-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/band-cymbal-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Cymbal road case.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.

#### `equipment.thumb.band-guitar-case` — Guitar flight case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/band-guitar-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/band-guitar-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Guitar flight case.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.

#### `equipment.thumb.band-bass-case` — Bass guitar flight case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/band-bass-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/band-bass-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Bass guitar flight case.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.

#### `equipment.thumb.band-amp-case` — Guitar combo flight case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/band-amp-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/band-amp-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Guitar combo flight case.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.

#### `equipment.thumb.band-bass-amp-case` — Bass stack flight case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/band-bass-amp-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/band-bass-amp-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Bass stack flight case.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.

#### `equipment.thumb.band-keyboard-case` — Keyboard flight case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/band-keyboard-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/band-keyboard-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Keyboard flight case.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.

#### `equipment.thumb.band-mic-case` — Microphone & stand trunk thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/band-mic-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/band-mic-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Microphone & stand trunk.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.

#### `equipment.thumb.band-pedal-case` — Pedal / DI case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/band-pedal-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/band-pedal-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Pedal / DI case.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.

#### `equipment.thumb.band-wedge-case` — Monitor flight case thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/band-wedge-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/band-wedge-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Monitor flight case.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylised game asset. Not a real structural or electrical design.

#### `equipment.thumb.seating-folded-chair` — Folding chair (folded) thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/seating-folded-chair.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/seating-folded-chair.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Folding chair (folded).
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Transport pose of seating-folding-chair, not additional inventory.

#### `equipment.thumb.seating-vip-folded-chair` — VIP chair (folded) thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/seating-vip-folded-chair.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/seating-vip-folded-chair.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for VIP chair (folded).
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Transport pose of seating-vip-padded-chair, not additional inventory.

#### `equipment.thumb.seating-chair-trolley-empty` — Empty chair trolley thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/seating-chair-trolley-empty.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/seating-chair-trolley-empty.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Empty chair trolley.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Transport carrier; no seat stock.

#### `equipment.thumb.seating-chair-trolley-loaded` — Trolley · 24 folding chairs thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/seating-chair-trolley-loaded.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/seating-chair-trolley-loaded.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Trolley · 24 folding chairs.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Loaded carrier for Conference Call; exact 24-chair variant.

#### `equipment.thumb.seating-vip-trolley-loaded` — Trolley · 24 VIP chairs thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/seating-vip-trolley-loaded.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/seating-vip-trolley-loaded.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Trolley · 24 VIP chairs.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Loaded carrier for VIP shift; exact 24-chair variant.

#### `equipment.thumb.seating-grandstand-seat-stillage` — Stillage · 24 tip-up seats thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/seating-grandstand-seat-stillage.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/seating-grandstand-seat-stillage.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Stillage · 24 tip-up seats.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Proposed transport asset: six banks of four existing tip-up seat models; no separate cargo stock until assigned.

#### `equipment.thumb.seating-grandstand-tier-pack` — Carrier · 3 tier modules thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/seating-grandstand-tier-pack.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/seating-grandstand-tier-pack.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Carrier · 3 tier modules.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Stylized nested module transport reference, not a real load plan; one of each existing tier.

#### `equipment.thumb.flooring-pallet-empty` — Empty flooring pallet thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/flooring-pallet-empty.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/flooring-pallet-empty.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Empty flooring pallet.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Carrier reference only.

#### `equipment.thumb.flooring-pedestrian-pallet-loaded` — Pallet · 8 white sheets thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/flooring-pedestrian-pallet-loaded.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/flooring-pedestrian-pallet-loaded.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Pallet · 8 white sheets.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Eight actual sheet models, not separate stock.

#### `equipment.thumb.flooring-heavy-pallet-loaded` — Pallet · 5 trackway mats thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/flooring-heavy-pallet-loaded.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/flooring-heavy-pallet-loaded.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Pallet · 5 trackway mats.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Five actual mat models, not separate stock.

#### `equipment.thumb.flooring-pedestrian-ramp-stack` — Stack · 2 pedestrian ramps thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/flooring-pedestrian-ramp-stack.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/flooring-pedestrian-ramp-stack.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Stack · 2 pedestrian ramps.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Two actual edge ramps.

#### `equipment.thumb.flooring-heavy-ramp-stack` — Stack · 2 heavy ramps thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/flooring-heavy-ramp-stack.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/flooring-heavy-ramp-stack.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Stack · 2 heavy ramps.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Two actual edge ramps.

#### `equipment.thumb.power-cable-reel` — Cable reel thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/power-cable-reel.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/power-cable-reel.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Cable reel.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Reusable cable carrier art; do not duplicate existing cable equipment.

#### `equipment.thumb.power-cable-basket-loaded` — Loaded power cable basket thumbnail

- **Today:** production shipped — optional upgrade (`src/render/equipment-thumbs/power-cable-basket-loaded.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `src/render/equipment-thumbs/power-cable-basket-loaded.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Loaded power cable basket.
- **Art brief:** Supplied 160px Festival & Band Complete Handover PNG.
- **Notes:** Transport bundle only, not extra lead stock.

#### `equipment.thumb.led-stack-hardware-stillage` — LED ground support stillage

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/led-stack-hardware-stillage.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/led-stack-hardware-stillage.png` or add the new file at the path in the register
- **Why:** LED rigging cargo thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.

#### `equipment.thumb.led-flying-hardware-case` — LED flying hardware flight case

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/led-flying-hardware-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/led-flying-hardware-case.png` or add the new file at the path in the register
- **Why:** LED rigging cargo thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.

#### `equipment.thumb.rig-motor-compact-case` — Compact chain motor flight case

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/rig-motor-compact-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/rig-motor-compact-case.png` or add the new file at the path in the register
- **Why:** LED rigging cargo thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.

#### `equipment.thumb.rig-motor-standard-case` — Standard chain motor flight case

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/rig-motor-standard-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/rig-motor-standard-case.png` or add the new file at the path in the register
- **Why:** LED rigging cargo thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.

#### `equipment.thumb.rig-motor-heavy-case` — Large touring chain motor flight case

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/rig-motor-heavy-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/rig-motor-heavy-case.png` or add the new file at the path in the register
- **Why:** LED rigging cargo thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.

#### `equipment.thumb.rig-truss-hardware-case` — Truss hardware flightcase

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/rig-truss-hardware-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/rig-truss-hardware-case.png` or add the new file at the path in the register
- **Why:** Compact truss hardware flightcase thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links pins, R-clips and hammer; open view adds no stock.

#### `equipment.thumb.audio-microphone-case` — Microphone flightcase

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/audio-microphone-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/audio-microphone-case.png` or add the new file at the path in the register
- **Why:** Six-slot microphone flightcase thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links six handheld vocal microphones; open view adds no stock.

#### `equipment.thumb.control-audio-rack` — Audio control flight rack

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/control-audio-rack.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/control-audio-rack.png` or add the new file at the path in the register
- **Why:** Show-control rack thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One rack links individual electronic modules, open view adds no separate stock.

#### `equipment.thumb.control-lighting-rack` — Lighting & motor control flight rack

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/control-lighting-rack.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/control-lighting-rack.png` or add the new file at the path in the register
- **Why:** Show-control rack thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One rack links individual electronic modules, open view adds no separate stock.

#### `equipment.thumb.control-video-rack` — Video control flight rack

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/control-video-rack.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/control-video-rack.png` or add the new file at the path in the register
- **Why:** Show-control rack thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One rack links individual electronic modules, open view adds no separate stock.

#### `equipment.thumb.wireless-performer-case` — Wireless performer microphone case

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/wireless-performer-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/wireless-performer-case.png` or add the new file at the path in the register
- **Why:** Wireless and crew comms case thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual equipment, open view adds no separate stock.

#### `equipment.thumb.wireless-aerial-case` — RF paddle aerial twin case

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/wireless-aerial-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/wireless-aerial-case.png` or add the new file at the path in the register
- **Why:** Wireless and crew comms case thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual equipment, open view adds no separate stock.

#### `equipment.thumb.wireless-iem-case` — In-ear monitor flightcase

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/wireless-iem-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/wireless-iem-case.png` or add the new file at the path in the register
- **Why:** Wireless and crew comms case thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual equipment, open view adds no separate stock.

#### `equipment.thumb.comms-radio-case` — Crew radio and charger case

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/comms-radio-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/comms-radio-case.png` or add the new file at the path in the register
- **Why:** Wireless and crew comms case thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual equipment, open view adds no separate stock.

#### `equipment.thumb.comms-intercom-case` — Crew intercom flightcase

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/comms-intercom-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/comms-intercom-case.png` or add the new file at the path in the register
- **Why:** Wireless and crew comms case thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual equipment, open view adds no separate stock.

#### `equipment.thumb.signal-audio-trunk` — Audio signal cable trunk

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/signal-audio-trunk.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/signal-audio-trunk.png` or add the new file at the path in the register
- **Why:** Packed signal cable trunk thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual leads; open view adds no separate stock.

#### `equipment.thumb.signal-lighting-trunk` — Lighting cable trunk

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/signal-lighting-trunk.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/signal-lighting-trunk.png` or add the new file at the path in the register
- **Why:** Packed signal cable trunk thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual leads; open view adds no separate stock.

#### `equipment.thumb.signal-video-trunk` — Video & network cable trunk

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/signal-video-trunk.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/signal-video-trunk.png` or add the new file at the path in the register
- **Why:** Packed signal cable trunk thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual leads; open view adds no separate stock.

#### `equipment.thumb.rig-sling-trunk` — Sling and safety bond trunk

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/rig-sling-trunk.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/rig-sling-trunk.png` or add the new file at the path in the register
- **Why:** Packed rigging hardware flightcase thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual game equipment; open view adds no separate stock.

#### `equipment.thumb.rig-lifting-hardware-case` — Lifting hardware flightcase

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/rig-lifting-hardware-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/rig-lifting-hardware-case.png` or add the new file at the path in the register
- **Why:** Packed rigging hardware flightcase thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual game equipment; open view adds no separate stock.

#### `equipment.thumb.rig-motor-accessory-case` — Motor accessory flightcase

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/rig-motor-accessory-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/rig-motor-accessory-case.png` or add the new file at the path in the register
- **Why:** Packed rigging hardware flightcase thumbnail
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** One carrier links individual game equipment; open view adds no separate stock.

#### `equipment.thumb.v3-protective-case-small` — Compact protective hard case thumbnail

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/images/v3-protective-case-small.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/festival-kit/images/v3-protective-case-small.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Compact protective hard case.
- **Art brief:** Transparent PNG rendered from the matching original 3D cargo model.
- **Notes:** Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.

#### `equipment.thumb.v3-protective-case-roller` — Protective carry-on roller case thumbnail

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/images/v3-protective-case-roller.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/festival-kit/images/v3-protective-case-roller.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Protective carry-on roller case.
- **Art brief:** Transparent PNG rendered from the matching original 3D cargo model.
- **Notes:** Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.

#### `equipment.thumb.v3-protective-case-large` — Large protective touring roller case thumbnail

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/images/v3-protective-case-large.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/festival-kit/images/v3-protective-case-large.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Large protective touring roller case.
- **Art brief:** Transparent PNG rendered from the matching original 3D cargo model.
- **Notes:** Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.

#### `equipment.thumb.v3-engineer-mobile-case` — Engineer mobile five-drawer flightcase thumbnail

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/images/v3-engineer-mobile-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/festival-kit/images/v3-engineer-mobile-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Engineer mobile five-drawer flightcase.
- **Art brief:** Transparent PNG rendered from the matching original 3D cargo model.
- **Notes:** Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.

#### `equipment.thumb.v3-light-hybrid-twin-case` — Hybrid fixture twin flightcase thumbnail

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/images/v3-light-hybrid-twin-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/festival-kit/images/v3-light-hybrid-twin-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Hybrid fixture twin flightcase.
- **Art brief:** Transparent PNG rendered from the matching original 3D cargo model.
- **Notes:** Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.

#### `equipment.thumb.v3-light-wash-quad-case` — Four pixel-wash fixture flightcase thumbnail

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/images/v3-light-wash-quad-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/festival-kit/images/v3-light-wash-quad-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Four pixel-wash fixture flightcase.
- **Art brief:** Transparent PNG rendered from the matching original 3D cargo model.
- **Notes:** Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.

#### `equipment.thumb.v3-light-outdoor-single-case` — Heavy profile single flightcase thumbnail

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/images/v3-light-outdoor-single-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/festival-kit/images/v3-light-outdoor-single-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Heavy profile single flightcase.
- **Art brief:** Transparent PNG rendered from the matching original 3D cargo model.
- **Notes:** Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.

#### `equipment.thumb.v3-light-batten-triple-case` — Triple LED batten flightcase thumbnail

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/images/v3-light-batten-triple-case.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/festival-kit/images/v3-light-batten-triple-case.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Triple LED batten flightcase.
- **Art brief:** Transparent PNG rendered from the matching original 3D cargo model.
- **Notes:** Original LOAD OUT touring model. Fictional game stock; no real loading or rigging specifications.

#### `equipment.thumb.v3-combination-ladder` — Three-section aluminium combination ladder · packed thumbnail

- **Today:** production shipped — optional upgrade (`public/assets/festival-kit/images/v3-combination-ladder.png`) · **Version:** 1.0.0 · **Screens:** `game-manifest`, `game-dock`, `forklift-hud`, `job-brief`, `showroom-cargo`
- **Supply:** 512 × 512 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/festival-kit/images/v3-combination-ladder.png` or add the new file at the path in the register
- **Why:** Inventory thumbnail for Three-section aluminium combination ladder · packed.
- **Art brief:** Transparent PNG rendered from the matching original 3D cargo model.
- **Notes:** Original LOAD OUT access/plant game visual. No real-world equipment rating or operating instruction.

#### `equipment.thumb.room-banquet-table` — Round banquet table

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/room-banquet-table.svg`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `room-blueprint`
- **Supply:** 160 × 160 px · SVG recommended (PNG, WebP or SVG accepted) · transparency: required · max 20.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/room-banquet-table.svg` or add the new file at the path in the register
- **Why:** Cloth-dressed round banquet table for freely editable indoor room layouts.
- **Art brief:** Original 160px scalable equipment illustration matching procedural room model.
- **Notes:** Individual cosmetic Blueprint kit, not additional truck cargo.

#### `equipment.thumb.room-dancefloor-panel` — Modular oak dancefloor panel

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/room-dancefloor-panel.svg`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `room-blueprint`
- **Supply:** 160 × 160 px · SVG recommended (PNG, WebP or SVG accepted) · transparency: required · max 20.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/room-dancefloor-panel.svg` or add the new file at the path in the register
- **Why:** Single modular parquet dancefloor tile for freely editable indoor layouts.
- **Art brief:** Original 160px scalable equipment illustration matching procedural room model.
- **Notes:** Individual cosmetic Blueprint kit, not additional truck cargo.

#### `equipment.thumb.room-trestle-table` — Folding trestle table

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/room-trestle-table.svg`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `room-blueprint`
- **Supply:** 160 × 160 px · SVG recommended (PNG, WebP or SVG accepted) · transparency: required · max 20.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/room-trestle-table.svg` or add the new file at the path in the register
- **Why:** Original folding conference and service table.
- **Art brief:** Original 160px vector equipment illustration matching procedural room component.
- **Notes:** Individual cosmetic kit in the room Blueprint, not additional truck cargo.

#### `equipment.thumb.room-poseur-table` — Bar-height poseur table

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/room-poseur-table.svg`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `room-blueprint`
- **Supply:** 160 × 160 px · SVG recommended (PNG, WebP or SVG accepted) · transparency: required · max 20.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/room-poseur-table.svg` or add the new file at the path in the register
- **Why:** Original standing-height table for reception and club rooms.
- **Art brief:** Original 160px vector equipment illustration matching procedural room component.
- **Notes:** Individual cosmetic kit in the room Blueprint, not additional truck cargo.

#### `equipment.thumb.room-buffet-table` — Dressed buffet table

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/room-buffet-table.svg`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `room-blueprint`
- **Supply:** 160 × 160 px · SVG recommended (PNG, WebP or SVG accepted) · transparency: required · max 20.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/room-buffet-table.svg` or add the new file at the path in the register
- **Why:** Original rectangular catering table with linen skirt.
- **Art brief:** Original 160px vector equipment illustration matching procedural room component.
- **Notes:** Individual cosmetic kit in the room Blueprint, not additional truck cargo.

#### `equipment.thumb.room-stage-riser` — Raised DJ stage

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/room-stage-riser.svg`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `room-blueprint`
- **Supply:** 160 × 160 px · SVG recommended (PNG, WebP or SVG accepted) · transparency: required · max 20.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/room-stage-riser.svg` or add the new file at the path in the register
- **Why:** Fictional raised platform with separate DJ console above.
- **Art brief:** Original 160px vector equipment illustration matching procedural room component.
- **Notes:** Individual cosmetic kit in the room Blueprint, not additional truck cargo.

#### `equipment.thumb.room-laser-stand` — Show effects tower

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/room-laser-stand.svg`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `room-blueprint`
- **Supply:** 160 × 160 px · SVG recommended (PNG, WebP or SVG accepted) · transparency: required · max 20.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/room-laser-stand.svg` or add the new file at the path in the register
- **Why:** Separate fictional show fixture support tower.
- **Art brief:** Original 160px vector equipment illustration matching procedural room component.
- **Notes:** Individual cosmetic kit in the room Blueprint, not additional truck cargo.

#### `equipment.thumb.room-dj-console` — DJ console

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/room-dj-console.svg`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `room-blueprint`
- **Supply:** 160 × 160 px · SVG recommended (PNG, WebP or SVG accepted) · transparency: required · max 20.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/room-dj-console.svg` or add the new file at the path in the register
- **Why:** Original separate console with a surface for existing DJ kit.
- **Art brief:** Original 160px vector equipment illustration matching procedural room component.
- **Notes:** Individual cosmetic kit in the room Blueprint, not additional truck cargo.

#### `equipment.thumb.room-horn-sub` — Old-school horn-loaded bass bin

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/room-horn-sub.svg`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `room-blueprint`
- **Supply:** 160 × 160 px · SVG recommended (PNG, WebP or SVG accepted) · transparency: required · max 20.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/room-horn-sub.svg` or add the new file at the path in the register
- **Why:** Original period-inspired bass enclosure for fictional rave and club scenes.
- **Art brief:** Original 160px vector equipment illustration matching procedural room component.
- **Notes:** Individual cosmetic kit in the room Blueprint, not additional truck cargo.

#### `equipment.thumb.room-horn-top` — Old-school mid/high cabinet

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/room-horn-top.svg`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `room-blueprint`
- **Supply:** 160 × 160 px · SVG recommended (PNG, WebP or SVG accepted) · transparency: required · max 20.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/room-horn-top.svg` or add the new file at the path in the register
- **Why:** Original period-inspired separate mid/high cabinet model.
- **Art brief:** Original 160px vector equipment illustration matching procedural room component.
- **Notes:** Individual cosmetic kit in the room Blueprint, not additional truck cargo.

#### `equipment.thumb.room-laser-fixture` — Show laser fixture

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/room-laser-fixture.svg`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `room-blueprint`
- **Supply:** 160 × 160 px · SVG recommended (PNG, WebP or SVG accepted) · transparency: required · max 20.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/room-laser-fixture.svg` or add the new file at the path in the register
- **Why:** Original fictional show-lighting game prop.
- **Art brief:** Original 160px vector equipment illustration matching procedural room component.
- **Notes:** Individual cosmetic kit in the room Blueprint, not additional truck cargo.

#### `equipment.package.set-headline` — Outdoor headline stage assembled preview

- **Today:** production shipped — optional upgrade (`public/assets/creative-packages/set-headline.webp`) · **Version:** 1.0.0 · **Screens:** `own-your-event`
- **Supply:** 384 × 256 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/creative-packages/set-headline.webp` or add the new file at the path in the register
- **Why:** Preview the whole build set at its default quantity rather than a loose part.
- **Art brief:** Preview the whole build set at its default quantity rather than a loose part.

#### `equipment.package.set-arena` — Indoor headline stage assembled preview

- **Today:** production shipped — optional upgrade (`public/assets/creative-packages/set-arena.webp`) · **Version:** 1.0.0 · **Screens:** `own-your-event`
- **Supply:** 384 × 256 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/creative-packages/set-arena.webp` or add the new file at the path in the register
- **Why:** Preview the whole build set at its default quantity rather than a loose part.
- **Art brief:** Preview the whole build set at its default quantity rather than a loose part.

#### `equipment.package.set-scaffold-platform` — System scaffold stage platform assembled preview

- **Today:** production shipped — optional upgrade (`public/assets/creative-packages/set-scaffold-platform.webp`) · **Version:** 1.0.0 · **Screens:** `own-your-event`
- **Supply:** 384 × 256 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/creative-packages/set-scaffold-platform.webp` or add the new file at the path in the register
- **Why:** Preview the whole build set at its default quantity rather than a loose part.
- **Art brief:** Preview the whole build set at its default quantity rather than a loose part.

#### `equipment.package.set-lounge` — Live lounge stage and AV assembled preview

- **Today:** production shipped — optional upgrade (`public/assets/creative-packages/set-lounge.webp`) · **Version:** 1.0.0 · **Screens:** `own-your-event`
- **Supply:** 384 × 256 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/creative-packages/set-lounge.webp` or add the new file at the path in the register
- **Why:** Preview the whole build set at its default quantity rather than a loose part.
- **Art brief:** Preview the whole build set at its default quantity rather than a loose part.

#### `equipment.package.set-production` — Headline production system assembled preview

- **Today:** production shipped — optional upgrade (`public/assets/creative-packages/set-production.webp`) · **Version:** 1.0.0 · **Screens:** `own-your-event`
- **Supply:** 384 × 256 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/creative-packages/set-production.webp` or add the new file at the path in the register
- **Why:** Preview the whole build set at its default quantity rather than a loose part.
- **Art brief:** Preview the whole build set at its default quantity rather than a loose part.

#### `equipment.package.set-pa-screens` — Headline PA and screens assembled preview

- **Today:** production shipped — optional upgrade (`public/assets/creative-packages/set-pa-screens.webp`) · **Version:** 1.0.0 · **Screens:** `own-your-event`
- **Supply:** 384 × 256 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/creative-packages/set-pa-screens.webp` or add the new file at the path in the register
- **Why:** Preview the whole build set at its default quantity rather than a loose part.
- **Art brief:** Preview the whole build set at its default quantity rather than a loose part.

#### `equipment.package.set-backline` — Full band backline assembled preview

- **Today:** production shipped — optional upgrade (`public/assets/creative-packages/set-backline.webp`) · **Version:** 1.0.0 · **Screens:** `own-your-event`
- **Supply:** 384 × 256 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/creative-packages/set-backline.webp` or add the new file at the path in the register
- **Why:** Preview the whole build set at its default quantity rather than a loose part.
- **Art brief:** Preview the whole build set at its default quantity rather than a loose part.

#### `equipment.package.set-seats` — Seating bank assembled preview

- **Today:** production shipped — optional upgrade (`public/assets/creative-packages/set-seats.webp`) · **Version:** 1.0.0 · **Screens:** `own-your-event`
- **Supply:** 384 × 256 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/creative-packages/set-seats.webp` or add the new file at the path in the register
- **Why:** Preview the whole build set at its default quantity rather than a loose part.
- **Art brief:** Preview the whole build set at its default quantity rather than a loose part.

#### `equipment.package.set-expo` — Shell scheme stand assembled preview

- **Today:** production shipped — optional upgrade (`public/assets/creative-packages/set-expo.webp`) · **Version:** 1.0.0 · **Screens:** `own-your-event`
- **Supply:** 384 × 256 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/creative-packages/set-expo.webp` or add the new file at the path in the register
- **Why:** Preview the whole build set at its default quantity rather than a loose part.
- **Art brief:** Preview the whole build set at its default quantity rather than a loose part.

#### `equipment.package.set-expo-drape` — Pipe and drape AV stand assembled preview

- **Today:** production shipped — optional upgrade (`public/assets/creative-packages/set-expo-drape.webp`) · **Version:** 1.0.0 · **Screens:** `own-your-event`
- **Supply:** 384 × 256 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/creative-packages/set-expo-drape.webp` or add the new file at the path in the register
- **Why:** Preview the whole build set at its default quantity rather than a loose part.
- **Art brief:** Preview the whole build set at its default quantity rather than a loose part.

#### `equipment.package.set-expo-island` — Open island AV stand assembled preview

- **Today:** production shipped — optional upgrade (`public/assets/creative-packages/set-expo-island.webp`) · **Version:** 1.0.0 · **Screens:** `own-your-event`
- **Supply:** 384 × 256 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/creative-packages/set-expo-island.webp` or add the new file at the path in the register
- **Why:** Preview the whole build set at its default quantity rather than a loose part.
- **Art brief:** Preview the whole build set at its default quantity rather than a loose part.

#### `equipment.package.set-indoor-power` — Indoor house distribution assembled preview

- **Today:** production shipped — optional upgrade (`public/assets/creative-packages/set-indoor-power.webp`) · **Version:** 1.0.0 · **Screens:** `own-your-event`
- **Supply:** 384 × 256 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/creative-packages/set-indoor-power.webp` or add the new file at the path in the register
- **Why:** Preview the whole build set at its default quantity rather than a loose part.
- **Art brief:** Preview the whole build set at its default quantity rather than a loose part.

#### `equipment.package.set-power` — Generator and distribution assembled preview

- **Today:** production shipped — optional upgrade (`public/assets/creative-packages/set-power.webp`) · **Version:** 1.0.0 · **Screens:** `own-your-event`
- **Supply:** 384 × 256 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/creative-packages/set-power.webp` or add the new file at the path in the register
- **Why:** Preview the whole build set at its default quantity rather than a loose part.
- **Art brief:** Preview the whole build set at its default quantity rather than a loose part.

#### `equipment.package.set-pit` — Front-of-stage barrier bank assembled preview

- **Today:** production shipped — optional upgrade (`public/assets/creative-packages/set-pit.webp`) · **Version:** 1.0.0 · **Screens:** `own-your-event`
- **Supply:** 384 × 256 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 64.0 KB
- **Goes to:** replace `public/assets/creative-packages/set-pit.webp` or add the new file at the path in the register
- **Why:** Preview the whole build set at its default quantity rather than a loose part.
- **Art brief:** Preview the whole build set at its default quantity rather than a loose part.

#### `equipment.thumb.pit-mega-exit` — Mega Exit emergency vehicle double gate

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-mega-exit.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-mega-exit.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Green paired doors, black perforated side panels and dark threshold. Fictional game art, not engineered access guidance.

#### `model.equipment.pit-mega-exit` — Mega Exit emergency vehicle double gate

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-mega-exit.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-mega-exit.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Green paired doors, black perforated side panels and dark threshold. Fictional game art, not engineered access guidance.

#### `equipment.thumb.pit-g3-black-1m` — G3-style black 1m pit section

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-g3-black-1m.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-g3-black-1m.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-g3-black-1m` — G3-style black 1m pit section

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-g3-black-1m.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-g3-black-1m.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-straight-half-silver` — Silver half-metre pit section

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-straight-half-silver.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-straight-half-silver.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-straight-half-silver` — Silver half-metre pit section

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-straight-half-silver.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-straight-half-silver.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-g3-black-half` — G3-style black half-metre pit section

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-g3-black-half.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-g3-black-half.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-g3-black-half` — G3-style black half-metre pit section

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-g3-black-half.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-g3-black-half.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-reverse-22p5` — Reverse 22.5° aluminium pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-reverse-22p5.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-reverse-22p5.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-reverse-22p5` — Reverse 22.5° aluminium pit barrier

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-reverse-22p5.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-reverse-22p5.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-snake-runner` — Narrow Snake Runner

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-snake-runner.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-snake-runner.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-snake-runner` — Narrow Snake Runner

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-snake-runner.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-snake-runner.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-wedge-5p5` — Narrow 5.5° wedge

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-wedge-5p5.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-wedge-5p5.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `model.equipment.pit-wedge-5p5` — Narrow 5.5° wedge

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-wedge-5p5.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-wedge-5p5.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Visual game asset. Nominal dimensions and connector drawing values do not constitute structural or crowd-management approval.

#### `equipment.thumb.pit-vario-30` — Vario corner · +30° game preset

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-vario-30.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-vario-30.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Static selectable game angle preset, not a continuously articulated or engineered installation.

#### `model.equipment.pit-vario-30` — Vario corner · +30° game preset

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-vario-30.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-vario-30.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Static selectable game angle preset, not a continuously articulated or engineered installation.

#### `equipment.thumb.pit-vario-reverse-30` — Vario corner · −30° game preset

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-vario-reverse-30.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-vario-reverse-30.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Static selectable game angle preset, not a continuously articulated or engineered installation.

#### `model.equipment.pit-vario-reverse-30` — Vario corner · −30° game preset

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-vario-reverse-30.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-vario-reverse-30.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Static selectable game angle preset, not a continuously articulated or engineered installation.

#### `equipment.thumb.pit-flex-60` — Flex corner · +60° game preset

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-flex-60.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-flex-60.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Static selectable game angle preset, not a continuously articulated or engineered installation.

#### `model.equipment.pit-flex-60` — Flex corner · +60° game preset

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-flex-60.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-flex-60.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Static selectable game angle preset, not a continuously articulated or engineered installation.

#### `equipment.thumb.pit-flex-reverse-60` — Flex corner · −60° game preset

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/pit-flex-reverse-60.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** 360 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 128.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/pit-flex-reverse-60.png` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Static selectable game angle preset, not a continuously articulated or engineered installation.

#### `model.equipment.pit-flex-reverse-60` — Flex corner · −60° game preset

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/pit-flex-reverse-60.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`, `barrier-logistics`, `own-your-event`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 512.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/pit-flex-reverse-60.glb` or add the new file at the path in the register
- **Why:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Art brief:** Fictional playable barrier logistics equipment and Blueprint catalogue artwork.
- **Notes:** Static selectable game angle preset, not a continuously articulated or engineered installation.

#### `equipment.thumb.rig-pickle-control` — Pickle motor control

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/rig-pickle-control.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/rig-pickle-control.png` or add the new file at the path in the register
- **Why:** Stock picture on the kit shelf.
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.

#### `model.equipment.rig-rope-pulley` — Rope and pulley

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/rig-rope-pulley.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 192.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/rig-rope-pulley.glb` or add the new file at the path in the register
- **Why:** A coil of rope and a single pulley with a hook, for hauling a strap or a light up to whoever is working above. Kit shelf. No job uses it yet.
- **Art brief:** A coil of rope and a single pulley with a hook, for hauling a strap or a light up to whoever is working above. Kit shelf. No job uses it yet.
- **Notes:** Plain colours, no pictures, no maker’s name. Game art only, not lifting advice.

#### `equipment.thumb.rig-rope-pulley` — Rope and pulley

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/rig-rope-pulley.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/rig-rope-pulley.png` or add the new file at the path in the register
- **Why:** Stock picture on the kit shelf.
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.

#### `model.equipment.rig-kit-bag` — Rope and kit bag

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/rig-kit-bag.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 192.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/rig-kit-bag.glb` or add the new file at the path in the register
- **Why:** An open canvas bag with a stiff base and carry straps. Rope, straps and shackles go up in the basket in it. Kit shelf. No job uses it yet.
- **Art brief:** An open canvas bag with a stiff base and carry straps. Rope, straps and shackles go up in the basket in it. Kit shelf. No job uses it yet.
- **Notes:** Plain colours, no pictures, no maker’s name. Game art only, not lifting advice.

#### `equipment.thumb.rig-kit-bag` — Rope and kit bag

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/rig-kit-bag.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/rig-kit-bag.png` or add the new file at the path in the register
- **Why:** Stock picture on the kit shelf.
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.

#### `model.equipment.rig-tag-line` — Tag line

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/models/rig-tag-line.glb`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 192.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/models/rig-tag-line.glb` or add the new file at the path in the register
- **Why:** A light rope with a snap hook. Clipped to a load, it lets somebody on the floor keep it from swinging. Kit shelf. No job uses it yet.
- **Art brief:** A light rope with a snap hook. Clipped to a load, it lets somebody on the floor keep it from swinging. Kit shelf. No job uses it yet.
- **Notes:** Plain colours, no pictures, no maker’s name. Game art only, not lifting advice.

#### `equipment.thumb.rig-tag-line` — Tag line

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/rig-tag-line.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/rig-tag-line.png` or add the new file at the path in the register
- **Why:** Stock picture on the kit shelf.
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.

#### `equipment.thumb.rig-beam-padding` — Beam-edge padding

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/rig-beam-padding.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/rig-beam-padding.png` or add the new file at the path in the register
- **Why:** Stock picture on the kit shelf.
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.

#### `equipment.thumb.cable-flight-case` — Cable flight case

- **Today:** production shipped — optional upgrade (`public/assets/blueprint-kit/images/cable-flight-case.png`) · **Version:** 1.0.0 · **Screens:** `blueprint-studio`, `kit-showroom`
- **Supply:** 320 × 320 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 200.0 KB
- **Goes to:** replace `public/assets/blueprint-kit/images/cable-flight-case.png` or add the new file at the path in the register
- **Why:** Stock picture on the kit shelf.
- **Art brief:** Matching 320px transparent render from the authored GLB model.
- **Notes:** Rendered from matching game model.

### P3 — Nice-to-have polish: favicons, optional 3D optimisation, atmosphere sprites.

*12 assets · 3 planned slots · 9 optional upgrades of shipped assets.*

#### `icon.app.favicon-32` — Favicon 32

- **Today:** production shipped — optional upgrade (`public/icons/favicon-32.png`) · **Version:** 2.0.0 · **Screens:** `browser-tab`, `bookmark`
- **Supply:** 32 × 32 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: optional · max 12.0 KB
- **Goes to:** replace `public/icons/favicon-32.png` or add the new file at the path in the register
- **Why:** Browser tab favicon declared in index.html.
- **Art brief:** Simple 32×32 export of the LOAD OUT tile: blue rounded square, yellow truck/crate silhouette. Avoid fine detail at this size.

#### `ui.panel.dock-frame` — Dock / sheet panel 9-slice frame

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `gameplay-dock`, `home`, `modals`
- **Supply:** 1024 × 1024 px · PNG recommended (PNG, WebP or SVG accepted) · transparency: required · max 300.0 KB
- **Goes to:** `public/assets/ui/panel-frame.png` (then set `path` to `assets/ui/panel-frame.png`)
- **Why:** Cream rounded panel frame (9-slice) that gives sheets, modals and the dock a crafted, toy-like finish.
- **Art brief:** Cream paper-like panel with a navy keyline, a subtle top highlight and a chunky darker blue bottom lip; decorative corner screws or crate tick marks kept inside the corner slices. Flat/tileable centre so it stretches cleanly; transparent outside the rounded corners. Export with 9-slice insets 96, 96, 96, 96 and record them here. No baked text.
- **Notes:** 9-slice insets (left, top, right, bottom) = 96, 96, 96, 96 px on the 1024×1024 master.

#### `model.gaffer` — Gaffer character model (GLB)

- **Today:** production shipped — optional upgrade (`src/render/gaffer-rig.glb`) · **Version:** 2.0.0 · **Screens:** `gameplay-dock`, `briefing`, `results`, `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 4.00 MB
- **Goes to:** replace `src/render/gaffer-rig.glb` or add the new file at the path in the register
- **Why:** Animated crew chief 3D model shown beside the truck during shifts, briefings and results. GafferRig falls back to its procedural model if the GLB cannot load.
- **Art brief:** Animated crew chief 3D model shown beside the truck during shifts, briefings and results. GafferRig falls back to its procedural model if the GLB cannot load.
- **Notes:** Orange vest and pearl helmet from the LOAD OUT icon, with the crew palette retained. Keep the exact node names in the model spec: GafferRig looks them up by name and silently falls back if any are missing.

#### `vehicle.material.atlas` — Vehicle PBR material texture set

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `showroom`, `gameplay`
- **Supply:** 2048 × 2048 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: opaque · max 900.0 KB
- **Goes to:** `public/assets/vehicles/vehicle-material-atlas.webp` (then set `path` to `assets/vehicles/vehicle-material-atlas.webp`)
- **Why:** Shared PBR texture set (base colour, roughness, subtle metal flake and road dirt) for the vehicle GLBs and the procedural fallback.
- **Art brief:** Neutral tileable maps in four quadrants: painted metal with subtle flake, rubber tyre, brushed metal, dusty chassis/glass grime. No baked lighting, no text, no livery colours, no brand marks. Seamless at tile edges.
- **Notes:** One atlas shared by all truck models; tint in-engine for liveries.

#### `model.flatbed.dropside35` — 3.5T Dropside 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/flatbeds/dropside35.glb`) · **Version:** 1.1.0 · **Screens:** `forklift-gameplay`, `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 5.00 MB
- **Goes to:** replace `public/assets/models/flatbeds/dropside35.glb` or add the new file at the path in the register
- **Why:** Drop-in GLB for the 3.5T Dropside flatbed used in Forklift Frenzy; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Art brief:** Bright stylised dropside truck matching the in-game rig: cab #ffb81c, body #3473c8, open cargo deck 5 × 4 × 10 cells, no tail lift. Keep the deck clear for cargo, separate wheels and cab, toy-like proportions; no baked ground or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json DS35; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.flatbed.flatbed75` — 7.5T Flatbed 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/flatbeds/flatbed75.glb`) · **Version:** 1.1.0 · **Screens:** `forklift-gameplay`, `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 5.00 MB
- **Goes to:** replace `public/assets/models/flatbeds/flatbed75.glb` or add the new file at the path in the register
- **Why:** Drop-in GLB for the 7.5T Flatbed flatbed used in Forklift Frenzy; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Art brief:** Bright stylised flatbed truck matching the in-game rig: cab #e94b3e, body #2f68c9, open cargo deck 6 × 4 × 13 cells, no tail lift. Keep the deck clear for cargo, separate wheels and cab, toy-like proportions; no baked ground or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json FB75; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.flatbed.rigid18` — 18T Rigid Flatbed 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/flatbeds/rigid18.glb`) · **Version:** 1.1.0 · **Screens:** `forklift-gameplay`, `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 5.00 MB
- **Goes to:** replace `public/assets/models/flatbeds/rigid18.glb` or add the new file at the path in the register
- **Why:** Drop-in GLB for the 18T Rigid Flatbed flatbed used in Forklift Frenzy; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Art brief:** Bright stylised flatbed truck matching the in-game rig: cab #2ac3a1, body #2b5cb8, open cargo deck 6 × 5 × 15 cells, no tail lift. Keep the deck clear for cargo, separate wheels and cab, toy-like proportions; no baked ground or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json FB18; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.flatbed.rigid26` — 26T Rigid Flatbed 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/flatbeds/rigid26.glb`) · **Version:** 1.1.0 · **Screens:** `forklift-gameplay`, `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 5.00 MB
- **Goes to:** replace `public/assets/models/flatbeds/rigid26.glb` or add the new file at the path in the register
- **Why:** Drop-in GLB for the 26T Rigid Flatbed flatbed used in Forklift Frenzy; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Art brief:** Bright stylised flatbed truck matching the in-game rig: cab #f16a44, body #1750a6, open cargo deck 7 × 5 × 17 cells, no tail lift. Keep the deck clear for cargo, separate wheels and cab, toy-like proportions; no baked ground or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json FB26; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.flatbed.artic44` — 44T Articulated Flatbed 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/flatbeds/artic44.glb`) · **Version:** 1.1.0 · **Screens:** `forklift-gameplay`, `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 5.00 MB
- **Goes to:** replace `public/assets/models/flatbeds/artic44.glb` or add the new file at the path in the register
- **Why:** Drop-in GLB for the 44T Articulated Flatbed flatbed used in Forklift Frenzy; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Art brief:** Bright stylised articulated flatbed matching the in-game rig: cab #ffcb38, body #1e4ca4, open cargo deck 7 × 6 × 20 cells, no tail lift. Keep the deck clear for cargo, separate wheels and cab, toy-like proportions; no baked ground or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json AF44; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `model.flatbed.stepframe` — Step-Frame Trailer 3D model (GLB)

- **Today:** production shipped — optional upgrade (`public/assets/models/flatbeds/stepframe.glb`) · **Version:** 1.1.0 · **Screens:** `forklift-gameplay`, `showroom`
- **Supply:** GLB recommended (GLB or glTF accepted) · transparency: n/a · max 5.00 MB
- **Goes to:** replace `public/assets/models/flatbeds/stepframe.glb` or add the new file at the path in the register
- **Why:** Drop-in GLB for the Step-Frame Trailer flatbed used in Forklift Frenzy; procedural buildFlatbed() in src/forklift/forklift-rigs.ts remains the fallback.
- **Art brief:** Bright stylised step-frame trailer matching the in-game rig: cab #e3405a, body #3d4fa5, open cargo deck 7 × 6 × 20 cells, no tail lift. Keep the deck clear for cargo, separate wheels and cab, toy-like proportions; no baked ground or text.
- **Notes:** Delivered in the owner-supplied LOAD OUT DeepSeek Fleet v1.1 package (20 Dec 2026). Source: fleet.json SF44; mapping is explicit in src/render/fleet-glb.ts. Procedural rig remains the fallback for offline/missing/corrupt GLB cases.

#### `reward.badge.placeholder` — Reward badge — labelled placeholder

- **Today:** placeholder shipped — replace with final art (`public/assets/rewards/badge-placeholder.svg`) · **Version:** 1.0.0 · **Screens:** `results`, `achievements`, `crew-locker`, `forklift-results`
- **Supply:** 512 × 512 px · SVG recommended (PNG, WebP or SVG accepted) · transparency: required · max 256.0 KB
- **Goes to:** replace `public/assets/rewards/badge-placeholder.svg` or add the new file at the path in the register
- **Why:** Clearly labelled sunburst medal stand-in used as the fallback for badge and reward slots until official badge art is supplied.
- **Art brief:** This is a deliberate labelled placeholder, not final art. If the fallback itself is redesigned, keep the word PLACEHOLDER visible and stay in the gold/navy/orange house palette.
- **Notes:** Used as the manifest fallback for reward.badge.achievements and reward.badge.rank-set. Keep the PLACEHOLDER label until real art replaces those slots.

#### `particle.dust-atlas` — Tyre dust / smoke sprite atlas (4×4)

- **Today:** planned — no file yet · **Version:** 0.0.0 · **Screens:** `forklift-gameplay`
- **Supply:** 512 × 512 px · WEBP recommended (PNG, WebP or SVG accepted) · transparency: required · max 120.0 KB
- **Goes to:** `public/assets/particles/dust-atlas.webp` (then set `path` to `assets/particles/dust-atlas.webp`)
- **Why:** Soft dust puffs for forklift drifting, braking and loading-yard atmosphere.
- **Art brief:** 4×4 grid of soft white/cream dust puffs at varying sizes and densities, 128×128 cells with transparent background and feathered edges. Neutral grey-white so it can be tinted warm in-engine; no hard edges, no text.

## Not worth replacing (keep as-is)

- **Procedural 3D gameplay props** (cargo models in `src/render/equipment-models.ts`, yard sets in `src/render/environment-models.ts`, forklift rigs as fallback) have no replacement slot: they are generated in code and already match the equipment thumbnails. The only 3D replacement slots are the models listed above.
- **Voice clips and music** under `public/audio/` are audio assets owned by the audio pipeline, not artwork. They are not covered by this register.
- **Runtime-generated placeholder data URIs** (`src/assets/placeholder.ts`) are deliberately generated in code and never need an art file.

## Delivery summary

| Format | Use for | Rule |
|---|---|---|
| SVG | logos, icon sets, 9-slice UI strips | Vector, transparent, no embedded rasters, no external fonts |
| PNG | raster UI with alpha, 9-slice skins, favicons | Lossless, alpha only where the brief asks |
| WebP | backgrounds, hero art, sprite sheets, 3D textures | Lossy quality 82–90 or lossless for sprites; alpha when required |
| GLB | Gaffer, trucks, forklifts, flatbeds | glTF 2.0 binary, +Y up, +Z forward, 1 unit = 1 game unit, node contract respected |

Hard limits and exact numbers for every asset are in [ASSET-REGISTER.md](./ASSET-REGISTER.md). The manifest (`public/assets/asset-manifest.json`) is the single source of truth; `tests/assets.test.ts` fails if a shipped file is missing, oversized or mismatched with its declared dimensions.


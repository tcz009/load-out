# LOAD OUT v2.0 — Artwork Replacement Guide

*How to supply, swap, validate, cache-bust and roll back artwork without touching gameplay code or breaking saves.*

**Read this with:** [ASSET-REGISTER.md](./ASSET-REGISTER.md) (every ID, spec and target path) · [ARTWORK-REQUIREMENTS.md](./ARTWORK-REQUIREMENTS.md) (what to make first) · [ART-STYLE-GUIDE.md](./ART-STYLE-GUIDE.md) (how it should look).

**The short version:** pick an ID → save the file at its target path → update that entry in `public/assets/asset-manifest.json` → bump the top-level `manifestVersion` → run `npx tsx scripts/generate-asset-register.ts` → run the tests → if anything is wrong, `git restore` the files. Never rename an ID. Never edit the generated files by hand. Never add packages.

---

## 1. Before you start

You need:

- The repo at `load-out/` (Node 20+, the existing `node_modules`; do **not** run `npm install` for an artwork swap — the pipeline adds no dependencies).
- A copy of the brief: the asset's entry in `ASSET-REGISTER.md` / `ARTWORK-REQUIREMENTS.md`, plus the style guide.
- A way to view PNG/WebP/SVG (Preview, any editor) and, for 3D, Blender or another glTF 2.0 exporter.
- For ChatGPT artwork: an OpenAI account with image generation. Nothing is uploaded by the game; the game makes no external requests at runtime.

Boundaries:

- **Editable artwork inputs:** `public/assets/**` (new/replacement files), `src/render/equipment-thumbs/*.png` and `src/render/gaffer-rig.glb` only if you deliberately overwrite a bundled original, and the manifest/docs generated from it.
- **Do not commit** generated `.qa/` screenshots, test artifacts or personal downloads.
- **Do not rename asset IDs** — saves, tests and UI resolve by ID. `brand.logo.wordmark` stays `brand.logo.wordmark` forever; only its `path`, `format`, bytes and `version` change.
- **Do not edit** `docs/ASSET-REGISTER.md`, `docs/ARTWORK-REQUIREMENTS.md` or `src/assets/asset-manifest.generated.ts` by hand. They are generated from the manifest.
- **Do not touch** `src/game/levels/career.ts`, `nightmare.ts`, save keys or gameplay data for an art swap. Artwork must never change save shape.

---

## 2. File naming and storage rules

| Rule | Detail |
|---|---|
| **Manifest is the index** | An asset only exists to the game once its entry points at a file that exists. Filenames are free-form within the pattern; the **ID** is the contract. |
| **Public replacements** | Go under `public/assets/<family>/` and appear in the manifest as `"path": "assets/<family>/<file>"` (no `public/` prefix, no leading slash). E.g. `public/assets/backgrounds/home-hero.webp` → `"path": "assets/backgrounds/home-hero.webp"`. |
| **Planned targets** | Each planned entry has a fixed `targetPath`. Save the file at `public/<targetPath>` so the manifest edit is one line. |
| **Bundled originals** | `equipment.thumb.*` currently point at `src/render/equipment-thumbs/<id>.png` with `"bundled": true`; `model.gaffer` points at `src/render/gaffer-rig.glb` with `"bundled": true`. Vite hashes these at build time. A replacement can either overwrite the source file in place (bump version + `manifestVersion`) or move to `public/assets/...` (remove `bundled`). |
| **Naming style** | lowercase, kebab-case for new files (`home-hero.webp`, `mode-career.webp`, `gaffer-expressions.webp`); keep existing filenames when overwriting an original (`icon-512.png`, `steeldeck_4x2.png`). |
| **No query/hash in `path`** | Never put `?v=…` or `#…` in `path`/`targetPath`. The registry adds the cache token. |
| **No traversal or absolute paths** | Paths are local, relative, no `..`, no `http(s)://` (use `overrideAsset()` for a CDN preview, not the manifest). |
| **One file per entry** | Two manifest entries must not share a `path`; a `targetPath` must not collide with a shipped path. `tests/assets.test.ts` enforces this. |
| **No spaces** | Use ASCII letters, digits, `-` and `_` in filenames. |
| **What actually ships** | `public/**` is copied to `dist/**` as-is; `bundled: true` source files are hashed into `dist/assets/`. Leave no stray drafts in `public/assets/`. |

Existing families: `assets/brand/`, `assets/characters/`, `assets/rewards/`, and (targets) `assets/menu/`, `assets/backgrounds/`, `assets/ui/`, `assets/loading/`, `assets/environment/`, `assets/promo/`, `assets/particles/`, `assets/vehicles/`, `assets/models/vehicles/`, `assets/models/forklifts/`, `assets/models/flatbeds/`, `assets/equipment/thumbs/`.

---

## 3. Formats, sizes, transparency and limits

The register carries the exact numbers per asset. The house defaults:

| Family | Master / supply size | Preferred format | Transparency | Typical budget |
|---|---|---|---|---|
| Wordmark / mark | 1920×600 / 1024×1024 (SVG viewBox 960×300 / 512×512) | SVG; PNG/WebP accepted | required | 120–150 KB |
| App icons | 1024×1024 master; exports 192, 180, 32 | PNG (+ existing SVG) | optional; **opaque** for maskable | 12–320 KB |
| Mode icons | 512×512 | WebP (or PNG/SVG) | required | 150 KB |
| Mode / navigation / action icon strips | 512×512 / 1024×256 / 1280×256 | SVG or WebP | required | 60–150 KB |
| Backgrounds, env, loading | 1920×1080 (16:9, 9:16-safe) | WebP (quality 82–90) | opaque | 450–512 KB |
| Promo key art | 2560×1440 | WebP | opaque | 1.5 MB |
| OG card / story card | 1200×630 / 1080×1920 | PNG / WebP | opaque | 800–900 KB |
| Gaffer portrait / expressions / fullbody | 1024² / 1536×1024 / 1200×1800 | WebP or PNG | optional (portrait) / required | 512–614 KB |
| Equipment thumbnails | 512×512 | PNG or WebP | required | 200 KB |
| Badges / stars / ranks | 256 px cells in a strip (see register) | WebP | required | 400–900 KB |
| Sprites (confetti, dust) | 512×512 = 4×4 × 128 | WebP | required | 120–185 KB |
| 3D models | GLB, as specified in the 3D contract | `.glb` (glTF 2.0 binary) | n/a | 4–6 MB per model |

Global file rules: **sRGB**, 8-bit per channel, no embedded colour profile or EXIF/location metadata, no watermark/signature, no visible compression blocking. Export at 1× the listed dimensions (the game renders 2×–3× DPR from those masters). If you deliver at a different size than the planned canvas, the manifest `dimensions`, `aspect` and (optionally) `recommendedResolution` must be updated to match the actual pixels — the tests check them.

Use SVG for vector brand/icons/9-slice strips (no embedded rasters, no external fonts). Use WebP for painted art and photos-like renders; PNG for lossless alpha-sensitive UI or small icons. **WebP needs a one-time PWA config edit to work offline** — see §9.3.

---

### Small copies (automatic, and checked)

Players never download the PNG originals. After adding or redrawing any PNG or GLB, run:

```bash
npm run pictures:shrink   # needs Google Chrome; downloads nothing, uploads nothing
```

- Each PNG under `public/assets/` and `src/render/equipment-thumbs/` keeps its name and gets a small WebP beside it. The game asks for that one through `smallPicture()` in `src/assets/small-picture.ts`. Keep naming the **PNG** in the manifest and in code, and wrap any new hand-written address in `smallPicture()`.
- PNG textures inside a GLB become lossless WebP, only where every pixel comes back the same.
- Never touched: app icons and share pictures in `public/icons/`, Jim, the approved crew, and the kit the riverside job shows.
- `npm run pictures:check` is part of `check:fast` and `check`. It fails if a small copy is missing or old, if a picture is over 1280 px or 200 KB, or if a model holds an unpacked PNG or a texture over 1024 px.

---

## 4. Supplying artwork with external ChatGPT

This is the workflow for art that is generated outside the repo (ChatGPT image generation, or another agreed tool) and then supplied as a file. You do not need ChatGPT for a hand-drawn, Blender or licensed-art delivery — skip to §5–§8.

### 4.1 Pick the brief

1. Open [ARTWORK-REQUIREMENTS.md](./ARTWORK-REQUIREMENTS.md) and choose the next item in **P0 → P1 → P2 → P3**.
2. Copy its **Art brief**, size, transparency, and target path. Note the asset ID and any `fallback`.
3. Open the style guide sections that apply (palette §3, 2D style §6, mobile safe areas §8, do/don't §9).

### 4.2 Prompt template (copy, fill the brackets)

```
You are creating one production artwork asset for LOAD OUT, a bright premium
3D truck-loading puzzle game by Cockney Entertainment. Style: chunky, rounded,
glossy 3D toy-render finish; thick navy (#15204a) keylines; electric blue
(#0b63f6), sunshine yellow (#ffd43b), orange (#ff8a22), lime (#c8ee3b) and
purple (#7648ff) accents; cream (#fff8e7) highlights; warm sunny lighting with
a cool blue fill and a thin warm rim light. No text, no logos, no watermark,
no real-world brands or celebrity likenesses. Cheerful, clever, a little cheeky
— never crude or scary.

ASSET: [display name + asset ID from the register]
USE: [one sentence from the brief's "Why"]
BRIEF: [paste the full "Art brief" / creative direction]
COMPOSITION: [square 1:1 / 16:9 landscape / 9:16 portrait], single centred
subject, readable at [48 px / 56 px / full screen], clear space where the UI
covers the edges ([home sheet lower 45% / HUD top 72 px / etc.]).
BACKGROUND: [transparent PNG / painted sky-and-venue backdrop].
OUTPUT: [exact pixel size from the register], [transparent PNG or solid
chroma-key background — pick one], no lettering, no frame, no mock-up.
```

Then ask for **one deliverable per chat** and iterate with short notes:

- “Same character exactly, but make the eyes friendlier and keep the hard hat’s CE roundel.”
- “Keep the composition; reduce detail in the lower third so text stays readable.”
- “Remove all text and the white border; output at 1920×1080.”

For a **sheet/atlas** (expressions, stars, badges, confetti), specify the grid explicitly (“3 columns × 2 rows, 512×512 cells, exact order left-to-right then top-to-bottom, no gutters, no labels”) and check cell alignment after export.

For **3D**: ChatGPT cannot hand you a production GLB. Use it to plan the model, write the Blender/material brief and generate reference turnarounds (front/side/3-4) against the 3D contract in the register; model and export in Blender (or agreed DCC tool) per §8.

### 4.3 Review the output before it ever reaches `public/`

- [ ] One clear subject; correct silhouette at 48–64 px.
- [ ] Palette matches the register colours and the style-guide tokens; navy keyline, no pure black.
- [ ] **No invented text/logos** (image models love adding gibberish lettering — reject it or crop it out).
- [ ] No extra fingers, duplicate limbs, melted props, wrong cab style, closed cargo bay, missing CE roundel.
- [ ] Background is either genuinely transparent or a deliberate painted sky — not a baked checkerboard, white box or fake floor.
- [ ] Composition respects the safe zones in §8 of the style guide.
- [ ] No real brands, celebrities, flags, politics, crude humour or scary imagery.
- [ ] At the exact pixels in the register. Check with `sips -g pixelWidth -g pixelHeight file.png` (macOS) or your editor.

### 4.4 Export and finish

1. Export PNG (for alpha-critical UI/icons) or WebP (quality 82–90 for painted art; lossless for sprites/text textures). ChatGPT may hand back a solid-background image: remove the background with your normal editor (Photopea, Affinity, GIMP, macOS Preview “Remove Background”/Instant Alpha, or a background-removal tool) and save with a true alpha channel.
2. Resize to the register's pixels (do not upscale a 1024 image to 2560; regenerate at the right aspect instead). For app icons, export every declared size from the same master.
3. Trim stray transparent margins but keep the intended padding; do not crop into the subject.
4. Optimise: SVG via an SVGO-style optimiser (no embedded rasters/fonts); PNG via `pngquant`/Squoosh if needed; WebP at quality 82–90. Keep under the entry's `maxBytes`.
5. Strip metadata if your tool added any (Squoosh / ImageOptim / `exiftool -all=`).
6. **Record provenance** in the manifest entry when you ship it: update `license` to name the supplier/tool and the usage rights, and `source` to say what produced the file (e.g. “ChatGPT image generation + manual alpha cleanup, Dec 2026; delivered by <name>”). The current `license`/`source` text for shipped originals/fallbacks describes project-owned art — do not leave that if it is no longer true.
7. Check the current terms of the tool you used (e.g. OpenAI's terms for ChatGPT output); the project needs permission to ship, modify and market LOAD OUT with the result. If in doubt, escalate to the owner before committing.

> **Honesty rule:** AI-assisted or externally generated art is welcome, but never label it “hand-drawn” or claim a licence you do not have. Keep the `source` field factual.

---

## 5. Replace a 2D image slot (planned → shipped)

Use this for any image entry with `"status": "planned"` (most P0/P1/P2 art): mode icons, backgrounds, env plates, promo, badges, character art, UI skins, particles.

**Example: `bg.menu.home`** — target `assets/backgrounds/home-hero.webp`.

1. **Save the finished file** at `public/assets/backgrounds/home-hero.webp`. (If you deliver PNG instead, name it `home-hero.png` and use that path throughout.)
2. **Update its manifest entry** in `public/assets/asset-manifest.json`. Before:

   ```json
   "id": "bg.menu.home",
   "format": "webp",
   "status": "planned",
   "targetPath": "assets/backgrounds/home-hero.webp",
   "dimensions": { "width": 1920, "height": 1080 },
   "aspect": "16:9",
   "version": "0.0.0",
   "license": "To be recorded on delivery: supplier, tool and licence. …",
   "source": "Planned v2.0 slot — not supplied yet.",
   ```

   After (replace `targetPath` with `path`; do **not** keep both):

   ```json
   "id": "bg.menu.home",
   "format": "webp",
   "status": "production",
   "path": "assets/backgrounds/home-hero.webp",
   "dimensions": { "width": 1920, "height": 1080 },
   "aspect": "16:9",
   "version": "1.0.0",
   "license": "Delivered for LOAD OUT v2.0 by <artist/tool>; Cockney Entertainment may ship, modify and market it.",
   "source": "Replacement hero backdrop delivered <date> (prompt/tool recorded here).",
   ```

   Rules:
   - Remove `targetPath`; add `path`. A shipped entry with `targetPath` (or a planned entry with `path`) fails validation.
   - `version`: `0.0.0` → `1.0.0` for the first delivery; bump for later edits (`1.0.1`, `1.1.0`).
   - `dimensions` must be the **actual** pixel size; `aspect` must reduce to the same ratio (`1920×1080` → `16:9`). If you delivered PNG, set `"format": "png"` and the path's extension accordingly.
   - Keep `fallback` if the entry has one (`character.gaffer.expressions`, `reward.badge.*`); otherwise leave it out.
   - Update `notes`/`source` to remove “planned” wording. Keep `priority`, `screens`, `maxBytes`, `recommendedResolution`, `transparency` as specified unless the delivered file genuinely differs (then update them and explain in `notes`).
3. **Bump the top-level `manifestVersion`**: `"manifestVersion": "2.0.0"` → `"2.0.1"` (any semver greater; never reuse a token for different bytes). See §9.
4. **Regenerate** the typed manifest and docs:

   ```bash
   npx tsx scripts/generate-asset-register.ts
   ```

5. **Run the tests** (§10): `npx tsx scripts/generate-asset-register.ts --check`, `npx vitest run tests/assets.test.ts`, then `npm run check`.
6. **Look at it**: `npm run dev` → the screen named in `screens`; confirm it loaded (no 404 in DevTools), is sharp, and respects safe areas. If the app does not yet call `assetUrl('bg.menu.home')` on that screen, wire it (see §5.1) or hand the ID to the lead.
7. **Ship** via the normal release process (not `git commit` from an artwork-supply session unless you own that step).

> If the asset is WebP (as above), confirm `webp` is in `workbox.globPatterns` in `vite.config.ts` before calling offline done (§9.3). PNG/SVG/GLB are already covered.

### 5.1 Using a shipped asset in app code (lead/integrator)

`src/ui/app.ts` owns all screens; the asset pipeline does not edit it. To show a replacement:

```ts
import { assetUrl, reportAssetFailure } from './assets';

// Home hero / boot: real <img> with the stable ID
`<img class="hero-logo-art" src="${assetUrl('brand.logo.wordmark')}" alt="LOAD OUT – Event Crew Simulator">`

// Any card background:
`<img src="${assetUrl('bg.menu.home')}" alt="" aria-hidden="true" decoding="async">`
```

For images that can fail in the field, attach one error handler (delegated or per-image) that asks the registry for the next source:

```ts
img.addEventListener('error', () => {
  const next = reportAssetFailure(assetId, img.currentSrc || img.src);
  if (next.url && next.url !== img.src) img.src = next.url; // fallback or labelled placeholder
}, { once: true });
```

`assetUrl()` for image entries never returns an empty string: a planned or broken slot yields a labelled data-URI placeholder, so an `<img>` is simply replaced visually and never shows a broken icon. For 3D, use `resolveAsset(id).available` first; `assetUrl()` throws `AssetUnavailableError` when a planned model has no fallback (keep the procedural rig in that case).

Helpful helpers: `getAsset(id)` (metadata), `resolveAsset(id)` (URL + source/fallback/placeholder flags), `overrideAsset(id, url)` (session preview), `reportAssetFailure(id, failedUrl)` (mark missing, get next), `listAssets({ status: 'production' })`.

---

## 6. Upgrade an existing shipped image

This covers `production`, `fallback` and `placeholder` image entries: the existing app icons, the two brand fallbacks, the labelled Gaffer portrait/badge placeholders, and the 45 equipment thumbnails (those have their own section, §7).

### 6.1 Pick the safe pattern

| Situation | Pattern |
|---|---|
| Art is consumed via `assetUrl()` / the registry (brand fallbacks, placeholder portrait/badge, any new slot) | **Preferred:** save the new art under a **new filename**, keep the old file, add a `*.legacy` fallback entry, point the main entry at the new file with `"fallback": "<legacy id>"`. Rollback is a manifest revert. |
| Same filename and format (e.g. overwrite the SVG wordmark in place, re-export the app icon) | **Simple:** overwrite the file, bump the entry `version` and `manifestVersion`. Git history is the rollback. |
| App icons (`icon.app.*`) | **Must keep the filenames** referenced by `index.html` and the PWA manifest in `vite.config.ts` (`icons/icon-512.png`, `icon-192.png`, `icon-180.png`, `icon-maskable-512.png`, `favicon-32.png`, `icon.svg`). Overwrite in place at the same pixel dimensions; do not rename. |

### 6.2 Worked example — upgrading the wordmark with a fallback

1. Save the new art at `public/assets/brand/load-out-wordmark-final.webp` (or `.png`/`.svg`) and, if useful, keep it inside the byte budget (`maxBytes` 150 KB for `brand.logo.wordmark`; update the budget only if the lead agrees).
2. Add a new entry for the current vector fallback, copied from the existing one, so the old file stays reachable:

   ```json
   {
     "id": "brand.logo.wordmark.legacy",
     "displayName": "LOAD OUT wordmark lockup (v2.0 vector fallback)",
     "category": "brand", "kind": "image", "format": "svg", "status": "fallback", "priority": "P3",
     "path": "assets/brand/load-out-wordmark.svg",
     "dimensions": { "width": 960, "height": 300 }, "aspect": "16:5",
     "recommendedResolution": { "width": 1920, "height": 600 },
     "transparency": "required", "maxBytes": 153600,
     "screens": ["legacy-fallback"],
     "purpose": "Vector fallback kept for rollback of brand.logo.wordmark.",
     "replacement": "Keep as the rollback asset for brand.logo.wordmark; no action needed.",
     "version": "1.0.0", "license": "Original LOAD OUT v2.0 fallback artwork © Cockney Entertainment — project-owned."
   }
   ```
3. Edit `brand.logo.wordmark`: `"path": "assets/brand/load-out-wordmark-final.webp"`, `"format": "webp"`, `"status": "production"`, `"dimensions"` to actual pixels (e.g. `1920×600`, aspect `16:5`), `"version": "2.0.0"`, `"fallback": "brand.logo.wordmark.legacy"`, update `license`/`source`/`notes`.
4. Bump `manifestVersion` (`2.0.1`), regenerate, test. If the new file is missing or fails to load, every consumer automatically gets the legacy SVG (via the registry fallback chain), not a broken image.
5. Rollback: point `brand.logo.wordmark` back to the old file (or delete the new entry fields), bump `manifestVersion` again, regenerate, test.

### 6.3 Placeholders → final art

- **Gaffer portrait** (`character.gaffer.portrait`, P0): save final art at `public/assets/characters/gaffer-portrait.webp` (new name), update the entry `path` → `assets/characters/gaffer-portrait.webp`, `format` → `webp`, `status` → `production`, `version` → `1.0.0`, `dimensions` to actual, `transparency` as delivered; update `license`/`source`/`notes` (remove “placeholder” wording and the “current file is a placeholder” sentence from `purpose`/`direction` if you like). The `character.gaffer.expressions` fallback already points at this ID and will pick up the final portrait automatically. Delete or keep the old `gaffer-portrait-placeholder.svg` — once unreferenced it is dead weight; the generated data-URI placeholder still covers a failed load.
- **Badge placeholder** (`reward.badge.placeholder`): keep it as the labelled fallback; do not overwrite it with final art — deliver the specific badge sheets instead (`reward.badge.achievements`, `reward.badge.rank-set`, `reward.badge.star-set`).
- **App icons**: overwrite the same filenames at the same pixel sizes from the new 1024×1024 master. Re-check the maskable icon's content is inside the **80% safe circle**; keep it fully opaque. Bump `version` + `manifestVersion`, regenerate, run `npm run build`. `index.html` and `vite.config.ts` need no edits as long as filenames/sizes stay the same. Update the manifest's `dimensions` only if you actually change the file's pixel size (the tests compare actual pixels for PNG/SVG).
- **Brand fallbacks** (`brand.logo.wordmark`, `brand.logo.mark`): follow §6.2; status `fallback` → `production` when signed off.

---

## 7. Replace an equipment thumbnail

The 45 `equipment.thumb.<equipmentId>` entries currently point at bundled 160×160 PNGs in `src/render/equipment-thumbs/`. `src/render/thumbnails.ts` already resolves them through the registry (`assetUrl`), so a replacement requires **no code change** — only the file + manifest.

1. Produce a **512×512 transparent PNG or WebP** of the exact in-game cargo model (same silhouette, proportions, colour blocking; isometric 3/4; bright studio lighting; no floor shadow). The 45 IDs are the equipment IDs from `src/game/equipment.ts` (`steeldeck_4x2`, `flight_small`, `ladder_step`, …).
2. Save it at `public/assets/equipment/thumbs/<equipmentId>.png` (or `.webp`).
3. Edit the manifest entry, e.g. `equipment.thumb.steeldeck_4x2`:

   Before:

   ```json
   "format": "png", "status": "production", "priority": "P2",
   "path": "src/render/equipment-thumbs/steeldeck_4x2.png", "bundled": true,
   "dimensions": { "width": 160, "height": 160 }, "aspect": "1:1",
   "recommendedResolution": { "width": 512, "height": 512 },
   "version": "1.0.0"
   ```

   After:

   ```json
   "format": "png", "status": "production", "priority": "P2",
   "path": "assets/equipment/thumbs/steeldeck_4x2.png",
   "dimensions": { "width": 512, "height": 512 }, "aspect": "1:1",
   "recommendedResolution": { "width": 512, "height": 512 },
   "version": "1.1.0"
   ```

   - Remove `"bundled": true` and remove/replace the old bundled `path` with the public path.
   - If delivering WebP: change `"format": "webp"` and the filename to `.webp` (and add `webp` to `workbox.globPatterns`, §9.3).
   - Update `dimensions` to actual pixels (512×512); `aspect` stays `1:1`.
   - Update `license`/`source` to record the new supplier; update `notes` (it currently says the file is a bundled 160 px PNG).
4. Bump `version` and top-level `manifestVersion`; `npx tsx scripts/generate-asset-register.ts`; run tests (§10).
5. Check the manifest chip / dock / forklift HUD / cargo picker (and showroom if it lists thumbs) in `npm run dev`. The old bundled PNG stays in `src/render/equipment-thumbs/` as history until you are sure; note that Vite will still bundle it until removed in a cleanup pass (it is no longer referenced by the registry for that ID once `bundled` is removed, but `src/assets/bundled.ts` still globs the folder, so it remains in the precache).
6. Rollback: set `path` back to `src/render/equipment-thumbs/<id>.png`, add `"bundled": true` back, restore `dimensions` 160×160 and the old `version`, bump `manifestVersion`, regenerate, test.

**Batching tip:** do one thumbnail first end-to-end (file, manifest, regenerate, tests, visual check) before repeating for the other 44. Keep IDs exactly equal to equipment IDs; a typo produces an extra unused asset and leaves the old thumbnail in place.

---

## 8. Replace or add a 3D model

All 3D contracts (dimensions, coordinate system, scale, pivot/origin, animations, bones/nodes, materials, collision, attachments, loading/connection points, budget, runtime) are in the register: `model.gaffer` and the `model.vehicle.*`, `model.forklift.*`, `model.flatbed.*` entries.

### 8.1 Gaffer (`model.gaffer`, production, bundled)

1. Author/export a GLB 2.0 that keeps the **required node names**: `gaffer` (root), `gaffer_body`, `gaffer_head`, `gaffer_arm_left`, `gaffer_arm_right`, `gaffer_eye_left`, `gaffer_eye_right`, `brow_left`, `brow_right`, `mouth`, `teeth`; keep supporting nodes (`gaffer_clipboard_node`, `gaffer_badge_name`, `gaffer_badge_ce`, iris/pupil/glint/white) and the material/vertex-colour conventions (see `model.gaffer` contract).
2. Export with **+Y up, +Z forward**, origin at the feet, root scale 1.0, no baked clips, textures **embedded** in the GLB, plain glTF 2.0 (no Draco/meshopt/KTX2 unless the loader is updated in the same change), ≤ 4 MB / ≤ 80k triangles. Verify the required nodes exist in the exported file (Blender outliner or a glTF inspector). `gltf-transform inspect` / `validate` are useful external checks if available; do not add them to the project dependencies for an asset swap.
3. Replace `src/render/gaffer-rig.glb` (same filename; `bundled.ts` picks it up via `new URL`). `src/render/gaffer-model.ts` resolves it through `assetUrl('model.gaffer')` and falls back to the procedural rig if the file fails to load or a required node is missing.
4. In the manifest entry: bump `version` (e.g. `1.1.0`), update `model.budget`/`model` numbers only if they changed materially (triangle count, size) and note it; keep `recommendedResolution`-free model fields valid. Bump `manifestVersion`; regenerate; run tests (the GLB test checks the node contract and that everything is embedded); `npm run build`; visual check in the dock and results.
5. Rollback: `git restore src/render/gaffer-rig.glb public/assets/asset-manifest.json src/assets/asset-manifest.generated.ts docs/ASSET-REGISTER.md docs/ARTWORK-REQUIREMENTS.md`, then regenerate + bump `manifestVersion` on redeploy.

### 8.2 Planned vehicles, forklifts and flatbeds (`model.vehicle.*`, `model.forklift.*`, `model.flatbed.*`)

These are **planned slots**: no GLB ships yet; gameplay uses the procedural rigs, and `resolveAsset(id)` reports `available: false` / `assetUrl(id)` throws `AssetUnavailableError`. The procedural rigs remain the fallback after delivery, so a supplied GLB is opt-in for the showroom/gameplay code.

1. Model to the entry's **3D contract** exactly: cargo bay `W × H × D` (trucks: 4×4×5, 4×4×7, 4×5×9, 5×5×11, 5×6×15; flatbeds use `grid × 0.5` units with `BED_TOP = 1.07`), origin/pivot as specified, +Y up, rear at +Z, required node names, separate wheels/doors/tail lift/mast/carriage/forks, embedded textures, no baked ground, no collision proxies. Respect the triangle and byte budgets.
2. Save the GLB at the entry's `targetPath` under `public/` — e.g. `public/assets/models/vehicles/transit.glb`, `public/assets/models/forklifts/telehandler.glb`, `public/assets/models/flatbeds/stepframe.glb`.
3. Edit the manifest entry: remove `targetPath`, add `"path": "<targetPath>"`; `"status": "planned"` → `"production"`; `"version": "0.0.0"` → `"1.0.0"`; update `license`/`source`/`notes`; update `model.budget` with real measured counts if you want them recorded. Bump `manifestVersion`; regenerate; test.
4. Confirm `assetUrl('model.vehicle.transit')` now returns the public URL (with `?v=`), and `resolveAsset(id).available` is `true`. Consumers load it with:

   ```ts
   import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
   import { loadAsset, resolveAsset } from './assets';

   if (resolveAsset('model.vehicle.transit').available) {
     const { value } = await loadAsset<ArrayBuffer>('model.vehicle.transit');
     const gltf = await new GLTFLoader().parseAsync(value!, '');
     // …use gltf.scene, with the procedural VehicleRig kept as fallback on error.
   }
   ```
   The registry's default model loader fetches and returns an `ArrayBuffer`; node names for wheels/doors/tail lift are in the contract. Keep the procedural fallback wired: if the GLB fails to parse or is unavailable, use `VehicleRig` / `buildForklift()` / `buildFlatbed()` unchanged.
5. Rollback: restore the manifest entry to planned (put `targetPath` back, remove `path`, status `planned`, version `0.0.0`, re-add the planned note), delete/ignore the GLB, bump `manifestVersion`, regenerate, test. No gameplay code needs reverting if it already checks `resolveAsset(id).available`.

### 8.3 Adding a brand-new asset ID

1. Copy the nearest entry in the manifest, change `id` to a new stable lowercase dot ID (e.g. `ui.banner.event-night`), and fill every required field (see `validateAssetEntry` / the register's field list).
2. Choose `category`, `kind` (`image` or `model`), `format`, `status` (start `planned` with `targetPath` if the file does not exist yet, or `production` with `path` once it does), `priority`, `screens`, `purpose`, `direction`, `replacement`, `version` (`0.0.0` while planned, `1.0.0` once shipped), `license`.
3. Save the file, bump `manifestVersion`, regenerate (`npx tsx scripts/generate-asset-register.ts`), run tests. Add a test only if the new ID has special contract rules.
4. Wire it in app code with `assetUrl(id)` / `loadAsset(id)`.

---

## 9. Cache busting and version bumps

### 9.1 The two version fields

| Field | Where | Meaning | When to change |
|---|---|---|---|
| `manifestVersion` | top-level of `public/assets/asset-manifest.json` | Cache token appended to **every** asset URL by default (`?v=2.0.0`). Also the invalidation point for the service worker/HTTP cache. | **Every time any shipped file's bytes or path change** — new art, re-export, rollback, path move, new ID. Any semver bump works (`2.0.0` → `2.0.1`). Never reuse a token for different bytes. |
| `version` | per asset entry | Revision of that entry's content. Informational for docs and useful for per-asset tokens; shown in the register. | Bump when that asset's bytes change (`1.0.0` → `1.0.1` / `1.1.0`). Planned entries stay `0.0.0` until delivered. |

`assetUrl(id)` appends `?<cacheBustParam>=<cacheToken>` where the token is `manifestVersion` unless overridden: `assetUrl(id, { cacheToken: 'build-204' })`, `registry.setCacheToken('build-204')` (e.g. a CI stamp), or a per-entry `version` token. `data:` and `blob:` URLs are never rewritten. An override's optional `version` sets its token (`overrideAsset(id, { url, version: '9.9.9' })`).

### 9.2 Why both bumps matter here

- `nginx.conf` serves `location /assets/` with `expires 1y` and `try_files $uri =404`. Same URL + changed bytes = returning players keep the old image for up to a year. The `?v=` query is a new cache key, so **bumping `manifestVersion` is what makes the new bytes arrive**.
- The service worker (Workbox, generated by `vite-plugin-pwa`) precaches the built files and matches requests to the precache. `vite.config.ts` sets `ignoreURLParametersMatching: [/.*/]`, so a request for `assets/brand/load-out-wordmark.svg?v=2.0.1` still matches the precached `assets/brand/load-out-wordmark.svg`. **Keep that setting**; if it is ever removed, `?v=` requests miss the offline cache and fall back to the network (broken offline art).
- The manifest JSON is **not fetched at runtime**: it is compiled into the JS bundle via `src/assets/asset-manifest.generated.ts`. The PWA update you ship embeds the new token, so old clients get the new URLs after the service worker updates. `public/assets/asset-manifest.json` is the authoring source and stays served for inspectors/tools.
- Hashed filenames (what Vite does for bundled assets) are still the strongest cache key; if a family is ever moved wholesale to a bundler-hashed pipeline, keep the same ID API. For now, fixed public paths + `?v=<manifestVersion>` is the convention.

### 9.3 Offline checklist (one-time, lead-owned config)

- [ ] `vite.config.ts` → `VitePWA.workbox.ignoreURLParametersMatching: [/.*/]` is present (it is today). Do not remove it while `assetUrl()` appends `?v=`.
- [ ] `vite.config.ts` → `VitePWA.workbox.globPatterns` includes every shipped artwork extension. Today: `**/*.{js,css,html,svg,png,ico,webmanifest,m4a,mp3,ogg,wav,glb}`. **When the first `.webp` artwork ships, add `webp`** (`…,glb,webp}`) or it will be online-only. Add `json` only if anything starts fetching a JSON asset at runtime (the manifest itself does not).
- [ ] `maximumFileSizeToCacheInBytes` (6 MB today) is above the largest shipped GLB (Gaffer 3.2 MB; vehicle budgets ≤ 6 MB — a 6 MB vehicle GLB plus anything else must stay under this or the config must be raised).
- [ ] After the first WebP/GLB delivery: `npm run build`, load the preview online once, go offline (DevTools → Network → Offline or airplane mode), hard-reload, and confirm the new art still appears. Repeat with a cache-cleared reload.
- [ ] Do not precache drafts or unused files under `public/assets/`; `globPatterns` sweeps the whole `dist`, so stray files bloat the install.

### 9.4 Runtime previews vs. releases

- **Preview/override (no manifest edit, no deploy):** `overrideAsset('bg.menu.home', 'https://cdn.example/home.webp')` in the console/host code; `clearAssetOverride(id)` or `assetRegistry.resetRuntime()` to undo. Overrides are session-only and never touch saves or the manifest.
- **Release:** always the manifest + `manifestVersion` path. If you need a single-asset bust without a global bump, pass `{ cacheToken: getAsset(id).version }` at the call site (not the default) — but you must then bump that entry's `version` on every byte change and remember that most calls use the default token.

---

## 10. Validate and run tests

Run from the repo root (`load-out/`):

| Command | What it proves |
|---|---|
| `npx tsx scripts/generate-asset-register.ts --check` | Generated TS + both generated docs match the manifest and the manifest passes schema validation. |
| `npx vitest run tests/assets.test.ts` | **37 tests**: manifest uniqueness/required fields, files exist and fit `maxBytes`, actual PNG/SVG dimensions and aspect match the manifest, GLB node contract, fallback references/cycles, override/registration/reset, placeholder generation, cache-busting/version query, `loadAsset` fallback chain and failure bookkeeping. |
| `npx tsc --noEmit` / `npm run typecheck` | Types across `src/`, `tests/`, `scripts/` (including the generated manifest). |
| `npm run check` | `version:check` + typecheck + the full Vitest suite + 100-level replay validation. Run before handing back. |
| `npm run build` | Production build: Vite copies `public/assets/**`, hashes bundled assets, builds Workbox precache. Check the build log for warnings. |
| `npm run dev` → open the screen | Manual visual check: art actually appears, is sharp, sits in its safe area, and no 404s in DevTools. |
| `npm run preview` after `npm run build` | Production-path check (relative `base: './'`, service worker). Online once, then offline reload (§9.3). |

Expected state at the time of writing: 10 test files / 117 tests pass, of which `tests/assets.test.ts` is 37. If `npm run typecheck` reports errors in files outside the asset scope (e.g. another specialist's in-progress module), tell the lead — do not edit their files to make your swap green, and do not merge red.

What the asset tests will catch immediately:

- Manifest JSON and generated TS/docs out of sync (you edited by hand or forgot to regenerate).
- Missing file at `path`, an oversized file, a planned entry whose target already exists or has a `path`, a `targetPath`/`path` collision.
- Wrong `dimensions`/`aspect` after a resize or format change (PNG/SVG/WebP are read from the actual file).
- Broken/cyclic/cross-kind `fallback`, a fallback that is itself planned.
- Broken GLB header/node contract or external texture/buffer URIs for `model.gaffer`.
- Registry regressions (cache token, overrides, fallbacks, placeholders, failure bookkeeping).

Manual checks the tests cannot do: visual taste, safe-area crops at 390×844 / 844×390, whether a chosen screen actually calls `assetUrl()` for the ID, text legibility, real-device rendering, offline SW behaviour (needs a built preview), and file provenance/licence accuracy.

---

## 11. Rollback

**Before you start any swap, know the rollback:** the old bytes live in git; IDs are stable, so rolling back is a file + manifest revert, not a code change.

### 11.1 Local / unpushed rollback

```bash
# Replace the changed paths with the ones from this swap (add any new public files you created)
git status --short
git restore -- \
  public/assets/asset-manifest.json \
  src/assets/asset-manifest.generated.ts \
  docs/ASSET-REGISTER.md \
  docs/ARTWORK-REQUIREMENTS.md \
  public/assets/<family>/<your-new-file> \
  src/render/equipment-thumbs/<id>.png src/render/gaffer-rig.glb

# If you regenerated docs mid-swap, make sure everything matches again:
npx tsx scripts/generate-asset-register.ts --check
npx vitest run tests/assets.test.ts
```

If you added new files, delete only the ones you created (verify the exact absolute paths first; never run a computed `rm -rf`). If you changed files that were already modified in the working tree before you started, do not `git restore` them blindly — revert just your edited fields by hand, or copy from the pre-swap commit shown in `git diff`.

### 11.2 Partial rollback (keep some of the swap)

- **One asset:** edit its manifest entry back to the previous `path`/`format`/`status`/`version`/`dimensions`/`fallback`, restore the old file (if overwritten), bump `manifestVersion` to a **new** value (e.g. `2.0.2`), regenerate, test.
- **Equipment thumbnail:** put `"path": "src/render/equipment-thumbs/<id>.png"` and `"bundled": true` back, restore `dimensions` to 160×160 and old `version`; bump `manifestVersion`; regenerate; test.
- **3D model:** restore the old GLB file (Gaffer) or set the entry back to `planned` + `targetPath` (vehicles/forklifts/flatbeds); bump `manifestVersion`; regenerate; test. Procedural rigs are untouched.

### 11.3 After deploy

- Revert the release commit (or publish a hotfix commit) with the old files + manifest and **bump `manifestVersion` to a fresh value** so clients fetch the reverted bytes instead of reusing the bad-token cache; rebuild/redeploy via the normal release process. `workbox` `skipWaiting`/`clientsClaim` and `autoUpdate` pick up the new service worker on the next load.
- Because every asset URL changes with `manifestVersion`, a rollback bump invalidates all artwork URLs (they are all served by the same manifest) — that is expected and safe.
- The old service worker's precache is cleaned with `cleanupOutdatedCaches: true`; `ignoreURLParametersMatching` stays as-is.

---

## 12. Checklist

Copy this into the delivery issue/PR description and tick every line.

**Artwork**
- [ ] Asset ID, display name, target path and screen(s) match the register.
- [ ] Pixels/aspect/format/transparency match the brief; file is under `maxBytes`.
- [ ] Style guide followed: palette hexes, navy keyline, lighting, no text (unless brief), no real brands/celebrities, family-friendly cheeky tone.
- [ ] Mobile safe zone checked: 390×844 portrait, 844×390 landscape, 80% maskable circle for icons, text-safe zones for backdrops.
- [ ] Alpha edges clean (or opaque where required); no checkerboard/watermark/EXIF.
- [ ] Title/drawn art reviewed at real display size (48–64 px icons, 56 px thumbnails, full screen backdrops).
- [ ] For sheets: cell order, grid, padding and count match the register notes.
- [ ] For 3D: glTF 2.0 `.glb`, +Y up/+Z forward, origin/pivot/scale, required node names, cargo grid, embedded textures, budgets, procedural fallback still wired.
- [ ] Provenance recorded: `license` names supplier/tool and rights; `source` says what was delivered.

**Manifest + docs**
- [ ] File saved at exactly `public/<targetPath>` (planned) or the chosen new path; no stray drafts in `public/assets/`.
- [ ] Entry updated: planned → shipped (`targetPath` removed, `path` added, `status: "production"`, `version: "1.0.0"`), or existing entry's `path`/`format`/`dimensions`/`aspect`/`fallback`/`version` updated; `license`/`source`/`notes` refreshed.
- [ ] Equipment thumbnails: `bundled` removed, `path` → `assets/equipment/thumbs/<id>.<ext>`, `dimensions` 512×512 (no code change needed).
- [ ] Top-level `manifestVersion` bumped (never reused for different bytes).
- [ ] `npx tsx scripts/generate-asset-register.ts` run; generated TS + docs updated.
- [ ] `npx tsx scripts/generate-asset-register.ts --check` passes.

**Verification**
- [ ] `npx vitest run tests/assets.test.ts` passes (37 tests).
- [ ] `npm run check` passes (or the only failures are clearly outside the asset scope and reported to the lead).
- [ ] `npm run build` succeeds; built `dist/` contains the new file (check `dist/assets/...` / `dist/icons/...`).
- [ ] `npm run dev` (or preview) shows the new art on the intended screen; no 404s; fallback still works when the file is renamed away.
- [ ] If WebP/GLB shipped: `webp` added to `workbox.globPatterns`, `ignoreURLParametersMatching: [/.*/]` still present, offline reload verified; max GLB under `maximumFileSizeToCacheInBytes`.
- [ ] Rollback path written down (previous file/path/fallback; exact `git restore` files).

**Never**
- [ ] No ID renames. No hand edits to generated files. No `assetUrl` query strings put inside manifest paths. No gameplay/save edits. No packages installed for an art swap. No secrets or NAS details in manifests/docs.

---

## 13. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `assetUrl('…')` returns a `data:image/svg+xml…PLACEHOLDER` | Entry is `planned` (no file), or the primary failed to load and fallback is exhausted | Ship the file + update the entry (§5); or check the path/typo, bump `manifestVersion`, clear misses by reloading |
| `AssetUnavailableError: … not available` | A planned **model** with no fallback, or a model load failed (`loadAsset`) | Keep using the procedural rig; for a delivered model set `path` + `status: "production"` (§8) |
| `UnknownAssetError: Unknown asset ID` | Typo, or the ID was renamed | Use the exact ID from `docs/ASSET-REGISTER.md`; never rename IDs |
| `tests/assets.test.ts` fails: “file exists” | You changed `path` without saving the file there (or saved under `public/` but wrote the path with `public/` prefix) | File at `public/<path>`; manifest `path` has no `public/` prefix |
| Test fails: actual pixels ≠ manifest dimensions | You resized or converted the file | Update `dimensions`, `aspect` (and `format`/`path` if the extension changed) |
| Test fails: exceeds `maxBytes` | File too large | Optimise/re-export; don't raise the budget without the lead's say-so |
| Test fails: planned entry must not have a path / shipped needs path | Mixed `targetPath` and `path`, or forgot to switch `status`/`version` | Planned: `targetPath`, version `0.0.0`, no `path`. Shipped: `path`, version > `0.0.0`, no `targetPath` |
| Docs check fails “stale” | Edited manifest without regenerating, or edited generated files by hand | `npx tsx scripts/generate-asset-register.ts` (never hand-edit generated files) |
| Art still looks old after replacing | `manifestVersion` not bumped (nginx `/assets/` = 1 year), or service worker still serving the old cache | Bump `manifestVersion`, regenerate, rebuild/redeploy; hard reload; check the URL in DevTools has the new `?v=` |
| New art works online, missing offline | SW precached old URL or `webp` not in `globPatterns`; `ignoreURLParametersMatching` removed | Check `vite.config.ts` (§9.3); rebuild; online load once; offline reload |
| Gaffer falls back to the procedural rig after GLB swap | Required node names missing / GLB parse error / file > `maximumFileSizeToCacheInBytes` | Re-export with the exact node contract; check console; validate the GLB; revert if needed |
| `npm run check` typecheck errors in `src/showroom/*`, `src/truss/*`, etc. | Another specialist's in-progress module, not your asset swap | Report to the lead; do not edit their files; verify `tests/assets.test.ts` and `generate-asset-register --check` are green |
| Precache size warning / slow install | Large new GLBs/WebPs, stray drafts under `public/assets/` | Check file budgets; remove stray files; review `maximumFileSizeToCacheInBytes` |

*Cache/offline reasoning and sources: [RESEARCH-ART-PIPELINE.md](./RESEARCH-ART-PIPELINE.md) and [RESEARCH-V2.md](./RESEARCH-V2.md) §4.5, §6.3. Register-generation source: `scripts/generate-asset-register.ts`. Runtime source: `src/assets/`.*

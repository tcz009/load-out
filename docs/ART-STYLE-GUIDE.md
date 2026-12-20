# LOAD OUT v2.0 — Art Style Guide

*The visual north star for every replaceable asset in [ASSET-REGISTER.md](./ASSET-REGISTER.md). If a brief in [ARTWORK-REQUIREMENTS.md](./ARTWORK-REQUIREMENTS.md) and this guide disagree, the register's per-asset specification wins; this guide supplies the shared taste.*

---

## 1. The look in one line

**A bright, premium, toy-box production office at golden hour:** glossy electric-blue skies, sunshine-yellow steel, chunky rounded 3D trucks and crates, one very cheerful Gaffer in a lime hi-vis — a Cockney Entertainment game that looks like it costs more than it does.

LOAD OUT is an event-crew loading puzzle. The art must say **capable, cheerful, tactile and a bit cheeky** — never grim, gritty, military, corporate or nostalgic. If a frame feels like a toy commercial for a very organised warehouse, it is on brand.

| We are | We are not |
|---|---|
| Bright, saturated, sunny | Dark, murky, desaturated “realistic FPS” |
| Premium 3D toy-render finish | Flat clip-art, cheap gradients, placeholder grey |
| Rounded, chunky, friendly | Sharp, aggressive, technical-blueprint only |
| Cockney cheer and wit | Crude, mean, stereotyping, or text-heavy jokes |
| Crafted and consistent | Random AI gloss, melted details, six art styles in one screen |

---

## 2. Brand personality

- **Cockney entertainment, not a Cockney caricature.** Warm, quick, friendly, self-aware. Think a East London crew who genuinely love the job: “Lovely jubbly”, “get a wiggle on”, “mind the paintwork”.
- **The Gaffer is the host.** He is the human anchor: yellow hard hat with a **CE** roundel, lime hi-vis with reflective bands, brown moustache, rosy cheeks, clipboard in the left hand. He is encouraging, never sarcastic or scary.
- **The kit is the hero.** Steeldecks, flight cases, truss, cable ramps, speakers and barriers are drawn with affection and real silhouettes — not generic cubes.
- **A premium game, priced like a treat.** High finish, clean edges, confident lighting, no clutter, no adverts, no pay-to-win visual noise.
- **Tagline set:** “LOAD IT. STACK IT. STRAP IT. SEND IT.” (hero) and “Pack it. Stack it. Strap it. Send it.” (store/social). Pick one per asset — never both in the same frame.

---

## 3. Colour system

These tokens come from `src/style.css` and are the only source of truth. Use the hex values; do not eyeball a near-match.

| Role | Token | Hex | Use |
|---|---|---|---|
| Electric blue | `--blue` | `#0b63f6` | Primary brand, sky planes, icons, links, focus |
| Deep blue | `--blue-deep` | `#093aa8` | Shadow side of blue, sky depth, heavy keylines on blue |
| Navy ink | `--ink` | `#15204a` | Outlines, body text, dark anchoring — our “black” |
| Cream | `--cream` | `#fff8e7` | Paper/panel base, text on blue, highlights |
| Sunshine yellow | `--yellow` | `#ffd43b` | Hero accent, CTAs, hard hats, stars, “OUT” |
| Orange | `--orange` | `#ff8a22` | Warm secondary, warning/energy, crates, ribbon kickers |
| Lime | `--lime` | `#c8ee3b` | Hi-vis, success, fresh accents, “go” states |
| Purple | `--purple` | `#7648ff` | Night/celebration, rarity, Perfect Load |
| Pink | `--pink` | `#ff5a87` | Small playful pops only (under ~5% of a frame) |
| Sky top | — | `#4ac9ff` | Environment daylight sky start |
| Sky bottom | — | `#c5edff` | Environment daylight horizon |
| Ground gold | — | `#f4c847` | Yard/floor bounce, warm base |

### 3.1 Proportion and pairing rules

- **Roughly 60 / 25 / 10 / 5:** 60% light blue/cream air, 25% electric blue, 10% sunshine yellow, 5% everything else. Orange, lime, purple and pink are seasonings.
- **Navy is the outline and the reader.** Every icon/illustration gets a navy keyline (see §6). Never pure `#000000`; never pure grey shadows.
- **Text colour rules:**
  - On electric blue or navy: cream `#fff8e7` or sunshine yellow `#ffd43b`.
  - On cream or sunshine yellow: navy `#15204a` (never white text on yellow).
  - On lime: navy.
  - On purple: cream or yellow.
  - Avoid stacking yellow text on orange, or blue text on purple.
- **Contrast:** aim for WCAG 2.2 AA — 4.5:1 for body-size text and 3:1 for large display text (≥ 24 px regular or ≥ 18.66 px bold). Palette pairings that pass: navy on cream, navy on yellow, cream on blue, cream on navy, navy on lime. When in doubt, add a navy keyline or a cream plate rather than pushing saturation.
- **Never rely on colour alone:** stars use shape/fill as well as colour; success and error states carry an icon or label. Roughly 1 in 12 boys is red/green colour-blind — lime/ orange and blue/purple signals must also differ in value or shape.

### 3.2 Fixed world colours (do not drift)

| Family | Values |
|---|---|
| **Crew kits** (Gaffer hi-vis / trim / hat) | Lime Legend `#d8ff37 / #d9e3f0 / #ffd52d` · Sunset Supervisor `#ff8a1e / #e1eaf4 / #ffe35b` · Pink Shift `#ff5fa2 / #fff1cc / #ffd52d` · Purple Reign `#7b55ff / #e9e1ff / #b9ff3f` · Golden Gaffer `#ffc533 / #fff8d8 / #fff2a8` |
| **Truck liveries** (primary / stripe) | Lime `#c7ef3a / #0b4ce2` · Tangerine `#ff8a22 / #fff0bf` · Grape `#7a54ff / #61f3c8` · Sunshine `#ffd42e / #ed4f8d` · Ocean `#1a9bff / #ffe14a` · Santa `#f4435c / #56d46a` |
| **Career truck cab / stripe** | Transit `#eff7ff / #ffd42e` · Luton `#f8fbff / #ff8a1e` · 7.5 t `#ffc42e / #1462f0` · 18 t `#f45b9d / #ffe14a` · 44 t `#7a54ff / #46e07d` |
| **Forklift body / accent** | Counterbalance `#ffb81c / #24335c` · Compact Electric `#28c7a5 / #123c4a` · Heavy-Duty `#f26b3a / #31264d` · Rough-Terrain `#f2bc22 / #1e4a37` · Telehandler `#fa5c43 / #20475a` |
| **Mode accents** | Career `#ffd43b` · Tea Break `#ff8b45` · Get Out `#ff536f` · Truck Tetris `#30bdf5` · Perfect Load `#8a5cff` · Festival Chaos `#36cb81` · Daily Shift `#ffb220` · Nightmare `#32226b` |

> World palette values are mirrored in `src/game/progression.ts`, `src/game/vehicles.ts`, `src/forklift/forklift-data.ts` and the `MODE_META` table in `src/ui/app.ts`. If the game changes one, update the manifest brief and this table together.

---

## 4. Visual DNA and recurring motifs

Use two or three motifs per asset, never all of them:

- **The cargo grid:** the 0.5 m cell everything snaps to. Decorative crate stacks, deck panel seams and corrugated lines should echo that rhythm.
- **Hard hat + CE roundel:** a yellow dome, a proud brim and a crisp circle reading **CE** — the single strongest character cue.
- **Stacked crates:** rounded squares in yellow / orange / lime with a cream tape slot, as in the app icon and wordmark.
- **Reflective bands:** two cream stripes across hi-vis; a visual signature for the crew and a handy way to break up large colour fields.
- **Ratchet straps:** yellow webbing with a dark buckle; use as a border or framing device when a composition needs “held together”.
- **Truss X-bracing:** light silver triangles for structure, especially in backgrounds and reward frames.
- **Steeldeck dots / leg holes:** rows of small navy circles in yellow or blue decks — reads as “event kit” even at icon size.
- **Bunting, confetti and stage beams:** for celebration and results only; keep them out of serious kit shots.
- **The CE stamp:** monogram inside a roundel or small corner badge on studio/promo art. Never alter the LOAD OUT wordmark lettering to “fit” a layout; scale or crop instead.

---

## 5. 3D style

| Aspect | Direction |
|---|---|
| **Proportion** | Chunky, toy-like, slightly heroic. Trucks and forklifts are a touch wider/rounder than real life; hard hats are generous; crates are holdable. |
| **Silhouette first** | The asset must read at 64 px with the details blurred. If the outline is ambiguous, exaggerate it before adding texture. |
| **Geometry** | Clean bevelled boxes and capsules; rounded edges 2–6 cm at game scale; no razor-sharp CG corners unless they are metal truss. Avoid high-frequency greebles. |
| **Materials** | Soft matte painted metal (roughness 0.55–0.75, metalness 0.05–0.2), rubber tyres (rough 0.8–0.9), brushed aluminium mast/truss (rough 0.3–0.45, metalness 0.6–0.8), glossy glass (tinted blue, no mirror-perfect reflections), vinyl strap webbing (rough 0.7). |
| **Colour** | Albedo comes from the palette. Painted metal carries a subtle gradient/clear-coat, not a noisy texture. Use vertex colours (COLOR_0) for crew-kit recolouring as the Gaffer GLB does. |
| **Lighting** | Sunny three-point rig: warm key from upper front-left (≈ `#fff3d6`), cool sky fill (≈ `#bfe7ff`), thin warm rim from behind to separate from the sky. Soft contact shadows under wheels/feet; no pitch-black drop shadows. A gentle bloom/glow is allowed on lamps, beacon, stars and reward badges only. |
| **Cameras** | 3/4 hero angle, slightly above eye level, 35–50 mm equivalent. Show the cargo bay open and readable for trucks; never hide the bay behind doors. |
| **Backgrounds** | Painted sky plates sit behind procedural yard sets. Keep the horizon low (lower ~35–40%), sky clean and bright, so the truck, cargo and HUD stay legible. |
| **Signature lighting** | Golden-hour sun + electric-blue sky = the LOAD OUT “hero light”. Nightmare/Night Shift art may go purple/navy, but keep one warm lamp and one bright accent so it still feels premium, not horror. |

### 5.1 3D contracts

Every model entry in the register has a full **3D contract** (physical dimensions, coordinate system, scale, pivot/origin, animations, bones/nodes, materials, collision, attachments, loading/connection points, budget, runtime). Non-negotiables:

- **glTF 2.0** binary `.glb`, right-handed, **+Y up**, **+Z forward**, **1 unit = 1 game unit** (glTF's linear unit convention is metres; LOAD OUT's stylised units are used as metres-like game units). Do not bake global scale into the root. Do not change the pivot/origin or the cargo-grid span.
- **Rigid node hierarchies, no baked clips:** GafferRig, VehicleRig and the forklift rigs animate named nodes procedurally. Keep required node names and pivots intact; add your own extra nodes underneath them.
- **Plain glTF 2.0 only:** textures embedded in the GLB; no external `.bin`/texture URIs; no required compression extensions (Draco/meshopt/KTX2) unless the loader is updated and tested first. `KHR_materials_unlit` is already present in the Gaffer GLB.
- **Budgets:** Gaffer ≤ 80k tris / ≤ 2.5 MB (current 121,648 tris / 3.2 MB); career truck ≤ 120k tris / ≤ 6 MB; forklift ≤ 60k tris / ≤ 4 MB; flatbed ≤ 80k tris / ≤ 5 MB. See each contract.
- **No collision meshes, no baked road/ground, no external brand logos.**
- **Reference models are generated in code** (`src/render/gaffer-model.ts`, `src/render/vehicle-model.ts`, `src/forklift/forklift-rigs.ts`) and stay as fallbacks. Replacement GLBs have to match them, not reinvent the layout.

---

## 6. 2D illustration, icons and UI art

- **Keyline:** all sticker/icon/button art carries a thick navy outline — roughly 2.5–4% of the artwork's shortest side (8–10 px on a 256 px icon, 4–6 px on a 64 px glyph). Outline colour is `--ink` `#15204a` (or `--blue-deep` `#093aa8` when sitting on dark blue).
- **Shape language:** circles, squircles, 45° diagonals and rounded rectangles. Avoid sharp triangles and thin hairlines except in truss motifs.
- **Shading:** 2–3 tones per material plus one specular gloss strip. A light highlight top-left and a darker underside is enough. No soft airbrush mush, no ambient-occlusion grime, no noise.
- **Icons (mode cards, navigation, actions):** one idea per icon, filled shapes, readable at 24 px (nav/action) and 48 px (mode cards). Transparent background. No text, no emoji glyphs, no baked rounded-square tile and no drop shadow (the UI supplies the chip).
- **Backgrounds:** painted (not blurred photos). Build depth with three planes: bright sky → mid landmark/skyline → dark-ish grounded foreground. **Leave calm, low-contrast text-safe zones** — see §8. No baked text, logos or characters.
- **Character portraits:** match the Gaffer GLB: lime hi-vis, cream reflective bands, yellow hard hat with CE roundel, brown moustache, rosy cheeks, warm skin (`#f0ac7f` base, `#d98c61` shade). Friendly eyes with a highlight; never angry or uncanny. Expression sheet layout is 3×2, one 512 px cell each: idle, wave, cheer, point, nod, shrug.
- **Badges, rewards, stars:** die-cut medal feel. Navy keyline + gold/sunshine base + one accent colour band per family. Stars are chunky rounded five-point stars with a bevelled highlight; empty stars are pale navy outlines, never grey blobs. Leave space for a small label underneath the medal, but do not bake text into the badge itself.
- **Equipment thumbnails:** isometric 3/4 view of the exact in-game cargo model, 512×512 master on transparency, no ground shadow, no floor tile. Match silhouette, colour blocking and proportion. Crisp at 56 px.
- **Particles:** soft alpha, flat bright colours for confetti; feathered white/cream dust that can be tinted in-engine. 4×4 atlases, 128 px cells with 4 px padding.

### 6.1 9-slice skins (buttons, panels)

- Design at the master size in the register (e.g. 1024×384 button, 1024×1024 panel).
- Keep corners decorative and the centre flat so it stretches. Export **transparent** outside the rounded shape.
- Record insets in the manifest `notes` (e.g. `9-slice insets = 96, 80, 96, 80 px`). UI code must not bake text into the texture.

---

## 7. Typography

The game uses a rounded, friendly sans stack (no webfont download):

```
'Nunito', 'SF Pro Rounded', 'Arial Rounded MT Bold', ui-rounded, system-ui, -apple-system, 'Segoe UI', sans-serif
```

| Role | Treatment |
|---|---|
| **Wordmark** | Custom chunky rounded letters; “LOAD” cream, “OUT” sunshine yellow, navy keyline and blue offset shadow. Supplied as SVG fallback — do not retype it in artwork; use the asset. |
| **Display headings** | Heavy (800–900), uppercase, tight tracking. e.g. `EVENT CREW SIMULATOR`, `MANIFEST`, `DROP HERE`. |
| **Kickers / eyebrows** | Small uppercase, heavy, generous letter-spacing (4–10 px at 24 px), blue on cream or cream on blue. |
| **Body / labels** | Sentence case, 600–800 weight, navy on cream. Never below 12 px equivalent in UI art; never below 24 px if text is baked into a 1× image. |
| **Numbers / stats** | Heavy rounded numerals; use tabular figures in UI, not in art. |
| **Inside artwork** | **Prefer no text at all.** Bake text only when the brief explicitly asks (wordmark, promo card, ribbon). Never let an image generator invent lettering — composite real fonts or the real wordmark instead. |

**Wordmark rules:** clear space on all sides = at least the height of the “L” stroke (≈ 0.35× wordmark height); minimum display width 180 CSS px (SVG) or 360 px raster; never stretch, recolour or outline it differently, never place it on a busy mid-tone without a calm plate.

**Tone of voice for any in-art copy:** short, warm, active, a little cheeky. British spellings (`colour`, `licence`, `organise`). No slang that needs a glossary, no swearing in family-friendly assets, no real brand names, no real artist/celebrity likeness.

---

## 8. Mobile safe areas and composition

The game is mobile-first: common canvas 360×640, 390×844, 430×932 and landscape 844×390; desktop 1280×720+. Design for portrait first, then verify landscape and desktop crops.

| Surface | Safe area and what sits on top |
|---|---|
| **Home screen** (`bg.menu.home`, `brand.logo.wordmark`) | Top 44–56 px: status / notch, wordmark occupies the top ~22%. Bottom sheet covers the lower ~45–55% and the bottom nav is fixed at the bottom. Keep hero art between 18–62% height, centred within the middle 56% width. Never put critical detail in the bottom 35% or outer 12% sides. |
| **Boot / loading** (`loading.backdrop`, `brand.logo.mark`) | Mark and loading line sit in the upper-middle; keep a calm dark-ish blue zone there. Critical art within the central 56% width so a 9:16 crop works; nothing within 24 px of the edges. |
| **Gameplay / HUD** (env backdrops) | Top ~72 px: HUD title/progress. Bottom ~40%: dock/sheet with manifest chips, meters and actions. Keep the horizon and sky detail in the top half; the truck and cargo occupy the middle. |
| **Results / modals** (`bg.results.podium`, badges) | Cards overlay the centre 70–85%. Keep the sunburst centre calm; put confetti/bokeh only at the edges. Leave 24 px side margins at 360 px. |
| **Career list** (`bg.career.map`) | Text rows fill the screen: keep the whole backdrop low-contrast, cream-based, 4.5:1 text contrast. |
| **App icons** | `icon-512` / `icon-192` / `icon.svg`: full-bleed art is fine; keep the truck inside the middle 80%. `icon-maskable-512`: **all important content inside the central circle of radius 40% of the icon width** (the W3C maskable minimum safe zone) — the outer 10% on each side can be cropped. No transparency on the maskable icon. |
| **Share / OG** (`promo.og-image`) | Keep the wordmark and key content inside the central 1000×520 of 1200×630; the bottom-left can be covered by link preview chrome. |
| **Story / poster** | 96 px clear margin top and bottom; avoid the outer 12% sides for text. |
| **Touch targets** | Any artwork placed behind a control should cover at least a **44×44 CSS px** hit area (Apple HIG); never shrink a primary tap target below that. Mode-card icons display at ≥ 48 px, nav icons at ≥ 24 px. |

Also: honour `prefers-reduced-motion`; never rely on animation alone to communicate (stars have static shapes); keep any baked text readable at 200% browser zoom by not baking normal UI copy into art.

---

## 9. Do / Don't

| Do | Don't |
|---|---|
| Use the exact palette hexes and navy keylines | Invent near-colour variants (teal blue, mustard, neon pink overload) |
| Keep one clear focal point and calm text zones | Fill every corner with detail, confetti and sparkles |
| Make silhouettes readable at 48–64 px | Rely on tiny labels, hairline strokes or fine textures |
| Match existing characters, trucks and kit | Redesign the Gaffer, the truck layout or the cargo bay |
| Use a sunny key + cool fill + warm rim | Use muddy blacks, harsh lens flares, heavy vignettes |
| Render transparent PNG/WebP with clean edges | Deliver a baked white/grey checkerboard or a coloured halo |
| Leave text out of artwork unless the brief asks | Let image generators invent lettering, logos or numbers |
| Give icon art one simple idea | Use emoji glyphs, stock icons or emoji-style stickers |
| Keep masks safe (80% circle) and crops safe | Put the truck or wordmark at the extreme edge |
| Keep the tone cheerful, warm and a bit cheeky | Use crude humour, real brands, celebrity faces or politics |
| Check file budget, dimensions and naming | Ship a 6 MB PNG for a 512 px icon |
| Record tool, licence and source on delivery | Claim AI-generated art as original hand-made work |

**Never include:** real-world logos/brands (Coca-Cola, Marshall, etc.), real artist names/faces, gambling/alcohol promotion, weaponry, scary gore, national flags or political symbols. LOAD OUT has no ads and no real-world sponsors; keep every mark fictional (CE, LOAD OUT, cockney crew liveries).

---

## 10. Quick brief per artwork family

| Family | Must-have | Avoid |
|---|---|---|
| **Wordmark / mark** | Cream + yellow, navy keyline, blue offset; usable on light sky and cream | Retyped fonts, taglines baked in, drop-shadow only PNGs |
| **App icons** | Truck + stacked crates on blue tile; reads at 48 px; maskable safe circle | Tiny text “EVENT CREW SIMULATOR” at 48 px; transparency on maskable |
| **Mode icons** | One motif per mode in its accent colour, chunky keyline, transparent | Emoji, tiles, text labels, mixing two modes in one icon |
| **Backdrops** | Bright painted sky/venue, calm text zones, 16:9 master that crops to 9:16 | Text, logos, characters in the master, busy lower third |
| **Gaffer portrait / expressions** | Consistent face/costume with GLB, warm friendly eyes, clean backdrop | Extra fingers, props not in the GLB, hard hat without CE, angry face |
| **Equipment thumbnails** | Exact cargo model, isometric, transparent, 512 master | Floor shadows, wrong colours, generic boxes, rotated off-grid |
| **Vehicle art** | Correct cab style, livery colours, open cargo bay, tail-lift accuracy | Closing the bay, changing grid dimensions, real haulier logos |
| **Badges / rewards** | Die-cut medal, navy keyline, gold + one accent, no baked label | Grey stars, clip-art ribbons, six different medal styles |
| **Loading / promo** | Hero composition with clear area for wordmark/CTA | Tiny text baked into art, dark muddy palette |
| **Particles** | 4×4 atlas, 128 px cells, clean alpha, consistent scale | White boxes around sprites, full-canvas single shapes |
| **3D models** | glTF 2.0, contract nodes, +Y up, +Z forward, budgets met | Baked clips, external texture files, renamed roots, Draco/KTX2 surprises |

---

## 11. Pre-delivery style checklist

- [ ] Palette matches the token table; navy keyline present; no pure black or grey.
- [ ] Reads at its smallest real display size (48–64 px for icons, 56 px for thumbnails, 360 px wide for backdrops).
- [ ] Text-free unless the brief says otherwise; any baked copy is ≥ 24 px at 1× and uses the brand stack.
- [ ] Mobile crops and safe zones check out (portrait, landscape, 80% maskable circle).
- [ ] Characters/vehicles/kit match the existing model contract and colours.
- [ ] Transparent where required, clean alpha edges, no checkerboard, no watermark, no signature.
- [ ] Nothing real-world: brands, celebrities, flags, politics, crude humour.
- [ ] File is within its byte budget and named to the register target.
- [ ] Provenance/licence recorded when delivered.

*References used for the concrete numbers: [W3C maskable icon safe zone via web.dev](https://web.dev/articles/maskable-icon), [Apple Human Interface Guidelines — touch targets](https://developer.apple.com/design/human-interface-guidelines/game-controls), [WCAG 2.2 contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [Khronos glTF 2.0 §3.4](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html). Short notes: [RESEARCH-ART-PIPELINE.md](./RESEARCH-ART-PIPELINE.md).*

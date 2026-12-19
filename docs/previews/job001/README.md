# Job 001 graphics preview — “First Day, First Deck”

**Released in v1.2.0** at `0d09dbe` (19 Dec 2026 16:06:07Z, CI run `50505875569`). The current live build is **v1.2.1** at `22096fa`, which adds the owner-supplied 44.35s take of the theme. This page remains the accepted preview record; see [the QA report](../../QA-REPORT.md) for current release and live checks.

## Look here

- [390px before/after](compare-390.png) — the main phone comparison
- [320px before/after](compare-320.png) — short-phone check
- [1280px desktop before/after](compare-desktop.png)
- [The Gaffer cleanup — close-up before/after](compare-gaffer.png)
- [Cleaned Gaffer — full-body studio view](after/gaffer-fullbody.png)
- [The Gaffer — in-scene portrait crop from the 390px after shot](after/gaffer-portrait.png)
- [Valid vs blocked feedback](after/feedback-390.png)
- [Short placement clip](after/placement-clip.webm) — 390×844, select → rotate → drag → snap into place
- [The new music loop — “Doors, Horn, Lovely”](../../../public/audio/music/doors-horn-lovely.mp3) ([Suno page](https://suno.com/song/a53358d6-8513-422f-81ab-4031ea155283))
- [Gaffer — Blender studio portrait](after/gaffer-blender/gaffer-blender-portrait.png)
- [Gaffer — Blender face/hat close-up](after/gaffer-blender/gaffer-blender-closeup.png)
- [Gaffer — editable Blender source](after/gaffer-blender/gaffer-blender.blend)

The raw captures live in `before/` and `after/`. Both sides show the same shift and state
(Career Job 001 with the 4×2 Deck selected); the before shots were taken from the v1.1.0
baseline immediately before the first edit.

## What changed

### Truck as the hero

The Job 001 camera now fits the cargo volume instead of the whole van, forklift and yard.
The Transit's rear opening and load bed fill much more of the phone stage, and the camera
is a little more rear-on and lower. The fit still includes the whole cargo volume: the
E2E check projects all **80 drop-cell centres and all 8 cargo-volume corners** and asserts
they are inside the stage and clear of the layer/camera tools. At 390px the same four
reference floor points span 136→201 CSS px horizontally; on desktop 196→231px. At 320px
the stage is short, so a small downward guard (not a crop) keeps the top-left cargo corner
clear of the layer buttons.

The Event Warehouse palette is softer (warm sand floor, desaturated bay doors and racking)
and the large plain shadow disc is now a feathered contact shadow. The sun shadow frustum
is centred on the player's vehicle, soft-filtered and reduced in strength so the truck and
kit get subtle contact shadows instead of a hard flat slab. This uses the existing shadow
map, no post-processing pass.

### Crew kit

Same dimensions, equipment data, collision and placement rules. The visuals were rebuilt
inside the same bounds:

- **Flight cases** — brighter silver corner castings with steel edge posts, dark recessed
  pockets with steel side handles, a recessed top carry handle, and chunky two-tone
  butterfly latches straddling the lid seam.
- **Steeldeck** — dark non-slip top wrapped in a clearly visible silver perimeter frame,
  coloured inlay, heavier colour-coded corner castings, panel grooves and a small
  `4×2` / `4×4` / `8×2` / `8×4` stencil so the footprint is readable at a glance.
- **Ratchet straps** — orange canvas bag with two dark-edged webbing bands, a flat coiled
  strap tail, a chunky silver ratchet body with yellow release lever, and steel J-hooks.

The manifest thumbnails come from the same procedural models, so they update with the
in-truck versions; no separate artwork was created.

### Placement feedback

- The floor grid brightens and goes a stronger blue while a piece is selected.
- A **solid lime outline cage** marks a legal drop. A **dashed red outline cage** marks a
  blocked drop. The fill is green or red as well, so the state does not rely on colour alone.
- A legal piece gets a 160ms scale pop when it lands, driven by wall-clock time so it stays
  short even on a slow frame; it does not lock input and is skipped for reduced motion.
  An invalid drop still leaves the piece unplaced and selected.

### Gaffer strip

`#gaffer-bubble` now lives in `#dock` inside a reserved-height `.gaffer-slot` **above the
manifest**, not over the canvas. At 390 and 320px the strip is 42px tall, its text is
clamped to two lines, and it sits entirely below the stage and above the manifest. The
`role="status" aria-live="polite"` region, all Gaffer voice playback, subtitles and mouth
animation are unchanged. The two tutorial sentences were shortened slightly so the whole
line still fits at 320px (the “Green is good” guidance was kept). When the Gaffer has no
new line, the strip shows a quiet “watching the load” state and keeps its height so the
camera never relayouts when a line expires.

### Gaffer model cleanup — first pass (procedural)

The first Gaffer cleanup was built in `src/render/gaffer-model.ts`; no external image
generator or one-off repaint was used. The changes kept his silhouette, hi-vis kit,
hard hat, clipboard, voice and animation hooks. The later Blender pass below reuses this
same silhouette and animation layout:

- blocky rectangular hat brim → smooth oval brim; rounded crown ridge and smaller, tilted CE badge
- square hat side clips → smaller rounded navy ear defenders
- four sausage moustache pieces → one smooth upturned moustache in two overlapping halves
- formal round googly eyes → slightly smaller eyes with warm brown irises and the same glint/blink
- slanted brows → softer rounded brows with a friendlier lift
- lighter nose with a gentle highlight, smaller rosy cheeks, and a visible mouth below the moustache
- collar ring added; blocky shoulder caps, box sleeves, hands and legs → rounded shoulders,
  capsule sleeves/legs and rounded hands with thumbs; boot toes rounded
- idle/talk/wave poses checked in the close-up rig (talking mouth and raised-arm sleeve stay attached)

See [the close-up comparison](compare-gaffer.png), [full-body view](after/gaffer-fullbody.png)
and [wave/talk check](after/gaffer-closeup-wave.png). The same 390/320/desktop in-scene
screenshots, comparison sheets and placement clip were refreshed after this pass.

### Gaffer — Blender pass

Blender 5.3.1 (Apple Silicon) and the official Blender Lab MCP add-on were installed and
connected to DSH. The Gaffer was exported from Three in a frozen rest pose, then edited
through Blender's Python/MCP tools and exported back as the game asset.

- Welded the triangulated seams in every part (body: 20,856 → 3,486 verts; head: 29,934
  → 5,033; arms: 3,828 → 620), then shade-smoothed the surfaces.
- Applied one gentle Catmull-Clark level to the head, jacket/body and both arms. The
  reflective bands, hatted silhouette, gloves, boots and clipboard keep their shapes.
- Found a real occlusion bug in the studio render: the zipper/strap crossed the **GAFFER**
  name patch. The badge now sits 38 mm further forward along its own normal, so the whole
  word reads clearly in both the Blender render and the game.
- Saved the editable source as [gaffer-blender.blend](after/gaffer-blender/gaffer-blender.blend)
  (packed textures, studio lights, portrait and close-up cameras).
- Exported [gaffer-rig.glb](../../../src/render/gaffer-rig.glb) (3.2 MiB) with 19 named
  pieces: body, both arms, clipboard, head, two eyes, brows, mouth, teeth, and badges.
  The five vertex-coloured meshes keep the 24-colour palette; the five kit-driven colours
  are remapped at runtime for each of the five crew kits.
- `preloadGafferTemplate()` loads the GLB before the app starts. `GafferRig` binds its
  existing blink, talk, wave, nod, point and shrug code to the named parts; if the fetch
  or part validation fails, the old procedural Gaffer is still built as the fallback.
  The GLB is in the Workbox precache (`globPatterns` now includes `glb`).

### Music

The procedural soundtrack was replaced with a fresh Suno theme. This was generated
directly through the Suno MCP connector, after ignoring the earlier East London
library experiments. The v1.2.0 take was **“Doors, Horn, Lovely”**, 20.808s, 116.1 BPM,
C major, instrumental (no vocals/speech); Suno described it as playful, energetic,
groove-led ska/polka/electro-swing with piano, brass, bass and drums.

**v1.2.1 update:** the owner supplied a longer take of the same theme, and it is now
the live asset. It is **44.35s**, 116 BPM, C major, instrumental, four sections (A–D),
Suno id `a53358d6-8513-422f-81ab-4031ea155283`, created 16:05:24Z. It is the same
arrangement extended and ends with a fade, so the full track now loops instead of the
20.8s edit. The old 17.2s alternate remains at
https://suno.com/song/a88aafa2-80d3-4096-b4ae-cc5f32224318.

- Asset: `public/audio/music/doors-horn-lovely.mp3` (44.35s, 1,085,911 bytes, stereo MP3).
- `AudioEngine` fetches and decodes it into the same `AudioContext`, sets
  `source.loop = true`, and routes it through the existing `musicGain`, so the Music
  slider, unlock-on-gesture and separate SFX/voice levels still work.
- If the theme request or decode fails, the original procedural synth resumes as a
  fallback. The old synth scheduler therefore stays available but is idle when the
  Suno loop loads.
- The MP3 is included in the Workbox precache (`dist/sw.js`), so the PWA remains
  offline-capable after its first load.
- Account impact: 2 song credits for the two-take Sounds generation and 1 download
  credit for the chosen take. Suno is on the account's Pro plan; confirm commercial
  terms before public release.

## Checks

- `npm run check`: PASS — version 1.2.0 consistent, TypeScript clean, 43/43 unit tests,
  100 levels and 2,635 required placements replay through the live rules.
- New E2E: `tests/e2e/job001-polish.spec.ts` runs the real flow at **390×844, 320×568 and
  1280×800**: open the job, select and rotate a Steeldeck, drag it to a new cell, try a
  blocked elevated drop, Undo, finish with hints + Enter, then click **Strap & Send** and
  see the scored result. It also checks the Gaffer strip containment, all 80 drop-cell
  centres/8 corners staying visible and every overlay clear. Runs in both Chromium and
  WebKit projects.
- Full Playwright state after all runtime preview changes (at `d82da4c`): **45 passed, 1 skipped,
  0 failed** across 46 tests in Chromium and WebKit (24.9m). The skip is the WebKit-only
  offline service-worker test. This run includes the Job 001 flows at 390, 320 and 1280px,
  the music loops/fallbacks, the Blender Gaffer/kit recolour checks and both fallback tests.
- The Blender E2E was then made stricter: it now cycles lime, orange, pink, purple and gold
  and checks each hi-vis recolour, passing in Chromium and WebKit (2/2, 50.7s).
- Post-Blender WebKit headless FPS: **60.2 fps home / 60.4 fps L061** (390×844, DPR 2).
  Chromium software WebGL was 7.7 / 8.1 fps; still not a phone-GPU FPS claim.
- After the Gaffer geometry pass: `npm run check` and `npm run build` still pass, and
  the WebKit Job 001 flow re-run passed 3/3 (390, 320, desktop; 28.1s). This character-only
  pass changes rendered mesh geometry and the existing blink/talk expressions, not rules,
  scoring, hit areas or layout; the full-suite results above predate it.
- After the music pass: `npm run check` and `npm run build` pass, the MP3 appears in the
  Workbox precache, and two new platform tests pass in Chromium and WebKit (4/4): the
  Suno loop loads/decodes with `loop:true`, and blocking its fetch brings the procedural
  synth fallback back. No physical-device listening pass was done; Suno's own
  analysis/listen reports are the musical check so far.
- After the Blender Gaffer pass: `npm run check` passes; `npm run build` emits the 3.2 MiB
  asset and the 159-entry PWA precache; the new Blender-rig tests pass in Chromium and
  WebKit (4/4) including live wave, all-five crew-kit recolouring and the fetch-failure
  fallback. Full WebKit platform + Job 001 flow: **12 passed, 1 expected offline skip** (1.4m).
- One intermediate Chromium run hit a pre-existing time-based three-star assertion
  (the existing level-1 test finished at 1:19 against a 70s par and got 2 stars); it
  passed when rerun alone (56.9s) and in the final project run. Another intermediate
  run hit the new flow test's own 180s timeout; the test now allows 300s. No scoring
  rule, par time, hint cost or movement was changed.

### Not verified

- No physical iPhone, iPad or Android device was tested. “WebKit” means Playwright’s
  WebKit engine in headless CI, not Safari on hardware.
- No human listening pass was made for the Gaffer clips (the existing bundled clip and
  voice path were left alone).
- No physical-device frame-rate measurement. The snap is a transform-only animation with
  no extra render pass, mesh or engine.

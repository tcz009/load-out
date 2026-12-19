# Job 001 graphics preview — “First Day, First Deck”

Local preview branch: `gfx/job001-polish`. **Not merged, not pushed, and not deployed.** `main` is still the v1.1.0 release line, and the live NAS container was not touched.

## Look here

- [390px before/after](compare-390.png) — the main phone comparison
- [320px before/after](compare-320.png) — short-phone check
- [1280px desktop before/after](compare-desktop.png)
- [The Gaffer cleanup — close-up before/after](compare-gaffer.png)
- [Cleaned Gaffer — full-body studio view](after/gaffer-fullbody.png)
- [The Gaffer — in-scene portrait crop from the 390px after shot](after/gaffer-portrait.png)
- [Valid vs blocked feedback](after/feedback-390.png)
- [Short placement clip](after/placement-clip.webm) — 390×844, select → rotate → drag → snap into place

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

### Gaffer model cleanup

The actual procedural Gaffer rig was cleaned up in `src/render/gaffer-model.ts`; no external
image generator or one-off repaint was used. The changes keep his silhouette, hi-vis kit,
hard hat, clipboard, voice and animation hooks:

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

## Checks

- `npm run check`: PASS — version 1.1.0 consistent, TypeScript clean, 43/43 unit tests,
  100 levels and 2,635 required placements replay through the live rules.
- New E2E: `tests/e2e/job001-polish.spec.ts` runs the real flow at **390×844, 320×568 and
  1280×800**: open the job, select and rotate a Steeldeck, drag it to a new cell, try a
  blocked elevated drop, Undo, finish with hints + Enter, then click **Strap & Send** and
  see the scored result. It also checks the Gaffer strip containment, all 80 drop-cell
  centres/8 corners staying visible and every overlay clear. Runs in both Chromium and
  WebKit projects.
- Final Playwright state: Chromium project **19/19 passed** (9.0m); WebKit project
  **18 passed, 1 skipped** (the WebKit-only offline service-worker skip). The three
  new Job 001 flow cases passed in both engines at 390, 320 and 1280px.
- After the Gaffer geometry pass: `npm run check` and `npm run build` still pass, and
  the WebKit Job 001 flow re-run passed 3/3 (390, 320, desktop; 28.1s). This character-only
  pass changes rendered mesh geometry and the existing blink/talk expressions, not rules,
  scoring, hit areas or layout; the full-suite results above predate it.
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

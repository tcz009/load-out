# Complete DeepSeek Handover — combined candidate status

Branch `feat/complete-deepseek-handover` starts from the completed Blueprint & 3D kit and
Pipe & Drape v2 branches. No merge to `main`, no deployment, no NAS write. This is a
candidate for review, not a claim that every pack is finished.

## Included and playable

| Item | Status |
| --- | --- |
| **Over the Barrier** 9 m T9 telehandler side job | **Playable** from Home → Crew Workshop → Over the barrier. Supplied patch applied; T9 GLB, barrier block, pick-up, land, retract, fork view, touch/keyboard controls and restart exercised by its 4 Chromium/WebKit e2e tests. Four existing telehandler Gaffer cues are wired. |
| Equipment & Truss art: 81 supplied thumbnail IDs | Linked to the exact ID at both 160 px and the public handover copy. All 21 straight truss and 13 fittings use the new pictures; existing sockets, dimensions, stock and procedural geometry are unchanged. Existing cargo and art-reference pictures are linked; `light-par` keeps its suspended geometry. |
| Equipment & Truss: 15 new Blueprint show parts | **Catalogue-only placement pieces** in a new **Show kit** palette tab: FOH lighting/sound desks, speaker and TV stands, 43/55/65/75 inch TVs, static profile, followspot, LED strobe, uplight bar, 1210 turntable, CDJ player and DJ mixer. Each uses its exact PNG + supplied GLB. They are cosmetic (`cosmetic:true`, no sockets/structural rules) and are not wired to gameplay effects. |
| Equipment & Truss: six new truck carriers | **Catalogue-only** entries with 160 px thumbnails and supplied GLBs: pedestrian barrier stillage, Heras stillage, lighting/sound desk cases, turntable case, DJ mixer case. No career manifest changed. Existing `pedestrian_barrier`, `heras_fence`, `fence_foot`, `stillage`, `cdj_case` and `tv_case` are preserved. |
| Full Jim — primary walk-in and send-off voice | **Partly integrated:** `forklift.start` and `truck.dispatch` A/B files are replaced by the Full Jim `gaffer.forklift_intro` and `gaffer.dispatch_clear` recordings, with matching captions and durations. No old Pocket take remains at those two events. Source manifest is archived under `docs/handover-gaffer-jim/`. |
| Blueprint/Show Ready base | Existing 32-beat demo, power-on reveal, centred wall, separate LED cabinets, loose base plates, four-plate dolly, pipe/drape kit and old bundle remain. |
| Docs/provenance | Equipment/Truss register and instructions in `docs/handover-equipment-truss/`; Gaffer Jim voices in `docs/handover-gaffer-jim/`; followspot cue pack in `docs/handover-gaffer-followspot/`. |

## Catalogue-only, reference-only or intentionally not added

- `met-barrier` and `met-barrier-stillage`: **not shipped** — the art register marks the Met
  panel as a draft pending a visual reference. Existing pedestrian and Heras cargo are not
  overwritten. The `pedestrian-barrier-stillage` and `heras-stillage` carriers are present as
  catalogue-only entries.
- `pa-pair-tripods` and `pa-pair-subs`: reference assemblies only; no extra stock or prebuilt
  assemblies created (correctly left as previews in the handover).
- The nine "existing part · art reference" GLBs (moving heads, flown PA, etc.) are not a
  replacement for the current procedural/runtime geometry. Their exact pictures are linked;
  only the approved new pieces above use new GLB models.
- The six new cargo carriers and 15 new show-kit pieces are **not in generated career jobs**;
  their IDs are catalog-only and they add no duplicate stock.

## Carry-over must-check items (accounted for)

| Item | Status |
| --- | --- |
| **Truck dropside (3.5T Dropside)** | **Already fixed on main and verified on this branch.** `tests/e2e/forklift-dropside.spec.ts` passed 1/1 Chromium after the next-pass changes: board opens before the first lift, stays down through loading and closes on Strap & Send. The unit suite's forklift-dropside checks also pass. |
| **Pipe & drape + three carriers** | **Playable and accounted for.** Blueprint has the four separate `pipe-drape-*` parts and six-piece starter; cargo has `cargo-pipe-drape-pole-case`, `-bag`, `-base-trolley`, metadata totals exactly one bay, old `pipe_drape` stays intact. `tests/e2e/pipe-drape-kit-v2.spec.ts` passed 2/2 Chromium on this branch after the next-pass changes (ordered validation/save/reopen + 390 px layout); unit suite passes. |
| **Barrier Crew** | Left separate; not holding this candidate. |

## Still missing / not claimed

- Full Jim optional blueprint/dropside banter clips and `dolly_unload` (explicitly future) remain unwired.
- Physical iPhone Safari requires the manual checklist in [IPHONE-ACCEPTANCE-CHECKLIST.md](IPHONE-ACCEPTANCE-CHECKLIST.md); not completed by emulation.
- Physical iPhone Safari is **pending**; all iPhone-width evidence is Chromium or WebKit
  emulation at 390 × 844. Add-to-Home-Screen, physical safe areas and device FPS are unverified.
- No live NAS or deployment step was performed.

## Verification run

- `npm run check`: **572 unit tests / 31 files**, 100-level replay, audio pack and asset
  register pass; production build passes. Asset register **132 assets** (89 production).
- `tests/equipment-truss-handover.test.ts`: all 81 picture files/ids, 15 GLB show parts,
  six new cargo carriers, preservation of old cargo and absence of the Met draft.
- `tests/e2e/telehandler-side-job.spec.ts`: **4/4 passed** (Chromium + WebKit), including low
  reach blocked and touch/fork-view/restart. Screenshot: `.loadout-review/complete-telehandler-phone-result.jpg`.
- `tests/e2e/complete-handover-art.spec.ts`: Chromium + WebKit pass; verifies all 15 show-kit
  thumbnails load (including WebKit lazy-scroll rows), a followspot uses `kit:light-followspot`,
  and `box-2` uses the refreshed handover picture.
- `tests/e2e/complete-show-ready.spec.ts`: Chromium + WebKit pass; starts from hub, unloads all
  four loads, verifies 8 distinct LED cabinets and dolly remaining count 8→0, 22 placed + 10 props,
  logo + both beams, done state and replay returning to unload.
- `tests/e2e/complete-followspot-operator.spec.ts`: Chromium + WebKit pass; crew-menu entry,
  pointer/keyboard aim, fader/blackout/restore, closed spot until GO, 7 sequential cue windows
  (no overlaps), caption clears, debrief/best score, retry resets, exit returns Home.
- Previous pipe-drape, handover, kit-inventory and Truss Master browser tests passed before
  this branch; this pass did not alter their code paths. `npm run check` covers all their unit tests.
- Show-kit palette screenshots: `.loadout-review/complete-showkit-palette.png` (1280×800, 15 loaded PNGs) and `.loadout-review/complete-showkit-phone.png` (WebKit 390×844, checked for no horizontal overflow).

## Next-pass candidate

- Branch `feat/complete-handover-next-pass` (review build `11d83b7` is kept untouched).
- Version 2.4.0 handover candidate; preview on the same Wi-Fi: `http://192.168.1.167:4173/` (desktop `http://127.0.0.1:4173/`).
- Gaffer tests: Chromium and WebKit (intro clip/duration/caption, non-blocking controls, skip/retry, real Send dispatch) passed.
- Final regression: `npm run check` 572 unit tests / 31 files; production build; Chromium 9/9 across Show Ready, Followspot, Over the Barrier, Gaffer cinematics, dropside and pipe/drape. WebKit earlier pass for Show Ready, Followspot, telehandler and Gaffer cinematics.

## Code audit

See [CODE-AUDIT-2026-12-22.md](CODE-AUDIT-2026-12-22.md). Four findings were fixed after the c9f8607 snapshot (phone cinematic aspect, stale-modal guard, result-sheet overlap cleanup, Followspot arrow-key capture); optional Followspot volume/mute centralisation and a direct aspect assertion remain as noted risks.


## Final Crew Workshop pass (2.5.0)

See [FINAL-CREW-WORKSHOP.md](FINAL-CREW-WORKSHOP.md). Adds five Barrier Crew shifts, Cable Crew, LED Technician and 25 Jim Crew voices; supersedes the earlier single-queue Barrier Crew package. Physical iPhone remains pending.

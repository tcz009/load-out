# Research notes and decisions

**Research date:** 19 December 2026  
**Scope:** a desk study for LOAD OUT v1.0. It is not a formal playtest study. Sources are graded **read** (the page/document was opened), **reported** (listing or summary), or **tested** (measured in this project).

## 1. Verdict

The winning shape for LOAD OUT is a short, legible 3D packing turn with big tap targets, instant physical feedback, a visible star goal and a tiny amount of meta progression between shifts. It should feel like a casual puzzle game that happens to be about event crew work — not a forklift simulator.

The release therefore uses:

- Tap/select then drag a translucent ghost onto a snapped, supported cell.
- Rotate, tip, raise/lower preview, undo, rewind by tapping a placed item, hint and auto-suggest.
- One glanceable load counter and two honest meters: **Balance** and **Space**.
- A guaranteed three-star rule that is visible before the job starts.
- A short Gaffer reaction on every major beat; subtitles are always present and voice is optional.
- No ads, no energy, no currency, no pay-to-win. A phone call cannot stop a shift.

## 2. What the casual puzzle landscape suggests

| Observation | Evidence | Grade |
|---|---|---|
| Pack Master's attractive, colourful objects and confetti are praised even by critics; frequent ads and a difficulty plateau are the recurring complaints in a large review sample. | Apple App Store review page for Pack Master, accessed 19 Dec 2026: <https://apps.apple.com/us/app/pack-master/id1457690430?see-all=reviews&platform=iphone> | read |
| Pack Master's Google Play listing promises hundreds of levels, "cute" items, travel locations and offline play. | Google Play listing: <https://play.google.com/store/apps/details?id=com.dmg.packmaster> | reported |
| Pack Master reviews also describe accidental item deletion, hard-to-rearrange objects and repetitive later levels. | App Store review page above | read |
| Woodoku players describe a simple, untimed block-placement loop with time to think; reviews also criticise ad frequency, occasional slowness and battery use. | Google Play listing/reviews: <https://play.google.com/store/apps/details?id=com.tripledot.woodoku> | reported |
| A 2026 HCI study of commercial puzzle games lists Candy Crush Saga, Royal Match and Block Blast as examples of difficulty labels and personalised difficulty practice in free-to-play mobile puzzle games. | ACM abstract, "Seeing the Challenge: How Commercial Mobile Puzzle Games Visualize and Personalize Difficulty…", DOI 10.1145/3800965.3834315, 1 Nov 2026: <https://dl.acm.org/doi/10.1145/3800965.3834315> | reported |
| Block Blast's retention design is the subject of critical coverage connecting aggressive difficulty and ad pressure to revenue; those tactics are not required for a paid-upfront/no-ad puzzle loop to be compelling. | "Block Blast Exposed…" (2026), secondary source: <https://gameindustrylibrary.com/documents/block-blast-exposed-the-45m-dau-game-that-prices-you-before-you-even-play> (page returned 403 when fetched; search summary only) | reported |
| 3D sorting and stacking games make the object itself the reward: recognisable miniatures, bright colours and a big "everything fits" finish. | Survey of Pack Master, Goods Match 3D and 3D packing listings surfaced by the design search; see app-store listings and search result for "Goods Match 3D"/"Containers Sort 3D" | reported |

### Design decisions taken from that evidence

1. **One screen, one job.** No hub between a load and the next load. Next Shift is the primary button on the result card.
2. **Readable failure, fast recovery.** Invalid previews are red and explain themselves. Undo, hint, move-a-placed-piece and restart are free.
3. **Stars before the first tap.** The brief states the exact three goals; the result explains which were met.
4. **Surprise through mechanics, not locked instructions.** New kit appears on the shift that introduces it; fragile and tip-able items are labelled as such. The first level uses short contextual Gaffer subtitles instead of a long tutorial.
5. **No monetisation pressure.** There is no shop, timer currency, lives, energy, ad or loot box. Unlocks are deterministic star thresholds.
6. **Short content, with reasons to replay.** 100 career jobs, 98 Perfect Load bonus kits, 12 Nightmare shifts, three seeded festival routes, a date-seeded daily puzzle and an endless Truck Tetris queue.
7. **Accessibility is part of the brief.** Large buttons, text alternatives, keyboard controls, reduced motion, audio sliders, subtitles, and a family-friendly dialogue filter.

## 3. Technology choice

| Option | Finding | Decision |
|---|---|---|
| **Three.js + Vite + TypeScript** | Small, direct WebGL2 renderer; current package at time of writing: Three.js 0.187.0. Gives direct control over draw calls, shadows, procedural meshes, raycasting and Web Audio. Works on current Safari WebGL2. | **Chosen.** |
| Babylon.js | Larger engine surface and footprint than this project needs; strong features for physics/XR we would not use. | Ruled out. |
| Godot web export | Good editor, but Godot 4 web export is WebGL2-only for the Compatibility renderer; the official docs note Safari WebGL2 issues and recommend Chromium/Firefox. Extra WASM download and a second build tool are not justified for a small static puzzle. | Ruled out for v1. |
| PlayCanvas | Credible mobile-first engine; would add an editor/cloud workflow that does not fit a one-repository, static-app setup. | Not chosen. |
| General physics engine (Rapier/Ammo/Cannon) | The rules need deterministic cell snapping and exact "is this supported / over capacity?" answers. A rigid-body engine adds non-determinism, cost and tuning while the actual rule surface is small. | Ruled out. Custom deterministic AABB/grid rules instead. |

### Safari / iPhone evidence

- The project was tested in **Playwright WebKit** (Safari's engine family) and Chromium on a 390×844 touch viewport. Level 1 was played through drag, rotate, undo, pickup, hint and completion; save/restore and landscape layout were checked too. This is *not* a substitute for a physical iPhone test.
- Three.js r187 is the current package resolved by npm on the build date. A May 2026 compatibility review (read) records WebGL2 support on iOS Safari 15.1+ and notes that old iOS 17.0–17.0.3 context-loss issues were fixed in 17.1.1: <https://github.com/alevizio/globestudio/blob/24ffa572811741a8bfe06bea568d8d4508bdb649/docs/research/2026-05-mobile-safari-webgl.md>. That document is a secondary review, so this is graded **reported**; our own build/runtime check is **tested**.
- WebGL2 browser support reference: <https://caniuse.com/webgl2> (reported).
- Godot web-export constraints: <https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html> (read from search result).

**Mitigations built in:** a WebGL failure screen, no external fonts/images/APIs, pixels ratio cap, high/medium/low shadow profiles, adaptive auto-downgrade after sustained slow frames, no post-processing passes, shared vertex-coloured geometry, reused prototype models, cached environments, and a single opaque/transparent draw path.

## 4. Event equipment and vehicles

The game uses a **0.6 m conceptual cell** and deliberately coarse grids. The values below are sanity checks, not a load-planning tool.

| Item | Representative real-world figure | Source | LOAD OUT grid / weight |
|---|---|---|---|---|
| Steeldeck 8×4 | 2440 × 1220 mm, 180 mm overall height; one manufacturer lists 77 kg | <http://www.steeldeck.co.uk/wp-content/uploads/2023/05/STEELDECK_PRODUCTS.pdf> | 4×1×2 cells; 52 kg |
| Steeldeck 8×2 | 2440 × 610 mm; 48 kg | same PDF | 4×1×1; 27 kg |
| Transit L2H2 | cargo length 2750 mm, payload 900 kg (one representative model) | <https://fordglobalfleetsales.com/wp-content/uploads/2024/10/Transit-Refrigerated-Van-Product-Sheet.pdf> | 4×4×5 cells, 900 kg payload |
| 3.5 t Luton | load length 4090 mm, load height 2200 mm, payload about 933 kg (one listing) | <https://www.contractcars.com/ford-van-lease-deals/personal/transit/luton-350-l4-diesel-fwd-2-0-ecoblue-130ps-leader-luton-van-auto-8spd-dap/> | 4×4×7 cells, 1000 kg payload |
| Heras fence panel | 3455 × 2000 mm, about 26 kg for one continental product | <https://www.heras.pt/produtos-anti-climb.php> | 4×3×1 cells, 15 kg |
| Rigid classes | 7.5 t / 18 t / 44 t are represented with 3,000 / 8,000 / 24,000 kg payload budgets and larger cargo grids; body sizes vary widely by make and bodybuilder. | Design target; typical UK class ranges, not a single supplied spec sheet | [4,5,9], [5,5,11], [5,6,15] cells |

The full 29-item data set, including weights, top-load capacities, fragility and rotation laws, lives in [`src/game/equipment.ts`](../src/game/equipment.ts). Values are compressed for puzzle balance; for example, the 8×4 deck is deliberately lighter than the 77 kg trade figure. The intended use is a game, not a professional load plan.

**Sources searched:** Flint Staging catalogue <http://www.flints.co.uk/pdf/catalogue/staging.pdf>; Steeldeck product PDF above; Ford Transit PDF above; Luton listing above; Heras specification above. Dimensions and weights vary with supplier and model, so the game only claims that the shapes and names are recognisably in the right family.

## 5. Cockney Voice reuse investigation

**Finding:** the local Cockney Voice project already has a capable `/api/tts` endpoint (Text-to-speech), a local engine (port 7788) and a running Gateway (port 9461) with health and voice-list endpoints. It is not a drop-in browser dependency.

- `/api/tts` accepts `{text, voice_id}` and returns audio. Its README says POSTs require a same-origin `Sec-Fetch-Site`; the game would need a proxy or capture clips ahead of time.
- On 19 Dec 2026 the service reported version `1.161.85` and exposed a voice list (read-only `/api/health` and `/api/voices` checks succeeded over the tailnet). A name like “me”/Gaffer exists, but the game should not assume a stable voice id, quota, or API contract.
- Live wiring would make a single-player offline game depend on the NAS service, its tailnet binding and its quota/billing configuration. That is an unnecessary dependency for v1.

**v1.0 decision (superseded):** use the browser's built-in Web Speech API. It kept the app small and offline, but the device voice was wrong for the character. The owner asked for it to be changed.

**v1.1.0 implemented route:** pre-rendered the complete 139-line clean + cheeky catalogue using Cockney Voice's local Pocket clone `pocket:me` with persona `gaffer` on 19 Dec 2026. The Cockney Voice roster assigns the Gaffer character to the owner's `me` voice; its Pocket backup is the zero-marginal-cost local engine. The service version was `1.161.85`; 139/139 clips generated, 0 failed, 6.43 MB of source MP3; these were converted to 64 kbps mono AAC, **3.8 MB** in `public/audio/voice`. A spot-check transcription of the first line came back as “Right crew, load it, stack it, strap it, send it.” No paid ElevenLabs call was made and Cockney Voice is not a runtime dependency.

`GafferVoice` now maps the exact dialogue text to a baked clip (SHA-1 prefix filename) via `voice-clips.ts`; the clip bank is in the Workbox precache and works offline. Subtitles are always shown, the voice toggle and voice slider remain independent, and `tests/voice.test.ts` refuses a build when any line lacks a clip. Device `speechSynthesis` is no longer used. Human listening on a real phone is still unverified.

## 6. Ruled out

- **Ads / energy / pay-to-win.** They are not part of the brief and the Pack Master reviews show how much they can overshadow a good packing loop.
- **Always-online leaderboard or cloud save.** No need in v1; local saves are instant and private.
- **External font/CDN imports.** Removed to keep the PWA truly offline and CSP-friendly.
- **Generic grey simulator visuals.** The chosen look is a bright, chunky toy set: saturated colours, thick outlines, soft shadows, familiar shapes, and a cheeky Gaffer.
- **Full physics.** Snapping + support rules + load capacity + centre of gravity are more understandable and testable.
- **Copying another game's board, level layout, art or sound.** All level layouts, models, naming, writing, music and effects are original or procedurally generated for this project.

## 7. Next tested steps

1. Install on a real iPhone, add to Home Screen, verify safe-area insets, pinching, touch return, standby/resume, and 60 FPS on the oldest supported handset.
2. Ask a small group of event crew and casual players to play the first ten shifts; record where they hesitate or fail and adjust hint/auto-assist behaviour.
3. Listen to the bundled Pocket Gaffer clips on a real phone and compare against the cloud “me” voice before deciding whether the paid upgrade is worthwhile.
4. Revisit Three.js WebGPU renderer only when Safari 26+ share and TSL tooling justify removing the mature WebGL2 path.

## 8. Road-case handling and crew language (19 Dec 2026)

**Trigger:** the owner’s crew notes: large flat cases have wheels and are better flipped; heavy “flippers” go on the bottom; lighter “stackers” go above with wheels up; the smallest square cases stack only when flipped off their wheels; decks usually travel without legs fitted; truss length decides how it fits.

| Claim | Evidence found | Grade |
|---|---|---|
| Stacking hardware revolves around castor dishes | ROADINGER’s EU-made transport cases are “stapelbar – trotz Rollen” [stackable despite castors]; the castors sink into recesses on the case below when stacked. <https://www.steinigke.de/en/roadinger/> | read |
| Caster dishes are a real product feature | A supplier lists a recessed castor dish for wheels up to 100 mm, mounted on a case lid, and says a castor case can be stacked on top. <https://www.oktava.hr/index.php?route=product/product&tag=wheel&product_id=198> | read (truncated) |
| Wheeled cases may use a wheels-down caster-dish stack, while the owner’s crew flips flat cases wheels-up | Manufacturer pages describe wheels sinking into dishes; the owner describes the opposite house convention. Both are real practices; this pass uses the owner’s convention as a game rule and does not claim it is universal. | read + owner report |
| Steeldeck decks travel separately from their legs | Steeldeck’s product page: “To set up a Steeldeck® platform all you have to do is insert and secure the legs and stand the deck up”; platforms stack flat or on edge and legs can be stored in the stacks or leg racks. <https://steeldeck.com/product-information/> | read |
| Heavy items low, light items high | UNECE CTU Code packing guidance: “Do not stow heavy goods on top of light goods”; do not concentrate heavy cargo, keep the centre of gravity low. <https://wiki.unece.org/spaces/TransportSustainableCTUCode/pages/23101894/3.3+Packing> | reported |
| Truss size changes the truck plan fundamentally | TruckPacker compares 12×12 and 20.5×20.5 box truss: across a 100-inch trailer floor the small section gives 64 sticks per cross-section vs 20 for the larger — 3.2× the floor for the same run. 8-ft and 10-ft stock also differ. <https://www.truckpacker.com/newsletter/truss-decides-two-trucks-or-three> | read |
| “Handbags” is crew slang for small cases | An event-logistics load-planning post (Gabor Szalay, LinkedIn) says “Briefcases on top … the handbags as most crews call them.” <https://www.linkedin.com/posts/gaborszalay_eventlogistics-eventproduction-liveevents-activity-7489363228251197441-N4iU> | reported |
| “Flipper” and “stacker” as specific catalogue classes | Search did not establish these as manufacturer-standard terms. They are treated as crew shorthand (heavy bottom-layer cases; lighter cases on top), not claimed as industry taxonomy. | negative result |

### Design response (implemented on `gfx/crew-realism-pass`)

- Added a fourth `UpAxis` value (`3`) for a 180° flip and `rotation: 'flip'` for `flight_small`, `flight_medium`, `flight_large`, `flight_wheeled` and `cable_trunk`. Flip now cycles three poses: wheels-up (`3`), side (`0`), wheels-down locked (`1`).
- Height-aware auto-assist: a loose floor case is offered in the **side pose, long edge up, with the castor face toward the rear doors (yaw 3)**, while an upper-layer case is offered **wheels-up**. This follows the owner's correction and photo evidence: wheels-up is for the top; the base stays flat, wheels-down, brakes locked.
- Added a support rule: a wheeled case on its side or wheels-up is a top pose and cannot have a load placed on it. A wheeled base must be flat, wheels-down locked (`1`) before anything goes above it. The `canPlace` refusal says which pose is needed.
- Normalized stored hint poses: 100 top-layer wheeled cases to wheels-up, 59 loose floor cases to the side pose where the footprint was unchanged, 251 load-bearing bases left wheels-down. 42 of the 59 floor cases were yawed to 3 so castors face the rear doors; 17 flight-large cases could not turn at the same footprint. 27 floor cases stay flat where a side footprint would not fit the layout. All 100 levels remain valid and hint-solvable.
- Gave the three other flight-case models castors so the orientation change is visible in 3D.
- Added **Crew know-how** to the Help sheet: heavy flippers low, lighter stackers and handbags (small cases) high, the three wheeled-case poses, decks travelling bare with legs separate, and truss length deciding the fit.
- Followed up in v1.4: crew-role tags for handbags, stackers, flippers and padded speakers, a tidy-stack cue, and bare-deck correction (legless models, Flip poses, lighter Alideck variants).

**Correction note:** an earlier pass incorrectly made wheels-up the default for every castor case. The owner clarified that wheels-up is for the top case, the base is wheels-down and locked, and a loose floor case is usually tipped long-edge-up with wheels facing out. The rules, defaults and stored hints above reflect that corrected rule.


## 9. Crew roles and tidy-stack cue (20 Dec 2026)

The owner's crew language is now surfaced directly in briefs and Help: **Handbag** (small flight case), **Stacker** (medium flight case), **Flipper** (large/wheeled cases, cable trunk), **Padded speaker** (PA speaker/subwoofer), **Bare deck**, **Truss** and **Loose legs**. These are crew shorthand labels, not manufacturer taxonomy; no new equipment types or level data were added.

The heavy-low / stacker-high rule was already in the Help copy from §8. A proposed strict score was rejected after a measurement: applying "each stacked piece no heavier than the average kit below it" to the 100 stored official solutions gives an average of **57%** and only 24 levels at 100% (12 at 0%). Making that a star gate would invalidate many legitimate solutions. Instead `CargoState.stackSense()` is shown as a live **TIDY %** in the manifest line, is explained in Help and the result banner, and adds a positive `tidyBonus` (up to 120 points) to the result score. Stars and pass rules remain unchanged.


## 10. Bare decks, deck flip and Alideck (20 Dec 2026)

The owner corrected v1.3's deck handling: decks have **no attached legs**, come in different sizes and materials (**Steeldeck** and **Alideck/Ali deck**), can be flipped different ways, and steel is a lot heavier than aluminium. The v1.4 pass removed the Steeldeck model's under-frame legs, feet and leg blocks; deck legs remain the separate `deck_legs_short` / `deck_legs_long` kit. All eight decks now allow Flat (default), Upside down and On edge through Flip.

Weight evidence: Steeldeck Inc says a 4′×8′ Steeldeck platform weighs about 150 lb (68 kg) and its frame is about half the deck weight [Steeldeck product information](https://steeldeck.com/product-information/). SICO lists an aircraft-aluminium 4′×4′ deck at 70 lb (32 kg) [SICO TechLite sheet](https://www.sicoinc.com/wp-content/uploads/2023/10/TechLite-InfoSheet-R1-WEB.pdf), and Wenger lists aluminium StageTek 4′×8′ at 85 lb (39 kg) / 4′×4′ at 72 lb (33 kg) [Wenger StageTek PDF](https://www.wengercorp.com/Lit/Wenger_StageTek%20Outdoor%20Staging%20Systems_PS.pdf). These are different product families, so the game values are illustrative, not a manufacturer spec.

Implemented game weights: Steeldeck 4×2 14, 4×4 28, 8×2 27, 8×4 52 kg; Alideck 4×2 8, 4×4 17, 8×2 16, 8×4 31 kg (steel ~1.65–1.75× heavier). The steel weights were kept because they are the validated ladder's values: simulations showed even a 5% increase breaks stored top-load constraints in 10 placements; Alideck variants were introduced by a deterministic one-piece substitution at L022 (4×4), L031 (4×2), L045 (8×4) and L055 (8×2), leaving same-size Steeldeck in each manifest. Validation after the migration: 100 levels, 2,635 required placements, 98 bonus kits, 33/33 equipment coverage.

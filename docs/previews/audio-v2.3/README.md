# Audio v2.3 — subtitle visual inspection + audio polish evidence

Captured on Chromium against the v2.3 built preview at 390×844 and 320×568 (portrait). Every screenshot shows a real Gaffer 100 cue delivered through the live subtitle layer; the caption is frozen immediately before the screenshot (screenshots of the WebGL overlays can take longer than a 3 s cue) while the geometry/text/font measurements were read from the live, unfrozen layer first.

## Screenshots

- 390×844: `390-{home,settings,career,crew,game,showroom,forklift,truss}.png`
- 320×568: `320-{home,settings,career,crew,game,showroom,forklift,truss}.png`
- Raw measurements: `_layout-report.json`; complete 100-cue audit: `cue-audit.md`.

## Layout result (after v2.3 CSS fixes)

| screen | viewport | subtitle box | inside viewport | overflow | font | overlap with protected chrome |
|---|---|---|---|---|---|---|
| settings | 390×844 | 324×53 | inside | none | 13.65px | none |
| home | 390×844 | 349×53 | inside | none | 13.65px | none |
| career | 390×844 | 335×53 | inside | none | 13.65px | none |
| crew | 390×844 | 308×53 | inside | none | 13.65px | none |
| game | 390×844 | 314×70 | inside | none | 13.65px | none |
| showroom | 390×844 | 252×53 | inside | none | 13.65px | none |
| forklift | 390×844 | 328×53 | inside | none | 13.65px | none |
| truss | 390×844 | 316×53 | inside | none | 13.65px | #tm-gaffer |
| settings | 320×568 | 294×69 | inside | none | 13px | none |
| home | 320×568 | 294×69 | inside | none | 13px | none |
| career | 320×568 | 294×69 | inside | none | 13px | none |
| crew | 320×568 | 294×69 | inside | none | 13px | none |
| game | 320×568 | 244×69 | inside | none | 13px | none |
| showroom | 320×568 | 242×52 | inside | none | 13px | none |
| forklift | 320×568 | 294×69 | inside | none | 13px | none |
| truss | 320×568 | 246×69 | inside | none | 13px | #tm-gaffer |

Protected chrome checked per screen: menu screens — `.menu-top`, `.bottom-nav`; game — `#hud`, `#dock`, `.stage-tools`; showroom — `.vs-topbar`, `.vs-top-actions`; forklift — `.ff-gamebar`, `.ff-timer`, `.ff-objective`, `.ff-controls`, `.ff-caption`, `.ff-action-dock`; truss — `.tm-topbar`, `.tm-hud-top`, `.tm-toolbar`, `.tm-palette`, `#tm-gaffer`.

The only non-zero overlap is Truss `#tm-gaffer` (a 23×14 empty legacy badge, 322 px²) — no text is shown there; the legacy Truss bubble is only used by the static fallback line. All real controls, top bars, the palette, dock and HUD are clear.

### Placement rules implemented in `src/style.css`

- **Home / settings / career / crew**: bottom-centre, 78 px above the safe-area bottom (10 px above the bottom nav) — never over the brand bar or page headings.
- **Game**: 10 px above the dock, using `--dock-h` set in `layoutStage`; centre shifted 22 px left and max-width `100vw − 76px` so it clears the right-hand camera tools at 320 px. Landscape uses a top strip under the HUD.
- **Forklift Frenzy**: uses the existing caption slot above the controls (300 px bottom; 267 px at max-height 680). The emptied legacy `.ff-caption` bar is now hidden while it has no static guidance.
- **Truss Master**: below the HUD chips (`top + 88px`), in the free canvas area left of the toolbar (8 px left gutter, 66 px reserved right).
- **Vehicle Asset Studio**: below the top bar and vehicle header card (`top + 124px`) over the stage.
- Text: `clamp(13px, 3.5vw, 16px)`, line-height 1.3, dark 95% bubble with yellow border, `aria-live=polite`, `pointer-events:none`, z-index 1700 (above showroom 1600).

### Bug found while inspecting: fallback timer hid live captions

Under load (or slow audio start/first-frame hitch) the SubtitleLayer safety timer (`seconds + 1s`) fired while the engine still reported the same cue playing, clearing a caption mid-speech. Fixed: the fallback timer now checks `stillActive()` (the app passes `voiceDelivery === delivery`) and re-arms for up to 25 s extra; the engine speech-listener `null` remains the authoritative end/error/interrupt signal. This was the cause of intermittent missing captions on the Forklift/Game captures.

## Review fixes (v2.3 follow-up, independent review)

- **Banter starvation fixed.** Previously `recentOptionalEvents` (last 6 within 5 min) + `banterPoolForContext` removed every line; a normal indoor/day warehouse has only the 5 always-lines, so after 5 cues the pool was empty and the Gaffer went silent for ~4 minutes. `banterPoolForContext` now has a pressure valve: when the fresh-filtered pool is empty it excludes only the newest 1–2 lines (`BANTER_RELAX_EXCLUDE = 2`) and lets the director's 90 s per-cue cooldown, priority and no-same-optional rules arbitrate. App and Forklift both call the helper, so both get the fix. A multi-minute simulation test (real `createGafferDirector` + `GAFFER_CUES`, 3 min chatty and 3 min normal, plain indoor/day warehouse, with the app's retry logic) now runs: chatty delivers 10 cues with max gap 33 s (the one cooldown wrap; all others ~15 s), normal 5 cues at 38 s gaps, zero back-to-back, zero repeats inside 90 s. Before the fix the 6th chatty cue never arrived inside the window.
- **Audit reachability corrected (90 triggered / 10 unused).** `tutorial.weight` and `mistake.overweight` require a total kit weight above the vehicle payload, but across all 124 levels the maximum allowed kit is 53.3% of payload (tutorial L001 = 64 kg on a 900 kg Transit) → both marked **unused** with concrete reasons instead of claimed as triggered. `mistake.close` now uses a relative near-miss window (`isNearBalanceMiss`, `BALANCE_CLOSE_MARGIN = 8` points below `balanceMin`); the old fixed `balance >= 70` only overlapped the two 75-floor bonus levels (all other floors are 25–65), the new window is non-empty on every level (e.g. 57–65 on the common 65 floor). `secret.spurs` was unreachable twice over: the old 85% volume gate can never be met (measured max 73% required-only, 82% with bonus kit) and priority-1 lost to tier-4 `reward.finish`. It now gets an **exclusive** tight-load slot at `afterStateChange` when the required kit is complete and `volumePct >= 70` (`tightLoadSecretCue`, family-friendly off; core still filters secret cues); measured reachable on 8 career levels required-only and 29 with bonus kit. It is no longer pushed into the result pool.
- Audit test now checks reachability/arbitration as well as literal presence: real level data for payload headroom, computed achievable `volumePct` from stored solutions, `balanceMin` window math, the exclusive `tightLoadSecretCue` pure gate, and that the app no longer wires `secret.spurs` beside reward cues. `npx vitest run tests/audio-wiring.test.ts`: 37/37.

## Verification (Chromium, built preview; WebKit left to the lead quiet-window suite)

- `npx tsc --noEmit`: clean.
- `npx vitest run`: 533/533 pass (audio-wiring 37 including the 100-cue audit + scheduler simulation + reachability, audio-core 81).
- `tests/e2e/audio.spec.ts` on Chromium: all **13/13** pass in three batches (2.1 m + 1.7 m + 1.1 m + 2.3 m + 40.7 s), covering settings/mute, music cues, voice caption+mouse+reaction, subtitles off, banter frequency, castor movement-only, banter scheduler, career yard SFX, forklift audio, truss audio, UI lifecycle/visibility, missing/corrupt packs, invalid cue fallback.
- WebKit audio E2E: not run by me in this pass (gaffer agent separately confirmed the 2 Gaffer subtitle/lip-sync tests pass on both browsers with GPU args).

## v2.3 findings to fold into docs/AUDIO-INTEGRATION.md (docs not edited by me)

- Castor loop: no longer starts on selection; rolls only while the ghost cell actually changes (pointer drag or arrow-key nudges), rate follows pointer speed, stops after 220 ms stationary, on release/cancel/placement/pause/exit. New browser test `castor loop: only while a wheeled case is actually rolling` reads the durable loop log + post-hold inactive state.
- Banter: the 16 s quantised tick is gone. First slot is paced 20 s normal / 8 s chatty; subsequent attempts become due at the mode gap after the last optional ENDS (35 s normal / 12 s chatty + 0.45 s safety) and never before `audio.getBanterSchedule().nextJokeAt`; pool is context-gated (lunch 11–14, weather outdoor/rain/dusk/night, cables when cable/PA kit present, curry evening/night) and filtered by recent optional history (5 min window, last 6) with the no-starvation relax fallback (newest 1–2 excluded when needed), plus the director cooldown/priority/no-repeat rules. Settings hints updated. Multi-minute simulation test added.
- 100-cue audit: `src/ui/cue-audit.ts` + generated `cue-audit.md`. **90 triggered, 10 intentionally unused**: telehandler.start/reach/target/return (future:true, unplayable), truck.curtain (no curtain career truck), truck.wheels (no wheel-arch model), mistake.overhang (no overhang rule), mistake.overweight + tutorial.weight (no level can exceed its payload — max 53.3% of payload), secret.vince (no Vince context). The audit test fails on any missing/extra row, any triggered row without a source literal, any unused row without a reason, and now also checks payload/volume/balance reachability and the exclusive `secret.spurs` arbitration.
- Yard fallbacks: `YARD_FALLBACK_SFX` in audio-mapping supplies synth SfxName fallbacks for dedicated calls (latch→click, spigot→tip, pin→click, tail/lift→tailLift/drop/tip, tyre squeak→invalid, reverse beep→tick, forks→pickup/place). Forklift engine/mast loops and career castor/tail/roller loops use explicit-fallback-free `startYardLoop` so the core procedural synth loop takes over on failure; horns use `fallback:'horn'`; ratchet/strap keeps core mapping.
- Voice/content fallback: unknown cue ids are filtered before `requestVoice` and logged as `cue-invalid`; a throw from the cue API is caught, logged `cue-error`, and a required opening cue falls back to its manifest caption in the legacy bubble (`cue-fallback`); with missing/corrupt packs the core fallback chain (legacy voice/text-only) plays, then caption clears (E2E asserts `voice.fallbacks>=1`, `voice.errors>=1`, subtitle hidden, mouth closed, no pageerrors).
- UI interruption: hide → context suspend, voice interrupted, subtitle/mouth cleared, pause sheet, bay loops/ambience stopped, duck released; return → context resumes, no duck/caption, pause remains; resume → exactly one idle loop + ambience return, music continues. Forklift overlay hide/return resumes context with loops/ambience intact.
- SFX unused list unchanged from v2.2 (12) except fallbacks added; see docs/AUDIO-INTEGRATION.md table (still accurate).

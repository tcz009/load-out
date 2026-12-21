# LOAD OUT v2.2.0 — audio integration report

**Status:** delivered and browser-verified on Chromium + WebKit; **physical iPhone Safari, battery/thermal/sustained play are not verified**.
**Release:** v2.2.0, on top of the committed v2.1.0 Fleet v1.1 vehicle work.
**Sources:** owner-supplied `Gaffer-100-MP3.zip`, `LOAD-OUT-Yard-Mobile.zip` and `LOAD-OUT-Music-Mobile.zip` (20 December 2026). Hashes, counts and per-file lists: [AUDIO-PACKS.md](AUDIO-PACKS.md) and `public/audio/audio-manifest.json`.
**Honest scope:** these are original synthesised/stylised audio assets, not field recordings; vehicle and rig behaviour remains entertainment-only.

## 1. What is integrated

| Pack | Delivered | Wired to the game | Honest unused |
|---|---|---|---|
| The Gaffer 100 (2 performances per line) | 100 cues / 200 MP3 takes / 7.4 MB | **92 / 100 cues** wired to real state-gated triggers (reviewer-found priority ties fixed: shape-specific truss, forklift.clean and mistake.retry are now selected by exclusive state-true pools) | **8**: `truck.curtain` (no curtain-side career truck), `truck.wheels` (load bed has no wheel arches), `mistake.overhang` (no overhang rule), `telehandler.start/reach/target/return` (telehandler is still `future: true`, no playable level), `secret.vince` (no Vince/loading-bay context) |
| The Yard — Sound library 01 | 64 sounds (24 loops, 40 one-shots) / 11 MB | **52 / 64** wired to real events | **12**: `machine.artic_pull` (career artic is parked; idle plays), `machine.boom_extend`, `machine.boom_retract`, `machine.crane_slew`, `machine.winch`, `machine.stabiliser` (telehandler/crane mechanics not playable); `kit.castors_rough`, `kit.cable_reel`, `kit.pallet_jack`, `kit.chain_run`, `kit.strap_pull` (ratchet covers securing), `kit.tape_rip` |
| Night Shift soundtrack (mobile AAC) | 3 stereo loops / 4.1 MB | **3 / 3** cues: `menu`, `loading`, `timed` | none |

All 267 audio files (200 Gaffer takes, 64 Yard sounds, 3 music tracks) are copied under `public/audio/packs/`; the asset manifest/register validates every file. Old Gaffer clips (`public/audio/voice/`), old Suno tracks and the procedural synth remain in the build as fallbacks. **No old track/file was deleted.**

### Gaffer dialogue — how it works

- `src/game/audio-director.ts` implements the supplied `banter.mjs` rules: per-cue `cooldownSec`, priority ranking, optional/required classification, no same optional twice in a row, A/B take alternation, secret five-minute cooldown, optional gap **35 s normal / 12 s chatty**, quiet excludes optional, off disables all; `force` exists only for urgent cues and still respects off/quiet.
- `AudioEngine.requestVoice(eligible, {mode, force, familyFriendly})` is the single voice gate. It returns a `VoiceDelivery` only if the current cue set/state allows it; the **actual audio `ended`/error/interruption event** releases the voice lock, so two lines cannot overlap. `voiceEnabled=false` + subtitles on gives text-only captions; both off returns null without consuming director state.
- `src/ui/audio-mapping.ts` contains the state-gated eligibility lists: tutorial coach chain, shift starts by mode/truck, placement/undo/zoom/balance/weight/plan/hint prompts, truck tips, 14/15 mistakes, truss feedback (all 15), forklift feedback (11/15), all rewards, pause/general banter, contextual secrets. See comments beside each array for the guard. **No trigger fires on an unsupported state**; e.g. `truck.start` only for the Transit, `truss.arch` only on an arch blueprint, placement hints only when that orientation would be legal.
- Optional **subtitles**: one app-level `aria-live="polite"` overlay (`src/ui/subtitles.ts`, `#gaffer-subtitle`) above career, Forklift and Truss overlays. With subtitles off, spoken captions are hidden while essential non-dialogue guidance/toasts remain. Default is on.
- **Mouth + expression sync**: `setSpeechListener` drives `SceneController.gafferSay(seconds)` / `gafferReact(name)` on delivery, and `stopSay()` on end/error/interrupt. Reactions are selected from the cue category/event (cheer, nod, point, shrug, wave). Forklift/Truss have no 3D Gaffer model, so they get captions/ducking but no 3D lip motion.
- **One duck holder**, never two: music lowers by **−9 dB** and Yard loops/ambience by **−6 dB** during audible speech; one-shots and voice itself are not ducked. The legacy `GafferVoice` path goes through the same holder.

### Yard effects — how they are wired

- **Venue ambience (all 8 beds)**: `warehouse→venue.warehouse`, `london_street→venue.london_street`, `exhibition→venue.loading_bay`, `arena→venue.arena`, `stadium→venue.arena`, `festival→venue.festival`, `backstage→venue.backstage`, `night_shift→venue.night_yard`, `muddy_field→venue.festival` (rain), `christmas→venue.backstage` (rain); `venue.rain_on_roof` is the quiet second layer for those rainy locations or rainy weather. Forklift environments and Truss themes also map to a bed. Outgoing bed fades ~1 s.
- **Machinery**: Forklift diesel/electric idle + pull layers, electric drive, mast up/down, hydraulic release, lift stop, forks in/out on real pickup/release, reverse beep every 0.85 s only while reversing, horn, tyre squeak/air brake, stabilisers where applicable; career engine idle/pull for the vehicle, tail-lift loop + lift stop, door mechanisms (barn/sliding/roller-shutter/curtain), horns, air brake, wheel motion. Loop `setRate` follows speed gently; loops stop on pause, hub, exit and scene teardown.
- **Equipment impacts (strength × type)**: type-specific families for `flight_case`, `steeldeck`, `truss`, `barrier`, `pallet`, `rubber_ramp`, `speaker`, `cable_trunk`, two variants alternating `_1/_2`, volume scaled by drop strength/weight/fragility, 150 ms duplicate-contact ignore. Castor loops (`kit.castors_smooth`) run while a wheeled case is selected/handled and stop on placement; `kit.ratchet` on securing, `kit.butterfly_latch` on closing, `kit.spigot` + `kit.truss_pin` only after a validated Truss connection; doors, velcro and curtain cues by truck.
- **Lazy on demand**: only the current venue, machine and actually played clips are fetched/decoded. Yard LRU is capped at 24 buffers; `releaseYardBuffer`/`stopAllYard({release:true})` free them. **Fallback scope:** legacy `play(SfxName)` calls try a mapped Yard sample then fall back to the synth only on failure; dedicated Yard one-shots/loops without a synth equivalent (e.g. engine loops, lift_stop, air_brake, latches) stay silent if their file is missing. New Gaffer takes have no per-line legacy clip mapping — the old voice pack still serves static `say()` lines; a failed new take clears its caption without speaking an old unrelated line. Releasing Yard buffers on scene exit also clears the failed-load set so a transient failure retries next scene (fixed after review). See `docs/AUDIO-PERFORMANCE.md` for the measured request count (7 unique files / ~4.4 MB on cold Home → first career opening, instead of all 267 files / 23 MB).

### Music — primary and fallback

| Game context | Cue | Track | BPM / genre |
|---|---|---|---|
| Home, settings, menus, Vehicle Asset Studio, Truss hub/studio, Forklift garage/hub | `menu` | `menu.m4a` — Tea Break Shuffle | 134 UK garage |
| Standard loading challenges (career, non-timed Truss build) | `loading` | `loading.m4a` — Castor Groove | 112 funky breaks |
| Timed challenges (Against the Clock, Get Out, timed Truss modes, time-pressured modes) | `timed` | `timed.m4a` — Last Wagon Out | 174 drum & bass |

- Primary = supplied AAC files with manifest `loopEnd` trim (57.313 / 68.571 / 44.138 s) for seamless whole-bar loops. One logical player; the outgoing and incoming source crossfade for ~0.48 s, then the old source stops and disconnects (never two logical players; guards prevent stale decode winning).
- Fallback chain: **pack cue → recorded legacy Suno track (old loading mix/lovely theme) → procedural synth**. Missing/corrupt new music never breaks the game or leaves silence. Old `saturday-morning-swagger` stays in the build as a legacy asset but is no longer the primary menu/garage cue.
- Only the current cue is fetched/decoded; LRU keeps at most 3 decoded track buffers by default. Track switching is request-token guarded so a late decode cannot overwrite the latest scene cue.

## 2. Settings and persistence

`loadout.save.v1` is unchanged; `normaliseSave()` expands old saves with defaults and clamps new values. Settings -> Sound now exposes exactly:

| Setting | Type/default | Behaviour |
|---|---|---|
| Master volume | 0–100, **1.0** | multiplies every bus |
| Music volume | **0.34** | menu/loading/timed score |
| Machinery & effects volume | **0.75** (`sfxVolume`, legacy-compatible key) | Yard one-shots/loops and synth SFX |
| Environmental volume | **0.65** (`ambienceVolume`) | venue/rain beds |
| Gaffer voice volume | **0.85** | new pack voice and legacy voice fallback |
| Banter frequency | `off / quiet / normal / chatty`, default **normal** | optional-line gating; normal 35 s / chatty 12 s; off suppresses dialogue |
| Subtitles | default **on** | spoken captions only; UI instructions remain |
| Mute all | default **off** | silences all buses while preserving every slider value |

Existing Voiceovers, Family-friendly, Haptics, Reduce motion and Graphics controls are retained. All changes persist immediately. Family-friendly hides the five `secret` cues; no explicit mature flags exist in the pack. `masterVolume × busVolume`, mute-all and the −9/−6 dB ducks are computed in one pure settings module (unit-tested).

## 3. Lifecycle, interruption and performance

- **One shared unlocked AudioContext**, created only on the first real gesture. Before any gesture: no AudioContext, no pack requests. Unlock is idempotent; all pack/synth/voice paths route through the game's buses (no second context, no external speech service).
- **Backgrounding:** `visibilitychange`/`pageshow` suspend the context (freezing any in-flight one-shot tails, music and loops) and interrupt voice; on return the context resumes and music/ambience/loops return without duplicates. Lock-screen behaviour is verified in Chromium/WebKit emulation. Real phone interruption/phone-call/headphone routing is **unverified**.
- **Scene handover:** music/policy and ambience switch on screen/mode changes; outgoing music crossfades, venue bed fades ~1 s; pause/hub/exit stop loops and release scene buffers. Repeated open/close cycles and stale async load guards are unit-tested. `AudioEngine.dispose()`/`stopAllYard()` free all sources, gains and buffers.
- **PWA/cache:** the 23 MB audio packs are **excluded from install-time precache** (precache remains 215 entries / ~13.16 MB). A versioned on-demand CacheFirst runtime cache (`loadout-audio-packs-v1`, path `/audio/packs/**`) stores only what is actually played. Old voice/music stay precached as fallbacks. No preload of all 200 takes or the whole score.
- **Bundle:** main JS grows from ~1.50 MB to ~1.65 MB raw (audio manifests/mapping/director/yard controller); showroom/truss lazy chunks unchanged except Truss ~+3 KB. No new runtime dependencies.
- **Memory:** in the headless Chromium cold-to-first-shift run, JS heap was flat at **35.6 MB** before and after the shift, decoded Yard buffers = 2, active loops back to **0** and ambience `null` after returning Home. These are headless-memory figures, not iPhone budgets.

Detailed methods, raw values and limitations: [AUDIO-PERFORMANCE.md](AUDIO-PERFORMANCE.md).

## 4. Verification summary

- **`npm run check`: PASS** — version 2.2.0; typecheck; **350/350 unit tests in 18 files**; 100 levels / 2,635 placements replay; **audio:check** (100 cues / 200 takes / 64 sounds / 3 tracks / 267 files); assets:check (120 assets, 3 generated files).
  - New `tests/audio-core.test.ts`: 62 tests (manifest/file integrity, director cooldown/priority/optional/alternation/no-overlap, gain math incl. mute/master/duck, loop trim, lazy music fallback plan, mocked-WebAudio engine: music, voice lock, Yard one-shots/loops/ambience, visibility/resume, stale load, dispose, legacy fallback).
  - New `tests/audio-wiring.test.ts`: 23 tests (mode→music policy, all 10 locations mapped to real beds, rain layer, equipment→impact families, strength scaling, vehicle engines/horns/doors, truss arch/square/cross classification, banter eligibility/secrets, reaction selection, save migration/clamping).
  - Existing save/voice/asset/fleet/showroom/truss suites continue to pass unchanged.
- **Audio E2E, Chromium: 9/9 passed (5.7 min)** — full mixer persistence + mute, menu→loading→timed→menu loops, Gaffer subtitle+mouth+reaction and overlap lock, subtitles-off text/voice behaviour, banter quiet/off/normal, career yard audio, Forklift yard audio, Truss spigot/pin + reward, missing-pack fallbacks.
- **Audio E2E, WebKit: 9/9 passed (1.6 min)** — after replacing immediate async Yard counter reads with bounded polling (the only WebKit-only race).
- **Legacy music specs updated and passing:** `shift-music.spec.ts` both Chromium/WebKit, platform Night Shift/lock/synth fallback in Chromium and WebKit, `forklift-frenzy.spec.ts` Chromium. (The full 122-test Chromium+WebKit gate is the release CI gate.)
- **Real Chromium audio smoke:** menu pack started after first click; loading switch in career; tutorial.open played via new Gaffer pack with duck; `venue.warehouse` + `machine.diesel_idle` decoded; gain returns; hide suspends; visible resumes. No pageerrors/console errors in the measured run.
- **Supplier check:** `node /tmp/loadout-audio-v1/gaffer/check.mjs` → `100 cues, 200 paths, cooldowns, priority, modes and alternation passed`.

## 4a. Independent review and fixes

An independent reviewer (no Critical/blocker) flagged: unreachable cues under priority ties, banter-Off hint/legacy mismatch, overclaimed fallback scope, and a transient Yard failure staying poisoned. Fixes on this branch: exclusive result/retry cue helpers + tests; Off hint now says no Gaffer dialogue at all and legacy voice paths respect it; docs corrected to the real fallback scope; `stopAllYard({release:true})` on leaving a shift clears failed loads so they retry. Optional notes kept honest: subtitle overlap offset not visually audited, scheduler quantises attempts to the tick, castor loop runs while a wheeled item is selected (not only while moving), and 34 pre-existing untracked duplicate “ 2” files remain outside git (CI builds from the clean repo). None is a release blocker.

## 5. Remaining gaps / what is not claimed

1. **Unused supplied assets:** the 20 cues/sounds listed at the top (8 cues, 12 sounds) have no truthful gameplay trigger today. Telehandler/crane-only sounds await playable mechanics; curtain-side trucks, overhang rule, wheel-arch/load-bay collision, and a Vince story beat do not exist in current gameplay. They remain in the packs for a future mechanic, not faked.
2. **Not device-verified:** physical iPhone Safari, iOS silent switch, phone-call/route-change interruptions, headphone routing, haptics timing, battery/thermal and long-session audio memory are unverified. All browser results are Chromium/WebKit emulation on this Mac. No claim of 60 FPS on physical hardware or "battery safe" is made.
3. **AAC seamless loop:** loopEnd trims encoder padding and the game loops by manifest values; first/second repeat seam quality and any Safari gap were checked logically/emulated, not auditioned on a real iPhone. PCM masters are not shipped in the mobile build (the supplied mobile edition is AAC); if a target browser seams audibly, add the supplied WAV loop master.
4. **Audio quality not subjectively judged:** files were integrity/duration checked and player state verified; no listening panel or phone-speaker/headphone tuning was done. Source gains are starting values and may need phone tuning.
5. **Mouth animation** is driven for the exact cue duration via the speaker's start/end listener plus 0.35 s reaction decay; mouth shapes are not phoneme/lip-sync aligned to individual words. Expressions are category-based, not generated per sentence.
6. **Family-friendly** in the supplied pack has no explicit content rating; the five `secret.*` lines are hidden in family-friendly mode by category. Other cheeky banter remains (consistent with the prior game tone).
7. **No paid/external voice** is used at runtime. Integration does not call any speech service; all dialogue is local MP3 playback.
8. **Fleet v2.1 carry-over remains: physical iPhone and full real-device FPS/thermal checks unverified; vehicle GLB performance baseline is not a 60 FPS proof.** The audio release does not invalidate the Fleet checkpoint; both are included on this branch.

## 6. Evidence locations

- `docs/AUDIO-PACKS.md` — generated pack register (every cue, sound, track; hashes/counts); `public/audio/audio-manifest.json`.
- `docs/AUDIO-PERFORMANCE.md` — audio loading/latency/memory measurements.
- `docs/audio-packs/{gaffer,yard,music}-README.md` — supplied handover READMEs retained.
- `.qa/audio-*.log`, `.qa/audio-perf-lead.json`, `.qa/audio-check-lead.log` — logs from this run.
- Code: `src/game/audio.ts`, `audio-director.ts`, `audio-music.ts`, `audio-yard.ts`, `audio-settings.ts`, `audio-preferences.ts`, `audio-data/*.json`; wiring: `src/ui/audio-mapping.ts`, `src/ui/subtitles.ts`, `src/ui/app.ts`, `src/truss/truss-master.ts`, `src/forklift/forklift-frenzy.ts`, `src/render/gaffer-model.ts`, `src/render/scene-controller.ts`.

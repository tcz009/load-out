# LOAD OUT v2.3 — audio & Gaffer integration report

**Status:** delivered and browser-verified on Chromium + WebKit; **physical iPhone Safari, listening judgement, battery/thermal and sustained real-device play are not verified**.
**Release:** v2.3.0 final polish on top of v2.2.0 audio and v2.1.0 Fleet v1.1.
**Sources:** owner-supplied `Gaffer-100-MP3.zip`, `LOAD-OUT-Yard-Mobile.zip`, `LOAD-OUT-Music-Mobile.zip` (20 December 2026). Hashes/counts: [AUDIO-PACKS.md](AUDIO-PACKS.md), `public/audio/audio-manifest.json`.

## 1. What is integrated

| Pack | Delivered | Wired to the game | Honest unused |
|---|---|---|---|
| The Gaffer 100 (2 performances per line) | 100 cues / 200 MP3 takes / 7.4 MB | **90 / 100 cues** reachable via state-gated triggers (fully audited; see below) | **10**: `truck.curtain`, `truck.wheels`, `mistake.overhang`, `telehandler.start/reach/target/return`, `secret.vince`, **`tutorial.weight`**, **`mistake.overweight`** |
| The Yard — Sound library 01 | 64 sounds (24 loops, 40 one-shots) / 11 MB | **52 / 64** wired to real events | **12**: `machine.artic_pull`, `machine.boom_extend`, `machine.boom_retract`, `machine.crane_slew`, `machine.winch`, `machine.stabiliser` (no playable telehandler/crane; artic parked); `kit.castors_rough`, `kit.cable_reel`, `kit.pallet_jack`, `kit.chain_run`, `kit.strap_pull` (ratchet covers securing), `kit.tape_rip` |
| Night Shift soundtrack (mobile AAC) | 3 stereo loops / 4.1 MB | **3 / 3** cues: `menu`, `loading`, `timed` | none |

All 267 audio files are under `public/audio/packs/`; pack manifest and register validate every file. Old Gaffer clips, old Suno tracks and the procedural synth remain in the build as fallbacks. No old file was deleted.

### 1.1 The 100-cue audit

Every manifest event is accounted for in [`src/ui/cue-audit.ts`](../src/ui/cue-audit.ts) and the readable table [`docs/previews/audio-v2.3/cue-audit.md`](previews/audio-v2.3/cue-audit.md): **90 triggered, 10 unused**. The audit test no longer accepts a mere event literal — it checks the reachability conditions for the newly wired rows and source arbitration:

- `tutorial.weight` and `mistake.overweight` were previously miscounted. Measured across all 124 career/nightmare/festival levels, the maximum allowed kit (required + optional) is **53.3% of payload** (L001 = 64 kg vs 900 kg). No over-payload state exists, so both are honestly unused.
- `mistake.close` used a fixed `balance >= 70` gate while the largest level `balanceMin` is 65. It now uses `isNearBalanceMiss(balance, balanceMin)` — within **8 points below** the level floor, a real window on every level.
- `secret.spurs` was starved by tier-4 reward lines and its old 85% gate was unreachable (measured maximum 82% with bonus kit). It now has an **exclusive tight-load slot**: required kit complete + volume ≥70%, offered alone before ready/reward cues; reachable on 8 required-only and 29 with-bonus levels. Family-friendly still filters `secret.*`.
- Remaining unused reasons: no curtain-side career truck; load bed has no wheel arches; no overhang rule; telehandler has no playable level; no Vince/loading-bay story beat.

### 1.2 Gaffer dialogue and scheduling

- `src/game/audio-director.ts` implements the supplied `banter.mjs` rules: per-cue cooldowns, priority, optional/required classification, no same optional twice, A/B take alternation, 5-minute secret cooldown, optional gap 35 s normal / 12 s chatty, quiet excludes optional, off disables all dialogue; `force` still respects off/quiet.
- `AudioEngine.requestVoice()` is the single voice gate. The **actual `ended`/error/interruption event** releases the lock: no overlapping dialogue. `voiceEnabled=false` + subtitles on gives text-only deliveries; both off returns null without consuming director state.
- **Scheduling is no longer a 16 s tick.** First optional slot is paced at 20 s normal / 8 s chatty. After an optional ends, the next attempt is due at the real mode gap (+0.45 s safety), and never before the director's `nextJokeAt`. The pool is context-gated (lunch 11–14, weather outdoor/rain/dusk/night, cable when cable/PA kit, curry evening/night), minus recent optional history (5 min / last 6).
- **Pressure valve:** if context + recent history would empty the pool (e.g. only five always-available lines in an indoor day shift), the wiring relaxes to excluding only the **newest two** lines; the director still enforces per-cue cooldown and no-same-optional. A 3-minute chatty warehouse simulation now yields **10 cues, max gap 33 s, zero back-to-back**, with normal mode averaging ~38 s gaps.
- Optional **subtitles** (`#gaffer-subtitle`, aria-live polite) and overlay placement are documented in [previews/audio-v2.3/README.md](previews/audio-v2.3/README.md). A late-starting audio element no longer lets the safety timer clear a live caption (`stillActive` guard); listener null is authoritative.
- **Viseme lip sync (v2.3):** see section 1.5.

### 1.3 Yard effects and fallbacks

- **Venue ambience (all 8 beds):** `warehouse`, `london_street`, `exhibition→loading_bay`, `arena`, `stadium→arena`, `festival`, `backstage`, `night_shift→night_yard`; `muddy_field→festival` + rain; `christmas→backstage` + rain; `venue.rain_on_roof` second layer. Forklift/Truss map to a bed. Outgoing bed fades ~1 s.
- **Machinery:** diesel/electric idle + pull, electric drive, mast/hydraulic/lift stop, forks in/out on real pickup/release, reverse beep only while reversing, horn, tyre squeak, air brake, stabilisers where applicable; career engine, tail-lift, door mechanisms, horns, air brake, wheel motion. Loop rate follows movement gently; loops stop on pause/hub/exit/teardown.
- **Impacts:** type families for flight case, steeldeck, truss, barrier, pallet, rubber ramp, speaker, cable trunk; `_1/_2` alternation, strength/weight/fragility scaling, 150 ms de-dupe. **Castor loop only rolls during actual movement (v2.3):** a real ghost-cell change by pointer drag or arrow key starts it; pointer speed drives rate; 220 ms of stillness, release, placement, cancel, pause or exit stops it. Selection alone never starts a loop.
- **Fallback scope (v2.3, broader):** voice failure follows exact legacy caption → event override → category legacy clip → text-only caption hold → error. Yard has `DEFAULT_YARD_FALLBACKS` for **all 56 non-venue sounds**: one-shots use existing synth SFX; loops without explicit callbacks adopt a controllable synth loop on the ducked loop bus. Callers may pass an explicit fallback or `fallback: null` to disable. Ambience beds are silent on failure and record it. Releasing Yard buffers on scene exit clears the failed set so a transient failure retries next scene.
- **Lazy on demand:** only current venue/machine/played clips are fetched; Yard LRU 24 buffers. See [AUDIO-PERFORMANCE.md](AUDIO-PERFORMANCE.md) for the v2.2 cold-load measurement (7 unique files / ~4.4 MB on Home → first career opening vs 23 MB total).

### 1.4 Music and loop seams

| Game context | Cue | Track | BPM / genre |
|---|---|---|---|
| Home, menus, showroom, Truss hub/studio, Forklift garage/hub | `menu` | Tea Break Shuffle | 134 UK garage |
| Standard loading challenges | `loading` | Castor Groove | 112 funky breaks |
| Timed challenges | `timed` | Last Wagon Out | 174 drum & bass |
| Gates open and the show on (Pit Barriers) | `doors` | Doors, Horn, Lovely | 116 funk |

A build stays in one feel: `loading` runs only the three tunes at 112 to 116 beats a minute, and `doors` blends in over 2.5 s.

- **Running order:** each cue opens on its own track. Once a tune has had about 100 s (always whole passes) the next one fades in over 2.5 s: `MUSIC_RUNNING_ORDER` in `src/game/audio-music.ts`. It brings back `Doors, Horn, Lovely` and `Saturday Morning Swagger`, lifted to the pack's level. A tune that will not load leaves the current one playing and is tried again no sooner than 30 s later. Listening check with the owner still to do.
- Primary = supplied AAC, manifest `loopEnd` trim (57.313 / 68.571 / 44.138 s), one logical player with ~0.48 s source crossfade; fallback pack → old Suno (loading mix/theme) → procedural synth. Decode is lazy and token-guarded; `saturday-morning-swagger` plays only as a later tune, never first.
- **Loop-seam measurement (v2.3):** decoded with macOS CoreAudio at 44.1 kHz stereo. Raw wrap jump `|x[0] − x[loopEnd−1]|`: menu **0.0374 (−28.5 dBFS)**, loading **0.0074 (−42.7 dBFS)**, timed **0.0223 (−33.0 dBFS)** — below each track's p99.9 adjacent-sample difference (0.29–0.33), so not a hard digital click, but menu/timed have a slope break and the last 10 ms are ~9–15 dB quieter than the downbeat.
- **Mitigation:** an **8 ms seam bridge** (cosine-weighted tail morph ending on the head's first sample) is baked into decoded buffers with a manifest loopEnd. Boundary jump becomes **0**. Head, body, loop period and manifest `loopEnd` are unchanged; tail RMS is largely retained; max adjacent step inside bridge = 0.0196 / 0.0234 / 0.0427 (6.7% / 7.1% / 13.6% of p99.9). `seamMode:'bridge'`, `seamCrossfadeMs:8` in debug. **Real listening remains unverified.** Old mp3 fallback has no manifest end and loops whole buffer.
- Diagnostics can `seekMusic(loopEnd−0.35)` and read `positionSec`/`loopCount` to verify a wrap without refetching; `stopMusic()` + same-cue `setMusicCue()` restarts from cache.

### 1.5 Gaffer animation and lip sync (v2.3)

- **Caption→viseme scheduler** (`src/render/gaffer-speech.ts`): 14 visemes (`rest M F T S L R W U O A AH E H`) built from a CMUdict-derived **ARPAbet lexicon for all 338 unique caption words** plus manual Cockney/proper-name entries and a grapheme fallback. Spaces become short gaps, punctuation longer closures, p/b/m closures (min 45 ms), with 55 ms anticipation / 35 ms carry-over coarticulation and time-indexed sampling (no drift).
- **Audio-driven clock:** `getVoicePlaybackState()` supplies `currentTime`, `duration`, `playing`, `source` and real analyser RMS (voice routed through `MediaElementAudioSourceNode → AnalyserNode → master chain`). Mouth opening is scaled gently by amplitude (`0.72 + 0.28·a`); closures stay shut. If the analyser is unavailable/zero, the engine's caption-timed envelope is used and labelled `amplitudeSource:'timed'`; real RMS is labelled `'analyser'`. This is a caption heuristic, **not forced alignment** to recordings.
- **Closure guarantees:** closure at end, clock loss/error, `stopSpeech`, hidden/reduced-motion branch, or app listener null; `talkTime=0`, mouth open 0, scale.y 0.24, teeth hidden. Legacy `say(duration)` / `talkTime` / `reaction` getters remain compatible.
- **Idle and reactions:** seeded irregular blink gaps (1.7–2.4 s 14%, 2.6–5.0 s typical, 5.0–6.7 s 14%, ~16% double blinks), breathing/head/gaze/brow micro-motion; reaction priority `cheer > wave > point > shrug > nod > idle`, same-reaction refresh, higher pre-empts, lower queues (max 2, TTL 2.5 s) with eased arms/brows/eyes/shoulder/cheer bounce.
- **Subtitles visually audited:** 16 screenshots at 390×844 and 320×568 across Home, settings, career, crew, game, showroom, Forklift and Truss. All inside viewport, no clipping/overflow, no protected-chrome overlap (one trivial empty legacy badge on Truss). See [previews/audio-v2.3/README.md](previews/audio-v2.3/README.md) and `_layout-report.json`. Also fixed Gaffer y under reduced motion (was `GROUND_Y=-1.1`; now 0) and caption auto-hide guard.

### 1.6 Crew voices

The rest of the crew can speak as well as Jim. There is still one voice system: `AudioEngine.requestVoice()`, one player, one caption.

- **One data file.** `src/game/audio-data/crew-voices.json` holds every crew line by id (`terry-start`): person, words, file, length and sha256. Captions, triggers, the audio check and the media index all read it. Do not edit it by hand.
- **Changing a line.** Record it in the private voice index, then run `npm run crew-voices:import -- <path to voice-index.json>` (add `--dry` to look first, or set `CREW_VOICE_INDEX` instead of the path). Only changed clips are copied to `public/audio/packs/crew/`, clips no longer in the index are removed, and the audio and media lists are rebuilt. A line that is not marked `recorded` in the index stays caption only. The first part of the hash is in the clip's address, so players who already have the game fetch the new clip, not their saved one.
- **Who and where.** People are in `src/game/crew-speakers.ts`; `CREW_PLACES` in `src/game/crew-chat.ts` says which line belongs to which moment of which job. The Operations Manual's media index lists each line with its places. The medic is registered but has no fitting place yet.
- **Rules.** Crew lines are optional chat. Off and quiet silence them; cooldowns and no-repeat apply. Any work line of Jim's cuts them off at once, his jokes wait for them to finish, and they stop for reversing beepers, horns and wrong-move sounds. `force` does nothing for them.
- **Jim keeps still.** `getVoicePlaybackState()` is Jim's clock only and reads idle while anyone else talks, so no scene can move his mouth or hands for them.
- **No recording, no voice.** The caption shows with the person's own name and role; nothing is fetched and nobody else's voice is used.

## 2. Settings and persistence

`loadout.save.v1` is unchanged; `normaliseSave()` expands old saves and clamps new values. Settings → Sound:

| Setting | Type/default | Behaviour |
|---|---|---|
| Master volume | 0–100, 1.0 | multiplies every bus |
| Music volume | 0.34 | score |
| Machinery & effects (`sfxVolume`) | 0.75 | Yard one-shots/loops and synth SFX |
| Environmental (`ambienceVolume`) | 0.65 | venue/rain beds |
| Gaffer voice | 0.85 | pack voice and legacy fallback |
| Banter frequency | off / quiet / normal / chatty, normal | optional gating; off = no Gaffer dialogue at all (hint/director/legacy agree) |
| Subtitles | on | spoken captions only |
| Mute all | off | silences all buses, preserves sliders |

Existing Voiceovers, Family-friendly, Haptics, Reduce motion and Graphics controls remain. Family-friendly hides the five `secret.*` cues. All settings persist immediately.

## 3. Mixing, interruption, background and resume

- **Master chain (v2.3):** bus gains → masterGain (master × mute × hidden-mute) → **30 Hz high-pass** (Q 0.7) → **WaveShaper soft-knee limiter** (knee 0.65, ceiling **0.95 linear**, 2× oversampling, 4097-point odd monotonic curve) → destination. Quiet ≤0.65 signals are unity; worst-case all five buses at full scale reaches exactly 0.95. This is DC/rumble control + clip protection, **not** a subjective phone-tuning EQ; no listening claim.
- **Ducking:** music −9 dB, loop/ambience −6 dB during audible speech via one shared holder; one-shots and voice itself not ducked; legacy `GafferVoice` shares the holder. Voice is routed through Web Audio when available for analyser + master chain; direct-path fallback and legacy `GafferVoice` bypass the high-pass/limiter (documented limit; they still obey master/voice volume and mute).
- **One shared AudioContext**, created on first real gesture; before gesture no context / no pack requests. All pack/synth/voice paths use its buses.
- **Backgrounding/interruption (v2.3):** engine installs idempotent `visibilitychange`/`pagehide`/`pageshow` and `ctx.statechange` handling; hidden suspends context and forces master to 0; voice is interrupted; `statechange` from an OS interruption interrupts voice. Resume attempts only when visible; blocked resume sets `resumeBlocked` / `waitingForGesture` and is cleared on next real unlock gesture. Debug exposes `interrupted`, `resumeBlocked`, `interruption:{active,reason,stateChanges,suspends,resumes,resumeFailures,lastError,...}`. Verified in Chromium/WebKit emulation including refused-suspend path; **real iPhone calls/route changes remain unverified**.
- **Scene handover:** music/ambience switch, crossfades, loops stop/release, `dispose()` frees nodes; repeated open/close and stale-load guards unit-tested.
- **PWA/cache:** 23 MB audio excluded from install precache (215 entries/~13.16 MB); versioned CacheFirst runtime cache `loadout-audio-packs-v1` only stores played files. Diagnostics lazy chunk also excluded from precache (`**/diagnostics-*`).
- **Memory/performance:** see [POLISH-PERFORMANCE.md](POLISH-PERFORMANCE.md) and [AUDIO-PERFORMANCE.md](AUDIO-PERFORMANCE.md). Headless numbers are not phone budgets.

## 4. Verification summary (v2.3)

- `npm run check`: **533 unit tests / 23 files**, 100-level validation, audio manifest 267 files, assets 120. Audio/gaffer-specific suites: audio-core **81**, audio-v23 **8**, audio-wiring **37** (incl. audit reachability + banter simulation), gaffer-lip-sync **61**, plus existing audio tests. Exact final run recorded in [QA-REPORT.md](QA-REPORT.md).
- Audio E2E (`tests/e2e/audio.spec.ts`): **13 tests**, covering mixer/mute, music policy, Gaffer caption+mouth+reaction, subtitles off, banter quiet/normal/off + scheduler, castor movement-only, career/Forklift/Truss audio, missing/corrupt fallbacks, invalid-cue content fallback, UI lifecycle/visibility. Final quiet-window pass and full 156-test gate recorded in QA.
- Browser evidence: real Chromium + WebKit probes for analyser RMS, fallback chain, `seekMusic` wrap/loop count, suspend/resume, missing-pack voice fallback; Gaffer 18/18 live/posed visual checks; two Gaffer audio tests 2/2 both browsers; diagnostics WebKit 6/6; Fleet fit Chromium 3/3; adaptive chromium 4/4 (final quiet-window rerun for WebKit).
- Audition APIs exercised by diagnostics: all 100 cues A/B selectable, all 64 SFX, 3 music tracks, 2-wrap loop test.
- **Not independently listening-tested; not physical-device tested.**

## 5. Honest limits / not claimed

1. **Unused assets:** 10 cues + 12 sounds listed above have no truthful trigger today; they stay in the packs for future mechanics, not faked. Audit known.
2. **No physical iPhone evidence:** Safari on a real phone, silent switch, phone-call/route interruption, headphone routing, haptics timing, thermal/battery, real 10/20/30-min soak completion, audio memory on device remain unverified. All results are headless Chromium/WebKit + Metal on the build Mac. No 60 FPS/phone-battery claim.
3. **Listening/phone clarity unverified:** seam mitigation is measured DSP (boundary jump 0, p99.9 context) but not auditioned; gains are starting values; no phone-speaker EQ was added or tuned. Master limiter only guarantees ceiling; legacy direct-voice path bypasses it.
4. **Lip sync is a caption-driven viseme schedule**, with ARPAbet lexicon and coarticulation, driven by real audio clock and real RMS when available — not forced alignment to the actual spoken word timings. CMUdict is US pronunciation; Cockney spellings may use manual/grapheme fallback.
5. **Family-friendly** has no explicit content rating; five `secret.*` lines are hidden by category. Other cheeky banter remains.
6. **AAC loop source:** mobile AAC only; if a target browser still seams audibly, ship the supplied WAV master. Old mp3 fallback has no seam bridge.
7. **No external speech service** at runtime; all voice is local MP3/M4A.
8. **Fleet v2.3** real-device FPS/thermal still unverified; see [FLEET-FIT-V2.3-ADDENDUM.md](FLEET-FIT-V2.3-ADDENDUM.md).

## 6. Evidence locations

- [AUDIO-PACKS.md](AUDIO-PACKS.md), `public/audio/audio-manifest.json` — pack register/hashes.
- [AUDIO-PERFORMANCE.md](AUDIO-PERFORMANCE.md) — v2.2 loading/latency/memory; [POLISH-PERFORMANCE.md](POLISH-PERFORMANCE.md) — v2.3 paired benchmarks.
- [previews/audio-v2.3/README.md](previews/audio-v2.3/README.md), `cue-audit.md`, `_layout-report.json`, 16 overlay screenshots.
- [DEVICE-DIAGNOSTICS.md](DEVICE-DIAGNOSTICS.md) — audition/loop/soak/report panel.
- Code: `src/game/audio.ts`, `audio-director.ts`, `audio-music.ts`, `audio-yard.ts`, `audio-fallbacks.ts`, `audio-settings.ts`, `audio-preferences.ts`; wiring `src/ui/audio-mapping.ts`, `cue-audit.ts`, `subtitles.ts`, `app.ts`, `truss-master.ts`, `forklift-frenzy.ts`; animation `src/render/gaffer-model.ts`, `gaffer-speech.ts`, `gaffer-speech-lexicon.ts`, `gaffer-animation.ts`, `scene-controller.ts`.
- `.qa/gaffer-lip-sync-report.md`, `.qa/gaffer-visual-report.json`, `.qa/gaffer-frames/`, `.qa/audio-*.log`; `docs/perf/`.

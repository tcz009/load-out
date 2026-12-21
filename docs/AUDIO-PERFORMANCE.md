# LOAD OUT v2.2.0 — audio performance and loading evidence


> **v2.3 note:** this page retains the v2.2 loading/latency/memory measurements. The v2.3 audio changes (seam bridge, analyser route, limiter, fallbacks, adaptive quality) and the controlled steady-state benchmark are in [POLISH-PERFORMANCE.md](POLISH-PERFORMANCE.md) and [V2.3-FINAL-POLISH.md](V2.3-FINAL-POLISH.md). Headless numbers remain not-phone claims.

**Method:** headless Chromium (Playwright, 390×844 mobile emulation, `isMobile`/`hasTouch`, one fresh browser context), built production preview on `http://127.0.0.1:4173`, 20 Dec 2026. AudioContext created only after the first real user click. This is emulated Chrome on this Mac — **not an iPhone, not a battery/thermal test**.

Raw: `.qa/audio-perf-lead.json`, `.qa/audio-perf-lead.log`. Script: `.qa/audio-perf-lead.mjs`.

## Lazy loading — before any gesture

| Check | Result |
|---|---|
| Cold Home `__loadoutReady` after navigation | **2,346 ms** (includes Vite preview response and first Three.js scene build in this run) |
| AudioContext before a user gesture | `null` |
| Audio pack requests before any gesture | **0** |
| `navigator` audio locked / no pack preload | confirmed by debug state (`unlocked:false`, `music.playingCue:null`) |

The 267-file, 23 MB audio pack is **not** in install-time precache. Precache output after adding audio: **215 entries / 13,155 KiB** — the app-shell figure without the 23 MB packs. New audio lives in the on-demand CacheFirst store `loadout-audio-packs-v1`.

## First use and a career shift (same cold context)

| Measurement | Result |
|---|---|
| First real click → menu pack state active/audible (includes opening the Settings screen and first 1.4 MB AAC decode) | **4,761 ms** end-to-end in this run |
| Confirm-start → `loading` pack playing (includes modal/scene transition and first 1.7 MB AAC decode) | **7,834 ms** end-to-end in this run |
| Unique pack files fetched after Home → first career shift | **7** of 267 |
| Data fetched for those 7 files | **~4.4 MB** of 23 MB (menu, loading, warehouse ambience, diesel idle, two tutorial takes, one banter take) |
| Yard buffers decoded at shift start | **2** (warehouse + diesel idle) |
| Active yard loops | **1** at start, **0** after returning Home |
| Ambience after returning Home | `null` |
| Voice / duck after cue expiry | `speaking:false`, `music.ducked:false`; music gain restored **0.34** (= master 1 × musicVolume 0.34 base) |
| JS heap before shift → after shift → after Home | **35.6 MB → 35.6 MB → 35.6 MB** (`performance.memory`, Chrome only) |
| Page errors / console errors in this measured run | **0** |

The two wall-clock latencies are **observed end-to-end numbers from one headless run**, not isolated decode benchmarks. They include click-to-screen transitions and first-time AAC decode/startup on this machine; they are not promises for an iPhone. They are recorded because the brief asks for measured loading behaviour and honest limits.

## Why the load stays small

- Music: only the **current** cue is fetched and decoded (default decoded-music cache = 1, configurable up to 3); a requested cue that loses the race is ignored and its node is never started.
- Gaffer: cues.json (100 events) is bundled once; **only the chosen take is fetched**. No preload of the 200 MP3s. Voice uses an actual `ended` event to release the single-speaker lock.
- Yard: buffers are decoded lazily; LRU cap **24**. Only current venue + current machine loops are preloaded; one-shots are fetched on first use. Duplicate contacts (150 ms) and repeated one-shots are guarded.
- Loops: `stop()` fades and disconnects; `stopAllYard({release:true})` releases decoded buffers; stale async fetches are ignored if a scene changed.
- Service worker: audio packs excluded from precache (`audio/packs/**` glob ignore) and served from a versioned CacheFirst runtime cache. Only assets actually played are cached.
- Visibility: hiding the page suspends the single AudioContext, interrupts voice and stops sources; returning resumes without creating a second context or duplicate loop. Verified in the audio E2E (Chromium + WebKit UI event emulation).

## Regression / performance gate evidence

| Gate | Result |
|---|---|
| `npm run check` (v2.2.0) | PASS: typecheck; **350/350 unit tests (18 files)**; 100 levels / 2,635 placements; **100 cues / 200 takes / 64 sounds / 3 tracks / 267 files** audio manifest check; 120 assets / 3 generated files |
| Audio E2E Chromium (`tests/e2e/audio.spec.ts`) | **9/9 passed** — 5.7 min |
| Audio E2E WebKit | **9/9 passed** (1.6 min) after replacing an async counter read with bounded polling |
| Updated legacy music specs | `shift-music.spec.ts`: 2/2 Chromium + 2/2 WebKit; platform Night Shift/lock/synth-fallback: Chromium + WebKit targeted pass; Forklift Frenzy Chromium 1/1 |
| Supplier integrity check | `node /tmp/loadout-audio-v1/gaffer/check.mjs` → all 100 cues / 200 paths, cooldown/priority/mode/alternation checks pass |
| Audio manifest check | `npm run audio:check` → 267 files, manifest and generated register in sync |
| Build | Vite production build PASS; app index JS ~1.65 MB raw / ~374 KB gzip (from ~1.50 MB before audio), no new runtime dependency |

## Not measured / not claimed

- No physical iPhone Safari, iOS silent switch, phone-call interruption, route change, headphone routing, battery, thermal or sustained-play soak test. Do not infer 60 fps or battery safety from these numbers.
- Headless Chromium does not use the phone's audio hardware; "audible" in debug state means a WebAudio source is active in a running context, not that a speaker was recorded. Headless launch uses `--mute-audio` by default in Playwright, so waveform/recording verification is out of scope.
- No listening panel / phone-speaker tuning; supplied gains are starting values.
- Seamless AAC loop seam on real Safari was not auditioned; loopEnd trimming and two-repeat switching were verified through debug state and E2E only.

# v3.0.0 — independent-review remediation (private)

**Goal:** repair the current game, not add another content expansion. This branch starts from the CI-green baseline `2a346c616c73b6d73d246679d461a4a32fa272b3`, plus the separately reviewed recorded foley patch. The live NAS and public release stay unchanged. This is a development record, not a release acceptance certificate.

## Acceptance checklist

| Priority | Review finding | Required proof |
| --- | --- | --- |
| P0 | Own Your Event, London Eye, Full Shift, Pontoon, Drone and Field to Festival stall during first scene construction | Timed shell paint and actual readiness; comparable browser long-task evidence; usable loading/exit; load and cancel/reopen are race-safe. |
| P0 | Pontoon renders continuously when idle, including normal motion | Idle render count under normal motion before/after; live-scene effects still animate, no excessive off-screen rendering. |
| P0 | Pontoon save/reload first-paint timeouts | Existing end-to-end test at unchanged readiness threshold, with restored three built pieces and exact final stock. |
| P1 | Next-kit CTA clipped at phone size | Actual 390×844 Matinee layout and 320px check: button fully reachable and not clipped by inner overflow. |
| P2 | Cinematic subtitles ignore preferences | Real intro/dispatch code and media component tests; captions off, skip and fallback work. |
| P2 | Offline Help thumbnails missing | Offline service-worker browser check of all eleven poster images, no guide-film downloads before selection. |
| P2 | Both cinematic video codecs precached | Generated precache inspection; supported codec requested on demand; poster fallback and never blocks job completion. |
| P2 | Touch target sizes, labels and Home landmark | Actual 320/390 chapter layouts: 44px disclosure, legible counters, no horizontal overflow; Home landmark scan. |
| P2 | Legacy valid running event no longer valid under new power rule | Migration regression with a real v2.9.1 save shape; new layouts retain new rule. |
| P2 | Tetris result stars contradict persisted milestone stars | Single threshold source; boundary tests at 1–4, 5, 10, 20–23 and 24 pieces; no loss of previously earned best. |
| P2 | Full Shift forecast cue falsely marked consumed | Request acceptance/busy/voice-off and retry regression; phase-safe scheduling. |
| P2 | Full Shift malformed save and Next Kit overlap after partial order | phase invariants; all legitimate state round-trips; partial-order suggestion legal or clear manual placement prompt. |
| Docs | Stale release evidence/recipe status | Record baseline and new gates separately; no unsupported claims of physical device sign-off. |

## Release gate

Do not loosen the browser timeout simply to make a slow job green. Verify the normal player entry and save/restore. Run `npm run check`, `npm run build`, targeted Chromium/WebKit tests and then the full exact-SHA CI on the combined patch. A passing previous commit is not evidence for the new changes. Physical iPhone acceptance is still required, including audible playback, normal-motion thermals and background/restore. See [physical-phone checklist](physical-iphone-acceptance.md).

## Measured first repair build (before final initial-frame scheduling)

Same Apple Silicon Mac, same headless Chrome / SwiftShader, 390×844 viewport, normal motion, simulated 4× CPU slowdown, one sample for each build and scene. The old sound-only branch is the baseline (scene code unchanged from the exact review SHA). This is a controlled comparison, not a physical-phone result; host load still varied. `scripts/benchmark-scene-entry.mjs` records shell, draw, settled readiness and observed long tasks. A shell paint is **not** the same as an interactive scene.

| Measurement | Baseline | First repair |
| --- | ---: | ---: |
| Own Your Event visible shell | 8.821 s | 0.873 s |
| Own Your Event settled readiness | 9.025 s | 3.979 s |
| Own Your Event longest entry task | 7.790 s | 3.137 s |
| Pontoon visible shell | 6.677 s | 0.643 s |
| Pontoon settled readiness | 7.473 s | 7.596 s |
| Pontoon longest entry task | 5.957 s | 5.189 s |
| Pontoon idle submitted frames (10 s) | 54 | 0 |
| Pontoon idle longest task | 1.919 s | none observed |
| Pontoon peak unload draw calls/RAF | 859 | 487 |

No page errors in the paired samples. Pontoon's idle defect is eliminated in this sample; cold usable-entry time is **not** resolved. The final repair also schedules the initial render after the saved state is synchronized in the three new chapters. Do not equate improved loading-shell response with the removal of all cold-scene stalls. Further profiling and acceptance on actual iPhone remain necessary.

### Automated local checks

First combined code pass: 694 Vitest tests across 64 files; 100 levels / 2,635 required placements and 98 bonus kits; 335 audio files and 191 assets; successful production build. Generated precache inspection: 11 Help WebP posters, 2 Gaffer WebP posters, zero Help films and zero Gaffer MP4/WebM files. Browser validation is separate and must be recorded after completion.

Chromium local browser batch (first prepared build): both actual Gaffer cinematic sequences, subtitle-off, Matinee, three media component checks, online and offline Help, full Pontoon (including 3-piece reload and 11-piece return), normal-motion Pontoon idle and Home landmark passed. One additional sequential manifest-layout test passed the first three chapters but hit the unchanged 8-second locator gate entering Full Shift after the other three scenes. Its timeout screenshot subsequently showed the correct Full Shift shell. This remains a responsiveness concern; individual chapter layout checks are now independent fresh contexts to separate touch/layout validity from repeated-scene startup performance. Do not describe the original sequential timeout as green.

The second Pontoon repair coordinates existing fleet and kit model promises with a one-second bounded waiting period, synchronizes saved state, then renders once before enabling controls. Slow art retains the original procedural fallback; exit cancels safely, late assets may replace fallback without changing gameplay. Both deliberate delayed-asset tests passed in real Chromium, plus the full return/load/reload and normal-motion idle checks. The independent layout tests passed all four chapter manifests at 320/390 and Home landmark (9/9 Chromium tests in the second batch).

**Latest Pontoon measurement (same 4× throttled probe):** 0.675 s shell; 2.047 s settled readiness (1st repair 7.596 s, baseline 7.473 s); longest task 0.687 s (first repair 5.189 s, baseline 5.957 s); zero idle draws / long tasks in 10 s; 487 peak draws per unload frame. Actual instrumentation: geometry/model build started 0.830 s, build ended 1.513 s, kit and fleet settled 1.603 s, first draw began 1.605 s and finished 2.018 s. No page errors. This is a one-sample benchmark under simulated CPU throttle, not an FPS or physical-device measurement.

**Full Shift current sample:** 0.499 s shell, 5.019 s settled readiness, longest task 2.304 s, zero idle frames/long tasks, no page errors (same phone-sized 4× throttled probe, no matched baseline for Full Shift; reviewer desktop timings not directly comparable). Startup now yields between terrain and saved-state preparation and renders the synchronized scene before ready. The first-render work is still significant under throttle; verify in isolation and physical-device checks rather than claiming no stalls. Latest complete `npm run check` and production build passed: 694 tests, 335 audio files, 191 assets. Final local WebKit regression and exact-SHA full release gate pending.

Final application code `90f20960bbd3a1c93fdb6ea8b136013fb522fadb` (prior to documentation/test-only follow-up): **WebKit targeted 20 passed / 1 intentionally skipped**. Includes Gaffer briefing/dispatch/subtitle preference, three media decode/fallback/Skip tests, Matinee CTA and live rating, Help online playback, full Drone, London Eye, Pontoon and touring day, delayed art exit/fallback, normal-motion idle and all four chapter disclosure layouts plus Home landmarks. Offline CacheStorage test intentionally Chromium-only and already passed there; physical iPhone cache behaviour remains unverified. Full 14-shard new exact-SHA release gate remains pending, not inherited from baseline. Repeated-scene Chromium and Field to Festival final checks are separately queued.

**Repeated-entry recovery:** final application code also passed a dedicated normal-navigation Chromium regression opening Pontoon, Drone, NYE and Full Shift in one session, opening the manifest at 390 and 320 px in each and then exiting. Full Shift opened within the original 8 s locator gate after the previous three chapters; 51.8 s total test runtime, including all interactions. This directly exercises the prior sequential timeout instead of widening the threshold.

Final follow-up: Chromium Field to Festival all 45 steps, save/reload and return Home passed (4.6 min); Chromium Full Shift passed (1.8 min); final WebKit Field to Festival all 45 steps passed (42.7 s). All selected completion regressions now passed, one intentional WebKit offline-cache skip (verified Chromium). New exact-SHA full CI and physical iPhone acceptance remain required.

GitHub CI run 51323350085 on e37141b caught a stale 64-row diagnostics slice: 65 sound manifest entries, but all-sounds view displayed only 64 (the final venue cue was truncated). Removed the arbitrary cap, retained 65-count assertions and added explicit checks for the new drape cue and final venue cue. Full local check/build passed; exact diagnostics audio E2E passed on Chromium and WebKit. New exact CI gate required.

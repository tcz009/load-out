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

# LOAD OUT resource & privacy audit — 24 December 2026

Scope: actual v3.4.11 Mac beta source (376c798) and local fixes for v3.4.12; no public or NAS rollout. Audit distinguishes live resources from browser-managed caches and post-GC JavaScript measurements. A finite browser test is not proof of zero leaks.

## Confirmed & addressed

| Area | Finding / mitigation |
| --- | --- |
| Telehandler, forklift, kit showroom, stadium | Release owned WebGL contexts on dismissal; abort or remove event subscribers; clear obsolete visual/UI references. |
| Forklift | Old/restarted environments, procedural rigs, ghost resources, shadow allocations and confetti were dropped without complete disposal. Release old geometry, material and texture ownership while preserving shared assets. |
| Main cargo scene | Nested line-grid geometries/materials need recursive, ownership-aware disposal. |
| Dispatch receiving | Guard late GLB loads from repopulating closed-cache state and dispose abandoned art. |
| Venue / creative | Dispose late native loads and instance buffers; remove obsolete revision records for deleted items. |
| Plant Yard | Dispose partial native-load failures, obsolete instance and station resources. |
| Audio | Existing decoded music cache defaults to one entry (clamped up to three); yard cache defaults to 24 entries with active loops pinned. No new audio generation. |
| Video/afterfilm | Existing cleanup stops media tracks, cancels abort signals/RAF/timers, revokes object URLs; local collection bounded to six films and 64 MiB aggregate. |
| Privacy | Scanned 802 tracked text files, checked high-confidence key/token patterns and runtime private addresses. No matching runtime tokens or private deployment addresses. One actual internal hostname in a historical Markdown file is replaced by a generic placeholder. Deployment configuration unchanged; old commit history is not rewritten. |
| PWA | Existing service-worker precache contains about 582 known files, 21.61 MiB; on-demand caches have count/age limits. Intentional caches are not measured JS leaks. |

## Browser evidence

Baseline phone-sized Chromium privacy exercise (seven normal game entries) on 3.4.11: 414 same-origin requests, zero unexpected origins, zero non-read methods, zero cookies in fresh test context. Runtime source has six fetch call sites for app assets or local audio; no WebSocket, sendBeacon or XMLHttpRequest call sites in the tracked TypeScript. Static scan is a heuristic, not a comprehensive secret detection service. New regression tests enforce selected runtime credential/address patterns and observe same-origin requests (external HTTP attempts blocked).

Initial lifecycle probe after partial fixes: one live WebGL context returned after each cycle, but DOM counts grew 598→1,366→2,005→2,644. With further event/owner cleanup, two-cycle count reduced to 729→731, closed telehandler/forklift class instances and DOM roots collected. A six-cycle probe recorded:
- Active WebGL contexts: 1 on every exit; detached live contexts: 0.
- All 24 telehandler/forklift class/root WeakRefs cleared after GC.
- DOM nodes: baseline 598 → 729 (warm) → 731 → 733 → 735 → 737 → 739; event listeners stayed 59 after warmup.
- JS heap used: 14.91 MB warm measurement → 17.33 MB after cycle 6; 17.49 MB after five seconds. Backing storage stabilised near 59.49 MB after warmup.
- Remaining finding: two lost context canvas wrappers per cycle remain reachable (3→13 reachable contexts), although no closed live context or class owner remains. Standalone six-canvas Three.js control collected all canvases; game-specific cause under investigation. Do not equate loss of context with full process reclaim; process GPU memory and physical iPhone thermal/working-set behavior need longer tests.

Next: exact combined build check, focused repeated entry and representative affected gameplay paths, then local promotion only if verified. This is an audit and hardening pass; no claim of complete absence of leaks.


## Final renderer-retention root cause and fix

Targeted WeakRef/heap inspection showed that the shared cached material/geometry/texture disposal listeners retained a renderer even after its game owner and DOM root were collected. A standalone Three.js minimal test did not reproduce this, confirming that the shared game assets and lifecycle mattered. The final patch releases borrowed GPU allocations at overlay exit through Three.js disposal events, preserving the underlying cached CPU art for safe re-upload. Native F25 reopening is asserted in the regression.

Equivalent six-cycle native game test after the final change:
- 19 created contexts across six cycles, **reachable and active both return to 1 after every cycle**; no detached live contexts, all 24 closed owner/root WeakRefs cleared.
- **727 DOM nodes and 59 listeners** at every warm cycle; backing storage exactly 59.496861 MB at each cycle.
- JavaScript heap (post-GC) 14.74→15.15→15.55→15.78→16.05→16.18 MB, 16.23 MB after five seconds. Small residual warming remains; no retired renderer/context or DOM accumulation detected in these six cycles. Not a long-duration process-memory/physical iPhone guarantee.
- Distribution static scan: 166 text files, no high-confidence tokens or private addresses, no shipped source maps. Root privacy test on previous build had 414 same-origin requests, zero external/writes/cookies; final build rerun separately.

## Final integrated verification

971 unit tests, TypeScript, production build, 100 career solutions, asset/audio/media checks passed. Six representative Chromium workflows passed before the last vehicle renderer-listener-only change: creative editor, dispatch receiving, forklift, native plant, privacy, stadium. Initial lifecycle check exceeded old 8s lazy showroom startup wait. Exact final-build forklift and revised owner/renderer/context regression passed. The final privacy rerun passed seven normal entries and exits (289 same-origin requests, 0 external attempts, 0 non-read methods, 0 cookies); old retry hit 8s lazy builder timeout and the live overlay appeared immediately afterward in the error capture, so the test's startup allowance was increased without weakening the privacy assertions. Full physical-iPhone and long all-mode soak remain open.

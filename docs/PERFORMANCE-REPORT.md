# LOAD OUT — performance report (v2.0 baseline; v2.2 audio update below)
> **v2.2 audio update:** the audio packets are now on-demand runtime-cached, not install-time precached. Precache remains 215 entries / ~13.16 MB; the app index JS is ~1.65 MB raw / ~374 KB gzip. Headless audio loading/latency/memory measurements live in [AUDIO-PERFORMANCE.md](AUDIO-PERFORMANCE.md). Fleet v2.1 added 23 GLBs (~12 MB), also runtime-cached rather than install-precached. The v2.0 numbers below remain the historical baseline for rendering.


**Measured:** 20 December 2026 on the Apple Silicon build Mac, Node 24 / Vite 8, production `dist` served by `vite preview`, headless Chromium, 390×844 mobile emulation, DPR 1.
**Not measured:** physical iPhone Safari, low-end Android, real thermal throttling, production Tailscale latency, long-session memory growth. Browser-emulation numbers below are not phone benchmarks.

## Bundle and caching (measured)

| Asset | Baseline (v1.7.3 research) | v2.0.0 | Note |
|---|---:|---:|---|
| Initial JS (`index-*.js`) | 1,264,748 B | 1,500,761 B | +236,013 B (+18.7%) for registry, Home cards, integration and v2 metadata |
| Initial CSS (`index-*.css`) | — | 58,922 B | — |
| Lazy Vehicle Studio JS / CSS | — | 139,596 B / 29,620 B | not referenced by `index.html`; loaded on first Showroom open |
| Lazy Truss Master JS / CSS | — | 237,039 B / 43,139 B | not referenced by `index.html`; loaded on first Truss Master open |
| Total `dist/` | ~12 MB | 13,565,154 B | includes new docs-covered art slots / manifest / audio |
| Workbox precache | 207 entries, ~11.5 MiB | 215 entries, 12,969.31 KiB | includes assets, audio, GLB |
| Gaffer GLB | 3,342,452 B | 3,342,452 B | existing model, unchanged; now resolved through `model.gaffer` |

- The two new experiences are **dynamic imports**. `dist/index.html` references only the main `index-*.js`; the showroom and truss chunks are fetched on demand. Opening neither overlay leaves them unparsed.
- Home card counts were moved out of the main bundle: after removing static imports of the truss levels and vehicle catalog, main JS fell by ~100KB and the data moved into the lazy chunks.
- Service-worker precache matches versioned `?v=` art via Workbox `ignoreURLParametersMatching: [/.*/]`; `webp` was added to `globPatterns` because the artwork requirements use WebP.
- Remaining cache caveat: nginx sets `/assets/` to `expires 1y`. The replacement guide requires bumping `manifestVersion` on every art byte change; a content-hashed filename system would be stronger. The release guide documents this.

## Startup and lazy-load timings

Single cold headless Chromium run against `vite preview` on localhost, no service-worker warm state (`.qa/v2-perf.log`):

- DOMContentLoaded: **529 ms**; `load`: **2014 ms**; `window.__loadoutReady`: **~2994 ms**.
- Home → Vehicle Asset Studio ready (first open, includes dynamic import, WebGL renderer, first frames): **4714 ms**.
- Home → Truss Master hub (first open, includes dynamic import, WebGL renderer, hub UI): **2983 ms**.
- These are local desktop timings; they do not include mobile CPU, network, PWA cold-cache or Tailscale latency. They do show the lazy split works; an intent/preload on Home card hover is a sensible next optimisation for slower phones.

## Live renderer measurements

Headless Chromium, 390×844, Device Pixel Ratio 1, sampled from `getDebugState()` and external `requestAnimationFrame` counters:

| Scene | Model triangles | Live frame triangles | Draw calls (live) | FPS sample | 2s rAF average |
|---|---:|---:|---:|---:|---:|
| Vehicle Showroom — Standard Counterbalance | 1,912 | 3,950 | 193 | 38 | 36–38 fps |
| Vehicle Showroom — Compact Telehandler | 4,920 | — | — | — | — |
| Truss Master hub | — | — | not exposed | — | 34–36 fps |

- JS heap after opening the scenes: **33–40 MB** (Chrome `performance.memory`; not comparable to native/phone memory budgets).
- The 34–38 fps figures are below the 60 fps target and come from a headless software/emulated GPU. They are recorded honestly as a **not-yet-met device target**, not as proof of phone performance. No thermal, battery or long-session measurement exists yet.
- The showroom's live draw-call count is high because the rigs keep separate named parts for individual animation (wheels, mast, fork carriage, chains, lights, etc.). Reusing geometry and capping DPR is done; merging static parts is the next optimisation if a real phone shows a bottleneck.

## Optimisations already in v2.0

- Overlay modules are dynamic imports; one active WebGL overlay at a time; the app loop drives only that overlay.
- Showroom DPR capped; Truss Master DPR capped at 1.5; UI is DOM/CSS, not WebGL.
- Truss components share merged geometry/materials; repeated fixtures use shared meshes; all scene lights/geometry disposed on exit; showroom resources and renderer disposed on close.
- Truss Master has 52 catalogue components but uses a compact grid/scene; only one target's geometry is built at a time.
- Home uses a local save-summary read for truss stars instead of importing the whole construction module.
- Showroom/truss overlays do not create new audio contexts — they use the shared `AudioEngine`.
- Asset replacement art is lazily cache-busted; Home wordmark uses the registered SVG (natural width checked in E2E).

## Reproduce

```sh
npm run build
npm run preview -- --port 4174
# with the preview running:
PLAYWRIGHT_BROWSERS_PATH="$PWD/../.pw-browsers" node .qa/v2-perf.mjs
```

`exact figures from the run: .qa/v2-perf.log; build sizes: .qa/v2-build2.log`. Timings vary with runner load; the CI performance audit is separate in [CI-PERFORMANCE-AUDIT.md](CI-PERFORMANCE-AUDIT.md).

## Honest conclusions

- **Done:** lazy loading, bounded DPR, resource disposal, page-level 3D reuse, asset caching. Bundle evidence and live counters above.
- **Not claimed:** 60 fps on capable mobile devices. The headless measurement did not reach 60; physical-device FPS/thermal testing remains required.
- **Next if device testing shows pressure:** merge static vehicle parts by material, batch truss instances, add a **Reduce motion / Performance** switch for shadow and particle budgets, preload overlay modules on Home card focus/hover, and revisit the 1.5MB main initial bundle.

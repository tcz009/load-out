# LOAD OUT — Festival and Exhibition Management candidate

Base: `feat/vehicle-jobs` at `f6aaecea17ebbf2e136ca35c039912cd6e4157aa` (v2.8.0). The validated source overlay was integrated into this separate v2.9.0 review branch. Main and the live NAS have not been changed; no deployment has been made.

## What to integrate
- 22 source, test and documentation files from the validated overlay are integrated here, plus release identity and QA documentation. Reconcile against any newer changes before merging. Do not overwrite approved 3D assets, catalog pictures or voice packs. This archive contains no new GLBs and no built app.
- Own Your Event managed orders reserve exact quantities, deliver, stage and install the actual kit one piece at a time, with department crews, wages, ETA, pause/1x/2x/4x, safe queued cancellation, order dependencies, save/resume and a showtime gate. Instant free-build remains available.
- Field to Festival and builder cameras, responsive 320px portrait/844px landscape, deterministic textured terrain and instanced woodland, staged dusk/LED/lights/haze/crowd reveal.
- Managed Exhibition Crew: numbered hall bays, shell and drape stand orders, distinct indoor distribution points, protected aisles, Exhibition staffing, public and service doors, 7.5T indoor flatbed and three unloading berths, powered displays, booth lighting and visitors. Legacy arbitrary-layout saves remain compatible. Outdoor deliveries retain their 18T tractor/flatbed presentation.

## Verified results
- Isolated festival: 640 unit tests, 100-level replay, audio/asset validation and production build passed; all 12 targeted Chromium/WebKit browser checks passed, including complete 45-step Field to Festival, managed orders, older instant build and narrow portrait/short landscape.
- Combined candidate: 646 unit tests / 51 files, 100-level replay, audio check (330 files), asset check (182 assets), production build passed. Ten combined browser checks passed (both engines, managed order, instant build, legacy exhibition, narrow layouts). The two new numbered-hall tests exposed a display-only cable cover reference that could not be instantiated. It was replaced with the existing playable cable ramp; 6/6 focused tests, production rebuild and the two targeted exhibition browser reruns passed (Chromium 59.3s, WebKit 10.8s). The complete `npm run check` was rerun after this fix and passed again (646 unit tests, 100-level replay, audio and 182-asset register).
- Exhibition playthrough verified two different stand packages, duplicate-bay prevention, pending save/reload, installation, power gating, house distribution and successfully opening the hall: 92 actual pieces installed. The attached browser screenshots are actual gameplay; opening reveals visitors over time.
- Sampled all three indoor vehicle routes against simplified 7.5T bounding rectangles and door/berth geometry; no sampled wall or parked-truck intersection. This is not a real vehicle-physics simulation.

## Integration commands
Run `npm ci` if required, then `npm run check`, `npm run build`, and `npm run test:e2e -- tests/e2e/creative-event.spec.ts tests/e2e/creative-event-management.spec.ts tests/e2e/event-builder-mobile-layout.spec.ts tests/e2e/festival-field-to-festival.spec.ts tests/e2e/exhibition-event-management.spec.ts`. Reconcile pending changes; get approval before main or NAS deployment.

## Limitations and release gates
Physical iPhone Safari performance/audio/touch behavior is not yet device-tested. Browser dimensions are emulated, not a physical-iPhone sign-off. Very large mixed kits use labelled representative batch transport, not one physically exact payload per truck; all stock and installed part accounting is exact. People are stylized lightweight game assets, not facial close-up cinematic characters. No claim of real-world rigging, electrical or event safety certification. Full application-wide E2E suite not rerun for this candidate; focused suites and unit/replay checks are reported separately.

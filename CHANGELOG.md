# Changelog

All notable changes to LOAD OUT – Event Crew Simulator are recorded here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning follows SemVer.

## [1.0.0] — 2026-12-19 — mobile release candidate

### Added

- Complete 8-mode game: Career, Tea Break, Get Out, Truck Tetris, Perfect Load, Festival Chaos, Daily Shift, Nightmare Shift.
- 100 generated, rule-valid career levels across 10 chapters and 10 venues; 7 ranks; 3-star scoring and records.
- 33 Perfect Load optional bonus kits, 12 Nightmare shifts, 3 Festival multi-truck scenarios, UTC date-seeded Daily Shift, endless Truck Tetris queue.
- 5 British commercial vehicles, each with a procedural cutaway 3D model, cab, wheels, door animation and tail lift; 6 liveries and 5 Gaffer crew kits unlock through stars.
- 29 original procedural equipment models with data-driven dimensions, weight, top-load limits, fragility, rotation rules and stacking behaviour.
- 3D touch controls: drag/drop ghost preview, auto-assist, rotate/tip, layer up/down, undo, hint, tap-to-pick-up, orbit, pinch/buttons, reset; keyboard equivalents.
- Animated Gaffer character with blink, mouth-flap, gestures, reactions, 100+ clean/cheeky dialogue lines, subtitles and optional browser speech voice.
- Original Web Audio synth soundtrack, 17 effects and separate music/SFX/voice volume controls; optional haptics.
- 10 animated 3D environments, soft shadows, confetti send-off and open/close truck doors.
- Installable offline PWA with service worker precache, safe-area support, portrait + landscape phone layouts, reduced motion and adaptive/selectable graphics quality.
- Versioned local save with tolerant schema normalisation, corrupt-save backup, daily records, achievements and unlock progression.
- Docker build (Node 22 → unprivileged nginx), compose file, health endpoint, version asset, CI quality + Docker smoke jobs, GHCR publishing, NAS pull-based auto-updater with health rollback.
- Documentation: architecture, research notes, deployment runbook, level validation report, QA report, generated icon set and release screenshots.

### Changed

- Home hero now leaves a clear window for the real 3D truck and Gaffer; viewport framing shifts the scene above the bottom sheet.
- Cutaway cargo floor has a readable grid and no longer gets covered by a solid livery slab. Open door leaves hide during loading and swing in on completion.
- Reworked small-text contrast and labels after axe QA (level list, settings helper text, vehicle copy, manifest subtext, modal kicker).
- Perfect Load target alone awards the third star (no hidden balance-80 requirement).

### Fixed

- Fixed modal pending-state cleanup, Gaffer head feature attachment, floating text-size overflow in achievement icons, and `send` button animation instability.
- Fixed truck selection rebuild caching so a changed livery/vehicle rebuilds; removed a remote font import to keep the game offline and CSP-clean.

### Known limitations

- No physical iPhone pass in this session; WebKit desktop-engine tests are the proxy. Real-device Safari/PWA/audio/60 FPS/thermal checks remain outstanding. See [docs/QA-REPORT.md](docs/QA-REPORT.md).
- Human playtesting and subjective audio balance have not been run.
- Audio is synthesised; Gaffer speech is optional browser speech, not bundled voice clips.

## Earlier internal milestones

These milestones describe the build-in-public roadmap; the public repository starts at 1.0.0.

- **0.1.0** — core 3D packing, Transit/Luton, first levels, ghost preview and touch controls.
- **0.2.0** — all five vehicles, expanded equipment set and procedural vehicle/Gaffer renderers.
- **0.3.0** — 100 levels, career ladder, scoring, unlocks and local save.
- **0.4.0** — Gaffer dialogue, synth audio and ten animated environments.
- **0.5.0** — Daily Shift, Perfect/Festival/Nightmare/Tetris modes, PWA, offline and optimisation.
- **1.0.0** — QA hardening, accessibility, deployment and release documentation.

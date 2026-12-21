# Forklift Frenzy — Flatbed Challenge (v1.7.0)

Forklift Frenzy is a native LOAD OUT mode, opened from a large card on the Home screen. It is not a separate app: it shares the same build, home shell, Gaffer voice system, equipment models, CargoState stacking engine, audio context and device save storage.

## The playable loop

1. Pick a shift (ten, unlocked in order by completing the previous one).
2. Drive the forklift with the left virtual joystick (or WASD / arrows). Steering acts on the rear wheels and the front wheels roll.
3. Hold LIFT ▲/▼ for the mast carriage, TILT for the mast, and SIDE for the carriage. The chains, hydraulic rams, fork carriage, wheels and flashing beacon animate.
4. Drive near a yard pallet and tap **PICK UP**; assist can line the truck up automatically. Fork height is checked.
5. Drive beside the flatbed. A green ghost preview shows the best valid snap. Tap **RELEASE**. `CargoState.findBestPlacement` validates support, top-load and footprint and chooses the balance-maximising placement; `CargoState.place` applies it. The live balance/damage figures are in the HUD.
6. When all loads are on and every truck is valid and above its balance floor, tap **STRAP & SEND** for the result: stars, score, time, damage, balance, confetti and Next Shift.

On the **3.5T Dropside** (Shift 01), the loading-side board — the side facing the
forklift — hinges down using the supplied `dropside35.glb` `Sideboard-1`
`Operate` track before the first lift. It stays down while loading and closes
again on **STRAP & SEND** before the result sheet. The opposite board and
tailboard stay upright. Lifting is interlocked until the board is down, the
left collision boundary follows the board's current outer edge (the existing
0.58 m forklift clearance stays in place), and the procedural fallback uses
the same hinge geometry and timing. No cargo placement, save data or other
flatbed rule changes.

Keyboard: W/S (or ↑/↓) drive · A/D (or ←/→) steer · R/F lift · T/G mast tilt · Z/C side shift · Space/Enter pick or release · H horn · V view · B alignment assist.

## Content

- Forklifts: Standard Counterbalance, Compact Electric Warehouse, Heavy-Duty Counterbalance, Rough-Terrain Forklift, and Telehandler shown as a **future unlock**.
- Flatbeds: 3.5T Dropside, 7.5T Flatbed, 18T Rigid Flatbed, 26T Rigid Flatbed, 44T Articulated Flatbed, Step-Frame Trailer.
- 17 forklift-load definitions using the existing LOAD OUT kit models: 4 Steeldeck stack sizes, pedestrian barriers, Heras stillage, fence feet, short/long aluminium truss, Mojo barrier, deck legs, cable ramp, trackway panel, scaffold tubes, concrete ballast, generator, flight case and equipment stillage. The palette is on a pallet base and stacked decks get a second deck in the visual.
- 7 environments: sunny event warehouse, equipment yard, festival field, stadium, exhibition, London backstage, night-shift floodlights. Each has its own ground/sky colours, boundary markings, cones, bunting and simple hero props. Lighting is deliberately low draw-call.
- Camera modes cycle FOLLOW (default) → ISO overview → CAB (driver-eye) → OVERHEAD. They smoothly lerp; a placement close-up blends the camera toward the target truck and narrows the FOV.
- **Manual look:** drag directly on the game scene to orbit the camera around the forklift (world-space yaw/pitch). The orbit is independent of steering heading and stays put through turns and reverses; tap **VIEW** to return to FOLLOW. VIEW still cycles ISO, FOLLOW, CAB and OVERHEAD.
- Controls: joystick + 6 hydraulic hold buttons, HONK, ASSIST ON/OFF (aligns forklift automatically when picking up), VIEW, PICK UP/RELEASE and STRAP & SEND. All touch targets are 40px+ and laid out around the bottom/safe-area insets. Hub is `touch-action: pan-y` for scrolling; game view blocks browser gestures.
- Feedback: Gaffer subtitle bubble + bundled voice clips where available, brief toast, rear beep, horn, engine oscillator, hydraulic cue, beacon pulse, hydraulic chain animation, confetti, star score card and persistent best-score/stars in `localStorage['loadout.forklift.v1']`.

## Validation

- `tests/forklift.test.ts`: 5 forklifts (telehandler flagged future), 6 flatbeds, 10 sequential shifts, 7 environments, 17 load definitions; all ten level manifests replay through `CargoState.findBestPlacement` / `place` and end valid above the balance floor.
- `tests/e2e/forklift-frenzy.spec.ts`: Home entry → hub (10 shifts / 5 fleet cards) → Shift 01 → virtual joystick pointer drive → keyboard fork lift → four-camera cycling → two real pick/release actions → STRAP & SEND → 3★ modal → saved `FF001` stars → Next Shift → Garage → Home.
- `tests/e2e/forklift-dropside.spec.ts`: Shift 01 hinge before lift, ONLY loading-side GLB track driven, collision boundary at the lowered board, two pick → load → reverse-clear rounds, Follow-camera visibility, closing phase → result on send. Runs on Chromium and iPhone-sized WebKit.
- `tests/e2e/forklift-camera.spec.ts`: drag-to-orbit changes camera but not the forklift, steering does not swing the orbit, VIEW returns to FOLLOW (Chromium + iPhone-sized WebKit).
- Manual Chromium smoke at 390×844: completed Shift 01 in 4.7s sim time with 2,000ish score, balance 100 and zero damage; screenshot set in `.qa/ff-*.png` (local QA folder, not deployed).
- This is an arcade interpretation, not a forklift training sim: alignment is responsive, collisions are simple circles/rectangles, the forklift cannot tip, and weights use the game's existing kg values. iPhone Safari touch/haptics and long-session GPU thermals require the user's physical-phone check (Playwright WebKit is not iOS Safari).

## Soundtrack

The Forklift Frenzy music cue is **Saturday Morning Swagger** (owner-supplied WAV, 34.8s; encoded as AAC for the PWA). It starts when the mode opens, loops across hub and play, follows the Music slider and voice ducking, and the main theme resumes on exit. If the track cannot load, the existing menu theme is the fallback.

# Vehicle review — 22 December 2026

Isolated branch and review build. No main merge or NAS deployment.

## Forklift Frenzy
- 14 shifts (10 existing IDs retained, 4 new outdoor shifts), 7 using the rough-terrain forklift.
- Mud, Mats and a Mission; Trackway Detour; Gravel, Gates and Gear; Last Truck off the Field (two trucks).
- Visibly different firm trackway, gravel, grass and mud; traction modifies drive and steering. Outdoor carriers have separate pickup bays; actual registered cargo models load where available.
- Follow, fork-tip, orbit and alternative views; independent camera control, free-camera zoom, creep, independent lift/tilt/side-shift. C is side-shift, M is free camera. Pause freezes timer and motion. Multi-touch release/cancel clears input.
- All 14 truck manifests verified packable against the truck cargo/balance rules.

## Telehandler Crew
- Four separately selectable challenges: Over the Barrier, Festival Trackway Drop, High Deck Delivery, Last Lift Under Floodlights.
- Real T9 GLB, forward/reverse, boom lift and reach, pallet collection/placement, obstacle clearance, fork view, side/overhead/yard view, pause and saved results.
- All four state-machine solutions tested; original full browser exercise completes. Free driving now supports steering, forward/reverse and real X/Z movement within the fenced yard. The training exercise keeps its marked stop; three later jobs start offset and angled. This is an arcade simulation, not real-machine training.

## Verification
- npm run check: 625 unit tests across 49 files, typecheck, 100-level replay, audio and 182-asset register.
- Production build passed.
- WebKit: existing camera, handling, original telehandler game and touch controls passed; two new vehicle specs passed after fixing landscape pause overlap.
- New rough shift exercised real model load, movement on mud, camera and key separation, pause, pallet placements and dispatch. Test positioning uses the test-only debug interface.
- Desktop / phone-sized browser checks at 390x844, 320x568 and 844x390. Physical iPhone not tested. No claim of full real-world machine simulation.


## Free-driving telehandler follow-up
- Perspective chase camera, drag orbit, zoom buttons and wheel, fork close-up, side and overhead; camera follows the moving T9.
- Actual T9 chassis yaw, rotating wheels, steer pivots and boom rig; moved pallet follows the rotated fork socket, not a fixed screen position.
- Two-dimensional ground movement with chassis/yard/barrier/platform boundaries; pickup and placement require heading and lateral alignment. Hydraulic clearance and stowing rules retained.
- Existing cargo models and festival GLBs used in scene; compact 4-column phone drive/boom controls. Mobile uses inexpensive contact shadow rather than full dynamic shadow.
- Ten targeted unit tests include a steering-only route to pickup from each angled start and all four reachable lift/landing sequences. Browser exercises cover complete training, mobile touch, four challenge selectors, actual lateral motion and camera orbit.
- Still requires a physical iPhone hands-on check. No NAS deployment.

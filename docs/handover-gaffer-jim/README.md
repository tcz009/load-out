# LOAD OUT: The Gaffer animation and audio handover

**Replaces the previous ZIP. The earlier Pocket recordings were the wrong voice and must not be integrated.** This ZIP includes all eight new Jim recordings (ElevenLabs v4); no Pocket audio remains.

Offline integration pack for DeepSeek. Do not merge, deploy or replace the current Gaffer rig without review. The GLB below is for wide shots only; keep the established portrait, voice player and mouth animation for close-ups and gameplay chatter.

## Exactly where these go

| Asset or clip | Trigger | Behaviour |
| --- | --- | --- |
| `gaffer_forklift_intro` (5.458 s) | First fresh Forklift Frenzy level entry, after the yard and dropside setup, before controls and the shift timer start. The current entry is `src/forklift/forklift-frenzy.ts::startLevel`. | Wide camera: Gaffer walks in next to the truck, plants, then waves. Use a safe stage position clear of the forklift path and cargo; once only per mode visit, not retry, next level, or resume. Always expose Skip, and bypass on reduced motion, failed loading, or exit. When done or skipped, restore follow camera, clear stale held controls, and start timer and audio once. Do not wait for the network or audio to give the player control. |
| `gaffer_dispatch_signal` (1.417 s) | After `secureAndComplete` succeeds in `src/ui/app.ts::onSend` → `beginCompletionAnimation`. | Stationary wave beside the truck; fire once, in parallel with the existing straps/doors/horn/results choreography. Do not move cargo or delay results. Not on invalid send, Tetris, or an unfinished multi-vehicle leg. If the shot cannot fit, keep existing completion presentation. |
| Existing portrait | Dialogue and close-ups | Keep the current art and real cue-triggered captions/mouth timing. Do not import a replacement voice or portrait. |

## Model and playback

- `game-assets/gaffer-cinematics.glb`: one skinned character, two named clips. No demo truck, camera, lights or floor. Y-up, authored heading +Z. Use an outer transform for placement/scale/rotation; clips animate the inner root and bones. Intro has ~2.7 units of root travel; dispatch has negligible root motion. Keep the character out of the actual control/collision logic.
- Export size is about 2.5 MB with 90,844 triangles, above the existing main-rig asset budget. Keep this out of the normal Gaffer asset path and default precache. Lazy load at a sensible entry point, reuse/clean up on scene changes, and profile on physical iPhone before enabling by default. If needed, decimate the skinned meshes and re-run the clip tests; keep the current still/voice fallback.
- `blender/` contains the editable source scene. `references/` contains the wide-shot animation and a quick dispatch cut. Do not ship these files in the app bundle.
- Checked with the game's Three.js GLTFLoader and AnimationMixer. `node verify-animation.mjs /path/to/load-out` checks both durations, a lifted foot plus root travel in the walk, raised arm, and planted feet in dispatch. These are asset checks, not installed-game or physical-phone tests.

## Voice and sound

The eight Jim recordings and caption/timing/trigger manifest are in `voice-recordings/`. Keep the current in-game cue whenever a new recording isn't wired or fails. For the intro and dispatch use the new takes **instead of** the old cue, not on top of it. On Skip, play only the existing opener if neither has spoken. Dispatch speech may tail over the existing results; do not delay gameplay, keep results voice queued behind it. Respect captions, the voice toggle, and actual playback completion. No Pocket fallback for these events. The new clips were checked for decode, not verified in the running game.

- Jokes are optional banter, only after a valid placement, never on previews or undo. Use the current banter setting and priority rules, one new joke per build at most. No repeat on resume. If a route doesn't have reliable completion events yet, leave that cue unwired.
- The LED dolly line is **recorded for later**; the independent cabinet-unload job is not part of this handover. Do not announce unloading merely by browsing the inventory.
- `sfx/`: two new light concrete boot takes. Alternate quietly at 0.55, 1.02, 1.49, 1.96, 2.43, 2.89 and 3.22 s in the forklift intro only. Cancel remaining footsteps on Skip or exit. No footsteps for stationary dispatch.
- Reuse existing sounds rather than duplicating them: `kit.truss_pin` and `kit.spigot` for valid joins; `kit.steeldeck_1` for the supported deck; `kit.butterfly_latch` for the final cabinet click; `machine.hydraulic_release` and `kit.butterfly_latch` for a dropside if missing; keep `kit.ratchet`, the correct doors and the vehicle-specific horn unchanged on dispatch. Avoid playing two effects for the same action.

## Integration checklist

1. Test regular, skip, input/timer, retry, exit during loading, reduced motion, and GLB unavailable. Test portrait fallback offline. Navigate through levels without leaked mesh/audio/keyboard state.
2. Finish each of the five truck types and check both sides for clipping with cab, body, doors and camera. Confirm invalid Send does not trigger the animation. Verify results, saved progress and audio reach their normal states.
3. Test Chrome and WebKit at phone widths, then standalone real iPhone Safari. Compare first input, frame rate and memory on the first forklift entry and after retries. Ensure captions don't cover joystick/pallet view. Leave disabled if phone performance regresses.
4. Check new voice against existing takes in game, add asset and audio registrations, run `npm run check` and targeted browser tests. Report on a feature branch only; no merge or deployment without Tommy’s approval.

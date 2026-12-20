# LOAD OUT v1.6.4: Playtest and release plan

**What makes this a game:** Players read a job, make a plan, fit and balance the equipment, strap the load, watch the truck leave and unlock the next job. Real crew kit and loading rules are the hook. Build around that loop, not more menus.

1. **First shift.** Start from Home with a fresh save. Find Job 001, understand valid and blocked drops, rotate kit, undo a mistake, Strap & Send and understand the result and next job. A first-time player should finish without anyone explaining the controls.
2. **Second shift.** Try Lighting Rig and Scenic Shift. The lighting case can take a stack with its wheels down, not tipped; the screen case stays upright. Test small kit and tall scenic pieces for believable scale, shape and contact with the floor. Inspect the raised tail lift, closed doors and departure. Use Blender to fix an individual asset only if its game view still fails.
3. **Next-day return.** Quit, reload and resume an incomplete Career shift and a Tetris run. Check board, undo, queue, scores and locked/unlocked jobs. A closed tab must not run down the Get Out timer. Verify storage-denied wording and a fresh save.
4. **Devices.** Run browser checks on the Mac, then hands-on iPhone Safari and home-screen launch. Check drag/rotate, reduced motion, audio after the first tap, pause, warm/offline load, legibility at the smallest size, and stutters during a packed load. Compare timings under the same conditions.
5. **Reviewer build.** Give one event crew tester and one newcomer the same isolated, versioned build. Ask them to play by themselves first. Record timestamp, device, what they expected, what happened and severity. Fix anything that blocks, loses, or confuses a load before adding more kit.
6. **Ship one build.** After approval, tag the exact tested commit, deploy that version to the NAS with rollback ready, and verify the visible version and a whole Job 001 load from the normal Mac and phone links. Keep the existing saves and a rollback copy. This playtest build is not production.

## 1.6.5 audio check

- Keep the original menu theme. The loading cue is made from the supplied
  `Doors, Horn, Lovely 2.wav` (not the `2-2` alternate). It retains 20 bars,
  41.933 seconds, with a 45 ms wrap crossfade and stereo AAC at 160 kbps.
- Open Job 001 from Home; listen for the cue change, then stay in the bay for
  45 seconds to hear one loop. Check several Gaffer lines at default volume,
  lower the music in Settings, and confirm the title music returns when you
  save and go home. Repeat on a physical iPhone before release.

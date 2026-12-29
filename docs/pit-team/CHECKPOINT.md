# Stage Barriers · The Pit Team — checkpoint

Branch `fix/claude-pit-team`, cut from live `ce41c37` (3.4.37). Local only: not pushed, merged or deployed.
The gate is [acceptance.json](acceptance.json). Only an independent reviewer or Tommy sets a status there.

## What is in it
- `src/plant/forklift-motion.ts` driving, collision, fork entry, load transfer, optional assist (pure, unit tested).
- `src/plant/manual-forklift.ts`, `native-rigid.ts` the approved F25 and BX18 models, views and machine sound.
- `src/barrier/pit-team-plan.ts` layout and the four driven legs. `pit-team-shift.ts` the job itself.
- `src/barrier/pit-fold-linkage.ts` the folding geometry of one section.
- `barrier-shift.ts` sends only the `pit-stillage` job here. Every other barrier job is unchanged.

## Decisions a new session must not undo
- Stock travels as `pit-folded` on `pit-dolly-empty` and opens into `pit-straight-1m`. Never `mojo-front-barrier`.
- Sections are their true 1 m width, so the run is 4 m. The old job stretched them to 1.5 m.
- `led-cabinet-*` models are anchored at their top left corner.
- Fork channels guide an approach that is already square; a poor approach gets no help.
- Assist (B) is optional. A run that used Assist is not evidence of manual driving.

## Tested builds
- `aec7fa5`: project check passed (1,114 tests); WebKit 17/17; barrier jobs 3/3; Chrome 16/17. The keyboard "bring" drive ran past its turning point and jammed on the site limit.
- `c5f0640`: the cause and fix. Joined route pieces repeated a point, so rounding could trap the route follower that both Assist and the test driver use. Three unit tests fail without it. Forklift physics are unchanged.
- `c5f0640` in real browsers: keyboard bring drive Chrome 2/2, WebKit 1/1; flight-case collision Chrome 2/2, WebKit 1/1. The other browser tests have not been rerun on it.

## Restored patch `logistics-native-fleet-v2.patch` (compared, not applied)
It applies cleanly, but only to the shared automatic jobs in `logistics-shift.ts`; the Pit Team no longer runs that scene.
- Already covered in the Pit Team: approved lorry and forklift, folded stock, truck held until loaded, truck returning before transport, tin aboard, one caption clear of the controls.
- Only in the patch: the same upgrades for the other shared barrier jobs. Those still need it, with its own tests, after Pit acceptance.
- Also only in the patch: the two pit jobs show `pit-straight-1m` in the job list instead of `mojo-front-barrier`.

- `46e3893`: manual tilt (T/G) and side-shift (Z/C) in the shared forklift code. New button and key tests pass 4/4 in Chrome and 4/4 in WebKit. With the new levers untouched, the forklift motion was identical to `c5f0640` over 18,683 frames of all four drives (compared before the Assist change below).
- Same build: Assist and the browser driver now raise a load before moving. They used to travel with it about 2 mm off the ground.
- `46e3893` full desktop recording: STOPPED at 6.5 minutes, on the "bring" drive. The dolly had been set down about 4 degrees off square, which the bay accepts, but the planned approach assumed it was square. Project check passed (1,127 tests).
- `d1a1135`: fix for that. 33/33 motion unit tests and typecheck pass. NOT yet built, and not yet run in a browser. Full project check not rerun on it.
- `ec93173` (game code same as `d1a1135`): project check passed, 1,129 tests. Full desktop job recorded start to finish through the menu at normal speed with sound: 719.9 s, 59.8 fps average, 5 frames over 50 ms (worst 83 ms), no page errors, no external requests. Tilt and side-shift used by hand on two loaded drives. Files in `.qa/evidence/round4/`. Its frames have NOT been looked at and nobody has listened to it.
- Next commit: loaded cab view moved past the mast. Offline preview with the real models: mast cover 17% to 4% of the frame on desktop. Six view tests, all failing on the old view. NOT yet seen in a browser. Only the camera changed, so the `ec93173` recording still stands for everything else.
- Overnight patches live on their own branch, `fix/claude-compact-dispatch` in `~/Code/load-out-claude-compact`. Nothing from them is on this branch.

## Dolly angle on the "bring" drive (now completes in the full recording) on the "bring" drive
- Failure: `46e3893`, about 390 s into the full desktop recording. Message "Not lined up with the channels". Forklift at x -2.829, z -12.319, heading 1.585; dolly at x .490, z -12.346, yaw 1.638 (square is 1.571).
- Cause: `delivered()` accepts a dolly up to .3 rad off square, but `assistPlan()` came in along the bay's own axis, so the tines met a channel wall.
- Change: `assistPlan()` in `pit-team-plan.ts` comes in along the dolly's own yaw (`line`, `home`, `runIn`), ground bays only.
- Proof so far: 315 accepted positions, 270 failed before and 0 after, measured just before a small guard for the lorry legs; the unit tests pass with the guard.
- Why it was missed: every browser drive starts from a perfectly placed dolly. Only the full recording joins them up.
- Evidence in `.qa/evidence/round3/` (this Mac only, not in git): jam recording, log, frames, `skew.ts` (the 315-position check; run it from `.qa/`), `play2.ts` (the recorder).

### Attempts (hard limit is three on the same problem, then a fresh specialist)
- Dolly angle: 1 attempt, the drive completed in the full `ec93173` recording.
- Trapped route marker, a different cause on the same drive: 1 attempt, proven in Chrome and WebKit on `c5f0640`.
- If the "bring" drive jams once more in the full recording, treat that as the third failure on this drive. Do not patch it again: hand this section and the evidence to a fresh specialist and ask for a different diagnosis.

### Last good
- `aec7fa5`: last build with full browser runs (WebKit 17/17, Chrome 16/17).
- `c5f0640`: that one Chrome failure fixed and proven.
- `ec93173`: complete start-to-finish desktop recording. Full browser runs not done on it.

## Independent review of `d47c20b`: FAIL
A fresh read-only reviewer failed ART-4, PLANT-3, PLANT-4, FLOW-3, UX-1, UX-2 and PROOF-2, and left nine criteria unproven. Every defect was confirmed in the code. What was done about each:

| Reviewer's defect | Change | Attempt |
|---|---|---|
| Lorry could drive through the forklift | It measures the clear road ahead every step and brakes (`pit-team-place.ts`) | 1 |
| Leaving mid-drive lost the work | Machine, load and lorry are remembered under their own key; the shift's own save is unchanged | 1 |
| Yard open to the north | Site limit across the service road; the lorry still passes | 1 |
| Prompts and levers over the load | At the wheel the prompt sits beside the back button, title and stock count hide, upright levers are one row between the tines | 1 |
| Mast and wheel fill the loaded cab view | Eye moved beside the mast: machine steel 2 to 3 % of a wide picture, was 18 to 25 % | 2 |
| Camera slides on pickup | The lean follows the forks into the channels, so it moves only when the machine does | 1 |
| "Raise the load" shown at CREW DROP | Shown only near the tail | 1 |
| Stock counter wrong during carries | Refreshed as each section leaves or lands | 1 |
| Fence across the carry view | Camera on the open yard side; scored clear of every fence on the whole path | 1 |
| Crew could jump after 30 s | They walked on instead, but through solids: see CREW-1 below | 2 |
| Plain box stage, bare tarmac | Deck, steps, rails, drapes, truss towers and backline from approved stock; slab joints, tyre tracks and stains drawn in code | 1 |

**PLANT-3 cannot be met as worded once a load is on.** The tines are fully inside the dolly's closed fork channels (the tip stops 15 cm short of the far side), so no honest view shows them. They are in view all the way in. Tommy to accept or reword; the criterion was not changed here.

**Reworded on 26 December 2026 by Manuel**, who has Tommy's authority for routine design choices: both fork tips in view on approach and insertion; once enclosed, channel openings, load position and a clear route; a genuine fork or side camera to check engagement; no see-through dolly, no lengthened forks. The old wording is kept in `acceptance.json`. Status stays not verified until there are pictures and an independent review.

## Tilt and side-shift rules
- `tilt` + leans back, `shift` + is the machine's left. Limits are the model's own: 0.14 m, 0.10 rad back, 0.06 rad forward.
- A side-shift the player sets stays until the next set-down or until Assist is switched on. Loads are picked up and set down only on level forks.
- Forklift Frenzy moves both opposite to its labels (`-tilt` leans back for "forward"; `+x` is the machine's left for "right"). Found by reading the code and the model, not changed.

## Next, in this order, one heavy job at a time
1. Look at full-size frames from `.qa/evidence/round4/full-desktop-ec93173.webm` (`.qa/frames.mjs`), above all pickups, carries, bolting and the return.
2. Ask the asset session for the machine; it was told it is free.
3. The static server on port 4391 may still be running; if not, `node .qa/static.mjs 4391 .qa/dist`.
4. `sh .qa/suite.sh` (about an hour; it writes over `.qa/logs/round2`, whose `aec7fa5` logs are already copied to `.qa/evidence/round2/`).
5. `npx tsx .qa/play2.ts phone`, then a fresh independent read-only review against acceptance.json. All 23 criteria are still `not_verified`.
No paid extra usage. No push, merge or deploy.

## Known gaps
- Never played on a real iPhone. WebKit on this Mac is not an iPhone.
- No footstep recording exists in the game, so the crew walk silently.
- View zoom is by mouse wheel only; there is no pinch zoom.
- Nobody visibly takes a bolt out of the tin.
- The browser driver steers with the game's own Assist maths, so it proves the controls work, not that a person finds them easy.

## Run it again
`npm run check`, then `npm run build`, serve it on port 4173 and
`npx playwright test pit-team.spec.ts`. The browser tests drive all four legs by hand at normal speed (17 tests, about 25 minutes per browser).

## Cab controls against the task (after aec275b)

- The first run of the new cab test failed on all three screen sizes: Creep, Horn, Assist and the readout sat over the tines, and tilt/side-shift over the channels on an upright phone.
- Changed: desktop buttons sit beside the stick; sideways phones above the levers; the upright picture is raised 5.5 %.
- The test was also changed, and a reviewer should know it. It used to sample whenever the machine was within 9 m, including turning past the dolly, when stock can cross the edge of the picture. It now samples lining up (dolly ahead, 7 m out until the tips are 35 % in: tines, tips, channels, stock) and all loaded travel (stock only). Loaded travel does not check the channels, which are behind the frame.
- The loaded part caught a second fault: buttons beside the stick covered the carried stock on a sideways phone. Fixed.

## Full run on `fed6519`: two Chrome keyboard failures

The Mac hibernated at 1 % battery during this run (07:24:41 to 08:12:17). The same command carried on after it woke; it was not restarted. Evidence: `.qa/evidence/round7/keyboard-failures/`.

| Test | What happened | Class |
|---|---|---|
| Unload, keyboard only (48.7 min) | 47.6 of the 48.7 minutes were the Mac asleep; the 300 s limit ran out on waking | Environment. No game or test fault shown, but no pass on `fed6519` yet |
| Collect, keyboard only (1.4 min) | Ran wholly after waking. Reached the dolly 24.5 degrees off square, then held forward and full wheel for 20 s | Test driver reacting late, then never backing off. Why it was late is not proven: no timing was logged |

- Replayed on the real physics: the driver finishes with reaction delays up to 150 ms and jams the same way from about 200 ms, or after short freezes. Reading the true wheel angle instead of estimating it made no difference, so that theory is dropped.
- From the logged pose the contact is solid, the game says "Not lined up with the channels. Back off and straighten", and reversing frees the machine at once. Assist then finishes the drive. No restart is needed (PLANT-4). In-game Assist finishes this drive and "bring" at 60 down to 3 frames a second.
- No game code, test or limit was changed. Attempts on this defect: 0.
- To close: both tests unchanged, repeated on a charged, quiet Mac. If "collect" fails again there, the late-reaction explanation is wrong and it counts as a real fault.

**Result of that run:** Chrome 23 of 25 (the two above), older barrier jobs 3 of 3, WebKit 25 of 25. Both keyboard drives that failed in Chrome passed in WebKit on the same build. Logs: `.qa/evidence/round7/full-run-fed6519/`.

## CREW-1: crew walked through solids after 30 s
Found by Codex on `0d848b4`, confirmed here. `crewTo` switched collision off after 30 simulated seconds on one walk.

- Fixed (attempt 2): solids always apply. With no way through the crew stand, keep looking and the player is told. A walk ends only within 30 cm of its real mark.
- `tests/pit-team-crew.test.ts` runs the shift's own crew scripts and checks every step against what is standing there. On the old code the three blocked cases fail at 30 to 31 s; the full build and strike pass on both, with the same walk times. Longest normal walk 11.4 s.
- The full browser results above are for the code before this fix.

## 28 December 2026: the show is called (rule 62)
Maya walks up behind the desks, calls the show and gives a thumbs up, then the lights and crowd shots follow as before. `src/barrier/pit-show-call.ts`; Skip goes straight to the stage. **GUESS:** that the show is called from behind the sound and lighting desks.

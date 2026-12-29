# Truss and Hoists: job plan

Status: PLAN, not built. Sources: the owner's site photos of 28 December 2026 and four earlier truss drawings (kept privately outside this repository).
This is a fictional game job. It gives no loads, ratings or real lifting instructions.
Anything marked **GUESS** is not from the owner and must be confirmed.

## What the references show
- Drawings: long straight runs made from 3 m lengths, with a 1 m piece to finish, and a hoist symbol where each run crosses a roof beam. Handwritten counts of lengths are beside each run.
- Photos: a truss hanging low on chain hoists with crew working beside it, chains running to the roof, moving lights packed close on the roof trusses, yellow warning tape at the open stage edge, white hard hats and hi-vis.

## The shift, in player terms
1. Read the drawing: how many 3 m and 1 m lengths, how many hoists, where they go.
2. Wheel the truss lengths in and lay out the run under its marks.
3. Join the lengths: pins in by hand, tapped home with the hammer, clips on.
4. Bring each hoist to its mark and attach it to the truss. The motor sits down at the truss, its chain runs up to the beam, and the motor climbs with the truss (confirmed by the owner on 28 December 2026). **GUESS: the chain is already up at the beam when the shift starts.**
5. Float the truss to working height, then stop and look: level, clear, nothing caught.
6. Hang the lights while it is low (confirmed by the owner on 28 December 2026). **GUESS: the cable is run at the same time.**
7. Everyone clear, then fly it to the line on the drawing, keeping it level.
8. Tape line and hard hats stay until the area is handed over.

## What the player does by hand
- Finds each pin hole and drives the pin; a half-driven pin is visible and the clip will not go on.
- Works a hoist control with one lever for each motor and one for all. Motors differ slightly, so the truss drifts out of level and the player trims it.
- Watches the floor: if a crew member walks under, everything stops until they are clear.

## Three shifts
| Shift | Run | Hoists | Change |
|---|---|---|---|
| First lift | Two 3 m | 2 | Learn pins, hoists and level |
| Front truss | Five 3 m and one 1 m | 3 | Lights go on while it is low |
| Long run | Eight 3 m | 4 | Uneven motors, busy floor |
The run sizes and hoist counts of the last two are the ones on the owner's drawing.

## The ending (rule 62)
The rigger comes down a rope from a roof beam, undoes it, walks up, says their line and gives a thumbs up. `src/hoists/rigger-down.ts`, on the shared code in `src/render/arrivals`. **GUESS:** which beam, and that the rope stays hanging.

## Reuse, do not remake
- Kit: chain motors, motor cases, slings and shackles, `truss-spigot-pin`, `truss-hammer`, `safety-clip`, festival truss.
- Hanging and aiming lights: `src/plant/lamp-focus.ts`, already used by the scissor lift job.
- Lifting maths and contact: `src/plant/platform-lift.ts`.
- Blueprint: the drawing opens in the existing design, try, build steps.
- Later link: the personal hoist and harness job starts from this truss.

## Questions for the owner
1. Who puts the chain over the beam: a climber, or someone in a lift?
2. Is the cable run along the truss while it is low too?
3. Who holds the hoist control, and what do they shout before it moves?
4. Is anything put on at the end as a back-up, and by whom?
5. Would a rigger come down on a rope with a descender like this one, and is the rope left up afterwards?

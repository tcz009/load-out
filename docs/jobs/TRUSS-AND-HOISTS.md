# Truss and Hoists: job plan

Status: built and playable. The motors-up part at the start was added on 30 December 2026 (rules 71 and 72). Sources: the owner's site photos of 28 December 2026 and four earlier truss drawings (kept privately outside this repository).
This is a fictional game job. It gives no loads, ratings or real lifting instructions.
Anything marked **GUESS** is not from the owner and must be confirmed.

## What the references show
- Drawings: long straight runs made from 3 m lengths, with a 1 m piece to finish, and a hoist symbol where each run crosses a roof beam. Handwritten counts of lengths are beside each run.
- Photos: a truss hanging low on chain hoists with crew working beside it, chains running to the roof, moving lights packed close on the roof trusses, yellow warning tape at the open stage edge, white hard hats and hi-vis.

## The shift, in player terms
1. A plain card says what a truss is and what is to be done, with the drawing (the kit quiz was taken out on 30 December 2026: the owner found the start unclear).
2. **Motors up.** Somebody goes up first to put the motors up: a cherry picker where there is a stage, a scissor lift on hard ground like this hall. Strap round the rigging, shackle, then motor (owner, 30 December 2026). The player:
   - drives the scissor lift from its bay to the yellow box under the first hoist's beam, and stops;
   - waits a moment while the crew member on the floor hands up the end of the chain, then takes the platform up;
   - by hand at the beam: passes the strap up and over, brings the end back underneath, brings the shackle up to both ends, screws its pin in, hangs the chain hook on it;
   - comes right down, moves to the second hoist and does the same;
   - parks the lift in the green box.
   The first shift has two hoists and the player does both. In the longer shifts the player does two and the card says the crew have put up the others.
3. Wheel the truss lengths in and lay out the run under its marks.
4. Join the lengths: pins in by hand, tapped home with the hammer, clips on.
5. Bring each hoist to its mark and attach it to the truss. The motor sits down at the truss, its chain runs up to the beam, and the motor climbs with the truss (confirmed by the owner on 28 December 2026).
6. Float the truss to working height, then stop and look: level, clear, nothing caught.
7. Hang the lights while it is low (confirmed by the owner on 28 December 2026). **GUESS: the cable is run at the same time.**
8. Everyone clear, then fly it to the line on the drawing, keeping it level.
9. Tape line and hard hats stay until the area is handed over.

## Guesses in the motors-up part
Each is one setting, so it is quick to change. `src/hoists/truss-plan.ts` and `src/hoists/truss-rigging.ts`.
- **GUESS:** only the strap, the shackle and the chain hook go up in the lift. The motor stays on its case and later climbs its own chain (rule 29). Asked; not answered yet.
- **GUESS:** the strap goes over the beam once and both ends hang down together, the shackle's pin goes through the two ends, and the chain hook sits in the bow underneath.
- **GUESS:** the crew member on the floor lifts the chain end from its motor and hands it up; the rigger leans over, takes it and hangs it on the front top rail of the lift. The other one then stands back beside the motor.
- **GUESS:** the lift stops just short of the beam, so the chain hangs in front of its rail and never through it.
- **GUESS:** how high this lift goes (platform floor at 6.5 m), and how deep the roof beams are (20 cm, so that a pair of real arms goes round one).
- **GUESS:** where the lift is parked, behind the run.
- **GUESS:** the crew lay their own lengths and the timber blocks once the lift is away.
- **GUESS:** the player does the first two hoists when there are more.
- **GUESS:** padding is tied round the steel under every strap, and it is already there when the job starts. Nobody puts it on in the game.
- The red pipe in the first shift moved 70 cm to the left: it used to hang through the second chain.

## Who is in it
`src/hoists/truss-cast.ts`: approved 3D crew only, nobody made in code. The player is the rigger from the first drive to the last lever. Jake is the other pair of hands. Terry and Colin are the two who walk under the load in the longer shifts. Nobody is ever there twice.
When the truss flies, the rigger has the pickle in the right hand, plugged into the controller, and the left hand on the controller (rule 72 says a pickle or the controller). **GUESS:** both at once at this one. Its green button goes in as the motors run up and the red one as they come down. The player's levers are the same as before. `src/hoists/pickle.ts`.
**GUESS:** Jake watches from the far end while it flies.
Where they stand and what each hand holds is worked out from the job alone: `truss-holds.ts` for the lift and the beam, `truss-ground.ts` for the floor. `tests/truss-holds.test.ts` puts the real bodies in every step and measures the gap from hand to item, the bend of the wrist, and the room to the rail, the beam, the hat, the face and the hammer.
At the end the player's rigger leaves the hoist control and walks out of the picture. Only then does the rigger on the rope appear, so there are never two.

## What the player does by hand
- Works at the roof beam with both hands: strap, shackle, pin and chain hook follow the finger. Nothing plays by itself.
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

## Your own bar
The same hall and the same steps, with a bar the player drew: 16 m, three motors, three lights. There is no drawing screen yet, so for now it is one fixed bar, opened from its card in Jobs, Rigging, or with `#my-first-rig`. It has its own save and no place among the three shifts, so their stars and saves are not touched.
1. Read the drawing. Two motor chains are up already, so the player can see how it should look; they hang the one in the middle and park the lift. Then join the bar and float it, as in the three shifts.
2. Hang each light on its tape and aim it at the cross in its own colour on the floor. The hall floor stands in for the stage floor, made small, so the same angle lands in the same place on both. **GUESS**, for play.
3. Fly it. The card says "Hung by you", or "Hung with the crew" if the crew flew it or aimed a light.
4. "See it at the show" on the card opens the practice stage with that bar in the roof (`#my-first-stage` does the same). Start the show and the whole stage is seen in the player's own lights for six seconds before anything goes wrong. A light that was a little out in the hall is out by about six times as much up there.

- **GUESS:** lights keep about a metre from a motor, which leaves seven places for them.
- **GUESS:** the bar hangs straight below the front truss of the stage roof, on its own motors, with straps round the two bottom tubes.
- **GUESS:** no drums or amplifiers on the practice stage yet, as a pool of light may be drawn where they would stand.
- The performers stand in the pools that were drawn, at least 90 cm apart. Who they are is chosen in one place, `src/venues/performers.ts`; until the band is there in 3D the camera stays 12 m off.
Files: `src/truss/flown-bar.ts`, `src/hoists/own-bar.ts`, `src/hoists/light-shots.ts` (where the picture is taken from), `src/venues/rig-slots.ts`, `src/venues/hung-bar.ts`, `src/venues/first-stage.ts`.

## The ending (rule 62)
The rigger comes down a rope from a roof beam, undoes it, walks up, says their line and gives a thumbs up. `src/hoists/rigger-down.ts`, on the shared code in `src/render/arrivals`. **GUESS:** which beam, and that the rope stays hanging.

## Reuse, do not remake
- Kit: chain motors, motor cases, slings and shackles, `truss-spigot-pin`, `truss-hammer`, `safety-clip`, festival truss.
- Rigging kit made on 30 December 2026 (`scripts/bake-rigging-kit.py`, `RIGGING_KIT`): the pickle and the beam padding are used here. The rope and pulley, the kit bag and the tag line are on the kit shelf only, until the owner says where their crew use them.
- Hanging and aiming lights: `src/plant/lamp-focus.ts`, already used by the scissor lift job.
- Lifting maths and contact: `src/plant/platform-lift.ts`.
- Blueprint: the drawing opens in the existing design, try, build steps.
- Later link: the personal hoist and harness job starts from this truss.

## Questions for the owner
1. Answered 30 December 2026: someone in a cherry picker or a scissor lift. Still open: does the motor body stay up at the roof, or only its hook?
2. Is the cable run along the truss while it is low too?
3. Answered 30 December 2026: the rigger, on a pickle or the controller. Still open: what do they shout before it moves?
4. Is anything put on at the end as a back-up, and by whom?
5. Would a rigger come down on a rope with a descender like this one, and is the rope left up afterwards?
6. Is there padding between the strap and the steel, and who puts it on?
7. Does the rigger hold a pickle and stand at the controller as well, or is it one or the other?
8. Where do the rope and pulley, the kit bag and the tag line come in?

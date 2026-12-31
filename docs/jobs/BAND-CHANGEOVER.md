# Band Changeover: job plan

Status: PLAN, not built. Sources: the owner's site photos of 28 December 2026 (kept privately outside this repository) and the existing band stage reference.
Anything marked **GUESS** is not from the owner and must be confirmed before it is fixed in the game.

## What the photos show
- A running order with, for each act: load in, riser, changeover start, end and length, then set time.
- Changeovers of 5, 15 and 30 minutes, 15 being the usual one. Some acts have no riser at all.
- Where an afternoon act has both, its riser time is 25 minutes after its load in. What that time marks is a question for the owner.
- A rolling riser: decks on truss-style frames with castor legs, steps with a handrail, impact drivers on top, green tape marks on the stage floor, blowers and cables beside it.
- Crew pushing a tall trolley of decks across the stage.

## The shift, in player terms
1. Read the running order: who is off, who is on, how long there is.
2. The act finishes. Unplug and clear the front line: microphones, wedges, pedalboards. Confirmed by the owner on 28 December 2026: the front line is cleared first, then the riser rolls off.
3. Brakes off, push the old riser off into the wing. The player steers it; a second crew member is on the far corner. It is parked at the side of the stage, clear of the way on (confirmed by the owner on 28 December 2026).
4. Push the next act's riser on, already built and dressed off stage, and stop it on the green marks.
5. Brakes on, all four castors. Steps back against the riser.
6. Set and plug the front line from the stage plan.
7. Line check: each channel is called and answered. **GUESS: checked before the stage is cleared.**
8. Everyone clear, stage manager gives the go, the act walks on.
9. With the next act playing, strip the old riser in the wing (confirmed by the owner). **GUESS: how the riser itself is broken down.**

## What the player does by hand
- Steers the riser: slow to start, slow to stop, swings on its castors, bumps are counted.
- Stops it on the marks: a good stop is square and close, not merely near.
- Brakes, plugs and steps are touched at the real place on the model.
- The clock only asks for calm speed. Running late costs the tip, never the save.

## Three shifts
| Shift | Time | Change |
|---|---|---|
| Quick turn | 5 minutes on the board | No riser: front line only |
| The usual | 15 minutes | One riser off, one riser on |
| Headliner | 30 minutes | Two risers, a crowded wing, a prop to bring on last |
Board minutes are shortened for play.

## People, pace and ending (30 December 2026)
- Terry is the player, the rigger is the second stagehand, Maya is the stage manager and gives the go. The act are still plain people: no finished band exists yet.
- Everybody walks at 1.55 m/s, slower with something in their hands, and turns at 3 radians a second. The clocks are 195, 375 and 585 seconds, longer by the extra walking, so being on time is as hard as it was.
- When the job is done the DJ claps their way out of the wing to the front of the stage, says their line and gives a thumbs up, then the act have the stage and the card comes up. **GUESS: that a DJ or host brings the act on.**

## Finding the way (31 December 2026)
- The yellow pointer leads along a way that can be walked: to the next clear corner first, then to the thing itself, with the metres still to walk. It goes round kit, the towers, mic booms at face height and anybody who has stopped. The planner is shared by every job (`src/render/way-ahead.ts`). Pushing a riser still shows the bay or the marks.
- The label sits above or beside the thing, clear of the player and of the thing (`src/render/way-label.ts`).
- The back truss stands right back at the drape, z -5.22, so that its tower is out of the way of the old drum riser: at least 13 cm of air. Lamps, beams, cables and shadows hang on the same line and moved with it. The towers are solid for everybody.
- The camera slides or swings clear when a tower would come between it and the player.

## Reuse, do not remake
- Kit: `band-*` models, festival decks, deck trolley and rolling riser from the photo kit.
- Driving: `src/plant/drive-controls.ts` and the collision maths in `src/plant/forklift-motion.ts`.
- Running order and touring acts: `src/touring/` (fictional acts only).
- Channel list: the band changeover plan in `src/crew-contracts/contracts.ts`.

## Questions for the owner
1. On the sheet, what is the riser time: the riser being built, or going on stage?
2. Who pushes a riser, how many people, and who calls it?
3. Green tape: one colour for each act?
4. Does a host or DJ come out to bring the next act on, and from which side? (Now: the DJ, from the wing the kit goes off into.)
5. What do stagehands wear on a changeover at a festival: blacks, hi-vis, a helmet? (Now: Terry in a hi-vis, the rigger in blacks, harness and white helmet.)

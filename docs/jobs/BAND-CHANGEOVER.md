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

## Reuse, do not remake
- Kit: `band-*` models, festival decks, deck trolley and rolling riser from the photo kit.
- Driving: `src/plant/drive-controls.ts` and the collision maths in `src/plant/forklift-motion.ts`.
- Running order and touring acts: `src/touring/` (fictional acts only).
- Channel list: the band changeover plan in `src/crew-contracts/contracts.ts`.

## Questions for the owner
1. On the sheet, what is the riser time: the riser being built, or going on stage?
2. Who pushes a riser, how many people, and who calls it?
3. Green tape: one colour for each act?

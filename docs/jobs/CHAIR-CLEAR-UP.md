# Chair Clear-up: job plan

Status: all three shifts play from start to finish on branch `feature/chair-clear-up`, with the stack mover and the three shared crew buttons (next move, whole job, crew speed). Carrying a stack on your back and the clipped chairs are not built yet. See "How it is built" below. Asked for by the owner on 28 December 2026. Source: one site photo (kept privately outside this repository).
Anything marked **GUESS** is not from the owner and must be confirmed.

## What the photo shows
- A black hall after an event: dozens of padded chairs with chrome legs, left at all angles, some still in part rows.
- A wheelie bin by the wall and crew in hi-vis.

## Confirmed by the owner, 28 December 2026
- **Chairs first, cleaners last.** The rubbish and the floor are done once the chairs are clear.
- **Stacks are 8 to 10 chairs.** Shift 1 uses 8, the busier two use 10.
- **Stacks move on a chair stack mover**, a little two-wheel trolley, one stack at a time.
- **Or on your back.** Stand with your back to the stack, one hand on the top chair (or as high as you reach) and one on the bottom, lean forward so it comes off the floor, and walk.
- **Most chairs just stand side by side; some come with plastic clips** that join them.

## The shift, in player terms
1. The hall has emptied. Pick up a chair, tip off whatever was left on it, and set it square on the stack. **GUESS: rubbish on a seat is tipped on to the floor for the cleaners (`seatRubbish`).**
2. Move the stacks to their store bay, straight and counted, and find the last chair.
3. Swap to the cleaners, who are their own crew: rubbish in the sack, sweep the floor, wheel the bin out.
4. Shift 3 only: back to the chair crew for two new rows. **GUESS: rows go out after the floor is clean (`rowsAfterClean`).**
5. Lights off.

## What the player does by hand
- Drags a chair onto the stack: square lands with a clean click, crooked makes the stack lean.
- Carries two or more at once for speed, with more wobble.
- Works the stack mover: arms in square under the bottom chair, tip it back to the balance point, steer it with the stack leaning on the frame, stand it up on the mark and draw out. Let go early and it sits down; too far and the top chairs shift.
- Takes corners gently: tall stacks sway and catch on chairs left in the way, so clearing a path first is the clever move.
- Counts the last bay, and finds the one chair left behind the curtain.

## Three shifts
| Shift | Chairs | Change |
|---|---|---|
| Tidy rows | 24 | Learn to stack and wheel |
| What a mess | 48 | Chairs everywhere, clear a path first |
| Next event in an hour | 60 | Clear, sweep, then set two neat rows for the next event |

## Reuse, do not remake
- Seating Crew: counting and row marks.
- Cleaning: litter and bins from the festival life work, plus the existing wheelie bin.
- Made for it: the two-wheel stack mover (`scripts/bake-chair-stack-mover.py`, plain, no make copied) and a padded stacking chair with chrome legs that sits properly on itself. The game's present chairs fold, so they cannot be stacked like the ones in the photo.
- Draw the chairs as instances, so sixty cost about the same as one.

## Questions still open
1. When there is rubbish on a seat, is it tipped on the floor for the cleaners, or does it go straight in a sack?
2. Are the new rows put out after the cleaners have finished?

## People, pace and the ending (30 December 2026)
- Finished 3D people, nobody twice: Colin (the player), Jake and Maya on the chairs, Rosa (the player as a cleaner) and Terry on the cleaning, Sam for the last look. The third cleaner on the busiest shift stays plain.
- Everybody walks at 1.55 m/s, the player too. With one chair 1.45, two 1.25, an empty mover 1.5, a full one 1.35, the bin 1.3. All in `PACE` in `chair-job.ts`. Sway is scaled so a corner is as hard as it was.
- To keep the job from dragging, one of the crew now helps on the first shift and two on the second, on the chairs and the count.
- An empty mover left in front of the bay is asked to be moved, because nobody else can put a stack down there.
- At the end two banks of lights go off, Sam walks along the bay with a clipboard, looks the stacks over, ticks the sheet and turns round to say so. Then the last bank goes off and the card comes up. The clipboard and the last look are a **GUESS**.

## How it is built
- `src/chairs/chair-plan.ts`: the hall, the three shifts and the settings below. `chair-job.ts`: the rules, with no pictures in them. `chair-assist.ts`: "Crew does it". `chair-push.ts`: steering a mover or the bin, used by it and by the rest of the crew, who take turns with the player at the full stacks. `chair-hall.ts`: the picture. `chair-clear-up-shift.ts`: the screen and controls. `chair-save.ts`: keeping the place.
- The choices are one line each in `SETTINGS`, and a test finishes a shift with every one of them turned round:

| Setting | Built as | Whose word |
|---|---|---|
| `stackHeight` | 8 | owner, 8 to 10 |
| `laterHeight` | 10 | owner, 8 to 10; shifts 2 and 3 |
| `movedBy` | trolley | owner: the two-wheel stack mover, one stack a trip |
| `chairsLink` | false | owner: most do not; the clipped sort comes later |
| `first` | chairs | owner |
| `seatRubbish` | floor | guess |
| `rowsAfterClean` | true | guess |

- Everybody in the hall uses the shared pedestrian rules. `hallSolids` lists every chair, stack, wall and piece of kit, the movers and the bin; the tests follow every stride of all three shifts, and three hundred blind charges about each hall.

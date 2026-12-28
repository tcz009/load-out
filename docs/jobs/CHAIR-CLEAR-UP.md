# Chair Clear-up: job plan

Status: all three shifts play from start to finish on branch `feature/chair-clear-up`; the three shared crew buttons are still to be added. See "How it is built" below. Asked for by the owner on 28 December 2026. Source: one site photo (kept privately outside this repository).
Anything marked **GUESS** is not from the owner and must be confirmed.

## What the photo shows
- A black hall after an event: dozens of padded chairs with chrome legs, left at all angles, some still in part rows.
- A wheelie bin by the wall and crew in hi-vis.

## The shift, in player terms
1. The hall has emptied. Rubbish off the seats first. **GUESS.**
2. Unlink any chairs still joined in rows. **GUESS: this type links together.**
3. Pick up a chair, set it square on the stack, and keep each stack to its height.
4. Tip the stack onto the chair trolley and wheel it out through the gaps. **GUESS: moved on a trolley.**
5. Park the stacks in their store bay, straight and counted.
6. Sweep the floor, wheel the bin out, lights off.

## What the player does by hand
- Drags a chair onto the stack: square lands with a clean click, crooked makes the stack lean.
- Carries two or more at once for speed, with more wobble.
- Steers the loaded trolley: tall stacks lean on corners and catch on chairs left in the way, so clearing a path first is the clever move.
- Counts the last bay, and finds the one chair left behind the curtain.

## Three shifts
| Shift | Chairs | Change |
|---|---|---|
| Tidy rows | 24 | Learn to stack and wheel |
| What a mess | 48 | Chairs everywhere, clear a path first |
| Next event in an hour | 60 | Clear, sweep, then set two neat rows for the next event |

## Reuse, do not remake
- Seating Crew: chair trolley, counting and row marks.
- Trolley steering: the riser motion being written for the band changeover.
- Cleaning: litter and bins from the festival life work, plus the existing wheelie bin.
- Needed: one new model, a padded stacking chair with chrome legs that sits properly on itself. The game's present chairs fold, so they cannot be stacked like the ones in the photo.
- Draw the chairs as instances, so sixty cost about the same as one.

## Questions for the owner
1. How many chairs go in one stack?
2. Trolley, sack truck or carried?
3. Do these chairs link together in rows?
4. Rubbish first, or chairs first?

## How it is built
- `src/chairs/chair-plan.ts`: the hall, the three shifts and the four settings below. `chair-job.ts`: the rules, with no pictures in them. `chair-assist.ts`: "Crew does it". `chair-hall.ts`: the picture. `chair-clear-up-shift.ts`: the screen and controls. `chair-save.ts`: keeping the place.
- The four guesses are one line each in `SETTINGS`, and a test finishes a shift with every one of them turned round:

| Setting | Built as | Question |
|---|---|---|
| `stackHeight` | 8 | 1 |
| `movedBy` | trolley | 2 |
| `chairsLink` | false | 3 |
| `first` | rubbish | 4 |

- Everybody in the hall uses the shared pedestrian rules. `hallSolids` lists every chair, stack, wall and piece of kit, the trolley and the bin; the tests follow every stride of all three shifts, and three hundred blind charges about each hall.

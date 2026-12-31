# Rubbish Round

Workshop > Build an event > Rubbish Round. Three shifts. Code in `src/refuse`.

## Order of work

| Step | Where it comes from |
| --- | --- |
| Site bins fill up while the show is on | KNOWN |
| Pull the full black bag out and tie it, put a new one in | KNOWN |
| Carry the full bag to a big bin and drop it in | KNOWN |
| Big bins stand behind the stalls during the show | GUESS |
| Lorry waits for the public to go and the roads to open | GUESS, one setting: `LORRY_COMES` |
| Lorry reverses to the bins with a banksman | GUESS |
| Cleaners wheel the big bins to the lorry, one at a time | GUESS |
| The big bin hooks on the back of the lorry | KNOWN |
| The lorry's own crew hook it on and work the lever | GUESS, one setting: `HOOKS_BINS` |
| The lift tips the bin into the lorry and brings it down empty | KNOWN |
| The empty bin goes back where it stood | GUESS |
| The lorry takes the rubbish off site | KNOWN |

Nothing in the game tells the player that a guess is how it is really done.

## What the player does

Walks and carries bags through the crowd, holds the button to tie, line and drop, backs the lorry in with the banksman, steers a loaded big bin on its swivel wheels up to the hooks, works the lift lever (raise, tip, shake, lower) and drives the lorry out. The crew can take the next move or the whole job at any time.

## People, pace and the ending

- Everybody walks at 1.55 m/s, the player included; 1.35 with a full bag, 1.3 behind a big bin (`PACE` in `refuse-sim.ts`).
- Finished people: Jake is the player, Terry the cleaner beside them, Colin and the rigger come with the lorry, Rosa has the bar. The other cleaners and the public stay plain and are never the close shot.
- The lorry crew open the near side door, climb up and pull it to (`cab-door.ts` cuts the door out of the model's cab).
- When the crew are given a lorry that is off its line they pull forward on to it and come back again. Nothing is put back by hand.
- Reversing by hand: the last 2.4 m is a crawl. Sent forward to come again, the wheel gets lighter in the player's hands each time, and nobody is told to pull forward into something that is already against the nose. So a player who answers one to two seconds late still gets it parked.
- At the end Rosa walks over from the bar with the last cup, drops it in the clean bin and calls last orders.

## Questions for Tommy

Not answered yet; the game's guess is in brackets.

1. Do the big bins stand behind the stalls during the show? (Yes.)
2. Does the lorry wait until the public have gone and the roads are open? (Yes.)
3. Who hooks the bins on and works the lever, the lorry's own crew or the cleaners? (The lorry's crew.)
4. Does a banksman see the lorry back, and are they off the lorry? (Yes, the second of its two crew.)
5. Do the empty big bins go back where they stood, or leave with the lorry? (Back where they stood.)

## How it is put together

- `refuse-plan.ts`: every place, count, setting and step.
- `refuse-sim.ts`: the whole job with no drawing, played headless by `tests/refuse-round.test.ts`.
- `lorry-drive.ts`: driving, parking and the lift. `refuse-banksman.ts`: signals and standing place, on their own.
- `refuse-scene.ts`, `refuse-art.ts`, `refuse-job.ts`: picture, kit and screen.
- Kit: `scripts/bake-refuse-kit.py`.

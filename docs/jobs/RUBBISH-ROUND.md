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

## How it is put together

- `refuse-plan.ts`: every place, count, setting and step.
- `refuse-sim.ts`: the whole job with no drawing, played headless by `tests/refuse-round.test.ts`.
- `lorry-drive.ts`: driving, parking and the lift. `refuse-banksman.ts`: signals and standing place, on their own.
- `refuse-scene.ts`, `refuse-art.ts`, `refuse-job.ts`: picture, kit and screen.
- Kit: `scripts/bake-refuse-kit.py`.

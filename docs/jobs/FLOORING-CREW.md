# Flooring Crew: job plan

Status: slice 1 of shift 1 built (28 December 2026): a short matting road over grass, driven and laid by hand. The first version of the job stays reachable from the card as "First version" until this one is accepted.
KNOWN means the owner said so on 28 December 2026. **GUESS** must be confirmed before it is fixed in the game.

## The real order
1. The truck stands on hard ground with full pallets. KNOWN.
2. The forklift brings one to the edge and holds it up. The crew take the first mats straight off the forks and lay them (rule 56). KNOWN.
3. Once enough is down, the pallet is set on the laid part and the forklift goes for the next (rule 57). KNOWN.
4. The crew lay outwards from the pallets, on what is already down (rule 35). KNOWN.
5. A full one goes down near the new edge and the empty is taken away, back on the truck, counted (rules 6 and 57). KNOWN.
6. The mats are joined. KNOWN for stadium matting: locked with a little key (rule 60). **GUESS** that site matting is the same.
7. The first vehicle drives over. **GUESS** what it is; a 7.5 tonne truck here, with Colin the delivery driver at the wheel (rule 62). Colin pulls up on the new mats, speaks from the open window and gives a thumbs up.

## What the player does by hand
- Drives the forklift: forks into the pallet on the truck, out to the edge, holds it steady at the height the crew can reach.
- Sets the load on the laid part when there is enough of it. Too early and it is soft ground; too late and the crew stand waiting.
- Gets down, takes a mat, walks it to the green outline, drops it square, kicks it flush if it is out, and turns the key, letting go on the green.
- Takes the empties home. When the last mat is down the crew get off the road.
- Late costs the tip, never the job.

## Who is on it
The rigger is the player, in the cab and on foot; Lee and Maya lay; Sam looks in and Colin drives the first vehicle, so nobody is there twice. Everybody walks at a site pace, a bit slower with a mat. In the first version Lee and Maya carry each sheet from the stack at a walk and come back for the next.

## Still a GUESS, nearly all in `src/flooring/mat-plan.ts`
- 26 mats on a pallet. The real load is far more. A pallet stands in for the stillage: no approved stillage model takes a mat this size.
- Joined as they go, with two turns of a key on each mat.
- Two people laying, plus the driver when they get down.
- How a gang splits the work. Here everybody fetches their own mats off the same pallet, and nobody has a fixed side or a fixed row. Before setting off each one looks where the others will be, then waits a moment or takes another way.
- Mats are fetched for a place that is about to be ready, so nobody walks back empty to wait. If the one ahead is held up, two people with mats swap places.
- With a mat off the pallet everybody takes a short step straight back before turning, so it does not swing through the stack.
- Whoever has nothing to do for a moment waits at the side of the road, off the way to the mats.
- The driver lays a few until 11 mats are down, and only then goes for the second pallet; sooner and they would sit there holding it.
- Which corner is first: here the near left, working across and then forward.
- The machine keeps its wheels off the grass.
- No bands on the stack and no edge ramps are shown.
- The time before the first vehicle.

## Nobody through anybody (rule 2)
No person and no mat in anybody's hands goes through another person. The looking ahead is in `src/plant/book-ahead.ts` and any job on foot can use it; `tests/mat-round.test.ts` watches the whole job. Whoever is held up always has a way out: another way round, a step back, a colleague who steps aside, or a line on the screen that says who needs room. The player is never moved by force.

The player never waits long for the crew. All of this is **GUESS**, chosen by the builder and not by the owner:
- One open place is always kept for the player when they are on foot, and a place somebody has only set off for becomes theirs if there is no other.
- Whoever is stood by the player, by their place or on the straight line to it steps aside once the player has waited 0.8 s.
- Somebody knelt finishes the connector they are on, gets up, makes room and comes back for the other one. Nobody gets up half way through a turn of the key.
- Whoever the player is waiting for looks round at them. Nobody says anything new.
- The player goes along the free side of somebody in their way and stops only when they walk at the middle of them, within 12 cm.
- A mat let go of out of line lands up to 0.3 m out, as before, but never on one of the crew: it lands less far out, or there is no DROP IT until they have moved.

## Later slices
Bringing it all back up, and more forklifts on a bigger area (rule 58).

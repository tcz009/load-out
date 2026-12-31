# Cable Crew: job plan

Status: slice 1 of shift 1 built (28 December 2026): the pull and the crossing. The first version of the job stays reachable from the card as "First version" until this one is accepted.
KNOWN means the owner said so on 28 December 2026. **GUESS** must be confirmed before it is fixed in the game.

## The real order
1. The truck comes in. Not built yet.
2. The kit comes off. Not built yet.
3. The pull. KNOWN: long cable mostly travels in wheeled trunks, some of the shorter ones on reels. It is pulled from either end; power from a generator probably starts at the generator. Shift 1 is a signal cable, so both ends are open.
   KNOWN, 30 December 2026: the trunk is a black wheeled flight case, and the cable comes out of the TOP with the lid open. Each end also has a tall slot under the lid. The cable does not go through it.
4. The crossing. KNOWN: really the ramps go down first, but often the cable is there and the ramps go in after. Either way it is covered before the public come in.
   KNOWN, 30 December 2026: the ramps come on a pallet. A forklift drops a stack of them, and the crew carry from there (rule 77). Each piece is carried once, from the pallet straight to its place. The forklift is seen doing it as the trunk is pushed; a job opened again has the pallet down already.
5. Tidy. 6. Plug and test. 7. The show. Not built yet.
8. Cable back in the trunk in a figure of eight. KNOWN, not built yet. The pile in the open trunk is already drawn that way.

## What the player does by hand
- Pushes and steers the trunk to either end and parks it.
- Fetches ramp pieces from the pallet by the generator, one at a time, and slides each one in square until it clunks. The second person does the same with up to two of the four, never into the place the player is going to. The player always has at least two to lay.
- Takes the cable end and walks it out. They step up, reach down for it and bring it up to the shoulder, and at the other end lay it on the ground: it never moves without a hand on it (`tests/cable-hands.test.ts`). It gets heavier with length and at every corner; hugging the kit snags it, and stepping back and flicking it frees it.
- Lifts the cable into each ramp and holds the lid shut.
- The gates wait until every lid is shut. Late costs the tip, never the job.

## Still a GUESS, all in `src/cable/cable-plan.ts`
- The ramps have lids that are pressed shut.
- A caught cable is freed by stepping back and flicking it.
- The time before the gates open.
- Which way the forklift comes and goes, and who drives it (`src/cable/pallet-drop.ts`, `FORK_DRIVER`): it sets the pallet down as the job starts and leaves along the path by the way out. It waits for anybody in its way, and no ramp or cable goes down in front of it. GUESS, `LANE`: the driver waits for people on foot. It stays by its pallet, beacon going, until the trunk is through to front of house or has gone up to the stage end; once it has set off backwards, a trunk stops short of the lane until it is out.
- Where the pallet stands (`STACK`), and that the second person takes two of the four (`MATE_LAYS`).
- Every number in `PULL`: chosen for how the pull feels, not measured.
- Joining two lengths: a switch only, not built.

## The case
`cable-flight-case`, baked by `scripts/bake-cable-case.py` to the sizes of `TRUNK`. Box, lid, castors and wheels are separate parts. The word CABLE is the game's own stencil.
- The slot in each end is drawn and never used: nobody has said what it is for.
- **GUESS:** it is pushed with the heels of the hands on the end of the lid, and the folding handles are for lifting.
- **GUESS:** the lid is hinged on a long side, away from the side the cable comes over.
- **GUESS:** while one closes a ramp, the other kneels at the next one along and steadies it by the edge of its open lid; at the last ramp they steady the one that is shut already.
- **GUESS:** the inside is plain dark lining, with no dividers.

## Questions for Tommy
Not answered yet; the game's guess is in brackets.
1. Who really opens the gates, and on whose word? (Lee from security opens them, once the crew are off the path.)
2. Is one gate leaf opened first, or both together? (One, pushed inwards.)
3. Who plugs in and tests the cable run, and when? (Not in the game yet.)
4. Do the cable crew stay and watch, or leave before the gates open? (They step off the path and watch.)
5. What is the slot in each end of the cable case for? (Drawn, not used.)
6. Where do you put your hands to push one: the end of the lid, or the handles? (The end of the lid.)
7. What does the second person do while the first closes a ramp? (Steadies the next one along.)

## The yellow pointer
`src/cable/cable-way.ts`: it leads along a way that can be walked, corner by corner, with the crew's own route finder and the job's own solids. The metres are walking metres. A ramp in the arms or the trunk gets more room. While the cable can still be fetched before the ramps, a second, quieter pointer leads to the cable end. `tests/cable-way.test.ts` and the browser player only ever go where it points on foot.

## Nobody left standing with a ramp
`tests/cable-standoff.test.ts`: the player stands, or pushes, anywhere round the pallet, the way and the places.
- Nose to nose, the one with the ramp takes a slow half step back, then a wider way round. Turning on the spot would swing the ramp into the other person.
- Somebody within a metre of where a ramp goes: the mate comes round further out and walks straight in. Somebody right on it: another place after two seconds, or, with no other place, the mate asks them to move.
- The last place is the mate's too, unless the player is on the way with a ramp for it.
- One clock on the result: whenever the second person wants to go on and has got nowhere for 1.4 seconds, whoever is in the way, it is always they who make way (2.6 seconds when it is the player's turn). First round by the other side, then right out of the way. They step nowhere the plan has not found free, never into plant, cable or a ramp, and keep to the side they chose. `tests/cable-leant-on-*.test.ts` plays 2,000 where the player leans on them.

## Next: a drum run (rule 67, not built yet)
KNOWN: thin cable also comes on metal drums, run out from a trolley walked along or from a stand with the end pulled. The choice depends on the run. Build the trolley first, then the stand.
**GUESS:** long runs get the trolley and short ones the stand; it is wound back in with the cranked handle.

## Later shifts
The player drives the forklift that sets the pallet of ramps down. Not built.
More crew on a longer run, as many as are booked (KNOWN). Night work by head torch and diesel lighting towers (KNOWN).

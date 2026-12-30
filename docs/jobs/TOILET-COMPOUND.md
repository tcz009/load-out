# Toilet Compound: job plan

Status: PLAN, not built. Asked for by the owner on 28 December 2026. Sources: the owner's site plan and site photos (kept privately outside this repository).
The game layout is invented. The real plan is not copied here.
Anything marked **GUESS** is not from the owner and must be confirmed.

## What the photos show
- A drawing of one fenced compound: three rows of toilets, with larger units marked A at the row ends (accessible toilets).
- Two rows stand back to back with their doors facing outwards. The third row stands on its own.
- Loose units sit in the gap between the two back-to-back rows. These are the urinals (confirmed by the owner on 28 December 2026). Short fence runs close the ends of that gap.
- Two water points stand just outside the fence, each in its own small square.
- On site: a straight row of toilets on grass, Heras in blocks with green cloth, a hand cleaning stand by the way in, and an attendant in hi-vis with a bucket and bags.

## Who does what
Confirmed by the owner on 28 December 2026: the toilet company's own crew put the toilets in place, then site crew do the rest.
- **Toilet crew** (steps 1 to 4): the player is on the forklift. They have their own work clothes, so the change of crew is plain to see. The urinals are the toilet crew's too (confirmed by the owner on 28 December 2026). Accessible units are only picked up from behind, because the ramp is at the front (confirmed by the owner on 28 December 2026).
- **Site crew** (steps 5 to 8): the toilet crew pull out, the forklift leaves the compound, and the player carries on with the Heras.

## The shift, in player terms
1. Open the drawing and see the marks on the grass: rows, door side, accessible ends, way in.
2. Collect toilets from the delivery and set them down on their marks, one at a time, straight and touching line. They are driven in by forklift, one on the forks at a time (confirmed by the owner on 28 December 2026).
3. Put the accessible units at the row ends, on the level side, with clear room at the door.
4. Set the urinals in the middle, between the two back-to-back rows.
5. With every unit on its mark, put the Heras round it (toilets first, then the fence: confirmed by the owner on 28 December 2026): blocks, panels, then clips last with the podger or rattle gun, as the owner already set out for the Heras job. Leave the way in open.
6. Set the hand cleaning stands and connect the water point. Site crew connect the water (confirmed by the owner on 28 December 2026). The water goes on before the scrim (confirmed by the owner on 28 December 2026).
7. Hang the green cloth scrim on the fence last, after the clips (confirmed by the owner on 28 December 2026).
8. Final walk: every door opens, every unit is level and stocked, then hand over to the attendant.

## What the player does by hand
- Drives each unit in and lines it up. A tall light unit sways on the forks, so rough driving shows.
- Turns each unit the right way: a door facing the back of another row is a plain, funny mistake and easy to undo.
- Pulls the cloth tight along the fence and ties it.
- Opens each door on the final walk.

## Driving with one on the forks
From the owner, 28 December 2026 (rule book, 8 to 11):
- You cannot see past a toilet. Turn round, reverse the whole way, then nose in for the last bit. The crew's own driver does this every time.
- A banksman sees the driver in on that last bit, standing where the driver can see them.
- Going forwards is fine too, with your head out of the side. It is never marked down.
- Lean to the side with the closest hazards first, keep swapping, and check both sides at the very end.

Where it lives, shared by any job on this forklift: `src/plant/reverse-view.ts` (looking back), `src/plant/reverse-run.ts` (the way round), `src/plant/banksman.ts` (what to signal, where to stand), `src/plant/lean-out.ts` (head out of the side).
**GUESS**, all in the `BANKSMAN` table at the top of `banksman.ts`: the shape of each signal and its word, that the banksman takes over 7 metres out, and that they stand 2.4 metres to the side. `CREW_CARRY` in `toilet-run.ts` turns the crew's own way across back to forwards.

## Three shifts
| Shift | Units | Change |
|---|---|---|
| First row | 5 and one accessible | Straight line, one way in |
| Back to back | Two rows of 5, accessible ends, urinals between | Doors must face out, tighter driving |
| Doors open soon | Three short rows, fence, cloth, water, hand cleaning | The full compound before the crowd arrives |

## Reuse, do not remake
- Models: `welfare-portable-wc`, `welfare-access-wc`, `welfare-urinal-pod`, `welfare-handwash-station`, `welfare-water-ibc`, water hoses, Heras panels, blocks and clips.
- Being made: green cloth for a Heras panel (photo kit).
- Driving: the existing forklift controls and motion. Fence: the existing Heras job, not a second fence system.
- Later link: the festival cleaners and visitors can use the finished compound.

## People, pace and the way they leave (30 December 2026)
- Finished 3D people, nobody twice: Maya (the player on site crew), Jake (their mate), Colin (the banksman), the rigger (the toilet company's second hand) and Sam (the attendant it is handed to). The other two of site crew are plain and stay further off. Terry drives the forklift. Jim's ending is untouched.
- Everybody walks at 1.55 m/s with empty hands, the player too. With a block 1.25, a Heras panel 1.2, a roll of cloth 1.35, two of them on the hand cleaning stand 1.05. All in `PACE` and `GAIT` in `toilet-run.ts`.
- The hand cleaning stands wait near the way in, so the two-person carry is short.
- Clips and driver come out of a clip bag on the hip. Each of the site crew walks on wearing one and keeps it on.
- When the units are down the forklift drives off the site and its crew walk after it; then site crew walk on. Nothing fades out and nobody disappears. If the crew take the forklift over they start from where it stands.

## How long a shift takes, and why (30 December 2026)
Played by hand at normal speed with no speed button, by the test's robot: shift 1 under 8 minutes, shift 2 under 10, shift 3 under 12. `tests/toilet-compound-scene.test.ts` fails if a shift goes over.

- **Kit along the line** (`toilet-store.ts`): blocks, panels and cloth lie in small lots down both sides of the compound, a few steps from where they go up. GUESS: how many lots, and that they are down before the toilets go in. The back is kept clear for the forklift.
- **Everybody at once**: a stretch of fence each. A panel goes up as soon as both its blocks are down, its clip as soon as both panels are up. The stands and the water go in once the panels by the way in are up. Cloth starts on the finished side, and only after the water and the clips on that panel. The order at each place is still blocks, panels, clips, water, cloth.
- **A few of each by hand**: 3 blocks, 3 panels, 3 clips, the stand, the water, 3 cloths and 3 doors are the player's, on one stretch by the way in. The rest of the crew do the others round them.
- **Fewer to carry in**: on shift 2 the front row is in already, on shift 3 the first two rows bar the accessible one. GUESS: the toilet crew had them in first.
- The banksman waits beside the row being filled, not at the front.

## Questions for Tommy

Not answered yet; the game's guess is in brackets.

1. How do the toilets get to site, and what lorry are they on? (The game starts with them already stood on the grass.)
2. Who takes them off that lorry, and with what? (Not shown.)
3. Should the job show them being collected again after the show? (Not shown.)

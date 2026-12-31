# Flatbed Challenge: job plan

Status: reworked on branch `feature/flatbed`, 30 December 2026. The fifteen shifts, their lorries, unlocks, stars and the save (`loadout.forklift.v1`) are as they were. Shifts 7 to 11, 13 and 14 have fewer loads, and shift 11 a longer lorry, because loads no longer jump into place and the long shifts took 10 to 17 minutes. Anything marked **GUESS** is not from the owner and must be confirmed. This is not the original lorry packing game, which is untouched.

## The shift, in player terms
1. Drive the forklift up to a load, square onto its long side, forks down and right in. PICK UP, or just raise the forks.
2. Raise it over the bed and drive on. A green mark shows where it would stand. SET DOWN there, or drive on and choose another place. Any load can be taken off again: nothing goes down deeper than the forks can fetch it back from. If a load leaves no room for one still to come, the hint says which load has to move first.
3. When everything is on: STRAP & SEND. Weight off the middle never stops a lorry. The straps go on, the board goes up and the shift is saved.
4. Drive the forklift out of the lorry's way. Lee opens the side gate, the lorry drives out, and Lee shuts it and says goodbye.

Tall loads hide the bed, so Terry comes along the side of the lorry and sees the driver in (rule 9).

The rigger sits in the forklift, one hand on the knob and the other on the lever in use, and looks back to reverse. From the cab the picture is from their eyes. TILT BACK leans the mast back and lifts the tips; the hand wheel goes round the way the machine turns.

**Assist** only helps while the player is driving: it eases the steering towards the pockets or square onto the bed, and the side shift over the last metre and a half. Steering clearly the other way always wins. It never moves the machine or a load by itself.

**What the player sees:** the follow view stays on the forklift whatever Jim is doing; on every third shift Jim still takes their own truck round the yard, but the picture does not turn to it. On the night shift the machine has lamps of its own, two work lamps on the forks and a small one in the cab. While the straps go on and the lorry leaves, the camera stands where Jim, Terry and Lee are whole or out of the picture and the forklift is not in front of the straps.

**Length:** somebody steady needs 6 minutes at most and somebody clumsy 10. Par is the steady time and about 15 percent (shifts 1 to 3 keep theirs). `flatbed-assist.test.ts` plays every shift both ways, with a pause to look before each move, and holds these limits. Stars already earned are never lost.

Next move, Whole job (or B) and Crew speed work from start to finish. If a load is in the way of the rest, the crew put down what they carry, move that load along and carry on. When there is no way at all they stop with nothing up on the forks; touching a control takes the forklift back. N switches the assist. The clock of a timed shift only runs while the player has the forklift.

## How it is built
| File | What it does |
|---|---|
| `src/forklift/flatbed-yard.ts` | What is solid, the shape of each machine, and where the stock stands |
| `src/forklift/flatbed-load.ts` | Pockets, places on the bed, balance and the gentle help |
| `src/forklift/flatbed-way.ts`, `flatbed-pack.ts` | Finding a way through the yard and a good place on the bed, a little at a time |
| `src/forklift/flatbed-loader.ts` | The crew's driver, with the same stick, lever and button as the player |
| `src/forklift/flatbed-driver.ts` | The approved driver at the real wheel and levers of each of the four machines |
| `src/forklift/flatbed-banksman.ts` | Terry beside the lorry |
| `src/forklift/flatbed-away.ts`, `flatbed-send-off.ts` | The way out, straps and gate |
| `src/forklift/gate-man.ts` | Lee's ending |
| `src/forklift/flatbed-shots.ts` | Where the finish is watched from |
| `src/forklift/machine-lamps.ts` | The machine's own lamps at night |
| `src/forklift/forklift-frenzy.ts` | Screen, controls, camera, sound and saving |

`tests/flatbed-driver.test.ts` checks hands, roof and looks in all four cabs, and `tests/e2e/flatbed-shift.spec.ts` has the clumsy player finish shift 11 in both browsers.

`tests/flatbed-yard.test.ts` follows solids over all fifteen shifts, `flatbed-assist.test.ts` plays every shift with a steady and a clumsy driver, `flatbed-away.test.ts` drives every lorry out, and `flatbed-crew.test.ts` has the crew do every shift.

`tests/flatbed-lanes.test.ts` keeps Jim, his tool case, Terry, Lee and the gate out of every lane a load has to use, on all fifteen shifts. `tests/flatbed-room.test.ts` has the crew leave a bit of play for every load still to come: a gap exactly as long as the load only takes it dead square.

`tests/flatbed-shots.test.ts` holds the camera places of the finish over all fifteen shifts, `tests/e2e/flatbed-all-shifts.spec.ts` has the crew see every shift through in a browser and keeps pictures of it, and `tests/e2e/flatbed-follow.spec.ts` lets go of the controls and checks that the forklift stays in the picture.

The light of the yard itself is still this job's own. `src/render/site-look.ts` takes it over when it joins; the lamps on the machine stay as they are, because they belong to the machine.

## Guesses, as questions
- **GUESS:** the lorry is loaded from one side only, and its board hangs straight down.
- **GUESS:** the straps go on by themselves; nobody is seen throwing them over.
- **GUESS:** a load is taller than the driver can see past from 0.75 m up (`TALL`).
- **GUESS:** Terry waits past the tail, outside every lane, and steps in beside the lorry on the tail side of the load once the machine is square to the bed and close. Terry signs with plain arm signals of our own.
- **GUESS:** Lee has the gate, it slides, and the lorry turns out through the side of the yard. With two lorries, the far one leaves first.
- **GUESS:** the forklift must be out of the way before the lorry moves.
- **GUESS:** the loads come already banded, so nobody bands them here (rule 14).
- **GUESS:** the rigger may drive the forklift. Colin is too tall for these cabs.

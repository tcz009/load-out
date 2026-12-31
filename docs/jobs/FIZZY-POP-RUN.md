# Fizzy Pop Run: job plan

Status: longer drive on branch `feature/pop-long-run`, 31 December 2026, after Tommy said "we should have the forklift driver drive further because all he's doing is moving it 3 m". The stock count, the saves and the recordings are as they were. There is no save half way through this job, so no old save can open on the new yard. Anything marked **GUESS** is not from the owner and must be confirmed.

## The shift, in player terms
1. Call the lorry in. Colin parks, gets out of the cab, folds the tail lift down and opens the doors.
2. Ask for the first pallet. Colin rides the lift up, fetches it with the lorry's pallet truck, brings it down and takes the truck out of the way. The player may line the forklift up behind the white line meanwhile.
3. Drive the forklift: pick it up by its end, back off the lorry road, through the gateway, over the crossing and nose in at the bar. The blue arrow on the ground follows the real way. If a bend takes the arrow out of the picture it waits at the edge on that side. Terry is the banksman at each bay.
4. Rosa takes it to the stock row with that bar's own pallet truck. Colin has already gone for the next one.
5. After the fourth, Colin stows the pallet truck, shuts up, gets in the cab and only then drives off.
6. Rosa opens the bar.

Next move, Whole job and Crew speed work from start to finish; touching a control takes the job back.

## The four trips
| Pallet | Bar | What is different |
|---|---|---|
| 1 | Bar 1, north of the track | Back past the bay, then nose in |
| 2 | Bar 2, further on, south of the track | The same, the other way round |
| 3 | Bar 2 | The coffee van has pulled on past the bars: swing the back end round before it |
| 4 | Bar 1 | The van again, swinging the other way |

Going nose first all the way is just as good, with the driver's head out to one side. Two of the crew cross the track on their own business. They go first, unless the driver sounds the horn.

## How it is built
| File | What it does |
|---|---|
| `src/site-service/restock-plan.ts` | Places, sizes, which pallets come, and every way the machine goes |
| `src/site-service/restock-crew.ts` | Everybody on foot, both pallet trucks, the doors and the lift. No drawing |
| `src/site-service/restock-yard.ts` | The forklift among them, the crew's own driving, and the arrow's place on the way |
| `src/site-service/restock-site.ts` | The fence, gate, crossing, second bar and van, drawn from the plan |
| `src/site-service/restock-cast.ts` | Colin, Rosa and Terry as their finished selves |
| `src/site-service/restock-finish.ts` | Rosa's ending |
| `src/site-service/restock-shift.ts` | Screen, controls, camera, sound and the stock ledger |

`tests/restock-crew.test.ts` follows every step for overlaps, jumps and pace, with a wild driver as well, and shows that the old movement fails. `tests/restock-cast.test.ts` measures hands and boots on the finished people.

`tests/restock-long-run.test.ts` measures the drive (25 to 45 metres a pallet, two bends), checks every way for room, plays it by hand both ways round, and leaves the machine in a mess for the crew to sort out (`POP_PLAYS=200` for the long one).

Mick has no 3D person yet, so Mick is the player's own driver and is only heard on the radio.

## Guesses, as questions
- **GUESS:** Colin rides the tail lift with the pallet (`GUESS.ride`). Does the driver, or does it go down on its own?
- **GUESS:** Colin works the lift and the doors alone.
- **GUESS:** the lorry carries its own pallet truck and each bar has one (`GUESS.trucks`).
- **GUESS:** the forklift takes each pallet by its short end, because that is how it comes out of the lorry (`END_ON`).
- **GUESS:** the tail lift is drawn two metres deep, half as deep again as the model came, so pallet and pallet truck fit (`PLATE.deeper`).
- **GUESS:** the machine waits behind a white line while a pallet is coming down (`STOP_LINE`).
- **CONFIRMED by Tommy, 31 December 2026 ("Spot on", after the film of one trip):** the length of the drive, about 35 metres a pallet.
- **GUESS:** there are two bars and two pallets go to each (`DROPS`, `RUNS`).
- **GUESS:** the bars are inside a fenced site with a gateway off the lorry road (`GATE`, `FENCES`).
- **GUESS:** people cross the track at a marked place between barriers, and hold back when the forklift sounds its horn (`CROSSING`, `GUESS.horn`).
- **GUESS:** a coffee van pulls on while the forklift is working (`VAN`).
- **GUESS:** the banksman stands short of the bay, to one side (`BANKSMAN_SPOT`), and signs with plain arm signals of our own.
- **GUESS:** the stock stands in one row beside the bar, and bar staff move it.

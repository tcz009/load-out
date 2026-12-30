# Fizzy Pop Run: job plan

Status: reworked on branch `feature/fizzy-pop`, 30 December 2026. The driving, the stock count, the saves and the recordings are as they were. Anything marked **GUESS** is not from the owner and must be confirmed.

## The shift, in player terms
1. Call the lorry in. Colin parks, gets out of the cab, folds the tail lift down and opens the doors.
2. Ask for the first pallet. Colin rides the lift up, fetches it with the lorry's pallet truck, brings it down and takes the truck out of the way. The player may line the forklift up behind the white line meanwhile.
3. Drive the forklift: pick it up by its end, reverse to BAR GOODS IN, set it down, reverse clear. Terry is the banksman at the far end of the bay.
4. Rosa takes it to the stock row with the bar's own pallet truck. Colin has already gone for the next one.
5. After the fourth, Colin stows the pallet truck, shuts up, gets in the cab and only then drives off.
6. Rosa opens the bar.

Next move, Whole job and Crew speed work from start to finish; touching a control takes the job back.

## How it is built
| File | What it does |
|---|---|
| `src/site-service/restock-plan.ts` | Places, sizes and which pallets come |
| `src/site-service/restock-crew.ts` | Everybody on foot, both pallet trucks, the doors and the lift. No drawing |
| `src/site-service/restock-yard.ts` | The forklift among them, and the crew's own driving |
| `src/site-service/restock-cast.ts` | Colin, Rosa and Terry as their finished selves |
| `src/site-service/restock-finish.ts` | Rosa's ending |
| `src/site-service/restock-shift.ts` | Screen, controls, camera, sound and the stock ledger |

`tests/restock-crew.test.ts` follows every step for overlaps, jumps and pace, with a wild driver as well, and shows that the old movement fails. `tests/restock-cast.test.ts` measures hands and boots on the finished people.

Mick has no 3D person yet, so Mick is the player's own driver and is only heard on the radio.

## Guesses, as questions
- **GUESS:** Colin rides the tail lift with the pallet (`GUESS.ride`). Does the driver, or does it go down on its own?
- **GUESS:** Colin works the lift and the doors alone.
- **GUESS:** the lorry carries its own pallet truck and the bar has another (`GUESS.trucks`).
- **GUESS:** the forklift takes each pallet by its short end, because that is how it comes out of the lorry (`END_ON`).
- **GUESS:** the tail lift is drawn two metres deep, half as deep again as the model came, so pallet and pallet truck fit (`PLATE.deeper`).
- **GUESS:** the machine waits behind a white line while a pallet is coming down (`STOP_LINE`).
- **GUESS:** the banksman stands beyond the bay, to one side (`BANKSMAN_SPOT`), and signs with plain arm signals of our own.
- **GUESS:** the stock stands in one row beside the bar, and bar staff move it.

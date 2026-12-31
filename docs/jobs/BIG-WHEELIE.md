# Big Wheelie: job plan

Status: 30 December 2026, built on `feature/big-wheelie-hands-on`.
KNOWN means the owner said so. SEEN means it is in the owner's own private film or photos. **GUESS** must be confirmed; each guess is one setting in `src/nye/wheelie-plan.ts`.

## What is known
- KNOWN (rule 68): one small light on a low wheeled base to each pod.
- KNOWN (rule 76): the wheel never stops. Each light goes in while its pod creeps along the platform.
- SEEN (rules 81 to 84): every light has its own pod and carries its number; one person pushes one unit by the light itself; three put it in, one drawing from inside and two pushing; then it is rolled past the bench to the far end.

## The push, in player terms
1. Take hold of the light at the front of the line. Read its number.
2. Roll it to the yellow edge with your mate beside you, and wait for the pod with the same number. Maya is in its doorway.
3. As the doorway comes level, push. Both of you bend low over the step while Maya draws it in, then straighten up inside.
4. On past the bench to the lit corners at the far end. BRAKE ON, then out over the step before the pod leaves the platform.

| | Setting | |
|---|---|---|
| Creep | `CREEP` | **GUESS**. One number, never made faster to save time |
| Pod to pod | 5.9 m (`PITCH`) | KNOWN: spaced out a bit. How far is a **GUESS** |
| The unit | 0.70 x 1.20 m (`UNIT`) | the length is a **GUESS** |
| Getting out before it leaves | the last step of the push in `wheelie-shift.ts` | **GUESS**: they may ride round instead. It is a step of its own, so that can replace it |
| Player and mate push, Maya draws | rule 84 | SEEN |

**No two quite the same.** One of the player's lights has a stiff brake: hold it down.

**The long wait at the first pod.** The first light is at the edge a good half minute before its pod. The wheel is not hurried for that. The player squares it up to the mark, puts the brake on, and takes it off again when the doorway is nearly there. Later lights wait about nine seconds and go without it. **GUESS**: that the brake goes on at the edge while they wait.

**Missing it.** The light stops at the yellow edge and cannot go in the gap. Its own number is still its own: the crew finish that push, and the player has the next one. No crash, no lost points, no telling off.

## Up to the platform
SEEN (rule 83): off the lorry, along the wet path under the trees, up the visitors' own walkway between its handrails, one person to a light, leaning into it. The lights wait nose to tail at the top. Nothing rolls back: the brake holds as soon as the push stops.
At the top the straps come off. The player does it once, while their first pod is still a good way off: on the light next to theirs, then on their own, holding the button for each of two straps. They lie in a heap on the board from then on. The crew see to the rest.
**GUESS**: the walkway climbs 0.8 m in 10 m (`WALK`), and one base in three is bare silver with a zigzag between the rails.

## Who is there
All finished 3D people, one of each. Nobody wears a hard hat on this job, nothing goes up overhead; everybody has a head torch (rule 50).
| Who | Where |
|---|---|
| Terry | the player |
| Colin | the player's mate, pushing beside them |
| Maya | in the doorway for the player's light: bends, takes the front of the board, walks backwards |
| The rigger and Jake | the other gang's two pushers |
| Rosa | in the doorway for the other gang |
| Sam | the supervisor: watches at the doorway, gives the go, steps in behind it |
| Lee | bent over the cables on the last lights in line while the pods go round; by the desk otherwise |

## The strike
**GUESS**, not seen: the same in reverse, back to the line and on to the lorries.

## The rest of the shift
The early crew have done 22 pods. Ten are left going in and six coming out, three on the third shift (`EARLY_IN`, `earlyOut`, `earlyHome`). A steady player takes 8:49 on the first shift, 8:50 on the second and 9:22 on the third; somebody two seconds slow on every move, 8:59, 9:20 and 9:29. Old saves still open.

## The lorries
SEEN: two side by side, lit white inside, lights upright. **GUESS**: a tail lift, taken from the restock job: roll on, brake on, hold the button down, brake off, roll off.

## Seeing the player
Whoever gets between the camera and the player thins out until they are past, and so does anybody in the way within 1.2 m of the camera (`src/nye/wheelie-veil.ts`). `tests/wheelie-view.test.ts` runs the job's own camera over all three shifts, both ways up, steady and slow: nobody whole hides more than a quarter of the player for longer than 0.3 seconds.

## The colours and the river wall
One colour wave (`src/render/colour-wave.ts`) runs over the wheel, pods, platform, ground, smoke and near water. While there is work to do it is slow and pale; for the show it comes up to full. Nothing flashes, and somebody who asked for less motion gets a very slow fade.
When the last pod is loaded the picture steps back along the river wall for 9 seconds (`WALL_TIME` in `src/nye/wheelie-wall.ts`): every loaded pod comes on one after the other from the foot, the player's own the brightest. Midnight's own fireworks go up small behind the wheel. Skip goes on to midnight.

## Which side of the river
KNOWN, 31 December: all the lights are on the wheel's side, people watch from the other side, and there are 32 pods. So lights, crew and lorries stand on the wheel's bank only, in the job and at the river wall. The last wide picture is what the people across the water see. Nobody public is on the wheel's bank. `tests/wheelie-view.test.ts` holds the job to it.

## The ending
**Idea, not the owner's, built:** the last pod comes round and Jim is in it with a tea. It can be skipped. Jim is nowhere on the platform before that.

## Questions for the owner
1. Do they get out before the pod leaves the platform, or ride round?
2. How long is the board?
3. What is done at the far end: straps, brakes, plugging in?
4. How do they come out after the show?

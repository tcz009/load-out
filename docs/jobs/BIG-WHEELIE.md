# Big Wheelie: job plan

Status: plan of 30 December 2026 for the creeping wheel, built on `feature/big-wheelie-hands-on`.
KNOWN means the owner said so. SEEN means it is in a private site photo. **GUESS** must be confirmed; each guess is one setting in `src/nye/wheelie-plan.ts`.

## What is known
- KNOWN (rule 68): one small light on a low wheeled base to each pod. They roll along the platform and in.
- KNOWN (rule 76): the wheel never stops. Each light goes in while its pod creeps along the platform.
- SEEN: the way in is the open end of the pod. Somebody inside bends to take the light, others stand at the doorway, more lights queue on the platform. A wide yellow ribbed edge, then an open drop, bridged only at the doorway.

## The push, in player terms
1. Take a light from the front of the queue by its push bar and roll it up to the yellow edge.
2. An empty pod comes creeping along. Its doorway is marked on the ground, and the mark moves with it.
3. Match its pace, line up, and roll over the doorstep. Once the nose is in the doorway the pod carries you along with it, so there is no fighting the stick.
4. The one inside takes the front. Press BRAKE ON, let go, step back out. The next pod is already coming.

| | Setting | |
|---|---|---|
| Creep | 0.4 m a second (`CREEP`) | **GUESS**. Was 0.32 with the pods close together; a little quicker now they are apart, so nobody stands about. One number |
| Pod to pod | 5 m (`PITCH`), one every 12 to 13 seconds | KNOWN: the owner wants them spaced out a bit. How far is a **GUESS**: a bit more than a pod's width between them, as far as still keeps two in view upright. A real big wheel has them much further apart. The size of the wheel follows from it |
| Along the platform | about 15 m with the way in open, about 38 seconds a pod | |
| Player's part of it | the first 6 m, about 15 seconds | the rest is the crew's catch |
| Doorway | 1.5 m wide, light 0.92 m wide | about 0.3 m to spare each side |
| Walking | 1.55 m a second, 1.1 with a light | 1.1 is a **GUESS** |

**No two quite the same.** The player's second light has a stiff brake: hold it down. Once a night a full pod comes in between and the player's is a bit behind. Maya calls the last one in.

**No standing about.** When the player's lights are in and the crew still have some, the player goes to the edge and waves them in (**GUESS**). When the pods are empty in the strike, the player takes the next light to a truck.

**Missing it.** The light stops at the yellow edge. It cannot go into the gap, and a doorway that is moving off closes to it gently. The guide holds a hand up, the crew further along put theirs in that pod, and the player has the next one. No crash, no lost points, no telling off. Any light goes in any pod, so a miss never leaves a hole.

## Who is there
All finished 3D people, one of each, nobody made in code:
| Who | Where |
|---|---|
| Terry | the player |
| Maya | inside: steps in ahead of the light, takes the front of it, steps out before the end; helps load trucks in the strike |
| Rosa | the guide at the doorway: waves the player in, or holds a hand up; helps load trucks in the strike |
| Colin, the rigger, Jake | push the other lights |
| Lee | security, at the player's end of the platform |
| Sam | watches the yellow edge at the far end |
**GUESS:** one person to a light; what the one inside does (takes the front, then the brake). Built with Maya alone inside: one person can keep up, so nobody has to take turns.

## The strike
The same in reverse. The pod comes along with its light in it, the player walks in, takes the bar and draws it out backwards, back to the queue and on to the trucks. Two people start loading the trucks while the last pods are still coming round, two trucks at a time. A pod missed by the player is emptied by the crew further along.

## The rest of the shift
Trucks in, lights off, pods, midnight, strike, trucks loaded and waved off. The early crew have been at it before the player starts: 20 pods are filled and lit, 10 lights stand in line and two are still on the last truck. Twelve pods are left, and the player has about six of them. For the strike the same twelve are still up, and the first two trucks are already loaded. A simulated player with a steady hand takes about 8.5 minutes, 10 on the third shift; a first go will be longer. The numbers are `EARLY_OFF`, `EARLY_IN`, `EARLY_OUT` and `EARLY_HOME`. **GUESS:** all 32 pods are done in one turn of the wheel.
The road out is open: no truck goes through a wall. Old saves still open.

## The ending
**Idea, not the owner's, built:** the last pod comes round and Jim is in it with a tea, having ridden the whole way round. He steps off through the open end, over the doorstep, while the pod moves, with a line he has already recorded. It can be skipped. Jim is nowhere on the platform before that.

## Checked against public accounts, 30 December
One light on its wheeled base to a pod, all of them, wheeled in and out again the same way while the wheel turns, after the public has gone. No data cable. Not said anywhere: people to a light, what holds it still, trucks. **GUESS:** the lights come straight on to the platform on the level; a real one is likely to be raised, and how they get up to it is not known.

## Questions for the owner
1. How many people roll one in?
2. What does the one inside do: strap it, wedge it, plug it in?
3. How fast does it creep, and are all the pods done in one turn?

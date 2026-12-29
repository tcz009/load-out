# Car Park Open — isolated playable vertical slice
Baseline is exact Claude Pit ce92f54 tree 00694af8d1ecac67cf289267128aa80df9631a31. Restock is excluded from this source tree. No active Claude, Mac, NAS or live changes.

## How it plays (28 December 2026: every step by hand)
Workshop → Site & venue crew → Car Park Open. One stick, one round button for whatever is within reach, and a lever for the barrier.
1. Terry: walk to the cage, open it, carry four cones and a bollard to their rings, shut the cage. The cars turn up.
2. Lee: walk to the driver's window and check them, cross over and pull the barrier pin, walk back and lift the arm with the lever. The car drives in and the arm is brought down behind it.
3. Terry stands to the side of the bay and waves the car in. The stick is the wave: come on, stop, back, left, right. The driver stops for anything in the way. Close and straight enough, they finish it themselves. The second car goes the same way.
4. A short cut to after the show. Each visitor walks back to their own car, A2 first (A1's door is shut in by A2). Terry waves it back out and round the return road, Lee lifts the arm and brings it down.
5. Lee pins the barrier shut. Terry picks up every cone and the bollard and packs the cage. Lee walks over for a look.

"Next move", "Whole job" and the crew speed work at every step, half way through a drive too. Keys: W A S D, R and F for the lever, Space or E for the button, V for the view, B for the whole job. The rules are in `car-park.ts` and `car-park-slice-plan.ts`; the hand controls and their numbers are in `car-park-hands.ts`.

GUESSES for the owner to settle (set in `car-park-hands.ts`):
- the barrier is pinned once at the start and once at the end, not between cars;
- whoever put the cones out also waves the cars in and out;
- the cones, bollard and cage are packed away as soon as the last car has gone.

This is a fictional game exercise, not real-world traffic guidance.

Uses approved asset-team rule pack and six unchanged full GLBs (all owner accepted 26 Dec 2026, visual review only):
- traffic-cone-750: 39c82dead41e4646487ba53a01602ec2b60bddcfd9d36d0ef7455f18585aeb95
- site-bollard-portable: 1721e0cd351d27e1fbfa4dcbb737435efdd6fccfc6e14870a020f2111df18e05
- traffic-kit-stillage: 6624a178aaa262b6b5f2dbdaa6f0f6f1905cc1a1fc52ee8b7fbeaa2fee908dc3
- parking-barrier-arm: 6c4a0723b0c5100983b22ff7449d83767cd6d88e873186a89adb317e5cd63303
- car-hatchback: 628311d869851dac43b2045f644f4fda20c1b35516cdae2057c3f283d006768e
- car-estate: c3eb52043ecb4c3612c140d84e8a8ba13005110a821a7d1c7a62a6bb64b39769

Native cabin, shared actor rig and pedestrian navigation, existing yard audio (generic existing machinery movement bed, no newly generated dialogue). Vehicle paths use asset team's real geometry, measured turning radius, wheel travel and SAT collision, with continuous sampled egress loop. This job wraps the generic rule pack with a marked-kit readiness guard, preserving original tests.

Not a finished AAA game: no physical car-door animation (asset limitation), authored crew/visitor animation rather than autonomous simulation, no new trays/racks, no parking fees, no larger event crowd or advanced security, no physical phone proof.

# Car Park Open — isolated playable vertical slice
Baseline is exact Claude Pit ce92f54 tree 00694af8d1ecac67cf289267128aa80df9631a31. Restock is excluded from this source tree. No active Claude, Mac, NAS or live changes.

Workshop → Site & venue crew → Car Park Open. Player opens the traffic cage, carries four cones and one bollard to five real marked locations, shuts the cage, calls two cars, checks each driver, releases and raises the barrier, guides each car into its assigned native bay, closes and secures the arm, directs visitors away and returns each same visitor to their car (outer bay A2 first, since A1 door access can be obstructed by A2), follows the continuous return road and releases cars on departure. The exact stock ledger and car/visitor IDs are retained. This is a fictional game exercise, not real-world traffic guidance.

Uses approved asset-team rule pack and six unchanged full GLBs (all owner accepted 26 Dec 2026, visual review only):
- traffic-cone-750: 39c82dead41e4646487ba53a01602ec2b60bddcfd9d36d0ef7455f18585aeb95
- site-bollard-portable: 1721e0cd351d27e1fbfa4dcbb737435efdd6fccfc6e14870a020f2111df18e05
- traffic-kit-stillage: 6624a178aaa262b6b5f2dbdaa6f0f6f1905cc1a1fc52ee8b7fbeaa2fee908dc3
- parking-barrier-arm: 6c4a0723b0c5100983b22ff7449d83767cd6d88e873186a89adb317e5cd63303
- car-hatchback: 628311d869851dac43b2045f644f4fda20c1b35516cdae2057c3f283d006768e
- car-estate: c3eb52043ecb4c3612c140d84e8a8ba13005110a821a7d1c7a62a6bb64b39769

Native cabin, shared actor rig and pedestrian navigation, existing yard audio (generic existing machinery movement bed, no newly generated dialogue). Vehicle paths use asset team's real geometry, measured turning radius, wheel travel and SAT collision, with continuous sampled egress loop. This job wraps the generic rule pack with a marked-kit readiness guard, preserving original tests.

Not a finished AAA game: no physical car-door animation (asset limitation), authored crew/visitor animation rather than autonomous simulation, no new trays/racks, no parking fees, no larger event crowd or advanced security, no persistent progress, no physical phone or full CI proof. Actual normal-menu player gameplay and visual acceptance required before integration.

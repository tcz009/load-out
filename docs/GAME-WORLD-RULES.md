# LOAD OUT shared game-world rules

These rules apply to new jobs and should be used when updating other game departments. They specialise the broader [live-event simulation rules](LIVE-EVENT-SIM-RULES.md). They are fictional game presentation rules, not real-world risk assessments, crowd management or machinery operating procedures.

## Solid means solid

1. A walking or carrying character is a body with clearance, not a zero-width position. A mesh upright, closed gate, wall, parked vehicle, stillage, cabinet, ground subwoofer, solid fence or fixed scenery must not be crossed by a character. Low walkable surfaces (flooring, a designated ramp, a deck the character is actually standing on) are different from blocking sides.
2. Register the actual visible object's ground-plane footprint with `PedestrianSolid` (or separate footprints for facets/walls). Do not fill an entire opening with an invisible collider: a functioning gate has a real explicit gap only while open. Register moving hard objects at the corresponding simulation position.
3. Use `pedestrianSegmentClear` to check the full swept actor disc between frames and `pedestrianRoute` / `PedestrianWalker` to route around hard surfaces. A blocked path means wait or reroute. Never use an obstructed straight interpolation, teleporter, wall shortcut or a visual disappearing act as a substitute for a valid route.
4. A contact job (carrying, pushing, loading) uses the clear working face or grip position; it does not exempt unrelated objects. When any hard object changes position, re-check paths. If an authored starting pose overlaps a newly appearing obstacle, fix the spawn/contact geometry; the game moves outward at bounded speed, never enters a new collider, and records recovery separately from an unobstructed movement.
5. A character on a raised deck, stage or truck bed needs that surface's separate local floor/collider map both while walking and when entering/leaving it. Do not treat the whole truck or stage as empty merely because a specific character is meant to stand on the deck.
6. For egress, move through the designated actual opening and visible outside path. Remove the actor only beyond the game-view boundary. Keep departments awaiting their actual clearance state before starting their work.
7. Met panels, Heras mesh panels and separate Heras feet use one game worker; Ped and Chapter 8 also remain solo, while Mojo front-of-stage panels retain the existing pair. Carry artwork stays attached at its central game grip to the actual posed hands, and the kit must not travel ahead while a blocked worker reroutes. This is an animation/crew-count rule for LOAD OUT, not a real-world handling instruction.
8. Validate normal and accelerated/reduced-motion playback, real menu entry and saved/resumed states. Every new scene should include a concrete blocker, an explicit opening, and tests proving an actor-sized swept path remains clear. Do not call a department covered before its colliders and motion have been checked.

## Reusable code

- `src/render/pedestrian-nav.ts`: continuous segment/expanded oriented-box intersection (no frame tunnelling); explicit gaps; route corners with distance-parametrized path; stateful bounded-distance walker; clear contact target.
- `src/render/pedestrian-actors.ts`: Three.js adapter for scene actor groups. Counts samples, detours, exceptional recovery and rejected unsafe movement attempts in scene diagnostics.
- `src/barrier/working-site-pedestrians.ts`: actual authored 93-panel upright segments, including both facets of angles, open 2m gate gap, closed cable-gate upright, FOH/stage ground blocks and working-side contacts.

## Coverage and remaining movement audit

| Entry / department | Movement entry point | Current coverage |
| --- | --- | --- |
| Main Stage Final Mojo, standard and complete-festival phase | `barrier/working-site-shift.ts`: fitted-panel crews, empty pushes, background patrols, cable workers, AV get-out | Ground walker and dynamic/scene footprint registry integrated. Truck-bed workers use separate height/choreography and require their own deck/stock audit. Stage performers use local stage choreography. Crowd route/lighting-crew routes have independent authored path tests; do not claim a global physical crowd simulator. |
| Big Job periphery | `barrier/capstone-periphery.ts` | Moving ground crew uses the common walker around counted installed Heras, Chapter 8, Met and pedestrian perimeter panels. Met and Heras representative batch carries are solo and hand-attached throughout the visual motion; separate Heras foot choreography remains in the compact shifts. The SteelShield batch choreography itself, its stock-rack contact and every prior Shield panel still need a dedicated movement audit; exact SteelShield transforms are registered during the Main working-site phase. |
| Compact Barrier Crew (Ped, Mojo, Chapter 8, Met, Heras) | `barrier/barrier-shift.ts` | Crew walk/carry targets and visitor walk use common walker; counted installed uprights, gate, stage and case scenery registered; lower foot locations intentionally walkable. Met/Heras stock rack opening and upright stock are registered separately, and the solo game hands drive the carried model in build and reverse return. |
| Barrier Logistics career | `barrier/logistics-shift.ts` | Carrying crew (survey and legacy branches) uses common walker against installed panels, stage, reception/tent, delivery rack and forklift footprints. Legacy idle returns now walk rather than reset visibly; queue/visitor choreography and forklift/truck movement are separately authored and need their own path audit against the whole scene. |
| Own Your Event / Living Festival | `living-festival/simulation.ts`, `living-festival/scene.ts`, `venues/venue-scene.ts` | Existing grid route and blocked-cell logic is present; audit actor-radius and interpolated transitions/door and placement changes against the shared continuous rule. |
| Stadium exterior, arrival and egress | `stadium-exterior/exterior-scene.ts` | Existing banksman, rides/fan routes and actions are authored; needs separate actual geometry/collision checks. |
| Artic unloading, cable, LED, seating, flooring, power, raised stage | `barrier/artic-unload-shift.ts`, `cable/cable-crew.ts`, `led/led-technician.ts`, `seating/seating-crew.ts`, `flooring/flooring-crew.ts`, `power/power-crew.ts`, `truss/raised-stage-job.ts` | Authored mobile crew poses identified; not all have integrated shared colliders yet. Use the same rule for future passes. |
| Followspot/stage show / native plant / other cinematics | `followspot/followspot-stage.ts`, `barrier/working-site-stage-motion.ts`, `plant/native-plant.ts` | Elevated/deck/platform and moving equipment choreography identified, separate scene-space checks needed. |

This is a shared rule and a reusable implementation, not a claim that every unrelated scene has already been converted. Each later implementation should add exact scene collider/path tests and real gameplay verification before marking the row covered.

### Event handover contract

When a player sees a crew install equipment, the visible installed state must follow its animated delivery and fitting, not a scenery toggle. Reuse `src/barrier/event-handover-rules.ts` and the ordered handover in [LIVE-EVENT-SIM-RULES.md](LIVE-EVENT-SIM-RULES.md); other departments and Big Field Day are adoption targets, not automatically implemented. Regression tests must reject missing delivery, unfinished runs, moving or unparked plant, an unfinished rigid exit, and premature strike.

In Main Mojo and Big Job, outer Ped sections can start in parallel; stage-side sections that overlap the original game forklift drop zones remain open until carrier work is complete. Site crews tow and enclose light towers during load-in and keep the buggies in their local pockets until both plant vehicles are physically parked and idle. The buggies then traverse their checked routes to the backstage bays before the final crossing is fitted. Their reverse recovery retains the same exact mesh and actor collision checks.

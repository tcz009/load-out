# Own Your Event — management upgrade review

Base: LOAD OUT v2.8.0, feature candidate `f6aaece`. This is a separate review branch; the live NAS and main are not part of this change.

## Player goal

Run the event as crew chief. Pick a venue, plan and order equipment, hire departments and choose the game clock speed. Watch the delivery, staging and assembly in the actual site. The creative mode should not require the player to repeatedly operate every lift manually.

## Shared architecture

- Ordered real kit placements, quantities, dimensions, prices and the existing stage plans remain the source of truth. Large stage packs use their existing foundation, scaffold, deck, truss and finish phases.
- The management ledger owns each order's hire reservation, delivered/staged/installed count, dependencies, staffing, simulated time and earned wage cost. It is saved with the event.
- A bounded delivery queue and crews work on independent orders; stage and production dependencies wait for relevant earlier work.
- The existing real 3D equipment renderer reveals ordered instanced components and follows the ledger. Transport and workers are real-time presentation, not a second inventory.
- Managed build is the default; instant build is an explicitly selectable alternative. Pause, 1×, 2× and 4× refer to simulated time, not real-life construction guidance.
- The show can only start after installations complete. The camera and commissioning use the player's actual saved layout.

## Release evidence to collect

| Gate | Expected evidence |
| --- | --- |
| Quantity | Barrier 12, repeated flooring, seating and stage counts agree with ordered, delivered, staged and installed stock. |
| Resources | More crew changes ETA/cost; pause freezes the work clock; speed-up does not alter accounting; shared transport and independent departments schedule coherently. |
| Save/resume | Mid-delivery refresh restores order progress; repeated resume/complete cannot duplicate equipment or wages; pending jobs cannot be omitted when checking budget or show readiness. |
| Camera | Eased plan/3D/focus moves; player orbit interrupts; reduced-motion option; camera stays clear of UI. |
| Show | Real headline PA/LED/lights, standing crowd and separate seated lounge; no playback of an external cinematic. |
| Regression | Old creative instant-build/project saves, career unlock, all unit checks, production build and Chromium/WebKit playthrough. |
| Physical device | Actual iPhone Safari controls, frame time and audio; don't present emulation as a device sign-off. |

Game rates and layout validation are gameplay abstractions, not real-world staffing, rigging, crowd-safety or event construction advice. No new artwork, external purchases or public deployment are required for this isolated review.

## Presentation refinement

The review candidate improves both the Field to Festival career shift and Own Your Event. Site scenery is generated from a deterministic seed, with repeated scenic geometry and crowd meshes instanced to limit draw calls. Camera modes are player-interruptible; automatic delivery follow uses the moving vehicle or active worker, then reframes the installed kit. The career shift offers a close current-task view, lift/fork camera and staged finale. The phone console remains scrollable while the 3D viewport stays visible, including narrow portrait and short landscape layouts.

The visual delivery system models a work site rather than full vehicle physics. Small homogeneous orders render the exact independently delivered pieces; very large mixed packages use explicitly labelled representative batch transport. Their installation count, geometry and order ledger remain exact. Do not consider browser emulation a physical iPhone sign-off.

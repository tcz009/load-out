# Fizzy Pop Run — isolated vertical slice
Source baseline: exact ce92f54 candidate, tree 00694af8d1ecac67cf289267128aa80df9631a31. This is not a release candidate for main, Mac, NAS, or physical iPhone.

Menu: Workshop → Site & venue crew → Fizzy Pop Run. Four labelled wrapped pallets of orange/lime stock are delivered to the goods-in bays of two bars, about 35 metres off, from the refrigerated rigid. The existing native F25 engine provides truck clearance, acceleration/braking, forks, tilt, side-shift and cameras. Each pallet uses its unique ledger identity, the approved rear-slot order and 24-case count (96 total). No load can be checked in before pickup and ground drop in its bay; stock remains counted through a misplaced drop. Existing audio pack only, no paid or newly generated voice.

Approved asset-team source manifest: `~/Code/load-out-asset-expansion-batch3/integration-kit/manifest.json`, owner decision “Accept all 92” (26 Dec 2026); the assembled BX26 fridge is the approved native variant of model.vehicle.box26, not a duplicate host/fitting. SHA256 of transferred source bytes:
* fleet-fridge-truck.glb: 0f78fd238612a6aebd3b819b312be2c91e716278e6effcbe5d3f5e27d64bd60a
* stock-pallet-pop.glb: 6cd4eb6db39ef324e65c04b795dd5196ffd902015c42801437c3a67a3efbdced
* site-fridge-container.glb: 6f093a7a2374f0ef0a5ade183c4bc3f4072ea19ac6095e3f1cc4b5d7fb220642
* stock-drinks-case.glb: 5886e5a083ffc91181688b332efe9f6c390fcdc7ece91b687021c412d1bf3863 (reserved for later shelf work)
* pallet-empty-stack.glb: 8ae3b107c26a34022cf2e25da27f826811a165f89e4f1865916cd1e50c327aa7 (reserved for later collection)
The bar trailer and pallet jack use existing canonical festival/blueprint assets. The pallet-specific native forklift profile is measured from the approved GLB; original Pit carrier defaults are unchanged.

Immediate scope: wrapped stock delivery. Shelf filling, unwrapping, partial-layer rendering, bar sales, stock recovery, fuller cold-store route, saved progress, career, worker walking/navigation, wider mobile usability and performance acceptance are not claimed. The staff movement is scripted rather than general autonomous Sims. Keep this pick-up/hand-over route isolated until normal real-time keyboard footage and collision review are satisfactory.

## Review iteration 2
V1 actual menu-to-first-pallet delivery reached real stock handover (24/96), but test was red because the phase changed at residual speed below .15 m/s before the game reached a stationary pose. V2 waits for the motion engine to reach zero. Correct drop updates the stock ledger once; off-target drop keeps the same pallet and its actual floor position through cancel/re-reserve. Delivery checks the full measured pallet footprint. Rear-facing view, crew camera clearance, raised strip curtain, rotating truck wheels and shared yard architecture are added. A full native-keyboard repeat and source evidence are required; do not deploy on this review note alone.

## Review iteration 3 (bounded)
Observed in V2: rear camera after cab camera left the operator hidden. Also the original third/fourth storage positions overlapped the bar trailer's real footprint. V3 restores the real seated operator in every external camera, widens reverse view, and moves the bar outside the four-pallet store. Far positions fill first; stock moves along its row before crossing. The exact measured rectangles are sampled against the bar and all previous pallets for every accepted starting position in the regression set. The existing F25/Pit view method remains unchanged; custom cameras use an additive visibility method. Separate portrait-emulated normal-menu first-delivery and misplaced-pallet recovery test added. This is the final bounded prototype iteration, not full release approval; the later V2 full run belongs to V2, not to this V3 tree.

# Two-Storey FOH Delivery

Telehandler Crew → Two-Storey FOH Delivery (`TH005`), a fifth selectable shift.

Two separately staged desk transport cases use the existing sound/lighting desk case models and real in-game T9 vehicle rig. The first is landed on the marked receiving bay upstairs; it then transfers into blue storage as the empty machine returns to the painted collection/parking bay. The lighting case is staged on the loading pad and the second trip repeats with the violet case. Completion is awarded only when both deliveries are registered, the boom is stowed in the game state, and the machine returns. The sound and lighting cases remain visible in their respective upper-deck bays, rather than vanishing on pickup or delivery.

Existing four challenges, saved statistics, steering, touch controls, camera modes and points remain unchanged. `TH005` completes via the same Telehandler crew flag and saves completions and best time alongside the earlier four shifts. No new audio is generated: existing relevant Gaffer recordings are used, and the new instructions/handovers appear as crew text rather than mismatched voice-over. Visual assets and game motion/placement limits are fictional and must not be interpreted as actual machine or structural specifications or real operating/training guidance.

Tests: `tests/foh-delivery.test.ts`, `tests/e2e/foh-delivery.spec.ts`. The existing vehicle challenge suite retains its original four challenge tests, with its selector count updated for the fifth playable shift.

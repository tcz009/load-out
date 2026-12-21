# Gaffer 100 — full cue audit (v2.3, review-fixed)

Generated from `src/ui/cue-audit.ts` (source of truth; enforced by `tests/audio-wiring.test.ts`). Every one of the supplied 100 cue events has exactly one row: either a state-gated trigger in the wiring, or an explicit unused reason. The test checks: every triggered event literal exists in `src/ui/app.ts`, `src/ui/audio-mapping.ts`, `src/forklift/forklift-frenzy.ts` or `src/truss/truss-master.ts`; no unused event is wired; and the previously suspect rows are checked against real game data (payload headroom, achievable volume %, balanceMin reachability, exclusive arbitration).

**Summary:** 100 events = **90 triggered** + **10 intentionally unused**.

Unused events: `tutorial.weight`, `telehandler.start`, `telehandler.reach`, `telehandler.target`, `telehandler.return`, `truck.curtain`, `truck.wheels`, `mistake.overhang`, `mistake.overweight`, `secret.vince`.

Review-fixed rows: `tutorial.weight` and `mistake.overweight` are now **unused** (no level can exceed its payload — measured max 53.3% of payload); `mistake.close` now uses a relative 8-point near-miss window below `balanceMin` (previously a fixed >=70 check that only overlapped the two 75-floor bonus levels); `secret.spurs` is now offered exclusively at the tight-load moment when volume reaches 70% (measured: 8 career levels reach 70–73% required-only, 29 reach 70–82% with bonus kit; the old 85% gate was unreachable) so tier-4 reward cues can no longer starve it.

| # | event | status | state-gated trigger / unused reason |
|---:|---|---|---|
| 1 | `tutorial.open` | triggered | app.ts applyInitialGafferLine — startLevel on the real tutorial job only (career L001 with 0 stars, new run) |
| 2 | `shift.start` | triggered | app.ts applyInitialGafferLine / startTetris — every non-tutorial shift opening (and tetris start) |
| 3 | `placement.rotate` | triggered | app.ts invalidMove — a not-fitting placement would become legal after a rotate/tip (rotationHelp.any) |
| 4 | `placement.perfect` | triggered | app.ts placementCues — placed pose exactly matches the stored required/optional solution |
| 5 | `piece.incompatible` | triggered | app.ts invalidMove — “does not fit” and rotating/tipping does not help |
| 6 | `forklift.pickup` | triggered | forklift-frenzy.ts pickupCargo — after forks actually pick up a yard pallet |
| 7 | `forklift.drop` | triggered | forklift-frenzy.ts stepForklift — collision while carrying a pallet (paired with mistake.bump) |
| 8 | `truss.hint` | triggered | truss-master.ts useHint — a real computed hint is shown |
| 9 | `truss.complete` | triggered | truss-master.ts maybeComplete — rig complete in Get Out, GET OUT button armed |
| 10 | `shift.lastCase` | triggered | app.ts placementCues (requiredRemainingTotal() === 1 and requiredTotal >= 3) and forklift tryRelease when one load remains |
| 11 | `shift.straps` | triggered | app.ts afterStateChange ready announcement (non-tutorial) and forklift tryRelease when isReadyToSend() |
| 12 | `pause.open` | triggered | app.ts openPause — optional cue offered when the pause sheet opens (core cooldown + recent-history guard apply) |
| 13 | `level.retry` | triggered | app.ts failed-retry / resultReplay (stars < 3) and truss finishRun failure pool |
| 14 | `level.threeStars` | triggered | app.ts handleCompletedRun when result.stars === 3; forkliftCompletionCues for a non-clean 3-star run |
| 15 | `tutorial.select` | triggered | app.ts tickTutorialCues — tutorial active, nothing selected, no moves yet, elapsed > 4.4 s |
| 16 | `tutorial.drag` | triggered | app.ts afterStateChange — first successful selection during the tutorial job |
| 17 | `tutorial.rotate` | triggered | app.ts rotateSelected — first rotate while the tutorial is active |
| 18 | `tutorial.undo` | triggered | app.ts undo — undo during the active tutorial job |
| 19 | `tutorial.zoom` | triggered | app.ts pinch/wheel zoom handlers — zoom during the active tutorial job |
| 20 | `tutorial.balance` | triggered | app.ts tickTutorialCues — tutorial with moves placed and balance meter below 80 |
| 21 | `tutorial.weight` | **unused** | Requires an over-payload placement during the tutorial job (career L001). That level holds 58 kg of kit on a 900 kg Transit and no level in the game can exceed its payload (max 53.3% of payload across all 124 levels), so the board never rejects for weight here. |
| 22 | `tutorial.plan` | triggered | app.ts openHelp — How to play opened during the active tutorial job |
| 23 | `tutorial.hint` | triggered | app.ts useHint / tickTutorialCues — hint during tutorial, or tutorial with no moves/hints after 16 s |
| 24 | `tutorial.snap` | triggered | app.ts afterStateChange — first selection during the tutorial job (paired with tutorial.drag) |
| 25 | `tutorial.firstFit` | triggered | app.ts afterStateChange — first successful placement during the tutorial job |
| 26 | `tutorial.finish` | triggered | app.ts afterStateChange — tutorial job reaches requiredComplete() and readies the send |
| 27 | `forklift.start` | triggered | forklift-frenzy.ts startLevel — every playable forklift shift start |
| 28 | `forklift.align` | triggered | forklift-frenzy.ts pickupCargo — pick-up attempted while too far from the nearest pallet |
| 29 | `forklift.centre` | triggered | forklift-frenzy.ts tryRelease — load placed but truck balance is below the level floor |
| 30 | `forklift.clean` | triggered | forklift-frenzy.ts completeLevel via forkliftCompletionCues — zero-damage shift (exclusive clean pool) |
| 31 | `forklift.miss` | triggered | forklift-frenzy.ts pickupCargo — PICK UP pressed with no pallet within reach |
| 32 | `forklift.straight` | triggered | forklift-frenzy.ts updateYardAudio — forward, fast, zero-steer driving sustained for 1.3 s |
| 33 | `forklift.flatbed` | triggered | forklift-frenzy.ts tryRelease — release attempted too far from the flatbed |
| 34 | `forklift.gap` | triggered | forklift-frenzy.ts tryRelease — no legal placement left on that flatbed |
| 35 | `forklift.delivery` | triggered | forklift-frenzy.ts tryRelease — pallet successfully loaded with acceptable balance |
| 36 | `telehandler.start` | **unused** | Telehandler is future:true (unlockLevel 99) and no playable Forklift Frenzy level selects it. |
| 37 | `telehandler.reach` | **unused** | No playable telehandler level exists; reach/boom mechanics are not reachable in current gameplay. |
| 38 | `telehandler.target` | **unused** | No playable telehandler level exists; there is no telehandler reach target state to reward. |
| 39 | `telehandler.return` | **unused** | No playable telehandler level exists; the boom-return state cannot occur. |
| 40 | `truck.start` | triggered | app.ts applyInitialGafferLine — shift opening pool only when vehicleId === transit |
| 41 | `truck.luton` | triggered | app.ts applyInitialGafferLine — scheduled early-shift hint only when vehicleId === luton |
| 42 | `truck.artic` | triggered | app.ts applyInitialGafferLine — scheduled early-shift line only when vehicleId === artic44 |
| 43 | `truck.curtain` | **unused** | No curtain-side career truck exists (transit/luton/rigid7_5/rigid18/artic44 are van/luton/rigid/artic; curtain18 is showroom-only). |
| 44 | `truck.wheels` | **unused** | The load bed model has no wheel arches, so there is no wheel-arch collision or space state to warn about. |
| 45 | `truck.balance` | triggered | app.ts afterStateChange — after moves placed, live metrics.balance is below 80 |
| 46 | `truck.gap` | triggered | app.ts placementCues — a cable_trunk was just placed in the load bed |
| 47 | `truck.long` | triggered | app.ts invalidMove — a long piece would fit after rotating/turning (rotationHelp.long) |
| 48 | `truck.row` | triggered | app.ts afterStateChange — longest straight filled run on any layer reaches 4 cells |
| 49 | `truck.door` | triggered | app.ts afterStateChange ready announcement — offered with shift.straps once the load is safe to send |
| 50 | `truck.space` | triggered | app.ts afterStateChange — required kit complete, Perfect Load bonus kit still unplaced |
| 51 | `truck.dispatch` | triggered | app.ts beginCompletionAnimation — Strap & Send accepted and the doors are closing |
| 52 | `truss.start` | triggered | truss-master.ts startLevelInternal — every Truss play run (build/missing/fix/clock/limited/memory/getout/free/daily) |
| 53 | `truss.short` | triggered | truss-master.ts playTrussPlaced — classifyTrussPlacement returns short (placed a longer straight than the plan wants) |
| 54 | `truss.long` | triggered | truss-master.ts playTrussPlaced — too-short straight, or a matching 3 m/4 m straight placed on the plan |
| 55 | `truss.turn` | triggered | truss-master.ts playTrussPlaced — same component at the blueprint anchor but rotated |
| 56 | `truss.mirror` | triggered | truss-master.ts playTrussPlaced — same component placed at the mirrored anchor across the blueprint span |
| 57 | `truss.match` | triggered | truss-master.ts playTrussPlaced — placed component/anchor/orientation exactly matches the blueprint |
| 58 | `truss.square` | triggered | truss-master.ts finishRun via trussCompletionCue — completed blueprint with >= 4 corner pieces (exclusive clean completion pool) |
| 59 | `truss.arch` | triggered | truss-master.ts finishRun via trussCompletionCue — completed blueprint containing >= 2 curved pieces (Circular Rig) |
| 60 | `truss.cross` | triggered | truss-master.ts playTrussPlaced — blueprint contains a cross and no cross has been placed yet |
| 61 | `truss.missing` | triggered | truss-master.ts playTrussPlaced — exactly one blueprint piece is still missing |
| 62 | `truss.join` | triggered | truss-master.ts failPlacementFeedback — rejected tap explains a spigot/coupler/junction/truss-end join issue |
| 63 | `truss.half` | triggered | truss-master.ts playTrussPlaced — matched pieces reach at least half the blueprint but it is not complete |
| 64 | `truss.done` | triggered | truss-master.ts finishRun via trussCompletionCue — completed blueprint with no arch/square special shape |
| 65 | `mistake.retry` | triggered | app.ts failed-retry via retryCueForFailures — this level has already timed out at least twice |
| 66 | `mistake.bump` | triggered | forklift-frenzy.ts stepForklift — collision above 1.6 speed while hit cooldown is clear |
| 67 | `mistake.overhang` | **unused** | The board rejects pieces that do not fit inside the bed; there is no overhang state or overhang rule. |
| 68 | `mistake.wrong` | triggered | app.ts invalidMove — stack-limit, fragile/fragile-placement, wheels-up or on-its-side rejection |
| 69 | `mistake.stack` | triggered | app.ts placementCues — a piece is placed on layer 3 or above (pos[1] >= 2) |
| 70 | `mistake.full` | triggered | app.ts invalidMove — “already occupied” rejection while the truck is >= 70% full |
| 71 | `mistake.turn` | triggered | app.ts rotateSelected — same selected piece rotated 4 times in a row without placing |
| 72 | `mistake.timeout` | triggered | app.ts handleTimeout (Get Out countdown expired, forced) and truss finishRun timeout pool; forklift failRun path |
| 73 | `mistake.overweight` | **unused** | No level can ever reach this state: the sum of all allowed kit (required + optional bonus) is at most 53.3% of the vehicle payload across all 124 levels, so the board’s over-payload rejection is dead code and cannot fire. |
| 74 | `mistake.blocked` | triggered | app.ts invalidMove — needs-support rejection, or a Send attempt refused because the load is not safe |
| 75 | `mistake.undo` | triggered | app.ts undo — non-tutorial undo (cooldown applies) |
| 76 | `mistake.close` | triggered | app.ts invalidMove — balance-off Send refusal while the load is within BALANCE_CLOSE_MARGIN (8 points) below the level’s balanceMin; balanceMin is 25–75 so the near-miss window exists on every level (the old fixed >=70 check only overlapped the two 75 levels) |
| 77 | `mistake.floor` | triggered | app.ts finishPointer — a dragged case is released over the canvas but outside the load bed |
| 78 | `reward.first` | triggered | app.ts handleCompletedRun when save.stats.jobsCompleted === 1; forkliftCompletionCues first-shift flag (non-clean) |
| 79 | `reward.clean` | triggered | app.ts handleCompletedRun — zero invalid moves and zero hints in the run |
| 80 | `reward.speed` | triggered | app.ts handleCompletedRun when timeSec <= 0.6 × parTime; forkliftCompletionCues fast flag (non-clean) |
| 81 | `reward.streak` | triggered | app.ts handleCompletedRun — third or later consecutive completed shift |
| 82 | `reward.unlock` | triggered | app.ts handleCompletedRun — a vehicle unlock threshold was crossed by this result |
| 83 | `reward.perfect` | triggered | app.ts handleCompletedRun — Perfect Load mode met its volume target |
| 84 | `reward.best` | triggered | app.ts handleCompletedRun — beat a previous best score (score > previousBest > 0); forkliftCompletionCues newBest |
| 85 | `reward.finish` | triggered | app.ts handleCompletedRun — successful non-stage completion; tetris run with >= 24 items; forkliftCompletionCues non-clean |
| 86 | `reward.promotion` | triggered | app.ts handleCompletedRun — recordRun returned a rank-up |
| 87 | `banter.tea` | triggered | app.ts openPause pause pool; app/forklift banter pool (always-eligible) |
| 88 | `banter.tape` | triggered | app.ts tickBanter / forklift updateYardAudio — banterPoolForContext always-eligible |
| 89 | `banter.radio` | triggered | app.ts tickBanter / forklift updateYardAudio — banterPoolForContext always-eligible |
| 90 | `banter.lunch` | triggered | banterPoolForContext — local hour 11..14 only |
| 91 | `banter.weather` | triggered | banterPoolForContext — rain/snow, outdoor locations, or dusk/night only |
| 92 | `banter.pen` | triggered | app.ts tickBanter / forklift updateYardAudio — banterPoolForContext always-eligible |
| 93 | `banter.cable` | triggered | banterPoolForContext — manifest/cargo includes cable_trunk, cable_ramp, PA/speaker or scaffold kit |
| 94 | `banter.curry` | triggered | banterPoolForContext — local hour >= 18 or < 5, or dusk/night location |
| 95 | `banter.van` | triggered | app.ts tickBanter / forklift updateYardAudio — banterPoolForContext always-eligible |
| 96 | `secret.vince` | **unused** | There is no Vince character, sausage prop or distinct loading-bay beat in the game to reference truthfully. |
| 97 | `secret.spurs` | triggered | app.ts afterStateChange — exclusive tight-load slot: required kit complete and volumePct >= 70 (tightLoadSecretCue; measured reachable: 8 career levels reach 70–73% required-only, 29 reach 70–82% with bonus kit). Offered alone before the ready/reward cues so priority-1 is not starved; core hides it in family-friendly mode |
| 98 | `secret.tea` | triggered | app.ts openPause — third or later pause/tea break (teaCount >= 3, pauseCueForCount) |
| 99 | `secret.midnight` | triggered | app.ts applyInitialGafferLine — scheduled 5 s into a shift only when local hour < 5 or location timeOfDay === night |
| 100 | `secret.gaffer` | triggered | app.ts showScreen — only when the Crew locker (with the little Gaffer model) opens; core hides in family-friendly |

/**
 * LOAD OUT — Gaffer 100 cue audit.
 *
 * One row for every supplied cue event. A cue is either:
 *   - `triggered`: wired to a real, state-gated trigger in app.ts /
 *     audio-mapping.ts / forklift-frenzy.ts / truss-master.ts (the audit test
 *     also checks the event literal exists in those wiring sources), or
 *   - `unused`: intentionally not wired, with the concrete reason no truthful
 *     trigger exists in the current game.
 *
 * `tests/audio-wiring.test.ts` fails if any of the 100 manifest events is
 * missing from this table, has an unknown key, or is marked unused without a
 * reason. That keeps "silent omissions" from creeping back in.
 */

export type CueAuditStatus = 'triggered' | 'unused';

export interface CueAuditEntry {
  status: CueAuditStatus;
  /** State-gated trigger (where + when) for `triggered` rows. */
  trigger?: string;
  /** Honest unused reason for `unused` rows. */
  reason?: string;
}

export const CUE_AUDIT: Readonly<Record<string, CueAuditEntry>> = {
  /* ----- Tutorial + shift openings (15) ---------------------------------- */
  'tutorial.open': {
    status: 'triggered',
    trigger: 'app.ts applyInitialGafferLine — startLevel on the real tutorial job only (career L001 with 0 stars, new run)',
  },
  'shift.start': {
    status: 'triggered',
    trigger: 'app.ts applyInitialGafferLine / startTetris — every non-tutorial shift opening (and tetris start)',
  },
  'placement.rotate': {
    status: 'triggered',
    trigger: 'app.ts invalidMove — a not-fitting placement would become legal after a rotate/tip (rotationHelp.any)',
  },
  'placement.perfect': {
    status: 'triggered',
    trigger: 'app.ts placementCues — placed pose exactly matches the stored required/optional solution',
  },
  'piece.incompatible': {
    status: 'triggered',
    trigger: 'app.ts invalidMove — “does not fit” and rotating/tipping does not help',
  },
  'shift.lastCase': {
    status: 'triggered',
    trigger: 'app.ts placementCues (requiredRemainingTotal() === 1 and requiredTotal >= 3) and forklift tryRelease when one load remains',
  },
  'shift.straps': {
    status: 'triggered',
    trigger: 'app.ts afterStateChange ready announcement (non-tutorial) and forklift tryRelease when isReadyToSend()',
  },
  'pause.open': {
    status: 'triggered',
    trigger: 'app.ts openPause — optional cue offered when the pause sheet opens (core cooldown + recent-history guard apply)',
  },
  'level.retry': {
    status: 'triggered',
    trigger: 'app.ts failed-retry / resultReplay (stars < 3) and truss finishRun failure pool',
  },
  'level.threeStars': {
    status: 'triggered',
    trigger: 'app.ts handleCompletedRun when result.stars === 3; forkliftCompletionCues for a non-clean 3-star run',
  },
  'tutorial.select': {
    status: 'triggered',
    trigger: 'app.ts tickTutorialCues — tutorial active, nothing selected, no moves yet, elapsed > 4.4 s',
  },
  'tutorial.drag': {
    status: 'triggered',
    trigger: 'app.ts afterStateChange — first successful selection during the tutorial job',
  },
  'tutorial.rotate': {
    status: 'triggered',
    trigger: 'app.ts rotateSelected — first rotate while the tutorial is active',
  },
  'tutorial.undo': {
    status: 'triggered',
    trigger: 'app.ts undo — undo during the active tutorial job',
  },
  'tutorial.zoom': {
    status: 'triggered',
    trigger: 'app.ts pinch/wheel zoom handlers — zoom during the active tutorial job',
  },
  'tutorial.balance': {
    status: 'triggered',
    trigger: 'app.ts tickTutorialCues — tutorial with moves placed and balance meter below 80',
  },
  'tutorial.weight': {
    status: 'unused',
    reason:
      'Requires an over-payload placement during the tutorial job (career L001). That level holds 58 kg of kit on a 900 kg Transit and no level in the game can exceed its payload (max 53.3% of payload across all 124 levels), so the board never rejects for weight here.',
  },
  'tutorial.plan': {
    status: 'triggered',
    trigger: 'app.ts openHelp — How to play opened during the active tutorial job',
  },
  'tutorial.hint': {
    status: 'triggered',
    trigger: 'app.ts useHint / tickTutorialCues — hint during tutorial, or tutorial with no moves/hints after 16 s',
  },
  'tutorial.snap': {
    status: 'triggered',
    trigger: 'app.ts afterStateChange — first selection during the tutorial job (paired with tutorial.drag)',
  },
  'tutorial.firstFit': {
    status: 'triggered',
    trigger: 'app.ts afterStateChange — first successful placement during the tutorial job',
  },
  'tutorial.finish': {
    status: 'triggered',
    trigger: 'app.ts afterStateChange — tutorial job reaches requiredComplete() and readies the send',
  },

  /* ----- Forklift Frenzy (15; 11 wired, 4 telehandler unused) ------------ */
  'forklift.pickup': {
    status: 'triggered',
    trigger: 'forklift-frenzy.ts pickupCargo — after forks actually pick up a yard pallet',
  },
  'forklift.drop': {
    status: 'triggered',
    trigger: 'forklift-frenzy.ts stepForklift — collision while carrying a pallet (paired with mistake.bump)',
  },
  'forklift.start': {
    status: 'triggered',
    trigger: 'forklift-frenzy.ts startLevel — every playable forklift shift start',
  },
  'forklift.align': {
    status: 'triggered',
    trigger: 'forklift-frenzy.ts pickupCargo — pick-up attempted while too far from the nearest pallet',
  },
  'forklift.centre': {
    status: 'triggered',
    trigger: 'forklift-frenzy.ts tryRelease — load placed but truck balance is below the level floor',
  },
  'forklift.clean': {
    status: 'triggered',
    trigger: 'forklift-frenzy.ts completeLevel via forkliftCompletionCues — zero-damage shift (exclusive clean pool)',
  },
  'forklift.miss': {
    status: 'triggered',
    trigger: 'forklift-frenzy.ts pickupCargo — PICK UP pressed with no pallet within reach',
  },
  'forklift.straight': {
    status: 'triggered',
    trigger: 'forklift-frenzy.ts updateYardAudio — forward, fast, zero-steer driving sustained for 1.3 s',
  },
  'forklift.flatbed': {
    status: 'triggered',
    trigger: 'forklift-frenzy.ts tryRelease — release attempted too far from the flatbed',
  },
  'forklift.gap': {
    status: 'triggered',
    trigger: 'forklift-frenzy.ts tryRelease — no legal placement left on that flatbed',
  },
  'forklift.delivery': {
    status: 'triggered',
    trigger: 'forklift-frenzy.ts tryRelease — pallet successfully loaded with acceptable balance',
  },
  'telehandler.start': { status: 'unused', reason: 'Telehandler is future:true (unlockLevel 99) and no playable Forklift Frenzy level selects it.' },
  'telehandler.reach': { status: 'unused', reason: 'No playable telehandler level exists; reach/boom mechanics are not reachable in current gameplay.' },
  'telehandler.target': { status: 'unused', reason: 'No playable telehandler level exists; there is no telehandler reach target state to reward.' },
  'telehandler.return': { status: 'unused', reason: 'No playable telehandler level exists; the boom-return state cannot occur.' },

  /* ----- Career truck tips (15; 13 wired, 2 unused) ---------------------- */
  'truck.start': {
    status: 'triggered',
    trigger: 'app.ts applyInitialGafferLine — shift opening pool only when vehicleId === transit',
  },
  'truck.luton': {
    status: 'triggered',
    trigger: 'app.ts applyInitialGafferLine — scheduled early-shift hint only when vehicleId === luton',
  },
  'truck.artic': {
    status: 'triggered',
    trigger: 'app.ts applyInitialGafferLine — scheduled early-shift line only when vehicleId === artic44',
  },
  'truck.curtain': { status: 'unused', reason: 'No curtain-side career truck exists (transit/luton/rigid7_5/rigid18/artic44 are van/luton/rigid/artic; curtain18 is showroom-only).' },
  'truck.wheels': { status: 'unused', reason: 'The load bed model has no wheel arches, so there is no wheel-arch collision or space state to warn about.' },
  'truck.balance': {
    status: 'triggered',
    trigger: 'app.ts afterStateChange — after moves placed, live metrics.balance is below 80',
  },
  'truck.gap': {
    status: 'triggered',
    trigger: 'app.ts placementCues — a cable_trunk was just placed in the load bed',
  },
  'truck.long': {
    status: 'triggered',
    trigger: 'app.ts invalidMove — a long piece would fit after rotating/turning (rotationHelp.long)',
  },
  'truck.row': {
    status: 'triggered',
    trigger: 'app.ts afterStateChange — longest straight filled run on any layer reaches 4 cells',
  },
  'truck.door': {
    status: 'triggered',
    trigger: 'app.ts afterStateChange ready announcement — offered with shift.straps once the load is safe to send',
  },
  'truck.space': {
    status: 'triggered',
    trigger: 'app.ts afterStateChange — required kit complete, Perfect Load bonus kit still unplaced',
  },
  'truck.dispatch': {
    status: 'triggered',
    trigger: 'app.ts beginCompletionAnimation — Strap & Send accepted and the doors are closing',
  },

  /* ----- Truss Master (15/15) -------------------------------------------- */
  'truss.start': {
    status: 'triggered',
    trigger: 'truss-master.ts startLevelInternal — every Truss play run (build/missing/fix/clock/limited/memory/getout/free/daily)',
  },
  'truss.short': {
    status: 'triggered',
    trigger: 'truss-master.ts playTrussPlaced — classifyTrussPlacement returns short (placed a longer straight than the plan wants)',
  },
  'truss.long': {
    status: 'triggered',
    trigger: 'truss-master.ts playTrussPlaced — too-short straight, or a matching 3 m/4 m straight placed on the plan',
  },
  'truss.turn': {
    status: 'triggered',
    trigger: 'truss-master.ts playTrussPlaced — same component at the blueprint anchor but rotated',
  },
  'truss.mirror': {
    status: 'triggered',
    trigger: 'truss-master.ts playTrussPlaced — same component placed at the mirrored anchor across the blueprint span',
  },
  'truss.match': {
    status: 'triggered',
    trigger: 'truss-master.ts playTrussPlaced — placed component/anchor/orientation exactly matches the blueprint',
  },
  'truss.square': {
    status: 'triggered',
    trigger: 'truss-master.ts finishRun via trussCompletionCue — completed blueprint with >= 4 corner pieces (exclusive clean completion pool)',
  },
  'truss.arch': {
    status: 'triggered',
    trigger: 'truss-master.ts finishRun via trussCompletionCue — completed blueprint containing >= 2 curved pieces (Circular Rig)',
  },
  'truss.cross': {
    status: 'triggered',
    trigger: 'truss-master.ts playTrussPlaced — blueprint contains a cross and no cross has been placed yet',
  },
  'truss.missing': {
    status: 'triggered',
    trigger: 'truss-master.ts playTrussPlaced — exactly one blueprint piece is still missing',
  },
  'truss.join': {
    status: 'triggered',
    trigger: 'truss-master.ts failPlacementFeedback — rejected tap explains a spigot/coupler/junction/truss-end join issue',
  },
  'truss.half': {
    status: 'triggered',
    trigger: 'truss-master.ts playTrussPlaced — matched pieces reach at least half the blueprint but it is not complete',
  },
  'truss.done': {
    status: 'triggered',
    trigger: 'truss-master.ts finishRun via trussCompletionCue — completed blueprint with no arch/square special shape',
  },
  'truss.complete': {
    status: 'triggered',
    trigger: 'truss-master.ts maybeComplete — rig complete in Get Out, GET OUT button armed',
  },
  'truss.hint': {
    status: 'triggered',
    trigger: 'truss-master.ts useHint — a real computed hint is shown',
  },

  /* ----- Mistakes (15; 14 wired, 1 unused) -------------------------------- */
  'mistake.retry': {
    status: 'triggered',
    trigger: 'app.ts failed-retry via retryCueForFailures — this level has already timed out at least twice',
  },
  'mistake.bump': {
    status: 'triggered',
    trigger: 'forklift-frenzy.ts stepForklift — collision above 1.6 speed while hit cooldown is clear',
  },
  'mistake.overhang': { status: 'unused', reason: 'The board rejects pieces that do not fit inside the bed; there is no overhang state or overhang rule.' },
  'mistake.wrong': {
    status: 'triggered',
    trigger: 'app.ts invalidMove — stack-limit, fragile/fragile-placement, wheels-up or on-its-side rejection',
  },
  'mistake.stack': {
    status: 'triggered',
    trigger: 'app.ts placementCues — a piece is placed on layer 3 or above (pos[1] >= 2)',
  },
  'mistake.full': {
    status: 'triggered',
    trigger: 'app.ts invalidMove — “already occupied” rejection while the truck is >= 70% full',
  },
  'mistake.turn': {
    status: 'triggered',
    trigger: 'app.ts rotateSelected — same selected piece rotated 4 times in a row without placing',
  },
  'mistake.timeout': {
    status: 'triggered',
    trigger: 'app.ts handleTimeout (Get Out countdown expired, forced) and truss finishRun timeout pool; forklift failRun path',
  },
  'mistake.overweight': {
    status: 'unused',
    reason:
      'No level can ever reach this state: the sum of all allowed kit (required + optional bonus) is at most 53.3% of the vehicle payload across all 124 levels, so the board’s over-payload rejection is dead code and cannot fire.',
  },
  'mistake.blocked': {
    status: 'triggered',
    trigger: 'app.ts invalidMove — needs-support rejection, or a Send attempt refused because the load is not safe',
  },
  'mistake.undo': {
    status: 'triggered',
    trigger: 'app.ts undo — non-tutorial undo (cooldown applies)',
  },
  'mistake.close': {
    status: 'triggered',
    trigger:
      'app.ts invalidMove — balance-off Send refusal while the load is within BALANCE_CLOSE_MARGIN (8 points) below the level’s balanceMin; balanceMin is 25–75 so the near-miss window exists on every level (the old fixed >=70 check only overlapped the two 75 levels)',
  },
  'mistake.floor': {
    status: 'triggered',
    trigger: 'app.ts finishPointer — a dragged case is released over the canvas but outside the load bed',
  },

  /* ----- Rewards (10/10) -------------------------------------------------- */
  'reward.first': {
    status: 'triggered',
    trigger: 'app.ts handleCompletedRun when save.stats.jobsCompleted === 1; forkliftCompletionCues first-shift flag (non-clean)',
  },
  'reward.clean': {
    status: 'triggered',
    trigger: 'app.ts handleCompletedRun — zero invalid moves and zero hints in the run',
  },
  'reward.speed': {
    status: 'triggered',
    trigger: 'app.ts handleCompletedRun when timeSec <= 0.6 × parTime; forkliftCompletionCues fast flag (non-clean)',
  },
  'reward.streak': {
    status: 'triggered',
    trigger: 'app.ts handleCompletedRun — third or later consecutive completed shift',
  },
  'reward.unlock': {
    status: 'triggered',
    trigger: 'app.ts handleCompletedRun — a vehicle unlock threshold was crossed by this result',
  },
  'reward.perfect': {
    status: 'triggered',
    trigger: 'app.ts handleCompletedRun — Perfect Load mode met its volume target',
  },
  'reward.best': {
    status: 'triggered',
    trigger: 'app.ts handleCompletedRun — beat a previous best score (score > previousBest > 0); forkliftCompletionCues newBest',
  },
  'reward.finish': {
    status: 'triggered',
    trigger: 'app.ts handleCompletedRun — successful non-stage completion; tetris run with >= 24 items; forkliftCompletionCues non-clean',
  },
  'reward.promotion': {
    status: 'triggered',
    trigger: 'app.ts handleCompletedRun — recordRun returned a rank-up',
  },

  /* ----- Banter (10/10) --------------------------------------------------- */
  'banter.tea': { status: 'triggered', trigger: 'app.ts openPause pause pool; app/forklift banter pool (always-eligible)' },
  'banter.tape': { status: 'triggered', trigger: 'app.ts tickBanter / forklift updateYardAudio — banterPoolForContext always-eligible' },
  'banter.radio': { status: 'triggered', trigger: 'app.ts tickBanter / forklift updateYardAudio — banterPoolForContext always-eligible' },
  'banter.lunch': { status: 'triggered', trigger: 'banterPoolForContext — local hour 11..14 only' },
  'banter.weather': { status: 'triggered', trigger: 'banterPoolForContext — rain/snow, outdoor locations, or dusk/night only' },
  'banter.pen': { status: 'triggered', trigger: 'app.ts tickBanter / forklift updateYardAudio — banterPoolForContext always-eligible' },
  'banter.cable': { status: 'triggered', trigger: 'banterPoolForContext — manifest/cargo includes cable_trunk, cable_ramp, PA/speaker or scaffold kit' },
  'banter.curry': { status: 'triggered', trigger: 'banterPoolForContext — local hour >= 18 or < 5, or dusk/night location' },
  'banter.van': { status: 'triggered', trigger: 'app.ts tickBanter / forklift updateYardAudio — banterPoolForContext always-eligible' },

  /* ----- Secrets (5; 4 wired, 1 unused) ----------------------------------- */
  'secret.vince': { status: 'unused', reason: 'There is no Vince character, sausage prop or distinct loading-bay beat in the game to reference truthfully.' },
  'secret.spurs': {
    status: 'triggered',
    trigger:
      'app.ts afterStateChange — exclusive tight-load slot: required kit complete and volumePct >= 70 (tightLoadSecretCue; measured reachable: 8 career levels reach 70–73% required-only, 29 reach 70–82% with bonus kit). Offered alone before the ready/reward cues so priority-1 is not starved; core hides it in family-friendly mode',
  },
  'secret.tea': {
    status: 'triggered',
    trigger: 'app.ts openPause — third or later pause/tea break (teaCount >= 3, pauseCueForCount)',
  },
  'secret.midnight': {
    status: 'triggered',
    trigger: 'app.ts applyInitialGafferLine — scheduled 5 s into a shift only when local hour < 5 or location timeOfDay === night',
  },
  'secret.gaffer': {
    status: 'triggered',
    trigger: 'app.ts showScreen — only when the Crew locker (with the little Gaffer model) opens; core hides in family-friendly',
  },
};

/** Events explicitly left unwired, with their reasons. Derived from CUE_AUDIT. */
export const UNUSED_CUE_EVENTS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(CUE_AUDIT)
    .filter(([, entry]) => entry.status === 'unused')
    .map(([event, entry]) => [event, entry.reason ?? '']),
);

/** Events mapped to a real trigger, with the trigger description. */
export const TRIGGERED_CUE_EVENTS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(CUE_AUDIT)
    .filter(([, entry]) => entry.status === 'triggered')
    .map(([event, entry]) => [event, entry.trigger ?? '']),
);

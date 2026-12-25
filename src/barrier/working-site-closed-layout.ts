import { arenaRun, slotYaw, type ArenaKind, type LogisticsSlot } from './logistics-plan';
import { PIT_VARIANT_BY_ID, PIT_DOLLY_VISUAL } from './pit-variant-kit';

/**
 * Original, fictional game drawing for the working-site camera and stock puzzle.
 * It is assembled from the authored game's connector metadata, not from a real
 * venue drawing or structural/crowd-safety requirements. Gameplay only.
 */
export type ClosedRunId = 'front' | 'east' | 'rear' | 'west';
export type ClosedLayoutPoint = { x: number; z: number };
export type ClosedLayoutConnector = ClosedLayoutPoint & { headingDeg: number };
export type ClosedRun = {
  id: ClosedRunId;
  label: string;
  slots: LogisticsSlot[];
};
export type ClosedCarrier = {
  id: string;
  gate: boolean;
  slots: LogisticsSlot[];
  run: ClosedRunId;
};
export type ClosedLayout = {
  slots: LogisticsSlot[];
  runs: ClosedRun[];
  dollies: ClosedCarrier[];
  gates: ClosedCarrier[];
  carriers: ClosedCarrier[];
};

const STRAIGHT: ArenaKind = 'pit-straight-1m';
const CORNER: ArenaKind = 'pit-angle-45';
const cableLine = (length: number): ArenaKind[] => [
  ...Array<ArenaKind>((length - 1) / 2).fill(STRAIGHT),
  'pit-cable-gate',
  ...Array<ArenaKind>((length - 1) / 2).fill(STRAIGHT),
];
const accessLine = (length: number): ArenaKind[] => [
  ...Array<ArenaKind>((length - 2) / 2).fill(STRAIGHT),
  'pit-gate-2m',
  ...Array<ArenaKind>((length - 2) / 2).fill(STRAIGHT),
];
const turn = (line: ArenaKind[]): ArenaKind[] => [...line, CORNER, CORNER];
const gateKinds = new Set<ArenaKind>(['pit-cable-gate', 'pit-gate-2m']);

/**
 * The paired 45° game models produce one genuine corner at each end. Opposite
 * straight-run spans match exactly, so the final model rejoins the first.
 * A 21×22 game-line choice produces 90 folded units (ten full dollies) plus
 * three single gate loads. The smaller 11×6/11×5 options aren't used here:
 * the full-field version must visually enclose the main play area.
 */
export function createClosedWorkingSiteLayout(
  longSide = 21,
  shortSide = 22,
  frontZ = -13,
  centreX = 0,
): ClosedLayout {
  if (!Number.isInteger(longSide) || longSide < 3 || longSide % 2 !== 1 ||
      !Number.isInteger(shortSide) || shortSide < 4 || shortSide % 2 !== 0) {
    throw new Error('Use an odd horizontal and even vertical game run span.');
  }
  const plans: { id: ClosedRunId; label: string; kinds: ArenaKind[] }[] = [
    { id: 'front', label: 'Main stage front', kinds: turn(cableLine(longSide)) },
    { id: 'east', label: 'East return · access', kinds: turn(accessLine(shortSide)) },
    { id: 'rear', label: 'FOH rear · cable', kinds: turn(cableLine(longSide)) },
    { id: 'west', label: 'West return · close', kinds: turn(Array<ArenaKind>(shortSide).fill(STRAIGHT)) },
  ];
  const slots = arenaRun('F', plans.flatMap(run => run.kinds), centreX - longSide / 2, frontZ, 0, 'Full festival drawing');
  let next = 0;
  const runs: ClosedRun[] = plans.map(run => {
    const group = slots.slice(next, next + run.kinds.length);
    for (const slot of group) slot.label = run.label;
    next += run.kinds.length;
    return { id: run.id, label: run.label, slots: group };
  });

  const runBySlot = new Map(runs.flatMap(run => run.slots.map(slot => [slot.id, run.id] as const)));
  const folded = slots.filter(slot => !gateKinds.has(slot.kind as ArenaKind));
  const dominantRun = (parts: readonly LogisticsSlot[]) => {
    const counts = new Map<ClosedRunId, number>();
    for (const part of parts) {
      const run = runBySlot.get(part.id)!;
      counts.set(run, (counts.get(run) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
  };
  const dollies: ClosedCarrier[] = [];
  for (let index = 0; index < folded.length; index += PIT_DOLLY_VISUAL.capacity) {
    const group = folded.slice(index, index + PIT_DOLLY_VISUAL.capacity);
    dollies.push({
      id: 'full-dolly-' + (dollies.length + 1),
      gate: false,
      slots: group,
      run: dominantRun(group),
    });
  }
  const gates: ClosedCarrier[] = slots.filter(slot => gateKinds.has(slot.kind as ArenaKind)).map((slot, i) => ({
    id: 'full-gate-' + (i + 1),
    gate: true,
    slots: [slot],
    run: runBySlot.get(slot.id)!,
  }));
  const indexBySlot = new Map(slots.map((slot, i) => [slot.id, i]));
  const carriers = [...dollies, ...gates].sort((a, b) =>
    indexBySlot.get(a.slots[0].id)! - indexBySlot.get(b.slots[0].id)!);
  return { slots, runs, dollies, gates, carriers };
}

export const FULL_WORKING_SITE_LAYOUT = createClosedWorkingSiteLayout();

export function closedLayoutWorldConnectors(slot: LogisticsSlot): ClosedLayoutConnector[] {
  const spec = PIT_VARIANT_BY_ID[slot.kind as ArenaKind];
  const yaw = slotYaw(slot), cos = Math.cos(yaw), sin = Math.sin(yaw);
  return (spec?.connectors ?? []).map(c => ({
    x: slot.x + c.x * cos + c.z * sin,
    z: slot.z - c.x * sin + c.z * cos,
    headingDeg: c.headingDeg - yaw * 180 / Math.PI,
  }));
}

/** Game geometry check. Only exact continuity of the fictional drawn loop;
 * deliberately not a physical safety check or a real-world clearance claim. */
export function inspectClosedLayout(slots: readonly LogisticsSlot[]) {
  let maxJoinGap = 0, maxHeadingError = 0;
  const invalidSlots: string[] = [];
  if (slots.length < 3) return { closed: false, maxJoinGap: Infinity, maxHeadingError: Infinity, invalidSlots };
  const connectors = slots.map(slot => {
    const found = closedLayoutWorldConnectors(slot);
    if (found.length !== 2) invalidSlots.push(slot.id);
    return found;
  });
  if (invalidSlots.length) return { closed: false, maxJoinGap: Infinity, maxHeadingError: Infinity, invalidSlots };
  for (let i = 0; i < connectors.length; i++) {
    const end = connectors[i][1], next = connectors[(i + 1) % connectors.length][0];
    maxJoinGap = Math.max(maxJoinGap, Math.hypot(end.x - next.x, end.z - next.z));
    const d = (end.headingDeg - next.headingDeg - 180) * Math.PI / 180;
    maxHeadingError = Math.max(maxHeadingError, Math.abs(Math.atan2(Math.sin(d), Math.cos(d))));
  }
  return { closed: maxJoinGap < 1e-6 && maxHeadingError < 1e-6, maxJoinGap, maxHeadingError, invalidSlots };
}

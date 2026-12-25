/**
 * Clip-paced tutorial/demo replay data.
 *
 * Source: the LOAD OUT Blueprint & 3D kit handover ZIP's `Reference/build-cues.json`
 * (25 fps cue frames) and the validated 22-piece LED wall/PA Blueprint JSON.
 * The first 22 beats are real Studio pieces, in legal build order (both plates
 * before either upright, then eight separate LED cabinets). The clip's last ten
 * beats are loose cinematic dressing shown only by this replay.
 */
import type { CinematicPropSpec } from './scene';
import type { KitModelId } from './kit-bench';
import type { PlacedPiece } from './types';

export const POWER_ON_DEMO_FPS = 25;
export const POWER_ON_DEMO_LEGAL_COUNT = 22;
export const POWER_ON_DEMO_STEP_COUNT = 32;
export const POWER_ON_DEMO_BUILD_SECONDS = 13.6;
export const POWER_ON_DEMO_REPLAY_SECONDS = POWER_ON_DEMO_BUILD_SECONDS + 7.2;

interface BlueprintJson {
  pieces: Array<{ componentId: string; anchor: number[]; orientation: number }>;
}

const designJson = (await import('../../docs/handover-3d-kit/led-wall-and-pa-blueprint.json')).default as BlueprintJson;
const cuesJson = (await import('../../docs/handover-3d-kit/build-cues.json')).default as { cues: Array<{ start: number; kind: string }> };

const CUE_TO_COMPONENT: Readonly<Record<string, string>> = {
  'base-plate': 'base-plate',
  'box-2': 'box-2',
  'box-corner-2way': 'box-corner-2way',
  'box-4': 'box-4',
  clamp: 'clamp',
  'led-cabinet-500': 'led-cabinet-500',
  'light-moving-wash': 'light-moving-wash',
  'light-audience-blinder': 'light-audience-blinder',
  'pa-ground-sub': 'pa-ground-sub',
};
const COMPONENT_TO_KIND: Record<string, string> = Object.fromEntries(Object.entries(CUE_TO_COMPONENT).map(([kind, id]) => [id, kind]));
const GROUPS: Array<{ first: number; last: number; name: string }> = [
  { first: 1, last: 8, name: 'BUILD THE FRAME' },
  { first: 9, last: 20, name: 'RIG THE WALL + LIGHTS' },
  { first: 21, last: 22, name: 'SET THE PA' },
  { first: 23, last: 27, name: 'SET CENTRE STAGE' },
  { first: 28, last: 32, name: 'DRESS THE STAGE' },
];

export interface DemoBuildStep {
  index: number;
  at: number;
  kind: string;
  group: string;
  label: string;
  /** Real Studio placement for beats 1–22. */
  piece?: PlacedPiece;
  /** Loose cinematic prop for beats 23–32. */
  prop?: CinematicPropSpec;
}

const queues = new Map<string, PlacedPiece[]>();
for (const raw of designJson.pieces) {
  const kind = COMPONENT_TO_KIND[raw.componentId];
  if (!kind) continue;
  const queue = queues.get(kind) ?? [];
  queue.push({ componentId: raw.componentId, anchor: [raw.anchor[0], raw.anchor[1], raw.anchor[2]], orientation: raw.orientation });
  queues.set(kind, queue);
}

const PROPS: Array<{ kind: string; model: KitModelId; position: [number, number, number]; yaw?: number; id: string }> = [
  { kind: 'leg', id: 'leg-1', model: 'short-deck-leg', position: [7.261, 0, 5.672] },
  { kind: 'leg', id: 'leg-2', model: 'short-deck-leg', position: [7.261, 0, 6.108] },
  { kind: 'leg', id: 'leg-3', model: 'short-deck-leg', position: [7.739, 0, 5.672] },
  { kind: 'leg', id: 'leg-4', model: 'short-deck-leg', position: [7.739, 0, 6.108] },
  { kind: 'deck', id: 'low-mic-deck', model: 'low-deck-top', position: [7.5, 0.11, 5.89] },
  { kind: 'mic', id: 'boom-mic', model: 'boom-mic-stand', position: [7.5, 0.164, 5.89], yaw: 1.78 },
  { kind: 'barrier', id: 'mojo-barrier-1', model: 'mojo-front-barrier', position: [6.3, 0, 6.45] },
  { kind: 'barrier', id: 'mojo-barrier-2', model: 'mojo-front-barrier', position: [7.5, 0, 6.45] },
  { kind: 'barrier', id: 'mojo-barrier-3', model: 'mojo-front-barrier', position: [8.7, 0, 6.45] },
  { kind: 'hazer', id: 'stage-hazer', model: 'stage-hazer', position: [9.3, 0, 6.45] },
];

const counts = new Map<string, number>();
const totals = new Map<string, number>();
for (const cue of cuesJson.cues) totals.set(cue.kind, (totals.get(cue.kind) ?? 0) + 1);
const steps: DemoBuildStep[] = [];
for (const [i, cue] of cuesJson.cues.entries()) {
  const index = i + 1;
  const group = GROUPS.find((g) => index >= g.first && index <= g.last)?.name ?? 'BUILD THE FRAME';
  const n = (counts.get(cue.kind) ?? 0) + 1;
  counts.set(cue.kind, n);
  let label = cue.kind.toUpperCase();
  let piece: PlacedPiece | undefined;
  let prop: CinematicPropSpec | undefined;
  if (index <= POWER_ON_DEMO_LEGAL_COUNT) {
    const componentId = CUE_TO_COMPONENT[cue.kind];
    const queue = queues.get(cue.kind);
    piece = queue?.shift();
    if (!piece || !componentId) throw new Error(`Power On demo cue ${index} (${cue.kind}) has no Studio piece`);
    label = labelFor(cue.kind, n, totals.get(cue.kind) ?? 1);
  } else {
    const entry = PROPS[index - POWER_ON_DEMO_LEGAL_COUNT - 1];
    if (!entry || entry.kind !== cue.kind) throw new Error(`Power On demo prop ${index} (${cue.kind}) does not match the clip`);
    prop = { id: entry.id, model: entry.model, position: entry.position, yaw: entry.yaw };
    label = labelFor(cue.kind, n, totals.get(cue.kind) ?? 1);
  }
  steps.push({ index, at: cue.start / POWER_ON_DEMO_FPS, kind: cue.kind, group, label, ...(piece ? { piece } : {}), ...(prop ? { prop } : {}) });
}
if (steps.length !== POWER_ON_DEMO_STEP_COUNT) throw new Error(`Power On demo needs 32 cues, found ${steps.length}`);

function labelFor(kind: string, n: number, total: number): string {
  switch (kind) {
    case 'base-plate': return `BASE PLATE ${n}/${total}`;
    case 'box-2': return `UPRIGHT ${n}/${total}`;
    case 'box-corner-2way': return `SQUARE CORNER ${n}/${total}`;
    case 'box-4': return 'TOP SPAN';
    case 'clamp': return `CLAMP ${n}/${total}`;
    case 'led-cabinet-500': return `LED PANEL ${n}/${total}`;
    case 'light-moving-wash': return 'MOVING WASH';
    case 'light-audience-blinder': return 'BLINDER';
    case 'pa-ground-sub': return `PA SUB ${n}/${total}`;
    case 'leg': return `SHORT LEG ${n}/${total}`;
    case 'deck': return 'LOW MIC DECK';
    case 'mic': return 'BOOM MIC';
    case 'barrier': return `STAGE BARRIER ${n}/${total}`;
    case 'hazer': return 'STAGE HAZER';
    default: return kind.toUpperCase();
  }
}

export const POWER_ON_DEMO_STEPS: readonly DemoBuildStep[] = Object.freeze(steps);
/** Convenience for validation: the 22 real, ordered Studio placements in the demo. */
export const POWER_ON_DEMO_REAL_PIECES: readonly PlacedPiece[] = Object.freeze(steps.flatMap((step) => (step.piece ? [step.piece] : [])));
export const POWER_ON_DEMO_PROPS: readonly CinematicPropSpec[] = Object.freeze(steps.flatMap((step) => (step.prop ? [step.prop] : [])));

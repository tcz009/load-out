/**
 * Truss Master — lattice occupancy, port mating, structural validation and
 * placement checking. Pure geometry in half-metre grid units; no Three.js.
 */
import {siteSceneryKitItem} from '../festival/security-kit';
import {
  basisFor,
  canonicalizePlacement,
  getComponent,
  localToWorld,
  orientationCount,
  requireComponent,
  rotateVec,
  worldPortsFor,
  type WorldPort,
} from './components';
import type {
  ComponentDef,
  GridPos,
  GridSize,
  Issue,
  PlacedPiece,
  PortDef,
  Vec3,
} from './types';
import { gridToM, vAdd, vDot, vEq, vKey, vSub } from './types';

export const GRID = 1;
const OPPOSITE_DOT = -0.999;

/* -------------------------------------------------------------------------- */
/* Occupancy                                                                  */
/* -------------------------------------------------------------------------- */

export interface OccupancyKeys {
  keys: string[];
  cells: Vec3[];
}

function axisOf(ex: Vec3): 'x' | 'y' | 'z' {
  return ex[0] !== 0 ? 'x' : ex[1] !== 0 ? 'y' : 'z';
}

/**
 * Lattice keys claimed by a piece. Trusses own unit edge cells plus their
 * interior nodes (end nodes stay free for junctions/couplers); junctions and
 * couplers own a node; rigging owns an aux slot on a node; LED panels own
 * their screen cells; light fixtures and clamps are policed purely by their
 * sockets so one clamp can only ever hold one fixture.
 */
export function occupancyOf(comp: ComponentDef, placement: PlacedPiece): OccupancyKeys {
  const keys: string[] = [];
  const cells: Vec3[] = [];
  const a = placement.anchor;
  const basis = basisFor(comp.orientationMode, placement.orientation);
  const occ = comp.occupancy;

  switch (occ.kind) {
    case 'truss': {
      const span = comp.span ?? 0;
      const ex = basis.ex;
      const axis = axisOf(ex);
      for (let i = 0; i < span; i += 1) {
        const cell: Vec3 = [a[0] + ex[0] * i, a[1] + ex[1] * i, a[2] + ex[2] * i];
        keys.push(`e:${cell[0]},${cell[1]},${cell[2]}:${axis}`);
        cells.push(cell);
      }
      for (let i = 1; i < span; i += 1) {
        const node: Vec3 = [a[0] + ex[0] * i, a[1] + ex[1] * i, a[2] + ex[2] * i];
        keys.push(`n:${node[0]},${node[1]},${node[2]}`);
        cells.push(node);
      }
      break;
    }
    case 'node': {
      keys.push(`n:${a[0]},${a[1]},${a[2]}`);
      cells.push([a[0], a[1], a[2]]);
      break;
    }
    case 'ground': {
      keys.push(`gn:${a[0]},${a[2]}`);
      cells.push([a[0], 0, a[2]]);
      break;
    }
    case 'tower': {
      const h = occ.height;
      keys.push(`gn:${a[0]},${a[2]}`);
      cells.push([a[0], 0, a[2]]);
      for (let i = 0; i < h; i += 1) {
        keys.push(`e:${a[0]},${i},${a[2]}:y`);
        cells.push([a[0], i, a[2]]);
      }
      for (let i = 1; i < h; i += 1) {
        keys.push(`n:${a[0]},${i},${a[2]}`);
        cells.push([a[0], i, a[2]]);
      }
      break;
    }
    case 'outrigger': {
      const ex = basis.ex;
      for (let i = 1; i <= occ.length; i += 1) {
        const c: Vec3 = [a[0] + ex[0] * i, 0, a[2] + ex[2] * i];
        keys.push(`gn:${c[0]},${c[2]}`);
        cells.push(c);
      }
      break;
    }
    case 'led': {
      // Screen occupancy is symmetric so a 180° yaw covers the same cells.
      const facingX = Math.abs(basis.ez[0]) > 0.5;
      const baseX = a[0];
      const baseZ = a[2];
      const start = -Math.floor(occ.width / 2);
      for (let j = 1; j <= occ.height; j += 1) {
        for (let i = start; i < start + occ.width; i += 1) {
          const c: Vec3 = facingX ? [baseX, a[1] - j, baseZ + i] : [baseX + i, a[1] - j, baseZ];
          keys.push(`led:${c[0]},${c[1]},${c[2]}`);
          cells.push(c);
        }
      }
      break;
    }
    case 'block': {
      for (let ix = 0; ix < occ.width; ix += 1) {
        for (let iz = 0; iz < occ.depth; iz += 1) {
          const c: Vec3 = [
            a[0] + basis.ex[0] * ix + basis.ez[0] * iz,
            a[1],
            a[2] + basis.ex[2] * ix + basis.ez[2] * iz,
          ];
          keys.push(`pc:${c[0]},${c[1]},${c[2]}`);
          cells.push(c);
        }
      }
      break;
    }
    case 'nodeAux': {
      keys.push(`aux:${a[0]},${a[1]},${a[2]}`);
      cells.push([a[0], a[1], a[2]]);
      break;
    }
    case 'fixture':
      break;
  }
  return { keys, cells };
}

/** Axis-aligned extents of a piece in grid units (used for cameras and drawings). */
export function placementExtent(comp: ComponentDef, placement: PlacedPiece): { min: Vec3; max: Vec3 } {
  const a = placement.anchor;
  const scenery=siteSceneryKitItem(comp.id);
  if(scenery){const [w,h,d]=scenery.dims,turn=placement.orientation%2!==0;const x=turn?d:w,z=turn?w:d;return {min:[a[0]-x,a[1],a[2]-z],max:[a[0]+x,a[1]+2*h,a[2]+z]};}
  const basis = basisFor(comp.orientationMode, placement.orientation);
  const min: Vec3 = [a[0], a[1], a[2]];
  const max: Vec3 = [a[0], a[1], a[2]];
  const grow = (v: Vec3) => {
    for (let i = 0; i < 3; i += 1) {
      min[i] = Math.min(min[i], v[i]);
      max[i] = Math.max(max[i], v[i]);
    }
  };
  switch (comp.shape) {
    case 'truss': {
      const far = localToWorld(basis, a, [comp.span ?? 0, 0, 0]);
      grow(far);
      break;
    }
    case 'tower': {
      grow(localToWorld(basis, a, [0, comp.height ?? 0, 0]));
      break;
    }
    case 'outrigger': {
      const len = comp.occupancy.kind === 'outrigger' ? comp.occupancy.length : 3;
      grow(localToWorld(basis, a, [len, 0, 0]));
      break;
    }
    case 'base':
    case 'ballast':
      grow([a[0] + 1, a[1] + 1, a[2] + 1]);
      grow([a[0] - 1, a[1], a[2] - 1]);
      break;
    case 'led':
      grow([a[0] - 2, a[1] - 2, a[2] - 1]);
      grow([a[0] + 2, a[1] + 1, a[2] + 1]);
      break;
    case 'led-cabinet': {
      for (const cell of occupancyOf(comp, placement).cells) {
        grow([cell[0], cell[1], cell[2]]);
        grow([cell[0] + basis.ex[0] + basis.ez[0], cell[1] + 1, cell[2] + basis.ex[2] + basis.ez[2]]);
      }
      grow(a);
      break;
    }
    case 'deck': {
      if (comp.occupancy.kind === 'block') {
        for (const [ix, iz] of [[0, 0], [comp.occupancy.width, 0], [0, comp.occupancy.depth], [comp.occupancy.width, comp.occupancy.depth]]) {
          grow([
            a[0] + basis.ex[0] * ix + basis.ez[0] * iz,
            a[1],
            a[2] + basis.ex[2] * ix + basis.ez[2] * iz,
          ]);
        }
      }
      break;
    }
    case 'ring':
      grow([a[0] - 2, a[1] - 2, a[2] - 2]);
      grow([a[0] + 2, a[1] + 1, a[2] + 2]);
      break;
    case 'light-par':
    case 'light-beam':
      grow([a[0] - 1, a[1] - 2, a[2] - 1]);
      grow([a[0] + 1, a[1] + 1, a[2] + 1]);
      break;
    case 'clamp':
      grow([a[0] + 0.5, a[1] + 0.5, a[2] + 0.5]);
      grow([a[0] - 0.5, a[1] - 0.5, a[2] - 0.5]);
      break;
    case 'brace':
    case 'safety-clip':
      grow([a[0] + 1, a[1] + 1, a[2] + 1]);
      grow([a[0] - 1, a[1] - 1, a[2] - 1]);
      break;
    default:
      break;
  }
  return { min, max };
}

/* -------------------------------------------------------------------------- */
/* Port compatibility                                                         */
/* -------------------------------------------------------------------------- */

export function kindsCompatible(a: PortDef, b: PortDef): boolean {
  return a.kind === b.kind || a.kind === 'universal' || b.kind === 'universal';
}

export function gendersCompatible(a: PortDef, b: PortDef): boolean {
  return a.gender === 'either' || b.gender === 'either' || a.gender !== b.gender;
}

export function portsOppose(aDir: Vec3, bDir: Vec3): boolean {
  return vDot(aDir, bDir) <= OPPOSITE_DOT;
}

type PortLike = { kind: PortDef['kind']; gender: PortDef['gender']; dir?: Vec3; worldDir?: Vec3 };

/** Compatibility of two ports using world directions (WorldPort) or local dirs (PortDef). */
export function portsCompatible(a: PortLike, b: PortLike): boolean {
  const ad = a.worldDir ?? a.dir;
  const bd = b.worldDir ?? b.dir;
  if (!ad || !bd) return false;
  return portsOppose(ad, bd) && kindsCompatible(a as PortDef, b as PortDef) && gendersCompatible(a as PortDef, b as PortDef);
}

const KIND_LABEL: Record<string, string> = {
  box: 'box truss',
  tri: 'tri truss',
  ladder: 'ladder truss',
  universal: 'base socket',
  mount: 'truss mount',
  fixture: 'fixture socket',
  speaker: 'speaker seat',
  'led-edge': 'LED cabinet edge',
  'stage-leg': 'stage leg socket',
  'stage-edge': 'stage edge socket',
  'pipe-drape-base': 'pipe-drape base socket',
  'pipe-drape-crossbar': 'pipe-drape crossbar socket',
  'pipe-drape-hang': 'drape hanger',
};

/** Human-readable reason two ports cannot mate. */
export function describeIncompatibility(a: PortDef, b: PortDef): string {
  if (a.kind === 'fixture' && b.kind === 'mount') {
    return 'That is a bare truss mount. Clip a half-coupler clamp there first, then hang the fixture.';
  }
  if (a.kind === 'mount' && b.kind === 'fixture') {
    return 'Half-couplers clip onto truss mounts, not fixture sockets.';
  }
  if (a.trussEnd && b.trussEnd) {
    if (!gendersCompatible(a, b)) return 'Two spigots cannot join directly. Fit a junction or an in-line coupler.';
    return `Connection mismatch: ${KIND_LABEL[a.kind] ?? a.kind} will not seat in a ${KIND_LABEL[b.kind] ?? b.kind} socket.`;
  }
  if (!kindsCompatible(a, b)) {
    return `Socket mismatch: this needs a ${KIND_LABEL[b.kind] ?? b.kind} connection, not a ${KIND_LABEL[a.kind] ?? a.kind} one.`;
  }
  if (!gendersCompatible(a, b)) {
    if (a.gender === 'female' && b.gender === 'female') return 'Two sockets cannot join. This needs a spigot.';
    return 'Two spigots cannot join directly. Fit a junction or an in-line coupler.';
  }
  return 'Those connectors do not line up.';
}

/* -------------------------------------------------------------------------- */
/* Build index: ports, mates, grounding, structural issues                    */
/* -------------------------------------------------------------------------- */

export interface IndexedPiece {
  index: number;
  placement: PlacedPiece;
  comp: ComponentDef;
  key: string;
  ports: WorldPort[];
  topGrid: number;
  botGrid: number;
}

export interface Attachment {
  index: number;
  /** Index of the piece this one is attached to (support, connector or node). */
  to: number;
  how: 'support' | 'brace' | 'outrigger' | 'ballast';
}

export interface BuildIndex {
  pieces: IndexedPiece[];
  occ: Map<string, number>;
  portsByPos: Map<string, WorldPort[]>;
  mated: Map<string, string>;
  matePairs: Array<[WorldPort, WorldPort]>;
  attachments: Attachment[];
  grounded: Set<number>;
  issues: Issue[];
  ok: boolean;
}

function topOf(comp: ComponentDef, placement: PlacedPiece, ports: WorldPort[]): { top: number; bottom: number } {
  // Structure height is measured to the highest socket / anchor (truss centre line).
  // It ignores cross-section thickness, so a 2.5 m frame is 2.5 m tall, not 3 m.
  let top = placement.anchor[1];
  let bottom = placement.anchor[1];
  for (const p of ports) {
    top = Math.max(top, p.worldPos[1]);
    bottom = Math.min(bottom, p.worldPos[1]);
  }
  if (comp.shape === 'tower') top = Math.max(top, placement.anchor[1] + (comp.height ?? 0));
  return { top, bottom };
}

/** Maximum compatible matching inside one tiny port bucket (normally 2–8 ports). */
function matchBucket(bucket: WorldPort[]): { mated: Map<string, string>; pairs: Array<[WorldPort, WorldPort]>; unmatched: WorldPort[] } {
  const n = bucket.length;
  const best: Array<{ a: number; b: number }> = [];
  const used = new Array<boolean>(n).fill(false);
  const chosen: Array<{ a: number; b: number }> = [];

  const canPair = (i: number, j: number): boolean => {
    const a = bucket[i];
    const b = bucket[j];
    if (a.pieceIndex === b.pieceIndex) return false;
    return portsCompatible(a, b);
  };

  // Small exhaustive search (bucket size is tiny). Ties prefer earlier ports.
  const search = (start: number, count: number): void => {
    if (count + Math.floor((n - start) / 1) < best.length) return;
    let i = start;
    while (i < n && used[i]) i += 1;
    if (i >= n) {
      if (count > best.length) {
        best.length = 0;
        for (const c of chosen) best.push(c);
      }
      return;
    }
    used[i] = true;
    let paired = false;
    for (let j = i + 1; j < n; j += 1) {
      if (used[j] || !canPair(i, j)) continue;
      used[j] = true;
      chosen.push({ a: i, b: j });
      search(i + 1, count + 1);
      chosen.pop();
      used[j] = false;
      paired = true;
    }
    used[i] = false;
    if (!paired || count < best.length) search(i + 1, count);
  };
  search(0, 0);

  const mated = new Map<string, string>();
  const pairs: Array<[WorldPort, WorldPort]> = [];
  const matchedSet = new Set<number>();
  for (const { a, b } of best) {
    mated.set(bucket[a].key, bucket[b].key);
    mated.set(bucket[b].key, bucket[a].key);
    pairs.push([bucket[a], bucket[b]]);
    matchedSet.add(a);
    matchedSet.add(b);
  }
  const unmatched = bucket.filter((_, i) => !matchedSet.has(i));
  return { mated, pairs, unmatched };
}

function connectorAt(pieces: IndexedPiece[], anchor: Vec3): IndexedPiece | undefined {
  return pieces.find(
    (p) =>
      (p.comp.category === 'junction' || p.comp.category === 'coupler') &&
      p.placement.anchor[0] === anchor[0] &&
      p.placement.anchor[1] === anchor[1] &&
      p.placement.anchor[2] === anchor[2],
  );
}

function supportAt(pieces: IndexedPiece[], anchor: Vec3): IndexedPiece | undefined {
  return pieces.find((p) => p.comp.support && vEq(p.placement.anchor, anchor));
}

function supportsNear(pieces: IndexedPiece[], anchor: Vec3): IndexedPiece | undefined {
  return pieces.find(
    (p) =>
      p.comp.support &&
      Math.abs(p.placement.anchor[0] - anchor[0]) <= 1 &&
      Math.abs(p.placement.anchor[2] - anchor[2]) <= 1 &&
      p.placement.anchor[1] === 0 &&
      anchor[1] === 0,
  );
}

/**
 * Build the full index of a set of placements: canonical placements, world
 * ports, compatible socket mates, attachment edges, grounded connectivity and
 * structural issue list.
 */
export function buildIndex(rawPieces: PlacedPiece[], grid?: GridSize): BuildIndex {
  const issues: Issue[] = [];
  const pieces: IndexedPiece[] = [];
  const occ = new Map<string, number>();
  const portsByPos = new Map<string, WorldPort[]>();
  const keys = new Set<string>();

  rawPieces.forEach((raw, index) => {
    const comp = getComponent(raw.componentId);
    if (!comp) {
      issues.push({ code: 'invalid-component', message: `Unknown component "${raw.componentId}".`, severity: 'error' });
      return;
    }
    const orientation = ((raw.orientation % orientationCount(comp.orientationMode)) + orientationCount(comp.orientationMode)) % orientationCount(comp.orientationMode);
    const placement = canonicalizePlacement(comp, { ...raw, orientation });
    const key = `${placement.componentId}@${placement.anchor[0]},${placement.anchor[1]},${placement.anchor[2]}#${placement.orientation}`;
    if (keys.has(key)) {
      issues.push({ code: 'occupied', message: `Duplicate ${comp.name} at the same spot.`, pieceKey: key, severity: 'error' });
      return;
    }
    keys.add(key);
    const ports = worldPortsFor(comp, placement, index);
    const indexed: IndexedPiece = {
      index,
      placement,
      comp,
      key,
      ports,
      topGrid: 0,
      botGrid: 0,
    };
    const top = topOf(comp, placement, ports);
    indexed.topGrid = top.top;
    indexed.botGrid = top.bottom;
    pieces.push(indexed);

    // Occupancy collisions.
    const { keys: occKeys, cells } = occupancyOf(comp, placement);
    for (const k of occKeys) {
      const prev = occ.get(k);
      if (prev !== undefined) {
        const other = pieces.find((p) => p.index === prev);
        issues.push({
          code: 'occupied',
          message: `${comp.name} overlaps ${other?.comp.name ?? 'another piece'}.`,
          pieceKey: key,
          severity: 'error',
        });
      } else {
        occ.set(k, index);
      }
    }
    if (grid) {
      const inBounds = (v: Vec3) =>
        v[0] >= 0 && v[0] < grid.width && v[1] >= 0 && v[1] < grid.height && v[2] >= 0 && v[2] < grid.depth;
      const outside =
        !inBounds(placement.anchor) ||
        cells.some((c) => !inBounds(c)) ||
        ports.some((p) => !inBounds(p.worldPos)) ||
        (comp.support && comp.occupancy.kind !== 'outrigger' && placement.anchor[1] !== 0);
      if (outside) {
        issues.push({
          code: 'out-of-bounds',
          message: `${comp.name} falls outside the build zone.`,
          pieceKey: key,
          severity: 'error',
        });
      }
    }
  });

  // Port buckets.
  for (const p of pieces) {
    for (const port of p.ports) {
      const k = vKey(port.worldPos);
      const bucket = portsByPos.get(k);
      if (bucket) bucket.push(port);
      else portsByPos.set(k, [port]);
    }
  }

  const mated = new Map<string, string>();
  const matePairs: Array<[WorldPort, WorldPort]> = [];
  for (const bucket of portsByPos.values()) {
    const result = matchBucket(bucket);
    for (const [a, b] of result.pairs) {
      mated.set(a.key, b.key);
      mated.set(b.key, a.key);
      matePairs.push([a, b]);
    }
    for (const port of result.unmatched) {
      const byKey = (key: string) => {
        for (const p of pieces) if (p.index === Number(key.split(':')[0])) return p;
        return undefined;
      };
      if (port.trussEnd) {
        const opposite = bucket.filter((o) => o.pieceIndex !== port.pieceIndex && o.key !== port.key && portsOppose(o.worldDir, port.worldDir));
        if (opposite.length > 0) {
          // Pick the most informative opposite port for the message.
          const other = opposite.find((o) => !mated.has(o.key)) ?? opposite[0];
          issues.push({
            code: 'incompatible-port',
            message: describeIncompatibility(port, other),
            pieceKey: byKey(port.key)?.key,
            portId: port.id,
            severity: 'error',
          });
        } else {
          const neighbors = bucket.filter((o) => o.pieceIndex !== port.pieceIndex);
          if (neighbors.length > 0) {
            issues.push({
              code: 'unjointed-end',
              message: 'A truss end is touching another part without a junction or coupler. Fit a connector there.',
              pieceKey: byKey(port.key)?.key,
              portId: port.id,
              severity: 'error',
            });
          }
        }
      }
    }
  }

  // Attachment edges: outriggers and ballast lean on supports; braces/clips sit on connectors.
  const attachments: Attachment[] = [];
  for (const p of pieces) {
    if (p.comp.shape === 'outrigger') {
      const s = supportAt(pieces, p.placement.anchor);
      if (s) attachments.push({ index: p.index, to: s.index, how: 'outrigger' });
      else issues.push({ code: 'needs-support', message: 'Outrigger legs must start at a base plate or tower mast.', pieceKey: p.key, severity: 'error' });
    } else if (p.comp.shape === 'ballast') {
      const s = supportsNear(pieces, p.placement.anchor);
      if (s) attachments.push({ index: p.index, to: s.index, how: 'ballast' });
      else issues.push({ code: 'needs-support', message: 'Ballast must sit next to a base plate or tower mast.', pieceKey: p.key, severity: 'error' });
    } else if (p.comp.shape === 'brace' || p.comp.shape === 'safety-clip') {
      const c = connectorAt(pieces, p.placement.anchor);
      if (c) attachments.push({ index: p.index, to: c.index, how: 'brace' });
      else issues.push({ code: 'no-aux', message: 'Braces and clips bolt onto a junction or coupler.', pieceKey: p.key, severity: 'error' });
    }
    if (p.comp.shape === 'deck') {
      for (const port of p.ports) {
        if (port.kind === 'stage-leg' && !mated.has(port.key)) {
          issues.push({ code: 'needs-support', message: 'A deck socket has no stage leg under it. Fit a separate leg to every socket.', pieceKey: p.key, portId: port.id, severity: 'error' });
        }
      }
    }
    if (p.comp.shape === 'led-cabinet') {
      const clamp = pieces.find((other) => other.comp.shape === 'clamp'
        && other.placement.anchor[0] === p.placement.anchor[0]
        && other.placement.anchor[1] === p.placement.anchor[1]
        && other.placement.anchor[2] === p.placement.anchor[2]);
      if (clamp) attachments.push({ index: p.index, to: clamp.index, how: 'support' });
    }
  }

  // Grounded connectivity.
  const adj = new Map<number, Set<number>>();
  const link = (a: number, b: number) => {
    if (!adj.has(a)) adj.set(a, new Set());
    if (!adj.has(b)) adj.set(b, new Set());
    adj.get(a)!.add(b);
    adj.get(b)!.add(a);
  };
  for (const p of pieces) if (p.comp.support) link(p.index, p.index);
  for (const [a, b] of matePairs) link(a.pieceIndex, b.pieceIndex);
  for (const at of attachments) link(at.index, at.to);

  const grounded = new Set<number>();
  const queue: number[] = [];
  for (const p of pieces) {
    if (p.comp.support) {
      grounded.add(p.index);
      queue.push(p.index);
    }
  }
  while (queue.length) {
    const cur = queue.shift()!;
    for (const next of adj.get(cur) ?? []) {
      if (!grounded.has(next)) {
        grounded.add(next);
        queue.push(next);
      }
    }
  }

  for (const p of pieces) {
    if (!p.comp.cosmetic && !grounded.has(p.index)) {
      issues.push({
        code: 'unsupported',
        message: `${p.comp.name} is not connected to a grounded support yet.`,
        pieceKey: p.key,
        severity: 'error',
      });
    }
  }

  if (pieces.length > 0) {
    const hasSupport = pieces.some((p) => p.comp.support);
    if (!hasSupport) {
      issues.push({
        code: 'no-support',
        message: 'Every rig needs a base plate or tower mast on the ground.',
        severity: 'error',
      });
    }
    const stability = stabilityFromIndex({ pieces, grounded, issues, ok: true } as BuildIndex);
    if (!stability.ok) {
      issues.push({
        code: 'needs-stabiliser',
        message: `Height ${stability.heightM.toFixed(1)} m needs a stabiliser. Add an outrigger leg or a ballast block.`,
        severity: 'error',
      });
    }
  }

  return {
    pieces,
    occ,
    portsByPos,
    mated,
    matePairs,
    attachments,
    grounded,
    issues,
    ok: issues.every((i) => i.severity !== 'error'),
  };
}

/* -------------------------------------------------------------------------- */
/* Stability report                                                           */
/* -------------------------------------------------------------------------- */

export interface StabilityReport {
  ok: boolean;
  heightM: number;
  weightKg: number;
  ballastKg: number;
  supports: number;
  stabilisers: number;
  lights: number;
  leds: number;
  hoops: number;
  pieces: number;
  needsStabiliser: boolean;
}

export const STABILISER_HEIGHT_M = 3.0;

export function stabilityFromIndex(index: Pick<BuildIndex, 'pieces' | 'grounded'>): StabilityReport {
  let topGrid = 0;
  let weightKg = 0;
  let ballastKg = 0;
  let supports = 0;
  let stabilisers = 0;
  let lights = 0;
  let leds = 0;
  let hoops = 0;
  for (const p of index.pieces) {
    if (p.comp.cosmetic) continue;
    topGrid = Math.max(topGrid, p.topGrid);
    weightKg += p.comp.weightKg;
    ballastKg += p.comp.ballastKg ?? 0;
    if (p.comp.support) supports += 1;
    if (p.comp.stabiliser) stabilisers += 1;
    if (p.comp.category === 'fixture') lights += 1;
    if (p.comp.category === 'led' && p.comp.shape !== 'ring') leds += 1;
    if (p.comp.shape === 'ring') hoops += 1;
  }
  const heightM = Math.round(topGrid * 0.5 * 100) / 100;
  const needsStabiliser = heightM >= STABILISER_HEIGHT_M - 1e-9 && stabilisers === 0 && index.pieces.length > 0;
  return {
    ok: !needsStabiliser,
    heightM,
    weightKg: Math.round(weightKg * 10) / 10,
    ballastKg,
    supports,
    stabilisers,
    lights,
    leds,
    hoops,
    pieces: index.pieces.length,
    needsStabiliser,
  };
}

export function stabilityReport(pieces: PlacedPiece[]): StabilityReport {
  const idx = buildIndex(pieces);
  return stabilityFromIndex(idx);
}

/** Full structural validation with a friendly issue list. */
export function validateStructure(pieces: PlacedPiece[], grid?: GridSize): { ok: boolean; issues: Issue[]; report: StabilityReport; index: BuildIndex } {
  const index = buildIndex(pieces, grid);
  const report = stabilityFromIndex(index);
  return { ok: index.ok, issues: index.issues, report, index };
}

/* -------------------------------------------------------------------------- */
/* Single placement check (the same rules the magnetic snap uses)             */
/* -------------------------------------------------------------------------- */

export interface PlacementCheck {
  ok: boolean;
  issues: Issue[];
  placement: PlacedPiece | null;
  comp: ComponentDef | null;
  mates: Array<{ portId: string; otherPieceIndex: number; otherPortId: string }>;
}

export interface PlacementContext {
  grid: GridSize;
  /** Remaining stock for limited-inventory modes. Undefined means unlimited. */
  stock?: Record<string, number>;
  /** Ignore one piece (used when moving a piece in the Studio). */
  ignorePieceIndex?: number;
}

const EMPTY: PlacementCheck = { ok: false, issues: [], placement: null, comp: null, mates: [] };

function nameOf(index: BuildIndex, pieceIndex: number): string {
  return index.pieces.find((p) => p.index === pieceIndex)?.comp.name ?? 'another piece';
}

function inZone(v: Vec3, grid: GridSize): boolean {
  return v[0] >= 0 && v[0] < grid.width && v[1] >= 0 && v[1] < grid.height && v[2] >= 0 && v[2] < grid.depth;
}

/**
 * Validate one placement against the current build index. This is the single
 * source of truth for snapping, drag-placement and Studio moves.
 */
export function checkPlacement(index: BuildIndex, raw: PlacedPiece, ctx: PlacementContext): PlacementCheck {
  const comp = getComponent(raw.componentId);
  if (!comp) {
    return { ok: false, issues: [{ code: 'invalid-component', message: `Unknown component "${raw.componentId}".`, severity: 'error' }], placement: null, comp: null, mates: [] };
  }
  if (!Number.isFinite(raw.orientation) || raw.orientation < 0 || raw.orientation >= orientationCount(comp.orientationMode)) {
    return { ok: false, issues: [{ code: 'invalid-orientation', message: 'That rotation is not available for this part.', severity: 'error' }], placement: null, comp, mates: [] };
  }
  if (!raw.anchor.every((n) => Number.isInteger(n))) {
    return { ok: false, issues: [{ code: 'bad-anchor', message: 'Pieces snap to the half-metre grid.', severity: 'error' }], placement: null, comp, mates: [] };
  }

  const placement = canonicalizePlacement(comp, raw);
  const key = `${placement.componentId}@${placement.anchor[0]},${placement.anchor[1]},${placement.anchor[2]}#${placement.orientation}`;
  const issues: Issue[] = [];
  const add = (code: Issue['code'], message: string, portId?: string) => {
    issues.push({ code, message, pieceKey: key, portId, severity: 'error' });
  };

  // Stock (limited modes only).
  if (ctx.stock && (ctx.stock[comp.id] ?? 0) <= 0) {
    add('no-stock', `No ${comp.name} left in stock. Remove one to reuse it.`);
  }

  // Bounds: anchor, occupied cells and every port must be inside the build zone.
  const { keys: occKeys, cells } = occupancyOf(comp, placement);
  const ports = worldPortsFor(comp, placement, -1);
  const outside =
    !inZone(placement.anchor, ctx.grid) ||
    cells.some((c) => !inZone(c, ctx.grid)) ||
    ports.some((p) => !inZone(p.worldPos, ctx.grid));
  if (outside) {
    add('out-of-bounds', 'That would stick outside the build zone.');
  }

  // Occupancy.
  for (const k of occKeys) {
    const hit = index.occ.get(k);
    if (hit !== undefined) {
      add('occupied', `That space is taken by ${nameOf(index, hit)}.`);
      break;
    }
  }

  // Only the fictional prop footprint is checked here; no operational or structural assessment.
  const scenery=siteSceneryKitItem(comp.id);
  if(scenery||index.pieces.some(p=>siteSceneryKitItem(p.comp.id))){
    const e=placementExtent(comp,placement);
    if(scenery&&placement.anchor[1]!==0)add('bad-anchor','Place the scenic event item on the ground.');
    if(scenery&&(e.min[0]<0||e.min[2]<0||e.max[0]>ctx.grid.width||e.max[2]>ctx.grid.depth||e.max[1]>ctx.grid.height))add('out-of-bounds','Keep the full game prop inside the drawing.');
    const overlap=index.pieces.find(p=>{if(!scenery&&!siteSceneryKitItem(p.comp.id))return false;const b=placementExtent(p.comp,p.placement);return e.min[0]<b.max[0]&&e.max[0]>b.min[0]&&e.min[2]<b.max[2]&&e.max[2]>b.min[2]&&e.min[1]<b.max[1]&&e.max[1]>b.min[1];});
    if(overlap)add('occupied','Keep this scenic prop clear of '+overlap.comp.name+'.');
  }
  // Set dressing from the 3D-kit handover is cosmetic: it still has to sit
  // inside the build zone and not collide with another piece, but it has no
  // agreed structural sockets, support rule or inventory rule to enforce.
  if (comp.cosmetic) {
    const uniqueIssues = issues.filter((issue, index) => issues.findIndex((other) => other.code === issue.code && other.message === issue.message) === index);
    return { ok: uniqueIssues.every((i) => i.severity !== 'error'), issues: uniqueIssues, placement, comp, mates: [] };
  }

  // Anchor rules for ground-mounted pieces.
  if ((comp.shape === 'base' || comp.shape === 'tower' || comp.shape === 'outrigger' || comp.shape === 'ballast') && placement.anchor[1] !== 0) {
    add('bad-anchor', 'Base plates, masts, outriggers and ballast must sit on the ground.');
  }

  // Support adjacency rules.
  if (comp.shape === 'outrigger') {
    if (!supportAt(index.pieces, placement.anchor)) add('needs-support', 'Outrigger legs start at a base plate or tower mast.');
  }
  if (comp.shape === 'ballast') {
    if (!supportsNear(index.pieces, placement.anchor)) add('needs-support', 'Ballast must sit on a free ground cell next to a base plate or tower mast.');
  }
  if (comp.shape === 'brace' || comp.shape === 'safety-clip') {
    if (!connectorAt(index.pieces, placement.anchor)) add('no-aux', 'Braces and clips bolt onto a junction or a coupler.');
  }

  // Port analysis against existing pieces.
  const mates: PlacementCheck['mates'] = [];
  const candidateMatched = new Set<string>();
  let hasMate = false;

  for (const cp of ports) {
    const bucket = index.portsByPos.get(vKey(cp.worldPos));
    if (!bucket) continue;
    const opposite = bucket.filter((ep) => portsOppose(cp.worldDir, ep.worldDir));
    if (opposite.length === 0) continue;
    const compat = opposite.filter((ep) => kindsCompatible(cp, ep) && gendersCompatible(cp, ep));
    const free = compat.filter((ep) => !index.mated.has(ep.key));
    const busy = compat.filter((ep) => index.mated.has(ep.key));
    if (free.length > 0) {
      const other = free[0];
      mates.push({ portId: cp.id, otherPieceIndex: other.pieceIndex, otherPortId: other.id });
      candidateMatched.add(cp.id);
      hasMate = true;
    } else if (busy.length > 0) {
      add('port-busy', 'That socket is already connected.', cp.id);
    } else {
      add('incompatible-port', describeIncompatibility(cp, opposite[0]), cp.id);
    }
  }

  // Free truss ends may not touch other parts without a connector.
  for (const cp of ports) {
    if (!cp.trussEnd || candidateMatched.has(cp.id)) continue;
    const bucket = index.portsByPos.get(vKey(cp.worldPos));
    if (bucket && bucket.some((ep) => ep.pieceIndex !== -1)) {
      // A compatible free mate would have been found above; so this is an unjointed clash.
      if (!issues.some((i) => i.code === 'unjointed-end' || i.code === 'incompatible-port' || i.code === 'port-busy')) {
        add('unjointed-end', 'That truss end is touching another part without a junction or coupler. Fit a connector there.', cp.id);
      }
    }
  }
  // Existing free truss ends at positions the candidate touches must be mated by it.
  for (const cp of ports) {
    const bucket = index.portsByPos.get(vKey(cp.worldPos));
    if (!bucket) continue;
    for (const ep of bucket) {
      if (!ep.trussEnd || index.mated.has(ep.key)) continue;
      const matedByCandidate = mates.some((m) => m.otherPieceIndex === ep.pieceIndex && m.otherPortId === ep.id);
      if (!matedByCandidate && !candidateMatched.has(cp.id)) {
        add('unjointed-end', 'That truss end is touching another part without a junction or coupler. Fit a connector there.');
        break;
      }
    }
  }

  // Grounding: a new piece must be a support itself, or attach to a grounded part.
  const isSupport = Boolean(comp.support);
  const ledClamp = comp.shape === 'led-cabinet'
    ? index.pieces.find((p) => p.comp.shape === 'clamp'
      && p.placement.anchor[0] === placement.anchor[0]
      && p.placement.anchor[1] === placement.anchor[1]
      && p.placement.anchor[2] === placement.anchor[2])
    : undefined;
  const clampedLed = Boolean(ledClamp && index.grounded.has(ledClamp.index));
  if (!isSupport) {
    if (comp.shape === 'outrigger') {
      const s = supportAt(index.pieces, placement.anchor);
      if (!s || !index.grounded.has(s.index)) add('not-grounded', 'That outrigger is not on a grounded base plate or mast.');
    } else if (comp.shape === 'ballast') {
      const s = supportsNear(index.pieces, placement.anchor);
      if (!s || !index.grounded.has(s.index)) add('not-grounded', 'That ballast is not next to a grounded base plate or mast.');
    } else if (comp.shape === 'brace' || comp.shape === 'safety-clip') {
      const c = connectorAt(index.pieces, placement.anchor);
      if (c && !index.grounded.has(c.index)) add('not-grounded', 'That junction is not connected to the ground yet.');
    } else if (clampedLed) {
      // A half-coupler clamp on the top-left cabinet socket suspends the LED wall.
    } else {
      const groundedMate = mates.some((m) => index.grounded.has(m.otherPieceIndex));
      if (!hasMate && mates.length === 0) {
        // The distinction between "nothing to attach to" and "wrong connector" matters for feedback.
        if (!issues.some((i) => i.code === 'incompatible-port' || i.code === 'port-busy' || i.code === 'unjointed-end')) {
          add('not-connected', comp.category === 'clamp' ? 'Half-couplers clip onto a truss mount point (the collars along a horizontal truss).' : 'That part has nothing to connect to. Snap it to a free, matching socket.');
        }
      } else if (!groundedMate) {
        add('not-grounded', 'That part is not connected to a grounded support yet.');
      }
    }
  }

  const seen = new Set<string>();
  const uniqueIssues = issues.filter((i) => {
    const k = `${i.code}|${i.message}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const ok = uniqueIssues.every((i) => i.severity !== 'error');
  return { ok, issues: uniqueIssues, placement, comp, mates };
}

/* -------------------------------------------------------------------------- */
/* Target / blueprint diff                                                    */
/* -------------------------------------------------------------------------- */

export function normalizedPieces(pieces: PlacedPiece[]): PlacedPiece[] {
  const out: PlacedPiece[] = [];
  for (const p of pieces) {
    const comp = getComponent(p.componentId);
    if (!comp) continue;
    out.push(canonicalizePlacement(comp, p));
  }
  return out;
}

export function keyOfCanonical(p: PlacedPiece): string {
  return `${p.componentId}@${p.anchor[0]},${p.anchor[1]},${p.anchor[2]}#${p.orientation}`;
}

export interface PlacementDiff {
  matched: number;
  total: number;
  missing: PlacedPiece[];
  extra: PlacedPiece[];
  missingKeys: string[];
  extraKeys: string[];
  /** True when the placed set equals the target exactly (structure validity is checked separately). */
  exact: boolean;
}

/** Multiset difference between what is placed and the blueprint target. */
export function diffPlacement(placed: PlacedPiece[], target: PlacedPiece[]): PlacementDiff {
  const targetNorm = normalizedPieces(target);
  const placedNorm = normalizedPieces(placed);
  const counts = new Map<string, { piece: PlacedPiece; target: number; placed: number }>();
  for (const p of targetNorm) {
    const k = keyOfCanonical(p);
    const e = counts.get(k);
    if (e) e.target += 1;
    else counts.set(k, { piece: p, target: 1, placed: 0 });
  }
  for (const p of placedNorm) {
    const k = keyOfCanonical(p);
    const e = counts.get(k);
    if (e) e.placed += 1;
    else counts.set(k, { piece: p, target: 0, placed: 1 });
  }
  const missing: PlacedPiece[] = [];
  const extra: PlacedPiece[] = [];
  const missingKeys: string[] = [];
  const extraKeys: string[] = [];
  let matched = 0;
  for (const [k, e] of counts) {
    const m = Math.min(e.target, e.placed);
    matched += m;
    for (let i = m; i < e.target; i += 1) {
      missing.push(e.piece);
      missingKeys.push(k);
    }
    for (let i = m; i < e.placed; i += 1) {
      extra.push(e.piece);
      extraKeys.push(k);
    }
  }
  return {
    matched,
    total: targetNorm.length,
    missing,
    extra,
    missingKeys,
    extraKeys,
    exact: missing.length === 0 && extra.length === 0,
  };
}

/** Centroid of a piece's anchor + ports in grid units. */
export function placementCenter(comp: ComponentDef, placement: PlacedPiece): Vec3 {
  const ports = worldPortsFor(comp, placement, -1).filter((p) => !p.generated);
  if (ports.length === 0) return [...placement.anchor] as Vec3;
  let sum: Vec3 = [0, 0, 0];
  for (const p of ports) sum = vAdd(sum, p.worldPos);
  // Bias towards the anchor so junctions/couplers and fixtures hover around their mount.
  const avg: Vec3 = [sum[0] / ports.length, sum[1] / ports.length, sum[2] / ports.length];
  const w = comp.shape === 'truss' ? 0 : 0.5;
  return [avg[0] * (1 - w) + placement.anchor[0] * w, avg[1] * (1 - w) + placement.anchor[1] * w, avg[2] * (1 - w) + placement.anchor[2] * w];
}

export function gridDistance(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function distanceToSegmentM(p: Vec3, a: Vec3, b: Vec3): number {
  // All in metres.
  const ab = vSub(b, a);
  const ap = vSub(p, a);
  const denom = vDot(ab, ab);
  const t = denom === 0 ? 0 : Math.max(0, Math.min(1, vDot(ap, ab) / denom));
  const q: Vec3 = [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

export { gridToM, requireComponent };

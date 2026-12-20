/**
 * Truss Master — technical outputs generated from the same target data as the
 * 3D rig: equipment lists, overall dimensions, exploded-view offsets and SVG
 * orthographic / isometric drawings with labels.
 *
 * Pure string/data functions: no DOM, no Three.js.
 */
import { basisFor, getComponent, localToWorld } from './components';
import { normalizedPieces, placementExtent, stabilityReport, type StabilityReport } from './placement';
import type { ComponentDef, PlacedPiece, Vec3 } from './types';
import { vSub } from './types';

export type ViewId = 'front' | 'side' | 'plan' | 'iso';

export const VIEW_LABELS: Record<ViewId, string> = {
  front: 'Front',
  side: 'Side',
  plan: 'Plan',
  iso: 'Isometric',
};

/* -------------------------------------------------------------------------- */
/* Equipment list + dimensions                                                */
/* -------------------------------------------------------------------------- */

export interface EquipmentLine {
  componentId: string;
  name: string;
  short: string;
  category: string;
  quantity: number;
  unitWeightKg: number;
  totalWeightKg: number;
}

export interface EquipmentSummary {
  lines: EquipmentLine[];
  totalWeightKg: number;
  ballastKg: number;
  pieces: number;
  lights: number;
  leds: number;
  hoops: number;
  supports: number;
  stabilisers: number;
  braces: number;
  clamps: number;
}

export interface RigDimensions {
  widthM: number;
  depthM: number;
  heightM: number;
  /** Envelope in grid cells: [minX, minY, minZ, maxX, maxY, maxZ]. */
  min: Vec3;
  max: Vec3;
}

/** Aggregate a structure's parts into an equipment schedule. */
export function equipmentList(pieces: PlacedPiece[]): EquipmentLine[] {
  const counts = new Map<string, number>();
  for (const p of normalizedPieces(pieces)) counts.set(p.componentId, (counts.get(p.componentId) ?? 0) + 1);
  const lines: EquipmentLine[] = [];
  for (const [id, quantity] of counts) {
    const comp = getComponent(id);
    if (!comp) continue;
    lines.push({
      componentId: id,
      name: comp.name,
      short: comp.short,
      category: comp.category,
      quantity,
      unitWeightKg: comp.weightKg,
      totalWeightKg: Math.round(comp.weightKg * quantity * 10) / 10,
    });
  }
  lines.sort((a, b) => {
    const ca = getComponent(a.componentId)?.paletteOrder ?? 999;
    const cb = getComponent(b.componentId)?.paletteOrder ?? 999;
    return ca - cb || a.name.localeCompare(b.name);
  });
  return lines;
}

export function equipmentSummary(pieces: PlacedPiece[]): EquipmentSummary {
  const lines = equipmentList(pieces);
  const norm = normalizedPieces(pieces);
  const report = stabilityReport(norm);
  let braces = 0;
  let clamps = 0;
  for (const p of norm) {
    const c = getComponent(p.componentId);
    if (!c) continue;
    if (c.category === 'rigging' && c.shape === 'brace') braces += 1;
    if (c.category === 'clamp') clamps += 1;
  }
  return {
    lines,
    totalWeightKg: report.weightKg,
    ballastKg: report.ballastKg,
    pieces: norm.length,
    lights: report.lights,
    leds: report.leds,
    hoops: report.hoops,
    supports: report.supports,
    stabilisers: report.stabilisers,
    braces,
    clamps,
  };
}

/** Overall envelope derived from the same extents the camera and drawings use. */
export function dimensionsOf(pieces: PlacedPiece[]): RigDimensions {
  const norm = normalizedPieces(pieces);
  if (norm.length === 0) {
    return { widthM: 0, depthM: 0, heightM: 0, min: [0, 0, 0], max: [0, 0, 0] };
  }
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const p of norm) {
    const comp = getComponent(p.componentId);
    if (!comp) continue;
    const e = placementExtent(comp, p);
    for (let i = 0; i < 3; i += 1) {
      min[i] = Math.min(min[i], e.min[i]);
      max[i] = Math.max(max[i], e.max[i]);
    }
  }
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    widthM: round((max[0] - min[0]) * 0.5),
    depthM: round((max[2] - min[2]) * 0.5),
    heightM: round((max[1] - min[1]) * 0.5),
    min,
    max,
  };
}

/** CSV text for the equipment list (downloadable from the Studio). */
export function equipmentCsv(pieces: PlacedPiece[]): string {
  const rows = ['component_id,name,category,quantity,unit_weight_kg,total_weight_kg'];
  for (const l of equipmentList(pieces)) {
    rows.push([l.componentId, `"${l.name.replace(/"/g, '""')}"`, l.category, l.quantity, l.unitWeightKg, l.totalWeightKg].join(','));
  }
  return `${rows.join('\n')}\n`;
}

/** Plain-text equipment schedule used in the viewer and tests. */
export function equipmentListText(pieces: PlacedPiece[]): string {
  const summary = equipmentSummary(pieces);
  const lines = summary.lines.map((l) => `${String(l.quantity).padStart(2)} × ${l.name} — ${l.totalWeightKg.toFixed(1)} kg`);
  lines.push(`Total rigging weight: ${summary.totalWeightKg.toFixed(1)} kg (ballast ${summary.ballastKg} kg)`);
  return lines.join('\n');
}

/* -------------------------------------------------------------------------- */
/* Exploded view offsets                                                      */
/* -------------------------------------------------------------------------- */

export interface ExplodeCenter {
  x: number;
  z: number;
}

/**
 * Offset (in grid cells) for a piece when the exploded-view slider is at
 * `factor` (0 = assembled, 1 = fully exploded). Fixtures lift up and out, clamps
 * lift a little, supports slide outwards, structure barely moves.
 */
export function explodedOffset(piece: PlacedPiece, center: ExplodeCenter, factor: number): Vec3 {
  const comp = getComponent(piece.componentId);
  if (!comp || factor === 0) return [0, 0, 0];
  const dx = piece.anchor[0] - center.x;
  const dz = piece.anchor[2] - center.z;
  const len = Math.hypot(dx, dz);
  const nx = len > 0.01 ? dx / len : 0;
  const nz = len > 0.01 ? dz / len : 0;
  let out: [number, number, number] = [0, 0, 0];
  switch (comp.category) {
    case 'fixture':
    case 'led':
      out = [nx * 2.2, 3.2, nz * 2.2];
      break;
    case 'clamp':
      out = [nx * 1.4, 2.0, nz * 1.4];
      break;
    case 'rigging':
      out = [nx * 1.0, 2.4, nz * 1.0];
      break;
    case 'support':
      out = [nx * 1.6, 0, nz * 1.6];
      break;
    case 'junction':
    case 'coupler':
      out = [nx * 0.8, 1.0, nz * 0.8];
      break;
    case 'truss':
    default:
      out = [nx * 0.6, 0.7, nz * 0.6];
      break;
  }
  return [out[0] * factor, out[1] * factor, out[2] * factor];
}

/** Centroid of all piece anchors in grid units (used for explode + camera focus). */
export function rigCenter(pieces: PlacedPiece[]): ExplodeCenter {
  const norm = normalizedPieces(pieces);
  if (norm.length === 0) return { x: 0, z: 0 };
  let x = 0;
  let z = 0;
  for (const p of norm) {
    x += p.anchor[0];
    z += p.anchor[2];
  }
  return { x: x / norm.length, z: z / norm.length };
}

/* -------------------------------------------------------------------------- */
/* SVG drawings                                                               */
/* -------------------------------------------------------------------------- */

export interface DrawingOptions {
  width?: number;
  height?: number;
  labels?: boolean;
  dimensions?: boolean;
  title?: string;
  /** Inline sub-title (defaults to the view name). */
  subtitle?: string;
}

const VIEW_HINT: Record<ViewId, string> = {
  front: 'front elevation',
  side: 'side elevation',
  plan: 'plan view',
  iso: 'isometric',
};

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function project(view: ViewId, v: Vec3): [number, number] {
  switch (view) {
    case 'front':
      return [v[0], -v[1]];
    case 'side':
      return [v[2], -v[1]];
    case 'plan':
      return [v[0], v[2]];
    case 'iso': {
      const c = Math.cos(Math.PI / 6);
      const s = 0.5;
      return [(v[0] - v[2]) * c, (v[0] + v[2]) * s - v[1]];
    }
  }
}

function familyColor(comp: ComponentDef | undefined): string {
  switch (comp?.family) {
    case 'tri':
      return '#fbbf24';
    case 'ladder':
      return '#86efac';
    default:
      return '#7dd3fc';
  }
}

function fmt(n: number): string {
  return (Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1');
}

interface Projector {
  view: ViewId;
  p: (v: Vec3) => [number, number];
  unit: number;
}

function renderViewBody(pieces: PlacedPiece[], view: ViewId, width: number, height: number, uid: string, opts: DrawingOptions): string {
  const norm = normalizedPieces(pieces);
  const parts: string[] = [];
  const dims = dimensionsOf(norm);

  // ---- Projected bounds (from placement extents) ----
  let minPx = Infinity;
  let maxPx = -Infinity;
  let minPy = Infinity;
  let maxPy = -Infinity;
  if (norm.length === 0) {
    minPx = 0;
    maxPx = 8;
    minPy = 0;
    maxPy = 5;
  }
  for (const piece of norm) {
    const comp = getComponent(piece.componentId);
    if (!comp) continue;
    const e = placementExtent(comp, piece);
    for (const x of [e.min[0], e.max[0]]) {
      for (const y of [e.min[1], e.max[1]]) {
        for (const z of [e.min[2], e.max[2]]) {
          const [px, py] = project(view, [x, y, z]);
          minPx = Math.min(minPx, px);
          maxPx = Math.max(maxPx, px);
          minPy = Math.min(minPy, py);
          maxPy = Math.max(maxPy, py);
        }
      }
    }
  }
  const bw = Math.max(0.5, maxPx - minPx);
  const bh = Math.max(0.5, maxPy - minPy);
  const padL = 78;
  const padT = 68;
  const padR = 34;
  const padB = view === 'iso' ? 74 : 86;
  const availW = Math.max(40, width - padL - padR);
  const availH = Math.max(40, height - padT - padB);
  const unit = Math.max(3, Math.min(availW / bw, availH / bh) * 0.84);
  const contentW = bw * unit;
  const contentH = bh * unit;
  const originX = padL + (availW - contentW) / 2 - minPx * unit;
  const originY = padT + (availH - contentH) / 2 - minPy * unit;

  const p = (v: Vec3): [number, number] => {
    const [px, py] = project(view, v);
    return [originX + px * unit, originY + py * unit];
  };
  const projector: Projector = { view, p, unit };
  const pts = (v: [number, number]) => `${v[0].toFixed(1)},${v[1].toFixed(1)}`;
  const sw = Math.max(1.6, unit * 0.34);

  // ---- Background + blueprint grid ----
  const grid = Math.max(10, unit * 2); // 1 m grid
  parts.push(`<rect x="0" y="0" width="${width}" height="${height}" fill="#071a30"/>`);
  parts.push(
    `<defs><pattern id="grid-${uid}" width="${grid.toFixed(1)}" height="${grid.toFixed(1)}" patternUnits="userSpaceOnUse">` +
      `<path d="M ${grid.toFixed(1)} 0 L 0 0 0 ${grid.toFixed(1)}" fill="none" stroke="#1c3f63" stroke-width="1" opacity="0.65"/>` +
      `</pattern>` +
      `<linearGradient id="led-${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#3b82f6"/></linearGradient>` +
      `<radialGradient id="lamp-${uid}" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff7cc"/><stop offset="0.5" stop-color="#ffd166"/><stop offset="1" stop-color="#ff9f43"/></radialGradient></defs>`,
  );
  parts.push(`<rect x="0" y="0" width="${width}" height="${height}" fill="url(#grid-${uid})"/>`);

  // ---- Header ----
  const title = opts.title ?? 'Blueprint';
  parts.push(`<text x="${padL - 30}" y="30" fill="#eaf6ff" font-family="'Nunito','Arial Rounded MT Bold',system-ui,sans-serif" font-size="19" font-weight="800">${escapeXml(title)}</text>`);
  parts.push(
    `<text x="${width - padR}" y="29" text-anchor="end" fill="#8fc4f0" font-family="'Nunito',system-ui,sans-serif" font-size="11.5" font-weight="700" letter-spacing="1.2">${escapeXml((opts.subtitle ?? VIEW_HINT[view]).toUpperCase())}</text>`,
  );
  parts.push(`<line x1="${padL - 30}" y1="42" x2="${width - padR}" y2="42" stroke="#25547f" stroke-width="1.2"/>`);

  if (norm.length === 0) {
    parts.push(
      `<text x="${width / 2}" y="${height / 2}" text-anchor="middle" fill="#7fb2d9" font-family="'Nunito',system-ui,sans-serif" font-size="16" font-weight="700">Nothing on the rig yet</text>`,
    );
    return parts.join('\n');
  }

  // ---- Draw order: structure -> junctions -> rigging -> fixtures ----
  const priority = (comp: ComponentDef | undefined): number => {
    if (!comp) return 9;
    switch (comp.category) {
      case 'truss':
        return 1;
      case 'support':
        return comp.shape === 'tower' ? 1 : comp.shape === 'base' || comp.shape === 'ballast' || comp.shape === 'outrigger' ? 0 : 2;
      case 'junction':
      case 'coupler':
        return 3;
      case 'rigging':
        return 4;
      case 'clamp':
        return 5;
      default:
        return 6;
    }
  };
  const ordered = [...norm].sort((a, b) => priority(getComponent(a.componentId)) - priority(getComponent(b.componentId)));

  for (const piece of ordered) {
    const comp = getComponent(piece.componentId);
    if (!comp) continue;
    const basis = basisFor(comp.orientationMode, piece.orientation);
    const a = piece.anchor;
    const e = placementExtent(comp, piece);
    const col = familyColor(comp);

    switch (comp.shape) {
      case 'truss':
      case 'tower': {
        const far: Vec3 = comp.shape === 'tower' ? [a[0], a[1] + (comp.height ?? 4), a[2]] : localToWorld(basis, a, [comp.span ?? 0, 0, 0]);
        const p1 = p(a);
        const p2 = p(far);
        const dx = p2[0] - p1[0];
        const dy = p2[1] - p1[1];
        const len = Math.hypot(dx, dy);
        if (len < 2.2) {
          parts.push(`<circle cx="${p1[0].toFixed(1)}" cy="${p1[1].toFixed(1)}" r="${Math.max(4, sw * 0.85).toFixed(1)}" fill="#0b2b4d" stroke="${col}" stroke-width="2"/>`);
        } else {
          parts.push(`<line x1="${p1[0].toFixed(1)}" y1="${p1[1].toFixed(1)}" x2="${p2[0].toFixed(1)}" y2="${p2[1].toFixed(1)}" stroke="#041424" stroke-width="${(sw * 2.05).toFixed(1)}" stroke-linecap="round"/>`);
          parts.push(`<line x1="${p1[0].toFixed(1)}" y1="${p1[1].toFixed(1)}" x2="${p2[0].toFixed(1)}" y2="${p2[1].toFixed(1)}" stroke="${col}" stroke-width="${(sw * 0.72).toFixed(1)}" stroke-linecap="round" opacity="0.95"/>`);
          // Lattice: short perpendicular ticks along the projected span.
          const nx = -dy / len;
          const ny = dx / len;
          const ticks = Math.max(3, Math.round(len / Math.max(9, unit * 0.55)));
          for (let i = 1; i < ticks; i += 1) {
            const t = i / ticks;
            const cx = p1[0] + dx * t;
            const cy = p1[1] + dy * t;
            const half = Math.max(2.2, sw * 0.95);
            const sign = i % 2 === 0 ? 1 : -1;
            parts.push(
              `<line x1="${(cx - nx * half * sign).toFixed(1)}" y1="${(cy - ny * half * sign).toFixed(1)}" x2="${(cx + nx * half * sign).toFixed(1)}" y2="${(cy + ny * half * sign).toFixed(1)}" stroke="${col}" stroke-width="${Math.max(1, sw * 0.3).toFixed(1)}" opacity="0.8"/>`,
            );
          }
        }
        break;
      }
      case 'junction':
      case 'coupler': {
        const c = p(a);
        const r = Math.max(4.2, unit * 0.62);
        parts.push(`<circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="${r.toFixed(1)}" fill="#071a30" stroke="${col}" stroke-width="${Math.max(2, sw * 0.62).toFixed(1)}"/>`);
        if (comp.variant === 'cross') {
          parts.push(`<path d="M ${(c[0] - r * 0.45).toFixed(1)} ${c[1].toFixed(1)} H ${(c[0] + r * 0.45).toFixed(1)} M ${c[0].toFixed(1)} ${(c[1] - r * 0.45).toFixed(1)} V ${(c[1] + r * 0.45).toFixed(1)}" stroke="${col}" stroke-width="1.6" fill="none"/>`);
        } else if (comp.variant === 'tee') {
          parts.push(`<path d="M ${(c[0] - r * 0.45).toFixed(1)} ${c[1].toFixed(1)} H ${(c[0] + r * 0.45).toFixed(1)} M ${c[0].toFixed(1)} ${c[1].toFixed(1)} V ${(c[1] + r * 0.45).toFixed(1)}" stroke="${col}" stroke-width="1.6" fill="none"/>`);
        } else if (comp.variant === 'corner-2way') {
          parts.push(`<path d="M ${c[0].toFixed(1)} ${(c[1] + r * 0.45).toFixed(1)} V ${c[1].toFixed(1)} H ${(c[0] + r * 0.45).toFixed(1)}" stroke="${col}" stroke-width="1.6" fill="none"/>`);
        }
        break;
      }
      case 'curve': {
        const c = p(a);
        const r = Math.max(5, unit * 0.85);
        const arcPts: string[] = [];
        for (let i = 0; i <= 8; i += 1) {
          const t = (i / 8) * (Math.PI / 2);
          const local: Vec3 = [Math.cos(t), 0, Math.sin(t)];
          const wp = localToWorld(basis, a, local);
          const q = p(wp);
          arcPts.push(pts(q));
        }
        parts.push(`<polyline points="${arcPts.join(' ')}" fill="none" stroke="${col}" stroke-width="${Math.max(2.4, sw * 0.8).toFixed(1)}" stroke-linecap="round"/>`);
        parts.push(`<circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="${r.toFixed(1)}" fill="none" stroke="${col}" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.5"/>`);
        break;
      }
      case 'brace': {
        const c = p(a);
        const r = Math.max(4, unit * 0.55);
        const up = comp.id === 'brace-30' ? -1 : 1;
        parts.push(
          `<polygon points="${c[0].toFixed(1)},${(c[1] - r).toFixed(1)} ${(c[0] - r).toFixed(1)},${(c[1] + r * 0.8).toFixed(1)} ${(c[0] + r).toFixed(1)},${(c[1] + r * 0.8 * up).toFixed(1)}" fill="#3b2b0c" stroke="#ffb86b" stroke-width="1.6"/>`,
        );
        break;
      }
      case 'safety-clip': {
        const c = p(a);
        const r = Math.max(3, unit * 0.42);
        parts.push(`<polygon points="${c[0].toFixed(1)},${(c[1] - r).toFixed(1)} ${(c[0] + r).toFixed(1)},${c[1].toFixed(1)} ${c[0].toFixed(1)},${(c[1] + r).toFixed(1)} ${(c[0] - r).toFixed(1)},${c[1].toFixed(1)}" fill="#ffe066" stroke="#7a5c00" stroke-width="1.4"/>`);
        break;
      }
      case 'base':
      case 'ballast': {
        const c1 = p([e.min[0], e.min[1], e.min[2]]);
        const c2 = p([e.max[0], e.max[1], e.max[2]]);
        const x = Math.min(c1[0], c2[0]);
        const y = Math.min(c1[1], c2[1]);
        const w = Math.abs(c2[0] - c1[0]);
        const h = Math.abs(c2[1] - c1[1]);
        if (comp.shape === 'ballast') {
          parts.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(5, w).toFixed(1)}" height="${Math.max(4, h).toFixed(1)}" rx="2" fill="#7a4a12" stroke="#ffb454" stroke-width="1.8"/>`);
          parts.push(`<path d="M ${x.toFixed(1)} ${(y + Math.max(4, h) - 1).toFixed(1)} l ${Math.min(6, w).toFixed(1)} -${(Math.max(4, h) - 2).toFixed(1)}" stroke="#ffb454" stroke-width="1.2"/>`);
        } else {
          parts.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(5, w).toFixed(1)}" height="${Math.max(3, h).toFixed(1)}" rx="2" fill="#213c58" stroke="#a9c6e0" stroke-width="1.6"/>`);
        }
        break;
      }
      case 'outrigger': {
        const far = localToWorld(basis, a, [comp.occupancy.kind === 'outrigger' ? comp.occupancy.length : 3, 0, 0]);
        const p1 = p(a);
        const p2 = p(far);
        parts.push(`<line x1="${p1[0].toFixed(1)}" y1="${p1[1].toFixed(1)}" x2="${p2[0].toFixed(1)}" y2="${p2[1].toFixed(1)}" stroke="#ffb454" stroke-width="${Math.max(2.4, sw * 0.9).toFixed(1)}" stroke-dasharray="${Math.max(5, unit * 0.7).toFixed(1)} ${Math.max(3, unit * 0.35).toFixed(1)}" stroke-linecap="round"/>`);
        parts.push(`<circle cx="${p2[0].toFixed(1)}" cy="${p2[1].toFixed(1)}" r="${Math.max(3.4, unit * 0.5).toFixed(1)}" fill="#ffb454" stroke="#3b2b0c" stroke-width="1.4"/>`);
        break;
      }
      case 'clamp': {
        const c = p(a);
        parts.push(`<circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="${Math.max(2.4, unit * 0.28).toFixed(1)}" fill="#ffe066" stroke="#5a4300" stroke-width="1.4"/>`);
        break;
      }
      case 'light-par':
      case 'light-beam': {
        const c = p([a[0], a[1] - 0.7, a[2]]);
        const r = Math.max(5, unit * (comp.shape === 'light-beam' ? 0.85 : 0.7));
        if (comp.shape === 'light-beam') {
          for (let i = 0; i < 6; i += 1) {
            const ang = (i / 6) * Math.PI * 2 + 0.3;
            parts.push(`<line x1="${(c[0] + Math.cos(ang) * r * 1.15).toFixed(1)}" y1="${(c[1] + Math.sin(ang) * r * 1.15).toFixed(1)}" x2="${(c[0] + Math.cos(ang) * r * 1.9).toFixed(1)}" y2="${(c[1] + Math.sin(ang) * r * 1.9).toFixed(1)}" stroke="#ffb86b" stroke-width="1.8" stroke-linecap="round" opacity="0.85"/>`);
          }
        }
        parts.push(`<circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="${r.toFixed(1)}" fill="url(#lamp-${uid})" stroke="#fff3c4" stroke-width="1.6"/>`);
        break;
      }
      case 'led': {
        const corners: Array<[number, number]> = [
          p([e.min[0], e.min[1], e.min[2]]),
          p([e.max[0], e.min[1], e.min[2]]),
          p([e.max[0], e.max[1], e.max[2]]),
          p([e.min[0], e.max[1], e.max[2]]),
          p([e.max[0], e.max[1], e.min[2]]),
        ];
        const xs = corners.map((c) => c[0]);
        const ys = corners.map((c) => c[1]);
        const x = Math.min(...xs);
        const y = Math.min(...ys);
        const w = Math.max(4, Math.max(...xs) - x);
        const h = Math.max(4, Math.max(...ys) - y);
        parts.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="url(#led-${uid})" stroke="#a5f3fc" stroke-width="1.8"/>`);
        if (w > 14 && h > 6) {
          for (let i = 1; i < 4; i += 1) {
            const yy = y + (h * i) / 4;
            parts.push(`<line x1="${(x + 3).toFixed(1)}" y1="${yy.toFixed(1)}" x2="${(x + w - 3).toFixed(1)}" y2="${yy.toFixed(1)}" stroke="#e0fbff" stroke-width="1" opacity="0.35"/>`);
          }
        }
        break;
      }
      case 'ring': {
        const c = p([a[0], a[1] - 1, a[2]]);
        const r = Math.max(8, unit * 1.5);
        parts.push(`<circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="${r.toFixed(1)}" fill="none" stroke="#f0abfc" stroke-width="${Math.max(2.4, sw * 0.7).toFixed(1)}" stroke-dasharray="${Math.max(4, unit * 0.4).toFixed(1)} 3"/>`);
        break;
      }
      default:
        break;
    }
  }

  // ---- Component labels: one callout per distinct component type ----
  if (opts.labels !== false) {
    const seen = new Set<string>();
    let labelIndex = 0;
    for (const piece of norm) {
      const comp = getComponent(piece.componentId);
      if (!comp || seen.has(comp.id)) continue;
      seen.add(comp.id);
      const e = placementExtent(comp, piece);
      const mid: Vec3 = [(e.min[0] + e.max[0]) / 2, (e.min[1] + e.max[1]) / 2, (e.min[2] + e.max[2]) / 2];
      const [cx, cy] = p(mid);
      const right = (labelIndex % 2 === 0) === (labelIndex % 4 < 2);
      const lx = Math.max(padL - 40, Math.min(width - 150, cx + (right ? 20 : -118)));
      const ly = Math.max(56, Math.min(height - 30, cy - 16 - (labelIndex % 3) * 13));
      const count = norm.filter((q) => q.componentId === comp.id).length;
      const text = `${comp.short}${count > 1 ? ` ×${count}` : ''}`;
      const boxW = Math.max(52, 12 + text.length * 6.1);
      parts.push(`<line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${(lx + (right ? 0 : boxW)).toFixed(1)}" y2="${(ly + 8).toFixed(1)}" stroke="#8fc4f0" stroke-width="1" opacity="0.55"/>`);
      parts.push(`<rect x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" width="${boxW.toFixed(1)}" height="15" rx="3" fill="#0c2c4e" stroke="#3f7cae" stroke-width="1" opacity="0.96"/>`);
      parts.push(`<text x="${(lx + 5).toFixed(1)}" y="${(ly + 11).toFixed(1)}" fill="#d8efff" font-family="'Nunito',system-ui,sans-serif" font-size="9.5" font-weight="700">${escapeXml(text)}</text>`);
      labelIndex += 1;
    }
  }

  // ---- Dimension lines ----
  if (opts.dimensions !== false && view !== 'iso') {
    const dimColor = '#ffd166';
    const left = originX + minPx * unit;
    const right = originX + maxPx * unit;
    const top = originY + minPy * unit;
    const bottom = originY + maxPy * unit;
    const dimY = Math.min(height - 44, bottom + 30);
    // Horizontal dimension.
    parts.push(`<line x1="${left.toFixed(1)}" y1="${dimY.toFixed(1)}" x2="${right.toFixed(1)}" y2="${dimY.toFixed(1)}" stroke="${dimColor}" stroke-width="1.3" marker-start="url(#arrow-${uid})" marker-end="url(#arrow-${uid})"/>`);
    parts.push(`<line x1="${left.toFixed(1)}" y1="${(dimY - 5).toFixed(1)}" x2="${left.toFixed(1)}" y2="${(dimY + 5).toFixed(1)}" stroke="${dimColor}" stroke-width="1.3"/>`);
    parts.push(`<line x1="${right.toFixed(1)}" y1="${(dimY - 5).toFixed(1)}" x2="${right.toFixed(1)}" y2="${(dimY + 5).toFixed(1)}" stroke="${dimColor}" stroke-width="1.3"/>`);
    const hLabel = view === 'plan' ? dims.widthM : view === 'side' ? dims.depthM : dims.widthM;
    parts.push(`<rect x="${((left + right) / 2 - 24).toFixed(1)}" y="${(dimY - 9).toFixed(1)}" width="48" height="17" rx="3" fill="#071a30"/>`);
    parts.push(`<text x="${((left + right) / 2).toFixed(1)}" y="${(dimY + 4).toFixed(1)}" text-anchor="middle" fill="${dimColor}" font-family="'Nunito',system-ui,sans-serif" font-size="11.5" font-weight="800">${fmt(hLabel)} m</text>`);

    // Vertical dimension (not for plan).
    if (view !== 'plan') {
      const dimX = Math.max(30, left - 34);
      parts.push(`<line x1="${dimX.toFixed(1)}" y1="${top.toFixed(1)}" x2="${dimX.toFixed(1)}" y2="${bottom.toFixed(1)}" stroke="${dimColor}" stroke-width="1.3"/>`);
      parts.push(`<line x1="${(dimX - 5).toFixed(1)}" y1="${top.toFixed(1)}" x2="${(dimX + 5).toFixed(1)}" y2="${top.toFixed(1)}" stroke="${dimColor}" stroke-width="1.3"/>`);
      parts.push(`<line x1="${(dimX - 5).toFixed(1)}" y1="${bottom.toFixed(1)}" x2="${(dimX + 5).toFixed(1)}" y2="${bottom.toFixed(1)}" stroke="${dimColor}" stroke-width="1.3"/>`);
      parts.push(
        `<text x="${(dimX - 8).toFixed(1)}" y="${((top + bottom) / 2).toFixed(1)}" text-anchor="middle" fill="${dimColor}" font-family="'Nunito',system-ui,sans-serif" font-size="11.5" font-weight="800" transform="rotate(-90 ${(dimX - 8).toFixed(1)} ${((top + bottom) / 2).toFixed(1)})">${fmt(dims.heightM)} m</text>`,
      );
    } else {
      // Plan: depth on the left.
      const dimX = Math.max(30, left - 34);
      parts.push(`<line x1="${dimX.toFixed(1)}" y1="${top.toFixed(1)}" x2="${dimX.toFixed(1)}" y2="${bottom.toFixed(1)}" stroke="${dimColor}" stroke-width="1.3"/>`);
      parts.push(`<line x1="${(dimX - 5).toFixed(1)}" y1="${top.toFixed(1)}" x2="${(dimX + 5).toFixed(1)}" y2="${top.toFixed(1)}" stroke="${dimColor}" stroke-width="1.3"/>`);
      parts.push(`<line x1="${(dimX - 5).toFixed(1)}" y1="${bottom.toFixed(1)}" x2="${(dimX + 5).toFixed(1)}" y2="${bottom.toFixed(1)}" stroke="${dimColor}" stroke-width="1.3"/>`);
      parts.push(
        `<text x="${(dimX - 8).toFixed(1)}" y="${((top + bottom) / 2).toFixed(1)}" text-anchor="middle" fill="${dimColor}" font-family="'Nunito',system-ui,sans-serif" font-size="11.5" font-weight="800" transform="rotate(-90 ${(dimX - 8).toFixed(1)} ${((top + bottom) / 2).toFixed(1)})">${fmt(dims.depthM)} m</text>`,
      );
    }
  }
  if (view === 'iso') {
    parts.push(
      `<text x="${padL - 30}" y="${height - 26}" fill="#ffd166" font-family="'Nunito',system-ui,sans-serif" font-size="11.5" font-weight="800">ENVELOPE ${fmt(dims.widthM)} × ${fmt(dims.depthM)} × ${fmt(dims.heightM)} m (W × D × H)</text>`,
    );
  }

  // Footnote.
  parts.push(`<text x="${width - padR}" y="${height - 12}" text-anchor="end" fill="#5e8cb5" font-family="'Nunito',system-ui,sans-serif" font-size="9.5">LOAD OUT · Truss Master blueprint · stylised game drawing, not for construction</text>`);
  return parts.join('\n');
}

/** Standalone SVG for one view (front / side / plan / iso). */
export function drawingSvg(pieces: PlacedPiece[], view: ViewId, opts: DrawingOptions = {}): string {
  const width = opts.width ?? 720;
  const height = opts.height ?? 520;
  const uid = `v${view}`;
  const body = renderViewBody(pieces, view, width, height, uid, opts);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escapeXml(opts.title ?? VIEW_HINT[view])}">\n${body}\n</svg>`;
}

/**
 * A full drawing sheet: front, plan, side and isometric views plus an
 * equipment schedule, generated from the same target data as the 3D rig.
 */
export function drawingSheetSvg(pieces: PlacedPiece[], title: string, opts: { width?: number; height?: number } = {}): string {
  const W = opts.width ?? 1440;
  const H = opts.height ?? 1240;
  const viewW = 720;
  const viewH = 520;
  const summary = equipmentSummary(pieces);
  const dims = dimensionsOf(pieces);
  const norm = normalizedPieces(pieces);
  const body: string[] = [];
  body.push(`<rect width="${W}" height="${H}" fill="#05162a"/>`);
  body.push(`<text x="36" y="34" fill="#eaf6ff" font-family="'Nunito','Arial Rounded MT Bold',system-ui,sans-serif" font-size="24" font-weight="800">${escapeXml(title)} — Blueprint Sheet</text>`);
  body.push(`<text x="${W - 36}" y="33" text-anchor="end" fill="#8fc4f0" font-family="'Nunito',system-ui,sans-serif" font-size="12" font-weight="700" letter-spacing="1.2">LOAD OUT · TRUSS MASTER · ${escapeXml(VIEW_LABELS.plan.toUpperCase())} SET</text>`);
  body.push(`<text x="36" y="56" fill="#9fc6e6" font-family="'Nunito',system-ui,sans-serif" font-size="12">${norm.length} pieces · ${fmt(dims.widthM)} m W × ${fmt(dims.depthM)} m D × ${fmt(dims.heightM)} m H · ${summary.totalWeightKg.toFixed(1)} kg. Stylised game blueprint — not for construction.</text>`);

  const cells: Array<{ view: ViewId; x: number; y: number }> = [
    { view: 'front', x: 0, y: 70 },
    { view: 'plan', x: viewW, y: 70 },
    { view: 'side', x: 0, y: 70 + viewH },
    { view: 'iso', x: viewW, y: 70 + viewH },
  ];
  for (const cell of cells) {
    const inner = renderViewBody(norm, cell.view, viewW, viewH, `sheet-${cell.view}`, { title, subtitle: VIEW_HINT[cell.view] });
    body.push(`<svg x="${cell.x}" y="${cell.y}" width="${viewW}" height="${viewH}" viewBox="0 0 ${viewW} ${viewH}">${inner}</svg>`);
  }

  // Equipment schedule under the views.
  const scheduleY = 70 + viewH * 2 + 26;
  body.push(`<line x1="36" y1="${scheduleY - 16}" x2="${W - 36}" y2="${scheduleY - 16}" stroke="#25547f" stroke-width="1.2"/>`);
  body.push(`<text x="36" y="${scheduleY + 4}" fill="#ffd166" font-family="'Nunito',system-ui,sans-serif" font-size="13" font-weight="800" letter-spacing="1">EQUIPMENT SCHEDULE</text>`);
  const colW = (W - 72) / 3;
  summary.lines.forEach((line, i) => {
    const col = Math.floor(i / Math.ceil(summary.lines.length / 3));
    const row = i % Math.ceil(summary.lines.length / 3);
    const x = 36 + col * colW;
    const y = scheduleY + 26 + row * 18;
    body.push(`<text x="${x}" y="${y}" fill="#cfe6fa" font-family="'Nunito',system-ui,sans-serif" font-size="11.5">${String(line.quantity).padStart(2)} × ${escapeXml(line.name)} — ${line.totalWeightKg.toFixed(1)} kg</text>`);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${escapeXml(title)} blueprint sheet">\n${body.join('\n')}\n</svg>`;
}

/** Small data-URL helper for downloads / <img> previews. */
export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export { vSub, type StabilityReport };

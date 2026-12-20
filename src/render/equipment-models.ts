import * as THREE from 'three';
import { equipmentDef } from '../game/equipment';
import type { EquipmentDef } from '../game/types';
import { ModelBuilder } from './model-builder';

const SKY_METAL = '#dbe5f1';
const DEEP_METAL = '#8994a6';
const RUBBER = '#252637';
const WOOD = '#d99a4f';
const WOOD_DARK = '#a86a30';

const prototypes = new Map<string, THREE.Group>();

function flightCase(
  b: ModelBuilder,
  w: number,
  h: number,
  d: number,
  color: string,
  accent: string,
  options: { wheels?: boolean; lid?: boolean; badge?: string; band?: string; road?: boolean; castors?: boolean } = {},
): void {
  const road = options.road === true;
  const wheelSpace = options.castors ? 0.28 : options.wheels ? 0.18 : 0;
  const bodyBottom = -h / 2 + wheelSpace + 0.025;
  const bodyTop = h / 2 - 0.045;
  const bodyH = bodyTop - bodyBottom;
  const bodyY = (bodyTop + bodyBottom) / 2;
  const bw = w - 0.09;
  const bd = d - 0.09;
  const front = bd / 2;
  const silver = '#e9f1fa';
  const silverEdge = '#bdcde0';
  const recess = '#1a2942';

  // Coloured shell with a softer inner face so the hardware reads against it.
  b.box([bw, bodyH, bd], [0, bodyY, 0], color, 0.1);
  b.box([bw * 0.8, bodyH * 0.66, 0.035], [0, bodyY - 0.05, front + 0.015], vignette(color), 0.05);

  const seamY = bodyTop - Math.min(0.28, bodyH * 0.25);
  // Lid seam and protective bands.
  b.box([bw + 0.018, 0.065, bd + 0.018], [0, seamY, 0], road ? silverEdge : accent, 0.025);
  b.box([bw + 0.012, 0.07, 0.06], [0, bodyBottom + 0.09, front + 0.006], '#788ca6', 0.025);
  b.box([bw + 0.012, 0.07, 0.06], [0, bodyBottom + 0.09, -front - 0.006], '#788ca6', 0.025);

  // Silver corner castings on every corner, plus slim aluminium edge posts.
  const roadCorner = h < 1.5 ? 0.086 : 0.124;
  const cornerX = bw / 2 - 0.08;
  const cornerZ = bd / 2 - 0.08;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (const y of [bodyBottom + 0.085, bodyTop - 0.075]) {
        if (road) {
          b.addGeometry(new THREE.SphereGeometry(roadCorner, 8, 6), silver, [sx * (bw / 2 - 0.035), y, sz * (bd / 2 - 0.035)]);
        } else {
          b.box([0.19, 0.19, 0.19], [sx * cornerX, y, sz * cornerZ], silver, 0.05);
          b.box([0.06, 0.19, 0.2], [sx * (cornerX - 0.065), y, sz * cornerZ], silverEdge, 0.025);
        }
      }
      b.box([0.075, Math.max(0.16, bodyH - 0.3), 0.075], [sx * (bw / 2 - 0.035), bodyY, sz * (bd / 2 - 0.035)], '#c4d3e5', 0.02);
    }
  }

  // Recessed side handles: dark pocket, steel bar and two little mounts.
  const handleH = Math.min(0.24, bodyH * 0.27);
  const handleW = Math.min(0.58, d * 0.5);
  for (const sx of [-1, 1]) {
    b.box([0.055, handleH, handleW], [sx * (bw / 2 + 0.015), bodyY + 0.1, 0], recess, 0.045);
    b.box([0.055, 0.045, handleW * 0.74], [sx * (bw / 2 + 0.06), bodyY + 0.115, 0], silver, 0.025);
    for (const sz of [-1, 1]) {
      b.box([0.045, handleH * 0.52, 0.07], [sx * (bw / 2 + 0.044), bodyY + 0.085, sz * handleW * 0.31], '#aebfd4', 0.02);
    }
  }

  // A recessed top carry handle, visible from the loading camera.
  const topHandleW = Math.min(0.56, Math.max(0.3, bw * 0.4));
  b.box([topHandleW + 0.14, 0.035, 0.2], [0, bodyTop + 0.008, 0], recess, 0.02);
  b.box([topHandleW, 0.055, 0.075], [0, bodyTop + 0.035, 0], silver, 0.023);
  for (const sx of [-1, 1]) b.box([0.065, 0.06, 0.13], [sx * topHandleW * 0.4, bodyTop + 0.018, 0], '#c5d5e6', 0.023);

  // Chunky butterfly latches straddling the lid seam on the front face.
  const latchX = Math.min(bw * 0.34, 0.56);
  for (const sx of [-1, 1]) {
    const x = sx * latchX;
    b.box([0.205, 0.27, 0.085], [x, seamY + 0.005, front + 0.035], silver, 0.04);
    b.box([0.135, 0.17, 0.055], [x, seamY + 0.018, front + 0.07], road ? recess : '#c5a84c', 0.03);
    b.box([0.08, 0.095, 0.06], [x, seamY + 0.01, front + 0.095], road ? silverEdge : accent, 0.022);
    b.box([0.035, 0.095, 0.045], [x, seamY - 0.01, front + 0.125], '#44546a', 0.015);
  }

  // Aluminium front edge trim.
  for (const y of [bodyBottom + 0.055, bodyTop - 0.09]) {
    b.box([bw - 0.22, 0.04, 0.035], [0, y, front + 0.022], silverEdge, 0.018);
    if (road) {
      b.box([bw - 0.22, 0.05, 0.035], [0, y, -front - 0.022], silverEdge, 0.007);
      for (const sx of [-1, 1]) b.box([0.035, 0.05, bd - 0.22], [sx * (bw / 2 + 0.022), y, 0], silverEdge, 0.007);
    }
  }

  if (options.castors) {
    // Four rubber castors under the shell: base plate, fork, tyre and hub.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * (w / 2 - 0.205);
      const z = sz * (d / 2 - 0.17);
      const y = -h / 2 + 0.109;
      const wheelAxis: [number, number, number] = [0, 0, Math.PI / 2];
      b.box([0.23, 0.041, 0.25], [x, bodyBottom - 0.019, z], silverEdge, 0);
      for (const dx of [-0.073, 0.073]) b.box([0.026, 0.14, 0.14], [x + dx, y + 0.065, z], silverEdge, 0);
      b.cylinder(0.109, 0.12, [x, y, z], '#262934', wheelAxis, 12);
      b.cylinder(0.041, 0.175, [x, y, z], '#96a5ba', wheelAxis, 10);
      b.box([0.048, 0.037, 0.086], [x + sx * 0.077, y + 0.076, z + sz * 0.078], '#ad3049', 0);
    }
  } else if (options.wheels) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.cylinder(0.14, 0.11, [sx * (w / 2 - 0.23), -h / 2 + 0.14, sz * (d / 2 - 0.25)], RUBBER, [0, 0, Math.PI / 2], 14);
        b.cylinder(0.07, 0.12, [sx * (w / 2 - 0.23), -h / 2 + 0.14, sz * (d / 2 - 0.25)], SKY_METAL, [0, 0, Math.PI / 2], 12);
      }
    }
  }

  if (options.band && bodyH > 0.7) {
    b.box([0.15, bodyH * 0.75, bd * 0.94], [-bw * 0.29, bodyY, 0], options.band, 0.035);
    b.box([0.15, bodyH * 0.75, bd * 0.94], [bw * 0.29, bodyY, 0], options.band, 0.035);
  }

  if (options.badge) {
    b.badge(options.badge, road ? accent : '#f7f4e9', '#1c2140', Math.min(bw * 0.56, 1.25), Math.min(0.3, bodyH * 0.32), [0, bodyY - 0.095, front + 0.045]);
  }
}

/** A gentle darkening of the case shell for inset front panels. */
function vignette(hex: string): string {
  const color = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl);
  color.setHSL(hsl.h, Math.max(0, hsl.s - 0.04), Math.max(0.12, hsl.l - 0.1));
  return `#${color.getHexString()}`;
}

export function previewDeckHeight(typeId: string): number | undefined {
  if (typeId === 'steeldeck_4x4') return 0.24;
  if (typeId === 'alideck_4x4') return 0.18;
  if (typeId.startsWith('steeldeck_')) return 0.42;
  if (typeId.startsWith('alideck_')) return 0.29;
  return undefined;
}

/** Bare ply and open frame; the thinner physical appearance doesn't change game cells. */
function openSteeldeck(b: ModelBuilder, w: number, h: number, d: number, aluminium: boolean): void {
  const rx = w / 2 - 0.095;
  const rz = d / 2 - 0.095;
  const thin = h < 0.29;
  const ply = thin ? 0.038 : 0.053;
  const rail = thin ? 0.029 : 0.053;
  const diagonal = thin ? 0.028 : 0.047;
  const y1 = h / 2 - ply - rail / 2;
  const y0 = -h / 2 + rail / 2;
  const midY = (y0 + y1) / 2;
  const steel = aluminium ? '#b4c2ce' : '#46525f';
  const brace = aluminium ? '#94a8ba' : '#3b4652';
  b.box([w - 0.07, ply, d - 0.07], [0, h / 2 - ply / 2, 0], '#20242a', 0.007);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    // A dark open-ended leg socket at each corner, with no legs fitted.
    for (const side of [-1, 1]) {
      b.box([0.032, y1 - y0 + rail, 0.13], [sx * rx + side * 0.055, midY, sz * rz], steel, 0);
      b.box([0.11, y1 - y0 + rail, 0.026], [sx * rx, midY, sz * rz + side * 0.052], steel, 0);
    }
  }
  for (const side of [-1, 1]) {
    for (const y of [y0, y1]) {
      b.box([rx * 2, rail, 0.062], [0, y, side * rz], steel, 0);
      b.box([0.062, rail, rz * 2], [side * rx, y, 0], steel, 0);
    }
    for (const axis of ['x', 'z']) {
      const end = axis === 'x' ? rx : rz;
      const count = Math.max(2, Math.round(end * 4));
      const step = end * 2 / count;
      const angle = Math.atan2(y1 - y0, step);
      const length = Math.hypot(step, y1 - y0);
      for (let j = 0; j < count; j++) {
        const u = -end + (j + 0.5) * step;
        const a = (j % 2 === 0 ? 1 : -1) * angle;
        if (axis === 'x') b.box([length, diagonal, 0.05], [u, midY, side * rz], brace, 0, [0, 0, a]);
        else b.box([0.05, diagonal, length], [side * rx, midY, u], brace, 0, [-a, 0, 0]);
      }
    }
  }
}

function steelDeck(b: ModelBuilder, w: number, h: number, d: number, accent: string, aluminium = false): void {
  const top = h / 2;
  const slabH = h * 0.66;
  const slabY = top - slabH / 2;
  const steel = aluminium ? '#f1f7ff' : '#e4edf8';
  const steelDark = aluminium ? '#b9c7d9' : '#aebfd3';
  const deckFace = aluminium ? '#b7c2d2' : '#262a46';
  const deckInset = aluminium ? '#c5cfda' : '#303653';
  const groove = aluminium ? '#7f8ea3' : '#181b2e';

  // A bare stage deck is one thick slab: no legs, feet or leg blocks are bolted on.
  b.box([w - 0.16, slabH, d - 0.16], [0, slabY, 0], deckFace, 0.057);
  b.box([w - 0.36, 0.036, d - 0.36], [0, top - 0.04, 0], deckInset, 0.03);

  // Four visible silver frame rails around the top — the Steeldeck signature.
  for (const sz of [-1, 1]) {
    b.box([w - 0.06, 0.115, 0.1], [0, top - 0.052, sz * (d / 2 - 0.061)], steel, 0.035);
    b.box([w - 0.2, 0.036, d * 0 + 0.03], [0, top - 0.104, sz * (d / 2 - 0.061)], steelDark, 0.012);
  }
  for (const sx of [-1, 1]) {
    b.box([0.1, 0.115, d - 0.1], [sx * (w / 2 - 0.061), top - 0.052, 0], steel, 0.035);
    b.box([0.03, 0.036, d - 0.2], [sx * (w / 2 - 0.061), top - 0.104, 0], steelDark, 0.012);
  }

  // Thin colour-coded inlay next to the frame, like the tape marks crews use on decks.
  b.box([w - 0.38, 0.018, 0.035], [0, top - 0.015, d / 2 - 0.19], accent, 0.012);
  b.box([w - 0.38, 0.018, 0.035], [0, top - 0.015, -d / 2 + 0.19], accent, 0.012);
  b.box([0.035, 0.018, d - 0.38], [w / 2 - 0.19, top - 0.015, 0], accent, 0.012);
  b.box([0.035, 0.018, d - 0.38], [-w / 2 + 0.19, top - 0.015, 0], accent, 0.012);

  // Panel grooves across the dark top so it reads as a hinged stage deck.
  const strips = Math.max(3, Math.round(w * 1.35) + 1);
  for (let i = 1; i < strips; i += 1) {
    const x = -w / 2 + 0.23 + (i * (w - 0.46)) / strips;
    b.box([0.038, 0.012, d - 0.48], [x, top - 0.004, 0], groove, 0.011);
  }

  // Chunky colour-coded corner castings. Silver lock boss inside each.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.box([0.225, 0.13, 0.225], [sx * (w / 2 - 0.15), top - 0.032, sz * (d / 2 - 0.15)], accent, 0.045);
      b.cylinder(0.05, 0.022, [sx * (w / 2 - 0.15), top + 0.038, sz * (d / 2 - 0.15)], '#f4f8ff', [0, 0, 0], 12);
    }
  }

  // Size stencil on the top, so the four deck footprints are unmistakable at a glance.
  const sizeLabel = `${w * 2}×${d * 2}`;
  b.badge(sizeLabel, aluminium ? '#f8fcff' : '#f4edd9', '#25314c', Math.min(0.48, d * 0.42), Math.min(0.24, d * 0.2), [0, top - 0.001, 0], [-Math.PI / 2, 0, 0]);

  // A shallow underside tray keeps the slab profile without suggesting attached legs.
  b.box([w - 0.4, 0.09, d - 0.4], [0, -h / 2 + 0.045, 0], steelDark, 0.035);
}

function deckLegs(b: ModelBuilder, w: number, h: number, accent: string): void {
  const xs = [-w * 0.25, w * 0.25];
  const zs = [-w * 0.25, w * 0.25];
  for (const x of xs) {
    for (const z of zs) {
      const legH = h - 0.28;
      b.cylinder(0.085, legH, [x, 0, z], SKY_METAL, [0, 0, 0], 10);
      b.box([0.2, 0.08, 0.2], [x, -h / 2 + 0.08, z], '#22243a', 0.035);
      b.cylinder(0.11, 0.1, [x, h / 2 - 0.1, z], accent, [0, 0, 0], 12);
      b.box([0.11, 0.07, 0.11], [x, h / 2 - 0.045, z], '#f1c63a', 0.025);
    }
  }
  // A little yellow bracing so four identical grey legs read as a kit.
  b.box([w * 0.46, 0.07, 0.07], [0, 0.08, w * 0.25], accent, 0.025);
  b.box([0.07, 0.07, w * 0.46], [w * 0.25, 0.08, 0], accent, 0.025);
}

function truss(b: ModelBuilder, w: number, h: number, d: number, accent: string): void {
  const rx = w / 2 - 0.1;
  const ry = h / 2 - 0.1;
  const rz = d / 2 - 0.08;
  const nodes = [[-rx,-ry],[rx,-ry],[rx,ry],[-rx,ry]] as const;
  const first = new THREE.Vector3();
  const last = new THREE.Vector3();
  const along = new THREE.Vector3();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  function tube(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, color: string): void {
    first.set(x0,y0,z0); last.set(x1,y1,z1);
    const length = along.subVectors(last, first).length();
    e.setFromQuaternion(q.setFromUnitVectors(yAxis, along.normalize()));
    b.cylinder(r, length, [(x0+x1)/2,(y0+y1)/2,(z0+z1)/2], color, [e.x,e.y,e.z], 8);
  }
  for (const [x,y] of nodes) {
    tube(x,y,-rz,x,y,rz,0.068,SKY_METAL);
    for (const z of [-rz,rz]) b.cylinder(0.093,0.095,[x,y,z],DEEP_METAL,[Math.PI/2,0,0],10);
  }
  const spans = Math.max(2, Math.round(d / 0.48));
  for (let i = 0; i < nodes.length; i++) {
    const [ax,ay] = nodes[i];
    const [bx,by] = nodes[(i+1) % nodes.length];
    for (const z of [-rz,rz]) tube(ax,ay,z,bx,by,z,0.04,SKY_METAL);
    for (let j = 0; j < spans; j++) {
      const z0 = -rz + (2*rz*j)/spans;
      const z1 = -rz + (2*rz*(j+1))/spans;
      const flip = (j+i)%2;
      tube(ax,ay,flip ? z1 : z0,bx,by,flip ? z0 : z1,0.041,'#a9b7c8');
    }
  }
  b.box([0.145,0.044,0.14],[rx,ry+0.065,rz-0.2],accent,0);
}

function barrier(b: ModelBuilder, w: number, h: number, d: number, accent: string): void {
  const top = h / 2 - 0.12;
  const bottom = -h / 2 + 0.42;
  const bar = 0.075;
  for (const y of [top, bottom, -0.05]) {
    b.box([w - 0.12, bar, bar], [0, y, 0], SKY_METAL, 0.03);
  }
  for (const sx of [-1, 1]) {
    b.box([bar, top - bottom + 0.1, bar], [sx * (w / 2 - 0.1), (top + bottom) / 2, 0], SKY_METAL, 0.03);
  }
  const bars = Math.max(4, Math.round(w * 2.5));
  for (let i = 1; i < bars; i += 1) {
    const x = -w / 2 + 0.1 + (i * (w - 0.2)) / bars;
    b.box([0.052, top - bottom - 0.08, 0.052], [x, (top + bottom) / 2, 0], '#c9d4e2', 0.02);
  }
  b.box([w * 0.72, 0.07, 0.025], [0, top + 0.01, 0.065], accent, 0.02);
  for (const sx of [-1, 1]) {
    b.box([0.16, 0.12, d - 0.08], [sx * (w / 2 - 0.25), -h / 2 + 0.1, 0], DEEP_METAL, 0.04);
  }
}

function herasFence(b: ModelBuilder, w: number, h: number, accent: string): void {
  const top = h / 2 - 0.06;
  const bottom = -h / 2 + 0.24;
  const frame = 0.085;
  for (const y of [top, bottom]) b.box([w - 0.08, frame, frame], [0, y, 0], '#c7d1df', 0.025);
  for (const sx of [-1, 1]) b.box([frame, top - bottom, frame], [sx * (w / 2 - 0.07), (top + bottom) / 2, 0], '#c7d1df', 0.025);
  const cols = Math.max(5, Math.round(w * 2.2));
  for (let i = 1; i < cols; i += 1) {
    const x = -w / 2 + 0.08 + (i * (w - 0.16)) / cols;
    b.box([0.042, top - bottom, 0.042], [x, (top + bottom) / 2, 0], '#aeb9ca', 0.015);
  }
  const rows = Math.max(3, Math.round(h * 1.3));
  for (let j = 1; j < rows; j += 1) {
    const y = bottom + (j * (top - bottom)) / rows;
    b.box([w - 0.16, 0.04, 0.04], [0, y, 0], '#aeb9ca', 0.015);
  }
  for (const sx of [-1, 1]) b.box([0.17, 0.16, 0.58], [sx * (w / 2 - 0.28), -h / 2 + 0.1, 0], accent, 0.045);
}

function pallet(b: ModelBuilder, w: number, h: number, d: number): void {
  const slats = 5;
  for (let i = 0; i < slats; i += 1) {
    const z = -d / 2 + 0.22 + (i * (d - 0.44)) / (slats - 1);
    b.box([w - 0.12, 0.16, 0.24], [0, h / 2 - 0.1, z], WOOD, 0.03);
  }
  for (const x of [-w / 2 + 0.26, 0, w / 2 - 0.26]) {
    b.box([0.23, 0.26, d - 0.12], [x, -0.02, 0], WOOD_DARK, 0.035);
    b.box([0.25, 0.36, 0.28], [x, -h / 2 + 0.2, -d / 2 + 0.3], '#c18a48', 0.025);
    b.box([0.25, 0.36, 0.28], [x, -h / 2 + 0.2, d / 2 - 0.3], '#c18a48', 0.025);
  }
  b.box([w - 0.2, 0.14, 0.25], [0, -h / 2 + 0.17, d / 2 - 0.18], '#b57a38', 0.025);
  b.box([w - 0.2, 0.14, 0.25], [0, -h / 2 + 0.17, -d / 2 + 0.18], '#b57a38', 0.025);
}

function buildFor(def: EquipmentDef, crewDetail = false): THREE.Group {
  const [w, h, d] = def.dims;
  const b = new ModelBuilder();
  const id = def.id;

  const slimDeck = crewDetail ? previewDeckHeight(id) : undefined;
  if (slimDeck !== undefined) {
    openSteeldeck(b, w, slimDeck, d, id.startsWith('alideck_'));
  } else if (id.startsWith('steeldeck_') || id.startsWith('alideck_')) {
    steelDeck(b, w, h, d, def.accent, id.startsWith('alideck_'));
  } else if (id.startsWith('deck_legs_')) {
    deckLegs(b, w, h, def.accent);
  } else if (id === 'flight_small' || id === 'flight_medium' || id === 'flight_large') {
    const badge = id === 'flight_large' ? 'FLIGHT' : id === 'flight_medium' ? 'KIT' : 'FX';
    if (crewDetail && id === 'flight_medium') {
      flightCase(b, w, h, d, '#282e38', '#a9d6ff', { road: true, castors: true, badge });
    } else {
      flightCase(b, w, h, d, def.color, def.accent, { wheels: true, castors: crewDetail, badge });
    }
  } else if (id === 'flight_wheeled') {
    flightCase(b, w, h, d, def.color, def.accent, { wheels: true, castors: crewDetail, badge: 'FLIGHT' });
  } else if (id === 'cable_trunk') {
    flightCase(b, w, h, d, def.color, def.accent, { wheels: true, castors: crewDetail, badge: 'CABLE', band: '#59d2ff' });
  } else if (id === 'lighting_case') {
    if (crewDetail) {
      flightCase(b, w, h, d, '#282e38', '#ffd3a9', { road: true, castors: true, badge: 'LIGHT' });
    } else {
      flightCase(b, w, h, d, def.color, def.accent, { badge: 'LIGHT', band: '#ffd645' });
      b.cylinder(0.15, 0.08, [0, h / 2 + 0.025, 0], '#fff5ad', [Math.PI / 2, 0, 0], 12);
      b.box([0.12, 0.08, 0.08], [0, h / 2 + 0.06, 0], '#383848', 0.025);
    }
  } else if (id === 'moving_head_case') {
    if (crewDetail) flightCase(b, w, h, d, '#282e38', '#bdadfa', { road: true, castors: true, badge: 'MH' });
    else {
      flightCase(b, w, h, d, def.color, def.accent, { badge: 'MH', band: '#b8a1ff' });
      b.box([w * 0.55, 0.085, 0.035], [0, -h * 0.14, d / 2 + 0.03], '#ffd644', 0.02, [0, 0, -0.55]);
    }
  } else if (id === 'pa_speaker') {
    b.box([w - 0.12, h - 0.1, d - 0.12], [0, 0, 0], def.color, 0.1);
    b.box([w * 0.7, 0.05, d * 0.7], [0, h / 2 - 0.015, 0], '#f0a71a', 0.03);
    for (const y of [0.32, -0.32]) {
      b.box([w * 0.7, 0.15, 0.045], [0, y, d / 2 - 0.045], '#27283e', 0.055);
      b.cylinder(0.13, 0.06, [0, y, d / 2 + 0.005], '#161826', [Math.PI / 2, 0, 0], 14);
    }
    b.box([0.4, 0.18, 0.08], [0, h * 0.17, d / 2 + 0.005], '#292b3b', 0.045);
    b.cylinder(0.075, 0.14, [0, h / 2 - 0.02, 0], '#ffdf42', [0, 0, 0], 12);
    for (const sx of [-1, 1]) b.box([0.07, 0.22, 0.32], [sx * (w / 2 - 0.04), 0.2, 0], '#2e2f42', 0.04);
  } else if (id === 'subwoofer') {
    b.box([w - 0.1, h - 0.08, d - 0.1], [0, 0, 0], def.color, 0.09);
    for (const x of [-0.48, 0.48]) {
      b.cylinder(0.43, 0.07, [x, -0.04, d / 2 - 0.03], '#a88bff', [Math.PI / 2, 0, 0], 20);
      b.cylinder(0.34, 0.08, [x, -0.04, d / 2 + 0.01], '#101220', [Math.PI / 2, 0, 0], 20);
      b.cylinder(0.13, 0.09, [x, -0.04, d / 2 + 0.045], '#8157ff', [Math.PI / 2, 0, 0], 16);
    }
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) b.box([0.15, 0.15, 0.15], [sx * (w / 2 - 0.08), sy * (h / 2 - 0.08), d / 2 - 0.08], '#ffd63f', 0.035);
    }
  } else if (id === 'line_array_dolly') {
    b.box([w - 0.15, 0.22, d - 0.15], [0, -h / 2 + 0.27, 0], '#303248', 0.06);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.cylinder(0.2, 0.13, [sx * (w / 2 - 0.26), -h / 2 + 0.2, sz * (d / 2 - 0.27)], '#171926', [0, 0, Math.PI / 2], 14);
      b.cylinder(0.09, 0.14, [sx * (w / 2 - 0.26), -h / 2 + 0.2, sz * (d / 2 - 0.27)], '#ffcc3c', [0, 0, Math.PI / 2], 12);
    }
    for (let i = 0; i < 3; i += 1) {
      const cy = -0.72 + i * 0.72;
      const zOff = 0.08 - i * 0.06;
      b.box([w - 0.28, 0.65, d - 0.42], [0, cy, zOff], '#282a40', 0.07);
      b.box([w - 0.42, 0.37, 0.045], [0, cy - 0.05, zOff + (d - 0.42) / 2 + 0.01], '#12131f', 0.06);
      for (const x of [-0.32, 0.32]) b.cylinder(0.12, 0.055, [x, cy - 0.05, zOff + (d - 0.42) / 2 + 0.035], '#3d4160', [Math.PI / 2, 0, 0], 14);
    }
    for (const x of [-w * 0.34, w * 0.34]) {
      b.box([0.08, h - 0.45, 0.045], [x, 0.03, d / 2 - 0.12], '#ffd13b', 0.025);
    }
    b.box([w - 0.16, 0.08, d - 0.16], [0, h / 2 - 0.04, 0], '#ffd13b', 0.03);
  } else if (id === 'truss_short' || id === 'truss_long') {
    truss(b, w, h, d, def.accent);
  } else if (id === 'pedestrian_barrier') {
    barrier(b, w, h, d, def.accent);
  } else if (id === 'heras_fence') {
    herasFence(b, w, h, def.accent);
  } else if (id === 'fence_foot') {
    b.box([w - 0.22, h * 0.56, d - 0.18], [0, -0.15, 0], '#4b5262', 0.1);
    b.box([w - 0.34, 0.07, d - 0.3], [0, h / 2 - 0.035, 0], def.accent, 0.035);
    for (const x of [-0.4, 0.4]) b.box([0.2, 0.09, d * 0.58], [x, 0.06, 0], '#242834', 0.045);
    for (const x of [-0.4, 0.4]) b.box([0.3, 0.06, d * 0.6], [x, h / 2 - 0.06, 0], '#f6c837', 0.03, [0, 0, 0.35]);
  } else if (id === 'cable_ramp') {
    b.box([w * 0.9, h * 0.86, d * 0.96], [0, 0, 0], def.color, 0.24);
    b.box([w * 0.63, 0.09, d * 0.84], [0, h * 0.31, 0], '#242534', 0.09);
    for (const z of [-d * 0.32, 0, d * 0.32]) {
      b.box([w * 0.98, 0.045, 0.17], [0, h * 0.431, z], '#1f2131', 0.03);
    }
    for (const sx of [-1, 1]) b.box([0.06, 0.22, d * 0.78], [sx * (w * 0.43), -0.02, 0], '#ffe547', 0.025);
  } else if (id === 'stillage') {
    pallet(b, w, 0.5, d);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) b.box([0.1, h * 0.72, 0.1], [sx * (w / 2 - 0.09), 0.03, sz * (d / 2 - 0.09)], def.color, 0.035);
    }
    for (const y of [0.14, 0.82]) {
      b.box([w - 0.14, 0.07, 0.07], [0, y, d / 2 - 0.07], def.color, 0.03);
      b.box([w - 0.14, 0.07, 0.07], [0, y, -d / 2 + 0.07], def.color, 0.03);
      b.box([0.07, 0.07, d - 0.14], [w / 2 - 0.07, y, 0], def.color, 0.03);
      b.box([0.07, 0.07, d - 0.14], [-w / 2 + 0.07, y, 0], def.color, 0.03);
    }
    for (let x = -0.68; x <= 0.68; x += 0.34) {
      b.box([0.055, 0.7, 0.055], [x, 0.47, d / 2 - 0.07], '#a7d2ff', 0.02);
      b.box([0.055, 0.7, 0.055], [x, 0.47, -d / 2 + 0.07], '#a7d2ff', 0.02);
    }
    b.badge('SITE', '#fff5d7', '#24335d', 0.9, 0.34, [0, 0.54, d / 2 + 0.012]);
  } else if (id === 'pallet') {
    pallet(b, w, h, d);
  } else if (id === 'pipe_drape') {
    b.box([w * 0.88, h * 0.35, d * 0.72], [0, -0.3, 0], def.color, 0.16);
    for (const y of [-0.13, 0.15, 0.42]) {
      b.cylinder(0.075, w * 0.9, [0, y, -0.05], SKY_METAL, [0, 0, Math.PI / 2], 12);
    }
    for (const x of [-w * 0.28, 0, w * 0.28]) {
      b.box([0.08, h * 0.68, d * 0.78], [x, 0.12, 0], def.accent, 0.025);
    }
    b.box([w * 0.7, 0.12, 0.05], [0, -0.3, d * 0.37], '#e4c7ff', 0.03);
    b.badge('DRAPE', '#f1ecff', '#5132b7', 1.0, 0.32, [0, -0.05, d / 2 + 0.013]);
  } else if (id === 'scaffold_tubes') {
    for (const y of [-0.28, 0.14]) {
      for (const z of [-0.25, 0.25]) {
        b.cylinder(0.135, w * 0.96, [0, y, z], SKY_METAL, [0, 0, Math.PI / 2], 12);
        b.cylinder(0.08, 0.035, [-w * 0.49, y, z], '#9ba7b8', [0, 0, Math.PI / 2], 12);
      }
    }
    for (const x of [-w * 0.28, w * 0.28]) {
      b.box([0.09, h * 0.9, d * 0.86], [x, 0, 0], def.accent, 0.03);
    }
    b.box([w * 0.46, 0.07, 0.07], [0, 0.06, 0], '#ffcc37', 0.025);
  } else if (id === 'furniture_stack') {
    const colors = ['#ff5b7c', '#ff6b8c', '#ff7890'];
    // Four legs run down to the bottom of the stack; the seats nest like real event chairs.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.box([0.075, 0.94, 0.075], [sx * (w / 2 - 0.19), -h / 2 + 0.48, sz * (d / 2 - 0.22)], '#40455c', 0.025);
    }
    for (let i = 0; i < 3; i += 1) {
      const baseY = -0.62 + i * 0.5;
      b.box([w - 0.22, 0.13, d - 0.24], [0, baseY, 0.06], colors[i], 0.06);
      b.box([w - 0.29, 0.5, 0.1], [0, baseY + 0.26, -d / 2 + 0.17], colors[i], 0.06);
    }
    for (const sx of [-1, 1]) b.box([0.2, 0.13, 0.05], [sx * (w * 0.28), 0.74, -d / 2 + 0.145], '#fff6df', 0.025);
  } else if (id === 'equipment_crate') {
    b.box([w - 0.08, h - 0.08, d - 0.08], [0, 0, 0], def.color, 0.08);
    for (const x of [-w * 0.33, 0, w * 0.33]) {
      b.box([0.14, h - 0.06, 0.06], [x, 0, d / 2 - 0.02], WOOD_DARK, 0.025);
      b.box([0.14, h - 0.06, 0.06], [x, 0, -d / 2 + 0.02], WOOD_DARK, 0.025);
    }
    for (const y of [-h * 0.34, h * 0.34]) {
      b.box([w - 0.07, 0.13, 0.065], [0, y, d / 2 - 0.02], WOOD_DARK, 0.025);
      b.box([w - 0.07, 0.13, 0.065], [0, y, -d / 2 + 0.02], WOOD_DARK, 0.025);
    }
    b.box([w * 0.68, 0.075, 0.04], [0, 0.02, d / 2 + 0.025], WOOD_DARK, 0.02, [0, 0, 0.62]);
    b.box([w * 0.68, 0.075, 0.04], [0, 0.02, d / 2 + 0.03], WOOD_DARK, 0.02, [0, 0, -0.62]);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) b.box([0.19, 0.19, 0.19], [sx * (w / 2 - 0.08), sy * (h / 2 - 0.08), d / 2 - 0.08], SKY_METAL, 0.045);
    b.badge('CREW', '#f5edd8', '#3c4d30', 0.95, 0.36, [0, -h * 0.03, d / 2 + 0.061]);
  } else if (id === 'ratchet_strap') {
    // Orange canvas strap bag with webbing loops, a steel ratchet and a visible lever.
    const bagH = h * 0.68;
    const bagY = -h / 2 + bagH / 2 + 0.03;
    b.box([w - 0.16, bagH, d - 0.18], [0, bagY, 0], def.color, 0.13);
    b.box([w - 0.25, 0.08, d - 0.24], [0, bagY - bagH * 0.35, 0], '#d9680d', 0.06);
    b.box([w * 0.68, 0.045, 0.05], [0, bagY + bagH * 0.27, d / 2 - 0.068], '#fff1d2', 0.02);
    // Webbing: two orange bands with dark stitched edges.
    for (const z of [-0.21, 0.21]) {
      b.box([w * 0.78, 0.06, 0.19], [-0.02, 0.275, z], '#ff8b26', 0.035);
      b.box([w * 0.7, 0.018, 0.04], [-0.02, 0.315, z - 0.065], '#4b2b16', 0.01);
      b.box([w * 0.7, 0.018, 0.04], [-0.02, 0.315, z + 0.065], '#4b2b16', 0.01);
    }
    // Loose coiled tail (torus laid flat) — the classic orange strap coil.
    const coil = new THREE.TorusGeometry(0.19, 0.058, 8, 22);
    coil.scale(1.25, 1, 0.72);
    b.addGeometry(coil, '#ff932b', [-w * 0.27, 0.34, 0], [Math.PI / 2, 0, 0.06]);
    b.addGeometry(new THREE.TorusGeometry(0.12, 0.04, 8, 18), '#ffb34f', [-w * 0.27, 0.32, 0], [Math.PI / 2, 0, 0]);
    // Chunky silver ratchet body with a yellow release lever and dark pivot.
    b.box([0.36, 0.17, 0.31], [w * 0.14, 0.36, 0], '#dce7f4', 0.045);
    b.box([0.25, 0.062, 0.34], [w * 0.14, 0.435, 0], '#45536a', 0.022);
    b.box([0.31, 0.06, 0.09], [w * 0.14 + 0.11, 0.465, 0], '#f5ce55', 0.025, [0, 0, -0.38]);
    b.cylinder(0.045, 0.36, [w * 0.14, 0.45, 0], '#76869b', [0, 0, Math.PI / 2], 12);
    // Steel J-hooks at both ends of the bag.
    for (const sx of [-1, 1]) {
      const x = sx * (w / 2 - 0.14);
      b.box([0.05, 0.21, 0.07], [x, 0.3, 0.28], '#e2ebf6', 0.025);
      b.box([0.14, 0.045, 0.07], [x - sx * 0.045, 0.21, 0.28], '#d4dfeb', 0.022);
    }
    b.badge('STRAP', '#fff8e7', '#5f3008', 0.72, 0.27, [-0.1, bagY - 0.03, d / 2 - 0.062]);

  } else {
    // Unknown equipment should still look like a bright labelled case rather than a grey cube.
    flightCase(b, w, h, d, def.color, def.accent, { badge: def.short.slice(0, 8).toUpperCase() });
  }

  // Subtle top rim for most solid items makes stacking look intentional.
  if (!id.startsWith('steeldeck_') && !id.startsWith('alideck_') && !id.startsWith('deck_legs_') && !['pa_speaker', 'subwoofer', 'line_array_dolly', 'pipe_drape', 'furniture_stack', 'cable_ramp', 'truss_short', 'truss_long'].includes(id) && !(crewDetail && ['moving_head_case', 'flight_medium', 'lighting_case'].includes(id))) {
    b.box([w * 0.52, 0.035, 0.045], [0, h / 2 + 0.006, 0], '#f4f3ea', 0.02);
  }

  return b.build(`equipment-${def.id}`);
}

export function buildEquipmentModel(typeId: string, detail = false): THREE.Group {
  const crewDetail = detail && (previewDeckHeight(typeId) !== undefined || ['moving_head_case', 'lighting_case', 'cable_trunk', 'flight_small', 'flight_medium', 'flight_large', 'flight_wheeled'].includes(typeId));
  const key = crewDetail ? `${typeId}:crew-detail` : typeId;
  const cached = prototypes.get(key);
  if (cached) return cached;
  const def = equipmentDef(typeId);
  const group = buildFor(def, crewDetail);
  group.userData.typeId = typeId;
  group.userData.isEquipmentPrototype = true;
  prototypes.set(key, group);
  return group;
}

export function instantiateEquipment(typeId: string, detail = false): THREE.Group {
  const clone = buildEquipmentModel(typeId, detail).clone(true);
  clone.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return clone;
}

export function disposeEquipmentPrototypes(): void {
  for (const group of prototypes.values()) {
    group.traverse((object) => {
      if (object instanceof THREE.Mesh) object.geometry?.dispose();
    });
  }
  prototypes.clear();
}

/** Small side-on render source for menu cards and manifest chips. */
export function equipmentSnapshotGroup(typeId: string): THREE.Group {
  return instantiateEquipment(typeId);
}

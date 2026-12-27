import * as THREE from 'three';
import { equipmentDef } from '../game/equipment';
import type { EquipmentDef } from '../game/types';
import { KIT_CARGO_MODEL_IDS } from '../truss/kit-bench';
import { ModelBuilder } from './model-builder';
import { EQUIPMENT_MATERIAL } from './materials';
import {buildPalletArt,PALLET_IDS,type PalletVariant} from './pallet-models';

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
  const spans = Math.max(1, Math.round(d / 0.48));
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

function foldedLadder(b: ModelBuilder, w: number, h: number, d: number, extension: boolean): void {
  const length = d - .17;
  const rail = w * .28;
  const base = -h / 2 + .10;
  const silver = '#b9c8d5';
  for (const side of [-1, 1]) {
    b.box([.09, .13, length], [side * rail, base, 0], silver, .018);
    b.box([.07, .10, length * (extension ? .78 : .88)],
      [side * rail * .75, base + .11, -length * .055], '#e9eff4', .016);
    for (const end of [-1, 1]) {
      b.box([.13, .15, .17], [side * rail, base, end * (length / 2 - .07)], '#273341', .028);
    }
  }
  const count = extension ? 13 : 5;
  for (let i = 0; i < count; i++) {
    const z = length * (.39 - i * .78 / (count - 1));
    b.box([rail * 2, .07, extension ? .075 : .18], [0, base + .12, z], '#d5e0eb', .012);
  }
  if (!extension) {
    b.box([w * .69, .13, .35], [0, base + .16, -length * .42], '#ffad38', .035);
    b.box([w * .31, .025, .05], [0, base + .23, -length * .42], '#735735', .008);
  } else {
    for (const x of [-rail, rail]) b.box([.15, .23, .12], [x, base + .10, .30], '#ff9d36', .02);
  }
}

function trussCorner(b: ModelBuilder, w: number, h: number, d: number): void {
  const base = -h / 2 + .07;
  // The low transport tray makes the reserved corner cell visible and honest.
  b.box([w - .09, .12, d - .09], [0, base, 0], '#2a394a', .045);
  b.box([w - .20, .055, .085], [0, base + .075, d / 2 - .08], '#e8a24d', .01);
  const y = base + .29;
  const a = -.50, far = .82, half = .27;
  for (const edge of [-1, 1]) {
    for (const vertical of [-1, 1]) {
      const offset = edge * half;
      const height = y + vertical * .19;
      b.cylinder(.061, far - a - offset, [(far + a + offset) / 2, height, a + offset], SKY_METAL, [0, 0, Math.PI / 2], 8);
      b.cylinder(.061, far - a - offset, [a + offset, height, (far + a + offset) / 2], SKY_METAL, [Math.PI / 2, 0, 0], 8);
      b.cylinder(.091, .10, [far,height,a + offset], DEEP_METAL, [0,0,Math.PI / 2], 8);
      b.cylinder(.091, .10, [a + offset,height,far], DEEP_METAL, [Math.PI / 2,0,0], 8);
    }
    const run = far - a - edge * half;
    const span = run / 3;
    const rise = .38;
    const diagonal = Math.hypot(rise, span);
    const angle = Math.atan2(span, rise);
    for (let i = 0; i < 3; i++) {
      const centre = a + edge * half + (i + .5) * span;
      const slant = i % 2 ? -angle : angle;
      b.cylinder(.038, diagonal, [centre,y,a + edge * half], '#a9b7c8', [0,0,slant], 8);
      b.cylinder(.038, diagonal, [a + edge * half,y,centre], '#a9b7c8', [-slant,0,0], 8);
    }
  }
}

function smallCarryKit(b: ModelBuilder, def: EquipmentDef): void {
  const [w, h, d] = def.dims;
  const bottom = -h / 2 + .045;
  const y = bottom + (def.id === 'cdj_case' ? .20 : .11);
  if (def.id === 'speaker_stand_bag') {
    b.box([w * .53, .33, d - .17], [0, y + .05, 0], '#283444', .15);
    b.box([.043, .028, d - .37], [0, y + .219, 0], '#b5c5d0', .010);
    b.box([.085, .052, .12], [0, y + .236, d * .34], '#e3aa58', .016);
    for (const z of [-d * .22, d * .22]) {
      b.box([w * .54, .037, .12], [0, y + .219, z], '#657385', .01);
      b.box([.12, .08, .12], [.05, y + .25, z], '#141d28', .024);
    }
    return;
  }
  const caseW = w - .19, caseD = d - .18;
  const cdj = def.id === 'cdj_case';
  const thickness = cdj ? .39 : .21;
  const front = caseD / 2;
  b.box([caseW, thickness, caseD], [0, y, 0], def.color, .06);
  b.box([caseW + .012, .034, caseD + .012], [0, y + thickness * .20, 0], '#aebcc8', .014);
  for (const x of [-caseW * .36, caseW * .36]) {
    b.box([cdj ? .135 : .084, .095, .05], [x,y,front], '#c1ced8', .018);
    if (cdj) for (const z of [-caseD * .44,caseD * .44]) {
      b.box([.16,.15,.11], [Math.sign(x) * caseW * .464, y + thickness * .32, z], '#c8d4dc', .036);
    }
  }
  for (const x of [-.125,.125]) b.box([.045,.07,.09], [x,y-.018,front+.025], '#8794a2', .015);
  b.box([.28,.055,.06], [0,y-.018,front+.06], '#141b26', .024);
  b.badge(cdj ? 'CDJ' : 'LAPTOP', def.accent, '#182638', cdj ? .42 : .37, .16,
    [0, y + thickness / 2 + .006, -.04], [-Math.PI / 2, 0, 0]);
}

function scenicFlat(b: ModelBuilder, w: number, h: number, accent: string): void {
  const width = w - .085;
  const height = h - .06;
  const rail = .105;
  const front = .105;
  b.box([width,height,.055], [0,0,front], '#377e82', .017);
  b.box([width - .025,height - .025,.018], [0,0,front - .034], '#b88b5e', .010);
  b.box([width - .13,height - .13,.022], [0,0,front + .031], '#428b8e', .012);
  for (const x of [-width / 2 + rail / 2, width / 2 - rail / 2]) {
    b.box([rail,height,.135], [x,0,.018], accent, .009);
  }
  for (const y of [-height / 2 + .055, 0, height / 2 - .055]) {
    b.box([width - 2 * rail,.11,.135], [0,y,.018], '#ca985e', .009);
  }
  for (const sign of [-1, 1]) {
    const x0 = sign * (width / 2 - rail * .85);
    const x1 = sign * width * .17;
    const y0 = sign * (height / 2 - .105);
    const y1 = sign * height * .18;
    b.box([Math.hypot(x1 - x0,y1 - y0),.084,.11],
      [(x0 + x1)/2,(y0 + y1)/2,-.009],
      '#c79562', .009, [0,0,Math.atan2(y1 - y0,x1 - x0)]);
  }
  for (const x of [-width * .42,width * .42]) {
    b.box([.09,.11,.065], [x,-height * .36,front + .03], '#294e4f', .008);
  }
  b.badge(h > 2 ? 'SET 8×4' : 'SET 4×4', '#f3dbb4', '#263638', .38, .15,
    [-width * .29,-height * .35,front + .044]);
}

function loadedWeightSkate(b: ModelBuilder, h: number): void {
  const bottom = -h / 2;
  b.box([.90,.075,.90],[0,bottom + .18,0],'#272d34',.022);
  for (const x of [-.36,.36]) for (const z of [-.36,.36]) {
    b.box([.10,.12,.11],[x,bottom + .13,z],'#575f65',.017);
    b.cylinder(.078,.065,[x,bottom + .078,z],'#151a20',[0,0,Math.PI / 2],10);
    b.cylinder(.029,.074,[x,bottom + .078,z],'#848b90',[0,0,Math.PI / 2],10);
    b.box([.10,.035,.12],[x,bottom + .14,z + .029],'#ceaa63',.009);
  }
  // Four visible stacks of five. One skate is one cargo piece.
  for (const x of [-.206,.206]) for (const z of [-.206,.206]) {
    for (let i = 0; i < 5; i++) {
      const y = bottom + .263 + i * .096;
      const edge = i % 2 ? '#3c454d' : '#525961';
      // Open cast plates with a centre aperture; each tier has its own edge.
      for (const dx of [-.134,.134]) b.box([.088,.075,.355],[x+dx,y,z],edge,.015);
      for (const dz of [-.128,.128]) b.box([.203,.075,.098],[x,y,z+dz],edge,.015);
      b.box([.068,.025,.217],[x,y + .037,z],'#32383d',.011);
    }
  }
  for (const x of [-.419,.419]) {
    for (const z of [-.39,.39]) b.box([.06,.66,.06],[x,bottom + .54,z],'#323940',.011);
    b.box([.072,.075,.85],[x,bottom + .85,0],'#434a52',.018);
  }
  for (const z of [-.42,.42]) b.box([.88,.055,.056],[0,bottom + .48,z],'#292f35',.01);
  b.badge('20', '#edbd67', '#20282e', .195, .114, [0,bottom+.285,.455]);
}

function touringSub(b: ModelBuilder, w: number, h: number, d: number): void {
  const width = w * .66;
  const depth = d - .10;
  const height = h - .14;
  const front = depth / 2;
  b.box([width,height,depth],[0,.025,0],'#262c34',.059);
  b.box([width - .09,height - .09,.043],[0,.025,front],'#151a21',.014);
  // One uninterrupted foam-covered grille, not two exposed coloured cones.
  b.box([width - .16,height - .17,.023],[0,.025,front + .025],'#323941',.021);
  for (let i = 0; i < 27; i++) {
    const y = -(height - .21)/2 + .05 + i * (height - .28)/26;
    b.box([width - .205,.018,.010],[0,y,front + .038],i%3 === 0 ? '#222932' : '#292f36',0);
  }
  for (const sx of [-1,1]) {
    const x = sx * (width/2 - .013);
    for (const y of [-height*.26,height*.26]) {
      b.box([.044,.27,.31],[x,y,0],'#11171c',.035);
      b.box([.055,.055,.22],[x,y,0],'#505861',.015);
    }
    b.cylinder(.104,.10,[sx*(width/2-.15),-h/2+.108,-front+.036],
      '#10151b',[0,0,Math.PI/2],14);
  }
  b.cylinder(.070,.019,[0,h/2-.038,-.045],'#12181e',[0,0,0],14);
  b.badge('SUB','#262d33','#c9d0d6',.25,.10,[0,-height*.37,front+.048]);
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

const HERAS_NATIVE_FRAME=0.085,HERAS_NATIVE_POST_INSET=0.07,HERAS_CREW_COLUMNS=42;
function herasFence(b: ModelBuilder, w: number, h: number, accent: string, standalone=false): void {
  const top = h / 2 - 0.06;
  const bottom = -h / 2 + 0.24;
  const frame = HERAS_NATIVE_FRAME;
  for (const y of [top, bottom]) b.box([w - 0.08, frame, frame], [0, y, 0], '#c7d1df', 0.025);
  // The existing loading/showroom preview retains its original stylised
  // carrying feet. The individually carried panel uses the SAME source frame,
  // bare round uprights and independently fitted ground blocks instead.
  const lower=standalone?-h/2+.04:bottom;
  for (const sx of [-1, 1]) {
    const p:[number,number,number]=[sx*(w/2-HERAS_NATIVE_POST_INSET),(top+lower)/2,0];
    if(standalone)b.cylinder(frame/2,top-lower,p,'#c7d1df',[0,0,0],12);
    else b.box([frame,top-bottom,frame],p,'#c7d1df',0.025);
  }
  const cols = standalone?HERAS_CREW_COLUMNS:Math.max(5, Math.round(w * 2.2));
  const wire=standalone?.018:.042;
  for (let i = 1; i < cols; i += 1) {
    const x = -w / 2 + 0.08 + (i * (w - 0.16)) / cols;
    b.box([wire, top - bottom, wire], [x, (top + bottom) / 2, 0], '#aeb9ca', standalone?0:0.015);
  }
  const rows = standalone?16:Math.max(3, Math.round(h * 1.3));
  for (let j = 1; j < rows; j += 1) {
    const y = bottom + (j * (top - bottom)) / rows;
    b.box([w - 0.16, standalone?wire:0.04, standalone?wire:0.04], [0, y, standalone?.008:0], '#aeb9ca', standalone?0:0.015);
  }
  if(!standalone)for (const sx of [-1, 1]) b.box([0.17, 0.16, 0.58], [sx * (w / 2 - 0.28), -h / 2 + 0.1, 0], accent, 0.045);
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

/** A black touring top: grille, soft edge protection and a recessed rear input plate. */
function touringTop(b: ModelBuilder, w: number, h: number, d: number): void {
  const front = d / 2 - 0.04;
  const floor = -h / 2;
  const lid = h / 2;
  b.box([w - 0.08, h - 0.09, d - 0.105], [0, 0.01, -0.013], '#252a30', 0.095);
  b.box([w - 0.15, h - 0.23, 0.059], [0, 0.015, front - 0.014], '#15191f', 0.038);
  b.box([w - 0.26, h - 0.37, 0.018], [0, 0.015, front + 0.015], '#22282d', 0.014);
  for (let i = 0; i < 23; i += 1) {
    const y = -h / 2 + 0.225 + i * (h - 0.43) / 22;
    b.box([w - 0.29, 0.015, 0.012], [0, y, front + 0.0265], i % 2 ? '#3b4249' : '#30373e', 0);
  }
  for (const sx of [-1, 1]) {
    const x = sx * (w / 2 - 0.038);
    b.box([0.031, 0.26, 0.265], [x, h * 0.19, -0.045], '#14181d', 0.014);
    b.box([0.034, 0.046, 0.167], [x, h * 0.19 + 0.035, -0.045], '#505960', 0.01);
    for (const sz of [-1, 1]) {
      const z = sz * (d / 2 - 0.147);
      b.box([0.135, 0.036, 0.13], [sx * (w / 2 - 0.15), floor + 0.018, z], '#1b2027', 0.017);
    }
  }
  b.box([0.39, 0.49, 0.023], [0, -h * 0.18, -d / 2 + 0.031], '#161a21', 0.027);
  for (const x of [-0.103, 0.103]) {
    b.cylinder(0.044, 0.02, [x, -h * 0.23, -d / 2 + 0.019], '#647078', [Math.PI / 2, 0, 0], 10);
    b.cylinder(0.024, 0.024, [x, -h * 0.23, -d / 2 + 0.015], '#15191d', [Math.PI / 2, 0, 0], 10);
  }
  b.box([0.18, 0.043, 0.24], [0, lid - 0.045, 0], '#151a20', 0.018);
  b.box([0.071, 0.037, 0.17], [0, lid - 0.028, 0], '#414b55', 0.012);
  b.badge('PA', '#dfae54', '#252321', 0.19, 0.095, [0, floor + 0.153, front + 0.018]);
}

/** Three latching cabs and a snug transit cap; webbing wraps all the way round. */
function touringArrayOnDolly(b: ModelBuilder, w: number, h: number, d: number, accent: string): void {
  const floor = -h / 2;
  const boardTop = floor + 0.46;
  const capTop = h / 2 - 0.037;
  const capBottom = capTop - 0.111;
  const moduleH = (capBottom - boardTop) / 3;
  const front = d / 2 - 0.122;
  const rear = -d / 2 + 0.137;
  b.box([w - 0.09, 0.143, d - 0.09], [0, boardTop - 0.0715, 0], '#242b31', 0.04);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (w / 2 - 0.255);
    const z = sz * (d / 2 - 0.252);
    const wheelY = floor + 0.177;
    b.box([0.265, 0.048, 0.225], [x, boardTop - 0.161, z], '#71808a', 0.015);
    b.box([0.203, 0.075, 0.214], [x, floor + 0.259, z], '#4b555f', 0.017);
    b.cylinder(0.177, 0.132, [x, wheelY, z], RUBBER, [0, 0, Math.PI / 2], 14);
    b.cylinder(0.078, 0.147, [x, wheelY, z], '#84939d', [0, 0, Math.PI / 2], 12);
  }
  for (let i = 0; i < 3; i += 1) {
    const cy = boardTop + (i + 0.5) * moduleH;
    b.box([w - 0.237, moduleH + 0.016, d - 0.227], [0, cy, -0.004], '#30353b', 0.058);
    b.box([w - 0.32, moduleH - 0.145, 0.041], [0, cy + 0.008, front - 0.031], '#12171d', 0.029);
    b.box([w - 0.4, moduleH - 0.196, 0.017], [0, cy + 0.008, front - 0.006], '#282e35', 0.013);
    for (let j = -3; j <= 3; j += 1) {
      b.box([w - 0.43, 0.015, 0.016], [0, cy + j * 0.069, front + 0.005], '#3c444d', 0);
    }
    b.box([0.32, 0.23, 0.031], [0, cy, rear - 0.018], '#151a20', 0.021);
    for (const sx of [-1, 1]) {
      const x = sx * (w / 2 - 0.113);
      b.box([0.028, 0.217, 0.48], [x, cy + 0.039, -0.086], '#161b21', 0.023);
      b.box([0.039, 0.052, 0.325], [x, cy + 0.055, -0.086], '#6d7983', 0.013);
      for (const dy of [-0.23, 0.215]) b.box([0.046, 0.079, 0.132], [x, cy + dy, front - 0.183], '#909ba4', 0.011);
    }
  }
  // Lid rests directly on the top box and the strap passes over it, not through empty air.
  b.box([w - 0.115, 0.111, d - 0.12], [0, (capBottom + capTop) / 2, 0], '#3a424a', 0.024);
  b.box([w - 0.148, 0.037, 0.081], [0, capTop - 0.008, front + 0.021], '#66727e', 0.01);
  for (const x of [-w * 0.34, w * 0.34]) {
    const strapLo = boardTop - 0.066;
    const strapHi = capTop - 0.004;
    for (const z of [-d / 2 + 0.086, d / 2 - 0.087]) {
      b.box([0.065, strapHi - strapLo, 0.027], [x, (strapLo + strapHi) / 2, z], accent, 0.006);
    }
    b.box([0.065, 0.027, d - 0.169], [x, strapHi + 0.013, 0], accent, 0.006);
    b.box([0.114, 0.175, 0.039], [x, boardTop + 0.24, d / 2 - 0.071], '#7e8b97', 0.014);
    b.box([0.065, 0.067, 0.017], [x, boardTop + 0.24, d / 2 - 0.044], '#393f46', 0.006);
  }
  b.badge('ARRAY', '#d5ad61', '#21262a', 0.225, 0.071, [0, boardTop - 0.077, d / 2 - 0.036]);
}

/** Cable protector: sloped rubber sides, yellow removable/hinged cover and end channels. */
function cableProtector(b: ModelBuilder, w: number, h: number, d: number, yellow: string): void {
  const floor = -h / 2;
  const width = w * 0.956;
  const length = d - 0.09;
  const plateau = w * 0.245;
  const shoulder = 0.192;
  const cap = floor + shoulder + 0.041;
  const section = new THREE.Shape();
  section.moveTo(-width / 2, 0);
  section.lineTo(width / 2, 0);
  section.lineTo(width / 2, 0.037);
  section.lineTo(plateau, shoulder);
  section.lineTo(-plateau, shoulder);
  section.lineTo(-width / 2, 0.037);
  section.closePath();
  b.addGeometry(new THREE.ExtrudeGeometry(section, { depth: length, bevelEnabled: false, curveSegments: 1 }), '#262b31', [0, floor, -length / 2]);
  b.box([2 * plateau - 0.019, 0.058, length - 0.182], [0, cap - 0.019, 0], yellow, 0.016);
  for (let i = -8; i <= 8; i += 1) {
    const z = i * (length - 0.37) / 17;
    for (const sx of [-1, 1]) {
      b.box([0.196, 0.015, 0.031], [sx * 0.099, cap + 0.009, z], '#dfa82a', 0, [0, sx * 0.28, 0]);
      b.box([0.157, 0.016, 0.036], [sx * 0.354, floor + 0.122, z], '#414950', 0, [0, 0, -sx * 0.58]);
    }
  }
  for (const z of [-length * 0.32, 0, length * 0.32]) {
    b.cylinder(0.029, 0.117, [-plateau + 0.01, cap - 0.033, z], '#302d23', [Math.PI / 2, 0, 0], 8);
    b.box([0.059, 0.034, 0.105], [plateau - 0.016, cap - 0.004, z], '#493912', 0.006);
  }
  for (const sx of [-1, 1]) for (const x of [-0.125, 0, 0.125]) {
    b.box([0.082, 0.095, 0.018], [x, floor + 0.067, sx * (length / 2 + 0.005)], '#101417', 0.014);
  }
  for (const sx of [-1, 1]) {
    b.box([0.153, 0.062, 0.072], [0, floor + 0.026, sx * (d / 2 - 0.041)], '#343d45', 0.008);
  }
}

type FenceSocket={x:number;z:number};
const FENCE_SOCKET_RADIUS=.116;
// Ground-level fitted variant: rounded native rubber profile, with true open
// socket bores through the upper layers instead of painted disks. The stock
// preview remains unchanged. These are game art contacts, not installation advice.
function fenceSocketLayer(b:ModelBuilder,w:number,d:number,height:number,y:number,corner:number,color:string,sockets:readonly FenceSocket[]){
 const x=w/2,z=d/2,r=Math.min(corner,x*.8,z*.8),shape=new THREE.Shape();
 shape.moveTo(-x+r,-z);shape.lineTo(x-r,-z);shape.quadraticCurveTo(x,-z,x,-z+r);shape.lineTo(x,z-r);shape.quadraticCurveTo(x,z,x-r,z);shape.lineTo(-x+r,z);shape.quadraticCurveTo(-x,z,-x,z-r);shape.lineTo(-x,-z+r);shape.quadraticCurveTo(-x,-z,-x+r,-z);
 for(const p of sockets){const hole=new THREE.Path();hole.absarc(p.x,-p.z,FENCE_SOCKET_RADIUS,0,Math.PI*2,true);shape.holes.push(hole);}
 b.addGeometry(new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,steps:1,curveSegments:10}),color,[0,y,0],[-Math.PI/2,0,0]);
}
function rubberFenceFoot(b: ModelBuilder, w: number, h: number, d: number, accent: string, crewSockets?:readonly FenceSocket[]): void {
  const floor = -h / 2;
  const baseH = 0.348;
  const l = w - 0.09;
  const width = d - 0.104;
  b.box([l, 0.076, width], [0, floor + 0.038, 0], '#24292f', 0.033);
  if(crewSockets){
    // Same native body, inset cap and reflector strips. The fitted cap is
    // slightly wider across its sockets to keep material around each bore.
    fenceSocketLayer(b,l-.047,width-.049,baseH,floor+.043,.082,'#414951',crewSockets);
    fenceSocketLayer(b,l-.22,width-.08,.042,floor+baseH+.01,.02,'#515b64',crewSockets);
    for(const p of crewSockets)b.cylinder(.108,.004,[p.x,floor+.079,p.z],'#10171d',[0,0,0],14);
  }else{
    b.box([l - 0.047, baseH, width - 0.049], [0, floor + baseH / 2 + 0.043, 0], '#414951', 0.082);
    b.box([l - 0.22, 0.042, width - 0.20], [0, floor + baseH + 0.031, 0], '#515b64', 0.02);
    for (const x of [-0.365, 0, 0.365]) {
      const top = floor + baseH + 0.062;
      b.cylinder(0.103, 0.024, [x, top - 0.004, 0], '#222a31', [0, 0, 0], 14);
      b.cylinder(0.072, 0.021, [x, top + 0.001, 0], '#10171d', [0, 0, 0], 14);
    }
  }
  for (const sx of [-1, 1]) {
    b.box([0.237, 0.033, width - 0.194], [sx * (l / 2 - 0.237), floor + baseH + 0.055, 0], accent, 0.009);
    for (let j = -3; j <= 3; j += 1) {
      b.box([0.141, 0.014, 0.022], [sx * (l / 2 - 0.237), floor + baseH + 0.076, j * 0.081], '#dc9d31', 0);
    }
  }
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
  } else if (id === 'tv_case') {
    flightCase(b, w, h, d, def.color, def.accent, { road: true, castors: true, badge: 'TV · UPRIGHT' });
    for (const x of [-1, 1]) {
      const z = d / 2 - 0.012;
      b.box([0.32, 0.19, 0.032], [x, 0.09, z], '#151820', 0.022);
      b.box([0.22, 0.04, 0.051], [x, 0.10, z + 0.022], SKY_METAL, 0.012);
    }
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
    touringTop(b, w, h, d);
  } else if (id === 'subwoofer') {
    touringSub(b, w, h, d);
  } else if (id.startsWith('scenic_flat_')) {
    scenicFlat(b, w, h, def.accent);
  } else if (id === 'weight_skate') {
    loadedWeightSkate(b, h);
  } else if (id === 'line_array_dolly') {
    touringArrayOnDolly(b, w, h, d, def.accent);
  } else if (id.startsWith('ladder_')) {
    foldedLadder(b, w, h, d, id === 'ladder_extension');
  } else if (id === 'truss_corner') {
    trussCorner(b, w, h, d);
  } else if (id.startsWith('truss_')) {
    truss(b, w, h, d, def.accent);
  } else if (['cdj_case', 'laptop_case', 'speaker_stand_bag'].includes(id)) {
    smallCarryKit(b, def);
  } else if (id === 'pedestrian_barrier') {
    barrier(b, w, h, d, def.accent);
  } else if (id === 'heras_fence') {
    herasFence(b, w, h, def.accent);
  } else if (id === 'fence_foot') {
    rubberFenceFoot(b, w, h, d, def.accent);
  } else if (id === 'cable_ramp') {
    cableProtector(b, w, h, d, def.color);
  } else if (id === 'stillage') {
    pallet(b, w, 0.5, d);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = sx * (w / 2 - 0.09);
        const z = sz * (d / 2 - 0.09);
        const postTop = h / 2 - 0.148;
        b.box([0.1, postTop + h / 2, 0.1], [x, (postTop - h / 2) / 2, z], def.color, 0.03);
        b.box([0.178, 0.055, 0.174], [x, -h / 2 + 0.0275, z], '#304965', 0.012);
      }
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

  } else if (id === 'touring_rack') {
    b.box([w - 0.1, h - 0.28, d - 0.08], [0, 0.08, 0], '#202938', 0.055);
    for (let i = -2; i <= 2; i += 1) b.box([w - 0.06, 0.045, d - 0.04], [0, 0.08 + i * h * 0.18, 0], '#9aa7b8', 0.018);
    for (const x of [-w / 2 + 0.085, w / 2 - 0.085]) b.box([0.07, h - 0.24, d - 0.04], [x, 0.08, 0], def.accent, 0.025);
    for (const x of [-w / 2 + 0.15, w / 2 - 0.15]) for (const z of [-d / 3, d / 3]) b.cylinder(0.105, 0.08, [x, -h / 2 + 0.09, z], '#161c27', [0, 0, Math.PI / 2], 12);
    b.badge('RACK', '#e9f4ff', '#1c3754', 0.82, 0.31, [0, h * 0.3, d / 2 - 0.005]);
  } else if (id === 'led_dolly') {
    b.box([w - 0.1, 0.1, d - 0.12], [0, -h / 2 + 0.19, 0], '#263852', 0.045);
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 2; j += 1) {
      const x = (-w / 2 + 0.27) + i * (w - 0.4) / 3;
      const y = -h / 2 + 0.39 + j * 0.43;
      b.box([0.36, 0.4, 0.08], [x, y, 0.02], '#102b44', 0.018);
      b.box([0.32, 0.35, 0.018], [x, y, 0.068], '#69d7f6', 0.006);
      b.box([0.04, 0.43, 0.11], [x - 0.2, y, 0.01], '#4c617c', 0.012);
    }
    for (const x of [-w / 2 + 0.17, w / 2 - 0.17]) for (const z of [-d / 3, d / 3]) b.cylinder(0.09, 0.075, [x, -h / 2 + 0.075, z], '#151b25', [0, 0, Math.PI / 2], 12);
    b.box([w - 0.08, 0.045, 0.055], [0, -h / 2 + 0.145, d / 2 - 0.03], def.accent, 0.012);
    b.badge('LED ×8', '#e7fbff', '#123d5c', 0.86, 0.28, [0, -h / 2 + 0.145, d / 2 + 0.012]);

  } else if (id === 'base_plate_dolly') {
    // Galvanised four-wheel dolly carrying four separate flat black base plates.
    const silver = '#aab8ca';
    const silverHi = '#d7e0ec';
    const railY = -h / 2 + 0.28;
    b.box([w * 0.92, 0.10, d * 0.76], [0, railY, 0], silverHi, 0.035);
    b.box([w * 0.88, 0.035, d * 0.72], [0, railY + 0.07, 0], '#8797ab', 0.02);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * (w / 2 - 0.19);
      const z = sz * (d / 2 - 0.16);
      b.box([0.07, h * 0.69, 0.07], [x, railY + h * 0.32, z], silver, 0.018);
      // Blue swivel castor with a steel fork.
      b.cylinder(0.135, 0.09, [x, -h / 2 + 0.145, z], '#3157c4', [0, 0, Math.PI / 2], 14);
      b.box([0.08, 0.15, 0.18], [x, -h / 2 + 0.25, z], '#aab7c8', 0.02);
      b.box([0.07, 0.065, 0.07], [x, railY - 0.02, z], '#d1dbe7', 0.016);
    }
    for (const sz of [-1, 1]) {
      const z = sz * (d / 2 - 0.16);
      for (const y of [railY + h * 0.32, railY + h * 0.62]) b.box([w - 0.3, 0.07, 0.06], [0, y, z], silverHi, 0.018);
    }
    for (const sx of [-1, 1]) b.box([0.065, 0.065, d - 0.28], [sx * (w / 2 - 0.19), railY + h * 0.32, 0], silverHi, 0.018);
    // Four plates stay separate in the supplied GLB; the in-game cargo preview
    // draws the same stack as four distinct black slabs inside the silver cage.
    for (let i = 0; i < 4; i += 1) {
      const z = -0.215 + i * 0.085;
      b.box([w * 0.64, h * 0.55, 0.062], [0, -h / 2 + 1.02, z], '#11141d', 0.022);
      b.box([w * 0.52, 0.04, 0.01], [0, -h / 2 + 1.28, z + 0.034], '#1f2530', 0.006);
      b.box([w * 0.16, 0.06, 0.014], [0, -h / 2 + 0.96, z + 0.034], '#05070b', 0.018);
    }
    b.box([w * 0.66, 0.055, 0.075], [0, h / 2 - 0.2, d / 2 - 0.14], silverHi, 0.02);
    b.badge('PLATES ×4', '#e9f4ff', '#18365c', 0.82, 0.27, [0, railY + 0.02, d / 2 + 0.011]);

  } else if (id === 'cargo-pipe-drape-pole-case') {
    flightCase(b, w, h, d, def.color, def.accent, { badge: 'POLES ×3', castors: true });
  } else if (id === 'cargo-pipe-drape-bag') {
    b.addGeometry(new THREE.CapsuleGeometry(Math.min(h, d) * 0.34, w * 0.55, 8, 16), def.color, [0, 0, 0], [0, 0, Math.PI / 2]);
    for (const sx of [-1, 1]) b.box([0.13, h * 0.45, 0.08], [sx * w * 0.22, h * 0.25, 0], '#263140', 0.05);
    b.badge('DRAPE', '#e4efff', '#263750', 0.72, 0.24, [0, 0.02, d / 2 + 0.005]);
  } else if (id === 'cargo-pipe-drape-base-trolley') {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cylinder(0.11, 0.12, [sx * (w / 2 - 0.22), -h / 2 + 0.12, sz * (d / 2 - 0.2)], '#263a55', [0, 0, Math.PI / 2], 12);
    b.box([w * 0.8, 0.14, d * 0.72], [0, -h / 2 + 0.37, 0], def.color, 0.05);
    b.box([w * 0.66, 0.16, d * 0.58], [0, -h / 2 + 0.53, 0], '#222a37', 0.04);
    for (const sx of [-1, 1]) b.box([0.07, h * 0.62, 0.07], [sx * w * 0.32, -h / 2 + 0.65, -d * 0.35], def.accent, 0.02);
    b.box([w * 0.64, 0.12, 0.12], [0, h * 0.09, -d * 0.32], '#24334d', 0.04);
    b.badge('2 BASES', '#e9f4ff', '#24334d', 0.82, 0.25, [0, -h / 2 + 0.5, d * 0.295]);
  } else {
    // Unknown equipment should still look like a bright labelled case rather than a grey cube.
    flightCase(b, w, h, d, def.color, def.accent, { badge: def.short.slice(0, 8).toUpperCase() });
  }

  return b.build(`equipment-${def.id}`);
}

/** Packed carrier made from the same original pallet and cable-ramp assets that
 * the individual cargo uses. All coordinates are game-cell units. */
export function buildCableRampPalletModel():THREE.Group{
 const root=new THREE.Group();root.name='equipment-cable-ramp-pallet';
 const bottom=-equipmentDef('cable-ramp-pallet').dims[1]/2;
 const place=(g:THREE.Group,x:number,y:number,z:number,sx:number,sy:number,sz:number,yaw=0)=>{
  const copy=g.clone(true);copy.scale.set(sx,sy,sz);copy.rotation.y=yaw;copy.updateMatrixWorld(true);
  const b=new THREE.Box3().setFromObject(copy),c=b.getCenter(new THREE.Vector3());
  copy.position.set(x-c.x,y-b.min.y,z-c.z);copy.updateMatrixWorld(true);root.add(copy);
  return new THREE.Box3().setFromObject(copy).max.y;
 };
 const legacyPallet=new ModelBuilder();pallet(legacyPallet,...[3,1,2] as [number,number,number]);
 const palletModel=legacyPallet.build('equipment-pallet'),palletBounds=new THREE.Box3().setFromObject(palletModel),palletH=palletBounds.max.y-palletBounds.min.y;
 let deck=place(palletModel,0,bottom,0,1,.31/palletH,1);
 const ramp=buildEquipmentModel('cable_ramp');
 // Two side-by-side packs, each with four distinct original ramp sections.
 for(let layer=0;layer<4;layer++){
  let top=deck;
  for(const z of [-.465,.465])top=Math.max(top,place(ramp,0,deck,z,.96,1,.96,Math.PI/2));
  deck=top+.006;
 }
 const b=new ModelBuilder();
 for(const x of [-.89,.89]){
  b.box([.055,.025,1.90],[x,deck+.009,0],'#275e80',.005);
  for(const side of [-1,1])b.box([.055,deck-bottom-.10,.025],[x,(deck+bottom+.10)/2,side*.932],'#275e80',.005);
  b.box([.085,.032,.14],[x,deck+.022,.55],'#bac0c2',.006);
 }
 root.add(b.build('cable-ramp-pallet-straps'));
 return root;
}

function handoverCargoModel(typeId: string): THREE.Group | null {
  if (!KIT_CARGO_MODEL_IDS.includes(typeId as (typeof KIT_CARGO_MODEL_IDS)[number])) return null;
  // The lazy Blueprint kit loader publishes its templates here. Cargo GLBs are
  // authored in metres with a ground-centre pivot; the cargo world is in
  // 0.5 m grid cells, so the clone is simply doubled and kept on its pivot.
  const templates = (globalThis as any).__loadoutKitModels as Map<string, THREE.Group> | undefined;
  const source = templates?.get(typeId);
  if (!source) return null;
  const original=source.clone(true);
  original.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(original),size=bounds.getSize(new THREE.Vector3()),centre=bounds.getCenter(new THREE.Vector3());
  original.position.sub(centre);
  const dimensions=equipmentDef(typeId).dims;
  const scale=Math.min(2,dimensions[0]/Math.max(.001,size.x),dimensions[1]/Math.max(.001,size.y),dimensions[2]/Math.max(.001,size.z));
  const copy=new THREE.Group();copy.add(original);original.scale.multiplyScalar(scale);original.position.multiplyScalar(scale);
  if(typeId==='cable-ramp-pallet'||PALLET_IDS.includes(typeId as PalletVariant))original.position.y-=(dimensions[1]-size.y*scale)/2;
  copy.name = `equipment-${typeId}`;
  copy.traverse((child) => { if ((child as THREE.Mesh).isMesh) { child.castShadow = true; child.receiveShadow = true; child.frustumCulled = false; } });
  return copy;
}

export function buildEquipmentModel(typeId: string, detail = false): THREE.Group {
  const handover = handoverCargoModel(typeId);
  if (handover) { handover.userData.typeId = typeId; handover.userData.isEquipmentPrototype = true; return handover; }
  const crewDetail = detail && (previewDeckHeight(typeId) !== undefined || ['moving_head_case', 'lighting_case', 'cable_trunk', 'flight_small', 'flight_medium', 'flight_large', 'flight_wheeled'].includes(typeId));
  const key = crewDetail ? `${typeId}:crew-detail` : typeId;
  const cached = prototypes.get(key);
  if (cached) return cached;
  const def = equipmentDef(typeId);
  const group = typeId==='cable-ramp-pallet'?buildCableRampPalletModel():PALLET_IDS.includes(typeId as PalletVariant)?buildPalletArt(typeId as PalletVariant).clone(true):buildFor(def, crewDetail);
  if(PALLET_IDS.includes(typeId as PalletVariant))group.position.y=-def.dims[1]/2+new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3()).y/2;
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

export type HerasCrewInventoryId='heras_fence'|'fence_foot';
export type HerasCrewInventoryContact={
 assetId:HerasCrewInventoryId;source:'native-equipment-model';gripHeight:number;gripHalfSpan:number;
 posts:readonly [number,number,number][];sockets:readonly [number,number,number][];
 width:number;height:number;depth:number;socketRadius:number;socketDepth:number;
};
/** The standalone inventory panel's outer upright positions, at the game job
 * width. The native source dimensions are cargo cells, not real measurement. */
export function herasInventoryPostOffset(width:number){
 const [w]=equipmentDef('heras_fence').dims;
 return (w/2-HERAS_NATIVE_POST_INSET)*width/(w-2*HERAS_NATIVE_POST_INSET+HERAS_NATIVE_FRAME);
}
/** Owned standalone inventory scene variant. No change to the canonical
 * loading prototypes or thumbnails: use the existing source renderer,
 * native palette and hardware, not a second anonymous training shape. */
export function buildHerasCrewInventory(id:HerasCrewInventoryId,options:{width:number;height:number;depth?:number;socketSpread?:number}):THREE.Group{
 const def=equipmentDef(id),[w,h,d]=def.dims,b=new ModelBuilder();
 const depth=options.depth??.30,spread=options.socketSpread??.082;
 const crewSockets:readonly FenceSocket[]=id==='fence_foot'?[{x:-.365,z:0},{x:.365,z:0},{x:0,z:-spread*(d-.104)/depth},{x:0,z:spread*(d-.104)/depth}]:[];
 if(id==='heras_fence')herasFence(b,w,h,def.accent,true);else rubberFenceFoot(b,w,h,d,def.accent,crewSockets);
 const native=b.build('Native inventory · '+def.name,EQUIPMENT_MATERIAL.clone()),bounds=new THREE.Box3().setFromObject(native),size=bounds.getSize(new THREE.Vector3()),centre=bounds.getCenter(new THREE.Vector3());
 const sx=options.width/size.x,sy=options.height/size.y,sz=id==='fence_foot'?depth/size.z:sx;
 native.scale.set(sx,sy,sz);native.position.set(-centre.x*sx,-bounds.min.y*sy,-centre.z*sz);
 const root=new THREE.Group();root.name='Inventory · '+id;root.add(native);root.userData.typeId=id;root.userData.ownedTrainingArt=true;
 const local=(x:number,y:number,z:number):[number,number,number]=>[(x-centre.x)*sx,(y-bounds.min.y)*sy,(z-centre.z)*sz];
 const postX=w/2-HERAS_NATIVE_POST_INSET,slotTop=-h/2+.40;
 const contact:HerasCrewInventoryContact={assetId:id,source:'native-equipment-model',gripHeight:id==='heras_fence'?.94:local(0,slotTop,0)[1],gripHalfSpan:id==='heras_fence'?2*(w-.16)/HERAS_CREW_COLUMNS*sx:.23,
   posts:id==='heras_fence'?[local(-postX,bounds.min.y,0),local(postX,bounds.min.y,0)]:[],
   sockets:id==='fence_foot'?crewSockets.map(p=>local(p.x,slotTop,p.z)):[],
   width:size.x*sx,height:size.y*sy,depth:size.z*sz,socketRadius:id==='fence_foot'?FENCE_SOCKET_RADIUS*Math.min(sx,sz):0,socketDepth:id==='fence_foot'?(.40-.081)*sy:0};
 root.userData.herasInventoryContact=contact;return root;
}

/** Small side-on render source for menu cards and manifest chips. */
export function equipmentSnapshotGroup(typeId: string): THREE.Group {
  return instantiateEquipment(typeId);
}

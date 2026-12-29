import * as THREE from 'three';
import { makeMojoCrew } from '../barrier/mojo-crew-actor';
import type { CrowdFigure } from '../barrier/pit-audience';
import { CrewSkin, readCrewTemplate, type CrewActor, type CrewTemplate } from './crew-skin';
import { STRIDES } from './jim-gait';
import { dressJim, jimStudio } from './jim-skin';
import { jimSkyTexture } from './jim-sky';
import { colourOf, plainRecipe, type Recipe } from './people-recipe';

/**
 * Background people, put together from a recipe (people-recipe.ts) and one file of parts (scripts/crew-builder makes it).
 * `personTemplate` gives a full person to wear over a working figure through CrewSkin, with its walk, arms and legs.
 * `CrowdPeople` gives many light ones with the same calls as CrowdFigures: one draw for each different person.
 */
export type Level = 'near' | 'far';
type Numbers = Int16Array | Int8Array | Uint8Array | Uint16Array | Float32Array;
interface Bone { name: string; parent: number; turn: [number, number, number, number]; at: [number, number, number] }
interface Header {
  arrays: Record<string, [string, number, number[]]>; images: Record<string, [number, number, string]>; scale: number; bones: Bone[]; clips: Record<string, [string, string][]>; kinds: string[];
  hats: Record<string, { tip: number; rim: number; room: number }>; skulls: Record<string, { mid: number[]; size: number[] }>; clothes: Record<string, { part: string; vest: boolean; coat: boolean; second: boolean; clip?: number[] }>;
}
export interface Picture { width: number; height: number; data: Uint8ClampedArray | Uint8Array }
const KINDS = { int16: Int16Array, int8: Int8Array, uint8: Uint8Array, uint16: Uint16Array, float32: Float32Array } as const;

/** Everything in the parts file. Numbers are read as they are; pictures are opened by `openPictures` in a browser. */
export class PeopleParts {
  readonly head: Header; private readonly base: number; readonly pictures = new Map<string, Picture>(); moves: Moves | null = null;
  constructor(private readonly file: ArrayBuffer) {
    const n = new DataView(file).getUint32(0, true); this.head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, n))) as Header; this.base = 4 + n;
  }
  has(name: string): boolean { return name in this.head.arrays; }
  numbers(name: string): Numbers { const a = this.head.arrays[name]; if (!a) throw new Error(`No part ${name}`); return new KINDS[a[0] as keyof typeof KINDS](this.file, this.base + a[1], a[2].reduce((x, y) => x * y, 1)); }
  /** Places are kept as whole numbers; this gives metres. */
  metres(name: string): Float32Array { const a = this.numbers(name), k = 1 / this.head.scale; return Float32Array.from(a, (v) => v * k); }
  async openPictures(names: string[]): Promise<void> {
    await Promise.all(names.filter((n) => !this.pictures.has(n)).map(async (n) => {
      const [at, long, ext] = this.head.images[n], map = await createImageBitmap(new Blob([new Uint8Array(this.file, this.base + at, long)], { type: ext === 'png' ? 'image/png' : 'image/jpeg' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      const cv = document.createElement('canvas'); cv.width = map.width; cv.height = map.height; const g = cv.getContext('2d', { willReadFrequently: true })!; g.drawImage(map, 0, 0); map.close(); this.pictures.set(n, g.getImageData(0, 0, cv.width, cv.height));
    }));
  }
}
export async function loadPeople(url: string): Promise<PeopleParts> { const r = await fetch(url); if (!r.ok) throw new Error(`People parts: ${r.status}`); return new PeopleParts(await r.arrayBuffer()); }

// ---- body builds: how thick each part is, and how far the shoulders and hips are set out
interface Build { chest: [number, number]; waist: [number, number]; hips: [number, number]; arm: number; leg: number; hand: number; neck: number; out: number; belly: number }
const BUILDS: Record<string, Build> = {
  slim: { chest: [0.93, 0.92], waist: [0.9, 0.88], hips: [0.94, 0.92], arm: 0.88, leg: 0.9, hand: 0.96, neck: 0.94, out: 0, belly: 0 },
  average: { chest: [1, 1], waist: [1, 1], hips: [1, 1], arm: 1, leg: 1, hand: 1, neck: 1, out: 0, belly: 0 },
  broad: { chest: [1.12, 1.1], waist: [1.06, 1.06], hips: [1.03, 1.04], arm: 1.17, leg: 1.07, hand: 1.06, neck: 1.12, out: 0.008, belly: 0 },
  stout: { chest: [1.13, 1.17], waist: [1.24, 1.3], hips: [1.15, 1.2], arm: 1.16, leg: 1.12, hand: 1.03, neck: 1.12, out: 0, belly: 0.045 },
  narrow: { chest: [0.9, 0.93], waist: [0.86, 0.88], hips: [1.03, 1.0], arm: 0.82, leg: 0.96, hand: 0.9, neck: 0.88, out: -0.004, belly: 0 },
};
export const TALL: Record<string, number> = { short: 0.905, medium: 0.965, tall: 1.02, 'very-tall': 1.075 };
const MIDDLE = -0.014, HAND = /^(hand|thumb|index|middle|ring|pinky)/;
const V = new THREE.Vector3(), W = new THREE.Vector3();

/** The frame for a build: where each joint is, and how a place tied to that joint moves with it. */
class Frame {
  readonly at: THREE.Vector3[] = []; readonly rest: THREE.Vector3[] = []; private readonly turn: THREE.Quaternion[] = []; private readonly along: THREE.Vector3[] = []; private readonly kind: string[] = []; readonly build: Build;
  constructor(readonly parts: PeopleParts, build: string) {
    const b = this.build = BUILDS[build] ?? BUILDS.average, bones = parts.head.bones, first = (i: number) => bones.findIndex((c) => c.parent === i && !/^clavicle|^thigh/.test(c.name));
    bones.forEach((n, i) => { const q = new THREE.Quaternion(...n.turn), p = new THREE.Vector3(...n.at); if (n.parent >= 0) { p.applyQuaternion(this.turn[n.parent]).add(this.rest[n.parent]); q.premultiply(this.turn[n.parent]); } this.turn.push(q); this.rest.push(p); });
    bones.forEach((n, i) => {
      const s = /L$/.test(n.name) ? 1 : /R$/.test(n.name) ? -1 : 0, stem = n.name.replace(/[LR]$/, ''), p = this.rest[i].clone(), k = first(i); this.along.push(k >= 0 ? this.rest[k].clone().sub(this.rest[i]).normalize() : V.set(0, 1, 0).clone());
      const shoulder = Math.abs(this.rest[bones.findIndex((c) => c.name === 'upper_armL')].x) * (b.chest[0] - 1) + b.out, hip = Math.abs(this.rest[bones.findIndex((c) => c.name === 'thighL')].x) * (b.hips[0] - 1) * 0.7;
      if (HAND.test(stem) || /^(upper_arm|forearm)/.test(stem)) p.x += s * shoulder; else if (stem === 'clavicle') p.x += s * shoulder * 0.4; else if (/^(thigh|shin|foot|toe)/.test(stem)) p.x += s * hip;
      if (HAND.test(stem) && stem !== 'hand') { const h = bones.findIndex((c) => c.name === `hand${s > 0 ? 'L' : 'R'}`); p.copy(this.at[h]).addScaledVector(W.copy(this.rest[i]).sub(this.rest[h]), b.hand); }
      this.at.push(p); this.kind.push(HAND.test(stem) ? 'hand' : /^(upper_arm|forearm)/.test(stem) ? 'arm' : /^(thigh|shin)/.test(stem) ? 'leg' : /^(foot|toe)/.test(stem) ? 'foot' : stem);
    });
  }
  /** Moves one place, tied to joint i, into `out`. */
  carry(i: number, x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    const b = this.build, k = this.kind[i], o = this.rest[i];
    if (k === 'arm' || k === 'leg') { const a = this.along[i]; out.set(x, y, z).sub(o); const l = out.dot(a), r = k === 'arm' ? b.arm : b.leg; return out.addScaledVector(a, -l).multiplyScalar(r).addScaledVector(a, l).add(this.at[i]); }
    if (k === 'hand') return out.set(x, y, z).sub(o).multiplyScalar(b.hand).add(this.at[i]);
    if (k === 'foot') return out.set(x, y, z).sub(o).add(this.at[i]);
    if (k === 'head' || k === 'root') return out.set(x, y, z);
    if (k === 'neck') return out.set((x - o.x) * b.neck + o.x, y, (z - o.z) * b.neck + o.z);
    // the trunk is one smooth shape from hips to shoulders, whichever joint a place belongs to
    const up = THREE.MathUtils.smoothstep(y, 0.98, 1.2), down = 1 - THREE.MathUtils.smoothstep(y, 0.8, 0.98), mid = 1 - up - down, gx = b.chest[0] * up + b.waist[0] * mid + b.hips[0] * down, gz = b.chest[1] * up + b.waist[1] * mid + b.hips[1] * down;
    const belly = b.belly * Math.exp(-(((y - 1.0) / 0.14) ** 2)) * THREE.MathUtils.smoothstep(z, 0, 0.1) * Math.max(0, 1 - (x / 0.2) ** 2);
    return out.set(x * gx, y, (z - MIDDLE) * gz + MIDDLE + belly);
  }
  bones(size: number): THREE.Bone[] {
    const made = this.parts.head.bones.map((n) => { const b = new THREE.Bone(); b.name = n.name; b.quaternion.set(...n.turn); return b; });
    this.parts.head.bones.forEach((n, i) => { if (n.parent >= 0) { made[i].position.copy(this.at[i]).sub(this.at[n.parent]).applyQuaternion(this.turn[n.parent].clone().invert()).multiplyScalar(size); made[n.parent].add(made[i]); } else made[i].position.copy(this.at[i]).multiplyScalar(size); });
    return made;
  }
}

// ---- one sheet of colour for each person: the top across the upper part, trousers and boots below, a strip at the side for plain colours
const SHEET = 1024, PLACE = { top: [0, 0, 1024, 640], bottom: [0, 640, 640, 384], boots: [640, 640, 376, 384] } as const;
const STRIP = { skin: 0.68, hair: 0.75, eye: 0.82, hat: 0.89, dark: 0.96 } as const, STRIP_U = 1020 / SHEET;
const rgb = (hex: string): THREE.Color => new THREE.Color(hex);
type Sheet = Uint8Array<ArrayBuffer>;
export interface Sheets { colour: Sheet; normal: Sheet; matter: Sheet; size: number }
const VEST: Record<string, string> = { yellow: '#dfe52c', orange: '#f0701c' };
/** Colours the clothes. Works on plain numbers, so it needs no browser. */
export function paintSheets(parts: PeopleParts, r: Recipe): Sheets {
  const colour = new Uint8Array(SHEET * SHEET * 4).fill(255), normal = new Uint8Array(SHEET * SHEET * 4), matter = new Uint8Array(SHEET * SHEET * 4).fill(255);
  for (let i = 0; i < normal.length; i += 4) { normal[i] = normal[i + 1] = 128; normal[i + 2] = normal[i + 3] = 255; matter[i + 1] = 215; matter[i + 2] = 0; }
  const top = rgb(colourOf('topColour', r.topColour)), pale = top.getHSL({ h: 0, s: 0, l: 0 }).l > 0.45, look: Record<string, [THREE.Color, number]> = {
    skin: [rgb(colourOf('skin', r.skin)), 150], cloth: [top, 222], second: [rgb(pale ? '#3a3d44' : '#dcdad3'), 222], vest: [r.vest === 'none' ? top : rgb(VEST[r.vest]), 190], tape: [r.vest === 'none' ? top.clone().multiplyScalar(0.8) : rgb('#c3c7c9'), r.vest === 'none' ? 222 : 95],
    trousers: [rgb(colourOf('trousersColour', r.trousersColour)), 222], patch: [rgb('#2c2d31'), 215], boots: [rgb(colourOf('bootsColour', r.bootsColour)), r.boots === 'wellies' ? 90 : 165], sole: [rgb('#2a2624'), 215],
  };
  const table = parts.head.kinds.map((k) => { const [c, rough] = look[k]; return { c, rough, skin: k === 'skin' ? 128 : 0 }; }), out = new THREE.Color();
  for (const [part, id] of [['top', r.top], ['bottom', r.trousers], ['boots', r.boots]] as const) {
    const shade = parts.pictures.get(`${id}_shade`), stuff = parts.pictures.get(`${id}_stuff`), bump = parts.pictures.get(`${id}_normal`); if (!shade || !stuff || !bump) continue;
    const [x0, y0, w, h] = PLACE[part], layer = r.vest !== 'none' ? 1 : 0, lut = table.map((t) => { const a = new Uint8Array(256 * 3); for (let s = 0; s < 256; s += 1) { const k = new THREE.Color().setRGB(s / 255, s / 255, s / 255, THREE.SRGBColorSpace).r * 2; out.copy(t.c).multiplyScalar(k); out.r = Math.min(1, out.r); out.g = Math.min(1, out.g); out.b = Math.min(1, out.b); out.convertLinearToSRGB(); a.set([out.r * 255, out.g * 255, out.b * 255], s * 3); } return a; });
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const from = (Math.floor((y * shade.height) / h) * shade.width + Math.floor((x * shade.width) / w)) * 4, to = ((y0 + y) * SHEET + x0 + x) * 4, k = Math.min(table.length - 1, Math.round(stuff.data[from + layer] / 16)), s = shade.data[from] * 3, l = lut[k];
      colour[to] = l[s]; colour[to + 1] = l[s + 1]; colour[to + 2] = l[s + 2]; normal[to] = bump.data[from]; normal[to + 1] = bump.data[from + 1]; normal[to + 2] = bump.data[from + 2]; matter[to + 1] = table[k].rough; matter[to + 2] = table[k].skin;
    }
  }
  for (const [k, rough, skin] of [['skin', 150, 128], ['hair', 165, 0], ['eye', 8, 0], ['hat', 120, 0], ['dark', 150, 0]] as const) { const mid = Math.round(STRIP[k] * SHEET); for (let y = mid - 34; y < mid + 34; y += 1) for (let x = 1016; x < SHEET; x += 1) { const to = (Math.min(SHEET - 1, y) * SHEET + x) * 4; matter[to + 1] = rough; matter[to + 2] = skin; } }
  return { colour, normal, matter, size: SHEET };
}
/** The same sheet at a smaller size. */
const shrink = (from: Sheet, size: number, by: number, near = false): Sheet => {
  const n = size / by, out = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) for (let c = 0; c < 4; c += 1) { let sum = 0; if (near) sum = from[((y * by + (by >> 1)) * size + x * by + (by >> 1)) * 4 + c]; else { for (let j = 0; j < by; j += 1) for (let i = 0; i < by; i += 1) sum += from[((y * by + j) * size + x * by + i) * 4 + c]; sum /= by * by; } out[(y * n + x) * 4 + c] = sum; }
  return out;
};
const asTexture = (data: Sheet, size: number, colour: boolean): THREE.DataTexture => { const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat); t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
const pictureNames = (r: Recipe): string[] => [r.top, r.trousers, r.boots].flatMap((n) => [`${n}_shade`, `${n}_normal`, `${n}_stuff`]);

// ---- the body, in one piece
/** Hats over hair: nothing above the band may come outside the hat. */
function underHat(p: Float32Array, hat: { tip: number; rim: number; room: number }, skull: { mid: number[]; size: number[] }): void {
  const a = THREE.MathUtils.degToRad(hat.tip), c = Math.cos(a), s = Math.sin(a), [mx, my, mz] = skull.mid, [sx, sy, sz] = skull.size;
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i] - mx, dy = p[i + 1] - my, dz = p[i + 2] - mz, y = dy * c + dz * s, z = -dy * s + dz * c, u = x / sx, v = y / sy, w = z / sz, k = THREE.MathUtils.smoothstep(v, hat.rim - 0.42, hat.rim - 0.06); if (k <= 0) continue;
    const far = (Math.abs(u) ** 2.25 + Math.max(0, v) ** 2.25 + Math.abs(w) ** 2.25) ** (1 / 2.25); if (far <= hat.room) continue;
    const f = 1 + (hat.room / far - 1) * k, x2 = x * f, y2 = v > 0 ? y * f : y, z2 = z * f; p[i] = mx + x2; p[i + 1] = my + y2 * c - z2 * s; p[i + 2] = mz + y2 * s + z2 * c;
  }
}
/** Two thumbnails of a radio: a full one and a plain one. */
function radioShape(level: Level): THREE.BufferGeometry[] {
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
  return level === 'near' ? [box(0.05, 0.1, 0.028, 0, 0, 0.012), box(0.034, 0.028, 0.004, 0, 0.022, 0.028), box(0.03, 0.03, 0.004, 0, -0.022, 0.028), new THREE.CylinderGeometry(0.0045, 0.0062, 0.09, 8).translate(-0.015, 0.09, 0.01) as THREE.BufferGeometry, new THREE.CylinderGeometry(0.0055, 0.0055, 0.014, 8).translate(0.012, 0.055, 0.01) as THREE.BufferGeometry] : [box(0.05, 0.1, 0.028, 0, 0, 0.012), box(0.011, 0.09, 0.011, -0.015, 0.09, 0.01)];
}
const mixed = (a: THREE.Color, b: THREE.Color, k: number, out: THREE.Color): THREE.Color => out.copy(a).lerp(b, k);

/** A whole person as one shape. `size` is how tall they are; a crowd keeps 1 and makes them taller by placing them bigger. */
export function personGeometry(parts: PeopleParts, r: Recipe, level: Level, size = 1, frame = new Frame(parts, r.build)): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], U: number[] = [], C: number[] = [], J: number[] = [], K: number[] = [], T: number[] = [], shut = new Map<number, [number, number, number]>(), names = parts.head.bones.map((b) => b.name), chest = names.indexOf('chest'), neck = names.indexOf('neck'), head = names.indexOf('head'), spot = new THREE.Vector3(), sum = new THREE.Vector3(), tone = new THREE.Color();
  const place = (x: number, y: number, z: number, j: ArrayLike<number>, w: ArrayLike<number>, o: number): THREE.Vector3 => { sum.set(0, 0, 0); let all = 0; for (let k = 0; k < 4; k += 1) { const by = w[o + k]; if (by) { sum.addScaledVector(frame.carry(j[o + k], x, y, z, spot), by); all += by; } } return sum.divideScalar(all || 1); };
  /** Lays in one part. Colour and place on the sheet are asked for point by point. */
  const add = (p: Float32Array, n: ArrayLike<number>, t: ArrayLike<number>, j: ArrayLike<number>, w: ArrayLike<number>, look: (i: number) => THREE.Color, uv: (i: number) => readonly [number, number], closed?: Float32Array) => {
    const from = P.length / 3, count = p.length / 3;
    for (let i = 0; i < count; i += 1) {
      const q = place(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], j, w, i * 4); P.push(q.x * size, q.y * size, q.z * size); N.push(n[i * 3] / 127, n[i * 3 + 1] / 127, n[i * 3 + 2] / 127); const c = look(i); C.push(c.r, c.g, c.b); U.push(...uv(i)); for (let k = 0; k < 4; k += 1) { J.push(j[i * 4 + k]); K.push(w[i * 4 + k] / 255); }
      if (closed) { const s = place(closed[i * 3], closed[i * 3 + 1], closed[i * 3 + 2], j, w, i * 4); shut.set(from + i, [s.x * size, s.y * size, s.z * size]); }
    }
    for (let i = 0; i < t.length; i += 1) T.push(from + t[i]);
  };
  const white = new THREE.Color(1, 1, 1), strip = (k: keyof typeof STRIP) => [STRIP_U, STRIP[k]] as const;
  // clothes
  for (const [part, id] of [['top', r.top], ['bottom', r.trousers], ['boots', r.boots]] as const) {
    const n = `${id}_${level}`, uv = parts.numbers(`${n}_UV`), [x0, y0, w, h] = PLACE[part], p = parts.metres(`${n}_P`), wt = parts.numbers(`${n}_W`), jt = parts.numbers(`${n}_J`);
    if (part === 'bottom' && r.boots === 'wellies') tuck(p);
    add(p, parts.numbers(`${n}_N`), parts.numbers(`${n}_T`), jt, wt, () => white, (i) => [(x0 + (uv[i * 2] / 16383) * w) / SHEET, (y0 + (uv[i * 2 + 1] / 16383) * h) / SHEET]);
  }
  // head: skin, warmer where blood shows, with lips, scalp and beard
  const three = (w: Numbers, count: number): [Uint8Array, Uint8Array] => { const a = new Uint8Array(count * 4), b = new Uint8Array(count * 4); for (let i = 0; i < count; i += 1) { a.set([chest, neck, head, 0], i * 4); b.set([w[i * 3], w[i * 3 + 1], w[i * 3 + 2], 0], i * 4); } return [a, b]; };
  const allHead = (count: number): [Uint8Array, Uint8Array] => { const a = new Uint8Array(count * 4), b = new Uint8Array(count * 4); for (let i = 0; i < count; i += 1) { a[i * 4] = head; b[i * 4] = 255; } return [a, b]; };
  const skin = rgb(colourOf('skin', r.skin)), hair = rgb(colourOf('hairColour', r.hairColour)), dark = skin.r < 0.35, red = skin.clone().multiply(new THREE.Color(1.12, 0.74, 0.68)), mouth = skin.clone().multiply(dark ? new THREE.Color(1.0, 0.62, 0.62) : new THREE.Color(0.86, 0.5, 0.48)), under = hair.clone().multiplyScalar(0.7).lerp(skin, 0.12), rough = hair.clone().lerp(skin, 0.45);
  const styled = !['bald', 'shaved'].includes(r.hair), cover = r.hair === 'bald' ? null : parts.numbers(`cover_${level}_${styled ? r.hair : 'side'}`), hp = parts.metres(`head_${level}_P_${r.face}`), paint = parts.numbers(`head_${level}_paint`), [hj, hw] = three(parts.numbers(`head_${level}_W`), hp.length / 3), bristle = r.beard === 'short' ? 0.86 : r.beard === 'stubble' ? 0.3 : 0;
  add(hp, parts.numbers(`head_${level}_N_${r.face}`), parts.numbers(`head_${level}_T`), hj, hw, (i) => {
    const shade = 0.55 + 0.45 * (paint[i * 4] / 255); mixed(skin, red, (paint[i * 4 + 1] / 255) * 0.5, tone).lerp(mouth, (paint[i * 4 + 2] / 255) * (level === 'near' ? 0.85 : 0.5)); if (bristle) tone.lerp(r.beard === 'short' ? under : rough, (paint[i * 4 + 3] / 255) * bristle); if (cover) tone.lerp(styled ? under : rough, (cover[i] / 255) * (styled ? 1 : 0.62)); return tone.multiplyScalar(shade);
  }, () => strip('skin'));
  // eyes, brows, lashes, mouth
  const kinds = parts.numbers(`feat_${level}_C`), light = parts.numbers(`feat_${level}_shade`), fp = parts.metres(`feat_${level}_P_${r.face}`), [fj, fw] = allHead(fp.length / 3), iris = rgb(colourOf('eyes', r.eyes)), brow = hair.clone().multiplyScalar(0.62).lerp(skin, r.hairColour === 'white' || r.hairColour === 'fair' ? 0.3 : 0.06), lash = new THREE.Color(0.022, 0.014, 0.012), line = mouth.clone().multiplyScalar(0.3), eyeWhite = new THREE.Color(0.8, 0.79, 0.76), ink = new THREE.Color(0.006, 0.005, 0.005), glint = new THREE.Color(1.6, 1.6, 1.6);
  add(fp, parts.numbers(`feat_${level}_N_${r.face}`), parts.numbers(`feat_${level}_T_${r.face}`), fj, fw, (i) => { const k = kinds[i], s = light[i] / 255; return k === 4 ? tone.copy(eyeWhite).multiplyScalar(s) : k === 5 ? tone.copy(iris).multiplyScalar(0.7 + s) : k === 7 ? tone.copy(iris).multiplyScalar(0.16) : k === 6 ? ink : k === 8 ? glint : k === 3 ? lash : k === 9 ? line : brow; }, (i) => strip(kinds[i] >= 4 && kinds[i] <= 8 ? 'eye' : 'hair'), level === 'near' ? parts.metres(`feat_near_S_${r.face}`) : undefined);
  if (styled) {
    const p = parts.metres(`hair_${level}_P_${r.hair}_${r.face}`), s = parts.numbers(`hair_${level}_shade_${r.hair}`), [j, w] = three(parts.numbers(`hair_${level}_W_${r.hair}`), p.length / 3); if (r.hat !== 'none') underHat(p, parts.head.hats[r.hat], parts.head.skulls[r.face]);
    add(p, parts.numbers(`hair_${level}_N_${r.hair}`), parts.numbers(`hair_${level}_T_${r.hair}`), j, w, (i) => tone.copy(hair).multiplyScalar(0.35 + 0.75 * (s[i] / 255)), () => strip('hair'));
  }
  const kit = (n: string, main: THREE.Color) => { const p = parts.metres(`${n}_P_${r.face}`), c = parts.numbers(`${n}_C`), s = parts.numbers(`${n}_shade`), [j, w] = allHead(p.length / 3), black = rgb('#1f2024'), grey = rgb('#55585f'); add(p, parts.numbers(`${n}_N_${r.face}`), parts.numbers(`${n}_T`), j, w, (i) => tone.copy(c[i] === 0 ? main : c[i] === 1 ? black : grey).multiplyScalar(s[i] / 255), (i) => strip(c[i] === 0 ? (r.hat === 'hardhat' ? 'hat' : 'hair') : 'dark')); };
  if (r.hat !== 'none') kit(`${r.hat}_${level}`, rgb(colourOf('hatColour', r.hatColour)));
  if (r.headset === 'yes') kit(`headset${r.hat === 'none' ? '' : 'hat'}_${level}`, white);
  if (r.radio === 'yes') {
    const [x, y, z, nx, ny, nz] = parts.head.clothes[r.top].clip!, turn = new THREE.Quaternion().setFromUnitVectors(V.set(0, 0, 1), W.set(nx * 0.5, ny * 0.3, nz).normalize()), at = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), turn, new THREE.Vector3(1, 1, 1));
    radioShape(level).forEach((g, k) => { g.applyMatrix4(at); const n = g.getAttribute('normal').array, p = g.getAttribute('position').array as Float32Array, count = p.length / 3, j = new Uint8Array(count * 4), w = new Uint8Array(count * 4); for (let i = 0; i < count; i += 1) { j[i * 4] = chest; w[i * 4] = 255; } add(p, Float32Array.from(n, (v) => v * 127), g.index!.array, j, w, () => tone.set(k === 1 || k === 4 ? '#5c6068' : '#1c1d21'), () => strip('dark')); g.dispose(); });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(J), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(K), 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(T), 1));
  if (shut.size) { const m = new Float32Array(P.length); for (const [i, s] of shut) for (let k = 0; k < 3; k += 1) m[i * 3 + k] = s[k] - P[i * 3 + k]; g.morphAttributes.position = [new THREE.BufferAttribute(m, 3)]; g.morphTargetsRelative = true; }
  return g;
}
/** Trousers inside wellies: the legs drawn in below the knee. */
function tuck(p: Float32Array): void {
  for (let i = 0; i < p.length; i += 3) { const y = p[i + 1], k = 1 - THREE.MathUtils.smoothstep(y, 0.27, 0.36); if (k <= 0) continue; const side = Math.sign(p[i]) || 1, cx = side * 0.107, cz = -0.035, x = p[i] - cx, z = p[i + 2] - cz, far = Math.hypot(x, z), f = Math.min(1, 0.038 / Math.max(far, 1e-5)); p[i] = cx + x * (1 + (f - 1) * k); p[i + 2] = cz + z * (1 + (f - 1) * k); }
}

/** The same colours and light rules as the finished crew. */
function personMaterial(sheets: Sheets, level: Level): THREE.MeshStandardMaterial {
  const by = level === 'near' ? 1 : 4, n = sheets.size / by, matter = asTexture(level === 'near' ? sheets.matter : shrink(sheets.matter, sheets.size, by, true), n, false), m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, map: asTexture(by === 1 ? sheets.colour : shrink(sheets.colour, sheets.size, by), n, true), roughnessMap: matter, metalnessMap: matter });
  matter.generateMipmaps = false; matter.minFilter = THREE.LinearFilter; if (level === 'near') { m.normalMap = asTexture(sheets.normal, n, false); m.normalScale.set(0.9, 0.9); }
  m.name = `Person_${level}`; m.userData.live = {}; return m;
}
const clipsFor = (parts: PeopleParts, frame: Frame, size: number): THREE.AnimationClip[] => Object.entries(parts.head.clips).map(([name, tracks]) => new THREE.AnimationClip(name, -1, tracks.map(([bone, path], i) => {
  const t = Float32Array.from(parts.numbers(`clip_${name}_${i}_t`)), raw = parts.numbers(`clip_${name}_${i}_v`);
  if (path === 'rotation') return new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, t, Float32Array.from(raw, (v) => v / 32767));
  const at = parts.head.bones.findIndex((b) => b.name === bone), root = parts.head.bones[at], move = new THREE.Vector3(); // only the hips really travel; any other joint keeps the place its build gives it
  if (root.name !== 'hips') { frame.bones(size)[at].getWorldPosition(move); const own = frame.bones(size)[at].position; return new THREE.VectorKeyframeTrack(`${bone}.position`, [0], own.toArray()); }
  return new THREE.VectorKeyframeTrack(`${bone}.position`, t, Float32Array.from(raw, (v) => v * size));
})));

/** Somebody to wear over a working figure: `new CrewSkin(actor, await personTemplate(parts, recipe))`. The lighter body comes with it for far away. */
export async function personTemplate(parts: PeopleParts, r: Recipe): Promise<CrewTemplate & { free(): void }> { await parts.openPictures(pictureNames(r)); return makeTemplate(parts, r); }
export function makeTemplate(parts: PeopleParts, r: Recipe): CrewTemplate & { free(): void } {
  const frame = new Frame(parts, r.build), size = TALL[r.height] ?? 1, scene = new THREE.Group(), bones = frame.bones(size), sheets = paintSheets(parts, r), made: THREE.SkinnedMesh[] = []; scene.add(bones[0]); scene.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(bones);
  for (const level of ['near', 'far'] as const) { const m = new THREE.SkinnedMesh(personGeometry(parts, r, level, size, frame), personMaterial(sheets, level)); m.name = level === 'near' ? 'Person_Body' : 'Person_Far'; if (level === 'near') { m.updateMorphTargets(); m.morphTargetDictionary = { blink: 0 }; m.morphTargetInfluences = [0]; } m.bind(skeleton, new THREE.Matrix4()); scene.add(m); made.push(m); }
  if (r.build === 'stout') scene.userData.armsIn = 0.02; else if (r.build === 'broad') scene.userData.armsIn = 0.1; if (r.top === 'puffer' || r.top === 'coat') scene.userData.armsIn = Math.min((scene.userData.armsIn as number | undefined) ?? 0.17, 0.08);
  const t = readCrewTemplate({ scene, animations: clipsFor(parts, frame, size) });
  return { ...t, free() { for (const m of made) { m.geometry.dispose(); const s = m.material as THREE.MeshStandardMaterial; s.map?.dispose(); s.normalMap?.dispose(); s.roughnessMap?.dispose(); s.dispose(); } skeleton.dispose(); } };
}

// ---- crowds
/** Standing, walking and cheering, recorded once from a full person so a crowd moves as the crew do. A row for each moment, three points for each joint. */
interface Moves { texture: THREE.DataTexture; idle: [number, number]; walk: [number, number]; clap: [number, number]; wave: [number, number]; both: [number, number] }
/** Metres for one full cycle of steps, both feet: what CrowdFigure.phase means (2 pi each). */
export const CROWD_CYCLE = (2 * Math.PI) / 5.3;
export function recordMoves(parts: PeopleParts): Moves {
  if (parts.moves) return parts.moves;
  const crew = makeMojoCrew('crew', 1), actor = crew.actors[0], r = plainRecipe(), frame = new Frame(parts, 'average'), scene = new THREE.Group(), bones = frame.bones(1); scene.add(bones[0]); scene.updateMatrixWorld(true);
  const blank = new THREE.MeshStandardMaterial(), body = new THREE.SkinnedMesh(personGeometry(parts, r, 'near', 1, frame), blank); body.name = 'Person_Body'; body.bind(new THREE.Skeleton(bones), new THREE.Matrix4()); scene.add(body); const skin = new CrewSkin(actor, readCrewTemplate({ scene, animations: clipsFor(parts, frame, 1) }));
  const loose = skin as unknown as { lookWait: number; lookYaw: number; lookGoal: number }; loose.lookWait = 1e9; loose.lookYaw = loose.lookGoal = 0;
  let mesh: THREE.SkinnedMesh | null = null; skin.root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) mesh = o; }); const own = (mesh as unknown as THREE.SkinnedMesh).skeleton, rows: Float32Array[] = [], m = new THREE.Matrix4(), back = new THREE.Matrix4();
  const keep = () => { actor.root.updateWorldMatrix(true, true); back.copy(actor.root.matrixWorld).invert(); const row = new Float32Array(own.bones.length * 12); own.bones.forEach((b, i) => { m.multiplyMatrices(b.matrixWorld, own.boneInverses[i]).premultiply(back); const e = m.elements; for (let k = 0; k < 3; k += 1) row.set([e[k], e[k + 4], e[k + 8], e[k + 12]], i * 12 + k * 4); }); rows.push(row); };
  let dt = 1 / 60; const record = (frames: number, each: number, warm: number, act: (i: number) => void): [number, number] => { const start = rows.length; let n = 0; for (let i = 0; i < warm; i += 1) { act(n); n += 1; skin.update(dt); } for (let f = 0; f < frames; f += 1) { keep(); for (let i = 0; i < each; i += 1) { act(n); n += 1; skin.update(dt); } } return [start, frames]; };
  const idle = record(40, 4, 60, () => actor.pose(0, false, 0, 0)); seal(rows, idle, 8);
  // whole cycles only: as many frames as one walk clip, at the speed whose steps match the crowd's own
  const speed = (CROWD_CYCLE / 2 - 0.27) / 0.23, steps = 80, step = CROWD_CYCLE / steps; let phase = 0; actor.root.position.set(0, 0, 0); dt = step / speed;
  const walk = record((steps * STRIDES) / 2, 2, steps * STRIDES * 2, () => { actor.root.position.z += step; phase += step * 5.3; actor.pose(phase, true, 0, 0); }); dt = 1 / 60;
  actor.root.position.set(0, 0, 0); const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), beat = (i: number, long: number) => Math.sin((i / long) * Math.PI * 2);
  const clap = record(16, 2, 128, (i) => { const x = 0.05 + 0.1 * (0.5 + 0.5 * beat(i, 32)); actor.pose(0, false, 0, 1, 1.75, { hands: [at(-x, 1.78, 0.2), at(x, 1.78, 0.2)], clap: 1 }); });
  const wave = record(24, 2, 144, (i) => { const x = -0.3 - 0.1 * beat(i, 48); actor.pose(0, false, 0, 1, 1.75, { hands: [at(x, 1.84, 0.16), at(x, 1.84, 0.16)], one: true }); });
  const both = record(24, 2, 144, (i) => { const x = 0.05 * beat(i, 48); actor.pose(0, false, 0, 1, 1.75, { hands: [at(-0.34 + x, 1.8, 0.16), at(0.34 + x, 1.8, 0.16)] }); });
  const wide = own.bones.length * 3, data = new Float32Array(wide * 4 * rows.length); rows.forEach((row, i) => data.set(row, i * wide * 4)); const texture = new THREE.DataTexture(data, wide, rows.length, THREE.RGBAFormat, THREE.FloatType); texture.needsUpdate = true;
  skin.dispose(); body.geometry.dispose(); blank.dispose(); crew.dispose(); return (parts.moves = { texture, idle, walk, clap, wave, both });
}
/** Eases the end of a loop into its start, so nobody jumps. */
function seal(rows: Float32Array[], [start, count]: [number, number], over: number): void { for (let i = 0; i < over; i += 1) { const k = (i + 1) / (over + 1), row = rows[start + count - over + i], first = rows[start]; for (let j = 0; j < row.length; j += 1) row[j] += (first[j] - row[j]) * k * k * (3 - 2 * k); } }

const SKINNED = `attribute vec4 skinIndex; attribute vec4 skinWeight; attribute vec4 crowdA; attribute vec4 crowdB; uniform highp sampler2D crowdMoves;
mat4 crowdRow(int bone, float row) { int y = int(row + 0.5), x = bone * 3; vec4 a = texelFetch(crowdMoves, ivec2(x, y), 0), b = texelFetch(crowdMoves, ivec2(x + 1, y), 0), c = texelFetch(crowdMoves, ivec2(x + 2, y), 0); return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0); }
mat4 crowdBone(int bone) { mat4 m = crowdRow(bone, crowdA.x) * (1.0 - crowdA.z) + crowdRow(bone, crowdA.y) * crowdA.z; if (crowdA.w > 0.001) m = m * (1.0 - crowdA.w) + (crowdRow(bone, crowdB.x) * (1.0 - crowdB.z) + crowdRow(bone, crowdB.y) * crowdB.z) * crowdA.w; return m; }
mat4 crowdSkin() { mat4 m = crowdBone(int(skinIndex.x)) * skinWeight.x; if (skinWeight.y > 0.0) m += crowdBone(int(skinIndex.y)) * skinWeight.y; if (skinWeight.z > 0.0) m += crowdBone(int(skinIndex.z)) * skinWeight.z; if (skinWeight.w > 0.0) m += crowdBone(int(skinIndex.w)) * skinWeight.w; return m; }`;
function crowdShader(m: THREE.Material, moves: THREE.Texture, key: string): void {
  const before = m.onBeforeCompile, lit = m instanceof THREE.MeshStandardMaterial; m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (shader, renderer) => { before.call(m, shader, renderer); shader.uniforms.crowdMoves = { value: moves }; let code = shader.vertexShader.replace('#include <common>', `#include <common>\n${SKINNED}`).replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed = (crowdSkin() * vec4(transformed, 1.0)).xyz;`); if (lit) code = code.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(mat3(crowdSkin()) * objectNormal);'); shader.vertexShader = code; };
}
interface Lot { mesh: THREE.InstancedMesh; a: THREE.InstancedBufferAttribute; b: THREE.InstancedBufferAttribute; tall: number }
/**
 * A crowd of recipe people, called just as CrowdFigures is: `pose` each one, then `commit`. Different recipes cost one
 * draw each; two people on the same recipe object share it. Ask for the pictures first: `await parts.openPictures(crowdPictures(list))`.
 */
export class CrowdPeople {
  readonly root = new THREE.Group(); private readonly lots: Lot[] = []; private readonly where: { lot: Lot; n: number }[] = []; private readonly moves: Moves; private readonly studio = jimStudio(); private readonly materials: THREE.MeshStandardMaterial[] = []; private readonly textures: THREE.Texture[] = []; private readonly depth: THREE.MeshDepthMaterial; private lamps: { sky: THREE.HemisphereLight | null; sun: THREE.DirectionalLight | null } | null = null;
  private readonly cheer: Float32Array; private readonly stir: Float32Array; private readonly last: Float32Array;
  constructor(count: number, look: (i: number) => Recipe, readonly parts: PeopleParts) {
    this.moves = recordMoves(parts); this.cheer = new Float32Array(count); this.stir = new Float32Array(count); this.last = new Float32Array(count).fill(NaN); this.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); crowdShader(this.depth, this.moves.texture, 'crowd-depth');
    const by = new Map<Recipe, number[]>(); for (let i = 0; i < count; i += 1) { const r = look(i); by.set(r, [...(by.get(r) ?? []), i]); }
    for (const [r, who] of by) {
      const g = personGeometry(parts, r, 'far'), raw = personMaterial(paintSheets(parts, r), 'far'), m = dressJim(raw, this.studio); raw.dispose(); this.textures.push(m.map!, m.roughnessMap!); crowdShader(m, this.moves.texture, 'crowd-person'); m.envMap = jimSkyTexture(); m.envMapIntensity = 0.2; this.materials.push(m);
      const a = new THREE.InstancedBufferAttribute(new Float32Array(who.length * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(who.length * 4), 4); for (const t of [a, b]) t.setUsage(THREE.DynamicDrawUsage); g.setAttribute('crowdA', a); g.setAttribute('crowdB', b);
      const mesh = new THREE.InstancedMesh(g, m, who.length); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.customDepthMaterial = this.depth; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = `crowd-${r.name}`; const lot = { mesh, a, b, tall: TALL[r.height] ?? 1 }; this.lots.push(lot); this.root.add(mesh); who.forEach((i, n) => { this.where[i] = { lot, n }; });
    }
    this.root.visible = false;
  }
  private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly p = new THREE.Vector3(); private readonly s = new THREE.Vector3();
  /** `cheers` is how much a standing person joins in: a full 1 in front of a stage, 0 to stand about. */
  pose(i: number, g: CrowdFigure, time: number, cheers = 1): void {
    const { lot, n } = this.where[i], dt = Number.isNaN(this.last[i]) ? 1 : THREE.MathUtils.clamp(time - this.last[i], 0, 0.1), ease = (from: number, to: number, rate: number) => from + (to - from) * (1 - Math.exp(-rate * dt * (dt === 1 ? 100 : 1))); this.last[i] = time;
    const dance = g.moving ? 0 : cheers, up = THREE.MathUtils.clamp(Math.sin(time * 0.5 + g.beat * 2) * 2, 0, 1) * dance, bob = g.moving ? 0 : Math.abs(Math.sin(time * 3.1 + g.beat)) * 0.012 * cheers; this.stir[i] = ease(this.stir[i], g.moving ? 1 : 0, 9); this.cheer[i] = ease(this.cheer[i], up, 6);
    lot.mesh.setMatrixAt(n, this.m.compose(this.p.set(g.x, bob, g.z), this.q.setFromAxisAngle(UP, g.yaw + dance * 0.14 * Math.sin(time * 1.1 + g.beat)), this.s.setScalar(g.shown ? g.tall * lot.tall : 0)));
    const { idle, walk, clap, wave, both } = this.moves, still = this.stir[i] < 0.5, act = i % 3 === 0 ? clap : i % 3 === 1 ? wave : both, share = still && i % 3 !== 2 ? this.cheer[i] : still && i % 6 === 5 ? this.cheer[i] : 0;
    this.row(lot.a, n, idle, (time / 2.67 + g.beat) % 1, share > 0.001 ? share : this.stir[i]);
    if (share > 0.001) this.row(lot.b, n, act, (time * (act === clap ? 1.9 : 0.8) + g.beat) % 1, 0); else this.row(lot.b, n, walk, (((g.phase / (2 * Math.PI * STRIDES)) % 1) + 1) % 1, 0);
  }
  private row(a: THREE.InstancedBufferAttribute, n: number, [start, count]: [number, number], at: number, w: number): void { const f = at * count, k = Math.floor(f) % count; a.setXYZW(n, start + k, start + ((k + 1) % count), f - Math.floor(f), w); }
  /** Send this frame's poses to the graphics card, and let the job's own lamps set the light. */
  commit(): void { for (const l of this.lots) { l.mesh.instanceMatrix.needsUpdate = true; l.a.needsUpdate = l.b.needsUpdate = true; } this.light(); }
  private light(): void {
    if (!this.lamps) { let top: THREE.Object3D = this.root; while (top.parent) top = top.parent; if (!(top instanceof THREE.Scene)) return; this.lamps = { sky: (top.getObjectByProperty('isHemisphereLight', true) as THREE.HemisphereLight | undefined) ?? null, sun: (top.getObjectByProperty('isDirectionalLight', true) as THREE.DirectionalLight | undefined) ?? null }; }
    const { sky, sun } = this.lamps; if (!sky) return; const day = THREE.MathUtils.smoothstep((0.2126 * sky.color.r + 0.7152 * sky.color.g + 0.0722 * sky.color.b) * sky.intensity, 0, 0.5); // the same rule as CrewSkin.light
    for (const m of this.materials) m.envMapIntensity = 0.15 + 0.06 * day; this.studio.key.value.setRGB(1, 0.9, 0.76); if (sun) this.studio.key.value.lerp(sun.color, 0.3); this.studio.key.value.multiplyScalar(1.4 - 0.65 * day); this.studio.rim.value.setRGB(0.95 - 0.35 * day, 1.15 - 0.45 * day, 1.6 - 0.7 * day);
  }
  dispose(): void { for (const l of this.lots) { l.mesh.geometry.dispose(); l.mesh.dispose(); } for (const m of this.materials) m.dispose(); for (const t of this.textures) t.dispose(); this.depth.dispose(); this.root.removeFromParent(); }
}
export const crowdPictures = (list: readonly Recipe[]): string[] => [...new Set(list.flatMap(pictureNames))];
/** Puts a full background person over a working figure. */
export async function wearPerson(actor: CrewActor, parts: PeopleParts, r: Recipe, seed = 1): Promise<CrewSkin & { free(): void }> { const t = await personTemplate(parts, r), skin = new CrewSkin(actor, t, seed); return Object.assign(skin, { free: () => { skin.dispose(); t.free(); } }); }
const UP = new THREE.Vector3(0, 1, 0);

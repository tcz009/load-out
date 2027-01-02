import {siteLit} from '../render/day-look/site-lit';
import { ROOM_GUEST, roomGuestSize } from './room-crowd';
import {buildDrumsheds,drumshedsDimensions,type DrumshedsId} from './drumsheds-art';
import {pitVariant} from '../barrier/pit-placement';
/**
 * Truss Master — Three.js presentation layer.
 *
 * Owns exactly one WebGLRenderer for the overlay, shares merged per-component
 * geometry across every instance (placed rig, blueprint ghost, hints, preview),
 * caps DPR at 1.5 and disposes everything on `dispose()`.
 *
 * The overlay (TrussMaster) owns interaction logic; this class exposes camera,
 * raycast, rendering modes and celebration animation.
 */
import * as THREE from 'three';
import {keepPicture} from '../render/keep-picture';
import {VenueEffectKit} from '../render/venue-effect-kit';
import {sampleAfterfilmShot,DEFAULT_AFTERFILM_SHOTS,type AfterfilmShot} from '../venues/afterfilm';
import { roomKitFor, ROOM_PRESETS, isClubRoom, clubProfile, roomFootprint, historicalPrintworks, roomCeilingM, isDrumsheds, isLambdenTheatre, THEATRE_STAGE, type ClubProfile } from './room-blueprint';
import { roomSurfaceMaterial } from './room-environment-art';
import { buildLambdenAuditorium } from './lambden-theatre-art';
import { HOUSE_LIGHT, HouseLights } from './house-lights';
import { addBagleysArchitecture } from './bagleys-art';
import { addRocketArt,isRocketRoom } from './rocket-art';
import { BOX_TRUSS_CHORD_OFFSET, BOX_TRUSS_CORNER_PORT_DEPTH } from './box-truss-art-profile';
import { BlueprintPowerOn, POWER_ON_CENTRE_AT, POWER_ON_PUSH_AT, POWER_ON_SECONDS } from './power-on';
import {
  basisFor,
  canonicalizePlacement,
  getComponent,
  localToWorld,
  orientationCount,
  requireComponent,
} from './components';
import { rigCenter, explodedOffset, dimensionsOf } from './drawings';
import { normalizedPieces, placementExtent } from './placement';
import { KIT_COMPONENT_MODELS, blueprintKitAsset, type KitModelId } from './kit-bench';
import { kitModel, kitModelsReady, loadKitModels } from './kit-models';
import { HAZER_NOZZLE_LOCAL } from './kit-models';
import type { ComponentDef, Family, GridSize, PlacedPiece, StageTheme, Vec3 } from './types';

const GRID_M = 0.5;
const MAX_DPR = 1.5;
const MAX_CONFETTI = 160;

type ViewId = 'iso' | 'front' | 'side' | 'plan';

export interface RayHit {
  kind: 'placed' | 'ghost' | 'target' | 'floor';
  point: THREE.Vector3;
  pieceKey?: string;
  targetKey?: string;
}

export interface CameraDebug {
  view: ViewId;
  yaw: number;
  pitch: number;
  dist: number;
  target: [number, number, number];
  ortho: boolean;
  autoRotate: boolean;
  celebrating: boolean;
}

/** Loose handover-kit prop shown only by the guided Power On replay. */
export interface CinematicPropSpec {
  id: string;
  model: KitModelId;
  position: [number, number, number];
  yaw?: number;
  scale?: number;
}

interface ThemeEnv {
  bg: string;
  floor: string;
  grid: string;
  gridStrong: string;
  fog: string;
  hemiSky: string;
  hemiGround: string;
  accent: string;
}

const THEMES: Record<StageTheme, ThemeEnv> = {
  warehouse: { bg: '#0c1c36', floor: '#1a3152', grid: '#2c5684', gridStrong: '#4c86bd', fog: '#0c1c36', hemiSky: '#a8d4ff', hemiGround: '#243a5c', accent: '#ffd43b' },
  festival: { bg: '#180d30', floor: '#261848', grid: '#4b3a82', gridStrong: '#8a6ad8', fog: '#180d30', hemiSky: '#ffb3ec', hemiGround: '#2a1a4a', accent: '#ff7ab8' },
  expo: { bg: '#08202f', floor: '#103243', grid: '#1f5770', gridStrong: '#39a3c2', fog: '#08202f', hemiSky: '#c4f4ff', hemiGround: '#123847', accent: '#36e0d0' },
  arena: { bg: '#130b28', floor: '#20143d', grid: '#44318a', gridStrong: '#7e63d8', fog: '#130b28', hemiSky: '#d4c4ff', hemiGround: '#221642', accent: '#ffd43b' },
  night: { bg: '#050b1e', floor: '#0e1932', grid: '#223a6b', gridStrong: '#3f68b8', fog: '#050b1e', hemiSky: '#8fb6ff', hemiGround: '#101b36', accent: '#5aa8ff' },
  outdoor: { bg: '#0a2233', floor: '#143549', grid: '#245c74', gridStrong: '#49a0bd', fog: '#0a2233', hemiSky: '#d6f5ff', hemiGround: '#173a4c', accent: '#8fe36a' },
};

/* ========================================================================== */
/* Geometry builder                                                           */
/* ========================================================================== */

type P3 = [number, number, number];

interface Frame {
  ex: Vec3;
  ey: Vec3;
  ez: Vec3;
}

const IDENTITY_FRAME: Frame = { ex: [1, 0, 0], ey: [0, 1, 0], ez: [0, 0, 1] };

function vadd(a: P3, b: P3): P3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
function vsub(a: P3, b: P3): P3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function vscale(a: P3, s: number): P3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}
function vdot(a: P3, b: P3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function vcross(a: P3, b: P3): P3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function vnorm(a: P3): P3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
function applyFrame(f: Frame, v: P3): P3 {
  return [
    f.ex[0] * v[0] + f.ey[0] * v[1] + f.ez[0] * v[2],
    f.ex[1] * v[0] + f.ey[1] * v[1] + f.ez[1] * v[2],
    f.ex[2] * v[0] + f.ey[2] * v[1] + f.ez[2] * v[2],
  ];
}

const colorCache = new Map<string, [number, number, number]>();
function rgb(hex: string): [number, number, number] {
  const hit = colorCache.get(hex);
  if (hit) return hit;
  const c = new THREE.Color(hex);
  const out: [number, number, number] = [c.r, c.g, c.b];
  colorCache.set(hex, out);
  return out;
}

class GeoBuilder {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];

  private vertex(p: P3, n: P3, c: [number, number, number]): void {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.col.push(c[0], c[1], c[2]);
  }

  /** Quad with automatic winding + outward hint. */
  quad(a: P3, b: P3, c: P3, d: P3, hex: string, hint?: P3): void {
    let n = vnorm(vcross(vsub(b, a), vsub(c, a)));
    if (hint && vdot(n, hint) < 0) {
      n = [-n[0], -n[1], -n[2]];
      const tmp = b;
      b = d;
      d = tmp;
    }
    const color = rgb(hex);
    this.vertex(a, n, color);
    this.vertex(b, n, color);
    this.vertex(c, n, color);
    this.vertex(a, n, color);
    this.vertex(c, n, color);
    this.vertex(d, n, color);
  }

  tri(a: P3, b: P3, c: P3, hex: string, hint?: P3): void {
    let n = vnorm(vcross(vsub(b, a), vsub(c, a)));
    if (hint && vdot(n, hint) < 0) {
      n = [-n[0], -n[1], -n[2]];
      const tmp = b;
      b = c;
      c = tmp;
    }
    const color = rgb(hex);
    this.vertex(a, n, color);
    this.vertex(b, n, color);
    this.vertex(c, n, color);
  }

  /** Axis-aligned (or basis-aligned) box centred at `center` in local metres. */
  box(center: P3, size: P3, hex: string, frame: Frame = IDENTITY_FRAME): void {
    const [sx, sy, sz] = [size[0] / 2, size[1] / 2, size[2] / 2];
    const c = (x: number, y: number, z: number): P3 => vadd(center, applyFrame(frame, [x * sx, y * sy, z * sz]));
    const p000 = c(-1, -1, -1);
    const p001 = c(-1, -1, 1);
    const p010 = c(-1, 1, -1);
    const p011 = c(-1, 1, 1);
    const p100 = c(1, -1, -1);
    const p101 = c(1, -1, 1);
    const p110 = c(1, 1, -1);
    const p111 = c(1, 1, 1);
    const dir = (v: P3): P3 => vnorm(applyFrame(frame, v));
    this.quad(p101, p100, p110, p111, hex, dir([1, 0, 0]));
    this.quad(p000, p001, p011, p010, hex, dir([-1, 0, 0]));
    this.quad(p011, p111, p110, p010, hex, dir([0, 1, 0]));
    this.quad(p000, p100, p101, p001, hex, dir([0, -1, 0]));
    this.quad(p001, p101, p111, p011, hex, dir([0, 0, 1]));
    this.quad(p100, p000, p010, p110, hex, dir([0, 0, -1]));
  }

  /** Box beam between two points. */
  beam(a: P3, b: P3, w: number, h: number, hex: string): void {
    const d = vsub(b, a);
    const len = Math.hypot(d[0], d[1], d[2]);
    if (len < 1e-5) return;
    const u = vnorm(d);
    const ref: P3 = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const v = vnorm(vcross(ref, u));
    const wv = vcross(u, v);
    const frame: Frame = { ex: u, ey: v, ez: wv };
    const mid: P3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    this.box(mid, [len, w, h], hex, frame);
  }

  /** Cylinder / tube between two points. */
  tube(a: P3, b: P3, r: number, hex: string, sides = 6, endCaps = false): void {
    const d = vsub(b, a);
    const len = Math.hypot(d[0], d[1], d[2]);
    if (len < 1e-5) return;
    const u = vnorm(d);
    const ref: P3 = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const v = vnorm(vcross(ref, u));
    const w = vcross(u, v);
    const ring = (center: P3, i: number): P3 => {
      const ang = (i / sides) * Math.PI * 2;
      const cs = Math.cos(ang) * r;
      const sn = Math.sin(ang) * r;
      return [center[0] + v[0] * cs + w[0] * sn, center[1] + v[1] * cs + w[1] * sn, center[2] + v[2] * cs + w[2] * sn];
    };
    const mid: P3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    for (let i = 0; i < sides; i += 1) {
      const a0 = ring(a, i);
      const a1 = ring(a, i + 1);
      const b0 = ring(b, i);
      const b1 = ring(b, i + 1);
      const hint: P3 = [(a0[0] + a1[0]) / 2 - mid[0], (a0[1] + a1[1]) / 2 - mid[1], (a0[2] + a1[2]) / 2 - mid[2]];
      this.quad(a0, a1, b1, b0, hex, hint);
    }
    if (endCaps) {
      for (let i = 0; i < sides; i += 1) {
        this.tri(a, ring(a, i), ring(a, i + 1), hex, [-u[0], -u[1], -u[2]]);
        this.tri(b, ring(b, i), ring(b, i + 1), hex, [u[0], u[1], u[2]]);
      }
    }
  }

  sphere(c: P3, r: number, hex: string, lat = 5, lon = 8): void {
    const color = rgb(hex);
    for (let i = 0; i < lat; i += 1) {
      const t0 = (i / lat) * Math.PI;
      const t1 = ((i + 1) / lat) * Math.PI;
      for (let j = 0; j < lon; j += 1) {
        const p0 = (j / lon) * Math.PI * 2;
        const p1 = ((j + 1) / lon) * Math.PI * 2;
        const pt = (t: number, p: number): P3 => [c[0] + Math.sin(t) * Math.cos(p) * r, c[1] + Math.cos(t) * r, c[2] + Math.sin(t) * Math.sin(p) * r];
        const a = pt(t0, p0);
        const b = pt(t1, p0);
        const cc = pt(t1, p1);
        const dd = pt(t0, p1);
        const hint: P3 = [a[0] - c[0], a[1] - c[1], a[2] - c[2]];
        // From corner to corner, or a patch that ends in a point at the pole has no direction.
        const n = vnorm(vcross(vsub(cc, a), vsub(dd, b)));
        const out = vdot(n, hint) >= 0;
        const nn: P3 = out ? n : [-n[0], -n[1], -n[2]];
        // Turned over with its normal, or only the inside of the far half is drawn.
        const face = (p: P3, q: P3, r: P3): void => {
          this.vertex(p, nn, color);
          this.vertex(out ? q : r, nn, color);
          this.vertex(out ? r : q, nn, color);
        };
        // One triangle at either pole, where the other has no size.
        if (i < lat - 1) face(a, b, cc);
        if (i > 0) face(a, cc, dd);
      }
    }
  }

  disc(center: P3, radius: number, hex: string, facing: 1 | -1 = 1, segs = 12): void {
    const color = rgb(hex);
    const n: P3 = [0, 0, facing];
    for (let i = 0; i < segs; i += 1) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0: P3 = [center[0] + Math.cos(a0) * radius, center[1] + Math.sin(a0) * radius, center[2]];
      const p1: P3 = [center[0] + Math.cos(a1) * radius, center[1] + Math.sin(a1) * radius, center[2]];
      if (facing > 0) {
        this.vertex(center, n, color);
        this.vertex(p0, n, color);
        this.vertex(p1, n, color);
      } else {
        this.vertex(center, n, color);
        this.vertex(p1, n, color);
        this.vertex(p0, n, color);
      }
    }
  }

  build(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    return geo;
  }
}

/* ========================================================================== */
/* Component geometry                                                         */
/* ========================================================================== */

interface Palette {
  chord: string;
  brace: string;
  dark: string;
}
const FAMILY_PALETTE: Record<Family, Palette> = {
  box: { chord: '#b8c4c9', brace: '#9ba8af', dark: '#5c6b74' },
  tri: { chord: '#c1bcb2', brace: '#a49e91', dark: '#69675f' },
  ladder: { chord: '#aebdc1', brace: '#91a6a7', dark: '#526c70' },
};
const STEEL_DARK = '#4b5e76';
const STEEL = '#8ea2ba';
const YELLOW = '#ffd166';
const ORANGE = '#ffb454';

type GlowType = 'led' | 'lamp' | 'hoop';

interface PieceGeometry {
  body: THREE.BufferGeometry;
  glow: THREE.BufferGeometry | null;
  glowType: GlowType | null;
}

const M = GRID_M;

function addTrussRun(b: GeoBuilder, start: P3, end: P3, family: Family, thickness = 0.045): void {
  const pal = FAMILY_PALETTE[family];
  const d = vsub(end, start);
  const len = Math.hypot(d[0], d[1], d[2]);
  if (len < 1e-4) return;
  const u = vnorm(d);
  const ref: P3 = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const v = vnorm(vcross(ref, u));
  const w = vcross(u, v);

  // Chord offsets in the (v, w) cross-section plane.
  let offsets: Array<[number, number]>;
  if (family === 'box') {
    const s = BOX_TRUSS_CHORD_OFFSET;
    offsets = [[-s, -s], [s, -s], [s, s], [-s, s]];
  } else if (family === 'tri') {
    const r = 0.15;
    offsets = [[0, r], [r * 0.866, -r * 0.5], [-r * 0.866, -r * 0.5]];
  } else {
    offsets = [[0, 0.13], [0, -0.13]];
  }
  const at = (t: number, off: [number, number]): P3 => [
    start[0] + u[0] * len * t + v[0] * off[0] + w[0] * off[1],
    start[1] + u[1] * len * t + v[1] * off[0] + w[1] * off[1],
    start[2] + u[2] * len * t + v[2] * off[0] + w[2] * off[1],
  ];

  for (const off of offsets) {
    b.tube(at(0,off),at(1,off),thickness*.5,pal.chord,14,true);
    // Real truss has four/three/two end sleeves, not a central solid plug.
    const inset=Math.min(.038,len*.1)/len;
    for(const [a,c] of [[0,inset],[1-inset,1]]){
      b.tube(at(a,off),at(c,off),thickness*.59,pal.dark,14,false);
      const mid=at((a+c)/2,off);
      b.tube(vadd(mid,vscale(v,-thickness*.62)),vadd(mid,vscale(v,thickness*.62)),thickness*.11,'#d4b687',8,true);
    }
  }

  const segments = Math.max(2, Math.round(len / 0.44));
  const n = offsets.length;
  for (let i = 0; i < segments; i += 1) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    for (let f = 0; f < n; f += 1) {
      const a = offsets[f];
      const c = offsets[(f + 1) % n];
      const flip = (i + f) % 2 === 0;
      const pa = at(t0, flip ? a : c);
      const pc = at(t1, flip ? c : a);
      if (family === 'ladder' && f === 1) continue; // two chords: one zigzag plane each side
      b.tube(pa, pc, 0.014, pal.brace, 8);
    }
    if (family === 'ladder') {
      b.tube(at(t0, offsets[0]), at(t0, offsets[1]), 0.015, pal.brace, 8);
    } else if (family === 'tri') {
      // small cross-brace from the top chord to the bottom chord on alternating sides
      const side = i % 2 === 0 ? 1 : 2;
      b.tube(at(t0, offsets[0]), at(t1, offsets[side]), 0.013, pal.brace, 8);
    }
  }
  if (family === 'ladder') b.tube(at(1, offsets[0]), at(1, offsets[1]), 0.015, pal.brace, 8);

  // End frames (spigot plates).
  const frame = (t: number) => {
    if (family === 'box') {
      for (let f = 0; f < 4; f += 1) b.tube(at(t, offsets[f]), at(t, offsets[(f + 1) % 4]), .016, pal.dark, 10);
    } else if (family === 'tri') {
      for (let f = 0; f < 3; f += 1) b.tube(at(t, offsets[f]), at(t, offsets[(f + 1) % 3]), .015, pal.dark, 10);
    } else {
      b.tube(at(t, offsets[0]), at(t, offsets[1]), .015, pal.dark, 10);
    }
  };
  frame(0.012);
  frame(0.988);
}

/** Square four-chord cage for the 90° box-truss parts. Render only: sockets stay put. */
function addSquareCorner(b: GeoBuilder, comp: ComponentDef): void {
  const pal = FAMILY_PALETTE.box;
  const s = BOX_TRUSS_CHORD_OFFSET;
  const depth = BOX_TRUSS_CORNER_PORT_DEPTH;
  // Twelve straight chord segments define the open junction, rather than a ball
  // and a single round stub. Square rails match the standard truss cross-section.
  for (const a of [-s, s]) for (const c of [-s, s]) {
    b.tube([-s,a,c],[s,a,c],.022,pal.chord,14,true);
    b.tube([a,-s,c],[a,s,c],.022,pal.chord,14,true);
    b.tube([a,c,-s],[a,c,s],.022,pal.chord,14,true);
  }
  for (const p of comp.ports) {
    const d: P3 = [p.dir[0], p.dir[1], p.dir[2]];
    const ref: P3 = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    const u = vnorm(vcross(ref, d));
    const v = vcross(d, u);
    const edge = (h: number, x: number, y: number) => vadd(vscale(d,h),vadd(vscale(u,x),vscale(v,y)));
    const corners = [[-s,-s],[s,-s],[s,s],[-s,s]];
    for (let i=0; i<4; i+=1) {
      const [x,y] = corners[i];
      const [nx,ny] = corners[(i+1)%4];
      const end = edge(depth,x,y);
      b.tube(edge(s,x,y),end,.026,pal.chord,14,true);
      b.tube(end,edge(depth,nx,ny),.014,pal.brace,10);
      b.tube(edge(s,x,y),edge(depth,nx,ny),.012,pal.brace,8);
      b.tube(edge(depth-.032,x,y),end,.027,pal.dark,14,false);
      const mid=edge(depth-.015,x,y);
      b.tube(vadd(mid,vscale(u,-.027)),vadd(mid,vscale(u,.027)),.005,'#d4b687',8,true);
    }
  }
}

/** Compact chamfered cast housing: bevels catch light without excessive polygons. */
function addCastHousing(b:GeoBuilder,c:P3,w:number,h:number,d:number,bevel:number,color:string,edge:string):void{
  const ring=(y:number,wi:number,di:number):P3[]=>[
    [-wi+bevel,y,-di], [wi-bevel,y,-di],[wi,y,-di+bevel],[wi,y,di-bevel],
    [wi-bevel,y,di],[-wi+bevel,y,di],[-wi,y,di-bevel],[-wi,y,-di+bevel]
  ].map(v=>vadd(c,v as P3));
  const rings=[ring(-h/2,w/2-bevel*.6,d/2-bevel*.6),ring(-h/2+bevel,w/2,d/2),ring(h/2-bevel,w/2,d/2),ring(h/2,w/2-bevel*.6,d/2-bevel*.6)];
  for(let j=0;j<3;j++)for(let i=0;i<8;i++){const a=rings[j],z=rings[j+1],n=(i+1)%8;b.quad(a[i],a[n],z[n],z[i],j===1?color:edge,vsub(a[i],c));}
  for(let i=0;i<8;i++){const n=(i+1)%8;b.tri([c[0],c[1]-h/2,c[2]],rings[0][i],rings[0][n],color,[0,-1,0]);b.tri([c[0],c[1]+h/2,c[2]],rings[3][i],rings[3][n],edge,[0,1,0]);}
}

/** Round telescopic deck leg with an open socket end, locking pin and rubber foot.
 * Visual art only: the gameplay socket/grid remains unchanged. */
function addDeckLegDetail(b:GeoBuilder,h:number,r:number):void{
  const black='#22292e',steel='#aeb8bf',edge='#d7dfe2',dark='#57646e';
  b.tube([0,.002,0],[0,h*.05,0],r*1.48,black,20,true);
  b.tube([0,h*.05,0],[0,h*.09,0],r*1.25,dark,20,true);
  b.tube([0,h*.09,0],[0,h*.72,0],r,steel,20,true);
  b.tube([0,h*.64,0],[0,h*.77,0],r*1.12,dark,20,true);
  b.tube([0,h*.73,0],[0,h*.94,0],r*.78,edge,20,true);
  b.tube([0,h*.94,0],[0,h,0],r*.86,dark,20,false);
  b.tube([-r*1.35,h*.70,0],[r*1.65,h*.70,0],r*.24,'#d3a446',12,true);
  b.tube([r*1.62,h*.70,0],[r*1.62,h*.70+h*.05,0],r*.12,'#d3a446',10,true);
  for(const t of [.49,.57,.82,.89]){const y=h*t;b.tube([0,y,r*.78],[0,y,r*1.015],r*.15,'#334048',10,true);}
}

function buildPieceGeometry(comp: ComponentDef): PieceGeometry {
  const b = new GeoBuilder();
  let glow: GeoBuilder | null = null;
  let glowType: GlowType | null = null;
  const fam: Family = comp.family ?? 'box';
  const pal = FAMILY_PALETTE[fam];

  switch (comp.shape) {
    case 'truss': {
      const len = (comp.span ?? 1) * M;
      addTrussRun(b, [0.03, 0, 0], [len - 0.03, 0, 0], fam, 0.046);
      // Chord-specific collars extend exactly to the virtual end sockets.
      const ends=fam==='box'?[[-.135,-.135],[-.135,.135],[.135,-.135],[.135,.135]]:fam==='tri'?[[.15,0],[-.075,-.13],[-.075,.13]]:[[-.13,0],[.13,0]];
      for(const [y,z] of ends){
        b.tube([0,y,z],[.035,y,z],.024,pal.dark,14,false);
        b.tube([len-.035,y,z],[len,y,z],.024,pal.dark,14,false);
      }
      break;
    }
    case 'tower': {
      const h = (comp.height ?? 4) * M;
      b.box([0, 0.045, 0], [0.66, 0.09, 0.66], STEEL_DARK);
      b.box([0, 0.1, 0], [0.46, 0.04, 0.46], '#b9c9dc');
      addTrussRun(b, [0, 0.12, 0], [0, h - 0.03, 0], 'box', 0.05);
      for(const x of [-.135,.135])for(const z of [-.135,.135]){
        b.tube([x,.095,z],[x,.15,z],.027,pal.dark,14,true);
        b.tube([x,h-.06,z],[x,h,z],.027,pal.dark,14,false);
      }
      break;
    }
    case 'junction': {
      if (fam === 'box') {
        addSquareCorner(b, comp);
        break;
      }
      // Tri and ladder retain their own open rail profiles. Former solid ball
      // junctions were placeholder artwork; connections remain data-driven.
      for (const p of comp.ports) {
        const d=p.dir as Vec3;
        const end:P3=[d[0]*.24,d[1]*.24,d[2]*.24];
        addTrussRun(b,[0,0,0],end,fam,.038);
      }
      break;
    }
    case 'curve': {
      // Only purpose-built swept fittings are curved. Full family cross-section
      // follows the 90-degree arc; no circular central node or extra stub.
      const R=.31,n=12;
      const off=fam==='box'?[[-.135,-.135],[-.135,.135],[.135,.135],[.135,-.135]]:fam==='tri'?[[0,.15],[-.13,-.075],[.13,-.075]]:[[0,-.13],[0,.13]];
      const p=(i:number,k:number):P3=>{const a=Math.PI+i*Math.PI/(2*n);const [rad,y]=off[k];return [R+(R+rad)*Math.cos(a),y,R+(R+rad)*Math.sin(a)];};
      for(let k=0;k<off.length;k++){
        for(let i=0;i<n;i++)b.tube(p(i,k),p(i+1,k),.022,pal.chord,12,true);
        for(const a of [0,n]){
          const z=p(a,k);const inside=p(a===0?1:n-1,k);
          b.tube(z,vadd(z,vscale(vnorm(vsub(inside,z)),.033)),.028,pal.dark,14,false);
        }
      }
      for(let i=0;i<n;i+=2)for(let k=0;k<off.length;k++){
        if(fam==='ladder'&&k===1)continue;
        const next=(k+1)%off.length;
        b.tube(p(i,k),p(i+2,next),.013,pal.brace,8);
        b.tube(p(i,k),p(i,next),.012,pal.dark,8);
      }
      for(let k=0;k<off.length;k++)if(fam!=='ladder'||k===0)b.tube(p(n,k),p(n,(k+1)%off.length),.016,pal.dark,10);
      break;
    }
    case 'coupler': {
      const rails=fam==='box'?[[-.135,-.135],[-.135,.135],[.135,-.135],[.135,.135]]:fam==='tri'?[[.15,0],[-.075,-.13],[-.075,.13]]:[[-.13,0],[.13,0]];
      for(const [y,z] of rails){
        b.tube([-.08,y,z],[.08,y,z],.025,pal.chord,16,false);
        b.tube([-.025,y,z],[.025,y,z],.031,pal.dark,16,false);
        for(const x of [-.05,.05]){
          b.tube([x,y-.033,z],[x,y+.033,z],.006,'#bca175',10,true);
          b.tube([x,y+.029,z],[x+.015,y+.04,z],.004,'#c8d2d7',8,true);
        }
      }
      break;
    }
    case 'base': {
      b.box([0, 0.04, 0], [0.6, 0.08, 0.6], STEEL_DARK);
      b.box([0, 0.082, 0], [0.46, 0.025, 0.46], '#9db1c7');
      b.tube([0, 0.085, 0], [0, 0.15, 0], 0.09, '#c9d7e8', 8, true);
      for (const [dx, dz] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]] as Array<[number, number]>) {
        b.tube([dx, 0.08, dz], [dx, 0.12, dz], 0.028, YELLOW, 6, true);
      }
      break;
    }
    case 'outrigger': {
      const len=(comp.occupancy.kind==='outrigger'?comp.occupancy.length:3)*M;
      addCastHousing(b,[.14,.105,0],.24,.16,.14,.013,'#434c51','#77858b');
      b.beam([.22,.10,0],[len-.30,.10,0],.087,.083,'#89999f');
      b.beam([len-.55,.10,0],[len-.10,.10,0],.064,.063,'#b8c4c9');
      b.tube([.18,.32,0],[.65,.1,0],.023,'#8f9da4',12,true);
      b.tube([.18,.10,0],[.18,.32,0],.024,'#69777d',12,true);
      b.tube([len-.17,.031,0],[len-.17,.26,0],.025,'#c4ccd0',14,true);
      b.tube([len-.17,.018,0],[len-.17,.043,0],.16,'#3a4247',18,true);
      b.tube([len-.17,.255,-.105],[len-.17,.255,.105],.013,'#b9c6c9',12,true);
      b.tube([len-.48,.10,-.055],[len-.48,.10,.055],.009,'#d7ad55',10,true);
      break;
    }
    case 'ballast': {
      // Stackable cast-steel stage weight, with two recessed carry handles.
      const iron='#282e33',edge='#515b61',foot='#171b20',plate='#c3c8c4';
      addCastHousing(b,[0,.092,0],.43,.165,.39,.023,iron,edge);
      for(const x of [-.157,.157])for(const z of [-.135,.135])
        addCastHousing(b,[x,.012,z],.092,.024,.084,.007,foot,edge);
      // Raised rim, open centre grip and recessed dark label, not an orange crate.
      for(const x of [-.145,.145]){
        addCastHousing(b,[x,.182,0],.076,.025,.22,.008,iron,edge);
        b.tube([x,.187,-.095],[x,.259,-.071],.018,edge,12);
        b.tube([x,.259,-.071],[x,.259,.071],.017,edge,14,true);
        b.tube([x,.259,.071],[x,.187,.095],.018,edge,12);
      }
      addCastHousing(b,[0,.174,0],.155,.012,.10,.008,'#1c242a',edge);
      b.box([0,.182,0],[.092,.004,.034],plate);
      for(const x of [-.035,.035])b.box([x,.186,0],[.018,.003,.018],'#454b50');
      break;
    }
    case 'clamp': {
      const alloy='#aebac2',dark='#58656f';
      for(let i=0;i<22;i++){
        const a=i*Math.PI*2/22,c=(i+1)*Math.PI*2/22;
        for(const y of [-.016,.016])b.tube([Math.cos(a)*.105,y,Math.sin(a)*.105],[Math.cos(c)*.105,y,Math.sin(c)*.105],.019,alloy,8);
      }
      addCastHousing(b,[.117,.025,0],.075,.075,.075,.008,dark,alloy);
      b.tube([.12,-.035,0],[.12,.092,0],.012,'#87939b',12,true);
      b.beam([.07,.093,0],[.17,.093,0],.025,.015,'#c3cdd3');
      b.tube([0,-.05,0],[0,-.11,0],.027,dark,12,true);
      b.tube([0,-.105,0],[0,-.121,0],.045,alloy,12,true);
      break;
    }
    case 'light-par': {
      // yoke
      b.box([-0.11, -0.1, 0], [0.035, 0.22, 0.05], STEEL_DARK);
      b.box([0.11, -0.1, 0], [0.035, 0.22, 0.05], STEEL_DARK);
      b.box([0, -0.01, 0], [0.28, 0.045, 0.12], '#39495e');
      // can body along +Z
      b.tube([0, -0.3, -0.14], [0, -0.3, 0.12], 0.115, '#26364b', 10, true);
      b.tube([0, -0.3, 0.1], [0, -0.3, 0.15], 0.125, YELLOW, 10, true);
      b.tube([0, -0.3, -0.2], [0, -0.3, -0.14], 0.08, STEEL_DARK, 8, true);
      b.box([0, -0.18, 0.02], [0.05, 0.07, 0.05], '#1e2a3b');
      glow = new GeoBuilder();
      glow.disc([0, -0.3, 0.157], 0.092, '#fff2b0', 1, 12);
      glowType = 'lamp';
      break;
    }
    case 'light-beam': {
      b.box([0, 0.045, 0], [0.26, 0.09, 0.26], '#26364b');
      b.box([0, 0.1, 0], [0.2, 0.04, 0.2], '#3d5170');
      b.box([-0.13, -0.08, 0], [0.04, 0.26, 0.07], STEEL_DARK);
      b.box([0.13, -0.08, 0], [0.04, 0.26, 0.07], STEEL_DARK);
      b.sphere([0, -0.32, 0], 0.145, '#26364b', 6, 10);
      b.tube([0, -0.32, 0.02], [0, -0.32, 0.2], 0.105, '#1f2d3f', 10, true);
      b.tube([0, -0.32, 0.16], [0, -0.32, 0.215], 0.118, ORANGE, 10, true);
      glow = new GeoBuilder();
      glow.disc([0, -0.32, 0.222], 0.082, '#ffe6a8', 1, 12);
      glowType = 'lamp';
      break;
    }
    case 'led': {
      // Legacy 2 x 1 m panel: still one stock item, but visually an assembled
      // eight-cabinet touring screen with real seams and serviceable backs.
      const black='#20272e',metal='#586470';
      for(let col=0;col<4;col++)for(let row=0;row<2;row++){
        const x=-.75+col*.5,y=-.25-row*.5;
        addCastHousing(b,[x,y,-.014],.496,.496,.088,.006,black,metal);
        b.box([x,y,-.065],[.21,.24,.045],'#29313b');
        for(const dx of [-.17,.17]){
          b.tube([x+dx,y-.097,-.072],[x+dx,y+.097,-.072],.012,metal,10,true);
          b.tube([x+dx,y-.097,-.062],[x+dx,y-.097,-.083],.01,metal,10,true);
          b.tube([x+dx,y+.097,-.062],[x+dx,y+.097,-.083],.01,metal,10,true);
        }
        for(let i=0;i<5;i++)b.box([x,y+.07-i*.025,-.091],[.12,.009,.006],'#111820');
        for(const dx of [-.055,.055]){
          b.tube([x+dx,y-.095,-.089],[x+dx,y-.095,-.103],.018,dx<0?'#b3a15a':'#4b849d',12,true);
        }
        for(const dx of [-.206,.206])for(const dy of [-.208,.208])b.box([x+dx,y+dy,-.061],[.026,.025,.016],'#c2a35b');
      }
      glow=new GeoBuilder();
      for(let col=0;col<4;col++)for(let row=0;row<2;row++){
        const x=-.75+col*.5,y=-.25-row*.5;
        glow.box([x,y,.038],[.483,.483,.016],'#bff6ff');
        for(let k=1;k<5;k++)glow.box([x,y-.24+k*.096,.049],[.483,.005,.005],'#79d8ef');
      }
      glowType='led';
      break;
    }
    case 'ring': {
      const R = 0.75;
      const cy = -1.05;
      for (let i = 0; i < 48; i += 1) {
        const a0 = (i / 48) * Math.PI * 2;
        const a1 = ((i + 1) / 48) * Math.PI * 2;
        b.tube([Math.cos(a0) * R, cy + Math.sin(a0) * R, 0], [Math.cos(a1) * R, cy + Math.sin(a1) * R, 0], 0.036, '#35404a', 12);
      }
      b.tube([0, 0, 0], [0, -0.08, 0], 0.04, STEEL_DARK, 6);
      b.tube([0, -0.08, 0], [0, cy + R, 0], 0.025, STEEL, 5);
      glow = new GeoBuilder();
      for (let i = 0; i < 48; i += 1) {
        const a0 = (i / 48) * Math.PI * 2;
        const a1 = ((i + 1) / 48) * Math.PI * 2;
        glow.tube([Math.cos(a0) * R, cy + Math.sin(a0) * R, 0.04], [Math.cos(a1) * R, cy + Math.sin(a1) * R, 0.04], 0.02, '#ffc2f4', 10);
      }
      glowType = 'hoop';
      break;
    }
    case 'light-wash': {
      b.box([0, -0.03, 0], [0.26, 0.06, 0.22], '#26364b');
      b.box([-0.12, -0.2, 0], [0.035, 0.32, 0.06], STEEL_DARK);
      b.box([0.12, -0.2, 0], [0.035, 0.32, 0.06], STEEL_DARK);
      b.tube([0, -0.3, -0.02], [0, -0.3, 0.12], 0.115, '#26364b', 10, true);
      glow = new GeoBuilder();
      glow.box([0, -0.3, 0.13], [0.16, 0.14, 0.025], '#c4a0ff');
      glowType = 'lamp';
      break;
    }
    case 'light-profile': {
      b.box([0, -0.02, 0], [0.26, 0.05, 0.2], '#26364b');
      b.box([-0.12, -0.18, 0], [0.035, 0.3, 0.06], STEEL_DARK);
      b.box([0.12, -0.18, 0], [0.035, 0.3, 0.06], STEEL_DARK);
      b.tube([0, -0.27, -0.12], [0, -0.27, 0.14], 0.1, '#1f2d3f', 10, true);
      b.tube([0, -0.27, 0.1], [0, -0.27, 0.2], 0.115, '#3e5878', 10, true);
      glow = new GeoBuilder();
      glow.disc([0, -0.27, 0.205], 0.09, '#fff0bf', 1, 12);
      glowType = 'lamp';
      break;
    }
    case 'light-batten': {
      b.box([0, -0.2, 0], [0.82, 0.07, 0.1], '#2c3c54');
      b.box([0, -0.2, 0.055], [0.78, 0.045, 0.02], '#edf7ff');
      for (const x of [-0.3, -0.1, 0.1, 0.3]) b.box([x, -0.16, 0], [0.025, 0.09, 0.075], '#18263a');
      glow = new GeoBuilder();
      for (let i = 0; i < 12; i += 1) glow.box([-0.34 + i * 0.061, -0.2, 0.067], [0.041, 0.032, 0.012], '#bdf9ff');
      glowType = 'led';
      break;
    }
    case 'light-blinder': {
      b.box([0, -0.22, 0], [0.36, 0.18, 0.15], '#2c3647');
      glow = new GeoBuilder();
      for (const x of [-0.085, 0.085]) for (const y of [-0.18, -0.265]) glow.disc([x, y, 0.08], 0.06, '#ffe0a4', 1, 10);
      glowType = 'lamp';
      break;
    }
    case 'chain-motor': {
      const body='#1b232b',side='#3a464f',metal='#a9b6bf',red='#b43830';
      addCastHousing(b,[0,-.2,0],.28,.23,.20,.022,body,side);
      b.tube([-.14,-.20,0],[-.22,-.20,0],.086,body,16,true);
      for(let i=0;i<12;i++){const a=i*Math.PI/6;b.tube([-.22,-.20+Math.cos(a)*.067,Math.sin(a)*.067],[-.235,-.20+Math.cos(a)*.067,Math.sin(a)*.067],.007,side,8,true);}
      b.tube([0,-.045,0],[0,-.1,0],.035,metal,12,true);
      addCastHousing(b,[0,-.18,.108],.085,.05,.013,.0035,'#c3a34e','#dec273');
      for(let i=0;i<13;i++){const cy=-.345-i*.044;const rot=i%2===0;for(let j=0;j<12;j++){const a=j*Math.PI/6,z=(j+1)*Math.PI/6;const pt=(q:number):P3=>rot?[Math.cos(q)*.013,cy+Math.sin(q)*.023,0]:[0,cy+Math.sin(q)*.023,Math.cos(q)*.013];b.tube(pt(a),pt(z),.005,metal,6);}}
      const hook=(t:number):P3=>[.048*Math.cos(t),-.94+.065*Math.sin(t),0];for(let i=0;i<14;i++){const a=-Math.PI*.92+i*Math.PI*1.5/14;b.tube(hook(a),hook(a+Math.PI*1.5/14),.013,red,9,true);}
      b.tube([.017,-.92,0],[.05,-.972,0],.007,metal,8,true);
      addCastHousing(b,[.205,-.44,.025],.19,.25,.19,.023,'#20262b','#3a444b');
      for(const x of [.135,.275])b.beam([x,-.34,.025],[x,-.22,.025],.023,.018,'#434f59');
      break;
    }
    case 'pa-frame': {
      b.box([0, -0.05, 0], [0.5, 0.05, 0.38], '#2f3e55');
      for (const x of [-0.22, 0.22]) {
        b.box([x, -0.1, -0.17], [0.045, 0.18, 0.045], '#8998ad');
        b.box([x, -0.1, 0.17], [0.045, 0.18, 0.045], '#8998ad');
        b.tube([x, -0.03, 0.16], [x, -0.03, -0.16], 0.02, '#a6b5c9', 6);
      }
      break;
    }
    case 'pa-array': {
      b.box([0, -0.2, 0], [0.46, 0.38, 0.3], '#1f2734');
      b.box([0, -0.2, 0.158], [0.4, 0.3, 0.025], '#394452');
      for (const x of [-0.25, 0.25]) b.box([x, -0.17, 0], [0.035, 0.28, 0.2], '#a3b1c5');
      break;
    }
    case 'pa-sub': {
      b.box([0, 0.34, 0], [0.44, 0.36, 0.44], '#202733');
      b.box([0, 0.34, 0.225], [0.35, 0.26, 0.02], '#3e4858');
      for (const x of [-0.16, 0.16]) for (const z of [-0.16, 0.16]) b.box([x, 0.06, z], [0.07, 0.09, 0.07], '#151b25');
      break;
    }
    case 'pa-fill': {
      b.box([0, -0.19, 0], [0.37, 0.16, 0.22], '#27313f');
      b.box([0, -0.19, 0.118], [0.31, 0.13, 0.02], '#4a5667');
      b.box([0, -0.07, -0.03], [0.29, 0.04, 0.16], '#181f2b');
      break;
    }
    case 'pa-adapter': {
      b.box([0, 0.03, 0], [0.58, 0.06, 0.48], '#313e52');
      b.box([0, 0.09, 0], [0.38, 0.04, 0.3], '#566679');
      break;
    }
    case 'led-cabinet': {
      const occ = comp.occupancy.kind === 'led' ? comp.occupancy : { width: 1, height: 1 };
      const w = occ.width * M;
      const h = occ.height * M;
      b.box([w / 2, -h / 2, 0], [w, h, 0.09], '#102b44');
      b.box([w / 2, -0.01, 0], [w, 0.035, 0.12], '#4b7ea8');
      b.box([w / 2, -h + 0.015, 0], [w, 0.03, 0.12], '#35698f');
      glow = new GeoBuilder();
      glow.box([w / 2, -h / 2, 0.052], [w - 0.045, h - 0.045, 0.02], '#bff6ff');
      for (let i = 1; i < Math.max(2, occ.height * 2); i += 1) {
        glow.box([w / 2, -i * (h / (occ.height * 2)), 0.064], [w - 0.06, 0.012, 0.006], '#7ad8ff');
      }
      glowType = 'led';
      break;
    }
    case 'deck': {
      const occ=comp.occupancy.kind==='block'?comp.occupancy:{width:4,depth:2};
      const w=occ.width*M,d=occ.depth*M;
      const steel=comp.id==='steel-deck-8x4'?'#48515a':'#a7b7c1';
      const edge=comp.id==='steel-deck-8x4'?'#84919b':'#d0d9dc';
      addCastHousing(b,[w/2,.079,d/2],w-.025,.035,d-.025,.006,'#272c31','#42484d');
      for(const z of [.028,d-.028])b.box([w/2,.034,z],[w-.032,.065,.042],steel);
      for(const x of [.028,w-.028])b.box([x,.034,d/2],[.042,.065,d-.078],steel);
      for(let z=.23;z<d-.15;z+=.26)b.box([w/2,.032,z],[w-.11,.035,.042],steel);
      for(const x of [.035,w-.035])for(const z of [.035,d-.035]){
        b.tube([x,.002,z],[x,.065,z],.045,edge,14,false);
        b.tube([x,.002,z],[x,.012,z],.055,steel,14,false);
        b.tube([x-.055,.04,z],[x+.055,.04,z],.008,'#b3a16c',10,true);
      }
      for(const z of [.02,d-.02])b.box([w/2,.075,z],[w-.035,.012,.013],edge);
      for(const x of [.02,w-.02])b.box([x,.075,d/2],[.013,.012,d-.035],edge);
      break;
    }
    case 'stage-leg': {
      addDeckLegDetail(b,.5,.033);
      break;
    }
    case 'short-deck-leg': {
      addDeckLegDetail(b,.1235,.0175);
      break;
    }
    case 'steps': {
      for (let i = 0; i < 4; i += 1) {
        b.box([0, 0.08 + i * 0.12, 0.3 - i * 0.16], [0.78, 0.12, 0.2], i % 2 ? '#57687f' : '#4b5b70');
      }
      for (const x of [-0.42, 0.42]) b.box([x, 0.28, 0], [0.035, 0.56, 0.74], '#9aa7b8');
      break;
    }
    case 'handrail': {
      for (const x of [0, 1]) b.tube([x, 0.09, 0], [x, 0.88, 0], 0.025, '#aebbd0', 7);
      b.tube([0, 0.9, 0], [1, 0.9, 0], 0.035, '#ffd43b', 7, true);
      b.tube([0, 0.5, 0], [1, 0.5, 0], 0.018, '#aebbd0', 6);
      for (const x of [0, 1]) b.box([x, 0.085, 0], [0.1, 0.03, 0.12], '#52657d');
      break;
    }
    case 'brace': {
      const deg = comp.id === 'brace-30' ? 30 : comp.id === 'brace-90' ? 90 : 45;
      const a = (deg * Math.PI) / 180;
      b.sphere([0, 0, 0], 0.1, '#5a4318', 4, 7);
      b.beam([0.05, 0.02, 0], [0.58, 0.02, 0], 0.055, 0.06, ORANGE);
      b.beam([0.05, 0.03, 0.02], [0.05 + Math.cos(a) * 0.53, 0.03, 0.02 + Math.sin(a) * 0.53], 0.055, 0.06, ORANGE);
      b.sphere([0.58, 0.02, 0], 0.055, '#ffe0a3', 4, 6);
      b.sphere([0.05 + Math.cos(a) * 0.53, 0.03, 0.02 + Math.sin(a) * 0.53], 0.055, '#ffe0a3', 4, 6);
      break;
    }
    case 'safety-clip': {
      for (let i = 0; i < 8; i += 1) {
        const a0 = (i / 8) * Math.PI * 2;
        const a1 = ((i + 1) / 8) * Math.PI * 2;
        b.tube([Math.cos(a0) * 0.11, Math.sin(a0) * 0.11 + 0.04, 0.06], [Math.cos(a1) * 0.11, Math.sin(a1) * 0.11 + 0.04, 0.06], 0.026, YELLOW, 5);
      }
      b.tube([0, -0.2, 0.02], [0, 0.02, 0.04], 0.026, '#ffe9a0', 5);
      break;
    }
    case 'handover-display': {
      if(comp.id==='room-banquet-table'){
        // Tailored linen drop, softly ridged pleats, broad circular tabletop.
        const n=64,pt=(i:number,r:number,y:number):P3=>[Math.cos(i/n*Math.PI*2)*r,y,Math.sin(i/n*Math.PI*2)*r];
        for(let i=0;i<n;i++){
          const r0=.88+(i%2)*.018,r1=.88+((i+1)%2)*.018;
          b.quad(pt(i,r0,.055),pt(i+1,r1,.055),pt(i+1,.9,.74),pt(i,.9,.74),i%2?'#e4dbc9':'#f9f1df',[Math.cos(i/n*Math.PI*2),0,Math.sin(i/n*Math.PI*2)]);
          b.tri([0,.765,0],pt(i,.9,.765),pt(i+1,.9,.765),'#f6edda',[0,1,0]);
          b.quad(pt(i,.9,.74),pt(i+1,.9,.74),pt(i+1,.9,.765),pt(i,.9,.765),'#e6dac5',[Math.cos(i/n*Math.PI*2),0,Math.sin(i/n*Math.PI*2)]);
        }
        b.tube([0,.765,0],[0,.84,0],.055,'#cdab61',16,true);
        b.sphere([0,.85,0],.045,'#fff1b3',8,12);
      }else if(comp.id==='room-trestle-table'){
        b.box([0,.743,0],[1.8,.045,.75],'#c0b5a1');
        b.box([0,.716,0],[1.79,.025,.74],'#6a645a');
        for(const x of [-.65,.65]){
          for(const z of [-.26,.26]){b.tube([x,0.04,z],[x,.72,z*.83],.019,'#7c8790',8,true);b.box([x,.033,z],[.09,.035,.085],'#30343a');}
          b.tube([x,.22,-.26],[x,.22,.26],.019,'#949ea6',8,true);
          b.tube([x,.20,-.26],[x,.70,.21],.014,'#6d7780',8,true);
        }
      }else if(comp.id==='room-poseur-table'){
        b.tube([0,.025,0],[0,.07,0],.30,'#545b65',28,true);
        b.tube([0,.07,0],[0,1.05,0],.035,'#a0a8b0',16,true);
        b.tube([0,1.04,0],[0,1.095,0],.35,'#ddd4c2',36,true);
        b.tube([0,1.03,0],[0,1.045,0],.352,'#615c53',36,true);
      }else if(comp.id==='room-buffet-table'){
        b.box([0,.78,0],[1.8,.055,.85],'#eee4d1');
        for(let i=0;i<18;i++){
          const x=-.85+i*.1;
          for(const side of [-1,1]){
            const z=side*(.41+(i%2)*.009);
            b.quad([x,.045,z],[x+.10,.045,z],[x+.10,.755,side*.42],[x,.755,side*.42],i%2?'#c2b29a':'#f1e8d8',[0,0,side]);
          }
        }
        for(const x of [-.9,.9])b.box([x,.40,0],[.03,.71,.83],'#e0d4c0');
        for(const x of [-.48,.12,.53]){b.box([x,.82,0],[.42,.028,.28],'#7d858c');b.box([x,.89,0],[.37,.12,.24],'#a7b1b6');b.tube([x-.05,.96,0],[x+.05,.96,0],.015,'#535a61',8,true);}
      }else if(comp.id==='room-dj-console'){
        b.box([0,.51,-.38],[2.4,1.0,.12],'#1a1f28');
        for(const x of [-1.14,1.14])b.box([x,.5,0],[.1,1,.87],'#20252c');
        b.box([0,.975,0],[2.4,.05,1.0],'#313640');
        b.box([0,.47,-.445],[2.16,.74,.025],'#252b37');
        for(let i=0;i<9;i++)b.box([-1.0+i*.25,.46,-.465],[.025,.65,.015],'#68717f');
        for(const x of [-1.19,1.19])b.box([x,.08,0],[.11,.13,.94],'#85909a');
      }else if(comp.id==='room-horn-sub'||comp.id==='room-horn-top'){
        const top=comp.id==='room-horn-top',h=top?.7:1.5,w=1.8,d=top?1.1:1.3;
        const z=d*.5;
        b.box([0,h*.5,-d*.5+.055],[w,h,.11],'#282a30');
        for(const x of [-w*.5+.055,w*.5-.055])b.box([x,h*.5,0],[.11,h,d],'#22252b');
        for(const y of [.055,h-.055])b.box([0,y,0],[w,.11,d],'#2b2e34');
        for(const x of [-.75,.75])for(const y of [.12,h-.12])b.box([x,y,z-.01],[.11,.09,.08],'#6d737b');
        if(top){
          for(const x of [-.48,.48]){
            b.box([x,h*.5,z-.16],[.78,.47,.08],'#080b11');
            b.tube([x,h*.5,z-.10],[x,h*.5,z-.07],.22,'#14191d',28,true);
            b.tube([x,h*.5,z-.055],[x,h*.5,z-.028],.12,'#343c42',20,true);
          }
        }else{
          // Recessed flared horn mouth and dark internal throat.
          b.box([0,h*.5,-.24],[.58,.62,.08],'#080b11');
          b.quad([-.78,.14,z],[.78,.14,z],[.29,.50,-.19],[-.29,.50,-.19],'#43474d',[0,1,0]);
          b.quad([-.78,h-.14,z],[-.29,h-.50,-.19],[.29,h-.50,-.19],[.78,h-.14,z],'#30333a',[0,-1,0]);
          b.quad([-.78,.14,z],[-.29,.50,-.19],[-.29,h-.50,-.19],[-.78,h-.14,z],'#383d43',[1,0,0]);
          b.quad([.78,.14,z],[.78,h-.14,z],[.29,h-.50,-.19],[.29,.50,-.19],'#383d43',[-1,0,0]);
        }
      }else if(comp.id==='room-stage-riser'){
        // Skirted platform, top is at .5 m on the editor grid.
        b.box([0,.43,0],[4,.14,3],'#2e3540');
        for(const x of [-1.88,1.88])for(const z of [-1.38,1.38])b.box([x,.22,z],[.12,.44,.12],'#a0a8b0');
        b.box([0,.20,1.47],[3.96,.40,.06],'#131720');b.box([0,.20,-1.47],[3.96,.40,.06],'#151923');
        for(const x of [-1.97,1.97])b.box([x,.20,0],[.06,.40,2.96],'#171b24');
        for(const x of [-2,2])b.box([x,.48,0],[.035,.055,3],'#828c98');
        for(const z of [-1.5,1.5])b.box([0,.48,z],[4,.055,.035],'#828c98');
        b.box([0,.502,0],[.018,.004,2.93],'#121820');
      }else if(comp.id==='room-laser-stand'){
        b.box([0,.045,0],[.68,.09,.68],'#313841');b.box([0,2.95,0],[.58,.10,.58],'#424b57');
        for(const x of [-.22,.22])for(const z of [-.22,.22])b.tube([x,.08,z],[x,2.91,z],.033,'#a4afba',10,true);
        for(let y=.1;y<2.68;y+=.55){for(const x of [-.22,.22])b.tube([x,y,-.22],[x,y+.55,.22],.018,'#75818b',8,true);for(const z of [-.22,.22])b.tube([-.22,y,z],[.22,y+.55,z],.018,'#75818b',8,true);}
      }else if(comp.id==='room-laser-fixture'){
        b.box([0,.105,0],[.36,.17,.33],'#20242b');
        b.box([0,.10,.17],[.33,.13,.018],'#11151a');
        b.box([.075,.105,.184],[.12,.042,.012],'#36646e');
        b.box([-.105,.12,.185],[.06,.026,.012],'#686c75');
        for(let i=0;i<7;i++)b.box([-.125+i*.041,.194,0],[.012,.01,.25],'#4b5159');
        b.tube([-.2,.17,0],[-.2,.29,0],.016,'#a0a8b0',8,true);b.tube([.2,.17,0],[.2,.29,0],.016,'#a0a8b0',8,true);b.tube([-.2,.29,0],[.2,.29,0],.016,'#a0a8b0',8,true);
      }else if(comp.id==='room-dancefloor-panel'){
        b.box([0,.022,0],[.998,.044,.998],'#55392b');
        const shades=['#b8844c','#c49459','#a86f3c','#d2a16b','#bd905b'];
        for(let ix=0;ix<4;ix++)for(let iz=0;iz<4;iz++){
          const horizontal=(ix+iz)%2===0;
          for(let strip=0;strip<3;strip++){
            const x=-.375+ix*.25+(horizontal?0:(strip-1)*.082),z=-.375+iz*.25+(horizontal?(strip-1)*.082:0);
            b.box([x,.046,z],horizontal?[.248,.006,.08]:[.08,.006,.248],shades[(ix*3+iz+strip)%shades.length]);
          }
        }
      }else b.box([0,.15,0],[.2,.3,.2],STEEL);
      break;
    }
    default:
      b.box([0, 0.15, 0], [0.2, 0.3, 0.2], STEEL);
      break;
  }

  return {
    body: b.build(),
    glow: glow ? glow.build() : null,
    glowType: glow ? glowType : null,
  };
}

/** Actual procedural Blueprint render for the inventory inspector. Owned geometry
 * and materials belong to the caller. No dummy geometry or socket changes. */
export function buildBlueprintInspectionModel(id:string):THREE.Group{
 const comp=requireComponent(id),geo=buildPieceGeometry(comp),g=new THREE.Group();
 const body=new THREE.Mesh(geo.body,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.46,metalness:.32}));
 body.castShadow=true;body.receiveShadow=false;g.add(body);
 if(geo.glow&&geo.glowType){
   const colors={led:[0x0a2e46,0x1ed7ff],lamp:[0xfff3c4,0xffd166],hoop:[0x3a1740,0xff8fe8]} as const;
   const [color,emissive]=colors[geo.glowType];
   g.add(new THREE.Mesh(geo.glow,new THREE.MeshStandardMaterial({color,emissive,emissiveIntensity:1.35,roughness:.3,metalness:0})));
 }
 return g;
}

/* ========================================================================== */
/* Scene                                                                      */
/* ========================================================================== */

type GroupKind = 'placed' | 'ghost' | 'target';

interface PieceItem {
  group: THREE.Group;
  piece: PlacedPiece;
  anchorM: THREE.Vector3;
}

interface ConfettiItem {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  spin: THREE.Vector3;
  scale: number;
  hue: THREE.Color;
}

export interface TrussSceneOptions {
  canvas: HTMLCanvasElement;
}

export class TrussScene {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly perspective: THREE.PerspectiveCamera;
  private readonly ortho: THREE.OrthographicCamera;
  private readonly raycaster = new THREE.Raycaster();
  private readonly groups: Record<GroupKind, THREE.Group> = {
    placed: new THREE.Group(),
    ghost: new THREE.Group(),
    target: new THREE.Group(),
  };
  private readonly previewGroup = new THREE.Group();
  private readonly hintGroup = new THREE.Group();
  private readonly cinematicGroup = new THREE.Group();
  private cinematicProps: CinematicPropSpec[] = [];
  private readonly items: Record<GroupKind, PieceItem[]> = { placed: [], ghost: [], target: [] };
  private readonly geoCache = new Map<string, PieceGeometry>();
  private readonly bodyMat: THREE.MeshStandardMaterial;
  private readonly ghostMat: THREE.MeshStandardMaterial;
  private readonly ghostStrongMat: THREE.MeshStandardMaterial;
  private readonly previewMat: THREE.MeshStandardMaterial;
  private readonly previewBadMat: THREE.MeshStandardMaterial;
  private readonly hintMat: THREE.MeshBasicMaterial;
  private readonly glowMats: Record<GlowType, THREE.MeshStandardMaterial>;
  private readonly floor: THREE.Mesh;
  private grid: THREE.GridHelper;
  private readonly hemi: THREE.HemisphereLight;
  private readonly sun: THREE.DirectionalLight;
  private readonly fill: THREE.DirectionalLight;
  private readonly selBox: THREE.Box3Helper;
  private readonly selectionAnchor = new THREE.Box3();
  private readonly confetti: THREE.InstancedMesh;
  private readonly confettiData: ConfettiItem[] = [];
  private readonly lightBeams: Array<{ cone: THREE.Mesh; material: THREE.MeshBasicMaterial; base: THREE.Color; phase: number }> = [];
  private readonly ledLights: THREE.PointLight[] = [];
  private theme: ThemeEnv = THEMES.warehouse;

  // Camera state
  private width = 1;
  private height = 1;
  private view: ViewId = 'iso';
  private camKind: 'play' | 'viewer' | 'showcase' = 'play';
  private yaw = 0.72;
  private pitch = 0.56;
  private dist = 18;
  private target = new THREE.Vector3(0, 1.2, 0);
  private fitDist = 18;
  private fitHalf = 4;
  private orthoZoom = 1;
  private pan = new THREE.Vector2(0, 0);
  private autoRotate = false;
  private celebrating = false;
  private celebrateTime = 0;
  readonly powerOn = new BlueprintPowerOn();
  private powerReduced = false;
  private powerOrbit: { azimuth: number; elapsed: number; baseDist: number; centre: THREE.Vector3; focus: THREE.Vector3; pushDist: number } | null = null;
  private powerView: { yaw: number; pitch: number; dist: number; target: THREE.Vector3;
    hemi: number; sun: number; fill: number } | null = null;
  private readonly logoTexture: THREE.Texture;
  private clock = 0;
  private explode = 0;
  private explodeFrom = { x: 0, z: 0 };
  private selectionKey: string | null = null;
  private previewKey: string | null = null;
  private hintKey: string | null = null;
  private disposed = false;
  private lastPlacedSig = '';
  private roomShell: THREE.Group | null = null;
  private roomGlow: THREE.Group | null = null;
  private readonly roomFx=new VenueEffectKit();
  private roomFxStart=0;
  private roomFxHeight=3;
  private roomFxReduced=false;
  private roomClub=false;
  private roomClubProfile:ClubProfile|undefined;
  private drumshedsRoom:DrumshedsId|undefined;
  private roomGrid:GridSize|null=null;
  private roomWorkLight: [number,number,number] | null=null;
  private house: HouseLights | null=null;
  private lastGhostSig = '';
  private lastTargetSig = '';
  private targetColourMode = false;
  private ghostStrong = false;
  private lastPreview: { piece: PlacedPiece; valid: boolean } | null = null;
  private lastHintPiece: PlacedPiece | null = null;
  private touringModelsRequested = new Set<string>();

  constructor(options: TrussSceneOptions) {
    const canvas = options.canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });siteLit(this.renderer,'hall',{plain:true,throws:true});keepPicture(this.renderer);
    this.renderer.setPixelRatio(Math.min(MAX_DPR, (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene.background = new THREE.Color(THEMES.warehouse.bg);
    this.scene.fog = new THREE.Fog(THEMES.warehouse.fog, 28, 88);

    this.perspective = new THREE.PerspectiveCamera(38, 1, 0.1, 220);
    this.ortho = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 220);
    this.logoTexture = new THREE.TextureLoader().load(blueprintKitAsset('images/cockney-entertainment-led-wall.png'));
    this.logoTexture.colorSpace = THREE.SRGBColorSpace;

    this.hemi = new THREE.HemisphereLight(0xa8d4ff, 0x243a5c, 1.35);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.7);
    this.sun.position.set(9, 16, 11);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 60;
    this.sun.shadow.camera.left = -14;
    this.sun.shadow.camera.right = 14;
    this.sun.shadow.camera.top = 14;
    this.sun.shadow.camera.bottom = -14;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.fill = new THREE.DirectionalLight(0x9fd0ff, 0.85);
    this.fill.position.set(-10, 7, -8);
    this.scene.add(this.fill);

    // Materials (all shared).
    this.bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.32 });
    this.ghostMat = new THREE.MeshStandardMaterial({
      color: 0x59d8ff,
      emissive: 0x1b6f9c,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      roughness: 0.6,
      metalness: 0,
    });
    this.ghostStrongMat = new THREE.MeshStandardMaterial({
      color: 0x7fe4ff,
      emissive: 0x2f9fd0,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      roughness: 0.5,
      metalness: 0,
    });
    this.previewMat = new THREE.MeshStandardMaterial({
      color: 0x7dffb0,
      emissive: 0x1f9e5c,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      roughness: 0.4,
      metalness: 0.1,
    });
    this.previewBadMat = new THREE.MeshStandardMaterial({
      color: 0xff7b7b,
      emissive: 0xb32626,
      emissiveIntensity: 0.8,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    });
    this.hintMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.55, depthWrite: false });
    this.glowMats = {
      led: new THREE.MeshStandardMaterial({ color: 0x0a2e46, emissive: 0x1ed7ff, emissiveIntensity: 1.35, roughness: 0.3, metalness: 0 }),
      lamp: new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffd166, emissiveIntensity: 1.7, roughness: 0.3, metalness: 0 }),
      hoop: new THREE.MeshStandardMaterial({ color: 0x3a1740, emissive: 0xff8fe8, emissiveIntensity: 1.5, roughness: 0.3, metalness: 0 }),
    };

    for (const kind of ['ghost', 'target', 'placed'] as GroupKind[]) {
      const g = this.groups[kind];
      g.name = `tm-${kind}`;
      g.visible = kind === 'placed';
      this.scene.add(g);
    }
    this.scene.add(this.previewGroup);
    this.scene.add(this.hintGroup);
    this.scene.add(this.cinematicGroup);
    this.previewGroup.visible = false;
    this.hintGroup.visible = false;

    // Floor + grid.
    const floorGeo = new THREE.PlaneGeometry(120, 120);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x1a3152, roughness: 0.96, metalness: 0.02 });
    this.floor = new THREE.Mesh(floorGeo, floorMat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = -0.012;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);
    this.grid = this.makeGrid('#2c5684', '#4c86bd');
    this.scene.add(this.grid);

    // Selection helper.
    this.selBox = new THREE.Box3Helper(new THREE.Box3(), new THREE.Color(0xffe066));
    this.selBox.visible = false;
    (this.selBox.material as THREE.LineBasicMaterial).depthTest = false;
    (this.selBox.material as THREE.LineBasicMaterial).transparent = true;
    (this.selBox.material as THREE.LineBasicMaterial).opacity = 0.95;
    this.scene.add(this.selBox);

    // Confetti (instanced quads, hidden until celebration).
    const confGeo = new THREE.PlaneGeometry(0.11, 0.2);
    const confMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false });
    this.confetti = new THREE.InstancedMesh(confGeo, confMat, MAX_CONFETTI);
    this.confetti.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.confetti.frustumCulled = false;
    this.confetti.visible = false;
    this.scene.add(this.confetti);
    const palette = ['#ffd166', '#ff5a87', '#36e0d0', '#8fe36a', '#7648ff', '#ff8a22', '#ffffff', '#59d8ff'];
    for (let i = 0; i < MAX_CONFETTI; i += 1) {
      this.confettiData.push({
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
        spin: new THREE.Vector3((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8),
        scale: 0.7 + Math.random() * 0.9,
        hue: new THREE.Color(palette[i % palette.length]),
      });
      this.confetti.setColorAt(i, this.confettiData[i].hue);
    }
    if (this.confetti.instanceColor) this.confetti.instanceColor.needsUpdate = true;

    void loadKitModels().then(() => {
      if (!this.disposed) this.refreshKitModels();
    });
    this.applyCamera();
  }

  private makeGrid(color: string, strong: string): THREE.GridHelper {
    const g = new THREE.GridHelper(48, 96, strong, color);
    g.position.y = 0.002;
    const mat = g.material as THREE.LineBasicMaterial;
    mat.transparent = true;
    mat.opacity = 0.5;
    mat.depthWrite = false;
    return g;
  }

  /* ---- Theme, resize ---- */

  setTheme(theme: StageTheme): void {
    const env = THEMES[theme] ?? THEMES.warehouse;
    this.theme = env;
    (this.scene.background as THREE.Color).set(env.bg);
    (this.scene.fog as THREE.Fog).color.set(env.fog);
    (this.floor.material as THREE.MeshStandardMaterial).color.set(env.floor);
    this.hemi.color.set(env.hemiSky);
    this.hemi.groundColor.set(env.hemiGround);
    this.scene.remove(this.grid);
    this.grid.geometry.dispose();
    (this.grid.material as THREE.Material).dispose();
    this.grid = this.makeGrid(env.grid, env.gridStrong);
    this.grid.visible=!this.roomShell;
    this.scene.add(this.grid);
  }

  /** Cutaway room shell is scenery, never part of the raycast or inventory. */
  setRoom(grid: {width:number;depth:number; height:number}|null, aisle = false, roomId?:string): void {
    this.setRoomShow(false,[]);
    if(this.roomShell){
      this.house?.full();this.house=null;
      this.scene.remove(this.roomShell);
      this.roomShell.traverse(o=>{
        if(o instanceof THREE.InstancedMesh)o.dispose();
        if(o instanceof THREE.Mesh||o instanceof THREE.LineSegments){
          o.geometry.dispose();
          const material=o.material as THREE.Material;
          if(material instanceof THREE.MeshStandardMaterial)material.map?.dispose();
          material.dispose();
        }
      });
      this.roomShell=null;
    }
    this.grid.visible=!grid;
    this.roomGrid=grid?{...grid}:null;
    const preset=ROOM_PRESETS.find(r=>r.id===roomId);this.roomClub=isClubRoom(preset);this.roomClubProfile=clubProfile(preset);
    const historic=historicalPrintworks(preset),lambden=isLambdenTheatre(preset),rocket=isRocketRoom(roomId);
    this.drumshedsRoom=isDrumsheds(preset)?preset!.id as DrumshedsId:undefined;
    const fog=this.scene.fog as THREE.Fog;fog.near=grid?(historic||this.drumshedsRoom?340:90):28;fog.far=grid?(historic||this.drumshedsRoom?760:170):88;
    this.perspective.far=historic||this.drumshedsRoom?900:220;this.perspective.fov=38;this.perspective.updateProjectionMatrix();
    if(!grid)return;
    const exact=this.drumshedsRoom?drumshedsDimensions(this.drumshedsRoom):undefined;
    const g=new THREE.Group(),w=exact?.[0]??grid.width*.5,d=exact?.[1]??grid.depth*.5,h=roomCeilingM(preset)??(rocket?grid.height*.5:this.roomClub?Math.min(4.8,grid.height*.5):Math.min(2.9,grid.height*.5));
    this.roomShell=g; this.scene.add(g);this.roomFxHeight=h;
    // Prioritise the real room GLBs while the older global catalogue warms.
    const roomIds=roomKitFor(preset).filter(id=>!pitVariant(id)&&!id.startsWith('prolight-')).map(id=>KIT_COMPONENT_MODELS[id]).filter(Boolean);
    void loadKitModels(roomIds).then(()=>{if(!this.disposed&&this.roomShell===g)this.refreshKitModels();});
    // All decorative repeating pieces share instanced meshes by material.
    // Surfaces own small generated tile maps; the kit objects and grid stay independent.
    const shellBatches=new Map<number,number[][]>();
    const box=(x:number,y:number,z:number,sx:number,sy:number,sz:number,color:number)=>{
      const list=shellBatches.get(color)??[];list.push([x,y,z,sx,sy,sz]);shellBatches.set(color,list);
    };
    const surface=(x:number,y:number,z:number,sx:number,sy:number,sz:number,floor:boolean,width:number,height:number)=>{
      const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),roomSurfaceMaterial(this.roomClubProfile,floor,width,height));
      m.position.set(x,y,z);m.receiveShadow=true;m.name=floor?'room-floor-finish':'room-wall-finish';g.add(m);
    };
    // Real grid and room sizes are unchanged. These are surface-only visual finishes.
    if(!rocket)surface(w/2,-.045,d/2,w,.085,d,true,w,d);
    const style=this.roomClubProfile,retro=style==='retro',theatre=style==='theatre',boxRoom=style==='box',press=style==='press',oldPress=style==='historic-press',club=this.roomClub;
    const border=theatre||lambden?0xb98a3a:club?0x3e4148:0x635140;
    for(const [x,z,sx,sz] of [[w/2,.15,w,.3],[w/2,d-.15,w,.3],[.15,d/2,.3,d],[w-.15,d/2,.3,d]])box(x,-.008,z,sx,.009,sz,border);
    if(!rocket){
    surface(w/2,h/2,-.13,w+.3,h,.2,false,w,h);
    surface(-.13,h/2,d/2,.2,h,d+.2,false,d,h);
    // Finish the exposed cutaway wall edges and top trim without creating obstructions.
    const edge=theatre||lambden?0xe0cda6:club?0x51555b:0xb8a58b;
    box(w/2,h+.006,-.126,w+.31,.06,.23,edge);
    box(-.126,h+.006,d/2,.23,.06,d+.21,edge);
    box(w+.075,h*.5,-.13,.10,h,.23,edge);
    box(-.13,h*.5,d+.075,.23,h,.10,edge);
    }
    if(rocket){addRocketArt(g,w,d,h,roomId==='rocket-classics-inspired');}
    else if(this.drumshedsRoom){g.add(buildDrumsheds(this.drumshedsRoom,w,d,h));}
    else if(lambden){g.add(buildLambdenAuditorium());}
    else if(historic){
      // Cutaway representation of the documented original industrial fabric;
      // rib spacing, partial gantries and columns are illustrative, not a survey.
      const steel=0x41474e,concrete=0x56565a,rail=0x696e73,pipe=0x34393b;
      if(oldPress){
        // High parallel hall with asymmetric cutaway to preserve editor access.
        for(let z=2;z<d-1;z+=5){
          box(.24,h/2,z,.38,h,.50,steel);
          box(w-.24,2.2,z,.36,4.4,.50,steel);
          box(w*.28,h-.45,z,w*.56,.42,.36,steel);
          box(w*.84,h-.45,z,w*.32,.42,.36,steel);
          // Suspended transverse rails hang noticeably below the roof.
          box(w/2,8.7,z,w-.8,.16,.31,0x383b40);
          for(const x of [1.2,w-1.2])box(x,12.4,z,.10,7.1,.10,steel);
          box(.55,5.0,z,.7,.22,1.3,steel);
        }
        // Walkways along both flanks, lower right flank shown in cutaway.
        for(const x of [1.05,w-1.05]){
          box(x,4.7,d/2,2.1,.20,d-2,steel);
          const inward=x<w/2?2.05:w-2.05;
          box(inward,5.72,d/2,.08,.09,d-2,rail);
          box(inward,5.27,d/2,.06,.07,d-2,rail);
          for(let z=2;z<d-1;z+=3)box(inward,5.23,z,.08,1,.08,rail);
          box(x,8.6,d/2,.14,.19,d-2,pipe);
        }
        for(let x=.65;x<w;x+=2.8)box(x,h*.55,.04,.13,h,.22,steel);
      }else{
        // Lower basement has a completely different silhouette and ceiling.
        for(let z=6;z<d-2;z+=6){
          for(const x of [.35,w-.35])box(x,h/2,z,.49,h,.49,concrete);
          box(w*.23,h-.12,z,w*.46,.23,.32,concrete);
          box(w*.83,h-.12,z,w*.34,.23,.32,concrete);
        }
        for(const x of [.55,.9,w-.6])box(x,h-.23,d/2,.14,.14,d-1,pipe);
        box(.09,1.35,d/2,.22,.18,d-1,pipe);
      }
    }else if(style==='bagleys-main'||style==='bagleys-gold'){
      addBagleysArchitecture(g,w,d,h,style==='bagleys-main');
    }else if(club){
      // Warehouse pilasters and masonry courses or contemporary steel ribbing.
      for(let x=1;x<w;x+=3.5){
        box(x,h*.5,-.03,.20,h,.22,retro?0x3d3736:0x78808a);
        box(x,h*.67,.025,1.32,.92,.07,retro?0x20292f:0x171f28);
        if(retro)for(const z of [-.38,0,.38])box(x,h*.67+z,.08,1.22,.045,.05,0x6d6762);
      }
      for(let z=1;z<d;z+=3.5){box(-.03,h*.5,z,.22,h,.20,retro?0x3d3736:0x78808a);}
      if(retro){for(let y=.3;y<h;y+=.35){box(w/2,y,-.025,w,.018,.02,0x3a3636);box(-.025,y,d/2,.02,.018,d,0x3a3636);}}
      else{for(let y of [.65,2.8,4.35])box(w/2,y,.04,w,.08,.06,0x73818d);}
      // Deep wall bays, recessed plant-room panels and visible service conduit.
      if(!theatre&&!boxRoom){
        const surround=retro?0x372b2a:0x303740,inside=retro?0x483d39:0x222b35;
        for(let x=1.65;x<w-.6;x+=3.5){
          box(x,h*.54,.035,1.58,.90,.12,surround);
          box(x,h*.54,.105,1.40,.74,.035,inside);
          for(let j=0;j<6;j++)box(x,h*.54-.28+j*.11,.13,1.28,.028,.03,retro?0x544643:0x4e5965);
        }
        for(let z=1.65;z<d-.6;z+=4.0){
          box(.035,h*.54,z,.12,.90,1.58,surround);
          box(.105,h*.54,z,.035,.74,1.40,inside);
          for(let j=0;j<6;j++)box(.13,h*.54-.28+j*.11,z,.03,.028,1.28,retro?0x544643:0x4e5965);
        }
        box(w/2,h*.82,.065,w-.20,.08,.10,0x33353a);
        box(.065,h*.82,d/2,.10,.08,d-.20,0x33353a);
      }
      // Original cutaway motifs distinguish the venue-inspired house shells.
      if(press){
        for(let z=2;z<d;z+=4){
          box(.23,h*.5,z,.22,h,.42,0x88919a);
          // Short overhead rig ribs keep the cutaway roof open.
          box(w*.20,h-.12,z,w*.4,.16,.24,0x747f8d);
        }
        for(let x=1.5;x<w;x+=3)box(x,h-.34,.45,.28,.4,1.2,0x8998a4);
      }
      if(theatre){
        for(const y of [2.3,3.7]){
          box(.45,y,d*.50,.9,.18,d*.9,0xe0cda6);box(.9,y+.25,d*.50,.08,.48,d*.86,0x571e39);
          box(w*.5,y,.45,w*.88,.18,.9,0xe0cda6);box(w*.5,y+.25,.9,w*.86,.48,.08,0x571e39);
          for(let z=1;z<d;z+=1.5)box(.94,y+.3,z,.06,.34,.09,0xe2a83c);
        }
        for(const x of [w*.5-3,w*.5+3])box(x,1.9,.72,.36,3.8,.46,0xe0cda6);
        box(w*.5,3.8,.72,6.7,.40,.43,0xe0cda6);
        box(w*.5,3.5,.73,5.9,.24,.34,0x571e39);
        // Recessed plum and teal panels below the first balcony, not stage equipment.
        for(let x=.9;x<w-.45;x+=1.8){
          box(x,1.12,.046,1.53,1.65,.11,0x571e39);
          box(x,1.12,.11,1.31,1.42,.025,0x1b6a66);
          for(const side of [-1,1]){
            box(x+side*.73,1.12,.125,.045,1.63,.05,0xb79049);
            box(x,1.12+side*.78,.125,1.46,.045,.05,0xb79049);
          }
        }
        for(let z=.9;z<d-.45;z+=1.8){
          box(.046,1.12,z,.11,1.65,1.53,0x4b1a32);
          box(.11,1.12,z,.025,1.42,1.31,0x185f5b);
          for(const side of [-1,1]){
            box(.125,1.12,z+side*.73,.05,1.63,.045,0xb79049);
            box(.125,1.12+side*.78,z,.05,.045,1.46,0xb79049);
          }
        }
      }
      if(boxRoom){
        for(let z=1;z<d;z+=1.4)box(.02,h*.5,z,.11,h*.80,1.22,0x171922);
        for(let x=1;x<w;x+=1.4)box(x,h*.5,.035,1.22,h*.80,.11,0x171922);
        box(w*.50,2.6,.15,w*.88,.12,.18,0x856334);
      }
      if(style==='industrial'&&roomId==='drumsheds-inspired'){
        for(let x=2;x<w;x+=5)box(x,h*.66,.10,2.1,1.3,.12,0x2a4859);
        for(const z of [3,8,13,18])if(z<d){box(.16,h-.3,z,.28,.45,1.7,0x75818d);box(w*.18,h-.3,z,w*.36,.21,.20,0x657180);}
      }
    }
    if(!this.roomClub){
      const gala=roomId==='gala';
      const shadow=gala?0x977956:0x9ba3a5,trim=gala?0xb69a69:0x9eaaa9,lower=gala?0x80664c:0x64747a;
      const inset=gala?0xd9c6a5:0xc5d0ce,base=gala?0xb49870:0x8e9ea0;
      // Warm inset wainscot, crown, and two-level wall paneling on both cutaway walls.
      box(w/2,.43,.012,w,.82,.06,lower);
      box(.012,.43,d/2,.06,.82,d,lower);
      for(const y of [.07,.84,h-.13,h-.06]){
        box(w/2,y,.058,w,.06,.08,trim);
        box(.058,y,d/2,.08,.06,d,trim);
      }
      const bay=2.4;
      for(let x=1.2;x<w-.65;x+=bay){
        // Tall raised wall panel and a contrasting lower panel with narrow beveled-looking trim.
        box(x,1.66,.033,2.08,1.36,.06,shadow);
        box(x,1.66,.067,1.93,1.20,.04,inset);
        for(const e of [-1,1]){
          box(x+e*1.00,1.66,.094,.038,1.30,.04,trim);
          box(x,1.66+e*.65,.094,2.0,.038,.04,trim);
        }
        box(x,.42,.073,1.98,.64,.05,base);
        box(x,.42,.105,1.78,.46,.04,lower);
        // Decorative wall sconce follows the fixed wall only; does not trigger show power.
        if(gala){
          box(x,1.72,.123,.14,.31,.08,0x9b7d4c);
          box(x,1.70,.177,.105,.21,.09,0xffdda1);
          box(x,1.84,.177,.14,.035,.10,0xb79359);
        }
        box(x-1.12,1.50,.069,.085,2.76,.075,trim);
      }
      for(let z=1.2;z<d-.65;z+=bay){
        box(.033,1.66,z,.06,1.36,2.08,shadow);
        box(.067,1.66,z,.04,1.20,1.93,inset);
        for(const e of [-1,1]){
          box(.094,1.66,z+e*1.0,.04,1.30,.038,trim);
          box(.094,1.66+e*.65,z,.04,.038,2.0,trim);
        }
        box(.073,.42,z,.05,.64,1.98,base);
        box(.105,.42,z,.04,.46,1.78,lower);
        if(gala){
          box(.123,1.72,z,.08,.31,.14,0x9b7d4c);
          box(.177,1.70,z,.09,.21,.105,0xffdda1);
          box(.177,1.84,z,.10,.035,.14,0xb79359);
        }
        box(.069,1.50,z-1.12,.075,2.76,.085,trim);
      }
    }
    const skirting=theatre||lambden?0x3a2620:club?0x34383f:0x665441;
    box(w/2,.12,-.005,w,.24,.07,skirting);
    box(.0,.12,d/2,.07,.24,d,skirting);
    // Near/right wall cut away for clear interactive access; doorway posts and
    // golden threshold identify the actual entrance without blocking the view.
    box(w/2-1.05,.35,d+.025,.15,.7,.15,0xbda780);
    box(w/2+1.05,.35,d+.025,.15,.7,.15,0xbda780);
    box(w/2,.003,d-.18,2,.014,.35,0xb59b63);
    box(w/2,.002,d-.53,w-.25,.01,.85,0x677a81);
    if(aisle)box(w/2,.004,(d+3)/2,1.2,.012,d-3,0x677a81);
    // Batch all repeat modules per material to keep decorated cutaways mobile-friendly.
    for(const [color,rows] of shellBatches){
      const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color,roughness:.82}),rows.length);
      const mx=new THREE.Matrix4();for(const [i,[x,y,z,sx,sy,sz]] of rows.entries()){mx.makeScale(sx,sy,sz);mx.setPosition(x,y,z);mesh.setMatrixAt(i,mx);}
      mesh.receiveShadow=true;mesh.computeBoundingSphere();g.add(mesh);
    }
    // Light grid lines subtly mark the real half-metre editor grid.
    const pts:number[]=[];
    for(let x=0;x<=w;x+=.5)pts.push(x,.014,0,x,.014,d);
    for(let z=0;z<=d;z+=.5)pts.push(0,.014,z,w,.014,z);
    if(lambden){
      const y=THEATRE_STAGE.height+.014;
      for(let x=Math.ceil(THEATRE_STAGE.left*2)/2;x<THEATRE_STAGE.right;x+=.5)pts.push(x,y,THEATRE_STAGE.near,x,y,THEATRE_STAGE.far);
      for(let z=Math.ceil(THEATRE_STAGE.near*2)/2;z<THEATRE_STAGE.far;z+=.5)pts.push(THEATRE_STAGE.left,y,z,THEATRE_STAGE.right,y,z);
    }
    const lines=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pts,3)),new THREE.LineBasicMaterial({color:this.roomClub?0xa2b2bc:0x314755,transparent:true,opacity:this.roomClub?.22:.32}));
    lines.name='room-edit-grid';g.add(lines);
  }

  private roomRotorAngle(angle:number):void{
    // Rotate only the named per-instance rotor on an authored game fixture;
    // shared GLB resources and supporting frame transforms remain untouched.
    for(const item of this.items.placed){
      if(item.piece.componentId!=='prolight-mirror-ball')continue;
      const rotor=item.group.getObjectByName('mirror-ball-rotor');
      if(rotor)rotor.rotation.y=(rotor.userData.roomRotorBaseY??=rotor.rotation.y)+angle;
    }
  }

  /** Preview the installed uplights only; cosmetic game lighting, not power validation. */
  setRoomShow(active:boolean,pieces:PlacedPiece[]):void{
    this.roomFx.stop();this.roomRotorAngle(0);
    if(this.roomGlow){this.scene.remove(this.roomGlow);this.roomGlow.traverse(o=>{if(o instanceof THREE.InstancedMesh)o.dispose();if(o instanceof THREE.Mesh||o instanceof THREE.LineSegments){o.geometry.dispose();(o.material as THREE.Material).dispose();}else if(o instanceof THREE.Sprite){o.material.map?.dispose();o.material.dispose();}});this.roomGlow=null;}
    if(this.roomWorkLight){[this.hemi.intensity,this.sun.intensity,this.fill.intensity]=this.roomWorkLight;this.roomWorkLight=null;}
    if(!active)this.house?.up();
    const editGrid=this.roomShell?.getObjectByName('room-edit-grid');if(editGrid)editGrid.visible=!active;
    const lambden=this.roomClubProfile==='lambden-theatre',envelope=this.roomShell?.getObjectByName('lambden-show-envelope');
    if(envelope)envelope.visible=active;
    if(lambden&&!active){this.perspective.fov=38;this.perspective.updateProjectionMatrix();}
    if(!active||!this.roomShell)return;
    // The theatre fades on its own fader, which also remembers the light to build by.
    if(lambden)this.house??=new HouseLights({hemi:this.hemi,sun:this.sun,fill:this.fill},[this.hemi.intensity,this.sun.intensity,this.fill.intensity],[.65*HOUSE_LIGHT,.48*HOUSE_LIGHT,.60*HOUSE_LIGHT],this.roomShell);
    else this.roomWorkLight=[this.hemi.intensity,this.sun.intensity,this.fill.intensity];
    const archivalRoom=this.roomClubProfile==='historic-press'||this.roomClubProfile==='inkwells';
    const drumsheds=Boolean(this.drumshedsRoom);
    if(!lambden){this.hemi.intensity=(archivalRoom||drumsheds)?.58:this.roomClub?.40:.72;this.sun.intensity=(archivalRoom||drumsheds)?.49:this.roomClub?.37:.55;this.fill.intensity=(archivalRoom||drumsheds)?.55:this.roomClub?.44:.52;}
    const group=new THREE.Group();this.roomGlow=group;this.scene.add(group);
    if(this.roomGrid){
      if(!this.roomFx.group.parent)this.scene.add(this.roomFx.group);
      this.roomFxStart=this.clock;this.roomFxReduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.roomFx.start(pieces.map(p=>({id:p.componentId,position:[p.anchor[0]*.5,p.anchor[1]*.5,p.anchor[2]*.5],yaw:-p.orientation*Math.PI*.5})),
        {minX:0,maxX:this.roomGrid.width*.5,minY:0,maxY:this.roomFxHeight,minZ:0,maxZ:this.roomGrid.depth*.5},
        {mobile:matchMedia('(max-width:760px)').matches,reducedMotion:this.roomFxReduced});
    }
    const colors=this.roomClub?(this.roomClubProfile==='bagleys-gold'?[0xffa24b,0xdd583e,0x9f67ef]:this.roomClubProfile==='bagleys-main'?[0x9856ff,0xe948ab,0x48bbeb]:this.roomClubProfile==='retro'?[0xef389e,0x332cf9,0x24a65d]:(this.roomClubProfile==='theatre'||lambden)?[0xffb04a,0x24b8a6,0xc2417e]:[0xe83f90,0x795cff,0x20b7ff]):[0xfeb868,0xa77dff,0x69c5ff];
    for(const [i,p] of pieces.filter(p=>p.componentId==='light-led-uplight-bar'||p.componentId==='festival-light-profile').slice(0,8).entries()){
      const color=colors[i%colors.length],x=p.anchor[0]*.5,z=p.anchor[2]*.5;
      const lamp=new THREE.PointLight(color,p.componentId==='festival-light-profile'?26:12,8,1.6);lamp.position.set(x,p.anchor[1]*.5+(p.componentId==='festival-light-profile'?1.35:.75),z);group.add(lamp);
      if(p.componentId==='light-led-uplight-bar'){const lens=new THREE.Mesh(new THREE.BoxGeometry(.67,.015,.13),new THREE.MeshBasicMaterial({color}));
      lens.position.set(x,p.anchor[1]*.5+.14,z);lens.rotation.y=p.orientation*Math.PI/2;group.add(lens);}
    }
    if(this.roomClub&&this.roomGrid){
      const exact=this.drumshedsRoom?drumshedsDimensions(this.drumshedsRoom):undefined;
      const w=exact?.[0]??this.roomGrid.width*.5,d=exact?.[1]??this.roomGrid.depth*.5;
      if(lambden){
        // Warm architectural accent washes and a small amount of glow, not a real lighting plot.
        const accent=new THREE.PointLight(0xffa95b,45,13,1.45);accent.position.set(6.5,8.6,10.3);group.add(accent);
        const audienceAccent=new THREE.PointLight(0xffc27a,30,14,1.5);audienceAccent.position.set(6.5,6.2,17.6);group.add(audienceAccent);
        this.house?.down([[accent,45*HOUSE_LIGHT],[audienceAccent,30*HOUSE_LIGHT]]);
      }
      // Illustrative house-light bars distinguish the former printing halls.
      // Energise only the show preview once the player installs show lights.
      if(archivalRoom||drumsheds){
        const low=this.roomClubProfile==='inkwells',height=drumsheds?this.roomFxHeight:low?2.7:16.8;
        // A complete enclosure during the walkthrough, with roof/right wall
        // removed again on exit so the plan remains directly editable.
        for(const [sx,sy,sz,x,y,z] of [[w,.14,d,w/2,height+.07,d/2],[.15,height,d,w+.075,height/2,d/2],[w,height,.15,w/2,height/2,d+.075]]){
          const shell=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),new THREE.MeshStandardMaterial({color:low?0x35363b:0x24282e,roughness:.9}));
          shell.position.set(x,y,z);shell.receiveShadow=true;group.add(shell);
        }
      }
      if(drumsheds&&pieces.some(p=>p.componentId==='festival-light-profile')){
        // Original scenic house strips along a limited set of ceiling ribs. Only in show mode.
        const palette=[0x44a5ff,0x8355ff,0xe646a6],n=this.drumshedsRoom==='drumsheds-x'?10:7;
        for(let k=0;k<palette.length;k++){
          const bars=new THREE.InstancedMesh(new THREE.BoxGeometry(this.drumshedsRoom==='drumsheds-x'?2.4:1.2,.065,.13),new THREE.MeshBasicMaterial({color:palette[k]}),n*5);
          const m=new THREE.Matrix4();let j=0;
          for(let i=0;i<n;i++)for(let ix=0;ix<5;ix++){m.makeTranslation(w*.5+(ix-2)*(this.drumshedsRoom==='drumsheds-x'?4.8:2),this.roomFxHeight-.56,2+i*(this.drumshedsRoom==='drumsheds-x'?5:3)+k*.34);bars.setMatrixAt(j++,m);}
          bars.computeBoundingSphere();bars.name='drumsheds-house-glow';group.add(bars);
        }
        for(let j=0;j<3;j++){const lamp=new THREE.PointLight(palette[j],55,16,1.5);lamp.position.set(w/2,this.roomFxHeight-.85,6+j*6);group.add(lamp);}
      }
      if(archivalRoom&&pieces.some(p=>p.componentId==='festival-light-profile')){
        const low=this.roomClubProfile==='inkwells',barY=low?2.48:8.53;
        const palette=low?[0xF9A065,0xD34D34,0xFFD1A1]:[0xffbc75,0xff534b,0xffffff,0x829fff];
        const spans=low?Math.min(26,Math.floor(d/6)):Math.floor(d/5);
        const rows=new Map<number,number[][]>();
        for(let i=0;i<spans;i++){
          const z=low?6+i*6:2+i*5;if(z>d-2)break;
          const color=palette[i%palette.length],m=rows.get(color)??[];
          for(let x=1.2;x<w-1;x+=1.25)m.push([x,barY,z]);rows.set(color,m);
        }
        for(const [color,points] of rows){
          const strips=new THREE.InstancedMesh(new THREE.BoxGeometry(low?.61:1.05,.06,low?.12:.13),new THREE.MeshBasicMaterial({color}),points.length);
          const m=new THREE.Matrix4();for(const [i,[x,y,z]] of points.entries()){m.makeTranslation(x,y,z);strips.setMatrixAt(i,m);}
          strips.name='historic-house-light-bars';strips.computeBoundingSphere();group.add(strips);
        }
        // A small number of lamps and downlight cones signal the installed
        // display without hundreds of dynamic lights on mobile.
        for(let i=0;i<4;i++){
          const z=3+i*(low?5:8),color=palette[i%palette.length];
          const lamp=new THREE.PointLight(color,low?10:36,low?7:16,1.55);lamp.position.set(w/2,barY-.25,z);group.add(lamp);
          if(!low){
            const beam=new THREE.Mesh(new THREE.ConeGeometry(2.2,barY-1.2,12,1,true),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.035,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,depthWrite:false}));
            beam.position.set(w/2,(barY+1.2)*.5,z);group.add(beam);
          }
        }
      }
      // Decorative virtual effect fan originates only at separately placed fixtures.
      for(const [i,p] of pieces.filter(p=>p.componentId==='room-laser-fixture').slice(0,6).entries()){
        const yaw=p.orientation*Math.PI*.5;
        const origin=new THREE.Vector3(p.anchor[0]*.5+Math.sin(yaw)*.185+.075*Math.cos(yaw),p.anchor[1]*.5+.105,p.anchor[2]*.5+Math.cos(yaw)*.185-.075*Math.sin(yaw));
        const fan:number[]=[],surface:number[]=[];let previous:THREE.Vector3|undefined;
        for(let n=0;n<11;n++){
          const ray=yaw+(n-5)*.13,dx=Math.sin(ray),dz=Math.cos(ray);
          const tx=dx>.001?(w-.3-origin.x)/dx:dx<-.001?(.3-origin.x)/dx:Number.POSITIVE_INFINITY;
          const tz=dz>.001?(d-.3-origin.z)/dz:dz<-.001?(.3-origin.z)/dz:Number.POSITIVE_INFINITY;
          const t=Math.max(0,Math.min(tx,tz));
          const targetY=p.anchor[1]>0?2.15+Math.abs(n-5)*.12:2.5+Math.abs(n-5)*.18;
          const target=new THREE.Vector3(origin.x+dx*t,this.roomClubProfile==='inkwells'?Math.min(2.55,targetY):targetY,origin.z+dz*t);
          fan.push(origin.x,origin.y,origin.z,target.x,target.y,target.z);if(previous)surface.push(origin.x,origin.y,origin.z,previous.x,previous.y,previous.z,target.x,target.y,target.z);previous=target;}
        const lines=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(fan,3)),new THREE.LineBasicMaterial({color:[0x39ffc2,0x537fff,0xff51b7][i%3],transparent:true,opacity:.78,blending:THREE.AdditiveBlending,depthWrite:false}));
        group.add(lines);
        if(p.anchor[1]>0){
          const beam=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(surface,3)),new THREE.MeshBasicMaterial({color:[0x39ffc2,0x537fff,0xff51b7][i%3],side:THREE.DoubleSide,transparent:true,opacity:.035,depthWrite:false,blending:THREE.AdditiveBlending}));
          group.add(beam);
        }
      }
      // Stylised non-physical atmospheric haze from installed hazer(s).
      for(const p of pieces.filter(p=>p.componentId==='stage-hazer').slice(0,4)){
        const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
        const ctx=canvas.getContext('2d');
        if(ctx){ const grad=ctx.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'rgba(150,159,194,.60)');grad.addColorStop(.5,'rgba(150,159,194,.23)');grad.addColorStop(1,'rgba(150,159,194,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
          const tex=new THREE.CanvasTexture(canvas);
          const haze=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,opacity:this.roomClubProfile==='retro'||this.roomClubProfile==='bagleys-main'?.46:.30,depthWrite:false,color:0xbac5ff}));
          haze.scale.set(archivalRoom||drumsheds?Math.min(w*.93,12):w*.63,drumsheds?Math.min(4,this.roomFxHeight):archivalRoom?(this.roomClubProfile==='inkwells'?3.4:10):d*.38,1);haze.position.set(p.anchor[0]*.5,drumsheds?2:archivalRoom?(this.roomClubProfile==='inkwells'?1.7:4):1.5,Math.min(d-2,p.anchor[2]*.5+(archivalRoom||drumsheds?5:d*.20)));group.add(haze);
        }
      }
      const ledWall=pieces.filter(p=>p.componentId==='festival-led-outdoor').slice(0,lambden?48:drumsheds?24:12);
      // Each physical cabinet remains placed separately. The theatre show uses
      // a continuous authored abstract graphic in wall coordinates, not a
      // separate random colour per cabinet or a floating replacement screen.
      for(const [i,p] of ledWall.entries()){
        const geo=new THREE.PlaneGeometry(.88,.88,lambden?8:1,lambden?8:1),yaw=p.orientation*Math.PI*.5;
        if(lambden){
          const pos=geo.getAttribute('position'),colors:number[]=[];
          const dark=new THREE.Color(0x171149),violet=new THREE.Color(0x5538c4),cyan=new THREE.Color(0x58cdef),rose=new THREE.Color(0xf253ba);
          for(let v=0;v<pos.count;v++){
            const x=p.anchor[0]*.5+Math.cos(yaw)*pos.getX(v),y=p.anchor[1]*.5+.49+pos.getY(v);
            const ring=Math.abs(Math.hypot((x-6.5)*.68,(y-3.1)*.95)-1.52),wave=Math.abs(y-3.15-.8*Math.sin((x-6.5)*.62));
            const c=dark.clone().lerp(violet,.31+.24*Math.cos(x*.9-y*.6));
            c.lerp(cyan,Math.exp(-12*ring)*.94);c.lerp(rose,Math.exp(-12*wave)*.92);colors.push(c.r,c.g,c.b);
          }
          geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
        }
        const face=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:lambden?0xffffff:[0x5239be,0x4d81de,0xdb3f98][i%3],vertexColors:lambden,side:THREE.DoubleSide,transparent:true,opacity:lambden?.95:.9}));
        face.position.set(p.anchor[0]*.5+Math.sin(yaw)*.13,p.anchor[1]*.5+.49,p.anchor[2]*.5+Math.cos(yaw)*.13);face.rotation.y=yaw;group.add(face);
      }
      const booth=pieces.find(p=>p.componentId==='room-dj-console');
      if(booth){
        // DJ silhouette stands behind the actual booth; just cosmetic stage dressing.
        const yaw=booth.orientation*Math.PI*.5,base=booth.anchor[1]*.5;
        const dj=new THREE.Group();
        const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.18,.89,3,8),new THREE.MeshStandardMaterial({color:0x25232a,roughness:.8}));torso.position.y=.625;dj.add(torso);
        const head=new THREE.Mesh(new THREE.SphereGeometry(.135,8,6),new THREE.MeshStandardMaterial({color:0xa58b78,roughness:.9}));head.position.y=1.38;dj.add(head);dj.scale.setScalar(1.15);/* 1.74 m, feet on the floor */
        const standBack=-.75;dj.position.set(booth.anchor[0]*.5+Math.sin(yaw)*standBack,base,booth.anchor[2]*.5+Math.cos(yaw)*standBack);dj.rotation.y=yaw;group.add(dj);
        // Batched silhouettes avoid expensive individual animated people.
        const archival=this.roomClubProfile==='historic-press'||this.roomClubProfile==='inkwells'||drumsheds, crowdMax=archival?1200:lambden?340:280;
        const body=new THREE.InstancedMesh(new THREE.CapsuleGeometry(ROOM_GUEST.radius,ROOM_GUEST.body,3,6),new THREE.MeshStandardMaterial({color:0x343341,roughness:.9}),crowdMax);
        const heads=new THREE.InstancedMesh(new THREE.SphereGeometry(ROOM_GUEST.head,7,5),new THREE.MeshStandardMaterial({color:0x8b766e,roughness:.9}),crowdMax);
        const matrix=new THREE.Matrix4();let num=0;
        const cols=drumsheds?Math.min(38,Math.max(8,Math.floor(w/.8))):archival?Math.max(5,Math.floor((w-2)/.75)):Math.max(9,Math.min(19,Math.floor(w/.95))), rows=drumsheds?Math.min(32,Math.max(8,Math.floor(d/.9))):archival?Math.min(115,Math.floor((d-8)/.9)):(lambden?Math.max(6,Math.min(18,Math.floor((d-12)/.75))):Math.max(6,Math.min(15,Math.floor((d-8)/.85))));
        for(let ix=0;ix<cols;ix++)for(let iz=0;iz<rows;iz++){
          const fieldW=this.drumshedsRoom==='drumsheds-x'?Math.min(w-4,42):w-4,fieldD=this.drumshedsRoom==='drumsheds-x'?Math.min(d-8,42):d-(lambden?12:8);
          const x=(w-fieldW)*.5+fieldW*(ix+.3+((iz*13+ix*7)%9)/15)/cols,z=(lambden?9.2:5)+fieldD*(iz+.25+((ix*11+iz*9)%7)/15)/rows;
          if(num>=crowdMax||pieces.some(p=>{const r=roomFootprint(p);return r&&x>r.left-.55&&x<r.right+.55&&z>r.near-.55&&z<r.far+.55;}))continue;
          const variation=roomGuestSize(ix,iz,archival||lambden);
          matrix.makeScale(variation,variation,variation);matrix.setPosition(x,ROOM_GUEST.bodyY*variation,z);body.setMatrixAt(num,matrix);
          matrix.setPosition(x,ROOM_GUEST.headY*variation,z);heads.setMatrixAt(num,matrix);
          if(archival||lambden){body.setColorAt(num,new THREE.Color([0x92929a,0x726d74,0x685a68,0xc5b9b6,0x575861][(ix*3+iz*7)%5]));heads.setColorAt(num,new THREE.Color([0xb38b76,0xd8c0aa,0x8a6557,0xcfa280][(ix*7+iz*5)%4]));}num++;
        }
        body.count=heads.count=num;body.name='room-crowd-bodies';heads.name='room-crowd-heads';group.add(body,heads);
      }
    }
  }

  /** Local afterfilm captures the same scene and restores the editing camera. */
  beginRoomFilm(grid:GridSize,reduced:boolean,plan:readonly AfterfilmShot[]=DEFAULT_AFTERFILM_SHOTS):{frame:(progress:number)=>void;restore:()=>void}{
    const saved={fov:this.perspective.fov,target:this.target.clone(),view:this.view,yaw:this.yaw,pitch:this.pitch,dist:this.dist,fitDist:this.fitDist,fitHalf:this.fitHalf,pan:this.pan.clone(),orthoZoom:this.orthoZoom,autoRotate:this.autoRotate};
    this.setViewerFrame();this.fitRoom(grid);this.view='iso';this.autoRotate=false;
    const distance=this.fitDist;
    const frame=(progress:number)=>{
      if(this.disposed)return;
      const shot=sampleAfterfilmShot(plan,progress),t=shot.eased;
      if(this.roomClubProfile==='lambden-theatre'&&this.roomGlow){
        this.perspective.fov=this.width<this.height?90:67;this.perspective.updateProjectionMatrix();
        this.target.set(6.5,5.45,6.6);
        this.yaw=reduced?.006:shot.id==='detail'?.05-.05*t:shot.id==='wide-orbit'?-.045+.09*t:.005;
        this.pitch=-.055;this.dist=shot.id==='detail'?11.9+1.4*t:13.4+.2*t;
      }
      else if(reduced){this.yaw=.7;this.pitch=.84;this.dist=distance;}
      else if(shot.id==='fly-in'){this.yaw=.35+.16*t;this.pitch=1.08-.32*t;this.dist=distance*(1.28-.33*t);}
      else if(shot.id==='wide-orbit'){this.yaw=.51+.44*t;this.pitch=.76-.05*t;this.dist=distance*(.95-.04*t);}
      else if(shot.id==='detail'){this.yaw=.96-.13*t;this.pitch=.69+.06*t;this.dist=distance*(.73+.035*t);}
      else{this.yaw=.83-.16*t;this.pitch=.75+.1*t;this.dist=distance*(.765+.24*t);}
      this.applyCamera();this.render();
    };
    frame(0);
    return {frame,restore:()=>{
      if(this.disposed)return;
      this.perspective.fov=saved.fov;this.perspective.updateProjectionMatrix();this.target.copy(saved.target);this.view=saved.view;this.yaw=saved.yaw;this.pitch=saved.pitch;this.dist=saved.dist;this.fitDist=saved.fitDist;this.fitHalf=saved.fitHalf;this.pan.copy(saved.pan);this.orthoZoom=saved.orthoZoom;this.autoRotate=saved.autoRotate;this.applyCamera();
    }};
  }

  fitRoom(grid:{width:number;depth:number;height:number}):void{
    const span=Math.max(grid.width,grid.depth)*.5;
    this.target.set(grid.width*.25,.35,grid.depth*.25);
    this.fitDist=span*(this.width<this.height?4.05:1.95)+3;this.fitHalf=span*.65+1;this.dist=this.fitDist;this.pan.set(0,0);
    this.orthoZoom=1;this.yaw=.7;this.pitch=.8;
    if(this.drumshedsRoom){this.yaw=.36;this.pitch=1.15;this.fitDist=span*(this.width<this.height?3.2:1.95)+3;this.dist=this.fitDist;}
    else if(this.roomClubProfile==='historic-press'||this.roomClubProfile==='inkwells'){
      this.yaw=.23;this.pitch=1.19;this.fitDist=span*(this.width<this.height?2.1:1.95)+3;this.dist=this.fitDist;
    }
    this.applyCamera();
  }

  /** Director-style stage view from the virtual crowd, while keeping orbit controls. */
  fitClubShow(grid:GridSize):void{
    this.fitRoom(grid);this.view='iso';this.target.set(grid.width*.25,1.0,grid.depth*.225);
    const rocketHall=this.roomShell?.getObjectByName('rocket-great-hall-architecture');
    const rocketClassics=this.roomShell?.getObjectByName('rocket-classics-architecture');
    if(rocketHall||rocketClassics){
      this.target.set(grid.width*.25,rocketHall?2.8:1.5,3);
      this.yaw=.11;this.pitch=rocketHall?.17:.12;this.dist=rocketHall?42:32;
    }else if(this.drumshedsRoom){
      const x=this.drumshedsRoom==='drumsheds-x',z=this.drumshedsRoom==='drumsheds-z';this.target.set(grid.width*.25,z?1.45:x?3.1:2.2,4);this.yaw=.02;this.pitch=z?.025:x?.055:.04;this.dist=z?13:x?36:28;
    }else if(this.roomClubProfile==='lambden-theatre'){
      this.target.set(6.5,5.45,6.6);this.yaw=.005;this.pitch=-.055;this.dist=13.6;
      this.perspective.fov=this.width<this.height?90:67;this.perspective.updateProjectionMatrix();
    }else if(this.roomClubProfile==='historic-press'||this.roomClubProfile==='inkwells'){
      const low=this.roomClubProfile==='inkwells';
      this.target.set(grid.width*.25,low?1.45:4.1,3.5);
      this.yaw=.023;this.pitch=low?.013:.064;this.dist=low?30:46;
    }else if(this.roomClubProfile==='bagleys-main'||this.roomClubProfile==='bagleys-gold'){
      this.target.set(grid.width*.25,2.3,3.5);this.yaw=.08;this.pitch=.16;this.dist=this.width<this.height?grid.width*.63:grid.depth*.5-3;
    }else{this.yaw=.19;this.pitch=.47;this.dist=this.fitDist*(grid.width>=grid.depth?.95:.92);}
    this.applyCamera();
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    this.renderer.setPixelRatio(Math.min(MAX_DPR, (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1));
    this.renderer.setSize(this.width, this.height, false);
    this.perspective.aspect = this.width / this.height;
    this.perspective.updateProjectionMatrix();
    this.applyOrtho();
  }

  /** Re-centre the full-canvas projection in the uncovered viewer stage. `zoom` sets the size outright. */
  setViewerFrame(frame?: { x: number; y: number; width: number; height: number; zoom?: number }): void {
    const usable = frame && frame.width > 0 && frame.height > 0;
    for (const camera of [this.perspective, this.ortho]) {
      if (usable) {
        camera.zoom = frame.zoom ?? Math.max(0.2, Math.min(1, 1.12 * frame.width / this.width, 1.48 * frame.height / this.height));
        camera.setViewOffset(this.width, this.height,
          this.width / 2 - frame.x, this.height / 2 - frame.y, this.width, this.height);
      } else {
        camera.zoom = 1;
        camera.clearViewOffset();
      }
    }
    this.applyCamera();
  }

  setViewHost(kind: 'play' | 'viewer' | 'showcase'): void {
    this.camKind = kind;
    if (kind !== 'viewer') {
      this.view = 'iso';
      this.setViewerFrame();
    }
    this.applyCamera();
  }

  /* ---- Structure groups ---- */

  private geometryFor(comp: ComponentDef): PieceGeometry {
    let g = this.geoCache.get(comp.id);
    if (!g) {
      g = buildPieceGeometry(comp);
      this.geoCache.set(comp.id, g);
    }
    return g;
  }

  private kitModelFor(comp: ComponentDef): THREE.Group | undefined {
    const id = KIT_COMPONENT_MODELS[comp.id];
    if(!id)return undefined;
    const template=kitModel(id);
    if(!template&&(id.startsWith('v3-')||Boolean(pitVariant(id))||id.startsWith('prolight-')||id.startsWith('medical-')||id.startsWith('security-')||id.startsWith('entry-')||id.startsWith('fair-')||id.startsWith('touring-')||Boolean(this.roomShell))&&!this.touringModelsRequested.has(id)){
      this.touringModelsRequested.add(id);
      void loadKitModels([id]).then(()=>{if(!this.disposed)this.refreshKitModels();});
    }
    return template;
  }

  private applyModelMaterial(root: THREE.Object3D, material: THREE.Material): void {
    root.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) (child as THREE.Mesh).material = material;
    });
  }

  private modelObject(comp: ComponentDef, material?: THREE.Material): THREE.Group | null {
    const template = this.kitModelFor(comp);
    if (!template) return null;
    const visual = template.clone(true);
    if (material) this.applyModelMaterial(visual, material);
    return visual;
  }

  /** Swap fallback procedural figures for the handover GLBs once they land. */
  private refreshKitModels(): void {
    if (!kitModelsReady()&&!this.roomShell) return;
    const placed = this.items.placed.map((item) => item.piece);
    const ghost = this.items.ghost.map((item) => item.piece);
    const target = this.items.target.map((item) => item.piece);
    const vis = { placed: this.groups.placed.visible, ghost: this.groups.ghost.visible, target: this.groups.target.visible };
    if (placed.length) this.buildGroup('placed', placed, { ghost: false });
    if (ghost.length) this.buildGroup('ghost', ghost, { ghost: true, opacity: this.ghostStrong ? 'strong' : 'soft' });
    if (target.length) this.buildGroup('target', target, { ghost: false });
    this.groups.placed.visible = vis.placed;
    this.groups.ghost.visible = vis.ghost;
    this.groups.target.visible = vis.target;
    if (this.lastPreview) this.setPreview(this.lastPreview.piece, this.lastPreview.valid);
    if (this.lastHintPiece) this.setHint(this.lastHintPiece);
    this.refreshKitProps();
  }

  /** Loose kit props for the guided replay: positioned in metres, not on the build grid. */
  setCinematicProps(props: readonly CinematicPropSpec[]): void {
    this.cinematicProps = props.map((prop) => ({
      ...prop,
      position: [...prop.position] as [number, number, number],
    }));
    this.rebuildCinematicProps();
  }

  private rebuildCinematicProps(): void {
    while (this.cinematicGroup.children.length) this.cinematicGroup.remove(this.cinematicGroup.children[this.cinematicGroup.children.length - 1]);
    for (const prop of this.cinematicProps) {
      const template = kitModel(prop.model);
      if (!template) continue;
      const wrapper = new THREE.Group();
      wrapper.name = `cinematic:${prop.id}`;
      wrapper.userData.cinematicId = prop.id;
      wrapper.userData.cinematicModel = prop.model;
      wrapper.position.set(prop.position[0], prop.position[1], prop.position[2]);
      wrapper.rotation.y = prop.yaw ?? 0;
      if (prop.scale) wrapper.scale.setScalar(prop.scale);
      wrapper.add(template.clone(true));
      this.cinematicGroup.add(wrapper);
    }
  }

  private refreshKitProps(): void {
    this.rebuildCinematicProps();
  }

  cinematicPropIds(): string[] {
    return this.cinematicProps.map((prop) => prop.id);
  }

  cinematicGroupObject(): THREE.Group {
    return this.cinematicGroup;
  }

  private quaternionFor(piece: PlacedPiece): THREE.Quaternion {
    const comp = requireComponent(piece.componentId);
    const b = basisFor(comp.orientationMode, piece.orientation);
    const m = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(b.ex[0], b.ex[1], b.ex[2]),
      new THREE.Vector3(b.ey[0], b.ey[1], b.ey[2]),
      new THREE.Vector3(b.ez[0], b.ez[1], b.ez[2]),
    );
    return new THREE.Quaternion().setFromRotationMatrix(m);
  }

  private buildPieceObject(piece: PlacedPiece, kind: GroupKind, ghost: boolean): THREE.Group | null {
    const comp = getComponent(piece.componentId);
    if (!comp) return null;
    const model = this.modelObject(comp, ghost ? this.ghostMat : undefined);
    if (model) {
      const g = new THREE.Group();
      g.add(model);
      g.quaternion.copy(this.quaternionFor(piece));
      g.userData.kind = kind;
      return g;
    }
    const geo = this.geometryFor(comp);
    const g = new THREE.Group();
    const bodyMesh = new THREE.Mesh(geo.body, ghost ? (kind === 'ghost' ? this.ghostMat : this.previewMat) : this.bodyMat);
    bodyMesh.castShadow = !ghost;
    bodyMesh.receiveShadow = false;
    g.add(bodyMesh);
    if (!ghost && geo.glow && geo.glowType) {
      const glowMesh = new THREE.Mesh(geo.glow, this.glowMats[geo.glowType]);
      g.add(glowMesh);
    } else if (ghost && geo.glow) {
      // ghost glows keep the silhouette readable
      const gm = new THREE.Mesh(geo.glow, kind === 'ghost' ? this.ghostStrongMat : this.previewMat);
      g.add(gm);
    }
    g.quaternion.copy(this.quaternionFor(piece));
    g.userData.kind = kind;
    return g;
  }

  private clearGroup(kind: GroupKind): void {
    const g = this.groups[kind];
    while (g.children.length) g.remove(g.children[g.children.length - 1]);
    this.items[kind] = [];
  }

  private buildGroup(kind: GroupKind, pieces: PlacedPiece[], options: { ghost?: boolean; opacity?: 'soft' | 'strong'; colour?: boolean } = {}): void {
    this.clearGroup(kind);
    const norm = normalizedPieces(pieces);
    const ghost = kind === 'ghost' && options.ghost !== false;
    norm.forEach((piece) => {
      const group = this.buildPieceObject(piece, kind, ghost);
      if (!group) return;
      if (ghost && options.opacity === 'strong') {
        group.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.material = this.ghostStrongMat;
          }
        });
      }
      const anchorM = new THREE.Vector3(piece.anchor[0] * M, piece.anchor[1] * M, piece.anchor[2] * M);
      group.position.copy(anchorM);
      group.userData.pieceKey = `${piece.componentId}@${piece.anchor[0]},${piece.anchor[1]},${piece.anchor[2]}#${piece.orientation}`;
      group.userData.anchorM = anchorM;
      this.groups[kind].add(group);
      this.items[kind].push({ group, piece, anchorM });
    });
    this.applyExplodeOffsets(kind);
    if (kind === 'placed') this.updateSelectionBox();
  }

  private applyExplodeOffsets(kind: GroupKind): void {
    const factor = this.explode;
    const items = this.items[kind];
    for (const item of items) {
      if (factor === 0) {
        item.group.position.copy(item.anchorM);
      } else {
        const off = explodedOffset(item.piece, this.explodeFrom, factor);
        item.group.position.set(item.anchorM.x + off[0] * M, item.anchorM.y + off[1] * M, item.anchorM.z + off[2] * M);
      }
    }
    if (kind === 'placed') this.updateSelectionBox();
  }

  private sig(pieces: PlacedPiece[]): string {
    return pieces.map((p) => `${p.componentId}:${p.anchor[0]},${p.anchor[1]},${p.anchor[2]}:${p.orientation}`).join('|');
  }

  /** Full-colour placed rig (visible during play and studio). */
  setPlaced(pieces: PlacedPiece[]): void {
    const s = this.sig(pieces);
    if (s === this.lastPlacedSig) return;
    this.stopPowerOn();
    this.lastPlacedSig = s;
    this.explodeFrom = rigCenter(pieces);
    this.buildGroup('placed', pieces, { ghost: false });
  }

  /** Target / blueprint group. In play this is a ghost of the missing pieces. */
  setGhost(pieces: PlacedPiece[], options: { visible?: boolean; strong?: boolean } = {}): void {
    const s = this.sig(pieces);
    const strong = Boolean(options.strong);
    if (s !== this.lastGhostSig || strong !== this.ghostStrong) {
      this.lastGhostSig = s;
      this.ghostStrong = strong;
      this.buildGroup('ghost', pieces, { ghost: true, opacity: strong ? 'strong' : 'soft' });
    }
    this.groups.ghost.visible = options.visible !== false;
  }

  setGhostVisible(visible: boolean): void {
    this.groups.ghost.visible = visible;
  }

  /** Full-colour target (viewer "colour" mode and the hub showcase). */
  setTarget(pieces: PlacedPiece[], visible: boolean): void {
    const s = this.sig(pieces);
    if (s !== this.lastTargetSig) {
      this.lastTargetSig = s;
      this.explodeFrom = rigCenter(pieces);
      this.buildGroup('target', pieces, { ghost: false });
    }
    this.groups.target.visible = visible;
    this.targetColourMode = visible;
  }

  /** Which groups are visible for the current screen/mode. */
  setVisibility(state: { placed?: boolean; ghost?: boolean; target?: boolean }): void {
    if (state.placed !== undefined) this.groups.placed.visible = state.placed;
    if (state.ghost !== undefined) this.groups.ghost.visible = state.ghost;
    if (state.target !== undefined) this.groups.target.visible = state.target;
  }

  setPreview(piece: PlacedPiece | null, valid = true): void {
    this.lastPreview = piece ? { piece, valid } : null;
    while (this.previewGroup.children.length) this.previewGroup.remove(this.previewGroup.children[this.previewGroup.children.length - 1]);
    this.previewGroup.visible = false;
    this.previewKey = null;
    if (!piece) return;
    const comp = getComponent(piece.componentId);
    if (!comp) return;
    const g = new THREE.Group();
    const model = this.modelObject(comp, valid ? this.previewMat : this.previewBadMat);
    if (model) g.add(model);
    else {
      const geo = this.geometryFor(comp);
      const mesh = new THREE.Mesh(geo.body, valid ? this.previewMat : this.previewBadMat);
      g.add(mesh);
      if (geo.glow) g.add(new THREE.Mesh(geo.glow, valid ? this.previewMat : this.previewBadMat));
    }
    g.quaternion.copy(this.quaternionFor(piece));
    g.position.set(piece.anchor[0] * M, piece.anchor[1] * M, piece.anchor[2] * M);
    this.previewGroup.add(g);
    this.previewGroup.visible = true;
    this.previewKey = `${piece.componentId}@${piece.anchor[0]},${piece.anchor[1]},${piece.anchor[2]}#${piece.orientation}`;
  }

  setHint(piece: PlacedPiece | null): void {
    this.lastHintPiece = piece;
    while (this.hintGroup.children.length) this.hintGroup.remove(this.hintGroup.children[this.hintGroup.children.length - 1]);
    this.hintGroup.visible = false;
    this.hintKey = null;
    if (!piece) return;
    const comp = getComponent(piece.componentId);
    if (!comp) return;
    const g = new THREE.Group();
    const model = this.modelObject(comp, this.hintMat);
    if (model) g.add(model);
    else {
      const geo = this.geometryFor(comp);
      g.add(new THREE.Mesh(geo.body, this.hintMat));
      if (geo.glow) g.add(new THREE.Mesh(geo.glow, new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.7, depthWrite: false })));
    }
    g.quaternion.copy(this.quaternionFor(piece));
    g.position.set(piece.anchor[0] * M, piece.anchor[1] * M, piece.anchor[2] * M);
    g.userData.hint = true;
    this.hintGroup.add(g);
    this.hintGroup.visible = true;
    this.hintKey = `${piece.componentId}@${piece.anchor[0]},${piece.anchor[1]},${piece.anchor[2]}#${piece.orientation}`;
    this.hintGroup.position.set(0, 0, 0);
  }

  setSelection(key: string | null): void {
    this.selectionKey = key;
    this.updateSelectionBox();
  }

  private updateSelectionBox(): void {
    const item = this.items.placed.find((i) => i.group.userData.pieceKey === this.selectionKey);
    if (!item) {
      this.selBox.visible = false;
      return;
    }
    this.selBox.visible = this.groups.placed.visible;
    this.selectionAnchor.setFromObject(item.group);
    this.selectionAnchor.expandByScalar(0.07);
    this.selBox.box.copy(this.selectionAnchor);
  }

  setExplode(factor: number): void {
    this.explode = Math.max(0, Math.min(1, factor));
    if (this.items.placed.length + this.items.ghost.length + this.items.target.length === 0) return;
    this.applyExplodeOffsets('placed');
    this.applyExplodeOffsets('ghost');
    this.applyExplodeOffsets('target');
  }

  getExplode(): number {
    return this.explode;
  }

  /* ---- Camera ---- */

  private activeCamera(): THREE.PerspectiveCamera | THREE.OrthographicCamera {
    if (this.camKind === 'viewer' && (this.view === 'front' || this.view === 'side' || this.view === 'plan')) return this.ortho;
    return this.perspective;
  }

  private viewDir(): THREE.Vector3 {
    if (this.camKind === 'viewer') {
      if (this.view === 'front') return new THREE.Vector3(0, 0, 1);
      if (this.view === 'side') return new THREE.Vector3(1, 0, 0);
      if (this.view === 'plan') return new THREE.Vector3(0, 1, 0.0001);
    }
    const cp = Math.cos(this.pitch);
    return new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
  }

  private applyOrtho(): void {
    const aspect = this.width / this.height;
    const halfH = this.fitHalf / Math.max(0.3, this.orthoZoom);
    const halfW = halfH * aspect;
    this.ortho.left = -halfW;
    this.ortho.right = halfW;
    this.ortho.top = halfH;
    this.ortho.bottom = -halfH;
    this.ortho.near = 0.1;
    this.ortho.far = this.roomGrid && Math.max(this.roomGrid.width,this.roomGrid.depth)>48 ? 900 : 220;
    this.ortho.updateProjectionMatrix();
  }

  private applyCamera(): void {
    if (this.activeCamera() === this.ortho) {
      this.applyOrtho();
      const dir = this.viewDir().normalize();
      const right = new THREE.Vector3(0, 1, 0).cross(dir).normalize();
      if (this.view === 'plan') right.set(1, 0, 0);
      const up = this.view === 'plan' ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
      this.ortho.position.copy(this.target).addScaledVector(dir, this.roomGrid&&Math.max(this.roomGrid.width,this.roomGrid.depth)>48?Math.max(40,this.fitDist):40);
      this.ortho.up.copy(up);
      // Pan in the view plane.
      this.ortho.position.addScaledVector(right, this.pan.x).addScaledVector(up, this.pan.y);
      this.ortho.lookAt(this.ortho.position.clone().sub(dir));
      this.ortho.updateMatrixWorld();
      return;
    }
    const dir = this.viewDir().normalize();
    this.perspective.position.copy(this.target).addScaledVector(dir, this.dist);
    this.perspective.lookAt(this.target);
    this.perspective.updateMatrixWorld();
  }

  /** Frame the supplied structure. Resets orbit/pan to the canonical iso view. */
  fit(pieces: PlacedPiece[], options: { animate?: boolean } = {}): void {
    const norm = normalizedPieces(pieces);
    const dims = dimensionsOf(norm);
    const cx = ((dims.min[0] + dims.max[0]) / 2) * M;
    const cy = ((dims.min[1] + dims.max[1]) / 2) * M;
    const cz = ((dims.min[2] + dims.max[2]) / 2) * M;
    this.target.set(cx, Math.max(0.6, cy), cz);
    const span = Math.max(dims.widthM, dims.depthM, dims.heightM * 1.15, 2.5);
    this.fitDist = Math.max(7.5, span * 2.55 + 3.2);
    this.fitHalf = Math.max(1.6, span * 0.78 + 0.9);
    this.dist = this.fitDist;
    this.orthoZoom = 1;
    this.pan.set(0, 0);
    this.yaw = 0.7;
    this.pitch = 0.56;
    this.explodeFrom = rigCenter(norm);
    this.applyCamera();
  }

  resetCamera(): void {
    this.orthoZoom = 1;
    this.pan.set(0, 0);
    if (this.camKind !== 'viewer' || this.view === 'iso') {
      this.yaw = 0.7;
      this.pitch = this.roomShell ? .8 : 0.56;
      this.dist = this.fitDist;
    }
    this.applyCamera();
  }

  setView(view: ViewId): void {
    this.view = view;
    this.pan.set(0, 0);
    this.orthoZoom = 1;
    if (view === 'iso') {
      this.yaw = 0.7;
      this.pitch = this.roomShell ? .8 : 0.56;
      this.dist = this.fitDist;
    } else {
      this.yaw = view === 'front' ? 0 : view === 'side' ? Math.PI / 2 : 0;
      this.pitch = view === 'plan' ? 1.46 : 0.1;
      this.dist = this.fitDist * (view === 'plan' ? 1.05 : 1);
    }
    this.applyCamera();
  }

  getView(): ViewId {
    return this.view;
  }

  getCameraDebug(): CameraDebug {
    return {
      view: this.view,
      yaw: this.yaw,
      pitch: this.pitch,
      dist: this.dist,
      target: [this.target.x, this.target.y, this.target.z],
      ortho: this.activeCamera() === this.ortho,
      autoRotate: this.autoRotate,
      celebrating: this.celebrating,
    };
  }

  setAutoRotate(value: boolean): void {
    this.autoRotate = value;
  }

  orbitBy(dx: number, dy: number): void {
    if (this.activeCamera() === this.ortho) {
      this.panBy(dx, dy);
      return;
    }
    this.yaw -= dx * 0.0082;
    this.pitch = Math.max(0.06, Math.min(1.48, this.pitch + dy * 0.0062));
    this.applyCamera();
  }

  panBy(dx: number, dy: number): void {
    if (this.activeCamera() !== this.ortho) {
      // perspective pan: move the target in the camera's right/up plane
      const dir = this.viewDir().normalize();
      const right = new THREE.Vector3().crossVectors(this.perspective.up, dir).normalize();
      const up = new THREE.Vector3().crossVectors(dir, right).normalize();
      const k = (this.dist * 0.0016) * Math.tan((this.perspective.fov * Math.PI) / 360) * 2;
      this.target.addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
      this.applyCamera();
      return;
    }
    const halfH = this.fitHalf / Math.max(0.3, this.orthoZoom);
    const mpp = (2 * halfH) / Math.max(1, this.height);
    this.pan.x -= dx * mpp;
    this.pan.y += dy * mpp;
    this.applyCamera();
  }

  zoomBy(factor: number): void {
    if (this.activeCamera() === this.ortho) {
      this.orthoZoom = Math.max(0.35, Math.min(7, this.orthoZoom * factor));
      this.applyOrtho();
      this.applyCamera();
      return;
    }
    this.dist = Math.max(3.2, Math.min(this.roomGrid&&Math.max(this.roomGrid.width,this.roomGrid.depth)>48?Math.max(90,this.fitDist*1.35):90, this.dist * factor));
    this.applyCamera();
  }

  /* ---- Raycasting ---- */

  raycast(ndcX: number, ndcY: number): RayHit | null {
    const cam = this.activeCamera();
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), cam);
    const roots: THREE.Object3D[] = [];
    if (this.groups.placed.visible) roots.push(this.groups.placed);
    if (this.groups.ghost.visible && this.camKind !== 'viewer') roots.push(this.groups.ghost);
    if (this.groups.target.visible && this.camKind === 'viewer') roots.push(this.groups.target);
    if (this.camKind === 'viewer' && this.groups.ghost.visible) roots.push(this.groups.ghost);
    const hits = this.raycaster.intersectObjects(roots, true);
    if (hits.length > 0) {
      const hit = hits[0];
      let obj: THREE.Object3D | null = hit.object;
      while (obj && !obj.userData.kind) obj = obj.parent;
      if (obj) {
        const kind = obj.userData.kind as GroupKind;
        return {
          kind: kind === 'placed' ? 'placed' : kind === 'ghost' ? 'ghost' : 'target',
          point: hit.point.clone(),
          pieceKey: obj.userData.pieceKey as string | undefined,
          targetKey: obj.userData.pieceKey as string | undefined,
        };
      }
    }
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const pt = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(plane, pt)) {
      return { kind: 'floor', point: pt };
    }
    return null;
  }

  /** Floor/shelf picking for room kit, independent of an intervening mesh face. */
  raycastRoomLevel(nx:number,ny:number,y:number):THREE.Vector3|null{
    this.raycaster.setFromCamera(new THREE.Vector2(nx,ny),this.activeCamera());
    return this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-y),new THREE.Vector3());
  }

  /** Project a world point to client pixels relative to the canvas rect. */
  projectToClient(point: THREE.Vector3, rect: { left: number; top: number; width: number; height: number }): [number, number] {
    const v = point.clone().project(this.activeCamera());
    return [rect.left + ((v.x + 1) / 2) * rect.width, rect.top + ((1 - v.y) / 2) * rect.height];
  }

  /* ---- Celebration ---- */

  /** Nozzle world position and outward direction for whichever stage hazer is on the set. */
  private findHazeSource(): { origin: THREE.Vector3; direction: THREE.Vector3 } | null {
    this.scene.updateMatrixWorld(true);
    let group: THREE.Object3D | undefined = this.cinematicGroup.children.find((child) => child.userData.cinematicModel === 'stage-hazer');
    if (!group) {
      const item = this.items.placed.find((entry) => getComponent(entry.piece.componentId)?.shape === 'stage-hazer');
      group = item?.group;
    }
    if (!group) return null;
    const origin = group.localToWorld(new THREE.Vector3(...HAZER_NOZZLE_LOCAL));
    const direction = new THREE.Vector3(-1, 0, 0).applyQuaternion(group.getWorldQuaternion(new THREE.Quaternion()));
    return { origin, direction };
  }

  startPowerOn(reduced: boolean): boolean {
    this.stopCelebration();
    this.powerReduced = reduced;
    const haze = this.findHazeSource();
    if (!this.powerOn.start(this.scene, this.items.placed, reduced, { logo: this.logoTexture, haze })) return false;
    if (!reduced) {
      this.powerView = { yaw: this.yaw, pitch: this.pitch, dist: this.dist, target: this.target.clone(),
        hemi: this.hemi.intensity, sun: this.sun.intensity, fill: this.fill.intensity };
      const b = new THREE.Box3().setFromObject(this.groups.placed);
      if (this.cinematicGroup.children.length) b.union(new THREE.Box3().setFromObject(this.cinematicGroup));
      if (!b.isEmpty()) {
        const size = b.getSize(new THREE.Vector3());
        const centre = b.getCenter(new THREE.Vector3());
        const led = this.items.placed.find(i => getComponent(i.piece.componentId)?.shape === 'led-cabinet');
        const ledBox = new THREE.Box3();
        for (const item of this.items.placed) {
          if (getComponent(item.piece.componentId)?.shape === 'led-cabinet') ledBox.expandByObject(item.group);
        }
        if (ledBox.isEmpty()) ledBox.copy(b);
        const focus = ledBox.getCenter(new THREE.Vector3());
        const face = new THREE.Vector3(0,0,1).applyQuaternion(led?.group.quaternion ?? new THREE.Quaternion());
        this.powerOrbit = { azimuth: Math.atan2(face.x, face.z), elapsed: 0, baseDist: 0, centre, focus, pushDist: 0 };
        const half = Math.tan(THREE.MathUtils.degToRad(this.perspective.fov/2));
        // Size for the whole swing once, so framing doesn't pulse as the view crosses centre.
        const frontSpan = Math.hypot(size.x, size.z);
        this.powerOrbit.baseDist = Math.max(4.4,Math.max(size.y/0.57,frontSpan/(0.74*this.perspective.aspect))/(2*half) + Math.min(1.6,(size.x+size.z)*0.20));
        const wallWidth = ledBox.getSize(new THREE.Vector3()).x;
        this.powerOrbit.pushDist = Math.max(2.4, (wallWidth * 1.05) / (2 * half * Math.max(0.3, this.perspective.aspect)));
        this.target.copy(centre);
        this.dist = this.powerOrbit.baseDist;
        this.stepPowerOrbit(0);
      }
      this.hemi.intensity *= 0.77;
      this.sun.intensity *= 0.55;
      this.fill.intensity *= 0.68;
    }
    return true;
  }

  private stepPowerOrbit(dt: number): void {
    const orbit = this.powerOrbit;
    if (!orbit) return;
    orbit.elapsed += dt;
    // Wide two-angle swing, a settle to dead centre, then a push past the mic
    // onto the logo. The original studio camera is restored by stopPowerOn().
    const t = orbit.elapsed;
    const swingEnd = 4.2;
    let relYaw = 0;
    let pitch = 0.32;
    if (t < swingEnd) {
      const e = THREE.MathUtils.smoothstep(t, 0, swingEnd);
      relYaw = 40 - 80 * e;
      pitch = 0.32 + 0.09 * Math.sin(Math.PI * e);
    } else if (t < POWER_ON_CENTRE_AT) {
      const e = THREE.MathUtils.smoothstep(t, swingEnd, POWER_ON_CENTRE_AT);
      relYaw = -40 * (1 - e);
    }
    this.yaw = orbit.azimuth + THREE.MathUtils.degToRad(relYaw);
    this.pitch = pitch;
    if (t >= POWER_ON_PUSH_AT) {
      const e = THREE.MathUtils.smoothstep(t, POWER_ON_PUSH_AT, POWER_ON_SECONDS - 0.25);
      this.dist = orbit.baseDist + (orbit.pushDist - orbit.baseDist) * e;
      this.target.copy(orbit.centre).lerp(orbit.focus, e);
      // The final push crosses the mic position; clear its foreground stem so
      // the approved logo stays readable rather than having a black bar over it.
      for (const child of this.cinematicGroup.children) {
        if (child.userData.cinematicModel === 'boom-mic-stand') child.visible = t < POWER_ON_PUSH_AT + 0.3;
      }
    } else {
      this.dist = orbit.baseDist;
      this.target.copy(orbit.centre);
    }
    this.applyCamera();
  }

  stopPowerOn(): void {
    this.powerOn.stop();
    this.powerOrbit = null;
    const old = this.powerView;
    if (!old) return;
    this.powerView = null;
    this.target.copy(old.target);
    this.yaw = old.yaw; this.pitch = old.pitch; this.dist = old.dist;
    this.hemi.intensity = old.hemi; this.sun.intensity = old.sun; this.fill.intensity = old.fill;
    for (const child of this.cinematicGroup.children) child.visible = true;
    this.applyCamera();
  }

  startCelebration(pieces: PlacedPiece[]): void {
    this.stopCelebration();
    this.celebrating = true;
    this.celebrateTime = 0;
    this.autoRotate = true;
    // Confetti bursts from the rig.
    const norm = normalizedPieces(pieces);
    const dims = dimensionsOf(norm);
    const cx = ((dims.min[0] + dims.max[0]) / 2) * M;
    const cz = ((dims.min[2] + dims.max[2]) / 2) * M;
    const topY = Math.max(1.2, dims.max[1] * M * 0.75 + 0.5);
    for (let i = 0; i < MAX_CONFETTI; i += 1) {
      const item = this.confettiData[i];
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * Math.max(1.2, dims.widthM * 0.32);
      item.pos.set(cx + Math.cos(ang) * rad, topY + Math.random() * 1.4, cz + Math.sin(ang) * rad);
      item.vel.set((Math.random() - 0.5) * 3.6, 3.2 + Math.random() * 3.8, (Math.random() - 0.5) * 3.6);
      item.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      item.spin.set((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
    }
    this.confetti.visible = true;
    this.confetti.count = MAX_CONFETTI;

    // Light beams: one cone per fixture, aimed along its local +Z (yaw).
    this.clearLightBeams();
    for (const piece of norm) {
      const comp = getComponent(piece.componentId);
      if (!comp) continue;
      if (comp.shape !== 'light-par' && comp.shape !== 'light-beam') continue;
      const b = basisFor(comp.orientationMode, piece.orientation);
      const anchor = localToWorld(b, piece.anchor, [0, 0, 0]);
      const aim = b.ez;
      const origin = new THREE.Vector3(anchor[0] * M, (anchor[1] - 0.6) * M, anchor[2] * M);
      const dir = new THREE.Vector3(aim[0], aim[1] - 0.35, aim[2]).normalize();
      const isBeam = comp.shape === 'light-beam';
      const len = isBeam ? 7: 4.2;
      const radius = isBeam ? 1.0 : 1.4;
      const coneGeo = new THREE.ConeGeometry(radius, len, 18, 1, true);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.15,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const cone = new THREE.Mesh(coneGeo, mat);
      cone.position.copy(origin).addScaledVector(dir, len / 2);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().negate());
      cone.visible = true;
      this.scene.add(cone);
      this.lightBeams.push({ cone, material: mat, base: new THREE.Color(0xffd166), phase: Math.random() * Math.PI * 2 });
    }
    // Point light at the rig to make LEDs pop.
    const glowLight = new THREE.PointLight(0x5fe6ff, 0, 22, 1.6);
    glowLight.position.set(cx, Math.max(2, dims.max[1] * M * 0.6), cz + 1.2);
    this.scene.add(glowLight);
    this.ledLights.push(glowLight);
  }

  private clearLightBeams(): void {
    for (const b of this.lightBeams) {
      this.scene.remove(b.cone);
      b.cone.geometry.dispose();
      b.material.dispose();
    }
    this.lightBeams.length = 0;
    for (const l of this.ledLights) this.scene.remove(l);
    this.ledLights.length = 0;
  }

  stopCelebration(): void {
    this.stopPowerOn();
    this.celebrating = false;
    this.celebrateTime = 0;
    this.autoRotate = false;
    this.confetti.visible = false;
    this.clearLightBeams();
    this.glowMats.led.emissive.set(0x1ed7ff);
    this.glowMats.led.emissiveIntensity = 1.35;
    this.glowMats.hoop.emissive.set(0xff8fe8);
    this.glowMats.lamp.emissive.set(0xffd166);
    this.glowMats.lamp.emissiveIntensity = 1.7;
    for (const item of this.items.placed) item.group.scale.setScalar(1);
  }

  /* ---- Frame loop ---- */

  update(dt: number): void {
    if (this.disposed) return;
    const step = Math.max(0, Math.min(0.05, dt));
    this.clock += step;
    this.roomFx.tick(this.clock-this.roomFxStart,1);
    if(this.house&&!this.house.step(step))this.house=null;
    if(this.roomFx.active&&!this.roomFxReduced)this.roomRotorAngle((this.clock-this.roomFxStart)*.21);
    if(this.roomClub&&this.roomGlow&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      for(const [i,o] of this.roomGlow.children.entries()){
        if(o instanceof THREE.LineSegments){const m=o.material as THREE.LineBasicMaterial;m.opacity=.64+.13*Math.sin(this.clock*.9+i*.7);}
        else if(o instanceof THREE.Sprite){o.position.x=(o.userData.baseX??=o.position.x)+Math.sin(this.clock*.28+i*.52)*.38;o.position.y=1.5+Math.sin(this.clock*.21+i)*.12;}
        else if(o instanceof THREE.InstancedMesh){o.position.y=.025*(1+Math.sin(this.clock*3.1));}
      }
    }
    this.powerOn.step(step, this.powerReduced);
    if (this.powerOrbit) this.stepPowerOrbit(step);
    else if (this.autoRotate && !this.celebrating) {
      if (this.camKind === 'showcase') {
        this.yaw += step * 0.28;
      } else if (this.camKind === 'viewer' && this.view === 'iso') {
        this.yaw += step * 0.24;
      } else if (this.camKind === 'play') {
        this.yaw += step * 0.22;
      }
      this.applyCamera();
    }
    if (this.celebrating) {
      this.celebrateTime += step;
      this.yaw += step * 0.62;
      this.pitch = 0.5 + Math.sin(this.celebrateTime * 0.55) * 0.13;
      this.dist = this.fitDist * (0.92 + Math.sin(this.celebrateTime * 0.8) * 0.04);
      this.applyCamera();
      // confetti physics
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      const s = new THREE.Vector3();
      for (let i = 0; i < MAX_CONFETTI; i += 1) {
        const c = this.confettiData[i];
        c.vel.y -= 5.2 * step;
        c.vel.multiplyScalar(1 - 0.6 * step);
        c.pos.addScaledVector(c.vel, step);
        if (c.pos.y < 0.04) {
          c.pos.y = 0.04;
          c.vel.y = Math.abs(c.vel.y) * 0.25;
        }
        c.rot.x += c.spin.x * step;
        c.rot.y += c.spin.y * step;
        c.rot.z += c.spin.z * step;
        e.copy(c.rot);
        q.setFromEuler(e);
        s.setScalar(c.scale);
        m.compose(c.pos, q, s);
        this.confetti.setMatrixAt(i, m);
      }
      this.confetti.instanceMatrix.needsUpdate = true;
      // light show: cycle hue + sweep beams
      const hue = (this.celebrateTime * 0.12) % 1;
      const cA = new THREE.Color().setHSL(hue, 0.95, 0.6);
      const cB = new THREE.Color().setHSL((hue + 0.38) % 1, 0.95, 0.62);
      for (const b of this.lightBeams) {
        b.material.color.copy(cA).lerp(cB, 0.5 + 0.5 * Math.sin(this.celebrateTime * 2.4 + b.phase));
        b.material.opacity = 0.1 + 0.11 * (0.5 + 0.5 * Math.sin(this.celebrateTime * 3.1 + b.phase));
        b.cone.rotation.z = Math.sin(this.celebrateTime * 1.7 + b.phase) * 0.22;
        b.cone.rotation.x = Math.cos(this.celebrateTime * 1.3 + b.phase) * 0.16;
      }
      this.glowMats.led.emissive.copy(cA).lerp(cB, 0.5);
      this.glowMats.led.emissiveIntensity = 1.7 + 0.9 * Math.sin(this.celebrateTime * 4.2);
      this.glowMats.hoop.emissive.copy(cB);
      this.glowMats.hoop.emissiveIntensity = 1.6 + 0.8 * Math.sin(this.celebrateTime * 3.4 + 1);
      this.glowMats.lamp.emissive.copy(cA);
      for (const l of this.ledLights) {
        l.intensity = 18 + 10 * Math.sin(this.celebrateTime * 3.6);
        l.color.copy(cA);
      }
      // gentle bounce of the structure
      const bounce = 1 + Math.sin(this.celebrateTime * 5.5) * 0.006 * Math.max(0, 1 - this.celebrateTime / 5);
      for (const item of this.items.placed) item.group.scale.setScalar(bounce);
    }
    // Hint pulse.
    if (this.hintGroup.visible) {
      const o = 0.36 + 0.22 * (0.5 + 0.5 * Math.sin(this.clock * 5.2));
      this.hintMat.opacity = o;
    }
    // Ghost breathing (soft).
    if (this.groups.ghost.visible && this.items.ghost.length > 0) {
      const target = 0.16 + 0.05 * (0.5 + 0.5 * Math.sin(this.clock * 2.2));
      if (this.ghostMat.opacity !== target) this.ghostMat.opacity = target;
    }
    // Selection box follows the animated piece.
    if (this.selBox.visible) this.selBox.updateMatrixWorld(true);
  }

  render(): void {
    if (this.disposed) return;
    const envelope=this.roomShell?.getObjectByName('lambden-show-envelope');
    if(envelope){
      const p=this.activeCamera().position;
      envelope.visible=Boolean(this.roomGlow)&&p.x>.1&&p.x<12.9&&p.y>0&&p.y<11.9&&p.z>.15&&p.z<23.9;
    }
    this.renderer.render(this.scene, this.activeCamera());
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopPowerOn();
    this.stopCelebration();
    this.clearGroup('placed');
    this.clearGroup('ghost');
    this.clearGroup('target');
    for (const geo of this.geoCache.values()) {
      geo.body.dispose();
      geo.glow?.dispose();
    }
    this.geoCache.clear();
    for (const m of Object.values(this.glowMats)) m.dispose();
    this.bodyMat.dispose();
    this.ghostMat.dispose();
    this.ghostStrongMat.dispose();
    this.previewMat.dispose();
    this.previewBadMat.dispose();
    this.hintMat.dispose();
    this.setRoom(null);
    this.roomFx.dispose();
    this.grid.geometry.dispose();
    (this.grid.material as THREE.Material).dispose();
    this.floor.geometry.dispose();
    (this.floor.material as THREE.Material).dispose();
    this.confetti.geometry.dispose();
    (this.confetti.material as THREE.Material).dispose();
    this.selBox.geometry.dispose();
    (this.selBox.material as THREE.Material).dispose();
    (this.scene.background as THREE.Color | null)?.set?.(0x000000);
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
  }
}

export { canonicalizePlacement, orientationCount };

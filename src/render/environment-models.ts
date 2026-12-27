import * as THREE from 'three';
import { GROUND_Y } from './vehicle-model';
import { ModelBuilder } from './model-builder';
import type { LocationDef } from '../game/types';

const ENV_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.01 });
const SHADOW_MAT = new THREE.MeshBasicMaterial({ color: 0x162040, transparent: true, opacity: 0.15, depthWrite: false });

interface Cloud {
  object: THREE.Group;
  x: number;
  y: number;
  z: number;
  amp: number;
  speed: number;
  phase: number;
}

interface Bobber {
  object: THREE.Object3D;
  baseY: number;
  amp: number;
  speed: number;
  phase: number;
  baseRotZ?: number;
}

interface Spinner {
  object: THREE.Object3D;
  speed: number;
  axis: 'x' | 'y' | 'z';
}

interface Blinker {
  object: THREE.Object3D;
  phase: number;
  rate: number;
  duty?: number;
}

interface FallSystem {
  points: THREE.Points;
  velocities: Float32Array;
  positions: Float32Array;
  count: number;
  top: number;
  drift: number;
}

function colorMat(color: string, roughness = 0.72): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
}

function groundDisc(b: ModelBuilder, ground: string, radius = 58): void {
  b.cylinder(radius, 0.1, [0, -0.055, 6], ground, [0, 0, 0], 56);
}

function flatPatch(b: ModelBuilder, x: number, z: number, w: number, d: number, color: string, y = 0.02, rot = 0): void {
  b.box([w, 0.035, d], [x, y, z], color, 0.02, [0, rot, 0]);
}

function makeCloud(scale: number, tint = '#ffffff'): THREE.Group {
  const b = new ModelBuilder();
  b.box([2.2, 0.8, 0.9], [0, 0, 0], tint, 0.4);
  b.box([1.4, 1.1, 0.9], [-0.55, 0.35, 0], tint, 0.5);
  b.box([1.2, 0.8, 0.8], [0.75, 0.26, 0], tint, 0.4);
  b.box([0.9, 0.68, 0.85], [1.45, 0.08, 0], tint, 0.38);
  const g = b.build('cloud');
  g.scale.setScalar(scale);
  g.traverse((child) => {
    if (child instanceof THREE.Mesh) child.castShadow = false;
  });
  return g;
}

function addCloud(rig: EnvironmentRig, x: number, y: number, z: number, scale: number, phase: number): void {
  const cloud = makeCloud(scale);
  cloud.position.set(x, y, z);
  rig.root.add(cloud);
  rig.clouds.push({ object: cloud, x, y, z, amp: 2.6, speed: 0.11, phase });
}

function addBob(rig: EnvironmentRig, object: THREE.Object3D, amp: number, speed: number, phase: number): void {
  rig.bobbers.push({ object, baseY: object.position.y, amp, speed, phase });
}

function addSpinner(rig: EnvironmentRig, object: THREE.Object3D, speed: number, axis: 'x' | 'y' | 'z' = 'z'): void {
  rig.spinners.push({ object, speed, axis });
}

function addBlinker(rig: EnvironmentRig, object: THREE.Object3D, rate: number, phase = 0, duty = 0.55): void {
  rig.blinkers.push({ object, rate, phase, duty });
}

function addClouds(rig: EnvironmentRig, count: number, color = '#ffffff'): void {
  for (let i = 0; i < count; i += 1) {
    const cloud = makeCloud(1.3 + (i % 3) * 0.35, color);
    const x = -18 + i * (36 / Math.max(1, count - 1));
    const y = 11 + (i % 2) * 2.3;
    const z = -16 - (i % 3) * 2.5;
    cloud.position.set(x, y, z);
    rig.root.add(cloud);
    rig.clouds.push({ object: cloud, x, y, z, amp: 2.2 + (i % 3) * 0.8, speed: 0.08 + (i % 2) * 0.025, phase: i * 1.7 });
  }
}

function makeFlag(color: string, width = 0.9, height = 0.65): THREE.Group {
  const b = new ModelBuilder();
  b.box([width, height, 0.05], [width / 2, -height / 2, 0], color, 0.05);
  return b.build('flag');
}

function addBunting(rig: EnvironmentRig, x1: number, x2: number, y: number, z: number, flags: number, colors: string[]): void {
  const group = new THREE.Group();
  const b = new ModelBuilder();
  b.box([x2 - x1, 0.05, 0.05], [(x1 + x2) / 2, y, z], '#40344f', 0.02);
  for (let i = 0; i < flags; i += 1) {
    const x = x1 + ((i + 0.5) / flags) * (x2 - x1);
    const sag = Math.sin((i / Math.max(1, flags - 1)) * Math.PI) * 0.45;
    const fb = new ModelBuilder();
    fb.box([0.52, 0.62, 0.045], [0, -0.35, 0], colors[i % colors.length], 0.035, [0, 0, 0.78]);
    const fg = fb.build('bunting-flag');
    fg.position.set(x, y - sag, z);
    group.add(fg);
  }
  group.add(b.build('bunting-rope'));
  rig.root.add(group);
  addBob(rig, group, 0.05, 1.4, rig.bobbers.length * 0.4);
}

function addGlowDisc(b: ModelBuilder, x: number, y: number, z: number, color: string, size: number): void {
  flatPatch(b, x, z, size, size, color, y);
}

function addWindowGrid(
  b: ModelBuilder,
  x: number,
  yBottom: number,
  z: number,
  cols: number,
  rows: number,
  stepX: number,
  stepY: number,
  frame: string,
  inset: string,
  width = 0.55,
  height = 0.68,
): void {
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const wx = x + (c - (cols - 1) / 2) * stepX;
      const wy = yBottom + r * stepY;
      b.box([width + 0.12, height + 0.12, 0.05], [wx, wy, z], frame, 0.03);
      b.box([width, height, 0.06], [wx, wy, z + 0.035], inset, 0.025);
      b.box([0.045, height, 0.065], [wx, wy, z + 0.05], frame, 0.018);
      b.box([width, 0.045, 0.065], [wx, wy, z + 0.05], frame, 0.018);
    }
  }
}

function stageRig(
  b: ModelBuilder,
  x: number,
  z: number,
  width: number,
  depth: number,
  height: number,
  colors: string[],
  screenText: string,
): void {
  b.box([width + 1.4, 0.8, depth + 0.7], [x, 0.4, z], '#2a2b44', 0.1);
  b.box([width, height, 0.4], [x, 0.8 + height / 2, z - depth * 0.32], colors[0], 0.08);
  b.box([width - 1.4, height * 0.54, 0.08], [x, 0.8 + height * 0.58, z - depth * 0.32 + 0.24], '#11162c', 0.045);
  b.badge(screenText, '#221256', '#fff2a6', width - 3, Math.max(1.2, height * 0.34), [x, 0.8 + height * 0.58, z - depth * 0.32 + 0.3]);
  for (const sx of [-1, 1]) {
    b.box([0.45, height + 2.2, 0.45], [x + sx * (width / 2 + 0.3), 1.1 + height / 2, z - depth * 0.28], '#d8e1ee', 0.06);
    b.box([0.35, height + 0.6, 0.35], [x + sx * (width / 2 - 0.3), 1.05 + height / 2, z - depth * 0.08], '#d8e1ee', 0.05);
  }
  b.box([width + 1.3, 0.44, 0.55], [x, 0.8 + height + 2.15, z - depth * 0.28], '#ffd43f', 0.07);
  // A few giant "light boxes" across the top.
  for (let i = 0; i < 4; i += 1) {
    b.box([1.0, 0.34, 0.7], [x - width * 0.35 + i * width * 0.233, 0.8 + height + 1.4, z - depth * 0.28], colors[i % colors.length], 0.08, [0.25, 0, 0]);
  }
}

let warehouseShadowTexture: THREE.CanvasTexture | null = null;

/** Soft, radial contact-shadow card. The centre is darker and the edge feathers to nothing. */
function getWarehouseShadowTexture(): THREE.CanvasTexture {
  if (warehouseShadowTexture) return warehouseShadowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(17, 29, 53, 0.6)');
    gradient.addColorStop(0.52, 'rgba(17, 29, 53, 0.28)');
    gradient.addColorStop(0.82, 'rgba(17, 29, 53, 0.07)');
    gradient.addColorStop(1, 'rgba(17, 29, 53, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }
  warehouseShadowTexture = new THREE.CanvasTexture(canvas);
  return warehouseShadowTexture;
}

function buildWarehouse(rig: EnvironmentRig, loc: LocationDef): void {
  const b = new ModelBuilder();
  // Job 001 warehouse pass: warm, desaturated sand and cool bay doors keep the Transit
  // and its cargo the brightest, crispest shapes in the frame.
  groundDisc(b, '#e9d7b4');
  // Soft floor markings frame the loading spot without flaring like road paint.
  flatPatch(b, 0, 1.5, 26, 0.26, '#f5e8ce');
  flatPatch(b, -12, 3, 0.26, 11, '#f5e8ce');
  flatPatch(b, 12, 3, 0.26, 11, '#f5e8ce');
  b.box([46, 14, 0.5], [0, 7, -10], '#b4d2dd', 0.08);
  b.box([46, 1.9, 0.58], [0, 1, -9.7], '#5f7190', 0.05);
  b.box([46, 0.38, 0.7], [0, 14.1, -9.7], '#d9c07c', 0.06);
  const bays = [-12, 0, 12];
  const bayColors = ['#dba77f', '#80b5d5', '#d8c182'];
  bays.forEach((x, i) => {
    b.box([8.2, 8.6, 0.25], [x, 4.8, -9.38], '#66758f', 0.12);
    b.box([7.5, 7.7, 0.18], [x, 4.45, -9.25], bayColors[i], 0.07);
    for (let slat = 0; slat < 9; slat += 1) {
      b.box([7.25, 0.09, 0.11], [x, 1.1 + slat * 0.75, -9.12], '#efe1ca', 0.025);
      b.box([7.25, 0.07, 0.11], [x, 1.45 + slat * 0.75, -9.12], '#947961', 0.025);
    }
    b.box([8.6, 0.25, 0.45], [x, 9.2, -9.25], '#d8c17f', 0.05);
    b.badge(`BAY ${i + 1}`, '#42536b', '#f1e4c7', 2.3, 0.9, [x, 10.3, -9.4]);
  });
  // Racking either side — cooler and quieter than the older orange-on-blue set.
  for (const sx of [-1, 1]) {
    const rx = sx * 18.5;
    for (const z of [-5, -1.5]) {
      b.box([0.4, 8.5, 0.4], [rx, 4.25, z], '#6683a6', 0.05);
      b.box([9, 0.3, 0.5], [rx - sx * 4, 2.3, z], '#c5a17c', 0.05);
      b.box([9, 0.3, 0.5], [rx - sx * 4, 5.1, z], '#c5a17c', 0.05);
      b.box([9, 0.3, 0.5], [rx - sx * 4, 7.9, z], '#c5a17c', 0.05);
    }
    for (let k = 0; k < 6; k += 1) {
      const bx = rx - sx * (1.5 + (k % 3) * 2.2);
      const by = 0.8 + Math.floor(k / 3) * 2.75 + ((k * 13) % 22) / 100;
      const bc = ['#d992a2', '#dfd28b', '#88c0ce', '#aaa0c9'][k % 4];
      b.box([1.5 + (k % 2) * 0.2, 0.8 + (k % 3) * 0.15, 1.1], [bx, by + 0.8, -5 + (k % 3) * 0.2], bc, 0.06);
    }
  }
  // A small forklift parked to the left adds event-crew flavour without shouting.
  b.box([3.1, 1.1, 1.8], [-10, 0.9, -3.6], '#cfb65f', 0.25);
  b.box([1.7, 1.9, 1.6], [-11.15, 2.1, -3.6], '#c3a442', 0.23);
  b.box([1.1, 0.95, 0.08], [-11.1, 2.25, -2.78], '#3f5a77', 0.06);
  for (const sz of [-3.1, -4.1]) b.cylinder(0.56, 0.38, [-10.85, 0.6, sz], '#2b2f3c', [0, 0, Math.PI / 2], 16);
  b.box([0.18, 4, 0.18], [-8.25, 2.2, -4.05], '#46546e', 0.05);
  b.box([0.18, 4, 0.18], [-8.25, 2.2, -3.18], '#46546e', 0.05);
  b.box([1.55, 0.16, 0.18], [-8.25, 0.25, -4.05], '#c9d4e1', 0.05);
  b.box([1.55, 0.16, 0.18], [-8.25, 0.25, -3.18], '#c9d4e1', 0.05);
  rig.root.add(b.build('env-warehouse'));

  const signGroup = new THREE.Group();
  const sb = new ModelBuilder();
  sb.box([5.2, 1.75, 0.25], [0, 0, 0], '#34445f', 0.15);
  sb.badge('LOAD OUT', '#e8cf8d', '#21324d', 4.7, 1.25, [0, 0, 0.14]);
  sb.box([0.09, 2.2, 0.09], [-2, 1.8, 0], '#c9d4e1', 0.025);
  sb.box([0.09, 2.2, 0.09], [2, 1.8, 0], '#c9d4e1', 0.025);
  signGroup.add(sb.build('warehouse-sign'));
  signGroup.position.set(3, 11.6, -8.6);
  rig.root.add(signGroup);
  addBob(rig, signGroup, 0.06, 1.4, 0.3);

  // Feathered contact shadow under the truck area. Unlike the old flat disc, the
  // radial alpha leaves the yard clean around the wheels and cargo.
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(8.8, 44),
    new THREE.MeshBasicMaterial({
      map: getWarehouseShadowTexture(),
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(2.8, 0.035, 5);
  shadow.scale.z = 1.35;
  shadow.renderOrder = 1;
  rig.root.add(shadow);
}

function buildTownhouses(b: ModelBuilder, z: number, y0: number, xs: number[], colors: string[]): void {
  xs.forEach((x, i) => {
    const w = 4.3 + (i % 3) * 0.3;
    const h = 5.8 + ((i * 7) % 4) * 0.8;
    b.box([w, h, 1.1], [x, y0 + h / 2, z], colors[i % colors.length], 0.1);
    const roof = new THREE.ConeGeometry(w * 0.76, 2.1, 4);
    roof.rotateY(Math.PI / 4);
    roof.scale(1.12, 1, 0.72);
    b.addGeometry(roof, '#4a355d', [x, y0 + h + 1.0, z]);
    b.box([0.7, 1.7, 0.8], [x + w * 0.26, y0 + h + 1.4, z - 0.2], '#854257', 0.06);
    addWindowGrid(b, x, y0 + 1.45, z + 0.59, 2, Math.max(2, Math.floor(h / 2.3)), 1.42, 1.78, '#fff2cf', '#2c4d85', 0.56, 0.72);
    b.box([1.12, 1.8, 0.1], [x - w * 0.19, y0 + 0.95, z + 0.62], i % 2 ? '#ffd234' : '#ff5b62', 0.06);
    b.box([w * 0.62, 0.2, 0.8], [x + w * 0.13, y0 + 1.9, z + 0.95], '#fff3ce', 0.055, [0.1, 0, 0]);
    b.box([w * 0.62, 0.13, 0.85], [x + w * 0.13, y0 + 1.82, z + 1.01], colors[(i + 2) % colors.length], 0.04);
  });
}

function addDoubleDecker(b: ModelBuilder, x: number, z: number, rotation = 0): void {
  const body = new ModelBuilder();
  body.box([5.8, 3.6, 1.65], [0, 2.15, 0], '#f33d4e', 0.26);
  body.box([5.86, 0.32, 1.7], [0, 3.88, 0], '#fff3d1', 0.1);
  body.box([5.1, 0.32, 1.72], [0, 2.35, 0], '#fff3d1', 0.06);
  body.box([4.6, 0.76, 0.08], [-0.1, 3.07, 0.86], '#2e4e87', 0.06);
  body.box([4.6, 0.76, 0.08], [-0.1, 1.55, 0.86], '#2e4e87', 0.06);
  for (const wx of [-1.85, 1.85]) body.cylinder(0.55, 0.28, [wx, 0.75, 0.88], '#1d2030', [Math.PI / 2, 0, 0], 16);
  body.box([0.75, 0.55, 0.08], [1.8, 3.07, 0.9], '#ffe67d', 0.05);
  body.box([0.75, 0.55, 0.08], [1.8, 1.55, 0.9], '#ffe67d', 0.05);
  body.box([0.65, 0.43, 0.08], [0.1, 2.7, 0.92], '#151c37', 0.04);
  body.badge('EVENT 100', '#151c37', '#ffe983', 1.35, 0.32, [-1.4, 2.25, 0.9]);
  const group = body.build('double-decker');
  group.position.set(x, 0, z);
  group.rotation.y = rotation;
  // bake the group into the main builder is awkward; use a small world-positioned copy
  const matrix = new THREE.Matrix4().makeTranslation(x, 0, z);
  if (rotation) matrix.multiply(new THREE.Matrix4().makeRotationY(rotation));
  group.updateMatrixWorld(true);
  // Add as three primitives would be costly; instead approximate with world-space boxes.
  b.box([5.8, 3.6, 1.65], [x, 2.15, z], '#f33d4e', 0.26);
  b.box([5.86, 0.32, 1.7], [x, 3.88, z], '#fff3d1', 0.1);
  b.box([4.6, 0.76, 0.08], [x - 0.1, 3.07, z + 0.86], '#2e4e87', 0.06);
  b.box([4.6, 0.76, 0.08], [x - 0.1, 1.55, z + 0.86], '#2e4e87', 0.06);
  for (const wx of [-1.85, 1.85]) b.cylinder(0.55, 0.28, [x + wx, 0.75, z + 0.88], '#1d2030', [Math.PI / 2, 0, 0], 16);
  b.badge('EVENT 100', '#151c37', '#ffe983', 1.35, 0.32, [x - 1.4, 2.25, z + 0.9]);
  group.removeFromParent();
}

function buildLondonStreet(rig: EnvironmentRig, loc: LocationDef): void {
  const b = new ModelBuilder();
  groundDisc(b, loc.ground);
  flatPatch(b, 0, -2.5, 46, 6, '#5d667d');
  flatPatch(b, 0, 0.8, 46, 0.24, '#fff0b4');
  flatPatch(b, 0, -5.6, 46, 0.24, '#fff0b4');
  const xs = [-18, -13.2, -8.4, -3.6, 1.2, 6.0, 10.8, 15.6];
  buildTownhouses(b, -10.6, 0, xs, ['#ff7d7f', '#5cc7ff', '#ffd449', '#ae7bff', '#ff9b52', '#5de3ac']);
  // Shop signs and pavement details.
  b.box([46, 0.3, 1.1], [0, 0.25, -5.9], '#d5dce7', 0.06);
  b.box([2.4, 1.6, 0.6], [-15, 0.9, -8.75], '#00a999', 0.12);
  b.box([0.45, 4.4, 0.45], [-10.4, 2.2, -4.2], '#293049', 0.06);
  b.box([1.0, 0.13, 0.84], [-10.4, 4.5, -3.96], '#fff0a3', 0.05);
  b.box([0.45, 4.4, 0.45], [10.5, 2.2, -4.2], '#293049', 0.06);
  b.box([1.0, 0.13, 0.84], [10.5, 4.5, -3.96], '#fff0a3', 0.05);
  // A telephone box in bright red.
  b.box([1.45, 2.9, 1.45], [3.9, 1.45, -6.6], '#ed3547', 0.15);
  b.box([1.05, 1.6, 1.48], [3.9, 2.0, -6.6], '#153b69', 0.06);
  b.box([1.6, 0.18, 1.6], [3.9, 2.99, -6.6], '#fff0b1', 0.05);
  for (const x of [3.33, 4.47]) {
    for (const z of [-7.17, -6.03]) b.box([0.07, 1.7, 0.07], [x, 1.95, z], '#ffdf7a', 0.025);
  }
  b.badge('CALL', '#11345e', '#ffe991', 0.85, 0.31, [3.9, 3.2, -6.0]);
  addDoubleDecker(b, -11.5, -3.8);
  rig.root.add(b.build('env-london'));

  addClouds(rig, 4);
  // A little bunting strung across the street.
  addBunting(rig, -10, 10, 11.2, -7.8, 12, ['#ff545c', '#ffd33e', '#20a5ff', '#fff4dc']);
  // Floating balloons, drawn as separate bobbing groups.
  for (let i = 0; i < 3; i += 1) {
    const gb = new ModelBuilder();
    gb.addGeometry(new THREE.SphereGeometry(0.42, 14, 10), ['#ff5b96', '#42d1ff', '#ffe346'][i], [0, 0, 0]);
    gb.cylinder(0.025, 2.8, [0, -1.5, 0], '#e4e9f4', [0, 0, 0], 6);
    const balloon = gb.build('balloon');
    balloon.position.set(-7 + i * 4.8, 6.2 + i * 0.4, -3.2);
    rig.root.add(balloon);
    addBob(rig, balloon, 0.25, 0.9 + i * 0.14, i * 1.7);
  }
}

function buildExhibition(rig: EnvironmentRig, loc: LocationDef): void {
  const b = new ModelBuilder();
  groundDisc(b, loc.ground);
  flatPatch(b, 0, 3, 32, 0.32, '#cb8cff');
  flatPatch(b, -12, 3, 0.3, 14, '#cb8cff');
  flatPatch(b, 12, 3, 0.3, 14, '#cb8cff');
  b.box([46, 13, 0.45], [0, 6.5, -10.5], '#f4eaff', 0.08);
  b.box([46, 2.2, 0.55], [0, 1.1, -10.2], '#6737dc', 0.07);
  b.box([46, 0.55, 0.62], [0, 12.9, -10.2], '#6737dc', 0.08);
  b.box([30, 1.2, 0.5], [0, 11.6, -9.6], '#2a1a64', 0.08);
  b.badge('EXHIBITION CENTRE', '#28155b', '#fff3b2', 14, 1.55, [0, 11.6, -9.28]);
  for (const sx of [-1, 1]) {
    b.box([1.2, 11.2, 1.2], [sx * 13, 5.7, -8.8], ['#ff8c2f', '#22cfb5'][sx === -1 ? 0 : 1], 0.12);
    b.box([0.55, 10, 0.55], [sx * 6.6, 6.0, -8.5], '#6737dc', 0.08);
    b.box([5.6, 1.0, 1.0], [sx * 9.8, 10.6, -7.6], '#ffd545', 0.12);
    b.box([4.0, 2.7, 0.45], [sx * 9.8, 7.2, -7.55], sx === -1 ? '#ff8d25' : '#30cfb8', 0.12);
    b.box([3.0, 1.1, 0.12], [sx * 9.8, 5.9, -7.26], '#fff8dd', 0.06);
    b.box([2.6, 1.6, 0.8], [sx * 15.6, 1.0, -6.0], '#6f4fea', 0.1);
    b.box([2.9, 0.25, 0.95], [sx * 15.6, 1.92, -6.0], '#ffd54c', 0.07);
  }
  // Big central exhibition tower with an arch and a bright LED panel.
  b.box([9.2, 3.6, 0.45], [0, 7.55, -8.9], '#ffb32b', 0.12);
  b.badge('SHOW OFF', '#231456', '#fff1a6', 7.2, 1.8, [0, 7.55, -8.58]);
  b.box([0.75, 6.0, 0.75], [-4.7, 3.0, -8.3], '#2b215c', 0.1);
  b.box([0.75, 6.0, 0.75], [4.7, 3.0, -8.3], '#2b215c', 0.1);
  b.box([10.5, 0.6, 0.9], [0, 6.0, -8.2], '#2b215c', 0.12);
  // Display plinths with chunky product-logo blocks.
  for (let i = 0; i < 5; i += 1) {
    const x = -10 + i * 5;
    b.box([2.8, 0.75, 1.5], [x, 0.43, -4.8], '#ffffff', 0.14);
    b.box([2.3, 0.22, 1.25], [x, 0.95, -4.8], ['#ff6a9e', '#2eaced', '#ffd13c', '#4fdb93', '#b58aff'][i], 0.08);
    const g = new THREE.CylinderGeometry(0.55, 0.55, 0.24, 18);
    b.addGeometry(g, ['#ff8b2e', '#26bfff', '#ffd000', '#4ad69b', '#a36eff'][i], [x, 1.45, -4.8], [Math.PI / 2, 0, 0]);
  }
  rig.root.add(b.build('env-exhibition'));
  addBunting(rig, -15, 15, 10.4, -6.2, 17, ['#ff7da6', '#ffcf3b', '#43d6c1', '#8e62ff', '#ffffff']);

  // Two hanging banner groups that sway.
  for (const sx of [-1, 1]) {
    const bb = new ModelBuilder();
    bb.box([3.2, 4.8, 0.15], [0, 0, 0], sx === -1 ? '#ff7f2a' : '#26c8ad', 0.12);
    bb.badge(sx === -1 ? 'MEET' : 'MAKE', '#fff6dc', '#3b226e', 2.5, 1.3, [0, 0.5, 0.11]);
    const banner = bb.build('banner');
    banner.position.set(sx * 5.8, 8.1, -6.8);
    rig.root.add(banner);
    addBob(rig, banner, 0.16, 1.1, sx * 0.9);
  }
  addClouds(rig, 2);
}

function beam(color: string, opacity = 0.12): THREE.Mesh {
  const geometry = new THREE.ConeGeometry(2.7, 14, 22, 1, true);
  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}

function buildArena(rig: EnvironmentRig, loc: LocationDef): void {
  const b = new ModelBuilder();
  groundDisc(b, loc.ground, 58);
  flatPatch(b, 0, 1, 34, 0.28, '#7757c9');
  flatPatch(b, -13, 4, 0.28, 16, '#7757c9');
  flatPatch(b, 13, 4, 0.28, 16, '#7757c9');
  b.box([46, 15, 0.45], [0, 7.5, -12], '#1e1647', 0.1);
  // LED stage wall in bright blocks: reads as a big concert backdrop.
  const blockCols = ['#ff46c6', '#633bff', '#25d7f4', '#ffd53f', '#ff743e'];
  for (let i = 0; i < 7; i += 1) {
    for (let j = 0; j < 3; j += 1) {
      b.box([4.5, 1.2, 0.16], [-14 + i * 4.65, 8.9 + j * 1.32, -11.3], blockCols[(i + j) % blockCols.length], 0.08);
    }
  }
  b.badge('LIVE', '#1e0a46', '#ffe36e', 13, 4.1, [0, 8.85, -11.05]);
  stageRig(b, 0, -8.5, 25, 5.5, 4.2, ['#201b54', '#ff4fd8', '#30e5ff', '#ffd33e'], 'LOAD OUT');
  // Tall truss towers.
  for (const sx of [-1, 1]) {
    const tx = sx * 15.8;
    for (const dz of [-1.7, 1.7]) b.box([0.28, 15, 0.28], [tx + dz, 7.5, -6.5], '#c7d2e3', 0.05);
    for (let yy = 1.3; yy < 14.9; yy += 1.45) b.box([0.18, 0.18, 3.7], [tx, yy, -6.5], '#bac7da', 0.04);
    b.box([3.7, 0.25, 0.25], [tx, 14.8, -6.5], '#d8e2ef', 0.04);
  }
  b.box([33, 0.3, 0.35], [0, 15.1, -6.5], '#d8e2ef', 0.05);
  // Crowd silhouettes, heads and raised glow sticks.
  const crowdColors = ['#ff7cae', '#ffe15d', '#5edbff', '#b68bff', '#ff995a'];
  for (let row = 0; row < 4; row += 1) {
    for (let i = 0; i < 22; i += 1) {
      const x = -17 + i * 1.62 + (row % 2) * 0.8;
      const z = -7.8 + row * 1.1;
      const y = 0.9 + row * 0.15;
      const col = crowdColors[(i + row * 2) % crowdColors.length];
      b.addGeometry(new THREE.SphereGeometry(0.28, 8, 6), col, [x, y, z]);
      b.box([0.38, 0.7, 0.34], [x, y - 0.45, z], '#1c173b', 0.1);
      if ((i + row) % 3 === 0) b.box([0.07, 0.5, 0.07], [x + 0.32, y + 0.42, z + 0.05], col, 0.035, [0, 0, 0.16]);
    }
  }
  rig.root.add(b.build('env-arena'));

  // Moving spotlights: transparent additive cones.
  const beamGroup = new THREE.Group();
  const beamData = [
    { x: -8.5, color: '#ff5ad8', phase: 0.4 },
    { x: -3, color: '#40e0ff', phase: 1.8 },
    { x: 3, color: '#ffe456', phase: 3.2 },
    { x: 8.5, color: '#8b6bff', phase: 4.7 },
  ];
  for (const item of beamData) {
    const m = beam(item.color, 0.11);
    m.position.set(item.x, 9.3, -5.2);
    m.rotation.x = 0.62;
    m.userData.baseRotationZ = 0;
    m.userData.phase = item.phase;
    m.userData.baseX = item.x;
    beamGroup.add(m);
  }
  rig.root.add(beamGroup);
  rig.updaters.push((_dt, time) => {
    for (const child of beamGroup.children) {
      const phase = child.userData.phase as number;
      const baseX = child.userData.baseX as number;
      child.position.x = baseX + Math.sin(time * 0.42 + phase) * 1.4;
      child.rotation.z = Math.sin(time * 0.33 + phase) * 0.25;
      (child as THREE.Mesh).rotation.y = Math.sin(time * 0.23 + phase) * 0.28;
    }
  });
  // A little glitter ball.
  const mirrorBall = new ModelBuilder();
  mirrorBall.addGeometry(new THREE.SphereGeometry(1.15, 24, 18), '#e8ecff', [0, 15.2, -5.8]);
  const ball = mirrorBall.build('mirror-ball');
  rig.root.add(ball);
  addSpinner(rig, ball, 0.22, 'y');
}

function buildStadium(rig: EnvironmentRig, loc: LocationDef): void {
  const b = new ModelBuilder();
  groundDisc(b, '#40b657', 58);
  flatPatch(b, 0, 3, 33, 19, '#51c964');
  for (let i = 0; i < 5; i += 1) flatPatch(b, -13.2 + i * 6.6, 4.5, 3.1, 18, i % 2 ? '#44b85a' : '#5bd36e', 0.03);
  // White pitch lines and centre circle.
  b.box([31, 0.04, 0.25], [0, 0.09, -4.5], '#fff8e0', 0.02);
  b.box([31, 0.04, 0.25], [0, 0.09, 13.5], '#fff8e0', 0.02);
  b.box([0.25, 0.04, 18], [-15.5, 0.09, 4.5], '#fff8e0', 0.02);
  b.box([0.25, 0.04, 18], [15.5, 0.09, 4.5], '#fff8e0', 0.02);
  b.box([0.25, 0.04, 18], [0, 0.09, 4.5], '#fff8e0', 0.02);
  const circle = new THREE.TorusGeometry(3.4, 0.08, 6, 40);
  circle.rotateX(Math.PI / 2);
  b.addGeometry(circle, '#fff8e0', [0, 0.12, 4.5]);
  // Goal at the far end.
  for (const x of [-3.8, 3.8]) b.box([0.28, 4.4, 0.28], [x, 2.2, -10.5], '#fff9e8', 0.06);
  b.box([8, 0.28, 0.28], [0, 4.4, -10.5], '#fff9e8', 0.06);
  for (let i = 0; i < 8; i += 1) b.box([0.05, 4.3, 0.05], [-3.5 + i, 2.25, -11.15], '#dce5ec', 0.015);
  for (let j = 0; j < 5; j += 1) b.box([6.9, 0.05, 0.05], [0, 0.7 + j * 0.8, -11.15], '#dce5ec', 0.015);
  // Stands: three bright tiers behind the goal.
  const standColors = ['#f24558', '#f8f5ee', '#2d7cff'];
  for (let i = 0; i < 3; i += 1) {
    const y = 3.8 + i * 1.65;
    const z = -17 - i * 1.2;
    b.box([39, 0.45, 2.0], [0, y, z], '#242c48', 0.08);
    for (let j = 0; j < 24; j += 1) {
      const col = standColors[(j + i) % standColors.length];
      b.box([1.15, 0.48, 0.9], [-18 + j * 1.55, y + 0.45, z + 0.35], col, 0.12);
      if ((j + i * 2) % 3 === 0) b.addGeometry(new THREE.SphereGeometry(0.19, 7, 5), ['#ffde6a', '#ff9bb0', '#74dcff'][j % 3], [-18 + j * 1.55, y + 0.83, z + 0.4]);
    }
  }
  // Stadium roof canopy strip.
  b.box([41, 0.55, 7.4], [0, 11.4, -18.4], '#24355a', 0.12);
  b.box([41, 0.16, 7.6], [0, 11.75, -18.4], '#ffd83f', 0.05);
  // Floodlight towers.
  for (const sx of [-1, 1]) {
    for (const z of [-5.2, -15.3]) {
      b.box([0.36, 11, 0.36], [sx * 18.8, 5.5, z], '#aebcd0', 0.06);
      b.box([3.3, 1.3, 0.25], [sx * 18.8, 11.35, z], '#202942', 0.08);
      for (let k = 0; k < 3; k += 1) for (let j = 0; j < 2; j += 1) {
        b.box([0.68, 0.44, 0.27], [sx * 18.8 - 0.95 + k * 0.95, 11.06 + j * 0.55, z + 0.16], '#fff2ae', 0.09);
      }
    }
  }
  // Scoreboard.
  b.box([10.4, 3.0, 0.4], [0, 13.1, -14.6], '#161e38', 0.15);
  b.badge('HOME 2 — 1 AWAY', '#0f1733', '#ffeb75', 8.5, 1.7, [0, 13.1, -14.35]);
  b.box([0.36, 6.2, 0.36], [-4.1, 8.5, -14.6], '#aebcd0', 0.06);
  b.box([0.36, 6.2, 0.36], [4.1, 8.5, -14.6], '#aebcd0', 0.06);
  // Corner flags.
  for (const sx of [-1, 1]) {
    b.box([0.1, 2.6, 0.1], [sx * 15.4, 1.3, 13.4], '#fff5de', 0.025);
    b.box([0.95, 0.62, 0.05], [sx * 15.4 + sx * 0.5, 2.42, 13.4], sx === -1 ? '#ff4b58' : '#ffd536', 0.05);
  }
  rig.root.add(b.build('env-stadium'));
  addClouds(rig, 4);
  const flagA = makeFlag('#ff4b58', 1.1, 0.7);
  flagA.position.set(-14.85, 2.42, 13.4);
  rig.root.add(flagA);
  addBob(rig, flagA, 0.05, 3.4, 0.8);
  const flagB = makeFlag('#ffd536', 1.1, 0.7);
  flagB.position.set(15.7, 2.42, 13.4);
  rig.root.add(flagB);
  addBob(rig, flagB, 0.05, 3.4, 2.1);
}

function makeTent(color: string, width = 5, depth = 4.5, height = 3.2): THREE.Group {
  const b = new ModelBuilder();
  b.box([width, height, depth], [0, height / 2, 0], '#fff8e9', 0.16);
  b.box([width + 0.5, 0.3, depth + 0.4], [0, height + 0.12, 0], color, 0.08);
  const roof = new THREE.ConeGeometry(width * 0.68, 2.1, 4);
  roof.rotateY(Math.PI / 4);
  roof.scale(1.12, 1, depth / width);
  b.addGeometry(roof, color, [0, height + 1.15, 0]);
  b.box([width * 0.46, height * 0.88, 0.08], [0, height * 0.44, depth / 2 + 0.05], '#22355b', 0.08);
  b.box([width * 0.18, height * 0.88, 0.09], [width / 2 + 0.03, height * 0.44, 0], '#22355b', 0.06);
  for (const sx of [-1, 1]) b.box([0.12, 0.8, 0.12], [sx * width * 0.34, 0.6, depth / 2 + 0.28], '#fff6dd', 0.03);
  b.box([width * 0.8, 0.08, 0.08], [0, 1.0, depth / 2 + 0.28], '#fff6dd', 0.025);
  return b.build('tent');
}

function buildFestival(rig: EnvironmentRig, loc: LocationDef): void {
  const b = new ModelBuilder();
  groundDisc(b, loc.ground, 58);
  flatPatch(b, 0, 3, 35, 0.6, '#f8d78e');
  flatPatch(b, -4, 5, 6, 17, '#f2cd83', 0.02, 0.22);
  for (let i = 0; i < 30; i += 1) {
    const x = -16 + ((i * 37) % 330) / 10;
    const z = -2 + ((i * 23) % 150) / 10;
    flatPatch(b, x, z, 0.23, 0.23, ['#ff5f96', '#ffdd45', '#fff0b0', '#9d72ff'][i % 4], 0.04);
  }
  b.box([46, 14, 0.4], [0, 7, -13.5], '#52b8ee', 0.08);
  stageRig(b, 0, -9.8, 24, 5.5, 3.8, ['#25234d', '#ff5a9e', '#31e4f7', '#ffd843'], 'FESTIVAL');
  // Big tent off to the left.
  const tent = makeTent('#ff5b92', 6.5, 5.4, 3.6);
  tent.position.set(-12.5, 0, -3.5);
  rig.root.add(tent);
  const tent2 = makeTent('#37cfe1', 5, 4.4, 3.0);
  tent2.position.set(13.5, 0, -6.0);
  tent2.rotation.y = -0.28;
  rig.root.add(tent2);

  // Ferris wheel, built as a separate group so it can spin.
  const wb = new ModelBuilder();
  const wheelR = 3.7;
  wb.addGeometry(new THREE.TorusGeometry(wheelR, 0.15, 10, 50), '#ffd22e', [0, 0, 0]);
  wb.addGeometry(new THREE.TorusGeometry(wheelR * 0.63, 0.1, 8, 42), '#ff7aac', [0, 0, 0]);
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    const x = Math.cos(angle) * wheelR;
    const y = Math.sin(angle) * wheelR;
    wb.box([0.09, 0.09, 0.13], [x * 0.5, y * 0.5, 0], '#c1ccde', 0.03, [0, 0, -angle]);
    const colors = ['#ff4f88', '#3ccfff', '#ffda42', '#b085ff', '#54de91'];
    wb.box([0.85, 0.68, 0.9], [x, y, 0], colors[i % colors.length], 0.16);
  }
  wb.cylinder(0.55, 0.5, [0, 0, 0], '#ffd539', [Math.PI / 2, 0, 0], 18);
  wb.cylinder(0.25, 0.6, [0, 0, 0], '#2d3b72', [Math.PI / 2, 0, 0], 14);
  const wheel = wb.build('ferris-wheel');
  wheel.position.set(9.8, 5.35, -9.0);
  rig.root.add(wheel);
  addSpinner(rig, wheel, 0.13, 'z');
  for (const sx of [-1, 1]) {
    const leg = new ModelBuilder();
    leg.box([0.24, 6.2, 0.24], [0, 2.9, 0], '#f4e8cc', 0.05);
    const lg = leg.build('wheel-leg');
    lg.position.set(9.8 + sx * 1.9, 0, -8.55);
    lg.rotation.z = sx * 0.36;
    rig.root.add(lg);
  }
  b.box([1.2, 0.8, 1.6], [9.8, 0.5, -8.9], '#ff5a8f', 0.14);
  // Flags and balloons.
  for (let i = 0; i < 4; i += 1) {
    const gb = new ModelBuilder();
    gb.addGeometry(new THREE.SphereGeometry(0.4, 14, 10), ['#ff4e87', '#ffd946', '#4ed8ff', '#b98bff'][i], [0, 0, 0]);
    gb.cylinder(0.022, 2.7, [0, -1.44, 0], '#f3efdf', [0, 0, 0], 6);
    const balloon = gb.build('balloon');
    balloon.position.set(-11 + i * 6.5, 6.3 + (i % 2) * 0.8, -4.8);
    rig.root.add(balloon);
    addBob(rig, balloon, 0.22, 0.8 + i * 0.12, i * 1.3);
  }
  addBunting(rig, -16, 16, 11.2, -6.8, 18, ['#ff5b93', '#ffdc45', '#41d0ff', '#6adb8e', '#b58aff']);
  addClouds(rig, 4);

  // Flags either side of the stage, as their own waving groups.
  for (const sx of [-1, 1]) {
    const pole = new ModelBuilder();
    pole.box([0.1, 6.2, 0.1], [0, 3.1, 0], '#f6edda', 0.03);
    const p = pole.build('flag-pole');
    p.position.set(sx * 14.5, 0, -7.5);
    rig.root.add(p);
    const f = makeFlag(sx === -1 ? '#ff5b93' : '#ffd541', 1.7, 1.0);
    f.position.set(sx * 14.5, 6.05, -7.5);
    if (sx === 1) f.scale.x = -1;
    rig.root.add(f);
    addBob(rig, f, 0.06, 2.8, sx);
  }
}

function buildBackstage(rig: EnvironmentRig, loc: LocationDef): void {
  const b = new ModelBuilder();
  groundDisc(b, loc.ground, 58);
  flatPatch(b, 0, 2.5, 30, 15, '#4e5a76');
  flatPatch(b, 0, 0.5, 30, 0.28, '#ffd553');
  flatPatch(b, -11, 4.5, 0.26, 14, '#ffd553');
  flatPatch(b, 11, 4.5, 0.26, 14, '#ffd553');
  b.box([46, 14, 0.55], [0, 7, -10.5], '#be5d4a', 0.1);
  // Brick courses, enough to read as a stage door wall without heavy detail.
  for (let row = 0; row < 12; row += 1) {
    b.box([45.5, 0.08, 0.08], [0, 0.7 + row * 1.0, -10.18], '#9a463d', 0.03);
    for (let c = 0; c < 9; c += 1) b.box([0.09, 0.85, 0.07], [-20 + c * 5 + (row % 2) * 2.5, 1.12 + row * 1.0, -10.18], '#d37a60', 0.02);
  }
  b.box([46, 1.4, 0.65], [0, 13.3, -10.2], '#1e294b', 0.08);
  b.box([46, 0.4, 0.7], [0, 0.35, -10.15], '#3e485e', 0.06);
  // Loading bay doors.
  for (let i = 0; i < 2; i += 1) {
    const x = -8 + i * 16;
    b.box([8.6, 8.0, 0.35], [x, 4.4, -9.85], '#27314f', 0.12);
    b.box([7.7, 7.0, 0.2], [x, 4.15, -9.62], i === 0 ? '#3e7fd9' : '#e5a130', 0.09);
    for (let slat = 0; slat < 9; slat += 1) b.box([7.4, 0.1, 0.08], [x, 0.95 + slat * 0.74, -9.48], '#d9e5f3', 0.025);
    b.box([8.8, 0.28, 0.5], [x, 8.55, -9.6], '#ffd43e', 0.06);
    b.badge(i === 0 ? 'STAGE DOOR' : 'CREW ONLY', '#162348', '#ffe999', 4.7, 1.15, [x, 9.5, -9.8]);
  }
  b.badge('QUIET PLEASE — SHOW IN PROGRESS', '#fff3cf', '#4a2a2e', 9, 1.2, [0, 11.2, -9.9]);
  // Lamp posts with warm lamps.
  for (const sx of [-1, 1]) {
    b.box([0.28, 5.3, 0.28], [sx * 12.5, 2.65, -5.5], '#36405a', 0.07);
    b.box([1.05, 0.25, 0.65], [sx * 12.5, 5.26, -5.3], '#fff0a3', 0.11);
    b.box([0.5, 0.16, 0.5], [sx * 12.5, 5.5, -5.5], '#242b44', 0.06);
  }
  // Crate and case stacks on both sides.
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      const w = 2.6 - i * 0.3;
      b.box([w, 1.4, 1.5], [sx * (14.5 - i * 0.4), 0.72 + i * 1.35, -3.4 + i * 0.25], ['#ff8f2d', '#30a8e9', '#ffd438'][i], 0.15);
      b.box([w + 0.1, 0.15, 1.62], [sx * (14.5 - i * 0.4), 1.43 + i * 1.35, -3.4 + i * 0.25], '#fff2d0', 0.06);
      b.box([0.11, 1.18, 0.15], [sx * (14.5 - i * 0.4), 0.72 + i * 1.35, -2.62 + i * 0.25], '#1c233a', 0.035);
    }
  }
  // A little food truck-like catering trailer.
  b.box([5.2, 2.7, 2.4], [-2.4, 2.0, -6.8], '#ffe5a1', 0.24);
  b.box([5.5, 0.4, 2.6], [-2.4, 3.45, -6.8], '#ff6c5e', 0.08);
  b.box([3.0, 1.65, 0.08], [-2.4, 2.3, -5.58], '#263b6b', 0.06);
  b.box([2.2, 0.35, 0.35], [-2.4, 1.18, -5.35], '#ffda4e', 0.07);
  for (const wx of [-4.0, -0.8]) b.cylinder(0.5, 0.3, [wx, 0.57, -5.66], '#1d2030', [Math.PI / 2, 0, 0], 16);
  b.badge('TEA & BACON', '#173251', '#ffe688', 2.8, 0.7, [-2.4, 3.45, -5.45]);
  rig.root.add(b.build('env-backstage'));

  // Swinging lamp and a blinking stage-door bulb.
  for (const sx of [-1, 1]) {
    const lg = new ModelBuilder();
    lg.box([0.08, 2.0, 0.08], [0, 1.0, 0], '#20263c', 0.03);
    lg.box([1.0, 0.6, 0.75], [0, 0, 0], '#303851', 0.14);
    lg.box([0.75, 0.12, 0.56], [0, -0.31, 0], '#fff0a5', 0.08);
    const lamp = lg.build('hanging-lamp');
    lamp.position.set(sx * 7.5, 10.5, -4.2);
    rig.root.add(lamp);
    addBob(rig, lamp, 0.09, 1.0, sx * 1.3);
    addBlinker(rig, lamp, 0.001, 0, 1);
  }
  const beaconB = new ModelBuilder();
  beaconB.box([0.4, 0.45, 0.4], [0, 0, 0], '#ffd23d', 0.09);
  beaconB.box([0.24, 1.05, 0.24], [0, -0.7, 0], '#29324d', 0.05);
  const beacon = beaconB.build('stage-door-beacon');
  beacon.position.set(8, 9.4, -8.7);
  rig.root.add(beacon);
  addBlinker(rig, beacon, 2.2, 0.3, 0.45);
  addClouds(rig, 2, '#ffe5cf');
}

function buildNightShift(rig: EnvironmentRig, loc: LocationDef): void {
  const b = new ModelBuilder();
  groundDisc(b, loc.ground, 58);
  flatPatch(b, 0, 2, 34, 0.3, '#3a4a83');
  flatPatch(b, -12, 4, 0.25, 16, '#3a4a83');
  flatPatch(b, 12, 4, 0.25, 16, '#3a4a83');
  // Two rows of skyline blocks with lit windows.
  const buildingColors = ['#1b2b68', '#2f2572', '#1a3d78', '#3e2965', '#26336c', '#2a1d5b', '#1e3d6d'];
  for (let i = 0; i < 10; i += 1) {
    const x = -20 + i * 4.5;
    const h = 7.5 + ((i * 13) % 5) * 1.6;
    const z = -14.5 - (i % 3) * 1.1;
    const bw = 4.2;
    b.box([bw, h, 3.0], [x, h / 2, z], buildingColors[i % buildingColors.length], 0.15);
    // Lit windows, some bright cyan, some golden.
    const cols = 3;
    const rows = Math.floor((h - 2) / 1.55);
    for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) {
      if ((i * 11 + r * 5 + c * 3) % 7 === 0) continue;
      const wx = x - 1.2 + c * 1.2;
      const wy = 1.7 + r * 1.48;
      b.box([0.7, 0.72, 0.08], [wx, wy, z + 1.54], (r + c + i) % 5 === 0 ? '#6be6ff' : '#ffe37b', 0.05);
    }
    if (i % 3 === 0) b.box([1.3, 0.8, 2.2], [x - 0.9, h + 0.45, z], '#3a2d64', 0.08);
  }
  // Rooftop sign shapes.
  b.box([11.5, 2.1, 0.45], [11.5, 10.8, -11.5], '#0e1535', 0.15);
  b.badge('NEON NIGHTS', '#152256', '#ffe66c', 10, 1.3, [11.5, 10.8, -11.2]);
  b.box([8, 1.7, 0.4], [-12, 9.2, -11.6], '#1b2d60', 0.13);
  b.badge('LOAD OUT', '#4d217b', '#6be8ff', 7, 1.1, [-12, 9.2, -11.33]);
  // Street lamps and a red bus.
  for (const sx of [-1, 1]) {
    b.box([0.28, 6.2, 0.28], [sx * 12.8, 3.1, -5.1], '#1e2542', 0.06);
    b.box([1.3, 0.25, 0.9], [sx * 12.8, 6.15, -4.8], '#fff0a0', 0.12);
    b.box([0.4, 0.12, 0.4], [sx * 12.8, 6.4, -5.1], '#161c37', 0.05);
  }
  // Bus using the bright night-time route colours.
  b.box([5.8, 3.6, 1.65], [-10.5, 2.15, -4.2], '#ef3d57', 0.26);
  b.box([5.86, 0.3, 1.7], [-10.5, 3.88, -4.2], '#fff0c0', 0.1);
  b.box([4.6, 0.76, 0.08], [-10.6, 3.07, -3.34], '#183d72', 0.06);
  b.box([4.6, 0.76, 0.08], [-10.6, 1.55, -3.34], '#183d72', 0.06);
  for (const wx of [-12.35, -8.65]) b.cylinder(0.55, 0.28, [wx, 0.75, -3.32], '#121627', [Math.PI / 2, 0, 0], 16);
  b.badge('NIGHT 100', '#111a38', '#ffe575', 1.5, 0.34, [-11.9, 2.25, -3.3]);
  // Moon and stars are separate so they can glow.
  const moon = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32), new THREE.MeshBasicMaterial({ color: '#fff4ba', transparent: true }));
  moon.position.set(-12, 15.8, -20);
  rig.root.add(moon);
  const starGeo = new THREE.BufferGeometry();
  const starPos: number[] = [];
  for (let i = 0; i < 110; i += 1) {
    starPos.push(-26 + ((i * 71) % 520) / 10, 10 + ((i * 43) % 100) / 10, -22 - (i % 4) * 2);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starsMat = new THREE.PointsMaterial({ color: '#c8d8ff', size: 0.2, transparent: true, opacity: 0.9, depthWrite: false });
  const stars = new THREE.Points(starGeo, starsMat);
  rig.root.add(stars);
  rig.updaters.push((_dt, time) => {
    starsMat.opacity = 0.62 + Math.sin(time * 1.3) * 0.2;
    moon.scale.setScalar(1 + Math.sin(time * 0.5) * 0.02);
  });
  rig.root.add(b.build('env-night-shift'));
  addClouds(rig, 2, '#4d5a9a');
}

function makeRain(): FallSystem {
  const count = 260;
  const positions = new Float32Array(count * 6);
  const velocities = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const x = -22 + ((i * 73) % 440) / 10;
    const y = ((i * 37) % 150) / 10;
    const z = -12 + ((i * 29) % 240) / 10;
    const len = 0.5 + ((i * 7) % 10) / 18;
    positions.set([x, y, z, x - 0.05, y - len, z + 0.03], i * 6);
    velocities[i] = 10 + ((i * 11) % 100) / 20;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.LineBasicMaterial({ color: '#c9edff', transparent: true, opacity: 0.45, depthWrite: false });
  const lines = new THREE.LineSegments(geometry, material);
  lines.frustumCulled = false;
  return { points: lines as unknown as THREE.Points, velocities, positions, count, top: 15, drift: -0.7 };
}

function buildMuddyField(rig: EnvironmentRig, loc: LocationDef): void {
  const b = new ModelBuilder();
  groundDisc(b, loc.ground, 58);
  // Grass belts and broad muddy patches.
  flatPatch(b, -13, 4, 10, 20, '#6f9651', 0.015);
  flatPatch(b, 13, 4, 10, 20, '#789a55', 0.015);
  for (const [x, z, w, d] of [[-6, -1, 11, 3.2], [5, 2.5, 9, 4.2], [-2, 7, 8, 2.2], [8, 8.3, 5.4, 2.2], [-9, 8.2, 5, 2.4]]) {
    flatPatch(b, x, z, w, d, '#6e5032', 0.03, 0.06);
  }
  // The main stage under a sagging tent roof.
  stageRig(b, 0, -9.2, 22, 5.2, 3.6, ['#252544', '#ff5da0', '#ffd73d', '#39d9ee'], 'RAIN OR SHINE');
  const roof = new ModelBuilder();
  roof.box([26, 0.24, 6.8], [0, 7.4, -9.4], '#f6e9ca', 0.08, [0.16, 0, 0]);
  roof.box([26, 0.35, 0.3], [0, 7.05, -6.1], '#ffd33f', 0.07);
  rig.root.add(roof.build('muddy-stage-roof'));
  // Tents.
  const tentA = makeTent('#ffd23e', 5.2, 4.1, 2.8);
  tentA.position.set(-12.5, 0, -3.3);
  rig.root.add(tentA);
  const tentB = makeTent('#ff6c9e', 4.4, 4.0, 2.7);
  tentB.position.set(12.6, 0, -5.7);
  rig.root.add(tentB);
  // Puddles, blue with little white highlights.
  for (const [x, z, r] of [[-1.5, 6, 2.2], [5.8, 3.5, 1.6], [-7.5, 2.6, 1.5], [10.2, 7.1, 1.2], [-10, 7, 1.3], [2.2, 9, 1.0]]) {
    const p = new THREE.CylinderGeometry(r, r, 0.045, 28);
    b.addGeometry(p, '#63b8df', [x, 0.065, z]);
    b.box([r * 0.9, 0.02, 0.12], [x - r * 0.15, 0.095, z - r * 0.2], '#d8f4ff', 0.02, [0, 0.4, 0]);
  }
  // Mud track, flags and a stranded wellie or three.
  flatPatch(b, 0, 2.6, 27, 2.2, '#8d6a40', 0.045, -0.05);
  for (let i = 0; i < 12; i += 1) {
    b.box([0.42, 0.04, 0.26], [-11 + i * 2, 0.07, 2.2 + (i % 3) * 0.45], '#a37b4d', 0.08, [0, 0.32, 0]);
  }
  for (const sx of [-1, 1]) {
    b.box([0.1, 5.8, 0.1], [sx * 14.4, 2.9, -7], '#f1e6c8', 0.03);
    b.box([1.35, 0.78, 0.06], [sx * 14.4 + sx * 0.64, 5.35, -7], sx === -1 ? '#ffd640' : '#ff5c9d', 0.05);
  }
  rig.root.add(b.build('env-muddy'));
  addClouds(rig, 4, '#c6d5e1');
  // Rain: animated line segments.
  const rain = makeRain();
  rig.root.add(rain.points);
  rig.fallers.push(rain);
  addBunting(rig, -11, 11, 10.4, -6.8, 11, ['#ffda45', '#ff6188', '#5bd7ee', '#f2e8ca']);
}

function makeSnow(count = 260): FallSystem {
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    positions.set([-22 + ((i * 71) % 440) / 10, ((i * 31) % 160) / 10, -15 + ((i * 27) % 250) / 10], i * 3);
    velocities[i] = 0.9 + ((i * 13) % 90) / 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color: '#ffffff', size: 0.16, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, velocities, positions, count, top: 16, drift: 0.38 };
}

function buildChristmas(rig: EnvironmentRig, loc: LocationDef): void {
  const b = new ModelBuilder();
  groundDisc(b, loc.ground, 58);
  flatPatch(b, 0, 3, 34, 0.4, '#c7e8ff');
  flatPatch(b, -12, 4, 0.3, 15, '#c7e8ff');
  flatPatch(b, 12, 4, 0.3, 15, '#c7e8ff');
  // Distant snowy stage hall.
  b.box([46, 12, 0.4], [0, 6, -12], '#395b9a', 0.08);
  b.box([46, 0.9, 0.6], [0, 12.3, -11.7], '#e5f7ff', 0.08);
  b.box([34, 3.6, 0.45], [0, 8.8, -11.4], '#1d2c62', 0.1);
  b.badge('MERRY LOAD-OUT', '#bb1d3d', '#fff0a5', 23, 2.1, [0, 8.8, -11.1]);
  // Warm cabin on the left.
  b.box([8.5, 5.2, 4], [-14.5, 2.7, -7.8], '#b5603d', 0.2);
  const cru = new THREE.ConeGeometry(5.5, 2.2, 4);
  cru.rotateY(Math.PI / 4);
  cru.scale(1.18, 1, 0.76);
  b.addGeometry(cru, '#f5fbff', [-14.5, 6.3, -7.8]);
  b.box([2.2, 2.6, 0.1], [-14.5, 1.4, -5.75], '#4a2c2b', 0.08);
  b.box([1.9, 1.75, 0.1], [-14.5, 3.8, -5.72], '#ffdf7d', 0.07);
  b.box([0.1, 1.75, 0.11], [-14.5, 3.8, -5.66], '#a65a2f', 0.03);
  b.box([1.9, 0.1, 0.11], [-14.5, 3.8, -5.66], '#a65a2f', 0.03);
  b.box([1.1, 2.3, 0.9], [-17.2, 8.1, -8.0], '#8d332e', 0.1);
  for (let j = 0; j < 5; j += 1) b.addGeometry(new THREE.SphereGeometry(0.22 + (j % 2) * 0.08, 8, 6), '#fff9e5', [-17.2, 9.2 + j * 0.23, -8.0]);
  // Giant Christmas tree.
  const treeX = 12.2;
  const treeZ = -7.6;
  b.box([1.0, 3.2, 1.0], [treeX, 1.6, treeZ], '#744a2d', 0.13);
  for (let tier = 0; tier < 4; tier += 1) {
    const cone = new THREE.ConeGeometry(4.0 - tier * 0.72, 3.0, 16);
    b.addGeometry(cone, tier % 2 ? '#1a9250' : '#1caa56', [treeX, 2.6 + tier * 1.38, treeZ]);
  }
  // Baubles and colourful fairy lights.
  const baubleCols = ['#ff4d61', '#ffd43e', '#4edaff', '#b685ff', '#fff5dc'];
  for (let i = 0; i < 28; i += 1) {
    const angle = i * 2.3;
    const tier = i % 4;
    const radius = Math.max(0.65, 3.1 - tier * 0.62) * (0.55 + ((i * 7) % 45) / 100);
    b.addGeometry(new THREE.SphereGeometry(0.2 + (i % 3) * 0.04, 8, 6), baubleCols[i % baubleCols.length], [treeX + Math.cos(angle) * radius, 2.35 + tier * 1.34 + Math.sin(angle * 2) * 0.3, treeZ + Math.sin(angle) * radius * 0.75]);
  }
  // A golden five-point star.
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 0.68 : 0.29;
    const sx = Math.cos(a) * r;
    const sy = Math.sin(a) * r;
    if (i === 0) starShape.moveTo(sx, sy);
    else starShape.lineTo(sx, sy);
  }
  starShape.closePath();
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.14, bevelEnabled: false });
  b.addGeometry(starGeo, '#ffda42', [treeX, 8.25, treeZ]);
  // Presents around the tree.
  for (let i = 0; i < 7; i += 1) {
    const px = treeX - 3.2 + (i % 4) * 1.55;
    const pz = treeZ + 1.3 + Math.floor(i / 4) * 0.9;
    const pc = ['#ff506a', '#38a7ff', '#ffd33c', '#7b5dff', '#56d496'][i % 5];
    b.box([1.05, 0.95, 0.9], [px, 0.5, pz], pc, 0.1);
    b.box([1.12, 0.16, 0.26], [px, 0.52, pz], '#fff4cb', 0.03);
    b.box([0.26, 0.16, 0.98], [px, 0.52, pz], '#fff4cb', 0.03);
  }
  // Snowman to the right.
  const snowX = -7.2;
  const snowZ = -2.8;
  b.addGeometry(new THREE.SphereGeometry(1.0, 16, 12), '#f9fdff', [snowX, 1.0, snowZ]);
  b.addGeometry(new THREE.SphereGeometry(0.72, 16, 12), '#f9fdff', [snowX, 2.25, snowZ]);
  b.addGeometry(new THREE.SphereGeometry(0.52, 16, 12), '#f9fdff', [snowX, 3.27, snowZ]);
  b.box([0.14, 0.16, 0.5], [snowX + 0.05, 3.25, snowZ + 0.75], '#ff8f24', 0.08, [Math.PI / 2, 0, 0]);
  for (const sx of [-1, 1]) b.addGeometry(new THREE.SphereGeometry(0.07, 8, 6), '#1d2238', [snowX + sx * 0.18, 3.43, snowZ + 0.46]);
  for (let i = 0; i < 3; i += 1) b.addGeometry(new THREE.SphereGeometry(0.07, 8, 6), '#1d2238', [snowX, 1.45 + i * 0.38, snowZ + 0.72 - i * 0.08]);
  b.box([1.05, 0.18, 0.95], [snowX, 2.76, snowZ], '#ef405a', 0.08);
  b.box([0.72, 0.16, 0.7], [snowX, 3.84, snowZ], '#202335', 0.08);
  b.box([0.46, 0.5, 0.48], [snowX, 4.15, snowZ], '#202335', 0.08);
  for (const sx of [-1, 1]) b.box([0.09, 1.2, 0.09], [snowX + sx * 1.15, 2.55, snowZ], '#7d4e2d', 0.03, [0, 0, sx * 0.75]);
  rig.root.add(b.build('env-christmas'));

  addClouds(rig, 3, '#dfe9f5');
  const snow = makeSnow(320);
  rig.root.add(snow.points);
  rig.fallers.push(snow);
  // Glowing fairy lights threaded over the scene.
  const fairyGeo = new THREE.BufferGeometry();
  const fairyPos: number[] = [];
  for (let i = 0; i < 46; i += 1) {
    const x = -18 + i * 0.8;
    const y = 10.8 + Math.sin(i * 0.67) * 0.85;
    fairyPos.push(x, y, -5.7);
  }
  fairyGeo.setAttribute('position', new THREE.Float32BufferAttribute(fairyPos, 3));
  const fairyMat = new THREE.PointsMaterial({ color: '#ffe782', size: 0.36, transparent: true, opacity: 0.95, depthWrite: false });
  const fairy = new THREE.Points(fairyGeo, fairyMat);
  rig.root.add(fairy);
  rig.updaters.push((_dt, time) => {
    fairyMat.opacity = 0.65 + Math.sin(time * 3.1) * 0.25;
  });
}

function buildCommon(rig: EnvironmentRig, loc: LocationDef): void {
  switch (loc.id) {
    case 'warehouse':
      buildWarehouse(rig, loc);
      return;
    case 'london_street':
      buildLondonStreet(rig, loc);
      return;
    case 'exhibition':
      buildExhibition(rig, loc);
      return;
    case 'arena':
      buildArena(rig, loc);
      return;
    case 'stadium':
      buildStadium(rig, loc);
      return;
    case 'festival':
      buildFestival(rig, loc);
      return;
    case 'backstage':
      buildBackstage(rig, loc);
      return;
    case 'night_shift':
      buildNightShift(rig, loc);
      return;
    case 'muddy_field':
      buildMuddyField(rig, loc);
      return;
    case 'christmas':
      buildChristmas(rig, loc);
      return;
  }
}

export class EnvironmentRig {
  readonly root = new THREE.Group();
  readonly location: LocationDef;
  readonly clouds: Cloud[] = [];
  readonly bobbers: Bobber[] = [];
  readonly spinners: Spinner[] = [];
  readonly blinkers: Blinker[] = [];
  readonly fallers: FallSystem[] = [];
  readonly updaters: Array<(dt: number, time: number) => void> = [];

  constructor(location: LocationDef) {
    this.location = location;
    this.root.name = `env-${location.id}`;
    this.root.position.y = GROUND_Y;
    buildCommon(this, location);
  }

  update(dt: number, time: number): void {
    for (const cloud of this.clouds) {
      cloud.object.position.x = cloud.x + Math.sin(time * cloud.speed + cloud.phase) * cloud.amp;
    }
    for (const bob of this.bobbers) {
      bob.object.position.y = bob.baseY + Math.sin(time * bob.speed + bob.phase) * bob.amp;
    }
    for (const spinner of this.spinners) spinner.object.rotation[spinner.axis] = time * spinner.speed;
    for (const blinker of this.blinkers) {
      const value = Math.sin(time * blinker.rate * Math.PI * 2 + blinker.phase) > 0 ? 1 : 0;
      blinker.object.visible = value <= (blinker.duty ?? 0.6) + 0.001;
    }
    for (const faller of this.fallers) {
      const arr = faller.positions;
      if (faller.points instanceof THREE.LineSegments) {
        for (let i = 0; i < faller.count; i += 1) {
          const base = i * 6;
          const speed = faller.velocities[i];
          arr[base + 1] -= speed * dt;
          arr[base + 4] -= speed * dt;
          const x = (arr[base] ?? 0) + faller.drift * dt;
          const x2 = (arr[base + 3] ?? 0) + faller.drift * dt;
          arr[base] = x;
          arr[base + 3] = x2;
          if (arr[base + 1] < 0) {
            const ny = faller.top + (faller.velocities[i] % 1) * 3;
            const len = arr[base + 1] - arr[base + 4];
            arr[base + 1] = ny;
            arr[base + 4] = ny - len;
          }
        }
      } else {
        for (let i = 0; i < faller.count; i += 1) {
          const base = i * 3;
          arr[base + 1] -= faller.velocities[i] * dt * 2.1;
          arr[base] += Math.sin(time * 0.7 + i) * faller.drift * dt;
          if (arr[base + 1] < 0) arr[base + 1] = faller.top + (i % 9) * 0.35;
          if (arr[base] > 24) arr[base] = -24;
        }
      }
      (faller.points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
    for (const update of this.updaters) update(dt, time);
  }
}

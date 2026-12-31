import * as THREE from 'three';
import { liftSideMarks } from './vehicle-marks';
import { ModelBuilder } from './model-builder';
import { VEHICLE_MATERIAL } from './materials';
import {
  CAREER_FLEET_MODEL,
  FLEET_MODELS,
  FleetGlb,
  drawnTyreRadius,
  loadFleetGlb,
  type FleetCode,
} from './fleet-glb';
import {
  FLEET_GROUND_Y,
  buildCareerFitReport,
  fitCareerGlb,
  type CareerFitPlan,
  type FleetFitReport,
} from './fleet-fit';
import type { VehicleDef } from '../game/types';

export const GROUND_Y = FLEET_GROUND_Y;
const DARK = '#23263b';
const TYRE = '#1a1b2a';
const METAL = '#d7e0ec';
const GLASS = '#223b77';
const GLASS_HIGHLIGHT = '#8bc9ff';
const LAMP = '#fff0a0';

export interface LiveryColors {
  primary: string;
  stripe: string;
}

/**
 * Honest state of the fleet GLB for one gameplay vehicle. `procedural` means
 * no load has been requested yet, `loading` means the procedural rig is on
 * screen while the GLB is in flight, `glb` means the supplied model took over
 * and `fallback` means the load failed and the procedural rig stays active.
 */
export type FleetGameplayStatus = 'loading' | 'glb' | 'fallback' | 'procedural';

export interface FleetGameplayState {
  code: FleetCode;
  assetId: string;
  status: FleetGameplayStatus;
  reason: string | null;
  /** Number of procedural visual roots switched off when the GLB activated. */
  hiddenProcedural: number;
}

function addWheel(root: THREE.Group, wheels: THREE.Group[], x: number, z: number, radius: number): void {
  const group = new THREE.Group();
  group.position.set(x, GROUND_Y + radius, z);
  const b = new ModelBuilder();
  b.cylinder(radius, 0.34, [0, 0, 0], TYRE, [0, 0, Math.PI / 2], 24);
  b.cylinder(radius * 0.64, 0.36, [0, 0, 0], '#cfd9e7', [0, 0, Math.PI / 2], 20);
  b.cylinder(radius * 0.34, 0.38, [0, 0, 0], '#2a2c41', [0, 0, Math.PI / 2], 18);
  b.cylinder(radius * 0.16, 0.41, [0, 0, 0], '#ffd543', [0, 0, Math.PI / 2], 14);
  // Spokes and a bright dot make the wheel spin readable without needing a texture.
  b.box([0.39, radius * 0.25, radius * 0.2], [0, radius * 0.48, 0], '#ffdd55', 0.03);
  b.box([0.39, radius * 0.2, radius * 0.25], [0, -radius * 0.48, 0], '#f6f8ff', 0.03);
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    b.cylinder(radius * 0.07, 0.39, [0, Math.sin(angle) * radius * 0.4, Math.cos(angle) * radius * 0.4], '#aeb9ca', [0, 0, Math.PI / 2], 8);
  }
  group.add(b.build('wheel', VEHICLE_MATERIAL));
  root.add(group);
  wheels.push(group);
}

/**
 * Continuous panel-van nose: the bonnet stands forward of a swept screen and
 * the high cab shoulder meets the cargo bulkhead instead of sitting beside it.
 */
function addTransitCab(b: ModelBuilder, livery: LiveryColors, x: number, z: number, length: number, h: number, w: number): void {
  const front = z - length / 2 - 0.36;
  const rear = z + length / 2 + 0.04;
  const bonnet = front + length * 0.29;
  const screenTop = front + length * 0.56;
  const face = new THREE.Shape();
  face.moveTo(front + 0.045, 0);
  face.lineTo(rear, 0);
  face.lineTo(rear, h);
  face.lineTo(screenTop + 0.13, h);
  face.lineTo(screenTop, h * 0.97);
  face.lineTo(bonnet, h * 0.54);
  face.lineTo(front + 0.15, h * 0.50);
  face.lineTo(front, h * 0.39);
  face.closePath();
  b.addGeometry(new THREE.ExtrudeGeometry(face, {
    depth: w - 0.095, bevelEnabled: true, bevelSize: 0.046, bevelThickness: 0.047,
    bevelSegments: 2, steps: 1,
  }), livery.primary, [x + w / 2 - 0.047, 0, 0], [0, -Math.PI / 2, 0]);

  const dy = h * 0.43;
  const dz = screenTop - bonnet;
  const tilt = Math.atan2(dz, dy);
  const glassY = h * 0.752;
  const glassZ = (screenTop + bonnet) / 2 - 0.045;
  b.box([w * 0.85, Math.hypot(dy, dz) * 0.83, 0.055], [x, glassY, glassZ], GLASS, 0.024, [tilt, 0, 0]);
  b.box([w * 0.56, 0.036, 0.032], [x - w * 0.09, glassY + 0.31, glassZ + Math.tan(tilt) * 0.31 - 0.02], GLASS_HIGHLIGHT, 0.012, [tilt, 0, 0]);
  b.box([w * 0.91, 0.22, 0.22], [x, 0.09, front - 0.015], DARK, 0.07);
  b.box([w * 0.48, h * 0.118, 0.074], [x, h * 0.264, front - 0.022], DARK, 0.035);
  b.box([w * 0.37, 0.025, 0.028], [x, h * 0.272, front - 0.068], METAL, 0.009);
  b.box([w * 0.24, 0.045, 0.03], [x, 0.085, front - 0.129], livery.stripe, 0.012);
  for (const side of [-1, 1]) {
    const edge = x + side * (w / 2 + 0.018);
    const sideGlass = new THREE.Shape();
    const local = -side;
    sideGlass.moveTo(local * (bonnet + 0.12), h * 0.57);
    sideGlass.lineTo(local * (screenTop + 0.065), h * 0.905);
    sideGlass.lineTo(local * (rear - 0.15), h * 0.905);
    sideGlass.lineTo(local * (rear - 0.15), h * 0.58);
    sideGlass.closePath();
    // Reverse the plane on the far side so its outward face is visible from both cameras.
    b.addGeometry(new THREE.ShapeGeometry(sideGlass), GLASS, [edge, 0, 0], [0, side * Math.PI / 2, 0]);
    b.box([0.048, 0.055, length * 0.68], [edge, h * 0.50, rear - length * 0.41], livery.stripe, 0.016);
    b.box([0.054, 0.07, 0.22], [edge, h * 0.47, rear - 0.24], DARK, 0.023);
    b.box([0.046, h * 0.34, 0.025], [edge, h * 0.272, rear - 0.12], '#919baa', 0.009);
    b.box([w * 0.16, 0.19, 0.09], [x + side * w * 0.337, h * 0.33, front - 0.026], LAMP, 0.038, [0, side * 0.15, side * -0.065]);
    b.box([0.20, 0.22, 0.12], [edge + side * 0.10, h * 0.62, bonnet + 0.13], DARK, 0.046);
    b.box([0.17, 0.05, 0.065], [edge + side * 0.04, h * 0.62, bonnet + 0.13], DARK, 0.024);
  }
}

function addCab(
  b: ModelBuilder,
  vehicle: VehicleDef,
  livery: LiveryColors,
  centerX: number,
  centerZ: number,
  length: number,
  height: number,
): void {
  const width = vehicle.grid[0] + 0.12;
  if (vehicle.id === 'transit') {
    addTransitCab(b, livery, centerX, centerZ, length, height, width);
    return;
  }
  const front = centerZ - length / 2;
  b.box([width, height, length], [centerX, height / 2, centerZ], livery.primary, 0.2, [0, 0, 0], 3);
  // Front face details.
  b.box([width * 0.84, height * 0.33, 0.07], [centerX, height * 0.68, front - 0.015], GLASS, 0.07);
  b.box([width * 0.58, 0.055, 0.085], [centerX, height * 0.78, front - 0.04], GLASS_HIGHLIGHT, 0.02);
  b.box([width * 0.44, height * 0.17, 0.06], [centerX, height * 0.31, front - 0.03], DARK, 0.045);
  for (let i = -1; i <= 1; i += 1) {
    b.box([width * 0.32, 0.04, 0.07], [centerX, height * 0.31 + i * height * 0.045, front - 0.065], METAL, 0.015);
  }
  for (const sx of [-1, 1]) {
    b.box([width * 0.14, height * 0.115, 0.07], [centerX + sx * width * 0.33, height * 0.31, front - 0.045], LAMP, 0.04);
    b.box([width * 0.04, height * 0.34, length * 0.38], [centerX + sx * (width / 2 + 0.015), height * 0.68, centerZ - length * 0.1], GLASS, 0.04);
    b.box([width * 0.03, height * 0.17, length * 0.86], [centerX + sx * (width / 2 + 0.02), height * 0.45, centerZ], livery.stripe, 0.03);
    // Mirrors on stalks.
    b.box([0.23, 0.29, 0.11], [centerX + sx * (width / 2 + 0.17), height * 0.69, centerZ - length * 0.28], DARK, 0.045);
    b.box([0.16, 0.07, 0.06], [centerX + sx * (width / 2 + 0.075), height * 0.69, centerZ - length * 0.28], DARK, 0.025);
  }
  b.box([width + 0.16, 0.25, 0.23], [centerX, 0.06, front - 0.04], '#2b2e43', 0.07);
  b.box([width + 0.08, 0.19, 0.18], [centerX, 0.09, centerZ + length / 2 + 0.05], '#2b2e43', 0.06);
  b.box([0.66, 0.12, 0.22], [centerX, height + 0.055, centerZ - length * 0.1], '#ffbd2b', 0.05);
  b.box([0.36, 0.045, 0.17], [centerX, height + 0.13, centerZ - length * 0.1], '#fff2c2', 0.025);
  const badgeY = height * 0.53;
  const badgeZ = centerZ + length * 0.12;
  b.badge('LOAD OUT', '#13214d', '#fff9e8', Math.min(1.4, length * 0.76), 0.34, [centerX + width / 2 + 0.031, badgeY, badgeZ], [0, Math.PI / 2, 0]);
  b.badge('LOAD OUT', '#13214d', '#fff9e8', Math.min(1.4, length * 0.76), 0.34, [centerX - width / 2 - 0.031, badgeY, badgeZ], [0, -Math.PI / 2, 0]);
  // A little warm grille smile.
  b.box([width * 0.21, 0.055, 0.07], [centerX, height * 0.23, front - 0.02], livery.stripe, 0.025);
}

/** Fleet preview shells: decorative only. Keep floor and collision grids unchanged. */
function addFleetPreviewTrim(
  b: ModelBuilder, vehicle: VehicleDef, livery: LiveryColors, x: number, z: number, length: number, h: number,
): void {
  const w = vehicle.grid[0] + 0.12;
  const front = z - length / 2;
  if (vehicle.id === 'luton') {
    // Short bonnet under the Luton overcab box.
    b.box([w * 0.91, h * 0.39, 0.38], [x, h * 0.24, front - 0.14], livery.primary, 0.11, [0, 0, 0], 2);
    b.box([w * 0.44, 0.14, 0.075], [x, h * 0.21, front - 0.35], DARK, 0.03);
    for (const side of [-1, 1]) {
      b.box([w * 0.15, 0.14, 0.08], [x + side * w * 0.33, h * 0.31, front - 0.34], LAMP, 0.035);
    }
  } else if (vehicle.id === 'rigid7_5' || vehicle.id === 'rigid18') {
    const heavy = vehicle.id === 'rigid18';
    // The 18t gets a taller roof and wider grille than the 7.5t.
    if (heavy) b.box([w * 0.92, 0.44, length * 0.79], [x, h + 0.18, z + length * 0.02], livery.primary, 0.13, [0, 0, 0], 2);
    b.box([w * (heavy ? 0.74 : 0.60), h * (heavy ? 0.30 : 0.22), 0.095],
      [x, h * 0.29, front - 0.09], DARK, 0.04);
    for (let i = 0; i < (heavy ? 3 : 2); i++) {
      b.box([w * (heavy ? 0.60 : 0.49), 0.045, 0.045], [x, h * (0.24 + i * 0.065), front - 0.143], METAL, 0.012);
    }
    for (const side of [-1, 1]) {
      b.box([w * 0.11, 0.17, 0.10], [x + side * w * 0.423, h * 0.30, front - 0.112], LAMP, 0.035);
      b.box([0.26, 0.10, 0.49], [x + side * w * 0.46, -0.24, z + length * 0.26], METAL, 0.025);
    }
  } else if (vehicle.id === 'artic44') {
    // Tall cab-over roof, wide grille and exposed tractor steps and coupling.
    b.box([w * 0.91, h * 0.44, length * 0.79], [x, h * 1.14, z + length * 0.06], livery.primary, 0.17, [0, 0, 0], 2);
    b.box([w * 0.9, 0.15, 0.13], [x, h * 0.88, front - 0.065], livery.stripe, 0.045);
    b.box([w * 0.71, h * 0.34, 0.09], [x, h * 0.26, front - 0.105], DARK, 0.045);
    for (let i = 0; i < 3; i++) {
      b.box([w * 0.56, 0.047, 0.055], [x, h * (0.18 + i * 0.075), front - 0.158], METAL, 0.012);
    }
    for (const side of [-1, 1]) {
      b.box([0.32, 0.13, 0.73], [x + side * w * 0.43, -0.24, z], METAL, 0.035);
      b.box([0.30, 0.26, 0.35], [x + side * (w / 2 + 0.035), h * 0.70, z - length * 0.24], DARK, 0.055);
    }
  }
}

export class VehicleRig {
  readonly root = new THREE.Group();
  readonly vehicle: VehicleDef;
  readonly W: number;
  readonly H: number;
  readonly D: number;
  readonly wheels: THREE.Group[] = [];

  private readonly livery: LiveryColors;
  private readonly wallLeft: THREE.Group;
  private readonly wallRight: THREE.Group;
  private readonly departureRoof: THREE.Group;
  private readonly leftDoor = new THREE.Group();
  private readonly rightDoor = new THREE.Group();
  private readonly tailLift: THREE.Group | null = null;
  /** Top-level procedural visuals that the GLB replaces (never floorPick/cargo/straps). */
  private readonly proceduralVisuals: THREE.Object3D[] = [];

  private doorOpen = 0;
  private doorTarget = 0;
  private liftY = 0;
  private liftTarget = 0;
  private wheelSpin = 0;
  private cameraSide = 1;

  private readonly fleetCode: FleetCode;
  private readonly fleetState: FleetGameplayState;
  private fleetGlb: FleetGlb | null = null;
  private fleetLoad: Promise<void> | null = null;
  private fleetLoadToken = 0;
  private fleetDisposed = false;
  private fleetScaleY = 1;
  private fleetFitPlan: CareerFitPlan | null = null;
  private fleetFitReport: FleetFitReport | null = null;
  /** Turn asked for by setWheelSpin, in radians. */
  private fleetWheelRoll = 0;
  /** Being driven by its scene: the wheels follow the distance it moves. */
  private driving = false;
  private readonly lastPlace = new THREE.Vector3();
  private readonly fleetWheelTurn: number[] = [];
  private fleetWallsLeft: string[] = [];
  private fleetWallsRight: string[] = [];
  private fleetSlats: string[] = [];
  private fleetSlatHeight = 0;
  private fleetHasTailLift = false;

  /** `marksWithPanel`: the arrows on a side panel go when the panel is cut away, instead of hanging in the air. */
  constructor(vehicle: VehicleDef, livery: LiveryColors, private readonly marksWithPanel = false) {
    this.vehicle = vehicle;
    this.livery = livery;
    this.W = vehicle.grid[0];
    this.H = vehicle.grid[1];
    this.D = vehicle.grid[2];
    this.fleetCode = CAREER_FLEET_MODEL[vehicle.id];
    this.fleetState = {
      code: this.fleetCode,
      assetId: FLEET_MODELS[this.fleetCode].assetId,
      status: 'procedural',
      reason: null,
      hiddenProcedural: 0,
    };
    this.root.name = `vehicle-${vehicle.id}`;
    const W = this.W;
    const H = this.H;
    const D = this.D;
    const cx = W / 2;

    const body = new ModelBuilder();
    // Floor slab: its top is at y = 0, exactly where the grid logic starts.
    body.box([W + 0.2, 0.18, D + 0.18], [cx, -0.09, D / 2], '#dce8f3', 0.055);
    // Chassis rails.
    body.box([W + 0.33, 0.24, D + 0.3], [cx, -0.28, D / 2], DARK, 0.07);
    // Coloured floor edge so the truck reads at a glance without covering the grid.
    body.box([W - 0.12, 0.035, 0.075], [cx, 0.012, 0.09], livery.stripe, 0.025);
    body.box([W - 0.12, 0.035, 0.075], [cx, 0.012, D - 0.09], livery.stripe, 0.025);
    body.box([0.075, 0.035, D - 0.16], [0.08, 0.012, D / 2], livery.stripe, 0.025);
    body.box([0.075, 0.035, D - 0.16], [W - 0.08, 0.012, D / 2], livery.stripe, 0.025);
    // Top rails and four corner posts frame a deliberately open cutaway.
    for (const sx of [0, W]) {
      body.box([0.12, 0.13, D + 0.1], [sx, H + 0.025, D / 2], '#eef4fb', 0.035);
      body.box([0.14, 0.11, D + 0.06], [sx, 0.05, D / 2], METAL, 0.035);
    }
    for (const sz of [0, D]) {
      body.box([W + 0.1, 0.13, 0.12], [cx, H + 0.025, sz], '#eef4fb', 0.035);
      body.box([0.16, H + 0.08, 0.16], [0, H / 2, sz], METAL, 0.04);
      body.box([0.16, H + 0.08, 0.16], [W, H / 2, sz], METAL, 0.04);
    }
    // Front bulkhead. The far wall is always solid; the near side wall is hidden dynamically.
    body.box([W, H, 0.08], [cx, H / 2, -0.035], '#d5e4f4', 0.035);
    body.box([W + 0.02, 0.38, 0.07], [cx, H * 0.56, -0.085], livery.stripe, 0.03);
    // Rear threshold.
    body.box([W + 0.2, 0.12, 0.16], [cx, 0.02, D + 0.02], '#f6f8ff', 0.035);

    for (const side of [-1, 1]) {
      const edge = side < 0 ? -0.075 : W + 0.075;
      body.box([0.13, 0.21, 0.14], [edge, -0.10, D + 0.1], '#394052', 0.028);
      body.box([0.11, 0.10, 0.05], [edge, -0.075, D + 0.192], '#ec4451', 0.02);
      body.box([0.11, 0.055, 0.05], [edge, -0.154, D + 0.192], '#ffbd45', 0.016);
    }

    // Rear under-run bar and plate sit below the cargo grid and above the road.
    const rearBar = vehicle.cabStyle === 'van' ? W * 0.98 : W * 0.91;
    body.box([rearBar, 0.19, 0.20], [cx, -0.27, D + 0.13], DARK, 0.045);
    body.box([0.46, 0.13, 0.045], [cx, -0.26, D + 0.252], '#f6d550', 0.015);
    for (const side of [-1, 1]) {
      const x = cx + side * (rearBar * 0.44);
      body.box([0.23, 0.085, 0.045], [x, -0.26, D + 0.255], '#ec4451', 0.017);
      body.box([0.085, 0.065, 0.043], [x - side * 0.17, -0.26, D + 0.252], '#fff0b4', 0.014);
    }

    const rigBody = body.build('vehicle-body', VEHICLE_MATERIAL);
    this.root.add(rigBody);
    this.wallLeft = this.buildWall(-1, livery);
    this.wallRight = this.buildWall(1, livery);
    this.root.add(this.wallLeft, this.wallRight);
    const roof = new ModelBuilder();
    const panelVan = vehicle.cabStyle === 'van';
    const crown = panelVan ? 0.23 : 0.14;
    roof.box([W + 0.16, crown, D + 0.15], [cx, H + crown / 2, D / 2],
      panelVan ? livery.primary : '#edf3f8', 0.09);
    for (const x of [0.07, W - 0.07]) {
      roof.box([0.069, 0.063, D - 0.12], [x, H + crown, D / 2], '#d1dce8', 0.022);
    }
    if (panelVan) {
      // The painted side pressing joins the cab only in the finished van pose.
      // During play the original light interior panel and cutaway remain unchanged.
      for (const side of [-1, 1]) {
        const x = cx + side * (W / 2 + 0.144);
        roof.box([0.034, H - 0.105, D - 0.13], [x, H * 0.50, D * 0.50], livery.primary, 0.016);
        roof.box([0.034, 0.105, D - 0.21], [x + side * 0.029, H * 0.14, D * 0.50], DARK, 0.016);
        roof.box([0.022, 0.06, D - 0.24], [x + side * 0.024, H * 0.47, D * 0.50], livery.stripe, 0.01);
        roof.box([0.024, H * 0.70, 0.023], [x + side * 0.017, H * 0.50, D * 0.61], '#657180', 0.008);
        roof.box([0.072, 0.065, 0.23], [x + side * 0.036, H * 0.41, D * 0.56], DARK, 0.024);
      }
    }
    this.departureRoof = roof.build('vehicle-departure-roof', VEHICLE_MATERIAL);
    this.departureRoof.visible = false;
    this.root.add(this.departureRoof);

    const cabLen = vehicle.cabStyle === 'van' ? 1.9 : 1.65;
    const cabH =
      vehicle.cabStyle === 'van'
        ? Math.max(2.4, H - 0.25)
        : Math.min(2.35, Math.max(1.9, H * 0.52));
    const gap = vehicle.cabStyle === 'artic' ? 1.05 : 0.05;
    const cabZ = -gap - cabLen / 2;
    const cab = new ModelBuilder();
    addCab(cab, vehicle, livery, cx, cabZ, cabLen, cabH);
    addFleetPreviewTrim(cab, vehicle, livery, cx, cabZ, cabLen, cabH);
    // Chassis link between cab and cargo.
    cab.box([W * 0.83, 0.27, cabLen + gap + 0.22], [cx, -0.3, -gap / 2 - cabLen / 2 + 0.09], DARK, 0.06);
    if (vehicle.cabStyle === 'luton') {
      const podZ = -cabLen * 0.42;
      const podH = Math.max(1.1, H - cabH + 0.25);
      cab.box([W + 0.14, podH, cabLen * 0.83], [cx, cabH - 0.12 + podH / 2, podZ], livery.primary, 0.14, [0, 0, 0], 3);
      cab.box([W + 0.17, 0.24, cabLen * 0.83], [cx, cabH - 0.03 + podH, podZ], '#f6f9ff', 0.06);
      cab.box([W + 0.17, 0.28, 0.07], [cx, cabH * 0.5, -cabLen * 0.82], livery.stripe, 0.03);
      cab.badge('LUTON', '#15305e', '#fff6da', 1.25, 0.34, [cx + (W + 0.15) / 2 + 0.005, cabH * 0.56, podZ], [0, Math.PI / 2, 0]);
    }
    if (vehicle.cabStyle === 'artic') {
      cab.box([W * 0.86, 0.35, 0.52], [cx, -0.13, -gap * 0.55], '#f4e9c8', 0.07);
      cab.cylinder(0.48, 0.13, [cx, 0.09, -gap * 0.55], '#3c4354', [0, 0, 0], 12);
      cab.box([W * 0.78, 0.15, 0.23], [cx, H * 0.22, -0.18], '#344050', 0.035);
    }
    this.root.add(cab.build('vehicle-cab', VEHICLE_MATERIAL));

    // Wheels. The taller rigs get more axles; the artic has a separate tractor axle too.
    const wheelR = vehicle.cabStyle === 'van' || vehicle.cabStyle === 'luton' ? 0.5 : 0.55;
    const axlePositions: number[] = [];
    if (vehicle.cabStyle === 'van') axlePositions.push(-cabLen * 0.64, D - 1.05);
    else if (vehicle.cabStyle === 'luton') axlePositions.push(-cabLen * 0.62, D - 1.12);
    else if (vehicle.cabStyle === 'rigid') axlePositions.push(-cabLen * 0.62, D - 1.1, D - 2.35);
    else axlePositions.push(cabZ - cabLen * 0.1, cabZ + cabLen * 0.55, D - 1.1, D - 2.35, D - 3.6);
    const outerX = W + 0.15;
    for (const z of axlePositions) {
      addWheel(this.root, this.wheels, -0.12, z, wheelR);
      addWheel(this.root, this.wheels, outerX, z, wheelR);
    }

    // Rear door leaves, hinged on their outside edges.
    const leafWidth = W / 2 - 0.085;
    this.leftDoor.name = 'vehicle-door-left';
    this.leftDoor.position.set(0.06, 0, D + 0.08);
    this.leftDoor.add(this.buildDoor(leafWidth, -1, livery));
    this.rightDoor.name = 'vehicle-door-right';
    this.rightDoor.position.set(W - 0.06, 0, D + 0.08);
    this.rightDoor.add(this.buildDoor(leafWidth, 1, livery));
    this.root.add(this.leftDoor, this.rightDoor);

    if (vehicle.hasTailLift) {
      const lift = new THREE.Group();
      lift.name = 'vehicle-tail-lift';
      const lb = new ModelBuilder();
      lb.box([W * 0.86, 0.12, 0.68], [cx, 0, 0.15], '#bcc8d6', 0.055);
      lb.box([W * 0.86, 0.076, 0.075], [cx, -0.022, 0.476], '#e6ab32', 0.024);
      for (let i = -3; i <= 3; i += 1) {
        lb.box([0.046, 0.02, 0.49], [cx + i * W * 0.106, 0.063, 0.14], '#485566', 0.008);
      }
      for (const side of [-1, 1]) {
        lb.box([0.08, 0.07, 0.58], [cx + side * W * 0.415, -0.036, 0.14], '#7e8c9e', 0.023);
        lb.box([0.13, 0.038, 0.068], [cx + side * W * 0.385, -0.062, 0.39], '#e85258', 0.01);
      }
      lift.add(lb.build('tail-lift-deck', VEHICLE_MATERIAL));
      lift.position.set(0, -0.86, D + 0.24);
      this.tailLift = lift;
      this.liftY = -0.86;
      this.liftTarget = -0.86;
      this.root.add(lift);
    } else {
      this.tailLift = null;
    }

    this.setDoorOpenness(1, true);
    this.setCameraSide(1);
    // Snapshot the procedural rig as it was built. The fleet GLB hides exactly
    // these roots (once) when it takes over; grid, floor pick, cargo and straps
    // live outside this rig and are never touched.
    this.proceduralVisuals.push(...this.root.children);
  }

  /** Current fleet GLB state; safe to call at any point in the lifecycle. */
  getFleetState(): FleetGameplayState {
    return { ...this.fleetState };
  }

  getDebugState() {
    return {
      vehicleId: this.vehicle.id,
      grid: [this.W, this.H, this.D],
      fleet: this.getFleetState(),
      fit: this.getFitReport(),
    };
  }

  /**
   * Machine-readable bay-fit / alignment report for the active supplied GLB,
   * or null while the procedural rig is on screen. Measured from the fitted
   * scene at activation (closed-door rest pose) and safe to call any time.
   */
  getFitReport(): FleetFitReport | null {
    return this.fleetFitReport ? (JSON.parse(JSON.stringify(this.fleetFitReport)) as FleetFitReport) : null;
  }

  /** Loaded fleet model (or null while procedural / after fallback / dispose). */
  get fleetModel(): FleetGlb | null {
    return this.fleetGlb;
  }

  /**
   * Lazy-load the mapped supplied GLB after the procedural rig exists. Never
   * rejects: failures leave the procedural rig untouched and record an honest
   * `fallback` state. Resolves after the model attached, failed, or was stale.
   */
  loadFleetModel(): Promise<void> {
    if (this.fleetLoad) return this.fleetLoad;
    if (this.fleetDisposed) return Promise.resolve();
    const token = ++this.fleetLoadToken;
    const code = this.fleetCode;
    this.fleetState.status = 'loading';
    this.fleetState.reason = null;
    this.fleetLoad = loadFleetGlb(code)
      .then((glb) => {
        if (this.fleetDisposed || token !== this.fleetLoadToken) {
          glb.dispose();
          return;
        }
        try {
          this.activateFleetModel(glb);
        } catch (error) {
          glb.dispose();
          this.markFallback(error);
        }
      })
      .catch((error: unknown) => {
        if (this.fleetDisposed || token !== this.fleetLoadToken) return;
        this.markFallback(error);
      });
    return this.fleetLoad;
  }

  private markFallback(error: unknown): void {
    this.fleetState.status = 'fallback';
    this.fleetState.reason = error instanceof Error ? error.message : String(error);
    this.fleetState.hiddenProcedural = 0;
  }

  /**
   * Fit the enclosed GLB to the fixed game bay. Source cabs face +Z, so the
   * model is rotated 180° about Y; the deck zone then spans the bay footprint
   * and the roof underside sits at the bay ceiling. Playable dimensions are
   * never touched. Below the deck the "suspension fit" re-maps source height
   * so wheel bottoms land on GROUND_Y instead of sinking below the road; see
   * `fitCareerGlb` in render/fleet-fit.ts.
   */
  private activateFleetModel(glb: FleetGlb): void {
    const code = this.fleetCode;
    const plan = fitCareerGlb(glb, this.vehicle);
    const report = buildCareerFitReport(this.vehicle, glb, plan);
    const sy = plan.transform.scale[1];
    glb.setShadows(true, true);
    glb.setPaint(this.livery.primary);

    const names = [...glb.nodes.keys()];
    this.fleetWallsLeft = names.filter((name) => /^Wall-1_/.test(name));
    this.fleetWallsRight = names.filter((name) => /^(?:Wall1_|Slider1_)/.test(name));
    if (this.marksWithPanel) {
      const marks = liftSideMarks(glb, this.fleetWallsLeft, this.fleetWallsRight);
      this.fleetWallsLeft.push(...marks.left);
      this.fleetWallsRight.push(...marks.right);
    }
    this.fleetSlats = names.filter((name) => /^Slat\d+$/.test(name)).sort();
    this.fleetSlatHeight = 0;
    if (this.fleetSlats.length > 1) {
      const ys = this.fleetSlats.map((name) => glb.restPositions.get(name)?.y ?? 0);
      this.fleetSlatHeight = ((ys[ys.length - 1]! - ys[0]!) * this.fleetSlats.length) / (this.fleetSlats.length - 1);
    }
    this.fleetHasTailLift = Boolean(glb.node('LiftHinge') && glb.node('TailLift'));
    this.fleetScaleY = sy;
    this.fleetGlb = glb;
    this.fleetFitPlan = plan;
    this.root.add(glb.root);

    // Hide every procedural visual root exactly once. From here on the
    // procedural pose toggles are skipped so nothing can re-show a mesh.
    let hidden = 0;
    for (const object of this.proceduralVisuals) {
      if (object.visible) hidden += 1;
      object.visible = false;
    }
    this.fleetState.status = 'glb';
    this.fleetState.reason = null;
    this.fleetState.hiddenProcedural = hidden;
    // Measure the open-door cutaway at a fixed fully-open pose so the report
    // does not depend on whether this GLB first loaded on Home (closed doors)
    // or straight into a level. The pre-activation pose is restored afterwards.
    const restoreOpen = this.doorOpen;
    const restoreTarget = this.doorTarget;
    this.doorOpen = 1;
    this.doorTarget = 1;
    this.applyFleetPose();
    if (report.doorClearance) {
      const leaves = [...glb.nodes.keys()].filter((name) => /^Door-1$|^Door1$|^Slat\d+$/.test(name));
      const openHidden = leaves.length > 0 && leaves.every((name) => glb.node(name)!.visible === false);
      report.doorClearance.openHidden = openHidden;
      report.checks.push({ name: 'open_doors_hidden', ok: openHidden, tolerance: 0, actual: openHidden ? 0 : 1 });
      report.ok = report.checks.every((item) => item.ok);
    }
    this.fleetFitReport = report;
    this.doorOpen = restoreOpen;
    this.doorTarget = restoreTarget;
    this.applyFleetPose();
  }

  private buildWall(side: -1 | 1, livery: LiveryColors): THREE.Group {
    const { W, H, D } = this;
    const b = new ModelBuilder();
    const x = side === -1 ? -0.06 : W + 0.06;
    b.box([0.1, H, D], [x, H / 2, D / 2], '#e5eff9', 0.035);
    b.box([0.02, H * 0.16, D - 0.2], [x + side * 0.064, H * 0.48, D / 2], livery.stripe, 0.025);
    b.box([0.02, 0.12, D - 0.2], [x + side * 0.064, H * 0.82, D / 2], livery.primary, 0.025);
    return b.build(`vehicle-wall-${side}`, VEHICLE_MATERIAL);
  }

  private buildDoor(leafWidth: number, side: -1 | 1, livery: LiveryColors): THREE.Group {
    const { H } = this;
    const b = new ModelBuilder();
    const centerX = -side * (leafWidth / 2 + 0.018);
    const hingeX = centerX + side * leafWidth * 0.39;
    const lockX = centerX - side * leafWidth * 0.335;
    const van = this.vehicle.cabStyle === 'van';
    b.box([leafWidth, H - 0.14, 0.10], [centerX, H / 2, 0], van ? livery.primary : '#eaf2fb', 0.045);
    b.box([leafWidth - 0.12, H * 0.095, 0.032], [centerX, H * 0.55, 0.062], livery.stripe, 0.014);
    if (van) {
      // Pressed steel blanks give a high-roof panel van its real split rear silhouette.
      b.box([leafWidth * 0.81, H * 0.26, 0.043], [centerX, H * 0.725, 0.063], '#c5d2e0', 0.02);
      b.box([leafWidth * 0.75, H * 0.225, 0.029], [centerX, H * 0.73, 0.085], livery.primary, 0.014);
      b.box([leafWidth * 0.86, H * 0.108, 0.039], [centerX, H * 0.145, 0.07], '#b2bfcc', 0.018);
      b.box([0.14, 0.25, 0.09], [lockX, H * 0.48, 0.087], DARK, 0.038);
    } else {
      const artic = this.vehicle.cabStyle === 'artic';
      b.box([leafWidth - 0.12, 0.07, 0.05], [centerX, H - 0.12, 0.068], METAL, 0.02);
      b.cylinder(artic ? 0.052 : 0.039, H * 0.76, [lockX, H * 0.51, 0.117], '#8c9bad', [0, 0, 0], 8);
      for (const fraction of [0.2, 0.5, 0.82]) {
        b.box([0.16, 0.10, 0.11], [lockX, H * fraction, 0.094], DARK, 0.024);
      }
      b.box([0.25, 0.065, 0.102], [lockX - side * 0.09, H * 0.465, 0.155], METAL, 0.018);
      for (let i = 0; i < 4; i += 1) {
        b.box([leafWidth * 0.15, 0.082, 0.035], [centerX + (i - 1.5) * leafWidth * 0.19, H * 0.125, 0.072],
          i % 2 === 0 ? '#e8b738' : '#ad4247', 0.014, [0, 0, side * -0.48]);
      }
    }
    for (const fraction of [0.28, 0.73]) {
      b.box([leafWidth * 0.22, 0.095, 0.065], [hingeX - side * 0.075, H * fraction, 0.073], '#798597', 0.025);
    }
    const group = new THREE.Group();
    group.add(b.build('vehicle-door', VEHICLE_MATERIAL));
    return group;
  }

  setDoorOpenness(value: number, immediate = false): void {
    this.doorTarget = Math.max(0, Math.min(1, value));
    if (immediate) this.doorOpen = this.doorTarget;
    this.applyDoorPose();
  }

  private applyDoorPose(): void {
    if (this.fleetGlb) {
      this.applyFleetPose();
      return;
    }
    const angle = this.doorOpen * 1.93;
    this.leftDoor.rotation.y = -angle;
    this.rightDoor.rotation.y = angle;
    // While the truck is being loaded the cutaway stays clear; the leaves swing in for the send-off.
    const showLeaves = this.doorOpen < 0.985;
    this.leftDoor.visible = showLeaves;
    this.rightDoor.visible = showLeaves;
    this.applyExteriorPose();
  }

  setCameraSide(relativeX: number): void {
    this.cameraSide = relativeX >= 0 ? 1 : -1;
    this.applyExteriorPose();
  }

  private applyExteriorPose(): void {
    if (this.fleetGlb) {
      this.applyFleetPose();
      return;
    }
    // The roof is decoration for the animated departure, not the home/loading view.
    // Wait for closed rear doors so strapping and the cutaway remain readable.
    const enclosed = this.underWay && this.doorTarget === 0 && this.doorOpen <= 0.015;
    this.departureRoof.visible = enclosed;
    this.wallRight.visible = enclosed || this.cameraSide < 0;
    this.wallLeft.visible = enclosed || this.cameraSide >= 0;
    if (this.tailLift) {
      const stowed = this.doorTarget === 0 ? Math.max(0, 1 - this.doorOpen * 3) : 0;
      // Keep the existing lift elevation in a loading pose. With the doors shut,
      // rotate the platform against the rear sill instead of dragging it on the road.
      this.tailLift.rotation.x = -stowed * Math.PI * 0.49;
      this.tailLift.position.y = this.liftY * (1 - stowed) - 0.12 * stowed;
      this.tailLift.position.z = this.D + 0.24 + stowed * 0.14;
    }
  }

  /**
   * Drive the supplied GLB from the same door / camera / lift / spin state the
   * procedural rig uses. The Roof only appears for the closed send-off; the
   * near side wall and closed rear closure are hidden for the loading cutaway.
   */
  private applyFleetPose(): void {
    const glb = this.fleetGlb;
    if (!glb) return;
    const enclosed = this.underWay && this.doorTarget === 0 && this.doorOpen <= 0.015;
    glb.setVisible('Roof', enclosed);
    // The root is rotated 180° about Y, so source Wall-1_* (x<0) is the game's
    // +X wall and source Wall1_*/Slider1_* is the game's -X wall. Hide the near
    // side exactly like the procedural wallLeft/wallRight cutaway.
    for (const name of this.fleetWallsLeft) glb.setVisible(name, enclosed || this.cameraSide < 0);
    for (const name of this.fleetWallsRight) glb.setVisible(name, enclosed || this.cameraSide >= 0);
    const showLeaves = this.doorOpen < 0.985;
    if (this.fleetSlats.length > 1) {
      // BX75 has a roller shutter: each slat rolls up and twists as the rear opens.
      const count = this.fleetSlats.length;
      this.fleetSlats.forEach((name, index) => {
        glb.setVisible(name, showLeaves);
        const travel = this.doorOpen * (((count - 1 - index) * this.fleetSlatHeight) / count);
        const rest = glb.restPositions.get(name);
        glb.translate(name, 'y', travel);
        // FleetGlb.translate() resets to the rest pose, so add the z roll travel
        // on the node directly after the y offset.
        const node = glb.node(name);
        if (node && rest) node.position.z = rest.z + travel;
        glb.rotate(name, 'x', -this.doorOpen * Math.PI * 0.5);
      });
    } else {
      const angle = this.doorOpen * 1.93;
      glb.rotate('Door-1', 'y', angle);
      glb.rotate('Door1', 'y', -angle);
      glb.setVisible('Door-1', showLeaves);
      glb.setVisible('Door1', showLeaves);
    }
    if (this.fleetHasTailLift) {
      const stowed = this.doorTarget === 0 ? Math.max(0, 1 - this.doorOpen * 3) : 0;
      // liftY is in bay units; the lift translates in source units so its
      // loading surface stays at deck height and lowers / stows like before.
      glb.translate('TailLift', 'y', (this.liftY * (1 - stowed)) / this.fleetScaleY);
      glb.rotate('LiftHinge', 'x', stowed * Math.PI * 0.49);
    }
    this.applyFleetWheels();
  }

  private applyFleetWheels(): void {
    const glb = this.fleetGlb;
    if (!glb) return;
    glb.wheels.forEach((pair, i) => glb.rotate(pair.wheel.name, 'x', this.fleetWheelRoll + (this.fleetWheelTurn[i] ?? 0)));
  }

  setTailLiftTarget(y: number, immediate = false): void {
    this.liftTarget = y;
    if (immediate && (this.tailLift || this.fleetGlb)) {
      this.liftY = y;
      this.applyExteriorPose();
    }
  }

  startWheelSpin(speed: number): void {
    this.setWheelSpin(speed);
  }

  private get underWay(): boolean { return this.driving || this.wheelSpin !== 0; }

  /**
   * Say when the lorry is on the move. The scene only has to move it: each wheel
   * then turns by the road it covers over its own radius, so it cannot skid.
   * Call with false before putting the lorry back on its mark.
   */
  setDriving(on: boolean): void {
    if (this.driving === on) return;
    if (on) this.root.getWorldPosition(this.lastPlace);
    else this.followRoad();
    this.driving = on;
    this.applyExteriorPose();
  }

  private followRoad(): void {
    const place = this.root.getWorldPosition(new THREE.Vector3());
    const moved = place.clone().sub(this.lastPlace);
    this.lastPlace.copy(place);
    // The cab faces local -Z.
    const metres = moved.dot(new THREE.Vector3(0, 0, -1).transformDirection(this.root.matrixWorld));
    if (metres === 0) return;
    if (this.fleetGlb) {
      this.fleetGlb.wheels.forEach((pair, i) => { this.fleetWheelTurn[i] = (this.fleetWheelTurn[i] ?? 0) + metres / drawnTyreRadius(pair); });
      this.applyFleetWheels();
      return;
    }
    // Built wheels stand on the road, so the hub height is the radius.
    const scale = this.root.getWorldScale(new THREE.Vector3()).y;
    for (const wheel of this.wheels) wheel.rotation.x -= metres / ((wheel.position.y - GROUND_Y) * scale);
  }

  setWheelSpin(speed: number): void {
    if (this.wheelSpin === speed) return;
    this.wheelSpin = speed;
    this.applyExteriorPose();
  }

  update(dt: number): void {
    const clampedDt = Math.min(0.05, dt);
    if (Math.abs(this.doorOpen - this.doorTarget) > 0.0001) {
      const speed = 1.15;
      this.doorOpen += Math.sign(this.doorTarget - this.doorOpen) * Math.min(Math.abs(this.doorTarget - this.doorOpen), speed * clampedDt);
      this.applyDoorPose();
    }
    if (this.tailLift) {
      if (Math.abs(this.liftY - this.liftTarget) > 0.001) {
        this.liftY += Math.sign(this.liftTarget - this.liftY) * Math.min(Math.abs(this.liftTarget - this.liftY), 0.62 * clampedDt);
        this.applyExteriorPose();
      }
    }
    if (this.driving) this.followRoad();
    if (this.wheelSpin !== 0) {
      if (this.fleetGlb) {
        this.fleetWheelRoll += this.wheelSpin * clampedDt;
        this.applyFleetWheels();
      } else {
        for (const wheel of this.wheels) wheel.rotation.x -= this.wheelSpin * clampedDt;
      }
    }
  }

  /**
   * Tear down the fleet model and invalidate any in-flight load. The scene
   * controller still disposes the procedural geometries after this call.
   */
  dispose(): void {
    if (this.fleetDisposed) return;
    this.fleetDisposed = true;
    this.fleetLoadToken += 1;
    if (this.fleetGlb) {
      this.fleetGlb.dispose();
      this.fleetGlb = null;
    }
    this.fleetWallsLeft = [];
    this.fleetWallsRight = [];
    this.fleetSlats = [];
    this.fleetHasTailLift = false;
    this.fleetFitPlan = null;
    this.fleetFitReport = null;
  }
}

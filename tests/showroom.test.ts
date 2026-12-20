/**
 * Vehicle Asset Studio — pure catalog, stats, orbit and procedural-rig tests.
 *
 * No WebGL context is created here. The rig tests build the same THREE object
 * graphs the studio mounts and measure them with the same pure helpers, using a
 * tiny 2D-canvas stub so the runtime-only decal/plate textures also exist in node.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  ALL_ATTACHMENT_IDS,
  ATTACHMENTS,
  LIVERIES,
  SHOWROOM_ASSET_REVISION,
  SHOWROOM_GROUPS,
  SHOWROOM_VEHICLES,
  SHOWROOM_VERSION,
  VEHICLE_COLOURS,
  attachmentById,
  attachmentsFor,
  cardMeta,
  colorOptionsFor,
  defaultVehicleId,
  effectiveAttachment,
  formatCount,
  formatDimensions,
  formatEnvelope,
  groupLabel,
  liveryById,
  maxSteerRadians,
  resolveColorHex,
  resolveLivery,
  statusLabel,
  statusShortLabel,
  steerFactors,
  steerLabel,
  vehicleById,
  vehicleOrThrow,
  vehiclesByGroup,
} from '../src/showroom/vehicle-catalog';
import { FLATBEDS } from '../src/forklift/forklift-data';
import {
  FrameRateMeter,
  clamp,
  collectModelMaterials,
  compareRows,
  computeModelStats,
  countGeometry,
  countModelTriangles,
  describeTextures,
  roundTo,
  type ModelStats,
} from '../src/showroom/vehicle-stats';
import {
  OrbitRig,
  VIEW_PRESETS,
  VIEW_ORDER,
  angleDelta,
  boxRadius,
  fitDistance,
  orbitPosition,
  wrapAngle,
} from '../src/showroom/orbit';
import { DEFAULT_CONTROLS, DEFAULT_OVERLAYS, type ControlState } from '../src/showroom/showroom-types';
import { buildShowroomRig, type ShowroomRigHandle } from '../src/showroom/showroom-models';
import { teleForkTip, telehandlerSpec, teleTipDistance } from '../src/showroom/telehandler-rig';
import { mat } from '../src/forklift/forklift-rigs';

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

function makeFakeCanvas(): { width: number; height: number; getContext: () => unknown } {
  const gradient = { addColorStop() {} };
  const ctx = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'createRadialGradient' || prop === 'createLinearGradient') return () => gradient;
        if (prop === 'measureText') return () => ({ width: 10 });
        return () => undefined;
      },
      set() {
        return true;
      },
    },
  );
  return { width: 0, height: 0, getContext: () => ctx };
}

function statsFixture(overrides: Partial<ModelStats> = {}): ModelStats {
  return {
    triangles: 1200,
    vertices: 2400,
    meshes: 60,
    materials: 20,
    textures: 2,
    textureDetails: [
      { name: 'vs-brand', slot: 'map', width: 640, height: 168 },
      { name: 'vs-plate', slot: 'map', width: 256, height: 64 },
    ],
    lights: 3,
    drawCalls: 60,
    dimensions: { lengthM: 4.4, widthM: 1.29, heightM: 3.53 },
    bounds: { min: [0, 0, 0], max: [1.29, 3.53, 4.4] },
    ...overrides,
  };
}

function frame(overrides: Partial<ControlState> = {}, time = 0): { controls: ControlState; dt: number; time: number; reducedMotion: boolean } {
  return {
    controls: { ...DEFAULT_CONTROLS, ...overrides },
    dt: 1 / 60,
    time,
    reducedMotion: true,
  };
}

function visibleAttachmentGroups(rig: ShowroomRigHandle): string[] {
  const visible: string[] = [];
  rig.root.traverse((object) => {
    const id = object.userData?.vsAttachment;
    if (typeof id === 'string' && object.visible) visible.push(id);
  });
  return visible;
}

/* -------------------------------------------------------------------------- */
/* Catalog                                                                     */
/* -------------------------------------------------------------------------- */

describe('showroom catalog', () => {
  it('lists 18 unique vehicles in three groups: 6 forklifts, 3 telehandlers, 9 commercial', () => {
    expect(SHOWROOM_VEHICLES).toHaveLength(18);
    const ids = SHOWROOM_VEHICLES.map((v) => v.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(vehiclesByGroup('forklift')).toHaveLength(6);
    expect(vehiclesByGroup('telehandler')).toHaveLength(3);
    expect(vehiclesByGroup('commercial')).toHaveLength(9);
    expect(SHOWROOM_GROUPS.map((g) => g.id)).toEqual(['forklift', 'telehandler', 'commercial']);
    const badges = SHOWROOM_VEHICLES.map((v) => v.badge);
    expect(new Set(badges).size).toBe(badges.length);
    for (const group of SHOWROOM_GROUPS) {
      expect(vehiclesByGroup(group.id).every((v) => v.group === group.id)).toBe(true);
      expect(groupLabel(group.id)).toBe(group.label);
    }
    expect(vehicleIds().sort()).toEqual([...ids].sort());
  });

  it('covers the requested forklift classes including 3.5T diesel and 5T heavy', () => {
    const forklifts = vehiclesByGroup('forklift');
    const byId = Object.fromEntries(forklifts.map((v) => [v.id, v]));
    expect(Object.keys(byId).sort()).toEqual(['compact-electric', 'counterbalance', 'diesel-35', 'heavy-5t', 'heavy-duty', 'rough-terrain']);
    expect(byId['diesel-35'].name).toContain('3.5T Diesel');
    expect(byId['heavy-5t'].name).toContain('5T Heavy');
    expect(byId['heavy-5t'].payloadKg).toBe(5000);
    expect(byId['diesel-35'].payloadKg).toBe(3500);
    expect(byId['rough-terrain'].classLabel).toContain('4WD');
    for (const forklift of forklifts) {
      expect(forklift.features.mast).toBe(true);
      expect(forklift.features.sideShift).toBe(true);
      expect(forklift.features.boom).toBe(false);
      expect(forklift.liftHeightM).not.toBeNull();
      expect(forklift.attachments).toEqual(ALL_ATTACHMENT_IDS);
    }
  });

  it('offers three telehandler classes (compact, 9 m, 14 m) with boom, stabilisers and steering programs', () => {
    const telehandlers = vehiclesByGroup('telehandler');
    expect(telehandlers.map((v) => v.id)).toEqual(['tele-compact', 'tele-9m', 'tele-14m']);
    expect(telehandlers.map((v) => v.liftHeightM)).toEqual([6, 9, 14]);
    for (const tele of telehandlers) {
      expect(tele.features.boom).toBe(true);
      expect(tele.features.attachmentTilt).toBe(true);
      expect(tele.features.stabilisers).toBe(true);
      expect(tele.features.steerModes).toEqual(['front', 'four', 'crab']);
      expect(tele.features.attachments).toBe(true);
      expect(tele.attachments).toEqual(ALL_ATTACHMENT_IDS);
      expect(tele.status).toBe('showroom');
      expect(tele.liftHeightM).not.toBeNull();
    }
    // The class labels and the geometric fork-tip lift agree.
    for (const tele of telehandlers) {
      const spec = telehandlerSpec(tele.build.family === 'telehandler' ? tele.build.teleId : 'tele-compact');
      const tip = teleForkTip(spec, 1, (spec.maxElevationDeg * Math.PI) / 180, 0);
      expect(tip.height).toBeCloseTo(tele.liftHeightM ?? 0, 1);
    }
  });

  it('includes all six existing flatbeds plus three honest showroom variants', () => {
    const commercial = vehiclesByGroup('commercial');
    const byId = Object.fromEntries(commercial.map((v) => [v.id, v]));
    const flatbedKeys = ['dropside35', 'flatbed75', 'rigid18', 'rigid26', 'artic44', 'stepframe'];
    for (const key of flatbedKeys) {
      const entry = byId[key];
      expect(entry, key).toBeTruthy();
      expect(entry.name).toBe(FLATBEDS[key].name);
      expect(entry.payloadKg).toBe(FLATBEDS[key].payloadKg);
      expect(entry.status).toBe('gameplay');
      expect(entry.build).toEqual({ family: 'flatbed', flatbedKey: key });
      expect(entry.plate).toBe(FLATBEDS[key].plate);
      expect(entry.features.mast).toBe(false);
      expect(entry.features.attachments).toBe(false);
      expect(entry.attachments).toEqual([]);
      expect(entry.liftHeightM).toBeNull();
    }
    for (const key of ['box75', 'curtain18', 'crane18']) {
      expect(byId[key].status).toBe('showroom-variant');
      expect(byId[key].features.attachments).toBe(false);
    }
    expect(byId['box75'].build).toMatchObject({ family: 'flatbed', trim: 'box' });
    expect(byId['curtain18'].build).toMatchObject({ family: 'flatbed', trim: 'curtain' });
    expect(byId['crane18'].build).toMatchObject({ family: 'flatbed', trim: 'crane' });
    expect(byId['crane18'].features.crane).toBe(true);
    expect(commercial.filter((v) => v.features.crane)).toHaveLength(1);
  });

  it('is honest about provenance: procedural only, v2.0.0, no claimed GLB/Blender source', () => {
    expect(SHOWROOM_VERSION).toBe('2.0.0');
    expect(SHOWROOM_ASSET_REVISION).toMatch(/showroom/);
    for (const vehicle of SHOWROOM_VEHICLES) {
      expect(vehicle.assetKind).toBe('procedural');
      expect(vehicle.version).toBe(SHOWROOM_VERSION);
      expect(vehicle.source.length).toBeGreaterThan(10);
      expect(vehicle.status === 'gameplay' || vehicle.status === 'showroom' || vehicle.status === 'showroom-variant').toBe(true);
      const notes = vehicle.caveats.join(' ');
      expect(notes).toMatch(/No GLB, glTF or Blender source file exists/i);
      expect(notes).toMatch(/not a load chart|display only/i);
      expect(vehicle.classLabel.length).toBeGreaterThan(3);
      expect(vehicle.tagline.length).toBeGreaterThan(8);
      for (const key of ['lengthM', 'widthM', 'heightM'] as const) {
        expect(vehicle.dimensions[key]).toBeGreaterThan(0.9);
      }
    }
    // Only the shared gameplay rigs may claim gameplay status; new classes stay showroom-only.
    const gameplayIds = SHOWROOM_VEHICLES.filter((v) => v.status === 'gameplay').map((v) => v.id);
    expect(gameplayIds.sort()).toEqual(['artic44', 'compact-electric', 'counterbalance', 'dropside35', 'flatbed75', 'heavy-duty', 'rigid18', 'rigid26', 'rough-terrain', 'stepframe'].sort());
  });

  it('exposes every required attachment with names and descriptions', () => {
    expect(ATTACHMENTS.map((a) => a.id)).toEqual(['pallet-forks', 'extended-forks', 'bucket', 'lifting-jib', 'material-handling']);
    for (const attachment of ATTACHMENTS) {
      expect(attachment.name.length).toBeGreaterThan(3);
      expect(attachment.short.length).toBeGreaterThan(2);
      expect(attachment.description.length).toBeGreaterThan(15);
      expect(attachmentById(attachment.id)).toBe(attachment);
    }
    expect(attachmentById('pallet-forks').control).toBe('tines');
    expect(attachmentById('bucket').control).toBe('bucket');
    for (const tele of vehiclesByGroup('telehandler')) {
      expect(attachmentsFor(tele).map((a) => a.id)).toEqual(ALL_ATTACHMENT_IDS);
    }
  });

  it('resolves lookups, defaults and effective attachments safely', () => {
    expect(vehicleById('counterbalance')).toBe(vehicleOrThrow('counterbalance'));
    expect(vehicleById('nope')).toBeUndefined();
    expect(() => vehicleOrThrow('nope')).toThrow(/Unknown showroom vehicle/);
    expect(vehicleById(defaultVehicleId())).toBeTruthy();
    expect(SHOWROOM_GROUPS[0].label).toBe('Forklifts');

    const flatbed = vehicleOrThrow('flatbed75');
    expect(effectiveAttachment(flatbed, 'bucket')).toBe('pallet-forks');
    expect(effectiveAttachment(vehicleOrThrow('tele-9m'), 'bucket')).toBe('bucket');
    const tele = vehicleOrThrow('tele-9m');
    // Raw JSON clone proves the catalog has not been mutated by lookups.
    expect(effectiveAttachment(JSON.parse(JSON.stringify(tele)) as typeof tele, 'unknown' as never)).toBe('pallet-forks');
  });

  it('offers a factory finish plus the shared palette and resolves both to hex values', () => {
    expect(VEHICLE_COLOURS).toHaveLength(8);
    expect(new Set(VEHICLE_COLOURS.map((c) => c.id)).size).toBe(8);
    for (const vehicle of SHOWROOM_VEHICLES) {
      const options = colorOptionsFor(vehicle);
      expect(options[0]).toEqual({ id: 'factory', name: 'Factory finish', hex: vehicle.factoryColour });
      expect(options).toHaveLength(9);
      expect(resolveColorHex(vehicle, 'factory')).toBe(vehicle.factoryColour);
      expect(resolveColorHex(vehicle, 'cobalt')).toBe('#2d6fe0');
      expect(resolveColorHex(vehicle, 'unknown-colour')).toBe(vehicle.factoryColour);
    }
  });

  it('resolves liveries against per-vehicle factory colours', () => {
    expect(LIVERIES.map((l) => l.id)).toEqual(['factory', 'night-crew', 'showtime', 'arctic', 'hazard']);
    const forklift = vehicleOrThrow('counterbalance');
    const forkFactory = resolveLivery(forklift, 'factory');
    expect(forkFactory).toEqual({ accent: forklift.factoryAccent, cab: forklift.factoryCab, stripe: forklift.factoryStripe });
    const forkNight = resolveLivery(forklift, 'night-crew');
    expect(forkNight.accent).toBe('#59e1ff');
    expect(forkNight.stripe).toBe('#59e1ff'); // resolved but ignored by forklift rigs
    const truck = vehicleOrThrow('rigid18');
    const truckFactory = resolveLivery(truck, 'factory');
    expect(truckFactory.cab).toBe(truck.factoryCab);
    expect(truckFactory.stripe).toBe(truck.factoryStripe);
    const truckHazard = resolveLivery(truck, 'hazard');
    expect(truckHazard).toEqual({ accent: '#ffd43b', cab: '#ffd43b', stripe: '#1c2338' });
    expect(resolveLivery(truck, 'unknown-livery')).toEqual(truckFactory);
    expect(liveryById('showtime').name).toBe('Showtime');
    for (const livery of LIVERIES) {
      expect(livery.name.length).toBeGreaterThan(2);
      expect(livery.description.length).toBeGreaterThan(12);
    }
  });

  it('keeps status labels and steering helpers truthful and deterministic', () => {
    expect(statusLabel('gameplay')).toMatch(/gameplay/i);
    expect(statusLabel('showroom')).toMatch(/showroom/i);
    expect(statusLabel('showroom-variant')).toMatch(/variant/i);
    expect(statusShortLabel('gameplay')).toBe('Gameplay rig');
    expect(statusShortLabel('showroom')).toBe('Showroom only');
    expect(steerFactors('front')).toEqual([1, 0]);
    expect(steerFactors('four')).toEqual([1, -1]);
    expect(steerFactors('crab')).toEqual([1, 1]);
    expect(maxSteerRadians(vehicleOrThrow('tele-9m'))).toBeCloseTo(0.56, 6);
    expect(maxSteerRadians(vehicleOrThrow('rigid18'))).toBeCloseTo(0.46, 6);
    expect(maxSteerRadians(vehicleOrThrow('counterbalance'))).toBeCloseTo(0.52, 6);
    expect(steerLabel(vehicleOrThrow('counterbalance'), 0)).toBe('0° rear');
    expect(steerLabel(vehicleOrThrow('counterbalance'), 1)).toMatch(/30° rear/);
    expect(steerLabel(vehicleOrThrow('rigid18'), -1)).toMatch(/-26° front/);
    expect(steerLabel(vehicleOrThrow('tele-9m'), 0.5)).toMatch(/\+16°/);
  });

  it('writes short, untruncated card meta lines for the library', () => {
    expect(cardMeta(vehicleOrThrow('counterbalance'))).toBe('2.5 t class · 3.4 m mast');
    expect(cardMeta(vehicleOrThrow('compact-electric'))).toBe('1.5 t class · 3.1 m mast');
    expect(cardMeta(vehicleOrThrow('tele-14m'))).toBe('4 t class · 14.0 m lift');
    expect(cardMeta(vehicleOrThrow('dropside35'))).toBe('1.4 t payload · 2 axles');
    expect(cardMeta(vehicleOrThrow('artic44'))).toBe('22 t payload · 3 axles');
    expect(cardMeta(vehicleOrThrow('crane18'))).toBe('7 t payload · 2 axles');
    for (const vehicle of SHOWROOM_VEHICLES) {
      expect(cardMeta(vehicle).length).toBeLessThanOrEqual(30);
    }
  });

  it('formats the numbers used by the inspector', () => {
    expect(formatCount(1234567)).toMatch(/1,234,567/);
    expect(formatDimensions({ lengthM: 4.4, widthM: 1.29, heightM: 3.53 })).toBe('4.40 × 1.29 × 3.53 m');
    expect(formatEnvelope({ lengthM: 1, widthM: 2, heightM: 3 })).toBe('1.00 × 2.00 × 3.00 m');
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(roundTo(1.23456, 2)).toBe(1.23);
  });
});

function vehicleIds(): string[] {
  return SHOWROOM_VEHICLES.map((v) => v.id);
}

/* -------------------------------------------------------------------------- */
/* Pure statistics helpers                                                     */
/* -------------------------------------------------------------------------- */

describe('model statistics helpers', () => {
  function buildSynthetic(): { root: THREE.Group; texture: THREE.Texture; shared: THREE.Material } {
    const root = new THREE.Group();
    const texture = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 2, 1);
    texture.name = 'swatch-tex';
    texture.needsUpdate = true;
    const shared = new THREE.MeshStandardMaterial({ color: '#ffffff' });
    const visible = new THREE.Mesh(new THREE.BoxGeometry(2, 3, 4), shared);
    visible.position.set(1, 1.5, 0);
    root.add(visible);
    const second = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), shared);
    second.position.set(-2, 0.5, 0);
    root.add(second);
    const textured = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: texture }));
    textured.position.set(0, 3, 0);
    root.add(textured);
    const hidden = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial());
    hidden.visible = false;
    root.add(hidden);
    const overlayGroup = new THREE.Group();
    overlayGroup.userData.vsOverlay = true;
    const overlayMesh = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial());
    overlayGroup.add(overlayMesh);
    root.add(overlayGroup);
    root.add(new THREE.PointLight());
    return { root, texture, shared };
  }

  it('counts indexed and non-indexed geometry the same way', () => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    expect(countGeometry(box)).toEqual({ triangles: 12, vertices: 24 });
    const nonIndexed = new THREE.BufferGeometry();
    nonIndexed.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3));
    expect(countGeometry(nonIndexed)).toEqual({ triangles: 2, vertices: 6 });
    const indexed = new THREE.BufferGeometry();
    indexed.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    indexed.setIndex([0, 1, 2, 0, 2, 3]);
    expect(countGeometry(indexed)).toEqual({ triangles: 2, vertices: 4 });
  });

  it('measures visible non-overlay geometry, materials, textures, lights and bounds', () => {
    const { root, texture } = buildSynthetic();
    const stats = computeModelStats(root);
    // 12 + 12 + 2 = 26 triangles; 24 + 24 + 4 = 52 vertices.
    expect(stats.triangles).toBe(26);
    expect(stats.vertices).toBe(52);
    expect(stats.meshes).toBe(3);
    expect(stats.drawCalls).toBe(3);
    expect(stats.materials).toBe(2);
    expect(stats.textures).toBe(1);
    expect(stats.textureDetails).toEqual([{ name: 'swatch-tex', slot: 'map', width: 2, height: 1 }]);
    expect(stats.lights).toBe(1);
    // X: -2.5 .. 2, Y: 0 .. 3.5, Z: -2 .. 2.
    expect(stats.bounds.min[0]).toBeCloseTo(-2.5, 5);
    expect(stats.bounds.max[0]).toBeCloseTo(2, 5);
    expect(stats.bounds.min[1]).toBeCloseTo(0, 5);
    expect(stats.bounds.max[1]).toBeCloseTo(3.5, 5);
    expect(stats.dimensions).toEqual({ lengthM: 4, widthM: 4.5, heightM: 3.5 });
    expect(texture.name).toBe('swatch-tex');
  });

  it('excludes overlay meshes even when they are made visible', () => {
    const { root } = buildSynthetic();
    root.traverse((object) => {
      if (object.userData?.vsOverlay === true) object.visible = true;
    });
    const stats = computeModelStats(root);
    expect(stats.triangles).toBe(26);
    expect(stats.meshes).toBe(3);
  });

  it('includes hidden, non-overlay geometry in the full triangle count', () => {
    const { root } = buildSynthetic();
    const counts = countModelTriangles(root);
    expect(counts.triangles).toBe(38); // 26 visible + 12 hidden box
    expect(counts.vertices).toBe(76); // 52 + 24
    expect(counts.meshes).toBe(4);
    const materials = collectModelMaterials(root);
    expect(materials).toHaveLength(2);
  });

  it('describes empty and populated texture sets', () => {
    expect(describeTextures({ textures: 0, textureDetails: [] })).toMatch(/None/);
    expect(describeTextures({ textures: 1, textureDetails: [{ name: 'a', slot: 'map', width: 640, height: 168 }] })).toBe('1 texture · 640×168');
    const four = describeTextures({
      textures: 4,
      textureDetails: [
        { name: 'a', slot: 'map', width: 1, height: 2 },
        { name: 'b', slot: 'map', width: 3, height: 4 },
        { name: 'c', slot: 'map', width: 5, height: 6 },
        { name: 'd', slot: 'map', width: 7, height: 8 },
      ],
    });
    expect(four).toContain('4 textures');
    expect(four).toContain('+1 more');
  });

  it('derives comparison rows from catalog data and measured stats', () => {
    const a = vehicleOrThrow('counterbalance');
    const b = vehicleOrThrow('heavy-5t');
    const rows = compareRows(
      { vehicle: a, stats: statsFixture() },
      { vehicle: b, stats: statsFixture({ triangles: 2328, vertices: 4256, meshes: 135, textures: 1, dimensions: { lengthM: 5.7, widthM: 2.03, heightM: 4.73 } }) },
    );
    const byLabel = Object.fromEntries(rows.map((row) => [row.label, row]));
    expect(byLabel['Triangles'].a).toBe('1,200');
    expect(byLabel['Triangles'].b).toBe('2,328');
    expect(byLabel['Envelope · L × W × H'].a).toBe('4.40 × 1.29 × 3.53 m');
    expect(byLabel['Envelope · L × W × H'].b).toBe('5.70 × 2.03 × 4.73 m');
    expect(byLabel['Payload class'].a).toContain('2,500 kg');
    expect(byLabel['Lift class'].b).toContain('4.6 m');
    expect(byLabel['Attachments'].a).toBe('5 interchangeable');
    expect(byLabel['Group'].a).toBe('Forklifts');
    expect(byLabel['Payload class'].b).toBe('5,000 kg');
    expect(byLabel['Model version'].a).toBe('v2.0.0');
    expect(byLabel['Model status'].a).toMatch(/gameplay/i);

    // Without a second vehicle, every B cell is an em dash and a missing stats block falls back cleanly.
    const solo = compareRows({ vehicle: a, stats: statsFixture() }, null);
    expect(solo.every((row) => row.b === '—')).toBe(true);
    const noStats = compareRows({ vehicle: a }, { vehicle: vehicleOrThrow('rigid18') });
    expect(noStats.find((row) => row.label === 'Triangles')?.a).toBe('—');
    expect(noStats.find((row) => row.label === 'Lift class')?.b).toBe('No mast / boom');
  });

  it('keeps a rolling FPS / frame-time window and ignores bad samples', () => {
    const meter = new FrameRateMeter(30);
    expect(meter.fps).toBe(0);
    expect(meter.frameMs).toBe(0);
    expect(meter.frames).toBe(0);
    meter.sample(0);
    meter.sample(-1);
    meter.sample(Number.NaN);
    expect(meter.frames).toBe(0);
    for (let i = 0; i < 30; i += 1) meter.sample(1 / 60);
    expect(meter.frames).toBe(30);
    expect(meter.fps).toBe(60);
    expect(meter.frameMs).toBeCloseTo(16.6667, 3);
    expect(meter.snapshot()).toEqual({ fps: 60, frameMs: 16.7, frames: 30 });
    // Rolling window: 30 samples at 30fps push out the 60fps history.
    for (let i = 0; i < 30; i += 1) meter.sample(1 / 30);
    expect(meter.frames).toBe(30);
    expect(meter.fps).toBe(30);
    meter.sample(1 / 30);
    expect(meter.frames).toBe(30);
    meter.reset();
    expect(meter.frames).toBe(0);
  });
});

/* -------------------------------------------------------------------------- */
/* Orbit camera maths                                                          */
/* -------------------------------------------------------------------------- */

describe('orbit camera helpers', () => {
  it('wraps angles and computes shortest signed deltas', () => {
    expect(wrapAngle(0)).toBe(0);
    expect(wrapAngle(Math.PI * 2)).toBeCloseTo(0, 9);
    expect(wrapAngle(Math.PI * 3)).toBeCloseTo(Math.PI, 9);
    expect(wrapAngle(-Math.PI * 1.5)).toBeCloseTo(Math.PI / 2, 9);
    expect(angleDelta(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2, 9);
    expect(angleDelta(0.1, -0.1)).toBeCloseTo(-0.2, 9);
  });

  it('fits a bounding sphere with vertical FOV, aspect ratio and margin', () => {
    const wide = fitDistance(2, 36, 2, 1);
    const square = fitDistance(2, 36, 1, 1);
    const portrait = fitDistance(2, 36, 0.5, 1);
    expect(wide).toBeCloseTo(2 / Math.sin((36 * Math.PI) / 360), 6);
    expect(portrait).toBeGreaterThan(square);
    expect(square).toBeGreaterThanOrEqual(wide);
    expect(portrait).toBeGreaterThan(wide);
    expect(fitDistance(4, 36, 1, 1)).toBeCloseTo(square * 2, 6);
    expect(fitDistance(2, 36, 1, 1.1)).toBeGreaterThan(square);
    expect(fitDistance(0, 36, 1, 1)).toBeGreaterThan(0);
    expect(boxRadius(2, 4, 4)).toBeCloseTo(Math.sqrt(4 + 16 + 16) / 2, 6);
  });

  it('places the camera on the expected orbit angles', () => {
    const front = orbitPosition({ azimuth: 0, elevation: 0, distance: 10, target: [0, 1, 0] });
    expect(front[0]).toBeCloseTo(0, 6);
    expect(front[1]).toBeCloseTo(1, 6);
    expect(front[2]).toBeCloseTo(10, 6);
    const side = orbitPosition({ azimuth: Math.PI / 2, elevation: 0, distance: 10, target: [0, 1, 0] });
    expect(side[0]).toBeCloseTo(10, 6);
    expect(side[2]).toBeCloseTo(0, 6);
    const rear = orbitPosition({ azimuth: Math.PI, elevation: 0, distance: 10, target: [0, 1, 0] });
    expect(rear[2]).toBeCloseTo(-10, 6);
  });

  it('exposes predictable view presets and order', () => {
    expect(VIEW_ORDER).toEqual(['front', 'side', 'rear', '3q']);
    expect(VIEW_PRESETS.front.azimuth).toBe(0);
    expect(VIEW_PRESETS.side.azimuth).toBeCloseTo(Math.PI / 2, 9);
    expect(VIEW_PRESETS.rear.azimuth).toBeCloseTo(Math.PI, 9);
    expect(VIEW_PRESETS['3q'].azimuth).toBeGreaterThan(0.3);
    expect(VIEW_PRESETS['3q'].elevation).toBeGreaterThan(VIEW_PRESETS.front.elevation);
  });

  it('orbits, clamps elevation and wraps azimuth', () => {
    const orbit = new OrbitRig({ state: { azimuth: 0, elevation: 0.3, distance: 10, target: [0, 1, 0] } });
    orbit.orbitBy(-100, 0);
    expect(orbit.goal.azimuth).toBeCloseTo(0.62, 6);
    orbit.orbitBy(100000, 0);
    expect(orbit.goal.azimuth).toBeGreaterThanOrEqual(-Math.PI);
    expect(orbit.goal.azimuth).toBeLessThanOrEqual(Math.PI);
    orbit.orbitBy(0, -10000);
    expect(orbit.goal.elevation).toBe(orbit.limits.minElevation);
    orbit.orbitBy(0, 10000);
    expect(orbit.goal.elevation).toBe(orbit.limits.maxElevation);
    orbit.orbitBy(0, -10000);
    expect(orbit.goal.elevation).toBeGreaterThanOrEqual(orbit.limits.minElevation);
  });

  it('zooms within limits and turns view buttons into precise preset goals', () => {
    const orbit = new OrbitRig({ state: { azimuth: 0.62, elevation: 0.31, distance: 12, target: [0, 1, 0] }, limits: { minDistance: 4, maxDistance: 20 } });
    orbit.zoomBy(0.1);
    expect(orbit.goal.distance).toBe(4);
    orbit.zoomBy(100);
    expect(orbit.goal.distance).toBe(20);
    orbit.easeTo({ azimuth: VIEW_PRESETS.rear.azimuth, elevation: VIEW_PRESETS.rear.elevation, distance: 10, target: [0, 2, 0] });
    expect(orbit.matchesPreset('rear')).toBe(true);
    expect(orbit.matchesPreset('front')).toBe(false);
    for (let i = 0; i < 120; i += 1) orbit.update(1 / 60);
    expect(orbit.current.azimuth).toBeCloseTo(Math.PI, 3);
    expect(orbit.current.elevation).toBeCloseTo(VIEW_PRESETS.rear.elevation, 3);
    expect(orbit.current.distance).toBeCloseTo(10, 2);
  });

  it('pans in the screen plane, respects the anchor clamp and resets pan', () => {
    const orbit = new OrbitRig({ state: { azimuth: 0, elevation: 0, distance: 10, target: [0, 1, 0] }, anchor: [0, 1, 0], limits: { panXZ: 2, panY: 1 } });
    orbit.panByPixels(100, 0, 500, 36);
    // Dragging right moves the camera left, so the target moves opposite the camera right vector.
    expect(orbit.goal.target[0]).toBeLessThan(0);
    expect(orbit.goal.target[1]).toBeCloseTo(1, 6);
    orbit.panByPixels(0, 100, 500, 36);
    expect(orbit.goal.target[1]).toBeGreaterThan(1);
    for (let i = 0; i < 40; i += 1) orbit.panByPixels(200, 200, 500, 36);
    expect(orbit.goal.target[0]).toBeCloseTo(-2, 6);
    expect(orbit.goal.target[1]).toBeCloseTo(2, 6);
    orbit.resetPan();
    expect(orbit.goal.target).toEqual([0, 1, 0]);
    orbit.easeTo({ target: [0.7, 1.2, -0.4] });
    orbit.snapTo({});
    expect(orbit.current.target[0]).toBeCloseTo(0.7, 6);
  });

  it('snaps immediately under reduced motion and damps otherwise', () => {
    const orbit = new OrbitRig({ state: { azimuth: 0, elevation: 0.2, distance: 10, target: [0, 1, 0] }, damping: 15 });
    orbit.easeTo({ azimuth: 1.2, elevation: 0.5, distance: 16 });
    orbit.update(1 / 60);
    expect(orbit.current.azimuth).toBeGreaterThan(0);
    expect(orbit.current.azimuth).toBeLessThan(1.2);
    orbit.setReducedMotion(true);
    expect(orbit.current.azimuth).toBeCloseTo(1.2, 6);
    orbit.easeTo({ azimuth: -0.4 });
    expect(orbit.current.azimuth).toBeCloseTo(-0.4, 6);
    orbit.setReducedMotion(false);
    orbit.easeTo({ azimuth: 0 });
    for (let i = 0; i < 240; i += 1) orbit.update(1 / 60);
    expect(orbit.current.azimuth).toBeCloseTo(0, 3);
    const snap = orbit.snapshot();
    expect(snap.azimuthDeg).toBe(0);
    expect(snap.elevationDeg).toBe(Math.round((orbit.current.elevation * 180) / Math.PI));
  });

  it('writes its current state onto a perspective camera', () => {
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    const orbit = new OrbitRig({ state: { azimuth: 0, elevation: 0, distance: 8, target: [0, 2, 0] } });
    orbit.applyToCamera(camera);
    expect(camera.position.z).toBeCloseTo(8, 5);
    expect(camera.position.y).toBeCloseTo(2, 5);
  });
});

/* -------------------------------------------------------------------------- */
/* Procedural rig builds (geometry only; no WebGL)                             */
/* -------------------------------------------------------------------------- */

describe('showroom rigs (procedural geometry, no WebGL)', () => {
  beforeAll(() => {
    vi.stubGlobal('document', {
      createElement: (tag: string) => (tag === 'canvas' ? makeFakeCanvas() : {}),
    });
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it('builds all 18 rigs with finite bounds, honest stats and matching catalog envelopes', () => {
    let totalTriangles = 0;
    for (const vehicle of SHOWROOM_VEHICLES) {
      const rig = buildShowroomRig(vehicle);
      try {
        expect(rig.root, vehicle.id).toBeInstanceOf(THREE.Group);
        expect(rig.stats.triangles, vehicle.id).toBeGreaterThan(800);
        expect(rig.stats.vertices, vehicle.id).toBeGreaterThan(rig.stats.triangles);
        expect(rig.stats.meshes, vehicle.id).toBeGreaterThan(40);
        expect(rig.stats.materials, vehicle.id).toBeGreaterThan(20);
        expect(rig.stats.lights, vehicle.id).toBeGreaterThanOrEqual(3);
        expect(rig.stats.textures, vehicle.id).toBe(vehicle.group === 'commercial' ? 2 : 1);
        expect(rig.stats.textureDetails.length, vehicle.id).toBe(rig.stats.textures);
        expect(rig.stats.bounds.min.every(Number.isFinite)).toBe(true);
        expect(rig.stats.bounds.max.every(Number.isFinite)).toBe(true);
        // Every machine sits on the studio floor (tyre lugs may graze it by a few mm).
        expect(rig.stats.bounds.min[1], vehicle.id).toBeGreaterThanOrEqual(-0.02);
        expect(rig.stats.bounds.min[1], vehicle.id).toBeLessThanOrEqual(0.02);
        // The declared catalog envelope is the measured rig envelope.
        for (const key of ['lengthM', 'widthM', 'heightM'] as const) {
          expect(Math.abs(rig.stats.dimensions[key] - vehicle.dimensions[key]), `${vehicle.id}.${key}`).toBeLessThanOrEqual(0.011);
        }
        totalTriangles += rig.stats.triangles;
      } finally {
        rig.dispose();
      }
    }
    expect(totalTriangles).toBeGreaterThan(40000);
    expect(totalTriangles).toBeLessThan(60000);
  });

  it('textures are real canvas decals/plates with the documented dimensions', () => {
    const forklift = buildShowroomRig(vehicleOrThrow('counterbalance'));
    const truck = buildShowroomRig(vehicleOrThrow('diesel-35'));
    const flatbed = buildShowroomRig(vehicleOrThrow('flatbed75'));
    try {
      expect(forklift.stats.textureDetails[0]).toMatchObject({ name: 'vs-brand-counterbalance', width: 640, height: 168 });
      expect(truck.stats.textureDetails[0]).toMatchObject({ name: 'vs-brand-diesel-35', width: 640, height: 168 });
      expect(flatbed.stats.textureDetails.map((t) => t.name).sort()).toEqual(['vs-brand-flatbed75', 'vs-plate-ff75-frt']);
      expect(flatbed.stats.textureDetails.every((t) => t.width > 0 && t.height > 0)).toBe(true);
    } finally {
      forklift.dispose();
      truck.dispose();
      flatbed.dispose();
    }
  });

  it('keeps outline overlays out of the measured stats, even when visible', () => {
    const rig = buildShowroomRig(vehicleOrThrow('tele-9m'));
    try {
      const before = computeModelStats(rig.root);
      expect(before.triangles).toBe(rig.stats.triangles);
      rig.setCollisionProxy(true);
      rig.setMarkers(true);
      rig.setWireframe(true);
      const after = computeModelStats(rig.root);
      expect(after.triangles).toBe(rig.stats.triangles);
      expect(after.vertices).toBe(rig.stats.vertices);
      expect(after.meshes).toBe(rig.stats.meshes);
      expect(after.textures).toBe(rig.stats.textures);
      // Overlay geometry is present in the graph but tagged so stats skip it.
      let overlayMeshes = 0;
      rig.root.traverse((object) => {
        if ((object as THREE.Mesh).isMesh && object.userData?.vsOverlay === true) overlayMeshes += 1;
      });
      expect(overlayMeshes).toBeGreaterThan(5);
    } finally {
      rig.dispose();
    }
  });

  it('clones shared materials so colour / wireframe never leak into gameplay rigs', () => {
    // buildForklift uses the shared mat() cache for the standard yellow body panel.
    const shared = mat('#ffb81c', 0.68, 0.04);
    const beforeHex = shared.color.getHexString();
    const beforeWire = shared.wireframe;
    const rig = buildShowroomRig(vehicleOrThrow('counterbalance'));
    try {
      const vehicle = vehicleOrThrow('counterbalance');
      rig.setColors('#7b5ce6', resolveLivery(vehicle, 'night-crew'));
      rig.setWireframe(true);
      expect(shared.color.getHexString()).toBe(beforeHex);
      expect(shared.wireframe).toBe(beforeWire);
      // A cloned body material did change.
      const cloned = collectModelMaterials(rig.root).filter(
        (material) => (material as THREE.MeshStandardMaterial).color?.getHexString() === '7b5ce6',
      );
      expect(cloned.length).toBeGreaterThan(0);
      const wireframeCount = collectModelMaterials(rig.root).filter((m) => (m as THREE.MeshStandardMaterial).wireframe === true).length;
      expect(wireframeCount).toBeGreaterThan(0);
      rig.setWireframe(false);
      expect(collectModelMaterials(rig.root).filter((m) => (m as THREE.MeshStandardMaterial).wireframe === true).length).toBe(0);
    } finally {
      rig.dispose();
    }
  });

  it('mounts exactly one interchangeable attachment at a time and reports it honestly', () => {
    for (const id of ['counterbalance', 'tele-14m']) {
      const vehicle = vehicleOrThrow(id);
      const rig = buildShowroomRig(vehicle);
      try {
        expect(visibleAttachmentGroups(rig)).toEqual(['pallet-forks']);
        for (const attachment of vehicle.attachments) {
          rig.update(frame({ attachmentId: attachment }));
          expect(visibleAttachmentGroups(rig), `${id} → ${attachment}`).toEqual([attachment]);
        }
        // Every attachment in the catalog exists as a built group.
        const built = new Set<string>();
        rig.root.traverse((object) => {
          if (typeof object.userData?.vsAttachment === 'string') built.add(object.userData.vsAttachment);
        });
        expect([...built].sort()).toEqual([...ALL_ATTACHMENT_IDS].sort());
      } finally {
        rig.dispose();
      }
    }
  });

  it('lifts and tilts the counterbalance mast; carriage height rises by the rig lift travel', () => {
    const rig = buildShowroomRig(vehicleOrThrow('counterbalance'));
    try {
      rig.update(frame({ lift: 0 }));
      const low = rig.getMetrics().carriageHeightM ?? 0;
      rig.update(frame({ lift: 1 }));
      const high = rig.getMetrics().carriageHeightM ?? 0;
      expect(high - low).toBeGreaterThan(1.6);
      expect(high - low).toBeLessThan(2.8);
      rig.update(frame({ lift: 0, mastTiltDeg: 10 }));
      const tilted = rig.getMetrics().attachmentTiltDeg;
      expect(tilted).toBeGreaterThan(9);
      // Side shift moves the carriage sideways in metres.
      rig.update(frame({ lift: 0, mastTiltDeg: 0, sideShift: 1 }));
      expect(rig.getMetrics().effectiveSteerDeg).toBe(0);
      rig.update(frame({ lift: 0, steer: 1 }));
      expect(rig.getMetrics().effectiveSteerDeg).toBeCloseTo(30, 0);
      const rearPivot = rig.root.getObjectByName('vs-wheel-pivot-rear-2') as THREE.Object3D;
      expect(rearPivot).toBeTruthy();
      expect(rearPivot.rotation.y).toBeCloseTo(0.52, 5);
      const frontPivot = rig.root.getObjectByName('vs-wheel-pivot-front-0') as THREE.Object3D;
      expect(frontPivot.rotation.y).toBe(0);
    } finally {
      rig.dispose();
    }
  });

  it('runs the wheel spin + steer sweep test through all four wheels', () => {
    const rig = buildShowroomRig(vehicleOrThrow('counterbalance'));
    try {
      rig.update(frame({ spinTest: true, steer: 1 }, 0.4));
      const first = rig.getMetrics();
      expect(Math.abs(first.effectiveSteerDeg)).toBeGreaterThan(3);
      expect(first.rollRad).not.toBe(0);
      rig.update({ controls: { ...DEFAULT_CONTROLS, spinTest: true }, dt: 0.05, time: 0.9, reducedMotion: true });
      expect(rig.getMetrics().rollRad).toBeGreaterThan(first.rollRad);
      for (const name of ['vs-wheel-spin-0', 'vs-wheel-spin-1', 'vs-wheel-spin-2', 'vs-wheel-spin-3']) {
        const spin = rig.root.getObjectByName(name) as THREE.Object3D;
        expect(spin, name).toBeTruthy();
        expect(spin.rotation.x).toBeCloseTo(rig.getMetrics().rollRad, 2);
      }
    } finally {
      rig.dispose();
    }
  });

  it('telehandler fork-tip lift matches the 6 m / 9 m / 14 m class at full boom', () => {
    for (const id of ['tele-compact', 'tele-9m', 'tele-14m'] as const) {
      const vehicle = vehicleOrThrow(id);
      const spec = telehandlerSpec(id);
      const rig = buildShowroomRig(vehicle);
      try {
        const elevation = spec.maxElevationDeg;
        rig.update(frame({ boomElevationDeg: elevation, boomExtend: 1, attachmentTiltDeg: 0, stabiliser: false }));
        const m = rig.getMetrics();
        const expected = teleForkTip(spec, 1, (elevation * Math.PI) / 180, 0);
        expect(m.tipHeightM, id).not.toBeNull();
        expect(m.tipHeightM as number).toBeCloseTo(expected.height, 2);
        expect(Math.abs((m.tipHeightM as number) - (vehicle.liftHeightM as number))).toBeLessThan(0.12);
        expect(m.tipReachM as number).toBeGreaterThan(1);
        expect(m.boomElevationDeg).toBeCloseTo(elevation, 3);
        expect(m.boomExtend).toBe(1);

        // Retracted and lowered, the tip is far lower and reaches further forward.
        rig.update(frame({ boomElevationDeg: 0, boomExtend: 0, attachmentTiltDeg: 0 }));
        const low = rig.getMetrics();
        expect(low.tipHeightM as number).toBeLessThan(2.5);
        expect(low.tipHeightM as number).toBeGreaterThan(1.1);
        expect(low.tipReachM as number).toBeGreaterThan(3);
        expect(low.tipReachM as number).toBeGreaterThan(m.tipReachM as number);

        // Negative tilt points the tines down: the live tip drops below the level pose.
        rig.update(frame({ boomElevationDeg: 30, boomExtend: 0.4, attachmentTiltDeg: 0 }));
        const level = rig.getMetrics().tipHeightM as number;
        rig.update(frame({ boomElevationDeg: 30, boomExtend: 0.4, attachmentTiltDeg: -20 }));
        expect(rig.getMetrics().tipHeightM as number).toBeLessThan(level);
      } finally {
        rig.dispose();
      }
    }
    // Tip distance grows by the sum of slide travel from retracted to extended.
    const spec = telehandlerSpec('tele-9m');
    expect(teleTipDistance(spec, 1) - teleTipDistance(spec, 0)).toBeCloseTo(spec.slides[0] + spec.slides[1], 6);
  });

  it('telehandler steering programs split the angle between axles: front, four-wheel and crab', () => {
    const rig = buildShowroomRig(vehicleOrThrow('tele-9m'));
    try {
      const front = rig.root.getObjectByName('vs-wheel-pivot-front-0') as THREE.Object3D;
      const rear = rig.root.getObjectByName('vs-wheel-pivot-rear-2') as THREE.Object3D;
      expect(front && rear).toBeTruthy();

      rig.update(frame({ steer: 1, steerMode: 'front' }));
      expect(front.rotation.y).toBeCloseTo(0.56, 5);
      expect(rear.rotation.y).toBeCloseTo(0, 6);

      rig.update(frame({ steer: 1, steerMode: 'four' }));
      expect(front.rotation.y).toBeCloseTo(0.56, 5);
      expect(rear.rotation.y).toBeCloseTo(-0.56, 5);

      rig.update(frame({ steer: 1, steerMode: 'crab' }));
      expect(front.rotation.y).toBeCloseTo(0.56, 5);
      expect(rear.rotation.y).toBeCloseTo(0.56, 5);
      expect(rig.getMetrics().effectiveSteerDeg).toBeCloseTo(32.1, 0);

      // Spin test sweeps the steering automatically.
      rig.update(frame({ spinTest: true, steer: 0, steerMode: 'front' }, 1.0));
      expect(Math.abs(front.rotation.y)).toBeGreaterThan(0.15);
    } finally {
      rig.dispose();
    }
  });

  it('deploys and stows the telehandler stabilisers, and moves them instantly under reduced motion', () => {
    const rig = buildShowroomRig(vehicleOrThrow('tele-9m'));
    try {
      const pivots = [0, 1, 2, 3].map((i) => rig.root.getObjectByName(`vs-stabiliser-${i}`) as THREE.Object3D).filter(Boolean);
      expect(pivots.length).toBe(4);
      rig.update(frame({ stabiliser: false }));
      expect(rig.getMetrics().stabiliserAmount).toBe(0);
      for (const pivot of pivots) {
        expect(Math.abs(pivot.rotation.z)).toBeCloseTo(1.44, 3);
      }
      rig.update(frame({ stabiliser: true }));
      expect(rig.getMetrics().stabiliserAmount).toBe(1);
      for (const pivot of pivots) expect(Math.abs(pivot.rotation.z)).toBeCloseTo(0, 6);
      const leg = rig.root.getObjectByName('vs-stabiliser-leg-0') as THREE.Object3D;
      expect(leg.scale.y).toBeCloseTo(1, 5);

      // With motion on, the stow is damped rather than snapping.
      rig.update({ controls: { ...DEFAULT_CONTROLS, stabiliser: false }, dt: 1 / 60, time: 0, reducedMotion: false });
      expect(rig.getMetrics().stabiliserAmount).toBeGreaterThan(0.8);
      expect(rig.getMetrics().stabiliserAmount).toBeLessThan(1);
      for (let i = 0; i < 120; i += 1) {
        rig.update({ controls: { ...DEFAULT_CONTROLS, stabiliser: false }, dt: 1 / 60, time: i / 60, reducedMotion: false });
      }
      expect(rig.getMetrics().stabiliserAmount).toBe(0);
    } finally {
      rig.dispose();
    }
  });

  it('commercial rigs steer the front axle, spin all wheels and fold / deploy the loader crane', () => {
    const truck = buildShowroomRig(vehicleOrThrow('flatbed75'));
    try {
      const front = truck.root.getObjectByName('vs-wheel-pivot-front-0') as THREE.Object3D;
      const rear = truck.root.getObjectByName('vs-wheel-pivot-rear-2') as THREE.Object3D | undefined;
      expect(front).toBeTruthy();
      expect(rear).toBeUndefined(); // rear axles are not steer pivots
      truck.update(frame({ steer: 1 }));
      expect(front.rotation.y).toBeCloseTo(0.46, 5);
      expect(truck.getMetrics().effectiveSteerDeg).toBeCloseTo(26.4, 0);
      for (let i = 0; i < 5; i += 1) truck.update(frame({ spinTest: true }, 0.3 + i * 0.03));
      const spin0 = truck.root.getObjectByName('vs-wheel-spin-0') as THREE.Object3D;
      expect(Math.abs(spin0.rotation.x)).toBeGreaterThan(0.2);
      // The spin test also sweeps the steering.
      expect(truck.getMetrics().effectiveSteerDeg).not.toBeCloseTo(26.4, 0);
    } finally {
      truck.dispose();
    }

    const crane = buildShowroomRig(vehicleOrThrow('crane18'));
    try {
      const lower = crane.root.getObjectByName('vs-crane-lower') as THREE.Object3D;
      const upper = crane.root.getObjectByName('vs-crane-upper') as THREE.Object3D;
      const ext = crane.root.getObjectByName('vs-crane-ext') as THREE.Object3D;
      const hook = crane.root.getObjectByName('vs-crane-hook') as THREE.Object3D;
      expect(lower && upper && ext && hook).toBeTruthy();
      crane.update(frame({ crane: 0 }));
      const folded = { lower: lower.rotation.x, upper: upper.rotation.x, ext: ext.position.z };
      crane.update(frame({ crane: 1 }));
      const deployed = { lower: lower.rotation.x, upper: upper.rotation.x, ext: ext.position.z };
      expect(deployed.lower).toBeGreaterThan(folded.lower);
      expect(deployed.upper).toBeLessThan(folded.upper);
      expect(deployed.ext).toBeGreaterThan(folded.ext);
      // The hook is counter-rotated so it always hangs vertically.
      expect(hook.rotation.x).toBeCloseTo(-(lower.rotation.x + upper.rotation.x), 5);
    } finally {
      crane.dispose();
    }
  });

  it('bounds the animated props in the right places and keeps the overlays hidden at rest', () => {
    const rig = buildShowroomRig(vehicleOrThrow('tele-compact'));
    try {
      const effectivelyVisible = (object: THREE.Object3D): boolean => {
        let cursor: THREE.Object3D | null = object;
        while (cursor) {
          if (cursor.visible === false) return false;
          cursor = cursor.parent;
        }
        return true;
      };
      let overlaysVisible = 0;
      rig.root.traverse((object) => {
        if (object.userData?.vsOverlay === true && effectivelyVisible(object)) overlaysVisible += 1;
      });
      expect(overlaysVisible).toBe(0);
      rig.setMarkers(true);
      let markersVisible = 0;
      rig.root.traverse((object) => {
        if (object.userData?.vsOverlay === true && effectivelyVisible(object)) markersVisible += 1;
      });
      expect(markersVisible).toBeGreaterThan(5);
      rig.setMarkers(false);
      expect(rig.root.getObjectByName('vs-collision-proxy')).toBeTruthy();
      expect(rig.root.getObjectByName('vs-boom-pivot')).toBeTruthy();
      expect(rig.root.getObjectByName('vs-attachment-head')).toBeTruthy();
      expect(rig.root.getObjectByName('vs-fork-tip-anchor')).toBeTruthy();
      rig.setCollisionProxy(true);
      const proxy = rig.root.getObjectByName('vs-collision-proxy') as THREE.Object3D;
      expect(proxy.visible).toBe(true);
      rig.setCollisionProxy(false);
      expect(proxy.visible).toBe(false);
    } finally {
      rig.dispose();
    }
  });

  it('exposes the overlay defaults and debug control state shape', () => {
    expect(DEFAULT_OVERLAYS).toEqual({ wireframe: false, collisionProxy: false, attachmentMarkers: false });
    expect(DEFAULT_CONTROLS.steerMode).toBe('front');
    expect(DEFAULT_CONTROLS.attachmentId).toBe('pallet-forks');
    expect(DEFAULT_CONTROLS.demo).toBe(false);
    expect(Object.keys(DEFAULT_CONTROLS).sort()).toEqual(
      ['attachmentId', 'attachmentTiltDeg', 'beacon', 'boomElevationDeg', 'boomExtend', 'crane', 'demo', 'lights', 'lift', 'mastTiltDeg', 'sideShift', 'spinTest', 'stabiliser', 'steer', 'steerMode'].sort(),
    );
  });
});

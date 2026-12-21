/**
 * Vehicle Asset Studio — pure catalog, stats, orbit and procedural-rig tests.
 *
 * No WebGL context is created here. The rig tests build the same THREE object
 * graphs the studio mounts and measure them with the same pure helpers, using a
 * tiny 2D-canvas stub so the runtime-only decal/plate textures also exist in node.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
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
import { DEFAULT_CONTROLS, DEFAULT_OVERLAYS, type ControlState, type FleetDebugState } from '../src/showroom/showroom-types';
import { buildShowroomRig, type ShowroomRigHandle } from '../src/showroom/showroom-models';
import { teleForkTip, telehandlerSpec, teleTipDistance } from '../src/showroom/telehandler-rig';
import { mat } from '../src/forklift/forklift-rigs';
import { FLEET_MODELS, SHOWROOM_FLEET_MODEL, type FleetCode } from '../src/render/fleet-glb';
import {
  CRANE_CALIBRATION,
  FORKLIFT_CALIBRATION,
  FleetVehicleRig,
  T14_STABILISER_CALIBRATION,
  TELE_EXTENSION_CALIBRATION,
  type FleetRigOptions,
} from '../src/showroom/fleet-rig';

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
  it('lists 25 unique vehicles in three groups: 6 forklifts, 3 telehandlers, 16 commercial', () => {
    expect(SHOWROOM_VEHICLES).toHaveLength(25);
    const ids = SHOWROOM_VEHICLES.map((v) => v.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(vehiclesByGroup('forklift')).toHaveLength(6);
    expect(vehiclesByGroup('telehandler')).toHaveLength(3);
    expect(vehiclesByGroup('commercial')).toHaveLength(16);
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
    // crane18 (procedural) + crane26 (supplied LC26 GLB) are the two loader-crane entries.
    expect(commercial.filter((v) => v.features.crane).map((v) => v.id).sort()).toEqual(['crane18', 'crane26']);
    expect(byId['crane26'].features.stabilisers).toBe(true);
  });

  it('adds the seven supplied Fleet v1.1 candidate slots with honest procedural fallbacks', () => {
    const expected: Record<string, { fleet: string; base: string; trim: string; crane?: boolean }> = {
      curtainsider44: { fleet: 'CS44', base: 'artic44', trim: 'curtain' },
      crane26: { fleet: 'LC26', base: 'rigid26', trim: 'crane', crane: true },
      box26: { fleet: 'BX26', base: 'rigid26', trim: 'box' },
      box18: { fleet: 'BX18', base: 'rigid18', trim: 'box' },
      box44: { fleet: 'AB44', base: 'artic44', trim: 'box' },
      luton: { fleet: 'LU35', base: 'dropside35', trim: 'luton' },
      'transit-panel': { fleet: 'PV35', base: 'dropside35', trim: 'box' },
    };
    for (const [id, spec] of Object.entries(expected)) {
      const vehicle = vehicleOrThrow(id);
      expect(vehicle.group).toBe('commercial');
      expect(vehicle.status).toBe('showroom-variant');
      expect(vehicle.fleet).toBe(spec.fleet);
      expect(vehicle.assetKind).toBe('fleet-glb');
      expect(vehicle.build).toEqual({ family: 'flatbed', flatbedKey: spec.base, trim: spec.trim });
      expect(vehicle.features.crane).toBe(Boolean(spec.crane));
      expect(vehicle.features.attachments).toBe(false);
      expect(vehicle.features.steerModes).toEqual([]);
      const notes = vehicle.caveats.join(' ');
      expect(notes).toContain(`DeepSeek Fleet v1.1 GLB ${spec.fleet}`);
      expect(notes).toMatch(/procedural fallback/i);
      expect(vehicle.source).toContain(`Fleet v1.1 GLB (${spec.fleet})`);
    }
    // T9 remains the only showroom-only telehandler; new commercial slots never claim gameplay.
    expect(vehicleOrThrow('tele-9m').status).toBe('showroom');
    expect(SHOWROOM_VEHICLES.filter((v) => v.status === 'gameplay').some((v) => ['curtainsider44', 'crane26', 'box26', 'box18', 'box44', 'luton', 'transit-panel'].includes(v.id))).toBe(false);
  });

  it('is honest about provenance: supplied GLB slots + procedural-only slots, v2.2.0', () => {
    expect(SHOWROOM_VERSION).toBe('2.3.0');
    expect(SHOWROOM_ASSET_REVISION).toMatch(/showroom/);
    for (const vehicle of SHOWROOM_VEHICLES) {
      expect(vehicle.version).toBe(SHOWROOM_VERSION);
      expect(vehicle.source.length).toBeGreaterThan(10);
      expect(vehicle.status === 'gameplay' || vehicle.status === 'showroom' || vehicle.status === 'showroom-variant').toBe(true);
      const notes = vehicle.caveats.join(' ');
      expect(notes).toMatch(/not a load chart|display only/i);
      expect(vehicle.classLabel.length).toBeGreaterThan(3);
      expect(vehicle.tagline.length).toBeGreaterThan(8);
      for (const key of ['lengthM', 'widthM', 'heightM'] as const) {
        expect(vehicle.dimensions[key]).toBeGreaterThan(0.9);
      }
      if (vehicle.fleet) {
        expect(vehicle.assetKind).toBe('fleet-glb');
        expect(notes).toContain(`DeepSeek Fleet v1.1 GLB ${vehicle.fleet}`);
        expect(notes).toMatch(/vertex colours are preserved/i);
        expect(vehicle.source).toContain(`DeepSeek Fleet v1.1 GLB (${vehicle.fleet})`);
        expect(vehicle.source).toMatch(/procedural fallback/i);
      } else {
        expect(vehicle.assetKind).toBe('procedural');
        expect(notes).toMatch(/no supplied DeepSeek Fleet v1.1 GLB is mapped to this slot/i);
        expect(vehicle.source).not.toContain('DeepSeek Fleet v1.1 GLB (');
      }
    }
    // Only the shared gameplay rigs may claim gameplay status; new classes stay showroom-only.
    const gameplayIds = SHOWROOM_VEHICLES.filter((v) => v.status === 'gameplay').map((v) => v.id);
    expect(gameplayIds.sort()).toEqual(['artic44', 'compact-electric', 'counterbalance', 'dropside35', 'flatbed75', 'heavy-duty', 'rigid18', 'rigid26', 'rough-terrain', 'stepframe'].sort());
  });

  it('mirrors SHOWROOM_FLEET_MODEL exactly: 23 supplied slots, curtain18 and crane18 procedural-only', () => {
    expect(Object.keys(SHOWROOM_FLEET_MODEL).sort()).toEqual(SHOWROOM_VEHICLES.map((v) => v.id).filter((id) => id !== 'curtain18' && id !== 'crane18').sort());
    expect(Object.keys(SHOWROOM_FLEET_MODEL)).toHaveLength(23);
    for (const vehicle of SHOWROOM_VEHICLES) {
      const mapped = (SHOWROOM_FLEET_MODEL as Record<string, string | undefined>)[vehicle.id] ?? null;
      expect(mapped, vehicle.id).toBe(vehicle.fleet);
      if (mapped) expect(FLEET_MODELS[mapped as keyof typeof FLEET_MODELS].code).toBe(mapped);
    }
    expect(SHOWROOM_FLEET_MODEL['curtain18']).toBeUndefined();
    expect(SHOWROOM_FLEET_MODEL['crane18']).toBeUndefined();
    // Every supplied GLB code is used by exactly one slot.
    const codes = SHOWROOM_VEHICLES.map((v) => v.fleet).filter(Boolean);
    expect(new Set(codes).size).toBe(23);
    expect(new Set(codes).size).toBe(Object.keys(FLEET_MODELS).length);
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
    expect(byLabel['Model version'].a).toBe('v2.3.0');
    expect(byLabel['Model status'].a).toMatch(/gameplay/i);
    // Without active-source info the Active model row falls back to catalog truth.
    expect(byLabel['Active model'].a).toBe('Fleet v1.1 GLB F25 + fallback');
    expect(rows).toHaveLength(14);

    // With active-source info the row reports GLB, loading and fallback truthfully.
    const withFleet = compareRows(
      { vehicle: a, stats: statsFixture(), fleet: { model: 'F25', status: 'glb' } },
      { vehicle: b, stats: statsFixture(), fleet: { model: 'H50', status: 'fallback' } },
    );
    const fleetByLabel = Object.fromEntries(withFleet.map((row) => [row.label, row]));
    expect(fleetByLabel['Active model'].a).toBe('GLB · F25');
    expect(fleetByLabel['Active model'].b).toBe('Procedural fallback · H50 GLB unavailable');
    const loadingRow = compareRows(
      { vehicle: a, stats: statsFixture(), fleet: { model: 'F25', status: 'loading' } },
      { vehicle: vehicleOrThrow('curtain18'), stats: statsFixture(), fleet: { model: null, status: 'procedural' } },
    );
    expect(loadingRow.find((row) => row.label === 'Active model')?.a).toContain('Loading F25 GLB');
    expect(loadingRow.find((row) => row.label === 'Active model')?.b).toBe('Procedural only');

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

  it('builds all 25 procedural fallback rigs with finite bounds, honest stats and matching catalog envelopes', () => {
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
    expect(totalTriangles).toBeGreaterThan(50000);
    expect(totalTriangles).toBeLessThan(80000);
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


/* -------------------------------------------------------------------------- */
/* Supplied DeepSeek Fleet v1.1 GLB layer (live GLB parse, no WebGL)           */
/* -------------------------------------------------------------------------- */

describe('fleet GLB layer (live parse via the shared loader, no WebGL)', () => {
  /** Per-filename overrides for the fake asset host: missing (404) or corrupt bytes. */
  const fetchOverrides = new Map<string, { status: number; body: Uint8Array | string }>();
  const loadedCodes: FleetCode[] = [];

  beforeAll(() => {
    vi.stubGlobal('document', {
      createElement: (tag: string) => (tag === 'canvas' ? makeFakeCanvas() : {}),
    });
    vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
      const url = String(input);
      const match = /assets\/models\/[^?]+\.glb/.exec(url);
      if (!match) return new Response('not found', { status: 404 });
      const filename = match[0].split('/').pop() as string;
      const override = fetchOverrides.get(filename);
      if (override) {
        return new Response(override.body as BodyInit, { status: override.status, headers: { 'content-type': 'model/gltf-binary' } });
      }
      try {
        const buffer = readFileSync(`public/${match[0]}`);
        return new Response(new Uint8Array(buffer), { status: 200, headers: { 'content-type': 'model/gltf-binary' } });
      } catch {
        return new Response('not found', { status: 404 });
      }
    });
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  function eulerX(object: THREE.Object3D): number {
    return new THREE.Euler().setFromQuaternion(object.quaternion).x;
  }
  function eulerY(object: THREE.Object3D): number {
    return new THREE.Euler().setFromQuaternion(object.quaternion).y;
  }
  function eulerZ(object: THREE.Object3D): number {
    return new THREE.Euler().setFromQuaternion(object.quaternion).z;
  }

  /** Count meshes that would actually be drawn (every ancestor visible). */
  function visibleMeshInfo(root: THREE.Object3D, baseRoot: THREE.Object3D | null): { visible: number; fromBase: number } {
    let visible = 0;
    let fromBase = 0;
    root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      let node: THREE.Object3D | null = object;
      let shown = true;
      while (node && node !== root.parent) {
        if (!node.visible) {
          shown = false;
          break;
        }
        if (node === root) break;
        node = node.parent;
      }
      if (!shown) return;
      if (mesh.userData.vsOverlay === true) return;
      visible += 1;
      if (baseRoot && baseRoot.getObjectById(object.id)) fromBase += 1;
    });
    return { visible, fromBase };
  }

  async function attachRig(vehicleId: string, options: Omit<FleetRigOptions, 'onChange'> = {}): Promise<{ rig: FleetVehicleRig; base: ShowroomRigHandle; states: FleetDebugState[] }> {
    const vehicle = vehicleOrThrow(vehicleId);
    const base = buildShowroomRig(vehicle);
    const states: FleetDebugState[] = [];
    const rig = new FleetVehicleRig(vehicle, base, { ...options, onChange: (state) => states.push(state) });
    rig.requestFleet();
    expect(rig.fleetState.status).toBe('loading');
    await vi.waitFor(() => expect(rig.fleetState.status, vehicleId).toBe('glb'), { timeout: 15000 });
    return { rig, base, states };
  }

  it('eagerly probes nothing: the loader is only called on requestFleet, and unmapped slots stay procedural', async () => {
    const loader = vi.fn(async () => {
      throw new Error('must not be called');
    });
    const curtain = vehicleOrThrow('curtain18');
    const base = buildShowroomRig(curtain);
    const rig = new FleetVehicleRig(curtain, base, { load: loader });
    expect(rig.mappedCode()).toBeNull();
    expect(loader).not.toHaveBeenCalled();
    expect(rig.fleetState).toMatchObject({ model: null, status: 'procedural', assetId: null, source: 'procedural' });
    rig.requestFleet();
    await Promise.resolve();
    expect(loader).not.toHaveBeenCalled();
    expect(rig.fleetState.status).toBe('procedural');
    expect(rig.fleetState.reason).toMatch(/No supplied DeepSeek Fleet v1.1 GLB is mapped/);
    expect(rig.activeSource).toBe('procedural');
    expect(rig.base.root.visible).toBe(true);
    expect(rig.stats).toBe(base.stats);
    expect(rig.getMetrics().effectiveSteerDeg).toBe(0);
    expect(rig.getMetrics().carriageHeightM).toBeNull();
    rig.dispose();
    base.dispose();

    // A mapped slot does not load until requested.
    const busy = vi.fn(async () => {
      throw new Error('not yet');
    });
    const truckBase = buildShowroomRig(vehicleOrThrow('rigid18'));
    const truckRig = new FleetVehicleRig(vehicleOrThrow('rigid18'), truckBase, { load: busy });
    expect(truckRig.mappedCode()).toBe('FB18');
    expect(busy).not.toHaveBeenCalled();
    expect(truckRig.fleetState).toMatchObject({ model: 'FB18', status: 'loading', assetId: 'model.flatbed.rigid18' });
    expect(truckRig.getMetrics().carriageHeightM).toBeNull();
    truckRig.dispose();
    truckBase.dispose();
  });

  it('attaches F25: procedural root hidden (zero procedural draw calls), GLB stats and bounds become active', async () => {
    const { rig, base, states } = await attachRig('counterbalance');
    try {
      expect(states.map((state) => state.status)).toEqual(['loading', 'glb']);
      expect(states[1]).toEqual({
        model: 'F25',
        status: 'glb',
        assetId: 'model.forklift.counterbalance',
        source: 'DeepSeek Fleet v1.1',
        reason: null,
      });
      expect(rig.activeSource).toBe('glb');
      // The procedural root stays parented (so it can be restored on retry) but invisible.
      expect(rig.base.root.parent).toBe(rig.root);
      expect(rig.base.root.visible).toBe(false);

      // Supplied F25: 4,776 triangles / 29 meshes. The procedural fallback is 100+ meshes.
      expect(rig.stats.triangles).toBe(FLEET_MODELS.F25.triangles);
      expect(rig.stats.triangles).toBe(4776);
      expect(rig.stats.meshes).toBe(29);
      expect(rig.stats.meshes).toBeLessThan(base.stats.meshes);
      expect(rig.stats.drawCalls).toBe(29);
      expect(rig.stats.textures).toBe(0);
      expect(rig.stats.materials).toBe(6);
      expect(rig.stats.bounds.min[1]).toBeCloseTo(0, 2);
      expect(rig.stats.dimensions.widthM).toBeCloseTo(1.4, 1);
      expect(rig.stats.dimensions.heightM).toBeCloseTo(2.53, 2);
      expect(rig.stats.dimensions.lengthM).toBeCloseTo(3.81, 2);
      expect(rig.stats.triangles).not.toBe(base.stats.triangles);

      // Renderer-facing check: every drawn mesh belongs to the GLB layer, none to the
      // hidden procedural root. drawCalls equals that visible count exactly.
      const visible = visibleMeshInfo(rig.root, rig.base.root);
      expect(visible.fromBase).toBe(0);
      expect(visible.visible).toBe(rig.stats.meshes);
      expect(visible.visible).toBe(rig.stats.drawCalls);
      expect(computeModelStats(rig.root).triangles).toBe(rig.stats.triangles);

      // Rest metrics come from the supplied ForkSocket anchor.
      expect(rig.getMetrics().carriageHeightM).toBeCloseTo(0.175, 2);
      expect(rig.getMetrics().effectiveSteerDeg).toBe(0);
    } finally {
      rig.dispose();
    }
  });

  it('forklift controls drive the supplied pivots: lift, tilt, side shift, rear steer and wheel spin', async () => {
    const { rig } = await attachRig('counterbalance');
    try {
      const glb = rig.fleet!;
      expect(glb).not.toBeNull();
      const tines = glb.node('Tines')!;
      const slide = glb.node('SlideRails')!;
      const carriage = glb.node('Carriage')!;
      const sideShift = glb.node('SideShift')!;
      const mastTilt = glb.node('MastTilt')!;

      rig.update(frame({ lift: 1, mastTiltDeg: 10, sideShift: 1, steer: 0.5 }));
      expect(slide.position.y).toBeCloseTo(FORKLIFT_CALIBRATION.liftRail, 5);
      expect(carriage.position.y).toBeCloseTo(0.29 + FORKLIFT_CALIBRATION.liftCarriage, 5);
      expect(sideShift.position.x).toBeCloseTo(FORKLIFT_CALIBRATION.sideShift, 5);
      expect(eulerX(mastTilt)).toBeCloseTo(-Math.PI / 18, 5);
      // maxSteerRadians(counterbalance) = 0.52 -> half steer = 0.26 on the rear axle only.
      expect(eulerY(glb.node('Steer_BackL')!)).toBeCloseTo(0.26, 5);
      expect(eulerY(glb.node('Steer_BackR')!)).toBeCloseTo(0.26, 5);
      expect(eulerY(glb.node('Steer_FrontL')!)).toBeCloseTo(0, 5);
      expect(rig.getMetrics().effectiveSteerDeg).toBeCloseTo(14.897, 2);
      expect(rig.getMetrics().carriageHeightM).toBeCloseTo(2.65, 2);
      expect(rig.getMetrics().attachmentTiltDeg).toBe(10);

      // Spin + sweep: all four wheels spin about local X, rear wheels steer on a sine sweep.
      rig.update({ controls: { ...DEFAULT_CONTROLS, spinTest: true, lift: 1, mastTiltDeg: 10, sideShift: 1 }, dt: 1 / 60, time: 0.3, reducedMotion: true });
      const roll = rig.getMetrics().rollRad;
      expect(roll).toBeGreaterThan(0);
      for (const wheel of glb.wheels) expect(eulerX(wheel.wheel)).toBeCloseTo(roll, 4);
      const swept = Math.sin(0.3 * 1.55) * 0.85 * 0.52;
      expect(eulerY(glb.node('Steer_BackL')!)).toBeCloseTo(swept, 4);
      expect(rig.getMetrics().effectiveSteerDeg).toBeCloseTo((swept * 180) / Math.PI, 2);
      expect(tines.visible).toBe(true);

      // Back to rest: pivots return to their supplied rest transforms.
      rig.update(frame({}));
      expect(slide.position.y).toBeCloseTo(0, 6);
      expect(carriage.position.y).toBeCloseTo(0.29, 6);
      expect(sideShift.position.x).toBeCloseTo(0, 6);
      expect(eulerX(mastTilt)).toBeCloseTo(0, 6);
      expect(eulerY(glb.node('Steer_BackL')!)).toBeCloseTo(0, 6);
      expect(rig.getMetrics().carriageHeightM).toBeCloseTo(0.175, 2);
    } finally {
      rig.dispose();
    }
  });

  it('forklift attachments: supplied Tines are the pallet forks; the other four mount on the supplied fork heel', async () => {
    const { rig } = await attachRig('counterbalance');
    try {
      const glb = rig.fleet!;
      const tines = glb.node('Tines')!;
      const groups = (): string[] => {
        const ids: string[] = [];
        rig.root.traverse((object) => {
          const id = object.userData?.vsAttachment;
          if (typeof id !== 'string' || !object.visible) return;
          let node: THREE.Object3D | null = object;
          let shown = true;
          while (node && node !== rig.root) {
            if (!node.visible) shown = false;
            node = node.parent;
          }
          if (shown) ids.push(id);
        });
        return ids.sort();
      };

      rig.update(frame({ attachmentId: 'pallet-forks' }));
      expect(tines.visible).toBe(true);
      expect(groups()).toEqual([]);

      for (const id of ['bucket', 'extended-forks', 'lifting-jib', 'material-handling'] as const) {
        rig.update(frame({ attachmentId: id }));
        expect(tines.visible, id).toBe(false);
        expect(groups(), id).toEqual([id]);
      }
      rig.update(frame({ attachmentId: 'bucket', lift: 0.6 }));
      expect(rig.getMetrics().carriageHeightM).toBeGreaterThan(1.2);

      rig.update(frame({ attachmentId: 'pallet-forks' }));
      expect(tines.visible).toBe(true);
      expect(groups()).toEqual([]);
      // Attachment visibility is not counted in the cached stats.
      expect(rig.stats.triangles).toBe(4776);
    } finally {
      rig.dispose();
    }
  });

  it('telehandler T9: boom elevation, extension, level head, tilt, steering modes and procedural attachments', async () => {
    const { rig } = await attachRig('tele-9m');
    try {
      const glb = rig.fleet!;
      expect(rig.stats.triangles).toBe(FLEET_MODELS.T9.triangles);
      expect(glb.node('Extension_2')).toBeNull();
      const boom = glb.node('BoomElevation')!;
      const ext0 = glb.node('Extension_0')!;
      const ext1 = glb.node('Extension_1')!;
      const head = glb.node('AttachmentTilt')!;
      const forkFrame = glb.node('ForkFrame')!;

      const rest = rig.getMetrics();
      expect(rest.tipHeightM).toBeCloseTo(0.24, 2);
      expect(rest.tipReachM).toBeCloseTo(3.59, 2);

      rig.update(frame({ boomElevationDeg: 30, boomExtend: 0.5, attachmentTiltDeg: 0 }));
      const slide = TELE_EXTENSION_CALIBRATION.T9!.slide;
      expect(eulerX(boom)).toBeCloseTo(-Math.PI / 6, 5);
      expect(ext0.position.z).toBeCloseTo(0.19 + slide * 0.5, 5);
      expect(ext1.position.z).toBeCloseTo(0.19 + slide * 0.5, 5);
      // +elevation counter-rotation keeps the forks level when the user tilt is zero.
      expect(eulerX(head)).toBeCloseTo(Math.PI / 6, 5);
      const lifted = rig.getMetrics();
      expect(lifted.boomElevationDeg).toBe(30);
      expect(lifted.boomExtend).toBe(0.5);
      expect(lifted.tipHeightM).toBeGreaterThan(rest.tipHeightM! + 1.5);
      expect(lifted.tipReachM).toBeGreaterThan(rest.tipReachM!);
      expect(lifted.attachmentTiltDeg).toBe(0);

      // Positive tilt = tips up: the head rotates 10 degrees less than the level pose.
      rig.update(frame({ boomElevationDeg: 30, boomExtend: 0.5, attachmentTiltDeg: 10 }));
      expect(eulerX(head)).toBeCloseTo(Math.PI / 6 - Math.PI / 18, 5);
      expect(rig.getMetrics().attachmentTiltDeg).toBe(10);

      // Steering programs split the angle between axles: front, four-wheel, crab.
      const steerAngle = maxSteerRadians(vehicleOrThrow('tele-9m')); // 0.56
      rig.update(frame({ steer: 1, steerMode: 'front' }));
      expect(eulerY(glb.node('Steer_FL')!)).toBeCloseTo(steerAngle, 5);
      expect(eulerY(glb.node('Steer_FR')!)).toBeCloseTo(steerAngle, 5);
      expect(eulerY(glb.node('Steer_BL')!)).toBeCloseTo(0, 5);
      rig.update(frame({ steer: 1, steerMode: 'four' }));
      expect(eulerY(glb.node('Steer_FL')!)).toBeCloseTo(steerAngle, 5);
      expect(eulerY(glb.node('Steer_BL')!)).toBeCloseTo(-steerAngle, 5);
      rig.update(frame({ steer: 1, steerMode: 'crab' }));
      expect(eulerY(glb.node('Steer_BL')!)).toBeCloseTo(steerAngle, 5);
      expect(eulerY(glb.node('Steer_BR')!)).toBeCloseTo(steerAngle, 5);
      expect(rig.getMetrics().effectiveSteerDeg).toBeCloseTo(32.085, 2);

      // Supplied T9 has no Leg/Pad nodes: stabilisers are honestly unavailable on the GLB.
      expect(glb.node('Leg-1')).toBeNull();
      expect(rig.stabilisersAvailable()).toBe(false);
      rig.update(frame({ stabiliser: true }));
      expect(rig.getMetrics().stabiliserAmount).toBe(0);

      // Pallet forks are the supplied ForkFrame; the bucket swaps in our procedural group.
      rig.update(frame({ attachmentId: 'pallet-forks' }));
      expect(forkFrame.visible).toBe(true);
      rig.update(frame({ attachmentId: 'bucket', boomElevationDeg: 20, boomExtend: 0.4 }));
      expect(forkFrame.visible).toBe(false);
      // The fleet layer owns its own clone of the bucket group; base.root has a hidden one too.
      const bucket = glb.root.getObjectByName('vs-attachment-bucket');
      expect(bucket?.visible).toBe(true);
      const bucketTip = rig.getMetrics();
      expect(bucketTip.tipHeightM).not.toBeNull();
      expect(bucketTip.tipReachM).not.toBeNull();
      rig.update(frame({ attachmentId: 'pallet-forks' }));
      expect(forkFrame.visible).toBe(true);
    } finally {
      rig.dispose();
    }
  });

  it('telehandler T14: three extension stages + supplied Leg/Pad stabilisers; T14 is the only stabiliser-capable tele GLB', async () => {
    const { rig } = await attachRig('tele-14m');
    try {
      const glb = rig.fleet!;
      expect(rig.stats.triangles).toBe(FLEET_MODELS.T14.triangles);
      expect(glb.node('Extension_2')).toBeTruthy();
      expect(rig.stabilisersAvailable()).toBe(true);
      const slide = TELE_EXTENSION_CALIBRATION.T14!.slide;

      rig.update(frame({ boomExtend: 1, stabiliser: true }));
      expect(rig.getMetrics().boomExtend).toBe(1);
      for (const name of ['Extension_0', 'Extension_1', 'Extension_2']) {
        expect(glb.node(name)!.position.z, name).toBeCloseTo(0.19 + slide, 5);
      }
      expect(rig.getMetrics().stabiliserAmount).toBe(1);
      expect(eulerZ(glb.node('Leg-1')!)).toBeCloseTo(T14_STABILISER_CALIBRATION.legAngle, 5);
      expect(eulerZ(glb.node('Leg1')!)).toBeCloseTo(-T14_STABILISER_CALIBRATION.legAngle, 5);
      expect(eulerZ(glb.node('Pad-1')!)).toBeCloseTo(-T14_STABILISER_CALIBRATION.legAngle, 5);
      expect(eulerZ(glb.node('Pad1')!)).toBeCloseTo(T14_STABILISER_CALIBRATION.legAngle, 5);
      expect(glb.node('Pad-1')!.position.y).toBeCloseTo(-0.74 - T14_STABILISER_CALIBRATION.padDrop, 5);
      expect(glb.node('Pad1')!.position.y).toBeCloseTo(-0.74 - T14_STABILISER_CALIBRATION.padDrop, 5);

      rig.update(frame({ boomExtend: 1, stabiliser: false }));
      expect(rig.getMetrics().stabiliserAmount).toBe(0);
      expect(eulerZ(glb.node('Leg-1')!)).toBeCloseTo(0, 5);
      expect(glb.node('Pad-1')!.position.y).toBeCloseTo(-0.74, 5);

      // A longer boom reach as the three supplied telescopic stages extend.
      const shortTip = (() => {
        rig.update(frame({ boomExtend: 0, boomElevationDeg: 0 }));
        return rig.getMetrics().tipReachM!;
      })();
      rig.update(frame({ boomExtend: 1, boomElevationDeg: 0 }));
      const longTip = rig.getMetrics().tipReachM!;
      expect(longTip - shortTip).toBeCloseTo(3 * slide, 1);
      expect(longTip).toBeGreaterThan(10);
    } finally {
      rig.dispose();
    }
  });

  it('trucks: FB18 front-axle steering + wheel spin; LC26 crane and outriggers follow the crane/stabiliser controls', async () => {
    const truck = await attachRig('rigid18');
    try {
      const glb = truck.rig.fleet!;
      expect(truck.rig.stats.triangles).toBe(FLEET_MODELS.FB18.triangles);
      truck.rig.update(frame({ steer: 0.5 }));
      const steerAngle = maxSteerRadians(vehicleOrThrow('rigid18')) * 0.5; // 0.46 * 0.5
      expect(eulerY(glb.node('Steer_FrontL')!)).toBeCloseTo(steerAngle, 5);
      expect(eulerY(glb.node('Steer_FrontR')!)).toBeCloseTo(steerAngle, 5);
      // Rear-drive / trailer steer nodes exist but are not steered by the front-axle program.
      expect(eulerY(glb.node('Steer_Drive0L')!)).toBeCloseTo(0, 5);
      truck.rig.update({ controls: { ...DEFAULT_CONTROLS, spinTest: true }, dt: 1 / 60, time: 0, reducedMotion: true });
      const roll = truck.rig.getMetrics().rollRad;
      expect(roll).toBeGreaterThan(0);
      for (const wheel of glb.wheels) expect(eulerX(wheel.wheel), wheel.tag).toBeCloseTo(roll, 4);
      expect(truck.rig.getMetrics().tipHeightM).toBeNull();
      expect(truck.rig.getMetrics().carriageHeightM).toBeNull();
      expect(truck.rig.getMetrics().stabiliserAmount).toBe(0);
    } finally {
      truck.rig.dispose();
    }

    const crane = await attachRig('crane26');
    try {
      const glb = crane.rig.fleet!;
      expect(crane.rig.stats.triangles).toBe(FLEET_MODELS.LC26.triangles);
      const ext = glb.node('Extension')!;
      const extRest = ext.position.clone();
      const outRest = {
        outL: glb.node('Outrigger-1')!.position.clone(),
        outR: glb.node('Outrigger1')!.position.clone(),
        footL: glb.node('Foot-1')!.position.clone(),
        footR: glb.node('Foot1')!.position.clone(),
      };
      crane.rig.update(frame({ crane: 1, stabiliser: true }));
      expect(eulerY(glb.node('Slew')!)).toBeCloseTo(CRANE_CALIBRATION.slew, 5);
      expect(eulerZ(glb.node('InnerBoom')!)).toBeCloseTo(CRANE_CALIBRATION.innerBoom, 5);
      expect(eulerZ(glb.node('Knuckle')!)).toBeCloseTo(CRANE_CALIBRATION.knuckle, 5);
      expect(ext.position.x - extRest.x).toBeCloseTo(CRANE_CALIBRATION.extensionX, 5);
      expect(ext.position.y - extRest.y).toBeCloseTo(CRANE_CALIBRATION.extensionY, 5);
      expect(crane.rig.getMetrics().stabiliserAmount).toBe(1);
      expect(glb.node('Outrigger-1')!.position.x).toBeCloseTo(outRest.outL.x - CRANE_CALIBRATION.outriggerX, 5);
      expect(glb.node('Outrigger1')!.position.x).toBeCloseTo(outRest.outR.x + CRANE_CALIBRATION.outriggerX, 5);
      expect(glb.node('Foot-1')!.position.y).toBeCloseTo(outRest.footL.y + CRANE_CALIBRATION.footDrop, 5);
      expect(glb.node('Foot1')!.position.y).toBeCloseTo(outRest.footR.y + CRANE_CALIBRATION.footDrop, 5);
      expect(crane.rig.stabilisersAvailable()).toBe(true);
      // Non-crane flatbeds have no stabiliser capability.
      expect(FleetVehicleRig.prototype.stabilisersAvailable.call(truck.rig)).toBe(false);
      crane.rig.update(frame({ crane: 0, stabiliser: false }));
      expect(crane.rig.getMetrics().stabiliserAmount).toBe(0);
      expect(eulerY(glb.node('Slew')!)).toBeCloseTo(0, 5);
    } finally {
      crane.rig.dispose();
    }
  });

  it('adds real GLB stats for every one of the 23 supplied slots (triangles match FLEET_MODELS)', async () => {
    for (const vehicle of SHOWROOM_VEHICLES) {
      if (!vehicle.fleet) continue;
      const { rig, base } = await attachRig(vehicle.id);
      try {
        const expected = FLEET_MODELS[vehicle.fleet];
        expect(rig.fleetState, vehicle.id).toMatchObject({ model: vehicle.fleet, status: 'glb', assetId: expected.assetId });
        expect(rig.stats.triangles, vehicle.id).toBe(expected.triangles);
        expect(rig.stats.meshes, vehicle.id).toBeGreaterThan(20);
        expect(rig.stats.materials, vehicle.id).toBeGreaterThanOrEqual(6);
        expect(rig.stats.lights, vehicle.id).toBeGreaterThanOrEqual(3);
        expect(rig.stats.textures, vehicle.id).toBe(0);
        expect(rig.stats.bounds.min.every(Number.isFinite), vehicle.id).toBe(true);
        expect(rig.stats.bounds.max.every(Number.isFinite), vehicle.id).toBe(true);
        expect(rig.stats.bounds.min[1], vehicle.id).toBeGreaterThanOrEqual(-0.01);
        expect(rig.stats.bounds.min[1], vehicle.id).toBeLessThanOrEqual(0.02);
        expect(rig.stats.dimensions.heightM, vehicle.id).toBeGreaterThan(2);
        expect(rig.base.root.visible, vehicle.id).toBe(false);
        const info = visibleMeshInfo(rig.root, rig.base.root);
        expect(info.fromBase, vehicle.id).toBe(0);
        expect(info.visible, vehicle.id).toBe(rig.stats.meshes);
        // Controls are safe for every supplied family.
        rig.update(frame({ steer: 0.6, lift: 0.4, mastTiltDeg: 4, sideShift: 0.3, crane: 0.5, stabiliser: true, spinTest: true }, 0.4));
        expect(Number.isFinite(rig.getMetrics().effectiveSteerDeg), vehicle.id).toBe(true);
      } finally {
        rig.dispose();
      }
    }
  });

  it('recolours the supplied paint material only; vertex colours and the fallback livery stay untouched', async () => {
    const { rig, base } = await attachRig('counterbalance');
    try {
      const glb = rig.fleet!;
      const allMaterials = new Set<THREE.Material>();
      glb.root.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) allMaterials.add(material);
      });
      const byName = new Map([...allMaterials].map((material) => [material.name, material as THREE.MeshStandardMaterial]));
      const trimBefore = (byName.get('trim') as THREE.MeshStandardMaterial).color.getHexString();
      const rubberBefore = (byName.get('rubber') as THREE.MeshStandardMaterial).color.getHexString();

      rig.setColors('#7b5ce6', { accent: '#010203', cab: '#040506', stripe: '#070809' });
      expect(glb.paintMaterials.length).toBeGreaterThan(0);
      for (const paint of glb.paintMaterials) expect(paint.color.getHexString()).toBe('7b5ce6');
      // Every non-paint supplied material is untouched: white base + vertex colours.
      for (const name of ['trim', 'rubber', 'lights', 'metallic', 'Beacon9']) {
        const material = byName.get(name) as THREE.MeshStandardMaterial;
        expect(material.vertexColors, name).toBe(true);
        expect(material.color.getHexString(), name).toBe(name === 'trim' ? trimBefore : name === 'rubber' ? rubberBefore : 'ffffff');
      }
      expect((byName.get('trim') as THREE.MeshStandardMaterial).color.getHexString()).toBe('ffffff');
      // A livery colour role never bleeds into the supplied trim material.
      expect((byName.get('trim') as THREE.MeshStandardMaterial).color.getHexString()).not.toBe('010203');

      // The procedural fallback still receives the colour + livery (for fallback / retry).
      // (It is hidden now, so force-show the root just to collect its materials.)
      rig.base.root.visible = true;
      const fallbackMaterials = collectModelMaterials(rig.base.root);
      rig.base.root.visible = false;
      expect(fallbackMaterials.length).toBeGreaterThan(10);
      expect(fallbackMaterials.some((material) => (material as THREE.MeshStandardMaterial).wireframe === false)).toBe(true);
      expect(rig.activeSource).toBe('glb');

      rig.setColors('#ff5a36', { accent: '#010203', cab: '#040506', stripe: '#070809' });
      for (const paint of glb.paintMaterials) expect(paint.color.getHexString()).toBe('ff5a36');
    } finally {
      rig.dispose();
    }
  });

  it('wireframe, collision proxy and markers work on the GLB layer without changing measured stats', async () => {
    const { rig } = await attachRig('tele-9m');
    try {
      const glb = rig.fleet!;
      const before = rig.stats.triangles;
      rig.setWireframe(true);
      for (const material of collectModelMaterials(glb.root)) {
        if (material.userData?.vsOverlay) continue;
        expect((material as THREE.MeshBasicMaterial).wireframe, material.name).toBe(true);
      }
      rig.setCollisionProxy(true);
      rig.setMarkers(true);
      const proxies: THREE.Mesh[] = [];
      const markers: THREE.Object3D[] = [];
      rig.root.traverse((object) => {
        if (object.userData?.vsProxy === true) proxies.push(object as THREE.Mesh);
        if (object.userData?.vsOverlay === true && object.userData?.vsProxy !== true && (object as THREE.Group).isGroup) markers.push(object);
      });
      expect(proxies.length).toBeGreaterThan(2);
      expect(markers.length).toBeGreaterThan(2);
      expect(proxies.every((mesh) => mesh.visible)).toBe(true);
      expect(markers.some((marker) => marker.visible)).toBe(true);

      const during = computeModelStats(rig.root);
      expect(during.triangles).toBe(before);
      expect(during.vertices).toBe(rig.stats.vertices);
      expect(during.meshes).toBe(rig.stats.meshes);
      expect(during.drawCalls).toBe(rig.stats.drawCalls);
      // Overlays are excluded from the layer stats too.
      expect(rig.stats.triangles).toBe(FLEET_MODELS.T9.triangles);

      rig.setCollisionProxy(false);
      rig.setMarkers(false);
      expect(proxies.every((mesh) => mesh.visible)).toBe(false);
      expect(markers.every((marker) => marker.visible)).toBe(false);
      rig.setWireframe(false);
      for (const material of collectModelMaterials(glb.root)) {
        if (material.userData?.vsOverlay) continue;
        expect((material as THREE.MeshBasicMaterial).wireframe, material.name).toBe(false);
      }
    } finally {
      rig.dispose();
    }
  });

  it('light toggles drive beacon/headlight emissive + point lights on the GLB layer', async () => {
    const { rig } = await attachRig('counterbalance');
    try {
      const glb = rig.fleet!;
      const beacon = [...collectModelMaterials(glb.root)].find((material) => material.name === 'Beacon9') as THREE.MeshStandardMaterial;
      const lamps = [...collectModelMaterials(glb.root)].find((material) => material.name === 'lights') as THREE.MeshStandardMaterial;
      expect(beacon.emissiveIntensity).toBeLessThan(0.2);
      expect(lamps.emissiveIntensity).toBeLessThan(0.2);
      rig.update(frame({ beacon: true, lights: true }));
      expect(beacon.emissiveIntensity).toBeGreaterThan(0.5);
      expect(lamps.emissiveIntensity).toBeGreaterThan(1);
      rig.update(frame({ beacon: false, lights: false }));
      expect(beacon.emissiveIntensity).toBeLessThan(0.2);
      expect(lamps.emissiveIntensity).toBeLessThan(0.2);
    } finally {
      rig.dispose();
    }
  });

  it('fallback: an HTTP 404 keeps the procedural rig fully usable and records the reason', async () => {
    fetchOverrides.set('counterbalance.glb', { status: 404, body: 'missing' });
    try {
      const vehicle = vehicleOrThrow('counterbalance');
      const base = buildShowroomRig(vehicle);
      const states: FleetDebugState[] = [];
      const rig = new FleetVehicleRig(vehicle, base, { onChange: (state) => states.push(state) });
      rig.requestFleet();
      await vi.waitFor(() => expect(rig.fleetState.status).toBe('fallback'), { timeout: 10000 });
      expect(states.map((state) => state.status)).toEqual(['loading', 'fallback']);
      expect(rig.fleetState).toMatchObject({ model: 'F25', status: 'fallback', assetId: 'model.forklift.counterbalance', source: 'DeepSeek Fleet v1.1' });
      expect(rig.fleetState.reason).toMatch(/GLB unavailable/i);
      expect(rig.fleet).toBeNull();
      expect(rig.activeSource).toBe('procedural');
      expect(rig.base.root.visible).toBe(true);
      // Stats are the procedural rig's again (F25 fallback is 1,9xx tris vs 4,776 GLB).
      expect(rig.stats).toBe(base.stats);
      expect(rig.stats.triangles).toBe(base.stats.triangles);
      expect(rig.stats.triangles).toBeLessThan(3000);
      expect(rig.stats.meshes).toBe(base.stats.meshes);
      // Fully usable: controls move the procedural mast.
      rig.update(frame({ lift: 1, mastTiltDeg: 8, steer: 0.5 }));
      expect(rig.getMetrics().carriageHeightM).toBeGreaterThan(1.5);
      expect(rig.getMetrics().effectiveSteerDeg).toBeCloseTo(14.897, 2);
      rig.update(frame({}));
      expect(rig.getMetrics().carriageHeightM).toBeLessThan(1);

      // Retry once the asset is back: loading -> glb, procedural root hidden.
      fetchOverrides.delete('counterbalance.glb');
      rig.requestFleet();
      expect(rig.fleetState.status).toBe('loading');
      await vi.waitFor(() => expect(rig.fleetState.status).toBe('glb'), { timeout: 10000 });
      expect(rig.fleetState.reason).toBeNull();
      expect(rig.stats.triangles).toBe(4776);
      expect(rig.base.root.visible).toBe(false);
      rig.dispose();
    } finally {
      fetchOverrides.delete('counterbalance.glb');
    }
  });

  it('fallback: a corrupt GLB payload, a synchronously throwing loader and a rejected loader never break the studio', async () => {
    fetchOverrides.set('compact-electric.glb', { status: 200, body: 'this is definitely not a binary glTF file' });
    try {
      const vehicle = vehicleOrThrow('compact-electric');
      const base = buildShowroomRig(vehicle);
      const rig = new FleetVehicleRig(vehicle, base);
      rig.requestFleet();
      await vi.waitFor(() => expect(rig.fleetState.status).toBe('fallback'), { timeout: 10000 });
      expect(rig.fleetState).toMatchObject({ model: 'E18', status: 'fallback', assetId: 'model.forklift.compact-electric', source: 'DeepSeek Fleet v1.1' });
      expect(rig.fleetState.reason).toMatch(/GLB unavailable/i);
      expect(rig.fleet).toBeNull();
      expect(rig.base.root.visible).toBe(true);
      expect(rig.stats.triangles).toBe(base.stats.triangles);
      rig.dispose();
    } finally {
      fetchOverrides.delete('compact-electric.glb');
    }

    // Loader that throws synchronously (e.g. asset unavailable before any promise exists).
    {
      const vehicle = vehicleOrThrow('counterbalance');
      const base = buildShowroomRig(vehicle);
      const rig = new FleetVehicleRig(vehicle, base, {
        load: () => {
          throw new Error('asset registry is offline');
        },
      });
      rig.requestFleet();
      await vi.waitFor(() => expect(rig.fleetState.status).toBe('fallback'), { timeout: 5000 });
      expect(rig.fleetState.reason).toContain('asset registry is offline');
      expect(rig.base.root.visible).toBe(true);
      expect(rig.stats.triangles).toBe(base.stats.triangles);
      rig.update(frame({ lift: 1 }));
      expect(rig.getMetrics().carriageHeightM).toBeGreaterThan(1.5);
      rig.dispose();
      base.dispose();
    }

    // Loader that rejects asynchronously.
    {
      const vehicle = vehicleOrThrow('counterbalance');
      const base = buildShowroomRig(vehicle);
      const rig = new FleetVehicleRig(vehicle, base, { load: () => Promise.reject(new Error('network down')) });
      rig.requestFleet();
      await vi.waitFor(() => expect(rig.fleetState.status).toBe('fallback'), { timeout: 5000 });
      expect(rig.fleetState.reason).toContain('network down');
      expect(rig.fleet).toBeNull();
      rig.dispose();
      base.dispose();
    }
  });

  it('stale loads: a GLB that resolves after dispose or after a newer request is disposed and never attached', async () => {
    const { loadFleetGlb } = await import('../src/render/fleet-glb');
    type Deferred = { resolve: (glb: Awaited<ReturnType<typeof loadFleetGlb>>) => void; reject: (error: Error) => void; promise: Promise<Awaited<ReturnType<typeof loadFleetGlb>>> };
    const deferred = (): Deferred => {
      let resolve!: Deferred['resolve'];
      let reject!: Deferred['reject'];
      const promise = new Promise<Awaited<ReturnType<typeof loadFleetGlb>>>((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { resolve, reject, promise };
    };

    // --- Case A: dispose while loading -> late GLB is disposed, never attached, no late emit.
    {
      const vehicle = vehicleOrThrow('counterbalance');
      const base = buildShowroomRig(vehicle);
      const pending = deferred();
      const states: FleetDebugState[] = [];
      const rig = new FleetVehicleRig(vehicle, base, { load: () => pending.promise, onChange: (state) => states.push(state) });
      rig.requestFleet();
      expect(states.map((state) => state.status)).toEqual(['loading']);
      rig.dispose();
      const late = await loadFleetGlb('F25');
      const disposeSpy = vi.spyOn(late, 'dispose');
      pending.resolve(late);
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(disposeSpy).toHaveBeenCalledTimes(1);
      expect(late.root.parent).toBeNull();
      expect(rig.fleet).toBeNull();
      expect(rig.root.parent).toBeNull();
      expect(states.map((state) => state.status)).toEqual(['loading']); // no emit after dispose
      expect(rig.base.root.visible).toBe(false);
    }

    // --- Case B: two requests on the same slot -> the first late GLB is disposed, only the second attaches.
    {
      const vehicle = vehicleOrThrow('counterbalance');
      const base = buildShowroomRig(vehicle);
      const first = deferred();
      const second = deferred();
      let call = 0;
      const states: FleetDebugState[] = [];
      const rig = new FleetVehicleRig(vehicle, base, { load: () => (++call === 1 ? first.promise : second.promise), onChange: (state) => states.push(state) });
      rig.requestFleet();
      rig.requestFleet();
      expect(call).toBe(2);
      const stale = await loadFleetGlb('F25');
      const staleSpy = vi.spyOn(stale, 'dispose');
      first.resolve(stale);
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(staleSpy).toHaveBeenCalledTimes(1);
      expect(stale.root.parent).toBeNull();
      expect(rig.fleet).toBeNull();
      expect(rig.fleetState.status).toBe('loading');
      expect(rig.base.root.visible).toBe(false);

      const fresh = await loadFleetGlb('F25');
      second.resolve(fresh);
      await vi.waitFor(() => expect(rig.fleetState.status).toBe('glb'), { timeout: 5000 });
      expect(rig.fleet).toBe(fresh);
      expect(fresh.root.parent).not.toBeNull();
      expect(rig.base.root.visible).toBe(false);
      expect(rig.stats.triangles).toBe(4776);
      expect(states.map((state) => state.status)).toEqual(['loading', 'loading', 'glb']);
      rig.dispose();
    }

    // --- Case C: switching vehicles (dispose old + new rig) -> the old slot's late GLB stays detached.
    {
      const truck = vehicleOrThrow('rigid18');
      const truckBase = buildShowroomRig(truck);
      const truckPending = deferred();
      const truckRig = new FleetVehicleRig(truck, truckBase, { load: () => truckPending.promise });
      truckRig.requestFleet();
      truckRig.dispose();
      const tele = vehicleOrThrow('tele-9m');
      const teleBase = buildShowroomRig(tele);
      const telePending = deferred();
      const teleRig = new FleetVehicleRig(tele, teleBase, { load: () => telePending.promise });
      teleRig.requestFleet();
      const staleTruckGlb = await loadFleetGlb('FB18');
      const staleSpy = vi.spyOn(staleTruckGlb, 'dispose');
      truckPending.resolve(staleTruckGlb);
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(staleSpy).toHaveBeenCalledTimes(1);
      expect(staleTruckGlb.root.parent).toBeNull();
      expect(truckRig.fleet).toBeNull();
      const freshTeleGlb = await loadFleetGlb('T9');
      telePending.resolve(freshTeleGlb);
      await vi.waitFor(() => expect(teleRig.fleetState.status).toBe('glb'), { timeout: 5000 });
      expect(teleRig.fleet).toBe(freshTeleGlb);
      expect(teleRig.stats.triangles).toBe(FLEET_MODELS.T9.triangles);
      teleRig.dispose();
      truckBase.dispose();
      teleBase.dispose();
    }
  });

  it('dispose safety: a GLB rig can be attached and torn down repeatedly without throwing or leaking its layer', async () => {
    for (let cycle = 0; cycle < 3; cycle += 1) {
      const vehicle = vehicleOrThrow('counterbalance');
      const base = buildShowroomRig(vehicle);
      const holder = new THREE.Group();
      const rig = new FleetVehicleRig(vehicle, base, {});
      holder.add(rig.root);
      rig.requestFleet();
      await vi.waitFor(() => expect(rig.fleetState.status).toBe('glb'), { timeout: 10000 });
      const glb = rig.fleet!;
      const paint = glb.paintMaterials;
      expect(holder.children).toContain(rig.root);
      expect(rig.root.children.length).toBeGreaterThanOrEqual(2); // base root + fleet layer
      rig.dispose();
      expect(holder.children).not.toContain(rig.root);
      expect(rig.root.parent).toBeNull();
      expect(glb.root.parent).toBeNull();
      expect(paint.length).toBe(0);
      expect(rig.fleet).toBeNull();
      // Double dispose and post-dispose updates are safe no-ops.
      expect(() => rig.dispose()).not.toThrow();
      expect(() => rig.dispose()).not.toThrow();
      expect(() => rig.requestFleet()).not.toThrow();
      base.dispose();
    }
  });
});

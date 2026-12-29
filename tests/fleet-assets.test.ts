import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CAREER_FLEET_MODEL, FLEET_MODELS, FLATBED_FLEET_MODEL, FORKLIFT_FLEET_MODEL, SHOWROOM_FLEET_MODEL,
  fleetByAsset, fleetForCode, loadFleetGlb,
} from '../src/render/fleet-glb';
import { ASSET_MANIFEST, assetUrl, getAsset } from '../src/assets';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
// Supplier metadata fixtures are committed so CI can verify the supplied map without /tmp.
const PACKAGE = join(ROOT, 'tests/fixtures/fleet-v1.1');
const slots = JSON.parse(readFileSync(join(PACKAGE, 'slots.json'), 'utf8')) as Array<{ id: string; path: string; model: string; materials: number; primitives: number }>;
const fleet = JSON.parse(readFileSync(join(PACKAGE, 'fleet.json'), 'utf8')) as Array<{ id: string; file: string; triangles: number; bytes: number; clips: string[]; nodes: string[] }>;

afterEach(() => vi.unstubAllGlobals());

describe('Fleet v1.1 asset map', () => {
  it('covers all 23 supplied GLBs exactly once, with the 16 planned slots explicitly mapped', () => {
    const codes = Object.keys(FLEET_MODELS);
    expect(codes).toHaveLength(23);
    expect(new Set(codes).size).toBe(23);
    expect(new Set(Object.values(FLEET_MODELS).map((entry) => entry.assetId)).size).toBe(23);
    for (const slot of slots) {
      const entry = fleetByAsset(slot.id);
      expect(entry, slot.id).not.toBeNull();
      expect(entry!.code).toBe(slot.model);
      expect(entry!.assetId).toBe(slot.id);
      expect(entry!.triangles).toBe(fleet.find((row) => row.id === slot.model)!.triangles);
      expect(entry!.bytes).toBe(fleet.find((row) => row.id === slot.model)!.bytes);
    }
    // Same basename in two families must never be collapsed.
    expect(fleetForCode('FB18').assetId).toBe('model.flatbed.rigid18');
    expect(fleetForCode('BX18').assetId).toBe('model.vehicle.rigid18');
    expect(fleetForCode('AF44').assetId).toBe('model.flatbed.artic44');
    expect(fleetForCode('AB44').assetId).toBe('model.vehicle.artic44');
  });

  it('records all supplied triangle counts and byte sizes accurately', () => {
    for (const row of fleet) {
      const entry = fleetForCode(row.id as keyof typeof FLEET_MODELS);
      expect(entry.triangles, row.id).toBe(row.triangles);
      expect(entry.bytes, row.id).toBe(row.bytes);
      expect(entry.clips, row.id).toEqual(row.clips);
    }
  });

  it('maps the showroom fleet without substituting CS44/LC26 for curtain18/crane18', () => {
    expect(SHOWROOM_FLEET_MODEL).not.toHaveProperty('curtain18');
    expect(SHOWROOM_FLEET_MODEL).not.toHaveProperty('crane18');
    expect(SHOWROOM_FLEET_MODEL.curtainsider44).toBe('CS44');
    expect(SHOWROOM_FLEET_MODEL.crane26).toBe('LC26');
    expect(SHOWROOM_FLEET_MODEL.box26).toBe('BX26');
    expect(SHOWROOM_FLEET_MODEL.counterbalance).toBe('F25');
    expect(SHOWROOM_FLEET_MODEL['tele-9m']).toBe('T9');
    expect(SHOWROOM_FLEET_MODEL.box75).toBe('BX75');
  });

  it('maps every active gameplay family and keeps T9 out of Forklift Frenzy', () => {
    expect(Object.values(CAREER_FLEET_MODEL).sort()).toEqual(['AB44', 'BX18', 'BX75', 'LU35', 'PV35']);
    expect(Object.values(FLATBED_FLEET_MODEL).sort()).toEqual(['AF44', 'DS35', 'FB18', 'FB26', 'FB75', 'SF44']);
    expect(Object.values(FORKLIFT_FLEET_MODEL).sort()).toEqual(['E18', 'F25', 'H30', 'RT', 'T9']);
    // T9 is a proposed visual reference only for the generic telehandler slot, which
    // stays future/disabled in gameplay (see FORKLIFTS unlockLevel 99/future).
    expect(FORKLIFT_FLEET_MODEL.telehandler).toBe('T9');
    expect(Object.values(FORKLIFT_FLEET_MODEL).filter((code) => code !== 'T9')).toHaveLength(4);
  });

  it('promotes every supplied slot to a production manifest entry with a real file and matching size', () => {
    expect(ASSET_MANIFEST.manifestVersion).toBe(readFileSync(join(ROOT, 'VERSION'), 'utf8').trim());
    expect(ASSET_MANIFEST.targetGameVersion).toBe('2.2.0');
    expect(ASSET_MANIFEST.assets.filter((entry) => entry.kind === 'model')).toHaveLength(152);
    // Rubbish round: dustbin lorry, big wheeled bin and black bags.
    expect(ASSET_MANIFEST.assets.map(entry=>entry.id)).toEqual(expect.arrayContaining(['model.vehicle.dustbin-lorry','model.equipment.big-wheeled-bin','model.equipment.refuse-bags']));
    // Chair Clear-up: the stacking chair.
    expect(ASSET_MANIFEST.assets.map(entry=>entry.id)).toContain('model.equipment.seating-stacking-chair');
    expect(ASSET_MANIFEST.assets.map(entry=>entry.id)).toContain('model.equipment.seating-chair-stack-mover');
    // Terry, the first crew person with a real 3D body and face.
    expect(ASSET_MANIFEST.assets.map(entry=>entry.id)).toContain('model.crew.terry');
    // Maya, the stage manager, in the Living festival.
    expect(ASSET_MANIFEST.assets.map(entry=>entry.id)).toContain('model.crew.maya');
    // The rigger, who comes down the rope at the end of Truss and Hoists.
    expect(ASSET_MANIFEST.assets.map(entry=>entry.id)).toContain('model.crew.rigger');
    // Gloved hands for close-ups.
    expect(ASSET_MANIFEST.assets.map(entry=>entry.id)).toContain('model.equipment.work-gloves');
    // Living festival: three VIP vehicles and the litter set.
    expect(ASSET_MANIFEST.assets.map(entry=>entry.id)).toEqual(expect.arrayContaining(['model.vehicle.festival-vip-saloon','model.vehicle.festival-vip-limo','model.vehicle.festival-vip-minibus','model.equipment.festival-litter']));
    // Plant Drop, approved for isolated gameplay testing.
    expect(ASSET_MANIFEST.assets.map(entry=>entry.id)).toEqual(expect.arrayContaining(['model.vehicle.plant-lowloader-kit','model.vehicle.f25-gas-kit','model.equipment.plant-tie-strap','model.equipment.forklift-gas-cylinder','model.equipment.gas-cylinder-cage']));
    expect(ASSET_MANIFEST.assets.filter((entry) => entry.kind === 'model' && entry.category === 'equipment').map(entry=>entry.id)).toEqual(expect.arrayContaining(['model.equipment.mojo-transport-stillage','model.equipment.stage-hardware-tin','model.equipment.steelshield-panel-high','model.equipment.steelshield-panel-low','model.equipment.steelshield-pedestrian-gate','model.equipment.steelshield-vehicle-gate','model.equipment.steelshield-transport-stillage','model.equipment.pit-straight-1m','model.equipment.pit-dolly-loaded','model.equipment.pit-angle-5p63','model.equipment.queue-belt-chrome-red','model.equipment.cleaning-litter-bin','model.equipment.cleaning-wheelie-bin','model.equipment.cleaning-skip','model.equipment.cleaning-cart','model.equipment.cable-ramp-pallet']));
    expect(ASSET_MANIFEST.assets.filter((entry) => entry.status === 'planned')).toHaveLength(40);
    for (const slot of slots) {
      const entry = getAsset(slot.id as never);
      expect(entry.status, slot.id).toBe('production');
      expect(entry.version, slot.id).toBe('1.1.0');
      expect(entry.path, slot.id).toBe(slot.path.replace(/^public\//, ''));
      expect(entry.targetPath, slot.id).toBeUndefined();
      expect(existsSync(join(ROOT, 'public', entry.path!)), entry.path).toBe(true);
      expect(assetUrl(slot.id as never)).toBe(`/assets/${slot.path.replace(/^public\/assets\//, '')}?v=${ASSET_MANIFEST.manifestVersion}`);
    }
    for (const code of Object.keys(FLEET_MODELS) as Array<keyof typeof FLEET_MODELS>) {
      const entry = getAsset(FLEET_MODELS[code].assetId as never);
      expect(entry.status).toBe('production');
      expect(entry.version).toBe('1.1.0');
      const file = join(ROOT, 'public', entry.path!);
      expect(existsSync(file)).toBe(true);
      expect(readFileSync(file).byteLength).toBe(FLEET_MODELS[code].bytes);
    }
  });

  it('verifies the shipped GLB bytes against the supplied package SHA-256 fixtures', () => {
    const hash = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');
    const expected = JSON.parse(readFileSync(join(PACKAGE, 'sha256.json'), 'utf8')) as Record<string, string>;
    for (const row of fleet) {
      const entry = FleetEntry(row.id);
      expect(hash(join(ROOT, 'public', entry.path!)), row.id).toBe(expected[row.id]);
    }
    expect(fleet).toHaveLength(23);
  });

  it('keeps the remaining planned artwork inventory available for the next graphics delivery', () => {
    const planned = ASSET_MANIFEST.assets.filter((entry) => entry.status === 'planned');
    expect(planned.length).toBe(40);
    expect(planned.every((entry) => entry.targetPath && !entry.path && entry.version === '0.0.0')).toBe(true);
    // No vehicle model is still waiting for its supplied GLB.
    expect(planned.some((entry) => entry.kind === 'model')).toBe(false);
  });
});

function FleetEntry(code: string) {
  const entry = ASSET_MANIFEST.assets.find((candidate) => candidate.id === FLEET_MODELS[code as keyof typeof FLEET_MODELS].assetId);
  if (!entry) throw new Error(`missing ${code}`);
  return entry;
}

describe('FleetGlb loader (real GLB parse)', () => {
  function stubGlbFetch(): void {
    vi.stubGlobal('fetch', vi.fn(async (input: string | URL | Request) => {
      const raw = typeof input === 'string' ? input : input instanceof URL ? input.pathname : new URL(input.url).pathname;
      const clean = raw.split('?')[0];
      expect(clean.startsWith('/assets/models/')).toBe(true);
      const file = join(ROOT, 'public', clean.slice(1));
      if (!existsSync(file)) return new Response('missing', { status: 404 });
      return new Response(readFileSync(file), { status: 200, headers: { 'content-type': 'model/gltf-binary' } });
    }));
  }

  it('loads F25, FB18 and PV35 from the real packaged GLBs with exact node contracts', async () => {
    stubGlbFetch();
    const f25 = await loadFleetGlb('F25');
    expect(f25.stats.triangles).toBe(4776);
    expect(f25.stats.meshes).toBe(29);
    expect(f25.wheels.map((wheel) => wheel.tag).sort()).toEqual(['BackL', 'BackR', 'FrontL', 'FrontR']);
    for (const name of ['Steer_FrontL', 'Wheel_FrontL', 'MastTilt', 'SlideRails', 'Carriage', 'SideShift', 'Tines', 'ForkSocket', 'Beacon9']) expect(f25.node(name), name).not.toBeNull();
    expect(f25.paintMaterials.length).toBeGreaterThan(0);
    f25.dispose(); f25.dispose();

    const fb18 = await loadFleetGlb('FB18');
    expect(fb18.stats.triangles).toBe(5856);
    expect(fb18.node('Deck0')).not.toBeNull();
    expect(fb18.node('Steer_FrontL')).not.toBeNull();
    expect(fb18.node('Steer_Drive0L')).not.toBeNull();
    fb18.dispose();

    const pv35 = await loadFleetGlb('PV35');
    expect(pv35.stats.triangles).toBe(5636);
    for (const name of ['Roof', 'Deck0', 'Door-1', 'Door1', 'Slider1_0', 'Wall-1_0', 'Wall1_1', 'Steer_FrontL']) expect(pv35.node(name), name).not.toBeNull();
    expect(pv35.node('Roof')!.visible).toBe(true);
    pv35.dispose();
  }, 30000);

  it('recolours only the paint material, preserves vertex colours and supports wireframe', async () => {
    stubGlbFetch();
    const glb = await loadFleetGlb('F25');
    const paint = glb.paintMaterials[0];
    expect(paint.vertexColors).toBe(false);
    glb.setPaint('#a6ff4d');
    expect(paint.color.getHexString()).toBe('a6ff4d');
    const others = new Set<unknown>();
    glb.root.traverse((node) => {
      const mesh = node as unknown as { isMesh?: boolean; material?: { vertexColors?: boolean; wireframe?: boolean } };
      if (mesh.isMesh && mesh.material && mesh.material.vertexColors) others.add(mesh.material);
    });
    expect(others.size).toBeGreaterThan(0);
    glb.setWireframe(true);
    for (const material of others.values() as Iterable<{ wireframe?: boolean }>) expect(material.wireframe).toBe(true);
    glb.setWireframe(false);
    for (const material of others.values() as Iterable<{ wireframe?: boolean }>) expect(material.wireframe).toBe(false);
    glb.dispose();
  }, 30000);

  it('rejects a missing or corrupt GLB instead of returning a partial fleet model', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('no', { status: 404 })));
    await expect(loadFleetGlb('F25')).rejects.toThrow(/unavailable.*404/);
    vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array([1, 2, 3, 4]), { status: 200 })));
    await expect(loadFleetGlb('F25')).rejects.toThrow(/truncated|parse/i);
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CAREER_LEVELS } from '../src/game/levels/career';
import { EQUIPMENT, equipmentDef } from '../src/game/equipment';
import { COMPONENTS, requireComponent } from '../src/truss/components';
import { ConstructionEngine } from '../src/truss/engine';
import { KIT_CARGO_MODEL_IDS, KIT_COMPONENT_MODELS, KIT_COMPONENT_THUMBNAILS, KIT_MODEL_URLS } from '../src/truss/kit-bench';
import { pipeDrapeBayDesign, validateDesign } from '../src/truss/studio';
import * as THREE from 'three';
import { buildEquipmentModel, disposeEquipmentPrototypes } from '../src/render/equipment-models';

describe('Pipe & Drape Kit v2 — four parts and exact one-bay order', () => {
  it('adds four distinct parts with the manifest sockets, never aliasing support or Heras IDs', () => {
    const base = requireComponent('pipe-drape-base');
    const upright = requireComponent('pipe-drape-upright');
    const crossbar = requireComponent('pipe-drape-crossbar');
    const drape = requireComponent('pipe-drape-black');
    expect([base, upright, crossbar, drape].map((c) => c.id)).toEqual(['pipe-drape-base', 'pipe-drape-upright', 'pipe-drape-crossbar', 'pipe-drape-black']);
    expect(base).toMatchObject({ shape: 'pipe-drape-base', support: true });
    expect(base.ports).toEqual([{ id: 'socket-upright', pos: [0, 0, 0], dir: [0, 1, 0], kind: 'pipe-drape-base', gender: 'female' }]);
    expect(upright.ports.map((p) => [p.id, p.pos, p.dir, p.kind])).toEqual([
      ['socket-base', [0, 0, 0], [0, -1, 0], 'pipe-drape-base'],
      ['socket-crossbar', [0, 4, 0], [1, 0, 0], 'pipe-drape-crossbar'],
    ]);
    expect(crossbar.ports.map((p) => [p.id, p.pos, p.dir])).toEqual([
      ['socket-left', [-2, 0, 0], [1, 0, 0]],
      ['socket-right', [2, 0, 0], [-1, 0, 0]],
      ['socket-drape', [0, 0, 0], [0, -1, 0]],
    ]);
    expect(drape.ports).toHaveLength(1);
    expect(drape.ports[0].kind).toBe('pipe-drape-hang');
    // The drape has no box / truss socket of any kind, so it cannot attach to the rig frame.
    expect(drape.ports.every((p) => !['box', 'tri', 'ladder', 'mount', 'universal'].includes(p.kind))).toBe(true);
    expect(requireComponent('box-2').ports.every((p) => p.kind !== 'pipe-drape-hang')).toBe(true);
    expect(base.id).not.toBe('base-plate');
    expect(base.id).not.toBe('fence_foot');
    expect(COMPONENTS.some((c) => c.id === 'fence_foot' || c.id === 'heras_fence')).toBe(false);
    expect(COMPONENTS.filter((c) => c.paletteGroup === 'drape')).toHaveLength(4);
  });

  it('builds the bay only in the order base, base, upright, upright, crossbar, drape', () => {
    const d = pipeDrapeBayDesign([], 0);
    expect(d.pieces.map((p) => p.componentId)).toEqual([
      'pipe-drape-base', 'pipe-drape-base', 'pipe-drape-upright', 'pipe-drape-upright', 'pipe-drape-crossbar', 'pipe-drape-black',
    ]);
    expect(d.pieces.slice(0, 2).map((p) => p.anchor[0])).toEqual([10, 14]);
    const v = validateDesign(d);
    expect(v.ok, v.errors.join('; ')).toBe(true);
    expect(v.summary.stock).toEqual({ 'pipe-drape-base': 2, 'pipe-drape-upright': 2, 'pipe-drape-crossbar': 1, 'pipe-drape-black': 1 });
    const engine = new ConstructionEngine({ grid: d.grid });
    for (const piece of d.pieces) expect(engine.place(piece).ok, JSON.stringify(piece)).toBe(true);

    const noUprights = new ConstructionEngine({ grid: d.grid });
    expect(noUprights.place(d.pieces[0]!).ok).toBe(true);
    expect(noUprights.place(d.pieces[1]!).ok).toBe(true);
    expect(noUprights.place(d.pieces[4]!).ok).toBe(false);
    const bareUpright = new ConstructionEngine({ grid: d.grid });
    expect(bareUpright.place(d.pieces[2]!).ok).toBe(false);
    const noCrossbar = new ConstructionEngine({ grid: d.grid });
    for (const i of [0, 1, 2, 3]) expect(noCrossbar.place(d.pieces[i]!).ok).toBe(true);
    expect(noCrossbar.place(d.pieces[5]!).ok).toBe(false);
  });

  it('packs exactly one bay into exactly three cargo carriers, metadata only', () => {
    const ids = ['cargo-pipe-drape-pole-case', 'cargo-pipe-drape-bag', 'cargo-pipe-drape-base-trolley'];
    const carriers = ids.map((id) => equipmentDef(id));
    expect(carriers.map((c) => c.id)).toEqual(ids);
    const bag = new Map<string, number>();
    for (const carrier of carriers) {
      expect(carrier.catalogOnly).toBe(true);
      expect(carrier.unlockAt).toBe(101);
      expect(carrier.blueprintKit).toBeUndefined();
      for (const part of carrier.blueprintContents ?? []) bag.set(part.componentId, (bag.get(part.componentId) ?? 0) + part.count);
    }
    expect(Object.fromEntries(bag)).toEqual({ 'pipe-drape-upright': 2, 'pipe-drape-crossbar': 1, 'pipe-drape-black': 1, 'pipe-drape-base': 2 });
    expect(equipmentDef('cargo-pipe-drape-pole-case').blueprintContents).toEqual([{ componentId: 'pipe-drape-upright', count: 2 }, { componentId: 'pipe-drape-crossbar', count: 1 }]);
    expect(equipmentDef('cargo-pipe-drape-bag').blueprintContents).toEqual([{ componentId: 'pipe-drape-black', count: 1 }]);
    expect(equipmentDef('cargo-pipe-drape-base-trolley').blueprintContents).toEqual([{ componentId: 'pipe-drape-base', count: 2 }]);
    expect(carriers.map((c) => c.dims)).toEqual([[5, 1, 1], [2, 1, 1], [2, 2, 2]]);
    expect(ids.every((id) => !CAREER_LEVELS.some((level) => level.manifest.some((line) => line.typeId === id)))).toBe(true);
    expect(EQUIPMENT).toHaveLength(119);
  });

  it('keeps the old pipe_drape bundle and both Heras cargo items unchanged and distinct', () => {
    const legacy = equipmentDef('pipe_drape');
    expect(legacy).toMatchObject({ name: 'Pipe & Drape Bundle', dims: [3, 2, 1], weightKg: 24, category: 'rigging', unlockAt: 14 });
    expect(legacy.catalogOnly).toBeUndefined();
    expect(legacy.blueprintContents).toBeUndefined();
    expect(equipmentDef('heras_fence')).toMatchObject({ name: 'Heras Fence Panel', dims: [4, 3, 1], weightKg: 15, unlockAt: 36 });
    expect(equipmentDef('fence_foot')).toMatchObject({ name: 'Heras Fence Foot', dims: [2, 1, 1], weightKg: 10, unlockAt: 38 });
    expect(equipmentDef('fence_foot').blueprintContents).toBeUndefined();
    expect(equipmentDef('heras_fence').blueprintContents).toBeUndefined();
  });

  it('ships all seven exact model + thumbnail pairs and keeps drape models on their supplied pivots', () => {
    for (const id of ['pipe-drape-base', 'pipe-drape-upright', 'pipe-drape-crossbar', 'pipe-drape-black']) {
      expect(KIT_COMPONENT_MODELS[id], id).toBe(id);
      expect(KIT_COMPONENT_THUMBNAILS[id], id).toContain(`${id}.webp`);
      expect(readFileSync(new URL(`../public/assets/blueprint-kit/models/${id}.glb`, import.meta.url)).byteLength).toBeGreaterThan(20000);
      expect(readFileSync(new URL(`../public/assets/blueprint-kit/images/${id}.png`, import.meta.url)).byteLength).toBeGreaterThan(8000);
    }
    for (const id of KIT_CARGO_MODEL_IDS.filter((id) => id.startsWith('cargo-pipe-drape-'))) {
      expect(KIT_MODEL_URLS[id], id).toContain(`${id}.glb`);
      expect(readFileSync(new URL(`../public/assets/blueprint-kit/models/${id}.glb`, import.meta.url)).byteLength).toBeGreaterThan(700000);
      expect(readFileSync(new URL(`../src/render/equipment-thumbs/${id}.png`, import.meta.url)).byteLength).toBeGreaterThan(5000);
    }
    expect(KIT_CARGO_MODEL_IDS.filter((id) => id.startsWith('cargo-pipe-drape-'))).toHaveLength(3);
    const manifest = JSON.parse(readFileSync(new URL('../docs/handover-pipe-drape-kit/blueprint/manifest.json', import.meta.url), 'utf8')) as { models: Record<string, { sockets: Record<string, number[]> }> };
    expect(manifest.models['pipe-drape-upright'].sockets.socket_crossbar).toEqual([0, 2, 0]);
    expect(manifest.models['pipe-drape-crossbar'].sockets.socket_left).toEqual([-1, 0, 0]);
  });
});

describe('Pipe & Drape v2 — cargo GLB wiring', () => {
  it('switches to the supplied GLB, centred and bounded by the nominal cargo cells', () => {
    const id = 'cargo-pipe-drape-pole-case';
    const template = new THREE.Group();
    template.name = 'kit:' + id;
    template.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()));
    (globalThis as any).__loadoutKitModels = new Map([[id, template]]);
    const fromKit = buildEquipmentModel(id);
    expect(fromKit.name).toBe('equipment-' + id);
    const bounds=new THREE.Box3().setFromObject(fromKit);
    const size=bounds.getSize(new THREE.Vector3()),centre=bounds.getCenter(new THREE.Vector3());
    expect(size.x).toBeLessThanOrEqual(equipmentDef(id).dims[0]);
    expect(size.y).toBeLessThanOrEqual(equipmentDef(id).dims[1]);
    expect(size.z).toBeLessThanOrEqual(equipmentDef(id).dims[2]);
    expect(centre.length()).toBeCloseTo(0);
    expect(fromKit.children[0].name).toBe('kit:'+id);
    expect(fromKit.children).toHaveLength(1);
    delete (globalThis as any).__loadoutKitModels;
    disposeEquipmentPrototypes();
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { equipmentDef, EQUIPMENT } from '../src/game/equipment';
import { CAREER_LEVELS } from '../src/game/levels/career';
import { getComponent, requireComponent } from '../src/truss/components';
import { ConstructionEngine } from '../src/truss/engine';
import { KIT_BENCH_ITEMS, KIT_COMPONENT_MODELS, KIT_COMPONENT_THUMBNAILS } from '../src/truss/kit-bench';
import { POWER_ON_DEMO_PROPS, POWER_ON_DEMO_REAL_PIECES, POWER_ON_DEMO_STEPS } from '../src/truss/power-on-demo';
import { validateStructure } from '../src/truss/placement';
import { importDesignJson, ledWallStarterDesign, validateDesign } from '../src/truss/studio';

const json = (name: string) => JSON.parse(readFileSync(new URL(`../docs/handover-3d-kit/${name}`, import.meta.url), 'utf8'));
const GRID = { width: 30, depth: 20, height: 14 };

describe('3D-kit handover: existing Blueprint kit, new bench models and dolly', () => {
  it('keeps the 17 legacy IDs and existing deck / leg definitions unchanged', () => {
    for (const id of [
      'box-corner-2way', 'box-corner-3way', 'box-tee', 'box-cross', 'box-curve-90', 'light-beam', 'led-panel',
      'tri-corner-2way', 'tri-corner-3way', 'tri-tee', 'tri-cross', 'tri-curve-90',
      'ladder-corner-2way', 'ladder-corner-3way', 'ladder-tee', 'ladder-cross', 'ladder-curve-90',
    ]) expect(getComponent(id), id).toBeTruthy();
    expect(requireComponent('led-panel').occupancy).toEqual({ kind: 'led', width: 4, height: 2 });
    expect(requireComponent('light-deck-4x4')).toMatchObject({ shape: 'deck', occupancy: { kind: 'block', width: 2, depth: 2 } });
    expect(requireComponent('stage-leg-low')).toMatchObject({ shape: 'stage-leg', occupancy: { kind: 'ground' } });
    expect(requireComponent('light-deck-4x4').cosmetic).toBeUndefined();
    expect(requireComponent('stage-leg-low').cosmetic).toBeUndefined();
  });

  it('adds the five handover bench pieces as cosmetic, socketless set dressing with thumbnails', () => {
    for (const id of ['low-deck-top', 'short-deck-leg', 'boom-mic-stand', 'mojo-front-barrier', 'stage-hazer']) {
      const comp = requireComponent(id);
      expect(comp.cosmetic, id).toBe(true);
      expect(comp.ports, id).toEqual([]);
      expect(comp.category, id).toBe('dressing');
      expect(KIT_COMPONENT_THUMBNAILS[id], id).toBeTruthy();
      expect(KIT_COMPONENT_MODELS[id], id).toBeTruthy();
    }
    expect(KIT_COMPONENT_MODELS['base-plate']).toBe('base-plate');
    expect(KIT_COMPONENT_THUMBNAILS['box-corner-2way']).toBeTruthy();
    expect(KIT_COMPONENT_THUMBNAILS['box-corner-3way']).toBeTruthy();
    expect(KIT_BENCH_ITEMS.filter((item) => item.status === 'new')).toHaveLength(11);
    expect(KIT_BENCH_ITEMS.some((item) => item.id === 'assembled' && item.status === 'reference')).toBe(true);

    // Cosmetic props place freely and never add a structural / inventory rule.
    const engine = new ConstructionEngine({ grid: GRID });
    expect(engine.place({ componentId: 'stage-hazer', anchor: [15, 0, 12], orientation: 0 }).ok).toBe(true);
    const onlyProp = validateStructure([{ componentId: 'stage-hazer', anchor: [15, 0, 12], orientation: 0 }], GRID);
    expect(onlyProp.issues.some((issue) => /grounded support/i.test(issue.message))).toBe(false);
    const withHazer = validateDesign({ ...ledWallStarterDesign([], 0), pieces: [...ledWallStarterDesign([], 0).pieces, { componentId: 'stage-hazer', anchor: [15, 0, 12], orientation: 0 }] });
    expect(withHazer.ok, withHazer.errors.join('; ')).toBe(true);
  });

  it('keeps the eight-cabinet starter centred with both base plates before either upright', () => {
    const design = ledWallStarterDesign([], 0);
    const bases = design.pieces.filter((piece) => piece.componentId === 'base-plate');
    const uprights = design.pieces.filter((piece) => piece.componentId === 'box-2');
    expect(bases).toHaveLength(2);
    expect(design.pieces.slice(0, 2).map((piece) => piece.componentId)).toEqual(['base-plate', 'base-plate']);
    const lastBase = Math.max(...bases.map((piece) => design.pieces.indexOf(piece)));
    const firstUpright = Math.min(...uprights.map((piece) => design.pieces.indexOf(piece)));
    expect(lastBase).toBeLessThan(firstUpright);
    const wall = design.pieces.filter((piece) => piece.componentId === 'led-cabinet-500');
    expect(wall).toHaveLength(8);
    const wallStarts = wall.map((piece) => piece.anchor[0]);
    expect(Math.min(...wallStarts) + Math.max(...wallStarts) + 1).toBe(Math.min(...bases.map((p) => p.anchor[0])) + Math.max(...bases.map((p) => p.anchor[0])));
    expect(validateDesign(design).ok).toBe(true);
    const engine = new ConstructionEngine({ grid: design.grid });
    for (const piece of design.pieces) expect(engine.place(piece).ok, `${piece.componentId}@${piece.anchor}`).toBe(true);
  });

  it('imports and validates both supplied handover designs with all original IDs', () => {
    for (const file of ['power-on-demo-blueprint.json', 'led-wall-and-pa-blueprint.json']) {
      const raw = json(file);
      const result = importDesignJson(JSON.stringify(raw));
      expect(result.ok, `${file}: ${result.ok ? '' : result.errors.join('; ')}`).toBe(true);
      if (!result.ok) continue;
      expect(result.value.pieces).toHaveLength(raw.pieces.length);
      expect(validateDesign(result.value).ok).toBe(true);
      for (const piece of raw.pieces) expect(getComponent(piece.componentId), piece.componentId).toBeTruthy();
      expect(result.value.pieces.some((piece) => piece.componentId === 'led-panel')).toBe(false);
    }
    expect(json('power-on-demo-blueprint.json').pieces).toHaveLength(18);
    expect(json('led-wall-and-pa-blueprint.json').pieces).toHaveLength(22);
  });

  it('replays 32 clip cues: two base plates first, 22 real placements, eight separate panels and ten loose props', () => {
    expect(POWER_ON_DEMO_STEPS).toHaveLength(32);
    expect(POWER_ON_DEMO_REAL_PIECES).toHaveLength(22);
    expect(POWER_ON_DEMO_PROPS).toHaveLength(10);
    expect(POWER_ON_DEMO_STEPS[0]).toMatchObject({ label: 'BASE PLATE 1/2', group: 'BUILD THE FRAME' });
    expect(POWER_ON_DEMO_STEPS[1]).toMatchObject({ label: 'BASE PLATE 2/2' });
    expect(POWER_ON_DEMO_STEPS[2].label).toMatch(/^UPRIGHT 1\/2$/);
    expect(POWER_ON_DEMO_STEPS.every((step, i) => i === 0 || step.at >= POWER_ON_DEMO_STEPS[i - 1].at)).toBe(true);
    expect(POWER_ON_DEMO_STEPS[21].piece).toBeTruthy();
    expect(POWER_ON_DEMO_STEPS[22].piece).toBeUndefined();
    expect(POWER_ON_DEMO_STEPS[22].prop).toBeTruthy();
    expect(POWER_ON_DEMO_STEPS.filter((step) => step.kind === 'led-cabinet-500').map((step) => step.piece?.anchor.join(',')).length).toBe(8);
    const leds = POWER_ON_DEMO_REAL_PIECES.filter((piece) => piece.componentId === 'led-cabinet-500');
    expect(new Set(leds.map((piece) => `${piece.anchor.join(',')}#${piece.orientation}`)).size).toBe(8);
    const engine = new ConstructionEngine({ grid: GRID });
    for (const step of POWER_ON_DEMO_STEPS.slice(0, 22)) {
      expect(step.piece, `beat ${step.index}`).toBeTruthy();
      expect(engine.place(step.piece!).ok, `beat ${step.index} ${step.kind}`).toBe(true);
    }
    expect(validateStructure([...POWER_ON_DEMO_REAL_PIECES], GRID).ok).toBe(true);
  });

  it('treats the loaded four-plate dolly as one catalog-only truck item and the loose plate as base-plate', () => {
    expect(EQUIPMENT).toHaveLength(107);
    const dolly = equipmentDef('base_plate_dolly');
    expect(dolly.name).toContain('Base Plate Dolly');
    expect(dolly.catalogOnly).toBe(true);
    expect(dolly.unlockAt).toBe(101);
    expect(dolly.blueprintKit).toEqual({ componentId: 'base-plate', count: 4 });
    expect(dolly.topLoadKg).toBe(0);
    expect(EQUIPMENT.filter((item) => item.blueprintKit).map((item) => item.id)).toEqual(['led_dolly', 'base_plate_dolly']);
    expect(CAREER_LEVELS.some((level) => level.manifest.some((entry) => entry.typeId === 'base_plate_dolly'))).toBe(false);
    expect(requireComponent('base-plate').occupancy).toEqual({ kind: 'ground' });

    // The supplied GLB names its four plates individually for the one-item load.
    const glb = readFileSync(new URL('../public/assets/blueprint-kit/models/base-plate-dolly.glb', import.meta.url));
    const jsonChunkStart = 20;
    const jsonLength = glb.readUInt32LE(12);
    const parsed = JSON.parse(glb.subarray(jsonChunkStart, jsonChunkStart + jsonLength).toString('utf8')) as { nodes: Array<{ name?: string }> };
    for (let i = 1; i <= 4; i += 1) expect(parsed.nodes.some((node) => node.name === `Removable_base_plate_${i}`)).toBe(true);
  });

  it('ships the five handed-over spot effects and the approved LED wall artwork', () => {
    for (const file of ['base-plate-clang.wav', 'truss-snap.wav', 'led-panel-snap.wav', 'hazer-puff.wav', 'rig-power-on.wav']) {
      expect(readFileSync(new URL(`../public/assets/blueprint-kit/audio/${file}`, import.meta.url)).byteLength).toBeGreaterThan(1000);
    }
    expect(readFileSync(new URL('../public/assets/blueprint-kit/images/cockney-entertainment-led-wall.png', import.meta.url)).byteLength).toBeGreaterThan(100000);
  });
});

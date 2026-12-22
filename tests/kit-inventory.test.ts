import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { equipmentDef, EQUIPMENT } from '../src/game/equipment';
import { CAREER_LEVELS } from '../src/game/levels/career';
import { getComponent, requireComponent } from '../src/truss/components';
import { ConstructionEngine } from '../src/truss/engine';
import { LEVELS } from '../src/truss/levels';
import { normalizedPieces, validateStructure } from '../src/truss/placement';
import { designFromLevel, LED_WALL_CABINET_COUNT, ledWallStarterDesign, starterDesign, validateDesign } from '../src/truss/studio';

const inventory = JSON.parse(readFileSync(new URL('../docs/COMBINED-KIT-INVENTORY.json', import.meta.url), 'utf8'));
const enabledNewBlueprintIds = [
  'light-moving-wash', 'light-moving-profile', 'light-led-batten', 'light-audience-blinder',
  'rig-chain-motor',
  'pa-flying-frame', 'pa-flown-array-box', 'pa-ground-sub', 'pa-front-fill', 'pa-stack-adapter',
  'led-cabinet-500', 'led-cabinet-1000',
  'steel-deck-8x4', 'light-deck-4x4', 'stage-leg-low', 'stage-steps', 'stage-handrail',
];

describe('Combined Kit Inventory — checklist and legacy IDs', () => {
  it('accounts for every supplied entry and keeps all 17 existing Blueprint IDs', () => {
    expect(inventory.counts).toMatchObject({ pieces: 36, assemblies: 1, helpers: 3, matches: 17, newDefinitions: 20 });
    expect(inventory.entries).toHaveLength(40);
    const matches = inventory.entries.filter((entry: any) => entry.existingBlueprintId);
    expect(matches).toHaveLength(17);
    for (const entry of matches) {
      expect(getComponent(entry.existingBlueprintId), entry.id).toBeTruthy();
    }
    expect(getComponent('led-panel')?.occupancy).toEqual({ kind: 'led', width: 4, height: 2 });
    for (const helper of inventory.entries.filter((entry: any) => entry.role === 'helper')) {
      expect(getComponent(helper.id), `${helper.id} is offline bench only`).toBeUndefined();
    }
  });

  it('adds all reviewed Blueprint definitions', () => {
    const candidates = inventory.entries.filter((entry: any) => entry.inventoryArea === 'Blueprint inventory' && entry.inventoryAction === 'review-new-definition');
    expect(candidates).toHaveLength(17);
    const enabled = candidates.filter((entry: any) => getComponent(entry.id)).map((entry: any) => entry.id).sort();
    expect(enabled).toEqual([...enabledNewBlueprintIds].sort());
    expect(enabled).toHaveLength(17);

    for (const id of enabledNewBlueprintIds) {
      const comp = requireComponent(id);
      expect(comp.orientationMode, id).toMatch(/fixed|yaw/);
      for (const port of comp.ports) {
        expect(port.pos.every((n) => Number.isInteger(n)), `${id} ${port.id}`).toBe(true);
      }
    }
    expect(requireComponent('led-cabinet-500').ports.some((port) => port.kind === 'led-edge')).toBe(true);
    expect(requireComponent('led-cabinet-1000').ports.some((port) => port.kind === 'led-edge')).toBe(true);
  });

  it('keeps the legacy starter and legacy LED-panel blueprint saves valid', () => {
    expect(validateDesign(starterDesign([], 0)).ok).toBe(true);
    const legacyLedLevel = LEVELS.find((level) => level.pieces.some((piece) => piece.componentId === 'led-panel'))!;
    expect(legacyLedLevel).toBeTruthy();
    const oldDesign = designFromLevel(legacyLedLevel, [], 1);
    expect(oldDesign.pieces.some((piece) => piece.componentId === 'led-panel')).toBe(true);
    expect(validateDesign(oldDesign).ok).toBe(true);
    expect(validateDesign(oldDesign).errors).toEqual([]);
  });
});

describe('Combined Kit Inventory — real LED wall and stage rules', () => {
  it('builds a 2 × 1 m wall from exactly eight led-cabinet-500 units and passes every placement rule in order', () => {
    expect(LED_WALL_CABINET_COUNT).toBe(8);
    const design = ledWallStarterDesign([], 0);
    const wall = design.pieces.filter((piece) => piece.componentId === 'led-cabinet-500');
    expect(wall).toHaveLength(8);
    const legs = design.pieces.filter((piece) => piece.componentId === 'base-plate').map(piece => piece.anchor[0]);
    const wallStarts = wall.map(piece => piece.anchor[0]);
    expect(Math.min(...wallStarts) + Math.max(...wallStarts) + 1).toBe(Math.min(...legs) + Math.max(...legs));
    expect(design.pieces.some((piece) => piece.componentId === 'led-panel')).toBe(false);
    const validation = validateDesign(design);
    expect(validation.errors).toEqual([]);
    expect(validation.ok).toBe(true);
    expect(validation.summary.leds).toBe(8);
    expect(validateStructure(design.pieces, design.grid).report.leds).toBe(8);

    const engine = new ConstructionEngine({ grid: design.grid });
    for (const piece of design.pieces) {
      expect(engine.check(piece).ok, `${piece.componentId}@${piece.anchor}`).toBe(true);
      expect(engine.place(piece).ok).toBe(true);
    }
  });

  it('keeps deck panels and stage legs as separate pieces and enforces all four deck sockets', () => {
    const grid = { width: 14, depth: 10, height: 8 };
    const r = (componentId: string, anchor: [number, number, number], orientation = 0) => ({ componentId, anchor, orientation });
    const bare = validateStructure(normalizedPieces([r('steel-deck-8x4', [2, 1, 2])]), grid);
    expect(bare.ok).toBe(false);
    expect(bare.issues.some((issue) => /stage leg/i.test(issue.message))).toBe(true);

    const legs = [r('stage-leg-low', [2, 0, 2]), r('stage-leg-low', [5, 0, 2]), r('stage-leg-low', [2, 0, 3]), r('stage-leg-low', [5, 0, 3])];
    const staged = validateStructure(normalizedPieces([...legs, r('steel-deck-8x4', [2, 1, 2])]), grid);
    expect(staged.issues).toEqual([]);
    expect(staged.ok).toBe(true);
    const oneLeg = validateStructure(normalizedPieces([legs[0], r('steel-deck-8x4', [2, 1, 2])]), grid);
    expect(oneLeg.ok).toBe(false);
    expect(oneLeg.issues.filter((issue) => /stage leg/i.test(issue.message)).length).toBeGreaterThan(0);

    const railed = validateStructure(normalizedPieces([...legs, r('steel-deck-8x4', [2, 1, 2]), r('stage-handrail', [2, 1, 2])]), grid);
    expect(railed.issues).toEqual([]);
    expect(railed.ok).toBe(true);
  });
});

describe('Combined Kit Inventory — truck inventory', () => {
  it('keeps cable trunk, touring rack and LED dolly in truck stock without adding a cargo duplicate', () => {
    expect(equipmentDef('cable_trunk').name).toBe('Cable Trunk');
    expect(equipmentDef('touring_rack').name).toBe('Touring Rack on Castors');
    const dolly = equipmentDef('led_dolly');
    expect(dolly.name).toBe('LED Panel Dolly');
    expect(dolly.blueprintKit).toEqual({ componentId: 'led-cabinet-500', count: 8 });
    expect(EQUIPMENT.filter((item) => item.blueprintKit).map((item) => item.id)).toEqual(['led_dolly', 'base_plate_dolly']);
    expect(EQUIPMENT.some((item) => item.id === 'led-panel')).toBe(false);
    expect(EQUIPMENT.some((item) => item.id === 'cable-trunk')).toBe(false);
    expect(equipmentDef('touring_rack').unlockAt).toBe(101);
    expect(dolly.unlockAt).toBe(101);
    expect(CAREER_LEVELS.some((level) => level.manifest.some((entry) => entry.typeId === 'led_dolly' || entry.typeId === 'touring_rack'))).toBe(false);
  });
});

import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EQUIPMENT, equipmentDef } from '../src/game/equipment';
import { getComponent, requireComponent } from '../src/truss/components';
import { HANDOVER_EQUIPMENT_THUMBNAILS, HANDOVER_NEW_BLUEPRINT_IDS, HANDOVER_NEW_CARGO_IDS } from '../src/truss/equipment-handover';
import { KIT_CARGO_MODEL_IDS, KIT_COMPONENT_MODELS, KIT_COMPONENT_THUMBNAILS, KIT_MODEL_URLS } from '../src/truss/kit-bench';

describe('Equipment & Truss Handover — art, catalogue-only show pieces and approved cargo', () => {
  it('links every one of the 81 supplied thumbnail IDs and all 15 new show-kit parts to exact art files', () => {
    expect(Object.keys(HANDOVER_EQUIPMENT_THUMBNAILS)).toHaveLength(81);
    for (const [id, url] of Object.entries(HANDOVER_EQUIPMENT_THUMBNAILS)) {
      expect(url, id).toContain(`images/${id}.webp`);
      expect(existsSync(new URL(`../public/assets/blueprint-kit/images/${id}.webp`, import.meta.url)), id).toBe(true);
      expect(KIT_COMPONENT_THUMBNAILS[id], id).toBe(url);
      if (getComponent(id)) expect(KIT_COMPONENT_MODELS[id] ?? 'expected component model', id).toBeTruthy();
    }
    expect(HANDOVER_NEW_BLUEPRINT_IDS).toHaveLength(15);
    for (const id of HANDOVER_NEW_BLUEPRINT_IDS) {
      const comp = requireComponent(id);
      expect(comp.cosmetic, id).toBe(true);
      expect(comp.ports, id).toEqual([]);
      expect(comp.paletteGroup).toBe('showkit');
      expect(KIT_MODEL_URLS[id as keyof typeof KIT_MODEL_URLS], id).toContain(`models/${id}.glb`);
      expect(KIT_COMPONENT_MODELS[id], id).toBe(id);
      expect(readFileSync(new URL(`../public/assets/blueprint-kit/models/${id}.glb`, import.meta.url)).byteLength, id).toBeGreaterThan(10000);
    }
    for (const id of ['box-0.5','box-1','box-1.5','box-2','box-2.5','box-3','box-4','tri-0.5','tri-1','tri-1.5','tri-2','tri-2.5','tri-3','tri-4','ladder-0.5','ladder-1','ladder-1.5','ladder-2','ladder-2.5','ladder-3','ladder-4','box-tee','box-cross','box-curve-90','tri-corner-2way','tri-corner-3way','tri-tee','tri-cross','tri-curve-90','ladder-corner-2way','ladder-corner-3way','ladder-tee','ladder-cross','ladder-curve-90']) {
      expect(requireComponent(id).ports.length).toBeGreaterThan(0);
      expect(KIT_COMPONENT_THUMBNAILS[id], id).toContain(`images/${id}.webp`);
    }
    expect(requireComponent('light-par').cosmetic).toBeUndefined();
    expect(requireComponent('light-par').ports.length).toBeGreaterThan(0);
  });

  it('adds the six approved new cargo carriers without duplicating old IDs or shipping the Met draft', () => {
    expect(HANDOVER_NEW_CARGO_IDS).toHaveLength(6);
    for (const id of HANDOVER_NEW_CARGO_IDS) {
      const def = equipmentDef(id);
      expect(def.catalogOnly, id).toBe(true);
      expect(def.unlockAt, id).toBe(101);
      expect(KIT_CARGO_MODEL_IDS, id).toContain(id);
      expect(KIT_MODEL_URLS[id as keyof typeof KIT_MODEL_URLS], id).toContain(`models/${id}.glb`);
      expect(readFileSync(new URL(`../public/assets/blueprint-kit/models/${id}.glb`, import.meta.url)).byteLength, id).toBeGreaterThan(10000);
      expect(readFileSync(new URL(`../src/render/equipment-thumbs/${id}.png`, import.meta.url)).byteLength, id).toBeGreaterThan(3000);
    }
    expect(EQUIPMENT).toHaveLength(119);
    expect(equipmentDef('pedestrian_barrier').name).toBe('Pedestrian Barrier');
    expect(equipmentDef('heras_fence').dims).toEqual([4, 3, 1]);
    expect(equipmentDef('fence_foot').dims).toEqual([2, 1, 1]);
    expect(getComponent('met-barrier')).toBeUndefined();
    expect(getComponent('met-barrier-stillage')).toBeUndefined();
    expect(EQUIPMENT.some((e) => e.id === 'met-barrier' || e.id === 'met-barrier-stillage')).toBe(false);
    expect(getComponent('dj-cdj-player')).toBeTruthy();
  });
});

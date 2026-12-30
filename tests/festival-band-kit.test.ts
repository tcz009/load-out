import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EQUIPMENT, equipmentDef } from '../src/game/equipment';
import { requireComponent } from '../src/truss/components';
import { FESTIVAL_BLUEPRINTS, FESTIVAL_MODEL_URLS, FESTIVAL_THUMBNAILS, FESTIVAL_TRANSPORT } from '../src/festival/festival-kit';
import { KIT_COMPONENT_MODELS, KIT_COMPONENT_THUMBNAILS, KIT_MODEL_URLS } from '../src/truss/kit-bench';

describe('Festival & Band Complete Handover — catalogue and stock', () => {
  it('registers 101 separate Blueprint display pieces with exact thumbs and GLBs, no references', () => {
    expect(FESTIVAL_BLUEPRINTS).toHaveLength(101);
    expect(FESTIVAL_TRANSPORT).toHaveLength(33);
    expect(Object.keys(FESTIVAL_THUMBNAILS)).toHaveLength(160); // original 130 plus medical/security, entrance/fairground, touring transport and four cleaning props
    expect(Object.keys(FESTIVAL_MODEL_URLS)).toHaveLength(160);
    for (const p of FESTIVAL_BLUEPRINTS) {
      expect(requireComponent(p.id).cosmetic, p.id).toBe(true);
      expect(KIT_COMPONENT_THUMBNAILS[p.id], p.id).toContain(`festival-kit/images/${p.id}.webp`);
      expect(KIT_COMPONENT_MODELS[p.id], p.id).toBe(p.id);
      expect(existsSync(new URL(`../public/assets/festival-kit/images/${p.id}.png`, import.meta.url)), p.id).toBe(true);
      expect(readFileSync(new URL(`../public/assets/festival-kit/models/${p.id}.glb`, import.meta.url)).byteLength, p.id).toBeGreaterThan(1000);
    }
    // Reference-only items with these IDs must not become new stock.
    expect(() => requireComponent('band-boom-mic')).toThrow();
    expect(() => requireComponent('band-drumkit')).toThrow();
  });
  it('registers 33 carriers including the original timber pallet with metadata-only contents and leaves references out of equipment', () => {
    expect(EQUIPMENT).toHaveLength(119);
    for (const t of FESTIVAL_TRANSPORT) {
      const eq = equipmentDef(t.id);
      expect(!!eq.catalogOnly, t.id).toBe(t.id!=='pallet');
      expect(eq.blueprintContents ?? [], t.id).toEqual(t.contents.map((c) => ({ componentId: c.componentId, count: c.count })));
      expect(existsSync(new URL(`../public/assets/festival-kit/models/${t.id}.glb`, import.meta.url)), t.id).toBe(true);
      expect(existsSync(new URL((t.id==='cable-ramp-pallet'||t.id.startsWith('pallet'))?`../public/assets/festival-kit/images/${t.id}.png`:`../src/render/equipment-thumbs/${t.id}.png`, import.meta.url)), t.id).toBe(true);
    }
    expect(EQUIPMENT.some((e) => e.id === 'band-drumkit' || e.id === 'band-boom-mic' || e.id === 'festival-big-top')).toBe(false);
    expect(KIT_MODEL_URLS['base-plate']).toBeTruthy();
  });
});

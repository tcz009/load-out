import { describe, expect, it } from 'vitest';
import { SHOWROOM_VEHICLES } from '../src/showroom/vehicle-catalog';
import { LEVELS } from '../src/truss/levels';
import { V2_META } from '../src/v2-meta';

describe('v2 Home counts', () => {
  it('stay in sync with the real Truss Master and Vehicle Showroom catalogs', () => {
    expect(V2_META.trussLevels).toBe(LEVELS.length);
    expect(V2_META.showroomVehicles).toBe(SHOWROOM_VEHICLES.length);
  });
});

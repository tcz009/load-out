import {expect,test} from 'vitest';
import {FORKLIFT_LEVELS,forkliftSpec} from '../src/forklift/forklift-data';
import {surfaceAt,surfaceGrip,TERRAIN_BANDS} from '../src/forklift/terrain';
test('rough terrain has a meaningful slower muddy route with a faster marked trackway',()=>{
 expect(FORKLIFT_LEVELS.filter(l=>l.forkliftId==='rough-terrain')).toHaveLength(8);
 for(const l of FORKLIFT_LEVELS.slice(10)){expect(forkliftSpec(l.forkliftId).kind).toBe('rough');expect(l.terrain).toBeDefined();}
 for(const name of ['mud-lane','trackway','gravel'] as const){const b=TERRAIN_BANDS[name].find(b=>b.surface==='trackway')!;expect(surfaceAt(name,(b.x0+b.x1)/2,(b.z0+b.z1)/2)).toBe('trackway');}
 expect(surfaceGrip('mud',true).speed).toBeLessThan(surfaceGrip('mud',false).speed);expect(surfaceGrip('mud',false).speed).toBeLessThan(surfaceGrip('trackway',true).speed);expect(surfaceAt(undefined,0,0)).toBe('paved');
});

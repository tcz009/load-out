import {expect,test} from 'vitest';
import {existsSync} from 'node:fs';
import {EXPO_PARTS} from '../src/truss/exhibition-kit';
import {COMPONENTS} from '../src/truss/components';
import {KIT_COMPONENT_THUMBNAILS,KIT_MODEL_URLS} from '../src/truss/kit-bench';
import {seedVenue} from '../src/venues/venue-plan';
test('exhibition parts are individual registered assets and occur in playable stand plans',()=>{
 const plan=seedVenue(42,'expo');const ids=new Set(plan.tasks.flatMap(t=>t.parts.map(p=>p.id)));
 for(const p of EXPO_PARTS){expect(COMPONENTS.filter(c=>c.id===p.id)).toHaveLength(1);expect(KIT_COMPONENT_THUMBNAILS[p.id]).toBeTruthy();expect(KIT_MODEL_URLS[p.id]).toBeTruthy();expect(existsSync('public/assets/blueprint-kit/models/'+p.id+'.glb')).toBe(true);expect(ids.has(p.id)).toBe(true);}
});

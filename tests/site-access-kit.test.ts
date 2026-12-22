import {describe,it,expect} from 'vitest';
import {SITE_PARTS,SITE_PLAN} from '../src/truss/site-access-kit';
import {COMPONENTS} from '../src/truss/components';
import {KIT_COMPONENT_THUMBNAILS,KIT_MODEL_URLS} from '../src/truss/kit-bench';
import {existsSync} from 'node:fs';
describe('Site Access kit',()=>{it('registers eleven distinct models and thumbs, each used by the playable plan or vehicle',()=>{
 expect(new Set(SITE_PARTS.map(x=>x.id)).size).toBe(11);
 expect(new Set([...SITE_PLAN.map(x=>x.id),'site-utility-cart']).size).toBe(11);
 for(const p of SITE_PARTS){expect(COMPONENTS.filter(x=>x.id===p.id)).toHaveLength(1);expect(KIT_COMPONENT_THUMBNAILS[p.id]).toBeTruthy();expect(KIT_MODEL_URLS[p.id]).toBeTruthy();expect(existsSync('public/assets/blueprint-kit/models/'+p.id+'.glb')).toBe(true);}
});});

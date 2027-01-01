import {describe,expect,it} from 'vitest';
import {kitMatches} from '../src/venues/kit-search';
import {CREATIVE_ASSETS} from '../src/venues/creative-plan';
const found=(typed:string)=>CREATIVE_ASSETS.filter(a=>!a.retired&&kitMatches(a,typed)).map(a=>a.id);
describe('finding a piece by typing',()=>{
 it('finds the medical tent however it is typed',()=>{for(const t of ['medical tent','Medical-Tent','tent medical','medical'])expect(found(t),t).toContain('medical-tent');});
 it('still finds every piece by its own id and by its own name',()=>{for(const a of CREATIVE_ASSETS.filter(a=>!a.retired)){expect(found(a.id),a.id).toContain(a.id);expect(found(a.name),a.name).toContain(a.id);}});
 it('finds nothing for something we do not have',()=>expect(found('purple submarine')).toEqual([]));
});

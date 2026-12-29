import {expect,it} from 'vitest';
import {initialLighting,stepLighting} from '../src/barrier/working-site-lighting';

it('a tower that reads fully up is up: never "1.000" and still raising',()=>{
 for(const dt of [1/120,1/60,1/50,1/40,1/30,.0199,.0333]){
  let s=initialLighting();
  for(let i=0;i<1000&&s.mode!=='lit';i++){s=stepLighting(s,true,dt);if(s.mode==='raising')expect(Number(s.mast.toFixed(3)),`${dt}`).toBeLessThan(1);}
  expect(s).toEqual({mode:'lit',powered:true,mast:1});
 }
});

import {expect,it} from 'vitest';
import {initialLighting,stepLighting} from '../src/barrier/working-site-lighting';

it('a tower that reads fully up is up: never "1.000" and still raising',()=>{
 for(const dt of [1/120,1/60,1/50,1/40,1/30,.0199,.0333]){
  let s=initialLighting();
  for(let i=0;i<1000&&s.mode!=='lit';i++){s=stepLighting(s,true,dt);if(s.mode==='raising')expect(Number(s.mast.toFixed(3)),`${dt}`).toBeLessThan(1);}
  expect(s).toEqual({mode:'lit',powered:true,mast:1});
 }
});
/** On a slow phone every step is a tenth of a second, and 26 of those left the mast a hair over nothing: stowed to look at, still "lowering". */
it('is never still lowering once the mast shows as right down, whatever the frame rate',()=>{
 let crumbs=0;for(let k=20;k<=3000;k++){const dt=k/10000;let s={mast:1,powered:true,mode:'lit'} as ReturnType<typeof initialLighting>,plain=1;
  for(let i=0;i<2000&&s.mode!=='stowed';i++){s=stepLighting(s,false,dt);plain=Math.max(0,plain-dt/2.6);if(plain>0&&plain<.0005)crumbs++;if(s.mode==='lowering')expect(Number(s.mast.toFixed(3)),`${dt}`).toBeGreaterThan(0);}
  expect(s,`${dt}`).toEqual({mast:0,powered:false,mode:'stowed'});}
 expect(crumbs,'steps that would have left a crumb').toBeGreaterThan(0);
});

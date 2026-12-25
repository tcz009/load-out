import * as T from 'three';
import {describe,it,expect} from 'vitest';
import {headlineHeroShot,MAIN} from '../src/festival/festival-layout';
describe('Field to Festival headline scenic camera',()=>{
 it('keeps native stage front, roof and under-stage edge visible on phone and desktop proportions',()=>{
  for(const aspect of [.65,.75,.9,1,1.2,1.4,1.6,1.78,2.2]){
   const shot=headlineHeroShot(aspect);expect(shot.position[1]).toBeLessThan(MAIN.roof);expect(shot.position[1]).toBeGreaterThan(2);
   const cam=new T.PerspectiveCamera(46,aspect,.1,260);cam.position.set(...shot.position);cam.lookAt(new T.Vector3(...shot.focus));cam.updateMatrixWorld(true);
   for(const x of [MAIN.x-10.5,MAIN.x+10.5])for(const y of [0,12.5])for(const z of [MAIN.z-6,MAIN.z+6.5]){
    const p=new T.Vector3(x,y,z).project(cam);expect(Math.abs(p.x),String(aspect)).toBeLessThan(.96);expect(Math.abs(p.y),String(aspect)).toBeLessThan(.96);expect(p.z).toBeLessThan(1);
   }
  }
 });
});

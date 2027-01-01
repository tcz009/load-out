import {describe,expect,it} from 'vitest';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {lightRig} from '../src/nye/riverside-art';
/** Every number that reaches the screen from the long rig: shapes, places, colours and paint. */
export function fingerprint(root:T.Object3D):string{
 const h=createHash('sha256'),put=(a:ArrayLike<number>)=>h.update(Array.from(a,n=>n.toFixed(5)).join());root.updateMatrixWorld(true);
 root.traverse(o=>{put(o.matrixWorld.elements);h.update(o.type+o.visible+o.renderOrder);if(!(o instanceof T.Mesh))return;for(const k of Object.keys(o.geometry.attributes).sort())put(o.geometry.attributes[k].array);if(o.geometry.index)put(o.geometry.index.array);h.update(String(o.castShadow)+o.receiveShadow);
  const m=o.material as T.MeshStandardMaterial;h.update(m.type);if(m.color)put(m.color.toArray());put([m.roughness??0,m.metalness??0]);if(o instanceof T.InstancedMesh){put(o.instanceMatrix.array);if(o.instanceColor)put(o.instanceColor.array);}});
 return h.digest('hex').slice(0,24);
}
describe('the light head both riverside jobs share',()=>{
 /** Since 1 January the beams lean out over the water, with every light on the wheel's bank. Stood up straight it is the rig of 29 December to the last number. */
 it('leaves the approved long rig as it was, dark and lit, but for the lean out over the water',()=>{
  const rig=lightRig(7.2,9,0),colour=(p:number,c:T.Color)=>void c.setHSL(p,.8,.5);rig.set(0,0,colour);const dark=fingerprint(rig.root);rig.set(.8,3.7,colour);
  expect([dark,fingerprint(rig.root)]).toEqual(['5ac5ffd6f7ac0038ac291465','e3a3b954a048879764ce25a5']);
 });
});

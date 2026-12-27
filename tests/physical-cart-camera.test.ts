import * as T from 'three';
import {describe,it,expect} from 'vitest';
import {physicalCartFrame} from '../src/site-access/physical-cart-camera';
import type {ViewBox} from '../src/site-service/site-view';
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
function corners(b:ViewBox){return Array.from({length:8},(_,i)=>V(b[0]+(i&1?b[2]:-b[2]),i&2?b[4]:0,b[1]+(i&4?b[3]:-b[3])))}
function check(boxes:ViewBox[],offset:T.Vector3,aspect:number,overview:boolean){const f=physicalCartFrame(boxes,offset,50,aspect,overview),c=new T.PerspectiveCamera(50,aspect,.06,180);c.position.copy(f.eye);c.lookAt(f.focus);c.updateMatrixWorld(true);
 for(const b of boxes)for(const v of corners(b)){const distance=v.distanceTo(f.eye),p=v.clone().project(c);expect(Math.abs(p.x)).toBeLessThan(.94);expect(Math.abs(p.y)).toBeLessThan(.89);expect(p.z).toBeLessThan(1);if(overview)expect(distance).toBeLessThan(f.fogNear);}
 if(!overview)expect([f.fogNear,f.fogFar]).toEqual([30,64]);else expect(f.fogFar-f.fogNear).toBe(34);
 return f;}
describe('Site Access physical camera',()=>{
 it('keeps all actual yard corners visible through scene fog on narrow and wide screens',()=>{for(const a of [390/610,390/420,844/390,1280/720])check([[0,0,15,19,2.1]],V(15,40,-31),a,true);});
 it('frames the actual native cart, table and waiting crew during parked approach and handoff',()=>{for(const a of [390/610,390/420,844/390])for(const delta of [-.35,0,.35]){const cart:ViewBox=[delta,-13+delta,1.08,1.74,2],table:ViewBox=[-2.8,-13.97,.32,.82,1.18],wait:ViewBox=[-3.8,-15.2,.35,.35,1.84];check([cart,table,wait],V(-4.8,6.8,-7.8),a,false);for(const actor of [[-2.07,-13.97],[-2.07,-16.15],[delta,-14.96+delta]])check([cart,table,[actor[0],actor[1],.87,.87,1.9]],V(-4.8,5.6,-5.8),a,false);}});
});


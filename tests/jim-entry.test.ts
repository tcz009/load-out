import {describe,it,expect} from 'vitest';import * as T from 'three';
import {planWarehouseEntrance,planWarehouseVisit,warehouseEntryClear} from '../src/render/jim-entry';
const mark={x:6.561,z:2.3801330663751963,scale:.78},ground=-1.1;
const hull=new T.Box3(new T.Vector3(-1,ground,-2.5),new T.Vector3(4.8,4,5.8));
function camera(aspect:number,p:number[],look=[2.4,1.88,2.6]){const c=new T.PerspectiveCamera(33,aspect,.1,160);c.position.set(p[0],p[1],p[2]);c.lookAt(look[0],look[1],look[2]);c.updateMatrixWorld();return c;}
describe('warehouse natural Jim entrance',()=>{
 for(const [name,aspect,p] of [['phone',.720887,[10.45848,12.1080,22.77583]],['desktop',2.57545,[7.19412,7.9648,14.60292]]] as const)it(name+' begins fully outside unchanged camera, clears the vehicle and returns to original mark after visit',()=>{
  const c=camera(aspect,[...p]),entry=planWarehouseEntrance(c,hull,mark,ground);expect(entry).not.toBeNull();expect(entry!.end.x).toBe(mark.x);expect(entry!.end.z).toBe(mark.z);
  expect(entry!.path.every(q=>warehouseEntryClear(q,hull,mark.scale))).toBe(true);
  const r=1.95*mark.scale+.04;for(const dx of [-r,r])for(const dz of [-r,r])for(const y of [ground,ground+4*mark.scale])expect(new T.Vector3(entry!.start.x+dx,y,entry!.start.z+dz).project(c).x).toBeGreaterThan(1.025);
  const visit=planWarehouseVisit(c,hull,mark,ground);expect(visit).not.toBeNull();expect(visit!.path.at(-1)!.s).toBeGreaterThan(.65);
  const back=planWarehouseVisit(c,hull,{...visit!.end,scale:mark.scale},ground,mark);expect(back?.end.x).toBe(mark.x);expect(back?.end.z).toBe(mark.z);
 });
 it('lets him walk in on the small van shifts, where his mark is nearer the racks',()=>{const c=camera(.720887,[18.92,18.602,26.804],[2.8,1.76,2.2]),near={x:6.89,z:1.49,scale:.95},entry=planWarehouseEntrance(c,hull,near,ground);expect(entry).not.toBeNull();
  // All of him, arms out, stays in front of the rack face.
  expect(Math.min(...entry!.path.map(q=>q.z))-1.95*near.scale).toBeGreaterThan(-1.25);});
 it('rejects a vehicle that occupies the loading-side mark and the warehouse wall/rack side',()=>{const c=camera(.720887,[10.45848,12.1080,22.77583]);expect(planWarehouseEntrance(c,new T.Box3(new T.Vector3(0,-1.1,-4),new T.Vector3(9,4,6)),mark,ground)).toBeNull();expect(warehouseEntryClear({x:12,z:-1.5},hull,.78)).toBe(false);});
});

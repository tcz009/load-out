import {describe,test,expect,vi} from 'vitest';
import * as T from 'three';
import {VenueEffectKit,VENUE_EFFECT_IDS,fixturePoint,effectSurface,type VenueEffectFixture} from '../src/render/venue-effect-kit';
const bounds={minX:0,maxX:15,minY:0,maxY:4,minZ:0,maxZ:20};
const fixture=(id:string,position:[number,number,number]=[4,0,4],yaw=0):VenueEffectFixture=>({id,position,yaw});
const all=()=>VENUE_EFFECT_IDS.map((id,i)=>fixture(id,id==='prolight-mirror-ball'?[4,0,6]:[4+i*.15,0,3.5]));
describe('placed, cosmetic venue FX',()=>{
 test('uses actual yaw, base elevation and within-room ray endpoint',()=>{
  expect(fixturePoint(fixture('prolight-pinspot',[5,1,7],Math.PI/2),[0,.2,.15]).toArray()).toEqual([5.15,1.2,7]);
  const hit=effectSurface(new T.Vector3(3,1,6),new T.Vector3(1,0,0),bounds,20);
  expect(hit.point.toArray()).toEqual([15,1,6]);expect(hit.normal.toArray()).toEqual([-1,0,0]);
  const floor=effectSurface(new T.Vector3(3,2,6),new T.Vector3(0,-1,0),bounds);expect(floor.point.y).toBe(0);
 });
 test('only actual effect fixtures; ball glints need a nearby facing pinspot',()=>{
  const kit=new VenueEffectKit();kit.start([fixture('festival-light-profile')],bounds);expect(kit.active).toBe(false);
  const ball=fixture('prolight-mirror-ball',[5,0,6]);
  kit.start([ball],bounds);expect(kit.group.getObjectByName('mirror-reflected-dots')).toBeUndefined();
  kit.start([ball,fixture('prolight-pinspot',[5,0,3],Math.PI)],bounds);expect(kit.group.getObjectByName('mirror-reflected-dots')).toBeUndefined();
  kit.start([ball,fixture('prolight-pinspot',[5,0,3])],bounds);expect(kit.group.getObjectByName('mirror-reflected-dots')).toBeInstanceOf(T.InstancedMesh);expect(kit.group.getObjectByName('mirror-facet-glints')).toBeInstanceOf(T.Points);
  kit.dispose();
 });
 test('nine effects show with bounded counts and deterministic reduced-motion layout',()=>{
  const kit=new VenueEffectKit();kit.start(all(),bounds,{mobile:true,reducedMotion:true});
  expect(kit.fixtureCount).toBe(9);expect(kit.group.children.map(o=>o.name)).toEqual([...VENUE_EFFECT_IDS]);
  const points=kit.group.getObjectByName('mirror-reflected-dots') as T.InstancedMesh;
  const before=Array.from(points.instanceMatrix.array);
  expect(kit.tick(30,1)).toBe(false);expect(Array.from(points.instanceMatrix.array)).toEqual(before);
  expect(kit.tick(30,.4)).toBe(true);
  expect(kit.group.getObjectByName('venue-confetti')?.visible).toBe(false);
  kit.start(Array.from({length:20},all).flat(),bounds,{mobile:true});
  expect(kit.fixtureCount).toBe(14);expect(new Set(kit.group.children.map(o=>o.name)).size).toBe(9);
  let lamps=0,quads=0;kit.group.traverse(o=>{if(o instanceof T.PointLight)lamps++;if(o instanceof T.InstancedMesh)quads+=o.count;});
  expect(lamps).toBeLessThanOrEqual(3);expect(quads).toBeLessThan(250);
  kit.dispose();
 });
 test('animates normal preview and releases every owned resource exactly once on stop/restart',()=>{
  const world=new T.Group(),kit=new VenueEffectKit();world.add(kit.group);
  kit.start(all(),bounds,{mobile:true});const dots=kit.group.getObjectByName('mirror-reflected-dots') as T.InstancedMesh;
  const before=Array.from(dots.instanceMatrix.array);expect(kit.tick(3,1)).toBe(true);expect(Array.from(dots.instanceMatrix.array)).not.toEqual(before);
  const geometry=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>();
  kit.group.traverse(o=>{
   if(o instanceof T.Mesh||o instanceof T.Points||o instanceof T.Sprite){
    if(!(o instanceof T.Sprite))geometry.add(o.geometry);
    for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.add(m);if((m as T.MeshBasicMaterial).map)textures.add((m as T.MeshBasicMaterial).map!);}
   }
  });
  const spies=[...geometry,...materials,...textures].map(x=>vi.spyOn(x,'dispose'));
  kit.stop();expect(kit.fixtureCount).toBe(0);expect(kit.group.children).toHaveLength(0);expect(kit.tick(8)).toBe(false);
  for(const spy of spies)expect(spy).toHaveBeenCalledTimes(1);
  kit.start(all(),bounds,{mobile:true});expect(kit.active).toBe(true);
  kit.dispose();expect(world.children).toHaveLength(0);kit.dispose();kit.start(all(),bounds);expect(kit.active).toBe(false);
  for(const spy of spies)expect(spy).toHaveBeenCalledTimes(1);
 });
});

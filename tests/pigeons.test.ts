import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {Pigeon,Pigeons,type Scare} from '../src/render/pigeons';
import {pedestrianClear,type PedestrianSolid} from '../src/render/pedestrian-nav';
const patch={x:0,z:0,hx:4,hz:3},crate:PedestrianSolid={id:'crate',x:1,z:.5,halfX:.8,halfZ:.6,yaw:.4};
function flock(n=6,seed=5){let k=seed;const random=()=>{k=(k*16807+11)%2147483647;return k/2147483647;},birds:Pigeon[]=[];for(let i=0;i<n;i++){const b=new Pigeon(1,1),s=b.spot(random,patch,[crate],birds)!;b.at.set(s.x,0,s.z);birds.push(b);}
 return {birds,run(seconds:number,scares:Scare[],see?:(b:Pigeon,dt:number)=>void){const dt=1/60;for(let t=0;t<seconds;t+=dt)for(const b of birds){b.step(dt,random,patch,scares,[crate],birds);see?.(b,dt);}}};}
describe('pigeons',()=>{
 it('feed on their patch, on the ground, never in the crate or in each other',()=>{
  const f=flock();let pecks=0,walked=0;f.run(60,[],b=>{expect(b.state).toBe('ground');expect(b.at.y).toBe(0);expect(pedestrianClear(b.at,[crate],0)).toBe(true);expect(Math.abs(b.at.x)).toBeLessThan(patch.hx+.1);expect(Math.abs(b.at.z)).toBeLessThan(patch.hz+.1);if(b.nod>.9)pecks++;
   for(const o of f.birds)if(o!==b)expect(Math.hypot(o.at.x-b.at.x,o.at.z-b.at.z)).toBeGreaterThan(.12);});for(const b of f.birds)walked+=b.gone;expect(pecks).toBeGreaterThan(20);expect(walked).toBeGreaterThan(3);});
 it('all go up when something drives at them, clear of the crate, and nobody jumps',()=>{
  const f=flock(),was=new Map(f.birds.map(b=>[b,b.at.clone()]));f.run(2.5,[{x:0,z:0,r:6}],(b,dt)=>{expect(b.at.distanceTo(was.get(b)!)/dt).toBeLessThan(13);was.get(b)!.copy(b.at);if(b.at.y<1)expect(pedestrianClear(b.at,[crate],0)).toBe(true);});
  expect(f.birds.every(b=>b.at.y>2)).toBe(true);});
 it('stay up while it is there and come back down when it has gone',()=>{
  const f=flock();f.run(20,[{x:0,z:0,r:6}]);expect(f.birds.every(b=>b.state!=='ground')).toBe(true);
  const was=new Map(f.birds.map(b=>[b,b.at.clone()]));f.run(40,[],(b,dt)=>{expect(b.at.distanceTo(was.get(b)!)/dt).toBeLessThan(13);was.get(b)!.copy(b.at);if(b.at.y<.6)expect(pedestrianClear(b.at,[crate],0)).toBe(true);});
  expect(f.birds.map(b=>b.state)).toEqual(f.birds.map(()=>'ground'));for(const b of f.birds)expect(pedestrianClear(b.at,[crate],0)).toBe(true);});
 it('tell once, and only on the way up, where each one took off',()=>{
  const model=new T.Group();for(const name of ['Body', 'Head', 'Tail', 'Leg_L', 'Leg_R', 'WingFold_L', 'WingFold_R', 'WingArm_L', 'WingArm_R', 'WingHand_L', 'WingHand_R']){const m=new T.Mesh(new T.BoxGeometry(.1,.1,.1),new T.MeshStandardMaterial());m.name=name;model.add(m);}
  const p=new Pigeons(model,patch,6,[crate]),run=(s:number,scares:Scare[])=>{for(let k=0;k<s*60;k++)p.update(1/60,scares,[crate]);};run(5,[]);expect(p.flown).toEqual([]);
  run(3,[{x:0,z:0,r:6}]);expect(p.flown).toHaveLength(p.birds.length);expect(p.flown.every(q=>q.y<.5)).toBe(true);p.flown.length=0;run(3,[{x:0,z:0,r:6}]);expect(p.flown).toEqual([]);});
});

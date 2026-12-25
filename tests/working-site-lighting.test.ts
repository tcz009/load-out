import {STAGE_PED_SECTIONS,stagePedSolids,PED_STACK_DROP,PED_STACK_PICKUP} from '../src/barrier/stage-ped-plan';
import {describe,it,expect} from 'vitest';
import * as T from 'three';
import {buildWorkingSiteLighting,initialLighting,stepLighting,towerWorkFrame,TOWER_SETUP_SECS,TOWER_PANEL_LAYOUT,TOWER_POCKETS,BUGGY_PARK_BAYS,BUGGY_PARK_WAYPOINTS,BUGGY_ROUTE_LENGTHS,buggySweepClear,buggyBodiesOverlap,validTowerWorkProgress} from '../src/barrier/working-site-lighting';
describe('night-time working site lighting',()=>{
 it('raises the mast before the lamps turn on, holds power during strike and turns off before lowering',()=>{
  let s=stepLighting(initialLighting(),true,1);expect(s.mode).toBe('raising');expect(s.powered).toBe(false);expect(s.mast).toBeGreaterThan(0);
  s=stepLighting(s,true,1.6);expect(s).toEqual({mast:1,powered:true,mode:'lit'});
  s=stepLighting(s,true,10);expect(s.powered).toBe(true);
  s=stepLighting(s,false,.1);expect(s.mode).toBe('lowering');expect(s.powered).toBe(false);
  s=stepLighting(s,false,3);expect(s).toEqual(initialLighting());
 });
 it('animates all four real Three.js light sources only after full mast extension',()=>{
  const scene=new T.Scene(),rig=buildWorkingSiteLighting(scene);const lights=scene.children.filter((o):o is T.SpotLight=>o instanceof T.SpotLight);
  expect(lights).toHaveLength(4);expect(lights.every(l=>l.intensity===0)).toBe(true);
  rig.update(true,1);const raising=lights[0].position.y;expect(lights.every(l=>l.intensity===0)).toBe(true);
  rig.update(true,2);expect(lights[0].position.y).toBeGreaterThan(raising);expect(lights.every(l=>l.intensity>0)).toBe(true);
  rig.update(false,.1);expect(lights.every(l=>l.intensity===0)).toBe(true);
 });
 it('tows actual tower and tug geometry into position before erecting 24 mesh panels',()=>{
  const scene=new T.Scene(),rig=buildWorkingSiteLighting(scene,{phase:'load-in'});
  const first=scene.getObjectByName('diesel-tower-0')!,start=first.position.clone();
  expect(start.z).toBe(TOWER_POCKETS[0].sz);expect(rig.layout.panels).toBe(0);
  rig.update(false,1,'load-in');expect(first.position.z).toBeGreaterThan(start.z);expect(first.position.z).toBeLessThan(TOWER_POCKETS[0].z);expect(rig.layout.towing).toBeGreaterThan(0);expect(rig.layout.panels).toBe(0);
  const tug=scene.getObjectByName('site-crew-utility-tug')!;expect(tug.position.distanceTo(first.position)).toBeCloseTo(3.67,5);
  rig.update(false,4.4,'load-in');expect(rig.layout.fenceTeams).toBeGreaterThan(0);expect(rig.layout.panels).toBeLessThan(24);expect(rig.layout.ready).toBe(false);
  rig.update(false,TOWER_SETUP_SECS,'load-in');expect(rig.layout).toMatchObject({ready:false,placed:4,panels:24,phase:'parking'});
  for(let n=0;n<1000&&!rig.layout.ready;n++)rig.update(false,.25,'load-in');expect(rig.layout).toMatchObject({ready:true,placed:4,panels:24,phase:'ready',buggiesParked:4});expect(first.position.z).toBe(TOWER_POCKETS[0].z);expect(rig.getPedestrianSolids().filter(x=>x.id.startsWith('tower-fence-'))).toHaveLength(24);
  for(const [i] of TOWER_POCKETS.entries())for(const [j] of TOWER_PANEL_LAYOUT.entries())expect(scene.getObjectByName('tower-'+i+'-heras-panel-'+j)?.visible).toBe(true);
  rig.update(true,2.6,'strike');expect(rig.state.powered).toBe(true);expect(rig.layout.panels).toBe(24);
  rig.update(false,.5,'complete');expect(rig.state.mode).toBe('lowering');expect(rig.layout).toMatchObject({phase:'lowering',panels:24});expect(rig.state.powered).toBe(false);
  rig.update(false,2.2,'complete');expect(rig.state.mode).toBe('stowed');expect(rig.layout.phase).toBe('returning');expect(rig.layout.panels).toBe(24);
  for(let n=0;n<1000&&rig.layout.phase!=='returned';n++)rig.update(false,.25,'complete');expect(rig.layout).toMatchObject({phase:'returned',placed:0,panels:0,ready:false,buggiesParked:0});expect(first.position.z).toBe(start.z);
  expect(rig.getPedestrianSolids().filter(x=>x.id.startsWith('tower-fence-'))).toHaveLength(0);rig.dispose();
 });
 it('keeps the illustrated light enclosures outside side LED screens and service-road strips',()=>{
  // Artwork bounds from the existing stage's side screen and marked road. Game geometry only.
  for(const p of TOWER_POCKETS){if(p.z<0){expect(Math.abs(p.x)-1.72-.31).toBeGreaterThan(15.75);expect(Math.abs(p.x)+1.72+.31).toBeLessThan(20);}else{expect(p.z+1.72+.31).toBeLessThan(20);expect(p.z-1.72-.31).toBeGreaterThan(15.8);}}
 });
 it('keeps four continuous parking paths outside the authored cabin, medical and fence footprints',()=>{
  const solids=[{id:'ped-delivered-rack',...PED_STACK_DROP.cargo,halfX:1.15,halfZ:.8},{id:'ped-stock-yard',...PED_STACK_PICKUP.cargo,halfX:1.15,halfZ:.8},{id:'production-cabin',x:23.2,z:-32,halfX:1.263,halfZ:1.335},{id:'crew-cabin',x:30.5,z:-32,halfX:1.263,halfZ:1.335},{id:'ambulance',x:39,z:-24,halfX:1.6,halfZ:2.96},{id:'medical',x:34,z:-16,halfX:3.1,halfZ:3.1},{id:'generator',x:16,z:-29,halfX:1.5,halfZ:1.4},{id:'initial-helper',x:-26,z:18,halfX:1.15,halfZ:2.15},{id:'north-fence',x:0,z:-39,halfX:44,halfZ:.17},{id:'east-fence',x:44,z:-10,halfX:.17,halfZ:29},...[-10,-2,6].map(z=>({id:'met-'+z,x:29.5,z,halfX:.17,halfZ:3.9})),...[-18,-5,5,16,34,41].map(x=>({id:'fixed-ped-'+x,x,z:-13,halfX:2,halfZ:.15}))];
  for(let i=0;i<4;i++){expect(BUGGY_PARK_WAYPOINTS[i].at(-1)).toEqual(BUGGY_PARK_BAYS[i]);expect(BUGGY_ROUTE_LENGTHS[i]).toBeGreaterThan(10);expect(buggySweepClear(i,0,BUGGY_ROUTE_LENGTHS[i],solids)).toBe(true);expect(buggySweepClear(i,BUGGY_ROUTE_LENGTHS[i],0,solids)).toBe(true);}
  const p=BUGGY_PARK_BAYS[0];expect(buggyBodiesOverlap({id:'a',...p,halfX:.78,halfZ:1.62},{id:'b',...p,halfX:.78,halfZ:1.62})).toBe(true);expect(buggyBodiesOverlap({id:'a',...p,halfX:.78,halfZ:1.62},{id:'b',...BUGGY_PARK_BAYS[1],halfX:.78,halfZ:1.62})).toBe(false);
 });
 it('restores exact partial parking and resumes without teleporting',()=>{
  const rig=buildWorkingSiteLighting(new T.Scene(),{phase:'load-in'});rig.update(false,TOWER_SETUP_SECS,'load-in');rig.update(false,.5,'load-in');const p=rig.workProgress;
  expect(validTowerWorkProgress(p)).toBe(true);expect(p.parking[0]).toBeGreaterThan(0);expect(p.parking[0]).toBeLessThan(BUGGY_ROUTE_LENGTHS[0]);const next=buildWorkingSiteLighting(new T.Scene(),{phase:'load-in',progress:p});
  expect(next.workProgress).toEqual(p);next.update(false,.5,'load-in');expect(next.workProgress.parking[0]).toBeGreaterThan(p.parking[0]);rig.dispose();next.dispose();
 });
 it('keeps each fixture unfenced until its tow and tug-clear beats finish',()=>{
  for(const [i] of TOWER_POCKETS.entries()){const frames=[0,1,2,3,4,5].map(t=>towerWorkFrame(i,t+i*.6));
   expect(frames.slice(0,5).every(f=>f.panels.every(p=>p===0))).toBe(true);expect(frames[5].tow).toBe(1);expect(frames[5].park).toBe(1);
  }
 });
});

it('holds parked local tugs until plant work is complete, then dispatches all four without skipping travel',()=>{const rig=buildWorkingSiteLighting(new T.Scene(),{phase:'load-in'});rig.update(false,TOWER_SETUP_SECS+100,'load-in',{solids:[],dispatch:false});expect(rig.layout).toMatchObject({phase:'parking',ready:false,buggiesMoving:0,buggiesParked:0});expect(rig.workProgress.parking.every(d=>d===0)).toBe(true);for(let n=0;n<1000&&!rig.layout.ready;n++)rig.update(false,.25,'load-in',{solids:[],dispatch:true});expect(rig.layout).toMatchObject({ready:true,buggiesParked:4});rig.dispose();});

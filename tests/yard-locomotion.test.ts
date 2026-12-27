import {describe,it,expect} from 'vitest';
import * as T from 'three';
import {PedestrianActors} from '../src/render/pedestrian-actors';
import {pedestrianSegmentClear} from '../src/render/pedestrian-nav';
import {advanceYardWalk,yawError} from '../src/site-service/yard-locomotion';

const dt=1/60,speed=1.2;
function travel(start:T.Vector3,yaw:number,end:T.Vector3,arrival:number,solids:Parameters<typeof pedestrianSegmentClear>[2]=[],workAligned=false){
 const nav=new PedestrianActors(),actor=new T.Group();actor.position.copy(start);actor.rotation.y=yaw;
 let turns=0,moves=0,dots:number[]=[],arrived=false;
 for(let i=0;i<2400&&!arrived;i++){
  const before=actor.position.clone(),prior=actor.rotation.y;
  const step=advanceYardWalk(nav,actor,end,solids,speed,dt,{arrivalHeading:arrival,workAligned});
  const d=actor.position.clone().sub(before);expect(d.length()).toBeLessThanOrEqual(speed*dt+1e-6);
  expect(Math.abs(yawError(actor.rotation.y,prior))).toBeLessThanOrEqual(dt*5+1e-8);
  if(step.turning){turns++;expect(d.length()).toBeLessThan(1e-7);}
  if(d.length()>1e-7){moves++;expect(pedestrianSegmentClear(before,actor.position,solids)).toBe(true);dots.push((d.x*Math.sin(actor.rotation.y)+d.z*Math.cos(actor.rotation.y))/d.length());}
  arrived=step.arrived;
 }
 expect(arrived).toBe(true);expect(actor.position.distanceTo(end)).toBeLessThan(.018);expect(Math.abs(yawError(arrival,actor.rotation.y))).toBeLessThan(.025);
 expect(nav.violations).toBe(0);expect(nav.recoveries).toBe(0);expect(moves).toBeGreaterThan(0);
 return {turns,dots,detours:nav.detours};
}
describe('yard travel orientation, no fake root movement',()=>{
 it('turns before an initially backwards forward walk, then settles separate work heading',()=>{
  const t=travel(new T.Vector3(0,0,0),Math.PI,new T.Vector3(0,0,2),Math.PI);
  expect(t.turns).toBeGreaterThan(10);expect(Math.min(...t.dots)).toBeGreaterThan(Math.cos(.21));
 });
 it('follows checked route tangents round a solid rather than final destination heading',()=>{
  const t=travel(new T.Vector3(-2,0,0),Math.PI,new T.Vector3(2,0,0),0,[{id:'box',x:0,z:0,halfX:.5,halfZ:.8}]);
  expect(t.detours).toBeGreaterThan(0);expect(t.turns).toBeGreaterThan(0);expect(Math.min(...t.dots)).toBeGreaterThan(Math.cos(.21));
 });
 it('keeps explicit short work-aligned backward step for contact',()=>{
  const t=travel(new T.Vector3(),Math.PI,new T.Vector3(0,0,.3),Math.PI,[],true);
  expect(Math.max(...t.dots)).toBeLessThan(-.97);
 });
});

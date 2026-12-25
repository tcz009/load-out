import { describe, it, expect } from 'vitest';
import { PEDESTRIAN_RADIUS, pedestrianClear, pedestrianOutside, pedestrianRecovery, pedestrianRoute, pedestrianRouteLength, pedestrianRoutePoint, pedestrianSegmentClear, pedestrianWall, PedestrianWalker, type PedestrianPoint, type PedestrianSolid } from '../src/render/pedestrian-nav';
const p=(x:number,z:number)=>({x,z});
const solid:PedestrianSolid={id:'truck',x:0,z:0,halfX:2,halfZ:1};
describe('game-wide pedestrian solid navigation contract',()=>{
 it('catches frame tunnelling in both directions and respects body clearance',()=>{
  expect(pedestrianSegmentClear(p(-7,0),p(7,0),[solid])).toBe(false);
  expect(pedestrianSegmentClear(p(7,0),p(-7,0),[solid])).toBe(false);
  expect(pedestrianSegmentClear(p(-7,1+.10),p(7,1+.10),[solid])).toBe(false);
  expect(pedestrianSegmentClear(p(-7,1+PEDESTRIAN_RADIUS+.05),p(7,1+PEDESTRIAN_RADIUS+.05),[solid])).toBe(true);
 });
 it('routes around trucks and turns via clear corners',()=>{
  const route=pedestrianRoute(p(-4,0),p(4,0),[solid])!;
  expect(route.length).toBeGreaterThan(2);
  expect(pedestrianRouteLength(route)).toBeGreaterThan(8);
  route.forEach((q,i)=>{expect(pedestrianClear(q,[solid])).toBe(true);if(i)expect(pedestrianSegmentClear(route[i-1],q,[solid])).toBe(true);});
  for(let i=0;i<=100;i++)expect(pedestrianClear(pedestrianRoutePoint(route,i/100),[solid])).toBe(true);
 });
 it('never cuts a waypoint corner even at accelerated playback budget',()=>{
  const walker=new PedestrianWalker();let here=p(-4,0);
  for(let i=0;i<5;i++){const previous=here;here=walker.step(here,p(4,0),[solid],200);expect(pedestrianSegmentClear(previous,here,[solid])).toBe(true);}
  expect(here).toEqual(p(4,0));
 });
 it('uses only a real gate gap in a fence and rejects a narrow body-blocked gap',()=>{
  const wall=[pedestrianWall('left',p(-8,0),p(-1,0)),pedestrianWall('right',p(1,0),p(8,0))];
  expect(pedestrianSegmentClear(p(0,-4),p(0,4),wall)).toBe(true);
  expect(pedestrianSegmentClear(p(2,-4),p(2,4),wall)).toBe(false);
  const closed=[...wall,pedestrianWall('door',p(-1,0),p(1,0))];
  expect(pedestrianSegmentClear(p(0,-4),p(0,4),closed)).toBe(false);
  expect(pedestrianSegmentClear(p(0,-3),p(0,3),[pedestrianWall('l',p(-8,0),p(-.2,0)),pedestrianWall('r',p(.2,0),p(8,0))])).toBe(false);
 });
 it('checks oriented hard surfaces and multi-obstacle detours',()=>{
  const boxes=[{...solid,yaw:Math.PI/4}, {...solid,id:'foh',x:3,z:2}];
  const route=pedestrianRoute(p(-5,-1),p(6,1),boxes)!;
  expect(route).not.toBeNull();
  route.forEach((q,i)=>{if(i)expect(pedestrianSegmentClear(route[i-1],q,boxes)).toBe(true);});
 });
 it('waits if a target is enclosed, but walks through a genuine opening when it is removed',()=>{
  const closed=[pedestrianWall('a',p(-2,-2),p(2,-2)),pedestrianWall('b',p(2,-2),p(2,2)),pedestrianWall('c',p(2,2),p(-2,2)),pedestrianWall('d',p(-2,2),p(-2,-2))];
  expect(pedestrianRoute(p(-5,0),p(0,0),closed)).toBeNull();
  const walker=new PedestrianWalker();let here:PedestrianPoint=p(-5,0);const goal=p(0,0);
  for(let i=0;i<30;i++)here=walker.step(here,goal,closed,.25);
  expect(here).toEqual(p(-5,0));
  const opening=closed.slice(0,3);
  for(let i=0;i<30;i++){const old=here;here=walker.step(here,goal,opening,.25);expect(pedestrianSegmentClear(old,here,opening)).toBe(true);}
  expect(here.x).toBeCloseTo(0);
 });
 it('a newly overlapping solid permits only bounded outward recovery, not teleportation',()=>{
  const start=p(0,.95),next=pedestrianRecovery(start,[solid],.08)!;
  expect(Math.hypot(next.x-start.x,next.z-start.z)).toBeLessThanOrEqual(.081);
  expect(next.z).toBeGreaterThan(start.z);
  const end=pedestrianRecovery(start,[solid],2)!;
  expect(pedestrianClear(end,[solid])).toBe(true);
 });
 it('bounds unreachable whole-field searches despite a distant vehicle moving every fast step',()=>{
  const closed=[pedestrianWall('a',p(-2,-2),p(2,-2)),pedestrianWall('b',p(2,-2),p(2,2)),pedestrianWall('c',p(2,2),p(-2,2)),pedestrianWall('d',p(-2,2),p(-2,-2))];
  const walker=new PedestrianWalker();let here=p(-5,0);
  for(let n=0;n<120;n++){
   const moving={id:'plant-helper',x:20+n*.2,z:20,halfX:1,halfZ:2};
   const from=here;here=walker.step(here,p(0,.1*Math.sin(n)),[...closed,moving],6);
   expect(pedestrianSegmentClear(from,here,[...closed,moving])).toBe(true);
  }
  expect(here).toEqual(p(-5,0));expect(walker.routeSearches).toBeGreaterThan(1);expect(walker.routeSearches).toBeLessThanOrEqual(10);
 });
 it('a moving obstruction with the same ID can reopen a failed route without continuous searches',()=>{
  const wall=[pedestrianWall('a',p(-2,-2),p(2,-2)),pedestrianWall('b',p(2,-2),p(2,2)),pedestrianWall('c',p(2,2),p(-2,2)),pedestrianWall('moving',p(-2,2),p(-2,-2))];
  const walker=new PedestrianWalker();let here=p(-5,0);const goal=p(0,0);
  for(let i=0;i<8;i++)here=walker.step(here,goal,wall,.4);expect(here).toEqual(p(-5,0));
  const opened=wall.map(q=>q.id==='moving'?{...q,z:8}:q);
  for(let i=0;i<20;i++){const previous=here;here=walker.step(here,goal,opened,.4);expect(pedestrianSegmentClear(previous,here,opened)).toBe(true);}
  expect(here).toEqual(goal);
 });
 it('a scripted contact goal on a hard object resolves outside rather than inside',()=>{
  const outside=pedestrianOutside(p(0,0),[solid])!;
  expect(pedestrianClear(outside,[solid])).toBe(true);
  expect(pedestrianRoute(p(-5,0),p(0,0),[solid])).toBeNull();
 });
});

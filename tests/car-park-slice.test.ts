import {describe,it,expect} from 'vitest';
import {pedestrianRoute,pedestrianSegmentClear} from '../src/render/pedestrian-nav';
import {CARS,ITEMS,type CarKind} from '../src/site-service/car-park-data';
import {at,carBoxes,carInBay,turn} from '../src/site-service/car-paths';
import {begin,finish,carArrives,waitingAt,solidsOf,whereIs,toDo,moveCar,type Park,type Order} from '../src/site-service/car-park';
import {initialCarPark,MARKS,ROW,LIMITS,parkApproach,leaveAndReturn,exitStop,ingress,departure,sliceWhyOrder,sliceWhyMove,routeCollision,IN_CLEAR,DEPARTURE_ORDER,GUEST_HOME,guestDoorPose} from '../src/site-service/car-park-slice-plan';
const did=(s:Park,o:Order)=>{const r=begin(s,o);expect(r.refused).toBeNull();const f=finish(r.park,r.id!);expect(f.refused).toBeNull();return f.park;};
const setup=()=>{let s=initialCarPark();s=did(s,{do:'cage',on:true,crew:'site'});s=did(s,{do:'take',from:'cage',slot:3,count:4,crew:'site'});for(const m of MARKS.filter(m=>m.kind==='cone'))s=did(s,{do:'place',at:{x:m.x,z:m.z,heading:0},crew:'site'});s=did(s,{do:'take',from:'cage',slot:4,count:1,crew:'site'});const b=MARKS.at(-1)!;s=did(s,{do:'place',at:{x:b.x,z:b.z,heading:0},crew:'site'});return did(s,{do:'cage',on:false,crew:'site'});};
describe('playable small car park layout',()=>{
 it('requires actual marked kit and keeps five distinct items in one place',()=>{
  let s=initialCarPark();s=did(s,{do:'gate',step:'release',crew:'gate'});
  expect(sliceWhyOrder(s,{do:'gate',step:'raise',crew:'gate'})).toMatch(/cones and bollards/);
  s=setup();expect(toDo(s)).toEqual([]);expect(Object.values(whereIs(s))).toEqual(Array(5).fill(['ground']));
  s=did(s,{do:'gate',step:'release',crew:'gate'});expect(sliceWhyOrder(s,{do:'gate',step:'raise',crew:'gate'})).toBeNull();
 });
 it('recalls outer visitor before adjacent car closes A1 door path',()=>{
  const kinds=['hatchback','estate'] as const,poses=ROW.bays.map((b,i)=>carInBay(kinds[i],b.pose));
  const solids=(ids:number[])=>ids.flatMap(i=>carBoxes(kinds[i],poses[i]).map((b,j)=>({...b,id:`car-${i}-${j}`,halfX:b.hx,halfZ:b.hz})));
  const people=GUEST_HOME.map((p,i)=>({...p,id:`guest-${i}`,halfX:.24,halfZ:.24}));
  const a=guestDoorPose(poses[0]),b=guestDoorPose(poses[1]);
  // Actual V1 refusal: second parked vehicle obstructs the first door.
  expect(pedestrianRoute(GUEST_HOME[0],a,[...solids([0,1]),people[1]])).toBeNull();
  expect(DEPARTURE_ORDER).toEqual(['silver-estate','blue-hatch']);
  const outer=pedestrianRoute(GUEST_HOME[1],b,[...solids([0,1]),people[0]]);expect(outer).not.toBeNull();
  for(let i=1;i<outer!.length;i++)expect(pedestrianSegmentClear(outer![i-1],outer![i],[...solids([0,1]),people[0]])).toBe(true);
  expect(pedestrianRoute(GUEST_HOME[0],a,solids([0]))).not.toBeNull();
  const guestA={...GUEST_HOME[0],id:'waiting-guest-a',hx:.24,hz:.24,y0:0,y1:1.7};
  expect(routeCollision('estate',leaveAndReturn('estate',ROW.bays[1].pose),[...carBoxes('hatchback',poses[0]).map((q,i)=>({...q,id:'parked-hatch-'+i})),guestA])).toBeNull();
 });
 it('all two-bay ingress, parking, roundabout and exit paths are continuous and clear of real geometry',()=>{
  const s=setup();const fixed=solidsOf(s).filter(q=>q.id!=='gate:arm').concat(LIMITS.map((b,i)=>({...b,id:'limit'+i,y0:0,y1:4})));
  for(const kind of ['hatchback','estate'] as CarKind[])for(const bay of ROW.bays){
   const other=ROW.bays.filter(b=>b!==bay).flatMap(b=>carBoxes('estate',carInBay('estate',b.pose)).map((q,i)=>({...q,id:b.id+':'+i})));
   const q=carArrives(s,'c',kind,['g']).park,start=waitingAt(q,q.cars.c)!;
   const paths=[ingress(start),parkApproach(kind,bay.pose),leaveAndReturn(kind,bay.pose),departure(kind)];
   for(const path of paths){
    expect(routeCollision(kind,path,[...fixed,...other])?.id).toBeUndefined();
    for(let i=1;i<path.length;i++){
     const a=at(path[i-1],0,CARS[kind].rear),b=at(path[i],0,CARS[kind].rear),d=Math.hypot(a.x-b.x,a.z-b.z),t=Math.abs(turn(path[i].heading-path[i-1].heading));
     expect(d).toBeLessThan(.13);if(t>.00001)expect(d/t).toBeGreaterThan(CARS[kind].turn*.97);
    }
   }
   const stop=paths[2].at(-1)!;expect(stop.x).toBeCloseTo(0,5);expect(stop.z).toBeCloseTo(exitStop(kind).z,5);
  }
 });
});

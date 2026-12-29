import {describe,expect,it} from 'vitest';
import {pedestrianClear,pedestrianRoute,pedestrianSegmentClear} from '../src/render/pedestrian-nav';
import {STEPS} from '../src/render/crew-steps';
import {CARS,type CarKind} from '../src/site-service/car-park-data';
import {at,carBoxes,carInBay,overlaps,turn,type CarStep,type Pose} from '../src/site-service/car-paths';
import {CAGE_SIDE,HANDS,WAY_OUT,Tracks,WAVE_FROM,finishOn,fit,linedUp,pullArm,rollCar,stepOnFoot,thumb,waveCar,wayOnFoot,type OnFoot,type Rolling,type Wave} from '../src/site-service/car-park-hands';
import {begin,crewAt,finish,solidsOf,whereIs,type Order,type Park} from '../src/site-service/car-park';
import {CAGE_POSE,DEPARTURE_ORDER,GATE_POSE,GUEST_HOME,IN_CLEAR,LIMITS,MARKS,ROW,departure,exitStop,guestDoorPose,ingress,initialCarPark,leaveAndReturn,parkApproach,routeCollision,sliceWhyOrder} from '../src/site-service/car-park-slice-plan';
const KINDS:CarKind[]=['hatchback','estate'],did=(s:Park,o:Order)=>{expect(sliceWhyOrder(s,o)).toBeNull();const r=begin(s,o);expect(r.refused).toBeNull();const f=finish(r.park,r.id!);expect(f.refused).toBeNull();return f.park;};
const setOut=()=>{let s=did(initialCarPark(),{do:'cage',on:true,crew:'site'});for(const [slot,kind] of [[3,'cone'],[4,'bollard']] as const){const m=MARKS.filter(q=>q.kind===kind);s=did(s,{do:'take',from:'cage',slot,count:m.length,crew:'site'});for(const q of m)s=did(s,{do:'place',at:{x:q.x,z:q.z,heading:0},crew:'site'});}return did(s,{do:'cage',on:false,crew:'site'});};
const PARK=setOut(),fixed=solidsOf(PARK).filter(q=>q.id!=='gate:arm').concat(LIMITS.map((b,i)=>({...b,id:'limit'+i,y0:0,y1:4}))),man=(p:{x:number;z:number},id='person',r=.24)=>({id,x:p.x,z:p.z,hx:r,hz:r,y0:0,y1:1.8});
const parked=(i:number)=>carBoxes(KINDS[i],carInBay(KINDS[i],ROW.bays[i].pose)).map((q,n)=>({...q,id:'parked'+i+n,y0:0,y1:1.7}));
/** A plain driver's thumb: chases a point a little further along the arrows. */
function wave(kind:CarKind,path:CarStep[],to:Pose,far:number,solids:ReturnType<typeof man>[],stopAt=Infinity){
 let car:Rolling={...path[0],speed:0,steer:0},i=0,t=0;const tracks=new Tracks(),rear=(p:Pose)=>at(p,0,CARS[kind].rear),hits:string[]=[];tracks.add(car);
 while(!linedUp(to,car,far)||car.speed<=.1){
  if(t>120)throw new Error('never got there '+JSON.stringify({car,i,hits}));if(t>=stopAt)break;const r=rear(car),d=(k:number)=>Math.hypot(rear(path[k]).x-r.x,rear(path[k]).z-r.z);
  while(i+1<path.length&&path[i+1].reverse===path[i].reverse&&d(i+1)<=d(i)+.001)i++;const next=path.findIndex((q,k)=>k>i&&q.reverse!==path[i].reverse),end=next<0?path.length-1:next-1,gear=path[i].reverse?-1:1;let w:Wave={throttle:0,steer:0};
  if(next>0&&i>=end-2)i=next+1;else{let k=i;while(k<end&&d(k)<2)k++;const g=k===end?at(path[k],0,CARS[kind].rear+gear*1.2):rear(path[k]),x=g.x-r.x,z=g.z-r.z,left=x*Math.cos(car.heading)-z*Math.sin(car.heading),want=Math.atan(2*left*2.6/Math.max(.3,x*x+z*z))*180/Math.PI/CARS[kind].lock;w={throttle:gear,steer:Math.max(-1,Math.min(1,-want))};}
  const s=waveCar(kind,car,w,1/60,p=>routeCollision(kind,[p as CarStep],solids)?.id??null);if(s.stopped)hits.push(s.stopped);car=s.car;tracks.add(car);t+=1/60;
 }
 return {car,t,hits,tracks};
}
describe('waving the cars by hand',()=>{
 it('gets both cars into their bays and out to the way out, touching nothing and nobody',()=>{
  for(const [i,kind] of KINDS.entries()){
   const bay=ROW.bays[i],to=carInBay(kind,bay.pose),beside=i?parked(0):[],crew=man(WAVE_FROM[bay.id]),guests=GUEST_HOME.slice(0,i).map((p,n)=>man(p,'guest'+n));
   const go=wave(kind,parkApproach(kind,bay.pose),to,1.7,[...fixed,...beside,...guests,crew]);expect(go.hits,bay.id).toEqual([]);expect(go.t).toBeLessThan(40);
   const last=finishOn(kind,go.car,to);expect(routeCollision(kind,last,[...fixed,...beside,...guests,crew])).toBeNull();expect(last.at(-1)!.x).toBeCloseTo(to.x,5);expect(last.at(-1)!.z).toBeCloseTo(to.z,5);expect(turn(last.at(-1)!.heading-to.heading)).toBeCloseTo(0,5);
   // From anywhere the driver takes it on, drawing up to the line stays clear of everything.
   for(const off of [-.75,0,.75])for(const turned of [-.4,0,.4]){const line=exitStop(kind),p={x:line.x+off,z:line.z-3.2,heading:line.heading+turned},up=finishOn(kind,p,line);expect(linedUp(line,p,WAY_OUT)).toBe(true);expect(routeCollision(kind,up,fixed)).toBeNull();}
   // The one furthest out goes first, so nobody is beside the second.
   const out=wave(kind,leaveAndReturn(kind,bay.pose),exitStop(kind),WAY_OUT,[...fixed,...beside,...guests,crew]);expect(out.hits,'out of '+bay.id).toEqual([]);expect(out.t).toBeLessThan(60);
  }
 });
 it('keeps rolling with the thumb pushed well over to one side, and stands still for a thumb straight across',()=>{expect(thumb({throttle:.24,steer:.97}).throttle).toBeCloseTo(.6,2);expect(thumb({throttle:-.24,steer:.97}).throttle).toBeCloseTo(-.6,2);expect(thumb({throttle:0,steer:1}).throttle).toBe(0);expect(thumb({throttle:1,steer:0})).toEqual({throttle:1,steer:0});expect(thumb({throttle:.3,steer:0}).throttle).toBe(.3);});
 it('stops short of a person and stays there however hard it is waved',()=>{
  const start={...ROW.bays[0].pose,x:0,z:-10,heading:Math.PI},who=man({x:0,z:-16});let car:Rolling={...start,speed:0,steer:0,driven:0},said='';
  for(let i=0;i<600;i++){const r=waveCar('estate',car,{throttle:1,steer:0},1/60,p=>routeCollision('estate',[p as CarStep],[who])?.id??null);car=r.car;said=r.stopped??said;expect(carBoxes('estate',car).some(b=>overlaps(b,who))).toBe(false);}
  expect(said).toBe('person');expect(car.speed).toBe(0);
 });
 it('never slips sideways and never turns tighter than the car can',()=>{
  for(const kind of KINDS){let p:Pose={x:0,z:0,heading:.4};for(let i=0;i<200;i++){const n=rollCar(kind,p,.05,CARS[kind].lock),a=at(p,0,CARS[kind].rear),b=at(n,0,CARS[kind].rear),d=Math.hypot(b.x-a.x,b.z-a.z),t=Math.abs(turn(n.heading-p.heading));expect(d/t).toBeGreaterThan(CARS[kind].turn*.8);expect(Math.abs((b.x-a.x)*Math.cos(p.heading+t/2*Math.sign(turn(n.heading-p.heading)))-(b.z-a.z)*Math.sin(p.heading+t/2*Math.sign(turn(n.heading-p.heading))))).toBeLessThan(.001);p=n;}}
 });
 it('only calls it done when it is close, straight and in line',()=>{
  const to={x:0,z:0,heading:0};expect(linedUp(to,{x:.05,z:-1,heading:.05})).toBe(true);expect(linedUp(to,{x:.8,z:-1,heading:0})).toBe(false);expect(linedUp(to,{x:0,z:-1,heading:.5})).toBe(false);expect(linedUp(to,{x:0,z:-4,heading:0})).toBe(false);// A wobbly run up the open lane still gets there; a car half across it does not.
  expect(linedUp(to,{x:.59,z:-3.6,heading:.4},WAY_OUT)).toBe(true);expect(linedUp(to,{x:1.2,z:-3.6,heading:0},WAY_OUT)).toBe(false);expect(linedUp(to,{x:0,z:-3.6,heading:.7},WAY_OUT)).toBe(false);
  expect(fit(to,{x:.3,z:-1,heading:0})).toMatchObject({togo:1});
 });
 it('lets the crew take over from anywhere along the way',()=>{
  for(const [i,kind] of KINDS.entries())for(const [path,to,far] of [[parkApproach(kind,ROW.bays[i].pose),carInBay(kind,ROW.bays[i].pose),1.7],[leaveAndReturn(kind,ROW.bays[i].pose),exitStop(kind),WAY_OUT]] as const){
   const solids=[...fixed,...(i?parked(0):[])],clear=(p:readonly CarStep[])=>!routeCollision(kind,[...p],solids);
   for(let stop=.5;stop<34;stop+=2.5){const s=wave(kind,path,to,far,solids,stop),way=s.tracks.takeOver(kind,s.car,path,clear);expect(way,kind+' at '+stop).not.toBeNull();expect(clear(way!)).toBe(true);expect(Math.hypot(way![0].x-s.car.x,way![0].z-s.car.z)).toBeLessThan(1e-6);const e=way!.at(-1)!,want=path.at(-1)!;expect(Math.hypot(e.x-want.x,e.z-want.z)).toBeLessThan(.02);for(let k=1;k<way!.length;k++)expect(Math.hypot(way![k].x-way![k-1].x,way![k].z-way![k-1].z)).toBeLessThan(.3);}
  }
 });
});
describe('where people stand while cars move',()=>{
 it('whoever waves is off the line of every car, to the side of the bay, and can walk there',()=>{
  for(const [i,bay] of ROW.bays.entries()){const p=WAVE_FROM[bay.id],who=man(p,'crew',.5);
   for(const kind of KINDS)for(const path of [parkApproach(kind,bay.pose),leaveAndReturn(kind,bay.pose)])expect(routeCollision(kind,path,[who]),bay.id+' '+kind).toBeNull();
   const others=i?parked(0):[],solids=[...fixed,...others].filter(q=>q.y1>.1).map(b=>({id:b.id,x:b.x,z:b.z,halfX:b.hx,halfZ:b.hz,yaw:(b as {yaw?:number}).yaw}));expect(pedestrianClear(p,solids)).toBe(true);expect(pedestrianRoute(crewAt('cage','latch',CAGE_POSE)!,p,solids)).not.toBeNull();}
 });
 it('the visitors wait clear of every car, and so does Terry back at the cage',()=>{for(const p of [...GUEST_HOME,CAGE_SIDE])for(const [i,kind] of KINDS.entries())for(const path of [ingress({x:0,z:5.4,heading:Math.PI}),departure(kind),parkApproach(kind,ROW.bays[i].pose),leaveAndReturn(kind,ROW.bays[i].pose)])expect(routeCollision(kind,path,[man(p)])).toBeNull();expect(DEPARTURE_ORDER[0]).toBe('silver-estate');expect(IN_CLEAR.x).toBe(0);expect(guestDoorPose(carInBay('estate',ROW.bays[1].pose))).toBeTruthy();});
});
describe('the barrier and the kit by hand',()=>{
 it('the arm goes only where it is wanted and stays where it is let go',()=>{let u=0;for(let i=0;i<30;i++)u=pullArm(u,1,true,1/60);const half=u;expect(half).toBeGreaterThan(.2);expect(pullArm(u,0,true,1)).toBe(half);expect(pullArm(u,-1,true,1/60)).toBeLessThan(half);expect(pullArm(0,-1,true,1)).toBe(0);expect(pullArm(0,-1,false,HANDS.arm+.1)).toBe(1);});
 it('nobody on foot goes through anything, whichever way they are pushed',()=>{
  const solids=solidsOf(PARK).filter(q=>q.y1>.1).map(b=>({id:b.id,x:b.x,z:b.z,halfX:b.hx,halfZ:b.hz,yaw:(b as {yaw?:number}).yaw})),stand=crewAt('gate','arm',GATE_POSE)!;
  for(let a=0;a<24;a++){let p:OnFoot={x:stand.x,z:stand.z,heading:0,speed:0,spin:0};for(let i=0;i<400;i++){const k=a*Math.PI/12+(i>200?1.1:0),n=stepOnFoot(p,{x:Math.sin(k),z:Math.cos(k)},1,HANDS.walk,1/60,(f,t)=>pedestrianClear(t,solids)||!pedestrianClear(f,solids));expect(Math.abs(turn(n.heading-p.heading))).toBeLessThanOrEqual(STEPS.turn/60+1e-9);expect(n.gone).toBeLessThanOrEqual(HANDS.walk/60+1e-9);p=n;expect(pedestrianClear(p,solids,.2)).toBe(true);}}
 });
 it('the crew can carry on from the tightest corner a player can leave somebody in',()=>{
  // Up against the closed arm and its post: found by the keyboard player.
  const solids=[...solidsOf(PARK).filter(q=>q.y1>.1).map(b=>({id:b.id,x:b.x,z:b.z,halfX:b.hx,halfZ:b.hz,yaw:(b as {yaw?:number}).yaw})),{id:'person-0',x:-2.8,z:.75,halfX:.24,halfZ:.24}],from={x:-1.538,z:-.192},to=crewAt('cage','latch',CAGE_POSE)!;
  expect(pedestrianRoute(from,to,solids)).toBeNull();const way=wayOnFoot(from,to,solids)!;expect(way).not.toBeNull();for(let i=1;i<way.length;i++)expect(pedestrianSegmentClear(way[i-1],way[i],solids,.2)).toBe(true);
  // Somebody with a way of their own never squeezes, and a place inside something is still no place to go.
  expect(wayOnFoot({x:-4,z:0},to,solids)).toEqual(pedestrianRoute({x:-4,z:0},to,solids));expect(wayOnFoot({x:-4,z:0},{x:-1.95,z:0},solids)).toBeNull();
 });
 it('packs every piece back where it came from',()=>{
  let s=did(PARK,{do:'cage',on:true,crew:'site'});for(const slot of [3,4]){for(const id of Object.keys(s.ground).filter(q=>(s.ground[q].kind==='cone')===(slot===3)))s=did(s,{do:'collect',item:id,crew:'site'});s=did(s,{do:'stow',to:'cage',slot,crew:'site'});}s=did(s,{do:'cage',on:false,crew:'site'});
  const start=whereIs(initialCarPark()),end=whereIs(s);expect(Object.keys(end).sort()).toEqual(Object.keys(start).sort());for(const id in end){expect(end[id]).toHaveLength(1);expect(end[id][0]).toMatch(/^cage:/);}
 });
});

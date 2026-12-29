import {PIT_DOLLY_VISUAL} from './pit-variant-kit';
import {DRESSING_SOLIDS} from './pit-dressing-solids';
import {F25,TRAVEL,STILLAGE,route,type AssistStep,type OnTheMove,type Pt,type Solid,type StillagePose,type Support} from '../plant/forklift-motion';
/** Site layout for Stage Barriers · The Pit Team. Metres, fictional game site. */
export const TRUCK={x:-11,z:-9,/** native BX18, tail towards +Z */deck:1.18,half:1.24,tail:8.07,sill:6.72,nose:2.32} as const;
export const TAIL_EDGE=TRUCK.z+TRUCK.tail;
/** Stillage standing at the back of the lift, and where it travels. */
export const ON_LIFT:StillagePose={x:TRUCK.x,z:TAIL_EDGE-STILLAGE.hz-.02,y:TRUCK.deck,yaw:Math.PI};
export const IN_BODY:StillagePose={...ON_LIFT,x:TRUCK.x+.2,z:TRUCK.z+4.35};
export const LAYDOWN={x:-5.4,z:5,yaw:Math.PI/2,reach:.75} as const;
export const STORE={x:.5,z:-12.2,yaw:Math.PI/2,reach:.9} as const;
export const PARK={x:.5,z:-8.6,yaw:Math.PI/2,reach:1.35} as const;
export const PIT_Z=-1.8;
export const GATE={x:-1.75,z0:0,z1:3.6} as const;
export const TIN_SPOT={x:-1.25,z:-2.9} as const;
const wall=(id:string,x0:number,z0:number,x1:number,z1:number,t=.09):Solid=>({id,x:(x0+x1)/2,z:(z0+z1)/2,hx:Math.abs(x1-x0)/2+t,hz:Math.abs(z1-z0)/2+t,y0:0,y1:2.2});
/** Pit run: four approved 1 m sections at their true size, wall to wall. */
export const BAYS=[-.1,.9,1.9,2.9] as const;
/** Fence runs drawn by the scene and used by everyone as the same solids. */
export const FENCES=[
 {x0:-1.75,z0:-1.8,x1:-1.75,z1:0},{x0:-1.75,z0:3.6,x1:-1.75,z1:15.5},
 {x0:-1.75,z0:-3.3,x1:-1.75,z1:-1.8},{x0:-1.75,z0:-1.8,x1:-.78,z1:-1.8},{x0:3.58,z0:-1.8,x1:4.9,z1:-1.8},
 {x0:4.9,z0:-1.8,x1:4.9,z1:-6},{x0:4.9,z0:-6,x1:9.4,z1:-6},{x0:9.4,z0:-6,x1:9.4,z1:-18.4},
] as const;
/** Panels and one rubber foot under every joint, so no panel ever floats. */
export const FENCE_PANELS=FENCES.flatMap(f=>{const len=Math.hypot(f.x1-f.x0,f.z1-f.z0),n=Math.max(1,Math.round(len/2.4)),along=Math.abs(f.z1-f.z0)>Math.abs(f.x1-f.x0);return Array.from({length:n},(_,i)=>{const u=(i+.5)/n;return {x:f.x0+(f.x1-f.x0)*u,z:f.z0+(f.z1-f.z0)*u,width:len/n,along};});});
export const FENCE_FEET=(()=>{const out:{x:number;z:number;along:boolean}[]=[];for(const p of FENCE_PANELS)for(const s of [-1,1]){const x=p.x+(p.along?0:s*p.width/2),z=p.z+(p.along?s*p.width/2:0);if(!out.some(f=>Math.hypot(f.x-x,f.z-z)<.2))out.push({x,z,along:p.along});}return out;})();
/** A foot lies across its fence line. */
const foot=(x:number,z:number,along:boolean):Solid=>({id:'fence-foot',x,z,hx:along?.31:.15,hz:along?.15:.31,y0:0,y1:.125});
export const SITE_SOLIDS:readonly Solid[]=[
 ...FENCES.map((f,i)=>wall('fence-'+i,f.x0,f.z0,f.x1,f.z1)),...FENCE_FEET.map(f=>foot(f.x,f.z,f.along)),
 {id:'stage',x:1.4,z:-4.7,hx:2.95,hz:1.35,y0:0,y1:4},{id:'stage-steps',x:-1.95,z:-5.2,hx:.55,hz:.45,y0:0,y1:.8},...DRESSING_SOLIDS,
 wall('edge-west',-18.5,-19,-18.5,16),wall('edge-south',-18.5,15.5,-1.75,15.5),wall('edge-north',-9.4,-18.6,10,-18.6),
 // Where the service road leaves the yard: the lorry goes on, yard plant stops.
 wall('edge-north-road',-18.5,-18.6,-9.4,-18.6),{id:'planter',x:-7.25,z:-17.75,hx:.55,hz:.55},
 ...[-8.65,8.65].map(z=>({id:'yard-crates',x:-17.6,z,hx:1.05,hz:.85,y0:0,y1:3})),
];
/** Leaves open outwards, folded back clear of the crew's carrying lane. */
export const LEAF=1.8;
export const gateSolid=(open:boolean):Solid[]=>open?[GATE.z0,GATE.z1].flatMap(z=>[wall('gate-leaf',GATE.x-LEAF,z,GATE.x,z,.05),foot(GATE.x-LEAF+.08,z,false)]):[wall('gate',GATE.x,GATE.z0,GATE.x,GATE.z1)];
/** Truck solids at its current position: the bed is hollow above the deck. */
export function truckSolids(z:number,x:number=TRUCK.x):Solid[]{
 const body=(TRUCK.sill+TRUCK.nose)/2,mid=z+(TRUCK.sill-TRUCK.nose)/2;
 return [
  {id:'truck-chassis',x,z:mid,hx:TRUCK.half,hz:body,y0:0,y1:TRUCK.deck-.01},
  {id:'tail-lift',x,z:z+(TRUCK.sill+TRUCK.tail)/2,hx:1.17,hz:(TRUCK.tail-TRUCK.sill)/2,y0:1.04,y1:TRUCK.deck-.01},
  ...[-1,1].map(s=>({id:'truck-side',x:x+s*1.18,z:mid+.05,hx:.065,hz:body-.1,y0:TRUCK.deck,y1:3.8})),
  {id:'truck-bulkhead',x,z:z-.5,hx:TRUCK.half,hz:1.6,y0:TRUCK.deck,y1:3.8},
 ];
}
/** Nobody drives into the tail while the driver is working there. */
export const tailZone=(z:number):Solid=>({id:'tail-busy',x:TRUCK.x,z:z+(TRUCK.sill+TRUCK.tail)/2,hx:1.17,hz:(TRUCK.tail-TRUCK.sill)/2,y0:0,y1:3.4});
export const truckSupport=(z:number):Support=>({id:'truck',label:'truck deck',x:TRUCK.x,z:z+(TRUCK.tail+2)/2,hx:1.1,hz:(TRUCK.tail-2)/2,y:TRUCK.deck});
export type Leg='unload'|'collect'|'bring'|'load';
export const LEG_FOR_PHASE:Partial<Record<string,Leg>>={delivery:'unload',collect:'collect','strike-delivery':'bring',dispatch:'load'};
export const LEG_DROP:Record<Leg,'laydown'|'store'|'truck'>={unload:'laydown',collect:'store',bring:'laydown',load:'truck'};
export const LEG_START:Record<Leg,StillagePose>={
 unload:ON_LIFT,collect:{x:LAYDOWN.x,z:LAYDOWN.z,y:0,yaw:LAYDOWN.yaw},bring:{x:STORE.x,z:STORE.z,y:0,yaw:STORE.yaw},load:{x:LAYDOWN.x,z:LAYDOWN.z,y:0,yaw:LAYDOWN.yaw},
};
const turn=(a:number,b:number)=>{let d=Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));if(d>Math.PI/2)d=Math.PI-d;return d;};
const faces=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
/** Is the stillage really delivered? Checks the place, not a button press. */
export function delivered(leg:Leg,s:StillagePose,carrying:boolean):boolean{
 if(carrying)return false;const to=LEG_DROP[leg];
 if(to==='truck')return s.y===TRUCK.deck&&Math.abs(s.x-TRUCK.x)<.25&&turn(s.yaw,0)<.12&&s.z<ON_LIFT.z+.25&&s.z>ON_LIFT.z-.5;
 const b=to==='laydown'?LAYDOWN:STORE;return s.y===0&&Math.hypot(s.x-b.x,s.z-b.z)<b.reach&&faces(s.yaw,b.yaw)<.3;
}
export const parked=(p:{x:number;z:number;speed:number;fork:number;tilt?:number})=>Math.abs(p.speed)<.05&&p.fork<.4&&Math.abs(p.tilt??0)<.02&&Math.hypot(p.x-PARK.x,p.z-PARK.z)<PARK.reach;
export const clearOfTail=(p:{x:number;z:number})=>p.z>TAIL_EDGE+4.4||Math.abs(p.x-TRUCK.x)>4.2;
/** The dollies Assist has a route to: the one the driver presents on the lift, or
 * one on the ground, standing roughly the way round its bay is marked. Anything
 * else is for the player's own hands. */
export function assistReaches(leg:Leg,s:StillagePose):boolean{
 if(leg==='unload')return s.y>1&&turn(s.yaw,0)<.12&&Math.abs(s.x-TRUCK.x)<.35;
 const from=leg==='bring'?STORE:LAYDOWN;return s.y<.05&&faces(s.yaw,from.yaw)<.35&&Math.hypot(s.x-from.x,s.z-from.z)<1.2;
}
/** Routes for the optional assist, always starting from the machine's axle. */
export function assistPlan(leg:Leg,part:'fetch'|'deliver'|'park',s:StillagePose,from:Pt):AssistStep[]{
 // The driver always presents the load on the lift, so aim there, not at
 // wherever it still is inside the body when the machine sets off.
 if(leg==='unload'&&part==='fetch'&&s.y>1&&Math.abs(s.z-ON_LIFT.z)>.6)s=ON_LIFT;
 const drive=(pts:Pt[],reverse=false,speed?:number,forks?:OnTheMove):AssistStep=>({kind:'drive',path:route(pts),reverse,...speed?{speed}:{},...forks?{forks}:{}}),up:OnTheMove={top:TRAVEL.empty},off:OnTheMove={...up,from:1.6},home0:OnTheMove={...up,end:F25.restTop,by:2.2};
 const F=(x:number,z:number):Pt=>({x,z}),fork=(top:number):AssistStep=>({kind:'fork',top});
 const pick=STILLAGE.hz+F25.face+.012-F25.frontAxle,low=STILLAGE.slab-.02,high=TRUCK.deck+STILLAGE.slab-.012,over=TRUCK.deck+STILLAGE.slab+.1,carry=STILLAGE.slab+TRAVEL.load; // axle to stillage centre with forks home
 // Backstage bay to heading south along the service road.
 const south=(end:number)=>[drive([from,F(-6.4,PARK.z),F(-6.4,-11.9)],true,undefined,up),drive([F(-6.4,-11.9),F(-6.6,-6),F(-7.6,1),F(-8.3,4),F(-8.3,end)],false,undefined,up)];
 // A dolly stands however it was set down, so come in along its own channels:
 // `line` is that line at a given x, `home` the axle with the forks right in.
 const ux=Math.sin(s.yaw),uz=Math.cos(s.yaw),line=(x:number):Pt=>F(x,s.z+(x-s.x)*uz/ux),home=F(s.x-ux*pick,s.z-uz*pick),runIn=F(s.x-ux*(pick+3.4),s.z-uz*(pick+3.4));
 const east=():AssistStep[]=>[drive([F(-8.3,8.3),line(-8.3),line(-11.8)],true,undefined,up),fork(low),drive([line(-11.8),home],false,.8)];
 if(part==='fetch'){
  if(leg==='unload')return [drive([from,F(-6.4,PARK.z),F(-6.4,-11.9)],true,undefined,up),drive([F(-6.4,-11.9),F(-6.6,-6),F(-6.6,2),F(-4.8,7.2),F(-4.8,11.4),F(-11,11.4),F(-11,5.8)],false,undefined,up),fork(high),drive([F(-11,5.8),F(s.x,s.z+pick)],false,.8),{kind:'pick'},fork(over)];
  if(leg==='bring')return [drive([from,F(-3,PARK.z),F(-9,STORE.z),F(-11,STORE.z)],true,undefined,up),fork(low),drive([F(-11,STORE.z),runIn,home],false,.9),{kind:'pick'},fork(carry)];
  return [...south(8.3),...east(),{kind:'pick'},fork(carry)];
 }
 // Raise it clear before moving off: a load never travels skimming the floor.
 if(part==='deliver'){
  if(leg==='unload')return [fork(over),drive([from,F(-11,LAYDOWN.z),F(-15.2,LAYDOWN.z)],true),fork(carry),drive([F(-15.2,LAYDOWN.z),F(LAYDOWN.x-pick,LAYDOWN.z)]),{kind:'drop'}];
  if(leg==='collect')return [fork(carry),drive([from,F(-11.6,from.z)],true),drive([F(-11.6,from.z),F(-7.6,from.z),F(-7.6,STORE.z),F(STORE.x-pick,STORE.z)]),{kind:'drop'}];
  if(leg==='bring')return [fork(carry),drive([from,F(-10.8,STORE.z)],true),drive([F(-10.8,STORE.z),F(-6.8,STORE.z),F(-6.9,-6),F(-7.6,1),F(-8.3,4),F(-8.3,8.3)]),drive([F(-8.3,8.3),F(-8.3,LAYDOWN.z),F(-12.4,LAYDOWN.z)],true),drive([F(-12.4,LAYDOWN.z),F(LAYDOWN.x-pick,LAYDOWN.z)]),{kind:'drop'}];
  return [fork(carry),drive([from,F(-11,from.z),F(-11,10)],true),fork(over),drive([F(-11,10),F(TRUCK.x,ON_LIFT.z+pick)],false,.8),{kind:'drop'}];
 }
 if(leg==='collect')return [drive([from,F(-10.8,STORE.z)],true,undefined,off),drive([F(-10.8,STORE.z),F(-9,STORE.z),F(-3.2,PARK.z),F(PARK.x+.78,PARK.z)],false,undefined,home0),fork(F25.restTop)];
 if(leg==='load')return [drive([from,F(-11,7)],true),fork(.18)];
 return [drive([from,F(-12.2,from.z)],true,undefined,off),drive([F(-12.2,from.z),F(-7.6,from.z),F(-7.6,PARK.z),F(PARK.x+.78,PARK.z)],false,undefined,home0),fork(F25.restTop)];
}
/** Folded sections lie flat, one on another, exactly as in the main Mojo job. */
export const stackY=(i:number)=>PIT_DOLLY_VISUAL.deckY+i*PIT_DOLLY_VISUAL.stackStep;
/** Hardware tin rides on top of the folded stack. */
export const TIN_ON_STACK={x:-.26,y:stackY(3)+.115,z:0} as const;
/** Camera bearing and height for a carry. It follows from the open yard side, and
 * swings round to the crowd side as the pair step down to the bays, so no fence
 * or gate leaf stands between it and the section anywhere on the way. */
export function carryView(p:{x:number;z:number}):readonly [number,number]{const u=p.x>-1?Math.max(0,Math.min(1,(1.75-p.z)/1.5)):0,k=u*u*(3-2*u);return [-.9+1.3*k,.62];}

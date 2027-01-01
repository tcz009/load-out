import {expect,type Page} from '@playwright/test';
import {Hands,type HandsOn} from './forklift-hands';
import type {Held} from './forklift-driver';
import {pedestrianRoute,type PedestrianSolid} from '../../src/render/pedestrian-nav';
import {CARS,type CarKind} from '../../src/site-service/car-park-data';
import {at,carBoxes,overlaps,type Area,type CarStep,type Pose} from '../../src/site-service/car-paths';
import {solidsOf} from '../../src/site-service/car-park';
import {initialCarPark,leaveAndReturn,parkApproach,ROW,MARKS} from '../../src/site-service/car-park-slice-plan';
/** Plays Car Park Open with real hands: the stick (or W A S D), the barrier lever
 * and the round button. It reads only what the scene says about itself and never asks the crew. */
const JOB='.car-park-shift',KIND:Record<string,CarKind>={'blue-hatch':'hatchback','silver-estate':'estate'};
type Data=Record<string,string>;
export const carParkData=(page:Page)=>page.locator(JOB).evaluate(e=>({...(e as HTMLElement).dataset}) as Data);
const cars=(d:Data)=>Object.entries(JSON.parse(d.carPositions) as Record<string,Pose>).flatMap(([id,p])=>carBoxes(KIND[id],p).map((b,i)=>({...b,id:id+i})));
/** Nobody is ever inside a car or somebody else, and no two cars touch. */
/** The guard dog, without its tail. */
const dogOf=(d:Data)=>{if(!d.dog)return [];const [x,z,yaw]=d.dog.split(',').map(Number);return [{id:'the guard dog',x,z,hx:.18,hz:.44,yaw}];};
export function nobodyInside(d:Data){
 const people=(JSON.parse(d.people) as number[][]).map(([x,z],i)=>({id:'person'+i,x,z,hx:.15,hz:.15} as Area&{id:string})),all=[...cars(d),...dogOf(d)];
 for(const [i,a] of people.entries()){for(const b of all)if(overlaps(a,b))throw new Error(a.id+' is inside '+b.id+': '+JSON.stringify(d));for(const b of people.slice(i+1))if(overlaps(a,b))throw new Error(a.id+' is inside '+b.id+': '+JSON.stringify(d));}
 for(const a of all)for(const b of all)if(a.id.slice(0,-1)<b.id.slice(0,-1)&&overlaps(a,b))throw new Error(a.id+' is inside '+b.id+': '+JSON.stringify(d));
}
/** The way round everything that stands in the car park. */
function wayTo(d:Data,from:{x:number;z:number},to:{x:number;z:number}){
 const kit=JSON.parse(d.kitLedger) as Record<string,string[]>,cones=Object.entries(kit).filter(([id,w])=>w[0]==='ground'&&id.startsWith('cone')).length;
 const park=initialCarPark();park.cage.open=true;const stood=MARKS.filter(m=>m.kind==='cone'?cones>0:kit.bollard1?.[0]==='ground').map(m=>({id:m.id,x:m.x,z:m.z,halfX:.23,halfZ:.23}));
 const box=(b:Area&{id:string}):PedestrianSolid=>({id:b.id,x:b.x,z:b.z,halfX:b.hx,halfZ:b.hz,yaw:b.yaw}),men=(JSON.parse(d.people) as number[][]).filter(([x,z])=>Math.hypot(x-from.x,z-from.z)>.05).map(([x,z],i)=>({id:'m'+i,x,z,halfX:.24,halfZ:.24}));
 const all=[...solidsOf(park).filter(b=>b.y1>.1).map(box),{id:'cabin',x:7,z:2,halfX:1.5,halfZ:1.365},...cars(d).map(box),...dogOf(d).map(box),...stood,...men].filter(s=>Math.hypot(s.x-to.x,s.z-to.z)>.9||/^gate|^cage/.test(s.id));
 return pedestrianRoute(from,to,all,.5)??pedestrianRoute(from,to,all,.33)??pedestrianRoute(from,to,all)??pedestrianRoute(from,to,all,.2)??[from,to];
}
/** Which way to push so the car follows the arrows: the back axle chases a point a little further along. */
class Eyes{
 private at=0;private stuck=0;private last=0;private back=0;
 constructor(private kind:CarKind,private path:CarStep[]){}
 hand(p:Pose&{speed:number},clock:number){
  const path=this.path,rear=(q:Pose)=>at(q,0,CARS[this.kind].rear),r=rear(p);
  while(this.at+1<path.length&&path[this.at+1].reverse===path[this.at].reverse&&Math.hypot(rear(path[this.at+1]).x-r.x,rear(path[this.at+1]).z-r.z)<=Math.hypot(rear(path[this.at]).x-r.x,rear(path[this.at]).z-r.z)+.001)this.at++;
  const turnAt=path.findIndex((q,i)=>i>this.at&&q.reverse!==path[this.at].reverse),end=turnAt<0?path.length-1:turnAt-1,gear=path[this.at].reverse?-1:1;
  if(turnAt>0&&this.at>=end-2){this.at=turnAt+1;return {throttle:0,steer:0,lift:0};}
  // Not getting anywhere: go back a bit and have another go.
  if(Math.abs(p.speed)>.15)this.stuck=clock;if(clock-this.stuck>2&&clock>this.back){this.back=clock+1.6;this.stuck=clock+1.6;this.at=Math.max(0,this.at-25);}if(clock<this.back)return {throttle:-gear*.8,steer:0,lift:0};
  // Gone past where it had to be: back up and come at it again.
  if(turnAt<0&&this.at===end&&gear>0){const e=rear(path[end]),h=path[end].heading;if((r.x-e.x)*Math.sin(h)+(r.z-e.z)*Math.cos(h)>.1){this.back=clock+2.2;this.stuck=clock+2.2;this.at=Math.max(0,this.at-60);return {throttle:-.8,steer:0,lift:0};}}
  let i=this.at;while(i<end&&Math.hypot(rear(path[i]).x-r.x,rear(path[i]).z-r.z)<2)i++;const goal=i===end?at(path[i],0,CARS[this.kind].rear+gear*1.2):rear(path[i]),dx=goal.x-r.x,dz=goal.z-r.z,c=Math.cos(p.heading),s=Math.sin(p.heading),left=dx*c-dz*s;
  const want=Math.atan(2*left*2.6/Math.max(.3,dx*dx+dz*dz))*180/Math.PI/CARS[this.kind].lock;this.last=want;return {throttle:gear*.8,steer:Math.max(-1,Math.min(1,-want)),lift:0};
 }
}
export type CarParkTell=(moment:string,data:Data)=>Promise<void>;
/** From where the job stands until `stop` says so, or until it is done. */
export async function playCarPark(page:Page,on:HandsOn='mixed',tell:CarParkTell=async()=>{},stop:(d:Data)=>boolean=()=>false,/** on foot, walk at the yellow pointer and nowhere else */pointer=false){
 const root=page.locator(JOB),told=new Set<string>(),say=async(k:string,d:Data)=>{if(!told.has(k)){told.add(k);await tell(k,d);}};const mine:HandsOn=on==='keys'?'keys':'mixed',keyed=(h:Held):Held=>on!=='keys'?h:{throttle:Math.abs(h.throttle)>.35?Math.sign(h.throttle):0,steer:Math.abs(h.steer)>(d0?.wave?.2:.35)?Math.sign(h.steer):0,lift:h.lift};let d0:Data|null=null,seen='',since=0,stage='',begun=0,part='',hands=await Hands.on(page,JOB,mine),eyes:Eyes|null=null,car='',route:{x:number;z:number}[]=[],goal='',moved=0,was={x:0,z:0},side=0;
 /** The lever on the screen, held until the arm is there. */
 const slide=async(way:string)=>{const was=await root.getAttribute('data-phase'),b=(await root.locator('[data-pt-hold='+way+']').boundingBox())!;await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();try{await expect(root).not.toHaveAttribute('data-phase',was!,{timeout:90_000});}finally{await page.mouse.up();}};
 try{for(;;){
  const s=await hands.look(),d=s.data;d0=d;expect(d.lastCollision,'refused').toBe('');nobodyInside(d);await say(d.phase+(['park','leave','check','raise-in','raise-out','enter','exit'].includes(d.phase)?'-'+d.activeCar:''),d);
  if(d.phase==='complete'||stop(d))return;
  // Getting nowhere for a good while is a fault, whoever's it is. Say where.
  const sign=[d.phase,d.activeCar,d.busy,d.foot,d.wave,d.goal,d.walking,d.gateAngle,d.carPositions].join();if(sign!==seen){seen=sign;since=s.clock;}else if(s.clock-since>25)throw new Error('Nothing moves: '+JSON.stringify(d));if(d.phase+d.activeCar+d.goal!==stage){stage=d.phase+d.activeCar+d.goal;begun=s.clock;}else if(s.clock-begun>90)throw new Error('Too long at this: '+JSON.stringify({d,route}));
  // Somebody else to move, or a car: a fresh thumb on the stick, as anybody would have to.
  const now=d.phase==='park'||d.phase==='leave'?d.phase+d.activeCar:d.phase==='setup'||d.phase==='pack'?d.phase:'lee';if(now!==part){if(part){await hands.letGo();hands=await Hands.on(page,JOB,mine);}part=now;}
  if(d.arm){if(on==='screen'){await hands.letGo();await slide(d.arm);hands=await Hands.on(page,JOB,mine);}else await hands.hold({throttle:0,steer:0,lift:d.arm==='up'?1:-1});continue;}
  if(d.wave){
   const [x,z,heading,speed]=d.wave.split(',').map(Number),kind=KIND[d.activeCar],key=d.phase+d.activeCar;
   if(car!==key){car=key;const bay=ROW.bays[d.activeCar==='blue-hatch'?0:1].pose;eyes=new Eyes(kind,d.phase==='park'?parkApproach(kind,bay):leaveAndReturn(kind,bay));}
   await hands.hold(keyed(eyes!.hand({x,z,heading,speed},s.clock)));continue;
  }
  const to=JSON.parse(d.goal) as {id:string;x:number;z:number}|null;if(!to||!d.foot||d.busy==='true'){await hands.hold({throttle:0,steer:0,lift:0});goal='';continue;}
  const [x,z]=d.foot.split(',').map(Number),me={x,z},far=Math.hypot(to.x-x,to.z-z);
  if(far<1.3){
   if(/^raise|^lower/.test(to.id)){if(on==='screen'){await hands.letGo();await slide(to.id.startsWith('raise')?'up':'down');hands=await Hands.on(page,JOB,mine);}else await hands.hold({throttle:0,steer:0,lift:to.id.startsWith('raise')?1:-1});continue;}
   await hands.letGo();await say('near-'+to.id.split(':')[0],d);
   const button=root.locator('.cp-actions button');if(on==='keys')await page.keyboard.press(' ');else await button.click({timeout:20_000});
   await expect(root).not.toHaveAttribute('data-goal',d.goal,{timeout:60_000});hands=await Hands.on(page,JOB,mine);goal='';continue;
  }
  // Look for the way again now and then, and at once when something is in the way.
  if(goal!==to.id||s.clock-moved>1.2){route=wayTo(d,me,to).slice(1);if(goal===to.id)side=side>0?-1:1;else side=0;goal=to.id;moved=s.clock;was=me;}
  if(Math.hypot(was.x-x,was.z-z)>.35){moved=s.clock;was=me;}
  while(route.length>1&&Math.hypot(route[0].x-x,route[0].z-z)<.3)route.shift();
  const led=pointer&&d.lead?d.lead.split(',').map(Number):null,next=led?{x:led[0],z:led[1]}:route[0]??to;if(led)side=0;const way=Math.atan2(next.x-x,next.z-z)-Number(d.sight)+(side&&s.clock-moved<.5&&Math.hypot(was.x-x,was.z-z)<.2?side*.9:0),push=Math.min(1,.45+far*.3);
  await hands.hold(keyed({throttle:Math.cos(way)*push,steer:-Math.sin(way)*push,lift:0}));
 }}finally{await hands.letGo();}
}

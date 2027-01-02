import {Crosser,PERSON,SHIFTS,lampById,onSpot,solidsOf,type Block,type ShiftPlan,type Walkway} from '../scissor/scissor-plan';
import type {Spot} from '../scissor/scissor-motion';
import {TowerMotion,TowerPusher,onTower,pushedRect,type TowerInput} from '../tower/tower-motion';
import {overlaps,wrapAngle,type Pt,type Solid} from './forklift-motion';
import {coneSolid} from './ticket-plan';
import type {Stage} from './training';
/** Working at height, driven: the mobile tower pushed under a lamp, its four
 * brakes on, up the inside, one lamp tightened, down, brakes off and away.
 * GUESS: all of it: one person may push it, the way the brakes are gone round,
 * that it is climbed from inside, and the order. */
export type HeightCourse={shift:ShiftPlan;lamp:number;start:Spot;park:Spot;cones:readonly Pt[]};
const PI=Math.PI,gate=(x:number,z:number,half:number):Pt[]=>[{x,z:z-half},{x,z:z+half}],hall=(blocks:readonly Block[],lamp:number,walk:Walkway|null):ShiftPlan=>({id:1,name:'',brief:'',lamps:[lamp],blocks,walk,doors:null,ring:.5,spot:.2,creep:0});
export const HEIGHT_COURSES:Record<Stage,HeightCourse>={
 practice:{shift:hall(SHIFTS[0].blocks,1,null),lamp:1,start:{x:6.4,z:6,heading:-2.3},park:{x:3.4,z:5.6,heading:PI},cones:gate(4.4,4.3,1.65)},
 assessment:{shift:hall(SHIFTS[0].blocks.filter(b=>b.x>-7),2,{from:{x:1.35,z:3.4},to:{x:1.35,z:10},wait:4,start:.3}),lamp:2,start:{x:7.4,z:6,heading:-PI/2},park:{x:-3.6,z:5.8,heading:PI},cones:[...gate(5,5.7,1.5),...gate(-.9,4.6,1.5)]},
 contract:{shift:hall(SHIFTS[1].blocks,2,{from:{x:1.35,z:3.4},to:{x:1.35,z:12.4},wait:3,start:.3}),lamp:2,start:{x:7.6,z:6.2,heading:-PI/2},park:{x:-4.1,z:6.2,heading:PI},cones:gate(-.9,4.6,1.35)},
};
/** Square to the stage, just behind the lamp. */
export const towerSpot=(c:HeightCourse):Spot=>{const l=lampById(c.lamp);return {x:l.x,z:l.z+.75,heading:PI};};
export const heightSolids=(c:HeightCourse):Solid[]=>solidsOf(c.shift);
export const towerParked=(c:HeightCourse,p:{x:number;z:number;heading:number})=>onSpot(p,c.park,{across:.45,along:.55,yaw:.4})||onSpot(p,{...c.park,heading:c.park.heading+PI},{across:.45,along:.55,yaw:.4});
export type HeightPart='push'|'brakes'|'climb'|'work'|'down'|'off'|'home'|'done';
export type HeightTold={kind:'cone'|'hit'|'cut'|'loose'|'braked'|'locked'|'unlocked'|'kick'|'rung'|'top'|'foot'|'hatch'|'worked'|'moved';id?:string;hard?:boolean};
export type HeightJob={c:HeightCourse;m:TowerMotion;fixed:Solid[];cones:Solid[];cross:Crosser|null;part:HeightPart;/** 0 to 1 through the lamp */work:number;/** the lamp is done */done:boolean;told:HeightTold[]};
export const newHeightJob=(stage:Stage):HeightJob=>{const c=HEIGHT_COURSES[stage];return {c,m:new TowerMotion(c.start),fixed:heightSolids(c),cones:c.cones.map(coneSolid),cross:c.shift.walk?new Crosser(c.shift.walk):null,part:'push',work:0,done:false,told:[]};};
/** GUESS: seconds to do the lamp up. */
export const TIGHTEN=2.4;
const inWay=(j:HeightJob)=>(x:number,z:number,gap:number)=>overlaps(pushedRect(j.m.pose),{x,z,hx:PERSON+gap,hz:PERSON+gap,yaw:0});
export const partOf=(j:HeightJob):HeightPart=>{const m=j.m;if(j.done)return m.way>0?'down':!m.loose||m.round>0?'off':'home';if(m.atop)return 'work';if(m.way>0||m.locked&&!m.round)return 'climb';return onTower(m.pose,towerSpot(j.c))&&m.stopped||m.round>0?'brakes':'push';};
export function runHeight(j:HeightJob,dt:number,i:TowerInput){
 if(j.part==='done')return;const {m,c}=j,was=j.part;let input=i;
 // Nowhere near the lamp, brakes on is no use to anybody; and the lamp is the button's job up there.
 if(was==='work'||was==='climb'||was==='down'||was==='home'&&!m.round||was==='push'&&!m.round)input={...i,hold:false};
 if(!j.done&&was==='climb'&&m.way<=0&&i.hold)input={...i,hold:false};
 m.step(dt,input,[...j.fixed,...j.cones,...j.cross?[j.cross.solid()]:[]]);
 for(const e of m.events.splice(0)){if(e.kind!=='bump'){j.told.push({kind:e.kind});continue;}const hard=e.hit>.25;j.told.push({kind:e.id.startsWith('cone')?'cone':e.id==='person'?'cut':'hit',id:e.id,hard});}
 if(j.cross?.step(dt,inWay(j)))j.told.push({kind:'cut',hard:true});
 if(was==='work'){j.work=Math.min(1,Math.max(0,j.work+(i.hold?dt/TIGHTEN:-dt*.5)));if(j.work>=1){j.done=true;j.told.push({kind:'worked'});}}
 // The last metre into a box draws itself straight, only while it is being pushed there.
 const spot=j.done?c.park:towerSpot(c),p=m.pose;if((was==='push'||was==='home')&&Math.abs(p.speed)>.1){const back=Math.abs(wrapAngle(p.heading-spot.heading))>PI/2,h=back?spot.heading+PI:spot.heading,yaw=wrapAngle(p.heading-h),dx=p.x-spot.x,dz=p.z-spot.z,cs=Math.cos(h),sn=Math.sin(h),across=dx*cs-dz*sn,along=dx*sn+dz*cs;
  if(Math.hypot(across,along)<1.9&&Math.abs(yaw)<.7&&Math.abs(across)<.9&&(j.done||!back)){const k=Math.min(1,Math.abs(p.speed)*1.5)*dt,o=Math.max(-.2*k,Math.min(.2*k,-across)),old={x:p.x,z:p.z,heading:p.heading};p.x+=cs*o;p.z-=sn*o;p.heading=wrapAngle(p.heading+Math.max(-.34*k,Math.min(.34*k,-yaw)));if(!m.clear([...j.fixed,...j.cones,...j.cross?[j.cross.solid()]:[]]))Object.assign(p,old);}}
 j.part=partOf(j);if(j.part==='home'&&m.stopped&&towerParked(c,p))j.part='done';
}
/** What the crew do next, with the same stick, lever and button. */
export class HeightCrew{
 private push=new TowerPusher();private for='';
 next(dt:number,j:HeightJob,budget=4):{input:TowerInput;lost:boolean}{
  const {m,c}=j,o:TowerInput={throttle:0,steer:0,climb:0,hold:false};if(this.for!==String(j.done)){this.for=String(j.done);this.push=new TowerPusher();}
  // Left with some brakes on and some off, or on in the wrong place: that first.
  if(j.part==='brakes'||j.part==='off')return {input:{...o,hold:true},lost:false};
  if(j.part==='work')return {input:{...o,hold:true},lost:false};
  if(j.part==='climb')return {input:{...o,climb:1},lost:false};if(j.part==='down')return {input:{...o,climb:-1},lost:false};if(j.part==='done')return {input:o,lost:false};
  const x=j.cross,near=x&&Math.hypot(x.x-m.pose.x,x.z-m.pose.z)<3.4,ahead=near&&((x.x-m.pose.x)*Math.sin(m.pose.heading)+(x.z-m.pose.z)*Math.cos(m.pose.heading))>.2;if(x&&!x.walking)x.stay(1);
  /* and room is left where somebody stands waiting to cross */const stand=x?[x.path.from,x.path.to].map(q=>({...x.solid(),...q})).filter(q=>!overlaps(pushedRect(m.pose),{...q,yaw:0})):[],i=this.push.next(dt,m,j.done?c.park:towerSpot(c),[...j.fixed,...j.cones,...stand],budget);if(ahead&&x.walking)return {input:o,lost:this.push.lost};return {input:{...o,...i},lost:this.push.lost};
 }
}

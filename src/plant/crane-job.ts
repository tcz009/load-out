import {CraneAssist,CraneMotion,under,type CraneInput} from '../crane/crane-motion';
import {CRANE_COURSES,PROOF,TRUSS,craneHome,craneMark,craneSolids,type CraneCourse} from './crane-ticket-plan';
import {GUESSES} from './ticket-plan';
import type {Stage} from './training';
import type {Solid} from './forklift-motion';
/** One lift from start to finish, without a picture: the rules the ticket, the crew's help and the tests all share. */
export type CranePart='legs'|'hook'|'lift'|'carry'|'home'|'done';
export type CraneTold={kind:'hit'|'touch'|'off'|'hooked'|'up'|'steady'|'down'|'top'|'limit'|'legs';id?:string;off?:number};
export type CraneJob={stage:Stage;c:CraneCourse;m:CraneMotion;solids:Solid[];part:CranePart;/** 0 to 1 */legs:number;proof:number;/** seconds it has stood on its mark */rest:number;told:CraneTold[];lastHit:number;time:number};
export const newCraneJob=(stage:Stage):CraneJob=>{const c=CRANE_COURSES[stage];return {stage,c,m:new CraneMotion(c.start,c.load,TRUSS,c.deck?[c.deck]:[]),solids:craneSolids(c),part:'legs',legs:0,proof:0,rest:0,told:[],lastHit:-9,time:0};};
const pilot=new CraneAssist(),STILL:CraneInput={swing:0,out:0,hoist:0};
/** GUESS: how long the legs take. */
const LEGS=1.8;
/** Where the hook has to go now. */
export const craneTarget=(j:CraneJob)=>j.part==='hook'?{x:j.m.load.x,z:j.m.load.z}:j.part==='carry'||j.part==='lift'?{x:j.c.mark.x,z:j.c.mark.z}:null;
export function runCrane(j:CraneJob,dt:number,ask:CraneInput,hold:boolean){
 if(j.part==='done')return;const {m,c}=j;let input={...ask};j.time+=dt;
 if(j.part==='legs'){j.legs=Math.min(1,Math.max(0,j.legs+(hold?dt/LEGS:-dt*.6)));if(j.legs<1)return;j.part='hook';j.told.push({kind:'legs'});return;}
 if(j.part==='lift'){
  // Just off the floor, and no further until it hangs still.
  const up=m.load.y-m.floor(m.load.x,m.load.z).y;input.swing=input.out=0;if(m.flying&&up>PROOF.high&&input.hoist>0)input.hoist=0;
  if(m.flying&&up>.08&&m.sway<PROOF.still&&Math.hypot(m.pose.vs*m.pose.r,m.pose.vr)<.05)j.proof=Math.min(1,j.proof+dt/PROOF.time);else if(!m.flying)j.proof=0;
  if(j.proof>=1){j.part='carry';j.told.push({kind:'steady'});}
 }else if(Math.hypot(input.swing,input.out)<.08){
  // Hands off the stick and nearly over it: it finds the middle by itself, slowly.
  const t=craneTarget(j),g=m.hook;if(t&&Math.hypot(t.x-g.x,t.z-g.z)<.75){const a=pilot.next(m,{...t,h:m.pose.h,high:0}).input;input.swing=Math.max(-.22,Math.min(.22,a.swing));input.out=Math.max(-.22,Math.min(.22,a.out));}
 }
 m.step(dt,input,j.solids);
 for(const e of m.events.splice(0)){
  if(e.kind==='bump'){const hard=e.hit>GUESSES.boomKnock&&j.time-j.lastHit>1;if(hard)j.lastHit=j.time;j.told.push({kind:hard?'hit':'touch',id:e.id});}
  else if(e.kind==='down'){const at=craneMark(c,m.load,j.stage);if(j.part==='carry'&&!at.ok){/* straight back down where it came from is nobody's mistake */if(Math.hypot(m.load.x-c.load.x,m.load.z-c.load.z)>1)j.told.push({kind:'off',off:at.off});j.part='lift';j.proof=0;}else j.told.push({kind:'down',off:at.off});}
  else j.told.push({kind:e.kind});
 }
 if(j.part==='hook'&&m.catches(dt)){m.events=[];j.part='lift';j.proof=0;j.told.push({kind:'hooked'});}
 if(j.part==='carry'&&!m.flying){j.rest+=dt;if(j.rest>.6){m.letGo();j.part='home';}}else j.rest=0;
 if(j.part==='home'&&m.still&&craneHome(c,m.pose))j.part='done';
}
/** What the crew do next, with the same stick, lever and button. */
export function craneMove(j:CraneJob):{input:CraneInput;hold:boolean}{
 const {m,c,part}=j;if(part==='legs')return {input:STILL,hold:true};if(part==='done')return {input:STILL,hold:false};
 if(part==='hook')return {input:pilot.next(m,{x:m.load.x,z:m.load.z,h:m.eye.y,high:m.pose.h<3.2&&Math.hypot(m.hook.x-m.load.x,m.hook.z-m.load.z)>.5?3.4:m.eye.y}).input,hold:false};
 if(part==='lift')return {input:{...STILL,hoist:m.flying&&m.load.y-m.floor(m.load.x,m.load.z).y>.32?0:.45},hold:false};
 if(part==='carry'){if(!m.flying)return {input:STILL,hold:false};const a=pilot.next(m,{x:c.mark.x,z:c.mark.z,h:c.mark.y+TRUSS.below-.12,high:c.high+TRUSS.below}).input;return {input:{...a,hoist:a.hoist<0?Math.max(a.hoist,-.1-(m.load.y-c.mark.y)*.9):a.hoist},hold:false};}
 // Hook straight up first, then round.
 const up=m.pose.h<3.6,far=pilot.next(m,{...over0(c),h:c.start.h,high:4.2}).input;return {input:up?{...STILL,hoist:1}:far,hold:false};
}
const over0=(c:CraneCourse)=>under(c.start.slew,c.start.r);

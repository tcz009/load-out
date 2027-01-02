import type {Page} from '@playwright/test';
import {CHERRY_COURSES} from '../../src/plant/cherry-ticket-plan';
import {craneMove,newCraneJob,type CranePart} from '../../src/plant/crane-job';
import {HeightCrew,newHeightJob,type HeightPart} from '../../src/plant/height-job';
import {coneSolid} from '../../src/plant/ticket-plan';
import type {Stage} from '../../src/plant/training';
import {ALL} from '../../src/tower/tower-motion';
import {playShift} from './roof-lamps-player';
import {Fingers,teleHands} from './telehandler-player';
/** Plays the cherry picker, tower and crane tickets with real hands: a stick,
 * the lever and the one button to hold. It reads what the scene says about
 * itself, decides like the crew would, and never asks them. */
export type On='mixed'|'keys'|'touch';export type Tell=(part:string)=>Promise<void>;
const RUN='.ticket-run',sleep=(page:Page)=>page.waitForTimeout(16);
const read=(page:Page)=>page.locator(RUN).evaluate(e=>({...(e as HTMLElement).dataset}) as Record<string,string>);
const once=(tell:Tell)=>{const told=new Set<string>();return async(p:string)=>{if(!told.has(p)){told.add(p);await tell(p);}};};
/** The button that is held, by a thumb or the space bar. */
async function grip(page:Page,touch:boolean){
 const f=touch?await Fingers.on(page):null;let on=false;
 return async(want:boolean)=>{if(want===on)return;on=want;if(!f){await (want?page.keyboard.down(' '):page.keyboard.up(' '));return;}if(!want){await f.lift(9);return;}const b=(await page.locator(RUN+' .sl-clamp').boundingBox())!;await f.put(9,{x:b.x+b.width/2,y:b.y+b.height/2});};
}
export async function driveCherry(page:Page,stage:Stage,on:On,tell:Tell){
 const c=CHERRY_COURSES[stage],say=once(tell);await playShift(page,{touch:on==='touch',limit:300_000,ticket:{shift:c.shift,home:c.home,cones:c.cones.map(coneSolid)},on:async(beat,_lamp,act)=>say(act||beat)});
}
export async function driveHeight(page:Page,stage:Stage,on:On,tell:Tell){
 const j=newHeightJob(stage),m=j.m,brain=new HeightCrew(),hands=await teleHands(page,RUN,on==='touch'),hold=await grip(page,on==='touch'),say=once(tell);let clock=-1,was='',since=Date.now();
 try{for(;;){
  const d=await read(page);if(d.phase!=='run')return;const [x,z,heading,speed,steer]=d.tower.split(',').map(Number);Object.assign(m.pose,{x,z,heading,speed,steer});[...d.brakes].forEach((b,i)=>{m.brakes[i]=b==='1';});m.round=Number(d.round);m.way=Number(d.way)*ALL;m.hatch=Number(d.hatch);j.done=d.lampdone==='true';j.part=d.part as HeightPart;
  if(j.cross&&d.crew){const [cx,cz,go,dir]=d.crew.split(',').map(Number),q=j.cross;q.u=Math.hypot(cx-q.path.from.x,cz-q.path.from.z);q.dir=dir<0?-1:1;q.wait=go?0:1;}
  const same=d.tower+d.way+d.round+d.work;if(was!==same){was=same;since=Date.now();}else if(Date.now()-since>30_000)throw new Error('Stuck: '+JSON.stringify(d));
  await say(d.part);if(d.part==='climb'&&Number(d.way)>.5)await say('rungs');const now=Number(d.clock),o=brain.next(clock<0?.03:Math.max(.005,Math.min(.3,now-clock)),j,1e9);clock=now;if(o.lost)throw new Error('No way: '+JSON.stringify(d));
  await hold(o.input.hold);await hands.push(o.input.steer,o.input.throttle);await hands.lever(2,'.pt-lift:not(.pt-reach)','r','f',o.input.climb);await sleep(page);
 }}finally{await hold(false).catch(()=>{});await hands.letGo();}
}
export async function driveCrane(page:Page,stage:Stage,on:On,tell:Tell){
 const j=newCraneJob(stage),m=j.m,hands=await teleHands(page,RUN,on==='touch'),hold=await grip(page,on==='touch'),say=once(tell);let was='',since=Date.now();
 try{for(;;){
  const d=await read(page);if(d.phase!=='run')return;const [slew,r,h,vs,vr,vh,sx,sz]=d.crane.split(',').map(Number),[x,y,z,yaw]=d.load.split(',').map(Number);Object.assign(m.pose,{slew,r,h,vs,vr,vh,sx,sz});Object.assign(m.load,{x,y,z,yaw});m.hooked=d.hooked==='true';m.flying=d.flying==='true';j.part=d.part as CranePart;
  const same=d.crane+d.load+d.legs+d.proof;if(was!==same){was=same;since=Date.now();}else if(Date.now()-since>30_000)throw new Error('Stuck: '+JSON.stringify(d));
  await say(d.part);if(d.sign)await say('sign-'+d.sign);const o=craneMove(j);await hold(o.hold);await hands.push(o.input.swing,o.input.out);await hands.lever(2,'.pt-lift:not(.pt-reach)','r','f',o.input.hoist);await sleep(page);
 }}finally{await hold(false).catch(()=>{});await hands.letGo();}
}

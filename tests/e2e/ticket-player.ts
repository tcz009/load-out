import {expect,type Page} from '@playwright/test';
import {SteadyDriver} from './forklift-driver';
import {Hands} from './forklift-hands';
import {F25,axle,overlaps,type ForkPose} from '../../src/plant/forklift-motion';
import {aimAt,LampHand} from '../../src/plant/lamp-focus';
import {CASES,FORK_COURSES,HOME,LIFT_COURSES,LIFT_HOME,coneSolid,forkSteps,hallSolids,liftParked,joinSteps,mayCross,yardSolids,type Driven,type ForkPart} from '../../src/plant/ticket-plan';
import {TELE_COURSES,teleShift} from '../../src/plant/tele-ticket-plan';
import {TeleAssist} from '../../src/telehandler/tele-assist';
import {teleHands} from './telehandler-player';
import {driveCherry,driveHeight,driveCrane} from './yard-players';
import type {Stage} from '../../src/plant/training';
import {ScissorAssist} from '../../src/scissor/scissor-assist';
import {LIFT,ScissorMotion,liftRect} from '../../src/scissor/scissor-motion';
import {Crosser,lampById,lampSpot,reachSide,type Walkway} from '../../src/scissor/scissor-plan';
/** Plays the two driven tickets with real hands: the stick or W A S D, R and F,
 * the space bar, and a drag across the picture for the lamp. It reads only what
 * the scene says about itself and never asks the crew. */
/** `touch`: a thumb on the stick and one on each lever, for the telehandler. */
type On='mixed'|'keys'|'touch';type Tell=(part:string)=>Promise<void>;
const RUN='.ticket-run',quiet:Tell=async()=>{};
export async function startTicket(page:Page,machine:Driven,stage:Stage){
 await page.locator('.plant-yard [data-ticket="'+machine+'"][data-plant-stage="'+stage+'"]').click({timeout:20_000});
 await expect(page.locator(RUN)).toHaveAttribute('data-rendered','true',{timeout:90_000});await expect(page.locator(RUN)).toHaveAttribute('data-stage',stage);
}
export async function driveTicket(page:Page,machine:Driven,stage:Stage,on:On='mixed',tell:Tell=quiet){
 await page.locator(RUN+' [data-tr=start]').click();await expect(page.locator(RUN)).toHaveAttribute('data-phase','run');
 await ({forklift:driveFork,scissor:driveLift,telehandler:driveTele,crane:driveCrane,height:driveHeight,cherry:driveCherry}[machine](page,stage,on,tell));
 await expect(page.locator(RUN)).toHaveAttribute('data-phase','done');await tell('done');await expect(page.locator(RUN)).toHaveAttribute('data-card','done',{timeout:60_000});
}
async function driveFork(page:Page,stage:Stage,on:On,tell:Tell){
 const c=FORK_COURSES[stage],hands=await Hands.on(page,RUN,on==='keys'?'keys':'mixed'),told=new Set<string>(),say=async(p:string)=>{if(!told.has(p)){told.add(p);await tell(p);}};let driver:SteadyDriver|null=null,part='',idle=0,tries=0,going=false,moved=0;
 try{for(;;){
  const s=await hands.look(),d=s.data;if(d.phase!=='run')return;const [x,z,heading,fork,speed,wheel]=d.fork.split(',').map(Number),[lx,lz,yaw]=d.load.split(',').map(Number),at={clock:s.clock,x,z,heading,fork,speed,wheel,carrying:d.carrying==='true',stillage:{x:lx,z:lz,y:0,yaw}};
  // Nobody is ever inside the machine, its load, anything standing in the yard, or somebody else.
  const men=[d.mate,d.crew].filter(Boolean).map(t=>t.split(',').map(Number)).map(q=>({x:q[0],z:q[1],hx:.2,hz:.2,yaw:0})),body={x:x+Math.sin(heading)*.19,z:z+Math.cos(heading)*.19,hx:F25.half,hz:1.33,yaw:heading};
  for(const a of men)for(const b of [body,{x:lx,z:lz,hx:CASES.hx,hz:CASES.hz,yaw},...yardSolids(c).map(q=>({...q,yaw:q.yaw??0})),...men.filter(o=>o!==a)])if(overlaps(a,b))throw new Error('Somebody is inside something: '+JSON.stringify({a,b,d}));
  const now=d.part as ForkPart,next=(!driver||!driver.step)&&now!==part;
  if(next){part=now;tries=0;const steps=forkSteps(c,now),pose={x,z,heading,fork,speed,steer:0,roll:0,tilt:0,shift:0};driver=new SteadyDriver(joinSteps(steps,pose)??steps,on==='keys',c.cargo).after(driver);idle=s.clock;await say(now);}
  else if(driver!.step)idle=s.clock;
  // Every move made and still not there: back off a little and come in again.
  else if(s.clock-idle>1.5){if(++tries>5)throw new Error('Stuck: '+JSON.stringify(d));driver=driver!.redo(axle({x,z,heading} as ForkPose))??new SteadyDriver(forkSteps(c,now),on==='keys',c.cargo).after(driver);idle=s.clock;}
  // Pushing and going nowhere, nose against something: back off and come in again, as anybody would.
  if(Math.abs(speed)>.04||driver!.step?.kind!=='drive'||d.crew&&going===false&&at.carrying)moved=s.clock;else if(s.clock-moved>3){if(++tries>5)throw new Error('Jammed: '+JSON.stringify(d));driver=driver!.redo(axle({x,z,heading} as ForkPose))??driver!.again(axle({x,z,heading} as ForkPose),tries)??driver;moved=s.clock;}
  driver!.span=hands.span;driver!.delay=hands.delay;let wait=false;const step=driver!.step;
  if(d.crew&&at.carrying&&step?.kind==='drive'&&Math.abs(Math.sin(heading))>.5&&c.walk){const [cx,cz,dir,left]=d.crew.split(',').map(Number),way=Math.sign(Math.sin(heading))*(step.reverse?-1:1),go=(cx-x)*way-(step.reverse?2.1:HOME+CASES.hz+.3)-hands.delay;if(go>=1.7)going=false;wait=go<1.7&&!going&&!mayCross({x:cx,z:cz,dir:dir as 1|-1,wait:left,path:c.walk},go,7,1.2);// Seen a gap and set off: nobody dithers half way.
   if(go<1.7&&!wait)going=true;if(wait)await say('wait');}
  if(d.sign)await say('sign-'+d.sign);
  const h=wait?driver!.rest(at):driver!.decide(at);if(d.view==='chase'&&Math.abs(Number(d.facing))>1)throw new Error('The picture has swung round the machine: '+JSON.stringify(d));await hands.hold(h);
 }}finally{await hands.letGo();}
}
async function driveLift(page:Page,stage:Stage,on:On,tell:Tell){
 const c=LIFT_COURSES[stage],lamp=lampById(c.lamp),m=new ScissorMotion(LIFT_HOME.x,LIFT_HOME.z,LIFT_HOME.heading),solids=[...hallSolids(c),...c.cones.map(coneSolid)],root=page.locator(RUN),told=new Set<string>(),say=async(p:string)=>{if(!told.has(p)){told.add(p);await tell(p);}};let brain=new ScissorAssist(),home=false;
 const data=()=>root.evaluate(e=>({...(e as HTMLElement).dataset}) as Record<string,string>);
 while((await data()).phase==='run'){
  const hands=await Hands.on(page,RUN,on==='keys'?'keys':'mixed');let last=-1,part='';
  try{for(;;){
   const s=await hands.look(),d=s.data;part=d.part;if(d.crew){const [cx,cz]=d.crew.split(',').map(Number),q=d.lift.split(',').map(Number);if(overlaps({x:cx,z:cz,hx:.2,hz:.2,yaw:0},liftRect({x:q[0],z:q[1],heading:q[2]})))throw new Error('Somebody is inside the lift: '+JSON.stringify(d));}if(d.phase!=='run'||part==='lamp'||part==='steady'&&Math.abs(Number(d.lift.split(',')[4]))<.02)break;await say(part);const [x,z,heading,floor,speed,steer]=d.lift.split(',').map(Number);Object.assign(m.pose,{x,z,heading,floor,speed,steer,rise:0});
   // The screen says stop there: take the hands off and let it stop.
   if(part==='steady'||part==='home'&&liftParked(c,m.pose)){await hands.hold({throttle:0,steer:0,lift:0});continue;}
   // Up until it is in reach; gone past it, the screen says come down to it.
   if(part==='up'){await hands.hold({throttle:0,steer:0,lift:reachSide(floor,lamp)>0?-1:1});continue;}
   if((d.lamp==='0')!==home){home=true;brain=new ScissorAssist();}const w=d.crew?d.crew.split(',').map(Number):null,todo={spot:home?c.park:lampSpot(lamp),hand:home?null:new LampHand(lamp,aimAt(lamp)),shift:c.shift,solids,crosser:w?walker(c.shift.walk!,w):null};
   let out=brain.next(last<0?.02:Math.min(.3,s.clock-last),m,todo);last=s.clock;while(out.thinking)out=brain.next(0,m,todo);if(out.lost)throw new Error('No way: '+JSON.stringify(d));
   await hands.hold({throttle:tap(on,out.input.throttle*(on==='keys'?.7:1),s.clock),steer:on==='keys'?nudge(out.input.steer,steer/LIFT.maxSteer):out.input.steer,lift:Math.abs(out.input.lift)>.12?Math.sign(out.input.lift):0});
  }}finally{await hands.letGo();}
  if(part==='steady'){await say(part);await page.keyboard.down(' ');await expect(root).not.toHaveAttribute('data-part','steady',{timeout:60_000});await page.keyboard.up(' ');}
  if(part==='lamp'){
   await page.waitForTimeout(500);if((await data()).part!=='lamp')continue;await say('lamp');const b=(await root.locator('canvas').boundingBox())!,want=aimAt(lamp);
   for(let i=0;i<16;i++){const d=await data();if(d.part!=='lamp'||Number(d.miss)<c.shift.spot*.6)break;const [pan,tilt]=d.aim.split(',').map(Number),dx=clamp((want.pan-pan)/.0019,130),dy=clamp((want.tilt-tilt)/.0019,110),cx=b.x+b.width*.5-dx/2,cy=b.y+b.height*.45-dy/2;await page.mouse.move(cx,cy);await page.mouse.down();for(let n=1;n<=6;n++)await page.mouse.move(cx+dx*n/6,cy+dy*n/6);await page.mouse.up();await page.waitForTimeout(400);}
   await say('mark');await page.keyboard.down(' ');let px=b.x+b.width*.5,py=b.y+b.height*.45;await page.mouse.move(px,py);await page.mouse.down();
   for(let i=0;i<400;i++){const d=await data();if(d.part!=='lamp'||d.lamp==='0')break;if(Number(d.clamp)>.4)await say('clamp');const [pan,tilt]=d.aim.split(',').map(Number);px+=clamp((want.pan-pan)/.0019*.5,6);py+=clamp((want.tilt-tilt)/.0019*.5,6);await page.mouse.move(px,py);await page.waitForTimeout(45);}
   await page.mouse.up();await page.keyboard.up(' ');
  }
 }
}
/** Looks at where the machine and the pallet are, thinks like the crew do, and moves the stick and the levers. */
async function driveTele(page:Page,stage:Stage,on:On,tell:Tell){
 const c=TELE_COURSES[stage],s=teleShift(c),m=s.motion,root=page.locator(RUN),hands=await teleHands(page,RUN,on==='touch'),told=new Set<string>();let brain=new TeleAssist(1e9),part='',clock=-1,since=Date.now(),was='';
 const say=async(p:string)=>{if(!told.has(p)){told.add(p);await tell(p);}};
 try{for(;;){
  const d=await root.evaluate(e=>({...(e as HTMLElement).dataset}) as Record<string,string>);if(d.phase!=='run')return;const [x,z,heading,lift,reach,speed,steer,liftRate,reachRate]=d.tele.split(',').map(Number),[lx,lz,yaw,ly]=d.load.split(',').map(Number);
  Object.assign(m.pose,{x,z,heading,lift,reach,speed,steer,liftRate,reachRate});Object.assign(s.loads[0],{x:lx,z:lz,yaw,y:ly});s.delivered=d.part==='retract'||d.part==='park'?1:0;s.phase=(d.part==='park'?'complete':d.part) as typeof s.phase;m.load=d.carrying==='true'?s.loads[0]:null;
  if(d.part!==part){if(d.part==='park')brain=new TeleAssist(1e9);part=d.part;await say(part);}if(part==='carry'&&reach>.3)await say('reach');if(d.sign)await say('sign-'+d.sign);
  if(was!==d.tele){was=d.tele;since=Date.now();}else if(Date.now()-since>30_000)throw new Error('Stuck: '+JSON.stringify(d));
  const now=Number(d.clock),o=brain.next(clock<0?.03:Math.max(.005,Math.min(.3,now-clock)),s,{park:c.park,solids:s.solids,eased:true});clock=now;if(o.lost)throw new Error('No way: '+JSON.stringify(d));
  await hands.push(o.input.steer,o.input.throttle);await hands.lever(2,'.pt-lift:not(.pt-reach)','r','f',o.input.lift);await hands.lever(3,'.pt-reach','c','z',o.input.reach??0);await page.waitForTimeout(16);
 }}finally{await hands.letGo();}
}
/** The person crossing, as they can be seen: where they are and which way they are going. */
const walker=(path:Walkway,[x,z,walking,dir]:number[])=>{const q=new Crosser(path);q.u=Math.hypot(x-path.from.x,z-path.from.z);q.dir=dir<0?-1:1;q.wait=0;/** standing at the end of the walkway, they may set off any moment */q.blocked=!walking&&q.u>.05&&q.u<q.length-.05;return q;};
/** Steering by keys: on until the wheels are round that far, off, and on again as they come back. */
const nudge=(want:number,now:number)=>want>0&&want>now+.06?1:want<0&&want<now-.06?-1:0;
/** A key is down or up: half lock is tapping it half the time. */
const tap=(on:On,v:number,clock:number)=>on!=='keys'||Math.abs(v)<.06?v:clock*3.2%1<Math.abs(v)+.08?Math.sign(v):0;
const clamp=(n:number,a:number)=>Math.max(-a,Math.min(a,n));

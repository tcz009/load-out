import {expect,type Page} from '@playwright/test';
import {Hands} from './forklift-hands';
import {F25,ForkliftAssist,ForkliftMotion,overlaps} from '../../src/plant/forklift-motion';
import {aimAt,LampHand} from '../../src/plant/lamp-focus';
import {CASES,FORK_COURSES,LIFT_COURSES,LIFT_HOME,coneSolid,forkSteps,hallSolids,joinSteps,mayCross,yardSolids,type ForkPart} from '../../src/plant/ticket-plan';
import type {Stage} from '../../src/plant/training';
import {ScissorAssist} from '../../src/scissor/scissor-assist';
import {LIFT,ScissorMotion,liftRect} from '../../src/scissor/scissor-motion';
import {lampById,lampSpot} from '../../src/scissor/scissor-plan';
/** Plays the two driven tickets with real hands: the stick or W A S D, R and F,
 * the space bar, and a drag across the picture for the lamp. It reads only what
 * the scene says about itself and never asks the crew. */
type On='mixed'|'keys';type Tell=(part:string)=>Promise<void>;
const RUN='.ticket-run',quiet:Tell=async()=>{};
export async function startTicket(page:Page,machine:'forklift'|'scissor',stage:Stage){
 await page.locator('.plant-yard [data-ticket="'+machine+'"][data-plant-stage="'+stage+'"]').click({timeout:20_000});
 await expect(page.locator(RUN)).toHaveAttribute('data-rendered','true',{timeout:90_000});await expect(page.locator(RUN)).toHaveAttribute('data-stage',stage);
}
export async function driveTicket(page:Page,machine:'forklift'|'scissor',stage:Stage,on:On='mixed',tell:Tell=quiet){
 await page.locator(RUN+' [data-tr=start]').click();await expect(page.locator(RUN)).toHaveAttribute('data-phase','run');
 await (machine==='forklift'?driveFork(page,stage,on,tell):driveLift(page,stage,on,tell));
 await expect(page.locator(RUN)).toHaveAttribute('data-phase','done');await tell('done');await expect(page.locator(RUN)).toHaveAttribute('data-card','done',{timeout:60_000});
}
async function driveFork(page:Page,stage:Stage,on:On,tell:Tell){
 const c=FORK_COURSES[stage],m=new ForkliftMotion(c.start.x,c.start.z,c.start.heading,CASES),hands=await Hands.on(page,RUN,on);let robot:ForkliftAssist|null=null,part='',last=-1,tries=0;const told=new Set<string>();
 try{for(;;){
  const s=await hands.look(),d=s.data;if(d.phase!=='run')return;const [x,z,heading,fork,speed]=d.fork.split(',').map(Number),[lx,lz,yaw]=d.load.split(',').map(Number),load={x:lx,z:lz,y:0,yaw};Object.assign(m.pose,{x,z,heading,fork,speed});m.carrying=d.carrying==='true';
  // Nobody is ever inside the machine, its load, anything standing in the yard, or somebody else.
  const men=[d.mate,d.crew].filter(Boolean).map(t=>t.split(',').map(Number)).map(q=>({x:q[0],z:q[1],hx:.2,hz:.2,yaw:0})),body={x:x+Math.sin(heading)*.19,z:z+Math.cos(heading)*.19,hx:F25.half,hz:1.33,yaw:heading};
  for(const a of men)for(const b of [body,{x:lx,z:lz,hx:CASES.hx,hz:CASES.hz,yaw},...yardSolids(c).map(q=>({...q,yaw:q.yaw??0})),...men.filter(o=>o!==a)])if(overlaps(a,b))throw new Error('Somebody is inside something: '+JSON.stringify({a,b,d}));
  const dt=last<0?.02:Math.min(.3,s.clock-last);last=s.clock;if(!robot||robot.done){const now=d.part as ForkPart;if(now!==part){part=now;tries=0;}else if(++tries>40)throw new Error('Stuck: '+JSON.stringify(d));const steps=forkSteps(c,now);robot=new ForkliftAssist(joinSteps(steps,m.pose)??steps);if(!told.has(now)){told.add(now);await tell(now);}}
  let i=robot.input(m,load,dt);
  if(d.crew&&i.throttle<0&&m.carrying&&c.walk){const [cx,cz,dir,wait]=d.crew.split(',').map(Number),way=Math.sign(c.end.x-c.turn.x),go=(cx-x)*way-2.1;if(go<1.7&&!mayCross({x:cx,z:cz,dir:dir as 1|-1,wait,path:c.walk},go,7,1.2)){i={...i,throttle:0};if(!told.has('wait')){told.add('wait');await tell('wait');}}}
  if(d.sign&&!told.has(d.sign)){told.add(d.sign);await tell('sign-'+d.sign);}
  await hands.hold({throttle:tap(on,i.throttle,s.clock),steer:tap(on,Number(d.sense)<0?-i.steer:i.steer,s.clock),lift:i.lift});
 }}finally{await hands.letGo();}
}
async function driveLift(page:Page,stage:Stage,on:On,tell:Tell){
 const c=LIFT_COURSES[stage],lamp=lampById(c.lamp),m=new ScissorMotion(LIFT_HOME.x,LIFT_HOME.z,LIFT_HOME.heading),solids=[...hallSolids(c),...c.cones.map(coneSolid)],root=page.locator(RUN),told=new Set<string>(),say=async(p:string)=>{if(!told.has(p)){told.add(p);await tell(p);}};let brain=new ScissorAssist(),home=false;
 const data=()=>root.evaluate(e=>({...(e as HTMLElement).dataset}) as Record<string,string>);
 while((await data()).phase==='run'){
  const hands=await Hands.on(page,RUN,on);let last=-1,part='';
  try{for(;;){
   const s=await hands.look(),d=s.data;part=d.part;if(d.crew){const [cx,cz]=d.crew.split(',').map(Number),q=d.lift.split(',').map(Number);if(overlaps({x:cx,z:cz,hx:.2,hz:.2,yaw:0},liftRect({x:q[0],z:q[1],heading:q[2]})))throw new Error('Somebody is inside the lift: '+JSON.stringify(d));}if(d.phase!=='run'||part==='lamp'||part==='steady'&&Math.abs(Number(d.lift.split(',')[4]))<.02)break;await say(part);const [x,z,heading,floor,speed,steer]=d.lift.split(',').map(Number);Object.assign(m.pose,{x,z,heading,floor,speed,steer,rise:0});
   if(part==='up'){await hands.hold({throttle:0,steer:0,lift:1});continue;}
   if((d.lamp==='0')!==home){home=true;brain=new ScissorAssist();}const w=d.crew?d.crew.split(',').map(Number):null,todo={spot:home?c.park:lampSpot(lamp),hand:home?null:new LampHand(lamp,aimAt(lamp)),shift:c.shift,solids,crosser:w?{x:w[0],z:w[1],blocked:!w[2],ahead:()=>({x:w[0],z:w[1]})}:null};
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
/** Steering by keys: on until the wheels are round that far, off, and on again as they come back. */
const nudge=(want:number,now:number)=>want>0&&want>now+.06?1:want<0&&want<now-.06?-1:0;
/** A key is down or up: half lock is tapping it half the time. */
const tap=(on:On,v:number,clock:number)=>on!=='keys'||Math.abs(v)<.06?v:clock*3.2%1<Math.abs(v)+.08?Math.sign(v):0;
const clamp=(n:number,a:number)=>Math.max(-a,Math.min(a,n));

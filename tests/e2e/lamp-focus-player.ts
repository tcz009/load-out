import type {Page} from '@playwright/test';
import {LampHand,aimAt} from '../../src/plant/lamp-focus';
import {ScissorAssist} from '../../src/scissor/scissor-assist';
import {ScissorMotion} from '../../src/scissor/scissor-motion';
import {OnTheWay,look} from './quick-eyes';
import {BAY,Crosser,REACH,SHIFTS,lampById,lampSpot,onSpot,solidsOf,type Walkway} from '../../src/scissor/scissor-plan';
export type Beat='drive'|'lined'|'raise'|'aim'|'mark'|'clamp'|'tight'|'lower'|'home'|'finale';
/** Whoever is crossing, as somebody watching sees them: where they are, and which way they are going. */
function walkerSeen(walk:Walkway,[x,z,go]:number[],was:Crosser|null){
 const c=was?.path===walk?was:new Crosser(walk),u=Math.hypot(x-walk.from.x,z-walk.from.z),end=u<.02||u>c.length-.02;if(Math.abs(u-c.u)>.005)c.dir=u>c.u?1:-1;if(end)c.dir=u<.02?1:-1;c.u=u;c.wait=!go&&end?1:0;c.blocked=!go&&!end;return c;
}
/** Plays the shift that is open, start to finish, the way a person does: thumb
 * on the stick, R and F for the platform, a drag across the picture to swing
 * the lamp, the space bar held for the clamp. It reads only what the scene
 * publishes about itself and never presses "Crew does it". */
export async function playShift(page:Page,on:(beat:Beat,lamp:number)=>Promise<void>=async()=>{},limit=660000){
 const job=page.locator('.lamp-focus'),read=()=>look(page,'.lamp-focus'),end=Date.now()+limit;
 const keys=new Set<string>(),key=async(k:string,down:boolean)=>{if(down===keys.has(k))return;if(down){keys.add(k);await page.keyboard.down(k);}else{keys.delete(k);await page.keyboard.up(k);}};
 let stick:{x:number;y:number}|null=null,lever:{x:number;y:number;h:number}|null=null,held='';const moves=new OnTheWay(),drop=async()=>{if(held){held='';await moves.rest();await page.mouse.up();}};
 const push=async(steer:number,throttle:number)=>{
  const n=Math.hypot(steer,throttle);if(n<.02){await drop();return;}if(!stick){const b=(await job.locator('.pt-stick').boundingBox())!;stick={x:b.x+b.width/2,y:b.y+b.height/2};}
  if(held!=='stick'){await drop();await page.mouse.move(stick.x,stick.y);await page.mouse.down();held='stick';}const m=Math.min(1,n)**(1/1.22)*.915+.085,to={x:stick.x+steer/n*m*46,y:stick.y-throttle/n*m*46};await moves.send(()=>page.mouse.move(to.x,to.y));
 };
 // A key is up or down and nothing between, too coarse to stop at a lamp when the pictures come slowly: then the lever is eased, as a thumb would.
 const lift=async(v:number,slow:boolean)=>{
  if(!slow){if(held==='lever')await drop();await key('r',v>.12);await key('f',v<-.12);return;}await key('r',false);await key('f',false);if(Math.abs(v)<.02){if(held==='lever')await drop();return;}
  if(!lever){const b=(await job.locator('.pt-lift').boundingBox())!;lever={x:b.x+b.width/2,y:b.y+b.height/2,h:b.height};}const l=lever,to=l.y-Math.sign(v)*(.12+.88*Math.min(1,Math.abs(v))**(1/1.3))*l.h*.25;
  if(held!=='lever'){await drop();await page.mouse.move(l.x,l.y);await page.mouse.down();held='lever';}await moves.send(()=>page.mouse.move(l.x,to));
 };
 const m=new ScissorMotion(BAY.x,BAY.z,BAY.heading);let cross:Crosser|null=null,brain=new ScissorAssist(),task='',lag=0,last=Date.now(),still='',since=last;const said=new Set<string>(),tell=async(b:Beat,l:number)=>{if(!said.has(b+l)){said.add(b+l);await on(b,l);last=Date.now();}};
 try{while(Date.now()<end){
  const s=await read(),now=Date.now(),dt=Math.min(2,(now-last)/1000);/* true time: the driver backs off and thinks again after 2.5 s against something, not after 25 looks */lag+=(dt-lag)*.2;last=now;if(s.phase==='result'){await drop();for(const k of [...keys])await key(k,false);await tell('finale',0);return;}
  const shift=SHIFTS[Number(s.shift)-1],id=Number(s.lamp),lamp=id?lampById(id):null,spot=lamp?lampSpot(lamp):BAY;if(s.phase+id!==task){task=s.phase+id;brain=new ScissorAssist();}
  const [x,z,heading,floor,speed,steer]=s.lift.split(',').map(Number);Object.assign(m.pose,{x,z,heading,floor,speed,steer,rise:0});
  if(still!==s.lift+s.aim+s.clamp){still=s.lift+s.aim+s.clamp;since=now;}else if(now-since>30000)throw new Error('Jammed: '+JSON.stringify(s));
  if(s.focus==='true'&&lamp){
   await drop();await key('r',false);await key('f',false);
   // Hands off, and let the platform come to rest before touching the lamp: let go late, it rises past it and the CLAMP button goes again.
   let at='',rest=false;for(let i=0;i<40&&!rest;i++){const q=await read();if(q.focus!=='true')break;rest=q.lift===at;at=q.lift;if(!rest)await page.waitForTimeout(80+lag*1000);}if(!rest){last=Date.now();continue;}await tell('aim',id);const box=(await job.locator('canvas').boundingBox())!,a=aimAt(lamp);
   for(let i=0;i<16;i++){const q=await read();if(q.focus!=='true')break;const [pan,tilt]=q.aim.split(',').map(Number),miss=Number(q.miss);if(miss<shift.spot*.6)break;
    const dx=Math.max(-130,Math.min(130,(a.pan-pan)/.0019)),dy=Math.max(-110,Math.min(110,(a.tilt-tilt)/.0019)),cx=box.x+box.width*.5-dx/2,cy=box.y+box.height*.42-dy/2;await page.mouse.move(cx,cy);await page.mouse.down();for(let n=1;n<=6;n++)await moves.send(()=>page.mouse.move(cx+dx*n/6,cy+dy*n/6));await moves.rest();await page.mouse.up();await page.waitForTimeout(500);}
   await tell('mark',id);await key(' ',true);const cx=box.x+box.width*.5,cy=box.y+box.height*.42;let px=cx,py=cy;await page.mouse.move(cx,cy);await page.mouse.down();
   for(let i=0;i<90;i++){const q=await read();if(q.focus!=='true'||Number(q.lamp)!==id)break;const [pan,tilt]=q.aim.split(',').map(Number);if(Number(q.clamp)>.45)await tell('clamp',id);px+=Math.max(-6,Math.min(6,(a.pan-pan)/.0019*.5));py+=Math.max(-6,Math.min(6,(a.tilt-tilt)/.0019*.5));const to={x:px,y:py};await moves.send(()=>page.mouse.move(to.x,to.y));await page.waitForTimeout(45);}
   await moves.rest();await page.mouse.up();await key(' ',false);await tell('tight',id);last=Date.now();continue;
  }
  const crew=s.crew?s.crew.split(',').map(Number):null,walk=shift.walk,todo={spot,hand:lamp?new LampHand(lamp,aimAt(lamp)):null,shift,solids:solidsOf(shift),crosser:crew&&walk?(cross=walkerSeen(walk,crew,cross)):null};let out=brain.next(dt,m,todo);
  // The way is worked out in one go, however seldom a slow browser lets us look; and what is seen late is driven gently.
  while(out.thinking)out=brain.next(0,m,todo);
  // Tired of shuffling is not the same as no way: only a fresh look from here that finds none is a fault.
  if(out.lost){brain=new ScissorAssist();out=brain.next(0,m,todo);while(out.thinking)out=brain.next(0,m,todo);}if(out.lost)throw new Error('No way: '+JSON.stringify(s));
  const slow=lag>.2,l=out.input.lift*(slow&&lamp&&Math.abs(lamp.y-REACH.best-floor)<.7&&onSpot(m.pose,spot)?Math.max(.15,Math.min(1,.15/lag)):1);if(slow&&Math.abs(l)>=.02)await lift(l,true);else{await lift(l,slow);await push(out.input.steer,out.input.throttle*Math.max(.35,Math.min(1,.4/Math.max(.05,lag))));}
  if(Math.abs(speed)>.4)await tell(lamp?'drive':'home',id);if(l>.12)await tell(floor>2?'raise':'lined',id);if(l<-.12)await tell('lower',id);await page.waitForTimeout(25);
 }}finally{await drop().catch(()=>{});for(const k of [...keys])await key(k,false).catch(()=>{});}
 throw new Error('Out of time: '+JSON.stringify(await read()));
}

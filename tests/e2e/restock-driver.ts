import {expect,type Page} from '@playwright/test';
import {ForkliftAssist,axle,type AssistStep,type ForkliftMotion} from '../../src/plant/forklift-motion';
import {CROSSING,PICKED,PICK_Z,RUNS,TRACK,WAIT_AXLE,carryLegs,clearLegs,returnLegs,type Leg} from '../../src/site-service/restock-plan';
/** A player's thumb on the real stick, going by nothing but what the screen says.
 * No pose, clock or stock is touched. */
const root='.restock-shift',WHEELBASE=1.56,LOCK=.62;/** A thumb this many seconds late, by the game's clock, still drives flat out. Any later, and it goes slower. */const CAP=.25;
export const readRestock=(page:Page)=>page.locator(root).evaluate(e=>{const d=(e as HTMLElement).dataset,[x,z,heading,speed,steer,fork,carrying,sense,clock]=d.at!.split(',').map(Number);return {pose:{x,z,heading,speed,steer,fork,tilt:0,roll:0,shift:0},carrying:!!carrying,sense,clock,phase:d.phase!,crossing:d.crossing!,/** the game still listens to the stick */driving:d.driving==='true',delivered:Number(d.delivered)};});
const steps=(l:Leg,from:{x:number;z:number}):AssistStep[]=>{
 // From wherever on the first stretch the machine is now.
 const [a,...rest]=l;let i=0,best=Infinity;a.path.forEach((p,n)=>{const d=Math.hypot(p.x-from.x,p.z-from.z);if(d<best){best=d;i=n;}});
 return [{kind:'drive',path:[from,...a.path.slice(i+1)],reverse:a.reverse,speed:a.reverse?1.8:2.4},...rest.map(s=>({kind:'drive' as const,path:s.path,reverse:s.reverse,speed:s.reverse?1.8:2.2}))];
};
type Read=Awaited<ReturnType<typeof readRestock>>;
/** What a player does with a late picture: looks a little ahead. The way is steered from where the machine will be
 * when the thumb takes effect, so a slow machine is driven at a proper speed as well. */
export class Thumb{
 private robot:ForkliftAssist;private slow=.03;private had={throttle:0,steer:0};
 constructor(way:AssistStep[]){this.robot=new ForkliftAssist(way);}
 get done(){return this.robot.done;}
 at(r:Pick<Read,'pose'|'carrying'>,dt:number){
  this.slow=this.slow*.8+dt*.2;const p={...r.pose},late=Math.min(.7,this.slow),n=6;
  for(let k=0;k<n;k++){const f={x:Math.sin(p.heading),z:Math.cos(p.heading)},go=p.speed*late/n,a=axle(p);p.steer+=(this.had.steer-p.steer)*.35;p.heading-=go/WHEELBASE*Math.tan(p.steer*LOCK);const b=axle(p);p.x+=a.x+f.x*go-b.x;p.z+=a.z+f.z*go-b.z;}
  const near=Math.abs(r.pose.speed)<.06?r.pose:p,i=this.robot.input({pose:near,carrying:r.carrying,chassis:{wheelbase:WHEELBASE,maxSteer:LOCK}} as unknown as ForkliftMotion,null,dt),cap=Math.min(.95,CAP/this.slow);
  return this.had={throttle:Math.sign(i.throttle)*Math.min(Math.abs(i.throttle)*.9,Math.max(.16,cap)),steer:i.steer};
 }
}
/** `over`: the game has taken the machine off the driver, and may do so here. */
export async function driveWay(page:Page,way:AssistStep[],seen?:(r:Awaited<ReturnType<typeof readRestock>>)=>Promise<void>,over?:(r:Read)=>boolean){
 const pad=(await page.locator(root+' .pt-stick').boundingBox())!,cx=pad.x+pad.width/2,cy=pad.y+pad.height/2,robot=new Thumb(way);await page.mouse.move(cx,cy);await page.mouse.down();
 const stick=async(throttle:number,steer:number)=>{const l=Math.hypot(throttle,steer),n=Math.min(1,l),r=n<.02?0:46*(.085+(1-.085)*n**(1/1.22));await page.mouse.move(cx+steer/(l||1)*r,cy-throttle/(l||1)*r);};
 let last=await readRestock(page);const end=Date.now()+400000;
 while(!robot.done){
  if(Date.now()>end)throw Error('Never got there: '+JSON.stringify(last));const r=await readRestock(page),dt=Math.max(.001,r.clock-last.clock);last=r;await seen?.(r);if(over?.(r))break;
  const i=robot.at(r,dt);
  // Somebody on the crossing, and the machine coming up to it: stop for them.
  const to=(CROSSING.x-r.pose.x)*Math.sin(r.pose.heading)*Math.sign(i.throttle),wait=r.crossing.includes('over')&&Math.abs(r.pose.z-TRACK.z)<2&&to>3&&to<7;
  if(wait)await stick(0,0);else await stick(i.throttle,i.steer*(r.sense<0?-1:1));await page.waitForTimeout(12);
 }
 await stick(0,0);await page.mouse.up();await expect.poll(async()=>Math.abs((await readRestock(page)).pose.speed),{timeout:45000}).toBeLessThan(.025);
}
const from=async(page:Page)=>axle((await readRestock(page)).pose);
/** With pallet `k` on, all the way into its bay. `way` 0 is mostly in reverse, 1 nose first. */
export const driveToBar=async(page:Page,k:number,way=0,seen?:Parameters<typeof driveWay>[2])=>driveWay(page,steps(carryLegs(k)[way],await from(page)),seen);
/** The driver's work ends with the last pallet: the game takes the machine once it stands clear of it, which can be a
 * hand's width before the end of the way. Whatever is wrong with where it stood by then, or nothing. */
export const LAST=RUNS.length-1;
export function letGoWrong(r:Pick<Read,'pose'|'carrying'|'phase'>):string{
 const d=RUNS[LAST].drop,s=clearLegs(LAST)[0],path=s[s.length-1].path,end=path[path.length-1],a=axle(r.pose),clear=Math.hypot(r.pose.x-d.x,r.pose.z-d.z),short=Math.hypot(a.x-end.x,a.z-end.z);
 return r.carrying?'the pallet is still on':clear<3.45?'the forks are not clear, '+clear.toFixed(2)+' m':Math.abs(r.pose.speed)>1e-3?'taken while still rolling, '+r.pose.speed:short>.5?'stopped '+short.toFixed(2)+' m short':/store|closing|depart|complete/.test(r.phase)?'':'phase '+r.phase;
}
export const backOff=async(page:Page,k:number,seen?:Parameters<typeof driveWay>[2])=>{
 await driveWay(page,steps(clearLegs(k)[0],await from(page)),seen,k===LAST?r=>!r.driving:undefined);if(k===LAST)expect(letGoWrong(await readRestock(page))).toBe('');
};
export const driveBack=async(page:Page,k:number,seen?:Parameters<typeof driveWay>[2])=>driveWay(page,steps(returnLegs(k)[0],await from(page)),seen);
/** Up to the pallet on the lift, steering on to its middle as anybody would, forks nearly home. */
export const noseWay=(a:{x:number;z:number}):AssistStep[]=>[{kind:'drive',path:[a,{x:0,z:PICK_Z+PICKED+1.9},{x:0,z:PICK_Z+PICKED+.12}],reverse:false,speed:.7}];
export const noseIn=async(page:Page)=>driveWay(page,noseWay(await from(page)));
/** Fork heights from which the machine levels itself into a pallet on the lift, with a hand's width to spare. */
export const FORKS={low:.2,high:.36} as const;
type Lever={read:()=>Promise<{fork:number;clock:number}>;/** how far the lift lever is pushed, up or down; 0 lets go */push:(v:number)=>Promise<void>};
/** The forks to the height of the openings. A lever held until the picture shows the height is let go too late on a slow
 * machine, and forks above the openings only push against the pallet. So, as anybody would: let go, see where they
 * stopped, and put it right with a gentler push each time. */
export async function setForks({read,push}:Lever){
 const still=async()=>{let a=await read();for(let n=0;n<4000;n++){const b=await read();if(b.clock>a.clock){if(b.fork===a.fork)return b.fork;a=b;}}throw Error('The forks never came to rest: '+JSON.stringify(a));};
 let h=await still();
 for(let go=0;h<FORKS.low||h>FORKS.high;go++){
  if(go>7)throw Error('Cannot set the forks: '+h);const up=h<FORKS.low;await push((up?1:-1)*Math.max(.2,.6**go));
  try{for(let n=0;;n++){const f=(await read()).fork;if(up?f>=FORKS.low:f<=FORKS.high)break;if(n>4000)throw Error('The forks do not move: '+f);}}finally{await push(0);}
  h=await still();
 }
}
export async function forksToLift(page:Page){
 const b=(await page.locator(root+' .pt-lift').boundingBox())!,x=b.x+b.width/2,y=b.y+b.height/2;
 await setForks({read:async()=>{await page.waitForTimeout(12);const r=await readRestock(page);return {fork:r.pose.fork,clock:r.clock};},
  push:async v=>{if(!v)return page.mouse.up();await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y-Math.sign(v)*(.12+.88*Math.abs(v)**(1/1.3))*b.height*.25);}});
}
export {WAIT_AXLE};

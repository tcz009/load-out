import {expect,type Page} from '@playwright/test';
import {ForkliftAssist,axle,type AssistStep,type ForkliftMotion} from '../../src/plant/forklift-motion';
import {CROSSING,PICKED,PICK_Z,TRACK,WAIT_AXLE,carryLegs,clearLegs,returnLegs,type Leg} from '../../src/site-service/restock-plan';
/** A player's thumb on the real stick, going by nothing but what the screen says.
 * No pose, clock or stock is touched. */
const root='.restock-shift';
export const readRestock=(page:Page)=>page.locator(root).evaluate(e=>{const d=(e as HTMLElement).dataset,[x,z,heading,speed,steer,fork,carrying,sense,clock]=d.at!.split(',').map(Number);return {pose:{x,z,heading,speed,steer,fork,tilt:0,roll:0,shift:0},carrying:!!carrying,sense,clock,phase:d.phase!,crossing:d.crossing!,delivered:Number(d.delivered)};});
const steps=(l:Leg,from:{x:number;z:number}):AssistStep[]=>{
 // From wherever on the first stretch the machine is now.
 const [a,...rest]=l;let i=0,best=Infinity;a.path.forEach((p,n)=>{const d=Math.hypot(p.x-from.x,p.z-from.z);if(d<best){best=d;i=n;}});
 return [{kind:'drive',path:[from,...a.path.slice(i+1)],reverse:a.reverse,speed:a.reverse?1.8:2.4},...rest.map(s=>({kind:'drive' as const,path:s.path,reverse:s.reverse,speed:s.reverse?1.8:2.2}))];
};
export async function driveWay(page:Page,way:AssistStep[],seen?:(r:Awaited<ReturnType<typeof readRestock>>)=>Promise<void>){
 const pad=(await page.locator(root+' .pt-stick').boundingBox())!,cx=pad.x+pad.width/2,cy=pad.y+pad.height/2,robot=new ForkliftAssist(way);await page.mouse.move(cx,cy);await page.mouse.down();
 const stick=async(throttle:number,steer:number)=>{const l=Math.hypot(throttle,steer),n=Math.min(1,l),r=n<.02?0:46*(.085+(1-.085)*n**(1/1.22));await page.mouse.move(cx+steer/(l||1)*r,cy-throttle/(l||1)*r);};
 let last=await readRestock(page),slow=.03;const end=Date.now()+400000;
 while(!robot.done){
  if(Date.now()>end)throw Error('Never got there: '+JSON.stringify(last));const r=await readRestock(page),dt=Math.max(.001,r.clock-last.clock);last=r;await seen?.(r);
  const i=robot.input({pose:r.pose,carrying:r.carrying,chassis:{wheelbase:1.56,maxSteer:.62}} as unknown as ForkliftMotion,null,dt);
  // Somebody on the crossing, and the machine coming up to it: stop for them.
  const to=(CROSSING.x-r.pose.x)*Math.sin(r.pose.heading)*Math.sign(i.throttle),wait=r.crossing.includes('over')&&Math.abs(r.pose.z-TRACK.z)<2&&to>3&&to<7;
  // Few pictures a second means a late thumb, so there it is driven slower.
  slow=slow*.8+dt*.2;const cap=Math.min(.95,.09/slow);if(wait)await stick(0,0);else await stick(Math.sign(i.throttle)*Math.min(Math.abs(i.throttle)*.9,Math.max(.16,cap)),i.steer*(r.sense<0?-1:1));await page.waitForTimeout(12);
 }
 await stick(0,0);await page.mouse.up();await expect.poll(async()=>Math.abs((await readRestock(page)).pose.speed),{timeout:45000}).toBeLessThan(.025);
}
const from=async(page:Page)=>axle((await readRestock(page)).pose);
/** With pallet `k` on, all the way into its bay. `way` 0 is mostly in reverse, 1 nose first. */
export const driveToBar=async(page:Page,k:number,way=0,seen?:Parameters<typeof driveWay>[2])=>driveWay(page,steps(carryLegs(k)[way],await from(page)),seen);
export const backOff=async(page:Page,k:number,seen?:Parameters<typeof driveWay>[2])=>driveWay(page,steps(clearLegs(k)[0],await from(page)),seen);
export const driveBack=async(page:Page,k:number,seen?:Parameters<typeof driveWay>[2])=>driveWay(page,steps(returnLegs(k)[0],await from(page)),seen);
/** Up to the pallet on the lift, steering on to its middle as anybody would, forks nearly home. */
export const noseIn=async(page:Page)=>{const a=await from(page);return driveWay(page,[{kind:'drive',path:[a,{x:0,z:PICK_Z+PICKED+1.9},{x:0,z:PICK_Z+PICKED+.12}],reverse:false,speed:.7}]);};
export {WAIT_AXLE};

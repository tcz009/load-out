import {expect,it} from 'vitest';
import {assistPlan,LAYDOWN,PARK,STORE,type Leg} from '../src/barrier/pit-team-plan';
import {F25,ForkliftAssist,ForkliftMotion,STILLAGE,TRAVEL,axle,type AssistStep} from '../src/plant/forklift-motion';
import {FORK_COURSES,PICK,CARRY,forkSteps} from '../src/plant/ticket-plan';
/** Rule 70: forks up a bit on the move, down again to park. */
const drive=(m:ForkliftMotion,steps:AssistStep[])=>{const a=new ForkliftAssist(steps);let far=0,high=0,t=0;for(;!a.done&&t<200;t+=1/60){const p=m.pose,x=p.x,z=p.z;m.step(a.input(m,null,1/60),1/60,[],[],null);const d=Math.hypot(m.pose.x-x,m.pose.z-z);far+=d;if(m.pose.fork>TRAVEL.empty-.03)high+=d;}expect(a.done).toBe(true);return high/far;};
it('goes home from the bays with the forks up, and parks with them down',()=>{
 for(const [leg,at] of [['unload',LAYDOWN],['collect',STORE]] as [Leg,typeof LAYDOWN][]){
  const yaw=at.yaw,back=STILLAGE.hz+F25.face,m=new ForkliftMotion(at.x-Math.sin(yaw)*back,at.z-Math.cos(yaw)*back,yaw);
  expect(drive(m,assistPlan(leg,'park',{x:at.x,z:at.z,y:0,yaw},axle(m.pose)))).toBeGreaterThan(.7);
  expect(m.pose.fork).toBeCloseTo(F25.restTop,1);expect(Math.hypot(m.pose.x-PARK.x,m.pose.z-PARK.z)).toBeLessThan(PARK.reach);
 }
});
it('comes down to the pockets before it goes in, in the yard tickets too',()=>{
 const c=FORK_COURSES.practice,m=new ForkliftMotion(c.start.x,c.start.z,c.start.heading),steps=forkSteps(c,'fetch').slice(0,3);
 expect(drive(m,steps)).toBeGreaterThan(.3);expect(Math.abs(m.pose.fork-PICK)).toBeLessThan(.01);expect(CARRY-PICK).toBeCloseTo(TRAVEL.load,6);
});

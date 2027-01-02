import {describe,expect,it} from 'vitest';
import {ForkliftAssist,ForkliftMotion,axle,overlaps,type Solid,type StillagePose} from '../src/plant/forklift-motion';
import {cannotSeePast} from '../src/plant/reverse-view';
import {STAGES,begin,courseFor,normaliseProgress,recordPlantProgress,stageAllowed} from '../src/plant/training';
import {CARRY,CASES,DRIVEN,FORK_COURSES,forwards,LIFT_COURSES,LIFT_HOME,Steady,coneLands,coneSolid,failed,faultLines,forkSteps,hallSolids,joinSteps,mayCross,onMark,parkedUp,yardSolids,type ForkPart} from '../src/plant/ticket-plan';
import {banksmanSpot} from '../src/plant/ticket-mate';
import {findWayNow} from '../src/scissor/scissor-assist';
import {ScissorMotion} from '../src/scissor/scissor-motion';
import {lampById,lampSpot,reachSide,PERSON,underLamp} from '../src/scissor/scissor-plan';
const rects=(list:readonly Solid[])=>list.map(s=>({...s,yaw:s.yaw??0}));
describe('driven forklift ticket',()=>{
 it('goes backwards down the lane with a load the driver cannot see past, and forwards only with one they can',()=>{for(const stage of STAGES){const c=FORK_COURSES[stage];expect(cannotSeePast(c.cargo,CARRY),stage).toBe(!forwards(c));}expect(FORK_COURSES.contract.cargo).toBe(CASES);});
 for(const stage of STAGES)it(stage+' can be driven start to finish without touching a thing',()=>{
  const c=FORK_COURSES[stage],m=new ForkliftMotion(c.start.x,c.start.z,c.start.heading,c.cargo),solids=[...yardSolids(c),...c.cones.map(coneSolid)];let load:StillagePose={...c.load,y:0,yaw:0},time=0;const times:string[]=[];
  for(const part of ['fetch','out','in','set','park'] as ForkPart[]){const robot=new ForkliftAssist(forkSteps(c,part)),from=time;
   while(!robot.done&&time<200){m.bump=null;const r=m.step(robot.input(m,load,.025),.025,solids,[],load);load=r.stillage!;time+=.025;expect(m.bump,part+' at '+JSON.stringify(m.pose)).toBeNull();}
   expect(robot.done,part).toBe(true);times.push(part+' '+(time-from).toFixed(1));}
  if(process.env.TIMES)console.log(stage,time.toFixed(1),times.join(', '));
  expect(onMark(c,load,stage).ok).toBe(true);expect(parkedUp(c,m.pose)).toBe(true);expect(time).toBeLessThan(75);
 });
 it('has clear ground for the banksman, off the walkway',()=>{for(const stage of STAGES){const c=FORK_COURSES[stage],q=banksmanSpot(c)!;expect(q,stage).toBeTruthy();if(c.walk)expect(Math.abs(q.x-c.walk.from.x)).toBeGreaterThan(.7);}});
 it('lets the crew pick up a drive part way, but not from the wrong side of the yard',()=>{
  const c=FORK_COURSES.practice,steps=forkSteps(c,'out'),m=new ForkliftMotion(5.1,1,0,CASES),n=joinSteps(steps,m.pose)!;expect(n).toBeTruthy();const d=n.find(s=>s.kind==='drive')!;if(d.kind==='drive')expect(Math.hypot(d.path[0].x-axle(m.pose).x,d.path[0].z-axle(m.pose).z)).toBeLessThan(.5);
  expect(joinSteps(steps,{...m.pose,x:-9,z:5})).toBeNull();
 });
});
describe('driven scissor lift ticket',()=>{
 for(const stage of STAGES)it(stage+' has a clear way to the lamp and home again',()=>{
  const c=LIFT_COURSES[stage],solids=[...hallSolids(c),...c.cones.map(coneSolid)],spot=lampSpot(lampById(c.lamp));
  for(const [a,b] of [[LIFT_HOME,spot],[spot,c.park]])expect(findWayNow(a,b,solids,.07)).toBeTruthy();
  for(const q of [spot,c.park])expect(new ScissorMotion(q.x,q.z,q.heading).clear(solids,.05)).toBe(true);
 });
 it('gives the lift a clear way up from anywhere that counts as on the spot',()=>{
  for(const stage of STAGES){const c=LIFT_COURSES[stage],l=lampById(c.lamp),q=lampSpot(l),solids=hallSolids(c);let tried=0;
   for(let x=-.29;x<.3;x+=.145)for(let z=-.29;z<.3;z+=.0483)for(const yaw of [-.24,-.12,0,.12,.24]){
    const m=new ScissorMotion(q.x+x,q.z+z,q.heading+yaw);if(!underLamp(m.pose,q))continue;tried++;
    for(let i=0;i<900&&reachSide(m.pose.floor,l)<0;i++)m.step(1/30,{throttle:0,steer:0,lift:1},solids);
    expect({stage,x,z,yaw,met:m.events.map(e=>e.id)}).toEqual({stage,x,z,yaw,met:[]});expect(reachSide(m.pose.floor,l)).toBe(0);}
   expect(tried).toBeGreaterThan(100);}
 });
 it('settles its level sooner after a gentle stop, and only counts held in the middle',()=>{
  const run=(brake:number)=>{const s=new Steady();let v=1.5,t=0;while(v>0){s.step(.025,v,true,false);v=Math.max(0,v-brake*.025);}while(!s.set&&t<20){s.step(.025,0,false,true);t+=.025;}return t;};
  expect(run(.6)).toBeLessThan(run(4));expect(run(4)).toBeLessThan(5);const idle=new Steady();for(let i=0;i<200;i++)idle.step(.025,0,false,false);expect(idle.set).toBe(false);
  const moved=new Steady();for(let i=0;i<100;i++)moved.step(.025,0,false,true);expect(moved.set).toBe(true);moved.step(.025,.4,true,false);expect(moved.set).toBe(false);
 });
});
describe('both driven tickets',()=>{
 it('stand nothing in anything else, and nobody walks through anything',()=>{
  for(const stage of STAGES)for(const [solids,cones,walk] of [[yardSolids(FORK_COURSES[stage]),FORK_COURSES[stage].cones,FORK_COURSES[stage].walk],[hallSolids(LIFT_COURSES[stage]).filter(s=>(s.y0??0)<1.8),LIFT_COURSES[stage].cones,LIFT_COURSES[stage].shift.walk]] as const){
   const all=rects([...solids.filter(s=>!/^(fence|wall)/.test(s.id)),...cones.map(coneSolid)]);
   for(let i=0;i<all.length;i++)for(let j=0;j<i;j++)if(all[i].id.startsWith('cone')||all[i].id.startsWith('load'))expect(overlaps(all[i],all[j]),stage+' '+all[i].id+' '+all[j].id).toBe(false);
   if(walk)for(let u=0;u<=1;u+=.02){const q={x:walk.from.x+(walk.to.x-walk.from.x)*u,z:walk.from.z+(walk.to.z-walk.from.z)*u,hx:PERSON+.3,hz:PERSON+.02,yaw:0};for(const s of rects([...solids,...cones.map(coneSolid)]))expect(overlaps(q,s),stage+' walkway and '+s.id).toBe(false);}
  }});
 it('fail on one error more than the ticket has always allowed, and never in practice',()=>{
  expect(DRIVEN).toEqual(['forklift','scissor','telehandler','cherry','height','crane']);for(const id of DRIVEN){const two=courseFor(id,'assessment');expect(failed(two,['cone','cone'])).toBe(false);expect(failed(two,['cone','cone','hit'])).toBe(true);expect(failed(courseFor(id,'practice'),Array(50).fill('cone'))).toBe(false);}
  expect(faultLines(['hit','cone','cone'])).toEqual([{text:'Knocked a cone over',n:2},{text:'Hit something solid',n:1}]);
 });
 it('record in the same save as before, and unlock the same things',()=>{
  const old=normaliseProgress({height:{practice:{bestMistakes:0,plays:1},assessment:{bestMistakes:1,plays:2}},forklift:{practice:{bestMistakes:0,plays:1}}});let p=old;
  expect(stageAllowed(p,'scissor','practice')).toBe(true);
  const c=courseFor('forklift','assessment');p=recordPlantProgress(p,c,{...begin(c),index:c.goals.length,mistakes:3});expect(p.forklift?.assessment).toBeUndefined();
  p=recordPlantProgress(p,c,{...begin(c),index:c.goals.length,mistakes:2});expect(p.forklift?.assessment).toEqual({bestMistakes:2,plays:1});expect(stageAllowed(p,'forklift','contract')).toBe(true);expect(p.height).toEqual(old.height);expect(normaliseProgress(JSON.parse(JSON.stringify(p)))).toEqual(p);
 });
 it('drop a knocked cone clear of what hit it',()=>{const c=FORK_COURSES.assessment,q=coneLands(c.cones[0],{x:c.cones[0].x,z:c.cones[0].z+1},yardSolids(c));expect(Math.hypot(q.x-c.cones[0].x,q.z-c.cones[0].z)).toBeGreaterThan(.6);});
 it('wait for whoever is walking across',()=>{const path=FORK_COURSES.practice.walk??FORK_COURSES.contract.walk!,w={x:path.from.x,z:-4,dir:1 as const,wait:0,path};expect(mayCross(w,1,5,1.4)).toBe(false);expect(mayCross({...w,z:3},1,5,1.4)).toBe(true);expect(mayCross({...w,z:-1.2},-.5,3,1.4)).toBe(true);});
});

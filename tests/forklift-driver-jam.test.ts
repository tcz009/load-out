import {expect,it} from 'vitest';
import {ForkliftMotion,axle,type StillagePose} from '../src/plant/forklift-motion';
import {FORK_COURSES,coneSolid,forkSteps,joinSteps,yardSolids} from '../src/plant/ticket-plan';
import {SteadyDriver} from './e2e/forklift-driver';
import {seen,small} from './forklift-driver-model';
/** Where a slow browser left it on 2 January: forks crooked against the cases, and the last straight only just begun. */
it('hands that jam the forks against the cases back right off and come in again',()=>{
 const c=FORK_COURSES.assessment,solids=[...yardSolids(c),...c.cones.map(coneSolid)],m=new ForkliftMotion(c.start.x,c.start.z,c.start.heading,c.cargo),steps=forkSteps(c,'fetch');
 let load:StillagePose={...c.load,y:0,yaw:0},clock=0,moved=0,tries=0,jammed=false,driver=new SteadyDriver(joinSteps(steps,{...m.pose})??steps,false,c.cargo);
 while(driver.step&&clock<90&&tries<6){
  if(!jammed&&driver.step.kind==='drive'&&m.pose.fork>.1&&Math.hypot(m.pose.x+5.165,m.pose.z-2.815)<.6){jammed=true;Object.assign(m.pose,{x:-5.165,z:2.815,heading:.077,speed:0});}
  if(Math.abs(m.pose.speed)>.04||driver.step.kind!=='drive')moved=clock;else if(clock-moved>3){tries++;driver=driver.redo(axle(m.pose))??driver.again(axle(m.pose),tries)??driver;moved=clock;}
  driver.span=.02;const hands=driver.decide(seen(m,load,clock));small(.02,dt=>{load=m.step(hands,dt,solids,[],load).stillage??load;});clock+=.02;
 }
 expect({jammed,left:driver.step?.kind??'nothing',carrying:m.carrying}).toEqual({jammed:true,left:'nothing',carrying:true});expect(tries).toBe(1);
},30_000);

import {expect,it} from 'vitest';
import {EndAssist} from '../src/stadium/end-assist';
import {EndJob,SHAPE,freshSave} from '../src/stadium/end-job';
import {axle,overlaps} from '../src/plant/forklift-motion';
import {boxes,standing} from '../src/plant/traffic';
import {solid} from './stadium-end-solid';
/** Two ways a full play once stood still for good. */
const DT=1/40,start=()=>new EndJob({...freshSave(),phase:'work'}),seen=()=>({near:9,turn:0,moving:[],log:[],order:0});
it('a crew with a piece in their hands is never held up by a player who has set theirs down and stands there',()=>{
 const held:string[]=[];
 for(let lifts=1;lifts<=(process.env.WIDE?14:8);lifts++){
  const j=start(),a=new EndAssist();while(j.s.phase==='work'&&j.s.time<400&&!(j.s.mine>=lifts&&j.my.job==='idle'&&!j.s.aboard)){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);}
  if(j.s.phase!=='work'||j.s.aboard||j.my.job!=='idle')continue;
  const still=j.pairs.map(()=>0),was=j.pairs.map(p=>({...p.c}));let worst=0;
  for(let i=0;i<60/DT;i++){j.step(DT,{});if(i%4===0)solid(j,seen());j.pairs.forEach((p,k)=>{still[k]=k&&p.job==='carry'&&Math.hypot(p.c.x-was[k].x,p.c.z-was[k].z)<1e-4?still[k]+DT:0;was[k]={...p.c};worst=Math.max(worst,still[k]);});}
  /* a queue behind another lift can be twenty seconds */if(worst>25)held.push(lifts+' lifts: '+worst.toFixed(0)+' s');
 }
 expect(held).toEqual([]);
},240000);
it('a machine that has stopped right behind a player rolls back by itself, so they can always come out',()=>{
 const shut:string[]=[];let met=0;
 for(const from of process.env.WIDE?[60,100,140,180,220,260,300]:[100,180,260]){
  const j=start(),a=new EndAssist();while(j.s.phase==='work'&&j.s.time<from){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);}
  // The player leaves the driving to the crew, until one of them has set its sights on something in the rows.
  a.drop(j);const m=j.machines[0],after=()=>m.job==='out'&&m.load<0&&m.target>=0&&j.s.stillages[m.target].at==='floor';
  if(j.motion.carrying)continue;j.s.aboard=false;for(let i=0;i<150/DT&&!(after()&&Math.abs(axle(m.motion.pose).x-j.s.stillages[m.target].x)>3);i++)j.step(DT,{});if(!after())continue;
  // And then noses in to that very one, forks home, and does nothing.
  const l=j.s.stillages[m.target];j.s.aboard=true;Object.assign(j.motion.pose,{x:l.x,z:l.z+2.366,heading:Math.PI,speed:0,steer:0,fork:.119});
  const back=()=>[1,2,3].every(d=>!boxes({x:l.x,z:axle(j.motion.pose).z+d,h:Math.PI,load:false},SHAPE,.02).some(b=>j.machines.some(o=>boxes(standing(o.motion.pose,o.motion.carrying),SHAPE,0).some(q=>overlaps(b,q)))));
  let blocked=0,worst=0;for(let i=0;i<90/DT;i++){j.step(DT,{});if(i%4===0)solid(j,seen());blocked=back()?0:blocked+DT;worst=Math.max(worst,blocked);}
  if(worst>1)met++;if(worst>20)shut.push(from+': '+worst.toFixed(0)+' s');expect(j.bumpLog).toEqual([]);
 }
 expect(met,'a machine did stop behind').toBeGreaterThan(0);expect(shut).toEqual([]);
},240000);

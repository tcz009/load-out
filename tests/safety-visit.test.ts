import {describe,expect,it} from 'vitest';
import {MatAssist} from '../src/flooring/mat-assist';
import {MatJob,freshSave} from '../src/flooring/mat-job';
import {FIRST,PITCH,SAFETY,rowOf} from '../src/flooring/mat-plan';
import {SafetyVisit,VISIT,clearSpot,type VisitWorld} from '../src/plant/safety-visit';
import {pedestrianClear} from '../src/render/pedestrian-nav';
const DT=1/30;
/** The crew play the job, and Sam comes when the road is about half down. */
function shift(){
 const j=new MatJob({...freshSave(),phase:'work'}),a=new MatAssist(),v=new SafetyVisit(SAFETY.gate),seen:string[]=[];let near=9,road=9,fast=0,turn=0,last=0,spun=0;
 for(let t=0;t<1500&&j.s.phase==='work';t+=DT){
  const n=a.next(DT,j);if(n.press)j.press();j.step(DT,n.input);j.events=[];
  if(v.stage==='waiting'&&j.laid>=SAFETY.from)v.start(clearSpot({x:SAFETY.x,z:(rowOf(j.laid)+SAFETY.ahead)*PITCH},j.around('guest')));
  const x=v.walk.x,z=v.walk.z,was=v.stage;v.update(DT,{solids:j.around('guest'),watch:j.s.aboard?j.motion.pose:j.me,tidy:true},v.stage==='telling'&&v.wait>1&&v.wait<4);j.guest=v.solid;
  if(v.stage!==was)seen.push(v.stage);
  if(v.about&&was!=='waiting'){
   for(const h of j.crew)near=Math.min(near,Math.hypot(h.walk.x-v.walk.x,h.walk.z-v.walk.z));road=Math.min(road,Math.abs(v.walk.x-FIRST.x));fast=Math.max(fast,Math.hypot(v.walk.x-x,v.walk.z-z)/DT);turn=Math.max(turn,Math.abs(Math.atan2(Math.sin(v.walk.heading-last),Math.cos(v.walk.heading-last)))/DT);
   if(!pedestrianClear(v.walk,j.around('guest'),.2))spun+=DT;
  }last=v.walk.heading;
 }
 return {j,v,seen,near,road,fast,turn,inside:spun};
}
describe('the health and safety man pops in (rule 63)',()=>{
 const r=shift();
 it('comes in, looks, says a word and goes, and the road still gets finished',()=>{expect(r.seen).toEqual(['coming','looking','telling','leaving','gone'].slice(1));expect(r.j.s.phase).toBe('result');});
 it('walks through nobody and nothing, at a walk, without spinning',()=>{expect(r.inside).toBeLessThan(.2);expect(r.near).toBeGreaterThan(.4);expect(r.fast).toBeLessThan(1.6);expect(r.turn).toBeLessThan(5.1);});
 it('keeps off the road the first vehicle comes up',()=>expect(r.road).toBeGreaterThan(2));
 it('nobody can walk or drive through Sam',()=>{
  const j=new MatJob({...freshSave(),phase:'work'}),p=j.motion.pose;p.x=0;p.z=-12;p.heading=0;p.fork=.18;j.guest={id:'the safety man',x:0,z:-6,halfX:VISIT.half,halfZ:VISIT.half};
  for(let i=0;i<300;i++)j.step(DT,{drive:{throttle:1,steer:0,lift:0}});expect(p.z).toBeLessThan(-7);expect(j.s.bumps).toBeGreaterThan(0);
  j.guest=null;for(let i=0;i<300;i++)j.step(DT,{drive:{throttle:1,steer:0,lift:0}});expect(p.z).toBeGreaterThan(-6);
 });
 it('steps out of the way of a forklift driven straight at Sam, then finishes the visit',()=>{
  const j=new MatJob({...freshSave(),phase:'work'}),p=j.motion.pose,v=new SafetyVisit({x:-3,z:-4});p.x=-3;p.z=-13;p.heading=0;v.start({x:-3,z:-3.4});
  for(let i=0;i<30*25;i++){j.step(DT,{drive:{throttle:v.stage!=='waiting'&&p.z<-3?.8:0,steer:0,lift:0}});v.update(DT,{solids:j.around('guest'),watch:p,tidy:true,dodge:j.dodge(v.walk)},false);j.guest=v.solid;}
  expect(p.z).toBeGreaterThan(-3.5);expect(j.s.bumps).toBe(0);expect(['leaving','gone']).toContain(v.stage);
 });
 const visit=(tidy:(v:SafetyVisit)=>boolean,solids:VisitWorld['solids']=[],heard=false)=>{const v=new SafetyVisit({x:0,z:-10});v.start({x:0,z:0});let t=0;for(;t<90&&v.stage!=='gone';t+=DT)v.update(DT,{solids,watch:{x:3,z:3},tidy:tidy(v)},heard&&v.stage==='telling'&&v.wait<3);return {v,t};};
 it('one fault while Sam is about is enough for a word, and one afterwards is not',()=>{expect(visit(()=>true).v.tidy).toBe(true);expect(visit(v=>!(v.stage==='coming'&&v.wait>2&&v.wait<2.2)).v.tidy).toBe(false);expect(visit(v=>v.stage!=='leaving').v.tidy).toBe(true);});
 it('never waits for ever: no voice, or no way through',()=>{expect(visit(()=>true).t).toBeLessThan(40);const wall=[[0,-8,2,.2],[0,-12,2,.2],[-2,-10,.2,2],[2,-10,.2,2]].map(([x,z,halfX,halfZ])=>({id:'wall',x,z,halfX,halfZ})),b=visit(()=>true,wall);expect(b.v.walk.z).toBeLessThan(-8);expect(b.t).toBeLessThan(60);});
});

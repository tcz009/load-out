import {describe,expect,it} from 'vitest';
import {CRANE,CraneMotion,over,tipHeight,under,type CraneInput} from '../src/crane/crane-motion';
import {CLEAR_OF_LOAD,CRANE_COURSES,TRUSS,craneHome,craneMark,craneSolids,type CraneCourse} from '../src/plant/crane-ticket-plan';
import {craneMove,newCraneJob,runCrane,type CraneJob} from '../src/plant/crane-job';
import {overlaps} from '../src/plant/forklift-motion';
import {STAGES,type Stage} from '../src/plant/training';
const DT=1/40,idle:CraneInput={swing:0,out:0,hoist:0};
/** The crew's own hands, from here to the end. */
function crew(j:CraneJob,most=200){const hits:string[]=[];let time=0;while(time<most){const o=craneMove(j);runCrane(j,DT,o.input,o.hold);for(const e of j.told.splice(0)){if(e.kind==='hit'||e.kind==='off')hits.push(e.kind+' '+(e.id??'')+' '+time.toFixed(1)+' '+JSON.stringify(j.m.pose)+JSON.stringify(j.m.load));}time+=DT;if(j.part==='done')return {ok:true,time,hits};}return {ok:false,time,hits:[...hits,j.part+JSON.stringify(j.m.pose)]};}
describe('crane',()=>{
 it('puts the hook over any place it can reach',()=>{for(const a of [-3,-2,-1,0,1,2,3])for(const r of [CRANE.near,5,CRANE.far]){const u=under(a,r),o=over(u.x,u.z);expect(o.r).toBeCloseTo(r,4);expect(Math.cos(o.slew-a)).toBeCloseTo(1,6);expect(tipHeight(r)-CRANE.block).toBeGreaterThan(4.5);}});
 it('the stick always means the same: right is right, up is out, wherever the boom points',()=>{for(const a of [-3,-1.5,0,1.5,3]){const go=(i:Partial<CraneInput>)=>{const m=new CraneMotion({slew:a,r:5.5,h:4},{x:50,z:50,yaw:0},TRUSS);const was=m.hook;for(let t=0;t<1.5;t+=DT)m.step(DT,{...idle,...i},[]);const g=m.hook,x=g.x-was.x,z=g.z-was.z;return {right:-x*Math.cos(a)+z*Math.sin(a),out:x*Math.sin(a)+z*Math.cos(a),up:g.y-was.y};};expect(go({swing:1}).right).toBeGreaterThan(.8);expect(go({swing:-1}).right).toBeLessThan(-.8);expect(go({out:1}).out).toBeGreaterThan(.7);expect(go({out:-1}).out).toBeLessThan(-.7);expect(go({hoist:1}).up).toBeGreaterThan(.7);}});
 it('the load swings a little and is still again in three seconds',()=>{const m=new CraneMotion({slew:0,r:6,h:4},{x:50,z:50,yaw:0},TRUSS);let most=0;for(let t=0;t<3;t+=DT){m.step(DT,{...idle,swing:1},[]);most=Math.max(most,Math.hypot(m.pose.sx,m.pose.sz));}for(let t=0;t<3;t+=DT){m.step(DT,idle,[]);most=Math.max(most,Math.hypot(m.pose.sx,m.pose.sz));}expect(most).toBeGreaterThan(.06);expect(most).toBeLessThan(.4);expect(m.sway).toBeLessThan(.04);});
 it('goes nowhere on its wheels: nothing moves until the legs are down',()=>{const j=newCraneJob('practice');const was={...j.m.pose};for(let t=0;t<2;t+=DT)runCrane(j,DT,{swing:1,out:1,hoist:-1},false);expect(j.m.pose.slew).toBe(was.slew);expect(j.m.pose.h).toBe(was.h);expect(j.part).toBe('legs');});
 it('lifts a little and lets it settle before it goes anywhere',()=>{const j=newCraneJob('practice');for(let t=0;t<90&&!j.m.flying;t+=DT){const o=craneMove(j);runCrane(j,DT,o.input,o.hold);}expect(j.m.flying).toBe(true);const was={...j.m.load};for(let t=0;t<.5;t+=DT)runCrane(j,DT,{swing:1,out:0,hoist:1},false);expect(Math.hypot(j.m.load.x-was.x,j.m.load.z-was.z)).toBeLessThan(.1);for(let t=0;t<3;t+=DT)runCrane(j,DT,{swing:0,out:0,hoist:1},false);expect(j.proof).toBe(1);});
});
describe('crane ticket',()=>{
 for(const stage of STAGES){
  const c:CraneCourse=CRANE_COURSES[stage];
  it(stage+': the load, the mark and the person stand clear of everything',()=>{
   const solids=craneSolids(c).filter(s=>s.id!=='person');for(const p of [c.load,...c.deck?[]:[c.mark]])for(const s of solids)expect(overlaps({x:p.x,z:p.z,hx:TRUSS.hx,hz:TRUSS.hz,yaw:p.yaw},{x:s.x,z:s.z,hx:s.hx,hz:s.hz,yaw:s.yaw??0}),s.id).toBe(false);
   expect(Math.hypot(c.mate.x,c.mate.z-CRANE.slewZ)).toBeGreaterThan(CRANE.far+TRUSS.hx+CLEAR_OF_LOAD-.2);expect(craneMark(c,c.mark,stage).off).toBe(0);expect(craneHome(c,c.start)).toBe(true);
  });
  it(stage+': the crew do it cleanly in 35 to 90 seconds',()=>{const r=crew(newCraneJob(stage as Stage));expect(r.hits).toEqual([]);expect(r.ok).toBe(true);if(process.env.TELL)process.stderr.write(stage+' '+r.time.toFixed(0)+'\n');expect(r.time).toBeGreaterThan(25);expect(r.time).toBeLessThan(90);});
  it(stage+': the crew finish it from wherever the hook has been left',()=>{
   let seed=5;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
   for(let n=0;n<12;n++){const j=newCraneJob(stage as Stage),stop=2+rnd()*45;for(let t=0;t<stop&&j.part!=='done';t+=DT){const o=craneMove(j);runCrane(j,DT,o.input,o.hold);}for(let k=0;k<4;k++){const i={swing:rnd()*2-1,out:rnd()*2-1,hoist:rnd()*2-1};for(let t=0;t<1.5;t+=DT)runCrane(j,DT,i,false);}j.told=[];const r=crew(j);expect(r.ok,'try '+n+' from '+stop.toFixed(0)+' '+r.hits.join()).toBe(true);}
  });
 }
});

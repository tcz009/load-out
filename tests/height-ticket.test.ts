import {describe,expect,it} from 'vitest';
import {HEIGHT_COURSES,HeightCrew,heightSolids,newHeightJob,runHeight,towerSpot,type HeightJob} from '../src/plant/height-job';
import {overlaps} from '../src/plant/forklift-motion';
import {coneSolid} from '../src/plant/ticket-plan';
import {STAGES} from '../src/plant/training';
import {lampById} from '../src/scissor/scissor-plan';
import {ALL,TOWER,TowerMotion,pushedRect,type TowerInput} from '../src/tower/tower-motion';
const DT=1/40,idle:TowerInput={throttle:0,steer:0,climb:0,hold:false};
function crew(j:HeightJob,most=260){const c=new HeightCrew(),hits:string[]=[];let time=0;while(time<most){const o=c.next(DT,j,1e9);if(o.lost)return {ok:false,time,hits:[...hits,'lost '+JSON.stringify(j.m.pose)]};runHeight(j,DT,o.input);for(const e of j.told.splice(0))if(['cone','hit','cut','loose','braked'].includes(e.kind))hits.push(e.kind+' '+(e.id??'')+' '+time.toFixed(0)+' '+j.part);time+=DT;if(j.part==='done')return {ok:true,time,hits};}return {ok:false,time,hits:[...hits,j.part+' '+JSON.stringify(j.m.pose)]};}
describe('mobile tower',()=>{
 it('rolls slowly, turns the way the stick points and rolls on a little',()=>{const m=new TowerMotion({x:0,z:0,heading:0});for(let t=0;t<3;t+=DT)m.step(DT,{...idle,throttle:1},[]);expect(m.pose.speed).toBeCloseTo(TOWER.forward,1);const z=m.pose.z;for(let t=0;t<2;t+=DT)m.step(DT,idle,[]);expect(m.pose.z-z).toBeGreaterThan(.2);expect(m.stopped).toBe(true);for(let t=0;t<2;t+=DT)m.step(DT,{...idle,throttle:.5,steer:1},[]);expect(m.pose.heading).toBeLessThan(-.2);});
 it('nobody goes up until all four brakes are on, and nobody is on it while it moves',()=>{
  const m=new TowerMotion({x:0,z:0,heading:0});for(let t=0;t<2;t+=DT)m.step(DT,{...idle,climb:1},[]);expect(m.way).toBe(0);expect(m.events.some(e=>e.kind==='loose')).toBe(true);
  // Three on is not enough.
  while(m.brakes.filter(Boolean).length<3)m.step(DT,{...idle,hold:true},[]);for(let t=0;t<2;t+=DT)m.step(DT,{...idle,climb:1},[]);expect(m.way).toBe(0);
  for(let t=0;t<12&&!(m.locked&&!m.round);t+=DT)m.step(DT,{...idle,hold:true},[]);expect(m.locked).toBe(true);
  for(let t=0;t<2;t+=DT)m.step(DT,{...idle,throttle:1},[]);expect(Math.hypot(m.pose.x,m.pose.z)).toBe(0);
  let shutAbove=true;for(let t=0;t<14&&!m.atop;t+=DT){m.step(DT,{...idle,climb:1},[]);if(m.height>1.2&&m.way<ALL-.7&&m.hatch<1)shutAbove=false;}expect(m.atop).toBe(true);expect(m.hatch).toBe(0);expect(shutAbove).toBe(true);
  for(let t=0;t<2;t+=DT)m.step(DT,{...idle,throttle:1,steer:1,hold:true},[]);expect(Math.hypot(m.pose.x,m.pose.z)).toBe(0);expect(m.locked).toBe(true);
 });
});
describe('working at height ticket',()=>{
 for(const stage of STAGES){
  const c=HEIGHT_COURSES[stage];
  it(stage+': starts, stands and finishes clear of everything, with the lamp in reach of both hands',()=>{for(const p of [c.start,c.park,towerSpot(c)])for(const s of [...heightSolids(c),...c.cones.map(coneSolid)])expect((s.y0??0)<TOWER.top&&overlaps(pushedRect(p),{x:s.x,z:s.z,hx:s.hx,hz:s.hz,yaw:s.yaw??0}),s.id+' '+JSON.stringify(p)).toBe(false);const up=lampById(c.lamp).y-TOWER.deck;expect(up).toBeGreaterThan(1.4);expect(up).toBeLessThan(1.54);});
  it(stage+': the crew do it cleanly in under 90 seconds',()=>{const r=crew(newHeightJob(stage));expect(r.hits).toEqual([]);expect(r.ok).toBe(true);if(process.env.TELL)process.stderr.write(stage+' '+r.time.toFixed(0)+'\n');expect(r.time).toBeLessThan(90);});
  it(stage+': a slow thumb still gets between the cones without touching one',()=>{
   // Up to a third of a second behind what they see, and a wobble on the stick.
   for(const late of [0,4,8,13]){const j=newHeightJob(stage),b=new HeightCrew(),asked:TowerInput[]=[],hit:string[]=[];let t=0;for(;t<150&&j.part!=='done';t+=DT){const o=b.next(DT,j,1e9).input;asked.push({...o,steer:Math.max(-1,Math.min(1,o.steer+(o.throttle?.15*Math.sin(t*2.3):0)))});runHeight(j,DT,asked[asked.length-1-late]??idle);for(const e of j.told.splice(0))if(e.kind==='cone')hit.push(e.id+' '+t.toFixed(0)+' '+j.part);}expect(hit,late+' late').toEqual([]);expect(j.part,late+' late').toBe('done');}
  });
  it(stage+': the crew finish it from wherever it has been left',()=>{
   let seed=3;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
   for(let n=0;n<8;n++){const j=newHeightJob(stage),b=new HeightCrew(),stop=1+rnd()*50;for(let t=0;t<stop&&j.part!=='done';t+=DT)runHeight(j,DT,b.next(DT,j,1e9).input);for(let k=0;k<4;k++){const i={throttle:rnd()*2-1,steer:rnd()*2-1,climb:rnd()<.4?rnd()*2-1:0,hold:rnd()<.3};for(let t=0;t<1.6;t+=DT)runHeight(j,DT,i);}for(let t=0;t<1.5;t+=DT)runHeight(j,DT,idle);j.told=[];const r=crew(j);expect(r.ok,'try '+n+' from '+stop.toFixed(0)+' '+r.hits.join()).toBe(true);}
  });
 }
});

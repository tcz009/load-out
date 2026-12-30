import {describe,expect,it} from 'vitest';
import {ForkliftAssist,ForkliftMotion,overlaps,type StillagePose} from '../src/plant/forklift-motion';
import {herasSocketSpread} from '../src/barrier/heras-crew-art';
import {BAY,DEEP,HALF,SHIFTS,STAGES,isYours,stageAt,tasksOf} from '../src/toilets/toilet-plan';
import {LOADS,OVER,ROCKING,STILL,lean,mood,rock,type Sway} from '../src/toilets/toilet-load';
import {COMPLETE,NEAR,finishTask,initialToilets,isOpen,judge,isDone,isReady,loadToilets,markFor,openTasks,setDown,startShift,tasksNow,validToilets,type ToiletState} from '../src/toilets/toilet-state';
import {storeOf} from '../src/toilets/toilet-store';
import {homeFor,trip,yardSolids} from '../src/toilets/toilet-run';
const begin=(n=1)=>startShift(initialToilets({finished:[1,2],hands:true}),n);
const stageDone=(s:ToiletState)=>{for(const t of tasksNow(s)){const u=t.stage==='place'?SHIFTS[s.shift-1].units[t.i]:null;s=u?setDown(s,u,judge(s,u,u.mark),true):finishTask(s,t.id,false);}return s;};
describe('Toilet Compound plan',()=>{
 it.each(SHIFTS)('shift $n: rows do not touch, doors face out, accessible units are at the ends',p=>{
  const rect=(s:{x:number;z:number;yaw:number},k:keyof typeof HALF)=>({x:s.x,z:s.z,yaw:s.yaw,hx:HALF[k],hz:DEEP[k]});
  for(const where of ['mark','stock'] as const)for(const [i,a] of p.units.entries())for(const b of p.units.slice(i+1))expect(overlaps(rect(a[where],a.kind),rect(b[where],b.kind)),where+a.id+b.id).toBe(false);
  const rows=new Map<string,typeof p.units[number][]>();for(const u of p.units)if(u.kind!=='urinal'){const front=u.mark.z+Math.cos(u.mark.yaw)*DEEP[u.kind],key=front.toFixed(2)+u.mark.yaw;rows.set(key,[...(rows.get(key)??[]),u]);}
  for(const r of rows.values()){const across=[...r].sort((a,b)=>a.mark.x-b.mark.x),ends=[across[0],across.at(-1)!];expect(r.length).toBeGreaterThan(3);for(const u of r)if(u.kind==='access')expect(ends).toContain(u);
   // A door has open ground in front of it: no unit within reach of its swing.
   for(const u of r)for(const o of p.units)if(o!==u)expect(overlaps(rect(o.mark,o.kind),{x:u.mark.x,z:u.mark.z+Math.cos(u.mark.yaw)*(DEEP[u.kind]+.75),yaw:0,hx:.4,hz:.7})).toBe(false);}
  expect(p.units.some(o=>o.kind==='access'),'accessible').toBe(true);for(const u of p.units)expect(u.mark.x-HALF[u.kind]>p.fence.x0+.6&&u.mark.x+HALF[u.kind]<p.fence.x1-.6&&u.mark.z-DEEP[u.kind]>p.fence.z0+.4&&u.mark.z+DEEP[u.kind]<p.fence.z1-1.5).toBe(true);
 });
 it.each(SHIFTS)('shift $n: the fence closes everywhere but the way in, one block at each join, clips where two panels meet',p=>{
  const round=2*((p.fence.x1-p.fence.x0)+(p.fence.z1-p.fence.z0))/BAY;expect(p.panels.length).toBe(Math.round(round)-1);expect(p.blocks.length).toBe(p.panels.length+1);expect(p.clips.length).toBe(p.panels.length-1);
  // Every post stands in a hole in its block.
  p.panels.forEach((q,i)=>{for(const k of [i,i+1]){const b=p.blocks[k],d=[b.x-q.x,b.z-q.z],along=d[0]*Math.cos(q.yaw)-d[1]*Math.sin(q.yaw),post=Math.sign(along)*(BAY/2-herasSocketSpread),at=[q.x+post*Math.cos(q.yaw),q.z-post*Math.sin(q.yaw)];
   const miss=Math.min(...[-1,1].map(s=>Math.hypot(at[0]-b.x-s*herasSocketSpread*Math.sin(b.yaw),at[1]-b.z-s*herasSocketSpread*Math.cos(b.yaw))));expect(miss,q.id).toBeLessThan(.035);}});
  expect(p.panels.every(q=>Math.hypot(q.x-p.wayIn.x,q.z-p.wayIn.z)>BAY*.7)).toBe(true);
 });
 it('fence after the toilets, clips after the panels, water before the cloth, cloth last, and the forklift gone first',()=>{
  const order=['place','pull-out','blocks','panels','clips','basins','water','cloth','doors','hand-over'];expect(STAGES.map(s=>s.id)).toEqual(order);expect(STAGES.filter(s=>s.crew==='toilet').map(s=>s.id)).toEqual(['place','pull-out']);
  for(const p of SHIFTS)for(const s of STAGES){const t=tasksOf(p,s.id);expect(t.length,s.id).toBeGreaterThan(0);expect(t.some(isYours),s.id).toBe(true);}
 });
});
describe('Toilet Compound rules',()=>{
 it('counts a unit only on a free mark for its kind, and says why not',()=>{
  const s=begin(),p=SHIFTS[0],[a,b]=p.units,access=p.units.find(u=>u.kind==='access')!,at=(u:typeof a,dx=0,dz=0,turn=0)=>({x:u.mark.x+dx,z:u.mark.z+dz,yaw:u.mark.yaw+turn});
  expect(judge(s,a,at(b)).result).toBe('bang');expect(judge(s,a,at(b,.3,.2,.2)).result).toBe('near');expect(judge(s,a,at(b,0,0,Math.PI)).result).toBe('backwards');expect(judge(s,a,at(b,0,0,1.2)).result).toBe('loose');expect(judge(s,a,{x:0,z:-7,yaw:0}).result).toBe('loose');expect(judge(s,a,at(access)).result).toBe('wrong-mark');expect(judge(s,access,at(access)).result).toBe('bang');
  expect(setDown(s,a,judge(s,a,at(access)),true)).toBe(s);const one=setDown(s,a,judge(s,a,at(b)),true);expect(one.at).toEqual({[a.id]:b.id});expect(one.bang).toBe(1);expect(judge(one,b,at(b)).result).toBe('loose');expect(markFor(one,b,b.mark)!.id).not.toBe(b.id);expect(validToilets(one)).toBe(true);expect(NEAR.off).toBeLessThan(1);
 });
 it('runs a whole shift in order, refuses work from a later stage, and opens the next shift',()=>{
  let s=begin();s={...s,finished:[]};expect(isOpen(s,2)).toBe(false);for(const stage of STAGES){expect(s.stage).toBe(stage.id);if(stage.id!=='cloth')expect(finishTask(s,'cloth-1',true)).toBe(s);s=stageDone(s);expect(validToilets(JSON.parse(JSON.stringify(s)))).toBe(true);}
  expect(s.stage).toBe(COMPLETE);expect(s.finished).toEqual([1]);expect(isOpen(s,2)).toBe(true);
 });
 it('works along the fence from both ends, and nothing goes up before what holds it',()=>{
  let s=begin();while(s.stage!=='blocks')s=stageDone(s);const p=SHIFTS[0],id=(l:{id:string}[])=>l.map(t=>t.id),task=(stage:string,i:number)=>tasksOf(p,stage).find(t=>t.i===i)!,did=(...l:string[])=>{for(const q of l){const was=s;s=finishTask(s,q,false);expect(s,q).not.toBe(was);expect(validToilets(JSON.parse(JSON.stringify(s))),q).toBe(true);}};
  expect(id(openTasks(s)).slice(0,4)).toEqual(['block-1','block-12','block-2','block-11']);expect(id(openTasks(s,['block-1']))).not.toContain('block-1');expect(isReady(s,task('panels',0))).toBe(false);
  did('block-1','block-2');expect(isReady(s,task('panels',0))).toBe(true);expect(isReady(s,task('panels',1))).toBe(false);did('panel-1');expect(s.stage).toBe('blocks');expect(isDone(s,task('panels',0))).toBe(true);expect(isReady(s,task('clips',1))).toBe(false);
  did('block-3','panel-2');expect(isReady(s,task('clips',1))).toBe(true);did('clip-2');expect(isReady(s,task('cloth',0)),'water first').toBe(false);
  for(let i=3;i<12;i++)did('block-'+(i+1));expect(s.stage).toBe('panels');expect(s.done).toEqual(['panel-1','panel-2']);for(let i=2;i<11;i++)did('panel-'+(i+1));expect(s.stage).toBe('clips');expect(isReady(s,task('water',0))).toBe(false);did('basin-1','water-1');expect(isReady(s,task('cloth',0))).toBe(true);expect(isReady(s,task('cloth',4)),'clips first').toBe(false);did('cloth-1');
  // Straight past the steps that were finished on the way.
  for(const t of tasksNow(s))if(!isDone(s,t))did(t.id);expect(s.stage).toBe('cloth');expect(s.done).toEqual(['cloth-1']);for(const t of tasksNow(s))if(!isDone(s,t)){expect(isReady(s,tasksOf(p,'doors')[0])).toBe(false);did(t.id);}expect(s.stage).toBe('doors');
 });
 it.each(SHIFTS)('shift $n: a fair few of each for the player, all on one stretch, and every piece lies near where it goes',p=>{
  for(const stage of ['blocks','panels','clips','cloth','doors']){const n=tasksOf(p,stage).filter(isYours).length;expect(n,stage).toBeGreaterThanOrEqual(3);expect(n,stage).toBeLessThanOrEqual(4);}
  const {carry}=storeOf(p);for(const [kit,l] of Object.entries(carry)){expect(l.reduce((a,b)=>a+b)/l.length,kit).toBeLessThan(6);expect(Math.max(...l),kit).toBeLessThan(11);}
 });
 it('keeps the shifts handed over when a half-done one was saved with an older layout',()=>{
  const old={...begin(2),finished:[1],done:['unit-1'],at:{'unit-1':'unit-1'}},was=globalThis.localStorage;expect(validToilets(old)).toBe(false);Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>JSON.stringify(old),setItem(){}}});try{const s=loadToilets();expect(s.finished).toEqual([1]);expect(s.stage).toBe('choose');expect(isOpen(s,2)).toBe(true);}finally{Object.defineProperty(globalThis,'localStorage',{configurable:true,value:was});}
 });
 it('throws away a save that could not have happened',()=>{const s=begin();for(const bad of [null,{},{...s,version:2},{...s,shift:9},{...s,stage:'nope'},{...s,done:['unit-1']},{...s,done:['unit-1'],at:{'unit-1':'unit-6'}},{...s,stage:'blocks',done:['block-1','block-1']}])expect(validToilets(bad)).toBe(false);});
});
describe('A tall light load on the forks',()=>{
 const run=(speed:(t:number)=>number,bend:(t:number)=>number,fork=.3,seconds=6)=>{let s:Sway=STILL,most=0;for(let t=0;t<seconds;t+=1/60){s=rock(s,(speed(t+1/60)-speed(t))*60,speed(t)*bend(t)*speed(t),fork,1/60);most=Math.max(most,lean(s));}return most;};
 it('rides steady when driven gently, rocks when thrown about, and goes over with the forks up',()=>{
  const gentle=(t:number)=>Math.min(1.5,t*.9);expect(run(gentle,()=>.2)).toBeLessThan(ROCKING);
  const hard=(t:number)=>t<2?Math.min(2.2,t*1.27):Math.max(0,2.2-(t-2)*3.6);const low=run(hard,()=>0);expect(low).toBeGreaterThan(ROCKING*.8);expect(low).toBeLessThan(OVER);expect(run(hard,()=>0,1.5)).toBeGreaterThan(OVER);
  // Full lock at full speed, one way then the other.
  expect(run(t=>Math.min(2.2,t*1.27),t=>t%1.5<.75?.45:-.45)).toBeGreaterThan(OVER);expect(mood(STILL)).toBe('steady');
 });
 it('goes over when it is driven flat out into something, and only wobbles at a crawl',()=>{const hit=(v:number)=>{let s=rock(STILL,0,0,.3,1/60,v),most=0;for(let i=0;i<120;i++){s=rock(s,0,0,.3,1/60);most=Math.max(most,lean(s));}return most;};expect(hit(2.2)).toBeGreaterThan(OVER);expect(hit(.8)).toBeLessThan(OVER);});
});
describe('Letting the toilet crew drive',()=>{
 it.each(SHIFTS)('shift $n: every unit goes on with the ordinary controls, without touching anything or rocking over',p=>{
  const placed:Record<string,string>=Object.fromEntries(p.units.filter(u=>u.set).map(u=>[u.id,u.id])),todo=p.units.filter(u=>!u.set);let from=homeFor(todo[0]);
  todo.forEach((u,i)=>{
   const m=new ForkliftMotion(from.x,from.z,from.heading,LOADS[u.kind]);m.pose={...from};const auto=new ForkliftAssist(trip(u,u.mark,todo[i+1])),solids=yardSolids(p.units.filter(o=>o!==u).map(o=>({kind:o.kind,at:placed[o.id]?o.mark:o.stock,set:!!placed[o.id]})));let s:StillagePose={...u.stock,y:0},sway=STILL,most=0,t=0,bumps='';
   for(;!auto.done&&t<90;t+=1/60){const was=m.pose.speed,h=m.pose.heading,r=m.step(auto.input(m,s,1/60),1/60,solids,[],s);s=r.stillage??s;if(r.event==='bump')bumps+=m.bump+' ';if(m.carrying){sway=rock(sway,(m.pose.speed-was)*60,m.pose.speed*(m.pose.heading-h)*60,m.pose.fork,1/60);most=Math.max(most,lean(sway));}}
   expect(bumps,u.id).toBe('');expect(auto.done,u.id+JSON.stringify(m.pose)+JSON.stringify(auto.step)?.slice(0,80)).toBe(true);expect(most,u.id).toBeLessThan(OVER*.8);expect(Math.hypot(s.x-u.mark.x,s.z-u.mark.z),u.id).toBeLessThan(.3);expect(Math.abs(s.yaw-u.mark.yaw)).toBeLessThan(.1);if(process.env.SHOW)console.log(u.id,t.toFixed(1)+'s',most.toFixed(3),(s.x-u.mark.x).toFixed(3),(s.z-u.mark.z).toFixed(3));
   placed[u.id]=u.id;from=todo[i+1]?homeFor(todo[i+1]):from;if(todo[i+1])expect(Math.hypot(m.pose.x-from.x,m.pose.z-from.z),u.id).toBeLessThan(.7);
  });
 });
});

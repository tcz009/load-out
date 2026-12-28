import {beforeEach,describe,expect,it} from 'vitest';
import {existsSync} from 'node:fs';
import * as T from 'three';
import {ALL_GAFFER_CUES} from '../src/game/audio';
import {CARRY,PUSH,RUN,clear,drive,fit,guide,inSpray,pressGrade,type Body} from '../src/nye/hand-drive';
import {aroundBlocks} from '../src/nye/riverside-moves';
import {BLOCKS,FLAMES,KIT_TASKS,LIT_WAYS,SOLID,STAGES,TASKS,YOU,YOURS,clearAt,flameX,gatherAt,goesLeft,groundAt,leftWay,litUnits,readyAt,restAt,stageTasks,waitAt,type Point} from '../src/nye/stadium-pyro-plan';
import {COMPLETE,STADIUM_PYRO_KEY,canSneak,finishTask,initialStadiumPyro,isStadiumPyroCompleted,loadStadiumPyro,marksShown,nextOff,openTasks,outCount,pickMark,placeOf,pressCue,saveStadiumPyro,sneakIn,stageOf,stillLit,tasksNow,validStadiumPyro,type StadiumPyroState} from '../src/nye/stadium-pyro-state';
import {buildStadiumBowl} from '../src/stadium/stadium-bowl';
const kept=new Map<string,string>();
beforeEach(()=>{kept.clear();Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>kept.get(k)??null,setItem:(k:string,v:string)=>void kept.set(k,v),removeItem:(k:string)=>void kept.delete(k)}});});
const step=(s:StadiumPyroState)=>{const t=openTasks(s)[0];return t?finishTask(s,t.id,true):pressCue(s);};
const until=(id:string,lit=0)=>{let s=initialStadiumPyro(lit);for(let i=0;s.stage!==id&&i<400;i++)s=step(s);return s;};
const at=(id:string)=>STAGES.findIndex(s=>s.id===id);
const apart=(list:readonly Point[])=>Math.min(...list.flatMap((a,i)=>list.slice(i+1).map(b=>Math.hypot(a[0]-b[0],a[1]-b[1]))));
describe('Stadium Pyro Crew match night',()=>{
 it('runs in Tommy’s order: ready, out, in, on, back, show, run on, wheel out, check, load, home',()=>{
  expect(FLAMES).toBe(15);expect(new Set(TASKS.flame.map(t=>t.label)).size).toBe(15);
  const order=['setup','crew-out','stand-by','push-on','stand-back','walk-out','still-alight','wheel-out','check','load','home'].map(at);expect(order).not.toContain(-1);expect(order).toEqual([...order].sort((a,b)=>a-b));
 });
 it('takes all fifteen out and back, and is a valid save at every step',()=>{
  let s=initialStadiumPyro(37),steps=0;while(s.stage!==COMPLETE&&steps++<400){expect(validStadiumPyro(JSON.parse(JSON.stringify(s)))).toBe(true);saveStadiumPyro(s);expect(loadStadiumPyro()).toEqual(s);s=step(s);}
  expect(s).toMatchObject({stage:COMPLETE,ending:'home',mistakes:0});expect(outCount(s,'flame')).toBe(0);expect(outCount(s,'mat')).toBe(0);saveStadiumPyro(s);expect(isStadiumPyroCompleted()).toBe(true);
 });
 it('has every unit ready before the crew go out, and never moves one until its flame is out',()=>{
  const places=(id:string)=>new Set(TASKS.flame.map(t=>placeOf(until(id),t)));
  expect(places('crew-out')).toEqual(new Set(['ready']));expect(places('stand-by')).toEqual(new Set(['ready']));for(const id of ['stand-back','walk-out','hold','still-alight','wheel-out'])expect(places(id)).toEqual(new Set(['mark']));expect(places('check')).toEqual(new Set(['ready']));
  for(const x of STAGES.slice(at('walk-out'),at('wheel-out')))expect(x.jobs?.some(j=>j==='flame')??false).toBe(false);
  expect(stillLit(until('hold',9))).toHaveLength(3);expect(stillLit(until('wheel-out',9))).toEqual([]);
 });
 it('wants the exact number next, and the crew can be sent ahead within a row',()=>{
  const s=initialStadiumPyro(0),open=openTasks(s),wrong=open[2];expect(pickMark(s,wrong.id)).toEqual({ok:false,wanted:open[0]});expect(pickMark(s,open[0].id)).toMatchObject({ok:true});
  expect(openTasks(s,[open[0].id]).map(t=>t.id)).toEqual(open.slice(1).map(t=>t.id));expect(openTasks(s,open.map(t=>t.id))).toEqual([]);expect(pickMark(s,'flame-01')).toEqual({ok:false});
 });
 it('hides which three are still alight among each five, one in every third',()=>{
  for(let way=0;way<LIT_WAYS;way++){const n=litUnits(way);expect(n.map(x=>Math.floor((x-1)/5))).toEqual([0,1,2]);}
  const s=until('still-alight',57),lit=openTasks(s)[0],shown=marksShown(s);expect(shown).toHaveLength(5);const out=shown.find(t=>t.id!==lit.id)!;expect(pickMark(s,out.id)).toEqual({ok:false,out:true});expect(pickMark(s,lit.id)).toMatchObject({ok:true});expect(tasksNow(s)).toHaveLength(3);
 });
 it('fires only the cue Jim called, in order',()=>{let s=until('walk-out');for(let c=0;c<5;c++){expect(pressCue(s,(c+2)%5)).toEqual({...s,mistakes:s.mistakes+1});s=pressCue(s,c);}expect(s.stage).toBe('hold');});
 it('lets number eight sneak in to the football, but only once the van is loaded',()=>{
  for(const x of STAGES.slice(0,-1)){const s=until(x.id);expect(canSneak(s)).toBe(false);expect(sneakIn(s)).toBe(s);}
  const s=sneakIn(until('home'));expect(s).toMatchObject({stage:COMPLETE,ending:'football'});expect(validStadiumPyro(s)).toBe(true);expect(sneakIn(until(COMPLETE)).ending).toBe('football');expect(YOU).toBeLessThanOrEqual(FLAMES);
 });
 it('has a recording behind every line it asks Jim for',()=>{
  const lines=new Set([...STAGES.flatMap(x=>[x.voice,...(x.after??[])]),...[1,2,3,4,5].map(n=>'gaffer.pyro.cue'+n),'gaffer.pyro.wrong','gaffer.seating.grandstand_complete','truck.door'].filter(Boolean));
  for(const id of lines){const cue=ALL_GAFFER_CUES.find(c=>c.event===id);expect(cue,String(id)).toBeTruthy();expect(existsSync('public/audio/packs/gaffer/'+cue!.takes[0].file)).toBe(true);}
 });
 it('gives every piece and every person their own place, clear of the van',()=>{
  for(const place of ['van','ready','mark'] as const)expect(apart(TASKS.flame.map(t=>{const r=restAt(t,place);return [r.x,r.z] as Point;}))).toBeGreaterThan(.4);
  expect(new Set(KIT_TASKS.map(t=>JSON.stringify(restAt(t,'van')))).size).toBe(KIT_TASKS.length);
  const n=Array.from({length:FLAMES},(_,i)=>i+1);for(const list of [n.map(waitAt),n.map(clearAt),n.map(i=>gatherAt(i-1)),n.map(readyAt)]){expect(apart(list)).toBeGreaterThan(.95);for(const [x,z] of list)expect(BLOCKS.some(b=>x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1)).toBe(false);}
  const deep=stageTasks(STAGES.find(x=>x.id==='load')!).filter(t=>t.kit==='flame').map(t=>-restAt(t,'van').z);expect(deep).toEqual([...deep].sort((a,b)=>b-a));
 });
 it('walks round the van, never through its side',()=>{
  const path=aroundBlocks([[22,-42],[33,-41]],BLOCKS);expect(path.length).toBeGreaterThan(2);for(let i=1;i<path.length;i++)for(let u=0;u<=1;u+=.02)expect(groundAt(path[i-1][0]+(path[i][0]-path[i-1][0])*u,path[i-1][1]+(path[i][1]-path[i-1][1])*u)).toBe(0);
 });
 it('borrows the changeover bowl without its pitch, and leaves the changeover’s own as it was',()=>{
  const names=(plan?:Parameters<typeof buildStadiumBowl>[1])=>{const g=new T.Group();buildStadiumBowl(g,plan);const seats=g.getObjectByName('individual-seat-bases') as T.InstancedMesh;return {n:g.children.length,seats:seats.count};};
  const old=names(),closed=names({grounds:false,open:()=>false,far:()=>true,high:()=>true,wall:()=>true});expect(closed.n).toBeLessThan(old.n);expect(closed.seats).toBeGreaterThan(old.seats);
 });
 it('hands the player their own pieces in Tommy’s order while the crew bring the rest',()=>{
  for(const [id,mine] of Object.entries(YOURS)){const stage=STAGES.find(x=>x.id===id)!,order=stageTasks(stage).map(t=>t.id);expect(mine.length).toBeGreaterThan(0);for(const m of mine)expect(order).toContain(m);
   let s=until(id);const got:string[]=[],claimed:string[]=[];for(let i=0;i<99&&s.stage===id;i++){const n=nextOff(s,claimed);if(n){claimed.push(n.task.id);got.push(n.task.id);if(n.yours)expect(mine).toContain(n.task.id);}else s=finishTask(s,claimed.shift()!,false);}expect(got).toEqual(order);}
 });
 it('steers a unit off the ramp and onto its tape with the stick alone',()=>{
  // A simple driver: turn to the next corner, push, and ease off at the end.
  const [x,z]=readyAt(13);let b:Body={x:27,z:-35,yaw:-Math.PI/2,speed:0};const goal={x,z,yaw:0},way:Point[]=[[24.8,-35.4],[24.8,z-1.65],[x,z-1.65],[x,z]];let t=0;
  while(t<40&&!(fit(b,goal).on&&Math.abs(b.speed)<1)){const [gx,gz]=way[0],d=Math.hypot(gx-b.x,gz-b.z);if(way.length>1&&d<.5){way.shift();continue;}const off=Math.atan2(Math.sin(Math.atan2(gx-b.x,gz-b.z)-b.yaw),Math.cos(Math.atan2(gx-b.x,gz-b.z)-b.yaw));
   b=clear(guide(drive(b,{steer:Math.max(-1,Math.min(1,-off*2)),throttle:Math.abs(off)>.6?0:d<1?.35:.9,spray:false},PUSH,.02),goal,.02),[],SOLID,.34,.67).body;t+=.02;}
  expect(fit(b,goal).on).toBe(true);expect(t).toBeLessThan(25);
 });
 it('wheels half out to the left and half to the right, and number 8 can be steered the long way round',()=>{
  const out=stageTasks(STAGES.find(x=>x.id==='wheel-out')!).map(t=>t.n);expect(out).toEqual([15,14,13,12,11,10,9,1,2,3,4,5,6,7,8]);expect(out.filter(goesLeft)).toHaveLength(8);
  for(const n of out.filter(goesLeft)){let p:Point=[flameX(n),-28.4];for(const q of leftWay(n)){for(let u=0;u<=1;u+=.01){const x=p[0]+(q[0]-p[0])*u,z=p[1]+(q[1]-p[1])*u;for(const o of SOLID)expect(x>o.x0-.34&&x<o.x1+.34&&z>o.z0-.34&&z<o.z1+.34).toBe(false);}p=q;}expect(p).toEqual(readyAt(n));}
  // The same simple driver, all the way round with everybody else already parked.
  const [x,z]=readyAt(YOU),goal={x,z,yaw:Math.PI},way=leftWay(YOU),parked=out.filter(n=>n!==YOU).map(n=>({x:readyAt(n)[0],z:readyAt(n)[1],r:.27}));let b:Body={x:flameX(YOU),z:-28.4,yaw:-Math.PI/2,speed:0},t=0;
  while(t<90&&!(fit(b,goal).on&&Math.abs(b.speed)<1)){const [gx,gz]=way[0],d=Math.hypot(gx-b.x,gz-b.z);if(way.length>1&&d<.5){way.shift();continue;}const off=Math.atan2(Math.sin(Math.atan2(gx-b.x,gz-b.z)-b.yaw),Math.cos(Math.atan2(gx-b.x,gz-b.z)-b.yaw));
   b=clear(guide(drive(b,{steer:Math.max(-1,Math.min(1,-off*2)),throttle:Math.abs(off)>.6?0:d<1?.35:.9,spray:false},PUSH,.02),goal,.02),parked,SOLID,.34,.67).body;t+=.02;}
  expect(fit(b,goal).on).toBe(true);expect(t).toBeGreaterThan(20);expect(t).toBeLessThan(60);
 });
 it('stops kit and people going through anything, however hard they push',()=>{
  for(const s of SOLID.slice(0,4))for(const gait of [PUSH,CARRY,RUN]){let b:Body={x:(Math.max(s.x0,-14)+s.x1)/2,z:s.z1+2,yaw:Math.PI,speed:0};for(let i=0;i<300;i++)b=clear(drive(b,{throttle:1,steer:0,spray:false},gait,.03),[],SOLID,.3).body;expect(b.z).toBeGreaterThanOrEqual(s.z1+.29);}
  let b:Body={x:0,z:0,yaw:0,speed:2};let hit=0;for(let i=0;i<100;i++){const c=clear(drive(b,{throttle:1,steer:0,spray:false},PUSH,.03),[{x:.02,z:2,r:.3}],[],.34);b=c.body;hit=Math.max(hit,c.hit);expect(Math.hypot(b.x-.02,b.z-2)).toBeGreaterThan(.63);}expect(hit).toBeGreaterThan(.7);
 });
 it('only puts out what is in front of the nozzle, and grades the call',()=>{const b:Body={x:0,z:0,yaw:0,speed:0};expect(inSpray(b,0,1.5)).toBe(true);expect(inSpray(b,.3,1)).toBe(true);expect(inSpray(b,0,-1)).toBe(false);expect(inSpray(b,0,4)).toBe(false);expect(inSpray(b,2,.6)).toBe(false);expect([.2,.9,2].map(pressGrade)).toEqual(['bang on','good','late']);});
 it('turns away a broken save',()=>{for(const bad of ['{}','null','[1]','{"version":1,"stage":"setup","done":["nope"],"cue":0,"byHand":0,"mistakes":0,"lit":0,"ending":null}','{"version":1,"stage":"walk-out","done":[],"cue":9,"byHand":0,"mistakes":0,"lit":0,"ending":null}','{"version":1,"stage":"complete","done":[],"cue":0,"byHand":0,"mistakes":0,"lit":0,"ending":null}']){kept.set(STADIUM_PYRO_KEY,bad);expect(stageOf(loadStadiumPyro())?.id).toBe('setup');expect(loadStadiumPyro().byHand).toBe(0);}});
});

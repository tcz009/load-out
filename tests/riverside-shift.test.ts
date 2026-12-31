import {beforeEach,describe,expect,it,vi} from 'vitest';
import {existsSync} from 'node:fs';
import {PYRO_GAFFER_CUES} from '../src/game/audio';
import {aroundVans,groundAt} from '../src/nye/riverside-moves';
import {ALL_TASKS,FEED_Z,FLAMES,GROUND,PUBLIC,STAGES,RIG,TASKS,VANS,LANES,CLEAR,WAIT,CONSOLE,FENCE,cablePath,homeOf,stageTasks,vanFor,vanSlot} from '../src/nye/riverside-plan';
import {ColourWave} from '../src/render/colour-wave';
import {PODS,eyeArt} from '../src/nye/riverside-art';
import {POD_COUNT} from '../src/nye/nye-state';
import {COMPLETE,RIVERSIDE_KEY,finishTask,initialRiverside,isOut,loadRiverside,nextTask,openTasks,outCount,pickMark,pressCue,saveRiverside,stageOf,validRiverside,type RiversideState} from '../src/nye/riverside-state';
const kept=new Map<string,string>();
beforeEach(()=>{kept.clear();Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>kept.get(k)??null,setItem:(k:string,v:string)=>void kept.set(k,v),removeItem:(k:string)=>void kept.delete(k)}});});
const step=(s:RiversideState)=>{const t=nextTask(s);return t?finishTask(s,t.id,true):pressCue(s);};
const until=(id:string)=>{let s=initialRiverside();for(let i=0;s.stage!==id&&i<400;i++)s=step(s);return s;};
describe('Pyro Crew riverside shift',()=>{
 it('has Tommy’s fifteen flames, numbered once each, and twelve lighting dollies',()=>{
  expect(FLAMES).toBe(15);expect(TASKS.flame.map(t=>t.label)).toHaveLength(15);expect(new Set(TASKS.flame.map(t=>t.label)).size).toBe(15);expect(TASKS.dolly).toHaveLength(12);expect(new Set(ALL_TASKS.map(t=>t.id)).size).toBe(ALL_TASKS.length);
 });
 it('takes everything out, brings every piece back, and is a valid save at every step',()=>{
  let s=initialRiverside(),steps=0;while(s.stage!==COMPLETE&&steps++<400){expect(validRiverside(JSON.parse(JSON.stringify(s)))).toBe(true);saveRiverside(s);expect(loadRiverside()).toEqual(s);s=step(s);}
  expect(s.stage).toBe(COMPLETE);expect(s.byHand).toBe(ALL_TASKS.length*2);for(const t of ALL_TASKS)expect(isOut(s,t)).toBe(false);
  expect(ALL_TASKS.every(t=>isOut(until('midnight'),t))).toBe(true);
 });
 it('wants the exact number off the van, and the crew can be sent ahead within a group',()=>{
  const s=until('flames'),open=openTasks(s),wrong=open.find(t=>t.id!==open[0].id)!;expect(pickMark(s,wrong.id)).toEqual({ok:false,wanted:open[0]});expect(pickMark(s,open[0].id)).toMatchObject({ok:true});
  const claimed=[open[0].id];expect(openTasks(s,claimed).map(t=>t.id)).toEqual(open.slice(1).map(t=>t.id));expect(openTasks(s,open.map(t=>t.id))).toEqual([]);
 });
 it('fires only the cue Jim called, in order, and never skips the all clear after the show',()=>{
  let s=until('midnight');for(let c=0;c<5;c++){const wrong=pressCue(s,(c+2)%5);expect(wrong).toEqual({...s,mistakes:s.mistakes+1});s=pressCue(s,c);}
  expect(s.stage).toBe('show');const ids=STAGES.map(x=>x.id);expect(ids.slice(ids.indexOf('show'),ids.indexOf('flames-in')+1)).toEqual(['show','made-safe','flames-in']);
  expect(ids.indexOf('clear')).toBe(ids.indexOf('midnight')-1);expect(outCount(s,'flame')).toBe(15);
 });
 it('has a recording behind every line it asks Jim for',()=>{
  const lines=new Set([...STAGES.flatMap(x=>[x.voice,...(x.after??[])]),'cue1','wrong','wrap'].filter(Boolean));
  for(const id of lines){const cue=PYRO_GAFFER_CUES.find(c=>c.event==='gaffer.pyro.'+id);expect(cue,String(id)).toBeTruthy();expect(existsSync('public/audio/packs/gaffer/'+cue!.takes[0].file)).toBe(true);}
  expect(lines.size).toBe(PYRO_GAFFER_CUES.length);
 });
 it('gives each piece its own place in its van, and the van needs the deepest first',()=>{
  for(const v of VANS){const mine=[...TASKS.dolly,...TASKS.flame].filter(t=>vanFor(t)===v),at=mine.map(t=>JSON.stringify(vanSlot(t)));expect(new Set(at).size).toBe(mine.length);}
  const back=stageTasks(STAGES.find(x=>x.id==='flames-in')!).map(t=>vanSlot(t).deep);expect(back).toEqual([...back].sort((a,b)=>b-a));
 });
 it('walks round a van, never through its side',()=>{
  for(const v of VANS)for(const x of [v.x-v.out*.5,v.x-v.out*2,v.x-v.out*4]){const path=aroundVans([[x,v.z-4],[x+.6,v.z+4]]);expect(path.length).toBeGreaterThan(2);
   for(let i=1;i<path.length;i++)for(let u=0;u<=1;u+=.02)expect(groundAt(path[i-1][0]+(path[i][0]-path[i-1][0])*u,path[i-1][1]+(path[i][1]-path[i-1][1])*u)).toBe(0);}
 });
 it('stands every light, cable, van and crew on the wheel’s bank, and the public over the river',()=>{
  const {west,east,back,edge,far}=GROUND,here=(x:number,z:number,what:string)=>{expect(x,what).toBeGreaterThan(west);expect(x,what).toBeLessThan(east);expect(z,what).toBeGreaterThan(back);expect(z,what).toBeLessThan(edge);};
  for(const t of ALL_TASKS){here(t.x,t.z,t.id);here(...homeOf(t),t.id+' by the van');}
  for(const t of TASKS.cable)for(const p of cablePath(t))here(...p,t.id);
  for(const v of VANS){here(v.x,v.z,v.id);here(v.x-v.out*6.1,v.z,v.id+' cab');}
  for(const [who,at] of [...Object.entries(WAIT),...Object.entries(CLEAR)])for(const p of at)here(...p,who);
  for(const l of Object.values(LANES)){here(0,l.out,'lane');here(0,l.back,'lane');}
  here(CONSOLE.x,CONSOLE.z,'show desk');here(RIG.x-RIG.length/2,RIG.z,'light rig');here(RIG.x+RIG.length/2,RIG.z,'light rig');here(0,FEED_Z,'supply boxes');here(0,FENCE.z,'fence');
  expect(far).toBeGreaterThan(edge+10);expect(PUBLIC.line).toBeGreaterThan(far);expect(PUBLIC.front-.3).toBeGreaterThan(PUBLIC.line);
 });
 it('spreads the twelve lights evenly either side of the wheel, clear of the flames',()=>{
  const x=TASKS.dolly.map(t=>t.x).sort((a,b)=>a-b);expect(x.filter(v=>v<0)).toHaveLength(6);for(let i=1;i<12;i++)expect(x[i]-x[i-1]).toBeGreaterThan(2);
  const flame=Math.max(...TASKS.flame.map(t=>Math.abs(t.x)));for(const v of x)expect(Math.abs(v)-flame).toBeGreaterThan(1.5);
 });
 it('has 32 pods on the big wheel, in both jobs that build it',()=>{vi.stubGlobal('matchMedia',()=>({matches:false}));expect(PODS).toBe(32);expect(POD_COUNT).toBe(32);expect(eyeArt(new ColourWave()).pods.count).toBe(32);});
 it('keeps the long light rig and its fence clear of every mark, cable, van and crew',()=>{
  const w=RIG.fence.panels/2*FENCE.pitch+.35,front=RIG.fence.front-.35,inside=(x:number,z:number,room=0)=>Math.abs(x-RIG.x)<w+room&&z>front-room;
  expect(RIG.lights).toBe(5);expect(RIG.length/2).toBeLessThan(w-.35);
  for(const t of ALL_TASKS)expect(inside(t.x,t.z,.6),t.id).toBe(false);
  for(const t of TASKS.cable)for(const [x,z] of cablePath(t))expect(inside(x,z,.3),t.id).toBe(false);
  for(const [x,z] of [...WAIT.east,...CLEAR.east,[CONSOLE.x,CONSOLE.z] as const])expect(inside(x,z,.6)).toBe(false);
  expect(LANES['east-lights'].out).toBeLessThan(front-.6);for(const v of VANS)expect(inside(v.x,v.z+1.1,1)).toBe(false);
 });
 it('opens a job saved on the old two banks with the same pieces done, and it can be finished',()=>{
  const old={fence:['fence-eye-west','fence-eye-east','fence-far-west'],cable:['cable-eye-west','cable-far-west','cable-far-east','cable-eye-east','ramp-eye-west','ramp-far-east'],lights:['dolly-03','dolly-01','dolly-02','dolly-06','dolly-12'],flames:['flame-03','flame-01'],'cable-in':['ramp-far-east','ramp-far-west'],'lights-in':['dolly-11','dolly-10'],'fence-in':['fence-far-east']};
  for(const [stage,done] of Object.entries(old)){kept.set(RIVERSIDE_KEY,JSON.stringify({version:1,stage,done,cue:0,byHand:4,mistakes:1}));
   let s=loadRiverside();expect(s.stage).toBe(stage);expect(s.done).toHaveLength(done.length);expect(new Set(s.done).size).toBe(done.length);expect(s.byHand).toBe(4);expect(validRiverside(s)).toBe(true);
   for(let i=0;s.stage!==COMPLETE&&i<400;i++)s=step(s);expect(s.stage).toBe(COMPLETE);}
 });
 it('turns away a broken save',()=>{for(const bad of ['{}','null','[1]','{"version":1,"stage":"flames","done":["nope"],"cue":0,"byHand":0,"mistakes":0}','{"version":1,"stage":"midnight","done":[],"cue":9,"byHand":0,"mistakes":0}']){kept.set(RIVERSIDE_KEY,bad);expect(loadRiverside()).toEqual(initialRiverside());}expect(stageOf(initialRiverside())?.id).toBe('fence');});
});

import {describe,expect,it} from 'vitest';
import {pedestrianClear} from '../src/render/pedestrian-nav';
import {MOST,RAT_ROOM,RAT_SIZE,RefuseRats,lyingAbout,ratsFor} from '../src/refuse/refuse-rats';
import {IDLE,RefuseSim,type Input} from '../src/refuse/refuse-sim';
import {COMPLETE,initialRefuse,startShift} from '../src/refuse/refuse-state';
import {bot,play,type Report} from './refuse-round-play';
/** Walks up, stands about while it spills, and only then does the job. */
const messy=(s:RefuseSim):Input=>{const g=s.you?.goal,a=s.you?.agent;return s.time<110&&g&&a&&Math.hypot(a.x-g.x,a.z-g.z)<4?IDLE:bot(s);};
const KINDS={clean:{hands:true,input:bot},messy:{hands:true,input:messy},crew:{hands:false,input:undefined}} as const;
type Seen={most:number;closest:number;player:number;who:string;solid:string[];inTheWay:string[];after:number;last:number;fastest:number;turnUp:number;poppedNear:string[];track:string};
function shift(n:number,kind:keyof typeof KINDS,calm=false):{r:Report;s:Seen}{
 const s:Seen={most:0,closest:9,player:9,who:'',solid:[],inTheWay:[],after:0,last:0,fastest:0,turnUp:0,poppedNear:[],track:''};let tick=0;
 const r=play(n,KINDS[kind].hands,{input:KINDS[kind].input,watch:sim=>{const rats=new RefuseRats(sim,calm),was=new Map<number,{x:number;z:number}>();rats.onEvent=e=>{if(e==='out')s.turnUp++;};return dt=>{
  rats.step(dt);const out=rats.out,solids=out.length?sim.solids():[],y=sim.you;s.most=Math.max(s.most,out.length);if(out.length){s.last=r2(sim.time);if(sim.state.stage!=='bags')s.after+=dt;}
  if(tick++%30===0)s.track+=out.map(q=>q.id+':'+q.x.toFixed(2)+','+q.z.toFixed(2)).join(' ')+'|';
  for(const q of rats.rats){const w=was.get(q.id),p={x:q.x,z:q.z};
   if(!q.out){was.delete(q.id);continue;}if(w)s.fastest=Math.max(s.fastest,Math.hypot(p.x-w.x,p.z-w.z)/dt);was.set(q.id,p);
   if(!pedestrianClear(p,solids,RAT_ROOM-.02))s.solid.push(q.doing+' @'+sim.time.toFixed(1));
   for(const a of sim.people)if(!a.gone&&a.aboard===null){const d=Math.hypot(a.x-p.x,a.z-p.z);if(a===sim.you?.agent)s.player=Math.min(s.player,d);if(d<s.closest){s.closest=d;s.who=a.id+' '+q.doing+' @'+sim.time.toFixed(1);}}
   for(const b of sim.big)if(b.where==='moving'&&Math.hypot(b.x-p.x,b.z-p.z)<.95)s.solid.push('big bin @'+sim.time.toFixed(1));
   // Nothing the player has to stand on or pick up ever has a rat sat on it.
   if(q.speed===0&&y?.goal&&(y.press!==null||q.sit)&&Math.hypot(y.goal.x-p.x,y.goal.z-p.z)<.5)s.inTheWay.push(q.doing+' @'+sim.time.toFixed(1));
  }};}});
 return {r,s};
}
const r2=(n:number)=>Math.round(n*100)/100,all=new Map<string,ReturnType<typeof shift>>(),run=(n:number,kind:keyof typeof KINDS,calm=false)=>{const k=n+kind+calm;if(!all.has(k))all.set(k,shift(n,kind,calm));return all.get(k)!;};
describe('site rats on the rubbish round',()=>{
 it('as many as the rubbish lying there is worth, and none for none',()=>{
  expect([0,.2,.3,2,2.5,3.4,5,50].map(ratsFor)).toEqual([0,0,1,1,2,3,5,MOST]);expect(RAT_SIZE).toBe(1.3);
  const sim=new RefuseSim(startShift(initialRefuse(),1)),lying=()=>lyingAbout(sim);for(const l of sim.litter)l.full=.3;expect(lying()).toBe(0);sim.litter[0].full=1.05;expect(ratsFor(lying())).toBe(1);
  Object.assign(sim.litter[0],{full:1.16,spilled:true});expect(ratsFor(lying())).toBe(2);sim.litter[0].full=1.4;expect(ratsFor(lying())).toBe(5);sim.litter[0].pull=.1;expect(lying()).toBe(0);
  sim.litter[0].pull=0;sim.sync({...sim.state,done:['bag-1']});expect(lying()).toBe(0);
 });
 for(const calm of [false,true])for(const n of [1,2,3])for(const kind of ['clean','messy','crew'] as const)it('shift '+n+', '+kind+(calm?', reduced motion':'')+': never touched, never through anything, never in the way, all gone when it is clean',()=>{
  const {r,s}=run(n,kind,calm);expect(r.trace).toEqual([]);expect(r.state.stage).toBe(COMPLETE);expect(s.solid).toEqual([]);expect(s.inTheWay).toEqual([]);expect(s.closest,s.who).toBeGreaterThan(.5);/* Walking, they cannot outrun anybody: they step aside. */expect(s.player,'the player').toBeGreaterThan(calm?.7:.8);expect(s.after).toBe(0);expect(s.turnUp).toBeGreaterThan(0);
  if(kind==='messy')expect(s.most).toBeGreaterThanOrEqual(4);else expect(s.most).toBeLessThanOrEqual(2);
  // With reduced motion they walk.
  expect(s.fastest).toBeLessThan(calm?1:2.4);
 },40000);
 it('makes no difference at all to the shift: same clock, stars, events and save',()=>{for(const kind of ['clean','messy','crew'] as const){const {r}=run(2,kind),bare=play(2,KINDS[kind].hands,{input:KINDS[kind].input});expect({state:r.state,seconds:r.seconds,events:r.events,closest:r.closest}).toEqual({state:bare.state,seconds:bare.seconds,events:bare.events,closest:bare.closest});}},60000);
 it('the same shift brings the same rats',()=>{expect(shift(1,'messy').s.track).toBe(run(1,'messy').s.track);expect(run(1,'messy').s.track.length).toBeGreaterThan(200);},40000);
 it('a round left half way comes back with its rats still to come, and one past the bags with none',()=>{
  for(const [stage,at] of [['bins',{x:-3400,z:13200,yaw:-1571}],['away',{x:-3400,z:13200,yaw:-1571}]] as const){const sim=new RefuseSim({...startShift(initialRefuse(),1),stage,at}),rats=new RefuseRats(sim);for(let i=0;i<900;i++){sim.step(1/30);rats.step(1/30);expect(rats.out.length).toBe(0);}}
 });
 it('runs from anything put on its list as well, for a dog one day',()=>{
  const sim=new RefuseSim(startShift(initialRefuse(),1)),rats=new RefuseRats(sim);Object.assign(sim.litter[0],{full:1.4,spilled:true});let near=9,ran=false;for(let i=0;i<2400;i++){sim.step(1/60);rats.step(1/60);const q=rats.out.find(r=>r.doing==='eat'||r.doing==='food');if(i>900&&q&&!rats.scares.length&&rats.out.every(r=>Math.hypot(q.x+2.5-r.x,q.z-r.z)>1.4))rats.scares.push({x:q.x+2.5,z:q.z,r:.3});if(rats.scares.length)for(const r of rats.out){const d=Math.hypot(rats.scares[0].x-r.x,rats.scares[0].z-r.z);near=Math.min(near,d);if(r.fright>.6)ran=true;}for(const c of rats.scares)if(i%600<300)c.x-=1/60;}
  expect(ran).toBe(true);expect(near).toBeGreaterThan(.45);
 });
 it('never comes out where it can be seen coming from nowhere',()=>{
  const sim=new RefuseSim(startShift(initialRefuse(),3)),rats=new RefuseRats(sim);Object.assign(sim.litter[0],{full:1.4,spilled:true});const stalls=sim.plan.things.filter(t=>['burger','chips','coffee','bar'].includes(t.model));let n=0;
  rats.onEvent=e=>{if(e!=='out')return;for(const q of rats.out.filter(r=>r.life&&r.speed===0&&r.fright===0)){if(stalls.some(t=>Math.abs(q.x-t.x)<3.5&&Math.abs(q.z-t.z)<2.1&&Math.abs(q.z+7.6)>Math.abs(t.z+7.6)))n++;}};for(let i=0;i<1800;i++){sim.step(1/60);rats.step(1/60);}expect(n).toBeGreaterThan(2);
 });
});

import {expect,test} from 'vitest';
import {footprint} from '../src/plant/banksman';
import {ForkliftAssist,axle,line,overlaps,wrapAngle,type ForkInput,type Pt} from '../src/plant/forklift-motion';
import {CROSSING,DROPS,END_ON,PICKED,RESTOCK_STORAGE,RUNS,SLOTS,TRACK,VAN,axleAt,carryLegs,clearLegs,legLength,returnLegs,type Leg} from '../src/site-service/restock-plan';
import {BANKSMAN_SPOT,BAR_HOME,FIXED,RestockCrew,vanShape,type Shape} from '../src/site-service/restock-crew';
import {Guide,type RestockTask} from '../src/site-service/restock-yard';
import {DT,Eyes,machineTouches,play,seen,type Frame} from './restock-play';
/** Tommy, 31 December 2026: "we should have the forklift driver drive further because all he's doing is moving it 3 m". */
const LEAST=25,MOST=45;
/** Bends in a line somebody drove: turns of more than 60 degrees that are over within nine metres, with the wheel straight between. */
export function bends(path:readonly Pt[]):number{
 const at:Pt[]=[path[0]];for(const p of path)if(Math.hypot(p.x-at.at(-1)!.x,p.z-at.at(-1)!.z)>.5)at.push(p);
 let n=0,turned=0;for(let i=2;i<at.length;i++){const a=Math.atan2(at[i-1].x-at[i-2].x,at[i-1].z-at[i-2].z),b=Math.atan2(at[i].x-at[i-1].x,at[i].z-at[i-1].z);let d=wrapAngle(b-a);/* changing from backwards to forwards is not a bend */if(Math.abs(d)>2)d=wrapAngle(d+Math.PI);if(Math.abs(d)<.04){turned=0;continue;}const was=Math.abs(turned);turned+=d;if(was<1.05&&Math.abs(turned)>=1.05)n++;}
 return n;
}
type Trip={loaded:Pt[];load:number;empty:number;loadedFor:number;emptyFor:number};
const trips=()=>SLOTS.map(():Trip=>({loaded:[],load:0,empty:0,loadedFor:0,emptyFor:0}));
/** Metres and seconds of driving, for each pallet. */
export function meter(){
 const all=trips();let last:Pt|null=null;
 return {all,look(f:Frame){const p=f.yard.motion.pose,a=axle(p),k=Math.min(3,f.phase==='store'||f.phase==='stage'?f.yard.index:f.yard.index),d=last?Math.hypot(a.x-last.x,a.z-last.z):0;last=a;if(d<1e-5)return;const t=all[k];if(f.yard.motion.carrying){t.load+=d;t.loadedFor+=DT;t.loaded.push(a);}else{t.empty+=d;t.emptyFor+=DT;}}};
}

test('every pallet is a real drive: 25 to 45 metres with it on, round two bends, and most of the job is driving',()=>{
 const m=meter(),r=play(m.look),driven=m.all.reduce((n,t)=>n+t.loadedFor+t.emptyFor,0);
 console.log('loaded',m.all.map(t=>t.load.toFixed(1)+' m '+t.loadedFor.toFixed(0)+' s '+bends(t.loaded)+' bends').join(', '),'empty',m.all.map(t=>t.empty.toFixed(1)+' m '+t.emptyFor.toFixed(0)+' s').join(', '),'job',r.t.toFixed(0),'s driving',(driven/r.t*100).toFixed(0)+'%');
 for(const t of m.all){expect(t.load).toBeGreaterThan(LEAST);expect(t.load).toBeLessThan(MOST);expect(bends(t.loaded)).toBeGreaterThanOrEqual(2);}
 expect(driven/r.t).toBeGreaterThan(.55);expect(r.t).toBeLessThan(228+120);
 // The yard as it was until 31 December fails the same checks: from the lift straight to a bay eight metres off.
 const old=line({x:0,z:1.23},{x:0,z:9.41},.2);expect(old.reduce((n,p,i)=>i?n+Math.hypot(p.x-old[i-1].x,p.z-old[i-1].z):0,0)).toBeLessThan(LEAST);expect(bends(old)).toBe(0);
},120000);

test('nobody stands about: something of theirs moves every few seconds, the whole job long',()=>{
 const still:Record<string,number>={},was:Record<string,string>={},longest:Record<string,number>={},when:Record<string,string>={};
 play(f=>{const c=f.yard.crew;if(f.phase==='opening'||f.phase==='bar')return;for(const p of c.people){const k=[p.x,p.z,p.y,p.yaw].map(v=>v.toFixed(3)).join();still[p.id]=k===was[p.id]&&!p.cab?(still[p.id]??0)+DT:0;was[p.id]=k;if(still[p.id]>(longest[p.id]??0)){longest[p.id]=still[p.id];when[p.id]=f.phase+' '+f.yard.index+' at '+f.t.toFixed(0);}}});
 console.log('longest still',longest,when);for(const [id,t] of Object.entries(longest))expect(t,id).toBeLessThan(6.5);
},120000);

test('no two trips are the same',()=>{
 const said=RUNS.map((r,k)=>{const l=carryLegs(k)[0],end=l.at(-1)!.path;return r.drop.id+(r.van?' van':'')+' '+l.map(s=>(s.reverse?'back ':'in ')+legLength([s]).toFixed(0)).join(' ')+' from '+(end[0].x.toFixed(0)+','+end[0].z.toFixed(0));});
 console.log(said);expect(new Set(said).size).toBe(4);expect(new Set(RUNS.map(r=>r.drop.id)).size).toBe(2);
});

/** What stands still while pallet `k` is on its way: site, stock already there, pallet trucks and the van. */
const standing=(k:number):Shape[]=>{const crew=new RestockCrew();return [...FIXED.filter(s=>!/edge$/.test(s.id)),...crew.solids(-1).filter(s=>/ of bar /.test(s.id??'')) as Shape[],vanShape(RUNS[k].van?VAN.to:VAN.from),...RESTOCK_STORAGE.slice(0,k).map(([x,z],i)=>({id:'stored '+(i+1),x,z,hx:.61,hz:.51,yaw:0,y0:0,y1:1.4})),...[BANKSMAN_SPOT[RUNS[k].drop.id]].map(p=>({id:'terry',x:p.x,z:p.z,hx:.27,hz:.27,yaw:0,y0:0,y1:1.8}))];};
test('every way there and back, the other ways round as well, is clear by a hand or more all along',()=>{
 for(let k=0;k<SLOTS.length;k++)for(const [name,legs,load] of [['carry',carryLegs(k),true],['clear',clearLegs(k),false],['return',returnLegs(k),false]] as const)legs.forEach((l:Leg,n)=>{
  const at=standing(k);for(const s of l)s.path.forEach((p,i)=>{const a=s.path[Math.max(0,i-1)],b=s.path[Math.min(s.path.length-1,i+1)],h=Math.atan2(b.x-a.x,b.z-a.z)+(s.reverse?Math.PI:0),f=footprint(p,h,load?END_ON:null,PICKED,.15);
   for(const o of at)if(!(name==='clear'&&/stored/.test(o.id)))expect(f.some(r=>overlaps(r,o)),name+' '+(k+1)+' way '+(n+1)+' at '+p.x.toFixed(1)+','+p.z.toFixed(1)+' meets '+o.id).toBe(false);});
 });
 for(const [id,d] of Object.entries(DROPS)){expect(Math.abs(axleAt(d)-TRACK.z)).toBeGreaterThan(4);expect(Math.abs(BAR_HOME[id as 'one'].x-d.x)).toBeGreaterThan(2);}
});

test('the arrow goes round the bends with the way itself, never through a fence or a bar',()=>{
 const guide=new Guide();let shown=0,far=0;const bad:string[]=[];
 play(f=>{
  const p=f.phase,task:RestockTask|null=p==='carry'||p==='clear'?p:p==='store'||p==='stage'||p==='pickup'?'wait':null;if(!task||task==='wait'&&f.yard.motion.pose.x>-2)return;const g=guide.at(f.yard,task);if(!g)return;shown++;
  const a=axle(f.yard.motion.pose),d=Math.hypot(g.x-a.x,g.z-a.z);far=Math.max(far,d);if(d>7&&bad.length<5)bad.push(p+' '+d.toFixed(1)+' m off at '+f.t.toFixed(0));
  if(bad.length<5)for(const s of FIXED)if(Math.abs(g.x-s.x)<s.hx+.3&&Math.abs(g.z-s.z)<s.hz+.3)bad.push('in '+s.id);
 });
 console.log('arrow shown',shown,'furthest',far.toFixed(1));expect(bad).toEqual([]);expect(shown).toBeGreaterThan(5000);
},120000);

test('at the crossing people go first, the horn holds them back, and nobody is ever stuck there',()=>{
 const stand=(horn:boolean)=>{const c=new RestockCrew();c.machine={pose:{x:-6,z:TRACK.z,heading:Math.PI/2,speed:0,steer:0,roll:0,fork:.4,tilt:0,shift:0},cargo:null,carrying:false};let over=0,longest=0,waiting=0;for(let t=0;t<90;t+=DT){if(horn&&t%4<DT)c.horn();c.step(DT);if(c.crossing.includes('over'))over++;waiting=c.crossing.includes('waiting')?waiting+DT:0;longest=Math.max(longest,waiting);}return {over,longest};};
 const free=stand(false),held=stand(true);console.log({free,held});expect(free.over).toBeGreaterThan(300);expect(free.longest).toBeLessThan(1);expect(held.over).toBe(0);
 // One of them on it already, and a machine that will not stop: they are blocked, not run down, and carry on after.
 let met=0;const m=new Set<string>();play(f=>{if(f.yard.crew.crossing.includes('over')&&Math.abs(f.yard.motion.pose.x-CROSSING.x)<8)met++;for(const id of machineTouches(f))m.add(id);});console.log('pictures with both there',met);expect([...m]).toEqual([]);expect(met).toBeGreaterThan(60);
},120000);

/** A person at the sticks: a beat late, a bit rough, not flat out, and their own choice of way. */
export function hand(way:number,seed:number){
 let n=seed*7919;const roll=()=>{n=(n*1103515245+12345)&0x7fffffff;return n/0x7fffffff;};const late:ForkInput[]=[];let robot:ForkliftAssist|null=null,at='',pause=0,off=0,drift=0;
 return (f:Frame,own:ForkInput):ForkInput=>{
  const key=f.phase+f.yard.index;if(key!==at){at=key;pause=.5+roll()*.8;robot=null;}
  let i=own;if(f.phase==='carry'&&way&&(robot||f.yard.motion.pose.fork>.36)){const legs=carryLegs(f.yard.index),l=legs[Math.min(way,legs.length-1)];robot??=new ForkliftAssist([...l.map(s=>({kind:'drive' as const,path:s.path,reverse:s.reverse,speed:s.reverse?1.9:2.4})),{kind:'drop' as const}]);const held=f.yard.crew.crossing.includes('over')&&Math.abs(f.yard.motion.pose.x-CROSSING.x)<6.5&&Math.abs(own.throttle)<.03;i=held?{throttle:0,steer:own.steer,lift:0}:robot.input(f.yard.motion,f.yard.cargo,DT);}
  if((pause-=DT)>0)i={throttle:0,steer:0,lift:0};if((off-=DT)<0){off=.3+roll()*.5;drift=(roll()-.5)*.12;}
  late.push({...i,throttle:i.throttle*.88,steer:Math.max(-1,Math.min(1,i.steer+(Math.abs(i.throttle)>.1?drift:0)))});return late.length>12?late.shift()!:{throttle:0,steer:0,lift:0};
 };
}
test('played by hand, in reverse and nosing all the way: nothing touched, and no more than two minutes longer than before',()=>{
 for(const [way,name] of [[0,'in reverse'],[1,'nose first']] as const){
  const eyes=new Eyes(),m=meter(),bad=new Set<string>();const r=play(f=>{eyes.look(seen(f));m.look(f);for(const id of machineTouches(f))bad.add(id+' '+f.t.toFixed(0)+' '+f.phase);},hand(way,5+way),500);
  console.log(name,r.t.toFixed(0),'s; loaded',m.all.map(t=>t.load.toFixed(0)).join(' '),'m');expect([...bad]).toEqual([]);expect(eyes.wrong).toEqual([]);expect(r.t).toBeLessThan(255+120);
 }
},200000);

/** POP_PLAYS=200 for the long one. Each play hands the wheel over somewhere else, in a different mess. */
test('left anywhere by a player, the crew always get it done',()=>{
 const many=Number(process.env.POP_PLAYS??3),first=Number(process.env.POP_FROM??1);let worst=0;const stuck:string[]=[],bad:string[]=[];
 for(let seed=first;seed<first+many;seed++){
  let n=seed*104729;const roll=()=>{n=(n*1103515245+12345)&0x7fffffff;return n/0x7fffffff;};let next=20+roll()*30,until=0,wild:ForkInput={throttle:0,steer:0,lift:0},mine=false;
  try{const r=play(f=>{if(bad.length<6)for(const id of machineTouches(f))if(!/fence|gate|barrier|bar|store|van|pallet|bin|edge/.test(id))bad.push(seed+' '+id+' '+f.t.toFixed(0));},(f,own)=>{
   if(f.t>next){until=f.t+1+roll()*4;next=until+15+roll()*40;wild={throttle:(roll()<.5?-1:1)*(.4+roll()*.6),steer:roll()*2-1,lift:0};mine=true;}
   if(f.t<until)return wild;if(mine){mine=false;fresh(f);}return own;},900);worst=Math.max(worst,r.t);}catch(e){stuck.push(seed+': '+(e as Error).message.slice(0,420));}
 }
 console.log('plays',many,'longest',worst.toFixed(0),'s, stuck',stuck.length);expect(stuck).toEqual([]);expect(bad).toEqual([]);
},3600000);
/** Every press of a crew button starts a new driver, who knows nothing of the last one. */
const fresh=(f:Frame)=>{f.fresh?.();};

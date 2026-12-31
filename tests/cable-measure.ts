import {expect} from 'vitest';
import {CableAssist} from '../src/cable/cable-assist';
import {CableJob,freshSave,type JobInput} from '../src/cable/cable-job';
import {ENDS,PIECE,wideWay,type EndId} from '../src/cable/cable-plan';
import {pedestrianClear,type PedestrianSolid} from '../src/render/pedestrian-nav';
/** What the cable tests measure two people and their ramps by. */
type P={x:number;z:number};type Ramp=P&{yaw:number};
const gap=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
/** Half a body, across the shoulders. */
const BODY=.2;
/** From the nearest edge of a ramp to a point. */
const off=(p:Ramp,q:P)=>{const c=Math.cos(p.yaw),n=Math.sin(p.yaw),dx=q.x-p.x,dz=q.z-p.z;return Math.hypot(Math.max(0,Math.abs(dx*c-dz*n)-PIECE.len/2),Math.max(0,Math.abs(dx*n+dz*c)-PIECE.wide/2));};
/** Every edge of one against the whole of the other, 5 cm at a time. */
const edge=(p:Ramp,q:Ramp)=>{let d=9;const c=Math.cos(p.yaw),n=Math.sin(p.yaw);for(let u=-1;u<=1.001;u+=.1)for(const [x,z] of [[u,1],[u,-1],[1,u],[-1,u]]){const a=x*PIECE.len/2,b=z*PIECE.wide/2;d=Math.min(d,off(q,{x:p.x+a*c+b*n,z:p.z-a*n+b*c}));}return d;};
/** The job with the trunk parked at one end and its lid up. */
export function parked(start:EndId){const s=freshSave();s.phase='work';s.start=start;s.lid=1;s.trunk={x:ENDS[start].x+.3,z:ENDS[start].z,heading:start==='foh'?2.4:-.6};const j=new CableJob(s),g=j.feed!.ground;j.me.x=g.x+(g.x-s.trunk.x)*.6;j.me.z=g.z+(g.z-s.trunk.z)*.6;for(let i=0;i<60;i++)j.step(1/40);return j;}
/** The cable walked out first, by the wide way. */
export function cableOut(j:CableJob){j.press();const list=[...wideWay(j.s.start!,j.s.cx),ENDS[j.far!]];for(let i=0;i<4000&&j.mode==='pull';i++){while(list.length>1&&gap(list[0],j.me)<.7)list.shift();const d=gap(list[0],j.me)||1;if(d<.9&&list.length===1)j.press();j.step(1/40,{want:{x:(list[0].x-j.me.x)/d,z:(list[0].z-j.me.z)/d}});}expect(j.mode).not.toBe('pull');j.events=[];}
/** Measures every moment: how near, how long anybody stands, how fast they go and turn, and whether they go backwards. */
export function look(j:CableJob){
 const r={/** the two people, middle to middle */bodies:9,/** how much room the second person has to anything solid, up to a full step */solid:.3,near:9,ramps:9,wait:0,/** the second person only */stood:0,/** the same, with nobody walking into them */alone:0,sback:0,back:0,jump:0,turn:0,/** most times the second person turned straight back inside three seconds, going a quarter of a metre or more each time */dither:0},leg={from:{x:j.mate.walk.x,z:j.mate.walk.z},to:{x:j.mate.walk.x,z:j.mate.walk.z}},turned:number[]=[];let clock=0;const still=[0,0,0],back=[0,0],was=[j.me,j.mate.walk].map(p=>({x:p.x,z:p.z,h:p.heading}));
 return {r,at:(dt:number,leant=false)=>{clock+=dt;{const p={x:j.mate.walk.x,z:j.mate.walk.z},ex=leg.to.x-leg.from.x,ez=leg.to.z-leg.from.z,dx=p.x-leg.to.x,dz=p.z-leg.to.z,d=Math.hypot(dx,dz),e=Math.hypot(ex,ez);if(gap(p,leg.from)>e&&dx*ex+dz*ez>=0)leg.to=p;else if(d>.25){if(e>.25&&(dx*ex+dz*ez)/(d*e)<-.5){turned.push(clock);while(clock-turned[0]>3)turned.shift();r.dither=Math.max(r.dither,turned.length);}leg.from=leg.to;leg.to=p;}}const s=j.s,m=j.mate,mine=j.at>=0&&s.pieces[j.at].at==='hand'?s.pieces[j.at]:null,his=m.piece>=0&&s.pieces[m.piece].at==='mate'?s.pieces[m.piece]:null;
  let d=9;if(his)d=Math.min(d,off(his,j.me)-BODY);if(mine)d=Math.min(d,off(mine,m.walk)-BODY);if(d<r.near)r.near=d;r.bodies=Math.min(r.bodies,gap(j.me,m.walk));const solid=(j as unknown as {walls():PedestrianSolid[]}).walls();while(r.solid>0&&!pedestrianClear(m.walk,solid,r.solid))r.solid=Math.max(0,r.solid-.05);if(mine&&his)r.ramps=Math.min(r.ramps,edge(mine,his),edge(his,mine));
  const busy=[j.mode!=='walk'&&j.mode!=='carry'||j.working||s.cable==='down'&&!j.unlaid,!(m.job==='fetch'||m.job==='carry'&&his)];
  [j.me,m.walk].forEach((p,i)=>{const w=was[i],go=Math.hypot(p.x-w.x,p.z-w.z),turn=Math.abs(Math.atan2(Math.sin(p.heading-w.h),Math.cos(p.heading-w.h))),v=go/dt,face=go>1e-6?((p.x-w.x)*Math.sin(p.heading)+(p.z-w.z)*Math.cos(p.heading))/go:1;
   still[i]=!busy[i]&&v<.05&&turn/dt<.1?still[i]+dt:0;if(still[i]>r.wait)r.wait=still[i];if(i){r.stood=Math.max(r.stood,still[1]);still[2]=leant||!still[1]?0:still[2]+dt;r.alone=Math.max(r.alone,still[2]);}back[i]=v>.25&&face<-.1&&(j.mode==='walk'||j.mode==='carry'||i===1)&&!busy[i]?back[i]+dt:0;r.back=Math.max(r.back,back[i]);if(i)r.sback=Math.max(r.sback,back[i]);r.jump=Math.max(r.jump,v);r.turn=Math.max(r.turn,turn/dt);was[i]={x:p.x,z:p.z,h:p.heading};});}};
}
/** A player who goes straight at the other one for seconds on end, with a ramp or without, at a different moment and for a different time with every seed. */
/** `see`: called after every step. */
export function leanOn(seed:number,load:boolean,see?:(t:number,j:CableJob)=>void){const j=parked(seed%2?'stage':'foh'),l=look(j),a=new CableAssist(),dt=1/60;let hits=0;
 for(let t=0;t<90;t+=dt){let o:{press:boolean;input:JobInput};const at=t>seed*1.3%23&&(t-seed*1.3%23)%(5+seed%7*3)<3+seed%7*3-(seed%7>3?4:0)&&(load?j.mode==='carry':j.mode==='walk');if(at){const m=j.mate.walk,d=gap(m,j.me)||1;hits++;o={press:false,input:{want:{x:(m.x-j.me.x)/d,z:(m.z-j.me.z)/d}}};}else o=a.next(dt,j);if(o.press)j.press();j.step(dt,o.input);l.at(dt,at);j.events=[];see?.(t,j);}
 return {j,l,hits};}
/** Two thousand of those, in four parts so that they can run side by side. Of the same 2,000 the code of 30 December left somebody standing for four seconds or longer in 89, with 54 seconds the longest, and two cures of one rule each still left 12 in the first 750: a way was planned that no step was then allowed to take, or there was none, and nobody noticed. So the clock is on the result: whoever holds them up, it is the second person who makes way. */
export function leanOnMany(part:0|1|2|3){const bad:string[]=[],r={stood:0,near:9,ramps:9,bodies:9,solid:.3,sback:0,dither:0};
 for(let seed=1+part*250;seed<=(part+1)*250;seed++)for(const load of [true,false]){const {l,hits}=leanOn(seed,load);/* Two seconds of it at least, or the play proves nothing. The shortest, 973 with a ramp, has three. */expect(hits,'pushes, '+seed).toBeGreaterThan(120);r.dither=Math.max(r.dither,l.r.dither);r.stood=Math.max(r.stood,l.r.stood);r.near=Math.min(r.near,l.r.near);r.ramps=Math.min(r.ramps,l.r.ramps);r.bodies=Math.min(r.bodies,l.r.bodies);r.solid=Math.min(r.solid,l.r.solid);r.sback=Math.max(r.sback,l.r.sback);if(l.r.stood>=4)bad.push(seed+(load?' with a ramp ':' hands free ')+l.r.stood.toFixed(1)+' s');}
 expect(bad,'kept standing for 4 seconds or longer').toEqual([]);expect(r.near,'a ramp to the other person').toBeGreaterThan(.15);expect(r.ramps,'ramp to ramp').toBeGreaterThan(.15);expect(r.bodies,'person to person').toBeGreaterThan(.4);expect(r.solid,'the second person to anything solid').toBeGreaterThan(.2);expect(r.sback,'the second person going backwards').toBeLessThan(.3);expect(r.dither,'there and back twice inside three seconds').toBeLessThan(4);}

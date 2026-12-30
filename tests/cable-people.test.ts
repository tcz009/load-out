import * as T from 'three';
import {describe,expect,it} from 'vitest';
import {CableAssist} from '../src/cable/cable-assist';
import {CableCast,WHO} from '../src/cable/cable-cast';
import {CableJob,freshSave,readSave,type CableSave} from '../src/cable/cable-job';
import {LANES,LEAF,PATH,clearSpots} from '../src/cable/cable-plan';
import {OpensTheGate,STAND,onLeaf} from '../src/cable/opens-the-gate';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import type {AudioEngine} from '../src/game/audio';
import {SITE_WALK} from '../src/render/pedestrian-actors';
const DT=1/40,gap=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const quiet={getCrewPlaybackState:()=>null,readCrewClip:async()=>null} as unknown as AudioEngine;
/** The job played by the crew up to the moment it is covered, with the ramps wherever the save has them. */
function covered(s:CableSave=freshSave(),each?:(j:CableJob)=>void){const j=new CableJob({...s,phase:'push'}),a=new CableAssist();for(let i=0;i<500/DT&&j.s.phase!=='result';i++){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);j.events=[];each?.(j);}expect(j.s.phase).toBe('result');return j;}
/** Whoever is kneeling where when the last lid goes down depends on which one is last. */
const last=(slot:number,cx:number)=>{const j=covered();j.s.cx=cx;const p=j.s.pieces[0];j.me.x=cx-.6;j.me.z=PATH.z0+(slot+.5)*1.02;j.mate.walk.x=cx+.72;j.mate.walk.z=PATH.z0+([1,2,3,2][slot]+.5)*1.02;for(const q of j.s.pieces)q.x=cx;void p;return j;};
describe('Cable Crew: the people on it',()=>{
 it('nobody on the job goes faster than a person walks, the player either',()=>{const was=[{x:NaN,z:0},{x:NaN,z:0}],most=[0,0];const j=covered(freshSave(),j=>[j.me,j.mate.walk].forEach((p,i)=>{if(!Number.isNaN(was[i].x))most[i]=Math.max(most[i],gap(p,was[i])/DT);was[i]={x:p.x,z:p.z};}));console.log('fastest, m/s: player '+most[0].toFixed(2)+', mate '+most[1].toFixed(2)+'; whole job '+j.s.time.toFixed(0)+' s');expect(Math.max(...most)).toBeLessThan(SITE_WALK+.02);expect(j.s.time).toBeLessThan(110);});
 it('are up and out of the way in a few seconds, whichever lid is last, and not through each other',()=>{let slow=0;for(const cx of [-8.5,-4.2,1,6.5])for(let k=0;k<4;k++){const j=last(k,cx);let t=0;for(;t<9&&j.toClear;t+=DT){j.step(DT);expect(gap(j.me,j.mate.walk),'cx '+cx+', lid '+k).toBeGreaterThan(.42);}slow=Math.max(slow,t);expect(j.toClear,'cx '+cx+', lid '+k).toBe(0);for(let i=0;i<200;i++)j.step(DT);const to=clearSpots(cx);expect(gap(j.me,to.me)).toBeLessThan(.3);expect(gap(j.mate.walk,to.mate)).toBeLessThan(.3);}console.log('longest to get clear '+slow.toFixed(1)+' s');});
 it('once they are out of the way they stay out of it, wherever the mate had got to when the last lid went down',()=>{const j0=covered(),text=JSON.stringify({...j0.s,phase:'work',pieces:j0.s.pieces.map((p,i)=>i?p:{...p,shut:false,open:1})});
  for(let w=0;w<8;w+=.5){const j=new CableJob(readSave(text)),a=new CableAssist();for(let t=0;t<w;t+=DT)j.step(DT);while(j.s.phase!=='result'){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);}let clear=false;for(let t=0;t<12;t+=DT){j.step(DT);if(clear)expect(j.toClear,'back in the way, '+w).toBe(0);clear||=!j.toClear;}expect(clear).toBe(true);}});
 it('has three different people on it',()=>expect(new Set(Object.values(WHO)).size).toBe(3));
});
describe('Cable Crew: the gate and the public',()=>{
 const way=new OpensTheGate({x:3.5,z:23.35}),actor=makeMojoCrew('performer',1).actors[0];
 it('Lee walks it open at a walk, turns like a person, and is never in the gate',()=>{let was={x:NaN,z:0},yaw=0,fast=0,turn=0;for(let t=0;t<=way.seconds;t+=1/60){way.place(actor,t);const p=actor.root.position,y=actor.root.rotation.y,q=onLeaf(way.leaf(t),0,0),dx=p.x-LEAF.x,dz=p.z-LEAF.z,c=Math.cos(q.yaw),n=Math.sin(q.yaw),along=-(dx*c-dz*n),off=dx*n+dz*c;
   if(!Number.isNaN(was.x)){fast=Math.max(fast,gap(p,was)*60);turn=Math.max(turn,Math.abs(Math.atan2(Math.sin(y-yaw),Math.cos(y-yaw)))*60);}was={x:p.x,z:p.z};yaw=y;if(along>-.2&&along<LEAF.len+.2)expect(Math.abs(off),'at '+t.toFixed(1)+' s').toBeGreaterThan(.28);}
  console.log('Lee: '+way.seconds.toFixed(1)+' s, fastest '+fast.toFixed(2)+' m/s, turning '+turn.toFixed(2)+' rad/s');expect(fast).toBeLessThan(SITE_WALK+.1);expect(turn).toBeLessThan(2.5);});
 it('the public never walk through the crew, Lee, the gate or each other, for as long as the picture is up',()=>{for(const [k,cx] of [[0,-4.2],[3,-8.5],[1,6.5]]){const j=last(k,cx),cast=new CableCast(new T.Scene(),quiet,{me:null,mate:null});let t=0,go=-1,near=9;for(;t<90;t+=1/30){j.step(1/30);if(go<0&&j.toClear<way.moves-.3)go=t;const at=go<0?0:t-go,lee=(way.place(actor,Math.min(at,way.seconds)),actor.root.position.clone());if(go>=0&&way.leaf(at)>0)expect(j.toClear,'gate moving').toBe(0);if(go>=0&&at>way.seconds+4&&!j.toClear)cast.welcome(1/30,j,Math.min(cx-7,-11.5));
   const all=[...cast.guests.map(g=>({x:g.x,z:g.z})),j.me,j.mate.walk,lee];for(let a=0;a<cast.guests.length;a++)for(let b=a+1;b<all.length;b++)near=Math.min(near,gap(all[a],all[b]));}
  expect(near).toBeGreaterThan(.55);for(const z of LANES)expect(LEAF.z-LEAF.len+.25).toBeLessThan(z);expect(Math.min(...LANES.map(z=>STAND.z-z))).toBeGreaterThan(.7);cast.dispose();}});
});

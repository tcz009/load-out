import {expect,it} from 'vitest';
import {EndAssist} from '../src/stadium/end-assist';
import {CARRY_PACE,EndJob,freshSave} from '../src/stadium/end-job';
import {wrapAngle} from '../src/plant/forklift-motion';
import {solid} from './stadium-end-solid';
import {pedestrianClear} from '../src/render/pedestrian-nav';
import {CREW} from '../src/stadium/end-cast';
/** The crew used to set off across the player's way just before they got hold of a piece: up to 57 s stood there with it, and nobody said why. */
it('lets the player go with a piece as soon as the two of them have hold of it, and says why when they cannot',()=>{
 const waits:number[]=[];let silent=0;
 for(let start=0;start<6;start++){const j=new EndJob({...freshSave(),phase:'work'}),a=new EndAssist();for(let t=0;t<start*7;t+=1/40)j.step(1/40,{});
  let wait=0,going=false;while(j.s.phase==='work'&&j.s.time<420&&j.s.mine<6){const o=a.next(1/40,j);if(o.press)j.press();j.step(1/40,o.input);j.events=[];const held=j.mode==='lift'&&j.my.job==='fetch'&&j.my.who.every(w=>w.arrived&&w.facing);if(held){wait+=1/40;if(wait>1.2&&!j.issue)silent+=1/40;}else{if(j.my.job==='take'&&!going)waits.push(wait);wait=0;}going=j.my.job==='take';}}
 expect(waits.length).toBeGreaterThan(17);expect(Math.max(...waits)).toBeLessThan(5);expect(silent).toBe(0);
},120000);
it('lets the player in from beside the cab, up against its corner as well',()=>{
 const j=new EndJob({...freshSave(),phase:'work'}),p=j.motion.pose,step=j.steps()[0];Object.assign(j.me,{x:step.x+(step.x>p.x?-.1:.1),z:step.z+Math.cos(p.heading)*.95});
 expect(j.nearPiece()).toBe(-1);expect(j.ready()?.act).toBe('up');
});
it('has somebody for everybody in the job, and nobody over',()=>expect(CREW.length).toBe(new EndJob(freshSave()).pairs.length*2+1));
it('has the crew go round a player who keeps leaning on what they carry',()=>{
 let met=0,round=0,pace=0,turn=0;const tight:string[]=[];for(const at of [5,7,14,16,22,24,30,32,38,40,46,48,54,56]){const j=new EndJob({...freshSave(),phase:'work'}),seen={near:9};while(j.s.time<at)j.step(1/40,{});
  const p=j.pairs.slice(1).find(q=>q.job==='carry'&&q.path.length>1&&q.c.z>2);if(!p)continue;const piece=p.piece,q=p.path[0],d=Math.hypot(q.x-p.c.x,q.z-p.c.z)||1,me={x:p.c.x+(q.x-p.c.x)/d*2.1,z:p.c.z+(q.z-p.c.z)/d*1.1};if(!pedestrianClear(me,j.around(j.me)))continue;Object.assign(j.me,me);j.me.stop();met++;
  /* on their own way somewhere, straight through the two of them, and never off the stick */const x=p.c.x-me.x,z=p.c.z-me.z,n=Math.hypot(x,z);let t=0,was=p.who.map(w=>({x:w.x,z:w.z,heading:w.heading}));for(;t<60&&p.piece===piece;t+=1/40){const going=!!p.give&&p.job==='carry';j.step(1/40,{want:{x:x/n,z:z/n}});j.events=[];/* a walk, not a dodge or a slide, and never through a gap narrower than anybody walks through */if(going){round++;p.who.forEach((w,i)=>{pace=Math.max(pace,Math.hypot(w.x-was[i].x,w.z-was[i].z)*40);turn=Math.max(turn,Math.abs(wrapAngle(w.heading-was[i].heading))*40);if(!pedestrianClear(w,j.around(null,p))&&pedestrianClear(was[i],j.around(null,p)))tight.push(at+' s '+w.x.toFixed(2)+','+w.z.toFixed(2));});}was=p.who.map(w=>({x:w.x,z:w.z,heading:w.heading}));if(Math.round(t*40)%4===0)solid(j,seen,.3);}
  expect(p.piece,'met at '+at+' s').not.toBe(piece);expect(t,'met at '+at+' s').toBeLessThan(24);}
 expect(met).toBeGreaterThan(2);expect(round,'it never came to going round').toBeGreaterThan(20);expect(pace).toBeLessThanOrEqual(CARRY_PACE);expect(turn).toBeLessThan(4.1);expect(tight).toEqual([]);
},60000);

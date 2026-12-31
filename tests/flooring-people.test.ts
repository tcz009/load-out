import {describe,expect,it} from 'vitest';
import {FIRST_WHO,carryAt,carrySeconds,restSpots} from '../src/flooring/first-crew';
import {MatAssist} from '../src/flooring/mat-assist';
import {WHO} from '../src/flooring/mat-cast';
import {MatJob,freshSave} from '../src/flooring/mat-job';
import {crosses} from '../src/plant/in-the-way';
import {GUESS} from '../src/flooring/mat-plan';
import {SITE_WALK} from '../src/render/pedestrian-actors';
describe('Flooring Crew: the people',()=>{
 it('has nobody there twice, with Colin at the wheel and Sam looking in',()=>{const all=[WHO.me,...WHO.crew,'colin','sam'];expect(new Set(all).size).toBe(all.length);expect(WHO.crew).toHaveLength(GUESS.crew);expect(new Set(FIRST_WHO).size).toBe(FIRST_WHO.length);});
 it('walks at a site pace from start to finish, the player as well, and is still in time',()=>{
  const DT=1/40,j=new MatJob({...freshSave(),phase:'work'}),a=new MatAssist();let top=0;while(j.s.phase==='work'&&j.s.time<GUESS.due){const o=a.next(DT,j);if(o.press)j.press();const all=[...j.crew.map(h=>h.walk),...j.s.aboard?[]:[j.me]],was=all.map(w=>[w.x,w.z]);j.step(DT,o.input);j.events=[];all.forEach((w,i)=>{top=Math.max(top,Math.hypot(w.x-was[i][0],w.z-was[i][1])/DT);});}
  expect(j.s.phase).toBe('result');expect(top).toBeLessThan(SITE_WALK+.02);expect(j.s.time).toBeLessThan(GUESS.due-30);
 });
 it('never leaves the player standing about: only the first pallet is held up while the crew take from it',()=>{
  const DT=1/40,j=new MatJob({...freshSave(),phase:'work'}),a=new MatAssist(),cab:number[]=[];let foot=0,since=0,was='',up=true;while(j.s.phase==='work'&&j.s.time<GUESS.due){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);j.events=[];const p=j.motion.pose,busy=j.mode==='kick'||j.mode==='join'||!j.spare.length/* the crew have the last mat of all */,now=(j.s.aboard?[p.x,p.z,p.heading,p.fork,p.tilt]:[j.me.x,j.me.z,j.me.heading,busy?j.s.time:0]).map(v=>v.toFixed(2)).join();
   if(now!==was||up!==j.s.aboard){const t=j.s.time-since;if(up){if(t>4)cab.push(t);}else foot=Math.max(foot,t);since=j.s.time;was=now;up=j.s.aboard;}}
  expect(foot).toBeLessThan(3.5);expect(cab).toHaveLength(1);expect(cab[0]).toBeLessThan(30);/* 20.7 when the two of them walked through one another at that pallet */
 });
 it('knows when the machine stands between the camera and the player',()=>{
  const truck={x:0,z:0,hx:.6,hz:1.4};expect(crosses({x:0,z:-4},{x:0,z:3},truck)).toBe(true);expect(crosses({x:2,z:-4},{x:2,z:3},truck)).toBe(false);expect(crosses({x:2,z:0},{x:-2,z:0},{...truck,yaw:Math.PI/2})).toBe(true);expect(crosses({x:1.1,z:-4},{x:1.1,z:3},truck)).toBe(false);expect(crosses({x:1.1,z:-4},{x:1.1,z:3},{...truck,yaw:Math.PI/2})).toBe(true);expect(crosses({x:0,z:3},{x:0,z:9},truck)).toBe(false);
 });
 // First version: every place on the walkway, and the two ramps.
 const slots=[...[0,1,2,3].flatMap(r=>[-.07,1.47].map(x=>({pos:{x,y:.026,z:2.625-r*1.75},width:1.54,depth:1.75}))),...[3.82,-3.82].map(z=>({pos:{x:.7,y:.026,z},width:3.08,depth:.64}))];
 it('carries every sheet at a walk, from the stack to its place, with nobody through the pallet or each other',()=>{
  for(const s of slots){const from={x:-3.3,y:.4,z:2.35},end=carrySeconds(from,s),DT=1/60;let was=carryAt(from,s,0);const [a,b]=restSpots(s);
   expect(Math.hypot(was.people[0].x-a.x,was.people[0].z-a.z)).toBeLessThan(.05);expect(Math.hypot(was.people[1].x-b.x,was.people[1].z-b.z)).toBeLessThan(.05);
   for(let t=DT;t<end;t+=DT){const c=carryAt(from,s,t);c.people.forEach((p,i)=>{const o=was.people[i];expect(Math.hypot(p.x-o.x,p.z-o.z)/DT,'pace').toBeLessThan(SITE_WALK+.25);expect(Math.abs(Math.atan2(Math.sin(p.yaw-o.yaw),Math.cos(p.yaw-o.yaw)))/DT,'turn').toBeLessThan(3.6);expect(p.x>-2.2+.2||Math.abs(p.z-2.35)>.96+.2,'in the pallet at '+p.x.toFixed(2)+','+p.z.toFixed(2)).toBe(true);for(const h of p.hands)expect(Math.hypot(h.x-p.x,h.z-p.z),'reach').toBeLessThan(.75);});expect(Math.hypot(c.people[0].x-c.people[1].x,c.people[0].z-c.people[1].z)).toBeGreaterThan(.8);expect(Math.hypot(c.x-was.x,c.y-was.y,c.z-was.z)/DT).toBeLessThan(2.2);was=c;}
   const c=carryAt(from,s,end);expect(Math.hypot(c.x-s.pos.x,c.y-s.pos.y,c.z-s.pos.z)).toBeLessThan(.01);}
 });
});

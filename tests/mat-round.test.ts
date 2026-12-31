import {afterEach,describe,expect,it,vi} from 'vitest';
import {MatAssist} from '../src/flooring/mat-assist';
import {MatJob,OUT,freshSave,readSave} from '../src/flooring/mat-job';
import {GUESS,TILES,needs,tileSpot} from '../src/flooring/mat-plan';
import {pedestrianClear} from '../src/render/pedestrian-nav';
import {playMats} from './e2e/mat-run-player';
import {Clash} from './mat-bodies';
import {matPage} from './mat-page';
/** Rule 2 in Flooring Crew: three people carry 1.2 m mats off one pallet, and nobody and no mat
 * ever goes through anybody. Each one looks where the others will be before setting off. And
 * nobody is left standing for it: there is always a way on, or the crew ask for room. */
const work=()=>({...freshSave(),phase:'work' as const}),STEP=1/40;
/** Uneven pictures, as on a real phone: from 60 a second down to 4. */
const frames=(fps:number,seed:number)=>{let q=seed;return ()=>{q=(q*1664525+1013904223)>>>0;return Math.min(.3,(.6+q/2**32*.8)/fps);};};
/** How long each of the crew has stood stock still when they could have got on (a mat whose place is not finished yet has to wait), and since when anybody was asked for room. */
class Standing{
 private run:number[]=[];private lost:number[]=[];private was:number[][]=[];private quiet=99;longest=0;untold=0;asked=false;
 at(dt:number,j:MatJob){const said=j.events.some(e=>e.cue==='no');this.asked||=said;this.quiet=said?0:this.quiet+dt;j.crew.forEach((h,i)=>{const w=h.walk,o=this.was[i];const still=!!o&&Math.hypot(w.x-o[0],w.z-o[1])<.05*dt&&Math.abs(w.heading-o[2])<.05*dt;this.run[i]=still&&(h.job==='fetch'||h.job==='carry'&&h.tile>=0&&needs(h.tile).every(n=>j.s.tiles[n]>0))?(this.run[i]??0)+dt:0;this.was[i]=[w.x,w.z,w.heading];this.longest=Math.max(this.longest,this.run[i]);/* somebody who lets another by before setting off knows the way they are going */this.lost[i]=w.busy?0:Math.min(this.run[i],(this.lost[i]??0)+dt);if(this.quiet>4)this.untold=Math.max(this.untold,this.lost[i]);});}
}
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
describe('Flooring Crew: nobody and no mat through anybody',()=>{
 it.each([[60,8],[24,6],[11,7],[4,2]])('the crew do the whole job at about %i pictures a second',(fps,seed)=>{
  const j=new MatJob(work()),a=new MatAssist(),c=new Clash(),s=new Standing(),next=frames(fps,seed);
  while(j.s.phase==='work'&&j.s.time<GUESS.due)for(let left=next();left>1e-6&&j.s.phase==='work';){const dt=Math.min(left,STEP);left-=dt;const o=a.next(dt,j);if(o.press)j.press();j.step(dt,o.input);c.at(dt,j);s.at(dt,j);j.events=[];}
  expect(j.s.phase).toBe('result');expect(j.laid).toBe(TILES);expect(c.total,JSON.stringify(c.secs)).toBe(0);expect(j.s.time).toBeLessThan(410);
 },60000);
 it.each([[60,8],[15,3],[4,10]])('a player does it by hand at about %i pictures a second',async(fps,seed)=>{
  const c=new Clash();let was=0,last=[0,0,0],still=0,longest=0;const p=matPage(work(),fps,seed,j=>{const dt=j.s.time-was,m=j.me,now=[m.x,m.z,m.heading];c.at(dt,j);was=j.s.time;still=!j.s.aboard&&!j.put&&Math.hypot(now[0]-last[0],now[1]-last[1])<.1*dt&&Math.abs(now[2]-last[2])<.1*dt?still+dt:0;longest=Math.max(longest,still);last=now;});await p.play(playMats(p.page,{hands:'keys',most:1700000}));
  expect(p.job.s.phase).toBe('result');expect(c.total,JSON.stringify(c.secs)).toBe(0);expect(longest,'the player stood waiting').toBeLessThan(5);
 },90000);
 /** The player on foot with one of the crew knelt at a connector two metres in front of them. */
 const meet=(off:number,face:number,mat:boolean)=>{const s=work();s.aboard=false;s.tiles=s.tiles.map((_,i)=>i<48?3:0);s.fork.pose={...s.fork.pose,x:-3,z:-9};const j=new MatJob(s),[h,o]=j.crew;Object.assign(j.me,{x:off,z:4,heading:0});Object.assign(h.walk,{x:0,z:6,heading:face});Object.assign(o.walk,{x:3.2,z:-3});h.job=o.job='join';h.tile=20;o.tile=0;s.tiles[20]=s.tiles[0]=2;if(mat)j.hands=TILES;return {j,h,o};};
 it.each([[60],[8]])('walks past the free side of somebody, and stops only square on, at %i pictures a second',fps=>{
  for(const mat of [false,true])for(const face of [0,1.57,3.14])for(const off of [0,.1,-.2,.2,.45]){
   const {j,h,o}=meet(off,face,mat),c=new Clash();let still=0,longest=0,t=0;for(;t<6&&j.me.z<7.4;t+=1/fps){h.t=o.t=2.2;const x=j.me.x,z=j.me.z;for(let left=1/fps;left>1e-6;left-=STEP){const dt=Math.min(left,STEP);j.step(dt,{want:{x:0,z:1}});c.at(dt,j);}still=Math.hypot(j.me.x-x,j.me.z-z)<.1/fps?still+1/fps:0;longest=Math.max(longest,still);}
   const what=[mat?'with a mat':'hands free','off',off,'facing',face].join(' ');expect(c.total,what).toBe(0);if(Math.abs(off)<.12){expect(j.me.z,what).toBeLessThan(6);expect(j.waitedFor,what).toBe(h);}else{expect(j.me.z,what).toBeGreaterThan(7.3);expect(longest,what).toBeLessThan(.5);}}
 });
 it('a colleague with a mat stood where the player wants to take one gets out of the way, with nobody touching the stick',()=>{
  let tried=0;for(const side of [-1,1])for(const along of [-.5,0,.5]){
   const s=work();s.aboard=false;s.tiles=s.tiles.map((_,i)=>i<20?3:0);const l=s.loads[0];Object.assign(l,{at:'down',x:0,y:0,z:0,yaw:0,left:9,on:undefined});s.fork.pose={...s.fork.pose,x:-6,z:-9};
   const j=new MatJob(s),[h,o]=j.crew;Object.assign(j.me,{x:side*1.05,z:along,heading:-side*Math.PI/2});Object.assign(h.walk,{x:side*1.2,z:along+1.05,heading:-side*Math.PI/2});Object.assign(o.walk,{x:3.2,z:6});h.job='carry';h.tile=30;h.src=0;
   if(j.ready()?.act==='take')continue;tried++;const c=new Clash();let t=0;for(;t<8&&j.ready()?.act!=='take';t+=STEP){j.step(STEP,{want:{x:0,z:0}});c.at(STEP,j);j.events=[];}expect(t,[side,along].join(' ')).toBeLessThan(5);expect(c.total).toBe(0);}
  expect(tried).toBeGreaterThan(1);
 });
 it('somebody idle right beside the player at a pallet, not quite touching, still finds a way out',()=>{
  const s=work();s.aboard=false;s.tiles=s.tiles.map((_,i)=>i<42?3:0);Object.assign(s.loads[0],{at:'down',x:1.12,y:0,z:2.24,yaw:0,left:2});s.fork.pose={...s.fork.pose,x:-3,z:-9};let tried=0;
  for(const turn of [2.35,0,1.57,3.14,-2.35])for(const x of [.69,.6,1.6])for(const z of [3.2,3.32,3.5]){
   const j=new MatJob(structuredClone(s)),[h,o]=j.crew,c=new Clash();Object.assign(j.me,{x:1.12,z:3.13,heading:-3.14});Object.assign(h.walk,{x,z,heading:turn});Object.assign(o.walk,{x:2.6,z:9});o.job='join';o.tile=0;j.s.tiles[0]=2;c.at(0,j);if(c.worst>.005||j.ready()?.act==='take')continue;tried++;
   let t=0;for(;t<8&&j.ready()?.act!=='take';t+=STEP){o.t=2.2;h.rest=Math.max(h.rest,.3);j.step(STEP,{want:{x:0,z:0}});c.at(STEP,j);j.events=[];}const what=[turn,x,z].join(' ');expect(t,what).toBeLessThan(5);expect(c.total,what).toBe(0);}
  expect(tried).toBeGreaterThan(3);
 });
 it('a mat let go of out of line never comes down on one of the crew, who may be knelt or laying right beside it',()=>{
  let dropped=0,held=0;for(const beside of [21,23,25])for(const how of ['lay','join'] as const)for(const turn of [-.3,0,.3])for(const dx of [-.45,-.2,0,.2,.45])for(const dz of [-.3,0,.3]){
   const s=work();s.aboard=false;s.tiles=s.tiles.map((_,i)=>i<20?3:0);s.fork.pose={...s.fork.pose,x:-3,z:-9};const j=new MatJob(s),[h,o]=j.crew,i=j.openTiles()[0],t=tileSpot(i),n=tileSpot(beside);
   Object.assign(o.walk,{x:3.2,z:-3});o.job='join';o.tile=0;s.tiles[0]=2;h.tile=beside;if(how==='join')s.tiles[beside]=2;h.job=how;h.t=.1;Object.assign(h.walk,{x:n.x,z:n.z-OUT,heading:0});
   Object.assign(j.me,{x:t.x+dx,z:t.z-OUT+dz,heading:turn});j.hands=i;const c=new Clash();c.at(0,j);if(c.worst>.005||j.crew.some(k=>k!==o&&Math.hypot(k.walk.x-j.me.x,k.walk.z-j.me.z)<.5))continue;/* nobody can be stood like that */
   if(j.ready()?.act!=='put'){held++;continue;}j.press();dropped++;for(let u=0;u<.6;u+=STEP){j.step(STEP,{});c.at(STEP,j);}expect(c.total,[beside,how,turn,dx,dz].join(' ')+JSON.stringify(c.secs)).toBe(0);}
  expect(dropped).toBeGreaterThan(20);expect(held).toBeGreaterThan(0);
 });
 it('somebody knelt in the way finishes the connector they are on, then lets the player by and comes back for the other',()=>{
  const {j,h,o}=meet(0,3.14,true);Object.assign(h,{job:'lay'});j.s.tiles[20]=0;j.me.z=4.9;const up:number[]=[];const job=():string=>h.job;let was=job(),at=0,back=false;
  for(let t=0;t<20&&!(back&&job()==='idle');t+=STEP){o.t=2.2;j.step(STEP,{want:{x:0,z:j.me.z<8.5?1:0}});if(was==='join'&&job()!=='join'&&job()!=='idle')up.push(at);if(was==='back'&&job()==='join')back=true;was=job();at=was==='join'?h.t:at;}
  expect(up.length).toBeGreaterThan(0);for(const t of up)expect([.05,1.8].some(b=>Math.abs(t-b)<.06),'up at '+t.toFixed(2)).toBe(true);expect(back).toBe(true);expect(j.s.tiles[20]).toBe(3);
 });
 it('the player stands still, hands free or with a mat, wherever they can get to: the crew go round, or ask',()=>{
  const saves:string[]=[],at=[9,24,42],j=new MatJob(work()),a=new MatAssist();while(at.length&&j.s.time<GUESS.due){const o=a.next(STEP,j);if(o.press)j.press();j.step(STEP,o.input);j.events=[];if(j.laid>=at[0]&&!j.put&&j.hands<0&&!j.held&&j.s.loads.some(l=>l.at==='down'&&l.left>3)){at.shift();saves.push(JSON.stringify(j.save()));}}
  expect(saves).toHaveLength(3);const bad:string[]=[];let places=0;
  for(const [k,text] of saves.entries())for(const mat of [false,true])for(let x=-2.8;x<3;x+=1.4)for(let z=-3;z<13;z+=1.4){
   const s=readSave(text);s.aboard=false;const g=new MatJob(s);if(!pedestrianClear({x,z},g.around('me',false))||g.crew.some(h=>Math.hypot(h.walk.x-x,h.walk.z-z)<1))continue;
   Object.assign(g.me,{x,z,heading:(places*2.4)%6.28});if(mat){g.s.loads.find(l=>l.at==='down'&&l.left>0)!.left--;g.hands=TILES;}places++;
   const c=new Clash(),w=new Standing(),had=g.laid;for(let t=0;t<30;t+=STEP){g.step(STEP,{want:{x:0,z:0}});c.at(STEP,g);w.at(STEP,g);g.events=[];}
   // The one place left may be the one the player holds a mat for: that is theirs to lay.
   if(c.total||w.untold>3.5||w.longest>8&&!w.asked||g.laid===had&&!w.asked&&!(g.hands>=0&&g.hands<TILES))bad.push([k,mat?'mat':'free',x.toFixed(1),z.toFixed(1),'laid',g.laid-had,'in',c.total.toFixed(2),'stood',w.untold.toFixed(1)].join(' '));}
  expect(places).toBeGreaterThan(200);expect(bad).toEqual([]);
 },240000);
});

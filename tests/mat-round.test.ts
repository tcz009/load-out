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
  expect(j.s.phase).toBe('result');expect(j.laid).toBe(TILES);expect(c.total,JSON.stringify(c.secs)).toBe(0);expect(j.s.time)/* 410.4 s is the slowest of these four; 24 seeds average 392 s */.toBeLessThan(412);
 },60000);
 it.each([[60,8],[15,3],[4,10]])('a player does it by hand at about %i pictures a second',async(fps,seed)=>{
  const c=new Clash();let was=0,last=[0,0,0],still=0,longest=0;const p=matPage(work(),fps,seed,j=>{const dt=j.s.time-was,m=j.me,now=[m.x,m.z,m.heading];c.at(dt,j);was=j.s.time;still=!j.s.aboard&&!j.put&&Math.hypot(now[0]-last[0],now[1]-last[1])<.1*dt&&Math.abs(now[2]-last[2])<.1*dt?still+dt:0;longest=Math.max(longest,still);last=now;});await p.play(playMats(p.page,{hands:'keys',most:1700000}));
  expect(p.job.s.phase).toBe('result');expect(c.total,JSON.stringify(c.secs)).toBe(0);expect(longest,'the player stood waiting')/* near the end there is one place left to lay and a mate is still on the mat before it: 5.2 s is the longest of 100 runs, the mean 3 */.toBeLessThan(5.5);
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
 it.each([[60],[15],[4]])('is not held by a shoulder on the corner of a pallet, at %i pictures a second',fps=>{
  for(const yaw of [0,.0022,-.0022,.12,-.12])for(const mat of [false,true])for(const [off,stops] of [[.86,false],[.84,false],[.72,false],[.4,true]] as const)for(const side of [1,-1]){
   const s=work();s.aboard=false;s.tiles=s.tiles.map((_,i)=>i<42?3:0);Object.assign(s.loads[0],{at:'down',x:0,y:0,z:4,yaw,left:9});s.fork.pose={...s.fork.pose,x:-6,z:-9};const j=new MatJob(s);j.crew.forEach((h,i)=>{Object.assign(h.walk,{x:i?2.6:-2.6,z:15});h.rest=99;});if(mat)j.hands=TILES;Object.assign(j.me,{x:off*side,z:2.6,heading:0});
   for(let t=0;t<5;t+=1/fps)for(let left=1/fps;left>1e-6;left-=STEP){j.step(Math.min(left,STEP),{want:{x:0,z:1}});j.events=[];}const what=[off*side,mat,yaw].join(' ');if(stops)expect(j.me.z,what).toBeLessThan(3.2);else expect(j.me.z,what).toBeGreaterThan(5);}
 });
 it('somebody idle beside the player at a pallet steps out however long the step is that the job is given',()=>{let tried=0;
  for(const dt of [1/60,1/15,1/8,.3])for(let turn=0;turn<6;turn++){const s=work();s.aboard=false;s.tiles=s.tiles.map((_,i)=>i<43?i?3:2:0);Object.assign(s.loads[0],{at:'down',x:1.12,y:0,z:2.24,yaw:0,left:5});s.fork.pose={...s.fork.pose,x:-3,z:-9};const j=new MatJob(s),[h,o]=j.crew,c=new Clash();Object.assign(j.me,{x:1.28,z:3.14,heading:-2.97});Object.assign(h.walk,{x:.83,z:3.36,heading:turn});Object.assign(o.walk,{x:-2.6,z:12});o.job='join';o.tile=0;c.at(0,j);if(c.worst>.005)continue;tried++;
   let t=0;for(;t<8&&j.ready()?.act!=='take';t+=dt){o.t=2.2;h.rest=Math.max(h.rest,.3);j.step(dt,{want:{x:-.17,z:-.98}});j.events=[];}expect(t,dt+' '+turn).toBeLessThan(5);}
  expect(tried).toBeGreaterThan(8);
 });
 it('whoever the DROP IT button is held back for makes room, however far off they stand and though the player keeps shuffling about',()=>{
  const s=work();s.aboard=false;s.tiles=s.tiles.map((_,i)=>i<8?3:0);Object.assign(s.loads[1],{at:'down',x:-1.12,y:0,z:1.13,yaw:0,left:16});s.fork.pose={...s.fork.pose,x:3,z:-6};const j=new MatJob(s),[h,o]=j.crew,c=new Clash();Object.assign(j.me,{x:-1.68,z:3.4,heading:-3.14});j.hands=8;Object.assign(h.walk,{x:-2.75,z:1.26,heading:0});Object.assign(o.walk,{x:2.6,z:9,heading:0});h.job='carry';h.tile=12;o.job='idle';o.rest=99;c.at(0,j);const from={x:h.walk.x,z:h.walk.z};
  let named=false;for(let t=0;t<9;t+=STEP){h.kept=0;o.rest=99;j.step(STEP,{want:{x:0,z:j.me.z>3.45?-.4:j.me.z<3.15?.4:Math.sin(t*3)>0?.4:-.4}});named||=j.waitedFor===h;c.at(STEP,j);j.events=[];}
  expect(named).toBe(true);expect(Math.hypot(h.walk.x-from.x,h.walk.z-from.z)).toBeGreaterThan(.2);expect(c.total).toBe(0);
 });
 it('the last mat is left to the player who is nearly there, and taken by the crew if the player does not come for it',()=>{
  const go=(walks:boolean)=>{const s=work();s.aboard=false;s.tiles=s.tiles.map((_,i)=>i<50?3:0);s.loads[0].left=0;Object.assign(s.loads[1],{at:'down',x:-1.12,y:0,z:1.13,yaw:0,left:1});s.fork.pose={...s.fork.pose,x:4,z:-7};const j=new MatJob(s),[h,o]=j.crew;Object.assign(j.me,{x:1.6,z:-2.2,heading:-.7});Object.assign(h.walk,{x:.4,z:11.4,heading:0});Object.assign(o.walk,{x:1.7,z:11.8,heading:Math.PI});h.job='carry';h.tile=50;o.job='idle';o.rest=0;
   let took=-1;for(let t=0;t<14;t+=STEP){const d=Math.hypot(-.1-j.me.x,.6-j.me.z);j.step(STEP,{want:walks&&d>.15?{x:(-.1-j.me.x)/d,z:(.6-j.me.z)/d}:{x:0,z:0}});if(took<0&&['fetch','take'].includes(o.job as string))took=t;j.events=[];}return took;};
  const near=go(true),still=go(false);expect(near<0||near>4,'taken from under them after '+near.toFixed(1)+' s').toBe(true);expect(still).toBeGreaterThan(0);
 });
 it('somebody idle in the very place a mat is for is out of it within a few seconds, however the player comes at them',()=>{let tried=0;
  for(const facing of [141,60,100])for(const turned of [-122,0,60]){
   const s=work();s.aboard=false;s.tiles=s.tiles.map((_,i)=>i<9&&i!==7?i===6?2:3:0);Object.assign(s.loads[0],{at:'down',x:-1.12,y:0,z:1.13,yaw:0,left:12});s.fork.pose={...s.fork.pose,x:6,z:-9};const j=new MatJob(s),[o,h]=j.crew,c=new Clash(),to={x:-.56,z:2.8};
   Object.assign(j.me,{x:-1.36,z:2.32,heading:facing/57.3});Object.assign(h.walk,{x:-.62,z:2.69,heading:turned/57.3});Object.assign(o.walk,{x:1.52,z:1.68,heading:-1.57});o.job='join';o.tile=6;j.hands=9;h.rest=.5;c.at(0,j);if(c.worst>.005)continue;tried++;const gap=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
   let t=0;for(;t<9&&gap(j.me,to)>.12;t+=STEP){o.t=1;h.rest=Math.max(h.rest,.3);const d=gap(j.me,to)||1,k=Math.min(1,d*1.5+.25);j.step(STEP,{want:{x:(to.x-j.me.x)/d*k,z:(to.z-j.me.z)/d*k}});c.at(STEP,j);j.events=[];}
   const what=facing+' '+turned;expect(t,what).toBeLessThan(5);expect(c.total,what).toBe(0);}
  expect(tried).toBeGreaterThan(4);
 });
 it('a colleague with a mat stood where the player has to kneel next gets out of it, and two colleagues do not swap places for ever',()=>{
  for(const [off,turn] of [[0,-120],[0,170],[-.1,-120],[.1,170]]){const s=work();s.aboard=false;s.tiles=s.tiles.map((_,i)=>i<25?3:0);Object.assign(s.loads[0],{at:'down',x:1.12,y:0,z:2.24,yaw:0,left:18});Object.assign(s.loads[1],{at:'down',x:-1.12,y:0,z:1.13,yaw:0,left:6});s.fork.pose={...s.fork.pose,x:1.4,z:-7.25};
   const j=new MatJob(s),[a,b]=j.crew,t=tileSpot(28);Object.assign(j.me,{x:-1.05,z:7.5,heading:-1.7});j.put={tile:28,x:.257,z:-.154,yaw:.4,keys:2,turn:0,clean:false,wide:true,side:{x:0,z:-1}};(j as unknown as {fallen:number}).fallen=1;j.me.goTo({x:t.x,z:t.z-OUT},t,[]);
   Object.assign(a.walk,{x:.1,z:2.28,heading:1.23});Object.assign(b.walk,{x:-1.24+off,z:6.85,heading:turn/57.3});a.job=b.job='carry';a.tile=25;b.tile=26;let n=0,swaps=0,had=b.tile;
   for(;n<8;n+=STEP){j.step(STEP,{want:{x:0,z:0}});if(b.job==='carry'&&b.tile!==had){swaps++;had=b.tile;}if(n>5)expect(j.me.busy,off+' '+turn).toBe(false);j.events=[];}expect(swaps,off+' '+turn).toBeLessThan(3);}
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
 // By hand, seed 113 at 268 s: the player at the pallet with empty hands, face to face with somebody who has a mat and no way on.
 it.each([['stands still',0],['taps lightly',1],['taps',3],['holds the stick',6]] as const)('somebody with a mat and no way on past the player gives way while the player %s',(_how,on)=>{
  const s=work();s.aboard=false;s.time=268;s.tiles=s.tiles.map((_,i)=>i<38||i===39?3:0);Object.assign(s.loads[0],{at:'down',x:1.152,y:0,z:3.368,yaw:.004,left:10});Object.assign(s.loads[1],{at:'down',x:-1.115,y:0,z:1.132,yaw:.003,left:2});Object.assign(s.fork.pose,{x:1.115,z:-.18,heading:.004,fork:.097,speed:0});
  const j=new MatJob(s),[a,b]=j.crew,c=new Clash();Object.assign(j.me,{x:1.24,z:4.65,heading:2.356});Object.assign(a.walk,{x:-1.68,z:10.78,heading:0});Object.assign(a,{job:'lay',tile:40,t:0});Object.assign(b.walk,{x:1.76,z:4.3,heading:-2.81});Object.assign(b,{job:'carry',tile:38,kept:0});
  let gone=-1,n=0;for(let t=0;t<12&&gone<0;t+=1/30,n++){const w=n%6<on?.7:0;for(const dt of [1/40,1/30-1/40]){j.step(dt,{want:{x:w,z:-w}});c.at(dt,j);}j.events=[];if(Math.hypot(b.walk.x-1.76,b.walk.z-4.3)>.35)gone=t;}
  expect(gone).toBeGreaterThanOrEqual(0);expect(gone).toBeLessThan(5);expect(c.total).toBe(0);
 });
 // Crew seed 176 at 138.9 s: the loaded pallet touches the ground, the crew go back to their usual pace, and somebody is walking past a mat that is flat already.
 it.each([['lands','forks','down'],['is picked up','down','forks']] as const)('a mat on its way down does not jump when the pallet %s',(_what,from,to)=>{
  for(const at of [.2,.5,.9,1.4]){const s=work();Object.assign(s.loads[0],{at:from,x:1.11,y:0,z:2.24,yaw:0,left:26});const j=new MatJob(s),[a,b]=j.crew,c=new Clash(),far=()=>b.t/(1.7*j.brisk);j.step(STEP,{});
   Object.assign(b.walk,{x:-.401,z:5.031,heading:1.571});Object.assign(b,{job:'lay',tile:18,t:at*1.7*j.brisk});if(at>1){Object.assign(a.walk,{x:.341,z:3.725,heading:1.106});Object.assign(a,{job:'carry',tile:15});}
   const was=far();j.s.loads[0].at=to;for(let i=0;i<4;i++){j.step(STEP,{});c.at(STEP,j);}expect(Math.abs(far()-was),'from '+at).toBeLessThan(.2);expect(c.total).toBe(0);}
 });
 it('the player stands still, hands free or with a mat, wherever they can get to: the crew go round, or ask',()=>{
  const saves:string[]=[],at=[9,24,42],j=new MatJob(work()),a=new MatAssist();while(at.length&&j.s.time<GUESS.due){const o=a.next(STEP,j);if(o.press)j.press();j.step(STEP,o.input);j.events=[];if(j.laid>=at[0]&&!j.put&&j.hands<0&&!j.held&&j.s.loads.some(l=>l.at==='down'&&l.left>3)){at.shift();saves.push(JSON.stringify(j.save()));}}
  expect(saves).toHaveLength(3);const bad:string[]=[];let places=0;
  for(const [k,text] of saves.entries())for(const mat of [false,true])for(let x=-2.8;x<3;x+=1.4)for(let z=-3;z<13;z+=1.4){
   const s=readSave(text);s.aboard=false;const g=new MatJob(s);if(!pedestrianClear({x,z},g.around('me',false))||g.crew.some(h=>Math.hypot(h.walk.x-x,h.walk.z-z)<1))continue;
   Object.assign(g.me,{x,z,heading:(places*2.4)%6.28});if(mat){g.s.loads.find(l=>l.at==='down'&&l.left>0)!.left--;g.hands=TILES;}places++;
   const c=new Clash(),w=new Standing(),had=g.laid;/* 30.1 to 30.3 s measured: the crew leave the one open place to the player for about 10 s, then fetch the mat and lay it */for(let t=0;t<32;t+=STEP){g.step(STEP,{want:{x:0,z:0}});c.at(STEP,g);w.at(STEP,g);g.events=[];}
   // The one place left may be the one the player holds a mat for: that is theirs to lay.
   if(c.total||w.untold>3.5||w.longest>8&&!w.asked||g.laid===had&&!w.asked&&!(g.hands>=0&&g.hands<TILES))bad.push([k,mat?'mat':'free',x.toFixed(1),z.toFixed(1),'laid',g.laid-had,'in',c.total.toFixed(2),'stood',w.untold.toFixed(1)].join(' '));}
  expect(places).toBeGreaterThan(200);expect(bad).toEqual([]);
 },240000);
});

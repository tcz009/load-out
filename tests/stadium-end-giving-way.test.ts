import {expect,it} from 'vitest';
import {EndPointer} from '../src/stadium/end-way';
import {END,EndJob,freshSave} from '../src/stadium/end-job';
import {PIECES} from '../src/stadium/end-plan';
import {pedestrianClear} from '../src/render/pedestrian-nav';
import {solid} from './stadium-end-solid';
/* One of the crew's forklifts backs out with a full stillage and turns, with the
 * player on foot right beside it. It waited for them and they for it, for good:
 * four and a half minutes, until the browser test gave up. */
type Pt={x:number;z:number};
const STILL={throttle:0,steer:0,lift:0},gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
/** Backing out with it, `back` metres from where it picked it up. */
function backing(back:number){
 const s=freshSave(),l=s.stillages[1];s.phase='work';Object.assign(l,{x:4.8,z:-1.2,at:'floor',strapped:true,pieces:[]});s.stillages.forEach((q,i)=>{if(i!==1&&gap(q,l)<2)q.x=-4.8;});
 PIECES.forEach((p,i)=>{if(p.kind===l.kind&&s.stand[i]&&l.pieces.length<6){l.pieces.push(i);s.stand[i]=false;}});
 const j=new EndJob(s),m=j.machines[0];Object.assign(j.me,{x:-8,z:5});for(let i=0;i<8000&&!(m.load===1&&l.z<-1.2-back);i++)j.step(1/40,{});j.events=[];expect(m.job+m.load).toBe('run1');return {j,m};
}
/** Where they stand, from the middle of the load: beside it, by the mast, behind the machine and further off. */
const SPOTS:readonly (readonly [number,number])[]=[[-1.08,-1.21],[1.08,-1.21],[-1.5,-.4],[1.5,-.4],[-1.5,.6],[1.5,.6],[-1.6,-2.4],[1.6,-2.4],[-1.4,-4.2],[1.4,-4.2],[0,-5.4],[-.6,-5.6]];
type Does='stands'|'pushes'|'follows';
function meet(back:number,[x,z]:readonly [number,number],does:Does,fps:number){
 const {j,m}=backing(back),l=j.s.stillages[1],p=new EndPointer(),n=Math.ceil(40/fps),dt=1/fps/n,seen={near:9};Object.assign(j.me,{x:l.x+x,z:l.z+z});if(!pedestrianClear(j.me,j.around(j.me),.2))return null;
 let held=0,worst=0,there=0,by=0,/** seconds walked against their own stick */against=0;for(let t=0;t<60&&!(there&&by);t+=1/fps){
  const lead=p.look(1/fps,j,'fetch',j.nearPiece()),d=lead?gap(lead,j.me)||1:1,/* leans on the stick for a while, then lets go */want=there||does==='stands'||does==='pushes'&&t>12?{x:0,z:0}:does==='pushes'?{x:-Math.sign(x||1),z:.2}:lead?{x:(lead.x-j.me.x)/d,z:(lead.z-j.me.z)/d}:{x:0,z:0};
  for(let k=0;k<n;k++){const was={x:j.me.x,z:j.me.z};j.step(dt,{drive:STILL,want});expect(gap(was,j.me)/dt,'walks, never jumps').toBeLessThan(3.8);if(does==='pushes'&&gap(was,j.me)>1e-4&&(j.me.x-was.x)*want.x<0)against+=dt;held=m.drive?.by==='person'&&!(does==='pushes'&&t<12)?held+dt:0;worst=Math.max(worst,held);}j.events=[];solid(j,seen,.3);if(j.ready()?.act==='up')there||=t;if(m.load<0)by||=t;}
 return {back:against,what:does+' at '+x+','+z+' after '+back+' m, '+fps+' pictures a second',worst,there,by,touched:j.bumpLog.length};
}
const all=(does:Does)=>[.3,1.2,2.2,3.2].flatMap(b=>SPOTS.flatMap((s,i)=>meet(b,s,does,[5,6.5,10,20,40][i%5])??[]));
it.each(['stands','pushes'] as const)('a forklift gets by a player who %s right beside it, and moves them once at the most',does=>{const o=all(does),slow=o.filter(r=>r.worst>10||!r.by);console.log(does+': '+o.length+' meetings, longest '+Math.max(...o.map(r=>r.worst)).toFixed(1)+' s, over 10 s '+slow.length);expect(o.length).toBeGreaterThan(20);expect(slow.map(r=>r.what+': '+r.worst.toFixed(1)+' s')).toEqual([]);expect(o.reduce((n,r)=>n+r.touched,0)).toBe(0);expect(Math.max(...o.map(r=>r.back)),'never taken back and forth').toBeLessThan(4);},240000);
it('a player who follows only the pointer gets to the cab past it, and it gets by them',()=>{const o=all('follows'),slow=o.filter(r=>r.worst>10||!r.by||!r.there);console.log('follows: '+o.length+' meetings, longest '+Math.max(...o.map(r=>r.worst)).toFixed(1)+' s, at the cab after at most '+Math.max(...o.map(r=>r.there)).toFixed(1)+' s');expect(slow.map(r=>r.what+': '+r.worst.toFixed(1)+' s, at the cab '+r.there.toFixed(1))).toEqual([]);},240000);
it('two people stood there with a piece step back with it, and it gets by them',()=>{
 let met=0,most=0;const bad:string[]=[];for(const back of [.3,1.2,2.2])for(const dx of [-3.1,-2.9,2.9,3.1])for(const dz of [-.2,.3,.8]){
  const {j,m}=backing(back),l=j.s.stillages[1],p=j.my,i=PIECES.findIndex((q,k)=>q.kind==='seats'&&j.s.stand[k]),c={x:l.x+dx,z:Math.max(-1.7,l.z+dz)};j.s.stand[i]=false;Object.assign(p,{job:'carry',piece:i,to:j.s.stillages.findIndex((q,k)=>q.kind==='seats'&&k!==1),index:0,c:{...c},y:.48,path:[],area:[],last:[],t:0});p.who.forEach((w,k)=>{w.stop();w.x=c.x+(k?-1:1)*(p.side===1?END:-END);w.z=c.z;});
  if(!j.fits(p,c))continue;let held=0,worst=0,by=0;const seen={near:9};for(let t=0;t<60&&!by;t+=1/40){j.step(1/40,{drive:STILL,want:{x:0,z:0}});j.events=[];held=m.drive?.by==='person'?held+1/40:0;worst=Math.max(worst,held);solid(j,seen,.3);if(m.load<0)by=t;}
  if(worst>1)met++;most=Math.max(most,worst);if(worst>10||!by)bad.push([back,dx,dz,worst.toFixed(1),by.toFixed(1),p.c.x.toFixed(2),p.c.z.toFixed(2)].join(' '));
 }
 console.log('with a piece: '+met+' were in its way, longest '+most.toFixed(1)+' s');expect(met).toBeGreaterThan(2);expect(bad).toEqual([]);
},240000);
it('a player who is walking, or stands clear of it, is never moved',()=>{
 const {j}=backing(1.2);Object.assign(j.me,{x:-8,z:2.4});for(let i=0;i<400;i++)j.step(1/40,{drive:STILL,want:{x:0,z:0}});expect(Math.abs(j.me.x+8)).toBeLessThan(.05);
 // Slowly across in front of it: where the stick says, all the way.
 const {j:k}=backing(.3),x=k.me.x=k.s.stillages[1].x-2;k.me.z=-6;for(let i=0;i<480;i++){k.step(1/40,{drive:STILL,want:{x:-.25,z:0}});expect(Math.abs(k.me.z+6)).toBeLessThan(.4);}expect(k.me.x).toBeLessThan(x-1);
});
it('a player who keeps pressing LIFT when it is refused still lets the others by',()=>{
 const stuck:string[]=[];let refused=0;for(const x of [-6.6,-3.2,-1.6,0,1.6,3.2,6.6]){
  const j=new EndJob({...freshSave(),phase:'work'});Object.assign(j.me,{x,z:4.745});const still=j.pairs.map(()=>0),was=j.pairs.map(p=>({...p.c}));let worst=0;
  for(let t=0;t<160&&j.my.job==='idle';t+=1/40){const i=j.nearPiece();if(j.ready()?.act==='lift'&&!j.choose(j.my,j.me,k=>k===i)){j.press();refused++;}j.step(1/40,{drive:STILL,want:{x:0,z:0}});j.events=[];j.pairs.forEach((p,k)=>{still[k]=k&&p.job==='carry'&&gap(p.c,was[k])<1e-4?still[k]+1/40:0;was[k]={...p.c};worst=Math.max(worst,still[k]);});}
  if(worst>25)stuck.push(x+': '+worst.toFixed(0)+' s');}
 console.log('refused '+refused+' times');expect(refused).toBeGreaterThan(100);expect(stuck).toEqual([]);
},240000);

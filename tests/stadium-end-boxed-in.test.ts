import {expect,it} from 'vitest';
import {EndJob,freshSave,setOff} from '../src/stadium/end-job';
import {EndPointer} from '../src/stadium/end-way';
import {AHEAD,TRAVEL} from '../src/stadium/end-plan';
import {axle,line,overlaps} from '../src/plant/forklift-motion';
import {Held,pic,player} from './stadium-end-anybody';
import {solid} from './stadium-end-solid';
/* The player at the wheel, empty, between a full stillage in its row and one of the
 * crew's forklifts that has come for that very stillage: 282 seconds of to and fro,
 * until the browser test gave up. */
export function boxed(dx=0,dz=0,dh=0){
 const s=freshSave();s.phase='work';s.aboard=true;s.mine=3;s.stand=s.stand.map(()=>false);
 ([[23.239,-14.315,6,'lorry',1.18,-.012,1],[4.8,-1.2,6,'floor',0,0,0],[-4.8,-1.2,6,'floor',0,0,0],[1.606,-13.609,9,'floor',0,3.127,1],[8,-1.2,9,'floor',0,0,0],[1.6,-1.2,12,'floor',0,0,0]] as const).forEach(([x,z,n,at,y,yaw,sorted],i)=>Object.assign(s.stillages[i],{x,z,y,yaw,at,strapped:true,sorted:!!sorted,pieces:Array.from({length:n},(_,k)=>k),...at==='lorry'?{lorry:0}:{}}));
 const j=new EndJob(s),m=j.machines[0],k=j.motion.save();j.motion.restore({...k,carrying:false});Object.assign(j.motion.pose,{x:1.577,z:-10.157,heading:-3.075,fork:.119,speed:0,steer:0});Object.assign(j.me,{x:11.51,z:-2.845});Object.assign(j.mate,{x:3.75,z:-12.19});
 [[-.45,2.4],[.45,2.4],[8.15,2.2],[9.05,2.2],[-.45,3.4],[.45,3.4]].forEach(([x,z],i)=>Object.assign(j.pairs[1+(i>>1)].who[i%2],{x,z}));
 Object.assign(m.motion.pose,{x:3.78+dx,z:-6.685+dz,heading:-2.455+dh,fork:.312,speed:0,steer:0});const a=axle(m.motion.pose),end={x:1.606,z:-13.609+AHEAD};
 m.job='out';m.target=3;m.to=1;m.drive=setOff(m.who,[{kind:'drive',path:[a,...line({x:2.1,z:-9.2},{x:1.606,z:-10.4},.2),...line({x:1.606,z:-10.6},end,.2)],speed:1},{kind:'pick'},{kind:'fork',top:TRAVEL}],m.motion.pose,false,'out');
 // The others stay out of it.
 j.machines.slice(1).forEach((o,i)=>{o.motion.pose.x=46+i*8;o.drive=null;o.rest=1e9;});return j;
}
/** An ordinary player with the stick who wants to be on their way to the next one. */
export function out(j:EndJob,seed:number,fps:number,tell?:(s:string)=>void,log:string[]=[]){
 let r=seed*7919;const rnd=()=>(r=(r*48271)%2147483647)/2147483647,h=new Held(),g=player(j,rnd,log,false,new EndPointer()),from={x:j.motion.pose.x,z:j.motion.pose.z},n=Math.max(1,Math.ceil(40/fps)),seen={near:9};pic.dt=1/fps;let t=0;
 for(;t<90&&Math.hypot(j.motion.pose.x-from.x,j.motion.pose.z-from.z)<3.5;t+=1/fps){const o=g.next().value as {drive?:never;want?:never;press?:boolean};if(o.press)j.press();for(let i=0;i<n;i++)j.step(1/fps/n,o);j.events=[];h.look(1/fps,j,o);tell?.(t.toFixed(1));if(!j.motion.bump)solid(j,seen,.3);}
 return {t,held:h.longest.wheel,touched:j.bumpLog.length};
}
it('one of the crew stands across the only way out: it goes back the way it came, and the player is on their way',()=>{
 const o=[[0,0,0],[.3,-.2,.05],[-.3,.2,-.05],[.2,.5,.1],[-.4,-.3,.1],[0,.8,-.1]].filter(([x,z,h])=>{/* they stand clear of each other to begin with */const j=boxed(x,z,h),q=j.onForks(j.machines[0]);return !j.footprint().some(b=>q.some(c=>overlaps(b,c)));}).flatMap(([x,z,h],i)=>[5.6,20,40].map(f=>({...out(boxed(x,z,h),i+1,f),what:[x,z,h,f].join()})));
 console.log('out after '+o.map(q=>q.t.toFixed(0)).join()+' s, pushing against it '+o.map(q=>q.held.toFixed(1)).join());expect(o.filter(q=>q.t>25||q.held>3).map(q=>q.what+': '+q.t.toFixed(0)+' s')).toEqual([]);expect(o.reduce((n,q)=>n+q.touched,0)).toBe(0);
},240000);
/* The same place with nobody behind any more. Turned, the forks pressed on the side of the stillage, and full stick back did nothing for as long as anybody liked. */
it('with the forks part of the way in and the wheel over, full back always comes out',()=>{const stuck:string[]=[];
 for(const [x,z,h] of [[1.577,-10.157,-3.075],[1.6,-10.31,-2.75],[1.63,-10.25,-2.74],[1.17,-11.11,-2.54]])for(const steer of [-1,-.8,-.4,0,.4,.8,1])for(const fps of [5.6,20,60]){
  const j=boxed(),m=j.machines[0],seen={near:9};m.motion.pose.x=70;m.drive=null;m.rest=1e9;Object.assign(j.motion.pose,{x,z,heading:h});const n=Math.max(1,Math.ceil(40/fps));
  for(let t=0;t<4;t+=1/fps)for(let i=0;i<n;i++)j.step(1/fps/n,{drive:{throttle:-1,steer,lift:0}});const p=j.motion.pose,d=Math.hypot(p.x-x,p.z-z);if(d<1.5)stuck.push([x,h,steer,fps].join()+': '+d.toFixed(2)+' m');solid(j,seen,.3);}
 expect(stuck).toEqual([]);
},60000);

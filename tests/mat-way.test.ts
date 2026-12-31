import {describe,expect,it} from 'vitest';
import {MatAssist,nextTask} from '../src/flooring/mat-assist';
import {MatPointer,errands} from '../src/flooring/mat-way';
import {MatJob,freshSave} from '../src/flooring/mat-job';
import {TILES,tileSpot} from '../src/flooring/mat-plan';
/* Somebody who only ever walks straight at the yellow pointer when they are on
 * foot, through whole shifts with the crew at work round them. They must never
 * stand still for a second before the button comes up. */
type Pt={x:number;z:number};
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z),DT=1/40,SECOND=40;
type Leg={key:string;t:number;stuck:string;/** seconds held up by one of the crew right in front of them */held:number};
function shift(seed:number,straight:boolean){
 const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2**32;},s=freshSave();s.phase='work';const j=new MatJob(s),p=new MatPointer(),legs:Leg[]=[];let a=new MatAssist(),been:(Pt&{heading:number})[]=[],leg:Leg|null=null,t=0,idle=0,away=false;
 for(;j.s.phase==='work'&&t<1500;t+=DT){
  const task=nextTask(j),foot=!j.s.aboard&&(j.mode==='walk'||j.mode==='carry'),lead=p.look(DT,j,task.do),on=p.errand;
  if(!foot||!lead||!on){leg=null;been=[];const n=a.next(DT,j);j.step(DT,n.input);if(n.press)j.press();if(!j.s.aboard&&!away){/* Some get down and have a wander first. */away=true;idle=rnd()*3;}if(j.s.aboard)away=false;j.events=[];continue;}
  a=new MatAssist();if(idle>0&&j.mode==='walk'){idle-=DT;const w=seed%7;j.step(DT,{drive:{throttle:0,steer:0,lift:0},want:{x:Math.sin(w),z:Math.cos(w)},hold:false});j.events=[];continue;}
  const r=j.ready(),want=on.key==='cab'?'up':on.key.startsWith('tile')?'put':'take';if(!leg||leg.key!==on.key){leg={key:on.key,t:0,stuck:'',held:0};legs.push(leg);been=[];}
  if(r?.act===want){j.step(DT,{drive:{throttle:0,steer:0,lift:0},want:{x:0,z:0},hold:false});if(j.ready()?.act===want)j.press();leg=null;j.events=[];continue;}
  const to=straight?errands(j,task.do).reduce((q,e)=>gap(e,j.me)<gap(q,j.me)?e:q):lead,d=gap(to,j.me)||1,k=Math.min(1,d*1.5+.25);leg.t+=DT;been.push({x:j.me.x,z:j.me.z,heading:j.me.heading});const old=been[been.length-1-SECOND];
  const still=!!old&&gap(old,j.me)<.1&&Math.abs(Math.sin((old.heading-j.me.heading)/2))<.05;
  /* Two people in one gap, or somebody the job says the player is waiting for: a second more. Not longer than that. */if(still&&!straight&&leg.held<1&&(j.waitedFor||j.around('me').some(q=>q.id==='the crew'&&gap(q,j.me)<1)))leg.held+=DT;
  else if(still){leg.stuck=on.key+' me '+j.me.x.toFixed(2)+','+j.me.z.toFixed(2)+' to '+to.x.toFixed(2)+','+to.z.toFixed(2)+' at '+t.toFixed(0);if(straight){/* put them past it and go on */const by=p.lead!;Object.assign(j.me,{x:by.x,z:by.z});}been=[];if(!straight&&legs.filter(l=>l.stuck).length>20)break;}
  j.step(DT,{drive:{throttle:0,steer:0,lift:0},want:{x:(to.x-j.me.x)/d*k,z:(to.z-j.me.z)/d*k},hold:false});j.events=[];
 }
 return {legs,t,done:j.s.phase!=='work'&&j.laid===TILES,mine:j.s.mine};
}
const all=(straight:boolean)=>[1,2,3,4,5,6,7,8,9,10].map(n=>shift(n*7919,straight));
describe('Flooring Crew: the yellow pointer leads along a way that can be walked',()=>{
 it('to the pallet, to the gap with a mat and back to the cab, through whole shifts',()=>{const o=all(false),legs=o.flatMap(s=>s.legs),stuck=legs.filter(l=>l.stuck);console.log('mats: '+legs.length+' legs, '+stuck.length+' stopped, longest hold-up by one of the crew '+Math.max(...legs.map(l=>l.held&&l.held+1)).toFixed(1)+' s, longest '+Math.max(...legs.map(l=>l.t)).toFixed(1)+' s, laid by hand '+o.map(s=>s.mine).join());expect(stuck.map(l=>l.stuck)).toEqual([]);expect(o.every(s=>s.done)).toBe(true);expect(legs.filter(l=>l.key==='cab').length).toBeGreaterThan(5);},180000);
 it('the old pointer, straight at the thing, does not',()=>{const legs=all(true).flatMap(s=>s.legs),stuck=legs.filter(l=>l.stuck);console.log('mats, straight: '+stuck.length+' of '+legs.length+' stopped');expect(stuck.length).toBeGreaterThan(3);},180000);
 it('goes round the machine to the step and round a pallet to the gap',()=>{
  const s=freshSave();s.phase='work';s.aboard=false;const j=new MatJob(s),p=new MatPointer(),f=j.motion.pose;Object.assign(j.me,{x:f.x+Math.sin(f.heading)*3.2,z:f.z+Math.cos(f.heading)*3.2});const l=p.look(DT,j,'fetch')!;expect(l.last).toBe(false);expect(gap(l,f)).toBeGreaterThan(.9);expect(tileSpot(0)).toBeDefined();
 });
 it('over the gap already, with somebody stood by it: back far enough to come round, and the button is there long enough to press',()=>{
  const worst:string[]=[];for(const fps of [10,15,40])for(const [mx,mz] of [[1,.76],[-1,.76],[1.1,.3],[9,9]])for(const heading of [0,1.57,3.14]){const s=freshSave();s.phase='work';s.aboard=false;s.tiles=s.tiles.map((_,i)=>i<35?3:0) as typeof s.tiles;const j=new MatJob(s),p=new MatPointer(),e=tileSpot(35),D=1/fps;Object.assign(j.motion.pose,{x:3.8,z:-7.25,heading:1.57});
   j.hands=35;Object.assign(j.me,{x:e.x,z:e.z-.28,heading});j.crew.forEach((h,i)=>{Object.assign(h.walk,i?{x:-2.6,z:1}:{x:e.x+mx,z:e.z+mz});});let t=0,up=0,gone=0;
   /* .35 s to see the button and press it, stood still meanwhile. */for(;t<20&&up<.35;t+=D){for(const h of j.crew){h.job='idle';h.rest=9;}const l=p.look(D,j,'hand')!,on=j.ready()?.act==='put',d=gap(l,j.me)||1,k=on?0:Math.min(1,d*1.5+.25);if(on)up+=D;else{if(up)gone++;up=0;}const n=Math.ceil(D*40-1e-6);for(let q=0;q<n;q++)j.step(D/n,{want:{x:(l.x-j.me.x)/d*k,z:(l.z-j.me.z)/d*k}});}
   if(t>=20||gone>1)worst.push([fps,mx,mz,heading,'after',t.toFixed(1),'gone',gone].join(' '));}
  expect(worst).toEqual([]);
 },60000);
});

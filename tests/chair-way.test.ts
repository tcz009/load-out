import {describe,expect,it} from 'vitest';
import {ChairHand} from '../src/chairs/chair-assist';
import {ChairJob,docksOf,hallSolids,handleOf,inHeap,newHall} from '../src/chairs/chair-job';
import {CARTS,SHIFTS} from '../src/chairs/chair-plan';
import {pedestrianClear} from '../src/render/pedestrian-nav';
import {ChairPointer,errands} from '../src/chairs/chair-way';
/* Somebody who only ever walks straight at the yellow pointer, through whole
 * shifts, empty handed and carrying. They must never stand still for a second
 * before the thing is under their hands. */
type Pt={x:number;z:number};
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z),DT=1/40,SECOND=Math.round(1/DT);
type Leg={thing:string;stage:string;hands:number;t:number;stuck:boolean;swaps:number;at?:string};
/** `share`: how many of the errands are walked by the pointer. The crew do the rest, so that every run starts its legs from other places. */
function shift(id:1|2|3,seed:number,share:number,straight=false){
 const s=SHIFTS[id-1],j=new ChairJob(newHall(s)),pointer=new ChairPointer(),legs:Leg[]=[];let hand=new ChairHand(),r=seed*7919+17,time=0,lost=0,missing=0,leg:Leg|null=null,task='',mine=false,been:(Pt&{yaw:number})[]=[],aims:(Pt&{t:number})[]=[],spent=0,backing=0;const rnd=()=>(r=(r*48271)%2147483647)/2147483647;
 while(!j.done&&time<1500&&lost<12){
  time+=DT;const h=j.h;missing=h.stage==='count'&&h.short&&!h.open?missing+DT:0;const t0=performance.now(),lead=pointer.look(DT,j,missing>14);spent+=performance.now()-t0;
  const e=pointer.errand,all=straight?errands(j,missing>14):[],near=all.length?all.reduce((a,b)=>gap(a,h.me)<=gap(b,h.me)?a:b):null,aim=straight?near:lead,now=aim?[h.stage,j.hands.length,h.stage==='sweep'?h.bits.filter(b=>b.on===undefined&&!inHeap(b)).length:h.stage==='count'?h.counted.length+':'+h.short:'',h.broom].join():'';
  if(now!==task){if(leg){legs.push(leg);leg=null;}task=now;mine=!!now&&rnd()<share;if(mine){leg={thing:(straight?near:e)!.key,stage:h.stage,hands:j.hands.length,t:0,stuck:false,swaps:0};been=[];aims=[];}}
  let input=null as {x:number;z:number;act:boolean}|null;
  if(leg&&aim){
   leg.t+=DT;leg.thing=(straight?near:e)!.key;been.push({...h.me});const old=been[been.length-1-SECOND],d=gap(aim,h.me)||1,was=aims[aims.length-1];
   if(!was||gap(was,aim)>.6){if(aims.some(o=>leg!.t-o.t<3&&gap(o,aim)<.6)){leg.swaps++;leg.at=(leg.at??'')+leg.t.toFixed(2)+' '+leg.thing+' me '+h.me.x.toFixed(2)+','+h.me.z.toFixed(2)+' aim '+aim.x.toFixed(2)+','+aim.z.toFixed(2)+' '+lead?.last+' crew '+h.crew.map(c=>c.x.toFixed(1)+' '+c.z.toFixed(1)).join('/')+'; ';}aims.push({x:aim.x,z:aim.z,t:leg.t});}else was.t=leg.t;
   if(old&&gap(old,h.me)<.1&&Math.abs(Math.sin((h.me.yaw-old.yaw)/2))<.03||leg.t>60){leg.stuck=true;leg.at=[h.me.x,h.me.z,aim.x,aim.z,lead?.last,j.blocks(j.ride,h.trolley),h.crew.map(c=>c.x.toFixed(1)+' '+c.z.toFixed(1)).join('/')].map(v=>typeof v==='number'?v.toFixed(2):v).join();legs.push(leg);leg=null;}
   else input={x:(aim.x-h.me.x)/d,z:(aim.z-h.me.z)/d,act:false};
  }
  /* Nose to nose with a mover the crew have left there: step back and let them fetch it, as anybody would. */if(backing>0&&(backing-=DT)>0&&!input)input=j.h.push==='trolley'&&backing>15?{x:-Math.sin(j.h.trolley.yaw),z:-Math.cos(j.h.trolley.yaw),act:false}:{x:0,z:0,act:false};
  j.step(DT,input??hand.next(DT,j));j.events=[];if(hand.lost){hand=new ChairHand();lost++;backing=17;}
 }
 return {legs,done:j.done,plans:pointer.plans/time,ms:spent/Math.max(1,pointer.plans),time,lost,stage:j.h.stage};
}
const RUNS=[[1,1],[2,.8],[3,.6],[4,.4]] as const;
/** A hall with one full stack ready to go, and a loose chair wherever it is wanted. */
const ready=(at?:Pt)=>{const s=SHIFTS[0],h=newHall(s),d=docksOf('spot',s)[0];h.stage='chairs';h.litter=[];h.chairs.slice(0,8).forEach(c=>{c.at='stack';});h.stacks=[{slot:d.id,items:h.chairs.slice(0,8).map(c=>({id:c.id,dx:0,dz:0}))}];h.chairs.slice(8).forEach((c,i)=>{if(i||!at)c.at='gone' as never;else Object.assign(c,at);});return {j:new ChairJob(h),id:h.chairs[8].id};};
describe('Chair Clear-up: the yellow pointer leads along a way that can be walked',()=>{
 for(const id of [1,2,3] as const)it('shift '+id+', empty handed and carrying',()=>{
  const runs=RUNS.map(([seed,share])=>shift(id,seed,share)),legs=runs.flatMap(r=>r.legs),stuck=legs.filter(l=>l.stuck);console.log('shift '+id+': '+legs.length+' legs, '+stuck.length+' stopped, '+legs.filter(l=>l.hands).length+' of them carrying, to and fro '+legs.reduce((n,l)=>n+l.swaps,0)+', most on one leg '+Math.max(...legs.map(l=>l.swaps))+', planned '+Math.max(...runs.map(r=>r.plans)).toFixed(1)+' times a second, '+Math.max(...runs.map(r=>r.ms)).toFixed(2)+' ms each, '+runs.map(r=>r.time.toFixed(0)+' s').join(' ')+'\n'+[...new Set(legs.map(l=>l.stage+' '+l.thing.replace(/[-\d.,]+$/,'')))].join(', ')+legs.filter(l=>l.stuck||l.swaps>1).slice(0,12).map(l=>'\n'+JSON.stringify(l)).join(''));
  for(const r of runs)expect({done:r.done,stage:r.stage}).toEqual({done:true,stage:'lights'});expect(legs.some(l=>!l.hands)).toBe(true);expect(legs.some(l=>l.hands>0)).toBe(true);expect(stuck).toEqual([]);expect(legs.filter(l=>l.swaps>1)).toEqual([]);
 },240000);
 it('the old pointer, straight at the thing, does not',()=>{const legs=RUNS.flatMap(([seed,share])=>shift(3,seed,share,true).legs),stuck=legs.filter(l=>l.stuck);console.log('straight, shift 3: '+stuck.length+' of '+legs.length+' stopped');expect(stuck.length).toBeGreaterThan(5);},240000);
 it('something stood where the mover is held: the pointer is on that first, and then the push button is there',()=>{
  const clear=ready();expect(errands(clear.j,false).map(e=>e.key)).toEqual(['mover']);
  const h=handleOf(clear.j.h.trolley),{j,id}=ready({x:h.x+.12,z:h.z+.3});expect(errands(j,false).map(e=>e.key)).toEqual(['chair-'+id]);
  // Moved out of the way, and walked to by the pointer: the button comes up.
  Object.assign(j.chair(id),{x:-3,z:0});const p=new ChairPointer();for(let t=0;t<20&&j.offer()?.id!=='trolley';t+=DT){const l=p.look(DT,clear.j,false)!,d=gap(l,clear.j.h.me)||1;clear.j.step(DT,{x:(l.x-clear.j.h.me.x)/d,z:(l.z-clear.j.h.me.z)/d,act:false});if(clear.j.offer()?.id==='trolley')break;}expect(clear.j.offer()?.id).toBe('trolley');
 });
 /* Where one of the crew once let go of theirs, wedged in behind the stack they had just stood in the bay. */
 it('a mover left with its handle against a full stack is walked clear and fetched home, and the bay can be filled',()=>{
  const s=SHIFTS[2],h=newHall(s),b=docksOf('bay',s)[4];h.stage='chairs';h.litter=[];h.chairs.slice(0,10).forEach(c=>{c.at='stack';});h.stacks=[{slot:b.id,items:h.chairs.slice(0,10).map(c=>({id:c.id,dx:0,dz:0}))}];h.me.x=-4;h.me.z=0;
  Object.assign(h.crew[0].cart,{x:6.61,z:.79,yaw:-1.93,tilt:0});const j=new ChairJob(h),r=j.rigs[1];expect(j.blocks(r,r.cart)).toBe('stack-'+b.id);
  let through='',fast=0,t=0;for(;t<60&&gap(r.cart,CARTS[0])>.6;t+=DT){const was={...r.cart};j.step(DT,{x:0,z:0,act:false});fast=Math.max(fast,gap(was,r.cart)/DT);for(const c of j.h.crew)for(const q of hallSolids(h,s))if((!c.push||q.id!=='trolley-'+(h.crew.indexOf(c)+1))&&!pedestrianClear(c,[q],.24))through||=q.id+' at '+t.toFixed(1);}
  expect(gap(r.cart,CARTS[0]),'home after '+t.toFixed(0)+' s').toBeLessThan(.6);expect(through).toBe('');expect(fast).toBeLessThan(1.8);
 },60000);
});

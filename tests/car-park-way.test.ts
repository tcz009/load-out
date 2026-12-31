import {describe,expect,it} from 'vitest';
import {HANDS,stepOnFoot,type OnFoot} from '../src/site-service/car-park-hands';
import {begin,crewAt,finish,solidsOf,toDo,type Order,type Park} from '../src/site-service/car-park';
import {CAGE_POSE,GATE_POSE,LIMITS,initialCarPark} from '../src/site-service/car-park-slice-plan';
import {carBoxes} from '../src/site-service/car-paths';
import {GATE,CARS} from '../src/site-service/car-park-data';
import {FootPointer,type Task} from '../src/site-service/car-park-way';
import {pedestrianClear,pedestrianSegmentClear,type PedestrianSolid} from '../src/render/pedestrian-nav';
/* Somebody who only ever walks straight at the yellow pointer: Terry with the kit
 * out and home again, and Lee at the barrier. They must never stand still for a
 * second before the job is under their hands. */
type Pt={x:number;z:number};
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z),DT=1/40,SECOND=40,CABIN={id:'cabin',x:7,z:2,halfX:1.5,halfZ:1.365};
const did=(s:Park,o:Order)=>{const r=begin(s,o);expect(r.refused).toBeNull();const f=finish(r.park,r.id!);expect(f.refused).toBeNull();return f.park;};
const box=(b:{id:string;x:number;z:number;hx:number;hz:number;yaw?:number}):PedestrianSolid=>({id:b.id,x:b.x,z:b.z,halfX:b.hx,halfZ:b.hz,yaw:b.yaw});
const people=(l:Pt[]):PedestrianSolid[]=>l.map((p,i)=>({id:'person-'+i,...p,halfX:.24,halfZ:.24})),dog=(p:Pt):PedestrianSolid=>({id:'the guard dog',...p,halfX:.2,halfZ:.46});
const world=(s:Park,others:PedestrianSolid[])=>[...solidsOf(s).filter(b=>b.y1>.1).map(box),...LIMITS.map((b,i)=>box({...b,id:'wall'+i})),CABIN,...others];
type Leg={task:string;t:number;stuck:boolean;at?:string};
/** One errand: walk until the button would come up. */
function walk(p:FootPointer,who:string,me:OnFoot,tasks:Task[],solids:PedestrianSolid[],load:number,legs:Leg[],straight:boolean):{me:OnFoot;task:Task|null}{
 const been:OnFoot[]=[],leg:Leg={task:tasks[0].id,t:0,stuck:false};legs.push(leg);
 for(;;){
  const under=tasks.find(t=>t.id.split(':')[0]===tasks[0].id.split(':')[0]&&gap(t.at,me)<HANDS.reach);if(under)return {me,task:under};
  const lead=p.look(DT,who,me,tasks,solids,load)!,aim=straight?tasks.reduce((a,b)=>gap(a.at,me)<=gap(b.at,me)?a:b).at:lead,d=gap(aim,me)||1;leg.t+=DT;been.push(me);const old=been[been.length-1-SECOND];
  if(old&&gap(old,me)<.1&&Math.abs(Math.sin((old.heading-me.heading)/2))<.03||leg.t>60){leg.stuck=true;leg.at=[me.x,me.z,aim.x,aim.z].map(n=>n.toFixed(2)).join();return {me,task:null};}
  me=stepOnFoot(me,{x:(aim.x-me.x)/d,z:(aim.z-me.z)/d},1,load?HANDS.laden:HANDS.walk,DT,(q,r)=>pedestrianSegmentClear(q,r,solids)||!pedestrianClear(q,solids)&&pedestrianSegmentClear(q,r,solids,.2));
 }
}
const foot=(p:Pt):OnFoot=>({...p,heading:0,speed:0,spin:0});
const cage=(id:string,spot:string):Task=>({id,label:id,at:crewAt('cage',spot,CAGE_POSE)!}),gate=(id:string,spot:string):Task=>({id,label:id,at:crewAt('gate',spot,GATE_POSE)!});
/** All of Terry's walking, from this spot and with the others stood here. */
function terry(from:Pt,others:PedestrianSolid[],straight:boolean,legs:Leg[]){
 let s=initialCarPark(),me=foot(from);const p=new FootPointer(),go=(tasks:Task[],load=0)=>{const r=walk(p,'site',me,tasks,world(s,others),load,legs,straight);const t=r.task??tasks[0];me=r.task?{...r.me,speed:0,spin:0}:foot(t.at);/* The button walks them the last of the way. */
  if(/cage|take|stow/.test(t.id))me=foot(t.at);return t;};
 go([cage('open-cage','latch')]);s=did(s,{do:'cage',on:true,crew:'site'});
 for(const [slot,kind,n] of [[3,'cone',4],[4,'bollard',1]] as const){go([cage('take-'+kind,'slot'+slot)]);s=did(s,{do:'take',from:'cage',slot,count:n,crew:'site'});for(let i=0;i<n;i++){const t=go(toDo(s).filter(m=>m.kind===kind).map(m=>({id:'place:'+m.id,label:'',at:m})),n-i),m=s.marks.find(m=>'place:'+m.id===t.id)!;s=did(s,{do:'place',at:{x:m.x,z:m.z,heading:0},crew:'site'});me=foot({x:m.x+(kind==='cone'?0:.42),z:m.z+(kind==='cone'?.55:0)});}}
 go([cage('close-cage','latch')]);
 for(const [slot,kind,n] of [[3,'cone',4],[4,'bollard',1]] as const){for(let i=0;i<n;i++){const t=go([...Object.values(s.ground).filter(q=>q.kind===kind).map(q=>({id:'collect:'+q.id,label:'',at:{x:q.x,z:q.z}})),...i?[cage('stow','slot'+slot)]:[]],i),id=t.id.split(':')[1];s=did(s,{do:'collect',item:id,crew:'site'});}go([cage('stow','slot'+slot)],n);s=did(s,{do:'stow',to:'cage',slot,crew:'site'});}
 go([cage('close-cage','latch')]);
}
/** Lee: out to the driver's window, over to the pin, back to the arm, and round again, with the car waiting and with the barrier down between. */
function lee(from:Pt,others:PedestrianSolid[],straight:boolean,legs:Leg[]){
 const kind='hatchback' as const,out={x:0,z:GATE.stopIn[1]+CARS[kind].nose,heading:Math.PI},car=carBoxes(kind,out).map((b,i)=>box({...b,id:'car'+i})),s=initialCarPark();
 for(const near of [true,false]){let me=foot(from);const p=new FootPointer(),solids=world(s,[...others,...near?car:[]]);for(const t of [...near?[{id:'check',label:'',at:crewAt('car','window',out)!}]:[],gate('release-in','catch'),gate('raise-in','arm'),gate('latch-out','catch'),gate('lower-out','arm')]){const r=walk(p,'gate',me,[t],solids,0,legs,straight);me=foot(t.at);if(!r.task)continue;}}
}
const TERRY=[{x:-6,z:5.8},{x:-6.3,z:6.4},{x:-8.4,z:.5},{x:9.5,z:3},{x:0,z:-6}],LEE=[{x:-2.8,z:.75},{x:2.29,z:.65},{x:-2.4,z:-1.2},{x:3,z:-2},{x:-5,z:2}],DOGS=[{x:-4.9,z:-.1},{x:-4.9,z:7.4},{x:-3.6,z:2}];
const all=(straight:boolean)=>{const legs:Leg[]=[];for(const d of DOGS){for(const f of TERRY)terry(f,[...people([{x:-2.8,z:.75}]),dog(d)],straight,legs);for(const f of LEE)lee(f,[...people([{x:-6.3,z:6.4}]),dog(d)],straight,legs);}return legs;};
describe('Car Park Open: the yellow pointer leads along a way that can be walked',()=>{
 it('with the kit out, the kit in and the barrier, empty handed and carrying',()=>{const legs=all(false),stuck=legs.filter(l=>l.stuck);console.log('car park: '+legs.length+' legs, '+stuck.length+' stopped, longest '+Math.max(...legs.map(l=>l.t)).toFixed(1)+' s');expect(stuck).toEqual([]);},120000);
 it('the old pointer, straight at the thing, does not',()=>{const legs=all(true),stuck=legs.filter(l=>l.stuck);console.log('car park, straight: '+stuck.length+' of '+legs.length+' stopped');expect(stuck.length).toBeGreaterThan(5);},120000);
 it('the short end of the arm is as solid as the long one, until it is up',()=>{const s=initialCarPark(),at={x:-2.5,z:.15},on=(through:number,p=s)=>pedestrianClear(at,solidsOf(p,through).filter(b=>b.y1>.1).map(box));expect(on(0)).toBe(false);for(const t of [crewAt('gate','arm',GATE_POSE)!,crewAt('gate','catch',GATE_POSE)!])expect(pedestrianClear(t,solidsOf(s).filter(b=>b.y1>.1).map(box))).toBe(true);});
});

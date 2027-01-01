import {expect} from 'vitest';
import {overlaps,penetration,type ForkInput} from '../src/plant/forklift-motion';
import {footprint} from '../src/plant/banksman';
import {axle} from '../src/plant/forklift-motion';
import {FIXED,LORRY_WALLS,PERSON,PICKED,cartShapes,palletShape,vanShape,type Shape} from '../src/site-service/restock-crew';
import {RestockAssist,RestockYard,type RestockTask} from '../src/site-service/restock-yard';
import {END_ON,LOW_LIFT} from '../src/site-service/restock-plan';
/** For the Fizzy Pop Run's tests: the whole job with nobody touching it: the crew's own driving, their own
 * walking, and every step looked at. */
export type Frame={t:number;dt:number;yard:RestockYard;phase:string;/** the crew's driver starts from scratch */fresh?:()=>void};
export const DT=1/60;
export function play(look:(f:Frame)=>void,drive?:(f:Frame,own:ForkInput)=>ForkInput,limit=420,/** the crew could not find a way: what the player does about it */back?:(f:Frame)=>void){
 const yard=new RestockYard();let auto=new RestockAssist();const c=yard.crew,times:Record<string,number>={},waits:number[]=[];let phase='opening',t=0,next=0,brought=0,ready=-1,wait=0,atBar=false;const frame:Frame={t:0,dt:DT,yard,phase,fresh:()=>{auto=new RestockAssist();}};c.call();
 const at=(k:string)=>{times[k]??=t;};
 while(phase!=='complete'){
  t+=DT;if(t>limit)throw Error('Still in '+phase+' '+next+' after '+limit+' s, people '+c.mates.map(m=>m.id+' '+m.x.toFixed(2)+','+m.z.toFixed(2)+' held '+m.held.toFixed(1)).join(' ')+' machine '+JSON.stringify(yard.motion.pose)+' lost '+auto.lost);
  const task:RestockTask=phase==='pickup'?'pickup':phase==='carry'?'carry':phase==='clear'?'clear':'wait',driving=['stage','pickup','carry','clear'].includes(phase)||phase==='store'&&next<3;
  frame.t=t;frame.phase=phase;const own=driving?auto.next(DT,yard,task):null;if(auto.lost&&back){back(frame);auto=new RestockAssist();}const r=yard.step(own&&drive?drive(frame,own):own,DT);
  if(r?.event==='pickup'&&phase==='pickup')phase='carry';
  if(r?.event==='drop'&&phase==='carry')phase=yard.onBay()?'clear':'pickup';
  if(phase==='carry'&&yard.liftClear){if(next<3&&brought===next){brought=next+1;c.bring(brought);}if(next===3)c.closeUp();}
  if(phase==='clear'&&yard.cargo&&!yard.motion.carrying){const e=yard.motion.entry(yard.cargo),p=yard.motion.pose;if(e.inserted<-.2&&Math.hypot(p.x-yard.cargo.x,p.z-yard.cargo.z)>3.45&&Math.abs(p.speed)<1e-4){yard.hand();phase='store';at('cleared '+next);}}
  for(const e of c.events.splice(0)){at(e.do+(e.k<0?'':' '+e.k));if(e.do==='open'){c.bring(0);phase='stage';}if(e.do==='staged'){ready=e.k;expect(yard.crew.pallets[e.k].y).toBeCloseTo(LOW_LIFT,3);}if(e.do==='stored'){next=e.k+1;phase=next<4?'stage':'closing';}if(e.do==='left')phase='bar';if(e.do==='bar')atBar=true;}
  if(phase==='bar'&&atBar)phase='complete';
  if(phase==='stage'&&ready===next){yard.offer(next);phase='pickup';at('offered '+next);if(next)waits.push(wait);wait=0;}
  if(phase==='stage'||phase==='store')wait+=DT;
  if(phase==='closing'&&times.aboard)c.leave();
  (frame as any).auto=auto;look(frame);
 }
 return {times,waits,yard,t};
}
const people=(y:RestockYard)=>y.crew.people.filter(m=>!m.cab);
/** Everything there is just now, by who it belongs to. */
export function shapes(y:RestockYard):Shape[]{
 const c=y.crew,out:Shape[]=[...FIXED,...people(y).map(bodyShape),...c.carts.flatMap(cartShapes),...c.pallets.map(palletShape),vanShape(c.van.x)];if(c.lorry.here)out.push(...LORRY_WALLS);return out;
}
const fits=(a:Shape,b:Shape)=>a.id.startsWith('pallet truck')&&b.id.startsWith('pallet truck')||a.id.startsWith('lorry')&&b.id.startsWith('lorry')||a.id.startsWith('pallet truck forks')&&/^pallet \d/.test(b.id);
export const deep=(a:Shape,b:Shape)=>Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0)>.03&&overlaps(a,b)?penetration(a,b):0;


type Body={id:string;x:number;y:number;z:number;yaw:number;cab:boolean};
type Seen={t:number;phase:string;people:readonly Body[];all:readonly Shape[]};
/** Looks at every step of a job, whoever moves the people in it, and says what is wrong. */
export class Eyes{
 readonly through=new Map<string,string>();readonly jumps:string[]=[];readonly top={walk:0,turn:0,rise:0};private last:readonly Body[]=[];
 look(s:Seen){
  for(let i=0;i<s.all.length;i++)for(let j=i+1;j<s.all.length;j++){const a=s.all[i],b=s.all[j];if(fits(a,b)||fits(b,a))continue;const d=deep(a,b),k=a.id+' in '+b.id;if(d>.012&&!this.through.has(k))this.through.set(k,s.t.toFixed(1)+' s '+s.phase+' '+d.toFixed(3)+' m at '+a.x.toFixed(2)+','+a.z.toFixed(2));}
  for(const m of s.people){const w=this.last.find(o=>o.id===m.id);if(!w||w.cab||m.cab)continue;const v=Math.hypot(m.x-w.x,m.z-w.z)/DT,up=Math.abs(m.y-w.y)/DT,d=m.yaw-w.yaw,turn=Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))/DT;
   this.top.walk=Math.max(this.top.walk,v);this.top.turn=Math.max(this.top.turn,turn);this.top.rise=Math.max(this.top.rise,up);if((v>1.75||up>1.3||turn>2.7)&&this.jumps.length<12)this.jumps.push(s.t.toFixed(2)+' s '+s.phase+' '+m.id+' '+v.toFixed(2)+' m/s, up '+up.toFixed(2)+', turning '+turn.toFixed(2)+' at '+m.x.toFixed(2)+','+m.z.toFixed(2));}
  this.last=s.people.map(m=>({...m}));
 }
 get wrong(){return [...this.through].map(([k,v])=>k+': '+v);}
}
export const bodyShape=(m:Body):Shape=>({id:m.id,x:m.x,z:m.z,hx:PERSON*.71,hz:PERSON*.71,yaw:m.yaw,y0:m.y,y1:m.y+1.75});
export const seen=(f:Frame):Seen=>({t:f.t,phase:f.phase,people:f.yard.crew.people,all:shapes(f.yard)});
/** What the machine itself touches. It has its own way of stopping at the lorry. */
export function machineTouches(f:Frame,room=0):string[]{
 const m=f.yard.motion,body=footprint(axle(m.pose),m.pose.heading,m.carrying?END_ON:null,PICKED,room);
 return shapes(f.yard).filter(s=>!(f.yard.cargo&&s.id==='pallet '+(f.yard.index+1))&&s.y0<2.2&&!s.id.startsWith('lorry')&&body.some(r=>overlaps(r,s))).map(s=>s.id);
}

import {expect} from 'vitest';
import {pedestrianClear,pedestrianSegmentClear} from '../../src/render/pedestrian-nav';
import {BATCHES,CHANGES,IN_SEGMENTS,OUT_SEGMENTS,SEGMENTS,crossingFor,exteriorStep,initialExterior,type Action,type ExteriorState} from '../../src/stadium-exterior/exterior-plan';
import {ExteriorSim} from '../../src/stadium-exterior/exterior-sim';
type Box={x:number;z:number;halfX:number;halfZ:number;yaw?:number};
const axes=(b:Box)=>{const c=Math.cos(b.yaw??0),s=Math.sin(b.yaw??0);return [[c,-s],[s,c]];};
/** Separating-axis overlap of two oriented floor boxes. */
export const overlap=(a:Box,b:Box)=>[...axes(a),...axes(b)].every(([x,z])=>{const reach=(q:Box)=>{const [u,w]=axes(q);return q.halfX*Math.abs(u[0]*x+u[1]*z)+q.halfZ*Math.abs(w[0]*x+w[1]*z);};return Math.abs((a.x-b.x)*x+(a.z-b.z)*z)<reach(a)+reach(b)-.01;});
/** Play one action at normal speed and check every tick of the visible world. */
export class Play{
 s:ExteriorState=initialExterior();sim=new ExteriorSim(this.s);seconds=0;faults=new Map<string,number>();seen=new Set<string>();
 note(k:string){this.faults.set(k,(this.faults.get(k)??0)+1);}
 act(a:Action){const r=exteriorStep(this.s,a);expect(r.issue).toBeUndefined();this.s=r.state;this.sim.apply(a,this.s);this.drain();}
 people(){return [this.sim.banksman,this.sim.fan,this.sim.courier,...this.sim.crew,...this.sim.guests];}
 snap(){const s=this.sim;return {people:new Map(this.people().map(p=>[p.id,{...p}])),racks:new Map([...s.racks].map(([k,r])=>[k,{...r}])),panels:s.panels.map(p=>({...p})),truck:{...s.truck},forks:{yard:{...s.forks.yard},bay:{...s.forks.bay}}};}
 drain(limit=240){const s=this.sim;let old=this.snap(),n=0;
  for(;s.busy;n++){if(n>limit*60)throw new Error('Motion never finished: '+s.activity);s.tick();const now=this.snap();this.check(old,now);old=now;}
  this.seconds+=n/60;}
 check(a:ReturnType<Play['snap']>,b:ReturnType<Play['snap']>){
  const far=(k:string,p:{x:number;y?:number;z:number},q:{x:number;y?:number;z:number},max:number)=>{if(Math.hypot(p.x-q.x,(p.y??0)-(q.y??0),p.z-q.z)>max)this.note('jump '+k);};
  far('truck',a.truck,b.truck,.16);for(const k of ['yard','bay'] as const)far('fork '+k,a.forks[k],b.forks[k],.08);
  for(const [k,r] of b.racks)far('rack '+k,a.racks.get(k)!,r,.17);b.panels.forEach((p,i)=>far('panel',a.panels[i],p,.22));
  const solids=this.sim.solids(),v=this.sim.vehicleSolids();
  for(const [id,p] of b.people){const q=a.people.get(id)!;if(!p.visible)continue;this.seen.add(id);if(q.visible)far('person '+id,q,p,.09);
   if(p.y>0||q.y>0||!q.visible)continue;
   const still=p.x===q.x&&p.z===q.z;
   if(!pedestrianClear(p,still?v:solids,.2))this.note(id+' inside '+solids.filter(x=>!pedestrianClear(p,[x],.2)).map(x=>x.id)+' / '+this.sim.activity);
   if(!still&&!pedestrianSegmentClear(q,p,solids,.2))this.note('crossed solid '+id);
  }
  const parked=a.truck.s===b.truck.s&&(['yard','bay'] as const).every(k=>a.forks[k].x===b.forks[k].x&&a.forks[k].z===b.forks[k].z&&a.forks[k].yaw===b.forks[k].yaw);if(parked)return;
  const fixed=solids.filter(x=>!v.some(y=>y.id===x.id)),truck=v.find(x=>x.id==='truck')!;
  if(fixed.some(x=>overlap(truck,x)))this.note('truck hit '+fixed.filter(x=>overlap(truck,x)).map(x=>x.id));
  for(const k of ['yard','bay'] as const){const f=b.forks[k],body:Box={x:f.x-Math.sin(f.yaw)*.02,z:f.z-Math.cos(f.yaw)*.02,halfX:.64,halfZ:1.42,yaw:f.yaw};
   const moving=Math.abs(b.truck.s-a.truck.s)>1e-6;for(const x of fixed)if(overlap(body,x))this.note('fork body hit '+x.id);
   if(overlap(body,truck))this.note('fork body in truck');if(moving&&v.filter(x=>x.id.endsWith(k)).some(x=>overlap(x,truck)))this.note('fork reached into moving truck');
   if(f.rack){const load=v.find(x=>x.id==='forked-'+k)!;for(const x of fixed)if(overlap(load,x))this.note('load hit '+x.id);}
  }
 }
 deliver(b:typeof BATCHES[number]){this.act({type:'spot'});expect(this.sim.banksman).toMatchObject({visible:true,signal:1});this.act({type:'load',batch:b,bay:b});this.act({type:'travel',batch:b,bay:b});if(this.s.transport==='crossing')this.act({type:'hold'});this.act({type:'spot'});this.act({type:'deliver',batch:b,bay:b});}
 clean(){expect([...this.faults]).toEqual([]);expect(this.sim).toMatchObject({violations:0,stalls:0});}
}
export const assistIn=(p:Play)=>{p.deliver('01');p.deliver('02');while(p.s.phase==='delivery')p.act({type:'assist'});};
/** Resume directly at a phase, exactly as a saved shift does. */
export const resume=(until:(s:ExteriorState)=>boolean)=>{
 let s=initialExterior();const go=(a:Action)=>{if(until(s))return;const r=exteriorStep(s,a);if(r.issue)throw new Error(r.issue);s=r.state;};
 for(const b of BATCHES){go({type:'spot'});go({type:'load',batch:b,bay:b});go({type:'travel',batch:b,bay:b});if(crossingFor(b))go({type:'hold'});go({type:'spot'});go({type:'deliver',batch:b,bay:b});}
 for(const p of IN_SEGMENTS)go({type:'fit',id:p.id,count:p.count,turn:p.turn});go({type:'advance'});
 for(const p of CHANGES){go({type:'remove',id:p.id});const q=SEGMENTS.find(q=>q.replacement&&q.zone===p.zone)!;go({type:'fit',id:q.id,count:q.count,turn:q.turn});}
 go({type:'advance'});for(const p of OUT_SEGMENTS)go({type:'remove',id:p.id});
 const play=new Play();play.s=s;play.sim=new ExteriorSim(s);return play;
};

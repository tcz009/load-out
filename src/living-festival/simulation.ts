import {initialGuest,isGuestKind,guestPriority,guestMood,advanceGuestNeeds,arriveGuest,serviceGuest,type GuestExperience} from './guest-experience';
import {SHOW_CONTROL_CORE,WELFARE_NIA} from './crew-roster';
import {newManager,advanceManager,activeJob,assignManager,playedManagerJob,finishManagerJob,type ManagerState,type ManagerCommand,type ManagerJob} from './manager';
/** Game-only autonomous people. No real-world crowd or security planning. */
import {CREATIVE_BY_ID,itemFootprint,itemQuantity,partsFor,type CreativeDraft} from '../venues/creative-plan';
import {seedVenue} from '../venues/venue-plan';
import {cleaningKitItem} from '../festival/cleaning-kit';
import {chooseCleaning,faceWork,finishCleaning,dropNear,makeWay,parkVips,stepVips,SWEEP_TICKS,type CleanStep,type VipState} from './festival-life';
import {dropLitter,newLitter,LITTER_KINDS,type LitterLedger} from './litter';
import {entranceArticulates,type GatePulse} from '../festival/entrance-motion';
export const STEP_SECONDS=.25, MAX_TICKS=1200;
export type Cell={x:number;z:number};
type GateDirection='in'|'out';
type GatePass={gateId:string;direction:GateDirection;start:number;from:Cell;to:Cell};
export type LivingGate=GatePulse&{id:string;assetId:string;x:number;z:number;yaw:number;outside:Cell;inside:Cell;activePerson?:string};
export type AdmissionState={enabled:boolean;gates:LivingGate[]};
export const ENTRANCE_CLOSE_TICK=780, GATE_PASS_TICKS=12;
export type Destination={kind:'show'|'food'|'rest'|'patrol'|'entry'|'welfare'|'cleanup'|'waste'|'facilities'|'ride';label:string;cell:Cell;/** The middle of the item itself, for facing it. */at?:Cell};
export type Person={id:string;name:string;role:string;kind:'crew'|'guest';x:number;z:number;heading:number;task:string;target:string;visits:number;cell:Cell;path:Cell[];dwell:number;progress:number;/** What they came for, so they turn to it. */face?:Cell;blockedTicks:number;managerJob?:string;managerReached?:boolean;admitted?:boolean;departed?:boolean;withdrawn?:boolean;gateIntent?:{id:string;direction:GateDirection};gatePass?:GatePass;guestExperience?:GuestExperience;experienceDestination?:Destination['kind'];clean?:CleanStep;/** Moving over for a cleaner without giving up what they were doing. */aside?:true;/** Stepping off the kerb beside a car, before joining the walkable grid. */kerb?:Cell&{start:number}};
export type CleaningLitter={x:number;z:number;round:'clean-sweep'|'clean-final';cleared:boolean};
export type CleaningState={bins:number;skips:number;carts:number;litter:CleaningLitter[]};
export type LivingState={ticks:number;people:Person[];destinations:Destination[];signature:string;seed:number;blocked:Set<string>;width:number;length:number;manager?:ManagerState;cleaning?:CleaningState;admission?:AdmissionState;experience?:{patrolRounds:number;stageChecks:number};litter?:LitterLedger;vip?:VipState;/** The finished festival keeps living for as long as it is watched. */endless?:true;/** Where a packed crowd that never moves lets things fall behind it. */crowdEdge?:Cell[];/** Height of matting or trackway underfoot, for drawing only. */floor?:(x:number,z:number)=>number};
const key=(p:Cell)=>p.x+','+p.z;
export const cellKey=key;
const gap=(a:Cell,b:Cell)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z);
export const neighbours=(p:Cell)=>[{x:p.x+1,z:p.z},{x:p.x-1,z:p.z},{x:p.x,z:p.z+1},{x:p.x,z:p.z-1}];
const valid=(s:LivingState,p:Cell)=>Math.abs(p.x)<=s.width&&Math.abs(p.z)<=s.length&&!s.blocked.has(key(p));
export const spare=valid;
export const random=(n:number)=>{n=Math.imul(n^n>>>16,0x45d9f3b);n=Math.imul(n^n>>>16,0x45d9f3b);return (n^n>>>16)>>>0;};
function nearest(s:LivingState,p:Cell,excluded=new Set<string>()):Cell|undefined{
 const available=(p:Cell)=>valid(s,p)&&!excluded.has(key(p));
 const c={x:Math.max(-s.width,Math.min(s.width,Math.round(p.x))),z:Math.max(-s.length,Math.min(s.length,Math.round(p.z)))};
 if(available(c))return c;
 for(let r=1;r<=Math.max(s.width,s.length)*2;r++)for(let x=-r;x<=r;x++){const z=r-Math.abs(x);for(const dz of z?[z,-z]:[0]){const t={x:c.x+x,z:c.z+dz};if(available(t))return t;}}
}
export function route(s:LivingState,from:Cell,to:Cell,occupied=new Set<string>()):Cell[]|undefined{
 if(!valid(s,from)||!valid(s,to)||occupied.has(key(to)))return;
 const queue=[from],seen=new Map<string,Cell|null>([[key(from),null]]);
 for(let i=0;i<queue.length;i++){
  const p=queue[i];if(key(p)===key(to)){const path:Cell[]=[];let c:Cell|null=p;while(c&&key(c)!==key(from)){path.push(c);c=seen.get(key(c))??null;}return path.reverse();}
  for(const n of neighbours(p))if(valid(s,n)&&!occupied.has(key(n))&&!seen.has(key(n))){seen.set(key(n),p);queue.push(n);}
 }
}
/** Steps to every place that can be walked to from here, round fences and barriers. */
export function walkFrom(s:LivingState,from:Cell,occupied:ReadonlySet<string>){
 const queue=[from],steps=new Map([[key(from),0]]);
 for(let i=0;i<queue.length;i++){const p=queue[i],n=steps.get(key(p))!+1;for(const c of neighbours(p)){const k=key(c);if(!steps.has(k)&&!occupied.has(k)&&valid(s,c)){steps.set(k,n);queue.push(c);}}}
 return steps;
}
export const livingSignature=(d:CreativeDraft)=>JSON.stringify([d.projectId,d.seed,d.family,d.items.map(i=>[i.key,i.assetId,i.x,i.z,i.angle,i.height,i.quantity??null])]);
export function createLiving(d:CreativeDraft,managerMode=false,admissionMode=true,experienceMode=false):LivingState|undefined{
 if(d.family!=='park'||!d.practice)return;
 const spec=seedVenue(d.seed,d.family),s:LivingState={ticks:0,people:[],destinations:[],signature:livingSignature(d),seed:d.seed,blocked:new Set(),width:Math.floor(spec.width/2)-2,length:Math.floor(spec.length/2)-2};
 if(experienceMode)s.experience={patrolRounds:0,stageChecks:0};
 // Grid cells are deliberately simplified virtual walkable locations.
 for(const i of d.items){
  const a=CREATIVE_BY_ID[i.assetId];if(!a||a.overlay||i.height>1||/floor|cable_ramp|trackway|terram/.test(i.assetId))continue;
  const [w,l]=itemFootprint(i),rad=i.angle*Math.PI/180,c=Math.cos(rad),sin=Math.sin(rad),r=Math.ceil(Math.hypot(w,l)/2+1);
  for(let x=Math.max(-s.width,Math.floor(i.x)-r);x<=Math.min(s.width,Math.ceil(i.x)+r);x++)for(let z=Math.max(-s.length,Math.floor(i.z)-r);z<=Math.min(s.length,Math.ceil(i.z)+r);z++){
   const dx=x-i.x,dz=z-i.z;if(Math.abs(dx*c-dz*sin)<=w/2+.35&&Math.abs(dx*sin+dz*c)<=l/2+.35)s.blocked.add(key({x,z}));
  }
 }
 const add=(kind:Destination['kind'],label:string,p:Cell,at?:Cell)=>{const cell=nearest(s,p);if(cell&&!s.destinations.some(v=>v.kind===kind&&key(v.cell)===key(cell)))s.destinations.push({kind,label,cell,...(at?{at}:{})});};
 for(const i of d.items){
  const a=CREATIVE_BY_ID[i.assetId];if(!a)continue;const [w,l]=itemFootprint(i),rad=i.angle*Math.PI/180;
  const at=experienceMode?{x:i.x,z:i.z}:undefined,front={x:i.x+Math.sin(rad)*(l/2+2.5),z:i.z+Math.cos(rad)*(l/2+2.5)};
  if(a.tags.includes('stage')){
   // The crowd watches from its own side of the barrier; the pit in front of the stage stays clear.
   let reach=l/2+2.5;
   if(experienceMode){const rows=d.items.filter(b=>CREATIVE_BY_ID[b.assetId]?.tags.includes('barrier')).map(b=>{const dx=b.x-i.x,dz=b.z-i.z;return {ahead:dx*Math.sin(rad)+dz*Math.cos(rad),side:Math.abs(dx*Math.cos(rad)-dz*Math.sin(rad)),half:itemFootprint(b)};}).filter(b=>b.ahead>l/2&&b.ahead<=22&&b.side<=b.half[0]/2).sort((x,y)=>x.ahead-y.ahead);if(rows[0])reach=rows[0].ahead+rows[0].half[1]/2+2.5;}
   add('show',a.name,{x:i.x+Math.sin(rad)*reach,z:i.z+Math.cos(rad)*reach},at);
  }
  if(/burger-van|chips-trailer|food-stall|bar-counter|bar-trailer|coffee/.test(i.assetId))add('food',a.name,front,at);
  if(/medical-tent/.test(i.assetId))add('welfare',a.name,front);
  if(experienceMode){
   if(/seating|set-seats/.test(i.assetId))add('rest',a.name,front);
   if(/^welfare-(portable-wc|access-wc|toilet-trailer|urinal-pod)$/.test(i.assetId))add('facilities',a.name,front);
   if(/^fair-(ferris-wheel|dodgems)$/.test(i.assetId))add('ride',a.name,front);
  }else if(/welfare-|seating|set-seats/.test(i.assetId))add('rest',a.name,front);
  const cleaning=cleaningKitItem(i.assetId);if(cleaning&&cleaning.kind!=='cart')add('waste',a.name,front,at);
  if(/entry-|security-cabin/.test(i.assetId))add('entry',a.name,{x:i.x+Math.cos(rad)*(w/2+2),z:i.z-Math.sin(rad)*(w/2+2)});
 }
 const show=s.destinations.find(p=>p.kind==='show');if(!show)return;
 if(admissionMode){
  const gates:LivingGate[]=[],reserved=new Set<string>();
  for(const item of d.items)for(const [ordinal,p] of partsFor(item).entries()){
   if(!entranceArticulates(p.id))continue;const yaw=p.rotation?.[1]??0,c=Math.cos(yaw),sin=Math.sin(yaw),offset=p.id==='entry-lineup-gate'?.17:-.17;
   const side=(z:number)=>({x:p.p[0]+c*offset+sin*z,z:p.p[2]-sin*offset+c*z});
   const outside=nearest(s,side(2.25),reserved);if(!outside)continue;reserved.add(key(outside));
   const inside=nearest(s,side(-2.25),reserved);if(!inside){reserved.delete(key(outside));continue;}reserved.add(key(inside));
   gates.push({id:item.key+':'+ordinal,assetId:p.id,x:p.p[0],z:p.p[2],yaw,outside,inside,passes:0,lastPassTick:-99,direction:'in'});
  }
  if(gates.length)s.admission={enabled:!managerMode,gates};
 }
 const waste=s.destinations.find(p=>p.kind==='waste');
 if(waste){
  add('cleanup','Audience litter sweep',{x:show.cell.x-4,z:show.cell.z+4});
  const count=(kind:'bin'|'skip'|'cart')=>d.items.filter(i=>cleaningKitItem(i.assetId)?.kind===kind).reduce((n,i)=>n+itemQuantity(i),0);
  const cleaning:CleaningState={bins:count('bin'),skips:count('skip'),carts:count('cart'),litter:[]};
  const used=new Set<string>();const sweep=s.destinations.find(v=>v.kind==='cleanup')!;
  for(const [round,location] of [['clean-sweep',sweep],['clean-final',waste]] as const){
   for(const [dx,dz] of [[-1,-1],[1,0],[-1,1],[1,2]]){
    const spot=nearest(s,{x:location.cell.x+dx,z:location.cell.z+dz},used);if(!spot)continue;used.add(key(spot));cleaning.litter.push({...spot,round,cleared:false});
   }
  }
  if(cleaning.litter.length)s.cleaning=cleaning;
  // What set-up left behind. From here on guests add to it and cleaners take it away.
  if(experienceMode){s.litter=newLitter();for(const [i,p] of cleaning.litter.entries())dropLitter(s.litter,LITTER_KINDS[i%LITTER_KINDS.length],p.x,p.z,i*1.42);cleaning.litter=[];}
 }
 // Generic fictional rounds, near the installed show rather than a real venue plan.
 add('patrol','Site round A',{x:show.cell.x-5,z:show.cell.z+5});
 add('patrol','Site round B',{x:show.cell.x+5,z:show.cell.z+5});
 add('patrol','Site round C',{x:show.cell.x,z:show.cell.z+10});
 const spawn=s.destinations.find(p=>p.kind==='entry')?.cell??nearest(s,{x:show.cell.x,z:show.cell.z+9})??show.cell;
 const cast:string[][]=SHOW_CONTROL_CORE.map(p=>[p.name,p.role]);
 if(managerMode){cast.push(['Ravi','Sound chief'],[WELFARE_NIA.name,WELFARE_NIA.role]);s.manager=newManager(s.destinations.some(d=>d.kind==='entry'),s.destinations.some(d=>d.kind==='welfare'),!!s.cleaning,!!s.admission);}
 if(s.cleaning)cast.push(['Alex','Cleaning lead'],['Jo','Cleaning attendant']);
 for(let i=0;i<cast.length+12;i++){
  const origin=i>=cast.length&&s.admission?s.admission.gates[0].outside:spawn;const cell=nearest(s,{x:origin.x+(i%4-1.5)*2,z:origin.z+Math.floor(i/4)*2},new Set(s.people.map(p=>key(p.cell))));if(!cell)continue;
  const [name,role]=cast[i]??['Guest '+(i-cast.length+1),'Visitor'];s.people.push({id:'person-'+i,name,role,kind:i<cast.length?'crew':'guest',x:cell.x,z:cell.z,heading:0,task:'Ready for show',target:'',visits:0,cell,path:[],dwell:0,progress:0,blockedTicks:0,...(experienceMode&&i>=cast.length?{guestExperience:initialGuest(s.seed+i)}:{})});
 }
 if(experienceMode)s.vip=parkVips(s,spec.width,spec.length,show.cell);
 return s;
}
const outsidePeople=(s:LivingState,p?:Person)=>(s.vip?.people.length?[...s.people,...s.vip.people]:s.people).filter(o=>o!==p&&!o.departed&&!o.withdrawn);
export const reservedCells=(s:LivingState,p?:Person)=>new Set(outsidePeople(s,p).flatMap(o=>[key(o.cell),...(o.progress>0&&o.path.length?[key(o.path[0])]:[]),...(o.gatePass?[key(o.gatePass.to)]:[])]));
export function admissionCounts(s:LivingState){const visitors=s.people.filter(p=>p.kind==='guest');return {total:visitors.length,waiting:visitors.filter(p=>!p.admitted).length,inside:visitors.filter(p=>p.admitted&&!p.departed).length,exited:visitors.filter(p=>p.departed).length};}
function chooseGate(s:LivingState,p:Person){
 const admission=s.admission;if(!admission||p.kind!=='guest')return false;
 const closing=s.ticks>=ENTRANCE_CLOSE_TICK;
 if(p.departed){p.task='Checked out · left event';return true;}
 if(p.admitted&&!closing)return false;
 if(!admission.enabled||(!p.admitted&&closing)){p.task=closing?'Admission preview closed':'Waiting for the gate to open';if(closing&&!p.admitted)p.withdrawn=true;p.target='';p.dwell=4;return true;}
 const direction:GateDirection=p.admitted?'out':'in',end=(g:LivingGate)=>direction==='in'?g.outside:g.inside;
 const busy=reservedCells(s,p);for(const other of outsidePeople(s,p))if(other.path.length)busy.add(key(other.path.at(-1)!));
 const gates=[...admission.gates].sort((a,b)=>gap(p.cell,end(a))-gap(p.cell,end(b))||a.id.localeCompare(b.id));
 for(const g of gates){const to=end(g),path=route(s,p.cell,to,busy);if(path===undefined)continue;
  p.path=path;p.gateIntent={id:g.id,direction};p.target=g.assetId==='entry-turnstile'?'Turnstile check point':'Line-up gate check point';p.task=direction==='in'?'Walking to the way in':'Walking to the way out';p.progress=0;p.dwell=path.length?0:1;return true;}
 // Approach a nearby game waiting cell even when another visitor owns
 // the exact entrance cell. This keeps the next visitor close to the lane,
 // rather than reserving a gate for the entire cross-site walk.
 const gateEnds=new Set(admission.gates.flatMap(g=>[key(g.outside),key(g.inside)]));
 for(const g of gates){const at=end(g),slots=neighbours(at).flatMap(neighbours).concat(neighbours(at)).filter(c=>valid(s,c)&&!gateEnds.has(key(c))&&!busy.has(key(c))).sort((a,b)=>gap(p.cell,a)-gap(p.cell,b));
  for(const slot of slots){if(key(slot)===key(p.cell)){p.task='Waiting near the gate';p.dwell=3;return true;}
   const path=route(s,p.cell,slot,busy);if(!path?.length)continue;p.path=path;p.progress=0;p.target='Entrance waiting point';p.task='Coming up to the gate';p.dwell=0;return true;}
 }
 p.task='Waiting for a gate';p.target='';p.dwell=3;return true;
}
function startGatePass(s:LivingState,p:Person){
 const intent=p.gateIntent,g=s.admission?.gates.find(g=>g.id===intent?.id);if(!g||!intent)return false;
 const from=intent.direction==='in'?g.outside:g.inside,to=intent.direction==='in'?g.inside:g.outside;
 if(key(p.cell)!==key(from)){p.gateIntent=undefined;return false;}if(intent.direction==='in'&&s.ticks>=ENTRANCE_CLOSE_TICK){p.gateIntent=undefined;p.withdrawn=true;p.task='Admission preview closed';return true;}
 if(g.activePerson||reservedCells(s,p).has(key(to))){p.dwell=2;p.task='Waiting for the gate';return true;}
 g.activePerson=p.id;g.passes++;g.lastPassTick=s.ticks;g.direction=intent.direction;
 p.gatePass={gateId:g.id,direction:intent.direction,start:s.ticks,from,to};p.gateIntent=undefined;p.task=intent.direction==='in'?'Checking in through gate':'Checking out through gate';p.dwell=0;return true;
}
function advanceGatePass(s:LivingState,p:Person){
 const pass=p.gatePass,g=s.admission?.gates.find(g=>g.id===pass?.gateId);if(!pass||!g)return false;
 // Interpolate from one reserved virtual cell to the other via the actual
 // model's lane centre; no crowd capacity or real operational assumptions.
 const t=Math.min(1,(s.ticks-pass.start)/GATE_PASS_TICKS),c=Math.cos(g.yaw),sin=Math.sin(g.yaw),offset=g.assetId==='entry-lineup-gate'?.17:-.17,dir=pass.direction==='in'?1:-1;
 const centre=(z:number)=>({x:g.x+c*offset+sin*z,z:g.z-sin*offset+c*z});
 const points=[pass.from,centre(1.2*dir),centre(-1.2*dir),pass.to],scaled=t*3,idx=Math.min(2,Math.floor(scaled)),f=scaled-idx,a=points[idx],b=points[idx+1];
 p.x=a.x+(b.x-a.x)*f;p.z=a.z+(b.z-a.z)*f;p.heading=Math.atan2(b.x-a.x,b.z-a.z);
 if(t===1){p.cell=pass.to;p.x=pass.to.x;p.z=pass.to.z;p.gatePass=undefined;g.activePerson=undefined;p.visits++;p.dwell=2;if(pass.direction==='in'){p.admitted=true;p.task='Admitted to the event';}else{p.departed=true;p.task='Checked out · left event';}}
 return true;
}
/** A cleaning call is only finished by emptying a sack, unless the site is already clean. */
const litterLeft=(s:LivingState,p:Person)=>!!s.litter&&p.role==='Cleaning lead'&&s.litter.items.some(i=>i.state==='ground'||i.by===p.id);
const turnTo=(p:Person)=>{if(p.face)p.heading=Math.atan2(p.face.x-p.cell.x,p.face.z-p.cell.z);};
function choose(s:LivingState,p:Person,job?:ManagerJob){
 p.gateIntent=undefined;if(chooseGate(s,p)){if(p.guestExperience)p.guestExperience.activity=undefined;return;}
 if(p.guestExperience){
  const guest=p.guestExperience;
  const busy=reservedCells(s,p);
  const booked=new Set(outsidePeople(s,p).map(o=>key(o.path.at(-1)??o.gatePass?.to??o.cell)));
  const destinationId=(d:Destination)=>d.kind+':'+key(d.cell);
  const load=(d:Destination)=>outsidePeople(s,p).filter(o=>o.guestExperience?.activity?.destination===destinationId(d)).length;
  const candidates=s.destinations.filter(d=>isGuestKind(d.kind)).sort((a,b)=>{
   if(!isGuestKind(a.kind)||!isGuestKind(b.kind))return 0;
   return (guestPriority(guest,b.kind)-load(b)*8-gap(p.cell,b.cell)*.25)-(guestPriority(guest,a.kind)-load(a)*8-gap(p.cell,a.cell)*.25);
  });
  for(const dest of candidates){
   if(!isGuestKind(dest.kind))continue;
   const slots=[dest.cell,...neighbours(dest.cell),...neighbours(dest.cell).flatMap(neighbours)].filter(c=>valid(s,c)&&!booked.has(key(c))&&!busy.has(key(c))).sort((a,b)=>gap(a,dest.cell)-gap(b,dest.cell)||gap(a,p.cell)-gap(b,p.cell));
   for(const slot of slots){
    const path=route(s,p.cell,slot,busy);if(path===undefined)continue;
    guest.activity={kind:dest.kind,destination:destinationId(dest),phase:'walking',remaining:0};
    p.path=path;p.progress=0;p.dwell=0;p.face=dest.at;p.target=dest.label;p.task='Walking to '+dest.label;
    if(!path.length){arriveGuest(guest,s.ticks);turnTo(p);}return;
   }
  }
  guest.activity=undefined;p.target='';p.task='Waiting for a clear spot';p.dwell=8;return;
 }
 if(chooseCleaning(s,p,job)){p.experienceDestination=undefined;return;}
 let kinds:Destination['kind'][];
 if(p.role==='Gaffer')kinds=['show','patrol'];
 else if(p.role==='Stage manager')kinds=['show'];
 else if(p.role==='Safety officer')kinds=['patrol','show'];
 else if(p.role==='Security lead')kinds=['entry','patrol'];
 else if(p.role==='Sound chief')kinds=['show'];
 else if(p.role==='Welfare lead')kinds=['welfare','rest','patrol'];
 else if(p.role==='Cleaning lead'||p.role==='Cleaning attendant')kinds=['cleanup','waste'];
 else kinds=['show','show','food','rest'];
 const preferred=job?.destination??kinds[(p.visits+random(s.seed+Number(p.id.slice(7))))%kinds.length];
 const list=s.destinations.filter(d=>d.kind===preferred);
 const others=s.destinations.filter(d=>d.kind==='show'||d.kind==='patrol');
 const candidates=list.length?list:job?[]:others;
 const order=candidates.slice().sort((a,b)=>gap(p.cell,a.cell)-gap(p.cell,b.cell));
 // Rotate choices so patrols don't remain stationary; reachable alternatives only.
 for(let i=0;i<order.length;i++){
  const dest=order[(i+p.visits)%order.length];
  const occupied=new Set(outsidePeople(s,p).map(o=>key(o.path.at(-1)??o.gatePass?.to??o.cell)));
  const bodies=reservedCells(s,p);
  // Reserve separate standing spots around each virtual interaction.
  const slots=[dest.cell,...neighbours(dest.cell),...neighbours(dest.cell).flatMap(neighbours)].filter(c=>valid(s,c)&&!occupied.has(key(c))&&!bodies.has(key(c)));
  const slot=slots.find(c=>key(c)!==key(p.cell))??slots[0];
  const path=slot?route(s,p.cell,slot,bodies):undefined;
  if(path===undefined)continue;
  if(s.experience)p.experienceDestination=dest.kind;
  p.path=path;p.target=dest.label;p.task=dest.kind==='cleanup'?s.litter?'Walking the litter round':'Checking litter round':dest.kind==='waste'?'Checking waste collection point':dest.kind==='patrol'?'Walking site rounds':dest.kind==='entry'?'Checking in':dest.kind==='food'?'Visiting food stand':dest.kind==='rest'?'Taking a break':p.kind==='guest'?'Watching the show':p.role==='Stage manager'?'Checking stage cue':p.role==='Safety officer'?'Readiness check':'Checking production';
  p.dwell=path.length?0:8+(random(s.seed+p.visits+s.ticks)%8);p.progress=0;if(job){p.task=job.title;p.managerReached=path.length===0;if(p.managerReached)job.status='on-site';}return;
 }
 p.experienceDestination=undefined;p.target='';p.task=job?'Call queued · waiting for route':'Standing by · no route';p.dwell=s.litter&&makeWay(s,p)?1:12;if(job)p.managerReached=false;
}
export function stepLiving(s:LivingState){
 if(s.ticks>=MAX_TICKS&&!s.endless)return;
 s.ticks++;if(s.manager)advanceManager(s.manager,s.ticks);
 for(const p of s.people){
  if(p.departed||p.withdrawn||advanceGatePass(s,p))continue;
  const guest=p.guestExperience;
  if(guest&&(!s.admission||p.admitted))advanceGuestNeeds(guest,s.ticks);
  if(guest?.activity&&!p.path.length&&guest.activity.phase!=='walking'){
   const peers=s.people.filter(o=>o.guestExperience&&!o.departed&&!o.withdrawn);
   const kind=guest.activity.kind,result=serviceGuest(guest,peers.map(o=>o.guestExperience!),s.ticks,p.id,peers.map(o=>o.id));
   p.task=result.task;if(result.complete){p.visits++;dropNear(s,p.cell,kind,Number(p.id.slice(7)));}continue;
  }
  const job=activeJob(s.manager,p.id);
  // Finish an already reserved cell before changing duties. No teleportation.
  if(p.progress===0&&p.managerJob!==job?.id){p.managerJob=job?.id;p.managerReached=false;p.path=[];p.dwell=0;p.blockedTicks=0;p.experienceDestination=undefined;p.clean=undefined;}
  if(p.path.length){const n=p.path[0];
   // A cell and an in-progress step are reserved until the actor arrives.
   // This prevents visible bodies merging or swapping through one another.
   if(p.progress===0&&reservedCells(s,p).has(key(n))){
    if(++p.blockedTicks>=8){p.path=[];p.gateIntent=undefined;p.task='Waiting for space';p.dwell=2;p.blockedTicks=0;p.managerReached=false;p.experienceDestination=undefined;p.clean=undefined;p.aside=undefined;if(guest)guest.activity=undefined;}continue;
   }
   p.blockedTicks=0;p.heading=Math.atan2(n.x-p.cell.x,n.z-p.cell.z);p.progress=Math.min(1,p.progress+.25);p.x=p.cell.x+(n.x-p.cell.x)*p.progress;p.z=p.cell.z+(n.z-p.cell.z)*p.progress;
   if(p.progress===1){p.cell=p.path.shift()!;p.progress=0;if(!p.path.length){if(p.aside){p.aside=undefined;turnTo(p);continue;}if(guest?.activity){arriveGuest(guest,s.ticks);turnTo(p);p.dwell=0;continue;}if(p.clean){p.dwell=SWEEP_TICKS;p.managerReached=true;faceWork(p,job);continue;}p.dwell=p.gateIntent?1:8+(random(s.seed+s.ticks+p.visits)%12);if(job&&p.managerJob===job.id){p.managerReached=true;job.status='on-site';}}}
  }else if(p.dwell>0){p.dwell--;if(!p.dwell){if(p.clean){finishCleaning(s,p,job);continue;}if(p.gateIntent&&startGatePass(s,p))continue;if(!guest)p.visits++;
   if(s.experience&&p.kind==='crew'&&p.experienceDestination){if(p.experienceDestination==='patrol'||p.experienceDestination==='entry')s.experience.patrolRounds++;if(p.experienceDestination==='show')s.experience.stageChecks++;p.experienceDestination=undefined;}
   if(job&&p.managerReached&&!litterLeft(s,p)){finishManagerJob(job,s.ticks);if(job.status==='complete'&&job.id==='gate-open'&&s.admission)s.admission.enabled=true;if(job.status==='complete'&&s.cleaning)for(const piece of s.cleaning.litter)if(piece.round===job.id)piece.cleared=true;}}}
  else choose(s,p,job);
 }
 if(s.crowdEdge&&s.ticks%11===0){const n=random(s.seed+s.ticks*7);dropNear(s,s.crowdEdge[n%s.crowdEdge.length],'show',n%499);}
 stepVips(s);
}
export function experienceSummary(s:LivingState){
 const guests=s.people.filter(p=>p.guestExperience&&(!s.admission||p.admitted));
 const active=guests.filter(p=>!p.departed&&!p.withdrawn);
 const records=guests.map(p=>p.guestExperience!);
 const completed=records.reduce((n,g)=>n+Object.values(g.completed).reduce((total,v)=>total+v,0),0);
 return {guests:guests.length,mood:guests.length?Math.round(records.reduce((n,g)=>n+guestMood(g),0)/guests.length):null,completed,
  queuing:active.filter(p=>p.guestExperience?.activity?.phase==='queue').length,
  watching:active.filter(p=>p.guestExperience?.activity?.kind==='show'&&p.guestExperience.activity.phase==='service').length,
  services:s.destinations.filter(d=>isGuestKind(d.kind)&&d.kind!=='show').map(d=>d.label),
  visits:{show:records.reduce((n,g)=>n+g.completed.show,0),food:records.reduce((n,g)=>n+g.completed.food,0),rest:records.reduce((n,g)=>n+g.completed.rest,0),facilities:records.reduce((n,g)=>n+g.completed.facilities,0),ride:records.reduce((n,g)=>n+g.completed.ride,0)},
  patrolRounds:s.experience?.patrolRounds??0,stageChecks:s.experience?.stageChecks??0};
}
export type LivingSave={version:1|2;signature:string;ticks:number;speed:0|1|2|4;commands?:ManagerCommand[];admission?:true;experience?:true};
export function assignLiving(s:LivingState,jobId:string,personId:string,played=false){
 const person=s.people.find(p=>p.id===personId&&p.kind==='crew');
 if(!s.manager||!person)return 'Select a crew member.';
 return (played?playedManagerJob:assignManager)(s.manager,s.ticks,jobId,personId,person.role);
}
export function restoreLiving(d:CreativeDraft,raw:unknown){
 if(!raw||typeof raw!=='object')return;
 const x=raw as Partial<LivingSave>,s=createLiving(d,x.version===2,x.admission===true,x.experience===true);
 if(!s||![1,2].includes(x.version!)||x.signature!==s.signature||!Number.isInteger(x.ticks)||x.ticks!<0||x.ticks!>MAX_TICKS||![0,1,2,4].includes(x.speed!))return;
 const log=x.version===2?x.commands:[];if(!Array.isArray(log)||log.length>(s.manager?.jobs.length??0))return;
 let last=-1;
 for(const c of log){if(!c||typeof c!=='object'||!Number.isInteger(c.tick)||c.tick<last||c.tick<0||c.tick>x.ticks!||typeof c.jobId!=='string'||typeof c.personId!=='string')return;last=c.tick;}
 let cursor=0;
 for(let t=0;t<=x.ticks!;t++){
  while(log[cursor]?.tick===t){const c=log[cursor++];if(assignLiving(s,c.jobId,c.personId,c.played===true))return;}
  if(t<x.ticks!)stepLiving(s);
 }
 return {state:s,speed:x.speed!};
}

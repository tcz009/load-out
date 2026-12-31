import type {TowerWorkProgress} from './working-site-lighting';
import {STAGE_PED_SECTIONS,type StagePedStack} from './stage-ped-plan';
import type {RigidMotion} from './working-site-access-plan';
import type {LogisticsSlot} from './logistics-plan';
import {FULL_WORKING_SITE_LAYOUT,inspectClosedLayout} from './working-site-closed-layout';
/** An original, fictional game worksite. These coordinates are only simulation
 * artwork and puzzle markers, not a real crowd or machinery plan. */
export type Point={x:number;z:number};
export type SitePad={center:Point;heading:number;cargo:Point;waypoint:Point;height?:number};
export type SiteLoad={id:string;name:string;zone:number;slots:LogisticsSlot[];gate:boolean;pad:SitePad};
// A new save key deliberately keeps the older, incomplete drawing save untouched.
export const SITE_KEY='loadout.mojo-working-site.v2';
const p=(x:number,z:number):Point=>({x,z});
const pad=(side:-1|1,z:number):SitePad=>({center:p(side*19.6,z),heading:-side*Math.PI/2,cargo:p(side*16.6,z),waypoint:p(side*24,z)});
export const TRUCK_DOCK:SitePad={center:p(-34,21.35),heading:Math.PI,cargo:p(-34,16),waypoint:p(-34,24)};
// Ten folded dollies (indices 0..9), then three standalone gate frames.
// Local rank 0/1 are the pair by the doors and 2/3 the pair behind them. A loaded dolly is 1.7 m tall, so nothing is stacked in the lorry.
export const TRUCK_BATCHES:number[][]=[[0,3,1,4,2,5,10],[6,8,7,9,11,12]];
const GATE_FROM=10;
export const TRUCK_ORDER:number[]=TRUCK_BATCHES.flat();
export const TOP_STACKS:number[]=TRUCK_BATCHES.flatMap(b=>b.slice(0,2));
export const BOTTOM_STACKS:number[]=TRUCK_BATCHES.flatMap(b=>b.slice(2,4));
/** Where each rank stands in the lorry, from the doors in. Two dollies go side by side; a gate carrier is too wide for that. */
export function truckStand(i:number):Point{
 const rank=truckRank(i),batch=TRUCK_BATCHES[truckBatchFor(i)],gates=batch.filter(j=>j>=GATE_FROM);
 return i>=GATE_FROM?{x:-34,z:(gates.length>1?12.4:10.3)-gates.indexOf(i)*2.15}:{x:rank%2===0?-34.64:-33.36,z:16-Math.floor(rank/2)*1.83};
}
export function truckBatchFor(i:number){return TRUCK_BATCHES.findIndex(b=>b.includes(i));}
export function truckRank(i:number){return TRUCK_BATCHES[truckBatchFor(i)]?.indexOf(i)??-1;}
export function truckPickupPad(i:number):SitePad{const rank=truckRank(i),x=rank===0?-34.64:rank===1?-33.36:-34;return {center:p(x,21.35),heading:Math.PI,cargo:p(x,16),waypoint:p(x,24)};}
export function truckAvailable(s:WorkingState){const batch=TRUCK_BATCHES.find(b=>b.some(i=>s.loads[i]==='truck'));if(!batch)return [];const first=batch.slice(0,2).filter(i=>s.loads[i]==='truck');return first.length?first:batch.filter(i=>s.loads[i]==='truck').slice(0,1);}
export function outgoingTruckBatch(s:WorkingState){return TRUCK_BATCHES.findIndex(b=>b.some(i=>s.loads[i]!=='returned'));}
export const DOLLY_STACK_HEIGHT=1.72;
const backstagePad=(x:number,height=0):SitePad=>({center:p(x,height>0?-25.65:-28),heading:Math.PI,cargo:p(x,-31),waypoint:p(x,-27),height});
const YARD_DOLLY_X=[-18,-15.4,-12.8,-10.2,-7.6];
// Five lower and five upper positions; the three standalone gate frames have their own bays.
export const YARD_PADS:SitePad[]=[...YARD_DOLLY_X.map(x=>backstagePad(x)),...YARD_DOLLY_X.map(x=>backstagePad(x,DOLLY_STACK_HEIGHT)),backstagePad(-5),backstagePad(-2.4),backstagePad(.2)];
export function yardIndex(s:WorkingState,i:number){const gate=SITE_LOADS[i].gate,same=s.yardOrder.filter(j=>SITE_LOADS[j].gate===gate),n=same.indexOf(i);return n<0?-1:gate?10+n:n;}
export function yardPadFor(s:WorkingState,i:number){const n=yardIndex(s,i);return n>=0?YARD_PADS[n]:undefined;}
function nextYardIndex(s:WorkingState,i:number){const assigned=yardIndex(s,i);if(assigned>=0)return assigned;const gate=SITE_LOADS[i].gate,n=s.yardOrder.filter(j=>SITE_LOADS[j].gate===gate).length;return (gate?10:0)+n;}
export function nextYardPad(s:WorkingState,i:number){return YARD_PADS[nextYardIndex(s,i)];}
function yardSupported(s:WorkingState,i:number){const n=nextYardIndex(s,i);if(n<0||n>=YARD_PADS.length)return false;if(n>=5&&n<10)return s.yardOrder.some(j=>yardIndex(s,j)===n-5&&s.loads[j]==='yard');return true;}
function yardAccessible(s:WorkingState,i:number){const n=yardIndex(s,i);if(n<0)return false;if(n<5)return !s.yardOrder.some(j=>yardIndex(s,j)===n+5&&s.loads[j]==='yard');return true;}

export const SITE_START=p(-34,24);
export const HELPER_START=p(-26,18);
export const HELPER_HEADING=0;
const GAME_LAYOUT=FULL_WORKING_SITE_LAYOUT;
export const SITE_ZONES=['Main stage front','East return','FOH rear','West return'];
const zoneFor={front:0,east:1,rear:2,west:3} as const;
const GAME_PADS:readonly (readonly [-1|1,number])[]=[
 [-1,-13],[1,-13],[1,-10],[1,-7],[1,5],[1,12.4],[-1,12.4],[-1,8.9],[-1,3.5],[-1,-3.5],
 [-1,-9.8],[1,-1],[-1,15.7],
];
const GAME_CARRIERS=[...GAME_LAYOUT.dollies,...GAME_LAYOUT.gates];
export const SITE_LOADS:SiteLoad[]=GAME_CARRIERS.map((c,i)=>({id:c.id,name:c.gate?c.slots[0].label+' · gate carrier':SITE_ZONES[zoneFor[c.run]]+' · nine folded '+(i+1),zone:zoneFor[c.run],slots:c.slots,gate:c.gate,pad:pad(...GAME_PADS[i])}));
export const SITE_SLOTS=GAME_LAYOUT.slots;
export const SITE_DRAWING_CLOSED=inspectClosedLayout(SITE_SLOTS).closed;
/** Crew push folded-section dollies to a game-only nearby collection marker. */
export function emptyCollectionPad(i:number):SitePad{const p=SITE_LOADS[i].pad;if(SITE_LOADS[i].gate)return p;const x=Math.sign(p.center.x)*1.4;return {...p,center:{x:p.center.x+x,z:p.center.z},cargo:{x:p.cargo.x+x,z:p.cargo.z}};}
export function siteStageEmpty(s:WorkingState,i:number){if(s.phase!=='load-in'||s.loads[i]!=='empty'||SITE_LOADS[i].gate||s.stagedEmpties.includes(i))return false;s.stagedEmpties.push(i);return true;}
export type LoadState='truck'|'in-forks'|'delivered'|'empty'|'empty-forks'|'yard'|'return-forks'|'strike-ready'|'full'|'out-forks'|'returned';
export type VehicleRole='primary'|'helper';
export type SiteVehicle={position:Point;heading:number;carried:number|null};
export type WorkingSiteTransit={mode:RigidMotion;batch:number;elapsed:number;z:number;gate:number};
export type WorkingState=SiteVehicle&{transit?:WorkingSiteTransit;phase:'load-in'|'show'|'strike'|'complete';loads:LoadState[];fitted:string[];yardOrder:number[];stagedEmpties:number[];cableProgress:number;handover:boolean;corrections:number;helper:SiteVehicle;stagePedInstalled?:number[];stagePedStack?:StagePedStack;stageEgress?:{start:number;elapsed:number;clearAt?:number};towerWork?:TowerWorkProgress};
const states:LoadState[]=['truck','in-forks','delivered','empty','empty-forks','yard','return-forks','strike-ready','full','out-forks','returned'];
export function initialSite():WorkingState{return {phase:'load-in',loads:SITE_LOADS.map(()=> 'truck'),fitted:[],carried:null,yardOrder:[],stagedEmpties:[],cableProgress:0,position:{...SITE_START},heading:Math.PI,handover:false,corrections:0,helper:{position:{...HELPER_START},heading:HELPER_HEADING,carried:null}};}
export type SiteJob={i:number;action:'load'|'empty'|'bring'|'out';pad:SitePad;label:string};
const vehicle=(s:WorkingState,role:VehicleRole)=>role==='primary'?s:s.helper;
export function siteJobs(s:WorkingState):SiteJob[]{return SITE_LOADS.flatMap<SiteJob>((load,i)=>{const st=s.loads[i];if(s.phase==='load-in'){
 if(st==='truck'&&truckAvailable(s).includes(i))return [{i,action:'load' as const,pad:truckPickupPad(i),label:'Collect '+load.name}];
 if(st==='empty'&&(load.gate||s.stagedEmpties.includes(i))&&yardSupported(s,i))return [{i,action:'empty' as const,pad:emptyCollectionPad(i),label:'Collect empty '+load.name}];
 }if(s.phase==='strike'){
 if(st==='yard'&&yardAccessible(s,i))return [{i,action:'bring' as const,pad:yardPadFor(s,i)!,label:'Bring back '+load.name}];
 if(st==='full'&&truckBatchFor(i)===outgoingTruckBatch(s)&&(!TOP_STACKS.includes(i)||TRUCK_BATCHES[truckBatchFor(i)].slice(2,4).every(b=>s.loads[b]==='returned')))return [{i,action:'out' as const,pad:load.pad,label:'Collect loaded '+load.name}];
 }return []});}
/** Full Auto keeps the truck supplied first, then shares independent empty returns.
 * The helper's current assignment is excluded until that vehicle releases it.
 * This only ranks legal game jobs; pickup still atomically reserves the yard bay. */
export function primaryAutoSiteJob(s:WorkingState,helperJob:number|null,deliveryReady:(i:number)=>boolean):SiteJob|null{
 const jobs=siteJobs(s).filter(j=>j.i!==helperJob&&j.i!==s.helper.carried&&(j.action!=='load'||deliveryReady(j.i)));
 const priority=jobs.find(j=>j.action==='load'||j.action==='out');
 if(priority)return priority;
 const fallback=jobs.filter(j=>j.action==='empty'||j.action==='bring');
 return fallback.sort((a,b)=>siteDistance(s.position,a.pad.center)-siteDistance(s.position,b.pad.center)||a.i-b.i)[0]??null;
}
/** One virtual rigid loading point, two independent vehicles.
 * Keep the token until its driver has dropped and cleared the bay. A second
 * driver may collect another full carrier but must wait outside this bay. */
export const RETURN_DOCK_CLEARANCE=6.5;
// Off-lane pullouts: game road edges, not either marked through-lane.
export const PRIMARY_IDLE_POINT:Point={x:-28,z:29.5};
export const HELPER_IDLE_POINT:Point={x:4,z:-26};
export function nextReturnDockOwner(s:WorkingState,owner:VehicleRole|null,activeBatch:number,parked:boolean):VehicleRole|null{
 if(s.phase!=='strike')return null;
 const holds=(role:VehicleRole)=>{const n=vehicle(s,role).carried;return n!==null&&s.loads[n]==='out-forks';};
 if(owner&&(holds(owner)||siteDistance(vehicle(s,owner).position,TRUCK_DOCK.center)<RETURN_DOCK_CLEARANCE))return owner;
 if(!parked)return null;
 const roles:VehicleRole[]=['primary','helper'];
 const candidates=roles.filter(role=>{
  const v=vehicle(s,role),other=vehicle(s,role==='primary'?'helper':'primary');
  return holds(role)&&truckBatchFor(v.carried!)===activeBatch&&siteDistance(other.position,TRUCK_DOCK.center)>=RETURN_DOCK_CLEARANCE;
 });
 return candidates.sort((a,b)=>siteDistance(vehicle(s,a).position,TRUCK_DOCK.center)-siteDistance(vehicle(s,b).position,TRUCK_DOCK.center))[0]??null;
}
export function siteDestination(s:WorkingState,role:VehicleRole='primary'):SitePad|null {const i=vehicle(s,role).carried;if(i===null)return null;switch(s.loads[i]){case'in-forks':case'return-forks':return SITE_LOADS[i].pad;case'empty-forks':return nextYardPad(s,i);case'out-forks':return TOP_STACKS.includes(i)?truckPickupPad(i):TRUCK_DOCK;default:return null;}}
export const siteDistance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
export const angleDelta=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export function atSitePad(pos:Point,heading:number,target:SitePad){return siteDistance(pos,target.center)<1.1&&Math.abs(angleDelta(heading,target.heading))<.64;}
export function sitePickupAs(s:WorkingState,i:number,role:VehicleRole){const v=vehicle(s,role);if(v.carried!==null)return false;const j=siteJobs(s).find(j=>j.i===i);if(!j||!atSitePad(v.position,v.heading,j.pad))return false;
 // A shared carrier changes state at pickup and reserves its unique parking
 // slot immediately, so a second actor cannot pick it or share the bay.
 if(j.action==='empty'&&!s.yardOrder.includes(i))s.yardOrder.push(i);
 s.loads[i]=j.action==='load'?'in-forks':j.action==='empty'?'empty-forks':j.action==='bring'?'return-forks':'out-forks';v.carried=i;return true;
}
export function siteDropAs(s:WorkingState,role:VehicleRole){const v=vehicle(s,role),i=v.carried,target=siteDestination(s,role);if(i===null||!target||!atSitePad(v.position,v.heading,target))return false;const mode=s.loads[i];if(mode==='empty-forks'&&!yardSupported(s,i))return false;if(mode==='empty-forks'&&!s.yardOrder.includes(i))s.yardOrder.push(i);s.loads[i]=mode==='in-forks'?'delivered':mode==='empty-forks'?'yard':mode==='return-forks'?'strike-ready':'returned';v.carried=null;if(s.phase==='strike'&&s.loads.every(x=>x==='returned')&&s.fitted.length===0&&s.cableProgress<=0&&(!s.stagePedStack||s.stagePedStack==='returned'))s.phase='complete';return true;}
export function sitePickup(s:WorkingState,i:number){return sitePickupAs(s,i,'primary');}
export function siteDrop(s:WorkingState){return siteDropAs(s,'primary');}
export function siteCrewStep(s:WorkingState,i:number,slotId:string){const load=SITE_LOADS[i];if(!load?.slots.some(t=>t.id===slotId))return false;const has=s.fitted.includes(slotId);if(s.loads[i]==='delivered'&&!has){s.fitted.push(slotId);if(load.slots.every(t=>s.fitted.includes(t.id)))s.loads[i]='empty';return true;}if(s.loads[i]==='strike-ready'&&has){s.fitted=s.fitted.filter(id=>id!==slotId);if(load.slots.every(t=>!s.fitted.includes(t.id)))s.loads[i]='full';return true;}return false;}
const sealedGameDrawing=(s:WorkingState)=>SITE_DRAWING_CLOSED&&s.fitted.length===SITE_SLOTS.length&&new Set(s.fitted).size===SITE_SLOTS.length&&SITE_SLOTS.every(t=>s.fitted.includes(t.id));
export function siteCanShow(s:WorkingState){return s.phase==='load-in'&&s.cableProgress>=1&&sealedGameDrawing(s)&&s.loads.every(x=>x==='yard')&&s.carried===null&&s.helper.carried===null;}
export function siteOpen(s:WorkingState){if(!siteCanShow(s))return false;s.phase='show';s.handover=true;return true;}
export function siteCableStep(s:WorkingState,amount:number){const before=s.cableProgress;if(s.phase==='load-in')s.cableProgress=Math.min(1,s.cableProgress+Math.max(0,amount));if(s.phase==='strike'){s.cableProgress=Math.max(0,s.cableProgress-Math.max(0,amount));if(s.cableProgress===0&&s.fitted.length===0&&s.loads.every(x=>x==='returned')&&(!s.stagePedStack||s.stagePedStack==='returned'))s.phase='complete';}return s.cableProgress!==before;}
export function siteClose(s:WorkingState){if(s.phase!=='show')return false;s.phase='strike';return true;}
export function sitePublic(s:WorkingState){return s.phase==='show'&&s.handover&&s.cableProgress>=1&&sealedGameDrawing(s)&&s.loads.every(x=>x==='yard')&&s.carried===null&&s.helper.carried===null;}
const between=(n:number,a:number,b:number)=>n>=Math.min(a,b)&&n<=Math.max(a,b);
/** Vehicle game boundary. Crew work areas are deliberately outside this union. */
export function siteDriveAllowed(v:Point){const {x,z}=v;if(between(x,-37,28)&&between(z,20,29.5))return true;if(between(x,-37,-31)&&between(z,17.95,25))return true;if(between(x,-28,-20)&&between(z,-29.5,26))return true;if(between(x,20,28)&&between(z,-18,26))return true;if(between(x,-28,15)&&between(z,-29.5,-24))return true;if(between(x,3.5,14.5)&&between(z,-33.5,-24))return true;return SITE_LOADS.some(l=>Math.abs(z-l.pad.center.z)<=2.8&&between(x,l.pad.center.x,l.pad.waypoint.x+(l.pad.center.x<0?-2:2)));}
/** How far the helper comes round for every metre it drives, in radians. */
const HELPER_TURN=3.4/7.4;
/** Game-only traffic yielding. A blocked autonomous helper selects a short
 * straight retreat inside the marked roads, never teleports or crosses the
 * primary vehicle. Prefer clearance perpendicular to its intended heading.
 * `from` is how the helper stands now: it only comes round to the new direction
 * as it goes, so a way out counts only when it can set off on it like that.
 * `free` says whether it may stand there; a place in somebody's way is only taken when there is no other. */
export function helperYieldPoint(helper:Point,primary:Point,primaryHeading:number,clear:(point:Point,heading:number)=>boolean=()=>true,from?:number,free:(point:Point,heading:number)=>boolean=()=>true):Point|null{
 const initial=siteDistance(helper,primary),forward={x:Math.sin(primaryHeading),z:Math.cos(primaryHeading)};
 let best:Point|null=null,score=-Infinity;
 for(const radius of [4,5,6,7])for(let i=0;i<32;i++){
  const heading=i*Math.PI/16,dx=Math.sin(heading)*radius,dz=Math.cos(heading)*radius;
  const point={x:helper.x+dx,z:helper.z+dz},distance=siteDistance(point,primary);
  if(distance<Math.max(5,initial+1.5))continue;
  const segments=Math.ceil(radius/.15),turn=from===undefined?0:angleDelta(heading,from),round=(d:number)=>heading-Math.sign(turn)*Math.max(0,Math.abs(turn)-Math.max(0,d)*HELPER_TURN);let valid=true;
  for(let j=1;j<=segments;j++){
   const q={x:helper.x+dx*j/segments,z:helper.z+dz*j/segments};
   if(!siteDriveAllowed(q)||siteDistance(q,primary)<=2.35||(from===undefined?!clear(q,heading):!clear(q,round(j*.15))||!clear(q,round(j*.15-.4)))){valid=false;break;}
  }
  if(!valid)continue;
  const lateral=Math.abs((point.x-primary.x)*forward.z-(point.z-primary.z)*forward.x);
  const rank=lateral*2+distance*.25-radius*.75-(free(point,heading)?0:100);
  if(rank>score){score=rank;best=point;}
 }
 return best;
}
/** Wide lanes connect the truck and yards to every marked drop. The route uses
 * the game roads, never the build field or the crew's working areas. */
export function siteRoute(from:Point,to:SitePad):Point[]{
 const near=(v:Point)=>SITE_LOADS.find(l=>siteDistance(v,l.pad.center)<3.0)?.pad;
 const startPad=near(from),start=startPad?startPad.waypoint:from.z<-24?p(from.x,-27):Math.abs(from.x+34)<4&&from.z<24?p(from.x,24):from.z>20?p(from.x,24):p(from.x<0?-24:24,from.z);
 const path:Point[]=[{...from}],push=(q:Point)=>{if(siteDistance(path.at(-1)!,q)>.02)path.push({...q});};push(start);
 const end=to.waypoint,srcNorth=start.z<=-24,dstNorth=end.z<=-24;
 const srcLane=start.x<=-20&&start.x>=-28&&!srcNorth?-24:start.x>=20?24:null,destLane=end.x===-24&&!dstNorth?-24:end.x===24?24:null;
 if(srcNorth&&dstNorth){push(p(end.x,-27));}
 else if(srcNorth){push(p(-24,-27));if(destLane===-24)push(p(-24,end.z));else{push(p(-24,24));push(p(end.x,24));push(end);}}
 else if(dstNorth){if(srcLane!==-24){push(p(start.x,24));push(p(-24,24));}push(p(-24,-27));push(p(end.x,-27));}
 else if(srcLane!==null&&srcLane===destLane){push(p(srcLane,end.z));}
 else{push(p(start.x,24));push(p(end.x,24));push(end);}
 push(to.center);return path;
}
/** Distinct inner path for the primary vehicle in the dual-driver mission. */
export function primaryInnerRoute(from:Point,to:SitePad):Point[]{
 const base=siteRoute(from,to);
 const points=base.map((v,i)=>{if(i===0||i===base.length-1)return v;let {x,z}=v;if(x===-24)x=-22;else if(x===24)x=22;if(z===24)z=22.5;if(z===-27)z=-28.5;return {x,z};});
 const ok=points.every((v,i)=>i===0||Array.from({length:21},(_,j)=>({x:points[i-1].x+(v.x-points[i-1].x)*j/20,z:points[i-1].z+(v.z-points[i-1].z)*j/20})).every(siteDriveAllowed));
 return ok?points:base;
}
/** Helper takes the outside game-road lanes while the primary uses the inner lanes. */
export function helperRoute(from:Point,to:SitePad):Point[]{
 const near=SITE_LOADS.find(l=>siteDistance(from,l.pad.center)<3)?.pad;
 const path:Point[]=[{...from}],push=(q:Point)=>{if(siteDistance(path.at(-1)!,q)>.02)path.push({...q});};
 const side=(x:number)=>x<0?-26:26;
 const start=near?p(side(near.center.x),from.z):from.z<-24?p(from.x,-26):from.z>=20?p(from.x,27):p(side(from.x),from.z);
 push(start);
 const targetNorth=to.waypoint.z<=-24,targetRoad=to.waypoint.z>=20;
 const startNorth=start.z<=-24,startRoad=start.z>=20;
 const targetLane=targetNorth?-26:side(to.center.x);
 const startLane=startNorth?-26:side(start.x);
 if(startNorth&&targetNorth)push(p(to.center.x,-26));
 else if(startNorth){push(p(-26,-26));if(targetLane===-26&&!targetRoad)push(p(-26,to.center.z));else{push(p(-26,27));push(p(targetRoad?to.center.x:targetLane,27));if(!targetRoad)push(p(targetLane,to.center.z));}}
 else if(targetNorth){if(startRoad||startLane!==-26){push(p(start.x,27));push(p(-26,27));}else push(p(-26,start.z));push(p(-26,-26));push(p(to.center.x,-26));}
 else if(!startRoad&&!targetRoad&&startLane===targetLane)push(p(targetLane,to.center.z));
 else{push(p(startRoad?start.x:startLane,27));push(p(targetRoad?to.center.x:targetLane,27));if(!targetRoad)push(p(targetLane,to.center.z));}
 push(to.center);return path;
}
export function readSite(key=SITE_KEY):WorkingState {try{const s=JSON.parse(localStorage.getItem(key)??'null') as WorkingState;
 const validVehicle=(v:SiteVehicle|undefined)=>!!v&&!!v.position&&Number.isFinite(v.position.x)&&Number.isFinite(v.position.z)&&siteDriveAllowed(v.position)&&Number.isFinite(v.heading)&&(v.carried===null||Number.isInteger(v.carried)&&v.carried>=0&&v.carried<SITE_LOADS.length);
 if(!s||!['load-in','show','strike','complete'].includes(s.phase)||!Array.isArray(s.loads)||s.loads.length!==SITE_LOADS.length||s.loads.some(x=>!states.includes(x))||!Number.isFinite(s.cableProgress)||s.cableProgress<0||s.cableProgress>1||!Array.isArray(s.yardOrder)||new Set(s.yardOrder).size!==s.yardOrder.length||s.yardOrder.some(i=>!Number.isInteger(i)||i<0||i>=SITE_LOADS.length)||!Array.isArray(s.fitted)||new Set(s.fitted).size!==s.fitted.length||s.fitted.some(id=>!SITE_SLOTS.some(t=>t.id===id))||!validVehicle(s)||!validVehicle(s.helper)||!Number.isInteger(s.corrections)||s.corrections<0||typeof s.handover!=='boolean')return initialSite();
 if(!Array.isArray(s.stagedEmpties)||new Set(s.stagedEmpties).size!==s.stagedEmpties.length||s.stagedEmpties.some(i=>!Number.isInteger(i)||!SITE_LOADS[i]||SITE_LOADS[i].gate))return initialSite();
 if(s.stagePedInstalled!==undefined&&(!Array.isArray(s.stagePedInstalled)||new Set(s.stagePedInstalled).size!==s.stagePedInstalled.length||s.stagePedInstalled.some(i=>!Number.isInteger(i)||!STAGE_PED_SECTIONS[i])))delete s.stagePedInstalled;if(s.stagePedStack!==undefined&&!['stock','forks','site','return-forks','returned'].includes(s.stagePedStack))delete s.stagePedStack;
 if(s.stageEgress&&(s.phase!=='show'||!Number.isFinite(s.stageEgress.start)||s.stageEgress.start<0||!Number.isFinite(s.stageEgress.elapsed)||s.stageEgress.elapsed<0||s.stageEgress.clearAt!==undefined&&(!Number.isFinite(s.stageEgress.clearAt)||s.stageEgress.clearAt<0||s.stageEgress.clearAt>s.stageEgress.elapsed)))delete s.stageEgress;
 if(s.towerWork&&(!Number.isFinite(s.towerWork.elapsed)||s.towerWork.elapsed<0||!Array.isArray(s.towerWork.parking)||s.towerWork.parking.length!==4||s.towerWork.parking.some(v=>!Number.isFinite(v)||v<0)||!s.towerWork.lighting||!Number.isFinite(s.towerWork.lighting.mast)||s.towerWork.lighting.mast<0||s.towerWork.lighting.mast>1||typeof s.towerWork.lighting.powered!=='boolean'||!['stowed','raising','lit','lowering'].includes(s.towerWork.lighting.mode)))delete s.towerWork;
 const carried=s.loads.flatMap((x,i)=>x.endsWith('forks')?[i]:[]),holders=[s.carried,s.helper.carried].filter((i):i is number=>i!==null);
 if(carried.length!==holders.length||new Set(holders).size!==holders.length||carried.some(i=>!holders.includes(i))||s.loads.some((x,i)=>(x==='yard'||x==='empty-forks')&&!s.yardOrder.includes(i))||s.phase==='show'&&!sitePublic(s)||s.phase==='complete'&&(s.fitted.length!==0||s.loads.some(x=>x!=='returned')||holders.length))return initialSite();if(s.transit){const q=s.transit;if(!['parked','closing','leaving','away','returning','opening'].includes(q.mode)||!Number.isInteger(q.batch)||q.batch<0||q.batch>=TRUCK_BATCHES.length||!Number.isFinite(q.elapsed)||q.elapsed<0||q.elapsed>60||!Number.isFinite(q.z)||q.z< -69||q.z>8||!Number.isFinite(q.gate)||q.gate<0||q.gate>1)delete s.transit;}return s;}catch{return initialSite();}}
export function saveSite(s:WorkingState,key=SITE_KEY){try{localStorage.setItem(key,JSON.stringify(s));}catch{}}

/** Plant Drop: the order things may happen in, and what counts as finished. Pure rules, no timing, drawing or saving.
 * Game rules for a fictional site; not loading or operating guidance. */
import {JOINTS,JOINT_KIND,LOAD_PLANS,RAM,type TrailerState} from './plant-drop-data';
export type Place='deck'|'driving'|'yard';
/** One machine is in one place and one strap is in one place. Nothing is ever counted twice. */
export type PlantYard={plan:string;lorry:'arriving'|'parked'|'gone';trailer:TrailerState;phase:'deliver'|'collect';machines:{key:string;asset:string;deck:'lower'|'neck';order:number;place:Place}[];straps:Record<string,'fitted'|'locker'>;/** the ramp lane is empty of people and machines */laneClear:boolean};
export type StepId='set-legs'|'unlatch'|'drop-ramps'|'unfold-toes'|'open-lockers'|'release-strap'|'close-lockers'|'drive-off'|'parked-in-yard'|'lower-neck'|'raise-neck'|'start-return'|'drive-on'|'parked-on-deck'|'fit-strap'|'fold-toes'|'raise-ramps'|'latch'|'lift-legs'|'depart';
/** `verb` is the kit's shared action. `source` says whether the model already describes this step or it was missing and is proposed here. */
export type Step={readonly id:StepId;readonly from?:TrailerState;readonly to?:TrailerState;readonly verb:string;readonly crew:number;readonly seconds:number;readonly spots:readonly string[];readonly source:'model'|'proposed'};
export const STEPS:readonly Step[]=[
 {id:'set-legs',from:'travelLoaded',to:'parked',verb:'raise',crew:1,seconds:3,spots:['ramp-control-left'],source:'model'},
 {id:'unlatch',from:'parked',to:'unlatched',verb:'unlock',crew:2,seconds:2,spots:['latch-left','latch-right'],source:'proposed'},
 {id:'drop-ramps',from:'unlatched',to:'rampsLowered',verb:'raise',crew:1,seconds:5,spots:['ramp-control-left'],source:'model'},
 {id:'unfold-toes',from:'rampsLowered',to:'rampsDeployed',verb:'raise',crew:1,seconds:3,spots:['ramp-control-right'],source:'model'},
 {id:'open-lockers',from:'rampsDeployed',to:'rigging',verb:'open',crew:2,seconds:2,spots:['locker-left','locker-right'],source:'proposed'},
 {id:'release-strap',verb:'fasten',crew:1,seconds:4,spots:['strap'],source:'model'},
 {id:'close-lockers',from:'rigging',to:'rampsDeployed',verb:'open',crew:2,seconds:2,spots:['locker-left','locker-right'],source:'proposed'},
 {id:'drive-off',verb:'load',crew:1,seconds:8,spots:['seat','guide'],source:'model'},
 {id:'parked-in-yard',verb:'park',crew:1,seconds:0,spots:['seat'],source:'model'},
 {id:'lower-neck',from:'rampsDeployed',to:'neckOpen',verb:'raise',crew:2,seconds:4,spots:['neck-left','neck-right'],source:'proposed'},
 {id:'raise-neck',from:'neckOpen',to:'rampsDeployed',verb:'raise',crew:2,seconds:4,spots:['neck-left','neck-right'],source:'proposed'},
 {id:'start-return',verb:'guide',crew:1,seconds:0,spots:['guide'],source:'proposed'},
 {id:'drive-on',verb:'load',crew:1,seconds:8,spots:['seat','guide'],source:'model'},
 {id:'parked-on-deck',verb:'park',crew:1,seconds:0,spots:['seat'],source:'model'},
 {id:'fit-strap',verb:'fasten',crew:1,seconds:3,spots:['strap'],source:'model'},
 {id:'fold-toes',from:'rampsDeployed',to:'rampsLowered',verb:'raise',crew:1,seconds:3,spots:['ramp-control-right'],source:'model'},
 {id:'raise-ramps',from:'rampsLowered',to:'unlatched',verb:'raise',crew:1,seconds:5,spots:['ramp-control-left'],source:'model'},
 {id:'latch',from:'unlatched',to:'parked',verb:'unlock',crew:2,seconds:2,spots:['latch-left','latch-right'],source:'proposed'},
 {id:'lift-legs',from:'parked',to:'travelLoaded',verb:'raise',crew:1,seconds:3,spots:['ramp-control-left'],source:'model'},
 {id:'depart',verb:'drive',crew:1,seconds:0,spots:[],source:'model'},
];
const plan=(name:string)=>{const p=LOAD_PLANS.find(q=>q.name===name);if(!p)throw new Error('Unknown load plan: '+name);return p;};
/** `swap` puts a variant in a checked position, for example the gas F25 in an F25 place. */
export function newYard(name:string,swap:Readonly<Record<number,string>>={}):PlantYard{
 const p=plan(name);return {plan:name,lorry:'arriving',trailer:'travelLoaded',phase:'deliver',laneClear:true,
  machines:p.place.map(q=>({key:q.deck+'-'+q.order,asset:swap[q.order]??q.asset,deck:q.deck,order:q.order,place:'deck' as Place})),
  straps:Object.fromEntries(p.place.flatMap(q=>q.straps.map(s=>[s.ring,'fitted' as const])))};
}
export const strapsOf=(y:PlantYard,key:string)=>plan(y.plan).place.find(q=>q.deck+'-'+q.order===key)!.straps;
const loose=(y:PlantYard,key:string)=>strapsOf(y,key).every(s=>y.straps[s.ring]==='locker');
const tight=(y:PlantYard,key:string)=>strapsOf(y,key).every(s=>y.straps[s.ring]==='fitted');
const RAMPS_DOWN:readonly TrailerState[]=['rampsDeployed','neckOpen','rigging'];
/** Why a step cannot happen now, in words a player can act on. Null means go ahead.
 * `target` is a machine key for the driving steps and a ring name for the strap steps. */
export function why(y:PlantYard,id:StepId,target?:string):string|null{
 const step=STEPS.find(s=>s.id===id)!,down=RAMPS_DOWN.includes(y.trailer),m=y.machines.find(q=>q.key===target),moving=y.machines.find(q=>q.place==='driving');
 if(y.lorry==='gone')return 'The low-loader has left.';
 if(y.lorry!=='parked')return 'Wait until the low-loader has stopped in its bay.';
 if(moving&&id!=='parked-in-yard'&&id!=='parked-on-deck')return 'Park the machine that is moving first.';
 if(step.from&&y.trailer!==step.from)return ORDER[id]??'That is not the next job on the trailer.';
 if(['drop-ramps','unfold-toes','fold-toes','raise-ramps'].includes(id)&&!y.laneClear)return 'Clear everyone out of the ramp lane first.';
 switch(id){
  case 'release-strap':case 'fit-strap':{
   if(!target||!(target in y.straps))return 'Choose a strap.';if(y.trailer!=='rigging')return 'Open the strap lockers first.';
   const owner=y.machines.find(q=>strapsOf(y,q.key).some(s=>s.ring===target))!;if(owner.place!=='deck')return 'There is no machine at that strap.';
   if(id==='release-strap')return y.phase==='collect'?'These straps stay on for the drive home.':y.straps[target]==='locker'?'That strap is already in the locker.':null;
   return y.phase!=='collect'?'Straps go on when the machines go home.':y.straps[target]==='fitted'?'That strap is already on.':null;}
  case 'drive-off':{
   if(!m)return 'Choose a machine.';if(!down)return 'Put the ramps down first.';if(y.phase!=='deliver')return 'The machines are going home now.';if(m.place!=='deck')return 'That machine is already off.';
   if(y.trailer==='rigging')return 'Shut the strap lockers first.';if(!loose(y,m.key))return 'Take all of its straps off first.';
   if(y.machines.some(q=>q.place==='deck'&&q.order>m.order))return 'The machine behind it has to come off first.';
   if(m.deck==='neck'&&y.trailer!=='neckOpen')return 'Lower the neck ramp first.';if(!y.laneClear)return 'Clear everyone out of the ramp lane first.';return null;}
  case 'parked-in-yard':case 'parked-on-deck':return m?.place==='driving'?(id==='parked-in-yard')===(y.phase==='deliver')?null:'Take it to the right place.':'No machine is moving.';
  case 'lower-neck':return y.machines.some(q=>q.deck==='lower'&&q.place==='deck')?'Clear the lower deck first.':null;
  case 'start-return':return y.phase==='collect'?'The return has already started.':y.machines.some(q=>q.place!=='yard')?'Get every machine off first.':null;
  case 'drive-on':{
   if(!m)return 'Choose a machine.';if(!down)return 'Put the ramps down first.';if(y.phase!=='collect')return 'The machines are still needed on site.';if(m.place!=='yard')return 'That machine is already on.';
   if(y.trailer==='rigging')return 'Shut the strap lockers first.';if(y.machines.some(q=>q.place==='yard'&&q.order<m.order))return 'The machine that goes in front has to load first.';
   if(m.deck==='neck'&&y.trailer!=='neckOpen')return 'Lower the neck ramp first.';if(m.deck==='lower'&&y.trailer==='neckOpen')return 'Raise the neck ramp first.';if(!y.laneClear)return 'Clear everyone out of the ramp lane first.';return null;}
  case 'fold-toes':
   // Half a job is no reason to shut the lorry: either everything is off, or everything is back on and tied down.
   return y.machines.every(q=>q.place==='yard')||y.machines.every(q=>q.place==='deck'&&tight(y,q.key))?null:y.phase==='collect'?'Load and strap every machine first.':'Get every machine off first.';
  case 'depart':return y.trailer!=='travelLoaded'?'Put the ramps and legs up first.':y.machines.every(q=>q.place==='deck')?y.machines.every(q=>tight(y,q.key))?y.phase==='collect'?null:'This delivery has not been unloaded.':'A strap is loose.':'A machine is still on site.';
 }
 return null;
}
const ORDER:Partial<Record<StepId,string>>={'set-legs':'The legs are already down.','unlatch':'Put the legs down first.','drop-ramps':'Release both ramp latches first.','unfold-toes':'Lower the ramps first.','open-lockers':'Put the ramps down first.','close-lockers':'The lockers are already shut.','lower-neck':'Put the ramps down and shut the lockers first.','raise-neck':'The neck ramp is already up.','fold-toes':'Raise the neck ramp and shut the lockers first.','raise-ramps':'Fold the ramp toes in first.','latch':'Raise both ramps first.','lift-legs':'Latch both ramps first.'};
/** Do a step, or return the same yard with the reason it was refused. The yard passed in is never changed. */
export function act(y:PlantYard,id:StepId,target?:string):{yard:PlantYard;refused:string|null}{
 const refused=why(y,id,target);if(refused)return {yard:y,refused};
 const step=STEPS.find(s=>s.id===id)!,next:PlantYard={...y,trailer:step.to??y.trailer,machines:y.machines.map(m=>({...m})),straps:{...y.straps}},m=next.machines.find(q=>q.key===target);
 if(id==='release-strap')next.straps[target!]='locker';if(id==='fit-strap')next.straps[target!]='fitted';
 if(id==='drive-off'||id==='drive-on')m!.place='driving';if(id==='parked-in-yard')m!.place='yard';if(id==='parked-on-deck')m!.place='deck';
 if(id==='start-return')next.phase='collect';if(id==='depart')next.lorry='gone';
 return {yard:next,refused:null};
}
/** Stock check for tests and saves: the same machines and straps the lorry arrived with, no more and no fewer. */
export function count(y:PlantYard){const p=plan(y.plan);return {machines:y.machines.length,straps:Object.keys(y.straps).length,right:y.machines.length===p.place.length&&new Set(y.machines.map(m=>m.key)).size===p.place.length&&Object.keys(y.straps).length===p.place.reduce((n,q)=>n+q.straps.length,0)};}

const smooth=(t:number)=>{const c=Math.max(0,Math.min(1,t));return c*c*(3-2*c);};
/** Every trailer joint part way through a step. Left and right move together; both ends match the checked states exactly. */
export function jointsDuring(from:TrailerState,to:TrailerState,t:number):Record<string,number>{const a=JOINTS[from],b=JOINTS[to],k=smooth(t);return Object.fromEntries(Object.keys(a).map(n=>[n,k<=0?a[n]:k>=1?b[n]:a[n]+(b[n]-a[n])*k]));}
export const jointKind=(name:string)=>JOINT_KIND[name];
/** Rotation about X, in degrees, for both halves of a lift ram at a ramp angle. `rod` is relative to the ramp it is fixed to. */
export function ramAim(rampDeg:number):{barrel:number;rod:number;length:number}{
 const a=rampDeg*Math.PI/180,c=Math.cos(a),s=Math.sin(a),y=RAM.hinge[0]+RAM.tip[0]*c-RAM.tip[1]*s,z=RAM.hinge[1]+RAM.tip[0]*s+RAM.tip[1]*c,dy=y-RAM.base[0],dz=z-RAM.base[1],deg=180/Math.PI;
 return {barrel:Math.atan2(-dy,dz)*deg,rod:Math.atan2(dy,-dz)*deg-rampDeg,length:Math.hypot(dy,dz)};
}
/** Place the strap model between two points: root at the ring, +Z towards the machine. */
export function strapPose(from:readonly [number,number,number],to:readonly [number,number,number]){const d=[to[0]-from[0],to[1]-from[1],to[2]-from[2]],length=Math.hypot(d[0],d[1],d[2]);return {position:from,yaw:Math.atan2(d[0],d[2]),pitch:-Math.asin(d[1]/length),length,endB:length-1,webbing:(length-.355)/.645};}

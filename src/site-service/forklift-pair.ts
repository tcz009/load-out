/** Plant Drop, first job: Forklift Pair. A low-loader brings two forklifts and a
 * scissor lift, they do a real job on site, and the same three go home.
 *
 * Pure rules and places. The trailer's own rules stay in plant-drop-steps.ts;
 * this adds the gas bottle swap, the two loads and which job is next.
 * Fictional game rules; not operating, gas or load-restraint guidance. */
import {F25,TRAVEL,STILLAGE,line,route,wrapAngle,type AssistStep,type OnTheMove,type ForkliftSave,type ForkPose,type Pt,type Solid,type StillagePose} from '../plant/forklift-motion';
import {CAGE,LOAD_PLANS} from './plant-drop-data';
import {act,count,newYard,strapsOf,why,type PlantYard,type StepId} from './plant-drop-steps';
export const PLAN='Forklift pair';
export type MachineKey='lower-3'|'lower-2'|'neck-1';
export type LoadId='A'|'B';
export type BottlePlace='f25'|'hand'|'slot-1'|'slot-2'|'slot-3'|'slot-4'|'slot-5'|'slot-6';
export type Bottle={id:string;at:BottlePlace;full:boolean};
export type Cradle='fitted'|'disconnected'|'swungOut';
export type Load={id:LoadId;at:'delivery'|'forks'|'stage';pose:StillagePose};
export type PairState={v:1;yard:PlantYard;cradle:Cradle;bottles:Bottle[];loads:Load[];/** machines that have finished their run and are back in their bay */worked:MachineKey[];/** machine the player is at the wheel of on site */atWheel:MachineKey|null;forks:Partial<Record<MachineKey,ForkliftSave>>};
// ---- Places. The parked lorry's own trailer space is the yard's space. ------
export const LORRY={x:0,z:0,heading:0} as const;
export const GAS='lower-3',DIESEL='lower-2',SCISSOR='neck-1';
export const MACHINE_NAME:Readonly<Record<MachineKey,string>>={'lower-3':'gas forklift','lower-2':'diesel forklift','neck-1':'scissor lift'};
export type Bay={x:number;z:number;heading:number;reach:number;label:string};
export const BAY:Readonly<Record<MachineKey,Bay>>={
 'lower-3':{x:8,z:-23.4,heading:Math.PI/2,reach:.5,label:'GAS POINT'},
 'lower-2':{x:8,z:-20.2,heading:Math.PI/2,reach:.5,label:'DIESEL BAY'},
 'neck-1':{x:8,z:-14.9,heading:Math.PI/2,reach:.5,label:'LIFT BAY'},
};
export const CAGE_AT={x:6,z:-26.9,yaw:0} as const;
export const DELIVERY:Readonly<Record<LoadId,StillagePose>>={A:{x:9.5,z:-31,y:0,yaw:Math.PI/2},B:{x:9.5,z:-34.4,y:0,yaw:Math.PI/2}};
export const STAGE:Readonly<Record<LoadId,{x:number;z:number;reach:number}>>={A:{x:-6,z:-35.5,reach:.7},B:{x:-3,z:-35.5,reach:.7}};
export const LOAD_FOR:Readonly<Record<string,LoadId>>={[GAS]:'A',[DIESEL]:'B'};
export const EDGE={x:12.8,z0:-38.6,z1:13.6} as const;
export const SITE:readonly Solid[]=[
 {id:'edge-east',x:EDGE.x+.3,z:-12.5,hx:.3,hz:27,y0:0,y1:3},{id:'edge-west',x:-EDGE.x-.3,z:-12.5,hx:.3,hz:27,y0:0,y1:3},
 {id:'edge-south',x:0,z:EDGE.z0-.3,hx:13.4,hz:.3,y0:0,y1:3},{id:'edge-north',x:0,z:EDGE.z1+.3,hx:13.4,hz:.3,y0:0,y1:3},
 {id:'cage',x:CAGE_AT.x,z:CAGE_AT.z,hx:CAGE.half[0],hz:CAGE.half[1],y0:0,y1:CAGE.top},
];
export const deckPlace=(k:MachineKey)=>LOAD_PLANS.find(p=>p.name===PLAN)!.place.find(q=>q.deck+'-'+q.order===k)!;
/** Fork height that clears the ramps, tested on the measured model. */
export const RAMP_FORKS=.625;
// ---- State -----------------------------------------------------------------
export function newPair():PairState{
 return {v:1,yard:newYard(PLAN,{3:'F25-gas'}),cradle:'fitted',
  bottles:[{id:'bottle-1',at:'f25',full:false},...[1,2,3,4,5].map(i=>({id:'bottle-'+(i+1),at:('slot-'+i) as BottlePlace,full:true}))],
  loads:(['A','B'] as const).map(id=>({id,at:'delivery' as const,pose:{...DELIVERY[id]}})),worked:[],atWheel:null,forks:{}};
}
export type Task={id:'arrive'|'open'|'unstrap'|'off'|'swap'|'work'|'return'|'on'|'strap'|'close'|'complete';machine?:MachineKey};
const OFF:readonly MachineKey[]=[GAS,DIESEL,SCISSOR],ON:readonly MachineKey[]=[SCISSOR,DIESEL,GAS];
export const machine=(s:PairState,k:MachineKey)=>s.yard.machines.find(m=>m.key===k)!;
export const strapsLeft=(s:PairState,k:MachineKey,want:'fitted'|'locker')=>strapsOf(s.yard,k).filter(q=>s.yard.straps[q.ring]!==want);
export const swapped=(s:PairState)=>s.cradle==='fitted'&&!!s.bottles.find(b=>b.at==='f25')?.full;
/** The one job that comes next, worked out from what is really where. */
export function task(s:PairState):Task{
 const y=s.yard;if(y.lorry==='arriving')return {id:'arrive'};if(y.lorry==='gone')return {id:'complete'};
 if(y.phase==='deliver'){
  if(['travelLoaded','parked','unlatched','rampsLowered'].includes(y.trailer))return {id:'open'};
  for(const k of OFF){const m=machine(s,k);if(m.place==='driving')return {id:'off',machine:k};if(m.place==='deck')return {id:strapsLeft(s,k,'locker').length||y.trailer==='rigging'?'unstrap':'off',machine:k};}
  if(!swapped(s))return {id:'swap',machine:GAS};
  for(const k of [GAS,DIESEL] as const)if(!s.worked.includes(k))return {id:'work',machine:k};
  return {id:'return'};
 }
 // Lockers still open belong to the machine that went on last.
 const last=[...ON].reverse().find(k=>machine(s,k).place==='deck');
 for(const k of ON){if(machine(s,k).place==='deck'&&strapsLeft(s,k,'fitted').length)return {id:'strap',machine:k};if(y.trailer==='rigging'&&k===last)return {id:'strap',machine:k};if(machine(s,k).place!=='deck')return {id:'on',machine:k};}
 return {id:'close'};
}
/** A trailer step, or the reason it was refused. */
export function trailerStep(s:PairState,id:StepId,target?:string):{state:PairState;refused:string|null}{const r=act(s.yard,id,target);return {state:r.refused?s:{...s,yard:r.yard},refused:r.refused};}
export type SwapId='hose-off'|'swing-out'|'take-empty'|'store-empty'|'take-full'|'fit-full'|'swing-in'|'hose-on';
export const SWAP:readonly SwapId[]=['hose-off','swing-out','take-empty','store-empty','take-full','fit-full','swing-in','hose-on'];
const inHand=(s:PairState)=>s.bottles.find(b=>b.at==='hand'),onTruck=(s:PairState)=>s.bottles.find(b=>b.at==='f25');
/** Free slot for the empty, and the full one to take: the front row goes first. */
export const freeSlot=(s:PairState)=>[6,5,4,3,2,1].map(i=>('slot-'+i) as BottlePlace).find(p=>!s.bottles.some(b=>b.at===p));
export const fullSlot=(s:PairState)=>[5,4,6,2,1,3].map(i=>('slot-'+i) as BottlePlace).find(p=>s.bottles.some(b=>b.at===p&&b.full));
export function whySwap(s:PairState,id:SwapId):string|null{
 const m=machine(s,GAS),hand=inHand(s),on=onTruck(s);
 if(m.place!=='yard'||s.atWheel===GAS)return 'Park the gas forklift at the gas point first.';
 switch(id){
  case 'hose-off':return s.cradle!=='fitted'?'The hose is already off.':on?.full?'That bottle is full.':null;
  case 'swing-out':return s.cradle!=='disconnected'?'Take the hose off first.':on?.full?'That bottle is full.':null;
  case 'take-empty':return s.cradle!=='swungOut'?'Swing the cradle out first.':hand?'Hands are full.':!on?'The cradle is empty.':on.full?'That bottle is full.':null;
  case 'store-empty':return !hand||hand.full?'There is no empty bottle in hand.':freeSlot(s)?null:'The cage is full.';
  case 'take-full':return s.cradle!=='swungOut'?'Swing the cradle out first.':hand?'Put the empty bottle away first.':on?'Take the empty bottle off first.':fullSlot(s)?null:'No full bottles left.';
  case 'fit-full':return !hand?.full?'Bring a full bottle.':on?'The cradle is not empty.':s.cradle==='swungOut'?null:'Swing the cradle out first.';
  case 'swing-in':return s.cradle!=='swungOut'?'The cradle is not out.':on?.full?null:'Fit a full bottle first.';
  case 'hose-on':return s.cradle==='disconnected'&&on?.full?null:'Swing the full bottle in first.';
 }
}
export function swapStep(s:PairState,id:SwapId):{state:PairState;refused:string|null}{
 const refused=whySwap(s,id);if(refused)return {state:s,refused};
 const move=(from:BottlePlace,to:BottlePlace)=>s.bottles.map(b=>b.at===from?{...b,at:to}:b);
 const next:Partial<PairState>=id==='hose-off'?{cradle:'disconnected'}:id==='swing-out'?{cradle:'swungOut'}:id==='take-empty'?{bottles:move('f25','hand')}:id==='store-empty'?{bottles:move('hand',freeSlot(s)!)}:id==='take-full'?{bottles:move(fullSlot(s)!,'hand')}:id==='fit-full'?{bottles:move('hand','f25')}:id==='swing-in'?{cradle:'disconnected'}:{cradle:'fitted'};
 return {state:{...s,...next},refused:null};
}
/** The next swap step from where the bottles really are, so a job left half way carries on. */
export function nextSwap(s:PairState):SwapId|null{
 if(swapped(s))return null;const hand=inHand(s),on=onTruck(s);
 if(s.cradle==='fitted')return 'hose-off';if(hand)return hand.full?'fit-full':'store-empty';
 if(s.cradle==='disconnected')return on?.full?'hose-on':'swing-out';return !on?'take-full':on.full?'swing-in':'take-empty';
}
/** A forklift may only be driven with its fuel connected. */
export const whyDrive=(s:PairState,k:MachineKey)=>k===GAS&&s.cradle!=='fitted'?'Connect the gas bottle first.':null;
/** The same stock the job started with: every item once, and nowhere twice. */
export function stock(s:PairState){
 const c=count(s.yard),at=s.bottles.filter(b=>b.at!=='hand').map(b=>b.at),forks=s.loads.filter(l=>l.at==='forks').length;
 return {machines:c.machines,straps:c.straps,bottles:s.bottles.length,full:s.bottles.filter(b=>b.full).length,loads:s.loads.length,
  right:c.right&&s.bottles.length===6&&new Set(s.bottles.map(b=>b.id)).size===6&&new Set(at).size===at.length&&s.bottles.length-at.length<=1&&s.bottles.filter(b=>!b.full).length===1&&s.loads.length===2&&forks<=1};
}
// ---- Where things have to end up -------------------------------------------
const still=(p:ForkPose)=>Math.abs(p.speed)<.04&&p.fork<.25&&!p.tilt;
export const parkedInBay=(k:MachineKey,p:ForkPose)=>still(p)&&Math.hypot(p.x-BAY[k].x,p.z-BAY[k].z)<BAY[k].reach&&Math.abs(wrapAngle(p.heading-BAY[k].heading))<.22;
/** Close enough for the same rings and hooks to reach it square. */
export const DECK_FIT={x:.1,z:.16,turn:.05} as const;
export const deckGap=(k:MachineKey,p:{x:number;z:number;heading:number})=>({across:p.x,ahead:deckPlace(k).z-p.z,turn:wrapAngle(p.heading)});
export const parkedOnDeck=(k:MachineKey,p:ForkPose)=>{const g=deckGap(k,p);return still(p)&&Math.abs(g.across)<DECK_FIT.x&&Math.abs(g.ahead)<DECK_FIT.z&&Math.abs(g.turn)<DECK_FIT.turn;};
export const onStage=(id:LoadId,s:StillagePose)=>s.y<.02&&Math.hypot(s.x-STAGE[id].x,s.z-STAGE[id].z)<STAGE[id].reach;
// ---- Optional assist: the same levers and wheel, along these routes. --------
const RUN=3.1,AXLE=F25.frontAxle,PICK=F25.tip-1.07+STILLAGE.hz-AXLE,LANE=3;
const drive=(path:Pt[],reverse=false,speed?:number,forks?:OnTheMove):AssistStep=>({kind:'drive',path,...reverse?{reverse}:{},...speed?{speed}:{},...forks?{forks}:{}});
const bayAxle=(k:MachineKey):Pt=>({x:BAY[k].x+AXLE,z:BAY[k].z});
export function planOff(k:MachineKey,from:Pt):AssistStep[]{
 const b=bayAxle(k),low=b.z-RUN-.9;
 // Turning in from wherever the ramp was left: only the first part changes.
 return [{kind:'fork',top:RAMP_FORKS},drive(line(from,{x:0,z:low}),true,1.1),drive(route([{x:0,z:low},{x:0,z:b.z},b],RUN),false,undefined,{top:TRAVEL.empty}),{kind:'fork',top:F25.restTop}];
}
export function planOn(k:MachineKey,from:Pt):AssistStep[]{
 const b=bayAxle(k),low=b.z-RUN-1.4;
 return [drive(route([from,{x:0,z:b.z},{x:0,z:low}],RUN),true,undefined,{top:TRAVEL.empty}),{kind:'fork',top:RAMP_FORKS},drive(line({x:0,z:low},{x:0,z:deckPlace(k).z+AXLE}),false,.8),{kind:'fork',top:F25.restTop}];
}
export function planFetch(k:MachineKey,from:Pt,load:StillagePose):AssistStep[]{
 const b=bayAxle(k),pick={x:load.x-PICK,z:load.z};
 return [drive(route([from,{x:LANE,z:b.z},{x:LANE,z:b.z+RUN+.9}],RUN),true,undefined,{top:TRAVEL.empty}),drive(route([{x:LANE,z:b.z+RUN+.9},{x:LANE,z:load.z},pick],RUN),false,undefined,{top:TRAVEL.empty,end:STILLAGE.slab-.004,by:3.2}),{kind:'pick'},{kind:'fork',top:STILLAGE.slab+TRAVEL.load}];
}
export function planDeliver(id:LoadId,from:Pt):AssistStep[]{
 const t=STAGE[id],z=from.z+RUN+.9;
 return [drive(route([from,{x:t.x,z:from.z},{x:t.x,z}],RUN),true),drive(line({x:t.x,z},{x:t.x,z:t.z+PICK})),{kind:'drop'}];
}
export function planHome(k:MachineKey,from:Pt):AssistStep[]{
 const b=bayAxle(k);return [drive(route([from,{x:from.x,z:b.z},{x:from.x-RUN-.9,z:b.z}],RUN),true,undefined,{top:TRAVEL.empty,from:1.6}),drive(line({x:from.x-RUN-.9,z:b.z},b),false,undefined,{top:TRAVEL.empty,end:F25.restTop,by:2.2}),{kind:'fork',top:F25.restTop}];
}
// ---- Saving ----------------------------------------------------------------
const KEY='loadout.plant-drop.forklift-pair.v1';
const num=(v:unknown,a:number,b:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
export function readPair(storage?:Pick<Storage,'getItem'>):PairState{
 try{
  const s=JSON.parse((storage??localStorage).getItem(KEY)||'null') as PairState|null,fresh=newPair();if(!s||s.v!==1||s.yard?.plan!==PLAN)return fresh;
  const y=s.yard,keys=(o:object)=>Object.keys(o).sort().join();
  if(!['arriving','parked','gone'].includes(y.lorry)||!['deliver','collect'].includes(y.phase)||keys(y.straps)!==keys(fresh.yard.straps)||y.machines.map(m=>m.key+m.asset).join()!==fresh.yard.machines.map(m=>m.key+m.asset).join()||!y.machines.every(m=>['deck','driving','yard'].includes(m.place))||!['fitted','disconnected','swungOut'].includes(s.cradle))return fresh;
  if(!stock(s).right||!s.loads.every((l,i)=>l.id===fresh.loads[i].id&&num(l.pose?.x,-14,14)&&num(l.pose?.z,-40,15)&&num(l.pose?.y,-.01,3)))return fresh;
  for(const f of Object.values(s.forks??{}))if(!f||!num(f.pose?.x,-14,14)||!num(f.pose?.z,-40,15)||!num(f.pose?.heading,-7,7)||!num(f.pose?.fork,F25.minTop,F25.maxTop)||!num(f.pose?.tilt,-.06,.1)||!num(f.pose?.shift,-.14,.14))return fresh;
  return {...s,yard:{...y,laneClear:true},forks:s.forks??{},worked:s.worked??[],atWheel:s.atWheel??null};
 }catch{return newPair();}
}
export function writePair(s:PairState,storage?:Pick<Storage,'setItem'>){try{(storage??localStorage).setItem(KEY,JSON.stringify(s));}catch{/* private mode */}}
export {why};

import {pedestrianWall,type PedestrianPoint,type PedestrianSolid} from '../render/pedestrian-nav';
/** Fictional game drawing, never a real event or crowd-control plan. */
export const PED_ENTRY_ID='ped-entry-specialist',PED_ENTRY_KEY='loadout.barrier-ped-entry.v1';
export const ENTRY_DEMO_GUESTS=3,ENTRY_GATE_Z=-4.25;
export type EntryLane=0|1;
export type EntryPiece={id:string;kind:'ped'|'gate';x:number;z:number;yaw:number;label:string;lane?:EntryLane};
const RAIL_X=[-2.3,0,2.3],RAIL_Z=[-1.17,1.09,3.35],GATE_X=[-1.15,1.15];
export const PED_ENTRY_DRAWING:EntryPiece[]=[
 ...RAIL_X.flatMap((x,line)=>RAIL_Z.map((z,row):EntryPiece=>({id:'ped-'+(line+1)+'-'+(row+1),kind:'ped',x,z,yaw:Math.PI/2,label:'Drawing line '+(line+1)+' · Ped '+(row+1)}))),
 ...([0,1] as const).map((lane):EntryPiece=>({id:lane===0?'gate-a':'gate-b',kind:'gate',x:GATE_X[lane],z:ENTRY_GATE_Z,yaw:0,label:'Line-up gate '+(lane===0?'A':'B'),lane})),
];
export const ENTRY_ROUTE=(lane:EntryLane):PedestrianPoint[]=>{
 const x=GATE_X[lane]+.15;
 return [{x,z:5.6},{x,z:3.9},{x,z:ENTRY_GATE_Z-1.65},{x,z:-8.8}];
};
export const ENTRY_QUEUE_MARK=(lane:EntryLane,index:number):PedestrianPoint=>({x:GATE_X[lane]+.15,z:-1.8+index*1.28});
export const pedEntryRailSolid=(p:EntryPiece):PedestrianSolid=>pedestrianWall(p.id,{x:p.x,z:p.z-1.08},{x:p.x,z:p.z+1.08},.29);
export function pedEntryGateSolids(p:EntryPiece,angle:number):PedestrianSolid[]{
 const x=p.x,z=p.z,out:PedestrianSolid[]=[
 {id:p.id+'-mesh',x:x-.36,z,halfX:.18,halfZ:1.14},
 {id:p.id+'-rail',x:x+.55,z,halfX:.04,halfZ:1.14},
 ];
 for(const [id,side] of [['front',1],['rear',-1]] as const){
 const a={x:x-.18,z:z+side*.66},b={x:a.x+Math.cos(angle)*.65,z:a.z-side*Math.sin(angle)*.65};
 out.push(pedestrianWall(p.id+'-'+id,a,b,.023));
 }return out;
}
export type PedEntryState={phase:'delivery'|'build'|'inspect'|'demo'|'ready-strike'|'strike'|'complete';installed:string[];selected:boolean;orientation:'cross'|'along';open:[boolean,boolean];demonstrated:[boolean,boolean];admitted:[number,number]};
export const initialPedEntry=():PedEntryState=>({phase:'delivery',installed:[],selected:false,orientation:'cross',open:[false,false],demonstrated:[false,false],admitted:[0,0]});
export const pedEntryNext=(s:PedEntryState)=>PED_ENTRY_DRAWING[s.installed.length];
export const pedEntryReturn=(s:PedEntryState)=>PED_ENTRY_DRAWING.find(p=>p.id===s.installed.at(-1));
export type PedEntryAction=
 |{type:'delivery'|'pick'|'turn'|'cancel'|'begin-strike'}
 |{type:'fit';id:string}
 |{type:'inspect';clear:boolean}
 |{type:'open'|'close'|'admit';lane:EntryLane}
 |{type:'return';id:string};
export function pedEntryStep(s:PedEntryState,a:PedEntryAction):{state:PedEntryState;error?:string}{
 const fail=(error:string)=>({state:s,error}),ok=(change:Partial<PedEntryState>)=>({state:{...s,...change}});
 if(a.type==='delivery'&&s.phase==='delivery')return ok({phase:'build'});
 if(s.phase==='build'){
  if(a.type==='pick'&&!s.selected)return ok({selected:true,orientation:'cross'});
  if(a.type==='turn'&&s.selected)return ok({orientation:s.orientation==='cross'?'along':'cross'});
  if(a.type==='cancel')return ok({selected:false,orientation:'cross'});
  if(a.type==='fit'){const p=pedEntryNext(s);if(!s.selected||!p)return fail('Pick up the marked piece first.');
   if(a.id!==p.id)return fail('Keep the open access route clear. Fit the marked drawing bay.');
   if(s.orientation!=='along')return fail('Turn the piece to match the drawing first.');
   const installed=[...s.installed,p.id];return ok({installed,selected:false,orientation:'cross',phase:installed.length===PED_ENTRY_DRAWING.length?'inspect':'build'});
  }
 }
 if(a.type==='inspect'&&s.phase==='inspect')return a.clear?ok({phase:'demo'}):fail('The gate mouths must stay clear.');
 if(s.phase==='demo'&&(a.type==='open'||a.type==='close'||a.type==='admit')){
  const lane=a.lane,open=[...s.open] as [boolean,boolean],demonstrated=[...s.demonstrated] as [boolean,boolean],admitted=[...s.admitted] as [number,number];
  if(a.type==='open'){if(open[lane]||demonstrated[lane])return fail('This lane is already open or demonstrated.');open[lane]=true;}
  if(a.type==='admit'){if(!open[lane]||admitted[lane]>=ENTRY_DEMO_GUESTS)return fail('Only an open virtual gate can admit its guest.');admitted[lane]++;}
  if(a.type==='close'){if(!open[lane]||admitted[lane]!==ENTRY_DEMO_GUESTS)return fail('Wait until the three guests have passed.');open[lane]=false;demonstrated[lane]=true;}
  return ok({open,admitted,demonstrated,phase:demonstrated.every(Boolean)?'ready-strike':'demo'});
 }
 if(s.phase==='ready-strike'&&a.type==='begin-strike')return ok({phase:'strike'});
 if(s.phase==='strike'&&a.type==='return'){
  if(pedEntryReturn(s)?.id!==a.id)return fail('Return the marked piece to its counted supply bay.');
  const installed=s.installed.slice(0,-1);return ok({installed,phase:installed.length?'strike':'complete'});
 }
 return fail('Finish the current game step first.');
}
export const pedEntryUnlocked=(progress:readonly string[])=>progress.includes('ped-3');
export function pedEntryDone(storage:Pick<Storage,'getItem'>=localStorage){try{return storage.getItem(PED_ENTRY_KEY)==='complete';}catch{return false;}}
export function recordPedEntryComplete(s:PedEntryState,storage:Pick<Storage,'setItem'>=localStorage){if(s.phase!=='complete'||s.installed.length||!s.demonstrated.every(Boolean)||s.admitted.some(n=>n!==ENTRY_DEMO_GUESTS))return false;try{storage.setItem(PED_ENTRY_KEY,'complete');return true;}catch{return false;}}

/** Fictional in-game training. These values are not real machine operating guidance. */
export const START_Z=-3.8, PICKUP_Z=2.6, BARRIER_Z=5.05, BARRIER_HALF=.23, BARRIER_TOP=.86, TARGET_Z=8.5, TARGET_TOP=.68, MAX_DRIVE=1.70;
const SLIDE=4.652;
export type TeleScenario={id:string;title:string;location:string;description:string;pickup:number;barrier:number;barrierTop:number;target:number;targetTop:number;stop:number;startX?:number;startZ?:number;startHeading?:number;/** how far to one side of the lane the load waits */loadX?:number;surface:'yard'|'field'|'arena'|'night'|'foh';cargo:'case'|'trackway'|'rack'|'ballast'|'mojo';par:number};
export const TELE_SCENARIOS:TeleScenario[]=[
 {id:'TH001',title:'Over the Barrier',location:'Training yard',description:'Learn low pickup, a reach over the barrier and a controlled landing.',pickup:PICKUP_Z,barrier:BARRIER_Z,barrierTop:BARRIER_TOP,target:TARGET_Z,targetTop:TARGET_TOP,stop:MAX_DRIVE,surface:'yard',cargo:'case',par:75},
 {id:'TH002',title:'Festival Trackway Drop',location:'Festival field',description:'Deliver the ground-protection load across a service barrier to a low landing pad.',pickup:2.3,barrier:4.8,barrierTop:.68,target:7.65,targetTop:.22,stop:1.5,startX:-1.9,startZ:-7,startHeading:.36,surface:'field',cargo:'trackway',par:85},
 {id:'TH003',title:'High Deck Delivery',location:'Indoor arena',description:'Reach the raised stage loading platform with touring equipment.',pickup:2.5,barrier:5.15,barrierTop:1.08,target:8.55,targetTop:1.35,stop:1.7,startX:1.8,startZ:-7,startHeading:-.34,surface:'arena',cargo:'rack',par:100},
 {id:'TH004',title:'Last Lift Under Floodlights',location:'Night festival strike',description:'Clear the taller barrier, reach the far bay with ballast and retract to finish.',pickup:2.65,barrier:5.4,barrierTop:1.25,target:8.9,targetTop:.85,stop:1.4,startX:-2,startZ:-7,startHeading:.36,surface:'night',cargo:'ballast',par:115},
];
export const FOH_SCENARIO:TeleScenario={id:'TH005',title:'Two-Storey FOH Delivery',location:'Festival front of house',description:'Two separate touring loads for the upper FOH deck. Deliver sound, then lighting and return to the painted bay.',pickup:2.45,barrier:5.4,barrierTop:.75,target:7.8,targetTop:3.04,stop:1.7,startX:0,startZ:-3.9,startHeading:0,surface:'foh',cargo:'rack',par:180};
export const MOJO_SCENARIO:TeleScenario={...TELE_SCENARIOS[1],id:'TH006',title:'Stage Barrier Crew Handover',location:'Outdoor stage',description:'Deliver the barrier stillage, clear the machine, then hand over to both receiving crew.',cargo:'mojo',startX:0,startZ:-4,startHeading:0,par:110};
export const TELE_CHALLENGES=[...TELE_SCENARIOS,FOH_SCENARIO,MOJO_SCENARIO];
export const FOH_PARK_Z=-3.9;
export function teleScenario(id:string|undefined){return TELE_CHALLENGES.find(s=>s.id===id)??TELE_SCENARIOS[0];}
export type Pose={z:number;lift:number;extension:number;x?:number;heading?:number};
export type Phase='collect'|'carry'|'retract'|'return'|'handover'|'complete';
/** Where the middle of the tines is for a boom angle in degrees and a reach from 0 to 1, forks level. */
export function socket(p:Pose){
 const a=p.lift*Math.PI/180,arm=3.54+SLIDE*p.extension,h=p.heading??0, reach=-1.39+arm*Math.cos(a)+.85;
 return {x:(p.x??0)+Math.sin(h)*reach,z:p.z+Math.cos(h)*reach,y:1.74+arm*Math.sin(a)-1.485};
}
export const FOH_LOADS=[{id:'sound',label:'Sound desk case'},{id:'lighting',label:'Lighting desk case'}] as const;
const TELE_SAVE='loadout.telehandler.shifts.v1';
export type TeleProgress=Record<string,{completions:number;best:number}>;
export function readTeleProgress(storage?:Pick<Storage,'getItem'>):TeleProgress{try{const s=storage??localStorage,raw=JSON.parse(s.getItem(TELE_SAVE)||'{}');const out:TeleProgress={};for(const c of TELE_CHALLENGES){const r=raw?.[c.id];if(r&&Number.isFinite(r.completions)&&r.completions>0&&Number.isFinite(r.best)&&r.best>=0)out[c.id]={completions:Math.floor(r.completions),best:r.best};}return out;}catch{return {};}}
export function recordTeleProgress(id:string,time:number){try{const p=readTeleProgress(),prev=p[id];p[id]={completions:(prev?.completions??0)+1,best:Math.min(prev?.best??Infinity,time)};localStorage.setItem(TELE_SAVE,JSON.stringify(p));}catch{/* optional saves */}}

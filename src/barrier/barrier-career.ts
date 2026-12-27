import {BARRIER_FAMILIES,barrierKey,type BarrierLevel} from './barrier-progression';
import {LOGISTICS_JOBS,newLogisticsState,readLogistics} from './logistics-plan';
import {ARTIC_JOBS,readArtic} from './artic-unload-state';
import {compactBarrierVenue,logisticsBarrierVenue} from './barrier-venues';
import type {WorkingState} from './working-site-plan';
/** Ordered venue ladder; existing family-specific unlocks remain compatible. */
export const BARRIER_TIERS=[
 {id:1,title:'1 · Local jobs',description:'Small community, street, reception and music venues. Learn the kit.'},
 {id:2,title:'2 · Bigger indoor venues',description:'Halls, exhibitions and arenas. Read the drawing, turn corners and manage deliveries.'},
 {id:3,title:'3 · Stadium shifts',description:'Each barrier family reaches a stadium job. Longer builds, access drawings, gates and full return.'},
 {id:4,title:'4 · Festival Stage Barriers',description:'Full festival drawing, field get-in and the final 93-section front-of-stage barrier job.'},
 {id:5,title:'5 · The Big Job',description:'All barrier types on one continuous festival site, from empty boundary to show and complete strike.'},
] as const;
export type CareerMission={id:string;kind:'compact'|'logistics'|'artic'|'mojo-final'|'capstone';tier:number;venue:string;requires:readonly string[]};
// Only additional venue/handling skills. Existing arena dependency chains remain
// authored in LOGISTICS_JOBS, not duplicated here. The two local logistics
// training jobs intentionally remain available from the beginning.
const LOGISTICS_SKILLS:Readonly<Record<string,readonly string[]>>={
 'arena-dolly':['mojo','pit-stillage'],
 'surge-stillage':['mojo-2'],
 'shield-stillage':['heras-2','met-2'],
 'arena-stadium':['mojo-2'],
 'festival-drawing-pit':['mojo-3','surge-stillage','arena-vario-flex'],
};
const ARTIC_SKILLS:Readonly<Record<string,readonly string[]>>={
 'artic-hard':['mojo','pit-stillage'],
 'artic-field':['artic-hard','mojo-3'],
};
const finalMojoRequirements=[
 ...([1,2,3] as BarrierLevel[]).map(level=>barrierKey('mojo',level)),
 ...LOGISTICS_JOBS.filter(j=>j.mode==='arena'||j.id==='pit-stillage'||j.id==='surge-stillage').map(j=>j.id),
 ...ARTIC_JOBS.map(j=>j.id),
];
const leadIns:CareerMission[]=[
 ...([1,2,3] as BarrierLevel[]).flatMap(level=>BARRIER_FAMILIES.map(f=>({id:barrierKey(f,level),kind:'compact' as const,tier:level,venue:compactBarrierVenue(f,level).name,requires:level===1?[]:[barrierKey(f,(level-1) as BarrierLevel)]}))),
 ...LOGISTICS_JOBS.map(j=>({id:j.id,kind:'logistics' as const,tier:logisticsBarrierVenue(j.id).scale,venue:logisticsBarrierVenue(j.id).name,requires:[...j.prerequisite?[j.prerequisite]:[],...LOGISTICS_SKILLS[j.id]??[]]})),
 ...ARTIC_JOBS.map(j=>({id:j.id,kind:'artic' as const,tier:j.terrain==='field'?4:2,venue:j.terrain==='field'?'Festival Field':'City Arena',requires:ARTIC_SKILLS[j.id]??[]})),
 {id:'working-site',kind:'mojo-final' as const,tier:4,venue:'Festival Main Stage',requires:finalMojoRequirements},
].sort((a,b)=>a.tier-b.tier);
export const BARRIER_MISSIONS:CareerMission[]=[
 ...leadIns,{id:'full-festival',kind:'capstone',tier:5,venue:'Complete Festival Site',requires:leadIns.map(m=>m.id)}
];
// Return only valid saved attempts with evidence of work, not an unsaved card
// that happened to be clickable before the gate was introduced.
export function resumableBarrierTransport(storage:Pick<Storage,'getItem'>=localStorage):string[]{
 return [
  ...LOGISTICS_JOBS.filter(j=>{const s=readLogistics(j,storage);return s.phase!==newLogisticsState(j).phase||s.mistakes>0||Object.values(s.surveyCounts??{}).some(n=>n>0);}).map(j=>j.id),
  ...ARTIC_JOBS.filter(j=>{const s=readArtic(j,storage);return s.phase!=='receive'||s.corrections>0;}).map(j=>j.id),
 ];
}
// The modern working-site shift records final Mojo only after truck departure,
// closed gate and returned light crew. A logical all-barriers-returned save
// can still be finishing the get-out. Preserve pre-transit legacy completion.
export function finalMojoCareerComplete(recorded:boolean,site:Pick<WorkingState,'phase'|'transit'>){
 return recorded||(site.phase==='complete'&&!site.transit);
}
export function barrierCareerStatus(progress:readonly string[],logistics:readonly string[],artics:readonly string[],finalMojo:boolean,capstone:boolean,resumable:readonly string[]=[]){
 const ids=new Set([...progress,...logistics,...artics,...finalMojo?['working-site']:[],...capstone?['full-festival']:[]]);
 const before=BARRIER_MISSIONS.filter(x=>x.kind!=='capstone');
 const remaining=before.filter(m=>!ids.has(m.id));
 const missing=Object.fromEntries(BARRIER_MISSIONS.map(m=>[m.id,m.requires.filter(id=>!ids.has(id))]));
 // Grandfather valid work already in progress, and all earned completion/replay
 // flags. Mere availability in an older menu was not a recorded achievement.
 // This calculation never writes or invents completion milestones.
 const available=BARRIER_MISSIONS.filter(m=>ids.has(m.id)||missing[m.id].length===0||(m.kind!=='capstone'&&resumable.includes(m.id))).map(m=>m.id);
 return{completed:BARRIER_MISSIONS.filter(m=>ids.has(m.id)).length,prerequisites:before.length,remaining:remaining.map(m=>m.id),unlocked:available.includes('full-festival'),available,missing};
}

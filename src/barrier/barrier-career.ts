import {BARRIER_FAMILIES,barrierKey,type BarrierLevel} from './barrier-progression';
import {LOGISTICS_JOBS} from './logistics-plan';
import {ARTIC_JOBS} from './artic-unload-state';
import {compactBarrierVenue,logisticsBarrierVenue} from './barrier-venues';
/** Ordered venue ladder; existing family-specific unlocks remain compatible. */
export const BARRIER_TIERS=[
 {id:1,title:'1 · Local jobs',description:'Small community, street, reception and music venues. Learn the kit.'},
 {id:2,title:'2 · Bigger indoor venues',description:'Halls, exhibitions and arenas. Read the drawing, turn corners and manage deliveries.'},
 {id:3,title:'3 · Stadium shifts',description:'Each barrier family reaches a stadium job. Longer builds, access drawings, gates and full return.'},
 {id:4,title:'4 · Festival Mojo',description:'Full festival drawing, field get-in and the final 93-section Mojo job.'},
 {id:5,title:'5 · The Big Job',description:'All barrier types on one continuous festival site, from empty boundary to show and complete strike.'},
] as const;
export type CareerMission={id:string;kind:'compact'|'logistics'|'artic'|'mojo-final'|'capstone';tier:number;venue:string};
export const BARRIER_MISSIONS:CareerMission[]=[
 ...([1,2,3] as BarrierLevel[]).flatMap(level=>BARRIER_FAMILIES.map(f=>({id:barrierKey(f,level),kind:'compact' as const,tier:level,venue:compactBarrierVenue(f,level).name}))),
 ...LOGISTICS_JOBS.map(j=>({id:j.id,kind:'logistics' as const,tier:logisticsBarrierVenue(j.id).scale,venue:logisticsBarrierVenue(j.id).name})),
 ...ARTIC_JOBS.map(j=>({id:j.id,kind:'artic' as const,tier:j.terrain==='field'?4:2,venue:j.terrain==='field'?'Festival Field':'City Arena'})),
 {id:'working-site',kind:'mojo-final' as const,tier:4,venue:'Festival Main Stage'},
 {id:'full-festival',kind:'capstone' as const,tier:5,venue:'Complete Festival Site'},
].sort((a,b)=>a.tier-b.tier);
export function barrierCareerStatus(progress:readonly string[],logistics:readonly string[],artics:readonly string[],finalMojo:boolean,capstone:boolean){
 const ids=new Set([...progress,...logistics,...artics,...finalMojo?['working-site']:[],...capstone?['full-festival']:[]]);const before=BARRIER_MISSIONS.filter(x=>x.kind!=='capstone');const remaining=before.filter(m=>!ids.has(m.id));return{completed:BARRIER_MISSIONS.filter(m=>ids.has(m.id)).length,prerequisites:before.length,remaining:remaining.map(m=>m.id),unlocked:remaining.length===0||capstone};
}

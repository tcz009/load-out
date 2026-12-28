import {gateCargo,type LogisticsJob} from './logistics-plan';
/** Game-scene binding, not physical equipment specifications. The already
 * verified survey and compact scenes retain their authored camera and staging. */
export const compactFleetJob=(job:LogisticsJob)=>!job.survey&&(job.mode==='queue'||(job.mode==='arena'&&!gateCargo(job).length));
export function logisticsFleetBinding(job:LogisticsJob){
 // Its own lorry, with its own forklift on the back: see steelshield-scene.ts.
 if(job.id==='shield-stillage')return {style:'own-forklift',truckDef:'rigid26',truckCode:'FB26',machineCode:'F25',truckAsset:'model.flatbed.rigid26',machineAsset:'model.forklift.counterbalance',deck:1.18,scale:1} as const;
 const style=job.survey?'survey':compactFleetJob(job)?'compact':'staged-artic';
 return {style,truckDef:job.truck==='Rigid'?'rigid18':'artic44',truckCode:job.truck==='Rigid'?'BX18':'AB44',machineCode:'F25',truckAsset:job.truck==='Rigid'?'model.vehicle.rigid18':'model.vehicle.artic44',machineAsset:'model.forklift.counterbalance',deck:style==='staged-artic'?.748:.55,scale:style==='staged-artic'?.68:.5};
}
/** Shared gate jobs keep two different carrier bays. Mega gate is longways on
 * the native articulated bay; the original survey scene is not repositioned. */
export function logisticsDocks(job:LogisticsJob){
 const wide=logisticsFleetBinding(job).style==='staged-artic';
 return {main:{x:-7.4,z:gateCargo(job).length?(wide?-1.35:.25):1.6},gate:{x:-7.4,z:wide?1.95:2.2}};
}

import {gateCargo,type LogisticsJob} from './logistics-plan';
/** Game-scene binding, not physical equipment specifications. The already
 * verified compact scenes retain their authored camera and staging. */
export const compactFleetJob=(job:LogisticsJob)=>!job.survey&&(job.mode==='queue'||(job.mode==='arena'&&!gateCargo(job).length));
export function logisticsFleetBinding(job:LogisticsJob){
 // Its own lorry, with its own forklift on the back: see steelshield-scene.ts.
 if(job.id==='shield-stillage')return {style:'own-forklift',truckDef:'rigid26',truckCode:'FB26',machineCode:'F25',truckAsset:'model.flatbed.rigid26',machineAsset:'model.forklift.counterbalance',deck:1.18,scale:1} as const;
 const style=compactFleetJob(job)?'compact':'staged-artic';
 return {style,truckDef:job.truck==='Rigid'?'rigid18':'artic44',truckCode:job.truck==='Rigid'?'BX18':'AB44',machineCode:'F25',truckAsset:job.truck==='Rigid'?'model.vehicle.rigid18':'model.vehicle.artic44',machineAsset:'model.forklift.counterbalance',deck:style==='staged-artic'?.748:.55,scale:style==='staged-artic'?.68:.5};
}
/** Where the gate carrier stands on site: clear of the main one, and the long
 * mega gate carrier, and the festival drawing's one of three, further along. */
export const gateRackZ=(job:LogisticsJob)=>job.id==='arena-mega-exit'||job.survey?5.1:4;
/** Each carrier comes off the lorry straight across from where it goes, so the
 * forklift never has to slide sideways or stand in the other carrier. */
export function logisticsDocks(job:LogisticsJob){
 return {main:{x:-7.4,z:1.6},gate:{x:-7.4,z:gateRackZ(job)}};
}
/** Front of the articulated bay, so that both carriers are on its deck. */
export const stagedBayZ=(job:LogisticsJob)=>gateCargo(job).length?gateRackZ(job)+gateCarrierHalf(job)+.3-10.2:-5.8;
export function gateCarrierHalf(job:LogisticsJob){
 return job.id==='arena-mega-exit'?2.3:1.175;
}

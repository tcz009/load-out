import {ARTIC_JOBS,articDone} from './artic-unload-state';
import {barrierCareerStatus,finalMojoCareerComplete,resumableBarrierTransport} from './barrier-career';
import {readBarrierProgress} from './barrier-progression';
import {capstoneDone,finalMojoDone} from './capstone-plan';
import {logisticsDone} from './logistics-plan';
import {readSite} from './working-site-plan';
export type BarrierCareerStatus=ReturnType<typeof barrierCareerStatus>;
/** One reading of the saved Barrier Crew career, shared by the shift list and
 * Home so they can never disagree about what is unlocked. Never writes. */
export function readBarrierCareer(){
 const site=readSite(),finalMojoRecorded=finalMojoDone(),finalMojo=finalMojoCareerComplete(finalMojoRecorded,site),resumable=resumableBarrierTransport();
 if(site.phase!=='load-in'||site.cableProgress>0||site.loads.some(v=>v!=='truck')||site.transit)resumable.push('working-site');
 const status=barrierCareerStatus(readBarrierProgress(),logisticsDone(),ARTIC_JOBS.filter(j=>articDone(j)).map(j=>j.id),finalMojo,capstoneDone(),resumable);
 return {status,finalMojo,finalMojoRecorded};
}
/** The first shift a player can do now that counts towards a locked one. */
export function nextShiftTowards(status:BarrierCareerStatus,id:string):string|undefined{
 return status.missing[id]?.find(m=>status.available.includes(m))??status.remaining.find(m=>status.available.includes(m));
}

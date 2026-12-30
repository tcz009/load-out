import {line,route,type AssistStep,type Pt,type StillagePose} from '../../src/plant/forklift-motion';
import {LOW} from './pit-team-moves';
import {BAY,planFetch,type MachineKey} from '../../src/site-service/forklift-pair';
/** Fetching a load by hand in Plant Drop. The Assist route swings on to the load
 * and is at its channels as the turn ends, which wants a steady wheel at every
 * moment. By hand: straight back out of the bay, across, and a good straight run
 * in, forks well down: just under the slab is a height to miss at three
 * pictures a second. Already in front of the load, straight back and in again.
 * Only a list for the driver's hands. */
export function fetchMoves(k:MachineKey,from:Pt,load:StillagePose):AssistStep[]{
 const all=planFetch(k,from,load),take=all.findIndex(s=>s.kind==='pick'),pick=(all[take-1] as {path:readonly Pt[]}).path.at(-1)!,run=pick.x-4.4,ahead=Math.abs(from.z-load.z)<2.5;
 const out:Pt={x:run-6.6,z:BAY[k].z},clear:Pt={x:Math.min(run,from.x),z:load.z};
 return [{kind:'drive',path:line(from,ahead?clear:out),reverse:true},{kind:'fork',top:LOW},...ahead?[]:[{kind:'drive',path:route([out,{x:run-3.2,z:out.z},{x:run-3.2,z:load.z},{x:run,z:load.z}])} as AssistStep],{kind:'drive',path:line(ahead?clear:{x:run,z:load.z},pick),speed:.8},...all.slice(take)];
}

import './barrier-shift.css';
import type {AudioEngine} from '../game/audio';
import {LOGISTICS_JOBS} from './logistics-plan';
import {PitTeamShift,preloadPitTeam} from './pit-team-shift';

/** Pit Barriers on its own, without the list of barrier shifts round it. For the public demo. */
export async function openPitTeamOnly(host:HTMLElement,audio:AudioEngine,exit:()=>void){
 const root=document.createElement('section'),abort=new AbortController();root.className='bc-hub';host.append(root);
 try{
  await preloadPitTeam();const shift=await PitTeamShift.create(root,audio,exit,LOGISTICS_JOBS.find(j=>j.id==='pit-stillage')!,abort.signal);
  if(!shift)throw new Error('Pit Barriers did not start');
  return {root,update:(dt:number,rawDt=dt)=>shift.update(dt,rawDt),destroy(){abort.abort();shift.destroy();root.remove();}};
 }catch(error){root.remove();throw error;}
}

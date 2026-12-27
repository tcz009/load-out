/** Fictional practice operations, not guidance for managing an actual event. */
export type ManagerRole='Gaffer'|'Stage manager'|'Safety officer'|'Security lead'|'Sound chief'|'Welfare lead'|'Cleaning lead'|'Site crew'|'Delivery driver'|'Forklift driver'|'Bar crew';
export type ManagerJob={
 id:string;title:string;detail:string;role:ManagerRole;destination:'show'|'patrol'|'entry'|'welfare'|'cleanup'|'waste';release:number;deadline:number;
 status:'scheduled'|'open'|'assigned'|'on-site'|'complete'|'missed';personId?:string;completedAt?:number;
 /** Actual support operations are not completed or timed out by preview dwell. */
 physical?:true;
};
export type ManagerCommand={tick:number;jobId:string;personId:string};
export type ManagerState={jobs:ManagerJob[];commands:ManagerCommand[]};
export const TERMINAL=new Set<ManagerJob['status']>(['complete','missed']);
export function newManager(hasEntry:boolean,hasWelfare:boolean,hasCleaning=false,hasAdmission=false):ManagerState{
 const specs:Omit<ManagerJob,'status'>[]=[
  {id:'stage',title:'Next act ready',detail:'Send the stage manager to log the next virtual cue.',role:'Stage manager',destination:'show',release:0,deadline:280},
  {id:'guest',title:'Guest information call',detail:'Ask the security lead to answer a fictional guest’s question.',role:'Security lead',destination:hasEntry?'entry':'patrol',release:24,deadline:420},
  {id:'sound',title:'Audio desk cue',detail:'Send the sound chief to check the simulated show channel.',role:'Sound chief',destination:'show',release:48,deadline:560},
  {id:'site',title:'Production check',detail:'The safety officer needs to acknowledge a game-only readiness card.',role:'Safety officer',destination:'patrol',release:72,deadline:640},
  {id:'welfare',title:hasWelfare?'Welfare desk check-in':'Guest services check-in',detail:hasWelfare?'Log a check at your placed virtual welfare station.':'No welfare station installed. Check in at a generic game waypoint.',role:'Welfare lead',destination:hasWelfare?'welfare':'patrol',release:96,deadline:760},
  {id:'handover',title:'End-of-set handover',detail:'Jim needs to hand over the virtual stage.',role:'Gaffer',destination:'show',release:144,deadline:920}
 ];
 if(hasAdmission)specs.push({id:'gate-open',title:'Open the virtual guest gates',detail:'Send the security lead to open your installed game entrance. Visitors will then check in; the preview closes later.',role:'Security lead',destination:'entry',release:0,deadline:320});
 if(hasCleaning)specs.push(
  {id:'clean-sweep',title:'Litter sweep',detail:'Send the cleaning lead to collect the virtual litter around the audience area.',role:'Cleaning lead',destination:'cleanup',release:36,deadline:540},
  {id:'clean-final',title:'Final clean before strike',detail:'Send the cleaning lead to the installed waste area for the final litter clear and site handover.',role:'Cleaning lead',destination:'waste',release:580,deadline:1120}
 );
 return {jobs:specs.map(j=>({...j,status:j.release===0?'open':'scheduled'})),commands:[]};
}
export function advanceManager(m:ManagerState,tick:number){
 for(const j of m.jobs){if(j.physical)continue;if(!TERMINAL.has(j.status)&&tick>=j.deadline)j.status='missed';else if(j.status==='scheduled'&&tick>=j.release)j.status='open';}
}
export function activeJob(m:ManagerState|undefined,personId:string){
 return m?.jobs.find(j=>j.personId===personId&&(j.status==='assigned'||j.status==='on-site'));
}
export function assignManager(m:ManagerState,tick:number,jobId:string,personId:string,role:string,record=true):string{
 const j=m.jobs.find(j=>j.id===jobId);if(!j||j.status!=='open'||tick>=j.deadline)return 'That call is no longer open.';
 if(j.role!==role)return 'Wrong department for this call. Choose the '+j.role.toLowerCase()+'.';
 if(activeJob(m,personId))return 'That crew member is already on a job.';
 j.personId=personId;j.status='assigned';if(record)m.commands.push({tick,jobId,personId});return '';
}
export function finishManagerJob(j:ManagerJob,tick:number){if(!j.physical&&j.status==='on-site'&&tick<j.deadline){j.status='complete';j.completedAt=tick;}}
export function managerResult(m:ManagerState){
 const complete=m.jobs.filter(j=>j.status==='complete').length,missed=m.jobs.filter(j=>j.status==='missed').length;
 return {complete,missed,total:m.jobs.length,score:Math.round(100*complete/m.jobs.length),finished:complete+missed===m.jobs.length};
}

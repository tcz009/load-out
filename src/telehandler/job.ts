/** Fictional in-game training. These values are not real machine operating guidance. */
export const START_Z=-2.2, PICKUP_Z=2.6, BARRIER_Z=5.05, BARRIER_HALF=.23, BARRIER_TOP=.86, TARGET_Z=8.5, TARGET_TOP=.68, PALLET_HALF=.42, PALLET_BELOW_SOCKET=.13, MAX_DRIVE=1.70;
const SLIDE=4.652;
export type TeleScenario={id:string;title:string;location:string;description:string;pickup:number;barrier:number;barrierTop:number;target:number;targetTop:number;stop:number;startX?:number;startZ?:number;startHeading?:number;surface:'yard'|'field'|'arena'|'night'|'foh';cargo:'case'|'trackway'|'rack'|'ballast'|'mojo';par:number};
export const TELE_SCENARIOS:TeleScenario[]=[
 {id:'TH001',title:'Over the Barrier',location:'Training yard',description:'Learn low pickup, a reach over the barrier and a controlled landing.',pickup:PICKUP_Z,barrier:BARRIER_Z,barrierTop:BARRIER_TOP,target:TARGET_Z,targetTop:TARGET_TOP,stop:MAX_DRIVE,surface:'yard',cargo:'case',par:75},
 {id:'TH002',title:'Festival Trackway Drop',location:'Festival field',description:'Deliver the ground-protection load across a service barrier to a low landing pad.',pickup:2.3,barrier:4.8,barrierTop:.68,target:7.65,targetTop:.22,stop:1.5,startX:-3.5,startZ:-5.6,startHeading:.55,surface:'field',cargo:'trackway',par:85},
 {id:'TH003',title:'High Deck Delivery',location:'Indoor arena',description:'Reach the raised stage loading platform with touring equipment.',pickup:2.5,barrier:5.15,barrierTop:1.08,target:8.55,targetTop:1.35,stop:1.7,startX:3.2,startZ:-5.6,startHeading:-.5,surface:'arena',cargo:'rack',par:100},
 {id:'TH004',title:'Last Lift Under Floodlights',location:'Night festival strike',description:'Clear the taller barrier, reach the far bay with ballast and retract to finish.',pickup:2.65,barrier:5.4,barrierTop:1.25,target:9.1,targetTop:.85,stop:1.7,startX:-3.6,startZ:-5.6,startHeading:.55,surface:'night',cargo:'ballast',par:115},
];
export const FOH_SCENARIO:TeleScenario={id:'TH005',title:'Two-Storey FOH Delivery',location:'Festival front of house',description:'Two separate touring loads for the upper FOH deck. Deliver sound, then lighting and return to the painted bay.',pickup:2.45,barrier:5.4,barrierTop:.75,target:7.8,targetTop:3.04,stop:1.7,startX:0,startZ:-3.9,startHeading:0,surface:'foh',cargo:'rack',par:180};
export const MOJO_SCENARIO:TeleScenario={...TELE_SCENARIOS[1],id:'TH006',title:'Stage Barrier Crew Handover',location:'Outdoor stage',description:'Deliver the barrier stillage, clear the machine, then hand over to both receiving crew.',cargo:'mojo',startX:0,startZ:-4,startHeading:0,par:110};
export const TELE_CHALLENGES=[...TELE_SCENARIOS,FOH_SCENARIO,MOJO_SCENARIO];
export const FOH_PARK_Z=-3.9;
export function teleScenario(id:string|undefined){return TELE_CHALLENGES.find(s=>s.id===id)??TELE_SCENARIOS[0];}
export type Pose={z:number;lift:number;extension:number;x?:number;heading?:number};
export type Phase='collect'|'carry'|'retract'|'return'|'handover'|'complete';
export type Job={scenarioId:string;pose:Pose;phase:Phase;cue:'start'|'reach'|'target'|'return'|null;message:string;delivered?:number;};
export const initialJob=(scenarioId=TELE_SCENARIOS[0].id):Job=>({scenarioId:teleScenario(scenarioId).id,pose:{z:teleScenario(scenarioId).startZ??START_Z,lift:0,extension:0,x:teleScenario(scenarioId).startX??0,heading:teleScenario(scenarioId).startHeading??0},phase:'collect',cue:'start',...(scenarioId===FOH_SCENARIO.id?{delivered:0}:{}),message:'Drive up to the pallet. Keep the forks low, then pick it up.'});
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export const boundedPose=(p:Pose,s=TELE_SCENARIOS[0]):Pose=>{
 const x=clamp(p.x??0,-6.0,6.0), heading=wrap(p.heading??0);
 // Keep the central approach stop, but leave the surrounding yard open to driving.
 return {x,heading,z:clamp(p.z,-6.8,s.id==='TH001'?s.stop:s.barrier+3.4),lift:clamp(p.lift,0,s.surface==='foh'?35:25),extension:clamp(p.extension,0,1)};
};
export function socket(p:Pose){
 const a=p.lift*Math.PI/180,arm=3.54+SLIDE*p.extension,h=p.heading??0, reach=-1.39+arm*Math.cos(a)+.85;
 return {x:(p.x??0)+Math.sin(h)*reach,z:p.z+Math.cos(h)*reach,y:1.74+arm*Math.sin(a)-1.485};
}
export const aligned=(p:Pose)=>Math.abs(wrap(p.heading??0))<.16;
export function drive(job:Job,throttle:number,steer:number,dt:number):Job{
 const p=job.pose;const direction=throttle || (steer ? .48 : 0);if(!direction)return job;
 const speed=(job.scenarioId==='TH001'?1.05:job.phase==='carry'?1.55:2.05)*direction;
 const h=wrap((p.heading??0)+steer*(throttle<0?-1:1)*.88*dt);
 const mid=(p.heading??0)+wrap(h-(p.heading??0))/2;
 return move(job,{...p,x:(p.x??0)+Math.sin(mid)*speed*dt,z:p.z+Math.cos(mid)*speed*dt,heading:h});
}
export function carrying(job:Job){return job.phase==='carry';}
export function atLanding(p:Pose,scenario=TELE_SCENARIOS[0]){const s=socket(p);return aligned(p)&&Math.abs(s.x)<.33&&Math.abs(s.z-scenario.target)<.38&&s.y-PALLET_BELOW_SOCKET>=scenario.targetTop-.011&&s.y-PALLET_BELOW_SOCKET<=scenario.targetTop+.18;}
function blocked(p:Pose,phase:Phase,prior:Pose,c:TeleScenario):string{
 const s=socket(p),loaded=phase==='carry',nose=s.z+(loaded?PALLET_HALF:.33),x=p.x??0,h=p.heading??0;
 const moving=Math.abs(p.z-prior.z)+Math.abs(x-(prior.x??0))+Math.abs(wrap(h-(prior.heading??0)))>.001;
 if(moving&&Math.abs(x)<1.3&&prior.z<=c.stop+.001&&p.z>c.stop+.001)return 'At the yellow stop line. Raise the boom to reach over.';
 if(moving&&(p.extension>.035||p.lift>18))return 'Retract the boom and lower it before driving.';
 if(phase==='retract'&&moving)return 'The load is down. Retract the boom before driving.';
 // Keep the simulated chassis inside the fenced yard and out of the central barrier and landing deck.
 const bodyHalfX=1.05+1.27*Math.abs(Math.sin(h)),bodyHalfZ=1.05+1.27*Math.abs(Math.cos(h));
 if(Math.abs(x)+bodyHalfX>7.45||p.z-bodyHalfZ<-9.4||p.z+bodyHalfZ>13.5)return 'Keep the machine inside the yard.';
 if(Math.abs(x)<1.52+bodyHalfX&&Math.abs(p.z-c.barrier)<BARRIER_HALF+bodyHalfZ)return 'Keep the chassis clear of the barrier. Use the boom to reach over.';
 if(c.id===FOH_SCENARIO.id&&Math.abs(x)<3.1+bodyHalfX&&p.z+bodyHalfZ>c.target-.68)return 'Keep the chassis clear of the FOH deck.';
 if(Math.abs(x)<1.15+bodyHalfX&&Math.abs(p.z-c.target)<.66+bodyHalfZ)return 'Keep the chassis clear of the loading deck.';
 if(Math.abs(s.x)<1.75&&nose>=c.barrier-BARRIER_HALF&&s.z-.56<=c.barrier+BARRIER_HALF&&s.y-(loaded?PALLET_BELOW_SOCKET:.07)<c.barrierTop+.035)return loaded?'Raise the pallet to clear the barrier.':'Raise the empty forks to clear the barrier.';
 if(loaded&&Math.abs(s.x)<1.5&&s.z+PALLET_HALF>=c.target-.68&&s.z-PALLET_HALF<=c.target+.68&&s.y-PALLET_BELOW_SOCKET<c.targetTop)return 'The pallet is at the platform height. Line it up, then set it down.';
 if(phase==='retract'&&p.lift>prior.lift+.01&&s.z+.29>c.target-.40&&s.y>c.targetTop+.18)return 'Back the forks out from under the pallet first.';
 return '';
}
export function move(job:Job,requested:Pose):Job{
 if(job.phase==='complete'||job.phase==='handover')return job;
 const c=teleScenario(job.scenarioId),from=job.pose,to=boundedPose({...from,...requested},c);
 const count=Math.max(1,Math.ceil(Math.max(Math.abs((to.x??0)-(from.x??0))/.025,Math.abs(wrap((to.heading??0)-(from.heading??0)))/.025,Math.abs(to.z-from.z)/.025,Math.abs(to.lift-from.lift)/.16,Math.abs(to.extension-from.extension)/.006)));let safe=from,msg='';
 for(let i=1;i<=count;i++){const t=i/count,next={x:(from.x??0)+((to.x??0)-(from.x??0))*t,heading:wrap((from.heading??0)+wrap((to.heading??0)-(from.heading??0))*t),z:from.z+(to.z-from.z)*t,lift:from.lift+(to.lift-from.lift)*t,extension:from.extension+(to.extension-from.extension)*t};msg=blocked(next,job.phase,safe,c);if(msg)break;safe=next;}
 const stowed=job.phase==='retract'&&safe.extension<.025&&socket(safe).z<c.barrier-.32;
 if(c.id===FOH_SCENARIO.id){
  if(stowed)return {...job,pose:safe,phase:'return',cue:null,message:'Load handed over. Return to the painted bay to '+((job.delivered??0)===FOH_LOADS.length?'finish the shift.':'collect the next case.')};
  if(job.phase==='return'&&Math.abs(safe.z-FOH_PARK_Z)<.24&&Math.abs(safe.x??0)<.35&&aligned(safe)&&safe.lift<2&&safe.extension<.025){
   const done=(job.delivered??0)===FOH_LOADS.length;
   return {...job,pose:safe,phase:done?'complete':'collect',cue:null,message:done?'Both FOH cases received upstairs. Machine back in its bay. Nice one.':'Lighting case ready on the collection pad.'};
  }
 }
 if(stowed&&c.id===MOJO_SCENARIO.id)return {...job,pose:safe,phase:'handover',cue:null,message:'Machine clear. Both barrier crew are waiting for the handover.'};
 const complete=stowed;
 return {...job,pose:safe,phase:complete?'complete':job.phase,cue:complete?'return':null,message:complete?'Shift complete. Pallet landed and boom stowed.':msg};
}
export function handlePallet(job:Job):Job{
 const c=teleScenario(job.scenarioId);
 if(job.phase==='handover'&&c.id===MOJO_SCENARIO.id)return {...job,phase:'complete',cue:'return',message:'Both crew received the barrier stillage. Shift complete.'};
 if(job.phase==='collect'){const s=socket(job.pose);if(!aligned(job.pose)||Math.abs(s.x)>.30||Math.abs(s.z-c.pickup)>.25||Math.abs(s.y-.255)>.14)return {...job,cue:null,message:'Line the low forks up with the pallet slots first.'};return {...job,phase:'carry',cue:'reach',message:'Pallet on. Steer into the marked approach lane and drive to the yellow stop line, raise, then extend.'};}
 if(job.phase==='carry'){if(!atLanding(job.pose,c))return {...job,cue:null,message:'Centre the pallet over the blue bay and lower it onto the deck.'};return {...job,phase:'retract',...(c.id===FOH_SCENARIO.id?{delivered:(job.delivered??0)+1}:{}),cue:'target',message:'Pallet down. Back the forks out, raise them to clear the barrier, then retract.'};}
 return job;
}
export const FOH_LOADS=[{id:'sound',label:'Sound desk case'},{id:'lighting',label:'Lighting desk case'}] as const;
const TELE_SAVE='loadout.telehandler.shifts.v1';
export type TeleProgress=Record<string,{completions:number;best:number}>;
export function readTeleProgress(storage?:Pick<Storage,'getItem'>):TeleProgress{try{const s=storage??localStorage,raw=JSON.parse(s.getItem(TELE_SAVE)||'{}');const out:TeleProgress={};for(const c of TELE_CHALLENGES){const r=raw?.[c.id];if(r&&Number.isFinite(r.completions)&&r.completions>0&&Number.isFinite(r.best)&&r.best>=0)out[c.id]={completions:Math.floor(r.completions),best:r.best};}return out;}catch{return {};}}
export function recordTeleProgress(id:string,time:number){try{const p=readTeleProgress(),prev=p[id];p[id]={completions:(prev?.completions??0)+1,best:Math.min(prev?.best??Infinity,time)};localStorage.setItem(TELE_SAVE,JSON.stringify(p));}catch{/* optional saves */}}

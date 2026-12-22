/** Fictional in-game training. These values are not real machine operating guidance. */
export const START_Z=-2.2, PICKUP_Z=2.6, BARRIER_Z=5.05, BARRIER_HALF=.23, BARRIER_TOP=.86, TARGET_Z=8.5, TARGET_TOP=.68, PALLET_HALF=.42, PALLET_BELOW_SOCKET=.13, MAX_DRIVE=1.70;
const SLIDE=4.652;
export type TeleScenario={id:string;title:string;location:string;description:string;pickup:number;barrier:number;barrierTop:number;target:number;targetTop:number;stop:number;surface:'yard'|'field'|'arena'|'night';cargo:'case'|'trackway'|'rack'|'ballast';par:number};
export const TELE_SCENARIOS:TeleScenario[]=[
 {id:'TH001',title:'Over the Barrier',location:'Training yard',description:'Learn low pickup, a reach over the barrier and a controlled landing.',pickup:PICKUP_Z,barrier:BARRIER_Z,barrierTop:BARRIER_TOP,target:TARGET_Z,targetTop:TARGET_TOP,stop:MAX_DRIVE,surface:'yard',cargo:'case',par:75},
 {id:'TH002',title:'Festival Trackway Drop',location:'Festival field',description:'Deliver the ground-protection load across a service barrier to a low landing pad.',pickup:2.3,barrier:4.8,barrierTop:.68,target:7.65,targetTop:.22,stop:1.5,surface:'field',cargo:'trackway',par:85},
 {id:'TH003',title:'High Deck Delivery',location:'Indoor arena',description:'Reach the raised stage loading platform with touring equipment.',pickup:2.5,barrier:5.15,barrierTop:1.08,target:8.55,targetTop:1.35,stop:1.7,surface:'arena',cargo:'rack',par:100},
 {id:'TH004',title:'Last Lift Under Floodlights',location:'Night festival strike',description:'Clear the taller barrier, reach the far bay with ballast and retract to finish.',pickup:2.65,barrier:5.4,barrierTop:1.25,target:9.1,targetTop:.85,stop:1.7,surface:'night',cargo:'ballast',par:115},
];
export function teleScenario(id:string|undefined){return TELE_SCENARIOS.find(s=>s.id===id)??TELE_SCENARIOS[0];}
export type Pose={z:number;lift:number;extension:number};
export type Phase='collect'|'carry'|'retract'|'complete';
export type Job={scenarioId:string;pose:Pose;phase:Phase;cue:'start'|'reach'|'target'|'return'|null;message:string;};
export const initialJob=(scenarioId=TELE_SCENARIOS[0].id):Job=>({scenarioId:teleScenario(scenarioId).id,pose:{z:START_Z,lift:0,extension:0},phase:'collect',cue:'start',message:'Drive up to the pallet. Keep the forks low, then pick it up.'});
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
export const boundedPose=(p:Pose,s=TELE_SCENARIOS[0]):Pose=>({z:clamp(p.z,START_Z,s.stop),lift:clamp(p.lift,0,25),extension:clamp(p.extension,0,1)});
export function socket(p:Pose){const a=p.lift*Math.PI/180,arm=3.54+SLIDE*p.extension;return {z:p.z-1.39+arm*Math.cos(a)+.85,y:1.74+arm*Math.sin(a)-1.485};}
export function carrying(job:Job){return job.phase==='carry';}
export function atLanding(p:Pose,scenario=TELE_SCENARIOS[0]){const s=socket(p);return Math.abs(s.z-scenario.target)<.38&&s.y-PALLET_BELOW_SOCKET>=scenario.targetTop-.011&&s.y-PALLET_BELOW_SOCKET<=scenario.targetTop+.18;}
function blocked(p:Pose,phase:Phase,prior:Pose,c:TeleScenario):string{
 const s=socket(p),loaded=phase==='carry',nose=s.z+(loaded?PALLET_HALF:.33);
 if(nose>=c.barrier-BARRIER_HALF&&s.z-.56<=c.barrier+BARRIER_HALF&&s.y-(loaded?PALLET_BELOW_SOCKET:.07)<c.barrierTop+.035)return loaded?'Raise the pallet to clear the barrier.':'Raise the empty forks to clear the barrier.';
 if(loaded&&s.z+PALLET_HALF>=c.target-.68&&s.z-PALLET_HALF<=c.target+.68&&s.y-PALLET_BELOW_SOCKET<c.targetTop)return 'The pallet is at the platform height. Line it up, then set it down.';
 if(phase==='retract'&&p.z>prior.z+.001)return 'The load is down. Retract the boom before moving forward.';
 if(Math.abs(p.z-prior.z)>.001&&(p.extension>.035||p.lift>18))return 'Retract the boom and lower it before driving.';
 if(phase==='retract'&&p.lift>prior.lift+.01&&s.z+.29>c.target-.40&&s.y>c.targetTop+.18)return 'Back the forks out from under the pallet first.';
 return '';
}
export function move(job:Job,requested:Pose):Job{
 if(job.phase==='complete')return job;
 const c=teleScenario(job.scenarioId),from=job.pose,to=boundedPose(requested,c);
 const count=Math.max(1,Math.ceil(Math.max(Math.abs(to.z-from.z)/.025,Math.abs(to.lift-from.lift)/.16,Math.abs(to.extension-from.extension)/.006)));let safe=from,msg='';
 for(let i=1;i<=count;i++){const t=i/count,next={z:from.z+(to.z-from.z)*t,lift:from.lift+(to.lift-from.lift)*t,extension:from.extension+(to.extension-from.extension)*t};msg=blocked(next,job.phase,safe,c);if(msg)break;safe=next;}
 const complete=job.phase==='retract'&&safe.extension<.025&&socket(safe).z<c.barrier-.32;
 return {...job,pose:safe,phase:complete?'complete':job.phase,cue:complete?'return':null,message:complete?'Shift complete. Pallet landed and boom stowed.':msg};
}
export function handlePallet(job:Job):Job{
 const c=teleScenario(job.scenarioId);
 if(job.phase==='collect'){const s=socket(job.pose);if(Math.abs(s.z-c.pickup)>.25||Math.abs(s.y-.255)>.14)return {...job,cue:null,message:'Line the low forks up with the pallet slots first.'};return {...job,phase:'carry',cue:'reach',message:'Pallet on. Drive to the yellow stop line, raise, then extend.'};}
 if(job.phase==='carry'){if(!atLanding(job.pose,c))return {...job,cue:null,message:'Centre the pallet over the blue bay and lower it onto the deck.'};return {...job,phase:'retract',cue:'target',message:'Pallet down. Back the forks out, raise them to clear the barrier, then retract.'};}
 return job;
}
const TELE_SAVE='loadout.telehandler.shifts.v1';
export type TeleProgress=Record<string,{completions:number;best:number}>;
export function readTeleProgress(storage?:Pick<Storage,'getItem'>):TeleProgress{try{const s=storage??localStorage,raw=JSON.parse(s.getItem(TELE_SAVE)||'{}');const out:TeleProgress={};for(const c of TELE_SCENARIOS){const r=raw?.[c.id];if(r&&Number.isFinite(r.completions)&&r.completions>0&&Number.isFinite(r.best)&&r.best>=0)out[c.id]={completions:Math.floor(r.completions),best:r.best};}return out;}catch{return {};}}
export function recordTeleProgress(id:string,time:number){try{const p=readTeleProgress(),prev=p[id];p[id]={completions:(prev?.completions??0)+1,best:Math.min(prev?.best??Infinity,time)};localStorage.setItem(TELE_SAVE,JSON.stringify(p));}catch{/* optional saves */}}

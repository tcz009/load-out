
/** Simplified in-game exercise. These values are not machine operating guidance. */
export const START_Z = -2.2;
export const PICKUP_Z = 2.6;
export const BARRIER_Z = 5.05;
export const BARRIER_HALF = .23;
export const BARRIER_TOP = .86;
export const TARGET_Z = 8.5;
export const TARGET_TOP = .68;
export const PALLET_HALF = .42;
export const PALLET_BELOW_SOCKET = .13;
export const MAX_DRIVE = 1.70;
const SLIDE = 4.652; // two × 2.326 in the supplied T9 rig, in metres
export type Pose = { z: number; lift: number; extension: number };
export type Phase = 'collect' | 'carry' | 'retract' | 'complete';
export type Job = { pose: Pose; phase: Phase; cue: 'start' | 'reach' | 'target' | 'return' | null; message: string; };
export const initialJob = (): Job => ({
  pose: { z: START_Z, lift: 0, extension: 0 }, phase:'collect',cue:'start',
  message:'Drive up to the pallet. Keep the forks low, then pick it up.',
});
const clamp = (v:number,a:number,b:number) => Math.min(b,Math.max(a,v));
export const boundedPose = (p:Pose):Pose => ({z:clamp(p.z,START_Z,MAX_DRIVE), lift:clamp(p.lift,0,25),extension:clamp(p.extension,0,1)});
/** Local T9 boom pivot and default ForkSocket; attachment counter-rotates to stay horizontal. */
export function socket(p:Pose) {
  const a=p.lift*Math.PI/180;
  const arm=3.54+SLIDE*p.extension;
  return {z:p.z-1.39+arm*Math.cos(a)+.85,y:1.74+arm*Math.sin(a)-1.485};
}
export function carrying(job:Job):boolean {return job.phase==='carry';}
export function atLanding(p:Pose):boolean {
  const s=socket(p);
  return Math.abs(s.z-TARGET_Z) < .38 && s.y-PALLET_BELOW_SOCKET >= TARGET_TOP-.011 && s.y-PALLET_BELOW_SOCKET <= TARGET_TOP+.18;
}
function blocked(p:Pose,phase:Phase,prior:Pose):string {
  const s=socket(p), loaded=phase==='carry';
  const nose=s.z+(loaded?PALLET_HALF:.33);
  // Sweep every increment. The horizontal head cannot tunnel through the barrier,
  // including while retracting empty after delivery.
  if (nose >= BARRIER_Z-BARRIER_HALF && s.z-.56 <= BARRIER_Z+BARRIER_HALF && s.y-(loaded?PALLET_BELOW_SOCKET:.07) < BARRIER_TOP+.035) {
    return loaded?'Raise the pallet to clear the barrier.':'Raise the empty forks to clear the barrier.';
  }
  if (loaded && s.z+PALLET_HALF >= TARGET_Z-.68 && s.z-PALLET_HALF <= TARGET_Z+.68 && s.y-PALLET_BELOW_SOCKET<TARGET_TOP) {
    return 'The pallet is at the platform height. Line it up, then set it down.';
  }
  if (phase==='retract' && p.z>prior.z+.001) return 'The load is down. Retract the boom before moving forward.';
  // Allow a little straight, low-speed motion only with the boom retracted.
  if (Math.abs(p.z-prior.z)>.001 && (p.extension>.035 || p.lift>18)) return 'Retract the boom and lower it before driving.';
  // After unloading retract away from the deposited case rather than lifting through it.
  if (phase==='retract' && p.lift>prior.lift+.01 && s.z+.29>TARGET_Z-.40 && s.y>TARGET_TOP+.18) return 'Back the forks out from under the pallet first.';
  return '';
}
export function move(job:Job, requested:Pose):Job {
  if (job.phase==='complete') return job;
  const from=job.pose,to=boundedPose(requested);
  const count=Math.max(1,Math.ceil(Math.max(Math.abs(to.z-from.z)/.025,Math.abs(to.lift-from.lift)/.16,Math.abs(to.extension-from.extension)/.006)));
  let safe=from, msg='';
  for(let i=1;i<=count;i++){
    const t=i/count, next = {z:from.z+(to.z-from.z)*t,lift:from.lift+(to.lift-from.lift)*t,extension:from.extension+(to.extension-from.extension)*t};
    msg=blocked(next,job.phase,safe);
    if(msg)break;
    safe=next;
  }
  const complete=job.phase==='retract'&&safe.extension<.025&&socket(safe).z<BARRIER_Z-.32;
  return {...job,pose:safe,phase:complete?'complete':job.phase,cue:complete?'return':null,message:complete?'Shift complete. Pallet landed and boom stowed.':msg};
}
export function handlePallet(job:Job):Job {
  if(job.phase==='collect'){
    const s=socket(job.pose);
    if(Math.abs(s.z-PICKUP_Z)>.25 || Math.abs(s.y-.255)>.14)
      return {...job,cue:null,message:'Line the low forks up with the pallet slots first.'};
    return {...job,phase:'carry',cue:'reach',message:'Pallet on. Drive to the yellow stop line, raise, then extend.'};
  }
  if(job.phase==='carry'){
    if(!atLanding(job.pose))return {...job,cue:null,message:'Centre the pallet over the blue bay and lower it onto the deck.'};
    return {...job,phase:'retract',cue:'target',message:'Pallet down. Back the forks out, raise them to clear the barrier, then retract.'};
  }
  return job;
}


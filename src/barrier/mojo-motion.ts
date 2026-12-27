/** Game-only animation beats. No real lifting or crowd-management instruction. */
import type {LogisticsJob,LogisticsState} from './logistics-plan';
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
export const smooth=(n:number)=>{n=clamp(n);return n*n*(3-2*n)};
const part=(t:number,a:number,b:number)=>smooth((t-a)/(b-a));
export type CrewBeat={stage:string;approach:number;travel:number;lift:number;open:number;walk:boolean;grip:boolean;retreat:number};
/** The reverse beat folds before the carry, not after it. */
export function crewBeat(u:number,reverse:boolean,folded:boolean):CrewBeat{
 u=clamp(u);const open=reverse?(folded?1-part(u,.16,.30):1):(folded?part(u,.73,.88):1);
 const travel=part(u,.36,.67),lift=part(u,.28,.36)*(1-part(u,.67,.73));
 const stage=u<.16?'Approach':u<.30?(reverse&&folded?'Fold down':'Take hold'):u<.36?'Lift together':u<.67?'Carry together':u<.73?'Set down':u<.88?(reverse?'Return to carrier':folded?'Unfold section':'Align gate'):'Step clear';
 return {stage,approach:part(u,0,.16),travel,lift,open,walk:u<.16||(u>=.36&&u<.67)||u>=.88,grip:u>=.16&&u<.88,retreat:part(u,.88,1)};
}
export function forkliftBeat(u:number){u=clamp(u);return {stage:u<.16?'Approach carrier':u<.30?'Lift carrier':u<.68?'Travel':u<.82?'Lower carrier':'Withdraw',approach:part(u,0,.16),lift:part(u,.16,.30),travel:part(u,.30,.68),lower:part(u,.68,.82),withdraw:part(u,.82,1)}}
/** Audience can only appear after the complete fictional build and handover. */
export function crowdReleased(job:LogisticsJob,state:LogisticsState,busy:boolean){return !busy&&state.phase==='show'&&state.handover&&state.placed.length===job.slots.length&&state.installed.length===job.slots.length&&state.bolts===0&&state.active===null;}

/** Half a stride in metres, and the walk cycle that covers ground at that
 * length. The standing foot moves back exactly as fast as the body moves on. */
export const STRIDE=.28;
export const walkPhase=(metres:number)=>metres*Math.PI/(2*STRIDE);
export const gaitSwing=(phase:number)=>Math.asin(Math.sin(phase))*2/Math.PI;

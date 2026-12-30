/** The switches for the light trial. Off unless asked for, so a job looks exactly
 * as it always has: ?look=on for the lot, or ?look=sky,shadows for just those. */
export const LOOK_STEPS=['sky','shadows','contact','materials','decals','grade','wind','glow'] as const;
export type LookStep=(typeof LOOK_STEPS)[number];
export function lookSteps(query:string):LookStep[]{const v=new URLSearchParams(query).get('look');return !v||v==='off'?[]:v==='on'?[...LOOK_STEPS]:LOOK_STEPS.filter(s=>v.split(',').includes(s));}
/** Another hour for the same field, to try the shared settings: ?look=on&light=dusk */
export function lookTime(query:string):'day'|'dusk'|'night'{const v=new URLSearchParams(query).get('light');return v==='dusk'||v==='night'?v:'day';}

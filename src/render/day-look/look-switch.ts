/** The switches for the look on Cable Crew, the job it was settled on. On unless told
 * otherwise: ?look=off is the job as it was before, and ?look=sky,shadows is just those. */
export const LOOK_STEPS=['sky','shadows','contact','materials','decals','grade','wind','glow'] as const;
export type LookStep=(typeof LOOK_STEPS)[number];
export function lookSteps(query:string):LookStep[]{const v=new URLSearchParams(query).get('look');return v==='off'?[]:!v||v==='on'?[...LOOK_STEPS]:LOOK_STEPS.filter(s=>v.split(',').includes(s));}
/** Another hour for the same field, to try the shared settings: ?look=on&light=dusk */
export function lookTime(query:string):'day'|'dusk'|'night'{const v=new URLSearchParams(query).get('light');return v==='dusk'||v==='night'?v:'day';}

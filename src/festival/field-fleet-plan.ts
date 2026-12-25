export type FieldFleetUnit='truck'|'tele';
/** The plan and first groundwork never wait for an off-screen vehicle. Prefetch
 * only ahead of the checkpoint at which that vehicle becomes part of the scene. */
export function fieldFleetRequired(step:number):FieldFleetUnit[]{const a:FieldFleetUnit[]=[];if(step>=3&&step<13)a.push('truck');if(step>=6&&step<=7)a.push('tele');return a;}
export function fieldFleetPrefetch(step:number):FieldFleetUnit[]{const a:FieldFleetUnit[]=[];if(step>=1&&step<13)a.push('truck');if(step>=4&&step<=7)a.push('tele');return a;}

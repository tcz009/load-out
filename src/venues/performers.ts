import type * as T from 'three';
import type {AudiencePosition} from '../render/event-scenery';
/** Where somebody plays, and which way they face. */
export type OnStage={position:T.Vector3;yaw:number};
/** The one place that says who a performer is. For now a figure from the crowd, seen from a distance only; the band in 3D goes in here.
 * `near` is as close as the player may bring the camera while they are on. */
export const PERFORMER={near:12} as const;
export const performers=(spots:readonly OnStage[]):AudiencePosition[]=>spots.map(p=>({...p,seated:false}));

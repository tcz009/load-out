import type {StepPoint} from '../render/crew-steps';
import {onFoot} from '../render/arrivals/crew-turns-up';
/** Maya's way to the front of house desk for the start of the show: up from the south between the vans and the fence,
 * well west of the lanes the front rows use, to their place behind the two desks
 * and the riser they stand on, facing the stage. */
export const CALL_WAY:readonly StepPoint[]=[{x:.7,z:13.1},{x:1.5,z:11},{x:1.6,z:9.36}];
/** GUESS: the show is called from behind the sound and lighting desks. */
export const callerWay=()=>onFoot(CALL_WAY,Math.PI-.12);
/** Seconds of the front rows coming in before the picture goes to them. */
export const CALL_FROM=2.6;

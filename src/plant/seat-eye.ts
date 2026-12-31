import type {PerspectiveCamera,Vector3} from 'three';
import {EYE} from './reverse-view';
/** The driver's eye in the F25's seat, in metres from the machine's own origin.
 * It stays there however high the forks are: the look may move, the head may not. */
export const SEAT_EYE={ahead:-.24,y:EYE} as const;
/** Upright, the pads cover the bottom of the screen: a wider, lower look from the
 * same seat keeps both hands above them. `k` is 1 in the seat, 0 leaning out or looking back. */
export function uprightSeat(v:{target:Vector3;fov:PerspectiveCamera['fov']},k:number){v.target.y-=.45*k;v.fov+=20*k;}

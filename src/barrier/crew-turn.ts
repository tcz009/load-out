const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** As fast as a person turns on the spot, in radians a second: half a turn takes about a third of a second. */
export const TURN_SPEED=9;
/** Turn a body part of the way from one heading to another, easing in but never
 * faster than a person. Easing alone starts a half turn at double that speed. */
export const turnTowards=(from:number,to:number,dt:number,speed=TURN_SPEED,ease=1)=>{const step=speed*dt;return from+Math.max(-step,Math.min(step,wrap(to-from)*ease));};
export const facingTo=(from:number,to:number)=>Math.abs(wrap(to-from))<.06;

import type {HandInput} from './hand-drive';
import {EDGE} from './wheelie-plan';
import type {Hands} from './wheelie-shift';
/** Plays the player's part with the player's own stick and button: follow the
 * arrow, slow down for the mark, press when it lights. For checks, not for show. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export function wheelieHand(h:Pick<Hands,'kind'|'label'|'to'|'body'|'route'|'goal'|'fit'|'back'|'verb'|'ready'|'hold'>|null,tick:number):HandInput{
 const none={throttle:0,steer:0,spray:false};if(!h)return none;
 if(h.kind==='signal')return {...none,spray:h.hold||tick%12<4};
 const wrong=h.kind==='feet'&&!!h.label&&!h.to.endsWith(h.label);
 if(h.ready&&!wrong&&Math.abs(h.body.speed)<.5&&(h.kind==='feet'||h.fit.on))return {...none,spray:h.hold||tick%12<4};
 const b=h.body,last=h.route.length<2,wait=!last&&!h.back&&h.kind==='push'&&h.route[0][1]>3&&h.route[0][1]<EDGE&&Math.abs(h.route[0][0]-b.x)<.9&&b.z>h.route[0][1]-.35,[x,z]=last?[h.goal.x,h.goal.z]:h.route[0],dx=x-b.x,dz=z-b.z,d=Math.hypot(dx,dz);
 // At the edge with a pod still to come: stand square and let it.
 if(wait){const by=turn(-b.yaw);return {throttle:0,steer:clamp(-by*2.2,-1,1),spray:false};}
 if(h.back)return {throttle:-1,steer:0,spray:false};
 if(last&&d<(h.kind==='push'?.3:.16)){const by=turn(h.goal.yaw-b.yaw);return {throttle:0,steer:clamp(-by*2.2,-1,1),spray:false};}
 // A little past the mark: come straight back to it.
 const by=turn(Math.atan2(dx,dz)-b.yaw);if(last&&h.kind==='push'&&d<1.1&&Math.abs(by)>2.2)return {throttle:-.6,steer:0,spray:false};
 const straight=clamp(1.25-Math.abs(by)*1.3,0,1),most=last?clamp(d*(h.kind==='push'?.75:.95),.24,1):1;return {throttle:straight*most,steer:clamp(-by*2.1,-1,1),spray:false};
}

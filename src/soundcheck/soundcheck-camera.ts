import * as T from 'three';
import {BOX} from '../changeover/changeover-plan';
import {aimAt} from '../plant/lamp-focus';
import {LIGHTS} from './soundcheck-lights';
import type {Channel,Fault,LightFault} from './soundcheck-plan';
import {DESK_SPOT,JACKS,MICS,PLAYERS,V,knobAt,lampSpot,spotFor} from './soundcheck-stage';
/** Where the picture is taken from while hands are at work, and how it keeps clear of heads on a walk. */
export type Shot={eye:T.Vector3;target:T.Vector3;fov:number};
/** From the thing in the hand: metres to the left of whoever holds it, back towards them, and up. The right hand does the
 * work, so the picture is over the left shoulder. One place does for every fix: found by trying some hundreds at every fault,
 * and tests/soundcheck-camera.test.ts holds it to that. */
export type From={left:number;back:number;up:number};
export const FROM:From={left:.6,back:.35,up:.7};
/** At the desk the head is nearer the hand, so a little further out. */const AT_DESK:From={left:.8,back:.35,up:.7};
/** What the hand is on, and which way the person faces. */
export function workPoint(f:Fault|LightFault,ch:Channel|null,lamp:number|null):{at:T.Vector3;yaw:number}{
 if(lamp!==null){const l=LIGHTS[lamp],a=aimAt(l),b=f==='colour'?-.27:.3;return {at:V(l.x-Math.sin(a.pan)*b,l.y-.05,l.z+Math.cos(a.pan)*b),yaw:f==='colour'?lampSpot(lamp,true).yaw:Math.PI-a.pan};}
 if(f==='dead')return {at:V(BOX.x,.66,BOX.z+.05),yaw:spotFor('box',ch!).yaw};
 return {at:ch==='drums'||ch==='voice'?V(MICS[ch].x,1.1,MICS[ch].z):JACKS[ch as keyof typeof JACKS].at.clone(),yaw:spotFor('source',ch!).yaw};
}
export function handsShot(f:Fault|Exclude<LightFault,'aim'>,ch:Channel|null,lamp:number|null,aspect:number,from:From=FROM):Shot{
 const {at,yaw}=workPoint(f,ch,lamp);return frame(at,yaw,aspect,from);
}
function frame(at:T.Vector3,yaw:number,aspect:number,from:From):Shot{
 const tall=aspect<.8,k=tall?1.12:1,s=Math.sin(yaw),c=Math.cos(yaw),fov=tall?58:46,eye=V(at.x+(c*from.left-s*from.back)*k,at.y+from.up*k,at.z+(-s*from.left-c*from.back)*k),target=at.clone();
 // Sideways the pad lies over the bottom right, so the hands go left of the middle.
 if(!tall){const way=at.clone().sub(eye),far=way.length();target.addScaledVector(V(-way.z,0,way.x).normalize(),.26*Math.tan(fov*Math.PI/360)*aspect*far).add(V(0,-.1*far*Math.tan(fov*Math.PI/360),0));}
 return {eye,target,fov};
}
/** At the sound desk with a hand on a knob. */
export function knobShot(ch:Channel,aspect:number,from:From=AT_DESK):Shot{return frame(knobAt(ch),DESK_SPOT.yaw,aspect,from);}
/** How steeply to look down on somebody walking, so that nobody else's head comes between: `way` is where the picture looks,
 * `far` how far back it is, `low` how steep it would be with nobody there. */
const HEAD=2.05,LOOK=1.35;
export function clearOver(at:{x:number;z:number},way:number,far:number,low:number):number{
 let most=low;for(const p of PLAYERS){const dx=p.x-at.x,dz=p.z-at.z,back=-(dx*Math.sin(way)+dz*Math.cos(way)),aside=Math.abs(dx*Math.cos(way)-dz*Math.sin(way));if(back<.05||back>far+.7||aside>.95)continue;
  const need=Math.min(1.2,Math.atan2(HEAD-LOOK,Math.max(.05,Math.min(back,far)-.3))),w=T.MathUtils.smoothstep(.95-aside,0,.4)*T.MathUtils.smoothstep(back,.05,.35);most=Math.max(most,low+(need-low)*w);}
 return most;
}

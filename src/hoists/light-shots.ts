import * as T from 'three';
import {fitShot,type Shot} from '../render/fit-shot';
import {aimAt,landing} from '../plant/lamp-focus';
import {HALL,HANG,lampAt,type LampPlan,type ShiftPlan} from './truss-plan';
/** Where the picture is taken from while a light is pointed, and when they all come on at the end. */
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
/** Which side of the light its cross is, + to the right. The picture is taken from there, and the mate keeps to the other. */
export const crossSide=(l:Pick<LampPlan,'x'|'mark'>)=>l.mark.x<l.x?-1:1;
/** What has to be seen while pointing: the top of the head, the hands on the light, and the whole of the cross. */
export function aimPoints(plan:ShiftPlan,lamp:number,x:number){
 const l=lampAt(plan,lamp,x),pan=aimAt(l).pan,h={x:x-.5*Math.sin(pan),z:.5*Math.cos(pan)},r=plan.focus.ring+.1,m=l.mark;
 return [V(h.x-.24,1.84,h.z),V(h.x+.24,1.84,h.z),V(x-.32,l.y-.12,0),V(x+.32,l.y-.12,0),V(m.x-r,0,m.z),V(m.x+r,0,m.z),V(m.x,0,m.z-r),V(m.x,0,m.z+r)];
}
export function aimShot(plan:ShiftPlan,lamp:number,x:number,aspect:number,zoom=1):Shot{
 const tall=aspect<.8,side=crossSide(plan.lamps[lamp]),turn=tall?.5:.62;
 return fitShot(aimPoints(plan,lamp,x),V(-side*Math.sin(turn),tall?-.5:-.36,-Math.cos(turn)),tall?56:46,aspect,tall?{x:[-.86,.86],y:[-.5,.58]}:{x:[-.8,.62],y:[-.86,.56]},zoom);
}
/** Every light up at its line, where each one lands, and whoever has just come down the rope. */
export function resultPoints(plan:ShiftPlan,hung:readonly {x:number;aim:{pan:number;tilt:number}}[],y:number,who:{x:number;z:number}|null){
 const points=hung.flatMap((w,i)=>{const l=lampAt(plan,i,w.x,y),p=landing(l,w.aim);return [V(w.x,y+.3,0),V(p.x-.7,0,p.z),V(p.x+.7,0,p.z)];});
 if(who)points.push(V(who.x-.35,1.95,who.z),V(who.x+.35,1.95,who.z),V(who.x,.9,who.z));return points;
}
/** Square on if the hall is deep enough, otherwise turned towards the far end of the run until everything is in. */
export function resultShot(plan:ShiftPlan,hung:Parameters<typeof resultPoints>[1],y:number,who:{x:number;z:number}|null,aspect:number):Shot{
 const tall=aspect<.8,points=resultPoints(plan,hung,y,who),frame=tall?{x:[-.94,.94],y:[-.08,.74]} as const:{x:[-.95,.04],y:[-.9,.7]} as const;let last!:Shot;
 for(let turn=0;turn<1.3;turn+=.05)for(const side of [-1,1]){const s=fitShot(points,V(side*Math.sin(turn),tall?-.1:-.06,-Math.cos(turn)),tall?70:58,aspect,frame),e=s.eye;if(!last)last=s;if(e.x>HALL.x0+.6&&e.x<HALL.x1-.6&&e.z<HALL.z1-.8&&e.y>.5&&e.y<HALL.h-.5)return s;}
 return last;
}

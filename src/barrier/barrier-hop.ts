import * as T from 'three';
import type {CrewSkin} from '../render/crew-skin';
import {smooth} from './mojo-motion';
import {TOP_RAIL,around,railGrip,wrists,type CrewActor} from './section-carry';
/** Over a standing pit barrier, both hands on the top rail: the only way in or
 * out of the pit once the last section has shut it. The security step on the
 * stage side is the leg up; the plate on the crowd side is the ground. */
export const HOP={stage:-.86,step:-.33,stepTop:.43,crowd:.46,plate:.065,time:2.5} as const;
type Key={t:number;/** along the way across, and up */z:number;y:number;low:number;lean:number;roll:number;/** hands on the rail: the one the legs pass under, and the other */free:number;hold:number;/** each boot: out to the side the legs go, along, up */lead:readonly [number,number,number];last:readonly [number,number,number]};
const W=.1,{stage:S,step:P,stepTop:H,crowd:C,plate:F}=HOP;
/** Out of the pit: up on the step, legs over sideways, down on the plate. */
const OUT:readonly Key[]=[
 {t:0,z:S,y:0,low:0,lean:0,roll:0,free:0,hold:0,lead:[W,S,0],last:[-W,S,0]},
 {t:.17,z:-.66,y:.06,low:0,lean:.12,roll:0,free:.7,hold:.7,lead:[W,P,H+.08],last:[-W,S,0]},
 {t:.24,z:-.52,y:.16,low:0,lean:.2,roll:0,free:1,hold:1,lead:[W,P,H],last:[-W,-.72,.06]},
 {t:.38,z:P-.05,y:H,low:.06,lean:.3,roll:0,free:1,hold:1,lead:[W,P,H],last:[-W,P,H]},
 {t:.48,z:P-.04,y:H,low:.2,lean:.36,roll:0,free:1,hold:1,lead:[W,P,H],last:[-W,P,H]},
 {t:.58,z:-.2,y:.52,low:.05,lean:.36,roll:.16,free:1,hold:1,lead:[.46,-.34,.95],last:[.2,-.36,.8]},
 {t:.67,z:-.02,y:.58,low:.04,lean:.3,roll:.32,free:.35,hold:1,lead:[.64,.02,1.38],last:[.46,-.05,1.36]},
 {t:.76,z:.2,y:.46,low:.02,lean:.16,roll:.18,free:0,hold:1,lead:[.4,.42,1.06],last:[.26,.36,1.1]},
 {t:.86,z:C-.04,y:F,low:.12,lean:.14,roll:0,free:0,hold:.55,lead:[W,C,F],last:[-W,C,F]},
 {t:.91,z:C,y:F,low:.34,lean:.26,roll:0,free:0,hold:0,lead:[W,C,F],last:[-W,C,F]},
 {t:1,z:C,y:F,low:0,lean:0,roll:0,free:0,hold:0,lead:[W,C,F],last:[-W,C,F]},
];
/** Into the pit: a spring off the plate, over, on to the step and down. */
const IN:readonly Key[]=[
 {t:0,z:-C,y:F,low:0,lean:0,roll:0,free:0,hold:0,lead:[W,-C,F],last:[-W,-C,F]},
 {t:.14,z:-C+.03,y:F,low:.04,lean:.12,roll:0,free:1,hold:1,lead:[W,-C,F],last:[-W,-C,F]},
 {t:.24,z:-C+.04,y:F,low:.22,lean:.26,roll:0,free:1,hold:1,lead:[W,-C,F],last:[-W,-C,F]},
 {t:.34,z:-.3,y:.4,low:.02,lean:.24,roll:.1,free:1,hold:1,lead:[.36,-.46,.66],last:[.12,-.46,.55]},
 {t:.45,z:-.06,y:.58,low:.04,lean:.3,roll:.32,free:.35,hold:1,lead:[.64,-.02,1.38],last:[.46,-.08,1.36]},
 {t:.54,z:.16,y:.54,low:.02,lean:.18,roll:.18,free:0,hold:1,lead:[.36,.36,1.02],last:[.24,.32,1.06]},
 {t:.64,z:-P,y:H,low:.14,lean:.16,roll:0,free:0,hold:.5,lead:[W,-P,H],last:[-W,-P,H]},
 {t:.72,z:-P+.06,y:H,low:.1,lean:.1,roll:0,free:0,hold:0,lead:[W,-P,H],last:[-W,-P,H]},
 {t:.84,z:.6,y:.2,low:.1,lean:.06,roll:0,free:0,hold:0,lead:[W,-S,.02],last:[-W,-P,H]},
 {t:.92,z:-S-.06,y:.03,low:.04,lean:.03,roll:0,free:0,hold:0,lead:[W,-S,0],last:[-W,.7,.24]},
 {t:1,z:-S,y:0,low:0,lean:0,roll:0,free:0,hold:0,lead:[W,-S,0],last:[-W,-S,0]},
];
const mix=(a:number,b:number,u:number)=>a+(b-a)*u,three=(a:Key['lead'],b:Key['lead'],u:number)=>a.map((v,i)=>mix(v,b[i],u)) as [number,number,number];
export function hopAt(out:boolean,u:number):Key{
 const keys=out?OUT:IN,t=Math.min(1,Math.max(0,u)),i=Math.min(keys.length-2,Math.max(0,keys.findIndex(k=>k.t>t)-1+(t>=1?keys.length:0))),a=keys[i],b=keys[i+1],k=smooth((t-a.t)/(b.t-a.t)),n=(q:'z'|'y'|'low'|'lean'|'roll'|'free'|'hold')=>mix(a[q],b[q],k);
 return {t,z:n('z'),y:n('y'),low:n('low'),lean:n('lean'),roll:n('roll'),free:n('free'),hold:n('hold'),lead:three(a.lead,b.lead,k),last:three(a.last,b.last,k)};
}
/** Poses one person u of the way over the section at `at`, facing the way they
 * go. `side` is the end their legs swing to, -1 or 1 in the section's own frame. */
export function hop(a:CrewActor,skin:CrewSkin|null|undefined,at:T.Vector3,yaw:number,x:number,out:boolean,side:-1|1,u:number){
 const k=hopAt(out,u),way=out?1:-1,p=(right:number,z:number,y:number)=>around(at,yaw,x+right,z*way,y),r=a.root,turn=yaw+(out?0:Math.PI);
 r.position.copy(p(0,k.z,k.y));r.rotation.set(0,turn,0);
 const grips=[p(side*.2,0,TOP_RAIL),p(-side*.2,0,TOP_RAIL)],rail=railGrip(a,grips),reach=Math.max(k.free,k.hold);
 a.pose(0,false,k.low,reach,1,{hands:wrists(a,grips),lean:k.lean,rail});
 if(!skin)return;
 // Local x runs to the person's left; the legs go to the `side` end.
 const left=side*way>0,legs={lead:p(side*k.lead[0],k.lead[1],k.lead[2]),last:p(side*k.last[0],k.last[1],k.last[2])};
 skin.over={L:left?legs.lead:legs.last,R:left?legs.last:legs.lead,roll:k.roll*(left?1:-1),freeL:left?k.free:k.hold,freeR:left?k.hold:k.free};
 if(u>=1)skin.over=null;
}

import * as T from 'three';
import {fitShot,type Shot} from '../render/fit-shot';
import {aimAt,landing} from '../plant/lamp-focus';
import {HALL,HANG,lampAt,runEnd,type LampPlan,type ShiftPlan} from './truss-plan';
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
export function resultPoints(plan:ShiftPlan,hung:readonly {x:number;aim:{pan:number;tilt:number}}[],y:number,who:{x:number;z:number}|null,/** the picture is upright: the rigger is in it down to the boots */tall:boolean){
 const points=hung.length?hung.flatMap((w,i)=>{const l=lampAt(plan,i,w.x,y),p=landing(l,w.aim);return [V(w.x,y+.3,0),V(p.x-.7,0,p.z),V(p.x+.7,0,p.z)];}):[plan.x0,runEnd(plan)].map(x=>V(x,y+.4,0));
 if(who)points.push(V(who.x-.35,1.95,who.z),V(who.x+.35,1.95,who.z),V(who.x,tall?0:.9,who.z));return points;
}
/** How much of what is on the floor the one in front of it hides, across and up the picture. */
const BODY={half:.45,tall:1.95} as const;
/** Where the mate stands while it is flown. */
export const mateAt=(p:ShiftPlan)=>({x:runEnd(p)+1.3,z:2.3});
/** Somebody is behind the card, or cut off by the edge of the picture: neither is a place to be. */
export function halfSeen(s:Shot,aspect:number,at:{x:number;z:number}){
 const f=s.target.clone().sub(s.eye).normalize(),r=new T.Vector3().crossVectors(f,V(0,1,0)).normalize(),u=new T.Vector3().crossVectors(r,f),t=Math.tan(s.fov*Math.PI/360),on=(y:number)=>{const d=V(at.x,y,at.z).sub(s.eye),z=d.dot(f);return z<.1?null:{x:d.dot(r)/z/t/aspect,y:d.dot(u)/z/t,w:.35/z/t/aspect};},head=on(1.9),feet=on(0);
 if(!head||!feet||Math.abs(head.x)-head.w>1||head.y<-1||feet.y>1)return false;
 return Math.abs(head.x)+head.w>1||(aspect<.8?feet.y<-.32:head.x+head.w>.1&&head.y>-.52);
}
/** From wherever in the hall everything is in, no pool is behind the rigger, and the rigger is as near as can be. */
export function resultShot(plan:ShiftPlan,hung:Parameters<typeof resultPoints>[1],y:number,who:{x:number;z:number}|null,aspect:number):Shot{
 const tall=aspect<.8,points=resultPoints(plan,hung,y,who,tall),pools=points.slice(0,hung.length*3).filter(p=>p.y===0),frame=tall?{x:[-.94,.94],y:[-.31,.74]} as const:{x:[-.95,.04],y:[-.9,.7]} as const;let best:Shot|null=null,least=Infinity;
 for(let turn=-1.3;turn<=1.3;turn+=.05)for(let down=.1;down<.5;down+=.05){
  const s=fitShot(points,V(-Math.sin(turn),-down,-Math.cos(turn)),tall?70:58,aspect,frame),e=s.eye;if(e.x<HALL.x0+.6||e.x>HALL.x1-.6||e.z<HALL.z0||e.z>HALL.z1-.8||e.y<1||e.y>HALL.h-1.2)continue;
  const off=who?Math.hypot(e.x-who.x,e.z-who.z):0,hidden=!!who&&pools.some(p=>{const dx=p.x-e.x,dz=p.z-e.z,u=((who.x-e.x)*dx+(who.z-e.z)*dz)/(dx*dx+dz*dz);return u>0&&u<1&&Math.hypot(e.x+dx*u-who.x,e.z+dz*u-who.z)<BODY.half&&e.y*(1-u)<BODY.tall;});
  // The far pool has to be seen from above, not along the floor.
  const mate=halfSeen(s,aspect,mateAt(plan))?12:0,flat=Math.min(...pools.map(p=>e.y/Math.hypot(p.x-e.x,p.z-e.z))),cost=(who?off:e.distanceTo(s.target))+(hidden?100:0)+Math.max(0,.24-flat)*60+mate;if(cost<least){least=cost;best=s;}
 }
 return best??fitShot(points,V(0,-.1,-1),tall?70:58,aspect,frame);
}

import {CRANE,under} from '../crane/crane-motion';
import {craneTarget,type CraneJob} from './crane-job';
/** The picture on the crane ticket, as plain numbers so it can be measured. It
 * looks out past the boom, so right is always right and up is always further
 * out, from high on the side the hook is going to: the boom stays at the edge,
 * and the hook, what is on it and where it goes are all in front of you. */
export type P3={x:number;y:number;z:number};export type View={eye:P3;target:P3;fov:number};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** A point in the crane's own terms: metres out along the boom, and to the driver's right. */
const along=(slew:number,p:{x:number;z:number})=>{const s=Math.sin(slew),c=Math.cos(slew),x=p.x,z=p.z-CRANE.slewZ;return {out:x*s+z*c,right:-x*c+z*s};};
/** Where the hook is off to. */
export const craneAim=(j:CraneJob):P3=>{const t=craneTarget(j);if(t)return {...t,y:j.part==='hook'?.3:j.c.mark.y};const u=under(j.c.start.slew,j.c.start.r);return {...u,y:j.part==='home'?3.6:1};};
/** Which side to stand: -1 left, 1 right, always the side the hook is off to. It keeps its side until there is a good reason to change. */
export const craneSide=(j:CraneJob,was:number)=>{const q=along(j.m.pose.slew,craneAim(j));return q.right>1?1:q.right<-1?-1:was||1;};
/** What the picture has free between the buttons, the stick and the levers: -1 to 1, left to right and bottom to top. */
export const CRANE_FREE={tall:{l:-.8,r:.8,b:-.56,t:.42},wide:{l:-.5,r:.42,b:-.72,t:.36}} as const;
/** No more than this much of the swing is looked at in one go, in radians. */
const AHEAD=1.35;
/** No further round than this is looked at in one go, or the crane would fill the picture. */
function ahead(j:CraneJob,t:P3):P3{const m=j.m,u=Math.atan2(t.x,t.z-CRANE.slewZ),d=Math.atan2(Math.sin(u-m.pose.slew),Math.cos(u-m.pose.slew)),most=j.part==='home'?.5:AHEAD;if(Math.abs(d)<=most)return t;const q=under(m.pose.slew+Math.sign(d)*most,Math.hypot(t.x,t.z-CRANE.slewZ));return {...q,y:t.y};}
/** Upright and sideways: on the way, and coming down on the mark. There it comes round and looks from lower, so the boom goes by outside the picture. */
const WAY=[{turn:.35,down:.9,fov:66},{turn:.35,down:.7,fov:50}] as const,NEAR=[{turn:.35,down:.7,fov:54},{turn:.75,down:.57,fov:53}] as const;
export function craneView(j:CraneJob,wide:number,/** width over height */aspect:number,zoom=1):View{
 const m=j.m,tall=aspect<.8,w=j.part==='carry'?clamp((4-Math.hypot(j.c.mark.x-m.hook.x,j.c.mark.z-m.hook.z))/1.8,0,1):0,mix=(a:number,b:number)=>a+(b-a)*w*w*(3-2*w),on=WAY[tall?0:1],by=NEAR[tall?0:1],fov=mix(on.fov,by.fov),half=Math.tan(fov*Math.PI/360),t=ahead(j,craneAim(j)),hook={...m.hook,y:m.pose.h},see:P3[]=[hook,t];
 if(j.part!=='home'){const l=m.load,c=Math.cos(l.yaw),s=Math.sin(l.yaw),near=ahead(j,l);if(m.hooked||near===(l as P3))for(const e of [-1,1])see.push({x:l.x+c*e,y:l.y+.2,z:l.z-s*e});}
 // Coming in to the mark, the one giving the signals is in the picture as well.
 if(j.part==='carry'){const k=clamp((5.4-Math.hypot(t.x-hook.x,t.z-hook.z))/1.6,0,1);for(const y of [.1,1.8])see.push({x:t.x+(j.c.mate.x-t.x)*k,y:t.y+(y-t.y)*k,z:t.z+(j.c.mate.z-t.z)*k});}
 // It looks out past the boom from the side the hook is going to, and stands just far enough back for all of that to be clear of the buttons.
 const way=m.pose.slew+wide*mix(on.turn,by.turn),down=mix(on.down,by.down),sw=Math.sin(way),cw=Math.cos(way),f={x:sw*Math.cos(down),y:-Math.sin(down),z:cw*Math.cos(down)},r={x:-cw,y:0,z:sw},u={x:sw*Math.sin(down),y:Math.cos(down),z:cw*Math.sin(down)},dot=(a:P3,b:P3)=>a.x*b.x+a.y*b.y+a.z*b.z;
 const free=CRANE_FREE[tall?'tall':'wide'],tx=half*aspect,far=see.map(p=>dot(p,f)),fit=(axis:P3,lo:number,hi:number)=>{const v=see.map(p=>dot(p,axis)),low=Math.min(...v.map((n,i)=>n-lo*far[i])),top=Math.max(...v.map((n,i)=>n-hi*far[i]));return {z:(low-top)/(hi-lo),at:(z:number)=>((low+lo*z)+(top+hi*z))/2};};
 const X=fit(r,free.l*tx,free.r*tx),Y=fit(u,free.b*half,free.t*half),z=Math.min(X.z,Y.z,Math.min(...far)-(tall?5.6:5))-(zoom-1)*8,x=X.at(z),y=Y.at(z),eye={x:r.x*x+u.x*y+f.x*z,y:u.y*y+f.y*z,z:r.z*x+u.z*y+f.z*z};
 return {eye,target:{x:eye.x+f.x*9,y:eye.y+f.y*9,z:eye.z+f.z*9},fov};
}

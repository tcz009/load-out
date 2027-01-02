import {CRANE,under} from '../crane/crane-motion';
import {craneTarget,type CraneJob} from './crane-job';
/** The picture on the crane ticket, as plain numbers so it can be measured. It
 * looks out along the boom, so right is always right and up is always further
 * out, from high on the side the hook is going to: the boom stays at the edge,
 * and the hook, what is on it and where it goes are all in front of you. */
export type P3={x:number;y:number;z:number};export type View={eye:P3;target:P3;fov:number};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** A point in the crane's own terms: metres out along the boom, and to the driver's right. */
const along=(slew:number,p:{x:number;z:number})=>{const s=Math.sin(slew),c=Math.cos(slew),x=p.x,z=p.z-CRANE.slewZ;return {out:x*s+z*c,right:-x*c+z*s};};
/** Where the hook is off to. */
export const craneAim=(j:CraneJob):P3=>{const t=craneTarget(j);if(t)return {...t,y:j.part==='hook'?.3:j.c.mark.y};const u=under(j.c.start.slew,j.c.start.r);return {...u,y:j.part==='home'?3.6:1};};
/** Which side to stand: -1 left, 1 right. It keeps its side until there is a good reason to change. */
export const craneSide=(j:CraneJob,was:number)=>{/* on the way home it stays where it is: to change over is to look through the boom */if(j.part==='home'&&was)return was;const q=along(j.m.pose.slew,craneAim(j));return q.right>1?1:q.right<-1?-1:was||1;};
export function craneView(j:CraneJob,wide:number,/** width over height */aspect:number,zoom=1):View{
 const m=j.m,slew=m.pose.slew,s=Math.sin(slew),c=Math.cos(slew),at=(out:number,right:number,y:number):P3=>({x:s*out-c*right,y,z:CRANE.slewZ+c*out+s*right}),tall=aspect<.8,fov=tall?66:50,half=Math.tan(fov*Math.PI/360);
 const t=craneAim(j),a=along(slew,m.hook),b=along(slew,t),low=m.hooked?m.load.y:m.pose.h;
 // Coming in to the mark, the one giving the signals is in the picture as well.
 const g=along(slew,j.c.mate),near=j.part==='carry'?clamp((5.4-Math.hypot(t.x-m.hook.x,t.z-m.hook.z))/1.6,0,1):0,into=(p:{out:number;right:number},q:{out:number;right:number})=>({out:q.out+(p.out-q.out)*near,right:q.right+(p.right-q.right)*near}),e=into(g,b);
 const r0=Math.min(a.right,b.right,e.right),r1=Math.max(a.right,b.right,e.right),o0=Math.min(a.out,b.out,e.out),o1=Math.max(a.out,b.out,e.out),mid={out:(o0+o1)/2,right:(r0+r1)/2,y:(low+t.y)/2};
 const far=Math.max((r1-r0)/2+(tall?1.15:1.9),0)/(half*aspect*(tall?.94:.62)),deep=((o1-o0)/2+Math.abs(low-t.y)/2+1.3)/(half*(tall?.52:.5)),d=clamp(Math.max(far,deep),tall?7.2:6.4,17)*zoom,/* the higher the hook, the nearer it is to the boom: look from lower and from further to the side */high=Math.max(0,m.pose.h-2.2),down=(tall?.92:.8)-high*.15;
 // Nearly over it, the eye still keeps off the line of the boom.
 const off=wide*Math.max(0,2.3+high-Math.abs(mid.right)*Math.sign(mid.right*wide||1)),eye=at(mid.out-Math.cos(down)*d,mid.right+off,mid.y+Math.sin(down)*d);
 return {eye,target:at(mid.out-(tall?.35:.5),mid.right,mid.y-.2),fov};
}

import * as T from 'three';
import {LAMP_OUT,standAt,type Frame,type Room} from '../plant/ticket-cast';
import {BOOM} from './boom-motion';
/** A real person in the cherry picker's basket: where they stand, and how a lamp goes from the truss down to the
 * basket floor and back up in their hands. Measured from the supplied model; the basket faces +z and +x is its left. */
/** Top of the basket floor above the pin it hangs on. */
export const DECK=.11;
const SHORT=LAMP_OUT,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),smooth=(n:number)=>{n=Math.max(0,Math.min(1,n));return n*n*(3-2*n);},lerp=T.MathUtils.lerp,wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** Toes short of the kick board, and out of the way of the control box at the front left. */
export const BASKET:Room={far:.5,near:SHORT.near,x:.5,z:.23,box:.22,behind:-.02,least:-.2,arm:.48,back:-.18,rail:{x:.72,y:BOOM.basket.rail-.02-DECK,z:.39},tight:true,over:.28};
/** How near the front rail somebody stands who is holding it. */
export const RAIL_Z=.02;
/** At the controls. */
export const AT_BOX={x:.5,z:-.06,yaw:.08} as const;
/** How far a hand gets from an upright shoulder, and where the left one is. */
const ARM=.42,LEFT={x:.157,y:1.24,z:.1} as const;
/** A little nearer, so the left hand gets all the way up with the plug; null when it is out of reach from in here. */
export function toPlug(at:{x:number;z:number;yaw:number},plug:T.Vector3){
 const c=Math.cos(at.yaw),s=Math.sin(at.yaw),off=(q:{x:number;z:number})=>{const dx=plug.x-q.x-LEFT.x*c-LEFT.z*s,dz=plug.z-q.z+LEFT.x*s-LEFT.z*c;return {dx,dz,flat:Math.hypot(dx,dz),far:Math.hypot(dx,dz,plug.y-DECK-LEFT.y)};},o=off(at);if(o.far<=ARM)return {x:at.x,z:at.z,lean:.2};
 const flat=Math.sqrt(Math.max(.01,ARM*ARM-(plug.y-DECK-LEFT.y)**2)),go=Math.max(0,o.flat-flat)/Math.max(1e-6,o.flat),z=Math.min(BASKET.z,at.z+o.dz*go),q={x:Math.max(-BASKET.x,Math.min(z>.03?BASKET.box:BASKET.x,at.x+o.dx*go)),z,lean:.28};return off(q).far<ARM+.1?q:null;
}
/** With a lamp on the basket floor: side on to the rail, where there is room to bend, and the lamp this far in front. */
const DOWN={z:-.03,yaw:-Math.PI/2,out:.42,y:.31} as const;
/** Never behind the control box with a lamp in both hands. */
const IN_FRONT:Room={...BASKET,x:BASKET.box};
export type Carry={/** where the lamp is, in the world, and which way it points */at:T.Vector3;yaw:number;/** where they stand, as the basket sees it */stand:{x:number;z:number;yaw:number};/** 0 upright to 1 right down */crouch:number};
/** A lamp in two hands. `hung` 1 is on its hook, 0 is stood on the basket floor. Up in front of them first, then round and out over
 * the rail; the same way back. GUESS: that one person does it, and that the lamp is put down in the basket. */
export function carryLamp(hung:number,p:Frame,home:T.Vector3,homeYaw:number):Carry{
 const end=standAt(home,p,homeYaw,null,IN_FRONT),round=smooth((hung-.3)/.7),c=Math.cos(p.heading),s=Math.sin(p.heading),near=Math.max(-.12,Math.min(.2,end.x)),stand={x:lerp(near,end.x,round),z:lerp(DOWN.z,end.z,round),yaw:DOWN.yaw+wrap(end.yaw-DOWN.yaw)*round};
 const sx=p.x+end.x*c+end.z*s,sz=p.z-end.x*s+end.z*c,far=Math.hypot(home.x-sx,home.z-sz),top=home.y-p.floor,over=Math.max(top,1.4),y=lerp(DOWN.y,over,smooth(hung/.62))+(top-over)*smooth((hung-.8)/.2),out=lerp(DOWN.out,far,round),look=p.heading+stand.yaw;
 const at=V(p.x+stand.x*c+stand.z*s+Math.sin(look)*out,p.floor+y,p.z-stand.x*s+stand.z*c+Math.cos(look)*out);
 return {at,yaw:look+wrap(homeYaw-look)*round,stand,crouch:1-smooth((y-.3)/.55)};
}

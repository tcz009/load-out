import type {Rolling} from './flatbed-away';
/** Where the finish is watched from. Nobody standing about may be cut in half by the edge of the picture: they are whole, or they are not in it. */
type P={x:number;y:number;z:number};
export interface Shot{eye:P;look:P;fov:number}
type Who={x:number;z:number};
const WIDE=.36,TALL=1.95;
type Rect={x0:number;x1:number;y0:number;y1:number;/** corners behind the camera */behind:number};
/** Where an upright box ends up on screen: -1 to 1 is the picture. */
function onScreen(s:Shot,aspect:number,b:{x:number;z:number;hw:number;hd:number;y0:number;y1:number}):Rect{
 let fx=s.look.x-s.eye.x,fy=s.look.y-s.eye.y,fz=s.look.z-s.eye.z;const n=Math.hypot(fx,fy,fz)||1;fx/=n;fy/=n;fz/=n;
 const flat=Math.hypot(fx,fz)||1,rx=-fz/flat,rz=fx/flat,ux=-rz*fy,uy=rz*fx-rx*fz,uz=rx*fy,k=1/Math.tan(s.fov*Math.PI/360),r:Rect={x0:Infinity,x1:-Infinity,y0:Infinity,y1:-Infinity,behind:0};
 for(const a of [-b.hw,b.hw])for(const c of [-b.hd,b.hd])for(const h of [b.y0,b.y1]){
  const dx=b.x+a-s.eye.x,dy=h-s.eye.y,dz=b.z+c-s.eye.z,far=dx*fx+dy*fy+dz*fz;if(far<.15){r.behind++;continue;}
  const x=(dx*rx+dz*rz)*k/aspect/far,y=(dx*ux+dy*uy+dz*uz)*k/far;r.x0=Math.min(r.x0,x);r.x1=Math.max(r.x1,x);r.y0=Math.min(r.y0,y);r.y1=Math.max(r.y1,y);
 }
 return r;
}
/** How big the cut-off part of somebody looks: 0 when they are whole or out of the picture altogether. */
export function cutOff(s:Shot,aspect:number,who:Who):number{
 const r=onScreen(s,aspect,{x:who.x,z:who.z,hw:WIDE,hd:WIDE,y0:0,y1:TALL});
 if(r.behind===8||r.x0>=1||r.x1<=-1||r.y0>=1||r.y1<=-1)return 0;
 return !r.behind&&r.x0>=-1&&r.x1<=1&&r.y0>=-1&&r.y1<=1?0:Math.min(1.5,(r.y1-r.y0)/2+.15);
}
/** The lorry's bed with what is on it, and the machine that may stand in front of it. */
export interface Subject{bed:{x:number;z:number;hw:number;hd:number};machine:Who}
/** How much of the loaded bed is behind the machine, 0 to 1. */
export function hidden(s:Shot,aspect:number,q:Subject):number{
 const m=onScreen(s,aspect,{...q.machine,hw:1.15,hd:1.15,y0:0,y1:2.5}),b=onScreen(s,aspect,{...q.bed,y0:.9,y1:2.4}),clip=(v:number)=>Math.max(-1,Math.min(1,v));
 if(m.behind===8||b.behind)return 0;if(Math.hypot(q.machine.x-s.eye.x,q.machine.z-s.eye.z)>Math.hypot(q.bed.x-s.eye.x,q.bed.z-s.eye.z)+q.bed.hw)return 0;
 const w=clip(b.x1)-clip(b.x0),h=clip(b.y1)-clip(b.y0),ox=Math.min(clip(m.x1),clip(b.x1))-Math.max(clip(m.x0),clip(b.x0)),oy=Math.min(clip(m.y1),clip(b.y1))-Math.max(clip(m.y0),clip(b.y0));
 return w>0&&h>0&&ox>0&&oy>0?ox*oy/(w*h):0;
}
/** Where the picture starts from, before it makes room for people: beside the lorry while the straps go on, and behind it as it leaves. A long bed needs a wider picture. */
export const strapsShot=(x:number,half:number,tall:boolean,machineZ:number):Shot=>({eye:{x:x-(tall?9.5:7.5),y:tall?6.2:5,z:tall?-6.5:Math.min(-3.8,machineZ-4.6)},look:{x,y:1.5,z:tall?.2:.9},fov:tall?52:half>4.5?56:44});
export const leavingShot=(x:number,at:{x:number;z:number},tall:boolean):Shot=>({eye:{x:x-8,y:tall?7.5:5.4,z:-8.4},look:lookAfter(at),fov:tall?60:48});
/** What the picture turns towards while the lorry goes, in even steps along its way. */
export const lookAfter=(at:{x:number;z:number}):P=>({x:Math.max(-4,Math.min(16,at.x)),y:1.4,z:at.z});
export function looksAlong(line:readonly Rolling[],out:number):P[]{const n=Math.max(1,line.findIndex(p=>p.x>out)),all=n>1?n:line.length;return [0,.2,.4,.55,.7,.85,1].map(t=>lookAfter(line[Math.min(line.length-1,Math.round(t*(all-1)))]!));}
/** The nearest place to `shot.eye` from which everybody is whole or out of the picture, however far the picture turns. */
export function whole(shot:Shot,looks:readonly P[],aspect:number,people:readonly Who[],keep:Subject):P{
 let best=shot.eye,least=Infinity;const share=4/looks.length,still=looks.length===1?4:1;
 for(let dz=-3;dz<=12;dz++)for(let dx=-6;dx<=3;dx++)for(let dy=0;dy<=4;dy++){
  const eye={x:shot.eye.x+dx,y:shot.eye.y+dy,z:shot.eye.z+dz};if((dx||dz||dy)&&(eye.x>keep.bed.x-4.5||Math.hypot(eye.x-keep.machine.x,eye.z-keep.machine.z)<3.2))continue;
  // Dearer than the best so far: no need to look any further from here.
  let c=.035*Math.hypot(dx,dy*1.3,dz);if(c>=least)continue;c+=still*hidden({eye,look:looks[0]!,fov:shot.fov},aspect,keep);
  for(const look of looks){if(c>=least)break;for(const p of people)c+=cutOff({eye,look,fov:shot.fov},aspect,p)*share;}
  if(c<least){least=c;best=eye;}
 }
 return best;
}

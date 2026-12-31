import type {Rolling} from './flatbed-away';
/** Where the finish is watched from. Nobody standing about may be cut in half by the edge of the picture: they are whole, or they are not in it. */
type P={x:number;y:number;z:number};
export interface Shot{eye:P;look:P;fov:number}
type Who={x:number;z:number};
const WIDE=.36,TALL=1.95;
/** How big the cut-off part of somebody looks: 0 when they are whole or out of the picture altogether. */
export function cutOff(s:Shot,aspect:number,who:Who):number{
 let fx=s.look.x-s.eye.x,fy=s.look.y-s.eye.y,fz=s.look.z-s.eye.z;const n=Math.hypot(fx,fy,fz)||1;fx/=n;fy/=n;fz/=n;
 const flat=Math.hypot(fx,fz)||1,rx=-fz/flat,rz=fx/flat,ux=-rz*fy,uy=rz*fx-rx*fz,uz=rx*fy,k=1/Math.tan(s.fov*Math.PI/360);
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,behind=0;
 for(const a of [-WIDE,WIDE])for(const b of [-WIDE,WIDE])for(const h of [0,TALL]){
  const dx=who.x+a-s.eye.x,dy=h-s.eye.y,dz=who.z+b-s.eye.z,far=dx*fx+dy*fy+dz*fz;if(far<.15){behind++;continue;}
  const x=(dx*rx+dz*rz)*k/aspect/far,y=(dx*ux+dy*uy+dz*uz)*k/far;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
 }
 if(behind===8||x0>=1||x1<=-1||y0>=1||y1<=-1)return 0;
 return !behind&&x0>=-1&&x1<=1&&y0>=-1&&y1<=1?0:Math.min(1.5,(y1-y0)/2+.15);
}
/** What the picture turns towards while the lorry goes, in even steps along its way. */
export const lookAfter=(at:{x:number;z:number}):P=>({x:Math.max(-4,Math.min(16,at.x)),y:1.4,z:at.z});
export function looksAlong(line:readonly Rolling[],out:number):P[]{const n=Math.max(1,line.findIndex(p=>p.x>out)),all=n>1?n:line.length;return [0,.2,.4,.55,.7,.85,1].map(t=>lookAfter(line[Math.min(line.length-1,Math.round(t*(all-1)))]!));}
/** The nearest place to `shot.eye` from which everybody is whole or out of the picture, however far the picture turns. */
export function whole(shot:Shot,looks:readonly P[],aspect:number,people:readonly Who[],keep:{/** the side of the lorry */x:number;machine:Who}):P{
 let best=shot.eye,least=Infinity;
 for(let dz=-3;dz<=8;dz++)for(let dx=-4;dx<=3;dx++)for(let dy=0;dy<=3;dy++){
  const eye={x:shot.eye.x+dx,y:shot.eye.y+dy,z:shot.eye.z+dz};if((dx||dz||dy)&&(eye.x>keep.x-4.5||Math.hypot(eye.x-keep.machine.x,eye.z-keep.machine.z)<3.2))continue;
  let c=.035*Math.hypot(dx,dy*1.3,dz);for(const look of looks)for(const p of people)c+=cutOff({eye,look,fov:shot.fov},aspect,p)*4/looks.length;
  if(c<least){least=c;best=eye;}
 }
 return best;
}

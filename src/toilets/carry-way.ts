import {axle,wrapAngle,type CargoProfile,type ForkPose,type Pt,type Solid} from '../plant/forklift-motion';
import {reverseRun} from '../plant/reverse-run';
/** The way a tall load goes to its mark, for a player at the wheel: a little way
 * out, turn round, back across, turn in and nose on to it. It is the same drive
 * the crew make (Tommy, 28 December 2026). It only shows the way; nothing here
 * moves a machine. */
export type Part='out'|'back'|'in';
export type Lead={part:Part;reverse:boolean;/** chevrons on the ground, nearest first, each pointing the way to go */marks:{x:number;z:number;yaw:number}[];/** where the front wheels go next, and the way the truck faces there */truck:{x:number;z:number;heading:number};/** metres left of this part */left:number;/** how far round it still has to come on this part; + is to the driver's left */swing:number;/** too far off it to be led by it */lost:boolean};
export const WAY={/** first chevron, and between them, in metres */first:1.2,apart:1.1,/** far enough on to be seen past the truck and what it carries */count:8,/** the truck outline, clear of the truck itself */truck:6,/** a part is over this near its end */end:.7,lost:3} as const;
type Leg={part:Part;reverse:boolean;pts:Pt[]};
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
export class CarryWay{
 private leg=0;private i=0;
 private constructor(private readonly legs:Leg[]){}
 /** Null when it does not stand the way it will be set, or there is no room to turn. */
 static plan(p:ForkPose,mark:{x:number;z:number},heading:number,cargo:CargoProfile,reach:number,solids:readonly Solid[]):CarryWay|null{
  if(Math.abs(wrapAngle(heading-p.heading))>.3)return null;const to={x:mark.x-Math.sin(heading)*reach,z:mark.z-Math.cos(heading)*reach};
  for(const room of [.2,.12]){const r=reverseRun(axle(p),to,heading,cargo,reach,solids,room);if(r)return new CarryWay([{part:'out',reverse:false,pts:r.out},{part:'back',reverse:true,pts:r.back},{part:'in',reverse:false,pts:r.in}]);}
  return null;
 }
 look(p:ForkPose):Lead{
  const a=axle(p);let l=this.legs[this.leg];
  // Nearest point a little further on, never back: the way crosses itself where it turns round.
  const near=()=>{for(let moved=true;moved;){moved=false;for(let k=this.i+1;k<=Math.min(this.i+7,l.pts.length-1);k++)if(gap(l.pts[k],a)<=gap(l.pts[this.i],a)){this.i=k;moved=true;}}};near();
  if(this.leg<this.legs.length-1&&this.i>=l.pts.length-3&&gap(l.pts.at(-1)!,a)<WAY.end){this.leg++;this.i=0;l=this.legs[this.leg];near();}
  const at=(d:number)=>{let k=this.i,left=d;while(k<l.pts.length-1){const g=gap(l.pts[k],l.pts[k+1]);if(left<=g){const u=g?left/g:0,q=l.pts[k],n=l.pts[k+1];return {x:q.x+(n.x-q.x)*u,z:q.z+(n.z-q.z)*u,yaw:Math.atan2(n.x-q.x,n.z-q.z)};}left-=g;k++;}return null;};
  const n=l.pts.length,end=l.pts[n-1],last={...end,yaw:Math.atan2(end.x-l.pts[n-2].x,end.z-l.pts[n-2].z)},marks=Array.from({length:WAY.count},(_,k)=>at(WAY.first+k*WAY.apart)).filter(q=>q!==null),t=at(WAY.truck)??last;
  let left=0;for(let k=this.i;k<n-1;k++)left+=gap(l.pts[k],l.pts[k+1]);
  return {part:l.part,reverse:l.reverse,swing:wrapAngle(last.yaw+(l.reverse?Math.PI:0)-p.heading),marks:marks.length?marks:[last],truck:{x:t.x,z:t.z,heading:wrapAngle(t.yaw+(l.reverse?Math.PI:0))},left,lost:gap(l.pts[this.i],a)>WAY.lost};
 }
}
/** What the readout says about it. */
export const wayWord=(l:Lead,turned:number)=>l.lost?'back to the arrows':l.part==='out'?Math.abs(l.swing)<.3?'straight on a little':'out, and swing it '+(l.swing>0?'left':'right'):l.part==='back'?Math.abs(turned)>.9?'reverse, tail to the arrows':'now reverse, follow the arrows':'turn in and nose on';

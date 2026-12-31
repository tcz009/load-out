import {F25,axle,overlaps,wrapAngle,type CargoProfile,type ForkPose,type Pt,type Solid} from '../plant/forklift-motion';
import {reverseRun} from '../plant/reverse-run';
/** The way a tall load goes to its mark, for a player at the wheel: a little way
 * out, turn round, back across, turn in and nose on to it. It is the same drive
 * the crew make (Tommy, 28 December 2026). It only shows the way; nothing here
 * moves a machine. */
export type Part='out'|'back'|'in';
export type Lead={part:Part;reverse:boolean;/** chevrons on the ground, nearest first, each pointing the way to go */marks:{x:number;z:number;yaw:number}[];/** where the front wheels go next, and the way the truck faces there */truck:{x:number;z:number;heading:number};/** where to steer now: the furthest place on the way, near by, that is reached by turning straight to it without touching anything */aim:Pt;/** metres left of this part */left:number;/** how far round it still has to come on this part; + is to the driver's left */swing:number;/** too far off it to be led by it */lost:boolean};
export const WAY={/** first chevron, and between them, in metres */first:1.2,apart:1.1,/** far enough on to be seen past the truck and what it carries */count:8,/** the truck outline, clear of the truck itself */truck:6,/** how far on it may say to steer, furthest first */aims:[3.4,2.9,2.4,1.9,1.5,1.2],/** a part is over this near its end */end:.7,lost:3} as const;
type Leg={part:Part;reverse:boolean;pts:Pt[]};
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
export class CarryWay{
 private leg=0;private i=0;
 private constructor(private readonly legs:Leg[],private readonly cargo:CargoProfile,private readonly reach:number,private readonly solids:readonly Solid[]){}
 /** Null when it does not stand the way it will be set, or there is no room to turn. */
 static plan(p:ForkPose,mark:{x:number;z:number},heading:number,cargo:CargoProfile,reach:number,solids:readonly Solid[]):CarryWay|null{
  if(Math.abs(wrapAngle(heading-p.heading))>.3)return null;const to={x:mark.x-Math.sin(heading)*reach,z:mark.z-Math.cos(heading)*reach};
  for(const room of [.2,.12]){const r=reverseRun(axle(p),to,heading,cargo,reach,solids,room);if(r)return new CarryWay([{part:'out',reverse:false,pts:r.out},{part:'back',reverse:true,pts:r.back},{part:'in',reverse:false,pts:r.in}],cargo,reach,solids);}
  return null;
 }
 /** Turned towards `to` from here and held on it: does the truck get there, near the way, and touch nothing? */
 private reaches(p:ForkPose,to:Pt,reverse:boolean,pts:readonly Pt[]):boolean{
  const dir=reverse?-1:1,far=Math.hypot(to.x-p.x,to.z-p.z)+5,near=this.solids.filter(s=>(s.y1??3)>.12&&Math.hypot(s.x-p.x,s.z-p.z)<far+Math.hypot(s.hx,s.hz)),bend=Math.tan(F25.maxSteer)/F25.wheelbase,room=.06,mid=(F25.face+F25.rear)/2-F25.frontAxle,deep=(F25.face-F25.rear)/2;
  let {x,z}=axle(p),h=p.heading;const off=Math.min(...pts.map(q=>gap(q,{x,z})));
  for(let d=0,most=gap(to,{x,z})*1.4+.3;d<most;d+=.15){
   const s=Math.sin(h),c=Math.cos(h),ex=to.x-x,ez=to.z-z,l2=ex*ex+ez*ez;if(l2<.04)return true;
   const turn=Math.max(-bend,Math.min(bend,2*(ex*c-ez*s)/l2));x+=s*dir*.15;z+=c*dir*.15;h+=turn*.15*dir;
   const f=Math.sin(h),g=Math.cos(h),body={x:x+f*mid,z:z+g*mid,hx:F25.half+room,hz:deep+room,yaw:h},load={x:x+f*this.reach,z:z+g*this.reach,hx:this.cargo.hx+room,hz:this.cargo.hz+room,yaw:h};
   if(near.some(b=>{const r={...b,yaw:b.yaw??0};return overlaps(body,r)||overlaps(load,r);})||Math.min(...pts.map(q=>gap(q,{x,z})))>off+.2)return false;
  }
  return false;
 }
 look(p:ForkPose):Lead{
  const a=axle(p);let l=this.legs[this.leg];
  // Nearest point a little further on, never back: the way crosses itself where it turns round.
  const near=()=>{for(let moved=true;moved;){moved=false;for(let k=this.i+1;k<=Math.min(this.i+7,l.pts.length-1);k++)if(gap(l.pts[k],a)<=gap(l.pts[this.i],a)){this.i=k;moved=true;}}};near();
  if(this.leg<this.legs.length-1&&this.i>=l.pts.length-3&&gap(l.pts.at(-1)!,a)<WAY.end){this.leg++;this.i=0;l=this.legs[this.leg];near();}
  const at=(d:number)=>{let k=this.i,left=d;while(k<l.pts.length-1){const g=gap(l.pts[k],l.pts[k+1]);if(left<=g){const u=g?left/g:0,q=l.pts[k],n=l.pts[k+1];return {x:q.x+(n.x-q.x)*u,z:q.z+(n.z-q.z)*u,yaw:Math.atan2(n.x-q.x,n.z-q.z)};}left-=g;k++;}return null;};
  const n=l.pts.length,end=l.pts[n-1],last={...end,yaw:Math.atan2(end.x-l.pts[n-2].x,end.z-l.pts[n-2].z)},marks=Array.from({length:WAY.count},(_,k)=>at(WAY.first+k*WAY.apart)).filter(q=>q!==null),t=at(WAY.truck)??last;
  const ahead=l.pts.slice(Math.max(0,this.i-4),this.i+40),ways=WAY.aims.map(at).filter(q=>q!==null),aim:Pt=ways.find(q=>this.reaches(p,q,l.reverse,ahead))??ways.at(-1)??{x:a.x+Math.sin(last.yaw)*2,z:a.z+Math.cos(last.yaw)*2};
  let left=0;for(let k=this.i;k<n-1;k++)left+=gap(l.pts[k],l.pts[k+1]);
  return {part:l.part,reverse:l.reverse,swing:wrapAngle(last.yaw+(l.reverse?Math.PI:0)-p.heading),marks:marks.length?marks:[last],aim,truck:{x:t.x,z:t.z,heading:wrapAngle(t.yaw+(l.reverse?Math.PI:0))},left,lost:gap(l.pts[this.i],a)>WAY.lost};
 }
}
/** Whether a point on the ground can be seen from `eye` past these boxes. */
export function inSight(eye:{x:number;y:number;z:number},to:Pt,boxes:readonly Solid[]):boolean{
 return boxes.every(b=>{const c=Math.cos(b.yaw??0),s=Math.sin(b.yaw??0),own=(x:number,z:number)=>[(x-b.x)*c-(z-b.z)*s,(x-b.x)*s+(z-b.z)*c],[ex,ez]=own(eye.x,eye.z),[tx,tz]=own(to.x,to.z);let from=0,till=1;
  for(const [a,d,lo,hi] of [[ex,tx-ex,-b.hx,b.hx],[ez,tz-ez,-b.hz,b.hz],[eye.y,.05-eye.y,b.y0??0,b.y1??2.3]]){if(Math.abs(d)<1e-9){if(a<lo||a>hi)return true;continue;}const p=(lo-a)/d,q=(hi-a)/d;from=Math.max(from,Math.min(p,q));till=Math.min(till,Math.max(p,q));}
  return from>=till;});
}
/** The way to go now for somebody looking along `facing`: 0 straight up the picture, + to the right, half a turn is straight down it. */
export function wayOnScreen(l:Lead,p:ForkPose,facing:number):number{
 const a=axle(p);return wrapAngle(facing-Math.atan2(l.aim.x-a.x,l.aim.z-a.z));
}
/** What the readout says about it. */
export const wayWord=(l:Lead,turned:number)=>l.lost?'back to the arrows':l.part==='out'?Math.abs(l.swing)<.3?'straight on a little':'out, and swing it '+(l.swing>0?'left':'right'):l.part==='back'?Math.abs(turned)>.9?'reverse, tail to the arrows':'now reverse, follow the arrows':'turn in and nose on';

import {F25,axle,overlaps,wrapAngle,type CargoProfile,type ForkPose,type Pt,type Solid} from '../plant/forklift-motion';
import {reverseRun} from '../plant/reverse-run';
/** The way a tall load goes to its mark, for a player at the wheel: a little way
 * out, turn round, back across, turn in and nose on to it. It is the same drive
 * the crew make (Tommy, 28 December 2026). It only shows the way; nothing here
 * moves a machine. */
export type Part='out'|'back'|'in';
export type Lead={part:Part;reverse:boolean;/** chevrons on the ground, nearest first, each pointing the way to go */marks:{x:number;z:number;yaw:number}[];/** where the front wheels go next, and the way the truck faces there */truck:{x:number;z:number;heading:number};/** where to steer now: turning straight to it brings the truck along the way without touching anything */aim:Pt;/** metres left of this part */left:number;/** how far round it still has to come on this part; + is to the driver's left */swing:number;/** too far off it to be led by it */lost:boolean};
export const WAY={/** first chevron, and between them, in metres */first:1.2,apart:1.1,/** far enough on to be seen past the truck and what it carries */count:8,/** the truck outline, clear of the truck itself, and the least it agrees with the arrow (cosine) */truck:6,agree:.3,/** how far on the small arrow looks, and how fast, in metres a second, that place may move to one side */aim:1.8,calm:.6,/** drivers it must work for, from sharp to gentle */hands:[1.5,2.5],/** a part is over this near its end */end:.7,lost:3} as const;
type Leg={part:Part;reverse:boolean;pts:Pt[]};
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
export class CarryWay{
 private leg=0;private i=0;/** how far beside the way it aimed last, so that it does not waver */private side=0;private best=0;
 private constructor(private readonly legs:Leg[],private readonly cargo:CargoProfile,private readonly reach:number,private readonly solids:readonly Solid[]){}
 /** Null when it does not stand the way it will be set, or there is no room to turn. */
 static plan(p:ForkPose,mark:{x:number;z:number},heading:number,cargo:CargoProfile,reach:number,solids:readonly Solid[]):CarryWay|null{
  if(Math.abs(wrapAngle(heading-p.heading))>.3)return null;const to={x:mark.x-Math.sin(heading)*reach,z:mark.z-Math.cos(heading)*reach};
  for(const room of [.2,.12]){const r=reverseRun(axle(p),to,heading,cargo,reach,solids,room);if(r)return new CarryWay([{part:'out',reverse:false,pts:r.out},{part:'back',reverse:true,pts:r.back},{part:'in',reverse:false,pts:r.in}],cargo,reach,solids);}
  return null;
 }
 /** How a drive goes that turns towards `to` from here and holds on it: how far it is off the way and askew, and far more where it touches something. */
 private worth(p:ForkPose,to:Pt,reverse:boolean,pts:readonly (Pt&{yaw:number})[],/** metres: how gently the driver answers the arrow */hand:number):number{
  const dir=reverse?-1:1,near=this.solids.filter(s=>(s.y1??3)>.12&&Math.hypot(s.x-p.x,s.z-p.z)<6+Math.hypot(s.hx,s.hz)),bend=Math.tan(F25.maxSteer)/F25.wheelbase,room=.05,mid=(F25.face+F25.rear)/2-F25.frontAxle,deep=(F25.face-F25.rear)/2,step=.16;
  let {x,z}=axle(p),h=p.heading,cost=0;
  for(let d=0;d<1.6;d+=step){
   const s=Math.sin(h),c=Math.cos(h),ex=to.x-x,ez=to.z-z,l=Math.hypot(ex,ez),turn=l<.4?0:Math.max(-bend,Math.min(bend,2*(ex*c-ez*s)/l/hand));x+=s*dir*step;z+=c*dir*step;h+=turn*step*dir;
   const f=Math.sin(h),g=Math.cos(h),body={x:x+f*mid,z:z+g*mid,hx:F25.half+room,hz:deep+room,yaw:h},load={x:x+f*this.reach,z:z+g*this.reach,hx:this.cargo.hx+room,hz:this.cargo.hz+room,yaw:h},q=pts.reduce((a,b)=>gap(b,{x,z})<gap(a,{x,z})?b:a),off=(x-q.x)*Math.cos(q.yaw)-(z-q.z)*Math.sin(q.yaw),askew=wrapAngle(h-q.yaw-(reverse?Math.PI:0));
   cost+=off*off+askew*askew;if(near.some(b=>{const r={...b,yaw:b.yaw??0};return overlaps(body,r)||overlaps(load,r);}))cost+=4;
  }
  return cost;
 }
 private rest(pts:readonly Pt[]){let n=0;for(let k=this.i;k<pts.length-1;k++)n+=gap(pts[k],pts[k+1]);return n;}
 /** `dt`: seconds since the last look, so that the small arrow comes round calmly at any picture rate. */
 look(p:ForkPose,dt=1/30):Lead{
  const a=axle(p);let l=this.legs[this.leg];
  // Nearest point a little further on, never back: the way crosses itself where it turns round.
  const near=()=>{for(let moved=true;moved;){moved=false;for(let k=this.i+1;k<=Math.min(this.i+7,l.pts.length-1);k++)if(gap(l.pts[k],a)<=gap(l.pts[this.i],a)){this.i=k;moved=true;}}};near();
  if(this.leg<this.legs.length-1&&this.i>=l.pts.length-3&&gap(l.pts.at(-1)!,a)<WAY.end){this.leg++;this.i=0;l=this.legs[this.leg];near();}
  const at=(d:number)=>{let k=this.i,left=d;while(k<l.pts.length-1){const g=gap(l.pts[k],l.pts[k+1]);if(left<=g){const u=g?left/g:0,q=l.pts[k],n=l.pts[k+1];return {x:q.x+(n.x-q.x)*u,z:q.z+(n.z-q.z)*u,yaw:Math.atan2(n.x-q.x,n.z-q.z)};}left-=g;k++;}return null;};
  const n=l.pts.length,end=l.pts[n-1],last={...end,yaw:Math.atan2(end.x-l.pts[n-2].x,end.z-l.pts[n-2].z)},marks=Array.from({length:WAY.count},(_,k)=>at(WAY.first+k*WAY.apart)).filter(q=>q!==null);
  // Where to turn to: on the way or a little to one side of it, whichever brings the truck back on to it, straight and clear of everything.
  const on=[...l.pts.slice(Math.max(0,this.i-3),this.i+30).map((q,k,all)=>{const u=all[k+1]??q,v=all[k+1]?q:all[k-1]??q;return {...q,yaw:u===v?last.yaw:Math.atan2(u.x-v.x,u.z-v.z)};}),...[.3,.6,.9,1.2,1.5,1.8].map(d=>({x:end.x+Math.sin(last.yaw)*d,z:end.z+Math.cos(last.yaw)*d,yaw:last.yaw}))],there=at(WAY.aim)??(()=>{const d=WAY.aim-this.rest(l.pts);return {x:end.x+Math.sin(last.yaw)*d,z:end.z+Math.cos(last.yaw)*d,yaw:last.yaw};})();
  let least=Infinity;for(const side of [0,.2,-.2,.45,-.45,.8,-.8]){const to={x:there.x+Math.cos(there.yaw)*side,z:there.z-Math.sin(there.yaw)*side},w=WAY.hands.reduce((n,hand)=>n+this.worth(p,to,l.reverse,on,hand),0)/WAY.hands.length+Math.abs(side)*.02+Math.abs(side-this.side)*.04;if(w<least){least=w;this.best=side;}}
  this.side+=Math.max(-WAY.calm*dt,Math.min(WAY.calm*dt,this.best-this.side));const aim:Pt={x:there.x+Math.cos(there.yaw)*this.side,z:there.z-Math.sin(there.yaw)*this.side};
  // The outline of the truck shows which end goes first, so it must never face against the arrow: where the way turns hard it stands nearer.
  const go=Math.atan2(aim.x-a.x,aim.z-a.z),turned=(yaw:number)=>Math.cos(yaw-go);let t=at(WAY.truck)??last;for(let d=WAY.truck-.1;d>.9&&turned(t.yaw)<WAY.agree;d-=.1)t=at(d)??last;if(turned(t.yaw)<WAY.agree)t={...t,yaw:go};
  const left=this.rest(l.pts);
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

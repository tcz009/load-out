import {F25,axle,forward,overlaps,type CargoProfile,type ForkPose,type Solid} from './forklift-motion';
/** Head out of the side to see past a tall load, going forwards. Any job on the
 * shared forklift can use it. Tommy, 28 December 2026: the side with the closest
 * hazards first, then over to the other, as often as they like. */
export type Gaps={left:number;right:number};
const FAR=4;
/** Metres between each side of the machine and what is nearest to it there, from the tail to a few metres past the load. */
export function sideGaps(p:ForkPose,cargo:CargoProfile,ahead:number,solids:readonly Solid[],past=3.5):Gaps{
 const f=forward(p.heading),a=axle(p),out:Gaps={left:FAR,right:FAR},half=Math.max(F25.half,cargo.hx),z0=F25.rear-F25.frontAxle,z1=ahead+cargo.hz+past;
 for(const s of solids){
  if((s.y1??3)<.1)continue;const c=Math.cos(s.yaw??0),n=Math.sin(s.yaw??0),dx=s.x-a.x,dz=s.z-a.z,z=dx*f.x+dz*f.z,x=dx*f.z-dz*f.x,turn=[c*f.z+n*f.x,c*f.x-n*f.z] as const;
  // How far it reaches across and along, seen from the machine.
  const rx=Math.abs(turn[0])*s.hx+Math.abs(turn[1])*s.hz,rz=Math.abs(turn[1])*s.hx+Math.abs(turn[0])*s.hz;if(z+rz<z0||z-rz>z1)continue;
  const gap=Math.max(0,Math.abs(x)-rx-half);if(x>0)out.left=Math.min(out.left,gap);else out.right=Math.min(out.right,gap);
 }
 return out;
}
/** Which sides there is room for a head on. */
export type Room=Readonly<{left:boolean;right:boolean}>;
type At=Pick<ForkPose,'x'|'z'|'heading'>;
/** Picking up out of a row, what stands next to it is right where the head would go. `spare` is how much more room
 * than the head itself to ask for, in metres. Anything lower than the driver's chin is looked over. */
export function headRoom(p:At,half:number,solids:readonly Solid[],spare=.12):Room{
 const f=forward(p.heading),far=1.85+Math.max(0,half-.6),mid=(.9+far)/2,free=(side:1|-1)=>{const at={x:p.x+f.x*.45+f.z*mid*side,z:p.z+f.z*.45-f.x*mid*side,hx:(far-.9)/2+spare,hz:.6+spare,yaw:p.heading};return !solids.some(s=>(s.y1??3)>1.55&&(s.y0??0)<2.1&&overlaps(at,{...s,yaw:s.yaw??0}));};
 return {left:free(1),right:free(-1)};
}
/** Seconds to come in from one side and go out of the other. */
export const LEAN={across:.9,clearer:.25,look:.22,further:.1,/** out from the seat, once there is room: easily, as they have been waiting for it */out:.8,/** clear for this long before they put their head out, and blocked for this long before they try the other side */sure:.4} as const;
const smooth=(u:number)=>u*u*(3-2*u);
export class LeanOut{
 /** 1 out of the machine's left, -1 out of its right. */
 side:1|-1=-1;private at=-1;private asked=0;private mine=false;
 private clear=9;private shut=0;private easy=false;private last:At|null=null;
 /** Where the head is: 1 right out on the left, 0 back in the seat, -1 out on the right. */
 get lean(){return Math.sign(this.at)*smooth(Math.abs(this.at));}
 /** Where the head is going: out of their side, or 0, back to the seat, while there is no room for it there. */
 get to():1|0|-1{return this.clear>=LEAN.sure?this.side:0;}
 /** Every frame, before `step`: is there room for a head, now and where the machine is about to be? It comes in at
  * once and goes out again only when it has been clear for a moment, so it never flicks in and out along a row. The
  * other side is tried only if they did not choose this one, and then they stay on it. */
 look(p:At,half:number,solids:readonly Solid[],dt:number){
  const l=this.last??p,k=dt>0?1/dt:0,by=(p.heading-l.heading)%(Math.PI*2),turn=by>Math.PI?by-Math.PI*2:by<-Math.PI?by+Math.PI*2:by,go={x:(p.x-l.x)*k,z:(p.z-l.z)*k,heading:turn*k};this.last={x:p.x,z:p.z,heading:p.heading};
  // Put somewhere else altogether is not driving there.
  const still=Math.hypot(go.x,go.z)>6,spare=this.to?.12:.25,rooms=[0,.25,.5].map(t=>headRoom(still?p:{x:p.x+go.x*t,z:p.z+go.z*t,heading:p.heading+go.heading*t},half,solids,spare)),fits=(side:number)=>rooms.every(r=>side>0?r.left:r.right);
  if(fits(this.side)){this.clear+=dt;this.shut=0;}else{this.clear=0;this.shut+=dt;if(!this.mine&&this.shut>LEAN.sure&&fits(-this.side)){this.side=-this.side as 1|-1;this.shut=0;}}
 }
 /** Offer the side with the closest hazards. It asks once as they lean out and once
  * for the last bit, so it cannot dither; and never over what the player chose. */
 offer(stage:number,g:Gaps){if(this.mine||stage<=this.asked)return;this.asked=stage;const d=g.left-g.right;if(Math.abs(d)>LEAN.clearer)this.side=d<0?1:-1;}
 pick(side:1|-1){this.side=side;this.mine=true;}
 /** One drag to a side is all it takes. True when it was used up. */
 drag(yaw:number){const to:1|-1=yaw>0?1:-1;if(Math.abs(yaw)<LEAN.look||to===this.side)return false;this.pick(to);return true;}
 /** Looking further round the side they are on already stops here, so it never eats into the next drag across. */
 hold(yaw:number){return this.side>0?Math.min(yaw,LEAN.further):Math.max(yaw,-LEAN.further);}
 step(dt:number,cut=false){const to=this.to;if(!to&&!this.at)this.easy=true;else if(Math.abs(this.at)===1)this.easy=false;const by=to&&this.easy?dt/LEAN.out:2*dt/LEAN.across;this.at=cut?to:this.at<to?Math.min(to,this.at+by):Math.max(to,this.at-by);}
 /** The load is down, or they are going backwards: start again next time. */
 rest(){this.asked=0;this.mine=false;}
}
/** One side, then the other: which way somebody looks this long into the last bit. */
export const checkBoth=(seconds:number,first:1|-1,each=1.5):1|-1=>Math.floor(seconds/each)%2?-first as 1|-1:first;

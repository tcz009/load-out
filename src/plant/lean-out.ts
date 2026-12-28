import {F25,axle,forward,type CargoProfile,type ForkPose,type Solid} from './forklift-motion';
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
/** Seconds to come in from one side and go out of the other. */
export const LEAN={across:.9,clearer:.25,look:.22,further:.1} as const;
const smooth=(u:number)=>u*u*(3-2*u);
export class LeanOut{
 /** 1 out of the machine's left, -1 out of its right. */
 side:1|-1=-1;private at=-1;private asked=0;private mine=false;
 /** Where the head is: 1 right out on the left, 0 back in the seat, -1 out on the right. */
 get lean(){return Math.sign(this.at)*smooth(Math.abs(this.at));}
 /** Offer the side with the closest hazards. It asks once as they lean out and once
  * for the last bit, so it cannot dither; and never over what the player chose. */
 offer(stage:number,g:Gaps){if(this.mine||stage<=this.asked)return;this.asked=stage;const d=g.left-g.right;if(Math.abs(d)>LEAN.clearer)this.side=d<0?1:-1;}
 pick(side:1|-1){this.side=side;this.mine=true;}
 /** One drag to a side is all it takes. True when it was used up. */
 drag(yaw:number){const to:1|-1=yaw>0?1:-1;if(Math.abs(yaw)<LEAN.look||to===this.side)return false;this.pick(to);return true;}
 /** Looking further round the side they are on already stops here, so it never eats into the next drag across. */
 hold(yaw:number){return this.side>0?Math.min(yaw,LEAN.further):Math.max(yaw,-LEAN.further);}
 step(dt:number,cut=false){const by=2*dt/LEAN.across;this.at=cut?this.side:this.at<this.side?Math.min(this.side,this.at+by):Math.max(this.side,this.at-by);}
 /** The load is down, or they are going backwards: start again next time. */
 rest(){this.asked=0;this.mine=false;}
}
/** One side, then the other: which way somebody looks this long into the last bit. */
export const checkBoth=(seconds:number,first:1|-1,each=1.5):1|-1=>Math.floor(seconds/each)%2?-first as 1|-1:first;

import type * as T from 'three';
import type {PedestrianActors} from '../render/pedestrian-actors';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import {yardWalkStats,yawError,type YardWalkStep} from './yard-locomotion';
/** A walk through a yard the way somebody really goes: off gently, round the corners in a curve, slower the sharper it turns, and up to the work already facing it. */
type P={x:number;z:number};
/** how fast they go round a bend, radians a second: a tight one is taken slowly */
const ROUND=2,TURN=3.7,TURN_UP=16,OFF=1.7,STOP=1.5,STEP=.04,clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),far=(a:P,b:P)=>Math.hypot(a.x-b.x,a.z-b.z);
/** The same way with its corners rounded off, in short pieces. */
export function roundCorners(way:readonly P[],round=.65):P[]{
 const out:P[]=[{...way[0]}],to=(b:P)=>{const a=out[out.length-1],n=Math.ceil(far(a,b)/STEP);for(let i=1;i<=n;i++)out.push({x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n});};
 for(let i=1;i<way.length-1;i++){const a=way[i-1],b=way[i],c=way[i+1],la=far(a,b),lc=far(b,c);if(la<1e-6||lc<1e-6)continue;const r=Math.min(round,la/2,lc/2),p={x:b.x+(a.x-b.x)*r/la,z:b.z+(a.z-b.z)*r/la},q={x:b.x+(c.x-b.x)*r/lc,z:b.z+(c.z-b.z)*r/lc};to(p);const n=Math.max(2,Math.ceil(r*2/STEP));for(let k=1;k<=n;k++){const u=k/n,v=1-u;out.push({x:p.x*v*v+2*b.x*u*v+q.x*u*u,z:p.z*v*v+2*b.z*u*v+q.z*u*u});}}
 to(way[way.length-1]);return out;
}
export class YardPath{
 private pts:P[];private at:number[]=[0];private s=0;private v=0;private w=0;
 /** `face`: how they stand at the end. `back`: a step or two with their face kept that way, for stepping away from something. */
 constructor(way:readonly P[],private speed:number,private face?:number,private back=false,/** is this way free? corners are cut less where it is not */free?:(way:readonly P[])=>boolean){this.pts=roundCorners(way);if(free)for(const r of [.65,.4,.2,.08,.001])if(free(this.pts=roundCorners(way,r)))break;for(let i=1;i<this.pts.length;i++)this.at.push(this.at[i-1]+far(this.pts[i-1],this.pts[i]));}
 get length(){return this.at[this.at.length-1];}
 private point(s:number):P{let i=1;while(i<this.at.length-1&&this.at[i]<s)i++;const a=this.pts[i-1],b=this.pts[i]??a,l=(this.at[i]??0)-this.at[i-1],u=l>0?clamp((s-this.at[i-1])/l,0,1):1;return {x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u};}
 /** How sharply the next half metre bends, radians a metre. */
 private bend(){const way=(s:number)=>{const a=this.point(Math.min(s,this.length-.1)),b=this.point(Math.min(s,this.length-.1)+.1);return Math.atan2(b.x-a.x,b.z-a.z);};let most=0;for(let d=0;d<.45;d+=.15){const s=Math.max(0,this.s)+d;if(s+.2>=this.length)break;most=Math.max(most,Math.abs(yawError(way(s+.2),way(s)))/.2);}return most;}
 step(nav:PedestrianActors,root:T.Object3D,solids:readonly PedestrianSolid[],dt:number):YardWalkStep{
  const left=this.length-this.s,yaw0=root.rotation.y,here={x:root.position.x,z:root.position.z},a=this.point(Math.max(0,Math.min(this.s,this.length-.1))),b=this.point(this.s+clamp(this.v*.25,.25,.3)),way=far(a,b)>1e-4?Math.atan2(b.x-a.x,b.z-a.z):yaw0;
  const want=this.face!==undefined&&(this.back||left<.02)?this.face:way,err=yawError(want,root.rotation.y);
  // The turn itself starts and stops softly.
  const turn=clamp(err*7,-TURN,TURN);this.w+=clamp(turn-this.w,-TURN_UP*dt,TURN_UP*dt);const by=clamp(this.w*dt,-Math.abs(err),Math.abs(err));root.rotation.y+=by;
  const open=this.back?1:clamp((1.05-Math.abs(err))/.75,0,1),most=Math.min(this.speed*open,this.back?9:Math.max(.4,ROUND/Math.max(.01,this.bend())),Math.sqrt(2*STOP*left)+.05);this.v=Math.min(most,this.v+OFF*dt);
  const go=Math.min(left,this.v*dt);if(go>0){this.s+=go;const p=this.point(this.s);nav.move(root,{x:p.x,y:0,z:p.z} as T.Vector3,solids,far(here,p)+1e-6);}
  root.updateMatrixWorld(true);
  const dx=root.position.x-here.x,dz=root.position.z-here.z,d=Math.hypot(dx,dz),moved=d>1e-7,turnRadians=Math.abs(yawError(root.rotation.y,yaw0)),turning=!moved&&turnRadians>1e-6,mode=moved?(this.back?'aligned':'travel'):turning?'turn':'idle',s=yardWalkStats(nav);
  if(dt>0)s.maxYawRate=Math.max(s.maxYawRate,turnRadians/dt);if(turning)s.turnSamples++;
  if(moved){const dot=(dx*Math.sin(root.rotation.y)+dz*Math.cos(root.rotation.y))/d;if(this.back){s.alignedSamples++;if(dot<0)s.alignedReverse++;}else{s.travelSamples++;s.travelDistance+=d;s.minForwardDot=Math.min(s.minForwardDot,dot);}}
  return {arrived:this.length-this.s<1e-4&&(this.face===undefined||Math.abs(yawError(this.face,root.rotation.y))<.015),turning,turnRadians,mode};
 }
}

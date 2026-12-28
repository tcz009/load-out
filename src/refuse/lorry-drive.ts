import {proportionalDriveSpeed} from '../forklift/drive-input';
import {wrapAngle,type Solid} from '../plant/forklift-motion';
import {Contacts,type Part} from '../plant/platform-lift';
import {LORRY,local,type Point,type Shift,type Spot} from './refuse-plan';
import {LIFT,liftAt} from './refuse-rig';
/** The dustbin lorry at the wheel, and its bin lift on the lever. Same stick,
 * same way round as every other machine: 0 faces +z, stick right goes right.
 * Pure game maths in metres, not operating guidance. */
const clamp=(n:number,a=-1,b=1)=>Math.max(a,Math.min(b,n));
export type LorryPose={x:number;z:number;yaw:number;speed:number;/** front wheels, + turns it right */steer:number;/** metres rolled, for the wheels */rolled:number};
export const partsOf=(p:Spot):Part[]=>[{rect:{...local(p,0,(LORRY.front-LORRY.rear)/2),hx:LORRY.half,hz:(LORRY.front+LORRY.rear)/2,yaw:p.yaw},top:3.4}];
export class LorryMotion{
 pose:LorryPose;readonly bumps:{id:string;hit:number}[]=[];private contacts=new Contacts();
 constructor(p:Spot){this.pose={x:p.x,z:p.z,yaw:p.yaw,speed:0,steer:0,rolled:0};}
 step(dt:number,i:{throttle:number;steer:number;creep?:boolean},solids:readonly Solid[]){
  if(!(dt>0))return;const p=this.pose,k=i.creep?.45:1,want=clamp(i.steer)*LORRY.maxSteer;p.steer+=clamp(want-p.steer,-1.05*dt,1.05*dt);
  p.speed=proportionalDriveSpeed(p.speed,clamp(i.throttle),dt,1.5,3.2,LORRY.forward*k,LORRY.reverse*k,!!i.creep);if(Math.abs(p.speed)<1e-4)return;
  // It pivots about its back wheels.
  const a=local(p,0,LORRY.axle),yaw=wrapAngle(p.yaw-p.speed*Math.tan(p.steer)/LORRY.wheelbase*dt),mid=wrapAngle(p.yaw+wrapAngle(yaw-p.yaw)/2),ax=a.x+Math.sin(mid)*p.speed*dt,az=a.z+Math.cos(mid)*p.speed*dt,next={x:ax-Math.sin(yaw)*LORRY.axle,z:az-Math.cos(yaw)*LORRY.axle,yaw};
  const hit=this.contacts.stops(partsOf(p),partsOf(next),solids);if(hit){if(this.contacts.fresh(hit))this.bumps.push({id:hit,hit:Math.abs(p.speed)});p.speed=0;return;}
  Object.assign(p,next);p.rolled+=p.speed*dt;this.contacts.settle(partsOf(p),solids);
 }
}
/** The line its back wheels take, from where it stops out to the road and along
 * it. Backwards along this is the way in. */
export function lineOut(s:Shift,along:number,step=.25,R=8):Point[]{
 const a=local(s.stop,0,LORRY.axle),out:Point[]=[];
 if(!s.corner){for(let d=0;d<=along;d+=step)out.push({x:a.x+s.out*d,z:s.road});return out;}
 for(let z=a.z;z<s.road-R;z+=step)out.push({x:a.x,z});
 for(let t=0;t<PI2;t+=step/R)out.push({x:a.x+s.out*R*(1-Math.cos(t)),z:s.road-R+R*Math.sin(t)});
 for(let d=0;d<=along;d+=step)out.push({x:a.x+s.out*(R+d),z:s.road});return out;
}
const PI2=Math.PI/2;
const onRoad=(s:Shift,axle:Point):Spot=>{const yaw=s.out*PI2;return {x:axle.x-Math.sin(yaw)*LORRY.axle,z:axle.z-Math.cos(yaw)*LORRY.axle,yaw};};
/** Where it starts backing from, where it first comes in from, and where it is off site. */
export const startOf=(s:Shift):Spot=>onRoad(s,lineOut(s,s.run).at(-1)!);
export const comesFrom=(s:Shift):Spot=>{const p=startOf(s);return {...p,x:p.x-s.out*30};};
export const gateOf=(s:Shift):Point=>({x:startOf(s).x+s.out*21,z:s.road});
/** The crew's driver: the same stick, looking a little way along the line. */
export function follow(p:LorryPose,path:readonly Point[],back:boolean,stopAt=true):{throttle:number;steer:number;left:number;off:number}{
 const a=local(p,0,LORRY.axle);let near=0,best=Infinity;path.forEach((q,i)=>{const d=Math.hypot(q.x-a.x,q.z-a.z);if(d<best-1e-9){best=d;near=i;}});
 let ahead=near,run=0;while(ahead<path.length-1&&run<3.1){run+=Math.hypot(path[ahead+1].x-path[ahead].x,path[ahead+1].z-path[ahead].z);ahead++;}
 let aim=path[ahead];if(run<3.1&&path.length>1){const e=path.at(-1)!,b=path.at(-2)!,l=Math.hypot(e.x-b.x,e.z-b.z)||1,o=3.1-run;aim={x:e.x+(e.x-b.x)/l*o,z:e.z+(e.z-b.z)/l*o};}
 const dx=aim.x-a.x,dz=aim.z-a.z,s=Math.sin(p.yaw),c=Math.cos(p.yaw),left=dx*c-dz*s,d2=dx*dx+dz*dz||1,curve=2*left/d2;
 const e=path.at(-1)!,f=path.at(-2)??e,l=Math.hypot(e.x-f.x,e.z-f.z)||1,past=((a.x-e.x)*(e.x-f.x)+(a.z-e.z)*(e.z-f.z))/l,left0=near>=path.length-2?-past:(path.length-1-near)*Math.hypot(e.x-f.x,e.z-f.z);
 const steer=clamp(-Math.atan(curve*LORRY.wheelbase)/LORRY.maxSteer),pace=stopAt?clamp(left0/2.4,.12,1):1;
 return {throttle:stopAt&&left0<.03?0:(back?-1:1)*pace,steer,left:left0,off:best};
}
// ---- the banksman --------------------------------------------------------------
export type Signal='back'|'left'|'right'|'steady'|'hold';
export type Fit={/** still to go back */along:number;/** + too far to the lorry's own left */across:number;turn:number;on:boolean;bang:boolean};
export function fitOf(p:Spot,stop:Spot):Fit{const dx=p.x-stop.x,dz=p.z-stop.z,s=Math.sin(stop.yaw),c=Math.cos(stop.yaw),along=dx*s+dz*c,across=dx*c-dz*s,turn=wrapAngle(p.yaw-stop.yaw);return {along,across,turn,on:Math.abs(along)<.45&&Math.abs(across)<.5&&Math.abs(turn)<.13,bang:Math.abs(along)<.2&&Math.abs(across)<.16&&Math.abs(turn)<.05};}
/** What the banksman shows now: which way the tail has to go, or how far. */
export function signalFor(p:LorryPose,s:Shift,path:readonly Point[]):{signal:Signal;text:string}{
 const f=fitOf(p,s.stop);if(f.on&&Math.abs(f.along)<.2||f.along<-.05&&Math.abs(f.across)<.8)return {signal:'hold',text:'HOLD IT THERE'};
 const w=follow(p,path,true),ask=w.steer-p.steer/LORRY.maxSteer;
 if(Math.abs(ask)>.3)return ask>0?{signal:'right',text:'WHEEL RIGHT'}:{signal:'left',text:'WHEEL LEFT'};
 return w.left<2.2?{signal:'steady',text:'STEADY · '+w.left.toFixed(1)+' m'}:{signal:'back',text:'BACK · '+Math.round(w.left)+' m'};
}
// ---- the lift --------------------------------------------------------------------
/** Hold the lever up to raise and tip, down to bring it back. Rubbish slides out
 * once it is well over; the last of it wants a shake at the top. */
export type LiftState={/** the whole travel, 0 on the ground to 1 right over */u:number;v:number;/** what is still in the bin */left:number;shakes:number;/** which way the lever last really moved it */dir:number;/** set down too fast */slams:number;done:boolean};
export const newLift=():LiftState=>({u:0,v:0,left:1,shakes:0,dir:0,slams:0,done:false});
export const STUCK=.28,SHAKE=.34;const RATE=.19;
export function stepLift(l:LiftState,lever:number,dt:number):{hooked:boolean;dropped:number;thud:boolean;shook:boolean}{
 if(l.done||!(dt>0))return {hooked:liftAt(l.u).hooked,dropped:0,thud:false,shook:false};
 const low=l.u<.16,want=clamp(lever)*RATE*(low&&lever<0?1.15:1);l.v+=clamp(want-l.v,-1.5*dt,1.5*dt);let u=l.u+l.v*dt,thud=false,dropped=0,shook=false;
 if(u>=1){u=1;if(l.v>.06)thud=true;l.v=0;}
 if(u<=0){if(l.u>0){if(-l.v>.11)l.slams++;thud=true;if(l.left<=.001)l.done=true;}u=0;l.v=0;}
 l.u=u;const over=liftAt(u).tip;
 if(over>1.72&&l.left>STUCK){const n=Math.min(l.left-STUCK,dt*.42*clamp((over-1.6)/.5,.2,1));l.left-=n;dropped+=n;}
 const way=Math.abs(l.v)>.05?Math.sign(l.v):l.dir,turned=l.dir!==0&&way!==l.dir;l.dir=way;
 // A shake: the lever snapped the other way while it is right over.
 if(over>1.78&&l.left<=STUCK+1e-6&&l.left>0&&turned){const n=Math.min(l.left,STUCK*SHAKE+1e-6);l.left-=n;dropped+=n;l.shakes++;shook=true;if(l.left<.012){dropped+=l.left;l.left=0;}}
 return {hooked:liftAt(u).hooked,dropped,thud,shook};
}
/** The crew's hand on the same lever. */
export function leverFor(l:LiftState,time:number):number{
 if(l.left<=0)return l.u>.15?-1:-.5;if(liftAt(l.u).tip<LIFT.tip-.06&&l.left>STUCK+1e-6)return 1;
 if(l.left>STUCK+1e-6)return l.u<.985?1:0;return Math.sin(time*7)>0?1:-1;
}

import {forward,wrapAngle,type Solid} from '../plant/forklift-motion';
import {PEDESTRIAN_RADIUS,pedestrianClear,pedestrianRecovery,pedestrianRoute,pedestrianSegmentClear,type PedestrianPoint,type PedestrianSolid} from '../render/pedestrian-nav';
import type {Target} from './changeover-state';
/** The stagehand the player moves: the same thumb stick as the machines, on
 * foot. Solid things are solid; the shared pedestrian rules decide that. */
export const WALK={speed:2.3,creep:.8,accel:9,/** rad/s: a person coming round, not spinning */turn:5,load:{item:.9,lead:1,steps:.72,piece:.85,skirt:.6}} as const;
/** How far ahead of the feet a thing in the hands is. */
export const HANDS=.55;
/** Half a person, elbows in, for working right up against something. */
export const ELBOW=.2;
export const walkable=(solids:readonly Solid[]):PedestrianSolid[]=>solids.filter(s=>(s.y0??0)<1.7).map(s=>({id:s.id,x:s.x,z:s.z,halfX:s.hx,halfZ:s.hz,yaw:s.yaw??0}));
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export const ease=(a:number,b:number,dt:number,turn:number=WALK.turn)=>{const d=wrapAngle(b-a);return wrapAngle(a+clamp(d,-turn*dt,turn*dt));};
/** Slower while the body is still coming round, so nobody slides sideways. */
export const facingPace=(heading:number,way:number)=>clamp(Math.cos(wrapAngle(way-heading)),.2,1);
export class StageWalk{
 x:number;z:number;heading=0;private vx=0;private vz=0;route:PedestrianPoint[]|null=null;/** to face once there */private face:PedestrianPoint|null=null;
 /** `full` is their pace with nothing in the way and nothing in their hands, `turn` how fast they come round. */
 constructor(at:PedestrianPoint,readonly full:number=WALK.speed,readonly turn:number=WALK.turn){this.x=at.x;this.z=at.z;}
 get speed(){return Math.hypot(this.vx,this.vz);}
 get velocity(){return {x:this.vx,z:this.vz};}
 get arrived(){return !!this.route&&this.route.length===0;}
 get busy(){return !!this.route&&this.route.length>0;}
 stop(){this.route=null;this.face=null;}
 /** Stands still where they are, and still means to go on. */
 halt(){this.vx=this.vz=0;}
 /** Where a thing in the hands is. */
 hands(ahead=HANDS){const f=forward(this.heading);return {x:this.x+f.x*ahead,z:this.z+f.z*ahead};}
 /** Set off on foot, round whatever is in the way. False when there is no way. */
 goTo(to:PedestrianPoint,face:PedestrianPoint|null,solids:readonly PedestrianSolid[]){const r=pedestrianRoute(this,to,solids);this.route=r?.slice(1)??null;this.face=face;return !!r;}
 /** `want` is a world direction, 0 to 1 long. Any push of the stick ends a walk the crew were making on their own. */
 step(dt:number,want:{x:number;z:number},solids:readonly PedestrianSolid[],pace=1){
  if(!(dt>0))return;let wx=want.x,wz=want.z,n=Math.hypot(wx,wz);const top=this.full*pace;if(n>.12)this.stop();
  if(!pedestrianClear(this,solids)){const out=pedestrianRecovery(this,solids,1.4*dt);if(out){this.x=out.x;this.z=out.z;}}
  if(this.route?.length){const q=this.route[0],dx=q.x-this.x,dz=q.z-this.z,d=Math.hypot(dx,dz),go=top*dt*facingPace(this.heading,Math.atan2(dx,dz));
   if(d<=go){if(pedestrianSegmentClear(this,q,solids)){this.x=q.x;this.z=q.z;}this.route.shift();if(!this.route.length)this.vx=this.vz=0;return;}
   // Something has moved into the way: give up rather than walk through it.
   const next={x:this.x+dx/d*go,z:this.z+dz/d*go};if(!pedestrianSegmentClear(this,next,solids)){this.stop();this.vx=this.vz=0;return;}
   this.vx=dx/d*go/dt;this.vz=dz/d*go/dt;this.x=next.x;this.z=next.z;this.heading=ease(this.heading,Math.atan2(dx,dz),dt,this.turn);return;}
  if(this.route){this.vx=this.vz=0;if(this.face)this.heading=ease(this.heading,Math.atan2(this.face.x-this.x,this.face.z-this.z),dt,this.turn);return;}
  if(n>1){wx/=n;wz/=n;n=1;}if(n>.12){const f=facingPace(this.heading,Math.atan2(wx,wz));wx*=f;wz*=f;}const k=Math.min(1,WALK.accel*dt/Math.max(.3,top)*1.6);this.vx+=(wx*top-this.vx)*k;this.vz+=(wz*top-this.vz)*k;if(n<.02&&this.speed<.05)this.vx=this.vz=0;
  const to={x:this.x+this.vx*dt,z:this.z+this.vz*dt};
  const past=n>.12&&!pedestrianSegmentClear(this,to,solids)?this.corner(wx,wz,solids):null;
  if(past){const go=Math.min(top*.6*dt,Math.hypot(past.x,past.z)),d=Math.hypot(past.x,past.z);this.vx=past.x/d*go/dt;this.vz=past.z/d*go/dt;this.x+=this.vx*dt;this.z+=this.vz*dt;}
  else if(pedestrianSegmentClear(this,to,solids)){this.x=to.x;this.z=to.z;}
  else if(pedestrianSegmentClear(this,{x:to.x,z:this.z},solids)){this.x=to.x;this.vz=0;}
  else if(pedestrianSegmentClear(this,{x:this.x,z:to.z},solids)){this.z=to.z;this.vx=0;}
  else this.vx=this.vz=0;
  if(n>.12)this.heading=ease(this.heading,Math.atan2(wx,wz),dt,this.turn);
 }
 /** Caught on a corner with a clear way just beside it: the half step round it anybody would take. Null against anything wider. */
 private corner(wx:number,wz:number,solids:readonly PedestrianSolid[]){const n=Math.hypot(wx,wz);if(n<1e-6)return null;const x=wx/n,z=wz/n;for(const by of [.08,.16,.24,.32])for(const s of [1,-1]){const p={x:this.x+z*by*s,z:this.z-x*by*s};if(pedestrianSegmentClear(this,p,solids)&&pedestrianSegmentClear(p,{x:p.x+x*.4,z:p.z+z*.4},solids))return {x:p.x-this.x,z:p.z-this.z};}return null;}
 /** Facing what it walked up to. */
 get facing(){return !this.face||Math.abs(wrapAngle(Math.atan2(this.face.x-this.x,this.face.z-this.z)-this.heading))<.12;}
}
export const inReach=(p:PedestrianPoint,t:Pick<Target,'x'|'z'|'reach'>)=>Math.hypot(t.x-p.x,t.z-p.z)<=t.reach;
/** Somewhere clear to stand and work at a thing, nearest first. `off` stands that far away exactly; `down` is what is about to be set down there. */
export function standFor(from:PedestrianPoint,t:Pick<Target,'x'|'z'|'reach'>,solids:readonly PedestrianSolid[],off?:number,down?:PedestrianSolid|null):PedestrianPoint|null{
 const all:PedestrianPoint[]=[];for(const r of off===undefined?[t.reach*.72,t.reach*.86,t.reach*.96]:[off])for(let i=0;i<24;i++){const a=i*Math.PI/12,p={x:t.x+Math.sin(a)*r,z:t.z+Math.cos(a)*r};if(pedestrianClear(p,solids,PEDESTRIAN_RADIUS+.02)&&(!down||pedestrianClear(p,[down],ELBOW)))all.push(p);}
 all.sort((a,b)=>Math.hypot(a.x-from.x,a.z-from.z)-Math.hypot(b.x-from.x,b.z-from.z));
 for(const p of all.slice(0,10))if(pedestrianRoute(from,p,solids))return p;return null;
}

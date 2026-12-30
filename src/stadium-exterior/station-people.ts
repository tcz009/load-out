import {SITE_WALK} from '../render/pedestrian-actors';
import {F25,wrapAngle} from '../plant/forklift-motion';
import {BATCHES,type ExteriorState} from './exterior-plan';
import {PED_CARGO,STATION,bayFor,stockFor,type StationDrive} from './station-drive';
/** The people on foot at Station to Stadium. A banksman at each end: they wait at
 * the side of the apron, walk to their mark when they are called and walk off it
 * again. GUESS: one at each end, as the two are the whole length of the job apart.
 * Game movement only. */
export type Foot={x:number;z:number;yaw:number;/** metres walked, for the legs */walked:number};
const {truckX,endZ}=STATION,MARK=truckX+2.4,SIDE=-12;
/** Nobody steps nearer than this to plant or a load. */
export const PLANT_ROOM=.6;
/** From a point to a box that may be turned; 0 inside it. */
export function toBox(px:number,pz:number,b:{x:number;z:number;yaw:number},hx:number,z0:number,z1:number){const c=Math.cos(b.yaw),n=Math.sin(b.yaw),dx=px-b.x,dz=pz-b.z,lx=dx*c-dz*n,lz=dx*n+dz*c;return Math.hypot(Math.max(0,Math.abs(lx)-hx),Math.max(0,z0-lz,lz-z1));}
/** The nearest of the forklift, its forks, the flatbed and every rack. */
export function toPlant(x:number,z:number,d:StationDrive){
 const p=d.forklift.pose,t=d.truck,f={x:p.x,z:p.z,yaw:p.heading};
 return Math.min(toBox(x,z,f,F25.half,F25.rear,F25.face),toBox(x,z,f,PED_CARGO.tineAt+.05,0,PED_CARGO.forkTip!),toBox(x,z,{x:t.x,z:t.z,yaw:t.heading},1.35,-3.4,3.75),...BATCHES.map(b=>toBox(x,z,d.racks[b],PED_CARGO.hx,-PED_CARGO.hz,PED_CARGO.hz)));
}
export class StationPeople{
 readonly yard:Foot;readonly arena:Foot={x:SIDE,z:endZ-2.55,yaw:-Math.PI/2,walked:0};
 constructor(d:StationDrive,s:ExteriorState){
  const z=this.stock(d,s),v=d.vehicle(s);this.yard={x:SIDE,z,yaw:-Math.PI/2,walked:0};
  if(s.banksmanReady&&v==='yard')this.yard.x=MARK;if(s.banksmanReady&&v==='arena')this.arena.x=MARK;
 }
 /** Beside the rack that goes, or comes back, next. */
 private stock(d:StationDrive,s:ExteriorState){return stockFor(d.returning?BATCHES[Math.min(BATCHES.length-1,s.delivered.length)]:d.activeTag).z+.65;}
 step(d:StationDrive,s:ExteriorState,dt:number){
  const v=d.vehicle(s),at=(want:boolean)=>s.banksmanReady&&want;
  while(dt>1e-6){const t=Math.min(.05,dt);dt-=t;this.go(this.yard,at(v==='yard'),this.stock(d,s),d,t);this.go(this.arena,at(v==='arena'),endZ-2.55,d,t);}
 }
 private go(f:Foot,called:boolean,z:number,d:StationDrive,dt:number){
  // Off the lane first, then along the side, then in to the mark.
  const along=Math.abs(f.z-z)>.02,to=along?f.x<SIDE-.02?{x:SIDE,z:f.z}:{x:SIDE,z}:{x:called?MARK:SIDE,z},dx=to.x-f.x,dz=to.z-f.z,l=Math.hypot(dx,dz),n=Math.min(l,SITE_WALK*dt);let face=-Math.PI/2;
  if(l>1e-4){const x=f.x+dx/l*n,q=f.z+dz/l*n,now=toPlant(x,q,d);if(now>=PLANT_ROOM||now>=toPlant(f.x,f.z,d)){f.x=x;f.z=q;f.walked+=n;face=Math.atan2(dx,dz);}}
  const turn=wrapAngle(face-f.yaw);f.yaw=wrapAngle(f.yaw+Math.sign(turn)*Math.min(Math.abs(turn),dt*6));
 }
}
/** Little figures on the drawing board going from the station to the arena. The
 * board is drawn at about a fifth of life size, so a walk there is as much slower. */
export const FANS=18,BOARD=.5/2.3,FAN_ROOM=.26;const FROM=[-2,3],WAY=[5.6,-4],LONG=Math.hypot(WAY[0],WAY[1]);
export function fanAt(i:number,seconds:number,back=false):{x:number;z:number}{
 const t=(seconds*SITE_WALK*BOARD/LONG+i/FANS)%1,k=back?1-t:t,side=(i%3-1)*.27;return {x:FROM[0]+.2+k*WAY[0]-side*WAY[1]/LONG,z:FROM[1]+.28+k*WAY[1]+side*WAY[0]/LONG};
}

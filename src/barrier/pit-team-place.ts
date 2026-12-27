import {F25,STILLAGE,at,type ForkPose,type ForkliftSave,type StillagePose} from '../plant/forklift-motion';
import {TRUCK} from './pit-team-plan';
/** How the lorry drives off: it pulls away gently, and brakes for anything of
 * the yard's still standing in the road in front of it. Metres and seconds. */
export const LORRY={accel:1.02,brake:4,room:.8,side:.3,run:62,clear:14} as const;
/** Clear road in front of the lorry's nose, up to the forklift or the dolly. */
export function roadGap(lorryZ:number,p:ForkPose,s:StillagePose|null){
 const nose=lorryZ-TRUCK.nose,half=TRUCK.half+LORRY.side;let gap=Infinity;
 // Walk round each outline closely enough that no edge can slip through.
 const ring=(hx:number,z0:number,z1:number,put:(x:number,z:number)=>{x:number;z:number})=>{for(let i=0;i<=12;i++)for(let k=0;k<=12;k++){const q=put(-hx+2*hx*i/12,z0+(z1-z0)*k/12);if(Math.abs(q.x-TRUCK.x)<half&&q.z<nose+.02)gap=Math.min(gap,Math.max(0,nose-q.z));}};
 ring(F25.half,F25.rear,F25.tip,(x,z)=>at(p,x,z));
 if(s)ring(STILLAGE.hx,-STILLAGE.hz,STILLAGE.hz,(x,z)=>at({x:s.x,z:s.z,heading:s.yaw},x,z));
 return gap;
}
/** Next speed: never faster than it can stop from in the road it has left. */
export const lorrySpeed=(v:number,gap:number,dt:number)=>gap<=LORRY.room?0:Math.min(v+LORRY.accel*dt,Math.sqrt(2*LORRY.brake*(gap-LORRY.room)));
/** One step of driving off, stopping short of whatever is in the road. */
export function lorryStep(z:number,v:number,gap:number,dt:number){const next=lorrySpeed(v,gap,dt);return {z:z-Math.min(next*dt,Math.max(0,gap-.1)),v:next};}
/** Where the plant stood when the player left, so a drive carries on from there.
 * It has its own key: the shift's saved progress is exactly what it always was. */
export type PitPlace={phase:string;lorry:'here'|'gone';fork:ForkliftSave;stillage:StillagePose};
const key=(id:string)=>'loadout.pit-team.place.v1.'+id;
const num=(v:unknown,a:number,b:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
export function readPlace(id:string,phase:string,storage?:Pick<Storage,'getItem'>):PitPlace|null{
 try{
  const p=JSON.parse((storage??localStorage).getItem(key(id))||'null') as PitPlace|null,f=p?.fork?.pose,h=p?.fork?.hold,s=p?.stillage;
  if(!p||!f||!h||!s||p.phase!==phase||!['here','gone'].includes(p.lorry)||typeof p.fork.carrying!=='boolean')return null;
  const yard=(q:{x:number;z:number})=>num(q.x,-18.5,10)&&num(q.z,-18.6,15.5),turn=(v:unknown)=>num(v,-7,7);
  if(!yard(f)||!yard(s)||!turn(f.heading)||!turn(s.yaw)||!num(f.fork,F25.minTop,F25.maxTop)||!num(f.tilt,-.06,.1)||!num(f.shift,-.14,.14)||!num(s.y,-.01,3))return null;
  if(!num(h.x,-.2,.2)||!num(h.z,-3,3)||!turn(h.yaw))return null;
  return p;
 }catch{return null;}
}
export function writePlace(id:string,p:PitPlace,storage?:Pick<Storage,'setItem'>){try{(storage??localStorage).setItem(key(id),JSON.stringify(p));}catch{/* private mode */}}
export function clearPlace(id:string,storage?:Pick<Storage,'removeItem'>){try{(storage??localStorage).removeItem(key(id));}catch{/* private mode */}}

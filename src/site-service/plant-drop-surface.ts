/** Plant Drop: where things rest, and whether they fit. Pure lookups on measured model data.
 * No motion, input, timing or rendering: the shared vehicle controller owns those.
 * Fictional game layout only; not transport, loading or operating guidance.
 *
 * Trailer space: ground is y 0, +Z is towards the cab, +X is the lorry's left, metres.
 * Heading 0 faces +Z and +PI/2 faces +X, exactly as in src/plant/forklift-motion.ts.
 * Pitch is + nose up, roll is + left side up. Draw with rotation order YXZ and (-pitch, heading, roll). */
import {SURFACES,SOLIDS,type TrailerState,type SurfaceId} from './plant-drop-data';
export type {TrailerState,SurfaceId} from './plant-drop-data';
export type Surface={readonly id:SurfaceId;readonly x0:number;readonly x1:number;/** z, y points, rising z */readonly line:readonly (readonly [number,number])[]};
/** Same shape as Solid in forklift-motion.ts. `carries` names the driving surface on top of it, if any. */
export type PlantSolid={readonly id:string;readonly x:number;readonly z:number;readonly hx:number;readonly hz:number;readonly yaw?:number;readonly y0:number;readonly y1:number;readonly carries?:SurfaceId};
export type Axle={readonly z:number;readonly r:number;/** tyre edges either side of the middle */readonly x:readonly [number,number]};
export type Machine={readonly id:string;readonly rear:Axle;readonly front:Axle;readonly box:{readonly x:number;readonly z0:number;readonly z1:number;readonly top:number}};
export type Pose={x:number;z:number;heading:number};
export type WheelRest={/** height of the wheel centre */y:number;surface:SurfaceId|'ground';/** share of the tyre's width that is really carried, 0 to 1 */held:number};
export type Rest={x:number;/** height of the machine's own origin, which is ground level on the flat */y:number;z:number;heading:number;pitch:number;roll:number;/** rear left, rear right, front left, front right */wheels:readonly [WheelRest,WheelRest,WheelRest,WheelRest]};

export const surfacesFor=(state:TrailerState):readonly Surface[]=>SURFACES[state];
export const solidsFor=(state:TrailerState):readonly PlantSolid[]=>SOLIDS[state];

/** Highest driving surface at a point. The ground is always there. */
export function heightAt(surfaces:readonly Surface[],x:number,z:number):{y:number;id:SurfaceId|'ground'}{
 let y=0,id:SurfaceId|'ground'='ground';
 for(const s of surfaces){
  const l=s.line,n=l.length;if(x<s.x0||x>s.x1||z<l[0][0]||z>l[n-1][0])continue;
  let i=1;while(i<n-1&&z>l[i][0])i++;const [z0,y0]=l[i-1],[z1,y1]=l[i],h=y0+(y1-y0)*(z-z0)/(z1-z0);
  if(h>y){y=h;id=s.id;}
 }
 return {y,id};
}
const LANES=7,ROLL=18;
/** Rest one tyre on whatever is under it. A round tyre meets a slope ahead of its axle, so the whole lower half is tested. */
export function restWheel(surfaces:readonly Surface[],x:number,z:number,heading:number,halfWidth:number,r:number):WheelRest{
 const s=Math.sin(heading),c=Math.cos(heading),lanes:{y:number;id:SurfaceId|'ground'}[]=[];
 for(let i=0;i<LANES;i++){
  const a=((i+.5)/LANES*2-1)*halfWidth;let y=-Infinity,id:SurfaceId|'ground'='ground';
  for(let k=-ROLL;k<=ROLL;k++){const d=k/ROLL*r,h=heightAt(surfaces,x+a*c+d*s,z-a*s+d*c),t=h.y+Math.sqrt(Math.max(0,r*r-d*d));if(t>y){y=t;id=h.id;}}
  lanes.push({y,id});
 }
 const best=lanes.reduce((a,b)=>b.y>a.y?b:a);
 return {y:best.y,surface:best.id,held:lanes.filter(l=>best.y-l.y<.03).length/LANES};
}
/** How a machine sits at a place: each wheel first, then the pitch and roll that puts both axles on them. The front axle sets the roll. */
export function restMachine(surfaces:readonly Surface[],m:Machine,p:Pose):Rest{
 const s=Math.sin(p.heading),c=Math.cos(p.heading),R=m.rear,F=m.front;let pitch=0,wheels!:[WheelRest,WheelRest,WheelRest,WheelRest],hr=0;
 const wheel=(a:Axle,side:-1|1,cp:number,sp:number)=>{const mid=side*(a.x[0]+a.x[1])/2,ahead=a.z*cp-a.r*sp;return restWheel(surfaces,p.x+mid*c+ahead*s,p.z-mid*s+ahead*c,p.heading,(a.x[1]-a.x[0])/2,a.r);};
 // Pitch moves the axles a little and the axles decide the pitch: settle it.
 for(let i=0;i<6;i++){
  const cp=Math.cos(pitch),sp=Math.sin(pitch);wheels=[wheel(R,1,cp,sp),wheel(R,-1,cp,sp),wheel(F,1,cp,sp),wheel(F,-1,cp,sp)];
  hr=(wheels[0].y+wheels[1].y)/2;const hf=(wheels[2].y+wheels[3].y)/2,dz=F.z-R.z,dy=F.r-R.r,reach=Math.hypot(dz,dy);
  const next=Math.asin(Math.max(-1,Math.min(1,(hf-hr)/reach)))-Math.atan2(dy,dz);if(Math.abs(next-pitch)<1e-6)break;pitch=next;
 }
 if(Math.abs(pitch)<1e-9)pitch=0;
 const track=F.x[0]+F.x[1],roll=Math.asin(Math.max(-1,Math.min(1,(wheels[2].y-wheels[3].y)/track)));
 return {x:p.x,y:hr-R.r*Math.cos(pitch)-R.z*Math.sin(pitch),z:p.z,heading:p.heading,pitch,roll,wheels};
}
/** A point fixed to the machine (across, up, ahead), in trailer space. */
export function onMachine(r:Rest,x:number,y:number,z:number):[number,number,number]{
 const cr=Math.cos(r.roll),sr=Math.sin(r.roll),x1=x*cr-y*sr,y1=x*sr+y*cr,cp=Math.cos(r.pitch),sp=Math.sin(r.pitch),y2=y1*cp+z*sp,z2=z*cp-y1*sp,s=Math.sin(r.heading),c=Math.cos(r.heading);
 return [r.x+x1*c+z2*s,r.y+y2,r.z-x1*s+z2*c];
}
/** Smallest gap between the machine's underside and whatever is below it. Under 0 means it would strike. */
export function clearance(surfaces:readonly Surface[],r:Rest,underside:readonly (readonly [number,number,number])[]):{gap:number;at:readonly [number,number,number]|null}{
 let gap=Infinity,at:readonly [number,number,number]|null=null;
 for(const p of underside){const w=onMachine(r,p[0],p[1],p[2]),g=w[1]-heightAt(surfaces,w[0],w[2]).y;if(g<gap){gap=g;at=p;}}
 return {gap,at};
}
/** Underside points with the forks at a height. Rails travel half as far as the carriage, as on the model.
 * Forks let right down lie on the ground the wheels stand on. They never reach below it, or flat ground
 * would count as something struck and the machine could move neither way. */
export type Underside={readonly body:readonly (readonly [number,number,number])[];readonly rails?:readonly (readonly [number,number,number])[];readonly carriage?:readonly (readonly [number,number,number])[];readonly restTop?:number};
export function undersideAt(u:Underside,forkTop?:number):(readonly [number,number,number])[]{
 const up=forkTop===undefined||u.restTop===undefined?0:forkTop-u.restTop,lift=(l:readonly (readonly [number,number,number])[]|undefined,d:number)=>(l??[]).map(([x,y,z])=>[x,y+d,z] as const);
 return [...u.body,...lift(u.rails,Math.max(0,up)/2),...lift(u.carriage,up).map(([x,y,z])=>[x,Math.max(0,y),z] as const)];
}
/** Biggest step a tyre can take between two nearby places: a kerb, not a climb. The toe's own lip is 3 cm. */
export const MAX_STEP=.06;
export type Block={why:'edge'|'strike'|'solid';id:string};
/** Can the machine go from one resting place to the next? Null means yes. The caller chooses what to do about a no.
 * Ramps and decks are tested by height, so only solids that carry nothing are tested by footprint. */
export function blocked(state:TrailerState,m:Machine,underside:readonly (readonly [number,number,number])[],from:Rest,to:Rest,extra:readonly PlantSolid[]=[]):Block|null{
 const surfaces=SURFACES[state],travel=Math.hypot(to.x-from.x,to.z-from.z);
 for(let i=0;i<4;i++){
  const a=from.wheels[i],b=to.wheels[i];
  if(b.held<.5)return {why:'edge',id:b.surface};
  if(Math.abs(b.y-a.y)>MAX_STEP+travel*.6)return {why:'edge',id:b.surface==='ground'?a.surface:b.surface};
 }
 const under=clearance(surfaces,to,underside);if(under.gap<-1e-6)return {why:'strike',id:heightAtMachine(surfaces,to,under.at!)};
 // Something low on the deck may pass beneath the body, so it meets tyres and underside; anything taller meets the whole machine.
 for(const s of [...SOLIDS[state],...extra])if(!s.carries&&(s.y1-to.y<LOW?runsOver(m,to,s,underside):touches(m,to,s)))return {why:'solid',id:s.id};
 return null;
}
const heightAtMachine=(surfaces:readonly Surface[],r:Rest,p:readonly [number,number,number])=>{const w=onMachine(r,p[0],p[1],p[2]);return heightAt(surfaces,w[0],w[2]).id;};
const LOW=.25;
/** Tyres and underside against something low, such as the two landing-leg caps on the deck. */
export function runsOver(m:Machine,r:Rest,s:PlantSolid,underside:readonly (readonly [number,number,number])[]):boolean{
 const inside=(x:number,z:number,grow=0)=>{const q=s.yaw??0,c=Math.cos(q),n=Math.sin(q),dx=x-s.x,dz=z-s.z;return Math.abs(dx*c-dz*n)<s.hx+grow&&Math.abs(dx*n+dz*c)<s.hz+grow;};
 for(const a of [m.rear,m.front]){
  const h=s.y1-r.y;if(h<=.012)continue;const reach=Math.sqrt(Math.max(0,a.r*a.r-Math.max(0,a.r-h)**2));
  for(const side of [-1,1])for(let i=0;i<=6;i++)for(let k=-6;k<=6;k++){const w=onMachine(r,side*(a.x[0]+(a.x[1]-a.x[0])*i/6),a.r,a.z+reach*k/6);if(inside(w[0],w[2]))return true;}
 }
 return underside.some(p=>{const w=onMachine(r,p[0],p[1],p[2]);return w[1]<s.y1&&w[1]>s.y0&&inside(w[0],w[2]);});
}
/** Footprint and height test between a machine's box and a solid. */
export function touches(m:Machine,r:Rest,s:PlantSolid):boolean{
 const lift=.05,ends=[onMachine(r,0,lift,m.box.z0),onMachine(r,0,lift,m.box.z1)],low=Math.min(ends[0][1],ends[1][1]),high=Math.max(ends[0][1],ends[1][1])+m.box.top;
 if(s.y1<=low+.012||s.y0>=high)return false;
 const a={x:(ends[0][0]+ends[1][0])/2,z:(ends[0][2]+ends[1][2])/2,hx:m.box.x,hz:(m.box.z1-m.box.z0)/2*Math.cos(r.pitch),yaw:r.heading},b={x:s.x,z:s.z,hx:s.hx,hz:s.hz,yaw:s.yaw??0},dx=b.x-a.x,dz=b.z-a.z;
 return [a.yaw,a.yaw+Math.PI/2,b.yaw,b.yaw+Math.PI/2].every(q=>{const ux=Math.cos(q),uz=-Math.sin(q),e=(o:typeof a)=>Math.abs(ux*Math.cos(o.yaw)-uz*Math.sin(o.yaw))*o.hx+Math.abs(ux*Math.sin(o.yaw)+uz*Math.cos(o.yaw))*o.hz;return e(a)+e(b)-Math.abs(dx*ux+dz*uz)>1e-9;});
}
/** Room for a standing person: a circle on the ground against every solid lower than head height. */
export function personClear(solids:readonly PlantSolid[],x:number,z:number,radius=.28,height=1.85):string|null{
 for(const s of solids){if(s.y0>=height||s.y1<=.05)continue;const q=s.yaw??0,dx=x-s.x,dz=z-s.z,c=Math.cos(q),n=Math.sin(q),lx=Math.abs(dx*c-dz*n)-s.hx,lz=Math.abs(dx*n+dz*c)-s.hz;if(Math.hypot(Math.max(0,lx),Math.max(0,lz))<radius)return s.id;}
 return null;
}
/** Put trailer-space data where the lorry really stands. */
export const toWorld=(lorry:Pose,x:number,z:number)=>{const s=Math.sin(lorry.heading),c=Math.cos(lorry.heading);return {x:lorry.x+x*c+z*s,z:lorry.z-x*s+z*c};};
export const toTrailer=(lorry:Pose,x:number,z:number)=>{const s=Math.sin(lorry.heading),c=Math.cos(lorry.heading),dx=x-lorry.x,dz=z-lorry.z;return {x:dx*c-dz*s,z:dx*s+dz*c};};
export const solidInWorld=(lorry:Pose,s:PlantSolid):PlantSolid=>({...s,...toWorld(lorry,s.x,s.z),yaw:(s.yaw??0)+lorry.heading});

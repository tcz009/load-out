/** VIP cars as a pure timetable: where each one is, which way its wheels point,
 * how far the door is open and how many guests are out, for any moment. The
 * same answer comes back after a pause or a reload, so nothing needs saving. */
export type Spot={x:number;z:number};
export type RideKind='saloon'|'limo'|'minibus';
/** Measured from the models. `mid` is the middle of the wheelbase, `door` the step-out point, both from the car's own centre; x is its left, the kerb side. */
export const RIDES:Record<RideKind,{model:string;name:string;guests:number;length:number;width:number;wheelbase:number;mid:number;tyre:number;door:Spot}>={
 saloon:{model:'festival-vip-saloon',name:'VIP saloon',guests:2,length:5.2,width:1.9,wheelbase:3.12,mid:.06,tyre:.345,door:{x:1.45,z:-.62}},
 limo:{model:'festival-vip-limo',name:'stretch limo',guests:4,length:8.8,width:1.9,wheelbase:6.72,mid:.06,tyre:.345,door:{x:1.45,z:-2.42}},
 minibus:{model:'festival-vip-minibus',name:'blacked-out minibus',guests:5,length:6.15,width:2.05,wheelbase:3.88,mid:.08,tyre:.365,door:{x:1.5,z:.81}},
};
export const SITE_SPEED=4.4,DOOR_SECONDS=1.1,GUEST_GAP=1.7;
const PULL=1.25;
export type Road={points:readonly Spot[];at:readonly number[];length:number};
/** A driveable line through corner points, each corner rounded to its own radius. */
export function makeRoad(corners:readonly (Spot&{r?:number})[]):Road{
 const out:Spot[]=[{x:corners[0].x,z:corners[0].z}];
 for(let i=1;i<corners.length-1;i++){
  const a=corners[i-1],b=corners[i],c=corners[i+1],r=b.r??0,la=Math.hypot(a.x-b.x,a.z-b.z),lc=Math.hypot(c.x-b.x,c.z-b.z);
  const ux=(a.x-b.x)/la,uz=(a.z-b.z)/la,vx=(c.x-b.x)/lc,vz=(c.z-b.z)/lc,half=Math.acos(Math.max(-1,Math.min(1,ux*vx+uz*vz)))/2;
  if(!r||half>Math.PI/2-.01){out.push({x:b.x,z:b.z});continue;}
  const cut=r/Math.tan(half),from={x:b.x+ux*cut,z:b.z+uz*cut},to={x:b.x+vx*cut,z:b.z+vz*cut},bx=ux+vx,bz=uz+vz,bl=Math.hypot(bx,bz),far=r/Math.sin(half),centre={x:b.x+bx/bl*far,z:b.z+bz/bl*far};
  const a0=Math.atan2(from.z-centre.z,from.x-centre.x);let turn=Math.atan2(to.z-centre.z,to.x-centre.x)-a0;while(turn>Math.PI)turn-=Math.PI*2;while(turn<-Math.PI)turn+=Math.PI*2;
  const n=Math.max(3,Math.ceil(Math.abs(turn)/.09));for(let k=0;k<=n;k++)out.push({x:centre.x+Math.cos(a0+turn*k/n)*r,z:centre.z+Math.sin(a0+turn*k/n)*r});
 }
 const last=corners[corners.length-1];out.push({x:last.x,z:last.z});
 const at=[0];for(let i=1;i<out.length;i++)at.push(at[i-1]+Math.hypot(out[i].x-out[i-1].x,out[i].z-out[i-1].z));
 return {points:out,at,length:at[at.length-1]};
}
/** Straight on past either end, so a long car can start and finish off the drawn line. */
export function roadPoint(road:Road,d:number):Spot{
 const {points:p,at}=road;let i=1;
 if(d>=road.length)i=p.length-1;else if(d>0){let lo=1,hi=p.length-1;while(lo<hi){const m=lo+hi>>1;if(at[m]<d)lo=m+1;else hi=m;}i=lo;}
 const span=at[i]-at[i-1]||1,u=(d-at[i-1])/span;return {x:p[i-1].x+(p[i].x-p[i-1].x)*u,z:p[i-1].z+(p[i].z-p[i-1].z)*u};
}
/** Distance along the road closest to a point. */
export function roadDistance(road:Road,s:Spot){let best=0,near=Infinity;for(let d=0;d<=road.length;d+=.1){const p=roadPoint(road,d),g=Math.hypot(p.x-s.x,p.z-s.z);if(g<near){near=g;best=d;}}return best;}
/** `park` is where the car waits after dropping off; without it the car drives away. */
export type RidePlan={kind:RideKind;at:number;road:Road;stop:number;park?:number};
const slowing=SITE_SPEED**2/(2*PULL);
/** Rolling in at site speed and braking smoothly to a stop. */
const rollIn=(d:number,t:number)=>{const cruise=(d-slowing)/SITE_SPEED;if(t<=cruise)return SITE_SPEED*t;const u=Math.min(t-cruise,SITE_SPEED/PULL);return d-slowing+SITE_SPEED*u-PULL*u*u/2;};
const rollInTime=(d:number)=>(d-slowing)/SITE_SPEED+SITE_SPEED/PULL;
const pullAway=(t:number)=>{const u=Math.min(t,SITE_SPEED/PULL);return PULL*u*u/2+Math.max(0,t-u)*SITE_SPEED;};
const pullAwayTime=(d:number)=>d<=slowing?Math.sqrt(2*d/PULL):(d-slowing)/SITE_SPEED+SITE_SPEED/PULL;
/** From rest to rest. */
const shuffle=(d:number,t:number)=>{const top=Math.min(SITE_SPEED,Math.sqrt(d*PULL)),ramp=top/PULL,flat=(d-top*ramp)/top;if(t<ramp)return PULL*t*t/2;if(t<ramp+flat)return top*ramp/2+top*(t-ramp);const u=Math.max(0,2*ramp+flat-t);return Math.max(0,d-PULL*u*u/2);};
const shuffleTime=(d:number)=>{const top=Math.min(SITE_SPEED,Math.sqrt(d*PULL));return 2*top/PULL+(d-top*top/PULL)/top;};
export function rideTimes(plan:RidePlan){
 const arrive=plan.at+rollInTime(plan.stop),guests=RIDES[plan.kind].guests,firstOut=arrive+.5+DOOR_SECONDS,shut=firstOut+(guests-1)*GUEST_GAP+1.6,away=shut+DOOR_SECONDS+.7;
 const gone=away+(plan.park!==undefined?shuffleTime(plan.park-plan.stop):pullAwayTime(plan.road.length-plan.stop));
 return {arrive,firstOut,shut,away,gone};
}
export type RidePhase='away'|'arriving'|'waiting'|'leaving'|'parked'|'gone';
export type RideState={phase:RidePhase;x:number;z:number;heading:number;steer:number;travelled:number;moving:boolean;door:number;out:number};
const ease=(x:number)=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export function rideState(plan:RidePlan,t:number):RideState{
 const k=rideTimes(plan),ride=RIDES[plan.kind];let d=0,phase:RidePhase='away',moving=false;
 if(t<plan.at)d=0;
 else if(t<k.arrive){phase='arriving';d=rollIn(plan.stop,t-plan.at);moving=true;}
 else if(t<k.away){phase='waiting';d=plan.stop;}
 else if(plan.park!==undefined){d=plan.stop+shuffle(plan.park-plan.stop,t-k.away);moving=t<k.gone;phase=moving?'leaving':'parked';}
 else{d=Math.min(plan.road.length,plan.stop+pullAway(t-k.away));moving=t<k.gone;phase=moving?'leaving':'gone';}
 const front=roadPoint(plan.road,d+ride.wheelbase/2),rear=roadPoint(plan.road,d-ride.wheelbase/2),heading=Math.atan2(front.x-rear.x,front.z-rear.z);
 const ahead=roadPoint(plan.road,d+ride.wheelbase/2+.4);let steer=Math.atan2(ahead.x-front.x,ahead.z-front.z)-heading;steer=Math.atan2(Math.sin(steer),Math.cos(steer));
 const door=t<k.arrive+.5?0:t<k.shut?ease((t-k.arrive-.5)/DOOR_SECONDS):1-ease((t-k.shut)/DOOR_SECONDS);
 const out=t<k.firstOut?0:Math.min(ride.guests,1+Math.floor((t-k.firstOut)/GUEST_GAP));
 return {phase,x:(front.x+rear.x)/2-Math.sin(heading)*ride.mid,z:(front.z+rear.z)/2-Math.cos(heading)*ride.mid,heading,steer:Math.max(-.62,Math.min(.62,steer)),travelled:d,moving,door:Math.max(0,door),out};
}
/** A point given in the car's own space, on the ground. */
export function besideRide(s:Pick<RideState,'x'|'z'|'heading'>,p:Spot):Spot{const c=Math.cos(s.heading),q=Math.sin(s.heading);return {x:s.x+c*p.x+q*p.z,z:s.z-q*p.x+c*p.z};}
/** The four corners of the car's outline, for clearance checks. */
export function rideCorners(kind:RideKind,s:Pick<RideState,'x'|'z'|'heading'>,margin=0):Spot[]{const r=RIDES[kind],w=r.width/2+margin,l=r.length/2+margin;return [[w,l],[w,-l],[-w,-l],[-w,l]].map(([x,z])=>besideRide(s,{x,z}));}

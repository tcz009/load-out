/** Car Park Open, the parts the player does by hand: waving a car along with the
 * stick, working the barrier arm on a lever, and walking the kit about. Pure game
 * maths with no drawing, so tests can play it. Fictional game, not traffic guidance. */
import {CARS,type CarKind} from './car-park-data';
import {STEPS} from '../render/crew-steps';
import {pedestrianClear,pedestrianRoute,type PedestrianPoint,type PedestrianSolid} from '../render/pedestrian-nav';
import {at,turn,type CarStep,type Pose} from './car-paths';

/** Everything here that is ours until the owner says so. */
export const HANDS={
 /** Metres a second when waved on, and when waved back. */forward:3.5,back:2,
 /** Pulling away and stopping, metres a second each second. */away:2,stop:4.2,
 /** Wheel turn, degrees a second. */wheel:75,
 /** Seconds of full lever for the arm to go right up, or right down. */arm:1.9,
 /** Player on foot: metres a second with empty hands and with kit. */walk:1.8,laden:1.5,
 /** How near a job has to be before it can be done. */reach:1.5,
} as const;
// GUESS, the ways of working here that the owner has not confirmed yet:
// - the barrier is pinned open and shut by hand once, not between cars;
// - Terry, done with the cones, is the one who waves the cars in and out of the bays;
// - the cones, the bollard and the cage are packed away once the last car has gone.
/** Where whoever waves the cars in stands for each bay: to the side of it, ahead of
 * the driver and off the line of every car that comes in or backs out (rule 9). */
export const WAVE_FROM:Readonly<Record<string,{x:number;z:number}>>={A1:{x:-8.35,z:-23.9},A2:{x:-6.4,z:-31.9}};

/** Where Terry goes when the last car is on its way: by the cage, ready to pack up. */
export const CAGE_SIDE={x:-6.3,z:6.4};

export type Rolling=Pose&{speed:number;/** front wheels, degrees, + is the car's left */steer:number;driven:number};
export type Wave={/** 1 come on, -1 go back */throttle:number;/** 1 is the car's right */steer:number};
/** What a thumb on a round stick means: pushed right over to one side it still says come on, only slower. */
export const thumb=(w:Wave):Wave=>({throttle:Math.abs(w.throttle)<.12?0:Math.sign(w.throttle)*Math.max(Math.abs(w.throttle),.6*Math.min(1,Math.hypot(w.throttle,w.steer))),steer:w.steer});
const near=(v:number,to:number,by:number)=>v+Math.max(-by,Math.min(by,to-v)),smooth=(u:number)=>{const k=Math.max(0,Math.min(1,u));return k*k*(3-2*k);};
/** A car moved `go` metres along its own arc: the back axle never slips sideways. */
export function rollCar(kind:CarKind,p:Pose,go:number,steer:number):Pose{
 const c=CARS[kind],base=c.front-c.rear,bend=go*Math.tan(steer*Math.PI/180)/base,r=at(p,0,c.rear),mid=p.heading+bend/2,heading=turn(p.heading+bend);
 return {...at({x:r.x+Math.sin(mid)*go,z:r.z+Math.cos(mid)*go,heading},0,-c.rear),heading};
}
/** One small step of a car doing what it is waved to do. The driver stops for anything
 * in the way: `blocked` names it, and the car stays where it is. */
export function waveCar(kind:CarKind,s:Rolling,w:Wave,dt:number,blocked:(p:Pose)=>string|null):{car:Rolling;stopped:string|null}{
 const want=w.throttle>0?w.throttle*HANDS.forward:w.throttle*HANDS.back,braking=Math.abs(want)<Math.abs(s.speed)||want*s.speed<0,speed=near(s.speed,want,(braking?HANDS.stop:HANDS.away)*dt);
 // Hands off the wheel, it comes straight again as the car rolls.
 const lock=CARS[kind].lock,steer=near(s.steer,-w.steer*lock,HANDS.wheel*dt*(w.steer||Math.abs(speed)>.1?1:0)),go=speed*dt;
 if(Math.abs(go)<1e-6)return {car:{...s,speed,steer},stopped:null};
 const next=rollCar(kind,s,go,steer),hit=blocked(next);
 return hit?{car:{...s,speed:0,steer},stopped:hit}:{car:{...next,speed,steer,driven:s.driven+go},stopped:null};
}
/** How a car stands against the place it has to stop: metres still to go, metres to its left of the line, and how far it is turned. */
export function fit(to:Pose,p:Pose){const f=at({x:0,z:0,heading:to.heading},0,1),dx=p.x-to.x,dz=p.z-to.z;return {togo:-(dx*f.x+dz*f.z),off:dx*f.z-dz*f.x,turned:turn(p.heading-to.heading)};}
/** Near enough and straight enough for the driver to finish it without being told. A bay has to be hit fairly well;
 * drawing up to the line in an open lane (`WAY_OUT` and more) they manage from further off. */
export const INTO_BAY=1.7,WAY_OUT=4.5;
export function linedUp(to:Pose,p:Pose,far=INTO_BAY){const q=fit(to,p),lane=far>=WAY_OUT;return q.togo>.35&&q.togo<far&&Math.abs(q.off)<(lane?Math.min(.8,.25+.25*q.togo):.14+.2*q.togo)&&Math.abs(q.turned)<(lane?Math.min(.42,.2+.12*q.togo):.1+.12*q.togo);}
/** Poses into a drive the wheels can follow. */
export function asDrive(kind:CarKind,poses:readonly Pose[]):CarStep[]{
 const base=CARS[kind].front-CARS[kind].rear,lock=CARS[kind].lock;let driven=0;const out:CarStep[]=[];
 poses.forEach((p,i)=>{const b=poses[i-1];let steer=0,reverse=false;if(b){const f=at({x:0,z:0,heading:b.heading},0,1),go=Math.hypot(p.x-b.x,p.z-b.z)*((p.x-b.x)*f.x+(p.z-b.z)*f.z<0?-1:1);driven+=go;reverse=go<0;steer=Math.abs(go)>.005?Math.max(-lock,Math.min(lock,Math.atan(turn(p.heading-b.heading)*base/go)*180/Math.PI)):out[i-1].steer;}out.push({x:p.x,z:p.z,heading:p.heading,steer,driven,reverse});});
 if(out.length>1)out[0].steer=out[1].steer;return out;
}
/** The last bit, straightening up on the way in. */
export function finishOn(kind:CarKind,p:Pose,to:Pose):CarStep[]{
 const q=fit(to,p),n=Math.max(2,Math.ceil(q.togo/.05));
 return asDrive(kind,Array.from({length:n+1},(_,i)=>{const k=1-smooth(i/n);return {...at(to,q.off*k,-q.togo*(1-i/n)),heading:turn(to.heading+q.turned*k)};}));
}
/** From where a car stands, easing over on to a drive that passes close by. Null when it is too far off or too much turned. */
export function joinDrive(kind:CarKind,path:readonly CarStep[],p:Pose):CarStep[]|null{
 const left=[0];for(let i=path.length-1;i>0;i--)left.unshift(left[0]+Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z));
 let best=-1,cost=Infinity;path.forEach((q,i)=>{const d=Math.hypot(q.x-p.x,q.z-p.z),t=Math.abs(turn(q.heading-p.heading)),c=d+t*2;if(d<1&&t<.35&&(left[i]>3+8*d+8*t||c<.03)&&c<cost){cost=c;best=i;}});
 if(best<0)return null;const q=path[best],dx=p.x-q.x,dz=p.z-q.z,dh=turn(p.heading-q.heading),over=3+7*(Math.hypot(dx,dz)+Math.abs(dh));
 return asDrive(kind,path.slice(best).map((s,i)=>{const k=1-smooth((left[best]-left[best+i])/over);return {x:s.x+dx*k,z:s.z+dz*k,heading:turn(s.heading+dh*k)};}));
}
/** Where a car has been, so that somebody else can take over from anywhere: they
 * back it up its own tracks only as far as they must, then carry on as usual. */
export class Tracks{
 readonly at:Pose[]=[];
 add(p:Pose){const last=this.at[this.at.length-1];if(last&&Math.hypot(p.x-last.x,p.z-last.z)<.08&&Math.abs(turn(p.heading-last.heading))<.02)return;
  // Back on old ground: forget the wiggle in between.
  for(let i=0;i<this.at.length-6;i++){const q=this.at[i];if(Math.hypot(p.x-q.x,p.z-q.z)<.06&&Math.abs(turn(p.heading-q.heading))<.02){this.at.length=i+1;return;}}
  this.at.push({x:p.x,z:p.z,heading:p.heading});}
 takeOver(kind:CarKind,p:Pose,path:readonly CarStep[],clear:(way:readonly CarStep[])=>boolean):CarStep[]|null{
  const back:Pose[]=[{x:p.x,z:p.z,heading:p.heading}];
  for(let i=this.at.length;i>=0;i--){
   if(i<this.at.length)back.push(this.at[i]);const on=joinDrive(kind,path,back[back.length-1]);if(!on||!clear(on))continue;
   return asDrive(kind,[...back,...on.slice(1)]);
  }
  return null;
 }
}
/** The arm on its lever: `u` runs from 0 to 1 of the way there. It only goes the way that is wanted, and stays where it is let go. */
export const pullArm=(u:number,lever:number,up:boolean,dt:number)=>Math.max(0,Math.min(1,u+(up?lever:-lever)*dt/HANDS.arm));
export type OnFoot=Pose&{/** metres a second */speed:number;/** radians a second */spin:number};
/** One step on foot, by the rules of every other walk (`planWalk`): they ease into a turn, turn most of the way before
 * setting off, stop like a person, and slide along anything solid. `moving` is when the legs should stride. */
export function stepOnFoot(p:OnFoot,way:{x:number;z:number},push:number,top:number,dt:number,clear:(a:{x:number;z:number},b:{x:number;z:number})=>boolean):OnFoot&{gone:number;moving:boolean}{
 const on=push>=.05,off=on?turn(Math.atan2(way.x,way.z)-p.heading):0,still=Math.abs(off),most=p.speed>.3?STEPS.turn:STEPS.spin,aim=Math.max(-most,Math.min(most,Math.sign(off)*Math.min(still*7,Math.sqrt(2*STEPS.swing*.55*still))));
 let spin=near(p.spin,aim,STEPS.swing*dt);const heading=turn(p.heading+spin*dt);if(!on&&Math.abs(spin)<.05)spin=0;
 const want=!on||still>(p.speed<.05?STEPS.setOff:STEPS.askew)?0:top*Math.min(1,push)*(1-.55*still/STEPS.askew),speed=near(p.speed,want,(want<p.speed?STEPS.stop*2:STEPS.start)*dt),go=speed*dt,stay={x:p.x,z:p.z,heading,spin,speed:0,gone:0,moving:false};if(go<1e-5)return stay;
 for(const [side,k] of [[0,1],[.5,.85],[-.5,.85],[1,.6],[-1,.6],[1.4,.35],[-1.4,.35]]){const h=heading+side,q={x:p.x+Math.sin(h)*go*k,z:p.z+Math.cos(h)*go*k};if(clear(p,q))return {...q,heading,spin,speed,gone:go*k,moving:speed>.12};}
 return stay;
}
/** The way on foot. Somebody the player left tight up against a post or the arm squeezes out first: from there no way with the usual room exists. */
export const wayOnFoot=(from:PedestrianPoint,to:PedestrianPoint,solids:readonly PedestrianSolid[])=>pedestrianRoute(from,to,solids)??(pedestrianClear(from,solids)?null:pedestrianRoute(from,to,solids,.2));

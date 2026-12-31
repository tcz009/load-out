import {proportionalDriveSpeed} from '../forklift/drive-input';
import {at,wrapAngle,type Solid} from '../plant/forklift-motion';
import {Contacts,lineUp,near,type LiftInput,type Part,type Rect,type Spot} from '../plant/platform-lift';
import {rollBy} from '../plant/way-finder';
export {lineUp,type Spot};
/** Cherry picker motion for the native v3-boom-lift model: it drives, swings,
 * raises, telescopes and keeps the basket level. Pure game maths in metres: no
 * rendering, no storage, not operating guidance.
 *
 * Heading 0 faces +Z. The middle of the machine is the middle of its turntable.
 * `raise` runs from 0, folded down for driving, to 1, right up; `reach` is how
 * far the boom has slid out. */
export type BoomPose={x:number;z:number;heading:number;/** front wheel speed, + forwards */speed:number;/** front wheel angle, + to the machine's right */steer:number;roll:number;/** turntable angle from straight ahead, + to the machine's left */slew:number;raise:number;reach:number;/** the way the basket faces, against the boom, + to the left */turn:number;/** speeds of the basket: round, along the ground and up */round:number;out:number;rise:number;slide:number};
/** `sway` and `push` move the basket level: + to its own right and + forwards. `reach` slides the boom, + out. */
export type BoomInput=LiftInput&{sway:number;push:number;reach:number};
export type BoomEvent={kind:'bump'|'touch'|'landed'|'top'|'limit'|'centre'|'higher';id:string;hit:number};
/** Measured from the supplied model. Turntable centre is the origin. */
export const BOOM={half:1.25,long:1.735,axle:1.2,wheelbase:2.4,wheel:.531,
 /** pins in the turntable's own frame: how far ahead, how high */pin:{r:-.3,y:1.751},lower:1.84,upper:2.503,jib:1.539,
 /** middle of the basket ahead of the pin it turns on, far enough to turn beside the boom */mount:.56,basket:{hx:.91,hz:.415,rail:1.12,head:1.84},tail:1.45,
 slide:2.8,/** furthest the basket pin may be from the middle */limit:5.45,
 maxSteer:.68,steerRate:1.1,forward:2.1,reverse:1.3,creepForward:.7,creepReverse:.55,accel:1.1,brake:2.6,
 up:.72,down:.68,level:.68,slideRate:.6,/** how quickly the basket gathers speed */gather:1.1,/** fastest the turntable goes, rad/s */spin:.42,/** the basket turns itself square to the work */twist:.8} as const;
/** Under this the basket could meet its own wheels, so it stays over the front and slid right in. */
export const CLEAR=.13;
/** How far round it may be and still be brought home by itself on the way down. */
export const HOMING=.3;
const RAD=Math.PI/180,clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),mix=(a:number,b:number,u:number)=>a+(b-a)*u;
export type Knuckles={/** elevations of the three sections */low:number;high:number;tip:number;/** ahead of the middle and above the ground: elbow, boom end, basket pin */elbow:{r:number;y:number};end:{r:number;y:number};pin:{r:number;y:number}};
/** Where every joint is, in the upright plane of the boom. */
export function knuckles(raise:number,reach:number):Knuckles{
 const low=mix(50,92,raise)*RAD,high=mix(-14,66,raise)*RAD,k=clamp(raise/.25,0,1),tip=mix(-62,-17.8,k*k*(3-2*k))*RAD;
 const elbow={r:BOOM.pin.r-BOOM.lower*Math.cos(low),y:BOOM.pin.y+BOOM.lower*Math.sin(low)},l=BOOM.upper+reach,end={r:elbow.r+l*Math.cos(high),y:elbow.y+l*Math.sin(high)};
 return {low,high,tip,elbow,end,pin:{r:end.r+BOOM.jib*Math.cos(tip),y:end.y+BOOM.jib*Math.sin(tip)}};
}
/** Basket floor when folded down, and at the most it can do. */
export const DOWN=knuckles(0,0).pin.y,TOP=knuckles(1,BOOM.slide).pin.y;
/** How the basket pin moves for a little more raise and a little more reach. */
function pull(raise:number,reach:number){const e=.002,a=clamp(raise,e,1-e),p=knuckles(a-e,reach).pin,q=knuckles(a+e,reach).pin,h=knuckles(raise,reach).high;return {ur:(q.r-p.r)/(2*e),uy:(q.y-p.y)/(2*e),tr:Math.cos(h),ty:Math.sin(h)};}
export type Basket={x:number;z:number;heading:number;floor:number;/** the pin it turns on */px:number;pz:number;/** from the middle of the machine to the pin */r:number};
export function basketOf(p:Pick<BoomPose,'x'|'z'|'heading'|'slew'|'raise'|'reach'|'turn'>):Basket{
 const k=knuckles(p.raise,p.reach),way=p.heading+p.slew,px=p.x+Math.sin(way)*k.pin.r,pz=p.z+Math.cos(way)*k.pin.r,heading=way+p.turn;
 return {x:px+Math.sin(heading)*BOOM.mount,z:pz+Math.cos(heading)*BOOM.mount,heading,floor:k.pin.y,px,pz,r:k.pin.r};
}
export const boomRect=(p:{x:number;z:number;heading:number},gap=0):Rect=>({...at(p,0,FOLDED.mid),hx:BOOM.half+gap,hz:FOLDED.hz+gap,yaw:p.heading});
/** Folded for the road: from the back wheels to the front of the basket. */
const FRONT=knuckles(0,0).pin.r+BOOM.mount+BOOM.basket.hz;
export const FOLDED={mid:(FRONT-BOOM.long)/2,hz:(FRONT+BOOM.long)/2,front:FRONT,height:knuckles(0,0).elbow.y+.25} as const;
/** Everything that can touch something: chassis, turntable and its tail, the
 * three boom sections in short pieces, the basket, and the person stood in it. */
export function partsOf(p:BoomPose):Part[]{
 const way={x:p.x,z:p.z,heading:p.heading+p.slew},k=knuckles(p.raise,p.reach),out:Part[]=[{rect:{x:p.x,z:p.z,hx:BOOM.half,hz:BOOM.long,yaw:p.heading},top:1.07}];
 out.push({rect:{...at(way,0,-.12),hx:.825,hz:1.335,yaw:way.heading},top:1.78,bottom:.88});
 const run=(a:{r:number;y:number},b:{r:number;y:number},n:number,hx:number,h:number)=>{for(let i=0;i<n;i++){const r0=mix(a.r,b.r,i/n),r1=mix(a.r,b.r,(i+1)/n),y0=mix(a.y,b.y,i/n),y1=mix(a.y,b.y,(i+1)/n);out.push({rect:{...at(way,0,(r0+r1)/2),hx,hz:Math.abs(r1-r0)/2+h*.8,yaw:way.heading},top:Math.max(y0,y1)+h,bottom:Math.min(y0,y1)-h});}};
 run(BOOM.pin,k.elbow,3,.21,.2);run(k.elbow,k.end,6,.2,.16);run(k.end,k.pin,3,.14,.12);
 const b=basketOf(p),rect={x:b.x,z:b.z,hx:BOOM.basket.hx,hz:BOOM.basket.hz,yaw:b.heading};out.push({rect,top:b.floor+BOOM.basket.rail,bottom:b.floor-.06},{rect:{x:b.x,z:b.z,hx:.24,hz:.24,yaw:b.heading},top:b.floor+BOOM.basket.head,bottom:b.floor});
 return out;
}
/** Boom angles that put the basket pin at a distance and a height, or null when it cannot get there. */
export function solve(r:number,y:number):{raise:number;reach:number}|null{
 const up=(reach:number)=>{let a=0,b=1;if(knuckles(0,reach).pin.y>y||knuckles(1,reach).pin.y<y)return null;for(let i=0;i<26;i++){const m=(a+b)/2;if(knuckles(m,reach).pin.y<y)a=m;else b=m;}return (a+b)/2;};
 let a=0,b:number=BOOM.slide;const at0=up(0),at1=up(b);if(at0===null||at1===null||r>BOOM.limit)return null;if(r<knuckles(at0,0).pin.r-.02||r>knuckles(at1,b).pin.r+.02)return null;
 for(let i=0;i<24;i++){const m=(a+b)/2,u=up(m);if(u===null)return null;if(knuckles(u,m).pin.r<r)a=m;else b=m;}const reach=(a+b)/2;return {raise:up(reach)!,reach};
}
export const parkedPose=(m:Spot):BoomPose=>({x:m.x,z:m.z,heading:m.heading,speed:0,steer:0,roll:0,slew:0,raise:0,reach:0,turn:0,round:0,out:0,rise:0,slide:0});
export class BoomMotion{
 pose:BoomPose;
 /** What happened in the last step; the caller reads and clears it. */
 events:BoomEvent[]=[];
 /** Direction in the world the basket keeps facing once it is up: square to the stage. */
 face=Math.PI;
 private contacts=new Contacts();private told=new Set<string>();/** just folded down: the stick must be let go before it drives */private rest=false;
 constructor(m:Spot){this.pose=parkedPose(m);}
 /** Folded down over the front: the only time the machine will travel.
  * Real machines differ: some creep with the boom up. GUESS: this one will not. */
 get folded(){const p=this.pose;return p.raise<=0;}
 get stopped(){const p=this.pose;return Math.abs(p.speed)<.02&&this.still;}
 /** The basket is not moving. */
 get still(){const p=this.pose;return Math.abs(p.round)<.03&&Math.abs(p.out)<.03&&Math.abs(p.rise)<.03&&Math.abs(p.slide)<.03;}
 get basket(){return basketOf(this.pose);}
 private once(kind:BoomEvent['kind'],on:boolean,hit=0){if(!on){this.told.delete(kind);return;}if(this.told.has(kind))return;this.told.add(kind);this.events.push({kind,id:'boom',hit});}
 step(dt:number,input:BoomInput,solids:readonly Solid[]){
  if(!(dt>0))return;const p=this.pose,c=(n:number)=>clamp(n,-1,1),creep=input.creep?.45:1,b=basketOf(p),span=Math.max(BOOM.long,b.r)+1.9;
  const all=solids.filter(s=>{const d=span+Math.hypot(s.hx,s.hz),x=s.x-p.x,z=s.z-p.z;return x*x+z*z<d*d;}),toward=(v:number,to:number,step:number)=>v+clamp(to-v,-step,step);
  const down=this.folded,lift=c(input.lift);if(this.rest&&Math.hypot(input.throttle,input.steer)<.12)this.rest=false;
  // ---- wheels: only with everything folded down
  const throttle=down&&!this.rest&&lift<=.05?c(input.throttle):0,steerTo=c(input.steer)*BOOM.maxSteer;if(down&&!this.rest)p.steer+=clamp(steerTo-p.steer,-BOOM.steerRate*dt,BOOM.steerRate*dt);
  const slow=1-.4*Math.abs(p.steer)/BOOM.maxSteer;p.speed=proportionalDriveSpeed(p.speed,throttle,dt,BOOM.accel,BOOM.brake,(input.creep?BOOM.creepForward:BOOM.forward)*slow,(input.creep?BOOM.creepReverse:BOOM.reverse)*slow,!!input.creep);
  if(Math.abs(p.speed)>1e-4){
   const next={...p,...rollBy(p,p.speed*dt,p.steer,BOOM)},hit=this.contacts.stops(partsOf(p),partsOf(next),all);
   if(hit){if(this.contacts.fresh(hit))this.events.push({kind:'bump',id:hit,hit:Math.abs(p.speed)});p.speed=0;}
   else{p.roll+=p.speed*dt;p.x=next.x;p.z=next.z;p.heading=wrapAngle(next.heading);}
  }
  // ---- boom: waits until the wheels have stopped
  const may=Math.abs(p.speed)<.03,high=p.raise>=CLEAR,g=pull(p.raise,p.reach),way=p.heading+p.slew;
  // The stick is read the way the basket faces, then shared between turning and sliding.
  const sx=c(input.sway),sf=c(input.push),fx=Math.sin(b.heading),fz=Math.cos(b.heading),pace=BOOM.level*creep/Math.max(1,Math.hypot(sx,sf)),wx=(-fz*sx+fx*sf)*pace,wz=(fx*sx+fz*sf)*pace;
  const free=may&&high,out=free?wx*Math.sin(way)+wz*Math.cos(way):0,slide=free?c(input.reach)*BOOM.slideRate*creep:0,up=may?lift*(lift>0?BOOM.up:BOOM.down)*creep:0;
  let round=free?clamp((wx*Math.cos(way)-wz*Math.sin(way))/Math.max(1.6,b.r),-BOOM.spin,BOOM.spin):0;
  // Close to the machine it only comes home to the middle.
  if(!high&&!down&&Math.abs(p.slew)<=HOMING+.05)round=clamp(-p.slew*3,-.3,.3);
  this.once('higher',!high&&!down&&!this.rest&&lift<=0&&(Math.hypot(sx,sf)>.4||Math.abs(input.reach)>.4));
  const ease=BOOM.gather*dt;p.round=toward(p.round,round,ease*(round===0?1:.55));p.out=toward(p.out,out,ease*(out===0?2.2:1));p.rise=toward(p.rise,up,ease*(up===0?2.4:1));p.slide=toward(p.slide,slide,ease*(slide===0?2.4:1));
  // ---- swing
  if(Math.abs(p.round)>1e-4&&this.move({...p,slew:wrapAngle(p.slew+p.round*dt)},all))p.round=0;
  // ---- up, out and level
  const end=slide>.2&&p.reach>BOOM.slide-.04;if(end)this.once('limit',true);
  const ends=(d:number)=>d>0?clamp((BOOM.slide-p.reach)/.3,0,1):d<0?p.reach<=0?0:clamp(p.reach/.2,.12,1):1,det=g.ur*g.ty-g.tr*g.uy,tip=Math.max(.8,Math.hypot(g.ur,g.uy));
  const lu=p.out*g.ty/det,ls=-g.uy*p.out/det,f=ends(ls),soft=(d:number)=>d*clamp((d>0?1-p.raise:p.raise)*tip/.3,.14,1);let du=soft(lu*f+p.rise/tip),ds=ls*f+p.slide*ends(p.slide);
  if(Math.abs(du)>1e-6||Math.abs(ds)>1e-6){
   const spread=g.ur*du+g.tr*ds;if(spread>0){const k=clamp((BOOM.limit-b.r)/.45,0,1);this.once('limit',end||k<.12&&spread>.05);du*=k;ds*=k;}else if(spread<-.05&&!end)this.once('limit',false);
   const was=p.raise;let raise=clamp(p.raise+du*dt,0,1),reach=clamp(p.reach+ds*dt,0,BOOM.slide);
   // Folding down: it slides itself in and squares up, but the player brings it round to the front.
   if(raise<CLEAR&&raise<was){
    const wide=Math.abs(p.slew)>HOMING,long=reach>.12;if(wide||long){raise=Math.min(was,CLEAR);if(wide)p.rise=0;else reach=Math.max(0,reach-BOOM.slideRate*dt);this.once('centre',wide);}
    else{reach=Math.max(0,reach-.35*dt);const wait=Math.abs(p.turn)>.05?CLEAR:Math.abs(p.slew)>.03||reach>.02?CLEAR*.55:0;raise=Math.max(raise,Math.min(was,wait));}
   }else if(raise>was)this.once('centre',false);
   const free=(u:number,d:number)=>{const n={...p,raise:clamp(p.raise+u*dt,0,1),reach:clamp(p.reach+d*dt,0,BOOM.slide)};if((n.raise!==p.raise||n.reach!==p.reach)&&(n.raise>=CLEAR||n.raise>=p.raise)&&!this.contacts.stops(partsOf(p),partsOf(n),all)){p.raise=n.raise;p.reach=n.reach;return true;}return false;};
   if(this.move({...p,raise,reach},all)){
    // Something is in the way of the two moves together. Whichever of them is clear by itself still goes, so a head against a lamp never holds the basket there: away along the ground, or straight down.
    const level=lu*f,side=ls*f+p.slide*ends(p.slide);
    if((p.out||p.slide)&&p.rise&&free(soft(level),side))p.rise=0;else if(p.rise<0&&free(soft(p.rise/tip),-g.ur*soft(p.rise/tip)/g.tr))p.out=p.slide=0;else p.rise=p.out=p.slide=0;
   }
   else if(p.raise<=0&&was>0){Object.assign(p,{rise:0,out:0,round:0,slide:0,reach:0,slew:0,turn:0});this.rest=true;this.events.push({kind:'landed',id:'boom',hit:0});}
   else if(p.raise>=1&&was<1){p.rise=0;this.events.push({kind:'top',id:'boom',hit:0});}
  }
  // The basket keeps itself square to the work while it is up, and faces ahead to fold. GUESS: a person does this with one more lever.
  const want=clamp(wrapAngle(this.face-p.heading-p.slew),-1.62,1.62)*clamp((p.raise-CLEAR)/.15,0,1),turn=p.turn+clamp(want-p.turn,-BOOM.twist*dt,BOOM.twist*dt);if(turn!==p.turn)this.move({...p,turn},all);
  this.contacts.settle(partsOf(p),all);
 }
 /** Takes the step unless something is in the way; true when it was stopped. */
 private move(next:BoomPose,solids:readonly Solid[]){
  const p=this.pose,hit=this.contacts.stops(partsOf(p),partsOf(next),solids);if(hit){if(this.contacts.fresh(hit))this.events.push({kind:'touch',id:hit,hit:Math.hypot(p.rise,p.out,p.slide,p.round*3)});return true;}
  p.slew=next.slew;p.raise=next.raise;p.reach=next.reach;p.turn=next.turn;return false;
 }
 /** Clear of everything where it stands, with a little room to spare. */
 clear(solids:readonly Solid[],gap=0){return near(partsOf(this.pose),solids,gap).size===0;}
 save(){return {pose:{...this.pose,speed:0,round:0,out:0,rise:0,slide:0}};}
 restore(s:{pose:BoomPose}){this.pose={...s.pose,speed:0,round:0,out:0,rise:0,slide:0};this.contacts.clear();this.told.clear();this.events=[];this.rest=false;}
}

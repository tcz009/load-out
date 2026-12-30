import {LIFT,liftRect,lineUp,type LiftPose,type Spot} from '../scissor/scissor-motion';
import {overlaps} from '../plant/forklift-motion';
import {BEAMS,LIFT_TOP,RIG_PARTS} from './truss-plan';
/** Putting a motor chain up, without any drawing: where the scissor lift stands,
 * the things done by hand at the beam, and the crew member on the floor.
 *
 * From the owner: somebody goes up in a lift; a strap goes round the steel, then
 * the shackle, then the motor. GUESS: the motor itself stays down on its case and
 * only its chain goes up, because in this job it climbs its own chain. Everything
 * that says what hangs at the beam is here and in `CHAIN_TOP`. A game, not a way
 * to hang anything. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export type P={x:number;y:number};
// ---- Where the lift stands ----------------------------------------------------
/** GUESS: it comes in from the right and stops with its front rail just short of the beam, so the chain hangs clear of it.
 * A little to the player's side of the chain, which leaves room past the motors on their cases. */
export const NOSE=.12,ASIDE=.2;
export const markOf=(x:number):Spot=>({x:x+LIFT.long+NOSE,z:ASIDE,heading:-Math.PI/2});
/** How near counts: to either side, short of the mark, past it, and square. */
export const ROOM={across:.3,short:.16,past:.12,yaw:.2} as const;
/** The crew stop well inside that. */
export const STOP={across:.2,along:.085,yaw:.13} as const;
export const onMark=(p:{x:number;z:number;heading:number},m:Spot)=>{const e=lineUp(p,m);return Math.abs(e.across)<=ROOM.across&&e.along<=ROOM.past&&e.along>=-ROOM.short&&Math.abs(e.yaw)<=ROOM.yaw;};
/** High enough to work at the beam. */
export const atBeam=(floor:number)=>floor>=LIFT_TOP-.1;
/** Parked: either way round, near enough to be out of everybody's way. */
export const PARK={across:.4,along:.5,yaw:.4} as const;
export function inParking(p:{x:number;z:number;heading:number},bay:Spot){const e=lineUp(p,bay),yaw=Math.min(Math.abs(e.yaw),Math.PI-Math.abs(e.yaw));return Math.abs(e.across)<=PARK.across&&Math.abs(e.along)<=PARK.along&&yaw<=PARK.yaw;}
/** The person on the platform, for what they could touch: anywhere from the control box to the front rail. */
export const ABOARD={x:0,z:.6,half:.4} as const;
// ---- At the beam. x is out from its middle towards the player, y up from BEAMS.y ----
/** Middle of the shackle pin, the bar at the bottom of its bow, the top of the chain hook when it hangs in the bow, and where the chain starts under the hook. */
export const PIN_Y=-.22,BOW_Y=PIN_Y-.126,HOOK_Y=BOW_Y+.05,CHAIN_TOP=-HOOK_Y+.19;
/** The top bar of the lift's front rail while it is on its mark: its middle, how thick it is, and its top. What is carried goes over it, not through it. */
export const RAIL={x:NOSE+.045,r:.03,y:LIFT_TOP+LIFT.rail-BEAMS.y} as const;
/** What is taken up from beside them comes in from their right to the middle. */
export const sideOf=(x:number)=>{const u=clamp((x-.04)/.2,0,1);return -.3*u*u*(3-2*u);};
/** How low the shackle or the hook may be, so that it and the hand under it clear the rail. */
const lowest=(d:'shackle'|'hook',x:number)=>x>.07?RAIL.y+(d==='shackle'?.2:.19):-9;
/** The strap lies this far off the steel, which leaves room for the padding under it. */
export const LAY={x:BEAMS.half+.014,lo:BEAMS.under-.014,hi:BEAMS.top+.014} as const;
/** The way each hand goes: up and over with one end, then back underneath with it. */
export const OVER:readonly P[]=[{x:.155,y:-.1},{x:.155,y:.1},{x:.15,y:.24},{x:.105,y:.3},{x:.075,y:.305}];
export const UNDER:readonly P[]=[{x:-.128,y:-.27},{x:-.1,y:-.31},{x:-.04,y:-.29},{x:0,y:PIN_Y}];
/** Where the other end of the strap is held meanwhile. */
export const NEAR_END:P={x:.1,y:-.2};
const lengths=(w:readonly P[])=>w.slice(1).map((p,i)=>Math.hypot(p.x-w[i].x,p.y-w[i].y));
export const wayLength=(w:readonly P[])=>lengths(w).reduce((a,b)=>a+b,0);
export function along(w:readonly P[],u:number):P{let d=clamp(u,0,1)*wayLength(w);const l=lengths(w);for(let i=0;i<l.length;i++){if(d<=l[i]||i===l.length-1){const k=clamp(d/l[i],0,1);return {x:w[i].x+(w[i+1].x-w[i].x)*k,y:w[i].y+(w[i+1].y-w[i].y)*k};}d-=l[i];}return {...w[0]};}
export const PARTS=['over','under','shackle','pin','hook'] as const;
export type RigPart=typeof PARTS[number];
export type RigEvent='over'|'met'|'shackled'|'screwed'|'hooked';
const TOLD:Record<RigPart,RigEvent>={over:'over',under:'met',shackle:'shackled',pin:'screwed',hook:'hooked'};
/** Where the shackle and the chain hook are picked up, where they go, and how near is near enough. */
export const CARRY={shackle:{from:{x:.27,y:-.08},to:{x:0,y:PIN_Y}},hook:{from:{x:.27,y:-.08},to:{x:0,y:HOOK_Y}},near:.035} as const;
/** Finger travel at the pin that screws it home, in metres, and how many times it goes round. */
export const SCREW={travel:.42,turns:4} as const;
/** Quickest a hand moves along its way. */
const HAND=2.2;
export class RigHands{
 /** whole things done */did:number;/** how far on this one is, 0 to 1 */part:number;/** what is in the hand */at:P={x:0,y:0};/** the strap end dropping down the far side, 0 to 1 */fall=0;
 private want=0;private aim:P={x:0,y:0};private v:P={x:0,y:0};private rest=0;private clock=0;
 constructor(did=0,part=0){this.did=did;this.part=part;this.take();}
 get doing():RigPart|null{return PARTS[this.did]??null;}
 get done(){return this.did>=RIG_PARTS;}
 /** How far what is in the hand still has to go. */
 get miss(){const d=this.doing;return d==='shackle'||d==='hook'?Math.hypot(this.at.x-CARRY[d].to.x,this.at.y-CARRY[d].to.y):(1-this.part)*(d==='over'?wayLength(OVER):d==='under'?wayLength(UNDER):SCREW.travel);}
 private take(){const d=this.doing;this.want=this.part;this.rest=0;this.fall=0;this.v={x:0,y:0};if(d==='shackle'||d==='hook'){this.part=0;this.at={...CARRY[d].from};this.aim={...this.at};}else this.place();}
 private place(){const d=this.doing;if(d==='over')this.at=along(OVER,this.part);if(d==='under')this.at=along(UNDER,this.part);if(d==='pin')this.at={x:0,y:PIN_Y};}
 private next():RigEvent[]{const e=TOLD[this.doing!];this.did++;this.part=0;this.take();return [e];}
 /** The way on from here, for the hand to follow. */
 way():P{const d=this.doing;if(d==='shackle'||d==='hook')return {x:CARRY[d].to.x-this.at.x,y:CARRY[d].to.y-this.at.y};if(d==='pin')return {x:1,y:0};if(!d)return {x:0,y:0};const w=d==='over'?OVER:UNDER,a=along(w,this.want),b=along(w,Math.min(1,this.want+.1)),z=along(w,1),far=this.want>.96?{x:z.x-along(w,.9).x,y:z.y-along(w,.9).y}:{x:b.x-a.x,y:b.y-a.y},l=Math.hypot(far.x,far.y)||1;return {x:far.x/l,y:far.y/l};}
 /** `drag` moves the hand, in metres at the beam: x away from the steel, y up. */
 step(dt:number,drag:P):RigEvent[]{
  const d=this.doing;this.clock+=dt;if(!d)return [];
  if(d==='over'||d==='under'){
   if(this.fall>0){this.fall=Math.min(1,this.fall+dt/.42);return this.fall>=1?this.next():[];}
   // The strap can only go the way round the steel, so only the part of the stroke that goes that way counts.
   const l=wayLength(d==='over'?OVER:UNDER),t=this.way();this.want=clamp(this.want+(drag.x*t.x+drag.y*t.y)/l,0,1);const most=HAND*dt/l;this.part+=clamp((this.want-this.part)*Math.min(1,dt*16),-most,most);this.place();
   if(this.part>.975){this.part=1;this.place();if(d==='under')return this.next();this.fall=.001;}return [];
  }
  if(d==='pin'){/* fingers turn it and go back for another turn: only the way in counts */this.want=clamp(this.want+Math.max(0,drag.x)/SCREW.travel,0,this.part+.6);this.part=Math.min(1,this.part+Math.min(dt/.7,Math.max(0,this.want-this.part)));return this.part>=.995?this.next():[];}
  const {from,to}=CARRY[d];for(const k of ['x','y'] as const){this.aim[k]=clamp(this.aim[k]+drag[k],Math.min(from[k],to[k])-.12,Math.max(from[k],to[k])+.06);const shake=(k==='x'?Math.sin(this.clock*2.1):Math.cos(this.clock*1.7))*.002;this.v[k]+=((this.aim[k]+shake-this.at[k])*90-this.v[k]*15)*dt;this.at[k]+=this.v[k]*dt;}
  this.aim.y=Math.max(this.aim.y,lowest(d,this.aim.x));const floor=lowest(d,this.at.x);if(this.at.y<floor){this.at.y=floor;this.v.y=Math.max(0,this.v.y);}
  this.rest=this.miss<=CARRY.near?this.rest+dt:0;return this.rest>.16?this.next():[];
 }
}
// ---- The crew member on the floor ---------------------------------------------
/** GUESS: they lift the end of the chain off the motor and hold it up to the one on the lift, who hangs it on the front rail; then stand back.
 * Beside the motor to wait, and in front of the lift to hand it up; never under the platform. */
export const MATE={wait:{x:-.95,z:-1.2},/** in front of the lift's front rail, and to its right of the middle, where the chain is handed up */give:.3,hold:-.4,behind:-2.1,speed:1.35,/** seconds from setting off with it to being back */pass:3.6,/** of that: the hook is up at arm's length, the one above has it, it hangs on the rail */up:.42,taken:.52,hung:.64,half:.24} as const;
export class RigMate{
 x:number;z:number;yaw=Math.PI/2;/** 0 to 1: handing the chain up. 1 is done and back */pass=0;private way:{x:number;z:number}[]=[];private hoist:number;
 constructor(x:number){this.hoist=x;this.x=x+MATE.wait.x;this.z=MATE.wait.z;}
 get solid(){return {id:'person',x:this.x,z:this.z,hx:MATE.half,hz:MATE.half,y1:1.85};}
 /** Off to the next motor, round behind this one. */
 go(x:number){if(x===this.hoist)return;const from=this.hoist+MATE.wait.x;this.hoist=x;this.pass=0;this.way=[{x:from,z:MATE.behind},{x:x+MATE.wait.x,z:MATE.behind},{x:x+MATE.wait.x,z:MATE.wait.z}];}
 /** The lift has gone off its mark again without going up: the chain end goes back on its motor. */
 back(){if(this.pass>=1)this.pass=0;}
 get there(){return !this.way.length;}
 step(dt:number,lift:LiftPose,/** the lift is on its mark, down and stopped */ready:boolean){
  if(this.way.length){const t=this.way[0],dx=t.x-this.x,dz=t.z-this.z,l=Math.hypot(dx,dz),go=Math.min(l,MATE.speed*dt),x=this.x+(l?dx/l*go:0),z=this.z+(l?dz/l*go:0);
   if(overlaps(liftRect(lift,.12),{x,z,hx:MATE.half,hz:MATE.half,yaw:0})&&!overlaps(liftRect(lift,.12),{x:this.x,z:this.z,hx:MATE.half,hz:MATE.half,yaw:0}))return;this.x=x;this.z=z;if(l>.01)this.turn(Math.atan2(dx,dz),dt);if(l<=go+1e-6)this.way.shift();return;}
  if(this.pass>0&&this.pass<1){this.pass=Math.min(1,this.pass+dt/MATE.pass);}else if(!this.pass&&ready)this.pass=1e-4;
  const p=this.pass,u=p<.32?p/.32:p<MATE.taken+.03?1:(1-p)/(.97-MATE.taken),k=u*u*(3-2*u);this.x=this.hoist+MATE.wait.x+(lift.x-LIFT.long-MATE.give-this.hoist-MATE.wait.x)*k;this.z=MATE.wait.z+(lift.z+MATE.hold-MATE.wait.z)*k;
  this.turn(p>0&&p<MATE.hung?Math.atan2(lift.x-LIFT.long-this.x,lift.z+MATE.hold-this.z):Math.atan2(lift.x-this.x,lift.z-this.z),dt);
 }
 private turn(to:number,dt:number){const d=Math.atan2(Math.sin(to-this.yaw),Math.cos(to-this.yaw));this.yaw+=d*Math.min(1,dt*6);}
}

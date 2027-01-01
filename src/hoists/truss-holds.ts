import * as T from 'three';
import {at} from '../plant/forklift-motion';
import {LIFT,type LiftPose} from '../scissor/scissor-motion';
import type {TrussJob} from './truss-job';
import type {Hold} from './truss-cast';
import {BEAMS,BLOCK_SIZE,MOTOR_WAIT} from './truss-plan';
import {MATE,NEAR_END,PIN_Y,SCREW,sideOf} from './truss-rigging';
/** Where the person on the scissor lift stands and what each hand is on, from the job alone. */
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),lerp=(a:number,b:number,u:number)=>a+(b-a)*u,clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** The shackle is drawn a little larger than life, as the pins are; where a hand is on its pin's ring, out from the middle; and how far the pin backs out. */
export const SHACKLE=1.35,RING=.078,OUT=.1;
/** The bow's leg, out from its middle. */
const LEG=.07;
/** Below the top of the chain hook, where a fist goes round its shank. */
export const SHANK=.09;
/** How far above the platform the mate can hold the hook up. */
const GIVE=.72;
/** Boots this far forward of the middle of the platform at the rail, and at the control box. */
const AT_RAIL=.815,AT_BOX=.44;
/** Where they stand: at the control box, or at the front rail in line with the chain. */
export function standAt(job:TrussJob){const p=job.lift.pose,s=job.step;if(job.rigPart!=='hands')return {...at(p,.3,AT_BOX),yaw:p.heading};const x=s?.do==='rig'?job.plan.hoists[s.hoist]:p.x,c=Math.cos(p.heading),n=Math.sin(p.heading),/* a step to one side while an arm goes up past their head */z=job.hands?.doing==='over'?.08:0,side=clamp((x-p.x)*c-(z-p.z)*n,-.37,.37);return {...at(p,side,AT_RAIL+(job.hands?.doing==='over'?.03:-.02)),yaw:p.heading};}
/** Both hands on the control box while the lift is driven, right one first. */
export function leversAt(p:LiftPose,i:{throttle:number;steer:number}):[Hold,Hold]{const fwd=V(Math.sin(p.heading),0,Math.cos(p.heading)),g=(x:number,z:number):Hold=>{const q=at(p,.35+x,.80+z);return {pose:'Grip_Handle',hold:'lever',at:V(q.x,p.floor+1.05,q.z),/* leaning with the lever */thumb:V(z,0,z).multiply(fwd).add(V(Math.cos(p.heading),0,-Math.sin(p.heading)).multiplyScalar(x-Math.sign(x)*.085)).setY(.065),from:fwd.clone().multiplyScalar(-1).add(V(0,.15,0))};};return [g(-.085-i.steer*.02,0),g(.085,i.throttle*.02)];}
const soft=(u:number)=>{const k=clamp(u,0,1);return k*k*(3-2*k);};
/** Hooked over the top bar of the front rail, its shank leaning out so that the chain clears the bar below: where the chain's hook waits, by its top. */
export const LEANS=-.28;
export const railHook=(p:LiftPose)=>{const q=at(p,MATE.hold,LIFT.long-.045-.053*Math.sin(-LEANS));return V(q.x,p.floor+LIFT.rail-.03+.053*Math.cos(LEANS),q.z);};
/** Where a chain's hook lies on its motor's case until somebody takes it. */
export const lieAt=(x:number)=>V(x-.2,BLOCK_SIZE.motor.h+.025,MOTOR_WAIT.z+.2);
/** The chain is handed up: the mate holds the hook up at arm's length outside the rail, the rigger leans over, takes it and hangs it on the top bar. */
export function handUp(job:TrussJob):{hook:T.Vector3;/** how far over it leans */lean:number;/** the rigger, while it has anything to do with them */up:{stand:{x:number;z:number;yaw:number};lean:number;holds:[Hold,Hold]|null}|null;mate:[Hold,Hold]|null}{
 const p=job.lift.pose,w=job.mate,n=w.pass,top=railHook(p),far=at(p,MATE.hold,LIFT.long+.07),high=V(far.x,p.floor+GIVE,far.z),lift=soft((n-.26)/(MATE.up-.26)),f=V(Math.sin(w.yaw),0,Math.cos(w.yaw)),low=V(w.x,1.15,w.z).addScaledVector(f,.32).lerp(lieAt(job.plan.hoists[(job.step as {hoist:number}).hoist]),1-soft(n/.14));
 const hook=n<MATE.taken?low.lerp(high,lift):high.lerp(top,soft((n-MATE.taken)/(MATE.hung-MATE.taken)));if(n>=MATE.taken&&n<MATE.hung){/* round the bar, not through it */const u=(n-MATE.taken)/(MATE.hung-MATE.taken),out=at(p,MATE.hold,LIFT.long+.09);hook.lerp(V(out.x,hook.y+.03,out.z),Math.sin(Math.PI*u)*.9);}
 const k=soft((n-.08)/.26)*(1-soft((n-.72)/.2)),side=lerp(.3,-.2,k),q=at(p,side,lerp(AT_BOX,AT_RAIL+.03,k)),rail=at(p,.06,LIFT.long-.045),ahead=V(Math.sin(p.heading),0,Math.cos(p.heading)),right=V(-Math.cos(p.heading),0,Math.sin(p.heading));
 const holds=n>.36&&n<.7?[{pose:'Grip_Handle',at:hook.clone().add(V(0,-.02,0)),thumb:right.clone().negate(),from:ahead.clone().multiplyScalar(-.45).add(V(0,1,0)),elbow:right.clone().multiplyScalar(.6).add(V(0,.7,0)).addScaledVector(ahead,.8)},{pose:'Grip_Handle',at:V(rail.x,p.floor+LIFT.rail,rail.z),thumb:right,from:ahead.clone().multiplyScalar(-1).add(V(0,.5,0))}] as [Hold,Hold]:null;
 const out=f.clone().multiplyScalar(-1).add(V(0,-.5-lift,0)),thumb=V(0,1,0).addScaledVector(f,-.95*lift),mate=n<MATE.taken?[.11,.23].map(d=>({pose:'Grip_Handle',at:hook.clone().add(V(0,-d,0)),thumb,from:out}) as Hold) as [Hold,Hold]:null;
 return {hook,lean:LEANS*soft((n-MATE.taken)/(MATE.hung-MATE.taken)),up:n>.08&&n<.92?{stand:{x:q.x,z:q.z,yaw:p.heading},lean:.04+.36*soft((n-.3)/.1)*(1-soft((n-.54)/.1)),holds}:null,mate};
}
/** Hands at the beam, right one first. The right one has what is moving, the left one what it is going on to,
 * but the left one goes over the steel and turns the pin: their head would hide the other. Elbows go out to the
 * sides, so that both forearms come in over the top of the guard rail. */
export function holdsAt(job:TrussJob):[Hold,Hold]{
 const h=job.hands!,s=job.step as {hoist:number},o=V(job.plan.hoists[s.hoist],BEAMS.y,0),rail=job.lift.pose.x-LIFT.long-o.x,w=(x:number,y:number,z:number)=>V(o.x+x,o.y+y,o.z+z),up=V(0,1,0),d=h.doing,right=V(.1,-.5,-1),left=V(.1,-.5,1);
 const both:Hold={pose:'Grip_Handle',at:w(.012,PIN_Y+.12,0),thumb:up,from:V(.75,.12,.55),elbow:left};
 if(d==='over'||d==='under'){
  const u=d==='under'?h.part*h.part*(3-2*h.part):0,near:Hold={pose:'Grip_Handle',at:w(lerp(Math.min(NEAR_END.x,rail-.02),0,u),lerp(NEAR_END.y,PIN_Y,u)+.05,.021),thumb:up,from:V(.9,.2,.4),elbow:left};
  const k=d==='over'?h.part:0,gone=d==='over'&&h.fall>0,end:Hold={pose:'Grip_Handle',at:gone?w(h.at.x+.05+h.fall*.1,h.at.y+.03,-.021):w(h.at.x,h.at.y+(d==='under'?.04:-.03*(1-k)),-.021),thumb:d==='over'?V(lerp(.1,.8,k),lerp(1,.6,k),0):V(-.5,1,0),from:d==='over'?V(.8,lerp(.1,-.6,k),-.25):V(.85,.5,-.3),elbow:d==='over'?V(.5,-.6,-.7):V(.1,.3,-1)};return [end,near];
 }
 /* round the near leg of its bow, clear of the pin and of where the hook goes */const bow=(x:number,y:number):Hold=>({pose:'Grip_Handle',at:w(x,y-.06,sideOf(x)-LEG),thumb:up,from:V(.85,.25,-.35),elbow:V(.1,.35,-1)});
 if(d==='shackle')return [bow(h.at.x,h.at.y),both];
 if(d==='pin'){/* the wrist rolls with each turn and goes back for the next */const t=h.part*SCREW.turns*2%1,roll=(h.part>0?t-.5:-.5)*.7;return [bow(0,PIN_Y),{pose:'Grip_Pin',at:w(0,PIN_Y,RING+(1-h.part)*OUT),thumb:V(.55,0,-.85),from:V(Math.cos(roll+.2),Math.sin(roll+.2),.25),elbow:left}];}
 /* the wrist comes down over the rail as the hook goes in */const aside=clamp((h.at.x-.08)/.19,0,1);return [{pose:'Grip_Handle',at:w(h.at.x,h.at.y-SHANK,sideOf(h.at.x)),thumb:V(-.9*(1-aside),1,0),from:V(.8,.8-.65*aside,-.3),elbow:V(.1,lerp(.35,-.2,aside),-1)},both];
}

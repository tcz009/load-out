import {crossSide,mateAt} from './light-shots';
import * as T from 'three';
import type {Hold} from './truss-cast';
import type {TrussJob} from './truss-job';
import {CORNERS,HANG,REST,RIDE,TRUSS,jointAt,lengthAt,runEnd,runMiddle,type ShiftPlan} from './truss-plan';
import {PUSH,setDown} from './truss-push';
import {PICKLE,inHand} from './pickle';
/** Where the two who do the job stand on the floor and what each hand is on, from the job alone. The lift has its own in truss-holds. */
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
export type Stance={x:number;z:number;yaw:number;crouch:number;lean:number;/** none: arms down */holds:[Hold,Hold]|null;/** right hand's first; otherwise the nearer hand takes each */asGiven?:boolean;/** the pickle is in the right hand */pickle?:boolean};
/** Middle of the top tubes above the bottom of the truss. */
const TOP=TRUSS.half+TRUSS.chord;
/** Motor body middle above the top of the truss. */
export const MOTOR_UP=.34;
/** How far the pins' sleeves stand out from a tube. */
export const SLEEVE=.037;
/** Middle of the hand on a pin that has not gone in yet: at its head end, clear of the hole. */
const PIN_HOLD=TRUSS.chord+.127;
/** The hammer in its own swing: how far out its art sits, so that the head comes down on the pin, and where it is gripped. */
export const HAMMER={x:-.22,scale:1.45,grip:-.045,y:-.0125,slant:.7,back:.6} as const;
/** Sides of a light, behind its arms, where the hands go, and how much larger than life it is drawn. */
const LAMP={side:.087,back:-.13,scale:1.15} as const;
/** How close real arms have to be. Out from the middle of the truss (`z`), along it, turned, how low and how far over. */
export const STANCE={
 push:{behind:.24,crouch:.1,lean:.2,low:.9,over:.4},nose:{z:.45,crouch:.7,lean:.2},
 pin:{x:.16,/** with the hammer: a short step back from it, so that it swings clear of the knees */swing:.29,wide:.46,steady:.28,z:.44,yaw:.35,crouch:1.3,lean:.45},steady:{x:.75,z:.55,crouch:.9,lean:.2},
 hook:{x:.2,z:.5,yaw:.6,crouch:0,lean:.25},help:{x:.2,z:.45,yaw:.6,crouch:0,lean:.1},
 slide:{z:.45,crouch:.05,lean:.12},aim:{back:.5,crouch:.1,lean:.1},prop:{x:1.5,z:.5,crouch:0,lean:.05},
 cable:{x:.12,z:.45,yaw:.4,crouch:0,lean:.06},feed:{x:1.7,z:.5,yaw:.4,crouch:0,lean:.05},
 control:{z:.55,lean:.04},
};
const look=(a:{x:number;z:number},b:{x:number;z:number})=>Math.atan2(b.x-a.x,b.z-a.z);
/** Both hands over a bar that runs along x, thumbs towards each other, wrists on side `o` of it and only a little up. */
function bar(a:T.Vector3,b:T.Vector3,o:number):[Hold,Hold]{const d=b.clone().sub(a),from=V(0,.3,o);return [{pose:'Grip_Handle',at:a,thumb:d,from},{pose:'Grip_Handle',at:b,thumb:d.clone().negate(),from}];}
/** Both hands flat on either side of something. */
function sides(a:T.Vector3,b:T.Vector3,from?:T.Vector3):[Hold,Hold]{const d=b.clone().sub(a),f=from?{from}:{};return [{pose:'Flat',at:a,palm:d,...f},{pose:'Flat',at:b,palm:d.clone().negate(),...f}];}
/** A box carried in front, between two flat hands low on its ends. `half` is half its width, depth and height; `u` its turn. */
export function carried(x:number,z:number,u:number,half:{x:number;y:number;z:number}){const out=half.z+.2,mid=V(x+Math.sin(u)*out,.98,z+Math.cos(u)*out),across=V(Math.cos(u),0,-Math.sin(u)),low=mid.clone().setY(mid.y-half.y*.35).addScaledVector(V(Math.sin(u),0,Math.cos(u)),-half.z*.3);return {mid,holds:sides(low.clone().addScaledVector(across,-half.x),low.clone().addScaledVector(across,half.x),V(-Math.sin(u),.3,-Math.cos(u)))};}
/** Standing by, arms down. */
const idle=(x:number,z:number,yaw:number):Stance=>({x,z,yaw,crouch:0,lean:0,holds:null});
/** Where the clip is held until it goes on: beside the pin, clear of it. */
export const clipAt=(x:number,y:number,o:number)=>V(x+.15*o,y+.05,o*(TRUSS.chord+.15));
/** The hammer in the hand, and its blow: `o` is given its place. */
export function placeHammer(job:TrussJob,o:T.Object3D){
 const h=job.pin!,s=job.step as {joint:number;corner:number},k=CORNERS[s.corner],c=k.side,x=jointAt(job.plan,s.joint),head=c*(TRUSS.chord+SLEEVE+.012+(1-h.depth)*.1);
 // Struck: down fast, a moment on the pin, and back.
 const u=h.blow>0?1-h.blow/.3:0,back=h.blow>0?u<.3?1-u/.3:Math.min(.5,(u-.3)*.9):h.stage==='clip'?.55:h.raised;
 // The handle comes in from low on the player's right, so that the hand on it is in the picture and the pin is not behind it.
 const slant=-c*HAMMER.slant;o.scale.x=c;o.position.set(x+.3*c*Math.cos(slant),job.bottom(x)+TRUSS.half+(k.top?1:-1)*TRUSS.chord+.3*c*Math.sin(slant),head+c*.075);o.rotation.set(0,back*HAMMER.back,slant,'ZYX');o.updateMatrixWorld(true);
}
/** The mate keeps an eye on the other end while it goes up, and clear of the truss. */
export const watching=(p:ShiftPlan):Stance=>{const {x,z}=mateAt(p);return idle(x,z,Math.atan2(runMiddle(p)-x,-z));};
const swing=new T.Object3D();
export function onGround(job:TrussJob,/** half the motor, where its sides are */motor:number):{me:Stance;mate:Stance}{
 const p=job.plan,s=job.step,S=STANCE,c=job.control;
 if(s?.do==='lay'){
  const push=job.push!,q=push.person,h=push.pose.heading,half=push.length/2,ahead=V(Math.sin(h),0,Math.cos(h)),y=(job.setting>0?setDown(job.setting):RIDE)+TOP,end=V(q.x,y,q.z).addScaledVector(ahead,PUSH.behind+.035),side=V(Math.cos(h),0,-Math.sin(h)),tube=(o:number):Hold=>({pose:'Grip_Handle',at:end.clone().addScaledVector(side,o*TRUSS.chord),thumb:ahead.clone().multiplyScalar(.55).addScaledVector(side,-o*.8),from:ahead.clone().multiplyScalar(-1).add(V(0,.9,0)).addScaledVector(side,o*.5)});
  // The other one waits at the end of the run and takes the nose.
  const x=lengthAt(p,s.length)-half,n=ahead.multiplyScalar(PUSH.behind-S.push.behind);
  return {me:{x:q.x+n.x,z:q.z+n.z,yaw:h,crouch:S.push.crouch+(S.push.low-S.push.crouch)*job.setting,lean:S.push.lean+(S.push.over-S.push.lean)*job.setting,holds:[tube(-1),tube(1)]},mate:job.setting>0?{x:x+.35,z:-S.nose.z,yaw:0,crouch:S.nose.crouch,lean:S.nose.lean,holds:bar(V(x+.23,y,-TRUSS.chord),V(x+.47,y,-TRUSS.chord),-1)}:idle(x-.25,-.95,look({x,z:-.95},push.pose))};
 }
 if(s?.do==='pin'){
  const x=jointAt(p,s.joint),k=CORNERS[s.corner],o=k.side,y=REST+TRUSS.half+(k.top?1:-1)*TRUSS.chord,h=job.pin!,rail=REST+TOP;
  // One hand has the pin by its head end, wrist out to the side so that the hole stays in sight. Then it steadies the truss while the other one hits, and then it has the clip.
  const near:Hold=h.stage==='aim'?{pose:'Grip_Pin',at:V(x+h.at.x*o,y+h.at.y,o*PIN_HOLD),/* tilted a little on it, so that the wrist stays easy all the way to the hole */thumb:V(-.6*o,.6+8*Math.abs(h.at.x),-o),from:V(o,.7,.4*o)}:h.stage==='clip'?{pose:'Grip_Pin',at:clipAt(x,y,o),thumb:V(-.6*o,0,-o),from:V(o,.7,.4*o)}:{pose:'Grip_Handle',at:V(x+S.pin.steady*o,rail,o*TRUSS.chord),thumb:V(-o,0,0),from:V(0,.3,o)};
  let far:Hold;if(h.stage==='aim')far={pose:'Grip_Handle',at:V(x+.42*o,rail,o*TRUSS.chord),thumb:V(-o,0,0),from:V(0,.3,o)};else{placeHammer(job,swing);const at=swing.localToWorld(V(HAMMER.grip,HAMMER.y,0));far={pose:'Grip_Handle',at,thumb:swing.localToWorld(V(HAMMER.grip-1,HAMMER.y,0)).sub(at),from:V(.25*o,.25+(HAMMER.slant<0?.35:0),o)};}
  const over=S.pin.lean+(k.top?0:.3),low=S.pin.crouch+(k.top?0:.35);
  // The same stance on both sides of the truss, turned round: on the far side it is seen from over there.
  return {me:{x:x+(h.stage==='aim'?S.pin.x:S.pin.swing)*o,z:o*(h.stage==='aim'?S.pin.z:S.pin.wide),yaw:(o>0?Math.PI:0)+S.pin.yaw,crouch:low,lean:over,holds:[far,near],asGiven:true},mate:{x:x-S.steady.x*o,z:-o*S.steady.z,yaw:o>0?0:Math.PI,crouch:S.steady.crouch,lean:S.steady.lean,holds:bar(V(x-S.steady.x*o-.14,rail,-o*TRUSS.chord),V(x-S.steady.x*o+.14,rail,-o*TRUSS.chord),-o)}};
 }
 if(s?.do==='hook'){
  const x=job.hook!.at,y=job.bottom(x)+TRUSS.size+MOTOR_UP,flat=(o:number):[Hold,Hold]=>[{pose:'Flat',at:V(x-o*motor,y+.04,o*.12),palm:V(o,0,0)},{pose:'Flat',at:V(x-o*motor,y-.05,o*.02),palm:V(o,0,0)}];
  return {me:{x:x-S.hook.x,z:S.hook.z,yaw:Math.PI-S.hook.yaw,crouch:S.hook.crouch,lean:S.hook.lean,holds:flat(1)},mate:{x:x+S.help.x,z:-S.help.z,yaw:-S.help.yaw,crouch:S.help.crouch,lean:S.help.lean,holds:flat(-1)}};
 }
 if(s?.do==='lamp'){
  const w=job.light!,x=w.slide.at,aim=w.hand?.aim??{pan:0,tilt:.9},y=job.rig.height(x),pan=V(x,y-HANG,0),turn=new T.Quaternion().setFromEuler(new T.Euler(0,Math.PI-aim.pan,0)).multiply(new T.Quaternion().setFromEuler(new T.Euler(aim.tilt,0,0))),spot=(o:number)=>V(o*LAMP.side,0,LAMP.back).applyQuaternion(turn).multiplyScalar(LAMP.scale).add(pan),hands=sides(spot(-1),spot(1)),yaw=w.hand?Math.PI-aim.pan:Math.PI,low=y+TRUSS.half-TRUSS.chord;
  // Under the truss with one hand on it, on the side away from the cross: the picture is taken from the other.
  const prop=x-crossSide(p.lamps[s.lamp])*S.prop.x;return {me:w.hand?{x:x-Math.sin(yaw)*S.aim.back,z:-Math.cos(yaw)*S.aim.back,yaw,crouch:S.aim.crouch,lean:S.aim.lean,holds:hands}:{x,z:S.slide.z,yaw,crouch:S.slide.crouch,lean:S.slide.lean,holds:hands},mate:{x:prop,z:S.prop.z,yaw:Math.PI,crouch:S.prop.crouch,lean:S.prop.lean,holds:bar(V(prop-.13,low,TRUSS.chord),V(prop+.13,low,TRUSS.chord),1)}};
 }
 if(s?.do==='cable'){
  const x=job.cable!.at,y=job.rig.height(x)+TRUSS.half+TRUSS.chord,m=Math.max(p.x0-.6,x-S.feed.x);
  return {me:{x:x+S.cable.x,z:S.cable.z,yaw:Math.PI-S.cable.yaw,crouch:S.cable.crouch,lean:S.cable.lean,holds:[{pose:'Grip_Pin',at:V(x-.02,y+.012,TRUSS.chord+.034),thumb:V(1,0,0)},{pose:'Grip_Pin',at:V(x+.24,y-.12,.26),thumb:V(-1,.35,-.2)}]},mate:{x:m,z:S.feed.z,yaw:Math.PI-S.feed.yaw,crouch:S.feed.crouch,lean:S.feed.lean,/* off the end of the run until there is room beside the other one */holds:m>p.x0+.2?bar(V(m-.12,y,TRUSS.chord),V(m+.12,y,TRUSS.chord),1):null}};
 }
 // At the hoist control, well out from under it: the pickle in the right hand, the other flat on the control. The mate watches from the far end.
 const held=inHand(c),grip:Hold={pose:'Grip_Handle',at:held.at.clone().add(V(0,PICKLE.grip*PICKLE.scale,0).applyQuaternion(held.turn)),thumb:V(0,1,0).applyQuaternion(held.turn),from:V(.2,-.2,1)};
 return {me:{x:c.x,z:c.z+S.control.z,yaw:Math.PI,crouch:0,lean:S.control.lean,asGiven:true,pickle:true,holds:[grip,{pose:'Flat',at:V(c.x-.13,1.1,c.z+.2),palm:V(0,-1,0),from:V(-.15,.35,1)}]},mate:watching(p)};
}

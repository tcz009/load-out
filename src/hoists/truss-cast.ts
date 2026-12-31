import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewActor,type CrewSkin,type CrewSkinId,type CrewTemplate} from '../render/crew-skin';
import type {Side} from '../render/jim-gait';
import type {HoldName} from '../render/hand-holds';
import type {CrewWalk} from '../barrier/section-carry';
import type {Grip} from '../plant/work-gloves';
/** The people of Truss and Hoists as the approved 3D crew: the player is the
 * rigger, Jake is the mate, and Terry and Colin are the two who walk through.
 * Nobody is in the hall twice. The job says where each hand holds, as it does
 * for a plain figure's gloves; this puts their real hands there. */
export const PLAYER='rigger',MATE='jake',WALKERS=['terry','colin'] as const satisfies readonly CrewSkinId[];
export type TrussModels={rigger:CrewTemplate;jake:CrewTemplate};
/** The two who are always there. Without them the job does not open: nobody near the camera is a stand-in. */
export async function loadTrussCrew():Promise<TrussModels>{const [rigger,jake]=await Promise.all([loadCrewSkin(PLAYER),loadCrewSkin(MATE)]);if(!rigger||!jake)throw Error('Crew models could not be loaded');return {rigger,jake};}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),SIDES=['R','L'] as const satisfies readonly Side[];
/** How closed the hand is, for each way of holding. */
const CURL={Grip_Pin:.95,Grip_Handle:.92,Flat:.06} as const;
export type Hold=Grip&{/** One of the shared holds instead of a plain fist: the point is then the middle of what is held. */hold?:HoldName;/** which way the elbow goes, in the world */elbow?:T.Vector3};
type Was={at:T.Vector3;along:T.Vector3;fingers:T.Vector3;off:T.Vector3;away:T.Vector3;t:number};
const hands=new WeakMap<Grip3,Was>();type Grip3=CrewSkin['grips']['L'];
/** Seconds a hand takes to let go of one thing and take the next. */
const MOVE=.34;
/** One person's two hands on two things, right hand first, in the world. `null` lets go. A hand that is wanted
 * somewhere else goes there, bowed a little towards the body; it is never there from one picture to the next. */
export function takeHold(skin:CrewSkin,grips:readonly [Hold,Hold]|null,dt:number){
 const root=skin.actor.root;if(!grips){for(const s of SIDES){const h=skin.grips[s];h.weight=dt>0?Math.max(0,h.weight-dt*7):0;if(!h.weight)hands.delete(h);}return;}
 root.updateWorldMatrix(true,false);const back=root.getWorldQuaternion(new T.Quaternion()).invert(),way=(v:T.Vector3)=>v.clone().normalize().applyQuaternion(back);
 SIDES.forEach((s,i)=>{
  const g=grips[i],h=skin.grips[s],at=root.worldToLocal(g.at.clone()),shoulder=V(s==='L'?.16:-.16,1.24,0),along=V();let fingers=g.from?way(g.from).negate():at.clone().sub(shoulder).normalize();
  if(g.palm){const p=way(g.palm);fingers=fingers.addScaledVector(p,-fingers.dot(p)).normalize();along.copy(s==='L'?p.clone().cross(fingers):fingers.clone().cross(p));/* the palm itself touches, not the middle of a fist */at.addScaledVector(p,.016);}else along.copy(way(g.thumb!));
  const was=hands.get(h),jump=was&&h.weight>.5&&dt>0&&at.distanceTo(was.at)>Math.max(.05,dt*3);
  const now:Was=was&&!jump?was:{at:V(),along:V(),fingers:V(),off:was?h.at.clone().sub(at):V(),away:V(),t:was?0:1};if(jump){now.along.copy(h.along);now.fingers.copy(h.fingers!);}hands.set(h,now);now.at.copy(at);now.t=dt>0?Math.min(1,now.t+dt/MOVE):1;
  const u=now.t*now.t*(3-2*now.t);h.at.copy(at).addScaledVector(now.off,1-u);if(u<1)h.at.z-=Math.sin(Math.PI*u)*Math.min(.16,now.off.length()*.4);now.away.copy(h.at).sub(at);
  h.along.copy(u<1?now.along.clone().lerp(along,u).normalize():along);h.fingers=u<1?now.fingers.clone().lerp(fingers,u).normalize():fingers;h.hold=g.hold??null;h.curl=(g.hold?1:CURL[g.pose])*(u<1?1-.6*Math.sin(Math.PI*u):1);h.elbow=g.elbow?way(g.elbow):null;h.weight=was||!dt?1:Math.min(1,h.weight+dt*7);if(!was&&h.weight<1)hands.delete(h);
 });
}
/** Stand somewhere, with both hands on something or hanging. The hand nearer each hold takes it, unless `asGiven`: then the first is the right hand's.
 * `floor` is a platform they are carried on: the machine moves then, not their feet. */
/** How far a hand still has to go to its place, in the world: what is in it comes along with it. */
export function onItsWay(skin:CrewSkin,s:Side){const w=hands.get(skin.grips[s]);return w?w.away.clone().applyQuaternion(skin.actor.root.quaternion):V();}
export function place(gait:CrewWalk,skin:CrewSkin,at:{x:number;z:number;yaw:number;floor?:number;steps?:boolean},crouch:number,grips:readonly [Hold,Hold]|null,lean:number,dt:number,asGiven=false){
 const a=skin.actor;a.root.position.set(at.x,at.floor??0,at.z);a.root.rotation.y=at.yaw;a.root.updateMatrixWorld(true);skin.riding=at.floor!==undefined&&!at.steps;
 if(grips&&!asGiven&&a.root.worldToLocal(grips[0].at.clone()).x>a.root.worldToLocal(grips[1].at.clone()).x)grips=[grips[1],grips[0]];
 takeHold(skin,grips,dt);const wrists=grips&&SIDES.map(s=>{const h=skin.grips[s];return h.at.clone().addScaledVector(h.fingers??V(),-.11);}),reach=grips?1:0;
 if(skin.riding)a.pose(0,false,crouch,reach,1,{...wrists?{hands:wrists}:{},lean});else gait.pose(a,crouch,reach,1,wrists??undefined,lean);
}
export type Hands={/** middle of the fist to the middle of what it holds, in metres */gap:[number,number];/** how far each wrist is bent, in radians */bend:[number,number]};
/** What the hands really do, right one first, after the bodies have been drawn. */
export function handsOf(skin:CrewSkin):Hands{const on=(s:Side)=>skin.grips[s].weight>=1&&!!skin.grips[s].fingers,f=(s:Side)=>on(s)?skin.fist(s,V()).distanceTo(skin.actor.root.localToWorld(skin.grips[s].at.clone())):0,b=(s:Side)=>on(s)?skin.wrist(s):0;return {gap:[f('R'),f('L')],bend:[b('R'),b('L')]};}
export class TrussCast{
 readonly crew:CrewCast;private on=new Map<CrewActor,CrewSkinId>();
 constructor(audio:AudioEngine){this.crew=new CrewCast(audio);}
 wear(who:CrewSkinId,actor:CrewActor,model:CrewTemplate|null){if(!model||this.on.has(actor))return;this.crew.add(who,actor,model);this.on.set(actor,who);}
 skin(a:CrewActor){const who=this.on.get(a);return who?this.crew.skin(who):null;}
 update(dt:number,camera:T.PerspectiveCamera,dots:number,job=dt){this.crew.update(dt,camera,dots,job);}
 dispose(){this.crew.dispose();this.on.clear();}
}

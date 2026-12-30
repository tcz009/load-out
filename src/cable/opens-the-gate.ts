import * as T from 'three';
import {walkPhase} from '../barrier/mojo-motion';
import {wrists,type CrewActor} from '../barrier/section-carry';
import type {Way} from '../render/arrivals/crew-turns-up';
import {planWalk} from '../render/crew-steps';
import {LEAF} from './cable-plan';
/** How Lee turns up on Cable Crew: from the public's side, up to the shut gate, both hands on it, walks it open all the way
 * round, lets go and steps out of the way to say so. The leaf goes exactly as far as they have pushed it. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),ease=(u:number)=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);};
/** Along the leaf from its hinge to the middle of the body, how far behind it they walk, and where the hands are. */
const BODY=1.5,BEHIND=.47,HANDS={apart:.2,y:1.12,off:.045},REACH=.4,LET_GO=.3;
/** Seconds to walk the leaf round: it starts and stops gently and is never faster than a walk. */
const PUSH=3.4;
/** Where they wait before it, and where they stand to talk: clear of the lanes and of the open leaf. */
export const FROM={x:11.4,z:19.6} as const,STAND={x:6.3,z:22.35} as const;
/** The world, from a place on the leaf turned `u` of the way open. */
export const onLeaf=(u:number,along:number,off:number)=>{const yaw=LEAF.yaw+LEAF.turn*u,c=Math.cos(yaw),n=Math.sin(yaw);return {x:LEAF.x-along*c+off*n,z:LEAF.z+along*n+off*c,yaw};};
export class OpensTheGate implements Way{
 readonly seconds:number;private readonly up;private readonly away;private readonly pushAt:number;private readonly grips=[V(),V()];
 /** `face` is where the picture is taken from: that is who they talk to. */
 constructor(face:{x:number;z:number}){
  const a=onLeaf(0,BODY,-BEHIND),b=onLeaf(1,BODY,-BEHIND);this.up=planWalk([FROM,{x:a.x+.55,z:a.z-.35},a],-Math.PI/2,a.yaw);this.away=planWalk([b,STAND],b.yaw,Math.atan2(face.x-STAND.x,face.z-STAND.z));
  this.pushAt=this.up.seconds+REACH;this.seconds=this.pushAt+PUSH+LET_GO+this.away.seconds;
 }
 /** Seconds from setting off until the leaf first moves. */
 get moves(){return this.pushAt;}
 /** How far open the leaf is, 0 to 1. */
 leaf(time:number){return ease((time-this.pushAt)/PUSH);}
 place(actor:CrewActor,time:number){
  const r=actor.root,t=time-this.pushAt;let gone=0,moving=false,hold=0;
  if(time<this.up.seconds||t>PUSH+LET_GO){const f=t>0?this.away.at(t-PUSH-LET_GO):this.up.at(time);r.position.set(f.x,0,f.z);r.rotation.set(0,f.yaw,0);gone=f.gone;moving=f.moving;}
  else{const u=this.leaf(time),p=onLeaf(u,BODY,-BEHIND);r.position.set(p.x,0,p.z);r.rotation.set(0,p.yaw,0);gone=u*LEAF.turn*Math.hypot(BODY,BEHIND);moving=u>.004&&u<.996;hold=ease((t+REACH)/REACH)*(1-ease((t-PUSH)/LET_GO));}
  if(hold<=0){actor.pose(walkPhase(gone),moving,0,0);return;}
  const u=this.leaf(time);[-1,1].forEach((s,i)=>{const h=onLeaf(u,BODY+s*HANDS.apart,-HANDS.off);this.grips[i].set(h.x,HANDS.y,h.z);});r.updateMatrixWorld();
  actor.pose(walkPhase(gone),moving,0,hold,1,{hands:wrists(actor,this.grips),lean:.1*hold*(moving?1:.4)});
 }
}

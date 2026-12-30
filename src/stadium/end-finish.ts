import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import type {ChapterVoice} from '../game/chapter-voice';
import {crewLineAt} from '../game/crew-chat';
import {railGrip,wrists,type CrewActor} from '../barrier/section-carry';
import {walkPhase} from '../barrier/mojo-motion';
import {floorOf} from '../render/arrivals/beats';
import {CrewTurnsUp,type Way} from '../render/arrivals/crew-turns-up';
import type {CrewSkin} from '../render/crew-skin';
import {planWalk,type StepPoint} from '../render/crew-steps';
import {BIN,BIN_STAND} from './end-plan';
/** The end of the no-crane end (rule 62): the player's own mate rolls up with the wheelie bin over the empty floor,
 * stands it up, and has a word over the lid. The bin is the one that has stood there all shift. */
type Shot={eye:T.Vector3;target:T.Vector3;fov:number};
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),clamp=T.MathUtils.clamp,ease=(u:number)=>{u=clamp(u,0,1);return u*u*(3-2*u);};
/** Round the end of where the stand was and out to the front of it. The first is where they take hold. */
export const ROLL:readonly StepPoint[]=[BIN_STAND,{x:-8.2,z:6.9},{x:-5.4,z:5.2},{x:-3.8,z:3},{x:-3.4,z:.8}];
/** Which way they face at the end, how far ahead of them the bin is, how far it is tipped, and the seconds for hands on, tip, and stand up again. */
const FACING=Math.PI-.18,AHEAD=.8,TIP=.36,HOLD=.55,TILT=.5,UP=.6;
/** Off the model: the axle the bin tips on, and the bar at the top. */
const AXLE={y:.1,z:-.2},BAR={x:.17,y:.99,z:-.33};
const THUMB_SHOT=1.8;
export class RollsTheBin implements Way{
 readonly seconds:number;private readonly walk=planWalk(ROLL,Math.PI/2,FACING,1.35);private readonly grips=[V(0,0,0),V(0,0,0)];
 constructor(private readonly bin:T.Object3D){this.seconds=HOLD+TILT+this.walk.seconds+UP;}
 at(time:number){return this.walk.at(time-HOLD-TILT);}
 place(actor:CrewActor,time:number){
  const f=this.at(time),tip=TIP*Math.min(ease((time-HOLD)/TILT),1-ease((time-HOLD-TILT-this.walk.seconds)/UP)),r=actor.root;r.position.set(f.x,0,f.z);r.rotation.set(0,f.yaw,0);r.updateMatrixWorld();
  // It turns about the axle, and the axle keeps its place in front of their feet.
  const y=AXLE.y-(AXLE.y*Math.cos(tip)+AXLE.z*Math.sin(tip)),z=AHEAD+AXLE.z-(AXLE.z*Math.cos(tip)-AXLE.y*Math.sin(tip)),n=Math.sin(f.yaw),c=Math.cos(f.yaw);
  this.bin.rotation.set(-tip,f.yaw,0,'YXZ');this.bin.position.set(f.x+n*z,y,f.z+c*z);this.bin.updateMatrixWorld();
  this.grips.forEach((g,i)=>this.bin.localToWorld(g.set(i?-BAR.x:BAR.x,BAR.y,BAR.z)));
  actor.pose(walkPhase(f.gone),f.moving,0,ease(time/HOLD),1,{hands:wrists(actor,this.grips),rail:railGrip(actor,this.grips),lean:.05*tip/TIP});
 }
}
export class BinFinish{
 readonly way:RollsTheBin;readonly turn:CrewTurnsUp;
 constructor(private readonly mate:CrewActor,bin:T.Object3D,skin:()=>CrewSkin|null,audio:AudioEngine,voice:ChapterVoice,reducedMotion:boolean){
  this.way=new RollsTheBin(bin);this.turn=new CrewTurnsUp(mate,this.way,{floor:floorOf(audio,voice),line:crewLineAt('stadium-end','end-clear'),skin,reducedMotion,shown:true});
 }
 get done(){const t=this.turn;return t.over||t.stage==='thumbs up'&&t.wait>THUMB_SHOT;}
 /** On them all the way over, then face to face across the bin. */
 shot(tall:boolean):Shot{
  const e=ROLL[ROLL.length-1],p=this.mate.root.position,here=this.turn.here,d=tall?3.1:2.7,far=here?0:clamp(Math.hypot(p.x-e.x,p.z-e.z)/6,0,1);
  return {eye:V(e.x+Math.sin(FACING)*d+.25,1.5+far*.25,e.z+Math.cos(FACING)*d),target:V(p.x,tall?1.16:1.24,p.z),fov:(tall?42:38)+far*(tall?8:4)};
 }
 dispose(){this.turn.dispose();}
}
/** The bin as it stands at the start. */
export const BIN_YAW=Math.PI/2,BIN_AT={x:BIN.x,z:BIN.z};

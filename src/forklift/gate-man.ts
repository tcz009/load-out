import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {crewLineAt} from '../game/crew-chat';
import {floorOf} from '../render/arrivals/beats';
import {CrewTurnsUp,type Way} from '../render/arrivals/crew-turns-up';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {walkPhase} from '../barrier/mojo-motion';
import type {CrewActor} from '../barrier/section-carry';
import {CrewCast} from '../render/crew-cast';
import type {CrewSkin,CrewTemplate} from '../render/crew-skin';
import {planWalk} from '../render/crew-steps';
import {GATE,GATE_PACE,type GateDrawn} from './flatbed-send-off';

/** The end of the Flatbed Challenge (rule 62), and Lee's own: Lee has the gate. They walk it open for the lorry, shut it behind the lorry, and say goodbye over the top of it. */
const YARD=-Math.PI/2,OPENING=Math.PI,SHUTTING=0;
/** Beside the gate on the road side, with a hand on its top rail a little behind its front edge. */
const LINE=GATE.x+.4,BACK=.55,RAIL=GATE.h-.02;
const turnOf=(from:number,to:number)=>planWalk([{x:0,z:0}],from,to);
const OUT=turnOf(YARD,OPENING),ROUND=turnOf(OPENING,SHUTTING),FACE=turnOf(SHUTTING,YARD);
/** Seconds before the gate moves, going and coming back. */
export const GATE_TURN={open:OUT.seconds,shut:ROUND.seconds} as const;
const ease=(u:number)=>{u=T.MathUtils.clamp(u,0,1);return u*u*(3-2*u);};
const stand=(gate:GateDrawn,open:number)=>gate.edge(open)-BACK;
/** Where Lee is with the gate this far open. */
export const atGate=(gate:GateDrawn,open:number)=>({x:LINE,z:stand(gate,open)});

/** Round to face the road, along with the gate until it is shut, and round to the yard. */
export class ShutsTheGate implements Way{
 readonly seconds:number;private readonly far:number;
 constructor(private readonly gate:GateDrawn,private readonly skin:()=>CrewSkin|null){this.far=(gate.gate[1]-gate.gate[0])/GATE_PACE;this.seconds=ROUND.seconds+this.far+FACE.seconds;}
 place(a:CrewActor,time:number){
  const t=time-ROUND.seconds,walked=T.MathUtils.clamp(t/this.far,0,1),turn=t<0?ROUND.at(time):t>this.far?FACE.at(t-this.far):null;
  put(a,this.gate,1-walked,turn?turn.yaw:SHUTTING,turn?turn.gone:walked*this.far*GATE_PACE,turn?turn.moving:true,this.skin(),'R',Math.min(ease(t/.3+1),1-ease((t-this.far)/.3)));
 }
}
/** Feet by the distance they cover, one hand on the rail. */
function put(a:CrewActor,gate:GateDrawn,open:number,yaw:number,gone:number,moving:boolean,skin:CrewSkin|null,side:'L'|'R',hold:number){
 a.root.position.set(LINE,0,stand(gate,open));a.root.rotation.set(0,yaw,0);a.root.updateMatrixWorld();
 const rail=a.root.worldToLocal(new T.Vector3(GATE.x,RAIL,stand(gate,open)+.12*Math.cos(yaw)));
 if(skin)for(const s of ['L','R'] as const){const g=skin.grips[s];g.weight=s===side?hold:0;g.at.copy(rail);g.along.set(0,0,1);}
 a.pose(walkPhase(gone),moving,0,0);
}

export class GateMan{
 private readonly crew=makeMojoCrew('crew',1);private readonly actor=this.crew.actors[0];private readonly cast:CrewCast;readonly turn:CrewTurnsUp;private time=0;
 constructor(model:CrewTemplate,private readonly scene:T.Object3D,private readonly gate:GateDrawn,audio:AudioEngine,say:(events:readonly string[])=>unknown,reducedMotion:boolean){
  this.cast=new CrewCast(audio);this.cast.add('lee',this.actor,model);scene.add(this.actor.root);const skin=()=>this.cast.skin('lee');
  this.turn=new CrewTurnsUp(this.actor,new ShutsTheGate(gate,skin),{floor:floorOf(audio,{react:e=>say(e)}),line:crewLineAt('forklift','gate-shut'),skin,reducedMotion,shown:true});this.pose(0,false);
 }
 private pose(open:number,opening:boolean){
  const t=this.time,wide=this.gate.gate[1]-this.gate.gate[0],turn=!opening||t<OUT.seconds?OUT.at(opening?t:0):null;
  put(this.actor,this.gate,open,turn?turn.yaw:OPENING,turn?turn.gone:open*wide,turn?turn.moving:open<1,this.cast.skin('lee'),'L',turn?ease((t-OUT.seconds)/.3+1):1-ease(open>=1?1:0));
 }
 /** Shutting it: from here the shared ending has them. */
 shut(){if(this.turn.stage==='waiting')this.turn.start();}
 get done(){return this.turn.over||this.turn.stage==='thumbs up'&&this.turn.wait>1.8;}
 skip(){this.turn.start();this.turn.skip();}
 /** `open` is how far the gate is; `opening` once they have been told. */
 update(dt:number,camera:T.PerspectiveCamera,dots:number,open:number,opening:boolean){
  if(this.turn.stage==='waiting'){if(opening)this.time+=dt;this.pose(open,opening);}else this.turn.update(dt);
  this.cast.update(dt,camera,dots);
 }
 get at(){return this.actor.root.position;}
 dispose(){this.turn.dispose();this.cast.dispose();this.crew.dispose();this.actor.root.removeFromParent();void this.scene;}
}

import * as T from 'three';
import type {CrewKitDef} from '../game/progression';
import {nextBeat,type EndBeat} from '../render/arrivals/beats';
import type {Owned} from '../render/dispose-scene';
import type {GafferRig} from '../render/gaffer-model';
import {SiteJim,type SiteVoice} from '../render/site-jim';
import {clamp} from '../site-service/crew-verbs';
import {EDGE,SILL,isOpen} from './wheelie-plan';
/** The end of Big Wheelie: the last pod comes creeping along and Jim is in it with his tea, having gone the whole way
 * round. He steps off through the open end, over the doorstep, while it moves. He says his piece, and there he stands. */
export type RoundStage='waiting'|'riding'|'stepping off'|EndBeat;
/** Where he stands in the pod, where he stops, how long he is seen riding first, and how long anybody waits for him to load. */
const IN=SILL+.62,OUT=EDGE-1.55,RIDE=3.4,PATIENCE=5,FACING=Math.PI+.12;
export class JimComesRound{
 stage:RoundStage='waiting';/** The pod he came in. */pod=-1;/** He never turned up: the job just ends. */missing=false;
 onStopped?:()=>void;
 /** His own floor: the pod's while he is in it, the platform's once he is over the doorstep. */
 private readonly floor=new T.Group();private readonly jim:SiteJim;private rig:GafferRig|null=null;private wait=0;private clock=0;private mug=false;private was=0;private wanted=false;
 constructor(parent:T.Object3D,private readonly wheel:{door(p:number):number;seat:readonly(number|null)[]},options:{kit:CrewKitDef;reducedMotion:boolean;voice:()=>SiteVoice}){
  this.jim=new SiteJim(this.floor,{kit:options.kit,x:0,y:0,z:IN,size:1,reducedMotion:false,voice:options.voice});this.still=options.reducedMotion;
  this.jim.errand=(rig,dt,talking)=>{this.act(rig,dt,talking);return true;};this.floor.visible=false;this.floor.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});parent.add(this.floor);
 }
 private readonly still:boolean;
 /** The empty pod that is nearly at the player's end. Nobody is looking that way yet. */
 start(){
  if(this.wanted)return;this.wanted=true;this.wait=0;let best=-1;this.wheel.seat.forEach((id,p)=>{const d=this.wheel.door(p);if(id===null&&d>=4.9&&(best<0||d<this.wheel.door(best)))best=p;});this.pod=best;this.was=this.wheel.door(best);this.x=this.was;
 }
 get on(){return this.stage!=='waiting'&&this.stage!=='staying';}
 get shown(){return this.stage!=='waiting';}
 /** Where he is now. */
 get at(){const {x,z}=this.jim.at;return {x:x+this.x,z};}
 /** Seen enough: there he is, on the platform, and quiet. */
 skip(){if(!this.on)return;this.rig?.standAt(0,0,OUT);this.rig?.setFacing(FACING);this.stage='staying';}
 /** His legs are worked out where he stands, so he is posed on a still floor and the floor is put where the pod has got to after. */
 update(dt:number,camera:T.PerspectiveCamera){
  this.clock+=dt;const eye=this.eye.copy(camera,false);eye.position.x-=this.x;eye.updateMatrixWorld(true);this.floor.position.x=0;this.floor.updateMatrixWorld(true);
  this.jim.update(dt,this.clock,eye);this.floor.position.x=this.x;this.floor.updateMatrixWorld(true);
 }
 private readonly eye=new T.PerspectiveCamera();private x=0;
 dispose(borrowed:Set<Owned>){this.jim.dispose(borrowed);this.floor.removeFromParent();}
 private act(rig:GafferRig,dt:number,talking:boolean){
  this.rig=rig;if(!this.mug){this.mug=true;rig.setTea('in hand');rig.setFacing(Math.PI);}if(!this.wanted||this.missing)return;this.wait+=dt;
  if(this.stage==='waiting'){
   if(!rig.canWalk){if(this.wait>PATIENCE){this.missing=true;this.onStopped?.();}return;}
   this.stage='riding';this.wait=0;this.floor.visible=true;this.start1();if(this.still){rig.standAt(0,0,OUT);rig.setFacing(FACING);this.go('stopped');}else{rig.standAt(0,0,IN);rig.setFacing(Math.PI);}return;
  }
  // The pod takes him along until he is over the doorstep; from there the ground stands still.
  const door=this.wheel.door(this.pod),z=this.jim.at.z,with1=this.stage==='riding'?1:this.stage==='stepping off'?clamp((z-EDGE+.02)/.3,0,1):0;this.x+=(door-this.was)*with1;this.was=door;
  if(this.stage==='riding'){if(this.wait>RIDE&&isOpen(door+.3)&&rig.walkTo({x:0,z:OUT,yaw:FACING}))this.go('stepping off');return;}
  if(this.stage==='stepping off'){if(!rig.walking)this.go('stopped');return;}
  const next=nextBeat(this.stage,this.wait,talking);if(!next)return;this.go(next);if(next==='talking')this.onStopped?.();else if(next==='thumbs up')rig.react('cheer',2.4);
 }
 /** He may have taken a moment to load: whichever pod is there by now. */
 private start1(){this.wanted=false;this.start();}
 private go(s:RoundStage){this.stage=s;this.wait=0;}
}

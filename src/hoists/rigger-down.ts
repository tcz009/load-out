import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import type {ChapterVoice} from '../game/chapter-voice';
import {crewLineAt} from '../game/crew-chat';
import {floorOf} from '../render/arrivals/beats';
import {CrewTurnsUp} from '../render/arrivals/crew-turns-up';
import {DownARope,type RopeSpot} from '../render/arrivals/down-a-rope';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewCast} from '../render/crew-cast';
import type {CrewTemplate} from '../render/crew-skin';
import {BEAMS} from './truss-plan';
/** The end of Truss and Hoists, as Tommy asked for it: the rigger comes down a rope and gives a thumbs up.
 * One beam for each shift, in front of the run with the truss behind it in the picture, clear of the hoist control,
 * the cases, the walkways and the red pipe. `side` is which way they walk off, and where the camera is. */
export const ROPES:Readonly<Record<1|2|3,{x:number;z:number;side:1|-1}>>={1:{x:3.5,z:2.5,side:1},2:{x:-7,z:2.5,side:-1},3:{x:-10.5,z:2.5,side:-1}};
/** Seconds after the last hoist stops before they set off, so the truss and its lights are seen first; and how long the thumb is up before the points. */
export const SET_OFF=2.9,THUMB_SHOT=1.8;
export const spotOf=(shift:1|2|3):RopeSpot=>{const {x,z,side}=ROPES[shift],facing=side*.42;return {x,z,beam:BEAMS.y,yaw:-side*.2,to:{x:x+side*1.05,z:z+.9},facing};};
type Shot={eye:T.Vector3;target:T.Vector3;fov:number};
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
export class RiggerDown{
 private readonly crew=makeMojoCrew('crew',1);private readonly actor=this.crew.actors[0];private readonly cast:CrewCast;readonly way:DownARope;readonly turn:CrewTurnsUp;private readonly spot:RopeSpot;private time=0;private clicked=false;
 /** Only with their finished 3D body: without it nobody comes, and the points follow at once. */
 constructor(model:CrewTemplate,shift:1|2|3,scene:T.Object3D,audio:AudioEngine,voice:ChapterVoice,reducedMotion:boolean,private readonly click:()=>void){
  this.spot=spotOf(shift);this.cast=new CrewCast(audio);this.cast.add('rigger',this.actor,model);this.way=new DownARope(this.cast.skin('rigger')!,this.spot);this.actor.root.visible=false;scene.add(this.actor.root,this.way.root);
  this.turn=new CrewTurnsUp(this.actor,this.way,{floor:floorOf(audio,voice),line:crewLineAt('truss-hoists','rigger-down'),skin:()=>this.cast.skin('rigger'),reducedMotion});
 }
 /** Draws them once while the job loads, near and far, so the graphics chip has them before they are seen. */
 warm(draw:()=>void){const was:(()=>void)[]=[];for(const r of [this.actor.root,this.way.root])r.traverse(o=>{const v=o.visible,c=o.frustumCulled;was.push(()=>{o.visible=v;o.frustumCulled=c;});o.visible=true;o.frustumCulled=false;});draw();for(const back of was)back();}
 /** They have had their moment, or the player has skipped it. */
 get done(){const t=this.turn;return t.over||t.stage==='thumbs up'&&t.wait>THUMB_SHOT;}
 /** Where they stop, with the truss and its lights behind them. */
 get stops(){return this.spot.to;}
 get on(){return this.turn.stage!=='waiting'&&!this.done;}
 update(dt:number,camera:T.PerspectiveCamera,dots:number){if(this.turn.stage==='waiting')return;this.turn.update(dt);this.cast.update(dt,camera,dots);this.way.draw();if(this.turn.stage==='coming'){this.time+=dt;if(!this.clicked&&this.time>this.way.down+1){this.clicked=true;this.click();}}}
 /** Up with them on the rope and down again, then face to face where they stop. */
 shot(tall:boolean):Shot{
  const {to,facing,x,z}=this.spot,t=this.turn,from=(d:number,a:number,px:number,pz:number,y:number)=>V(px+Math.sin(a)*d,y,pz+Math.cos(a)*d);
  if(t.stage==='coming'&&this.time<this.way.down+1.05)return {eye:from(tall?4.1:4.4,facing*1.25,x,z,1.75),target:V(x,this.way.height(this.time)+(tall?1.05:1.1),z),fov:tall?52:40};
  // On them while they walk, not on where they will stop: a phone held upright is too narrow for both.
  const at=t.stage==='coming'?this.actor.root.position:to;
  return {eye:from(tall?2.6:2,facing,to.x,to.z,1.62),target:V(at.x+(tall?-.02:.1),tall?1.37:1.46,at.z),fov:tall?37:42};
 }
 dispose(){this.turn.dispose();this.way.dispose();this.cast.dispose();this.crew.dispose();}
}

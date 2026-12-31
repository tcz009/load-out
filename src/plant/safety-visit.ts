import * as T from 'three';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk} from '../barrier/section-carry';
import {StageWalk} from '../changeover/stage-walk';
import type {AudioEngine} from '../game/audio';
import {pedestrianClear,type PedestrianSolid} from '../render/pedestrian-nav';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin} from '../render/crew-skin';
import {wrapAngle,type Pt} from './forklift-motion';
/** Rule 63: the health and safety man pops in now and then. Sam walks in, has a look at the
 * player's work, nods or has a word, and walks off. Any hands-on job can use it: it says when,
 * where Sam stands, what is solid, and what counts as tidy. */
export type VisitStage='waiting'|'coming'|'looking'|'telling'|'leaving'|'gone';
/** Seconds of looking before a word; the longest anybody waits for the words; the longest Sam looks for a way through. */
export const VISIT={look:2.4,most:7,lost:12,pace:.62,half:.24} as const;
export type VisitWorld={/** what Sam walks round, this moment */solids:readonly PedestrianSolid[];/** who or what Sam is looking at */watch:Pt;/** nothing wrong this moment */tidy:boolean;/** somewhere clear to step to, while something is being driven at Sam */dodge?:Pt|null};
/** The visit with nothing drawn, so the tests play the same one. */
export class SafetyVisit{
 stage:VisitStage='waiting';wait=0;/** Nothing was wrong the whole time Sam was about. */tidy=true;readonly walk:StageWalk;private tries=0;private blocked=0;
 constructor(private readonly gate:Pt){this.walk=new StageWalk(gate);}
 private spot:Pt={x:0,z:0};
 get about(){return this.stage!=='waiting'&&this.stage!=='gone';}
 /** Solid to everybody else while Sam is on site. */
 get solid():PedestrianSolid|null{return this.about?{id:'the safety man',x:this.walk.x,z:this.walk.z,halfX:VISIT.half,halfZ:VISIT.half}:null;}
 start(spot:Pt){if(this.stage!=='waiting')return;this.spot=spot;this.walk.x=this.gate.x;this.walk.z=this.gate.z;this.walk.stop();this.tidy=true;this.go('coming');}
 reset(){this.walk.stop();this.tidy=true;this.go('waiting');}
 private go(stage:VisitStage){this.stage=stage;this.wait=0;this.tries=0;this.blocked=0;this.aside=false;}
 /** `talking`: Sam can be heard. */
 update(dt:number,w:VisitWorld,talking:boolean){
  if(!this.about||!(dt>0))return;this.wait+=dt;const s=this.walk,to=this.stage==='leaving'?this.gate:this.spot;
  if(!w.tidy&&(this.stage==='coming'||this.stage==='looking'))this.tidy=false;
  if(w.dodge&&!this.aside&&s.goTo(w.dodge,null,w.solids))this.aside=true;
  if(this.aside){if(s.busy){s.step(dt,{x:0,z:0},w.solids,.9);return;}this.aside=false;s.stop();}
  if(this.stage==='coming'||this.stage==='leaving'){
   if(s.arrived)this.go(this.stage==='coming'?'looking':'gone');
   else if(!s.busy){this.blocked+=dt;if((this.tries-=dt)<=0){this.tries=.4;s.goTo(to,null,w.solids);}
    // No way there for a good while: Sam looks from where they are, and never walks through anything.
    if(this.blocked>VISIT.lost){if(this.stage==='coming'){s.stop();this.go('looking');}else this.blocked=0;}}
   else this.blocked=0;
  }else{
   const off=wrapAngle(Math.atan2(w.watch.x-s.x,w.watch.z-s.z)-s.heading);if(Math.abs(off)>.35&&!s.busy)s.goTo(s,w.watch,w.solids);
   if(this.stage==='looking'&&this.wait>VISIT.look)this.go('telling');
   else if(this.stage==='telling'){if(talking)this.heard=true;if(this.heard&&!talking&&this.wait>1||this.wait>VISIT.most){this.heard=false;s.stop();this.go('leaving');}}
  }
  s.step(dt,{x:0,z:0},w.solids,VISIT.pace);
 }
 private heard=false;private aside=false;
}
/** Sam, drawn. Only ever the finished 3D one: without the model nobody comes. */
export class SafetyMan{
 readonly visit:SafetyVisit;private readonly crew=makeMojoCrew('crew',1);private readonly cast:CrewCast;private readonly gait=new CrewWalk();private here=false;private dead=false;private told=false;private said=false;private ask=0;
 constructor(scene:T.Object3D,private readonly audio:AudioEngine,gate:Pt,/** Says it, with its caption. False when somebody else is talking: it is asked again. */private readonly say:(tidy:boolean)=>boolean,ready:()=>void=()=>{}){
  this.visit=new SafetyVisit(gate);this.cast=new CrewCast(audio);const a=this.actor;a.root.name='safety-man';a.root.visible=false;scene.add(a.root);
  void loadCrewSkin('sam').then(model=>{if(this.dead||!model)return;this.cast.add('sam',a,model);this.here=true;ready();});
 }
 private get actor(){return this.crew.actors[0];}
 get ready(){return this.here;}
 /** Drawn once out of the player's sight before they are needed, or the picture stops for a moment as they walk on. */
 warm(draw:()=>void){const r=this.actor.root,was:(()=>void)[]=[];r.traverse(o=>{if(o!==r&&!/_Far/.test(o.name)&&!/_Far/.test(o.parent?.name??''))return;const v=o.visible;was.push(()=>{o.visible=v;});o.visible=true;});draw();for(const back of was)back();}
 start(spot:Pt){if(this.here){this.told=this.said=false;this.visit.start(spot);}}
 reset(){this.told=this.said=false;this.visit.reset();this.actor.root.visible=false;}
 update(dt:number,world:()=>VisitWorld,camera:T.PerspectiveCamera,dots:number){
  const v=this.visit,a=this.actor;if(!this.here)return;a.root.visible=v.about;if(!v.about)return;
  v.update(dt,world(),this.audio.getCrewPlaybackState()?.speaker==='sam');
  if(v.stage==='telling'&&!this.told){this.told=true;this.cast.gesture('sam',v.tidy?'yes':'no');this.cast.feel('sam',v.tidy?'well-done':'careful');this.ask=0;}
  if(v.stage==='telling'&&!this.said&&v.wait>.4&&(this.ask-=dt)<=0){this.ask=.4;this.said=this.say(v.tidy);}
  if(v.stage==='leaving'&&v.wait===0)this.cast.feel('sam',null);
  a.root.position.set(v.walk.x,0,v.walk.z);a.root.rotation.y=v.walk.heading;this.gait.dt=dt;this.gait.pose(a);this.cast.update(dt,camera,dots);a.root.visible=v.about;
 }
 /** The face and shoulders, from the side Sam is looking to. Null when there is nothing to see. */
 shot(tall:boolean):{eye:T.Vector3;target:T.Vector3;fov:number}|null{
  const v=this.visit;if(!this.here||!(v.stage==='telling'||v.stage==='looking'&&v.wait>1))return null;const y=v.walk.heading+.32,d=tall?2.5:2.3;
  return {eye:new T.Vector3(v.walk.x+Math.sin(y)*d,1.62,v.walk.z+Math.cos(y)*d),target:new T.Vector3(v.walk.x,tall?1.4:1.36,v.walk.z),fov:tall?40:34};
 }
 dispose(){this.dead=true;this.cast.dispose();this.actor.root.removeFromParent();this.crew.dispose();}
}
export const clearSpot=(p:Pt,solids:readonly PedestrianSolid[]):Pt=>{for(let r=0;r<3;r+=.3)for(let i=0;i<12;i++){const q={x:p.x-Math.cos(i*Math.PI/6)*r,z:p.z+Math.sin(i*Math.PI/6)*r};if(pedestrianClear(q,solids))return q;}return p;};

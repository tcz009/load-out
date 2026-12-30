import * as T from 'three';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import type {AudioEngine} from '../game/audio';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewSkinId,type CrewTemplate} from '../render/crew-skin';
import {STEPS} from '../render/crew-steps';
import {SHOW_CONTROL_CORE,WELFARE_NIA,type NamedCrew} from './crew-roster';

/** Who has a finished 3D body, by the person's own id. Everyone else keeps the shared festival figure. */
export const FESTIVAL_3D:ReadonlyArray<{person:string;role:NamedCrew['role'];who:CrewSkinId}>=[[SHOW_CONTROL_CORE[1],'maya'],[SHOW_CONTROL_CORE[2],'sam'],[WELFARE_NIA,'medic']].map(([p,who])=>({person:(p as NamedCrew).id,role:(p as NamedCrew).role,who:who as CrewSkinId}));

/** People are simulated square to square and turn in an instant. A real body comes along behind that point on a
 * short tow, so it rounds its corners, and it turns no faster than the rest of the crew. */
const TOW=.35,CATCH_UP=1.6,LOST=1.6;
const near=(from:number,to:number)=>Math.atan2(Math.sin(to-from),Math.cos(to-from)),clamp=T.MathUtils.clamp;
export type Body={x:number;z:number;yaw:number;moving:boolean};
/** One step of `body` after the simulated point. `pace` is metres a second, already times the preview speed. */
export function follow(body:Body,to:{x:number;z:number;heading:number;walking:boolean},dt:number,rate=1):void{
 const dx=to.x-body.x,dz=to.z-body.z,far=Math.hypot(dx,dz);
 if(!(far<LOST)){Object.assign(body,{x:to.x,z:to.z,yaw:to.heading,moving:false});return;}
 const left=to.walking?Math.max(0,far-TOW):far,want=left>1e-3||to.walking&&far>.08?Math.atan2(dx,dz):to.heading,off=near(body.yaw,want);
 body.yaw+=clamp(off,-STEPS.turn*rate*dt,STEPS.turn*rate*dt);
 // Nobody sets off sideways or backwards: the turn comes first.
 const faces=T.MathUtils.smoothstep(Math.cos(near(body.yaw,want)),.35,.9),go=Math.min(left,CATCH_UP*rate*dt*Math.min(1,.35+left*3)*faces);
 if(go>1e-6){body.x+=dx/far*go;body.z+=dz/far*go;}body.moving=go>1e-5;
}

/** The festival's finished 3D people, worn over the plain figure the other jobs use. */
export class FestivalCrew{
 readonly group=new T.Group();
 private readonly cast:CrewCast;
 private readonly plain=new Map<string,{crew:ReturnType<typeof makeMojoCrew>;body:Body;step:number}>();
 private still=0;private ended=false;
 constructor(audio:Pick<AudioEngine,'getCrewPlaybackState'|'readCrewClip'>,private readonly ready:()=>void=()=>{},load:(id:CrewSkinId)=>Promise<CrewTemplate|null>=loadCrewSkin,people?:ReadonlyArray<{id:string;role:string}>){
  this.cast=new CrewCast(audio);this.group.name='festival-3d-crew';
  for(const {person,role,who} of FESTIVAL_3D)if(!people||people.some(p=>p.id===person&&p.role===role))void load(who).then(model=>{
   if(this.ended||!model)return;
   const crew=makeMojoCrew('crew',1),root=crew.actors[0].root;root.visible=false;this.group.add(root);
   this.cast.add(who,crew.actors[0],model);this.plain.set(person,{crew,body:{x:NaN,z:NaN,yaw:0,moving:false},step:0});this.ready();
  });
 }
 /** True once this person has a 3D body, and the shared figure should stay away. */
 has(person:string):boolean{return this.plain.has(person);}
 place(person:string,to:{x:number;y:number;z:number;heading:number;walking:boolean;gone:boolean},dt:number,rate:number):void{
  const p=this.plain.get(person);if(!p)return;const {root,pose}=p.crew.actors[0];root.visible=!to.gone;
  const {x,z}=p.body;follow(p.body,to,dt,rate);p.step+=Math.hypot(p.body.x-x,p.body.z-z)*4||0;
  root.position.set(p.body.x,to.y,p.body.z);root.rotation.y=p.body.yaw;pose(p.step,p.body.moving,0,0);
 }
 update(dt:number,camera?:T.PerspectiveCamera,dots=0):void{this.still=0;this.cast.update(dt,camera,dots);}
 /** While the preview is paused or over: finish the step, close the mouth when the line ends, then rest. True while there is something to draw. */
 rest(dt:number,speaking:boolean,camera?:T.PerspectiveCamera,dots=0):boolean{
  if(!this.plain.size)return false;if(speaking)this.still=Math.min(this.still,.4);if(this.still>1)return false;
  for(const {crew,step} of this.plain.values())crew.actors[0].pose(step,false,0,0);
  this.still+=dt;this.cast.update(dt,camera,dots);return true;
 }
 dispose():void{this.ended=true;this.cast.dispose();for(const {crew} of this.plain.values())crew.dispose();this.plain.clear();this.group.removeFromParent();}
}

import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import type {Person} from '../barrier/barrier-shift';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk} from '../barrier/section-carry';
import {takeHold,type Hold} from '../hoists/truss-cast';
import {CrewCast} from './crew-cast';
import {loadCrewSkin,type CrewSkinId,type CrewTemplate} from './crew-skin';

type Voice=Pick<AudioEngine,'getCrewPlaybackState'|'readCrewClip'>;
/** For jobs without crew speech. */
export const SILENT:Voice={getCrewPlaybackState:()=>null,readCrewClip:async()=>null} as unknown as Voice;
/** What `pose()` in barrier-shift.ts sets the arms to when somebody carries or pushes. */
const CARRYING=-1.05;
/** The push bar of a dolly or a trailer, metres up. */
const HANDLE=.98;
/** An upright view has no lens: the same picture as seen from very far away. */
const FAR=1000;
export function lensOf(camera:T.Camera,made:T.PerspectiveCamera):T.PerspectiveCamera{
 const flat=camera as T.OrthographicCamera;if(!flat.isOrthographicCamera)return camera as T.PerspectiveCamera;
 made.fov=T.MathUtils.radToDeg(2*Math.atan((flat.top-flat.bottom)/flat.zoom/2/FAR));flat.updateMatrixWorld();
 made.position.setFromMatrixPosition(flat.matrixWorld).addScaledVector(flat.getWorldDirection(new T.Vector3()),-FAR);made.quaternion.copy(flat.quaternion);made.updateMatrixWorld();return made;
}
/**
 * The finished 3D crew in a job that was written for the oldest plain figure. The job goes on moving, turning, hiding and
 * posing that figure; the 3D person takes its place and walks as far as it really moved. Until a model is there, or if it
 * cannot be had, the plain figure is what is seen.
 */
export class ProperCrew{
 private readonly cast:CrewCast;private readonly gait=new CrewWalk();private readonly lens=new T.PerspectiveCamera();private dead=false;
 private readonly people:{who:CrewSkinId;plain:Person;troupe:ReturnType<typeof makeMojoCrew>;ready:boolean;reach:number;grip:number;crouch:number;bend:number;hands:readonly [Hold,Hold]|null;lean:number;/** bent down with nothing in their hands, between one hold and the next */down:boolean}[];
 /** Resolves when everybody who can be had is there. */
 readonly ready:Promise<void>;
 constructor(list:readonly (readonly [CrewSkinId,Person])[],audio:Voice=SILENT,load:(who:CrewSkinId)=>Promise<CrewTemplate|null>=loadCrewSkin,private readonly arrived:()=>void=()=>{}){
  this.cast=new CrewCast(audio);this.people=list.map(([who,plain])=>({who,plain,troupe:makeMojoCrew('crew',1),ready:false,reach:0,grip:HANDLE,crouch:0,bend:0,hands:null,lean:0,down:false}));
  this.ready=Promise.all(this.people.map(async(p,i)=>{const model=await load(p.who);if(this.dead||!model)return;this.cast.add(p.who,p.troupe.actors[0],model,17+i*13);p.ready=true;this.arrived();})).then(()=>{});
 }
 /** How many are on show in 3D. */
 get count(){return this.people.filter(p=>p.ready).length;}
 /** How high the thing is that this person has hold of, and how far down they bend for it (0 to 1). */
 hold(plain:Person,grip=HANDLE,crouch=0){const p=this.people.find(p=>p.plain===plain);if(p){p.grip=grip;p.crouch=crouch;p.hands=null;p.down=false;}}
 /** Both hands on the thing itself, right one first, in the world; `null` lets go, and with a `crouch` they stay down. The arms go where the thing is, not where the plain figure's are. */
 take(plain:Person,hands:readonly [Hold,Hold]|null,crouch=0,lean=0){const p=this.people.find(p=>p.plain===plain);if(p){p.hands=hands;p.crouch=crouch;p.lean=lean;p.down=!hands&&crouch>0;}}
 /** What is under each of their boots, for somebody going up on to something: how high it is at a place. */
 stands(plain:Person,floor:((x:number,z:number)=>number)|null){const p=this.people.find(p=>p.plain===plain),skin=p&&this.cast.skin(p.who);if(skin)skin.floor=floor;}
 skin(who:CrewSkinId){return this.cast.skin(who);}
 actor(who:CrewSkinId){return this.people.find(p=>p.who===who)?.troupe.actors[0]??null;}
 /** Call once a frame, after the job has moved and posed its plain figures. `dots` is how high the picture is. */
 update(dt:number,camera?:T.Camera,dots=0){
  if(this.dead)return;this.gait.dt=dt;
  for(const p of this.people){
   if(!p.ready)continue;const from=p.plain.root,a=p.troupe.actors[0];if(a.root.parent!==from.parent)from.parent?.add(a.root);
   for(const o of from.children)o.visible=false;
   a.root.visible=from.visible;a.root.position.copy(from.position);a.root.rotation.y=from.rotation.y;
   const skin=this.cast.skin(p.who);if(skin){a.root.updateMatrixWorld(true);takeHold(skin,p.hands,dt);}
   if(p.hands&&skin){p.reach=1;p.bend=p.crouch;this.gait.pose(a,p.crouch,1,1,(['R','L'] as const).map(s=>{const h=skin.grips[s];return h.fingers?h.at.clone().addScaledVector(h.fingers,-.11):h.at.clone();}),p.lean);continue;}
   const want=p.plain.arms[0].rotation.x===CARRYING?1:0,ease=dt>0?Math.min(1,dt*8):1;p.reach+=(want-p.reach)*ease;if(p.down)p.bend=p.crouch;else p.bend+=((want?p.crouch:0)-p.bend)*ease;
   this.gait.pose(a,p.bend,p.reach,p.grip,undefined,p.reach*.05);
  }
  this.cast.update(dt,camera&&lensOf(camera,this.lens),dots);
 }
 /** Back to the plain figures, for a view that is not drawn in metres. The next update brings the crew back. */
 aside(){for(const p of this.people){p.troupe.actors[0].root.removeFromParent();for(const o of p.plain.root.children)o.visible=true;}}
 dispose(){if(this.dead)return;this.dead=true;this.aside();this.cast.dispose();for(const p of this.people)p.troupe.dispose();}
}

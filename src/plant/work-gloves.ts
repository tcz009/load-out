import * as T from 'three';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {paintedGeometry} from './fuse';
import {loadPlantArt} from './native-plant';
/** Gloved hands for close-ups, on the ends of the shared crew's arms: a fist
 * round a pin, a fist round a handle or a truss tube, and a flat hand. One
 * model for every job; made by scripts/bake-work-gloves.py. */
const POSES=['Grip_Pin','Grip_Handle','Flat'] as const;
export type GlovePose=typeof POSES[number];
/** How the hand holds: the middle of what is held, and either the way the thumb
 * side points along it, or for a flat hand the way the palm presses. `from` is
 * where the wrist lies when the arm's own line would get in the way. */
export type Grip={pose:GlovePose;at:T.Vector3;thumb?:T.Vector3;palm?:T.Vector3;from?:T.Vector3};
/** The wrist in the model, behind the middle of the hold, and how much of the arm the sleeve covers. */
export const WRIST=-.105,BACK:Readonly<Record<GlovePose,number>>={Grip_Pin:-.0265,Grip_Handle:-.0355,Flat:-.0255},SLEEVE_IN=.155;
export const loadWorkGloves=()=>loadPlantArt(PUBLIC_BASE_URL+'assets/festival-kit/models/work-gloves.glb');
export type GloveShapes=Readonly<Record<GlovePose|'Sleeve',T.BufferGeometry>>;
export function gloveShapes(art:T.Object3D):GloveShapes{return Object.fromEntries([...POSES,'Sleeve'].map(n=>{const o=art.getObjectByName(n);if(!o)throw Error('Work glove art has changed: '+n);return [n,paintedGeometry(o)];})) as unknown as GloveShapes;}
export class WorkGlove{
 readonly root=new T.Group();/** Where the crew's own forearm goes into the sleeve. */readonly cuff=new T.Vector3();private hand:T.Mesh;private sleeve:T.Mesh;
 constructor(private shapes:GloveShapes,paint:T.Material,left:boolean){
  this.hand=new T.Mesh(shapes.Grip_Pin,paint);this.sleeve=new T.Mesh(shapes.Sleeve,paint);if(left)this.hand.scale.x=-1;this.left=left;for(const m of [this.hand,this.sleeve]){m.castShadow=m.receiveShadow=true;this.root.add(m);}
 }
 private left:boolean;
 /** Put the hand on its hold, the arm coming from `elbow`. All in the frame `root` stands in. */
 hold(g:Grip,elbow:T.Vector3){
  const y=g.from?g.from.clone().negate():g.at.clone().sub(elbow),x=new T.Vector3(),z=new T.Vector3();
  if(g.palm){z.copy(g.palm).normalize();y.addScaledVector(z,-y.dot(z)).normalize();x.crossVectors(y,z);}
  else{x.copy(g.thumb!).normalize();y.addScaledVector(x,-y.dot(x)).normalize();if(this.left)x.negate();z.crossVectors(x,y);}
  this.hand.geometry=this.shapes[g.pose];this.hand.position.copy(g.at);this.hand.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
  const wrist=this.sleeve.position.copy(g.at).addScaledVector(y,WRIST).addScaledVector(z,BACK[g.pose]),arm=elbow.clone().sub(wrist).normalize();
  // A wrist bends about as far as a real one, no further.
  const straight=y.clone().negate(),bend=straight.angleTo(arm),most=1.05;if(bend>most)arm.copy(straight.lerp(arm,most/bend)).normalize();
  this.sleeve.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),arm);return this.cuff.copy(wrist).addScaledVector(arm,SLEEVE_IN);
 }
}

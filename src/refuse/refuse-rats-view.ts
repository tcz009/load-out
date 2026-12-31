import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {RatFigure,loadSiteRat} from '../render/rat-figure';
import {RAT_SIZE,type Rat,type RefuseRats} from './refuse-rats';
/** Past this many metres from the camera a rat is under 30 dots high on a phone, the hair cannot be seen, and the lighter one does. Five with hair take a third longer to draw. */
const HAIR=6.2;
/** A copy with one set of bones for all its parts: a plain copy gives every part a set of its own, and each is sent to the graphics chip again. */
export function ratCopy(model:T.Object3D){
 const copy=clone(model),sets:T.Skeleton[]=[];copy.traverse(o=>{if(!(o instanceof T.SkinnedMesh))return;const own=o.skeleton,same=sets.find(s=>s.bones.length===own.bones.length&&s.bones.every((b,i)=>b===own.bones[i]&&s.boneInverses[i].equals(own.boneInverses[i])));if(same)o.skeleton=same;else sets.push(own);});return copy;
}
/** Draws the rats where the round's rats are. One model, one copy for each; without the model there are simply none to see. */
export class RatsView{
 readonly group=new T.Group();private figures:{rat:Rat;figure:RatFigure;on:boolean;light:boolean}[]=[];private readonly view=new T.Frustum();private readonly body=new T.Sphere(new T.Vector3(),.6);private dead=false;
 constructor(private readonly rats:RefuseRats,ready:()=>void){
  this.group.name='site-rats';void loadSiteRat().then(model=>{
   if(!model||this.dead)return;this.figures=rats.rats.map(rat=>{const figure=new RatFigure(ratCopy(model),rat.id+1);figure.root.scale.setScalar(RAT_SIZE);figure.root.visible=figure.root.matrixWorldAutoUpdate=false;this.group.add(figure.root);return {rat,figure,on:false,light:false};});ready();
  });
 }
 get shown(){return this.figures.filter(f=>f.on).length;}
 update(dt:number,camera:T.Camera){
  if(!this.figures.length)return;camera.updateMatrixWorld();this.view.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for(const f of this.figures){
   const {rat,figure}=f;f.on=rat.out;this.body.center.set(rat.x,.1,rat.z);const see=rat.out&&this.view.intersectsSphere(this.body);if(see&&!figure.root.visible){figure.sit=rat.sit;figure.sniff=rat.sniff;figure.place(rat.x,rat.z,rat.yaw);figure.settle();}/* Out of the picture costs nothing at all. */figure.root.visible=figure.root.matrixWorldAutoUpdate=see;if(!see)continue;
   figure.root.position.set(rat.x,0,rat.z);figure.root.rotation.y=rat.yaw;Object.assign(figure,{sit:rat.sit,sniff:rat.sniff,food:rat.food,fright:rat.fright,watch:rat.watch&&new T.Vector3(rat.watch.x,.9,rat.watch.z)});
   const far=camera.position.distanceTo(figure.root.position);f.light=far>HAIR+(f.light?-.2:.2);figure.light(f.light);figure.update(Math.min(dt,.1));
  }
 }
 dispose(){this.dead=true;this.group.traverse(o=>{if(o instanceof T.SkinnedMesh)o.skeleton.dispose();});}
}

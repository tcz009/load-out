import * as T from 'three';
import {cutOut} from '../render/arrivals/at-the-wheel';
/** The lorry's near side door. The model's cab is one solid piece, so on this job's copy the door is cut along its own shut lines, hung on its front
 * edge, and there is a dark cab with a bench behind it. The crew get in and pull it to after them. */
export const DOOR={x:1.24,z0:3.53,z1:4.13,y0:.5,y1:2.5,/** radians, wide open */wide:1.5} as const;
/** In the lorry's own frame: where somebody stands to open it, clear of its swing; at the foot of the step; and the two places on the bench. */
export const AT_DOOR={open:{x:1.9,z:3.42},step:{x:1.62,z:3.8},in:[{x:.16,z:3.8},{x:.72,z:3.8}],floor:.56} as const;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
/** The part of a shape inside a box: the whole, less everything beyond each side in turn. */
function piece(shape:T.BufferGeometry,box:T.Box3){
 let g=shape;const far=60,cut=(min:T.Vector3,max:T.Vector3)=>{const n=cutOut(g,new T.Box3(min,max));if(n!==g&&g!==shape)g.dispose();g=n;};
 cut(V(-far,-far,-far),V(box.min.x,far,far));cut(V(box.max.x,-far,-far),V(far,far,far));cut(V(-far,-far,-far),V(far,box.min.y,far));cut(V(-far,box.max.y,-far),V(far,far,far));cut(V(-far,-far,-far),V(far,far,box.min.z));cut(V(-far,-far,box.max.z),V(far,far,far));return g;
}
export class CabDoor{
 readonly hinge=new T.Group();
 constructor(lorry:T.Object3D){
  const cab=lorry.getObjectByName('Cab');if(!(cab instanceof T.Mesh))throw new Error('Rubbish round lorry has no cab to open');
  const box=new T.Box3(V(1.05,DOOR.y0,DOOR.z0),V(1.3,DOOR.y1,DOOR.z1)),leaf=piece(cab.geometry,box),rest=cutOut(cab.geometry,box);if(rest===cab.geometry||!leaf.attributes.position?.count)throw new Error('The cab has changed: there is no door where it was');
  cab.geometry.dispose();cab.geometry=rest;this.hinge.position.set(DOOR.x,0,DOOR.z1);leaf.translate(-DOOR.x,0,-DOOR.z1);const m=new T.Mesh(leaf,cab.material);m.castShadow=m.receiveShadow=true;this.hinge.add(m);cab.add(this.hinge);
  const add=(on:T.Object3D,w:number,h:number,d:number,x:number,y:number,z:number,c:number,side:T.Side=T.FrontSide)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:c,roughness:.9,side}));o.position.set(x,y,z);o.receiveShadow=true;on.add(o);};
  add(this.hinge,.03,1.9,.54,-.045,1.5,-.3,0x23282e);add(cab,1.4,2.06,.9,.46,1.52,3.86,0x30363d,T.BackSide);add(cab,1.3,.42,.2,.45,.8,3.54,0x20252b);add(cab,.22,.06,.44,1.2,.33,3.83,0x15181c);
 }
 /** 0 shut, 1 wide open. */
 set open(u:number){this.hinge.rotation.y=-DOOR.wide*u;}
}

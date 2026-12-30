import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
/** A canvas bag of fence clips that hangs on the belt, with the tops of a few showing. Everybody on clips has their own, off the store and back to it. */
export function clipBag():T.Group{
 const g=new T.Group(),add=(list:T.BufferGeometry[],m:T.Material)=>{const o=new T.Mesh(mergeGeometries(list)!,m);o.castShadow=true;g.add(o);for(const x of list)x.dispose();},box=(w:number,h:number,d:number,x:number,y:number,z:number)=>new T.BoxGeometry(w,h,d).translate(x,y,z);
 // Open at the top: four sides and a bottom, a stitched rim and a loop for the belt.
 add([box(.012,.2,.2,-.05,.1,0),box(.012,.2,.2,.05,.1,0),box(.1,.2,.012,0,.1,-.1),box(.1,.2,.012,0,.1,.1),box(.1,.012,.2,0,.006,0)],new T.MeshStandardMaterial({color:0x596148,roughness:.96}));
 add([box(.12,.022,.016,0,.2,.1),box(.12,.022,.016,0,.2,-.1),box(.016,.022,.2,-.054,.2,0),box(.016,.022,.2,.054,.2,0),box(.014,.1,.09,.056,.24,0)],new T.MeshStandardMaterial({color:0x2a2d26,roughness:.9}));
 add([[-.02,-.06,.3],[.02,-.02,-.4],[-.01,.03,.9],[.02,.065,-.1]].flatMap(([x,z,a])=>[new T.TorusGeometry(.024,.006,6,12).rotateY(a).translate(x,.195,z),new T.CylinderGeometry(.007,.007,.06,8).translate(x,.17,z)].map(o=>o.toNonIndexed())),new T.MeshStandardMaterial({color:0xb9bfc4,roughness:.35,metalness:.75}));
 return g;
}

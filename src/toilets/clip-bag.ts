import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
/** A canvas bag of fence clips that hangs on the belt, with the tops of a few showing. Each of the site crew walks on with one and keeps it on. */
export function clipBag():T.Group{
 const g=new T.Group(),add=(list:T.BufferGeometry[],m:T.Material)=>{const o=new T.Mesh(mergeGeometries(list)!,m);o.castShadow=true;g.add(o);for(const x of list)x.dispose();},box=(w:number,h:number,d:number,x:number,y:number,z:number)=>new T.BoxGeometry(w,h,d).translate(x,y,z);
 // Open at the top: four sides and a bottom, a stitched rim and a loop for the belt.
 add([box(.012,.24,.26,-.07,.12,0),box(.012,.24,.26,.07,.12,0),box(.14,.24,.012,0,.12,-.13),box(.14,.24,.012,0,.12,.13),box(.14,.012,.26,0,.006,0)],new T.MeshStandardMaterial({color:0xb08a4e,roughness:.96}));
 add([box(.16,.026,.018,0,.24,.13),box(.16,.026,.018,0,.24,-.13),box(.018,.026,.26,-.074,.24,0),box(.018,.026,.26,.074,.24,0),box(.014,.1,.1,.076,.28,0)],new T.MeshStandardMaterial({color:0x2a2d26,roughness:.9}));
 add([[-.02,-.06,.3],[.02,-.02,-.4],[-.01,.03,.9],[.02,.065,-.1]].flatMap(([x,z,a])=>[new T.TorusGeometry(.024,.006,6,12).rotateY(a).translate(x,.245,z),new T.CylinderGeometry(.007,.007,.06,8).translate(x,.22,z)].map(o=>o.toNonIndexed())),new T.MeshStandardMaterial({color:0xb9bfc4,roughness:.35,metalness:.75}));
 return g;
}

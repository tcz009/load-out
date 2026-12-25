import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** Original game artwork at the compact training game's scale. No real
 * barrier certification, engineering geometry or installation advice. */
export function trainingKitArt(kind:'ped'|'heras'|'foot',width:number){
 const root=new T.Group(),steel=new T.MeshStandardMaterial({color:0xa5b1b4,metalness:.68,roughness:.42}),dark=new T.MeshStandardMaterial({color:0x4c5b60,metalness:.54,roughness:.48}),rubber=new T.MeshStandardMaterial({color:0x282d30,roughness:.92}),red=new T.MeshStandardMaterial({color:0xe45a37,roughness:.68});
 const mesh=(geo:T.BufferGeometry,mat:T.Material,x=0,y=0,z=0)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;root.add(m);return m;};
 const rod=(a:T.Vector3,b:T.Vector3,r:number,mat=steel)=>{const d=b.clone().sub(a),m=mesh(new T.CylinderGeometry(r,r,d.length(),8),mat);m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());};
 const v=(x:number,y:number,z=0)=>new T.Vector3(x,y,z);
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,mat:T.Material)=>mesh(new RoundedBoxGeometry(w,h,d,2,Math.min(w,h,d)*.19),mat,x,y,z);
 if(kind==='ped'){
  const w=width-.115,top=1.13,bottom=.23,corner=.13,half=w/2;
  const pts=[v(-half+corner,bottom),v(half-corner,bottom),v(half-.038,bottom+.038),v(half,bottom+corner),v(half,top-corner),v(half-.038,top-.038),v(half-corner,top),v(-half+corner,top),v(-half+.038,top-.038),v(-half,top-corner),v(-half,bottom+corner),v(-half+.038,bottom+.038)];
  const curve=new T.CurvePath<T.Vector3>();for(let i=0;i<pts.length;i++)curve.add(new T.LineCurve3(pts[i],pts[(i+1)%pts.length]));
  mesh(new T.TubeGeometry(curve,72,.034,8,true),steel);
  for(let i=1;i<19;i++)rod(v(-half+i*w/19,bottom+.025),v(-half+i*w/19,top-.025),.014);
  for(const x of [-half+.30,half-.30]){
   rod(v(x,bottom+.05),v(x,.07,.30),.035,dark);rod(v(x,bottom+.05),v(x,.07,-.30),.035,dark);
   box(x,.045,.30,.10,.065,.15,dark);box(x,.045,-.30,.10,.065,.15,dark);
  }
  for(const y of [.40,.86]){
   // Visible interlocking hook and opposing eye on the two ends.
   rod(v(half-.025,y),v(half+.044,y),.023,dark);rod(v(half+.044,y),v(half+.044,y-.075),.023,dark);
   mesh(new T.TorusGeometry(.043,.014,6,12),dark,-half-.015,y-.03,0);
  }
  box(-half+.24,top-.115,.032,.18,.048,.017,dark);
 }else if(kind==='heras'){
  const half=width*.5-.065,top=1.99,bottom=.19;
  for(const x of [-half,half])rod(v(x,.01),v(x,top),.036);
  for(const y of [bottom,top])rod(v(-half,y),v(half,y),.031);
  // Real visual fine mesh rather than the coarse six-bar prototype.
  for(let i=1;i<42;i++)rod(v(-half+2*half*i/42,bottom),v(-half+2*half*i/42,top),.0065);
  for(let i=1;i<16;i++)rod(v(-half,bottom+(top-bottom)*i/16,.006),v(half,bottom+(top-bottom)*i/16,.006),.0065);
  for(const x of [-half,half])for(const y of [.72,1.47])box(x,y,.026,.092,.065,.065,dark);
 }else{
  const w=width,d=.30,h=.125;
  box(0,h*.5,0,w,h,d,rubber);
  for(const x of [-w*.36,w*.36])box(x,h*.72,0,.09,.045,d+.005,red);
  for(const x of [-.15,0,.15]){const hole=mesh(new T.CylinderGeometry(.035,.035,.006,14),dark,x,h+.002,0);hole.castShadow=false;}
  for(let i=0;i<7;i++)box(-w*.39+i*w*.13,h+.004,.10,.06,.008,.018,dark);
 }
 // Merge by material: about four draw calls per piece, even for fine mesh.
 root.updateMatrixWorld(true);
 const batches=new Map<T.Material,T.BufferGeometry[]>();
 for(const o of root.children){if(!(o instanceof T.Mesh)||Array.isArray(o.material))continue;const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrix);const a=batches.get(o.material)??[];a.push(g);batches.set(o.material,a);o.geometry.dispose();}
 root.clear();
 for(const [mat,geos] of batches){const g=mergeGeometries(geos);geos.forEach(x=>x.dispose());if(g){const m=new T.Mesh(g,mat);m.castShadow=true;m.receiveShadow=true;root.add(m);}}
 for(const mat of [steel,dark,rubber,red])if(!batches.has(mat))mat.dispose();
 root.userData.ownedTrainingArt=true;return root;
}

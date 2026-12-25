import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {LOGISTICS_KIT,type LogisticsKitId} from './logistics-kit';
/** Source of the exported, game-native GLBs. All materials and visual details
 * are fictional, game art only. The dimensions preserve the visual plan. */
export function logisticsArt(id:LogisticsKitId,options:{width?:number;articulated?:boolean}={}):T.Group{
 const g=new T.Group();g.name=id;let parent=g;
 const mats=new Map<string,T.MeshStandardMaterial>();
 const mat=(c:string,m=.4)=>{const key=c+':'+m;if(!mats.has(key))mats.set(key,new T.MeshStandardMaterial({color:c,metalness:m,roughness:m>.5?.38:.65}));return mats.get(key)!;};
 const add=(geo:T.BufferGeometry,c:string,p:[number,number,number],m=.4,rz=0,rx=0,ry=0)=>{const o=new T.Mesh(geo,mat(c,m));o.position.set(...p);o.rotation.set(rx,ry,rz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;};
 const box=(s:[number,number,number],p:[number,number,number],c:string,m=.4,rz=0,ry=0)=>add(new T.BoxGeometry(...s),c,p,m,rz,0,ry);
 const bolt=(x:number,y:number,z:number)=>add(new T.CylinderGeometry(.024,.024,.028,6),'#7d8b8a',[x,y,z],.75,0,Math.PI/2);
 const steel='#8f9b99',dark='#536362',green='#225b3c',crease='#2e6b46',ridge='#367a50';
 const def=LOGISTICS_KIT.find(p=>p.id===id)!;const [nativeWidth,h,d]=def.dims,w=options.width??nativeWidth;const articulated=options.articulated===true&&id==='steelshield-vehicle-gate';const pivots:T.Group[]=[];
 if(id.startsWith('steelshield-')&&!id.endsWith('stillage')){
  const isGate=id.includes('gate'),pair=id.includes('vehicle'),n=pair?2:1;
  for(const x of [-w/2+.035,w/2-.035]){
   box([.075,h,.075],[x,h/2,0],steel,.7);
   box([.2,.1,d],[x,.05,.01],dark,.62);
   for(const yy of [h*.25,h*.76])bolt(x,yy,.05);
  }
  for(let leaf=0;leaf<n;leaf++){
   const fw=w/n-.12,cx=(leaf+.5)*w/n-w/2;
   if(articulated){parent=new T.Group();parent.name=leaf===0?'VehicleLeftLeaf':'VehicleRightLeaf';parent.position.x=(leaf===0?-1:1)*(w/2-.035);pivots.push(parent);g.add(parent);parent.position.x=0;}
   box([fw-.105,h-.18,.044],[cx,h/2,0],green,.38);
   const count=Math.floor(fw/.115);
   for(let j=0;j<count;j++){
    const x=cx-fw/2+.06+(j+.5)*(fw-.12)/count;
    box([.034,h-.22,.025],[x,h/2,.036],ridge,.27);
    box([.015,h-.21,.014],[x+.022,h/2,.034],crease,.25);
    box([.034,h-.22,.025],[x,h/2,-.036],crease,.27);
   }
   for(const sign of [-1,1]){
    box([.055,h-.1,.09],[cx+sign*(fw/2-.028),h/2,0],isGate?dark:steel,.67);
    box([fw,.07,.09],[cx,sign===1?h-.04:.095,0],steel,.72);
   }
   if(isGate){
    const hx=cx+(pair&&leaf===1?-1:1)*(fw/2-.15);
    box([.19,.13,.06],[hx,h*.46,.075],dark,.58);
    box([.21,.035,.04],[hx-.035,h*.46,.119],steel,.72);
    for(const yy of [h*.18,h*.79])add(new T.CylinderGeometry(.038,.038,.13,10),dark,[cx+(pair&&leaf===1?1:-1)*fw/2,yy,.037],.72);
    box([.08,.08,.12],[cx,h*.33,-.063],steel,.58);
   }
  }
  if(articulated){for(const [i,pivot] of pivots.entries()){const x=(i===0?-1:1)*(w/2-.035);for(const child of pivot.children)child.position.x-=x;pivot.position.x=x;}parent=g;}
  // Rear brace visual adds silhouette without implying a real fixing layout.
  if(!isGate)for(const side of [-1,1])box([.065,h*.39,.065],[side*(w/2-.1),h*.185,.16],dark,.68,0,0).rotation.x=-.24;
 }else if(id.endsWith('stillage')){
  box([w,.12,d],[0,.12,0],dark,.63);
  for(const x of [-w/2+.06,w/2-.06])for(const z of [-d/2+.06,d/2-.06]){
   box([.105,h,.105],[x,h/2,z],steel,.75);
   box([.15,.06,.15],[x,h-.03,z],dark,.68);
   box([.18,.09,.18],[x,.045,z],steel,.72);
  }
  for(const z of [-d/2+.06,d/2-.06]){
   box([w,.09,.085],[0,.25,z],steel,.66);
   box([w,.085,.085],[0,h-.12,z],steel,.66);
   for(const x of [-w*.27,w*.27]){
    box([.24,.11,.055],[x,.115,z+(z>0?.03:-.03)],'#263c3a',.3);
    box([.3,.032,.06],[x,.19,z],steel,.7);
   }
  }
  for(const x of [-w/2+.06,w/2-.06])box([.085,.085,d],[x,.63,0],steel,.65);
  for(const z of [-.42,0,.42])box([w-.10,.065,.055],[0,.21,z],steel,.62);
 }else{
  const olive='#526443',edge='#394b36';
  box([.45,.24,.27],[0,.125,0],olive,.26);
  box([.465,.045,.285],[0,.262,0],edge,.26);
  box([.39,.026,.03],[0,.07,.145],edge,.5);
  box([.39,.026,.03],[0,.17,-.145],edge,.5);
  box([.39,.018,.03],[0,.17,.145],edge,.5);
  for(const x of [-.14,.14]){
   box([.07,.045,.021],[x,.25,-.15],steel,.75);
   box([.035,.04,.03],[x,.245,.15],edge,.45);
  }
  box([.075,.09,.025],[0,.23,.152],steel,.71);
  box([.16,.03,.035],[0,.315,0],edge,.6);
  for(const x of [-.08,.08])box([.025,.05,.035],[x,.294,0],edge,.6);
  // A few visual fasteners beside the labelled storage tin.
  for(const x of [-.135,-.08,-.025]){
   add(new T.CylinderGeometry(.02,.02,.026,6),steel,[x,.045,.19],.75);
   box([.015,.02,.055],[x,.016,.207],dark,.75);
  }
 }
 // Compact geometry by material while retaining the original component shapes.
 g.updateMatrixWorld(true);
 for(const scope of [g,...pivots]){const buckets=new Map<T.Material,T.BufferGeometry[]>();for(const o of [...scope.children]){
  if(!(o instanceof T.Mesh)||Array.isArray(o.material))continue;
  const geom=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();geom.applyMatrix4(o.matrix);
  const arr=buckets.get(o.material)??[];arr.push(geom);buckets.set(o.material,arr);o.geometry.dispose();scope.remove(o);
 }
 for(const [material,parts] of buckets){const geo=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());if(geo){const m=new T.Mesh(geo,material);m.castShadow=true;m.receiveShadow=true;scope.add(m);}}}
 return g;
}

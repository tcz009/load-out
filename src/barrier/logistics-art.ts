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
 const steel='#8f9b99',dark='#536362';
 const def=LOGISTICS_KIT.find(p=>p.id===id)!;const [nativeWidth,h,d]=def.dims,w=options.width??nativeWidth;const articulated=options.articulated===true&&id==='steelshield-vehicle-gate';const pivots:T.Group[]=[];
 const rod=(a:[number,number,number],b:[number,number,number],r:number,c:string,m=.7)=>{const p=new T.Vector3(...a),q=new T.Vector3(...b),v=q.clone().sub(p),o=add(new T.CylinderGeometry(r,r,v.length(),8),c,[0,0,0],m);o.position.copy(p).addScaledVector(v,.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o;};
 if(id.startsWith('steelshield-')&&!id.endsWith('stillage')){
  // Flat dark green sheet, flanged and bolted edge to edge, propped from behind
  // (+z) down to the ground. No ribs and no block feet: that is solid Heras.
  const isGate=id.includes('gate'),pair=id.includes('vehicle'),n=pair?2:1,sheet='#31503a',flange='#26402e',worn='#8b9a8e';
  for(const s of [-1,1]){
   const x=s*(w/2-.03);
   box([isGate?.06:.05,h,.08],[isGate?x:s*(w/2-.035),h/2,0],isGate?dark:flange,.42);
   if(!isGate)box([.01,h-.004,.086],[s*(w/2-.005),h/2,0],worn,.42);
   box([.14,.03,d],[x-s*.04,.015,0],dark,.62);
   if(isGate){rod([x-s*.04,h*.5,.04],[x-s*.04,.03,d/2-.05],.022,steel);rod([x-s*.04,h*.5,-.04],[x-s*.04,.03,-d/2+.05],.022,steel);}
   for(const yy of [h*.12,h*.36,h*.62,h*.88])bolt(x,yy,.05);
  }
  for(let leaf=0;leaf<n;leaf++){
   const fw=w/n-.12,cx=(leaf+.5)*w/n-w/2;
   if(articulated){parent=new T.Group();parent.name=leaf===0?'VehicleLeftLeaf':'VehicleRightLeaf';pivots.push(parent);g.add(parent);}
   box([fw,h-(isGate?.16:.02),.03],[cx,h/2+(isGate?.03:0),-.012],sheet,.3);
   // Seams on the outside face, frame rails on the inside.
   for(const yy of [h/3,h*2/3]){box([fw,.012,.006],[cx,yy,-.030],flange,.3);box([fw,.055,.06],[cx,yy,.032],flange,.42);}
   if(fw>1.4)box([.012,h-.18,.006],[cx,h/2+.02,-.030],flange,.3);
   box([.05,h-.2,.05],[cx,h/2+.02,.028],flange,.42);
   box([fw,.06,.078],[cx,h-.032,0],isGate?dark:flange,.42);box([fw,.06,.078],[cx,isGate?.12:.05,0],isGate?dark:flange,.42);
   if(isGate){
    for(const s of [-1,1])box([.05,h-.14,.075],[cx+s*(fw/2-.025),h/2+.04,0],dark,.62);
    const hx=cx+(pair&&leaf===1?-1:1)*(fw/2-.15);
    box([.19,.13,.06],[hx,h*.46,.055],steel,.58);
    box([.21,.035,.04],[hx-.035,h*.46,.095],steel,.72);
    for(const yy of [h*.18,h*.79])add(new T.CylinderGeometry(.038,.038,.13,10),steel,[cx+(pair&&leaf===1?1:-1)*fw/2,yy,.037],.72);
    box([.08,.08,.06],[cx,h*.33,-.045],steel,.58);
   }
  }
  if(articulated){for(const [i,pivot] of pivots.entries()){const x=(i===0?-1:1)*(w/2-.035);for(const child of pivot.children)child.position.x-=x;pivot.position.x=x;}parent=g;}
  // Long galvanised props off the frame, each to its own ground plate.
  if(!isGate)for(const s of [-1,1]){const x=s*w*.27;box([.12,.09,.05],[x,h*.72,.06],steel,.7);rod([x,h*.72,.08],[x,.05,d/2-.05],.028,steel);box([.2,.035,.14],[x,.0175,d/2-.07],dark,.62);}
 }else if(id==='heras-solid-panel'){
  // A Heras frame and block feet with a ribbed sheet in place of the mesh.
  const tube='#a7b2b5',sheet='#b9c3c4',rib='#cdd5d5',shade='#95a1a4',rubber='#22272a',y0=.10,x1=w/2-.13,r=.021;
  for(const s of [-1,1]){rod([s*x1,.03,0],[s*x1,h-.1,0],r,tube);rod([s*x1,h-.1,0],[s*(x1-.1),h-r,0],r,tube);box([.22,.13,d],[s*x1,.065,0],rubber,0);box([.16,.014,d*.32],[s*x1,.135,d*.25],rubber,0);box([.16,.014,d*.32],[s*x1,.135,-d*.25],rubber,0);
   box([.075,.05,.075],[s*(x1+.03),h*.72,0],steel,.7);bolt(s*(x1+.045),h*.72,.045);}
  rod([-x1+.1,h-r,0],[x1-.1,h-r,0],r,tube);rod([-x1,y0+.1,0],[x1,y0+.1,0],r,tube);
  box([x1*2-.03,h-.32,.012],[0,(h+.15)/2-.01,0],sheet,.5);const count=14,step=(x1*2-.1)/count;
  for(let i=0;i<count;i++){const x=-x1+.05+(i+.5)*step;box([step*.42,h-.34,.022],[x,(h+.15)/2-.01,.012],rib,.5);box([step*.42,h-.34,.022],[x+step/2,(h+.15)/2-.01,-.012],shade,.5);}
  for(const yy of [h*.3,h*.8])for(const x of [-x1*.8,-x1*.27,x1*.27,x1*.8])bolt(x,yy,.026);
 }else if(id==='heras-clip-bag'){
  // A slumped woven sack, mouth rolled down, with the clips heaped in it.
  const sack='#d9d6c8',fold='#c4c0af',zinc='#aeb8ba',slump=(o:T.Mesh)=>{const q=o.geometry.attributes.position;for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i),z=q.getZ(i),a=Math.atan2(z,x),k=1+.05*Math.sin(a*3+y*9)+.035*Math.sin(a*7-y*14);q.setXYZ(i,x*k,y+(y>.3?.018*Math.sin(a*4):0),z*k*.88);}o.geometry.computeVertexNormals();o.material=(o.material as T.MeshStandardMaterial).clone();(o.material as T.MeshStandardMaterial).side=T.DoubleSide;return o;};
  slump(add(new T.LatheGeometry([[0,.004],[.17,.004],[.225,.05],[.245,.14],[.235,.25],[.215,.34],[.212,.385]].map(([x,y])=>new T.Vector2(x,y)),36),sack,[0,0,0],0));
  slump(add(new T.LatheGeometry([[.208,.36],[.212,.40],[.232,.412],[.25,.39],[.247,.335]].map(([x,y])=>new T.Vector2(x,y)),36),fold,[0,0,0],0));
  add(new T.CylinderGeometry(.195,.2,.02,24),'#5d676a',[0,.335,0],.5).scale.z=.88;
  // Each clip: two pressed jaws, a waist and the bolt through it.
  for(let i=0;i<17;i++){const t=i*2.4,r=i<3?.035:i<9?.095:.155,y=.365+(i<3?.085:i<9?.045:.012),holder=new T.Group();holder.position.set(Math.cos(t)*r,y,Math.sin(t)*r*.88);holder.rotation.set(i*1.3,t*1.7,i*.9);const keep=parent;g.add(holder);parent=holder;
   for(const s of [-1,1]){box([.095,.007,.034],[0,s*.012,0],zinc,.72);for(const e of [-1,1])add(new T.CylinderGeometry(.017,.017,.034,8,1,true,s>0?0:Math.PI,Math.PI),zinc,[e*.036,s*.013,0],.72,0,Math.PI/2);}
   add(new T.CylinderGeometry(.006,.006,.062,6),steel,[0,.004,0],.8);add(new T.CylinderGeometry(.013,.013,.011,6),steel,[0,.036,0],.8);parent=keep;holder.updateMatrixWorld(true);for(const o of [...holder.children])g.attach(o);g.remove(holder);}
 }else if(id==='steelshield-transport-stillage'){
  // After the one in Tommy's photo: low galvanised base, a post at each corner,
  // braces across the two ends only, both long sides open so panels slide off.
  // GUESS: its size. It is as wide as a lorry bed and takes panels lying flat.
  const zinc='#a9b4b4',shade='#7f8c8c';
  for(const z of [-d/2+.05,d/2-.05])box([w-.2,.1,.1],[0,.24,z],zinc,.6);
  for(const x of [-w/2+.05,w/2-.05]){
   box([.1,.1,d],[x,.24,0],zinc,.6);box([.06,.06,d-.2],[x,h-.05,0],zinc,.6);
   for(const s of [-1,1]){box([.1,h,.1],[x,h/2,s*(d/2-.05)],zinc,.6);box([.15,.03,.15],[x,.015,s*(d/2-.075)],shade,.6);box([.13,.05,.13],[x,h-.02,s*(d/2-.05)],shade,.6);rod([x,h-.12,s*(d/2-.12)],[x,.31,s*.12],.024,zinc,.6);}
  }
  for(const x of [-1.35,-.9,0,.9,1.35])box([.08,.07,d-.2],[x,.255,0],shade,.6);
  // Two open channels right through for the forks: roof .17, floor .03 above the ground.
  for(const x of [-.42,.42]){box([.25,.02,d+.01],[x,.18,0],shade,.6);box([.25,.02,d+.01],[x,.02,0],shade,.6);for(const s of [-1,1])box([.02,.16,d+.01],[x+s*.115,.1,0],shade,.6);}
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
/** One clip out of the bag above, at the size that spans two Heras uprights side
 * by side: pressed jaws front and back, and the bolt that pulls them together.
 * `bolt` is its own node so a job can wind it in. */
export function fenceClipArt(span=.165):{root:T.Group;bolt:T.Group}{
 const root=new T.Group(),bolt=new T.Group(),zinc=new T.MeshStandardMaterial({color:'#aeb8ba',metalness:.72,roughness:.38,side:T.DoubleSide}),steel=new T.MeshStandardMaterial({color:'#8f9b99',metalness:.8,roughness:.38});root.name='heras-clip';root.add(bolt);
 const put=(g:T.BufferGeometry,m:T.Material,to:T.Object3D,x:number,y:number,z:number,rx=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.rotation.x=rx;o.castShadow=o.receiveShadow=true;to.add(o);};
 for(const s of [-1,1]){put(new T.BoxGeometry(span*.62,.05,.007),zinc,root,0,0,s*.03);for(const e of [-1,1])put(new T.CylinderGeometry(.031,.031,.05,10,1,true,s>0?-Math.PI/2:Math.PI/2,Math.PI),zinc,root,e*span/2,0,0);}
 put(new T.CylinderGeometry(.0065,.0065,.1,8),steel,bolt,0,0,.012,Math.PI/2);put(new T.CylinderGeometry(.0145,.0145,.013,6),steel,bolt,0,0,.041,Math.PI/2);return {root,bolt};
}

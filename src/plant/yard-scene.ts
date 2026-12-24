import * as T from 'three';
import type {Course,Pose,Run} from './training';
import {toolPoint,ticketDef} from './training';
/** Isometric game diagram with a staged, moving tool rig. All dimensions are
 * invented game units. No real-world load charts or operating envelope. */
const W=2.05,Y=1.15;
const mat=(color:number,metalness=.15)=>new T.MeshStandardMaterial({color,roughness:.58,metalness});
export class PlantYardScene {
 private renderer:T.WebGLRenderer;
 private scene=new T.Scene();
 private camera=new T.OrthographicCamera(-12,12,11,-11,.1,85);
 private root=new T.Group();
 private staticRoot=new T.Group();
 private moving=new T.Group();private platform=new T.Group();private arm=new T.Group();
 private marker=new T.Group();private cargo=new T.Group();
 private targetMat=new T.MeshBasicMaterial({color:0xf7cc44,transparent:true,opacity:.85,depthWrite:false});
 private geom=new Map<string,T.BufferGeometry>();
 private staticBatches:T.InstancedMesh[]=[];
 private materials={yellow:mat(0xfebd26,.27),orange:mat(0xe77a32,.32),steel:mat(0x94a9b6,.55),dark:mat(0x232e3a),rubber:mat(0x171e24),glass:mat(0x5b94ae,.32),white:mat(0xe6eff5),black:mat(0x344456),ground:mat(0x586675),pad:mat(0x536b78),red:mat(0x9d343b),stripe:mat(0xf2d14f),blue:mat(0x27748b),wood:mat(0xad8056)};
 private observer:ResizeObserver;private disposed=false;private shot=0;private anim=0;
 private from?:Pose;private displayed?:Pose;private lastRun?:Run;
 private course?:Course;
 constructor(private field:HTMLElement,private reduced:boolean){
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.setPixelRatio(Math.min(1.5,devicePixelRatio||1));
  this.renderer.domElement.setAttribute('aria-label','Interactive 3D training yard diagram');field.prepend(this.renderer.domElement);
  this.scene.background=new T.Color(0x8ca7bb);this.scene.add(new T.HemisphereLight(0xf4f8ff,0x647078,2.2));
  const sun=new T.DirectionalLight(0xfff2d5,2.2);sun.position.set(-7,12,6);this.scene.add(sun,this.root);this.root.add(this.staticRoot,this.moving,this.platform,this.arm,this.marker,this.cargo);
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(field);this.resize();
 }
 private box(g:T.Group,w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material){
  const k=w+':'+h+':'+d;let geo=this.geom.get(k);if(!geo){geo=new T.BoxGeometry(w,h,d);this.geom.set(k,geo);}const b=new T.Mesh(geo,m);b.position.set(x,y,z);g.add(b);return b;
 }
 private cylinder(g:T.Group,r:number,h:number,x:number,y:number,z:number,m:T.Material,axle=false){
  const k='c:'+r+':'+h;let geo=this.geom.get(k);if(!geo){geo=new T.CylinderGeometry(r,r,h,18);this.geom.set(k,geo);}const b=new T.Mesh(geo,m);if(axle)b.rotation.z=Math.PI/2;b.position.set(x,y,z);g.add(b);return b;
 }
 private beam(g:T.Group,a:T.Vector3,b:T.Vector3,colour=TICKER){
  const len=b.distanceTo(a);const beam=this.box(g,.14,1,.14,0,0,0,colour===TICKER?this.materials.steel:this.materials.yellow);beam.position.copy(a).lerp(b,.5);beam.scale.y=len;beam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());return beam;
 }
 private resize(){
  if(this.disposed)return;const w=this.field.clientWidth,h=this.field.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h,false);this.cameraPose();this.render();
 }
 private cameraPose(){
  const width=this.field.clientWidth,height=this.field.clientHeight,aspect=width/Math.max(1,height);
  const pose=this.displayed??this.course?.start;
  const goal=this.course?.goals[this.lastRun?.index??0]?.pose;
  let cx=0,cz=0,cy=1,half=Math.max(10.8,11/aspect);
  if(this.shot!==1&&pose&&goal){
   const current=toolPoint(pose),target=toolPoint(goal);
   const xs=[pose.x,goal.x,current.x,target.x].map(x=>x*W),zs=[pose.z,goal.z,current.z,target.z].map(z=>z*W);
   const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
   cx=(minX+maxX)/2;cz=(minZ+maxZ)/2;cy=.75+Math.max(pose.height,goal.height)*Y*.32;
   const span=Math.hypot(maxX-minX,maxZ-minZ);
   half=Math.max(4.35,4.35/aspect,span*.50+1.9,(span*.50+1.9)/aspect);
  }
  this.camera.left=-half*aspect;this.camera.right=half*aspect;this.camera.top=half;this.camera.bottom=-half;this.camera.updateProjectionMatrix();
  if(this.shot===1)this.camera.position.set(.01,28,.1);
  else if(this.shot===2)this.camera.position.set(cx+19,cy+11,cz+.01);
  else this.camera.position.set(cx+15,cy+19,cz+16);
  this.camera.lookAt(cx,cy,cz);
 }
 toggleView(){this.shot=(this.shot+1)%3;this.cameraPose();this.render();return ['Isometric','Overhead','Side'][this.shot];}
 /** The static yard is an immutable grid of repeated meshes. Batch by shared
  * geometry/material, preserving transforms, to avoid hundreds of draw calls
  * per input on mobile and software renderers. Movable tool/target pieces
  * remain independently animated. */
 private batchStatic(){
  const groups=new Map<T.BufferGeometry,Map<T.Material,T.Mesh[]>>();
  for(const child of this.staticRoot.children){
   if(!(child instanceof T.Mesh)||Array.isArray(child.material))continue;
   let materials=groups.get(child.geometry);if(!materials){materials=new Map();groups.set(child.geometry,materials);}
   let meshes=materials.get(child.material);if(!meshes){meshes=[];materials.set(child.material,meshes);}
   meshes.push(child);
  }
  for(const [geometry,materials] of groups)for(const [material,meshes] of materials){
   if(meshes.length<2)continue;
   const batch=new T.InstancedMesh(geometry,material,meshes.length);
   for(const [i,mesh] of meshes.entries()){mesh.updateMatrix();batch.setMatrixAt(i,mesh.matrix);}
   batch.instanceMatrix.needsUpdate=true;batch.computeBoundingSphere();this.staticRoot.remove(...meshes);this.staticRoot.add(batch);this.staticBatches.push(batch);
  }
 }
 private clearStatic(){for(const batch of this.staticBatches)batch.dispose();this.staticBatches=[];this.staticRoot.clear();}
 setCourse(c:Course){
  this.course=c;this.clearStatic();this.moving.clear();this.platform.clear();this.arm.clear();this.marker.clear();this.cargo.clear();this.displayed=undefined;
  const m=this.materials,g=this.staticRoot;
  this.box(g,21,.22,21,0,-.13,0,m.ground);
  for(let x=-4;x<=4;x++)for(let z=-4;z<=4;z++){
   this.box(g,W-.06,.022,W-.06,x*W,0,z*W,((x+z)%2===0)?m.pad:m.ground);
   this.box(g,.028,.028,W,x*W-W/2,.01,z*W,m.steel);
   this.box(g,W,.028,.028,x*W,.01,z*W-W/2,m.steel);
  }
  for(const b of c.blocked){
   this.box(g,W-.16,.04,W-.16,b.x*W,.036,b.z*W,m.red);
   for(const off of [-.52,0,.52]){const strip=this.box(g,.18,.04,1.5,b.x*W+off,.064,b.z*W,m.stripe);strip.rotation.y=.8;}
   for(const x of [-.68,.68]){this.cylinder(g,.13,.5,b.x*W+x,.29,b.z*W-.62,m.orange);this.box(g,.28,.04,.28,b.x*W+x,.04,b.z*W-.62,m.dark);}
  }
  // Stylised guarded game towers. Level markers are fictional difficulty
  // positions rather than construction details or real access guidance.
  if(c.id==='height')for(const goal of c.goals.filter(q=>q.pose.height>0)){
   const x=goal.pose.x*W,z=goal.pose.z*W,y=.52+goal.pose.height*Y;
   for(const dx of [-.48,.48])for(const dz of [-.48,.48])this.box(g,.07,y+.54,.07,x+dx,(y+.54)/2,z+dz,m.steel);
   this.box(g,1.02,.10,1.02,x,y-.06,z,m.dark);
   for(const dy of [.27,.54])for(const side of [-.48,.48]){this.box(g,.055,.055,1.02,x+side,y+dy,z,m.orange);this.box(g,1.02,.055,.055,x,y+dy,z+side,m.orange);}
   for(let q=.45;q<y;q+=.7)this.box(g,.94,.06,.04,x,q,z-.49,m.steel);
  }
  // Perimeter fence, car park and corner lamps add context without obstructing the board.
  for(const x of [-10,10])for(let z=-9;z<=9;z+=3){this.box(g,.09,1.25,.09,x,.65,z,m.steel);if(z<9){this.box(g,.045,.08,3,x,1.25,z+1.5,m.steel);this.box(g,.045,.08,3,x,.43,z+1.5,m.steel);}}
  for(const x of [-8,8]){this.box(g,.15,4.4,.15,x,2.2,-10,m.dark);this.box(g,.75,.38,.5,x,4.4,-9.8,m.white);}
  for(let i=0;i<3;i++){this.box(g,.8,.55,.65,-9.5,.28,-7+i*.78,m.dark);this.box(g,.83,.055,.68,-9.5,.55,-7+i*.78,m.steel);}
  this.batchStatic();
  const isCrane=c.id==='crane',isHeight=c.id==='height',wide=isCrane?1.1:.7,depth=isCrane?2.1:1.2;
  const v=this.moving;v.scale.set(1.24,1.12,1.16);this.platform.scale.set(1.24,1.12,1.16);
  if(isHeight){
   this.cylinder(v,.27,.08,0,.04,0,m.orange);
   this.cylinder(v,.15,.58,0,.35,0,m.orange);this.cylinder(v,.21,.08,0,.67,0,m.yellow);
   this.box(v,.35,.10,.3,0,.7,0,m.yellow);
  }else{
   this.box(v,wide,.36,depth,0,.31,0,m.yellow);this.box(v,wide*.94,.15,depth*.92,0,.53,0,m.dark);
   for(const x of [-wide*.54,wide*.54])for(const z of (isCrane?[-.8,-.4,0,.4,.8]:[-.43,.43])){
    this.cylinder(v,isCrane?.24:.25,.16,x,.25,z,m.rubber,true);this.cylinder(v,.125,.18,x,.25,z,m.steel,true);
   }
   for(const x of [-wide*.38,wide*.38]){this.box(v,.14,.095,.025,x,.42,-depth*.51,m.white);this.box(v,.13,.095,.025,x,.42,depth*.51,m.red);}
   if(c.id==='forklift'||c.id==='telehandler'||isCrane){
    const cabX=isCrane?-.27:-.15,cabZ=isCrane?.62:.25;
    this.box(v,.43,.54,.46,cabX,.84,cabZ,m.dark);this.box(v,.38,.35,.49,cabX,.88,cabZ,m.glass);this.box(v,.49,.07,.54,cabX,1.14,cabZ,m.dark);
    for(const x of [-.19,.19])for(const z of [-.21,.21])this.box(v,.035,.63,.035,cabX+x,.86,cabZ+z,m.dark);
   }
   if(isCrane){for(const x of [-.93,.93])for(const z of [-.72,.72]){this.box(v,1.12,.10,.14,x*.68,.31,z,m.steel);this.box(v,.14,.25,.14,x,.19,z,m.dark);this.box(v,.35,.05,.30,x,.06,z,m.dark);}}
   if(c.id==='scissor'||c.id==='cherry'){
    this.box(this.platform,.72,.12,1.05,0,0,0,m.dark);for(const x of [-.34,.34]){for(const z of [-.5,0,.5])this.box(this.platform,.035,.55,.035,x,.27,z,m.orange);for(const y of [.28,.55])this.box(this.platform,.035,.035,1.04,x,y,0,m.orange);}for(const z of [-.5,.5])for(const y of [.28,.55])this.box(this.platform,.70,.035,.035,0,y,z,m.orange);
   }else{
    // A visibly distinct tool (fork pair or hook), not a photograph/physics claim.
    if(isCrane){this.box(this.platform,.16,.36,.13,0,.18,0,m.yellow);this.box(this.platform,.30,.12,.13,.09,-.02,0,m.steel);}
    else{for(const x of [-.19,.19])this.box(this.platform,.12,.075,.60,x,0,-.13,m.steel);this.box(this.platform,.50,.42,.08,0,.24,.20,m.dark);}
   }
  }
  // Transport case with aluminium corners.
  this.box(this.cargo,.61,.46,.48,0,.26,0,m.dark);
  for(const x of [-.31,.31])for(const z of [-.245,.245])this.box(this.cargo,.055,.49,.055,x,.25,z,m.steel);
  this.box(this.cargo,.64,.048,.50,0,.49,0,m.steel);
  this.box(this.cargo,.21,.08,.025,0,.26,-.25,m.white);
 }
 update(run:Run){
  if(!this.course)return;const start=this.displayed??run.pose;this.from={...start};this.lastRun=run;const p={...run.pose};cancelAnimationFrame(this.anim);const began=performance.now();
  const frame=(now:number)=>{if(this.disposed)return;const a=this.reduced?1:Math.min(1,(now-began)/180),e=a*(2-a);const from=this.from!;this.displayed={x:from.x+(p.x-from.x)*e,z:from.z+(p.z-from.z)*e,height:from.height+(p.height-from.height)*e,reach:from.reach+(p.reach-from.reach)*e,heading:p.heading};this.drawPose(this.displayed,run);if(a<1)this.anim=requestAnimationFrame(frame);};frame(began+(this.reduced?180:0));
 }
 private drawPose(p:Pose,run:Run){
  const c=this.course!,m=this.materials,def=ticketDef(c.id),point=toolPoint(p),x=p.x*W,z=p.z*W,tx=point.x*W,tz=point.z*W,ty=.52+p.height*Y;
  this.moving.position.set(x,c.id==='height'?(p.height>0?.52+p.height*Y:.04):0,z);this.platform.position.set(tx,ty,tz);this.platform.rotation.y=-p.heading*Math.PI/2;this.platform.visible=def.lift;
  this.arm.clear();
  if(c.id==='scissor'){
   // Animated, crossed links for the training marker; absolute dimensions not real.
   for(const sx of [-.27,.27])for(let i=0;i<3;i++){const y=.53+i*(ty-.53)/3,dy=(ty-.53)/3;this.beam(this.arm,new T.Vector3(x+sx,y,z-.40),new T.Vector3(x+sx,y+dy,z+.40));this.beam(this.arm,new T.Vector3(x+sx,y,z+.40),new T.Vector3(x+sx,y+dy,z-.40));}
  }else if(c.id==='forklift'){
   for(const sx of [-.25,.25]){const h=Math.max(1.42,ty+.1);this.box(this.arm,.07,1,.10,x+sx,h/2,z-.55,m.dark).scale.y=h;}
   this.box(this.arm,.60,.1,.1,x,Math.max(1.42,ty+.1),z-.55,m.steel);
  }else if(def.reach){
   const a=new T.Vector3(x,.64,z),b=new T.Vector3(tx,ty,tz);
   if(c.id==='crane'){
    const tip=b.clone().add(new T.Vector3(0,1.3,0));const bo=this.beam(this.arm,a,tip,ARM);bo.scale.x=2.7;bo.scale.z=2.7;this.beam(this.arm,tip,b);
   }else if(c.id==='cherry'){
    const mid=a.clone().lerp(b,.55).add(new T.Vector3(0,.75,0));const lo=this.beam(this.arm,a,mid,ARM);lo.scale.x=2.1;lo.scale.z=2.1;const hi=this.beam(this.arm,mid,b,ARM);hi.scale.x=1.5;hi.scale.z=1.5;
   }else{const boom=this.beam(this.arm,a,b,ARM);boom.scale.x=2.0;boom.scale.z=2.0;}
  }
  this.marker.clear();const goal=c.goals[run.index];
  if(goal){
   const q=goal.pose,pt=toolPoint(q),gx=q.x*W,gz=q.z*W,qx=pt.x*W,qz=pt.z*W,qy=.52+pt.height*Y;
   this.targetMat.color.setHex(goal.signal&&!run.signal?0xef5656:0xffd756);
   // A ground ring under the base, and a raised target cross. Keep accessible
   // text in the HUD; the marker is only a visual guide.
   const ringGeo=this.geom.get('target-ring')??new T.RingGeometry(.55,.8,28);this.geom.set('target-ring',ringGeo);const ring=new T.Mesh(ringGeo,this.targetMat);ring.rotation.x=-Math.PI/2;ring.position.set(gx,.075,gz);this.marker.add(ring);
   const markerGeo=this.geom.get('target-box')??new T.BoxGeometry(.76,.45,.76);this.geom.set('target-box',markerGeo);const outlineGeo=this.geom.get('target-outline')??new T.EdgesGeometry(markerGeo);this.geom.set('target-outline',outlineGeo);
   const outline=new T.LineSegments(outlineGeo,this.markerLine);this.markerLine.color.copy(this.targetMat.color);outline.position.set(qx,qy+.15,qz);this.marker.add(outline);
   if(pt.height||pt.x!==q.x||pt.z!==q.z)this.box(this.marker,.032,1,.032,qx,qy/2,qz,this.targetMat).scale.y=Math.max(.15,qy);
   this.cargo.visible=run.carrying||goal.kind==='pickup';
   if(run.carrying)this.cargo.position.set(tx,ty+.09,tz);else this.cargo.position.set(qx,qy,qz);
  }else{this.cargo.visible=false;}
  this.cameraPose();this.render();
 }
 private markerLine=new T.LineBasicMaterial({color:0xffd756});
 private render(){if(!this.disposed){this.renderer.render(this.scene,this.camera);this.renderer.domElement.dataset.drawCalls=String(this.renderer.info.render.calls);}}
 destroy(){
  this.disposed=true;cancelAnimationFrame(this.anim);this.observer.disconnect();this.clearStatic();for(const g of this.geom.values())g.dispose();for(const m of Object.values(this.materials))m.dispose();this.targetMat.dispose();this.markerLine.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();
 }
}
const TICKER=0,ARM=1;

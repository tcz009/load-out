import {siteLit} from '../render/day-look/site-lit';
import * as T from 'three';
import type {Course,Pose,Run} from './training';
import {NativePlantRig,loadPlantArt,disposePlantTree,compactPlantProp,YARD_CELL,YARD_LEVEL,PLANT_NATIVE_ASSETS} from './native-plant';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {TOURING_MODEL_URLS} from '../touring/touring-kit';
const mat=(color:number,metalness=.1)=>new T.MeshStandardMaterial({color,roughness:.78,metalness});
const W=YARD_CELL,Y=YARD_LEVEL;
const bp=(id:string)=>PUBLIC_BASE_URL+'assets/blueprint-kit/models/'+id+'.glb';
const fest=(id:string)=>PUBLIC_BASE_URL+'assets/festival-kit/models/'+id+'.glb';
export class PlantYardScene {
 private renderer:T.WebGLRenderer;private scene=new T.Scene();private camera=new T.OrthographicCamera(-8,8,6,-6,.1,100);
 private staticRoot=new T.Group();private marker=new T.Group();private cargoGroup=new T.Group();private station=new T.Group();
 private rig?:NativePlantRig;private cargo?:T.Group;private deck?:T.Group;private legArt?:T.Group;private braceArt?:T.Group;private trussArt?:T.Group;private lightArt?:T.Group;private stationFrame?:T.Group;private stationFrameOwned=false;
 private observer:ResizeObserver;private disposed=false;private shot=0;private anim=0;private revision=0;
 private displayed?:Pose;private lastRun?:Run;private course?:Course;
 private goalPoint=new T.Vector3();private toolPoint=new T.Vector3();private goalIndex=-1;
 private generated=new Set<T.BufferGeometry>();private materials=new Set<T.Material>();private textures=new Set<T.Texture>();private nativeProps:T.Group[]=[];
 private padMat=new T.MeshBasicMaterial({color:0xffd356,transparent:true,opacity:.94,depthWrite:false});
 private markRing=new T.Mesh(new T.RingGeometry(.65,1.0,40),this.padMat);
 private toolMarker=new T.Mesh(new T.RingGeometry(.29,.46,32),this.padMat);
 private guideLine=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffdb55,transparent:true,opacity:.9}));
 private cargoHeight=.4;
 private pending=false;
 constructor(private field:HTMLElement,private reduced:boolean,private onArtState:(ok:boolean)=>void=()=>{}){
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});siteLit(this.renderer,'outdoors');this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.14;this.renderer.setPixelRatio(Math.min(1.25,devicePixelRatio||1));
  this.renderer.domElement.setAttribute('aria-label','3D training yard with marked stations');this.renderer.domElement.dataset.artReady='false';field.prepend(this.renderer.domElement);
  this.scene.background=new T.Color(0x9fb8cc);this.scene.fog=new T.Fog(0x9fb8cc,35,62);
  this.scene.add(new T.HemisphereLight(0xe9f5ff,0x8b8874,2.1));const sun=new T.DirectionalLight(0xfff2d8,2.4);sun.position.set(-8,13,8);this.scene.add(sun,this.staticRoot,this.marker,this.station,this.cargoGroup);
  this.markRing.rotation.x=-Math.PI/2;this.toolMarker.rotation.x=-Math.PI/2;this.marker.add(this.markRing,this.toolMarker,this.guideLine);
  const lineGeo=this.guideLine.geometry;lineGeo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,1,0],3));
  this.generated.add(this.markRing.geometry);this.generated.add(this.toolMarker.geometry);this.generated.add(lineGeo);this.materials.add(this.padMat);this.materials.add(this.guideLine.material);
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(field);this.resize();
 }
 private box(g:T.Group,w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material){const geo=new T.BoxGeometry(w,h,d);this.generated.add(geo);const b=new T.Mesh(geo,m);b.position.set(x,y,z);g.add(b);return b;}
 private batch(g:T.Group,size:readonly[number,number,number],positions:readonly (readonly[number,number,number])[],m:T.Material){const geo=new T.BoxGeometry(...size);this.generated.add(geo);const out=new T.InstancedMesh(geo,m,positions.length);const temp=new T.Object3D();positions.forEach((p,i)=>{temp.position.set(...p);temp.updateMatrix();out.setMatrixAt(i,temp.matrix);});out.instanceMatrix.needsUpdate=true;g.add(out);}
 private material(color:number,metal=.1){const m=mat(color,metal);this.materials.add(m);return m;}
 private ground(){
  const t=document.createElement('canvas');t.width=t.height=128;const c=t.getContext('2d')!;c.fillStyle='#626b6d';c.fillRect(0,0,128,128);let r=12345;for(let i=0;i<2200;i++){r=(r*16807)%2147483647;const x=r%128;r=(r*16807)%2147483647;const y=r%128;c.fillStyle=i%3===0?'#727c7d':'#535b5d';c.fillRect(x,y,1,1);}const tex=new T.CanvasTexture(t);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(14,14);this.textures.add(tex);
  const m=this.material(0xffffff);m.map=tex;return m;
 }
 private resize(){if(this.disposed)return;const w=this.field.clientWidth,h=this.field.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h,false);this.cameraPose();this.render();}
 private cameraPose(){
  const aspect=Math.max(.4,this.field.clientWidth/Math.max(1,this.field.clientHeight));
  const p=this.displayed??this.course?.start;const q=this.course?.goals[this.lastRun?.index??0]?.pose;
  let cx=0,cz=0,cy=1.3,half=10.7;
  if(this.shot!==1&&p){const x=p.x*W,z=p.z*W;const goal=q?this.goalPoint:new T.Vector3(x,1,z);
   const target=q?new T.Vector3(q.x*W,0,q.z*W):new T.Vector3(x,0,z);
   // Native machinery is always in frame. Include the current and next device targets.
   const xs=[x,target.x,this.toolPoint.x,goal.x],zs=[z,target.z,this.toolPoint.z,goal.z],minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
   cx=(minX+maxX)/2;cz=(minZ+maxZ)/2;cy=Math.max(1.15,Math.max(this.toolPoint.y,goal.y)*.57);if(this.course?.id==='crane')cy=Math.max(cy,2.8);
   const span=Math.hypot(maxX-minX,maxZ-minZ);const heavy=this.course?.id==='crane',small=['forklift','height','scissor'].includes(this.course?.id??'');const margin=heavy?3.8:small?1.75:2.0;
   half=Math.max(heavy?4.7:small?2.8:3.2,(span*.39+margin)/Math.max(.84,aspect));
  }
  this.camera.left=-half*aspect;this.camera.right=half*aspect;this.camera.top=half;this.camera.bottom=-half;this.camera.updateProjectionMatrix();
  if(this.shot===1){this.camera.position.set(.01,32,.1);cx=cz=0;cy=0;}
  else if(this.shot===2)this.camera.position.set(cx+16,cy+7,cz+1);
  else this.camera.position.set(cx+12,cy+11,cz+15);
  this.camera.lookAt(cx,cy,cz);
 }
 toggleView(){this.shot=(this.shot+1)%3;this.cameraPose();this.render();return ['Isometric','Overhead','Side'][this.shot];}
 private fitArt(g:T.Group,x:number,y:number,z:number,scale:number,rot=0){const box=new T.Box3().setFromObject(g),c=box.getCenter(new T.Vector3());g.position.sub(new T.Vector3(c.x,box.min.y,c.z));const wrap=new T.Group();wrap.add(g);wrap.scale.setScalar(scale);wrap.rotation.y=rot;wrap.position.set(x,y,z);return wrap;}
 setCourse(c:Course){this.course=c;this.lastRun=undefined;this.displayed=undefined;this.goalIndex=-1;this.pending=true;const rev=++this.revision;
  const asphalt=this.ground(),grass=this.material(0x79866c),road=this.material(0x434d50),paint=this.material(0xe9e6ce),amber=this.material(0xdca82d),red=this.material(0xb13b36),steel=this.material(0x7e8992,.3),facade=this.material(0x818e98),roof=this.material(0x4f626c),door=this.material(0x263541);
  this.box(this.staticRoot,46,.14,46,0,-.20,0,grass);this.box(this.staticRoot,22,.12,22,0,-.095,0,asphalt);this.box(this.staticRoot,24,.035,3,0,-.015,11.7,road);
  const dash: [number,number,number][]=[];for(let x=-9;x<=9;x+=2)dash.push([x,.018,11.6]);this.batch(this.staticRoot,[.85,.015,.07],dash,paint);
  const dots: [number,number,number][]=[];for(let x=-4;x<=4;x++)for(let z=-4;z<=4;z++)dots.push([x*W,.02,z*W]);this.batch(this.staticRoot,[.09,.014,.09],dots,paint);
  for(const x of [-9.5,9.5])this.box(this.staticRoot,.07,.014,19,x,.019,0,amber);
  for(const z of [-9.5,9.5])this.box(this.staticRoot,19,.014,.07,0,.019,z,amber);
  if(c.blocked.length){const pos=c.blocked.map(b=>[b.x*W,.023,b.z*W] as const);this.batch(this.staticRoot,[W-.25,.025,W-.25],pos,red);const bars: [number,number,number][]=[];for(const b of c.blocked)for(const dx of [-.55,0,.55])bars.push([b.x*W+dx,.046,b.z*W]);this.batch(this.staticRoot,[.13,.02,1.6],bars,amber);}
  // Training depot backdrop: warehouse bay, roller doors, asphalt service lane,
  // guardrails and yard line marks. All context is fictional scenery.
  this.box(this.staticRoot,16,4.25,4.7,0,2.1,-14,facade);this.box(this.staticRoot,16.3,.16,4.9,0,4.29,-14,roof);
  const doors=[[-4.8,1.65,-11.58],[0,1.65,-11.58],[4.8,1.65,-11.58]] as const;this.batch(this.staticRoot,[3.15,3.2,.10],doors,door);
  const stripes: [number,number,number][]=[];for(const [x] of doors)for(let y=.22;y<3.1;y+=.24)stripes.push([x,y,-11.51]);this.batch(this.staticRoot,[3.07,.035,.025],stripes,steel);
  const posts: [number,number,number][]=[];for(const x of [-10.2,10.2])for(let z=-9;z<=9;z+=2.5)posts.push([x,.72,z]);this.batch(this.staticRoot,[.075,1.4,.075],posts,steel);
  const rails: [number,number,number][]=[];for(const x of [-10.2,10.2])for(const y of [.42,1.27])rails.push([x,y,0]);this.batch(this.staticRoot,[.06,.06,19.2],rails,steel);
  this.render();
  void Promise.allSettled([NativePlantRig.create(c.id),loadPlantArt(TOURING_MODEL_URLS['v3-protective-case-large']),loadPlantArt(fest('festival-deck-2x2')),c.id==='height'?loadPlantArt(PLANT_NATIVE_ASSETS.height):Promise.resolve(undefined),loadPlantArt(fest('festival-standard-1p5m')),loadPlantArt(fest('festival-diagonal')),loadPlantArt(fest('festival-truss-2m')),loadPlantArt(fest('festival-light-profile'))] as const).then((results)=>{
   if(results.some(r=>r.status==='rejected')){
    for(const r of results)if(r.status==='fulfilled'&&r.value){if(r.value instanceof NativePlantRig)r.value.dispose();else disposePlantTree(r.value);}
    throw Error('Native plant model unavailable');
   }
   const [rig,caseArt,deckArt,tower,leg,brace,truss,light]=results.map(r=>(r as PromiseFulfilledResult<unknown>).value) as [NativePlantRig,T.Group,T.Group,T.Group|undefined,T.Group,T.Group,T.Group,T.Group];
   if(this.disposed||rev!==this.revision){rig.dispose();disposePlantTree(caseArt);disposePlantTree(deckArt);if(tower)disposePlantTree(tower);for(const g of [leg,brace,truss,light])disposePlantTree(g);return;}
   this.rig=rig;this.scene.add(rig.root);this.nativeProps.push(caseArt,deckArt,leg,brace,truss,light);this.legArt=leg;this.braceArt=brace;this.trussArt=truss;this.lightArt=light;
   const caseBox=new T.Box3().setFromObject(caseArt),caseSize=caseBox.getSize(new T.Vector3());this.cargo=this.fitArt(caseArt,0,0,0,.76/Math.max(caseSize.x,caseSize.z));this.cargoGroup.add(this.cargo);this.cargoHeight=new T.Box3().setFromObject(this.cargo).getSize(new T.Vector3()).y;this.cargo.visible=false;
   this.deck=this.fitArt(deckArt,0,0,0,c.id==='telehandler'?1.16:.91);this.station.add(this.deck);this.deck.visible=false;
   if(tower){
    this.nativeProps.push(tower);
    const towers=c.goals.filter(q=>q.pose.height>0);const templateBox=new T.Box3().setFromObject(tower);
    for(const goal of towers){const copy=tower.clone(true),wrap=this.fitArt(copy,goal.pose.x*W,0,goal.pose.z*W,.87);wrap.scale.y=(.5+goal.pose.height*Y)/2.28;this.staticRoot.add(wrap);}
   }
   this.pending=false;this.renderer.domElement.dataset.artReady='true';this.renderer.domElement.dataset.machineArt=rig.art;
   if(this.lastRun)this.update(this.lastRun);this.onArtState(true);
  }).catch(err=>{if(!this.disposed&&rev===this.revision){this.pending=false;this.renderer.domElement.dataset.artReady='error';this.field.querySelector('[data-plant-loading]')!.textContent='Native plant model unavailable. Return to courses and retry.';this.onArtState(false);console.warn('Plant native models unavailable',err);}});
 }
 update(run:Run){
  this.lastRun=run;if(!this.course||!this.rig||this.pending)return;
  const before=this.displayed??run.pose,to={...run.pose};cancelAnimationFrame(this.anim);const began=performance.now();
  if(this.goalIndex!==run.index){this.goalIndex=run.index;const goal=this.course.goals[run.index];if(goal)this.goalPoint.copy(this.rig.sync(goal.pose,false));this.updateStation(run);}
  const frame=(now:number)=>{if(this.disposed)return;const a=this.reduced?1:Math.min(1,(now-began)/170),e=a*(2-a);const h=before.heading+(((to.heading-before.heading+6)%4)-2)*e;this.displayed={x:before.x+(to.x-before.x)*e,z:before.z+(to.z-before.z)*e,height:before.height+(to.height-before.height)*e,reach:before.reach+(to.reach-before.reach)*e,heading:h};this.drawPose(this.displayed,run);if(a<1)this.anim=requestAnimationFrame(frame);};frame(began+(this.reduced?170:0));
 }
 private shapeFrom(source:T.Group,pos:T.Vector3,size:T.Vector3,rotation=0,vertical=false){
  const wrapper=new T.Group(),oriented=new T.Group(),art=source.clone(true);oriented.add(art);oriented.rotation.y=rotation;if(vertical)oriented.rotation.z=Math.PI/2;wrapper.add(oriented);wrapper.updateMatrixWorld(true);
  const b=new T.Box3().setFromObject(wrapper),c=b.getCenter(new T.Vector3()),d=b.getSize(new T.Vector3());oriented.position.sub(new T.Vector3(c.x,b.min.y,c.z));wrapper.scale.set(size.x/Math.max(.001,d.x),size.y/Math.max(.001,d.y),size.z/Math.max(.001,d.z));wrapper.position.copy(pos);return wrapper;
 }
 private updateStation(run:Run){
  const goal=this.course!.goals[run.index];if(this.stationFrame){this.stationFrame.removeFromParent();if(this.stationFrameOwned)this.stationFrame.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});this.stationFrame=undefined;this.stationFrameOwned=false;}
  if(!goal){this.station.visible=false;return;}
  const service=goal.kind==='service'&&this.course!.id!=='height';this.station.visible=goal.kind==='drop'||service;
  this.deck!.visible=goal.kind==='drop';if(goal.kind==='drop'){this.deck!.position.copy(this.goalPoint);this.deck!.position.y=Math.max(.02,this.goalPoint.y-.13-(this.course!.id==='crane'?this.cargoHeight:0));}
  const frame=new T.Group(),g=this.goalPoint;
  // Real native braced scaffold props under the receiving platform, rather
  // than a generic four-legged table. All envelopes are game visuals only.
  if(goal.kind==='drop'&&this.deck!.position.y>.18){
   const height=this.deck!.position.y,half=this.course!.id==='telehandler'?1.02:.77;
   for(const dx of [-half,half])for(const dz of [-half,half])frame.add(this.shapeFrom(this.legArt!,new T.Vector3(g.x+dx,0,g.z+dz),new T.Vector3(.18,height,.18)));
   for(const dz of [-half,half])frame.add(this.shapeFrom(this.braceArt!,new T.Vector3(g.x,0,g.z+dz),new T.Vector3(half*2,height,.12)));
   for(const dx of [-half,half])frame.add(this.shapeFrom(this.braceArt!,new T.Vector3(g.x+dx,0,g.z),new T.Vector3(.12,height,half*2),Math.PI/2));
  }
  if(service){
   // Distinct native truss inspection station, visibly next to the basket
   // or platform. Not a construction drawing or working-height specification.
   const h=Math.max(2.2,g.y+.60),side=g.x>=0?1:-1,offset=side*1.65;
   frame.add(this.shapeFrom(this.trussArt!,new T.Vector3(g.x+offset,.02,g.z),new T.Vector3(.34,h,.34),0,true));
   frame.add(this.shapeFrom(this.trussArt!,new T.Vector3(g.x+side*.80,h,g.z),new T.Vector3(1.88,.34,.34)));
   frame.add(this.shapeFrom(this.lightArt!,new T.Vector3(g.x+side*.14,h-.30,g.z),new T.Vector3(.27,.32,.26)));
  }
  if(frame.children.length){this.stationFrameOwned=compactPlantProp(frame,false);this.stationFrame=frame;this.station.add(frame);}
 }
 get artReady(){return !!this.rig&&!this.pending;}
 private drawPose(p:Pose,run:Run){
  const q=this.course!.goals[run.index],point=this.rig!.sync(p);this.toolPoint.copy(point);this.marker.visible=Boolean(q);
  if(q){const aligned=Math.abs(p.x-q.pose.x)<.01&&Math.abs(p.z-q.pose.z)<.01&&Math.abs(p.height-q.pose.height)<.01&&Math.abs(p.reach-q.pose.reach)<.01&&(p.reach<.01||Math.abs(((p.heading-q.pose.heading+4)%4))<.01);
   const hold=q.signal&&!run.signal;this.padMat.color.setHex(hold?0xff6560:aligned?0x68f1a7:0xffd356);this.guideLine.material.color.copy(this.padMat.color);
   this.markRing.position.set(q.pose.x*W,.036,q.pose.z*W);this.toolMarker.position.copy(this.goalPoint).y+=.05;this.toolMarker.visible=this.course!.id!=='height';
   this.guideLine.visible=this.goalPoint.y>.55;const a=this.guideLine.geometry.getAttribute('position');a.setXYZ(0,this.goalPoint.x,.03,this.goalPoint.z);a.setXYZ(1,this.goalPoint.x,this.goalPoint.y,this.goalPoint.z);a.needsUpdate=true;this.guideLine.geometry.computeBoundingSphere();
   const badge=this.field.querySelector<HTMLElement>('[data-plant-target-badge]');if(badge){badge.textContent=hold?'HOLD':aligned?'ALIGNED':'TARGET '+(run.index+1);badge.dataset.status=hold?'hold':aligned?'aligned':'target';}
   if(this.cargo){this.cargo.visible=run.carrying||q.kind==='pickup';this.cargo.position.copy(run.carrying?point:this.goalPoint);this.cargo.position.y=this.course!.id==='crane'?Math.max(.02,this.cargo.position.y-this.cargoHeight):this.cargo.position.y+.03;}
  }else{if(this.cargo)this.cargo.visible=false;const badge=this.field.querySelector<HTMLElement>('[data-plant-target-badge]');if(badge){badge.textContent='COMPLETE';badge.dataset.status='aligned';}}
  const canvas=this.renderer.domElement;canvas.dataset.toolPosition=point.toArray().map(x=>x.toFixed(3)).join(',');this.cameraPose();this.render();
  const msg=this.field.querySelector('[data-plant-loading]');if(msg)msg.textContent='';
 }
 private render(){if(!this.disposed){this.renderer.render(this.scene,this.camera);this.renderer.domElement.dataset.drawCalls=String(this.renderer.info.render.calls);}}
 destroy(){if(this.disposed)return;this.disposed=true;this.revision++;cancelAnimationFrame(this.anim);this.observer.disconnect();this.scene.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();});if(this.stationFrameOwned)this.stationFrame?.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});this.rig?.dispose();for(const p of this.nativeProps)disposePlantTree(p);for(const g of this.generated)g.dispose();for(const m of this.materials)m.dispose();for(const t of this.textures)t.dispose();this.scene.clear();this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();}
}

import * as T from 'three';
import {batchStaticMeshes} from '../render/scene-performance';
import {NyeFinale,eyeShowColour} from './nye-finale';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {VehicleRig,GROUND_Y} from '../render/vehicle-model';
import {vehicleDef} from '../game/vehicles';
import {TOURING_MODEL_URLS} from '../touring/touring-kit';
import {POD_COUNT,PER_TRUCK,eligible,truckOf,truckIds,nextTruck,variantOf,faultPod,FAULT_POD,type NyeVariant,type NyeState} from './nye-state';
export type NyeView='wheel'|'pod'|'truck';
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const mat=(color:number,metalness=.1,roughness=.6)=>new T.MeshStandardMaterial({color,metalness,roughness});
const box=(g:T.Group,m:T.Material,w:number,h:number,d:number,x=0,y=0,z=0)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);g.add(o);return o;};
const rod=(g:T.Group,m:T.Material,a:T.Vector3,b:T.Vector3,r=.05)=>{const d=b.clone().sub(a),o=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),10),m);o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());g.add(o);return o;};
const ring=(g:T.Group,m:T.Material,r:number,t:number,x:number,y:number,z:number)=>{const o=new T.Mesh(new T.TorusGeometry(r,t,8,96),m);o.position.set(x,y,z);g.add(o);return o;};
export class NyeScene {
 readonly world=new T.Scene();private renderer:T.WebGLRenderer;private camera=new T.PerspectiveCamera(43,1,.1,180);private controls:OrbitControls;
 private overview=new T.Group();private dayScenery=new T.Group();private finale:NyeFinale;private showAge=0;private showStart=0;private cameraPull?:{at:number;from:T.Vector3;target:T.Vector3;to:T.Vector3;focus:T.Vector3};private podBay=new T.Group();private truckBay=new T.Group();private pods:T.MeshStandardMaterial[]=[];private podLamps:T.Group[]=[];
 private wheel=new T.Group();private truck:VehicleRig;private dollyBase=new T.Group();private activeDolly=new T.Group();private truckDollies:T.Group[]=[];
 private observer:ResizeObserver;private raf=0;private active=true;private dirty=true;private last=performance.now();private live=false;private fault:number|null=null;private variant:NyeVariant='classic';private spareTruck=new T.Group();private sparePod=new T.Group();
 private day=new T.Color(0x8aa5c1);private night=new T.Color(0x061324);private sun:T.DirectionalLight;private hemisphere:T.HemisphereLight;
 private resources=new Set<T.BufferGeometry>();private materials=new Set<T.Material>();private textures=new Set<T.Texture>();
 private reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;private sky=new T.Group();
 private showTick=0;private marker:T.Mesh;private skylineLights=new T.Group();private rimLights=new T.Group();private waterGlow:T.Group=new T.Group();private frameMaterial=mat(0xe5e8eb,.5,.3);private trim=mat(0x253e50,.2,.5);
 constructor(private host:HTMLElement){
  this.renderer=new T.WebGLRenderer({antialias:!matchMedia('(max-width:760px)').matches,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.25));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.12;this.renderer.domElement.setAttribute('aria-label','3D London Eye inspired event crew simulation');host.prepend(this.renderer.domElement);
  this.world.background=this.day.clone();this.hemisphere=new T.HemisphereLight(0xe1edff,0x34435a,2);this.sun=new T.DirectionalLight(0xffe8bd,3);this.sun.position.set(-18,25,24);this.world.add(this.hemisphere,this.sun,this.overview,this.podBay,this.truckBay);
  this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.enableDamping=true;this.controls.maxPolarAngle=Math.PI*.49;this.controls.minDistance=3;this.controls.maxDistance=85;this.controls.addEventListener('change',()=>this.dirty=true);this.controls.addEventListener('start',()=>{this.cameraPull=undefined;});
  this.buildOverview();this.finale=new NyeFinale(matchMedia('(max-width:760px)').matches);this.overview.add(this.finale.group);batchStaticMeshes(this.dayScenery);batchStaticMeshes(this.overview);batchStaticMeshes(this.wheel);batchStaticMeshes(this.skylineLights);batchStaticMeshes(this.rimLights);batchStaticMeshes(this.waterGlow);this.buildPodBay();this.buildDolly();this.activeDolly.add(this.dollyBase.clone(true));this.podBay.add(this.activeDolly);
  this.truck=new VehicleRig(vehicleDef('rigid18'),{primary:'#efc638',stripe:'#142138'});this.truck.root.scale.setScalar(.66);this.truck.root.position.set(-2,-GROUND_Y*.66,0);this.truck.setCameraSide(1);this.truck.setDoorOpenness(1,true);this.truck.setTailLiftTarget(-.86,true);this.truckBay.add(this.truck.root);void this.truck.loadFleetModel().then(()=>{if(this.active){this.host.dataset.truck=this.truck.getFleetState().status;this.dirty=true;}}).catch(()=>{});
  box(this.truckBay,mat(0x3c4755),20,.18,26,0,-.1,3);box(this.truckBay,mat(0x344659),19,4,.3,0,2,-8);
  for(let i=0;i<PER_TRUCK;i++){const d=this.dollyBase.clone(true);d.position.set(1.25+(i%2)*2.5,.04,1.3+Math.floor(i/2)*2.5);d.scale.setScalar(1.12);this.truck.root.add(d);this.truckDollies.push(d);}
  const spare=new T.Group(),caseBlack=mat(0x243044,.35,.45),caseTrim=mat(0xb0bec8,.62,.33);
  box(spare,caseBlack,.72,.46,.52,0,.25,0);for(const y of [.06,.46])for(const z of [-.25,.25])box(spare,caseTrim,.75,.045,.045,0,y,z);
  for(const x of [-.355,.355])for(const z of [-.25,.25])box(spare,caseTrim,.045,.46,.045,x,.25,z);
  const cv=document.createElement('canvas');cv.width=128;cv.height=64;const ctx=cv.getContext('2d')!;ctx.fillStyle='#efc638';ctx.fillRect(0,0,128,64);ctx.fillStyle='#17253b';ctx.font='bold 34px system-ui';ctx.textAlign='center';ctx.fillText('C16',64,43);
  const spareLabel=new T.Mesh(new T.PlaneGeometry(.30,.15),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv)}));spareLabel.position.set(0,.27,.266);spare.add(spareLabel);
  this.spareTruck.add(spare.clone(true));this.spareTruck.position.set(.40,.07,.40);this.spareTruck.scale.setScalar(.75);this.truck.root.add(this.spareTruck);
  this.sparePod.add(spare.clone(true));this.sparePod.position.set(-2,.16,-1.4);this.podBay.add(this.sparePod);this.spareTruck.visible=this.sparePod.visible=false;
  this.marker=new T.Mesh(new T.RingGeometry(.7,.94,32),new T.MeshBasicMaterial({color:0xffcb59,transparent:true,opacity:.95,side:T.DoubleSide}));this.marker.rotation.x=-Math.PI/2;this.marker.position.set(1.25,.28,0);this.podBay.add(this.marker);
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host);this.resize();this.focus('wheel');this.collect(this.world);this.collect(this.dollyBase);
  void new GLTFLoader().loadAsync(TOURING_MODEL_URLS['v3-light-outdoor-longthrow']).then(({scene})=>{
   if(!this.active){this.collect(scene);this.free();return;}const b=new T.Box3().setFromObject(scene);const size=b.getSize(v()),c=b.getCenter(v());const k=.76/Math.max(size.x,size.y,size.z);
   scene.scale.setScalar(k);scene.position.set(-c.x*k,.19-b.min.y*k,-c.z*k);
   for(const base of [this.activeDolly,...this.truckDollies]){const prior=base.getObjectByName('fixture-fallback');if(prior)prior.visible=false;base.add(scene.clone(true));}
   this.collect(scene);this.host.dataset.fixture='glb';this.dirty=true;
  }).catch(()=>{this.host.dataset.fixture='procedural';});
  this.raf=requestAnimationFrame(()=>this.loop());
 }
 private capsule(g:T.Group,sc:number,glass:T.MeshStandardMaterial,detail:boolean){
  const shell=new T.Mesh(new T.SphereGeometry(1,detail?40:20,detail?24:12),glass);shell.scale.set(1.58*sc,.89*sc,.78*sc);g.add(shell);
  box(g,this.trim,2.45*sc,.09*sc,1.15*sc,0,-.57*sc,0);
  for(const z of [-.52,.52]){const rail=ring(g,this.frameMaterial,1,.033,0,0,z*sc);rail.scale.set(1.36*sc,.73*sc,sc);}
  if(detail){ const plinth=box(g,this.frameMaterial,2.48*sc,.055*sc,1.20*sc,0,-.51*sc,0);plinth.material=this.frameMaterial;for(const x of [-.85,0,.85])rod(g,this.frameMaterial,v(x*sc,-.58*sc,.57*sc),v(x*sc,.65*sc,.57*sc),.024*sc);box(g,this.frameMaterial,1.2*sc,.055*sc,.5*sc,0,-.22*sc,-.3*sc);}
 }
 private buildOverview(){
  const g=this.dayScenery,metal=this.frameMaterial,ground=mat(0x767f89),bank=mat(0x394659),water=mat(0x214a6f,.31,.35);
  this.overview.add(g);box(g,ground,76,.25,14,0,-.18,5);box(g,water,100,.15,31,0,-.24,27);box(g,bank,100,.38,12,0,-.15,49);
  const windows=mat(0x1f354e,.13,.5),windowGlow=new T.MeshBasicMaterial({color:0xffc781});for(let i=0;i<23;i++){const h=2+(i*13%8);box(g,mat(i%2?0x727d87:0x9b948b),2.6,h,3,(i-11)*3.25,h/2,-9);for(let j=0;j<Math.floor(h/1.5);j++){box(g,windows,2,.14,.05,(i-11)*3.25,j*1.25+.7,-7.46);for(let k=0;k<3;k++)if((i*7+j*3+k)%4!==0)box(this.skylineLights,windowGlow,.32,.09,.025,(i-11)*3.25-.67+k*.67,j*1.25+.7,-7.42);}}
  // Architectural silhouettes and fascia details to give the river view its own identity.
  const stone=mat(0xa49a82,.04,.83),roof=mat(0x39454b,.23,.64),gold=mat(0xb08a43,.56,.4);
  const distant=new T.Group();distant.position.set(-20,0,-10.8);g.add(distant);
  box(distant,stone,13,3.6,3.1,0,1.8,0);box(distant,roof,13.4,.35,3.4,0,3.75,0);
  for(let j=0;j<12;j++){const x=-6+j*1.08;box(distant,stone,.29,4,.36,x,2,1.57);box(distant,windows,.55,.91,.045,x+.33,2.5,1.79);box(distant,windows,.5,.7,.045,x+.33,1.14,1.79);}
  for(const x of [-5.8,5.8]){box(distant,stone,1.1,5.2,1.25,x,2.6,0);let peak=new T.Mesh(new T.ConeGeometry(.78,1.4,4),roof);peak.rotation.y=Math.PI/4;peak.position.set(x,5.9,0);distant.add(peak);}
  const clock=new T.Group();clock.position.set(-6.6,0,0);distant.add(clock);box(clock,stone,1.65,8.8,1.65,0,4.4,0);box(clock,gold,1.78,.16,1.78,0,7.25,0);box(clock,roof,1.87,.23,1.87,0,8.85,0);const clockRoof=new T.Mesh(new T.ConeGeometry(1.15,2.5,4),roof);clockRoof.rotation.y=Math.PI/4;clockRoof.position.set(0,10.05,0);clock.add(clockRoof);rod(clock,gold,v(0,11.2,0),v(0,11.95,0),.055);
  const face=new T.Mesh(new T.CircleGeometry(.52,40),mat(0xffefd0,.05,.45));face.position.set(0,7.8,.84);clock.add(face);const outline=ring(clock,gold,.53,.045,0,7.8,.85);outline.rotation.z=0;rod(clock,roof,v(0,7.8,.90),v(0,8.23,.90),.025);rod(clock,roof,v(0,7.8,.90),v(-.25,7.7,.90),.026);
  for(let j=0;j<11;j++){box(clock,windows,.24,.48,.045,j%2?-.43:.43,.52+j*.49,.856);}
  // Broad decorative water highlights, not a map of real event placement.
  for(let i=0;i<36;i++){const m=new T.MeshBasicMaterial({color:i%3===0?0xeabefa:i%3===1?0x719af9:0x74d5ed,transparent:true,opacity:.2,depthWrite:false});box(this.waterGlow,m,.45+(i%5)*.15,.009,1.4+(i%4)*.38,(i%12-5.5)*1.8,-.151,17+Math.floor(i/12)*3.2);}this.waterGlow.visible=false;g.add(this.waterGlow);this.skylineLights.visible=false;g.add(this.skylineLights);
  const r=13.4,cy=15.6;this.overview.add(this.wheel);for(const z of [-.36,.36])ring(this.wheel,metal,r,.13,0,cy,z);
  const lights=new T.InstancedMesh(new T.SphereGeometry(.078,7,5),new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),128),dummy=new T.Object3D();
  for(let i=0;i<128;i++){const a=i/128*Math.PI*2;dummy.position.set(Math.sin(a)*r,cy-Math.cos(a)*r,.48);dummy.updateMatrix();lights.setMatrixAt(i,dummy.matrix);lights.setColorAt(i,new T.Color().setHSL(.54+.08*Math.sin(a*3),.75,.62));}
  this.rimLights.add(lights);this.rimLights.visible=false;this.overview.add(this.rimLights);
  const spokeVertices:number[]=[];
  for(let i=0;i<POD_COUNT;i++){const a=i/POD_COUNT*2*Math.PI,x=Math.sin(a)*r,y=cy-Math.cos(a)*r,pn=new T.Group();pn.position.set(x,y,0);const glass=new T.MeshStandardMaterial({color:0xb8d9ea,metalness:.12,roughness:.22,transparent:true,opacity:.73,depthWrite:false,emissive:0x0a1b30,emissiveIntensity:.2});this.pods.push(glass);this.capsule(pn,.78,glass,false);this.wheel.add(pn);
   const lamp=new T.Group();box(lamp,new T.MeshBasicMaterial({color:0xe3f4ff}),.8,.12,.1,0,-.2,.56);lamp.visible=false;pn.add(lamp);this.podLamps.push(lamp);
   for(const z of [-.36,.36])spokeVertices.push(0,cy,z,x,y,z);spokeVertices.push(x,y,-.36,x,y,.36);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(spokeVertices,3));const lines=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xc2cbd1}));this.wheel.add(lines);this.resources.add(geo);this.materials.add(lines.material as T.Material);
  ring(this.overview,metal,.65,.23,0,cy,0);for(const x of [-4.7,4.7])rod(this.overview,metal,v(x,0,-4.8),v(0,cy,-.5),.23);rod(this.overview,metal,v(-5,0,-4.8),v(5,0,-4.8),.16);box(this.overview,mat(0x52677b),9,.35,3.2,0,.15,1.6);
  for(let i=0;i<10;i++){const x=-26+i*5.3;rod(g,this.trim,v(x,0,11.4),v(x,2,11.4),.035);box(g,mat(0xffe6ad),.22,.12,.25,x,2.04,11.4);}
  const stars=new Float32Array(240*3);for(let i=0;i<240;i++){stars[i*3]=(Math.sin(i*23.9)*.5)*140;stars[i*3+1]=10+(Math.abs(Math.sin(i*4.83))*50);stars[i*3+2]=-45-Math.abs(Math.cos(i*4.22))*35;}const sg=new T.BufferGeometry();sg.setAttribute('position',new T.BufferAttribute(stars,3));const star=new T.Points(sg,new T.PointsMaterial({color:0xddeaff,size:.09}));this.resources.add(sg);this.materials.add(star.material as T.Material);this.sky.add(star);this.sky.visible=false;this.overview.add(this.sky);
 }
 private buildPodBay(){
  const g=this.podBay;box(g,mat(0x697780),15,.22,9,0,-.12,0);box(g,mat(0x344a62),15,3,.15,0,1.5,-4.3);for(let i=0;i<7;i++)box(g,mat(0x607286,.35,.45),.09,3,.11,-6+i*2,1.5,-4.16);box(g,mat(0xd4c59e),14,.10,.1,0,2.65,-4.09);
  const capsule=new T.Group();capsule.position.set(1.7,1.2,0);this.capsule(capsule,1.75,new T.MeshStandardMaterial({color:0x94cbe0,transparent:true,opacity:.33,metalness:.22,roughness:.22,depthWrite:false}),true);g.add(capsule);
  box(g,mat(0x8d9aaa,.4,.42),2.8,.2,1.9,-2,.19,0);box(g,mat(0xc4d0d7,.4,.6),2.15,.2,1.9,-.1,.19,0);
  for(const z of [-1.22,1.22]){for(const x of [-4,-2.5,-1])rod(g,this.frameMaterial,v(x,0,z),v(x,.76,z),.043);rod(g,this.frameMaterial,v(-4,.76,z),v(-1,.76,z),.045);}
  for(let i=0;i<8;i++)box(g,mat(0xf2c950),.09,.015,.75,-4.5+i*.61,.01,0);
 }
 private buildDolly(){
  const g=this.dollyBase,frame=mat(0x262d35,.38,.34),rubber=mat(0x171a1e,.05,.88),silver=mat(0xb4c3d0,.75,.31);box(g,frame,1.24,.12,.84,0,.16,0);
  for(const x of [-.51,.51])for(const z of [-.31,.31]){const w=new T.Mesh(new T.CylinderGeometry(.075,.075,.055,12),rubber);w.rotation.z=Math.PI/2;w.position.set(x,.075,z);g.add(w);box(g,silver,.12,.09,.09,x,.13,z);}
  for(const z of [-.35,.35])rod(g,silver,v(-.55,.2,z),v(-.55,.94,z),.025);rod(g,silver,v(-.55,.94,-.35),v(-.55,.94,.35),.025);
  const fallback=new T.Group();fallback.name='fixture-fallback';box(fallback,frame,.64,.13,.48,0,.28,0);box(fallback,frame,.08,.49,.12,-.34,.56,0);box(fallback,frame,.08,.49,.12,.34,.56,0);const head=new T.Mesh(new T.CylinderGeometry(.23,.27,.48,20),frame);head.rotation.z=Math.PI/2;head.position.set(0,.63,0);fallback.add(head);g.add(fallback);
 }
 focus(view:NyeView){this.cameraPull=undefined;this.host.dataset.view=view;this.overview.visible=view==='wheel';this.podBay.visible=view==='pod';this.truckBay.visible=view==='truck';const target=view==='wheel'?v(0,13.5,0):view==='pod'?v(-.1,1,0):v(0,2,2.7);this.controls.target.copy(target);const wide=this.host.clientWidth/Math.max(1,this.host.clientHeight);const look=view==='wheel'?v(16,5,wide<1.1?54:43):view==='pod'?v(2.4,3.6,wide<1?12:10):v(8,7,11);this.camera.position.copy(target).add(look);this.controls.update();if(view==='wheel'&&this.live){
  const focus=v(-6,16,1),to=focus.clone().add(v(7,9,wide<1.1?76:66));
  if(this.reduced){this.controls.target.copy(focus);this.camera.position.copy(to);this.controls.update();}
  else{this.cameraPull={at:performance.now(),from:this.camera.position.clone(),target:this.controls.target.clone(),to,focus};}
 }this.dirty=true;}
 private resize(){const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);this.dirty=true;}
 sync(s:NyeState){const show=s.phase==='show',changed=show!==this.live||this.variant!==variantOf(s);this.variant=variantOf(s);this.fault=faultPod(s);this.live=show;this.dayScenery.visible=!show;this.finale.group.visible=show;this.waterGlow.visible=false;this.sky.visible=show;this.skylineLights.visible=false;this.rimLights.visible=false;this.showTick=0;if(changed){this.showStart=performance.now();this.showAge=0;}if(!show)this.cameraPull=undefined;this.world.background=(show?this.night:this.day).clone();this.hemisphere.intensity=show?.85:2;this.sun.intensity=show?.42:3;this.pods.forEach((m,id)=>{const loaded=s.stock[id]==='pod'&&id!==this.fault;m.color.setHex(show?0x294b68:0xb8d9ea);m.emissive.setHex(show&&loaded?0x9a59ff:loaded?0x356277:0x091d32);m.emissiveIntensity=show?1.0:loaded?.6:.15;this.podLamps[id].visible=show&&loaded;});
 const ids=eligible(s),truck=s.phase==='dispatch'?nextTruck(s):ids.length?truckOf(ids[0],this.variant):0,members=truckIds(truck,this.variant);this.truckDollies.forEach((g,i)=>{const id=members[i];g.visible=s.stock[id]==='truck'||s.stock[id]==='packed';});this.truck.root.position.z=0;this.truck.root.visible=s.phase!=='complete';this.truck.setDoorOpenness(s.phase==='complete'?0:1,true);
 this.spareTruck.visible=this.variant==='midnight-recovery'&&s.phase!=='complete'&&truck===truckOf(FAULT_POD,this.variant)&&(s.spare==='truck'||s.spare==='returned');this.sparePod.visible=this.variant==='midnight-recovery'&&(s.spare==='staged'||s.spare==='used');this.host.dataset.failedPod=this.fault===null?'':String(this.fault+1);
 this.activeDolly.position.set(s.phase==='strike'?1.2:-4.1,.24,0);this.activeDolly.visible=s.phase==='pods'||s.phase==='strike';this.marker.visible=this.activeDolly.visible;this.host.dataset.pods=String(s.stock.filter(p=>p==='pod').length);this.dirty=true;}
 async roll(progress:number,reverse:boolean){if(!this.active)return;this.focus('pod');const end=reverse?1.2-5.3*progress:-4.1+5.3*progress,start=this.activeDolly.position.x,began=performance.now();if(this.reduced){this.activeDolly.position.x=end;this.dirty=true;return;}await new Promise<void>(resolve=>{const tick=()=>{if(!this.active){resolve();return;}const f=Math.min(1,(performance.now()-began)/290);this.activeDolly.position.x=start+(end-start)*f;this.dirty=true;if(f<1)requestAnimationFrame(tick);else resolve();};tick();});}
 async sendTruck(){this.focus('truck');this.truck.setDoorOpenness(0,true);this.truck.setTailLiftTarget(0,true);if(this.reduced){this.truck.root.position.z=-10;this.dirty=true;return;}this.truck.setDriving(true);const start=performance.now();await new Promise<void>(resolve=>{const tick=()=>{if(!this.active){resolve();return;}const f=Math.min(1,(performance.now()-start)/850);this.truck.root.position.z=-12*f;this.dirty=true;if(f<1)requestAnimationFrame(tick);else{this.truck.setDriving(false);resolve();}};tick();});}
 private loop(){
  if(!this.active)return;this.raf=requestAnimationFrame(()=>this.loop());const t=performance.now();if(document.hidden||t-this.last<45)return;const dt=Math.min(.05,(t-this.last)/1000);this.last=t;
  if(this.cameraPull){const m=this.cameraPull,u=Math.min(1,(t-m.at)/2200),e=u*u*(3-2*u);this.camera.position.lerpVectors(m.from,m.to,e);this.controls.target.lerpVectors(m.target,m.focus,e);if(u===1)this.cameraPull=undefined;this.dirty=true;}
  this.controls.update();
  if(this.live&&this.overview.visible&&(!this.showTick||!this.reduced&&t-this.showTick>50)){this.showTick=t;this.showAge=this.reduced?5.45:Math.max(0,(t-this.showStart)/1000);
   this.pods.forEach((m,i)=>{if(i===this.fault){m.emissive.setHex(0x050910);m.color.setHex(0x142030);m.emissiveIntensity=.05;this.podLamps[i].visible=false;return;}this.podLamps[i].visible=true;eyeShowColour(this.showAge,i/32,m.emissive);m.color.copy(m.emissive).multiplyScalar(.34);m.emissiveIntensity=.90+.35*Math.sin(this.showAge*2.4+i*.26)**2;const lamp=this.podLamps[i].children[0] as T.Mesh<T.BoxGeometry,T.MeshBasicMaterial>;lamp.material.color.copy(m.emissive);lamp.material.toneMapped=false;});this.finale.update(this.showAge,this.fault);this.dirty=true;
  }
  this.truck.update(dt);if(this.dirty){this.renderer.render(this.world,this.camera);this.dirty=false;this.host.dataset.renderedShow=String(this.live);}
 }
 private collect(root:T.Object3D){root.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.LineSegments||o instanceof T.Points){this.resources.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){this.materials.add(m);for(const value of Object.values(m))if(value instanceof T.Texture)this.textures.add(value);}}});}
 private free(){for(const g of this.resources)g.dispose();for(const m of this.materials)m.dispose();for(const t of this.textures)t.dispose();}
 destroy(){this.active=false;cancelAnimationFrame(this.raf);this.observer.disconnect();this.controls.dispose();this.truck.dispose();this.free();this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();}
}

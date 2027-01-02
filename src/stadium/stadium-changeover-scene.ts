import {siteLit} from '../render/day-look/site-lit';
import * as T from 'three';
import {keepPicture} from '../render/keep-picture';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {buildStadiumBowl} from './stadium-bowl';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {pitchInventory,STADIUM_STOCK,type StadiumState,type Location,type StockId} from './stadium-changeover-state';
import {frameTo,watchView} from '../venues/clear-view';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const IDs=['seating-grandstand-tier-low','seating-grandstand-tier-middle','seating-grandstand-tier-high','seating-grandstand-tip-up-seat','seating-grandstand-seat-stillage','seating-grandstand-tier-pack','festival-standard-2m','festival-ledger-2m','festival-stillage','festival-deck-2x2','festival-line-array','festival-led-outdoor','flooring-pedestrian-sheet','flooring-pedestrian-pallet-loaded','flooring-pallet-empty'] as const;
type AssetId=typeof IDs[number];
/** Compact original stadium-inspired scene with clear direct stock representations.
 * Models reused from LOAD OUT; no surveyed stadium layout or construction method. */
export class StadiumChangeoverScene{
 private renderer:T.WebGLRenderer;private scene=new T.Scene();private camera=new T.PerspectiveCamera(38,1,.5,300);private orbit:OrbitControls;private resize:{disconnect():void};private resizeFrame=0;private viewWidth=0;private viewHeight=0;private raf=0;private dead=false;private dirty=true;private models=new Map<string,T.Group>();private tokens=new Map<StockId,{group:T.Group;variants:Map<Location,T.Group>;target:T.Vector3}>();private ground=new T.Group();private field=new T.Group();private loader=new GLTFLoader();private reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;private last=0;private state?:StadiumState;private isReady=false;private pitch=new T.Group();private terram?:T.Group;private whiteFloor?:T.Group;private fork?:T.Group;private pitchCarrier?:T.Group;private forkTarget=V(47,0,8);
 constructor(private host:HTMLElement){
  this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power',preserveDrawingBuffer:true});siteLit(this.renderer,'stadium',{throws:true});keepPicture(this.renderer);this.renderer.setPixelRatio(Math.min(1.4,devicePixelRatio||1));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.12;this.renderer.setClearColor(0x8ba5b2);host.prepend(this.renderer.domElement);this.renderer.domElement.setAttribute('aria-label','Original 3D stadium conversion illustration');this.scene.background=new T.Color(0x92aab5);this.scene.fog=new T.Fog(0x92aab5,115,230);
  const hemi=new T.HemisphereLight(0xf2faff,0x586354,2.15),sun=new T.DirectionalLight(0xffe8d3,2.7);sun.position.set(-35,60,28);this.scene.add(hemi,sun,this.ground,this.field,this.pitch);
  this.orbit=new OrbitControls(this.camera,this.renderer.domElement);this.orbit.enableDamping=false;this.orbit.minDistance=18;this.orbit.maxDistance=210;this.orbit.maxPolarAngle=1.54;this.orbit.addEventListener('change',()=>{this.dirty=true;});this.resize=watchView(host,()=>{if(this.resizeFrame||this.dead)return;this.resizeFrame=requestAnimationFrame(()=>{this.resizeFrame=0;if(!this.dead)this.size();});},()=>{frameTo(this.camera,host,1.15);this.dirty=true;});this.size();this.buildBowl();this.focus('overview');this.tick();
 }
 private size(){const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);if(w===this.viewWidth&&h===this.viewHeight)return;this.viewWidth=w;this.viewHeight=h;frameTo(this.camera,this.host,1.15);this.renderer.setSize(w,h,false);this.dirty=true;}
 private box(group:T.Group,x:number,y:number,z:number,sx:number,sy:number,sz:number,color:number,angle=0){const m=new T.Mesh(new T.BoxGeometry(sx,sy,sz),new T.MeshStandardMaterial({color,roughness:.85}));m.position.set(x,y,z);m.rotation.y=angle;group.add(m);return m;}
 private lines(g:T.Group,pts:number[],color:number){const l=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pts,3)),new T.LineBasicMaterial({color}));g.add(l);}
 private buildBowl(){buildStadiumBowl(this.ground);}

 async prepare(){
  await Promise.all([...IDs.map(async id=>{const url=FESTIVAL_MODEL_URLS[id];if(!url)throw new Error('Unregistered stadium model '+id);const root=(await this.loader.loadAsync(url)).scene;if(this.dead){this.dispose(root);return;}this.models.set(id,root);}),this.loader.loadAsync(PUBLIC_BASE_URL+'assets/models/vehicles/rigid18.glb').then(gl=>{if(this.dead){this.dispose(gl.scene);return;}this.models.set('truck',gl.scene);}),this.loader.loadAsync(PUBLIC_BASE_URL+'assets/models/forklifts/counterbalance.glb').then(gl=>{if(this.dead){this.dispose(gl.scene);return;}this.models.set('forklift',gl.scene);})]);
  if(this.dead)return false;
  for(let i=0;i<2;i++){const truck=this.fit(this.clone('truck'),3,3.7,9);truck.position.set(49,0,-13-i*10);truck.rotation.y=0;this.ground.add(truck);}
  this.buildProtection();this.isReady=true;const initial=this.state;this.state=undefined;if(initial)this.sync(initial,true);return true;
 }
 private clone(id:AssetId|'truck'|'forklift'){const o=this.models.get(id);if(!o)throw new Error('Missing stadium kit '+id);return o.clone(true);}
 private fit(o:T.Group,w:number,h:number,d:number){const box=new T.Box3().setFromObject(o),size=box.getSize(V()),c=box.getCenter(V());const wrapper=new T.Group();o.position.sub(V(c.x,box.min.y,c.z));wrapper.add(o);wrapper.scale.setScalar(Math.min(w/Math.max(.001,size.x),h/Math.max(.001,size.y),d/Math.max(.001,size.z)));return wrapper;}
 private prop(g:T.Group,id:AssetId,x:number,y:number,z:number,scale=1,rot=0){const o=this.clone(id);const box=new T.Box3().setFromObject(o),center=box.getCenter(V());o.position.sub(V(center.x,box.min.y,center.z));const w=new T.Group();w.add(o);w.scale.setScalar(scale);w.position.set(x,y,z);w.rotation.y=rot;g.add(w);return w;}
 private instances(g:T.Group,id:AssetId,positions:T.Vector3[],scale=1){const source=this.clone(id);source.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(source),center=bounds.getCenter(V()),offset=new T.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z),m=new T.Matrix4(),q=new T.Quaternion(),sc=V(scale,scale,scale);source.traverse(o=>{if(!(o instanceof T.Mesh))return;const batch=new T.InstancedMesh(o.geometry,o.material,positions.length);positions.forEach((p,i)=>{m.compose(p,q,sc).multiply(offset).multiply(o.matrixWorld);batch.setMatrixAt(i,m);});batch.computeBoundingSphere();g.add(batch);});}
 private buildProtection(){
  this.terram=new T.Group();this.terram.name='terram-underlay';this.box(this.terram,0,.193,0,54,.04,31,0x666b64);
  for(let x=-24;x<27;x+=6)this.box(this.terram,x,.218,0,.06,.012,30.8,0x454b4a);
  this.whiteFloor=new T.Group();this.whiteFloor.name='white-pitch-flooring';
  const model=this.clone('flooring-pedestrian-sheet');model.updateMatrixWorld(true);const b=new T.Box3().setFromObject(model),size=b.getSize(V()),center=b.getCenter(V()),offset=new T.Matrix4().makeTranslation(-center.x,-b.min.y,-center.z);
  const cols=24,rows=18,sx=54/cols,sz=31/rows,matrix=new T.Matrix4(),q=new T.Quaternion(),scale=V(sx/Math.max(.001,size.x),.075/Math.max(.001,size.y),sz/Math.max(.001,size.z));
  model.traverse(o=>{if(!(o instanceof T.Mesh))return;const batch=new T.InstancedMesh(o.geometry,o.material,cols*rows);for(let z=0;z<rows;z++)for(let x=0;x<cols;x++){matrix.compose(V(-27+sx*(x+.5),.215,-15.5+sz*(z+.5)),q,scale).multiply(offset).multiply(o.matrixWorld);batch.setMatrixAt(z*cols+x,matrix);}batch.computeBoundingSphere();this.whiteFloor!.add(batch);});
  const carrier=new T.Group(),floor=this.prop(carrier,'flooring-pedestrian-pallet-loaded',0,0,0,1.7),empty=this.prop(carrier,'flooring-pallet-empty',0,0,0,1.7);
  floor.name='floor-loaded';empty.name='carrier-empty';
  const roll=new T.Group(),axis=new T.Mesh(new T.CylinderGeometry(.40,.40,2.8,20),new T.MeshStandardMaterial({color:0x666b64,roughness:.9}));axis.rotation.z=Math.PI/2;axis.position.y=.55;roll.add(axis);roll.name='terram-packed';carrier.add(roll);
  this.pitchCarrier=carrier;this.fork=this.fit(this.clone('forklift'),1.45,2.2,3.1);this.fork.rotation.y=-Math.PI/2;this.fork.position.copy(this.forkTarget);
  this.pitch.add(this.terram,this.whiteFloor,this.pitchCarrier,this.fork);
 }
 private syncProtection(s:StadiumState,instant:boolean){
  const inventory=pitchInventory(s.pitchCursor),n=s.pitchCursor>=10?s.pitchCursor-10:s.pitchCursor,returnedTerram=s.pitchCursor===10||s.pitchCursor===20;
  if(this.terram)this.terram.visible=inventory.underlayLaid;if(this.whiteFloor)this.whiteFloor.visible=inventory.whiteLaid;
  this.forkTarget.set(inventory.carrier==='pitch'?30:48,0,inventory.carrier==='pitch'?14:8);
  if(this.fork&&(instant||this.reduced))this.fork.position.copy(this.forkTarget);
  if(this.pitchCarrier){this.pitchCarrier.position.copy(this.fork?.position??this.forkTarget).add(V(-2.5,0,0));this.pitchCarrier.getObjectByName('floor-loaded')!.visible=!returnedTerram&&(n===4||n===7||n===8||n===0);this.pitchCarrier.getObjectByName('carrier-empty')!.visible=n===2||n===3||n===5||n===6;this.pitchCarrier.getObjectByName('terram-packed')!.visible=n===1||n===9||returnedTerram;}
 }
 private model(id:StockId,loc:Location){
  const s=STADIUM_STOCK.find(k=>k.id===id)!,g=new T.Group();g.name=id+'-'+loc;
  if(s.kind==='seat'){
   if(loc==='store'){this.prop(g,'seating-grandstand-seat-stillage',-1.4,0,0,1);this.prop(g,'seating-grandstand-tier-pack',1.65,0,0,.75,Math.PI/2);return g;}
   const positions:T.Vector3[]=[];for(const [j,tier] of (['seating-grandstand-tier-low','seating-grandstand-tier-middle','seating-grandstand-tier-high'] as const).entries()){
    this.prop(g,tier,0,0,-j*1.28,1.9);
    for(let k=0;k<8;k++)positions.push(V((k-3.5)*1.25,.5+j*.63,-j*1.28));
   }this.instances(g,'seating-grandstand-tip-up-seat',positions,1.45);
  }else if(s.kind==='rig'){
   if(loc==='store'){this.prop(g,'festival-stillage',0,0,0,1.3);return g;}
   for(const x of [-1.4,1.4])for(const z of [-.7,.7])this.prop(g,'festival-standard-2m',x,0,z,1.4);
   for(let row=0;row<2;row++){this.prop(g,'festival-ledger-2m',0,.7+row*1.5,-.7,1.4);this.prop(g,'festival-ledger-2m',0,.7+row*1.5,.7,1.4);}
  }else if(loc==='truck'){
   this.box(g,0,.55,0,2.9,1.1,1.75,s.kind==='dirt'?0x9d6949:s.kind==='football'?0x377034:0x31383d);
   this.box(g,0,1.13,0,2.95,.10,1.78,0xb6c2c7);
   this.box(g,0,.55,.90,.75,.33,.025,0xf4d364);
  }else if(s.kind==='football'){
   this.box(g,0,.075,0,53,.10,30,0x377344);for(let x=-23;x<=23;x+=6)this.box(g,x,.13,0,2.9,.008,30,0x427c4b);
   const p:number[]=[];const line=(a:number,b:number,c:number,d:number)=>{p.push(a,.16,b,c,.16,d);};line(-26,-14,26,-14);line(26,-14,26,14);line(26,14,-26,14);line(-26,14,-26,-14);line(0,-14,0,14);
   for(const x of [-26,26]){const sign=x<0?1:-1;line(x,-7,x+8*sign,-7);line(x+8*sign,-7,x+8*sign,7);line(x+8*sign,7,x,7);for(const z of [-2.15,2.15]){this.box(g,x,1.05,z,.075,2.1,.075,0xe6ebeb);this.box(g,x-sign*1.2,1.05,z,.065,2.1,.065,0xcdd9dd);this.box(g,x-sign*.6,2.1,z,1.2,.06,.06,0xe6ebeb);}this.box(g,x,2.1,0,.075,.075,4.3,0xe6ebeb);this.box(g,x-sign*1.2,2.1,0,.065,.065,4.3,0xcdd9dd);}
   for(let k=0;k<64;k++){const a=k/64*Math.PI*2,b=(k+1)/64*Math.PI*2;line(Math.cos(a)*4,Math.sin(a)*4,Math.cos(b)*4,Math.sin(b)*4);}this.lines(g,p,0xf5ebdf);
  }else if(s.kind==='stage'){
   this.box(g,0,.72,0,19,1.35,9,0x24262b);this.box(g,0,7,0,20,.40,9.6,0x333a43);this.box(g,0,3.65,-4.35,18,4.8,.13,0x151a20);for(const x of [-9.3,9.3])for(const z of [-4.3,4.3]){for(const dx of [-.20,.20])for(const dz of [-.20,.20])this.box(g,x+dx,3.65,z+dz,.09,6.7,.09,0xc1c9cd);for(let y=1;y<7;y+=.72)this.box(g,x,y,z,.48,.055,.48,0xa2b1ba);for(const side of [-1,1]){for(let y=1.4;y<6.9;y+=.8){const brace=this.box(g,x, y,z+side*.2,.05,.88,.05,0xb7c3c9);brace.rotation.z=(Math.round(y*10)%2?1:-1)*.48;}}}for(const z of [-4.35,4.35]){for(const y of [6.48,6.82])this.box(g,0,y,z,19,.075,.075,0xc1c9cd);for(let x=-9;x<9;x+=.85){const brace=this.box(g,x,6.65,z,.94,.055,.055,0xa6b2bb);brace.rotation.z=(Math.round(x*10)%2?1:-1)*.39;}}for(const x of [-9,9])this.box(g,x,3.4,-2.3,.12,4.5,3.6,0x1a2026);
   for(const x of [-6,-2,2,6])for(const z of [-2,2])this.prop(g,'festival-deck-2x2',x,1.4,z,2);
  }else if(s.kind==='pa'){
   const speakers:T.Vector3[]=[],led:T.Vector3[]=[];for(const x of [-8,8])for(let y=0;y<6;y++)speakers.push(V(x,1.7+y*.78,0));
   for(let x=-5;x<=5;x++)for(let y=0;y<3;y++)led.push(V(x*1.25,1.7+y*1.25,0));this.instances(g,'festival-line-array',speakers,1.65);this.instances(g,'festival-led-outdoor',led,1.25);
   this.box(g,0,3.55,.19,13.5,3.7,.09,0x292e4c);
  }else if(s.kind==='baseball'){
   const b=this.box(g,0,.08,0,29,.16,29,0xb98151,Math.PI/4);b.name='baseball-infield';this.box(g,0,.18,0,18,.06,18,0x52804b,Math.PI/4);
   for(const [x,z] of [[0,-13],[13,0],[0,13],[-13,0]])this.box(g,x,.23,z,.6,.10,.6,0xf8e9db,Math.PI/4);
   this.box(g,0,.24,0,2,.11,1.6,0xbb996c);
  }else if(s.kind==='dugout'){for(const x of [-22,22]){this.box(g,x,.6,0,6,1.1,2,0x36444a);this.box(g,x,1.3,0,6,.24,2.3,0x9ba9ae);}}
  else if(s.kind==='dirt'){this.box(g,0,.10,0,51,.22,31,0x835736);for(const [x,z] of [[-15,-7],[0,6],[16,-5]]){const hill=new T.Mesh(new T.ConeGeometry(5,2.3,4),new T.MeshStandardMaterial({color:0xb08151,roughness:.97}));hill.position.set(x,1.3,z);hill.rotation.y=Math.PI/4;g.add(hill);}}
  else if(s.kind==='markers')for(let i=0;i<8;i++)this.box(g,-22+i*6.2,.37,11,.46,.73,.47,0xe1b64c);
  return g;
 }
 private pose(id:StockId,loc:Location){const index=STADIUM_STOCK.findIndex(k=>k.id===id);if(loc==='store')return {p:V(46+(index%2)*5.5,0,17+Math.floor(index/2)*5.2),yaw:0};if(loc==='truck')return {p:V(45+(index%3)*3.6,0,-8+Math.floor(index/3)*3.4),yaw:0};
  if(loc==='inner'||loc==='outer'){if(id.startsWith('N'))return {p:V(id==='N1'?-8:8,0,-18),yaw:0};if(id.startsWith('S'))return {p:V(id==='S1'?-8:8,0,18),yaw:Math.PI};if(id.startsWith('W'))return {p:V(loc==='outer'?-35:-26,0,id==='W1'?-7:7),yaw:Math.PI/2};return {p:V(0,0,id==='R1'?-16:16),yaw:0};}
  return {p:id==='C1'?V(0,0,-10):id==='C2'?V(0,0,-9.3):V(),yaw:0};
 }
 sync(s:StadiumState,instant=false){const old=this.state;this.state=s;if(!this.isReady)return;this.syncProtection(s,instant);
  for(const stock of STADIUM_STOCK){const id=stock.id,loc=s.stock[id],pose=this.pose(id,loc);if(loc==='field'&&id!=='F1'&&pitchInventory(s.pitchCursor).whiteLaid)pose.p.y+=.31;let t=this.tokens.get(id);if(!t){const g=new T.Group();g.name='stock-'+id;this.scene.add(g);this.tokens.set(id,t={group:g,variants:new Map(),target:pose.p.clone()});t.group.position.copy(pose.p);}
   if(!t.variants.has(loc)){const variant=this.model(id,loc);t.variants.set(loc,variant);t.group.add(variant);}
   for(const [k,v] of t.variants)v.visible=k===loc&&!(id==='F1'&&loc==='field'&&pitchInventory(s.pitchCursor).underlayLaid);t.target.copy(pose.p);t.group.rotation.y=pose.yaw;if(instant||this.reduced)t.group.position.copy(pose.p);
  }
  if(!old||old.stage!==s.stage||old.mode!==s.mode){this.clearField();if(s.mode==='show'&&s.stage===0){for(let i=0;i<5;i++){const l=new T.PointLight([0xb997ff,0x79dfff,0xffc977][i%3],28,25,1.5);l.position.set(-8+i*4,5,-8);this.field.add(l);}this.box(this.field,0,3.55,-9,12.8,3,.07,0x5268c5);}
   if(s.mode==='show'&&s.stage===3){const lanes=[] as number[];for(let i=0;i<8;i++){const z=-19-i*.65;lanes.push(-22,.16,z,-20,.16,z);}this.lines(this.field,lanes,0xffffff);}
  }this.dirty=true;
 }
 private clearField(){this.dispose(this.field);this.field.clear();}
 focus(mode:'overview'|'plan'|'yard'|'pitch'){this.orbit.target.set(mode==='pitch'?25:mode==='yard'?48:3,mode==='yard'?1:mode==='overview'?2:0,mode==='pitch'?13:mode==='yard'?7:0);if(mode==='plan'){this.camera.position.set(3,160,.05);}else if(mode==='pitch')this.camera.position.set(40,20,30);else if(mode==='yard')this.camera.position.set(73,28,33);else {const aspect=Math.min(1.45,this.camera.aspect);const scale=Math.max(1,1.19/aspect);this.camera.position.set(65*scale,67*scale,91*scale);}this.orbit.update();this.dirty=true;}
 /** The crew's speed, while they have the job. */pace=1;
 private tick=()=>{if(this.dead)return;this.raf=requestAnimationFrame(this.tick);const now=performance.now();if(document.hidden||now-this.last<35)return;this.last=now;const near=1-.84**this.pace;for(const t of this.tokens.values())if(t.group.position.distanceToSquared(t.target)>.005){t.group.position.lerp(t.target,near);this.dirty=true;}if(this.fork&&this.fork.position.distanceToSquared(this.forkTarget)>.005){this.fork.position.lerp(this.forkTarget,near);this.pitchCarrier?.position.copy(this.fork.position).add(V(-2.5,0,0));this.dirty=true;}if(this.dirty){this.renderer.render(this.scene,this.camera);this.dirty=false;}};
 private dispose(root:T.Object3D){const geo=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),textures=new Set<T.Texture>();root.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();if(o instanceof T.Mesh||o instanceof T.LineSegments){geo.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);for(const v of Object.values(m))if(v instanceof T.Texture)textures.add(v);}}});geo.forEach(x=>x.dispose());mats.forEach(x=>x.dispose());textures.forEach(x=>x.dispose());}
 destroy(){this.dead=true;cancelAnimationFrame(this.raf);cancelAnimationFrame(this.resizeFrame);this.resize.disconnect();this.orbit.dispose();for(const model of this.models.values())this.scene.add(model);this.dispose(this.scene);this.models.clear();this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();}
}

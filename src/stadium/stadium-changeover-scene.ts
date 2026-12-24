import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {pitchInventory,STADIUM_STOCK,type StadiumState,type Location,type StockId} from './stadium-changeover-state';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const IDs=['seating-grandstand-tier-low','seating-grandstand-tier-middle','seating-grandstand-tier-high','seating-grandstand-tip-up-seat','seating-grandstand-seat-stillage','seating-grandstand-tier-pack','festival-standard-2m','festival-ledger-2m','festival-stillage','festival-deck-2x2','festival-line-array','festival-led-outdoor','flooring-pedestrian-sheet','flooring-pedestrian-pallet-loaded','flooring-pallet-empty'] as const;
type AssetId=typeof IDs[number];
/** Compact original stadium-inspired scene with clear direct stock representations.
 * Models reused from LOAD OUT; no surveyed stadium layout or construction method. */
export class StadiumChangeoverScene{
 private renderer:T.WebGLRenderer;private scene=new T.Scene();private camera=new T.PerspectiveCamera(38,1,.5,300);private orbit:OrbitControls;private resize:ResizeObserver;private raf=0;private dead=false;private dirty=true;private models=new Map<string,T.Group>();private tokens=new Map<StockId,{group:T.Group;variants:Map<Location,T.Group>;target:T.Vector3}>();private ground=new T.Group();private field=new T.Group();private loader=new GLTFLoader();private reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;private last=0;private state?:StadiumState;private isReady=false;private pitch=new T.Group();private terram?:T.Group;private whiteFloor?:T.Group;private fork?:T.Group;private pitchCarrier?:T.Group;private forkTarget=V(47,0,8);
 constructor(private host:HTMLElement){
  this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power',preserveDrawingBuffer:true});this.renderer.setPixelRatio(Math.min(1.4,devicePixelRatio||1));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.setClearColor(0x102438);host.prepend(this.renderer.domElement);this.renderer.domElement.setAttribute('aria-label','Original 3D stadium conversion illustration');this.scene.background=new T.Color(0x102438);
  const hemi=new T.HemisphereLight(0xf2faff,0x586354,2.9),sun=new T.DirectionalLight(0xffe5cc,3.6);sun.position.set(15,60,32);this.scene.add(hemi,sun,this.ground,this.field,this.pitch);
  this.orbit=new OrbitControls(this.camera,this.renderer.domElement);this.orbit.enableDamping=false;this.orbit.minDistance=18;this.orbit.maxDistance=180;this.orbit.maxPolarAngle=1.5;this.orbit.addEventListener('change',()=>{this.dirty=true;});this.resize=new ResizeObserver(()=>this.size());this.resize.observe(host);this.size();this.buildBowl();this.focus('overview');this.tick();
 }
 private size(){const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);this.dirty=true;}
 private box(group:T.Group,x:number,y:number,z:number,sx:number,sy:number,sz:number,color:number,angle=0){const m=new T.Mesh(new T.BoxGeometry(sx,sy,sz),new T.MeshStandardMaterial({color,roughness:.85}));m.position.set(x,y,z);m.rotation.y=angle;group.add(m);return m;}
 private lines(g:T.Group,pts:number[],color:number){const l=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pts,3)),new T.LineBasicMaterial({color}));g.add(l);}
 private buildBowl(){
  const g=this.ground;this.box(g,0,-.35,0,110,.65,89,0x364449);this.box(g,0,-.03,0,65,.12,38,0x567845);
  // Red elliptical running track; painted concentric lanes are illustrative.
  for(let i=0;i<8;i++){const a=29+i*.79,b=18+i*.6;const curve=new T.EllipseCurve(0,0,a,b,0,Math.PI*2,false,0);const points=curve.getPoints(144);const line:number[]=[];for(let k=0;k<points.length-1;k++)line.push(points[k].x,.05,points[k].y,points[k+1].x,.05,points[k+1].y);this.lines(g,line,0xe7d6c3);}
  const track=new T.Mesh(new T.RingGeometry(1,1.25,128),new T.MeshStandardMaterial({color:0x963c38,side:T.DoubleSide,roughness:.95}));track.rotation.x=-Math.PI/2;track.scale.set(29,18,1);track.position.y=.028;g.add(track);
  // Segmented grandstand bowl. Near side has a roof cutaway so the player sees the actual work.
  const seg=48,rows=6,matrix=new T.Matrix4(),dummy=new T.Object3D();
  const tiers=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:0x626f79,roughness:.85}),seg*rows);const seats=new T.InstancedMesh(new T.BoxGeometry(.3,.18,.28),new T.MeshStandardMaterial({color:0x683652,roughness:.85}),seg*rows*8);let n=0,b=0;
  for(let r=0;r<rows;r++)for(let i=0;i<seg;i++){const a=i/seg*Math.PI*2,rx=37+r*1.24,rz=25+r*1.24,x=Math.cos(a)*rx,z=Math.sin(a)*rz;const yaw=Math.atan2(-Math.cos(a)*rz,-Math.sin(a)*rx),step=Math.hypot(Math.sin(a)*rx,Math.cos(a)*rz)*Math.PI*2/seg;
   dummy.position.set(x,.8+r*.55,z);dummy.rotation.y=yaw;dummy.scale.set(step+.14,.64,1.35);dummy.updateMatrix();tiers.setMatrixAt(n++,dummy.matrix);
   for(let k=0;k<8;k++){const p=(k-3.5)*step/8;dummy.position.set(x+Math.cos(yaw)*p,1.24+r*.55,z-Math.sin(yaw)*p);dummy.scale.setScalar(1);dummy.updateMatrix();seats.setMatrixAt(b,dummy.matrix);seats.setColorAt(b++,new T.Color(['#7c304e','#67415a','#c1bdbb','#563852'][(i+r+k)%4]));}
  }tiers.computeBoundingSphere();seats.computeBoundingSphere();g.add(tiers,seats);
  for(let i=0;i<32;i++){const a=i/32*Math.PI*2;if(Math.sin(a)>.38)continue;const x=Math.cos(a)*47,z=Math.sin(a)*35;this.box(g,x,6,z,.38,10,.38,0x97a7b0);const tangent=Math.atan2(-Math.cos(a)*35,-Math.sin(a)*47),width=Math.hypot(Math.sin(a)*47,Math.cos(a)*35)*Math.PI*2/32;const beam=this.box(g,x*.94,10.7,z*.94,width+.22,.30,6.5,0xc8d6db,tangent);beam.name='stadium-roof-cutaway';this.box(g,x*.84,10.2,z*.84,Math.max(1,width*.65),.23,.35,0xf5e7bb,tangent);}
  // Visible numbered logistics yard to the right of the stadium bowl.
  this.box(g,49,.08,4,13,.1,28,0x55636a);this.box(g,49,.09,26,13,.1,19,0x74664d);const yardEdges=[43,55];for(const x of yardEdges)this.lines(g,[x,.16,-10,x,.16,36],0xffd665);
  for(const z of [-10,-3,4,11,18,24,30,36])this.lines(g,[43,.16,z,55,.16,z],0xffd665);
 }
 async prepare(){
  await Promise.all([...IDs.map(async id=>{const url=FESTIVAL_MODEL_URLS[id];if(!url)throw new Error('Unregistered stadium model '+id);const root=(await this.loader.loadAsync(url)).scene;if(this.dead){this.dispose(root);return;}this.models.set(id,root);}),this.loader.loadAsync(PUBLIC_BASE_URL+'assets/models/vehicles/rigid18.glb').then(gl=>{if(this.dead){this.dispose(gl.scene);return;}this.models.set('truck',gl.scene);}),this.loader.loadAsync(PUBLIC_BASE_URL+'assets/models/forklifts/counterbalance.glb').then(gl=>{if(this.dead){this.dispose(gl.scene);return;}this.models.set('forklift',gl.scene);})]);
  if(this.dead)return false;
  for(let i=0;i<2;i++){const truck=this.fit(this.clone('truck'),9,3,3.3);truck.position.set(49,0,-13-i*10);truck.rotation.y=Math.PI/2;this.ground.add(truck);}
  this.buildProtection();this.isReady=true;const initial=this.state;this.state=undefined;if(initial)this.sync(initial,true);return true;
 }
 private clone(id:AssetId|'truck'|'forklift'){const o=this.models.get(id);if(!o)throw new Error('Missing stadium kit '+id);return o.clone(true);}
 private fit(o:T.Group,w:number,h:number,d:number){const box=new T.Box3().setFromObject(o),size=box.getSize(V()),c=box.getCenter(V());const wrapper=new T.Group();o.position.sub(V(c.x,box.min.y,c.z));wrapper.add(o);wrapper.scale.set(w/Math.max(.001,size.x),h/Math.max(.001,size.y),d/Math.max(.001,size.z));return wrapper;}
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
  this.pitchCarrier=carrier;this.fork=this.fit(this.clone('forklift'),3.1,2.2,1.45);this.fork.rotation.y=Math.PI/2;this.fork.position.copy(this.forkTarget);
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
   for(const x of [-26,26]){const sign=x<0?1:-1;line(x,-7,x+8*sign,-7);line(x+8*sign,-7,x+8*sign,7);line(x+8*sign,7,x,7);this.box(g,x,1.1,0,.10,2.2,4.3,0xe6ebeb);}
   for(let k=0;k<64;k++){const a=k/64*Math.PI*2,b=(k+1)/64*Math.PI*2;line(Math.cos(a)*4,Math.sin(a)*4,Math.cos(b)*4,Math.sin(b)*4);}this.lines(g,p,0xf5ebdf);
  }else if(s.kind==='stage'){
   this.box(g,0,.72,0,19,1.35,9,0x24262b);this.box(g,0,7,0,20,.6,9.6,0x454b55);for(const x of [-9.3,9.3])this.box(g,x,3.65,0,.45,6.7,.45,0x9babb2);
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
   for(const [k,v] of t.variants)v.visible=k===loc;t.target.copy(pose.p);t.group.rotation.y=pose.yaw;if(instant||this.reduced)t.group.position.copy(pose.p);
  }
  if(!old||old.stage!==s.stage||old.mode!==s.mode){this.clearField();if(s.mode==='show'&&s.stage===0){for(let i=0;i<5;i++){const l=new T.PointLight([0xb997ff,0x79dfff,0xffc977][i%3],28,25,1.5);l.position.set(-8+i*4,5,-8);this.field.add(l);}this.box(this.field,0,3.55,-9,12.8,3,.07,0x5268c5);}
   if(s.mode==='show'&&s.stage===3){const lanes=[] as number[];for(let i=0;i<8;i++){const z=-19-i*.65;lanes.push(-22,.16,z,-20,.16,z);}this.lines(this.field,lanes,0xffffff);}
  }this.dirty=true;
 }
 private clearField(){this.dispose(this.field);this.field.clear();}
 focus(mode:'overview'|'plan'|'yard'|'pitch'){this.orbit.target.set(mode==='pitch'?25:mode==='yard'?39:0,mode==='yard'?1:0,mode==='pitch'?13:mode==='yard'?7:0);if(mode==='plan'){this.camera.position.set(0,146,.1);}else if(mode==='pitch')this.camera.position.set(41,20,30);else if(mode==='yard')this.camera.position.set(76,30,41);else this.camera.position.set(72,72,93);this.orbit.update();this.dirty=true;}
 private tick=()=>{if(this.dead)return;this.raf=requestAnimationFrame(this.tick);const now=performance.now();if(document.hidden||now-this.last<35)return;this.last=now;for(const t of this.tokens.values())if(t.group.position.distanceToSquared(t.target)>.005){t.group.position.lerp(t.target,.16);this.dirty=true;}if(this.fork&&this.fork.position.distanceToSquared(this.forkTarget)>.005){this.fork.position.lerp(this.forkTarget,.16);this.pitchCarrier?.position.copy(this.fork.position).add(V(-2.5,0,0));this.dirty=true;}if(this.dirty){this.renderer.render(this.scene,this.camera);this.dirty=false;}};
 private dispose(root:T.Object3D){const geo=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),textures=new Set<T.Texture>();root.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();if(o instanceof T.Mesh||o instanceof T.LineSegments){geo.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);for(const v of Object.values(m))if(v instanceof T.Texture)textures.add(v);}}});geo.forEach(x=>x.dispose());mats.forEach(x=>x.dispose());textures.forEach(x=>x.dispose());}
 destroy(){this.dead=true;cancelAnimationFrame(this.raf);this.resize.disconnect();this.orbit.dispose();for(const model of this.models.values())this.scene.add(model);this.dispose(this.scene);this.models.clear();this.renderer.dispose();this.renderer.domElement.remove();}
}

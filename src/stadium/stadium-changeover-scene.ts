import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {FORKLIFTS} from '../forklift/forklift-data';
import {buildForklift} from '../forklift/forklift-rigs';
import {PeopleBatch} from '../stadium-exterior/exterior-people';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {buildStadiumBowl} from './stadium-bowl';
import {KIT_MODELS,KitBatch,type KitModelId} from './stadium-kit-art';
import {CREW_COUNT} from './stadium-kits';
import {StadiumSim} from './stadium-sim';
import {initialStadium,type Location,type PitchAction,type StadiumState,type StockId} from './stadium-changeover-state';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export type StadiumOrder={pitch:PitchAction}|{stock:StockId;to:Location}|'settle';
type View='overview'|'plan'|'yard'|'pitch';
/** Draws the changeover simulation: the same pallets, pieces, forklift and crew
 * from delivery to return. Fictional layout; no surveyed stadium or method. */
export class StadiumChangeoverScene{
 readonly sim=new StadiumSim(initialStadium());pace=2;
 private renderer:T.WebGLRenderer;private scene=new T.Scene();private camera=new T.PerspectiveCamera(38,1,.5,300);private orbit:OrbitControls;private resize:ResizeObserver;private resizeFrame=0;private viewWidth=0;private viewHeight=0;private raf=0;private dead=false;private dirty=true;private ground=new T.Group();private field=new T.Group();private lines=new T.Group();private loader=new GLTFLoader();private reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;private last=0;private state?:StadiumState;private isReady=false;private view:View='overview';private told='';
 private kit?:KitBatch;private crew=new PeopleBatch(CREW_COUNT,true);private fork=buildForklift(FORKLIFTS[0]);private carriage=this.fork.carriage.position.y;
 constructor(private host:HTMLElement,private changed:()=>void=()=>{}){
  this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power',preserveDrawingBuffer:true});this.renderer.setPixelRatio(Math.min(1.4,devicePixelRatio||1));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.12;this.renderer.setClearColor(0x8ba5b2);host.prepend(this.renderer.domElement);this.renderer.domElement.setAttribute('aria-label','Original 3D stadium conversion illustration');this.scene.background=new T.Color(0x92aab5);this.scene.fog=new T.Fog(0x92aab5,115,230);
  const hemi=new T.HemisphereLight(0xf2faff,0x586354,2.15),sun=new T.DirectionalLight(0xffe8d3,2.7);sun.position.set(-35,60,28);this.scene.add(hemi,sun,this.ground,this.field,this.lines,this.crew.group,this.fork.root);
  this.orbit=new OrbitControls(this.camera,this.renderer.domElement);this.orbit.enableDamping=false;this.orbit.minDistance=12;this.orbit.maxDistance=210;this.orbit.maxPolarAngle=1.54;this.orbit.addEventListener('change',()=>{this.dirty=true;});this.resize=new ResizeObserver(()=>{if(this.resizeFrame||this.dead)return;this.resizeFrame=requestAnimationFrame(()=>{this.resizeFrame=0;if(!this.dead)this.size();});});this.resize.observe(host);this.size();buildStadiumBowl(this.ground);this.pitchLines();this.focus('overview');this.tick();
 }
 get busy(){return this.sim.busy;}
 private size(){const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);if(w===this.viewWidth&&h===this.viewHeight)return;this.viewWidth=w;this.viewHeight=h;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);this.dirty=true;}
 private box(group:T.Group,x:number,y:number,z:number,sx:number,sy:number,sz:number,color:number,glow=0){const m=new T.Mesh(new T.BoxGeometry(sx,sy,sz),new T.MeshStandardMaterial({color,roughness:.85,emissive:color,emissiveIntensity:glow}));m.position.set(x,y,z);group.add(m);return m;}
 /** Painted football markings on the permanent grass, inside the red track. */
 private pitchLines(){
  const p:number[]=[],line=(a:number,b:number,c:number,d:number)=>{const l=Math.hypot(c-a,d-b),nx=-(d-b)/l*.05,nz=(c-a)/l*.05,y=.051;p.push(a+nx,y,b+nz,c+nx,y,d+nz,c-nx,y,d-nz,a+nx,y,b+nz,c-nx,y,d-nz,a-nx,y,b-nz);};
  line(-26,-14,26,-14);line(26,-14,26,14);line(26,14,-26,14);line(-26,14,-26,-14);line(0,-14,0,14);
  for(const x of [-26,26]){const s=x<0?1:-1;line(x,-7,x+8*s,-7);line(x+8*s,-7,x+8*s,7);line(x+8*s,7,x,7);}
  for(let k=0;k<64;k++){const a=k/64*Math.PI*2,b=(k+1)/64*Math.PI*2;line(Math.cos(a)*4,Math.sin(a)*4,Math.cos(b)*4,Math.sin(b)*4);}
  const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3));this.lines.add(new T.Mesh(g,new T.MeshBasicMaterial({color:0xf5ebdf,side:T.DoubleSide})));
 }
 async prepare(){
  const models=new Map<KitModelId,T.Group>();let truck:T.Group|undefined;
  await Promise.all([...KIT_MODELS.map(async id=>{const url=FESTIVAL_MODEL_URLS[id];if(!url)throw new Error('Unregistered stadium model '+id);models.set(id,(await this.loader.loadAsync(url)).scene);}),this.loader.loadAsync(PUBLIC_BASE_URL+'assets/models/vehicles/rigid18.glb').then(gl=>{truck=gl.scene;})]);
  if(this.dead){for(const m of models.values())this.dispose(m);if(truck)this.dispose(truck);return false;}
  // Delivery trucks park on the service road; the yard aisle belongs to the forklift.
  for(let i=0;i<2;i++){const lorry=this.fit(truck!.clone(true),3,3.7,9);lorry.position.set(37+i*11,.04,-43);lorry.rotation.y=Math.PI/2;this.ground.add(lorry);}
  this.kit=new KitBatch(models);this.scene.add(this.kit.group);this.isReady=true;const s=this.state;this.state=undefined;if(s)this.sync(s,'settle');return true;
 }
 private fit(o:T.Group,w:number,h:number,d:number){const box=new T.Box3().setFromObject(o),size=box.getSize(V()),c=box.getCenter(V());const wrapper=new T.Group();o.position.sub(V(c.x,box.min.y,c.z));wrapper.add(o);wrapper.scale.setScalar(Math.min(w/Math.max(.001,size.x),h/Math.max(.001,size.y),d/Math.max(.001,size.z)));return wrapper;}
 /** 'settle' (load, restart) and reduced motion stand everything at the saved
  * layout; any other order is worked through by the forklift and crew. */
 sync(s:StadiumState,order?:StadiumOrder){
  const old=this.state;this.state=s;if(!this.isReady)return;
  if(order==='settle'||this.reduced)this.sim.settle(s);
  else if(order&&'pitch' in order)this.sim.pitch(order.pitch);else if(order)this.sim.move(order.stock,order.to);
  if(!old||old.stage!==s.stage||old.mode!==s.mode)this.showLook(s);
  this.draw();this.dirty=true;
 }
 private showLook(s:StadiumState){
  this.dispose(this.field);this.field.clear();if(s.mode!=='show')return;
  if(s.stage===0){for(let i=0;i<5;i++){const l=new T.PointLight([0xb997ff,0x79dfff,0xffc977][i%3],28,25,1.5);l.position.set(-8+i*4,5.2,-9);this.field.add(l);}for(let i=0;i<9;i++)for(let y=0;y<3;y++)this.box(this.field,(i-4)*1.26,1.99+y*1.23,-14.01,1.2,1.17,.03,[0x5268c5,0x8a5fd0,0x3fa0d8][(i+y*2)%3],.8);}
 }
 private draw(){
  const s=this.sim,f=s.fork;this.kit?.sync(s);this.crew.sync(s.crew);this.lines.visible=s.pitchLines;
  this.fork.root.position.set(f.x,f.y,f.z);this.fork.root.rotation.y=f.yaw;this.fork.carriage.position.y=this.carriage+f.lift-.2;for(const w of this.fork.wheels)w.spin.rotation.x=f.roll;
  const n=(v:number)=>Math.round(v*100)/100,count=(at:string)=>s.items.filter(i=>i.at===at).length;
  Object.assign(this.host.dataset,{busy:String(s.busy),activity:s.activity,pedestrianRule:'solid-surfaces',pedestrianViolations:String(s.violations),pedestrianStalls:String(s.stalls),motion:JSON.stringify({fork:[n(f.x),n(f.z),n(f.yaw)],crew:s.crew.map(c=>[n(c.x),n(c.z)]),banks:[n(s.bank.W1),n(s.bank.W2)],goals:n(s.goals),pallet:count('pallet'),hand:count('hand'),set:count('set')})});
  const now=s.busy+s.activity+s.waiting;if(now!==this.told){this.told=now;this.changed();}
 }
 focus(mode:View){
  this.view=mode;const portrait=Math.max(1,1.19/Math.min(1.45,this.camera.aspect));
  if(mode==='pitch'){const p=this.sim.focus();this.orbit.target.set(Math.max(-22,Math.min(40,p.x)),.8,p.z*.8);this.camera.position.copy(this.orbit.target).add(V(15,17,24).multiplyScalar(portrait*.95));}
  else{this.orbit.target.set(mode==='yard'?46:3,mode==='yard'?1:mode==='overview'?2:0,mode==='yard'?6:0);if(mode==='plan')this.camera.position.set(3,160,.05);else if(mode==='yard')this.camera.position.set(76,31,36);else this.camera.position.set(65*portrait,67*portrait,91*portrait);}
  this.orbit.update();this.dirty=true;
 }
 /** Pitch crew view keeps the player's own angle and slides along with the work. */
 private follow(dt:number){if(this.view!=='pitch')return;const p=this.sim.focus(),t=this.orbit.target,k=Math.min(1,dt*1.1),dx=(Math.max(-22,Math.min(46,p.x))-t.x)*k,dz=(p.z*.8-t.z)*k;t.x+=dx;t.z+=dz;this.camera.position.x+=dx;this.camera.position.z+=dz;this.orbit.update();}
 private tick=()=>{
  if(this.dead)return;this.raf=requestAnimationFrame(this.tick);const now=performance.now();if(document.hidden){this.last=now;return;}if(now-this.last<30)return;const dt=Math.min(.1,(now-this.last)/1000);this.last=now;
  if(this.isReady&&this.sim.active){this.sim.step(dt*this.pace,16);this.draw();this.follow(dt);this.dirty=true;}
  if(this.dirty){this.renderer.render(this.scene,this.camera);this.dirty=false;}
 };
 private dispose(root:T.Object3D){const geo=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),textures=new Set<T.Texture>();root.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();if(o instanceof T.Mesh||o instanceof T.LineSegments){geo.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);for(const v of Object.values(m))if(v instanceof T.Texture)textures.add(v);}}});geo.forEach(x=>x.dispose());mats.forEach(x=>x.dispose());textures.forEach(x=>x.dispose());}
 destroy(){this.dead=true;cancelAnimationFrame(this.raf);cancelAnimationFrame(this.resizeFrame);this.resize.disconnect();this.orbit.dispose();this.scene.remove(this.fork.root,this.crew.group);this.fork.dispose();this.crew.dispose();this.dispose(this.scene);this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();}
}

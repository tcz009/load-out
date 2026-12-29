import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {assetUrl} from '../assets/registry';
import {THEATRE_NAME,THEATRE_TALE} from './theatre-name';
import './koko-exterior.css';

export const KOKO_EXTERIOR_URL=assetUrl('model.venue.koko-exterior');
export const KOKO_EXTERIOR_ART=assetUrl('env.thumb.koko-exterior');
export const isKokoRoom=(id:unknown)=>id==='koko-theatre-2025'||id==='koko-inspired';
function disposeTree(object:T.Object3D){
 const geometry=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>();
 object.traverse(o=>{if(o instanceof T.Mesh){geometry.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.add(m);for(const v of Object.values(m))if(v instanceof T.Texture)textures.add(v);}}});
 for(const t of textures)t.dispose();for(const m of materials)m.dispose();for(const g of geometry)g.dispose();
}
/** Exterior is a read-only scenic view; it reuses the editor's sole renderer
 * and deliberately never modifies construction state, room camera or saved kit. */
export class KokoExteriorView{
 readonly el=document.createElement('section');
 private readonly scene=new T.Scene();
 private readonly cam=new T.PerspectiveCamera(42,1,.2,300);
 private readonly controls:OrbitControls;
 private readonly ambient=new T.HemisphereLight(0xd8ecff,0x333c46,1.8);
 private readonly sun=new T.DirectionalLight(0xfff3df,2.6);
 private readonly fill=new T.DirectionalLight(0xc6e2ff,.6);
 private readonly frontage=new T.DirectionalLight(0xffae57,.0);
 private readonly uplights:T.SpotLight[]=[];
 private readonly signMaterials=new Set<T.MeshStandardMaterial>();
 private loaded=false;private disposed=false;private dirty=true;private night=false;
 private lastAspect=0;private height=22.73;private width=22;
 private readonly originalLabel:string|null;
 constructor(private root:HTMLElement,private renderer:T.WebGLRenderer,private close:()=>void){
  this.el.className='tm-koko-exterior';this.el.dataset.testid='koko-exterior';
  this.el.setAttribute('role','dialog');this.el.setAttribute('aria-modal','true');this.el.setAttribute('aria-label',THEATRE_NAME+' from the street');
  this.el.innerHTML='<header><div><small>OLD LONDON THEATRE · A TALL STORY</small><h2>'+THEATRE_NAME+'</h2></div><button type="button" data-koko="close" data-testid="koko-return">Back inside →</button></header><div class="koko-exterior-status" role="status" data-testid="koko-exterior-status">Loading the building…</div><footer><span>'+THEATRE_TALE+'</span><div><button type="button" data-koko="day" data-testid="koko-day" aria-pressed="true">Day</button><button type="button" data-koko="night" data-testid="koko-night" aria-pressed="false">Dusk</button><button type="button" data-koko="reset" data-testid="koko-reset">Front view</button></div><small>Drag to orbit · pinch or scroll to zoom</small></footer>';
  root.classList.add('tm-koko-outside');root.append(this.el);
  this.originalLabel=renderer.domElement.getAttribute('aria-label');renderer.domElement.setAttribute('aria-label',THEATRE_NAME+' in 3D. Drag or pinch to explore.');
  this.controls=new OrbitControls(this.cam,renderer.domElement);
  this.controls.enablePan=false;this.controls.enableDamping=true;this.controls.minDistance=12;this.controls.maxDistance=125;
  this.controls.minPolarAngle=.45;this.controls.maxPolarAngle=Math.PI*.49;this.controls.minAzimuthAngle=-1.3;this.controls.maxAzimuthAngle=1.3;
  this.controls.addEventListener('change',()=>{this.dirty=true;});
  this.sun.position.set(15,30,22);this.fill.position.set(-20,16,-9);this.frontage.position.set(0,8,28);
  this.scene.add(this.ambient,this.sun,this.fill,this.frontage);
  for(const x of [-6.8,0,6.8]){
   const wash=new T.SpotLight(0xffa24d,0,24,.55,.62,2);wash.position.set(x,.35,12.3);wash.target.position.set(x,9.5,8.2);
   this.scene.add(wash,wash.target);this.uplights.push(wash);
  }
  this.scene.background=new T.Color(0xadc7dc);this.scene.fog=new T.Fog(0xadc7dc,125,250);
  const road=new T.Mesh(new T.PlaneGeometry(160,16),new T.MeshStandardMaterial({color:0x333a40,roughness:.97}));
  road.rotation.x=-Math.PI/2;road.position.set(0,-.06,16);this.scene.add(road);
  const ground=new T.Mesh(new T.PlaneGeometry(180,180),new T.MeshStandardMaterial({color:0x7f8384,roughness:1}));
  ground.rotation.x=-Math.PI/2;ground.position.y=-.08;this.scene.add(ground);
  // Generic street context, not a claim of surveyed roadway markings.
  const stripeMat=new T.MeshBasicMaterial({color:0xc5c3ae});
  const stripeGeo=new T.BoxGeometry(2.8,.015,.085);
  const stripe=new T.InstancedMesh(stripeGeo,stripeMat,18);const temp=new T.Object3D();
  for(let i=0;i<18;i++){temp.position.set(-62+i*7.1,-.035,16);temp.updateMatrix();stripe.setMatrixAt(i,temp.matrix);}
  this.scene.add(stripe);
  this.el.addEventListener('click',this.click);
  this.fit();
  this.el.querySelector<HTMLButtonElement>('[data-koko=close]')!.focus();
  void new GLTFLoader().loadAsync(KOKO_EXTERIOR_URL).then(gltf=>{
   if(this.disposed){disposeTree(gltf.scene);return;}
   const model=gltf.scene;model.name='koko-exterior-model';model.updateMatrixWorld(true);
   const size=new T.Box3().setFromObject(model).getSize(new T.Vector3());
   if(size.x>1&&size.y>1){this.width=size.x;this.height=size.y;}
   model.traverse(o=>{if(o instanceof T.Mesh){for(const mat of Array.isArray(o.material)?o.material:[o.material])if(mat instanceof T.MeshStandardMaterial&&/KOKO lettering|Lobby amber glow/.test(mat.name)){this.signMaterials.add(mat);mat.emissiveIntensity=this.night?3.2:1;}}});
   this.scene.add(model);this.loaded=true;this.el.dataset.loaded='true';
   this.el.querySelector('[data-testid=koko-exterior-status]')!.textContent='';this.fit();
  }).catch(()=>{if(!this.disposed){this.el.dataset.loaded='false';this.el.querySelector('[data-testid=koko-exterior-status]')!.textContent='Exterior model is unavailable. Return inside and retry online.';}});
 }
 private fit(){
  const c=this.renderer.domElement;const aspect=Math.max(.2,c.clientWidth/Math.max(1,c.clientHeight));this.lastAspect=aspect;
  this.cam.aspect=aspect;this.cam.updateProjectionMatrix();
  const tangent=Math.tan(T.MathUtils.degToRad(this.cam.fov)/2);
  const d=Math.max(this.width/(2*tangent*aspect*.82),this.height/(2*tangent*.60),34);
  this.controls.target.set(0,this.height*.48,1.8);
  this.cam.position.set(d*.19,this.height*.57,d*.98+1.8);this.controls.update();this.dirty=true;
 }
 private click=(e:Event)=>{const b=(e.target as Element).closest<HTMLButtonElement>('[data-koko]');if(!b)return;
  if(b.dataset.koko==='close'){this.close();return;}
  if(b.dataset.koko==='reset'){this.fit();return;}
  this.night=b.dataset.koko==='night';const sky=this.night?0x20364e:0xadc7dc;
  this.scene.background=new T.Color(sky);this.scene.fog=new T.Fog(sky,125,250);this.ambient.intensity=this.night?.48:1.8;
  this.sun.intensity=this.night?.65:2.6;this.sun.color.set(this.night?0x8ba8ff:0xfff3df);
  this.fill.intensity=this.night?.3:.6;this.frontage.intensity=this.night?1.65:0;
  for(const wash of this.uplights)wash.intensity=this.night?245:0;for(const mat of this.signMaterials)mat.emissiveIntensity=this.night?3.2:1;
  this.el.querySelector('[data-koko=day]')!.setAttribute('aria-pressed',String(!this.night));this.el.querySelector('[data-koko=night]')!.setAttribute('aria-pressed',String(this.night));
  this.dirty=true;
 };
 update(){if(this.disposed)return;const c=this.renderer.domElement,aspect=Math.max(.2,c.clientWidth/Math.max(1,c.clientHeight));if(Math.abs(aspect-this.lastAspect)>.01)this.fit();
  this.controls.update();if(this.dirty){this.renderer.render(this.scene,this.cam);this.dirty=false;}
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.controls.dispose();disposeTree(this.scene);this.scene.clear();this.el.remove();this.root.classList.remove('tm-koko-outside');
  if(this.originalLabel===null)this.renderer.domElement.removeAttribute('aria-label');else this.renderer.domElement.setAttribute('aria-label',this.originalLabel);
 }
}

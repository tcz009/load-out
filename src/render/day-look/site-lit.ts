import * as T from 'three';
import {SiteLook,type SitePlace} from '../site-look';
import type {Pen} from '../people-light';
import type {DayLook} from './day-look';
import {lookReady,makeDayLook} from './job-look';
import {lookSteps} from './look-switch';
/** The shared look for a job that was built with lights of its own. One line, straight after it makes its renderer
 * (and before keepPicture, which then keeps the finished picture):
 *
 *   siteLit(this.renderer,'outdoors');
 *   siteLit(this.renderer,'stadium',{hour:()=>this.dusk});      a job that goes on into the night
 *
 * The first time the job draws a scene, its sun, its fill, its sky and how far its shadows reach are found, and the
 * shared light takes them over. The sun stays on the side the job was built round. Nothing in the job is changed for
 * good: a phone that cannot keep up, and ?look=off, get the job as it was.
 * Left alone: the locked Riverside, and anything drawn into a picture of its own rather than on the screen. */
export type Lit={/** 0 day, a half dusk, 1 night */hour?:()=>number;/** the lamps in the roof: 1 is working light, 0 is dark for the show */house?:()=>number;/** a bench to work at, not a place: the job's own backdrop stays */plain?:boolean;/** the job never had shadows, so everything that stands up is told to throw one */throws?:boolean;/** metres of shadow either side of the middle */reach?:number;/** the one the job draws, where it has others */only?:(scene:T.Object3D)=>boolean};
type Found={floors:Floor[];cast:boolean;sun:T.DirectionalLight;look:SiteLook;day:DayLook|null;rims:T.DirectionalLight[];skies:T.Object3D[];lit:boolean;age:number};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),AHEAD=6;
/** The job's own painted sky: a big ball seen from inside. */
const isSky=(o:T.Object3D)=>{if(!(o instanceof T.Mesh)||Array.isArray(o.material)||o.material.side!==T.BackSide)return false;o.geometry.computeBoundingSphere();return (o.geometry.boundingSphere?.radius??0)*o.scale.x>35;};
/** What can throw a shadow: solid, lit, and standing up off the floor. */
function throwShadows(scene:T.Scene){scene.traverse(o=>{if(!(o instanceof T.Mesh)||o.castShadow&&o.receiveShadow||o.userData.look||Array.isArray(o.material))return;const m=o.material as T.Material;if(m.transparent||!('roughness' in m||'shininess' in m))return;o.receiveShadow=true;o.geometry.boundingBox??(o.geometry.computeBoundingBox(),0);const b=o.geometry.boundingBox!;if(b.max.y-b.min.y>.05||o instanceof T.InstancedMesh)o.castShadow=true;});}
/** A floor that was painted pale for a weaker light goes white under a real sun, and takes the kit on it with it. Any big, flat one is brought down to what concrete is, and plain green to what grass is. */
/** Its picture is only read the once: that is slow. */
const PALE=.34,GRASS=.21,isGrass=({color:c,map}:T.MeshStandardMaterial)=>!map&&c.g>c.r*1.15&&c.g>c.b*1.25,tone=new T.Color(),read=new WeakMap<object,number>();
const brightness=(m:T.MeshStandardMaterial)=>{let k=tone.copy(m.color).r*.2126+tone.g*.7152+tone.b*.0722;const i=m.map?.image as CanvasImageSource|undefined;if(i&&read.has(i))k*=read.get(i)!;else if(i)try{const c=document.createElement('canvas');c.width=c.height=4;const g=c.getContext('2d',{willReadFrequently:true})!;g.drawImage(i,0,0,4,4);const d=g.getImageData(0,0,4,4).data;let s=0;for(let n=0;n<64;n+=4)s+=tone.setRGB(d[n]/255,d[n+1]/255,d[n+2]/255,T.SRGBColorSpace).r*.2126+tone.g*.7152+tone.b*.0722;read.set(i,s/16);k*=s/16;}catch{/* a picture that will not be read is left alone */}return k;};
type Floor={mesh:T.Mesh;was:T.Material;now:T.Material};
function paleFloors(scene:T.Scene){const out:Floor[]=[],made=new Map<T.Material,T.Material|null>(),size=new T.Vector3(),box=new T.Box3();scene.traverse(o=>{if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh||!(o.material instanceof T.MeshStandardMaterial)||o.material.transparent||o.material.vertexColors||o.userData.ground)return;o.geometry.boundingBox??o.geometry.computeBoundingBox();box.copy(o.geometry.boundingBox!).applyMatrix4(o.matrixWorld).getSize(size);if(size.y>.4||size.x*size.z<60)return;
 let now=made.get(o.material);if(now===undefined){const k=brightness(o.material),most=isGrass(o.material)?GRASS:PALE;now=k>most*1.02?o.material.clone():null;if(now)(now as T.MeshStandardMaterial).color.multiplyScalar(most/k);made.set(o.material,now);}if(now)out.push({mesh:o,was:o.material,now});});return out;}
export function siteLit(renderer:T.WebGLRenderer,where:SitePlace,o:Lit={}):void{
 const steps=lookSteps(globalThis.location?.search??'');if(!steps.length)return;
 const raw=renderer.render.bind(renderer),end=renderer.dispose.bind(renderer),found=new Map<T.Object3D,Found>();let over=false;
 const pen:Pen={render:raw,shadowMap:renderer.shadowMap,info:renderer.info,get autoClear(){return renderer.autoClear;},set autoClear(v){renderer.autoClear=v;},get toneMapping(){return renderer.toneMapping;},set toneMapping(v){renderer.toneMapping=v;},get toneMappingExposure(){return renderer.toneMappingExposure;},set toneMappingExposure(v){renderer.toneMappingExposure=v;}};
 const find=(scene:T.Scene):Found|null=>{
  const suns:T.DirectionalLight[]=[],skies:T.Object3D[]=[];let fill:T.HemisphereLight|undefined;
  scene.traverse(x=>{if(x instanceof T.DirectionalLight)suns.push(x);else if(x instanceof T.HemisphereLight)fill??=x;else if(isSky(x))skies.push(x);});
  const sun=suns.find(s=>s.castShadow)??suns.sort((a,b)=>b.intensity-a.intensity)[0];if(!sun)return null;
  const from=sun.position.clone().sub(sun.target.position).normalize(),c=sun.shadow.camera,fog=scene.fog instanceof T.Fog?scene.fog:null,reach=o.reach??Math.max(13,sun.castShadow?Math.min(60,(c.right-c.left)/2):0);
  /* Or the light goes on pointing at the middle of the map, however far off the picture is. */if(!sun.target.parent)scene.add(sun.target);
  const cast=sun.castShadow;renderer.shadowMap.enabled=sun.castShadow=true;
  const look=new SiteLook(scene,renderer,{when:'day',where,sun,fill,from:[from.x,Math.max(.35,from.y),from.z],reach,plain:o.plain,haze:fog?[Math.max(fog.near,42),Math.max(fog.far,105)]:[96,270]});
  const f:Found={floors:[],cast,sun,look,day:null,rims:suns.filter(s=>s!==sun&&s.visible),skies:skies.filter(s=>s.visible),lit:true,age:0};
  // The ground that the whole game shares, where the job marked it.
  if(!o.plain)void lookReady().then(()=>{if(!over)f.day=makeDayLook(scene,renderer,look);});return f;
 };
 const leave=(f:Found)=>{for(const x of f.floors){if(x.mesh.material===x.now)x.mesh.material=x.was;x.now.dispose();}f.day?.dispose();f.look.dispose();};
 const centre=V(),way=V();
 const middle=(camera:T.Camera,reach:number)=>{camera.updateMatrixWorld();camera.getWorldPosition(centre);camera.getWorldDirection(way);const far=reach*1.5,d=way.y<-.02?Math.min(far,-centre.y/way.y):far;centre.addScaledVector(way,Math.max(0,d));way.y=0;if(way.lengthSq()>.01)centre.addScaledVector(way.normalize(),-AHEAD);return centre;};
 renderer.render=(scene,camera)=>{
  if(over||renderer.getRenderTarget()||!(scene instanceof T.Scene)||o.only&&!o.only(scene)){raw(scene,camera);return;}
  // The job's own camera settings are put back after every picture, for anything else it draws with the same renderer.
  const own={tone:renderer.toneMapping,exposure:renderer.toneMappingExposure,type:renderer.shadowMap.type,on:renderer.shadowMap.enabled};
  try{
   let f=found.get(scene);/* Its lights come and go with the place it has loaded. */if(f&&!f.sun.parent){leave(f);found.delete(scene);f=undefined;}if(f===undefined){/* A job that builds its place afresh is done with the one before. */for(const v of found.values())leave(v);found.clear();f=find(scene)??undefined;if(f)found.set(scene,f);}if(!f){raw(scene,camera);return;}
   const q=renderer.domElement.dataset.quality,{look}=f,lit=q!=='low';look.ease(q);f.day?.ease(q);f.sun.castShadow=f.cast||lit;renderer.shadowMap.enabled=f.sun.castShadow;
   for(const r of f.rims)r.visible=!lit;for(const s of f.skies)s.visible=!lit;
   if(lit&&where!=='hall'&&f.age%40===0)f.floors.push(...paleFloors(scene));for(const x of f.floors)if(x.mesh.material===x.was||x.mesh.material===x.now)x.mesh.material=lit?x.now:x.was;if(o.throws&&lit&&f.age%40===0)throwShadows(scene);f.age++;
   if(o.hour)look.hour(o.hour());if(o.house)look.house(o.house());look.expose();look.lay();look.step(camera,middle(camera,look.reach));f.day?.step(camera,centre,[]);look.render(camera,pen);
  }finally{renderer.toneMapping=own.tone;renderer.toneMappingExposure=own.exposure;renderer.shadowMap.type=own.type;renderer.shadowMap.enabled=own.on;}
 };
 renderer.dispose=()=>{if(!over){over=true;for(const f of found.values())leave(f);found.clear();}end();};
}

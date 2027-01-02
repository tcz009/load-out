import * as T from 'three';
import fieldUrl from './light-field.webp';
import fieldBumpsUrl from './light-field-bumps.webp';
import tarmacUrl from './light-tarmac.webp';
import tarmacBumpsUrl from './light-tarmac-bumps.webp';
import kitUrl from './light-kit.webp';
import marksUrl from './light-marks.webp';
import {SiteLook,type LightStep,type SiteLookOptions} from '../site-look';
import {airy,breeze,flags,markCanvas,type Flag,type Tent} from './air';
import type {LookStep} from './look-switch';
/** A trial of better light and better surfaces, laid over a job that is already built.
 * The light itself is the shared one in site-look.ts; what is here is the ground, the kit, the contact shade and the marks.
 *
 * Every step has its own switch, and with all of them off the job is exactly what
 * it was: nothing is altered in place, only swapped or added, and all of it can be
 * put back. That is also what a phone gets when it cannot keep up. People keep
 * their own materials and their own light (people-light.ts). */
export type LookArt={field:T.Texture;fieldBumps:T.Texture;tarmac:T.Texture;tarmacBumps:T.Texture;kit:T.Texture;marks:T.Texture};
export async function loadLookArt():Promise<LookArt>{
 const loader=new T.TextureLoader(),get=async(url:string,colour:boolean,tiles=true)=>{const t=await loader.loadAsync(url);if(colour)t.colorSpace=T.SRGBColorSpace;if(tiles)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t;};
 const [field,fieldBumps,tarmac,tarmacBumps,kit,marks]=await Promise.all([get(fieldUrl,true),get(fieldBumpsUrl,false),get(tarmacUrl,true),get(tarmacBumpsUrl,false),get(kitUrl,false),get(marksUrl,true,false)]);
 return {field,fieldBumps,tarmac,tarmacBumps,kit,marks};
}
/** Something that stands on the ground: middle, half sizes, and which way it is turned. */
export type Foot={x:number;z:number;hx:number;hz:number;yaw:number};
/** A thing that moves about, and how high off the ground it is. */
export type Moving=Foot&{y:number;show:boolean};
/** The marks on the sheet, left to right and top to bottom. */
export const MARKS=['scuff','chip','scratch','tape','boot-left','boot-right','tyre','tread','skid','skids','mud','dry-mud'] as const;
export type Mark={mark:(typeof MARKS)[number];at:[number,number,number];size:[number,number];turn?:number;/** which way it faces */face?:'up'|'left'|'right'};
export type Ground={mesh:T.Mesh;kind:'field'|'tarmac';/** how wide a path is, when its edges break up into the grass */edge?:number};
/** Grass and paving, as the shared builder marked them. */
function findGround(scene:T.Scene){const out:Ground[]=[];scene.traverse(o=>{const k=o.userData.ground;if(o instanceof T.Mesh&&(k==='grass'||k==='track'))out.push({mesh:o,kind:k==='grass'?'field':'tarmac'});});return out;}
export type LookScene={
 scene:T.Scene;renderer:T.WebGLRenderer;/** the settings for a light of its own, or the one the job is already lit by */light:Pick<SiteLookOptions,'when'|'where'|'sun'|'fill'|'sky'>|SiteLook;/** left out, every grass and paved surface in the scene is found */grounds?:readonly Ground[];
 /** plainly coloured kit that stands about, the painted cases whose bright edges are bare metal, and what is carried and kept clean */kit:T.Object3D[];cases:T.Object3D[];clean:T.Object3D[];
 still:readonly Foot[];moving:number;/** trees that can sway, tents the sun comes through, and flags */leaves:readonly T.InstancedMesh[];tents:readonly Tent[];flags:readonly Flag[];/** somebody who asked for less motion */calm:boolean;ground:readonly Mark[];on:readonly {to:T.Object3D;marks:readonly Mark[]}[];
};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const NOISE='float lookHash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}\nfloat lookNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lookHash(i),lookHash(i+vec2(1.,0.)),f.x),mix(lookHash(i+vec2(0.,1.)),lookHash(i+vec2(1.,1.)),f.x),f.y);}';
/** The paint on a piece of paving. A darker lane stays darker than the yard it runs through, and a bay painted its own colour keeps it: it says where things go. */
export function pavedColour(was:T.Color|null,yard=.84,own=false,path=false){const sum=was?was.r+was.g+was.b:0,k=(was?Math.min(1,sum/yard):1)*(path?1:/* a whole yard of it, in full sun, wants to be a shade darker than a path */.68);return was&&own&&sum>0?was.clone().multiplyScalar(3*k/sum):new T.Color(k,k,k);}
/** Ground seen from above: two copies of the picture at different sizes and turns, mixed by noise so that no repeat shows. */
function groundMaterial(map:T.Texture,bumps:T.Texture,size:number,field:boolean,edge:number,was:T.Color|null,yard=.84,tone=false){
 const m=new T.MeshStandardMaterial({/* grass a little greener than its picture, to stand up to the warm sun */color:field?0xecfff4:pavedColour(was,yard,tone,edge>0),roughness:.95,metalness:0,transparent:edge>0});m.customProgramCacheKey=()=>'look-ground-'+field+(edge>0);
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,{lookMap:{value:map},lookBumps:{value:bumps},lookSize:{value:1/size},lookEdge:{value:edge}});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vLook;varying vec2 vLookUv;').replace('#include <begin_vertex>','#include <begin_vertex>\nvLook=(modelMatrix*vec4(position,1.)).xz;vLookUv=uv;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vLook;varying vec2 vLookUv;uniform sampler2D lookMap;uniform sampler2D lookBumps;uniform float lookSize;uniform float lookEdge;\n'+NOISE)
   .replace('#include <map_fragment>','vec2 lookA=vLook*lookSize,lookB=mat2(.83,.56,-.56,.83)*vLook*lookSize*.47+.31;float lookBig=lookNoise(vLook*.16),lookMid=lookNoise(vLook*.9+7.),lookOld=smoothstep(.55,.95,lookNoise(vLook*.55+31.)*.6+lookNoise(vLook*2.3)*.4);vec3 lookC=mix(texture2D(lookMap,lookA).rgb,texture2D(lookMap,lookB).rgb,smoothstep(.3,.7,lookMid*.45+lookBig*.55));diffuseColor.rgb*=lookC*mix(.82,1.12,lookBig)*mix(.94,1.05,lookMid);'
    +(!field?'diffuseColor.rgb*=1.-.12*lookOld;'+(edge>0?'float lookIn=min(vLookUv.y,1.-vLookUv.y)*lookEdge;diffuseColor.a*=smoothstep(.02,.14,lookIn-.16*lookNoise(vLook*5.)-.1*lookMid);':''):'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.5,1.12,1.05),lookOld*.55);'))
   .replace('#include <roughnessmap_fragment>','vec3 lookG=texture2D(lookBumps,lookA).rgb;float roughnessFactor='+(!field&&!edge?'mix(.9,1.,lookG.b)'/* or it glares white looking towards the sun */:'lookG.b')+';')
   .replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(lookG.r*2.-1.,1.,lookG.g*2.-1.,0.)).xyz);');};
 return m;
}
/** Kit with no picture on it gets one from its own shape: a grain on paint, a brushed finish on metal, and dirt where it meets the ground. */
function kitMaterial(from:T.MeshStandardMaterial,grain:T.Texture,bare:boolean,dirt:number){
 const m=from.clone(),metal=m.metalness>.3;m.customProgramCacheKey=()=>'look-kit-'+metal+bare+dirt;if(metal)m.metalness=Math.min(.9,m.metalness+.15);
 m.onBeforeCompile=s=>{s.uniforms.lookKit={value:grain};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vLookP;varying vec3 vLookN;varying float vLookY;').replace('#include <begin_vertex>','#include <begin_vertex>\nvLookP=position;vLookN=normal;vLookY=(modelMatrix*vec4(position,1.)).y;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vLookP;varying vec3 vLookN;varying float vLookY;uniform sampler2D lookKit;uniform mat3 normalMatrix;')
   .replace('#include <color_fragment>','#include <color_fragment>\nvec3 lookW=abs(vLookN);bool lookX=lookW.x>lookW.y&&lookW.x>lookW.z,lookU=!lookX&&lookW.y>lookW.z;vec3 lookG=texture2D(lookKit,(lookX?vLookP.zy:lookU?vLookP.xz:vLookP.xy)*2.3).rgb;'
    +(bare?'float lookSteel=smoothstep(.16,.34,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));':'float lookSteel='+(metal?'1.':'0.')+';')
    +'float lookDirt=(1.-smoothstep(.02,.34,vLookY+(lookG.b-.5)*.3))*'+dirt.toFixed(2)+';diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.088,.058),lookDirt);')
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(roughness+(lookG.b-.5)*mix(.18,.5,lookSteel)+lookDirt*.6'+(bare?'+mix(.2,-.16,lookSteel)':'')+',.12,1.);')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor='+(bare?'mix(metalness,.85,lookSteel)':'metalness')+'*(1.-lookDirt);')
   .replace('#include <normal_fragment_maps>','vec2 lookT=(lookG.rg*2.-1.)*(1.-lookSteel);normal=normalize(normal+normalMatrix*(lookX?vec3(0.,lookT.y,lookT.x):lookU?vec3(lookT.x,0.,lookT.y):vec3(lookT,0.))*faceDirection);');};
 return m;
}
/** Darkens what is under it and never lightens anything. */
const shade=(map:T.Texture,k=1)=>new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,fog:false,toneMapped:false,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.DstColorFactor,blendDst:T.ZeroFactor,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-k});
/** A soft dark patch, drawn as the shadow of a box that is off the paper: every browser can blur that. */
const patch=(g:CanvasRenderingContext2D,x:number,y:number,hw:number,hh:number,yaw:number,blur:number,dark:number)=>{g.save();g.shadowColor='rgba(24,26,20,'+dark+')';g.shadowBlur=blur;g.shadowOffsetX=4000;g.translate(x-4000,y);g.rotate(yaw);g.fillStyle='#000';g.fillRect(-hw,-hh,hw*2,hh*2);g.restore();};
const paper=(w:number,h:number)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d')!;g.fillStyle='#fff';g.fillRect(0,0,w,h);return g;};
const picture=(g:CanvasRenderingContext2D)=>{const t=new T.CanvasTexture(g.canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;};
function stillShade(feet:readonly Foot[]){
 let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(const f of feet){const r=Math.hypot(f.hx,f.hz)+1;x0=Math.min(x0,f.x-r);x1=Math.max(x1,f.x+r);z0=Math.min(z0,f.z-r);z1=Math.max(z1,f.z+r);}
 const per=22,g=paper(Math.ceil((x1-x0)*per),Math.ceil((z1-z0)*per));for(const f of feet)for(const [grow,blur,dark] of [[.1,14,.36],[-.02,5,.42]])patch(g,(f.x-x0)*per,(f.z-z0)*per,(f.hx+grow)*per,(f.hz+grow)*per,-f.yaw,blur,dark);
 const map=picture(g),m=new T.Mesh(new T.PlaneGeometry(x1-x0,z1-z0).rotateX(-Math.PI/2),shade(map));m.position.set((x0+x1)/2,.009,(z0+z1)/2);m.renderOrder=-2;return {m,map};
}
/** All the marks on one thing, in one go. */
function markMesh(list:readonly Mark[],map:T.Texture){
 const pos:number[]=[],nor:number[]=[],uv:number[]=[],ix:number[]=[],p=V(),e=new T.Euler(),q=new T.Quaternion(),lay=new T.Quaternion();
 list.forEach((k,i)=>{const face=k.face??'up',n=face==='up'?V(0,1,0):V(face==='left'?-1:1,0,0),cell=MARKS.indexOf(k.mark),col=cell%4,row=cell>>2;lay.setFromEuler(face==='up'?e.set(-Math.PI/2,0,0):e.set(0,face==='left'?-Math.PI/2:Math.PI/2,0));q.setFromAxisAngle(n,k.turn??0).multiply(lay);
  for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){p.set(a*k.size[0]/2,b*k.size[1]/2,0).applyQuaternion(q);pos.push(p.x+k.at[0],p.y+k.at[1]+(face==='up'?i*.0004:0),p.z+k.at[2]);nor.push(n.x,n.y,n.z);uv.push((col+(a+1)/2)/4,1-(row+(1-b)/2)/3);}ix.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);});
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
 const m=new T.Mesh(g,new T.MeshStandardMaterial({map,transparent:true,opacity:.62,roughness:.92,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.receiveShadow=true;m.renderOrder=-1;return m;
}
export class DayLook{
 private on=new Set<LookStep>();private want:Set<LookStep>;private low=false;private root=new T.Group();private light:SiteLook;private mine:boolean;private grounds:readonly Ground[];private swaps:{mesh:T.Mesh;was:T.Material;now:T.Material;/** the same two with air round them */airWas?:T.Material;airNow?:T.Material}[]=[];private air=breeze();private flags;private still:T.Mesh|null;private blob:T.InstancedMesh;private marks:T.Mesh[]=[];private gone:{dispose():void}[]=[];
 private at=V();private size=V();private m=new T.Matrix4();private q=new T.Quaternion();
 constructor(private o:LookScene,art:LookArt,steps:Iterable<LookStep>){
  this.want=new Set(steps);o.scene.userData.look=this;o.scene.add(this.root);this.mine=!(o.light instanceof SiteLook);this.light=o.light instanceof SiteLook?o.light:new SiteLook(o.scene,o.renderer,{...o.light,steps:[]});this.grounds=o.grounds??findGround(o.scene);
  const s=o.still.length?stillShade(o.still):null;this.still=s?.m??null;if(s)this.root.add(s.m);const g=paper(64,64);patch(g,32,32,17,17,0,17,.62);const map=picture(g);this.blob=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),shade(map,2),o.moving);this.blob.frustumCulled=false;this.blob.renderOrder=-2;this.root.add(this.blob);
  if(o.ground.length){const k=markMesh(o.ground,art.marks);this.root.add(k);this.marks.push(k);}for(const t of o.on){const k=markMesh(t.marks,art.marks);t.to.add(k);this.marks.push(k);}
  const swap=(mesh:T.Mesh,now:T.Material)=>this.swaps.push({mesh,was:mesh.material as T.Material,now}),made=new Map<T.Material,T.Material>();
  /* How light a lane or a bay is goes by the yard it is laid in, the biggest piece there is. */const size=new T.Vector3(),paint=(g:Ground)=>(g.mesh.material as T.MeshStandardMaterial).color,area=(g:Ground)=>{g.mesh.geometry.boundingBox??g.mesh.geometry.computeBoundingBox();g.mesh.geometry.boundingBox!.getSize(size).multiply(g.mesh.scale);return size.x*Math.max(size.y,size.z);},yard=this.grounds.filter(g=>g.kind==='tarmac'&&!g.edge).sort((a,b)=>area(b)-area(a))[0],main=yard?paint(yard):null,light=Math.max(.84,main?main.r+main.g+main.b:0);
  for(const g of this.grounds){const f=g.kind==='field';swap(g.mesh,groundMaterial(f?art.field:art.tarmac,f?art.fieldBumps:art.tarmacBumps,f?2.6:1.9,f,g.edge??0,g.edge?null:paint(g),light,g!==yard));}
  for(const [roots,bare,dirt] of [[o.cases,true,.3],[o.clean,false,0],[o.kit,false,.36]] as const)for(const r of roots)r.traverse(x=>{if(!(x instanceof T.Mesh)||x instanceof T.InstancedMesh||x instanceof T.SkinnedMesh||!x.layers.mask||!(x.material instanceof T.MeshStandardMaterial)||x.material.map||x.material.transparent||x.material.flatShading||this.swaps.some(k=>k.mesh===x))return;let n=made.get(x.material);if(!n)made.set(x.material,n=kitMaterial(x.material,art.kit,bare,dirt));swap(x,n);});
  // Thin things: whole trees, and only the cloth of a tent.
  const thin=new Map<T.Material,T.Material>(),air=(m:T.Material,kind:'leaf'|'canvas')=>{let n=thin.get(m);if(!n)thin.set(m,n=airy(m as T.MeshStandardMaterial,kind,this.air));return n;};for(const l of o.leaves){const m=l.material as T.Material,a=air(m,'leaf');this.swaps.push({mesh:l,was:m,now:m,airWas:a,airNow:a});}for(const k of this.swaps)if(!k.airWas&&k.was instanceof T.MeshStandardMaterial&&markCanvas(k.mesh,o.tents)){k.airWas=air(k.was,'canvas');k.airNow=air(k.now,'canvas');}
  this.flags=flags(o.flags,this.air);this.root.add(this.flags.root);this.gone.push(this.flags,...thin.values());
  this.gone.push(map,...Object.values(art));if(s)this.gone.push(s.map);this.wear();
 }
 /** What is asked for. Easing on a slow phone is separate, and always wins. */
 set(steps:Iterable<LookStep>){this.want=new Set(steps);this.wear();}
 /** Once a frame, straight after the job's own quality check: at its lowest the job looks as it did before. */
 ease(level:string|undefined){const low=level==='low';if(low!==this.low){this.low=low;this.wear();}}
 get steps():readonly LookStep[]{return [...this.on];}
 private wear(){
  const on=this.on=new Set(this.low?[]:this.want);if(this.mine)this.light.set([...on].filter((s):s is LightStep=>s==='sky'||s==='shadows'||s==='grade'));
  this.blob.visible=on.has('contact');if(this.still)this.still.visible=on.has('contact');for(const m of this.marks)m.visible=on.has('decals');
  const wind=on.has('wind'),glow=on.has('glow'),airy=wind||glow;this.air.lookWind.value=wind?1:0;this.air.lookGlow.value=glow?1:0;this.flags.root.visible=airy;
  for(const s of this.swaps)s.mesh.material=on.has('materials')?airy&&s.airNow||s.now:airy&&s.airWas||s.was;/* A path with broken edges is laid over the grass. */if(this.grounds.some(g=>g.edge))for(const g of this.grounds)g.mesh.renderOrder=on.has('materials')?g.edge?-3:-4:0;
 }
 /** After the job has placed its own sun: fit the shadow round what is on screen, and keep it still while the picture moves. */
 step(camera:T.Camera,at:{x:number;z:number},things:readonly Moving[]){
  if(this.mine)this.light.step(camera,at);if(this.on.has('wind'))this.air.lookTime.value=this.o.calm?1.3:performance.now()/1000%3600;
  if(this.on.has('contact')){let n=0;for(const o of things){if(!o.show||o.y>.3||n>=this.o.moving)continue;/* Fades by shrinking as it leaves the ground. */const k=1-o.y/.3*.6;this.blob.setMatrixAt(n++,this.m.compose(this.at.set(o.x,o.y+.013,o.z),this.q.setFromAxisAngle(T.Object3D.DEFAULT_UP,o.yaw),this.size.set(o.hx*1.75*k,1,o.hz*1.75*k)));}this.blob.count=n;this.blob.instanceMatrix.needsUpdate=true;}
 }
 render(camera:T.Camera){this.light.render(camera);}
 /** Puts the job back as it was, then lets go of everything made here. */
 dispose(){this.want.clear();this.wear();if(this.mine)this.light.dispose();delete this.o.scene.userData.look;for(const m of this.marks){m.geometry.dispose();(m.material as T.Material).dispose();m.removeFromParent();}for(const m of [this.still,this.blob]){if(!m)continue;m.geometry.dispose();(m.material as T.Material).dispose();}this.blob.dispose();for(const n of new Set(this.swaps.filter(s=>s.now!==s.was).map(s=>s.now)))n.dispose();for(const g of this.gone)g.dispose();this.root.removeFromParent();}
}

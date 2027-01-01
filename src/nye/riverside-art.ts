import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {compactPlantProp,disposePlantTree,loadPlantArt} from '../plant/native-plant';
import {KIT_MODEL_URLS} from '../truss/kit-bench';
import type {ProlightKitId} from '../truss/prolight-kit';
import type {ColourWave} from '../render/colour-wave';
import {EYE_CENTRE,EYE_RADIUS} from './nye-finale';
/** Original exterior-only game artwork for the riverside shift. The flame unit
 * is a plain black housing on a wheeled carrier with a blank face: no brand,
 * no workings, nothing to operate. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const paint=(color:number,metalness=.12,roughness=.62)=>new T.MeshStandardMaterial({color,metalness,roughness});
const BLACK=paint(0x1d2127,.3,.5),STEEL=paint(0xa9b4bc,.72,.34),RUBBER=paint(0x14171a,.02,.9),RED=paint(0xc7352c,.1,.45),YELLOW=paint(0xefc23a,.1,.55),MAT=paint(0x2a2f34,.02,.95),EDGE=paint(0xd9b23a,.05,.8);
export function box(g:T.Object3D,m:T.Material,w:number,h:number,d:number,x=0,y=0,z=0,round=0){const o=new T.Mesh(round?new RoundedBoxGeometry(w,h,d,2,round):new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);return o;}
export function bar(g:T.Object3D,m:T.Material,a:T.Vector3,b:T.Vector3,r=.018){const d=b.clone().sub(a),o=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),10),m);o.position.copy(a).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());o.castShadow=true;g.add(o);return o;}
export const castor=(g:T.Object3D,x:number,z:number,r=.055)=>{const w=new T.Mesh(new T.CylinderGeometry(r,r,.045,16),RUBBER);w.rotation.z=Math.PI/2;w.position.set(x,r,z);g.add(w);box(g,STEEL,.07,.05,.07,x,r*2,z);};
/** Every piece rolls towards its own +z, pushed by a handle at -z. */
export type Handle=Readonly<{back:number;height:number;half:number}>;
export const HANDLES:Readonly<Record<'dolly'|'flame',Handle>>={dolly:{back:.49,height:.98,half:.24},flame:{back:.27,height:.94,half:.13}};

/** All numbers on one sheet, so 27 plates cost one texture and one material. */
export class NumberPlates{
 private readonly map:T.CanvasTexture;readonly material:T.MeshBasicMaterial;
 constructor(private readonly labels:readonly string[]){
  const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d')!;x.textAlign='center';x.textBaseline='middle';x.font='900 46px system-ui';
  labels.forEach((t,i)=>{const u=i%8*64,v=Math.floor(i/8)*64;x.fillStyle='#f3f1e6';x.fillRect(u,v,64,64);x.fillStyle='#14202c';x.fillText(t,u+32,v+35);});
  this.map=new T.CanvasTexture(c);this.map.colorSpace=T.SRGBColorSpace;this.map.anisotropy=4;this.material=new T.MeshBasicMaterial({map:this.map,color:0xdfe3e6});
 }
 plate(label:string,size:number){const i=this.labels.indexOf(label),g=new T.PlaneGeometry(size,size),uv=g.getAttribute('uv') as T.BufferAttribute,u=i%8/8,v=1-Math.floor(i/8)/4-.25;for(let k=0;k<4;k++)uv.setXY(k,u+uv.getX(k)/8,v+uv.getY(k)/4);return new T.Mesh(g,this.material);}
 dispose(){this.map.dispose();this.material.dispose();}
}
export const settle=(root:T.Object3D)=>{compactPlantProp(root,true);root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});return root;};

/** One of the Blender models, melted down to a shiny part, a dull part and a lit
 * part. Dozens stand on site at once, and a phone pays for every separate piece. */
export async function kitArt(id:ProlightKitId):Promise<T.Object3D>{
 const scene=await loadPlantArt(KIT_MODEL_URLS[id]),parts:Record<'dull'|'shiny'|'lit',T.BufferGeometry[]>={dull:[],shiny:[],lit:[]},g=new T.Group();scene.updateMatrixWorld(true);
 scene.traverse(o=>{if(!(o instanceof T.Mesh))return;const m=o.material as T.MeshStandardMaterial,lit=m.emissiveIntensity>0&&m.emissive.getHex()>0,geo=new T.BufferGeometry(),n=o.geometry.attributes.position.count,c=lit?m.emissive:m.color,colour=new Float32Array(n*3);
  for(let i=0;i<n;i++)colour.set([c.r,c.g,c.b],i*3);geo.setAttribute('position',o.geometry.attributes.position.clone());geo.setAttribute('normal',o.geometry.attributes.normal.clone());geo.setAttribute('color',new T.BufferAttribute(colour,3));geo.setIndex(o.geometry.index!.clone());geo.applyMatrix4(o.matrixWorld);parts[lit?'lit':m.metalness>.5?'shiny':'dull'].push(geo);});
 const paint={dull:new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.15}),shiny:new T.MeshStandardMaterial({vertexColors:true,roughness:.32,metalness:.72}),lit:new T.MeshBasicMaterial({vertexColors:true})};
 for(const key of ['dull','shiny','lit'] as const)if(parts[key].length){const m=new T.Mesh(mergeGeometries(parts[key]),paint[key]);m.castShadow=key!=='lit';m.receiveShadow=true;g.add(m);}
 disposePlantTree(scene);return g;
}
/** Rolled: a bundle across the arms. Flat: laid along x. */
export const MAT_SIZE={length:5.06,width:1.24,roll:.15} as const;
export function matArt(){
 const root=new T.Group(),roll=new T.Group(),flat=new T.Group(),{length:l,width:w,roll:r}=MAT_SIZE;
 const c=new T.Mesh(new T.CylinderGeometry(r,r,w,20),MAT);c.rotation.z=Math.PI/2;roll.add(c);for(const x of [-.34,.34]){const s=new T.Mesh(new T.CylinderGeometry(r+.006,r+.006,.05,20),EDGE);s.rotation.z=Math.PI/2;s.position.x=x;roll.add(s);}
 box(flat,MAT,l,.014,w,l/2,.008,0).castShadow=false;for(const z of [-w/2+.04,w/2-.04])box(flat,EDGE,l,.004,.05,l/2,.017,z).castShadow=false;
 flat.visible=false;roll.traverse(o=>o.castShadow=true);root.add(roll,flat);return {root,roll,flat};
}

/** Radio headset for the Pyro Crew: big ear cups under the hard hat and a short boom. */
export function headset():T.Object3D{const g=new T.Group();for(const x of [-1,1]){const c=new T.Mesh(new T.CylinderGeometry(.043,.046,.035,14),BLACK);c.rotation.z=Math.PI/2;c.position.set(x*.112,1.552,.004);g.add(c);box(g,RED,.006,.03,.03,x*.131,1.552,.004);}bar(g,BLACK,V(.115,1.535,.02),V(.055,1.478,.108),.006);return g;}
export function vanRamp(length:number,rise:number,width:number):T.Object3D{const g=new T.Group(),l=Math.hypot(length,rise),deck=box(g,paint(0x8d979f,.6,.5),l,.045,width,0,0,0);for(const z of [-1,1])box(g,YELLOW,l,.05,.05,0,.008,z*(width/2-.025));for(let i=1;i<12;i++)box(g,STEEL,.025,.012,width-.14,-l/2+i*l/12,.027,0);deck.receiveShadow=true;settle(g);return g;}

/** Rule 87: how many pods the big wheel has, here and in every other job that shows it. */
export const PODS=32;
/** The big wheel: rim, spokes, legs and its pods in a few draws. */
export function eyeArt(wave:ColourWave){
 const g=new T.Group(),span={foot:EYE_CENTRE-EYE_RADIUS,top:EYE_CENTRE+EYE_RADIUS,left:-EYE_RADIUS,right:EYE_RADIUS},metal=wave.light(paint(0xe3e8ec,.45,.35),{...span,gain:.42}),tmp=new T.Object3D();
 for(const z of [-.36,.36]){const o=new T.Mesh(new T.TorusGeometry(EYE_RADIUS,.11,8,96),metal);o.position.set(0,EYE_CENTRE,z);g.add(o);}
 const spokes:number[]=[];for(let i=0;i<32;i++){const a=i/16*Math.PI,x=Math.sin(a)*EYE_RADIUS,y=EYE_CENTRE-Math.cos(a)*EYE_RADIUS;spokes.push(0,EYE_CENTRE,-.3,x,y,-.36,0,EYE_CENTRE,.3,x,y,.36);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(spokes,3));g.add(new T.LineSegments(geo,wave.light(new T.LineBasicMaterial({color:0x8d9cab,transparent:true,opacity:.6}),{...span,gain:.35})));
 const hub=new T.Mesh(new T.CylinderGeometry(.62,.62,1.5,24),metal);hub.rotation.x=Math.PI/2;hub.position.set(0,EYE_CENTRE,-.2);g.add(hub);
 for(const x of [-4.6,4.6]){bar(g,metal,V(x,0,-5.6),V(x*.06,EYE_CENTRE,-.7),.22);box(g,paint(0x59636d),1.1,.35,1.1,x,.17,-5.6);}
 const pods=new T.InstancedMesh(new T.SphereGeometry(1,20,12).scale(1.2,.68,.58),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.82}),PODS);
 for(let i=0;i<PODS;i++){const a=i/PODS*Math.PI*2;tmp.position.set(Math.sin(a)*EYE_RADIUS,EYE_CENTRE-Math.cos(a)*EYE_RADIUS,0);tmp.updateMatrix();pods.setMatrixAt(i,tmp.matrix);pods.setColorAt(i,new T.Color(0x4d6b86));}
 g.add(pods);return {group:g,pods};
}

/** How high flame `i` of `n` stands, `t` seconds after its cue: all up, a chase,
 * odds and evens, out from the middle and back, then all of them three times. */
export function flamePattern(cue:number,t:number,i:number,n:number):number{
 const mid=(n-1)/2,hit=(at:number,hold=.45)=>{const u=t-at;return u<0?0:u<.07?u/.07:u<hold?1:Math.max(0,1-(u-hold)/.3);};
 return cue===0?hit(0,.9):cue===1?hit(i*.08,.3):cue===2?Math.max(hit(i%2*.55),hit(1.1+(i+1)%2*.55)):cue===3?Math.max(hit(Math.abs(i-mid)*.11,.3),hit(1.2+(mid-Math.abs(i-mid))*.11,.3)):Math.max(hit(0,.35),hit(.75,.35),hit(1.5,1.3));
}
export function flameJets(places:readonly T.Vector3[],size=1){
 const geo=new T.PlaneGeometry(1,1,1,1).translate(0,.5,0),strength=new Float32Array(places.length),seed=new Float32Array(places.length).map((_,i)=>i*7.31);
 const mesh=new T.InstancedMesh(geo,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,side:T.DoubleSide,uniforms:{time:{value:0},size:{value:size}},
  vertexShader:`uniform float size;attribute float strength;attribute float seed;varying vec2 p;varying float s;varying float k;
  void main(){p=uv;s=strength;k=seed;vec3 base=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vec3 side=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));
  float h=5.6*(.35+.65*s);vec3 w=base+(side*position.x*1.75+vec3(0.,position.y*h,0.))*size;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fragmentShader:`uniform float time;varying vec2 p;varying float s;varying float k;
  float hash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
  void main(){if(s<.01)discard;float y=p.y;vec2 q=vec2(p.x*4.+k,y*4.5-time*5.2);float n=noise(q)*.62+noise(q*2.3+4.)*.38;
  float x=(p.x-.5)*2.+(n-.5)*.75*y;float body=.10+.62*pow(y,.62)*(1.-.45*y);float edge=1.-smoothstep(body*.35,body,abs(x)+(n-.5)*.38*y);
  float top=1.-smoothstep(.45,1.,y+(1.-n)*.42);float a=edge*top*s;vec3 c=mix(vec3(1.,.20,.02),vec3(1.,.62,.12),smoothstep(.15,.65,a));c=mix(c,vec3(1.,.93,.66),smoothstep(.62,1.,a)*(1.-y*.7));
  gl_FragColor=vec4(c*a*1.35,a);
  #include <colorspace_fragment>
  }`}),places.length);
 geo.setAttribute('strength',new T.InstancedBufferAttribute(strength,1).setUsage(T.DynamicDrawUsage));geo.setAttribute('seed',new T.InstancedBufferAttribute(seed,1));
 const o=new T.Object3D();places.forEach((p,i)=>{o.position.copy(p);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);});mesh.frustumCulled=false;mesh.renderOrder=5;mesh.visible=false;
 return {mesh,set(t:number,level:(i:number)=>number){(mesh.material as T.ShaderMaterial).uniforms.time.value=t;let on=false;for(let i=0;i<strength.length;i++){strength[i]=level(i);on||=strength[i]>.01;}geo.getAttribute('strength').needsUpdate=true;mesh.visible=on;}};
}
/** One soft beam per light, all in one draw. */
export function beamMesh(count:number){
 const geo=new T.CylinderGeometry(1,.05,1,14,1,true).translate(0,.5,0),mesh=new T.InstancedMesh(geo,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false,uniforms:{level:{value:0}},
  vertexShader:'varying float y;varying vec3 c;void main(){y=uv.y;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float level;varying float y;varying vec3 c;void main(){gl_FragColor=vec4(c,level*.34*pow(1.-y,1.7));\n#include <colorspace_fragment>\n}'}),count);
 mesh.frustumCulled=false;mesh.renderOrder=3;mesh.visible=false;const col=new T.Color();for(let i=0;i<count;i++)mesh.setColorAt(i,col);return mesh;
}
/** Radians every beam leans out over the water, away from the wheel. */
const LEAN=.2;
/** Two soft beams from every dolly. */
export function lightBeams(places:readonly T.Vector3[]){
 const mesh=beamMesh(places.length*2),o=new T.Object3D(),col=new T.Color();
 return {mesh,set(level:number,t:number,colour:(phase:number,target:T.Color,x:number)=>void,on:(i:number)=>boolean){mesh.visible=level>.01;if(!mesh.visible)return;(mesh.material as T.ShaderMaterial).uniforms.level.value=level;
  places.forEach((p,i)=>{for(const k of [0,1]){const n=i*2+k;o.position.set(p.x+(k?.19:-.19),p.y,p.z);o.rotation.set(LEAN+.16*Math.sin(t*.9+i*.7+k),0,(k?-1:1)*.2+.34*Math.sin(t*.7+i*.55));const len=on(i)?17:.001;o.scale.set(on(i)?1.15:.001,len,on(i)?1.15:.001);o.updateMatrix();mesh.setMatrixAt(n,o.matrix);colour((i/places.length+k*.3)%1,col,o.position.x);mesh.setColorAt(n,col);}});mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.needsUpdate=true;}};
}

/** One big round light: the head that tilts, pointing up its own +y, and the yoke
 * it hangs in, both about the pivot. The long rig and the pod units share it. */
export function lightHead(shell:T.Material,black:T.Material,lens:T.Material){
 const head=new T.Group();
 const barrel=new T.Mesh(new T.LatheGeometry([[0,-.2],[.1,-.2],[.145,-.13],[.16,0],[.15,.17],[.165,.2],[.165,.27],[.14,.27]].map(([r,y])=>new T.Vector2(r,y)),22),shell);head.add(barrel);
 for(const y of [-.08,-.03,.02])box(head,black,.336,.018,.2,0,y,0);const glass=new T.Mesh(new T.CircleGeometry(.14,24),lens);glass.rotation.x=-Math.PI/2;glass.position.y=.262;head.add(glass);compactPlantProp(head,true);
 const yoke=new T.Group();for(const x of [-.205,.205])box(yoke,shell,.05,.33,.13,x,-.09,0,.015);box(yoke,shell,.46,.05,.16,0,-.235,0,.015);compactPlantProp(yoke,true);
 return {head,yoke};
}
/** The long light rig, facing +z, out over the river. The lights hang their
 * heads while the power is off, and lift and swing once it is on. */
export function lightRig(length:number,count:number,lean=LEAN){
 const root=new T.Group(),body=new T.Group(),black=paint(0x171a1f,.5,.45),frame=paint(0x9aa5ad,.42,.6),shell=paint(0x1c2026,.4,.3),screen=new T.MeshBasicMaterial({color:0x9fd2ff}),y0=.7,y1=1.02,half=length/2,gap=length/count,at=(i:number)=>(i-(count-1)/2)*gap,D=.16;
 // Box truss: four long tubes with a cross in every bay, front, back, top and bottom.
 for(const y of [y0,y1])for(const z of [-D,D])bar(body,black,V(-half,y,z),V(half,y,z),.026);
 const bays=Math.round(length/.32),bay=length/bays;
 for(let i=0;i<=bays;i++){const x=-half+i*bay;for(const z of [-D,D])bar(body,black,V(x,y0,z),V(x,y1,z),.011);for(const y of [y0,y1])bar(body,black,V(x,y,-D),V(x,y,D),.011);
  if(i<bays)for(const z of [-D,D]){bar(body,black,V(x,y0,z),V(x+bay,y1,z),.011);bar(body,black,V(x,y1,z),V(x+bay,y0,z),.011);}}
 // The wheeled frame it stands on.
 for(const z of [-.4,.4])box(body,frame,length*.94,.06,.06,0,.17,z);
 for(const x of [-half*.9,-half*.3,half*.3,half*.9]){box(body,frame,.06,.05,.8,x,.17,0);for(const z of [-D,D])bar(body,frame,V(x,.17,z),V(x,y0,z),.024);}
 for(const x of [-half*.86,0,half*.86])for(const z of [-.4,.4])castor(body,x,z);
 // Foot and turntable of each light, with a small square unit between.
 const top=y1+.026;
 for(let i=0;i<count;i++){const x=at(i);box(body,shell,.38,.13,.32,x,top+.065,0,.025);box(body,screen,.1,.035,.006,x,top+.07,.163);
  if(i<count-1){box(body,shell,gap*.42,.2,.24,x+gap/2,top+.13,0,.02);box(body,black,gap*.36,.13,.01,x+gap/2,top+.135,.122);}}
 // Cable off one end into the rig's own covered power case.
 box(body,black,.62,.46,.5,-half+.3,.26,.72,.05);bar(body,RUBBER,V(-half+.02,y0,.1),V(-half+.05,.44,.6),.03);bar(body,RUBBER,V(-half+.06,y1,.05),V(-half+.12,.46,.62),.022);
 settle(body);root.add(body);
 // The heads and yokes tilt together, one draw for each material.
 const lens=new T.MeshBasicMaterial({color:0xffffff}),pivot=top+.13+.24,{head,yoke}=lightHead(shell,black,lens);
 const many=(g:T.Object3D)=>(g.children as T.Mesh[]).map(m=>{const n=new T.InstancedMesh(m.geometry,m.material as T.Material,count);n.castShadow=m.material!==lens;n.receiveShadow=true;n.frustumCulled=false;root.add(n);return n;});
 const heads=many(head),yokes=many(yoke),beams=beamMesh(count),o=new T.Object3D(),col=new T.Color(),dim=new T.Color(0x3a4658);root.add(beams);
 for(let i=0;i<count;i++){o.position.set(at(i),pivot,0);o.updateMatrix();for(const m of yokes)m.setMatrixAt(i,o.matrix);}
 const glassMesh=heads.find(m=>m.material===lens)!;let was=NaN;
 return {root,/** `level` 0 is off. Leaves the drawing alone while nothing has changed. */
  set(level:number,t:number,colour:(phase:number,target:T.Color,x:number)=>void){
   if(level<.004){if(was===0)return;level=0;}was=level;const up=Math.min(1,level/.3),lift=up*up*(3-2*up);beams.visible=level>.01;(beams.material as T.ShaderMaterial).uniforms.level.value=level;
   for(let i=0;i<count;i++){const tilt=2.25*(1-lift)+lift*(lean+.2*Math.sin(t*.8+i*.6)),sway=lift*(.3*Math.sin(t*.6+i*.5)+(i-(count-1)/2)*.09);
    o.position.set(at(i),pivot,0);o.rotation.set(tilt,0,-sway);o.scale.set(1,1,1);o.updateMatrix();for(const m of heads)m.setMatrixAt(i,o.matrix);
    colour(i/count,col,at(i));beams.setColorAt(i,col);glassMesh.setColorAt(i,col.lerp(dim,1-lift));o.translateY(.27);o.scale.set(1.35,19,1.35);o.updateMatrix();beams.setMatrixAt(i,o.matrix);}
   for(const m of [...heads,beams])m.instanceMatrix.needsUpdate=true;beams.instanceColor!.needsUpdate=true;glassMesh.instanceColor!.needsUpdate=true;}};
}

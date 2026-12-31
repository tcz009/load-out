import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {beginnerHerasInventory} from '../barrier/heras-crew-art';
import {loadPlantArt} from '../plant/native-plant';
import {WAVE_GLSL,ease,type ColourWave} from '../render/colour-wave';
import type {NyeFinale} from './nye-finale';
import {POD_COUNT} from './nye-state';
import {beamMesh,box,settle} from './riverside-art';
import {cityWall,flightCase} from './wheelie-art';
import {CREEP} from './wheelie-plan';
/** The end of the loading: a few steps back along the river wall, to see the whole wheel come on. One colour wave runs
 * over the wheel, the wall, the ground, the smoke and the water next to it. The bank runs along x, the river is on the
 * +z side, and the wheel stands in the river with its foot straight ahead. No real place, name or landmark. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),PI=Math.PI,R=25,HUB=29.5,PLANE=5.2,EYE=V(-51,1.68,-.75),RAIL=1.15,LAMPS=[-39.2,-37.5,-35.8],RIVER=-2.6;
const paint=(color:number,metalness=.12,roughness=.62)=>new T.MeshStandardMaterial({color,metalness,roughness});
const rod=(a:T.Vector3,b:T.Vector3,r:number,n=5)=>{const d=b.clone().sub(a);return new T.CylinderGeometry(r,r,d.length(),n,1,true).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize())).translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);};
const join=(g:T.BufferGeometry[],m:T.Material)=>{const o=new T.Mesh(mergeGeometries(g)!,m);g.forEach(q=>q.dispose());return o;};
/** Long enough to see every pod come on, short enough not to wait for. */
export const WALL_TIME=9;
export const loadWall=()=>loadPlantArt(PUBLIC_BASE_URL+'assets/festival-kit/models/crowd-barrier-mesh.glb');
export class RiverWall{
 readonly scene=new T.Scene();private readonly pods:T.InstancedMesh;private readonly spin=new T.Group();private readonly beams=beamMesh(POD_COUNT);private readonly lines:T.Mesh[]=[];private readonly near=new T.PointLight(0xffffff,0,34,1.5);private readonly clock={value:0};private readonly own=new T.Color();private readonly tint=new T.Color();private readonly white=new T.Color(0xffffff);private readonly dark=new T.Color(0);private follow=0;private last=0;
 /** Midnight's own fireworks, lent for this picture: small, up behind the wheel. */private readonly sky=new T.Group();
 constructor(private readonly wave:ColourWave,private readonly finale:NyeFinale,unit:T.Object3D,barrier:T.Object3D){
  const {scene}=this,g=new T.Group(),glow={foot:HUB-R,top:HUB+R,left:-R,right:R};scene.background=new T.Color(0x050917);scene.add(g,new T.HemisphereLight(0x8fa6d8,0x2a2433,.75),this.near);
  const moon=new T.DirectionalLight(0xdfe6ff,.55);moon.position.set(-60,30,-22);scene.add(moon);this.near.position.set(LAMPS[1]+2.6,2.1,.5);
  // The rim: two rings and a third outside them, laced together, with a pod to every length.
  const steel=wave.light(paint(0xaeb6c8,.35,.5),{...glow,gain:.95}) as T.MeshStandardMaterial,parts:T.BufferGeometry[]=[],at=(a:number,r:number,z:number)=>V(Math.sin(a)*r,-Math.cos(a)*r,z);
  for(let i=0;i<64;i++){const a=i/32*PI,b=(i+1)/32*PI,m=(a+b)/2;for(const z of [-.8,.8]){parts.push(rod(at(a,R,z),at(b,R,z),.12,6),rod(at(a,R,z),at(m,R-1.7,0),.055,4),rod(at(m,R-1.7,0),at(b,R,z),.055,4));}parts.push(rod(at(m-PI/32,R-1.7,0),at(m+PI/32,R-1.7,0),.12,6),rod(at(a,R,-.8),at(b,R,.8),.045,4));}
  this.spin.add(join(parts,steel));const wires:number[]=[];for(let i=0;i<32;i++){const p=at(i/16*PI,R-1.7,0);wires.push(0,0,i%2?-1.2:1.2,p.x,p.y,0);}
  const web=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(wires,3)),wave.light(new T.LineBasicMaterial({color:0x46506a,transparent:true,opacity:.6}),{...glow,gain:.5}) as T.LineBasicMaterial);this.spin.add(web);this.spin.position.set(0,HUB,PLANE);g.add(this.spin);
  const legs=[rod(V(0,HUB,PLANE-1.4),V(-11,-1,-13),.62,10),rod(V(0,HUB,PLANE-1.4),V(11,-1,-13),.62,10),rod(V(0,HUB,PLANE-2),V(0,HUB,PLANE+2),1,14)];g.add(join(legs,steel));
  // Pods: pale loaves outside the rim. Shaded by hand, so one that is lit shines and one that is not is still there.
  const loaf=new T.SphereGeometry(1,20,16).scale(1.15,1.02,2.15),shade=new Float32Array(loaf.getAttribute('position').count*3);for(let i=0;i<shade.length/3;i++){const y=loaf.getAttribute('position').getY(i),band=y>.18&&y<.62?1:.5+.22*y;shade.fill(band,i*3,i*3+3);}loaf.setAttribute('color',new T.BufferAttribute(shade,3));
  this.pods=new T.InstancedMesh(loaf,new T.MeshBasicMaterial({vertexColors:true}),POD_COUNT);this.pods.frustumCulled=false;for(let i=0;i<POD_COUNT;i++)this.pods.setColorAt(i,this.own.set(0x4d566a));g.add(this.pods,this.beams);
  this.sky.position.set(34,14,-12);this.sky.rotation.y=-PI/2;this.sky.scale.setScalar(1.3);g.add(this.sky);
  this.bank(g,unit,barrier);this.water(g);this.smoke(g);
  // Thin flat beams low over the water, out from the foot of the wheel to the far side.
  for(const [y,z,yaw] of [[2.2,6,.34],[3.1,5.5,-.12],[3.9,6,.12],[4.7,5.5,-.36]] as const){const m=new T.Mesh(new T.BoxGeometry(.09,.022,120).translate(0,0,60),new T.MeshBasicMaterial({transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending}));m.position.set(-2,y,z);m.rotation.y=yaw;m.userData.yaw=m.rotation.y;this.lines.push(m);g.add(m);}
 }
 /** The ground, the wall with its timber top, the cables along its foot, and the kit behind mesh and barriers. */
 private bank(g:T.Group,unit:T.Object3D,barrier:T.Object3D){
  const {wave}=this,span=(gain:number)=>({foot:0,top:2*R,left:-R,right:R,gain}),lit=(c:number,gain:number,metal=.1,rough=.7)=>wave.light(paint(c,metal,rough),span(gain)) as T.MeshStandardMaterial;
  const ground=new T.Mesh(new T.PlaneGeometry(140,24).rotateX(-PI/2),lit(0x4c4a4d,.05));ground.position.set(-8,0,RAIL-12);g.add(ground);
  const fixed=new T.Group(),stone=lit(0x8d877e,.09),timber=lit(0x7a4526,.12,.05,.42),white=lit(0xe9ecef,.16,.2,.45),blue=lit(0x2b4f86,.1);
  box(fixed,stone,120,.16,.42,-2,.08,RAIL);box(fixed,stone,120,3,.3,-2,-1.42,RAIL+.36);box(fixed,timber,120,.075,.17,-2,1.13,RAIL,.03);box(fixed,white,120,.035,.05,-2,.27,RAIL);box(fixed,white,120,.035,.05,-2,1.06,RAIL);for(const x of [-11,11])box(fixed,stone,3.4,1.1,3,x,.5,-13,.05);
  for(let x=-60;x<30;x+=3.4)box(fixed,blue,.09,1,.09,x,.62,RAIL);settle(fixed);g.add(fixed);
  const n=630,bars=new T.InstancedMesh(new T.CylinderGeometry(.013,.013,.8,5,1,true),white,n),m=new T.Matrix4();for(let i=0;i<n;i++)bars.setMatrixAt(i,m.makeTranslation(-60+i*.142,.67,RAIL));bars.frustumCulled=false;g.add(bars);
  const rubber=lit(0x15171b,.03,.05,.55),bundle:T.BufferGeometry[]=[];for(let k=0;k<7;k++){const pts=Array.from({length:42},(_,i)=>V(-60+i*1.5,.03+(k>4?.05:0),RAIL-.34-(k%5)*.062+Math.sin(i*1.7+k*2.1)*.03));bundle.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts),110,.022,5));}g.add(join(bundle,rubber));
  // The lights at the wall, turned to the wheel. The same ones that go in the pods.
  for(const x of LAMPS){const u=unit.clone();u.traverse(o=>{if(o.name==='Silver')o.visible=false;});u.position.set(x,0,.12);u.rotation.y=PI/2-.12;g.add(u);}
  const hot=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:wave.uniforms,
   vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy*length(instanceMatrix[0].xyz);gl_Position=projectionMatrix*c;}',
   fragmentShader:`varying vec2 p;${WAVE_GLSL}void main(){float r=length(p*vec2(1.,.82)),core=exp(-r*r*34.)*.55,halo=pow(max(0.,1.-r),2.8);gl_FragColor=vec4(vec3(1.)*core+waveColour(0.,0.)*halo*.34,1.)*waveK;\n#include <colorspace_fragment>\n}`}),LAMPS.length);
  LAMPS.forEach((x,i)=>hot.setMatrixAt(i,new T.Matrix4().makeScale(2.1,2.1,2.1).setPosition(x+.5,1.2,.16+(i-1)*.12)));hot.frustumCulled=false;hot.renderOrder=5;g.add(hot);
  // Closed off: a mesh panel across the front of it, barriers down the side, cases behind.
  const fence=new T.Group(),panel=beginnerHerasInventory('heras'),foot=beginnerHerasInventory('foot');panel.position.set(-40.4,0,-3.9);panel.rotation.y=.06;fence.add(panel);for(const s of [-1,1]){const f=foot.clone();f.position.set(-40.4+s*1.68,0,-3.9-s*.1);f.rotation.y=.06;fence.add(f);}g.add(fence);
  for(const [x,z,y] of [[-41.4,-1.6,.06],[-39,-1.65,-.04],[-36.6,-1.58,.05]] as const){const b=barrier.clone();b.position.set(x,0,z);b.rotation.y=y;g.add(b);}
  const cases=new T.Group();[[-39.4,-2.7,.12,.92],[-38,-2.8,-.05,.7],[-40.9,-2.75,.3,.7]].forEach(([x,z,y,h])=>{const c=new T.Group();flightCase(c,.86,h,1.04,0,0);c.position.set(x,0,z);c.rotation.y=y;cases.add(c);});settle(cases);g.add(cases);
  g.add(cityWall(83,150,17,V(92,4.6,10),-PI/2),cityWall(41,190,14,V(10,3.6,104),PI),cityWall(17,90,20,V(70,8,-38),-PI/2+.5));
 }
 /** Near the wall one broad pool of the wave's colour; further out thin upright streaks of the lights on the other side. */
 private water(g:T.Group){
  const m=new T.ShaderMaterial({uniforms:{...this.wave.uniforms,time:this.clock,eye:{value:EYE}},vertexShader:'varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
   fragmentShader:`uniform float time;uniform vec3 eye;varying vec3 p;${WAVE_GLSL}float hash(float n){return fract(sin(n*91.7)*4375.85);}
   void main(){vec2 d=p.xz-eye.xz;float far=length(d),way=atan(d.y,d.x)*58.,i=floor(way),f=fract(way)-.5,off=p.z-${(RAIL+.5).toFixed(2)};
   float ripple=.5+.5*sin(far*2.1+sin(way*.9+time*.6)*1.6-time*1.5)*sin(far*.73+way*.35+time*.8);
   vec3 c=vec3(.006,.012,.028);c+=waveColour(0.,clamp((p.x+${R}.)/${2*R}.,0.,1.))*waveK*(.42*exp(-off*.17)+.10*exp(-off*.045))*(.55+.45*ripple);
   float on=step(.52,hash(i)),thin=exp(-f*f*26.),fade=smoothstep(14.,46.,far);vec3 lamp=mix(vec3(1.,.72,.38),vec3(.62,.78,1.),step(.62,hash(i+7.)));c+=lamp*on*thin*fade*pow(ripple,2.)*.34;
   gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}`});
  const o=new T.Mesh(new T.PlaneGeometry(210,110).rotateX(-PI/2),m);o.position.set(20,RIVER,RAIL+55.3);g.add(o);
 }
 /** Low along the bank only, and it has no colour of its own. */
 private smoke(g:T.Group){
  const n=11,seed=new Float32Array(n),geo=new T.PlaneGeometry(1,1),m=new T.Matrix4();
  const mesh=new T.InstancedMesh(geo,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{...this.wave.uniforms,time:this.clock},
   vertexShader:'uniform float time;attribute float seed;varying vec2 p;varying float s;void main(){p=uv*2.-1.;s=seed;vec4 at=instanceMatrix*vec4(0.,0.,0.,1.);at.x+=sin(time*.13+seed*4.)*1.4;at.z+=sin(time*.1+seed*7.)*.4;vec4 c=modelViewMatrix*at;c.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);gl_Position=projectionMatrix*c;}',
   fragmentShader:`uniform float time;varying vec2 p;varying float s;${WAVE_GLSL}float hash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
   void main(){float r=length(p),k=noise(p*1.7+vec2(s*9.-time*.09,s*3.))*.65+noise(p*4.1+vec2(time*.12,s*5.))*.35,a=(1.-smoothstep(.2,1.,r))*smoothstep(.22,.8,k)*.42*waveK;gl_FragColor=vec4(mix(vec3(.30,.32,.36),waveColour(.02,0.),.72),a);\n#include <colorspace_fragment>\n}`}),n);
  for(let i=0;i<n;i++){seed[i]=i*.37;const x=-38+i*3.1;mesh.setMatrixAt(i,m.makeScale(5.4+i*.5,2.5+(i%3)*.5+i*.12,1).setPosition(x,1.05+(i%3)*.32,-1.3+(i%4)*.75));}geo.setAttribute('seed',new T.InstancedBufferAttribute(seed,1));mesh.frustumCulled=false;mesh.renderOrder=6;g.add(mesh);
 }
 /** The bursts belong to midnight. They are brought over for this and taken back after. */
 lend(on:boolean){const [spark,halo,,trail]=this.sparks??=this.finale.group.children.slice(0,4);if((spark.parent===this.sky)===on)return;(on?this.sky:this.finale.group).add(spark,halo,trail);}
 private sparks?:T.Object3D[];
 /** `age` seconds into it. Every pod with a light in comes on one after the other from the foot round; the player's own shine brightest. */
 draw(camera:T.PerspectiveCamera,age:number,time:number,loaded:(pod:number)=>boolean,yours:(pod:number)=>boolean,reduced=false){
  this.lend(true);this.finale.update(reduced?5.45:age);
  this.follow=ease(this.follow,1,Math.min(.1,Math.max(0,time-this.last)));this.last=time;const {wave}=this,o=new T.Object3D(),turn=(time*CREEP)/R;this.clock.value=time;this.spin.rotation.z=turn;(this.beams.material as T.ShaderMaterial).uniforms.level.value=1.1;this.beams.visible=true;
  for(let i=0;i<POD_COUNT;i++){const a=((i+.5)/POD_COUNT*2*PI+turn)%(2*PI),up=(1-Math.cos(a))/2,side=(1+Math.sin(a))/2,x=Math.sin(a)*(R+1.25),y=HUB-Math.cos(a)*(R+1.25),on=loaded(i)?T.MathUtils.smoothstep(age,.5+up*3.4,1.3+up*3.4):0,mine=yours(i);
   o.position.set(x,y,PLANE+2.1);o.rotation.set(0,0,0);o.scale.setScalar(1);o.updateMatrix();this.pods.setMatrixAt(i,o.matrix);
   wave.colour(up,side,this.tint).lerp(this.white,mine?.5:.2).multiplyScalar(mine?1.7:1.15);this.pods.setColorAt(i,this.own.set(0x3b4356).lerp(this.tint,on*Math.max(.35,wave.strength)));
   o.position.set(x,y,PLANE+3.9);o.rotation.set(.75,0,-Math.sin(a)*.6);const l=on*(mine?13:8),w=mine?1.25:.8;o.scale.set(l?w:.001,Math.max(.001,l),l?w:.001);o.updateMatrix();this.beams.setMatrixAt(i,o.matrix);this.beams.setColorAt(i,this.tint.multiplyScalar(on));}
  for(const m of [this.pods,this.beams]){m.instanceMatrix.needsUpdate=true;m.instanceColor!.needsUpdate=true;}
  this.lines.forEach((l,i)=>{(l.material as T.MeshBasicMaterial).color.copy(wave.mix(this.dark,0,i/2,this.tint,this.follow));l.rotation.y=l.userData.yaw+Math.sin(time*.22+i*2)*.05;});
  wave.colour(0,0,this.near.color);this.near.intensity=62*wave.strength;
  const tall=camera.aspect<1,back=T.MathUtils.smoothstep(age,0,3.2);camera.fov=tall?62:50;camera.position.copy(EYE).add(V((1-back)*1.2,0,(1-back)*-.1));camera.lookAt(EYE.x+30,EYE.y+(tall?12.2:8.6),EYE.z+(tall?2.6:6));camera.updateProjectionMatrix();
 }
}

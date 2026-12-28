import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BOWL_SEGMENTS,bowlPoint} from '../stadium/stadium-bowl';
import {BOWL,FLAME_PITCH} from './stadium-pyro-plan';
/** The match-night look, from Tommy's own footage: tall wheeled flight cases on
 * plain black mats, sprinklers before kick-off, roof lights cutting through the
 * haze, strips of light round the stands, a spare ball on its cone and the
 * players' water. Our own artwork: no brand, club, workings or real controls. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),PI=Math.PI;
type Part={geo:T.BufferGeometry;hex:number;shiny?:boolean};
/** Any number of coloured pieces in two draws: one shiny, one dull. */
function melt(parts:readonly Part[]):T.Group{
 const g=new T.Group(),c=new T.Color();
 for(const shiny of [false,true]){
  const list=parts.filter(p=>!!p.shiny===shiny).map(p=>{const q=p.geo.index?p.geo.toNonIndexed():p.geo,n=q.attributes.position.count,a=new Float32Array(n*3);q.deleteAttribute('uv');c.setHex(p.hex);for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);q.setAttribute('color',new T.BufferAttribute(a,3));return q;});
  if(!list.length)continue;const m=new T.Mesh(mergeGeometries(list)!,new T.MeshStandardMaterial({vertexColors:true,roughness:shiny?.32:.6,metalness:shiny?.72:.08}));m.castShadow=m.receiveShadow=true;g.add(m);for(const q of list)q.dispose();
 }
 for(const p of parts)p.geo.dispose();return g;
}
const block=(w:number,h:number,d:number,x:number,y:number,z:number,round=0)=>(round?new RoundedBoxGeometry(w,h,d,2,round):new T.BoxGeometry(w,h,d)).translate(x,y,z);
const BLACK=0x15181c,PANEL=0x20242a,SILVER=0xc2c9ce,PALE=0xd9d6cc,RED=0xd3312a,RUBBER=0x101214;

/** Where the flame leaves the case, from the middle of its foot. */
export const NOZZLE={y:.9,z:.09} as const;
/** A tall case that rolls towards +z on two back wheels. The handle sits where
 * HANDLES.flame says, so the crew's hands and every push stay as they were. */
export function flameCase():T.Group{
 const p:Part[]=[],put=(geo:T.BufferGeometry,hex:number,shiny=false)=>{p.push({geo,hex,shiny});};
 const cased=(w:number,y0:number,y1:number,z0:number,z1:number)=>{
  put(block(w-.01,y1-y0,z1-z0,0,(y0+y1)/2,(z0+z1)/2),BLACK);const e=.022,x=w/2;
  for(const a of [-x,x])for(const z of [z0,z1])put(block(e,y1-y0,e,a,(y0+y1)/2,z),SILVER,true);
  for(const y of [y0,y1]){for(const z of [z0,z1])put(block(w,e,e,0,y,z),SILVER,true);for(const a of [-x,x])put(block(e,e,z1-z0,a,y,(z0+z1)/2),SILVER,true);for(const a of [-x,x])for(const z of [z0,z1])put(new T.SphereGeometry(.024,8,6).translate(a,y,z),SILVER,true);}
 };
 cased(.46,.09,.84,-.18,.18);cased(.46,.86,1.05,-.18,-.02);
 // Lid line, catches and sunk handles down both sides and the front.
 for(const x of [-.232,.232]){put(block(.008,.02,.35,x,.6,0),SILVER,true);for(const z of [-.09,.09])put(block(.014,.085,.06,x,.6,z,.004),SILVER,true);put(block(.012,.11,.16,x,.34,0,.004),SILVER,true);put(block(.016,.075,.12,x,.34,0,.004),PANEL);}
 put(block(.45,.02,.008,0,.6,.183),SILVER,true);for(const x of [-.12,.12])put(block(.06,.085,.014,x,.6,.185,.004),SILVER,true);
 // The back, where whoever is pushing stands: a plain made-up panel.
 put(block(.4,.7,.008,0,.47,-.186),PANEL);put(block(.34,.06,.014,0,.53,-.192,.004),PALE);for(let i=0;i<9;i++)put(new T.CylinderGeometry(.008,.008,.03,6).translate(-.13+i*.0325,.57,-.194),BLACK);
 put(new T.CylinderGeometry(.027,.03,.025,14).rotateX(PI/2).translate(.155,.73,-.2),RED);put(block(.045,.09,.01,.03,.43,-.2,.004),RED);put(block(.006,.07,.006,.03,.5,-.2),0xe5b93a);put(block(.16,.17,.01,0,.21,-.192,.004),PALE);
 for(const x of [-.155,.155]){put(new T.CylinderGeometry(.11,.11,.055,20).rotateZ(PI/2).translate(x,.11,-.2),RUBBER);put(new T.CylinderGeometry(.045,.045,.062,12).rotateZ(PI/2).translate(x,.11,-.2),SILVER,true);put(block(.05,.09,.03,x*.98,.045,.13),RUBBER);}
 // Pull handle, and the plain collar the flame comes out of.
 put(new T.CylinderGeometry(.014,.014,.36,10).rotateZ(PI/2).translate(0,.94,-.27),SILVER,true);for(const x of [-.175,.175])put(block(.022,.022,.1,x,.94,-.225),SILVER,true);
 put(new T.CylinderGeometry(.075,.085,.05,18,1,true).translate(0,.865,NOZZLE.z),SILVER,true);put(new T.CylinderGeometry(.07,.07,.03,18).translate(0,.855,NOZZLE.z),RUBBER);
 return melt(p);
}
/** One mat under each case, five to a roll. */
const PIECE={width:1.16,deep:1.24} as const,mat=new T.MeshStandardMaterial({color:0x1a1d20,roughness:.97});
export function fiveMats(flat:T.Object3D,long:number){
 flat.clear();for(let k=0;k<5;k++){const m=new T.Mesh(new T.BoxGeometry(PIECE.width,.014,PIECE.deep).translate(PIECE.width/2,.008,0),mat);m.receiveShadow=true;m.position.x=long/2+(k-2)*FLAME_PITCH-PIECE.width/2;flat.add(m);}
}
/** Lay as much of the five as the roll has passed over. */
export function unrolled(flat:T.Object3D,reached:number){for(const m of flat.children){const u=Math.min(1,(reached-m.position.x)/PIECE.width);m.visible=u>.002;m.scale.x=Math.max(.002,u);}}

/** A yellow ball on a white cone and the players' water, on the grass side where no kit is pushed. */
function touchline():T.Group{
 const p:Part[]=[],ico=new T.IcosahedronGeometry(1,0).attributes.position,z=-23.15;
 for(const x of [-10.5,-4.5,1.5,7.5]){
  p.push({geo:new T.CylinderGeometry(.06,.17,.13,18).translate(x,.075,z),hex:0xf4f4ef});p.push({geo:new T.SphereGeometry(.14,20,14).translate(x,.255,z),hex:0xf2dc22});
  const seen=new Set<string>();for(let i=0;i<ico.count;i++){const n=V().fromBufferAttribute(ico,i).normalize(),k=n.toArray().map(a=>a.toFixed(2)).join();if(seen.has(k))continue;seen.add(k);p.push({geo:new T.CircleGeometry(.042,5).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,0,1),n)).translate(x+n.x*.141,.255+n.y*.141,z+n.z*.141),hex:0x3b3f1c});}
 }
 for(const [x,n] of [[-7.7,2],[-1.6,3],[4.6,2],[10.2,3]] as const)for(let i=0;i<n;i++){const bx=x+i*.13,bz=z+(i%2)*.09;p.push({geo:new T.CylinderGeometry(.036,.04,.17,12).translate(bx,.095,bz),hex:0xf3f6f7});p.push({geo:new T.CylinderGeometry(.018,.032,.045,10).translate(bx,.2,bz),hex:i%2?0x2f7fd6:0xe8703a});}
 return melt(p);
}

/** Sprinklers turning on the grass before the players come. */
class Sprinklers{
 readonly points:T.Points;private readonly m:T.ShaderMaterial;private on=0;
 constructor(){
  const heads=[[-25,-15],[-9,-15],[9,-15],[25,-15],[-17,5],[0,5],[17,5]],each=230,pos=new Float32Array(heads.length*each*3),seed=new Float32Array(heads.length*each*3);
  heads.forEach(([x,z],h)=>{for(let i=0;i<each;i++){const n=(h*each+i)*3;pos.set([x,.15,z],n);seed.set([i/each,((i*7919)%each)/each,h*1.7],n);}});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('seed',new T.BufferAttribute(seed,3));
  this.m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0},on:{value:0},px:{value:900}},
   vertexShader:`attribute vec3 seed;uniform float time,on,px;varying float f;void main(){float life=fract(seed.x+time*.62),born=time-life*1.6,way=seed.z>5.?-1.:1.,a=way*born*.75+seed.z+(seed.y-.5)*.16,go=5.4+seed.y*2.2;
    vec3 p=position+vec3(cos(a),0.,sin(a))*go*life;p.y+=life*(1.-life)*(7.6+seed.y*1.3);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(40.,px*(.1+.42*life)/-v.z);f=on*(1.-life*life)*(.16+.3*(1.-life));}`,
   fragmentShader:`varying float f;void main(){float r=length(gl_PointCoord*2.-1.),a=f*(1.-smoothstep(.1,1.,r));if(a<.004)discard;gl_FragColor=vec4(.9,.95,1.,a);\n#include <colorspace_fragment>\n}`});
  this.points=new T.Points(g,this.m);this.points.frustumCulled=false;this.points.renderOrder=4;
 }
 update(dt:number,time:number,on:boolean,px:number){this.on+=Math.max(-dt*.7,Math.min(dt*.7,(on?1:0)-this.on));this.points.visible=this.on>.01;this.m.uniforms.time.value=time;this.m.uniforms.on.value=this.on;this.m.uniforms.px.value=px;}
}
/** Soft shafts down from every other roof light, brighter as it gets dark. */
function shafts(lamps:readonly T.Vector3[]){
 const list=lamps.filter((_,i)=>i%2===0),long=19,geo=new T.CylinderGeometry(.16,1.5,1,14,1,true).translate(0,-.5,0),m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,toneMapped:false,uniforms:{amount:{value:0}},
  vertexShader:`varying float y;varying vec3 n,e;void main(){y=uv.y;vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);n=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*vec3(normal.x,0.,normal.z));e=normalize(-v.xyz);gl_Position=projectionMatrix*v;}`,
  fragmentShader:`uniform float amount;varying float y;varying vec3 n,e;void main(){float s=pow(abs(dot(normalize(n),normalize(e))),2.2);gl_FragColor=vec4(vec3(.74,.85,1.),amount*s*pow(y,1.3));}`}),
 mesh=new T.InstancedMesh(geo,m,list.length),o=new T.Object3D();
 list.forEach((p,i)=>{const to=V(p.x*.62,0,p.z*.5),d=to.sub(p).normalize();o.position.copy(p);o.quaternion.setFromUnitVectors(V(0,-1,0),d);o.scale.set(1,long,1);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);});
 mesh.frustumCulled=false;mesh.renderOrder=5;return {mesh,set:(v:number)=>{mesh.visible=v>.004;m.uniforms.amount.value=v;}};
}
/** Three thin strips of light round the whole ground, colours sliding along them. */
function ribbons(){
 const pos:number[]=[],uv:number[]=[];[[34.85,6.02,6.34],[36.5,11.62,11.84],[36.55,12.0,12.24]].forEach(([r,y0,y1],k)=>{for(let i=0;i<BOWL_SEGMENTS;i++){const a=i/BOWL_SEGMENTS,b=(i+1)/BOWL_SEGMENTS,p=[bowlPoint(a,r,y0),bowlPoint(b,r,y0),bowlPoint(b,r,y1),bowlPoint(a,r,y1)],u=[a,b,b,a];for(const j of [0,1,2,0,2,3]){pos.push(...p[j].toArray());uv.push(u[j],k);}}});
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const m=new T.ShaderMaterial({side:T.DoubleSide,toneMapped:false,uniforms:{time:{value:0},lift:{value:.6}},vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform float time,lift;varying vec2 q;void main(){float t=q.x*7.+q.y*.31+time*.09,a=.5+.5*sin(t*6.283),b=.5+.5*sin(t*6.283*.5+time*.35);vec3 c=mix(vec3(.26,.1,.85),vec3(.06,.72,.78),smoothstep(.35,.65,a));c=mix(c,vec3(.95,.42,.78),smoothstep(.72,.9,b));gl_FragColor=vec4(c*lift,1.);\n#include <colorspace_fragment>\n}`});
 const mesh=new T.Mesh(g,m);mesh.name='stand-light-strips';mesh.scale.setScalar(BOWL);mesh.frustumCulled=false;return {mesh,m};
}
export class MatchNight{
 readonly group=new T.Group();private readonly water=new Sprinklers();private readonly beams;private readonly strips=ribbons();
 constructor(lamps:readonly T.Vector3[]){this.beams=shafts(lamps);this.group.add(touchline(),this.water.points,this.beams.mesh,this.strips.mesh);}
 /** `dark` 0 dusk to 1 night. `still`: no sliding or turning for anyone who asked for less movement. */
 update(dt:number,time:number,o:{dark:number;watering:boolean;still:boolean;px:number}){this.water.update(dt,o.still?3:time,o.watering,o.px);this.beams.set(.06+.5*o.dark);this.strips.m.uniforms.time.value=o.still?2:time;this.strips.m.uniforms.lift.value=.65+.35*o.dark;}
}

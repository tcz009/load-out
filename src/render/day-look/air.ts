import * as T from 'three';
/** A light breeze, and sun coming through thin things. Both are done where the
 * shape is already being drawn, so neither adds a pass or moves anything on the
 * processor. For people who ask for less motion the breeze is still. */
export type Thin='leaf'|'flag'|'canvas';
export const breeze=()=>({lookTime:{value:0},lookWind:{value:0},lookGlow:{value:0}});export type Breeze=ReturnType<typeof breeze>;
const MOVE:Record<Thin,string>={
 // A tree leans a little from the top, and its leaves shiver.
 leaf:'float lookHigh=smoothstep(1.8,5.5,lookAt.y),lookGust=.6+.4*sin(lookTime*.31+lookAt.x*.05);lookBy=vec3(.11*sin(lookTime*1.15+lookAt.x*.35+lookAt.z*.2),.035*sin(lookTime*2.3+lookAt.x*1.7),.07*sin(lookTime*.9+lookAt.z*.4))*lookHigh*lookGust+.02*sin(lookTime*4.1+lookAt.zxy*3.)*lookHigh;',
 // Held along the pole, and further out it goes the more it flies.
 flag:'float lookFar=uv.x;lookBy=vec3(-.05*lookFar*(1.+sin(lookTime*2.1+lookAt.z)),-.1*lookFar*lookFar+.03*lookFar*sin(lookTime*3.3-lookFar*4.),lookFar*.17*sin(lookTime*5.2-lookFar*6.5+lookAt.x));',
 canvas:'',
};
const LET_THROUGH:Record<Thin,string>={leaf:'(.3+.7*(1.-lookFace))*.34*vec3(1.15,1.2,.55)',flag:'.42*vec3(1.05,1.,.9)',canvas:'.36*vLookThin*vec3(1.08,1.,.86)'};
/** The same material again, with air round it. What the material already does to its shader is kept. */
export function airy(from:T.MeshStandardMaterial,thin:Thin,air:Breeze){
 const m=from.clone(),was=from.onBeforeCompile,key=from.customProgramCacheKey();m.customProgramCacheKey=()=>key+'|air-'+thin;
 m.onBeforeCompile=(s,r)=>{was.call(from,s,r);Object.assign(s.uniforms,air);
  const canvas=thin==='canvas';s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float lookTime;uniform float lookWind;'+(canvas?'attribute float lookThin;varying float vLookThin;':''));
  if(canvas)s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLookThin=lookThin;');
  else s.vertexShader=s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvec4 lookFrom=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nlookFrom=instanceMatrix*lookFrom;\n#endif\nvec3 lookAt=(modelMatrix*lookFrom).xyz,lookBy=vec3(0.);'+MOVE[thin]+'mvPosition.xyz+=(viewMatrix*vec4(lookBy*lookWind,0.)).xyz;gl_Position=projectionMatrix*mvPosition;\nvViewPosition=-mvPosition.xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float lookGlow;'+(canvas?'varying float vLookThin;':''))
   .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\n{vec3 lookSun=directionalLights[0].direction;float lookFace=abs(dot(normal,geometryViewDir));reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*lookGlow*max(0.,-dot(normal,lookSun))*(.35+.65*max(0.,-dot(geometryViewDir,lookSun)))*'+LET_THROUGH[thin]+';}\n#endif');};
 return m;
}
/** Where a tent is, and how high its cloth starts. */
export type Tent={x:number;z:number;r:number;above:number};
/** Marks which corners of a welded shape are tent cloth: inside a tent, and not a pole, a rope or a black box. True if any are. */
export function markCanvas(mesh:T.Mesh,tents:readonly Tent[]){
 const g=mesh.geometry,p=g.attributes.position,c=g.attributes.color;if(!c||!tents.length)return false;if(g.attributes.lookThin)return true;
 const thin=new Float32Array(p.count),v=new T.Vector3();let n=0;mesh.updateWorldMatrix(true,false);
 for(let i=0;i<p.count;i++){const r=c.getX(i),b=c.getZ(i);if(Math.max(r,c.getY(i),b)<.42||r-b<.1)continue;v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);if(tents.some(t=>v.y>=t.above&&Math.hypot(v.x-t.x,v.z-t.z)<t.r)){thin[i]=1;n++;}}
 if(n)g.setAttribute('lookThin',new T.BufferAttribute(thin,1));return n>0;
}
export type Flag={at:[number,number,number];colour:number;size?:number};
/** Plain flags on short poles, all drawn together. */
export function flags(list:readonly Flag[],air:Breeze){
 const sheet=new T.PlaneGeometry(1,.6,12,3).translate(.5,1.1,0),cloth=new T.InstancedMesh(sheet,airy(new T.MeshStandardMaterial({color:0xffffff,roughness:.8,side:T.DoubleSide,flatShading:true}),'flag',air),list.length),poles=new T.InstancedMesh(new T.CylinderGeometry(.018,.022,1.45,6).translate(0,.72,0),new T.MeshStandardMaterial({color:0xb4bbc0,metalness:.7,roughness:.35}),list.length),m=new T.Matrix4(),q=new T.Quaternion().setFromAxisAngle(T.Object3D.DEFAULT_UP,.5),col=new T.Color();
 list.forEach((f,i)=>{const s=f.size??1;m.compose(new T.Vector3(...f.at),q,new T.Vector3(s,s,s));cloth.setMatrixAt(i,m);poles.setMatrixAt(i,m);cloth.setColorAt(i,col.set(f.colour));});cloth.frustumCulled=false;const root=new T.Group();root.add(cloth,poles);return {root,dispose(){for(const o of [cloth,poles]){o.geometry.dispose();(o.material as T.Material).dispose();o.dispose();}}};
}

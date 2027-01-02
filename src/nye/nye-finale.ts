/** Scenic London-inspired game artwork. Decorative particles only; no real pyrotechnic or event operating data. */
import * as T from 'three';
import {batchStaticMeshes} from '../render/scene-performance';
import {BAR_WATER,type BankBars} from './bank-bars';
import {WAVE_GLSL,type ColourWave} from '../render/colour-wave';
export const EYE_RADIUS=13.4,EYE_CENTRE=15.6;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(x:number)=>{x=clamp(x);return x*x*(3-2*x);};
const rnd=(x:number)=>{const a=Math.sin(x*127.1+311.7)*43758.5453;return a-Math.floor(a);};
const m=(color:number,emissive=0,ei=0)=>new T.MeshStandardMaterial({color,roughness:.82,metalness:.05,emissive,emissiveIntensity:ei});
const basic=(color:number)=>new T.MeshBasicMaterial({color,toneMapped:false});
const box=(g:T.Group,mat:T.Material,w:number,h:number,d:number,x:number,y:number,z:number)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);g.add(o);return o;};
const bar=(g:T.Group,mat:T.Material,a:T.Vector3,b:T.Vector3,r=.045)=>{const d=b.clone().sub(a),o=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),6),mat);o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(v(0,1,0),d.normalize());g.add(o);return o;};
const cone=(g:T.Group,mat:T.Material,r:number,h:number,x:number,y:number,z:number)=>{const o=new T.Mesh(new T.ConeGeometry(r,h,4),mat);o.rotation.y=Math.PI/4;o.position.set(x,y,z);g.add(o);return o;};
const arc=(g:T.Group,mat:T.Material,r:number,t:number,x:number,y:number,z:number)=>{const o=new T.Mesh(new T.TorusGeometry(r,t,6,40),mat);o.position.set(x,y,z);g.add(o);return o;};
const palette=[0xffca69,0x59c5ff,0xff63b5,0x8b74ff,0x62efd8,0xfff2cb];
const colors=palette.map(n=>new T.Color(n));
const tmpColor=new T.Color();
/** The Wheel's lights when the colour wave is down. */
export const WHEEL_REST=new T.Color(0x55749a);
export function eyeShowColour(t:number,p:number,target: T.Color){
 // Golden introduction, then coordinated cobalt/magenta/rose waves.
 const beat=((t%12)+12)%12,phase=(p+beat*.085)%1;
 if(beat<1.5)return target.copy(colors[0]).lerp(colors[5],.18+.2*Math.sin(p*Math.PI*2));
 return target.setHSL((phase*.52+.5)%1,.92,.52).lerp(colors[0],.13*(1+Math.sin(beat*2.1)));
}
/** How high and how far across a light stands, `p` of the way round the Wheel from its foot. */
export const wheelPlace=(p:number):[number,number]=>[.5-.5*Math.cos(p*Math.PI*2),.5+.5*Math.sin(p*Math.PI*2)];
type Burst={at:number;x:number;y:number;z:number;radius:number;hue:number;kind:0|1|2;seed:number};
const BURSTS:Burst[]=[
 {at:.05,x:-24,y:29,z:-14,radius:7.7,hue:0,kind:0,seed:11},
 {at:.35,x:18,y:33,z:-9,radius:7.8,hue:2,kind:0,seed:23},
 {at:.85,x:-6,y:37,z:-16,radius:6.6,hue:1,kind:1,seed:37},
 {at:1.6,x:30,y:24,z:-15,radius:6.3,hue:4,kind:0,seed:42},
 {at:2.3,x:-31,y:32,z:-21,radius:7.3,hue:3,kind:1,seed:59},
 {at:2.75,x:8,y:30,z:-16,radius:8.6,hue:0,kind:2,seed:71},
 {at:3.6,x:24,y:36,z:-17,radius:7.1,hue:1,kind:0,seed:83},
 {at:4.1,x:-17,y:38,z:-20,radius:6.8,hue:2,kind:1,seed:97},
 {at:4.85,x:0,y:34,z:-12,radius:9.5,hue:0,kind:2,seed:111},
 {at:5.25,x:-32,y:24,z:-16,radius:6.6,hue:4,kind:0,seed:123},
 {at:5.8,x:28,y:30,z:-12,radius:8.2,hue:3,kind:0,seed:131},
 {at:6.5,x:-19,y:28,z:-11,radius:7.9,hue:0,kind:2,seed:151},
 {at:7.0,x:9,y:38,z:-18,radius:8.9,hue:2,kind:1,seed:167},
 {at:7.5,x:31,y:25,z:-17,radius:7.1,hue:1,kind:0,seed:179},
 {at:8.0,x:-32,y:35,z:-17,radius:8.4,hue:2,kind:0,seed:197},
 {at:8.7,x:-5,y:37,z:-13,radius:8.7,hue:5,kind:2,seed:211},
 {at:9.2,x:23,y:33,z:-12,radius:8.5,hue:0,kind:2,seed:223},
 {at:10.0,x:-23,y:30,z:-16,radius:8.4,hue:1,kind:0,seed:237},
 {at:10.4,x:0,y:34,z:-14,radius:9.7,hue:2,kind:1,seed:251},
 {at:10.9,x:30,y:31,z:-17,radius:8.4,hue:5,kind:2,seed:263}
];
const particleVertex=`
 attribute float aSize; attribute float aAlpha; attribute vec3 aTint;
 varying vec3 tint; varying float alpha;
 void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;
 gl_PointSize=clamp(aSize*105.0/max(2.0,-mv.z),0.0,35.0);tint=aTint;alpha=aAlpha;}`;
const particleFragment=`
 varying vec3 tint;varying float alpha;
 void main(){float d=length(gl_PointCoord-0.5)*2.0;float core=exp(-d*d*15.0);float glow=exp(-d*d*3.8)*0.37;float a=(core+glow)*(1.0-smoothstep(0.75,1.0,d))*alpha;
 gl_FragColor=vec4(mix(tint,vec3(1.0),core*.56),a);
 #include <colorspace_fragment>
 }`;
function points(capacity:number){
 const pos=new Float32Array(capacity*3),tint=new Float32Array(capacity*3),size=new Float32Array(capacity),alpha=new Float32Array(capacity);
 const geo=new T.BufferGeometry();for(const [name,buffer,item] of [['position',pos,3],['aTint',tint,3],['aSize',size,1],['aAlpha',alpha,1]] as const)geo.setAttribute(name,new T.BufferAttribute(buffer,item).setUsage(T.DynamicDrawUsage));
 const material=new T.ShaderMaterial({vertexShader:particleVertex,fragmentShader:particleFragment,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
 const mesh=new T.Points(geo,material);mesh.frustumCulled=false;mesh.renderOrder=4;return {mesh,pos,tint,size,alpha,geo};
}
const trailVertex='attribute vec3 aTint; attribute float aAlpha; varying vec3 tint; varying float alpha; void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);tint=aTint;alpha=aAlpha;}';
const trailFragment='varying vec3 tint; varying float alpha; void main(){gl_FragColor=vec4(tint,alpha);\n#include <colorspace_fragment>\n}';
function particlePosition(b:Burst,i:number,count:number,t:number,target:T.Vector3){
 const az=i*2.399963+ b.seed*.43,ring=i%11===0;
 const z=1-2*((i+.5)/count),flat=Math.sqrt(Math.max(0,1-z*z));
 const directionX=b.kind===1?Math.cos(az):Math.cos(az)*flat;
 const directionY=b.kind===1?Math.sin(az):z;
 const directionZ=b.kind===1?(rnd(i+b.seed)-.5)*.17:Math.sin(az)*flat;
 const radius=b.radius*(.66+.34*rnd(i*9+b.seed))*(.98-Math.exp(-2.6*t));
 const dr=b.kind===2?1.22:0.62;
 target.set(b.x+directionX*radius,b.y+directionY*radius-t*t*dr,b.z+directionZ*radius*.68+(ring?.18:0));return target;
}
export class NyeFinale{
 readonly group=new T.Group();private readonly mobile:boolean;
 private readonly spark;private readonly rim;private readonly halo;
 private readonly trailGeo=new T.BufferGeometry();private readonly trailMesh:T.LineSegments;
 private readonly trailPos:Float32Array;private readonly trailTint:Float32Array;private readonly trailAlpha:Float32Array;
 private readonly water:T.ShaderMaterial;private readonly a=v();private readonly b=v();
 /** With a `wave`, the Wheel's lights, the river and the rail along the bank take their colour from it. */
 constructor(mobile:boolean,private readonly wave?:ColourWave,/** the light bars along its wall */private readonly bars?:BankBars){
  this.mobile=mobile;this.group.visible=false;
  const cap=mobile?760:1500;this.spark=points(cap);this.halo=points(24);this.rim=points(192+32);
  this.trailPos=new Float32Array(cap*4*3);this.trailTint=new Float32Array(cap*4*3);this.trailAlpha=new Float32Array(cap*4);
  this.trailGeo.setAttribute('position',new T.BufferAttribute(this.trailPos,3).setUsage(T.DynamicDrawUsage));
  this.trailGeo.setAttribute('aTint',new T.BufferAttribute(this.trailTint,3).setUsage(T.DynamicDrawUsage));
  this.trailGeo.setAttribute('aAlpha',new T.BufferAttribute(this.trailAlpha,1).setUsage(T.DynamicDrawUsage));
  this.trailMesh=new T.LineSegments(this.trailGeo,new T.ShaderMaterial({vertexShader:trailVertex,fragmentShader:trailFragment,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));this.trailMesh.frustumCulled=false;this.trailMesh.renderOrder=3;
  this.group.add(this.spark.mesh,this.halo.mesh,this.rim.mesh,this.trailMesh);
  this.water=new T.ShaderMaterial({uniforms:{time:{value:0},...wave?.uniforms,...bars?.uniforms},vertexShader:'varying vec3 p; void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:`
  uniform float time;varying vec3 p;${wave?WAVE_GLSL:''}${bars?BAR_WATER.head:''}
  float column(float x,float centre,float width){return exp(-pow((x-centre)/width,2.0));}
  void main(){float x=p.x,z=p.z;float ripple=sin(z*17.+sin(x*.43+time*.65)*4.+time*1.7)*.48+sin(z*31.-x*.68-time)*.25+sin(x*2.9+z*8.4+time*.8)*.27;float streak=pow(max(0.,ripple*.5+.51),3.);
    float sw=sin(z*.65+time*.9)*1.55+sin(z*2.7+x*.34)*.64;
    vec3 c=vec3(.008,.022,.055)+vec3(.013,.042,.073)*(.55+.45*sin(z*.34+x*.13));
    float bank=exp(-max(0.,z-5.)*.025);float eye=column(x+sw,-2.,10.5),gold=column(x+sw,-25.,4.4),bridge=column(x+sw,-37.,8.);
    vec3 wave=mix(vec3(.09,.35,.75),vec3(.92,.12,.48),.5+.5*sin(time*.55+x*.17));${wave?`
    /* a broad smooth pool by each wall, and the Wheel's own streaks */vec3 lit=waveColour(0.,x/27.+.5);wave=mix(wave,lit*.9,waveK);
    c+=lit*waveK*(.85+.15*ripple)*.2*(exp(-max(0.,z-4.2)*.3-pow(x/15.,2.))+.8*exp(-max(0.,21.-z)*.3-pow(x/17.,2.)));`:''}
    c+=bank*(eye*wave*1.45+gold*vec3(1.,.61,.16)*.95+bridge*vec3(.85,.50,.14)*.35)*streak;
    c+=vec3(.10,.19,.36)*column(x+sw,23.,7.)*streak*.35;${bars?BAR_WATER.body:''}
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`});
  this.scenery();
 }
 private scenery(){
  const g=this.group,skyMat=new T.ShaderMaterial({depthWrite:false,vertexShader:'varying vec2 p; void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 p; void main(){vec3 c=mix(vec3(.023,.018,.062),vec3(.0025,.006,.018),smoothstep(.03,.75,p.y));c+=vec3(.016,.008,.022)*exp(-pow((p.y-.25)*7.,2.));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}'});
  const sky=new T.Mesh(new T.PlaneGeometry(340,76),skyMat);sky.position.set(0,31,-52);sky.renderOrder=-5;g.add(sky);
  const water=new T.Mesh(new T.PlaneGeometry(160,85),this.water);water.rotation.x=-Math.PI/2;water.position.set(0,-.22,38);g.add(water);
  const city=new T.Group(),west=new T.Group(),bridge=new T.Group(),shore=new T.Group();g.add(city,west,bridge,shore);
  const dark=[m(0x172239),m(0x232a41),m(0x2b3247),m(0x303343)],roof=m(0x151d2d),glass=[basic(0x8c7049),basic(0xffda96),basic(0x78a7d1)],stone=m(0x8e7359,0x39230d,.45),stoneTrim=m(0xb69b70,0x4e3011,.4),stoneDark=m(0x463629,0x170b05,.7),gold=basic(0xffcf75),clockFace=basic(0xffe7be),black=basic(0x312318);
  // Distant architecture, layered rooftop shapes and lit windows.
  for(let i=0;i<34;i++){const x=-66+i*4.0,h=3.2+rnd(i+31)*11,z=-25-rnd(i+3)*7,w=3.0+rnd(i+9)*1.7;box(city,dark[i%4],w,h,5,x,h*.5,z);box(city,roof,w+.15,.25,5.1,x,h+.12,z);
   if(i%5===0){box(city,dark[(i+1)%4],w*.7,1.6,3.7,x,h+.8,z);bar(city,roof,v(x,h+1.7,z),v(x,h+3,z),.03);}
   for(let y=.8;y<h-.2;y+=.9)for(let j=0;j<3;j++)if(rnd(i*103+j*7+y)> .43){const col=glass[Math.floor(rnd(i*44+y*9+j)*3)];box(city,col,.34,.31,.028,x+(j-1)*w*.29,y,z+2.52);}
  }
  // Westminster-inspired Palace and unmistakable clock tower.
  for(let i=0;i<2;i++){const x=-36+i*12.3;box(west,stone,12.5,5.1,4.5,x,2.55,-10.5);box(west,stoneDark,12.7,.4,4.7,x,5.22,-10.5);box(west,stoneTrim,12.7,.12,.22,x,4.73,-8.15);}
  for(let i=0;i<22;i++){const x=-41.5+i*1.14;box(west,stoneTrim,.14,5.1,.2,x,2.65,-8.14);
   for(const y of [1.15,2.7,4.04]){box(west,stoneDark,.60,.86,.13,x+.46,y,-8.16);box(west,glass[i%6===0?0:1],.37,.61,.045,x+.46,y,-8.03);cone(west,stoneTrim,.27,.37,x+.46,y+.52,-8.04);}
   if(i%2===0){box(west,stone,.28,.5,.3,x,5.55,-8.17);cone(west,stoneTrim,.22,.56,x,6.09,-8.17);}
  }
  for(const x of [-41.3,-33.7,-18.8]){box(west,stone,1.55,6.7,1.6,x,3.35,-8.8);box(west,stoneTrim,1.75,.2,1.8,x,6.75,-8.8);cone(west,roof,1.12,1.5,x,7.6,-8.8);}
  const tower=new T.Group();tower.position.set(-20.5,0,-6.5);west.add(tower);
  box(tower,stone,2.7,10.0,2.7,0,5,0);for(let i=0;i<6;i++)box(tower,stoneTrim,2.86,.12,2.86,0,.5+i*1.6,0);
  for(const x of [-1.25,1.25])for(const z of [-1.25,1.25])box(tower,stoneTrim,.18,11.8,.18,x,5.9,z);
  for(let y=1.6;y<9.4;y+=1.35){box(tower,stoneDark,.42,.82,.035,-.53,y,1.37);box(tower,glass[0],.27,.52,.035,-.53,y,1.40);box(tower,stoneDark,.42,.82,.035,.53,y,1.37);box(tower,glass[0],.27,.52,.035,.53,y,1.40);}
  box(tower,stoneTrim,3.0,.34,3.0,0,10.12,0);box(tower,stoneDark,2.8,2.55,2.8,0,11.52,0);box(tower,stoneTrim,3,.26,3,0,12.93,0);box(tower,stone,2.2,1.05,2.2,0,13.6,0);cone(tower,roof,1.83,3.5,0,15.5,0);cone(tower,stoneTrim,.35,1.1,0,17.5,0);
  for(const x of [-1.13,1.13])for(const z of [-1.13,1.13]){box(tower,stoneTrim,.28,.95,.28,x,13.46,z);cone(tower,roof,.25,.7,x,14.21,z);}
  for(let f=0;f<4;f++){const face=new T.Group();face.rotation.y=f*Math.PI/2;tower.add(face);
   const disc=new T.Mesh(new T.CircleGeometry(.91,48),clockFace);disc.position.set(0,11.48,1.421);face.add(disc);arc(face,gold,.95,.055,0,11.48,1.442);
   for(let j=0;j<12;j++){const a=j*Math.PI/6;bar(face,black,v(Math.sin(a)*.78,11.48+Math.cos(a)*.78,1.46),v(Math.sin(a)*.62,11.48+Math.cos(a)*.62,1.46),.024);}
   bar(face,black,v(0,11.48,1.47),v(0,12.10,1.47),.044);bar(face,black,v(0,11.48,1.48),v(-.10,12.13,1.48),.028);
  }
  // A decorative arched river crossing and a long lit riverside walkway.
  const bridgeStone=m(0x534848,0x1c1510,.42),rail=m(0x524744),lamp=basic(0xffc370);
  box(bridge,bridgeStone,25,.48,2.8,-31,2.4,8);
  for(let i=0;i<5;i++){const x=-43+i*6;box(bridge,bridgeStone,.65,2.8,3,x,.74,8);box(bridge,stoneTrim,.88,.2,3.2,x,2.35,8);}
  for(let i=0;i<4;i++){const x=-40+i*6;for(let j=0;j<14;j++){const a=j*Math.PI/14,b=(j+1)*Math.PI/14;for(const z of [6.56,9.44])bar(bridge,bridgeStone,v(x+Math.cos(a)*2.65,.18+Math.sin(a)*2.05,z),v(x+Math.cos(b)*2.65,.18+Math.sin(b)*2.05,z),.12);}}
  for(const z of [6.5,9.5]){box(bridge,rail,25,.07,.07,-31,3.03,z);for(let i=0;i<20;i++)box(bridge,rail,.05,.57,.05,-43+i*1.26,2.75,z);}
  for(let i=0;i<7;i++){const x=-43+i*4;bar(bridge,rail,v(x,2.65,9.6),v(x,4.15,9.6),.045);box(bridge,lamp,.15,.18,.15,x,4.18,9.6);}
  box(shore,m(0x252e3d),125,.28,8,0,-.10,0);box(shore,stoneDark,125,.34,.42,0,.07,4.18);
  const railing=this.wave?this.wave.light(rail.clone(),{foot:0,top:27,left:-13.4,right:13.4,gain:.3}):rail;
  for(let i=0;i<37;i++){const x=-57+i*3.2;box(shore,railing,.055,1.0,.055,x,.52,4.06);box(shore,railing,3.15,.055,.06,x+1.55,1.02,4.06);if(i%2===0){bar(shore,rail,v(x,0,3.6),v(x,2.45,3.6),.035);box(shore,lamp,.13,.15,.15,x,2.49,3.6);}}
  bridge.position.x=6;for(const o of [city,west,tower,bridge,shore])batchStaticMeshes(o);
 }
 private write(p:ReturnType<typeof points>,i:number,pos:T.Vector3,c:T.Color,size:number,alpha:number){p.pos.set([pos.x,pos.y,pos.z],i*3);p.tint.set([c.r,c.g,c.b],i*3);p.size[i]=size;p.alpha[i]=alpha;}
 private trail(i:number,pos:T.Vector3,c:T.Color,alpha:number){this.trailPos.set([pos.x,pos.y,pos.z],i*3);this.trailTint.set([c.r,c.g,c.b],i*3);this.trailAlpha[i]=alpha;}
 private paint(t:number,p:number,c:T.Color){if(this.wave?.on){this.wave.mix(WHEEL_REST,...wheelPlace(p),c);this.bars?.wheel(EYE_RADIUS*Math.sin(p*Math.PI*2),c);}else eyeShowColour(t,p,c);}
 private flush(p:ReturnType<typeof points>,n:number){p.geo.setDrawRange(0,n);for(const a of Object.values(p.geo.attributes))a.needsUpdate=true;}
 /** `sky` false keeps the river, city and Eye lit with no bursts overhead. */
 update(t:number,fault:number|null=null,sky=true){
  this.water.uniforms.time.value=t;const clock=((t%12)+12)%12;
  let index=0,trails=0,halos=0;
  const per=this.mobile?122:192,cap=this.spark.alpha.length;
  if(sky)for(const b of BURSTS){
   let age=clock-b.at;if(age<0)age+=12;if(age>3.00||age<0)continue;
   const fade=smooth(age/.12)*Math.pow(1-clamp((age-.98)/2.02),.83);
   if(fade<.002)continue;
   const c=colors[b.hue];
   if(halos<this.halo.alpha.length){this.write(this.halo,halos++,this.a.set(b.x,b.y,b.z),c,18+age*9,.23*fade);}
   for(let i=0;i<per&&index<cap;i++){
    const q=rnd(i*31+b.seed),delay=b.kind===2&&i%4===0?.31:0,u=age-delay;if(u<0)continue;
    const sparkFade=fade*(.65+.35*Math.sin(i*3.9+u*11)**2);
    tmpColor.copy(c).lerp(colors[5],q*.35);
    particlePosition(b,i,per,u,this.a);this.write(this.spark,index++,this.a,tmpColor,(2.35+q*2.3)*(b.kind===2?1.1:1),sparkFade);
    for(let j=0;j<2;j++){particlePosition(b,i,per,Math.max(0,u-j*.17),this.a);particlePosition(b,i,per,Math.max(0,u-(j+1)*.17),this.b);this.trail(trails++,this.a,tmpColor,sparkFade*(j===0?.80:.33));this.trail(trails++,this.b,tmpColor,sparkFade*(j===0?.33:.015));}
   }
  }
  this.flush(this.spark,index);this.flush(this.halo,halos);this.trailGeo.setDrawRange(0,trails);for(const a of Object.values(this.trailGeo.attributes))a.needsUpdate=true;
  for(let i=0;i<192;i++){const p=i/192,a=p*Math.PI*2;this.paint(clock,p,tmpColor);this.write(this.rim,i,this.a.set(Math.sin(a)*EYE_RADIUS,EYE_CENTRE-Math.cos(a)*EYE_RADIUS,.59),tmpColor,2.15+.75*Math.sin(clock*3+p*18)**2,.98);}
  for(let i=0;i<32;i++){const p=i/32,a=p*Math.PI*2;this.paint(clock,p,tmpColor);this.write(this.rim,192+i,this.a.set(Math.sin(a)*EYE_RADIUS,EYE_CENTRE-Math.cos(a)*EYE_RADIUS,.82),tmpColor,8.1,i===fault?0:.53);}
  this.flush(this.rim,224);
 }
}

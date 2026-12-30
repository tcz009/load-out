import * as T from 'three';
import {yardSky} from '../site-service/event-yard-wear';
/** One look for the whole game. A job says when and where it is, and gets its
 * light from here: tone mapping, exposure, sun, sky fill, what shiny things
 * reflect, shadows, haze and grade. No job keeps numbers of its own.
 *
 * Riverside is locked and does not use this. It takes nothing from here, and
 * nothing here changes what it shares. */
export type SiteTime='day'|'dusk'|'night';export type SitePlace='outdoors'|'hall'|'stadium';
export type SiteLight={sun:{color:number;power:number;from:readonly [number,number,number]};fill:{sky:number;ground:number;power:number};/** how strongly the sky is reflected */reflect:number;air:{color:number;near:number;far:number};/** the sky as it is reflected */sky:{top:number;low:number;ground:number;glow:number};/** painted clouds overhead, or a plain sky */clouds:boolean};
/** The same everywhere, so that a jacket or a flight case never changes colour between jobs. */
export const SITE_CAMERA={tone:T.ACESFilmicToneMapping,exposure:1.25} as const;
const DAY:SiteLight={sun:{color:0xffefd6,power:3.6,from:[7,13,-8]},fill:{sky:0xf1f5ff,ground:0x827a68,power:1.2},reflect:.42,air:{color:0xcfe4f2,near:42,far:105},sky:{top:0x7fa6cd,low:0xe8ecec,ground:0x77735f,glow:0xfff0d2},clouds:true};
/** Only the open field by day has been settled in a job. The rest are first settings, to be settled with the first job that moves to each. */
export const SITE_LIGHTS:Readonly<Record<SitePlace,Readonly<Record<SiteTime,SiteLight>>>>=(()=>{
 const dusk:SiteLight={sun:{color:0xffb27a,power:2.2,from:[11,6,-8]},fill:{sky:0xc3c6e6,ground:0x6a5f5c,power:.95},reflect:.34,air:{color:0xd9b9b0,near:42,far:105},sky:{top:0x5a6fa6,low:0xf0b48c,ground:0x5d5650,glow:0xffa562},clouds:false};
 const night:SiteLight={sun:{color:0xa9c0f2,power:.6,from:[-7,13,-8]},fill:{sky:0x8ea6d8,ground:0x2c2f3a,power:.62},reflect:.14,air:{color:0x0f1626,near:36,far:110},sky:{top:0x16213c,low:0x3a4a6e,ground:0x22242c,glow:0xb9ccff},clouds:false};
 // Indoors the big lamps in the roof do the sun's work, at every hour.
 const hall:SiteLight={sun:{color:0xfff4e4,power:2.3,from:[4,15,-5]},fill:{sky:0xf4f4f0,ground:0x7d766c,power:1.35},reflect:.3,air:{color:0x9aa1a8,near:45,far:120},sky:{top:0xb9bfc6,low:0xd9dad6,ground:0x6f6a62,glow:0xfff6e6},clouds:false};
 const bowl=(l:SiteLight):SiteLight=>({...l,air:{...l.air,near:70,far:230}});
 return {outdoors:{day:DAY,dusk,night},hall:{day:hall,dusk:hall,night:hall},stadium:{day:bowl(DAY),dusk:bowl(dusk),night:bowl(night)}};
})();
export const LIGHT_STEPS=['sky','shadows','grade'] as const;export type LightStep=(typeof LIGHT_STEPS)[number];
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),FAR=20;
const SHADOW={type:T.PCFShadowMap,half:13,size:2048,soft:1.8,ahead:6,bias:.022} as const;
/** The same clouds every time, so a picture taken twice is the same picture. */
const chance=(seed:number)=>()=>{seed=(seed*16807)%2147483647;return seed/2147483647;},hex=(n:number)=>'#'+n.toString(16).padStart(6,'0');
function paintSky(low:string,w=2048,h=1024){
 const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d')!,r=chance(20261230),half=h/2,sky=g.createLinearGradient(0,0,0,half);
 for(const [at,col] of [[0,'#2468b4'],[.45,'#4a93d6'],[.8,'#9cc9ec'],[1,low]] as const)sky.addColorStop(at,col);g.fillStyle=sky;g.fillRect(0,0,w,half);g.fillStyle=low;g.fillRect(0,half,w,half);
 const puff=(x:number,y:number,s:number,col:string,a:string)=>{const f=g.createRadialGradient(x,y,s*.1,x,y,s);f.addColorStop(0,col+a);f.addColorStop(.42,col+a);f.addColorStop(1,col+'00');g.fillStyle=f;g.fillRect(x-s,y-s,s*2,s*2);};
 // Low, flat underneath and piled on top. Each is drawn three times so that none is cut at the join.
 for(let i=0;i<12;i++){const x=(i+.2+r()*.6)/12*w,y=half*(.74+r()*.15),long=w*(.02+r()*.032),n=34+Math.floor(r()*16),bits=Array.from({length:n},()=>{const t=r()*2-1,k=1-t*t;return {x:t*long,y:-k*long*(.06+.4*r()*r()),s:long*(.05+.13*k*(.5+.5*r()))};}).sort((a,b)=>a.y-b.y);for(const o of [-w,0,w]){for(const b of bits)puff(x+b.x+o,y+b.y+b.s*.35,b.s*1.15,'#b4c9dd','80');for(const b of bits)puff(x+b.x+o,y+b.y,b.s,'#fdfeff','e6');}}
 return c;
}
/** The hours without painted clouds. */
function plainSky(l:SiteLight){const c=document.createElement('canvas');c.width=4;c.height=256;const g=c.getContext('2d')!,s=g.createLinearGradient(0,0,0,128);s.addColorStop(0,hex(l.sky.top));s.addColorStop(1,hex(l.air.color));g.fillStyle=s;g.fillRect(0,0,4,128);g.fillStyle=hex(l.air.color);g.fillRect(0,128,4,128);return c;}
/** The grade sits inside the step that already turns light into screen colour, so there is no extra pass: a touch more contrast, warm lights, cool shades. Nothing else in the game uses this slot. */
const GRADE='vec3 CustomToneMapping( vec3 color ) {vec3 c=ACESFilmicToneMapping(color);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.05);c*=mix(vec3(.98,.995,1.02),vec3(1.025,1.004,.965),smoothstep(.04,.6,l));vec3 s=c*c*(3.-2.*c);return clamp(mix(c,s,.16),0.,1.);}';
const PLAIN='vec3 CustomToneMapping( vec3 color ) { return color; }';
export type SiteLookOptions={when:SiteTime;where:SitePlace;/** the job's own sun and fill, when it already has them; otherwise they are made here */sun?:T.DirectionalLight;fill?:T.HemisphereLight;/** the job's own sky, hidden while this one shows */sky?:T.Object3D;/** a different side for the sun, for a job that is built round it */from?:readonly [number,number,number];steps?:Iterable<LightStep>};
export class SiteLook{
 readonly light:SiteLight;readonly sun:T.DirectionalLight;readonly fill:T.HemisphereLight;/** towards the sun */readonly dir:T.Vector3;private root=new T.Group();private env:T.Texture;private dome:T.Mesh;private want:Set<LightStep>;private low=false;private made:boolean;
 private before;private side=V();private up=V();private ahead=V();private mid=V();
 constructor(private scene:T.Scene,private renderer:T.WebGLRenderer,private o:SiteLookOptions){
  const l=this.light=SITE_LIGHTS[o.where][o.when];this.want=new Set(o.steps??LIGHT_STEPS);this.dir=V(...(o.from??l.sun.from)).normalize();this.made=!o.sun;
  this.sun=o.sun??new T.DirectionalLight();this.fill=o.fill??new T.HemisphereLight();if(!o.sun){this.sun.castShadow=true;this.sun.shadow.camera.near=1;this.root.add(this.sun,this.sun.target);renderer.shadowMap.enabled=true;}if(!o.fill)this.root.add(this.fill);
  const s=this.sun.shadow,c=s.camera;this.before={sun:this.sun.color.clone(),power:this.sun.intensity,sky:this.fill.color.clone(),ground:this.fill.groundColor.clone(),fill:this.fill.intensity,tone:renderer.toneMapping,exposure:renderer.toneMappingExposure,type:renderer.shadowMap.type,box:[c.left,c.right,c.top,c.bottom],far:c.far,size:s.mapSize.x,bias:s.normalBias,soft:s.radius,env:scene.environment,reflect:scene.environmentIntensity,fog:scene.fog,back:scene.background};
  this.side.crossVectors(V(0,1,0),this.dir).normalize();this.up.crossVectors(this.dir,this.side).normalize();
  this.env=yardSky(renderer,{...l.sky,sun:this.dir});const map=new T.CanvasTexture(l.clouds?paintSky(hex(l.air.color)):plainSky(l));map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;
  this.dome=new T.Mesh(new T.SphereGeometry(92,40,20),new T.MeshBasicMaterial({map,side:T.BackSide,fog:false,depthWrite:false,toneMapped:false}));this.dome.renderOrder=-5;this.root.add(this.dome);scene.add(this.root);this.wear();
 }
 set(steps:Iterable<LightStep>){this.want=new Set(steps);this.wear();}
 /** Straight after the job's own quality check. A job that had a look of its own goes back to it on a phone that cannot keep up; one that was built on this keeps its light and only gives up reflections and fine shadows. */
 ease(level:string|undefined){const low=level==='low';if(low!==this.low){this.low=low;this.wear();}}
 private has(s:LightStep){return this.want.has(s)&&(!this.low||this.made);}
 private wear(){
  const {scene,renderer,sun,fill,light:l,before:b}=this,sky=this.has('sky'),shadows=this.has('shadows'),grade=this.has('grade'),h=SHADOW.half,s=sun.shadow,c=s.camera;
  scene.environment=sky?this.low?null:this.env:b.env;scene.environmentIntensity=sky?l.reflect:b.reflect;scene.fog=sky?new T.Fog(l.air.color,l.air.near,l.air.far):b.fog;scene.background=sky?new T.Color(l.air.color):b.back;this.dome.visible=sky&&this.o.where!=='hall';if(this.o.sky)this.o.sky.visible=!sky;
  if(sky){sun.color.set(l.sun.color);sun.intensity=l.sun.power;fill.color.set(l.fill.sky);fill.groundColor.set(l.fill.ground);fill.intensity=l.fill.power*(this.low?1.3:1);renderer.toneMappingExposure=SITE_CAMERA.exposure;}else{sun.color.copy(b.sun);sun.intensity=b.power;fill.color.copy(b.sky);fill.groundColor.copy(b.ground);fill.intensity=b.fill;renderer.toneMappingExposure=b.exposure;}
  [c.left,c.right,c.top,c.bottom]=shadows?[-h,h,h,-h]:b.box;c.far=shadows?FAR*2+6:b.far;c.updateProjectionMatrix();const size=shadows?this.low?SHADOW.size/2:SHADOW.size:b.size;if(s.mapSize.x!==size){s.mapSize.set(size,size);s.map?.dispose();s.map=null;}s.radius=shadows?SHADOW.soft:b.soft;s.normalBias=shadows?SHADOW.bias:b.bias;renderer.shadowMap.type=shadows?SHADOW.type:b.type;
  const chunk=T.ShaderChunk as Record<string,string>;if(grade)chunk.tonemapping_pars_fragment=chunk.tonemapping_pars_fragment.replace(PLAIN,GRADE);renderer.toneMapping=grade?T.CustomToneMapping:sky?SITE_CAMERA.tone:b.tone;
 }
 /** Once a frame, after the job has placed its camera: the shadow is fitted round what is on screen, and moves in whole steps so that its edges never crawl. */
 step(camera:T.PerspectiveCamera,at:{x:number;z:number}){
  this.dome.position.set(camera.position.x,0,camera.position.z);if(!this.has('shadows'))return;
  const {sun}=this,t=SHADOW.half*2/SHADOW.size;camera.getWorldDirection(this.ahead).setY(0);if(this.ahead.lengthSq()>.01)this.ahead.normalize();this.mid.set(at.x,0,at.z).addScaledVector(this.ahead,SHADOW.ahead);const a=this.mid.dot(this.side),b=this.mid.dot(this.up);this.mid.addScaledVector(this.side,Math.round(a/t)*t-a).addScaledVector(this.up,Math.round(b/t)*t-b);sun.target.position.copy(this.mid);sun.position.copy(this.mid).addScaledVector(this.dir,FAR);
 }
 dispose(){this.want.clear();this.wear();this.env.dispose();const m=this.dome.material as T.MeshBasicMaterial;m.map?.dispose();m.dispose();this.dome.geometry.dispose();if(this.made)this.sun.shadow.dispose();this.root.removeFromParent();}
}

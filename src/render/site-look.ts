import * as T from 'three';
import {yardSky} from '../site-service/event-yard-wear';
import {drawPeopleApart} from './people-light';
/** One look for the whole game. A job says when and where it is, and gets its
 * light from here: tone mapping, exposure, sun, sky fill, what shiny things
 * reflect, shadows, haze and grade. No job keeps numbers of its own.
 *
 * Riverside is locked and does not use this. It takes nothing from here, and
 * nothing here changes what it shares. */
export type SiteTime='day'|'dusk'|'night';export type SitePlace='outdoors'|'hall'|'stadium';
export type SiteLight={sun:{color:number;power:number;from:readonly [number,number,number]};fill:{sky:number;ground:number;power:number};/** how strongly the sky is reflected */reflect:number;air:{color:number;near:number;far:number};/** the sky as it is reflected */sky:{top:number;low:number;ground:number;glow:number};/** painted clouds overhead, or a plain sky */clouds:boolean;/** faces keep the light they were approved in, or take the light of the hour */ownFaces:boolean};
/** The same everywhere, so that a jacket or a flight case never changes colour between jobs. */
export const SITE_CAMERA={tone:T.ACESFilmicToneMapping,exposure:1.25} as const;
const DAY:SiteLight={sun:{/* the colour in PEOPLE_LIGHT, because faces take a little of it straight from the sun */color:0xfff1d8,power:3.6,from:[7,13,-8]},fill:{sky:0xf1f5ff,ground:0x827a68,power:1.2},reflect:.42,air:{color:0xcfe4f2,near:42,far:105},sky:{top:0x7fa6cd,low:0xe8ecec,ground:0x77735f,glow:0xfff0d2},clouds:true,ownFaces:true};
/** Only the open field by day has been settled in a job. The rest are first settings, to be settled with the first job that moves to each. */
export const SITE_LIGHTS:Readonly<Record<SitePlace,Readonly<Record<SiteTime,SiteLight>>>>=(()=>{
 const dusk:SiteLight={sun:{color:0xffb27a,power:2.2,from:[11,6,-8]},fill:{sky:0xc3c6e6,ground:0x6a5f5c,power:.95},reflect:.34,air:{color:0xd9b9b0,near:42,far:105},sky:{top:0x5a6fa6,low:0xf0b48c,ground:0x5d5650,glow:0xffa562},clouds:false,ownFaces:false};
 const night:SiteLight={sun:{color:0xa9c0f2,power:.6,from:[-7,13,-8]},fill:{sky:0x8ea6d8,ground:0x2c2f3a,power:.62},reflect:.14,air:{color:0x0f1626,near:36,far:110},sky:{top:0x16213c,low:0x3a4a6e,ground:0x22242c,glow:0xb9ccff},clouds:false,ownFaces:false};
 // Indoors the big lamps in the roof do the sun's work, at every hour. SiteLook.house() turns them down.
 const hall:SiteLight={sun:{color:0xfff8ee,power:2.7,from:[4,15,-5]},fill:{sky:0xeef3fb,ground:0x7d766c,power:1.5},reflect:.3,air:{color:0x39424c,near:45,far:120},sky:{top:0xb9bfc6,low:0xd9dad6,ground:0x6f6a62,glow:0xfff6e6},clouds:false,ownFaces:true};
 const bowl=(l:SiteLight):SiteLight=>({...l,air:{...l.air,near:70,far:230}});
 return {outdoors:{day:DAY,dusk,night},hall:{day:hall,dusk:hall,night:hall},stadium:{day:bowl(DAY),dusk:bowl(dusk),night:bowl(night)}};
})();
export const LIGHT_STEPS=['sky','shadows','grade'] as const;export type LightStep=(typeof LIGHT_STEPS)[number];
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),FAR=20;
const SHADOW={type:T.PCFShadowMap,half:13,size:2048,soft:1.8,ahead:6,bias:.022} as const;
/** The same clouds every time, so a picture taken twice is the same picture. */
const chance=(seed:number)=>()=>{seed=(seed*16807)%2147483647;return seed/2147483647;},hex=(n:number)=>'#'+n.toString(16).padStart(6,'0');
/** Four heaps of cloud: crisp at the edge, flat underneath, white on top and a little shaded below. */
function paintClouds(){
 const W=512,H=256,c=document.createElement('canvas');c.width=W*2;c.height=H*2;const all=c.getContext('2d')!,r=chance(20261230);/* Clear, but white underneath, or the edges go dark when seen from far off. */all.fillStyle='rgba(240,246,252,.004)';all.fillRect(0,0,W*2,H*2);
 for(let k=0;k<4;k++){const one=document.createElement('canvas');one.width=W;one.height=H;const g=one.getContext('2d')!,base=H*.8,n=8+k%2*2,tall=.62+r()*.38,peak=.36+r()*.28,bits=Array.from({length:n},(_,i)=>{const t=(i+.5)/n,e=t<peak?t/peak:(1-t)/(1-peak),h=Math.sin(e*Math.PI/2);return {x:W*(.1+.8*t)+(r()-.5)*14,y:base-h*H*.33*tall*(.75+.4*r()),s:W*(.045+.085*h)*(.85+.3*r())};});
  g.save();g.beginPath();g.rect(0,0,W,base);g.clip();g.fillStyle='#fff';g.beginPath();for(const b of bits){g.moveTo(b.x+b.s,b.y);g.arc(b.x,b.y,b.s,0,7);}const lo=bits[0],hi=bits[n-1];g.roundRect(lo.x-lo.s*1.5,base-24,hi.x-lo.x+lo.s*1.5+hi.s*1.5,40,20);for(const b of bits)g.rect(b.x-b.s*.8,b.y,b.s*1.6,base-b.y);g.fill();g.restore();
  g.globalCompositeOperation='source-atop';const d=g.createLinearGradient(0,base-H*.42,0,base);d.addColorStop(0,'#fff');d.addColorStop(.5,'#f3f7fb');d.addColorStop(1,'#bfd0e2');g.fillStyle=d;g.fillRect(0,0,W,H);
  for(const b of [...bits].sort((p,q)=>p.y-q.y)){const q=g.createRadialGradient(b.x-b.s*.25,b.y-b.s*.35,b.s*.35,b.x,b.y,b.s);q.addColorStop(0,'rgba(255,255,255,.95)');q.addColorStop(.75,'rgba(255,255,255,.5)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.beginPath();g.arc(b.x,b.y,b.s,0,7);g.fill();}
  all.drawImage(one,k%2*W,(k>>1)*H);}
 return c;
}
/** Which way, how high and how wide, in degrees: few of them, and smaller towards the horizon. */
const CLOUDS=[[18,17,21],[62,8,9],[104,22,26],[151,9.5,11],[196,15,18],[238,7.5,8],[281,20,24],[330,10,12]] as const;
function cloudMesh(){
 const pos:number[]=[],uv:number[]=[],col:number[]=[],ix:number[]=[],R=88,q=Math.PI/180;
 CLOUDS.forEach(([way,up,wide],i)=>{const a=way*q,e=up*q,w=R*Math.tan(wide*q/2),h=w/2,x=Math.sin(a),z=Math.cos(a),k=i%4,u=k%2/2,v=1-(k>>1)/2,far=Math.min(1,(up-6)/12),t=[.9+.1*far,.95+.05*far,1];
  for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){pos.push(x*R*Math.cos(e)-z*sx*w-x*Math.sin(e)*sy*h,R*Math.sin(e)+Math.cos(e)*sy*h,z*R*Math.cos(e)+x*sx*w-z*Math.sin(e)*sy*h);uv.push(u+(sx+1)/4,v-(1-sy)/4);col.push(...t);}ix.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);});
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(ix);
 const map=new T.CanvasTexture(paintClouds());map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;const m=new T.Mesh(g,new T.MeshBasicMaterial({map,vertexColors:true,transparent:true,side:T.DoubleSide,fog:false,depthWrite:false,toneMapped:false}));m.renderOrder=-4.5;m.frustumCulled=false;return m;
}
/** Blue at the top to haze at the bottom. */
function paintSky(l:SiteLight){const c=document.createElement('canvas');c.width=4;c.height=256;const g=c.getContext('2d')!,s=g.createLinearGradient(0,0,0,128);for(const [at,col] of l.clouds?[[0,'#2468b4'],[.45,'#4a93d6'],[.8,'#9cc9ec'],[1,hex(l.air.color)]] as const:[[0,hex(l.sky.top)],[1,hex(l.air.color)]] as const)s.addColorStop(at,col);g.fillStyle=s;g.fillRect(0,0,4,128);g.fillStyle=hex(l.air.color);g.fillRect(0,128,4,128);return c;}
/** The grade sits inside the step that already turns light into screen colour, so there is no extra pass: a touch more contrast, warm lights, cool shades. Nothing else in the game uses this slot. */
const GRADE='vec3 CustomToneMapping( vec3 color ) {vec3 c=ACESFilmicToneMapping(color);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.02);c*=mix(vec3(.98,.995,1.02),vec3(1.01,1.002,.988),smoothstep(.04,.6,l));vec3 s=c*c*(3.-2.*c);return clamp(mix(c,s,.12),0.,1.);}';
const PLAIN='vec3 CustomToneMapping( vec3 color ) { return color; }';
export type SiteLookOptions={when:SiteTime;where:SitePlace;/** the job's own sun and fill, when it already has them; otherwise they are made here */sun?:T.DirectionalLight;fill?:T.HemisphereLight;/** the job's own sky, hidden while this one shows */sky?:T.Object3D;/** a different side for the sun, for a job that is built round it */from?:readonly [number,number,number];steps?:Iterable<LightStep>;/** metres of shadow either side of the middle, for a job seen from further off */reach?:number;/** anybody who does not go by one of the names in people-light.ts */people?:()=>Iterable<T.Object3D>};
export class SiteLook{
 readonly light:SiteLight;readonly sun:T.DirectionalLight;readonly fill:T.HemisphereLight;/** towards the sun */readonly dir:T.Vector3;private root=new T.Group();private env:T.Texture;private dome:T.Mesh;private clouds:T.Mesh|null=null;private want:Set<LightStep>;private low=false;private made:boolean;
 private before;private side=V();private up=V();private ahead=V();private mid=V();
 constructor(private scene:T.Scene,private renderer:T.WebGLRenderer,private o:SiteLookOptions){
  const l=this.light=SITE_LIGHTS[o.where][o.when];this.want=new Set(o.steps??LIGHT_STEPS);this.dir=V(...(o.from??l.sun.from)).normalize();this.made=!o.sun;
  this.sun=o.sun??new T.DirectionalLight();this.fill=o.fill??new T.HemisphereLight();if(!o.sun){this.sun.castShadow=true;this.sun.shadow.camera.near=1;this.root.add(this.sun,this.sun.target);renderer.shadowMap.enabled=true;}if(!o.fill)this.root.add(this.fill);
  const s=this.sun.shadow,c=s.camera;this.before={sun:this.sun.color.clone(),power:this.sun.intensity,sky:this.fill.color.clone(),ground:this.fill.groundColor.clone(),fill:this.fill.intensity,tone:renderer.toneMapping,exposure:renderer.toneMappingExposure,type:renderer.shadowMap.type,box:[c.left,c.right,c.top,c.bottom],far:c.far,size:s.mapSize.x,bias:s.normalBias,soft:s.radius,env:scene.environment,reflect:scene.environmentIntensity,fog:scene.fog,back:scene.background};
  this.side.crossVectors(V(0,1,0),this.dir).normalize();this.up.crossVectors(this.dir,this.side).normalize();
  this.env=yardSky(renderer,{...l.sky,sun:this.dir});const map=new T.CanvasTexture(paintSky(l));map.colorSpace=T.SRGBColorSpace;
  this.dome=new T.Mesh(new T.SphereGeometry(92,40,20),new T.MeshBasicMaterial({map,side:T.BackSide,fog:false,depthWrite:false,toneMapped:false}));this.dome.renderOrder=-5;if(l.clouds)this.dome.add(this.clouds=cloudMesh());this.root.add(this.dome);scene.add(this.root);this.wear();
 }
 set(steps:Iterable<LightStep>){this.want=new Set(steps);this.wear();}
 /** Straight after the job's own quality check. A job that had a look of its own goes back to it on a phone that cannot keep up; one that was built on this keeps its light and only gives up reflections and fine shadows. */
 ease(level:string|undefined){const low=level==='low';if(low!==this.low){this.low=low;this.wear();if(this.lamps.level<1||this.lamps.tint!==null)this.house(this.lamps.level,this.lamps.tint);}}
 private get away(){return Math.max(FAR,(this.o.reach??0)*1.6);}
 private has(s:LightStep){return this.want.has(s)&&(!this.low||this.made);}
 private wear(){
  const {scene,renderer,sun,fill,light:l,before:b}=this,sky=this.has('sky'),shadows=this.has('shadows'),grade=this.has('grade'),h=this.o.reach??SHADOW.half,s=sun.shadow,c=s.camera;
  scene.environment=sky?this.low?null:this.env:b.env;scene.environmentIntensity=sky?l.reflect:b.reflect;scene.fog=sky?new T.Fog(l.air.color,l.air.near,l.air.far):b.fog;scene.background=sky?new T.Color(l.air.color):b.back;this.dome.visible=sky&&this.o.where!=='hall';if(this.o.sky)this.o.sky.visible=!sky;
  if(sky){sun.color.set(l.sun.color);sun.intensity=l.sun.power;fill.color.set(l.fill.sky);fill.groundColor.set(l.fill.ground);fill.intensity=l.fill.power*(this.low?1.3:1);renderer.toneMappingExposure=SITE_CAMERA.exposure;}else{sun.color.copy(b.sun);sun.intensity=b.power;fill.color.copy(b.sky);fill.groundColor.copy(b.ground);fill.intensity=b.fill;renderer.toneMappingExposure=b.exposure;}
  [c.left,c.right,c.top,c.bottom]=shadows?[-h,h,h,-h]:b.box;c.far=shadows?this.away*2+6:b.far;c.updateProjectionMatrix();const size=shadows?this.low?SHADOW.size/2:SHADOW.size:b.size;if(s.mapSize.x!==size){s.mapSize.set(size,size);s.map?.dispose();s.map=null;}s.radius=shadows?SHADOW.soft:b.soft;s.normalBias=shadows?SHADOW.bias:b.bias;renderer.shadowMap.type=shadows?SHADOW.type:b.type;
  const chunk=T.ShaderChunk as Record<string,string>;if(grade)chunk.tonemapping_pars_fragment=chunk.tonemapping_pars_fragment.replace(PLAIN,GRADE);renderer.toneMapping=grade?T.CustomToneMapping:sky?SITE_CAMERA.tone:b.tone;
 }
 /** Once a frame, after the job has placed its camera: the shadow is fitted round what is on screen, and moves in whole steps so that its edges never crawl. */
 step(camera:T.Camera,at:{x:number;z:number}){
  this.dome.position.set(camera.position.x,0,camera.position.z);if(!this.has('shadows'))return;
  const {sun}=this,t=(this.o.reach??SHADOW.half)*2/SHADOW.size;camera.getWorldDirection(this.ahead).setY(0);if(this.ahead.lengthSq()>.01)this.ahead.normalize();this.mid.set(at.x,0,at.z).addScaledVector(this.ahead,SHADOW.ahead);const a=this.mid.dot(this.side),b=this.mid.dot(this.up);this.mid.addScaledVector(this.side,Math.round(a/t)*t-a).addScaledVector(this.up,Math.round(b/t)*t-b);sun.target.position.copy(this.mid);sun.position.copy(this.mid).addScaledVector(this.dir,this.away);
 }
 private lamps={level:1,sun:1,fill:1,tint:null as number|null};
 /** Somewhere the lamps can be turned down: 1 is a working light and 0 is dark for the show. People go down with the place they stand in. */
 house(level:number,tint:number|null=null){const k=Math.max(0,Math.min(1,level));this.lamps={level:k,sun:.01+.99*k,/* enough left to see a full house and the rig over it */fill:.36+.64*k,tint};if(!this.has('sky'))return;const {scene,light:l,sun,fill}=this;sun.intensity=l.sun.power*this.lamps.sun;fill.intensity=l.fill.power*this.lamps.fill*(this.low?1.3:1);fill.color.set(tint??l.fill.sky);scene.environmentIntensity=l.reflect*k;const air=.33+.67*k;(scene.background as T.Color).set(l.air.color).multiplyScalar(air);(scene.fog as T.Fog).color.set(l.air.color).multiplyScalar(air);}
 /** Draws the job, in place of its own render call. */
 render(camera:T.Camera){const {o,scene,renderer}=this;if(this.light.ownFaces&&(this.has('sky')||this.has('grade')))drawPeopleApart(renderer,scene,camera,this.sun,this.fill,o.people?.(),undefined,this.lamps);else renderer.render(scene,camera);}
 dispose(){this.want.clear();this.wear();this.env.dispose();for(const d of [this.dome,this.clouds]){if(!d)continue;const m=d.material as T.MeshBasicMaterial;m.map?.dispose();m.dispose();d.geometry.dispose();}if(this.made)this.sun.shadow.dispose();this.root.removeFromParent();}
}

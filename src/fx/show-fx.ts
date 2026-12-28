/** One small effects kit for the show at the end of a job: light beams in haze,
 * coloured light on the crowd, confetti, spark fountains, smoke and fireworks.
 *
 * Scenic only: nothing here is a fixture plan, a crowd model or real pyro data.
 * Each layer is a single instanced draw. All motion is a closed-form function
 * of show time in the shader, so a frame costs a few uniforms and one short
 * beam list: no particle loop, no buffers rebuilt and nothing allocated. */
import * as T from 'three';
import {BREATH_HZ,FX_LEVELS,PAPER_DRAG,beamLift,colourStep,ease,fxRandom,paperLandTime,spaceShells,type FxPoint,type FxQuality,type FxShell} from './fx-core';

export type FxBeam={from:FxPoint;to:FxPoint;
 /** Where the beam points during the lift. Leave out for a lamp that stays put. */
 sky?:FxPoint;
 /** Half width where it lands. */
 width:number;sweep:number;gain?:number;
 /** Height of the floor it lands on. Leave out for no pool of light. */
 floor?:number;
 /** Also light the people it passes over (first four only). */
 crowd?:boolean};
export type FxHaze={at:FxPoint;size:readonly [number,number];colour:number;strength:number};
export type FxCannon={at:FxPoint;aim:FxPoint;spread:number};
export type FxConfetti={cannons:readonly FxCannon[];shots:readonly number[];pieces:number;size:number;floor:number;colours:readonly number[]};
export type FxFountains={at:readonly FxPoint[];height:number;starts:readonly number[];seconds:number};
export type FxShow={seed:number;palette:readonly number[];
 /** Everything repeats after this many seconds. */
 loop:number;origin?:FxPoint;beams?:readonly FxBeam[];haze?:readonly FxHaze[];confetti?:FxConfetti;fountains?:FxFountains;shells?:readonly FxShell[];
 /** Middle of the stage opening, for the coloured edge light on the crowd. */
 glow?:FxPoint};

const WASH=4;
const RISE=1.15;
const hash=`float fxHash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}`;
/** Bright tints are converted first and then faded, so soft edges stay soft.
 * The tiny grain hides banding in dark skies. */
const glowOut=`gl_FragColor=vec4(tint,1.0);
 #include <colorspace_fragment>
 gl_FragColor.rgb=max(vec3(0.0),gl_FragColor.rgb*glow+(fxHash(gl_FragCoord.xy)-0.5)*0.008*step(0.004,glow));`;

const beamVertex=`attribute vec3 aFrom;attribute vec3 aTo;attribute vec3 aColour;attribute vec3 aBeam;
varying vec3 vColour;varying vec3 vWorld;varying float vSide;varying float vWide;varying float vAlong;varying float vGain;
void main(){
 vec3 a=(modelMatrix*vec4(aFrom,1.0)).xyz,b=(modelMatrix*vec4(aTo,1.0)).xyz,p=mix(a,b,position.y);
 vec3 side=cross(normalize(b-a),normalize(cameraPosition-p));float across=length(side);
 vWide=mix(0.11,aBeam.x,position.y);vSide=position.x*vWide;p+=side/max(across,0.001)*vSide;
 vColour=aColour;vWorld=p;vAlong=position.y;vGain=aBeam.y*smoothstep(0.04,0.40,across);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);
}`;
const beamFragment=`uniform float uPower;uniform float uTime;uniform float uMist;uniform sampler2D uNoise;
varying vec3 vColour;varying vec3 vWorld;varying float vSide;varying float vWide;varying float vAlong;varying float vGain;
${hash}
void main(){
 float s=abs(vSide/vWide),core=exp(-s*s*16.0),body=(1.0-s)*(1.0-s);
 float along=(0.10+0.90*pow(1.0-vAlong,1.35))*smoothstep(0.0,0.015,vAlong)*(1.0-smoothstep(0.72,1.0,vAlong));
 float mist=1.0;
 if(uMist>0.5){
  float a=texture2D(uNoise,vec2(vWorld.x+vWorld.z*0.6,vWorld.y)*0.055+vec2(uTime*0.010,-uTime*0.006)).r;
  float b=texture2D(uNoise,vec2(vWorld.x-vWorld.z*0.5,vWorld.y*1.3)*0.135+vec2(-uTime*0.017,uTime*0.008)).r;
  mist=0.42+1.25*a*(0.45+b);
 }
 float glow=uPower*vGain*along*(0.62*body+0.55*core)*mist;
 vec3 tint=mix(vColour,vec3(1.0),0.55*core*(1.0-vAlong)*(1.0-vAlong));
 ${glowOut}
}`;
/** Lamp face: a small hot lens that opens up as the beam turns towards you. */
const lampVertex=`attribute vec3 aFrom;attribute vec3 aTo;attribute vec3 aColour;attribute vec3 aBeam;
varying vec2 vUv;varying vec3 vColour;varying float vGain;
void main(){
 vec3 a=(modelMatrix*vec4(aFrom,1.0)).xyz,b=(modelMatrix*vec4(aTo,1.0)).xyz;
 float facing=max(0.0,dot(normalize(b-a),normalize(cameraPosition-a)));facing*=facing;facing*=facing;
 vUv=position.xy;vColour=aColour;vGain=0.75+0.45*facing;
 vec4 eye=viewMatrix*vec4(a,1.0);eye.xy+=position.xy*(0.62+0.85*facing);eye.z+=0.25;gl_Position=projectionMatrix*eye;
}`;
const lampFragment=`uniform float uPower;varying vec2 vUv;varying vec3 vColour;varying float vGain;
${hash}
void main(){
 float d=length(vUv);if(d>=1.0)discard;
 float lens=1.0-smoothstep(0.10,0.24,d),halo=pow(1.0-d,2.6),streak=exp(-abs(vUv.y)*26.0)*pow(1.0-abs(vUv.x),3.0)*0.55;
 float glow=uPower*vGain*(lens+halo*0.8+streak);vec3 tint=mix(vColour,vec3(1.0),0.75*lens);
 ${glowOut}
}`;
/** Pool of light on the floor, stretched the way the beam leans. */
const poolVertex=`attribute vec3 aFrom;attribute vec3 aTo;attribute vec3 aColour;attribute vec3 aBeam;attribute float aFloor;
varying vec2 vUv;varying vec3 vColour;varying float vGain;varying vec3 vWorld;
void main(){
 vec2 lean=aTo.xz-aFrom.xz;float reach=length(lean),drop=max(0.5,aFrom.y-aFloor);vec2 dir=lean/max(reach,0.001);
 float longer=aBeam.x*1.5*sqrt(1.0+reach*reach/(drop*drop));
 vec2 p=aTo.xz+dir*position.y*longer+vec2(-dir.y,dir.x)*position.x*aBeam.x*1.5;
 vec4 world=modelMatrix*vec4(p.x,aFloor,p.y,1.0);vWorld=world.xyz;
 vUv=position.xy;vColour=aColour;vGain=aBeam.z;gl_Position=projectionMatrix*viewMatrix*world;
}`;
const poolFragment=`uniform float uPower;uniform float uMist;uniform sampler2D uNoise;varying vec2 vUv;varying vec3 vColour;varying float vGain;varying vec3 vWorld;
${hash}
void main(){
 float d=length(vUv);if(d>=1.0)discard;
 float rough=uMist>0.5?0.72+0.5*texture2D(uNoise,vWorld.xz*0.31).r:1.0;
 float glow=uPower*vGain*(0.42*(1.0-smoothstep(0.25,0.80,d))+0.20*(1.0-d))*rough;vec3 tint=vColour;
 ${glowOut}
}`;
/** Haze banks (life 0) and smoke puffs (life above 0) share one soft card. */
const hazeVertex=`attribute vec3 aAt;attribute vec2 aSize;attribute vec3 aColour;attribute vec4 aPuff;attribute float aRise;
uniform float uTime;uniform float uLoop;varying vec2 vUv;varying vec3 vColour;varying float vGain;varying float vSeed;
void main(){
 vec3 p=aAt;float grow=1.0,gain=aPuff.w;
 if(aPuff.y>0.0){
  float age=mod(uTime-aPuff.x,uLoop),u=age/aPuff.y;
  gain*=step(aPuff.x,uTime)*step(u,1.0)*smoothstep(0.0,0.16,u)*(1.0-smoothstep(0.35,1.0,u));
  grow=0.45+0.75*sqrt(clamp(u,0.0,1.0));p.y+=aRise*u;p.x+=aRise*0.25*u;
 }else{p.x+=sin(uTime*0.11+aPuff.x)*0.9;p.y+=sin(uTime*0.17+aPuff.x*1.7)*0.18;}
 vUv=position.xy;vColour=aColour;vGain=gain;vSeed=aPuff.x;
 vec4 eye=modelViewMatrix*vec4(p,1.0);eye.xy+=position.xy*aSize*grow*step(0.0005,gain);gl_Position=projectionMatrix*eye;
}`;
const hazeFragment=`uniform float uPower;uniform float uTime;uniform float uMist;uniform sampler2D uNoise;varying vec2 vUv;varying vec3 vColour;varying float vGain;varying float vSeed;
${hash}
void main(){
 float d=length(vUv);if(d>=1.0)discard;
 float fall=1.0-d*d;fall*=fall;
 if(uMist>0.5){
  float a=texture2D(uNoise,vUv*0.21+vec2(vSeed*0.37+uTime*0.012,vSeed*0.19)).r,b=texture2D(uNoise,vUv*0.47+vec2(vSeed*0.11-uTime*0.019,uTime*0.007)).r;
  fall*=0.25+1.5*a*(0.35+b);
 }
 float glow=uPower*vGain*fall;vec3 tint=vColour;
 ${glowOut}
}`;
const paperVertex=`attribute vec3 aFrom;attribute vec3 aSpeed;attribute vec4 aPaper;attribute vec3 aTurn;attribute vec3 aColour;
uniform float uTime;uniform float uLoop;uniform float uPower;uniform float uSize;uniform float uCalm;uniform float uFloor;varying vec3 vColour;
void main(){
 float started=step(aPaper.x,uTime),age=mod(uTime-aPaper.x,uLoop),land=aPaper.y;
 if(uCalm>0.5){started=1.0;age=land+1.0;}
 float a=min(age,land),spent=(1.0-exp(-${PAPER_DRAG.toFixed(2)}*a))/${PAPER_DRAG.toFixed(2)};
 vec3 p=aFrom+vec3(aSpeed.x,aSpeed.y+aPaper.z,aSpeed.z)*spent;p.y-=aPaper.z*a;
 float loose=1.0-exp(-a*1.1),sway=a*aTurn.z+aPaper.w;p.x+=sin(sway)*0.34*loose;p.z+=cos(sway*0.8)*0.26*loose;
 // Tumble through the air, lie down over the last third of a second, stay put.
 float down=smoothstep(land-0.35,land,age);
 float flip=aTurn.x*a+aPaper.w,roll=aTurn.y*a+aPaper.w*2.0;flip=mix(flip,floor(flip/3.14159+0.5)*3.14159,down);
 float c=cos(flip),s=sin(flip),d=cos(roll),e=sin(roll);
 vec3 across=vec3(d,0.0,e),up=vec3(-e*c,s,d*c),face=vec3(e*s,c,-d*s);
 p.y=max(p.y,uFloor+0.02+aTurn.z*0.004);
 // Swept away just before the same piece is needed for the next shot.
 float size=uSize*started*min(1.0,uPower*4.0)*(1.0-smoothstep(uLoop-1.2,uLoop-0.1,age)*(1.0-uCalm))*smoothstep(0.0,0.12,age);
 // A flake right in front of the lens would fill the picture, so it thins out as it gets there.
 size*=smoothstep(1.2,3.0,length((modelViewMatrix*vec4(p,1.0)).xyz));
 p+=(across*position.x*0.62+up*position.y)*size;
 vColour=aColour*(0.58+0.42*abs(dot(face,vec3(0.28,0.86,0.42))));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
}`;
const paperFragment=`varying vec3 vColour;void main(){gl_FragColor=vec4(vColour,1.0);
 #include <colorspace_fragment>
}`;
/** Sparks and firework stars: a short ribbon from where the star is to where it
 * just was, thin and hot at the head. */
const streakVertex=`attribute vec3 aFrom;attribute vec3 aSpeed;attribute vec3 aColour;attribute vec4 aTime;attribute vec4 aStar;
uniform float uTime;uniform float uLoop;varying vec3 vColour;varying vec2 vUv;varying float vGain;varying float vHeat;
vec3 where(float t,vec3 v){float k=aStar.x;return aFrom+v*(1.0-exp(-k*t))/k-vec3(0.0,0.5*aStar.y*t*t,0.0);}
void main(){
 float age=mod(uTime-aTime.x,uLoop),life=aTime.y,n=floor(age/life),a=age-n*life,u=a/life;
 float alive=step(aTime.x,uTime)*step((n+1.0)*life,aTime.z+0.001);
 float q=n*2.399963,c=cos(q),s=sin(q);vec3 v=vec3(aSpeed.x*c-aSpeed.z*s,aSpeed.y,aSpeed.x*s+aSpeed.z*c);
 vec3 head=(modelViewMatrix*vec4(where(a,v),1.0)).xyz,tail=(modelViewMatrix*vec4(where(max(0.0,a-aStar.w),v),1.0)).xyz;
 vec2 dir=head.xy-tail.xy;float far=length(dir);dir=far>0.0001?dir/far:vec2(0.0,1.0);
 // Never thinner than about a pixel, so distant stars stay steady.
 float wide=max(aStar.z,-head.z*0.0016)*alive;
 vec3 p=mix(tail,head,position.y*0.5+0.5);p.xy+=vec2(-dir.y,dir.x)*position.x*wide+dir*position.y*wide;
 vUv=position.xy;vHeat=1.0-smoothstep(0.0,0.30,u);vColour=aColour;vGain=alive*aTime.w*smoothstep(0.0,0.05,u)*pow(1.0-u,1.25);
 gl_Position=projectionMatrix*vec4(p,1.0);
}`;
const streakFragment=`uniform float uPower;varying vec3 vColour;varying vec2 vUv;varying float vGain;varying float vHeat;
${hash}
void main(){
 float along=vUv.y*0.5+0.5,side=1.0-vUv.x*vUv.x,glow=uPower*vGain*side*side*along*along*1.5;
 vec3 tint=mix(vColour,vec3(1.0,0.96,0.86),clamp(vHeat*0.75+0.35*along*side-0.25,0.0,1.0));
 ${glowOut}
}`;

/** Soft cloud noise that tiles, made once per show. */
function cloudTexture(seed:number){
 const n=64,data=new Uint8Array(n*n),r=fxRandom(seed),octaves=[4,8,16].map(size=>({size,cells:Float32Array.from({length:size*size},()=>r())}));
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  let v=0;for(const [o,{size,cells}] of octaves.entries()){
   const u=x/n*size,w=y/n*size,x0=Math.floor(u),y0=Math.floor(w),a=ease(u-x0),b=ease(w-y0),at=(i:number,j:number)=>cells[(j%size)*size+i%size];
   v+=((at(x0,y0)*(1-a)+at(x0+1,y0)*a)*(1-b)+(at(x0,y0+1)*(1-a)+at(x0+1,y0+1)*a)*b)*[.55,.30,.15][o];
  }
  data[y*n+x]=Math.round(ease((v-.22)/.56)*255);
 }
 const map=new T.DataTexture(data,n,n,T.RedFormat);map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;return map;
}
const instanced=(from:T.BufferGeometry,count:number)=>{const g=new T.InstancedBufferGeometry();g.index=from.index;g.setAttribute('position',from.attributes.position);g.instanceCount=count;return g;};
const list=(rows:readonly (readonly number[])[],size:number)=>new T.InstancedBufferAttribute(Float32Array.from(rows.flat()),size);
const rgb=(hex:number)=>new T.Color(hex).toArray() as [number,number,number];

export class ShowFx{
 readonly group=new T.Group();
 private readonly owned:{dispose():void}[]=[];
 private readonly shared;
 private readonly palette:T.Color[];
 private readonly beams:readonly FxBeam[];
 private aim?:T.InstancedBufferAttribute;private tint?:T.InstancedBufferAttribute;private beam?:T.InstancedBufferAttribute;
 private readonly crowd:number[]=[];
 private readonly wash={
  fxFrom:{value:Array.from({length:WASH},()=>new T.Vector3())},fxAxis:{value:Array.from({length:WASH},()=>new T.Vector3(0,-1,0))},
  fxTint:{value:Array.from({length:WASH},()=>new T.Color(0))},fxSlope:{value:new Array<number>(WASH).fill(.1)},
  fxStage:{value:new T.Vector3()},fxStageTint:{value:new T.Color(0)},
 };
 private readonly work=new T.Color();
 private paper?:T.InstancedBufferGeometry;private papers=0;
 private streak?:T.InstancedBufferGeometry;private streaks=0;
 private banks?:T.InstancedBufferGeometry;private bankCount=0;
 private level?:FxQuality;private disposed=false;

 constructor(private readonly show:FxShow,private readonly calm=false,quality:FxQuality='high'){
  this.group.name='show-fx';this.group.visible=false;if(show.origin)this.group.position.set(...show.origin);
  const noise=cloudTexture(show.seed);this.owned.push(noise);
  this.shared={uPower:{value:0},uTime:{value:0},uLoop:{value:show.loop},uMist:{value:1},uNoise:{value:noise}};
  this.palette=show.palette.map(c=>new T.Color(c));this.beams=show.beams??[];
  this.buildBeams();this.buildHaze();this.buildPaper();this.buildStreaks();
  this.setQuality(quality);
 }
 private mesh(name:string,geometry:T.InstancedBufferGeometry,vertexShader:string,fragmentShader:string,order:number,uniforms:Record<string,T.IUniform>={},solid=false){
  const material=new T.ShaderMaterial({uniforms:{...this.shared,...uniforms},vertexShader,fragmentShader,toneMapped:false,side:T.DoubleSide,...(solid?{}:{
   transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})});
  const mesh=new T.Mesh(geometry,material);mesh.name=name;mesh.frustumCulled=false;mesh.renderOrder=order;mesh.matrixAutoUpdate=false;
  this.group.add(mesh);this.owned.push(geometry,material);
 }
 private buildBeams(){
  const n=this.beams.length;if(!n)return;
  const from=list(this.beams.map(b=>b.from),3),floor=list(this.beams.map(b=>[(b.floor??0)+.05]),1);
  this.aim=list(this.beams.map(b=>b.to),3);this.tint=list(this.beams.map(()=>[0,0,0]),3);this.beam=list(this.beams.map(b=>[b.width,0,0]),3);
  for(const a of [this.aim,this.tint,this.beam])a.setUsage(T.DynamicDrawUsage);
  const attach=(g:T.InstancedBufferGeometry)=>g.setAttribute('aFrom',from).setAttribute('aTo',this.aim!).setAttribute('aColour',this.tint!).setAttribute('aBeam',this.beam!) as T.InstancedBufferGeometry;
  const ribbon=new T.PlaneGeometry(2,1,1,8).translate(0,.5,0),card=new T.PlaneGeometry(2,2);
  this.mesh('fx-pools',attach(instanced(card,n)).setAttribute('aFloor',floor) as T.InstancedBufferGeometry,poolVertex,poolFragment,2);
  this.mesh('fx-beams',attach(instanced(ribbon,n)),beamVertex,beamFragment,4);
  this.mesh('fx-lamps',attach(instanced(card,n)),lampVertex,lampFragment,5);
  this.beams.forEach((b,i)=>{if(b.crowd&&this.crowd.length<WASH)this.crowd.push(i);});
 }
 private buildHaze(){
  const {seed,haze=[],fountains,shells=[]}=this.show,r=fxRandom(seed^0x51ce);
  type Card={at:readonly number[];size:readonly number[];colour:number;puff:readonly number[];rise:number};
  const cards:Card[]=haze.map(h=>({at:h.at,size:h.size,colour:h.colour,puff:[r()*40,0,0,h.strength],rise:0}));
  this.bankCount=cards.length;
  if(!this.calm){
   // Warm smoke lifting off each fountain, and the lit cloud behind a shell.
   if(fountains)for(const start of fountains.starts)for(const at of fountains.at)for(let k=0;k<2;k++)cards.push({at:[at[0]+(r()-.5)*.5,at[1]+.5,at[2]-.2],size:[1.5+r()*.6,1.7+r()*.7],colour:0xffc98a,puff:[start+.25+k*fountains.seconds*.45,3.1,0,.30],rise:2.4});
   for(const s of spaceShells(shells))cards.push({at:s.burst,size:[s.radius*1.15,s.radius*1.15],colour:s.colour,puff:[s.at+RISE,2.6,0,.34],rise:-.6});
  }
  if(!cards.length)return;
  const g=instanced(new T.PlaneGeometry(2,2),cards.length);
  g.setAttribute('aAt',list(cards.map(c=>c.at),3)).setAttribute('aSize',list(cards.map(c=>c.size),2)).setAttribute('aColour',list(cards.map(c=>rgb(c.colour)),3)).setAttribute('aPuff',list(cards.map(c=>c.puff),4)).setAttribute('aRise',list(cards.map(c=>[c.rise]),1));
  this.banks=g;this.mesh('fx-haze',g,hazeVertex,hazeFragment,3);
 }
 private buildPaper(){
  const c=this.show.confetti;if(!c||!c.cannons.length||!c.shots.length)return;
  const r=fxRandom(this.show.seed^0xc0f),from:number[][]=[],speed:number[][]=[],paper:number[][]=[],turn:number[][]=[],colour:number[][]=[];
  // Pieces are dealt round the cannons and shots, so a lower quality level
  // thins every shot evenly instead of losing one.
  for(let i=0;i<c.pieces;i++){
   const cannon=c.cannons[i%c.cannons.length],shot=c.shots[Math.floor(i/c.cannons.length)%c.shots.length],push=.45+.75*Math.sqrt(r()),fall=.95+r()*.75;
   const v=cannon.aim.map(a=>a*push+(r()+r()-1)*cannon.spread),start=shot+r()*.35;
   from.push([...cannon.at]);speed.push(v);paper.push([start,paperLandTime(cannon.at[1],v[1],fall,c.floor),fall,r()*6.28]);
   turn.push([3.2+r()*4.5,(r()-.5)*3,1.1+r()*1.5]);colour.push(rgb(c.colours[Math.floor(r()*c.colours.length)]));
  }
  const g=instanced(new T.PlaneGeometry(1,1),c.pieces);this.paper=g;this.papers=c.pieces;
  g.setAttribute('aFrom',list(from,3)).setAttribute('aSpeed',list(speed,3)).setAttribute('aPaper',list(paper,4)).setAttribute('aTurn',list(turn,3)).setAttribute('aColour',list(colour,3));
  this.mesh('fx-confetti',g,paperVertex,paperFragment,0,{uSize:{value:c.size},uCalm:{value:this.calm?1:0},uFloor:{value:c.floor}},true);
 }
 private buildStreaks(){
  const {fountains,shells=[],seed}=this.show;if(this.calm||!fountains&&!shells.length)return;
  const r=fxRandom(seed^0xf12e);
  type Star={from:readonly number[];speed:readonly number[];colour:readonly number[];time:readonly number[];star:readonly number[]};
  const stars:Star[]=[];
  if(fountains)for(const start of fountains.starts)for(const at of fountains.at)for(let i=0;i<46;i++){
   const a=r()*6.283,lean=Math.sqrt(r())*.17,g=7.5,up=Math.sqrt(2*g*fountains.height)*(.72+.42*r()),life=.62+r()*.42;
   stars.push({from:at,speed:[Math.cos(a)*lean*up,up,Math.sin(a)*lean*up],colour:rgb(r()<.3?0xfff0cf:0xffb04a),time:[start+r()*life,life,fountains.seconds,1],star:[.55,g,.028,.065]});
  }
  const ball=(s:FxShell,n:number,radius:number,hex:number,life:number,drag:number,fall:number,trail:number,size:number)=>{
   for(let i=0;i<n;i++){
    const h=1-2*(i+.5)/n,a=i*2.399963+s.at,flat=s.kind==='ring',k=flat?0:h,w=flat?1:Math.sqrt(1-h*h),v=radius*drag*(.94+r()*.12);
    // A ring is tipped towards the crowd so it reads as a ring.
    const x=Math.cos(a)*w,y=k,z=Math.sin(a)*w;
    stars.push({from:s.burst,speed:flat?[x*v,z*v*.86,z*v*.5]:[x*v,y*v,z*v],colour:rgb(hex),time:[s.at+RISE,life*(.82+r()*.3),life*1.2,1],star:[drag,fall,size,trail]});
   }
  };
  for(const s of spaceShells(shells)){
   // The rising tail slows down and arrives exactly where the shell opens.
   const sink=(s.burst[1]-s.from[1])*.32,reach=(1-Math.exp(-.45*RISE))/.45;
   for(let i=0;i<7;i++)stars.push({from:s.from,speed:[0,1,2].map(k=>((s.burst[k]-s.from[k])+(k===1?.5*sink*RISE*RISE:0))/reach*(1-i*.012)),colour:rgb(0xffd9a0),time:[s.at+i*.02,RISE,RISE*1.01,.6],star:[.45,sink,.055,.22]});
   if(s.kind==='willow'){ball(s,120,s.radius,s.colour,2.7,1.5,1.7,.34,.055);ball(s,40,s.radius*.5,s.heart,1.7,1.8,1.1,.16,.05);}
   else{ball(s,s.kind==='ring'?56:120,s.radius,s.colour,1.9,2.3,1.0,.13,.075);ball({...s,kind:'peony'},52,s.radius*.48,s.heart,1.5,2.4,.8,.09,.065);}
  }
  // Shuffle once: dropping the tail thins every burst instead of deleting one.
  for(let i=stars.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[stars[i],stars[j]]=[stars[j],stars[i]];}
  const g=instanced(new T.PlaneGeometry(2,2),stars.length);this.streak=g;this.streaks=stars.length;
  g.setAttribute('aFrom',list(stars.map(s=>s.from),3)).setAttribute('aSpeed',list(stars.map(s=>s.speed),3)).setAttribute('aColour',list(stars.map(s=>s.colour),3)).setAttribute('aTime',list(stars.map(s=>s.time),4)).setAttribute('aStar',list(stars.map(s=>s.star),4));
  this.mesh('fx-streaks',g,streakVertex,streakFragment,6);
 }
 /** Cheap at any time: only changes how many instances are drawn. */
 setQuality(quality:FxQuality){
  if(quality===this.level)return;this.level=quality;const l=FX_LEVELS[quality];
  if(this.paper)this.paper.instanceCount=Math.ceil(this.papers*l.confetti*(this.calm?.6:1));
  if(this.streak)this.streak.instanceCount=Math.ceil(this.streaks*l.streaks);
  if(this.banks&&this.calm)this.banks.instanceCount=Math.ceil(this.bankCount*l.haze);
  this.shared.uMist.value=l.mist;
 }
 /** Let the show's own beams colour a crowd or stage material. Call before the
  * material is first drawn. Adds no light, shadow pass or draw call. */
 light(material:T.MeshStandardMaterial){
  const uniforms=this.wash;
  material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms);
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vFxWorld;').replace('#include <project_vertex>',`#include <project_vertex>
 vec4 fxWorld=vec4(transformed,1.0);
 #ifdef USE_INSTANCING
  fxWorld=instanceMatrix*fxWorld;
 #endif
 vFxWorld=(modelMatrix*fxWorld).xyz;`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vFxWorld;uniform vec3 fxFrom[${WASH}];uniform vec3 fxAxis[${WASH}];uniform vec3 fxTint[${WASH}];uniform float fxSlope[${WASH}];uniform vec3 fxStage;uniform vec3 fxStageTint;`)
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
 vec3 fxNormal=inverseTransformDirection(normal,viewMatrix);
 for(int i=0;i<${WASH};i++){
  vec3 d=vFxWorld-fxFrom[i];float h=max(dot(d,fxAxis[i]),0.001),off=length(d-fxAxis[i]*h)/(h*fxSlope[i]+0.15);
  reflectedLight.directDiffuse+=diffuseColor.rgb*fxTint[i]*((1.0-smoothstep(0.30,1.0,off))*(0.30+0.70*max(0.0,dot(fxNormal,-normalize(d)))));
 }
 vec3 fxTo=fxStage-vFxWorld;float fxFar=length(fxTo);fxTo/=fxFar;
 float fxEdge=1.0-abs(dot(normal,normalize(vViewPosition)));fxEdge*=fxEdge;
 reflectedLight.directDiffuse+=fxStageTint*(0.18+diffuseColor.rgb)*((0.35*fxEdge+0.45*max(0.0,dot(fxNormal,fxTo)))*smoothstep(-0.5,0.4,dot(fxNormal,fxTo))/(1.0+fxFar*fxFar*0.006));`);
  };
  material.customProgramCacheKey=()=>'show-fx-light';material.needsUpdate=true;
 }
 /** Every cloth and skin material in a crowd or a band, once each. */
 lightPeople(people?:T.Object3D){
  const seen=new Set<T.MeshStandardMaterial>();people?.traverse(o=>{if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial)seen.add(o.material);});
  for(const m of seen)this.light(m);
 }
 /** `t` is seconds since the show opened; `power` follows the scene's own cue. */
 update(t:number,power:number){
  if(this.disposed)return;
  this.group.visible=power>0;
  const time=this.calm?0:Math.max(0,t),lift=this.calm?0:beamLift(time);
  this.shared.uPower.value=power;this.shared.uTime.value=time;
  const n=this.beams.length,colours=this.palette.length,{step,mix}=colourStep(time),origin=this.group.position;
  if(n&&this.aim&&this.tint&&this.beam){
   const aim=this.aim.array,tint=this.tint.array,beam=this.beam.array;
   for(let i=0;i<n;i++){
    const b=this.beams[i],k=b.sky?lift:0,sky=b.sky??b.to,phase=i*.73,swing=b.sweep*(1+k*.8);
    aim[i*3]=b.to[0]+(sky[0]-b.to[0])*k+(this.calm?0:Math.sin(time*.62+phase)*swing);
    aim[i*3+1]=b.to[1]+(sky[1]-b.to[1])*k;
    aim[i*3+2]=b.to[2]+(sky[2]-b.to[2])*k+(this.calm?0:Math.cos(time*.47+phase)*swing*.4);
    this.work.copy(this.palette[(i+step)%colours]).lerp(this.palette[(i+step+1)%colours],mix);
    tint[i*3]=this.work.r;tint[i*3+1]=this.work.g;tint[i*3+2]=this.work.b;
    const gain=(b.gain??1)*(1+.10*(this.calm?0:Math.sin(time*6.2832*BREATH_HZ+phase)));
    beam[i*3+1]=gain;beam[i*3+2]=b.floor===undefined?0:gain*(1-k);
   }
   this.aim.needsUpdate=this.tint.needsUpdate=this.beam.needsUpdate=true;
   for(let j=0;j<WASH;j++){
    const i=this.crowd[j],w=this.wash;if(i===undefined){w.fxTint.value[j].setRGB(0,0,0);continue;}
    const f=this.beams[i].from,axis=w.fxAxis.value[j].set(aim[i*3]-f[0],aim[i*3+1]-f[1],aim[i*3+2]-f[2]),far=axis.length();axis.divideScalar(far);
    w.fxFrom.value[j].set(f[0]+origin.x,f[1]+origin.y,f[2]+origin.z);w.fxSlope.value[j]=this.beams[i].width*1.7/far;
    w.fxTint.value[j].setRGB(tint[i*3],tint[i*3+1],tint[i*3+2]).multiplyScalar(1.5*power);
   }
  }
  const glow=this.show.glow;
  if(glow){this.wash.fxStage.value.set(glow[0]+origin.x,glow[1]+origin.y,glow[2]+origin.z);
   this.wash.fxStageTint.value.copy(this.palette[step%colours]).lerp(this.palette[(step+1)%colours],mix).multiplyScalar(1.9*power);}
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;
  for(const c of this.wash.fxTint.value)c.setRGB(0,0,0);this.wash.fxStageTint.value.setRGB(0,0,0);
  for(const o of this.owned)o.dispose();this.owned.length=0;this.group.clear();this.group.removeFromParent();
 }
}

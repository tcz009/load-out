/**
 * Scenic rendering only: this produces no equipment or construction data.
 * Shared, deterministic cue timings & translucent light textures keep the
 * phone reveal readable without full-screen bloom or a live shadow pass.
 */
import * as T from 'three';
import {easeReveal} from './event-scenery';

export const SHOW_COLORS=[0x73bbff,0xb28aff,0x68dbe9,0xffc477] as const;
export const DAYLIGHT={hemi:1.48,sun:2.2,rim:.45,environment:.65};
export const NIGHTLIGHT={hemi:.34,sun:.095,rim:.36,environment:.14};

/** Start at late dusk on GO, rather than another two seconds of daylight.
 * Reduced-motion users see the complete reveal, without sweeping or fades. */
export function showCue(age:number,reduced=false){
 const t=Math.max(0,Number.isFinite(age)?age:0);
 if(reduced)return {dusk:1,power:1,beam:1,audience:1,screen:1};
 return {dusk:.76+.24*easeReveal(t/1.4),power:easeReveal((t+.23)/1.32),beam:easeReveal((t+.1)/1.55),audience:easeReveal((t+.65)/2.2),screen:easeReveal((t+.16)/1.1)};
}

/** Single shared texture per live scene; beam top is the fixture, with a
 * luminous core and a gradually softer end. Cone uses vertical UVs. */
export function makeBeamTexture(){
 const c=document.createElement('canvas');c.width=8;c.height=128;const ctx=c.getContext('2d')!;
 const g=ctx.createLinearGradient(0,0,0,128);
 g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.24,'rgba(255,255,255,.34)');g.addColorStop(.57,'rgba(255,255,255,.68)');g.addColorStop(.96,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,.72)');
 ctx.fillStyle=g;ctx.fillRect(0,0,8,128);
 return new T.CanvasTexture(c);
}

/** Feathered colour pools and fixture glow using a single tiny texture.
 * Additive transparent material means no solid beams or rectangular halos. */
export function makeGlowTexture(){
 const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d')!;
 const g=ctx.createRadialGradient(64,64,0,64,64,63);
 g.addColorStop(0,'rgba(255,255,255,.89)');g.addColorStop(.22,'rgba(255,255,255,.66)');g.addColorStop(.52,'rgba(255,255,255,.28)');g.addColorStop(1,'rgba(255,255,255,0)');
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 return new T.CanvasTexture(c);
}

export function showGlowMaterial(map:T.Texture,color:number){
 return new T.MeshBasicMaterial({map,color,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});
}
export function showBeamMaterial(map:T.Texture,color:number){
 return new T.MeshBasicMaterial({map,color,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});
}
export function makeLightPool(map:T.Texture,color:number,x:number,y:number,z:number,w:number,d:number,yaw=0){
 const m=new T.Mesh(new T.PlaneGeometry(w,d),showGlowMaterial(map,color));
 m.rotation.x=-Math.PI/2;m.rotation.z=yaw;m.position.set(x,y,z);m.visible=false;return m;
}

/** Small spatial hash for scenic crowds. Repeated checks remain bounded for
 * multi-stage venues and do not perform an O(n²) scan of every silhouette. */
export class CrowdSpacing {
 private readonly buckets=new Map<string,{x:number;z:number}[]>();
 constructor(private readonly cell=.74){}
 add(x:number,z:number){const key=Math.floor(x/this.cell)+','+Math.floor(z/this.cell);const b=this.buckets.get(key)??[];b.push({x,z});this.buckets.set(key,b);}
 near(x:number,z:number,radius:number){
  const loX=Math.floor((x-radius)/this.cell),hiX=Math.floor((x+radius)/this.cell),loZ=Math.floor((z-radius)/this.cell),hiZ=Math.floor((z+radius)/this.cell),sq=radius*radius;
  for(let a=loX;a<=hiX;a++)for(let b=loZ;b<=hiZ;b++)for(const p of this.buckets.get(a+','+b)??[])if((p.x-x)**2+(p.z-z)**2<sq)return true;
  return false;
 }
}

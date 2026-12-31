import type * as T from 'three';
import type {Actor} from '../site-service/crew-verbs';
/** Nobody hides the player: whoever stands between them and the camera thins out until they are past. */
type Spot={x:number;y:number;z:number};
const HEIGHTS=[.15,.5,.85,1.2,1.55],ACROSS=[-.17,0,.17],ROUND=.24,TALL=1.76;
/** How much of the player, 0 to 1, is behind this one from the camera. */
export function covered(eye:Spot,me:Spot,other:Spot):number{
 const dx=me.x-eye.x,dz=me.z-eye.z,d=Math.hypot(dx,dz)||1,ax=dz/d,az=-dx/d;let n=0;
 for(const s of ACROSS)for(const h of HEIGHTS){const tx=me.x+ax*s-eye.x,ty=me.y+h-eye.y,tz=me.z+az*s-eye.z,ox=other.x-eye.x,oz=other.z-eye.z,k=(ox*tx+oz*tz)/(tx*tx+tz*tz||1);if(k<=0||k>.97)continue;
  if(Math.hypot(ox-tx*k,oz-tz*k)>ROUND)continue;const y=eye.y+ty*k-other.y;if(y>0&&y<TALL)n++;}
 return n/(ACROSS.length*HEIGHTS.length);
}
export const THIN=.08;
export class Veil{
 private readonly on=new Set<Actor>();readonly level=new Map<Actor,number>();
 at(a:Actor){return this.level.get(a)??1;}
 update(dt:number,eye:T.Vector3,me:Actor,all:readonly Actor[]){
  const shares=all.map(a=>a===me||!a.root.visible?0:covered(eye,me.root.position,a.root.position)),sum=shares.reduce((n,s)=>n+s,0);
  all.forEach((a,i)=>{if(a===me)return;const s=shares[i],q=a.root.position,close=Math.hypot(q.x-eye.x,q.z-eye.z)<1.2&&s>0;if(s>.13||close||sum>.2&&s>.03)this.on.add(a);else if(s<.03)this.on.delete(a);
   const now=this.at(a),to=this.on.has(a)?THIN:1;this.level.set(a,now+Math.max(-dt*6,Math.min(dt*3,to-now)));});
 }
}
/** Lets one person's own materials thin out, spot by spot, with no change to how they look when whole. Before they are first drawn. */
export function thinning(root:T.Object3D):{value:number}{
 const level={value:1},done=new Set<T.Material>();
 root.traverse(o=>{const m=(o as T.Mesh).material as T.Material|undefined;if(!(o as T.Mesh).isMesh||!m||Array.isArray(m)||done.has(m))return;done.add(m);
  const was=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=(s,r)=>{was.call(m,s,r);s.uniforms.veil=level;s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float veil;').replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(veil<.995&&veil<fract(52.9829189*fract(dot(floor(gl_FragCoord.xy*.5),vec2(.06711056,.00583715)))))discard;');};
  m.customProgramCacheKey=()=>key+'|veil';});
 return level;
}

import * as T from 'three';
import {compactPlantProp,loadPlantArt} from '../plant/native-plant';
import {TOURING_MODEL_URLS} from '../touring/touring-kit';
import {CRANE,boomAngle,tipHeight,under,type CraneMotion} from './crane-motion';
/** The mobile crane as drawn: its own model, with the legs, the turntable, the
 * boom and the hook moving, and the rope and slings drawn between them. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),UP=V(0,1,0),clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** How far the legs are in, and their feet up, for the road. */
const LEG={in:1.85,up:.34} as const;
/** The model's hook: from its own middle down to where a sling lies. */
const MOUTH=.5;
export class CraneRig{
 readonly root=new T.Group();private readonly slew:T.Object3D;private readonly boom:T.Object3D;private readonly hook:T.Object3D;private readonly legs:{root:T.Object3D;side:number;x:number;feet:{o:T.Object3D;y:number}[]}[]=[];
 private readonly rope:T.Mesh;private readonly slings:T.Mesh[]=[];private loose=0;private readonly steel=new T.MeshStandardMaterial({color:0x2b2f33,roughness:.5,metalness:.6});private readonly web=new T.MeshStandardMaterial({color:0x7b4fb0,roughness:.9});
 static async create(){return new CraneRig(await loadPlantArt(TOURING_MODEL_URLS['v3-mobile-crane']));}
 private constructor(model:T.Group){
  const find=(name:string)=>{let hit:T.Object3D|undefined;model.traverse(o=>{if(!hit&&o.name===name)hit=o;});if(!hit)throw Error('The crane model has no '+name);return hit;};
  this.slew=find('crane-slew');this.boom=find('crane-boom-pivot');this.hook=find('crane-hook');const carrier=find('crane-carrier');
  // The rope in the model is one length; ours has to grow and shrink.
  const ropes=[...this.hook.parent!.children].filter(o=>o instanceof T.Mesh);for(const r of ropes)r.removeFromParent();
  const out:T.Object3D[]=[];carrier.traverse(o=>{if(o.name.startsWith('crane-outrigger'))out.push(o);});if(out.length!==4)throw Error('The crane model has no legs');
  for(const o of out){const parent=o.parent!,parts=o.children.filter(c=>c instanceof T.Mesh).map(c=>{const b=new T.Box3().setFromBufferAttribute((c as T.Mesh).geometry.getAttribute('position') as T.BufferAttribute);return {o:c,low:b.min.y+c.position.y};}).sort((a,b)=>b.low-a.low);this.legs.push({root:o,side:Math.sign(o.position.x),x:o.position.x,feet:parts.slice(1).map(p=>({o:p.o,y:p.o.position.y}))});void parent;}
  const aside=(from:T.Object3D,keep:T.Object3D[],weld:T.Object3D)=>{const at=keep.map(k=>({k,p:k.parent!}));for(const {k} of at)k.removeFromParent();compactPlantProp(weld,true);for(const {k} of at)from.add(k);};
  aside(carrier,out,carrier);aside(this.slew,[this.boom],this.slew);aside(this.boom,[],this.boom);aside(this.hook,[],this.hook);
  this.root.add(model);const bar=new T.CylinderGeometry(1,1,1,8);this.rope=new T.Mesh(bar,this.steel);this.root.add(this.rope);for(let i=0;i<4;i++){const m=new T.Mesh(bar,this.web);this.slings.push(m);this.root.add(m);}
  this.root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});
 }
 private bar(m:T.Mesh,a:T.Vector3,b:T.Vector3,r:number){const d=b.clone().sub(a),n=Math.max(.001,d.length());m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(UP,d.divideScalar(n));m.scale.set(r,n,r);}
 /** The driver's eyes, in the glass cab beside the boom. */
 eyes(slew:number){const s=Math.sin(slew),c=Math.cos(slew),x=-.9,z=.15;return V(s*z+c*x,3.0,CRANE.slewZ+c*z-s*x);}
 pose(m:CraneMotion,legs:number,dt:number){
  const p=m.pose,slide=clamp(legs/.6,0,1),drop=clamp((legs-.6)/.4,0,1);
  for(const l of this.legs){l.root.position.x=l.x-l.side*LEG.in*(1-slide);for(const f of l.feet)f.o.position.y=f.y+LEG.up*(1-drop);}
  this.slew.rotation.y=p.slew;this.boom.rotation.set(boomAngle(p.r),0,0);
  const tip=under(p.slew,p.r),g=m.hook,top=V(tip.x,tipHeight(p.r)+.15,tip.z),at=V(g.x,p.h+MOUTH,g.z);this.hook.position.set(-at.x,at.y,-at.z);this.hook.rotation.y=p.slew;this.bar(this.rope,V(at.x,at.y+.08,at.z),top,.022);
  // Two slings from the hook to the truss. Slack, they fold out to either side; off the hook, they lie on top of it.
  this.loose+=clamp((m.hooked?0:1)-this.loose,-dt*5,dt*2.4);const l=m.load,k=m.kind,eye=m.eye,ring=V(g.x,p.h,g.z).lerp(V(eye.x,l.y+k.tall+.03,eye.z),this.loose),c=Math.cos(l.yaw),s=Math.sin(l.yaw),reach=k.hx*.62,full=Math.hypot(reach,k.below-k.tall)+.01;
  [-1,1].forEach((e,i)=>{const foot=V(l.x+c*reach*e,l.y+k.tall*.96,l.z-s*reach*e),far=foot.distanceTo(ring),out=Math.sqrt(Math.max(0,full*full-far*far))/2,mid=foot.clone().lerp(ring,.5);
   /* what is slack hangs over the side and lies on the truss */const way=Math.min(out,.24);mid.x+=s*way*e;mid.z+=c*way*e;mid.y=Math.max(l.y+k.tall*.5,mid.y-Math.max(0,out-way)*.3);this.bar(this.slings[i*2],foot,mid,.018);this.bar(this.slings[i*2+1],mid,ring,.018);});
 }
 dispose(){const g=new Set<T.BufferGeometry>(),ms=new Set<T.Material>();this.root.traverse(o=>{if(o instanceof T.Mesh){g.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m);}});for(const x of g)x.dispose();for(const m of ms){for(const v of Object.values(m))if(v instanceof T.Texture)v.dispose();m.dispose();}this.root.removeFromParent();}
}

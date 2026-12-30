import * as T from 'three';
import {handFrame} from '../render/jim-arm';
import {DRIVER_ARM as D} from './driver-arm-data';
/** The driver's arms in the cab: Jim's own, cut from his model with the fingers already closed. Each bends at the elbow,
 * along the forearm and at the wrist, and the middle of the fist sits exactly on whatever is held. */
export const UPPER=.29,FORE=.215;
type Side=-1|1;const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),of=(a:readonly number[],side:Side)=>V(a[0]*side,a[1],a[2]);
const turnOf=(along:T.Vector3,across:T.Vector3)=>{const y=along.clone().normalize(),x=across.clone().addScaledVector(y,-across.dot(y)).normalize();return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,V().crossVectors(x,y)));};
/** Every triangle becomes four, the new corners lifted on to the curve between their neighbours, so that fingers are
 * round close up. Corners that share a place share one normal, so no crack can open between them. */
function rounded(g:T.BufferGeometry){
 const at=(n:string)=>g.getAttribute(n) as T.BufferAttribute,P=at('position'),N=at('normal'),C=at('color'),W=at('skinWeight'),idx=g.getIndex()!,n=P.count,place=new Map<string,number>(),own:number[]=[],sum:T.Vector3[]=[];
 for(let i=0;i<n;i++){const k=[P.getX(i),P.getY(i),P.getZ(i)].map(x=>Math.round(x*4000)).join();let j=place.get(k);if(j===undefined){j=i;place.set(k,i);sum[i]=V();}own.push(j);sum[j].add(V().fromBufferAttribute(N,i));}
 for(let i=0;i<n;i++)if(own[i]===i)sum[i].normalize();
 const pos=[...P.array],nor:number[]=[],col=[...C.array],wei:number[]=[],out:number[]=[],mid=new Map<string,number>();for(let i=0;i<n;i++){nor.push(...sum[own[i]].toArray());for(let k=0;k<4;k++)wei.push(W.getComponent(i,k));}
 const a=V(),b=V(),m=V();
 const half=(i:number,j:number)=>{const k=i<j?i+'_'+j:j+'_'+i;let v=mid.get(k);if(v!==undefined)return v;v=pos.length/3;mid.set(k,v);a.fromBufferAttribute(P,i);b.fromBufferAttribute(P,j);m.copy(a).add(b).multiplyScalar(.5);const na=sum[own[i]],nb=sum[own[j]];
  const la=a.sub(m).dot(na),lb=b.sub(m).dot(nb);m.addScaledVector(na,la*.375).addScaledVector(nb,lb*.375);pos.push(m.x,m.y,m.z);nor.push(...na.clone().add(nb).normalize().toArray());
  for(let c=0;c<3;c++)col.push((C.getComponent(i,c)+C.getComponent(j,c))/2);for(let c=0;c<4;c++)wei.push((W.getComponent(i,c)+W.getComponent(j,c))/2);return v;};
 for(let t=0;t<idx.count;t+=3){const [x,y,z]=[0,1,2].map(k=>idx.getX(t+k)),xy=half(x,y),yz=half(y,z),zx=half(z,x);out.push(x,xy,zx,xy,y,yz,zx,yz,z,xy,yz,zx);}
 const r=new T.BufferGeometry(),bones=new Uint8Array(pos.length/3*4);for(let i=0;i<bones.length;i++)bones[i]=i%4;r.setAttribute('position',new T.Float32BufferAttribute(pos,3));r.setAttribute('normal',new T.Float32BufferAttribute(nor,3));r.setAttribute('color',new T.Float32BufferAttribute(col,3));
 r.setAttribute('skinIndex',new T.BufferAttribute(bones,4));r.setAttribute('skinWeight',new T.Float32BufferAttribute(wei,4));r.setIndex(out);g.dispose();return r;
}
/** Both arms of every machine share these; they are made once and kept. */
const made=new Map<string,T.BufferGeometry>();
/** Sleeves take the driver's own colour; the skin stays as it is. */
function shape(side:Side,sleeve:number){
 const key=side+'_'+sleeve,had=made.get(key);if(had)return had;
 const raw=atob(D.bytes),b=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)b[i]=raw.charCodeAt(i);const n=D.vertices,view=new DataView(b.buffer);
 const pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3),index=new Uint16Array(D.indices),bones=new Uint8Array(n*4),cloth=new T.Color(sleeve),c=new T.Color();let o=0;
 for(let i=0;i<n*3;i++,o+=2)pos[i]=view.getInt16(o,true)/D.step*(i%3?1:side);
 // A mirrored arm has its triangles turned round again, or it would be inside out.
 for(let i=0;i<D.indices;i++,o+=2)index[side===1?i:i-i%3+2-i%3]=view.getUint16(o,true);
 for(let i=0;i<n*3;i++,o++)nor[i]=view.getInt8(o)/127*(i%3?1:side);
 for(let i=0;i<n;i++,o+=3){if(!b[o]&&!b[o+1]&&!b[o+2])c.copy(cloth);else c.setRGB(b[o]/255,b[o+1]/255,b[o+2]/255,T.SRGBColorSpace);c.toArray(col,i*3);bones.set([0,1,2,3],i*4);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('color',new T.BufferAttribute(col,3));
 g.setAttribute('skinIndex',new T.BufferAttribute(bones,4));g.setAttribute('skinWeight',new T.BufferAttribute(b.slice(o,o+n*4),4,true));g.setIndex(new T.BufferAttribute(index,1));
 // One watch is enough: it stays on the left.
 const r=rounded(g);if(side===-1)r.setDrawRange(0,D.sleeve*4);made.set(key,r);return r;
}
export class DriverArm{
 readonly mesh:T.SkinnedMesh;readonly shoulder=V();readonly elbow=V();readonly wrist=V();readonly grip=V();
 private readonly bones=[0,1,2,3].map(()=>new T.Bone());private readonly from:{upper:T.Quaternion;fore:T.Quaternion;hand:T.Quaternion;along:T.Vector3;wrist:T.Vector3};
 constructor(readonly side:Side,sleeve:number){
  const joints=[D.shoulder,D.elbow,D.twist,D.wrist].map(p=>of(p,side)),[s,e,,w]=joints,across=V().crossVectors(e.clone().sub(s),w.clone().sub(e)),hand=handFrame(V(0,0,1),V(-.6*side,-.8,0)).invert();
  this.from={upper:turnOf(e.clone().sub(s),across).invert(),fore:turnOf(w.clone().sub(e),across).invert(),hand,along:w.clone().sub(e).normalize(),wrist:w.clone().sub(of(D.grip,side))};
  this.mesh=new T.SkinnedMesh(shape(side,sleeve),new T.MeshStandardMaterial({vertexColors:true,roughness:.62}));this.mesh.frustumCulled=false;this.mesh.castShadow=true;this.mesh.add(...this.bones);
  this.mesh.bind(new T.Skeleton(this.bones,joints.map(p=>new T.Matrix4().makeTranslation(-p.x,-p.y,-p.z))),new T.Matrix4());
 }
 /** The fist goes round `grip`, turned so that its thumb and fingers point these two ways. The elbow hangs towards `out`. */
 pose(shoulder:T.Vector3,grip:T.Vector3,turn:T.Quaternion,out:T.Vector3){
  const {upper,fore,hand,along,wrist}=this.from,[a,b,c,h]=this.bones;this.shoulder.copy(shoulder);this.grip.copy(grip);h.quaternion.copy(turn).multiply(hand);
  this.wrist.copy(wrist).applyQuaternion(h.quaternion).add(grip);const line=this.wrist.clone().sub(shoulder),d=T.MathUtils.clamp(line.length(),Math.abs(UPPER-FORE)+.001,UPPER+FORE-.001),short=line.length()-d;line.normalize();
  // Too far to reach: the shoulder comes forward, the arm never stretches.
  if(short>0)shoulder=this.shoulder.addScaledVector(line,short);
  const reach=(UPPER*UPPER-FORE*FORE+d*d)/(2*d),pole=out.clone().addScaledVector(line,-out.dot(line)).normalize();this.elbow.copy(shoulder).addScaledVector(line,reach).addScaledVector(pole,Math.sqrt(Math.max(0,UPPER*UPPER-reach*reach)));
  const up=this.elbow.clone().sub(shoulder),on=this.wrist.clone().sub(this.elbow),across=V().crossVectors(up,on);
  a.quaternion.copy(turnOf(up,across)).multiply(upper);b.quaternion.copy(turnOf(on,across)).multiply(fore);
  // Half of any turn of the wrist happens along the forearm, as it does in a real arm.
  const local=b.quaternion.clone().invert().multiply(h.quaternion),roll=2*Math.atan2(local.x*along.x+local.y*along.y+local.z*along.z,local.w);
  c.quaternion.copy(b.quaternion).multiply(new T.Quaternion().setFromAxisAngle(along,Math.atan2(Math.sin(roll),Math.cos(roll))*.5));
  a.position.copy(shoulder);b.position.copy(this.elbow);c.position.copy(this.elbow).lerp(this.wrist,.5);h.position.copy(this.wrist);
 }
 dispose(){(this.mesh.material as T.Material).dispose();this.mesh.skeleton.dispose();}
}

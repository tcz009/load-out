import * as T from 'three';
export type NativeRest=Map<T.Object3D,{p:T.Vector3;r:T.Euler;q:T.Quaternion;s:T.Vector3}>;
export const nativePart=(o:T.Object3D,n:string)=>{const p=o.getObjectByName(n);if(!p)throw Error('Approved radio model missing '+n);return p;};
export function nativeRest(o:T.Object3D){const r:NativeRest=new Map();o.traverse(n=>r.set(n,{p:n.position.clone(),r:n.rotation.clone(),q:n.quaternion.clone(),s:n.scale.clone()}));return r;}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
/** Exact original model metadata: absolute Leg X angles, relative Y slides,
 * and three non-scaled native braces aimed at their own moving anchors. */
export function applyAerialJoints(root:T.Object3D,rest:NativeRest,joints:Record<string,number>){for(const [name,value] of Object.entries(joints)){const part=nativePart(root,name),r=rest.get(part)!;part.position.copy(r.p);part.rotation.copy(r.r);part.scale.copy(r.s);if(name.startsWith('Leg_'))part.rotation.x=value*Math.PI/180;else part.position.y+=value;}
 root.updateWorldMatrix(true,true);let maxBraceGap=0;for(let i=1;i<=3;i++){const brace=nativePart(root,'Brace_'+i),anchor=nativePart(root,'Anchor_Brace'+i),p=brace.parent!,target=p.worldToLocal(anchor.getWorldPosition(V())),dir=target.sub(brace.position),len=dir.length();brace.quaternion.setFromUnitVectors(V(0,0,1),dir.clone().normalize());brace.updateMatrixWorld(true);maxBraceGap=Math.max(maxBraceGap,Math.abs(.418-len));}root.updateWorldMatrix(true,true);
 const feet=[1,2,3].map(i=>new T.Box3().setFromObject(nativePart(root,'Leg_'+i),true).min.y);return {maxBraceGap,minFoot:Math.min(...feet),maxFoot:Math.max(...feet)};
}

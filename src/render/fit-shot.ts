import * as T from 'three';
export type Shot={eye:T.Vector3;target:T.Vector3;fov:number};
/** The part of the picture that is free of buttons and cards: -1 to 1 across and up. */
export type Frame={x:readonly [number,number];y:readonly [number,number]};
/** The nearest place to stand, looking along `way`, with every point inside the free part of the picture.
 * The target is put as far off as the middle of them. */
export function fitShot(points:readonly T.Vector3[],way:T.Vector3,fov:number,aspect:number,frame:Frame,zoom=1):Shot{
 const f=way.clone().normalize(),r=new T.Vector3().crossVectors(f,new T.Vector3(0,1,0)).normalize(),u=new T.Vector3().crossVectors(r,f),ty=Math.tan(fov*Math.PI/360),tx=ty*aspect,mid=points.reduce((a,p)=>a.add(p),new T.Vector3()).multiplyScalar(1/points.length);
 // Along each axis the eye has to be between two lines that open out as it steps back.
 const axis=(a:T.Vector3,t:number,[lo,hi]:readonly [number,number])=>{const n=points.map(p=>({s:p.dot(a),d:p.dot(f)})),low=Math.max(...n.map(q=>q.s-hi*t*q.d)),high=Math.min(...n.map(q=>q.s-lo*t*q.d));return {low,high,lo:lo*t,hi:hi*t,back:(low-high)/(t*(hi-lo))};};
 const h=axis(r,tx,frame.x),v=axis(u,ty,frame.y),near=Math.min(...points.map(p=>p.dot(f)));let back=Math.max(h.back,v.back,.4-near);const m=mid.dot(f);back=(back+m)*zoom-m;
 const at=(q:typeof h)=>(q.low-q.hi*back+q.high-q.lo*back)/2,eye=r.clone().multiplyScalar(at(h)).addScaledVector(u,at(v)).addScaledVector(f,-back);
 return {eye,target:eye.clone().addScaledVector(f,m+back),fov};
}

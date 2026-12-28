/** Looks at what a job has really drawn and says where a person's body is inside
 * something solid. It never reads the hand-written lists of solids that people
 * steer by: a thing missing from such a list is one of the faults it is for.
 * Test code only: nothing here is ever built in. */
import * as T from 'three';

/** Whether this person is one of those holding the thing, or what it is part of. */
const holds=(thing:T.Object3D|null,index:number,person:T.Object3D):boolean=>{for(let o=thing;o;o=o.parent){const by=o.userData.heldBy as string[]|undefined;if(by&&((o as T.InstancedMesh).isInstancedMesh?by[index]===person.uuid:by.includes(person.uuid)))return true;}return false;};
export type Overlap={person:string;object:string;/** How far the thing reaches into the body, in metres. */depth:number;at:readonly [number,number,number];part:'body'|'legs'|'person';/** It is in this very person's hands. */held?:boolean};
export type Report=Overlap&{moment:string;time:number;count:number};

/** A flat slice of a body: an oval of half width a and half depth b, turned by yaw. */
type Slice={x:number;y0:number;y1:number;z:number;c:number;s:number;a:number;b:number;part:'body'|'legs'};
export type Body={name:string;slices:Slice[];x:number;y:number;z:number;x0:number;x1:number;z0:number;z1:number;y0:number;y1:number;root:T.Object3D;index:number;/** One of many drawn at once: the audience packs close together. */crowd:boolean};

// ---- Triangles ---------------------------------------------------------------
/** Triangles of one shape, sorted into boxes so only the near ones are looked at. */
class Shape{
 private readonly tri:Uint32Array;private readonly nodes:number[]=[];readonly box=new T.Box3();readonly block:boolean;private readonly p:T.BufferAttribute|T.InterleavedBufferAttribute;private readonly index:T.BufferAttribute|null;
 constructor(g:T.BufferGeometry){
  this.p=g.attributes.position as T.BufferAttribute;this.index=g.index;const from=g.drawRange.start,n=Math.min(this.index?this.index.count:this.p.count,g.drawRange.count===Infinity?Infinity:from+g.drawRange.count),count=Math.max(0,Math.floor((n-from)/3));
  this.tri=new Uint32Array(count);const mid=new Float32Array(count*3);
  for(let t=0;t<count;t++){this.tri[t]=from/3+t;for(let k=0;k<3;k++){const v=this.vertex(from/3+t,k);for(let a=0;a<3;a++)mid[t*3+a]!+=[this.p.getX(v),this.p.getY(v),this.p.getZ(v)][a]!/3;}}
  const order=Array.from({length:count},(_,i)=>i),base=from/3;
  if(count)this.build(order,0,count,mid);this.tri.set(order.map(i=>i+base));if(count)this.fit(0);
  if(count)this.box.set(new T.Vector3(...this.nodes.slice(0,3) as [number,number,number]),new T.Vector3(...this.nodes.slice(3,6) as [number,number,number]));
  this.block=g.type==='BoxGeometry'&&count===12;
 }
 private vertex(t:number,k:number){return this.index?this.index.getX(t*3+k):t*3+k;}
 /** Node: six bounds, then start, end, left, right. */
 private build(order:number[],a:number,b:number,mid:Float32Array):number{
  const at=this.nodes.length;this.nodes.push(0,0,0,0,0,0,a,b,-1,-1);if(b-a<=6)return at;
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=a;i<b;i++)for(let k=0;k<3;k++){const v=mid[order[i]!*3+k]!;if(v<lo[k]!)lo[k]=v;if(v>hi[k]!)hi[k]=v;}
  let axis=0;for(let k=1;k<3;k++)if(hi[k]!-lo[k]!>hi[axis]!-lo[axis]!)axis=k;if(hi[axis]!-lo[axis]!<1e-6)return at;
  const part=order.slice(a,b).sort((p,q)=>mid[p*3+axis]!-mid[q*3+axis]!);for(let i=a;i<b;i++)order[i]=part[i-a]!;const m=(a+b)>>1;
  const l=this.build(order,a,m,mid),r=this.build(order,m,b,mid);this.nodes[at+8]=l;this.nodes[at+9]=r;return at;
 }
 private fit(at:number){const n=this.nodes,l=n[at+8]!,r=n[at+9]!;
  if(l<0){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(let i=n[at+6]!;i<n[at+7]!;i++)for(let k=0;k<3;k++){const v=this.vertex(this.tri[i]!,k),q=[this.p.getX(v),this.p.getY(v),this.p.getZ(v)];for(let a=0;a<3;a++){lo[a]=Math.min(lo[a]!,q[a]!);hi[a]=Math.max(hi[a]!,q[a]!);}}for(let a=0;a<3;a++){n[at+a]=lo[a]!;n[at+3+a]=hi[a]!;}return;}
  this.fit(l);this.fit(r);for(let a=0;a<3;a++){n[at+a]=Math.min(n[l+a]!,n[r+a]!);n[at+3+a]=Math.max(n[l+3+a]!,n[r+3+a]!);}
 }
 each(box:T.Box3,f:(a:T.Vector3,b:T.Vector3,c:T.Vector3)=>void){
  if(!this.tri.length)return;const n=this.nodes,stack=[0],{min,max}=box;
  while(stack.length){const at=stack.pop()!;if(n[at]!>max.x||n[at+3]!<min.x||n[at+1]!>max.y||n[at+4]!<min.y||n[at+2]!>max.z||n[at+5]!<min.z)continue;
   if(n[at+8]!<0)for(let i=n[at+6]!;i<n[at+7]!;i++){const t=this.tri[i]!;f(A.fromBufferAttribute(this.p as T.BufferAttribute,this.vertex(t,0)),B.fromBufferAttribute(this.p as T.BufferAttribute,this.vertex(t,1)),C.fromBufferAttribute(this.p as T.BufferAttribute,this.vertex(t,2)));}
   else stack.push(n[at+8]!,n[at+9]!);}
 }
}
const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3();
const shapes=new WeakMap<T.BufferGeometry,Shape>();
const shapeOf=(g:T.BufferGeometry)=>{let s=shapes.get(g);if(!s)shapes.set(g,s=new Shape(g));return s;};
/** How near the middle of an oval slice a triangle comes: 0 at the middle, 1 at its edge. */
function reach(sl:Slice,a:T.Vector3,b:T.Vector3,c:T.Vector3):number{
 // Keep the part of the triangle at the height of the slice.
 let pts:number[][]=[[a.x,a.y,a.z],[b.x,b.y,b.z],[c.x,c.y,c.z]];
 for(const [h,sign] of [[sl.y0,1],[sl.y1,-1]] as const){const out:number[][]=[];for(let i=0;i<pts.length;i++){const p=pts[i]!,q=pts[(i+1)%pts.length]!,dp=(p[1]!-h)*sign,dq=(q[1]!-h)*sign;if(dp>=0)out.push(p);if(dp*dq<0){const u=dp/(dp-dq);out.push([p[0]!+(q[0]!-p[0]!)*u,h,p[2]!+(q[2]!-p[2]!)*u]);}}pts=out;if(!pts.length)return 9;}
 // Into the oval's own frame, where it is a circle of radius 1.
 const l=pts.map(p=>{const x=p[0]!-sl.x,z=p[2]!-sl.z;return [(x*sl.c-z*sl.s)/sl.a,(x*sl.s+z*sl.c)/sl.b] as const;});
 let best=Infinity,plus=false,minus=false;
 for(let i=0;i<l.length;i++){const p=l[i]!,q=l[(i+1)%l.length]!,dx=q[0]-p[0],dz=q[1]-p[1],len=dx*dx+dz*dz,u=len?Math.max(0,Math.min(1,-(p[0]*dx+p[1]*dz)/len)):0;best=Math.min(best,Math.hypot(p[0]+dx*u,p[1]+dz*u));const cross=p[0]*dz-p[1]*dx;if(cross>1e-9)plus=true;if(cross<-1e-9)minus=true;}
 return l.length>2&&plus!==minus?0:best;
}
// ---- What is drawn -----------------------------------------------------------
type Thing={shape:Shape;matrix:T.Matrix4;box:T.Box3;object:T.Object3D;index:number};
type Kept={seen:Float32Array;version:number;count:number;things:Thing[]};
/** Jim's own rig, in its own larger units: height, half width, half depth. */
const JIM=[[2.05,.36,.27],[2.45,.40,.28],[2.85,.42,.27]] as const;
const PART=/^(person|guest)-(.+)$/;
export type CheckOptions={
 /** Things a body may be inside, with the reason; matched on the object's name. */
 allow?:readonly {person?:RegExp;object:RegExp;why:string;when?:RegExp;/** Only up to this deep. */most?:number;/** Only what this very person is holding: `userData.heldBy` on the thing names them. */holding?:boolean}[];
 /** Smallest overlap worth telling, in metres. */
 least?:number;
};
const within=(o:T.Object3D|null,p:T.Object3D)=>{while(o&&o!==p)o=o.parent;return !!o;};
const path=(o:T.Object3D|null)=>{const out:string[]=[];while(o&&!(o as T.Scene).isScene){if(o.name)out.unshift(o.name);o=o.parent;}return out.slice(-3).join('/');};
export class SolidCheck{
 readonly reports=new Map<string,Report>();samples=0;people=new Set<string>();private kept=new WeakMap<T.Object3D,Kept>();private ids=new WeakMap<T.Object3D,string>();private count=0;/** How long each person has been looked at, for the table. */
 constructor(private o:CheckOptions={}){}
 private solid(m:T.Mesh):boolean{
  if((m as T.SkinnedMesh).isSkinnedMesh)return false;const mat=Array.isArray(m.material)?m.material[0]:m.material;if(!mat||!mat.visible||mat.side===T.BackSide)return false;
  // Light beams, painted signs on the floor, rings and arrows: nothing to bump into.
  if(mat.transparent&&(!mat.depthWrite||mat.opacity<.35)||(mat as T.MeshBasicMaterial).blending===T.AdditiveBlending)return false;
  return !m.userData.guide&&!PART.test(m.geometry.name);
 }
 private things(m:T.Mesh):Thing[]{
  const inst=(m as T.InstancedMesh).isInstancedMesh?m as T.InstancedMesh:null,e=m.matrixWorld.elements;let k=this.kept.get(m);const version=inst?.instanceMatrix.version??0,count=inst?.count??1;
  if(k&&k.version===version&&k.count===count){let same=true;for(let i=0;i<16;i++)if(Math.abs(k.seen[i]!-e[i]!)>1e-5){same=false;break;}if(same)return k.things;}
  const shape=shapeOf(m.geometry),make=(matrix:T.Matrix4,index:number):Thing=>({shape,matrix,box:shape.box.clone().applyMatrix4(matrix),object:m,index});
  const things:Thing[]=[];if(inst){const local=new T.Matrix4();for(let i=0;i<inst.count;i++){inst.getMatrixAt(i,local);if(Math.abs(local.determinant())<1e-9)continue;things.push(make(new T.Matrix4().multiplyMatrices(m.matrixWorld,local),i));}}else things.push(make(m.matrixWorld.clone(),0));
  k={seen:new Float32Array(e),version,count,things};this.kept.set(m,k);return things;
 }
 /** Everybody and everything in the picture now. */
 look(scene:T.Object3D):{bodies:Body[];things:Thing[]}{
  const bodies:Body[]=[],things:Thing[]=[],legs:{matrix:T.Matrix4}[]=[];
  const visit=(o:T.Object3D,held:boolean)=>{if(!o.visible)return;const jim=o.name==='gaffer';if(jim)this.jim(o,bodies);
   if((o as T.Mesh).isMesh){const m=o as T.Mesh,[,sort,part]=PART.exec(m.geometry.name)??[];
    if(part==='torso')this.torso(m,bodies,sort==='guest');else if(part==='shin'||part==='thigh')this.eachMatrix(m,x=>legs.push({matrix:x}));
    else if(!held&&this.solid(m))things.push(...this.things(m));}
   for(const c of o.children)visit(c,held||jim);};
  visit(scene,false);
  // A leg belongs to whoever it hangs from.
  const p=new T.Vector3();for(const l of legs){p.set(0,0,0).applyMatrix4(l.matrix);let best:Body|null=null,d=.7;for(const b of bodies){const q=Math.hypot(b.x-p.x,b.z-p.z,(b.y+.6-p.y)*.5);if(q<d){d=q;best=b;}}if(!best)continue;
   const top=new T.Vector3(0,.5,0).applyMatrix4(l.matrix),low=new T.Vector3(0,-.5,0).applyMatrix4(l.matrix),y0=Math.max(Math.min(top.y,low.y),best.y+.28),y1=Math.max(top.y,low.y);if(y1-y0<.05)continue;
   this.slice(best,{x:p.x,z:p.z,y0,y1,c:1,s:0,a:.055,b:.055,part:'legs'});}
  return {bodies,things};
 }
 private eachMatrix(m:T.Mesh,f:(x:T.Matrix4,i:number)=>void){const i=m as T.InstancedMesh;if(!i.isInstancedMesh){f(m.matrixWorld.clone(),0);return;}for(let n=0;n<i.count;n++){const x=new T.Matrix4();i.getMatrixAt(n,x);if(Math.abs(x.determinant())<1e-9)continue;f(x.premultiply(m.matrixWorld),n);}}
 private name(root:T.Object3D,index:number,kind:string){let id=this.ids.get(root);if(!id){id=kind+' '+ ++this.count;this.ids.set(root,id);}return id+((root as T.InstancedMesh).isInstancedMesh?'.'+index:'');}
 private slice(b:Body,s:Slice){b.slices.push(s);const r=Math.max(s.a,s.b);b.x0=Math.min(b.x0,s.x-r);b.x1=Math.max(b.x1,s.x+r);b.z0=Math.min(b.z0,s.z-r);b.z1=Math.max(b.z1,s.z+r);b.y0=Math.min(b.y0,s.y0);b.y1=Math.max(b.y1,s.y1);}
 private body(root:T.Object3D,index:number,kind:string,m:T.Matrix4,rows:readonly (readonly [number,number,number])[],half:number,out:Body[]){
  const o=new T.Vector3().applyMatrix4(m),x=new T.Vector3(1,0,0).transformDirection(m),scale=m.getMaxScaleOnAxis(),l=Math.hypot(x.x,x.z)||1,b:Body={name:this.name(root,index,kind),slices:[],x:o.x,y:o.y,z:o.z,x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity,y0:Infinity,y1:-Infinity,root,index,crowd:!!(root as T.InstancedMesh).isInstancedMesh};
  for(const [y,a,d] of rows){const c=new T.Vector3(0,y,0).applyMatrix4(m);this.slice(b,{x:c.x,z:c.z,y0:c.y-half*scale,y1:c.y+half*scale,c:x.x/l,s:-x.z/l*-1,a:a*scale,b:d*scale,part:'body'});}
  out.push(b);
 }
 private torso(m:T.Mesh,out:Body[],guest:boolean){
  // A guest in the audience: the shape is the torso itself, about its own middle.
  if(guest){this.eachMatrix(m,(x,i)=>this.body(m,i,'guest',x,[[-.17,.12,.12],[0,.133,.133],[.17,.12,.12]],.085,out));return;}
  // The person's own root is two up from a torso; crowds are one mesh for all.
  const inst=(m as T.InstancedMesh).isInstancedMesh,root=inst?m:m.parent?.parent??m,kind=inst?'crowd':root.name||'person';
  this.eachMatrix(m,(x,i)=>this.body(root,i,kind,x,[[.93,.14,.095],[1.1,.16,.105],[1.27,.185,.11]],.085,out));
 }
 private jim(o:T.Object3D,out:Body[]){this.body(o,0,'Jim',o.matrixWorld,JIM,.17,out);}
 /** Everywhere a body is inside something at this moment. */
 now(scene:T.Object3D):Overlap[]{
  const {bodies,things}=this.look(scene),out:Overlap[]=[],near=new T.Box3(),inverse=new T.Matrix4(),q=new T.Vector3();this.samples++;
  for(const b of bodies){this.people.add(b.name);near.min.set(b.x0,b.y0,b.z0);near.max.set(b.x1,b.y1,b.z1);
   // Sitting at the wheel: the seat and cab they ride in may touch them, nothing else.
   const cab=b.root.userData.seated?b.root.parent:null;
   for(const t of things){if(!t.box.intersectsBox(near)||cab&&within(t.object,cab))continue;
    // Straight up through the legs from the floor to the knee is a thing to step on or over.
    inverse.copy(t.matrix).invert();const local=near.clone().applyMatrix4(inverse);let depth=0,part:'body'|'legs'='body';
    const add=(d:number,s:Slice)=>{if(d>depth){depth=d;part=s.part;}};
    if(t.shape.block)for(const s of b.slices){q.set(s.x,(s.y0+s.y1)/2,s.z).applyMatrix4(inverse);if(t.shape.box.containsPoint(q))add(Math.min(s.a,s.b),s);}
    t.shape.each(local,(a,c,d)=>{a.applyMatrix4(t.matrix);c.applyMatrix4(t.matrix);d.applyMatrix4(t.matrix);for(const s of b.slices){const r=reach(s,a,c,d);if(r<1)add((1-r)*Math.min(s.a,s.b),s);}});
    if(depth>(this.o.least??.03)){const size=t.shape.box.getSize(new T.Vector3());out.push({held:holds(t.object,t.index,b.root),person:b.name,object:(holds(t.object,t.index,b.root)?'OWN ':'')+(path(t.object)||'shape')+((t.object as T.InstancedMesh).isInstancedMesh?'#'+t.index:'')+' ['+size.toArray().map(n=>n.toFixed(2)).join('x')+' at '+t.box.getCenter(q).toArray().map(n=>n.toFixed(1)).join(',')+']',depth,at:[b.x,b.y,b.z],part});}
   }}
  // Two people in one place: bodies 32 cm apart are already touching.
  for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){const a=bodies[i]!,b=bodies[j]!;if(a.crowd&&b.crowd||Math.abs(a.y-b.y)>1.2)continue;const p=a.slices[1]!,r=b.slices[1]!,d=Math.hypot(p.x-r.x,p.z-r.z);if(d<.26)out.push({person:a.name,object:'person '+b.name,depth:.26-d,at:[a.x,a.y,a.z],part:'person'});}
  return out;
 }
 allowed(o:Overlap,moment:string){return this.o.allow?.find(a=>(!a.person||a.person.test(o.person))&&a.object.test(o.object)&&(!a.when||a.when.test(moment))&&o.depth<=(a.most??Infinity)&&(!a.holding||!!o.held))?.why??null;}
 /** Looks once and remembers the worst of each pair. */
 sample(scene:T.Object3D,moment:string,time:number){
  for(const o of this.now(scene)){if(this.allowed(o,moment))continue;const name=o.object.replace(/#\d+| \[.*/g,''),size=/\[([^ ]+)/.exec(o.object)?.[1]??'',key=moment+'|'+o.person+'|'+name+size,r=this.reports.get(key);
   if(!r)this.reports.set(key,{...o,moment,time,count:1});else{r.count++;if(o.depth>r.depth)Object.assign(r,o,{time});}}
 }
 get worst(){return Math.max(0,...[...this.reports.values()].map(r=>r.depth));}
 lines(){return [...this.reports.values()].sort((a,b)=>b.depth-a.depth).map(r=>(r.depth*100).toFixed(0)+' cm '+r.part+' | '+r.moment+' | '+r.person+' in '+r.object+' | at '+r.at.map(n=>n.toFixed(2)).join(',')+' | t='+r.time.toFixed(1)+' x'+r.count);}
}

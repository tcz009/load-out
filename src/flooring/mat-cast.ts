import * as T from 'three';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk,wrists,type CrewActor} from '../barrier/section-carry';
import {oneBody} from '../changeover/changeover-cast';
import {V} from '../changeover/changeover-venue';
import type {StageWalk} from '../changeover/stage-walk';
import {forward} from '../plant/forklift-motion';
import type {Hand,MatJob} from './mat-job';
import {PALLET_TOP,THICK,TILES,tileSpot} from './mat-plan';
import type {MatStock,MatVenue} from './mat-venue';
/** The people, and every mat there is: on a pallet, in somebody's hands, or on
 * the ground. There are as many as came on the truck, and no more. */
const UP=V(0,1,0),ONE=V(1,1,1);
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),ease=(u:number)=>{u=clamp(u,0,1);return u*u*(3-2*u);};
/** The model's outline is wider than its laying grid, by the two lips. */
const LIP=.051;
/** Held on its edge in front of them, leaning back on the arms. */
const HELD={out:.43,y:.86,lean:1.72} as const;
/** `spin` is which way round the mat itself is, before it is held or laid. */
type Pose={x:number;y:number;z:number;yaw:number;lean:number;spin?:number};
const mix=(a:Pose,b:Pose,u:number):Pose=>{const d=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,z:a.z+(b.z-a.z)*u,yaw:a.yaw+d*u,lean:a.lean+(b.lean-a.lean)*u,spin:b.spin??0};};
export class MatCast{
 readonly root=new T.Group();private gait=new CrewWalk();private people=[oneBody(makeMojoCrew('crew',2)),oneBody(makeMojoCrew('crew',1))];private actors=this.people.flatMap(p=>p.actors);private mats:T.InstancedMesh[]=[];private n=0;private m=new T.Matrix4();private q=new T.Quaternion();private r=new T.Quaternion();private at=V();private e=new T.Euler();private smooth=new WeakMap<CrewActor,{g:number;l:number;n:number}>();private key=new T.Group();private fall=0;private was=-1;private kick=0;private last=0;
 constructor(scene:T.Object3D,stock:MatStock,private venue:MatVenue){
  scene.add(this.root);for(const a of this.actors)this.root.add(a.root);const one=stock.take('mat');one.updateMatrixWorld(true);one.traverse(o=>{if(!(o instanceof T.Mesh))return;const g=(o.geometry as T.BufferGeometry).clone().applyMatrix4(o.matrixWorld),i=new T.InstancedMesh(g,o.material as T.Material,TILES+1);i.castShadow=i.receiveShadow=true;i.frustumCulled=false;this.mats.push(i);this.root.add(i);});
  // The little fastener key: a plain bar with a cross handle.
  const steel=new T.MeshStandardMaterial({color:0xd9a520,metalness:.5,roughness:.4}),bar=(w:number,h:number,y:number)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,.022),steel);m.position.y=y;m.castShadow=true;this.key.add(m);};bar(.022,.2,.1);bar(.17,.026,.2);this.key.visible=false;this.root.add(this.key);
 }
 get me(){return this.actors[0];}
 private put(p:Pose){if(this.n>TILES)return;this.q.setFromEuler(this.e.set(-p.lean,p.yaw,0,'YXZ'));if(p.spin)this.q.multiply(this.r.setFromAxisAngle(UP,p.spin));this.m.compose(this.at.set(p.x,p.y,p.z),this.q,ONE);for(const i of this.mats)i.setMatrixAt(this.n,this.m);this.n++;}
 private laid(i:number,dx=0,dz=0,yaw=0,lift=0):Pose{const t=tileSpot(i);return {x:t.x+LIP+dx,y:-.038+lift,z:t.z+LIP+dz,yaw:Math.PI+yaw,lean:0};}
 private held(w:StageWalk):Pose{const f=forward(w.heading);return {x:w.x+f.x*HELD.out,y:HELD.y,z:w.z+f.z*HELD.out,yaw:w.heading,lean:HELD.lean};}
 /** The same place, seen from whoever is laying it, so that it never spins on the way down. */
 private down(w:StageWalk,to:Pose):Pose{const q=Math.PI/2,face=Math.round(w.heading/q)*q,off=to.yaw-Math.PI;return {...to,yaw:face+off,spin:Math.PI-face};}
 private hold(dt:number,a:CrewActor,points:T.Vector3[]|null,low:number,lean:number){const s=this.smooth.get(a)??{g:0,l:0,n:0};this.smooth.set(a,s);s.g+=((points?1:0)-s.g)*Math.min(1,dt*9);s.l+=(low-s.l)*Math.min(1,dt*8);s.n+=(lean-s.n)*Math.min(1,dt*6);a.root.updateMatrixWorld();if(points)this.gait.pose(a,s.l,s.g,1,wrists(a,points),s.n);else this.gait.pose(a,s.l,0,1,undefined,s.n);}
 /** Two hands in front of somebody: this far out, this high, this wide. */
 private pair(w:StageWalk,out:number,y:number,wide:number){const f=forward(w.heading);return [-wide,wide].map(s=>V(w.x+f.x*out+f.z*s,y,w.z+f.z*out-f.x*s));}
 private stackTop(j:MatJob,k:number){const l=j.s.loads[k];return l.y+PALLET_TOP+l.left*THICK;}
 private one(dt:number,a:CrewActor,h:Hand,j:MatJob){
  const w=h.walk;a.root.position.set(w.x,0,w.z);a.root.rotation.y=w.heading;
  if(h.job==='take'&&h.src>=0){const y=this.stackTop(j,h.src),u=ease(h.t/.9);this.hold(dt,a,this.pair(w,.44,y-.01+.05*u,.34),.85*(1-ease((y-.25)/.6)),.12+.16*(1-ease((y-.3)/.6)));return;}
  if(h.job==='carry'||h.job==='clear'&&h.then==='carry'){this.put(this.held(w));this.hold(dt,a,this.pair(w,HELD.out-.02,.93,.5),0,-.03);return;}
  if(h.job==='lay'){const u=ease(h.t/1.1),p=mix(this.held(w),this.down(w,this.laid(h.tile)),u);this.put(p);this.hold(dt,a,u<.86?this.pair(w,HELD.out+.04*u,.93-.82*u,.5-.12*u):null,.95*u,.24*u);return;}
  if(h.job==='join'){const u=h.t;this.hold(dt,a,this.pair(w,.42,.09+.02*Math.sin(u*9),.1),.95,.24);return;}
  this.hold(dt,a,null,0,0);
 }
 step(dt:number,j:MatJob,vanAt:number|null){
  this.gait.dt=dt;this.n=0;const s=j.s;
  s.loads.forEach((l,k)=>{const g=this.venue.pallets[k];g.position.set(l.x,l.y,l.z);g.rotation.y=l.yaw;for(let i=0;i<l.left;i++)this.put({x:l.x,y:l.y+PALLET_TOP+i*THICK,z:l.z,yaw:l.yaw,lean:0});});
  s.tiles.forEach((t,i)=>{if(t)this.put(this.laid(i));});
  j.crew.forEach((h,i)=>this.one(dt,this.actors[i+1],h,j));
  const me=this.me,w=j.me,p=j.put;me.root.visible=!s.aboard;this.key.visible=false;
  if(!s.aboard){
   me.root.position.set(w.x,0,w.z);me.root.rotation.y=w.heading;
   if(p){
    if(this.was!==p.tile){this.was=p.tile;this.fall=0;this.last=0;}this.fall=Math.min(1,this.fall+dt/.42);const off=Math.hypot(p.x,p.z)+Math.abs(p.yaw);if(off<this.last-.01)this.kick=.22;this.last=off;this.kick=Math.max(0,this.kick-dt);
    const u=ease(this.fall),rough=off>1e-3;if(!s.tiles[p.tile])this.put(mix(this.held(w),this.down(w,this.laid(p.tile,p.x,p.z,p.yaw,rough?.03:0)),u));
    if(j.mode==='join'&&!w.busy&&this.fall>=1){const k=j.keySpot(p.keys-1)!;this.key.visible=true;this.key.position.set(k.x,0,k.z);this.key.rotation.y=p.turn*Math.PI/2;const f=forward(w.heading),q=.07;this.hold(dt,me,[V(k.x+f.z*q,.2,k.z-f.x*q),V(k.x-f.z*q,.2,k.z+f.x*q)],.95,.22);}
    else this.hold(dt,me,this.fall<.8?this.pair(w,HELD.out,.93-.8*u,.44):null,this.fall<1?.9*u:this.kick>0?.3:.1,this.kick>0?-.1:.1);
   }else{
    this.was=-1;if(j.hands>=0){this.put(this.held(w));this.hold(dt,me,this.pair(w,HELD.out-.02,.93,.5),0,-.03);}
    else this.hold(dt,me,null,0,0);
   }
  }
  for(const i of this.mats){i.count=this.n;i.instanceMatrix.needsUpdate=true;}
  this.venue.van.visible=vanAt!==null;if(vanAt!==null)this.venue.van.position.z=vanAt;
 }
 dispose(){for(const i of this.mats){i.geometry.dispose();i.dispose();}this.key.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(o.material as T.Material).dispose();}});for(const p of this.people)p.dispose();this.root.removeFromParent();}
}

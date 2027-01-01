import * as T from 'three';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk,wrists,type CrewActor} from '../barrier/section-carry';
import {oneBody} from '../changeover/changeover-cast';
import type {AudioEngine} from '../game/audio';
import {CrewCast} from '../render/crew-cast';
import type {CrewSkinId,CrewTemplate} from '../render/crew-skin';
import {V} from '../changeover/changeover-venue';
import type {StageWalk} from '../changeover/stage-walk';
import {forward} from '../plant/forklift-motion';
import {TIME,type Hand,type MatJob} from './mat-job';
import {PALLET_TOP,THICK,TILES,tileSpot} from './mat-plan';
import type {MatStock,MatVenue} from './mat-venue';
/** The people, and every mat there is: on a pallet, in somebody's hands, or on
 * the ground. There are as many as came on the truck, and no more. */
const UP=V(0,1,0),ONE=V(1,1,1);
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),ease=(u:number)=>{u=clamp(u,0,1);return u*u*(3-2*u);};
/** The model's outline is wider than its laying grid, by the two lips. */
const LIP=.051;
/** Held on its edge in front of them, leaning back on the arms. */
const HELD={out:.33,y:.9,lean:1.7} as const;
/** Hands on its two edges, and how far down people get to work at the ground. */
const EDGE=.56,SQUAT=2,HALF=.56;
/** One mat off a stack, `u` from 0 to 1: hands to its near edge, out over the edge of the stack, then the far side comes up until it stands
 * on its edge in front of them. It never goes through the stack, the ground or whoever has it. `away` and `across` are the middle of the stack from their feet. */
export function offStack(u:number,away:number,across:number,top:number){
 const slide=ease((u-.24)/.3),tip=HELD.lean*ease((u-.46)/.54),c=Math.cos(tip),s=Math.sin(tip),near=Math.max(HELD.out,.17+HALF*c),out=away+(Math.max(near,tip?0:.17+HALF)-away)*slide,clear=.05*ease((u-.16)/.12);
 const over=top+clear+Math.max(0,tip<1.45?(out-(away-HALF))*Math.tan(Math.min(tip,1.2)):0),y=Math.max(over+(HELD.y-over)*ease(/* up from a low stack all the way, down from a high one only once it is clear */top<.85?(tip-.35)/1.3:(tip-1.15)/.5),HALF*s+.05),grip=-HALF+.07+(HALF+.05)*ease((u-.55)/.45),wide=.34+(EDGE-.34)*ease((u-.55)/.4);
 return {out,across:across*(1-slide),y,lean:tip,/** hands: along the mat from its middle, and out to each side */hands:{out:out+grip*c,y:y+grip*s,wide},bent:1-ease((u-.3)/.5)};
}
/** `spin` is which way round the mat itself is, before it is held or laid. */
type Pose={x:number;y:number;z:number;yaw:number;lean:number;spin?:number};
const mix=(a:Pose,b:Pose,u:number):Pose=>{const d=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,z:a.z+(b.z-a.z)*u,yaw:a.yaw+d*u,lean:a.lean+(b.lean-a.lean)*u,spin:b.spin??0};};
/** The player, who is also the one in the cab, and the two who lay. Colin drives the first vehicle and Sam looks in, so nobody is here twice. */
export const WHO={me:'rigger',crew:['lee','maya']} as const satisfies {me:CrewSkinId;crew:readonly CrewSkinId[]};
export type MatPeople={me:CrewTemplate|null;crew:readonly (CrewTemplate|null)[]};
/** Seconds the player takes to have one off the stack. */
const TAKE=1.1;
export class MatCast{
 /** Where the mat in the player's hands came from, and how far off it is. */private mine:{x:number;y:number;z:number;yaw:number}|null=null;private lifting=1;private had=false;
 readonly root=new T.Group();private gait=new CrewWalk();private people=[makeMojoCrew('crew',2),makeMojoCrew('crew',1)];private actors=this.people.flatMap(p=>p.actors);readonly faces:CrewCast;private mats:T.InstancedMesh[]=[];private n=0;private m=new T.Matrix4();private q=new T.Quaternion();private r=new T.Quaternion();private at=V();private e=new T.Euler();private smooth=new WeakMap<CrewActor,{g:number;l:number;n:number}>();private keys:T.Group[]=[];private fall=0;private was=-1;private kick=0;private last=0;
 constructor(scene:T.Object3D,stock:MatStock,private venue:MatVenue,audio:AudioEngine,models:MatPeople){
  // A plain figure is only for when somebody cannot be fetched.
  const bodies=[models.me,...models.crew];if(bodies.every(m=>!m))this.people.forEach(oneBody);
  scene.add(this.root);for(const a of this.actors)this.root.add(a.root);this.faces=new CrewCast(audio);[WHO.me,...WHO.crew].forEach((w,i)=>this.faces.add(w,this.actors[i],bodies[i]??null,11+i*18));const one=stock.take('mat');one.updateMatrixWorld(true);one.traverse(o=>{if(!(o instanceof T.Mesh))return;const g=(o.geometry as T.BufferGeometry).clone().applyMatrix4(o.matrixWorld),i=new T.InstancedMesh(g,o.material as T.Material,TILES+1);i.castShadow=i.receiveShadow=true;i.frustumCulled=false;this.mats.push(i);this.root.add(i);});
  // The little fastener key: a plain bar with a cross handle.
  const steel=new T.MeshStandardMaterial({color:0xd9a520,metalness:.5,roughness:.4}),shaft=new T.BoxGeometry(.022,.27,.022).translate(0,.135,0),cross=new T.BoxGeometry(.2,.026,.026).translate(0,.27,0);for(const _ of this.actors){const k=new T.Group();for(const g of [shaft,cross]){const m=new T.Mesh(g,steel);m.castShadow=true;k.add(m);}k.visible=false;this.keys.push(k);this.root.add(k);}
 }
 get me(){return this.actors[0];}
 private put(p:Pose){if(this.n>TILES)return;this.q.setFromEuler(this.e.set(-p.lean,p.yaw,0,'YXZ'));if(p.spin)this.q.multiply(this.r.setFromAxisAngle(UP,p.spin));this.m.compose(this.at.set(p.x,p.y,p.z),this.q,ONE);for(const i of this.mats)i.setMatrixAt(this.n,this.m);this.n++;}
 private laid(i:number,dx=0,dz=0,yaw=0,lift=0):Pose{const t=tileSpot(i);return {x:t.x+LIP+dx,y:-.038+lift,z:t.z+LIP+dz,yaw:Math.PI+yaw,lean:0};}
 private held(w:StageWalk):Pose{const f=forward(w.heading);return {x:w.x+f.x*HELD.out,y:HELD.y,z:w.z+f.z*HELD.out,yaw:w.heading,lean:HELD.lean};}
 /** The same place, seen from whoever is laying it, so that it never spins on the way down. */
 private down(w:StageWalk,to:Pose):Pose{const q=Math.PI/2,face=Math.round(w.heading/q)*q,off=to.yaw-Math.PI;return {...to,yaw:face+off,spin:Math.PI-face};}
 private hold(dt:number,a:CrewActor,points:T.Vector3[]|null,low:number,lean:number){const s=this.smooth.get(a)??{g:0,l:0,n:0};this.smooth.set(a,s);s.g+=((points?1:0)-s.g)*Math.min(1,dt*9);s.l+=(low-s.l)*Math.min(1,dt*8);s.n+=(lean-s.n)*Math.min(1,dt*6);a.root.updateMatrixWorld();if(points)this.gait.pose(a,s.l,s.g,1,wrists(a,points),s.n);else this.gait.pose(a,s.l,0,1,undefined,s.n);}
 /** Somebody with a mat part of the way off the stack it came from. */
 private take(dt:number,a:CrewActor,w:StageWalk,from:{x:number;y:number;z:number;yaw:number},u:number){
  const f=forward(w.heading),dx=from.x-w.x,dz=from.z-w.z,m=offStack(u,dx*f.x+dz*f.z,dx*f.z-dz*f.x,from.y),q=Math.PI/2,turn=from.yaw-w.heading,spin=(turn-Math.round(turn/q)*q)*(1-ease((u-.24)/.3));
  this.put({x:w.x+f.x*m.out+f.z*m.across,y:m.y,z:w.z+f.z*m.out-f.x*m.across,yaw:w.heading,lean:m.lean,spin});const y=m.hands.y;
  this.hold(dt,a,this.pair(w,m.hands.out,y,m.hands.wide),.85*(1-ease((from.y-.25)/.6))*m.bent,(.12+.16*(1-ease((from.y-.3)/.6)))*m.bent);
 }
 /** Two hands in front of somebody: this far out, this high, this wide. */
 private pair(w:StageWalk,out:number,y:number,wide:number){const f=forward(w.heading);return [-wide,wide].map(s=>V(w.x+f.x*out+f.z*s,y,w.z+f.z*out-f.x*s));}
 /** Down at a fastener with the key in both hands. */
 private turnKey(dt:number,i:number,x:number,z:number,turn:number,w:StageWalk){const k=this.keys[i],f=forward(w.heading),a=turn*.7-.35,c=Math.cos(a)*.085,n=Math.sin(a)*.085;k.visible=true;k.position.set(x,0,z);k.rotation.y=w.heading+a;this.hold(dt,this.actors[i],[V(x+f.z*c+f.x*-n,.28,z-f.x*c+f.z*-n),V(x-f.z*c-f.x*-n,.28,z+f.x*c-f.z*-n)],SQUAT,.28);}
 private stackTop(j:MatJob,k:number){const l=j.s.loads[k];return l.y+PALLET_TOP+l.left*THICK;}
 private one(dt:number,i:number,h:Hand,j:MatJob){const a=this.actors[i];
  const w=h.walk;a.root.position.set(w.x,0,w.z);a.root.rotation.y=w.heading;
  if(h.job==='take'&&h.src>=0){const l=j.s.loads[h.src],under=j.crew.slice(0,i-1).filter(o=>o.job==='take'&&o.src===h.src).length;this.take(dt,a,w,{x:l.x,y:this.stackTop(j,h.src)-(1+under)*THICK,z:l.z,yaw:l.yaw},h.t/(TIME.take*j.brisk));return;}
  if(h.job==='carry'||h.job==='clear'&&h.then==='carry'){this.put(this.held(w));this.hold(dt,a,this.pair(w,HELD.out-.04,1.02,EDGE),0,0);return;}
  if(h.job==='lay'){const u=ease(h.t/(1.7*j.brisk)),p=mix(this.held(w),this.down(w,this.laid(h.tile)),u);this.put(p);this.hold(dt,a,this.pair(w,HELD.out+.1*u,1.02-.86*u,EDGE-.2*u),SQUAT*u,.28*u);return;}
  if(h.job==='join'){const f=forward(w.heading);this.turnKey(dt,i,w.x+f.x*.42,w.z+f.z*.42,.5+.5*Math.sin(j.s.time*5),w);return;}
  this.hold(dt,a,null,0,0);
 }
 /** Everybody drawn once before the job begins, both figures of each, so that nobody has to be got ready the moment they get down from the cab. */
 warm(draw:()=>void){const was:(()=>void)[]=[];for(const a of this.actors)a.root.traverse(o=>{const v=o.visible;if(v&&o!==a.root||!(o===a.root||/_Far/.test(o.name)||/_Far/.test(o.parent?.name??'')))return;was.push(()=>{o.visible=v;});o.visible=true;});draw();for(const back of was)back();}
 step(dt:number,j:MatJob,camera?:T.PerspectiveCamera,dots=0){
  this.gait.dt=dt;this.n=0;const s=j.s;
  s.loads.forEach((l,k)=>{const g=this.venue.pallets[k];g.position.set(l.x,l.y,l.z);g.rotation.y=l.yaw;/* the ones being lifted off are drawn by whoever has them */const off=j.crew.filter(h=>h.job==='take'&&h.src===k).length;for(let i=0;i<l.left-off;i++)this.put({x:l.x,y:l.y+PALLET_TOP+i*THICK,z:l.z,yaw:l.yaw,lean:0});});
  s.tiles.forEach((t,i)=>{if(t)this.put(this.laid(i));});
  for(const k of this.keys)k.visible=false;j.crew.forEach((h,i)=>this.one(dt,i+1,h,j));
  // Whoever the player is waiting for looks round at them.
  const late=j.waitedFor;j.crew.forEach((h,i)=>{const k=this.faces.skin(WHO.crew[i]);if(k)k.watch=h===late?(k.watch??V()).set(j.me.x,1.6,j.me.z):null;});
  const me=this.me,w=j.me,p=j.put;me.root.visible=!s.aboard;
  if(!s.aboard){
   me.root.position.set(w.x,0,w.z);me.root.rotation.y=w.heading;
   if(p){
    this.had=false;
    if(this.was!==p.tile){this.was=p.tile;this.fall=0;this.last=0;}this.fall=Math.min(1,this.fall+dt/.42);const off=Math.hypot(p.x,p.z)+Math.abs(p.yaw);if(off<this.last-.01)this.kick=.22;this.last=off;this.kick=Math.max(0,this.kick-dt);
    const u=ease(this.fall),rough=off>1e-3;if(!s.tiles[p.tile])this.put(mix(this.held(w),this.down(w,this.laid(p.tile,p.x,p.z,p.yaw,rough?.03:0)),u));
    if(j.mode==='join'&&!w.busy&&this.fall>=1){const k=j.keySpot(p.keys-1)!;this.turnKey(dt,0,k.x,k.z,p.turn,w);}
    else this.hold(dt,me,this.fall<.9?this.pair(w,HELD.out,1.02-.86*u,EDGE-.2*u):null,this.fall<1?SQUAT*.7*u:this.kick>0?.3:.1,this.kick>0?-.1:.1);
   }else{
    this.was=-1;if(j.hands>=0&&!this.had){/* the one they are at is the nearest with a stack a mat higher a moment ago */const k=s.loads.map((l,n)=>({n,d:Math.hypot(l.x-w.x,l.z-w.z)})).sort((a,b)=>a.d-b.d)[0].n,l=s.loads[k];this.mine=Math.hypot(l.x-w.x,l.z-w.z)<1.5?{x:l.x,y:this.stackTop(j,k),z:l.z,yaw:l.yaw}:null;this.lifting=.2;}this.had=j.hands>=0;
    if(j.hands>=0&&this.mine&&this.lifting<1){this.lifting=Math.min(1,this.lifting+dt/TAKE);this.take(dt,me,w,this.mine,this.lifting);}
    else if(j.hands>=0){this.put(this.held(w));this.hold(dt,me,this.pair(w,HELD.out-.04,1.02,EDGE),0,0);}
    else this.hold(dt,me,null,0,0);
   }
  }
  for(const i of this.mats){i.count=this.n;i.instanceMatrix.needsUpdate=true;}
  this.faces.update(dt,camera,dots);
 }
 dispose(){this.faces.dispose();for(const i of this.mats){i.geometry.dispose();i.dispose();}for(const k of this.keys)k.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(o.material as T.Material).dispose();}});for(const p of this.people)p.dispose();this.root.removeFromParent();}
}

import * as T from 'three';
import {addBox} from '../forklift/forklift-rigs';
import {paintedGeometry} from '../plant/fuse';
import {disposePlantTree} from '../plant/native-plant';
import {LIFT} from '../scissor/scissor-motion';
import type {ScissorRig} from '../scissor/scissor-rig';
import type {TrussJob} from './truss-job';
import {BEAMS,RIGGED} from './truss-plan';
import {LEANS,OUT,SHACKLE,handUp,lieAt,railHook} from './truss-holds';
import {BOW_Y,HOOK_Y,LAY,MATE,NEAR_END,PIN_Y,SCREW,markOf,sideOf,type P,type RigHands} from './truss-rigging';
/** What hangs a motor chain from the roof steel, in the hand and when it is done:
 * a round strap over the beam, a shackle through its two ends, and the chain's
 * hook in the shackle. Approved kit shapes; only the strap is drawn along its way,
 * because the kit's own one is a finished coil and cannot bend. */
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u;
type Q={x:number;y:number;z:number};
/** Strap: how long, how wide, how thick, round its ends. */
const STRAP={long:1.36,wide:.042,thick:.011,eye:.024,side:.021} as const;
/** Straight bits with their corners taken off. */
function soften(w:Q[],r=.018):Q[]{const out=[w[0]];for(let i=1;i<w.length-1;i++){const [a,b,c]=[w[i-1],w[i],w[i+1]],cut=(p:Q)=>{const l=Math.hypot(p.x-b.x,p.y-b.y)||1,k=Math.min(.45,r/l);return {x:lerp(b.x,p.x,k),y:lerp(b.y,p.y,k),z:lerp(b.z,p.z,k)};};const p=cut(a),q=cut(c);out.push(p,{x:(p.x+q.x)/4+b.x/2,y:(p.y+q.y)/4+b.y/2,z:b.z},q);}out.push(w[w.length-1]);return out;}
/** The loop at a strap's end: round `e` and a hand's width back beside itself, on the way to `to`. */
function eye(e:Q,to:Q):Q[]{const l=Math.hypot(to.x-e.x,to.y-e.y)||1,d={x:(to.x-e.x)/l,y:(to.y-e.y)/l},n={x:-d.y,y:d.x},r=STRAP.eye,q=(a:number,b:number):Q=>({x:e.x+d.x*a+n.x*b,y:e.y+d.y*a+n.y*b,z:e.z}),out=[q(Math.min(.12,l*.6),r*.5)];for(let i=0;i<=8;i++){const a=i/8*Math.PI;out.push(q(-Math.sin(a)*r,Math.cos(a)*r));}out.push(q(Math.min(.09,l*.5),-r*.3));return out;}
/** The strap's way in the hand, from the near end to the far one. */
export function strapWay(h:RigHands,/** nothing may hang further out than this: the front rail */rail:number):Q[]{
 const s=STRAP.side,near=(p:P):Q=>({...p,z:s}),far=(p:P):Q=>({...p,z:-s}),A={x:LAY.x,y:LAY.lo,z:s*.6},B={x:LAY.x,y:LAY.hi,z:s*.4},C={x:-LAY.x,y:LAY.hi,z:-s*.4},D={x:-LAY.x,y:LAY.lo,z:-s*.6};
 const ends=(n:Q,mid:Q[],f:Q)=>[...eye(n,mid[0]),...soften([n,...mid,f]).slice(1,-1),...eye(f,mid[mid.length-1]).reverse()];
 if(h.doing==='over'){
  const e=h.fall,drop=e*e,f:P=h.fall>0?e<.3?{x:lerp(h.at.x,-.15,e/.3),y:lerp(h.at.y,.25,e/.3)}:{x:lerp(-.15,-.128,(e-.3)/.7),y:lerp(.25,-.27,(drop-.09)/.91)}:h.at,held=near({x:Math.min(NEAR_END.x,rail-.02),y:NEAR_END.y}),on:Q[]=[];
  if(f.x<.13&&f.y>LAY.hi||h.fall>0)on.push(A,B);if(h.fall>0&&f.y<LAY.hi)on.push(C);
  // What is not over the steel yet hangs in a loop between it and the other hand.
  const top=on[0]??far(f),way=[top,...on.slice(1),far(f)];let used=0;for(let i=1;i<way.length;i++)used+=Math.hypot(way[i].x-way[i-1].x,way[i].y-way[i-1].y);
  const left=Math.max(.1,STRAP.long-used),low=Math.min(Math.min(top.y,held.y)-.04,(top.y+held.y-left)/2),m=Math.min(.175,rail-.06),w=.035,loop:Q[]=[{x:m+w,y:Math.min(held.y-.03,low+.16),z:s},{x:m+w*.7,y:low+.03,z:s*.6},{x:m,y:low,z:0},{x:m-w*.7,y:low+.03,z:0},{x:m-w,y:Math.min(top.y-.03,low+.16),z:0}];
  return ends(held,[...loop,...on],far(f));
 }
 if(h.doing==='under'){const u=h.part*h.part*(3-2*h.part);return ends(near({x:lerp(Math.min(NEAR_END.x,rail-.02),0,u),y:lerp(NEAR_END.y,PIN_Y,u)}),[A,B,C,D],far(h.at));}
 return ends(near({x:0,y:PIN_Y}),[A,B,C,D],far({x:0,y:PIN_Y}));
}
/** A flat strap along a way in the x-y plane, its width along z. */
export function ribbon(w:Q[],g=new T.BufferGeometry()){
 const p:number[]=[],n:number[]=[],ix:number[]=[],t=STRAP.thick/2,b=STRAP.wide/2,N=w.map((q,i)=>{const a=w[Math.max(0,i-1)],c=w[Math.min(w.length-1,i+1)],l=Math.hypot(c.x-a.x,c.y-a.y)||1;return {x:-(c.y-a.y)/l,y:(c.x-a.x)/l};});
 const strip=(s1:number,z1:number,s2:number,z2:number,nz:number,out:number)=>{const base=p.length/3;w.forEach((q,i)=>{for(const [s,z] of [[s1,z1],[s2,z2]]){p.push(q.x+N[i].x*s,q.y+N[i].y*s,q.z+z);n.push(N[i].x*out,N[i].y*out,nz);}if(i){const k=base+i*2;ix.push(k-2,k,k-1,k-1,k,k+1);}});};
 strip(t,b,t,-b,0,1);strip(-t,-b,-t,b,0,-1);strip(-t,b,t,b,1,0);strip(t,-b,-t,-b,-1,0);
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setIndex(ix);g.computeBoundingSphere();return g;
}
const red=(m:T.MeshStandardMaterial)=>m.color.r>.2&&m.color.g<.12&&m.color.b<.12;
/** The chain's own hook, cut from the motor model: its curve on top, its shank down to the chain. */
function hookGeometry(art:T.Group){
 const g=art.clone(true),keep=new T.Group();g.updateMatrixWorld(true);g.traverse(o=>{if(!(o instanceof T.Mesh)||!red(o.material as T.MeshStandardMaterial))return;const src=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()) as T.BufferGeometry;src.applyMatrix4(o.matrixWorld);const p=src.getAttribute('position'),list:number[]=[];for(let i=0;i<p.count;i+=3)if([0,1,2].every(k=>p.getY(i+k)>-.25))list.push(i,i+1,i+2);if(list.length){src.setIndex(list);keep.add(new T.Mesh(src.toNonIndexed(),o.material));}src.dispose();});
 if(!keep.children.length)throw Error('Chain motor hook not found in the approved model');return paintedGeometry(keep);
}
function shackleGeometry(art:T.Group){
 const parts=[new T.Group(),new T.Group()],g=art.clone(true);g.updateMatrixWorld(true);g.traverse(o=>{if(o instanceof T.Mesh){const m=new T.Mesh(o.geometry,o.material);m.matrixAutoUpdate=false;m.matrix.copy(o.matrixWorld);parts[red(o.material as T.MeshStandardMaterial)?1:0].add(m);}});
 if(!parts[0].children.length||!parts[1].children.length)throw Error('Shackle art has changed');
 // Its pin through the origin and along z, ring towards the player; the bow hangs down.
 const turn=new T.Matrix4().makeBasis(V(0,0,1),V(-1,0,0),V(0,-1,0)).scale(V(SHACKLE,SHACKLE,SHACKLE)).multiply(new T.Matrix4().makeTranslation(0,-.014,.038));return parts.map(p=>paintedGeometry(p).applyMatrix4(turn)) as [T.BufferGeometry,T.BufferGeometry];
}
/** The padding, with the underside of the steel it goes round at y = BEAMS.under. */
export const PAD=.0066;
export function padGeometry(art:T.Group){const o=art.getObjectByName('pad');if(!o)throw Error('Beam padding art has changed');art.updateMatrixWorld(true);return paintedGeometry(art).translate(0,BEAMS.under+PAD-new T.Box3().setFromObject(o).min.y,0);}
/** Where a chain's hook is, for the scene to hang the chain from. */
export type ChainEnd={at:T.Vector3;/** under its hook, hanging from the steel */up:boolean;/** loose chain between here and the motor */sag:number};
const HOOK={shank:.19} as const;
export class RigArt{
 readonly root=new T.Group();private straps:T.InstancedMesh;private bows:T.InstancedMesh;private pins:T.InstancedMesh;private hooks:T.InstancedMesh;private strap:T.Mesh;private pads:T.InstancedMesh;private coils:T.Group[]=[];private stop=new T.Group();private bay=new T.Group();private key='';/** the hook on its way from the rail into the hand */private grab=0;
 constructor(readonly lift:ScissorRig,art:{shackle:T.Group;sling:T.Group;motor:T.Group;pad:T.Group},paint:T.Material){
  const purple=new T.MeshStandardMaterial({roughness:.82,side:T.DoubleSide});purple.color.setRGB(.17,.075,.36);
  const inst=(g:T.BufferGeometry,m:T.Material)=>{const i=new T.InstancedMesh(g,m,4);i.count=0;i.castShadow=i.receiveShadow=true;i.frustumCulled=false;this.root.add(i);return i;},[bow,pin]=shackleGeometry(art.shackle);
  const done={doing:null,part:0,fall:0,at:{x:0,y:0}} as unknown as RigHands;this.straps=inst(ribbon(strapWay(done,1)),purple);this.bows=inst(bow,paint);this.pins=inst(pin,paint);this.hooks=inst(hookGeometry(art.motor),paint);
  this.pads=inst(padGeometry(art.pad),new T.MeshStandardMaterial({vertexColors:true,roughness:.95}));
  this.strap=new T.Mesh(new T.BufferGeometry(),purple);this.strap.castShadow=true;this.strap.frustumCulled=false;this.root.add(this.strap,lift.root);
  // The straps still to go up lie on the platform, out of the way of the feet.
  for(let i=0;i<RIGGED;i++){const g=art.sling.clone(true),b=new T.Box3().setFromObject(g),c=b.getCenter(V(0,0,0)),flat=b.getSize(V(0,0,0)),o=new T.Group(),turn=new T.Group();g.position.set(-c.x,-c.y,-c.z);turn.add(g);if(flat.z<flat.y)turn.rotation.x=-Math.PI/2;o.add(turn);o.position.set(-.27,.03+Math.min(flat.y,flat.z)/2+i*Math.min(flat.y,flat.z),-.62+i*.03);o.rotation.y=.5+i*.5;lift.platform.add(o);this.coils.push(o);}
  const frame=(g:T.Group,w:number,d:number,color:string)=>{for(const [x,z,a,b] of [[0,-d/2,w,.07],[0,d/2,w,.07],[-w/2,0,.07,d],[w/2,0,.07,d]])addBox(g,[a,.01,b],[x,.013,z],color).castShadow=false;};
  frame(this.stop,1.62,2.5,'#ffce49');for(const x of [-1,1])addBox(this.stop,[.07,.012,.42],[x*.13,.016,.7],'#ffce49').rotation.y=-x*.7;frame(this.bay,1.75,2.75,'#47d07c');this.root.add(this.stop,this.bay);
 }
 /** Everything about the lift and the roof fixings, from the job. Returns where each chain starts. */
 sync(dt:number,job:TrussJob,time:number,calm:boolean,input:{throttle:number;steer:number;lift:number}):ChainEnd[]{
  const p=job.plan,s=job.step,pose=job.lift.pose,h=job.hands,now=s?.do==='rig'?s.hoist:-1,stage=job.rigPart,working=stage==='hands'||!!h&&h.did>0&&!h.done,m=new T.Matrix4(),q=new T.Quaternion(),one=V(1,1,1),flat=new T.Quaternion().setFromAxisAngle(V(0,0,1),Math.PI/2);
  this.lift.sync(dt,pose,{...input},null,time,calm||working);this.lift.root.updateMatrixWorld(true);
  this.stop.visible=job.working&&stage==='drive';this.bay.visible=job.working&&s?.do==='park';if(now>=0){const k=markOf(p.hoists[now]);this.stop.position.set(k.x,0,k.z);this.stop.rotation.y=k.heading;}this.bay.position.set(p.bay.x,0,p.bay.z);this.bay.rotation.y=p.bay.heading;
  this.coils.forEach((c,i)=>{c.visible=job.rigging&&i<(now<0?0:job.count('rig')-job.done('rig')-(working||stage==='down'?1:0));});
  // GUESS: the padding is round the steel at every point before the job starts, so that no strap ever bears on a bare edge.
  p.hoists.forEach((x,i)=>this.pads.setMatrixAt(i,m.makeTranslation(x,BEAMS.y,0)));this.pads.count=p.hoists.length;this.pads.instanceMatrix.needsUpdate=true;
  if(h?.doing!=='hook'||!working)this.grab=0;let ns=0,nb=0,np=0,nh=0;const ends=p.hoists.map((x,i):ChainEnd=>{
   const o=V(x,BEAMS.y,0),up=job.chainUp(i),mine=i===now&&!up;m.makeTranslation(o.x,o.y,o.z);if(up)this.straps.setMatrixAt(ns++,m);
   if(up||mine&&h!.did>=2&&working){const a=h&&mine&&h.doing==='shackle'?h.at:{x:0,y:PIN_Y};m.makeTranslation(x+a.x,BEAMS.y+a.y,sideOf(a.x));this.bows.setMatrixAt(nb++,m);if(up||h!.did>=3){const k=up||h!.did>3?1:h!.part;m.compose(V(x,BEAMS.y+PIN_Y,(1-k)*OUT),q.setFromAxisAngle(V(0,0,1),-k*SCREW.turns*Math.PI*2),one);this.pins.setMatrixAt(np++,m);}}
   // The hook: in the shackle, in the hand, on the front rail, in the other one's hands, or on the case by its motor.
   let y=V(x,BEAMS.y+HOOK_Y,0),lie=false,tilt=false,sag=.12;
   if(!up){const rail=railHook(pose);if(mine&&h!.doing==='hook'&&working){const a=h!.at;const u=this.grab=Math.min(1,this.grab+dt/.34),e=u*u*(3-2*u);y=rail.clone().lerp(V(x+a.x,BEAMS.y+a.y,sideOf(a.x)),e);q.setFromAxisAngle(V(0,0,1),LEANS*(1-e));tilt=true;}
    else if(mine&&(working||job.mate.pass>=MATE.hung)){y=rail;q.setFromAxisAngle(V(0,0,1),LEANS);tilt=true;}
    else if(mine&&job.mate.pass>0){const u=handUp(job);y=u.hook;q.setFromAxisAngle(V(0,0,1),u.lean).slerp(flat,clamp(1-job.mate.pass/.14,0,1));tilt=true;}
    else{lie=true;y=lieAt(x);}if(lie||pose.floor<3)sag=lie?.05:.3;}
   m.compose(y,lie?flat:tilt?q:q.identity(),one);this.hooks.setMatrixAt(nh++,m);return {at:y.clone().add(V(0,-HOOK.shank,0).applyQuaternion(lie?flat:tilt?q:new T.Quaternion())),up,sag};});
  for(const [i,n] of [[this.straps,ns],[this.bows,nb],[this.pins,np],[this.hooks,nh]] as const){i.count=n;i.instanceMatrix.needsUpdate=true;}
  // The strap in hand, bent afresh whenever it has moved.
  this.strap.visible=!!h&&working;if(this.strap.visible){const x=p.hoists[now],rail=pose.x-LIFT.long-x,k=[now,h!.did,h!.part.toFixed(4),h!.fall.toFixed(3),rail.toFixed(3)].join();this.strap.position.set(x,BEAMS.y,0);if(k!==this.key){this.key=k;ribbon(strapWay(h!,rail),this.strap.geometry as T.BufferGeometry);}}
  return ends;
 }
 dispose(){this.lift.dispose();disposePlantTree(this.root);}
}
/** Links along a loose chain: even steps along a way that sags. */
export function looseChain(a:T.Vector3,b:T.Vector3,sag:number,step:number,most:number):{at:T.Vector3;way:T.Vector3}[]{
 const n=48,pts=Array.from({length:n+1},(_,i)=>{const u=i/n,p=a.clone().lerp(b,u);p.y=Math.max(.03,p.y-sag*4*u*(1-u));p.z+=sag*.6*4*u*(1-u)*(a.y>2?-.2:.5);return p;}),out:{at:T.Vector3;way:T.Vector3}[]=[];let next=step/2,gone=0;
 for(let i=1;i<=n&&out.length<most;i++){const d=pts[i].clone().sub(pts[i-1]),l=d.length();while(next<=gone+l&&out.length<most){out.push({at:pts[i-1].clone().addScaledVector(d,(next-gone)/l),way:d.clone().divideScalar(l)});next+=step;}gone+=l;}return out;
}


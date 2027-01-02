import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {actorGeometries} from '../living-festival/actor-geometry';
import {wrapAngle} from '../plant/forklift-motion';
import {hash} from './medic-plan';
/** The festival's own plain guests, with real knees, elbows and feet that stay where they are put, so they can step aside,
 * be walked along, sit down on the grass and take a bottle. One set of shapes drawn many times over; nobody owns an object. */
const HIP=.845,NECK=1.40,THIGH=.375,SHIN=.365,ANKLE=.12,UPPER=.25,FORE=.235,TAU=Math.PI*2;
/** Seconds one step takes. */
const STEP=.27;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n)),soft=(u:number)=>u*u*(3-2*u),UP=V(0,1,0);
export type GuestLook={shirt:number;trouser:number;skin:number;hair:number;hat?:number;long?:boolean;size:number};
export interface GuestPose{x:number;y:number;z:number;yaw:number;/** how far the hips are below standing, metres, and behind the boots */drop:number;back:number;lean:number;roll:number;nod:number;turn:number;/** where each hand goes, in the world: their right, their left. Null hangs. */right:T.Vector3|null;left:T.Vector3|null;/** 1 is there, 0 is not: how they give way to the picture */show:number}
type Foot={x:number;z:number;yaw:number;fx:number;fz:number;fyaw:number;t:number};
const SHIRTS=[0x19a5df,0xff4f8f,0xc6e03a,0xff8426,0x8f5cf0,0x1dc4a6,0xf6f0e2,0xf0455a,0x2c3350,0x3f6fb0,0xe9e6dc,0x59408c],TROUSERS=[0x303c47,0x4f76a3,0x3b3a42,0x8f94a0,0x29405f],SKINS=[0xc68e65,0x915c3e,0xcf9877,0xe1ac85,0x75492e,0xab7958],HAIRS=[0x382721,0x1d201c,0x8a6a3c,0x261c19,0x785328,0xb98d50],HATS=[0xff5fa2,0x35b9ff,0xf4f1e6,0x8f5cf0,0x2c3350];
/** Nobody else in the crowd has a yellow hat: that is the one to look for. */
export const YELLOW=0xffcf1f;
export function lookOf(i:number):GuestLook{const h=(n:number)=>hash(i*13+n),pick=<X,>(l:readonly X[],n:number)=>l[Math.floor(h(n)*l.length)];return {shirt:pick(SHIRTS,1),trouser:pick(TROUSERS,2),skin:pick(SKINS,3),hair:pick(HAIRS,4),hat:h(5)<.26?pick(HATS,6):undefined,long:h(7)<.45,size:.955+h(8)*.105};}
const tint=(g:T.BufferGeometry,c:number)=>{const n=g.attributes.position.count,a=new Float32Array(n*3),k=new T.Color(c);for(let i=0;i<n;i++)a.set([k.r,k.g,k.b],i*3);g.setAttribute('color',new T.BufferAttribute(a,3));g.deleteAttribute('uv');return g;};
function shapes(){
 const a=actorGeometries(),plain=(g:T.BufferGeometry)=>{const f=g.index?g.toNonIndexed():g;f.deleteAttribute('uv');return f;},join=(l:T.BufferGeometry[])=>{const g=mergeGeometries(l)!;for(const o of l)o.dispose();return g;};
 const head=join([tint(plain(a.head),0xffffff),tint(plain(a.eyeWhites),0xe6e2da),tint(plain(a.eyes),0x1c1a18),tint(plain(a.brows),0x3a2a20),tint(plain(a.mouth),0x8c4a40)]);
 const hat=new T.LatheGeometry([[.186,-.062],[.146,.002],[.128,.088],[.10,.108],[0,.112]].map(([x,y])=>new T.Vector2(x,y)),16).translate(0,1.632,0);
 const long=new T.SphereGeometry(1,10,8).scale(.100,.165,.050).translate(0,1.47,-.072),hand=join([plain(a.wrist.clone()),plain(new T.SphereGeometry(1,8,6).scale(.014,.034,.014).translate(0,.004,.036))]);
 const out={torso:a.torso,hips:a.hips,head,hair:a.hair,long,hat,upper:a.upperArm,fore:a.forearm,hand,thigh:a.thigh,shin:a.shin,boot:a.boot};
 const used=new Set<T.BufferGeometry>(Object.values(out));for(const g of Object.values(a))if(!used.has(g))g.dispose();return out;
}
/** Somebody in front of the picture thins out to nothing, dot by dot, so nothing has to be sorted. */
const thin=(s:{vertexShader:string;fragmentShader:string})=>{s.vertexShader='attribute float guestThere;varying float vThere;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvThere=guestThere;');s.fragmentShader='varying float vThere;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(vThere<.99&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=vThere)discard;');};
type Part=keyof ReturnType<typeof shapes>;const PAIRS:readonly Part[]=['upper','fore','hand','thigh','shin','boot'];
/** The middle joint of two straight bones, bent towards `pole`. Writes `end` nearer when it is out of reach. */
export function joint(a:T.Vector3,end:T.Vector3,l1:number,l2:number,pole:T.Vector3,out=V()){
 const way=end.clone().sub(a),far=way.length(),d=clamp(far,Math.abs(l1-l2)+.02,(l1+l2)*.998);way.divideScalar(far||1);if(Math.abs(d-far)>1e-6)end.copy(a).addScaledVector(way,d);
 const along=(l1*l1-l2*l2+d*d)/(2*d),off=Math.sqrt(Math.max(0,l1*l1-along*along)),side=pole.clone().addScaledVector(way,-pole.dot(way));if(side.lengthSq()<1e-6)side.set(0,0,1);return out.copy(a).addScaledVector(way,along).addScaledVector(side.normalize(),off);
}
export class GuestFigures{
 readonly group=new T.Group();readonly poses:GuestPose[];private feet:[Foot,Foot][];private meshes={} as Record<Part,T.InstancedMesh>;private materials:T.Material[]=[];private last:{x:number;z:number;vx:number;vz:number}[];
 /** Where each forearm is after update, elbow and wrist, and each hand's middle: [right, left]. */
 readonly arms:{elbow:T.Vector3;wrist:T.Vector3;hand:T.Vector3}[][];/** the top of each knee: [right, left] */readonly knees:T.Vector3[][];private fresh:boolean[];private fade={} as Record<Part,T.InstancedBufferAttribute>;
 constructor(readonly looks:GuestLook[]){
  const g=shapes(),n=looks.length,white=new T.MeshStandardMaterial({roughness:.8}),face=new T.MeshStandardMaterial({roughness:.7,vertexColors:true}),cloth=new T.MeshStandardMaterial({roughness:.9,side:T.DoubleSide});this.materials.push(white,face,cloth);for(const m of this.materials)m.onBeforeCompile=thin;this.knees=looks.map(()=>[V(),V()]);const c=new T.Color();
  for(const k of Object.keys(g) as Part[]){const two=PAIRS.includes(k),m=new T.InstancedMesh(g[k],k==='head'?face:k==='hat'?cloth:white,n*(two?2:1));m.name='guest-'+k;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);g[k].setAttribute('guestThere',this.fade[k]=new T.InstancedBufferAttribute(new Float32Array(n*(two?2:1)).fill(1),1));this.meshes[k]=m;this.group.add(m);
   looks.forEach((l,i)=>{c.set(k==='torso'||k==='upper'?l.shirt:k==='hips'||k==='thigh'||k==='shin'?l.trouser:k==='hair'||k==='long'?l.hair:k==='hat'?l.hat??0xffffff:k==='boot'?0xdfe2e6:l.skin);if(two){m.setColorAt(i*2,c);m.setColorAt(i*2+1,c);}else m.setColorAt(i,c);});}
  const foot=():Foot=>({x:0,z:0,yaw:0,fx:0,fz:0,fyaw:0,t:1});this.feet=looks.map(()=>[foot(),foot()]);this.fresh=looks.map(()=>true);this.last=looks.map(()=>({x:0,z:0,vx:0,vz:0}));
  this.arms=looks.map(()=>[0,1].map(()=>({elbow:V(),wrist:V(),hand:V()})));this.poses=looks.map(()=>({x:0,y:0,z:0,yaw:0,drop:0,back:0,lean:0,roll:0,nod:0,turn:0,right:null,left:null,show:1}));
 }
 /** Put down somewhere new: boots straight under them. */
 jump(i:number){this.fresh[i]=true;}
 sole(i:number,side:0|1){const f=this.feet[i][side];return {x:f.x,z:f.z,down:f.t>=1};}
 private m=new T.Matrix4();private q=new T.Quaternion();private one=V(1,1,1);
 private bone(part:Part,at:number,a:T.Vector3,b:T.Vector3,s:number,fat=1){const d=b.clone().sub(a),l=d.length();this.m.compose(a.clone().addScaledVector(d,.5),this.q.setFromUnitVectors(UP,d.divideScalar(l||1)),V(s*fat,l,s*fat));this.meshes[part].setMatrixAt(at,this.m);}
 update(dt:number){for(let i=0;i<this.poses.length;i++)this.place(i,dt);for(const m of Object.values(this.meshes))m.instanceMatrix.needsUpdate=true;}
 private walk(i:number,dt:number){
  const p=this.poses[i],s=this.looks[i].size,l=this.last[i],feet=this.feet[i],spot=(k:0|1,lead:number)=>{const x=(k?1:-1)*.1*s;return {x:p.x+Math.cos(p.yaw)*x+l.vx*lead,z:p.z-Math.sin(p.yaw)*x+l.vz*lead};};
  if(this.fresh[i]||Math.hypot(p.x-l.x,p.z-l.z)>.5){this.fresh[i]=false;l.vx=l.vz=0;for(const k of [0,1] as const){const h=spot(k,0);Object.assign(feet[k],{x:h.x,z:h.z,yaw:p.yaw,fx:h.x,fz:h.z,fyaw:p.yaw,t:1});}l.x=p.x;l.z=p.z;return;}
  if(dt>0){const k=Math.min(1,dt*12);l.vx+=((p.x-l.x)/dt-l.vx)*k;l.vz+=((p.z-l.z)/dt-l.vz)*k;l.x=p.x;l.z=p.z;}
  const v=Math.hypot(l.vx,l.vz),off=(k:0|1)=>{const h=spot(k,STEP*.25),f=feet[k];return Math.hypot(h.x-f.x,h.z-f.z)/(.05+v*.12)+Math.abs(wrapAngle(p.yaw-f.yaw))/.35;};
  if(feet[0].t>=1&&feet[1].t>=1){const k:0|1=off(0)>=off(1)?0:1,f=feet[k];if(off(k)>1)Object.assign(f,{t:0,fx:f.x,fz:f.z,fyaw:f.yaw});}
  for(const k of [0,1] as const){const f=feet[k];if(f.t>=1)continue;f.t=Math.min(1,f.t+dt/STEP);const left=(1-f.t)*STEP,h=spot(k,left+STEP*.5),u=soft(f.t);f.x=f.fx+(h.x-f.fx)*u;f.z=f.fz+(h.z-f.fz)*u;f.yaw=f.fyaw+wrapAngle(p.yaw-f.fyaw)*u;}
 }
 private place(i:number,dt:number){
  const p=this.poses[i],look=this.looks[i],s=p.show>.02?look.size:0;for(const k of Object.keys(this.meshes) as Part[]){const f=this.fade[k],two=PAIRS.includes(k),at=two?i*2:i;if(f.array[at]!==p.show){f.array[at]=p.show;if(two)f.array[at+1]=p.show;f.needsUpdate=true;}}if(!s){for(const k of Object.keys(this.meshes) as Part[]){this.m.makeScale(0,0,0);if(PAIRS.includes(k)){this.meshes[k].setMatrixAt(i*2,this.m);this.meshes[k].setMatrixAt(i*2+1,this.m);}else this.meshes[k].setMatrixAt(i,this.m);}this.walk(i,dt);return;}
  this.walk(i,dt);const body=new T.Quaternion().setFromAxisAngle(UP,p.yaw),world=(v:T.Vector3)=>v.multiplyScalar(s).applyQuaternion(body).add(V(p.x,p.y,p.z));
  // Hips come down just as far as the longer leg needs, never so far that a boot leaves the ground.
  let drop=p.drop;const ankles=([0,1] as const).map(k=>{const f=this.feet[i][k],up=f.t<1?Math.sin(Math.PI*f.t)*.06:0;return V(f.x,p.y+ANKLE*s+up,f.z);}),hip=(k:0|1)=>world(V((k?1:-1)*.083,HIP-drop,-p.back));
  for(let n=0;n<14&&([0,1] as const).some(k=>hip(k).distanceTo(ankles[k])>(THIGH+SHIN)*s*.995);n++)drop+=.012;
  const pelvis=world(V(0,HIP-drop,-p.back)),turn=body.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(p.lean,0,p.roll))),size=V(s,s,s),torso=new T.Matrix4().compose(pelvis,turn,size).multiply(new T.Matrix4().makeTranslation(0,-HIP,0));
  this.meshes.torso.setMatrixAt(i,torso);const low=new T.Matrix4().compose(pelvis,body.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(p.lean*(p.drop>.25?.8:1)-Math.min(.9,Math.max(0,p.drop-.25)*1.1),0,p.roll))),size).multiply(new T.Matrix4().makeTranslation(0,-HIP,0));this.meshes.hips.setMatrixAt(i,low);
  const head=torso.clone().multiply(new T.Matrix4().compose(V(0,NECK,0),new T.Quaternion().setFromEuler(new T.Euler(p.nod-p.lean*.6,p.turn,-p.roll*.6,'YXZ')),this.one)).multiply(new T.Matrix4().makeTranslation(0,-NECK,0));
  this.meshes.head.setMatrixAt(i,head);this.meshes.hair.setMatrixAt(i,head);this.m.copy(head);if(!look.hat)this.m.makeScale(0,0,0);this.meshes.hat.setMatrixAt(i,this.m);this.m.copy(head);if(!look.long)this.m.makeScale(0,0,0);this.meshes.long.setMatrixAt(i,this.m);
  const fwd=V(0,0,1).applyQuaternion(body),out=V(1,0,0).applyQuaternion(body);
  for(const k of [0,1] as const){
   const side=k?1:-1,at=i*2+k,f=this.feet[i][k],h=hip(k),a=ankles[k],knee=joint(h,a,THIGH*s,SHIN*s,fwd.clone().addScaledVector(out,side*(p.drop>.25?.05:.18)).add(V(0,p.drop>.25?.7:.15,0)));
   this.knees[i][k].copy(knee);this.bone('thigh',at,h,knee,s);this.bone('shin',at,knee,a,s);this.m.compose(V(f.x,a.y-ANKLE*s,f.z),this.q.setFromAxisAngle(UP,f.yaw+side*.12),size);this.meshes.boot.setMatrixAt(at,this.m);
   const shoulder=V(side*.188,1.30,0).applyMatrix4(torso),goal=k?p.left:p.right,wrist=goal?goal.clone():V(side*.232,.855,.035).applyMatrix4(torso),elbow=joint(shoulder,wrist,UPPER*s,FORE*s,V(0,-.8,0).addScaledVector(fwd,-.45).addScaledVector(out,side*.5));
   this.bone('upper',at,shoulder,elbow,s);this.bone('fore',at,elbow,wrist,s);const way=wrist.clone().sub(elbow).normalize(),hand=wrist.clone().addScaledVector(way,.03*s);this.m.compose(hand,this.q.setFromUnitVectors(V(0,-1,0),way),size);this.meshes.hand.setMatrixAt(at,this.m);const arm=this.arms[i][k];arm.elbow.copy(elbow);arm.wrist.copy(wrist);arm.hand.copy(hand);
  }
 }
 dispose(){this.group.removeFromParent();for(const m of Object.values(this.meshes)){m.geometry.dispose();m.dispose();}for(const m of this.materials)m.dispose();}
}
/** Somebody enjoying the music, each in their own way: a bounce in the knees, and now and then a hand in the air. */
export function groove(p:GuestPose,i:number,time:number,much=1){
 const a=hash(i+300),b=hash(i+411),beat=time*TAU*1.03+a*.7,f={x:Math.sin(p.yaw),z:Math.cos(p.yaw)},l={x:Math.cos(p.yaw),z:-Math.sin(p.yaw)};
 p.drop=(.03+.022*Math.cos(beat*2))*much;p.roll=Math.sin(beat)*.045*much;p.lean=.03+.03*Math.sin(beat*2)*much;p.nod=.05+.06*Math.sin(beat*2)*much;p.back=0;p.turn=Math.sin(time*.3+a*9)*.18;
 const at=(side:number,out:number,up:number,on:number)=>V(p.x+l.x*side*out+f.x*on,p.y+up,p.z+l.z*side*out+f.z*on),pump=Math.sin(beat*2)*.045*much;
 p.right=b<.2||b>.86?at(-1,.26+.04*Math.sin(beat),1.66+pump,.12):b<.55?at(-1,.2,1.08+pump,.27):null;p.left=b>.86||b>.1&&b<.16?at(1,.26-.04*Math.sin(beat),1.68+pump,.12):b<.5?at(1,.2,1.06-pump,.27):null;
}
/** One hand up over their head and side to side. */
export function waveHand(p:GuestPose,side:1|-1,time:number,size=1){const a=Math.sin(time*TAU*1.15),l={x:Math.cos(p.yaw),z:-Math.sin(p.yaw)},o=side*.34+a*.17;return V(p.x+l.x*o+Math.sin(p.yaw)*.05,p.y+(1.72-Math.abs(a)*.03)*size,p.z+l.z*o+Math.cos(p.yaw)*.05);}

import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {wrists,type CrewActor} from '../barrier/section-carry';
import {STRIDE,walkPhase} from '../barrier/mojo-motion';
import {addBox} from '../forklift/forklift-rigs';
import {fuse,paintedMaterial} from '../plant/fuse';
import {PLANT_NATIVE_ASSETS,disposePlantTree,loadPlantArt} from '../plant/native-plant';
import {PlatformSounds} from '../plant/platform-sounds';
import {takeHold,type Hold} from '../hoists/truss-cast';
import {LookBack} from '../plant/look-back';
import {forearm} from '../plant/lamp-stand';
import {atLamp,type AtLamp,type Frame} from '../plant/ticket-cast';
import type {CrewSkin} from '../render/crew-skin';
import {AT_BOX,BASKET,DECK,type Carry} from './basket-crew';
import {BOOM,DOWN,knuckles,type BoomInput,type BoomPose} from './boom-motion';
/** The supplied boom lift with every joint working: wheels roll and steer, the
 * turntable swings, both arms fold on their pins, the boom slides out, and the
 * basket hangs level. Only the sliding sections and the lift rams are added. */
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),UP=V(0,1,0);
const smooth=(n:number)=>{n=Math.max(0,Math.min(1,n));return n*n*(3-2*n);};
/** The model's own angles between its pins, measured from straight ahead. */
const REST={low:Math.PI-Math.atan2(1.68,.75),high:Math.atan2(.98,2.3),tip:Math.atan2(-.47,1.465)} as const;
/** Where a person stands in the basket: at the control box, and at the work. GUESS: they ride in the basket. */
const DRIVER={x:.42,z:-.06},WORKER={x:0,z:.12},BOX=V(.63,1.03,.27),TIE=V(.15,.57,-.38);
/** Two levers on the supplied control box for real hands, as on the scissor lift; how fast somebody crosses the basket, and turns. */
const LEVERS=V(.63,1.07,.235),STICK={r:.013,low:1.005,long:.12} as const,PUSH=LEVERS.y-STICK.low,STROLL=.8,ROUND=3.6;
/** A rod from one point to another, both in the parent's frame. */
function stretch(m:T.Mesh,a:T.Vector3,b:T.Vector3){const d=b.clone().sub(a),l=d.length();m.position.copy(a).addScaledVector(d,.5);m.scale.set(1,l,1);m.quaternion.setFromUnitVectors(UP,d.divideScalar(l));}
/** A safety strap with some slack: off the back of the harness the way the back faces, then down to where it is clipped. */
const STRAP={r:.012,parts:10,out:.26};
export function strapWay(from:T.Vector3,out:T.Vector3,to:T.Vector3){const a=from.clone().addScaledVector(out,STRAP.out),b=to.clone().lerp(a,.3);b.y-=.08;b.z-=.05;return new T.CubicBezierCurve3(from,a,b,to);}
/** Lays a plain cylinder along it, ring by ring. */
function lay(m:T.Mesh,way:T.CubicBezierCurve3){
 const p=m.geometry.getAttribute('position') as T.BufferAttribute,n=m.geometry.getAttribute('normal') as T.BufferAttribute,around=p.count/(STRAP.parts+1),x=V(0,0,0),y=V(0,0,0);m.position.set(0,0,0);m.quaternion.identity();m.scale.set(1,1,1);
 for(let i=0;i<=STRAP.parts;i++){const u=i/STRAP.parts,c=way.getPoint(u),d=way.getTangent(u);x.set(d.y,-d.x,0);if(x.lengthSq()<1e-4)x.set(0,d.z,-d.y);x.normalize();y.crossVectors(d,x);for(let k=0;k<around;k++){const t=k/(around-1)*Math.PI*2,q=x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y,Math.sin(t)),j=i*around+k;n.setXYZ(j,q.x,q.y,q.z);p.setXYZ(j,c.x+q.x*STRAP.r,c.y+q.y*STRAP.r,c.z+q.z*STRAP.r);}}
 p.needsUpdate=n.needsUpdate=true;
}
/** Take the pieces that `inside` picks out of a mesh; a piece is every triangle that shares corners. */
function without(m:T.Mesh,inside:(b:T.Box3)=>boolean){
 const g=m.geometry as T.BufferGeometry,p=g.getAttribute('position'),n=g.index?.count??p.count,at=(i:number)=>g.index?g.index.getX(i):i,ids=new Map<string,number>(),id:number[]=[];
 for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e4)).join();if(!ids.has(k))ids.set(k,ids.size);id.push(ids.get(k)!);}
 const up=Array.from({length:ids.size},(_,i)=>i),top=(a:number)=>{while(up[a]!==a)a=up[a]=up[up[a]];return a;};for(let i=0;i<n;i+=3){const a=top(id[at(i)]);up[top(id[at(i+1)])]=a;up[top(id[at(i+2)])]=top(a);}
 const boxes=new Map<number,T.Box3>();for(let i=0;i<p.count;i++){const c=top(id[i]);if(!boxes.has(c))boxes.set(c,new T.Box3());boxes.get(c)!.expandByPoint(V(p.getX(i),p.getY(i),p.getZ(i)));}
 const drop=new Set([...boxes].filter(([,b])=>inside(b)).map(([c])=>c)),keep:number[]=[];for(let i=0;i<n;i+=3)if(!drop.has(top(id[at(i)])))keep.push(at(i),at(i+1),at(i+2));m.geometry=g.clone();m.geometry.setIndex(keep);return drop.size;
}
/** What a real person in the basket has to do with a lamp. */
export type LampWork={/** the part of it that tilts */tilt:T.Object3D;/** the way it points */yaw:number;/** it is off its hook and in their hands */carry:Carry|null;/** the loose plug, and the way the thumb lies along it */plug:{at:T.Vector3;thumb:T.Vector3;/** the way it goes, from hanging to home */way:readonly T.Vector3[]}|null};
export type Grip={at:T.Vector3;yaw:number;/** where a loose plug is, while it is in a hand */plug?:T.Vector3|null};
export class BoomRig{
 readonly root=new T.Group();/** what the person stands in */readonly basket=new T.Group();
 private turret=new T.Group();private lower=new T.Group();private upper=new T.Group();private jib=new T.Group();private wheels:T.Object3D[]=[];private slides:T.Mesh[]=[];private rams:{rod:T.Mesh;sleeve:T.Mesh;x:number}[]=[];private strap:T.Mesh;private joints:{m:T.Mesh;arm:T.Mesh;end:number}[]=[];private lead=0;private plug=V(0,0,0);
 private paint=paintedMaterial();private steel=new T.MeshStandardMaterial({color:0xc3ccd4,roughness:.34,metalness:.35});private web=new T.MeshStandardMaterial({color:0xff8a2b,roughness:.8});
 /** The approved 3D person in the basket, when the job has one, and the lamp they are at. */skin:CrewSkin|null=null;work3d:LampWork|null=null;private sticks:T.Mesh[]=[];private readonly stand={x:AT_BOX.x as number,z:AT_BOX.z as number,yaw:AT_BOX.yaw as number};private still=9;private rear=new LookBack();private was=V(0,0,0);private wasYaw=0;private at:AtLamp|null=null;private on=0;private over=0;private what='';private back:{mesh:T.SkinnedMesh;point:number}|null=null;
 private feet=V(DRIVER.x,0,DRIVER.z);private stride=0;private work=0;private grip=0;private sway=0;private noise=new PlatformSounds({forward:BOOM.forward,up:BOOM.up,down:DOWN});private swing:ReturnType<AudioEngine['startYardLoop']>|null=null;private slide:ReturnType<AudioEngine['startYardLoop']>|null=null;
 private constructor(private model:T.Group,readonly person:CrewActor){
  const find=(n:string)=>{const o=model.getObjectByName(n);if(!o)throw Error('Cherry picker part not found in the approved model: '+n);return o;};
  const turret=find('boom-turret'),lower=find('boom-lower'),upper=find('boom-upper'),jib=find('boom-jib'),basket=find('operator-basket'),body=turret.parent!;
  // Take the joints apart, each about its own pin.
  this.wheels=['boom-wheel--105--12','boom-wheel-105--12','boom-wheel--105-12','boom-wheel-105-12'].map(find);for(const o of [basket,jib,upper,lower,turret,...this.wheels]){o.removeFromParent();}
  const y=body.position.y;for(const w of this.wheels){w.position.y+=y;w.rotation.order='YXZ';this.root.add(w);fuse(w,this.paint);}
  const chassis=new T.Group();chassis.position.y=y;chassis.add(...body.children);this.root.add(chassis);fuse(chassis,this.paint);
  // The two fixed lift rams are redrawn as rams that move.
  let gone=0;turret.traverse(o=>{if(o instanceof T.Mesh)gone+=without(o,b=>b.max.y>2.5&&b.max.x-b.min.x<.2);});if(gone!==2)throw Error('Cherry picker lift rams not found in the approved model');
  this.turret.position.y=y;this.turret.add(turret);fuse(turret,this.paint);this.root.add(this.turret);
  const joint=(g:T.Group,part:T.Object3D,rest:number)=>{part.position.set(0,0,0);part.rotation.set(rest,0,0);const holder=new T.Group();holder.add(part);g.add(holder);fuse(holder,this.paint);this.turret.add(g);};
  // Each arm is laid out straight ahead, so its angle is simply how far it is raised.
  joint(this.lower,lower,REST.low);joint(this.upper,upper,REST.high);joint(this.jib,jib,REST.tip);
  basket.position.set(0,0,0);basket.rotation.y=Math.PI;const cage=new T.Group();cage.add(basket);addBox(cage,[.24,.16,.2],[0,.1,-BOOM.basket.hz-.06],'#555e66',{metal:.3});fuse(cage,this.paint);this.basket.add(cage);this.turret.add(this.basket);
  for(const [hx,hy] of [[.118,.142],[.09,.11]]){const m=new T.Mesh(new T.BoxGeometry(hx*2,hy*2,2.3),this.steel);m.castShadow=true;this.upper.add(m);this.slides.push(m);}
  const rod=(r:number,m:T.Material)=>{const o=new T.Mesh(new T.CylinderGeometry(r,r,1,12),m);o.castShadow=true;this.turret.add(o);return o;};for(const x of [-.25,.25])this.rams.push({x,rod:rod(.042,this.steel),sleeve:rod(.07,this.paintless)});
  // Arms held overhead show their ends, so this person gets round shoulders and elbows.
  for(const u of person.uppers)for(const r of [.058,.046]){const m=new T.Mesh(new T.SphereGeometry(r,12,8),u.material);m.castShadow=true;person.root.add(m);this.joints.push({m,arm:u,end:r>.05?-.5:.5});}
  this.strap=new T.Mesh(new T.CylinderGeometry(STRAP.r,STRAP.r,1,6),this.web);this.basket.add(this.strap,person.root);
  for(const m of [-1,1]){const s=new T.Mesh(new T.CapsuleGeometry(STICK.r,STICK.long,3,10).translate(0,STICK.long/2,0),this.paintless);s.position.set(LEVERS.x+m*.085,STICK.low,LEVERS.z);s.castShadow=true;this.sticks.push(s);this.basket.add(s);}
 }
 private paintless=new T.MeshStandardMaterial({color:0x39434d,roughness:.55,metalness:.3});
 static async create(person:CrewActor){return new BoomRig(await loadPlantArt(PLANT_NATIVE_ASSETS.cherry),person);}
 /** Where the basket is, and nothing else. */
 place(p:BoomPose,time:number){
  const k=knuckles(p.raise,p.reach);this.root.position.set(p.x,0,p.z);this.root.rotation.y=p.heading;this.turret.rotation.y=p.slew;
  this.basket.position.set(0,k.pin.y-this.turret.position.y+Math.sin(time*1.7)*.011*this.sway,k.pin.r);this.basket.rotation.y=p.turn;this.basket.translateZ(BOOM.mount);
 }
 /** `lamp` is where hands go in the world while there is work in them. */
 sync(dt:number,p:BoomPose,input:BoomInput,lamp:Grip|null,time:number,reduced:boolean){
  const r=this.root,y0=this.turret.position.y,k=knuckles(p.raise,p.reach);r.position.set(p.x,0,p.z);r.rotation.y=p.heading;this.turret.rotation.y=p.slew;
  const spin=p.roll/BOOM.wheel;this.wheels.forEach((w,i)=>w.rotation.set(spin,i<2?0:-p.steer,0,'YXZ'));
  this.lower.position.set(0,BOOM.pin.y-y0,BOOM.pin.r);this.lower.rotation.x=k.low-Math.PI;this.upper.position.set(0,k.elbow.y-y0,k.elbow.r);this.upper.rotation.x=-k.high;this.jib.position.set(0,k.end.y-y0,k.end.r);this.jib.rotation.x=-k.tip;
  this.slides[0].position.z=1.2+p.reach*.5;this.slides[1].position.z=1.25+p.reach;
  for(const m of this.rams){const a=V(m.x,1.32-y0,-.74),b=V(m.x,BOOM.pin.y+Math.sin(k.low)*1.05-y0,BOOM.pin.r-Math.cos(k.low)*1.05),d=b.clone().sub(a).normalize();stretch(m.rod,a,b);stretch(m.sleeve,a,a.clone().addScaledVector(d,.78));}
  // A long arm gives a little when it starts and stops. GUESS: how much.
  const out=Math.max(0,k.pin.r-2)/3.4,busy=Math.min(1,Math.abs(p.rise)+Math.abs(p.out)+Math.abs(p.slide)+Math.abs(p.round)*3);this.sway+=((reduced?0:out*(.3+busy))-this.sway)*Math.min(1,dt*3);
  this.place(p,time);
  this.sticks[0].rotation.set(0,0,Math.atan2(Math.max(-1,Math.min(1,input.steer||input.sway))*.02,PUSH));this.sticks[1].rotation.set(Math.atan2(Math.max(-1,Math.min(1,input.throttle||input.push||input.lift))*.02,PUSH),0,0);
  if(this.skin){this.real(this.skin,dt,p,input);return;}
  // The person walks between the controls and the work.
  const up=p.raise>.12;this.work+=((up?1:0)-this.work)*Math.min(1,dt*3);const w=smooth(this.work),x=DRIVER.x+(WORKER.x-DRIVER.x)*w,z=DRIVER.z+(WORKER.z-DRIVER.z)*w,go=Math.hypot(x-this.feet.x,z-this.feet.z);this.stride+=walkPhase(go);this.feet.set(x,.05,z);
  const a=this.person;a.root.position.copy(this.feet);this.grip+=((lamp?1:0)-this.grip)*Math.min(1,dt*5);const moving=go>dt*.08,levers=[V(BOX.x+.05,BOX.y,BOX.z+input.throttle*.02),V(BOX.x-.09+input.steer*-.02,BOX.y,BOX.z)];
  let hands=levers,yaw=.12*(1-w),reach=1;const far=V(.36,1.08,.4);
  if(up){hands=[levers[0].lerp(far,w),levers[1].lerp(V(-.1,1.08,.4),w)];}
  if(this.grip>.02&&lamp){r.updateMatrixWorld(true);const c=this.basket.worldToLocal(lamp.at.clone()),turn=Math.atan2(Math.sin(lamp.yaw-p.heading-p.slew-p.turn),Math.cos(lamp.yaw-p.heading-p.slew-p.turn)),side=V(Math.cos(turn),0,-Math.sin(turn)).multiplyScalar(.15),g=smooth(this.grip);hands=[hands[0].lerp(c.clone().add(side),g),hands[1].lerp(c.clone().sub(side),g)];yaw=turn*.5;
   if(lamp.plug)this.plug.copy(this.basket.worldToLocal(lamp.plug.clone()));if(this.lead>.01){const i=hands[0].distanceTo(this.plug)<hands[1].distanceTo(this.plug)?0:1;hands[i]=hands[i].clone().lerp(this.plug,smooth(this.lead)*g);}}
  this.lead+=((lamp?.plug?1:0)-this.lead)*Math.min(1,dt*7);
  a.root.rotation.y+=(yaw-a.root.rotation.y)*Math.min(1,dt*6);reach=smooth(reach);a.pose(this.stride,moving,0,reach,.95,{gait:{x:0,z:STRIDE*.4},hands:wrists(a,hands)});
  for(const j of this.joints)j.m.position.set(0,j.end*j.arm.scale.y,0).applyQuaternion(j.arm.quaternion).add(j.arm.position);
  stretch(this.strap,V(this.feet.x,1.02,this.feet.z-.13),TIE);
 }
 /** Both hands have had hold of what they are working on for a moment. Always so for the plain figure. */
 get ready(){return !this.skin||!!this.at&&this.on>.3;}
 /** The basket, as somebody stood in it sees it. */
 frame():Frame{this.root.updateMatrixWorld(true);const o=this.basket.getWorldPosition(V(0,0,0)),f=V(0,0,1).transformDirection(this.basket.matrixWorld);return {x:o.x,z:o.z,heading:Math.atan2(f.x,f.z),floor:o.y+DECK};}
 /** At the control box, or over at the lamp. They walk between the two, and a hand only takes hold once the feet are there. */
 private real(s:CrewSkin,dt:number,p:BoomPose,input:BoomInput){
  /* rule 75: they look back over the right shoulder in reverse, down on the wheels and not at a lamp */this.rear.step(dt,p.speed,input.throttle,!this.work3d&&p.raise<.02);
  for(const j of this.joints)j.m.visible=false;
  const a=this.person,w=this.work3d,b=this.frame(),f=this.stand,cage=this.basket.matrixWorld;const had=this.at;this.at=w?atLamp(w.tilt,b,w.yaw,this.at,BASKET,w.carry?.stand??null,w.plug?.way):null;const to=this.at??{...AT_BOX,yaw:AT_BOX.yaw+this.rear.yaw,lean:.04};
  // Behind the control box, not through it.
  const round=!w?.carry&&Math.max(f.x,to.x)>.3&&Math.max(f.z,to.z)>.03&&Math.abs(to.x-f.x)>.03,via=round?f.z>.03?{x:f.x,z:AT_BOX.z}:{x:to.x,z:Math.min(to.z,0)}:to,dx=via.x-f.x,dz=via.z-f.z,far=Math.hypot(dx,dz),go=Math.min(far,dt*STROLL),near=!round&&far-go<.03||/* hands stay on a lamp that is off its hook, whatever the feet are doing, and on one that turns while they only shift a foot or two with it */this.what==='lamp'&&this.on>.3&&(!!w?.carry||!!w&&!w.plug&&!round&&far<.3&&had?.hold===this.at!.hold);if(far>1e-6){f.x+=dx/far*go;f.z+=dz/far*go;}
  const by=Math.atan2(Math.sin(to.yaw-f.yaw),Math.cos(to.yaw-f.yaw)),turn=Math.max(-dt*ROUND,Math.min(dt*ROUND,by));f.yaw+=turn;this.stride+=walkPhase(go);
  // A real body plants its own feet in the world, so it stands beside the machine in the scene and is carried from here.
  if(this.root.parent&&a.root.parent!==this.root.parent)this.root.parent.add(a.root);const own=go>dt*.08||Math.abs(turn)>dt*.3;this.still=own?0:this.still+dt;
  const spin=Math.abs(Math.atan2(Math.sin(b.heading-this.wasYaw),Math.cos(b.heading-this.wasYaw)));s.riding=this.still>.6||Math.abs(p.speed)>.02||spin>dt*.05;if(!s.riding)s.carried(b.x-this.was.x,b.z-this.was.z);this.was.set(b.x,0,b.z);this.wasYaw=b.heading;
  a.root.position.set(f.x,DECK,f.z).applyMatrix4(cage);a.root.rotation.y=b.heading+f.yaw;s.watch=this.rear.from(a.root.position,a.root.rotation.y);a.root.updateWorldMatrix(true,false);
  const lever=(i:0|1):Hold=>{const k=this.sticks[i],along=V(0,1,0).applyEuler(k.rotation);return {pose:'Grip_Handle',hold:'lever',at:k.position.clone().addScaledVector(along,PUSH).applyMatrix4(cage),thumb:along.transformDirection(cage),from:V(0,.15,-1).transformDirection(cage)};};
  let holds:[Hold,Hold]|null=null;if(near&&(!this.at||this.at.ok)){holds=this.at?this.at.holds:[lever(0),lever(1)];
   // The plug hangs to the left of the lamp, so it is the left hand's.
   if(w?.plug){const {from,elbow}=forearm(a.root,this.at!.lean,1,w.plug.at),d=from.dot(w.plug.thumb);/* a fist lies a little across it where the wrist would bend too far */holds=[holds[0],{pose:'Grip_Pin',at:w.plug.at,thumb:w.plug.thumb.clone().addScaledVector(from,-Math.sign(d)*Math.max(.35*Math.abs(d),Math.abs(d)-.55)).normalize(),from,elbow}];}}
  takeHold(s,holds,dt);const what=!this.at?'':w?.plug?'plug':'lamp';this.on=holds&&what===this.what?this.on+dt:0;this.what=what;
  a.pose(this.stride,go>dt*.08,w?.carry?.crouch??0,holds?1:0,1,{gait:{x:0,z:STRIDE*.4},lean:this.over+=Math.max(-dt*.5,Math.min(dt*.5,to.lean-this.over)),...holds?{hands:(['R','L'] as const).map(k=>{const h=s.grips[k];return h.at.clone().addScaledVector(h.fingers??V(0,0,0),-.11);})}:{}});
 }
 /** Just in front of a real person's face, looking this way: nobody looks out through their own hat. */
 eyes(way:number){const h=this.skin?.root.getObjectByName('head');return h?h.getWorldPosition(V(0,0,0)).add(V(Math.sin(way)*.22,.08,Math.cos(way)*.22)):null;}
 private slack=false;/** the way it hangs now, as the basket sees it */strapAt:T.CubicBezierCurve3|null=null;
 /** Once the body is drawn: the strap runs from the back of their harness to the basket. */
 tie(){
  const s=this.skin;if(!s)return;if(!this.back){const q=V(0,0,0);let best=9;s.root.updateWorldMatrix(true,true);s.root.traverse(o=>{if(!(o instanceof T.SkinnedMesh)||/_Far|_Kit/.test(o.name)||/_Far/.test(o.parent?.name??''))return;const at=o.geometry.getAttribute('position');for(let i=0;i<at.count;i++){q.fromBufferAttribute(at,i);if(q.z>-.04||Math.abs(q.x)>.04)continue;const d=Math.abs(q.y-1.2)+Math.abs(q.x);if(d<best){best=d;this.back={mesh:o,point:i};}}});}
  if(!this.back)return;const {mesh,point}=this.back,at=mesh.getVertexPosition(point,V(0,0,0)),out=V(0,0,0).fromBufferAttribute(mesh.geometry.getAttribute('position'),point).addScaledVector(V(0,0,0).fromBufferAttribute(mesh.geometry.getAttribute('normal'),point),.05);mesh.applyBoneTransform(point,out);
  const from=this.basket.worldToLocal(mesh.localToWorld(at));this.basket.worldToLocal(mesh.localToWorld(out)).sub(from).normalize();
  if(!this.slack){this.slack=true;this.strap.geometry.dispose();this.strap.geometry=new T.CylinderGeometry(STRAP.r,STRAP.r,1,6,STRAP.parts,true);this.strap.frustumCulled=false;}
  lay(this.strap,this.strapAt=strapWay(from,out,TIE));
 }
 sound(audio:AudioEngine,dt:number,p:BoomPose){
  this.noise.sync(audio,dt,{speed:p.speed,rise:p.rise,floor:p.raise?9:DOWN});
  const s=Math.abs(p.round)/BOOM.spin,o=Math.max(Math.abs(p.slide)/BOOM.slideRate,Math.abs(p.out)/BOOM.level);
  if(s>.08&&!this.swing)this.swing=audio.startYardLoop('machine.crane_slew',{volume:.3,rate:.9,fadeIn:.08});else if(s<=.04&&this.swing){this.swing.stop(.18);this.swing=null;}this.swing?.setRate(.78+Math.min(1,s)*.3);
  if(o>.1&&!this.slide)this.slide=audio.startYardLoop('machine.boom_extend',{volume:.32,rate:1,fadeIn:.08});else if(o<=.05&&this.slide){this.slide.stop(.18);this.slide=null;}this.slide?.setRate(.82+Math.min(1,o)*.25);
 }
 quiet(){this.noise.quiet();for(const l of [this.swing,this.slide])l?.stop(.15);this.swing=this.slide=null;}
 dispose(){this.quiet();this.person.root.removeFromParent();disposePlantTree(this.root);disposePlantTree(this.model);}
}

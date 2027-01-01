import * as T from 'three';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import type {AudioEngine} from '../game/audio';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewSkinId} from '../render/crew-skin';
import {CrewWalk,wrists,type CrewActor} from '../barrier/section-carry';
import {dressSurface} from '../barrier/working-site-visuals';
import {addBox} from '../forklift/forklift-rigs';
import {LITTER_KINDS,type LitterKind} from '../living-festival/litter';
import {litterShapes} from '../living-festival/life-models';
import {fuse,paintedMaterial} from '../plant/fuse';
import {compactPlantProp,disposePlantTree,loadPlantArt} from '../plant/native-plant';
import {buildDrumsheds} from '../truss/drumsheds-art';
import {blueprintKitAsset} from '../truss/kit-bench';
import {roomSurfaceMaterial} from '../truss/room-environment-art';
import {BIN_OUT,BROOM_HOME,CHAIR,CURTAIN,FIXTURES,HALL,HEAP,STAGE,SWITCH,bayOf,crewOf,setSpotsOf,spotsOf,type Point,type Pose} from './chair-plan';
import {Hold,offTube} from './chair-grip';
import {BROOM,CART_IDS,MOVER,ahead,cartOf,gap,turned,type Cart,type Chair,type ChairJob} from './chair-job';
/** The hall for Chair Clear-up, drawn from the job's own plain object. One new
 * model, the chair; everything else is approved kit. Chairs are one instanced
 * draw however many there are, and each one glides from place to place, so
 * nothing jumps when it is lifted, stacked, wheeled or dropped. */
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),ease=(n:number)=>{n=clamp(n,0,1);return n*n*(3-2*n);},lerp=(a:number,b:number,u:number)=>a+(b-a)*u,UP=V(0,1,0),AXIS_X=V(1,0,0),PI=Math.PI;
const kit=(id:string)=>blueprintKitAsset('models/'+id+'.glb'),band=(id:string)=>PUBLIC_BASE_URL+'assets/festival-kit/models/'+id+'.glb';
const URLS={chair:band('seating-stacking-chair'),mover:band('seating-chair-stack-mover'),bin:PUBLIC_BASE_URL+'assets/cleaning-kit/models/cleaning-wheelie-bin.glb',drape:kit('pipe-drape-black'),sub:band('festival-subwoofer'),case:kit('foh-sound-desk-case'),fire:kit('site-fire-point'),exit:kit('site-exit-sign')} as const;
type ArtId=keyof typeof URLS;export type ChairArt=Record<ArtId,T.Group>&{litter:Awaited<ReturnType<typeof litterShapes>>};
export async function loadChairArt():Promise<ChairArt>{const ids=Object.keys(URLS) as ArtId[],[litter,...all]=await Promise.all([litterShapes(),...ids.map(id=>loadPlantArt(URLS[id]))]);return {...Object.fromEntries(ids.map((id,i)=>[id,all[i]])),litter} as ChairArt;}
/** How high a chair is carried, and how far in front. */
export const CARRY={y:.5,z:.52} as const;
/** Three banks of lights, front to back, that go off one after another. */
const TUBES=12;
/** Who is on it, nobody twice: the player and two mates on the chairs, the three cleaners, and whoever comes in for the last look. */
export const WHO={chairs:['colin','jake','maya'],cleaners:['rosa','terry','lee'],last:'sam'} as const satisfies {chairs:readonly CrewSkinId[];cleaners:readonly CrewSkinId[];last:CrewSkinId};
type Look={key:string;from:T.Vector3;turn:T.Quaternion;at:T.Vector3;q:T.Quaternion;u:number;time:number;arc:number};
type Fly={kind:LitterKind;from:T.Vector3;t:number;/** on its way to the floor, not the sack */id?:number;to?:T.Vector3};
export class ChairHall{
 readonly root=new T.Group();/** The two crews, player first in each: the ones on the chairs, then the cleaners. */private teams:Record<'chairs'|'cleaners',CrewActor[]>;private on:'chairs'|'cleaners'='chairs';
 get player(){return this.teams[this.on][0];}private get mates(){return this.teams[this.on].slice(1);}
 private sun=new T.DirectionalLight(0xfff1da,1);private hemi=new T.HemisphereLight(0xe8eefa,0x6b665d,1);private sky=new T.Color();private tubes:T.InstancedMesh;private tubeMat=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});
 private chairs:T.InstancedMesh;private looks:Look[]=[];private bits=new Map<LitterKind,T.InstancedMesh>();private flies:Fly[]=[];private near=new T.Group();private skin=paintedMaterial(.78,0);
 private movers=[0,1,2].map(()=>({at:new T.Group(),tip:new T.Group(),wheels:[] as T.Object3D[],/** ground each wheel has covered */run:[0,0],was:{x:0,z:0,yaw:0}}));private bin=new T.Group();private binTilt=new T.Group();private broom=new T.Group();private broomHead=new T.Group();private broomPole:T.Mesh;private sack:T.Mesh;private slide=new T.Group();private pulled=0;
 private spots=new T.Group();private sets=new T.Group();private rows=new T.Group();private heap=new T.Group();private out=new T.Group();private bay=new T.Group();private dock:T.Group;private dockMat=new T.MeshBasicMaterial({color:0xffce49,toneMapped:false,transparent:true,opacity:.9});
 private ring:T.Mesh;private frame=new T.Group();private frameMat=new T.MeshBasicMaterial({color:0xffce49,toneMapped:false,transparent:true,opacity:.95,depthTest:false});private pips:T.InstancedMesh;private pipMat=new T.MeshBasicMaterial({color:0xffce49,toneMapped:false});private lamp:T.Mesh;
 readonly faces:CrewCast;/** in for the last look */readonly safety=makeMojoCrew('performer',1);private gone=false;
 private crews=[makeMojoCrew('crew',2),makeMojoCrew('steward',1),makeMojoCrew('effects',2),makeMojoCrew('effects',1)];private gait=new CrewWalk();private work=0;private bank=[1,1,1];private made:{dispose():void}[]=[];
 constructor(private scene:T.Scene,private art:ChairArt,audio:AudioEngine,/** somebody has just come through */private arrived:(who:T.Object3D)=>void){
  this.faces=new CrewCast(audio);
  scene.add(this.root,this.hemi,this.sun,this.sun.target);scene.background=this.sky;
  this.sun.castShadow=true;Object.assign(this.sun.shadow.camera,{left:-7,right:7,top:8,bottom:-8,near:1,far:24});this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.normalBias=.025;
  // ---- the room. Walls are one-sided, so the camera may stand back through one.
  const {x0,x1,z0,z1,h}=HALL,w=x1-x0,d=z1-z0,fixed=new T.Group(),plane=(pw:number,ph:number,floor:boolean,tint:number)=>{const mat=roomSurfaceMaterial(floor?'theatre':'inkwells',floor,pw,ph) as T.MeshStandardMaterial;mat.color.set(tint);const m=new T.Mesh(new T.PlaneGeometry(pw,ph),mat);m.receiveShadow=true;this.root.add(m);return m;};
  const floor=plane(w,d,true,0xffffff);floor.rotation.x=-PI/2;(floor.material as T.MeshStandardMaterial).roughness=.5;
  // With the camera back through the door wall, the ground outside it goes on under the player's thumbs.
  const apron=plane(w+16,9,true,0x4d4640);apron.rotation.x=-PI/2;apron.position.set(0,-.01,z1+4.5);
  for(const [x,z,yaw,len] of [[x0,0,PI/2,d],[x1,0,-PI/2,d],[0,z0,0,w],[0,z1,PI,w]] as const){const m=plane(len,h,false,0xf0e8da);m.position.set(x,h/2,z);m.rotation.y=yaw;}
  const roof=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({color:0x23282e,roughness:.95}));roof.rotation.x=PI/2;roof.position.y=h;this.root.add(roof);
  for(const s of [1,-1]){const g=buildDrumsheds('drumsheds-y',w,d,h);g.position.set(s*x0,0,z0);g.scale.x=s;this.root.add(g);}
  // ---- stage, speakers, cases and signs, each where the plan says it is solid
  const sd=STAGE.z1-z0,sz=(STAGE.z1+z0)/2,deck=new T.Mesh(new T.BoxGeometry(STAGE.x*2,.1,sd),new T.MeshStandardMaterial({color:0x30343a,roughness:.8}));deck.position.set(0,STAGE.y-.05,sz);deck.receiveShadow=deck.castShadow=true;dressSurface(deck,'deck',6,3);(deck.material as T.MeshStandardMaterial).color.set(0xa8aeb6);this.root.add(deck);
  addBox(fixed,[STAGE.x*2-.08,STAGE.y-.1,sd-.06],[0,(STAGE.y-.1)/2,sz-.03],'#15191e',{rough:.95});addBox(fixed,[STAGE.x*2,.03,.05],[0,STAGE.y+.004,STAGE.z1-.04],'#e9edf2');
  const put=(id:ArtId,x:number,y:number,z:number,yaw=0,s:readonly [number,number,number]=[1,1,1])=>{const g=art[id].clone(true),b=new T.Box3().setFromObject(g),c=b.getCenter(V(0,0,0)),o=new T.Group();g.position.set(-c.x,-b.min.y,-c.z);o.add(g);o.position.set(x,y,z);o.rotation.y=yaw;o.scale.set(...s);return o;};
  for(let i=0;i<6;i++)fixed.add(put('drape',-5+i*2,STAGE.y,z0+.16,0,[1.02,1.75,1.5]));
  for(const f of FIXTURES){if(f.kind==='sub'){fixed.add(put('sub',f.x,0,f.z),put('sub',f.x,.81,f.z));}else if(f.kind==='case'||f.kind==='trunk')fixed.add(put('case',f.x,0,f.z),put('case',f.x,.472,f.z));else (f.z>8?this.near:fixed).add(put(f.kind,f.x,0,f.z,f.kind==='fire'?PI/2:PI));}
  // ---- the black curtain, on its rail, with the part that slides
  const c=CURTAIN,tall=2.55/1.98,cloth=(to:T.Object3D,x:number,z:number,len:number,yaw:number)=>to.add(put('drape',x,.02,z,yaw,[len/1.996,tall,1.5]));
  for(const [a,b] of [[c.z0,c.open0],[c.open1,c.z1]] as const)for(let i=0;i<2;i++)cloth(fixed,c.x,a+(b-a)*(i+.5)/2,(b-a)/2,PI/2);for(const z of [c.z0,c.z1])cloth(fixed,(x0+c.x)/2,z,c.x-x0,0);
  const cut=(c.open1-c.open0);cloth(this.slide,0,cut/2,cut,PI/2);compactPlantProp(this.slide,false);this.slide.position.set(c.x+.03,0,c.open0);this.root.add(this.slide);
  addBox(fixed,[.045,.045,c.z1-c.z0],[c.x,2.6,(c.z0+c.z1)/2],'#b9c0c8',{metal:.8,rough:.3});for(const z of [c.z0,c.open0,c.open1,c.z1])addBox(fixed,[.05,2.6,.05],[c.x-.05,1.3,z],'#aab2bb',{metal:.8,rough:.3});
  // ---- the wall by the door: only drawn when it is not between the player and the camera
  addBox(this.near,[3.3,3.4,.08],[BIN_OUT.x-.1,1.7,z1-.05],'#5c6771',{metal:.45});for(let y=.3;y<3.3;y+=.33)addBox(this.near,[3.2,.03,.05],[BIN_OUT.x-.1,y,z1-.11],'#3d464e');addBox(this.near,[.24,.34,.07],[SWITCH.x,1.3,z1-.04],'#e8ebee',{rough:.5});for(let i=0;i<3;i++)addBox(this.near,[.04,.1,.03],[SWITCH.x-.06+i*.06,1.3,z1-.085],'#2b3138');
  this.lamp=new T.Mesh(new T.CircleGeometry(.03,16),new T.MeshBasicMaterial({color:0x58e07f,toneMapped:false}));this.lamp.position.set(SWITCH.x,1.42,z1-.08);this.lamp.rotation.y=PI;this.near.add(this.lamp);
  this.root.add(fixed,this.near);compactPlantProp(fixed,true);fixed.traverse(o=>{if(o instanceof T.Mesh)o.receiveShadow=o.castShadow=true;});
  this.tubes=new T.InstancedMesh(new T.BoxGeometry(.18,.05,1.7),this.tubeMat,TUBES);const mm=new T.Matrix4();for(let i=0;i<TUBES;i++){mm.makeTranslation(-5.4+(i%3)*5.4,h-.7,-6.6+Math.floor(i/3)*4.4);this.tubes.setMatrixAt(i,mm);this.tubes.setColorAt(i,new T.Color(1,1,1));}this.root.add(this.tubes);
  // ---- things that move
  let shape:T.Mesh|null=null;art.chair.updateMatrixWorld(true);art.chair.traverse(o=>{if(o instanceof T.Mesh)shape=o;});if(!shape)throw Error('The stacking chair model has changed');const m0=shape as T.Mesh,geo=m0.geometry.clone().applyMatrix4(m0.matrixWorld);this.made.push(geo);
  this.chairs=new T.InstancedMesh(geo,m0.material as T.Material,60);this.chairs.castShadow=this.chairs.receiveShadow=true;this.chairs.frustumCulled=false;this.chairs.instanceMatrix.setUsage(T.DynamicDrawUsage);this.root.add(this.chairs);
  for(const k of LITTER_KINDS){const i=new T.InstancedMesh(art.litter.shapes[k],art.litter.material,24);i.frustumCulled=false;i.castShadow=false;i.receiveShadow=true;i.count=0;i.instanceMatrix.setUsage(T.DynamicDrawUsage);this.bits.set(k,i);this.root.add(i);}
  // Each mover turns about its own axle as it is tipped.
  for(const m of this.movers){const frame=art.mover.clone(true);frame.position.set(0,-MOVER.axle.y,-MOVER.axle.z);m.wheels=['wheel-left','wheel-right'].map(n=>frame.getObjectByName(n)!);if(m.wheels.some(w=>!w))throw Error('The stack mover model has changed');m.tip.add(frame);this.wear(m.tip);m.tip.position.set(0,MOVER.axle.y,MOVER.axle.z);m.at.add(m.tip);this.root.add(m.at);}
  const wb=art.bin.clone(true);this.binTilt.add(wb);compactPlantProp(this.binTilt,false);this.wear(this.binTilt);for(const m of this.binTilt.children)m.position.set(0,-.1,.28);this.binTilt.position.set(0,.1,-.28);this.bin.add(this.binTilt);this.root.add(this.bin);
  const wood=new T.MeshStandardMaterial({color:0xc8a475,roughness:.8});this.broomPole=new T.Mesh(new T.CylinderGeometry(.016,.018,1,10),wood);addBox(this.broomHead,[BROOM*2-.1,.05,.1],[0,.115,0],'#d8a32c');addBox(this.broomHead,[BROOM*2-.14,.1,.12],[0,.05,0],'#4b3a2a',{rough:1});this.broom.add(this.broomPole,this.broomHead);this.wear(this.broom);this.root.add(this.broom);
  const bag=new T.SphereGeometry(.19,16,12),q=bag.attributes.position;for(let i=0;i<q.count;i++){const y=q.getY(i),a=Math.atan2(q.getZ(i),q.getX(i)),k=y>.07?Math.max(.12,1-(y-.07)*6.4):1+.07*Math.sin(a*5+y*20);q.setXYZ(i,q.getX(i)*k,y*1.4-.24,q.getZ(i)*k*.85);}bag.computeVertexNormals();this.sack=new T.Mesh(bag,new T.MeshStandardMaterial({color:0x15181c,roughness:.36,metalness:.08}));this.sack.castShadow=true;this.root.add(this.sack);
  // ---- tape and markers
  this.tape(this.heap,HEAP.x,HEAP.z,HEAP.half*2+.1,HEAP.half*2+.1,0,'#f4f6f8');this.tape(this.out,BIN_OUT.x,BIN_OUT.z,.95,1.15,0,'#ffce49');
  this.dock=new T.Group();for(const [x,z,w2,d2] of [[0,-.26,.74,.06],[0,.86,.74,.06],[-.37,.3,.06,1.18],[.37,.3,.06,1.18]] as const){const m=new T.Mesh(new T.BoxGeometry(w2,.012,d2),this.dockMat);m.position.set(x,.014,z);this.dock.add(m);}const tip=new T.Mesh(new T.ConeGeometry(.2,.34,3),this.dockMat);tip.rotation.set(PI/2,0,0);tip.scale.z=.05;tip.position.set(0,.014,.05);this.dock.add(tip);compactPlantProp(this.dock,true);
  this.ring=new T.Mesh(new T.RingGeometry(.43,.5,40),new T.MeshBasicMaterial({color:0xffce49,toneMapped:false,transparent:true,opacity:.95,depthWrite:false}));this.ring.rotation.x=-PI/2;this.ring.renderOrder=3;
  for(const [x,z,w2,d2] of [[0,-.32,.66,.022],[0,.32,.66,.022],[-.32,0,.022,.66],[.32,0,.022,.66]] as const){const m=new T.Mesh(new T.BoxGeometry(w2,.012,d2),this.frameMat);m.position.set(x,0,z);this.frame.add(m);}compactPlantProp(this.frame,true);for(const m of this.frame.children)m.renderOrder=7;
  this.pips=new T.InstancedMesh(new T.ConeGeometry(.055,.13,4),this.pipMat,14);this.pips.frustumCulled=false;this.pips.instanceMatrix.setUsage(T.DynamicDrawUsage);
  this.root.add(this.spots,this.sets,this.rows,this.heap,this.out,this.bay,this.dock,this.ring,this.frame,this.pips);
  // ---- people. Everything above the hips is one draw each.
  const all=(...n:number[])=>n.flatMap(i=>this.crews[i].actors);this.teams={chairs:all(0,1),cleaners:all(2,3)};
  // The cleaners wear green over the same dark trousers, with no hard hat colour of their own.
  for(const a of this.teams.cleaners)a.root.traverse(o=>{if(!(o instanceof T.Mesh))return;const c=(o.material as T.MeshStandardMaterial).color;if(c.getHex()===0x2d333c)c.set(0x2c8a5b);else if(c.getHex()===0xf4f3eb||c.getHex()===0xe2c13b)c.set(0x1f5f41);});
  for(const a of [...this.teams.chairs,...this.teams.cleaners]){fuse(a.root.children[0],this.skin);this.root.add(a.root);}this.root.add(this.safety.actors[0].root);this.safety.actors[0].root.visible=false;this.house(1);
 }
 private wear(g:T.Object3D){g.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});}
 private tape(g:T.Group,x:number,z:number,w:number,d:number,yaw:number,color:string){const o=new T.Group();o.position.set(x,0,z);o.rotation.y=yaw;for(const [bx,bz,bw,bd] of [[0,-d/2,w,.05],[0,d/2,w,.05],[-w/2,0,.05,d],[w/2,0,.05,d]] as const)addBox(o,[bw,.008,bd],[bx,.008,bz],color).castShadow=false;g.add(o);}
 private asked=new Map<CrewSkinId,Promise<void>>();
 /** The finished people, one after another: the player first, then whoever is with them, then the ones who come after. Until theirs is here they are the plain figure. */
 private async cast(mates:number){
  const all:(readonly [CrewActor,CrewSkinId])[]=[...WHO.chairs.slice(0,1+mates).map((w,i)=>[this.teams.chairs[i],w] as const),...WHO.cleaners.slice(0,1+mates).map((w,i)=>[this.teams.cleaners[i],w] as const),[this.safety.actors[0],WHO.last]];
  for(const [a,w] of all){if(this.gone)return;if(!this.asked.has(w))this.asked.set(w,loadCrewSkin(w).then(m=>{if(this.gone||!m)return;this.faces.add(w,a,m,7+w.length*13);/* the plain one is a single piece here, so it goes as one */if(w!==WHO.last)a.root.children[0].visible=false;this.arrived(a.root);}));await this.asked.get(w);}
 }
 /** Paint this shift's floor and stand everybody and everything where the job has it. */
 lay(j:ChairJob){
  for(const g of [this.spots,this.sets,this.rows,this.bay])for(const c of [...g.children]){c.removeFromParent();disposePlantTree(c);}
  const s=j.shift;for(const [g,list,color] of [[this.spots,spotsOf(s,j.o),'#ffce49'],[this.sets,setSpotsOf(s,j.o),'#ffce49'],[this.bay,bayOf(s,j.o),'#5fd08a']] as const){const inner=new T.Group();for(const p of list)this.tape(inner,p.x,p.z,.72,.86,p.yaw,color);if(list.length){compactPlantProp(inner,true);for(const m of inner.children)m.receiveShadow=true;g.add(inner);}}
  if(s.rows.length){const inner=new T.Group();for(const p of s.rows)for(const sx of [-1,1]){addBox(inner,[.12,.008,.03],[p.x+sx*.24,.008,p.z+.3],'#ffffff');addBox(inner,[.03,.008,.12],[p.x+sx*.3,.008,p.z+.24],'#ffffff');}compactPlantProp(inner,true);this.rows.add(inner);}
  this.looks=[];this.flies=[];this.pulled=j.h.open?1:0;this.bank=[1,1,1];this.chairs.count=s.total;void this.cast(s.crew);
 }
 // ---- chairs
 private carry(p:Pose,n:number,out:{at:T.Vector3;q:T.Quaternion},lift=0,round=0){const o=ahead(p,Math.sin(round)*n*CHAIR.on,CARRY.z+Math.cos(round)*n*CHAIR.on);out.at.set(o.x,CARRY.y+n*CHAIR.up+lift,o.z);out.q.setFromAxisAngle(UP,p.yaw+round);}
 /** How far each person has turned the chair round in their hands: they carry it with its back to them, and turn it
  * on the way in to a stack that faces them, so it only has to be lowered. */
 private round=[0,0,0];
 private turnRound(dt:number,j:ChairJob){const h=j.h,to=j.places().map(s=>j.poseOf(s));[h.me,...h.crew].forEach((p,i)=>{
  const full=i?h.crew[i-1].hand>0:j.hands.length>0,aim=i?null:j.aimPose(),near=aim??(h.stage==='rows'?null:to.filter(t=>gap(t,p)<2.3).sort((a,b)=>gap(a,p)-gap(b,p))[0]);let want=0;
  if(full&&near){const q=turned(Math.atan2(p.x-near.x,p.z-near.z)-near.yaw);want=Math.abs(q)<(this.round[i]>PI/2?1.75:1.4)?PI:0;}
  this.round[i]=full?this.round[i]+clamp(want-this.round[i],-dt*5.5,dt*5.5):0;});}
 /** How far over mover `i` is drawn, with the give of the load on it. */
 private tilt(j:ChairJob,i:number){const r=j.rigs[i];return r.cart.tilt+(r.cart.tilt>.2?clamp(r.sway.z,-.12,.12)*.6:0);}
 /** A point on a tipped mover, in the hall. `at` is measured on it standing up. */
 private onMover(c:Cart,tilt:number,at:T.Vector3){return at.sub(this.axle).applyAxisAngle(AXIS_X,-tilt).add(this.axle).applyAxisAngle(UP,c.yaw).add(V(c.x,0,c.z));}
 private axle=V(0,MOVER.axle.y,MOVER.axle.z);
 private onHandle(j:ChairJob,i:number,a:CrewActor){const r=j.rigs[i],t=this.tilt(j,i),h=MOVER.handle;return wrists(a,[-1,1].map(s=>this.onMover(r.cart,t,V(s*h.x,h.y,h.z))));}
 private place(j:ChairJob,c:Chair,out:{at:T.Vector3;q:T.Quaternion},time:number):string{
  const h=j.h;
  if(c.at==='you'){
   const i=j.hands.indexOf(c),a=j.aim,p=j.aimPose();if(!a||!p||i<0){this.carry(h.me,Math.max(0,i),out,Math.sin(time*9)*.006,this.round[0]);return 'you'+i;}
   const o=j.off(),n=a.kind==='stack'?j.stackAt(a.to)?.items.length??0:0,hang=.17*(1-Math.max(0,a.drop)),lean=n?this.top(j,a.to):{x:0,z:0},k=a.kind==='row'?j.hands.length-1-i:0;
   if(k){this.carry(h.me,0,out,0,this.round[0]);return 'you-under';}
   out.at.set(p.x+lean.x+o.x+Math.sin(p.yaw)*(n+i)*CHAIR.on,(n+(a.kind==='row'?0:i))*CHAIR.up+hang,p.z+lean.z+o.z+Math.cos(p.yaw)*(n+i)*CHAIR.on);out.q.setFromAxisAngle(UP,p.yaw);
   // It goes across as fast as the person does, so it never leaves their hands.
   const near=ease(Math.max(a.near??1,a.drop));if(near<1){const f=this.from0;this.carry(h.me,i,f,0,this.round[0]);out.at.lerpVectors(f.at,out.at.clone(),near);out.q.slerpQuaternions(f.q,out.q.clone(),near);}return 'aim';
  }
  if(c.at==='crew-0'||c.at==='crew-1'){const k=c.at==='crew-0'?0:1;this.carry(h.crew[k],0,out,0,this.round[k+1]);return c.at;}
  if(c.at==='stack'){
   const s=h.stacks.find(s=>s.items.some(i=>i.id===c.id))!,p=j.poseOf(s.slot),on=s.slot.startsWith('trolley'),k=on?CART_IDS.indexOf(s.slot as typeof CART_IDS[number]):0,sway=j.rigs[k].sway,tilt=on?this.tilt(j,k):0;let dx=0,dz=0,n=0;for(const i of s.items){dx+=i.dx;dz+=i.dz;if(i.id===c.id)break;n++;}
   // It gives sideways on a corner, more the higher up the stack.
   const y=n*CHAIR.up,ax=on?-sway.x*(.35+.65*n/7):0,lx=dx+Math.sin(ax)*y,lz=dz+n*CHAIR.on;
   if(on){const c=j.rigs[k].cart;out.at.copy(this.onMover(c,tilt,V(lx,y+.02*Math.min(1,tilt*8),MOVER.dock+lz)));out.q.setFromEuler(new T.Euler(-tilt,c.yaw,-ax,'YXZ'));return 'on-'+s.slot;}
   const cs=Math.cos(p.yaw),sn=Math.sin(p.yaw);out.at.set(p.x+lx*cs+lz*sn,y,p.z-lx*sn+lz*cs);out.q.setFromAxisAngle(UP,p.yaw);return 'stack-'+s.slot;
  }
  if(c.tip){const f=ahead(c,0,.415);out.at.set(f.x,.3,f.z);out.q.setFromEuler(new T.Euler(-PI/2,c.yaw,0,'YXZ'));}else{out.at.set(c.x,0,c.z);out.q.setFromAxisAngle(UP,c.yaw);}return c.at+(c.tip?'-tip':'');
 }
 /** Where the top chair of a stack has crept to, in the hall. */
 private top(j:ChairJob,slot:string):Point{const s=j.stackAt(slot),p=j.poseOf(slot);if(!s)return {x:0,z:0};let x=0,z=0;for(const i of s.items){x+=i.dx;z+=i.dz;}const c=Math.cos(p.yaw),n=Math.sin(p.yaw);return {x:x*c+z*n,z:-x*n+z*c};}
 private from0={at:V(0,0,0),q:new T.Quaternion()};private offer='';private spot={at:V(0,0,0),q:new T.Quaternion()};private m=new T.Matrix4();private one=V(1,1,1);private tint=new T.Color();
 private drawChairs(dt:number,j:ChairJob,time:number){
  const o=j.offer();this.offer=o?.id??'';this.turnRound(dt,j);
  j.h.chairs.forEach((c,i)=>{
   const s=this.spot,key=this.place(j,c,s,time);let l=this.looks[i];if(!l)l=this.looks[i]={key,from:s.at.clone(),turn:s.q.clone(),at:s.at.clone(),q:s.q.clone(),u:1,time:.2,arc:0};
   if(l.key!==key){const far=l.at.distanceTo(s.at),fell=/^(stack|on)-/.test(l.key)&&key.startsWith('floor'),slid=/^(stack|on)-/.test(l.key)&&/^(stack|on)-/.test(key);l.from.copy(l.at);l.turn.copy(l.q);l.u=slid?1:0;l.time=fell?.55:l.key==='aim'&&key.startsWith('stack')?.06:.26;l.arc=fell?.3:far>1?.25:l.key.startsWith('floor')?.1:0;l.key=key;}
   if(l.u<1){l.u=Math.min(1,l.u+dt/l.time);const u=ease(l.u);l.at.lerpVectors(l.from,s.at,u);l.at.y+=Math.sin(l.u*PI)*l.arc;l.q.slerpQuaternions(l.turn,s.q,u);}else{l.at.copy(s.at);l.q.copy(s.q);}
   this.chairs.setMatrixAt(i,this.m.compose(l.at,l.q,this.one));
   // Over a stack the chair in hand is the bright one.
   this.tint.setScalar(!j.aim?1:c.at==='you'?1.45:.72);this.chairs.setColorAt(i,this.tint);
  });this.chairs.instanceMatrix.needsUpdate=true;if(this.chairs.instanceColor)this.chairs.instanceColor.needsUpdate=true;
 }
 /** For the checks: how far each wrist is from the tube it is on, and how long that arm is, for everybody with a chair in hand. */
 grips(j:ChairJob){const out:{who:string;gap:number;arm:number;swap:boolean}[]=[],check=(who:string,a:CrewActor,id:number,swap:boolean)=>{const l=this.looks[id-1];a.root.updateMatrixWorld(true);if(l)a.hands.forEach((g,k)=>out.push({who,gap:offTube(a.root.localToWorld(g.position.clone()).sub(l.at).applyQuaternion(l.q.clone().invert())),arm:a.shoulders[k].distanceTo(g.position),swap}));},c=j.aim?.kind==='row'?j.hands.at(-1):j.hands[0];if(c)check('you',this.player,c.id,this.mine.t<1);j.h.crew.forEach((m,i)=>{if(m.hand)check('crew-'+i,this.mates[i],m.hand,this.theirs[i].t<1);});return out;}
 /** For the checks: everybody pushing a mover. How far each wrist is from its grip, how long that arm is, and how near the chairs lean to the person. */
 pushers(j:ChairJob){return j.rigs.flatMap((r,i)=>{if(!j.pushes(r)||r.join<1)return [];const a=i?this.mates[i-1]:this.player,t=this.tilt(j,i),h=MOVER.handle;a.root.updateMatrixWorld(true);
  const want=[-1,1].map(s=>a.root.worldToLocal(this.onMover(r.cart,t,V(s*h.x,h.y,h.z)))),clear=(j.load(r)?.items??[]).reduce((n,{id})=>{const l=this.looks[id-1];return [[-.19,.8,-.3],[.19,.8,-.3],[0,.45,-.22],[-.268,0,-.278],[.268,0,-.278]].reduce((n,p)=>{const q=a.root.worldToLocal(V(p[0],p[1],p[2]).applyQuaternion(l.q).add(l.at));return Math.min(n,Math.hypot(q.x*.6,q.z));},n);},9);
  return [{who:i?'crew-'+(i-1):'you',gap:Math.max(...a.hands.map(g=>Math.min(...want.map(w=>w.distanceTo(g.position))))),arm:Math.max(...a.hands.map((g,k)=>a.shoulders[k].distanceTo(g.position))),clear}];});}
 /** For the checks: how far each wheel of a mover has been turned, in metres of ground. */
 rolled(i:number){return [...this.movers[i].run];}
 /** Where a chair is drawn at this moment. */
 seat(id:number){return this.looks[id-1]?.at;}
 // ---- rubbish
 /** Where a piece of rubbish is drawn: on its seat, or on the floor. Null while its chair is away. */
 litterSpot(j:ChairJob,id:number):T.Vector3|null{const f=j.h.fallen.find(f=>f.id===id),l=j.shift.litter.find(l=>l.id===id)!,c=j.chair(l.chair);if(f)return V(f.x,.012,f.z);if(c.at!=='floor')return null;const s=ahead(c,l.dx,l.dz+.02);return V(s.x,CHAIR.seat+.012,s.z);}
 toss(kind:LitterKind,at:T.Vector3){this.flies.push({kind,from:at.clone(),t:0});}
 /** It slides off the seat as the chair is tipped. */
 shed(j:ChairJob,id:number,from:Point){const to=this.litterSpot(j,id),l=j.shift.litter.find(l=>l.id===id)!;if(to)this.flies.push({kind:l.kind,from:V(from.x,CHAIR.seat+.05,from.z),t:0,id,to});}
 private drawLitter(dt:number,j:ChairJob,time:number,still:boolean){
  const n=new Map<LitterKind,number>(),q=new T.Quaternion(),p=V(0,0,0),k1=V(1,1,1),draw=(k:LitterKind,x:number,y:number,z:number,turn:number,size=1)=>{const i=n.get(k)??0;n.set(k,i+1);this.bits.get(k)!.setMatrixAt(i,this.m.compose(p.set(x,y,z),q.setFromAxisAngle(UP,turn),k1.setScalar(size*1.25)));};
  let pip=0;const left=j.shift.litter.filter(l=>j.h.litter.includes(l.id));for(const l of left){const s=this.litterSpot(j,l.id);if(!s||this.flies.some(f=>f.id===l.id))continue;draw(l.kind,s.x,s.y,s.z,l.turn);if(j.h.stage==='litter'&&pip<14)this.pips.setMatrixAt(pip++,this.m.compose(p.set(s.x,(s.y<.1?.45:1.12)+(still?0:Math.sin(time*4+l.id)*.04),s.z),q.setFromAxisAngle(V(1,0,0),PI),k1.setScalar(1)));}
  const loose=j.h.stage==='sweep'?j.h.bits.filter(b=>b.on===undefined):[];for(const b of j.h.bits)draw(b.kind as LitterKind,b.x,.012,b.z,b.turn);for(const b of loose)if(pip<14&&Math.hypot(b.x-HEAP.x,b.z-HEAP.z)>1)this.pips.setMatrixAt(pip++,this.m.compose(p.set(b.x,.45+(still?0:Math.sin(time*4+b.turn)*.04),b.z),q.setFromAxisAngle(V(1,0,0),PI),k1.setScalar(1)));
  this.pips.count=pip;this.pips.visible=pip>0;this.pips.instanceMatrix.needsUpdate=true;
  for(const f of this.flies){f.t+=dt/.28;const u=ease(f.t),to=f.to??this.sack.position;draw(f.kind,lerp(f.from.x,to.x,u),lerp(f.from.y,to.y,u)+Math.sin(u*PI)*.25,lerp(f.from.z,to.z,u),f.t*4,f.to?1:1-u*.5);}this.flies=this.flies.filter(f=>f.t<1);
  for(const [k,m] of this.bits){m.count=n.get(k)??0;m.visible=m.count>0;m.instanceMatrix.needsUpdate=true;}
 }
 // ---- people
 private mine=new Hold();private theirs=[new Hold(),new Hold()];
 private local(a:CrewActor,p:T.Vector3){const y=a.root.rotation.y,c=Math.cos(y),n=Math.sin(y),q=p.clone().sub(a.root.position);return V(q.x*c-q.z*n,q.y,q.x*n+q.z*c);}
 private pulls(a:CrewActor,on:boolean){for(const t of ['chairs','cleaners'] as const){const i=this.teams[t].indexOf(a),k=i<0?null:this.faces.skin(WHO[t][i]);if(k)k.wheels=on;}}
 private stand(a:CrewActor,p:Pose){a.root.position.set(p.x,0,p.z);a.root.rotation.y=p.yaw;}
 private people(dt:number,j:ChairJob,time:number){
  const h=j.h;this.on=crewOf(h.stage,j.shift,j.o);for(const t of ['chairs','cleaners'] as const)this.teams[t].forEach((m,i)=>m.root.visible=t===this.on&&i<=h.crew.length);
  const a=this.player,o=j.offer();this.gait.dt=dt;this.stand(a,h.me);this.work+=((j.held>0?1:0)-this.work)*Math.min(1,dt*10);
  const n=j.hands.length,aim=j.aim;let hands:T.Vector3[]|undefined,crouch=0,lean=0;
  let grab=1;const look=(id:number)=>this.looks[id-1],mine=this.mine,held=(id:number,take=1)=>{const l=look(id);if(!l)return;hands=mine.hold(dt,a,l.at,l.q,take);grab=take;lean=mine.lean;crouch=mine.crouch;};
  if(n){held((aim?.kind==='row'?j.hands.at(-1)!:j.hands[0]).id);
  }else if(h.push==='trolley'){hands=this.onHandle(j,0,a);grab=j.ride.join;lean=.06+.05*grab+clamp(Math.abs(j.speed)*.02,0,.05);}
  else if(h.push==='bin'){hands=[V(-.17,.98,.42),V(.17,.98,.42)];lean=.06;}
  else if(h.broom){const s=Math.sin(time*7)*.02*clamp(j.speed+1,0,1);hands=[V(-.07,1.18,.27+s),V(.1,.84,.46+s)];lean=.05;}
  else if(o&&this.work>.02){
   const w=this.work;if(o.id==='litter'){const s=this.litterSpot(j,o.of as number);if(s){const t=this.local(a,s),low=s.y<.1;hands=[V(-.26,low?.6:.72,.1),V(clamp(t.x,-.1,.3),low?.2:t.y+.08,clamp(t.z,.3,low?.5:.7))];lean=(low?.28:.22)*w;crouch=(low?1:.25)*w;}}
   else if(o.id==='lift'||o.id==='two')held(o.of as number,w);
   else if(o.id==='tip'){hands=[V(-.16,1.12+.18*j.held,.5),V(.16,1.12+.18*j.held,.5)];}
   else if(o.id==='curtain'){const s=(j.held-.5)*.5;hands=[V(-.1+s,1.35,.42),V(.12+s,1.2,.42)];}
   else if(o.id==='switch')hands=[V(-.24,.86,.08),V(.12,1.32,.5)];else if(o.id==='square'){hands=[V(-.3,.9,.55),V(.3,.9,.55)];lean=.1;}else if(o.id==='shovel'){hands=[V(-.15,.5,.5),V(.2,.62,.42)];crouch=.7*w;lean=.2;}
  }else if(h.sack)hands=[V(-.3,.8,.16),V(.24,.84,.04)];
  // Just let go: the hands come off the chair, they do not jump away from it.
  if(!hands){const off=mine.let(dt);if(off){hands=off;grab=mine.on;lean=mine.lean;crouch=mine.crouch;}}
  this.pulls(a,!!h.push);this.gait.pose(a,crouch,hands?grab:0,.95,hands,lean);
  h.crew.forEach((c,i)=>{const m=this.mates[i];this.stand(m,c);this.pulls(m,!!c.push);const b=this.theirs[i],l=c.hand?look(c.hand):undefined,hold=l?b.hold(dt,m,l.at,l.q):b.let(dt);const at=c.push?i+1:j.rigs.findIndex(r=>r.aside?.who===i);if(at>=0)this.gait.pose(m,0,j.rigs[at].join,.95,this.onHandle(j,at,m),.1);else this.gait.pose(m,b.crouch,hold?b.on:0,.95,hold,b.lean);});
  // The sack hangs from the left hand, and goes up over the bin to be emptied.
  const full=h.sack/8;this.sack.visible=h.stage==='litter'&&h.sack>0;if(this.sack.visible){const w=a.hands[0].position.x<a.hands[1].position.x?a.hands[0]:a.hands[1],q=a.root.localToWorld(w.position.clone());if(o?.id==='tip'&&j.held>0){const t=V(h.bin.x,1.5,h.bin.z);q.lerp(t,ease(j.held*1.3));}this.sack.position.copy(q);this.sack.rotation.set(o?.id==='tip'?ease(j.held*1.4)*2.4:0,h.me.yaw,0);this.sack.scale.set(.62+.75*full,.7+.62*full,.62+.75*full);}
 }
 /** One picture's worth of moving. */
 sync(dt:number,j:ChairJob,time:number,still:boolean,active:boolean){
  const h=j.h;this.movers.forEach((m,i)=>{m.at.visible=i<=h.crew.length;if(!m.at.visible)return;const c=cartOf(h,CART_IDS[i]);m.at.position.set(c.x,0,c.z);m.at.rotation.y=c.yaw;const tilt=this.tilt(j,i);m.tip.rotation.x=-tilt;
   // The wheels turn by the ground each one covers, and stand still while the frame tips.
   const go=(c.x-m.was.x)*Math.sin(c.yaw)+(c.z-m.was.z)*Math.cos(c.yaw),spin=turned(c.yaw-m.was.yaw);if(Math.hypot(c.x-m.was.x,c.z-m.was.z)<.6)m.run.forEach((_,k)=>{m.run[k]+=go-(k?-1:1)*.217*spin;});m.was={x:c.x,z:c.z,yaw:c.yaw};m.wheels.forEach((w,k)=>{w.rotation.x=m.run[k]/MOVER.axle.y+tilt;});});this.bin.position.set(h.bin.x,0,h.bin.z);this.bin.rotation.y=h.bin.yaw;const back=h.push==='bin'?-.34:0;this.binTilt.rotation.x+=(back-this.binTilt.rotation.x)*Math.min(1,dt*8);
  this.pulled+=((h.open?1:this.offer==='curtain'?j.held*.6:0)-this.pulled)*Math.min(1,dt*7);this.slide.scale.z=1-.76*this.pulled;
  this.drawChairs(dt,j,time);this.people(dt,j,time);this.drawLitter(dt,j,time,still);
  // The broom: in hand it lies from the brush up to both hands, else against the wall.
  const stowed=!h.broom,head=stowed?{x:BROOM_HOME.x,z:BROOM_HOME.z-.05}:ahead(h.me,0,.84),top=stowed?V(BROOM_HOME.x,1.4,HALL.z1-.12):this.player.root.localToWorld(V(-.1,1.26,.21)),foot=V(head.x,.11,head.z),way=top.clone().sub(foot);this.broomHead.position.set(head.x,0,head.z);this.broomHead.rotation.y=stowed?0:h.me.yaw;this.broomPole.position.copy(foot).addScaledVector(way,.5);this.broomPole.scale.y=way.length();this.broomPole.quaternion.setFromUnitVectors(UP,way.normalize());this.broom.visible=true;
  // Only the marks for the step in hand.
  const st=h.stage;this.spots.visible=st==='chairs';this.sets.visible=st==='rows';this.rows.visible=st==='rows'||st==='bin'||st==='lights';this.heap.visible=st==='sweep';this.out.visible=st==='bin';
  const d=active?j.dock():null,o=active?j.offer():null;this.dock.visible=!!d&&(h.push==='trolley');if(d){this.dock.position.set(d.pose.x,0,d.pose.z);this.dock.rotation.y=d.pose.yaw;this.dockMat.color.set(h.push==='trolley'&&j.fit(d).on?0x5df08a:0xffce49);this.dockMat.opacity=still?.9:.7+.25*Math.sin(time*5);}
  const c=!o?null:o.id==='litter'?j.litterAt(o.of as number):o.id==='lift'||o.id==='two'?j.chair(o.of as number):null;this.ring.visible=!!c;if(c)this.ring.position.set(c.x,.02,c.z);
  // Square on: green. Close enough to stay: yellow. Any further and it will not go.
  const a=j.aim,p=j.aimPose();this.frame.visible=!!a&&!!p&&a.drop<0;if(a&&p){const n=a.kind==='stack'?j.stackAt(a.to)?.items.length??0:0,e=j.off(),miss=Math.hypot(e.x,e.z);const q=a.kind==='stack'&&n?this.top(j,a.to):{x:0,z:0};this.frame.position.set(p.x+q.x,(n+j.hands.length-1)*CHAIR.up+CHAIR.seat+.19,p.z+q.z);this.frame.rotation.y=p.yaw;this.frameMat.color.set(miss<.05?0x5df08a:miss<.17?0xffce49:0xff7d55);}
 }
 /** Working light by banks: 1 on, 0 off. */
 lights(banks:readonly number[]){this.bank=[...banks];this.house(banks.reduce((n,b)=>n+b,0)/3);const c=new T.Color();for(let i=0;i<TUBES;i++)this.tubes.setColorAt(i,c.setScalar(.03+.97*this.bank[Math.min(2,Math.floor(i/4))]));if(this.tubes.instanceColor)this.tubes.instanceColor.needsUpdate=true;(this.lamp.material as T.MeshBasicMaterial).color.set(this.bank[0]>.5?0x58e07f:0xff6a4a);}
 /** How far up the hall lights are. */lit=1;private house(k:number){this.lit=k;this.hemi.intensity=.3+2.5*k;this.sun.intensity=.03+3*k;this.sky.setRGB(.012+.03*k,.016+.036*k,.026+.044*k);}
 /** Call before each picture: the door wall's kit is left out when the camera is outside it. */
 seenFrom(z:number){this.near.visible=z<HALL.z1-.3;}
 follow(x:number,z:number){this.sun.target.position.set(x,0,z);this.sun.position.set(x+4.2,13,z+4.6);}
 dispose(){this.gone=true;this.faces.dispose();this.safety.dispose();for(const c of this.crews)c.dispose();for(const m of [this.chairs,this.tubes,this.pips,...this.bits.values()])m.dispose();for(const m of this.bits.values())m.removeFromParent();this.sun.shadow.dispose();disposePlantTree(this.root);this.art.litter.dispose();for(const [k,g] of Object.entries(this.art))if(k!=='litter')disposePlantTree(g as T.Group);for(const g of this.made)g.dispose();this.skin.dispose();}
}

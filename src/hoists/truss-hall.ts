import * as T from 'three';
import {addBox} from '../forklift/forklift-rigs';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk,type CrewActor} from '../barrier/section-carry';
import {compactPlantProp,disposePlantTree,loadPlantArt} from '../plant/native-plant';
import {fuse,paintedGeometry,paintedMaterial} from '../plant/fuse';
import {landing,type FocusLamp} from '../plant/lamp-focus';
import {WorkGlove,gloveShapes,type GloveShapes,type Grip} from '../plant/work-gloves';
import {weldStatic} from '../render/scene-performance';
import {LampRig,discTexture,words} from '../scissor/focus-venue';
import {blueprintKitAsset} from '../truss/kit-bench';
import {roomSurfaceMaterial} from '../truss/room-environment-art';
import {BEAMS,BLOCK_SIZE,CORNERS,HALL,HANG,REST,RIDE,TRUSS,controlAt,jointAt,lampAt,lengthAt,overhead,runEnd,runMiddle,type Block,type ShiftPlan,TIMBER,dollyAt,timbers} from './truss-plan';
import type {TrussJob} from './truss-job';
import {PUSH,setDown} from './truss-push';
import {RigArt,looseChain,type ChainEnd} from './truss-rig-art';
import type {ScissorRig} from '../scissor/scissor-rig';
/** The hall for Truss and Hoists, drawn from the job and nothing else. Approved
 * kit models, repeated ones instanced so a phone can carry a 24 m run.
 *
 * The motor sits just above the truss, across it. One chain goes up from it to
 * the beam and never moves; the motor climbs that chain with the truss, and the
 * loose end goes down into the tall bag at its side. */
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u;
const kit=(id:string)=>blueprintKitAsset('models/'+id+'.glb');
const URLS={long:kit('box-3'),short:kit('box-1'),motor:kit('rig-chain-motor-compact'),bag:kit('rig-spare-chain-bag'),motorCase:kit('rig-motor-standard-case'),shackle:kit('rig-bow-shackle'),sling:kit('rig-round-sling'),control:kit('control-motor-controller'),pin:kit('truss-spigot-pin'),clip:kit('safety-clip'),hammer:kit('truss-hammer'),dolly:kit('base-plate-dolly'),lamp:kit('light-profile-static'),flight:kit('foh-sound-desk-case'),trunk:kit('signal-audio-trunk'),fire:kit('site-fire-point'),exit:kit('site-exit-sign'),tape:PUBLIC_BASE_URL+'assets/festival-kit/models/stage-warning-tape.glb',gloves:PUBLIC_BASE_URL+'assets/festival-kit/models/work-gloves.glb'} as const;
type ArtId=keyof typeof URLS;export type TrussArt=Record<ArtId,T.Group>;
export async function loadTrussArt():Promise<TrussArt>{const ids=Object.keys(URLS) as ArtId[],all=await Promise.all(ids.map(id=>loadPlantArt(URLS[id])));return Object.fromEntries(ids.map((id,i)=>[id,all[i]])) as TrussArt;}
/** Motor body middle above the top of the truss, links of chain, and how much larger than life the hand kit is drawn. */
export const MOTOR={up:.34,link:.052,links:150,scale:1.12,bagZ:.3} as const;
/** The tape line stands this far either side of the run. */
const FENCE=2.35;
const PIN_SCALE=1.55,SLEEVE=.037;/** Middle of the top tubes above the bottom of the truss. */const TOP=TRUSS.half+TRUSS.chord;
/** Middle of the hand on a pin that has not gone in yet: at its head end, clear of the hole. */
const PIN_HOLD=TRUSS.chord+.127;
/** The hammer in its own swing: how far out its art sits, so that the head comes down on the pin, and where it is gripped. */
const HAMMER={x:-.22,scale:1.45,grip:-.07,y:-.0125,slant:.8} as const;
/** Sides of a light, behind its arms, where the hands go. */
const LAMP={side:.087,back:-.13} as const;
/** A lamp that rides on the truss. */
class FlownLamp extends LampRig{
 readonly group:T.Group;private hook:T.Object3D;
 constructor(lamp:FocusLamp,art:T.Group,disc:T.Texture,parent:T.Object3D){const g=new T.Group();parent.add(g);super(lamp,art,disc,g,{x:60,z0:HALL.z0,z1:60,y:0});this.group=g;this.hook=g.children[1];}
 place(x:number,floor:number){this.lamp.x=x;this.lamp.y=floor-HANG;this.pan.position.set(x,this.lamp.y,0);this.hook.position.set(x,this.lamp.y+.24,0);}
}
type Crew=ReturnType<typeof makeMojoCrew>;
export class TrussHall{
 readonly root=new T.Group();readonly sun=new T.DirectionalLight(0xf3f6ff,1);lamps:FlownLamp[]=[];
 private hemi=new T.HemisphereLight(0xe6eefb,0x6a6862,1);private sky=new T.Color();private bays:T.MeshBasicMaterial;private paint=paintedMaterial(.46,.32);private kitPaint=paintedMaterial(.6,.15);private textures:T.Texture[]=[];private disc:T.Texture;private shift=new T.Group();private front=new T.Group();readonly rig:RigArt;private timber!:T.InstancedMesh;/** What the lift's levers are asked for just now. */levers={throttle:0,steer:0,lift:0};private inHand:T.Vector3|null=null;
 private long:T.BufferGeometry;private short:T.BufferGeometry;private body:T.InstancedMesh;private badge:T.InstancedMesh;private bag:T.InstancedMesh;private sling:T.InstancedMesh;private chain:T.InstancedMesh;private pins:T.InstancedMesh;private clips:T.InstancedMesh;private sleeves:T.InstancedMesh;private hammer=new T.Group();private hammerArt=new T.Group();
 private run=new T.Group();private longs!:T.InstancedMesh;private shorts!:T.InstancedMesh;private loose=new T.Group();private looseArt=new T.Group();private dollies=new T.Group();private wheelsOff=new T.Group();private cable:T.Mesh|null=null;private ties:T.InstancedMesh|null=null;private tail:T.Mesh|null=null;private line:T.InstancedMesh;private lineMat=new T.MeshBasicMaterial({color:0xffce49,toneMapped:false,transparent:true,opacity:.85});private marks:T.Group[]=[];private tapes:T.Object3D[]=[];private fence=new T.Group();private band:T.BufferGeometry;private posts:T.InstancedMesh;private ring:T.Mesh;private bull:T.Mesh;private place:T.Group=new T.Group();private slideMark:T.Mesh;
 private crews:Crew[]=[makeMojoCrew('crew',2),makeMojoCrew('crew',2)];readonly player:CrewActor;readonly mate:CrewActor;private others:CrewActor[];private boxes:T.Mesh[]=[];private gait=new CrewWalk();private chainKey='';private plan!:ShiftPlan;private level=1;private skins=paintedMaterial(.78,0);private torsos:T.Mesh[]=[];private gloves=new Map<CrewActor,WorkGlove[]>();private gloveArt:GloveShapes;private motorSide:number;/** Upper arm and forearm. */private arms=[armGeometry(.059,.045),armGeometry(.047,.034)];
 /** Call before each picture: from outside the near wall its posts would stand in front of the truss. */
 seenFrom(z:number){this.front.visible=z<HALL.z1-.6;}
 constructor(private scene:T.Scene,private art:TrussArt,lift:ScissorRig){
  scene.add(this.root,this.hemi,this.sun,this.sun.target);scene.background=this.sky;
  this.sun.castShadow=true;Object.assign(this.sun.shadow.camera,{left:-10,right:10,top:9,bottom:-9,near:1,far:28});this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.normalBias=.03;
  this.disc=discTexture();this.textures.push(this.disc);const fixed=new T.Group(),{x0,x1,z0,z1,h}=HALL,w=x1-x0,d=z1-z0,cx=(x0+x1)/2,cz=(z0+z1)/2;
  // ---- the building: polished concrete, black cladding, dark roof with its steel, ducts and round lights
  const plane=(pw:number,ph:number,floor:boolean,tint:number)=>{const mat=roomSurfaceMaterial('industrial',floor,pw,ph) as T.MeshStandardMaterial;mat.color.set(tint);const m=new T.Mesh(new T.PlaneGeometry(pw,ph),mat);m.receiveShadow=true;this.root.add(m);return m;};
  const floor=plane(w,d,true,0xe6e8ea);floor.rotation.x=-Math.PI/2;floor.position.set(cx,0,cz);
  for(const [x,z,yaw,len] of [[x0,cz,Math.PI/2,d],[x1,cz,-Math.PI/2,d],[cx,z0,0,w],[cx,z1,Math.PI,w]] as const){const m=plane(len,h,false,0x6d747d);m.position.set(x,h/2,z);m.rotation.y=yaw;}
  const roof=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({color:0x1d2126,roughness:.95}));roof.rotation.x=Math.PI/2;roof.position.set(cx,h,cz);this.root.add(roof);
  for(const x of BEAMS.xs){const lo=BEAMS.y+BEAMS.under,hi=BEAMS.y+BEAMS.top;for(const y of [lo+.0125,hi-.0125])addBox(fixed,[BEAMS.half*2,.025,d],[x,y,cz],'#4a525b',{metal:.4});addBox(fixed,[.05,hi-lo-.05,d],[x,(lo+hi)/2,cz],'#3d444c',{metal:.4});}
  // The near wall's posts and stripe are apart, so that a view from outside that wall can leave them out.
  const near=new T.Group();for(const z of [z0+.2,z1-.2])for(const x of BEAMS.xs)addBox(z>cz?near:fixed,[.3,BEAMS.y,.3],[x,BEAMS.y/2,z],'#353c44',{metal:.3});
  const duct=new T.Mesh(new T.CylinderGeometry(.42,.42,w,18,1,true),new T.MeshStandardMaterial({color:0x59626b,roughness:.55,metalness:.45}));duct.rotation.z=Math.PI/2;duct.position.set(cx,h-.55,z0+2.6);fixed.add(duct);
  for(const z of [z0+.012,z1-.012])addBox(z>cz?near:fixed,[w,.16,.02],[cx,1.15,z],'#c7a02c');
  addBox(fixed,[4.8,4.2,.1],[-11,2.1,z0+.06],'#59636d',{metal:.4});for(let y=.35;y<4.1;y+=.38)addBox(fixed,[4.7,.03,.05],[-11,y,z0+.13],'#39424a');
  const put=(id:ArtId,x:number,y:number,z:number,yaw=0,s=1)=>{const g=art[id].clone(true),b=new T.Box3().setFromObject(g),c=b.getCenter(V(0,0,0)),o=new T.Group();g.position.set(-c.x,-b.min.y,-c.z);o.add(g);o.position.set(x,y,z);o.rotation.y=yaw;o.scale.setScalar(s);return o;};
  fixed.add(put('fire',x0+.4,0,-2.4,Math.PI/2),put('exit',-7.4,2.75,z0+.12),put('exit',13.4,2.75,z0+.12));
  this.root.add(fixed,this.front);this.front.add(near);// The steel overhead would lay stripes over the floor the player has to read.
  for(const g of [fixed,near])g.traverse(o=>{if(o instanceof T.Mesh){o.receiveShadow=true;o.castShadow=false;}});weldStatic([fixed],this.root);weldStatic([near],this.front);
  this.bays=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});const m4=new T.Matrix4(),lights=new T.InstancedMesh(new T.CylinderGeometry(.34,.34,.05,24),this.bays,15),caps=new T.InstancedMesh(new T.CylinderGeometry(.13,.37,.3,18),new T.MeshStandardMaterial({color:0x23282e,roughness:.7}),15);
  for(let i=0;i<15;i++){m4.makeTranslation(-12.2+(i%5)*7,h-1.05,z0+4+Math.floor(i/5)*6.4);lights.setMatrixAt(i,m4);m4.makeTranslation(-12.2+(i%5)*7,h-.87,z0+4+Math.floor(i/5)*6.4);caps.setMatrixAt(i,m4);}this.root.add(lights,caps);
  // ---- repeated kit
  this.band=bandGeometry(art.tape);this.long=paintedGeometry(art.long);this.short=paintedGeometry(art.short);
  const parts=motorParts(art.motor),inst=(g:T.BufferGeometry,m:T.Material,n:number,shadow=true)=>{const i=new T.InstancedMesh(g,m,n);i.castShadow=shadow;i.receiveShadow=true;i.frustumCulled=false;i.count=0;this.root.add(i);return i;};
  this.body=inst(parts.body,this.kitPaint,4);this.badge=inst(parts.badge,parts.badgeMat,4,false);this.bag=inst(bagGeometry(art.bag),this.kitPaint,4);this.sling=inst(slingGeometry(),new T.MeshStandardMaterial({color:0x16191d,roughness:.85}),4);
  this.chain=inst(linkGeometry(),new T.MeshStandardMaterial({color:0x7d8791,roughness:.38,metalness:.6}),4*MOTOR.links);
  this.pins=inst(paintedGeometry(art.pin),this.kitPaint,32);this.clips=inst(paintedGeometry(art.clip),this.kitPaint,32,false);this.sleeves=inst(sleeveGeometry(),this.paint,32);
  const hammer=new T.Mesh(paintedGeometry(art.hammer),this.kitPaint);hammer.castShadow=true;this.hammerArt.add(hammer);this.hammer.add(this.hammerArt);this.hammer.visible=false;
  this.line=inst(new T.BoxGeometry(.34,.018,.018),this.lineMat,72,false);this.line.receiveShadow=false;this.line.renderOrder=6;this.posts=inst(new T.BoxGeometry(.018,1,.018),this.lineMat,2,false);this.posts.receiveShadow=false;
  // Both castored bases and their packers, under a length being wheeled.
  const base=new T.Group(),trolley=put('dolly',0,0,0,0,1),size=new T.Box3().setFromObject(trolley).getSize(V(0,0,0)),k=.62/Math.max(size.x,size.z);trolley.scale.setScalar(k);if(size.x>size.z)trolley.rotation.y=Math.PI/2;base.add(trolley);const deck=Math.min(RIDE-.05,size.y*k);addBox(base,[.5,RIDE-deck,.12],[0,(RIDE+deck)/2,0],'#8a6a45');for(const x of [-.215,.215])addBox(base,[.05,.1,.12],[x,RIDE+.05,0],'#8a6a45');
  try{fuse(base,this.kitPaint);}catch{compactPlantProp(base,false);}this.wheelsOff.add(base);this.looseArt.rotation.y=Math.PI/2;this.loose.add(this.looseArt);
  const ringMat=()=>new T.MeshBasicMaterial({color:0xffce49,transparent:true,opacity:.95,depthWrite:false,toneMapped:false});this.ring=new T.Mesh(new T.RingGeometry(.9,1,56),ringMat());this.bull=new T.Mesh(new T.RingGeometry(.8,1,40),ringMat());for(const m of [this.ring,this.bull]){m.rotation.x=-Math.PI/2;m.renderOrder=6;m.visible=false;this.root.add(m);}
  this.slideMark=new T.Mesh(new T.ConeGeometry(.07,.16,4),new T.MeshBasicMaterial({color:0xffce49,toneMapped:false}));this.slideMark.rotation.x=Math.PI;this.slideMark.visible=false;
  // ---- people. Hard hats stay on: this is a build.
  for(const a of this.crews.flatMap(c=>c.actors)){this.torsos.push(fuse(a.root.children[0],this.skins));this.root.add(a.root);}
  [this.player,this.mate]=this.crews[0].actors;this.others=this.crews[1].actors;
  // Work gloves on the two who do the job. The first hand of a crew actor is its right one.
  this.gloveArt=gloveShapes(art.gloves);for(const a of [this.player,this.mate]){const pair=[false,true].map(left=>new WorkGlove(this.gloveArt,this.skins,left));this.gloves.set(a,pair);for(const g of pair)this.root.add(g.root);for(const h of a.hands)h.visible=false;
   // Seen from this near, the shared crew's plain arms want to be round, with an elbow.
   for(const i of [1,2,7,8]){const m=a.root.children[i] as T.Mesh;m.geometry=this.arms[i%6-1];}}
  parts.body.computeBoundingBox();const side=parts.body.boundingBox!;this.motorSide=Math.max(-side.min.z,side.max.z)*MOTOR.scale-.02;
  const trunk=put('trunk',0,0,0);for(let i=0;i<2;i++){const g=trunk.clone(true);compactPlantProp(g,false);g.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true;});g.scale.set(.74,.8,.8);const h2=new T.Mesh();h2.add(g);this.boxes.push(h2);this.root.add(h2);}
  this.rig=new RigArt(lift,art,this.kitPaint);this.root.add(this.rig.root);
  this.root.add(this.run,this.loose,this.dollies,this.hammer,this.slideMark,this.shift);this.house(1);
 }
 private inst(parent:T.Object3D,g:T.BufferGeometry,m:T.Material,n:number){const i=new T.InstancedMesh(g,m,Math.max(1,n));i.count=n;i.castShadow=i.receiveShadow=true;i.frustumCulled=false;parent.add(i);return i;}
 /** Put a shift out: its cases, marks, walkways, lamps and lengths. */
 layout(plan:ShiftPlan){
  this.plan=plan;this.chainKey='';for(const l of this.lamps)l.spot.dispose();this.lamps=[];this.marks=[];this.tapes=[];
  for(const c of [...this.shift.children])drop(c);for(const c of [...this.run.children])drop(c);this.looseArt.clear();
  const s=this.shift,m=new T.Matrix4(),mid=runMiddle(plan),still=new T.Group();
  // Cases by kind, instanced.
  const kinds=new Map<Block['kind'],Block[]>();for(const b of plan.blocks)kinds.set(b.kind,[...(kinds.get(b.kind)??[]),b]);kinds.set('motor',plan.hoists.map(x=>({kind:'motor' as const,x,z:-1.15})));
  const put=(id:ArtId,y=0,z=0)=>{const g=this.art[id].clone(true),b=new T.Box3().setFromObject(g),c=b.getCenter(V(0,0,0)),o=new T.Group();g.position.set(-c.x,y-b.min.y,z-c.z);o.add(g);return o;};
  for(const [kind,list] of kinds){
   const g=new T.Group(),hh=BLOCK_SIZE[kind].h;if(kind==='case')g.add(put('flight'),put('flight',hh/2));else if(kind==='low')g.add(put('flight'));else if(kind==='tall')for(let i=0;i<3;i++)g.add(put('trunk',i*.34));else if(kind==='motor')g.add(put('motorCase'));
   else{for(const x of [-1.1,1.1])addBox(g,[.08,.08,.68],[x,.04,0],'#8a6a45');for(let i=0;i<4;i++){const t=new T.Mesh(this.long,this.paint);t.position.set(0,.08+(i>>1)*.34,(i%2?1:-1)*.172);g.add(t);}}
   compactPlantProp(g,false);for(const o of [...g.children]){const i=this.inst(s,(o as T.Mesh).geometry,(o as T.Mesh).material as T.Material,list.length);list.forEach((b,n)=>{m.makeRotationY(b.yaw??0);m.setPosition(b.x,0,b.z);i.setMatrixAt(n,m);});}
  }
  // The hoist control on its case. GUESS: where it stands.
  const c=controlAt(plan);const table=new T.Group();table.add(put('flight'),put('flight',.4725));table.scale.set(.62,1,.76);table.position.set(c.x,0,c.z);const desk=put('control',.945);desk.scale.set(1.25,1.25,1.25);desk.position.set(c.x,-.236,c.z);const top=new T.Group();top.add(table,desk);s.add(top);top.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true;});compactPlantProp(top,false);
  const x0=plan.x0-.9,x1=runEnd(plan)+.9,gaps=plan.walks.filter(w=>w.during==='fly').map(w=>w.path.from.x).sort((a,b)=>a-b);
  // The tape line on its posts, open at the walkways. It goes up when everybody is out from under it, before it is flown. GUESS: when it goes up.
  this.fence=new T.Group();s.add(this.fence);const posts:T.Vector3[]=[],runs:{a:T.Vector3;b:T.Vector3}[]=[],side=(a:T.Vector3,b:T.Vector3)=>{const n=Math.max(1,Math.round(a.distanceTo(b)/2));for(let i=0;i<=n;i++){const q=a.clone().lerp(b,i/n);if(!posts.some(o=>o.distanceTo(q)<.1))posts.push(q);if(i)runs.push({a:a.clone().lerp(b,(i-1)/n),b:q});}};
  for(const z of [-FENCE,FENCE]){let from=x0;for(const g of [...gaps,Infinity]){const to=Math.min(x1,g-.7);if(to>from+.3)side(V(from,0,z),V(to,0,z));from=g+.7;}}for(const x of [x0,x1])side(V(x,0,-FENCE),V(x,0,FENCE));
  const part=(name:string)=>{const o=this.art.tape.getObjectByName(name) as T.Mesh;if(!o?.isMesh)throw Error('Warning tape art has changed: '+name);return o;},post=part('Post_A'),band=part('Tape'),pi=this.inst(this.fence,post.geometry,post.material as T.Material,posts.length),bi=this.inst(this.fence,this.band,band.material as T.Material,runs.length);bi.castShadow=false;
  posts.forEach((q,i)=>{m.makeTranslation(q.x,0,q.z);pi.setMatrixAt(i,m);});runs.forEach((r,i)=>{const d=r.b.clone().sub(r.a);m.compose(r.a,new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.atan2(-d.z,d.x)),V(d.length()/2,1,1));bi.setMatrixAt(i,m);});
  for(const w of plan.walks){const a=w.path.from,b=w.path.to,len=Math.abs(b.z-a.z),z=(a.z+b.z)/2;for(const q of [-1,1])addBox(still,[.07,.008,len+.8],[a.x+q*.55,.013,z],'#f0f3f6');for(let t=-len/2;t<len/2;t+=.9)addBox(still,[.8,.006,.38],[a.x,.011,z+t+.45],'#4aa873');}
  // Timber blocks under the run, and the place each length goes.
  this.timber=this.inst(s,new T.BoxGeometry(TIMBER.long*2,REST,TIMBER.thick*2),new T.MeshStandardMaterial({color:0x9a7448,roughness:.9}),plan.lengths.length*2);
  for(const o of overhead(plan))if(o.id==='pipes'){const r=.24,y=(o.y0!+o.y1!)/2,p=new T.Mesh(new T.CylinderGeometry(r,r,o.hz*2,16),new T.MeshStandardMaterial({color:0xb4483a,roughness:.5,metalness:.25}));p.rotation.x=Math.PI/2;p.position.set(o.x,y,0);still.add(p);for(const z of [-6,-2,2,6])addBox(still,[.04,HALL.h-y,.04],[o.x,(HALL.h+y)/2,z],'#59626b');}
  s.add(still);still.traverse(o=>{if(o instanceof T.Mesh)o.receiveShadow=true;});compactPlantProp(still,true);
  // The run itself.
  const nl=plan.lengths.filter(l=>l===3).length,ns=plan.lengths.length-nl;this.longs=this.inst(this.run,this.long,this.paint,nl);this.shorts=this.inst(this.run,this.short,this.paint,ns);
  const tape=(xs:readonly number[],color:number)=>{const i=this.inst(this.run,new T.CylinderGeometry(.0275,.0275,.09,12).rotateZ(Math.PI/2),new T.MeshStandardMaterial({color,roughness:.6}),xs.length*2);i.castShadow=false;this.tapes.push(i);xs.forEach((x,n)=>{for(const k of [0,1]){m.makeTranslation(x-mid,TRUSS.half+(k?1:-1)*TRUSS.chord,TRUSS.chord);i.setMatrixAt(n*2+k,m);}});};
  tape(plan.hoists,0xff5a3c);if(plan.lamps.length)tape(plan.lamps.map(l=>l.x),0xffe14d);
  // Lights, their tape crosses, and the cable that feeds them.
  plan.lamps.forEach((l,i)=>{const r=new FlownLamp(lampAt(plan,i),this.art.lamp,this.disc,s);this.lamps.push(r);const g=new T.Group();for(const a of [Math.PI/4,-Math.PI/4])addBox(g,[.44,.008,.06],[l.mark.x,.014,l.mark.z],'#ffffff').rotation.y=a;const t=words(String(i+1),'#ffffff'),k=new T.Mesh(new T.PlaneGeometry(.5,.25),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}));this.textures.push(t);k.rotation.x=-Math.PI/2;k.position.set(l.mark.x+.38,.016,l.mark.z);g.add(k);s.add(g);this.marks.push(g);});
  this.cable=this.ties=this.tail=null;if(plan.cable){
   const to=Math.max(...plan.lamps.map(l=>l.x))+.35,from=plan.x0+.3,pts:T.Vector3[]=[],n=Math.round((to-from)/.12);for(let i=0;i<=n;i++){const x=from+(to-from)*i/n,u=((x-from)%.96)/.96;pts.push(V(x-mid,TRUSS.half+TRUSS.chord+.012-.05*Math.sin(u*Math.PI),TRUSS.chord+.034));}
   const black=new T.MeshStandardMaterial({color:0x15181c,roughness:.8});this.cable=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),n*2,.014,6),black);this.cable.castShadow=true;this.run.add(this.cable);
   const count=Math.floor((to-from)/.96)+1;this.ties=this.inst(this.run,new T.CylinderGeometry(.05,.05,.03,10).rotateZ(Math.PI/2),new T.MeshStandardMaterial({color:0x2f6fd0,roughness:.8}),count);for(let i=0;i<count;i++){m.makeTranslation(from+i*.96-mid,TRUSS.half+TRUSS.chord+.004,TRUSS.chord+.012);this.ties.setMatrixAt(i,m);}
   this.tail=new T.Mesh(new T.CylinderGeometry(.014,.014,1,6),black);s.add(this.tail);}
  this.looseArt.add(new T.Mesh(this.long,this.paint),new T.Mesh(this.short,this.paint));for(const o of this.looseArt.children)(o as T.Mesh).castShadow=true;this.dollies.clear();for(let i=0;i<2;i++)this.dollies.add(this.wheelsOff.children[0].clone(true));
  const f=this.place;f.clear();s.add(f);
 }
 /** Everything that moves, straight from the job. */
 sync(dt:number,job:TrussJob,time:number,calm:boolean){
  const p=this.plan,step=job.step,mid=runMiddle(p),laid=job.laid,m=new T.Matrix4(),q=new T.Quaternion(),up=V(0,1,0),one=V(1,1,1),hooked=job.done('hook'),onMotors=hooked>=p.hoists.length,slope=onMotors?job.rig.slope:0,y=job.bottom(mid);
  this.run.position.set(mid,y,0);this.run.rotation.z=Math.atan(slope);let nl=0,ns=0;for(const i of laid){m.makeTranslation(lengthAt(p,i)-mid,0,0);if(p.lengths[i]===3)this.longs.setMatrixAt(nl++,m);else this.shorts.setMatrixAt(ns++,m);}this.longs.count=nl;this.shorts.count=ns;this.longs.instanceMatrix.needsUpdate=this.shorts.instanceMatrix.needsUpdate=true;
  const all=laid.length===p.lengths.length;for(const t of this.tapes)t.visible=all;this.fence.visible=step?.do==='fly';this.timber.visible=!job.rigging;
  timbers(p,laid,step?.do==='lay'?step.length:-1,job.setting).forEach((t,i)=>{m.compose(V(t.x,t.y,t.z),q.setFromAxisAngle(up,t.yaw),one);this.timber.setMatrixAt(i,m);});this.timber.instanceMatrix.needsUpdate=true;
  // ---- the length being wheeled in
  const push=job.push;this.loose.visible=this.dollies.visible=!!push&&step?.do==='lay';if(push&&step?.do==='lay'){
   const len=p.lengths[step.length],a=push.pose;this.loose.position.set(a.x,job.setting>0?setDown(job.setting):RIDE,a.z);this.loose.rotation.y=a.heading;this.looseArt.children[0].visible=len===3;this.looseArt.children[1].visible=len===1;
   const out=clamp((job.setting-.3)/.45,0,1);this.dollies.position.set(a.x,0,a.z+out*out*2.4);this.dollies.rotation.y=a.heading;this.dollies.children.forEach((d,i)=>{const o=dollyAt(len)[i];d.visible=o!==undefined;d.position.set(0,0,o??0);});
  }
  // ---- motors: on their cases, then on the truss, then climbing with it
  const spots=p.hoists.map((x,i)=>{const moving=step?.do==='hook'&&step.hoist===i;if(i<hooked||moving){const at=moving?job.hook!.at:x+(job.save.hookMiss[i]??0)*(i%2?1:-1);return {x:at,y:job.bottom(at)+TRUSS.size+MOTOR.up,z:0,on:true,slack:onMotors?job.rig.slack(i):p.slack[i]};}return {x,y:BLOCK_SIZE.motor.h+.2,z:-1.15,on:false,slack:.3};});
  const ends=this.rig.sync(dt,job,time,calm,this.levers,this.inHand),key=spots.map((s,i)=>[s.x,s.y,s.z,s.slack,ends[i].at.x,ends[i].at.y,ends[i].at.z].map(n=>n.toFixed(4)).join()).join('|');if(key!==this.chainKey){this.chainKey=key;this.hang(spots,ends);}
  // ---- pins and clips
  let np=0,nc=0,nsl=0;const pin=(j:number,c:number,depth:number,clip:boolean,off={x:0,y:0})=>{const k=CORNERS[c],s=k.side,h=V(jointAt(p,j)+off.x*s,job.bottom(jointAt(p,j))+TRUSS.half+(k.top?1:-1)*TRUSS.chord+off.y,s*(TRUSS.chord+SLEEVE-.048+(1-depth)*.1));q.setFromAxisAngle(up,s*Math.PI/2);m.compose(h.clone().add(V(0,-.01*PIN_SCALE,0)),q,V(PIN_SCALE,PIN_SCALE,PIN_SCALE));this.pins.setMatrixAt(np++,m);
   if(clip){const e=new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2,0,Math.PI/2));m.compose(V(h.x,h.y-.012,h.z-s*.026*PIN_SCALE),e,V(1.05,1.05,1.05));this.clips.setMatrixAt(nc++,m);}};
  for(let j=0;j<p.lengths.length-1;j++){
   if(!laid.includes(j)||!laid.includes(j+1))continue;const mine=p.pins.map((o,i)=>({...o,i})).filter(o=>o.joint===j);
   for(let c=0;c<4;c++){const k=CORNERS[c],jx=jointAt(p,j);m.makeTranslation(jx,job.bottom(jx)+TRUSS.half+(k.top?1:-1)*TRUSS.chord,k.side*TRUSS.chord);this.sleeves.setMatrixAt(nsl++,m);
    const own=mine.find(o=>o.corner===c);if(!own){const pair=mine.find(o=>o.corner===c-2);if(!mine.length||pair&&job.clipped(pair.i))pin(j,c,1,true);}
    else if(job.clipped(own.i))pin(j,c,1,true);else if(own.i===job.done('pin')&&job.pin){pin(j,c,job.pin.stage==='aim'?-.05:job.pin.depth,false,job.pin.at);if(job.pin.stage==='clip'){m.compose(this.clipAt(jx,job.bottom(jx)+TRUSS.half+(k.top?1:-1)*TRUSS.chord,k.side).add(V(-.015*k.side,0,-.05*k.side)),q.setFromAxisAngle(up,k.side*Math.PI/2),V(1.05,1.05,1.05));this.clips.setMatrixAt(nc++,m);}}}
  }
  for(const [i,n] of [[this.pins,np],[this.clips,nc],[this.sleeves,nsl]] as const){i.count=n;i.instanceMatrix.needsUpdate=true;}
  this.swing(job);
  // ---- lights, cable, marks
  const hung=job.save.lamps.length,ready=onMotors&&job.done('float')>0;this.lamps.forEach((l,i)=>{const now=step?.do==='lamp'&&step.lamp===i,x=i<hung?job.save.lamps[i].x:now?job.light!.slide.at:p.lamps[i].x+p.lamps[i].off;l.group.visible=ready;l.place(x,job.rig.height(x));l.aim(i<hung?job.save.lamps[i].aim:now&&job.light!.hand?job.light!.hand.aim:{pan:0,tilt:.9});this.marks[i].visible=ready&&job.working;});
  if(this.cable){const run=step?.do==='cable'?(job.cable!.at-job.cableEnds.from)/(job.cableEnds.to-job.cableEnds.from):job.done('cable')?1:0,g=this.cable.geometry,total=g.index!.count;this.cable.visible=this.tail!.visible=run>.005;g.setDrawRange(0,Math.floor(total*clamp(run,0,1)/36)*36);this.ties!.count=Math.floor(run*(job.cableEnds.to-job.cableEnds.from)/.96+.001)+(run>.005?1:0);const x=job.cableEnds.from,top=job.rig.height(x)+TRUSS.half+TRUSS.chord;this.tail!.position.set(x,top/2,TRUSS.chord+.05);this.tail!.scale.y=top;}
  // ---- where to stop: a line in the air at the height on the drawing
  this.line.visible=job.hoisting&&job.working;if(this.line.visible){const t=job.target,ok=Math.abs(job.off)<=t.near&&Math.abs(job.rig.tilt)<=t.level;this.lineMat.color.setHex(job.stopped?0xff6a4d:ok?0x5df08a:0xffce49);const from=p.x0-.8,n=Math.min(72,Math.ceil((runEnd(p)-p.x0+1.6)/.5));for(let i=0;i<n;i++){m.makeTranslation(from+.25+i*.5,t.at,.24);this.line.setMatrixAt(i,m);}this.line.count=n;this.line.instanceMatrix.needsUpdate=true;
   // A thin post at each end stands the line on the floor, so its height reads.
   [from,from+n*.5].forEach((x,i)=>{m.makeScale(1,t.at,1);m.setPosition(x,t.at/2,.24);this.posts.setMatrixAt(i,m);});this.posts.count=2;this.posts.instanceMatrix.needsUpdate=true;}else this.posts.count=0;
  const mark=step?.do==='hook'?{x:job.hook!.mark,y:job.bottom(job.hook!.mark)+TRUSS.size+.12,ok:job.hook!.miss}:step?.do==='lamp'&&!job.light!.hand?{x:job.light!.slide.mark,y:job.rig.height(0)+TRUSS.size+.16,ok:job.light!.slide.miss}:null;this.slideMark.visible=!!mark;if(mark){this.slideMark.position.set(mark.x,mark.y+(calm?0:Math.sin(time*4)*.02),TRUSS.chord+.02);(this.slideMark.material as T.MeshBasicMaterial).color.setHex(mark.ok<.05?0x5df08a:mark.ok<.14?0xffce49:0xff8a5c);}
  this.rings(job,time,calm);this.people(dt,job,time);
 }
 /** Chain stays where it is on the beam; the motor takes it up. A loose one hangs in a bow above the motor. */
 private hang(spots:{x:number;y:number;z:number;on:boolean;slack:number}[],ends:ChainEnd[]){
  const m=new T.Matrix4(),q=new T.Quaternion(),turn=new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.PI/2),down=V(0,-1,0),s=MOTOR.scale;let n=0,ns=0;
  spots.forEach((o,i)=>{
   m.compose(V(o.x,o.y,o.z),turn,V(s,s,s));this.body.setMatrixAt(i,m);this.badge.setMatrixAt(i,m);
   const climbed=clamp((o.y-.8)/5,0,1),fat=.92+.26*climbed;m.compose(o.on?V(o.x,o.y-.12,o.z+MOTOR.bagZ):V(o.x,o.y+.02,o.z+.27),turn,V(fat,o.on?1:.42,fat));this.bag.setMatrixAt(i,m);
   if(o.on){m.makeTranslation(o.x,o.y,o.z);this.sling.setMatrixAt(ns++,m);}
   const top=ends[i].at,link=(a:T.Vector3,b:T.Vector3,k:number)=>{q.setFromUnitVectors(down,b.lengthSq()?b:down);if(k%2)q.multiply(turn);m.compose(a,q,V(1,1,1));this.chain.setMatrixAt(n++,m);};
   if(!ends[i].up){looseChain(top,V(o.x,o.y+.17*s,o.z),ends[i].sag,MOTOR.link,MOTOR.links).forEach((c,k)=>link(c.at,c.way,k));return;}
   const end=V(o.x,o.y+.17*s,o.z),len=top.distanceTo(end),bow=.55*Math.sqrt(Math.max(0,o.slack-.004)*1.4),low=Math.min(1.7,len),at=(d:number)=>{const p=top.clone().lerp(end,d/len),u=clamp((d-(len-low))/low,0,1);p.x+=Math.sin(u*Math.PI)*bow*(i%2?-1:1);p.z+=Math.sin(u*Math.PI*2)*bow*.25;return p;};
   for(let k=0,d=MOTOR.link/2;d<len&&k<MOTOR.links;k++,d+=MOTOR.link){const a=at(d),b=at(Math.min(len,d+.01)).sub(a).normalize();link(a,b,k);}
  });
  for(const [i,c] of [[this.body,spots.length],[this.badge,spots.length],[this.bag,spots.length],[this.sling,ns],[this.chain,n]] as const){i.count=c;i.instanceMatrix.needsUpdate=true;}
 }
 /** The hammer in the hand, and its blow. */
 private swing(job:TrussJob){
  const h=job.pin,s=job.step;this.hammer.visible=!!h&&s?.do==='pin'&&h.stage!=='aim';if(!h||s?.do!=='pin')return;const k=CORNERS[s.corner],c=k.side,x=jointAt(this.plan,s.joint),head=c*(TRUSS.chord+SLEEVE+.012+(1-h.depth)*.1);
  // Struck: down fast, a moment on the pin, and back.
  const u=h.blow>0?1-h.blow/.3:0,back=h.blow>0?u<.3?1-u/.3:Math.min(.5,(u-.3)*.9):h.stage==='clip'?.55:h.raised;
  // The handle comes in from low on the player's right, so that the hand on it is in the picture and the pin is not behind it.
  const slant=-c*HAMMER.slant;this.hammer.scale.x=c;this.hammer.position.set(x+.3*c*Math.cos(slant),job.bottom(x)+TRUSS.half+(k.top?1:-1)*TRUSS.chord+.3*c*Math.sin(slant),head+c*.075);this.hammer.rotation.set(0,back*.95,slant,'ZYX');this.hammer.updateMatrixWorld(true);this.hammerArt.position.set(HAMMER.x,-.04,0);this.hammerArt.rotation.y=-Math.PI/2;this.hammerArt.scale.setScalar(HAMMER.scale);
 }
 /** Where the clip is held until it goes on: beside the pin, clear of it. */
 private clipAt(x:number,y:number,o:number){return V(x+.1*o,y+.05,o*(TRUSS.chord+.15));}
 private rings(job:TrussJob,time:number,calm:boolean){
  const h=job.step?.do==='lamp'?job.light!.hand:null;this.ring.visible=this.bull.visible=!!h&&job.working;if(!h)return;const f=this.plan.focus,l=h.lamp,c=h.miss<=f.spot?0x5df08a:h.miss<=f.ring?0xffce49:0xff8a5c,k=calm?1:1+.03*Math.sin(time*5);for(const [m,r,y] of [[this.ring,f.ring,.02],[this.bull,f.spot,.024]] as const){m.position.set(l.mark.x,y,l.mark.z);m.scale.set(r*k,r*k,1);(m.material as T.MeshBasicMaterial).color.setHex(c);}
 }
 /** Stand somewhere with both hands on something. The gloves go on their holds and the arms go into the gloves.
  * The hand nearer each hold takes it, unless `asGiven`: then the first is the right hand's. */
 private stand(a:CrewActor,x:number,z:number,yaw:number,crouch:number,grips:readonly [Grip,Grip],lean:number,asGiven=false,/** on a platform: its floor. The machine moves then, not their feet */floor?:number){
  a.root.position.set(x,floor??0,z);a.root.rotation.y=yaw;a.root.updateMatrixWorld(true);a.pose(0,false,crouch,1,1,{lean});
  const local=grips.map(g=>({g,x:a.root.worldToLocal(g.at.clone()).x}));if(!asGiven)local.sort((p,q)=>p.x-q.x);
  const hands=this.gloves.get(a)!.map((glove,i)=>{const g=local[i].g,elbow=a.root.localToWorld(a.shoulders[i].clone()).lerp(g.at,.55);elbow.y-=.08;return a.root.worldToLocal(glove.hold(g,elbow).clone());});if(floor!==undefined)a.pose(0,false,crouch,1,1,{hands,lean});else this.gait.pose(a,crouch,1,1,hands,lean);
 }
 /** Standing by, arms down. */
 private rest(a:CrewActor,x:number,z:number,yaw:number){const f=V(Math.sin(yaw),0,Math.cos(yaw)),hang=(s:number):Grip=>({pose:'Grip_Handle',at:V(x+Math.cos(yaw)*s*.23+f.x*.09,.8,z-Math.sin(yaw)*s*.23+f.z*.09),thumb:f});this.stand(a,x,z,yaw,0,[hang(-1),hang(1)],.02);}
 /** Both hands over a bar that runs along x, thumbs towards each other, wrists on side `o` of it and only a little up. */
 private bar(a:T.Vector3,b:T.Vector3,o:number):[Grip,Grip]{const d=b.clone().sub(a),from=V(0,.3,o);return [{pose:'Grip_Handle',at:a,thumb:d,from},{pose:'Grip_Handle',at:b,thumb:d.clone().negate(),from}];}
 /** Both hands flat on either side of something. */
 private sides(a:T.Vector3,b:T.Vector3):[Grip,Grip]{const d=b.clone().sub(a);return [{pose:'Flat',at:a,palm:d},{pose:'Flat',at:b,palm:d.clone().negate()}];}
 private people(dt:number,job:TrussJob,time:number){
  this.gait.dt=dt;const p=this.plan,s=job.step,me=this.player,mate=this.mate,c=job.control,look=(a:{x:number;z:number},b:{x:number;z:number})=>Math.atan2(b.x-a.x,b.z-a.z);
  this.inHand=null;if(s?.do==='rig'||s?.do==='park'){
   const on=this.rig.stand(job),busy=job.rigPart==='hands',l=job.lift.pose;this.stand(me,on.x,on.z,on.yaw,0,busy?this.rig.grips(job):this.rig.levers(l,this.levers),busy?job.hands!.doing==='over'?.06:.2:.04,true,l.floor);
   // The other one has the end of the chain in both hands, one over the other, and lifts it to the front rail.
   const w=job.mate,k=w.carry;if(k===null)this.rest(mate,w.x,w.z,w.yaw);else{const f=V(Math.sin(w.yaw),0,Math.cos(w.yaw)),u=clamp((k-.55)/.4,0,1),e=u*u*(3-2*u),low=V(w.x,.98,w.z).addScaledVector(f,.34),high=this.rig.rail(l).add(V(0,-.13,0)),h=low.lerp(high,e),out=f.clone().multiplyScalar(-1).add(V(0,-.25,0));this.stand(mate,w.x,w.z,w.yaw,0,[{pose:'Grip_Handle',at:h.clone().add(V(0,-.05,0)),thumb:V(0,1,0),from:out},{pose:'Grip_Handle',at:h.clone().add(V(0,-.17,0)),thumb:V(0,1,0),from:out}],.06+.14*e,true);this.inHand=h;}
  }else if(s?.do==='lay'){
   const push=job.push!,q=push.person,h=push.pose.heading,half=push.length/2,ahead=V(Math.sin(h),0,Math.cos(h)),end=V(q.x,(job.setting>0?setDown(job.setting):RIDE)+TOP,q.z).addScaledVector(ahead,PUSH.behind+.1),side=V(Math.cos(h),0,-Math.sin(h)),tube=(o:number):Grip=>({pose:'Grip_Handle',at:end.clone().addScaledVector(side,o*TRUSS.chord),thumb:ahead});this.stand(me,q.x,q.z,h,.12,[tube(-1),tube(1)],.12);
   // The other one waits at the end of the run and takes the nose.
   const x=lengthAt(p,s.length)-half;if(job.setting>0)this.stand(mate,x+.35,-.66,0,.5,this.bar(V(x+.23,setDown(job.setting)+TOP,-TRUSS.chord),V(x+.47,setDown(job.setting)+TOP,-TRUSS.chord),-1),.2);else this.rest(mate,x-.25,-.95,look({x,z:-.95},push.pose));
  }else if(s?.do==='pin'){
   const x=jointAt(p,s.joint),k=CORNERS[s.corner],o=k.side,y=REST+TRUSS.half+(k.top?1:-1)*TRUSS.chord,h=job.pin!;
   // One hand has the pin by its head end, wrist out to the side so that the hole stays in sight. Then it steadies the truss while the other one hits, and then it has the clip.
   const near:Grip=h.stage==='aim'?{pose:'Grip_Pin',at:V(x+h.at.x*o,y+h.at.y,o*PIN_HOLD),thumb:V(0,0,-o),from:V(o,.42,0)}:h.stage==='clip'?{pose:'Grip_Pin',at:this.clipAt(x,y,o),thumb:V(0,0,-o),from:V(o,.42,0)}:{pose:'Grip_Handle',at:V(x+.22*o,REST+TOP,o*TRUSS.chord),thumb:V(o,0,0),from:V(0,.3,o)};
   const far:Grip=h.stage==='aim'?{pose:'Grip_Handle',at:V(x+.5*o,REST+TOP,o*TRUSS.chord),thumb:V(-o,0,0),from:V(0,.3,o)}:{pose:'Grip_Handle',at:this.hammer.localToWorld(V(HAMMER.grip,HAMMER.y,0)),thumb:this.hammer.localToWorld(V(HAMMER.grip-1,HAMMER.y,0)).sub(this.hammer.localToWorld(V(HAMMER.grip,HAMMER.y,0))),from:V(.25*o,.25,o)};
   // The same stance on both sides of the truss, turned round: on the far side it is seen from over there.
   this.stand(me,x+.42*o,o*.74,o>0?Math.PI:0,1,[far,near],.26,true);this.stand(mate,x-.75*o,-o*.72,o>0?0:Math.PI,.9,this.bar(V(x-.75*o-.14,REST+TOP,-o*TRUSS.chord),V(x-.75*o+.14,REST+TOP,-o*TRUSS.chord),-o),.2);
  }else if(s?.do==='hook'){
   const x=job.hook!.at,y=job.bottom(x)+TRUSS.size+MOTOR.up;this.stand(me,x-.34,.62,Math.PI-.35,.05,[{pose:'Flat',at:V(x-this.motorSide,y+.04,.12),palm:V(1,0,0)},{pose:'Flat',at:V(x-this.motorSide,y-.05,.02),palm:V(1,0,0)}],.16);this.stand(mate,x+.36,-.66,-.35,.05,[{pose:'Flat',at:V(x+this.motorSide,y+.04,-.12),palm:V(-1,0,0)},{pose:'Flat',at:V(x+this.motorSide,y-.05,-.02),palm:V(-1,0,0)}],.14);
  }else if(s?.do==='lamp'){
   const w=job.light!,l=this.lamps[s.lamp],x=w.slide.at,hands=this.sides(l.tilt.localToWorld(V(-LAMP.side,0,LAMP.back)),l.tilt.localToWorld(V(LAMP.side,0,LAMP.back)));if(w.hand){const yaw=Math.PI-w.hand.aim.pan,bx=x-Math.sin(yaw)*.66,bz=-Math.cos(yaw)*.66;this.stand(me,bx,bz,yaw,.1,hands,.1);}else this.stand(me,x,.6,Math.PI,.05,hands,.12);
   this.stand(mate,x+1.5,.72,Math.PI,0,this.bar(V(x+1.38,job.rig.height(x)+TRUSS.half-TRUSS.chord,TRUSS.chord),V(x+1.64,job.rig.height(x)+TRUSS.half-TRUSS.chord,TRUSS.chord),1),.05);
  }else if(s?.do==='cable'){
   const x=job.cable!.at,y=job.rig.height(x)+TRUSS.half+TRUSS.chord;const m=Math.max(p.x0+.4,x-1.7);this.stand(me,x+.12,.58,Math.PI-.5,0,[{pose:'Grip_Pin',at:V(x-.02,y+.012,TRUSS.chord+.034),thumb:V(1,0,0)},{pose:'Grip_Pin',at:V(x+.24,y-.12,.26),thumb:V(-1,.35,-.2)}],.06);this.stand(mate,m,.66,Math.PI-.6,0,this.bar(V(m-.12,y,TRUSS.chord),V(m+.12,y,TRUSS.chord),1),.05);
  }else{
   // At the hoist control, well out from under it; the other one watches from the end.
   const live=job.hoisting&&job.working;this.stand(me,c.x,c.z+.68,Math.PI,0,[-.13,.13].map((o):Grip=>({pose:'Flat',at:V(c.x+o,1.1,c.z+.2),palm:V(0,-1,0)})) as [Grip,Grip],live?.06:.02);this.rest(mate,p.x0-1.9,2.5,look({x:p.x0-1.9,z:2.5},{x:runMiddle(p),z:0}));
  }
  this.others.forEach((a,i)=>{const list=job.walkers.filter(w=>w.during==='lay'?s?.do==='lay':s?.do!=='lay'),w=list[i],b=this.boxes[i];a.root.visible=b.visible=!!w;if(!w)return;const o=w.who;a.root.position.set(o.x,0,o.z);let turn=o.heading-a.root.rotation.y;turn=Math.atan2(Math.sin(turn),Math.cos(turn));a.root.rotation.y+=turn*Math.min(1,dt*5);this.gait.pose(a,0,1,.98);const f=a.root.rotation.y;b.position.set(o.x+Math.sin(f)*.42,.86,o.z+Math.cos(f)*.42);b.rotation.y=f;});void time;
 }
 /** Working light 1, show dark 0. */
 house(level:number){this.level=level;const k=clamp(level,0,1);this.hemi.intensity=.34+2.35*k;this.sun.intensity=.04+2.5*k;this.sky.setRGB(.012+.03*k,.016+.036*k,.024+.044*k);this.bays.color.setScalar(.02+.98*k*k);}
 get light(){return this.level;}
 beams(level:(i:number)=>number,open:number){this.lamps.forEach((l,i)=>{l.level=level(i);if(open)l.aim(this.aimOf(i),open);});}
 aimOf(i:number){const l=this.lamps[i];return {pan:Math.PI-l.pan.rotation.y,tilt:l.tilt.rotation.x};}
 /** Where a hung light lands now that it is up. */
 spotOf(i:number){return landing(this.lamps[i].lamp,this.aimOf(i));}
 follow(x:number,z:number){this.sun.target.position.set(x,0,z);this.sun.position.set(x+4.5,14,z+6);}
 dispose(){this.rig.dispose();for(const c of this.crews)c.dispose();for(const m of this.torsos)m.geometry.dispose();for(const g of [...Object.values(this.gloveArt),...this.arms])g.dispose();for(const l of this.lamps)l.spot.dispose();this.sun.shadow.dispose();disposePlantTree(this.root);disposePlantTree(this.wheelsOff);for(const g of Object.values(this.art))disposePlantTree(g);for(const t of this.textures)t.dispose();this.band.dispose();this.long.dispose();this.short.dispose();this.paint.dispose();this.kitPaint.dispose();this.skins.dispose();}
}
/** An arm one unit long from near to far end, rounded off so that two of them meet in an elbow. Drawn about a quarter as long. */
function armGeometry(from:number,to:number){const p:T.Vector2[]=[],end=(r:number,y:number,s:number)=>[1.5,1.05,.6,.2].map(a=>new T.Vector2(r*Math.cos(a),y+s*r*Math.sin(a)/.27));p.push(...end(from,-.5,-1),...end(to,.5,1).reverse());return new T.LatheGeometry(p,18);}
/** Takes one shift's things away. Kit shapes and paints are shared, so only what was made for the shift is let go. */
function drop(o:T.Object3D){o.traverse(c=>{if(c instanceof T.InstancedMesh)c.dispose();});o.removeFromParent();}
/** Two metres of warning tape at its own height, hanging a little. The sag is a morph in the model; it is
 * worked into the shape here, because three.js stops drawing altogether on a repeated mesh that still has one. */
function bandGeometry(art:T.Group){
 const o=art.getObjectByName('Tape') as T.Mesh;if(!o?.isMesh)throw Error('Warning tape art has changed: Tape');const g=o.geometry.clone(),p=g.getAttribute('position'),sag=g.morphAttributes.position?.[0];if(sag)for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+sag.getX(i)*.14,p.getY(i)+sag.getY(i)*.14,p.getZ(i)+sag.getZ(i)*.14);
 g.morphAttributes={};o.updateMatrix();return g.applyMatrix4(o.matrix);
}
/** The motor with its chain coming out of the top and its own hook holding the truss below. */
function motorParts(art:T.Group){
 const g=art.clone(true),keep=new T.Group();g.updateMatrixWorld(true);let badge:T.Mesh|null=null;const middle=.32;
 g.traverse(o=>{if(!(o instanceof T.Mesh))return;const m=o.material as T.MeshStandardMaterial,src=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()) as T.BufferGeometry;src.applyMatrix4(o.matrixWorld);src.computeBoundingBox();const b=src.boundingBox!,p=src.getAttribute('position');
  if(m.map&&b.max.z-b.min.z<.01){src.translate(.077,middle,0);badge=new T.Mesh(src,m);return;}if(b.max.y<-.42)return;// the model's own bag and loose chain
  const red=m.color.r>.2&&m.color.g<.1&&m.color.b<.1,list:number[]=[];for(let i=0;i<p.count;i+=3){const y=[0,1,2].map(k=>p.getY(i+k));if(red?Math.max(...y)<-.6:Math.min(...y)>-.5&&Math.max(...y)<-.13)list.push(i,i+1,i+2);}
  if(!list.length)return;src.setIndex(list);const part=src.toNonIndexed();src.dispose();const q=new T.MeshStandardMaterial({color:m.color.clone()});if(q.color.r+q.color.g+q.color.b<.4&&!red)q.color.multiplyScalar(1.7);part.translate(.077,red?middle+.265:middle,0);keep.add(new T.Mesh(part,q));});
 if(!badge)throw Error('Chain motor art has changed');const plate=badge as T.Mesh;return {body:paintedGeometry(keep),badge:plate.geometry,badgeMat:plate.material as T.Material};
}
/** The tall black bag at the motor's side, its mouth at the origin. */
function bagGeometry(art:T.Group){const g=art.clone(true),out=new T.Group();g.children.slice();g.traverse(o=>{if(o instanceof T.Mesh&&o.geometry.getAttribute('position').count<5000){const m=o.clone();o.updateWorldMatrix(true,false);m.matrixAutoUpdate=false;m.matrix.copy(o.matrixWorld);out.add(m);}});out.updateMatrixWorld(true);const b=new T.Box3().setFromObject(out),s=b.getSize(V(0,0,0)),wrap=new T.Group();out.position.set(-(b.min.x+b.max.x)/2,-b.max.y,-(b.min.z+b.max.z)/2);const fit=new T.Group();fit.add(out);fit.scale.set(.25/s.x,.74/s.y,.25/s.z);wrap.add(fit);return paintedGeometry(wrap);}
/** Two slings from the motor's hook round the top of the truss. GUESS: how it is fixed on. */
function slingGeometry(){const g=new T.Group(),mat=new T.MeshStandardMaterial({color:0x16191d});for(const z of [-1,1])for(const x of [-.05,.05]){const a=V(0,-.21,0),b=V(x*2.2,-MOTOR.up-.02,z*TRUSS.chord),d=b.clone().sub(a),m=new T.Mesh(new T.CylinderGeometry(.013,.013,d.length(),6),mat);m.position.copy(a).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());g.add(m);}for(const z of [-1,1]){const r=new T.Mesh(new T.TorusGeometry(.036,.012,6,14),mat);r.rotation.y=Math.PI/2;r.position.set(0,-MOTOR.up-.034,z*TRUSS.chord);r.scale.z=9;g.add(r);}return paintedGeometry(g);}
/** One chain link, a little larger than life so it reads on a phone. */
function linkGeometry(){const g=new T.TorusGeometry(.017,.0058,5,10);g.scale(1,2.05,1);return g;}
/** Joint sleeve with a dark hole through it from front to back. */
function sleeveGeometry(){const g=new T.Group(),steel=new T.MeshStandardMaterial({color:0xb9c1c9}),dark=new T.MeshStandardMaterial({color:0x07090b}),s=new T.Mesh(new T.CylinderGeometry(SLEEVE,SLEEVE,.13,18),steel);s.rotation.z=Math.PI/2;g.add(s);for(const x of [-.066,.066]){const c=new T.Mesh(new T.CylinderGeometry(SLEEVE+.004,SLEEVE+.004,.012,18),steel);c.rotation.z=Math.PI/2;c.position.x=x;g.add(c);}const h=new T.Mesh(new T.CylinderGeometry(.0155,.0155,SLEEVE*2+.004,14),dark);h.rotation.x=Math.PI/2;g.add(h);return paintedGeometry(g);}
void lerp;

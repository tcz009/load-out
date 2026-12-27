import * as T from 'three';
import {addBox} from '../forklift/forklift-rigs';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {dressSurface} from '../barrier/working-site-visuals';
import {compactPlantProp,disposePlantTree,loadPlantArt} from '../plant/native-plant';
import {landing,type Aim} from '../plant/lamp-focus';
import {makeBeamTexture,showBeamMaterial} from '../render/show-presentation';
import {buildDrumsheds} from '../truss/drumsheds-art';
import {blueprintKitAsset} from '../truss/kit-bench';
import {roomSurfaceMaterial} from '../truss/room-environment-art';
import {BAY,CHARGER,DESK,HALL,LAMPS,STAGE,STEPS,TRUSSES,TRUSS_HALF,WASHES,lampSpot,type BlockKind,type Lamp,type ShiftPlan} from './scissor-plan';
/** The hall for Lamp Focus: approved kit art only, merged and instanced so a
 * phone can carry it. Every footprint comes from scissor-plan. */
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const kit=(id:string)=>blueprintKitAsset('models/'+id+'.glb');
const URLS={truss:kit('box-3'),motor:kit('rig-chain-motor'),lamp:kit('light-profile-static'),wash:kit('light-moving-wash'),drape:kit('pipe-drape-black'),desk:kit('foh-lighting-desk'),fire:kit('site-fire-point'),exit:kit('site-exit-sign'),flight:kit('foh-sound-desk-case'),trunk:kit('signal-audio-trunk'),sub:FESTIVAL_MODEL_URLS['festival-subwoofer'],bass:FESTIVAL_MODEL_URLS['band-bass-stack'],combo:FESTIVAL_MODEL_URLS['band-guitar-combo'],wedge:FESTIVAL_MODEL_URLS['band-wedge'],drums:FESTIVAL_MODEL_URLS['band-drumkit'],mic:FESTIVAL_MODEL_URLS['band-boom-mic'],guitar:FESTIVAL_MODEL_URLS['band-guitar']} as const;
type ArtId=keyof typeof URLS;export type FocusArt=Record<ArtId,T.Group>;
export async function loadFocusArt():Promise<FocusArt>{const ids=Object.keys(URLS) as ArtId[],all=await Promise.all(ids.map(id=>loadPlantArt(URLS[id])));return Object.fromEntries(ids.map((id,i)=>[id,all[i]])) as FocusArt;}
/** Warm white for the faces; one colour family per truss for the washes. */
const LAMP_WHITE=0xffe3b8;
export class LampRig{
 readonly pan=new T.Group();readonly tilt=new T.Group();readonly cone:T.Mesh;readonly pool:T.Mesh;readonly spot:T.SpotLight;/** 0 off to 1 full */level=0;private lens:T.MeshStandardMaterial;
 constructor(readonly lamp:Lamp,art:T.Group,beam:T.Texture,disc:T.Texture,parent:T.Object3D){
  const g=art.clone(true);g.updateMatrixWorld(true);const fixed=new T.Group(),head=new T.Group();this.lens=new T.MeshStandardMaterial({color:0x9ab6c8,emissive:LAMP_WHITE,emissiveIntensity:0,roughness:.3});
  // The supplied lamp stands on its base. Hung from a truss it is the other way
  // up, so base and yoke stay put while the body tilts between the arms.
  g.traverse(o=>{if(!(o instanceof T.Mesh))return;const src=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()) as T.BufferGeometry;src.applyMatrix4(o.matrixWorld);src.translate(0,-.177,0);src.rotateZ(Math.PI);const p=src.getAttribute('position'),still:number[]=[],moves:number[]=[],glass=((o.material as T.MeshStandardMaterial).emissive?.b??0)>.05;
   for(let i=0;i<p.count;i+=3){const base=[0,1,2].every(k=>p.getY(i+k)>.11),arm=[0,1,2].every(k=>Math.abs(p.getX(i+k))>.086&&Math.abs(p.getZ(i+k))<.05);(base||arm&&!glass?still:moves).push(i,i+1,i+2);}
   for(const [list,to] of [[still,fixed],[moves,head]] as const)if(list.length){const q=src.clone();q.setIndex(list);const part=q.toNonIndexed();q.dispose();const m=new T.Mesh(part,glass?this.lens:o.material);m.castShadow=true;to.add(m);}src.dispose();});
  this.tilt.add(head);this.pan.add(fixed,this.tilt);this.pan.scale.setScalar(1.15);this.pan.position.set(lamp.x,lamp.y,lamp.z);parent.add(this.pan);addBox(parent,[.05,.12,.05],[lamp.x,lamp.y+.24,lamp.z],'#c9ced4',{metal:.7,rough:.35});
  const mat=showBeamMaterial(beam,LAMP_WHITE);this.cone=new T.Mesh(new T.CylinderGeometry(.06,1,1,28,1,true),mat);this.cone.renderOrder=5;this.cone.visible=false;
  this.pool=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:disc,color:LAMP_WHITE,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));this.pool.rotation.order='YXZ';this.pool.rotation.x=-Math.PI/2;this.pool.renderOrder=4;this.pool.visible=false;
  this.spot=new T.SpotLight(LAMP_WHITE,0,0,.07,.45,0);parent.add(this.cone,this.pool,this.spot,this.spot.target);
 }
 /** The middle of the back of the lamp, where hands go. */
 grip(out:T.Vector3){return this.tilt.localToWorld(out.set(0,-.02,-.24));}
 aim(a:Aim){
  const l=this.lamp;this.pan.rotation.y=Math.PI-a.pan;this.tilt.rotation.x=a.tilt;this.pan.updateMatrixWorld(true);
  const from=this.tilt.localToWorld(V(0,0,.21)),hit=landing(l,a),dir=V(Math.sin(a.pan)*Math.cos(a.tilt),-Math.sin(a.tilt),-Math.cos(a.pan)*Math.cos(a.tilt)),deck=Math.abs(hit.x)<STAGE.x&&hit.z>STAGE.z0+.05&&hit.z<STAGE.z1;
  // Off the stage the light goes on to the backcloth or the floor, as it would.
  const back=(STAGE.z0+.06-from.z)/dir.z,floor=(.02-from.y)/dir.y,far=deck?(STAGE.y+.03-from.y)/dir.y:hit.z<STAGE.z1&&back>0&&Math.abs(from.x+dir.x*back)<STAGE.x+.4?back:floor,to=from.clone().addScaledVector(dir,far),r=.055*far,on=this.level;
  this.cone.visible=this.pool.visible=on>.01;this.cone.position.copy(from).lerp(to,.5);this.cone.quaternion.setFromUnitVectors(V(0,1,0),dir.clone().negate());this.cone.scale.set(r,far,r);(this.cone.material as T.MeshBasicMaterial).opacity=.17*on;
  const wall=!deck&&far===back;this.pool.rotation.set(wall?0:-Math.PI/2,wall?0:-a.pan,0);this.pool.position.copy(to).addScaledVector(wall?V(0,0,1):V(0,1,0),.012);this.pool.scale.set(r*1.25,r*1.25/(wall?Math.max(.4,Math.cos(a.tilt)):Math.max(.3,Math.sin(a.tilt))),1);(this.pool.material as T.MeshBasicMaterial).opacity=.72*on;
  this.spot.position.copy(from);this.spot.target.position.copy(to);this.spot.intensity=on*3.4;this.lens.emissiveIntensity=on*3.2;
 }
}
/** A round beam with a clean edge: a focused lamp, not a glow. */
function discTexture(){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d')!,f=g.createRadialGradient(64,64,0,64,64,63);f.addColorStop(0,'rgba(255,255,255,.95)');f.addColorStop(.6,'rgba(255,255,255,.72)');f.addColorStop(.78,'rgba(255,255,255,.5)');f.addColorStop(.9,'rgba(255,255,255,.08)');f.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=f;g.fillRect(0,0,128,128);return new T.CanvasTexture(c);}
function words(text:string,color:string,w=256,h=128,size=92){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d')!;g.fillStyle=color;g.font='800 '+size+'px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(text,w/2,h/2+4,w-12);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;}
export class FocusVenue{
 readonly root=new T.Group();readonly lamps=new Map<number,LampRig>();readonly band=new T.Group();
 private hemi=new T.HemisphereLight(0xe3ecf8,0x59564f,1);readonly sun=new T.DirectionalLight(0xfff0d6,1);private sky=new T.Color();private blocks=new Map<BlockKind,T.InstancedMesh[]>();private walk=new T.Group();private spots=new Map<number,T.Group>();private marks=new Map<number,T.Group>();private bay=new T.Group();
 private ring:T.Mesh;private bull:T.Mesh;private washes:{cone:T.Mesh;color:number}[]=[];private tubes:T.MeshBasicMaterial;private players=[makeMojoCrew('performer',2),makeMojoCrew('performer',2),makeMojoCrew('performer',2)];private worklight=1;private textures:T.Texture[]=[];
 constructor(private scene:T.Scene,private art:FocusArt){
  scene.add(this.root,this.hemi,this.sun,this.sun.target);scene.background=this.sky;scene.fog=new T.Fog(0x141a22,26,60);
  this.sun.castShadow=true;Object.assign(this.sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:1,far:26});this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.normalBias=.03;
  const beam=makeBeamTexture(),disc=discTexture();this.textures.push(beam,disc);const fixed=new T.Group();
  const w=HALL.x1-HALL.x0,d=HALL.z1-HALL.z0,cz=(HALL.z0+HALL.z1)/2,plane=(pw:number,ph:number,floor:boolean)=>{const m=new T.Mesh(new T.PlaneGeometry(pw,ph),roomSurfaceMaterial('industrial',floor,pw,ph));m.receiveShadow=true;this.root.add(m);return m;};
  const floor=plane(w,d,true);floor.rotation.x=-Math.PI/2;floor.position.z=cz;(floor.material as T.MeshStandardMaterial).color.set(0xa9adb0);
  for(const [x,z,yaw,len] of [[HALL.x0,cz,Math.PI/2,d],[HALL.x1,cz,-Math.PI/2,d],[0,HALL.z0,0,w],[0,HALL.z1,Math.PI,w]] as const){const m=plane(len,HALL.h,false);m.position.set(x,HALL.h/2,z);m.rotation.y=yaw;}
  const roof=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({color:0x23292f,roughness:.95}));roof.rotation.x=Math.PI/2;roof.position.set(0,HALL.h,cz);this.root.add(roof);
  for(const s of [1,-1]){const g=buildDrumsheds('drumsheds-y',w,d,HALL.h);g.position.set(s*HALL.x0,0,HALL.z0);g.scale.x=s;this.root.add(g);}
  // ---- stage, backcloth, steps
  const sw=STAGE.x*2,sd=STAGE.z1-STAGE.z0,sz=(STAGE.z0+STAGE.z1)/2,deck=new T.Mesh(new T.BoxGeometry(sw,.12,sd),new T.MeshStandardMaterial({color:0x30343a,roughness:.8}));deck.position.set(0,STAGE.y-.06,sz);deck.receiveShadow=deck.castShadow=true;dressSurface(deck,'deck',6,3);(deck.material as T.MeshStandardMaterial).color.set(0x8a8f96);this.root.add(deck);
  addBox(fixed,[sw-.1,STAGE.y-.12,sd-.1],[0,(STAGE.y-.12)/2,sz],'#14181d',{rough:.95});for(let x=-STAGE.x+1;x<STAGE.x;x+=2)addBox(fixed,[.05,STAGE.y-.12,.03],[x,(STAGE.y-.12)/2,STAGE.z1-.04],'#59626c',{metal:.5});
  addBox(fixed,[sw,.03,.05],[0,STAGE.y+.004,STAGE.z1-.05],'#e9edf2');
  for(let i=0;i<3;i++)addBox(fixed,[STEPS.hx*2,.25*(3-i),.6],[STEPS.x,.125*(3-i),STEPS.z-STEPS.hz+.3+i*.6],'#3a4149',{metal:.3});
  const put=(id:ArtId,x:number,y:number,z:number,yaw=0,sx=1,sy=1,sz2=1,pitch=0)=>{const g=art[id].clone(true),b=new T.Box3().setFromObject(g),c=b.getCenter(V(0,0,0)),o=new T.Group();g.position.set(-c.x,-b.min.y,-c.z);o.add(g);o.position.set(x,y,z);o.rotation.set(pitch,yaw,0,'YXZ');o.scale.set(sx,sy,sz2);return o;};
  for(let i=0;i<7;i++)fixed.add(put('drape',-6+i*2,.9,STAGE.z0-.14,0,1.02,2.35,1.6));
  fixed.add(put('bass',-4.5,STAGE.y,-7.6),put('combo',4.2,STAGE.y,-7.6),put('combo',4.9,STAGE.y,-7.6));for(const x of [-3.1,0,3.1])fixed.add(put('wedge',x,STAGE.y,-3.05,Math.PI));
  // ---- roof steel, trusses, motors
  for(const t of ['A','B','C'] as const){const {z,bottom}=TRUSSES[t];for(let i=0;i<TRUSS_HALF*2/3;i++){const g=art.truss.clone(true);g.position.set(-TRUSS_HALF+1.5+i*3,bottom,z);fixed.add(g);}
   for(const x of [-3.9,3.9]){const top=bottom+.34;const m=art.motor.clone(true),o=new T.Group();m.rotation.z=Math.PI/2;o.add(m);o.position.set(x,top+.62,z);fixed.add(o);addBox(fixed,[.03,HALL.h-top-.8,.03],[x,(HALL.h+top+.8)/2,z],'#aeb6bf',{metal:.8,rough:.3});addBox(fixed,[.05,.3,.05],[x,top+.14,z],'#23282e');}}
  // ---- round the walls
  addBox(fixed,[DESK.hx*2,.06,DESK.hz*2],[DESK.x,.86,DESK.z],'#1c2229');for(const x of [-1,1])for(const z of [-1,1])addBox(fixed,[.07,.84,.07],[DESK.x+x*(DESK.hx-.1),.42,DESK.z+z*(DESK.hz-.1)],'#4b545e',{metal:.5});fixed.add(put('desk',-.5,.89,DESK.z,Math.PI));fixed.add(put('trunk',1.25,.89,DESK.z));
  addBox(fixed,[CHARGER.hx*2,1.15,CHARGER.hz*2],[CHARGER.x,.575,CHARGER.z],'#27323d',{metal:.35});addBox(fixed,[.02,.3,.44],[CHARGER.x-CHARGER.hx-.012,.86,CHARGER.z],'#55e08a');
  addBox(fixed,[4.6,3.9,.1],[4.8,1.95,HALL.z1-.08],'#5c6771',{metal:.45});for(let y=.3;y<3.8;y+=.35)addBox(fixed,[4.5,.03,.05],[4.8,y,HALL.z1-.15],'#3d464e');
  fixed.add(put('fire',-10.4,0,8.6,Math.PI/2),put('exit',-10.3,0,14.4,Math.PI/2));
  this.tubes=new T.MeshBasicMaterial({color:0xffffff});const tube=new T.InstancedMesh(new T.BoxGeometry(.18,.05,1.7),this.tubes,12),mm=new T.Matrix4();for(let i=0;i<12;i++){mm.makeTranslation([-7.2,0,7.2][i%3],HALL.h-.75,-6.5+Math.floor(i/3)*6.6);tube.setMatrixAt(i,mm);}this.root.add(tube);
  // ---- painted floor
  this.frame(this.bay,BAY.x,BAY.z,2.75,1.75,'#47d07c');fixed.add(this.bay);
  this.root.add(fixed);compactPlantProp(fixed,true);fixed.traverse(o=>{if(o instanceof T.Mesh)o.receiveShadow=o.castShadow=true;});
  // ---- lamps, their floor spots and stage marks
  for(const l of LAMPS){
   this.lamps.set(l.id,new LampRig(l,art.lamp,beam,disc,this.root));
   const s=lampSpot(l),g=new T.Group();this.frame(g,s.x,s.z,1.62,2.5,'#ffce49');const n=new T.Mesh(new T.PlaneGeometry(.9,.45),new T.MeshBasicMaterial({map:this.keep(words(String(l.id),'#ffce49')),transparent:true,depthWrite:false}));n.rotation.x=-Math.PI/2;n.position.set(s.x,.03,s.z-1.62);g.add(n);
   for(const x of [-1,1]){const a=addBox(g,[.07,.012,.42],[s.x+x*.13,.016,s.z],'#ffce49');a.rotation.y=x*.7;}this.spots.set(l.id,g);this.root.add(g);compactPlantProp(g,true);
   const m=new T.Group();for(const a of [Math.PI/4,-Math.PI/4]){const q=addBox(m,[.52,.008,.075],[l.mark.x,STAGE.y+.008,l.mark.z],'#ffffff');q.rotation.y=a;q.castShadow=false;}const k=new T.Mesh(new T.PlaneGeometry(.5,.25),new T.MeshBasicMaterial({map:this.keep(words(String(l.id),'#ffffff')),transparent:true,depthWrite:false}));k.rotation.x=-Math.PI/2;k.position.set(l.mark.x,STAGE.y+.012,l.mark.z+.42);m.add(k);this.marks.set(l.id,m);this.root.add(m);
  }
  const ringMat=()=>new T.MeshBasicMaterial({color:0xffce49,transparent:true,opacity:.95,depthWrite:false,toneMapped:false});this.ring=new T.Mesh(new T.RingGeometry(.93,1,56),ringMat());this.bull=new T.Mesh(new T.RingGeometry(.86,1,40),ringMat());for(const m of [this.ring,this.bull]){m.rotation.x=-Math.PI/2;m.renderOrder=6;m.visible=false;this.root.add(m);}
  // ---- colour washes for the finish
  const wash=new T.Group();for(const q of WASHES){const y=TRUSSES[q.truss].bottom,g=art.wash.clone(true);g.position.set(q.x,y-.2,TRUSSES[q.truss].z);g.rotation.y=Math.PI;wash.add(g);const c=new T.Mesh(new T.CylinderGeometry(.05,1,1,20,1,true),showBeamMaterial(beam,q.color)),from=V(q.x,y-.3,TRUSSES[q.truss].z),to=V(q.x*.62,STAGE.y+.02,-5.6),dir=from.clone().sub(to),len=dir.length();c.position.copy(from).lerp(to,.5);c.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());c.scale.set(1.25,len,1.25);c.visible=false;c.renderOrder=5;this.root.add(c);this.washes.push({cone:c,color:q.color});}
  this.root.add(wash);compactPlantProp(wash,true);
  // ---- cases and stacks: one instanced set for each kind
  const stack=(kind:BlockKind,parts:T.Object3D[])=>{const g=new T.Group();g.add(...parts);compactPlantProp(g,false);this.blocks.set(kind,g.children.map(o=>{const m=o as T.Mesh,i=new T.InstancedMesh(m.geometry,m.material as T.Material,24);i.castShadow=i.receiveShadow=true;i.frustumCulled=false;i.count=0;this.root.add(i);return i;}));};
  stack('case',[put('flight',0,0,0),put('flight',0,.472,0)]);stack('low',[put('flight',0,0,0)]);stack('tall',[0,1,2].map(i=>put('trunk',0,i*.34,0)));stack('sub',[0,1].map(i=>put('sub',0,i*.81,0)));
  const bearers=new T.Group();for(const x of [-1.1,1.1])addBox(bearers,[.08,.08,.68],[x,.04,0],'#8a6a45');stack('truss',[bearers,...[0,1,2,3].map(i=>put('truss',0,.08+(i>>1)*.34,(i%2?1:-1)*.172))]);
  this.root.add(this.walk);this.cast(put);this.root.add(this.band);this.band.visible=false;this.house(1);
 }
 private keep(t:T.Texture){this.textures.push(t);return t;}
 /** A taped outline on the floor. */
 private frame(g:T.Group,x:number,z:number,w:number,d:number,color:string){for(const [bx,bz,bw,bd] of [[0,-d/2,w,.07],[0,d/2,w,.07],[-w/2,0,.07,d],[w/2,0,.07,d]]){const m=addBox(g,[bw,.01,bd],[x+bx,.012,z+bz],color);m.castShadow=false;}}
 /** The band, each on the mark the player's lamp was pointed at. */
 private cast(put:(id:ArtId,x:number,y:number,z:number,yaw?:number)=>T.Group){
  const people=this.players.flatMap(p=>p.actors);LAMPS.forEach((l,i)=>{const a=people[i],g=new T.Group();g.name='act-'+l.id;const x=l.mark.x,z=l.mark.z,drum=l.id===6;a.root.position.set(x,STAGE.y+(drum?-.18:0),z-(drum?.72:.05));g.add(a.root);
   if(drum){const k=put('drums',x,STAGE.y,z);compactPlantProp(k,false);g.add(k);a.pose(0,false,.9,1,.92);}
   else if(l.id===3||l.id===5){const k=put('guitar',x+.02,STAGE.y+.72,z+.17,Math.PI*0);k.rotation.z=l.id===3?1.05:-1.05;k.position.x+=l.id===3?.18:-.18;compactPlantProp(k,false);g.add(k);a.pose(0,false,0,1,1.0,{hands:[V(-.2,1.02,.24),V(.2,1.02,.24)]});}
   else{const k=put('mic',x,STAGE.y,z+.5);compactPlantProp(k,false);g.add(k);a.pose(0,false,0,1,1.35,{hands:[V(-.16,1.2,.3),V(.16,1.2,.3)]});}
   g.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=false;});this.band.add(g);});
 }
 /** Put this shift's props out and paint its walkway. */
 layout(shift:ShiftPlan){
  const n=new Map<BlockKind,number>(),m=new T.Matrix4();for(const b of shift.blocks){const i=n.get(b.kind)??0;n.set(b.kind,i+1);m.makeRotationY(b.yaw??0);m.setPosition(b.x,0,b.z);for(const s of this.blocks.get(b.kind)!)s.setMatrixAt(i,m);}
  for(const [k,list] of this.blocks)for(const s of list){s.count=n.get(k)??0;s.visible=s.count>0;s.instanceMatrix.needsUpdate=true;}
  for(const c of [...this.walk.children])disposePlantTree(c);const w=shift.walk;if(!w)return;
  const g=new T.Group(),len=Math.hypot(w.to.x-w.from.x,w.to.z-w.from.z),yaw=Math.atan2(w.to.x-w.from.x,w.to.z-w.from.z);for(const s of [-1,1])addBox(g,[.07,.01,len+1],[s*.55,.012,0],'#f0f3f6').castShadow=false;for(let z=-len/2;z<len/2;z+=.9)addBox(g,[.8,.008,.38],[0,.01,z+.45],'#4aa873').castShadow=false;
  g.position.set((w.from.x+w.to.x)/2,0,(w.from.z+w.to.z)/2);g.rotation.y=yaw;const inner=new T.Group();inner.add(...[...g.children]);compactPlantProp(inner,true);g.add(inner);this.walk.add(g);inner.traverse(o=>{if(o instanceof T.Mesh)o.receiveShadow=true;});
 }
 /** Which lamp's floor spot and stage mark are live. */
 target(id:number|null,shift:ShiftPlan){for(const [n,g] of this.spots)g.visible=n===id;for(const [n,g] of this.marks)g.visible=shift.lamps.includes(n);}
 /** Rings round the mark while a lamp is in hand: green once the beam is close enough. */
 rings(l:Lamp|null,shift:ShiftPlan,miss:number,time:number,still:boolean){this.ring.visible=this.bull.visible=!!l;if(!l)return;const good=miss<=shift.spot,ok=miss<=shift.ring,c=good?0x5df08a:ok?0xffce49:0xff8a5c;for(const [m,r,y] of [[this.ring,shift.ring,.02],[this.bull,shift.spot,.024]] as const){m.position.set(l.mark.x,l.deck+y,l.mark.z);const k=still?1:1+.03*Math.sin(time*5);m.scale.set(r*k,r*k,1);(m.material as T.MeshBasicMaterial).color.set(c);}}
 /** House lights: 1 working light, 0 show dark. */
 house(level:number){this.worklight=level;const k=clamp(level,0,1);this.hemi.intensity=.16+2.0*k;this.sun.intensity=.03+2.1*k;this.sky.setRGB(.012+.03*k,.016+.04*k,.026+.05*k);(this.scene.fog as T.Fog).color.copy(this.sky);this.tubes.color.setScalar(.06+.94*k);this.sun.castShadow=k>.2;}
 get light(){return this.worklight;}
 /** Colour washes, one after another across the rig. */
 wash(level:number){this.washes.forEach((w,i)=>{const o=clamp(level*this.washes.length*.6-i*.6,0,1);w.cone.visible=o>.01;(w.cone.material as T.MeshBasicMaterial).opacity=.12*o;});this.hemi.color.setHex(level>.05?0x9fb4ff:0xe3ecf8);}
 /** Bring on the players whose lamps are focused. */
 show(ids:readonly number[]){this.band.visible=ids.length>0;for(const l of LAMPS){const g=this.band.getObjectByName('act-'+l.id);if(g)g.visible=ids.includes(l.id);}for(const g of this.marks.values())g.visible=ids.length===0;for(const g of this.spots.values())g.visible=false;}
 dance(time:number,level:number){this.players.flatMap(p=>p.actors).forEach((a,i)=>{const l=LAMPS[i];if(l.id===6)return;const base=STAGE.y;a.root.position.y=base+Math.abs(Math.sin(time*3.6+i))*.025*level;a.root.rotation.y=Math.sin(time*.9+i*1.7)*.18*level;});}
 follow(x:number,z:number){this.sun.target.position.set(x,0,z);this.sun.position.set(x+5,14,z+6);}
 dispose(){for(const p of this.players)p.dispose();for(const list of this.blocks.values())for(const m of list)m.dispose();for(const l of this.lamps.values())l.spot.dispose();this.sun.shadow.dispose();disposePlantTree(this.root);for(const g of Object.values(this.art))disposePlantTree(g);for(const t of this.textures)t.dispose();}
}

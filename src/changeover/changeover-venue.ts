import * as T from 'three';
import {addBox} from '../forklift/forklift-rigs';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {addFestivalTreeline,dressSurface} from '../barrier/working-site-visuals';
import {compactPlantProp,disposePlantTree,loadPlantArt} from '../plant/native-plant';
import {audienceMesh,type AudiencePosition} from '../render/event-scenery';
import {weldStatic} from '../render/scene-performance';
import {blueprintKitAsset} from '../truss/kit-bench';
import {DISTRO,FANS,BAY,BLOCK_SIZE,BOX,CASES,KIT_CASES,MC,OPENING,SOCKETS,STAGE,TRUSS,WING,type ShiftPlan,type SocketId} from './changeover-plan';
import {at} from '../plant/forklift-motion';
import {actName} from './changeover-show';
/** The festival stage from the crew's side: deck, wing, front of house and the
 * crowd. Approved kit art only; every footprint comes from changeover-plan. */
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u;
const kit=(id:string)=>blueprintKitAsset('models/'+id+'.glb'),band=(id:string)=>PUBLIC_BASE_URL+'assets/festival-kit/models/'+id+'.glb';
const URLS={
 truss:kit('box-3'),wash:kit('light-moving-wash'),drape:kit('pipe-drape-black'),flight:kit('foh-sound-desk-case'),trunk:kit('signal-audio-trunk'),stagebox:kit('control-digital-stagebox'),barrier:kit('mojo-front-barrier'),
 line:band('festival-line-array'),sub:band('festival-subwoofer'),top:band('festival-big-top'),van:band('festival-burger-van'),bar:band('festival-bar-marquee'),distro:band('power-stage-distro'),
 mic:band('band-boom-mic'),wedge:band('band-wedge'),pedals:band('band-pedalboard'),keys:band('band-keyboard'),keystand:band('band-keyboard-stand'),throne:band('band-drum-throne'),kit:band('band-drumkit'),guitar:band('band-guitar'),combo:band('band-guitar-combo'),bass:band('band-bass-stack'),
 kick:band('band-kick'),'floor-tom':band('band-floor-tom'),'rack-tom':band('band-rack-tom'),snare:band('band-snare'),'hi-hat':band('band-hi-hat'),crash:band('band-crash'),
 'case-mic':band('band-mic-case'),'case-pedals':band('band-pedal-case'),'case-wedge':band('band-wedge-case'),'case-drum':band('band-drum-case'),'case-tom':band('band-tom-case'),'case-cymbal':band('band-cymbal-case'),
 riser:band('stage-rolling-riser'),steps:band('stage-riser-steps'),tape:band('stage-marking-tape'),board:band('stage-running-order-board'),cart:band('stage-lighting-cart'),skirt:band('stage-riser-skirt-hung'),'skirt-roll':band('stage-riser-skirt-rolled'),fan:band('stage-fan'),mover:band('v3-light-hybrid-pro'),
} as const;
export type ArtId=keyof typeof URLS;export type ChangeArt=Record<ArtId,T.Group>;
/** Approved models only: one missing model stops the job, and nothing is faked. */
export async function loadChangeArt():Promise<ChangeArt>{
 const ids=Object.keys(URLS) as ArtId[],list=await Promise.all(ids.map(id=>loadPlantArt(URLS[id])));
 return Object.fromEntries(ids.map((id,i)=>[id,list[i]])) as ChangeArt;
}
/** All a model's plain paints in one piece, so a mic is one thing to draw and not six. */
export function oneCoat(o:T.Object3D){for(const m of weldStatic([o],o))m.name='One coat';const bare:T.Object3D[]=[];o.traverse(m=>{if(m instanceof T.Mesh&&m.layers.mask===0)bare.push(m);});for(const m of bare){(m as T.Mesh).geometry.dispose();m.removeFromParent();}}
/** One copy of a model, base centred on the floor, drawn in as few pieces as its paints allow. */
export class Stock<K extends string=ArtId>{
 private made=new Map<K,T.Group>();constructor(readonly art:Record<K,T.Group>){}
 take(id:K):T.Group{
  let g=this.made.get(id);if(!g){const a=this.art[id],b=new T.Box3().setFromObject(a),c=b.getCenter(V()),o=new T.Group();a.position.sub(V(c.x,b.min.y,c.z));o.add(a);compactPlantProp(o,true);o.traverse(m=>{if(m instanceof T.Mesh)m.castShadow=m.receiveShadow=true;});oneCoat(o);g=o;this.made.set(id,g);}
  return g.clone(true);
 }
 /** One named part of a model, on its own origin. */
 part(id:K,name:string){const o=this.art[id].getObjectByName(name);if(!(o instanceof T.Mesh))throw Error(name+' not found in the approved '+id+' model');return o;}
 put(id:K,x:number,y:number,z:number,yaw=0,sx=1,sy=1,sz=1){const g=this.take(id);g.position.set(x,y,z);g.rotation.y=yaw;g.scale.set(sx,sy,sz);return g;}
 dispose(){for(const g of this.made.values())disposePlantTree(g);for(const g of Object.values<T.Group>(this.art))disposePlantTree(g);}
}
export function canvasTexture(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d')!);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;}
/** Where each socket is on the tilted plate of the stage box. */
const PLATE={w:.68,h:.36,y:.62,tilt:.95} as const;
export function socketSpot(i:number){const u=(i%4-1.5)*.16,v=(.5-(i>>2))*.16+.012,c=Math.cos(PLATE.tilt),n=Math.sin(PLATE.tilt);return V(BOX.x+u,PLATE.y+v*c,BOX.z-v*n+.02);}
export const TAPE_GREEN='#35d96b',BAY_YELLOW='#ffce49';
/** Light for each shift: afternoon, low sun, and dusk. */
const MOODS={1:{top:0x3f86c9,low:0xcfe4f2,sun:0xfff1d8,hemi:2.15,key:2.5,from:[7,13,9]},2:{top:0x4a7db4,low:0xffdcae,sun:0xffd09a,hemi:1.75,key:2.6,from:[-9,8,12]},3:{top:0x16254c,low:0xd98f6e,sun:0xffb48a,hemi:1.7,key:1.8,from:[-10,7,12]}} as const;
/** Working lights: over the stage until the go, and in the wing for as long as there is work there. */
const WORK={1:{stage:0,wing:14},2:{stage:10,wing:34},3:{stage:46,wing:52}} as const;
type Lid={hinge:T.Group;open:number;want:number};
export class ChangeVenue{
 readonly root=new T.Group();/** built again for each shift */readonly set=new T.Group();readonly rig=new T.Group();readonly crowd:ReturnType<typeof audienceMesh>;
 private hemi=new T.HemisphereLight(0xe8f1ff,0x6b6258,2);readonly sun=new T.DirectionalLight(0xffffff,2.4);private sky:T.Mesh;private lids=new Map<string,Lid>();private textures:T.Texture[]=[];private bay=new T.Group();private mood:(typeof MOODS)[1|2|3]=MOODS[1];private bulbs:(typeof WORK)[1|2|3]=WORK[1];private work=[new T.PointLight(0xfff0d6,0,15,1.7),new T.PointLight(0xffe6bd,0,17,1.7)] as const;private lamps:T.MeshBasicMaterial;private plate:T.Mesh;private plugs=new Map<SocketId,T.Mesh>();private leds=new Map<SocketId,T.MeshBasicMaterial>();
 constructor(private scene:T.Scene,private stock:Stock){
  scene.add(this.root,this.hemi,this.sun,this.sun.target);scene.fog=new T.Fog(0xcfe4f2,34,95);this.root.add(this.set,this.rig,...this.work);this.work[0].position.set(.5,5.4,.4);this.work[1].position.set(13.6,4.6,-.4);
  this.sun.castShadow=true;Object.assign(this.sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:1,far:34});this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.normalBias=.03;
  const dome=new T.SphereGeometry(88,24,12);dome.setAttribute('color',new T.BufferAttribute(new Float32Array(dome.attributes.position.count*3),3));this.sky=new T.Mesh(dome,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,fog:false,depthWrite:false,toneMapped:false}));this.sky.renderOrder=-5;this.root.add(this.sky);
  const still=new T.Group(),put=(...a:Parameters<Stock['put']>)=>{const g=stock.put(...a);still.add(g);return g;},y0=-STAGE.drop,box=(s:[number,number,number],p:[number,number,number],c:string,o={})=>addBox(still,s,p,c,o);
  // ---- stage and wing: one black deck, with the ground a metre and a half below
  const w=WING.x1-STAGE.x0+1.2,d=STAGE.z1-STAGE.z0+.7,cx=(WING.x1+STAGE.x0)/2,cz=(STAGE.z0+STAGE.z1)/2-.1,floor=new T.Mesh(new T.BoxGeometry(w,.12,d),new T.MeshStandardMaterial({color:0xffffff,roughness:.85}));floor.position.set(cx,-.06,cz);floor.receiveShadow=true;dressSurface(floor,'deck',14,5);(floor.material as T.MeshStandardMaterial).color.set(0x77706c);this.root.add(floor);
  box([w,STAGE.drop-.12,.06],[cx,y0/2-.06,STAGE.z1+.2],'#15181c',{rough:.95});box([STAGE.x1-STAGE.x0,.03,.07],[(STAGE.x0+STAGE.x1)/2,.006,STAGE.z1-.06],'#eef2f5');
  const ground=new T.Mesh(new T.PlaneGeometry(130,110),new T.MeshStandardMaterial({color:0xffffff}));ground.rotation.x=-Math.PI/2;ground.position.set(0,y0,30);ground.receiveShadow=true;dressSurface(ground,'grass',26,22);this.root.add(ground);
  // ---- black drape at the back, down the far side, and either side of the way on
  const drape=(x:number,z:number,yaw:number,wide=1,tall=2.55)=>{const g=put('drape',x,0,z,yaw,wide,tall,1.6);return g;};
  for(let x=STAGE.x0+.9;x<WING.x1+.4;x+=2)drape(x,STAGE.z0-.12,0,1.02);for(let z=STAGE.z0+1;z<STAGE.z1-1;z+=2)drape(STAGE.x0-.1,z,Math.PI/2,1.02);drape(6.9,OPENING.z1+1.45,Math.PI/2,1.4);
  for(let z=STAGE.z0+1;z<STAGE.z1;z+=2)drape(WING.x1+.3,z,Math.PI/2,1.02);
  // The wing's crowd side is a rail and a low skirt, so daylight comes in and the show can be seen from it.
  for(let x=WING.x0+.2;x<=WING.x1+.2;x+=1.75)box([.05,1.1,.05],[x,.55,WING.z1+.1],'#8d979f',{metal:.7,rough:.35});for(const y of [.55,1.08])box([WING.x1-WING.x0,.05,.05],[(WING.x0+WING.x1)/2,y,WING.z1+.1],'#aab3ba',{metal:.7,rough:.35});
  // ---- cable run, distro, stage box
  put('distro',DISTRO.x,0,DISTRO.z,DISTRO.yaw);box([.6,.5,.42],[BOX.x,.25,BOX.z],'#1b1f24',{rough:.7});for(const s of [-1,1])box([.02,.5,.44],[BOX.x+s*.3,.25,BOX.z],'#aab3ba',{metal:.7,rough:.35});still.add(stock.put('stagebox',BOX.x,.5,BOX.z-.1,0,1.1,1,.55));
  const plate=canvasTexture(1024,544,c=>{c.fillStyle='#12161b';c.fillRect(0,0,1024,544);c.strokeStyle='#59626c';c.lineWidth=10;c.strokeRect(8,8,1008,528);c.textAlign='center';SOCKETS.forEach((s,i)=>{const x=512+(i%4-1.5)*241,y=272-(.5-(i>>2))*241-18;c.fillStyle='#3a424b';c.beginPath();c.arc(x,y,62,0,7);c.fill();c.fillStyle='#050608';c.beginPath();c.arc(x,y,44,0,7);c.fill();c.fillStyle='#d9b45a';for(const a of [1.57,3.7,5.7]){c.beginPath();c.arc(x+Math.cos(a)*20,y+Math.sin(a)*20,8,0,7);c.fill();}c.fillStyle=s.id==='M1'?'#ff8f7a':'#f3f6fa';c.font='800 46px system-ui';c.fillText(s.id==='M1'?'MC · LIVE':s.name,x,y+108);});});this.textures.push(plate);
  this.plate=new T.Mesh(new T.PlaneGeometry(PLATE.w,PLATE.h),new T.MeshStandardMaterial({map:plate,roughness:.6}));this.plate.position.set(BOX.x,PLATE.y,BOX.z+.02);this.plate.rotation.x=-PLATE.tilt;this.root.add(this.plate);
  SOCKETS.forEach((s,i)=>{const p=socketSpot(i),led=new T.MeshBasicMaterial({color:0x223}),dot=new T.Mesh(new T.CircleGeometry(.008,12),led);dot.rotation.x=-PLATE.tilt;dot.position.copy(p).add(V(.055,.034,.012));this.leds.set(s.id,led);const plug=new T.Mesh(new T.CylinderGeometry(.026,.03,.07,14).translate(0,.035,0),new T.MeshStandardMaterial({color:0xb9c2ca,metalness:.8,roughness:.3}));plug.position.copy(p);plug.rotation.x=Math.PI/2-PLATE.tilt;plug.visible=false;this.plugs.set(s.id,plug);this.root.add(dot,plug);});
  // ---- front of house: subs, pit barrier, crowd, tents, trees
  for(const s of [-1,1])for(let i=0;i<3;i++)put('sub',s*(8.9+(i%2)*1.28),y0+(i>>1)*.82,5.1,0);for(let i=0;i<20;i++)put('barrier',-10.9+i*1.15,y0,6.6,Math.PI);
  put('top',-13,y0,47,0,1.25,1.1,1.25);put('van',9,y0,37,Math.PI);put('bar',20,y0,39,Math.PI);
  const trees=new T.Group();trees.position.set(0,y0,22);trees.scale.set(1.2,1.5,1);this.root.add(trees);addFestivalTreeline(trees as unknown as T.Scene);
  const people:AudiencePosition[]=[];for(let row=0;row<13;row++)for(let i=0;i<18;i++){const a=Math.sin(row*127.1+i*311.7)*43758.5,q=a-Math.floor(a);if(q>.9)continue;people.push({position:V(-12.4+i*1.45+(row%2)*.7+(q-.5)*.8,y0,7.9+row*1.15+(q*7%1-.5)*.7),seated:false,yaw:Math.PI+(q-.5)*.5});}
  this.crowd=audienceMesh(people,2607,'field');this.crowd.reveal(1);this.crowd.group.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=false;o.receiveShadow=false;}});this.root.add(this.crowd.group);
  // ---- overhead: two trusses, washes and the hung speakers. Out of the way of the high view.
  const up=new T.Group();for(const z of [TRUSS.back,TRUSS.front])for(let i=0;i<5;i++)up.add(stock.put('truss',-6+i*3,6.3,z));for(const x of [-6.9,6.9])for(let k=0;k<2;k++){const g=stock.put('truss',x,0,z4(k),0);g.rotation.z=Math.PI/2;g.position.y=3.1;g.scale.x=2.08;up.add(g);}
  this.lamps=new T.MeshBasicMaterial({color:0x9ab6c8,toneMapped:false});for(let i=0;i<8;i++)for(const z of [TRUSS.back,TRUSS.front]){const g=stock.put('wash',-5.6+i*1.6,5.92,z);g.rotation.x=Math.PI;g.position.y=6.28;g.scale.setScalar(1.25);up.add(g);}
  for(const s of [-1,1])for(let i=0;i<7;i++){const g=stock.put('line',s*9.3,5.7-i*.47-i*i*.012,4.6-i*i*.022);g.rotation.x=i*.055;up.add(g);}
  this.rig.add(up);weldStatic([up],this.rig);
  // Leave lights glowing where the lamps are, so the rig reads as live from the deck.
  const lens=new T.InstancedMesh(new T.CircleGeometry(.1,14),this.lamps,16),m=new T.Matrix4(),q=new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2,0,0));for(let i=0;i<16;i++){m.compose(V(-5.6+(i>>1)*1.6,5.8,i%2?TRUSS.front:TRUSS.back),q,V(1,1,1));lens.setMatrixAt(i,m);}this.rig.add(lens);
  // Blowers either side of the drum mark, turned in on the act.
  for(const f of FANS)put('fan',f.x,0,f.z,f.yaw);
  this.root.add(still);weldStatic([still],this.root);
 }
 private tape(g:T.Object3D,x:number,z:number,w:number,d:number,color:string,yaw=0){const m=addBox(g as T.Group,[w,.006,d],[x,.006,z],color);m.rotation.y=yaw;m.castShadow=false;m.receiveShadow=true;return m;}
 /** A taped mark from the kit, green for the next act. */
 private green:T.MeshStandardMaterial|null=null;
 private mark(name:string,x:number,z:number,yaw:number,size:number){const from=this.stock.part('tape',name);if(!this.green){this.green=(from.material as T.MeshStandardMaterial).clone();this.green.color.set(TAPE_GREEN);}const m=new T.Mesh(from.geometry,this.green);m.position.set(x,.004,z);m.rotation.y=yaw;m.scale.set(size,1,size);m.receiveShadow=true;return m;}
 /** A case that opens: the lid is the top of the supplied model, hinged at its back edge. */
 private lidded(id:ArtId,name:string,x:number,z:number,yaw:number){
  const g=this.stock.put(id,x,0,z,yaw),b=new T.Box3().setFromObject(this.stock.take(id)),h=b.max.y,cut=h*.68,hinge=new T.Group();hinge.position.set(0,cut,b.min.z);
  g.traverse(o=>{if(!(o instanceof T.Mesh))return;const src=o.geometry as T.BufferGeometry,p=src.getAttribute('position'),n=src.index,low:number[]=[],top:number[]=[];for(let i=0;i<(n?.count??p.count);i+=3){const t=[0,1,2].map(k=>n?n.getX(i+k):i+k);(t.reduce((s,k)=>s+p.getY(k),0)/3<cut?low:top).push(...t);}
   const a=src.clone(),c=src.clone();a.setIndex(low);c.setIndex(top);c.translate(0,-cut,-b.min.z);o.geometry=a;const lid=new T.Mesh(c,o.material);lid.castShadow=true;hinge.add(lid);});
  g.add(hinge);const inside=addBox(g,[(b.max.x-b.min.x)*.92,.02,(b.max.z-b.min.z)*.9],[0,cut*.45,0],'#22262c',{rough:1});inside.receiveShadow=true;
  this.lids.set(name,{hinge,open:0,want:0});this.set.add(g);
 }
 openLid(name:string|null){for(const [k,l] of this.lids)l.want=k===name?1:0;}
 lidShut(name:string){const l=this.lids.get(name);return !l||l.open<.06;}
 /** Put out everything this shift needs that never moves. */
 layout(s:ShiftPlan){
  for(const c of [...this.set.children])disposePlantTreeShallow(c);this.set.clear();this.lids.clear();this.bay=new T.Group();
  for(const c of CASES)this.lidded(('case-'+c.kind) as ArtId,'case:'+c.kind,c.x,c.z,c.hz>c.hx?-Math.PI/2:0);
  if(s.risersOff.length)for(const c of KIT_CASES)if(c.id!=='hardware')this.lidded(('case-'+c.id) as ArtId,'kitcase:'+c.id,c.x,c.z,-Math.PI/2);
  const still=new T.Group();for(const b of s.blocks){const n=b.kind==='low'?1:b.kind==='case'?2:3,h=b.kind==='tall'?.34:.472;for(let i=0;i<n;i++)still.add(this.stock.put(b.kind==='tall'?'trunk':'flight',b.x,i*h,b.z,b.yaw??0));}
  if(s.mc)still.add(this.stock.put('mic',MC.x,0,MC.z,0));
  // ---- tape: green for the next act, yellow for the bay the old riser goes to
  const tape=new T.Group();for(const r of [...s.risersOn,...s.prop?[s.prop]:[]])for(const [i,[sx,sz]] of ([[1,1],[1,-1],[-1,-1],[-1,1]] as const).entries()){const c=at(r.to,sx*(r.body.hx+.05),sz*(r.body.hz+.05));tape.add(this.mark('Mark_Corner',c.x,c.z,r.to.heading+Math.PI+i*Math.PI/2,2));}
  for(const i of s.set)tape.add(this.mark('Mark_Cross',i.x,i.z,Math.PI/4,2.2));
  if(s.risersOff.length){const b=s.risersOff[0].body,hx=b.hz+.25,z0=BAY.z-b.hx-.98-.2,z1=BAY.z+b.hx+.25;for(const z of [z0,z1])this.tape(tape,BAY.x,z,hx*2,.08,BAY_YELLOW);for(const x of [-1,1])this.tape(tape,BAY.x+x*hx,(z0+z1)/2,.08,z1-z0,BAY_YELLOW);}
  // The running order: fictional acts, the times from the plan.
  const sheet=canvasTexture(420,594,c=>{c.fillStyle='#fbfaf4';c.fillRect(0,0,420,594);c.fillStyle='#17191d';c.font='800 34px system-ui';c.fillText('RUNNING ORDER',26,58);c.font='600 22px system-ui';let y=110;for(const [t,n,f] of [[s.board.start,actName(s.off)+' off',0],['',s.board.minutes+' min changeover',1],[s.board.end,actName(s.on)+' on',0],['','Riser '+s.board.riser,1]] as const){c.fillStyle=f?'#ffe27a':'#e9ecef';c.fillRect(20,y-28,380,62);c.fillStyle='#17191d';c.fillText(t,30,y+10);c.fillText(n,t?112:30,y+10);y+=82;}});this.textures.push(sheet);
  const rest=s.blocks[0],board=this.stock.art.board.clone(true);board.traverse(o=>{if(o instanceof T.Mesh&&(o.material as T.Material).name==='BoardFace')o.material=new T.MeshStandardMaterial({map:sheet,roughness:.9});});board.position.set(rest.x-.35,BLOCK_SIZE[rest.kind].h,rest.z-.1);board.rotation.y=-2.4;board.scale.setScalar(1.25);this.set.add(board);
  this.set.add(still,tape);weldStatic([still,tape],this.set);
  this.mood=MOODS[s.id];this.bulbs=WORK[s.id];const top=new T.Color(this.mood.top),low=new T.Color(this.mood.low),c=new T.Color(),g=this.sky.geometry,p=g.attributes.position,k=g.attributes.color as T.BufferAttribute;for(let i=0;i<p.count;i++){c.copy(low).lerp(top,clamp(p.getY(i)/50,0,1)**.65);k.setXYZ(i,c.r,c.g,c.b);}k.needsUpdate=true;(this.scene.fog as T.Fog).color.copy(low);this.scene.background=low;this.sun.color.set(this.mood.sun);this.light(0);
 }
 /** Which sockets are in use, and which one is being called. */
 sockets(used:ReadonlySet<SocketId>,call:SocketId|null,time:number){for(const [id,p] of this.plugs){p.visible=used.has(id)||id==='M1';this.leds.get(id)!.color.set(id===call&&Math.sin(time*7)>0?0xffe14d:p.visible?0x35ff7a:0x2a3038);}}
 /** `show` 0 is changeover light, 1 the act is on. */
 /** What time of day it is, for the shared look: later each shift, and later still for the show. */hour=0;light(show:number){this.hour=this.mood===MOODS[1]?.0+.15*show:this.mood===MOODS[2]?.36+.14*show:.55+.15*show;const m=this.mood;this.hemi.intensity=lerp(m.hemi,m.hemi*.65,show);this.work[0].intensity=lerp(this.bulbs.stage,this.bulbs.stage*.3,show);this.work[1].intensity=lerp(this.bulbs.wing,56,show);this.sun.intensity=lerp(m.key,m.key*.45,show);this.lamps.color.setScalar(lerp(.5,1,show));}
 step(dt:number,eye:T.Vector3,follow:{x:number;z:number}){
  for(const l of this.lids.values())if(l.open!==l.want){l.open+=clamp(l.want-l.open,-dt*3,dt*3);l.hinge.rotation.x=-1.75*l.open*l.open*(3-2*l.open);}
  this.rig.visible=eye.y<6;this.sky.position.set(eye.x,0,eye.z);const f=this.mood.from;this.sun.target.position.set(follow.x,0,follow.z);this.sun.position.set(follow.x+f[0],f[1],follow.z+f[2]);
 }
 dispose(){this.sun.shadow.dispose();for(const o of this.crowd.owned)o.dispose();for(const t of this.textures)t.dispose();disposePlantTree(this.root);}
}
const z4=(k:number)=>k?TRUSS.front:TRUSS.back;
/** The set's own pieces go; the models they were cut from stay for the next shift. */
function disposePlantTreeShallow(o:T.Object3D){o.traverse(m=>{if(m instanceof T.Mesh&&m.name==='Welded scenery'){m.geometry.dispose();(m.material as T.Material).dispose();}});}

import {crosses} from '../plant/in-the-way';
import {shutter} from '../render/shutter';
import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {HERAS_BEGINNER,herasInventoryContact,beginnerHerasInventory} from '../barrier/heras-crew-art';
import {dressSurface} from '../barrier/working-site-visuals';
import {ForkliftAssist,ForkliftMotion,axle,overlaps,type ForkInput,type StillagePose} from '../plant/forklift-motion';
import {CarryWay,WAY,inSight,wayOnScreen,wayWord,type Lead} from './carry-way';
import {BANKSMAN,approach,armsFor,comingAt,footprint,nextSign,standFor,stepClear,type Approach,type Sign,type Stand} from '../plant/banksman';
import {F25,line,route,wrapAngle,type AssistStep} from '../plant/forklift-motion';
import {driveWay,type Berth} from '../plant/drive-plan';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewSkinId,type CrewTemplate} from '../render/crew-skin';
import {clipBag} from './clip-bag';
import {ReverseView,cannotSeePast} from '../plant/reverse-view';
import {LeanOut,checkBoth,sideGaps} from '../plant/lean-out';
import {ManualForklift,type ForkView} from '../plant/manual-forklift';
import {uprightSeat} from '../plant/seat-eye';
import {disposePlantTree} from '../plant/native-plant';
import {woodland} from '../render/event-scenery';
import {CrewVerbs,V,clamp,lerp,spin,tween,wait,type Actor,type Script} from '../site-service/crew-verbs';
import {yardSky} from '../site-service/event-yard-wear';
import {Copies,Squad} from '../nye/crew-instancing';
import {Passing} from '../nye/passing';
import {keepPicture} from '../render/keep-picture';
import {drive,fit,guide,type Body,type Fit,type Gait,type Goal,type HandInput,type Round} from '../nye/hand-drive';
import {RiversideMoves,type Block} from '../nye/riverside-moves';
import {TOILET_CLOTHES,dress,dressDriver,loadToiletArt,sprayMarks,type ToiletArt} from './toilet-art';
import {LOADS,STILL,lean,mood,rock,type Sway} from './toilet-load';
import {LOT,lotFor,storeOf,type Lot,type Store} from './toilet-store';
import {BASIN_AT,BAY,DEEP,HALF,LANE,LANE_BACK,isYours,stageAt,tasksOf,type Point,type Shift,type Spot,type Task,type Unit} from './toilet-plan';
import {CARRY as CARRY_AT,CREW_CARRY,GAIT,LAST,PACE,PICK as PICK_AT,behind,collect,homeFor,lastBit,pickTarget,trip,wayRound,yardSolids} from './toilet-run';
import type {CrewKitDef} from '../game/progression';
import {JIM_WAY} from './toilet-way';
import {JimRollsUp} from '../render/arrivals/jim-rolls-up';
import {releaseBorrowedResources,type Owned} from '../render/dispose-scene';
import {MachineSound} from '../game/job-sound';
import {ToiletPublic,type Loo} from './toilet-public';
import {COMPLETE,CHOOSE,counts,isDone,isPast,judge,markFor,planOf,stageOf,openTasks,tasksNow,wanted,type Drop,type ToiletState} from './toilet-state';
/** The compound in 3D. The saved job says what is done; this moves it there on
 * the forks or in somebody's hands, and films whatever the player is doing. */
const PI=Math.PI,turned=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const PANEL_Y=HERAS_BEGINNER.panelSeatY,LIFTED=.15,CLIP_Y=PANEL_Y+1.43,REACH=.42,IDLE:ForkInput={throttle:0,steer:0,lift:0};
/** Who is on it, nobody twice: the player and their mate from site crew, the toilet company's two, and the attendant it is handed to. The other two of site crew stay plain. Jim has the ending, and Terry is in the cab. */
export const WHO={me:'maya',mate:'jake',banksman:'colin',second:'rigger',attendant:'sam'} as const satisfies Record<string,CrewSkinId>;
/** How far out of the gate the toilet crew are before they are gone: past the trees. */
const OFF=-64;
type Live={unit:Unit;root:T.Group;tilt:T.Group;door:T.Group;at:StillagePose;/** 'busy': somebody else has hold of it. */place:'stock'|'forks'|'loose'|'fallen'|'busy'|'mark';fall?:{x:number;z:number}};
/** What the player has in hand on foot. */
export type Hands={kind:'carry'|'panel'|'pair'|'hose'|'cloth'|'walk';label:string;verb:string;actor:Actor;body:Body;gait:Gait;/** Places on the load that must stay clear: across, ahead, radius. */points:readonly (readonly [number,number,number])[];route:Point[];goal:Goal;fit:Fit;/** 0 to 1 while the button is held, once in place. */press:number|null};
export type SceneEvent='yours'|'hold'|'bang'|'down'|'knock'|'pickup'|'loose'|'wrong-mark'|'backwards'|'near'|'over'|'upright'|'rocking'|'clear'|'crew'|'tight'|'door'|'swap'|'jim-here'|'jim-drives';
/** What the readout says under the distance while the banksman is showing something. */
const HINT:Record<Sign,string>={come:'keep coming',left:'bring it left',right:'bring it right',slow:'nearly there',stop:'hold it there'};
type Shot={at:T.Vector3;dir:T.Vector3;wide:number;high:number};
export class ToiletScene{
 readonly world=new T.Scene();readonly renderer:T.WebGLRenderer;private readonly camera=new T.PerspectiveCamera(46,1,.12,190);
 private readonly plan:Shift;private readonly store:Store;private readonly verbs=new CrewVerbs(()=>[],()=>{});private readonly moves:RiversideMoves;private readonly loaded=new Set<Actor>();private readonly busy=new Map<Actor,Script>();
 private readonly people:ReturnType<typeof makeMojoCrew>[]=[];private readonly mates:Actor[];private readonly crew:Actor[];private readonly attendant:Actor;private readonly squad:Squad;private readonly passing:Passing;private readonly held=new Map<Actor,number>();private lastOff=-9;
 private readonly copies:Copies[]=[];readonly units:Live[];private readonly panels:T.Group[]=[];private readonly blocks:T.Group[]=[];private readonly clips:T.Group[]=[];private readonly cloths:{root:T.Group;cloth:T.Group;ties:T.Group;roll:T.Group;u:number;slack:number}[]=[];private readonly basins:T.Group[]=[];private readonly tanks:T.Group[]=[];private readonly hoses:{path:Point[];mesh:T.Mesh;end:T.Vector3}[]=[];
 private readonly driver=new T.Group();private readonly marks:T.Group;private readonly tape=new T.Group();private readonly arrow:T.Mesh;/** The crew's own way to the mark, for a player with one on the forks: arrows, and an outline of the truck the way it should face. */private readonly trail=new T.Group();private readonly outline=new T.Group();private way:{unit:Live;mark:Unit;way:CarryWay|null}|null=null;/** what the ground shows now */lead:Lead|null=null;/** The same way as a turn of a small arrow in the readout, seen as the picture looks; null when there is none. */leadTurn:number|null=null;private leadAt=0;private readonly sun=new T.DirectionalLight(0xfff0d6,2.9);
 // ---- the machine --------------------------------------------------------
 readonly motion:ForkliftMotion;view:ForkView='chase';look={yaw:0,pitch:0,zoom:1};input:ForkInput=IDLE;sway:Sway=STILL;private carryView=0;private target:Live|null=null;private auto:{assist:ForkliftAssist;live:Live|null;mark:Unit|null;/** what comes after it, each worked out when they get there */legs:(()=>AssistStep[]|null)[];lost:number}|null=null;private was='steady';/** Metres to the mark, and which way. */ readout={text:'',hint:'',ok:false,hot:false};
 /** Looking the way it travels with a tall one on. */readonly back=new ReverseView();/** Head out of the side going forwards with it. */readonly out=new LeanOut();private lastBit=0;private glance=0;
 /** What the banksman shows now, if anything, and what the machine needs. */sign:Sign|null=null;private need:Approach|null=null;private bank:{actor:Actor|null;mark:Unit;/** how long another mark has been nearer */other:number;stand:Stand|null;at:Point|null;there:boolean}|null=null;private framing=1;private pan=0;
 private readonly queue:{task:Task;hands:boolean;who:Actor}[]=[];private readonly working=new Set<string>();private state!:ToiletState;private time=0;private last=performance.now();private raf=0;private dead=false;private readonly observer:ResizeObserver;private readonly faces:CrewCast;private readonly bags:{root:T.Group;on:Actor|null}[]=[];private knockAt=-9;
 private eyeAt=V(-8,9,-28);private lookAt=V(0,0,-8);private framed=false;private overview=false;private orbitBy=0;private readonly reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 /** The stick on foot, as the job reads it, and what it moves. */
 hand:HandInput={throttle:0,steer:0,spray:false};you:Hands|null=null;private easy=false;
 onFrame?:()=>void;onEvent?:(e:SceneEvent)=>void;onDrop?:(u:Unit,d:Drop,byHand:boolean)=>void;onDone?:(id:string)=>void;
 static async create(host:HTMLElement,state:ToiletState,audio:AudioEngine,kit:CrewKitDef){const site=isPast(state,'place')&&state.stage!=='pull-out',first:CrewSkinId[]=site?[WHO.me,WHO.mate]:[WHO.banksman],[art,fork,...models]=await Promise.all([loadToiletArt(planOf(state)),ManualForklift.create(audio,LOADS.wc.tineAt,undefined,'terry'),...first.map(w=>loadCrewSkin(w))]);return new ToiletScene(host,state,art,fork,audio,kit,new Map(first.map((w,i)=>[w,models[i]])));}
 private constructor(private readonly host:HTMLElement,state:ToiletState,art:ToiletArt,readonly fork:ManualForklift,private readonly audio:AudioEngine,private readonly kit:CrewKitDef,ready:ReadonlyMap<CrewSkinId,CrewTemplate|null>){if(import.meta.env.DEV)(window as any).__tc=this;
  const p=this.plan=planOf(state);this.store=storeOf(p);
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});Object.assign(this.renderer,{outputColorSpace:T.SRGBColorSpace,toneMapping:T.ACESFilmicToneMapping,toneMappingExposure:1.12});this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;keepPicture(this.renderer,()=>this.passing.shown(()=>this.render()));
  this.renderer.domElement.setAttribute('aria-label','3D toilet compound on a festival field');host.prepend(this.renderer.domElement);
  this.world.background=new T.Color(0xb9d3e4);this.world.fog=new T.Fog(0xb9d3e4,48,120);this.world.environment=yardSky(this.renderer);this.world.environmentIntensity=.45;
  this.sun.castShadow=true;Object.assign(this.sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:70});this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.normalBias=.03;this.world.add(this.sun,this.sun.target,new T.HemisphereLight(0xe3efff,0x7c8460,1.35));
  this.buildGround();
  const site=[0,1].map(()=>makeMojoCrew('crew',2)),toilet=makeMojoCrew('crew',2),steward=makeMojoCrew('steward',1);this.people.push(...site,toilet,steward);this.crew=site.flatMap(c=>c.actors);this.mates=toilet.actors;this.attendant=steward.actors[0];for(const a of this.mates)dress(a,TOILET_CLOTHES);dressDriver(fork.root,TOILET_CLOTHES);
  const cast:[Actor,CrewSkinId][]=[[this.crew[0],WHO.me],[this.crew[1],WHO.mate],[this.mates[0],WHO.banksman],[this.mates[1],WHO.second],[this.attendant,WHO.attendant]];
  this.squad=new Squad(this.crew.slice(2));this.world.add(this.squad.group);this.faces=new CrewCast(audio);
  const later:[CrewSkinId,(m:CrewTemplate|null)=>void][]=[];
  // Whoever is seen first is here already; the rest come while the first ones work, and stay plain until then.
  cast.forEach(([a,who],i)=>{this.world.add(a.root);const put=(m:CrewTemplate|null)=>{if(this.dead||!m)return;this.faces.add(who,a,m,11+i*17);if(!ready.has(who))void this.renderer.compileAsync(this.world,this.camera).then(()=>{if(!this.dead&&!a.root.visible)a.root.traverse(o=>{if((o as T.Mesh).isMesh)this.unseen.push({o:o as T.Mesh,root:a.root});});});};if(ready.has(who))put(ready.get(who)!);else later.push([who,put]);});
  // One at a time while somebody drives, so no two are unpacked in the same picture.
  void (async()=>{for(const [who,put] of later){if(this.dead)return;put(await loadCrewSkin(who));}})();
  this.passing=new Passing([...this.crew,...this.mates],{busy:a=>this.busy.has(a),loaded:a=>this.loaded.has(a),yours:a=>a===this.you?.actor,solid:(x,z)=>this.unitBlocks(null,.24).some(b=>x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1)});
  this.moves=new RiversideMoves(this.verbs,[...this.crew,...this.mates],this.loaded,{ground:()=>0,around:c=>[...c],turning:PACE.turn});
  // Units: one drawing for the shell of each kind and one for its door.
  this.units=p.units.map(unit=>{const root=new T.Group(),tilt=new T.Group(),door=new T.Group(),a=art.units[unit.kind]!;root.add(tilt);tilt.add(door);door.position.copy(a.hinge);root.rotation.order='YXZ';this.world.add(root);return {unit,root,tilt,door,at:{...unit.stock,y:0},place:'stock' as const};});
  for(const [kind,a] of Object.entries(art.units)){const mine=this.units.filter(u=>u.unit.kind===kind);this.copy(a!.body,mine.map(u=>u.tilt));if(a!.door)this.copy(a!.door,mine.map(u=>u.door));}
  const group=(list:T.Group[],n:number)=>{for(let i=0;i<n;i++){const g=new T.Group();g.rotation.order='YXZ';list.push(g);this.world.add(g);}return list;};
  this.copy(art.panel,group(this.panels,p.panels.length));this.copy(art.block,group(this.blocks,p.blocks.length));this.copy(art.clip,group(this.clips,p.blocks.length));this.copy(art.basin,group(this.basins,p.basins.length));this.copy(art.ibc,group(this.tanks,p.ibc.length));
  this.crew.forEach((_,i)=>{const root=clipBag();root.visible=false;this.bags.push({root,on:this.crew[i]});this.world.add(root);});
  p.ibc.forEach((s,i)=>{this.tanks[i].position.set(s.x,0,s.z);this.tanks[i].rotation.y=s.yaw;});
  const rollArt=new T.Group(),green=new T.MeshStandardMaterial({color:0x1d5b40,roughness:.95}),roll=new T.Mesh(new T.CylinderGeometry(1,1,1.9,20),green);roll.position.y=.95;roll.castShadow=true;rollArt.add(roll);
  for(const q of p.panels){const root=new T.Group(),cloth=new T.Group(),ties=new T.Group(),r=new T.Group();root.position.set(q.x,PANEL_Y,q.z);root.rotation.y=q.yaw;root.add(cloth,ties);this.world.add(root,r);r.rotation.order='YXZ';this.cloths.push({root,cloth,ties,roll:r,u:0,slack:1});}
  this.copy(art.cloth,this.cloths.map(c=>c.cloth));this.copy(art.ties,this.cloths.map(c=>c.ties));this.copy(rollArt,this.cloths.map(c=>c.roll));
  const pipe=new T.MeshStandardMaterial({color:0x2d6fb0,roughness:.55});for(const s of p.ibc){const start:Point=[s.x+Math.sin(s.yaw)*.6,s.z+Math.cos(s.yaw)*.6],mesh=new T.Mesh(new T.BufferGeometry(),pipe);mesh.castShadow=true;mesh.frustumCulled=false;this.world.add(mesh);this.hoses.push({path:[start],mesh,end:V(start[0],.2,start[1])});}
  this.driver.add(art.driver);this.driver.visible=false;this.world.add(this.driver);this.marks=sprayMarks(p);this.world.add(this.marks);
  this.arrow=this.buildTape();const h=homeFor(p.units[0]);this.motion=new ForkliftMotion(p.park.x,p.park.z,p.park.yaw,LOADS.wc);this.motion.pose.fork=h.fork;this.world.add(fork.root);
  this.sync(state,true);this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host);this.resize();this.raf=requestAnimationFrame(()=>this.loop());
 }
 private copy(model:T.Object3D,roots:T.Object3D[]){const c=new Copies(model,roots);this.copies.push(c);this.world.add(c.group);}
 /** The line the delivery stands on. */
 private get stockZ(){return Math.min(...this.plan.units.map(u=>u.stock.z));}
 private buildGround(){
  const flat=(w:number,d:number,x:number,z:number,y:number,kind:'grass'|'track',tile:number,tint?:number)=>{const m=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-PI/2),new T.MeshStandardMaterial());dressSurface(m,kind,w/tile,d/tile);if(tint)(m.material as T.MeshStandardMaterial).color.setHex(tint);m.position.set(x,y,z);m.receiveShadow=true;this.world.add(m);};
  flat(150,150,0,0,0,'grass',5,0xb4c79a);flat(60,4.6,0,13.2,.006,'track',4,0xb9bcb8);const back=this.stockZ;flat(46,10,1,back-9.4,.005,'track',4,0xa8a694);
  const trees=woodland(50,62,17);trees.group.position.set(1,0,-14);this.world.add(trees.group);
 }
 // ---- where everything rests ----------------------------------------------
 private lotOf(kit:'blocks'|'panels'|'cloth',i:number):{l:Lot;k:number}{const r=this.store.rest[kit][i];return {l:this.store.lots[r.lot],k:r.k};}
 /** Ground each lot of kit still covers, `room` wider all round. */
 private lotBlocks(room=0):Block[]{const p=this.plan,left=new Set([...tasksOf(p,'blocks'),...tasksOf(p,'panels'),...tasksOf(p,'cloth')].filter(t=>!isDone(this.state,t)).map(t=>lotFor(this.store,t)));return this.store.lots.filter((_,i)=>left.has(i)).map(l=>{const a=l.x+l.side*LOT.near,b=l.x+l.side*LOT.far;return {x0:Math.min(a,b)-room,x1:Math.max(a,b)+room,z0:l.z+LOT.back-room,z1:l.z+LOT.front+room};});}
 private showUnit(u:Live){const {at}=u;u.root.position.set(at.x,at.y,at.z);u.root.rotation.set(at.pitch??0,at.yaw,0);}
 /** Lean a unit about whichever bottom edge it rocks on, so it never sinks into what it stands on. */
 private leanUnit(u:Live,x:number,z:number){const k=u.unit.kind,r=new T.Euler(z,0,-x),p=V(Math.sign(x)*HALF[k],0,Math.sign(z)*DEEP[k]);u.tilt.rotation.copy(r);u.tilt.position.copy(p).sub(p.clone().applyEuler(r));}
 private normal(i:number):{x:number;z:number;n:T.Vector3;far:T.Vector3}{const p=this.plan,b=p.blocks[i],a=p.panels[i-1]??p.panels[i],c=p.panels[i]??a,far=V(Math.sin(a.yaw),0,Math.cos(a.yaw)),o=V(Math.sin(c.yaw),0,Math.cos(c.yaw));if(far.dot(o)<.9)far.add(o);return {x:b.x,z:b.z,far,n:far.clone().normalize()};}
 private rest(t:Task){
  const p=this.plan,done=isDone(this.state,t);
  if(t.stage==='blocks'){const b=p.blocks[t.i],g=this.blocks[t.i];if(done){g.position.set(b.x,0,b.z);g.rotation.set(0,b.yaw,0);}else{const {l,k}=this.lotOf('blocks',t.i);g.position.set(l.x+l.side*.2,Math.floor(k/3)*.127,l.z-1-k%3*.36);g.rotation.set(0,0,0);}}
  if(t.stage==='panels'){const q=p.panels[t.i],g=this.panels[t.i];if(done){g.position.set(q.x,PANEL_Y,q.z);g.rotation.set(0,q.yaw,0);}else{const {l,k}=this.lotOf('panels',t.i);g.position.set(l.x-l.side*.9,.12+k*.045,l.z+.95);g.rotation.set(PI/2,l.side*PI/2,0);}}
  if(t.stage==='clips'){const g=this.clips[t.i],b=p.blocks[t.i];g.visible=done;g.position.set(b.x,CLIP_Y,b.z);g.rotation.set(0,b.yaw-PI/2,0);}
  if(t.stage==='basins'){const g=this.basins[t.i],b=p.basins[t.i];if(done){g.position.set(b.x,0,b.z);g.rotation.set(0,b.yaw,0);}else{const [x,z]=BASIN_AT[t.i];g.position.set(x,0,z);g.rotation.set(0,0,0);}}
  if(t.stage==='cloth'){const c=this.cloths[t.i];c.u=done?1:0;c.slack=done?0:1;this.showCloth(c);if(!done){const {l,k}=this.lotOf('cloth',t.i);c.roll.visible=true;c.roll.scale.set(.11,1,.11);c.roll.position.set(l.x+l.side*1.15,.11+(k%3===2?.19:0),l.z-2.1-(k%3===2?.5:k%3)*.23-Math.floor(k/3)*.52);c.roll.rotation.set(0,0,PI/2);}}
  if(t.stage==='water'){const h=this.hoses[t.i];if(done)h.path=this.hoseLine(t.i);this.drawHose(h,done?this.inlet(t.i):null);}
  if(t.stage==='doors'&&!this.working.has(t.id))this.units[t.i].door.rotation.y=0;
 }
 private showCloth(c:{cloth:T.Group;ties:T.Group;roll:T.Group;u:number;slack:number}){c.cloth.visible=c.u>.01;c.ties.visible=c.u===1&&c.slack<.5;c.cloth.scale.set(Math.max(.01,c.u),1-.055*c.slack,1+1.6*c.slack);c.cloth.position.x=-1.5*(1-c.u);if(c.u===1)c.roll.visible=false;}
 /** Everything not in somebody's hands stands where the saved job says. */
 sync(s:ToiletState,fresh=false){
  const was=this.state?.stage;this.state=s;const p=this.plan;this.theEnd(was,fresh);
  for(const u of this.units){const m=isPast(s,'place')||u.unit.set?u.unit.id:s.at[u.unit.id];if(!m||u.place==='busy'||u.place==='forks'||u.place==='fallen')continue;if(fresh||u.place==='stock'){u.place='mark';u.at={...p.units.find(x=>x.id===m)!.mark,y:0};}this.showUnit(u);}
  if(fresh)for(const u of this.units)this.showUnit(u);
  for(const id of ['blocks','panels','clips','basins','water','cloth','doors'])for(const t of tasksOf(p,id))if(!this.working.has(t.id))this.rest(t);
  if(was===s.stage&&!fresh)return;this.overview=false;this.orbitBy=0;
  const toilet=s.stage==='place'||s.stage==='pull-out'||s.stage===CHOOSE,site=!toilet||s.stage==='pull-out';this.marks.visible=!isPast(s,'pull-out');this.fork.root.visible=toilet||!!this.going;
  if(fresh){
   this.mates.forEach((a,i)=>{a.root.visible=toilet;const [x,z]=this.mateSpot(i);this.verbs.place(a,x,z,PI);});
   this.crew.forEach((a,i)=>{a.root.visible=site;const [x,z]=this.crewSpot(i);this.verbs.place(a,x,z,-PI/2);});
   if(!toilet)this.fork.stop(false);}
  // Site crew walk on from the far side while the machine is on its way out of the gate.
  else if(site&&!this.me.root.visible)this.crew.forEach((a,i)=>{a.root.visible=true;const [,z]=this.crewSpot(i);this.verbs.place(a,this.plan.fence.x1+17+i*.9,z,-PI/2);});
  const [ax,az]=this.attendantSpot,here=s.stage===COMPLETE||s.stage==='hand-over'||s.stage==='doors',a=this.attendant;
  if(fresh)this.verbs.place(a,ax,az,0);else if(here&&!a.root.visible){this.verbs.place(a,ax+24,12.9,-PI/2);this.busy.set(a,this.moves.walk(a,[[ax+3.4,12.7],[ax,az]],0,PACE.walk));}
  a.root.visible=here;
 }
 // ---- the end: Jim rolls up, and the public after him ----------------------
 private jim:JimRollsUp|null=null;private visitors:ToiletPublic|null=null;/** Not drawn once yet. */private jimNew=true;private jimEngine:MachineSound|null=null;private readonly borrowed=new Set<Owned>();
 /** He, his truck and the public are made before the first picture, so nothing stops for them later. */
 private theEnd(was:string|undefined,fresh:boolean){
  const s=this.state;
  if(!this.jim){
   const jim=this.jim=new JimRollsUp(this.world,{kit:this.kit,route:JIM_WAY,reducedMotion:this.reduced,voice:()=>this.audio.getVoicePlaybackState()});
   jim.onStopped=()=>{this.jimEngine?.stop();this.onEvent?.('jim-here');this.visitors?.open(this.reduced);};
   const {way,loos}=this.publicWay();this.visitors=new ToiletPublic(this.world,way,loos);
  }
  if(s.stage!==COMPLETE||was===COMPLETE)return;
  this.jim.start();
  // Whoever handed it over gets out of the way in.
  if(!fresh)this.crew.forEach((a,i)=>{const p=a.root.position,[x,z]=this.crewSpot(i);if(Math.hypot(p.x-this.plan.wayIn.x,p.z-this.plan.wayIn.z)<3)this.busy.set(a,this.moves.walk(a,this.path([p.x,p.z],[[x,z]],LANE),-PI/2,PACE.walk));});
 }
 /** The front row, door by door: its doors face the way in. */
 private publicWay():{way:Point;loos:Loo[]}{
  const w=this.plan.wayIn,front=this.units.filter(u=>u.unit.kind!=='urinal'&&Math.abs(turned(u.unit.mark.yaw))<.1),line=Math.max(...front.map(u=>u.unit.mark.z+DEEP[u.unit.kind]));
  const loos=front.filter(u=>line-u.unit.mark.z-DEEP[u.unit.kind]<.2).map((u):Loo=>{const {hinge,stand}=this.leaf(u),m=u.unit.mark;return {stand:[m.x+stand,m.z+hinge.z+.66],inside:[m.x,m.z-.1],yaw:PI,open:k=>{u.door.rotation.y=-1.75*k;}};});
  return {way:[w.x,w.z],loos};
 }
 private jimShot():Shot|null{
  const j=this.jim;if(!j||this.state.stage!==COMPLETE||j.stage==='waiting')return null;const w=this.plan.wayIn,m=j.mark;
  // Watch him in, go in close for his line and his thumbs up, then pull back for the queue.
  if(j.stage==='driving'&&j.left>2.2){
   // From one spot by the track, turning to follow him: the trees are behind it whatever the shape of the screen.
   const at=V(j.at.x-.5,1.25,j.at.z),dir=V(m.x-.4,2.7,m.z+7.2).sub(at),room=(dir.length()-2)*2*Math.tan(46*PI/360);return {at,dir,wide:room*this.camera.aspect,high:0};}
  if(j.stage!=='staying')return {at:V(m.x-.2,1.5,m.z),dir:V(.05,.07,1),wide:1.75,high:1.45};
  return {at:V((m.x+w.x)/2+.1,1.15,m.z-1.2),dir:V(.12,.24,1),wide:5.6,high:3.2};
 }
 /** Beside the row being filled, so whoever is needed next is never far off. */
 private mateSpot(i:number):Point{const taken=Object.values(this.state.at),left=isPast(this.state,'place')?[]:this.plan.units.filter(u=>!u.set&&!taken.includes(u.id)),z=left.length?Math.max(...left.map(u=>u.mark.z)):0;return [this.plan.fence.x0+.5+i*.9,Math.min(0,z)+2.5+i*.55];}
 private crewSpot(i:number):Point{return [this.plan.fence.x1+3.7+(i%2)*.95,this.plan.fence.z1+4.9+(i>>1)*.95];}
 private get attendantSpot():Point{const w=this.plan.wayIn;return [w.x-.95,w.z+.9];}
 // ---- the forklift ----------------------------------------------------------
 get driving(){return !this.going&&(this.state.stage==='place'||this.state.stage==='pull-out');}
 get carrying(){return this.motion.carrying;}
 get crewDriving(){return !!this.auto;}
 private get onForks(){return this.units.find(u=>u.place==='forks');}
 /** Units still to go in with this lot. */
 private get waiting(){const need=wanted(this.state);return this.units.filter(u=>(u.place==='stock'||u.place==='loose')&&need.has(u.unit.kind));}
 /** The toilet crew take it from wherever it stands, with whatever is on the forks, and only ever by driving: nothing is put back. */
 crewDrive(){
  if(this.auto||!this.driving||this.time<this.planAt)return;const m=this.motion,p=m.pose,legs:(()=>AssistStep[]|null)[]=[],out=this.state.stage==='pull-out';
  const list=this.waiting,live=out?null:this.onForks??list.find(u=>u.place==='stock'&&u.unit.lot===Math.min(...list.map(o=>o.unit.lot))&&Math.abs(u.unit.stock.x-p.x)<.8&&p.z<u.unit.stock.z-3)??list.find(u=>u===this.target)??list[0]??null;if(!live&&!out)return;
  const mark=(live&&markFor(this.state,live.unit,live.unit.mark))??null;if(live&&!mark)return;const lots=this.units.filter(u=>u!==live&&u.place==='stock').sort((a,b)=>a.unit.lot-b.unit.lot),next=lots[0]?.unit;
  const home=live&&homeFor(live.unit),whole=()=>trip(live!.unit,mark!.mark,next,CREW_CARRY==='reverse'?this.solids(live,false):undefined),near=!!home&&!m.carrying&&live!.place==='stock'&&Math.hypot(p.x-home.x,p.z-home.z)<.8&&Math.abs(turned(p.heading))<.3;
  if(near)legs.push(whole);
  else{
   // Out from under whatever the forks are in, before anything else.
   if(!m.carrying){const u=this.units.find(u=>{const e=m.entry(u.at);return u.place!=='fallen'&&e.inserted>-.1&&e.inserted<2.5&&Math.abs(e.across)<1.2;});if(u)legs.push(()=>[this.straight(-(Math.max(0,m.entry(u.at).inserted)+.5)),{kind:'fork',top:PICK_AT}]);}
   if(out){const o=this.plan.out;legs.push(()=>this.wayTo({x:o.x,z:o.z,h:-PI/2},null));}
   else if(live){const k=live.unit.kind;
    if(!m.carrying&&live.place==='stock'){const h=axle(home!);legs.push(()=>this.wayTo({x:h.x,z:h.z,h:0},null),whole);}
    else{if(!m.carrying)legs.push(()=>this.wayTo(behind(k,live.at,1.6),null),()=>collect(k,live.at));else legs.push(()=>[{kind:'fork',top:CARRY_AT}]);legs.push(()=>this.wayTo(behind(k,mark!.mark,LAST),live),()=>lastBit(live.unit,mark!.mark,next));}}
  }
  this.auto={live,mark,legs,lost:0,assist:new ForkliftAssist([])};this.nextLeg();
 }
 private planAt=0;
 private straight(d:number):AssistStep{const p=this.motion.pose,a=axle(p);return {kind:'drive',path:line(a,{x:a.x+Math.sin(p.heading)*d,z:a.z+Math.cos(p.heading)*d},.2),reverse:d<0,speed:1};}
 /** The shared way-finder on this ground. */
 private wayTo(to:Berth,held:Live|null):AssistStep[]|null{
  const p=this.motion.pose,a=axle(p),l=held&&LOADS[held.unit.kind];if(Math.hypot(a.x-to.x,a.z-to.z)<.25&&Math.abs(turned(p.heading-to.h))<.08)return [];
  return driveWay({x:a.x,z:a.z,h:p.heading},to,{solids:this.solids(held,false),hx:l?l.hx:.45,front:l?this.reach+F25.frontAxle+l.hz:F25.tip,ok:()=>true,haste:1.6,ahead:l?1.35:1,tries:12000});
 }
 /** On to the next part of it. With no way through from here they roll a little and look again. */
 private nextLeg(){
  const a=this.auto!;while(a.legs.length){const steps=a.legs[0]();if(steps){a.legs.shift();if(!steps.length)continue;a.assist=new ForkliftAssist(steps);return;}
   if(++a.lost>6)break;a.assist=new ForkliftAssist([this.straight(a.lost%2?-1.6:1.2)]);return;}
  if(a.legs.length)this.planAt=this.time+2;this.auto=null;
 }
 /** Any lever touched: the machine is the player's again. */
 takeOver(){if(this.auto){this.auto=null;this.onEvent?.('swap');}}
 private solids(skip:Live|null,people=true){
  const list=yardSolids(this.units.filter(u=>u!==skip&&u.place!=='fallen').map(u=>({kind:u.unit.kind,at:u.at,set:u.place==='mark'}))),p=this.plan;
  for(const u of this.units){if(u.place==='fallen'&&u.fall){const s=this.fallen(u);list.push({id:'the one on its side',...s,y1:1.2});}if(u.unit.kind==='access'&&u.place!=='forks'&&u!==this.onForks){const f=DEEP.access-.1;list.push({id:'the ramp',x:u.at.x+Math.sin(u.at.yaw)*f,z:u.at.z+Math.cos(u.at.yaw)*f,hx:.8,hz:.1,yaw:u.at.yaw,y0:.02,y1:.09});}}
  if(people)for(const a of [...this.mates,...this.crew])if(a.root.visible)list.push({id:'crew',x:a.root.position.x,z:a.root.position.z,hx:.28,hz:.28,y1:1.8});
  for(const s of p.ibc)list.push({id:'the water tank',x:s.x,z:s.z,hx:.63,hz:.57,y1:1.2});for(const b of this.lotBlocks())list.push({id:'the fencing',x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2,hx:(b.x1-b.x0)/2,hz:(b.z1-b.z0)/2,y1:1});return list;
 }
 /** Ground a unit covers lying on its side. */
 private fallen(u:Live){const k=u.unit.kind,h=LOADS[k].height,{x,z}=u.fall!,side=x!==0,off=(side?HALF[k]:DEEP[k])+h/2,lx=x*off,lz=z*off,c=Math.cos(u.at.yaw),s=Math.sin(u.at.yaw);return {x:u.at.x+lx*c+lz*s,z:u.at.z-lx*s+lz*c,hx:side?h/2:HALF[k],hz:side?DEEP[k]:h/2,yaw:u.at.yaw};}
 private drive(dt:number){
  const m=this.motion,carried=this.onForks??null;
  // Forks still under one that is on its mark: it stays round them until they are out, and it does not come back up.
  const under=m.carrying?null:this.units.find(u=>u.place==='mark'&&Math.hypot(u.at.x-m.pose.x,u.at.z-m.pose.z)<5&&m.entry(u.at).inserted>-.02&&Math.abs(m.entry(u.at).across)<.6)??null;
  if(!m.carrying&&!under){this.target=this.auto?.live??pickTarget(m,this.waiting.map(u=>({unit:u.unit,at:u.at,live:u})))?.live??null;}
  const live=carried??under??this.target;if(!m.carrying&&live)m.cargo=LOADS[live.unit.kind];
  const read=this.auto?this.auto.assist.input(m,this.auto.live?.at??null,dt):this.back.sense<0?{...this.input,steer:-this.input.steer}:this.input,input=under&&read.lift>0&&m.pose.fork>PICK_AT-.004?{...read,lift:0}:read,before={...m.pose};
  m.bump=null;const r=m.step(input,dt,this.solids(live),[],live?.at??null);if(live&&r.stillage)live.at=r.stillage;const p=m.pose,along=dt?(p.speed-before.speed)/dt:0,bend=dt?turned(p.heading-before.heading)/dt*p.speed:0,hit=m.bump&&Math.abs(before.speed)>.25?before.speed:0;
  if(hit&&this.time-this.knockAt>1){this.knockAt=this.time;this.onEvent?.('knock');}
  if(m.carrying&&live){
   if(r.event==='pickup'){live.place='forks';this.sway=STILL;this.onEvent?.('pickup');}
   if(!this.auto)this.ease(live,dt,input);this.sway=rock(this.sway,hit?0:along,bend,p.fork,dt,hit);const now=mood(this.sway);if(now!==this.was&&now==='rocking')this.onEvent?.('rocking');this.was=now;
   if(now==='over'&&this.topple(live)){this.showUnit(live);}else{if(now==='over'){const k=.17/lean(this.sway);this.sway={side:this.sway.side*k,fore:this.sway.fore*k,vs:0,vf:0};}this.showUnit(live);
    const a=p.heading-live.at.yaw,x=this.sway.side*Math.cos(a)+this.sway.fore*Math.sin(a),z=-this.sway.side*Math.sin(a)+this.sway.fore*Math.cos(a);this.leanUnit(live,x,z);}
  }
  if(r.event==='drop'&&live){this.leanUnit(live,0,0);this.sway=STILL;this.dropped(live);}
  if(this.auto?.assist.done)this.nextLeg();
  if(this.state.stage==='pull-out'&&!this.working.has('out-1')&&Math.hypot(p.x-this.plan.out.x,p.z-this.plan.out.z)<1.5){this.working.add('out-1');this.leave();}
  this.watch(live,dt);this.fork.sync(p,dt,undefined,input);this.fork.sound(dt,p,input);this.read(live,r.issue);
 }
 /** The last couple of metres with a load on: a light touch on the wheel, only while it is moving. */
 private ease(live:Live,dt:number,input:ForkInput){
  const m=this.motion,p=m.pose,mark=markFor(this.state,live.unit,live.at)?.mark;if(!mark||Math.abs(p.speed)<.12||p.speed<0)return;const dx=mark.x-live.at.x,dz=mark.z-live.at.z,d=Math.hypot(dx,dz);let turn=turned(mark.yaw-live.at.yaw);if(Math.abs(turn)>PI/2)turn=turned(turn+PI);
  if(d>3.2||Math.abs(turn)>.5||Math.abs(input.steer)>.75)return;const c=Math.cos(p.heading),s=Math.sin(p.heading),across=clamp(dx*c-dz*s,-.16*dt,.16*dt)*Math.min(1,Math.abs(p.speed)*1.4);if(Math.abs(dx*c-dz*s)>1)return;
  const next={...p,x:p.x+c*across,z:p.z-s*across,heading:p.heading+clamp(turn,-.16*dt,.16*dt)},solids=this.solids(live);if(m.overlap(next,solids,live.at)<=m.overlap(p,solids,live.at)+1e-6){Object.assign(p,next);live.at=m.carried();}
 }
 private read(live:Live|null,issue?:string){
  const p=this.motion.pose,r=this.readout;Object.assign(r,{text:'',hint:issue??'',ok:false,hot:this.motion.carrying&&this.was==='rocking'});
  if(this.state.stage==='pull-out'){const d=Math.hypot(p.x-this.plan.out.x,p.z-this.plan.out.z);r.text=Math.round(d)+' m';r.hint='to the gate';return;}
  if(!live)return;
  if(!this.motion.carrying&&live.place==='mark'){r.text='IT’S DOWN';r.hint=issue??'forks low, back right out';r.ok=true;return;}
  if(!this.motion.carrying){const e=this.motion.entry(live.at),d=Math.max(0,-e.inserted);r.text=e.inserted>.88&&e.engaged?'FORKS IN':d<9.95?d.toFixed(1)+' m':Math.round(d)+' m';r.ok=e.engaged;r.hint=issue??(e.engaged?'lift it':e.inserted>-1.2&&!e.square&&e.inserted<.5?'line the forks up':e.inserted>0?'drive right in':'to the next one');return;}
  const mark=(this.bank?.mark??markFor(this.state,live.unit,live.at))?.mark;if(!mark)return;const n=this.need,dx=mark.x-live.at.x,dz=mark.z-live.at.z,off=Math.hypot(dx,dz),wrong=Math.abs(turned(live.at.yaw-mark.yaw)),c=Math.cos(p.heading),s=Math.sin(p.heading),left=dx*c-dz*s,ahead=dx*s+dz*c;
  r.ok=off<.3&&wrong<.25;r.text=r.ok?'LOWER IT':off<9.95?off.toFixed(1)+' m':Math.round(off)+' m';r.hint=issue??(this.was==='rocking'?'steady, it’s rocking':r.ok?'you’re on the mark':wrong>PI-.6&&off<3?'door’s the wrong way':this.lead&&!this.sign&&off>3?wayWord(this.lead,turned(this.lead.truck.heading-p.heading)):this.back.on?n&&Math.abs(n.turn)>1.9?n.left<3?'turn round now, then nose in':'straight back to the marks':'far enough? turn in':this.sign?n?.lost?'too wide, back off and come again':HINT[this.sign]:off<4&&Math.abs(left)>.22?left>0?'go left a bit':'go right a bit':off<2&&ahead<-.2?'back up a touch':p.fork>.55?'keep it low':'to its mark');
 }
 /** Where the driver looks, and what the banksman makes of it. */
 private watch(live:Live|null,dt:number){
  const m=this.motion,p=m.pose,on=m.carrying&&live?live:null,tall=!!on&&cannotSeePast(m.cargo,p.fork);let b=this.bank;
  if(!on){this.bank=null;this.need=null;this.sign=null;}
  else{
   const best=this.auto?.mark??(this.lead&&this.way?this.way.mark:markFor(this.state,on.unit,on.at));if(!best){this.bank=null;this.need=null;this.sign=null;}
   else{
    if(!b)b=this.bank={actor:null,mark:best,other:0,stand:null,at:null,there:false};
    // The crew know which mark they are going to. A player weaving about, or
    // swinging round to nose in, does not send anybody running to and fro.
    b.other=best===b.mark||this.need&&Math.abs(this.need.turn)>1.2?0:b.other+dt;if(b.other>.7||this.auto&&best!==b.mark||Object.values(this.state.at).includes(b.mark.id)){b.mark=best;b.other=0;b.stand=null;}
    const heading=wrapAngle(b.mark.mark.yaw-wrapAngle(on.at.yaw-p.heading)),need=this.need=approach(p,on.at,b.mark.mark,heading);this.place(b,on,heading,need);
    this.sign=need.near&&b.there?nextSign(need,this.sign):null;}
  }
  this.back.drive(dt,p.speed,tall&&(this.view==='chase'||this.view==='cab'),this.auto?0:this.input.steer,!!this.need&&Math.abs(this.need.turn)<1.2&&this.need.left<BANKSMAN.from);
  // Going forwards they put their head out. The side with the closest hazards comes first.
  const near=!!this.need?.near&&Math.abs(this.need.turn)<1.2,ahead=tall&&!this.back.on&&p.speed>-.05;if(!on||this.back.on)this.out.rest();
  else if(tall&&live){
   if(!this.auto)this.out.offer(near?2:1,sideGaps(p,m.cargo,this.reach,this.solids(live)));
   else{if(!near)this.lastBit=0;else if(!this.lastBit)this.out.offer(1,sideGaps(p,m.cargo,this.reach,this.solids(live)));
    // The crew's driver looks down one side, then the other, on the last bit.
    if(near){const was=this.lastBit;this.lastBit+=dt;if(checkBoth(was,1)!==checkBoth(this.lastBit,1))this.out.side=-this.out.side as 1|-1;}}
  }
  this.fork.leanDriver?.(ahead&&(!this.auto||near)?this.out.to:0);
 }
 /** The player looks down this side: 1 left, -1 right. */
 leanTo(side:1|-1){if(this.motion.carrying&&!this.back.on&&!this.auto)this.out.pick(side);}
 private get reach(){const c=this.motion.carried(),a=axle(this.motion.pose);return Math.hypot(c.x-a.x,c.z-a.z);}
 /** Keeps the banksman's own spot clear of the machine, its line and everything solid. */
 private place(b:NonNullable<ToiletScene['bank']>,on:Live,heading:number,need:Approach){
  const solids=this.solids(on,false),cargo=this.motion.cargo,ahead=this.reach,{pose}=this.motion;
  if(!b.stand){const drive=this.auto?.assist.steps.filter(s=>s.kind==='drive')??[],path=drive.slice(2,-1).flatMap(s=>s.kind==='drive'?s.path.map((q,i)=>{const n=s.path[i+1]??q,l=s.path[i-1]??q,a=i<s.path.length-1?q:l,z=i<s.path.length-1?n:q;return {at:q,heading:Math.atan2(z.x-a.x,z.z-a.z)+(s.reverse?PI:0)};}):[]);
   // Out there already when it changes its mind: they stay on their own side of its new line, never across the front of it.
   const me=b.there||need.left<9?b.actor?.root.position:null,was=me?{x:me.x,z:me.z,side:((me.x-b.mark.mark.x)*Math.cos(heading)-(me.z-b.mark.mark.z)*Math.sin(heading)>0?1:-1) as 1|-1}:null;
   b.stand=standFor({mark:b.mark.mark,heading,cargo,ahead,solids,pose,path,was});if(!b.stand){b.at=null;return;}}
  // As it comes in they step out a bit further, if there is room.
  const f=[Math.sin(heading),Math.cos(heading)],k=clamp((3.6-need.left)/1.6,0,1)*BANKSMAN.aside*b.stand.side,out:Point=[b.stand.x+f[1]*k,b.stand.z-f[0]*k];
  b.at=solids.some(s=>(s.y1??3)>.1&&overlaps({x:s.x,z:s.z,hx:s.hx+.3,hz:s.hz+.3,yaw:s.yaw??0},{x:out[0],z:out[1],hx:.02,hz:.02,yaw:0}))?[b.stand.x,b.stand.z]:out;
 }
 /** Out to the side of the last bit, facing the driver, until it is down. */
 private *guide(a:Actor):Script{
  const p=a.root.position,b=this.bank;if(!b)return;b.actor=a;const mine=()=>this.bank===b&&this.motion.carrying,seat=()=>{const q=this.motion.pose;return Math.atan2(q.x-Math.sin(q.heading)*.24-p.x,q.z-Math.cos(q.heading)*.24-p.z);};let arms=0,shown:Sign|null=null,pointing=1;const hands=[V(0,0,0),V(0,0,0)];
  while(mine()){
   const m=this.motion,risk=comingAt(m.pose,m.cargo,this.reach,{x:p.x,z:p.z});let to:Point|null=b.at,quick=1.25;
   if(risk){const s=stepClear({x:p.x,z:p.z},m.pose,m.cargo,this.reach,this.solids(this.onForks??null,false));to=s?[s.x,s.z]:null;quick=PACE.aside;}
   const d=to?Math.hypot(to[0]-p.x,to[1]-p.z):0;
   // Nobody sets off across the front of a machine that is on the move: they wait for it to go by or stop.
   if(!risk&&to&&d>.3&&Math.abs(m.pose.speed)>.1&&[.25,.5,.75].some(u=>comingAt(m.pose,m.cargo,this.reach,{x:p.x+(to![0]-p.x)*u,z:p.z+(to![1]-p.z)*u},2.6,.35)))to=null;
   if(!risk&&to&&d>1.4){
    b.there=false;const goal=to,walk=this.moves.walk(a,this.round(a,[goal]),null,PACE.walk);let step=walk.next(0);
    while(!step.done){const dt=yield;if(!mine())break;if(comingAt(m.pose,m.cargo,this.reach,{x:p.x,z:p.z},.9,.4)||!b.at||Math.hypot(b.at[0]-goal[0],b.at[1]-goal[1])>1)break;step=walk.next(dt);}arms=0;
    if(!step.done)continue;
   }
   const dt=yield;if(!mine())break;
   if(to&&d>.02){const go=Math.min(d,dt*quick);p.x+=(to[0]-p.x)/d*go;p.z+=(to[1]-p.z)/d*go;}
   const by=turned(seat()-a.root.rotation.y);a.root.rotation.y+=clamp(by,-dt*4.5,dt*4.5);b.there=!risk&&!!b.at&&Math.hypot(b.at[0]-p.x,b.at[1]-p.z)<.45&&Math.abs(by)<.5;
   // Arms go up and come down, and move straight from one signal to the next: "stop" goes up at once.
   const want=risk?null:this.sign;if(want!==shown&&(want||(arms-=dt*6)<=0)){const from=shown;shown=want;arms=Math.max(0,arms);if(shown&&!from)armsFor(shown,this.time,pointing).forEach((h,i)=>hands[i].set(...h));if(shown==='left'||shown==='right'){const q=m.pose.heading,l=(shown==='left'?1:-1),y=a.root.rotation.y;pointing=l*(Math.cos(q)*Math.cos(y)+Math.sin(q)*Math.sin(y))>0?1:-1;}}else if(want===shown)arms=clamp(arms+(shown?dt*5:-dt*5),0,1);if(shown)armsFor(shown,this.time,pointing).forEach((h,i)=>hands[i].lerp(V(...h),Math.min(1,dt*11)));
   this.verbs.step(a,0,arms,1,shown?hands:undefined);
  }
  if(this.bank===b)b.actor=null;
  // Arms down, and wait there while it backs off.
  if(shown)yield* tween(.25,u=>this.verbs.step(a,0,arms*(1-u),1,hands));
 }
 private dropped(live:Live){
  const d=judge(this.state,live.unit,live.at),mine=!this.auto;live.place='loose';if(!counts(d)){this.onDrop?.(live.unit,d,mine);return;}
  live.place='mark';this.onDrop?.(live.unit,d,mine);if(d.result!=='bang'||!mine||d.off>.02)this.shuffle(live,d.mark!.mark,d.result==='backwards');
 }
 /** Whoever of the toilet crew has nothing on, the nearest to this place first. */
 private freeNear(x:number,z:number){const far=(a:Actor)=>Math.hypot(a.root.position.x-x,a.root.position.z-z);return this.mates.filter(a=>a.root.visible&&!this.busy.has(a)).sort((a,b)=>far(a)-far(b))[0];}
 private get free(){const p=this.motion.pose;return this.freeNear(p.x,p.z);}
 /** Machine well clear of this patch of ground. */
 private clearOf(r:{x:number;z:number;hx:number;hz:number;yaw:number},gap:number){const p=this.motion.pose,mid=.75,m={x:p.x+Math.sin(p.heading)*mid,z:p.z+Math.cos(p.heading)*mid,hx:.72+gap,hz:1.95+gap,yaw:p.heading};return !overlaps(m,r);}
 /** A mate walks the unit on to its line once the forks are out, or right round if the door faces the wrong way. */
 private shuffle(live:Live,mark:Spot,round:boolean){
  const self=this,job=function*(a:Actor):Script{
   try{
   const from={...live.at},rect=()=>({x:from.x,z:from.z,hx:HALF[live.unit.kind],hz:DEEP[live.unit.kind],yaw:from.yaw});while(!self.clearOf(rect(),.12)){yield;self.verbs.step(a);}
   if(from.x===mark.x&&from.z===mark.z&&!round)return;const side=live.unit.kind==='urinal'?PI:0,f=[Math.sin(mark.yaw+side),Math.cos(mark.yaw+side)],deep=DEEP[live.unit.kind],out=(d:number):Point=>[mark.x+f[0]*(deep+d),mark.z+f[1]*(deep+d)];yield* self.moves.walk(a,self.round(a,[out(1.1),out(.42)]),mark.yaw+side+PI,PACE.walk);self.loaded.add(a);
   const hold=(reach:number)=>{const k=live.unit.kind,s=Math.cos(a.root.rotation.y),n=Math.sin(a.root.rotation.y),pt=(x:number)=>V(live.at.x+x*s+f[0]*deep*.95,1.15,live.at.z-x*n+f[1]*deep*.95);self.verbs.step(a,.25*reach,reach,1.1,self.verbs.wrists(a,[pt(-Math.min(.3,HALF[k])),pt(Math.min(.3,HALF[k]))]));};
   yield* tween(.25,u=>hold(u));const put=(x:number,z:number,yaw:number,wob:number)=>{live.at={x,z,y:0,yaw};self.showUnit(live);self.leanUnit(live,wob,0);a.root.position.set(x+f[0]*(deep+.42),0,z+f[1]*(deep+.42));hold(1);},far=round?1.75:0;
   if(round){yield* tween(.9,u=>put(lerp(from.x,mark.x+f[0]*far,u),lerp(from.z,mark.z+f[1]*far,u),from.yaw,Math.sin(u*14)*.02));yield* tween(1.5,u=>put(mark.x+f[0]*far,mark.z+f[1]*far,spin(from.yaw,mark.yaw+.001,u),Math.sin(u*22)*.025));}
   const at={...live.at};yield* tween(round?.9:.75,u=>put(lerp(at.x,mark.x,u),lerp(at.z,mark.z,u),spin(at.yaw,mark.yaw,u),Math.sin(u*16)*.022*(1-u)));put(mark.x,mark.z,mark.yaw,0);yield* tween(.25,u=>hold(1-u));self.loaded.delete(a);
   }finally{self.shuffling--;}
   if(self.going)return;const [x,z]=self.mateSpot(self.mates.indexOf(a)),k=live.unit.kind,side=k==='urinal'?PI:0;yield* self.moves.walk(a,self.round(a,[[mark.x+Math.sin(mark.yaw+side)*(DEEP[k]+1.2),mark.z+Math.cos(mark.yaw+side)*(DEEP[k]+1.2)],[x,z]]),PI,PACE.walk);};
  this.shuffling++;this.chores.push(job);
 }
 /** Round the rows and the machine, never through them. */
 private round(a:Actor,to:readonly Point[]):Point[]{
  const {x,z}=a.root.position,boxes=[...this.unitBlocks(null,.4),...this.lotBlocks(.25),...this.fork.root.visible?[this.machineBlock()]:[]],b=boxes.find(b=>x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1),out=b?([[b.x0-.03,z],[b.x1+.03,z],[x,b.z0-.03],[x,b.z1+.03]] as Point[]).filter(([p,q])=>!boxes.some(o=>p>o.x0&&p<o.x1&&q>o.z0&&q<o.z1)).sort((p,q)=>Math.hypot(p[0]-x,p[1]-z)-Math.hypot(q[0]-x,q[1]-z))[0]:null;
  return wayRound([[x,z],...out?[out]:[],...to],boxes).slice(1);
 }
 private readonly chores:((a:Actor)=>Script)[]=[];
 /** It goes over: sideways or off the end of the forks, wherever there is room. False when its neighbours hold it up. */
 private topple(live:Live):boolean{
  const h=this.motion.pose.heading,a=h-live.at.yaw,{side,fore}=this.sway,ways=(fore>Math.abs(side)?[[0,1],[Math.sign(side)||1,0],[-(Math.sign(side)||1),0]]:[[Math.sign(side)||1,0],[-(Math.sign(side)||1),0],[0,1]]).map(([l,f])=>({x:Math.round(l*Math.cos(a)+f*Math.sin(a)),z:Math.round(-l*Math.sin(a)+f*Math.cos(a))}));
  const others=this.units.filter(u=>u!==live).map(u=>({x:u.at.x,z:u.at.z,hx:HALF[u.unit.kind],hz:DEEP[u.unit.kind],yaw:u.at.yaw})),way=ways.find(w=>{live.fall=w;const r=this.fallen(live);return !others.some(o=>overlaps(o,r))&&this.mates.every(m=>Math.hypot(m.root.position.x-r.x,m.root.position.z-r.z)>1.7);});
  if(!way){live.fall=undefined;return false;}live.fall=way;live.place='fallen';this.auto=null;const m=this.motion,y=live.at.y;m.carrying=false;m.pose.speed=0;live.at={x:live.at.x,z:live.at.z,yaw:live.at.yaw,y};const at0=lean(this.sway);this.sway=STILL;this.was='steady';this.onEvent?.('over');
  const self=this;this.falling=function*():Script{yield* tween(.62,u=>{const k=u*u;live.at.y=y*(1-k);self.showUnit(live);const q=at0+(PI/2-at0)*k;self.leanUnit(live,way.x*q,way.z*q);},false);yield* tween(.3,u=>{const q=PI/2-Math.sin(u*PI)*.06;self.leanUnit(live,way.x*q,way.z*q);},false);}();
  this.chores.push(a=>this.standUp(live,a));return true;
 }
 private falling?:Script;
 private *standUp(live:Live,a:Actor):Script{
  const w=live.fall!,k=live.unit.kind,tall=LOADS[k].height,pad=()=>this.fallen(live);let told=false;while(this.falling||!this.clearOf(pad(),.45)||!this.clearOf({x:live.at.x,z:live.at.z,hx:HALF[k],hz:DEEP[k],yaw:live.at.yaw},.12)){yield;this.verbs.step(a);if(!told&&!this.falling){told=true;this.onEvent?.('clear');}}
  const b=this.free,c=Math.cos(live.at.yaw),s=Math.sin(live.at.yaw),dx=w.x*c+w.z*s,dz=-w.x*s+w.z*c,edge=w.x?HALF[k]:DEEP[k],px=(d:number,across:number):Point=>[live.at.x+dx*d-dz*across,live.at.z+dz*d+dx*across],face=Math.atan2(-dx,-dz),pair=b&&b!==a?[a,b]:[a];let ready=0;const off=pair.length>1?.42:0;
  const come=function*(this:ToiletScene,m:Actor,i:number):Script{const across=(i?1:-1)*off,r=this.machineBlock();yield* this.moves.walk(m,wayRound([[m.root.position.x,m.root.position.z],px(edge+tall+.95,across),px(edge+tall+.36,across)],[r,...this.unitBlocks(live)]).slice(1),face,PACE.walk);ready++;while(live.fall)yield;const [x,z]=this.mateSpot(this.mates.indexOf(m));yield* this.moves.walk(m,this.round(m,[[x,z]]),PI,PACE.walk);};
  const other=pair[1]&&come.call(this,pair[1],1);if(other)this.busy.set(pair[1],other);const mine=come.call(this,a,0);
  while(ready<pair.length){const dt=yield;mine.next(dt);}
  // Hands under the top edge and walk it up.
  yield* tween(1.7,u=>{const q=PI/2*(1-u);this.leanUnit(live,w.x*q,w.z*q);const grip=lerp(tall*.98,1.05,Math.min(1,u*1.5)),r=edge+Math.sin(q)*grip,h=Math.max(.12,Math.cos(q)*grip);pair.forEach((m,i)=>{const across=(i?1:-1)*off,[x,z]=px(r+.36+.1*u,across);m.root.position.set(x,0,z);m.root.rotation.y=face;const [hx,hz]=px(r+.02,across);this.verbs.step(m,.95*(1-Math.min(1,u*1.6)),1,.8,this.verbs.wrists(m,[V(hx-dz*.17,h,hz+dx*.17),V(hx+dz*.17,h,hz-dx*.17)]));});});
  this.leanUnit(live,0,0);live.fall=undefined;live.at={...live.at,y:0};live.place='loose';this.onEvent?.('upright');let step=mine.next(0);while(!step.done)step=mine.next(yield);
 }
 private machineBlock():Block{const p=this.motion.pose,x=p.x+Math.sin(p.heading)*.75,z=p.z+Math.cos(p.heading)*.75,s=Math.abs(Math.sin(p.heading)),c=Math.abs(Math.cos(p.heading)),hx=.75*c+1.95*s+.4,hz=.75*s+1.95*c+.4;return {x0:x-hx,x1:x+hx,z0:z-hz,z1:z+hz};}
 private unitBlocks(skip:Live|null,room=.4):Block[]{return this.units.filter(u=>u!==skip&&u.place!=='forks').map(u=>{const hx=HALF[u.unit.kind]+room,hz=DEEP[u.unit.kind]+room;return {x0:u.at.x-hx,x1:u.at.x+hx,z0:u.at.z-hz,z1:u.at.z+hz};});}
 /** At the gate: the machine rolls on out, and the toilet crew walk after it once the last one is square. */
 private leave(){
  this.auto=null;const o=this.plan.out,at={x:o.x-3,z:o.z,h:-PI/2},p=this.motion.pose,a=axle(p),way=this.wayTo(at,null)??[];this.going={assist:new ForkliftAssist([...way,{kind:'drive',path:route(way.length?[at,{x:OFF,z:o.z}]:[a,{x:a.x+Math.sin(p.heading)*3,z:a.z+Math.cos(p.heading)*3},{x:a.x-7,z:o.z},{x:OFF,z:o.z}]),speed:2.4}]),walking:false};
 }
 private going:{assist:ForkliftAssist;walking:boolean}|null=null;private shuffling=0;
 private rollOff(dt:number){
  const g=this.going!,m=this.motion,o=this.plan.out,input=g.assist.input(m,null,dt);m.step(input,dt,[],[],null);const p=m.pose;this.fork.sync(p,dt,undefined,input);this.fork.sound(dt,p,input);
  if(!g.walking&&!this.shuffling&&!this.chores.length&&p.x<o.x-1){g.walking=true;this.bank=null;this.mates.forEach((a,i)=>{const self=this;this.busy.set(a,function*():Script{yield* wait(i*.7);yield* self.moves.walk(a,self.round(a,[[o.x-1,o.z+3.2+i*.8],[OFF,o.z+3.2+i*.8]]),null,PACE.walk);a.root.visible=false;}());});this.finish('out-1');}
  if(g.walking&&(g.assist.done||p.x<OFF+3)){this.fork.stop(false);this.fork.root.visible=false;this.going=null;}
 }
 // ---- site crew -------------------------------------------------------------
 get claimed():string[]{return [...this.working];}
 private begin(task:Task,hands:boolean,who:Actor){if(hands)this.yours={id:task.id,stage:task.stage};this.queue.push({task,hands,who});this.working.add(task.id);}
 /** On their way back to where the crew wait, so free for the next thing. */
 private readonly strolling=new Set<Actor>();private readonly idleAt=new Map<Actor,number>();
 private isFree(a:Actor){return (!this.busy.has(a)||this.strolling.has(a))&&!this.queue.some(q=>q.who===a);}
 /** Which step the player's own piece belongs to. */
 get yourStep():string|null{return this.yours?.stage??null;}private yours:{id:string;stage:string}|null=null;
 /** Something the player could take on now, whoever's it was. */
 get spare():Task|undefined{return this.state.hands&&this.isFree(this.me)?openTasks(this.state,this.claimed)[0]:undefined;}
 take():Task|undefined{const t=this.spare;if(t)this.begin(t,true,this.me);return t;}
 /** Everybody has their own stretch of fence, so nobody walks past work to get to work. */
 private stretch(t:Task):number{const n=this.plan.panels.length;return ['blocks','panels','clips','cloth'].includes(t.stage)?t.i<3?0:1+Math.min(2,Math.floor((t.i-3)/(n-3)*3)):this.crew.length;}
 /** Everybody with nothing on starts the next piece that is ready: the player on
  * their own few, the rest on whatever is earliest in the job and nearest to them. */
 crank():{task:Task;yours:boolean}[]{
  const out:{task:Task;yours:boolean}[]=[],hands=this.state.hands,lot=(t:Task)=>lotFor(this.store,t),far=(a:Actor,t:Task)=>{const i=lot(t),p=a.root.position,row=(d:Task)=>this.units[d.i].unit.mark,to=i!==null?this.store.lots[i]:t.stage==='clips'?this.plan.blocks[t.i]:t.stage==='doors'?this.units[t.i].unit.mark:this.plan.wayIn;return Math.hypot(p.x-to.x,p.z-to.z)+(t.stage==='basins'||t.stage==='water'?-40/* the cloth waits for these */:stageAt(t.stage)*4)+(t.stage==='doors'&&[...this.working].some(id=>id!==t.id&&/^door/.test(id)&&(q=>Math.abs(q.z-row(t).z)<1&&Math.abs(q.x-row(t).x)<3.2)(row(tasksOf(this.plan,'doors').find(d=>d.id===id)!)))?14:0)+(this.stretch(t)===this.crew.indexOf(a)?0:12)+(i!==null&&(this.stack.has(i)||this.queue.some(q=>lot(q.task)===i))?7:0);};
  for(const [k,a] of this.crew.entries()){
   if(!a.root.visible||!this.isFree(a))continue;const you=hands&&!k,
    // A stand takes two: the player and their mate have the first, the other two the second.
    list=openTasks(this.state,this.claimed).filter(t=>you?isYours(t):!(hands&&isYours(t))&&(t.stage!=='basins'||k===(t.i?2:0))&&(t.stage!=='hand-over'||!k)),t=list.sort((p,q)=>you?stageAt(p.stage)-stageAt(q.stage)||p.i-q.i:far(a,p)-far(a,q))[0];if(t){this.begin(t,you,a);out.push({task:t,yours:you});}}
  return out;
 }
 private get me(){return this.crew[0];}
 private dispatch(){
  for(let i=0;i<this.queue.length;i++){const {task,hands,who}=this.queue[i];if(this.busy.has(who)&&!this.strolling.has(who)||!hands&&this.time-this.lastOff<.4)continue;this.lastOff=this.time;this.queue.splice(i--,1);this.strolling.delete(who);this.idleAt.delete(who);this.busy.set(who,this.piece(task,who,hands));}
  for(const job of [...this.chores]){const a=this.free;if(!a)break;this.chores.splice(this.chores.indexOf(job),1);this.busy.set(a,job(a));}
  const b=this.bank;if(b&&!b.actor&&b.at){const a=this.freeNear(...b.at);if(a){b.actor=a;this.busy.set(a,this.guide(a));}}
  if(this.driving&&!this.bank)this.mates.forEach((a,i)=>{const [x,z]=this.mateSpot(i),p=a.root.position;if(a.root.visible&&!this.busy.has(a)&&Math.hypot(p.x-x,p.z-z)>.5&&[[p.x,p.z],[x,z]].every(([q,r])=>Math.hypot(this.motion.pose.x-q,this.motion.pose.z-r)>6))this.busy.set(a,this.moves.walk(a,this.round(a,[[x,z]]),PI,PACE.walk));});
  // Nothing to do: back to the store, out of everybody's way.
  if(this.crew[0].root.visible)this.crew.forEach((a,i)=>{const [x,z]=this.crewSpot(i),p=a.root.position;if(this.busy.has(a)||this.queue.some(q=>q.who===a)||Math.hypot(p.x-x,p.z-z)<.4||isPast(this.state,'cloth')&&!i)return;const since=this.idleAt.get(a)??this.time;this.idleAt.set(a,since);if(this.time-since<2)return;this.strolling.add(a);this.busy.set(a,this.stroll(a,[x,z]));});
 }
 /** Back to where they wait, out by the way in if they are inside. */
 private *stroll(a:Actor,to:Point):Script{const p=a.root.position,f=this.plan.fence,w=this.plan.wayIn;if(isPast(this.state,'panels')&&p.x>f.x0&&p.x<f.x1&&p.z>f.z0&&p.z<f.z1)yield* this.moves.walk(a,this.round(a,[[w.x+.4,w.z-.9],[w.x+.4,w.z+2.2]]),null,PACE.walk);yield* this.go(a,[to],-PI/2);}
 private piece(t:Task,a:Actor,hands:boolean):Script{return t.stage==='blocks'?this.block(t,a,hands):t.stage==='panels'?this.panel(t,a,hands):t.stage==='clips'?this.clip(t,a,hands):t.stage==='basins'?this.basin(t,a,hands):t.stage==='water'?this.water(t,a,hands):t.stage==='cloth'?this.cloth(t,a,hands):t.stage==='doors'?this.openDoor(t,a,hands):this.handOver(t,a,hands);}
 private letGo(a:Actor){if(this.you?.actor===a)this.you=null;}
 private finish(id:string){if(this.yours?.id===id)this.yours=null;this.working.delete(id);this.onDone?.(id);}
 private wall(g:number):Block{const f=this.plan.fence;return {x0:f.x0-g,x1:f.x1+g,z0:f.z0-g,z1:f.z1+g};}
 /** Nearest place outside the walking line round the fence. */
 private outside([x,z]:Point,g:number):Point|null{const b=this.wall(g+.03);if(x<=b.x0||x>=b.x1||z<=b.z0||z>=b.z1)return null;const d=[x-b.x0,b.x1-x,z-b.z0,b.z1-z],k=d.indexOf(Math.min(...d));return k===0?[b.x0,z]:k===1?[b.x1,z]:k===2?[x,b.z0]:[x,b.z1];}
 /** The way there without cutting through the compound. */
 private path(from:Point,to:readonly Point[],g:number):Point[]{const a=this.outside(from,g),end=to.at(-1)!,b=this.outside(end,g);return wayRound([from,...a?[a]:[],...to.slice(0,-1).map(q=>this.outside(q,g)??q),...b?[b]:[],end],[this.wall(g),...this.lotBlocks(.25)]).slice(1);}
 private *go(a:Actor,to:readonly Point[],face:number|null,speed:number=PACE.walk,each?:()=>void,g=LANE_BACK):Script{const p=a.root.position;yield* this.moves.walk(a,this.path([p.x,p.z],to,g),face,speed,each);}
 /** One at a time at the stack; the next one waits with the others. */
 private *fetch(a:Actor,lot:number,off:number,z:number):Script{
  const l=this.store.lots[lot],x=l.x-l.side*off,taken=()=>{const q=this.stack.get(lot);return !!q&&q.a!==a;};if(taken()){yield* this.go(a,[[l.x-l.side*3.1,l.z+(a.root.position.z>l.z?3.4:-3.4)]],l.side*PI/2);while(taken()){yield;this.verbs.step(a);}}
  this.stack.set(lot,{a,x,z});yield* this.go(a,[[x-l.side*1.3,z],[x,z]],l.side*PI/2);
 }
 // ---- bags of clips: on their belts when they walk on -------------------------
 private bagOf(a:Actor){return this.bags.find(b=>b.on===a);}
 /** The top of the bag on somebody's right hip. */
 private hip(a:Actor,y:number){const p=a.root.position,c=Math.cos(a.root.rotation.y),s=Math.sin(a.root.rotation.y);return V(p.x-.265*c+.03*s,y,p.z+.265*s+.03*c);}
 /** Who is at each lot of kit. */
 private readonly stack=new Map<number,{a:Actor;x:number;z:number}>();
 private *block(t:Task,a:Actor,hands:boolean):Script{
  const kit=this.blocks[t.i],b=this.plan.blocks[t.i],{n}=this.normal(t.i),face=Math.atan2(-n.x,-n.z),goal={x:b.x+n.x*.82,z:b.z+n.z*.82,yaw:face},hold=()=>this.moves.carryStep(a,kit,.72);const {lot}=this.store.rest.blocks[t.i],{side}=this.store.lots[lot];yield* this.fetch(a,lot,.42,kit.position.z);
  this.loaded.add(a);yield* this.moves.pickUp(a,kit,.72);const x=a.root.position.x;yield* tween(1.3,u=>{a.root.position.x=x-side*1.15*u;hold();});if(!(hands&&(yield* this.steer({kind:'carry',label:'BLOCK '+t.label,verb:'',actor:a,gait:GAIT.block,points:[[0,0,.27],[0,.36,.3]],goal},hold))))yield* this.go(a,[[goal.x,goal.z]],face,PACE.block,hold,LANE);
  yield* this.moves.setDown(a,kit,V(b.x,0,b.z),b.yaw);this.loaded.delete(a);this.letGo(a);this.finish(t.id);
 }
 private readonly grip=herasInventoryContact(beginnerHerasInventory('heras'))!;
 /** Panel upright across the front of whoever has it, by the mesh either side of the middle. `tip` lays it down flat ahead. */
 private holdPanel(a:Actor,kit:T.Object3D,y=LIFTED,tip=0,reach=1){
  const p=a.root.position,yaw=a.root.rotation.y,f=V(Math.sin(yaw),0,Math.cos(yaw));kit.position.set(p.x+f.x*REACH,y,p.z+f.z*REACH);kit.rotation.set(tip,yaw,0);kit.updateMatrixWorld(true);const h=lerp(this.grip.gripHeight,.55,tip/(PI/2)),s=Math.min(.34,this.grip.gripHalfSpan);this.verbs.step(a,.5*Math.min(1,tip),reach,.95,this.verbs.wrists(a,[kit.localToWorld(V(-s,h,-.02)),kit.localToWorld(V(s,h,-.02))]));
 }
 private *panel(t:Task,a:Actor,hands:boolean):Script{
  const kit=this.panels[t.i],q=this.plan.panels[t.i],n=V(Math.sin(q.yaw),0,Math.cos(q.yaw)),goal={x:q.x+n.x*REACH,z:q.z+n.z*REACH,yaw:turned(q.yaw+PI)},hold=()=>this.holdPanel(a,kit);const {lot}=this.store.rest.panels[t.i],{side}=this.store.lots[lot];yield* this.fetch(a,lot,.9+REACH,kit.position.z);
  this.loaded.add(a);const y0=kit.position.y;yield* tween(.75,u=>this.holdPanel(a,kit,lerp(y0,LIFTED,u),PI/2*(1-u),Math.min(1,u*4)));
  // Back off the stack before anybody turns with three metres of fence.
  const x=a.root.position.x;yield* tween(1.6,u=>{a.root.position.x=x-side*1.5*u;hold();});
  const tips:(readonly [number,number,number])[]=[[0,0,.27],[-1.3,REACH,.1],[1.3,REACH,.1],[-.65,REACH,.1],[.65,REACH,.1]];
  if(!(hands&&(yield* this.steer({kind:'panel',label:'PANEL '+t.label,verb:'',actor:a,gait:GAIT.panel,points:tips,goal},hold))))yield* this.go(a,[[goal.x,goal.z]],goal.yaw,PACE.panel,hold,LANE);
  yield* tween(.4,u=>this.holdPanel(a,kit,lerp(LIFTED,PANEL_Y,u)));kit.position.set(q.x,PANEL_Y,q.z);kit.rotation.set(0,q.yaw,0);yield* tween(.2,u=>this.verbs.step(a,0,1-u,.95));this.loaded.delete(a);this.letGo(a);this.finish(t.id);
 }
 private *clip(t:Task,a:Actor,hands:boolean):Script{
  const {x,z,n}=this.normal(t.i),face=Math.atan2(-n.x,-n.z),goal={x:x+n.x*.66,z:z+n.z*.66,yaw:face},g=this.clips[t.i];
  if(!hands||!(yield* this.steer({kind:'walk',label:'CLIP '+t.label,verb:'TIGHTEN',actor:a,gait:GAIT.walk,points:[[0,0,.25]],goal},()=>this.verbs.step(a),1.25)))yield* this.go(a,[[goal.x,goal.z]],face);
  const s=V(Math.cos(face),0,-Math.sin(face)),pose=(u:number,on:boolean)=>{const jit=on?Math.sin(this.time*70)*.006:0;g.position.set(x,CLIP_Y,z);g.scale.set(1,1,1+.5*(1-u));if(hands){this.driver.visible=true;this.driver.position.set(x+n.x*(.24+.05*(1-u))+jit,CLIP_Y-.2+jit,z+n.z*(.24+.05*(1-u)));this.driver.rotation.y=face;}
   const tool=V(x+n.x*.27,CLIP_Y-.14,z+n.z*.27).addScaledVector(s,-.02);this.verbs.step(a,0,1,1.3,this.verbs.wrists(a,[tool,V(x+n.x*.06,CLIP_Y-.02,z+n.z*.06).addScaledVector(s,.14)]));};
  // Hand in the bag, and out with a clip and whatever does it up.
  const mouth=this.hip(a,.94),left=V(x+n.x*.06,CLIP_Y-.02,z+n.z*.06).addScaledVector(s,.14),joint=V(x,CLIP_Y,z),tool=V(x+n.x*.27,CLIP_Y-.14,z+n.z*.27).addScaledVector(s,-.02),held=V(x+n.x*.29,CLIP_Y-.2,z+n.z*.29);
  const reach=(k:number,out:number,clip:boolean)=>{this.verbs.step(a,0,k,1.3,this.verbs.wrists(a,[mouth.clone().lerp(tool,out),V(a.root.position.x,1.1,a.root.position.z).addScaledVector(n,-.3).lerp(left,out)]));if(clip){g.visible=out>0;g.position.lerpVectors(mouth,joint,out);g.rotation.set(0,face+PI/2,0);g.scale.set(1,1,1.5);}if(hands){this.driver.visible=out>0;this.driver.position.lerpVectors(mouth,held,out);this.driver.rotation.y=face;}};
  yield* tween(.4,u=>reach(u,0,true));yield* tween(.55,u=>reach(1,Math.max(.001,u),true));this.rest(t);g.visible=true;
  if(hands)yield* this.press(1.25,pose);else yield* tween(1.4,u=>pose(u,false));g.scale.set(1,1,1);yield* tween(.4,u=>reach(1,1-u,false));this.driver.visible=false;yield* tween(.18,u=>this.verbs.step(a,0,1-u,1.2,this.verbs.wrists(a,[mouth,left])));this.letGo(a);this.finish(t.id);
 }
 /** Two people, one at each end, the stand level between them. `yaw` is the way the back one faces. */
 private pairPose(back:Actor,front:Actor,kit:T.Object3D,x:number,z:number,yaw:number,up:number,reach=1){
  const f=V(Math.sin(yaw),0,Math.cos(yaw)),end=.81;kit.position.set(x,up*.2,z);kit.rotation.set(0,yaw+PI/2,0);for(const [a,s] of [[back,-1],[front,1]] as const){a.root.position.set(x+f.x*s*(end+.4),0,z+f.z*s*(end+.4));a.root.rotation.y=s<0?yaw:yaw+PI;const g=V(x+f.x*s*end,.5+up*.2,z+f.z*s*end),w=V(f.z*.2,0,-f.x*.2);this.verbs.step(a,.55*(1-up)*reach,reach,.7,this.verbs.wrists(a,[g.clone().sub(w),g.clone().add(w)]));}
 }
 private *basin(t:Task,a:Actor,hands:boolean):Script{
  const kit=this.basins[t.i],b=this.plan.basins[t.i],mate=this.crew[t.i?3:1],k=kit.position,x0=k.x,z0=k.z,yaw0=-PI/2,ends=.81+.4;let free=false;const held=this.strolling.delete(mate)?undefined:this.busy.get(mate),self=this;
  let there=false;this.busy.set(mate,(function*():Script{if(held){let s=held.next(0);while(!s.done)s=held.next(yield);}yield* self.go(mate,[[x0-ends,z0]],PI/2);there=true;while(!free)yield;})());yield* this.go(a,[[x0-ends-.4,z0-1.2],[x0+ends,z0-1.2],[x0+ends,z0]],yaw0);while(!there){yield;this.verbs.step(a);}
  this.loaded.add(a);this.loaded.add(mate);yield* tween(.55,u=>this.pairPose(a,mate,kit,x0,z0,yaw0,u,Math.min(1,u*3)));
  const goal={x:b.x,z:b.z,yaw:turned(b.yaw-PI/2)},h:Pick<Hands,'body'>={body:{x:x0,z:z0,yaw:yaw0,speed:0}},pose=(q:Body)=>this.pairPose(a,mate,kit,q.x,q.z,q.yaw,1);
  if(!(hands&&(yield* this.steer({kind:'pair',label:'HAND CLEANING STAND',verb:'',actor:a,gait:GAIT.pair,points:[[0,0,.45],[0,ends,.27],[0,-ends,.27],[0,.7,.36],[0,-.7,.36]],goal,body:h.body},pose)))){
   const from:Point=[k.x,k.z],pts=this.path(from,[[goal.x,goal.z]],LANE_BACK);let q:Body={x:k.x,z:k.z,yaw:kit.rotation.y-PI/2,speed:0};const swing=function*(to:number):Script{const s={...q};yield* tween(Math.max(.2,Math.abs(turned(to-s.yaw))*1.05),u=>pose(q={...s,yaw:spin(s.yaw,to,u)}));},slide=function*(x:number,z:number):Script{const s={...q},d=Math.hypot(x-s.x,z-s.z);yield* tween(d/PACE.pair,u=>pose(q={...s,x:lerp(s.x,x,u),z:lerp(s.z,z,u)}),false);};
   // Long way round end first, then square to its spot and a sidestep in, so nobody backs through the fence.
   for(const [i,[x,z]] of pts.entries()){if(Math.hypot(x-q.x,z-q.z)<.05)continue;yield* swing(i===pts.length-1?goal.yaw:Math.atan2(x-q.x,z-q.z));yield* slide(x,z);}}
  yield* tween(.5,u=>this.pairPose(a,mate,kit,goal.x,goal.z,goal.yaw,1-u,1));yield* tween(.25,u=>this.pairPose(a,mate,kit,goal.x,goal.z,goal.yaw,0,1-u));this.loaded.delete(a);this.loaded.delete(mate);free=true;this.letGo(a);this.finish(t.id);
 }
 /** Where the hose goes on to the stand: the end nearest the tank. */
 private inlet(i:number){const b=this.plan.basins[i]??this.plan.basins[0],s=this.plan.ibc[i],c=Math.cos(b.yaw),side=Math.sign((s.x-b.x)*c)||1;return V(b.x+side*c*.79,.42,b.z-side*Math.sin(b.yaw)*.79);}
 private hoseLine(i:number):Point[]{const s=this.hoses[i].path[0],e=this.inlet(i),side=Math.sign(s[0]-e.x)||1;return [s,[s[0],s[1]-.7],[lerp(s[0],e.x,.55),lerp(s[1],e.z,.65)+.25],[e.x+side*.75,e.z+.12],[e.x+side*.3,e.z]];}
 private drawHose(h:{path:Point[];mesh:T.Mesh;end:T.Vector3},end:T.Vector3|null){
  if(end)h.end.copy(end);const s=this.tanks[this.hoses.indexOf(h)],out=V(h.path[0][0],.2,h.path[0][1]),pts=[out.clone().add(V((s.position.x-out.x)*.2,.01,(s.position.z-out.z)*.2)),...h.path.slice(1).map(([x,z])=>V(x,.035,z)),h.end.clone()];if(!end&&h.path.length<2)pts.push(out.clone().add(V(-.5,-.16,-.25)),out.clone().add(V(-.95,-.165,.1)));
  h.mesh.geometry.dispose();h.mesh.geometry=new T.TubeGeometry(new T.CatmullRomCurve3(pts,false,'centripetal'),Math.min(120,pts.length*7),.028,7);
 }
 private *water(t:Task,a:Actor,hands:boolean):Script{
  const h=this.hoses[t.i],[sx,sz]=h.path[0],e=this.inlet(t.i),side=Math.sign(sx-e.x)||1,goal={x:e.x+side*.52,z:e.z,yaw:-side*PI/2},p=a.root.position;h.path=[h.path[0]];yield* this.go(a,[[sx-.75,sz-1],[sx-.75,sz-.15]],PI/2);yield* this.verbs.work(a,()=>V(sx-.35,.12,sz-.1),.5,{crouch:.9});this.loaded.add(a);
  let laid=0;const carry=()=>{const y=a.root.rotation.y,f=V(Math.sin(y),0,Math.cos(y)),hand=V(p.x+f.x*.34+f.z*-.12,.78,p.z+f.z*.34+f.x*.12),back:Point=[p.x-f.x*.35-f.z*.2,p.z-f.z*.35+f.x*.2],l=h.path.at(-1)!;if(Math.hypot(back[0]-l[0],back[1]-l[1])>.42&&h.path.length<70)h.path.push(back);if(this.time-laid>.05){laid=this.time;this.drawHose(h,hand);}this.verbs.step(a,0,1,.8,this.verbs.wrists(a,[hand.clone().add(V(-f.z*.1,0,f.x*.1)),hand.clone().add(V(f.z*.06,-.05,-f.x*.06))]));};
  if(!(hands&&(yield* this.steer({kind:'hose',label:'WATER HOSE',verb:'CONNECT',actor:a,gait:GAIT.hose,points:[[0,0,.27]],goal},carry,1.1))))yield* this.moves.walk(a,[[lerp(sx,goal.x,.5),lerp(sz,goal.z,.5)+.4],[goal.x,goal.z]],goal.yaw,PACE.hose,carry);
  const from=h.end.clone(),pose=(u:number)=>{const at=from.clone().lerp(e,Math.min(1,u*1.6)),w=u>.62?Math.sin(this.time*9)*.03:0;this.drawHose(h,at);this.verbs.step(a,.75*Math.min(1,u*3),1,.6,this.verbs.wrists(a,[at.clone().add(V(side*.05,.04+w,-.06)),at.clone().add(V(side*.16,-.02-w,.06))]));};
  if(hands)yield* this.press(1.1,pose);else yield* tween(1.3,pose);this.drawHose(h,e);yield* tween(.3,u=>this.verbs.step(a,.75*(1-u),1-u,.7));this.loaded.delete(a);this.letGo(a);this.finish(t.id);
 }
 private *cloth(t:Task,a:Actor,hands:boolean):Script{
  const c=this.cloths[t.i],q=this.plan.panels[t.i],n=V(Math.sin(q.yaw),0,Math.cos(q.yaw)),d=V(Math.cos(q.yaw),0,-Math.sin(q.yaw)),spot=(along:number,out=.64):Point=>[q.x+d.x*along+n.x*out,q.z+d.z*along+n.z*out],face=Math.atan2(d.x,d.z),goal={x:spot(1.2)[0],z:spot(1.2)[1],yaw:face},p=a.root.position,r=c.roll;
  const {lot}=this.store.rest.cloth[t.i],{side}=this.store.lots[lot];yield* this.fetch(a,lot,.42,r.position.z);const from=r.position.clone(),arms=(u:number)=>{const y=a.root.rotation.y,f=V(Math.sin(y),0,Math.cos(y));return V(p.x+f.x*.36,lerp(.3,.18,u),p.z+f.z*.36);};
  this.loaded.add(a);const held=(at:T.Vector3,k=1)=>this.verbs.step(a,0,k,1,this.verbs.wrists(a,[at.clone().setY(.86),at.clone().setY(1.22)]));yield* tween(.8,u=>{r.position.lerpVectors(from,arms(1),u);r.rotation.set(0,a.root.rotation.y*u,PI/2*(1-u));held(r.position,u);});
  const carry=()=>{r.position.copy(arms(1));held(r.position);};const x=p.x;yield* tween(1.2,u=>{p.x=x-side*1.15*u;carry();});yield* this.go(a,[spot(-1.62)],face,PACE.roll,carry,hands?LANE_BACK:LANE);
  // First edge on the post, then walk it along: the roll gets thinner as the fence goes green.
  const pay=()=>{const along=(p.x-q.x)*d.x+(p.z-q.z)*d.z+.36;c.u=clamp(Math.max(c.u,(along+1.5)/3),0,1);const at=spot(-1.5+3*c.u,.15);r.visible=true;r.position.set(at[0],PANEL_Y+.02,at[1]);r.rotation.set(0,0,0);const k=.045+.065*Math.sqrt(1-c.u);r.scale.set(k,1,k);this.showCloth(c);const w=V(at[0]+n.x*k,0,at[1]+n.z*k),l=Math.hypot(w.x-p.x,w.z-p.z);if(l>.72)w.lerp(V(p.x,0,p.z),1-.72/l);this.verbs.step(a,0,1,1,this.verbs.wrists(a,[w.clone().setY(.86),w.clone().setY(1.22)]));};
  if(!(hands&&(yield* this.steer({kind:'cloth',label:'GREEN CLOTH',verb:'PULL TIGHT',actor:a,gait:GAIT.pay,points:[[0,0,.27]],goal,route:[]},pay,.95)))){const [gx,gz]=[goal.x,goal.z];yield* this.moves.walk(a,[[gx,gz]],face,PACE.pay,pay);}
  const tight=(u:number)=>{c.u=1;c.slack=1-u;this.showCloth(c);const at=spot(1.45,.1);const w=V(at[0],0,at[1]),l=Math.hypot(w.x-p.x,w.z-p.z);if(l>.66)w.lerp(V(p.x,0,p.z),1-.66/l);this.verbs.step(a,.2*u,1,1,this.verbs.wrists(a,[w.clone().setY(lerp(.7,1,u)),w.clone().setY(lerp(1.5,1.62,u))]));};
  if(hands)yield* this.press(.95,tight);else yield* tween(.9,tight);c.slack=0;this.showCloth(c);yield* tween(.2,u=>this.verbs.step(a,0,1-u,1.1));this.loaded.delete(a);this.letGo(a);this.finish(t.id);
 }
 private leaf(u:Live){const h=u.door.position,wide=u.unit.kind==='access';return {hinge:h,handle:wide?1.46:.78,stand:wide?1.12:.66};}
 private *openDoor(t:Task,a:Actor,hands:boolean):Script{
  const u=this.units[t.i],{hinge,handle,stand}=this.leaf(u),m=u.root,at=(x:number,y:number,z:number)=>m.localToWorld(V(x,y,z)),p=a.root.position,w=this.plan.wayIn;m.updateMatrixWorld(true);const s=at(stand,0,hinge.z+.66),k=at(hinge.x+handle,1.02,hinge.z+.1),face=Math.atan2(k.x-s.x,k.z-s.z),goal={x:s.x,z:s.z,yaw:face};
  const inside=p.x>this.plan.fence.x0&&p.x<this.plan.fence.x1&&p.z<this.plan.fence.z1&&p.z>this.plan.fence.z0,way:Point[]=inside?[]:[...this.path([p.x,p.z],[[w.x,w.z+1.6]],LANE),[w.x,w.z-.9]],step=at(stand,0,hinge.z+1.15),route=this.round(a,[...way,[step.x,step.z],[s.x,s.z]]);
  if(!hands||!(yield* this.steer({kind:'walk',label:'DOOR '+t.label,verb:'OPEN',actor:a,gait:GAIT.walk,points:[[0,0,.25]],goal,route},()=>this.verbs.step(a),.8)))yield* this.moves.walk(a,route,face,PACE.walk);
  const wide=u.unit.kind==='access',open=(k:number)=>{const q=1.75*k;u.door.rotation.y=-q;const h=at(hinge.x+handle*Math.cos(q),1.02,hinge.z+handle*Math.sin(q)+.06),l=Math.hypot(h.x-p.x,h.z-p.z),reach=1-T.MathUtils.smoothstep(k,.32,.55);if(l>.7)h.lerp(V(p.x,1.02,p.z),1-.7/l);this.verbs.step(a,0,reach,1,[...this.verbs.wrists(a,[h,h.clone().add(V(0,-.05,0))])].map((v,i)=>i?v:V(-.17,.78,.06)));};
  if(hands)yield* this.press(wide?1.05:.8,open);else yield* tween(.9,open);this.onEvent?.('door');yield* wait(.3);this.letGo(a);this.finish(t.id);const self=this,door=u.door;this.closing.push(function*():Script{yield* wait(1);yield* tween(.8,u=>{door.rotation.y=-1.75*(1-u);});self.onEvent?.('tight');}());
 }
 private readonly closing:Script[]=[];
 private *handOver(t:Task,a:Actor,hands:boolean):Script{
  const [x,z]=this.attendantSpot,p=a.root.position,w=this.plan.wayIn,goal={x:x+1,z:z+.35,yaw:-PI/2},inside=p.z<this.plan.fence.z1,route=this.round(a,[...(inside?[[w.x+.5,w.z-1]]:[]) as Point[],[goal.x,goal.z]]);
  if(!hands||!(yield* this.steer({kind:'walk',label:'HAND IT OVER',verb:'ALL YOURS',actor:a,gait:GAIT.walk,points:[[0,0,.25]],goal,route},()=>this.verbs.step(a),.6)))yield* this.moves.walk(a,route,goal.yaw,PACE.walk);
  while(this.busy.has(this.attendant)){yield;this.verbs.step(a);}yield* this.moves.turn(this.attendant,PI/2);const shake=(u:number)=>{const at=V((p.x+x)/2,1.02+Math.sin(u*18)*.035,(p.z+z)/2);for(const m of [a,this.attendant])this.verbs.step(m,0,Math.min(1,u*4),1,this.verbs.wrists(m,[at,at.clone().add(V(0,-.04,0))]).map((v,i)=>i?v:V(-.17,.78,.06)));};
  if(hands)yield* this.press(1,shake);else yield* tween(1.1,shake);yield* tween(.3,u=>{for(const m of [a,this.attendant])this.verbs.step(m,0,1-u,1);});this.letGo(a);this.finish(t.id);
 }
 // ---- in the player's hands -------------------------------------------------
 private rounds(h:Hands):Round[]{return [...this.crew,...this.mates,this.attendant].filter(o=>o!==h.actor&&o.root.visible&&!(h.kind==='pair'&&this.loaded.has(o))).map(o=>({x:o.root.position.x,z:o.root.position.z,r:.22}));}
 private rects(h:Hands):Block[]{
  const p=this.plan,out:Block[]=[],near=h.fit.off<1.1,end=this.state.stage==='hand-over';
  for(const u of this.units){const k=u.unit.kind,c=Math.cos(u.at.yaw)<0?-1:1;out.push({x0:u.at.x-HALF[k],x1:u.at.x+HALF[k],z0:u.at.z-DEEP[k],z1:u.at.z+DEEP[k]});
   // An open door stands out in front.
   if(u.door.rotation.y<-.15){const {hinge,handle}=this.leaf(u),x=u.at.x+hinge.x*c,z=u.at.z+hinge.z*c,l=handle+.12;out.push({x0:Math.min(x,x-.2*c),x1:Math.max(x,x-.2*c),z0:Math.min(z,z+l*c),z1:Math.max(z,z+l*c)});}}
  for(const t of tasksOf(p,'panels'))if(isDone(this.state,t)&&!(h.kind==='panel'&&near)){const q=p.panels[t.i],x=Math.abs(Math.cos(q.yaw))*1.5+.05,z=Math.abs(Math.sin(q.yaw))*1.5+.05;out.push({x0:q.x-x,x1:q.x+x,z0:q.z-z,z1:q.z+z});}
  p.basins.forEach((b,i)=>{if(!this.working.has('basin-'+(i+1))&&isDone(this.state,tasksOf(p,'basins')[i])&&!(h.kind==='hose'&&near))out.push({x0:b.x-.81,x1:b.x+.81,z0:b.z-.36,z1:b.z+.36});});
  for(const s of p.ibc)out.push({x0:s.x-.63,x1:s.x+.63,z0:s.z-.57,z1:s.z+.57});if(!end)out.push(...this.lotBlocks());return out;
 }
 /** Shove the whole load off whatever any part of it touches. */
 private clear(h:Hands,b:Body):{body:Body;hit:number}{
  let {x,z}=b,hit=0;const f=[Math.sin(b.yaw),Math.cos(b.yaw)],rounds=this.rounds(h),rects=this.rects(h);
  for(const [side,ahead,r] of h.points){const px=()=>x+f[0]*ahead+f[1]*side,pz=()=>z+f[1]*ahead-f[0]*side,push=(dx:number,dz:number)=>{x+=dx;z+=dz;const l=Math.hypot(dx,dz)||1;hit=Math.max(hit,-(f[0]*dx+f[1]*dz)/l*b.speed);};
   for(const o of rounds){const dx=px()-o.x,dz=pz()-o.z,d=Math.hypot(dx,dz)||.001,gap=r+o.r-d;if(gap>0)push(dx/d*gap,dz/d*gap);}
   for(const o of rects){const X=px(),Z=pz();if(X<=o.x0-r||X>=o.x1+r||Z<=o.z0-r||Z>=o.z1+r)continue;/* round a corner, not caught on it */const cx=X-clamp(X,o.x0,o.x1),cz=Z-clamp(Z,o.z0,o.z1),far=Math.hypot(cx,cz);if(far>1e-6){if(far<r)push(cx/far*(r-far),cz/far*(r-far));continue;}const [dx,dz]=([[o.x0-r-X,0],[o.x1+r-X,0],[0,o.z0-r-Z],[0,o.z1+r-Z]] as Point[]).sort((p,q)=>Math.hypot(...p)-Math.hypot(...q))[0];push(dx,dz);}}
  return {body:{...b,x:clamp(x,this.plan.fence.x0-9,this.plan.fence.x1+9),z:clamp(z,this.plan.fence.z0-9,this.plan.fence.z1+9),speed:hit>.2?b.speed*.35:b.speed},hit};
 }
 private handle(h:Hands,dt:number){
  const slow=h.fit.off<1?.5:1,{body,hit}=this.clear(h,guide(drive(h.body,this.hand,{...h.gait,forward:h.gait.forward*slow},dt),h.goal,dt));if(hit>.9&&this.time-this.knockAt>1.2){this.knockAt=this.time;this.onEvent?.('knock');}h.body=body;
  while(h.route.length>1){const [a,b]=h.route,d=(p:Point)=>Math.hypot(p[0]-body.x,p[1]-body.z);if(d(a)<1.3||d(b)<Math.hypot(a[0]-b[0],a[1]-b[1])*.96)h.route.shift();else break;}h.fit=fit(body,h.goal);
 }
 /** Theirs until it sits on its mark. False when the crew are told to finish it. */
 private *steer(o:Omit<Hands,'body'|'route'|'fit'|'press'>&{body?:Body;route?:Point[]},pose:(b:Body)=>void,then=0):Generator<void,boolean,number>{
  if(!this.state.hands)return false;const p=o.actor.root.position,body=o.body??{x:p.x,z:p.z,yaw:o.actor.root.rotation.y,speed:0},h:Hands={...o,body,route:o.route?.length?o.route:o.route?[[o.goal.x,o.goal.z]]:this.path([body.x,body.z],[[o.goal.x,o.goal.z]],o.kind==='panel'?LANE:o.kind==='pair'?3.2:1.4),fit:fit(body,o.goal),press:null},put=(b:Body)=>{if(o.kind!=='pair'){p.set(b.x,0,b.z);o.actor.root.rotation.y=b.yaw;}pose(b);};
  this.you=h;this.easy=false;this.orbitBy=0;this.onEvent?.('yours');let on=0;while(!this.easy){const dt=yield;this.handle(h,dt);put(h.body);on=h.fit.on&&Math.abs(h.body.speed)<1?on+dt:0;if(on>.16)break;}
  if(this.easy){this.easy=false;this.you=null;return false;}
  if(!then)this.onEvent?.(h.fit.bang?'bang':'down');const from=h.body,g=o.goal;yield* tween(.28,u=>{h.body={x:lerp(from.x,g.x,u),z:lerp(from.z,g.z,u),yaw:spin(from.yaw,g.yaw,u),speed:0};put(h.body);});if(then){h.press=0;this.onEvent?.('hold');}else this.you=null;return true;
 }
 /** Hold the button to do it up. The crew finish it if asked. */
 private *press(seconds:number,pose:(u:number,on:boolean)=>void):Script{let u=0;const h=this.you;while(u<1){const dt=yield,on=this.easy||!h||this.hand.spray;if(on)u=Math.min(1,u+dt/seconds);if(h)h.press=u;pose(u,on);}this.easy=false;this.onEvent?.('tight');}
 letCrew(){this.easy=true;}
 setHands(hands:boolean){this.state={...this.state,hands};if(!hands){this.letCrew();for(const q of this.queue)q.hands=false;}}
 private buildTape(){
  const m=new T.MeshBasicMaterial({color:0xffcf59,transparent:true,opacity:.95,depthWrite:false,side:T.DoubleSide}),strip=(w:number,d:number,x:number,z:number)=>{const o=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-PI/2),m);o.position.set(x,.034,z);this.tape.add(o);};for(const s of [-1,1]){strip(.07,1,s*.5,0);strip(1.07,.07,0,s*.5);}this.tape.visible=false;
  const s=new T.Shape([new T.Vector2(-.2,-.25),new T.Vector2(0,.4),new T.Vector2(.2,-.25),new T.Vector2(0,-.12)]),a=new T.Mesh(new T.ShapeGeometry(s).rotateX(PI/2),new T.MeshBasicMaterial({color:0x7ee0ff,transparent:true,opacity:.95,depthWrite:false,side:T.DoubleSide}));a.visible=false;const seen=(a.material as T.MeshBasicMaterial).clone();for(let i=0;i<WAY.count;i++){const o=new T.Mesh(a.geometry,seen);o.renderOrder=3;this.trail.add(o);}
  const bar=(w:number,d:number,x:number,z:number)=>{const o=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-PI/2),a.material);o.position.set(x,.045,z-F25.frontAxle);this.outline.add(o);},half=F25.half,mid=(F25.face+F25.rear)/2,long=F25.face-F25.rear;
  for(const q of [-1,1]){bar(.08,long,q*half,mid);bar(2*half+.08,.08,0,q>0?F25.face:F25.rear);bar(.13,F25.tip-F25.face,q*.3,(F25.tip+F25.face)/2);}this.trail.visible=this.outline.visible=false;this.world.add(this.tape,this.trail,this.outline,a);return a;
 }
 /** Out, round, back across in reverse and nose in, from where the player picked it up or took over. Off that way, or
  * with one that was left askew, there is only the plain arrow. */
 private leadOn():Lead|null{
  const live=this.onForks,m=this.motion;if(!live||this.auto||!this.driving||!m.carrying){this.way=null;return null;}
  if(this.way?.unit!==live){const mark=markFor(this.state,live.unit,live.unit.mark),h=mark?wrapAngle(mark.mark.yaw-wrapAngle(live.at.yaw-m.pose.heading)):0;this.way=!mark?null:{unit:live,mark,way:CarryWay.plan(m.pose,mark.mark,h,LOADS[live.unit.kind],this.reach,this.solids(live,false))};}
  const lead=this.way?.way?.look(m.pose,Math.max(0,Math.min(.5,this.time-this.leadAt)));this.leadAt=this.time;return lead&&!lead.lost?lead:null;
 }
 /** Tape where it goes, and an arrow that points the way: on foot and on the forklift alike. */
 private pointTheWay(){
  const h=this.you,p=this.motion.pose,live=this.onForks,m=this.tape.children[0] as T.Mesh,paint=m.material as T.MeshBasicMaterial;let spot:Spot|null=null,wide=1,deep=1,to:Point|null=null,from:Body=h?.body??{x:p.x,z:p.z,yaw:p.heading,speed:0},ok=!!h?.fit.on,near=h?h.fit.off<1.3:false,ahead=1.25;const lead=this.lead=this.leadOn();
  if(h){if(h.press===null){spot={...h.goal};if(h.kind==='panel'||h.kind==='carry'){const d=h.kind==='panel'?REACH:.82;spot={x:h.goal.x+Math.sin(h.goal.yaw)*d,z:h.goal.z+Math.cos(h.goal.yaw)*d,yaw:h.goal.yaw};wide=h.kind==='panel'?3:.9;deep=h.kind==='panel'?.5:.9;}if(h.kind==='pair'){wide=.95;deep=1.9;}to=h.route[0]??null;}}
  else if(this.driving&&!this.auto){ahead=3.5;const a=axle(p);from={...from,x:a.x,z:a.z};if(this.state.stage==='pull-out'){spot=this.plan.out;wide=deep=2.6;to=[spot.x,spot.z];near=false;}else if(live){if(p.speed<-.05||this.back.on)ahead=5;const k=this.bank?.mark??markFor(this.state,live.unit,live.at);if(k){spot=k.mark;wide=HALF[live.unit.kind]*2+.2;deep=DEEP[live.unit.kind]*2+.2;to=[spot.x,spot.z];ok=this.readout.ok;near=Math.hypot(live.at.x-spot.x,live.at.z-spot.z)<2.4;}}else if(this.target){const t=this.target.at;spot=t;wide=HALF[this.target.unit.kind]*2+.3;deep=DEEP[this.target.unit.kind]*2+.3;to=[t.x,t.z];near=Math.hypot(t.x-p.x,t.z-p.z)<4.5;}}
  this.tape.visible=!!spot;if(spot){this.tape.position.set(spot.x,0,spot.z);this.tape.rotation.y=spot.yaw;this.tape.scale.set(wide,1,deep);paint.color.setHex(ok?0x5df09a:0xffcf59);paint.opacity=this.reduced?.95:.75+.25*Math.sin(this.time*5);}
  this.arrow.visible=!!to&&!near&&!lead;/* The turn in is only straight for the last bit, so the arrows stay until it is nearly on the tape. */this.trail.visible=!!lead&&!(near&&live&&spot&&Math.hypot(live.at.x-spot.x,live.at.z-spot.z)<.9);this.outline.visible=!!lead&&lead.part!=='in';if(lead){/* Nobody sees the ground past a toilet on the forks: going forwards the arrows show through it, but never over the truck, another toilet or somebody. */const seen=(this.trail.children[0] as T.Mesh).material as T.MeshBasicMaterial,eye=this.camera.position,hide=lead.reverse?[]:[...this.solids(live??null),{id:'the truck',x:p.x+Math.sin(p.heading)*.19,z:p.z+Math.cos(p.heading)*.19,hx:F25.half,hz:1.36,yaw:p.heading,y1:2.2}];seen.depthTest=lead.reverse;seen.opacity=lead.reverse?.95:.8;this.trail.children.forEach((o,i)=>{const q=lead.marks[i];o.visible=!!q&&(lead.reverse?i>=1||lead.marks.length<2:[-.32,.1,.5].every(d=>inSight(eye,{x:q.x+Math.sin(q.yaw)*d,z:q.z+Math.cos(q.yaw)*d},hide)));if(q){o.position.set(q.x,.05,q.z);o.rotation.y=q.yaw;o.scale.setScalar(1.25);}});this.outline.position.set(lead.truck.x,0,lead.truck.z);this.outline.rotation.y=lead.truck.heading;}this.leadTurn=null;if(lead&&this.trail.visible){const f=this.camera.getWorldDirection(new T.Vector3());this.leadTurn=wayOnScreen(lead,p,Math.atan2(f.x,f.z));}if(to){const dx=to[0]-from.x,dz=to[1]-from.z,d=Math.hypot(dx,dz)||1,o=Math.min(ahead,d*.8);this.arrow.position.set(from.x+dx/d*o,.05,from.z+dz/d*o);this.arrow.rotation.y=Math.atan2(dx,dz);this.arrow.scale.setScalar(h?1:1.7);}
 }
 // ---- picture ----------------------------------------------------------------
 setOverview(on:boolean){this.overview=on;this.orbitBy=0;}get isOverview(){return this.overview;}
 orbit(by:number){this.orbitBy=clamp(this.orbitBy+by,-1.1,1.1);}
 private resize(){const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);this.framed=false;}
 private get upright(){return this.camera.aspect<1;}
 private shot():Shot{
  const f=this.plan.fence,mid=V((f.x0+f.x1)/2,.9,(f.z0+f.z1)/2),wide=f.x1-f.x0+1.5,s=this.state;
  if(this.overview)return {at:mid.clone().add(V(0,0,isPast(s,'place')?0:-6)),dir:V(.25,.75,1),wide:wide+(isPast(s,'place')?1:4),high:8};
  if(s.stage===CHOOSE)return {at:V(1,1,this.stockZ),dir:V(-.35,.32,1),wide:15,high:5};const jim=this.jimShot();if(jim)return jim;if(s.stage===COMPLETE)return {at:mid.clone().add(V(0,.2,1.5)),dir:V(-.2,.34,1),wide,high:4.5};
  const lead=this.crew.find(a=>this.busy.has(a)&&this.loaded.has(a))??this.crew.find(a=>this.busy.has(a))??this.me,q=lead.root.position,dir=V(q.x-mid.x,0,q.z-mid.z).normalize();return {at:V(q.x,1,q.z),dir:dir.setY(.5),wide:4.6,high:3};
 }
 private aim(eye:T.Vector3,at:T.Vector3,k:number,fov:number){this.framed=true;this.eyeAt.lerp(eye,k);this.lookAt.lerp(at,k);this.camera.position.copy(this.eyeAt);this.camera.lookAt(this.lookAt);const f=lerp(this.camera.fov,fov,Math.max(k,.12));if(Math.abs(f-this.camera.fov)>.01){this.camera.fov=f;this.camera.updateProjectionMatrix();}}
 private film(dt:number){
  const cut=!this.framed||this.reduced,h=this.you,light=(p:T.Vector3)=>{this.sun.target.position.set(p.x,0,p.z);this.sun.position.set(p.x-11,21,p.z+13);};
  this.carryView+=((this.motion.carrying?1:0)-this.carryView)*Math.min(1,dt*3);
  if(!this.overview&&(this.state.stage==='place'||this.state.stage==='pull-out')){
   const p=this.motion.pose,wide=this.upright?1.35:1;this.back.look(dt,this.reduced);const turn=this.view==='chase'||this.view==='cab'?this.back.turn:0,cab=this.view==='cab';
   // In the cab one drag to a side puts the head out of that side.
   if(cab&&this.motion.carrying&&!this.back.on&&!this.auto)this.look.yaw=this.out.drag(this.look.yaw)?0:this.out.hold(this.look.yaw);this.out.look(p,this.motion.cargo.hx,this.solids(this.onForks??null),dt);this.out.step(dt,this.reduced);const look={...this.look,zoom:this.look.zoom*this.framing},c=this.fork.view(this.view,p,look,this.carryView,wide,turn,{lean:this.out.lean,half:this.motion.cargo.hx,glance:this.glance});this.glanceAt(c,dt,turn);this.frameMate(c,dt,turn);
   if(this.upright&&cab)uprightSeat(c,(1-this.carryView)*(1-turn));
   if(this.upright&&this.carryView<1&&this.view==='forks'){const s=Math.sin(p.heading),q=Math.cos(p.heading),at=(ahead:number,left:number,y:number)=>V(p.x+s*ahead+q*left,y,p.z+q*ahead-s*left),mix=1-this.carryView;c.eye.lerp(at(-.42,-2.32+p.shift,p.fork+1.13),mix);c.target.lerp(at(2.1,p.shift-.22,p.fork+.12),mix);c.fov=lerp(c.fov,76,mix);}
   // Chase: a touch higher and wider once two metres of toilet are up front.
   if(this.view==='chase'){c.eye.y+=this.carryView*(this.upright?1.1:.7);c.fov+=this.upright?6:0;}
   if(this.view==='chase')this.lookOver(c.eye,p,dt,turn);
   const jump=this.view!==this.shown;this.shown=this.view;this.aim(c.eye,c.target,cut||jump||this.view!=='chase'?1:1-Math.exp(-dt*9),c.fov);light(V(p.x+Math.sin(p.heading)*2,0,p.z+Math.cos(p.heading)*2));return;}
  this.fork.setOperatorVisible(true);this.shown=null;
  if(h&&!this.overview){
   const b=h.body,yaw=b.yaw+this.orbitBy,f=V(Math.sin(yaw),0,Math.cos(yaw)),side=h.press!==null?.55:0,walls=[...this.rects(h)];let d=h.kind==='pair'?5.2:h.kind==='panel'?4.9:h.press!==null?2.9:4.2,eye=V(0,0,0);for(;d>1.5;d-=.2){eye=V(b.x-f.x*d-f.z*side,2.35+d*.22,b.z-f.z*d+f.x*side);if(!walls.some(w=>eye.x>w.x0-.25&&eye.x<w.x1+.25&&eye.z>w.z0-.25&&eye.z<w.z1+.25))break;}
   if(h.kind==='panel')eye.y+=.9;this.aim(eye,V(b.x+f.x*2.2,h.press!==null?1.15:.85,b.z+f.z*2.2),cut?1:1-Math.exp(-dt*4.8),this.upright?60:52);light(V(b.x,0,b.z));return;}
  const s=this.shot(),dir=s.dir.normalize().applyAxisAngle(V(0,1,0),this.orbitBy),tv=Math.tan(46*PI/360),far=Math.max(s.wide/2/(tv*this.camera.aspect),s.high/2/tv)+2;this.aim(s.at.clone().addScaledVector(dir,far),s.at,cut?1:1-Math.exp(-dt*2.4),46);light(this.lookAt);
 }
 /** Upright the picture reaches down to the ground close by, so a toilet between the camera and the
  * machine would fill the bottom of it: come in closer and look down over the top of it instead. */
 private lookOver(eye:T.Vector3,p:{x:number;z:number},dt:number,turn:number){
  const dx=p.x-eye.x,dz=p.z-eye.z;
  const want=this.upright&&turn<.3&&this.unitBlocks(null,.3).some(b=>crosses(eye,p,{x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2,hx:(b.x1-b.x0)/2,hz:(b.z1-b.z0)/2},1.3))?1:0;this.overTop+=(want-this.overTop)*(this.reduced?1:Math.min(1,dt*2.2));const k=T.MathUtils.smoothstep(this.overTop,0,1);eye.x+=dx*.42*k;eye.z+=dz*.42*k;eye.y*=1+.1*k;
 }
 private overTop=0;
 /** From outside: stand back and move over just enough to keep the banksman and the
  * machine together in the clear part of the screen, between the buttons. */
 private frameMate(c:{eye:T.Vector3;target:T.Vector3;fov:number},dt:number,turn:number){
  const n=this.need,b=this.bank,a=b?.actor&&n&&this.view==='chase'&&!this.auto?.assist.done&&turn<.6&&(n.near||n.left<BANKSMAN.from+1.5&&Math.abs(n.turn)<1.9)?b.actor:null,f=c.target.clone().sub(c.eye).normalize(),side=V(-f.z,0,f.x).normalize();let want=1,over=0;
  if(a){
   // A phone on its side has its words and buttons down the left, and levers on the right.
   const half=Math.tan(c.fov*PI/360)*this.camera.aspect,[l,r]=this.upright?[-.92,.92]:this.host.clientHeight<=460?[-.2,.44]:[-.8,.8],at=(p:T.Vector3,w:number)=>{const q=p.clone().setY(1).sub(c.eye),deep=Math.max(1,q.dot(f));return [(q.dot(side)-w)/deep/half,(q.dot(side)+w)/deep/half,deep];},m=at(this.fork.root.position,.75),q=at(a.root.position,.5),lo=Math.min(m[0],q[0]),hi=Math.max(m[1],q[1]);
   want=clamp(this.framing*(hi-lo)/(r-l),1,1.7);let d=0;if(lo<l)d=lo-l;if(hi-d>r)d=hi-r;over=clamp(d*half*(m[2]+q[2])/2,-3.2,3.2);}
  const k=Math.min(1,dt*2.6);this.framing+=(want-this.framing)*k;this.pan+=(over-this.pan)*k;c.eye.addScaledVector(side,this.pan);c.target.addScaledVector(side,this.pan);
 }
 /** In the cab: turn the head just enough to keep the banksman in sight. Upright there is little
  * to each side, and on its side a phone has its words and buttons down the left. */
 private glanceAt(c:{eye:T.Vector3;target:T.Vector3;fov:number},dt:number,turn:number){
  const a=this.view==='cab'&&this.need?.near&&this.bank?.there&&turn<.3?this.bank.actor:null;let want=0;
  if(a){const q=a.root.position,way=wrapAngle(Math.atan2(q.x-c.eye.x,q.z-c.eye.z)-Math.atan2(c.target.x-c.eye.x,c.target.z-c.eye.z)+this.glance),half=Math.tan(c.fov*PI/360)*this.camera.aspect,room=way>0&&!this.upright&&this.host.clientHeight<=460?Math.atan(half*.1):Math.atan(half)-.13;if(Math.sign(way)===this.out.side)want=Math.sign(way)*clamp(Math.abs(way)-room,0,.24);}
  this.glance+=(want-this.glance)*Math.min(1,dt*2.6);
 }
 private shown:ForkView|null=null;/** How fast the crew work while they have it. */pace=1;
 private loop(){
  if(this.dead)return;this.raf=requestAnimationFrame(()=>this.loop());const now=performance.now(),gone=Math.min(.75,(now-this.last)/1000);this.last=now;if(document.hidden)return;
  // Real time on slow pictures too: several small steps, never slow motion.
  const run=gone*this.pace,n=Math.max(1,Math.ceil(run/.05));for(let i=0;i<n;i++){this.time+=run/n;this.advance(run/n);}this.draw(gone);
 }
 /** Everybody's work, one step on. */
 private advance(dt:number){
  this.verbs.tick(dt);if(this.driving)this.drive(dt);else if(this.going)this.rollOff(dt);if(this.falling?.next(dt).done)this.falling=undefined;this.dispatch();for(const [lot,{a,x,z}] of [...this.stack]){const p=a.root.position;if(!this.busy.has(a)||this.strolling.has(a)||this.loaded.has(a)&&Math.hypot(p.x-x,p.z-z)>2.1)this.stack.delete(lot);}for(const [a,g] of [...this.busy])if(!this.waits(a,dt)&&g.next(dt).done&&this.busy.get(a)===g)this.busy.delete(a);
  for(const g of [...this.closing])if(g.next(dt).done)this.closing.splice(this.closing.indexOf(g),1);for(const a of [...this.crew,...this.mates,this.attendant])if(a.root.visible&&!this.busy.has(a)&&!(this.state.stage==='hand-over'&&a===this.attendant&&this.you?.press))this.verbs.step(a);
 }
 /** Two people carrying: the one behind keeps back. Everybody gives the player room. */
 private waits(a:Actor,dt:number):boolean{
  const t=this.held.get(a)??0,p=a.root.position,yaw=a.root.rotation.y;const you=this.you?.actor;if(!this.loaded.has(a)&&!you||a===you||t<0){if(t<0)this.held.set(a,Math.min(0,t+dt));return false;}
  const block=this.crew.some(b=>{if(b===a||!b.root.visible||b!==you&&!(this.loaded.has(a)&&this.loaded.has(b)))return false;const x=b.root.position.x-p.x,z=b.root.position.z-p.z,d=Math.hypot(x,z);return d<1.5&&d>.05&&(x*Math.sin(yaw)+z*Math.cos(yaw))/d>.6&&(Math.cos(b.root.rotation.y-yaw)>-.2||this.crew.indexOf(a)>this.crew.indexOf(b));});
  this.held.set(a,block?t+dt>4?-1.5:t+dt:0);if(block)this.verbs.step(a);return block;
 }
 /** Pictures of people nobody has seen yet go to the graphics chip a few at a time while
  * everybody is busy, not all at once in the moment they walk on. */
 private warmUp(){
  if(this.cold.length){if(++this.warmTick%3===0)this.renderer.initTexture(this.cold.shift()!);return;}if(this.time<this.warmAt)return;this.warmAt=this.time+1.5;
  this.world.traverse(o=>{const m=(o as T.Mesh).material;if(m)for(const k of Array.isArray(m)?m:[m])for(const t of Object.values(k))if(t instanceof T.Texture&&!(t as T.DataTexture).isRenderTargetTexture&&t.image&&!this.warm.has(t)){this.warm.add(t);this.cold.push(t);}});
 }
 /** The first time a piece of somebody is drawn a phone stops to build it, however well it was got
  * ready. So each piece is drawn once beforehand, one every few pictures, far under the ground. */
 private readonly unseen:{o:T.Mesh;root:T.Object3D}[]=[];
 private render(){
  if(!this.unseen.length||this.cold.length||++this.warmTick%4){this.renderer.render(this.world,this.camera);return;}
  const {o,root}=this.unseen.shift()!,culled=o.frustumCulled;if(root.visible){this.renderer.render(this.world,this.camera);return;}
  const was:[T.Object3D,boolean][]=[],set=(q:T.Object3D,on:boolean)=>{was.push([q,q.visible]);q.visible=on;};root.traverse(q=>{if((q as T.Mesh).isMesh&&q!==o)set(q,false);});for(let q:T.Object3D|null=o;q&&q!==this.world;q=q.parent)set(q,true);
  const y=root.position.y;root.position.y=y-60;o.frustumCulled=false;this.renderer.render(this.world,this.camera);root.position.y=y;o.frustumCulled=culled;for(const [q,on] of was.reverse())q.visible=on;
 }
 private readonly warm=new WeakSet<T.Texture>();private readonly cold:T.Texture[]=[];private warmAt=0;private warmTick=0;
 private draw(dt:number){this.warmUp();if(this.jim&&(this.jimNew||isPast(this.state,'cloth'))){const j=this.jim,was=j.stage;j.update(dt,this.camera);if(this.jimNew&&j.ready){this.jimNew=false;void this.renderer.compileAsync(this.world,this.camera).then(()=>{if(!this.dead)for(const root of [j.root,this.visitors!.root])if(!root.visible)root.traverse(o=>{if((o as T.Mesh).isMesh)this.unseen.push({o:o as T.Mesh,root});});});}this.visitors!.update(dt,this.time);if(was==='waiting'&&j.stage==='driving'){this.jimEngine=new MachineSound(this.audio,undefined,.8);this.jimEngine.start(false);this.onEvent?.('jim-drives');}if(j.stage==='driving')this.jimEngine?.drive(dt,j.speed,F25.forward);}this.pointTheWay();this.passing.update(dt);this.passing.shown(()=>{this.squad.update();this.faces.update(dt*this.pace,this.camera,this.host.clientHeight);for(const b of this.bags)if(b.on){b.root.visible=b.on.root.visible;b.root.position.copy(this.hip(b.on,.7));b.root.rotation.y=b.on.root.rotation.y;}});for(const c of this.copies)c.update();this.film(dt);shutter.ready(this.renderer.domElement);this.passing.shown(()=>this.render());Object.assign(this.host.dataset,{rendered:'true',people:String(Object.values(WHO).filter(w=>this.faces.skin(w)).length),clock:this.time.toFixed(1),warm:String(this.cold.length+this.unseen.length),calls:String(this.renderer.info.render.calls),triangles:String(this.renderer.info.render.triangles),jim:this.jim?.stage??'',inside:String(this.visitors?.inside??0)});this.onFrame?.();}
 /** For checking by eye and in tests: where the job really stands. */
 report(){const p=this.motion.pose;return {pose:{...p},carrying:this.motion.carrying,lean:lean(this.sway),sign:this.sign,need:this.need&&{...this.need},lead:this.lead,back:this.back.on,turn:this.back.turn,head:this.out.lean,banksman:this.bank?.actor?{x:this.bank.actor.root.position.x,z:this.bank.actor.root.position.z,there:this.bank.there}:null,units:this.units.map(u=>({id:u.unit.id,place:u.place,x:u.at.x,z:u.at.z,yaw:u.at.yaw})),auto:!!this.auto,busy:this.busy.size,tasks:tasksNow(this.state).length,stage:stageOf(this.state)?.id??this.state.stage,index:stageAt(this.state.stage),carryAt:CARRY_AT,bay:BAY};}
 destroy(){this.dead=true;this.jimEngine?.stop(false);this.jim?.dispose(this.borrowed);this.visitors?.dispose();cancelAnimationFrame(this.raf);this.observer.disconnect();this.fork.dispose();this.faces.dispose();for(const c of this.people)c.dispose();this.world.environment?.dispose();this.world.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();});disposePlantTree(this.world);releaseBorrowedResources(this.borrowed);this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();}
}

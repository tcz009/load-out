import '../barrier/barrier-shift.css';
import {pictureTime} from '../plant/picture-time';
import {photoButton} from '../ui/shift-photo';
import * as T from 'three';
import {loadPlantArt,disposePlantTree} from '../plant/native-plant';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewCast} from '../render/crew-cast';
import {loadGuardDog} from '../render/guard-dog';
import {GateDog} from './gate-dog';
import {GATE_SOUNDS,GateSounds} from './gate-sounds';
import {Pigeons,loadPigeon} from '../render/pigeons';
import {loadCrewSkin,type CrewTemplate} from '../render/crew-skin';
import {CARRY,CrewPose,STEPS,carryOf,handsOff,pickUp,planWalk,putDown,putSeconds,takeSeconds,wristsOn,TAKE,PUT} from '../render/crew-steps';
import {addBox} from '../forklift/forklift-rigs';
import {dressSurface} from '../barrier/working-site-visuals';
import {woodland} from '../render/event-scenery';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {JobQuality} from '../render/job-quality';
import {JobLook,lookReady,shadeOf} from '../render/day-look/job-look';
import {CREW_ROW,CrewTurn} from '../plant/crew-turn';
import {DriveControls,FOOT_PAD} from '../plant/drive-controls';
import {GlassControls} from '../plant/glass-controls';
import {WayMarker} from '../plant/platform-view';
import {FootPointer} from './car-park-way';
import {armsFor,type Sign} from '../plant/banksman';
import {pedestrianRoute,pedestrianRouteLength,pedestrianClear,pedestrianSegmentClear,type PedestrianSolid,type PedestrianPoint} from '../render/pedestrian-nav';
import type {AudioEngine} from '../game/audio';
import {CrewChat} from '../game/crew-chat';
import {SupportCompletionRun} from './support-completions';
import {CAR_PARK_CREW,CAR_PARK_TASKS,carParkOperationKeys,createCarParkCrewBoard,type CarParkCrewSlot} from './car-park-crew-board';
import type {OperationLease,PhysicalManagerBoard,PhysicalOwner,WorkLease} from '../living-festival/physical-manager';
import {CAGE_SLOTS,CARS,GATE,ITEMS,type CarKind,type LooseKind,type ParkSolid} from './car-park-data';
import {at,carBoxes,carInBay,turn,type Pose,type CarStep,type Area} from './car-paths';
import {begin,finish,cancel,carArrives,moveCar,waitingAt,crewAt,gateLook,cageLook,solidsOf,stackHeight,toDo,whereIs,wheelsOf,type Park,type Order,type Result,type CarMove,type Mark} from './car-park';
import {CAGE_SIDE,HANDS,INTO_BAY,WAY_OUT,Tracks,WAVE_FROM,finishOn,linedUp,pullArm,thumb,stepOnFoot,waveCar,wayOnFoot,type Rolling} from './car-park-hands';
import {CAR_PARK_ASSETS as ART} from './car-park-assets';
import {initialCarPark,GATE_POSE,CAGE_POSE,ROW,MARKS,CAR_IDS,CAR_GUESTS,DEPARTURE_ORDER,GUEST_HOME,guestDoorPose,exitStop,sliceWhyOrder,sliceWhyMove,parkApproach,leaveAndReturn,ingress,departure,straight,routeCollision,collisionAt} from './car-park-slice-plan';
import './car-park-shift.css';
import {setText} from '../ui/steady-text';
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),lerp=T.MathUtils.lerp,rad=T.MathUtils.degToRad;
type Actor=ReturnType<typeof makeMojoCrew>['actors'][number];
type Phase='setup'|'check'|'release-in'|'raise-in'|'enter'|'lower-in'|'park'|'show'|'return-guests'|'leave'|'raise-out'|'exit'|'lower-out'|'latch-out'|'pack'|'complete';
type Tween={time:number;duration:number;draw:(u:number)=>void|false;done:()=>void};
type Look='yard'|'follow'|'top';
/** A job that can be done now, and where it is done. */
type Btn={id:string;label:string;at?:{x:number;z:number}};
/** Somebody getting about on their own while the player is busy with something else. */
type Stroll={target:PedestrianPoint;facing:number|null;done:()=>void;plan:ReturnType<typeof planWalk>|null;time:number;held:number;/** How often they have looked for another way. */tries:number;/** No roomy way: they squeeze by. */close:boolean};
type Target={x:number;z:number;heading:number;hand:number[];posture:string;seconds:number};
/** How far ahead kit is set down, the step back from it, seconds before a hand is on its work, and how high up each thing both hands hold it. */
const AHEAD=.55,BACK=.36,HAND_ON=.45,GRIP:Readonly<Record<LooseKind,number>>={cone:.52,bollard:.7,flag:.7};
type Vehicle={kind:'hatchback'|'estate';root:T.Group;pose:Pose;driven:number;steer:number;speed:number};
const CAR_KIND:Record<string,'hatchback'|'estate'>={'blue-hatch':'hatchback','silver-estate':'estate'};
/** Beside Lee at the end. */
const DOG_HOME={x:-4.9,z:7.4};
/** Where the pigeons feed: on the lane inside the gate, so that the first car in puts them up. */
const PIGEON_PATCH={x:.1,z:-4.9,hx:3.1,hz:2.3};
const CABIN={x:7,z:2,hx:1.5,hz:1.365,y0:0,y1:3.04,id:'security cabin'};
/** A discrete playable site crew job. Player chooses every task, actual marks
 * hold the exact kit IDs, cars follow the shared collision-checked path pack.
 * This is a fictional event-site exercise, not traffic management guidance. */
export class CarParkShift{
 readonly root:HTMLElement;
 private readonly scene=new T.Scene();
 private readonly camera=new T.PerspectiveCamera(48,1,.1,160);
 private readonly renderer:T.WebGLRenderer;
 private readonly observer:ResizeObserver;
 private readonly abort=new AbortController();
 private readonly site=makeMojoCrew('crew',1);
 private readonly security=makeMojoCrew('steward',1);
 private readonly visitors=makeMojoCrew('performer',2);
 /** Terry in full 3D over the site figure; without the model the plain figure stays. */
 private readonly crew:CrewCast;private readonly dog:GateDog|null;private readonly pigeons:Pigeons|null;private readonly gateSounds:GateSounds;private pigeonSolids:PedestrianSolid[]=[];private pigeonLook=0;
 private readonly items=new Map<string,T.Group>();
 private readonly cars=new Map<string,Vehicle>();
 private readonly markerMeshes=new Map<string,T.Mesh>();
 private readonly gateParts:Record<string,T.Object3D>;
 private readonly cageParts:Record<string,T.Object3D>;
 private readonly focus=V(-3,0,3);
 private readonly cameraEye=V(6,9,12);
 private readonly guestHere=new Set<string>();
 private phase:Phase='setup';
 private park:Park;
 private current=CAR_IDS[0] as string;
 private tween:Tween|null=null;
 /** Cars on the move by themselves, and people walking by themselves. */
 private readonly drives=new Map<string,Tween>();
 private readonly strolls=new Map<Actor,Stroll>();
 private readonly turn=new CrewTurn();
 private readonly controls:DriveControls;
 private readonly way:WayMarker;private readonly leading=new FootPointer();
 private readonly quality:JobQuality;private readonly site3d:JobLook;
 /** The car being waved along, where it has been, and what its driver last stopped for. */
 private waving:{id:string;tracks:Tracks;stopped:string;auto:boolean;called:boolean;home?:boolean}|null=null;
 private sign:Sign='stop';
 /** The arm is in Lee's hands: how the work is seen, and how to end it. */
 private arm:{up:boolean;end:()=>void;pose:()=>void}|null=null;
 private strideAt=0;private camYaw=Math.PI;private retryAt=0;private later=0;private engine='';
 private track:T.Mesh|null=null;private trackFor='';
 private busy=false;
 private actionU=0;
 private note='';
 private time=0;
 private publishAt=0;
 private actionSignature='';
 private view:Look='follow';
 private dead=false;
 private readonly chat:CrewChat<'car-park'>;
 private sound:ReturnType<AudioEngine['startYardLoop']>|null=null;
 /** Kit on its way down to its mark: once let go it stands there, and the rest of the stack stays in the hands. */
 private placing:{id:string;crew:string;/** coming up off the ground, not going down */up:boolean;end:Pose;released:boolean;square:number;tilt:number}|null=null;
 /** Kit coming out of the cage in somebody's hands. */
 private lifting:{ids:string[];/** going back into this cage slot, and let go of */into:number|null;let:boolean;crew:string;kind:LooseKind;square:number;tilt:number}|null=null;
 private readonly poses=new Map<Actor,CrewPose>();
 private activeMotion:string|null=null;
 private lastCollision='';
 private completionRun=new SupportCompletionRun();
 private readonly crewBoard:PhysicalManagerBoard;
 private activeCrewOrder:{id:string;work:WorkLease;operation:OperationLease;created:boolean}|null=null;
 private readonly packageLeases:Partial<Record<CarParkCrewSlot,WorkLease>>={};
 private constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,private cage:T.Group,private gate:T.Group,cone:T.Group,bollard:T.Group,hatch:T.Group,estate:T.Group,private cabin:T.Group,private onComplete:()=>void,owner:PhysicalOwner,terry:CrewTemplate|null,lee:CrewTemplate|null,dog:T.Object3D|null,pigeon:T.Object3D|null){
  this.park=initialCarPark();this.park.blocked.push(CABIN);this.crewBoard=createCarParkCrewBoard(owner,this.park);
  this.root=document.createElement('section');this.root.className='bc-shift car-park-shift';
  this.root.innerHTML='<div class="cp-scene"></div><header class="cp-head"><button type="button" data-cp="exit">‹ Jobs</button><div><small>SITE & SECURITY CREW</small><h2>Car Park Open</h2></div><button type="button" data-cp="view" aria-label="Cycle car park camera">FOLLOW VIEW</button></header><div class="cp-status"><p class="cp-step"></p><p class="cp-count" aria-live="polite"></p><p class="cp-note"></p><p class="cp-crew-board" aria-label="Named crew task board"><span data-cp-crew="site"></span><span data-cp-crew="gate"></span></p>'+CREW_ROW+'</div><div class="cp-actions"></div>'+FOOT_PAD('Barrier arm lever. Slide up to lift, down to lower; further is faster','Lift the barrier arm','Lower the barrier arm')+'<div class="cp-veil" aria-hidden="true"><b>LATER, AFTER THE SHOW</b></div>';
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.domElement.setAttribute('aria-label','3D event car park and marked traffic kit');
  this.q('.cp-scene').append(this.renderer.domElement);
  this.gateParts=this.parts(gate,['Arm','Latch_Catch','Pin_Hold','Lamp_Red','Lamp_Green','Anchor_HandArm']);
  this.cageParts=this.parts(cage,['Gate_Front','Gate_Latch']);this.cage.position.set(CAGE_POSE.x,0,CAGE_POSE.z);this.cage.rotation.y=CAGE_POSE.heading;this.scene.add(cage,gate);
  this.cabin.position.set(CABIN.x,0,CABIN.z);this.scene.add(cabin);
  for(const [id,k] of Object.entries(this.park.kinds)){const o=(k==='cone'?cone:bollard).clone(true);this.items.set(id,o);this.scene.add(o);}
  for(const [id,model] of [[CAR_IDS[0],hatch],[CAR_IDS[1],estate]] as const){const kind=CAR_KIND[id],o={kind,root:model,pose:{x:0,z:30,heading:Math.PI},driven:0,steer:0,speed:0};this.cars.set(id,o);model.visible=false;this.scene.add(model);}
  for(const a of [this.site.actors[0],this.security.actors[0],...this.visitors.actors]){this.scene.add(a.root);a.pose(0,false,0,0);}
  this.site.actors[0].root.position.set(-6,0,5.8);this.security.actors[0].root.position.set(-2.8,0,.75);this.security.actors[0].root.rotation.y=Math.PI;
  for(const a of this.visitors.actors)a.root.visible=false;
  this.crew=new CrewCast(audio);this.crew.add('terry',this.site.actors[0],terry);this.crew.add('lee',this.security.actors[0],lee);this.dog=dog&&new GateDog(this.scene,dog);this.pigeons=pigeon&&new Pigeons(pigeon,PIGEON_PATCH,6,this.footSolids(null));if(this.pigeons)this.scene.add(this.pigeons.root);
  this.scene.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});this.makeYard();this.syncKit();this.syncJoints();host.append(this.root);this.site3d=new JobLook(this.scene,this.renderer,'outdoors','day',{from:[-21,32,18],reach:18});/* After the job has told everything to throw a shadow: the sky should not. */this.site3d.dress({still:[],moving:30});this.quality=new JobQuality('car-park',this.renderer,this.scene,1.35,()=>this.resize());this.way=new WayMarker(this.root);this.controls=this.bind();this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.q('.cp-scene'));this.resize();
  this.gateSounds=new GateSounds(audio);if(this.dog||this.pigeons)void audio.preloadYard(GATE_SOUNDS);
  this.chat=new CrewChat(audio,'car-park');this.chat.at('setup',()=>this.phase==='setup');
  audio.setMusicCue('loading');audio.setAmbience('venue.loading_bay',{fade:.45});void audio.preloadYard(['machine.ignition','machine.engine_stop','machine.diesel_pull','machine.diesel_idle','machine.tyre_squeak','kit.barn_doors','kit.barrier_1','kit.chain_run','kit.butterfly_latch']);this.publish();
 }
 static async create(host:HTMLElement,audio:AudioEngine,exit:()=>void,onComplete:()=>void=()=>{},owner:PhysicalOwner={eventId:'workshop:car-park',runId:globalThis.crypto?.randomUUID?.()??'car-park-'+Date.now()+'-'+Math.random()}){
  await lookReady();
  const [cage,gate,cone,bollard,hatch,estate,cabin,terry,lee,dog,pigeon]=await Promise.all([loadPlantArt(ART.cage),loadPlantArt(ART.gate),loadPlantArt(ART.cone),loadPlantArt(ART.bollard),loadPlantArt(ART.hatchback),loadPlantArt(ART.estate),loadPlantArt(FESTIVAL_MODEL_URLS['crew-security-cabin']),loadCrewSkin('terry'),loadCrewSkin('lee'),loadGuardDog(),loadPigeon()]);
  return new CarParkShift(host,audio,exit,cage,gate,cone,bollard,hatch,estate,cabin,onComplete,owner,terry,lee,dog,pigeon);
 }
 private q<E extends HTMLElement=HTMLElement>(s:string){return this.root.querySelector<E>(s)!;}
 private parts(g:T.Group,names:string[]){return Object.fromEntries(names.map(n=>{const o=g.getObjectByName(n);if(!o)throw new Error('Approved kit part missing: '+n);return [n,o];}));}
 private ok(r:Result){if(r.refused)throw new Error(r.refused);return r.park;}
 private label(text:string,x:number,z:number,w:number,yaw=0,color='#fff0c0'){
  const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d')!;g.font='800 63px system-ui';g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,64,495);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const m=new T.Mesh(new T.PlaneGeometry(w,w*.25),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));m.rotation.set(-Math.PI/2,0,yaw);m.position.set(x,.035,z);this.scene.add(m);
 }
 private lineMark(x:number,z:number,w:number,d:number,yaw=0,color='#f3e7c8'){
  const root=new T.Group();for(const [bx,bz,bw,bd] of [[0,-d/2,w,.06],[0,d/2,w,.06],[-w/2,0,.06,d],[w/2,0,.06,d]])addBox(root,[bw,.009,bd],[bx,.023,bz],color);root.position.set(x,0,z);root.rotation.y=yaw;this.scene.add(root);
 }
 private ribbon(path:readonly Pose[],width:number,color:string){
  const pos:number[]=[],idx:number[]=[];for(let i=0;i<path.length;i++){const p=path[i],a=at(p,-width/2,0),b=at(p,width/2,0);pos.push(a.x,.016,a.z,b.x,.016,b.z);if(i){const k=i*2;idx.push(k-2,k,k-1,k-1,k,k+1);}}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.96,side:T.DoubleSide}));m.receiveShadow=true;this.scene.add(m);
 }
 private makeYard(){
  const grass=addBox(this.scene,[65,.1,105],[0,-.075,-8],'#75936f');dressSurface(grass,'grass',13,21);(grass.material as T.MeshStandardMaterial).color.set('#93ac7c');
  const yard=addBox(this.scene,[30,.012,88],[2.5,-.012,-8],'#a5ada9');dressSurface(yard,'track',6,18);(yard.material as T.MeshStandardMaterial).color.set('#9fa5a2');
  const road=addBox(this.scene,[4.4,.013,85],[0,-.001,-9],'#6b7379');dressSurface(road,'track',1,17);(road.material as T.MeshStandardMaterial).color.set('#67747b');
  // Continuous return-road footprint drawn from the actual vehicle trajectory.
  const returnPath=leaveAndReturn('estate',ROW.bays[1].pose);
  // Show only the contiguous turning return road, not the reversed parking
  // approach and overlapping lane segments (which would self-intersect).
  const start=returnPath.findIndex(p=>!p.reverse&&p.z<-29&&Math.abs(turn(p.heading-Math.PI))<.1);
  const end=returnPath.findIndex((p,i)=>i>start&&p.x<.5&&Math.abs(turn(p.heading))<.1&&p.z>-20);
  if(start>=0&&end>start)this.ribbon(returnPath.slice(start,end+1),3.9,'#657078');
  for(const x of [-1.98,1.98])for(let z=-43;z<32;z+=3)addBox(this.scene,[.055,.008,1.3],[x,.024,z],'#f4e5b8');
  for(const z of [GATE.stopIn[1],GATE.stopOut[1]])addBox(this.scene,[3.1,.008,.13],[0,.024,z],'#fff2c9');
  this.label('STOP',0,4.05,1.9,Math.PI);this.label('WAY OUT',0,-4.05,2.5);
  this.label('CAR PARK OPEN',-5.7,11,3.6,Math.PI);this.label('5 MPH',0,-9,2.0,Math.PI);
  for(const b of ROW.bays){this.lineMark(b.pose.x,b.pose.z,2.7,5.2,b.pose.heading,'#fff2ca');const lead=at(b.pose,0,2.9);this.label(b.id,lead.x,lead.z,1.4,b.pose.heading,'#ffdc70');}
  for(const [i,p] of GUEST_HOME.entries())this.lineMark(p.x,p.z,1.6,1.5,0,'#8ee2b0');
  this.label('PEDESTRIAN WAIT',-10.9,-30,3.2,Math.PI/2,'#d2f4ce');
  for(const m of MARKS){const ring=new T.Mesh(new T.RingGeometry(.43,.49,24),new T.MeshBasicMaterial({color:0xffd456,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.set(m.x,.033,m.z);ring.name=m.id;this.markerMeshes.set(m.id,ring);this.scene.add(ring);this.label(m.id,m.x,m.z+.68,.83);}
  const trees=woodland(39,85,93,[0,0,36],true);trees.group.position.z=-7;this.scene.add(trees.group);
 }
 private actor(id:string){return id==='site'?this.site.actors[0]:this.security.actors[0];}
 private actorPose(a:Actor):Pose{return {x:a.root.position.x,z:a.root.position.z,heading:a.root.rotation.y};}
 private actualCarSolids(exclude?:string):Array<Area&{id:string}>{return [...this.cars.entries()].filter(([id,v])=>id!==exclude&&v.root.visible).flatMap(([id,v])=>carBoxes(v.kind,v.pose).map((b,i)=>({...b,id:id+':visual'+i})));}
 private actorSolids(exclude?:Actor):Array<Area&{id:string}>{return [this.site.actors[0],this.security.actors[0],...this.visitors.actors].filter(a=>a!==exclude&&a.root.visible).map((a,i)=>({id:'person-'+i,x:a.root.position.x,z:a.root.position.z,hx:.24,hz:.24,y0:0,y1:1.7}));}
 private dogSolids():PedestrianSolid[]{return this.dog?[this.dog.solid]:[];}
 private allCarSolids(id:string){return [...solidsOf(this.park,this.actionU).filter(q=>!q.id.startsWith(id+':')),...this.park.blocked.map((b,i)=>({...b,id:'boundary'+i})),...this.actualCarSolids(id),...this.actorSolids(),...this.dogSolids().map(b=>({id:b.id,x:b.x,z:b.z,hx:b.halfX,hz:b.halfZ,yaw:b.yaw,y0:0,y1:.9}))];}
 /** What a driver would stop for with the car standing here. People are given more room than things, unless they are that close already. */
 private stopsFor(id:string,p:Pose,now:Pose):string|null{
  const {kind}=this.cars.get(id)!,all=this.allCarSolids(id),hit=collisionAt(kind,p,all);if(hit)return hit.id;
  const people=all.filter(o=>o.id.startsWith('person-')).map(o=>({...o,hx:o.hx+.3,hz:o.hz+.3})),near=collisionAt(kind,p,people);return near&&!collisionAt(kind,now,people)?near.id:null;
 }
 private footSolids(a:Actor|null):PedestrianSolid[]{
  const q=[...solidsOf(this.park,this.actionU).filter(o=>o.y1>.1),...this.park.blocked.map((b,i)=>({...b,id:'wall'+i})),...this.actualCarSolids(),...this.actorSolids(a??undefined)];
  return [...q.map(b=>({id:b.id,x:b.x,z:b.z,halfX:b.hx,halfZ:b.hz,yaw:b.yaw})),...a===null?[]:this.dogSolids()];
 }
 private syncKit(){
  const placed=this.placing,rising=placed?.up?placed:null;
  for(const [id,g] of this.items){const k=this.park.kinds[id] as LooseKind,ground=this.park.ground[id];if(ground&&!(rising?.id===id&&!rising.released)){g.visible=true;g.position.set(ground.x,0,ground.z);g.rotation.set(ground.down?Math.PI/2:0,ground.heading,0);continue;}
   const slot=this.park.cage.slots.findIndex(l=>l.includes(id));if(slot>=0){this.inSlot(g,k,slot,this.park.cage.slots[slot].indexOf(id));continue;}
   const owner=rising?.id===id?rising.crew:Object.keys(this.park.hands).find(c=>this.park.hands[c].includes(id));if(owner){
    // The first to go down is at the bottom, so a stack is lowered to its mark and the rest is lifted off it. One that is
    // picked up goes on at the bottom in the same way, backwards.
    const held=this.park.hands[owner]??[],mine=placed?.crew===owner?placed:null,all=rising&&mine?[...held,rising.id]:held,rest=mine?.released?all.filter(o=>o!==mine.id):all;
    g.visible=true;if(mine?.released&&id===mine.id){g.position.set(mine.end.x,0,mine.end.z);g.rotation.set(0,mine.end.heading,0);continue;}
    this.hang(g,owner,k,rest.length,rest.length-1-rest.indexOf(id),mine?.end.heading??0,mine?.square??0,mine?.tilt??carryOf(this.below(k,rest.length)).tilt);continue;
   }
   g.visible=false;
  }
  if(this.lifting){const l=this.lifting;l.ids.forEach((id,n)=>l.let&&l.into!==null?this.inSlot(this.items.get(id)!,l.kind,l.into,n):this.hang(this.items.get(id)!,l.crew,l.kind,l.ids.length,n,CAGE_POSE.heading,1-l.square,l.tilt));}
  const todo=new Set(toDo(this.park).map(m=>m.id));for(const [id,m] of this.markerMeshes){(m.material as T.MeshBasicMaterial).color.set(todo.has(id)?'#ffcf3d':'#76dca0');m.visible=this.phase==='setup';}
 }
 private inSlot(g:T.Group,k:LooseKind,slot:number,n:number){const v=CAGE_SLOTS[slot],p=at(CAGE_POSE,v[0],v[2]);g.visible=true;g.position.set(p.x,v[1]+stackHeight(k,n),p.z);g.rotation.set(0,CAGE_POSE.heading,0);}
 /** One piece of a stack of `count`, `n` up from the bottom, in both hands. `square` turns it to line up with `heading`; these bases look the same every quarter turn. `tilt` leans it back towards whoever has it. */
 private hang(g:T.Group,crew:string,k:LooseKind,count:number,n:number,heading:number,square:number,tilt:number){
  const a=this.actor(crew);a.root.updateWorldMatrix(true,false);const yaw=a.root.rotation.y,quarter=Math.PI/2,off=turn(heading-yaw),near=off-Math.round(off/quarter)*quarter,up=stackHeight(k,n)-this.below(k,count);
  g.position.copy(a.root.localToWorld(this.poseOf(a).inHands(a.root,this.skinOf(a),V(0,0,0)).add(V(0,up*Math.cos(tilt),-up*Math.sin(tilt)))));g.position.y=Math.max(stackHeight(k,n),g.position.y);g.quaternion.setFromEuler(new T.Euler(-tilt,yaw,0,'YXZ'));g.rotateY(near*square);
 }
 /** How much of a stack hangs under the hands. */
 private below(k:LooseKind,count:number){return GRIP[k]+stackHeight(k,count-1);}
 private syncJoints(){
  const a=cageLook(this.park,this.actionU),b=gateLook(this.park,this.actionU);
  this.cageParts.Gate_Front.rotation.y=rad(a.joints.Gate_Front);this.cageParts.Gate_Latch.rotation.z=rad(a.joints.Gate_Latch);
  this.gateParts.Arm.rotation.z=rad(b.joints.Arm);this.gateParts.Latch_Catch.rotation.z=rad(b.joints.Latch_Catch);this.gateParts.Pin_Hold.position.y=.83+b.joints.Pin_Hold;
  this.gateParts.Lamp_Red.visible=b.show.includes('Lamp_Red');this.gateParts.Lamp_Green.visible=b.show.includes('Lamp_Green');
 }
 private skinOf(a:Actor){return this.crew.skin(a===this.site.actors[0]?'terry':'lee');}
 private poseOf(a:Actor){let p=this.poses.get(a);if(!p)this.poses.set(a,p=new CrewPose(a));return p;}
 private heldPose(a:Actor,phase=0,walk=false){
  const stack=Object.entries(this.park.hands).find(([crew])=>this.actor(crew)===a)?.[1]??[],h=carryOf(stack.length?this.below(this.park.kinds[stack[0]] as LooseKind,stack.length):0);
  this.poseOf(a).ask('carry',.05,wristsOn(0,h.y,h.z),phase,walk,CARRY.back);
 }
 private freePose(a:Actor,phase=0,walk=false){this.poseOf(a).ask('free',0,null,phase,walk);}
 private poseHand(a:Actor,hand:T.Vector3,crouch=.4){
  a.root.updateWorldMatrix(true,false);const p=a.root.worldToLocal(hand.clone());this.poseOf(a).ask('work',crouch,[p,p.clone().add(V(.08,0,0))]);
 }
 /** Both hands on one thing `y` up and `z` ahead. */
 private poseGrip(a:Actor,name:string,crouch:number,x:number,y:number,z:number){this.poseOf(a).ask(name,crouch,wristsOn(x,y,z));}
 /** Sends somebody somewhere at a walk. `facing` is the way their work lies: they curve in and stop already turned to it.
  * They wait for whoever or whatever is in front of them, and find another way round if it stays there. */
 private go(a:Actor,target:PedestrianPoint,facing:number|null,done:()=>void=()=>{}){this.strolls.set(a,{target,facing,done,plan:null,time:0,held:0,tries:0,close:false});}
 private laden(a:Actor){return !!Object.entries(this.park.hands).find(([crew,l])=>l.length&&this.actor(crew)===a);}
 private stand(a:Actor,phase=0,walk=false){if(this.laden(a))this.heldPose(a,phase,walk);else this.freePose(a,phase,walk);}
 private stroll(a:Actor,s:Stroll,d:number){
  const here={x:a.root.position.x,z:a.root.position.z},solids=this.footSolids(a);
  if(!s.plan){
   // Round other people with room to spare, more than the distance they stop at, or they would plan the same way again for ever.
   const wide=solids.map(q=>q.id.startsWith('person-')?{...q,halfX:q.halfX+.07,halfZ:q.halfZ+.07}:q),roomy=s.tries<3?pedestrianRoute(here,s.target,wide):null,route=roomy??wayOnFoot(here,s.target,solids);s.close=!roomy;if(!route){this.stand(a);s.held+=d;if(s.held>3&&this.busy&&this.activeCrewOrder){this.strolls.delete(a);this.fail('Crew route blocked. No kit or gate state changed.');}return;}
   s.plan=planWalk(route,a.root.rotation.y,s.facing,this.laden(a)?STEPS.laden:STEPS.pace);s.time=s.held=0;
  }
  const p=s.plan.at(s.time+d),moves=p.x!==here.x||p.z!==here.z,people=solids.filter(q=>q.id.startsWith('person-'));
  // They stop short of each other, with room left to walk round.
  if(moves&&(!pedestrianClear(p,solids,.2)&&pedestrianClear(here,solids,.2)||!s.close&&!pedestrianClear(p,people,.31)&&pedestrianClear(here,people,.31))){this.stand(a);s.held+=d;if(s.held>.7){s.plan=null;s.held=0;s.tries++;}return;}
  s.time+=d;a.root.position.set(p.x,0,p.z);a.root.rotation.y=p.yaw;this.stand(a,p.gone*9,p.moving);
  if(s.time>=s.plan.seconds){this.stand(a);this.strolls.delete(a);s.done();}
 }
 private animate(seconds:number,draw:Tween['draw'],done:()=>void){this.tween={time:0,duration:Math.max(.08,seconds),draw,done};draw(0);}
 private kitOut(){return !toDo(this.park).length&&!Object.keys(this.park.jobs).length&&Object.values(whereIs(this.park)).every(loc=>loc.length===1&&loc[0]==='ground');}
 private kitHome(){return !this.park.cage.open&&!Object.keys(this.park.jobs).length&&Object.values(whereIs(this.park)).every(loc=>loc.length===1&&loc[0].startsWith('cage:'));}
 private finalHandoverReady(){const park=this.park;return this.kitHome()&&CAR_IDS.every(id=>park.cars[id]?.stage==='gone'&&park.cars[id].bay===null)&&park.gate.state==='closed'&&park.gate.zone===null&&!park.queue.length&&!park.exits.length&&!this.guestHere.size;}
 private setPhase(p:Phase,note=''){
  if(p==='complete'){
   const {site,gate}=this.packageLeases,ready=this.finalHandoverReady();
   if(!site||!gate||!this.crewBoard.complete(site,ready)||!this.crewBoard.complete(gate,ready)||!this.crewBoard.allComplete){this.fail('The crew handover is not complete.');return;}
   delete this.packageLeases.site;delete this.packageLeases.gate;this.turn.off();this.completionRun.finish(this.onComplete);
  }
  // A thumb still pushing for one person must not set another one, or a car, going.
  const cars=(q:Phase)=>q==='park'||q==='leave';if(cars(p)||cars(this.phase)||p==='check'||p==='pack')this.controls.clear();
  this.phase=p;this.busy=false;this.arm=null;this.note=note;this.actionU=0;
  this.waving=cars(p)?{id:this.current,tracks:new Tracks(),stopped:'',auto:false,called:false}:null;
  if(this.waving){const v=this.cars.get(this.current)!;v.speed=0;this.waving.tracks.add(v.pose);this.camYaw=v.pose.heading;}
  this.drawTrack();this.syncKit();this.syncJoints();this.publish();
  if(p==='check')this.chat.at('cars',()=>this.phase==='check');else if(p==='enter')this.chat.at('gate',()=>this.phase==='enter'||this.phase==='park');else if(p==='lower-out'&&!this.nextOut())this.chat.at('empty');else if(p==='complete')this.chat.at('tidy');
 }
 private rollbackCrewOrder(){
  const active=this.activeCrewOrder;if(!active)return;this.activeCrewOrder=null;
  if(this.park.jobs[active.id])this.park=this.ok(cancel(this.park,active.id));
  this.crewBoard.cancelOperation(active.operation);
  if(active.created&&this.crewBoard.releaseUnstarted(active.work)){
   for(const slot of ['site','gate'] as const)if(this.packageLeases[slot]===active.work)delete this.packageLeases[slot];
  }
  this.placing=null;this.lifting=null;this.arm=null;this.actionU=0;this.syncKit();this.syncJoints();
 }
 private fail(note:string){this.rollbackCrewOrder();this.lastCollision=note;this.note=note;this.busy=false;this.tween=null;this.retryAt=this.time+1.2;this.publish();}
 private refuse(note:string){this.note=note;this.retryAt=this.time+.6;this.publish();}
 private crewOrder(order:Order,target:Target,done:()=>void){
  const refusal=sliceWhyOrder(this.park,order);if(refusal){this.refuse(refusal);return;}
  const b=begin(this.park,order);if(b.refused||!b.id){this.refuse(b.refused??'Not ready.');return;}
  const slot=order.crew as CarParkCrewSlot,person=CAR_PARK_CREW[slot];if(!person){this.refuse('No named crew for this operation.');return;}
  const work=this.crewBoard.reserve(CAR_PARK_TASKS[slot],person.id);if(!work.lease){this.refuse(work.refusal);return;}
  const op=this.crewBoard.reserveOperation(work.lease,b.id,carParkOperationKeys(order,this.park));if(!op.lease){if(work.created)this.crewBoard.releaseUnstarted(work.lease);this.refuse(op.refusal);return;}
  const workLease=work.lease,operation=op.lease;this.packageLeases[slot]=workLease;this.activeCrewOrder={id:b.id,work:workLease,operation,created:work.created};
  // Local begin is pure; only install its returned state after the shared board
  // grants the named worker and real operation resources.
  this.park=b.park;this.busy=true;this.note='';this.actionU=0;this.publish();
  const a=this.actor(order.crew),id=b.id,arm=order.do==='gate'&&(order.step==='raise'||order.step==='lower');
  const end=()=>{
   const result=finish(this.park,id);if(result.refused){this.fail(result.refused);return;}
   if(!this.crewBoard.finishOperation(operation)){this.fail('The physical work reservation has ended.');return;}
   this.park=result.park;this.activeCrewOrder=null;this.placing=null;this.lifting=null;this.arm=null;this.actionU=0;this.syncKit();this.syncJoints();this.busy=false;
   this.stand(a);done();this.publish();
  };
  this.go(a,target,target.heading,()=>{
   if(!this.crewBoard.arrive(operation)){this.fail('The crew assignment has ended.');return;}
   void this.audio.playYard(order.do==='gate'?'kit.chain_run':order.do==='cage'?'kit.barn_doors':'kit.barrier_1',{volume:.32});
   if(arm){
    const pose=()=>{this.gate.updateWorldMatrix(true,true);const hand=this.gateParts.Anchor_HandArm.getWorldPosition(V(0,0,0));if(hand.distanceTo(a.root.position.clone().add(V(0,1.1,0)))<.9)this.poseHand(a,hand,Math.max(.4,1-hand.y*.6));else this.freePose(a);};
    this.arm={up:order.step==='raise',pose,end:()=>{void this.audio.playYard('kit.butterfly_latch',{volume:.4});end();}};this.publish();return;
   }
   const [seconds,step]=this.workOn(order,target,a);this.animate(seconds,u=>step(u*seconds),end);this.publish();
  });
 }
 /** How long a piece of work takes, and what it looks like at each moment. Packing away is setting out, backwards. */
 private workOn(order:Order,target:Target,a:Actor):[number,(t:number)=>void]{
  const stack=this.park.hands[order.crew]??[];
  if(order.do==='take'||order.do==='stow'){
   const slot=this.park.cage.slots[order.slot-1],into=order.do==='stow',ids=into?[...stack]:slot.slice(-(order as {count:number}).count),kind=this.park.kinds[ids[0]] as LooseKind,carry=carryOf(this.below(kind,ids.length));
   const h=V(target.hand[0],CAGE_SLOTS[order.slot-1][1]+GRIP[kind]+stackHeight(kind,(into?slot.length+ids.length:slot.length)-1),target.hand[2]);a.root.updateWorldMatrix(true,false);const from=a.root.worldToLocal(h);
   return [takeSeconds,time=>{
    const t=into?takeSeconds-time:time,g=pickUp(t,from,carry);this.actionU=time/takeSeconds;this.poseGrip(a,'take',.12*(1-Math.min(1,Math.max(0,t-TAKE.reach)/TAKE.lift)),g.x,g.y,g.z);
    if(g.held||into)this.lifting={ids,into:into?order.slot-1:null,let:!g.held,crew:order.crew,kind,tilt:g.tilt,square:T.MathUtils.smoothstep(t,TAKE.reach+TAKE.hold,TAKE.reach+TAKE.hold+TAKE.lift)};
   }];
  }
  if(order.do==='place'||order.do==='collect'){
   const up=order.do==='collect',item=up?order.item:stack.at(-1)!,k=this.park.kinds[item] as LooseKind,n=stack.length+(up?1:0),rest=n-1,carry=carryOf(this.below(k,n)),after=rest?carryOf(this.below(k,rest)):carry,down=this.below(k,n),clear=rest?this.below(k,rest)+ITEMS[k].y1-.03:0,yaw=target.heading,all=putSeconds(rest>0);
   // Where they stand with their hands on it; packing away starts from the step back.
   const by=up?BACK:0,stood=V(target.x+Math.sin(yaw)*by,0,target.z+Math.cos(yaw)*by),end:Pose=up?this.park.ground[item]:(order as {at:Pose}).at;
   this.placing={id:item,crew:order.crew,up,end,released:up,square:0,tilt:up?after.tilt:carry.tilt};
   return [all,time=>{
    const t=up?all-time:time,p=putDown(t,carry,AHEAD,down,clear,BACK,after),mine=this.placing!;this.actionU=up?time/all:Math.min(1,t/(PUT.lower+PUT.let));mine.released=p.released;mine.square=p.square;mine.tilt=p.tilt;
    if(!rest&&handsOff(t,up))this.freePose(a);else this.poseGrip(a,'put',p.crouch,0,p.y,p.z);
    a.root.position.set(stood.x-Math.sin(yaw)*p.back,0,stood.z-Math.cos(yaw)*p.back);
   }];
  }
  const crouch=target.posture==='crouch'?1:target.posture==='stoop'?.6:.12,h=V(target.hand[0],target.hand[1],target.hand[2]);
  return [HAND_ON+target.seconds,t=>{this.actionU=T.MathUtils.clamp((t-HAND_ON)/target.seconds,0,1);this.syncJoints();this.poseHand(a,h,crouch);}];
 }
 /** Kit is set down in front of whoever carries it, from the side they come to it: the shortest walk that needs the least turning, with room to step back. */
 private placeSpot(a:Actor,mark:Pose,spot:Target,back=0):Target|null{
  const from={x:a.root.position.x,z:a.root.position.z},straight=Math.atan2(mark.x-from.x,mark.z-from.z),solids=this.footSolids(a);let best:Target|null=null,cost=Infinity;
  for(let i=0;i<24;i++){
   const heading=turn(straight+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/12),close={x:mark.x-Math.sin(heading)*AHEAD,z:mark.z-Math.cos(heading)*AHEAD},room={x:close.x-Math.sin(heading)*BACK,z:close.z-Math.cos(heading)*BACK},{x,z}=back?room:close;
   if(!pedestrianClear(room,solids)||!pedestrianClear(close,solids))continue;
   const route=wayOnFoot(from,{x,z},solids);if(!route)continue;
   const end=route[route.length-1],before=route[route.length-2]??from,last=Math.hypot(end.x-before.x,end.z-before.z),arrive=last>.05?Math.atan2(end.x-before.x,end.z-before.z):a.root.rotation.y;
   const c=pedestrianRouteLength(route)+Math.abs(turn(heading-arrive))*1.4+Math.max(0,.8-last)*Math.abs(turn(heading-arrive))+Math.abs(turn(arrive-a.root.rotation.y))*.15;
   if(c<cost){cost=c;best={...spot,x,z,heading};}
  }
  return best;
 }
 private kitJob(order:Order,k:LooseKind,mark:Pose,back:number,said:string){
  const spot=crewAt(k,'place',mark),target=spot&&this.placeSpot(this.actor('site'),mark,spot,back);if(!target){this.refuse('No clear ground to work from there.');return;}
  this.crewOrder(order,target,()=>{this.note=said;});
 }
 private gateOrder(step:'release'|'raise'|'lower'|'latch',done:()=>void){
  const target=crewAt('gate',step==='release'||step==='latch'?'catch':'arm',GATE_POSE)!;
  this.crewOrder({do:'gate',step,crew:'gate'},target,done);
 }
 // ---- Cars -------------------------------------------------------------------------
 private applyCar(id:string,p:CarStep){const v=this.cars.get(id)!;v.pose={x:p.x,z:p.z,heading:p.heading};v.driven=p.driven;v.steer=p.steer;v.root.position.set(p.x,0,p.z);v.root.rotation.y=p.heading;const w=wheelsOf(v.kind,p);for(const [n,d] of Object.entries(w)){const o=v.root.getObjectByName(n);if(o){if(n.startsWith('Steer'))o.rotation.y=rad(d);else o.rotation.x=rad(d);}}}
 /** A car driving itself along a known way. It pulls off and stops gently, and waits for anybody in front of it. `from` is the speed it already has. */
 private carPath(id:string,path:CarStep[],done:()=>void,from=0,top=3.2){
  const v=this.cars.get(id)!,base=v.driven,zero=path[0].driven,ps=path.map(p=>({...p,driven:base+p.driven-zero})),dist=[0];for(let i=1;i<ps.length;i++)dist.push(dist[i-1]+Math.hypot(ps[i].x-ps[i-1].x,ps[i].z-ps[i-1].z));const total=dist.at(-1)!;
  // Speed for every bit of the way, slow at both ends and where it changes between forward and back.
  const {away,stop}=HANDS,turns=ps.flatMap((p,i)=>i>1&&p.reverse!==ps[i-1].reverse?[dist[i-1]]:[]);let gone=0,speed=Math.min(from,top);
  const last=()=>{this.applyCar(id,ps.at(-1)!);v.speed=0;this.drives.delete(id);done();};
  this.drives.set(id,{time:0,duration:1,done:last,draw:d=>{
   const next=turns.find(q=>q>gone+.02)??total,want=Math.min(top,Math.sqrt(2*stop*.6*Math.max(0,next-gone))+.12),v1=Math.min(want,speed+away*d),far=Math.min(next,gone+v1*d);
   let i=1;while(i<dist.length-1&&dist[i]<far)i++;const a=ps[i-1],b=ps[i],k=T.MathUtils.clamp((far-dist[i-1])/(dist[i]-dist[i-1]||1),0,1),p:CarStep={x:lerp(a.x,b.x,k),z:lerp(a.z,b.z,k),heading:turn(a.heading+turn(b.heading-a.heading)*k),steer:v.steer+T.MathUtils.clamp(lerp(a.steer,b.steer,k)-v.steer,-HANDS.wheel*1.6*d,HANDS.wheel*1.6*d),driven:lerp(a.driven,b.driven,k),reverse:b.reverse};
   const hit=this.stopsFor(id,p,v.pose);if(hit){speed=v.speed=0;if(hit.startsWith('person-'))return false;this.drives.delete(id);this.fail('Vehicle stopped for '+hit+'.');return false;}
   speed=next>=total||far<next?v1:0;gone=far;v.speed=b.reverse?-speed:speed;this.applyCar(id,p);if(this.waving?.id===id)this.waving.tracks.add(p);if(gone>=total-1e-4)last();
  }});
 }
 private preflight(id:string,path:CarStep[]){const hit=routeCollision(this.cars.get(id)!.kind,path,this.allCarSolids(id).filter(o=>!o.id.startsWith('person-')));if(hit){this.fail('Vehicle route blocked by '+hit.id+'.');return false;}return true;}
 private carMove(id:string,m:CarMove,guests?:readonly string[]){
  const refusal=sliceWhyMove(this.park,id,m,guests);if(refusal){this.fail(refusal);return false;}const a=moveCar(this.park,id,m,guests);if(a.refused){this.fail(a.refused);return false;}this.park=a.park;this.syncJoints();return true;
 }
 private bayOf(id:string){return this.park.bays[this.park.cars[id]?.bay??''];}
 /** The bay Terry has to walk to. The visitors go first; Terry sets off once they are out of the way. */
 private post='';
 private wavePost(bay:string|undefined){this.post=bay??'';}
 private toPost(){const bay=this.post;if(!bay||this.visitors.actors.some(a=>this.strolls.has(a)))return;this.post='';const p=bay?WAVE_FROM[bay]:undefined;if(!p)return;const b=this.park.bays[bay!].pose;this.go(this.actor('site'),p,Math.atan2(b.x-p.x+2,b.z-p.z));}
 private arrive(){
  for(const id of CAR_IDS)this.park=this.ok(carArrives(this.park,id,CAR_KIND[id],[...CAR_GUESTS[id]]));
  this.current=CAR_IDS[0];
  for(const id of CAR_IDS){const v=this.cars.get(id)!,p=waitingAt(this.park,this.park.cars[id])!,start={...p,z:p.z+10};v.root.visible=true;this.applyCar(id,{...start,driven:0,steer:0,reverse:false});this.carPath(id,straight(start,p),()=>{},2.6,2.6);}
  this.wavePost(Object.keys(this.park.bays)[0]);this.setPhase('check');
 }
 private check(){
  const v=this.cars.get(this.current)!,target=crewAt('car','window',v.pose)!;
  this.crewOrder({do:'check',car:this.current,crew:'gate'},target,()=>this.setPhase(this.park.gate.state==='closed'?'release-in':'raise-in'));
 }
 private enter(){
  const id=this.current,v=this.cars.get(id)!,p=ingress(v.pose);if(!this.preflight(id,p)||!this.carMove(id,'enter'))return;
  this.carPath(id,p,()=>{if(!this.carMove(id,'clear'))return;this.setPhase('lower-in');const next=this.park.queue[0];if(next){const waiting=waitingAt(this.park,this.park.cars[next])!;this.carPath(next,straight(this.cars.get(next)!.pose,waiting),()=>{});}});
 }
 private exitCar(){
  const id=this.current,v=this.cars.get(id)!,p=departure(v.kind);if(!this.preflight(id,p)||!this.carMove(id,'exit'))return;
  this.carPath(id,p,()=>{if(this.carMove(id,'gone')){v.root.visible=false;this.setPhase('lower-out');}});
 }
 private nextOut(){return DEPARTURE_ORDER.find(id=>id!==this.current&&this.park.cars[id]&&!['leaving','at-exit','gate-out','gone'].includes(this.park.cars[id].stage));}
 private lowered(){
  if(this.phase==='lower-in'){this.setPhase('park');return;}
  const next=this.nextOut();if(!next){this.setPhase('latch-out');return;}this.current=next;this.setPhase(this.park.cars[next].stage==='parked'?'leave':'return-guests');
 }
 /** Where the car being waved has to end up, and the way the crew would take it. */
 private wavingTo(id:string){const v=this.cars.get(id)!,bay=this.bayOf(id);return this.phase==='park'?{to:carInBay(v.kind,bay.pose),path:parkApproach(v.kind,bay.pose),far:INTO_BAY}:{to:exitStop(v.kind),path:leaveAndReturn(v.kind,(bay??this.leftBay).pose),far:WAY_OUT};}
 private leftBay=ROW.bays[0];
 /** Terry has to be standing there, and nobody walking about by the bays, before a car moves. */
 private callCar(){
  const w=this.waving!;if(w.called)return true;const terry=this.actor('site');
  if(this.visitors.actors.some(a=>this.strolls.has(a))){this.note='Wait for them to walk clear.';return false;}if(this.post||this.strolls.has(terry)){this.note='Terry is just getting there.';return false;}
  if(this.phase==='leave')this.leftBay=this.bayOf(w.id);if(!this.carMove(w.id,this.phase==='park'?'park':'leave'))return false;w.called=true;this.note='';return true;
 }
 private waved(){
  const id=this.waving!.id;this.waving=null;
  if(this.phase==='leave'){if(this.carMove(id,'reach-exit'))this.setPhase('raise-out');return;}
  if(!this.carMove(id,'parked')||!this.carMove(id,'get-out'))return;
  // Car art has no movable doors: visitor appears outside the correct door
  // while the vehicle is stationary, never inside a moving vehicle.
  const n=CAR_IDS.indexOf(id as typeof CAR_IDS[number]),a=this.visitors.actors[n],p=this.guestDoor(id);this.guestHere.add(CAR_GUESTS[id as keyof typeof CAR_GUESTS][0]);a.root.position.set(p.x,0,p.z);a.root.rotation.y=p.heading;a.root.visible=true;this.go(a,GUEST_HOME[n],null);
  const next=this.park.queue[0];if(next){this.current=next;this.wavePost(Object.keys(this.park.bays)[1]);this.setPhase('check');}else{this.later=0;this.setPhase('show');}
 }
 private guestDoor(id:string){return guestDoorPose(this.cars.get(id)!.pose);}
 /** Time goes by behind a dark screen: the show has been on, and everybody is where they were told to wait. */
 private showTime(d:number){
  const was=this.later;this.later+=d;if(was<.6&&this.later>=.6){for(const [n,a] of this.visitors.actors.entries()){this.strolls.delete(a);const h=GUEST_HOME[n];a.root.position.set(h.x,0,h.z);a.root.rotation.y=Math.PI/2;this.stand(a);}this.audio.setMusicCue('menu');}
  this.q('.cp-veil').style.opacity=String(Math.max(0,Math.min(1,this.later/.5,(2.7-this.later)/.5)));
  if(this.later>=2.2&&this.phase==='show'){this.current=DEPARTURE_ORDER[0];this.guestBack(this.current);this.setPhase('return-guests');}
 }
 private guestBack(id:string){
  const n=CAR_IDS.indexOf(id as typeof CAR_IDS[number]),a=this.visitors.actors[n],p=this.guestDoor(id),g=CAR_GUESTS[id as keyof typeof CAR_GUESTS][0];if(!this.guestHere.has(g)||this.strolls.has(a))return;
  this.go(a,p,p.heading,()=>{if(!this.carMove(id,'get-in',[g]))return;this.guestHere.delete(g);a.root.visible=false;if(this.phase==='return-guests'&&this.current===id)this.setPhase('leave');});
 }
 private wave(d:number){
  const w=this.waving;if(!w)return;const v=this.cars.get(w.id)!,{to,path,far}=this.wavingTo(w.id);
  // The bay is clear once they are well away from it: the next visitor sets off, and Terry walks round to the next bay.
  if(this.phase==='leave'&&w.called){const next=this.nextOut(),b=this.leftBay.pose;if(!next&&!w.home&&Math.hypot(v.pose.x-b.x,v.pose.z-b.z)>9){w.home=true;this.go(this.actor('site'),CAGE_SIDE,-2.6);}if(next&&Math.hypot(v.pose.x-b.x,v.pose.z-b.z)>9&&this.park.cars[next].stage==='empty'){const a=this.visitors.actors[CAR_IDS.indexOf(next)];if(!this.strolls.has(a)&&a.root.visible){this.guestBack(next);this.wavePost(this.park.cars[next].bay!);}}}
  if(this.turn.on){
   if(!w.auto){
    if(this.turn.over(this.phase+w.id)||this.time<this.retryAt)return;if(!this.callCar()){this.retryAt=this.time+.3;return;}
    const clear=(p:readonly CarStep[])=>!routeCollision(v.kind,p,this.allCarSolids(w.id).filter(o=>!o.id.startsWith('person-'))),way=w.tracks.takeOver(v.kind,v.pose,path,clear);if(!way){this.fail('No clear way for the car from there.');return;}
    w.auto=true;this.carPath(w.id,way,()=>this.waved());
   }
   this.sign=Math.abs(v.steer)>8?v.steer>0?'left':'right':v.speed||this.drives.has(w.id)?'come':'stop';return;
  }
  if(w.auto){w.auto=false;this.drives.delete(w.id);}
  const i=this.controls.read(),pushed=Math.abs(i.throttle)>.05||Math.abs(i.steer)>.05;
  this.sign=Math.abs(i.steer)>.35?i.steer>0?'right':'left':Math.abs(i.throttle)>.05?'come':'stop';
  if(pushed&&!this.callCar())return;if(!w.called)return;
  const r=waveCar(v.kind,{...v.pose,speed:v.speed,steer:v.steer,driven:v.driven} satisfies Rolling,thumb(i),d,p=>this.stopsFor(w.id,p,v.pose));
  v.speed=r.car.speed;this.applyCar(w.id,{...r.car,reverse:r.car.speed<0});w.tracks.add(v.pose);
  if(r.stopped!==null&&r.stopped!==w.stopped){w.stopped=r.stopped;this.note=r.stopped.startsWith('person-')?'They stop: somebody is in the way.':/^cone|^bollard/.test(r.stopped)?'They stop: mind that '+(r.stopped.startsWith('cone')?'cone':'bollard')+'.':'They stop: too close. Wave them back and have another go.';void this.audio.playYard('machine.tyre_squeak',{volume:.25});}
  else if(r.stopped===null&&w.stopped&&Math.abs(v.speed)>.6){w.stopped='';this.note='';}
  if(v.speed>.1&&linedUp(to,v.pose,far)){const p=finishOn(v.kind,v.pose,to);if(!routeCollision(v.kind,p,this.allCarSolids(w.id))){this.note=this.phase==='park'?'That will do. In they go.':'That will do. Up to the line.';this.waving=null;this.carPath(w.id,p,()=>{this.waving=w;this.waved();},v.speed,2);}}
 }
 // ---- What there is to do ------------------------------------------------------------
 /** Everything that can be done now, the next best thing first. The crew do the first; the player does whichever they are standing by. */
 private actions():Btn[]{
  if(this.busy||this.tween)return [];
  const p=this.park,me=this.actor('site').root.position,far=(q:{x:number;z:number})=>Math.hypot(q.x-me.x,q.z-me.z),todo=toDo(p),hand=p.hands.site??[],cage=(id:string,label:string,spot:string):Btn=>({id,label,at:crewAt('cage',spot,CAGE_POSE)!}),closest=<Q extends {x:number;z:number}>(l:Q[])=>[...l].sort((a,b)=>far(a)-far(b));
  if(this.phase==='setup'){
   if(!p.cage.open)return todo.length?[cage('open-cage','Open the cage','latch')]:[];
   if(hand.length)return closest(todo.filter(m=>m.kind===p.kinds[hand[0]])).map(m=>({id:'place:'+m.id,label:'Put it down',at:m}));
   if(todo.some(m=>m.kind==='cone'))return [cage('take-cones','Take 4 cones','slot3')];
   if(todo.length)return [cage('take-bollard','Take the bollard','slot4')];
   return [cage('close-cage','Shut the cage','latch')];
  }
  if(this.phase==='pack'){
   const out=Object.values(p.ground),kind=hand.length?p.kinds[hand[0]] as LooseKind:null,pick=(k:LooseKind)=>closest(out.filter(q=>q.kind===k)).map(q=>({id:'collect:'+q.id,label:k==='cone'?'Pick up the cone':'Pick up the bollard',at:{x:q.x,z:q.z}}));
   if(kind){const more=hand.length<ITEMS[kind].carry?pick(kind):[],stow=cage('stow','Put '+(hand.length>1?'them':'it')+' away',kind==='cone'?'slot3':'slot4');return [...more,stow];}
   if(!p.cage.open)return out.length?[cage('open-cage','Open the cage','latch')]:[];
   if(out.length)return [...pick('cone'),...pick('bollard')];
   return [cage('close-cage','Shut the cage','latch')];
  }
  const gate=(id:string,label:string,spot:string):Btn=>({id,label,at:crewAt('gate',spot,GATE_POSE)!});
  switch(this.phase){
   case 'check':return this.drives.size?[]:[{id:'check',label:'Check the driver',at:crewAt('car','window',this.cars.get(this.current)!.pose)!}];
   case 'release-in':return [gate('release-in','Pull the pin','catch')];case 'latch-out':return [gate('latch-out','Pin it shut','catch')];
   case 'raise-in':case 'raise-out':return [gate(this.phase,'Lift the arm','arm')];case 'lower-in':case 'lower-out':return [gate(this.phase,'Bring it down','arm')];
   case 'complete':return [{id:'complete',label:'Back to Jobs'}];default:return [];
  }
 }
 private readonly armJobs=['raise-in','raise-out','lower-in','lower-out'];
 /** Who is on foot under the player's thumb. */
 private me():{actor:Actor;crew:CarParkCrewSlot}|null{const crew=this.phase==='setup'||this.phase==='pack'?'site':['check','release-in','raise-in','enter','lower-in','raise-out','exit','lower-out','latch-out'].includes(this.phase)?'gate':null;return crew?{crew,actor:this.actor(crew)}:null;}
 private atHand():Btn|null{
  const me=this.me()?.actor.root.position,all=this.actions();if(!me)return all[0]??null;let best:Btn|null=null,near:number=HANDS.reach;
  for(const b of all){const d=Math.hypot(b.at!.x-me.x,b.at!.z-me.z);if(d<near){near=d;best=b;}}return best;
 }
 private act(id:string){
  if(this.busy||!this.actions().some(b=>b.id===id))return;
  this.lastCollision='';this.note='';const [what,which]=id.split(':'),p=this.park,hand=p.hands.site??[];
  switch(what){
   case 'place':{const m=MARKS.find(q=>q.id===which)!,mark={x:m.x,z:m.z,heading:0};this.kitJob({do:'place',at:mark,crew:'site'},m.kind,mark,0,toDo(p).length>1?'':'That is the lot. Shut the cage.');break;}
   case 'collect':{const q=p.ground[which];this.kitJob({do:'collect',item:which,crew:'site'},q.kind,q,1,'');break;}
   case 'open-cage':case 'close-cage':this.crewOrder({do:'cage',on:id==='open-cage',crew:'site'},crewAt('cage','latch',CAGE_POSE)!,()=>{if(id==='close-cage'){if(this.phase==='pack')this.finishUp();else if(this.kitOut())this.arrive();}});break;
   case 'take-cones':case 'take-bollard':{const slot=id==='take-cones'?3:4;this.crewOrder({do:'take',from:'cage',slot,count:p.cage.slots[slot-1].length,crew:'site'},crewAt('cage','slot'+slot,CAGE_POSE)!,()=>{});break;}
   case 'stow':{const slot=p.kinds[hand[0]]==='cone'?3:4;if(!p.cage.open){this.refuse('Open the cage first.');break;}this.crewOrder({do:'stow',to:'cage',slot,crew:'site'},crewAt('cage','slot'+slot,CAGE_POSE)!,()=>{});break;}
   case 'check':this.check();break;case 'release-in':this.gateOrder('release',()=>this.setPhase('raise-in'));break;
   case 'raise-in':this.gateOrder('raise',()=>{this.setPhase('enter');this.enter();});break;case 'raise-out':this.gateOrder('raise',()=>{this.setPhase('exit');this.exitCar();});break;
   case 'lower-in':case 'lower-out':this.gateOrder('lower',()=>this.lowered());break;
   case 'latch-out':this.gateOrder('latch',()=>this.setPhase('pack'));break;case 'complete':this.exit();break;
  }
 }
 /** All home and shut: Lee comes over to have a look. */
 private finishUp(){this.setPhase('complete');if(this.phase==='complete')this.go(this.actor('gate'),{x:-4.1,z:6.6},-1.9);}
 private cycle(){const views:Look[]=['follow','yard','top'];this.view=views[(views.indexOf(this.view)+1)%views.length];this.controls.resetLook();this.publish();}
 private press(k:string){
  if(k==='creep'){this.useHand();return;}if(k==='view'){this.cycle();return;}
  if(this.phase!=='complete'&&this.turn.press(k)!==null){this.controls.clear();this.publish();}
 }
 private useHand(){if(this.turn.on)return;const b=this.atHand();if(b&&!this.armJobs.includes(b.id))this.act(b.id);}
 private bind(){
  const {signal}=this.abort;
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLElement>('[data-cp],[data-cp-action]');if(b?.dataset.cp==='exit')this.exit();else if(b?.dataset.cp==='view')this.cycle();else if(b?.dataset.cpAction){this.turn.off();this.act(b.dataset.cpAction);}},{signal});
  // Space does what the button says, unless it is already pressing one.
  window.addEventListener('keydown',e=>{if(e.key===' '&&!(e.target as HTMLElement).closest?.('button')){e.preventDefault();if(!e.repeat)this.useHand();}},{signal});
  new GlassControls(this.root,{head:'.cp-head',words:['.cp-step']},signal);
  return new DriveControls(this.root,this.q('.cp-scene'),this.renderer.domElement,signal,{driving:()=>this.phase!=='complete',manual:()=>{if(this.turn.on){this.turn.off();this.note='You have it.';this.publish();}},press:k=>this.press(k),escape:()=>this.exit(),leaving:()=>{}});
 }
 private resize(){const v=this.q('.cp-scene'),w=v.clientWidth,h=v.clientHeight;if(!w||!h)return;this.renderer.setPixelRatio(this.quality.ratio);this.renderer.setSize(w,h,false);this.camera.aspect=w/h;
  // A phone on its side has its words along the top, so the picture sits a little lower.
  if(w>h&&h<=520)this.camera.setViewOffset(w,h,0,Math.round(-h*.07),w,h);else this.camera.clearViewOffset();
  this.camera.updateProjectionMatrix();}
 /** Arrows on the ground along the way the car has to go. */
 private drawTrack(){
  const key=this.waving?this.phase+this.waving.id:'';if(key===this.trackFor)return;this.trackFor=key;if(this.track){this.track.removeFromParent();this.track.geometry.dispose();(this.track.material as T.Material).dispose();this.track=null;}
  if(!this.waving)return;const pos:number[]=[];let gone=0;const {path}=this.wavingTo(this.waving.id);
  path.forEach((p,i)=>{const b=path[i-1];if(!b)return;gone+=Math.hypot(p.x-b.x,p.z-b.z);if(gone<1.3)return;gone=0;const f=p.reverse?-1:1,q=(x:number,z:number)=>{const o=at(p,x,z*f);return [o.x,.04,o.z];},n=[q(0,.3),q(.42,-.12),q(.42,-.36),q(0,.06),q(-.42,-.12),q(-.42,-.36)];pos.push(...n[0],...n[1],...n[2],...n[0],...n[2],...n[3],...n[0],...n[3],...n[5],...n[0],...n[5],...n[4]);});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));this.track=new T.Mesh(g,new T.MeshBasicMaterial({color:'#ffcf3d',side:T.DoubleSide,transparent:true,opacity:.85,depthWrite:false}));this.scene.add(this.track);
 }
 private words():string{
  const hand=this.park.hands.site??[],kind=hand.length?this.park.kinds[hand[0]]:'',bay=this.park.cars[this.current]?.bay??'';
  switch(this.phase){
   case 'setup':return kind==='cone'?'Terry: a cone on every ring.':kind?'Terry: the bollard goes on its ring, inside the gate.':!this.park.cage.open?'Terry: walk to the cage and open it.':toDo(this.park).length?'Terry: get the next lot out of the cage.':'Terry: that is all of it out. Shut the cage.';
   case 'check':return this.drives.size?'Here they come. You are Lee now, on the gate.':'Lee: walk up to the driver’s window.';
   case 'release-in':return 'Lee: cross over and pull the pin out.';case 'raise-in':return 'Lee: back to the arm, and lift it with the lever.';
   case 'enter':return 'Hold it there. In they come.';case 'lower-in':return 'They are clear. Bring the arm down.';
   case 'park':return 'You are Terry again: wave them into '+bay+' with the stick.';
   case 'show':return 'Both in. Enjoy the show!';case 'return-guests':return 'Here they come, back to the car.';
   case 'leave':return this.leavingBack()?'Terry: wave them back out of '+(bay||this.leftBay.id)+'. Pull the stick down.':'Now forwards, round the road to the way out.';
   case 'raise-out':return 'You are Lee now: lift the arm and let them go.';case 'exit':return 'Hold it there. Out they go.';case 'lower-out':return 'They are clear. Bring the arm down.';
   case 'latch-out':return 'Lee: last one away. Cross over and pin it shut.';
   case 'pack':return kind&&!Object.values(this.park.ground).some(q=>q.kind===kind)?'Terry: back in the cage with '+(hand.length>1?'those.':'that.'):!this.park.cage.open?'You are Terry again: open the cage. It all goes home.':Object.keys(this.park.ground).length?'Terry: pick up the cones and the bollard.':'Terry: all in. Shut the cage.';
   case 'complete':return 'Two cars in, two cars out, and all the kit home.';
  }
 }
 private leavingBack(){const w=this.waving;return !!w&&this.phase==='leave'&&(!w.called||Math.abs(turn(this.cars.get(w.id)!.pose.heading-Math.PI))>.22&&this.cars.get(w.id)!.pose.z>-32&&this.cars.get(w.id)!.pose.x<1);}
 private publish(){
  const p=this.park,cars=Object.values(p.cars),kit=Object.keys(p.ground).length,parked=cars.filter(c=>c.stage==='parked'||c.stage==='empty').length,gone=cars.filter(c=>c.stage==='gone').length,home=p.cage.slots.flat().length;
  setText(this.q('.cp-step'),this.words());setText(this.q('.cp-count'),(this.phase==='pack'||this.phase==='complete'?home+'/5 kit home':kit+'/5 kit out')+' · '+parked+' parked · '+gone+'/2 away');setText(this.q('.cp-note'),this.note);this.q('.cp-note').hidden=!this.note;setText(this.q('[data-cp=view]'),this.view.toUpperCase()+' VIEW');
  const board=this.crewBoard.snapshot(),labels={open:'Standby',assigned:'En route','on-site':'Working',complete:'Done',scheduled:'Scheduled',missed:'Missed'};
  for(const slot of ['site','gate'] as const){const task=board.tasks.find(t=>t.id===CAR_PARK_TASKS[slot])!,el=this.q<HTMLElement>('[data-cp-crew='+slot+']');const text=task.person+' · '+(slot==='site'?'Site kit':'Security')+' · '+labels[task.status];if(el.textContent!==text)el.textContent=text;el.dataset.status=task.status;}
  Object.assign(this.root.dataset,{boardOwner:board.owner.runId,boardEvent:board.owner.eventId,siteTask:board.tasks[0].status,securityTask:board.tasks[1].status,boardClaims:JSON.stringify(board.claims),boardOperations:String(board.operations),crewBoard:JSON.stringify(board.tasks)});
  // The button for whatever is within reach. The arm has a lever instead.
  const all=this.actions(),on=this.turn.on,b=on?null:this.atHand(),lever=!on&&(!!this.arm||!!b&&this.armJobs.includes(b.id)),list=b&&!this.armJobs.includes(b.id)?[b]:[],done=this.phase==='complete',sig=JSON.stringify([done,...list.map(o=>[o.id,o.label])]);
  if(sig!==this.actionSignature){this.actionSignature=sig;this.q('.cp-actions').replaceChildren(...list.map(o=>{const el=document.createElement('button');el.type='button';el.dataset.cpAction=o.id;el.textContent=o.label;return el;}));if(done)this.q('.cp-actions').insertAdjacentHTML('beforeend',photoButton('Car Park Open'));}
  const playing=this.phase!=='complete';this.q('.pt-drive').hidden=!playing;this.q('.pt-stick').hidden=on;this.q('.pt-levers').hidden=!lever;this.q('.pt-crew').hidden=!playing;this.turn.draw(this.root);
  const positions=Object.fromEntries([...this.cars.entries()].filter(([,v])=>v.root.visible).map(([id,v])=>[id,{...v.pose,driven:v.driven,speed:v.speed}])),me=this.me()?.actor.root,spot=(a:Actor)=>[+a.root.position.x.toFixed(3),+a.root.position.z.toFixed(3)];
  Object.assign(this.root.dataset,{driving:String(playing),phase:this.phase,busy:String(this.busy),placed:String(MARKS.length-toDo(p).length),home:String(home),stock:String(Object.keys(p.kinds).length),gateState:p.gate.state,gateAngle:String(gateLook(p,this.actionU).joints.Arm),gateZone:p.gate.zone??'',queue:String(p.queue.length),parked:String(parked),gone:String(gone),activeCar:this.current,activeMotion:[...this.drives.keys()][0]??'',ledger:JSON.stringify(cars.map(c=>({id:c.id,stage:c.stage,bay:c.bay,guests:c.guests}))),kitLedger:JSON.stringify(whereIs(p)),carPositions:JSON.stringify(positions),guests:JSON.stringify([...this.guestHere]),view:this.view,lastCollision:this.lastCollision,crewOn:String(on),arm:this.arm?this.arm.up?'up':'down':'',
   me:me?JSON.stringify([+me.position.x.toFixed(3),+me.position.z.toFixed(3)]):'',goal:JSON.stringify(all[0]?.at?{id:all[0].id,x:all[0].at.x,z:all[0].at.z}:null),people:JSON.stringify([this.actor('site'),this.actor('gate'),...this.visitors.actors.filter(a=>a.root.visible)].map(spot)),walking:String(this.strolls.size),pigeons:this.pigeons?this.pigeons.birds.filter(b=>b.state==='ground').length+'/'+this.pigeons.birds.length:'',dog:this.dog?[this.dog.walk.x,this.dog.walk.z,this.dog.walk.heading,this.dog.dog.sitting].map(n=>n.toFixed(2)).join(','):'',ran:this.time.toFixed(1)});
 }
 /** The player on foot. Pushing the stick takes them over from wherever they were walking to. */
 private pace={speed:0,spin:0};
 private onFoot(d:number){
  const me=this.me();if(!me||this.turn.on)return;const i=this.controls.read(),push=Math.hypot(i.throttle,i.steer),{actor:a}=me;
  if(this.arm){if(push>.4){if(this.actionU<.04){this.rollbackCrewOrder();this.busy=false;}else this.note='Finish with the arm first.';}return;}
  if(!this.busy&&Math.abs(i.lift)>.1){const b=this.atHand();if(b&&this.armJobs.includes(b.id)&&(b.id.startsWith('raise')?i.lift>0:i.lift<0)){this.act(b.id);return;}}
  if(this.busy){this.pace={speed:0,spin:0};return;}if(push>.05)this.strolls.delete(a);else if(this.strolls.has(a))return;
  const f=V(0,0,0);this.camera.getWorldDirection(f);if(this.view==='top')f.set(0,0,-1);f.y=0;f.normalize();
  const way={x:f.x*i.throttle-f.z*i.steer,z:f.z*i.throttle+f.x*i.steer},solids=this.footSolids(a),p=stepOnFoot({...this.actorPose(a),...this.pace},way,Math.min(1,push),this.laden(a)?HANDS.laden:HANDS.walk,d,(q,r)=>pedestrianSegmentClear(q,r,solids)||!pedestrianClear(q,solids)&&pedestrianSegmentClear(q,r,solids,.2));
  a.root.position.set(p.x,0,p.z);a.root.rotation.y=p.heading;this.strideAt+=p.gone;this.pace={speed:p.speed,spin:p.spin};this.stand(a,this.strideAt*9,p.moving);
 }
 /** Terry watches the car and shows the driver what the stick is saying. */
 private signal(d:number){
  const a=this.actor('site');if(this.strolls.has(a)||this.phase!=='park'&&this.phase!=='leave')return;const id=this.current,v=this.cars.get(id)!,dx=v.pose.x-a.root.position.x,dz=v.pose.z-a.root.position.z;
  if(Math.hypot(dx,dz)>17){this.freePose(a);return;}
  const off=turn(Math.atan2(dx,dz)-a.root.rotation.y),step=Math.max(-1.8*d,Math.min(1.8*d,Math.abs(off)>.12?off:0));a.root.rotation.y+=step;
  // The driver's left is on the crew member's own right when they face each other.
  const facing=Math.cos(turn(v.pose.heading-a.root.rotation.y))<0,to=(this.sign==='left')===facing?-1:1,[r,l]=armsFor(this.waving?this.sign:'come',this.time,to);this.poseOf(a).ask('sign-'+(this.sign==='left'||this.sign==='right'?this.sign:this.sign==='stop'?'stop':'come'),0,[V(...r),V(...l)]);
 }
 private step(d:number){
  this.time+=d;
  if(this.phase==='show'||this.later&&this.later<2.8)this.showTime(d);
  if(this.turn.on&&!this.busy&&!this.waving&&this.time>=this.retryAt){const b=this.actions()[0];if(b&&b.id!=='complete'){if(this.turn.over(b.id)){this.note='Over to you.';this.publish();}else this.act(b.id);}}
  this.onFoot(d);
  if(this.arm){const arm=this.arm,lift=this.turn.on?arm.up?1:-1:this.controls.read().lift;this.actionU=pullArm(this.actionU,lift,arm.up,d);this.syncJoints();arm.pose();if(this.actionU>=1)arm.end();}
  if(this.tween){const t=this.tween;t.time+=d;const u=Math.min(1,t.time/t.duration);t.draw(u);if(this.tween===t&&u>=1){this.tween=null;t.done();}}
  this.toPost();this.wave(d);for(const t of [...this.drives.values()])t.draw(d);
  for(const [a,s] of [...this.strolls])if(this.strolls.get(a)===s)this.stroll(a,s,d);
  this.signal(d);for(const p of this.poses.values())p.update(d);
  this.dog?.update(d,this.dogWorld());
  if(this.pigeons){if((this.pigeonLook-=d)<=0){this.pigeonLook=.4;this.pigeonSolids=this.footSolids(null);}this.pigeons.update(d,this.pigeonScares(),this.pigeonSolids);}
 }
 private pigeonScares(){
  const on=(o:T.Object3D,r:number)=>({x:o.position.x,z:o.position.z,r}),dog=this.dog?.walk;
  return [...[...this.cars.values()].filter(v=>v.root.visible).map(v=>({x:v.pose.x,z:v.pose.z,r:4})),...[this.site.actors[0],this.security.actors[0],...this.visitors.actors].filter(a=>a.root.visible).map(a=>on(a.root,1.5)),...dog?[{x:dog.x,z:dog.z,r:2.2}]:[]];
 }
 private dogWorld(){
  const at=(a:Actor)=>a.root.position,done=this.phase==='complete',guests=this.visitors.actors.filter(a=>a.root.visible).map(at),coming=['check','release-in','raise-in','enter','lower-in'].includes(this.phase)?[...this.drives.keys()].map(id=>this.cars.get(id)!.pose):[];
  return {cars:[...this.cars.values()].filter(v=>v.root.visible).map(v=>v.pose),guard:at(this.actor('gate')),people:[at(this.actor('site')),...guests],strangers:guests,coming,
   atGate:this.drives.size>0||['check','release-in','raise-in','enter','lower-in','raise-out','exit','lower-out','latch-out'].includes(this.phase),home:done?DOG_HOME:null,solids:done?this.footSolids(null):[]};
 }
 private hear(dt:number){
  this.gateSounds.update(dt,this.camera.position,this.dog?.heard??null,this.pigeons?.flown.splice(0)??[],()=>this.dog?.dog.bark());
  const id=this.waving?this.waving.id:'',v=id?this.cars.get(id)!:null,want=this.drives.size||v&&Math.abs(v.speed)>.25?'machine.diesel_pull':v?'machine.diesel_idle':'';if(want===this.engine)return;this.engine=want;this.sound?.stop(.25);this.sound=want?this.audio.startYardLoop(want,{volume:.22,fadeIn:.2}):null;
 }
 private look(dt:number){
  const tall=this.camera.aspect<.85,driven=this.phase==='park'||this.phase==='leave'?this.cars.get(this.current)!:null,guest=this.phase==='return-guests'?this.visitors.actors[CAR_IDS.indexOf(this.current as typeof CAR_IDS[number])].root.position:null;
  const at0=driven?.pose??(this.phase==='enter'||this.phase==='exit'?{x:-1,z:.4}:guest??this.me()?.actor.root.position??this.actor('site').root.position),k=Math.min(1,dt*(driven?7:4)),{yaw,pitch,zoom}=this.controls.look;
  const target=this.view==='yard'?V(-1,0,-9):V(at0.x,driven?.9:.5,at0.z);let eye:T.Vector3,fov:number;
  if(this.view==='yard'){eye=target.clone().add(V((tall?6.8:9.5),tall?38:30,tall?12:11));fov=53;}
  else if(this.view==='top'){eye=target.clone().add(V(0,18*zoom,.01));fov=47;}
  else if(driven){
   // Behind the car, high enough to see over it to the bay and to Terry.
   this.camYaw+=turn(driven.pose.heading-this.camYaw)*Math.min(1,dt*2.6);const back=(tall?8.6:7.6)*zoom,h=this.camYaw+yaw;target.add(V(Math.sin(h)*2.4,0,Math.cos(h)*2.4));eye=V(at0.x-Math.sin(h)*back,(tall?6.4:4.9)*zoom*(1+pitch*.6),at0.z-Math.cos(h)*back);fov=tall?60:52;
  }else{const o=V(tall?4.2:4.8,(tall?4.8:4.4)*(1+pitch*.6),tall?7.1:5.5).multiplyScalar(zoom).applyAxisAngle(V(0,1,0),yaw);eye=target.clone().add(o);fov=tall?58:49;}
  this.cameraEye.lerp(eye,k);this.focus.lerp(target,k);this.camera.position.copy(this.cameraEye);this.camera.lookAt(this.focus);if(Math.abs(this.camera.fov-fov)>.01){this.camera.fov=lerp(this.camera.fov,fov,k);this.camera.updateProjectionMatrix();}
 }
 /** Pushing the stick: walking somebody, or waving a car. */
 private get steering(){if(this.turn.on)return false;const i=this.controls.read();return Math.hypot(i.throttle,i.steer)>.05||Math.abs(i.lift)>.1;}
 update(dt:number,raw=dt){
  if(this.dead)return;const total=pictureTime(raw,this.steering&&'steering'),job=this.turn.run(total,d=>{this.step(d);return !this.dead;});if(this.dead)return;
  this.syncJoints();this.crew.update(total,this.camera,this.renderer.domElement.height,job);/* last, so that what they carry is where their hands are in this very picture */this.syncKit();this.hear(total);this.look(total);
  const w=this.root.clientWidth,h=this.root.clientHeight,next=this.actions()[0],wave=this.waving;
  const me=this.me(),foot=!this.turn.on&&!this.busy&&me&&next?.at&&this.atHand()?.id!==next.id?{x:me.actor.root.position.x,z:me.actor.root.position.z}:null;
  const lead=foot&&me?this.leading.look(Math.min(.1,dt),me.crew,foot,this.actions().filter((b):b is Btn&{at:PedestrianPoint}=>!!b.at),this.footSolids(me.actor),(this.park.hands[me.crew]??[]).length):null,task=this.leading.task;if(!foot)this.leading.reset();
  if(foot&&lead&&task)this.way.show(lead,task.label,this.camera,w,h,w>h?150:0,{me:foot,thing:{...task.at,half:.3,top:/^collect/.test(task.id)?.8:.1},last:lead.last});
  else if(!this.turn.on&&wave&&!this.leavingBack()){const {to}=this.wavingTo(wave.id);this.way.show(to,this.phase==='park'?'Bay '+this.bayOf(wave.id).id:'Way out',this.camera,w,h,w>h?150:0);}else this.way.hide();
  this.quality.frame();this.site3d.frame(this.camera,this.focus,shadeOf(this.footSolids(null)));
  // What a player can see at this moment: who is where, which way the picture looks, and how the car stands.
  const on=this.me()?.actor.root,car=wave&&this.cars.get(wave.id)!,f=this.focus.clone().sub(this.cameraEye);
  Object.assign(this.root.dataset,{lead:lead?[lead.x,lead.z].map(n=>n.toFixed(3)).join(','):'',clock:this.time.toFixed(3),foot:on?[on.position.x,on.position.z,on.rotation.y].map(n=>n.toFixed(3)).join(','):'',sight:(this.view==='top'?Math.PI:Math.atan2(f.x,f.z)).toFixed(3),wave:car?[car.pose.x,car.pose.z,car.pose.heading,car.speed,car.steer].map(n=>n.toFixed(3)).join(','):''});
  if(this.time-this.publishAt>.10){this.publishAt=this.time;this.publish();}
 }
 destroy(){if(this.dead)return;this.chat.destroy();this.rollbackCrewOrder();this.crewBoard.dispose();this.dead=true;this.tween=null;this.drives.clear();this.strolls.clear();this.abort.abort();this.observer.disconnect();this.sound?.stop(.18);this.sound=null;this.crew.dispose();this.gateSounds.dispose();this.dog?.dispose();this.pigeons?.dispose();this.site.dispose();this.security.dispose();this.visitors.dispose();this.audio.setAmbience(null,{fade:.2});this.audio.setMusicCue('menu');this.quality.end();this.site3d.dispose();disposePlantTree(this.scene);this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();}
}

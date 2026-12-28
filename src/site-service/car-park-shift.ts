import * as T from 'three';
import {loadPlantArt,disposePlantTree} from '../plant/native-plant';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewTemplate} from '../render/crew-skin';
import {CARRY,CrewPose,STEPS,carryOf,pickUp,planWalk,putDown,putSeconds,takeSeconds,wristsOn,TAKE,PUT} from '../render/crew-steps';
import {addBox} from '../forklift/forklift-rigs';
import {dressSurface} from '../barrier/working-site-visuals';
import {woodland} from '../render/event-scenery';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {pedestrianRoute,pedestrianRouteLength,pedestrianClear,type PedestrianSolid,type PedestrianPoint} from '../render/pedestrian-nav';
import type {AudioEngine} from '../game/audio';
import {CrewChat} from '../game/crew-chat';
import {SupportCompletionRun} from './support-completions';
import {CAR_PARK_CREW,CAR_PARK_TASKS,carParkOperationKeys,createCarParkCrewBoard,type CarParkCrewSlot} from './car-park-crew-board';
import type {OperationLease,PhysicalManagerBoard,PhysicalOwner,WorkLease} from '../living-festival/physical-manager';
import {CAGE_SLOTS,CARS,GATE,ITEMS,type CarKind,type LooseKind,type ParkSolid} from './car-park-data';
import {at,carBoxes,carInBay,turn,type Pose,type CarStep,type Area} from './car-paths';
import {begin,finish,cancel,carArrives,moveCar,waitingAt,crewAt,gateLook,cageLook,solidsOf,stackHeight,toDo,whereIs,wheelsOf,type Park,type Order,type Result,type CarMove,type Mark} from './car-park';
import {CAR_PARK_ASSETS as ART} from './car-park-assets';
import {initialCarPark,GATE_POSE,CAGE_POSE,ROW,MARKS,LIMITS,CAR_IDS,CAR_GUESTS,DEPARTURE_ORDER,GUEST_HOME,guestDoorPose,IN_CLEAR,sliceWhyOrder,sliceWhyMove,parkApproach,leaveAndReturn,ingress,departure,straight,routeCollision,collisionAt} from './car-park-slice-plan';
import './car-park-shift.css';
import {setText} from '../ui/steady-text';
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),lerp=T.MathUtils.lerp,rad=T.MathUtils.degToRad;
type Actor=ReturnType<typeof makeMojoCrew>['actors'][number];
type Phase='setup'|'arrival'|'check'|'release-in'|'raise-in'|'enter'|'lower-in'|'latch-in'|'park'|'get-out'|'return-guests'|'leave'|'release-out'|'raise-out'|'exit'|'lower-out'|'latch-out'|'complete';
type Tween={time:number;duration:number;draw:(u:number)=>void;done:()=>void};
type Look='yard'|'follow'|'top';
type Btn={id:string;label:string};
type Target={x:number;z:number;heading:number;hand:number[];posture:string;seconds:number};
/** How far ahead kit is set down, the step back from it, seconds before a hand is on its work, and how high up each thing both hands hold it. */
const AHEAD=.55,BACK=.36,HAND_ON=.45,GRIP:Readonly<Record<LooseKind,number>>={cone:.52,bollard:.7,flag:.7};
type Vehicle={kind:'hatchback'|'estate';root:T.Group;pose:Pose;driven:number;steer:number};
const CAR_KIND:Record<string,'hatchback'|'estate'>={'blue-hatch':'hatchback','silver-estate':'estate'};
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
 private readonly crew:CrewCast;
 private readonly items=new Map<string,T.Group>();
 private readonly cars=new Map<string,Vehicle>();
 private readonly markerMeshes=new Map<string,T.Mesh>();
 private readonly gateParts:Record<string,T.Object3D>;
 private readonly cageParts:Record<string,T.Object3D>;
 private readonly ray=new T.Raycaster();
 private readonly pointer=new T.Vector2();
 private readonly focus=V(-3,0,3);
 private readonly cameraEye=V(6,9,12);
 private readonly guestHere=new Set<string>();
 private phase:Phase='setup';
 private park:Park;
 private current=CAR_IDS[0] as string;
 private tween:Tween|null=null;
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
 private placing:{id:string;end:Pose;released:boolean;square:number;tilt:number}|null=null;
 /** Kit coming out of the cage in somebody's hands. */
 private lifting:{ids:string[];crew:string;kind:LooseKind;square:number;tilt:number}|null=null;
 private readonly poses=new Map<Actor,CrewPose>();
 private activeMotion:string|null=null;
 private lastCollision='';
 private completionRun=new SupportCompletionRun();
 private readonly crewBoard:PhysicalManagerBoard;
 private activeCrewOrder:{id:string;work:WorkLease;operation:OperationLease;created:boolean}|null=null;
 private readonly packageLeases:Partial<Record<CarParkCrewSlot,WorkLease>>={};
 private constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,private cage:T.Group,private gate:T.Group,cone:T.Group,bollard:T.Group,hatch:T.Group,estate:T.Group,private cabin:T.Group,private onComplete:()=>void,owner:PhysicalOwner,terry:CrewTemplate|null){
  this.park=initialCarPark();this.park.blocked.push(CABIN);this.crewBoard=createCarParkCrewBoard(owner,this.park);
  this.root=document.createElement('section');this.root.className='bc-shift car-park-shift';
  this.root.innerHTML='<div class="cp-scene"></div><header class="cp-head"><button type="button" data-cp="exit">‹ Workshop</button><div><small>SITE & SECURITY CREW</small><h2>Car Park Open</h2></div><button type="button" data-cp="view" aria-label="Cycle car park camera">FOLLOW VIEW</button></header><div class="cp-status"><p class="cp-step"></p><p class="cp-count" aria-live="polite"></p><p class="cp-note"></p><p class="cp-crew-board" aria-label="Named crew task board"><span data-cp-crew="site"></span><span data-cp-crew="gate"></span></p></div><div class="cp-actions"></div>';
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.3;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.domElement.setAttribute('aria-label','3D event car park and marked traffic kit');
  this.q('.cp-scene').append(this.renderer.domElement);this.scene.background=new T.Color(0xb3ccdc);this.scene.fog=new T.Fog(0xb3ccdc,65,145);
  const sun=new T.DirectionalLight(0xffeed1,2.6),hemi=new T.HemisphereLight(0xe1f0ff,0x89896c,2);sun.position.set(-21,32,18);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:.5,far:90});sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.03;this.scene.add(sun,sun.target,hemi);
  this.gateParts=this.parts(gate,['Arm','Latch_Catch','Pin_Hold','Lamp_Red','Lamp_Green','Anchor_HandArm']);
  this.cageParts=this.parts(cage,['Gate_Front','Gate_Latch']);this.cage.position.set(CAGE_POSE.x,0,CAGE_POSE.z);this.cage.rotation.y=CAGE_POSE.heading;this.scene.add(cage,gate);
  this.cabin.position.set(CABIN.x,0,CABIN.z);this.scene.add(cabin);
  for(const [id,k] of Object.entries(this.park.kinds)){const o=(k==='cone'?cone:bollard).clone(true);this.items.set(id,o);this.scene.add(o);}
  for(const [id,model] of [[CAR_IDS[0],hatch],[CAR_IDS[1],estate]] as const){const kind=CAR_KIND[id],o={kind,root:model,pose:{x:0,z:30,heading:Math.PI},driven:0,steer:0};this.cars.set(id,o);model.visible=false;this.scene.add(model);}
  for(const a of [this.site.actors[0],this.security.actors[0],...this.visitors.actors]){this.scene.add(a.root);a.pose(0,false,0,0);}
  this.site.actors[0].root.position.set(-6,0,5.8);this.security.actors[0].root.position.set(-2.8,0,.75);this.security.actors[0].root.rotation.y=Math.PI;
  for(const a of this.visitors.actors)a.root.visible=false;
  this.crew=new CrewCast(audio);this.crew.add('terry',this.site.actors[0],terry);
  this.scene.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});this.makeYard();this.syncKit();this.syncJoints();host.append(this.root);this.bind();this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.q('.cp-scene'));this.resize();
  this.chat=new CrewChat(audio,'car-park');this.chat.at('setup',()=>this.phase==='setup');
  audio.setMusicCue('loading');audio.setAmbience('venue.loading_bay',{fade:.45});void audio.preloadYard(['machine.ignition','machine.engine_stop','machine.diesel_pull','machine.diesel_idle','machine.tyre_squeak','kit.barn_doors','kit.barrier_1','kit.chain_run','kit.butterfly_latch']);this.publish();
 }
 static async create(host:HTMLElement,audio:AudioEngine,exit:()=>void,onComplete:()=>void=()=>{},owner:PhysicalOwner={eventId:'workshop:car-park',runId:globalThis.crypto?.randomUUID?.()??'car-park-'+Date.now()+'-'+Math.random()}){
  const [cage,gate,cone,bollard,hatch,estate,cabin,terry]=await Promise.all([loadPlantArt(ART.cage),loadPlantArt(ART.gate),loadPlantArt(ART.cone),loadPlantArt(ART.bollard),loadPlantArt(ART.hatchback),loadPlantArt(ART.estate),loadPlantArt(FESTIVAL_MODEL_URLS['crew-security-cabin']),loadCrewSkin('terry')]);
  return new CarParkShift(host,audio,exit,cage,gate,cone,bollard,hatch,estate,cabin,onComplete,owner,terry);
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
  const start=returnPath.findIndex(p=>!p.reverse&&p.z<-35&&Math.abs(turn(p.heading-Math.PI))<.1);
  const end=returnPath.findIndex((p,i)=>i>start&&p.x<.5&&Math.abs(turn(p.heading))<.1&&p.z>-20);
  if(start>=0&&end>start)this.ribbon(returnPath.slice(start,end+1),3.9,'#657078');
  for(const x of [-1.98,1.98])for(let z=-43;z<32;z+=3)addBox(this.scene,[.055,.008,1.3],[x,.024,z],'#f4e5b8');
  for(const z of [GATE.stopIn[1],GATE.stopOut[1]])addBox(this.scene,[3.1,.008,.13],[0,.024,z],'#fff2c9');
  this.label('STOP',0,4.05,1.9,Math.PI);this.label('WAY OUT',0,-4.05,2.5);
  this.label('CAR PARK OPEN',-5.7,11,3.6,Math.PI);this.label('5 MPH',0,-9,2.0,Math.PI);
  for(const b of ROW.bays){this.lineMark(b.pose.x,b.pose.z,2.7,5.2,b.pose.heading,'#fff2ca');const lead=at(b.pose,0,2.9);this.label(b.id,lead.x,lead.z,1.4,b.pose.heading,'#ffdc70');}
  for(const [i,p] of GUEST_HOME.entries())this.lineMark(p.x,p.z,1.6,1.5,0,'#8ee2b0');
  this.label('PEDESTRIAN WAIT',-9.3,-30,3.2,Math.PI/2,'#d2f4ce');
  for(const m of MARKS){const ring=new T.Mesh(new T.RingGeometry(.43,.49,24),new T.MeshBasicMaterial({color:0xffd456,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.set(m.x,.033,m.z);ring.name=m.id;this.markerMeshes.set(m.id,ring);this.scene.add(ring);this.label(m.id,m.x,m.z+.68,.83);}
  const trees=woodland(39,85,93,[0,0,36],true);trees.group.position.z=-7;this.scene.add(trees.group);
 }
 private actor(id:string){return id==='site'?this.site.actors[0]:this.security.actors[0];}
 private actorPose(a:Actor):Pose{return {x:a.root.position.x,z:a.root.position.z,heading:a.root.rotation.y};}
 private actualCarSolids(exclude?:string):Array<Area&{id:string}>{return [...this.cars.entries()].filter(([id,v])=>id!==exclude&&v.root.visible).flatMap(([id,v])=>carBoxes(v.kind,v.pose).map((b,i)=>({...b,id:id+':visual'+i})));}
 private actorSolids(exclude?:Actor):Array<Area&{id:string}>{return [this.site.actors[0],this.security.actors[0],...this.visitors.actors].filter(a=>a!==exclude&&a.root.visible).map((a,i)=>({id:'person-'+i,x:a.root.position.x,z:a.root.position.z,hx:.24,hz:.24,y0:0,y1:1.7}));}
 private allCarSolids(id:string){return [...solidsOf(this.park,this.actionU).filter(q=>!q.id.startsWith(id+':')),...this.park.blocked.map((b,i)=>({...b,id:'boundary'+i})),...this.actualCarSolids(id),...this.actorSolids()];}
 private footSolids(a:Actor):PedestrianSolid[]{
  const q=[...solidsOf(this.park,this.actionU).filter(o=>o.y1>.1),...this.park.blocked.map((b,i)=>({...b,id:'wall'+i})),...this.actualCarSolids(),...this.actorSolids(a)];
  return q.map(b=>({id:b.id,x:b.x,z:b.z,halfX:b.hx,halfZ:b.hz,yaw:b.yaw}));
 }
 private syncKit(){
  for(const [id,g] of this.items){const k=this.park.kinds[id] as LooseKind,ground=this.park.ground[id];if(ground){g.visible=true;g.position.set(ground.x,0,ground.z);g.rotation.set(ground.down?Math.PI/2:0,ground.heading,0);continue;}
   const slot=this.park.cage.slots.findIndex(l=>l.includes(id));if(slot>=0){const v=CAGE_SLOTS[slot],n=this.park.cage.slots[slot].indexOf(id),p=at(CAGE_POSE,v[0],v[2]);g.visible=true;g.position.set(p.x,v[1]+stackHeight(k,n),p.z);g.rotation.set(0,CAGE_POSE.heading,0);continue;}
   const owner=Object.keys(this.park.hands).find(c=>this.park.hands[c].includes(id));if(owner){
    // The first to go down is at the bottom, so a stack is lowered to its mark and the rest is lifted off it.
    const placed=this.placing,rest=placed?.released?this.park.hands[owner].filter(o=>o!==placed.id):this.park.hands[owner];
    g.visible=true;if(placed?.released&&id===placed.id){g.position.set(placed.end.x,0,placed.end.z);g.rotation.set(0,placed.end.heading,0);continue;}
    this.hang(g,owner,k,rest.length,rest.length-1-rest.indexOf(id),placed?.end.heading??0,placed?.square??0,placed?.tilt??carryOf(this.below(k,rest.length)).tilt);continue;
   }
   g.visible=false;
  }
  if(this.lifting){const l=this.lifting;l.ids.forEach((id,n)=>this.hang(this.items.get(id)!,l.crew,l.kind,l.ids.length,n,CAGE_POSE.heading,1-l.square,l.tilt));}
  const todo=new Set(toDo(this.park).map(m=>m.id));for(const [id,m] of this.markerMeshes){(m.material as T.MeshBasicMaterial).color.set(todo.has(id)?'#ffcf3d':'#76dca0');m.visible=!(!todo.has(id)&&this.phase!=='setup');}
 }
 /** One piece of a stack of `count`, `n` up from the bottom, in both hands. `square` turns it to line up with `heading`; these bases look the same every quarter turn. `tilt` leans it back towards whoever has it. */
 private hang(g:T.Group,crew:string,k:LooseKind,count:number,n:number,heading:number,square:number,tilt:number){
  const a=this.actor(crew);a.root.updateWorldMatrix(true,false);const yaw=a.root.rotation.y,quarter=Math.PI/2,off=turn(heading-yaw),near=off-Math.round(off/quarter)*quarter,up=stackHeight(k,n)-this.below(k,count);
  g.position.copy(a.root.localToWorld(this.poseOf(a).between(V(0,0,0)).add(V(0,up*Math.cos(tilt),-up*Math.sin(tilt)))));g.position.y=Math.max(stackHeight(k,n),g.position.y);g.quaternion.setFromEuler(new T.Euler(-tilt,yaw,0,'YXZ'));g.rotateY(near*square);
 }
 /** How much of a stack hangs under the hands. */
 private below(k:LooseKind,count:number){return GRIP[k]+stackHeight(k,count-1);}
 private syncJoints(){
  const a=cageLook(this.park,this.actionU),b=gateLook(this.park,this.actionU);
  this.cageParts.Gate_Front.rotation.y=rad(a.joints.Gate_Front);this.cageParts.Gate_Latch.rotation.z=rad(a.joints.Gate_Latch);
  this.gateParts.Arm.rotation.z=rad(b.joints.Arm);this.gateParts.Latch_Catch.rotation.z=rad(b.joints.Latch_Catch);this.gateParts.Pin_Hold.position.y=.83+b.joints.Pin_Hold;
  this.gateParts.Lamp_Red.visible=b.show.includes('Lamp_Red');this.gateParts.Lamp_Green.visible=b.show.includes('Lamp_Green');
 }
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
 /** `facing` is the way their work lies: they curve in and stop already turned to it. */
 private walk(a:Actor,target:PedestrianPoint,done:()=>void,allowCarry=false,facing:number|null=null){
  const from={x:a.root.position.x,z:a.root.position.z},route=pedestrianRoute(from,target,this.footSolids(a));if(!route){this.fail('Crew cannot reach that mark without crossing kit.');return;}
  const plan=planWalk(route,a.root.rotation.y,facing,allowCarry?STEPS.laden:STEPS.pace);if(plan.seconds<.02){done();return;}
  this.animate(plan.seconds,u=>{const p=plan.at(u*plan.seconds);a.root.position.set(p.x,0,p.z);a.root.rotation.y=p.yaw;if(allowCarry)this.heldPose(a,p.gone*9,p.moving);else this.freePose(a,p.gone*9,p.moving);this.focus.set(p.x,0,p.z);},()=>{if(allowCarry)this.heldPose(a);else this.freePose(a);done();});
 }
 private animate(seconds:number,draw:Tween['draw'],done:()=>void){this.tween={time:0,duration:Math.max(.08,seconds),draw,done};draw(0);}
 private trafficKitReady(){return !this.park.cage.open&&!toDo(this.park).length&&!Object.keys(this.park.jobs).length&&Object.values(whereIs(this.park)).every(loc=>loc.length===1&&loc[0]==='ground');}
 private finalHandoverReady(){const park=this.park;return this.trafficKitReady()&&CAR_IDS.every(id=>park.cars[id]?.stage==='gone'&&park.cars[id].bay===null)&&park.gate.state==='closed'&&park.gate.zone===null&&!park.queue.length&&!park.exits.length&&!this.guestHere.size;}
 private setPhase(p:Phase,note=''){
  if(p==='complete'){
   const gate=this.packageLeases.gate;if(!gate||!this.crewBoard.isComplete(CAR_PARK_TASKS.site)||!this.crewBoard.complete(gate,this.finalHandoverReady())||!this.crewBoard.allComplete){this.fail('The crew handover is not complete.');return;}
   delete this.packageLeases.gate;this.focus.set(0,0,1);this.completionRun.finish(this.onComplete);
  }
  this.phase=p;this.busy=false;this.note=note;this.actionU=0;this.syncKit();this.syncJoints();this.publish();
  if(p==='check')this.chat.at('cars',()=>this.phase==='check');else if(p==='enter')this.chat.at('gate',()=>this.phase==='enter'||this.phase==='park');else if(p==='complete')this.chat.at('empty');
 }
 private rollbackCrewOrder(){
  const active=this.activeCrewOrder;if(!active)return;this.activeCrewOrder=null;
  if(this.park.jobs[active.id])this.park=this.ok(cancel(this.park,active.id));
  this.crewBoard.cancelOperation(active.operation);
  if(active.created&&this.crewBoard.releaseUnstarted(active.work)){
   for(const slot of ['site','gate'] as const)if(this.packageLeases[slot]===active.work)delete this.packageLeases[slot];
  }
  this.placing=null;this.lifting=null;this.actionU=0;this.syncKit();this.syncJoints();
 }
 private fail(note:string){this.rollbackCrewOrder();this.lastCollision=note;this.note=note;this.busy=false;this.tween=null;this.stopSound();this.publish();}
 private audioLoop(id:string,volume=.28){this.stopSound();this.sound=this.audio.startYardLoop(id,{volume,fadeIn:.15});}
 private stopSound(){this.sound?.stop(.18);this.sound=null;}
 private crewOrder(order:Order,target:Target,done:()=>void){
  const refusal=sliceWhyOrder(this.park,order);if(refusal){this.note=refusal;this.publish();return;}
  const b=begin(this.park,order);if(b.refused||!b.id){this.note=b.refused??'Not ready.';this.publish();return;}
  const slot=order.crew as CarParkCrewSlot,person=CAR_PARK_CREW[slot];if(!person){this.note='No named crew for this operation.';this.publish();return;}
  const work=this.crewBoard.reserve(CAR_PARK_TASKS[slot],person.id);if(!work.lease){this.note=work.refusal;this.publish();return;}
  const op=this.crewBoard.reserveOperation(work.lease,b.id,carParkOperationKeys(order,this.park));if(!op.lease){if(work.created)this.crewBoard.releaseUnstarted(work.lease);this.note=op.refusal;this.publish();return;}
  const workLease=work.lease,operation=op.lease;this.packageLeases[slot]=workLease;this.activeCrewOrder={id:b.id,work:workLease,operation,created:work.created};
  // Local begin is pure; only install its returned state after the shared board
  // grants the named worker and real operation resources.
  this.park=b.park;this.busy=true;this.note=person.name+' moving to the task.';this.actionU=0;this.publish();
  const a=this.actor(order.crew),carry=!!this.park.hands[order.crew]?.length,id=b.id;
  const go=()=>{
   if(!this.crewBoard.arrive(operation)){this.fail('The crew assignment has ended.');return;}
   this.focus.set(target.x,0,target.z);this.note=order.do==='place'?'Setting out the kit.':order.do==='gate'?'Attendant working the barrier.':'Crew at the work position.';this.publish();
   const crouch=target.posture==='crouch'?1:target.posture==='stoop'?.6:.12;
   const h=V(target.hand[0],target.hand[1],target.hand[2]),stack=this.park.hands[order.crew]??[];
   let seconds=HAND_ON+target.seconds,step:(t:number)=>void=t=>{
    this.actionU=T.MathUtils.clamp((t-HAND_ON)/target.seconds,0,1);this.syncJoints();
    if(order.do==='gate'&&(order.step==='raise'||order.step==='lower')){this.gate.updateWorldMatrix(true,true);const arm=this.gateParts.Anchor_HandArm.getWorldPosition(V(0,0,0));if(arm.distanceTo(a.root.position.clone().add(V(0,1.1,0)))<.9)this.poseHand(a,arm,Math.max(.4,1-arm.y*.6));else this.freePose(a);}
    else this.poseHand(a,h,crouch);
   };
   if(order.do==='take'){
    const slot=this.park.cage.slots[order.slot-1],ids=slot.slice(-order.count),kind=this.park.kinds[ids[0]] as LooseKind;h.y=CAGE_SLOTS[order.slot-1][1]+GRIP[kind]+stackHeight(kind,slot.length-1);const carry=carryOf(this.below(kind,ids.length));
    a.root.updateWorldMatrix(true,false);const from=a.root.worldToLocal(h.clone());seconds=takeSeconds;step=t=>{
     this.actionU=t/seconds;const g=pickUp(t,from,carry);this.poseGrip(a,'take',.12*(1-Math.min(1,Math.max(0,t-TAKE.reach)/TAKE.lift)),g.x,g.y,g.z);
     if(g.held)this.lifting={ids,crew:order.crew,kind,tilt:g.tilt,square:T.MathUtils.smoothstep(t,TAKE.reach+TAKE.hold,TAKE.reach+TAKE.hold+TAKE.lift)};
    };
   }else if(order.do==='place'){
    const item=stack.at(-1)!,k=this.park.kinds[item] as LooseKind,rest=stack.length-1,carry=carryOf(this.below(k,rest+1)),after=rest?carryOf(this.below(k,rest)):carry,down=this.below(k,rest+1),clear=rest?this.below(k,rest)+ITEMS[k].y1-.03:0,stood=a.root.position.clone(),yaw=target.heading;
    this.placing={id:item,end:order.at,released:false,square:0,tilt:carry.tilt};seconds=putSeconds(rest>0);step=t=>{
     this.actionU=Math.min(1,t/(PUT.lower+PUT.let));const p=putDown(t,carry,AHEAD,down,clear,BACK,after);this.placing!.released=p.released;this.placing!.square=p.square;this.placing!.tilt=p.tilt;
     if(!rest&&t>PUT.lower+PUT.let)this.freePose(a);else this.poseGrip(a,'put',p.crouch,0,p.y,p.z);
     a.root.position.set(stood.x-Math.sin(yaw)*p.back,0,stood.z-Math.cos(yaw)*p.back);
    };
   }
   void this.audio.playYard(order.do==='gate'?'kit.chain_run':order.do==='cage'?'kit.barn_doors':'kit.barrier_1',{volume:.32});
   this.animate(seconds,u=>step(u*seconds),()=>{
    const result=finish(this.park,id);if(result.refused){this.fail(result.refused);return;}
    if(!this.crewBoard.finishOperation(operation)){this.fail('The physical work reservation has ended.');return;}
    this.park=result.park;this.activeCrewOrder=null;this.placing=null;this.lifting=null;this.actionU=0;this.syncKit();this.syncJoints();this.busy=false;
    if(slot==='site'&&this.trafficKitReady()){if(!this.crewBoard.complete(workLease,true)){this.fail('Traffic kit handover is not complete.');return;}delete this.packageLeases.site;}
    if(this.park.hands[order.crew]?.length)this.heldPose(a);else this.freePose(a);done();this.publish();
   });
  };
  // If a route cannot be made, release the reservation rather than leave a
  // ghost job. No already-visible worker is teleported around a solid.
  const solids=this.footSolids(a);if(!pedestrianRoute({x:a.root.position.x,z:a.root.position.z},target,solids)){this.fail('Crew route blocked. No kit or gate state changed.');return;}
  this.walk(a,target,go,carry,target.heading);
 }
 /** Kit is set down in front of whoever carries it, from the side they come to it: the shortest walk that needs the least turning, with room to step back. */
 private placeSpot(a:Actor,mark:Pose,spot:Target):Target|null{
  const from={x:a.root.position.x,z:a.root.position.z},straight=Math.atan2(mark.x-from.x,mark.z-from.z),solids=this.footSolids(a);let best:Target|null=null,cost=Infinity;
  for(let i=0;i<24;i++){
   const heading=turn(straight+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/12),x=mark.x-Math.sin(heading)*AHEAD,z=mark.z-Math.cos(heading)*AHEAD,room={x:x-Math.sin(heading)*BACK,z:z-Math.cos(heading)*BACK};
   if(!pedestrianClear(room,solids)||!pedestrianClear({x,z},solids))continue;
   const route=pedestrianRoute(from,{x,z},solids);if(!route)continue;
   const end=route[route.length-1],before=route[route.length-2]??from,last=Math.hypot(end.x-before.x,end.z-before.z),arrive=last>.05?Math.atan2(end.x-before.x,end.z-before.z):a.root.rotation.y;
   const c=pedestrianRouteLength(route)+Math.abs(turn(heading-arrive))*1.4+Math.max(0,.8-last)*Math.abs(turn(heading-arrive))+Math.abs(turn(arrive-a.root.rotation.y))*.15;
   if(c<cost){cost=c;best={...spot,x,z,heading};}
  }
  return best;
 }
 private chooseMark(m:Mark){
  const kind=m.kind;if(kind!=='cone'&&kind!=='bollard')return;const atPose={x:m.x,z:m.z,heading:0},p=crewAt(kind,'place',atPose);if(!p)return;
  const target=this.placeSpot(this.site.actors[0],atPose,p);if(!target){this.note='No clear ground to set that down.';this.publish();return;}
  this.crewOrder({do:'place',at:atPose,crew:'site'},target,()=>{this.note=m.id+' placed.';});
 }
 private gateOrder(step:'release'|'raise'|'lower'|'latch',next:Phase){
  const target=crewAt('gate',step==='release'||step==='latch'?'catch':'arm',GATE_POSE)!;
  this.crewOrder({do:'gate',step,crew:'gate'},target,()=>this.setPhase(next));
 }
 private applyCar(id:string,p:CarStep){const v=this.cars.get(id)!;v.pose={x:p.x,z:p.z,heading:p.heading};v.driven=p.driven;v.steer=p.steer;v.root.position.set(p.x,0,p.z);v.root.rotation.y=p.heading;const w=wheelsOf(v.kind,p);for(const [n,d] of Object.entries(w)){const o=v.root.getObjectByName(n);if(o){if(n.startsWith('Steer'))o.rotation.y=rad(d);else o.rotation.x=rad(d);}}}
 private carPath(id:string,path:CarStep[],done:()=>void){
  const v=this.cars.get(id)!,base=v.driven,zero=path[0].driven,ps=path.map(p=>({...p,driven:base+p.driven-zero})),dist=[0];for(let i=1;i<ps.length;i++)dist.push(dist[i-1]+Math.hypot(ps[i].x-ps[i-1].x,ps[i].z-ps[i-1].z));const total=dist.at(-1)!;
  this.activeMotion=id;this.audioLoop('machine.diesel_pull',.24);
  this.animate(Math.max(.2,total/3.2),u=>{let i=1;while(i<dist.length-1&&dist[i]<u*total)i++;const a=ps[i-1],b=ps[i],k=(u*total-dist[i-1])/(dist[i]-dist[i-1]||1),p:CarStep={x:lerp(a.x,b.x,k),z:lerp(a.z,b.z,k),heading:turn(a.heading+turn(b.heading-a.heading)*k),steer:lerp(a.steer,b.steer,k),driven:lerp(a.driven,b.driven,k),reverse:b.reverse};
   const hit=collisionAt(v.kind,p,this.allCarSolids(id));if(hit){this.fail('Vehicle stopped for '+hit.id+'.');return;}
   this.applyCar(id,p);this.focus.set(p.x,0,p.z);
  },()=>{if(!this.activeMotion)return;this.applyCar(id,ps.at(-1)!);this.activeMotion=null;this.stopSound();done();});
 }
 private preflight(id:string,path:CarStep[]){const hit=routeCollision(this.cars.get(id)!.kind,path,this.allCarSolids(id));if(hit){this.fail('Vehicle route blocked by '+hit.id+'.');return false;}return true;}
 private carMove(id:string,m:CarMove,guests?:readonly string[]){
  const refusal=sliceWhyMove(this.park,id,m,guests);if(refusal){this.fail(refusal);return false;}const a=moveCar(this.park,id,m,guests);if(a.refused){this.fail(a.refused);return false;}this.park=a.park;this.syncJoints();return true;
 }
 private arrive(){
  if(toDo(this.park).length||this.park.cage.open||!this.crewBoard.isComplete(CAR_PARK_TASKS.site)){this.note='Set every mark and close the cage before calling cars.';this.publish();return;}
  for(const id of CAR_IDS)this.park=this.ok(carArrives(this.park,id,CAR_KIND[id],[...CAR_GUESTS[id]]));
  this.setPhase('arrival','Cars approaching the closed barrier.');this.busy=true;this.current=CAR_IDS[0];
  const paths=CAR_IDS.map(id=>{const v=this.cars.get(id)!,p=waitingAt(this.park,this.park.cars[id])!,start={...p,z:p.z+8};v.root.visible=true;this.applyCar(id,{...start,driven:0,steer:0,reverse:false});return {id,start,p};});
  this.audioLoop('machine.diesel_pull',.22);this.animate(3.3,u=>{for(const c of paths){const v=this.cars.get(c.id)!,p={x:c.p.x,z:lerp(c.start.z,c.p.z,u),heading:c.p.heading,steer:0,driven:8*u,reverse:false};const hit=collisionAt(v.kind,p,this.allCarSolids(c.id));if(hit){this.fail('Arrival stopped for '+hit.id+'.');return;}this.applyCar(c.id,p);}this.focus.set(0,0,6);},()=>{this.stopSound();this.setPhase('check');});
 }
 private check(){
  const v=this.cars.get(this.current)!,target=crewAt('car','window',v.pose)!;
  this.crewOrder({do:'check',car:this.current,crew:'gate'},target,()=>this.setPhase('release-in','Assigned bay '+this.park.cars[this.current].bay+'.'));
 }
 private enter(){
  const id=this.current,v=this.cars.get(id)!,p=ingress(v.pose);if(!this.preflight(id,p)||!this.carMove(id,'enter'))return;
  this.busy=true;this.note='Vehicle under the raised arm. Keep it open.';this.publish();
  this.carPath(id,p,()=>{if(!this.carMove(id,'clear'))return;const next=this.park.queue[0];if(next){const waiting=waitingAt(this.park,this.park.cars[next])!,nv=this.cars.get(next)!,path=straight(nv.pose,waiting);if(!this.preflight(next,path))return;this.carPath(next,path,()=>this.setPhase('lower-in','First vehicle clear; next car waiting at the stop line.'));}else this.setPhase('lower-in','Vehicle clear.');});
 }
 private parkCar(){
  const id=this.current,v=this.cars.get(id)!,bay=this.park.bays[this.park.cars[id].bay!],p=parkApproach(v.kind,bay.pose);
  if(!this.preflight(id,p)||!this.carMove(id,'park'))return;this.busy=true;this.note='Car manoeuvring into '+bay.id+'.';this.publish();this.carPath(id,p,()=>{if(this.carMove(id,'parked'))this.setPhase('get-out');});
 }
 private guestActor(id:string){return this.visitors.actors[CAR_IDS.indexOf(id as typeof CAR_IDS[number])];}
 private guestDoor(id:string){return guestDoorPose(this.cars.get(id)!.pose);}
 private walkGuestOut(){
  const id=this.current,v=this.cars.get(id)!,a=this.guestActor(id),p=this.guestDoor(id),home=GUEST_HOME[CAR_IDS.indexOf(id as typeof CAR_IDS[number])];
  // Car art has no movable doors: visitor appears outside the correct door
  // while the vehicle is stationary, never inside a moving vehicle.
  if(!this.carMove(id,'get-out'))return;this.guestHere.add(CAR_GUESTS[id as keyof typeof CAR_GUESTS][0]);a.root.position.set(p.x,0,p.z);a.root.rotation.y=p.heading;a.root.visible=true;this.busy=true;this.note='Visitor walking to the pedestrian waiting area.';this.publish();
  this.walk(a,home,()=>{const next=this.park.queue[0];if(next){this.current=next;this.setPhase('check');}else{this.current=DEPARTURE_ORDER[0];this.setPhase('return-guests','Both cars parked. Clear the outer bay first for safe visitor access.');}});
 }
 private returnGuest(){
  const id=this.current,a=this.guestActor(id),p=this.guestDoor(id);if(!a.root.visible){this.fail('The visitor is not present.');return;}this.busy=true;this.note='Bring the visitor back to their car.';this.publish();
  this.walk(a,p,()=>{const g=CAR_GUESTS[id as keyof typeof CAR_GUESTS][0];if(!this.guestHere.has(g)||!this.carMove(id,'get-in',[g]))return;this.guestHere.delete(g);a.root.visible=false;this.setPhase('leave');});
 }
 private leaveCar(){
  const id=this.current,v=this.cars.get(id)!,bay=this.park.bays[this.park.cars[id].bay!],p=leaveAndReturn(v.kind,bay.pose);
  if(!this.preflight(id,p)||!this.carMove(id,'leave'))return;this.busy=true;this.note='Car reversing out, then following the return road.';this.publish();this.carPath(id,p,()=>{if(this.carMove(id,'reach-exit'))this.setPhase('release-out','Vehicle is waiting at the exit stop line.');});
 }
 private exitCar(){
  const id=this.current,v=this.cars.get(id)!,p=departure(v.kind);if(!this.preflight(id,p)||!this.carMove(id,'exit'))return;this.busy=true;this.note='Car leaving through the raised barrier.';this.publish();
  this.carPath(id,p,()=>{if(this.carMove(id,'gone')){v.root.visible=false;this.setPhase('lower-out','Vehicle clear of the precinct.');}});
 }
 private actions():Btn[]{
  if(this.busy)return [];
  const todo=toDo(this.park),hand=this.park.hands.site??[];
  if(this.phase==='setup'){
   if(!this.park.cage.open&&todo.length)return [{id:'open-cage',label:'Open traffic kit cage'}];
   if(hand.length)return todo.filter(m=>m.kind===this.park.kinds[hand[0]]).map(m=>({id:'place:'+m.id,label:'Place '+m.kind+' '+m.id}));
   if(todo.some(m=>m.kind==='cone'))return [{id:'take-cones',label:'Collect 4 cones'}];
   if(todo.some(m=>m.kind==='bollard'))return [{id:'take-bollard',label:'Collect bollard'}];
   if(this.park.cage.open)return [{id:'close-cage',label:'Close stock cage'}];
   return [{id:'arrive',label:'Call two cars'}];
  }
  const map:Partial<Record<Phase,Btn>>={check:{id:'check',label:'Check next driver'},'release-in':{id:'release-in',label:'Release barrier catch'},'raise-in':{id:'raise-in',label:'Raise entry barrier'},enter:{id:'enter',label:'Wave car through'},'lower-in':{id:'lower-in',label:'Lower barrier'},'latch-in':{id:'latch-in',label:'Secure barrier'},park:{id:'park',label:'Guide car into bay '+(this.park.cars[this.current]?.bay??'')},'get-out':{id:'get-out',label:'Direct visitor to waiting area'},'return-guests':{id:'return-guests',label:'Recall visitor for bay '+(this.park.cars[this.current]?.bay??'')},leave:{id:'leave',label:'Guide car out of bay'},'release-out':{id:'release-out',label:'Release exit catch'},'raise-out':{id:'raise-out',label:'Raise exit barrier'},exit:{id:'exit-car',label:'Wave car out'},'lower-out':{id:'lower-out',label:'Lower exit barrier'},'latch-out':{id:'latch-out',label:'Secure exit barrier'},complete:{id:'complete',label:'Back to Workshop'}};
  return map[this.phase]?[map[this.phase]!]:[];
 }
 private act(id:string){
  if(this.busy||!this.actions().some(b=>b.id===id))return;
  this.lastCollision='';
  if(id.startsWith('place:')){const m=MARKS.find(q=>q.id===id.slice(6));if(m)this.chooseMark(m);return;}
  switch(id){
   case 'open-cage':case 'close-cage':this.crewOrder({do:'cage',on:id==='open-cage',crew:'site'},crewAt('cage','latch',CAGE_POSE)!,()=>{});break;
   case 'take-cones':case 'take-bollard':{const slot=id==='take-cones'?3:4;this.crewOrder({do:'take',from:'cage',slot,count:slot===3?4:1,crew:'site'},crewAt('cage','slot'+slot,CAGE_POSE)!,()=>{});break;}
   case 'arrive':this.arrive();break;case 'check':this.check();break;
   case 'release-in':this.gateOrder('release','raise-in');break;case 'raise-in':this.gateOrder('raise','enter');break;case 'enter':this.enter();break;case 'lower-in':this.gateOrder('lower','latch-in');break;case 'latch-in':this.gateOrder('latch','park');break;
   case 'park':this.parkCar();break;case 'get-out':this.walkGuestOut();break;case 'return-guests':this.returnGuest();break;case 'leave':this.leaveCar();break;
   case 'release-out':this.gateOrder('release','raise-out');break;case 'raise-out':this.gateOrder('raise','exit');break;case 'exit-car':this.exitCar();break;case 'lower-out':this.gateOrder('lower','latch-out');break;
   case 'latch-out':{const next=DEPARTURE_ORDER.find(id=>this.park.cars[id]?.stage==='empty');this.gateOrder('latch',next?'return-guests':'complete');if(next)this.current=next;break;}
   case 'complete':this.exit();break;
  }
 }
 private cycle(){const views:Look[]=['follow','yard','top'];this.view=views[(views.indexOf(this.view)+1)%views.length];this.publish();}
 private bind(){
  const {signal}=this.abort;
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLElement>('[data-cp],[data-cp-action]');if(b?.dataset.cp==='exit')this.exit();else if(b?.dataset.cp==='view')this.cycle();else if(b?.dataset.cpAction)this.act(b.dataset.cpAction);},{signal});
  this.renderer.domElement.addEventListener('pointerup',e=>{if(this.busy||this.phase!=='setup')return;const r=this.renderer.domElement.getBoundingClientRect();this.pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);this.ray.setFromCamera(this.pointer,this.camera);const hit=this.ray.intersectObjects([...this.markerMeshes.values()],false)[0];if(hit)this.act('place:'+hit.object.name);},{signal});
  window.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();this.exit();}else if(e.key.toLowerCase()==='v'){e.preventDefault();this.cycle();}},{signal});
 }
 private resize(){const v=this.q('.cp-scene'),w=v.clientWidth,h=v.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;
  // A phone on its side has its words along the top, so the picture sits a little lower.
  if(w>h&&h<=520)this.camera.setViewOffset(w,h,0,Math.round(-h*.07),w,h);else this.camera.clearViewOffset();
  this.camera.updateProjectionMatrix();}
 private publish(){
  const p=this.park,cars=Object.values(p.cars),placed=MARKS.length-toDo(p).length,parked=cars.filter(c=>c.stage==='parked'||c.stage==='empty').length,gone=cars.filter(c=>c.stage==='gone').length;
  const titles:Record<Phase,string>={setup:'Set the entrance cones and bollard on their marked positions.',arrival:'Vehicles approaching the entrance.',check:'Check the first car and assign its bay.','release-in':'Release the barrier catch.','raise-in':'Raise the barrier only when all kit is ready.',enter:'Wave one checked car through.','lower-in':'Car clear. Lower the barrier.','latch-in':'Secure the entrance barrier.',park:'Guide the car into its assigned bay.','get-out':'Direct the visitor to the pedestrian waiting area.','return-guests':'Recall the correct visitor for the next departing car.',leave:'Guide the vehicle out through the return road.','release-out':'Release the exit barrier catch.','raise-out':'Raise the exit barrier.',exit:'Wave the departing car through.','lower-out':'Vehicle clear. Lower the arm.','latch-out':'Secure the barrier.',complete:'Shift complete. Two cars arrived, parked and left.'};
  setText(this.q('.cp-step'),titles[this.phase]);setText(this.q('.cp-count'),placed+'/5 kit · '+p.queue.length+' waiting · '+parked+'/2 parked · '+gone+'/2 departed');setText(this.q('.cp-note'),this.note);this.q('.cp-note').hidden=!this.note;setText(this.q('[data-cp=view]'),this.view.toUpperCase()+' VIEW');
  const board=this.crewBoard.snapshot(),labels={open:'Standby',assigned:'En route','on-site':'Working',complete:'Done',scheduled:'Scheduled',missed:'Missed'};
  for(const slot of ['site','gate'] as const){const task=board.tasks.find(t=>t.id===CAR_PARK_TASKS[slot])!,el=this.q<HTMLElement>('[data-cp-crew='+slot+']');const text=task.person+' · '+(slot==='site'?'Site kit':'Security')+' · '+labels[task.status];if(el.textContent!==text)el.textContent=text;el.dataset.status=task.status;}
  Object.assign(this.root.dataset,{boardOwner:board.owner.runId,boardEvent:board.owner.eventId,siteTask:board.tasks[0].status,securityTask:board.tasks[1].status,boardClaims:JSON.stringify(board.claims),boardOperations:String(board.operations),crewBoard:JSON.stringify(board.tasks)});
  const list=this.actions(),sig=JSON.stringify(list);if(sig!==this.actionSignature){this.actionSignature=sig;const panel=this.q('.cp-actions');panel.replaceChildren(...list.map(b=>{const el=document.createElement('button');el.type='button';el.dataset.cpAction=b.id;el.textContent=b.label;return el;}));}
  const positions=Object.fromEntries([...this.cars.entries()].filter(([,v])=>v.root.visible).map(([id,v])=>[id,{...v.pose,driven:v.driven}]));
  Object.assign(this.root.dataset,{phase:this.phase,busy:String(this.busy),placed:String(placed),stock:String(Object.keys(p.kinds).length),gateState:p.gate.state,gateAngle:String(gateLook(p,this.actionU).joints.Arm),gateZone:p.gate.zone??'',queue:String(p.queue.length),parked:String(parked),gone:String(gone),activeCar:this.current,activeMotion:this.activeMotion??'',ledger:JSON.stringify(cars.map(c=>({id:c.id,stage:c.stage,bay:c.bay,guests:c.guests}))),kitLedger:JSON.stringify(whereIs(p)),carPositions:JSON.stringify(positions),guests:JSON.stringify([...this.guestHere]),view:this.view,lastCollision:this.lastCollision,tweenProgress:String(this.tween?this.tween.time/this.tween.duration:0)});
 }
 update(dt:number,_raw=dt){
  if(this.dead)return;const d=Math.min(.05,dt);this.time+=d;
  if(this.tween){const t=this.tween;t.time+=d;const u=Math.min(1,t.time/t.duration);t.draw(u);if(this.tween===t&&u>=1){this.tween=null;t.done();}}
  for(const p of this.poses.values())p.update(d);this.syncKit();this.syncJoints();this.crew.update(d,this.camera,this.renderer.domElement.height);
  const target=this.view==='yard'?V(-1,0,-9):this.focus.clone(),portrait=this.camera.aspect<.85,top=this.view==='top',close=this.view==='follow'&&!['arrival','enter','park','leave','exit','complete'].includes(this.phase);
  if(close)target.y=.5;
  const y=this.view==='yard'?(portrait?38:30):top?18:close?(portrait?4.8:4.4):portrait?9.5:8.5;
  const eye=top?target.clone().add(V(0,y,.01)):target.clone().add(V(close?(portrait?4.2:4.8):(portrait?6.8:9.5),y,close?(portrait?7.1:5.5):(portrait?12:11)));
  this.cameraEye.lerp(eye,Math.min(1,d*4));this.camera.position.copy(this.cameraEye);this.camera.lookAt(target);this.camera.fov=this.view==='yard'?53:top?47:portrait?58:49;this.camera.updateProjectionMatrix();this.renderer.render(this.scene,this.camera);
  if(this.time-this.publishAt>.10){this.publishAt=this.time;this.publish();}
 }
 destroy(){if(this.dead)return;this.chat.destroy();this.rollbackCrewOrder();this.crewBoard.dispose();this.dead=true;this.tween=null;this.abort.abort();this.observer.disconnect();this.stopSound();this.crew.dispose();this.site.dispose();this.security.dispose();this.visitors.dispose();this.audio.setAmbience(null,{fade:.2});disposePlantTree(this.scene);this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();}
}

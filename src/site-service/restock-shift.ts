import * as T from 'three';
import {loadPlantArt,disposePlantTree} from '../plant/native-plant';
import {ManualForklift,type ForkView} from '../plant/manual-forklift';
import {ForkliftMotion,F25,POP_CARGO,type ForkInput,type Solid,type StillagePose,type Support} from '../plant/forklift-motion';
import {buildBarrierVenue,logisticsBarrierVenue} from '../barrier/barrier-venues';
import {dressSurface} from '../barrier/working-site-visuals';
import {woodland} from '../render/event-scenery';
import {insideGoodsIn,GOODS_IN_Z,RESTOCK_STORAGE,RESTOCK_BAR,barStoragePose} from './restock-plan';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {KIT_MODEL_URLS} from '../truss/kit-bench';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {RESTOCK_MODEL_URLS as ART} from './restock-assets';
import {addBox} from '../forklift/forklift-rigs';
import {thumbAxes} from '../forklift/drive-input';
import type {AudioEngine} from '../game/audio';
import {SupportCompletionRun} from './support-completions';
import {RestockHints,restockRearView} from './restock-advice';
import {RESTOCK_CREW,RESTOCK_SUPPLIER_TASK,createRestockCrewBoard,restockAsset,restockBarTask,restockForkTask,restockPalletId,restockMoveOrder,restockOperationKeys,restockStageKeys,restockBarKeys,restockPalletChecked,restockForkClear,restockStoredPose,restockHandoverReady,type RestockCrewSlot} from './restock-crew-board';
import type {OperationLease,PhysicalManagerBoard,PhysicalOwner,WorkLease} from '../living-festival/physical-manager';
import {newRoom,deliver,begin,pickUp,finish,cancel,tally,drive,type Stockroom,type Order,type Result} from './restock';
import {STORES,GOODS} from './restock-data';
import './restock-shift.css';
type Phase='arrival'|'opening'|'ready'|'stage'|'pickup'|'carry'|'clear'|'store'|'closing'|'depart'|'complete';
type Tween={time:number;duration:number;draw:(u:number)=>void;done:()=>void};
const lerp=T.MathUtils.lerp;
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const TRUCK_Z=-10,LIFT_Z=TRUCK_Z+9.095,DECK_Y=1.179,LOW_LIFT=.139;
const BAY_Z=GOODS_IN_Z;
type RestockView=ForkView|'rear';
const COLD_WATCH={x:4.15,z:-.7};
const SLOTS=['Slot_Pallet_11','Slot_Pallet_12','Slot_Pallet_09','Slot_Pallet_10'];
const STORED=RESTOCK_STORAGE;
const idleInput:ForkInput={throttle:0,steer:0,lift:0};
const poses=(i:number)=>{const slot=STORES.truck.slots.find(s=>s.id===SLOTS[i])!;return {x:-slot.at[0],y:slot.at[1],z:TRUCK_Z-slot.at[2],yaw:Math.PI*1.5};};
export const RESTOCK_GOAL=4;
/** Real native F25 drives the same shared movement, lift, tilt and side-shift
 * as Pit Team. The stock ledger changes only when the corresponding contact
 * succeeds. All task scripting is game-only; not plant operating guidance. */
export class RestockShift{
 readonly root:HTMLElement;
 private readonly scene=new T.Scene();
 private readonly camera=new T.PerspectiveCamera(48,1,.08,120);
 private readonly renderer:T.WebGLRenderer;
 private readonly observer:ResizeObserver;
 private readonly abort=new AbortController();
 private readonly motion=new ForkliftMotion(0,4,Math.PI,POP_CARGO);
 private readonly keys=new Set<string>();
 private readonly held=new Map<number,string>();
 private readonly crew=makeMojoCrew('crew',2);
 private readonly pallets:T.Group[]=[];
 private readonly solids:Solid[]=[];
 private readonly truckDoors:T.Object3D[];
 private readonly lift:T.Object3D;
 private readonly hinge:T.Object3D;
 private readonly curtain:T.Object3D;
 private readonly wheels:T.Object3D[]=[];
 private wheelRoll=0;
 private room:Stockroom;
 private phase:Phase='arrival';
 private stageIndex=0;
 private cargo:StillagePose|null=null;
 private job='';
 private liftY=DECK_Y;
 private truckOffset=12;
 private tween:Tween|null=null;
 private view:RestockView='chase';
 private carryView=0;
 private note='';
 private time=0;
 private readonly hints=new RestockHints();
 private lastPublish=0;
 private thumb={id:-1,x:0,y:0,steer:0,throttle:0};
 private creep=false;
 private dead=false;
 private loop:ReturnType<AudioEngine['startYardLoop']>|null=null;
 private completionRun=new SupportCompletionRun();
 private readonly crewBoard:PhysicalManagerBoard;
 private workLeases=new Map<string,WorkLease>();
 private orderLeases=new Map<string,OperationLease>();
 private failed=false;
 private constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,private fork:ManualForklift,private truck:T.Group,pop:T.Group,private jack:T.Group,private bar:T.Group,private container:T.Group,private onComplete:()=>void,owner:PhysicalOwner){
  this.root=document.createElement('section');this.root.className='bc-shift restock-shift';
  this.root.innerHTML='<div class="rs-scene"></div><header class="rs-head"><button type="button" data-rs="exit">‹ Workshop</button><div><small>SITE CREW · RESTOCK</small><h2>Fizzy Pop Run</h2></div><button type="button" data-rs="view" aria-label="Cycle camera">VIEW</button></header><div class="rs-status"><p class="rs-step"></p><p class="rs-stock" aria-live="polite"></p><p class="rs-note"></p><p class="rs-crew-board" aria-label="Named crew task board"><span data-rs-crew="cold"></span><span data-rs-crew="fork"></span><span data-rs-crew="bar"></span></p></div><div class="rs-panel"><button type="button" data-rs="action"></button><div class="rs-controls" hidden><div class="rs-stick" role="group" aria-label="Drive and steer. Drag or WASD."><i>▲</i><i>▼</i><i>◀</i><i>▶</i><b></b></div><div class="rs-mid"><p class="rs-gauge"></p><button type="button" data-rs="creep" aria-pressed="false">CREEP E</button><button type="button" data-rs="horn">HORN H</button></div><div class="rs-levers">'+[['tilt-back','◀','TILT T'],['tilt-forward','▶','TILT G'],['shift-left','←','SHIFT Z'],['shift-right','→','SHIFT C'],['up','▲','LIFT R'],['down','▼','LOWER F']].map(([act,txt,label])=>'<button type="button" data-rs-hold="'+act+'" aria-label="'+label+'">'+txt+'<small>'+label+'</small></button>').join('')+'</div></div></div>';
  this.truckDoors=['Door-1','Door1'].map(n=>this.require(truck,n));this.lift=this.require(truck,'TailLift');this.hinge=this.require(truck,'LiftHinge');this.curtain=this.require(truck,'Strip_Curtain');truck.traverse(o=>{if(o.name.startsWith('Wheel_'))this.wheels.push(o);});
  this.room=newRoom({stores:{truck:{kind:'truck',doors:'driving',away:true}},bays:STORED.map((_,i)=>'bar-'+(i+1)),bars:{bar:{room:{pop:RESTOCK_GOAL*GOODS.pop.max}}}});
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.35;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;
  this.renderer.domElement.setAttribute('aria-label','3D backstage delivery road and bar restock');
  this.q('.rs-scene').append(this.renderer.domElement);this.scene.background=new T.Color(0xacc5da);this.scene.fog=new T.Fog(0xacc5da,55,110);
  const hemi=new T.HemisphereLight(0xe7f0ff,0x85826c,2.3),sun=new T.DirectionalLight(0xffebc3,2.7);sun.position.set(-20,28,16);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-25,right:25,top:25,bottom:-25,near:.5,far:65});sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.03;this.scene.add(hemi,sun,sun.target);
  this.scene.add(this.truck,this.fork.root,this.bar,this.container,this.jack);
  this.truck.rotation.y=Math.PI;this.truck.position.z=TRUCK_Z-this.truckOffset;
  this.hinge.rotation.x=Math.PI*.49;
  this.bar.position.set(RESTOCK_BAR.x,0,RESTOCK_BAR.z);this.bar.rotation.y=Math.PI/2;
  this.container.position.set(7,0,8);this.container.rotation.y=-Math.PI/2;
  this.jack.visible=false;
  for(let i=0;i<RESTOCK_GOAL;i++){
   this.room=this.ok(deliver(this.room,'pop-'+(i+1),'pop',{in:'slot',store:'truck',slot:SLOTS[i]}));
   const g=pop.clone(true);this.pallets.push(g);this.truck.add(g);const s=STORES.truck.slots.find(s=>s.id===SLOTS[i])!;g.position.set(s.at[0],s.at[1],s.at[2]);g.rotation.y=Math.PI/2;
  }
  this.crewBoard=createRestockCrewBoard(owner,this.room,RESTOCK_GOAL);
  for(const a of this.crew.actors){this.scene.add(a.root);a.pose(0,false,0,0);}
  this.crew.actors[0].root.position.set(COLD_WATCH.x,0,COLD_WATCH.z);this.crew.actors[0].root.rotation.y=-Math.PI/2;
  this.crew.actors[1].root.position.set(-2.5,0,8);this.crew.actors[1].root.rotation.y=Math.PI/2;
  this.scene.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});
  this.makeYard();this.fork.sync(this.motion.pose);
  host.append(this.root);this.bind();this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.q('.rs-scene'));this.resize();
  audio.setMusicCue('loading');audio.setAmbience('venue.loading_bay',{fade:.4});
  void audio.preloadYard(['machine.ignition','machine.diesel_idle','machine.diesel_pull','machine.reverse_beep','machine.mast_up','machine.tail_lift','machine.lift_stop','machine.forks_in','machine.forks_out','kit.barn_doors','kit.pallet_jack','machine.artic_idle','machine.artic_pull','machine.engine_stop']);
  this.publish();
 }
 static async create(host:HTMLElement,audio:AudioEngine,exit:()=>void,onComplete:()=>void=()=>{},owner:PhysicalOwner={eventId:'workshop:fizzy-pop-run',runId:globalThis.crypto?.randomUUID?.()??'restock-'+Date.now()+'-'+Math.random()}){
  const [fork,truck,pop,jack,bar,container]=await Promise.all([ManualForklift.create(audio,POP_CARGO.tineAt),loadPlantArt(ART.truck),loadPlantArt(ART.pop),loadPlantArt(KIT_MODEL_URLS['site-pallet-truck']),loadPlantArt(FESTIVAL_MODEL_URLS['festival-bar-trailer']),loadPlantArt(ART.container)]);
  return new RestockShift(host,audio,exit,fork,truck,pop,jack,bar,container,onComplete,owner);
 }
 private require(root:T.Object3D,n:string){const o=root.getObjectByName(n);if(!o)throw new Error('Approved restock part missing: '+n);return o;}
 private q<E extends HTMLElement=HTMLElement>(s:string){return this.root.querySelector<E>(s)!;}
 private ok(res:Result){if(res.refused)throw new Error('Restock stock ledger: '+res.refused);return res.room;}
 /** Thin adapter to the same shared physical board used by Car Park. The
  * Stockroom reducer remains authoritative and F25 input remains manual. */
 private failManagement(note:string):false{
  this.failed=true;this.tween=null;this.keys.clear();this.held.clear();this.thumb.id=-1;this.thumb.steer=this.thumb.throttle=0;this.stopLoop();this.fork.stop(false);
  // No checkpoint/resume in this shift. On a structural refusal don't invent a
  // dropped pallet, shut door or completed task to recover. Exit and restart.
  this.crewBoard.dispose();this.workLeases.clear();this.orderLeases.clear();this.note=note+' · Return to Workshop to restart.';this.publish();return false;
 }
 private reserveOperation(taskId:string,slot:RestockCrewSlot,localId:string,keys:readonly string[]):OperationLease|null{
  const work=this.crewBoard.reserve(taskId,RESTOCK_CREW[slot].id);if(!work.lease){this.failManagement(work.refusal);return null;}
  const operation=this.crewBoard.reserveOperation(work.lease,localId,keys);if(!operation.lease){if(work.created)this.crewBoard.releaseUnstarted(work.lease);this.failManagement(operation.refusal);return null;}
  this.workLeases.set(taskId,work.lease);return operation.lease;
 }
 private arriveOperation(op:OperationLease){return this.crewBoard.arrive(op)||this.failManagement('The physical crew assignment has ended.');}
 private finishOperation(op:OperationLease){return this.crewBoard.finishOperation(op)||this.failManagement('The physical work reservation has ended.');}
 private finishPackage(taskId:string,proof:boolean){const lease=this.workLeases.get(taskId);if(!lease||!this.crewBoard.complete(lease,proof))return this.failManagement('The physical handover is not complete.');this.workLeases.delete(taskId);return true;}
 private order(o:Order,taskId:string,slot:RestockCrewSlot):string|null{
  const r=begin(this.room,o);if(r.refused||!r.id){this.failManagement(r.refused??'No stock job.');return null;}
  const op=this.reserveOperation(taskId,slot,r.id,restockOperationKeys(this.room,o));if(!op)return null;
  // Pure local begin only becomes the authoritative room after named claims.
  this.room=r.room;this.orderLeases.set(r.id,op);return r.id;
 }
 private arriveOrder(id:string){const op=this.orderLeases.get(id);if(!op)return this.failManagement('No crew assignment for this stock order.');return this.arriveOperation(op);}
 private finishOrder(id:string){
  const r=finish(this.room,id),op=this.orderLeases.get(id);if(r.refused||!op)return this.failManagement(r.refused??'No stock order reservation.');
  if(!this.finishOperation(op))return false;this.room=r.room;this.orderLeases.delete(id);return true;
 }
 private wrongDrop(id:string,at:StillagePose){
  const r=cancel(this.room,id,{x:at.x,z:at.z}),op=this.orderLeases.get(id);if(r.refused||!op||!this.crewBoard.cancelOperation(op))return this.failManagement(r.refused??'Cannot release the physical stock operation.');
  this.room=r.room;this.orderLeases.delete(id);return true;
 }

 private mark(x:number,z:number,w:number,d:number,color:string){for(const [a,b,c,e] of [[0,-d/2,w,.07],[0,d/2,w,.07],[-w/2,0,.07,d],[w/2,0,.07,d]])addBox(this.scene,[c,.01,e],[x+a,.014,z+b],color);}
 private label(text:string,x:number,z:number,w:number,color='#fff2c1'){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const c=canvas.getContext('2d')!;c.font='800 65px system-ui';c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(text,256,64,494);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(w,w*.25),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(x,.024,z);this.scene.add(m);
 }
 private makeYard(){
  const terrain=addBox(this.scene,[65,.1,90],[0,-.062,-10],'#77876a');dressSurface(terrain,'grass',13,18);(terrain.material as T.MeshStandardMaterial).color.set('#95ac7c');
  const yard=addBox(this.scene,[25,.012,65],[0,-.004,-7.5],'#a7a8a0');dressSurface(yard,'track',5,13);(yard.material as T.MeshStandardMaterial).color.set('#b7bab3');
  const road=addBox(this.scene,[4.8,.012,85],[0,.004,-9],'#67747b');dressSurface(road,'track',1,17);(road.material as T.MeshStandardMaterial).color.set('#697783');
  const apron=addBox(this.scene,[14,.018,12],[0,.006,9],'#a9b2b0');dressSurface(apron,'track',3,3);(apron.material as T.MeshStandardMaterial).color.set('#969e9d');
  // Existing shared event architecture and foliage, entirely outside the
  // collision-bounded exercise. Real inventory truck, bar and plant stay intact.
  const base=logisticsBarrierVenue('arena-dolly');
  for(const [x,yaw] of [[-5.8,Math.PI/2],[5.8,-Math.PI/2]] as const){
   const g=buildBarrierVenue({...base,id:'restock-service-'+x,profile:'service',name:'Backstage service yard',accent:'#497489'},'logistics');g.rotation.y=yaw;g.position.set(x,0,-5);this.scene.add(g);
  }
  const trees=woodland(28,70,91,[0,0,-42],true);trees.group.position.z=-7;this.scene.add(trees.group);
  for(const x of [-2.1,2.1])for(let z=-38;z<18;z+=3)addBox(this.scene,[.08,.012,1.5],[x,.011,z],'#e7dfbd');
  this.mark(0,BAY_Z,2.3,2.3,'#ffd454');this.label('BAR GOODS IN',0,6.25,3.4);
  this.label('5 MPH',0,1.6,2);this.label('COLD DELIVERY',0,-4,3);
  this.mark(-4.75,8.8,3.2,3.2,'#96d8b2');this.label('STOCK 1 – 4',-4.75,6.75,3.2);
  this.mark(0,LIFT_Z,2.4,1.5,'#ffd454');
  this.mark(0,14,2.6,3,'#b9dcf5');this.label('FORKLIFT BAY',0,15.8,3.3);
  // Fixed objects and course limits are the actual occupied space, not
  // decorative boxes. The four wrapped pallets become solids in the bar store.
  this.solids.push({id:'bar trailer',...RESTOCK_BAR,y1:3.2},{id:'cold store',x:7,z:8,hx:3.094,hz:1.226,y1:2.7},{id:'west yard edge',x:-13,z:-5,hx:.3,hz:30},{id:'east yard edge',x:13,z:-5,hx:.3,hz:30},{id:'south yard edge',x:0,z:19,hx:13,hz:.3});
 }
 private get activePallet(){return this.pallets[this.stageIndex];}
 private setCargo(s:StillagePose){this.cargo=s;if(!this.activePallet)return;const g=this.activePallet;if(g.parent!==this.scene)this.scene.attach(g);g.position.set(s.x,s.y,s.z);g.rotation.set(s.pitch??0,s.yaw,0);}
 private setLift(y:number){this.liftY=y;this.lift.position.y=y-DECK_Y;}
 private doors(u:number){this.truckDoors[0].rotation.y=u*4.5;this.truckDoors[1].rotation.y=-u*4.5;this.curtain.scale.y=1-u*.88;this.curtain.position.y=3.52*u*.88;}
 private moveTruck(offset:number){const next=TRUCK_Z-offset;this.wheelRoll+=(this.truck.position.z-next)/.49;this.truck.position.z=next;this.truckOffset=offset;for(const w of this.wheels)w.rotation.x=this.wheelRoll;}
 private animate(seconds:number,draw:Tween['draw'],done:()=>void){this.tween={time:0,duration:seconds,draw,done};draw(0);}
 private soundLoop(id:string,volume=.55){this.loop?.stop(.1);this.loop=this.audio.startYardLoop(id,{volume,fadeIn:.1});}
 private stopLoop(){this.loop?.stop(.15);this.loop=null;}
 /** `keep` carries held levers over, so LIFT goes on lifting as the weight comes on. */
 private phaseTo(p:Phase,note='',keep=false){
  if(p==='complete'){
   const transferred=Array.from({length:RESTOCK_GOAL},(_,i)=>restockPalletId(i)).every(id=>this.crewBoard.isComplete(restockForkTask(id))&&this.crewBoard.isComplete(restockBarTask(id)));
   if(!transferred||!this.finishPackage(RESTOCK_SUPPLIER_TASK,restockHandoverReady(this.room,this.stageIndex,RESTOCK_GOAL,this.motion.carrying))||!this.crewBoard.allComplete){if(!this.failed)this.failManagement('The crew handover is not complete.');return;}
   this.completionRun.finish(this.onComplete);
  }
  this.phase=p;this.note=note;this.hints.clear();if(!keep){this.keys.clear();this.held.clear();this.thumb.id=-1;this.thumb.steer=this.thumb.throttle=0;}this.publish();
 }
 private action(){
  if(this.tween||this.failed)return;
  if(this.phase==='arrival'){
   const arrival=this.reserveOperation(RESTOCK_SUPPLIER_TASK,'cold','supplier-arrival',[restockAsset('truck')]);if(!arrival)return;
   this.phaseTo('opening','Supplier arriving at cold-delivery bay.');this.soundLoop('machine.artic_pull',.65);
   this.animate(6,u=>{this.moveTruck(12*(1-u));},()=>{
    this.stopLoop();const parked=drive(this.room,'truck',false);if(parked.refused){this.failManagement(parked.refused);return;}
    if(!this.arriveOperation(arrival)||!this.finishOperation(arrival))return;this.room=parked.room;void this.audio.playYard('machine.air_brake',{volume:.7});
    const id=this.order({do:'doors',store:'truck',to:'loading',crew:'cold-driver'},RESTOCK_SUPPLIER_TASK,'cold');if(!id||!this.arriveOrder(id))return;
    this.soundLoop('machine.tail_lift');this.animate(1.5,u=>this.hinge.rotation.x=Math.PI*.49*(1-u),()=>{
     this.stopLoop();void this.audio.playYard('kit.barn_doors',{volume:.7});this.animate(2.2,u=>this.doors(u),()=>{if(this.finishOrder(id))this.phaseTo('ready');});
    });
   });
  }else if(this.phase==='ready'){
   // Validate the already-existing exact move in its untouched stock state.
   // The cold crew owns the pallet through staging/lowering; the local move
   // reservation is installed at physical handover to the manual F25 below.
   const check=begin(this.room,restockMoveOrder(this.stageIndex));if(check.refused){this.failManagement(check.refused);return;}
   const stage=this.reserveOperation(RESTOCK_SUPPLIER_TASK,'cold','stage-'+restockPalletId(this.stageIndex),restockStageKeys(this.stageIndex));if(!stage)return;
   if(this.liftY<DECK_Y-.01){this.phaseTo('stage','Raise the empty tail lift for the next pallet.');this.soundLoop('machine.tail_lift');this.animate(3.3,u=>this.setLift(lerp(LOW_LIFT,DECK_Y,u)),()=>{this.stopLoop();this.stage(stage);});}else this.stage(stage);
  }else if(this.phase==='complete')this.exit();
 }
 private stage(operation:OperationLease){
  this.phaseTo('stage','Crew is bringing the next wrapped pallet onto the tail lift.');
  const s=poses(this.stageIndex),p=this.crew.actors[0];this.setLift(DECK_Y);this.setCargo(s);  this.jack.visible=true;this.jack.rotation.y=0;this.jack.position.set(s.x,s.y,s.z-.54);p.root.position.set(s.x,s.y,s.z-1.2);p.root.rotation.y=0;
  if(!this.arriveOperation(operation))return;
  // The pallet jack and same stock model travel together, then turn square on
  // the actual lift. No stock is copied and the forklift cannot drive yet.
  this.soundLoop('kit.pallet_jack',.45);
  this.animate(4.8,u=>{
   const a=Math.min(1,u/.74),b=Math.max(0,(u-.74)/.26),z=lerp(s.z,LIFT_Z,a),x=lerp(s.x,0,a),yaw=lerp(s.yaw,Math.PI,b);
   this.setCargo({x,y:lerp(s.y,DECK_Y,a),z,yaw});
   this.jack.position.set(x,lerp(s.y,DECK_Y,a),z-.53);p.root.position.set(x,lerp(s.y,DECK_Y,a),z-1.18);p.pose(u*18,true,.05,1,.94);
  },()=>{
   this.stopLoop();this.jack.visible=false;p.root.position.set(COLD_WATCH.x,0,COLD_WATCH.z);p.root.rotation.y=-Math.PI/2;p.pose(0,false,0,0);
   this.soundLoop('machine.tail_lift',.7);this.animate(3.3,u=>{const y=lerp(DECK_Y,LOW_LIFT,u);this.setLift(y);this.setCargo({x:0,y,z:LIFT_Z,yaw:Math.PI});},()=>{
    this.stopLoop();void this.audio.playYard('machine.lift_stop',{volume:.7});
    const cargo=this.cargo,pallet=this.room.pallets[restockPalletId(this.stageIndex)];
    if(!cargo||pallet?.at.in!=='slot'||pallet.at.store!=='truck'||Math.abs(this.liftY-LOW_LIFT)>.001||Math.abs(cargo.y-LOW_LIFT)>.001||Math.abs(cargo.z-LIFT_Z)>.001||Math.abs(cargo.x)>.001){this.failManagement('The real pallet has not reached the lowered tail lift.');return;}
    if(!this.finishOperation(operation))return;
    const id=this.order(restockMoveOrder(this.stageIndex),restockForkTask(pallet.id),'fork');if(!id)return;this.job=id;
    this.phaseTo('pickup','Line up with the pallet openings, then raise the forks.');this.fork.start();
   });
  });
 }
 private get canDrive(){return !this.failed&&['pickup','carry','clear'].includes(this.phase);}
 private localSolids():Solid[]{
  const truck=this.room.stores.truck.away?[]:[{id:'fridge truck body',x:0,z:TRUCK_Z+4.15,hx:1.27,hz:4.15,y1:3.65},{id:'fridge cab',x:0,z:TRUCK_Z-1.05,hx:1.27,hz:1.05,y1:3.2},{id:'tail lift',x:0,z:LIFT_Z,hx:1.16,hz:.64,y0:Math.max(0,this.liftY-.14),y1:this.liftY}];
  const stock=STORED.slice(0,this.stageIndex).map(([x,z],i)=>({id:'bar stock '+(i+1),x,z,hx:POP_CARGO.hx,hz:POP_CARGO.hz,yaw:-Math.PI/2,y1:POP_CARGO.loaded}));
  return [...this.solids,...truck,...stock,{id:'cold crew',x:COLD_WATCH.x,z:COLD_WATCH.z,hx:.27,hz:.27,y1:1.7},{id:'bar crew',x:-2.5,z:8,hx:.27,hz:.27,y1:1.7}];
 }
 private localSupports():Support[]{return this.room.stores.truck.away?[]:[{id:'tail lift',x:0,z:LIFT_Z,hx:1.16,hz:.64,y:this.liftY,label:'tail lift'}];}
 private onBay(s:StillagePose){return insideGoodsIn(s);}
 private store(){
  const idx=this.stageIndex,p=this.crew.actors[1],from=this.cargo!,id=restockPalletId(idx),pose=this.motion.pose,entry=this.motion.entry(from);
  const clear=restockForkClear(this.room,idx,entry.inserted,Math.hypot(pose.x-from.x,pose.z-from.z),pose.speed,this.motion.carrying);
  // Physical separation is the hand-off gate. Even after the ledger checks in
  // the stock, the player's F25 package stays held until the real forks clear.
  if(!this.finishPackage(restockForkTask(id),clear))return;
  const barTask=restockBarTask(id),operation=this.reserveOperation(barTask,'bar','store-'+id,restockBarKeys(idx));if(!operation)return;
  this.phaseTo('store','Bar crew moving the checked pallet to its stock position.');this.fork.stop(false);this.cargo=null;
  const g=this.pallets[idx];this.jack.visible=true;this.jack.rotation.y=-Math.PI/2;let arrived=false;
  this.soundLoop('kit.pallet_jack',.45);
  this.animate(4.5,u=>{const at=barStoragePose(idx,from,u),{x,z,yaw}=at;g.position.set(x,0,z);g.rotation.y=yaw;this.jack.position.set(x+.58,0,z);p.root.position.set(x+1.22,0,z);p.root.rotation.y=-Math.PI/2;p.pose(u*20,true,.05,1,.94);if(!arrived){arrived=this.arriveOperation(operation);}},()=>{
   this.stopLoop();this.jack.visible=false;p.root.position.set(-2.5,0,8);p.root.rotation.y=Math.PI/2;p.pose(0,false,0,0);
   const stored=restockPalletChecked(this.room,idx)&&restockStoredPose(idx,{x:g.position.x,y:g.position.y,z:g.position.z,yaw:g.rotation.y});
   if(!stored){this.failManagement('The actual checked pallet has not reached its stock position.');return;}
   if(!this.finishOperation(operation)||!this.finishPackage(barTask,stored))return;
   ++this.stageIndex;
   if(this.stageIndex<RESTOCK_GOAL){this.phaseTo('ready','Pallet checked in. Next one can come out.');return;}
   this.phaseTo('closing','All four pallets accounted for. Supplier can close up and leave.');const doors=this.order({do:'doors',store:'truck',to:'driving',crew:'cold-driver'},RESTOCK_SUPPLIER_TASK,'cold');if(!doors||!this.arriveOrder(doors))return;
   this.soundLoop('machine.tail_lift');this.animate(2.8,u=>this.setLift(lerp(LOW_LIFT,DECK_Y,u)),()=>{
    this.stopLoop();void this.audio.playYard('kit.barn_doors',{volume:.75});this.animate(2.2,u=>this.doors(1-u),()=>{
     this.soundLoop('machine.tail_lift');this.animate(1.5,u=>this.hinge.rotation.x=Math.PI*.49*u,()=>{
      this.stopLoop();if(!this.finishOrder(doors))return;
      const depart=this.reserveOperation(RESTOCK_SUPPLIER_TASK,'cold','supplier-departure',[restockAsset('truck')]);if(!depart||!this.arriveOperation(depart))return;
      this.phaseTo('depart');this.soundLoop('machine.artic_pull',.65);
      this.animate(6,u=>{this.moveTruck(16*u);},()=>{
       this.stopLoop();const away=drive(this.room,'truck',true);if(away.refused){this.failManagement(away.refused);return;}
       if(!this.finishOperation(depart))return;this.room=away.room;this.phaseTo('complete','Bar stock checked and supplier clear.');
      });
     });
    });
   });
  });
 }
 private readInput():ForkInput{
  if(!this.canDrive)return idleInput;
  const a=(k:string)=>this.keys.has(k),b=(v:string)=>[...this.held.values()].includes(v);
  return {throttle:Number(a('w')||a('arrowup'))-Number(a('s')||a('arrowdown'))||this.thumb.throttle,steer:Number(a('d')||a('arrowright'))-Number(a('a')||a('arrowleft'))||this.thumb.steer,lift:Number(a('r')||b('up'))-Number(a('f')||b('down')),tilt:Number(a('t')||b('tilt-back'))-Number(a('g')||b('tilt-forward')),shift:Number(a('z')||b('shift-left'))-Number(a('c')||b('shift-right')),creep:this.creep};
 }
 private cycleView(){const views:RestockView[]=['chase','forks','cab','rear','top'];this.view=views[(views.indexOf(this.view)+1)%views.length];this.publish();}
 private bind(){
  const {signal}=this.abort;
  this.root.addEventListener('click',e=>{const act=(e.target as HTMLElement).closest<HTMLElement>('[data-rs]')?.dataset.rs;switch(act){case 'exit':this.exit();break;case 'action':this.action();break;case 'view':this.cycleView();break;case 'creep':this.creep=!this.creep;this.publish();break;case 'horn':this.fork.horn();break;}},{signal});
  window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(!['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','r','f','t','g','z','c','e','v','h','escape'].includes(k))return;e.preventDefault();if(e.repeat)return;if(k==='escape')this.exit();else if(k==='v')this.cycleView();else if(k==='e'){this.creep=!this.creep;this.publish();}else if(k==='h')this.fork.horn();else this.keys.add(k);},{signal});
  window.addEventListener('keyup',e=>this.keys.delete(e.key.toLowerCase()),{signal});
  const clear=()=>{this.keys.clear();this.held.clear();this.thumb.id=-1;this.thumb.steer=this.thumb.throttle=0;this.q('.rs-stick b').style.transform='translate(-50%,-50%)';};
  window.addEventListener('blur',clear,{signal});document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();},{signal});
  for(const button of this.root.querySelectorAll<HTMLElement>('[data-rs-hold]')){
   button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);this.held.set(e.pointerId,button.dataset.rsHold!);},{signal});
   for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,e=>this.held.delete((e as PointerEvent).pointerId),{signal});
  }
  const stick=this.q('.rs-stick');
  stick.addEventListener('pointerdown',e=>{e.preventDefault();stick.setPointerCapture(e.pointerId);this.thumb={id:e.pointerId,x:e.clientX,y:e.clientY,steer:0,throttle:0};},{signal});
  stick.addEventListener('pointermove',e=>{if(e.pointerId!==this.thumb.id)return;const a=thumbAxes(e.clientX-this.thumb.x,e.clientY-this.thumb.y,stick.clientWidth*.38);this.thumb.steer=a.steer;this.thumb.throttle=a.throttle;this.q('.rs-stick b').style.transform='translate(calc(-50% + '+(a.x*34)+'px),calc(-50% + '+(a.y*34)+'px))';},{signal});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(type,e=>{if((e as PointerEvent).pointerId===this.thumb.id){this.thumb.id=-1;this.thumb.steer=this.thumb.throttle=0;this.q('.rs-stick b').style.transform='translate(-50%,-50%)';}},{signal});
 }
 private resize(){const el=this.q('.rs-scene'),w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 /** Forks against the pallet that is waiting to be picked up. */
 private get waitingEntry(){return this.phase==='pickup'&&this.cargo&&!this.motion.carrying?this.motion.entry(this.cargo):null;}
 private publish(){
  const n=Object.values(this.room.pallets).filter(p=>p.at.in==='bay').length,p=this.motion.pose;
  const steps:Record<Phase,string>={arrival:'Call the refrigerated rigid to the loading bay.',opening:'Wait for the rigid to park and open.',ready:'Bring the next pallet to the tail lift.',stage:'Crew unloading wrapped stock.',pickup:'Drive to the pallet, align the forks and lift.',carry:'Take the wrapped pallet to BAR GOODS IN. Lower it inside the yellow bay.',clear:'Reverse until the forks are fully clear.',store:'Bar crew putting stock into storage.',closing:'Supplier packing the lift and shutting doors.',depart:'Supplier departing on the service road.',complete:'Shift complete. Four pallets handed over.'};
  this.q('.rs-step').textContent=steps[this.phase];this.q('.rs-stock').textContent=n+' / 4 pallets checked · '+n*GOODS.pop.max+' / '+RESTOCK_GOAL*GOODS.pop.max+' cases · '+(RESTOCK_GOAL-n)+' pending';
  const hint=this.canDrive?this.hints.text(this.time,this.note,this.waitingEntry,this.room.pallets['pop-'+(this.stageIndex+1)]?.at.in==='floor'):this.note;this.q('.rs-note').textContent=hint;this.q('.rs-note').hidden=!hint;
  const board=this.crewBoard.snapshot(),crewLabels={open:'Standby',assigned:'En route','on-site':'Working',complete:'Done',scheduled:'Scheduled',missed:'Missed'};
  for(const slot of ['cold','fork','bar'] as const){const person=RESTOCK_CREW[slot],tasks=board.tasks.filter(t=>t.personId===person.id),done=tasks.filter(t=>t.status==='complete').length,active=tasks.find(t=>t.status==='assigned'||t.status==='on-site'),status=active?.status??(done===tasks.length?'complete':'open'),el=this.q<HTMLElement>('[data-rs-crew='+slot+']');const text=person.name+' · '+(slot==='cold'?'Delivery':slot==='fork'?'F25 (you)':'Bar')+' · '+crewLabels[status]+(slot==='cold'?'':' '+done+'/4');if(el.textContent!==text)el.textContent=text;el.dataset.status=status;this.root.dataset[slot+'Task']=status;}
  Object.assign(this.root.dataset,{boardOwner:board.owner.runId,boardEvent:board.owner.eventId,boardClaims:JSON.stringify(board.claims),boardOperations:String(board.operations),crewBoard:JSON.stringify(board.tasks),boardFailed:String(this.failed)});
  const button=this.q<HTMLButtonElement>('[data-rs="action"]'),labels:Partial<Record<Phase,string>>={arrival:'Receive refrigerated rigid',ready:'Unload pallet '+(this.stageIndex+1)+' of 4',complete:'Back to Workshop'};
  button.hidden=this.failed||!labels[this.phase];button.textContent=labels[this.phase]??'';
  this.q('.rs-controls').hidden=!this.canDrive;this.q('.rs-gauge').textContent=Math.round(Math.abs(p.speed)*3.6)+' km/h · '+p.fork.toFixed(2)+' m · '+this.view.toUpperCase();
  this.q('[data-rs="creep"]').setAttribute('aria-pressed',String(this.creep));
  this.q('[data-rs="view"]').textContent=this.view.toUpperCase()+' VIEW';
  Object.assign(this.root.dataset,{phase:this.phase,delivered:String(n),total:String(tally(this.room).pop),forklift:'F25',rigid:'BX26-fridge',palletArt:'stock-pallet-pop',carrying:String(this.motion.carrying),forkX:String(p.x),forkZ:String(p.z),heading:String(p.heading),forkHeight:String(p.fork),speed:String(p.speed),palletX:String(this.cargo?.x??''),palletY:String(this.cargo?.y??''),palletZ:String(this.cargo?.z??''),inserted:String(this.cargo?this.motion.entry(this.cargo).inserted:''),view:this.view,truckAway:String(this.room.stores.truck.away),stageIndex:String(this.stageIndex),operatorVisible:String(this.fork.operatorVisible),tweenProgress:String(this.tween?this.tween.time/this.tween.duration:0),activeId:this.room.pallets['pop-'+(this.stageIndex+1)]?.id??'',ledgerAt:this.room.pallets['pop-'+(this.stageIndex+1)]?.at.in??'',manifest:JSON.stringify(Object.values(this.room.pallets).map(p=>({id:p.id,at:p.at,count:p.count})))});
 }
 update(dt:number,_rawDt=dt){
  if(this.dead)return;const d=Math.min(.05,dt);this.time+=d;
  if(this.tween){const q=this.tween;q.time+=d;const u=Math.min(1,q.time/q.duration);q.draw(u);if(this.tween===q&&u===1){this.tween=null;q.done();}}
  if(this.canDrive){
   const input=this.readInput(),p=this.motion.pose;if(this.phase==='clear')input.lift=Math.min(0,input.lift);this.motion.bump=null;const result=this.motion.step(input,d,this.localSolids(),this.localSupports(),this.cargo);
   if(result.stillage)this.setCargo(result.stillage);this.fork.sync(p,d,undefined,input);this.fork.sound(d,p,input);
   this.hints.step(this.time,this.motion.bump!==null,result.issue,this.waitingEntry,Math.abs(p.speed)>.01);
   if(result.event==='pickup'&&this.phase==='pickup'){
    if(!this.room.jobs[this.job]?.picked){const picked=pickUp(this.room,this.job);if(picked.refused){this.failManagement(picked.refused);return;}if(!this.arriveOrder(this.job))return;this.room=picked.room;}
    this.phaseTo('carry','',true);void this.audio.playYard('machine.forks_in',{volume:.8});
   }
   if(result.event==='drop'&&this.phase==='carry'&&this.cargo){
    if(this.onBay(this.cargo)){if(!this.finishOrder(this.job))return;this.phaseTo('clear','Checked in. Reverse clear before the bar crew move it.');void this.audio.playYard('machine.forks_out',{volume:.7});}
    else{
     if(!this.wrongDrop(this.job,this.cargo))return;
     const id=this.order(restockMoveOrder(this.stageIndex),restockForkTask(restockPalletId(this.stageIndex)),'fork');if(!id)return;this.job=id;
     this.phaseTo('pickup','Not checked in. Pick up the same pallet and put it in the yellow bay.');
    }
   }
   if(this.phase==='clear'&&this.cargo&&!this.motion.carrying){
    // The checked pallet stays in the scene and ledger until the actual forks
    // have withdrawn. Bar crew cannot enter while the driver is still engaged.
    const entry=this.motion.entry(this.cargo),safe=restockForkClear(this.room,this.stageIndex,entry.inserted,Math.hypot(p.x-this.cargo.x,p.z-this.cargo.z),p.speed,this.motion.carrying);
    if(safe){this.store();}
   }
  }
  this.carryView+=((this.motion.carrying?1:0)-this.carryView)*Math.min(1,d*3);
  if(this.canDrive||this.phase==='ready'){
   const p=this.motion.pose;
   if(this.view==='rear'){this.fork.setOperatorVisible(true);const c=restockRearView(p,this.camera.aspect);this.camera.position.copy(c.eye);this.camera.lookAt(c.target);this.camera.fov=c.fov;}
   else{
    const portrait=this.camera.aspect<.85;
    const c=this.fork.view(this.view,p,{yaw:0,pitch:0,zoom:1},this.carryView,portrait?1.35:1);
    if(portrait&&this.carryView<1&&(this.view==='cab'||this.view==='forks')){
     // Lean past the wheel in cab view. Frame the pocket mouths rather
     // than the far tips, which disappear inside the pallet at full entry.
     const cab=this.view==='cab',sin=Math.sin(p.heading),cos=Math.cos(p.heading);
     const at=(ahead:number,left:number,y:number)=>V(p.x+sin*ahead+cos*left,y,p.z+cos*ahead-sin*left);
     const mix=1-this.carryView;
     c.eye.lerp(cab?at(.5,-.94,1.98):at(-.42,-2.32+p.shift,p.fork+1.13),mix);
     c.target.lerp(at(2.10,p.shift-.22,p.fork+(cab ? .38 : .12)),mix);
     c.fov=lerp(c.fov,76,mix);
    }
    this.camera.position.copy(c.eye);this.camera.lookAt(c.target);this.camera.fov=c.fov;
   }
  }else{
   this.fork.setOperatorVisible(true);
   const storing=this.phase==='store'||this.phase==='complete',target=storing?V(-5.4,.9,8.8):V(0,1.25,LIFT_Z-1.0);
   const eye=storing?(this.camera.aspect<.85?V(5.5,10,19):V(5.5,6.5,15)):V(7.2,5.8,LIFT_Z+7.5);
   this.camera.position.copy(eye);this.camera.lookAt(target);this.camera.fov=storing&&this.camera.aspect<.85?58:49;
  }
  this.camera.updateProjectionMatrix();this.renderer.render(this.scene,this.camera);
  if(this.time-this.lastPublish>.1){this.lastPublish=this.time;this.publish();}
 }
 destroy(){if(this.dead)return;this.dead=true;this.tween=null;this.crewBoard.dispose();this.workLeases.clear();this.orderLeases.clear();this.abort.abort();this.observer.disconnect();this.stopLoop();this.fork.dispose();this.crew.dispose();this.audio.setAmbience(null,{fade:.2});disposePlantTree(this.scene);this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();}
}

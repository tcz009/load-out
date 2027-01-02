import '../barrier/barrier-shift.css';
import {pictureTime} from '../plant/picture-time';
import * as T from 'three';
import {loadPlantArt,disposePlantTree} from '../plant/native-plant';
import {ManualForklift,type ForkView} from '../plant/manual-forklift';
import {uprightSeat} from '../plant/seat-eye';
import {axle,type ForkInput,type StillagePose} from '../plant/forklift-motion';
import {ReverseView} from '../plant/reverse-view';
import {LeanOut,sideGaps} from '../plant/lean-out';
import {CROSSING,DECK_Y,END_ON,LOW_LIFT,PICKED,PLATE,RESTOCK_BAR,RESTOCK_COLD,RESTOCK_STORAGE,SLOTS,TRACK,TRUCK_Z,BLIND,blindBehind,dropFor,insideGoodsIn,palletYaw} from './restock-plan';
import {RestockSite,WayMarks,loadSiteArt,type SiteArt} from './restock-site';
import type {CrewEvent} from './restock-crew';
import {Guide,RestockAssist,RestockYard,type RestockTask} from './restock-yard';
import {RestockCast,loadRestockPeople,type RestockSkins} from './restock-cast';
import {BarOpens,CASE_AT,makeBottle} from './restock-finish';
import {CREW_ROW,CrewTurn,crewPad} from '../plant/crew-turn';
import {GlassControls} from '../plant/glass-controls';
import {signWord} from '../plant/banksman';
import '../plant/banksman.css';
import {SkipEnding} from '../ui/skip-ending';
import {JobQuality} from '../render/job-quality';
import {MACHINES} from './plant-drop-data';
import {JobLook,lookReady,shadeOf} from '../render/day-look/job-look';
import {floorOf} from '../render/arrivals/beats';
import {KIT_MODEL_URLS} from '../truss/kit-bench';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {RESTOCK_MODEL_URLS as ART} from './restock-assets';
import {DriveControls,driveGauge} from '../plant/drive-controls';
import type {AudioEngine} from '../game/audio';
import {CrewChat} from '../game/crew-chat';
import {SupportCompletionRun} from './support-completions';
import {RestockHints,restockRearView} from './restock-advice';
import {RESTOCK_CREW,RESTOCK_SUPPLIER_TASK,createRestockCrewBoard,restockAsset,restockBarTask,restockForkTask,restockPalletId,restockMoveOrder,restockOperationKeys,restockStageKeys,restockBarKeys,restockPalletChecked,restockForkClear,restockStoredPose,restockHandoverReady,type RestockCrewSlot} from './restock-crew-board';
import type {OperationLease,PhysicalManagerBoard,PhysicalOwner,WorkLease} from '../living-festival/physical-manager';
import {newRoom,deliver,begin,pickUp,finish,cancel,tally,drive,type Stockroom,type Order,type Result} from './restock';
import {GOODS} from './restock-data';
import './restock-shift.css';
import {setText} from '../ui/steady-text';
type Phase='arrival'|'opening'|'ready'|'stage'|'pickup'|'carry'|'clear'|'store'|'closing'|'depart'|'complete';
const lerp=T.MathUtils.lerp;
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
type RestockView=ForkView|'rear';
type Shot={eye:T.Vector3;target:T.Vector3;fov:number};
const idleInput:ForkInput={throttle:0,steer:0,lift:0};
/** The player may have the machine all through these. */
const DRIVING:readonly Phase[]=['stage','pickup','carry','clear','store'];
const SPOT=new T.Vector3();
const LEAN=new T.Euler(),QUARTER=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI/2);
/** Long enough for Rosa to say so before the lorry goes. */
const LAST_WORD=4;
/** Nobody at the controls for this long, and the picture goes to whoever is working. */
const IDLE=1.1;
/** The shared pad, with this job's own names on Creep and Horn. */
const PAD=crewPad().replace('data-pt="creep"','data-rs="creep"').replace('data-pt="horn"','data-rs="horn"');
export const RESTOCK_GOAL=4;
/** Real native F25 drives the same shared movement, lift, tilt and side-shift
 * as Pit Team. The stock ledger changes only when the corresponding contact
 * succeeds. Where everybody is comes from restock-crew.ts, how they look from
 * restock-cast.ts. Game only; not plant operating guidance. */
export class RestockShift{
 readonly root:HTMLElement;
 private readonly scene=new T.Scene();
 private readonly camera=new T.PerspectiveCamera(48,1,.08,120);
 private readonly renderer:T.WebGLRenderer;
 private readonly observer:ResizeObserver;
 private readonly abort=new AbortController();
 private readonly yard=new RestockYard();
 private readonly turn=new CrewTurn();
 private assist=new RestockAssist();
 private readonly pallets:T.Group[]=[];
 private readonly truckDoors:T.Object3D[];
 private readonly lift:T.Object3D;
 private readonly hinge:T.Object3D;
 private readonly lip:T.Mesh;
 private readonly curtain:T.Object3D;
 private readonly wheels:T.Object3D[]=[];
 private readonly cast:RestockCast;
 private readonly site:RestockSite;private readonly marks:WayMarks;private readonly guide=new Guide();
 /** Looking the way it travels with a pallet on that nobody can see past, and the head out to one side going forwards. */
 private readonly back=new ReverseView();private readonly out=new LeanOut();
 private readonly bottle:T.Group;
 private readonly quality:JobQuality;private readonly site3d:JobLook;
 private readonly skipper:SkipEnding;
 private readonly reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
 private finale:BarOpens|null=null;private seen=false;
 private wheelRoll=0;
 private room:Stockroom;
 private phase:Phase='arrival';
 private stageIndex=0;
 /** The furthest pallet Colin has been asked for, and the furthest they have on the lift. */
 private asked=-1;private staged=-1;private doorsJob='';private aboard=false;private away=false;private rosaReady=false;
 private stageOp:OperationLease|null=null;private barOp:OperationLease|null=null;private truckOp:OperationLease|null=null;
 private job='';
 private phaseAge=0;private still=0;private watch=1;private crewRest=0;
 private view:RestockView='chase';
 private carryView=0;
 private note='';
 private time=0;
 private readonly hints=new RestockHints();
 private lastPublish=0;
 private controls!:DriveControls;
 private creep=false;
 private dead=false;
 private readonly chat:CrewChat<'restock'>;
 private loops=new Map<string,ReturnType<AudioEngine['startYardLoop']>>();
 private completionRun=new SupportCompletionRun();
 private readonly crewBoard:PhysicalManagerBoard;
 private workLeases=new Map<string,WorkLease>();
 private orderLeases=new Map<string,OperationLease>();
 private failed=false;
 private constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,private fork:ManualForklift,private truck:T.Group,pop:T.Group,jack:T.Group,private bar:T.Group,private container:T.Group,drinks:T.Group,people:RestockSkins,siteArt:SiteArt,private onComplete:()=>void,owner:PhysicalOwner){
  this.chat=new CrewChat(audio,'restock');
  this.root=document.createElement('section');this.root.className='bc-shift restock-shift';
  this.root.innerHTML='<div class="rs-scene"></div><header class="rs-head"><button type="button" data-rs="exit">‹ Jobs</button><div><small>SITE CREW · RESTOCK</small><h2>Fizzy Pop Run</h2></div><button type="button" data-rs="view" aria-label="Cycle camera">VIEW</button></header><div class="rs-status">'+CREW_ROW+'<p class="rs-step"></p><p class="rs-stock" aria-live="polite"></p><p class="rs-note"></p><div class="rs-sign"></div><p class="rs-crew-board" aria-label="Named crew task board"><span data-rs-crew="cold"></span><span data-rs-crew="fork"></span><span data-rs-crew="bar"></span></p></div><div class="rs-panel"><button type="button" data-rs="action"></button></div>'+PAD;
  this.truckDoors=['Door-1','Door1'].map(n=>this.require(truck,n));this.lift=this.require(truck,'TailLift');this.hinge=this.require(truck,'LiftHinge');this.curtain=this.require(truck,'Strip_Curtain');truck.traverse(o=>{if(o.name.startsWith('Wheel_'))this.wheels.push(o);});
  this.room=newRoom({stores:{truck:{kind:'truck',doors:'driving',away:true}},bays:RESTOCK_STORAGE.map((_,i)=>'bar-'+(i+1)),bars:{bar:{room:{pop:RESTOCK_GOAL*GOODS.pop.max}}}});
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));
  this.renderer.domElement.setAttribute('aria-label','3D backstage delivery road and bar restock');
  this.q('.rs-scene').append(this.renderer.domElement);
  this.scene.add(this.truck,this.fork.root,this.bar,this.container);
  this.truck.rotation.y=Math.PI;
  // Half as deep again from its hinge out, and a flap that comes down to the ground at the end of it.
  this.lift.scale.z=PLATE.deeper;this.lift.position.z*=PLATE.deeper;
  const flap=new T.BoxGeometry(PLATE.hx*2-.04,.022,PLATE.lip);flap.translate(0,-.011,-PLATE.lip/2);this.lip=new T.Mesh(flap,new T.MeshStandardMaterial({color:0x8d959b,roughness:.55,metalness:.5}));this.lip.position.z=-(PLATE.edge-(TRUCK_Z-this.hinge.position.z));this.hinge.add(this.lip);
  this.bar.position.set(RESTOCK_BAR.x,0,RESTOCK_BAR.z);this.bar.rotation.y=Math.PI/2;
  this.container.position.set(RESTOCK_COLD.x,0,RESTOCK_COLD.z);this.container.rotation.y=-Math.PI/2;
  // One case is open on the counter from the start, with a bottle stood beside it.
  drinks.position.copy(CASE_AT);drinks.rotation.y=Math.PI/2;for(const n of ['Drink_Lime','Drink_Water'])this.require(drinks,n).visible=false;this.bottle=makeBottle();this.scene.add(drinks,this.bottle);
  for(let i=0;i<RESTOCK_GOAL;i++){
   this.room=this.ok(deliver(this.room,'pop-'+(i+1),'pop',{in:'slot',store:'truck',slot:SLOTS[i]}));
   const g=pop.clone(true);this.pallets.push(g);this.scene.add(g);
  }
  this.crewBoard=createRestockCrewBoard(owner,this.room,RESTOCK_GOAL);
  this.scene.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});
  this.site=new RestockSite(siteArt);this.scene.add(this.site.root);this.marks=new WayMarks(this.scene);this.cast=new RestockCast(this.scene,jack,this.yard.crew,audio,people);this.fork.sync(this.motion.pose);this.draw(0);
  this.site3d=new JobLook(this.scene,this.renderer,'outdoors','day',{from:[-20,28,16],reach:18});/* After the job has told everything to throw a shadow: the sky should not. */this.site3d.dress({still:[],moving:30});
  this.skipper=new SkipEnding(this.root,()=>{this.finale?.turn.skip();this.seen=true;this.publish();});this.quality=new JobQuality('fizzy-pop-run',this.renderer,this.scene,1.5,()=>this.resize());
  host.append(this.root);this.bind();this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.q('.rs-scene'));this.resize();
  audio.setMusicCue('loading');audio.setAmbience('venue.loading_bay',{fade:.4});
  void audio.preloadYard(['machine.ignition','machine.diesel_idle','machine.diesel_pull','machine.reverse_beep','machine.mast_up','machine.tail_lift','machine.lift_stop','machine.forks_in','machine.forks_out','kit.barn_doors','kit.pallet_jack','machine.artic_idle','machine.artic_pull','machine.engine_stop']);
  this.publish();
 }
 static async create(host:HTMLElement,audio:AudioEngine,exit:()=>void,onComplete:()=>void=()=>{},owner:PhysicalOwner={eventId:'workshop:fizzy-pop-run',runId:globalThis.crypto?.randomUUID?.()??'restock-'+Date.now()+'-'+Math.random()}){
  await lookReady();
  const [siteArt,people,drinks,fork,truck,pop,jack,bar,container]=await Promise.all([loadSiteArt(),loadRestockPeople(),loadPlantArt(ART.case),ManualForklift.create(audio,END_ON.tineAt,undefined,'rigger'),loadPlantArt(ART.truck),loadPlantArt(ART.pop),loadPlantArt(KIT_MODEL_URLS['site-pallet-truck']),loadPlantArt(FESTIVAL_MODEL_URLS['festival-bar-trailer']),loadPlantArt(ART.container)]);
  return new RestockShift(host,audio,exit,fork,truck,pop,jack,bar,container,drinks,people,siteArt,onComplete,owner);
 }
 private require(root:T.Object3D,n:string){const o=root.getObjectByName(n);if(!o)throw new Error('Approved restock part missing: '+n);return o;}
 private q<E extends HTMLElement=HTMLElement>(s:string){return this.root.querySelector<E>(s)!;}
 private ok(res:Result){if(res.refused)throw new Error('Restock stock ledger: '+res.refused);return res.room;}
 /** Thin adapter to the same shared physical board used by Car Park. The
  * Stockroom reducer remains authoritative and F25 input remains manual. */
 private failManagement(note:string):false{
  this.failed=true;this.turn.off();this.controls.clear();this.stopLoops();this.fork.stop(false);
  // No checkpoint/resume in this shift. On a structural refusal don't invent a
  // dropped pallet, shut door or completed task to recover. Exit and restart.
  this.crewBoard.dispose();this.workLeases.clear();this.orderLeases.clear();this.note=note+' · Return to Jobs to restart.';this.publish();return false;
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

 private get motion(){return this.yard.motion;}
 private get cargo(){return this.yard.cargo;}
 /** Everything that is where the crew or the machine have put it. */
 private draw(dt:number,job=dt){
  const l=this.yard.crew.lorry,next=TRUCK_Z-l.offset;this.wheelRoll+=(this.truck.position.z-next)/.49;this.truck.position.z=next;for(const w of this.wheels)w.rotation.x=this.wheelRoll;
  this.hinge.rotation.x=Math.PI*.49*l.hinge;this.lift.position.y=l.lift-DECK_Y;this.lip.position.y=this.lift.position.y+.059;this.lip.rotation.x=-Math.asin(LOW_LIFT/PLATE.lip)*Math.max(0,Math.min(1,(.5-l.lift)/(.5-LOW_LIFT)));
  this.truckDoors[0].rotation.y=l.doors*4.5;this.truckDoors[1].rotation.y=-l.doors*4.5;this.curtain.scale.y=1-l.doors*.88;this.curtain.position.y=3.52*l.doors*.88;
  this.yard.crew.pallets.forEach((p,i)=>{const g=this.pallets[i];g.position.set(p.x,p.y,p.z-(p.where==='lorry'?l.offset:0));
   // On the forks it leans with them, about their own line and not the pallet's.
   if(p.where==='machine')g.quaternion.setFromEuler(LEAN.set(p.pitch,p.yaw-Math.PI/2,0,'YXZ')).multiply(QUARTER);else g.rotation.set(0,p.yaw,0);});
  this.site.van.position.x=this.yard.crew.van.x;
  this.cast.step(job,l.offset,this.camera,this.renderer.domElement.clientHeight,dt);
 }
 /** Starts and stops with whatever makes it. */
 private hum(id:string,on:boolean,volume:number){const l=this.loops.get(id);if(on&&!l)this.loops.set(id,this.audio.startYardLoop(id,{volume,fadeIn:.1}));else if(!on&&l){l.stop(.15);this.loops.delete(id);}}
 private stopLoops(){for(const l of this.loops.values())l.stop(.15);this.loops.clear();}
 /** `keep` carries held levers over, so LIFT goes on lifting as the weight comes on. */
 private phaseTo(p:Phase,note='',keep=false){
  if(p==='complete'){
   const transferred=Array.from({length:RESTOCK_GOAL},(_,i)=>restockPalletId(i)).every(id=>this.crewBoard.isComplete(restockForkTask(id))&&this.crewBoard.isComplete(restockBarTask(id)));
   if(!transferred||!this.finishPackage(RESTOCK_SUPPLIER_TASK,restockHandoverReady(this.room,this.stageIndex,RESTOCK_GOAL,this.motion.carrying))||!this.crewBoard.allComplete){if(!this.failed)this.failManagement('The crew handover is not complete.');return;}
   this.completionRun.finish(this.onComplete);
  }
  this.phase=p;this.phaseAge=0;this.note=note;if(!this.canDrive)this.fork.stop(false);this.hints.clear();if(!keep){this.controls.clear();}this.publish();
  // The three people already named on the crew board.
  const fine=()=>!this.failed&&!this.dead,now=()=>fine()&&this.phase===p,n=this.stageIndex;
  if(p==='ready'&&!n)this.chat.at('parked',now);
  else if(p==='carry'&&!n)this.chat.at('carrying',now);
  else if(p==='pickup'&&n===2)this.chat.at('waiting',now);
  else if(p==='closing')this.chat.at('stocked',fine);
  else if(p==='depart')this.chat.at('leaving',fine);
 }
 private action(){
  if(this.failed)return;
  if(this.phase==='arrival'){
   const op=this.reserveOperation(RESTOCK_SUPPLIER_TASK,'cold','supplier-arrival',[restockAsset('truck')]);if(!op)return;
   this.truckOp=op;this.yard.crew.call();this.phaseTo('opening','Supplier arriving at cold-delivery bay.');
  }else if(this.phase==='ready'){if(this.fetch(0)){this.phaseTo('stage','Colin is bringing the first pallet out. You can get lined up behind the line.');this.fork.start();}}
  else if(this.phase==='complete')this.exit();
 }
 /** The driver's horn. Anybody about to step out holds back until the machine is by. */
 private horn(){this.fork.horn();this.yard.horn();}
 /** Colin's next one. The cold crew own the pallet until it is on the lowered
  * lift; the move itself is only reserved when it is handed to the F25. */
 private fetch(k:number):boolean{
  const op=this.reserveOperation(RESTOCK_SUPPLIER_TASK,'cold','stage-'+restockPalletId(k),restockStageKeys(k));if(!op||!this.arriveOperation(op))return false;
  this.stageOp=op;this.asked=k;this.yard.crew.bring(k);return true;
 }
 private get last(){return this.stageIndex>=RESTOCK_GOAL-1;}
 /** The pallet is off the lift and so is the machine: whoever is on the lorry gets on. */
 private keepGoing(){
  if(this.failed||this.asked!==this.stageIndex||!['carry','clear','store','pickup'].includes(this.phase))return;
  const at=this.room.pallets[restockPalletId(this.stageIndex)].at.in,c=this.cargo;if(at==='slot'||!this.yard.liftClear||c&&!this.motion.carrying&&c.z<PLATE.edge+1.6&&Math.abs(c.x)<2)return;
  if(!this.last){this.fetch(this.asked+1);return;}
  // Shut already, long before the last one is down at the bar: once is enough.
  if(this.doorsJob||this.room.stores.truck.doors==='driving')return;const id=this.order({do:'doors',store:'truck',to:'driving',crew:'cold-driver'},RESTOCK_SUPPLIER_TASK,'cold');if(!id||!this.arriveOrder(id))return;
  this.doorsJob=id;this.yard.crew.closeUp();
 }
 /** What the crew have just done, told to the stock ledger and the crew board. */
 private crewDid(e:CrewEvent){
  if(this.failed)return;
  switch(e.do){
   case 'parked':{
    const parked=drive(this.room,'truck',false),op=this.truckOp;if(parked.refused||!op){this.failManagement(parked.refused??'No supplier arrival.');return;}
    if(!this.arriveOperation(op)||!this.finishOperation(op))return;this.truckOp=null;this.room=parked.room;void this.audio.playYard('machine.air_brake',{volume:.7});
    const id=this.order({do:'doors',store:'truck',to:'loading',crew:'cold-driver'},RESTOCK_SUPPLIER_TASK,'cold');if(id&&this.arriveOrder(id)){this.doorsJob=id;this.note='Colin is opening up.';}return;
   }
   case 'open':if(this.finishOrder(this.doorsJob)){this.doorsJob='';this.phaseTo('ready');}return;
   case 'staged':this.staged=e.k;void this.audio.playYard('machine.lift_stop',{volume:.7});if(this.stageOp&&this.finishOperation(this.stageOp))this.stageOp=null;return;
   case 'stored':{
    const idx=e.k,task=restockBarTask(restockPalletId(idx)),op=this.barOp,stored=idx===this.stageIndex&&restockPalletChecked(this.room,idx)&&restockStoredPose(idx,this.yard.crew.pallets[idx]);
    if(!stored||!op){this.failManagement('The actual checked pallet has not reached its stock position.');return;}
    if(!this.finishOperation(op)||!this.finishPackage(task,stored))return;this.barOp=null;++this.stageIndex;
    if(this.stageIndex<RESTOCK_GOAL)this.phaseTo('stage','Pallet put away. The next one is on its way out.',true);else this.phaseTo('closing','All four pallets accounted for. Colin is packing up.');return;
   }
   case 'shut':void this.audio.playYard('kit.barn_doors',{volume:.75});if(this.finishOrder(this.doorsJob))this.doorsJob='';return;
   case 'aboard':this.aboard=true;return;
   case 'left':{
    const away=drive(this.room,'truck',true),op=this.truckOp;if(away.refused||!op||!this.finishOperation(op)){this.failManagement(away.refused??'No supplier departure.');return;}
    this.truckOp=null;this.room=away.room;this.away=true;return;
   }
   case 'bar':this.rosaReady=true;return;
   case 'home':return;
  }
 }
 /** The next one is standing on the lowered lift: it is the driver's from here. */
 private hand(){
  const k=this.stageIndex,p=this.yard.crew.pallets[k],pallet=this.room.pallets[restockPalletId(k)];
  if(pallet?.at.in!=='slot'||pallet.at.store!=='truck'||p.where!=='lift'||Math.abs(p.y-LOW_LIFT)>.002||Math.abs(p.x)>.002){this.failManagement('The real pallet has not reached the lowered tail lift.');return;}
  const id=this.order(restockMoveOrder(k),restockForkTask(pallet.id),'fork');if(!id)return;this.job=id;this.yard.offer(k);
  this.phaseTo('pickup','Line up with the openings in the end of the pallet, then raise the forks.',true);
 }
 private store(){
  const idx=this.stageIndex,from=this.cargo!,id=restockPalletId(idx),pose=this.motion.pose,entry=this.motion.entry(from);
  const clear=restockForkClear(this.room,idx,entry.inserted,Math.hypot(pose.x-from.x,pose.z-from.z),pose.speed,this.motion.carrying);
  // Physical separation is the hand-off gate. Even after the ledger checks in
  // the stock, the player's F25 package stays held until the real forks clear.
  if(!this.finishPackage(restockForkTask(id),clear))return;
  const op=this.reserveOperation(restockBarTask(id),'bar','store-'+id,restockBarKeys(idx));if(!op||!this.arriveOperation(op))return;
  this.barOp=op;this.yard.hand();this.phaseTo('store',this.last?'Rosa is putting the last pallet away.':'Rosa is putting it away. Bring the F25 back round for the next one.',true);
 }
 private finish(){
  this.turn.off();this.phaseTo('complete');if(this.failed)return;
  const p=this.cast.rosa.root;this.cast.ending=true;this.cast.rosa.pose(0,false,0,0);
  this.finale=new BarOpens(this.cast.rosa,{x:p.position.x,z:p.position.z,yaw:p.rotation.y},this.bottle,()=>this.cast.skins.skin('rosa'),floorOf(this.audio,{react:e=>this.audio.requestVoice(e)}),this.reduced);this.finale.turn.start();
 }
 private get canDrive(){return !this.failed&&DRIVING.includes(this.phase)&&!(this.phase==='store'&&this.last);}
 private readInput():ForkInput{
  if(!this.canDrive)return idleInput;
  const i={...this.controls.read(),creep:this.creep};if(this.back.sense<0)i.steer=-i.steer;if(this.phase==='clear')i.lift=Math.min(0,i.lift);return i;
 }
 private takeOver(){if(!this.turn.on)return;this.turn.off();this.assist=new RestockAssist();this.note='You have it.';this.publish();}
 private cycleView(){this.still=0;this.watch=0;const views:RestockView[]=['chase','forks','cab','rear','top'];this.view=views[(views.indexOf(this.view)+1)%views.length];this.controls.resetLook();this.publish();}
 private bind(){
  const {signal}=this.abort;
  this.root.addEventListener('click',e=>{const act=(e.target as HTMLElement).closest<HTMLElement>('[data-rs]')?.dataset.rs;switch(act){case 'exit':this.exit();break;case 'action':this.takeOver();this.action();break;case 'view':this.cycleView();break;case 'creep':this.creep=!this.creep;this.publish();break;case 'horn':this.horn();break;}},{signal});
  new GlassControls(this.root,{head:'.rs-head',words:['.rs-step','.rs-sign']},signal);
  this.controls=new DriveControls(this.root,this.q('.rs-scene'),this.renderer.domElement,signal,{driving:()=>this.canDrive,manual:()=>{this.still=0;this.takeOver();},escape:()=>this.exit(),leaving:()=>{},
   press:act=>{const turn=this.phase==='complete'||this.failed?null:this.turn.press(act);if(turn!==null){this.assist=new RestockAssist();this.crewRest=0;this.controls.clear();this.publish();}else if(act==='view')this.cycleView();else if(act==='creep'){this.creep=!this.creep;this.publish();}else if(act==='horn')this.horn();}});
 }
 private resize(){const el=this.q('.rs-scene'),w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 /** Forks against the pallet that is waiting to be picked up. */
 private get farOff(){return this.motion.pose.x<-3;}
 /** Somebody at the crossing, and the machine coming up to it. */
 private get nearCrossing(){const p=this.motion.pose,to=(CROSSING.x-p.x)*Math.sin(p.heading)*Math.sign(p.speed||1);/* turning in at the bar, with Terry's signs to go by, they are not going that far */return !(this.motion.carrying&&this.yard.crew.sign)&&Math.abs(p.z-TRACK.z)<3&&Math.abs(p.x-CROSSING.x)<10&&to>0&&this.yard.crew.crossing.some(w=>w!=='away');}
 private get waitingEntry(){return this.phase==='pickup'&&this.cargo&&!this.motion.carrying?this.motion.entry(this.cargo):null;}
 private publish(){
  const n=Object.values(this.room.pallets).filter(p=>p.at.in==='bay').length,p=this.motion.pose;
  const steps:Record<Phase,string>={arrival:'Call the refrigerated rigid to the loading bay.',opening:'Wait for the rigid to park and open.',ready:'Ask Colin for the first pallet.',stage:this.farOff?'Back to the lorry for pallet '+(this.stageIndex+1)+'.':'Colin is bringing pallet '+(this.stageIndex+1)+' out on the tail lift.',pickup:this.farOff?'Back to the lorry for pallet '+(this.stageIndex+1)+'.':'Drive to the pallet, align the forks and lift.',carry:'Follow the arrow to '+dropFor(this.stageIndex).name+'. Set it down in the yellow bay.',clear:'Reverse until the forks are fully clear.',store:this.last?'Rosa is putting the last pallet away.':'Back to the lorry for the next one.',closing:'Colin is shutting the lift and doors.',depart:'Supplier departing on the service road.',complete:'Shift complete. Four pallets handed over.'};
  setText(this.q('.rs-step'),steps[this.phase]);setText(this.q('.rs-stock'),n+' / 4 pallets checked · '+n*GOODS.pop.max+' / '+RESTOCK_GOAL*GOODS.pop.max+' cases · '+(RESTOCK_GOAL-n)+' pending');
  let hint=this.canDrive?this.hints.text(this.time,this.note,this.waitingEntry,this.room.pallets['pop-'+(this.stageIndex+1)]?.at.in==='floor'):this.note;const crew=this.yard.crew;if(crew.colin.held>1.5)hint='Colin is waiting. Take the F25 back behind the white line.';else if(crew.rosa.held>2.5&&this.canDrive&&!this.turn.on)hint='Rosa is waiting for the F25 to clear the way.';else if(this.canDrive&&!this.turn.on&&this.nearCrossing)hint=crew.crossing.includes('over')?'Somebody is crossing. Stop at the line.':'Somebody wants to cross. Let them over, or sound the horn.';setText(this.q('.rs-note'),hint);this.q('.rs-note').hidden=!hint;
  const board=this.crewBoard.snapshot(),crewLabels={open:'Standby',assigned:'En route','on-site':'Working',complete:'Done',scheduled:'Scheduled',missed:'Missed'};
  for(const slot of ['cold','fork','bar'] as const){const person=RESTOCK_CREW[slot],tasks=board.tasks.filter(t=>t.personId===person.id),done=tasks.filter(t=>t.status==='complete').length,active=tasks.find(t=>t.status==='assigned'||t.status==='on-site'),status=active?.status??(done===tasks.length?'complete':'open'),el=this.q<HTMLElement>('[data-rs-crew='+slot+']');const text=person.name+' · '+(slot==='cold'?'Delivery':slot==='fork'?'F25 (you)':'Bar')+' · '+crewLabels[status]+(slot==='cold'?'':' '+done+'/4');if(el.textContent!==text)el.textContent=text;el.dataset.status=status;this.root.dataset[slot+'Task']=status;}
  Object.assign(this.root.dataset,{boardOwner:board.owner.runId,boardEvent:board.owner.eventId,boardClaims:JSON.stringify(board.claims),boardOperations:String(board.operations),crewBoard:JSON.stringify(board.tasks),boardFailed:String(this.failed)});
  const button=this.q<HTMLButtonElement>('[data-rs="action"]'),labels:Partial<Record<Phase,string>>={arrival:'Receive refrigerated rigid',ready:'Unload pallet '+(this.stageIndex+1)+' of 4',complete:'Back to Jobs'};
  button.hidden=this.failed||!labels[this.phase]||this.phase==='complete'&&!this.over;setText(button,labels[this.phase]??'');
  this.q('.pt-drive').hidden=!this.canDrive;this.q('.pt-crew').hidden=this.phase==='complete'||this.failed;this.turn.draw(this.root);const word=this.canDrive&&this.motion.carrying?signWord(crew.sign):'',sign=this.q('.rs-sign');if(sign.dataset.on!==word){sign.dataset.on=word;sign.innerHTML=word;}const gauge=driveGauge(p,this.motion.trimmed,false),gaugeEl=this.q('.pt-gauge');if(gaugeEl.dataset.read!==gauge){gaugeEl.dataset.read=gauge;gaugeEl.innerHTML=gauge;}
  this.q('[data-rs="creep"]').setAttribute('aria-pressed',String(this.creep));
  this.q('[data-rs="view"]').hidden=this.phase==='complete';setText(this.q('[data-rs="view"]'),this.view.toUpperCase()+' VIEW');
  Object.assign(this.root.dataset,{phase:this.phase,delivered:String(n),total:String(tally(this.room).pop),forklift:'F25',rigid:'BX26-fridge',palletArt:'stock-pallet-pop',carrying:String(this.motion.carrying),forkX:String(p.x),forkZ:String(p.z),heading:String(p.heading),forkHeight:String(p.fork),speed:String(p.speed),...this.palletData(),inserted:String(this.cargo?this.motion.entry(this.cargo).inserted:''),view:this.view,truckAway:String(this.room.stores.truck.away),stageIndex:String(this.stageIndex),operatorVisible:String(this.fork.operatorVisible),handsVisible:String(this.fork.handsVisible),driving:String(this.canDrive),asked:String(this.asked),staged:String(this.staged),sign:crew.sign??'',bay:dropFor(this.stageIndex).id,sense:String(this.back.sense),crossing:crew.crossing.join(),van:crew.van.x.toFixed(2),lift:crew.lorry.lift.toFixed(3),ending:this.finale?.turn.stage??'',people:JSON.stringify(crew.people.map(m=>({id:m.id,x:+m.x.toFixed(2),y:+m.y.toFixed(2),z:+m.z.toFixed(2),cab:m.cab}))),activeId:this.room.pallets['pop-'+(this.stageIndex+1)]?.id??'',ledgerAt:this.room.pallets['pop-'+(this.stageIndex+1)]?.at.in??'',manifest:JSON.stringify(Object.values(this.room.pallets).map(p=>({id:p.id,at:p.at,count:p.count})))});
 }
 private palletData(){const p=this.yard.crew.pallets[Math.min(this.stageIndex,RESTOCK_GOAL-1)];return {palletX:String(p.x),palletY:String(p.y),palletZ:String(p.z)};}
 /** The ending has been seen, or as much of it as anybody wanted. */
 private get over(){return this.seen||!!this.finale?.done;}
 /** What the crew would do now, by name. One move is over when this changes. */
 private get move(){return this.phase==='arrival'||this.phase==='opening'?'lorry':this.phase==='ready'||this.phase==='stage'?'unload '+this.stageIndex:this.phase==='closing'||this.phase==='depart'?'leave':this.phase+' '+this.stageIndex;}
 /** One short step of everything that has to happen in order. */
 private step(d:number){
  this.time+=d;this.phaseAge+=d;let input=idleInput;
  if(this.turn.on&&this.turn.over(this.move)){this.assist=new RestockAssist();this.note='Over to you.';this.publish();}
  if(this.canDrive){
   if(this.turn.on){
    const task:RestockTask=this.phase==='pickup'||this.phase==='carry'||this.phase==='clear'?this.phase:'wait';input=this.assist.next(d,this.yard,task);
    if(this.assist.lost){this.turn.off();this.assist=new RestockAssist();this.note='The crew cannot find a clear way from here. Move a little and ask again.';this.publish();}
   }else input=this.readInput();
  }else if(this.turn.on&&(this.phase==='arrival'||this.phase==='ready')&&(this.crewRest+=d)>.5){this.crewRest=0;this.action();}
  this.still=input.throttle||input.steer||input.lift||input.tilt||input.shift||Math.abs(this.motion.pose.speed)>.02?0:this.still+d;
  this.input=input;const p=this.motion.pose;this.motion.bump=null;const result=this.yard.step(this.canDrive?input:null,d);
  // Past a pallet this tall nobody can see: they look round once it is backing up, and put their head out going forwards.
  const tall=this.motion.carrying&&blindBehind(p.fork)>BLIND;this.back.drive(d,p.speed,tall&&(this.view==='chase'||this.view==='cab'),this.turn.on?0:this.controls.read().steer);
  if(!tall||this.back.on)this.out.rest();else if(p.speed>-.05)this.out.offer(1,sideGaps(p,END_ON,PICKED,this.yard.nearby()));
  if(result){
   this.hints.step(this.time,this.motion.bump!==null,result.issue,this.waitingEntry,Math.abs(p.speed)>.01);
   if(result.event==='pickup'&&this.phase==='pickup'){
    if(!this.room.jobs[this.job]?.picked){const picked=pickUp(this.room,this.job);if(picked.refused){this.failManagement(picked.refused);return;}if(!this.arriveOrder(this.job))return;this.room=picked.room;}
    this.phaseTo('carry','',true);void this.audio.playYard('machine.forks_in',{volume:.8});
   }
   if(result.event==='drop'&&this.phase==='carry'&&this.cargo){
    if(this.yard.onBay()){if(!this.finishOrder(this.job))return;this.phaseTo('clear','Checked in. Reverse clear before Rosa moves it.');void this.audio.playYard('machine.forks_out',{volume:.7});}
    else{
     if(!this.wrongDrop(this.job,this.cargo))return;
     const id=this.order(restockMoveOrder(this.stageIndex),restockForkTask(restockPalletId(this.stageIndex)),'fork');if(!id)return;this.job=id;
     this.phaseTo('pickup','Not checked in. Pick up the same pallet and put it in the yellow bay at '+dropFor(this.stageIndex).name+'.');
    }
   }
   // The checked pallet stays where it is until the actual forks have withdrawn.
   if(this.phase==='clear'&&this.cargo&&!this.motion.carrying&&restockForkClear(this.room,this.stageIndex,this.motion.entry(this.cargo).inserted,Math.hypot(p.x-this.cargo.x,p.z-this.cargo.z),p.speed,false))this.store();
  }
  for(const e of this.yard.crew.events.splice(0))this.crewDid(e);
  this.keepGoing();
  if(this.phase==='stage'&&this.staged===this.stageIndex&&!this.failed)this.hand();
  if(this.phase==='closing'&&this.aboard&&this.phaseAge>LAST_WORD&&!this.failed){
   const depart=this.reserveOperation(RESTOCK_SUPPLIER_TASK,'cold','supplier-departure',[restockAsset('truck')]);if(!depart||!this.arriveOperation(depart))return;
   this.truckOp=depart;this.phaseTo('depart');this.yard.crew.leave();
  }
  if(this.phase==='depart'&&this.away&&this.rosaReady&&!this.failed)this.finish();
 }
 private input:ForkInput=idleInput;
 /** The crew are on something nobody has to drive for, so it goes at their speed. */
 private get theirs(){return !this.canDrive?this.phase!=='complete':(this.phase==='stage'||this.phase==='store')&&this.still>.6;}
 /** From the machine, whichever way the player likes to look. */
 private machineShot():Shot{
  const p=this.motion.pose;
  if(this.view==='rear')return restockRearView(p,this.camera.aspect);
  const portrait=this.camera.aspect<.85,turn=this.view==='chase'||this.view==='cab'?this.back.turn:0,look=this.controls.look;
  if(this.view==='cab'&&this.motion.carrying&&!this.back.on&&!this.turn.on)look.yaw=this.out.drag(look.yaw)?0:this.out.hold(look.yaw);
  const c=this.fork.view(this.view,p,look,this.carryView,portrait?1.35:1,turn,{lean:this.out.lean,half:END_ON.hx,glance:0});
  if(portrait&&this.view==='cab')uprightSeat(c,(1-this.carryView)*(1-turn));
  if(portrait&&this.carryView<1&&this.view==='forks'){
   // Frame the pocket mouths rather than the far tips, which disappear inside
   // the pallet at full entry.
   const sin=Math.sin(p.heading),cos=Math.cos(p.heading);
   const at=(ahead:number,left:number,y:number)=>V(p.x+sin*ahead+cos*left,y,p.z+cos*ahead-sin*left);
   const mix=1-this.carryView;
   c.eye.lerp(at(-.42,-2.32+p.shift,p.fork+1.13),mix);
   c.target.lerp(at(2.10,p.shift-.22,p.fork+.12),mix);
   c.fov=lerp(c.fov,76,mix);
  }
  return c;
 }
 /** On whoever is working, with their pallet truck in the picture. */
 private crewShot():Shot{
  const tall=this.camera.aspect<.85,storing=this.phase==='store';
  // From the track, on the bay the last one went down in, with the stock beside it.
  if(storing){const d=dropFor(this.stageIndex),out=-Math.cos(d.h),at=(x:number,y:number,z:number)=>V(d.x+x,y,d.z+z*out);return {eye:tall?at(3.6,7.4,9.4):at(5.2,4.8,7.6),target:at(1,.6,.2),fov:tall?56:49};}
  return {eye:tall?V(7.6,5.6,8.4):V(7,4.6,6.4),target:V(tall?.2:.3,tall?.9:1.1,tall?-.5:-1.4),fov:tall?52:46};
 }
 private middle=V(0,0,0);private forkBox(){const p=this.motion.pose,b=MACHINES.F25.box,z=(b.z0+b.z1)/2;return {x:p.x+Math.sin(p.heading)*z,z:p.z+Math.cos(p.heading)*z,hx:b.x*.8,hz:(b.z1-b.z0)*.4,yaw:p.heading};}
 /** Where an arrow on the ground can be seen: on a phone held sideways, not under the stick or the buttons. */
 private inPicture(x:number,z:number){const v=SPOT.set(x,.05,z).project(this.camera),wide=this.camera.aspect>1&&v.y<.1;return v.z<1&&v.x>(wide?-.55:-.8)&&v.x<(wide?.3:.8)&&v.y>-.4&&v.y<.55;}
 /** The spot is out of the picture: the arrow waits at the edge on that side, on the
  * ground, and points the way the machine has to go to get there. */
 private atEdge<W extends {x:number;z:number;yaw:number}>(w:W):W{
  const c=this.camera,v=SPOT.set(w.x,.05,w.z).applyMatrix4(c.matrixWorldInverse),up=Math.tan(c.fov*Math.PI/360),deep=Math.max(.01,-v.z),behind=v.z>-.05,sx=behind?Math.sign(v.x)*(Math.abs(v.x)>.6?9:0):v.x/(deep*up*c.aspect),sy=behind?-9:v.y/(deep*up),wide=c.aspect>1,x=Math.max(wide?-.5:-.7,Math.min(wide?.26:.7,sx)),a=axle(this.motion.pose),dx=w.x-a.x,dz=w.z-a.z;
  for(let y=Math.max(-.36,Math.min(.4,sy));y>=-.96;y-=.06){
   SPOT.set(x,y,.5).unproject(c).sub(c.position);if(SPOT.y>-.01)continue;const far=(.05-c.position.y)/SPOT.y,gx=c.position.x+SPOT.x*far,gz=c.position.z+SPOT.z*far;if(Math.hypot(gx-c.position.x,gz-c.position.z)>12)continue;
   return {...w,x:gx,z:gz,yaw:Math.hypot(dx,dz)>.5?Math.atan2(dx,dz):w.yaw};
  }
  return w;
 }
 private pointTheWay(){
  const p=this.phase,task:RestockTask|null=p==='carry'||p==='clear'?p:p==='store'||p==='stage'||p==='pickup'?'wait':null,mine=this.canDrive&&!this.turn.on&&task!==null&&!(p==='store'&&this.last);
  const far=mine&&(task!=='wait'||this.motion.pose.x<-2)?this.guide.at(this.yard,task!,(x,z)=>this.inPicture(x,z),this.view==='chase'&&this.back.on?3.5:0):null,d=dropFor(this.stageIndex),c=this.cargo,near=p==='carry'&&!!far&&far.left<1.6;
  // The yellow bay or Terry's signs take over for the last bit, but only once the player can see one of them.
  const told=near&&(this.inPicture(d.x,d.z)||!!this.yard.crew.sign),way=!far||told?null:this.inPicture(far.x,far.z)?far:this.atEdge(far);
  this.marks.draw(way,p==='carry'&&c?{x:d.x,z:d.z,ok:insideGoodsIn({...c,y:0,pitch:0,yaw:palletYaw(c)},d)}:null,this.time,this.reduced);
 }
 private look(total:number){
  this.back.look(total,this.reduced);this.out.look(this.motion.pose,END_ON.hx,this.yard.nearby(),total);this.out.step(total,this.reduced);let s:Shot;
  if(this.finale)s=this.finale.shot(this.camera.aspect<.85);
  else{
   const crew=!this.canDrive||(this.phase==='stage'||this.phase==='store')&&this.still>IDLE;this.watch=Math.max(0,Math.min(1,this.watch+(crew?1:-2)*total/.9));const u=this.watch*this.watch*(3-2*this.watch);
   if(u===0)s=this.machineShot();else{s=this.crewShot();if(u<1){const m=this.machineShot();s={eye:m.eye.lerp(s.eye,u),target:m.target.lerp(s.target,u),fov:lerp(m.fov,s.fov,u)};}}
   /* In the seat the forklift itself shows the hands and not the body. */if(this.view!=='cab'||u>.5)this.fork.setOperatorVisible(true);
  }
   // The sun's shadows go where the picture is.
   const o=this.finale||!this.canDrive?s.target:this.motion.pose;this.middle.set(o.x,0,o.z);
  this.camera.position.copy(s.eye);this.camera.lookAt(s.target);this.camera.fov=s.fov;this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();
  this.pointTheWay();
 }
 /** Real time, in small steps, whoever has the job: see src/plant/picture-time.ts. On a shorter clock the lorry
  * crawled in for minutes and START looked broken. */
 update(dt:number,rawDt=dt){
  if(this.dead)return;const total=pictureTime(rawDt,!this.theirs&&!this.turn.on&&this.canDrive&&'machine');let gone=0;
  this.turn.run(total,d=>{this.step(d);gone+=d;return !this.dead;},()=>this.theirs);if(this.dead)return;
  const crew=this.yard.crew,p=this.motion.pose;
  this.fork.sync(p,gone,undefined,this.input);if(this.canDrive)this.fork.sound(total,p,this.input);
  this.hum('machine.artic_pull',this.phase==='depart'&&!this.away||this.phase==='opening'&&!crew.lorry.here,.65);this.hum('machine.tail_lift',crew.lifting,.6);this.hum('kit.pallet_jack',crew.rolling.some(Boolean),.45);
  this.finale?.turn.update(total);this.draw(total,this.finale?total:gone);this.skipper.shown=!!this.finale&&!this.over;
  this.carryView+=((this.motion.carrying?1:0)-this.carryView)*Math.min(1,gone*3);
  this.look(total);this.root.dataset.at=[p.x,p.z,p.heading,p.speed,p.steer,p.fork,Number(this.motion.carrying),this.back.sense,this.time].map(v=>+v.toFixed(4)).join();this.quality.frame();this.site3d.frame(this.camera,this.middle,shadeOf([...this.yard.solids(),this.forkBox()]));this.root.dataset.rendered='true';
  if(this.time-this.lastPublish>.1){this.lastPublish=this.time;this.publish();}
 }
 destroy(){if(this.dead)return;this.dead=true;this.chat.destroy();this.finale?.dispose();this.crewBoard.dispose();this.workLeases.clear();this.orderLeases.clear();this.abort.abort();this.observer.disconnect();this.stopLoops();this.fork.dispose();this.cast.dispose();this.quality.end();this.site3d.dispose();this.audio.setAmbience(null,{fade:.2});disposePlantTree(this.scene);this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();}
}

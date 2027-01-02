import {onResize} from '../render/on-resize';
import {siteLit} from '../render/day-look/site-lit';
import {inSteps,pictureTime} from '../plant/picture-time';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {markCrew} from '../venues/creative-career';
import * as T from 'three';
import {facingTo,turnTowards} from './crew-turn';
import {makeMojoCrew} from './mojo-crew-actor';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewTemplate} from '../render/crew-skin';
import {OLD_FIGURE} from '../render/person-size';
import {crewBeat} from './mojo-motion';
import {attachSoloKit,soloBodyClearance,soloCarryOrientation,soloGripAt,soloKit,soloYaw,SOLOCARRY,type SoloGrip,type SoloGripProfile} from './solo-carry';
import {PedestrianActors} from '../render/pedestrian-actors';
import {pedCarryRoute,pedMarkFacing} from './ped-carry-route';
import {ALL_JOBS,type Job,type JobId,type Kind,type Slot} from './barrier-lines';
import {LineHand} from './line-hand';
import {PED_PICK_UP_CREW,PedPickUp} from './ped-pick-up';
import {fenceClipArt,logisticsArt} from './logistics-art';
import {MET_RACK,MetStillageCrew,metSolid} from './met-stillage';
import {PIT_CREW_KIT,PIT_DOLLY,PitSectionCrew} from './pit-section-crew';
import type {Script} from './section-carry';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import {trainingKitArt} from './training-kit-art';
import {loadFleetGlb,type FleetGlb} from '../render/fleet-glb';
import {PedDirectStockScene,pedBay} from './ped-direct-stock-scene';
import {HERAS_BEGINNER,beginnerHerasInventory,herasInventoryContact,herasFootSolid,herasGripTargets,herasWristError,herasSeating,herasPanelCarryRoute,herasTurnYaw,herasCarryGait,type HerasCarryStage} from './heras-crew-art';
import {compactBarrierVenue} from './barrier-venues';
import {SITE_CAMERA,barrierYard,buildBarrierYard,kitCaseX} from './barrier-yard';
import {CrowdFigures,crowdFigure,type CrowdFigure} from './pit-audience';
import {DELIVERY_FROM,DELIVERY_TO,DeliveryBuggy,StageShow} from './barrier-finale';
import {briefly,loadYardDressing,yardLight} from '../site-service/event-yard';
import {siteFocus,type ViewBox} from '../site-service/site-view';
import {disposePlantTree,loadPlantArt} from '../plant/native-plant';
import { addBox, addCylinder } from '../forklift/forklift-rigs';
import { kitModel, loadKitModels } from '../truss/kit-models';
import type { AudioEngine } from '../game/audio';
import {CrewChat} from '../game/crew-chat';
import {JobSound} from '../game/job-sound';
import './barrier-shift.css';
import {LogisticsShift,preloadLogistics} from './logistics-shift';
import {PitTeamShift,preloadPitTeam} from './pit-team-shift';
import {WorkingSiteShift,preloadWorkingSite} from './working-site-shift';
import {BARRIER_TIERS,BARRIER_MISSIONS} from './barrier-career';
import {nextShiftTowards,readBarrierCareer} from './barrier-career-state';
import {PedEntryShift,preloadPedEntry} from './ped-entry-shift';
import {PED_ENTRY_ID,pedEntryDone,pedEntryUnlocked} from './ped-entry-plan';
import {ENTRANCE_THUMBNAILS} from '../festival/entrance-kit';
import {capstoneDone,finalMojoDone,markFinalMojo} from './capstone-plan';
import {readSite} from './working-site-plan';
import {ArticUnloadShift,preloadArtic} from './artic-unload-shift';
import {ARTIC_JOBS,articDone,type ArticJob} from './artic-unload-state';
import {LOGISTICS_JOBS,logisticsDone,type LogisticsJob} from './logistics-plan';
import {KIT_COMPONENT_THUMBNAILS,KIT_MODEL_URLS,type KitModelId} from '../truss/kit-bench';
import {barrierKey,barrierOrientation,readBarrierProgress,recordBarrierProgress,validBarrierPlacement,type BayChoice} from './barrier-progression';
import {JobQuality} from '../render/job-quality';
import {weldStatic,welded} from '../render/scene-performance';

const RACK = new T.Vector3(-3.4,0,2.8);
const NUMBER:Record<number,string>={4:'four',5:'five',7:'seven'};
const KIND:Record<Kind,string>={ped:'barrier',mojo:'Pit barrier',met:'Met',chapter:'Chapter 8',heras:'Heras panel',foot:'Heras foot'};
const THUMB={ped:'review-ped-barrier',mojo:'pit-straight-1m',chapter:'review-chapter-8',met:'review-met-barrier',heras:'heras_fence'} as const;
const MODEL={chapter:'review-chapter-8'} as const;
/** Art the single-crew shifts draw. The list of shifts is only buttons, so it never waits for these. */
const SHIFT_ART:readonly KitModelId[]=['review-chapter-8','pa-flown-array-box','pa-ground-sub','led-cabinet-500','light-moving-profile','review-ped-barrier'];
/** Extra models a family needs, loaded when one of its shifts opens. */
const JOB_KIT:Partial<Record<JobId,readonly KitModelId[]>>={mojo:PIT_CREW_KIT,met:['review-met-barrier','review-met-stillage']};
const STAGE_LAMPS=[-1.5,-.5,.5,1.5] as const;
const STAGE_MODELS=['pa-flown-array-box','pa-ground-sub','led-cabinet-500','light-moving-profile'] as const;

const GUESTS_FROM=9.6,GUEST_PACE=1.75,GATE_Z=-5.05, LANE=-.48, TAU=Math.PI*2;
const ease=(n:number)=>n*n*(3-2*n);
const up=new T.Vector3(0,1,0);
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const white='#c9d5d6', blue='#1f3050', yellow='#ffcc48';
export type Person={root:T.Group;legs:T.Group[];arms:T.Group[]};
type SoloMove={pickup:SoloGrip;drop:SoloGrip;profile:SoloGripProfile;phase:'approach'|'lift'|'carry'|'setdown'|'retreat';elapsed:number;travel:number;fromYaw:number;toYaw:number;maxError:number;samples:number;minBodyClearance:number;orientation:ReturnType<typeof soloCarryOrientation>;reach:number;maxWristError:number;herasRoute?:{stages:HerasCarryStage[];index:number;elapsed:number;start:T.Vector3};};
type Move={index:number;t:number; panel:T.Group; from:T.Vector3; to:T.Vector3; reverse:boolean; length:number; crewStart:T.Vector3[];solo?:SoloMove;run?:Script};

/** `size` is only for scenes that are not in metres. */
export function human(top:string, skin:string, crew=false, size=OLD_FIGURE):Person {
 const root=new T.Group(), legs:T.Group[]=[], arms:T.Group[]=[];
 const mesh=(g:T.Group,geo:T.BufferGeometry,p:[number,number,number],color:string)=>{
  const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.75}));m.position.set(...p);m.castShadow=true;g.add(m);return m;
 };
 const ink='#26364b';
 mesh(root,new T.CapsuleGeometry(.24,.22,4,10),[0,.93,0],top).scale.set(1,.93,.64);
 if(crew){
  addBox(root,[.34,.055,.32],[0,.86,0],white);
  for(const x of [-.118,.118])addBox(root,[.043,.27,.31],[x,1.01,0],white);
 }
 mesh(root,new T.SphereGeometry(.185,12,8),[0,1.34,.015],skin).scale.y=1.1;
 if(crew){mesh(root,new T.SphereGeometry(.195,12,8,0,TAU,0,Math.PI/2),[0,1.39,.015],yellow);addBox(root,[.39,.043,.34],[0,1.389,.053],yellow);}
 else mesh(root,new T.SphereGeometry(.186,12,8,0,TAU,0,Math.PI/2),[0,1.38,.008],'#453128');
 for(const x of [-.12,.12]){
  const leg=new T.Group();leg.position.set(x,.70,0);legs.push(leg);root.add(leg);
  mesh(leg,new T.CapsuleGeometry(.083,.36,4,7),[0,-.24,0],ink);
  addBox(leg,[.17,.124,.263],[0,-.63,.046],'#303033',{rough:.95});
  const arm=new T.Group();arm.position.set(x*2.13,1.12,0);arms.push(arm);root.add(arm);
  mesh(arm,new T.CapsuleGeometry(.059,.24,4,7),[0,-.164,.018],top);
  mesh(arm,new T.SphereGeometry(.068,8,6),[0,-.33,.037],skin);
 }
 root.scale.setScalar(size);return {root,legs,arms};
}
export function pose(p:Person,t:number,carry=false){
 p.legs.forEach((g,i)=>{g.rotation.x=Math.sin(t+(i?Math.PI:0))*.34;});
 p.arms.forEach((g,i)=>{g.rotation.x=carry?-1.05:-Math.sin(t+(i?Math.PI:0))*.24;});
}
function panelArt(piece:Slot,canonicalHeras=false):T.Group {
 if(canonicalHeras&&(piece.kind==='heras'||piece.kind==='foot'))return beginnerHerasInventory(piece.kind);
 if(piece.kind==='ped'||piece.kind==='heras'||piece.kind==='foot')return trainingKitArt(piece.kind,piece.width);
 if(piece.kind==='mojo'||piece.kind==='met')throw new Error('This kit has its own crew and stock art');
 const g=kitModel(MODEL[piece.kind])!.clone(true);
 const b=new T.Box3().setFromObject(g),size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());
 g.position.sub(new T.Vector3(center.x,b.min.y,center.z));
 const p=new T.Group();p.add(g);
 if(size.z>size.x)p.rotation.y=Math.PI/2;
 const wrap=new T.Group();wrap.add(p);wrap.scale.setScalar(piece.width/Math.max(size.x,size.z,.01));
 return wrap;
}
/** Who does the work, in the order of the figures: the two who are heard in it. */
/** How much further back the little stage stands than it was drawn. */
const PIT_ROOM=.45;
const PAIR=['terry','jake'] as const;
/** The four who come in to help put the peds away. The rigger is on the forklift. */
const PICK_UP_CREW=['jake','colin','lee','rosa'] as const;
/** What the hands do at the last joint of a kit, and how high up. */
const FIX:Record<JobId,{label:string;height:number}>={ped:{label:'Hook it back on',height:.95},mojo:{label:'Tighten this bolt',height:1.12},chapter:{label:'Link it up again',height:.85},met:{label:'Fix this one',height:1.05},heras:{label:'Tighten this clip',height:1.3}};
/** Clips sit well up the uprights, as in the Toilet Compound. */
const CLIP_Y=HERAS_BEGINNER.panelSeatY+1.43,BAG_HOME=new T.Vector3(-5.2,0,5.4);
class BarrierJob {
 readonly root:HTMLElement;
 private scene=new T.Scene();
 private camera=new T.PerspectiveCamera(46,1,.1,110);
 private renderer:T.WebGLRenderer;
 private view:HTMLElement;
 private pick:HTMLButtonElement;
 private target:HTMLButtonElement;
 private undo:HTMLButtonElement;
 private exit:HTMLButtonElement;
 private restart:HTMLButtonElement;
 private progress:HTMLElement;
 private comms:HTMLElement;
 private crew:ReturnType<typeof makeMojoCrew>;private readonly cast:CrewCast;
 private pit?:PitSectionCrew;private met?:MetStillageCrew;private gripWorst=0;private gripSamples=0;private clearLeast=Infinity;
 private stageKit:T.Group[]=[];
 private closeView=false;
 private guests:CrowdFigures;private visitors:{root:T.Group;figure:CrowdFigure}[]=[];private show?:StageShow;
 private stack:T.Group[]=[];
 /** Where the job's stock stands. */
 private get stockAt(){return this.pit?new T.Vector3(PIT_DOLLY.x,0,PIT_DOLLY.z):this.met?new T.Vector3(MET_RACK.x,0,MET_RACK.z):this.directPed?.bay??RACK;}
 private fitted:T.Group[]=[];
 private guide=new T.Group();
 private gate:T.Group[]=[];
 private gateLamp:T.Mesh;
 private stageLights:T.Mesh[]=[];
 private directPed?:PedDirectStockScene;
 private preparedPed:number|null=null;
 private directStamp='';
 private move?:Move;
 private walkBack?:{from:T.Vector3[];t:number;duration:number};
 private pedestrians=new PedestrianActors();
 private selected=false;
 private bay:BayChoice|null=null;
 private orientation:'along'|'cross'='along';
 private inspection=false;
 /** The last job on a Heras fence: a clip on every joint. */
 private clipping=false;private clipped=0;
 private line?:LineHand;private clipArt:T.Group[]=[];private bag?:T.Group;private lineRun?:{run:Script;done:()=>void;both?:boolean};
 private pickUp?:PedPickUp;private helpers:ReturnType<typeof makeMojoCrew>[]=[];private helpersReady?:Promise<void>;
 private striking=false;
 private finished=false;
 private correction='';
 private challengeControls:HTMLElement;
 private challengeMessage:HTMLElement;
 private dragPointer:number|null=null;
 private ghost=new T.Mesh(new T.BoxGeometry(1,.9,.16),new T.MeshBasicMaterial({color:0x80e8ff,wireframe:true,transparent:true,opacity:.75}));
 private ray=new T.Raycaster();
 private ground=new T.Plane(new T.Vector3(0,1,0),0);
 private open=false;
 private get canonicalHeras(){return this.job.id==='heras'&&!this.job.level;}
 private time=0;
 private abort=new AbortController();
 private observer:ResizeObserver;
 private readonly chat:CrewChat<'barrier'>;
 private readonly sound:JobSound;private buggyAt=DELIVERY_FROM;
 constructor(host:HTMLElement,private audio:AudioEngine,private onExit:()=>void,private job:Job,private directFork?:FleetGlb,dressing?:Promise<T.Group>,private delivery?:DeliveryBuggy,people:readonly (CrewTemplate|null)[]=[],private driver?:T.Group){
  this.sound=new JobSound(audio);this.chat=new CrewChat(audio,'barrier');
  const venue=compactBarrierVenue(job.id,job.level??1);
  this.crew=makeMojoCrew('crew',job.id==='mojo'?2:1);this.cast=new CrewCast(audio);this.crew.actors.forEach((a,i)=>this.cast.add(PAIR[i],a,people[i]??null));
  this.root=document.createElement('section');this.root.className='bc-shift';this.root.dataset.job=barrierKey(job.id,job.level??1);this.root.dataset.crewCount=String(this.crew.actors.length);this.root.dataset.kitArt=job.id==='mojo'?'articulated-pit':job.id==='ped'||job.id==='heras'?'detailed-native':'review-glb';this.root.dataset.venue=venue.id;this.root.dataset.venueScale=String(venue.scale);this.root.dataset.venueProfile=venue.profile;this.root.dataset.stockCount=String(job.slots.length);if(directFork)this.root.dataset.kitArt='canonical-direct-ped';
  this.root.innerHTML='<header class="bc-head"><div><small>LOAD OUT / '+venue.name+'</small><h2>'+job.title+'</h2></div><button data-bc="exit" aria-label="Back to shifts">Shifts</button></header><div class="bc-view" data-testid="barrier-view"><div class="bc-hud"><span>'+(this.crew.actors.length===1?'1 CREW · SOLO JOB':'2 CREW · WORKING TOGETHER')+'</span><button type="button" data-bc="camera" aria-pressed="false">Crew view</button></div></div><footer class="bc-footer"><div class="bc-brief"><small data-testid="barrier-count" aria-live="polite"></small><p data-testid="barrier-comms" aria-live="polite"></p></div><div class="bc-action-row"><button class="bc-primary" data-bc="pick">Pick up barrier</button><button class="bc-primary" data-bc="fit" hidden>Put it in place</button><button data-bc="undo" hidden>Undo</button><button data-bc="replay" hidden>Play again</button></div></footer><div class="bc-challenge" hidden><div class="bc-challenge-actions"></div><p class="bc-challenge-message" aria-live="polite"></p></div>';
  this.view=this.root.querySelector('.bc-view')!;
  if(job.level)this.root.insertBefore(this.root.querySelector('.bc-challenge')!,this.root.querySelector('.bc-footer'));
  this.pick=this.root.querySelector('[data-bc="pick"]')!;
  this.target=this.root.querySelector('[data-bc="fit"]')!;
  this.undo=this.root.querySelector('[data-bc="undo"]')!;
  this.exit=this.root.querySelector('[data-bc="exit"]')!;
  this.restart=this.root.querySelector('[data-bc="replay"]')!;
  this.progress=this.root.querySelector('[data-testid="barrier-count"]')!;
  this.comms=this.root.querySelector('[data-testid="barrier-comms"]')!;
  this.challengeControls=this.root.querySelector('.bc-challenge-actions')!;this.challengeMessage=this.root.querySelector('.bc-challenge-message')!;
  this.root.querySelector<HTMLElement>('.bc-challenge')!.hidden=!job.level;
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'outdoors');
  this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;
  this.renderer.domElement.setAttribute('aria-label','3D '+job.kit+' · '+job.title);
  this.view.prepend(this.renderer.domElement);host.append(this.root);
  this.renderer.toneMappingExposure=1.25;
  const yard=barrierYard(job.id,job.level??1,venue);const light=yardLight(this.scene,yard.light,this.renderer);this.quality=new JobQuality('barrier',this.renderer,this.scene,1.65,()=>this.resize());
  const setting=buildBarrierYard(yard,venue);this.scene.add(welded(setting));this.root.dataset.venueArt=String(setting.userData.venuePieces);
  void dressing?.then(props=>{if(this.abort.signal.aborted)disposePlantTree(props);else this.scene.add(welded(props));});
  const base=(size:[number,number,number],pos:[number,number,number],col:string)=>addBox(this.scene,size,pos,col,{shadow:false});
  const gateStructure=new T.Group();this.scene.add(gateStructure);
  for(const x of [-2.18,1.18]){
   addBox(gateStructure,[.29,.18,.41],[x,.09,GATE_Z],'#414c5b');
   addBox(gateStructure,[.18,2.39,.20],[x,1.19,GATE_Z],blue);
   addBox(gateStructure,[.25,.075,.25],[x,2.07,GATE_Z],yellow);
  }
  addBox(gateStructure,[3.6,.37,.25],[-.50,2.26,GATE_Z],blue);
  const board=document.createElement('canvas');board.width=768;board.height=86;
  const ctx=board.getContext('2d')!;ctx.fillStyle='#172743';ctx.fillRect(0,0,768,86);
  ctx.fillStyle=yellow;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 45px system-ui';ctx.fillText(job.id==='ped'?(job.level===3?'STADIUM ENTRY':'VENUE ENTRY'):job.sign,384,46);
  const tex=new T.CanvasTexture(board);tex.colorSpace=T.SRGBColorSpace;
  const sign=new T.Mesh(new T.PlaneGeometry(3.43,.335),new T.MeshBasicMaterial({map:tex}));
  sign.position.set(-.5,2.257,GATE_Z+.132);gateStructure.add(sign);
  this.gateLamp=addBox(gateStructure,[.20,.16,.12],[1.18,1.86,GATE_Z+.11],'#eea63b');
  for(const [x,dir] of [[-2.08,1],[1.08,-1]]){
   const g=new T.Group();g.position.set(x,.055,GATE_Z);
   for(const y of [.235,.91])addBox(g,[1.5,.063,.069],[dir*.75,y,0],white,{metal:.48});
   for(let k=0;k<7;k++)addBox(g,[.044,.68,.049],[dir*(.045+k*.23),.57,0],white,{metal:.42});
   addBox(g,[.22,.095,.107],[dir*1.40,.83,.008],yellow);
   this.gate.push(g);gateStructure.add(g);
  }
  const before=new Set(this.scene.children);
  if(job.id==='mojo'){
   gateStructure.visible=false;
   const stageKit=(id:typeof STAGE_MODELS[number],x:number,y:number,z:number,w:number,h:number,d:number)=>{
    const model=kitModel(id)!.clone(true),b=new T.Box3().setFromObject(model),size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());model.position.sub(new T.Vector3(center.x,b.min.y,center.z));
    const group=new T.Group();group.add(model);group.scale.setScalar(Math.min(w/Math.max(.001,size.x),h/Math.max(.001,size.y),d/Math.max(.001,size.z)));group.position.set(x,y,z);this.scene.add(group);this.stageKit.push(group);
   };
   const tube=(a:T.Vector3,b:T.Vector3,r=.035)=>{const delta=b.clone().sub(a);const m=addCylinder(this.scene,r,delta.length(),a.clone().add(b).multiplyScalar(.5).toArray() as [number,number,number],'#acb7bc',{seg:7});m.quaternion.setFromUnitVectors(up,delta.normalize());};

   addBox(this.scene,[5.2,.46,2.55],[0,.23,-3.48],'#20282e');
   for(let i=0;i<5;i++)addBox(this.scene,[1.02,.06,2.48],[-2.08+i*1.04,.475,-3.48],'#39444d');
   for(const x of [-2.25,2.25]){
    for(const dx of [-.15,.15])for(const dz of [-.15,.15])tube(new T.Vector3(x+dx,.45,-4.55+dz),new T.Vector3(x+dx,3.30,-4.55+dz));
    for(let y=.52;y<3.25;y+=.38)for(const z of [-4.70,-4.40])tube(new T.Vector3(x-.15,y,z),new T.Vector3(x+.15,y+.37,z),.026);
    for(let i=0;i<3;i++)stageKit('pa-flown-array-box',x,1.12+i*.44,-3.7,.61,.44,.58);
    stageKit('pa-ground-sub',x,.48,-3.2,.72,.58,.67);
   }
   for(const y of [3.12,3.42])for(const z of [-4.70,-4.40])tube(new T.Vector3(-2.4,y,z),new T.Vector3(2.4,y,z));
   for(let i=0,x=-2.4;i<10;i++,x+=.48)for(const z of [-4.70,-4.40])tube(new T.Vector3(x,3.12,z),new T.Vector3(x+.48,3.42,z),.025);
   for(const x of STAGE_LAMPS){
    stageKit('light-moving-profile',x,2.71,-4.25,.39,.44,.4);
    this.stageLights.push(addBox(this.scene,[.19,.19,.035],[x,2.85,-3.99],'#40516b'));
   }
   for(let row=0;row<2;row++)for(let col=0;col<7;col++)stageKit('led-cabinet-500',-1.5+col*.5,.65+row*.50,-4.5,.50,.50,.14);
   const scr=new T.Mesh(new T.PlaneGeometry(3.4,.65),new T.MeshBasicMaterial({map:tex}));scr.position.set(0,1.13,-4.30);this.scene.add(scr);
   // Room in the pit for somebody to do the bolts from the stage side.
   for(const o of this.scene.children)if(!before.has(o)&&o!==this.delivery?.root)o.position.z-=PIT_ROOM;
  }
  if(job.id==='chapter'){
   for(let x=-1.9;x<1.0;x+=.52)base([.28,.018,3.95],[x,.035,-.2],'#dedad1');
   for(const x of [-2.68,1.78]){addBox(this.scene,[.13,1.3,.13],[x,.65,-3.3],white);addBox(this.scene,[.27,.58,.25],[x,1.44,-3.3],blue);this.stageLights.push(addBox(this.scene,[.18,.18,.07],[x,1.5,-3.15],'#e19a46'));}
  }
  if(job.id==='met'||job.id==='heras'){
   for(const x of kitCaseX(job.id,job.level??1))for(const z of [-.55,1.15])addBox(this.scene,[.81,.085,.81],[x,.043,z],'#a98c54');
   if(this.delivery)this.scene.add(this.delivery.root);
  }
  // The stage and its kit stand still for the whole shift; only their lamps change.
  weldStatic(this.scene.children.filter(o=>!before.has(o)&&o!==this.delivery?.root),this.scene,new Set(this.stageLights));
  // Only the job's counted stock is on the carrier. Modern pit sections
  // fold and unfold independently, using the same artwork as the flagship.
  if(this.directFork){const canonical=kitModel('review-ped-barrier');if(!canonical)throw new Error('Approved individual PED art unavailable');this.directPed=new PedDirectStockScene(this.scene,canonical,this.directFork,this.audio,job.slots.length,pedBay(job.level??1),people[2]??null);this.root.dataset.driver=this.directPed.driverName;this.stack=[...this.directPed.panels];}
  else if(job.id==='mojo'){this.pit=new PitSectionCrew({...this.crewDeps(),actors:this.crew.actors},job.slots.map(q=>({x:q.pos.x,z:q.pos.z,yaw:q.yaw})));this.stack=[...this.pit.sections].reverse();}
  else if(job.id==='met'){this.met=new MetStillageCrew({...this.crewDeps(),actor:this.crew.actors[0]},job.slots.map(q=>({x:q.pos.x,z:q.pos.z,yaw:q.yaw})));this.stack=[...this.met.barriers].reverse();}
  else for(const piece of [...job.slots].reverse()){
   const m=panelArt(piece,this.canonicalHeras);
   if(this.canonicalHeras)m.userData.herasInstanceId=barrierKey(job.id,job.level??1)+':'+(job.slots.indexOf(piece)+1);
   this.stack.push(m);this.scene.add(m);
  }
  const racked=!this.directPed&&!this.pit&&!this.met;
  if(racked){
  const rack=new T.Group();rack.position.copy(RACK);this.scene.add(rack);
  const rw=job.id==='heras'?3.25:2.58,rd=job.id==='heras'&&job.level===3?2.75:2.50,rackHeight=.78,rackColor='#366586';
  for(const x of [-rw/2+.055,rw/2-.055]){
   addBox(rack,[.09,.11,rd],[x,.075,.54],rackColor,{metal:.55});
   for(const z of [-rd/2+.54,rd/2+.54]){addBox(rack,[.095,rackHeight,.095],[x,rackHeight/2,z],rackColor,{metal:.55});addBox(rack,[.14,.065,.14],[x,rackHeight+.01,z],'#a6b6bb',{metal:.55});}
  }
  for(const z of [-rd/2+.54,rd/2+.54])addBox(rack,[rw,.09,.09],[0,.075,z],rackColor,{metal:.55});
  }
  // Kerb marks either side of a bay the stock is lifted straight out of.
  if(racked||this.directPed)for(const x of [-1.18,1.18].map(d=>d+this.stockAt.x)){
   addBox(this.scene,[.06,.10,1.20],[x,.065,2.98],yellow);
   addBox(this.scene,[.16,.11,.14],[x,.07,3.50],blue);
  }
  for(const z of (job.id==='mojo'?[]:job.id==='ped'?[-2.6]:[-2.6,.7,3.7])){
   const flagX=this.directPed?this.stockAt.x-1.9:-5.3;
   addCylinder(this.scene,.05,2.35,[flagX,1.175,z],white,{seg:8});
   addBox(this.scene,[.57,.38,.025],[flagX+.29,2.11,z],z===.7?'#edaa40':'#275d7a');
  }
  this.crew.actors.forEach(a=>this.scene.add(a.root));this.scene.add(this.guide,this.ghost);if(job.id==='heras')this.fenceKit();this.ghost.visible=false;this.restock();
  for(const s of job.slots)for(const q of [-.32,0,.32]){
   const mark=addBox(this.scene,[s.width*.15,.018,.052],[s.pos.x+Math.cos(s.yaw)*s.width*q,.021,s.pos.z-Math.sin(s.yaw)*s.width*q],'#e6bb57',{shadow:false});mark.rotation.y=s.yaw;
  }
  addBox(this.guide,[.44,.022,2.21],[0,.027,0],'#eab53b',{shadow:false});
  for(const z of [-1.06,1.06])addBox(this.guide,[.64,.028,.10],[0,.042,z],'#fff1a3',{shadow:false});
  for(const x of [-.29,.29])addBox(this.guide,[.052,.027,2.16],[x,.041,0],'#fff1a3',{shadow:false});
  this.guests=new CrowdFigures(job.id==='mojo'?12:6,i=>i);this.scene.add(this.guests.root);if(job.id==='mojo')this.show=new StageShow(this.scene,light,STAGE_LAMPS);
  for(let i=0;i<(job.id==='mojo'?12:6);i++)this.visitors.push({root:new T.Group(),figure:crowdFigure(i)});
  this.observer=onResize(()=>this.resize());this.observer.observe(this.view);this.observer.observe(this.root.querySelector('.bc-footer')!);this.observer.observe(this.root.querySelector('.bc-challenge')!);this.resize();
  this.root.addEventListener('click',e=>{
   const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-bc]');if(!b||b.disabled)return;
   if(b===this.exit){this.onExit();return;}
   if(b===this.restart){this.reset();return;}
   if(b.dataset.bc==='camera'){this.closeView=!this.closeView;b.textContent=this.closeView?'Site view':'Crew view';b.setAttribute('aria-pressed',String(this.closeView));this.frameCamera();return;}
   if(this.move||this.lineRun)return;
   if(this.directPed&&this.directAction(b))return;
   if(this.lineAction(b,e.detail===0))return;
   const challenge=b.dataset.challenge;
   if(challenge){
    if(challenge==='bay'){this.bay=b.dataset.bay as BayChoice;this.correction='';}
    if(challenge==='turn'){this.orientation=this.orientation==='along'?'cross':'along';this.correction='';}
    this.sync();return;
   }
   if(this.open||this.finished||this.inspection||this.clipping||this.striking)return;
   if(b===this.pick){this.selected=true;this.bay=null;this.orientation='along';this.correction='';this.audio.play('pickup');this.sync();if(e.detail===0)(this.job.level?this.challengeControls.querySelector('button'):this.target)?.focus();}
   if(b===this.target&&this.selected){if(this.job.level){const next=this.job.slots[this.fitted.length];const issue=validBarrierPlacement(this.bay,this.orientation,next.yaw,next.kind);if(issue){this.correction=issue;this.audio.play('invalid');this.sync();return;}}this.start(false,e.detail===0);}
   if(b===this.undo){
    if(this.selected){this.selected=false;this.sync();if(e.detail===0)this.pick.focus();}
    else if(this.fitted.length)this.start(true,e.detail===0);
   }
  },{signal:this.abort.signal});
  if(job.level){
   const canvas=this.renderer.domElement;canvas.style.touchAction='none';
   canvas.addEventListener('pointerdown',e=>{if(!this.selected||this.move||this.inspection||this.clipping||this.striking)return;this.dragPointer=e.pointerId;canvas.setPointerCapture(e.pointerId);this.moveGhost(e);},{signal:this.abort.signal});
   canvas.addEventListener('pointermove',e=>{if(this.dragPointer===e.pointerId)this.moveGhost(e);},{signal:this.abort.signal});
   canvas.addEventListener('pointerup',e=>{if(this.dragPointer!==e.pointerId)return;this.moveGhost(e);this.dragPointer=null;const next=this.job.slots[this.fitted.length];const close=Math.hypot(this.ghost.position.x-next.pos.x,this.ghost.position.z-next.pos.z)<.65;this.ghost.visible=false;
    this.bay=close?'build':Math.abs(this.ghost.position.x-LANE)<1.5?'lane':'wrong';
    const issue=validBarrierPlacement(this.bay,this.orientation,next.yaw,next.kind);
    if(issue){this.correction=issue;this.audio.play('invalid');this.sync();return;}this.start(false,false);
   },{signal:this.abort.signal});
   canvas.addEventListener('pointercancel',()=>{this.dragPointer=null;this.ghost.visible=false;},{signal:this.abort.signal});
  }
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();this.onExit();}},{signal:this.abort.signal});
  this.sync();
  this.audio.requestVoice([this.job.level?'gaffer.festival.plan':'gaffer.barrier.'+this.job.id+'_intro'],{force:true});this.chat.at('begin',()=>!this.open);
 }
 /** Bag of clips by the rack and the rattle gun that goes with it (rules 18 and 19). */
 private fenceKit(){
  this.bag=logisticsArt('heras-clip-bag');this.bag.scale.setScalar(.8);this.scene.add(this.bag);this.bag.position.copy(BAG_HOME);
  if(this.driver){this.driver.visible=false;this.scene.add(this.driver);}
 }
 /** Everything done by hand along the line: clips, the walk, and taking it down. */
 private lineAction(b:HTMLButtonElement,keyboard:boolean):boolean{
  if(b!==this.pick&&b!==this.target)return false;
  if(this.clipping){if(b===this.pick)this.clipNext();return true;}
  if(this.inspection){const line=this.line!;this.correction='';
   if(b===this.pick){const ended=line.at===line.joints.length-1,k=ended?0:line.at+1;this.play(line.walk(k),()=>{});}
   else if(line.at===line.loose)this.play(line.tighten(this.pit?()=>this.pit!.tighten(line.joints[line.loose].b):undefined),()=>{this.inspection=false;this.completeBuild();this.homeWalk();},!!this.pit);
   else{this.correction='That one is solid. Walk on to the next.';this.audio.play('invalid');this.sync();}
   return true;}
  if(this.open&&b===this.pick&&!this.directPed){this.beginStrike();return true;}
  if(this.striking&&b===this.pick&&!this.directPed){if(this.laneBusy)return true;if(this.job.id==='heras'&&this.clipped)this.unclip();else this.start(true,keyboard);return true;}
  return false;
 }
 private play(run:Script,done:()=>void,both=false){run.next();this.lineRun={run,done,both};if(both)this.walkBack=undefined;this.sync();}
 private newLine(){
  this.line?.settle();const clips=this.bag?{art:this.clipArt,bag:this.bag,tool:this.driver??null,y:CLIP_Y}:undefined;
  this.line=new LineHand({actor:this.crew.actors[0],audio:this.audio,still:reduce,height:FIX[this.job.id].height,clips,beat:stage=>{this.root.dataset.crewAction=stage;},
   move:(a,to,solids,budget)=>this.pedestrians.move(a.root,to,solids,budget),
   solids:()=>[...this.pedestrianSolids(),...this.wholeRack(),...this.line?.bagSolids()??[],...this.crew.actors.slice(1).map(a=>({id:'mate',x:a.root.position.x,z:a.root.position.z,halfX:.2,halfZ:.2}))]},
   this.job.slots.map(q=>({x:q.pos.x,z:q.pos.z,yaw:q.yaw,width:q.width,kind:q.kind})),[...this.fitted]);
  if(this.bag&&!this.clipArt.length)for(const _ of this.line.joints){const g=fenceClipArt().root;g.visible=false;this.clipArt.push(g);this.scene.add(g);}
 }
 private clipNext(){
  const line=this.line!,k=this.clipped,last=k===line.joints.length-1,run=function*():Script{yield* line.clip(k);if(last)yield* line.bagHome(BAG_HOME);};
  this.play(run(),()=>{this.clipped++;if(!last)return;this.clipping=false;if(this.job.level)this.startWalk();else{this.completeBuild();this.homeWalk();}});
 }
 /** Clips off first, then the panels, then the feet. */
 private unclip(){
  const line=this.line!,self=this,run=function*():Script{for(let k=line.joints.length-1;k>=0;k--){yield* line.clip(k,true);self.clipped=k;}yield* line.bagHome(BAG_HOME);};
  this.play(run(),()=>{this.homeWalk();});
 }
 private startWalk(){if(!this.line)this.newLine();this.inspection=true;this.line!.loosen();}
 private homeWalk(){this.walkBack={from:this.crew.actors.map(a=>a.root.position.clone().setY(0)),t:0,duration:reduce()?.06:.68};}
 private beginStrike(){
  this.open=false;this.striking=true;this.correction='';if(this.directPed)this.directPed.closing=true;this.guests.root.visible=false;this.gate.forEach(g=>g.rotation.y=0);
  for(const l of this.stageLights){const m=l.material as T.MeshStandardMaterial;m.emissive.set('#000000');m.emissiveIntensity=0;}this.sync();
 }
 /** Four more come in for the peds, so there are five on it (rule 16). Their models load while the gates are open. */
 private bringHelpers(){
  if(!this.helpersReady)this.helpersReady=Promise.all(PICK_UP_CREW.map(id=>loadCrewSkin(id).catch(()=>null))).then(models=>{
   if(this.abort.signal.aborted)return;this.helpers=[makeMojoCrew('crew',2),makeMojoCrew('crew',2)];
   this.helpers.flatMap(h=>h.actors).forEach((a,i)=>{a.root.visible=false;this.scene.add(a.root);this.cast.add(PICK_UP_CREW[i],a,models[i]);});
  });
  return this.helpersReady;
 }
 private startPickUp(){
  void this.bringHelpers().then(()=>{
   if(this.abort.signal.aborted||!this.striking||this.pickUp||this.directPed!.phase!=='work'||!this.fitted.length)return;
   const d=this.directPed!,n=this.stack.length;this.walkBack=undefined;
   this.pickUp=new PedPickUp({actors:[this.crew.actors[0],...this.helpers.flatMap(h=>h.actors)],slots:this.job.slots,bay:d.bay,panel:i=>this.stack[n-1-i],ready:i=>d.readyPosition(n-1-i),still:reduce,
    solids:skip=>this.pedestrianSolids(skip===null?undefined:this.stack[n-1-skip]),move:(a,to,solids,budget)=>this.pedestrians.move(a.root,to,solids,budget),
    landed:i=>this.landed(i),nest:i=>{this.fitted.pop();d.startRepack(n-1-i);this.sync();},idle:()=>d.phase!=='repack'});
   this.root.dataset.crewCount=String(PED_PICK_UP_CREW);this.sync();
  });
 }
 private moveGhost(e:PointerEvent){
  const rect=this.renderer.domElement.getBoundingClientRect(),next=this.job.slots[this.fitted.length];if(!next)return;
  this.ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),this.camera);
  const point=this.ray.ray.intersectPlane(this.ground,new T.Vector3());if(!point)return;
  this.ghost.position.copy(point);this.ghost.position.y=next.kind==='foot'?.08:.45;
  this.ghost.scale.set(next.width,next.kind==='foot'?.12:1,next.kind==='foot'?2:1);this.ghost.rotation.y=this.orientation==='cross'?Math.PI/2:0;this.ghost.visible=true;
  this.ghost.material.color.set(Math.hypot(point.x-next.pos.x,point.z-next.pos.z)<.65?0x8fffaa:0xffb254);
 }
 private rackPosition(i:number):T.Vector3{
 const kind=this.job.slots[this.stack.length-1-i].kind;
 if(kind==='foot')return RACK.clone().add(new T.Vector3((i%2?-.42:.42),0,1.05+Math.floor((i-this.job.slots.filter(x=>x.kind==='heras').length)/2)*(this.job.level===3?.32:.47)));
 return RACK.clone().add(new T.Vector3(0,0,-.3+i*.29));
 }
 private restock(keepCrew=false){
  if(this.pit||this.met){if(!keepCrew)this.crew.actors.forEach((a,i)=>{this.pedestrians.move(a.root,this.crewRest(i),this.pedestrianSolids(),0,true);a.root.position.y=0;a.root.rotation.y=Math.PI;a.pose(0,false,0,0);});return;}
  if(this.directPed){if(!keepCrew){const a=this.crew.actors[0];this.pedestrians.move(a.root,this.directPed.phase==='delivery-ready'?this.directPed.bank:this.directPed.crewRest,this.pedestrianSolids(),0,true);a.root.rotation.y=Math.PI;a.pose(0,false,0,0);}return;}
  for(const [i,m] of this.stack.entries())if(!this.fitted.includes(m)&&m!==this.move?.panel){m.position.copy(this.rackPosition(i));m.rotation.y=0;}
  if(!keepCrew)this.crew.actors.forEach((a,i)=>{this.pedestrians.move(a.root,this.crewRest(i),this.pedestrianSolids(),0,true);a.root.rotation.y=Math.PI;a.pose(0,false,0,0);});
 }
 /** What a kit's own crew script may use of the shift: the same walking rule, sound and progress. */
 private crewDeps(){
  const data=this.root.dataset;
  return {scene:this.scene,audio:this.audio,still:reduce,solids:()=>this.pedestrianSolids(this.move?.panel),move:(a:{root:T.Group},to:T.Vector3,solids:readonly PedestrianSolid[],budget:number)=>this.pedestrians.move(a.root,to,solids,budget),
   beat:(stage:string,travel:number)=>{data.crewAction=stage;data.crewTravel=String(Math.round(travel*100));},held:(on:boolean)=>{data.soloGripActive=String(on);},
   grip:(error:number,clearance:number)=>{this.gripWorst=Math.max(this.gripWorst,error);this.clearLeast=Math.min(this.clearLeast,clearance);this.gripSamples++;Object.assign(data,{soloGripError:error.toFixed(5),soloGripMaxError:this.gripWorst.toFixed(5),soloGripSamples:String(this.gripSamples),soloMinBodyClearance:this.clearLeast.toFixed(5)});}};
 }
 private crewRest(i:number){if(this.directPed)return this.directPed.crewRest.clone();if(this.pit)return this.pit.rest(i);if(this.met)return this.met.rest();return RACK.clone().add(new T.Vector3(this.crew.actors.length===1?0:i?1.02:-1.02,0,this.job.id==='met'||this.job.id==='heras'?2.35:1.78));}
 private reset(){
  this.chat.reset();this.line?.settle();
  this.fitted=[];this.move=undefined;this.walkBack=undefined;this.preparedPed=null;this.directPed?.reset();this.pit?.reset();this.met?.reset();this.selected=false;this.open=false;this.inspection=false;this.clipping=false;this.clipped=0;this.lineRun=undefined;this.line=undefined;this.pickUp=undefined;for(const h of this.helpers)for(const a of h.actors)a.root.visible=false;this.root.dataset.crewCount=String(this.crew.actors.length);for(const g of this.clipArt)g.visible=false;this.bag?.position.copy(BAG_HOME);if(this.driver)this.driver.visible=false;this.striking=false;this.finished=false;this.bay=null;this.orientation='along';this.correction='';this.time=0;
  this.sound.hush();this.gate.forEach(g=>g.rotation.y=0);this.delivery?.place(DELIVERY_FROM);for(const l of this.stageLights){const m=l.material as T.MeshStandardMaterial;m.emissive.set('#000000');m.emissiveIntensity=0;}this.guests.root.visible=false;this.restock();this.sync();this.audio.requestVoice([this.job.level?'gaffer.festival.plan':'gaffer.barrier.'+this.job.id+'_intro'],{force:true});this.pick.focus({preventScroll:true});
 }
 private quality:JobQuality;
 private resize(){
  const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;
  this.renderer.setPixelRatio(this.quality.ratio);this.renderer.setSize(w,h,false);this.frameCamera();this.renderer.render(this.scene,this.camera);
  const foot=this.root.querySelector('.bc-footer')!.getBoundingClientRect().height,challenge=this.root.querySelector('.bc-challenge')!.getBoundingClientRect().height;
  document.documentElement.style.setProperty('--bc-caption-offset',String(Math.round(foot+challenge))+'px');
 }
 private frameCamera(){
  const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;
  const aspect=w/h,tall=aspect<.95,off=new T.Vector3();this.camera.aspect=aspect;
  if(this.closeView){
   const returning=this.walkBack?this.crew.actors.reduce((v,a)=>v.add(a.root.position),new T.Vector3()).multiplyScalar(1/this.crew.actors.length):null;
   const active=this.move?.panel.position??(this.lineRun||this.inspection||this.clipping?this.crew.actors[0].root.position:null)??(this.directPed?.busy?this.directPed.getFocus():null)??returning??(this.selected||this.inspection?this.job.slots[Math.min(this.fitted.length,this.job.slots.length-1)].pos:this.open?(this.canonicalHeras?new T.Vector3(HERAS_BEGINNER.runX,0,0):new T.Vector3(-.55,0,-3.7)):this.stockAt);
   const focus=active.clone().setY(.65);
   // Near enough to read hands and hooks, wide enough for both crew on a narrow phone.
   this.camera.fov=45;off.set(2.4,4.3,7).setLength(Math.max(2.65,2.30/aspect)/Math.tan(T.MathUtils.degToRad(22.5)));
   this.camera.position.copy(focus).add(off);this.camera.lookAt(focus);
  }else{
   // Fit the usable board rather than the empty scenery. Includes the
   // rack, both workers, gates/stage and every advanced drawing slot.
   const boxes:ViewBox[]=[];
   const box=(x0:number,x1:number,z0:number,z1:number,y:number)=>{boxes.push([(x0+x1)/2,(z0+z1)/2,(x1-x0)/2,(z1-z0)/2,y]);};
   const sx=this.stockAt.x;if(this.met)box(-4.7,.3,1.2,4.3,2.1);else box(sx-1.78,sx+1.85,1.9,this.directPed?5.65:this.job.id==='heras'&&this.job.level===3?5.3:4.95,2.1);if(this.directPed)box(sx-.85,sx+.9,-5.1,4.9,2.55);
   if(this.job.id==='mojo'){box(-2.75,2.75,-4.8,-2.1,3.45);box(-2.4,2.6,-1.2,1.4,1.75);}else box(-2.45,1.45,-5.4,-4.6,2.5);
   if(this.job.id==='met'||this.job.id==='heras')box(2.0,this.met&&this.job.level?6.1:4.9,-2,2.8,.8);
   for(const slot of this.job.slots){const dx=Math.abs(Math.cos(slot.yaw))*slot.width/2+.23,dz=Math.abs(Math.sin(slot.yaw))*slot.width/2+.23;box(slot.pos.x-dx,slot.pos.x+dx,slot.pos.z-dz,slot.pos.z+dz,slot.kind==='heras'?2.1:1.3);}
   const view=tall?SITE_CAMERA.tall:SITE_CAMERA.wide;this.camera.fov=view.fov;off.fromArray(view.offset);
   const focus=siteFocus(boxes,off,this.camera.fov,aspect);this.camera.position.copy(focus).add(off);this.camera.lookAt(focus);
  }
  this.camera.updateMatrixWorld();
  this.camera.updateProjectionMatrix();this.align();
 }
 private align(){
  const s=this.job.slots[Math.min(this.fitted.length,this.job.slots.length-1)];
  const p=s.pos.clone().setY(0).project(this.camera);this.view.dataset.targetX=String((p.x*.5+.5)*this.view.clientWidth);this.view.dataset.targetY=String((.5-p.y*.5)*this.view.clientHeight);this.root.dataset.planOrientation=barrierOrientation(s.yaw);
 }
 private keyboardAfterMove=false;
 private start(reverse:boolean,keyboard:boolean){
  const index=reverse?this.fitted.length-1:this.fitted.length, panel=reverse?this.fitted[index]:this.stack[this.stack.length-1-index];
  if(!panel)return;
  const directIndex=this.stack.length-1-index;if(this.directPed&&!reverse&&this.preparedPed!==directIndex)return;
  this.keyboardAfterMove=keyboard;
  this.walkBack=undefined;
  this.root.dataset.crewTravel='0';
  const piece=this.job.slots[index],move:Move={index,t:0,panel,from:panel.position.clone(),to:reverse?(this.directPed?this.directPed.readyPosition(directIndex):this.rackPosition(directIndex)):piece.pos,reverse,length:reduce()?.10:Math.min(3.75,2.5+index*.14),crewStart:this.crew.actors.map(a=>a.root.position.clone())};
  if(this.pit)move.run=reverse?this.pit.strike(index,this.striking):this.pit.build(index);
  else if(this.met){move.run=reverse?this.met.strike(index):this.met.build(index);this.gripWorst=this.gripSamples=0;this.clearLeast=Infinity;Object.assign(this.root.dataset,{soloKit:'met',soloGripActive:'false',soloGripMaxError:'0',soloGripSamples:'0',soloMinBodyClearance:'1'});}
  else if(soloKit(piece.kind)||this.directPed&&piece.kind==='ped'){
   const solids=this.pedestrianSolids(panel),fromYaw=panel.rotation.y,toYaw=reverse?0:piece.yaw,contact=herasInventoryContact(panel),reach=contact?.assetId==='fence_foot'?.46:.40,herasPanel=contact?.assetId==='heras_fence',ped=piece.kind==='ped';
   const stockFacing=herasPanel||ped?Math.PI:undefined,markFacing=herasPanel?Math.PI/2:ped?pedMarkFacing(piece):undefined;
   const sourceFoot=herasFootSolid(panel,'held-foot-pickup',move.from,fromYaw),destFoot=herasFootSolid(panel,'held-foot-drop',move.to,toYaw);
   const pickup=soloGripAt(move.from,fromYaw,sourceFoot?[...solids,sourceFoot]:solids,this.crew.actors[0].root.position,reach,reverse?markFacing:stockFacing);
   const drop=pickup&&soloGripAt(move.to,toYaw,destFoot?[...solids,destFoot]:solids,pickup.root,reach,reverse?stockFacing:markFacing);
   if(!pickup||!drop){this.correction='The crew cannot reach the marked grip. Clear the route and try again.';this.audio.play('invalid');this.sync();return;}
   const orientation=soloCarryOrientation(fromYaw,pickup.facing,toYaw,drop.facing),stages=herasPanel?herasPanelCarryRoute(pickup,drop,fromYaw,orientation.endYaw,reverse,RACK,LANE-.42,solids):ped?pedCarryRoute(pickup,drop,fromYaw,reverse,solids):null;
   if((herasPanel||ped)&&!stages){this.correction='The crew cannot carry this piece through the clear lane.';this.audio.play('invalid');this.sync();return;}
   move.solo={pickup,drop,profile:piece.kind==='ped'?{height:.65,lift:.22,crouch:.08}:contact?{...SOLOCARRY[piece.kind as keyof typeof SOLOCARRY],height:contact.gripHeight}:SOLOCARRY[piece.kind as keyof typeof SOLOCARRY],phase:'approach',elapsed:0,travel:0,fromYaw,toYaw:orientation.endYaw,maxError:0,samples:0,minBodyClearance:Infinity,orientation,reach,maxWristError:0,...stages?{herasRoute:{stages,index:0,elapsed:0,start:pickup.root.clone()}}:{}};
   this.root.dataset.soloKit=piece.kind;this.root.dataset.soloGripActive='false';this.root.dataset.soloGripMaxError='0';this.root.dataset.soloGripSamples='0';this.root.dataset.soloMinBodyClearance='1';if(contact)this.root.dataset.herasWristMaxError='0';
  }
  this.move=move;if(this.directPed&&!reverse)this.preparedPed=null;this.selected=false;this.ghost.visible=false;this.sync();
 }
 private directAction(b:HTMLButtonElement){
  const d=this.directPed!;if(d.busy)return true;
  if(b===this.pick){
   this.walkBack=undefined;
   if(d.phase==='delivery-ready'){d.startDelivery();this.sync();return true;}
   if(d.phase==='release-ready'){d.startRelease();this.sync();return true;}
   if(d.phase==='strap-ready'){d.startStrap();this.sync();return true;}
   if(d.phase==='collect-ready'){d.startCollect();this.sync();return true;}
   if(d.phase==='work'&&this.open){this.beginStrike();void this.bringHelpers();return true;}
   if(d.phase==='work'&&this.striking){this.startPickUp();return true;}
   if(d.phase==='work'&&!this.selected&&!this.inspection){const i=this.stack.length-1-this.fitted.length;if(d.startExtract(i)){this.bay=null;this.orientation='along';this.correction='';this.audio.play('pickup');this.sync();}return true;}
  }
  if(b===this.undo&&this.selected&&this.preparedPed!==null){const i=this.preparedPed;this.selected=false;this.preparedPed=null;d.startRepack(i);this.sync();return true;}
  return false;
 }
 private syncDirect(){
  this.root.querySelector('.bc-hud span')!.textContent=this.pickUp?PED_PICK_UP_CREW+' CREW · WORKING TOGETHER':'1 CREW · SOLO JOB';
  const d=this.directPed!;const p=d.phase,count=this.fitted.length;
  this.root.dataset.directPedPhase=p;this.root.dataset.pedStockCount=String(d.remaining);this.root.dataset.pedStrapped=String(d.strapped);
  this.root.dataset.pedInTransit=String(this.move?1:this.preparedPed!==null?1:0);
  this.root.dataset.pedDeliveryMode='assisted-scripted';this.root.dataset.pedForkMaxStep=d.vehicleStep.toFixed(5);this.root.dataset.pedVisibleInstances=String(d.visibleInstances);this.root.dataset.pedVisibleIndividuals=String(d.visibleIndividuals);this.root.dataset.pedVisibleTotal=String(d.visibleInstances+d.visibleIndividuals);this.root.dataset.pedActiveStockId=String(this.move?.panel.userData.stockId??d.activePanel?.userData.stockId??(this.preparedPed!==null?this.stack[this.preparedPed]?.userData.stockId:'')??'');
  this.root.dataset.pedCountedTotal=String(d.remaining+count+(this.move&&!this.move.reverse?1:this.preparedPed!==null?1:0)+(p==='repack'?1:0));
  this.root.dataset.pedStockIds=d.ids.join(',');this.root.dataset.pedFittedIds=this.fitted.map(x=>x.userData.stockId).join(',');
  this.root.dataset.pedForkCode='F25';this.root.dataset.pedDeliverySteps=String(d.steps);this.root.dataset.pedReparentError=d.attachError.toFixed(5);
  this.root.dataset.pedGripError=d.gripError.toFixed(4);
  this.root.dataset.pedPackPosition=d.location.toArray().map(v=>v.toFixed(3)).join(',');this.root.dataset.pedForkPosition=d.forkLocation.toArray().map(v=>v.toFixed(3)).join(',');
  if(p==='work'&&!this.striking&&!this.open)return;
  // Settled once per step, never rewritten under a finger: Safari drops a tap whose button changed.
  const stamp=[p,count,d.remaining,d.busy,this.open,this.striking,!!this.move,!!this.pickUp].join();if(stamp===this.directStamp)return;this.directStamp=stamp;
  this.pick.hidden=true;this.target.hidden=true;this.undo.hidden=true;this.restart.hidden=true;
  this.progress.textContent=count+' / '+this.stack.length+' PEDS · '+d.remaining+' IN STOCK';const all=NUMBER[this.stack.length]??String(this.stack.length);
  const labels:Partial<Record<typeof p,[string,string]>>={
   'delivery-ready':['Signal PED delivery','Banksman in place. Bring the counted strapped pack into the marked stock bay.'],
   'delivery-approach':['','F25 bringing the strapped pack to the marked bay…'],
   'delivery-lower':['','Setting the actual pack onto the ground…'],
   'delivery-withdraw':['','Forklift backing clear of the stock bay…'],
   'release-ready':['Release orange strap','Pack landed. Release the orange strap before taking individual barriers.'],
   'release':['','Crew releasing the ratchet and stowing the strap…'],
   'extract':['','Solo crew pulling the outside barrier clear of the nested feet…'],
   'repack':['',this.pickUp?'Five of you on the peds. Four carry one each, one nests them in the pack.':'Putting this barrier back in the pack…'],
   'strap-ready':['Secure returned pack','All '+all+' original barriers are back. Secure the orange strap.'],
   'strap':['','Crew securing the returned pack…'],
   'collect-ready':['Collect PED pack','The counted pack is strapped, ready for the F25 to collect.'],
   'collect-spotter':['','Solo worker walking to the clear delivery signal point…'],
   'collect-approach':['','Forklift approaching the returned pack…'],
   'collect-lift':['','Lifting the same secured pack…'],
   'collect-withdraw':['','Returning the same '+all+' barriers to the yard…'],
   'complete':['','All '+all+' original barriers returned. Lovely.']};
  if(p==='work'&&this.open){this.pick.hidden=false;this.pick.textContent='Begin get-out';this.progress.textContent='GATES OPEN';this.comms.textContent='Queue is ready. Begin get-out when the show is finished.';return;}
  if(p==='work'&&this.striking){this.progress.textContent=(this.stack.length-count)+' / '+this.stack.length+' BACK IN THE PACK';this.comms.textContent=this.pickUp?'Five of you on the peds. Four carry one each, one nests them in the pack.':'Show’s over. Five of you on the peds, one barrier each.';if(!this.pickUp&&count){this.pick.hidden=false;this.pick.textContent='Put the peds away';}return;}
  const label=labels[p];if(label){this.comms.textContent=label[1];if(label[0]&&!d.busy){this.pick.hidden=false;this.pick.textContent=label[0];}}
  if(p==='complete'){this.progress.textContent='SHIFT COMPLETE · ALL '+this.stack.length+' RETURNED';this.restart.hidden=false;this.root.dataset.phase='complete';this.chat.at('returned');}
  else if(p!=='work')this.root.dataset.phase=p;
 }
 /** The delivery has not backed out of the lane yet, so nobody starts work in it. */
 private get laneBusy(){return !!this.delivery&&this.delivery.root.position.z<DELIVERY_FROM;}
 /** What the kit goes back on. */
 private get home(){return this.pit?'the dolly':this.met?'the stillage':this.directPed?'the pack':'the rack';}
 private sync(){
  this.directStamp='';
  const count=this.fitted.length;
  if(this.canonicalHeras){
   const held=this.move?.panel,stock=this.stack.filter(p=>!this.fitted.includes(p)&&p!==held),installed=this.fitted.filter(p=>p!==held);
   const countKit=(arr:T.Group[])=>({feet:arr.filter(p=>herasInventoryContact(p)?.assetId==='fence_foot').length,panels:arr.filter(p=>herasInventoryContact(p)?.assetId==='heras_fence').length});
   const actualIds=this.stack.map(p=>({id:p.userData.herasInstanceId,asset:herasInventoryContact(p)?.assetId,source:herasInventoryContact(p)?.source,mesh:p.children[0]?.children.some(c=>c instanceof T.Mesh)??false}));
   this.root.dataset.herasInventoryArt='canonical-procedural';this.root.dataset.herasInventoryIds=JSON.stringify(actualIds);this.root.dataset.herasStock=JSON.stringify(countKit(stock));this.root.dataset.herasFitted=JSON.stringify(countKit(installed));this.root.dataset.herasHeld=held?herasInventoryContact(held)?.assetId??'':'';
   const seat=herasSeating(installed.filter(p=>herasInventoryContact(p)?.assetId==='heras_fence'),installed.filter(p=>herasInventoryContact(p)?.assetId==='fence_foot'));
   this.root.dataset.herasSeatedPosts=String(seat.seated);this.root.dataset.herasDistinctSockets=String(seat.distinctSockets);this.root.dataset.herasSeatMaxError=seat.maxError.toFixed(5);this.root.dataset.herasSeatMinDepth=seat.minDepth.toFixed(5);this.root.dataset.herasSocketsUsed=JSON.stringify(seat.used);
  }
  this.root.dataset.placed=String(count);this.root.dataset.phase=this.finished?'complete':this.open?'open':this.move?'carry':this.clipping?'clips':this.inspection?'inspect':this.striking?'strike':this.selected?'place':'pick';
  const next=this.job.slots[Math.min(count,this.job.slots.length-1)], label=KIND[next.kind];
  this.progress.textContent=this.open?this.job.done:count+' / '+this.job.slots.length+' PIECES';
  if(this.job.id==='ped'&&!this.job.level&&!this.open)this.progress.textContent=count+' / 4 BARRIERS';
  this.pick.textContent='Pick up '+label;this.target.textContent=next.kind==='foot'?'Place foot':next.kind==='heras'?'Fit panel':next.kind==='mojo'?'Fit it and bolt it':'Hook it on';
  this.comms.textContent=this.open?(this.job.level?'Drawing matched · all '+this.job.slots.length+' pieces fitted.':this.job.finish):this.move?(this.move.reverse?'Crew returning the piece…':this.crew.actors.length===1?'Carrying the piece…':this.pit?'Over together, down flat, unfold it, then bolt it from the stage side…':'Two crew working together…'):this.selected?(this.job.level?'Drag to the marked bay and match its orientation.':'Tap the marked spot to fit it.'):count?'Pick up the next '+label+'.':'Gaffer: '+this.job.cue;
  const byHand=this.finished||this.inspection||this.clipping||this.striking||this.open;
  this.pick.hidden=byHand||!!this.move||this.selected;this.target.hidden=byHand||!!this.move||!this.selected;
  this.undo.hidden=byHand||!!this.move||(!this.selected&&!count);
  this.restart.hidden=!(this.finished||this.open);if(!this.directPed||this.inspection)this.syncLine();
  if(this.closeView)this.frameCamera();
  this.guide.visible=!this.open&&this.selected&&!byHand;
  if(count<this.job.slots.length){this.guide.position.copy(next.pos).setY(.025);this.guide.rotation.y=next.yaw-Math.PI/2;this.guide.scale.set(1,1,next.width/2.26);}
  (this.gateLamp.material as T.MeshStandardMaterial).color.set(this.open?'#50ee91':'#f3ae43');
  if(this.job.level)this.syncChallenge();
  if(this.directPed)this.syncDirect();
  this.align();
 }
 /** Words and buttons for the clips, the walk down the line and the take-down. */
 private syncLine(){
  const line=this.line,busy=!!this.lineRun||!!this.move,total=this.job.slots.length,left=this.fitted.length,d=this.root.dataset;
  d.joint=String(line?.at??-1);d.looseJoint=String(this.inspection&&line?line.loose:-1);d.clips=String(this.clipped);
  const show=(b:HTMLButtonElement,label:string)=>{b.hidden=busy;b.textContent=label;};
  if(this.finished){this.progress.textContent='SHIFT COMPLETE · ALL KIT RETURNED';this.comms.textContent='All '+total+' pieces back on '+this.home+'. Lovely.';}
  else if(this.clipping&&line){const n=line.joints.length;this.progress.textContent=this.clipped+' / '+n+(n===1?' CLIP':' CLIPS')+' ON';this.comms.textContent=busy?'Clip out of the bag, on the joint, and tight with the rattle gun…':'Clips last. Take the bag along and do every joint up tight.';show(this.pick,'Fit '+(this.clipped===n-1?'the last clip':'the next clip'));if(n===1&&!busy)this.pick.textContent='Clip the joint';}
  else if(this.inspection&&line){
   const n=line.joints.length,k=line.at;this.progress.textContent='WALK THE LINE · ONE JOINT IS LOOSE';
   this.comms.textContent=this.correction||(busy?line.fixing?'Got it. Pull it in and do it up tight…':'Hand on it, and give it a shake…':k<0?'All up. Walk the line and give every joint a shake before anybody comes near it.':'Joint '+(k+1)+' of '+n+'. '+(k===line.loose?'Hear that rattle? It moves.':'Solid. That one is not going anywhere.')+(k===n-1&&k!==line.loose?' That is the end of the line, so you missed one. Start again.':''));
   show(this.pick,k<0?'Walk the line':k===n-1?'Walk it again':'Walk to the next joint');if(k>=0)show(this.target,FIX[this.job.id].label);
  }else if(this.open){if(!this.directPed)show(this.pick,'Take it down');}
  else if(this.striking&&!this.directPed){
   this.progress.textContent=(total-left)+' / '+total+' BACK ON '+this.home.replace('the ','THE ').toUpperCase();
   if(this.laneBusy)this.comms.textContent='The delivery is backing out. Take it down once the lane is clear.';
   else if(busy)this.comms.textContent=this.lineRun?'Clips off first, every one back in the bag…':this.pit?'Bolt out, fold it down, and back to the dolly…':'Taking it back to '+this.home+'…';
   else{const next=this.job.slots[left-1],clips=this.job.id==='heras'&&this.clipped>0;this.comms.textContent=clips?'Clips off first. Then the panels, then the feet.':'Last one up is the first one down.';show(this.pick,clips?'Take the clips off':'Take down the next '+KIND[next.kind]);}
  }
 }
 /** Only somebody picking a panel out steps in between the low beams of the Heras rack. Anybody else goes round it. */
 private wholeRack():PedestrianSolid[]{return this.job.id==='heras'?[{id:'rack-whole',x:RACK.x,z:RACK.z+.54,halfX:1.625,halfZ:(this.job.level===3?2.75:2.5)/2}]:[];}
 private pedestrianSolids(skip?:T.Group):PedestrianSolid[]{
  const solids:PedestrianSolid[]=this.fitted.flatMap((p,i)=>{const slot=this.job.slots[i];if(p===skip||this.pickUp?.away.has(i))return [];if(slot.kind==='foot'){const foot=herasFootSolid(p,'installed-foot-'+i);return foot?[foot]:[];}if(slot.kind==='met')return [metSolid('installed-'+i,{x:slot.pos.x,z:slot.pos.z,yaw:slot.yaw})];return [{id:'installed-'+i,x:slot.pos.x,z:slot.pos.z,halfX:slot.width/2,halfZ:.09,yaw:slot.yaw}];});
  if(this.directPed)solids.push(...this.directPed.stockSolids(skip));
  else if(this.pit)solids.push(...this.pit.solids());
  else if(this.met)solids.push(...this.met.solids());
  else if(this.job.id==='heras'){
   // The actual rack is open between low front/rear beams. Register its
   // upright end/side rails and remaining upright stock, not an invisible
   // solid rectangle over the opening that the game worker picks from.
   const rw=3.25,rd=this.job.level===3?2.75:2.50;
   for(const side of [-1,1])solids.push({id:'rack-side-'+side,x:RACK.x+side*(rw/2-.055),z:RACK.z+.54,halfX:.055,halfZ:rd/2});
   for(const [i,p] of this.stack.entries()){
    const piece=this.job.slots[this.stack.length-1-i];
    if(p===skip||this.fitted.includes(p))continue;
    if(piece.kind==='foot'){const foot=herasFootSolid(p,'stock-foot-'+i);if(foot)solids.push(foot);continue;}
    solids.push({id:'stock-'+i,x:p.position.x,z:p.position.z,halfX:piece.width/2,halfZ:.08,yaw:p.rotation.y});
   }
  }else solids.push({id:'carrier-rack',x:RACK.x,z:RACK.z,halfX:1.29,halfZ:1.25});
  if(this.met&&this.delivery)solids.push(this.delivery.solid());
  if(this.job.id==='mojo')solids.push({id:'stage-deck',x:0,z:-3.48-PIT_ROOM,halfX:2.6,halfZ:1.275});
  if(this.job.id==='met'||this.job.id==='heras'){for(const x of kitCaseX(this.job.id,this.job.level??1))for(const z of [-.55,1.15])solids.push({id:'kit-case-'+x+'-'+z,x,z,halfX:.405,halfZ:.405});}
  if(this.job.id!=='mojo'){solids.push({id:'entry-post-l',x:-2.18,z:GATE_Z,halfX:.15,halfZ:.15},{id:'entry-post-r',x:1.18,z:GATE_Z,halfX:.15,halfZ:.15});if(!this.open)solids.push({id:'entry-leaves',x:-.5,z:GATE_Z,halfX:1.58,halfZ:.07});}
  return solids;
 }
 private completeBuild(){
  this.open=true;markCrew('Barriers');this.time=0;this.audio.play('complete');
  if(this.job.id==='mojo')this.sound.cheer(1.2);else this.sound.after(.75,()=>this.sound.hit('kit.barrier_2',.4));this.audio.requestVoice([this.job.level?'gaffer.v3.ops.mojo.handover':'gaffer.barrier.'+this.job.id+'_done'],{force:true});
  if(this.job.level!==3)recordBarrierProgress(this.job.id,this.job.level??1);
 }
 private syncChallenge(){
  const count=this.fitted.length;
  const button=(label:string,key:string,attrs='')=>'<button type="button" data-bc="challenge" data-challenge="'+key+'" '+attrs+'>'+label+'</button>';
  let html='',message=this.correction;
  if(this.selected&&!this.move){const next=this.job.slots[count];const active=(b:BayChoice)=>'data-bay="'+b+'" aria-pressed="'+(this.bay===b)+'"';html=button('Access lane','bay',active('lane'))+button('Build bay','bay',active('build'))+button('Kit bay','bay',active('wrong'));if(next.kind!=='foot')html+=button('Turn 90° · '+(this.orientation==='along'?'↔':'↕'),'turn');message=message||'Plan: '+(next.kind==='foot'?'foot position':barrierOrientation(next.yaw)==='along'?'↔ along':'↕ across')+' · drag the piece to the marker, or use the bay buttons.';}
  else if(!this.move&&!this.open&&!this.finished&&!this.inspection&&!this.clipping&&!this.striking)message=message||'Check the marked plan and the open access route.';
  else message='';
  this.challengeControls.innerHTML=html;this.challengeMessage.textContent=message;
  this.root.querySelector<HTMLElement>('.bc-challenge')!.hidden=!html&&!message;
 }
 /** Rubber fence feet thud; panels and barrier sections ring. */
 private landed(i:number){this.sound.land(this.job.slots[i]?.kind==='foot'?'rubber_ramp':'barrier',1);}
 private finishMove(m:Move){
  if(m.solo){m.panel.rotation.y=m.solo.toYaw;this.root.dataset.soloGripActive='false';}
    if(!m.run)m.panel.position.copy(m.to);this.move=undefined;
    if(m.reverse){this.fitted.pop();this.landed(m.index);if(this.directPed){this.directPed.startRepack(this.stack.length-1-m.index);}else if(this.striking&&!this.fitted.length){this.striking=false;this.finished=true;recordBarrierProgress(this.job.id,this.job.level??1);this.audio.play('complete');this.chat.at('returned',()=>this.finished);}}
    else{
     this.fitted.push(m.panel);this.landed(m.index);
     if(this.job.slots.length>2&&this.fitted.length===Math.ceil(this.job.slots.length/2))this.chat.at(this.crew.actors.length>1?'half-pair':'half-solo',()=>!this.open&&!this.correction);
     if(this.fitted.length===this.job.slots.length){if(this.job.id==='heras'){this.newLine();this.clipping=true;}else if(this.job.level)this.startWalk();else this.completeBuild();}
    }
    const here=this.crew.actors.map(a=>a.root.position.clone().setY(0));
    if(!this.open&&!m.reverse)this.walkBack={from:here,t:0,duration:reduce()?.06:.68};
    else if(m.reverse&&!this.directPed){this.restock(true);this.walkBack={from:here,t:0,duration:reduce()?.06:.68};}
    if(this.open)this.crew.actors.forEach((a,i)=>{a.root.position.copy(here[i]);a.root.rotation.y=-.32;a.pose(0,false,0,0);});
    this.sync();
    if(this.keyboardAfterMove){(this.finished?this.restart:this.pick).focus({preventScroll:true});}
 }
 private updateSoloMove(m:Move,dt:number){
  const solo=m.solo!,actor=this.crew.actors[0],p=solo.profile,contact=herasInventoryContact(m.panel),solids=this.pedestrianSolids(m.panel),fast=reduce(),speed=fast?160:4.8;
  // The inactive block remains a real floor obstacle even while the worker
  // approaches or steps away; only the actually held piece is excluded.
  if(solo.phase==='approach'||solo.phase==='retreat'){const foot=herasFootSolid(m.panel,'held-foot-on-ground');if(foot)solids.push(foot);}
  solo.elapsed+=dt;m.t+=dt;
  const begin=(phase:SoloMove['phase'])=>{solo.phase=phase;solo.elapsed=0;};
  const stood=(goal:SoloGrip)=>{const arrived=this.pedestrians.move(actor.root,goal.root,solids,dt*speed);if(!arrived||actor.root.position.distanceTo(goal.root)>=.04)return false;
   // The last few millimetres count: the hands decide where the kit is, and a panel must leave its foot straight.
   actor.root.position.copy(goal.root);return true;};
  const attach=(raised:number,yaw:number,facing:number,crouch:number,walk:boolean,delta?:T.Vector3)=>{
   actor.root.rotation.y=facing;const gripHeight=m.from.y+p.height+raised;
   actor.pose(m.t*13,walk&&!fast,crouch,1,gripHeight,contact?{hands:herasGripTargets(contact,yaw,facing,solo.reach,gripHeight),...delta?{gait:herasCarryGait(delta,facing)}:{}}:undefined);
   // Desired grip height is adjusted when a reverse carry begins on a
   // slightly elevated game foot. Horizontal placement comes from hands.
   const error=attachSoloKit(m.panel,actor.hands,yaw,p.height);solo.maxError=Math.max(solo.maxError,error);solo.minBodyClearance=Math.min(solo.minBodyClearance,soloBodyClearance(m.panel,actor.root));solo.samples++;if(contact){solo.maxWristError=Math.max(solo.maxWristError,herasWristError(m.panel,actor.hands));this.root.dataset.herasWristMaxError=solo.maxWristError.toFixed(5);}
   this.root.dataset.soloGripActive='true';this.root.dataset.soloGripError=error.toFixed(5);this.root.dataset.soloGripMaxError=solo.maxError.toFixed(5);this.root.dataset.soloGripSamples=String(solo.samples);this.root.dataset.soloMinBodyClearance=solo.minBodyClearance.toFixed(5);
  };
  if(solo.phase==='approach'){
   this.root.dataset.crewAction='Approach';actor.root.rotation.y=fast?solo.pickup.facing:turnTowards(actor.root.rotation.y,solo.pickup.facing,dt);const reached=stood(solo.pickup)&&facingTo(actor.root.rotation.y,solo.pickup.facing);actor.pose(solo.elapsed*12,!reached&&!fast,0,0);if(reached)begin('lift');
  }else if(solo.phase==='lift'){
   this.root.dataset.crewAction='Take hold';const t=Math.min(1,solo.elapsed/(fast?.04:.31));attach(p.lift*ease(t),solo.fromYaw,solo.pickup.facing,p.crouch*(1-t),false);if(t===1)begin('carry');
  }else if(solo.phase==='carry'){
   this.root.dataset.crewAction='Carry piece';
   if(solo.herasRoute){
    const route=solo.herasRoute,stage=route.stages[route.index],old=actor.root.position.clone();
    route.elapsed+=dt;this.root.dataset.herasCarryBeat=stage.label;
    const turn=stage.kind==='turn',reached=turn?route.elapsed>=(fast?.08:.55):stood({root:stage.target,facing:stage.facing,routeLength:0});
    const fraction=turn?Math.min(1,route.elapsed/(fast?.08:.55)):reached?1:T.MathUtils.clamp(1-actor.root.position.distanceTo(stage.target)/Math.max(.1,route.start.distanceTo(stage.target)),0,1);
    solo.travel=Math.max(solo.travel,(route.index+fraction)/route.stages.length);
    const yaw=turn?herasTurnYaw(stage.fromYaw!,stage.yaw,ease(fraction)):stage.yaw,facing=turn?herasTurnYaw(stage.fromFacing!,stage.facing,ease(fraction)):stage.facing,delta=actor.root.position.clone().sub(old);
    attach(p.lift+(m.to.y-m.from.y)*solo.travel,yaw,facing,.05,!turn&&delta.lengthSq()>.00001,delta);
    if(reached){route.index++;route.elapsed=0;route.start.copy(actor.root.position);if(route.index===route.stages.length){solo.travel=1;begin('setdown');}}
   }else{
    const old=actor.root.position.clone(),reached=stood(solo.drop),length=Math.max(.1,solo.drop.root.distanceTo(solo.pickup.root));
    solo.travel=Math.max(solo.travel,T.MathUtils.clamp(1-actor.root.position.distanceTo(solo.drop.root)/length,0,1));
    const t=reached?1:solo.travel,raised=p.lift+(m.to.y-m.from.y)*t;
    attach(raised,solo.orientation.yawAt(t),soloYaw(solo.pickup.facing,solo.drop.facing,t),.05,actor.root.position.distanceToSquared(old)>.00001);
    if(reached){solo.travel=1;begin('setdown');}
   }
  }else if(solo.phase==='setdown'){
   this.root.dataset.crewAction='Set down';const t=Math.min(1,solo.elapsed/(fast?.04:.27));attach(m.to.y-m.from.y+p.lift*(1-ease(t)),solo.toYaw,solo.drop.facing,p.crouch*t,false);
   if(t===1){m.panel.position.copy(m.to);m.panel.rotation.y=solo.toYaw;this.root.dataset.soloGripActive='false';begin('retreat');}
  }else{
   this.root.dataset.crewAction='Step clear';const retreat=solo.drop.root.clone().add(new T.Vector3(-Math.sin(solo.drop.facing)*.46,0,-Math.cos(solo.drop.facing)*.46));const done=this.pedestrians.move(actor.root,retreat,solids,dt*speed);actor.pose(solo.elapsed*13,!done&&!fast,0,0);if(done||solo.elapsed>=(fast?.05:.34))this.finishMove(m);
  }
  this.root.dataset.crewTravel=String(Math.round(solo.travel*100));
 }
 update(dt:number){
  this.pedestrians.publish(this.root);inSteps(dt,d=>this.advance(d));
  if(this.delivery){const z=this.delivery.root.position.z;this.sound.loop('buggy','machine.diesel_idle',Math.abs(z-this.buggyAt)>.0005,{volume:.35,rate:1.1});this.buggyAt=z;}
  this.show?.update(dt,this.open,this.time,reduce());
  if(this.closeView&&(this.move||this.walkBack))this.frameCamera();
  const inFrame=this.crew.actors.filter(a=>[0,1.7].every(y=>{const point=a.root.position.clone().add(new T.Vector3(0,y,0)).project(this.camera);return Math.abs(point.x)<.98&&Math.abs(point.y)<.98;})).length;
  if(this.root.dataset.crewInFrame!==String(inFrame))this.root.dataset.crewInFrame=String(inFrame);
  if(this.directPed)this.syncDirect();
  this.directPed?.drives(dt);this.cast.update(dt,this.camera,this.renderer.domElement.height);
  this.quality.frame();this.renderer.render(this.scene,this.camera);
 }
 /** The job itself, one small step: people walk round things only when no step is long. */
 private advance(dt:number){
  if(this.directPed&&!this.move){
   const d=this.directPed,old=d.phase,actor=this.crew.actors[0];
   if(d.updateCollectSpotter(actor,this.pedestrians,this.pedestrianSolids(),dt)){if(this.closeView)this.frameCamera();}
   else if(d.updateVehicle(dt)){if(this.closeView)this.frameCamera();}
   else if(d.updateStrap(actor,this.pedestrians,this.pedestrianSolids(),dt)){if(this.closeView)this.frameCamera();}
   else if(d.phase==='extract'||d.phase==='repack'){
    const active=d.activePanel,result=d.updateMicro(actor,this.pedestrians,[...this.pedestrianSolids(active),...this.pickUp?.others(actor)??[]],dt);
    if(result==='extracted'){this.preparedPed=this.stack.length-1-this.fitted.length;this.selected=true;this.correction='';}
    if(this.closeView)this.frameCamera();
   }
   if(old!==d.phase){if(d.phase==='complete'){this.finished=true;this.striking=false;recordBarrierProgress(this.job.id,this.job.level??1);this.audio.play('complete');}this.sync();}
   else if(d.busy)this.syncDirect();
  }
  if(this.pickUp?.advance(dt))this.pickUp=this.fitted.length?this.pickUp:undefined;
  if(this.lineRun){const l=this.lineRun,over=l.both?this.pit!.advance(l.run,dt):this.line!.advance(l.run,dt);if(this.closeView)this.frameCamera();if(over){this.lineRun=undefined;l.done();this.sync();this.pick.hidden||this.pick.focus({preventScroll:true});}}
  if(this.striking&&this.delivery&&this.laneBusy){this.delivery.place(reduce()?DELIVERY_FROM:Math.min(DELIVERY_FROM,this.delivery.root.position.z+dt*2.6));if(!this.laneBusy)this.sync();}
  if(this.move){
   const m=this.move;if(m.run){m.t+=dt;if((this.pit??this.met)!.advance(m.run,dt)){this.crew.actors.forEach(a=>a.root.position.y=0);this.finishMove(m);}}
   else if(m.solo)this.updateSoloMove(m,dt);else{m.t+=dt;const u=Math.min(1,m.t/m.length),piece=this.job.slots[m.index];
   const beat=crewBeat(u,m.reverse,false);
   m.panel.position.lerpVectors(m.from,m.to,beat.travel);
   m.panel.position.y+=.31*beat.lift;
   const yaw=(m.reverse?1-beat.travel:beat.travel)*piece.yaw;
   m.panel.rotation.y=yaw;
   const across=new T.Vector3(Math.cos(yaw),0,-Math.sin(yaw)),front=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
   const foot=piece.kind==='foot';
   this.crew.actors.forEach((actor,i)=>{
    const side=this.crew.actors.length===1?0:i?1:-1,offset=foot?.54:Math.max(.35,piece.width*.34);
    const grip=m.panel.position.clone().addScaledVector(across,side*offset).addScaledVector(front,foot?.53:.40);grip.y=0;
    const retreat=grip.clone().addScaledVector(front,.48);
    this.pedestrians.move(actor.root,u<.16?m.crewStart[i].clone().lerp(grip,beat.approach):u>=.88?grip.clone().lerp(retreat,beat.retreat):grip,this.pedestrianSolids(m.panel),dt*(reduce()?160:8));
    actor.root.rotation.y=Math.atan2(m.panel.position.x-actor.root.position.x,m.panel.position.z-actor.root.position.z);
    actor.pose(u*8*TAU+i*Math.PI,beat.walk&&!reduce(),beat.grip&&foot?.72:0,beat.grip&&(!foot||i===0)?1:0,foot?.25:.78+.31*beat.lift);
   });
   this.root.dataset.crewAction=this.crew.actors.length===1?beat.stage.replace(' together',' piece'):beat.stage;this.root.dataset.crewTravel=String(Math.round(beat.travel*100));
   if(u===1)this.finishMove(m);
   }
  }
  if(this.walkBack&&!this.move&&!this.directPed?.busy&&!this.pickUp){
   const w=this.walkBack,u=Math.min(1,(w.t+=dt)/w.duration);
   const arrived=this.crew.actors.map((a,i)=>{if(i===0&&this.lineRun)return true;const to=this.crewRest(i),from=a.root.position.clone(),done=this.pedestrians.move(a.root,to,this.line&&!this.striking?[...this.pedestrianSolids(),...this.wholeRack()]:this.pedestrianSolids(),dt*(reduce()?160:5));const delta=a.root.position.clone().sub(from),face=done?Math.PI:delta.lengthSq()>1e-7?Math.atan2(delta.x,delta.z):a.root.rotation.y;a.root.rotation.y=reduce()?face:turnTowards(a.root.rotation.y,face,dt);a.pose(w.t*30+i*Math.PI,!done&&!reduce(),0,0);if(!done||!facingTo(a.root.rotation.y,Math.PI))return false;a.root.rotation.y=Math.PI;a.pose(0,false,0,0);return true;});
   if(u===1&&arrived.every(Boolean))this.walkBack=undefined;
  }
  if(this.open){
   this.time+=dt;const t=this.time;
   const swing=ease(T.MathUtils.clamp(t/.85,0,1))*1.51;
   this.gate[0].rotation.y=swing;this.gate[1].rotation.y=-swing;
   if(this.stageLights.length)for(const [i,l] of this.stageLights.entries()){
    const mat=l.material as T.MeshStandardMaterial;mat.emissive.set(this.job.id==='mojo'?['#21bfff','#e842b1','#f9dd63','#21bfff'][i%4]:'#4bee8d');mat.emissiveIntensity=this.job.id==='mojo'?1.4+.65*Math.sin(t*4+i):1.8;
   }
   this.delivery?.place(Math.max(DELIVERY_TO,DELIVERY_FROM-t*2.2));
   if(this.job.id!=='met'&&this.job.id!=='heras')this.moveGuests(t,dt);
  }
 }
 /** Guests walk in from beyond the near edge: through the gate, or up to the
  * pit line where they stay for the show. */
 private moveGuests(t:number,dt:number){
  const pit=this.job.id==='mojo';this.guests.root.visible=true;
  for(const [i,{root,figure}] of this.visitors.entries()){
   const q=t-i*(pit?.24:.5),row=pit?Math.floor(i/6):0,z=GUESTS_FROM-q*GUEST_PACE;figure.shown=q>=0&&(pit||z>GATE_Z-1.3);
   if(figure.shown){
    const from=root.position.clone(),target=pit?new T.Vector3(-1.75+(i%6)*.7+row*.25,0,Math.max(.25+row*.85,z)):new T.Vector3(LANE+(i%2?-.17:.17),0,z);
    this.pedestrians.move(root,target,this.pedestrianSolids(),dt*3.2,q<dt);
    const dx=root.position.x-from.x,dz=root.position.z-from.z,step=q<dt?0:Math.hypot(dx,dz);figure.moving=step>1e-4;if(figure.moving)figure.phase+=step*5.3;
    const want=figure.moving?Math.atan2(dx,dz):Math.PI;figure.yaw=q<dt?Math.PI:figure.yaw+Math.atan2(Math.sin(want-figure.yaw),Math.cos(want-figure.yaw))*Math.min(1,dt*7);
    figure.x=root.position.x;figure.z=root.position.z;
   }
   this.guests.pose(i,figure,t,pit?1:0);
  }
  this.guests.commit();
 }
 destroy(){
  this.chat.destroy();this.sound.dispose();this.abort.abort();this.observer.disconnect();
  this.directPed?.dispose();this.guests.dispose();this.delivery?.dispose();this.show?.dispose();
  this.pit?.dispose();this.met?.dispose();
  for(const m of this.stack)if(!m.userData.ownedTrainingArt)this.scene.remove(m); // Shared model resources belong to the game kit cache.
  this.cast.dispose();this.crew.dispose();for(const h of this.helpers)h.dispose();this.stageKit.forEach(g=>this.scene.remove(g));document.documentElement.style.removeProperty('--bc-caption-offset');
  const geos=new Set<T.BufferGeometry>(),mats=new Set<T.Material>();
  this.scene.traverse(o=>{if(o instanceof T.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);}});
  for(const g of geos)g.dispose();
  for(const m of mats){if(m instanceof T.MeshBasicMaterial||m instanceof T.MeshStandardMaterial)m.map?.dispose();m.dispose();}
  this.quality.end();this.scene.environment?.dispose();
  this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}
export class BarrierShift {
 readonly root:HTMLElement;
 private menu:HTMLElement;
 private active:BarrierJob|LogisticsShift|PitTeamShift|ArticUnloadShift|WorkingSiteShift|PedEntryShift|null=null;
 private abort=new AbortController();
 constructor(host:HTMLElement,private audio:AudioEngine,private onExit:()=>void){
  this.root=document.createElement('section');this.root.className='bc-hub';
  this.menu=document.createElement('div');this.menu.className='bc-hub-menu';
  this.renderMenu();
  this.root.append(this.menu);host.append(this.root);
  this.menu.addEventListener('click',e=>{const button=(e.target as HTMLElement).closest<HTMLButtonElement>('button');if(!button||button.disabled)return;if(button.dataset.bch==='exit'){this.onExit();return;}if(button.dataset.bch==='next'){const id=button.dataset.value??'';const card=Array.from(this.menu.querySelectorAll<HTMLButtonElement>('[data-career-tier]')).find(b=>b.dataset.job===id||b.dataset.logisticsJob===id||b.dataset.articJob===id||b.dataset.bch===id);card?.scrollIntoView({block:'center',behavior:'smooth'});card?.focus({preventScroll:true});return;}if(button.dataset.pedSpecialist===PED_ENTRY_ID){if(pedEntryUnlocked(readBarrierProgress()))void this.startPedEntry();return;}if(button.dataset.bch==='working-site'){void this.startWorkingSite();return;}if(button.dataset.bch==='full-festival'){if(this.career().unlocked)void this.startWorkingSite(true);return;}const artic=ARTIC_JOBS.find(j=>j.id===button.dataset.articJob);if(artic&&this.career().available.includes(artic.id)){void this.startArtic(artic);return;}const logistics=LOGISTICS_JOBS.find(j=>j.id===button.dataset.logisticsJob);if(logistics&&this.career().available.includes(logistics.id)){void this.startLogistics(logistics);return;}const job=ALL_JOBS.find(j=>barrierKey(j.id,j.level??1)===button.dataset.job);if(job&&this.career().available.includes(barrierKey(job.id,job.level??1)))this.start(job);},{signal:this.abort.signal});
 }
 private career(){const {status,finalMojo,finalMojoRecorded}=readBarrierCareer();if(finalMojo&&!finalMojoRecorded)markFinalMojo();return status;}
 private careerName(id:string){return ALL_JOBS.find(j=>barrierKey(j.id,j.level??1)===id)?.title??LOGISTICS_JOBS.find(j=>j.id===id)?.title??ARTIC_JOBS.find(j=>j.id===id)?.title??(id==='working-site'?'Festival · Main Stage Full Build':id);}
 private careerRequirementText(ids:readonly string[]){const shown=ids.slice(0,2).map(id=>this.careerName(id)).join(' + ');return 'Complete '+shown+(ids.length>2?' and '+(ids.length-2)+' more earlier shifts':'')+' to unlock';}
 private renderMenu(){
  const progress=readBarrierProgress(),logistics=logisticsDone(),status=this.career(),mojo=!status.remaining.includes('working-site');
  const card=(m:typeof BARRIER_MISSIONS[number])=>{
   const unlocked=status.available.includes(m.id),missing=status.missing[m.id],tier=' data-career-tier="'+m.tier+'" data-venue="'+m.venue+'"'+(!unlocked?' data-career-missing="'+missing.join(',')+'" disabled aria-disabled="true"':''),requirement=unlocked?'':' · '+this.careerRequirementText(missing);
   if(m.kind==='compact'){const j=ALL_JOBS.find(j=>barrierKey(j.id,j.level??1)===m.id)!,level=j.level??1;return '<button type="button" data-job="'+m.id+'"'+tier+'><img src="'+PUBLIC_BASE_URL+'assets/blueprint-kit/images/'+THUMB[j.id]+'.png" alt=""/><div class="bc-job-copy"><small>'+['','Training','Plan & fit','Full shift'][level]+' · '+m.venue+(progress.includes(m.id)?' · ✓ COMPLETE':'')+'</small><strong>'+j.title+'</strong><span>'+j.description+requirement+'</span></div></button>';}
   if(m.kind==='logistics'){const j=LOGISTICS_JOBS.find(j=>j.id===m.id)!;return '<button type="button" data-logistics-job="'+j.id+'"'+tier+'><img src="'+KIT_COMPONENT_THUMBNAILS[j.thumbnail]+'" alt=""/><div class="bc-job-copy"><small>TRANSPORT &amp; BUILD · '+m.venue+(logistics.includes(j.id)?' · ✓ COMPLETE':'')+'</small><strong>'+j.title+'</strong><span>'+j.description+requirement+'</span></div></button>';}
   if(m.kind==='artic'){const j=ARTIC_JOBS.find(j=>j.id===m.id)!;return '<button type="button" data-artic-job="'+j.id+'"'+tier+'><img src="'+KIT_COMPONENT_THUMBNAILS['pit-dolly-loaded']+'" alt=""/><div class="bc-job-copy"><small>ARTIC GET-IN &amp; RETURN · '+m.venue+(articDone(j)?' · ✓ COMPLETE':'')+'</small><strong>'+j.title+'</strong><span>'+j.brief+requirement+'</span></div></button>';}
   if(m.kind==='mojo-final')return '<button type="button" data-bch="working-site"'+tier+'><img src="'+KIT_COMPONENT_THUMBNAILS['pit-dolly-loaded']+'" alt=""><div class="bc-job-copy"><small>FINAL STAGE BARRIER SHIFT · '+m.venue+(mojo?' · ✓ COMPLETE':'')+'</small><strong>Festival · Main Stage Full Build</strong><span>Final stage barrier challenge · Manual or Full Auto · eight teams · 93 sections · two drivers'+requirement+'</span></div></button>';
   return '<button type="button" data-bch="full-festival"'+tier+'><img src="'+KIT_COMPONENT_THUMBNAILS['steelshield-panel-high']+'" alt=""><div class="bc-job-copy"><small>CAREER FINALE · '+m.venue+(capstoneDone()?' · ✓ COMPLETE':'')+'</small><strong>The Big Job · Complete Festival</strong><span>SteelShield, Heras, Chapter 8, Met, Peds and final stage barriers · build and full get-out'+(!status.unlocked?' · '+status.remaining.length+' prior shifts to complete':'')+'</span></div></button>';
  };
  const next=BARRIER_MISSIONS.find(m=>status.remaining.includes(m.id)&&status.available.includes(m.id));
  const pedSpecialist=()=>{const unlocked=pedEntryUnlocked(progress);return '<button type="button" data-ped-specialist="'+PED_ENTRY_ID+'" '+(!unlocked?'disabled aria-disabled="true"':'')+'><img src="'+ENTRANCE_THUMBNAILS['entry-lineup-gate']+'" alt=""/><div class="bc-job-copy"><small>OPTIONAL PED SPECIALIST'+(pedEntryDone()?' · ✓ COMPLETE':'')+'</small><strong>Festival Entry Lanes</strong><span>Solo Ped crew · nine Peds, two line-up gates, steward demonstration and complete get-out'+(!unlocked?' · Complete Ped stadium shift to unlock':'')+'</span></div></button>';};
  this.menu.innerHTML='<header class="bc-head"><div><small>LOAD OUT / JOBS</small><h2>Pick your shift</h2></div><button type="button" data-bch="exit">Back to Home</button></header><div class="bc-hub-body"><h3>Barrier Crew Career · From local jobs to the Big Job</h3><p>'+status.completed+' / '+BARRIER_MISSIONS.length+' missions complete · '+(next?'Recommended next venue: '+next.venue:status.unlocked?'Career finale available':'Finish the earlier shifts')+'.<span class="bc-hub-more"> Complete each family ladder, then the earlier stage and transport shifts unlock the final stage barrier challenge. All 30 lead-in jobs unlock the Big Job. Saved or completed shifts remain available.</span></p>'+(next?'<button class="bc-next-recommended" data-bch="next" data-value="'+next.id+'">Jump to recommended shift</button>':'')+BARRIER_TIERS.map(t=>'<h3 class="bl-menu-title" data-career-section="'+t.id+'">'+t.title+'</h3><p>'+t.description+'</p><div class="bc-hub-grid">'+BARRIER_MISSIONS.filter(m=>m.tier===t.id).map(m=>card(m)+(m.id==='ped-3'?pedSpecialist():'')).join('')+'</div>').join('')+'</div>';
 }
 private loadingLogistics=false;
 private async startPedEntry(){if(this.active||this.loadingLogistics||!pedEntryUnlocked(readBarrierProgress()))return;this.loadingLogistics=true;const button=this.menu.querySelector<HTMLButtonElement>('[data-ped-specialist="'+PED_ENTRY_ID+'"]');if(button)button.disabled=true;
  try{const people=await preloadPedEntry();if(this.abort.signal.aborted)return;this.active=new PedEntryShift(this.root,this.audio,()=>this.menuBack(),people);this.opened(PED_ENTRY_ID);}
  catch(error){console.warn('Ped entry unavailable',error);const p=document.createElement('p');p.textContent='Unable to load the entry gate artwork. Retry the shift.';p.setAttribute('role','alert');this.menu.prepend(p);}
  finally{this.loadingLogistics=false;if(button)button.disabled=false;}
 }
 async startWorkingSite(full=false){if(this.active||this.loadingLogistics)return;const career=this.career(),id=full?'full-festival':'working-site';if(!career.available.includes(id)){
  // Main Stage opened from Home before it is earned: take the player to the
  // shift they can do now, with the reason beside it, not to a disabled card.
  const nextId=full?undefined:nextShiftTowards(career,id),nextCard=nextId===undefined?undefined:Array.from(this.menu.querySelectorAll<HTMLButtonElement>('[data-career-tier]')).find(b=>!b.disabled&&(b.dataset.job===nextId||b.dataset.logisticsJob===nextId||b.dataset.articJob===nextId));
  if(nextId!==undefined&&nextCard){
   this.menu.querySelector('[data-ws-load-status]')?.remove();const count=career.missing[id].length,notice=document.createElement('p');notice.dataset.wsLoadStatus='locked';notice.setAttribute('role','status');
   notice.textContent='Complete '+count+' earlier shift'+(count===1?'':'s')+' to unlock Main Stage. Your next one is '+this.careerName(nextId)+'.';
   nextCard.insertAdjacentElement('beforebegin',notice);nextCard.scrollIntoView({block:'center'});nextCard.focus({preventScroll:true});return;
  }
  this.menu.querySelector('[data-ws-load-status]')?.remove();const button=this.menu.querySelector<HTMLButtonElement>('[data-bch="'+id+'"]');const notice=document.createElement('p');notice.dataset.wsLoadStatus='locked';notice.setAttribute('role','status');notice.textContent=full?'Complete all 30 lead-in shifts to unlock the Big Job.':this.careerRequirementText(career.missing[id])+'. Your existing saved shifts are unchanged.';button?.insertAdjacentElement('beforebegin',notice);notice.scrollIntoView({block:'center'});return;
 }this.loadingLogistics=true;const button=this.menu.querySelector<HTMLButtonElement>(full?'[data-bch=full-festival]':'[data-bch=working-site]'),previous=this.menu.querySelector('[data-ws-load-status]');previous?.remove();const status=document.createElement('p');status.dataset.wsLoadStatus='loading';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.textContent='Loading the festival and both vehicles…';button?.insertAdjacentElement('beforebegin',status);if(button){button.disabled=true;button.setAttribute('aria-busy','true');}try{await preloadWorkingSite(full);if(this.abort.signal.aborted)return;this.active=new WorkingSiteShift(this.root,this.audio,()=>this.menuBack(),full);this.opened(full?'full-festival':'working-site');status.remove();}catch(error){console.warn('Working site unavailable',error);status.dataset.wsLoadStatus='error';status.setAttribute('role','alert');status.textContent='Could not load the festival artwork. Tap the shift to retry; your saved progress is safe.';}finally{this.loadingLogistics=false;if(button){button.disabled=false;button.removeAttribute('aria-busy');}}}
 private async startArtic(job:ArticJob){if(this.active||this.loadingLogistics||!this.career().available.includes(job.id))return;this.loadingLogistics=true;try{await preloadArtic();if(this.abort.signal.aborted)return;this.active=new ArticUnloadShift(this.root,this.audio,()=>this.menuBack(),job);this.opened(job.id);}catch(err){console.warn('Artic shift unavailable',err);const p=document.createElement('p');p.textContent='Unable to open carrier artwork. Retry the shift.';this.menu.prepend(p);}finally{this.loadingLogistics=false;}}
 private async startLogistics(job:LogisticsJob){if(this.active||this.loadingLogistics||!this.career().available.includes(job.id))return;this.loadingLogistics=true;const pick='[data-logistics-job="'+job.id+'"]',button=this.menu.querySelector<HTMLButtonElement>(pick);if(button){button.disabled=true;button.setAttribute('aria-busy','true');}
  const status=document.createElement('p');status.setAttribute('role','status');status.textContent='Loading '+job.title+'…';button?.insertAdjacentElement('beforebegin',status);this.returnTo=pick;
  try{if(job.id==='pit-stillage'){await preloadPitTeam();const shift=await PitTeamShift.create(this.root,this.audio,()=>this.menuBack(),job,this.abort.signal);if(!shift)return;this.active=shift;this.opened(job.id);return;}
   await preloadLogistics(job);if(this.abort.signal.aborted)return;this.active=new LogisticsShift(this.root,this.audio,()=>this.menuBack(),job);this.opened(job.id);}
  catch(error){console.warn('Logistics shift unavailable',error);const p=document.createElement('p');p.textContent='Unable to open kit artwork. Retry the shift.';p.setAttribute('role','alert');this.menu.prepend(p);}
  finally{this.loadingLogistics=false;status.remove();if(button){button.disabled=false;button.removeAttribute('aria-busy');}}
 }
 private returnTo='';
 private async start(job:Job){if(this.active||this.loadingLogistics)return;this.audio.play('click');this.loadingLogistics=true;
  const button=this.menu.querySelector<HTMLButtonElement>('[data-job="'+barrierKey(job.id,job.level??1)+'"]');if(button){button.disabled=true;button.setAttribute('aria-busy','true');}
  const status=document.createElement('p');status.setAttribute('role','status');status.textContent='Loading '+job.title+'…';button?.insertAdjacentElement('beforebegin',status);
  const level=job.level??1,dressing=loadYardDressing(barrierYard(job.id,level,compactBarrierVenue(job.id,level)));let fork:FleetGlb|undefined,cart:T.Group|undefined,terry:CrewTemplate|null=null,jake:CrewTemplate|null=null,rigger:CrewTemplate|null=null,gun:T.Group|undefined,started=false;
  try{[fork,cart,terry,jake,rigger,gun]=await Promise.all([job.id==='ped'?loadFleetGlb('F25'):undefined,job.id==='met'?loadPlantArt(KIT_MODEL_URLS['site-utility-cart']).catch(err=>{console.warn('Delivery buggy left out',err);return undefined;}):undefined,loadCrewSkin('terry'),job.id==='mojo'?loadCrewSkin('jake'):null,job.id==='ped'?loadCrewSkin('rigger'):null,job.id==='heras'?loadPlantArt(PUBLIC_BASE_URL+'assets/festival-kit/models/stage-impact-driver.glb').catch(err=>{console.warn('Rattle gun left out',err);return undefined;}):undefined,briefly(dressing),loadKitModels([...SHIFT_ART,...JOB_KIT[job.id]??[]])]);if(this.abort.signal.aborted)return;
   if(!SHIFT_ART.every(id=>kitModel(id)))throw new Error('Barrier art unavailable.');
   this.active=new BarrierJob(this.root,this.audio,()=>this.menuBack(),job,fork,dressing,cart&&new DeliveryBuggy(cart),[terry,jake,rigger],gun);started=true;this.opened(barrierKey(job.id,job.level??1));}
  catch(err){console.warn('Barrier shift unavailable',err);const p=document.createElement('p');p.textContent=job.id==='ped'?'Could not load the original PED and F25 artwork. Retry the shift.':'Unable to open kit artwork. Retry the shift.';p.setAttribute('role','alert');this.menu.prepend(p);}
  finally{this.loadingLogistics=false;status.remove();if(!started){fork?.dispose();if(cart)disposePlantTree(cart);if(gun)disposePlantTree(gun);void dressing.then(disposePlantTree);}if(button){button.disabled=false;button.removeAttribute('aria-busy');}}
 }
 /** The How to card reads which shift is open from here. */
 private opened(id:string){this.menu.hidden=true;this.root.dataset.howTo=id;}
 private menuBack(){this.active?.destroy();this.active=null;delete this.root.dataset.howTo;this.menu.hidden=false;this.renderMenu();const back=this.returnTo;this.returnTo='';this.menu.querySelector<HTMLButtonElement>(back||'button[data-job]')?.focus();}
 update(dt:number,rawDt=dt){if(this.active instanceof WorkingSiteShift||this.active instanceof LogisticsShift||this.active instanceof PitTeamShift)this.active.update(dt,rawDt);else this.active?.update(pictureTime(rawDt));}
 destroy(){this.abort.abort();this.active?.destroy();this.root.remove();}
}
/** Opens the list of shifts. Each shift loads its own art when it is picked, and says so. */
export function openBarrierShift(host:HTMLElement,audio:AudioEngine,onExit:()=>void):BarrierShift{return new BarrierShift(host,audio,onExit);}

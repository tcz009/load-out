import {PUBLIC_BASE_URL} from '../assets/public-base';
import {markCrew} from '../venues/creative-career';
import * as T from 'three';
import {makeMojoCrew} from './mojo-crew-actor';
import {buildMojoFoldMotion} from './pit-variant-art';
import {crewBeat} from './mojo-motion';
import {attachSoloKit,soloBodyClearance,soloCarryOrientation,soloGripAt,soloKit,soloYaw,SOLOCARRY,type SoloGrip,type SoloGripProfile} from './solo-carry';
import {PedestrianActors} from '../render/pedestrian-actors';
import {BEGINNER_MET,metStockPosition,metTurnYaw,metCarryGait,metGripTargets,metGripAt,metCarryRoute,type MetStage} from './met-beginner-carry';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import {trainingKitArt} from './training-kit-art';
import {loadFleetGlb,type FleetGlb} from '../render/fleet-glb';
import {PedDirectStockScene} from './ped-direct-stock-scene';
import {HERAS_BEGINNER,beginnerHerasInventory,herasInventoryContact,herasFootSolid,herasGripTargets,herasWristError,herasSeating,herasPanelCarryRoute,herasTurnYaw,herasCarryGait,type HerasCarryStage} from './heras-crew-art';
import {compactBarrierVenue,logisticsBarrierVenue,buildBarrierVenue} from './barrier-venues';
import { addBox, addCylinder } from '../forklift/forklift-rigs';
import { kitModel, loadKitModels } from '../truss/kit-models';
import type { AudioEngine } from '../game/audio';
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
import {KIT_COMPONENT_THUMBNAILS} from '../truss/kit-bench';
import {barrierKey,barrierOrientation,readBarrierProgress,recordBarrierProgress,validBarrierPlacement,type BarrierLevel,type BayChoice} from './barrier-progression';

const RACK = new T.Vector3(-3.4,0,2.8);
type Kind='ped'|'mojo'|'met'|'chapter'|'heras'|'foot';
type Slot={pos:T.Vector3;yaw:number;width:number;kind:Kind};
const slot=(kind:Kind,x:number,z:number,yaw=Math.PI/2,width=2.26,y=0):Slot=>({kind,pos:new T.Vector3(x,y,z),yaw,width});
type JobId='ped'|'mojo'|'chapter'|'met'|'heras';
type Job={id:JobId;title:string;kit:string;description:string;cue:string;done:string;finish:string;sign:string;slots:Slot[];level?:BarrierLevel;inspection?:string;wrongInspection?:string};
const JOBS:Job[]=[
 {id:'ped',title:'Open the Gates',kit:'Pedestrian barriers',description:'Four peds · community venue queue',cue:'Four peds along that line, mate. Let’s get ’em in.',done:'GATES OPEN',finish:'Lovely. Look at ’em using your queue.',sign:'FESTIVAL ENTRY',slots:[3.545,1.255,-1.035,-3.325].map(z=>slot('ped',1.18,z,Math.PI/2,2.29))},
 {id:'mojo',title:'Front of Stage',kit:'Pit barriers',description:'Four pit barrier sections · concert pit',cue:'Keep that front-of-stage line tight. Four pit barriers, nice and straight.',done:'SHOW READY',finish:'That’s the front secure. Bring up the lights!',sign:'COCKNEY ENTERTAINMENT',slots:[-2.25,-.75,.75,2.25].map(x=>slot('mojo',x,-1.4,0,1.5))},
 {id:'chapter',title:'Keep the Crossing Clear',kit:'Chapter 8 barriers',description:'Four roadwork barriers · two sides',cue:'Two each side of the crossing. Leave the middle clear.',done:'CROSSING OPEN',finish:'That’s it. Pedestrians can cross now.',sign:'SAFE CROSSING',slots:[slot('chapter',1.32,1.0),slot('chapter',1.32,-1.26),slot('chapter',-2.32,1.0),slot('chapter',-2.32,-1.26)]},
 {id:'met',title:'Secure the Service Lane',kit:'Met mesh barriers',description:'Four mesh barriers · an L-shaped bay',cue:'Keep the delivery lane clear. Run the Mets up and round the corner.',done:'BAY READY',finish:'Lovely. Delivery lane clear and the kit bay fenced off.',sign:'SERVICE ACCESS',slots:[...[0,1,2].map(i=>slot('met',1.45,2.9-i*BEGINNER_MET.linePitch,Math.PI/2,2.25)),slot('met',BEGINNER_MET.cornerX,BEGINNER_MET.cornerZ,0,2.25)]},
 {id:'heras',title:'Fence the Perimeter',kit:'Heras fencing',description:'Three separate feet · then two tall panels',cue:'Feet first, mate. Then slot the two Heras panels into their bases.',done:'PERIMETER COMPLETE',finish:'Both fence panels seated. Nice tidy perimeter.',sign:'CREW COMPOUND',slots:[...[HERAS_BEGINNER.jointSpacing,0,-HERAS_BEGINNER.jointSpacing].map(z=>slot('foot',HERAS_BEGINNER.runX,z,0,HERAS_BEGINNER.footWidth)),...[HERAS_BEGINNER.jointSpacing/2,-HERAS_BEGINNER.jointSpacing/2].map(z=>slot('heras',HERAS_BEGINNER.runX,z,Math.PI/2,HERAS_BEGINNER.panelWidth,HERAS_BEGINNER.panelSeatY))]}
];
/** Intermediate layouts have real turns/returns; advanced shifts add a full strike. */
const ADVANCED:Record<JobId,{titles:[string,string];descriptions:[string,string];slots:Slot[];inspection:string;wrongInspection:string}>={
 ped:{titles:['Queue Turnback','Stadium Gate Changeover'],descriptions:['Two queue lines and a clear entrance','Build, inspect, open, then return every barrier'],slots:[slot('ped',1.18,2.6),slot('ped',1.18,.34),slot('ped',-2.5,.34),slot('ped',-2.5,2.6),slot('ped',-.68,3.73,0,2.26)],inspection:'Clear the marked entrance',wrongInspection:'Block the remaining entrance'},
 mojo:{titles:['Pit Return & Access','Headline Pit Changeover'],descriptions:['Front run and a side return with an access gap','Build the pit, inspect, run the show and strike'],slots:[...[-2.25,-.75,.75,2.25].map(x=>slot('mojo',x,-1.4,0,1.5)),slot('mojo',3,-.65,Math.PI/2,1.5),slot('mojo',3,.85,Math.PI/2,1.5)],inspection:'Keep the pit access open',wrongInspection:'Close the pit access'},
 chapter:{titles:['Split Crossing','After-hours Road Crossing'],descriptions:['Two protected approaches with a clear crossing','Inspect, open the route and clear it after use'],slots:[slot('chapter',1.32,1),slot('chapter',1.32,-1.26),slot('chapter',-2.32,1),slot('chapter',-2.32,-1.26),slot('chapter',2.45,2.13,0,2.26),slot('chapter',-3.45,-2.39,0,2.26)],inspection:'Keep the marked crossing clear',wrongInspection:'Fill the crossing with barriers'},
 met:{titles:['Secure Kit Compound','Live Delivery Changeover'],descriptions:['Build two corners and a delivery gap','Open the delivery route then return the compound kit'],slots:[slot('met',1.45,2.9,Math.PI/2,2.25),slot('met',1.45,.65,Math.PI/2,2.25),slot('met',1.45,-1.6,Math.PI/2,2.25),slot('met',2.575,-2.725,0,2.25),slot('met',3.7,-1.6,Math.PI/2,2.25)],inspection:'Keep delivery lane clear',wrongInspection:'Block the delivery lane'},
 heras:{titles:['Corner Perimeter','Compound Strike'],descriptions:['Foot locations first, panels around a corner','Inspect then return panels before feet'],slots:[slot('foot',1.4,3.1,0,.7),slot('foot',1.4,0,0,.7),slot('foot',1.4,-3.1,0,.7),slot('foot',4.5,-3.1,0,.7),slot('heras',1.4,1.55,Math.PI/2,3,.075),slot('heras',1.4,-1.55,Math.PI/2,3,.075),slot('heras',2.95,-3.1,0,3,.075)],inspection:'Preserve the crew entrance',wrongInspection:'Block the crew entrance'},
};
/** Level three expands the medium venue drawing into a larger stadium job.
 * These are fictional game-slot patterns, not usable event or road plans. The
 * access corridor remains clear; each family adds real kit and longer strike. */
const STADIUM_SLOTS:Record<JobId,Slot[]>={
 ped:[...ADVANCED.ped.slots.slice(0,4),slot('ped',1.18,-1.92),slot('ped',-2.5,-1.92),ADVANCED.ped.slots[4]],
 mojo:[...ADVANCED.mojo.slots,slot('mojo',3,2.35,Math.PI/2,1.5),slot('mojo',-3,-.65,Math.PI/2,1.5),slot('mojo',-3,.85,Math.PI/2,1.5)],
 chapter:[...ADVANCED.chapter.slots,slot('chapter',1.32,3.26),slot('chapter',-2.32,-3.52)],
 met:[...ADVANCED.met.slots,slot('met',3.7,.65,Math.PI/2,2.25),slot('met',3.7,2.9,Math.PI/2,2.25)],
 heras:[...ADVANCED.heras.slots.slice(0,4),slot('foot',4.5,0,0,.7),slot('foot',4.5,3.1,0,.7),...ADVANCED.heras.slots.slice(4),slot('heras',4.5,-1.55,Math.PI/2,3,.075),slot('heras',4.5,1.55,Math.PI/2,3,.075)],
};
const ALL_JOBS=JOBS.flatMap(base=>[base,...([2,3] as const).map((level):Job=>{const a=ADVANCED[base.id];return {...base,level,title:a.titles[level-2],description:a.descriptions[level-2],cue:'Read the plan, select the build bay and align the piece. Keep access clear.',slots:level===3?STADIUM_SLOTS[base.id]:a.slots,inspection:a.inspection,wrongInspection:a.wrongInspection};})]);
const KIND:Record<Kind,string>={ped:'barrier',mojo:'Pit barrier',met:'Met',chapter:'Chapter 8',heras:'Heras panel',foot:'Heras foot'};
const THUMB={ped:'review-ped-barrier',mojo:'pit-straight-1m',chapter:'review-chapter-8',met:'review-met-barrier',heras:'heras_fence'} as const;
const MODEL={chapter:'review-chapter-8',met:'review-met-barrier'} as const;
const STAGE_MODELS=['pa-flown-array-box','pa-ground-sub','led-cabinet-500','light-moving-profile'] as const;

const GATE_Z=-5.05, LANE=-.48, TAU=Math.PI*2;
const ease=(n:number)=>n*n*(3-2*n);
const up=new T.Vector3(0,1,0);
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const white='#c9d5d6', blue='#1f3050', yellow='#ffcc48';
type Person={root:T.Group;legs:T.Group[];arms:T.Group[]};
type SoloMove={pickup:SoloGrip;drop:SoloGrip;profile:SoloGripProfile;phase:'approach'|'lift'|'carry'|'setdown'|'retreat';elapsed:number;travel:number;fromYaw:number;toYaw:number;maxError:number;samples:number;minBodyClearance:number;orientation:ReturnType<typeof soloCarryOrientation>;reach:number;maxWristError:number;herasRoute?:{stages:HerasCarryStage[];index:number;elapsed:number;start:T.Vector3};metRoute?:{stages:MetStage[];index:number;elapsed:number;start:T.Vector3}};
type Move={index:number;t:number; panel:T.Group; from:T.Vector3; to:T.Vector3; reverse:boolean; length:number; crewStart:T.Vector3[];solo?:SoloMove};

export function human(top:string, skin:string, crew=false):Person {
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
 return {root,legs,arms};
}
export function pose(p:Person,t:number,carry=false){
 p.legs.forEach((g,i)=>{g.rotation.x=Math.sin(t+(i?Math.PI:0))*.34;});
 p.arms.forEach((g,i)=>{g.rotation.x=carry?-1.05:-Math.sin(t+(i?Math.PI:0))*.24;});
}
function panelArt(piece:Slot,canonicalHeras=false):T.Group {
 if(canonicalHeras&&(piece.kind==='heras'||piece.kind==='foot'))return beginnerHerasInventory(piece.kind);
 if(piece.kind==='ped'||piece.kind==='heras'||piece.kind==='foot')return trainingKitArt(piece.kind,piece.width);
 if(piece.kind==='mojo')throw new Error('Mojo uses its articulated fold art');
 const g=kitModel(MODEL[piece.kind])!.clone(true);
 const b=new T.Box3().setFromObject(g),size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());
 g.position.sub(new T.Vector3(center.x,b.min.y,center.z));
 const p=new T.Group();p.add(g);
 if(size.z>size.x)p.rotation.y=Math.PI/2;
 const wrap=new T.Group();wrap.add(p);wrap.scale.setScalar(piece.width/Math.max(size.x,size.z,.01));
 return wrap;
}
class BarrierJob {
 readonly root:HTMLElement;
 private scene=new T.Scene();
 private camera=new T.OrthographicCamera(-6,6,6,-6,.1,90);
 private renderer:T.WebGLRenderer;
 private view:HTMLElement;
 private pick:HTMLButtonElement;
 private target:HTMLButtonElement;
 private undo:HTMLButtonElement;
 private exit:HTMLButtonElement;
 private restart:HTMLButtonElement;
 private progress:HTMLElement;
 private comms:HTMLElement;
 private crew:ReturnType<typeof makeMojoCrew>;
 private folds=new Map<T.Group,ReturnType<typeof buildMojoFoldMotion>>();
 private stageKit:T.Group[]=[];
 private closeView=false;
 private visitors:Person[]=[];
 private stack:T.Group[]=[];
 private get beginnerMet(){return this.job.id==='met'&&!this.job.level;}
 private fitted:T.Group[]=[];
 private guide=new T.Group();
 private gate:T.Group[]=[];
 private gateLamp:T.Mesh;
 private stageLights:T.Mesh[]=[];
 private delivery?:T.Group;
 private directPed?:PedDirectStockScene;
 private preparedPed:number|null=null;
 private directPhase='';
 private move?:Move;
 private walkBack?:{from:T.Vector3[];t:number;duration:number};
 private pedestrians=new PedestrianActors();
 private selected=false;
 private bay:BayChoice|null=null;
 private orientation:'along'|'cross'='along';
 private inspection=false;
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
 constructor(host:HTMLElement,private audio:AudioEngine,private onExit:()=>void,private job:Job,private directFork?:FleetGlb){
  const venue=compactBarrierVenue(job.id,job.level??1);
  this.crew=makeMojoCrew('crew',job.id==='mojo'?2:1);
  this.root=document.createElement('section');this.root.className='bc-shift';this.root.dataset.job=barrierKey(job.id,job.level??1);this.root.dataset.crewCount=String(this.crew.actors.length);this.root.dataset.kitArt=job.id==='mojo'?'articulated-pit':job.id==='ped'||job.id==='heras'?'detailed-native':'review-glb';this.root.dataset.venue=venue.id;this.root.dataset.venueScale=String(venue.scale);this.root.dataset.venueProfile=venue.profile;this.root.dataset.stockCount=String(job.slots.length);if(directFork)this.root.dataset.kitArt='canonical-direct-ped';
  this.root.innerHTML='<header class="bc-head"><div><small>LOAD OUT / '+venue.name+'</small><h2>'+job.title+'</h2></div><button data-bc="exit" aria-label="Back to shifts">Shifts</button></header><div class="bc-view" data-testid="barrier-view"><div class="bc-hud"><span>'+(this.crew.actors.length===1?'1 CREW · SOLO JOB':'2 CREW · WORKING TOGETHER')+'</span><button type="button" data-bc="camera" aria-pressed="false">Crew view</button></div></div><footer class="bc-footer"><div class="bc-brief"><small data-testid="barrier-count" aria-live="polite"></small><p data-testid="barrier-comms" aria-live="polite"></p></div><div class="bc-action-row"><button class="bc-primary" data-bc="pick">Pick up barrier</button><button class="bc-primary" data-bc="fit" hidden>Hook it on</button><button data-bc="undo" hidden>Undo</button><button data-bc="replay" hidden>Play again</button></div></footer><div class="bc-challenge" hidden><div class="bc-challenge-actions"></div><p class="bc-challenge-message" aria-live="polite"></p></div>';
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
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;
  this.renderer.domElement.setAttribute('aria-label','3D '+job.kit+' · '+job.title);
  this.view.prepend(this.renderer.domElement);host.append(this.root);
  this.camera.position.set(6.4,9.8,12.4);this.camera.up.copy(up);this.camera.lookAt(-.45,.46,-.72);this.camera.updateMatrixWorld();
  this.scene.background=new T.Color(venue.sky);this.scene.fog=new T.Fog(venue.sky,30,50);
  this.scene.add(new T.HemisphereLight(0xe4f2ff,0xc2a678,2.1));
  const light=new T.DirectionalLight(0xfff2db,2.6);light.position.set(-5,9,5);light.castShadow=true;
  Object.assign(light.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:.3,far:36});light.shadow.mapSize.set(1024,1024);
  light.shadow.normalBias=.024;light.shadow.intensity=.63;this.scene.add(light);
  const base=(size:[number,number,number],pos:[number,number,number],col:string)=>addBox(this.scene,size,pos,col,{shadow:false});
  base([84,.10,84],[0,-.08,0],venue.ground);
  // Indoor stage floors are genuinely different to a road or public queue.
  // Stage protection / layout seams are decorative; existing hitboxes stay at y=0.
  if(job.id==='mojo'){
   const floor=job.level===3?'#b4b7b4':job.level===2?'#72746e':'#54535a';
   const seam=job.level===3?'#8e9798':job.level===2?'#5b5d58':'#41424a';
   base([10.6,.022,11],[0,-.016,.05],floor);
   const spacing=job.level===1?.75:job.level===2?1.12:1.5;
   for(let x=-5.1;x<5.2;x+=spacing)base([.018,.012,10.95],[x,.001,.05],seam);
   for(let z=-5.3;z<5.4;z+=spacing)base([10.55,.012,.018],[0,.002,z],seam);
  }else{
   base([3.65,.025,17],[-.52,-.015,-.1],venue.lane);
   base([3.10,.024,16.9],[-.52,-.001,-.1],new T.Color(venue.lane).lerp(new T.Color(venue.trim),.12).getStyle());
   if(job.id==='ped')for(let z=-4.6;z<5;z+=.85)base([3.05,.012,.018],[-.52,.016,z],new T.Color(venue.lane).multiplyScalar(.76).getStyle());
   else{for(const x of [-2.08,1.04])base([.038,.016,11.35],[x,.022,.78],'#dad5ae');for(let i=0;i<5;i++)base([.34,.017,.075],[-1.35+i*.43,.028,4.87],'#e2dbc4');}
  }
  base([3.05,.024,3.35],[-3.58,-.002,2.9],'#626f71');
  const setting=buildBarrierVenue(venue);this.scene.add(setting);this.root.dataset.venueArt=String(setting.userData.venuePieces);
  for(let i=0;i<(venue.profile==='community'||venue.profile==='compound'?8:0);i++){
   const x=i%2?-6.6:6.5,z=4-i*1.40;
   for(const [j,dx,dz] of [[0,0,0],[1,.29,.20],[2,-.22,-.24]]){
    const m=new T.Mesh(new T.IcosahedronGeometry(.75,1),new T.MeshStandardMaterial({color:['#537645','#61834d','#65844a'][j],roughness:1,flatShading:true}));
    m.position.set(x+dx,.41+j*.10,z+dz);m.scale.set(1,.77,1.24);m.castShadow=true;this.scene.add(m);
   }
  }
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
  if(job.id==='mojo'){
   gateStructure.visible=false;
   const stageKit=(id:typeof STAGE_MODELS[number],x:number,y:number,z:number,w:number,h:number,d:number)=>{
    const model=kitModel(id)!.clone(true),b=new T.Box3().setFromObject(model),size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());model.position.sub(new T.Vector3(center.x,b.min.y,center.z));
    const group=new T.Group();group.add(model);group.scale.setScalar(Math.min(w/Math.max(.001,size.x),h/Math.max(.001,size.y),d/Math.max(.001,size.z)));group.position.set(x,y,z);this.scene.add(group);this.stageKit.push(group);
   };
   const tube=(a:T.Vector3,b:T.Vector3,r=.035)=>{const delta=b.clone().sub(a);const m=addCylinder(this.scene,r,delta.length(),a.clone().add(b).multiplyScalar(.5).toArray() as [number,number,number],'#acb7bc',{seg:7});m.quaternion.setFromUnitVectors(up,delta.normalize());};

   addBox(this.scene,[6.8,.46,2.55],[0,.23,-3.48],'#20282e');
   for(let i=0;i<7;i++)addBox(this.scene,[.94,.06,2.48],[-2.88+i*.96,.475,-3.48],'#39444d');
   for(const x of [-3,3]){
    for(const dx of [-.15,.15])for(const dz of [-.15,.15])tube(new T.Vector3(x+dx,.45,-4.55+dz),new T.Vector3(x+dx,3.30,-4.55+dz));
    for(let y=.52;y<3.25;y+=.38)for(const z of [-4.70,-4.40])tube(new T.Vector3(x-.15,y,z),new T.Vector3(x+.15,y+.37,z),.026);
    for(let i=0;i<3;i++)stageKit('pa-flown-array-box',x,1.12+i*.44,-3.7,.61,.44,.58);
    stageKit('pa-ground-sub',x,.48,-3.2,.72,.58,.67);
   }
   for(const y of [3.12,3.42])for(const z of [-4.70,-4.40])tube(new T.Vector3(-3.15,y,z),new T.Vector3(3.15,y,z));
   for(let x=-3.15;x<3.05;x+=.45)for(const z of [-4.70,-4.40])tube(new T.Vector3(x,3.12,z),new T.Vector3(x+.45,3.42,z),.025);
   for(const x of [-2,-.66,.66,2]){
    stageKit('light-moving-profile',x,2.71,-4.25,.39,.44,.4);
    this.stageLights.push(addBox(this.scene,[.19,.19,.035],[x,2.85,-3.99],'#40516b'));
   }
   for(let row=0;row<2;row++)for(let col=0;col<10;col++)stageKit('led-cabinet-500',-2.25+col*.5,.65+row*.50,-4.5,.50,.50,.14);
   const scr=new T.Mesh(new T.PlaneGeometry(4.9,.94),new T.MeshBasicMaterial({map:tex}));scr.position.set(0,1.13,-4.30);this.scene.add(scr);
  }
  if(job.id==='chapter'){
   for(let x=-1.9;x<1.0;x+=.52)base([.28,.018,3.95],[x,.035,-.2],'#dedad1');
   for(const x of [-2.68,1.78]){addBox(this.scene,[.13,1.3,.13],[x,.65,-3.3],white);addBox(this.scene,[.27,.58,.25],[x,1.44,-3.3],blue);this.stageLights.push(addBox(this.scene,[.18,.18,.07],[x,1.5,-3.15],'#e19a46'));}
  }
  if(job.id==='met'||job.id==='heras'){
   base([3.4,.035,6.5],[3.45,.009,.28],'#586872');
   for(const x of (job.id==='met'&&job.level===3?[2.3,2.9]:[2.7,3.9]))for(const z of [-.55,1.15]){addBox(this.scene,[.81,.085,.81],[x,.043,z],'#a98c54');addBox(this.scene,[.69,.63,.69],[x,.35,z],z<0?'#27394a':'#555c62');}
   if(job.id==='met'){
    this.delivery=new T.Group();addBox(this.delivery,[.85,.20,1.28],[0,.43,0],'#edbd45');addBox(this.delivery,[.81,.62,.67],[0,.78,-.31],blue);addBox(this.delivery,[.73,.11,.62],[0,.59,.38],yellow);
    for(const x of [-.38,.38])for(const z of [-.43,.43])addCylinder(this.delivery,.15,.12,[x,.15,z],'#222a30',{rot:[0,0,Math.PI/2]});this.delivery.position.set(-.5,0,6.7);this.scene.add(this.delivery);
   }
  }
  // Only the job's counted stock is on the carrier. Modern pit sections
  // fold and unfold independently, using the same artwork as the flagship.
  if(this.directFork){const canonical=kitModel('review-ped-barrier');if(!canonical)throw new Error('Approved individual PED art unavailable');this.directPed=new PedDirectStockScene(this.scene,canonical,this.directFork,this.audio);this.stack=[...this.directPed.panels];}
  else for(const piece of [...job.slots].reverse()){
   let m:T.Group;
   if(piece.kind==='mojo'){const fold=buildMojoFoldMotion();m=fold.root;m.scale.x=piece.width;this.folds.set(m,fold);}
   else m=panelArt(piece,this.canonicalHeras);
   if(this.canonicalHeras)m.userData.herasInstanceId=barrierKey(job.id,job.level??1)+':'+(job.slots.indexOf(piece)+1);
   this.stack.push(m);this.scene.add(m);
  }
  if(!this.directPed){
  const rack=new T.Group();rack.position.copy(RACK);this.scene.add(rack);
  const rw=job.id==='heras'?3.25:job.id==='mojo'?1.72:2.58,rd=this.beginnerMet?BEGINNER_MET.rackDepth:job.id==='mojo'?1.42:job.id==='heras'&&job.level===3?2.75:2.50;
  const rackHeight=job.id==='mojo'&&job.level===3?1.30:.78;
  const rackColor=job.id==='mojo'?'#283238':'#366586';
  for(const x of [-rw/2+.055,rw/2-.055]){
   addBox(rack,[.09,.11,rd],[x,.075,.54],rackColor,{metal:.55});
   for(const z of [-rd/2+.54,rd/2+.54]){addBox(rack,[.095,rackHeight,.095],[x,rackHeight/2,z],rackColor,{metal:.55});addBox(rack,[.14,.065,.14],[x,rackHeight+.01,z],'#a6b6bb',{metal:.55});}
  }
  for(const z of [-rd/2+.54,rd/2+.54])addBox(rack,[rw,.09,.09],[0,.075,z],rackColor,{metal:.55});
  if(job.id==='mojo'){
   for(const x of [-rw/2+.08,rw/2-.08])for(const z of [-rd/2+.54,rd/2+.54])addCylinder(rack,.10,.09,[x,.09,z],'#23292c',{rot:[0,0,Math.PI/2]});
   addBox(this.scene,[.45,.24,.27],[RACK.x+1.17,.12,RACK.z+.98],'#526443',{metal:.35});
   addBox(this.scene,[.46,.045,.29],[RACK.x+1.17,.252,RACK.z+.98],'#394b36',{metal:.4});
  }
  }
  for(const x of [-4.58,-2.22]){
   addBox(this.scene,[.06,.10,1.20],[x,.065,2.98],yellow);
   addBox(this.scene,[.16,.11,.14],[x,.07,3.50],blue);
  }
  for(const z of (job.id==='mojo'?[]:job.id==='ped'?[-2.6]:[-2.6,.7,3.7])){
   const flagX=-5.3;
   addCylinder(this.scene,.05,2.35,[flagX,1.175,z],white,{seg:8});
   addBox(this.scene,[.57,.38,.025],[flagX+.29,2.11,z],z===.7?'#edaa40':'#275d7a');
  }
  this.crew.actors.forEach(a=>this.scene.add(a.root));this.scene.add(this.guide,this.ghost);this.ghost.visible=false;this.restock();
  for(const s of job.slots)for(const q of [-.32,0,.32]){
   const mark=addBox(this.scene,[s.width*.15,.018,.052],[s.pos.x+Math.cos(s.yaw)*s.width*q,.021,s.pos.z-Math.sin(s.yaw)*s.width*q],'#e6bb57',{shadow:false});mark.rotation.y=s.yaw;
  }
  addBox(this.guide,[.44,.022,2.21],[0,.027,0],'#eab53b',{shadow:false});
  for(const z of [-1.06,1.06])addBox(this.guide,[.64,.028,.10],[0,.042,z],'#fff1a3',{shadow:false});
  for(const x of [-.29,.29])addBox(this.guide,[.052,.027,2.16],[x,.041,0],'#fff1a3',{shadow:false});
  for(let i=0;i<6;i++){const v=human(['#ae5260','#3d83a1','#e09946','#5c638f','#2d7570','#aa6644'][i],['#955936','#e2b78a','#a97049'][i%3]);v.root.visible=false;this.visitors.push(v);this.scene.add(v.root);}
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);this.observer.observe(this.root.querySelector('.bc-footer')!);this.observer.observe(this.root.querySelector('.bc-challenge')!);this.resize();
  this.root.addEventListener('click',e=>{
   const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-bc]');if(!b||b.disabled)return;
   if(b===this.exit){this.onExit();return;}
   if(b===this.restart){this.reset();return;}
   if(b.dataset.bc==='camera'){this.closeView=!this.closeView;b.textContent=this.closeView?'Site view':'Crew view';b.setAttribute('aria-pressed',String(this.closeView));this.frameCamera();return;}
   if(this.move)return;
   if(this.directPed&&this.directAction(b,e.detail===0))return;
   const challenge=b.dataset.challenge;
   if(challenge){
    if(challenge==='bay'){this.bay=b.dataset.bay as BayChoice;this.correction='';}
    if(challenge==='turn'){this.orientation=this.orientation==='along'?'cross':'along';this.correction='';}
    if(challenge==='inspect'){if(b.dataset.correct==='yes'){this.inspection=false;this.correction='';this.completeBuild();}else{this.correction='Access must remain clear. Check the plan again.';this.audio.play('invalid');}}
    if(challenge==='strike'&&this.open&&!this.finished){this.open=false;this.striking=true;this.correction='';this.visitors.forEach(v=>v.root.visible=false);this.gate.forEach(g=>g.rotation.y=0);for(const l of this.stageLights){const m=l.material as T.MeshStandardMaterial;m.emissive.set('#000000');m.emissiveIntensity=0;}}
    if(challenge==='return'&&this.striking){if(b.dataset.correct==='no'){this.correction=this.job.id==='heras'?'Return the panels before collecting their feet.':'Return the installed kit to the rack, not the lane.';this.audio.play('invalid');}else{this.correction='';this.start(true,e.detail===0);return;}}
    this.sync();return;
   }
   if(this.open||this.finished||this.inspection||this.striking)return;
   if(b===this.pick){this.selected=true;this.bay=null;this.orientation='along';this.correction='';this.audio.play('pickup');this.sync();if(e.detail===0)(this.job.level?this.challengeControls.querySelector('button'):this.target)?.focus();}
   if(b===this.target&&this.selected){if(this.job.level){const next=this.job.slots[this.fitted.length];const issue=validBarrierPlacement(this.bay,this.orientation,next.yaw,next.kind);if(issue){this.correction=issue;this.audio.play('invalid');this.sync();return;}}this.start(false,e.detail===0);}
   if(b===this.undo){
    if(this.selected){this.selected=false;this.sync();if(e.detail===0)this.pick.focus();}
    else if(this.fitted.length)this.start(true,e.detail===0);
   }
  },{signal:this.abort.signal});
  if(job.level){
   const canvas=this.renderer.domElement;canvas.style.touchAction='none';
   canvas.addEventListener('pointerdown',e=>{if(!this.selected||this.move||this.inspection||this.striking)return;this.dragPointer=e.pointerId;canvas.setPointerCapture(e.pointerId);this.moveGhost(e);},{signal:this.abort.signal});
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
  this.audio.requestVoice([this.job.level?'gaffer.festival.plan':'gaffer.barrier.'+this.job.id+'_intro'],{force:true});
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
 if(kind==='mojo')return RACK.clone().add(new T.Vector3(0,.12+i*.13,.52));
 if(this.beginnerMet)return metStockPosition(RACK,i);
 if(kind==='foot')return RACK.clone().add(new T.Vector3((i%2?-.42:.42),0,1.05+Math.floor((i-this.job.slots.filter(x=>x.kind==='heras').length)/2)*(this.job.level===3?.32:.47)));
 return RACK.clone().add(new T.Vector3(0,0,-.3+i*.29));
 }
 private restock(keepCrew=false){
  if(this.directPed){if(!keepCrew){const a=this.crew.actors[0];this.pedestrians.move(a.root,this.directPed.phase==='delivery-ready'?this.directPed.bank:this.directPed.crewRest,this.pedestrianSolids(),0,true);a.root.rotation.y=Math.PI;a.pose(0,false,0,0);}return;}
  for(const [i,m] of this.stack.entries())if(!this.fitted.includes(m)&&m!==this.move?.panel){m.position.copy(this.rackPosition(i));m.rotation.y=0;this.folds.get(m)?.setOpen(0);}
  if(!keepCrew)this.crew.actors.forEach((a,i)=>{this.pedestrians.move(a.root,this.crewRest(i),this.pedestrianSolids(),0,true);a.root.rotation.y=Math.PI;a.pose(0,false,0,0);});
 }
 private crewRest(i:number){if(this.directPed)return this.directPed.crewRest.clone();return RACK.clone().add(new T.Vector3(this.crew.actors.length===1?0:i?1.02:-1.02,0,this.job.id==='met'||this.job.id==='heras'?2.35:1.78));}
 private reset(){
  this.fitted=[];this.move=undefined;this.walkBack=undefined;this.preparedPed=null;this.directPed?.reset();this.selected=false;this.open=false;this.inspection=false;this.striking=false;this.finished=false;this.bay=null;this.orientation='along';this.correction='';this.time=0;
  this.gate.forEach(g=>g.rotation.y=0);if(this.delivery)this.delivery.position.z=6.7;for(const l of this.stageLights){const m=l.material as T.MeshStandardMaterial;m.emissive.set('#000000');m.emissiveIntensity=0;}this.visitors.forEach(v=>v.root.visible=false);this.restock();this.sync();this.audio.requestVoice([this.job.level?'gaffer.festival.plan':'gaffer.barrier.'+this.job.id+'_intro'],{force:true});this.pick.focus({preventScroll:true});
 }
 private resize(){
  const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));this.renderer.setSize(w,h,false);this.frameCamera();this.renderer.render(this.scene,this.camera);
  const foot=this.root.querySelector('.bc-footer')!.getBoundingClientRect().height,challenge=this.root.querySelector('.bc-challenge')!.getBoundingClientRect().height;
  document.documentElement.style.setProperty('--bc-caption-offset',String(Math.round(foot+challenge))+'px');
 }
 private frameCamera(){
  const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;
  const aspect=w/h,portrait=aspect<.95;
  if(this.closeView){
   const returning=this.walkBack?this.crew.actors.reduce((v,a)=>v.add(a.root.position),new T.Vector3()).multiplyScalar(1/this.crew.actors.length):null;
   const active=this.move?.panel.position??(this.directPed?.busy?this.directPed.getFocus():null)??returning??(this.selected?this.job.slots[Math.min(this.fitted.length,this.job.slots.length-1)].pos:this.open?(this.canonicalHeras?new T.Vector3(HERAS_BEGINNER.runX,0,0):new T.Vector3(-.55,0,-3.7)):RACK);
   const focus=active.clone().setY(.65);
   this.camera.position.copy(focus).add(new T.Vector3(2,5.2,7));this.camera.lookAt(focus);this.camera.updateMatrixWorld();
   const hh=Math.max(2.65,2.30/aspect),hw=hh*aspect;Object.assign(this.camera,{left:-hw,right:hw,top:hh,bottom:-hh});
  }else{
   const focus=new T.Vector3(-.4,.65,-.1);
   this.camera.position.copy(focus).add(portrait?new T.Vector3(.80,12.6,6.35):new T.Vector3(6.4,9.8,12.4));
   this.camera.lookAt(focus);this.camera.updateMatrixWorld();
   // Fit the usable board rather than the empty scenery. Includes the
   // rack, both workers, gates/stage and every advanced drawing slot.
   const points:T.Vector3[]=[];
   const box=(x0:number,x1:number,z0:number,z1:number,y:number)=>{for(const x of [x0,x1])for(const z of [z0,z1])for(const v of [0,y])points.push(new T.Vector3(x,v,z));};
   box(-5.18,-1.55,1.9,this.directPed?5.65:this.beginnerMet?5.3:this.job.id==='heras'&&this.job.level===3?5.3:4.95,2.1);if(this.directPed)box(-4.25,-2.5,-5.1,4.9,2.55);
   if(this.job.id==='mojo')box(-3.55,3.55,-4.8,-2.1,3.45);else box(-2.45,1.45,-5.4,-4.6,2.5);
   if(this.job.id==='met'||this.job.id==='heras')box(2.0,4.9,-2,2.8,.8);
   for(const slot of this.job.slots){const dx=Math.abs(Math.cos(slot.yaw))*slot.width/2+.23,dz=Math.abs(Math.sin(slot.yaw))*slot.width/2+.23;box(slot.pos.x-dx,slot.pos.x+dx,slot.pos.z-dz,slot.pos.z+dz,slot.kind==='heras'?2.1:1.3);}
   const bounds=new T.Box2();for(const point of points){const p=point.applyMatrix4(this.camera.matrixWorldInverse);bounds.expandByPoint(new T.Vector2(p.x,p.y));}
   const c=bounds.getCenter(new T.Vector2()),size=bounds.getSize(new T.Vector2()),hh=Math.max(size.y*.58,size.x*.58/aspect),hw=hh*aspect;
   Object.assign(this.camera,{left:c.x-hw,right:c.x+hw,top:c.y+hh,bottom:c.y-hh});
  }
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
  if(soloKit(piece.kind)||this.directPed&&piece.kind==='ped'){
   const solids=this.pedestrianSolids(panel),fromYaw=panel.rotation.y,toYaw=reverse?0:piece.yaw,contact=herasInventoryContact(panel),reach=contact?.assetId==='fence_foot'?.46:.40,herasPanel=contact?.assetId==='heras_fence',corner=this.beginnerMet&&Math.abs(piece.yaw)<.01,siteFacing=corner?0:Math.PI/2;
   const sourceFoot=herasFootSolid(panel,'held-foot-pickup',move.from,fromYaw),destFoot=herasFootSolid(panel,'held-foot-drop',move.to,toYaw);
   const pickup=this.beginnerMet?metGripAt(move.from,reverse?siteFacing:Math.PI,solids,this.crew.actors[0].root.position):soloGripAt(move.from,fromYaw,sourceFoot?[...solids,sourceFoot]:solids,this.crew.actors[0].root.position,reach,herasPanel?(reverse?Math.PI/2:Math.PI):undefined);
   const drop=pickup&&(this.beginnerMet?metGripAt(move.to,reverse?Math.PI:siteFacing,solids,pickup.root):soloGripAt(move.to,toYaw,destFoot?[...solids,destFoot]:solids,pickup.root,reach,herasPanel?(reverse?Math.PI:Math.PI/2):undefined));
   if(!pickup||!drop){this.correction='The game crew cannot reach the marked grip. Clear the route and try again.';this.audio.play('invalid');this.sync();return;}
   const orientation=soloCarryOrientation(fromYaw,pickup.facing,toYaw,drop.facing),stages=herasPanel?herasPanelCarryRoute(pickup,drop,fromYaw,orientation.endYaw,reverse,RACK,LANE-.42,solids):null;
   if(herasPanel&&!stages){this.correction='The game crew cannot carry this panel through the clear rack lane.';this.audio.play('invalid');this.sync();return;}
   const siteYaw=corner?Math.PI:-Math.PI/2,metStages=this.beginnerMet?metCarryRoute(reverse?drop:pickup,reverse?pickup:drop,siteYaw,corner,reverse,solids):null;
   if(this.beginnerMet&&!metStages){this.correction='The game crew cannot carry the Met through the marked clear route.';this.audio.play('invalid');this.sync();return;}
   move.solo={pickup,drop,profile:piece.kind==='ped'?{height:.65,lift:.22,crouch:.08}:contact?{...SOLOCARRY[piece.kind as keyof typeof SOLOCARRY],height:contact.gripHeight}:SOLOCARRY[piece.kind as keyof typeof SOLOCARRY],phase:'approach',elapsed:0,travel:0,fromYaw,toYaw:this.beginnerMet?(reverse?0:siteYaw):orientation.endYaw,maxError:0,samples:0,minBodyClearance:Infinity,orientation,reach,maxWristError:0,...stages?{herasRoute:{stages,index:0,elapsed:0,start:pickup.root.clone()}}:{},...metStages?{metRoute:{stages:metStages,index:0,elapsed:0,start:pickup.root.clone()}}:{}};
   this.root.dataset.soloKit=piece.kind;this.root.dataset.soloGripActive='false';this.root.dataset.soloGripMaxError='0';this.root.dataset.soloGripSamples='0';this.root.dataset.soloMinBodyClearance='1';if(contact)this.root.dataset.herasWristMaxError='0';
  }
  this.move=move;if(this.directPed&&!reverse)this.preparedPed=null;this.selected=false;this.ghost.visible=false;this.sync();
 }
 private directAction(b:HTMLButtonElement,keyboard:boolean){
  const d=this.directPed!;if(d.busy)return true;
  if(b===this.pick){
   this.walkBack=undefined;
   if(d.phase==='delivery-ready'){d.startDelivery();this.sync();return true;}
   if(d.phase==='release-ready'){d.startRelease();this.sync();return true;}
   if(d.phase==='strap-ready'){d.startStrap();this.sync();return true;}
   if(d.phase==='collect-ready'){d.startCollect();this.sync();return true;}
   if(d.phase==='work'&&this.open){this.open=false;this.striking=true;this.visitors.forEach(v=>v.root.visible=false);this.gate.forEach(g=>g.rotation.y=0);this.sync();return true;}
   if(d.phase==='work'&&this.striking){this.start(true,keyboard);return true;}
   if(d.phase==='work'&&!this.selected){const i=this.stack.length-1-this.fitted.length;if(d.startExtract(i)){this.correction='';this.audio.play('pickup');this.sync();}return true;}
  }
  if(b===this.undo&&this.selected&&this.preparedPed!==null){const i=this.preparedPed;this.selected=false;this.preparedPed=null;d.startRepack(i);this.sync();return true;}
  return false;
 }
 private syncDirect(){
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
  this.pick.hidden=true;this.target.hidden=true;this.undo.hidden=true;this.restart.hidden=true;
  this.progress.textContent=count+' / '+this.stack.length+' PEDS · '+d.remaining+' IN STOCK';
  const labels:Partial<Record<typeof p,[string,string]>>={
   'delivery-ready':['Signal PED delivery','Banksman in place. Bring the counted strapped pack into the marked stock bay.'],
   'delivery-approach':['','F25 bringing the strapped pack to the marked bay…'],
   'delivery-lower':['','Setting the actual pack onto the ground…'],
   'delivery-withdraw':['','Forklift backing clear of the stock bay…'],
   'release-ready':['Release orange strap','Pack landed. Release the orange strap before taking individual barriers.'],
   'release':['','Crew releasing the ratchet and stowing the strap…'],
   'extract':['','Solo crew pulling the outside barrier clear of the nested feet…'],
   'repack':['','Returning this same barrier to its original nested stock position…'],
   'strap-ready':['Secure returned pack','All four original barriers are back. Secure the orange strap.'],
   'strap':['','Crew securing the returned pack…'],
   'collect-ready':['Collect PED pack','The counted pack is strapped, ready for the F25 to collect.'],
   'collect-spotter':['','Solo worker walking to the clear delivery signal point…'],
   'collect-approach':['','Forklift approaching the returned pack…'],
   'collect-lift':['','Lifting the same secured pack…'],
   'collect-withdraw':['','Returning the same four barriers to the yard…'],
   'complete':['','All four original barriers returned. Lovely.']};
  if(p==='work'&&this.open){this.pick.hidden=false;this.pick.textContent='Begin get-out';this.progress.textContent='GATES OPEN';this.comms.textContent='Queue is ready. Begin get-out when the show is finished.';return;}
  if(p==='work'&&this.striking){this.progress.textContent=(this.stack.length-count)+' / '+this.stack.length+' RETURNED';this.comms.textContent='Return the same counted barriers to their nested stock positions.';if(!this.move&&count){this.pick.hidden=false;this.pick.textContent='Return barrier';}return;}
  const label=labels[p];if(label){this.comms.textContent=label[1];if(label[0]&&!d.busy){this.pick.hidden=false;this.pick.textContent=label[0];}}
  if(p==='complete'){this.progress.textContent='SHIFT COMPLETE · ALL 4 RETURNED';this.restart.hidden=false;this.root.dataset.phase='complete';}
  else if(p!=='work')this.root.dataset.phase=p;
 }
 private sync(){
  const count=this.fitted.length;
  if(this.canonicalHeras){
   const held=this.move?.panel,stock=this.stack.filter(p=>!this.fitted.includes(p)&&p!==held),installed=this.fitted.filter(p=>p!==held);
   const countKit=(arr:T.Group[])=>({feet:arr.filter(p=>herasInventoryContact(p)?.assetId==='fence_foot').length,panels:arr.filter(p=>herasInventoryContact(p)?.assetId==='heras_fence').length});
   const actualIds=this.stack.map(p=>({id:p.userData.herasInstanceId,asset:herasInventoryContact(p)?.assetId,source:herasInventoryContact(p)?.source,mesh:p.children[0]?.children.some(c=>c instanceof T.Mesh)??false}));
   this.root.dataset.herasInventoryArt='canonical-procedural';this.root.dataset.herasInventoryIds=JSON.stringify(actualIds);this.root.dataset.herasStock=JSON.stringify(countKit(stock));this.root.dataset.herasFitted=JSON.stringify(countKit(installed));this.root.dataset.herasHeld=held?herasInventoryContact(held)?.assetId??'':'';
   const seat=herasSeating(installed.filter(p=>herasInventoryContact(p)?.assetId==='heras_fence'),installed.filter(p=>herasInventoryContact(p)?.assetId==='fence_foot'));
   this.root.dataset.herasSeatedPosts=String(seat.seated);this.root.dataset.herasDistinctSockets=String(seat.distinctSockets);this.root.dataset.herasSeatMaxError=seat.maxError.toFixed(5);this.root.dataset.herasSeatMinDepth=seat.minDepth.toFixed(5);this.root.dataset.herasSocketsUsed=JSON.stringify(seat.used);
  }
  this.root.dataset.placed=String(count);this.root.dataset.phase=this.finished?'complete':this.open?'open':this.move?'carry':this.inspection?'inspect':this.striking?'strike':this.selected?'place':'pick';
  const next=this.job.slots[Math.min(count,this.job.slots.length-1)], label=KIND[next.kind];
  this.progress.textContent=this.open?this.job.done:count+' / '+this.job.slots.length+' PIECES';
  if(this.job.id==='ped'&&!this.job.level&&!this.open)this.progress.textContent=count+' / 4 BARRIERS';
  this.pick.textContent='Pick up '+label;this.target.textContent=next.kind==='foot'?'Place foot':next.kind==='heras'?'Fit panel':'Hook it on';
  this.comms.textContent=this.open?(this.job.level?'Drawing matched · all '+this.job.slots.length+' pieces fitted.':this.job.finish):this.move?(this.move.reverse?'Crew returning the piece…':this.crew.actors.length===1?'Carrying the piece…':'Two crew working together…'):this.selected?(this.job.level?'Drag to the marked bay and match its orientation.':'Tap the marked spot to fit it.'):count?'Pick up the next '+label+'.':'Gaffer: '+this.job.cue;
  this.pick.hidden=this.finished||this.inspection||this.striking||this.open||!!this.move||this.selected;this.target.hidden=this.finished||this.inspection||this.striking||this.open||!!this.move||!this.selected;
  this.undo.hidden=this.finished||this.inspection||this.striking||this.open||!!this.move||(!this.selected&&!count);
  this.restart.hidden=!(this.finished||(this.open&&this.job.level!==3));
  if(this.closeView)this.frameCamera();
  this.guide.visible=!this.open&&this.selected&&!this.striking&&!this.inspection;
  if(count<this.job.slots.length){this.guide.position.copy(next.pos).setY(.025);this.guide.rotation.y=next.yaw-Math.PI/2;this.guide.scale.set(1,1,next.width/2.26);}
  (this.gateLamp.material as T.MeshStandardMaterial).color.set(this.open?'#50ee91':'#f3ae43');
  if(this.job.level)this.syncChallenge();
  if(this.directPed)this.syncDirect();
  this.align();
 }
 private pedestrianSolids(skip?:T.Group):PedestrianSolid[]{
  const solids:PedestrianSolid[]=this.fitted.flatMap((p,i)=>{const slot=this.job.slots[i];if(p===skip)return [];if(slot.kind==='foot'){const foot=herasFootSolid(p,'installed-foot-'+i);return foot?[foot]:[];}return [{id:'installed-'+i,x:slot.pos.x,z:slot.pos.z,halfX:slot.width/2,halfZ:.09,yaw:slot.yaw}];});
  if(this.directPed)solids.push(...this.directPed.stockSolids(skip));
  else if(this.job.id==='met'||this.job.id==='heras'){
   // The actual rack is open between low front/rear beams. Register its
   // upright end/side rails and remaining upright stock, not an invisible
   // solid rectangle over the opening that the game worker picks from.
   const rw=this.job.id==='heras'?3.25:2.58,rd=this.beginnerMet?BEGINNER_MET.rackDepth:this.job.id==='heras'&&this.job.level===3?2.75:2.50;
   for(const side of [-1,1])solids.push({id:'rack-side-'+side,x:RACK.x+side*(rw/2-.055),z:RACK.z+.54,halfX:.055,halfZ:rd/2});
   for(const [i,p] of this.stack.entries()){
    const piece=this.job.slots[this.stack.length-1-i];
    if(p===skip||this.fitted.includes(p))continue;
    if(piece.kind==='foot'){const foot=herasFootSolid(p,'stock-foot-'+i);if(foot)solids.push(foot);continue;}
    solids.push({id:'stock-'+i,x:p.position.x,z:p.position.z,halfX:piece.width/2,halfZ:this.beginnerMet?.39:.08,yaw:p.rotation.y});
   }
  }else solids.push({id:'carrier-rack',x:RACK.x,z:RACK.z,halfX:(this.job.id==='mojo'?1.72:2.58)/2,halfZ:(this.job.id==='mojo'?1.42:2.50)/2});
  if(this.beginnerMet&&this.delivery)solids.push({id:'met-delivery-vehicle',x:this.delivery.position.x,z:this.delivery.position.z,halfX:.457,halfZ:.65});
  if(this.job.id==='mojo')solids.push({id:'stage-deck',x:0,z:-3.48,halfX:3.4,halfZ:1.275});
  if(this.job.id==='met'||this.job.id==='heras'){for(const x of (this.job.id==='met'&&this.job.level===3?[2.3,2.9]:[2.7,3.9]))for(const z of [-.55,1.15])solids.push({id:'kit-case-'+x+'-'+z,x,z,halfX:.405,halfZ:.405});}
  if(this.job.id!=='mojo'){solids.push({id:'entry-post-l',x:-2.18,z:GATE_Z,halfX:.15,halfZ:.15},{id:'entry-post-r',x:1.18,z:GATE_Z,halfX:.15,halfZ:.15});if(!this.open)solids.push({id:'entry-leaves',x:-.5,z:GATE_Z,halfX:1.58,halfZ:.07});}
  return solids;
 }
 private completeBuild(){
  this.open=true;markCrew('Barriers');this.time=0;this.audio.play('complete');this.audio.requestVoice([this.job.level?'gaffer.v3.ops.mojo.handover':'gaffer.barrier.'+this.job.id+'_done'],{force:true});
  if(this.job.level!==3)recordBarrierProgress(this.job.id,this.job.level??1);
 }
 private syncChallenge(){
  const count=this.fitted.length,total=this.job.slots.length;
  const button=(label:string,key:string,attrs='')=>'<button type="button" data-bc="challenge" data-challenge="'+key+'" '+attrs+'>'+label+'</button>';
  let html='',message=this.correction;
  if(this.finished){this.progress.textContent='SHIFT COMPLETE · ALL KIT RETURNED';this.comms.textContent='All '+total+' pieces back on the rack. Lovely.';}
  else if(this.inspection){this.progress.textContent='BUILD READY · FINAL CHECK';this.comms.textContent='Choose the correct handover before opening.';html=button(this.job.wrongInspection!,'inspect','data-correct="no"')+button(this.job.inspection!,'inspect','data-correct="yes"');}
  else if(this.open&&this.job.level===3){this.comms.textContent='Show ready. Watch the reveal, then strike your build.';html=button('Begin strike','strike');}
  else if(this.striking){this.progress.textContent=(total-count)+' / '+total+' RETURNED';this.comms.textContent='Return each piece to its rack. Keep the lane clear.';if(!this.move){const next=this.job.slots[count-1];html=button(this.job.id==='heras'&&next.kind==='heras'?'Remove feet first':'Leave kit in lane','return','data-correct="no"')+button('Return '+KIND[next.kind],'return','data-correct="yes"');}}
  else if(this.selected&&!this.move){const next=this.job.slots[count];const active=(b:BayChoice)=>'data-bay="'+b+'" aria-pressed="'+(this.bay===b)+'"';html=button('Access lane','bay',active('lane'))+button('Build bay','bay',active('build'))+button('Kit bay','bay',active('wrong'));if(next.kind!=='foot')html+=button('Turn 90° · '+(this.orientation==='along'?'↔':'↕'),'turn');message=message||'Plan: '+(next.kind==='foot'?'foot position':barrierOrientation(next.yaw)==='along'?'↔ along':'↕ across')+' · drag the piece to the marker, or use the bay buttons.';}
  else if(!this.move&&!this.open&&!this.finished)message=message||'Check the marked plan and the open access route.';
  this.challengeControls.innerHTML=html;this.challengeMessage.textContent=message;
  this.root.querySelector<HTMLElement>('.bc-challenge')!.hidden=!html&&!message;
 }
 private finishMove(m:Move){
  if(m.solo){m.panel.rotation.y=m.solo.toYaw;this.root.dataset.soloGripActive='false';}
    m.panel.position.copy(m.to);this.move=undefined;
    if(m.reverse){this.fitted.pop();this.audio.play('undo');if(this.directPed){this.directPed.startRepack(this.stack.length-1-m.index);}else if(this.striking&&!this.fitted.length){this.striking=false;this.finished=true;recordBarrierProgress(this.job.id,this.job.level??1);this.audio.play('complete');}}
    else{
     this.fitted.push(m.panel);void this.audio.playYard(this.fitted.length%2?'kit.barrier_1':'kit.barrier_2');
     if(this.fitted.length===this.job.slots.length){if(this.job.level)this.inspection=true;else this.completeBuild();}
    }
    const here=this.crew.actors.map(a=>a.root.position.clone().setY(0));
    if(!this.open&&!this.inspection&&!m.reverse)this.walkBack={from:here,t:0,duration:reduce()?.06:.68};
    else if(m.reverse&&!this.directPed){this.restock(true);this.walkBack={from:here,t:0,duration:reduce()?.06:.68};}
    if(this.open)this.crew.actors.forEach((a,i)=>{a.root.position.copy(here[i]);a.root.rotation.y=-.32;a.pose(0,false,0,0);});
    this.sync();
    if(this.keyboardAfterMove){const next=this.finished?this.restart:this.inspection||this.striking||this.open&&this.job.level===3?this.challengeControls.querySelector<HTMLButtonElement>('button'):this.open?this.restart:this.pick;next?.focus({preventScroll:true});}
 }
 private updateSoloMove(m:Move,dt:number){
  const solo=m.solo!,actor=this.crew.actors[0],p=solo.profile,contact=herasInventoryContact(m.panel),solids=this.pedestrianSolids(m.panel),fast=reduce(),speed=fast?160:4.8;
  // The inactive block remains a real floor obstacle even while the worker
  // approaches or steps away; only the actually held piece is excluded.
  if(solo.phase==='approach'||solo.phase==='retreat'){const foot=herasFootSolid(m.panel,'held-foot-on-ground');if(foot)solids.push(foot);}
  solo.elapsed+=dt;m.t+=dt;
  const begin=(phase:SoloMove['phase'])=>{solo.phase=phase;solo.elapsed=0;};
  const stood=(goal:SoloGrip)=>{const arrived=this.pedestrians.move(actor.root,goal.root,solids,dt*speed);return arrived&&actor.root.position.distanceTo(goal.root)<(solo.metRoute?.003:.04);};
  const attach=(raised:number,yaw:number,facing:number,crouch:number,walk:boolean,delta?:T.Vector3)=>{
   actor.root.rotation.y=facing;const gripHeight=m.from.y+p.height+raised;
   actor.pose(m.t*13,walk&&!fast,crouch,1,gripHeight,contact?{hands:herasGripTargets(contact,yaw,facing,solo.reach,gripHeight),...delta?{gait:herasCarryGait(delta,facing)}:{}}:solo.metRoute?{hands:metGripTargets(yaw,facing,gripHeight),...delta?{gait:metCarryGait(delta,facing)}:{}}:undefined);
   // Desired grip height is adjusted when a reverse carry begins on a
   // slightly elevated game foot. Horizontal placement comes from hands.
   const error=attachSoloKit(m.panel,actor.hands,yaw,p.height);solo.maxError=Math.max(solo.maxError,error);solo.minBodyClearance=Math.min(solo.minBodyClearance,soloBodyClearance(m.panel,actor.root));solo.samples++;if(contact){solo.maxWristError=Math.max(solo.maxWristError,herasWristError(m.panel,actor.hands));this.root.dataset.herasWristMaxError=solo.maxWristError.toFixed(5);}
   this.root.dataset.soloGripActive='true';this.root.dataset.soloGripError=error.toFixed(5);this.root.dataset.soloGripMaxError=solo.maxError.toFixed(5);this.root.dataset.soloGripSamples=String(solo.samples);this.root.dataset.soloMinBodyClearance=solo.minBodyClearance.toFixed(5);
  };
  if(solo.phase==='approach'){
   this.root.dataset.crewAction='Approach';actor.root.rotation.y=solo.pickup.facing;const reached=stood(solo.pickup);actor.pose(solo.elapsed*12,!reached&&!fast,0,0);if(reached)begin('lift');
  }else if(solo.phase==='lift'){
   this.root.dataset.crewAction='Take hold';const t=Math.min(1,solo.elapsed/(fast?.04:.31));attach(p.lift*ease(t),solo.fromYaw,solo.pickup.facing,p.crouch*(1-t),false);if(t===1)begin('carry');
  }else if(solo.phase==='carry'){
   this.root.dataset.crewAction='Carry piece';
   if(solo.metRoute){const route=solo.metRoute,stage=route.stages[route.index],old=actor.root.position.clone();route.elapsed+=dt;this.root.dataset.metCarryBeat=stage.label;
    const turning=stage.kind==='turn',duration=fast?.08:.70,reached=turning?route.elapsed>=duration:stood({root:stage.target,facing:stage.facing,routeLength:0});
    const fraction=turning?Math.min(1,route.elapsed/duration):reached?1:T.MathUtils.clamp(1-actor.root.position.distanceTo(stage.target)/Math.max(.1,route.start.distanceTo(stage.target)),0,1);
    solo.travel=Math.max(solo.travel,(route.index+fraction)/route.stages.length);
    const yaw=turning?metTurnYaw(stage.fromYaw,stage.yaw,ease(fraction)):stage.yaw,facing=turning?metTurnYaw(stage.fromFacing,stage.facing,ease(fraction)):stage.facing,delta=actor.root.position.clone().sub(old);
    attach(p.lift+(m.to.y-m.from.y)*solo.travel,yaw,facing,.05,!turning&&delta.lengthSq()>.00001,delta);
    if(reached){route.index++;route.elapsed=0;route.start.copy(actor.root.position);if(route.index===route.stages.length){solo.travel=1;begin('setdown');}}
   }else if(solo.herasRoute){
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
  this.pedestrians.publish(this.root);
  if(this.directPed&&!this.move){
   const d=this.directPed,old=d.phase,actor=this.crew.actors[0];
   if(d.updateCollectSpotter(actor,this.pedestrians,this.pedestrianSolids(),dt)){if(this.closeView)this.frameCamera();}
   else if(d.updateVehicle(dt)){if(this.closeView)this.frameCamera();}
   else if(d.updateStrap(actor,this.pedestrians,this.pedestrianSolids(),dt)){if(this.closeView)this.frameCamera();}
   else if(d.phase==='extract'||d.phase==='repack'){
    const active=d.activePanel,result=d.updateMicro(actor,this.pedestrians,this.pedestrianSolids(active),dt);
    if(result==='extracted'){this.preparedPed=this.stack.length-1-this.fitted.length;this.selected=true;this.correction='';}
    if(this.closeView)this.frameCamera();
   }
   if(old!==d.phase){if(d.phase==='complete'){this.finished=true;this.striking=false;this.audio.play('complete');}this.sync();}
   else if(d.busy)this.syncDirect();
  }
  if(this.move){
   const m=this.move;if(m.solo)this.updateSoloMove(m,dt);else{m.t+=dt;const u=Math.min(1,m.t/m.length),piece=this.job.slots[m.index],fold=this.folds.get(m.panel);
   const beat=crewBeat(u,m.reverse,!!fold);
   m.panel.position.lerpVectors(m.from,m.to,beat.travel);
   m.panel.position.y+=.31*beat.lift;
   const yaw=(m.reverse?1-beat.travel:beat.travel)*piece.yaw;
   m.panel.rotation.y=yaw;fold?.setOpen(beat.open);
   const across=new T.Vector3(Math.cos(yaw),0,-Math.sin(yaw)),front=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
   const foot=piece.kind==='foot';
   this.crew.actors.forEach((actor,i)=>{
    const side=this.crew.actors.length===1?0:i?1:-1,offset=foot?.54:fold?piece.width*.5+.32:Math.max(.35,piece.width*.34);
    const grip=m.panel.position.clone().addScaledVector(across,side*offset).addScaledVector(front,foot?.53:.40);grip.y=0;
    const retreat=grip.clone().addScaledVector(front,.48);
    this.pedestrians.move(actor.root,u<.16?m.crewStart[i].clone().lerp(grip,beat.approach):u>=.88?grip.clone().lerp(retreat,beat.retreat):grip,this.pedestrianSolids(m.panel),dt*(reduce()?160:8));
    actor.root.rotation.y=Math.atan2(m.panel.position.x-actor.root.position.x,m.panel.position.z-actor.root.position.z);
    actor.pose(u*8*TAU+i*Math.PI,beat.walk&&!reduce(),beat.grip?(foot?.72:fold?1-beat.open*.7:0):0,beat.grip&&(!foot||i===0)?1:0,foot?.25:fold?T.MathUtils.clamp(m.panel.position.y+.16+.45*beat.open,.25,1.26):.78+.31*beat.lift);
   });
   this.root.dataset.crewAction=this.crew.actors.length===1?beat.stage.replace(' together',' piece'):beat.stage;this.root.dataset.crewTravel=String(Math.round(beat.travel*100));
   if(u===1)this.finishMove(m);
   }
  }
  if(this.walkBack&&!this.move&&!this.directPed?.busy){
   const w=this.walkBack,u=Math.min(1,(w.t+=dt)/w.duration);
   const arrived=this.crew.actors.map((a,i)=>{const to=this.crewRest(i),from=a.root.position.clone(),done=this.pedestrians.move(a.root,to,this.pedestrianSolids(),dt*(reduce()?160:5));const delta=a.root.position.clone().sub(from);if(delta.lengthSq()>.0001)a.root.rotation.y=Math.atan2(delta.x,delta.z);a.pose(w.t*30+i*Math.PI,!done&&!reduce(),0,0);if(done){a.root.rotation.y=Math.PI;a.pose(0,false,0,0);}return done;});
   if(u===1&&arrived.every(Boolean))this.walkBack=undefined;
  }
  if(this.open){
   this.time+=dt;const t=this.time;
   const swing=ease(T.MathUtils.clamp(t/.85,0,1))*1.51;
   this.gate[0].rotation.y=swing;this.gate[1].rotation.y=-swing;
   if(this.stageLights.length)for(const [i,l] of this.stageLights.entries()){
    const mat=l.material as T.MeshStandardMaterial;mat.emissive.set(this.job.id==='mojo'?['#21bfff','#e842b1','#f9dd63','#21bfff'][i%4]:'#4bee8d');mat.emissiveIntensity=this.job.id==='mojo'?1.4+.65*Math.sin(t*4+i):1.8;
   }
   if(this.delivery)this.delivery.position.z=Math.max(-4.2,6.7-t*1.8);
   for(let i=0;i<this.visitors.length;i++){
    const p=this.visitors[i],q=t-i*.46;
    p.root.visible=q>=0&&(this.job.id==='mojo'||q<9.9)&&this.job.id!=='met'&&this.job.id!=='heras';if(!p.root.visible)continue;
    const target=this.job.id==='mojo'?new T.Vector3(-2.05+i*.82,Math.abs(Math.sin(q*7))*.024,Math.max(.25,5.05-q*1.32)):new T.Vector3(LANE+(i%2?-.17:.17),Math.abs(Math.sin(q*14))*.025,5.05-q*1.32);
    this.pedestrians.move(p.root,target,this.pedestrianSolids(),dt*3.2,q<dt);
    p.root.rotation.y=Math.PI;pose(p,q*13);
   }
  }
  if(this.closeView&&(this.move||this.walkBack))this.frameCamera();
  const inFrame=this.crew.actors.filter(a=>[0,1.7].every(y=>{const point=a.root.position.clone().add(new T.Vector3(0,y,0)).project(this.camera);return Math.abs(point.x)<.98&&Math.abs(point.y)<.98;})).length;
  if(this.root.dataset.crewInFrame!==String(inFrame))this.root.dataset.crewInFrame=String(inFrame);
  if(this.directPed)this.syncDirect();
  this.renderer.render(this.scene,this.camera);
 }
 destroy(){
  this.abort.abort();this.observer.disconnect();
  this.directPed?.dispose();
  for(const m of this.stack){if(this.folds.has(m))this.folds.get(m)!.dispose();else if(!m.userData.ownedTrainingArt)this.scene.remove(m);} // Shared model resources belong to the game kit cache.
  this.crew.dispose();this.stageKit.forEach(g=>this.scene.remove(g));document.documentElement.style.removeProperty('--bc-caption-offset');
  const geos=new Set<T.BufferGeometry>(),mats=new Set<T.Material>();
  this.scene.traverse(o=>{if(o instanceof T.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);}});
  for(const g of geos)g.dispose();
  for(const m of mats){if(m instanceof T.MeshBasicMaterial)m.map?.dispose();m.dispose();}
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
  this.menu.innerHTML='<header class="bc-head"><div><small>LOAD OUT / CREW WORKSHOP</small><h2>Pick your shift</h2></div><button type="button" data-bch="exit">Back to Home</button></header><div class="bc-hub-body"><h3>Barrier Crew Career · From local jobs to the Big Job</h3><p>'+status.completed+' / '+BARRIER_MISSIONS.length+' missions complete · '+(next?'Recommended next venue: '+next.venue:status.unlocked?'Career finale available':'Finish the earlier shifts')+'. Complete each family ladder, then the earlier stage and transport shifts unlock the final stage barrier challenge. All 30 lead-in jobs unlock the Big Job. Saved or completed shifts remain available.</p>'+(next?'<button class="bc-next-recommended" data-bch="next" data-value="'+next.id+'">Jump to recommended shift</button>':'')+BARRIER_TIERS.map(t=>'<h3 class="bl-menu-title" data-career-section="'+t.id+'">'+t.title+'</h3><p>'+t.description+'</p><div class="bc-hub-grid">'+BARRIER_MISSIONS.filter(m=>m.tier===t.id).map(m=>card(m)+(m.id==='ped-3'?pedSpecialist():'')).join('')+'</div>').join('')+'</div>';
 }
 private loadingLogistics=false;
 private async startPedEntry(){if(this.active||this.loadingLogistics||!pedEntryUnlocked(readBarrierProgress()))return;this.loadingLogistics=true;const button=this.menu.querySelector<HTMLButtonElement>('[data-ped-specialist="'+PED_ENTRY_ID+'"]');if(button)button.disabled=true;
  try{await preloadPedEntry();if(this.abort.signal.aborted)return;this.active=new PedEntryShift(this.root,this.audio,()=>this.menuBack());this.menu.hidden=true;}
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
 }this.loadingLogistics=true;const button=this.menu.querySelector<HTMLButtonElement>(full?'[data-bch=full-festival]':'[data-bch=working-site]'),previous=this.menu.querySelector('[data-ws-load-status]');previous?.remove();const status=document.createElement('p');status.dataset.wsLoadStatus='loading';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.textContent='Loading the festival and both vehicles…';button?.insertAdjacentElement('beforebegin',status);if(button){button.disabled=true;button.setAttribute('aria-busy','true');}try{await preloadWorkingSite(full);if(this.abort.signal.aborted)return;this.active=new WorkingSiteShift(this.root,this.audio,()=>this.menuBack(),full);this.menu.hidden=true;status.remove();}catch(error){console.warn('Working site unavailable',error);status.dataset.wsLoadStatus='error';status.setAttribute('role','alert');status.textContent='Could not load the festival artwork. Tap the shift to retry; your saved progress is safe.';}finally{this.loadingLogistics=false;if(button){button.disabled=false;button.removeAttribute('aria-busy');}}}
 private async startArtic(job:ArticJob){if(this.active||this.loadingLogistics||!this.career().available.includes(job.id))return;this.loadingLogistics=true;try{await preloadArtic();if(this.abort.signal.aborted)return;this.active=new ArticUnloadShift(this.root,this.audio,()=>this.menuBack(),job);this.menu.hidden=true;}catch(err){console.warn('Artic shift unavailable',err);const p=document.createElement('p');p.textContent='Unable to open carrier artwork. Retry the shift.';this.menu.prepend(p);}finally{this.loadingLogistics=false;}}
 private async startLogistics(job:LogisticsJob){if(this.active||this.loadingLogistics||!this.career().available.includes(job.id))return;this.loadingLogistics=true;const pick='[data-logistics-job="'+job.id+'"]',button=this.menu.querySelector<HTMLButtonElement>(pick);if(button){button.disabled=true;button.setAttribute('aria-busy','true');}
  const status=document.createElement('p');status.setAttribute('role','status');status.textContent='Loading '+job.title+'…';button?.insertAdjacentElement('beforebegin',status);this.returnTo=pick;
  try{if(job.id==='pit-stillage'){await preloadPitTeam();const shift=await PitTeamShift.create(this.root,this.audio,()=>this.menuBack(),job,this.abort.signal);if(!shift)return;this.active=shift;this.menu.hidden=true;return;}
   await preloadLogistics(job);if(this.abort.signal.aborted)return;this.active=new LogisticsShift(this.root,this.audio,()=>this.menuBack(),job);this.menu.hidden=true;}
  catch(error){console.warn('Logistics shift unavailable',error);const p=document.createElement('p');p.textContent='Unable to open kit artwork. Retry the shift.';p.setAttribute('role','alert');this.menu.prepend(p);}
  finally{this.loadingLogistics=false;status.remove();if(button){button.disabled=false;button.removeAttribute('aria-busy');}}
 }
 private returnTo='';
 private async start(job:Job){if(this.active||this.loadingLogistics)return;this.audio.play('click');if(job.id==='ped'&&!job.level){this.loadingLogistics=true;const button=this.menu.querySelector<HTMLButtonElement>('[data-job=ped]');if(button){button.disabled=true;button.setAttribute('aria-busy','true');}let fork:FleetGlb|undefined;try{fork=await loadFleetGlb('F25');if(this.abort.signal.aborted){fork.dispose();return;}this.active=new BarrierJob(this.root,this.audio,()=>this.menuBack(),job,fork);this.menu.hidden=true;}catch(err){fork?.dispose();console.warn('Direct PED delivery unavailable',err);const p=document.createElement('p');p.textContent='Could not load the original PED and F25 artwork. Retry the shift.';p.setAttribute('role','alert');this.menu.prepend(p);}finally{this.loadingLogistics=false;if(button){button.disabled=false;button.removeAttribute('aria-busy');}}return;}this.menu.hidden=true;this.active=new BarrierJob(this.root,this.audio,()=>this.menuBack(),job);}
 private menuBack(){this.active?.destroy();this.active=null;this.menu.hidden=false;this.renderMenu();const back=this.returnTo;this.returnTo='';this.menu.querySelector<HTMLButtonElement>(back||'button[data-job]')?.focus();}
 update(dt:number,rawDt=dt){if(this.active instanceof WorkingSiteShift||this.active instanceof LogisticsShift||this.active instanceof PitTeamShift)this.active.update(dt,rawDt);else this.active?.update(dt);}
 destroy(){this.abort.abort();this.active?.destroy();this.root.remove();}
}
export async function openBarrierShift(host:HTMLElement,audio:AudioEngine,onExit:()=>void):Promise<BarrierShift>{
 const ids=[...Object.values(MODEL),...STAGE_MODELS,'review-ped-barrier' as const];await loadKitModels(ids);
 if(!ids.every(id=>kitModel(id)))throw new Error('Barrier art unavailable.');
 return new BarrierShift(host,audio,onExit);
}

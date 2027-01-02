import {apart} from './label-room';
import {JobLook,lookReady,shadeOf} from '../render/day-look/job-look';
import {pictureTime} from '../plant/picture-time';
import {setHtml} from '../ui/steady-text';
import {photoButton} from '../ui/shift-photo';
import {shutter} from '../render/shutter';
import * as T from 'three';
import {keepPicture} from '../render/keep-picture';
import {addBox,addCylinder,buildForklift} from '../forklift/forklift-rigs';
import {FORKLIFTS} from '../forklift/forklift-data';
import {VehicleRig} from '../render/vehicle-model';
import {vehicleDef} from '../game/vehicles';
import {kitModel,loadKitModels} from '../truss/kit-models';
import {KIT_COMPONENT_THUMBNAILS,type KitModelId} from '../truss/kit-bench';
import type {AudioEngine} from '../game/audio';
import {CrewChat} from '../game/crew-chat';
import {ChapterVoice} from '../game/chapter-voice';
import {barrierOperationsCue} from '../game/operations-voice';
import {markCrew} from '../venues/creative-career';
import {human,pose} from './barrier-shift';
import {ProperCrew} from '../render/proper-crew';
import {LOGISTICS_KIT} from './logistics-kit';
import {PIT_DOLLY_VISUAL} from './pit-variant-kit';
import {inventoryAuditEnabled,publishInventoryAudit,publishPitAudit} from './inventory-audit';
import {compactFleetJob,gateCarrierHalf,gateRackZ,logisticsFleetBinding,logisticsDocks,stagedBayZ} from './logistics-fleet';
import {FORK_PARK,forkSeconds,forkWay,type ForkWay} from './carrier-drive';
import {BACK_OFF,COMPACT_CLEAR,LOAD_SECONDS,TIN_SECONDS,TIN_SITE,tinCarry,truckLeaving,LEAVE_SECONDS} from './compact-departure';
import {buildMegaGateMotion,buildMojoFoldMotion} from './pit-variant-art';
import {CrewForkDriver} from '../plant/f25-seated-operator';
import {loadCrewSkin} from '../render/crew-skin';
import {PedestrianActors,SITE_WALK} from '../render/pedestrian-actors';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import {crowdReleased,smooth,walkPhase} from './mojo-motion';
import {AT_THE_EDGE,byTheRim,PairCarry,PLAIN,standing,roomInFront,type Held,type How} from './pair-carry';
import {halfRim,leafGrip,postOf,sectionGrip,uprightHands,uprightOf,uprightPlace,type Upright} from './arena-holds';
import {crewMove,crewNext,LOGISTICS_MODELS,LOGISTICS_NAMES,newLogisticsState,logisticsStep,remainingStock,logisticsWidth,slotYaw,logisticsTurnLabel,totalHardware,logisticsHardware,gateCargo,foldedCargo,isSeparateGate,surveyKinds,readLogistics,writeLogistics,type LogisticsAction,type LogisticsJob,type LogisticsKind,type LogisticsState,type LogisticsSlot} from './logistics-plan';
import './logistics-shift.css';
import {SteelshieldScene} from './steelshield-scene';
import {CrewTurn} from '../plant/crew-turn';
import {logisticsBarrierVenue,buildBarrierVenue} from './barrier-venues';

export const preloadLogistics=async(job?:LogisticsJob)=>{await Promise.all([lookReady(),loadKitModels(job?.mode?[...new Set(job.slots.map(s=>LOGISTICS_MODELS[s.kind])),'stage-hardware-tin',...(job.mode==='arena'?['pit-dolly-empty','pit-folded']:[])]:[...LOGISTICS_KIT.map(p=>p.id),'pit-straight-1m','pit-dolly-empty','pit-folded'])]);};
const RACK=new T.Vector3(-3.8,0,1.6),DOCK=new T.Vector3(-7.4,0,1.6);
/** How much further than a comfortable hold they can still reach, bending forward. */
const ARMS=.3;
/** Half the room one of the pair takes up for the other. */
const MATE=.2;
/** How fast people bend down and come up again: about a metre a second at the hips. */
const BENDS=4.5;
/** Radians a second people turn at, at the most. */
const TURN=4.1;
/** Out of the pair's way, facing the carriers, on the drawing job. */
/** The festival drawing stands a little further from the lorry than the other
 * stages, so that the forklift gets between its middle run and the gate carrier. */
const FOH={x:1.8,z:2.45} as const,stageX=(job:LogisticsJob)=>job.survey?FOH.x:1.4;

const ARENA_CREW=new T.Vector3(-2.45,0,4.65);
// Compact single-carrier jobs can reuse the canonical enclosed bay and F25
// without pretending a wide SteelShield rack or separate gate carrier fits it.
const COMPACT_DECK_Y=.55,COMPACT_SCALE=.5;
const compactHalfWidth=(job:LogisticsJob)=>job.mode==='queue'?.9:.6325;
// Visual contact heights from these existing game-art meshes: cart deck underside
// and folded-dolly channel roof. Not physical equipment operating dimensions.
const compactForkContact=(job:LogisticsJob)=>job.mode==='queue'?.07:.1385;
const compactForkOffset=(job:LogisticsJob)=>compactHalfWidth(job)+.08+1.445+.05;
const clamp=(n:number)=>T.MathUtils.clamp(n,0,1);
const ease=(n:number)=>n*n*(3-2*n);
const target=(s:LogisticsSlot)=>new T.Vector3(s.x,0,s.z);
const kindCode:Record<LogisticsKind,string>={mojo:'M','shield-high':'H','shield-low':'L','shield-person':'P','shield-vehicle':'V','pit-straight-1m':'1m','pit-angle-45':'45°','pit-angle-22p5':'22.5°','pit-angle-11p25':'11.25°','pit-angle-5p63':'5.63°','pit-reverse-angle':'REV','pit-flexible':'FLX','pit-gate-1m':'G1','pit-cable-gate':'CABLE','pit-snake-gate':'SNAKE','pit-gate-2m':'G2','pit-mega-exit':'MEGA','pit-end-left':'L-END','pit-end-right':'R-END','pit-g3-black-1m':'G3','pit-straight-half-silver':'½S','pit-g3-black-half':'½B','pit-reverse-22p5':'R22','pit-snake-runner':'RUN','pit-wedge-5p5':'WEDGE','pit-vario-30':'V+','pit-vario-reverse-30':'V−','pit-flex-60':'F+','pit-flex-reverse-60':'F−','queue-belt-chrome-black':'BLACK','queue-belt-chrome-red':'RED'};
const thumbnail=(id:string)=>KIT_COMPONENT_THUMBNAILS[id]??'';
/** Schematic of only fictional game slots, with no construction dimensions. */
function surveyDrawing(job:LogisticsJob){
 const X=(x:number)=>Math.round((132+(x-FOH.x)*25)*10)/10,Y=(z:number)=>Math.round((140+z*25)*10)/10;
 return '<svg class="bl-sheet-svg" viewBox="0 0 300 235" role="img" aria-label="Drawing of Stage, FOH, three numbered barrier runs and cable positions"><rect width="300" height="235" fill="#f9fafb"/><path d="M132 55 L132 200" fill="none" stroke="#d8a63a" stroke-width="5" stroke-dasharray="4 5"/><rect x="82" y="12" width="100" height="36" rx="3" fill="#e4e9ee" stroke="#8593a0"/><rect x="117" y="48" width="30" height="16" fill="#e4e9ee" stroke="#8593a0"/><text x="132" y="34" text-anchor="middle" font-size="11" fill="#294155">STAGE</text><rect x="110" y="198" width="44" height="20" rx="2" fill="#e4e9ee" stroke="#8593a0"/><text x="132" y="211" text-anchor="middle" font-size="10" fill="#294155">FOH</text>'+job.slots.map((t,i)=>{const x=X(t.x),y=Y(t.z),w=Math.max(10,logisticsWidth(t.kind)*24),col=t.kind==='pit-cable-gate'?'#a97716':isSeparateGate(job,t.kind)?'#a15130':'#315b8a';return '<g transform="translate('+x+' '+y+') rotate('+(-slotYaw(t)*180/Math.PI)+')"><rect x="'+(-w/2)+'" y="-3" width="'+w+'" height="6" rx="1" fill="'+col+'" stroke="#f9fafb" stroke-width=".8"/></g><text x="'+(t.id.startsWith('C')?x+12:x)+'" y="'+(t.id.startsWith('C')?y+2:y+(i%2?13:-8))+'" text-anchor="'+(t.id.startsWith('C')?'start':'middle')+'" font-size="8.5" font-weight="700" fill="#203c55">'+t.id+' '+kindCode[t.kind]+'</text>';}).join('')+'<text x="8" y="228" font-size="7.5" font-weight="700" fill="#536679">NOT A REAL CROWD PLAN</text></svg>';
}
function unit(id:string,raw=false){
 const original=kitModel(id as KitModelId);if(!original)throw new Error('Barrier logistics artwork unavailable: '+id);
 const g=original.clone(true);if(raw){const root=new T.Group();root.add(g);return root;}const b=new T.Box3().setFromObject(g),c=b.getCenter(new T.Vector3());
 g.position.sub(new T.Vector3(c.x,b.min.y,c.z));const root=new T.Group();root.add(g);return root;
}
function panel(s:LogisticsSlot){
 if(s.kind==='mojo'){const g=unit('pit-straight-1m',true);g.scale.x=logisticsWidth(s.kind);return g;}
 if(s.kind.startsWith('pit-')||s.kind.startsWith('queue-'))return unit(LOGISTICS_MODELS[s.kind],true);
 const g=unit(LOGISTICS_MODELS[s.kind]),b=new T.Box3().setFromObject(g),d=b.getSize(new T.Vector3()),long=Math.max(d.x,d.z);
 if(d.z>d.x)g.rotation.y=Math.PI/2;
 g.scale.setScalar(logisticsWidth(s.kind)/Math.max(long,.01));return g;
}
type Motion={/** how each of the two holds something carried upright */upright?:[Upright,Upright];time:number;duration:number;from:T.Vector3;to:T.Vector3;kind:'forklift'|'crew'|'tin'|'drive';/** the forklift's way, there or (back) in reverse */way?:ForkWay;back?:boolean;next?:Motion;slot?:LogisticsSlot;reverse:boolean;carrier?:'main'|'gate';pair?:PairCarry;/** they set it down from its far side */behind?:boolean;/** the toolbox has somebody at it */met?:boolean;waited?:number;forkStart?:T.Vector3;forkYaw?:number};
/** Carrier edge to the middle of the forklift with the forks right in; seconds from the lorry to its place. */
const FORK_GAP=.08+1.445+.05,CARRY_SECONDS=2.6;
const phaseText:Record<LogisticsState['phase'],string>={
 survey:'Read each drawing run and count the parts. Confirm the list before the truck arrives.',
 delivery:'Read the list and take the right truck.',
 'gate-delivery':'The folded dolly is staged. Unload the separate gate carrier.',
 'gate-collect':'Folded dolly collected. Collect the empty gate carrier too.',
 'gate-return':'Main dolly returned. Bring the empty gate carrier back.',
 'gate-dispatch':'Folded dolly loaded. Dispatch the separate gate carrier.',
 pair:'Assign the two-person crew. One person cannot take the section.',
 build:'Choose the correct kit from the stillage, read the plan and fit the matching bay.',
 collect:'All kit fitted and recorded. Call the forklift back for the empty stillage.',
 inspect:'Compare every numbered bay with the drawing and confirm handover.',
 show:'Show time! The planned kit is in place. Enjoy the finished event, then begin strike.',
 'strike-delivery':'Call the empty stillage back for the load-out.',
 strike:'Last one in comes out first: release hardware, then carry the piece back together.',
 dispatch:'Every piece and every bolt is back. Return the loaded stillage to the truck.',
 complete:'Lovely. All kit and hardware returned, truck dispatched. Full shift complete.',
};
/** The same steps in the words of the job that brings its own lorry and forklift. */
const shieldText:Partial<Record<LogisticsState['phase'],string>>={
 delivery:'The panel crew are here with their own lorry, forklift on the back. Check the list and take delivery.',
 pair:'Both stillages are down. Assign the pair: one person cannot take a panel.',
 collect:'All kit fitted and recorded. Load both empty stillages, forklift back on the lorry last.',
 'strike-delivery':'The lorry is back with the empty stillages. Get them on the ground for the load-out.',
 dispatch:'Every panel and the hardware tin are in the stillages. Load both, forklift back on the lorry last.',
};
export class LogisticsShift {
 readonly root:HTMLElement;
 private state:LogisticsState;
 private scene=new T.Scene();
 private venueSet:T.Group;
 private renderer:T.WebGLRenderer;
 private camera=new T.OrthographicCamera(-8,8,8,-8,.1,90);
 private view:HTMLElement;
 private hud:HTMLElement;
 private brief:HTMLElement;
 private voice:ChapterVoice;private chat:CrewChat<'logistics'>;
 private controls:HTMLElement;
 private plan:HTMLElement;
 private observer:ResizeObserver;
 private abort=new AbortController();
 private rack:T.Group;
 private gateRack:T.Group|null=null;
 private carryFolded:T.Group|null=null;
 private carryQueue:T.Group|null=null;
 private carryQueueCaps:T.Mesh[]=[];
 private payload:T.Group[]=[];
 private gatePayload=new Map<string,T.Group>();
 private queuePayload=new Map<string,T.Group>();
 private tin:T.Group|null=null;
 private pieces=new Map<string,T.Group>();
 private locks=new Map<string,T.Mesh>();
 private cableApproaches=new Map<string,T.Group>();
 private cablePath:T.Group|null=null;
 private megaRig:ReturnType<typeof buildMegaGateMotion>|null=null;
 private megaSlot:string|null=null;
 /** The SteelShield job brings its own lorry, forklift and crew. */
 private steel:SteelshieldScene|null=null;private turn=new CrewTurn();/** the crew were given this drive already */private handed=false;private moving=false;
 private folding:ReturnType<typeof buildMojoFoldMotion>|null=null;
 private showElapsed=0;
 private actionStage='';
 private baseCameraTarget=new T.Vector3();
 private baseHalfWidth=7;private closeUp=0;
 private crew:ReturnType<typeof human>[]=[];
 private fork:ReturnType<typeof buildForklift>;
 private truck:T.Group;
 /** The rigger is at the wheel in every run: the pair on foot are never the rigger. */private driver:CrewForkDriver|null=null;
 private nativeTruck:VehicleRig|null=null;private fleetReady=false;private fleetFailed=false;
 private bulbs:T.Mesh[]=[];
 private spectators:ReturnType<typeof human>[]=[];
 private motion:Motion|null=null;
 /** Jake and Colin, finished in 3D, whichever figures this job has under them. */
 private proper:ProperCrew|null=null;
 private get gateSpot(){return new T.Vector3(RACK.x,0,gateRackZ(this.job));}private leaving:{time:number;duration:number}|null=null;private truckHome=new T.Vector3();
 private issue='';
 private time=0;
 private dead=false;
 private redraw=true;
 private renderClock=0;
 private pedestrians=new PedestrianActors();private pedestrianRest=new WeakSet<T.Group>();private walked=[0,0];
 constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,private job:LogisticsJob){
  const venue=logisticsBarrierVenue(job.id);
  this.fork=buildForklift(FORKLIFTS[0],compactFleetJob(job)&&job.mode==='arena'?{counterbalanceForkHalfSpread:.38}:undefined);
  this.state=readLogistics(job);
  this.root=document.createElement('section');this.root.className='bc-shift bl-shift';this.root.dataset.logistics=job.id;this.root.dataset.family=job.mode??'legacy';this.root.dataset.venue=venue.id;this.root.dataset.venueScale=String(venue.scale);this.root.dataset.venueProfile=venue.profile;
  this.root.innerHTML='<header class="bc-head"><div><small>LOAD OUT / '+venue.name+'</small><h2>'+job.title+'</h2></div><button type="button" data-bl="exit">Shifts</button></header><div class="bl-hud" aria-live="polite"></div><div class="bc-view bl-view"><div class="bl-plan" aria-label="Drawing"></div></div><div class="bl-console"><div class="pt-crew"></div><p class="bl-brief" aria-live="polite"></p><p class="bl-voice" aria-live="polite" hidden></p><div class="bl-controls"></div><small>Made up for play. Not real site instructions.</small></div>';
  this.view=this.root.querySelector('.bl-view')!;this.hud=this.root.querySelector('.bl-hud')!;this.brief=this.root.querySelector('.bl-brief')!;this.controls=this.root.querySelector('.bl-controls')!;this.plan=this.root.querySelector('.bl-plan')!;this.chat=new CrewChat(audio,'logistics');this.voice=new ChapterVoice(this.audio,this.root.querySelector<HTMLElement>('.bl-voice')!);
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});keepPicture(this.renderer,()=>this.site3d?.again());this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.domElement.setAttribute('aria-label','3D delivery and build area');this.view.prepend(this.renderer.domElement);host.append(this.root);
  /* The camera looks in from the front, at a wall behind, so the sun is over the driver's shoulder. */const indoors=venue.profile==='reception';this.site3d=new JobLook(this.scene,this.renderer,indoors?'hall':'outdoors','day',{from:[-5,12,9]});
  /* The ground runs out into the haze, or its edge shows against a bright sky. */const under=[addBox(this.scene,[180,.12,180],[0,-.085,0],venue.ground),addBox(this.scene,[4.1,.025,14],[-3.9,-.004,.2],venue.lane),addBox(this.scene,[12,.025,6],[1,-.001,-.45],'#a7a99f')];if(!indoors)under.forEach((m,i)=>{m.userData.ground=!i&&venue.profile==='festival'?'grass':'track';});
  for(const z of [-4.1,3.1])addBox(this.scene,[11,.018,.05],[1,.027,z],'#fff0a8');
  for(const x of [-5.9,-1.85])addBox(this.scene,[.05,.018,14],[x,.029,.2],'#e9e4ce');
  for(let n=0;n<10;n++)addBox(this.scene,[.055,.024,.38],[-5.92,.035,n*1.1-4.8],'#e6c06b');
  this.venueSet=buildBarrierVenue(venue,'logistics');this.scene.add(this.venueSet);this.root.dataset.venueArt=String(this.venueSet.userData.venuePieces);
  const shield=job.id==='shield-stillage';
  this.stage(shield);
  this.rack=(job.mode==='arena'||job.id==='surge-stillage')?unit('pit-dolly-empty',true):job.mode==='queue'?this.queueCart():shield?new T.Group():unit('mojo-transport-stillage');this.scene.add(this.rack);
  if(job.mode==='arena'){this.carryFolded=unit('pit-folded',true);this.carryFolded.visible=false;this.scene.add(this.carryFolded);for(let i=0;i<foldedCargo(job).length;i++){const folded=unit('pit-folded',true);folded.position.set(0,PIT_DOLLY_VISUAL.deckY+i*PIT_DOLLY_VISUAL.stackStep,0);this.rack.add(folded);this.payload.push(folded);}
   if(gateCargo(job).length){this.gateRack=this.gateCarrier();this.gateRack.rotation.y=Math.PI/2;this.scene.add(this.gateRack);for(const [index,slot] of gateCargo(job).entries()){const cargo=panel(slot);cargo.position.set(0,.18,index*1.28-.64*(gateCargo(job).length-1));this.gateRack.add(cargo);this.gatePayload.set(slot.id,cargo);}}
  }
  if(job.mode==='queue'){this.carryQueue=new T.Group();this.carryQueue.visible=false;this.scene.add(this.carryQueue);for(const side of [-1,1]){addCylinder(this.carryQueue,.16,.045,[side*.64,.025,0],'#7f929b',{metal:.75,seg:16});addCylinder(this.carryQueue,.035,.87,[side*.64,.49,0],'#adb7bc',{metal:.84,seg:12});const cap=addCylinder(this.carryQueue,.06,.13,[side*.64,.91,0],'#20262b',{metal:.25});cap.material=new T.MeshStandardMaterial({color:'#20262b',metalness:.25});this.carryQueueCaps.push(cap);}for(const [index,slot] of job.slots.entries()){const cargo=new T.Group();for(const side of [-1,1]){addCylinder(cargo,.16,.045,[side*.185,.025,0],'#7f929b',{metal:.75,seg:16});addCylinder(cargo,.035,.87,[side*.185,.49,0],'#adb7bc',{metal:.84,seg:12});addCylinder(cargo,.06,.13,[side*.185,.91,0],slot.kind==='queue-belt-chrome-red'?'#a82935':'#20262b',{metal:.25});}cargo.position.set((index%2-.5)*.75,.18,(Math.floor(index/2)-1)*.43);this.rack.add(cargo);this.queuePayload.set(slot.id,cargo);}}

  for(let i=0;i<job.slots.length;i++){
   const s=job.slots[i],g=panel(s);this.pieces.set(s.id,g);this.scene.add(g);
   if(s.kind==='pit-mega-exit'){this.megaRig=buildMegaGateMotion();this.megaSlot=s.id;this.megaRig.root.visible=false;g.add(this.megaRig.root);}
   if(s.kind==='pit-cable-gate'){const guide=new T.Group();for(const sign of [-1,1]){const z=sign*.87;addBox(guide,[.54,.055,.43],[0,.034,z],'#20272d');addBox(guide,[.34,.065,.28],[0,.06,z],'#e3b337');for(const x of [-.17,.17])addBox(guide,[.045,.07,.43],[x,.055,z],'#192229');}for(const x of [-.07,.07])addCylinder(guide,.012,1.55,[x,.044,0],'#20252a',{rot:[Math.PI/2,0,0],seg:6});guide.position.copy(target(s));guide.rotation.y=slotYaw(s);this.cableApproaches.set(s.id,guide);this.scene.add(guide);}
   const base=new T.Group();const width=logisticsWidth(s.kind);
   addBox(base,[width,.018,.47],[0,.02,0],'#304b4c');for(const z of [-.23,.23])addBox(base,[width,.025,.04],[0,.038,z],'#e9c85d');
   base.rotation.y=slotYaw(s);base.position.copy(target(s));this.scene.add(base);
   const marker=new T.Mesh(new T.SphereGeometry(.075,10,8),new T.MeshStandardMaterial({color:'#edc55a',emissive:'#a96d20',emissiveIntensity:.55}));marker.position.copy(target(s)).add(new T.Vector3(.12,.24,.44).applyAxisAngle(new T.Vector3(0,1,0),slotYaw(s))); this.locks.set(s.id,marker);this.scene.add(marker);
   // The legacy logistics cards now carry their actual inventory mesh, not
   // anonymous slabs. Their authored drawing/count/actions remain the same.
   if(job.mode||shield)continue;
   const pack=unit('pit-folded',true);
   pack.position.set(0,PIT_DOLLY_VISUAL.deckY+i*PIT_DOLLY_VISUAL.stackStep,0);
   this.rack.add(pack);this.payload.push(pack);

  }
  if(job.mode!=='queue'&&!shield){this.tin=unit('stage-hardware-tin');this.tin.position.set(RACK.x+1.05,0,RACK.z+.95);this.scene.add(this.tin);}

  if(job.survey||job.id==='surge-stillage'){
   if(!this.carryFolded){this.carryFolded=unit('pit-folded',true);this.carryFolded.visible=false;this.scene.add(this.carryFolded);}
   this.folding=buildMojoFoldMotion(true);this.folding.root.visible=false;this.scene.add(this.folding.root);
  }
  if(!shield){this.crew=[human('#e9d139','#ba845d',true),human('#ed942d','#986443',true)];/* already where they wait, before anybody sees them */for(const [i,p] of this.crew.entries()){this.pedestrians.move(p.root,this.rest(i),[],0,true);this.scene.add(p.root);}this.proper=new ProperCrew([['jake',this.crew[0]],['colin',this.crew[1]]],audio);}
  this.parkFork();if(!shield)this.scene.add(this.fork.root);
  if(shield){
   this.truck=new T.Group();this.root.dataset.truckArt='loading';this.root.dataset.machineArt='loading';this.root.dataset.fleetReady='false';
   const steel=new SteelshieldScene({scene:this.scene,root:this.root,audio:this.audio,job,pieces:this.pieces,kit:id=>unit(id),people:this.pedestrians,view:this.view,canvas:this.renderer.domElement,exit:()=>this.exit(),crew:k=>this.crewPress(k),stage:text=>{if(steel.busy)this.brief.textContent=text+'.';}});this.steel=steel;
   void steel.load().then(()=>{if(this.dead)return;this.root.dataset.truckArt='glb';this.root.dataset.machineArt='glb';this.fleetReady=true;this.root.dataset.fleetReady='true';this.sync();})
    .catch(()=>{if(this.dead)return;this.fleetFailed=true;this.issue='Inventory fleet could not load. Return to Shifts and retry.';this.sync();});
  }else{const binding=logisticsFleetBinding(job);
   const rig=new VehicleRig(vehicleDef(binding.truckDef),{primary:'#263c75',stripe:'#ffce49'},true);this.nativeTruck=rig;this.truck=rig.root;
   if(compactFleetJob(job)){
    // VehicleRig's floor origin is the front-left bay corner, cab at local -Z.
    // Turn it towards the original compact truck's +Z cab direction. Align the
    // carrier just inside the loading side and behind the cab, with wheels on
    // the same game ground (rig local ground y=-1.1).
    const [w,,d]=rig.vehicle.grid,half=w*COMPACT_SCALE/2;
    const centerX=DOCK.x-(half-compactHalfWidth(job)-.08);
    rig.root.scale.setScalar(COMPACT_SCALE);rig.root.rotation.y=Math.PI;
    rig.root.position.set(centerX+half,COMPACT_DECK_Y,DOCK.z-1.5+d*COMPACT_SCALE);this.truckHome.copy(rig.root.position);
   }else{
    // Existing staging-area game art, not road-scale lorry dimensions. Use
    // the inventory artic at .68 game scale and arrange both gate/rack bays
    // lengthways on its real deck.
    rig.root.scale.setScalar(binding.scale);rig.root.rotation.y=0;
    rig.root.position.set(DOCK.x-rig.vehicle.grid[0]*binding.scale/2,binding.deck,stagedBayZ(job));
    this.truckHome.copy(rig.root.position);
   }
   const cameraSide=compactFleetJob(job)?-1:1;
   rig.setCameraSide(cameraSide);rig.setDoorOpenness(1,true);this.scene.add(rig.root);
   this.root.dataset.truckArt='loading';this.root.dataset.machineArt='loading';this.root.dataset.fleetReady='false';
   this.truck.visible=false;this.fork.root.visible=false;
   // Never offer a procedural substitute if either approved asset fails.
   void Promise.all([rig.loadFleetModel(),this.fork.loadFleetModel()]).then(()=>{
    if(this.dead)return;
    // The job never waits for the driver: they are in the seat as soon as they are here.
    void loadCrewSkin('rigger').then(rigger=>{const seat=this.fork.fleetModel?.node('F25');if(this.dead||!rigger||!seat)return;this.driver=new CrewForkDriver('rigger',rigger,seat);this.root.dataset.driver=this.driver.who;this.redraw=true;});
    this.root.dataset.truckArt=rig.getFleetState().status;this.root.dataset.machineArt=this.fork.fleet.status;
    this.fleetReady=rig.getFleetState().status==='glb'&&this.fork.fleet.status==='glb';
    this.fleetFailed=!this.fleetReady;this.root.dataset.fleetReady=String(this.fleetReady);
    rig.setCameraSide(cameraSide);rig.setDoorOpenness(1,true);
    if(!this.fleetReady)this.issue='Inventory fleet could not load. Return to Shifts and retry.';
    this.sync();
   }).catch(()=>{if(this.dead)return;this.fleetFailed=true;this.issue='Inventory fleet could not load. Return to Shifts and retry.';this.sync();});
  }

  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);
  this.root.addEventListener('click',e=>{
   const c=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-pt^="crew-"]');if(c){if(!c.disabled)this.crewPress(c.dataset.pt!);return;}
   const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-bl]');if(!b||b.disabled)return;
   const k=b.dataset.bl;
   if(k==='exit'){this.exit();return;}
   if(k==='reset'){this.turn.off();this.voice.reset();this.chat.reset();this.steel?.restart();this.state=newLogisticsState(this.job);this.motion=null;this.leaving=null;this.issue='';writeLogistics(this.job,this.state);this.sync();return;}
   if(this.working||!this.fleetReady)return;
   if(k==='hands'){this.steel?.choose(b.dataset.value==='watch'?'watch':'drive');this.sync();return;}
   let action:LogisticsAction|null=null;
   if(k==='survey-confirm')action={type:'survey-confirm'};
   if(k==='count'){const [kind,delta]=b.dataset.value!.split('|');action={type:'count',kind:kind as LogisticsKind,delta:Number(delta) as 1|-1};}
   if(k==='delivery')action={type:'delivery',truck:b.dataset.value as 'Rigid'|'Artic'};
   if(k==='pair')action={type:'pair',members:Number(b.dataset.value) as 1|2};
   if(k==='select')action={type:'select',kind:b.dataset.value as LogisticsKind};
   if(k==='rotate')action={type:'rotate'};
   if(k==='deselect')action={type:'deselect'};
   if(k==='fit')action={type:'fit',slot:b.dataset.value!};
   if(k==='bolt')action={type:'bolt',...(b.dataset.value!==undefined&&b.dataset.value!==''?{count:Number(b.dataset.value)}:{})};
   if(k==='gate-transport')action={type:'gate-transport'};
   if(k==='collect')action={type:'collect'};
   if(k==='inspect')action={type:'inspect',matches:b.dataset.value==='yes'};
   if(k==='vehicle-gate')action={type:'vehicle-gate',open:b.dataset.value==='open'};
   if(k==='close')action={type:'close'};
   if(k==='return-rack')action={type:'return-rack'};
   if(k==='unbolt')action={type:'unbolt',slot:b.dataset.value!};
   if(k==='return')action={type:'return'};
   if(k==='dispatch')action={type:'dispatch'};
   if(action)this.act(action);
  },{signal:this.abort.signal});
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();this.exit();}},{signal:this.abort.signal});
  this.site3d.dress({still:[],moving:24});
  this.resize();this.sync();
 }
 private gateCarrier(){const g=new T.Group(),w=this.job.id==='arena-mega-exit'?4.6:2.35,d=Math.max(2.45,gateCargo(this.job).length*1.3);addBox(g,[w,.15,d],[0,.10,0],'#788989',{metal:.6});for(const x of [-w/2+.075,w/2-.075]){addBox(g,[.12,.75,d],[x,.48,0],'#a4afb0',{metal:.7});for(const z of [-d/2+.08,d/2-.08])addBox(g,[.12,.8,.12],[x,.50,z],'#66757d',{metal:.7});}for(const z of [-d/2+.18,d/2-.18])addBox(g,[w,.12,.11],[0,.08,z],'#3a494e',{metal:.6});return g;}
 private queueCart(){const g=new T.Group();addBox(g,[1.8,.12,1.46],[0,.13,0],'#76868a',{metal:.6});for(const x of [-.74,.74])for(const z of [-.62,.62])addCylinder(g,.10,.08,[x,.10,z],'#303943',{rot:[0,0,Math.PI/2],seg:12});addBox(g,[1.8,.07,.07],[0,.84,-.44],'#9facb0',{metal:.7});for(const x of [-.82,.82])addBox(g,[.07,.68,.07],[x,.5,-.44],'#9facb0',{metal:.7});return g;}
 private stage(shield:boolean){
  if(this.job.mode==='queue'){
   addBox(this.scene,[15,.035,10],[1,.05,0],'#c9c5bd');for(let x=-6;x<8;x+=1.2)addBox(this.scene,[.022,.015,10],[x,.08,0],'#9c9990');for(let z=-5;z<5;z+=1.2)addBox(this.scene,[15,.015,.022],[1,.08,z],'#9c9990');addBox(this.scene,[15,3,.15],[1,1.5,-5.0],'#e3ddcf');addBox(this.scene,[4.8,1.05,1.0],[.85,.55,-3.45],'#334655');addBox(this.scene,[4.9,.08,1.10],[.85,1.12,-3.45],'#a9b3b8',{metal:.35});for(const x of [-.6,2.3])addBox(this.scene,[.64,.37,.06],[x,1.33,-3.55],'#1b2938');for(const x of [-5,6]){addBox(this.scene,[.72,3,.72],[x,1.5,-4.4],'#b3b7b2');addBox(this.scene,[.9,.08,.9],[x,.06,-4.4],'#9b9c95');}
   const canvas=document.createElement('canvas');canvas.width=768;canvas.height=128;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#243a4e';ctx.fillRect(0,0,768,128);ctx.fillStyle='#f2e7b4';ctx.font='700 58px system-ui';ctx.textAlign='center';ctx.fillText('WELCOME / RECEPTION',384,79);const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;const mesh=new T.Mesh(new T.PlaneGeometry(4.8,.8),new T.MeshBasicMaterial({map:tex}));mesh.position.set(.8,2.2,-4.91);this.scene.add(mesh);
  }else if(shield){
   for(const x of [-.4,3.6]){const tent=new T.Group();tent.position.set(x,0,-5.7);addBox(tent,[3.1,1.8,2.4],[0,.9,0],'#d8dacb');const roof=new T.Mesh(new T.ConeGeometry(2.45,1.1,4),new T.MeshStandardMaterial({color:'#e6e9dd'}));roof.rotation.y=Math.PI/4;roof.scale.z=.83;roof.position.y=2.35;tent.add(roof);this.scene.add(tent);}
  }else{
   const cx=stageX(this.job);
   addBox(this.scene,[7.6,.5,2.5],[cx,.25,-4.7],'#26333d');addBox(this.scene,[7.6,.24,2.5],[cx,.61,-4.7],'#62727a');
   addBox(this.scene,[7.6,3.5,.12],[cx,2.1,-5.83],'#1f2938');
   const sign=document.createElement('canvas');sign.width=768;sign.height=168;
   const ctx=sign.getContext('2d')!;ctx.fillStyle='#182b47';ctx.fillRect(0,0,768,168);ctx.fillStyle='#ffcf49';ctx.textAlign='center';ctx.font='800 68px system-ui';ctx.fillText('LOAD OUT',384,78);ctx.font='700 27px system-ui';ctx.fillStyle='#dfe9f7';ctx.fillText('COCKNEY ENTERTAINMENT',384,127);
   const texture=new T.CanvasTexture(sign);texture.colorSpace=T.SRGBColorSpace;
   const screen=new T.Mesh(new T.PlaneGeometry(5.5,1.23),new T.MeshBasicMaterial({map:texture}));screen.position.set(cx,2.1,-5.75);this.scene.add(screen);
   for(let n=0;n<7;n++)addBox(this.scene,[.017,.017,2.45],[cx-3.45+n*1.13,.742,-4.7],'#8997a0');
   for(const x of [cx-3.6,cx+3.6]){
    addBox(this.scene,[.18,3.5,.18],[x,2.2,-3.6],'#a6b8bf',{metal:.65});
    for(let i=0;i<3;i++){addBox(this.scene,[.9,.75,.72],[x,.95+i*.79,-4.6],'#16222b');addBox(this.scene,[.82,.65,.035],[x,.95+i*.79,-4.22],'#414a51');}
   }
   addBox(this.scene,[7.35,.17,.17],[cx,3.95,-3.6],'#a6b8bf',{metal:.65});
   for(const [i,x] of [-2.95,-1.5,0,1.5,3].entries()){
    const m=new T.Mesh(new T.SphereGeometry(.16,12,8),new T.MeshStandardMaterial({color:i%2?'#b95681':'#569cde',emissive:'#000000'}));m.position.set(cx+x,3.78,-3.5);this.scene.add(m);this.bulbs.push(m);
   }
  }
  if(this.job.survey){
   // Distinct original game set: stylised stage appendage, FOH platform, and virtual ramp artwork.
   addBox(this.scene,[1.35,.58,1.2],[FOH.x,.29,-3.6],'#293946');addBox(this.scene,[1.35,.12,1.2],[FOH.x,.63,-3.6],'#60717a');
   addBox(this.scene,[2.4,.33,1.2],[FOH.x,.17,FOH.z],'#3d4956');addBox(this.scene,[2.42,.09,1.22],[FOH.x,.37,FOH.z],'#838e96');
   for(const x of [FOH.x-.54,FOH.x+.54]){addBox(this.scene,[.76,.36,.42],[x,.59,FOH.z+.08],'#283849');addBox(this.scene,[.69,.09,.36],[x,.80,FOH.z+.08],'#5c7483');}
   const label=new T.Group();const c=document.createElement('canvas');c.width=512;c.height=96;const ctx=c.getContext('2d')!;ctx.fillStyle='#182b47';ctx.fillRect(0,0,512,96);ctx.fillStyle='#ffcf49';ctx.textAlign='center';ctx.font='700 58px system-ui';ctx.fillText('FOH',256,69);const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;const sign=new T.Mesh(new T.PlaneGeometry(1.9,.36),new T.MeshBasicMaterial({map:texture}));sign.position.set(FOH.x,.61,FOH.z+.62);label.add(sign);this.scene.add(label);
   this.cablePath=new T.Group();for(let i=0;i<6;i++){const z=-1.95+i*.57;addBox(this.cablePath,[.55,.06,.53],[FOH.x,.035,z],'#232a30');addBox(this.cablePath,[.35,.068,.37],[FOH.x,.068,z],'#e3b337');}this.scene.add(this.cablePath);this.cablePath.visible=false;
  }
  for(let i=0;i<8;i++){const p=human(['#8d5167','#456c99','#c7ad65','#6d674e'][i%4],['#b47f58','#7f4b35','#d4a487'][i%3]);this.spectators.push(p);this.scene.add(p.root);p.root.visible=false;}
 }
 /** One of the three crew buttons, B at the wheel, or a hand on the controls. */
 private crewPress(k:string){
  const asked=k==='manual'?(this.turn.off(),true):this.turn.press(k);if(asked){this.handed=false;if(!this.turn.on)this.steel?.crewDrive(false);}this.sync();
 }
 /** While the crew have the job they start each piece of it themselves, and drive the forklift. */
 private crewWork(){
  if(!this.turn.on||!this.fleetReady)return;const wheel=!!this.steel?.driving;if(!wheel&&this.working)return;
  if(this.turn.over(crewMove(this.state)+(wheel?this.steel!.driveMove:''))){this.steel?.crewDrive(false);this.handed=false;this.sync();return;}
  if(wheel){if(!this.steel!.crewDriving){if(this.handed){this.turn.off();this.handed=false;this.sync();}else{this.handed=true;this.steel!.crewDrive(true);}}return;}
  this.handed=false;const a=crewNext(this.job,this.state);if(a)this.act(a);if(!a||this.issue){this.turn.off();this.sync();}
 }
 private get working(){return !!this.motion||!!this.leaving||!!this.steel?.busy;}
 private dock(gate=false){const p=logisticsDocks(this.job)[gate?'gate':'main'];return new T.Vector3(p.x,0,p.z);}
 private get deck(){return logisticsFleetBinding(this.job).deck;}
 private foldedCount(){return this.job.id==='surge-stillage'?this.job.slots.filter(s=>!this.state.placed.includes(s.id)).length:foldedCargo(this.job).filter(s=>!this.state.placed.includes(s.id)).length;}
 private tinDeck(){return new T.Vector3(DOCK.x+compactHalfWidth(this.job)-.22,COMPACT_DECK_Y,DOCK.z+1.1);}
 private act(action:LogisticsAction){
  const before=this.state,{state,issue}=logisticsStep(this.job,before,action);this.state=state;this.issue=issue??'';
  if(issue){this.audio.play('invalid');writeLogistics(this.job,state);this.sync();return;}
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;const duration=reduced?.08:1.45;
  if(this.steel)this.steelAct(action,before);
  else if(action.type==='delivery'||action.type==='collect'||action.type==='return-rack'||action.type==='dispatch'||action.type==='gate-transport'){
   const gate=action.type==='gate-transport',rack=gate?this.gateSpot:RACK,dock=this.dock(gate);const reverse=action.type==='collect'||action.type==='dispatch'||gate&&['gate-collect','gate-dispatch'].includes(before.phase);
   this.motion={time:0,duration:reduced?duration:CARRY_SECONDS,from:reverse?rack.clone():dock.clone(),to:reverse?dock.clone():rack.clone(),kind:'forklift',reverse,carrier:gate?'gate':'main',forkStart:this.fork.root.position.clone(),forkYaw:this.fork.root.rotation.y};
   if(!reduced){
    // Out of its parking place, the carrier, and back the same way it could have come.
    const carry=this.motion,mine=gate?'gate-rack':'delivery-rack',solids=this.pedestrianSolids().filter(b=>b.id!==mine&&!b.id.startsWith('game-fork')),reach=this.carrierHalf(gate)+FORK_GAP,there=forkWay(carry.from.x+reach,carry.from.z,solids),compact=action.type==='dispatch'&&compactFleetJob(this.job);
    if(this.state.phase!=='complete'){const home=forkWay(carry.to.x+reach,carry.to.z,solids);carry.next={time:0,duration:forkSeconds(home),from:carry.to,to:carry.to,kind:'drive',way:home,back:true,reverse,carrier:carry.carrier};}
    this.motion={time:0,duration:compact?Math.max(LOAD_SECONDS,forkSeconds(there)):forkSeconds(there),from:carry.from,to:carry.from,kind:compact?'tin':'drive',way:there,reverse,carrier:carry.carrier,next:carry};
   }else if(action.type==='dispatch'&&compactFleetJob(this.job))this.motion={time:0,duration:.08,from:rack.clone(),to:rack.clone(),kind:'tin',reverse:true,next:this.motion};
   this.audio.play('pickup');
  }
  if(action.type==='pair'&&this.tin&&compactFleetJob(this.job)){this.motion={time:0,duration:reduced?.08:TIN_SECONDS,from:RACK.clone(),to:RACK.clone(),kind:'tin',reverse:false};this.audio.play('pickup');}
  if(!this.steel&&(action.type==='fit'||action.type==='return')){
   const id=action.type==='fit'?action.slot:before.active;
   const slot=this.job.slots.find(s=>s.id===id);
   if(slot){
    const reverse=action.type==='return';
    const gate=isSeparateGate(this.job,slot.kind);
    const stack=(this.job.id==='surge-stillage'?this.job.slots:foldedCargo(this.job)).filter(t=>!before.placed.includes(t.id)).length;
    const stockY=gate?.18:PIT_DOLLY_VISUAL.deckY+Math.max(0,stack-(reverse?0:1))*PIT_DOLLY_VISUAL.stackStep;
    // The pair stand clear of the carrier, on the side with room, and draw the piece out to them.
    const solids=this.pedestrianSolids(slot.id),east=isSeparateGate(this.job,slot.kind),folds=!gate&&!!this.folding,upright=this.proper&&!this.packed(slot),way=(behind:boolean):How=>!this.proper?PLAIN:upright?standing(uprightPlace(this.uprights(slot,behind)[1])):byTheRim(this.packWidth(slot),folds?.3:undefined);
    const spot=east?this.gatePayload.get(slot.id)!.getWorldPosition(new T.Vector3()):RACK,edge=east?this.gateSpot.x+solids.find(b=>b.id==='gate-rack')!.halfZ-spot.x:.76;
    const behind=!roomInFront({x:slot.x,z:slot.z,yaw:slotYaw(slot)},logisticsWidth(slot.kind),solids,way(false)),how=way(behind);
    const stock:Held={x:spot.x,z:spot.z,yaw:east?Math.PI/2:Math.PI,y:stockY,reach:how.rim?AT_THE_EDGE:edge+.32,opens:false},home:Held={x:slot.x,z:slot.z,yaw:slotYaw(slot)+(behind?Math.PI:0),y:0,/* in a run there is no room beside it: they put a section down by its near edge */reach:how.rim?AT_THE_EDGE:how.reach,/* with no room in front nobody can stand its leaf up by hand: it is put down as in the arena */opens:folds&&!(behind&&how.rim)};
    const people=this.pair.map(p=>p.root),pair=new PairCarry(reverse?home:stock,reverse?stock:home,logisticsWidth(slot.kind),people.map(p=>p.position),solids,how);
    this.motion={time:0,duration:reduced?.08:Infinity,from:reverse?target(slot):spot.clone(),to:reverse?spot.clone():target(slot),kind:'crew',slot,reverse,pair,behind,...upright?{upright:this.uprights(slot,behind)}:{}};
    this.audio.play('pickup');
   }
  }
  if(this.job.mode!=='queue'&&(action.type==='bolt'||action.type==='unbolt'))void this.audio.playYard('kit.barrier_1');
  if(action.type==='inspect'){this.showElapsed=0;this.audio.play('complete');}
  // Progress is safe at once; a compact job celebrates only when its truck has gone.
  if(this.state.phase==='complete'){markCrew('Barriers');if(!compactFleetJob(this.job)&&!this.steel)this.audio.play('complete');}
  writeLogistics(this.job,state);this.sync();
 }
 /** The lorry, both forklifts and the pair, for the same five decisions as every other job. */
 private steelAct(action:LogisticsAction,before:LogisticsState){
  const steel=this.steel!;
  if(action.type==='delivery'||action.type==='return-rack')steel.unload(before);
  else if(action.type==='collect'||action.type==='dispatch')steel.reload(action.type==='dispatch');
  else if(action.type==='fit')steel.fit(action.slot);
  else if(action.type==='return'&&before.active)steel.strike(before.active);
  else return;
  this.audio.play('pickup');
 }
 private resize(){
  if(this.dead)return;
  const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;
  const a=w/h,phase=this.state.phase,transport=['delivery','gate-delivery','pair','collect','gate-collect','strike-delivery','gate-return','dispatch','gate-dispatch'].includes(phase)&&!(this.steel&&phase==='pair')||!!this.steel?.machinesOn||this.motion?.kind==='forklift'||!!this.motion?.next||!!this.leaving;
  const show=phase==='show'&&!this.steel?.machinesOn,{shift,clear}=this.clearPart(h),/* room upright for the forklift where it is parked */wide=a<.9&&!this.steel&&!transport&&!show?.95:.4,centerX=this.steel&&!show?(transport?-6:-1.2):transport?(!compactFleetJob(this.job)?-6.4:compactFleetJob(this.job)&&a<.9?-5.6:-4.9):show?1.85:wide,centerZ=this.steel&&transport?2:transport?(this.job.mode?2.6:1.25):(this.job.mode?-.55:-.95);
  const hw=Math.max(this.steel&&!show?(transport?7.9:7.6):transport?(!compactFleetJob(this.job)?7:compactFleetJob(this.job)&&a<.9?5.4:4.7):show?5.0:6.6+wide,4.4*w/clear),hh=hw/a;
  this.baseCameraTarget.set(centerX,.55,centerZ);this.baseHalfWidth=hw;
  Object.assign(this.camera,{left:-hw,right:hw,top:hh,bottom:-hh});if(shift)this.camera.setViewOffset(w,h,0,shift,w,h);else this.camera.clearViewOffset();
  this.camera.position.set(centerX+(a<.9?2.8:7.0),13.5,centerZ+16);this.camera.lookAt(centerX,.55,centerZ);this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(w,h,false);this.steel?.resize();this.align();this.redraw=true;
 }
 /** Sideways the header and the buttons lie over the picture: the work is framed in the part between them. */
 private clearPart(h:number){
  const v=this.view.getBoundingClientRect(),top=Math.max(0,this.root.querySelector('.bc-head')!.getBoundingClientRect().bottom-v.top),bottom=Math.max(0,v.bottom-this.controls.getBoundingClientRect().top);
  return top<1||h-top-bottom<80?{shift:0,clear:h}:{shift:(bottom-top)/2,clear:h-top-bottom};
 }
 private nameSize=new WeakMap<HTMLElement,{for:string;w:number;h:number}>();
 private align(){
  const wide=this.view.clientWidth,high=this.view.clientHeight,names:{b:HTMLElement;x:number;y:number;w:number;h:number}[]=[];if(this.plan.hidden||!wide||!high)return;
  for(const b of this.plan.querySelectorAll<HTMLElement>('[data-slot]')){
   const s=this.job.slots.find(t=>t.id===b.dataset.slot);if(!s)continue;
   const p=target(s).add(new T.Vector3(0,.11,.62)).project(this.camera),index=this.job.slots.indexOf(s),key=b.textContent+'@'+innerWidth;
   let size=this.nameSize.get(b);if(size?.for!==key||!size.w)this.nameSize.set(b,size={for:key,w:b.offsetWidth,h:b.offsetHeight});
   names.push({b,x:(p.x*.5+.5)*wide,y:(.5-p.y*.5)*high+(this.job.mode?index%2?10:-9:0),w:size.w,h:size.h});
  }
  for(const [i,n] of apart(names,wide,high).entries()){const b=names[i].b;b.style.left=n.x/wide*100+'%';b.style.top=n.y/high*100+'%';}
 }
 private sync(){
  const s=this.state,total=this.job.slots.length;
  const cue=this.job.mode==='arena'&&s.phase==='build'||this.job.mode&&s.phase==='inspect'?barrierOperationsCue('pit-stillage',s.phase):this.job.mode?null:barrierOperationsCue(this.job.id,s.phase);const loading=(compactFleetJob(this.job)||!!this.steel)&&s.phase==='complete'&&this.working;if(!loading){this.voice.enter(s.phase,cue);this.chatter();}
  this.root.dataset.phase=s.phase;this.root.dataset.busy=String(this.working);if(compactFleetJob(this.job))this.root.dataset.truckState=this.leaving?'leaving':s.phase==='complete'&&!this.motion?'away':'parked';this.root.dataset.installed=String(s.installed.length);this.root.dataset.placed=String(s.placed.length);
  const tokens=totalHardware(this.job);this.hud.textContent=s.phase==='survey'?'DRAWING TAKE-OFF · '+Object.values(s.surveyCounts??{}).reduce((a,n)=>a+n,0)+' pieces counted':'Fitted '+s.installed.length+' / '+total+(this.job.mode==='queue'?'':' · Hardware tin '+s.bolts+' / '+(s.phase==='delivery'?0:tokens))+' · Crew '+(s.crew?'2/2':'0/2');
  this.root.dataset.folded=String(this.foldedCount());this.root.dataset.gates=String(gateCargo(this.job).filter(p=>!s.placed.includes(p.id)).length);
  this.brief.textContent=this.issue||(!this.fleetReady&&!this.fleetFailed?'Loading approved inventory fleet…':'')||(loading?(this.leaving?'All aboard. The truck is closing up and leaving.':'Loading the last carrier'+(this.tin?' and the toolbox.':'.')):this.job.mode==='arena'&&s.phase==='build'?'Match the drawing part and arrow. The folded section is carried by the pair; account for its bolts.':this.job.mode==='arena'&&s.phase==='collect'?'Every fitting is accounted for. Call the forklift for the empty dolly.':this.job.mode==='queue'&&s.phase==='build'?'Read the reception floor plan. Match each pair’s belt colour and facing arrow.':s.phase==='build'&&this.job.id==='shield-stillage'?'Plan: H high panel · L low panel · P pedestrian gate · V vehicle gate. Match the numbered bay and arrow.':this.steel&&shieldText[s.phase]||phaseText[s.phase]);
  const B=(text:string,action:string,v='',disabled=false,pressed=false)=>'<button type="button" data-bl="'+action+'" data-value="'+v+'" '+(disabled||this.working||!this.fleetReady?'disabled ':'')+(pressed?'aria-pressed="true" ':'')+'>'+text+'</button>';
  let html='';
  if(s.phase==='survey'){
   const runs=[...new Set(this.job.slots.map(t=>t.label))];
   html='<div class="bl-drawing-sheet"><strong>RUN SYMBOLS · COUNT EACH PART</strong>'+runs.map(label=>'<div class="bl-drawing-row"><span>'+label+'</span><div>'+this.job.slots.filter(t=>t.label===label).map(t=>'<span class="bl-symbol" title="'+LOGISTICS_NAMES[t.kind]+'">'+t.id+' · '+kindCode[t.kind]+'</span>').join('')+'</div></div>').join('')+'</div><p>Make the truck’s list. Tap + or − beside each part.</p><div class="bl-count-grid">'+surveyKinds(this.job).map(k=>{const n=s.surveyCounts?.[k]??0;return '<div class="bl-count-row"><img src="'+thumbnail(LOGISTICS_MODELS[k])+'" alt=""><span>'+LOGISTICS_NAMES[k]+' <small>('+kindCode[k]+')</small></span>'+'<button type="button" data-bl="count" data-value="'+k+'|-1" aria-label="Decrease '+LOGISTICS_NAMES[k]+' count" '+(n===0?'disabled':'')+'>−</button><strong data-count-kind="'+k+'">'+n+'</strong><button type="button" data-bl="count" data-value="'+k+'|1" aria-label="Increase '+LOGISTICS_NAMES[k]+' count" '+(n>=total?'disabled':'')+'>+</button></div>';}).join('')+'</div>'+'<button type="button" data-bl="survey-confirm" data-value="">Confirm kit list · call artic</button>';
  }
  if(s.phase==='delivery')html='<p class="bl-manifest">Delivery list: <b>'+this.job.truck+'</b> · '+total+(this.job.mode==='arena'?' total · '+foldedCargo(this.job).length+'/'+PIT_DOLLY_VISUAL.capacity+' folded on dolly · '+gateCargo(this.job).length+' separate gate cargo':this.job.mode==='queue'?' pairs / '+(total*2)+' posts on cart' :' pieces in '+(this.steel?'2 stillages':'stillage'))+'</p>'+B('Receive rigid','delivery','Rigid')+B('Receive artic','delivery','Artic');
  if(s.phase==='gate-delivery')html=B('Unload separate gate carrier','gate-transport');
  if(s.phase==='gate-collect')html=B('Collect empty gate carrier','gate-transport');
  if(s.phase==='gate-return')html=B('Bring empty gate carrier back','gate-transport');
  if(s.phase==='gate-dispatch')html=B('Load gate carrier onto truck','gate-transport');
  if(s.phase==='pair')html=B('Send one','pair','1')+B('Assign two crew','pair','2');
  if(s.phase==='build'){
   if(s.active){const part=this.job.slots.find(t=>t.id===s.active)!;const count=logisticsHardware(this.job,part.kind);html=this.job.mode==='arena'?'<p>Drawing '+part.id+' · '+LOGISTICS_NAMES[part.kind]+' · '+count+' bolt'+(count===1?'':'s')+'</p>'+B('Record 1 bolt','bolt','1')+B('Record 2 bolts','bolt','2'):this.job.mode==='queue'?B('Confirm '+s.active+' belt module','bolt','0'):B('Record '+s.active+' hardware from tin','bolt');}
   else{
    const kinds=[...new Set(this.job.slots.map(t=>t.kind))];
    html=(this.job.mode&&s.kind?'<p>Selected: <b>'+LOGISTICS_NAMES[s.kind]+'</b> · Match the bay below.</p>'+B('Change kit','deselect'):kinds.map(k=>{const count=remainingStock(this.job,s,k);return '<button class="bl-kit" type="button" data-bl="select" data-value="'+k+'" aria-pressed="'+(s.kind===k)+'" '+(!count||this.working?'disabled':'')+'><img src="'+thumbnail(LOGISTICS_MODELS[k])+'" alt=""><span>'+LOGISTICS_NAMES[k]+' · '+count+'</span></button>';}).join(''));
    if(s.kind)html+=B('Turn 90° · '+logisticsTurnLabel(this.job,s.turn),'rotate')+'<div class="bl-bays">'+this.job.slots.filter(t=>!s.placed.includes(t.id)).map(t=>B(t.id+' '+kindCode[t.kind]+' '+logisticsTurnLabel(this.job,t.turn)+(t.requires?' · '+t.requires.join('+')+' first':''),'fit',t.id)).join('')+'</div>';
   }
  }
  if(s.phase==='collect')html=B(this.job.mode==='arena'?'Collect empty dolly':this.job.mode==='queue'?'Collect empty cart':this.steel?'Load empty stillages':'Collect empty stillage','collect');
  if(s.phase==='inspect')html=B('Not checked','inspect','no')+B('Drawing and kit match','inspect','yes');
  if(s.phase==='show')html=(this.megaRig?B(s.megaOpen?'Close vehicle gate':'Open vehicle gate','vehicle-gate',s.megaOpen?'close':'open'):'')+B('End show · start strike','close','',!!s.megaOpen)+photoButton(this.job.title);/* all built: by the finish it has gone home */
  if(s.phase==='strike-delivery')html=B(this.job.mode==='arena'?'Bring empty dolly back':this.job.mode==='queue'?'Bring empty cart back':this.steel?'Unload empty stillages':'Bring empty stillage back','return-rack');
  if(s.phase==='strike'){
   if(s.active)html=B('Pair carry '+s.active+' to '+(this.job.mode==='queue'?'cart':isSeparateGate(this.job,this.job.slots.find(t=>t.id===s.active)!.kind)?'gate carrier':this.job.mode==='arena'?'dolly':'stillage'),'return');
   else html='<div class="bl-bays">'+s.installed.map(id=>B((this.job.mode==='queue'?'Release ':'Release ')+id,'unbolt',id)).join('')+'</div><small>Reverse list: '+[...s.installed].reverse().join(' → ')+'</small>';
  }
  if(s.phase==='dispatch')html=B(this.job.mode==='arena'?'Load folded dolly onto truck':this.job.mode==='queue'?'Load cart onto truck':this.steel?'Load stillages onto truck':'Load stillage onto truck','dispatch');
  if(s.phase==='complete')html=loading?'<p>LOADING OUT</p>':'<p>FULL SHIFT COMPLETE · '+s.mistakes+' corrections</p>'+B('Play again','reset');
  if(this.steel&&['delivery','collect','strike-delivery','dispatch'].includes(s.phase)){const watch=this.steel.hands==='watch';html+='<div class="bl-hands" role="group" aria-label="Who drives the forklift">'+B('You drive','hands','drive',false,!watch)+B('Crew drive','hands','watch',false,watch)+'</div>';}
  setHtml(this.controls,html);
  // Woken on its own, not with the card: the machines may arrive while a finger is on one of the counts.
  const list=this.controls.querySelector<HTMLButtonElement>('[data-bl=survey-confirm]');if(list)list.disabled=this.working||!this.fleetReady;
  this.plan.hidden=!(s.phase==='survey'||s.phase==='build'||s.phase==='inspect'||s.phase==='strike')||!!(this.job.survey&&this.motion);
  setHtml(this.plan,s.phase==='survey'?'<div class="bl-survey-board">'+surveyDrawing(this.job)+'</div>':this.job.slots.map(t=>{
   const fitted=s.installed.includes(t.id),placed=s.placed.includes(t.id),enabled=this.fleetReady&&!this.working&&s.phase==='build'&&s.kind&&!s.active&&!placed;
   return '<button class="bl-slot '+(fitted?'fitted':placed?'loose':'')+'" data-slot="'+t.id+'" data-bl="fit" data-value="'+t.id+'" '+(!enabled?'disabled':'')+' aria-label="'+t.id+' '+LOGISTICS_NAMES[t.kind]+' '+logisticsTurnLabel(this.job,t.turn)+'">'+t.id+' '+(this.job.mode&&!this.job.survey?'':kindCode[t.kind]+' ')+logisticsTurnLabel(this.job,t.turn)+(fitted?' ✓':'')+'</button>';
  }).join(''));
  this.resize();this.sceneSync();
 }
 /** Site crew and driver on the ordinary deliveries. Steelshield brings its own crew, so nobody here speaks for them. */
 private chatter(){
  const phase=this.state.phase,moment=phase==='delivery'?'truck':phase==='show'?'signed':phase==='strike'?'strike':phase==='complete'?'away':null;
  if(moment&&!this.steel&&this.fleetReady)this.chat.at(moment,()=>this.state.phase===phase&&!this.issue);
 }
 private sceneSync(){
  this.redraw=true;
  const compact=compactFleetJob(this.job),s=this.state,phase=s.phase,/** still something of it to be seen */on=phase!=='complete'||compact&&this.working||!this.steel&&!!this.motion,returning=this.motion?.kind==='crew'&&this.motion.reverse?this.motion.slot?.id:null;
  if(this.carryFolded)this.carryFolded.visible=false;if(this.carryQueue)this.carryQueue.visible=false;if(this.folding)this.folding.root.visible=false;
  const dock=this.dock(),gateDock=this.dock(true);const rackAt=['gate-delivery','pair','build','collect','gate-return','strike','dispatch'].includes(phase)?RACK:dock;
  this.rack.position.copy(rackAt);if(rackAt===dock)this.rack.position.y=this.deck;this.rack.visible=this.fleetReady&&on&&phase!=='survey';
  this.payload.forEach((p,i)=>p.visible=i<(this.job.mode==='arena'||this.job.id==='surge-stillage'?(this.job.id==='surge-stillage'?this.job.slots:foldedCargo(this.job)).filter(t=>!s.placed.includes(t.id)&&t.id!==returning).length:this.job.slots.length-s.placed.length));
  if(this.gateRack){const at=['pair','build','collect','gate-collect','strike','dispatch','gate-dispatch'].includes(phase)?this.gateSpot:gateDock;this.gateRack.position.copy(at);if(at===gateDock)this.gateRack.position.y=this.deck;this.gateRack.visible=this.fleetReady&&on&&phase!=='survey';this.gatePayload.forEach((p,id)=>p.visible=!s.placed.includes(id)&&id!==returning);}
  this.queuePayload.forEach((p,id)=>p.visible=!s.placed.includes(id)&&id!==returning);
  for(const slot of this.job.slots){
   const p=this.pieces.get(slot.id)!;p.visible=s.placed.includes(slot.id);p.position.copy(target(slot));p.rotation.y=slotYaw(slot);
   if(slot.id===this.megaSlot&&this.megaRig){const active=phase==='show'&&p.visible;this.megaRig.root.visible=active;p.children.filter(c=>c!==this.megaRig!.root).forEach(c=>c.visible=!active);this.root.dataset.vehicleGate=s.megaOpen?'open':'closed';if(!active)this.megaRig.doors.forEach(d=>d.rotation.y=0);}
   this.locks.get(slot.id)!.visible=s.installed.includes(slot.id);
   const guide=this.cableApproaches.get(slot.id);if(guide)guide.visible=s.installed.includes(slot.id);
  }
  const cableCount=[...this.cableApproaches.values()].filter(g=>g.visible).length;if(this.cableApproaches.size){this.root.dataset.cableEntry=cableCount===this.cableApproaches.size?'installed':'not-installed';this.root.dataset.cableEntries=String(cableCount);}if(this.cablePath)this.cablePath.visible=this.cableApproaches.size>0&&cableCount===this.cableApproaches.size;
  this.crew.forEach((p,i)=>{const visible=phase!=='delivery'&&phase!=='survey'&&(on||compact);if(visible&&(!p.root.visible||!this.pedestrianRest.has(p.root))){this.pedestrians.move(p.root,this.rest(i),this.pedestrianSolids(),0,true);this.pedestrianRest.add(p.root);}p.root.visible=visible;pose(p,0);});
  // Clear spectators synchronously when the game leaves the handover/show phase.
  if(!crowdReleased(this.job,s,!!this.motion||!!this.steel?.lively)){for(const p of this.spectators)p.root.visible=false;this.root.dataset.publicCount='0';}

  if(compact){
   if(this.leaving){/* driveAway has it */}else if(phase==='complete'&&!this.motion){this.fork.root.position.set(DOCK.x+compactForkOffset(this.job)+BACK_OFF,0,DOCK.z);this.fork.root.rotation.y=-Math.PI/2;}
   else this.parkFork();
   this.truck.position.copy(this.truckHome);
   if(this.tin){const aboard=this.motion?.kind==='tin'?!this.motion.reverse:['delivery','pair','complete'].includes(phase);if(aboard)this.tin.position.copy(this.tinDeck());else this.tin.position.set(TIN_SITE.x,0,TIN_SITE.z);this.tin.visible=phase!=='complete'||this.working;this.root.dataset.toolbox=aboard?'aboard':'site';}
  }else this.parkFork();if(!this.motion){this.fork.carriage.position.y=.34;if(this.nativeTruck)this.fork.syncFleet({steer:0,roll:0,lift:0,tilt:0,shift:0});}
  this.fork.root.visible=this.fleetReady&&(on||compact)&&phase!=='survey';this.truck.visible=this.fleetReady&&phase!=='survey'&&(on||(this.motion?.kind==='forklift'&&this.motion.reverse));
  this.steel?.sync(s);
 }
 private parkFork(){const p=FORK_PARK;this.fork.root.position.set(p.x,0,p.z);this.fork.root.rotation.y=p.yaw;}
 private carrierHalf(gate:boolean){if(compactFleetJob(this.job))return compactHalfWidth(this.job);return new T.Box3().setFromObject(gate?this.gateRack!:this.rack).getSize(new T.Vector3()).x/2;}
 /** Along its way; the forks go down ready on the last of it. */
 private driveFork(m:Motion,u:number,forks:number){
  const w=m.way!,f=w.at((m.back?1-ease(u):ease(u))*w.length),near=clamp(((m.back?1-ease(u):ease(u))*w.length-w.length+2)/1.4),drop=forks*near;
  this.fork.root.visible=true;this.fork.root.position.set(f.x,0,f.z);this.fork.root.rotation.y=f.yaw;this.fork.carriage.position.y=.34+drop;this.fork.syncFleet({steer:0,roll:f.roll,lift:drop/this.fork.liftTravel,tilt:0,shift:0});this.redraw=true;
 }
 /** The two who do the carrying, whichever figures this job has. */
 private get pair():{root:T.Group}[]{return this.crew;}
 /** Sections come folded flat on the dolly; anything else stands up. */
 private packed(slot:LogisticsSlot){return this.job.id==='surge-stillage'||this.job.mode==='arena'&&!isSeparateGate(this.job,slot.kind);}
 /** What one of the pair may not walk through: everything solid, and the other one. */
 private solidsFor(i:number,skip?:string):PedestrianSolid[]{const o=this.pair[1-i]?.root;return [...this.pedestrianSolids(skip),...(o?.visible?[{id:'mate',x:o.position.x,z:o.position.z,halfX:MATE,halfZ:MATE}]:[])];}
 /** How far down each of the pair is. */private bent=[0,0];
 /** Both to their places and the piece with them. */
 private carry(m:Motion,dt:number){
  const c=m.pair!,slot=m.slot!,panel=this.pieces.get(slot.id)!,was=this.pair.map(p=>p.root.position.clone()),pace=SITE_WALK*1.08*dt;
  if(m.duration<1){// Reduced motion: straight to the end of it.
   for(let k=0;k<4000&&!c.done;k++)c.step(.05,true);this.pair.forEach((p,i)=>{const at=c.place(i);this.pedestrians.move(p.root,new T.Vector3(at.x,0,at.z),this.pedestrianSolids(slot.id),0,true);});return;
  }
  const there=this.pair.map((p,i)=>{const at=c.place(i);return this.pedestrians.move(p.root,new T.Vector3(at.x,/* a step up on to its base plate, not a jump */Math.max(p.root.position.y-dt*.4,Math.min(p.root.position.y+dt*.4,at.y??0)),at.z),this.solidsFor(i,slot.id),pace);});
  c.step(dt,there[0]&&there[1]);
  const at=new T.Vector3(c.x,c.y,c.z),yaw=c.yaw+(m.behind?Math.PI:0),folded=this.packed(slot),carry=folded?this.carryFolded:this.job.mode==='queue'?this.carryQueue:null,standing=folded&&c.open===1&&!(c.leaf&&c.gripped);
  const moving=!!this.folding&&!standing&&(c.leaf||c.open>0&&c.open<1);panel.visible=!carry||standing;panel.position.copy(at);panel.rotation.y=yaw;
  if(carry===this.carryQueue)for(const cap of this.carryQueueCaps)(cap.material as T.MeshStandardMaterial).color.set(slot.kind==='queue-belt-chrome-red'?'#a82935':'#20262b');
  if(carry){carry.visible=!standing&&!moving;carry.position.copy(at);carry.rotation.y=yaw;carry.scale.x=folded?this.packWidth(slot):1;}
  if(this.folding){const f=this.folding;f.root.visible=moving;f.root.position.copy(at);f.root.rotation.y=yaw;f.root.scale.x=logisticsWidth(slot.kind);f.setOpen(c.open);}
  this.pair.forEach((p,i)=>{
   const step=p.root.position.clone().sub(was[i]),walked=Math.hypot(step.x,step.z),on=walked>dt*.05,own=this.proper?this.ownHold(m,i,folded):null,look=own?own.face:Math.atan2(c.x-p.root.position.x,c.z-p.root.position.z),way=Math.atan2(step.x,step.z);
   this.walked[i]+=walked;const at=c.place(i),far=Math.hypot(at.x-p.root.position.x,at.z-p.root.position.z);
   // They begin to turn to the piece on their last steps, so that they face it when they get there.
   const soon=c.stage==='Approach'&&far/SITE_WALK<=Math.abs(this.off(p.root,look))/TURN;this.face(p.root,c.gripped||soon?look:on?way:p.root.rotation.y,dt);
   const phase=walkPhase(this.walked[i])+i*Math.PI,h=T.MathUtils.clamp(folded?(moving?.32+.67*c.open:c.y+.10):c.y+.56,.28,1.28),bend=c.gripped?1-smooth((c.y-.15)/.5):0;
   // Down and up again at a person's speed; between the edge of a section and the rail of its leaf they stay down.
   const hands=own&&c.gripped?own.hands():null,between=!!own&&!c.gripped&&folded&&c.stage!=='Approach',want=own&&(hands||between)?own.low:0;this.bent[i]+=T.MathUtils.clamp(want-this.bent[i],-BENDS*dt,BENDS*dt);pose(this.crew[i],on?phase:0,own?!!hands:c.gripped);if(own){this.proper!.take(this.crew[i],hands,this.bent[i],hands?own.lean:0);this.proper!.stands(this.crew[i],folded?c.floor:null);}else this.proper?.hold(this.crew[i],h,bend);
  });
  this.redraw=true;if(this.actionStage!==c.stage){this.actionStage=c.stage;this.root.dataset.motionStage=c.stage;this.brief.textContent=c.stage+' · Two-person crew';}
  // Close up once they have hold of it: until then the whole site shows them walking to it.
  this.closeUp=c.gripped?Math.min(1,this.closeUp+dt/.8):0;
  if(this.job.survey)this.follow(at.setY(.72),smooth(this.closeUp)*(c.stage==='Set down'||c.stage==='Unfold section'?.85:1),2.15);
 }
 /** Where the finished crew have hold of it and which way they look: a folded section by its rim, anything else by its end. */
 private ownHold(m:Motion,i:number,folded:boolean){
  const c=m.pair!,side=c.side(i),at=new T.Vector3(c.x,c.y,c.z),deeper=i?-.045:.045,half=halfRim(this.packWidth(m.slot!));
  if(folded&&c.leaf){const g=leafGrip(at,c.yaw,c.open,c.turned,side,deeper,half);return {face:g.face,low:g.low,lean:g.lean,hands:()=>g.hands};}
  if(folded){const g=sectionGrip(at,c.yaw,c.end,side,deeper,half);return {face:g.face,low:g.low,lean:g.lean,hands:()=>g.hands};}
  const u=m.upright![side<0?0:1],far=c.out-uprightPlace(u).reach;
  return {face:c.yaw+Math.PI,low:u.low??0,lean:T.MathUtils.clamp(far,0,.28),/* it comes to them off the carrier: they have hold of it from where their arms get to it */hands:()=>far<ARMS?uprightHands(u,at,c.yaw,side):null};
 }
 /** How wide a section is while it is folded. Where it is stood up by hand it is as wide as the piece it turns into. */
 private packWidth(slot:LogisticsSlot){return this.folding?logisticsWidth(slot.kind):1;}
 /** How each of the two holds a piece that is carried standing up, seen from where they stand. */
 private uprights(slot:LogisticsSlot,behind:boolean):[Upright,Upright]{
  const panel=this.pieces.get(slot.id)!;return ([-1,1] as const).map(s=>{if(this.carryQueue)return postOf(s*.64);const u=uprightOf(panel,behind?-s:s,slot.kind);if(behind)for(const p of [...u.at,...u.way]){p.x*=-1;p.z*=-1;}return u;}) as [Upright,Upright];
 }
 /** Crew walk back to where they wait; a compact last load keeps them clear of the forklift. */
 private restCrew(dt:number,skip=-1){
  const clear=compactFleetJob(this.job)&&this.state.phase==='complete';let home=true;
  this.pair.forEach((p,i)=>{if(i===skip||!p.root.visible)return;const goal=clear?new T.Vector3(COMPACT_CLEAR[i].x+(i===0&&!this.tin?2:0),0,COMPACT_CLEAR[i].z):this.rest(i);if(!this.stroll(i,goal,dt))home=false;});return home;
 }
 /** Where each of the two waits, clear of the carriers. */
 private rest(i:number){return ARENA_CREW.clone().add(new T.Vector3((i===0?-.45:.45)+(this.gateRack?.9:0),0,this.gateRack?gateRackZ(this.job)-3:0));}
 /** How far somebody still has to turn to face that way. */
 private off(root:T.Object3D,yaw:number){return Math.atan2(Math.sin(yaw-root.rotation.y),Math.cos(yaw-root.rotation.y));}
 /** People turn round on their feet, never all at once. */
 private face(root:T.Object3D,yaw:number,dt:number){root.rotation.y+=T.MathUtils.clamp(this.off(root,yaw),-dt*TURN,dt*TURN);}
 /** One of the pair walks somewhere, at a walk, round everything and everybody. */
 private stroll(i:number,goal:T.Vector3,dt:number){
  const p=this.pair[i],before=p.root.position.clone(),arrived=this.pedestrians.move(p.root,goal.clone().setY(Math.max(goal.y,p.root.position.y-dt*.4)),this.solidsFor(i),SITE_WALK*dt),step=p.root.position.clone().sub(before),walked=Math.hypot(step.x,step.z);
  if(walked>1e-5){this.face(p.root,Math.atan2(step.x,step.z),dt);this.redraw=true;}this.walked[i]+=walked;const on=walked>1e-5,phase=on?walkPhase(this.walked[i]):0;pose(this.crew[i],phase);this.proper?.hold(this.crew[i]);return arrived;
 }
 private carryTin(m:Motion,u:number,dt:number){
  this.rack.visible=true;this.rack.position.copy(RACK);
  const deck=this.tinDeck(),carrying=!!this.tin;
  if(this.tin){
   const w=m.reverse?1-clamp((u-.08)/.55):clamp((u-.25)/.75),c=tinCarry(w,deck.x,deck.y,deck.z),person=this.crew[0],before=person.root.position.clone();
   // The toolbox waits until somebody has walked up to it.
   if(!m.met&&m.duration>1){m.met=this.stroll(0,new T.Vector3(c.person.x,0,c.person.z),dt)||(m.waited=(m.waited??0)+dt)>9;{m.time=0;this.tin.visible=true;this.tin.position.set(c.tin.x,c.tin.y,c.tin.z);this.restCrew(dt,0);return;}}
   this.tin.visible=true;this.tin.position.set(c.tin.x,c.tin.y,c.tin.z);this.root.dataset.toolbox=w===0?'aboard':w===1?'site':'carried';
   this.pedestrians.move(person.root,new T.Vector3(c.person.x,0,c.person.z),this.solidsFor(0),SITE_WALK*1.08*dt);
   const step=person.root.position.clone().sub(before);this.face(person.root,c.walking&&step.lengthSq()>.00001?Math.atan2(step.x,step.z):Math.atan2(c.tin.x-person.root.position.x,c.tin.z-person.root.position.z),dt);
   pose(person,step.lengthSq()>.00001?u*Math.PI*12:0,true);
  }
  this.restCrew(dt,carrying?0:-1);
  if(m.reverse&&m.way)this.driveFork(m,clamp((u-.12)/.88),compactForkContact(this.job)-.3175);
 }
 private driveAway(dt:number){
  const l=this.leaving!,s=truckLeaving(l.time+=dt,l.duration);
  this.fork.root.position.set(DOCK.x+compactForkOffset(this.job)+s.backOff,0,DOCK.z);this.fork.root.rotation.y=-Math.PI/2;
  this.nativeTruck!.setDoorOpenness(s.doors,true);this.nativeTruck!.setDriving(s.driving);
  this.truck.position.copy(this.truckHome).add(new T.Vector3(0,0,s.travel));
  this.rack.position.set(DOCK.x,COMPACT_DECK_Y,DOCK.z+s.travel);
  if(this.tin)this.tin.position.copy(this.tinDeck()).add(new T.Vector3(0,0,s.travel));
  this.restCrew(dt);this.redraw=true;
  if(s.done){this.leaving=null;this.nativeTruck!.setDriving(false);this.nativeTruck!.setDoorOpenness(1,true);this.audio.play('complete');this.sync();}
 }
 private pedestrianSolids(skip?:string):PedestrianSolid[]{
  const solids:PedestrianSolid[]=this.job.slots.filter(slot=>this.state.placed.includes(slot.id)&&slot.id!==skip&&!(slot.id===this.megaSlot&&this.state.megaOpen)).map(slot=>({id:'logistics-'+slot.id,x:slot.x,z:slot.z,halfX:logisticsWidth(slot.kind)/2,halfZ:.09,yaw:slotYaw(slot)}));
  if(this.job.mode==='queue')solids.push({id:'reception-counter',x:.85,z:-3.45,halfX:2.45,halfZ:.55},{id:'reception-wall',x:1,z:-5,halfX:7.5,halfZ:.10});
  else if(this.job.id==='shield-stillage')for(const x of [-.4,3.6])solids.push({id:'welfare-tent-'+x,x,z:-5.7,halfX:1.55,halfZ:1.2});
  else solids.push({id:'show-deck',x:stageX(this.job),z:-4.7,halfX:3.8,halfZ:1.25});
  if(this.job.survey)solids.push({id:'foh-platform',...FOH,halfX:1.2,halfZ:.6},{id:'stage-thrust',x:FOH.x,z:-3.6,halfX:.68,halfZ:.6});
  if(this.rack?.visible)solids.push({id:'delivery-rack',x:this.rack.position.x,z:this.rack.position.z,halfX:this.job.mode==='arena'?.65:1.0,halfZ:.76,yaw:this.rack.rotation.y});
  if(this.gateRack?.visible)solids.push({id:'gate-rack',x:this.gateRack.position.x,z:this.gateRack.position.z,halfX:gateCarrierHalf(this.job),halfZ:Math.max(1.24,gateCargo(this.job).length*.65),yaw:this.gateRack.rotation.y});
  if(this.fork.root.visible)solids.push({id:'game-forklift',x:this.fork.root.position.x,z:this.fork.root.position.z,halfX:.78,halfZ:1.4,yaw:this.fork.root.rotation.y},{id:'game-forks',x:this.fork.root.position.x+Math.sin(this.fork.root.rotation.y)*2.03,z:this.fork.root.position.z+Math.cos(this.fork.root.rotation.y)*2.03,halfX:.4,halfZ:.64,yaw:this.fork.root.rotation.y});
  return solids;
 }
 private follow(subject:T.Vector3,mix:number,least:number){
  const a=this.view.clientWidth/Math.max(1,this.view.clientHeight);const center=this.baseCameraTarget.clone().lerp(subject,mix),hw=T.MathUtils.lerp(this.baseHalfWidth,Math.max(least,2.0*a),mix);this.camera.left=-hw;this.camera.right=hw;this.camera.top=hw/a;this.camera.bottom=-hw/a;this.camera.position.set(center.x+T.MathUtils.lerp(a<.9?2.8:7,3.7,mix),center.y+T.MathUtils.lerp(12.95,5.7,mix),center.z+T.MathUtils.lerp(16,8.9,mix));this.camera.lookAt(center);this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();
 }
 update(dt:number,rawDt=dt){
  if(this.dead||document.hidden||!Number.isFinite(rawDt)||rawDt>2)return;
  const real=pictureTime(rawDt,!!this.steel?.driving&&!this.steel.crewDriving&&'machine');this.renderClock+=real;this.moving=false;
  this.turn.run(real,d=>{this.crewWork();this.advance(d);return !this.dead;},()=>this.steel?.driving?this.steel.crewDriving:this.working);if(this.dead)return;
  this.turn.draw(this.root,this.working&&!this.steel?.driving);this.paint();
 }
 private advance(dt:number){
  this.pedestrians.publish(this.root);
  this.time+=dt;
  const motionActive=!!this.motion;
  const gateMoving=!!this.megaRig?.root.visible&&this.megaRig.doors.some((d,i)=>Math.abs(d.rotation.y-(i===0?-1:1)*(this.state.megaOpen?Math.PI/2:0))>.0005);
  if(this.megaRig?.root.visible){const a=this.state.megaOpen?Math.PI/2:0;for(const [i,d] of this.megaRig.doors.entries())d.rotation.y=T.MathUtils.lerp(d.rotation.y,(i===0?-1:1)*a,Math.min(1,dt*9));this.root.dataset.gateAngle=String(Math.abs(this.megaRig.doors[0].rotation.y));}
  if(this.motion){
   const m=this.motion;
   // The forklift does not move off until everybody on foot is out of its way.
   if((m.kind==='forklift'||m.kind==='drive'&&!m.back)&&m.duration>1){const home=this.restCrew(dt);if(!m.met&&!(m.met=home||(m.waited=(m.waited??0)+dt)>12)){(m.carrier==='gate'?this.gateRack!:this.rack).position.copy(m.from).setY(m.reverse?0:this.deck);return;}}
   const u=m.pair?(this.carry(m,dt),m.pair.done?1:0):clamp((m.time+=dt)/m.duration),walk=ease(u),p=m.from.clone().lerp(m.to,walk);
   if(m.pair){}
   else if(m.kind==='drive'){const load=m.carrier==='gate'?this.gateRack!:this.rack,aboard=m.back?m.reverse:!m.reverse;load.visible=true;load.position.copy(m.from).setY(aboard?this.deck:0);this.driveFork(m,u,(aboard?this.deck:0)+(compactFleetJob(this.job)?compactForkContact(this.job)-.3175:.12-.3175));}
   else if(m.kind==='tin')this.carryTin(m,u,dt);
   else if(m.kind==='forklift'){
    const carrier=m.carrier==='gate'?this.gateRack!:this.rack;carrier.visible=true;carrier.position.copy(p);
    const compact=compactFleetJob(this.job),deck=this.deck;
    {
     // Keep the carrier supported above the real bay until its far edge clears
     // the loading side; use the same path in reverse for the return. Never
     // lower through the truck floor as the former diagonal interpolation did.
     const away=m.reverse?1-walk:walk;
     const half=compact?compactHalfWidth(this.job):new T.Box3().setFromObject(carrier).getSize(new T.Vector3()).x/2;
     const clear=T.MathUtils.clamp((2*half+.18)/Math.abs(RACK.x-DOCK.x),.15,.95);
     carrier.position.y=away<=clear?deck+.09*smooth(away/.1):(deck+.09)*(1-smooth((away-clear)/(1-clear)));
    }
    // Follow the same carrier path and preserve the game actions/timing.
    this.fork.root.visible=true;this.fork.root.rotation.y=-Math.PI/2;
    const half=compact?compactHalfWidth(this.job):new T.Box3().setFromObject(carrier).getSize(new T.Vector3()).x/2;
    this.fork.root.position.copy(p).add(new T.Vector3(compact?compactForkOffset(this.job):half+.08+1.445+.05,0,0));
    const liftDelta=carrier.position.y+(compact?compactForkContact(this.job)-.3175:.12-.3175);
    this.fork.carriage.position.y=.34+liftDelta;
    this.fork.wheels.forEach(w=>w.spin.rotation.x=(m.reverse?-1:1)*u*14);
    this.fork.syncFleet({steer:0,roll:(m.reverse?-1:1)*u*14,lift:liftDelta/this.fork.liftTravel,tilt:0,shift:0});
    if(m.duration<=1&&compact&&this.state.phase==='complete')this.restCrew(dt);
    if(!m.reverse&&m.carrier!=='gate'){this.payload.forEach((part,i)=>part.visible=i<(this.job.mode==='arena'?foldedCargo(this.job).filter(t=>!this.state.placed.includes(t.id)).length:this.job.slots.length-this.state.placed.length));}
   }
   if(u===1&&m.next){this.motion=m.next;this.motion.met=m.kind==='drive';}
   else if(u===1){this.motion=null;if(compactFleetJob(this.job)&&this.state.phase==='complete')this.leaving={time:0,duration:matchMedia('(prefers-reduced-motion: reduce)').matches?.1:LEAVE_SECONDS};this.actionStage='';delete this.root.dataset.motionStage;this.sceneSync();this.sync();}
  }
  if(this.steel&&this.fleetReady){
   const was=this.steel.busy,on=this.steel.machinesOn;if(this.steel.update(dt))this.redraw=this.redraw||this.renderClock>=1/30||this.steel.driving;
   if(was&&!this.steel.busy||on&&!this.steel.machinesOn){if(this.state.phase==='complete'&&!this.steel.busy)this.audio.play('complete');this.sync();}
  }
  if(this.leaving&&!motionActive)this.driveAway(dt);
  else if(!this.motion&&!motionActive/* one walk at a time */&&!this.steel)this.restCrew(dt);
  const publicOpen=crowdReleased(this.job,this.state,!!this.motion||!!this.steel?.lively);
  this.root.dataset.publicOpen=String(publicOpen);
  if(publicOpen){
   this.showElapsed+=dt;let audience=0;
   this.spectators.forEach((p,i)=>{if(this.job.survey){
    // Fictional game arrivals only. They remain invisible until the complete handover.
    const elapsed=this.showElapsed-i*.32-.45,progress=T.MathUtils.clamp(elapsed/2.2,0,1),ready=elapsed>0;
    p.root.visible=ready;if(!ready)return;audience++;const endX=i<4?-1.9+i*.42:4.35+(i-4)*.42;const entryX=i<4?endX-1.0:endX+1.0;p.root.position.set(T.MathUtils.lerp(entryX,endX,smooth(progress)),0,T.MathUtils.lerp(5.2,3.35,smooth(progress)));p.root.rotation.y=progress<.99?Math.atan2(endX-entryX,3.35-5.2):Math.PI;pose(p,progress<.99?this.showElapsed*7+i:0);
   }else{p.root.visible=true;if(this.job.mode==='queue'){p.root.visible=i<6;p.root.position.set(-2.1+((this.time*.8+i*1.0)%6.1),.08,-.85);p.root.rotation.y=Math.PI/2;}else{p.root.position.set(-.7+i*.66,0,this.job.mode==='arena'?3.65:this.job.id==='shield-stillage'?1.8:2.4);p.root.rotation.y=Math.PI;}if(p.root.visible)audience++;pose(p,this.time*6+i);}});
   this.root.dataset.publicCount=String(audience);
   this.bulbs.forEach((b,i)=>{const m=b.material as T.MeshStandardMaterial;m.emissive.set(i%2?'#bd478a':'#28a6ff');m.emissiveIntensity=1.6+.6*Math.sin(this.time*3+i);});
  }else{this.showElapsed=0;this.root.dataset.publicCount='0';this.spectators.forEach(p=>p.root.visible=false);this.bulbs.forEach(b=>{(b.material as T.MeshStandardMaterial).emissiveIntensity=0;});}
  if(this.driver&&this.fork.root.visible){const p=this.fork.root;this.driver.follow({x:p.position.x,z:p.position.z,heading:p.rotation.y,fork:this.fork.carriage.position.y},dt);}
  if(this.proper){const dots=this.renderer.domElement.height;this.proper.update(dt,this.camera,dots);const n=this.proper.count;this.root.dataset.people3d=String(n);/* they breathe and look about */if(n&&this.pair.some(p=>p.root.visible))this.moving=true;}
  this.nativeTruck?.update(dt);this.moving||=motionActive||!!this.leaving||gateMoving||publicOpen;
 }
 private readonly site3d:JobLook;
 /** Where the picture is looking, for the shadows. */
 private middle(){return this.steel?.camera?.position??this.baseCameraTarget;}
 /** What stands on the ground, for the soft shade under it. */
 private standing(){return shadeOf([...this.pedestrianSolids().filter(q=>q.id!=='game-forks').map(q=>({...q,y0:q.id==='delivery-rack'?this.rack.position.y:0})),...this.pair.filter(p=>p.root.visible).map(p=>({x:p.root.position.x,z:p.root.position.z,hx:.24,hz:.2,yaw:p.root.rotation.y}))]);}
 private paint(){
  if(this.redraw||shutter.asked||(this.moving&&this.renderClock>=1/30)){this.renderClock=0;this.redraw=false;shutter.ready(this.renderer.domElement);this.site3d.frame(this.steel?.camera??this.camera,this.middle(),this.standing());this.root.dataset.rendered='true';if(inventoryAuditEnabled&&this.steel)publishPitAudit(this.root,this.scene,{truck:this.steel.lorry,machine:this.steel.siteRoot,carrier:this.steel.stillages[0],payload:this.job.slots.filter(q=>!this.state.placed.includes(q.id)).map(q=>this.pieces.get(q.id)!),installed:this.state.placed.map(id=>this.pieces.get(id)!)});else if(inventoryAuditEnabled)publishInventoryAudit(this.root,this.scene,{truck:this.truck,machine:this.fork.root,carrier:this.rack,payload:this.payload,gateCarrier:this.gateRack,gatePayload:[...this.gatePayload.values()],installed:[...this.pieces.values()],truckState:this.nativeTruck?.getFleetState()??null,machineState:this.fork.fleet,truckFit:this.nativeTruck?.getFitReport()??null});}
 }
 destroy(){
  this.steel?.dispose();
  this.proper?.dispose();this.folding?.dispose();this.megaRig?.dispose();this.nativeTruck?.dispose();this.dead=true;this.voice.destroy();this.chat.destroy();this.abort.abort();this.observer.disconnect();this.driver?.dispose();this.fork.dispose();
  // Kit and shared forklift materials belong to their caches; only dispose locally
  // authored geometry that was not cloned from one of those templates.
  this.scene.remove(this.rack);if(this.gateRack)this.scene.remove(this.gateRack);if(this.carryFolded)this.scene.remove(this.carryFolded);if(this.tin)this.scene.remove(this.tin);this.scene.remove(this.fork.root);for(const p of this.pieces.values())this.scene.remove(p);
  for(const c of this.carryQueueCaps)(c.material as T.MeshStandardMaterial).dispose();
  this.scene.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();const materials=Array.isArray(o.material)?o.material:[o.material];for(const m of materials)if(m instanceof T.MeshBasicMaterial&&m.map){m.map.dispose();m.dispose();}}});
  const venueMaterials=new Set<T.Material>();this.venueSet.traverse(o=>{if(o instanceof T.Mesh){for(const m of Array.isArray(o.material)?o.material:[o.material])if(m instanceof T.MeshStandardMaterial)venueMaterials.add(m);}});for(const m of venueMaterials)m.dispose();
  this.site3d.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}

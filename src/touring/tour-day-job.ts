import {siteLit} from '../render/day-look/site-lit';
import {SiteJim} from '../render/site-jim';
import {releaseBorrowedResources,type Owned} from '../render/dispose-scene';
import type {CrewKitDef} from '../game/progression';
import {afterSceneShell} from '../render/scene-performance';
import * as T from 'three';
import {keepPicture} from '../render/keep-picture';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {CreativeScene} from '../venues/creative-scene';
import {VenueScene} from '../venues/venue-scene';
import {seedVenue} from '../venues/venue-plan';
import {newDraft,partsFor,type CreativeItem} from '../venues/creative-plan';
import {FIELD_LAYOUT,MAIN} from '../festival/festival-layout';
import {VehicleRig,GROUND_Y} from '../render/vehicle-model';
import {vehicleDef} from '../game/vehicles';
import {EQUIPMENT_BY_ID} from '../game/equipment';
import {orientationQuaternion,pieceDims} from '../game/orientation';
import {instantiateEquipment} from '../render/equipment-models';
import {KIT_COMPONENT_THUMBNAILS} from '../truss/kit-bench';
import {FESTIVAL_THUMBNAILS} from '../festival/festival-kit';
import type {AudioEngine} from '../game/audio';
import {ARTIC_TRUCK,JobSound,MachineSound,RIGID_TRUCK,SpeedReader} from '../game/job-sound';
import {impactSoundForEquipment,kitFamilyOf} from '../ui/audio-mapping';
import {tourOperationsCue} from '../game/operations-voice';
import {ACTIVE_CUE,PHASE_CAPTION,requestShiftForecast} from './tour-day-voice';
import {ACTS,HEADLINER,MINOR_ACTS,RIG_ITEMS,VENUES,activeAct,activeFault,repairStatus,advanceLabel,applyTourMove,availableMoves,canAdvance,caseContents,counts,createTour,crewBatch,loadTour,packingPlan,phaseLabel,rigManifest,saveTour,shiftForecast,type Move,type TourState} from './tour-day';
import {StoryTea} from './story-tea';
import {applyFestivalStory,chapterFor,loadFestivalStory,saveFestivalStory,showFor,storyAdvanceLabel,storyDone,storyLabel,storyMedal,storyStatus,weekendGap,type FestivalStory} from './festival-story';
import '../venues/venue-job.css';
import './tour-day.css';
import {setHtml} from '../ui/steady-text';
import {clearOf,frameTo,watchView} from '../venues/clear-view';
import {PanelGlass} from '../venues/panel-glass';

const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]!);
/** The one trunk carries stands as well: only an act with a kit has drums in it. */
const label=(typeId:string,drums=true)=>!drums&&typeId==='band-hardware-case'?'Stands trunk':EQUIPMENT_BY_ID[typeId]?.name??typeId;
const thumb=(typeId:string)=>FESTIVAL_THUMBNAILS[typeId]??KIT_COMPONENT_THUMBNAILS[typeId]??'';
const vectors=FIELD_LAYOUT.backline.flatMap(group=>group.parts);
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const YARD_X=22,YARD_Z=-24,YARD_EXIT_Z=15;
/** The cargo grid and the kit in it are drawn in half metres, so this is their real size, on the truck and off it. */
export const TOUR_TRUCK_SCALE=.5;
/** One piece of kit at the size it has on the truck, standing on its own feet. */
function loose(typeId:string){const g=new T.Group(),kit=instantiateEquipment(typeId,true);kit.scale.setScalar(TOUR_TRUCK_SCALE);kit.position.y=EQUIPMENT_BY_ID[typeId].dims[1]*TOUR_TRUCK_SCALE/2;g.add(kit);return g;}
// Beside the artist's vehicle at the loading bay, clear of its way out.
const JIM={x:YARD_X+2.6,y:.02,z:YARD_Z+6};
type TourView='stage'|'yard'|'wide'|'wing'|'brief';
/** What the four parts of the site are called on their buttons. */
const RIG_NAMES:Readonly<Record<string,string>>={'set-headline':'The main stage','set-production':'Lights and sound','set-pit':'The pit','set-power':'Power'};
export class TourDayJob {
 readonly root:HTMLElement;
 private state=loadTour();private story:FestivalStory|null=null;private world=new T.Scene();private camera=new T.PerspectiveCamera(44,1,.1,240);
 private renderer!:T.WebGLRenderer;private control!:OrbitControls;private models=new CreativeScene();private terrain!:VenueScene;
 private venueDraft=newDraft('field',197993,true);private view:HTMLElement;private observer!:{disconnect():void};private raf=0;
 private active=true;private ready=false;private busy=false;private selected:Move|null=null;private note='';private message='';private dirty=true;
 private currentItems=new Map<number,CreativeItem>();private van?:VehicleRig;private vanId='';private packed=new Map<string,T.Group>();
 private marker:T.Mesh;private transfer?:T.Group;private transferId='';private faultMarker:T.Mesh;private faultKit?:T.Group;private visibleFault='';private ac=new AbortController();private live=false;private speechPhase='';private voiceTimer=0;
 private previousTime=performance.now();private vehicleMoving=false;private reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;private cameraMode:TourView='wide';private ownerOffset=0;
 private readonly sound:JobSound;private engine?:MachineSound;
 constructor(host:HTMLElement,private audio:AudioEngine,private options:{onExit:()=>void;onShow:(live:boolean)=>void;reducedMotion?:boolean;crewKit:CrewKitDef}){
  this.root=document.createElement('section');this.root.className='vt-job tour-job';this.root.dataset.testid='tour-day';
  this.sound=new JobSound(audio);this.root.innerHTML='<header class="vt-head"><div><small>LOAD OUT / BUILD AN EVENT</small><h2 data-tour="heading">The Full Shift</h2><p data-tour="venue"></p></div><button data-tour-action="exit">Save &amp; exit</button></header><main class="vt-body tour-body"><div class="vt-view tour-view"><div class="vt-viewtag"><b data-tour="camera-label">FESTIVAL OVERVIEW</b><small>Drag to orbit · pinch to zoom</small></div><button class="vt-target" hidden data-tour-action="place" data-tour="target">PLACE KIT</button><div class="tour-cameras"><button data-tour-action="wide">Overview</button><button data-tour-action="stage">Stage</button><button data-tour-action="yard">Loading bay</button><button data-tour-action="wing">Wing</button></div><div class="tour-scene-loading" data-tour="scene-loading">Preparing the actual venue and kit…</div><div class="tour-tea" data-tour="tea" hidden><i data-tour="tea-dark"></i><p data-tour="tea-wait">The kettle’s on…</p><button data-tour-action="tea-skip" data-tour="tea-skip">Skip</button></div></div><aside class="vt-panel tour-panel"><div class="tour-mode-switch"><button data-tour-action="full-shift" data-tour="full-shift" aria-pressed="true">Full Shift</button><button data-tour-action="open-story" data-tour="open-story" aria-pressed="false">Festival Story</button></div><div class="tour-brief"><small data-tour="phase"></small><h3 data-tour="title"></h3><p data-tour="note"></p><small data-tour="forecast"></small></div><p class="vt-comms" data-tour="gaffer" aria-live="polite"></p><p class="tour-message" data-tour="message" aria-live="polite"></p><section class="tour-live-incident" data-tour="incident" hidden></section><div class="tour-choices" data-tour="choices"></div><div class="tour-actions"><button data-tour-action="place" data-tour="manual">Move selected kit</button><button data-tour-action="crew" data-tour="crew">Crew finish batch</button><button data-tour-action="advance" data-tour="advance">Next</button></div><section class="tour-story-card" data-tour="story-card" hidden></section><div class="tour-timetable" data-tour="timetable"></div><div class="tour-counters" data-tour="counts"></div><details class="vt-manifest"><summary>What goes back</summary><div data-tour="manifest"></div></details><p class="tour-footnote">Made up for play. Not real site instructions.</p><button data-tour-action="restart" data-tour="restart">Start again</button></aside></main>';
  host.append(this.root);document.body.classList.add('has-vt-job');this.view=this.root.querySelector<HTMLElement>('.tour-view')!;
  new PanelGlass(this.root,{live:d=>!!d.phase&&d.phase!=='complete'&&d.tea!=='on'&&!['handover','chapter-complete'].includes(d.storyPhase??''),play:'.tour-live-incident,.tour-choices,.tour-actions',words:'.tour-brief,.vt-comms',notes:'.tour-message',brief:true},this.ac.signal);
  this.marker=new T.Mesh(new T.RingGeometry(.7,.98,40),new T.MeshBasicMaterial({color:0xffd45d,transparent:true,opacity:.9,side:T.DoubleSide,depthWrite:false}));this.marker.rotation.x=-Math.PI/2;this.marker.visible=false;this.world.add(this.marker);
  this.faultMarker=new T.Mesh(new T.SphereGeometry(.25,12,8),new T.MeshBasicMaterial({color:0xff593e}));this.faultMarker.position.set(-4,MAIN.deck+.7,-12);this.faultMarker.visible=false;this.world.add(this.faultMarker);
  this.bind();this.render();void afterSceneShell().then(()=>{if(!this.active)return;try{this.startScene();}catch(error){console.error('Tour renderer failed',error);this.get('scene-loading').textContent='Unable to load 3D scene. Save & exit, then reopen.';}});
 }
 private startScene(){
  this.renderer=new T.WebGLRenderer({antialias:!matchMedia('(max-width:760px)').matches,powerPreference:'high-performance'});siteLit(this.renderer,'outdoors',{throws:true,only:s=>s===this.world,hour:()=>this.terrain?.dusk??0});keepPicture(this.renderer);this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.1;this.renderer.domElement.setAttribute('aria-label','3D festival stage and actual loading bay');this.view.prepend(this.renderer.domElement);
  this.control=new OrbitControls(this.camera,this.renderer.domElement);this.control.enableDamping=true;this.control.maxPolarAngle=Math.PI*.49;this.control.minDistance=4;this.control.maxDistance=100;this.control.addEventListener('change',()=>this.dirty=true);this.control.addEventListener('start',()=>{this.viewBefore=null;});
  const spec={...seedVenue(197993,'field'),tasks:[]};this.terrain=new VenueScene(spec,true);this.world.add(this.models.group);
  this.observer=watchView(this.view,()=>this.resize(),()=>{frameTo(this.camera,this.view,1);this.dirty=true;});this.resize();this.focus('wide');
  // Do not draw an empty terrain or half-built kit while startup is in flight.
  void this.initialise();
 }
 private get(name:string){return this.root.querySelector<HTMLElement>('[data-tour="'+name+'"]')!;}
 private button(name:string){return this.get(name) as HTMLButtonElement;}
 private resize(){const w=Math.max(1,this.view.clientWidth),h=Math.max(1,this.view.clientHeight);this.tea?.resize(w,h);frameTo(this.camera,this.view,1);this.renderer.setSize(w,h,false);this.dirty=true;}
 private async initialise(){
  try{await this.terrain.init(this.world,this.renderer,()=>this.active);if(!this.active)return;await afterSceneShell();if(!this.active)return;await this.sync();if(!this.active)return;await afterSceneShell();if(!this.active)return;
   this.jim=new SiteJim(this.world,{...JIM,kit:this.options.crewKit,reducedMotion:this.options.reducedMotion===true||this.reduced,voice:()=>this.audio.getVoicePlaybackState()});
   // Render the synchronized scene once; only then enable gameplay controls.
   const now=performance.now(),night=['headliner-live','headliner-pack','rig-strike','tour-dispatch','complete'].includes(this.state.phase);
   this.control.update();this.terrain.tick(this.world,.05,now/1000,night);if(this.live)this.models.tick(now/1000);
   if(this.van){this.van.setCameraSide(this.camera.position.x-YARD_X);this.van.update(.05);}
   this.renderer.render(this.world,this.camera);this.ready=true;this.placeBed();this.get('scene-loading').hidden=true;this.say();this.render();this.dirty=false;this.previousTime=performance.now();this.raf=requestAnimationFrame(()=>this.loop());}catch(e){console.error('Tour day visual failed',e);if(this.active){this.get('scene-loading').textContent='Scene could not load. Please exit and try again.';this.message='3D preview unavailable.';this.render();}}
 }
 private focus(mode:TourView){
  this.cameraMode=mode;const focus=mode==='brief'?v(JIM.x-1.1,1.8,JIM.z):mode==='stage'?v(0,3,-16):mode==='yard'?v(YARD_X+3,1,YARD_Z-2):mode==='wing'?v(-17,1,-20):v(0,2,-12);
  this.control.target.copy(focus);this.camera.position.copy(focus).add(mode==='brief'?v(1.5,1.1,8.3):mode==='stage'?v(13,10,20):mode==='yard'?v(15,10,16):mode==='wing'?v(-7,6,12):v(35,28,40));this.control.update();this.get('camera-label').textContent=mode==='stage'?'MAIN STAGE':mode==='yard'||mode==='brief'?'ARTIST LOADING BAY':mode==='wing'?'PROTECTED HEADLINE WING':'FESTIVAL OVERVIEW';this.dirty=true;
 }
 private saveCurrent(){if(this.story)saveFestivalStory(this.story);else saveTour(this.state);}
 private async switchMode(story:boolean){
  if(!this.ready||this.busy||Boolean(this.story)===story)return;
  this.hushAll();this.saveCurrent();this.audio.stopVoice();this.speechPhase='';
  if(this.live){this.models.stopShow();this.live=false;this.options.onShow(false);}
  this.story=story?loadFestivalStory():null;this.state=this.story?.tour??loadTour();
  this.selected=null;this.message=story?'Festival Story saves on its own. Your Full Shift stays as you left it.':'Your original Full Shift progress is unchanged.';
  this.say();void this.refresh();
 }
 /** The crew with a tea at the end of the story. It takes the whole screen, and Skip is there from the first moment. */
 private tea:StoryTea|null=null;private teaTurn=0;
 /** Finished with, and let go once the festival has been drawn again: until then the picture keeper may still draw it, which would put it all back on the card. */
 private drunk:StoryTea|null=null;
 private async watchTea(){
  if(!this.renderer||this.root.classList.contains('has-tea'))return;const turn=++this.teaTurn;
  clearTimeout(this.voiceTimer);this.audio.stopVoice();this.root.classList.add('has-tea');document.body.classList.add('has-story-tea');this.get('tea').hidden=false;this.get('tea-wait').hidden=false;this.get('tea-dark').style.opacity='1';this.button('tea-skip').focus({preventScroll:true});
  const wanted=()=>this.active&&turn===this.teaTurn;let tea:StoryTea|null=null;
  try{tea=await StoryTea.create({audio:this.audio,kit:this.options.crewKit,renderer:this.renderer,reduced:this.options.reducedMotion===true||this.reduced},wanted);}catch(e){console.error('The tea at the end would not open',e);}
  if(!wanted()){tea?.dispose();return;}if(!tea){this.endTea();return;}
  this.restWorld();this.get('tea-wait').hidden=true;this.tea=tea;this.root.dataset.tea='on';this.resize();this.previousTime=performance.now();
 }
 /** While the crew have their tea the festival gives back its place on the graphics card. It is all still here, and goes back up when it is next drawn. */
 private restWorld(){
  const seen=new Set<Owned>();this.world.traverse(o=>{if(!(o instanceof T.Mesh||o instanceof T.Line||o instanceof T.Points))return;seen.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])for(const v of Object.values(m))if(v instanceof T.Texture&&!v.isRenderTargetTexture)seen.add(v);});
  for(const r of seen)r.dispose();
 }
 private endTea(){
  this.teaTurn++;const was=this.tea;this.tea=null;if(was){this.audio.stopVoice();was.leave();this.drunk=was;}delete this.root.dataset.tea;this.root.classList.remove('has-tea');document.body.classList.remove('has-story-tea');this.get('tea').hidden=true;this.resize();
 }
 private async storyAction(checked?:boolean){
  if(!this.story||!this.ready||this.busy)return;
  const next=applyFestivalStory(this.story,checked===undefined?{kind:'next'}:{kind:'handover',checked});
  this.story=next.state;this.state=next.state.tour;this.selected=null;this.message=next.message;this.saveCurrent();this.audio.play(next.ok?'click':'invalid');this.audio.stopVoice();this.speechPhase='';this.say();await this.refresh();
 }
 private bind(){this.root.addEventListener('click',e=>{
  const b=(e.target as HTMLElement)?.closest<HTMLButtonElement>('[data-tour-action]');if(!b||b.disabled)return;
  const action=b.dataset.tourAction;if(action==='exit'){this.options.onExit();return;}if(action==='tea-skip'){this.endTea();return;}if(action==='open-story'||action==='full-shift'){void this.switchMode(action==='open-story');return;}if(!this.control)return;if(action==='wide'||action==='stage'||action==='yard'||action==='wing'){this.focus(action);return;}
  if(!this.ready||this.busy)return;
  if(action==='story-check'||action==='story-rush'){void this.storyAction(action==='story-check');return;}
  if(action==='story-next'){void this.storyAction();return;}
  if(action==='story-tea'){this.audio.play('click');void this.watchTea();return;}
  if(action==='select'){
   this.selected=availableMoves(this.state).find(m=>m.id===b.dataset.id)??null;
   this.audio.play('select');this.focus(this.selected?.kind==='rig'?'stage':this.selected?.kind==='case'?this.focusForCase(this.selected.id??''): 'stage');this.render();return;
  }
  if(action==='diagnose'){void this.perform({kind:'diagnose'});return;}
  if(action==='repair'){void this.perform({kind:'repair',id:b.dataset.id});return;}
  if(action==='place'&&this.selected){void this.perform(this.selected);return;}
  if(action==='crew'){void this.perform('crew');return;}
  if(action==='advance'){void this.perform({kind:'advance'});return;}
  if(action==='restart'&&!this.story&&confirm('Restart this festival preview? Current full-shift progress will reset.')){this.hushAll();this.state=createTour(this.state.venue);this.selected=null;this.message='Shift restarted.';this.audio.stopVoice();this.speechPhase='';this.say();saveTour(this.state);void this.refresh();}
 },{signal:this.ac.signal});
 this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(this.root.classList.contains('has-tea'))this.endTea();else this.options.onExit();}else if(e.key==='Enter'&&this.selected&&e.target===this.renderer.domElement){e.preventDefault();void this.perform(this.selected);}},{signal:this.ac.signal});}
 private jim:SiteJim|null=null;
 private shownLine='';private greeting=0;private viewBefore:TourView|null=null;
 /** Cut to Jim, boots to hat beside the vehicle, while he talks or waves the shift in and out; then back,
  * unless the player has taken the view. Phases without a recording stay written: his mouth stays shut. */
 private greet(){this.jim?.react('wave');this.greeting=3;}
 private showSpeaker(dt:number){
  const voice=this.audio.getVoicePlaybackState(),line=voice.playing&&voice.audible?voice.token+':'+voice.event:this.greeting>0?'greeting '+this.speechPhase:'';
  if(!this.busy)this.greeting=Math.max(0,this.greeting-dt);
  if(line&&line!==this.shownLine&&!this.busy&&!this.live&&!this.selected){this.shownLine=line;this.viewBefore=this.cameraMode==='brief'?this.viewBefore:this.cameraMode;this.focus('brief');}
  else if(!line&&this.viewBefore){const back=this.viewBefore;this.viewBefore=null;if(this.cameraMode==='brief')this.focus(back);}
 }
 private borrowed=new Set<Owned>();
 private say(){
  const phase=this.state.phase;
  if(this.speechPhase===phase)return;const previous=this.speechPhase;this.speechPhase=phase;
  if(phase==='rig'&&this.state.rig.every(v=>v===0))this.greet();
  if(phase==='complete'&&previous==='tour-dispatch')this.greet();
  this.get('gaffer').textContent='CREW BRIEF · '+PHASE_CAPTION[phase];
  clearTimeout(this.voiceTimer);
  // Pending requests stay bound to this phase; obsolete ones never speak.
  const attempt=(remaining:number)=>{
   if(!this.active||this.speechPhase!==phase||this.state.phase!==phase)return;
   try{
    const prefs=this.audio.getVoiceState();
    if(prefs.mode==='off'||(!prefs.voiceEnabled&&!prefs.subtitles))return;
    const result=this.story?null:requestShiftForecast(this.state,event=>this.audio.hasVoiceCue(event),events=>this.audio.requestVoice(events));
    if(result?.eligible){
     if(result.delivery){
      this.state=result.state;saveTour(this.state);
      this.jim?.react(result.delivery.event==='gaffer.v3.shift.early'?'cheer':'point');
      if(prefs.subtitles)this.get('gaffer').textContent='GAFFER · '+result.delivery.caption;
     }else if(remaining>0){
      // Busy or temporarily refused: retry, but never burn the saved cue.
      this.voiceTimer=window.setTimeout(()=>attempt(remaining-1),250);
     }
     return;
    }
    const cue=tourOperationsCue(this.state)??ACTIVE_CUE[phase];
    if(this.audio.hasVoiceCue(cue)){
     const delivery=this.audio.requestVoice([cue]);
     if(delivery&&prefs.subtitles)this.get('gaffer').textContent='GAFFER · '+delivery.caption;
    }
   }catch{/* written crew brief remains visible */}
  };
  this.voiceTimer=window.setTimeout(()=>attempt(60),100);
 }
 private focusForCase(id:string):'stage'|'yard'|'wide'|'wing'{
  const c=this.state.cases.find(c=>c.id===id);
  return this.state.phase==='headliner-prep'?'wing':c?.place==='vehicle'||c?.place==='transfer'&&this.state.phase.endsWith('pack')?'yard':'stage';
 }
 private transferPoint(){return v(YARD_X-5,.02,YARD_Z+3);}
 /** Where the packing plan has this case on the bed. */
 private onTruck(id:string){const g=this.packed.get(id);if(!g)return v(YARD_X,-GROUND_Y*TOUR_TRUCK_SCALE,YARD_Z-1);const p=g.getWorldPosition(v());p.y-=new T.Box3().setFromObject(g).getSize(v()).y/2;return p;}
 private syncTransfer(){
  const c=this.state.cases.find(c=>c.place==='transfer');
  if(this.transfer&&this.transferId!==c?.id){this.transfer.removeFromParent();this.transfer=undefined;this.transferId='';}
  if(c&&!this.transfer){this.transfer=loose(c.typeId);this.transferId=c.id;this.transfer.position.copy(this.transferPoint());this.world.add(this.transfer);}
 }
 private faultPoint(id:string){return id==='speaker'?v(-3,MAIN.deck+.08,-12):v(8,MAIN.deck+.08,-13);}
 /** The field between acts, the crowd while a band is on. */
 private placeBed(){this.audio.setAmbience(this.live?'venue.festival':'venue.loading_bay',{fade:1,volume:.8});}
 private hushAll(){this.sound.hush();this.engine?.stop(false);this.engine=undefined;}
 private async repairVisual(){
  const f=activeFault(this.state);if(!f||this.reduced)return;
  const start=v(-16,.1,-20),end=this.faultPoint(f.id),g=loose(f.id==='speaker'?'band-wedge-case':'power-cable-reel');
  const old=this.faultKit;this.world.add(g);this.busy=true;this.render();this.focus('stage');
  const started=performance.now();await new Promise<void>(resolve=>{const tick=()=>{
   if(!this.active){resolve();return;}const t=Math.min(1,(performance.now()-started)/1100);
   if(old)old.position.lerpVectors(end,start,t);g.position.lerpVectors(start,end,t);this.dirty=true;
   if(t===1)resolve();else requestAnimationFrame(tick);
  };tick();});
  this.sound.land(f.id==='speaker'?'speaker':'cable_trunk',.7);old?.removeFromParent();g.removeFromParent();this.faultKit=undefined;this.visibleFault='';this.busy=false;
 }
 private async syncFault(){
  const fault=activeFault(this.state),status=repairStatus(this.state),id=fault?fault.id+':'+status:'';
  if(this.visibleFault!==id){this.faultKit?.removeFromParent();this.faultKit=undefined;this.visibleFault=id;}
  if(fault&&!this.faultKit){
   if(fault.id==='speaker'){
    const template=await this.models.model('band-wedge');if(!this.active)return;
    this.faultKit=new T.Group();this.faultKit.add(template.root.clone(true));
   }else this.faultKit=loose('power-cable-reel');
   this.faultKit.position.copy(this.faultPoint(fault.id));this.world.add(this.faultKit);
  }
  this.faultMarker.visible=!!fault;if(fault){this.faultMarker.position.copy(this.faultPoint(fault.id)).add(v(0,.8,0));(this.faultMarker.material as T.MeshBasicMaterial).color.set(status==='restored'?0x50ea84:0xff593e);}
 }
 private async moveCaseVisual(move:Move,before:TourState){
  if(this.reduced||move.kind!=='case')return;
  const c=before.cases.find(x=>x.id===move.id);if(!c)return;
  const to=this.state.cases.find(x=>x.id===c.id)?.place;if(!to||to===c.place)return;
  const position=(place:string)=>place==='vehicle'||place==='returned'?this.onTruck(c.id):place==='transfer'?this.transferPoint():place==='protected'?v(-16,.1,-20):v(0,MAIN.deck+.1,-13);
  const start=position(c.place),end=position(to),g=loose(c.typeId);g.position.copy(start);
  this.transfer?.removeFromParent();this.transfer=undefined;this.transferId='';
  const packed=this.packed.get(c.id);if(packed)packed.visible=false;
  this.world.add(g);this.busy=true;this.render();
  const started=performance.now(),duration=850;
  await new Promise<void>(resolve=>{const tick=()=>{if(!this.active){resolve();return;}const f=Math.min(1,(performance.now()-started)/duration);g.position.lerpVectors(start,end,f);g.position.y+=Math.sin(f*Math.PI)*.25;this.dirty=true;if(f===1)resolve();else requestAnimationFrame(tick);};tick();});
  this.sound.hit(impactSoundForEquipment(c.typeId,before.cases.indexOf(c)%2?1:2)??'kit.flight_case_1',.75);g.removeFromParent();this.busy=false;
 }
 private async perform(move:Move|'crew'){
  if(this.busy||!this.ready)return;const before=this.state,prior=this.state.phase;
  const storyResult=this.story?applyFestivalStory(this.story,{kind:'tour',move}):null;
  if(storyResult)this.story=storyResult.state;
  const result=storyResult?{...storyResult,state:storyResult.state.tour}:move==='crew'?crewBatch(this.state):applyTourMove(this.state,move);
  this.state=result.state;this.message=result.message;this.selected=null;this.saveCurrent();
  if(result.ok){const seen=!this.reduced&&move!=='crew'&&(move.kind==='case'||move.kind==='repair'||move.kind==='rig');if(!seen)this.audio.play(move==='crew'?'place':'click');if(prior!==this.state.phase){this.audio.stopVoice();this.say();if(this.state.phase==='headliner-prep')this.focus('wing');else if(this.state.phase==='headliner-ready')this.focus('stage');else if(this.state.phase==='minor-arrival')this.focus('yard');}}
  else this.audio.play('invalid');
  if(result.ok&&move!=='crew'&&move.kind==='advance'&&(prior==='minor-dispatch'||prior==='tour-dispatch')&&this.van){
   this.busy=true;this.render();await this.driveVehicle(this.van,false);if(!this.active)return;
  }
  if(result.ok&&move!=='crew'&&move.kind==='case'){await this.moveCaseVisual(move,before);if(!this.active)return;}
  if(result.ok&&move!=='crew'&&move.kind==='repair'){await this.repairVisual();if(!this.active)return;}
  await this.refresh();
  if(this.active&&this.story&&storyDone(this.story)&&prior==='tour-dispatch'&&this.state.phase!==prior)void this.watchTea();
 }
 private async refresh(){this.busy=true;this.render();try{await this.sync();}catch(e){console.error('Tour preview scene sync failed',e);this.message='Could not render that kit. Your saved kit is unchanged.';}finally{this.busy=false;if(this.active){this.render();this.dirty=true;}}}
 private performancePieces():CreativeItem[]{
  const out:CreativeItem[]=[];const reserved=new Map<string,number>();let index=0;const all=this.state.cases;
  for(const c of all){
   if(c.place!=='stage'&&c.place!=='protected')continue;
   for(const content of caseContents(c.typeId))for(let n=0;n<content.count;n++){
    const used=reserved.get(c.owner+content.componentId)??0;reserved.set(c.owner+content.componentId,used+1);
    const record=vectors.filter(p=>p.id===content.componentId)[used%Math.max(1,vectors.filter(p=>p.id===content.componentId).length)];
    const px=c.place==='protected'?-16-(index%3)*1.25:record?record.p[0]-MAIN.x+Math.floor(used/2)*.16:(index%6-2.5)*1.2;
    const pz=c.place==='protected'?-22+Math.floor(index/3)*.85:record?record.p[2]-MAIN.z-16:-17+Math.floor(index/6)*1.1;
    const key=1000+all.indexOf(c)*100+caseContents(c.typeId).indexOf(content)*10+n;
    out.push({key,assetId:content.componentId,x:px,z:pz,height:c.place==='protected'?.05:MAIN.deck+.07,angle:record?.rotation?Math.round(record.rotation[1]*180/Math.PI):0});index++;
   }
  }return out;
 }
 private async reveal(item:CreativeItem,building:boolean){
  const n=partsFor(item).length;if(this.reduced||n<2){this.models.setInstalled(item.key,building?n:0);return;}
  const start=performance.now(),duration=Math.min(4200,Math.max(350,n*18));this.sound.build(kitFamilyOf(partsFor(item)[0]?.id??item.assetId),n,duration/1000,.05,.6);
  await new Promise<void>(resolve=>{const tick=()=>{if(!this.active){resolve();return;}const fraction=Math.min(1,(performance.now()-start)/duration);this.models.setInstalled(item.key,building?Math.ceil(n*fraction):Math.floor(n*(1-fraction)));this.dirty=true;if(fraction===1)resolve();else requestAnimationFrame(tick);};tick();});
 }
 private async sync(){
  if(!this.active)return;
  const rig=RIG_ITEMS.filter((_,i)=>this.state.rig[i]===1);
  // Scenic artist coach parking and a marked equipment bay are separate
  // from the actual cutaway equipment vehicle and its conserved manifest.
  const baseYard:CreativeItem[]=[
   {key:90001,assetId:'touring-loading-bay',x:YARD_X,z:YARD_Z,angle:0,height:0},
   {key:90002,assetId:'touring-sleeper-coach',x:YARD_X+7.0,z:YARD_Z,angle:180,height:0}
  ];
  const desired=[...rig,...this.performancePieces(),...baseYard];
  const old=this.currentItems;
  const next=new Map(desired.map(i=>[i.key,i]));
  for(const key of [...old.keys()].reverse())if(!next.has(key)){const item=old.get(key)!;if(this.ready&&key<=4)await this.reveal(item,false);this.models.remove(key);if(!this.active)return;}
  const updates=desired.filter(i=>JSON.stringify(old.get(i.key))!==JSON.stringify(i));
  this.currentItems=next;
  // Actual stage/PA set meshes; grouped visual work only, no independent invented stock.
  const rigUpdates=updates.filter(i=>i.key<=4),otherUpdates=updates.filter(i=>i.key>4);
  for(const item of rigUpdates){await this.models.build(item,this.ready?0:Infinity);if(!this.active)return;if(this.ready)await this.reveal(item,true);}
  for(let i=0;i<otherUpdates.length;i+=5){await Promise.all(otherUpdates.slice(i,i+5).map(item=>this.models.build(item)));if(!this.active)return;}
  await this.syncVehicle();if(!this.active)return;this.syncTransfer();
  await this.syncFault();if(!this.active)return;
  const live=this.state.phase==='minor-live'||this.state.phase==='headliner-live';
  if(live!==this.live){this.live=live;this.options.onShow(live);this.placeBed();if(live)this.sound.cheer();if(live){this.focus('wide');this.control.target.copy(v(0,2,-8));this.camera.position.copy(v(21,19,28));this.control.update();this.dirty=true;this.models.show({...this.venueDraft,items:desired,running:true});}else this.models.stopShow();}
  this.dirty=true;
 }
 private async driveVehicle(rig:VehicleRig,arriving:boolean){
  if(this.reduced||!this.active){rig.root.position.z=arriving?YARD_Z:YARD_EXIT_Z;rig.root.visible=arriving;rig.setDoorOpenness(arriving?1:0,true);return;}
  // The last truck pulls away past Jim while he sees it off.
  this.focus(!arriving&&this.state.phase==='complete'?'brief':'yard');this.vehicleMoving=true;rig.root.visible=true;rig.setDoorOpenness(0,arriving);
  this.engine?.stop(false);const engine=this.engine=new MachineSound(this.audio,this.vehicleId==='artic44'?ARTIC_TRUCK:RIGID_TRUCK,.8),pace=new SpeedReader();engine.start(!arriving);if(!arriving)this.sound.hit('kit.barn_doors',.8);
  const started=performance.now(),doorDelay=arriving?0:900,travel=1600,gap=YARD_EXIT_Z-YARD_Z;let was=started;
  rig.root.position.z=arriving?YARD_EXIT_Z:YARD_Z;
  await new Promise<void>(resolve=>{const tick=()=>{
   if(!this.active||rig!==this.van){resolve();return;}
   const f=Math.max(0,Math.min(1,(performance.now()-started-doorDelay)/travel)),e=f*f*(3-2*f);
   if(f>0)rig.setDriving(true);rig.root.position.z=arriving?YARD_EXIT_Z-(YARD_EXIT_Z-YARD_Z)*e:YARD_Z+(YARD_EXIT_Z-YARD_Z)*e;if(f>=1)rig.setDriving(false);this.dirty=true;const now=performance.now(),dt=(now-was)/1000;was=now;
   // Eased travel peaks at one and a half times its average speed. Trucks back in, so arriving is reverse.
   engine.drive(dt,pace.read(dt,f>0&&f<1?(arriving?-1:1)*6*f*(1-f)*Math.abs(gap)/(travel/1000)*dt:0),1.5*Math.abs(gap)/(travel/1000));
   if(f>=1){resolve();return;}requestAnimationFrame(tick);
  };tick();});
  if(this.engine===engine){engine.stop(arriving&&this.active);this.engine=undefined;if(arriving&&this.active){this.sound.hit('machine.air_brake',.7);this.sound.after(.5,()=>this.sound.hit('kit.barn_doors',.7));}}
  this.vehicleMoving=false;if(this.active&&rig===this.van){rig.root.visible=arriving;if(arriving)rig.setDoorOpenness(1);this.dirty=true;}
 }
 private vehicleId='';
 private async syncVehicle(){
  const a=activeAct(this.state),id=a.headline?'artic44':a.vehicle;
  const fresh=this.vanId!==a.id||!this.van;this.vehicleId=id;
  if(fresh){
   if(this.van){this.van.root.removeFromParent();this.van.dispose();}
   this.packed.clear();const def=vehicleDef(id);
   const rig=new VehicleRig(def,{primary:a.headline?'#263b6c':'#dedee6',stripe:a.headline?'#f9d36b':'#53658b'},true);this.van=rig;this.vanId=a.id;
   rig.root.scale.setScalar(TOUR_TRUCK_SCALE);rig.root.position.set(YARD_X+def.grid[0]/2*TOUR_TRUCK_SCALE,-GROUND_Y*TOUR_TRUCK_SCALE,YARD_Z);rig.root.rotation.y=Math.PI;
   rig.setDoorOpenness(1,true);rig.setCameraSide(1);this.world.add(rig.root);void rig.loadFleetModel().then(()=>{if(this.active)this.dirty=true;}).catch(()=>{});
   for(const row of packingPlan(a.id)){
    const c=this.state.cases.find(x=>x.id===row.caseId)!;const p=row.placement,d=pieceDims(EQUIPMENT_BY_ID[c.typeId],p.up,p.yaw);
    const g=instantiateEquipment(c.typeId,true);g.position.set(p.pos[0]+d[0]/2,p.pos[1]+d[1]/2,p.pos[2]+d[2]/2);g.quaternion.set(...orientationQuaternion(p.up,p.yaw));rig.root.add(g);this.packed.set(c.id,g);
   }
  }
  for(const [id,g] of this.packed){const c=this.state.cases.find(x=>x.id===id);g.visible=(!this.story||this.story.phase==='show'||this.story.phase==='handover')&&(c?.place==='vehicle'||c?.place==='returned');}
  const dispatched=this.state.sentArtists.includes(a.id)||this.state.tourSent;
  if(this.van){this.van.setDoorOpenness(dispatched?0:1);this.van.root.visible=!dispatched;this.van.setDriving(false);if(fresh&&this.ready&&!dispatched&&this.state.phase==='minor-arrival')await this.driveVehicle(this.van,true);}
 }
 private render(){
  const s=this.state,a=activeAct(s);this.root.dataset.phase=s.phase;this.root.dataset.ready=String(this.ready);this.root.dataset.act=a.id;
  this.get('venue').textContent=VENUES[s.venue%VENUES.length]+' · show '+(s.venue+1);
  this.get('phase').textContent=phaseLabel(s);this.get('title').textContent=s.phase.startsWith('minor-')?a.name:s.phase.startsWith('headliner-')?'Headliner':s.phase==='complete'?'Truck sent. Lovely jubbly!':'Festival production';
  const manifest=counts(s,a.id),rigTotal=Object.values(rigManifest()).reduce((x,y)=>x+y,0);
  this.get('incident').hidden=!activeFault(s);const fault=activeFault(s),status=repairStatus(s);
  setHtml(this.get('incident'),fault?'<small>LIVE SHOW · SOMETHING’S WRONG</small><strong>'+esc(fault.title)+'</strong><p>'+esc(status==='reported'?fault.report:status==='diagnosed'?fault.diagnosis:'Cue restored. The rest of the show remained unaffected.')+'</p>'+(status==='reported'?'<button data-tour-action="diagnose">Look for the fault</button>':status==='diagnosed'?fault.options.map(o=>'<button data-tour-action="repair" data-id="'+esc(o.id)+'">'+esc(o.label)+'</button>').join(''):'<span class="tour-repaired">● RESTORED</span>'):'');
  this.get('incident').querySelectorAll('button').forEach(b=>b.disabled=!this.ready||this.busy);
  this.get('note').textContent=s.phase==='complete'?'Every artist’s cases and all planned production are accounted for. Continue to the next venue.':fault?(status==='restored'?'Show cue restored. Finish the act when ready.':'Read the fault and choose the right spare.'):'Pick a piece and move it yourself, or let the crew do the lot.';
  this.get('timetable').innerHTML=[...MINOR_ACTS,HEADLINER].map(act=>'<span class="'+(s.completedActs.includes(act.id)?'done':act.id===a.id?'current':'')+'">'+esc(act.headline?'HEADLINER':act.name)+'</span>').join('');
  this.get('counts').innerHTML='<div><small>VEHICLE</small><strong>'+manifest.vehicle+'</strong></div><div><small>PREPARED</small><strong>'+manifest.protected+'</strong></div><div><small>ON STAGE</small><strong>'+manifest.stage+'</strong></div><div><small>RETURNED</small><strong>'+manifest.returned+'/'+manifest.total+'</strong></div>';
  const delta=shiftForecast(s);this.get('forecast').textContent='TIME CHECK · '+(delta===0?'ON TIME':Math.abs(delta)+' MIN '+(delta<0?'AHEAD':'BEHIND'));
  this.get('message').textContent=this.message;
  const moves=availableMoves(s);
  const cards=moves.map(m=>{
   const c=s.cases.find(c=>c.id===m.id),item=RIG_ITEMS.find(i=>String(i.key)===m.id);
   const name=c?label(c.typeId,s.cases.some(o=>o.owner===c.owner&&o.typeId==='band-drum-case'))+' · '+(c.place==='transfer'?(s.phase.endsWith('pack')?'load back into van':'unpack on stage'):s.phase.endsWith('pack')?'pack to handover bay':s.phase==='headliner-prep'?'prepare in wing':'unload to handover bay'):item?RIG_NAMES[item.assetId]??item.assetId.replace('set-','').replace(/-/g,' '):'Kit';
   const image=c?thumb(c.typeId):'';
   return '<button type="button" data-tour-action="select" data-id="'+esc(m.id??'')+'" aria-pressed="'+String(this.selected?.id===m.id)+'" '+(!this.ready||this.busy?'disabled':'')+'>'+(image?'<img src="'+esc(image)+'" alt="">':'<span class="tour-kit-icon">▦</span>')+'<span>'+esc(name)+'</span></button>';
  }).join('');
  setHtml(this.get('choices'),cards);
  this.button('crew').hidden=!moves.length;this.button('manual').hidden=!moves.length;
  this.button('crew').disabled=!this.ready||this.busy||!moves.length;
  this.button('manual').disabled=!this.ready||this.busy||!this.selected;
  this.button('advance').hidden=false;this.button('advance').disabled=!this.ready||this.busy||!canAdvance(s);
  this.button('advance').textContent=advanceLabel(s);
  this.get('manifest').innerHTML='<p>'+manifest.returned+' of '+manifest.total+' cases returned to '+esc(a.name)+' vehicle.</p><p>Touring production: '+rigTotal+' registered component placements in four build sets. '+s.rig.filter(n=>n===2).length+' groups returned.</p><p>Departed artists: '+s.sentArtists.length+'/'+MINOR_ACTS.length+'</p>';
  this.renderStory();
  this.marker.visible=Boolean(this.selected);const selectedCase=s.cases.find(c=>c.id===this.selected?.id);
  const target=s.phase==='headliner-prep'?v(-16,.1,-20):selectedCase?.place==='transfer'?(s.phase.endsWith('pack')?v(YARD_X,0,YARD_Z):v(0,MAIN.deck+.1,-13)):this.selected?.kind==='case'?this.transferPoint():v(0,MAIN.deck+.1,-13);
  if(this.selected?.kind==='rig')target.copy(v(0,.04,-16));
  this.marker.position.copy(target);this.get('target').hidden=!this.selected;
  this.dirty=true;
 }
 private renderStory(){
  const s=this.story,card=this.get('story-card');
  this.button('open-story').setAttribute('aria-pressed',String(!!s));this.button('full-shift').setAttribute('aria-pressed',String(!s));
  this.button('open-story').disabled=this.button('full-shift').disabled=!this.ready||this.busy;
  this.get('heading').textContent=s?'Festival Story':'The Full Shift';card.hidden=!s;
  this.button('restart').hidden=!!s;
  if(!s){delete this.root.dataset.storyPhase;delete this.root.dataset.storyChapter;delete this.root.dataset.storyShow;return;}
  const chapter=chapterFor(s),status=storyStatus(s),current=s.phase==='show'?showFor(s).label:storyLabel(s);
  this.root.dataset.storyPhase=s.phase;this.root.dataset.storyChapter=chapter.id;this.root.dataset.storyShow=String(s.showIndex+1);
  this.get('venue').textContent=chapter.name+' · '+current;
  let words='<small>STORY · CHAPTER '+(s.chapter+1)+' OF 2</small><strong>'+esc(chapter.name)+'</strong><p>'+esc(chapter.brief)+'</p><div class="tour-story-totals"><span><b>'+status.shows+'/'+status.showCount+'</b> shows done</span><span><b>'+status.points+'</b> story reputation</span></div>'+(status.last?'<p class="tour-story-medal">Last result: '+storyMedal(status.last.score)+' · '+status.last.score+'/100'+(status.last.returned?' · '+status.last.returned+' cases checked back':'')+'</p>':'')+(s.handoverPenalty&&s.phase==='show'?'<p>Rushed handover · −'+s.handoverPenalty+' points on this show.</p>':'');
  if(s.phase==='handover'){words+='<p>'+esc(weekendGap(s)?'The first weekend is finished. The stage, pit and power stay up for the next one. Check it all over before you open again.':'Their cases are all back. The stage, pit and power stay up for the next act.')+'</p><div class="tour-story-handover"><button data-tour-action="story-check">Check it over · next show</button><button data-tour-action="story-rush">Rush it · lose points</button></div>';}
  if(s.phase==='chapter-complete')words+='<p class="tour-story-medal">'+(storyDone(s)?'Festival story complete · both sites struck · all nine shows delivered.':'Chapter complete · Muddy Bottom production returned. Squirrel Park Live unlocked.')+'</p>'+(!storyDone(s)?'<button data-tour-action="story-next">Open Squirrel Park Live</button>':'<button data-tour-action="story-tea">Tea with the crew</button>');
  setHtml(card,words);
  card.querySelectorAll<HTMLButtonElement>('button').forEach(b=>b.disabled=!this.ready||this.busy);
  this.get('phase').textContent=current;
  const labels=chapter.shows.map((show,i)=>'<span class="'+(s.results.some(r=>r.chapter===s.chapter&&r.kind==='show'&&r.day===i)?'done':i===s.showIndex&&s.phase==='show'?'current':'')+'">'+esc(show.label)+'</span>');
  this.get('timetable').innerHTML=['<span class="'+(s.results.some(r=>r.chapter===s.chapter&&r.kind==='build')?'done':s.phase==='build'?'current':'')+'">BUILD DAY</span>',...labels,'<span class="'+(s.phase==='chapter-complete'?'done':s.phase==='strike'?'current':'')+'">PACK DOWN</span>'].join('');
  if(s.phase==='build'||s.phase==='strike'||s.phase==='chapter-complete'){
   const built=s.tour.rig.filter(n=>n===1).length,returned=s.tour.rig.filter(n=>n===2).length;
   this.get('counts').innerHTML='<div><small>GROUPS BUILT</small><strong>'+built+'/4</strong></div><div><small>GROUPS RETURNED</small><strong>'+returned+'/4</strong></div><div><small>SHOWS DONE</small><strong>'+status.shows+'/'+status.showCount+'</strong></div><div><small>CASES RETURNED</small><strong>'+status.returned+'</strong></div>';
   this.get('title').textContent=s.phase==='build'?'Build the AV site':s.phase==='strike'?'Return every rig group':'Chapter complete';
   this.get('manifest').innerHTML='<p>Rig groups installed '+built+'/4 · returned '+returned+'/4.</p><p>'+status.returned+' checked artist cases returned across '+status.shows+' shows.</p>';
   this.get('note').textContent=s.phase==='build'?'Build once: stage, production, pit and power. These groups stay installed through every live day.':s.phase==='strike'?'Every artist’s cases are already back in their vehicles. Get the last four loads down, then send the truck.':'Saved. Your story reputation is kept apart from your career money.';
  }
  if(s.phase==='handover'||s.phase==='chapter-complete'){
   setHtml(this.get('choices'),'');this.get('incident').hidden=true;
   for(const id of ['crew','manual','advance'])this.button(id).hidden=true;
   this.get('title').textContent=s.phase==='handover'?'Done for the night':'Chapter complete';
   this.get('note').textContent=s.phase==='handover'?'Check the site over, or rush it and lose points.':storyDone(s)?'That’s the lot. Every show done, everything back on the trucks. Saved.':'Saved. Squirrel Park Live is next, whenever you’re ready.';
  }else{
   this.button('advance').hidden=false;const label=storyAdvanceLabel(s);if(label)this.button('advance').textContent=label;
  }
 }
 private loop(){
  if(!this.active)return;const now=performance.now();
  if(this.tea){const dt=Math.min(.1,(now-this.previousTime)/1000),tea=this.tea;this.previousTime=now;if(!document.hidden){tea.update(dt);this.renderer.render(tea.scene,tea.camera);this.get('tea-dark').style.opacity=tea.fade.toFixed(3);this.root.dataset.teaBeat=tea.state.beat;if(tea.finished)this.endTea();}this.raf=requestAnimationFrame(()=>this.loop());return;}
  if(document.hidden||now-this.previousTime<45){this.raf=requestAnimationFrame(()=>this.loop());return;}const dt=Math.min(.05,(now-this.previousTime)/1000);this.previousTime=now;
  this.control.update();const night=['headliner-live','headliner-pack','rig-strike','tour-dispatch','complete'].includes(this.state.phase);if(this.ready&&this.terrain.tick(this.world,dt,now/1000,night))this.dirty=true;if(this.live&&this.models.tick(now/1000))this.dirty=true;if(this.van){this.van.setCameraSide(this.camera.position.x-YARD_X);this.van.update(dt);}
  if(this.selected){const projected=this.marker.position.clone().project(this.camera),target=this.get('target');const x=(projected.x+1)*this.view.clientWidth/2,y=(1-projected.y)*this.view.clientHeight/2;const c=clearOf(this.view);target.style.left=Math.max(c.x+60,Math.min(c.x+c.w-60,x))+'px';target.style.top=Math.max(c.y+28,Math.min(c.y+c.h-28,y))+'px';}
  this.showSpeaker(dt);
  if(this.jim?.update(dt,now/1000,this.camera)&&!this.reduced)this.dirty=true;
  if(this.dirty||this.vehicleMoving){this.renderer.render(this.world,this.camera);this.dirty=false;this.drunk?.dispose();this.drunk=null;}this.raf=requestAnimationFrame(()=>this.loop());
 }
 update(_dt:number){/* own renderer loop, compatible with app overlay */}
 getDebugState(){return {tea:this.tea?.state,state:this.state,story:this.story,ready:this.ready,visibleItems:this.currentItems.size,selected:this.selected,vehicle:this.vanId,packed:[...this.packed.values()].filter(g=>g.visible).length};}
 destroy(){this.active=false;this.endTea();this.drunk?.dispose();this.drunk=null;this.engine?.stop(false);this.sound.dispose();clearTimeout(this.voiceTimer);cancelAnimationFrame(this.raf);this.saveCurrent();this.ac.abort();this.observer?.disconnect();this.control?.dispose();this.models.dispose();this.terrain?.dispose();this.van?.dispose();this.transfer?.removeFromParent();this.faultKit?.removeFromParent();this.faultMarker.geometry.dispose();(this.faultMarker.material as T.Material).dispose();this.marker.geometry.dispose();(this.marker.material as T.Material).dispose();this.audio.stopVoice();this.options.onShow(false);this.jim?.dispose(this.borrowed);this.jim=null;releaseBorrowedResources(this.borrowed);this.renderer?.dispose();this.renderer?.forceContextLoss();document.body.classList.remove('has-vt-job');this.root.remove();}
}

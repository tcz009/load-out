import type { GafferCinematic, GafferCinematicKind } from '../ui/gaffer-cinematic';
import {afterSceneShell} from '../render/scene-performance';
import * as T from 'three';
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
import {ACTIVE_CUE,PHASE_CAPTION,requestShiftForecast} from './tour-day-voice';
import {ACTS,HEADLINER,MINOR_ACTS,RIG_ITEMS,VENUES,activeAct,advanceLabel,applyTourMove,availableMoves,canAdvance,caseContents,counts,createTour,crewBatch,loadTour,packingPlan,phaseLabel,rigManifest,saveTour,shiftForecast,type Move,type TourState} from './tour-day';
import '../venues/venue-job.css';
import './tour-day.css';

const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]!);
const label=(typeId:string)=>EQUIPMENT_BY_ID[typeId]?.name??typeId;
const thumb=(typeId:string)=>FESTIVAL_THUMBNAILS[typeId]??KIT_COMPONENT_THUMBNAILS[typeId]??'';
const vectors=FIELD_LAYOUT.backline.flatMap(group=>group.parts);
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const YARD_X=22,YARD_Z=-24,YARD_EXIT_Z=15;
export class TourDayJob {
 readonly root:HTMLElement;
 private state=loadTour();private world=new T.Scene();private camera=new T.PerspectiveCamera(44,1,.1,240);
 private renderer!:T.WebGLRenderer;private control!:OrbitControls;private models=new CreativeScene();private terrain!:VenueScene;
 private venueDraft=newDraft('field',197993,true);private view:HTMLElement;private observer!:ResizeObserver;private raf=0;
 private active=true;private ready=false;private busy=false;private selected:Move|null=null;private note='';private message='';private dirty=true;
 private currentItems=new Map<number,CreativeItem>();private van?:VehicleRig;private vanId='';private packed=new Map<string,T.Group>();
 private marker:T.Mesh;private ac=new AbortController();private live=false;private speechPhase='';private voiceTimer=0;
 private previousTime=performance.now();private vehicleMoving=false;private reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;private cameraMode:'stage'|'yard'|'wide'|'wing'='wide';private ownerOffset=0;
 constructor(host:HTMLElement,private audio:AudioEngine,private options:{onExit:()=>void;onShow:(live:boolean)=>void;reducedMotion?:boolean}){
  this.root=document.createElement('section');this.root.className='vt-job tour-job';this.root.dataset.testid='tour-day';
  this.root.innerHTML='<header class="vt-head"><div><small>LOAD OUT / V3 CAREER PREVIEW</small><h2>The Full Shift</h2><p data-tour="venue"></p></div><button data-tour-action="exit">Save &amp; exit</button></header><main class="vt-body tour-body"><div class="vt-view tour-view"><div class="vt-viewtag"><b data-tour="camera-label">FESTIVAL OVERVIEW</b><small>Drag to orbit · pinch to zoom</small></div><button class="vt-target" hidden data-tour-action="place" data-tour="target">PLACE KIT</button><div class="tour-cameras"><button data-tour-action="wide">Overview</button><button data-tour-action="stage">Stage</button><button data-tour-action="yard">Loading bay</button><button data-tour-action="wing">Wing</button></div><div class="tour-scene-loading" data-tour="scene-loading">Preparing the actual venue and kit…</div></div><aside class="vt-panel tour-panel"><div class="tour-brief"><small data-tour="phase"></small><h3 data-tour="title"></h3><p data-tour="note"></p><small data-tour="forecast"></small></div><div class="tour-timetable" data-tour="timetable"></div><div class="tour-counters" data-tour="counts"></div><div data-tour="gaffer-media"></div><p class="vt-comms" data-tour="gaffer" aria-live="polite"></p><p class="tour-message" data-tour="message" aria-live="polite"></p><div class="tour-choices" data-tour="choices"></div><div class="tour-actions"><button data-tour-action="place" data-tour="manual">Move selected kit</button><button data-tour-action="crew" data-tour="crew">Crew finish batch</button><button data-tour-action="advance" data-tour="advance">Next</button></div><details class="vt-manifest"><summary>Exact return manifest</summary><div data-tour="manifest"></div></details><p class="tour-footnote">Playable development preview · game-only kit rules. This slice has real case inventory and a cutaway vehicle; full manual truck packing and touring incident simulation come next.</p><button data-tour-action="restart">Restart this preview</button></aside></main>';
  host.append(this.root);document.body.classList.add('has-vt-job');this.view=this.root.querySelector<HTMLElement>('.tour-view')!;
  this.marker=new T.Mesh(new T.RingGeometry(.7,.98,40),new T.MeshBasicMaterial({color:0xffd45d,transparent:true,opacity:.9,side:T.DoubleSide,depthWrite:false}));this.marker.rotation.x=-Math.PI/2;this.marker.visible=false;this.world.add(this.marker);
  this.bind();this.render();void afterSceneShell().then(()=>{if(!this.active)return;try{this.startScene();}catch(error){console.error('Tour renderer failed',error);this.get('scene-loading').textContent='Unable to load 3D scene. Save & exit, then reopen.';}});
 }
 private startScene(){
  this.renderer=new T.WebGLRenderer({antialias:!matchMedia('(max-width:760px)').matches,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.1;this.renderer.domElement.setAttribute('aria-label','3D festival stage and actual loading bay');this.view.prepend(this.renderer.domElement);
  this.control=new OrbitControls(this.camera,this.renderer.domElement);this.control.enableDamping=true;this.control.maxPolarAngle=Math.PI*.49;this.control.minDistance=4;this.control.maxDistance=100;this.control.addEventListener('change',()=>this.dirty=true);
  const spec={...seedVenue(197993,'field'),tasks:[]};this.terrain=new VenueScene(spec,true);this.world.add(this.models.group);
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);this.resize();this.focus('wide');
  // Do not draw an empty terrain or half-built kit while startup is in flight.
  void this.initialise();
 }
 private get(name:string){return this.root.querySelector<HTMLElement>('[data-tour="'+name+'"]')!;}
 private button(name:string){return this.get(name) as HTMLButtonElement;}
 private resize(){const w=Math.max(1,this.view.clientWidth),h=Math.max(1,this.view.clientHeight);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);this.dirty=true;}
 private async initialise(){
  try{await this.terrain.init(this.world,this.renderer,()=>this.active);if(!this.active)return;await afterSceneShell();if(!this.active)return;await this.sync();if(!this.active)return;await afterSceneShell();if(!this.active)return;
   // Render the synchronized scene once; only then enable gameplay controls.
   const now=performance.now(),night=['headliner-live','headliner-pack','rig-strike','tour-dispatch','complete'].includes(this.state.phase);
   this.control.update();this.terrain.tick(this.world,.05,now/1000,night);if(this.live)this.models.tick(now/1000);
   if(this.van){this.van.setCameraSide(this.camera.position.x-YARD_X);this.van.update(.05);}
   this.renderer.render(this.world,this.camera);this.ready=true;this.get('scene-loading').hidden=true;this.say();this.render();this.dirty=false;this.previousTime=performance.now();this.raf=requestAnimationFrame(()=>this.loop());}catch(e){console.error('Tour day visual failed',e);if(this.active){this.get('scene-loading').textContent='Scene could not load. Please exit and try again.';this.message='3D preview unavailable.';this.render();}}
 }
 private focus(mode:'stage'|'yard'|'wide'|'wing'){
  this.cameraMode=mode;const focus=mode==='stage'?v(0,3,-16):mode==='yard'?v(YARD_X,1,YARD_Z-3):mode==='wing'?v(-17,1,-20):v(0,2,-12);
  this.control.target.copy(focus);this.camera.position.copy(focus).add(mode==='stage'?v(13,10,20):mode==='yard'?v(12,8,13):mode==='wing'?v(-7,6,12):v(35,28,40));this.control.update();this.get('camera-label').textContent=mode==='stage'?'MAIN STAGE':mode==='yard'?'ARTIST LOADING BAY':mode==='wing'?'PROTECTED HEADLINE WING':'FESTIVAL OVERVIEW';this.dirty=true;
 }
 private bind(){this.root.addEventListener('click',e=>{
  const b=(e.target as HTMLElement)?.closest<HTMLButtonElement>('[data-tour-action]');if(!b||b.disabled)return;
  const action=b.dataset.tourAction;if(action==='exit'){this.options.onExit();return;}if(!this.control)return;if(action==='wide'||action==='stage'||action==='yard'||action==='wing'){this.focus(action);return;}
  if(!this.ready||this.busy)return;
  if(action==='select'){
   this.selected=availableMoves(this.state).find(m=>m.id===b.dataset.id)??null;
   this.audio.play('select');this.focus(this.selected?.kind==='rig'?'stage':this.state.phase.endsWith('pack')?'yard':this.state.phase==='headliner-prep'?'wing':'stage');this.render();return;
  }
  if(action==='place'&&this.selected){void this.perform(this.selected);return;}
  if(action==='crew'){void this.perform('crew');return;}
  if(action==='advance'){void this.perform({kind:'advance'});return;}
  if(action==='restart'&&confirm('Restart this festival preview? Current full-shift progress will reset.')){this.state=createTour(this.state.venue);this.selected=null;this.message='Shift restarted.';this.audio.stopVoice();this.speechPhase='';this.say();saveTour(this.state);void this.refresh();}
 },{signal:this.ac.signal});
 this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.options.onExit();}else if(e.key==='Enter'&&this.selected&&e.target===this.renderer.domElement){e.preventDefault();void this.perform(this.selected);}},{signal:this.ac.signal});}
 private jimScene:GafferCinematic|null=null;
 private jimGeneration=0;
 private async showJim(kind:GafferCinematicKind,caption:string){
  if(this.options.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const token=++this.jimGeneration,phase=this.state.phase;
  try{const {GafferCinematic}=await import('../ui/gaffer-cinematic');if(!this.active||token!==this.jimGeneration||phase!==this.state.phase)return;this.jimScene?.finish();const cine=new GafferCinematic(this.get('gaffer-media'),kind,()=>{if(this.jimScene===cine)this.jimScene=null;},this.audio.getVoiceState().subtitles,caption);this.jimScene=cine;}catch{}
 }
 private say(){
  const phase=this.state.phase;
  if(this.speechPhase===phase)return;const previous=this.speechPhase;this.speechPhase=phase;
  ++this.jimGeneration;this.jimScene?.finish();this.jimScene=null;
  if(phase==='rig'&&this.state.rig.every(v=>v===0))void this.showJim('intro',PHASE_CAPTION[phase]);
  if(phase==='complete'&&previous==='tour-dispatch')void this.showJim('depart',PHASE_CAPTION[phase]);
  this.get('gaffer').textContent='CREW BRIEF · '+PHASE_CAPTION[phase];
  clearTimeout(this.voiceTimer);
  // Pending requests stay bound to this phase; obsolete ones never speak.
  const attempt=(remaining:number)=>{
   if(!this.active||this.speechPhase!==phase||this.state.phase!==phase)return;
   try{
    const prefs=this.audio.getVoiceState();
    if(prefs.mode==='off'||(!prefs.voiceEnabled&&!prefs.subtitles))return;
    const result=requestShiftForecast(this.state,event=>this.audio.hasVoiceCue(event),events=>this.audio.requestVoice(events));
    if(result.eligible){
     if(result.delivery){
      this.state=result.state;saveTour(this.state);
      void this.showJim(result.delivery.event==='gaffer.v3.shift.early'?'early':'overtime',result.delivery.caption);
      if(prefs.subtitles)this.get('gaffer').textContent='GAFFER · '+result.delivery.caption;
     }else if(remaining>0){
      // Busy or temporarily refused: retry, but never burn the saved cue.
      this.voiceTimer=window.setTimeout(()=>attempt(remaining-1),250);
     }
     return;
    }
    const cue=ACTIVE_CUE[phase];
    if(this.audio.hasVoiceCue(cue)){
     const delivery=this.audio.requestVoice([cue]);
     if(delivery&&prefs.subtitles)this.get('gaffer').textContent='GAFFER · '+delivery.caption;
    }
   }catch{/* written crew brief remains visible */}
  };
  this.voiceTimer=window.setTimeout(()=>attempt(60),100);
 }
 private async perform(move:Move|'crew'){
  if(this.busy||!this.ready)return;const prior=this.state.phase,result=move==='crew'?crewBatch(this.state):applyTourMove(this.state,move);
  this.state=result.state;this.message=result.message;this.selected=null;saveTour(this.state);
  if(result.ok){this.audio.play(move==='crew'||move.kind!=='advance'?'place':'click');if(prior!==this.state.phase){this.audio.stopVoice();this.say();if(this.state.phase==='headliner-prep')this.focus('wing');else if(this.state.phase==='headliner-ready')this.focus('stage');else if(this.state.phase==='minor-arrival')this.focus('yard');}}
  else this.audio.play('invalid');
  if(result.ok&&move!=='crew'&&move.kind==='advance'&&(prior==='minor-dispatch'||prior==='tour-dispatch')&&this.van){
   this.busy=true;this.render();await this.driveVehicle(this.van,false);if(!this.active)return;
  }
  await this.refresh();
 }
 private async refresh(){this.busy=true;this.render();try{await this.sync();}catch(e){console.error('Tour preview scene sync failed',e);this.message='Could not render that kit. Your saved manifest is unchanged.';}finally{this.busy=false;if(this.active){this.render();this.dirty=true;}}}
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
  const start=performance.now(),duration=Math.min(4200,Math.max(350,n*18));
  await new Promise<void>(resolve=>{const tick=()=>{if(!this.active){resolve();return;}const fraction=Math.min(1,(performance.now()-start)/duration);this.models.setInstalled(item.key,building?Math.ceil(n*fraction):Math.floor(n*(1-fraction)));this.dirty=true;if(fraction===1)resolve();else requestAnimationFrame(tick);};tick();});
 }
 private async sync(){
  if(!this.active)return;
  const rig=RIG_ITEMS.filter((_,i)=>this.state.rig[i]===1);
  const desired=[...rig,...this.performancePieces()];
  const old=this.currentItems;
  const next=new Map(desired.map(i=>[i.key,i]));
  for(const key of [...old.keys()].reverse())if(!next.has(key)){const item=old.get(key)!;if(this.ready&&key<=4)await this.reveal(item,false);this.models.remove(key);if(!this.active)return;}
  const updates=desired.filter(i=>JSON.stringify(old.get(i.key))!==JSON.stringify(i));
  this.currentItems=next;
  // Actual stage/PA set meshes; grouped visual work only, no independent invented stock.
  const rigUpdates=updates.filter(i=>i.key<=4),otherUpdates=updates.filter(i=>i.key>4);
  for(const item of rigUpdates){await this.models.build(item,this.ready?0:Infinity);if(!this.active)return;if(this.ready)await this.reveal(item,true);}
  for(let i=0;i<otherUpdates.length;i+=5){await Promise.all(otherUpdates.slice(i,i+5).map(item=>this.models.build(item)));if(!this.active)return;}
  await this.syncVehicle();if(!this.active)return;
  const live=this.state.phase==='minor-live'||this.state.phase==='headliner-live';
  if(live!==this.live){this.live=live;this.options.onShow(live);if(live){this.focus('wide');this.control.target.copy(v(0,2,-8));this.camera.position.copy(v(21,19,28));this.control.update();this.dirty=true;this.models.show({...this.venueDraft,items:desired,running:true});}else this.models.stopShow();}
  this.dirty=true;
 }
 private async driveVehicle(rig:VehicleRig,arriving:boolean){
  if(this.reduced||!this.active){rig.root.position.z=arriving?YARD_Z:YARD_EXIT_Z;rig.root.visible=arriving;rig.setDoorOpenness(arriving?1:0,true);return;}
  this.focus('yard');this.vehicleMoving=true;rig.root.visible=true;rig.setDoorOpenness(0,arriving);
  const started=performance.now(),doorDelay=arriving?0:900,travel=1600;
  rig.root.position.z=arriving?YARD_EXIT_Z:YARD_Z;
  await new Promise<void>(resolve=>{const tick=()=>{
   if(!this.active||rig!==this.van){resolve();return;}
   const f=Math.max(0,Math.min(1,(performance.now()-started-doorDelay)/travel)),e=f*f*(3-2*f);
   rig.root.position.z=arriving?YARD_EXIT_Z-(YARD_EXIT_Z-YARD_Z)*e:YARD_Z+(YARD_EXIT_Z-YARD_Z)*e;rig.setWheelSpin(f>0&&f<1?(arriving?-8:8):0);this.dirty=true;
   if(f>=1){resolve();return;}requestAnimationFrame(tick);
  };tick();});
  this.vehicleMoving=false;if(this.active&&rig===this.van){rig.root.visible=arriving;if(arriving)rig.setDoorOpenness(1);this.dirty=true;}
 }
 private async syncVehicle(){
  const a=activeAct(this.state),id=a.headline?'artic44':a.vehicle;
  const fresh=this.vanId!==a.id||!this.van;
  if(fresh){
   if(this.van){this.van.root.removeFromParent();this.van.dispose();}
   this.packed.clear();const def=vehicleDef(id);
   const rig=new VehicleRig(def,{primary:a.headline?'#263b6c':'#dedee6',stripe:a.headline?'#f9d36b':'#53658b'});this.van=rig;this.vanId=a.id;
   rig.root.scale.setScalar(.62);rig.root.position.set(YARD_X,-GROUND_Y*.62,YARD_Z);rig.root.rotation.y=Math.PI;
   rig.setDoorOpenness(1,true);rig.setCameraSide(1);this.world.add(rig.root);void rig.loadFleetModel().then(()=>{if(this.active)this.dirty=true;}).catch(()=>{});
   for(const row of packingPlan(a.id)){
    const c=this.state.cases.find(x=>x.id===row.caseId)!;const p=row.placement,d=pieceDims(EQUIPMENT_BY_ID[c.typeId],p.up,p.yaw);
    const g=instantiateEquipment(c.typeId,true);g.position.set(p.pos[0]+d[0]/2,p.pos[1]+d[1]/2,p.pos[2]+d[2]/2);g.quaternion.set(...orientationQuaternion(p.up,p.yaw));rig.root.add(g);this.packed.set(c.id,g);
   }
  }
  for(const [id,g] of this.packed){const c=this.state.cases.find(x=>x.id===id);g.visible=c?.place==='vehicle'||c?.place==='returned';}
  const dispatched=this.state.sentArtists.includes(a.id)||this.state.tourSent;
  if(this.van){this.van.setDoorOpenness(dispatched?0:1);this.van.root.visible=!dispatched;this.van.setWheelSpin(0);if(fresh&&this.ready&&!dispatched&&this.state.phase==='minor-arrival')await this.driveVehicle(this.van,true);}
 }
 private render(){
  const s=this.state,a=activeAct(s);this.root.dataset.phase=s.phase;this.root.dataset.ready=String(this.ready);this.root.dataset.act=a.id;
  this.get('venue').textContent=VENUES[s.venue%VENUES.length]+' · show '+(s.venue+1);
  this.get('phase').textContent=phaseLabel(s);this.get('title').textContent=s.phase.startsWith('minor-')?a.name:s.phase.startsWith('headliner-')?'Headliner':s.phase==='complete'?'Truck sent. Lovely jubbly!':'Festival production';
  const manifest=counts(s,a.id),rigTotal=Object.values(rigManifest()).reduce((x,y)=>x+y,0);
  this.get('note').textContent=s.phase==='complete'?'Every artist’s cases and all planned production are accounted for. Continue to the next venue.':'Select a marked case or rig group, then move it in the scene. Crew assistance is optional.';
  this.get('timetable').innerHTML=[...MINOR_ACTS,HEADLINER].map(act=>'<span class="'+(s.completedActs.includes(act.id)?'done':act.id===a.id?'current':'')+'">'+esc(act.headline?'HEADLINER':act.name)+'</span>').join('');
  this.get('counts').innerHTML='<div><small>VEHICLE</small><strong>'+manifest.vehicle+'</strong></div><div><small>PREPARED</small><strong>'+manifest.protected+'</strong></div><div><small>ON STAGE</small><strong>'+manifest.stage+'</strong></div><div><small>RETURNED</small><strong>'+manifest.returned+'/'+manifest.total+'</strong></div>';
  const delta=shiftForecast(s);this.get('forecast').textContent='VIRTUAL SHIFT FORECAST · '+(delta===0?'ON TIME':Math.abs(delta)+' MIN '+(delta<0?'AHEAD':'BEHIND'));
  this.get('message').textContent=this.message;
  const moves=availableMoves(s);
  this.get('choices').innerHTML=moves.map(m=>{
   const c=s.cases.find(c=>c.id===m.id),item=RIG_ITEMS.find(i=>String(i.key)===m.id);
   const name=c?label(c.typeId):item?item.assetId.replace('set-','').replace(/-/g,' '):'Kit';
   const image=c?thumb(c.typeId):'';
   return '<button type="button" data-tour-action="select" data-id="'+esc(m.id??'')+'" aria-pressed="'+String(this.selected?.id===m.id)+'" '+(!this.ready||this.busy?'disabled':'')+'>'+(image?'<img src="'+esc(image)+'" alt="">':'<span class="tour-kit-icon">▦</span>')+'<span>'+esc(name)+'</span></button>';
  }).join('');
  this.button('crew').disabled=!this.ready||this.busy||!moves.length;
  this.button('manual').disabled=!this.ready||this.busy||!this.selected;
  this.button('advance').disabled=!this.ready||this.busy||!canAdvance(s);
  this.button('advance').textContent=advanceLabel(s);
  this.get('manifest').innerHTML='<p>'+manifest.returned+' of '+manifest.total+' cases returned to '+esc(a.name)+' vehicle.</p><p>Touring production: '+rigTotal+' registered component placements in four build sets. '+s.rig.filter(n=>n===2).length+' groups returned.</p><p>Departed artists: '+s.sentArtists.length+'/'+MINOR_ACTS.length+'</p>';
  this.marker.visible=Boolean(this.selected);const target=this.state.phase.endsWith('pack')?v(YARD_X,0,YARD_Z):this.state.phase==='headliner-prep'?v(-16,.1,-20):v(0,MAIN.deck+.1,-13);
  if(this.selected?.kind==='rig')target.copy(v(0,.04,-16));
  this.marker.position.copy(target);this.get('target').hidden=!this.selected;
  this.dirty=true;
 }
 private loop(){
  if(!this.active)return;const now=performance.now();if(document.hidden||now-this.previousTime<45){this.raf=requestAnimationFrame(()=>this.loop());return;}const dt=Math.min(.05,(now-this.previousTime)/1000);this.previousTime=now;
  this.control.update();const night=['headliner-live','headliner-pack','rig-strike','tour-dispatch','complete'].includes(this.state.phase);if(this.ready&&this.terrain.tick(this.world,dt,now/1000,night))this.dirty=true;if(this.live&&this.models.tick(now/1000))this.dirty=true;if(this.van){this.van.setCameraSide(this.camera.position.x-YARD_X);this.van.update(dt);}
  if(this.selected){const projected=this.marker.position.clone().project(this.camera),target=this.get('target');const x=(projected.x+1)*this.view.clientWidth/2,y=(1-projected.y)*this.view.clientHeight/2;target.style.left=Math.max(44,Math.min(this.view.clientWidth-44,x))+'px';target.style.top=Math.max(55,Math.min(this.view.clientHeight-70,y))+'px';}
  if(this.dirty||this.vehicleMoving){this.renderer.render(this.world,this.camera);this.dirty=false;}this.raf=requestAnimationFrame(()=>this.loop());
 }
 update(_dt:number){/* own renderer loop, compatible with app overlay */}
 getDebugState(){return {state:this.state,ready:this.ready,visibleItems:this.currentItems.size,selected:this.selected,vehicle:this.vanId,packed:[...this.packed.values()].filter(g=>g.visible).length};}
 destroy(){this.active=false;++this.jimGeneration;this.jimScene?.finish();this.jimScene=null;clearTimeout(this.voiceTimer);cancelAnimationFrame(this.raf);saveTour(this.state);this.ac.abort();this.observer?.disconnect();this.control?.dispose();this.models.dispose();this.terrain?.dispose();this.van?.dispose();this.marker.geometry.dispose();(this.marker.material as T.Material).dispose();this.audio.stopVoice();this.options.onShow(false);this.renderer?.dispose();this.renderer?.forceContextLoss();document.body.classList.remove('has-vt-job');this.root.remove();}
}

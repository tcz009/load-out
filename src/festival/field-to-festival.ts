import {siteLit} from '../render/day-look/site-lit';
import {afterSceneShell} from '../render/scene-performance';
import {stickAxes,smoothDrive,neutralDrive,type DriveAxes} from '../telehandler/drive-input';
import {fieldDeliveryBehind,fieldDeliveryDrive,fieldDeliveryDistance,FIELD_DELIVERY_RADIUS} from './field-delivery';
import {fieldFleetRequired,fieldFleetPrefetch,type FieldFleetUnit} from './field-fleet-plan';
import {captureFieldShowCard} from './field-show-card';
import {fieldVehicleFinish,fieldVehicleContact} from './field-material-finish';
import './field-to-festival.css';
import * as T from 'three';
import {keepPicture} from '../render/keep-picture';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { AudioEngine } from '../game/audio';
import {kitFamilyOf} from '../ui/audio-mapping';
import {JobSound,MachineSound,SpeedReader} from '../game/job-sound';
import { loadFleetGlb, type FleetGlb } from '../render/fleet-glb';
import { FIELD_LAYOUT, headlineHeroShot, SITE_CAMERA, SITE_FOCUS, DELIVERY_START, DELIVERY_TARGET, MAIN, LOUNGE, FIELD_HARDWARE_STEP,STAGE_HARDWARE_TIN,MEDICAL_FIELD_CHECKPOINT,TOURING_FIELD_CHECKPOINT,SECURITY_FIELD_CHECKPOINT,FAIR_FIELD_CHECKPOINT,type FieldTaskLayout } from './festival-layout';
import { FestivalVisuals } from './festival-visuals';
import type {FieldLife} from './field-life';
import {fieldInitialThrough,FIELD_MODEL_COUNT} from './festival-load-plan';
import {fieldGuidedBatch,readFieldRun,saveFieldRun,recordFieldResult,readFieldResults,type FieldMode,type FieldRun} from './festival-progress';
import {KIT_COMPONENT_THUMBNAILS} from '../truss/kit-bench';

export interface FieldToFestivalOptions { onExit: () => void; mode?:FieldMode; onNext?:()=>void; }
type Group = { id: string; label: string; count: number; icon: string; note: string };
const GROUPS: Group[] = [
  { id: 'plan', label: 'Site plan', count: 1, icon: '▦', note: 'Mark the field boundary and load-in lane.' },
  { id: 'ground', label: 'Trackway & flooring', count: 3, icon: '▬', note: 'Lay the heavy trackway and pedestrian crossing.' },
  { id: 'perimeter', label: 'SteelShield perimeter', count: 3, icon: '▥', note: 'Build the tall solid panel runs, with distinct pedestrian and service gates plus the scenic security point.' },
  { id: 'unload', label: 'Telehandler delivery', count: 1, icon: '↗', note: 'Carry the heavy scaffold stillage to the build zone.' },
  { id: 'stage', label: 'Headline stage', count: 5, icon: '△', note: 'Jacks, towers, roof and main PA for the headline stage.' },
  { id: 'lounge', label: 'Seated lounge', count: 4, icon: '▤', note: 'Build the smaller stage and its seated banks.' },
  { id: 'production', label: 'LED, lights & PA', count: 4, icon: '✦', note: 'Fit the screen, side wings, flown arrays and lights.' },
  { id: 'backline', label: 'Band backline', count: 4, icon: '♬', note: 'Place the drumkit, amps, keys and front mics.' },
  { id: 'festoon', label: 'Festoon', count: 3, icon: '✺', note: 'Weighted bases, poles and the festoon runs.' },
  { id: 'marquees', label: 'Camping & marquees', count: 3, icon: '⌂', note: 'Camping tents, the big top, pagodas and the scenic funfair.' },
  { id: 'welfare', label: 'Crew & welfare', count: 4, icon: '＋', note: 'Cabins, accessible welfare, showers and the medical point.' },
  { id: 'food', label: 'Food & bars', count: 3, icon: '◒', note: 'Food stalls, burger van and the festival bar.' },
  { id: 'power', label: 'Power feeds', count: 2, icon: 'ϟ', note: 'Place the generator, distributor units, visible cable routes and ramps before enabling the two stages.' },
  { id: 'mojo', label: 'Front-of-stage barriers', count: 4, icon: '▣', note: 'Four runs of individual native-size pit modules, with gate sections and capped ends. Keep the pit visibly clear.' },
  { id: 'show', label: 'Power up & show', count: 1, icon: '★', note: 'Enable both stages and run the night show.' },
];
type Task = { group: Group; index: number; layout: FieldTaskLayout };
const TASKS: Task[] = GROUPS.flatMap((group) => Array.from({ length: group.count }, (_, i) => ({ group, index: i + 1, layout: FIELD_LAYOUT[group.id][i] })));
const MAX = TASKS.length;
/** Forward pace of the delivery drive in field-delivery, metres a second. */
const FIELD_TOP_SPEED = 3.6;
export class FieldToFestivalJob {
  readonly root:HTMLElement;
  private readonly ac=new AbortController();private readonly viewEl:HTMLElement;
  private readonly scene=new T.Scene();private readonly camera=new T.PerspectiveCamera(46,16/10,.1,260);
  private readonly world=new T.Group();private readonly visuals=new FestivalVisuals();
  private disposed=false;private renderer?:T.WebGLRenderer;private controls?:OrbitControls;private observer?:ResizeObserver;
  private marker?:T.Mesh;private targetButton?:HTMLButtonElement;private hardwareTarget?:HTMLButtonElement;private hardwareChecked=false;private tele?:FleetGlb;private truck?:FleetGlb;private truckCargo:T.Group[]=[];private carry?:T.Group;
  private mode:FieldMode='manual';private manualSteps=0;private crewSteps=0;private untrackedSteps=0;private assistUntil:number|null=null;private assistLabel='';private assistGroup:string|null=null;private step=0;private finished=false;private holding:Task|null=null;private last=0;private raf=0;private ready=false;private loadError='';private busyUntil=0;
  private kitTarget=0;private kitLoading=false;private kitError=false;private fleetLoading=new Set<FieldFleetUnit>();private fleetErrors=new Set<FieldFleetUnit>();
  private voiceTimer=0;private said=new Set<string>();private dirty=true;private machineView:'free'|'forks'|'manual'|'none'='none';private finaleAt=0;private finaleShot=0;
  private drivePointer:number|null=null;private driveAxes:DriveAxes={...neutralDrive};private driveSmooth:DriveAxes={...neutralDrive};private driveHeld=new Map<number|string,string>();private drivePrecision=false;private wheelAngle=0;
  private lastControlKey='';private completedAt?:number;private completedMode?:FieldMode;private showCardReady=false;private showCardBusy=false;private showCardMessage='';
  private sound:JobSound;private engine:MachineSound;private speed=new SpeedReader();private heardAt=new T.Vector3();
  private life?:FieldLife;private lifeAsked=false;private lifeSaid=0;private lifeRun=0;private lifeArt=-1;
  private cameraMove?:{start:number;from:T.Vector3;to:T.Vector3;focusFrom:T.Vector3;focusTo:T.Vector3};
  constructor(private readonly host:HTMLElement,private readonly audio:AudioEngine,private readonly options:FieldToFestivalOptions){
    this.sound=new JobSound(audio);this.engine=new MachineSound(audio);
    this.root=document.createElement('section');this.root.className='f2f-job';this.root.setAttribute('data-testid','field-to-festival');
    this.root.innerHTML=`<header class="f2f-head"><div><small>LOAD OUT / FIELD TO FESTIVAL</small><h2>One field. One show.</h2></div><button type="button" data-f2f="exit">Back to Home</button></header>
      <main class="f2f-body"><div class="f2f-view" data-testid="field-to-festival-view" aria-label="3D festival site build"><div class="f2f-drive" data-testid="f2f-drive" hidden><div class="f2f-drive-info"><strong>Service road delivery</strong><span data-f2f-distance>Distance to landing</span><span data-f2f-motion>● STOPPED</span><button type="button" data-f2f="precision" aria-pressed="false">Precision</button></div><div class="f2f-stick" data-f2f-stick role="group" aria-label="Proportional telehandler joystick: drag up or down to drive and left or right to steer"><span class="f2f-stick-n">▲ FWD</span><span class="f2f-stick-s">▼ REV</span><span class="f2f-stick-w">L</span><span class="f2f-stick-e">R</span><i data-f2f-knob></i></div><div class="f2f-pad" aria-label="Hold direction buttons"><button type="button" data-f2f="drive" data-dir="up" aria-label="Hold forward">▲</button><div><button type="button" data-f2f="drive" data-dir="left" aria-label="Hold steer left">◀</button><button type="button" data-f2f="drive" data-dir="down" aria-label="Hold reverse">▼</button><button type="button" data-f2f="drive" data-dir="right" aria-label="Hold steer right">▶</button></div></div></div></div>
      <aside class="f2f-panel"><div class="f2f-mode" role="group" aria-label="Build style"><button data-f2f="guided" type="button" aria-pressed="false">Guided crew</button><button data-f2f="manual" type="button" aria-pressed="true">Full manual</button></div><small data-testid="f2f-group"></small><h3 data-testid="f2f-task"></h3><p data-testid="f2f-note"></p><div class="f2f-bar"><i data-testid="f2f-progress"></i></div><div class="f2f-count" data-testid="f2f-count"></div><div class="f2f-parts" data-testid="f2f-parts"></div><section class="f2f-result" data-testid="f2f-result" hidden></section><button type="button" class="f2f-security" data-f2f="medical" data-testid="f2f-medical" hidden></button><button type="button" class="f2f-security" data-f2f="power-view" data-testid="f2f-power" hidden></button><button type="button" class="f2f-security" data-f2f="cable-view" data-testid="f2f-cable-inspect" hidden>Cable ramps at the walkway · inspect</button><button type="button" class="f2f-security" data-f2f="security" data-testid="f2f-security" hidden></button><button type="button" class="f2f-security" data-f2f="entrance" data-testid="f2f-entrance" hidden></button><button type="button" class="f2f-security" data-f2f="fairground" data-testid="f2f-fairground" hidden></button><button type="button" class="f2f-security" data-f2f="touring" data-testid="f2f-touring" hidden></button><button type="button" class="f2f-security" data-f2f="loading-bay" data-testid="f2f-loading-bay" hidden>Equipment loading bay · inspect</button><button type="button" class="f2f-security" data-f2f="vip" data-testid="f2f-vip" hidden>VIP arrivals · watch</button><button type="button" class="f2f-security" data-f2f="food-village" data-testid="f2f-food-village" hidden>Food village and cleaners · watch</button><button type="button" class="f2f-hardware" data-f2f="hardware" data-testid="f2f-hardware" hidden><img src="${KIT_COMPONENT_THUMBNAILS['stage-hardware-tin']}" alt=""><span></span></button>
      <div class="f2f-cameras"><button type="button" data-f2f="site">Site view</button><button type="button" data-f2f="stage">Main stage</button><button type="button" data-f2f="lounge">Lounge</button><button type="button" data-f2f="task">Current task</button></div><div class="f2f-machine-camera" data-testid="f2f-machine-camera" hidden><button type="button" data-f2f="free">Chase view</button><button type="button" data-f2f="forks">Fork view</button><button type="button" data-f2f="zoom-in" aria-label="Zoom camera in">＋</button><button type="button" data-f2f="zoom-out" aria-label="Zoom camera out">−</button></div>
      <p class="f2f-comms" data-testid="f2f-gaffer" aria-live="polite"></p><button class="f2f-next" type="button" data-f2f="next" data-testid="f2f-next">Pick up next kit</button>
      <button class="f2f-assist" type="button" data-f2f="assist" data-testid="f2f-assist" hidden>Build this department with crew</button><button class="f2f-place" type="button" data-f2f="place" data-testid="f2f-place-control" hidden>Place held kit</button><p class="f2f-kit-status" data-testid="f2f-kit-status" role="status" hidden></p><button class="f2f-next" type="button" data-f2f="retry-kit" data-testid="f2f-retry-kit" hidden>Retry loading next kit</button><div class="f2f-row"><p class="f2f-hint">Drag to look round, pinch or wheel to zoom. Saved as you go.</p><button type="button" data-f2f="restart">Restart</button></div><details><summary>Site brief</summary><p>Game-scale build only. Not real structural, rigging, sanitation or electrical guidance. Keep the pit between the front-of-stage barrier line and main stage clear; the crowd stays outside the barriers.</p></details></aside></main>`;
    this.viewEl=this.root.querySelector('.f2f-view')!;const drive=this.root.querySelector('[data-testid="f2f-drive"]');const machineControls=this.root.querySelector('[data-testid="f2f-machine-camera"]');if(drive&&machineControls)machineControls.after(drive);const panel=this.root.querySelector('.f2f-panel')!;const bar=panel.querySelector('.f2f-parts')!;const nextButton=panel.querySelector('.f2f-next')!;const placeControl=panel.querySelector('.f2f-place')!;const assist=panel.querySelector('.f2f-assist')!;bar.after(assist,nextButton,placeControl);if(drive&&machineControls)placeControl.after(drive,machineControls);const hw=panel.querySelector('.f2f-hardware')!;const receipt=panel.querySelector('.f2f-result')!;placeControl.after(hw,receipt);const inspections=document.createElement('div');inspections.className='f2f-inspections';inspections.setAttribute('aria-label','Inspect installed kit');for(const action of ['vip','food-village','medical','power-view','cable-view','security','entrance','fairground','touring','loading-bay']){const b=panel.querySelector('[data-f2f="'+action+'"]');if(b)inspections.append(b);}receipt.after(inspections);const comms=panel.querySelector('.f2f-comms')!;panel.querySelector('[data-testid=f2f-note]')?.after(comms);host.append(this.root);document.body.classList.add('has-f2f-job');
    const saved=readFieldRun(undefined,options.mode);this.step=saved.step;this.hardwareChecked=saved.hardwareChecked;this.mode=saved.mode;this.manualSteps=saved.manualSteps;this.crewSteps=saved.crewSteps;this.untrackedSteps=saved.untrackedSteps;this.completedAt=saved.completedAt;this.completedMode=saved.completedMode;this.finished=this.step===MAX;this.placeBed();this.store();
    this.root.addEventListener('click',ev=>{
      const b=(ev.target as Element).closest<HTMLElement>('[data-f2f]');if(!b)return;
      switch(b.dataset.f2f){
        case 'drive': if((ev as MouseEvent).detail===0)this.nudgeDelivery(b.dataset.dir??''); break;
        case 'precision':this.drivePrecision=!this.drivePrecision;b.setAttribute('aria-pressed',String(this.drivePrecision));this.updateDeliveryHud();break;
        case 'exit': options.onExit();break;
        case 'guided':case 'manual':this.setMode(b.dataset.f2f);break;
        case 'show-card':void this.saveShowCard();break;
        case 'continue':if(this.finished)options.onNext?.();break;
        case 'restart':this.restart();break;case 'hardware':this.checkHardware(true);break;
        case 'place':this.placeHeld();break;
        case 'site':case 'stage':case 'lounge':case 'task':case 'security':case 'entrance':case 'fairground':case 'touring':case 'loading-bay':case 'medical':case 'power-view':case 'cable-view':case 'vip':case 'food-village':this.finaleAt=0;this.selectView(b.dataset.f2f);break;case 'free':this.machineCamera('free');break;case 'forks':this.machineCamera('forks');break;case 'zoom-in':this.zoomMachine(.78);break;case 'zoom-out':this.zoomMachine(1.28);break;
        case 'retry-kit':this.kitError=false;this.fleetErrors.clear();this.requestUpcomingKit();break;case 'next':this.pickup();break;case 'assist':this.startAssist();break;
      }
    },{signal:this.ac.signal});
    this.root.addEventListener('keydown',ev=>{if(ev.key==='Escape')options.onExit();},{signal:this.ac.signal});this.bindDeliveryControls();
    this.render();void afterSceneShell().then(()=>{if(this.root.isConnected)void this.init();});this.raf=requestAnimationFrame(this.tick);
    if(this.finished)this.completeVoice();
    else if(this.step===0){const seconds=this.gaffer('gaffer.festival.briefing');if(seconds>0)this.afterVoice('gaffer.festival.plan',seconds,()=>this.step===0&&!this.finished);}
    else this.gaffer('gaffer.festival.resume');
  }
  private async init(){
    try{
      this.renderer=new T.WebGLRenderer({antialias:!matchMedia('(max-width:760px)').matches,powerPreference:'high-performance'});siteLit(this.renderer,'outdoors',{throws:true,hour:()=>this.visuals?.dusk??0});keepPicture(this.renderer);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;
      this.renderer.shadowMap.enabled=!matchMedia('(max-width:760px)').matches;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.shadowMap.autoUpdate=false;this.renderer.shadowMap.needsUpdate=true;
      this.viewEl.append(this.renderer.domElement);this.renderer.domElement.setAttribute('aria-label','Field to Festival 3D scene');this.renderer.domElement.setAttribute('data-testid','field-to-festival-canvas');
      this.scene.add(this.world);this.camera.position.set(...SITE_CAMERA);this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.target.set(...SITE_FOCUS);this.controls.enableDamping=true;this.controls.maxPolarAngle=Math.PI*.47;this.controls.minDistance=7;this.controls.maxDistance=240;this.controls.update();this.controls.addEventListener('start',()=>{this.cameraMove=undefined;this.finaleAt=0;if(this.machineView==='forks'||this.machineView==='free')this.machineView='manual';this.dirty=true;});this.controls.addEventListener('change',()=>{this.dirty=true;});
      this.marker=new T.Mesh(new T.RingGeometry(.72,1,40),new T.MeshBasicMaterial({color:'#ffe16a',transparent:true,opacity:.95,side:T.DoubleSide,depthTest:true}));this.marker.rotation.x=-Math.PI/2;this.marker.renderOrder=4;this.marker.visible=false;this.world.add(this.marker);
      this.targetButton=document.createElement('button');this.targetButton.type='button';this.targetButton.className='f2f-target';this.targetButton.dataset.f2f='place';this.targetButton.dataset.testid='f2f-target';this.targetButton.textContent='PLACE HERE';this.targetButton.setAttribute('aria-label','Place the held kit at the highlighted 3D target');this.targetButton.hidden=true;this.viewEl.append(this.targetButton);
      this.hardwareTarget=document.createElement('button');this.hardwareTarget.type='button';this.hardwareTarget.className='f2f-target f2f-hardware-target';this.hardwareTarget.dataset.f2f='hardware';this.hardwareTarget.dataset.testid='f2f-hardware-target';this.hardwareTarget.textContent='CHECK TIN';this.hardwareTarget.setAttribute('aria-label','Check the stage hardware ammo tin');this.hardwareTarget.hidden=true;this.viewEl.append(this.hardwareTarget);
      this.resize();this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.viewEl);
      await this.visuals.init(this.scene,this.renderer,fieldInitialThrough(this.step),()=>!this.disposed&&this.root.isConnected);
      if(!this.root.isConnected){this.visuals.dispose();return;}
      this.visuals.setCheckpoint(this.step,true);
      // Vehicle art is intentionally not part of the initial site-plan gate.
      // Later checkpoints cannot proceed until their own actual vehicle arrives.
      this.renderer.shadowMap.needsUpdate=true;this.ready=true;this.root.dataset.visualKitReady='true';this.root.dataset.initialTemplateCount=String(this.visuals.templateCount);this.render();
      if(this.finished)this.selectView('stage',true);else this.selectView('task',true);
      this.last=performance.now()/1000;
      // Let the initial real scene paint before looking further along the job.
      void afterSceneShell().then(()=>{if(!this.disposed&&this.root.isConnected)this.requestUpcomingKit();});
    }catch(e){if(this.disposed||!this.root.isConnected)return;console.error('Unable to load the festival scene',e);this.loadError='Unable to load 3D kit. Exit and reopen to retry.';this.render();}
  }
  private hasFleet(unit:FieldFleetUnit){return unit==='tele'?!!this.tele:!!this.truck;}
  private requiredKitReady(){return this.ready&&this.visuals.hasThrough(Math.min(MAX,this.step+1))&&fieldFleetRequired(this.step).every(unit=>this.hasFleet(unit));}
  private fleetErrorNeeded(){return fieldFleetRequired(this.step).some(unit=>this.fleetErrors.has(unit));}
  private requestUpcomingFleet(){
    for(const unit of fieldFleetPrefetch(this.step)){if(this.hasFleet(unit)||this.fleetLoading.has(unit)||this.fleetErrors.has(unit))continue;this.fleetLoading.add(unit);
      void (async()=>{try{if(unit==='truck')await this.prepareTruck();else await this.prepareTele();}catch{if(!this.disposed&&this.root.isConnected)this.fleetErrors.add(unit);}finally{this.fleetLoading.delete(unit);if(!this.disposed&&this.root.isConnected)this.render(false);}})();
    }
  }
  private async prepareTele(){const tele=await loadFleetGlb('T9');if(this.disposed||!this.root.isConnected){tele.dispose();return;}this.tele=tele;fieldVehicleFinish(tele.root);fieldVehicleContact(tele.root,3.1,5.7);tele.root.position.set(...DELIVERY_START);tele.root.rotation.y=Math.PI;tele.root.visible=this.step===7;this.world.add(tele.root);if(tele.root.visible)this.dirty=true;}
  private requestUpcomingKit(){
    if(!this.ready||this.disposed||!this.root.isConnected)return;
    this.requestUpcomingFleet();
    this.kitTarget=Math.max(this.kitTarget,Math.min(MAX,this.step+4));
    if(this.kitLoading||this.kitError||this.visuals.hasThrough(this.kitTarget)){this.render(false);return;}
    this.kitLoading=true;
    const active=()=>!this.disposed&&this.root.isConnected;
    void (async()=>{
      try{
        while(active()&&!this.visuals.hasThrough(this.kitTarget)){
          // First unblock the next required placement, then read ahead. New
          // requests only increase the horizon; never create another loader.
          const through=this.visuals.hasThrough(Math.min(MAX,this.step+1))?this.kitTarget:Math.min(MAX,this.step+1);
          // Preloaded future meshes are invisible. Update the controls without
          // redrawing the entire completed festival after every delivery batch.
          await this.visuals.ensureThrough(through,active,()=>this.render(false));
        }
      }catch{
        if(active())this.kitError=true;
      }finally{
        this.kitLoading=false;if(active())this.render(false);
      }
    })();
    this.render(false);
  }
  private resize(){if(!this.renderer)return;const w=Math.max(1,this.viewEl.clientWidth),h=Math.max(1,this.viewEl.clientHeight);this.renderer.setPixelRatio(Math.min(devicePixelRatio,1));this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.dirty=true;}
  private selectView(mode:'task'|'site'|'stage'|'lounge'|'security'|'entrance'|'fairground'|'touring'|'loading-bay'|'medical'|'power-view'|'cable-view'|'vip'|'food-village',instant=false){
    if(!this.controls)return;if(mode==='task'&&this.holding?.group.id==='unload'){this.machineCamera('free');return;}this.machineView='none';this.controls.minDistance=3;const task=this.current()?.layout,group=this.current()?.group.id;
    let position=mode==='stage'?(this.finished?[MAIN.x+4.8,9.1,MAIN.z+32] as const:[MAIN.x+15,13,MAIN.z+25] as const):mode==='lounge'?(this.finished?[LOUNGE.x+3.6,6.2,LOUNGE.z+16] as const:[LOUNGE.x+10,9,LOUNGE.z+18] as const):mode==='task'&&task?task.camera:SITE_CAMERA;
    let focus=mode==='stage'?(this.finished?[MAIN.x,5.3,MAIN.z+3.2] as const:[MAIN.x,4,MAIN.z+2] as const):mode==='lounge'?(this.finished?[LOUNGE.x,2.7,LOUNGE.z+2.8] as const:[LOUNGE.x,2.7,LOUNGE.z+2] as const):mode==='task'&&task?task.focus:SITE_FOCUS;
    // The site button remains the full overview. Groundworks and perimeter
    // tasks get an actionable close shot of their target rather than an empty aerial.
    if(mode==='entrance'){position=[2,9.5,35.25];focus=[-7,1,32.4];}
    else if(mode==='fairground'){position=[-12,19,8];focus=[-35.5,5,-15];}
    else if(mode==='touring'){position=[5,12,-1.5];focus=[-7,1.5,-20];}
    else if(mode==='loading-bay'){position=[27,14,-43];focus=[16,.3,-32.7];}
    else if(mode==='medical'){position=[-3.5,9.8,37.5];focus=[-15,1.4,27.2];}
    else if(mode==='power-view'){position=[-2.5,8.5,-34.5];focus=[-7,.65,-29.8];}
    else if(mode==='cable-view'){position=[-2.2,4.5,14.4];focus=[-7,.35,8.9];}
    else if(mode==='vip'){position=[22.5,6.4,-9.5];focus=[34.4,.6,-1.6];}
    else if(mode==='food-village'){position=[20.4,5.6,10];focus=[24.8,.2,20];}
    else if(mode==='security'){position=[-2.5,8,35.4];focus=[-10.7,1.15,32.7];}
    else if(mode==='task'&&this.step===FIELD_HARDWARE_STEP&&!this.hardwareChecked&&!this.holding){
      const [x,,z]=STAGE_HARDWARE_TIN;focus=[x,.22,z];position=[x+1.2,1.25,z+1.48];this.controls.minDistance=1.7;
    }else if(mode==='task'&&group==='power'){
      // From behind the stage: from the front the big screen and a roof leg stand in the way.
      position=[-2.5,8.5,-34.5];focus=[-7,.65,-29.8];
    }else if(mode==='task'&&task&&['ground','perimeter','backline','mojo'].includes(group??'')){
      const [x,y,z]=task.target;focus=[x,Math.max(y,.7),z];
      const d=group==='ground'||group==='perimeter'?16:group==='mojo'?7.5:group==='backline'?8:11;
      position=[x+d*.72,Math.max(y,.7)+d*.55,z+d];
    }
    const hero=mode==='stage'&&this.finished;if(hero){const shot=headlineHeroShot(this.camera.aspect);position=shot.position;focus=shot.focus;}
    const dest=new T.Vector3(...position),f=new T.Vector3(...focus);
    if(!hero){if(mode==='site'||group==='plan'||group==='show')dest.sub(f).multiplyScalar(Math.max(1,1.08/Math.max(.63,this.camera.aspect))).add(f);
    else if(this.camera.aspect<1.1)dest.sub(f).multiplyScalar(1.1/Math.max(.73,this.camera.aspect)).add(f);}
    if(instant||matchMedia('(prefers-reduced-motion: reduce)').matches){this.camera.position.copy(dest);this.controls.target.copy(f);this.controls.update();this.cameraMove=undefined;}
    else this.cameraMove={start:performance.now(),from:this.camera.position.clone(),to:dest,focusFrom:this.controls.target.clone(),focusTo:f};
    this.dirty=true;
  }
  private machineCamera(mode:'free'|'forks',instant=false){
    if(!this.tele||!this.controls||this.holding?.group.id!=='unload')return;
    this.machineView=mode;this.controls.minDistance=mode==='forks'?2.5:3.0;
    const r=this.tele.root;r.updateMatrixWorld(true);const socket=this.tele.node('ForkSocket'),p=socket?socket.getWorldPosition(new T.Vector3()):r.position.clone().add(new T.Vector3(0,0,2).applyQuaternion(r.quaternion));
    const front=new T.Vector3(0,0,1).applyQuaternion(r.quaternion),side=new T.Vector3(1,0,0).applyQuaternion(r.quaternion);
    const f=mode==='forks'?p.clone().addScaledVector(front,.75).setY(.85):r.position.clone().addScaledVector(front,.45).setY(1.05);
    // Keep the chase/fork camera on the open-road side, away from the parked delivery lorry.
    const dest=mode==='forks'?p.clone().addScaledVector(front,-1.4).addScaledVector(side,-2.8).setY(3.7):r.position.clone().addScaledVector(front,-5.4).addScaledVector(side,-2.4).setY(5.1);
    if(instant||matchMedia('(prefers-reduced-motion: reduce)').matches){this.camera.position.copy(dest);this.controls.target.copy(f);this.controls.update();this.cameraMove=undefined;}else this.cameraMove={start:performance.now(),from:this.camera.position.clone(),to:dest,focusFrom:this.controls.target.clone(),focusTo:f};this.dirty=true;
  }
  private zoomMachine(factor:number){if(!this.controls)return;this.machineView='manual';this.cameraMove=undefined;const d=this.camera.position.clone().sub(this.controls.target);d.setLength(Math.max(2.4,Math.min(22,d.length()*factor)));this.camera.position.copy(this.controls.target).add(d);this.controls.update();this.dirty=true;}
  private loadedStillage(){
    const g=this.visuals.makeCarry('festival-stillage');if(!g)return;
    for(let y=0;y<3;y++)for(let z=0;z<3;z++){const rail=this.visuals.makeCarry('festival-ledger-2m');if(rail){rail.position.set(0,.38+y*.17,-.30+z*.30);g.add(rail);}}
    return g;
  }
  private async prepareTruck(){
    const truck=await loadFleetGlb('FB18');if(this.disposed||!this.root.isConnected){truck.dispose();return;}this.truck=truck;fieldVehicleFinish(truck.root);fieldVehicleContact(truck.root,3.4,8.5);
    this.truck.root.position.set(37.5,.09,21);this.truck.root.rotation.y=Math.PI;this.world.add(this.truck.root);
    for(let i=0;i<3;i++){const g=this.loadedStillage();if(g){g.rotation.y=Math.PI/2;g.position.set(0,1.19,-1.4-i*2.0);this.truck.root.add(g);this.truckCargo.push(g);}}
    this.updateTruck();if(this.truck.root.visible)this.dirty=true;
  }
  private placeBed(){this.audio.setAmbience(this.finished?'venue.festival':'venue.loading_bay',{fade:this.finished?2:.6,volume:.8});}
  private updateTruck(){if(this.truck){const here=this.step>=4&&this.step<13;if(here&&!this.truck.root.visible&&this.step===4)this.sound.hit('machine.air_brake',.7);this.truck.root.visible=here;}for(let i=0;i<this.truckCargo.length;i++)this.truckCargo[i].visible=i!==0||this.step<8&&this.holding?.group.id!=='unload';}
  private current(){return TASKS[this.step];}
  private cueFor(group:string){return group==='show'?'gaffer.festival.show':`gaffer.festival.${group}`;}
  private gaffer(event:string){if(this.said.has(event))return 0;try{const d=this.audio.requestVoice([event]);if(d){this.said.add(event);const el=this.root.querySelector<HTMLElement>('[data-testid="f2f-gaffer"]');if(el)el.textContent=d.caption;return d.seconds;}}catch{/* audio engine owns settings */}return 0;}
  private afterVoice(event:string,seconds:number,when:()=>boolean){clearTimeout(this.voiceTimer);this.voiceTimer=window.setTimeout(()=>{if(this.root.isConnected&&when())this.gaffer(event);},seconds*1000+200);}
  private completeVoice(attempt=0){
    if(!this.root.isConnected||!this.finished||this.said.has('gaffer.festival.complete'))return;
    if(this.gaffer('gaffer.festival.complete')>0)return;
    const state=this.audio.getVoiceState();if(state.mode==='off'||!state.voiceEnabled&&!state.subtitles||attempt>=40)return;
    clearTimeout(this.voiceTimer);this.voiceTimer=window.setTimeout(()=>this.completeVoice(attempt+1),350);
  }
  private run():FieldRun{return {step:this.step,hardwareChecked:this.hardwareChecked,mode:this.mode,manualSteps:this.manualSteps,crewSteps:this.crewSteps,untrackedSteps:this.untrackedSteps,...(this.completedAt?{completedAt:this.completedAt,completedMode:this.completedMode}:{})};}
  private store(){saveFieldRun(this.run());}
  private setMode(mode:FieldMode){
    if(this.holding||this.assistGroup||performance.now()<this.busyUntil||this.mode===mode)return;
    this.mode=mode;this.store();
    this.writtenBrief(mode==='guided'?'Lead the plan, drive the telehandler, commission the medical point and power/cable kit, lay the first pit run and power up. Your team handles routine batches.':'Full manual: pick up and place each build task, or request help for one department.');
    this.render();
  }
  private writtenBrief(text:string){const el=this.root.querySelector<HTMLElement>('[data-testid="f2f-gaffer"]');if(el)el.textContent='Crew brief · '+text;}
  private checkHardware(reframe=false){
    if(this.step!==FIELD_HARDWARE_STEP||this.hardwareChecked||!this.ready)return;
    this.hardwareChecked=true;this.store();this.writtenBrief('Hardware tin checked. Stage foundations ready.');this.audio.play('pickup');this.sound.hit('kit.butterfly_latch',.7);if(this.hardwareTarget)this.hardwareTarget.hidden=true;
    if(reframe)this.selectView('task');this.render();
  }
  private pickup(){
    if(this.finished||this.holding||this.assistGroup||!this.requiredKitReady()||performance.now()<this.busyUntil)return;
    const task=this.current();if(!task||this.mode==='guided'&&fieldGuidedBatch(this.step))return;if(this.step===FIELD_HARDWARE_STEP&&!this.hardwareChecked)this.checkHardware();this.holding=task;this.audio.play('pickup');this.selectView('task');if(this.targetButton){this.targetButton.textContent=this.mode==='guided'&&this.step===44?'POWER UP':this.mode==='guided'&&this.step===0?'MARK SITE':'PLACE HERE';this.targetButton.setAttribute('aria-label',this.mode==='guided'&&this.step===44?'Confirm show power-up':'Place the held kit at the highlighted 3D target');}
    if(this.marker){this.marker.position.set(...task.layout.target);this.marker.position.y+=.12;this.marker.visible=true;}
    if(task.group.id==='unload'&&this.tele){this.stopDelivery();this.drivePrecision=false;this.root.querySelector('[data-f2f=precision]')?.setAttribute('aria-pressed','false');this.tele.root.visible=true;const socket=this.tele.node('ForkSocket');if(socket){this.carry=this.loadedStillage();if(this.carry){this.carry.position.set(0,-.12,0);socket.add(this.carry);}}}
    if(task.group.id==='unload'&&this.tele){this.engine.stop(false);this.speed.reset();this.heardAt.copy(this.tele.root.position);this.engine.start();this.sound.hit('machine.forks_in',.7);}
    this.root.dataset.holding=task.group.id;this.updateTruck();this.render();if(task.group.id==='unload'){this.updateDeliveryHud();this.root.querySelector<HTMLElement>('[data-testid=f2f-drive]')?.scrollIntoView({block:'nearest'});}
  }
  private canDriveDelivery(){return this.ready&&!this.disposed&&this.holding?.group.id==='unload'&&!!this.tele;}
  private bindDeliveryControls(){
    const signal=this.ac.signal,stick=this.root.querySelector<HTMLElement>('[data-f2f-stick]')!;
    const update=(e:PointerEvent)=>{const b=stick.getBoundingClientRect(),radius=Math.min(b.width,b.height)*.38;this.driveAxes=stickAxes(e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2,radius);const knob=stick.querySelector<HTMLElement>('[data-f2f-knob]')!;knob.style.transform=`translate(calc(-50% + ${this.driveAxes.steer*radius}px),calc(-50% + ${-this.driveAxes.throttle*radius}px))`;if(!this.driveAxes.throttle&&!this.driveAxes.steer)this.driveSmooth={...neutralDrive};};
    stick.addEventListener('pointerdown',e=>{if(!this.canDriveDelivery()||e.button!==0||this.drivePointer!==null)return;e.preventDefault();this.drivePointer=e.pointerId;try{stick.setPointerCapture(e.pointerId);}catch{}update(e);},{signal});
    stick.addEventListener('pointermove',e=>{if(e.pointerId===this.drivePointer){e.preventDefault();update(e);}},{signal});
    this.root.addEventListener('pointerdown',e=>{const b=(e.target as Element).closest<HTMLElement>('[data-f2f=drive]');if(!b||!this.canDriveDelivery()||e.button!==0)return;e.preventDefault();this.driveHeld.set(e.pointerId,b.dataset.dir!);try{b.setPointerCapture(e.pointerId);}catch{}},{signal});
    for(const event of ['pointerup','pointercancel','lostpointercapture'] as const)window.addEventListener(event,e=>{
      // Only drive pointers own the drive HUD. An unrelated drop-button tap
      // must not rewrite its own label between pointerup and browser click.
      const held=this.driveHeld.has(e.pointerId),stick=e.pointerId===this.drivePointer;if(!held&&!stick)return;
      if(event==='pointercancel'){this.stopDelivery();return;}this.driveHeld.delete(e.pointerId);if(stick)this.releaseDeliveryStick();if(this.drivePointer===null&&!this.driveHeld.size){this.driveSmooth={...neutralDrive};this.updateDeliveryHud();}},{signal});
    const keys:Record<string,string>={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right'};
    window.addEventListener('keydown',e=>{if(!this.canDriveDelivery()||!keys[e.code]||(e.target as Element)?.matches('input,select,textarea'))return;e.preventDefault();this.driveHeld.set(e.code,keys[e.code]);},{signal});
    window.addEventListener('keyup',e=>{if(!this.driveHeld.delete(e.code))return;if(this.drivePointer===null&&!this.driveHeld.size){this.driveSmooth={...neutralDrive};this.updateDeliveryHud();}},{signal});
    window.addEventListener('blur',()=>this.stopDelivery(),{signal});document.addEventListener('visibilitychange',()=>{if(document.hidden)this.stopDelivery();},{signal});
  }
  private releaseDeliveryStick(){const id=this.drivePointer;this.drivePointer=null;this.driveAxes={...neutralDrive};this.driveSmooth={...neutralDrive};const stick=this.root.querySelector<HTMLElement>('[data-f2f-stick]')!;stick.querySelector<HTMLElement>('[data-f2f-knob]')!.style.transform='translate(-50%,-50%)';if(id!==null&&stick.hasPointerCapture(id))try{stick.releasePointerCapture(id);}catch{}}
  private stopDelivery(){this.driveHeld.clear();this.releaseDeliveryStick();this.updateDeliveryHud();}
  private deliveryAxes():DriveAxes{const values=[...this.driveHeld.values()];return {throttle:T.MathUtils.clamp(this.driveAxes.throttle+(values.includes('up')?1:0)-(values.includes('down')?1:0),-1,1),steer:T.MathUtils.clamp(this.driveAxes.steer+(values.includes('right')?1:0)-(values.includes('left')?1:0),-1,1)};}
  private nudgeDelivery(dir:string){if(!this.canDriveDelivery())return;const axis={throttle:dir==='up'?1:dir==='down'?-1:0,steer:dir==='right'?1:dir==='left'?-1:0};this.applyDeliveryDrive(axis,.18);this.updateDeliveryHud();}
  private tickDelivery(dt:number){if(!this.canDriveDelivery())return;const axes=this.deliveryAxes();this.driveSmooth=smoothDrive(this.driveSmooth,axes,dt);if(!axes.throttle&&!axes.steer)return;this.applyDeliveryDrive(this.driveSmooth,dt);this.updateDeliveryHud();}
  private applyDeliveryDrive(axes:DriveAxes,dt:number){if(!this.tele)return;const r=this.tele.root,old=r.position.clone(),oldHeading=r.rotation.y,wasFar=this.deliveryFar();const next=fieldDeliveryDrive({x:r.position.x,z:r.position.z,heading:oldHeading},axes,dt,this.drivePrecision);r.position.x=next.x;r.position.z=next.z;r.rotation.y=next.heading;this.wheelAngle+=Math.hypot(r.position.x-old.x,r.position.z-old.z)*Math.sign(axes.throttle||1)*1.8;for(const w of ['Wheel_BL','Wheel_BR','Wheel_FL','Wheel_FR'])this.tele.rotate(w,'x',this.wheelAngle);r.updateMatrixWorld(true);
    if(this.machineView==='forks'||this.machineView==='free')this.machineCamera(this.machineView,true);else if(this.controls){const delta=r.position.clone().sub(old);this.camera.position.add(delta);this.controls.target.add(delta);}this.dirty=true;this.root.dataset.teleAt=`${r.position.x.toFixed(1)},${r.position.z.toFixed(1)}`;if(wasFar&&!this.deliveryFar())this.stopDelivery();}
  private deliveryForks(){const socket=this.tele?.node('ForkSocket');return socket?socket.getWorldPosition(new T.Vector3()):this.tele?.root.position;}
  private deliveryDistance(){const p=this.deliveryForks();return p?fieldDeliveryDistance(p.x,p.z):Infinity;}
  private deliveryBehind(){const p=this.deliveryForks();return !!p&&fieldDeliveryBehind(p.x,p.z,this.tele!.root.rotation.y);}
  private deliveryFar(){return this.deliveryDistance()>FIELD_DELIVERY_RADIUS;}
  private updateDeliveryHud(){if(!this.root.querySelector('[data-f2f-distance]'))return;const d=this.deliveryDistance(),axes=this.deliveryAxes(),far=this.deliveryFar();this.root.dataset.deliveryDistance=Number.isFinite(d)?d.toFixed(2):'unavailable';this.root.dataset.fieldMotion=axes.throttle>0?'forward':axes.throttle<0?'reverse':axes.steer?'steering':'stopped';this.root.querySelector<HTMLElement>('[data-f2f-distance]')!.textContent=Number.isFinite(d)?far?`${Math.ceil(d)}m to landing${this.deliveryBehind()?' · behind you':''}`:'✓ Landing aligned':'Waiting for delivery';this.root.querySelector<HTMLElement>('[data-f2f-motion]')!.textContent=axes.throttle>0?'▲ FORWARD':axes.throttle<0?'▼ REVERSE':axes.steer?'↔ STEERING':'● STOPPED';
    if(this.holding?.group.id==='unload'){const place=this.root.querySelector<HTMLButtonElement>('[data-testid=f2f-place-control]')!;const label=far?'Drive to landing ring':'Drop stillage · confirm delivery';if(place.disabled!==far)place.disabled=far;if(place.textContent!==label)place.textContent=label;if(this.targetButton&&this.targetButton.hidden!==far)this.targetButton.hidden=far;}}
  private placeHeld(){
    const task=this.holding;if(!task||!this.requiredKitReady()||task.group.id==='unload'&&this.deliveryFar())return;
    this.holding=null;if(this.engine.running){this.engine.stop();this.sound.hit('machine.forks_out',.75);}if(this.carry){this.carry.removeFromParent();this.carry=undefined;}if(task.group.id==='unload'&&this.tele){this.stopDelivery();this.tele.root.visible=false;this.machineView='none';this.selectView('site');}
    if(this.marker)this.marker.visible=false;if(this.targetButton)this.targetButton.hidden=true;delete this.root.dataset.holding;
    this.advance(task,false);
  }
  private startAssist(){
    const task=this.current();if(!task||this.holding||this.assistGroup||!this.requiredKitReady()||performance.now()<this.busyUntil)return;
    if(this.mode==='guided'){
      const batch=fieldGuidedBatch(this.step);if(!batch||this.step===FIELD_HARDWARE_STEP&&!this.hardwareChecked)return;
      this.assistUntil=batch.end;this.assistLabel=batch.label;
    }else{
      if(task.group.count<2)return;
      if(this.step===FIELD_HARDWARE_STEP&&!this.hardwareChecked)this.checkHardware();
    }
    this.assistGroup=task.group.id;this.selectView(['stage','production','backline','mojo'].includes(task.group.id)?'stage':task.group.id==='lounge'?'lounge':'site');this.advance(task,true);
  }
  private advance(task:Task,crew:boolean){if(!this.requiredKitReady())return;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;this.step++;if(crew)this.crewSteps++;else this.manualSteps++;this.updateTruck();if(task.group.id==='plan')this.audio.play('click');else if(task.group.id!=='show'){const id=task.layout.parts.find(p=>p.id!=='stage-hardware-tin')?.id??'',pieces=reduced?1:task.layout.parts.length;this.sound.build(task.group.id==='perimeter'||task.group.id==='mojo'?'barrier':kitFamilyOf(id),pieces,Math.min(1.1,.04*pieces),reduced?0:.24);}this.visuals.setCheckpoint(this.step,reduced);this.busyUntil=performance.now()+(reduced?180:Math.min(1450,370+40*task.layout.parts.length));this.store();
    if(this.step===1)this.gaffer('gaffer.festival.plan');
    if(this.step===7&&this.tele){this.stopDelivery();this.tele.root.position.set(...DELIVERY_START);this.tele.root.rotation.y=Math.PI;this.tele.root.visible=true;}if(this.step===FIELD_HARDWARE_STEP)this.selectView('task',reduced);
    const next=this.current();
    if(this.assistUntil!==null){
      if(this.step>=this.assistUntil||!next){this.assistUntil=null;this.assistLabel='';this.assistGroup=null;if(next)this.selectView('task',reduced);}
      else if(next.group.id!==this.assistGroup){this.assistGroup=next.group.id;this.selectView(['stage','production','backline','mojo'].includes(next.group.id)?'stage':next.group.id==='lounge'?'lounge':'site',reduced);}
    }else if(this.assistGroup&&next?.group.id!==this.assistGroup)this.assistGroup=null;if(next?.index===1&&next.group.id!=='show'){if(next.group.id==='perimeter')this.writtenBrief('SteelShield around the outside, pedestrian and service gates in their marked bays.');/* Still talking about the last lot, or said before: this lot's own words in writing, never the old ones left standing. */else if(!this.gaffer(this.cueFor(next.group.id)))this.writtenBrief(next.group.note);}
    if(this.step===44){this.writtenBrief('Four runs of pit modules complete. Gate sections and capped ends in, pit clear.');this.afterVoice('gaffer.festival.show',2.1,()=>this.step===44&&!this.finished);}
    if(this.step>=MAX){this.finished=true;this.completedAt=Date.now();this.completedMode=this.mode;this.showCardReady=false;this.root.dataset.showTime='0';this.store();recordFieldResult(this.run());clearTimeout(this.voiceTimer);this.audio.play('complete');this.placeBed();this.sound.hit('machine.ignition',.5);this.sound.cheer(1.4);this.completeVoice();this.selectView('stage',true);if(!matchMedia('(prefers-reduced-motion: reduce)').matches){this.finaleAt=performance.now()+5800;this.finaleShot=0;}}
    this.requestUpcomingKit();this.render();
  }
  private restart(){
    if(!this.ready)return;
    if(this.step>0&&!confirm(this.finished?'Replay this festival? Your finished site will be cleared and the build starts again from the empty field.':'Restart this festival? Your build so far will be cleared.'))return;
    this.engine.stop(false);this.sound.hush();
    this.stopDelivery();this.assistUntil=null;this.assistLabel='';this.assistGroup=null;this.holding=null;if(this.marker)this.marker.visible=false;if(this.targetButton)this.targetButton.hidden=true;
    if(this.carry){this.carry.removeFromParent();this.carry=undefined;}delete this.root.dataset.holding;this.step=0;this.hardwareChecked=false;this.manualSteps=0;this.crewSteps=0;this.untrackedSteps=0;if(this.hardwareTarget)this.hardwareTarget.hidden=true;this.finished=false;this.completedAt=undefined;this.completedMode=undefined;this.showCardReady=false;this.showCardMessage='';this.root.dataset.showTime='0';this.finaleAt=0;this.busyUntil=0;this.said.clear();clearTimeout(this.voiceTimer);this.placeBed();this.store();this.endLife();this.visuals.setCheckpoint(0,true);
    if(this.tele){this.tele.root.position.set(...DELIVERY_START);this.tele.root.rotation.y=Math.PI;this.tele.root.visible=false;}
    this.updateTruck();this.kitError=false;this.fleetErrors.clear();this.requestUpcomingKit();this.root.dataset.finished='false';this.root.dataset.stage='plan';this.selectView('site',true);this.render();
  }
  private render(markDirty=true){
    if(markDirty)this.dirty=true;const task=this.current(),guided=this.mode==='guided',batch=guided?fieldGuidedBatch(this.step):undefined,busy=performance.now()<this.busyUntil,kitReady=this.requiredKitReady(),loadFailed=this.kitError||this.fleetErrorNeeded();
    this.root.dataset.visualTemplateCount=String(this.visuals.templateCount);this.root.dataset.visualTemplateTotal=String(FIELD_MODEL_COUNT);this.root.dataset.requiredKitReady=String(kitReady);
    // A background model completion can arrive between pointer-down and pointer-up.
    // Preserve the interactive DOM when readiness and visible job state did not
    // change; only update diagnostics above for invisible lookahead deliveries.
    const controlKey=JSON.stringify([this.step,this.mode,this.ready,kitReady,loadFailed,busy,this.holding?.group.id??null,this.assistGroup,this.assistLabel,this.hardwareChecked,this.finished,!!this.truck,!!this.tele]);
    if(!markDirty&&controlKey===this.lastControlKey)return;
    this.lastControlKey=controlKey;
    const retry=this.root.querySelector<HTMLButtonElement>('[data-f2f=retry-kit]')!;retry.hidden=!this.ready||kitReady||!loadFailed;
    const kitStatus=this.root.querySelector<HTMLElement>('[data-testid=f2f-kit-status]')!;kitStatus.hidden=!this.ready||kitReady;kitStatus.textContent=loadFailed?'Delivery paused: the next 3D kit could not load. Your build is saved.':'Waiting for the next delivery of 3D kit. Your completed build stays on screen.';
    this.root.dataset.fleetReady=[this.truck?'truck':'',this.tele?'tele':''].filter(Boolean).join(',');this.root.dataset.mode=this.mode;this.root.dataset.manualSteps=String(this.manualSteps);this.root.dataset.crewSteps=String(this.crewSteps);
    for(const mode of ['guided','manual'] as const){const b=this.root.querySelector<HTMLButtonElement>('[data-f2f="'+mode+'"]')!;b.setAttribute('aria-pressed',String(this.mode===mode));b.disabled=!!this.holding||!!this.assistGroup||busy;}
    const g=this.root.querySelector<HTMLElement>('[data-testid="f2f-group"]');if(g)g.textContent=task?`STAGE ${GROUPS.indexOf(task.group)+1}/${GROUPS.length} · ${task.group.label.toUpperCase()}`:'SHOW READY';
    const h=this.root.querySelector<HTMLElement>('[data-testid="f2f-task"]');if(h)h.textContent=task?`${task.group.icon} ${task.layout.label} · ${task.index}/${task.group.count}`:'★ The field is alive';
    const note=this.root.querySelector<HTMLElement>('[data-testid="f2f-note"]');if(note)note.textContent=task?guided?(this.step===0?'Your call: mark the site and load-in lane.':this.step===7?'Your call: drive the telehandler to the landing ring, then confirm the delivery.':this.step===FIELD_HARDWARE_STEP&&!this.hardwareChecked?'Your call: check the hardware tin before the crew build the stage.':this.step===34?'Your call: place and inspect the medical tent, crew and ambulance.':this.step===38?'Your call: put the generator in and run the power.':this.step===39?'Your call: fit the cable ramps over the marked crossings.':this.step===40?'Your call: fit the first stage barrier run, then dispatch the pit crew.':this.step===44?'Your call: power up both stages and open the show.':batch?'Send the crew. They build it one piece at a time.':task.group.note):task.group.note:'All sites built, barriers set, feed live and the night show is running.';
    const count=this.root.querySelector<HTMLElement>('[data-testid="f2f-count"]');if(count)count.textContent=`${this.step} / ${MAX} build tasks`+(this.finished?' · SHIFT COMPLETE':'');
    const security=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-security"]')!;security.hidden=this.step!==SECURITY_FIELD_CHECKPOINT-1&&this.step!==SECURITY_FIELD_CHECKPOINT;security.disabled=!this.ready;security.textContent=this.step>=SECURITY_FIELD_CHECKPOINT?'Security scene: 4/4 items placed · inspect':'Security scene: hut, crew pair, desk and radio case · inspect';
    const entrance=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-entrance"]')!;entrance.hidden=this.step!==SECURITY_FIELD_CHECKPOINT-1&&this.step!==SECURITY_FIELD_CHECKPOINT;entrance.disabled=!this.ready;entrance.textContent=this.step>=SECURITY_FIELD_CHECKPOINT?'Entrance lanes: 3/3 props · inspect':'Entrance lanes: two line-up gates and turnstile · inspect';
    const fair=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-fairground"]')!;fair.hidden=this.step!==FAIR_FIELD_CHECKPOINT-1&&this.step!==FAIR_FIELD_CHECKPOINT&&!this.finished;fair.disabled=!this.ready;fair.textContent=this.step>=FAIR_FIELD_CHECKPOINT?'Funfair: 2/2 scenic rides · inspect':'Funfair: Ferris wheel and dodgems · inspect';
    const touring=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-touring"]')!;
    const bay=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-loading-bay"]')!;
    touring.hidden=bay.hidden=this.step!==TOURING_FIELD_CHECKPOINT-1&&this.step<TOURING_FIELD_CHECKPOINT;
    touring.disabled=bay.disabled=!this.ready;
    touring.textContent=this.step>=TOURING_FIELD_CHECKPOINT?'Artist coach parking: 2/2 · inspect':'Artist tour coach parking · inspect';
    const medical=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-medical"]')!;medical.hidden=this.step<MEDICAL_FIELD_CHECKPOINT-1;medical.disabled=!this.ready;medical.textContent=this.step>=MEDICAL_FIELD_CHECKPOINT?'First aid: tent, medics and ambulance placed · inspect':'First aid: tent, medics and ambulance · inspect';
    const power=this.root.querySelector<HTMLButtonElement>('[data-testid=f2f-power]')!;power.hidden=this.step<38;power.disabled=!this.ready;power.textContent=this.step>=40?'Power: feeds and six cable ramps placed · inspect':this.step>=39?'Power: generator in · cable ramps next':'Power: generator and feed delivery · inspect';
    const cable=this.root.querySelector<HTMLButtonElement>('[data-testid=f2f-cable-inspect]')!;cable.hidden=this.step<40;cable.disabled=!this.ready;
    const parts=this.root.querySelector<HTMLElement>('[data-testid="f2f-parts"]');if(parts)parts.textContent=task?(task.layout.parts.length?task.layout.parts.length+(task.layout.parts.length===1?' piece':' pieces')+' to go in':task.layout.label):'All kit positions complete';
    const hw=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-hardware"]');if(hw){hw.hidden=guided?(this.step!==FIELD_HARDWARE_STEP||this.hardwareChecked):task?.group.id!=='stage';hw.disabled=!this.ready||this.hardwareChecked||!!this.holding||!!this.assistGroup;const label=hw.querySelector('span');if(label)label.textContent=this.hardwareChecked?'Hardware tin checked':'Check the hardware tin';}
    this.root.dataset.hardwareChecked=String(this.hardwareChecked);
    const bar=this.root.querySelector<HTMLElement>('[data-testid="f2f-progress"]');if(bar)bar.style.width=`${Math.round(this.step/MAX*100)}%`;
    const driveUi=this.root.querySelector<HTMLElement>('[data-testid="f2f-drive"]');if(driveUi)driveUi.hidden=this.holding?.group.id!=='unload';const mc=this.root.querySelector<HTMLElement>('[data-testid="f2f-machine-camera"]');if(mc)mc.hidden=this.holding?.group.id!=='unload';
    const fallback=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-place-control"]');if(fallback){fallback.hidden=!this.holding;fallback.disabled=this.holding?.group.id==='unload'&&this.deliveryFar();fallback.textContent=fallback.disabled?'Drive to landing ring':this.holding?.group.id==='unload'?'Drop stillage · confirm delivery':guided&&this.step===44?'Confirm power-up':'Place held kit';}
    const assist=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-assist"]');
    if(assist){
      assist.hidden=!task||!!this.holding||this.finished||(guided?!batch||this.step===FIELD_HARDWARE_STEP&&!this.hardwareChecked:task.group.count<2);
      assist.disabled=!kitReady||!!this.assistGroup||busy;
      assist.textContent=this.ready&&!kitReady?(loadFailed?'Kit loading failed · retry below':'Crew loading next kit…'):this.assistGroup?'Crew building '+(this.assistLabel||task!.group.label)+'…':guided&&batch?'Dispatch crew · '+batch.label+' ('+(batch.end-this.step)+' tasks)':task?'Crew assist · '+task.group.label+' ('+(task.group.count-task.index+1)+' tasks)':'';
    }
    const next=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-next"]');
    if(next){
      next.hidden=guided&&(!!this.holding||!!batch&&this.ready||this.finished);
      next.disabled=this.finished||!kitReady||!!this.holding||!!this.assistGroup||busy;
      next.textContent=this.finished?'Show is running — the field is alive':!this.ready?(this.loadError||'Loading the 3D festival…'):!kitReady?(loadFailed?'Kit loading failed · retry below':'Loading next kit…'):this.holding?'Kit in hand — tap PLACE HERE':busy?'Crew placing kit…':guided&&this.step===0?'Pick up site plan':guided&&this.step===7?'Collect telehandler delivery':guided&&this.step===34?'Set up medical point':guided&&this.step===38?'Place generator & main feed':guided&&this.step===39?'Lay cable ramps & lounge feed':guided&&this.step===40?'Pick up first stage barrier run':guided&&this.step===44?'Power up & open the show':`Pick up kit · ${task!.layout.label}`;
    }
    const result=this.root.querySelector<HTMLElement>('[data-testid="f2f-result"]')!;
    result.hidden=!this.finished;
    if(this.finished){
      const history=readFieldResults();
      result.innerHTML='<small>FESTIVAL DELIVERED</small><strong>45 / 45 checkpoints complete</strong><p>You placed '+this.manualSteps+' · Crew placed '+this.crewSteps+(this.untrackedSteps?' · Earlier saved '+this.untrackedSteps:'')+'. Hardware checked; both stages live.</p><p>'+(history.completions?'Recorded finishes: '+history.completions+'. ':'')+'Next job: The Full Shift — load, build, maintain and strike your touring show.</p><button data-f2f="show-card" data-testid="f2f-show-card" type="button">Save show photo</button><span data-testid="f2f-show-card-status" role="status" aria-live="polite"></span>'+(this.options.onNext?'<button data-f2f="continue" type="button">Next job · The Full Shift →</button>':'<button data-f2f="exit" type="button">Back to Home · choose next job</button>');
      this.updateShowCardButton();
    }
    const row=this.root.querySelector<HTMLElement>('.f2f-row')!,restart=row.querySelector<HTMLButtonElement>('[data-f2f="restart"]')!;
    restart.textContent=this.finished?'Replay this festival':'Restart';
    if(this.finished&&row.previousElementSibling!==result)result.after(row);
    else if(!this.finished&&row.previousElementSibling===result)this.root.querySelector('.f2f-panel>details')!.before(row);
    this.root.dataset.stage=this.finished?'show':task?.group.id??'done';this.root.dataset.finished=String(this.finished);this.root.dataset.step=String(this.step);this.root.dataset.assist=String(!!this.assistGroup);
  }
  private updateShowCardButton(){
    const b=this.root.querySelector<HTMLButtonElement>('[data-f2f=show-card]');const status=this.root.querySelector<HTMLElement>('[data-testid=f2f-show-card-status]');
    if(b){b.disabled=!this.showCardReady||this.showCardBusy;b.textContent=this.showCardBusy?'Saving photo…':this.showCardReady?'Save show photo · PNG':'Photo ready after the reveal';}
    if(status)status.textContent=this.showCardMessage;
  }
  private async saveShowCard(){
    if(!this.finished||!this.showCardReady||this.showCardBusy||!this.renderer||this.disposed)return;
    this.showCardBusy=true;this.showCardMessage='';this.updateShowCardButton();
    try{
      const photo=captureFieldShowCard(this.renderer,this.scene,this.camera,this.run());
      const blob=await new Promise<Blob>((resolve,reject)=>photo.toBlob(b=>b?resolve(b):reject(new Error('PNG export failed')),'image/png'));
      if(this.disposed||!this.root.isConnected||!this.finished)return;
      const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='LOAD-OUT-The-Night-Itself.png';document.body.append(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),30_000);
      this.showCardMessage='Show photo download started.';
    }catch{this.showCardMessage='Could not save the photo. Try again.';}
    finally{this.showCardBusy=false;if(!this.disposed)this.updateShowCardButton();}
  }
  private tick=()=>{
    if(!this.root.isConnected){cancelAnimationFrame(this.raf);return;}this.raf=requestAnimationFrame(this.tick);
    const now=performance.now(),time=now/1000,dt=Math.min(.35,Math.max(0,time-this.last));
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Normal-motion play aims for 30Hz with a small RAF jitter allowance; slower
    // devices naturally follow their available frames. Reduced-motion mode keeps
    // the original low-frequency event loop and idle-render suppression.
    if(document.hidden||dt<(reduced?1/22:1/30-.0015))return;this.last=time;
    if(!this.renderer||!this.controls||!this.ready)return;
    this.tickDelivery(dt);
    if(this.engine.running&&this.tele){const r=this.tele.root,d=r.position.clone().sub(this.heardAt);this.heardAt.copy(r.position);this.engine.drive(dt,this.speed.read(dt,d.x*Math.sin(r.rotation.y)+d.z*Math.cos(r.rotation.y)),FIELD_TOP_SPEED);}
    if(this.busyUntil&&now>=this.busyUntil){const task=this.current();if(this.assistGroup&&task?.group.id===this.assistGroup){if(this.requiredKitReady()){this.busyUntil=0;this.advance(task,true);}}else{this.busyUntil=0;this.render();}}
    if(this.finaleAt&&now>=this.finaleAt){if(this.finaleShot===0){this.selectView('lounge');this.finaleAt=now+5300;this.finaleShot++;}else{this.selectView('site');this.finaleAt=0;}}
    if(this.cameraMove){const m=this.cameraMove,u=Math.min(1,(now-m.start)/760),e=u*u*(3-2*u);this.camera.position.lerpVectors(m.from,m.to,e);this.controls.target.lerpVectors(m.focusFrom,m.focusTo,e);if(u===1)this.cameraMove=undefined;this.dirty=true;}
    if(this.visuals.tick(this.scene,dt,time,this.finished)){if(!this.finished)this.renderer.shadowMap.needsUpdate=true;this.dirty=true;}
    if(this.finished)this.tickLife(dt,now,reduced);
    if(this.finished)this.root.dataset.showTime=String((Number(this.root.dataset.showTime)||0)+dt);
    this.controls.update();this.camera.updateMatrixWorld();
    if(this.marker?.visible){this.marker.scale.setScalar(reduced?1:1+Math.sin(time*5)*.10);this.marker.rotation.z=reduced?0:time*.6;const p=this.marker.position.clone();p.y+=.50;p.project(this.camera);
      if(this.targetButton){const x=p.z<1?Math.max(9,Math.min(91,(p.x*.5+.5)*100)):50,y=p.z<1?Math.max(12,Math.min(88,(-p.y*.5+.5)*100)):42;this.targetButton.hidden=this.holding?.group.id==='unload'&&this.deliveryFar();this.targetButton.style.left=`${x}%`;this.targetButton.style.top=`${y}%`;}
    }
    if(this.hardwareTarget){const p=new T.Vector3(...STAGE_HARDWARE_TIN).add(new T.Vector3(0,.36,0)).project(this.camera);this.hardwareTarget.hidden=this.step!==FIELD_HARDWARE_STEP||this.hardwareChecked||!!this.holding||p.z>=1||Math.abs(p.x)>1||Math.abs(p.y)>1;this.hardwareTarget.style.left=(Math.max(15,Math.min(85,(p.x*.5+.5)*100)))+'%';this.hardwareTarget.style.top=(Math.max(13,Math.min(88,(-p.y*.5+.5)*100)))+'%';}
    if(this.dirty||(!reduced&&this.marker?.visible)||this.cameraMove||this.finished&&!reduced){this.renderer.render(this.scene,this.camera);this.dirty=false;}
    if(this.finished&&!this.showCardReady&&(reduced||Number(this.root.dataset.showTime)>=2.2)){this.showCardReady=true;this.updateShowCardButton();}
  };
  /** Guests, cleaners and VIP cars join once the show is on. Fetched on its own,
   * so the build and the reveal never wait for it. */
  private tickLife(dt:number,now:number,reduced:boolean){
    if(!this.life){
      if(this.lifeAsked||!reduced&&Number(this.root.dataset.showTime||0)<1.2)return;this.lifeAsked=true;
      const run=++this.lifeRun,wanted=()=>run===this.lifeRun&&!this.disposed&&this.finished&&this.root.isConnected;
      void import('./field-life').then(({FieldLife:Life})=>Life.open(reduced,wanted)).then(life=>{if(!life)return;if(!wanted()){life.dispose();return;}this.life=life;this.world.add(this.life.group);this.lifeSaid=0;this.dirty=true;}).catch(()=>{/* The finished site stands without it. */});return;
    }
    this.life.update(dt,this.camera);
    if(now-this.lifeSaid<700)return;this.lifeSaid=now;if(reduced&&this.lifeArt!==this.life.art){this.lifeArt=this.life.art;this.dirty=true;}
    const c=this.life.counts,a=this.life.arrival,vip=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-vip"]')!,food=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-food-village"]')!;
    vip.hidden=food.hidden=false;const name={saloon:'saloon',limo:'stretch limo',minibus:'blacked-out minibus'};
    const say=(b:HTMLButtonElement,text:string)=>{if(b.textContent!==text)b.textContent=text;};
    say(vip,a.ride?'VIP arrivals: '+name[a.ride]+(a.phase==='arriving'?' on its way in':a.phase==='waiting'?' at the red carpet':' pulling away')+' · watch':a.inside?'VIP arrivals: '+a.inside+' guests in the VIP bar · watch':'VIP arrivals: first car due · watch');
    say(food,'Food village: '+c.ground+' on the ground · '+c.carried+' in sacks · '+c.binned+' binned · watch');
    Object.assign(this.root.dataset,{litterDropped:c.dropped,litterGround:c.ground,litterCarried:c.carried,litterBinned:c.binned,vipInside:a.inside,vipRide:a.ride??'',vipCars:a.cars.join(',')});
  }
  private endLife(){this.lifeRun++;this.lifeArt=-1;this.life?.dispose();this.life=undefined;this.lifeAsked=false;for(const id of ['f2f-vip','f2f-food-village'])this.root.querySelector<HTMLButtonElement>('[data-testid="'+id+'"]')!.hidden=true;for(const k of ['litterDropped','litterGround','litterCarried','litterBinned','vipInside','vipRide','vipCars'])delete this.root.dataset[k];}
  destroy(){if(this.disposed)return;this.life?.dispose();this.life=undefined;this.engine.stop(false);this.sound.dispose();this.stopDelivery();this.disposed=true;cancelAnimationFrame(this.raf);clearTimeout(this.voiceTimer);this.observer?.disconnect();this.controls?.dispose();this.carry?.removeFromParent();for(const cargo of this.truckCargo)cargo.removeFromParent();this.tele?.dispose();this.truck?.dispose();this.visuals.dispose();this.marker?.geometry.dispose();(this.marker?.material as T.Material|undefined)?.dispose();this.renderer?.dispose();this.renderer?.forceContextLoss();this.scene.environment=null;this.scene.clear();this.world.clear();this.ac.abort();this.root.replaceChildren();document.body.classList.remove('has-f2f-job');this.root.remove();}
}

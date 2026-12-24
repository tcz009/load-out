import {afterSceneShell} from '../render/scene-performance';
import './field-to-festival.css';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { AudioEngine } from '../game/audio';
import {blueprintPlacementSound} from '../ui/audio-mapping';
import { loadFleetGlb, type FleetGlb } from '../render/fleet-glb';
import { FIELD_LAYOUT, SITE_CAMERA, SITE_FOCUS, DELIVERY_START, DELIVERY_TARGET, MAIN, LOUNGE, FIELD_HARDWARE_STEP,STAGE_HARDWARE_TIN,MEDICAL_FIELD_CHECKPOINT,TOURING_FIELD_CHECKPOINT,SECURITY_FIELD_CHECKPOINT,FAIR_FIELD_CHECKPOINT,type FieldTaskLayout } from './festival-layout';
import { FestivalVisuals } from './festival-visuals';
import {normaliseFieldProgress} from './festival-progress';
import {KIT_COMPONENT_THUMBNAILS} from '../truss/kit-bench';

export interface FieldToFestivalOptions { onExit: () => void; }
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
  { id: 'welfare', label: 'Crew & welfare', count: 4, icon: '＋', note: 'Cabins, accessible welfare, showers and the fictional medical point.' },
  { id: 'food', label: 'Food & bars', count: 3, icon: '◒', note: 'Food stalls, burger van and the festival bar.' },
  { id: 'power', label: 'Power feeds', count: 2, icon: 'ϟ', note: 'Separate main and lounge stage feeds. Check before enable.' },
  { id: 'mojo', label: 'Front-of-stage barriers', count: 4, icon: '▣', note: 'Four runs of individual native-size pit modules, with gate sections and capped ends. Keep the game pit visibly clear.' },
  { id: 'show', label: 'Power up & show', count: 1, icon: '★', note: 'Enable both stages and run the night show.' },
];
type Task = { group: Group; index: number; layout: FieldTaskLayout };
const TASKS: Task[] = GROUPS.flatMap((group) => Array.from({ length: group.count }, (_, i) => ({ group, index: i + 1, layout: FIELD_LAYOUT[group.id][i] })));
const KEY = 'loadout.field-to-festival.v1';
const MAX = TASKS.length;
export class FieldToFestivalJob {
  readonly root:HTMLElement;
  private readonly ac=new AbortController();private readonly viewEl:HTMLElement;
  private readonly scene=new T.Scene();private readonly camera=new T.PerspectiveCamera(46,16/10,.1,260);
  private readonly world=new T.Group();private readonly visuals=new FestivalVisuals();
  private renderer?:T.WebGLRenderer;private controls?:OrbitControls;private observer?:ResizeObserver;
  private marker?:T.Mesh;private targetButton?:HTMLButtonElement;private hardwareTarget?:HTMLButtonElement;private hardwareChecked=false;private tele?:FleetGlb;private truck?:FleetGlb;private truckCargo:T.Group[]=[];private carry?:T.Group;
  private assistGroup:string|null=null;private step=0;private finished=false;private holding:Task|null=null;private last=0;private raf=0;private ready=false;private loadError='';private busyUntil=0;
  private voiceTimer=0;private said=new Set<string>();private dirty=true;private machineView:'free'|'forks'|'manual'|'none'='none';private finaleAt=0;private finaleShot=0;
  private cameraMove?:{start:number;from:T.Vector3;to:T.Vector3;focusFrom:T.Vector3;focusTo:T.Vector3};
  constructor(private readonly host:HTMLElement,private readonly audio:AudioEngine,private readonly options:FieldToFestivalOptions){
    this.root=document.createElement('section');this.root.className='f2f-job';this.root.setAttribute('data-testid','field-to-festival');
    this.root.innerHTML=`<header class="f2f-head"><div><small>LOAD OUT / FIELD TO FESTIVAL</small><h2>One field. One show.</h2></div><button type="button" data-f2f="exit">Back to Home</button></header>
      <main class="f2f-body"><div class="f2f-view" data-testid="field-to-festival-view" aria-label="3D festival site build"><div class="f2f-drive" data-testid="f2f-drive" hidden><b>Drive the T9 to the landing ring</b><div class="f2f-pad"><button type="button" data-f2f="drive" data-dir="up" aria-label="Drive telehandler forward">▲</button><div><button type="button" data-f2f="drive" data-dir="left" aria-label="Drive telehandler left">◀</button><button type="button" data-f2f="drive" data-dir="down" aria-label="Drive telehandler back">▼</button><button type="button" data-f2f="drive" data-dir="right" aria-label="Drive telehandler right">▶</button></div></div></div></div>
      <aside class="f2f-panel"><small data-testid="f2f-group"></small><h3 data-testid="f2f-task"></h3><p data-testid="f2f-note"></p><div class="f2f-bar"><i data-testid="f2f-progress"></i></div><div class="f2f-count" data-testid="f2f-count"></div><div class="f2f-parts" data-testid="f2f-parts"></div><p class="f2f-medical" data-testid="f2f-medical" hidden></p><button type="button" class="f2f-security" data-f2f="security" data-testid="f2f-security" hidden></button><button type="button" class="f2f-security" data-f2f="entrance" data-testid="f2f-entrance" hidden></button><button type="button" class="f2f-security" data-f2f="fairground" data-testid="f2f-fairground" hidden></button><button type="button" class="f2f-security" data-f2f="touring" data-testid="f2f-touring" hidden></button><button type="button" class="f2f-security" data-f2f="loading-bay" data-testid="f2f-loading-bay" hidden>Equipment loading bay · inspect</button><button type="button" class="f2f-hardware" data-f2f="hardware" data-testid="f2f-hardware" hidden><img src="${KIT_COMPONENT_THUMBNAILS['stage-hardware-tin']}" alt=""><span></span></button>
      <div class="f2f-cameras"><button type="button" data-f2f="site">Site view</button><button type="button" data-f2f="stage">Main stage</button><button type="button" data-f2f="lounge">Lounge</button><button type="button" data-f2f="task">Current task</button></div><div class="f2f-machine-camera" data-testid="f2f-machine-camera" hidden><button type="button" data-f2f="free">Chase view</button><button type="button" data-f2f="forks">Fork view</button><button type="button" data-f2f="zoom-in" aria-label="Zoom camera in">＋</button><button type="button" data-f2f="zoom-out" aria-label="Zoom camera out">−</button></div>
      <p class="f2f-comms" data-testid="f2f-gaffer" aria-live="polite"></p><button class="f2f-next" type="button" data-f2f="next" data-testid="f2f-next">Pick up next kit</button>
      <button class="f2f-assist" type="button" data-f2f="assist" data-testid="f2f-assist" hidden>Build this department with crew</button><button class="f2f-place" type="button" data-f2f="place" data-testid="f2f-place-control" hidden>Place held kit</button><div class="f2f-row"><button type="button" data-f2f="restart">Restart</button><button type="button" data-f2f="exit">Leave (saved)</button></div><p class="f2f-hint">Drag to orbit · pinch or wheel to zoom · right-drag or two-finger drag to pan.</p><details><summary>Site brief</summary><p>Game-scale build only. Not real structural, rigging, sanitation or electrical guidance. Keep the pit between the front-of-stage barrier line and main stage clear; the crowd stays outside the barriers.</p></details></aside></main>`;
    this.viewEl=this.root.querySelector('.f2f-view')!;const drive=this.root.querySelector('[data-testid="f2f-drive"]');const machineControls=this.root.querySelector('[data-testid="f2f-machine-camera"]');if(drive&&machineControls)machineControls.after(drive);const panel=this.root.querySelector('.f2f-panel')!;const bar=panel.querySelector('.f2f-parts')!;const nextButton=panel.querySelector('.f2f-next')!;const placeControl=panel.querySelector('.f2f-place')!;const assist=panel.querySelector('.f2f-assist')!;bar.after(assist,nextButton,placeControl);const comms=panel.querySelector('.f2f-comms')!;panel.querySelector('[data-testid=f2f-note]')?.after(comms);host.append(this.root);document.body.classList.add('has-f2f-job');
    try{const v=normaliseFieldProgress(JSON.parse(localStorage.getItem(KEY)||'null'),MAX);this.step=v.step;this.hardwareChecked=v.hardwareChecked;this.finished=this.step===MAX;}catch{/* invalid save */}
    this.root.addEventListener('click',ev=>{
      const b=(ev.target as Element).closest<HTMLElement>('[data-f2f]');if(!b)return;
      switch(b.dataset.f2f){
        case 'drive': this.drive(b.dataset.dir??''); break;
        case 'exit': options.onExit();break;
        case 'restart':this.restart();break;case 'hardware':this.checkHardware(true);break;
        case 'place':this.placeHeld();break;
        case 'site':case 'stage':case 'lounge':case 'task':case 'security':case 'entrance':case 'fairground':case 'touring':case 'loading-bay':this.finaleAt=0;this.selectView(b.dataset.f2f);break;case 'free':this.machineCamera('free');break;case 'forks':this.machineCamera('forks');break;case 'zoom-in':this.zoomMachine(.78);break;case 'zoom-out':this.zoomMachine(1.28);break;
        case 'next':this.pickup();break;case 'assist':this.startAssist();break;
      }
    },{signal:this.ac.signal});
    this.root.addEventListener('keydown',ev=>{if(ev.key==='Escape')options.onExit();const d:Record<string,string>={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'};if(d[ev.key]&&this.holding?.group.id==='unload'&&!(ev.target instanceof HTMLInputElement)){ev.preventDefault();this.drive(d[ev.key]);}},{signal:this.ac.signal});
    this.render();void afterSceneShell().then(()=>{if(this.root.isConnected)void this.init();});this.raf=requestAnimationFrame(this.tick);
    if(this.finished)this.completeVoice();
    else if(this.step===0){const seconds=this.gaffer('gaffer.festival.briefing');if(seconds>0)this.afterVoice('gaffer.festival.plan',seconds,()=>this.step===0&&!this.finished);}
    else this.gaffer('gaffer.festival.resume');
  }
  private async init(){
    try{
      this.renderer=new T.WebGLRenderer({antialias:!matchMedia('(max-width:760px)').matches,powerPreference:'high-performance'});this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;
      this.renderer.shadowMap.enabled=!matchMedia('(max-width:760px)').matches;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.shadowMap.autoUpdate=false;this.renderer.shadowMap.needsUpdate=true;
      this.viewEl.append(this.renderer.domElement);this.renderer.domElement.setAttribute('aria-label','Field to Festival 3D scene');this.renderer.domElement.setAttribute('data-testid','field-to-festival-canvas');
      this.scene.add(this.world);this.camera.position.set(...SITE_CAMERA);this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.target.set(...SITE_FOCUS);this.controls.enableDamping=true;this.controls.maxPolarAngle=Math.PI*.47;this.controls.minDistance=7;this.controls.maxDistance=240;this.controls.update();this.controls.addEventListener('start',()=>{this.cameraMove=undefined;this.finaleAt=0;if(this.machineView==='forks'||this.machineView==='free')this.machineView='manual';this.dirty=true;});this.controls.addEventListener('change',()=>{this.dirty=true;});
      this.marker=new T.Mesh(new T.RingGeometry(.72,1,40),new T.MeshBasicMaterial({color:'#ffe16a',transparent:true,opacity:.95,side:T.DoubleSide,depthTest:true}));this.marker.rotation.x=-Math.PI/2;this.marker.renderOrder=4;this.marker.visible=false;this.world.add(this.marker);
      this.targetButton=document.createElement('button');this.targetButton.type='button';this.targetButton.className='f2f-target';this.targetButton.dataset.f2f='place';this.targetButton.dataset.testid='f2f-target';this.targetButton.textContent='PLACE HERE';this.targetButton.setAttribute('aria-label','Place the held kit at the highlighted 3D target');this.targetButton.hidden=true;this.viewEl.append(this.targetButton);
      this.hardwareTarget=document.createElement('button');this.hardwareTarget.type='button';this.hardwareTarget.className='f2f-target f2f-hardware-target';this.hardwareTarget.dataset.f2f='hardware';this.hardwareTarget.dataset.testid='f2f-hardware-target';this.hardwareTarget.textContent='CHECK TIN';this.hardwareTarget.setAttribute('aria-label','Check the stage hardware ammo tin');this.hardwareTarget.hidden=true;this.viewEl.append(this.hardwareTarget);
      this.resize();this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.viewEl);
      await this.visuals.init(this.scene,this.renderer,()=>this.root.isConnected);
      if(!this.root.isConnected){this.visuals.dispose();return;}
      this.visuals.setCheckpoint(this.step,true);
      this.tele=await loadFleetGlb('T9');if(!this.root.isConnected){this.tele.dispose();return;}
      this.tele.root.position.set(...DELIVERY_START);this.tele.root.rotation.y=Math.PI;this.world.add(this.tele.root);this.tele.root.visible=this.step===7;await this.prepareTruck();
      this.renderer.shadowMap.needsUpdate=true;this.ready=true;this.root.dataset.visualKitReady='true';this.render();
      if(this.finished)this.selectView('stage',true);else this.selectView('task',true);
      this.last=performance.now()/1000;
    }catch(e){console.error('Unable to load the festival scene',e);this.loadError='Unable to load 3D kit. Exit and reopen to retry.';this.render();}
  }
  private resize(){if(!this.renderer)return;const w=Math.max(1,this.viewEl.clientWidth),h=Math.max(1,this.viewEl.clientHeight);this.renderer.setPixelRatio(Math.min(devicePixelRatio,1));this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.dirty=true;}
  private selectView(mode:'task'|'site'|'stage'|'lounge'|'security'|'entrance'|'fairground'|'touring'|'loading-bay',instant=false){
    if(!this.controls)return;if(mode==='task'&&this.holding?.group.id==='unload'){this.machineCamera('free');return;}this.machineView='none';this.controls.minDistance=3;const task=this.current()?.layout,group=this.current()?.group.id;
    let position=mode==='stage'?(this.finished?[MAIN.x+4.8,9.1,MAIN.z+32] as const:[MAIN.x+15,13,MAIN.z+25] as const):mode==='lounge'?(this.finished?[LOUNGE.x+3.6,6.2,LOUNGE.z+16] as const:[LOUNGE.x+10,9,LOUNGE.z+18] as const):mode==='task'&&task?task.camera:SITE_CAMERA;
    let focus=mode==='stage'?(this.finished?[MAIN.x,5.3,MAIN.z+3.2] as const:[MAIN.x,4,MAIN.z+2] as const):mode==='lounge'?(this.finished?[LOUNGE.x,2.7,LOUNGE.z+2.8] as const:[LOUNGE.x,2.7,LOUNGE.z+2] as const):mode==='task'&&task?task.focus:SITE_FOCUS;
    // The site button remains the full overview. Groundworks and perimeter
    // tasks get an actionable close shot of their target rather than an empty aerial.
    if(mode==='entrance'){position=[2,9.5,35.25];focus=[-7,1,32.4];}
    else if(mode==='fairground'){position=[-12,19,8];focus=[-35.5,5,-15];}
    else if(mode==='touring'){position=[5,12,-1.5];focus=[-7,1.5,-20];}
    else if(mode==='loading-bay'){position=[27,14,-43];focus=[16,.3,-32.7];}
    else if(mode==='security'){position=[-2.5,8,35.4];focus=[-10.7,1.15,32.7];}
    else if(mode==='task'&&this.step===FIELD_HARDWARE_STEP&&!this.hardwareChecked&&!this.holding){
      const [x,,z]=STAGE_HARDWARE_TIN;focus=[x,.22,z];position=[x+1.2,1.25,z+1.48];this.controls.minDistance=1.7;
    }else if(mode==='task'&&task&&['ground','perimeter','backline','power','mojo'].includes(group??'')){
      const [x,y,z]=task.target;focus=[x,Math.max(y,.7),z];
      const d=group==='ground'||group==='perimeter'?16:group==='mojo'?7.5:group==='backline'?8:11;
      position=[x+d*.72,Math.max(y,.7)+d*.55,z+d];
    }
    const dest=new T.Vector3(...position),f=new T.Vector3(...focus);
    if(mode==='site'||group==='plan'||group==='show')dest.sub(f).multiplyScalar(Math.max(1,1.08/Math.max(.63,this.camera.aspect))).add(f);
    else if(this.camera.aspect<1.1)dest.sub(f).multiplyScalar(1.1/Math.max(.73,this.camera.aspect)).add(f);
    if(instant||matchMedia('(prefers-reduced-motion: reduce)').matches){this.camera.position.copy(dest);this.controls.target.copy(f);this.controls.update();this.cameraMove=undefined;}
    else this.cameraMove={start:performance.now(),from:this.camera.position.clone(),to:dest,focusFrom:this.controls.target.clone(),focusTo:f};
    this.dirty=true;
  }
  private machineCamera(mode:'free'|'forks'){
    if(!this.tele||!this.controls||this.holding?.group.id!=='unload')return;
    this.machineView=mode;this.controls.minDistance=mode==='forks'?2.5:3.0;
    const r=this.tele.root;r.updateMatrixWorld(true);const socket=this.tele.node('ForkSocket'),p=socket?socket.getWorldPosition(new T.Vector3()):r.position.clone().add(new T.Vector3(0,0,2).applyQuaternion(r.quaternion));
    const front=new T.Vector3(0,0,1).applyQuaternion(r.quaternion),side=new T.Vector3(1,0,0).applyQuaternion(r.quaternion);
    const f=mode==='forks'?p.clone().addScaledVector(front,.75).setY(.85):r.position.clone().addScaledVector(front,.45).setY(1.05);
    const dest=mode==='forks'?p.clone().addScaledVector(front,-1.05).addScaledVector(side,3.60).setY(3.05):r.position.clone().addScaledVector(front,-4.7).addScaledVector(side,3.2).setY(4.3);
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){this.camera.position.copy(dest);this.controls.target.copy(f);this.controls.update();this.cameraMove=undefined;}else this.cameraMove={start:performance.now(),from:this.camera.position.clone(),to:dest,focusFrom:this.controls.target.clone(),focusTo:f};this.dirty=true;
  }
  private zoomMachine(factor:number){if(!this.controls)return;this.machineView='manual';this.cameraMove=undefined;const d=this.camera.position.clone().sub(this.controls.target);d.setLength(Math.max(2.4,Math.min(22,d.length()*factor)));this.camera.position.copy(this.controls.target).add(d);this.controls.update();this.dirty=true;}
  private loadedStillage(){
    const g=this.visuals.makeCarry('festival-stillage');if(!g)return;
    for(let y=0;y<3;y++)for(let z=0;z<3;z++){const rail=this.visuals.makeCarry('festival-ledger-2m');if(rail){rail.position.set(0,.38+y*.17,-.30+z*.30);g.add(rail);}}
    return g;
  }
  private async prepareTruck(){
    this.truck=await loadFleetGlb('FB18');if(!this.root.isConnected){this.truck.dispose();return;}
    this.truck.root.position.set(37.5,.09,21);this.truck.root.rotation.y=Math.PI;this.world.add(this.truck.root);
    for(let i=0;i<3;i++){const g=this.loadedStillage();if(g){g.rotation.y=Math.PI/2;g.position.set(0,1.19,-1.4-i*2.0);this.truck.root.add(g);this.truckCargo.push(g);}}
    this.updateTruck();
  }
  private updateTruck(){if(this.truck)this.truck.root.visible=this.step>=4&&this.step<13;for(let i=0;i<this.truckCargo.length;i++)this.truckCargo[i].visible=i!==0||this.step<8&&this.holding?.group.id!=='unload';}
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
  private store(){try{localStorage.setItem(KEY,JSON.stringify({step:this.step,hardwareChecked:this.hardwareChecked,savedAt:Date.now()}));}catch{/* optional storage */}}
  private writtenBrief(text:string){const el=this.root.querySelector<HTMLElement>('[data-testid="f2f-gaffer"]');if(el)el.textContent='Crew brief · '+text;}
  private checkHardware(reframe=false){
    if(this.step!==FIELD_HARDWARE_STEP||this.hardwareChecked||!this.ready)return;
    this.hardwareChecked=true;this.store();this.writtenBrief('Hardware tin checked: 1 game inventory token logged. Stage foundations ready.');this.audio.play('pickup');if(this.hardwareTarget)this.hardwareTarget.hidden=true;
    if(reframe)this.selectView('task');this.render();
  }
  private pickup(){
    if(this.finished||this.holding||this.assistGroup||!this.ready||performance.now()<this.busyUntil)return;
    const task=this.current();if(!task)return;if(this.step===FIELD_HARDWARE_STEP&&!this.hardwareChecked)this.checkHardware();this.holding=task;this.audio.play('pickup');this.selectView('task');
    if(this.marker){this.marker.position.set(...task.layout.target);this.marker.position.y+=.12;this.marker.visible=true;}
    if(task.group.id==='unload'&&this.tele){this.tele.root.visible=true;const socket=this.tele.node('ForkSocket');if(socket){this.carry=this.loadedStillage();if(this.carry){this.carry.position.set(0,-.12,0);socket.add(this.carry);}}}
    this.root.dataset.holding=task.group.id;this.updateTruck();this.render();
  }
  private drive(dir:string){
    if(this.holding?.group.id!=='unload'||!this.tele)return;
    const r=this.tele.root,old=r.position.clone(),step=1.2,dx=dir==='left'?-step:dir==='right'?step:0,dz=dir==='up'?-step:dir==='down'?step:0;
    r.position.x=Math.max(36,Math.min(44,r.position.x+dx));r.position.z=Math.max(-2,Math.min(18,r.position.z+dz));r.rotation.y=Math.atan2(dx,dz);
    for(const w of ['Wheel_BL','Wheel_BR','Wheel_FL','Wheel_FR'])this.tele.rotate(w,'x',r.position.z*.8);
    if(this.machineView==='forks')this.machineCamera('forks');else if(this.machineView==='free'&&this.controls){const delta=r.position.clone().sub(old);this.camera.position.add(delta);this.controls.target.add(delta);if(this.cameraMove){this.cameraMove.from.add(delta);this.cameraMove.to.add(delta);this.cameraMove.focusFrom.add(delta);this.cameraMove.focusTo.add(delta);}}this.dirty=true;this.audio.play('click');this.render();this.root.dataset.teleAt=`${r.position.x.toFixed(1)},${r.position.z.toFixed(1)}`;
  }
  private deliveryFar(){return !this.tele||Math.hypot(this.tele.root.position.x-DELIVERY_TARGET[0],this.tele.root.position.z-DELIVERY_TARGET[2])>2.6;}
  private placeHeld(){
    const task=this.holding;if(!task||task.group.id==='unload'&&this.deliveryFar())return;
    this.holding=null;if(this.carry){this.carry.removeFromParent();this.carry=undefined;}if(task.group.id==='unload'&&this.tele){this.tele.root.visible=false;this.machineView='none';this.selectView('site');}
    if(this.marker)this.marker.visible=false;if(this.targetButton)this.targetButton.hidden=true;delete this.root.dataset.holding;
    this.advance(task);
  }
  private startAssist(){const task=this.current();if(!task||this.holding||this.assistGroup||!this.ready||performance.now()<this.busyUntil||task.group.count<2)return;if(this.step===FIELD_HARDWARE_STEP&&!this.hardwareChecked)this.checkHardware();this.assistGroup=task.group.id;this.selectView(['stage','production','backline','mojo'].includes(task.group.id)?'stage':task.group.id==='lounge'?'lounge':'site');this.advance(task);}
  private advance(task:Task){const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;this.step++;this.updateTruck();if(task.group.id==='plan')this.audio.play('click');else if(task.group.id!=='show'){const id=task.layout.parts.find(p=>p.id!=='stage-hardware-tin')?.id??'';const variant=this.step%2?1:2;void this.audio.playYard(task.group.id==='perimeter'||task.group.id==='mojo'?('kit.barrier_'+variant):blueprintPlacementSound(id,undefined,variant),{volume:.65,fallback:'place'});}this.visuals.setCheckpoint(this.step,reduced);this.busyUntil=performance.now()+(reduced?180:Math.min(1450,370+40*task.layout.parts.length));this.store();
    if(this.step===1)this.gaffer('gaffer.festival.plan');
    if(this.step===7&&this.tele){this.tele.root.position.set(...DELIVERY_START);this.tele.root.visible=true;}if(this.step===FIELD_HARDWARE_STEP)this.selectView('task',reduced);
    const next=this.current();if(this.assistGroup&&next?.group.id!==this.assistGroup)this.assistGroup=null;if(next?.index===1&&next.group.id!=='show'){if(next.group.id==='perimeter')this.writtenBrief('SteelShield around the outside, pedestrian and service gates in their marked bays.');else this.gaffer(this.cueFor(next.group.id));}
    if(this.step===44){this.writtenBrief('Four runs of pit modules complete. Gate sections and capped ends in, game pit clear.');this.afterVoice('gaffer.festival.show',2.1,()=>this.step===44&&!this.finished);}
    if(this.step>=MAX){this.finished=true;clearTimeout(this.voiceTimer);this.audio.play('complete');this.completeVoice();this.selectView('stage',true);if(!matchMedia('(prefers-reduced-motion: reduce)').matches){this.finaleAt=performance.now()+5800;this.finaleShot=0;}}
    this.render();
  }
  private restart(){
    if(!this.ready)return;this.assistGroup=null;this.holding=null;if(this.marker)this.marker.visible=false;if(this.targetButton)this.targetButton.hidden=true;
    if(this.carry){this.carry.removeFromParent();this.carry=undefined;}delete this.root.dataset.holding;this.step=0;this.hardwareChecked=false;if(this.hardwareTarget)this.hardwareTarget.hidden=true;this.finished=false;this.finaleAt=0;this.busyUntil=0;this.said.clear();clearTimeout(this.voiceTimer);this.store();this.visuals.setCheckpoint(0,true);
    if(this.tele){this.tele.root.position.set(...DELIVERY_START);this.tele.root.rotation.y=Math.PI;this.tele.root.visible=false;}
    this.updateTruck();this.root.dataset.finished='false';this.root.dataset.stage='plan';this.selectView('site',true);this.render();
  }
  private render(){
    this.dirty=true;const task=this.current();const g=this.root.querySelector<HTMLElement>('[data-testid="f2f-group"]');if(g)g.textContent=task?`STAGE ${GROUPS.indexOf(task.group)+1}/${GROUPS.length} · ${task.group.label.toUpperCase()}`:'SHOW READY';
    const h=this.root.querySelector<HTMLElement>('[data-testid="f2f-task"]');if(h)h.textContent=task?`${task.group.icon} ${task.layout.label} · ${task.index}/${task.group.count}`:'★ The field is alive';
    const note=this.root.querySelector<HTMLElement>('[data-testid="f2f-note"]');if(note)note.textContent=task?task.group.note:'All sites built, barriers set, feed live and the night show is running.';
    const count=this.root.querySelector<HTMLElement>('[data-testid="f2f-count"]');if(count)count.textContent=`${this.step} / ${MAX} build tasks`+(this.finished?' · SHIFT COMPLETE':'');
    const security=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-security"]')!;security.hidden=this.step!==SECURITY_FIELD_CHECKPOINT-1&&this.step!==SECURITY_FIELD_CHECKPOINT;security.disabled=!this.ready;security.textContent=this.step>=SECURITY_FIELD_CHECKPOINT?'Security scene: 4/4 items placed · inspect':'Security scene: hut, crew pair, desk and radio case · inspect';
    const entrance=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-entrance"]')!;entrance.hidden=this.step!==SECURITY_FIELD_CHECKPOINT-1&&this.step!==SECURITY_FIELD_CHECKPOINT;entrance.disabled=!this.ready;entrance.textContent=this.step>=SECURITY_FIELD_CHECKPOINT?'Entrance lanes: 3/3 props · inspect':'Entrance lanes: two line-up gates and turnstile · inspect';
    const fair=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-fairground"]')!;fair.hidden=this.step!==FAIR_FIELD_CHECKPOINT-1&&this.step!==FAIR_FIELD_CHECKPOINT&&!this.finished;fair.disabled=!this.ready;fair.textContent=this.step>=FAIR_FIELD_CHECKPOINT?'Funfair: 2/2 scenic rides · inspect':'Funfair: Ferris wheel and dodgems · inspect';
    const touring=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-touring"]')!;
    const bay=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-loading-bay"]')!;
    touring.hidden=bay.hidden=this.step!==TOURING_FIELD_CHECKPOINT-1&&this.step<TOURING_FIELD_CHECKPOINT;
    touring.disabled=bay.disabled=!this.ready;
    touring.textContent=this.step>=TOURING_FIELD_CHECKPOINT?'Artist coach parking: 2/2 · inspect':'Artist tour coach parking · inspect';
    const medical=this.root.querySelector<HTMLElement>('[data-testid="f2f-medical"]')!;medical.hidden=this.step!==MEDICAL_FIELD_CHECKPOINT-1&&this.step!==MEDICAL_FIELD_CHECKPOINT;medical.textContent=this.step>=MEDICAL_FIELD_CHECKPOINT?'Medical scene: 3/3 props placed · game inventory only.':'Medical scene: tent, crew pair and ambulance · included in this welfare build.';
    const parts=this.root.querySelector<HTMLElement>('[data-testid="f2f-parts"]');if(parts)parts.textContent=task?(task.layout.parts.length?task.layout.parts.length+(task.layout.parts.length===1?' piece':' pieces')+' installed in sequence':task.layout.label):'All kit positions complete';
    const hw=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-hardware"]');if(hw){hw.hidden=task?.group.id!=='stage';hw.disabled=!this.ready||this.hardwareChecked||!!this.holding||!!this.assistGroup;const label=hw.querySelector('span');if(label)label.textContent=this.hardwareChecked?'Hardware tin checked · 1/1 game token':'Check hardware tin · 0/1 game token';}
    this.root.dataset.hardwareChecked=String(this.hardwareChecked);
    const bar=this.root.querySelector<HTMLElement>('[data-testid="f2f-progress"]');if(bar)bar.style.width=`${Math.round(this.step/MAX*100)}%`;
    const driveUi=this.root.querySelector<HTMLElement>('[data-testid="f2f-drive"]');if(driveUi)driveUi.hidden=this.holding?.group.id!=='unload';const mc=this.root.querySelector<HTMLElement>('[data-testid="f2f-machine-camera"]');if(mc)mc.hidden=this.holding?.group.id!=='unload';
    const fallback=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-place-control"]');if(fallback){fallback.hidden=!this.holding;fallback.disabled=this.holding?.group.id==='unload'&&this.deliveryFar();fallback.textContent=fallback.disabled?'Drive to landing ring':'Place held kit';}const assist=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-assist"]');if(assist){assist.hidden=!task||task.group.count<2||!!this.holding||this.finished;assist.disabled=!this.ready||!!this.assistGroup||performance.now()<this.busyUntil;assist.textContent=this.assistGroup?'Crew building '+task!.group.label+'…':task?'Crew assist · '+task.group.label+' ('+(task.group.count-task.index+1)+' tasks)':'';}const next=this.root.querySelector<HTMLButtonElement>('[data-testid="f2f-next"]');if(next){const busy=performance.now()<this.busyUntil;next.disabled=this.finished||!this.ready||!!this.holding||!!this.assistGroup||busy;next.textContent=this.finished?'Show is running — the field is alive':!this.ready?(this.loadError||'Loading the 3D festival…'):this.holding?'Kit in hand — tap PLACE HERE':busy?'Crew placing kit…':`Pick up kit · ${task!.layout.label}`;}
    this.root.dataset.stage=this.finished?'show':task?.group.id??'done';this.root.dataset.finished=String(this.finished);this.root.dataset.step=String(this.step);this.root.dataset.assist=String(!!this.assistGroup);
  }
  private tick=()=>{
    if(!this.root.isConnected){cancelAnimationFrame(this.raf);return;}this.raf=requestAnimationFrame(this.tick);
    const now=performance.now(),time=now/1000,dt=Math.min(.35,Math.max(0,time-this.last));if(document.hidden||dt<1/22)return;this.last=time;
    if(!this.renderer||!this.controls||!this.ready)return;
    if(this.busyUntil&&now>=this.busyUntil){this.busyUntil=0;const task=this.current();if(this.assistGroup&&task?.group.id===this.assistGroup){this.advance(task);}else this.render();}
    if(this.finaleAt&&now>=this.finaleAt){if(this.finaleShot===0){this.selectView('lounge');this.finaleAt=now+5300;this.finaleShot++;}else{this.selectView('site');this.finaleAt=0;}}
    if(this.cameraMove){const m=this.cameraMove,u=Math.min(1,(now-m.start)/760),e=u*u*(3-2*u);this.camera.position.lerpVectors(m.from,m.to,e);this.controls.target.lerpVectors(m.focusFrom,m.focusTo,e);if(u===1)this.cameraMove=undefined;this.dirty=true;}
    if(this.visuals.tick(this.scene,dt,time,this.finished)){if(!this.finished)this.renderer.shadowMap.needsUpdate=true;this.dirty=true;}
    if(this.finished)this.root.dataset.showTime=String((Number(this.root.dataset.showTime)||0)+dt);
    this.controls.update();this.camera.updateMatrixWorld();
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(this.marker?.visible){this.marker.scale.setScalar(reduced?1:1+Math.sin(time*5)*.10);this.marker.rotation.z=reduced?0:time*.6;const p=this.marker.position.clone();p.y+=.50;p.project(this.camera);
      if(this.targetButton){const x=p.z<1?Math.max(9,Math.min(91,(p.x*.5+.5)*100)):50,y=p.z<1?Math.max(12,Math.min(88,(-p.y*.5+.5)*100)):42;this.targetButton.hidden=this.holding?.group.id==='unload'&&this.deliveryFar();this.targetButton.style.left=`${x}%`;this.targetButton.style.top=`${y}%`;}
    }
    if(this.hardwareTarget){const p=new T.Vector3(...STAGE_HARDWARE_TIN).add(new T.Vector3(0,.36,0)).project(this.camera);this.hardwareTarget.hidden=this.step!==FIELD_HARDWARE_STEP||this.hardwareChecked||!!this.holding||p.z>=1||Math.abs(p.x)>1||Math.abs(p.y)>1;this.hardwareTarget.style.left=(Math.max(15,Math.min(85,(p.x*.5+.5)*100)))+'%';this.hardwareTarget.style.top=(Math.max(13,Math.min(88,(-p.y*.5+.5)*100)))+'%';}
    if(this.dirty||(!reduced&&this.marker?.visible)||this.cameraMove||this.finished&&!reduced){this.renderer.render(this.scene,this.camera);this.dirty=false;}
  };
  destroy(){cancelAnimationFrame(this.raf);clearTimeout(this.voiceTimer);this.observer?.disconnect();this.controls?.dispose();this.carry?.removeFromParent();for(const cargo of this.truckCargo)cargo.removeFromParent();this.tele?.dispose();this.truck?.dispose();this.visuals.dispose();this.marker?.geometry.dispose();(this.marker?.material as T.Material|undefined)?.dispose();this.renderer?.dispose();this.renderer?.forceContextLoss();this.ac.abort();document.body.classList.remove('has-f2f-job');this.root.remove();}
}

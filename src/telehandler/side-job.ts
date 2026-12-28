import {markCrew} from '../venues/creative-career';
import {JimReactions,telehandlerUnsafeAttempt} from '../game/jim-reactions';
import type {AudioEngine,VoiceDelivery} from '../game/audio';
import {JobSound,MachineSound,SpeedReader} from '../game/job-sound';

import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {KIT_MODEL_URLS} from '../truss/kit-bench';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {instantiateEquipment} from '../render/equipment-models';
import { loadFleetGlb, type FleetGlb } from '../render/fleet-glb';
import { BARRIER_HALF,PALLET_BELOW_SOCKET,TELE_SCENARIOS,TELE_CHALLENGES,FOH_LOADS,FOH_PARK_Z,teleScenario,readTeleProgress,recordTeleProgress,initialJob,move,drive,handlePallet,socket,atLanding, type Pose, type Job } from './job';
import {cabEye,createCab} from './cab';
import {stickAxes,smoothDrive,neutralDrive,PRECISION_FACTORS,type DriveAxes} from './drive-input';
import {disposeSceneResources,releaseBorrowedResources,type Owned} from '../render/dispose-scene';
import './telehandler.css';

type Options={audio:AudioEngine;onExit:()=>void;voice:(cue:'start'|'reach'|'target'|'return'|'foh-brief'|'foh-complete')=>void;stopVoice:()=>void; optionalVoice?:(events:readonly string[])=>VoiceDelivery|null};
const BEDS={yard:'venue.loading_bay',field:'venue.loading_bay',foh:'venue.loading_bay',arena:'venue.arena',night:'venue.night_yard'} as const;
const titles={collect:'01 · Pick up',carry:'02 · Reach and land',retract:'03 · Retract',return:'04 · Return to yard',handover:'04 · Crew handover',complete:'✓ Shift complete'};
const hints={collect:'Steer around the yard and line the low forks up with the pallet. Press Pick up.',carry:'Steer into the yellow approach lane with the boom retracted. Raise above the barrier, extend over it, then lower onto the landing bay.',retract:'Take the forks out of the pallet. As the empty forks approach the barrier, raise them, then retract all the way.',return:'Return the empty machine to the painted bay.',handover:'Both receiving crew are ready. Confirm handover.',complete:'Load landed and boom retracted. Nice one.'};
const keys:Record<string,string>={KeyW:'forward',ArrowUp:'forward',KeyS:'reverse',ArrowDown:'reverse',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyR:'raise',KeyF:'lower',KeyE:'extend',KeyQ:'retract'};
const steps:Record<string,Partial<Pose>>={forward:{z:1.05},reverse:{z:-1.05},raise:{lift:14},lower:{lift:-14},extend:{extension:.34},retract:{extension:-.34}};
const mat=(n:number,roughness=.69)=>new T.MeshStandardMaterial({color:n,roughness});
const metal=mat(0x274252), floorMat=mat(0x707c88), yellow=mat(0xffbf31), black=mat(0x27323d), teal=mat(0x237b89), blue=mat(0x305daa), wood=mat(0xa86a33), lightWood=mat(0xc18a4d), caseBlack=mat(0x172c45), caseEdge=mat(0x9eb5c1);
function box(parent:T.Object3D,w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material){
  const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);parent.add(o);return o;
}
export class TelehandlerSideJob {
  readonly root: HTMLElement;
  private scene=new T.Scene();
  private camera=new T.PerspectiveCamera(53,1,.08,95);
  private contactShadow:T.Mesh|null=null;
  private orbit=.34;private zoom=1;private drag:{id:number;x:number}|null=null;private steerAngle=0;private artToken=0;
  private renderer:T.WebGLRenderer;
  private yard=new T.Group();
  private scenery=new T.Group();
  private pallet=new T.Group();
  private fohLighting=new T.Group();
  private fohTransfer=[0,0];
  private fleet:FleetGlb|null=null;
  private replay:Job=initialJob();
  private scenario=TELE_SCENARIOS[0];
  private progress=readTeleProgress();
  private elapsed=0;
  private reactions=new JimReactions();
  private unsafeAttempt=false;
  private idleSeconds=0;
  private resultAge=0;
  private praisePending=false;
  private nextOptionalAttempt=0;
  private manuallyPaused=false;
  private sound:JobSound;private engine:MachineSound;private speed=new SpeedReader();private heard:Pose=this.replay.pose;private ramTail=0;private ramDown=false;private stalled=false;
  private stickPointer:number|null=null;private axes:DriveAxes={...neutralDrive};private smooth:DriveAxes={...neutralDrive};private precision=false;private motion='stopped';
  private held=new Map<number|string,string>();
  private validAt=new Map<string,number>();
  private readonly observers:ResizeObserver;
  private readonly lifetime=new AbortController();
  private done=false;
  private view:'yard'|'fork'|'side'|'overhead'|'cab'='yard';
  private cab=createCab();private cabLook=0;private cabGlass:T.MeshStandardMaterial[]=[];
  private sceneryShared=new Set<T.Texture>();private borrowed=new Set<Owned>([metal,floorMat,yellow,black,teal,blue,wood,lightWood,caseBlack,caseEdge]);
  private receivers=new T.Group();private pair:T.Group[]=[];private receivingProgress=0;private receivedBarrier=new T.Group();
  private wheel=0;
  private message='';
  private lastDisplayed='';
  private drawPending=true;
  private viewBox:HTMLElement;
  private cuePlayed=new Set<string>();
  constructor(container:HTMLElement,private options:Options){
    this.sound=new JobSound(options.audio);this.engine=new MachineSound(options.audio);this.placeBed();
    this.root=document.createElement('section');
    this.root.className='tele-job';
    this.root.innerHTML=`
     <header class="tele-top"><div><small>LOAD OUT / TELEHANDLER CREW</small><h2 data-tel-title>Over the Barrier</h2></div><button type="button" data-tel-action="exit">Back to Home</button></header>
     <div class="tele-chooser"><label>Challenge <select data-tel-scenario aria-label="Telehandler challenge"></select></label><span data-tel-progress></span></div>
     <div class="tele-body">
      <div class="tele-field" data-tel-field><div class="tele-view-label">9 M TELEHANDLER · <span data-tel-cam>YARD VIEW</span></div><div class="tele-camera-controls"><label><span class="sr-only">Camera angle</span><select data-tel-view aria-label="Camera angle"><option value="yard">Drive / orbit</option><option value="cab">Driver cab</option><option value="fork">Forks</option><option value="side">Side</option><option value="overhead">Overhead</option></select></label><button data-tel-action="cab" type="button" class="tele-cab-shortcut" aria-pressed="false">Cab</button><button data-tel-action="camera" type="button" class="tele-camera">Fork view</button><button type="button" data-tel-action="zoom-in" aria-label="Zoom in">+</button><button type="button" data-tel-action="zoom-out" aria-label="Zoom out">−</button></div></div>
      <aside class="tele-desk">
        <div class="tele-status"><span data-tel-phase></span><strong data-tel-hint></strong><p data-tel-feedback aria-live="polite"></p></div><div class="tele-foh-manifest" data-tel-manifest hidden></div><div class="tele-time"><span data-tel-time>0:00</span><button data-tel-action="pause" aria-label="Pause telehandler" type="button">Ⅱ Pause</button></div>
        <div class="tele-readout"><span>Boom <b data-tel-angle></b></span><span>Reach <b data-tel-reach></b></span><span>Clearance <b data-tel-clear></b></span></div>
        <div class="tele-cockpit" aria-label="Telehandler controls">
          <section class="tele-driver"><div class="tele-control-heading"><strong>DRIVE</strong><span data-tel-motion data-state="stopped">● STOPPED</span></div>
          <div class="tele-stick" data-tel-stick role="group" aria-label="Analogue drive joystick, drag up for forward, down for reverse, left or right to steer">
            <span class="tele-stick-n">▲ FWD</span><span class="tele-stick-s">▼ REV</span><span class="tele-stick-w">L</span><span class="tele-stick-e">R</span><span class="tele-stick-knob" data-tel-knob></span>
          </div></section>
          <section class="tele-boom-panel"><div class="tele-control-heading"><strong>BOOM</strong><button type="button" data-tel-action="precision" aria-pressed="false">Precision</button></div><div class="tele-boom-controls" aria-label="Boom and reach controls">
          <button type="button" data-tel-hold="raise" title="R">▲ Raise</button><button type="button" data-tel-hold="lower" title="F">▼ Lower</button>
          <button type="button" data-tel-hold="extend" title="E">↗ Extend</button><button type="button" data-tel-hold="retract" title="Q">↙ Retract</button>
          </div></section>
        </div><div class="tele-controls" aria-label="Button driving and shift actions">
          <button type="button" data-tel-hold="forward" title="W or up arrow">▲ Forward</button><button type="button" data-tel-hold="reverse" title="S or down arrow">▼ Reverse</button>
          <button type="button" data-tel-hold="left" title="A or left arrow">◀ Left</button><button type="button" data-tel-hold="right" title="D or right arrow">Right ▶</button>
          <button type="button" data-tel-action="pallet" class="tele-pallet">Pick up pallet</button><button type="button" data-tel-action="restart">Restart</button><button type="button" data-tel-action="next" class="tele-next" hidden>Next challenge →</button>
        </div>
        <p class="tele-keyboard">WASD / arrows to drive and steer · R/F lift · E/Q reach · Space pallet · drag yard view to orbit.</p>
      </aside>
     </div>`;
    this.viewBox=this.root.querySelector<HTMLElement>('[data-tel-field]')!;
    this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});
    this.renderer.domElement.setAttribute('aria-label','3D telehandler yard');
    this.viewBox.prepend(this.renderer.domElement);
    this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.shadowMap.enabled=window.innerWidth>=900&&window.devicePixelRatio<2;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.25;
    this.scene.background=new T.Color(0xabc3d2);
    this.scene.fog=new T.Fog(0xb8c9d4,24,47);
    this.scene.add(new T.HemisphereLight(0xf2faff,0x657688,2.5));
    const sun=new T.DirectionalLight(0xffedd1,2.35);sun.position.set(-8,16,-6);sun.castShadow=true;sun.shadow.mapSize.set(512,512);sun.shadow.camera.left=-14;sun.shadow.camera.right=14;sun.shadow.camera.top=15;sun.shadow.camera.bottom=-12;sun.shadow.normalBias=.035;this.scene.add(sun,this.yard);
    this.yard.add(this.scenery);this.buildYard();
    const shade=document.createElement('canvas');shade.width=64;shade.height=64;const ctx=shade.getContext('2d')!;
    const gradient=ctx.createRadialGradient(32,32,8,32,32,32);gradient.addColorStop(0,'rgba(8,15,22,.37)');gradient.addColorStop(1,'rgba(8,15,22,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
    const map=new T.CanvasTexture(shade);this.contactShadow=new T.Mesh(new T.PlaneGeometry(3.8,5.6),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));this.contactShadow.rotation.x=-Math.PI/2;this.contactShadow.position.y=.027;this.yard.add(this.contactShadow);
    this.updateChooser();
    container.append(this.root);
    this.observers=new ResizeObserver(()=>this.resize());this.observers.observe(this.viewBox);
    this.bind();
    this.renderHud();
    this.setMessage('Loading the 9 m telehandler…');
    void loadFleetGlb('T9').then(fleet=>{
      if(this.done){fleet.dispose();return;}
      if(!fleet.node('ForkSocket')||!fleet.node('BoomElevation')||!fleet.node('AttachmentTilt')){fleet.dispose();throw Error('The T9 fork rig is unavailable');}
      this.fleet=fleet;
      fleet.root.traverse(o=>{if(o instanceof T.Mesh){for(const m of Array.isArray(o.material)?o.material:[o.material])if(m instanceof T.MeshStandardMaterial&&m.name==='glass'&&!this.cabGlass.includes(m))this.cabGlass.push(m);}});
      fleet.root.add(this.cab.root);this.setView(this.view);fleet.root.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});this.yard.add(fleet.root);this.setMessage(this.replay.message);this.drawPending=true;this.cue('start');this.renderHud();
    }).catch(()=>{if(!this.done){this.setMessage('The telehandler model did not load. Go back and try again.');this.renderHud();}});
    this.resize();
  }
  private bind() {
    const signal=this.lifetime.signal;
    const canvas=this.renderer.domElement;
    canvas.addEventListener('pointerdown',e=>{if(this.view!=='yard'&&this.view!=='cab')return;this.drag={id:e.pointerId,x:e.clientX};try{canvas.setPointerCapture(e.pointerId);}catch{}},{signal});
    canvas.addEventListener('pointermove',e=>{if(this.drag?.id!==e.pointerId)return;if(this.view==='cab')this.cabLook=T.MathUtils.clamp(this.cabLook+(e.clientX-this.drag.x)*.007,-.42,.42);else this.orbit+=(e.clientX-this.drag.x)*.008;this.drag.x=e.clientX;this.drawPending=true;},{signal});
    for(const event of ['pointerup','pointercancel','lostpointercapture'] as const)canvas.addEventListener(event,e=>{if(this.drag?.id===e.pointerId)this.drag=null;},{signal});
    canvas.addEventListener('wheel',e=>{if(this.view!=='yard')return;e.preventDefault();this.zoom=T.MathUtils.clamp(this.zoom*Math.exp(e.deltaY*.001),.66,1.6);this.drawPending=true;},{signal,passive:false});

    this.root.addEventListener('click',e=>{
      const hit=(e.target as Element).closest<HTMLButtonElement>('button');if(!hit)return;
      const action=hit.dataset.telAction;
      if(action==='exit'){this.neutralize();this.options.onExit();}
      else if(action==='restart')this.restart();
      else if(action==='pause'){this.manuallyPaused=!this.manuallyPaused;this.neutralize();this.renderHud();}
      else if(action==='precision'){this.precision=!this.precision;this.renderHud();}
      else if(action==='next'){const index=TELE_CHALLENGES.findIndex(s=>s.id===this.scenario.id);this.chooseScenario(TELE_CHALLENGES[(index+1)%TELE_CHALLENGES.length].id);}
      else if(action==='cab')this.setView(this.view==='cab'?'yard':'cab');
      else if(action==='camera')this.setView(this.view==='fork'?'yard':'fork');
      else if(action==='zoom-in'||action==='zoom-out'){if(this.view!=='yard'&&this.view!=='cab')this.setView('yard');this.zoom=T.MathUtils.clamp(this.zoom*(action==='zoom-in'?.83:1.2),.62,1.6);this.drawPending=true;}
      else if(action==='pallet'){this.interact();}
      else if(hit.dataset.telHold&&e.detail===0){this.step(hit.dataset.telHold,.2);}
    },{signal});
    this.root.addEventListener('change',e=>{const el=e.target as HTMLSelectElement;if(el.matches('[data-tel-scenario]'))this.chooseScenario(el.value);if(el.matches('[data-tel-view]')){this.setView(el.value as typeof this.view);this.root.focus({preventScroll:true});}},{signal});
    const stick=this.field('[data-tel-stick]');
    stick.addEventListener('pointerdown',e=>{
      if(e.button!==0||this.stickPointer!==null||!this.canOperate())return;
      e.preventDefault();this.stickPointer=e.pointerId;
      try{stick.setPointerCapture(e.pointerId);}catch{}
      this.updateStick(e);
    },{signal});
    stick.addEventListener('pointermove',e=>{if(this.stickPointer===e.pointerId){e.preventDefault();this.updateStick(e);}},{signal});
    this.root.addEventListener('pointerdown',e=>{
      const hit=(e.target as Element).closest<HTMLButtonElement>('[data-tel-hold]');
      const act=hit?.dataset.telHold;if(!hit||!act||hit.disabled||e.button!==0)return;
      try{hit.setPointerCapture(e.pointerId);}catch{/* capture is optional */}
      this.step(act,.11);this.held.set(e.pointerId,act);
    },{signal});
    for(const event of ['pointerup','pointercancel','lostpointercapture'] as const)window.addEventListener(event,e=>{
      if(event==='pointercancel'){this.neutralize();return;}
      this.held.delete(e.pointerId);
      if(this.stickPointer===e.pointerId)this.releaseStick();
      if(this.stickPointer===null&&!this.hasDriveButtons())this.stopMotion();
    },{signal});
    window.addEventListener('blur',()=>this.neutralize(),{signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.neutralize();},{signal});
    window.addEventListener('keydown',e=>{
      if((e.target as Element|null)?.matches('select,input')&&e.code!=='Escape')return;
      if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat){this.manuallyPaused=!this.manuallyPaused;this.neutralize();this.renderHud();}return;}
      const act=keys[e.code];
      if(act){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat&&this.canOperate()){this.step(act,.10);this.validAt.set(e.code,performance.now()+210);this.held.set(e.code,act);}}
      if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)this.interact();}
    },{signal,capture:true});
    window.addEventListener('keyup',e=>{this.held.delete(e.code);this.validAt.delete(e.code);if(this.stickPointer===null&&!this.hasDriveButtons())this.stopMotion();},{signal});
  }
  private canOperate(){return Boolean(this.fleet)&&!this.done&&!this.manuallyPaused&&this.replay.phase!=='complete'&&this.replay.phase!=='handover';}
  private hasDriveButtons(){return [...this.held.values()].some(a=>['forward','reverse','left','right'].includes(a));}
  private updateStick(e:PointerEvent){
    if(!this.canOperate()){this.releaseStick();return;}
    const bounds=this.field('[data-tel-stick]').getBoundingClientRect(),r=Math.min(bounds.width,bounds.height)*.38;
    this.axes=stickAxes(e.clientX-bounds.left-bounds.width/2,e.clientY-bounds.top-bounds.height/2,r);
    const knob=this.field('[data-tel-knob]');
    knob.style.transform='translate(calc(-50% + '+(this.axes.steer*r)+'px),calc(-50% + '+(-this.axes.throttle*r)+'px))';
    this.root.dataset.stick=[this.axes.throttle.toFixed(3),this.axes.steer.toFixed(3)].join(',');
    if(!this.axes.throttle&&!this.axes.steer){this.smooth={...neutralDrive};this.stopMotion();}
  }
  private setMotion(motion:string){
    if(this.motion===motion&&this.root.dataset.motion===motion)return;
    this.motion=motion;this.root.dataset.motion=motion;
    const node=this.field('[data-tel-motion]');node.dataset.state=motion;node.textContent=motion==='forward'?'▲ FORWARD':motion==='reverse'?'▼ REVERSE':motion==='blocked'?'● BLOCKED':motion==='steer'?'↔ STEERING':'● STOPPED';
  }
  private stopMotion(){if(this.steerAngle){this.steerAngle=0;this.drawPending=true;}this.setMotion('stopped');}
  private releaseStick(){
    const id=this.stickPointer;this.stickPointer=null;this.axes={...neutralDrive};this.smooth={...neutralDrive};
    this.root.dataset.stick='0.000,0.000';this.field('[data-tel-knob]').style.transform='translate(-50%,-50%)';
    if(id!==null){const s=this.field('[data-tel-stick]');if(s.hasPointerCapture(id))s.releasePointerCapture(id);}
    this.stopMotion();
  }
  private neutralize(){this.held.clear();this.validAt.clear();this.releaseStick();}
  private field(sel:string){return this.root.querySelector<HTMLElement>(sel)!;}
  private setMessage(text:string){if(text)this.message=text;}
  private cue(c:'start'|'reach'|'target'|'return'|'foh-brief'|'foh-complete'){
    if(this.cuePlayed.has(c))return;
    this.cuePlayed.add(c);this.options.voice(c==='start'&&this.scenario.surface==='foh'?'foh-brief':c);
  }
  private setJob(next:Job) {
    const old=this.replay;
    this.replay=next;
    if(next.phase===old.phase&&telehandlerUnsafeAttempt(next.message))this.unsafeAttempt=true;
    if(next.message&&next.message!==old.message)this.setMessage(next.message);
    if(next.phase==='complete'&&old.phase!=='complete'){this.praisePending=!this.unsafeAttempt;this.resultAge=0;this.nextOptionalAttempt=0;if(this.scenario.surface==='foh'){this.options.stopVoice();this.cue('foh-complete');}markCrew('Telehandler');recordTeleProgress(this.scenario.id,this.elapsed);this.progress=readTeleProgress();this.updateChooser();}if(next.phase!==old.phase){this.neutralize();this.drawPending=true;}
    if(next.phase==='carry'&&old.phase==='collect')this.sound.hit('machine.forks_in',.95);
    if(next.phase==='retract'&&old.phase==='carry'){this.sound.hit('machine.forks_out',.8);this.sound.land(this.scenario.cargo==='mojo'?'steeldeck':'pallet',.9);}
    if(next.cue&&next.cue!==old.cue)this.cue(next.cue);
    if(next.pose!==old.pose){
      const dz=next.pose.z-old.pose.z,dx=(next.pose.x??0)-(old.pose.x??0);this.wheel-=Math.hypot(dx,dz)*Math.sign(dx*Math.sin(next.pose.heading??0)+dz*Math.cos(next.pose.heading??0))/.53;
      if(Math.abs(dx)+Math.abs(dz)+Math.abs((next.pose.heading??0)-(old.pose.heading??0))+Math.abs(next.pose.lift-old.pose.lift)+Math.abs(next.pose.extension-old.pose.extension)>1e-6)this.drawPending=true;
    }
    this.renderHud();
  }
  private interact(){if(!this.fleet||this.manuallyPaused)return;this.setJob(handlePallet(this.replay));if(this.replay.phase==='retract')this.root.focus({preventScroll:true});}
  private step(action:string,dt:number){
    if(!this.fleet||this.done||this.manuallyPaused||this.replay.phase==='complete'||this.replay.phase==='handover')return;
    if(['forward','reverse','left','right'].includes(action)){
      this.driveStep(action==='forward'?1:action==='reverse'?-1:0,action==='left'?-1:action==='right'?1:0,dt);return;
    }
    const v=steps[action];if(!v)return;dt*=this.precision?PRECISION_FACTORS.precision:PRECISION_FACTORS.normal;
    const s=this.replay.pose;
    this.setJob(move(this.replay,{z:s.z+(v.z??0)*dt,lift:s.lift+(v.lift??0)*dt,extension:s.extension+(v.extension??0)*dt}));
  }
  private driveStep(throttle:number,steer:number,dt:number){
    if(!this.fleet||this.done||this.manuallyPaused||this.replay.phase==='complete'||this.replay.phase==='handover')return;
    this.steerAngle=steer*.42;
    const prev=this.replay.pose,next=drive(this.replay,throttle,steer,dt*(this.precision?PRECISION_FACTORS.precision:PRECISION_FACTORS.normal));
    const moved=Math.hypot(next.pose.z-prev.z,(next.pose.x??0)-(prev.x??0))>1e-7;
    this.setMotion(moved?(throttle<0?'reverse':'forward'):'blocked');this.setJob(next);this.drawPending=true;
  }
  private placeBed(){this.options.audio.setAmbience(BEDS[this.scenario.surface],{fade:.6,volume:.8});}
  /** Engine and rams follow the machine on screen, never the button. */
  private soundTick(dt:number){
    const phase=this.replay.phase,on=Boolean(this.fleet)&&!this.manuallyPaused&&phase!=='complete'&&phase!=='handover',p=this.replay.pose,q=this.heard;this.heard=p;this.sound.pause(this.manuallyPaused);
    if(!on){if(this.engine.running){this.stalled=this.manuallyPaused;this.engine.stop(!this.manuallyPaused);}this.speed.reset();this.ramTail=0;return;}
    if(!this.engine.running){this.engine.start(!this.stalled);this.stalled=false;}
    const top=2.05,h=p.heading??0,metres=((p.x??0)-(q.x??0))*Math.sin(h)+(p.z-q.z)*Math.cos(h),lift=p.lift-q.lift,reach=p.extension-q.extension;
    this.engine.drive(dt,this.speed.read(dt,T.MathUtils.clamp(metres,-top*dt,top*dt)),top,lift>.001);
    if(Math.abs(lift)>.001){this.ramTail=.14;this.ramDown=lift<0;this.engine.hydraulics(lift>0?1:.8,'');}
    else if(Math.abs(reach)>.0001){this.ramTail=.14;this.ramDown=reach<0;this.engine.hydraulics(reach>0?1:.84,'','machine.boom_extend');}
    // A held key moves one step, waits, then runs on: that wait is not the ram stopping.
    else if([...this.validAt.values()].some(at=>performance.now()<at+60)){/* keep the ram running */}
    else if(this.ramTail>0&&(this.ramTail-=dt)<=0)this.engine.hydraulics(null,this.ramDown&&p.lift<.05&&p.extension<.025?'machine.lift_stop':p.extension<.025&&this.ramDown?'machine.boom_retract':'machine.hydraulic_release');
  }
  private restart(){
    this.sound.pause(false);this.sound.hush();this.engine.stop(false);this.stalled=false;this.speed.reset();
    this.neutralize();this.options.stopVoice();this.cuePlayed.clear();this.fohTransfer=[0,0];this.receivingProgress=0;this.cabLook=0;this.replay=initialJob(this.scenario.id);this.manuallyPaused=false;this.elapsed=0;this.reactions.reset();this.unsafeAttempt=false;this.idleSeconds=0;this.resultAge=0;this.praisePending=false;this.nextOptionalAttempt=0;this.setMessage(this.replay.message);
    this.heard=this.replay.pose;this.wheel=0;this.steerAngle=0;this.orbit=.34;this.zoom=1;this.drawPending=true;if(this.fleet)this.cue('start');this.renderHud();
  }
  private updateChooser(){const select=this.root.querySelector<HTMLSelectElement>('[data-tel-scenario]')!;select.replaceChildren();for(const s of TELE_CHALLENGES){const o=document.createElement('option');o.value=s.id;o.textContent=(this.progress[s.id]?'✓ ':'')+s.title;select.append(o);}select.value=this.scenario.id;this.field('[data-tel-title]').textContent=this.scenario.title;this.field('[data-tel-progress]').textContent=Object.keys(this.progress).length+' / '+TELE_CHALLENGES.length+' complete';}
  private chooseScenario(id:string){const s=teleScenario(id);if(s.id===this.scenario.id)return;this.scenario=s;this.placeBed();this.freeScenery();this.scenery.clear();this.pallet=new T.Group();this.fohLighting=new T.Group();this.receivers=new T.Group();this.pair=[];this.receivedBarrier=new T.Group();this.buildYard();this.updateChooser();this.restart();this.setMessage(s.description);this.renderHud();this.root.focus({preventScroll:true});}
  private freeScenery(){disposeSceneResources(this.scenery,new Set<T.Material|T.Texture>([metal,floorMat,yellow,black,teal,blue,wood,lightWood,caseBlack,caseEdge,...this.sceneryShared]));this.sceneryShared.clear();}
  private setView(view:typeof this.view){this.view=view;this.field('[data-tel-cam]').textContent=view==='fork'?'FORK VIEW':view==='yard'?'YARD VIEW':view==='side'?'SIDE VIEW':view==='cab'?'DRIVER CAB':'OVERHEAD';this.root.dataset.camera=view;this.cab.root.visible=view==='cab';for(const m of this.cabGlass){m.transparent=view==='cab';m.opacity=view==='cab'?.09:1;m.depthWrite=view!=='cab';m.needsUpdate=true;}this.root.querySelector<HTMLButtonElement>('[data-tel-action=cab]')!.setAttribute('aria-pressed',String(view==='cab'));const b=this.root.querySelector<HTMLButtonElement>('[data-tel-action=camera]')!;b.textContent=view==='fork'?'Yard view':'Fork view';b.setAttribute('aria-pressed',String(view==='fork'));this.root.querySelector<HTMLSelectElement>('[data-tel-view]')!.value=view;this.drawPending=true;}
  private renderHud(){
    const p=this.replay.pose,s=socket(p), phase=this.replay.phase;
    this.field('[data-tel-phase]').textContent=titles[phase];
    const foh=this.scenario.surface==='foh',delivered=this.replay.delivered??0;
    const alignedForDrop=foh&&phase==='carry'&&atLanding(p,this.scenario);
    this.field('[data-tel-hint]').textContent=alignedForDrop?'Upper receiving bay aligned. Set down the case.':foh&&phase==='collect'?'Collect the '+FOH_LOADS[delivered].label.toLowerCase()+' for the upper deck.':foh&&phase==='complete'?'Both FOH departments have their kit. Handover complete.':hints[phase];
    const manifest=this.field('[data-tel-manifest]');manifest.hidden=!foh;if(foh){manifest.textContent=FOH_LOADS.map((load,i)=>(i<delivered?'✓ ':'○ ')+load.label).join('  |  ');this.root.dataset.delivered=String(delivered);}else delete this.root.dataset.delivered;
    this.field('[data-tel-angle]').textContent=p.lift.toFixed(0)+'°';
    this.field('[data-tel-reach]').textContent=Math.round(p.extension*100)+'%';
    this.field('[data-tel-clear]').textContent=phase==='carry'?(s.y-PALLET_BELOW_SOCKET>this.scenario.barrierTop+.035?'Above barrier':'Below barrier'):'—';
    const feedback=alignedForDrop?'Ready for the upper-deck handover.':this.message;if(this.lastDisplayed!==feedback){this.field('[data-tel-feedback]').textContent=feedback;this.lastDisplayed=feedback;}
    this.root.dataset.phase=phase;this.root.dataset.scenario=this.scenario.id;this.root.dataset.paused=String(this.manuallyPaused);
    this.root.dataset.ready=String(Boolean(this.fleet));
    this.root.dataset.precision=String(this.precision);
    const slow=this.root.querySelector<HTMLButtonElement>('[data-tel-action=precision]')!;slow.setAttribute('aria-pressed',String(this.precision));slow.textContent=this.precision?'✓ Precision':'Precision';
    this.field('[data-tel-stick]').setAttribute('aria-disabled',String(!this.canOperate()));
    this.setMotion(this.motion);
    this.root.dataset.pose=[p.z.toFixed(3),p.lift.toFixed(3),p.extension.toFixed(3),(p.x??0).toFixed(3),(p.heading??0).toFixed(3)].join(',');
    const pallet=this.root.querySelector<HTMLButtonElement>('[data-tel-action="pallet"]')!;
    pallet.textContent=phase==='collect'?'Pick up pallet':phase==='handover'?'Confirm handover':foh&&phase==='return'?'Return to bay':foh&&phase==='complete'?'Delivered':'Set down pallet';
    pallet.disabled=!this.fleet||this.manuallyPaused||phase==='retract'||phase==='return'||phase==='complete';
    const pause=this.root.querySelector<HTMLButtonElement>('[data-tel-action=pause]')!;pause.textContent=this.manuallyPaused?'▶ Resume':'Ⅱ Pause';pause.setAttribute('aria-pressed',String(this.manuallyPaused));pause.setAttribute('aria-label',this.manuallyPaused?'Resume telehandler':'Pause telehandler');this.field('[data-tel-time]').textContent=Math.floor(this.elapsed/60)+':'+String(Math.floor(this.elapsed%60)).padStart(2,'0')+(this.progress[this.scenario.id]?' · best '+Math.round(this.progress[this.scenario.id].best)+'s':'');this.field('[data-tel-action=next]').hidden=phase!=='complete';
    for(const button of this.root.querySelectorAll<HTMLButtonElement>('[data-tel-hold]'))button.disabled=!this.fleet||this.manuallyPaused||phase==='complete'||phase==='handover';
  }
  private buildYard(){
    const g=this.scenery,c=this.scenario;
    this.scene.background=new T.Color(c.surface==='night'?0x15233c:c.surface==='field'||c.surface==='foh'?0xb7dcf2:0xabc3d2);
    const ground=box(g,42,.13,49,0,-.09,3,c.surface==='field'||c.surface==='foh'?mat(0x77875d):floorMat);ground.receiveShadow=true;
    const lane=mat(c.surface==='field'||c.surface==='foh'?0x606967:0x526270);box(g,3.3,.018,21,0,-.013,1,lane);
    for(const x of [-6.8,6.8])box(g,.095,.013,22,x,.004,1,yellow);
    // Road and loading lane surface detail, using small non-blocking painted marks.
    for(let z=-8;z<12;z+=1.7){for(const x of [-5.25,5.25])box(g,.06,.007,.65,x,.005,z,mat(0xdac77c));}

    for(const x of [-1.42,1.42]) {
      for(let z=-3;z<11;z+=.8)box(g,.046,.006,.52,x,0,z,yellow);
      box(g,.06,.008,1.32,x,0,c.stop-.08,mat(0xffe46b));
    }
    box(g,2.94,.009,.13,0,.003,c.stop,yellow);
    const rings=new T.Mesh(new T.RingGeometry(.54,.67,36),new T.MeshBasicMaterial({color:0x72fbb2,side:T.DoubleSide}));rings.rotation.x=-Math.PI/2;rings.position.set(-.16,.018,c.pickup);g.add(rings);

    for(const x of [-1.27,1.27]){
      box(g,.08,.072,.08,x,.041,c.pickup,teal);
      box(g,.08,.072,.08,x,.041,c.target,blue);
    }
    box(g,2.94,c.barrierTop,.46,0,c.barrierTop/2,c.barrier,metal);
    box(g,3.04,.063,.51,0,c.barrierTop-.032,c.barrier,yellow);
    for(let i=-6;i<=6;i++) box(g,.102,.060,.025,i*.22,.53,c.barrier-BARRIER_HALF-.006,i%2?yellow:black);
    for(const x of [-1.34,1.34]) box(g,.25,.14,.72,x,.07,c.barrier,metal);
    if(c.surface==='foh')this.buildFohDeck(g,c);
    else {box(g,2.23,c.targetTop,.96,0,c.targetTop/2,c.target,metal);
    box(g,2.34,.068,1.38,0,c.targetTop-.034,c.target,blue);}
    box(g,1.25,.006,.78,-.16,c.targetTop+.004,c.target,teal);
    for(const x of [-.96,.79]) for(const z of [c.target-.46,c.target+.46])box(g,.14,.16,.14,x,c.targetTop+.075,z,yellow);
    for(const x of [-7.8,7.8])for(let z=-9;z<14;z+=2){
      box(g,.10,1.37,.10,x,.685,z,metal);
      box(g,.04,.056,1.98,x,1.32,z+.98,metal);
      box(g,.04,.052,1.98,x,.52,z+.98,metal);
    }
    box(g,.75,1.03,12,-8.55,.52,3,mat(0x4f6770));
    for(let z=-2;z<=8;z+=2.5){
      box(g,1.25,1.1,1.95,8.7,.56,z,z%2?mat(0x4f7480):mat(0x577d91));
      for(let k=0;k<4;k++)box(g,.018,.88,.025,8.065,.54,z-.65+.4*k,metal);
    }
    if(c.surface==='field'||c.surface==='foh'){
      for(let i=-2;i<12;i++){box(g,3.2,.033,.965,0,.005,i,mat(c.cargo==='mojo'?0xc2b69a:0x7b8184));if(c.cargo==='mojo'){for(const x of [-1.47,1.47])box(g,.16,.038,.14,x,.012,i+.44,metal);for(const x of [-.8,0,.8])box(g,.013,.007,.84,x,.026,i,mat(0xa4997e));}}
      for(const [x,z,color] of [[-10,6,0xf5cc57],[10,8,0x7caee0],[-10,12,0xc96b4b]] as [number,number,number][]){const roof=new T.Mesh(new T.ConeGeometry(2.1,1.25,4),mat(color));roof.rotation.y=Math.PI/4;roof.position.set(x,3.1,z);g.add(roof);box(g,2.7,2.45,2.7,x,1.2,z,mat(0xe0ded1));}
    }else if(c.surface==='arena'){box(g,20,8,.24,0,4,13,mat(0x586b84));for(const x of [-8,-4,0,4,8])box(g,.25,8,.25,x,4,12.8,metal);}
    else if(c.surface==='night'){for(const x of [-8.6,8.6]){box(g,.14,5,.14,x,2.5,8,metal);box(g,1.1,.27,.25,x,4.8,8,yellow);const lamp=new T.PointLight(0xffe4aa,30,16);lamp.position.set(x,4.6,8);g.add(lamp);}}
    const p=this.pallet;g.add(p);
    if(c.cargo==='mojo'){this.buildReceivers(g,c);this.buildMojoBackdrop(g,c);}
    // Reuse real in-game kit and site equipment; these props sit outside the driving area.
    const token=++this.artToken;
    if(c.surface==='field'||c.surface==='night'||c.surface==='foh'){
      this.addArt('crew-office-cabin',g,9.7,0,-3.5,0,token);
      this.addArt('power-generator-trailer',g,-9.7,0,-3.2,Math.PI/2,token);
    }else if(c.surface==='arena'){
      for(const x of [-9.5,9.5])this.addArt('festival-ballast',g,x,0,8,0,token);
    }
    g.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});
    const art=new T.Group();p.add(art);
    if(c.surface==='foh'){g.add(this.fohLighting);this.buildFohPallet(p,'foh-sound-desk-case',token);this.buildFohPallet(this.fohLighting,'foh-lighting-desk-case',token);}
    else if(c.cargo==='mojo'){this.addArt('mojo-transport-stillage',art,0,.02,0,0,token,[.96,.60,.82]);}
    else if(c.cargo==='trackway'){this.addArt('flooring-heavy-pallet-loaded',art,0,.02,0,0,token,[.96,.60,.82]);}
    else if(c.cargo==='ballast'){for(const x of [-.34,0,.34])box(p,.13,.10,.82,x,.05,0,wood);for(let z=-.36;z<=.38;z+=.18)box(p,.96,.04,.14,0,.116,z,lightWood);this.addArt('festival-ballast',art,0,.13,0,0,token,[.9,.58,.74]);}
    else{
      const model=instantiateEquipment(c.cargo==='rack'?'touring_rack':'flight_large',true);
      model.traverse(o=>{if(o instanceof T.Mesh){for(const m of Array.isArray(o.material)?o.material:[o.material])for(const v of Object.values(m))if(v instanceof T.Texture){this.sceneryShared.add(v);this.borrowed.add(v);}o.geometry=o.geometry.clone();o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();}});
      for(const x of [-.34,0,.34])box(p,.13,.10,.82,x,.050,0,wood);
      for(let z=-.36;z<=.38;z+=.18)box(p,.96,.04,.14,0,.116,z,lightWood);
      this.fitArt(model,art,[.88,.64,.70],.14);
    }
    // Existing procedural fallback is hidden when approved models arrive.


  }
  private buildMojoBackdrop(g:T.Group,c:typeof this.scenario){
    const frame=mat(0x8b969a),dark=mat(0x20262d),stageZ=c.target+4.9;
    box(g,9,.36,3.8,0,.18,stageZ,dark);box(g,9.3,.12,4.2,0,4.1,stageZ,dark);
    box(g,8.7,3.65,.08,0,2.25,stageZ+1.8,dark);
    for(const x of [-4.35,4.35])for(const z of [stageZ-1.85,stageZ+1.85]){
      for(const dx of [-.12,.12])for(const dz of [-.12,.12])box(g,.045,4,.045,x+dx,2,z+dz,frame);
      for(let y=.2;y<4;y+=.4){const b=box(g,.035,.45,.04,x,y,z-.12,frame);b.rotation.z=y% .8>.4?.56:-.56;}
    }
    for(const x of [-3.9,3.9])for(let i=0;i<3;i++)this.addArt('pa-flown-array-box',g,x,1.8+i*.45,stageZ-1.99,Math.PI,this.artToken+1,[.77,.45,.65]);
    for(const [x,z] of [[-8,14],[-5.8,18],[-1,19],[5,19],[8,14],[12,16],[-12,17]]){
      box(g,.29,3.6,.29,x,1.8,z,mat(0x685747));
      for(const [dx,dy,dz,r] of [[0,4.6,0,1.85],[-1,4.2,.5,1.35],[1,4.3,-.3,1.45],[.2,5.85,.1,1.4]]){
        const crown=new T.Mesh(new T.IcosahedronGeometry(r,1),mat(dy>5?0x66834b:0x567344));crown.position.set(x+dx,dy,z+dz);g.add(crown);
      }
    }
  }
  private buildReceivers(g:T.Group,c:typeof this.scenario){
    g.add(this.receivers,this.receivedBarrier);this.receivedBarrier.visible=false;
    const vest=mat(0xbde43d),skin=mat(0xb88361),trousers=mat(0x27343b),reflect=mat(0xd8e4d9);
    for(const x of [-1.7,1.7]){
      const person=new T.Group();person.position.set(x,0,c.target+.8);person.rotation.y=Math.PI;this.receivers.add(person);this.pair.push(person);
      box(person,.39,.55,.24,0,1.12,0,vest);box(person,.41,.07,.26,0,.98,0,reflect);
      for(const side of [-1,1]){box(person,.07,.41,.25,side*.22,1.23,.10,trousers).rotation.x=-.7;box(person,.10,.12,.13,side*.22,1.07,.26,skin);box(person,.14,.7,.16,side*.105,.52,0,trousers);box(person,.16,.13,.29,side*.105,.09,.035,black);}
      const head=new T.Mesh(new T.SphereGeometry(.13,12,8),skin);head.position.set(0,1.54,0);person.add(head);
      const helmet=new T.Mesh(new T.SphereGeometry(.145,12,8,0,Math.PI*2,0,Math.PI*.58),mat(0xf1ede0));helmet.position.set(0,1.61,0);person.add(helmet);
    }
    this.receivedBarrier.position.set(0,c.targetTop,c.target);
    this.addArt('mojo-front-barrier',this.receivedBarrier,0,0,0,0,this.artToken+1,[1.3,1.27,.85]);
    for(const x of [-3,3])this.addArt('mojo-front-barrier',g,x,0,c.target+.7,0,this.artToken+1,[1.3,1.27,.85]);
  }
  private buildFohPallet(p:T.Group,id:string,token:number){
    for(const x of [-.34,0,.34])box(p,.13,.10,.82,x,.05,0,wood);
    for(let z=-.36;z<=.38;z+=.18)box(p,.96,.04,.14,0,.116,z,lightWood);
    // Match the catalogue: the actual supplied sound and lighting desk transport GLBs.
    this.addArt(id,p,0,.14,0,0,token,[.88,.36,.70]);
  }
  private buildFohDeck(g:T.Group,c:typeof this.scenario){
    // Scene proportions are fictional visual art, not specifications for a scaffold.
    const frame=mat(0x93a7b3),deck=mat(0x485661),roof=mat(0x172b42),trim=mat(0xffd775);
    const midZ=c.target+1.65,backZ=c.target+3.9,frontZ=c.target-.70;
    box(g,6.2,.14,4.6,0,.06,midZ,deck);
    box(g,6.2,.20,4.6,0,c.targetTop-.10,midZ,deck);
    box(g,6.7,.23,4.9,0,5.35,midZ,roof);
    for(const x of [-3.04,3.04])for(const z of [frontZ,midZ,backZ]){
      box(g,.13,5.2,.13,x,2.6,z,frame);
      box(g,.36,.08,.36,x,.04,z,metal);
    }
    // Side frame rails and diagonal braces leave the clearly marked upper loading bay visible.
    for(const x of [-3.04,3.04]){
      for(const y of [1.05,2.9,3.75,4.8])box(g,.075,.075,4.6,x,y,midZ,frame);
      for(const [z1,z2] of [[frontZ,midZ],[midZ,backZ]])for(const y0 of [0.2,3.15]){
        const a=new T.Vector3(x,y0,z1),b=new T.Vector3(x,y0+1.85,z2),delta=b.clone().sub(a),bar=box(g,.07,delta.length(),.07,x,y0+.925,(z1+z2)/2,frame);
        bar.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
      }
    }
    for(const y of [.95,3.92,4.65]) box(g,6.15,.08,.08,0,y,backZ,frame);
    for(const x of [-2.12,2.12])for(const y of [3.60,3.98])box(g,1.78,.076,.076,x,y,frontZ,frame);
    for(const x of [-1.20,1.20])box(g,.10,.92,.10,x,3.49,frontZ,trim);
    box(g,2.34,.06,1.38,0,c.targetTop-.025,c.target,blue);
    // Visible 2D colour-coded storage pads on upper deck, distinct from the receiving bay.
    box(g,1.18,.012,.85,-2,c.targetTop+.008,c.target+1.4,blue);
    box(g,1.18,.012,.85,2,c.targetTop+.008,c.target+1.4,mat(0x8364c1));
    for(const z of [FOH_PARK_Z-1.4,FOH_PARK_Z+1.4]) box(g,2.8,.013,.075,0,.01,z,trim);
    for(const x of [-1.40,1.40])box(g,.075,.012,2.8,x,.01,FOH_PARK_Z,trim);
    // Solid heading plate and contrasting tier sign, readable in the drive camera.
    box(g,5.8,.51,.06,0,5.08,frontZ-.08,roof);
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;const ctx=canvas.getContext('2d');if(ctx){ctx.fillStyle='#172b42';ctx.fillRect(0,0,1024,128);ctx.fillStyle='#ffd775';ctx.font='bold 88px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('FOH / UPPER DECK',512,64);const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;const sign=new T.Mesh(new T.PlaneGeometry(5.65,.48),new T.MeshBasicMaterial({map,side:T.DoubleSide}));sign.position.set(0,5.08,frontZ-.119);sign.rotation.y=Math.PI;sign.name='foh-deck-sign';g.add(sign);}
    // Existing touring consoles sit at the rear, leaving freight bays open.
    const table=mat(0x233346);box(g,2.2,.11,.62,0,1.08,backZ-.4,table);
    for(const x of [-.96,.96])box(g,.075,1.08,.075,x,.54,backZ-.4,frame);
    this.addArt('foh-sound-desk',g,0,1.14,backZ-.4,Math.PI,this.artToken+1,[1.9,.25,.52]);
  }
  private positionFohPallets(job:Job,s:ReturnType<typeof socket>,h:number){
    const c=this.scenario,delivered=job.delivered??0;
    for(const [i,pallet] of [this.pallet,this.fohLighting].entries()){
      const onFork=job.phase==='carry'&&i===delivered;
      const inReceiving=job.phase==='retract'&&i===delivered-1;
      const stagedNext=(i===delivered&&job.phase==='collect');
      const parked=i<delivered&&!inReceiving;
      const t=parked?this.fohTransfer[i]:0;
      if(onFork)pallet.position.set(s.x-.16*Math.cos(h),s.y-PALLET_BELOW_SOCKET,s.z+.16*Math.sin(h));
      else if(inReceiving||parked)pallet.position.set(T.MathUtils.lerp(-.16,i===0?-2:2,t),c.targetTop,T.MathUtils.lerp(c.target,c.target+1.4,t));
      else if(stagedNext)pallet.position.set(-.16,.006,c.pickup);
      else if(i===1&&delivered===1&&job.phase==='return'){const handover=this.fohTransfer[0];pallet.position.set(T.MathUtils.lerp(-4.6,-.16,handover),.006,T.MathUtils.lerp(c.pickup+1.25,c.pickup,handover));}
      else pallet.position.set(-4.6,.006,c.pickup+1.25);
      pallet.rotation.y=onFork?h:0;
    }
  }
  private fitArt(model:T.Object3D,parent:T.Group,fit:[number,number,number],base=0){
    model.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3()),centre=bounds.getCenter(new T.Vector3());
    const wrap=new T.Group();wrap.add(model);model.position.sub(new T.Vector3(centre.x,bounds.min.y,centre.z));
    wrap.scale.set(fit[0]/Math.max(.01,size.x),fit[1]/Math.max(.01,size.y),fit[2]/Math.max(.01,size.z));wrap.position.y=base;parent.add(wrap);
    wrap.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});
  }
  private addArt(id:string,parent:T.Group,x:number,y:number,z:number,heading:number,token:number,fit?:[number,number,number]){
    const url=FESTIVAL_MODEL_URLS[id]??KIT_MODEL_URLS[id as keyof typeof KIT_MODEL_URLS];if(!url)return;
    const placeholder=fit?box(parent,fit[0],fit[1],fit[2],x,y+fit[1]/2,z,metal):null;
    new GLTFLoader().loadAsync(url).then(gltf=>{
      if(this.done||token!==this.artToken){disposeSceneResources(gltf.scene);return;}
      if(placeholder){parent.remove(placeholder);placeholder.geometry.dispose();}
      const root=new T.Group();root.position.set(x,y,z);root.rotation.y=heading;parent.add(root);
      if(fit)this.fitArt(gltf.scene,root,fit);else{gltf.scene.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(gltf.scene);gltf.scene.position.y-=bounds.min.y;root.add(gltf.scene);}
      root.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});this.drawPending=true;
    }).catch(()=>{});
  }
  private resize(){
    const w=Math.max(1,this.viewBox.clientWidth),h=Math.max(1,this.viewBox.clientHeight);
    this.renderer.shadowMap.enabled=w>=850&&window.devicePixelRatio<2;this.renderer.setPixelRatio(Math.min(w<650?1.15:1.5,window.devicePixelRatio||1));
    this.renderer.setSize(w,h,false);this.drawPending=true;
  }
  update(dt:number){
    if(this.done||document.hidden){this.idleSeconds=0;return;}
    if(!this.manuallyPaused&&this.fleet&&this.replay.phase!=='complete'){this.elapsed+=dt;this.field('[data-tel-time]').textContent=Math.floor(this.elapsed/60)+':'+String(Math.floor(this.elapsed%60)).padStart(2,'0')+' · par '+this.scenario.par+'s';}
    if(this.canOperate()&&(this.held.size||this.stickPointer!==null)){
      const now=performance.now(),actions=new Set([...this.held].filter(([k])=>typeof k==='number'||now>=(this.validAt.get(k)??0)).map(([,a])=>a));
      if(this.stickPointer!==null){
        this.smooth=smoothDrive(this.smooth,this.axes,dt);
        const {throttle,steer}=this.smooth;
        if(Math.abs(throttle)>.001)this.driveStep(throttle,steer,dt);
        else if(Math.abs(steer)>.001){this.steerAngle=steer*.42;this.setMotion('steer');this.drawPending=true;}
        else this.stopMotion();
      }else{
        const throttle=Number(actions.has('forward'))-Number(actions.has('reverse')),steer=Number(actions.has('right'))-Number(actions.has('left'));
        if(throttle||steer)this.driveStep(throttle,steer,dt);
        else this.stopMotion();
      }
      for(const a of actions)if(!['forward','reverse','left','right'].includes(a))this.step(a,dt);
    }else this.stopMotion();
    this.soundTick(dt);
    const j=this.replay;
    // Optional speech never replaces or interrupts the original required cues.
    // Only a short, bounded post-completion window can offer the clean praise.
    if(!this.manuallyPaused&&this.options.optionalVoice){
      const play=this.options.optionalVoice;
      if(j.phase==='complete'&&this.praisePending){
        this.resultAge+=dt;
        if(this.resultAge>12)this.praisePending=false;
        else if(this.resultAge>=3&&this.resultAge>=this.nextOptionalAttempt){
          this.nextOptionalAttempt=this.resultAge+1;
          if(this.reactions.plantPraise(!this.unsafeAttempt,this.elapsed+this.resultAge,play))this.praisePending=false;
        }
      }else{
        const safe=this.canOperate()&&j.phase==='collect'&&!this.unsafeAttempt&&j.pose.lift<2&&j.pose.extension<.025&&!this.held.size&&this.stickPointer===null;
        this.idleSeconds=safe?this.idleSeconds+dt:0;
        if(this.elapsed>=this.nextOptionalAttempt&&this.idleSeconds>=35){
          this.nextOptionalAttempt=this.elapsed+5;
          this.reactions.easterIdle({idleSeconds:this.idleSeconds,safe,workAvailable:j.phase==='collect',paused:false,timed:false},this.elapsed,play);
        }
      }
    }else this.idleSeconds=0;
    if(this.scenario.surface==='foh'&&!this.manuallyPaused){for(let i=0;i<2;i++)if((j.delivered??0)>i&&(j.phase!=='retract'||(j.delivered??0)>i+1)&&this.fohTransfer[i]<1){this.fohTransfer[i]=Math.min(1,this.fohTransfer[i]+dt*1.8);this.drawPending=true;if(this.fohTransfer[i]===1)this.sound.land('pallet',.55);}}
    this.sound.loop('jack','kit.pallet_jack',this.scenario.surface==='foh'&&this.fohTransfer.some(t=>t>0&&t<1),{volume:.6});
    if(this.scenario.cargo==='mojo'&&this.replay.phase==='complete'&&this.receivingProgress<1&&!this.manuallyPaused){const was=this.receivingProgress;this.receivingProgress=Math.min(1,was+dt*.75);this.drawPending=true;if(was<.24&&this.receivingProgress>=.24||this.receivingProgress===1)this.sound.land('barrier',.8);}
    if(!this.drawPending)return;
    this.drawPending=false;
    const job=this.replay,p=job.pose,s=socket(p),c=this.scenario;
    if(this.fleet){
      const fleet=this.fleet,angle=p.lift*Math.PI/180;
      fleet.root.position.set(p.x??0,0,p.z);fleet.root.rotation.y=p.heading??0;
      fleet.rotate('BoomElevation','x',-angle);
      for(let i=0;i<2;i++)fleet.translate('Extension_'+i,'z',2.326*p.extension);
      fleet.rotate('AttachmentTilt','x',angle);this.cab.wheel.rotation.z=-this.steerAngle*1.9;
      for(const wheel of fleet.wheels){fleet.rotate(wheel.wheel.name,'x',this.wheel);if(wheel.steer)fleet.rotate(wheel.steer.name,'y',this.steerAngle*(wheel.rear?-.55:1));}
    }
    const h=p.heading??0,px=p.x??0;
    if(this.contactShadow){this.contactShadow.position.set(px,.027,p.z);this.contactShadow.rotation.z=-h;this.contactShadow.visible=!this.renderer.shadowMap.enabled;}
    if(c.surface==='foh')this.positionFohPallets(job,s,h);
    else {this.pallet.position.set(job.phase==='carry'?s.x-.16*Math.cos(h):-.16,job.phase==='collect'?.006:job.phase==='carry'?s.y-PALLET_BELOW_SOCKET:c.targetTop,job.phase==='collect'?c.pickup:job.phase==='carry'?s.z+.16*Math.sin(h):c.target);
    this.pallet.rotation.y=job.phase==='carry'?h:0;}
    if(c.cargo==='mojo'){
      const t=this.receivingProgress,approach=Math.min(1,t/.24),carry=Math.max(0,(t-.24)/.76);
      for(const [i,person] of this.pair.entries()){const side=i?1:-1;person.position.set(side*T.MathUtils.lerp(1.7,.72,approach),0,c.target+.8*(1-approach)+carry*2.65);person.rotation.y=t>.24?-side*Math.PI/2:Math.PI;}
      this.receivedBarrier.visible=t>=.24;this.receivedBarrier.position.set(0,T.MathUtils.lerp(c.targetTop,.04,carry),c.target+carry*2.65);
      this.root.dataset.handover=t>=1?'received':job.phase==='handover'?'awaiting':t>0?'moving':'waiting';
    }else delete this.root.dataset.handover;
    const a=this.viewBox.clientWidth/Math.max(1,this.viewBox.clientHeight);
    this.camera.up.set(0,1,0);this.camera.aspect=a;
    if(this.view==='yard'){
      const o=h+this.orbit,range=(c.surface==='foh'?(a<1?11.8:10.0):(a<1?9.1:8.2))*this.zoom;
      this.camera.position.set(px-Math.sin(o)*range,(c.surface==='foh'?7.8:5.7)*this.zoom,p.z-Math.cos(o)*range);
      this.camera.lookAt(px+Math.sin(h)*2.6,c.surface==='foh'?2.25:1.05,p.z+Math.cos(h)*2.6);
      this.camera.fov=54;
    }else if(this.view==='cab'){
      const eye=cabEye(h,px,p.z,this.cabLook);this.camera.position.copy(eye.position);this.camera.lookAt(eye.target);this.camera.fov=64*this.zoom;
    }else if(this.view==='fork'){
      this.camera.position.set(s.x+Math.cos(h)*1.7-Math.sin(h)*2.4,Math.max(2.35,s.y+1.25),s.z-Math.cos(h)*2.4-Math.sin(h)*1.7);
      this.camera.lookAt(s.x,s.y*.8,s.z+.52*Math.cos(h));this.camera.fov=61;
    }else if(this.view==='side'){
      if(c.surface==='foh'){const centre=(p.z+c.target+1.5)/2;const distance=Math.max(14.6,(c.target+1.5-p.z)*1.42);this.camera.position.set(px+distance,Math.max(7.1,distance*.49),centre-2.3);this.camera.lookAt(px,2.4,centre);this.camera.fov=a<1?68:52;}else{this.camera.position.set(px+12,5.7,p.z+1.8);this.camera.lookAt(px,1.2,p.z+3.2);this.camera.fov=a<1?66:49;}
    }else{
      this.camera.position.set(px,18,p.z+2.8);this.camera.up.set(0,0,-1);this.camera.lookAt(px,0,p.z+2.8);this.camera.fov=49;
    }
    this.camera.updateProjectionMatrix();
    this.root.dataset.cameraOrbit=this.orbit.toFixed(3);this.root.dataset.cabLook=this.cabLook.toFixed(3);this.renderer.render(this.scene,this.camera);
  }
  destroy(){
    if(this.done)return;this.done=true;this.engine.stop(false);this.sound.dispose();this.lifetime.abort();this.observers.disconnect();this.neutralize();this.options.stopVoice();if(this.fleet)this.fleet.dispose();else disposeSceneResources(this.cab.root);
    this.freeScenery();this.scenery.clear();
    if(this.contactShadow)disposeSceneResources(this.contactShadow);this.contactShadow=null;
    this.fleet=null;this.cabGlass=[];this.pair=[];this.drag=null;this.pallet.clear();this.fohLighting.clear();this.receivers.clear();this.receivedBarrier.clear();
    this.yard.clear();disposeSceneResources(this.scene);this.scene.clear();releaseBorrowedResources(this.borrowed);this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();this.root.replaceChildren();this.viewBox.replaceChildren();
  }
}

import {siteLit} from '../render/day-look/site-lit';
import {markCrew} from '../venues/creative-career';
import {JimReactions,type JimImpact} from '../game/jim-reactions';
import type {AudioEngine,VoiceDelivery} from '../game/audio';
import {JobSound,MachineSound} from '../game/job-sound';

import * as T from 'three';
import {keepPicture} from '../render/keep-picture';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {KIT_MODEL_URLS} from '../truss/kit-bench';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {instantiateEquipment} from '../render/equipment-models';
import { loadFleetGlb, type FleetGlb } from '../render/fleet-glb';
import {BARRIER_HALF,FOH_LOADS,FOH_PARK_Z,TELE_CHALLENGES,TELE_SCENARIOS,readTeleProgress,recordTeleProgress,teleScenario,type Phase} from './job';
import {FOH,TeleShift,YARD,yardEnd} from './tele-shift';
import {PALLET,T9,forkHeight,forkPoint,type Load} from './tele-motion';
import {cabEye,createCab} from './cab';
import {BOOM_PAD,DriveControls,NEW_SHOT,driveGauge} from '../plant/drive-controls';
import {GlassControls,PIT_GLASS} from '../plant/glass-controls';
import {at} from '../plant/forklift-motion';
import {PICTURE} from '../plant/picture-time';
import {WayMarker,blendShot,type Shot} from '../plant/platform-view';
import {disposeSceneResources,releaseBorrowedResources,type Owned} from '../render/dispose-scene';
import '../barrier/barrier-shift.css';
import '../barrier/pit-team-shift.css';
import './telehandler.css';
import {setHtml,setText} from '../ui/steady-text';

type Options={audio:AudioEngine;onExit:()=>void;voice:(cue:'start'|'reach'|'target'|'return'|'foh-brief'|'foh-complete')=>void;stopVoice:()=>void; optionalVoice?:(events:readonly string[])=>VoiceDelivery|null};
const BEDS={yard:'venue.loading_bay',field:'venue.loading_bay',foh:'venue.loading_bay',arena:'venue.arena',night:'venue.night_yard'} as const;
const VIEWS=['chase','cab','forks','side','top'] as const;type View=typeof VIEWS[number];
const VIEW_NAMES={chase:'BEHIND',cab:'CAB',forks:'FORKS',side:'SIDE',top:'TOP'} as const;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u,V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const clock=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
/** The shared pad with a boom lever. There is no crew to hand this machine to. */
const PAD=BOOM_PAD.replace(/<button[^>]*data-pt="assist".*?<\/button>/,'');
const mat=(n:number,roughness=.69)=>new T.MeshStandardMaterial({color:n,roughness});
const metal=mat(0x274252), floorMat=mat(0x707c88), yellow=mat(0xffbf31), black=mat(0x27323d), teal=mat(0x237b89), blue=mat(0x305daa), wood=mat(0xa86a33), lightWood=mat(0xc18a4d), caseBlack=mat(0x172c45), caseEdge=mat(0x9eb5c1);
function box(parent:T.Object3D,w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material){
  const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);parent.add(o);return o;
}
/** A timber pallet whose slots are where the tines go in. */
function timber(p:T.Object3D){for(const [x,hx] of PALLET.bearers)box(p,hx*2,PALLET.boards,.82,x,PALLET.boards/2,0,wood);for(let z=-.36;z<=.38;z+=.18)box(p,.96,.04,.14,0,PALLET.boards+.02,z,lightWood);}
/** Telehandler Crew: six deliveries over a barrier, every one driven and
 * reached by hand on the controls all the plant jobs share. */
export class TelehandlerSideJob {
  readonly root: HTMLElement;
  private scene=new T.Scene();
  private camera=new T.PerspectiveCamera(53,1,.08,95);
  private contactShadow:T.Mesh|null=null;
  private artToken=0;
  private renderer:T.WebGLRenderer;
  private yard=new T.Group();
  private scenery=new T.Group();
  /** The machine as it sits, with its nod under braking. */
  private rig=new T.Group();
  private pallets:T.Group[]=[];
  private fohTransfer=[0,0];private bringing=0;
  private fleet:FleetGlb|null=null;
  private scenario=TELE_SCENARIOS[0];
  private shift=new TeleShift(this.scenario);
  private card:'brief'|'pause'|'result'|''='brief';
  private progress=readTeleProgress();
  private elapsed=0;
  private reactions=new JimReactions();
  private idleSeconds=0;
  private resultAge=0;
  private praisePending=false;
  private nextOptionalAttempt=0;
  private sound:JobSound;private engine:MachineSound;private stalled=false;
  private controls:DriveControls;
  private readonly observers:ResizeObserver;
  private readonly lifetime=new AbortController();
  private done=false;
  private view:View='chase';private eye=V(0,5,-12);private target=V(0,1,0);private wanted={eye:V(0,0,0),target:V(0,0,0)};private cut=true;private reach=0;private near=0;private tidied='';private readonly calm:boolean;
  private nod={at:0,speed:0,last:0};
  private cab=createCab();private cabGlass:T.MeshStandardMaterial[]=[];
  private sceneryShared=new Set<T.Texture>();private borrowed=new Set<Owned>([metal,floorMat,yellow,black,teal,blue,wood,lightWood,caseBlack,caseEdge]);
  private receivers=new T.Group();private pair:T.Group[]=[];private receivingProgress=0;private receivedBarrier=new T.Group();
  private landing=new T.Group();private landingMat=new T.MeshBasicMaterial({color:0xffce49,transparent:true,opacity:.9,depthWrite:false});private aimLine:T.Mesh;
  private way:WayMarker;
  private words='';private gauge='';private failed=false;
  private viewBox:HTMLElement;
  private cuePlayed=new Set<string>();
  constructor(container:HTMLElement,private options:Options){
    this.calm=container.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.sound=new JobSound(options.audio);this.engine=new MachineSound(options.audio);this.placeBed();
    this.root=document.createElement('section');
    this.root.className='tele-job bc-shift pit-team';
    this.root.innerHTML='<div class="pt-view" data-tel-field></div><header class="pt-head"><button type="button" data-tel-action="exit" aria-label="Back to Jobs">‹ Back</button><div><small>TELEHANDLER CREW</small><h2 data-tel-title></h2></div><button type="button" data-tel-action="pause" aria-label="Pause telehandler">Ⅱ</button><button type="button" data-pt="view" aria-label="Change view">VIEW</button></header>'
     +'<div class="pt-top"><p class="pt-step" data-tel-guide aria-live="polite"></p><p class="tele-manifest" data-tel-manifest hidden></p></div>'+PAD
     +'<div class="pt-actions" data-tel-handover hidden><button type="button" class="main" data-tel-action="confirm">Confirm handover</button></div>'
     +'<div class="tele-card" data-tel-card><label data-tel-chooser>Shift <select data-tel-scenario aria-label="Telehandler challenge"></select></label><p class="tele-tally" data-tel-progress></p><h3 data-tel-heading></h3><p data-tel-text></p><div><button type="button" class="main" data-tel-action="go"></button><button type="button" data-tel-action="restart" hidden>Restart</button><button type="button" data-tel-action="next" hidden>Next shift</button></div></div>';
    this.viewBox=this.field('[data-tel-field]');
    this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});siteLit(this.renderer,'outdoors',{hour:()=>this.scenario.surface==='night'?.78:0/* under work lights */});keepPicture(this.renderer);
    this.renderer.domElement.setAttribute('aria-label','3D telehandler yard');
    this.viewBox.prepend(this.renderer.domElement);
    this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.shadowMap.enabled=window.innerWidth>=900&&window.devicePixelRatio<2;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.25;
    this.scene.background=new T.Color(0xabc3d2);
    this.scene.fog=new T.Fog(0xb8c9d4,24,47);
    this.scene.add(new T.HemisphereLight(0xf2faff,0x657688,2.5));
    const sun=new T.DirectionalLight(0xffedd1,2.35);sun.position.set(-8,16,-6);sun.castShadow=true;sun.shadow.mapSize.set(512,512);sun.shadow.camera.left=-14;sun.shadow.camera.right=14;sun.shadow.camera.top=15;sun.shadow.camera.bottom=-12;sun.shadow.normalBias=.035;this.scene.add(sun,this.yard);
    this.rig.rotation.order='YXZ';this.yard.add(this.scenery,this.rig);this.buildYard();
    const shade=document.createElement('canvas');shade.width=64;shade.height=64;const ctx=shade.getContext('2d')!;
    const gradient=ctx.createRadialGradient(32,32,8,32,32,32);gradient.addColorStop(0,'rgba(8,15,22,.37)');gradient.addColorStop(1,'rgba(8,15,22,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
    const map=new T.CanvasTexture(shade);this.contactShadow=new T.Mesh(new T.PlaneGeometry(3.8,5.6),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));this.contactShadow.rotation.x=-Math.PI/2;this.contactShadow.position.y=.027;this.yard.add(this.contactShadow);
    // Where the load would come down now: an outline under it, and a line ahead to steer by.
    for(const s of [-1,1]){const a=new T.Mesh(new T.PlaneGeometry(PALLET.hx*2+.07,.07),this.landingMat),b=new T.Mesh(new T.PlaneGeometry(.07,PALLET.hz*2+.07),this.landingMat);a.position.z=s*PALLET.hz;b.position.x=s*PALLET.hx;for(const m of [a,b]){m.rotation.x=-Math.PI/2;this.landing.add(m);}}
    this.aimLine=new T.Mesh(new T.PlaneGeometry(.09,1).rotateX(-Math.PI/2),this.landingMat);this.landing.visible=this.aimLine.visible=false;this.yard.add(this.landing,this.aimLine);
    container.append(this.root);this.way=new WayMarker(this.root);
    const signal=this.lifetime.signal;
    new GlassControls(this.root,{...PIT_GLASS,solo:true},signal);this.controls=new DriveControls(this.root,this.viewBox,this.renderer.domElement,signal,{driving:()=>this.active,manual:()=>{},press:act=>this.press(act),escape:()=>this.pause(),leaving:()=>{if(this.active)this.pause();}});
    this.root.addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLButtonElement>('[data-tel-action]');if(b&&!b.disabled)this.choose(b.dataset.telAction!);},{signal});
    this.root.addEventListener('change',e=>{const el=e.target as HTMLSelectElement;if(el.matches('[data-tel-scenario]'))this.chooseScenario(el.value);},{signal});
    window.addEventListener('keydown',e=>{if(e.code==='KeyP'&&!e.repeat&&!(e.target as Element|null)?.matches?.('select,input')){e.preventDefault();this.pause();}},{signal});
    this.observers=new ResizeObserver(()=>this.resize());this.observers.observe(this.viewBox);
    void options.audio.preloadYard?.(['machine.ignition','machine.diesel_idle','machine.diesel_pull','machine.reverse_beep','machine.mast_up','machine.boom_extend','machine.boom_retract','machine.lift_stop','machine.hydraulic_release','machine.forks_in','machine.forks_out','machine.van_horn','machine.engine_stop']);
    this.hud();
    void loadFleetGlb('T9').then(fleet=>{
      if(this.done){fleet.dispose();return;}
      if(!fleet.node('ForkSocket')||!fleet.node('BoomElevation')||!fleet.node('AttachmentTilt')){fleet.dispose();throw Error('The T9 fork rig is unavailable');}
      this.fleet=fleet;
      fleet.root.traverse(o=>{if(o instanceof T.Mesh){for(const m of Array.isArray(o.material)?o.material:[o.material])if(m instanceof T.MeshStandardMaterial&&m.name==='glass'&&!this.cabGlass.includes(m))this.cabGlass.push(m);}});
      fleet.root.add(this.cab.root);fleet.root.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});this.rig.add(fleet.root);this.setView(this.view);this.hud();
    }).catch(()=>{if(!this.done){this.failed=true;this.hud();}});
    this.resize();
  }
  /** The player has the machine. */
  private get active(){return Boolean(this.fleet)&&!this.done&&this.card===''&&this.shift.driving;}
  private field(sel:string){return this.root.querySelector<HTMLElement>(sel)!;}
  private press(act:string){
    if(!this.active)return;
    if(act==='view')this.setView(VIEWS[(VIEWS.indexOf(this.view)+1)%VIEWS.length]);
    else if(act==='creep')this.controls.creep=!this.controls.creep;
    else if(act==='horn')this.engine.horn();
    this.hud();
  }
  private choose(act:string){
    if(act==='exit'){this.controls.clear();this.options.onExit();return;}
    if(act==='pause')this.pause();
    else if(act==='go'){if(this.card==='pause')this.pause();else{if(this.card==='result')this.restart();this.card='';this.cut=true;this.cue('start');this.hud();this.root.focus({preventScroll:true});}}
    else if(act==='restart'){this.restart();this.card='';this.cue('start');this.hud();}
    else if(act==='next'){const i=TELE_CHALLENGES.findIndex(s=>s.id===this.scenario.id);this.chooseScenario(TELE_CHALLENGES[(i+1)%TELE_CHALLENGES.length].id);}
    else if(act==='confirm'){this.shift.confirm();this.settle();}
  }
  private pause(){
    if(!this.fleet||this.card==='brief'||this.card==='result')return;
    this.card=this.card==='pause'?'':'pause';this.controls.clear();this.sound.pause(this.card==='pause');
    if(this.card)this.stalled=this.engine.running;this.hud();if(!this.card)this.root.focus({preventScroll:true});
  }
  private cue(c:'start'|'reach'|'target'|'return'|'foh-complete'){
    if(this.cuePlayed.has(c))return;
    this.cuePlayed.add(c);this.options.voice(c==='start'&&this.scenario.surface==='foh'?'foh-brief':c);
  }
  private placeBed(){this.options.audio.setAmbience(BEDS[this.scenario.surface],{fade:.6,volume:.8});}
  private restart(){
    this.sound.pause(false);this.sound.hush();this.engine.stop(false);this.stalled=false;this.controls.clear();this.controls.resetLook();this.controls.creep=false;
    this.options.stopVoice();this.cuePlayed.clear();this.fohTransfer=[0,0];this.bringing=0;this.receivingProgress=0;this.shift=new TeleShift(this.scenario);
    this.elapsed=0;this.reactions.reset();this.idleSeconds=0;this.resultAge=0;this.praisePending=false;this.nextOptionalAttempt=0;this.nod={at:0,speed:0,last:0};this.reach=0;this.cut=true;
  }
  private chooseScenario(id:string){
    const s=teleScenario(id);this.scenario=s;this.placeBed();this.restart();this.freeScenery();this.scenery.clear();this.receivers=new T.Group();this.pair=[];this.receivedBarrier=new T.Group();this.buildYard();this.card='brief';this.hud();
  }
  private freeScenery(){disposeSceneResources(this.scenery,new Set<T.Material|T.Texture>([metal,floorMat,yellow,black,teal,blue,wood,lightWood,caseBlack,caseEdge,...this.sceneryShared]));this.sceneryShared.clear();}
  private setView(view:View){
    this.view=view;this.cut=true;this.controls.resetLook();this.cab.root.visible=view==='cab';
    for(const m of this.cabGlass){m.transparent=view==='cab';m.opacity=view==='cab'?.09:1;m.depthWrite=view!=='cab';m.needsUpdate=true;}
  }
  // ---- Play -----------------------------------------------------------------
  /** Everything that happened in the last step: heard, spoken, saved. */
  private settle(){
    const c=this.scenario,mojo=c.cargo==='mojo';
    for(const e of this.shift.events){
      if(e.kind==='pickup')this.sound.hit('machine.forks_in',.95);
      else if(e.kind==='drop'){this.sound.hit('machine.forks_out',.8);this.sound.land(mojo?'steeldeck':'pallet',.9);}
      else if(e.kind==='bump')this.knock(e.id,e.hit);
      else this.entered(e.phase);
    }
    if(this.shift.events.length){this.shift.events=[];this.hud();}
  }
  private knock(id:string,hit:number){
    const v=clamp(.4+hit*.35,.4,.95);
    if(id==='barrier'||id==='fence'||id==='stage barrier')this.sound.land('barrier',v);else if(id==='load')this.sound.land('pallet',v);else if(id==='roof'||id==='rail'||id==='tower')this.sound.land('truss',v);else this.sound.hit('machine.lift_stop',v);
    const kind:JimImpact=id==='fence'||id==='barrier'||id==='stage barrier'?'fence':id==='load'?'pallet':'equipment';
    if(hit>.3&&this.options.optionalVoice)this.reactions.impact(kind,this.elapsed,this.options.optionalVoice);
  }
  private entered(p:Phase){
    if(p==='carry')this.cue('reach');else if(p==='retract')this.cue('target');
    if(p==='handover')this.controls.clear();
    if(p!=='complete')return;
    const foh=this.scenario.surface==='foh';this.praisePending=!this.shift.rough;this.resultAge=0;this.nextOptionalAttempt=0;if(foh)this.options.stopVoice();this.cue(foh?'foh-complete':'return');
    markCrew('Telehandler');recordTeleProgress(this.scenario.id,this.elapsed);this.progress=readTeleProgress();this.controls.clear();
  }
  /** Engine, rams and reversing alarm follow the machine, never the lever. */
  private soundTick(dt:number){
    const m=this.shift.motion,p=m.pose;
    if(!this.active){if(this.engine.running)this.engine.stop(this.card!=='pause');return;}
    if(!this.engine.running){this.engine.start(!this.stalled);this.stalled=false;}
    this.engine.drive(dt,p.speed,T9.forward,p.liftRate>.3);
    if(Math.abs(p.reachRate)>.006)this.engine.hydraulics(p.reachRate>0?1:.84,'','machine.boom_extend');
    else if(Math.abs(p.liftRate)>.3)this.engine.hydraulics(p.liftRate>0?1:.82,'');
    else this.engine.hydraulics(null,p.reach<.01&&p.lift<.2?'machine.lift_stop':'machine.hydraulic_release');
  }
  // ---- What the player is told ----------------------------------------------
  private hud(){
    const s=this.shift,d=this.root.dataset,c=this.scenario,foh=c.surface==='foh',best=this.progress[c.id]?.best;
    d.phase=s.phase;d.scenario=c.id;d.card=this.card;d.paused=String(this.card==='pause');d.ready=String(Boolean(this.fleet));d.driving=String(this.active);d.camera=this.view;d.precision=String(this.controls.creep);if(foh)d.delivered=String(s.delivered);else delete d.delivered;
    this.field('.pt-drive').hidden=!this.active;this.field('[data-tel-guide]').hidden=this.card!==''||s.phase==='complete';this.field('[data-pt=view]').hidden=!this.active;setHtml(this.field('[data-pt=view]'),'VIEW<span> · '+VIEW_NAMES[this.view]+'</span>');this.field('[data-tel-action=pause]').hidden=!this.active;this.field('[data-tel-handover]').hidden=this.card!==''||s.phase!=='handover';
    this.field('.pt-mid [data-pt=creep]').setAttribute('aria-pressed',String(this.controls.creep));
    this.field('[data-tel-title]').textContent=c.title;
    const m=this.field('[data-tel-manifest]');m.hidden=!foh||this.card!=='';if(foh)m.textContent=FOH_LOADS.map((l,i)=>(i<s.delivered?'✓ ':'○ ')+l.label).join('  |  ');
    const card=this.field('[data-tel-card]');card.hidden=this.card==='';if(card.hidden)return;
    const select=this.root.querySelector<HTMLSelectElement>('[data-tel-scenario]')!,names=TELE_CHALLENGES.map(o=>(this.progress[o.id]?'✓ ':'')+o.title);
    if([...select.options].map(o=>o.textContent).join()!==names.join())select.replaceChildren(...TELE_CHALLENGES.map((o,i)=>{const e=document.createElement('option');e.value=o.id;e.textContent=names[i];return e;}));select.value=c.id;
    const done=Object.keys(this.progress).length,record='Par '+clock(c.par)+(best===undefined?'':' · best '+clock(best));
    this.field('[data-tel-chooser]').hidden=this.card==='pause';this.field('[data-tel-progress]').textContent=done+' of '+TELE_CHALLENGES.length+' shifts done · '+record;
    this.field('[data-tel-heading]').textContent=this.failed?'Not available':this.card==='pause'?'Paused':this.card==='result'?'Shift done in '+clock(this.elapsed):c.location;
    this.field('[data-tel-text]').textContent=this.failed?'The telehandler model did not load. Go back and try again.':this.card==='pause'?'The machine is stopped where it stands.':this.card==='result'?(this.elapsed<=c.par?'Inside par. ':'')+(s.rough?'Load landed and boom stowed, with a knock or two on the way.':'Load landed and boom stowed. Not a scratch.'):c.description;
    const go=this.root.querySelector<HTMLButtonElement>('[data-tel-action=go]')!;setText(go,this.card==='pause'?'Carry on':this.card==='result'?'Again':this.fleet?'Start':'Loading…');go.disabled=!this.fleet;go.classList.toggle('main',this.card!=='result');
    this.field('[data-tel-action=restart]').hidden=this.card!=='pause';const next=this.field('[data-tel-action=next]');next.hidden=this.card!=='result';next.classList.toggle('main',this.card==='result');
  }
  private readout(){
    const p=this.shift.motion.pose,text=driveGauge({speed:p.speed,fork:Math.max(0,forkHeight(p)-.09)+.06,tilt:p.tilt,shift:0},false,false);
    // With the boom out it cannot travel, so how far out takes the place of the speed.
    return (p.reach>.035?text.replace(/<span>.*?<\/span>/,'<span>OUT '+Math.round(p.reach*100)+'%</span>'):text)+' <span>'+clock(this.elapsed)+'</span>';
  }
  private buildYard(){
    const g=this.scenery,c=this.scenario;this.tidied='';
    this.scene.background=new T.Color(c.surface==='night'?0x15233c:c.surface==='field'||c.surface==='foh'?0xb7dcf2:0xabc3d2);
    const ground=box(g,42,.13,49,0,-.09,3,c.surface==='field'||c.surface==='foh'?mat(0x77875d):floorMat);ground.receiveShadow=true;
    const lane=mat(c.surface==='field'||c.surface==='foh'?0x606967:0x526270);box(g,3.3,.018,21,0,-.013,1,lane);
    for(const x of [-6.8,6.8])box(g,.095,.013,22,x,.004,1,yellow);
    // Road and loading lane surface detail, using small non-blocking painted marks.
    for(let z=-8;z<12;z+=1.7){for(const x of [-5.25,5.25])box(g,.06,.007,.65,x,.005,z,mat(0xdac77c));}

    // Lane, line and landing bay.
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
    // The same fence the machine can touch, right round the yard.
    const far=yardEnd(c),deep=far-YARD.back,walled=c.surface==='arena';
    for(const x of [-YARD.side,YARD.side]){for(let i=0;i<=12;i++)box(g,.10,1.37,.10,x,.685,YARD.back+deep*i/12,metal);for(const y of [.52,1.32])box(g,.04,.055,deep,x,y,YARD.back+deep/2,metal);}
    for(const z of walled?[YARD.back]:[YARD.back,far]){for(let i=1;i<8;i++)box(g,.10,1.37,.10,-YARD.side+YARD.side*i/4,.685,z,metal);for(const y of [.52,1.32])box(g,YARD.side*2,.055,.04,0,y,z,metal);}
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
    this.pallets=this.shift.loads.map(()=>{const p=new T.Group();p.rotation.order='YXZ';g.add(p);return p;});const p=this.pallets[0];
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
    if(c.surface==='foh'){this.buildFohPallet(p,'foh-sound-desk-case',token);this.buildFohPallet(this.pallets[1],'foh-lighting-desk-case',token);}
    else if(c.cargo==='mojo'){this.addArt('mojo-transport-stillage',art,0,.02,0,0,token,[.96,.60,.82]);}
    else if(c.cargo==='trackway'){this.addArt('flooring-heavy-pallet-loaded',art,0,.02,0,0,token,[.96,.60,.82]);}
    else if(c.cargo==='ballast'){timber(p);this.addArt('festival-ballast',art,0,.13,0,0,token,[.9,.58,.74]);}
    else{
      const model=instantiateEquipment(c.cargo==='rack'?'touring_rack':'flight_large',true);
      model.traverse(o=>{if(o instanceof T.Mesh){for(const m of Array.isArray(o.material)?o.material:[o.material])for(const v of Object.values(m))if(v instanceof T.Texture){this.sceneryShared.add(v);this.borrowed.add(v);}o.geometry=o.geometry.clone();o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();}});
      timber(p);
      this.fitArt(model,art,[.88,.64,.70],.14);
    }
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
    timber(p);
    // Match the catalogue: the actual supplied sound and lighting desk transport GLBs.
    this.addArt(id,p,0,.14,0,0,token,[.88,.36,.70]);
  }
  private buildFohDeck(g:T.Group,c:typeof this.scenario){
    // Scene proportions are fictional visual art, not specifications for a scaffold.
    const frame=mat(0x93a7b3),deck=mat(0x485661),roof=mat(0x172b42),trim=mat(0xffd775);
    const midZ=c.target+1.65,backZ=c.target+3.9,frontZ=c.target-.70;
    box(g,6.2,.14,4.6,0,.06,midZ,deck);
    box(g,6.2,.20,4.6,0,c.targetTop-.10,midZ,deck);
    // The boom head stands well above the forks, so the roof is up out of its way.
    box(g,6.7,.23,4.9,0,FOH.roof,midZ,roof).name='roof';
    for(const x of [-3.04,3.04])for(const z of [frontZ,midZ,backZ]){
      box(g,.13,FOH.roof,.13,x,FOH.roof/2,z,frame);
      box(g,.36,.08,.36,x,.04,z,metal);
    }
    // Side frame rails and diagonal braces leave the clearly marked upper loading bay visible.
    for(const x of [-3.04,3.04]){
      for(const y of [1.05,2.9,3.75,FOH.roof-.4])box(g,.075,.075,4.6,x,y,midZ,frame);
      for(const [z1,z2] of [[frontZ,midZ],[midZ,backZ]])for(const y0 of [0.2,3.15]){
        const a=new T.Vector3(x,y0,z1),b=new T.Vector3(x,y0+1.85,z2),delta=b.clone().sub(a),bar=box(g,.07,delta.length(),.07,x,y0+.925,(z1+z2)/2,frame);
        bar.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
      }
    }
    for(const y of [.95,3.92,FOH.roof-1]) box(g,6.15,.08,.08,0,y,backZ,frame);
    for(const x of [-2.12,2.12])for(const y of [3.60,3.98])box(g,1.78,.076,.076,x,y,frontZ,frame);
    for(const x of [-1.20,1.20])box(g,.10,.92,.10,x,3.49,frontZ,trim);
    box(g,2.34,.06,1.38,0,c.targetTop-.025,c.target,blue);
    // Visible 2D colour-coded storage pads on upper deck, distinct from the receiving bay.
    box(g,1.18,.012,.85,-2,c.targetTop+.008,c.target+1.4,blue);
    box(g,1.18,.012,.85,2,c.targetTop+.008,c.target+1.4,mat(0x8364c1));
    for(const z of [FOH_PARK_Z-1.4,FOH_PARK_Z+1.4]) box(g,2.8,.013,.075,0,.01,z,trim);
    for(const x of [-1.40,1.40])box(g,.075,.012,2.8,x,.01,FOH_PARK_Z,trim);
    // Solid heading plate and contrasting tier sign, readable in the drive camera.
    box(g,5.8,.51,.06,0,FOH.roof-.27,frontZ-.08,roof).name='roof';
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;const ctx=canvas.getContext('2d');if(ctx){ctx.fillStyle='#172b42';ctx.fillRect(0,0,1024,128);ctx.fillStyle='#ffd775';ctx.font='bold 88px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('FOH / UPPER DECK',512,64);const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;const sign=new T.Mesh(new T.PlaneGeometry(5.65,.48),new T.MeshBasicMaterial({map,side:T.DoubleSide}));sign.position.set(0,FOH.roof-.27,frontZ-.119);sign.rotation.y=Math.PI;sign.name='foh-deck-sign';g.add(sign);}
    // Existing touring consoles sit at the rear, leaving freight bays open.
    const table=mat(0x233346);box(g,2.2,.11,.62,0,1.08,backZ-.4,table);
    for(const x of [-.96,.96])box(g,.075,1.08,.075,x,.54,backZ-.4,frame);
    this.addArt('foh-sound-desk',g,0,1.14,backZ-.4,Math.PI,this.artToken+1,[1.9,.25,.52]);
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
      root.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});
    }).catch(()=>{});
  }
  private resize(){
    const w=Math.max(1,this.viewBox.clientWidth),h=Math.max(1,this.viewBox.clientHeight);
    this.renderer.shadowMap.enabled=w>=850&&window.devicePixelRatio<2;this.renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));
    this.renderer.setSize(w,h,false);this.camera.aspect=w/h;
    // Upright, the levers fill the bottom of the screen: the picture sits a little higher.
    if(this.camera.aspect<.75)this.camera.setViewOffset(w,h,0,h*.07,w,h);else this.camera.clearViewOffset();this.camera.updateProjectionMatrix();
  }
  // ---- Picture --------------------------------------------------------------
  private shot():Shot{
    const s=this.shift,p=s.motion.pose,c=this.scenario,look=this.controls.look,tall=this.camera.aspect<.8,o=(x:number,y:number,z:number)=>{const q=at(p,x,z);return V(q.x,y,q.z);},f=forkPoint(p,T9.forkY,.85),turn=(v:T.Vector3)=>{const q=v.clone();q.x-=p.x;q.z-=p.z;return q.applyAxisAngle(V(0,1,0),look.yaw).add(V(p.x,0,p.z));};
    if(this.view==='cab'){const e=cabEye(p.heading,p.x,p.z,look.yaw),up=clamp((f.y-.5)*.55,0,1.7);return {eye:e.position,target:e.target.add(V(0,up*1.4-look.pitch*3,0)),fov:(tall?80:64)*look.zoom};}
    if(this.view==='forks'){const e=o(-2.35,Math.max(1.75,f.y+1.75),f.z-1.6);return {eye:e,target:o(-.1,Math.max(.1,f.y-.15-look.pitch),f.z+.6),fov:(tall?66:56)*look.zoom};}
    if(this.view==='top'){const n=o(0,0,lerp(2,(f.z+1)/2,this.reach));return {eye:V(n.x,(tall?17:14)*look.zoom,n.z),target:n,fov:50};}
    if(this.view==='side'){const mid=lerp(1.6,(c.target-p.z+f.z)/2-.6,this.reach),away=(tall?11:9.5)*look.zoom*(1+.18*this.reach),y=lerp(1.2,Math.max(1.2,f.y*.7),this.reach);return {eye:turn(o(-away,y+2+look.pitch*3,mid-1.6)),target:o(0,y,mid),fov:tall?62:44};}
    // Behind and to the boom side; as the boom goes out the picture comes round to show how far and how high.
    // Close to the pallet it comes round and up, so the wheel and boom do not hide the forks going in.
    const back=(tall?10.4:8)*look.zoom,h=p.heading+Math.PI+look.yaw+.44+.24*this.near,e=clamp(.5+.2*this.near+look.pitch*.6,.1,1.35),m=o(-.1,1.1,1.4);
    const low:Shot={eye:V(m.x+Math.sin(h)*back*Math.cos(e),m.y+Math.sin(e)*back,m.z+Math.cos(h)*back*Math.cos(e)),target:o(tall?-.05:0,tall?.6:.8,tall?2.5:2.8),fov:tall?58:50};
    if(!this.reach)return low;
    const bay=c.target-p.z,high=Math.max(f.y,c.targetTop*.6),work:Shot={eye:turn(o((tall?-5.6:-5.2)*look.zoom,high+(tall?3.2:2.5)+look.pitch*3,Math.min(f.z,bay)-(tall?5.2:4.3)*look.zoom)),target:o(-.1,lerp(f.y,c.targetTop+.3,.35)+(tall?0:.1),lerp(f.z,bay,.45)),fov:tall?62:52};
    return blendShot(low,work,this.reach);
  }
  private frame(dt:number){
    // The working view comes in only when the boom is really the job: past the angle it may travel at, or going out.
    // It also shows the finished drop.
    const p=this.shift.motion.pose,want=!this.shift.motion.stowed||!this.shift.driving?1:0;this.reach=this.calm?want:clamp(this.reach+clamp(want-this.reach,-.9*dt,.9*dt),0,1);
    const s=this.shift,close=s.phase==='carry'||s.phase==='collect'&&s.motion.entry(s.job).inserted>-1.9?1:0;this.near=this.calm?close:clamp(this.near+clamp(close-this.near,-.8*dt,.8*dt),0,1);
    // From the side, the yard's own clutter would stand in front of the job; from above, the roof would.
    const seen=this.view+this.scenery.children.length;if(seen!==this.tidied){this.tidied=seen;for(const m of this.scenery.children){if(m.name==='roof'||m.name==='foh-deck-sign')m.visible=this.view!=='top';else if(m.position.x<-5&&(m.position.y>.1||m instanceof T.Group))m.visible=this.view!=='side';}}
    const v=this.shot(),limit=yardEnd(this.scenario)-.4;if(this.scenario.surface==='arena')v.eye.z=Math.min(v.eye.z,limit);
    if(!this.controls.looking&&Math.max(this.wanted.eye.distanceTo(v.eye),this.wanted.target.distanceTo(v.target))>NEW_SHOT)this.cut=true;this.wanted.eye.copy(v.eye);this.wanted.target.copy(v.target);
    const k=this.cut||this.view==='cab'||this.view==='forks'?1:1-Math.exp(-dt*7);this.cut=false;this.eye.lerp(v.eye,k);this.target.lerp(v.target,k);
    this.camera.up.set(0,1,0);if(this.view==='top')this.camera.up.set(Math.sin(p.heading),0,Math.cos(p.heading));
    this.camera.position.copy(this.eye);this.camera.lookAt(this.target);if(Math.abs(this.camera.fov-v.fov)>.02){this.camera.fov=lerp(this.camera.fov,v.fov,k);this.camera.updateProjectionMatrix();}
  }
  /** Puts the model, the loads and the painted aids where the shift says they are. */
  private pose(dt:number){
    const s=this.shift,m=s.motion,p=m.pose,c=this.scenario;
    // It leans on its springs as it picks up speed and as it stops.
    const n=this.nod,pull=dt>0?clamp((p.speed-n.last)/dt,-4,4):0;n.last=p.speed;for(let left=Math.min(dt,.3);left>1e-4;){const d=Math.min(1/60,left);n.speed+=((-pull*.0055-n.at)*95-n.speed*11)*d;n.at+=n.speed*d;left-=d;}
    this.rig.position.set(p.x,0,p.z);this.rig.rotation.set(this.calm?0:n.at,p.heading,0);
    const fleet=this.fleet;if(fleet){
      const angle=p.lift*Math.PI/180;fleet.rotate('BoomElevation','x',-angle);for(let i=0;i<2;i++)fleet.translate('Extension_'+i,'z',T9.slide/2*p.reach);fleet.rotate('AttachmentTilt','x',angle-p.tilt);this.cab.wheel.rotation.z=p.steer*2.2;
      for(const w of fleet.wheels){fleet.rotate(w.wheel.name,'x',p.roll);if(w.steer)fleet.rotate(w.steer.name,'y',p.steer*T9.maxSteer*(w.rear?T9.rearSteer:-1));}
    }
    if(this.contactShadow){this.contactShadow.position.set(p.x,.027,p.z);this.contactShadow.rotation.z=p.heading;this.contactShadow.visible=!this.renderer.shadowMap.enabled;}
    this.rig.updateMatrixWorld(true);
    s.loads.forEach((l,i)=>this.place(this.pallets[i],l,l===m.load));
    const spot=s.phase==='carry'&&this.card===''?s.landing():null;this.landing.visible=this.aimLine.visible=!!spot;
    if(spot){
      this.landing.position.set(spot.x,spot.y+.022,spot.z);this.landing.rotation.y=spot.yaw;const off=Math.abs(s.aim()),good=p.reach>.02?spot.ok:off<.3;this.landingMat.color.set(good?0x5dff9b:0xffce49);
      const from=m.load!,far=Math.max(.2,(c.barrier-BARRIER_HALF-from.z-PALLET.hz)/Math.max(.3,Math.cos(p.heading)));this.aimLine.visible=p.reach<.02&&from.z+PALLET.hz<c.barrier-.6&&Math.cos(p.heading)>.3;this.aimLine.scale.z=far;this.aimLine.rotation.y=p.heading;this.aimLine.position.set(from.x+Math.sin(p.heading)*(PALLET.hz+far/2),.03,from.z+Math.cos(p.heading)*(PALLET.hz+far/2));
    }
    if(c.cargo==='mojo'){
      const t=this.receivingProgress,approach=Math.min(1,t/.24),carry=Math.max(0,(t-.24)/.76);
      for(const [i,person] of this.pair.entries()){const side=i?1:-1;person.position.set(side*lerp(1.7,.72,approach),0,c.target+.8*(1-approach)+carry*2.65);person.rotation.y=t>.24?-side*Math.PI/2:Math.PI;}
      this.receivedBarrier.visible=t>=.24;this.receivedBarrier.position.set(0,lerp(c.targetTop,.04,carry),c.target+carry*2.65);
      this.root.dataset.handover=t>=1?'received':s.phase==='handover'?'awaiting':t>0?'moving':'waiting';
    }else delete this.root.dataset.handover;
  }
  private place(g:T.Group,l:Load,held:boolean){
    if(!held){g.position.set(l.x,l.y,l.z);g.rotation.set(0,l.yaw,0);return;}
    // On the forks it leans and nods with the machine.
    const p=this.shift.motion.pose,c=Math.cos(p.heading),s=Math.sin(p.heading),dx=l.x-p.x,dz=l.z-p.z,yaw=l.yaw-p.heading;
    g.position.set(dx*c-dz*s,l.y,dx*s+dz*c);this.rig.localToWorld(g.position);g.quaternion.copy(this.rig.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(-(l.pitch??0)*(Math.cos(yaw)<0?-1:1),yaw,0,'YXZ')));
  }
  update(dt:number,raw=dt){
    if(this.done||document.hidden||!Number.isFinite(raw)){this.idleSeconds=0;return;}
    // Whole seconds of play on a slow phone: the frame is cut into short steps, never thrown away.
    const total=clamp(raw,0,this.active?PICTURE.machine:.3);let left=total;while(this.active&&left>1e-5){const d=Math.min(1/40,left),i=this.controls.read();this.elapsed+=d;this.shift.step(d,i);this.settle();left-=d;}
    this.soundTick(total);const s=this.shift,paused=this.card==='pause';
    this.talk(total);
    if(this.scenario.surface==='foh'&&!paused){
      for(let i=0;i<2;i++)if(s.delivered>i&&(s.phase!=='retract'||s.delivered>i+1)&&this.fohTransfer[i]<1){this.fohTransfer[i]=Math.min(1,this.fohTransfer[i]+total*.7);s.store(i,this.fohTransfer[i]);if(this.fohTransfer[i]===1)this.sound.land('pallet',.55);}
      if(s.delivered===1&&s.phase!=='retract'&&this.bringing<1&&(this.bringing>0||s.clearOfPickup)){this.bringing=Math.min(1,this.bringing+total*.7);s.bring(this.bringing);if(this.bringing===1)this.sound.land('pallet',.55);}
      this.sound.loop('jack','kit.pallet_jack',this.fohTransfer.some(t=>t>0&&t<1)||this.bringing>0&&this.bringing<1,{volume:.6});
    }
    if(this.scenario.cargo==='mojo'&&s.phase==='complete'&&this.receivingProgress<1&&!paused){const was=this.receivingProgress;this.receivingProgress=Math.min(1,was+total*.5);if(was<.24&&this.receivingProgress>=.24||this.receivingProgress===1)this.sound.land('barrier',.8);}
    if(s.phase==='complete'&&this.card===''&&this.resultAge>(this.scenario.cargo==='mojo'?2.6:1.6)){this.card='result';this.hud();}
    this.pose(total);this.frame(total);
    const words=s.message||s.guide();if(words!==this.words){this.words=words;this.field('[data-tel-guide]').textContent=words;}
    if(this.active){const g=this.readout();if(g!==this.gauge){this.gauge=g;this.field('.pt-gauge').innerHTML=g;}}
    const mark=this.active&&this.view!=='top'?s.mark:null,p=s.motion.pose;if(mark)this.way.show(mark,mark.text+' '+Math.max(1,Math.round(mark.away))+' m',this.camera,this.viewBox.clientWidth,this.viewBox.clientHeight);else this.way.hide();
    const d=this.root.dataset;d.pose=[p.z,p.lift,p.reach,p.x,p.heading].map(n=>n.toFixed(3)).join(',');d.drive=[p.speed,p.steer,p.tilt].map(n=>n.toFixed(3)).join(',');d.loads=s.loads.map(l=>[l.x,l.y,l.z,l.yaw].map(n=>n.toFixed(3)).join(',')).join(';');d.carrying=String(!!s.motion.load);d.time=this.elapsed.toFixed(1);
    this.renderer.render(this.scene,this.camera);d.rendered='true';
  }
  /** Optional speech never replaces or interrupts the required cues. Only a short
   * window after the finish can offer the clean praise. */
  private talk(dt:number){
    const play=this.options.optionalVoice,s=this.shift,p=s.motion.pose;if(s.phase==='complete')this.resultAge+=dt;
    if(!play||this.card==='pause'){this.idleSeconds=0;return;}
    if(s.phase==='complete'){
      if(!this.praisePending)return;if(this.resultAge>12){this.praisePending=false;return;}
      if(this.resultAge>=3&&this.resultAge>=this.nextOptionalAttempt){this.nextOptionalAttempt=this.resultAge+1;if(this.reactions.plantPraise(!s.rough,this.elapsed+this.resultAge,play))this.praisePending=false;}
      return;
    }
    const i=this.controls.read(),safe=this.active&&s.phase==='collect'&&!s.rough&&p.lift<2&&p.reach<.025&&s.motion.stopped&&!i.throttle&&!i.steer&&!i.lift&&!i.reach;this.idleSeconds=safe?this.idleSeconds+dt:0;
    if(this.elapsed>=this.nextOptionalAttempt&&this.idleSeconds>=35){this.nextOptionalAttempt=this.elapsed+5;this.reactions.easterIdle({idleSeconds:this.idleSeconds,safe,workAvailable:true,paused:false,timed:false},this.elapsed,play);}
  }
  destroy(){
    if(this.done)return;this.done=true;this.engine.stop(false);this.sound.dispose();this.lifetime.abort();this.observers.disconnect();this.options.stopVoice();if(this.fleet)this.fleet.dispose();else disposeSceneResources(this.cab.root);
    this.freeScenery();this.scenery.clear();
    if(this.contactShadow)disposeSceneResources(this.contactShadow);this.contactShadow=null;
    this.fleet=null;this.cabGlass=[];this.pair=[];this.pallets=[];this.receivers.clear();this.receivedBarrier.clear();
    this.yard.clear();disposeSceneResources([this.scene,this.landing,this.aimLine]);this.scene.clear();releaseBorrowedResources(this.borrowed);this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();this.root.replaceChildren();
  }
}

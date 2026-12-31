import {photoButton} from '../ui/shift-photo';
import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {ChapterVoice} from '../game/chapter-voice';
import {DriveControls,NEW_SHOT,placeSoundPanel} from '../plant/drive-controls';
import {CREW_ROW,CrewTurn,crewPad} from '../plant/crew-turn';
import {wrapAngle} from '../plant/forklift-motion';
import {WayMarker,type Shot} from '../plant/platform-view';
import {JobQuality} from '../render/job-quality';
import {Stock,V} from '../changeover/changeover-venue';
import {markCrew} from '../venues/creative-career';
import {CableAssist,moveOf} from './cable-assist';
import {SkipEnding} from '../ui/skip-ending';
import {crewLineAt} from '../game/crew-chat';
import {floorOf} from '../render/arrivals/beats';
import {CrewTurnsUp} from '../render/arrivals/crew-turns-up';
import {loadCrewSkin,type CrewTemplate} from '../render/crew-skin';
import {CableCast,WHO} from './cable-cast';
import {OpensTheGate,STAND} from './opens-the-gate';
import {CableJob,SAVE_KEY,SLOT_YAW,freshSave,readSave,score,type CableSave,type Cue,type JobInput} from './cable-job';
import {ENDS,GUESS,PATH,PIECES,PULL,SHIFT,STACK,slotSpot,wideWay} from './cable-plan';
import {WayAhead,comeRound,otherGoal,type Lead} from './cable-way';
import {CableProps} from './cable-props';
import {cableLook,loadCableLook,lookThings,type CableLookArt} from './cable-look';
import type {DayLook} from '../render/day-look/day-look';
import {RAMP_PALLET} from './pallet-drop';
import {ManualForklift} from '../plant/manual-forklift';
import type {DriverId} from '../plant/seated-driver';
import {CableVenue,loadCableArt,type CableArt} from './cable-venue';
import '../barrier/barrier-shift.css';
import '../barrier/pit-team-shift.css';
import '../scissor/lamp-focus-shift.css';
import '../changeover/changeover-shift.css';
import './cable-shift.css';
/** Cable Crew, by hand. Shift 1: wheel the trunk to one end, pull the long
 * cable across the field to the other, and cover it where the public cross. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u;
type View='behind'|'high'|'side';const VIEWS:View[]=['behind','high','side'],VIEW_NAME:Record<View,string>={behind:'From behind',high:'From above',side:'Along the side'};
const STARS=(n:number)=>'★★★'.slice(0,n)+'☆☆☆'.slice(0,3-n),clock=(s:number)=>{const n=Math.max(0,Math.ceil(s));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
/** Seconds the thumb is up before the picture goes to the public coming in, how long that is, how long the two of them are watched getting clear, and the longest anybody waits for that. */
const THUMB_SHOT=1.6,WATCH=2.2,PATIENCE=9,COMING_IN=4.5;
/** The first time the ramps are wanted, a short look at where they come from. Any touch ends it. */
const PEEK=1.8;
/** The most the forklift is watched setting the pallet down, as the job starts. Any touch ends this as well, and nothing waits for it. */
const WATCH_DROP=4.6;
/** START waits this long for the forklift, in seconds. After that the ramps are simply on the grass already. */
const FORK_WAIT=8;
/** GUESS: who drives the forklift that brings the ramps. Nobody who is on this job already. */
const FORK_DRIVER:DriverId='colin';
/** Where the picture of the gate is taken from: inside, off the public's way. */
const GATE_EYE={x:3.5,z:23.35};
const SOUND:Partial<Record<Cue,readonly [string,number,number]>>={park:['machine.lift_stop',.5,1.3],lid:['kit.cable_trunk',.7,1],end:['kit.strap_pull',.4,1],ramp:['kit.rubber_ramp',.4,1.15],put:['kit.rubber_ramp',.6,.95],clunk:['kit.rubber_ramp',.95,.85],lay:['kit.strap_pull',.45,.85],flick:['kit.strap_pull',.6,1.25],snag:['kit.strap_pull',.7,.7],lift:['kit.strap_pull',.3,1.1],drop:['kit.rubber_ramp',.5,1.2],shut:['kit.butterfly_latch',.95,.9],bump:['kit.flight_case_1',.8,1]};
export class CableShift{
 readonly root:HTMLElement;private job:CableJob;private assist:CableAssist|null=null;private turn=new CrewTurn();private get assistOn(){return this.turn.on;}
 private scene=new T.Scene();private camera=new T.PerspectiveCamera(50,1,.08,160);private renderer:T.WebGLRenderer;private view:HTMLElement;private stock:Stock<keyof CableArt>;private venue:CableVenue;private props:CableProps;private cast:CableCast;private quality:JobQuality;private look:DayLook|null=null;
 private abort=new AbortController();private observer:ResizeObserver;private voice:ChapterVoice;private controls:DriveControls;private way:WayMarker;private viewMode:View='behind';private eye=V(4,3,28);private target=V(0,1,20);private wanted={eye:V(),target:V()};private cut=true;private yaw=0;
 private note='';private noteTime=0;private words='';private gauge='';private time=0;private keepIn=1;private publish=0;private soundOpen=false;private dead=false;private reduced:boolean;private loop:ReturnType<AudioEngine['startYardLoop']>|null=null;private holding=false;private tapHold=0;private showing=0;private card=false;private entering=-1;private way2!:OpensTheGate;private end!:CrewTurnsUp;private readonly skipper:SkipEnding;private actKey='';private rings:T.InstancedMesh;private arrow:T.Mesh;private ghost:T.Group;private bent=0;/** seconds left of the look at the pallet, null before it has been had */private peek:number|null=null;/** the forklift with the ramps; let go of once it has left */private fork:ManualForklift|null=null;private gateShut=true;/** seconds left of the look at it setting them down */private watch=0;
 private constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,art:CableArt,models:{me:CrewTemplate|null;mate:CrewTemplate|null},private old:(()=>void)|null,better:CableLookArt|null){
  let text:string|null=null;try{text=localStorage.getItem(SAVE_KEY);}catch{/* private browsing */}this.job=new CableJob(readSave(text));
  this.reduced=host.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
  this.root=document.createElement('section');this.root.className='bc-shift pit-team lamp-focus cable-run';this.root.dataset.job='cable-crew';
  this.root.innerHTML='<div class="pt-view"></div><header class="pt-head"><button type="button" data-pt="exit" aria-label="Back to workshop">‹ Back</button><div><small>BEFORE THE GATES · CABLE CREW</small><h2>Cable Crew</h2></div><button type="button" data-pt="sound" aria-label="Sound levels" aria-expanded="false">♪</button><button type="button" data-pt="view">VIEW</button></header>'
   +'<div class="pt-sound" role="group" aria-label="Sound levels" hidden>'+([['musicVolume','Music'],['ambienceVolume','Site'],['sfxVolume','Kit'],['voiceVolume','Jim']] as const).map(([k,t])=>{const v=Math.round(audio.getSettings()[k]*100);return '<label><span>'+t+'</span><input type="range" min="0" max="100" step="1" value="'+v+'" data-setting="'+k+'" aria-label="'+t+' volume"/><output data-output="'+k+'">'+v+'%</output></label>';}).join('')+'</div>'
   +'<div class="pt-top"><p class="pt-step" aria-live="polite"></p>'+CREW_ROW+'<p class="pt-stock"></p><p class="pt-voice" aria-live="polite" hidden></p></div>'+crewPad()+'<div class="sl-card" hidden></div>';
  const q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!;this.view=q('.pt-view');this.way=new WayMarker(this.root);this.other=new WayMarker(this.root);this.other.root.classList.add('cr-or');this.voice=new ChapterVoice(audio,q('.pt-voice'));this.skipper=new SkipEnding(this.root,()=>this.enough());
  q('.pt-stick').setAttribute('aria-label','Walk, push the trunk, or slide a ramp. Drag from where you touch. Keyboard W A S D');q('.pt-trim').setAttribute('aria-label','Turn or shift it');
  q('[data-pt-hold=shift-left]').innerHTML='◀<small>LEFT<kbd>Z</kbd></small>';q('[data-pt-hold=shift-left]').setAttribute('aria-label','Shift or turn it to the left');q('[data-pt-hold=shift-right]').innerHTML='▶<small>RIGHT<kbd>C</kbd></small>';q('[data-pt-hold=shift-right]').setAttribute('aria-label','Shift or turn it to the right');
  const act=document.createElement('button');act.type='button';act.className='co-act';act.dataset.pt='act';act.hidden=true;act.innerHTML='<b></b><small></small>';q('.pt-levers').append(act);
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.25;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.domElement.setAttribute('aria-label','3D festival field between front of house and the stage, with a public path across it');this.view.append(this.renderer.domElement);
  this.stock=new Stock(art);this.venue=new CableVenue(this.scene,this.stock);this.props=new CableProps(this.scene,this.stock);this.cast=new CableCast(this.scene,audio,models);void loadCrewSkin(WHO.gate).then(m=>{if(this.dead)return;this.cast.gate(m);if(m)void this.renderer.compileAsync(this.scene,this.camera);});
  const glow=(c=0xffce49)=>new T.MeshBasicMaterial({color:c,transparent:true,opacity:.9,depthWrite:false,toneMapped:false});this.rings=new T.InstancedMesh(new T.RingGeometry(.84,1,40).rotateX(-Math.PI/2),glow(),4);this.rings.frustumCulled=false;this.rings.renderOrder=6;this.arrow=new T.Mesh(new T.ConeGeometry(.1,.19,4).rotateX(Math.PI),glow());this.arrow.renderOrder=6;
  // The outline a ramp piece drops into: four thin bars.
  this.ghost=new T.Group();const gm=glow(0x5df08a);for(const [w,d,x,z] of [[1.04,.04,0,-.31],[1.04,.04,0,.31],[.04,.62,-.52,0],[.04,.62,.52,0]]){const m=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2),gm);m.position.set(x,.02,z);m.renderOrder=6;this.ghost.add(m);}this.scene.add(this.rings,this.arrow,this.ghost);
  host.append(this.root);const signal=this.abort.signal;this.quality=new JobQuality('cable-crew',this.renderer,this.scene,1.5,()=>this.resize());
  // The light trial, only when it is asked for. Without it nothing here changes.
  if(better){this.look=cableLook(better,this.scene,this.renderer,this.venue,this.props,this.reduced);this.look.ease(this.renderer.domElement.dataset.quality);}
  this.controls=new DriveControls(this.root,this.view,this.renderer.domElement,signal,{driving:()=>this.active,manual:()=>this.manual(),press:(k,v,byKey)=>this.press(k,v,byKey),escape:()=>this.press(this.soundOpen?'sound':'exit',''),leaving:()=>{this.holding=false;this.keep();}});
  // The button works the moment it is touched, and knows how long it is held.
  act.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();try{act.setPointerCapture(e.pointerId);}catch{/* optional */}act.classList.add('on');this.act(true);},{signal});for(const k of ['pointerup','pointercancel','lostpointercapture'] as const)act.addEventListener(k,()=>{act.classList.remove('on');this.holding=false;},{signal});
  window.addEventListener('keydown',e=>{if(e.key!==' '||!this.active||e.metaKey||e.ctrlKey||e.altKey||(e.target as HTMLElement).tagName==='INPUT'||(e.target as HTMLElement).closest?.('button:not(.co-act)'))return;e.preventDefault();if(!e.repeat)this.act(true);},{signal});window.addEventListener('keyup',e=>{if(e.key===' ')this.holding=false;},{signal});window.addEventListener('blur',()=>{this.holding=false;},{signal});
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-sl]');if(b&&!b.disabled)this.choose(b.dataset.sl!);},{signal});
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);
  audio.setMusicCue('loading');audio.setAmbience('venue.festival',{fade:.6});void audio.preloadYard(['kit.castors_rough','kit.cable_trunk','kit.rubber_ramp','kit.strap_pull','kit.butterfly_latch','kit.flight_case_1','machine.lift_stop','venue.nye_crowd_cheer']);
  this.resize();this.restore();this.renderer.compile(this.scene,this.camera);
 }
 /** `old` opens the first Cable Crew job, kept until this one is accepted. */
 static async create(host:HTMLElement,audio:AudioEngine,exit:()=>void,old:(()=>void)|null=null){const [art,me,mate,better]=await Promise.all([loadCableArt(),loadCrewSkin(WHO.me),loadCrewSkin(WHO.mate),loadCableLook()]),s=new CableShift(host,audio,exit,art,{me,mate},old,better);/* The card is up: every button on it has to work, so nothing here waits for the forklift. START does. */void s.fetchFork();return s;}
 /** Only a job that is about to start needs the forklift. Without it the ramps are simply there already. */
 private async fetchFork(){
  if(this.fork||this.fetching||!['brief','result'].includes(this.job.s.phase))return;this.fetching=true;let f:ManualForklift|null=null;
  try{f=await ManualForklift.create(this.audio,RAMP_PALLET.tineAt,RAMP_PALLET.forkTip,FORK_DRIVER);}catch{/* no forklift this time */}
  this.fetching=false;if(this.dead){f?.dispose();return;}if(!f){this.go();return;}f.root.visible=false;f.setOperatorVisible(true);this.fork=f;this.scene.add(f.root);/* Waiting with the pallet on its forks while the job is read out. */if(this.job.s.phase==='brief')this.begin(this.job.s);this.go();
 }
 private fetching=false;/** seconds since START was pressed with the forklift still on its way, null otherwise */private starting:number|null=null;
 /** START was pressed and there is nothing more to wait for. */
 private go(){if(this.starting!==null&&!this.dead){this.starting=null;this.start();}}
 private start(){const s=this.job.s;this.begin({...freshSave({stars:s.stars,tip:s.tip}),phase:'push'});this.audio.setMusicCue('timed');this.voice.enter('shift-1','gaffer.cable.intro');this.root.focus({preventScroll:true});}
 private forkOn=false;private dropFork(){this.forkOn=false;this.fork?.stop();if(this.fork)this.fork.root.visible=false;}
 /** The machine where the job has it, and the way out open for it. */
 private drive(dt:number){const d=this.job.drop,f=this.fork;if(d&&f){if(!f.root.visible)f.root.visible=true;if(this.active&&!this.forkOn){this.forkOn=true;f.start();}f.sync(d.pose,dt,undefined,d.input);if(this.forkOn)f.sound(dt,d.pose,d.input);}else if(f?.root.visible)this.dropFork();
  /* Pulled to again once nobody is looking that way. */if(!d?.out&&d)this.gateShut=false;else if(!this.gateShut&&this.job.s.phase!=='result'){const e=this.eye,t=this.target,a=Math.atan2(t.x-e.x,t.z-e.z),b=Math.atan2(PATH.x0-e.x,20.4-e.z);if(Math.abs(wrapAngle(a-b))>1.2){this.venue.gate(9,false);this.gateShut=true;}}}
 private get active(){return (this.job.s.phase==='push'||this.job.s.phase==='work')&&!this.dead;}
 private keep(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(this.job.s));}catch{/* storage full or private: play on */}}
 private manual(){if(this.assistOn){this.turn.off();this.assist=null;this.job.me.stop();this.say('You have it.',1.6);this.hud();}}
 private say(t:string,s=3.6){if(!t)return;this.note=t;this.noteTime=s;}
 private restore(){this.assist=null;this.turn.off();this.controls.clear();this.controls.resetLook();this.cut=true;this.actKey='';this.holding=false;this.note='';this.cast.clear();this.showing=0;this.card=this.job.s.phase==='result';this.ahead.reset();this.ahead2.reset();this.lead2=null;this.lead=this.ahead.look(this.job,0);this.yaw=this.aim();this.venue.gate(9,this.job.s.phase==='result');this.lee();if(this.card)this.end.skip();this.venue.leaf(this.card?1:0);this.hud();}
 /** Lee, waiting outside the gate for another go. */
 private lee(){this.entering=-1;this.end?.dispose();this.way2=new OpensTheGate(GATE_EYE);this.end=new CrewTurnsUp(this.cast.gateman.actors[0],this.way2,{floor:floorOf(this.audio,this.voice),line:crewLineAt('cable-crew','gate-open'),skin:()=>this.cast.people.skin(WHO.gate),reducedMotion:this.reduced});}
 /** Lee has had their moment, or the player has seen enough. */
 private enough(){if(this.card)return;if(!this.end.over)this.end.skip();this.entering=Math.max(0,this.entering);this.card=true;this.cut=true;this.hud();}
 private begin(s:CableSave){this.dropFork();this.job=new CableJob(s,!!this.fork);this.keep();this.peek=null;this.watch=this.job.drop&&s.phase==='push'?WATCH_DROP:0;this.restore();if(this.job.drop){this.venue.gate(9,true);this.gateShut=false;}else{this.gateShut=true;if(s.phase!=='push')void this.fetchFork();}}
 private choose(k:string){
  this.audio.play('click');const s=this.job.s;
  if(k==='start'){if(this.starting!==null||s.phase!=='brief')return;this.starting=0;if(this.fetching){this.hud();this.root.focus({preventScroll:true});}else this.go();return;}
  if(k==='again'){this.voice.reset();this.audio.setMusicCue('loading');this.begin(freshSave({stars:s.stars,tip:s.tip}));return;}
  if(k==='old'&&this.old){this.keep();this.old();return;}if(k==='leave')this.press('exit','');
 }
 /** The one button. `down`: a finger or a key is on it, and stays on it. */
 private act(down:boolean){if(!this.active)return;this.manual();if(this.peek)this.peek=0;this.watch=0;this.holding=down;if(!down)this.tapHold=.9;this.job.press();this.hear();this.keep();this.hud();}
 private press(k:string,_v:string,byKey=false){
  if(k==='exit'){this.keep();this.exit();return;}if(k==='sound'){this.soundOpen=!this.soundOpen;this.hud();return;}if(!this.active)return;
  if(k==='view'){this.viewMode=VIEWS[(VIEWS.indexOf(this.viewMode)+1)%VIEWS.length];this.say(VIEW_NAME[this.viewMode],1.3);this.cut=true;this.controls.resetLook();}
  if(k==='creep')this.controls.creep=!this.controls.creep;if(k==='act'&&byKey)this.act(false);
  if(this.turn.press(k)){this.assist=null;this.holding=false;this.job.me.stop();this.controls.clear();}this.hud();
 }
 /** Sounds and words for whatever has just happened. */
 private hear(){
  for(const e of this.job.events){const n=SOUND[e.cue];if(n)void this.audio.playYard(n[0],{volume:n[1],rate:n[2]});if(e.cue==='no'||e.cue==='miss')this.audio.play('invalid');if(e.say)this.say(e.say,4);
   if(e.cue==='bump')this.voice.react(['mistake.bump']);if(e.cue==='late')this.voice.react(['gaffer.v3.shift.overtime']);
   if(e.cue==='gates'){this.turn.off();this.assist=null;this.controls.clear();this.holding=false;this.cut=true;this.showing=0;this.card=false;markCrew('Cable');this.audio.setMusicCue('menu');this.voice.enter('finale','reward.finish');this.keep();}
   if(e.cue==='park'||e.cue==='clunk'||e.cue==='shut'||e.cue==='lay')this.keep();if(e.cue!=='bump')this.hud();}
  this.job.events=[];
 }
 // ---- Play -----------------------------------------------------------------
 private step(dt:number){
  const j=this.job;this.time+=dt;this.noteTime=Math.max(0,this.noteTime-dt);if(!this.active){j.step(dt);return;}
  if(this.assistOn&&this.turn.over(moveOf(j))){this.assist=null;j.me.stop();this.hud();}
  let input:JobInput;const raw=this.controls.read();
  if(this.assistOn){this.assist??=new CableAssist();const a=this.assist.next(dt,j);input=a.input;if(a.lost){this.turn.off();this.assist=null;j.me.stop();this.say('The crew cannot find a clear way from here. Move a little and ask again.',5);this.hud();}else if(a.press)j.press();}
  else{const y=this.yaw+this.controls.look.yaw,c=Math.cos(y),n=Math.sin(y);this.tapHold=Math.max(0,this.tapHold-dt);input={want:{x:raw.throttle*n-raw.steer*c,z:raw.throttle*c+raw.steer*n},push:{throttle:raw.throttle,steer:raw.steer,side:raw.shift??0,creep:raw.creep},turn:raw.shift??0,hold:this.holding||this.tapHold>0};if(Math.hypot(raw.throttle,raw.steer)>.12||raw.shift){this.watch=0;if(this.peek)this.peek=0;}}
  this.watch=Math.max(0,this.watch-dt);
  if(this.peek===null&&j.mode==='walk'&&!j.s.stars&&j.s.cable!=='pull'&&!!j.source()&&j.s.pieces.every(p=>p.at==='stack'))this.peek=PEEK;else if(this.peek)this.peek=Math.max(0,this.peek-dt);
  j.step(dt,input);this.hear();const v=j.trunk?.speed??0;if(v>.04&&!this.loop)this.loop=this.audio.startYardLoop('kit.castors_rough',{volume:.01,rate:.8,fadeIn:.1});this.loop?.setVolume(clamp(v*.6,0,.6));this.loop?.setRate(.72+v*.28);if(v<=.02&&this.loop){this.loop.stop();this.loop=null;}
  if((this.keepIn-=dt)<=0){this.keepIn=1;this.keep();}
 }
 // ---- What the player is told ------------------------------------------------
 private lead:Lead|null=null;private ahead=new WayAhead();/** the way to the other thing they could do instead, and its own quieter pointer */private lead2:Lead|null=null;private ahead2=new WayAhead();private other:WayMarker;
 private guide(){
  const j=this.job,s=j.s,laid=s.pieces.filter(p=>p.at==='laid').length;switch(j.mode){
   case 'push':return j.atEnd()?'Good spot. Stop it there and park it.':'Wheel the cable trunk to either end. The stage is nearer.';
   case 'pull':return j.line!.caught?'Caught. Step back towards the cable, then flick it over.':j.line!.strain>.75?'Heavy now. Lean on it, and keep it wide.':'Walk the end to '+ENDS[j.far!].name+'. Keep wide of the corners.';
   case 'tidy':return 'Laying it straight across the path.';case 'carry':return 'Carry it to the green outline on the path.';
   case 'slide':{const m=j.miss;return m&&Math.abs(m.yaw)>.2?'Turn it square with ◀ ▶, then slide it in.':'Slide it into the green outline until it clunks.';}
   case 'guide':return 'Bring the cable over the channel, then let go.';case 'lid':return 'Hold the button and press the lid shut.';default:}
  if(s.cable==='trunk')return laid===PIECES?'Ramps are down. Take the cable end and walk it out.':!j.source()?'Last ramp is going in. Then take the cable end.':laid?'Next ramp, off the pallet. '+laid+' of '+PIECES+' down.':'Ramps are on the pallet by the generator. Fetch one, or take the cable end first.';
  if(laid<PIECES)return j.source()?'Cable is down. Ramps are on the pallet by the generator. '+laid+' of '+PIECES+' down.':'Last ramp is going in.';return 'Kneel at a ramp and lift the cable in.';
 }
 private readout(){
  const j=this.job,l=j.line,out:string[]=[];if(j.mode==='pull'&&l){const k=l.strain;out.push('PULL <i class="cr-pull" data-heavy="'+(k>.8?2:k>.5?1:0)+'"><i style="transform:scaleX('+k.toFixed(2)+')"></i></i>',Math.round(l.left)+' m LEFT');}else if(j.mode==='slide'&&j.miss)out.push(Math.round(j.miss.off*100)+' cm',Math.round(Math.abs(j.miss.yaw)*57.3)+'°');else if(j.mode==='push')out.push(j.trunk!.speed.toFixed(1)+' m/s');
  const left=GUESS.gates-j.s.time;out.push(left>0?'GATES '+clock(left):'GATES HELD '+clock(-left));return out.map(t=>'<span>'+t+'</span>').join(' ');
 }
 private hud(){
  const d=this.root.dataset,q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!,j=this.job,s=j.s;d.phase=s.phase;d.driving=String(this.active);d.assist=String(this.assistOn);d.mode=j.mode;d.view=this.viewMode;d.sound=this.soundOpen?'open':'';d.late=String(j.late);
  q('.pt-drive').hidden=!this.active;q('.pt-head [data-pt=view]').hidden=!this.active;q('.pt-mid [data-pt=creep]').setAttribute('aria-pressed',String(this.controls.creep));this.turn.draw(this.root);q('.pt-sound').hidden=!this.soundOpen;q('.pt-head [data-pt=sound]').setAttribute('aria-expanded',String(this.soundOpen));
  const card=q('.sl-card'),show=s.phase==='brief'||s.phase==='result'&&this.card;card.hidden=!show;q('.pt-step').hidden=!this.active;d.card=show?s.phase:'';if(!show)return;
  if(s.phase==='result'){const r=score(s);card.innerHTML='<p class="sl-stars" role="img" aria-label="'+r.stars+' of 3 stars">'+STARS(r.stars)+'</p><h3>'+r.total+' points</h3><p class="co-tip">'+(r.late?'Gates held '+r.late+' s. Tip £'+r.tip:'Covered before the gates. Tip £'+r.tip)+'</p><ul>'+(r.lines.length?r.lines.map(l=>'<li><span>'+l.text+'</span><b>'+l.points+'</b></li>').join(''):'<li><span>No snags, and not a trip hazard in sight.</span></li>')+'</ul><div><button type="button" class="main" data-sl="again">Do it again</button>'+photoButton('Cable Crew')+'<button type="button" data-sl="leave">Workshop</button></div>';}
  else card.innerHTML='<h3>'+SHIFT.name+'</h3><p>Run the signal cable between the stage and front of house, and cover it where the public cross. Gates open in '+Math.round(GUESS.gates/60)+' minutes.</p><p class="co-tip">Best: '+STARS(s.stars)+'</p><div><button type="button" class="main" data-sl="start"'+(this.starting===null?'>Start':' disabled>Getting the forklift...')+'</button>'+(this.old?'<button type="button" class="cr-old" data-sl="old">First version</button>':'')+'</div>';
 }
 // ---- Picture ----------------------------------------------------------------
 private resize(){if(this.dead)return;const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(this.quality.ratio);this.renderer.setSize(w,h,false);}
 /** The way the camera should be facing. It comes round slowly, so the stick never swaps over in the hand. */
 private aim():number{
  const j=this.job,me=j.me;if(j.mode==='push')return j.pose.heading;if(j.mode==='guide'||j.mode==='lid')return Math.PI/2-.28;if(j.mode==='slide'){const p=j.s.pieces[j.at];return Math.atan2(p.x-me.x,p.z-me.z);}if(j.mode==='tidy')return j.s.start==='foh'?Math.PI:0;
  if(j.mode==='pull'&&j.line!.caught){/* Caught: look along the cable, so that stick down is a step back towards it. */const p=j.line!.pts,b=p[Math.max(0,p.length-10)];return Math.atan2(me.x-b.x,me.z-b.z);}
  if(j.mode==='pull'){const end=ENDS[j.far!],way=wideWay(j.s.start!,j.s.cx),north=j.s.start==='foh',ahead=way.find(p=>(north?p.z-me.z:me.z-p.z)>2.6)??end;return Math.atan2((ahead.x-me.x)*.75,ahead.z-me.z);}
  const g=this.lead;return g&&Math.hypot(g.x-me.x,g.z-me.z)>(g.last?1.3:.45)?Math.atan2(g.x-me.x,g.z-me.z):this.yaw;
 }
 private shot(dt:number):Shot{
  const tall=this.camera.aspect<.8,look=this.controls.look,j=this.job,s=j.s,me=j.me;
  if(s.phase==='brief'){const a=this.reduced?.3:Math.sin(this.time*.12);return tall?{eye:V(6.6+a,3.6,30.6),target:V(1.2,-.6,23.6),fov:62}:{eye:V(8.4+a,3.1,29.4),target:V(3.4,.7,23.4),fov:46};}
  if(s.phase==='result'){const gate=this.gateShot(tall);if(gate)return gate;/* Then along the path, with the ramps in front and the public coming up to them. */if(this.entering>=0){const a=this.reduced?0:Math.sin(this.showing*.14)*.5;return {eye:V(s.cx-(tall?4.2:5.2),2.8+a*.4,PATH.z1+.8+a),target:V(6,tall?.3:-1.1,20.7),fov:tall?56:44};}const a=this.reduced?0:Math.sin(this.showing*.14);return tall?{eye:V(s.cx-4.6,3.3,PATH.z1+3.4+a),target:V(s.cx+2.6,-.9,PATH.z0+1.7),fov:60}:{eye:V(s.cx-4,2.5,PATH.z1+3+a),target:V(s.cx+2.6,.6,PATH.z0+1.6),fov:50};}
  if(this.watch)return tall?{eye:V(6,3.1,29.6),target:V(.7,.5,23.1),fov:60}:/* Turned so that the gaffer's words, top left, are not over the cab. */{eye:V(6.6,2.7,28),target:V(1,1,24),fov:42};
  if(this.peek){const h=Math.atan2(me.x-STACK.x,me.z-STACK.z),d=tall?4.2:3.6;this.yaw=wrapAngle(h+Math.PI);return {eye:V(STACK.x+Math.sin(h+.3)*d,2.3,STACK.z+Math.cos(h+.3)*d),target:V(STACK.x,.45,STACK.z),fov:tall?52:44};}
  const to=this.aim(),quick=j.mode==='pull'?j.line!.caught?1.8:.9:2.2;this.yaw=this.cut?to:comeRound(this.yaw,to,quick,dt);const yaw=this.yaw,push=j.mode==='push',f=push?V(j.pose.x,.8,j.pose.z):V(me.x,1.05,me.z),close=j.mode==='guide'||j.mode==='lid'||j.mode==='slide';
  if(this.viewMode==='high'){const k=close?0:2.2;return {eye:V(f.x+Math.sin(yaw)*(k-1.6),(close?5.4:tall?13:10.4)*look.zoom,f.z+Math.cos(yaw)*(k-1.6)),target:V(f.x+Math.sin(yaw)*k,0,f.z+Math.cos(yaw)*k),fov:50};}
  const side=this.viewMode==='side',pull=j.mode==='pull';
  if(close){const p=s.pieces[j.at],h=yaw+Math.PI+look.yaw+(side?.9:.35),e=clamp(.72+look.pitch,.15,1.4),d=(tall?3.7:3.1)*look.zoom;return {eye:V(p.x+Math.sin(h)*d*Math.cos(e),Math.sin(e)*d+.3,p.z+Math.cos(h)*d*Math.cos(e)),target:V(p.x,.2,p.z),fov:tall?56:46};}
  // The pull is seen from further back and higher, so the cable coming along behind and the next corner are both in it.
  const d=(pull?tall?6.4:5.6:push?tall?5.2:4.5:tall?4.6:4)*look.zoom*(side?.8:1),h=yaw+Math.PI+look.yaw+(side?.75:pull?.3:.12),e=clamp((side?.24:pull?.62:push?.52:.42)+look.pitch,.05,1.35),on=pull?2.1:1.4;return {eye:V(f.x+Math.sin(h)*d*Math.cos(e),f.y+Math.sin(e)*d+.3,f.z+Math.cos(h)*d*Math.cos(e)),target:V(f.x+Math.sin(yaw)*on,.6,f.z+Math.cos(yaw)*on),fov:tall?62:52};
 }
 private frame(dt:number){
  const v=this.shot(dt),e=v.eye;if(!this.controls.looking&&Math.max(this.wanted.eye.distanceTo(e),this.wanted.target.distanceTo(v.target))>NEW_SHOT)this.cut=true;this.wanted.eye.copy(e);this.wanted.target.copy(v.target);const k=this.cut||this.reduced&&!this.active?1:1-Math.exp(-dt*6);this.cut=false;this.eye.lerp(e,k);this.target.lerp(v.target,k);this.camera.position.copy(this.eye);this.camera.up.set(0,1,0);if(this.viewMode==='high'&&this.active)this.camera.up.set(Math.sin(this.yaw),.02,Math.cos(this.yaw)).normalize();
  // A cable that has caught gives a small tug on the picture.
  const tug=this.job.line?.caught&&!this.reduced?1:0;this.bent+=(tug-this.bent)*Math.min(1,dt*6);const fov=v.fov-1.6*this.bent;this.camera.lookAt(this.target);if(Math.abs(this.camera.fov-fov)>.02){this.camera.fov=lerp(this.camera.fov,fov,k);this.camera.updateProjectionMatrix();}
 }
 private hints(){
  const j=this.job,s=j.s,on=this.active,g=on?this.lead:null,pulse=this.reduced?1:1+.07*Math.sin(this.time*5),m=new T.Matrix4();let n=0;this.arrow.visible=!!g&&j.mode!=='push'&&j.mode!=='pull';if(g&&this.arrow.visible){const y=j.mode==='walk'&&g.last&&g.goal.text==='Ramps'?1.15:.75;this.arrow.position.set(g.x,y+(this.reduced?0:.05*Math.sin(this.time*4)),g.z);if(j.mode==='walk'){m.makeScale(.42*pulse,1,.42*pulse).setPosition(g.x,.02,g.z);this.rings.setMatrixAt(n++,m);}}this.rings.count=n;this.rings.instanceMatrix.needsUpdate=true;
  const k=j.mode==='slide'?s.pieces[j.at].slot:j.mode==='carry'?j.nextSlot(j.me.hands(.62)):-1;this.ghost.visible=on&&k>=0;if(k>=0){const p=slotSpot(s.cx,k);this.ghost.position.set(p.x,0,p.z);this.ghost.rotation.y=Math.PI/2;}
  this.venue.mark(!on?[]:j.mode==='push'?['foh','stage']:j.mode==='pull'?[j.far!]:[]);
 }
 /** The two of them get up and walk clear; only then is the gate walked open, and only then does anybody come in. */
 private ending(dt:number){
  const j=this.job,t=this.end;this.showing+=dt;
  if(t.stage==='waiting'){if(this.showing>(this.reduced?0:WATCH-.6)&&j.toClear<this.way2.moves-.3&&(!this.reduced||!j.toClear))t.start();else if(this.showing>PATIENCE)this.enough();}
  /* The gate waits for them, however long they take. */t.update(j.toClear&&t.stage==='coming'&&t.elapsed+dt>=this.way2.moves?0:dt);const was=this.venue.opened,open=t.stage==='waiting'?0:t.stage==='coming'?this.way2.leaf(t.elapsed):1;this.venue.leaf(open);this.venue.gate(dt,true);
  if(!was&&open)void this.audio.playYard('venue.nye_crowd_cheer',{volume:.5,rate:1});/* They are asked to walk, and they do: nobody comes through until Lee has said so. */if((this.entering>=0||t.stage==='thumbs up')&&!j.toClear)this.cast.welcome(dt,j,Math.min(j.s.cx-7,-11.5));
  if(this.entering>=0)this.entering+=dt;else if(t.over||t.stage==='thumbs up'&&t.wait>THUMB_SHOT){this.entering=0;this.cut=true;}if(this.entering>COMING_IN)this.enough();
 }
 /** At the gate with Lee: they are followed in, and the picture closes up as they come to it. Null while it is all of the path. */
 private gateShot(tall:boolean):Shot|null{
  if(this.card||this.entering>=0||this.showing<WATCH||this.end.stage==='waiting'||!this.cast.people.skin(WHO.gate))return null;const p=this.cast.gateman.actors[0].root.position,far=this.end.here?0:clamp(Math.hypot(p.x-STAND.x,p.z-STAND.z)/3,0,1);
  return {eye:V(GATE_EYE.x,1.6+far*.2,GATE_EYE.z),target:V(p.x,(tall?1.22:1.3)-far*.12,p.z),fov:(tall?42:36)+far*(tall?8:6)};
 }
 update(_dt:number,raw=_dt){
  if(this.dead||document.hidden||!Number.isFinite(raw))return;const total=clamp(raw,0,.3),j=this.job;this.turn.run(total,d=>{this.step(d);return !this.dead;});if(this.dead)return;const s=j.s,done=s.phase==='result';
  if(done)this.ending(total);
  if(this.starting!==null&&(this.starting+=total)>FORK_WAIT)this.go();
  this.drive(total);this.props.sync(total,j,this.time);this.cast.step(total,j,this.props,this.reduced,this.camera,this.view.clientHeight);
  const words=this.noteTime>0?this.note:this.guide();if(words!==this.words){this.words=words;this.root.querySelector('.pt-step')!.textContent=words;}if(this.soundOpen)placeSoundPanel(this.root);if(this.root.dataset.mode!==j.mode)this.hud();
  const r=this.active&&!this.assistOn?j.ready():null,key=r?r.verb+'|'+r.label:'';if(key!==this.actKey){this.actKey=key;const b=this.root.querySelector<HTMLElement>('.co-act')!;b.hidden=!r;if(r){b.children[0].textContent=r.verb;b.children[1].textContent=r.label;}}
  if((this.publish-=total)<=0){this.publish=.05;this.tell();}
  this.skipper.shown=done&&!this.card;this.root.dataset.ending=this.end.stage;this.lead=this.active?this.ahead.look(j,total):null;this.lead2=this.active?this.ahead2.look(j,total,otherGoal(j)):null;this.hints();this.frame(total);this.venue.step(this.camera.position,done?{x:s.cx,z:(PATH.z0+PATH.z1)/2}:s.phase==='brief'?s.trunk:j.me);
  const w=this.view.clientWidth,h=this.view.clientHeight;
  for(const [mark,g] of [[this.way,this.lead],[this.other,this.lead2]] as const){
   if(!this.active||!g||r||this.watch||g.last&&g.left<1.5){mark.hide();continue;}mark.show(g,g.goal.text+' · '+Math.max(1,Math.round(g.left))+' m',this.camera,w,h);
   // The crew buttons and Jim's words are in the top corner: the marker drops below them.
   const [x,y]=mark.root.style.transform.match(/-?[\d.]+/g)!.map(Number),low=w<h?184:x<450?176:0;/* Sideways the gates clock is on the right, just under the middle. */const up=w>h&&x>w-330&&y>h*.44?h*.44-y:0;let down=up||Math.max(0,low-y);
   /* Never one on top of the other. */if(mark===this.other&&!this.way.root.hidden){const [x0,y0]=this.way.root.style.transform.match(/-?[\d.]+/g)!.map(Number),top=y0+parseFloat(this.way.root.style.marginTop||'0');if(Math.abs(x-x0)<170&&Math.abs(y+down-top)<34)down=top+34-y;}
   mark.root.style.marginTop=down.toFixed(0)+'px';
  }
  this.quality.frame();if(this.look){this.look.ease(this.renderer.domElement.dataset.quality);this.look.step(this.camera,this.venue.sun.target.position,lookThings(this.props,this.cast,this.fork?.root));this.root.dataset.light=this.look.steps.join();this.look.render(this.camera);}else this.renderer.render(this.scene,this.camera);this.root.dataset.rendered='true';
 }
 /** What the scene says about itself, for tests and for screen readers' tools. */
 private tell(){
  const d=this.root.dataset,j=this.job,s=j.s,f=(...n:number[])=>n.map(v=>v.toFixed(3)).join(',');d.me=f(j.me.x,j.me.z,j.me.heading);d.yaw=(this.yaw+this.controls.look.yaw).toFixed(3);d.mate=f(j.mate.walk.x,j.mate.walk.z,j.mate.walk.heading);d.matejob=j.mate.job;d.trunk=f(j.pose.x,j.pose.z,j.pose.heading);d.grip=String(j.grip);d.cable=s.cable;d.start=s.start??'';d.pieces=s.pieces.map(p=>p.at+(p.in?'+in':'')+(p.shut?'+shut':'')).join(' ');d.pull=j.line?j.line.strain.toFixed(3):'0';d.caught=j.line?.caught??'';d.left=(j.line?.left??PULL.length).toFixed(2);d.aside=j.aside.toFixed(3);d.time=s.time.toFixed(1);d.gate=this.venue.opened.toFixed(2);d.clear=String(!j.toClear);d.people=String(Object.values(WHO).filter(w=>this.cast.people.skin(w)).length);d.working=String(j.working);d.peek=String(!!this.peek);d.fork=j.drop?f(j.drop.pose.x,j.drop.pose.z,j.drop.pose.heading):'';d.pallet=j.drop&&!j.drop.down?'coming':'down';d.handled=s.pieces.map(p=>p.mate?'mate':p.at==='stack'?'':'me').join(' ');const g=this.lead,e=j.feed?.ground,q=j.mode==='slide'?s.pieces[j.at]:null,t=q?slotSpot(s.cx,q.slot):null;d.goal=g?f(g.goal.x,g.goal.z):'';d.way=g?f(g.x,g.z,g.left):'';d.way2=this.lead2?f(this.lead2.x,this.lead2.z,this.lead2.left):'';d.ground=e?f(e.x,e.z):'';d.row=f(s.cx,PATH.z0,PATH.z1);d.miss=q&&t?f(t.x-q.x,t.z-q.z,wrapAngle(SLOT_YAW-q.yaw)):'';d.calls=String(this.renderer.info.render.calls);d.tris=String(this.renderer.info.render.triangles);
  if(this.active){const r=this.readout();if(r!==this.gauge){this.gauge=r;this.root.querySelector('.pt-gauge')!.innerHTML=r;}}
 }
 destroy(){
  if(this.dead)return;this.dead=true;this.fork?.dispose();this.end.dispose();this.voice.destroy();this.abort.abort();this.observer.disconnect();this.loop?.stop();this.audio.stopAllYard({fade:.15});this.audio.setAmbience(null,{fade:.4});this.audio.setMusicCue('menu');
  this.quality.end();this.look?.dispose();this.cast.dispose();this.props.dispose();this.venue.dispose();this.stock.dispose();for(const m of [this.rings,this.arrow]){m.geometry.dispose();(m.material as T.Material).dispose();}this.ghost.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(o.material as T.Material).dispose();}});this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}

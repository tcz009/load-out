import {siteLit} from '../render/day-look/site-lit';
import {photoButton} from '../ui/shift-photo';
import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {ChapterVoice} from '../game/chapter-voice';
import {SkipEnding} from '../ui/skip-ending';
import {loadCrewSkin} from '../render/crew-skin';
import {WALKERS,handsOf,loadTrussCrew,type TrussModels} from './truss-cast';
import {RiggerDown,SET_OFF} from './rigger-down';
import {DriveControls,NEW_SHOT,placeSoundPanel,showLever} from '../plant/drive-controls';
import {GlassControls,PIT_GLASS} from '../plant/glass-controls';
import {CREW_ROW,CrewTurn,crewPad} from '../plant/crew-turn';import {PICTURE} from '../plant/picture-time';
import {at} from '../plant/forklift-motion';
import {WayMarker,blendShot,type Shot} from '../plant/platform-view';
import {JobQuality} from '../render/job-quality';
import {HoistLevers} from './hoist-levers';
import {TrussAssist} from './truss-assist';
import {drawingOf} from './truss-drawing';
import {TrussHall,loadTrussArt,type TrussArt} from './truss-hall';
import {STILL,TrussJob,type JobEvent,type JobInput} from './truss-job';
import {BEAMS,CORNERS,HALL,LIFT_TOP,HANG,HOOK,REST,SAVE_KEY,SHIFTS,STAGES,STAGE_NAME,TRUSS,beginShift,jointAt,lengthAt,readSave,runEnd,runLength,runMiddle,toDo,unlocked,type Phase,type ShiftPlan,type TrussSave} from './truss-plan';
import {aimShot,crossSide,resultShot} from './light-shots';
import {OWN_KEY,beginOwn,crewCounts,handBack,noteCrew,planOf,readOwn,stampOf,type OwnBar} from './own-bar';
import type {DesignDef} from '../truss/studio';
import {PARTS,inParking,onMark} from './truss-rigging';
import {LIFT,lineUp} from '../scissor/scissor-motion';
import {ScissorRig} from '../scissor/scissor-rig';
import {PUSH,lineUpLength} from './truss-push';
import '../barrier/barrier-shift.css';
import '../barrier/pit-team-shift.css';
import '../scissor/lamp-focus-shift.css';
import './truss-shift.css';
import {setHtml} from '../ui/steady-text';
/** Truss and Hoists: the player wheels truss in, pins it, puts the hoists on,
 * hangs and points the lights while it is low, and flies it level to its line. */
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u;
type Loop=ReturnType<AudioEngine['startYardLoop']>;
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),STARS=(n:number)=>'★★★'.slice(0,n)+'☆☆☆'.slice(0,3-n),/** width of truss in each half of the picture of the ends, metres */END=2.5;
/** A bar the player drew, instead of one of the three shifts. `done` gets the drawing back with what the hands did on it. */
export type OwnBarJob={design:DesignDef;done:(d:DesignDef)=>void;/** the hall is shut, and the stage opens with this bar in its roof */show:()=>void};
export class TrussHoistsShift{
 private bar:OwnBar|null=null;private own:ShiftPlan|null=null;/** another bar is half hung, and is only put away when the player says so */private asks=false;
 readonly root:HTMLElement;
 private save:TrussSave;private job!:TrussJob;private assist:TrussAssist|null=null;private turn=new CrewTurn();private get assistOn(){return this.turn.on;}private renderer:T.WebGLRenderer;private quality:JobQuality;private scene=new T.Scene();private camera=new T.PerspectiveCamera(50,1,.05,90);private endCam=new T.PerspectiveCamera(10,1,1,90);private hall:TrussHall;private view:HTMLElement;private observer:ResizeObserver;private abort=new AbortController();private controls:DriveControls;private levers:HoistLevers;private voice:ChapterVoice;private way:WayMarker;
 private holding=false;private pointers=new Set<number>();private tap=false;private clip=false;private call=false;private second=false;/** drive, up, hands or down, and which thing the hands are on */private part='';private eye=V(0,3,9);private target=V(0,1,0);private wanted={eye:V(0,0,0),target:V(0,0,0)};private cut=true;
 private note='';private noteTime=0;private words='';private gauge='';private stock='';private time=0;private publish=0;private keepIn=1;private soundOpen=false;private dead=false;private finale=-1;private house=1;private lit:number[]=[];private told=new Set<string>();private pick:1|2|3;private reduced:boolean;private rigger:RiggerDown|null=null;private readonly skipper:SkipEnding;private calls=0;private loops:{roll:Loop|null;motor:Loop|null;chain:Loop|null}={roll:null,motor:null,chain:null};private grab=0;private lookWas={yaw:0,pitch:0};
 private constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,art:TrussArt,lift:ScissorRig,private readonly models:TrussModels,private readonly mine:OwnBarJob|null=null){
  let text:string|null=null;try{text=localStorage.getItem(mine?OWN_KEY:SAVE_KEY);}catch{/* private browsing */}
  if(mine){const was=readOwn(text,mine.design);this.asks=was==='other';this.bar=was&&was!=='other'?was:beginOwn(mine.design);this.own=planOf(mine.design);this.save=this.bar.run;/* finished, but closed before the drawing was told */if(this.save.phase==='result'&&!mine.design.flown?.built)mine.done(mine.design=handBack(mine.design,this.bar));}else this.save=readSave(text);this.pick=this.save.shift;
  this.reduced=host.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
  this.root=document.createElement('section');this.root.className='bc-shift pit-team truss-hoists';this.root.dataset.job='truss-hoists';this.root.tabIndex=-1;
  const ring='<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45"/>';
  this.root.innerHTML='<div class="pt-view"></div><div class="th-split" aria-hidden="true"><i></i><b>LEFT END</b><b>RIGHT END</b></div><header class="pt-head"><button type="button" data-pt="exit" aria-label="Back to Jobs">‹ Back</button><div><small>LOAD-IN · RIGGING</small><h2>'+(mine?esc(mine.design.name):'Truss and Hoists')+'</h2></div><button type="button" data-pt="sound" aria-label="Sound levels" aria-expanded="false">♪</button><button type="button" data-pt="view">VIEW</button></header>'
   +'<div class="pt-sound" role="group" aria-label="Sound levels" hidden>'+([['musicVolume','Music'],['ambienceVolume','Venue'],['sfxVolume','Machines'],['voiceVolume','Jim']] as const).map(([k,t])=>{const v=Math.round(audio.getSettings()[k]*100);return '<label><span>'+t+'</span><input type="range" min="0" max="100" step="1" value="'+v+'" data-setting="'+k+'" aria-label="'+t+' volume"/><output data-output="'+k+'">'+v+'%</output></label>';}).join('')+'</div>'
   +'<div class="pt-top"><p class="pt-step" aria-live="polite"></p>'+CREW_ROW+'<p class="pt-stock"></p><p class="pt-voice" aria-live="polite" hidden></p></div>'+crewPad()
   +'<button type="button" class="sl-clamp th-hold" data-hand="hold" aria-label="Hold to tighten" hidden>'+ring+'<circle class="sl-turn" cx="50" cy="50" r="45" pathLength="100"/></svg><b>HOLD</b><small>TIGHT<kbd>SPACE</kbd></small></button>'
   +'<button type="button" class="sl-clamp th-hit" data-hand="hit" aria-label="Swing the hammer when the marker is in the green" hidden>'+ring+'<circle class="th-sweet" cx="50" cy="50" r="45" pathLength="100"/><circle class="th-hand" cx="95" cy="50" r="8"/></svg><b>HIT</b><small>ON GREEN<kbd>SPACE</kbd></small></button>'
   +'<button type="button" class="sl-clamp th-clip" data-hand="clip" aria-label="Put the safety clip on" hidden><b>CLIP</b><small>ON<kbd>C</kbd></small></button><div class="sl-card" hidden></div>';
  const q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!;this.view=q('.pt-view');this.way=new WayMarker(this.root);this.voice=new ChapterVoice(audio,q('.pt-voice'));this.skipper=new SkipEnding(this.root,()=>{this.rigger?.turn.skip();this.cut=true;});
  const all=q('.pt-lift');q('[data-pt=horn]').firstChild!.textContent='Stand clear!';q('[data-pt=creep]').firstChild!.textContent='Slow';
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'hall',{house:()=>this.hall.lit});this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.3;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.info.autoReset=false;this.renderer.domElement.setAttribute('aria-label','3D hall with a lighting truss on chain hoists');this.view.append(this.renderer.domElement);
  this.hall=new TrussHall(this.scene,art,lift,models,audio);this.quality=new JobQuality('truss-hoists',this.renderer,this.scene,1.5,()=>this.resize());host.append(this.root);const signal=this.abort.signal;
  this.levers=new HoistLevers(()=>this.manual(),signal);q('.pt-drive').append(this.levers.root);all.addEventListener('pointerdown',()=>this.levers.pick(0),{signal});
  new GlassControls(this.root,PIT_GLASS,signal);this.controls=new DriveControls(this.root,this.view,this.renderer.domElement,signal,{driving:()=>this.active,manual:()=>this.manual(),press:(k,v)=>this.press(k,v),escape:()=>this.press(this.soundOpen?'sound':'exit',''),leaving:()=>{this.letGo();this.keep();}});
  // Hands: held to tighten, tapped to hammer or clip. Finger, mouse or key.
  for(const b of this.root.querySelectorAll<HTMLButtonElement>('[data-hand]')){
   b.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();e.stopPropagation();this.manual();const k=b.dataset.hand;if(k==='hit')this.tap=true;else if(k==='clip')this.clip=true;else{this.pointers.add(e.pointerId);try{b.setPointerCapture(e.pointerId);}catch{/* optional */}}},{signal});
   b.addEventListener('click',e=>{if(e.detail!==0)return;this.manual();if(b.dataset.hand==='hit')this.tap=true;if(b.dataset.hand==='clip')this.clip=true;},{signal});b.addEventListener('lostpointercapture',e=>this.pointers.delete(e.pointerId),{signal});
  }
  for(const k of ['pointerup','pointercancel'] as const)window.addEventListener(k,e=>this.pointers.delete(e.pointerId),{signal});
  window.addEventListener('keydown',e=>{
   if(!this.active||e.metaKey||e.ctrlKey||e.altKey||(e.target as HTMLElement).tagName==='INPUT')return;const k=e.key.toLowerCase(),b=(e.target as HTMLElement).closest?.('button');
   if(k===' '&&this.hands&&(!b||b.hasAttribute('data-hand')||b.closest('.pt-view'))){e.preventDefault();if(e.repeat)return;this.manual();if(this.job.step?.do==='pin')this.tap=true;else this.holding=true;}
   if(k==='c'&&!e.repeat&&this.job.step?.do==='pin'){this.manual();this.clip=true;}if(this.job.hoisting&&/^[0-4]$/.test(k)&&!e.repeat)this.levers.pick(Number(k));
  },{signal});
  window.addEventListener('keyup',e=>{if(e.key===' ')this.holding=false;},{signal});window.addEventListener('blur',()=>this.letGo(),{signal});document.addEventListener('visibilitychange',()=>this.letGo(),{signal});
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-sl]');if(b&&!b.disabled)this.choose(b.dataset.sl!,Number(b.dataset.value));},{signal});
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);
  audio.setMusicCue('loading');audio.setAmbience('venue.warehouse',{fade:.6});void audio.preloadYard(['machine.winch','machine.lift_stop','kit.chain_run','kit.castors_smooth','kit.truss_1','kit.truss_2','kit.truss_pin','kit.spigot','kit.butterfly_latch','kit.ratchet','kit.velcro','kit.flight_case_1','machine.van_horn','machine.electric_drive','machine.mast_up','machine.hydraulic_release','machine.reverse_beep']);
  this.resize();this.restore();this.renderer.compile(this.scene,this.camera);this.rigger?.warm(()=>{this.renderer.render(this.scene,this.camera);this.renderer.clear();});
 }
 static async create(host:HTMLElement,audio:AudioEngine,exit:()=>void,mine:OwnBarJob|null=null){
  // Approved models only. A missing model stops the job; nothing is faked.
  const [art,lift,models]=await Promise.all([loadTrussArt(),ScissorRig.create(null),loadTrussCrew()]);return new TrussHoistsShift(host,audio,exit,art,lift,models,mine);
 }
 private get plan(){return this.own??SHIFTS[this.save.shift-1];}
 private get active(){return this.save.phase==='work'&&!this.dead;}
 /** On the scissor lift, driving it or working its platform. */
 private get lifting(){return this.active&&!!this.job?.rigging&&this.job.rigPart!=='hands';}
 /** At the work with both hands: the roof beam, a pin, a hoist, a light or the cable. */
 private get hands(){const d=this.job?.step?.do;if(this.job?.rigging)return this.active&&this.job.rigPart==='hands';return this.active&&!!d&&d!=='lay'&&d!=='float'&&d!=='fly';}
 private get split(){return this.active&&this.job.hoisting&&this.second;}
 private keep(){if(this.asks)return;try{if(this.bar)localStorage.setItem(OWN_KEY,JSON.stringify({...this.bar,run:this.save}));else localStorage.setItem(SAVE_KEY,JSON.stringify(this.save));}catch{/* storage full or private: play on */}}
 private letGo(){this.holding=false;this.pointers.clear();this.tap=this.clip=false;this.levers?.clear();}
 private manual(){if(this.assistOn){this.turn.off();this.assist=null;this.say('You have it.');this.hud();}}
 private say(t:string,s=3.2){this.note=t;this.noteTime=s;}
 private play(id:string,volume:number,rate=1){void this.audio.playYard(id,{volume,rate});}
 /** Put the scene in step with the save, on opening and after every change of shift. */
 private restore(){
  this.job=new TrussJob(this.save,this.plan);this.rigger?.dispose();this.rigger=this.save.phase==='result'?null:new RiggerDown(this.models.rigger,this.save.shift,this.scene,this.audio,this.voice,this.reduced,()=>this.play('kit.butterfly_latch',.6));this.hall.layout(this.plan);if(this.plan.walks.length)void this.passers();this.levers.build(this.plan.hoists.length);this.assist=null;this.turn.off();this.finale=this.save.phase==='result'?99:-1;this.house=this.save.phase==='result'&&this.plan.lamps.length?0:1;this.lit=this.plan.lamps.map(()=>0);this.letGo();this.controls.clear();this.controls.resetLook();this.told.clear();this.second=false;this.cut=true;this.noteTime=0;this.pick=this.save.shift;this.hud();
 }
 /** Terry and Colin walk through on the later shifts, so their models are only fetched for those. */
 private walkers:Promise<void>|null=null;
 private passers(){return this.walkers??=Promise.all(WALKERS.map(id=>loadCrewSkin(id).catch(()=>null))).then(m=>{if(!this.dead)this.hall.dressWalkers(m);});}
 /** The job is finished and whoever turns up at the end has had their moment. */
 private get ended(){return this.save.phase==='result'&&(!this.rigger||this.rigger.done);}
 private setPhase(p:Phase){this.save.phase=p;this.keep();this.hud();}
 private choose(k:string,n:number){
  this.audio.play('click');
  if(this.bar&&(k==='shift'||k==='next'))return;if(k==='start')this.asks=false;
  if(this.bar&&k==='again'){this.voice.reset();this.audio.setMusicCue('loading');this.bar=beginOwn(this.mine!.design);this.save=this.bar.run;this.keep();this.restore();return;}
  if(k==='shift'){if((n===1||n===2||n===3)&&unlocked(this.save,n)&&this.save.shift!==n){this.save=beginShift(this.save,n);this.keep();this.restore();}return;}
  if(k==='start'){
   this.setPhase('work');this.cut=true;this.voice.enter('shift-'+this.save.shift,'truss.start');if(this.plan.chains)this.say('Two are up already. You do the last one.',6);this.root.focus({preventScroll:true});return;
  }
  if(k==='again'||k==='next'){const id=(k==='next'?this.save.shift+1:this.save.shift) as 1|2|3;this.voice.reset();this.audio.setMusicCue('loading');this.save=beginShift(this.save,id);this.keep();this.restore();return;}
  if(k==='leave')this.press('exit','');
  if(k==='show'){this.press('exit','');this.mine?.show();}
 }
 private press(k:string,_v:string){
  if(k==='exit'){this.keep();this.exit();return;}
  if(k==='sound'){this.soundOpen=!this.soundOpen;this.hud();return;}
  if(!this.active)return;
  if(k==='view'){this.second=!this.second;this.cut=true;this.controls.resetLook();const d=this.job.step?.do;this.say(this.lifting?this.second?'From above':'Behind the lift':d==='float'||d==='fly'?this.second?'Both ends, side on':'From the control':this.second?'Standing back':'At the work',1.4);}
  if(k==='creep')this.controls.creep=!this.controls.creep;
  if(k==='horn')this.call=true;
  if(this.turn.press(k)){this.assist=null;this.letGo();this.controls.clear();}
  this.hud();
 }
 // ---- Play -----------------------------------------------------------------
 private read():JobInput{
  const raw=this.controls.read(),d=this.job.step?.do,out:JobInput={...STILL,drag:{x:0,y:0},swing:{pan:0,tilt:0},hold:this.holding||this.pointers.size>0,tap:this.tap,clip:this.clip,call:this.call,creep:this.controls.creep};
  if(d==='lay')return {...out,throttle:raw.throttle,steer:raw.steer};if(this.lifting)return {...out,throttle:raw.throttle,steer:raw.steer,all:raw.lift};
  if(this.job.hoisting){const i=this.levers.picked-1,key=i>=0?raw.lift:0;return {...out,all:i>=0?0:raw.lift,levers:this.levers.values.map((v,k)=>k===i?clamp(v+key,-1,1):v)};}
  return {...out,throttle:raw.throttle,steer:raw.steer};
 }
 /** Hands on: the work follows the finger one to one, and the keys nudge it. */
 private hand(dt:number,i:JobInput){
  const look=this.controls.look,px={x:-look.yaw/.006,y:look.pitch/.003};this.controls.look={yaw:0,pitch:0,zoom:look.zoom};const d=this.job.step?.do,h=Math.max(200,this.view.clientHeight),perPixel=2*this.eye.distanceTo(this.target)*Math.tan(this.camera.fov*Math.PI/360)/h;
  if(d==='lamp'&&this.job.light?.hand){const a=this.camera.fov*Math.PI/180/h;i.swing={pan:px.x*a+i.steer*.22*dt,tilt:px.y*a-i.throttle*.16*dt};}
  else{const back=d==='pin'&&CORNERS[(this.job.step as {corner:number}).corner].side<0?-1:1,slow=d==='rig'?.3:d==='pin'?.1:d==='cable'?1.4:.55,/* a long run: each stroke along it takes a good length of cable */gain=d==='cable'?2.5:1;i.drag={x:(px.x*perPixel*gain+i.steer*slow*dt)*back,y:-px.y*perPixel+i.throttle*slow*dt};}
  i.throttle=i.steer=0;this.grab=Math.max(this.grab-dt,Math.abs(px.x)+Math.abs(px.y)>.2?.3:0);
 }
 private step(dt:number){
  this.time+=dt;this.noteTime=Math.max(0,this.noteTime-dt);if(this.finale>=0){this.finale+=dt;if(this.finale>SET_OFF)this.rigger?.turn.start();}
  let i:JobInput=STILL;if(this.active){if(this.assistOn){this.assist??=new TrussAssist();if(this.turn.over(this.save.step+(this.job.rigPart??''))){this.assist=null;this.hud();}else{i=this.assist.next(dt,this.job);if(this.bar&&(i.all||i.levers.some(Boolean)||i.hold||i.swing.pan||i.swing.tilt)&&crewCounts(this.plan,this.save.step,!!this.job.light?.hand))noteCrew(this.bar,this.save.step);if(this.assist.lost){this.turn.off();this.assist=null;i=STILL;this.say('The crew cannot find a clear way from here. Move it out a little and ask again.',5);this.hud();}}}else{i=this.read();if(this.hands)this.hand(dt,i);}}
  this.tap=this.clip=this.call=false;const before=this.job.step,held=this.hands;/* a stroke that finishes the work must not go on to turn the camera */this.input=i;this.job.update(dt,i);const list=this.job.events;this.job.events=[];for(const e of list)this.tell(e);if(this.job.step!==before){this.cut=true;this.letGo();if(held)this.controls.clear();this.controls.resetLook();this.keep();this.hud();}
  // Up at the beam the picture changes to the hands, and back to the levers when they are done.
  const part=this.job.rigPart??'';if(part!==this.part){const was=this.part;this.part=part;if(part==='hands'||was==='hands'){this.letGo();this.controls.clear();this.controls.resetLook();this.cut=true;}this.keep();this.hud();}
  if(this.active&&(this.keepIn-=dt)<=0){this.keepIn=1;this.keep();}
 }
 private input:JobInput=STILL;
 private tell(e:JobEvent){
  if(e.kind==='rig'){
   if(e.what==='over'){this.play('kit.velcro',.45,.8);this.say('Over the beam. Now reach under and bring that end back.',2.6);}
   if(e.what==='met'){this.play('kit.velcro',.35,1.1);this.say('Both ends together. Put the shackle on them.',2.6);}
   if(e.what==='shackled'){this.play('kit.spigot',.6);this.say('Shackle on. Screw its pin in.',2.4);}
   if(e.what==='screwed'){this.play('kit.ratchet',.45,1.2);this.audio.play('place');this.say('Pin is home. Now hang the chain on it.',2.6);}
   if(e.what==='hooked'){this.play('kit.chain_run',.55);this.play('kit.butterfly_latch',.8);this.audio.play('complete');this.say('Hoist '+((this.job.step as {hoist:number}).hoist+1)+' is hanging. Lower right down.',4);}this.keep();
  }else if(e.kind==='handed'){this.play('kit.chain_run',.4,1.1);}
  else if(e.kind==='raised'){this.audio.play('invalid');this.say('Platform is up. Lower right down before you move.',3.4);this.keep();}
  else if(e.kind==='over'){this.play('kit.truss_1',.8);this.say(e.id==='pipes'?'You have touched the red pipe. Come down a little.':'You are right under the beam. Come down and move back a bit.',3.6);this.keep();}
  else if(e.kind==='top'){/* the hands take over there */}
  else if(e.kind==='pin'){
   if(e.what==='set'){this.play('kit.spigot',.6);this.say('In the hole. Hit it when the marker is in the green.',2.6);this.hud();}
   if(e.what==='good')this.play('kit.truss_pin',.95);if(e.what==='fair'){this.play('kit.truss_pin',.7,.9);this.say('Bit early or late. It still moved.',1.4);}if(e.what==='glance'){this.play('kit.truss_1',.35,1.5);this.say('Glanced off. Wait for the green.',1.8);}
   if(e.what==='home'){this.audio.play('place');/* Whatever was being said about hitting it is over. */this.noteTime=0;this.hud();}
   if(e.what==='refused'){this.audio.play('invalid');const h=this.job.pin!;this.say(h.stage==='aim'?'No pin in yet. Bring it to the hole first.':'The pin is only '+Math.round(h.depth*100)+'% in. The clip will not go on until it is home.',3.4);}
   if(e.what==='clipped')this.play('kit.butterfly_latch',.8,1.2);
  }else if(e.kind==='bump'){this.play(e.id.startsWith('case')||e.id.startsWith('motor')?'kit.flight_case_1':e.id.startsWith('length')?'kit.truss_1':'machine.lift_stop',.75);this.say(e.id.startsWith('length')?'You have hit the run. Back off and come in square.':e.id.startsWith('motor')?'Mind the hoists. Back away.':e.id.startsWith('case')?'You have hit the cases. Back away and line up again.':e.id.startsWith('timber')?'Mind the timbers. Back off and go round.':e.id==='person'?'Crew in the way. Stop and wait.':e.id==='lift'?'That is the scissor lift. Back away from it.':'Back away and line up again.',3.2);if(e.id.startsWith('case'))this.voice.react(['gaffer.reaction.cases']);this.keep();}
  else if(e.kind==='cut'){this.play('machine.lift_stop',.35);this.say('You cut up the crew. Give way at the green walkway.',3.6);}
  else if(e.kind==='under'){this.play('machine.lift_stop',.9);this.say('Somebody is under it. Everything has stopped until they are clear.',3.6);this.keep();}
  else if(e.kind==='touch'){this.play('kit.truss_2',.9);this.say('Stop! You have touched the red pipe. Come down a little.',3.6);this.keep();}
  else if(e.kind==='taut')this.play('kit.chain_run',.3,1.3);
  else if(e.kind==='landed')this.play('kit.truss_1',.5,.8);
  else if(e.kind==='tilt'){this.play('kit.truss_2',.55,.8);this.say('Whoa! One end is well up. Level it before you go on.',3.6);}
  else if(e.kind==='called'){this.play('machine.van_horn',.5,1.35);this.say('“Stand clear!” They wait. Go now.',2.6);}
  else if(e.kind==='hung'){this.play('kit.butterfly_latch',.9);this.say('It is on. Now point it at its cross.',2.4);this.cut=true;this.letGo();this.hud();}
  else if(e.kind==='finished'){if(this.bar)this.mine!.done(this.mine!.design=handBack(this.mine!.design,{...this.bar,run:this.save}));this.finale=0;this.turn.off();this.assist=null;this.controls.clear();this.quiet();this.audio.play('complete');this.audio.setMusicCue('menu');this.voice.enter('finale',this.plan.lamps.length?'gaffer.v3.room.preview':'truss.done');this.keep();this.hud();}
  else if(e.kind==='step'){
   const s=e.done,j=this.job,left=(k:typeof s.do)=>j.count(k)-j.done(k);
   if(s.do==='rig'){this.say(left('rig')?'Down. On to the next hoist.':'Chains are up. Now park the lift out of the way.',3.4);}
   if(s.do==='park'){this.play('machine.lift_stop',.5);this.say(j.plan.lay.length<j.plan.lengths.length?'Lift away. The crew have laid their pieces. Wheel in yours.':'Lift away. Now wheel the truss in.',3.6);}
   if(s.do==='lay'){this.play('kit.truss_2',.8);this.say(left('lay')?'Down on its blocks. One more length.':'All laid. Now pin it together.',3);if(!left('lay'))this.voice.react(['truss.join']);}
   if(s.do==='pin'){this.say(left('pin')?'Clipped. Next pin.':'Every pin home and clipped.',2.4);if(!left('pin'))this.voice.react(['truss.complete']);}
   if(s.do==='hook'){this.play('kit.ratchet',.7);const m=this.save.hookMiss.at(-1)??0;this.say((m<=HOOK.spot?'Spot on. ':Math.round(m*100)+' cm off, but it will do. ')+(left('hook')?'Next hoist.':'All on. Take the slack up gently.'),3);}
   if(s.do==='float'){this.audio.play('place');this.say(j.count('lamp')?'Level and clear. Hang the lights while it is low.':'Level and clear. Everybody out from under it.',3.6);}
   if(s.do==='lamp'){const m=this.save.lamps.at(-1)?.miss??0,good=m<=this.plan.focus.spot;this.play('kit.butterfly_latch',.9);this.audio.play(good?'complete':'place');if(good)this.voice.react(['placement.perfect']);this.say((good?'Spot on. ':Math.round(m*100)+' cm off, but it will do. ')+'Light '+(s.lamp+1)+' is tight.',3);}
   if(s.do==='cable'){this.play('kit.velcro',.8);this.say('Cable is on. Everybody out from under it, then fly it.',3.6);}
  }
 }
 // ---- What the player is told ----------------------------------------------
 private guide(){
  const j=this.job,s=j.step,first=this.save.shift===1;if(!s||!this.active)return '';
  if(s.do==='rig'){
   const n=s.hoist+1,p=j.lift.pose,m=j.mark,h=j.hands!;
   if(j.rigPart==='hands')return {over:'Pass the strap up and over the beam. Drag up, then left.',under:'Bring that end back under the beam.',shackle:'Bring the shackle up to both ends of the strap.',pin:'Screw the pin in. Swipe to the right.',hook:'Hang the chain hook on the shackle.'}[h.doing??'hook'];
   if(j.rigPart==='down')return 'Hoist '+n+' is hanging. Lower right down.';
   if(j.rigPart==='up')return j.lift.lowered?j.mate.pass<1?j.mate.pass>0?'Hold on. They are handing you the end of the chain.':'Stop there.':'Lined up. Take the platform right up to the beam.':'Up to the beam.';
   if(!j.lift.lowered)return 'Lower right down before you move.';const e=lineUp(p,m),far=Math.hypot(e.across,e.along);if(far<1.7)return Math.abs(e.yaw)>.2?'Turn it straight, nose to the beam.':Math.abs(e.across)>.3?'A bit too far '+(e.across>0?'left':'right')+' of the box.':e.along<0?'Forward a little.':'Back a little.';
   return first&&!s.hoist?'Drive the lift to the yellow box under the beam.':'Hoist '+n+'. Lift to the yellow box'+(j.done('rig')?', straight back.':'.');
  }
  if(s.do==='park')return !j.lift.lowered?'Lower right down before you move.':inParking(j.lift.pose,this.plan.bay)?'Stop there.':'Park the lift in the green box, out of the way.';
  if(s.do==='lay'){
   if(j.setting>0)return 'Hold it there. The crew have the other end.';const e=lineUpLength(j.push!.pose,lengthAt(this.plan,s.length));if(e.along>2.4)return first&&!j.done('lay')?'Wheel the truss to the marks on the floor.':'Next length: '+this.plan.lengths[s.length]+' m. Wheel it in.';
   return Math.abs(e.across)>.2?'A bit more '+(e.across>0?'away from you':'towards you')+', in line with the run.':Math.abs(e.yaw)>.1?'Straighten it up with the run.':e.along>.24?'In line. Ease it up to the end.':e.along<-.24?'Too far. Pull it back.':'Slow down and let them take it.';
  }
  if(s.do==='pin'){const h=j.pin!,n='Pin '+(j.done('pin')+1)+' of '+j.count('pin')+', '+CORNERS[s.corner].name;return h.stage==='aim'?n+'. Drag it to the hole.':h.stage==='drive'?n+'. HIT on the green.':'It is home. Put the clip on.';}
  if(s.do==='hook'){const h=j.hook!;return h.miss>HOOK.ring?'Hoist '+(s.hoist+1)+'. Slide it along to the red tape.':h.miss>HOOK.spot?'Nearly. A touch more, then hold.':'On the tape. Hold until it is tight.';}
  if(s.do==='lamp'){const w=j.light!,f=this.plan.focus;if(!w.hand)return w.slide.miss>HOOK.ring?'Light '+(s.lamp+1)+'. Slide it along to the yellow tape.':'On the tape. Hold until it is tight.';const m=w.hand.miss;return m>f.ring?'Drag to swing the light on to cross '+(s.lamp+1)+'.':m>f.spot&&!w.hand.clamp?'Nearly there. A touch more, then hold.':f.creep&&w.hand.clamp>0?'It creeps as it bites. Nudge it back.':'On the cross. Hold until it is tight.';}
  if(s.do==='cable')return 'Run the cable along the truss. Drag to the right.';
  if(j.stopped)return 'Stopped. Somebody is underneath.';const r=j.rig,t=j.target,slack=r.hoists.findIndex((_,i)=>!r.taut(i)),lean=r.tilt,off=j.off;
  if(slack>=0&&r.down)return first?'Take the slack up. Slide ALL up, gently.':'Take the slack up, all together.';if(j.coming)return 'Somebody is about to walk under. Wait, or call them.';
  if(slack>=0)return 'Hoist '+(slack+1)+' is slack. Bring it up to the others.';if(Math.abs(lean)>t.level*1.6)return (lean>0?'Right':'Left')+' end is high. Trim it level.';
  if(Math.abs(off)>t.near)return off<0?s.do==='float'?'Up to the line, about shoulder height.':'Fly it up to the line. Keep it level.':'Over the line. Come down a little.';
  return Math.abs(lean)>t.level?(lean>0?'Right':'Left')+' end is a touch high.':r.moving?'On the line. Let go and look.':'Hold it there. Look: level, clear, nothing caught.';
 }
 private readout(){
  const j=this.job,s=j.step;if(!s)return '';const out:string[]=[];if(j.rigging){const v=j.lift.pose.speed;out.push(j.rigPart==='hands'?'AT THE BEAM':j.lift.lowered?(v>.03?'FWD ':v<-.03?'REV ':'STOP ')+Math.abs(v).toFixed(1)+' m/s':'PLATFORM '+j.lift.pose.floor.toFixed(1)+' m');if(s.do==='rig')out.push('HOIST '+(s.hoist+1)+'/'+(this.plan.chains?this.plan.hoists.length:j.count('rig')));}else if(s.do==='lay'){const v=j.push!.pose.speed;out.push((v>.03?'FWD ':v<-.03?'BACK ':'STOP ')+Math.abs(v).toFixed(1)+' m/s');}
  else if(s.do==='pin')out.push('PIN '+Math.round(Math.max(0,j.pin!.depth)*100)+'% IN');else if(s.do==='hook')out.push(Math.round(j.hook!.miss*100)+' cm OFF');else if(s.do==='lamp')out.push(Math.round((j.light!.hand?.miss??j.light!.slide.miss)*100)+' cm OFF');
  else if(j.hoisting)out.push(j.rig.height(j.rig.middle).toFixed(2)+' m','LINE '+j.target.at.toFixed(2)+' m');if(this.assistOn)out.push('CREW');return out.map(t=>'<span>'+t+'</span>').join(' ');
 }
 private hoistsOut(){
  const r=this.job.rig,avg=r.hoists.reduce((n,_,i)=>n+r.height(r.hoists[i].x),0)/r.hoists.length;r.hoists.forEach((h,i)=>{const slack=r.slack(i),d=Math.round((r.height(h.x)-avg)*100);this.levers.show(i,slack>.012?'SLACK':this.plan.numbers?(d>0?'+':'')+d+' cm':'TIGHT',slack>.012?'slack':this.plan.numbers&&Math.abs(d)<=3?'good':'');});
  if(this.assistOn){this.input.levers.forEach((v,i)=>this.levers.mirror(i,v));showLever(this.root.querySelector<HTMLElement>('.pt-levers .pt-lift')!,this.input.all,Math.abs(this.input.all)>.01);}else if(this.levers.picked)this.levers.mirror(this.levers.picked-1,this.input.levers[this.levers.picked-1]??0);
 }
 private hud(){
  const d=this.root.dataset,q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!,s=this.job.step,a=this.active;d.phase=this.save.phase;d.shift=this.bar?'own':String(this.save.shift);d.mine=this.bar?String(!this.bar.crewDid.length):'';d.driving=String(a);d.assist=String(this.assistOn);d.do=a&&s?s.do:'';d.hands=String(this.hands);d.hoisting=String(a&&this.job.hoisting);d.lift=String(this.lifting);d.part=a?this.job.rigPart??'':'';d.split=String(this.split);d.sound=this.soundOpen?'open':'';d.done=String(this.save.step);
  q('.pt-drive').hidden=!a;q('[data-pt=view]').hidden=!a;const pin=this.hands&&s?.do==='pin'?this.job.pin!:null;q('.th-hold').hidden=!(this.hands&&(s?.do==='hook'||s?.do==='lamp'));q('.th-hit').hidden=!pin||pin.stage==='aim'||pin.stage==='clip';q('.th-clip').hidden=!pin||pin.stage==='aim';q('.th-clip').classList.toggle('ready',pin?.stage==='clip');
  // The same lever: the lift's platform first, every hoist later.
  const lift=this.job.rigging,up=q('.pt-levers [data-pt-hold=up]'),down=q('.pt-levers [data-pt-hold=down]');q('.pt-stick').setAttribute('aria-label',(lift?'Drive and steer the scissor lift':'Push and steer the trolley')+'. Drag from where you touch. Keyboard W A S D');q('.pt-levers .pt-lift').setAttribute('aria-label',lift?'Platform. Slide up to raise, down to lower':'Every hoist together. Slide up to raise, down to lower');up.setAttribute('aria-label',lift?'Raise the platform':'Raise every hoist');down.setAttribute('aria-label',lift?'Lower the platform':'Lower every hoist');up.querySelector('small')!.firstChild!.textContent=lift?'UP':'ALL UP';down.querySelector('small')!.firstChild!.textContent=lift?'DOWN':'ALL DOWN';
  if(pin){const w=pin.rule.sweet*200;q<HTMLElement>('.th-sweet').style.cssText='stroke-dasharray:'+w+' '+(100-w)+';stroke-dashoffset:'+w/2;}
  q('.pt-mid [data-pt=creep]').setAttribute('aria-pressed',String(this.controls.creep));this.turn.draw(this.root);q('.pt-sound').hidden=!this.soundOpen;q('.pt-head [data-pt=sound]').setAttribute('aria-expanded',String(this.soundOpen));
  const card=q('.sl-card'),result=this.save.phase==='result',show=this.save.phase==='brief'||this.ended;card.hidden=!show;q('.pt-step').hidden=!a;d.card=show?this.save.phase:'';if(!show)return;const p=this.plan;
  if(result){const r=this.job.result(),next=!this.bar&&this.save.shift<3;setHtml(card,'<p class="sl-stars" role="img" aria-label="'+r.stars+' of 3 stars">'+STARS(r.stars)+'</p>'+(this.bar?'<p class="th-stamp">'+esc(this.plan.name)+' · '+stampOf(this.mine!.design.flown)+'</p>':'')+'<h3>'+r.total+' points</h3><ul>'+(r.lines.length?r.lines.map(l=>'<li><span>'+l.text+'</span><b>'+l.points+'</b></li>').join(''):'<li><span>Every pin home, dead level and nobody under it.</span></li>')+'</ul><div>'+(next?'<button type="button" class="main" data-sl="next">Shift '+(this.save.shift+1)+'</button>':'')+(this.bar?'<button type="button" class="main th-show" data-sl="show">See it at the show</button>':'')+'<button type="button" data-sl="again">Do it again</button>'+photoButton('Truss and Hoists')+'<button type="button" data-sl="leave">Jobs</button></div>');}
  else setHtml(card,(this.bar?this.asks?'<p class="th-asks">You have another bar half hung. Start puts that one away.</p>':'':'<div class="sl-tabs" role="group" aria-label="Shift">'+SHIFTS.map(o=>{const open=unlocked(this.save,o.id);return '<button type="button" data-sl="shift" data-value="'+o.id+'" aria-pressed="'+(o.id===this.pick)+'"'+(open?'':' disabled')+' aria-label="Shift '+o.id+', '+(open?this.save.stars[o.id-1]+' of 3 stars':'finish shift '+(o.id-1)+' first')+'">Shift '+o.id+'<small>'+(open?STARS(this.save.stars[o.id-1]):'Locked')+'</small></button>';}).join('')+'</div>')+'<h3>'+esc(p.name)+'</h3><p>'+p.brief+'</p>'+drawingOf(p)+'<ol class="th-todo">'+toDo(p).map(t=>'<li>'+t+'</li>').join('')+'</ol><div><button type="button" class="main" data-sl="start">Start</button></div>');
 }
 // ---- Picture --------------------------------------------------------------
 private resize(){if(this.dead)return;const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(this.quality.ratio);this.renderer.setSize(w,h,false);this.cut=true;}
 /** Looked for once, not in every picture. */private last:{key:string;shot:Shot}|null=null;
 private shot():Shot{
  const p=this.plan,j=this.job,s=j.step,aspect=this.camera.aspect,tall=aspect<.8,look=this.controls.look,mid=runMiddle(p),len=runLength(p),x0=p.x0,end=runEnd(p);
  /** Far enough back to get `w` metres across the picture. */
  const back=(w:number,fov:number)=>w/2/(Math.tan(fov*Math.PI/360)*aspect);
  if(this.save.phase==='brief'){const a=this.reduced?.3:this.time*.08;return tall?{eye:V(x0-3.4+Math.sin(a)*.8,3.3,6.2),target:V(mid-len*.12,-.6,-.4),fov:62}:{eye:V(x0-2.6+Math.sin(a)*1.4,3.4,8.2),target:V(mid+len*.16,1.2,-1.6),fov:50};}
  if(this.rigger?.on)return this.rigger.shot(aspect<1);
  if(!s||this.save.phase==='result'){const y=j.rig.height(mid),key=[y.toFixed(3),aspect.toFixed(3),!!this.rigger,this.save.lamps.map(l=>l.x+','+l.aim.pan+','+l.aim.tilt)].join();if(this.last?.key!==key)this.last={key,shot:resultShot(p,this.save.lamps,y,this.rigger?this.rigger.stops:null,aspect)};const s=this.last.shot;return {eye:s.eye.clone(),target:s.target.clone(),fov:s.fov};}
  if(j.rigging){
   const q=j.lift.pose,o=(x:number,y:number,z:number)=>{const n=at(q,x,z);return V(n.x,y,n.z);},mark=s.do==='rig'?p.hoists[s.hoist]:q.x-2,wide=tall?1:.8;
   if(j.rigPart==='hands'){
    const over=j.hands!.doing==='over',y=BEAMS.y;if(this.second)return {eye:V(mark+2.7,y+.35,3.3),target:V(mark+.45,y-.35,0),fov:tall?52:40};
    // Looking along the top of the steel while the strap goes over. Then from its open side, so that no rail, arm or head is in front of the hands.
    return over?{eye:V(mark+.19,y+.8,1.5),target:V(mark+.15,y+.06,0),fov:(tall?54:44)*look.zoom}:{eye:V(mark-.66,y-.48,1.2),target:V(mark+.07,y-(tall?.2:.24),0),fov:(tall?50:40)*look.zoom};
   }
   if(this.second){const f=o(0,0,1.2);return {eye:V(f.x,(tall?14:11)*look.zoom,f.z+.02),target:f,fov:46};}
   const d=(tall?6.3:5.2)*look.zoom,h=q.heading+Math.PI+look.yaw+.3,e=clamp(.4+look.pitch,.08,1.35),f=o(0,1.25,.5),low:Shot={eye:V(f.x+Math.sin(h)*d*Math.cos(e),f.y+Math.sin(e)*d+.55,f.z+Math.cos(h)*d*Math.cos(e)),target:o(0,tall?1:1.15,tall?1.5:1.8),fov:tall?60:50},up=clamp((q.floor-LIFT.down-.2)/1.5,0,1);if(!up)return low;
   // Going up: round to their left while it is still under the pipework, then up beside them with the beam in sight.
   return blendShot(low,{eye:o(3.3*wide,q.floor+1.75,-1),target:o(0,Math.min(BEAMS.y,q.floor+1.2),.75),fov:tall?62:52},up*up*(3-2*up));
  }
  if(s.do==='lay'){
   const a=j.push!.pose,h=a.heading+Math.PI+look.yaw+.34,o=(x:number,z:number)=>at(a,x,z);if(this.second){const f=o(0,.6);return {eye:V(f.x,(tall?13:10)*look.zoom,f.z+.02),target:V(f.x-.6,0,f.z-.4),fov:46};}
   const d=(tall?5.4:4.7)*look.zoom,e=clamp(.52+look.pitch,.12,1.3),f=o(0,-.4),t=o(0,1.3);return {eye:V(f.x+Math.sin(h)*d*Math.cos(e),1+Math.sin(e)*d,f.z+Math.cos(h)*d*Math.cos(e)),target:V(t.x,.45,t.z),fov:tall?62:52};
  }
  if(s.do==='pin'){
   const k=CORNERS[s.corner],x=jointAt(p,s.joint),y=j.bottom(x)+TRUSS.half+(k.top?1:-1)*TRUSS.chord,o=k.side,z=o*TRUSS.chord;if(this.second)return {eye:V(x-1.5,1.9,o*2.7),target:V(x,.35,0),fov:tall?60:46};
   return {eye:V(x-.55*o,y+.62,z+o*.56),target:V(x+(tall?.02:.1)*o,y+(tall?-.055:-.015),z),fov:(tall?58:42)*clamp(look.zoom,.8,1.3)};
  }
  if(s.do==='hook'){const x=j.hook!.mark,y=j.bottom(x)+.55;return this.second?{eye:V(x-3.4,2.6,5.4),target:V(x,.8,0),fov:tall?60:46}:{eye:V(x+.5,y+1.35,3.3),target:V(lerp(x,j.hook!.at,.35),y-(tall?.22:.02),0),fov:(tall?56:42)*look.zoom};}
  if(s.do==='lamp'){
   const w=j.light!,x=w.slide.at,side=crossSide(p.lamps[s.lamp]);if(!w.hand)return this.second?{eye:V(x-3,2.3,5),target:V(x,1.1,0),fov:tall?60:46}:{eye:V(lerp(p.lamps[s.lamp].x,x,.5)+(tall?1.35:1.5),1.85,2.1),target:V(lerp(p.lamps[s.lamp].x,x,.5)+(tall?.05:-.1),1.18-(tall?.2:0),0),fov:(tall?54:44)*look.zoom};
   return this.second?{eye:V(x+side*2.8,2,1.6),target:V(x-side*.4,.7,-.6),fov:tall?62:50}:aimShot(p,s.lamp,x,aspect,look.zoom);
  }
  if(s.do==='cable'){const x=j.cable!.at;return this.second?{eye:V(x-3.6,2.6,5),target:V(x+1,1.3,0),fov:tall?60:48}:{eye:V(x+(tall?1.45:1.7),2.2,2.1),target:V(x+(tall?.25:.4),1.5-(tall?.12:0),0),fov:(tall?56:48)*look.zoom};}
  // At the hoist control. Upright, look along the run from its near end so that every hoist is in the picture.
  const y=j.rig.height(mid),yaw=look.yaw,far=look.zoom;
  if(tall){
   const d=(len>12?5.4:5)*far,z=(len>12?3.3:4.9)*far,ex=x0-d,near=Math.atan2(d,z),away=Math.atan2(d+len,z),a=(near+away)/2+yaw*.5,ey=clamp(y*.5+2.1,2.7,5)+look.pitch*2,r=Math.hypot(d+len*.35,z);
   return {eye:V(ex,ey,z),target:V(ex+Math.sin(a)*r,lerp(ey,y,.8)-(s.do==='fly'?1.1:.9),z-Math.cos(a)*r),fov:64};
  }
  const fov=46,d=clamp(back(len+2.6,fov),7.5,19)*far;return {eye:V(mid+Math.sin(yaw)*d*.7,clamp(y*.45+1.7+look.pitch*3,1.5,7.5),d),target:V(mid,Math.max(1,y*.72),0),fov};
 }
 private frame(dt:number){
  const v=this.shot(),e=v.eye;if(this.job.rigging&&this.active&&!(this.second&&!this.hands)){e.x=clamp(e.x,HALL.x0+.5,HALL.x1-.5);e.z=clamp(e.z,HALL.z0+.6,HALL.z1-.7);e.y=clamp(e.y,.4,HALL.h-.35);}if(!this.controls.looking&&Math.max(this.wanted.eye.distanceTo(e),this.wanted.target.distanceTo(v.target))>NEW_SHOT)this.cut=true;this.wanted.eye.copy(e);this.wanted.target.copy(v.target);
  const k=this.cut||this.reduced&&!this.active?1:1-Math.exp(-dt*6);this.cut=false;this.eye.lerp(e,k);this.target.lerp(v.target,k);this.camera.position.copy(this.eye);this.camera.lookAt(this.target);if(Math.abs(this.camera.fov-v.fov)>.02){this.camera.fov=k===1?v.fov:lerp(this.camera.fov,v.fov,k);this.camera.updateProjectionMatrix();}
 }
 private draw(){
  // First, as easing the picture can change its size and how often shadows are drawn.
  this.quality.frame();const r=this.renderer,w=this.view.clientWidth,h=this.view.clientHeight,shadows=r.shadowMap.autoUpdate;r.info.reset();if(!this.split){r.setScissorTest(false);r.setViewport(0,0,w,h);this.hall.seenFrom(this.camera.position.z);r.render(this.scene,this.camera);}
  else{
   // Each end from the side and from far off, so that level looks level across the middle.
   const c=this.endCam,half=w/2,y=this.job.rig.height(this.job.rig.middle),far=26;c.aspect=half/h;c.fov=2*Math.atan(END/2/c.aspect/far)*180/Math.PI;c.updateProjectionMatrix();this.hall.seenFrom(far);r.setScissorTest(true);
   for(const right of [0,1]){const x=right?runEnd(this.plan)-END/2+.25:this.plan.x0+END/2-.25,eye=y+.3-(h>w?.35:0)*END/2/c.aspect*.5;c.position.set(x,eye,far);c.lookAt(x,eye,0);r.setViewport(right*half,0,half,h);r.setScissor(right*half,0,half,h);r.render(this.scene,c);r.shadowMap.autoUpdate=false;}
   r.shadowMap.autoUpdate=shadows;r.setScissorTest(false);
  }
  this.calls=r.info.render.calls;
 }
 private lights(dt:number){
  const s=this.job.step,result=this.save.phase==='result',t=this.finale,still=this.reduced,n=this.plan.lamps.length,at=s?.do==='lamp'&&this.active?s.lamp:-1,pointing=at>=0&&!!this.job.light!.hand,house=result&&n?this.rigger?.on?.6:this.rigger?.turn.here?.3:still?0:clamp(1-(t-.6)/1.4,0,1):pointing?.3:1;this.house+=(house-this.house)*(this.cut?1:Math.min(1,dt*(result?6:3)));this.hall.house(this.house);
  this.lit=this.lit.map((was,i)=>{const want=result?still?1:clamp((t-1.8-i*.5)/.35,0,1):i===at&&pointing?1:pointing&&i<at?.25:0;return Math.abs(want-was)<.004?want:was+(want-was)*Math.min(1,dt*9);});this.hall.beams(i=>this.lit[i],0);if(result&&!this.told.has('card')&&this.ended){this.told.add('card');this.hud();}
 }
 private quiet(){for(const k of ['roll','motor','chain'] as const){this.loops[k]?.stop(.15);this.loops[k]=null;}}
 private liftNoise=false;private heard=0;
 private sound(){
  const j=this.job,roll=this.active&&j.push&&!j.setting?Math.abs(j.push.pose.speed)/PUSH.forward:0,lift=this.active&&j.hoisting?Math.max(...j.rig.hoists.map(h=>Math.abs(h.speed)))/.36:0,down=j.rig.hoists.some(h=>h.speed<-.02);
  if(j.rigging&&this.active){this.liftNoise=true;this.hall.rig.lift.sound(this.audio,this.heard,j.lift.pose);}else if(this.liftNoise){this.liftNoise=false;this.hall.rig.lift.quiet();}
  const set=(k:'roll'|'motor'|'chain',id:string,v:number,volume:number,rate:number)=>{if(v>.03&&!this.loops[k])this.loops[k]=this.audio.startYardLoop(id,{volume:.01,rate,fadeIn:.05});if(v<=.03&&this.loops[k]){this.loops[k]!.stop(.1);this.loops[k]=null;}this.loops[k]?.setVolume(volume*Math.min(1,.35+v*.65));this.loops[k]?.setRate(rate);};
  set('roll','kit.castors_smooth',roll,.55,.75+roll*.4);set('motor','machine.winch',lift,.55,(down?.78:.9)+lift*.18);set('chain','kit.chain_run',lift,.28,.9+lift*.2);
 }
 update(_dt:number,raw=_dt){
  if(this.dead||document.hidden||!Number.isFinite(raw))return;const total=clamp(raw,0,this.lifting&&!this.assistOn?PICTURE.machine:.3),gone=this.turn.run(total,d=>{this.step(d);return !this.dead;});if(this.dead)return;
  const j=this.job,s=j.step,result=this.save.phase==='result';this.heard=total;this.hall.levers={throttle:this.input.throttle,steer:this.input.steer,lift:this.input.all};const down=this.rigger?.turn.stage??'staying';this.hall.leave=result?this.finale:-1;this.hall.gone=result&&down!=='waiting';this.hall.sync(result?total:gone,j,this.time,this.reduced);this.hall.cast.update(total,this.camera,this.view.clientHeight,result?total:gone);this.rigger?.update(total,this.camera,this.view.clientHeight);this.skipper.shown=result&&!this.ended;this.root.dataset.ending=this.rigger?.turn.stage??'';this.lights(total);this.sound();
  const p=j.push?.pose,f=j.rigging&&this.save.phase!=='brief'?j.lift.pose:s?.do==='lay'&&p?p:s?.do==='pin'?{x:jointAt(this.plan,s.joint),z:0}:s?.do==='hook'?{x:j.hook!.at,z:0}:s?.do==='lamp'?{x:j.light!.slide.at,z:0}:s?.do==='cable'?{x:j.cable!.at,z:0}:{x:runMiddle(this.plan),z:0};this.hall.follow(f.x,f.z);
  const words=this.noteTime>0?this.note:this.guide();if(words!==this.words){this.words=words;this.root.querySelector('.pt-step')!.textContent=words;}if(this.soundOpen)placeSoundPanel(this.root);
  const hold=j.hook?.grip??j.light?.hand?.clamp??j.light?.slide.grip??0;this.root.querySelector<SVGElement>('.sl-turn')!.style.strokeDashoffset=String(100-hold*100);this.root.querySelector('.th-hold')!.classList.toggle('on',this.holding||this.pointers.size>0);
  if(j.pin&&j.pin.stage!=='aim'){const a=j.pin.swing*Math.PI*2,m=this.root.querySelector<SVGElement>('.th-hand')!;m.setAttribute('cx',(50+45*Math.cos(a)).toFixed(1));m.setAttribute('cy',(50+45*Math.sin(a)).toFixed(1));}
  if(this.active&&j.hoisting)this.hoistsOut();
  if((this.publish-=total)<=0){this.publish=.05;this.report();}
  this.frame(total);if(this.active&&j.rigging&&(j.rigPart==='drive'||s?.do==='park')){const to=j.mark,a=j.lift.pose,far=Math.hypot(to.x-a.x,to.z-a.z);if(j.lift.lowered&&(s?.do==='rig'?!onMark(a,to):!inParking(a,to)))this.way.show(to,(s?.do==='rig'?'Hoist '+(s.hoist+1)+' · ':'Park here · ')+Math.max(1,Math.round(far))+' m',this.camera,this.view.clientWidth,this.view.clientHeight);else this.way.hide();}else if(this.active&&s?.do==='lay'&&!j.setting){const to={x:lengthAt(this.plan,s.length),z:0},a=j.push!.pose,far=Math.hypot(to.x-a.x,to.z-a.z);if(far>.8)this.way.show(to,Math.max(1,Math.round(far))+' m to go',this.camera,this.view.clientWidth,this.view.clientHeight);else this.way.hide();}else if(this.active&&s?.do==='pin'&&j.pin!.stage==='aim'){const k=CORNERS[s.corner];this.way.show({x:jointAt(this.plan,s.joint)-.07*k.side,y:REST+TRUSS.half+(k.top?1:-1)*TRUSS.chord+.09,z:k.side*TRUSS.chord},'Pin goes in here',this.camera,this.view.clientWidth,this.view.clientHeight);}else this.way.hide();
  this.draw();this.root.dataset.rendered='true';void result;void HANG;
 }
 /** What the tests, and the browser player, read. */
 private report(){
  const d=this.root.dataset,j=this.job,r=j.rig,p=j.push?.pose,n=(...v:number[])=>v.map(q=>q.toFixed(3)).join(',');d.clock=this.time.toFixed(3);d.push=p?n(p.x,p.z,p.heading,p.speed):'';d.setting=String(j.setting>0);if(j.rigging){const l=j.lift.pose,h=j.hands,w=h?.way();d.pose=n(l.x,l.z,l.heading,l.floor,l.speed,l.steer);d.mate=n(j.mate.x,j.mate.z,j.mate.pass);d.work=h&&j.rigPart==='hands'?(PARTS[h.did]??'done')+','+n(h.part,h.at.x,h.at.y,w!.x,w!.y,h.miss):'';}else d.pose=d.mate=d.work='';d.player=this.hall.gone?'gone':'here';{const q=handsOf(this.hall.cast.skin(this.hall.player)!),k=this.hall.cast.skin(this.hall.mate)!,o=handsOf(k);d.grip=n(...q.gap,...q.bend);d.mateGrip=n(...o.gap,...o.bend);}d.pin=j.pin?[j.pin.stage,n(j.pin.at.x,j.pin.at.y,j.pin.depth,j.pin.swing,j.pin.blow)].join(','):'';d.hand=j.hook?n(j.hook.at-j.hook.mark,j.hook.grip):j.light?j.light.hand?n(j.light.hand.miss,j.light.hand.clamp):n(j.light.slide.at-j.light.slide.mark,j.light.slide.grip):j.cable?n(j.cable.at-j.cableEnds.to,0):'';
  d.aim=j.light?.hand?n(j.light.hand.want.pan,j.light.hand.want.tilt,j.wanted!.pan,j.wanted!.tilt):'';d.hoists=j.hoisting?r.hoists.map(h=>h.hook.toFixed(3)).join(','):'';d.rig=n(r.height(r.x0),r.height(r.x1),j.off,j.look);d.under=String(j.stopped);d.coming=String(j.coming);d.look=String(j.look>0);const t=this.save.tally;d.tally=[t.raised,t.bumps,t.cuts,t.glances,t.refused,t.under,t.touches,t.tilts,Math.round(t.time)].join(',');d.crew=j.walkers.filter(w=>j.active(w)).map(w=>n(w.who.x,w.who.z,w.who.walking?1:0)).join('|');d.calls=String(this.calls);d.fov=String(this.camera.fov);d.reach=String(2*this.eye.distanceTo(this.target)*Math.tan(this.camera.fov*Math.PI/360)/Math.max(200,this.view.clientHeight));
  if(this.active){const g=this.readout();if(g!==this.gauge){this.gauge=g;this.root.querySelector('.pt-gauge')!.innerHTML=g;}}
  const done=STAGES.filter(k=>j.count(k)),now=j.step?.do,line=this.active?done.map(k=>{const a=j.done(k),c=j.count(k);return (k===now?'▸ ':'')+STAGE_NAME[k]+(a>=c?' ✓':c>1?' '+a+'/'+c:'');}).join(' · '):'';if(line!==this.stock){this.stock=line;this.root.querySelector('.pt-stock')!.textContent=line;}
 }
 destroy(){
  if(this.dead)return;this.keep();this.dead=true;this.voice.destroy();this.abort.abort();this.observer.disconnect();this.quiet();this.audio.stopAllYard({fade:.15});this.audio.setAmbience(null,{fade:.4});this.audio.setMusicCue('menu');this.quality.end();this.rigger?.dispose();this.hall.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}

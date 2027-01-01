import {photoButton} from '../ui/shift-photo';
import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {JobQuality} from '../render/job-quality';
import {ChapterVoice} from '../game/chapter-voice';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk} from '../barrier/section-carry';
import {DriveControls,NEW_SHOT,placeSoundPanel} from '../plant/drive-controls';
import {CREW_ROW,CrewTurn,crewPad} from '../plant/crew-turn';
import {PICTURE} from '../plant/picture-time';
import {at,overlaps,type Solid} from '../plant/forklift-motion';
import {LampHand,type Aim} from '../plant/lamp-focus';
import {TicketCast,atLamp,halfOf,loadTicketCrew,type AtLamp,type TicketModels} from '../plant/ticket-cast';
import {WayMarker,blendShot,overShoulder,type Shot} from '../plant/platform-view';
import {FocusVenue,loadFocusArt,type FocusArt} from './focus-venue';
import {ScissorAssist} from './scissor-assist';
import {LIFT,ScissorMotion,liftRect,lineUp,type LiftInput} from './scissor-motion';
import {BAY,Crosser,HALL,LAMPS,PERSON,REACH,SAVE_KEY,SHIFTS,STAGE,beginShift,gently,inBay,lampById,lampSpot,onSpot,reachSide,readSave,score,solidsOf,tooClose,underLamp,unlocked,type FocusSave,type Phase} from './scissor-plan';
import {ScissorRig} from './scissor-rig';
import '../barrier/barrier-shift.css';
import '../barrier/pit-team-shift.css';
import './lamp-focus-shift.css';
import {setHtml} from '../ui/steady-text';
import {AtLevers} from '../plant/at-levers';
/** Lamp Focus: lights-up day. The player drives the scissor lift across a busy
 * hall, goes up beside each lamp, swings it on to its mark and clamps it. */
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u;
type View='chase'|'platform'|'top';
const VIEWS:View[]=['chase','platform','top'],CLOSE_UP=7.5;
const STARS=(n:number)=>'★★★'.slice(0,n)+'☆☆☆'.slice(0,3-n);
const clock=(s:number)=>{const n=Math.max(0,Math.ceil(s));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
export class LampFocusShift{
 readonly root:HTMLElement;
 private save:FocusSave;private motion=new ScissorMotion(BAY.x,BAY.z,BAY.heading);private crosser:Crosser|null=null;private solids:Solid[]=[];private hand:LampHand|null=null;private assist:ScissorAssist|null=null;private turn=new CrewTurn();private get assistOn(){return this.turn.on;}
 private scene=new T.Scene();private camera=new T.PerspectiveCamera(50,1,.08,90);private renderer:T.WebGLRenderer;private quality:JobQuality;private view:HTMLElement;private venue:FocusVenue;private abort=new AbortController();private observer:ResizeObserver;private voice:ChapterVoice;private controls:DriveControls;private walk=new CrewWalk();private carried=new T.Group();private half:T.Vector3;private cast:TicketCast;/** seconds both hands have been on the lamp */private handsOn=0;private readonly levers=new AtLevers();private atLamp:AtLamp|null=null;
 private input:LiftInput={throttle:0,steer:0,lift:0};private holding=false;private pointers=new Set<number>();private focusing=false;private clampSound=0;private lastClamp=0;
 private viewMode:View='chase';private eye=V(4,5,12);private target=V(9,1,6);private wanted={eye:V(0,0,0),target:V(0,0,0)};private cut=true;private high=0;
 private note='';private noteTime=0;private words='';private gauge='';private stock='';private time=0;private publish=0;private keepIn=1;private soundOpen=false;private dead=false;private way:WayMarker;
 /** Seconds into the payoff; below zero when it is not running. */
 private finale=-1;private told=new Set<string>();private pick:1|2|3;private reduced:boolean;private calls=0;private lit=new Map<number,number>();private house=1;private grip={at:V(0,0,0),yaw:0};
 private constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,art:FocusArt,private rig:ScissorRig,private crew:ReturnType<typeof makeMojoCrew>,people:TicketModels){
  let text:string|null=null;try{text=localStorage.getItem(SAVE_KEY);}catch{/* private browsing */}this.save=readSave(text);this.pick=this.save.shift;
  this.reduced=host.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
  this.root=document.createElement('section');this.root.className='bc-shift pit-team lamp-focus';this.root.dataset.job='lamp-focus';
  this.root.innerHTML='<div class="pt-view"></div><header class="pt-head"><button type="button" data-pt="exit" aria-label="Back to Jobs">‹ Back</button><div><small>LIGHTS-UP DAY · SCISSOR LIFT</small><h2>Lamp Focus</h2></div><button type="button" data-pt="sound" aria-label="Sound levels" aria-expanded="false">♪</button><button type="button" data-pt="view">VIEW</button></header>'
   +'<div class="pt-sound" role="group" aria-label="Sound levels" hidden>'+([['musicVolume','Music'],['ambienceVolume','Venue'],['sfxVolume','Machines'],['voiceVolume','Jim']] as const).map(([k,t])=>{const v=Math.round(audio.getSettings()[k]*100);return '<label><span>'+t+'</span><input type="range" min="0" max="100" step="1" value="'+v+'" data-setting="'+k+'" aria-label="'+t+' volume"/><output data-output="'+k+'">'+v+'%</output></label>';}).join('')+'</div>'
   +'<div class="pt-top"><p class="pt-step" aria-live="polite"></p>'+CREW_ROW+'<p class="pt-stock"></p><p class="pt-voice" aria-live="polite" hidden></p></div>'+crewPad()
   +'<button type="button" class="sl-clamp" data-sl="clamp" aria-label="Hold to tighten the clamp" hidden><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45"/><circle class="sl-turn" cx="50" cy="50" r="45" pathLength="100"/></svg><b>CLAMP</b><small>HOLD<kbd>SPACE</kbd></small></button><div class="sl-card" hidden></div>';
  const q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!;this.view=q('.pt-view');this.way=new WayMarker(this.root);this.voice=new ChapterVoice(audio,q('.pt-voice'));
  q('.pt-stick').setAttribute('aria-label','Drive and steer, or nudge the lamp when you are up at it. Drag from where you touch. Keyboard W A S D');q('.pt-levers .pt-mast:not(.pt-trim)')?.setAttribute('aria-label','Platform lever');q('[data-pt-hold=up]')?.setAttribute('aria-label','Raise platform');q('[data-pt-hold=down]')?.setAttribute('aria-label','Lower platform');
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.4;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.domElement.setAttribute('aria-label','3D venue with a scissor lift, lighting trusses and a stage');this.view.append(this.renderer.domElement);this.quality=new JobQuality('lamp-focus',this.renderer,this.scene,1.5,()=>this.resize());
  this.venue=new FocusVenue(this.scene,art);this.scene.add(rig.root);
  const other=crew.actors[1];this.scene.add(other.root);const box=art.trunk.clone(true);box.position.y=0;this.carried.add(box);box.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true;});this.carried.scale.set(.72,.8,.8);this.half=halfOf(this.carried);this.scene.add(this.carried);this.cast=new TicketCast('scissor',crew.actors,people,audio);rig.skin=this.cast.skin(0);
  host.append(this.root);const signal=this.abort.signal;
  this.controls=new DriveControls(this.root,this.view,this.renderer.domElement,signal,{driving:()=>this.active,manual:()=>this.manual(),press:(k,v)=>this.press(k,v),escape:()=>this.press(this.soundOpen?'sound':'exit',''),leaving:()=>{this.letGo();this.keep();}});
  // The clamp is held, not pressed: finger, mouse, or the space bar.
  const grip=q<HTMLButtonElement>('.sl-clamp');grip.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();e.stopPropagation();this.pointers.add(e.pointerId);try{grip.setPointerCapture(e.pointerId);}catch{/* optional */}this.manual();},{signal});
  const off=(e:PointerEvent)=>{this.pointers.delete(e.pointerId);};for(const k of ['pointerup','pointercancel'] as const)window.addEventListener(k,off,{signal});grip.addEventListener('lostpointercapture',off,{signal});
  window.addEventListener('keydown',e=>{if(e.key!==' '||!this.focusing||(e.target as HTMLElement).tagName==='INPUT')return;const b=(e.target as HTMLElement).closest?.('button');if(b&&b!==grip)return;e.preventDefault();if(!e.repeat){this.holding=true;this.manual();}},{signal});
  window.addEventListener('keyup',e=>{if(e.key===' ')this.holding=false;},{signal});window.addEventListener('blur',()=>this.letGo(),{signal});document.addEventListener('visibilitychange',()=>this.letGo(),{signal});
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-sl]');if(b&&!b.disabled&&b.dataset.sl!=='clamp')this.choose(b.dataset.sl!,Number(b.dataset.value));},{signal});
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);
  audio.setMusicCue('loading');audio.setAmbience('venue.warehouse',{fade:.6});void audio.preloadYard(['machine.electric_drive','machine.mast_up','machine.lift_stop','machine.hydraulic_release','machine.reverse_beep','machine.van_horn','kit.ratchet','kit.butterfly_latch','kit.flight_case_1','kit.truss_1','venue.nye_crowd_cheer']);
  this.resize();this.restore();this.renderer.compile(this.scene,this.camera);
 }
 static async create(host:HTMLElement,audio:AudioEngine,exit:()=>void){
  // Approved kit only: a missing model stops the job. A person who cannot be loaded leaves the plain figure underneath.
  const crew=makeMojoCrew('crew',2),[art,rig,people]=await Promise.all([loadFocusArt(),ScissorRig.create(crew.actors[0]),loadTicketCrew('scissor')]);return new LampFocusShift(host,audio,exit,art,rig,crew,people);
 }
 private get shift(){return SHIFTS[this.save.shift-1];}
 private get active(){return (this.save.phase==='work'||this.save.phase==='return')&&!this.dead;}
 /** The lamp to do next, or null once they are all tight. */
 private get lamp(){return this.save.phase==='work'?lampById(this.shift.lamps[this.save.done]):null;}
 private get spot(){const l=this.lamp;return l?lampSpot(l):BAY;}
 private keep(){try{this.save.pose={...this.motion.save().pose};localStorage.setItem(SAVE_KEY,JSON.stringify(this.save));}catch{/* storage full or private: play on */}}
 private letGo(){this.holding=false;this.pointers.clear();}
 private manual(){if(this.assistOn){this.turn.off();this.assist=null;this.say('You have the lift.');this.hud();}}
 private say(t:string,s=3.2){this.note=t;this.noteTime=s;}
 /** Put the scene in step with the save, on opening and after every change of shift. */
 private restore(){
  this.motion.restore(this.save);this.solids=solidsOf(this.shift);this.venue.layout(this.shift);this.crosser=this.shift.walk?new Crosser(this.shift.walk):null;if(this.crosser)this.crew.actors[1].root.rotation.y=this.crosser.heading;this.hand=null;this.assist=null;this.finale=-1;this.focusing=false;this.letGo();this.controls.clear();this.controls.resetLook();this.told.clear();this.lit.clear();this.cut=true;this.high=0;this.house=1;this.root.querySelector('.pt-stock')!.textContent='';this.venue.wash(0);this.venue.show([]);
  // A save made standing in something that has since moved goes back to the bay.
  if(this.active&&!this.motion.clear(this.solids)){this.motion=new ScissorMotion(BAY.x,BAY.z,BAY.heading);}
  if(this.save.phase==='result'){this.finale=99;this.house=0;}
  this.pick=this.save.shift;this.hud();
 }
 private setPhase(p:Phase){this.save.phase=p;this.keep();this.hud();}
 private choose(k:string,n:number){
  this.audio.play('click');
  if(k==='shift'){if((n===1||n===2||n===3)&&unlocked(this.save,n)){this.pick=n;if(this.save.shift!==n){this.save=beginShift(this.save,n);this.keep();this.restore();}this.hud();}return;}
  if(k==='start'){this.setPhase('work');this.cut=true;this.audio.setMusicCue(this.shift.doors===null?'loading':'timed');this.voice.enter('shift-'+this.save.shift,this.shift.doors===null?null:'shift.start');this.root.focus({preventScroll:true});return;}
  if(k==='again'||k==='next'){const id=(k==='next'?this.save.shift+1:this.save.shift) as 1|2|3;this.voice.reset();this.audio.setMusicCue('loading');this.save=beginShift(this.save,id);this.keep();this.restore();return;}
  if(k==='leave')this.press('exit','');
 }
 private press(k:string,_v:string){
  if(k==='exit'){this.keep();this.exit();return;}
  if(k==='sound'){this.soundOpen=!this.soundOpen;this.hud();return;}
  if(!this.active)return;
  if(k==='view'){this.viewMode=VIEWS[(VIEWS.indexOf(this.viewMode)+1)%3];this.cut=true;this.controls.resetLook();this.say(this.viewMode==='chase'?'Behind the lift':this.viewMode==='platform'?'From the platform':'From above',1.4);}
  if(k==='creep')this.controls.creep=!this.controls.creep;
  if(k==='horn')void this.audio.playYard('machine.van_horn',{volume:.6,rate:1.35});
  if(this.turn.press(k)){this.assist=null;this.controls.clear();}
  this.hud();
 }
 // ---- Play -----------------------------------------------------------------
 private inWay=(x:number,z:number,gap:number)=>overlaps(liftRect(this.motion.pose),{x,z,hx:PERSON+gap,hz:PERSON+gap,yaw:0});
 private step(dt:number){
  this.time+=dt;this.noteTime=Math.max(0,this.noteTime-dt);if(this.finale>=0)this.finale+=dt;
  if(this.crosser&&this.finale<0){if(this.crosser.step(dt,this.inWay)&&this.active){this.save.tally.cuts++;void this.audio.playYard('machine.lift_stop',{volume:.35});this.say('You got in the crew’s way. Give way at the green walkway.',4);this.keep();}}
  if(!this.active){this.motion.step(dt,{throttle:0,steer:0,lift:0},this.solids);return;}
  const lamp=this.lamp,p=this.motion.pose,all=this.crosser?[...this.solids,this.crosser.solid()]:this.solids;
  if(lamp&&this.hand?.lamp!==lamp)this.hand=new LampHand(lamp);if(!lamp)this.hand=null;
  const near=!!lamp&&!this.motion.lowered&&underLamp(p,this.spot)&&reachSide(p.floor,lamp)===0;
  if(near!==this.focusing){this.focusing=near;this.controls.look={yaw:0,pitch:0,zoom:1};if(!near)this.letGo();this.hud();}
  const raw=this.controls.read();let input:LiftInput={throttle:raw.throttle,steer:raw.steer,lift:raw.lift,creep:raw.creep},hold=this.holding||this.pointers.size>0;/* the lamp only moves in two hands */const on=this.handsOn>.3;
  if(this.assistOn){this.assist??=new ScissorAssist();const a=this.assist.next(dt,this.motion,{spot:this.spot,hand:this.hand,shift:this.shift,solids:this.solids,crosser:this.crosser});if(this.turn.over(a.doing+this.save.done)){this.assist=null;input={throttle:0,steer:0,lift:0};hold=false;this.hud();}else{input=a.input;hold=a.clamp&&on;if(on)this.hand?.swing(a.swing.pan,a.swing.tilt);}if(a.lost){this.turn.off();this.assist=null;this.say('The crew cannot find a clear way from here. Move it out a little and ask again.',5);this.hud();}}
  else if(this.focusing&&this.hand){
   // Up at the lamp the whole screen is the lamp: it follows the finger, and the stick is for the last few centimetres.
   const look=this.controls.look,fov=on?this.camera.fov*Math.PI/180/Math.max(200,this.view.clientHeight):0;if(!on)hold=false;this.hand.swing(-look.yaw/.006*fov,look.pitch/.003*fov);this.controls.look={yaw:0,pitch:0,zoom:look.zoom};
   if(on)this.hand.swing(input.steer*.2*dt,-input.throttle*.13*dt);input={...input,throttle:0,steer:0};
  }
  if(!this.assistOn&&this.hand)input=gently(input,this.motion.pose,this.spot,this.hand.lamp);
  /* from the lamp they step back to the levers first */this.levers.ask(dt,input,this.motion.stopped);if(!this.levers.there)input={throttle:0,steer:0,lift:0};
  this.input=input;this.save.tally.time+=dt;this.motion.step(dt,input,all);
  for(const e of this.motion.events){
   if(e.kind==='raised'){this.save.tally.raised++;this.audio.play('invalid');this.say('Platform is up. Lower right down before you move.');}
   else if(e.kind==='bump'||e.kind==='overhead')this.contact(e.id,e.hit,e.kind==='overhead');
   else if(e.kind==='top')this.say('That is as high as it goes.',2);
  }this.motion.events=[];
  if(this.hand&&this.focusing){
   const was=this.hand.clamp;const tight=this.hand.step(dt,hold,this.shift,this.time);if(this.hand.clamp>was&&this.time-this.clampSound>.34){this.clampSound=this.time;void this.audio.playYard('kit.ratchet',{volume:.55,rate:.9+this.hand.clamp*.35});}
   if(hold&&!tight&&this.hand.miss>this.shift.ring&&this.noteTime<=0)this.say(was>0?'It has slipped off. Bring the light back to the mark.':'Get the light on the mark first.',1.6);
   if(tight)this.locked(this.hand);
  }else if(this.hand)this.hand.step(dt,false,this.shift,this.time);
  if(this.save.phase==='return'&&this.motion.lowered&&this.motion.stopped&&inBay(p))this.finish();
  if((this.keepIn-=dt)<=0){this.keepIn=1;this.keep();}
 }
 private contact(id:string,hit:number,over:boolean){
  if(!over&&hit<.16)return;this.save.tally.bumps++;this.keep();void this.audio.playYard(over?'kit.truss_1':id.startsWith('case')?'kit.flight_case_1':'machine.lift_stop',{volume:.8});
  this.say(id==='person'?'Crew in the way. Stop and wait.':over?'Steady. You have touched the rig. Come down a little.':id.startsWith('case')?'You have hit the cases. Back away and line up again.':id==='stage'?'That is the stage. Back away.':id.startsWith('wall')?'That is the wall. Back away.':'Careful. Back away from it.',3.4);
  if(id.startsWith('case'))this.voice.react(['gaffer.reaction.cases']);
 }
 private locked(h:LampHand){
  const m=h.miss,good=m<=this.shift.spot,l=h.lamp;this.save.aims[l.id]={pan:h.aim.pan,tilt:h.aim.tilt};this.save.misses.push(Math.round(m*1000)/1000);this.save.done++;this.letGo();
  void this.audio.playYard('kit.butterfly_latch',{volume:.9});this.audio.play(good?'complete':'place');const last=this.save.done>=this.shift.lamps.length;if(last)this.save.phase='return';
  this.say((good?'Spot on. ':Math.round(m*100)+' cm off, but it will do. ')+'Lamp '+l.id+' is tight. Lower right down.',4.5);if(good)this.voice.react(['placement.perfect']);this.hand=null;this.focusing=false;this.keep();this.hud();
 }
 private finish(){
  const r=score(this.shift,this.save.misses,this.save.tally);this.save.stars[this.save.shift-1]=Math.max(this.save.stars[this.save.shift-1],r.stars);this.turn.off();this.assist=null;this.finale=0;this.controls.clear();this.rig.quiet();this.setPhase('result');this.cut=true;
  this.audio.setMusicCue('menu');void this.audio.playYard('kit.butterfly_latch',{volume:.6});this.voice.enter('finale','gaffer.v3.room.preview');
 }
 // ---- What the player is told ----------------------------------------------
 private guide(){
  const l=this.lamp,p=this.motion.pose,first=this.save.shift===1&&!this.save.done;if(this.save.phase==='return')return !this.motion.lowered?'All set. Lower right down.':inBay(p)?'Stop there.':'Last job: take the lift home to the green bay.';if(!l)return '';
  const e=lineUp(p,this.spot),side=reachSide(p.floor,l);
  if(tooClose(p,this.spot)&&this.motion.lowered)return 'A touch too close. Back it up a bit.';
  if(underLamp(p,this.spot)){
   if(this.focusing&&this.hand){const m=this.hand.miss;return m>this.shift.ring?'Drag to swing lamp '+l.id+' on to mark '+l.id+'.':m>this.shift.spot&&this.hand.clamp===0?'Nearly there. A touch more, then hold CLAMP.':this.hand.clamp>0&&this.shift.creep?'It creeps as it bites. Nudge it back.':'On the mark. Hold CLAMP.';}
   return this.motion.lowered?'Lined up. Raise the platform to lamp '+l.id+'.':side<0?'Up a bit more, until the lamp is in reach.':side>0?'Too high. Come down to the lamp.':'Drag to swing lamp '+l.id+' on to mark '+l.id+'.';
  }
  if(!this.motion.lowered)return 'Lower right down before you move.';
  const d=Math.hypot(e.across,e.along);if(d<1.5)return Math.abs(e.yaw)>REACH.yaw?'Turn square to the stage.':Math.abs(e.across)>REACH.across?'A bit too far '+(e.across>0?'left':'right')+' of the box.':e.along<0?'Forward a little.':'Back a little.';
  return first?'Drive to the yellow box and face the stage. Lamp '+l.id+' hangs above it.':'Yellow box '+l.id+', nose to the stage.';
 }
 private readout(){
  const p=this.motion.pose,out=[this.focusing&&this.hand?Math.round(this.hand.miss*100)+' cm OFF':this.motion.lowered?(p.speed>.03?'FWD ':p.speed<-.03?'REV ':'STOP ')+Math.abs(p.speed).toFixed(1)+' m/s':'PLATFORM '+(p.floor).toFixed(1)+' m','LAMP '+Math.min(this.shift.lamps.length,this.save.done+1)+'/'+this.shift.lamps.length];
  if(this.shift.doors!==null){const left=this.shift.doors-this.save.tally.time;out.push(left>0?'DOORS '+clock(left):'LATE '+clock(-left));}return out.map(t=>'<span>'+t+'</span>').join(' ');
 }
 private hud(){
  const d=this.root.dataset,q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!;d.phase=this.save.phase;d.shift=String(this.save.shift);d.driving=String(this.active);d.assist=String(this.assistOn);d.focus=String(this.focusing);d.sound=this.soundOpen?'open':'';d.view=this.viewMode;d.done=String(this.save.done);
  q('.pt-drive').hidden=!this.active;q('.sl-clamp').hidden=!this.focusing;q('[data-pt=view]').hidden=!this.active;q('.pt-mid [data-pt=creep]').setAttribute('aria-pressed',String(this.controls.creep));this.turn.draw(this.root);
  q('.pt-sound').hidden=!this.soundOpen;q('.pt-head [data-pt=sound]').setAttribute('aria-expanded',String(this.soundOpen));
  const card=q('.sl-card'),result=this.save.phase==='result',show=this.save.phase==='brief'||result&&this.finale>CLOSE_UP;card.hidden=!show;q('.pt-step').hidden=!this.active;d.card=show?this.save.phase:'';if(!show)return;
  const s=this.shift;
  if(result){const r=score(s,this.save.misses,this.save.tally),next=this.save.shift<3;setHtml(card,'<p class="sl-stars" role="img" aria-label="'+r.stars+' of 3 stars">'+STARS(r.stars)+'</p><h3>'+r.total+' points</h3><ul>'+(r.lines.length?r.lines.map(l=>'<li><span>'+l.text+'</span><b>'+l.points+'</b></li>').join(''):'<li><span>Every lamp on its mark and not a scratch.</span></li>')+'</ul><div>'+(next?'<button type="button" class="main" data-sl="next">Shift '+(this.save.shift+1)+'</button>':'')+'<button type="button" data-sl="again">Do it again</button>'+photoButton('Lamp Focus')+'<button type="button" data-sl="leave">Jobs</button></div>');}
  else setHtml(card,'<div class="sl-tabs" role="group" aria-label="Shift">'+SHIFTS.map(o=>{const open=unlocked(this.save,o.id);return '<button type="button" data-sl="shift" data-value="'+o.id+'" aria-pressed="'+(o.id===this.pick)+'"'+(open?'':' disabled')+' aria-label="Shift '+o.id+', '+(open?this.save.stars[o.id-1]+' of 3 stars':'finish shift '+(o.id-1)+' first')+'">Shift '+o.id+'<small>'+(open?STARS(this.save.stars[o.id-1]):'Locked')+'</small></button>';}).join('')+'</div><h3>'+s.name+'</h3><p>'+s.brief+'</p><div><button type="button" class="main" data-sl="start">Start</button></div>');
 }
 // ---- Picture --------------------------------------------------------------
 private resize(){if(this.dead)return;const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(this.quality.ratio);this.renderer.setSize(w,h,false);}
 private shot():Shot{
  const p=this.motion.pose,tall=this.camera.aspect<.8,o=(x:number,y:number,z:number)=>{const q=at(p,x,z);return V(q.x,y,q.z);},look=this.controls.look;
  if(this.save.phase==='result'){
   // Upright, stand just far enough back to have every performer in the picture.
   const lit=LAMPS.filter(l=>this.save.aims[l.id]),wide=clamp(Math.max(...lit.map(l=>l.mark.z+(Math.abs(l.mark.x)+1.1)/(Math.tan(32*Math.PI/180)*this.camera.aspect))),4,11),u=this.reduced?.5:clamp((this.finale-1)/9,0,1),x=this.reduced?0:Math.sin(this.finale*.16)*1.6;return {eye:V(x,tall?3.5:3.2,tall?lerp(wide+1.2,wide,u):lerp(8.4,6,u)),target:V(tall?0:1.6,tall?.7:2.2,-5),fov:tall?64:50};}
  if(this.save.phase==='brief'){const a=this.reduced?.4:this.time*.09;return tall?{eye:V(-3+Math.sin(a)*1.2,4.4,13.4),target:V(7.3,.4,3.2),fov:62}:{eye:V(-1+Math.sin(a)*1.4,4.6,14.2),target:V(12,1.5,5.2),fov:54};}
  // Stay with the lamp just set until the platform starts down from it.
  const set=this.save.done?lampById(this.shift.lamps[this.save.done-1]):null,l=set&&!this.motion.lowered&&onSpot(p,lampSpot(set))?set:this.lamp??set;let low:Shot;
  if(this.viewMode==='top'){const f=o(0,0,1.2);low={eye:V(f.x,(tall?14:11)*look.zoom,f.z+.02),target:f,fov:46};}
  else if(this.viewMode==='platform'){const y=look.yaw,q=o(.05,LIFT.down+2.02,-.5),h=p.heading+y;low={eye:q,target:V(q.x+Math.sin(h)*4,q.y-2.0-look.pitch*3,q.z+Math.cos(h)*4),fov:tall?74:60};}
  else{const d=(tall?6.3:5.2)*look.zoom,h=p.heading+Math.PI+look.yaw+.3,e=clamp(.4+look.pitch,.08,1.35),f=o(0,1.25,.5);low={eye:V(f.x+Math.sin(h)*d*Math.cos(e),f.y+Math.sin(e)*d+.55,f.z+Math.cos(h)*d*Math.cos(e)),target:o(0,tall?1:1.15,tall?1.5:1.8),fov:tall?60:50};}
  // Up at the lamp: over the shoulder, under the truss, on to the stage.
  const top=(l?l.y-REACH.low:3)-.15,up=clamp((p.floor-LIFT.down-.25)/Math.max(.5,top-LIFT.down-.25),0,1);this.high=up;if(!up||!l||this.viewMode==='top')return low;
  return blendShot(low,overShoulder(p,{x:l.mark.x,y:STAGE.y,z:l.mark.z},onSpot(p,lampSpot(l)),tall,look.zoom),up);
 }
 private frame(dt:number){
  const v=this.shot(),e=v.eye,out=Math.max(0,Math.abs(e.x)-(HALL.x1+5),e.z-(HALL.z1-.7),HALL.z0+.7-e.z);if(out>0){e.x=clamp(e.x,HALL.x0-5,HALL.x1+5);e.z=clamp(e.z,HALL.z0+.7,HALL.z1-.7);e.y+=out*.35;}e.y=Math.min(e.y,this.viewMode==='top'?14:HALL.h-.5);
  if(!this.controls.looking&&Math.max(this.wanted.eye.distanceTo(e),this.wanted.target.distanceTo(v.target))>NEW_SHOT)this.cut=true;this.wanted.eye.copy(e);this.wanted.target.copy(v.target);
  const k=this.cut||this.reduced&&!this.active?1:1-Math.exp(-dt*(this.viewMode==='platform'?14:6));this.cut=false;this.eye.lerp(e,k);this.target.lerp(v.target,k);this.venue.cutaway(this.eye.x);this.camera.position.copy(this.eye);this.camera.lookAt(this.target);if(Math.abs(this.camera.fov-v.fov)>.02){this.camera.fov=lerp(this.camera.fov,v.fov,k);this.camera.updateProjectionMatrix();}
 }
 private pointer(){
  const s=this.spot,p=this.motion.pose;if(!this.active||this.focusing||!this.motion.lowered||onSpot(p,s))this.way.hide();
  else this.way.show(s,(this.lamp?this.lamp.id+' · ':'Bay · ')+Math.max(1,Math.round(Math.hypot(s.x-p.x,s.z-p.z)))+' m',this.camera,this.view.clientWidth,this.view.clientHeight);
 }
 private lights(dt:number){
  const still=this.reduced,result=this.save.phase==='result',t=this.finale,ids=LAMPS.filter(l=>this.save.aims[l.id]).map(l=>l.id);
  const house=result?(still?0:clamp(1-t/1.3,0,1)):this.focusing?.3:this.active&&this.high>.5?.6:1;this.house+=(house-this.house)*(this.cut?1:Math.min(1,dt*(result?6:3)));this.venue.house(this.house);
  const cue=(n:number)=>still?1:clamp((t-1.6-n*.55)/.35,0,1),now=this.focusing?this.lamp?.id:undefined;let i=0;
  for(const l of LAMPS){const lit=ids.includes(l.id),want=result?lit?cue(i++):0:l.id===now?1:lit?.22:0,was=this.lit.get(l.id)??0,level=Math.abs(want-was)<.004?want:was+(want-was)*Math.min(1,dt*9),rig=this.venue.lamps.get(l.id)!;this.lit.set(l.id,level);rig.level=level;const aim:Aim=this.save.aims[l.id]??(this.hand?.lamp.id===l.id?this.hand.aim:this.rest(l.id));rig.aim(aim,result?1:0);}
  if(result){const start=1.6+ids.length*.55;this.venue.wash(still?1:clamp((t-start)/1.6,0,1));if(!this.told.has('band')&&(still||t>1.35)){this.told.add('band');this.cut=true;this.root.querySelector('.pt-stock')!.textContent='That night, with your focus';this.venue.show(ids);}if(!this.told.has('cheer')&&t>start&&t<30){this.told.add('cheer');void this.audio.playYard('venue.nye_crowd_cheer',{volume:.5});this.audio.play('complete');}
   if(!this.told.has('card')&&t>CLOSE_UP){this.told.add('card');this.hud();}if(!still)this.venue.dance(t,1);}
 }
 private rests=new Map<number,Aim>();private rest(id:number){let a=this.rests.get(id);if(!a){a=new LampHand(lampById(id)).aim;this.rests.set(id,a);}return a;}
 update(_dt:number,raw=_dt){
  if(this.dead||document.hidden||!Number.isFinite(raw))return;const total=clamp(raw,0,this.active&&!this.assistOn?PICTURE.machine:.3);/* at the crew's quicker speeds the people keep the job's time */const job=this.turn.run(total,d=>{this.step(d);return !this.dead;});if(this.dead)return;
  const p=this.motion.pose,result=this.save.phase==='result';this.lights(total);
  let lamp:{at:T.Vector3;yaw:number}|null=null;if(this.focusing&&this.hand){this.venue.lamps.get(this.hand.lamp.id)!.grip(this.grip.at);this.grip.yaw=Math.PI-this.hand.aim.pan;lamp=this.grip;}
  this.rig.lampWork=this.atLamp=lamp&&this.hand&&!this.levers.wanted?atLamp(this.venue.lamps.get(this.hand.lamp.id)!.tilt,p,lamp.yaw,this.atLamp):null;this.levers.see(this.rig.skin,!!this.atLamp,job);this.rig.sync(job,p,this.active?this.input:{throttle:0,steer:0,lift:0},lamp,this.time,this.reduced);const me=this.rig.skin,at=this.atLamp;/* without a 3D person nobody is waited for */this.handsOn=!me?1:at?.ok&&(['L','R'] as const).every(k=>me.grips[k].weight>=1)?this.handsOn+job:0;if(!at&&me)this.handsOn=0;this.rig.root.visible=this.crew.actors[0].root.visible=!(result&&this.told.has('band'));if(this.active)this.rig.sound(this.audio,total,p);
  const c=this.crosser,o=this.crew.actors[1];o.root.visible=this.carried.visible=!!c&&!result;if(c)this.cast.cross(this.walk,c,this.carried,this.half,job);this.cast.pass(job);
  this.venue.target(this.lamp?.id??null,this.shift);if(result&&this.told.has('band'))this.venue.show(LAMPS.filter(l=>this.save.aims[l.id]).map(l=>l.id));
  this.venue.rings(this.active&&this.high>.4?this.lamp:null,this.shift,this.hand?.miss??9,this.time,this.reduced);this.venue.follow(result?0:p.x,result?-5:p.z);
  const words=this.noteTime>0?this.note:this.guide();if(words!==this.words){this.words=words;this.root.querySelector('.pt-step')!.textContent=words;}if(this.soundOpen)placeSoundPanel(this.root);
  const turn=this.hand?.clamp??0;if(turn!==this.lastClamp){this.lastClamp=turn;this.root.querySelector<SVGElement>('.sl-turn')!.style.strokeDashoffset=String(100-turn*100);}
  if((this.publish-=total)<=0){this.publish=.05;const d=this.root.dataset;d.lift=[p.x,p.z,p.heading,p.floor,p.speed,p.steer].map(n=>n.toFixed(3)).join(',');d.aim=this.hand?this.hand.aim.pan.toFixed(4)+','+this.hand.aim.tilt.toFixed(4):'';d.lamp=String(this.lamp?.id??0);d.miss=(this.hand?.miss??0).toFixed(3);d.clamp=(this.hand?.clamp??0).toFixed(2);d.tally=[this.save.tally.bumps,this.save.tally.cuts,this.save.tally.raised,Math.round(this.save.tally.time)].join(',');d.crew=c?[c.x,c.z,c.walking?1:0].map(n=>n.toFixed(2)).join(','):'';d.calls=String(this.calls);if(this.active){const g=this.readout();if(g!==this.gauge){this.gauge=g;this.root.querySelector('.pt-gauge')!.innerHTML=g;}}}
  this.frame(total);this.cast.draw(total,this.camera,this.renderer.domElement.height);this.pointer();this.quality.frame();this.renderer.render(this.scene,this.camera);this.calls=this.renderer.info.render.calls;this.root.dataset.rendered='true';
 }
 destroy(){
  if(this.dead)return;this.dead=true;this.voice.destroy();this.abort.abort();this.observer.disconnect();this.rig.dispose();this.audio.stopAllYard({fade:.15});this.audio.setAmbience(null,{fade:.4});this.audio.setMusicCue('menu');
  this.carried.removeFromParent();this.cast.dispose();this.venue.dispose();this.crew.dispose();this.quality.end();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}

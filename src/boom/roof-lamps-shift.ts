import {siteLit} from '../render/day-look/site-lit';
import {photoButton} from '../ui/shift-photo';
import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {JobQuality} from '../render/job-quality';
import {ChapterVoice} from '../game/chapter-voice';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk} from '../barrier/section-carry';
import {DriveControls,placeSoundPanel} from '../plant/drive-controls';
import {GlassControls,PIT_GLASS} from '../plant/glass-controls';
import {CREW_ROW,CrewTurn,crewPad} from '../plant/crew-turn';
import {PICTURE} from '../plant/picture-time';
import {at,overlaps,type Solid} from '../plant/forklift-motion';
import {paintedGeometry,paintedMaterial} from '../plant/fuse';
import {LampHand,type Aim} from '../plant/lamp-focus';
import {WayMarker,blendShot,overShoulder,type Shot} from '../plant/platform-view';
import {Crosser} from '../scissor/scissor-plan';
import {armsFor} from '../plant/banksman';
import {TicketCast,halfOf,loadTicketCrew,type TicketModels} from '../plant/ticket-cast';
import {BanksmanWalk} from './banksman-walk';
import {carryLamp,type Carry} from './basket-crew';
import {BoomAssist} from './boom-assist';
import {BOOM,BoomMotion,CLEAR,HOMING,boomRect,lineUp,type BoomInput} from './boom-motion';
import {ACTS,BAY,FIELD,LAMPS,PERSON,SAVE_KEY,SHIFTS,STAGE,beginShift,gently,guideSolid,inBay,lampById,lampHint,lampSpot,onPark,readSave,score,seat,signalFor,solidsOf,unlocked,type Act,type Lamp,type Phase,type RoofSave,type Signal} from './boom-plan';
import {BoomRig,type Grip} from './boom-rig';
import {RoofVenue,loadRoofArt,type RoofArt} from './boom-venue';
import '../barrier/barrier-shift.css';
import '../barrier/pit-team-shift.css';
import '../scissor/lamp-focus-shift.css';
import './roof-lamps-shift.css';
import {setHtml} from '../ui/steady-text';
import {AtLevers} from '../plant/at-levers';
/** Roof Lamps: the player drives a cherry picker in to a festival stage, takes
 * the basket up to the roof truss and fixes the lamps there by hand. */
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u,ease=(n:number)=>{n=clamp(n,0,1);return n*n*(3-2*n);};
type View='chase'|'basket'|'top';
const VIEWS:View[]=['chase','basket','top'],CARD_AT=7.5,/** metres the wanted picture may jump before it cuts */JUMP=7;
const STARS=(n:number)=>'★★★'.slice(0,n)+'☆☆☆'.slice(0,3-n);
const clock=(s:number)=>{const n=Math.max(0,Math.ceil(s));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
/** True when a front tower or its speakers lie between the eye and the basket. */
function hides(e:{x:number;z:number},b:{x:number;z:number},s:1|-1){for(const u of [.15,.3,.45,.6,.75,.88]){const x=e.x+(b.x-e.x)*u,z=e.z+(b.z-e.z)*u;if(Math.abs(z+1.95)<1.1&&x*s>5.6&&x*s<9.1)return true;}return false;}
const STILL:BoomInput={throttle:0,steer:0,lift:0,sway:0,push:0,reach:0};
export class RoofLampsShift{
 readonly root:HTMLElement;
 private save:RoofSave;private motion=new BoomMotion(BAY);private crosser:Crosser|null=null;private solids:Solid[]=[];private hand:LampHand|null=null;private assist:BoomAssist|null=null;private turn=new CrewTurn();private get assistOn(){return this.turn.on;}
 private scene=new T.Scene();private camera=new T.PerspectiveCamera(50,1,.1,220);private renderer:T.WebGLRenderer;private quality:JobQuality;private view:HTMLElement;private venue:RoofVenue;private abort=new AbortController();private observer:ResizeObserver;private voice:ChapterVoice;private controls:DriveControls;private walk=new CrewWalk();private carried=new T.Group();private crewPaint=paintedMaterial(.78,0);
 private input:BoomInput=STILL;private holding=false;private pointers=new Set<number>();private seated=false;/** 0 to 1 through the job in hand */private held=0;private tick=0;private lastTurn=-1;private lastAct='';
 private viewMode:View='chase';private eye=V(4,5,12);private target=V(9,1,6);private wanted={eye:V(0,0,0),target:V(0,0,0)};private cut=true;private close=0;
 private note='';private noteTime=0;private words='';private gauge='';private time=0;private publish=0;private keepIn=1;private soundOpen=false;private dead=false;private way:WayMarker;
 /** Seconds into the payoff; below zero when it is not running. */
 private finale=-1;private told=new Set<string>();private pick:1|2|3;private reduced:boolean;private calls=0;private tris=0;private lit=new Map<number,number>();private sky=0;private flash=0;private grip:Grip={at:V(0,0,0),yaw:0};private wave={signal:'on' as Signal,side:1,mix:0};private half:T.Vector3;private cast:TicketCast;private carry:Carry|null=null;private readonly guideWalk=new BanksmanWalk();
 private constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,art:RoofArt,private rig:BoomRig,private crew:ReturnType<typeof makeMojoCrew>,private others:ReturnType<typeof makeMojoCrew>,people:TicketModels){
  let text:string|null=null;try{text=localStorage.getItem(SAVE_KEY);}catch{/* private browsing */}this.save=readSave(text);this.pick=this.save.shift;
  this.reduced=host.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
  this.root=document.createElement('section');this.root.className='bc-shift pit-team roof-lamps';this.root.dataset.job='roof-lamps';
  this.root.innerHTML='<div class="pt-view"></div><header class="pt-head"><button type="button" data-pt="exit" aria-label="Back to Jobs">‹ Back</button><div><small>FESTIVAL ROOF · CHERRY PICKER</small><h2>Roof Lamps</h2></div><button type="button" data-pt="sound" aria-label="Sound levels" aria-expanded="false">♪</button><button type="button" data-pt="view">VIEW</button></header>'
   +'<div class="pt-sound" role="group" aria-label="Sound levels" hidden>'+([['musicVolume','Music'],['ambienceVolume','Site'],['sfxVolume','Machines'],['voiceVolume','Jim']] as const).map(([k,t])=>{const v=Math.round(audio.getSettings()[k]*100);return '<label><span>'+t+'</span><input type="range" min="0" max="100" step="1" value="'+v+'" data-setting="'+k+'" aria-label="'+t+' volume"/><output data-output="'+k+'">'+v+'%</output></label>';}).join('')+'</div>'
   +'<div class="pt-top"><p class="pt-step" aria-live="polite"></p>'+CREW_ROW+'<p class="pt-stock"></p><p class="pt-voice" aria-live="polite" hidden></p></div>'+crewPad()
   +'<button type="button" class="sl-clamp" data-sl="clamp" hidden><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45"/><circle class="sl-turn" cx="50" cy="50" r="45" pathLength="100"/></svg><b></b><small>HOLD<kbd>SPACE</kbd></small></button><div class="sl-card" hidden></div>';
  const q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!;this.view=q('.pt-view');this.way=new WayMarker(this.root);this.voice=new ChapterVoice(audio,q('.pt-voice'));
  q('.pt-stick').setAttribute('aria-label','Drive and steer. With the basket up it moves the basket, and at a lamp it nudges the lamp. Drag from where you touch. Keyboard W A S D');q('.pt-levers .pt-lift').setAttribute('aria-label','Basket lever. Slide up to raise, down to lower; further is faster');q('[data-pt-hold=up]').setAttribute('aria-label','Raise basket');q('[data-pt-hold=down]').setAttribute('aria-label','Lower basket');q('.pt-trim').setAttribute('aria-label','Boom reach');
  // The two mast buttons of the shared pad slide the boom here.
  for(const [k,sign,name,label] of [['tilt-back','⇤','BOOM IN','Slide the boom in'],['tilt-forward','⇥','BOOM OUT','Slide the boom out']] as const){const b=q('[data-pt-hold='+k+']');b.setAttribute('aria-label',label);b.firstChild!.textContent=sign;b.querySelector('small')!.firstChild!.textContent=name;}
  
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'outdoors',{hour:()=>this.venue?.level??0});this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.domElement.setAttribute('aria-label','3D festival field with a cherry picker and a roofed stage');this.view.append(this.renderer.domElement);this.quality=new JobQuality('roof-lamps',this.renderer,this.scene,1.5,()=>this.resize());
  this.venue=new RoofVenue(this.scene,art);this.scene.add(rig.root);
  for(const a of [this.crosserActor,this.guideActor])this.scene.add(a.root);
  const box=art.trunk.clone(true);box.position.y=0;this.carried.add(box);box.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true;});this.carried.scale.set(.72,.8,.8);this.half=halfOf(this.carried);this.scene.add(this.carried);
  for(const a of [...crew.actors,...others.actors])this.trim(a.root.children[0]);
  this.cast=new TicketCast('roof',[...crew.actors,...others.actors],people,audio);rig.skin=this.cast.skin(0);
  // The joined-up plain body is a new piece, so the one who wears a real one has to be told about it.
  ([...crew.actors,...others.actors]).forEach((a,i)=>{if(this.cast.skin(i as 0|1|2))a.root.children[0].visible=false;});
  host.append(this.root);const signal=this.abort.signal;
  new GlassControls(this.root,PIT_GLASS,signal);this.controls=new DriveControls(this.root,this.view,this.renderer.domElement,signal,{driving:()=>this.active,manual:()=>this.manual(),press:k=>this.press(k),escape:()=>this.press(this.soundOpen?'sound':'exit'),leaving:()=>{this.letGo();this.keep();}});
  // Hand jobs are held, not pressed: finger, mouse, or the space bar.
  const grip=q<HTMLButtonElement>('.sl-clamp');grip.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();e.stopPropagation();this.pointers.add(e.pointerId);try{grip.setPointerCapture(e.pointerId);}catch{/* optional */}this.manual();},{signal});
  const off=(e:PointerEvent)=>{this.pointers.delete(e.pointerId);};for(const k of ['pointerup','pointercancel'] as const)window.addEventListener(k,off,{signal});grip.addEventListener('lostpointercapture',off,{signal});
  window.addEventListener('keydown',e=>{if(e.key!==' '||!this.seated||(e.target as HTMLElement).tagName==='INPUT')return;const b=(e.target as HTMLElement).closest?.('button');if(b&&b!==grip)return;e.preventDefault();if(!e.repeat){this.holding=true;this.manual();}},{signal});
  window.addEventListener('keyup',e=>{if(e.key===' ')this.holding=false;},{signal});window.addEventListener('blur',()=>this.letGo(),{signal});document.addEventListener('visibilitychange',()=>this.letGo(),{signal});
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-sl]');if(b&&!b.disabled&&b.dataset.sl!=='clamp')this.choose(b.dataset.sl!,Number(b.dataset.value));},{signal});
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);
  audio.setMusicCue('loading');audio.setAmbience('venue.loading_bay',{fade:.6});void audio.preloadYard(['machine.electric_drive','machine.mast_up','machine.boom_extend','machine.crane_slew','machine.lift_stop','machine.hydraulic_release','machine.reverse_beep','machine.van_horn','kit.ratchet','kit.butterfly_latch','kit.truss_pin_clack','kit.flight_case_1','kit.truss_1','venue.nye_crowd_cheer']);
  this.resize();this.restore();this.renderer.compile(this.scene,this.camera);
 }
 static async create(host:HTMLElement,audio:AudioEngine,exit:()=>void){
  // Approved kit only: a missing model stops the job. A person who cannot be loaded leaves the plain figure underneath.
  const crew=makeMojoCrew('crew',2),others=makeMojoCrew('steward',1);const [art,rig,people]=await Promise.all([loadRoofArt(),BoomRig.create(crew.actors[0]),loadTicketCrew('roof')]);return new RoofLampsShift(host,audio,exit,art,rig,crew,others,people);
 }
 private get crosserActor(){return this.crew.actors[1];}private get guideActor(){return this.others.actors[0];}
 /** Eleven parts of a chest and head never move against each other: draw them as one. */
 private trim(body:T.Object3D){const g=paintedGeometry(body);body.clear();const m=new T.Mesh(g,this.crewPaint);m.castShadow=true;body.add(m);}
 private get shift(){return SHIFTS[this.save.shift-1];}
 private get active(){return (this.save.phase==='work'||this.save.phase==='return')&&!this.dead;}
 /** The lamp to do next, or null once they are all fixed. */
 private get lamp():Lamp|null{return this.save.phase==='work'?lampById(this.shift.lamps[this.save.done]):null;}
 private get park(){return this.save.phase==='work'?this.shift.parks[this.shift.from[this.save.done]]:null;}
 /** The banksman stays by the last stopping place on the way home. */
 private get post(){return this.stop.guide;}private get stop(){return this.park??this.shift.parks[this.shift.from[this.shift.from.length-1]];}
 private get act():Act{return this.shift.acts[this.save.act];}
 private keep(){try{this.save.pose=this.motion.save().pose;localStorage.setItem(SAVE_KEY,JSON.stringify(this.save));}catch{/* storage full or private: play on */}}
 private letGo(){this.holding=false;this.pointers.clear();}
 private manual(){if(this.assistOn){this.turn.off();this.assist=null;this.say('You have the controls.',2);this.hud();}}
 private say(t:string,s=3.2){this.note=t;this.noteTime=s;}
 private yard(id:Parameters<AudioEngine['playYard']>[0],volume:number,rate=1){void this.audio.playYard(id,{volume,rate});}
 /** Put the scene in step with the save, on opening and after every change of shift. */
 private restore(){
  this.motion.restore(this.save);this.motion.face=Math.PI;this.solids=solidsOf(this.shift);this.venue.show([]);this.venue.layout(this.shift);this.crosser=this.shift.walk?new Crosser(this.shift.walk):null;this.hand=null;this.assist=null;this.turn.off();this.finale=-1;this.seated=false;this.held=0;this.letGo();this.controls.clear();this.controls.resetLook();this.told.clear();this.lit.clear();this.cut=true;this.close=0;this.root.querySelector('.pt-stock')!.textContent='';this.venue.wash(0);this.sky=this.dusk();
  // A save made standing in something that has since moved goes back to the bay.
  if(this.active&&!this.motion.clear(this.solids))this.motion=new BoomMotion(BAY);
  this.guideWalk.put(this.post,this.motion.pose);if(this.crosser)this.crosserActor.root.rotation.y=this.crosser.heading;if(this.save.phase==='result'){this.finale=99;this.sky=1;}
  this.pick=this.save.shift;this.hud();
 }
 private setPhase(p:Phase){this.save.phase=p;this.keep();this.hud();}
 private choose(k:string,n:number){
  this.audio.play('click');
  if(k==='shift'){if((n===1||n===2||n===3)&&unlocked(this.save,n)){this.pick=n;if(this.save.shift!==n){this.save=beginShift(this.save,n);this.keep();this.restore();}this.hud();}return;}
  if(k==='start'){this.setPhase('work');this.cut=true;this.audio.setMusicCue(this.shift.doors===null?'loading':'timed');this.voice.enter('shift-'+this.save.shift,this.shift.doors===null?null:'shift.start');this.root.focus({preventScroll:true});return;}
  if(k==='again'||k==='next'){const id=(k==='next'?this.save.shift+1:this.save.shift) as 1|2|3;this.voice.reset();this.audio.setMusicCue('loading');this.audio.setAmbience('venue.loading_bay',{fade:.6});this.save=beginShift(this.save,id);this.keep();this.restore();return;}
  if(k==='leave')this.press('exit');
 }
 private press(k:string){
  if(k==='exit'){this.keep();this.exit();return;}
  if(k==='sound'){this.soundOpen=!this.soundOpen;this.hud();return;}
  if(!this.active)return;
  if(k==='view'){this.viewMode=VIEWS[(VIEWS.indexOf(this.viewMode)+1)%3];this.cut=true;this.controls.resetLook();this.say(this.viewMode==='chase'?'Following the machine':this.viewMode==='basket'?'From the basket':'From above',1.4);}
  if(k==='creep')this.controls.creep=!this.controls.creep;
  if(k==='horn')this.yard('machine.van_horn',.6,1.2);
  if(this.turn.press(k)){this.assist=null;this.controls.clear();this.letGo();}
  this.hud();
 }
 // ---- Play -----------------------------------------------------------------
 private readonly levers=new AtLevers();
 /** The lamp is off its hook and somebody is holding it. */
 private get inHands(){return this.seated&&!!this.carry&&(this.act==='hang'||this.act==='free'&&this.held>0);}
 private inWay=(x:number,z:number,gap:number)=>overlaps(boomRect(this.motion.pose),{x,z,hx:PERSON+gap,hz:PERSON+gap,yaw:0});
 private step(dt:number){
  this.time+=dt;this.noteTime=Math.max(0,this.noteTime-dt);this.flash=Math.max(0,this.flash-dt);if(this.finale>=0)this.finale+=dt;const p=this.motion.pose;
  if(this.crosser&&this.finale<0){if(this.crosser.step(dt,this.inWay)&&this.active){this.save.tally.cuts++;this.yard('machine.lift_stop',.35);this.say('You got in the crew’s way. Give way at the green walkway.',4);this.keep();}}
  if(!this.active){this.motion.step(dt,STILL,this.solids);return;}
  const lamp=this.lamp,all=[...this.solids,guideSolid(this.post),...this.guideWalk.walking?[guideSolid(this.guideWalk)]:[],...this.crosser?[this.crosser.solid()]:[]];
  if(lamp&&this.hand?.lamp!==lamp)this.hand=new LampHand(lamp,this.save.aims[lamp.id]);if(!lamp)this.hand=null;
  const near=!!lamp&&!this.motion.folded&&seat(p,lamp,this.seated?.02:0).ok;
  if(near!==this.seated){this.seated=near;this.controls.look={yaw:0,pitch:0,zoom:1};if(near)this.audio.play('place');else{this.letGo();this.held=0;}this.hud();}
  const raw=this.controls.read(),down=this.motion.folded,aiming=this.seated&&this.act==='clamp';let input:BoomInput={throttle:raw.throttle,steer:raw.steer,lift:raw.lift,creep:raw.creep,sway:raw.steer,push:raw.throttle,reach:-(raw.tilt??0)},hold=this.holding||this.pointers.size>0;
  if(this.assistOn){
   this.assist??=new BoomAssist();const a=this.assist.next(dt,this.motion,{park:this.park,lamp,hand:this.hand,act:lamp?this.act:null,shift:this.shift,solids:[...this.solids,guideSolid(this.post)],crosser:this.crosser});if(this.turn.over(a.doing+this.save.done+(a.doing==='lamp'?this.act:''))){this.assist=null;input=STILL;hold=false;this.hud();}else{input=a.input;hold=a.hold;if(this.rig.ready)this.hand?.swing(a.swing.pan,a.swing.tilt);else if(aiming)hold=false;}if(a.stay)this.crosser?.stay(a.stay);
   if(a.lost){this.turn.off();this.assist=null;this.say('The crew cannot find a clear way from here. Move it out a little and ask again.',5);this.hud();}
  }else if(aiming&&this.hand){
   // Pointing the lamp, the whole screen is the lamp: it follows the finger, and the stick is for the last few centimetres.
   const look=this.controls.look,fov=this.camera.fov*Math.PI/180/Math.max(200,this.view.clientHeight),on=this.rig.ready?1:0;/* it only moves in two hands */if(!on)hold=false;this.hand.swing(-look.yaw/.006*fov*on,look.pitch/.003*fov*on);this.controls.look={yaw:0,pitch:0,zoom:look.zoom};
   this.hand.swing(raw.steer*.2*dt*on,-raw.throttle*.13*dt*on);input={...STILL,lift:raw.lift,reach:input.reach,creep:raw.creep};
  }else if(this.seated&&hold)input=STILL;
  if(!this.assistOn&&lamp&&!this.motion.folded)input=gently(input,seat(p,lamp));
  /* with a lamp in both hands nobody drives; from the lamp they step back to the levers first */if(this.inHands&&this.rig.skin)input=STILL;this.levers.ask(dt,input,this.motion.still);if(!this.levers.there)input=STILL;
  this.input=input;this.save.tally.time+=dt;this.motion.step(dt,input,all);
  if(down!==this.motion.folded)this.hud();
  for(const e of this.motion.events){
   if(e.kind==='bump'||e.kind==='touch')this.contact(e.id,e.hit,e.kind==='touch');
   else if(e.kind==='landed'){this.yard('kit.truss_pin_clack',.5);this.say(this.save.phase==='return'?'Folded away. Now drive it home.':'Folded away. Let go of the stick, then drive.',2.6);}
   else if(e.kind==='top')this.say('That is as high as it goes.',2);
   else if(e.kind==='limit')this.say('That is as far as it will reach. Come back in, or park closer.',3);
   else if(e.kind==='centre')this.say('Bring the basket round to the front of the machine first.',3.2);
   else if(e.kind==='higher')this.say('Up a little more first, clear of the wheels.',2.4);
  }this.motion.events=[];
  if(this.seated&&this.hand&&lamp)this.work(dt,hold,lamp,this.hand);else if(this.hand)this.hand.step(dt,false,this.shift,this.time);
  if(this.save.phase==='return'&&this.motion.folded&&this.motion.stopped&&inBay(p))this.finish();
  if((this.keepIn-=dt)<=0){this.keepIn=1;this.keep();}
 }
 /** Hands on the lamp: every job is a hold, and letting go lets it slip back. */
 private work(dt:number,hold:boolean,lamp:Lamp,h:LampHand){
  const act=this.act,rule=ACTS[act],noise=(on:number)=>{if(on>0&&this.time-this.tick>.36){this.tick=this.time;this.yard(act==='check'?'kit.truss_pin_clack':'kit.ratchet',act==='check'?.25:.5,.9+on*.35);}};
  if(act==='clamp'){
   const was=h.clamp,tight=h.step(dt,hold,this.shift,this.time);this.held=h.clamp;if(h.clamp>was)noise(h.clamp);
   if(hold&&!tight&&h.miss>this.shift.ring&&this.noteTime<=0)this.say(was>0?'It has slipped off. Bring the light back to the mark.':'Get the light on the mark first.',1.6);
   if(!tight)return;const m=h.miss,good=m<=this.shift.spot;this.save.aims[lamp.id]={pan:h.aim.pan,tilt:h.aim.tilt};this.save.misses[this.save.done]=Math.round(m*1000)/1000;this.yard('kit.butterfly_latch',.9);if(good)this.voice.react(['placement.perfect']);this.say((good?'Spot on. ':Math.round(m*100)+' cm off, but it will do. ')+rule.done,2.4);
  }else{
   h.step(dt,false,this.shift,this.time);/* nothing comes off, goes on or clicks in before the hands are on it */if(!this.rig.ready)hold=false;const was=this.held;this.held=clamp(this.held+(hold?dt/rule.hold:-dt*.8),0,1);if(hold&&this.held>was)noise(this.held);if(this.held<1)return;
   this.yard(act==='check'?'kit.butterfly_latch':'kit.truss_pin_clack',.85);if(act==='plug')this.flash=.5;this.say(rule.done,2.4);
  }
  this.held=0;this.letGo();this.audio.play(act==='check'?'complete':'place');
  if(this.save.act+1<this.shift.acts.length)this.save.act++;
  else{this.save.act=0;this.save.done++;this.flash=1.2;const last=this.save.done>=this.shift.lamps.length;if(last)this.save.phase='return';this.hand=null;this.seated=false;const next=last?null:this.shift.from[this.save.done]!==this.shift.from[this.save.done-1];this.say('Lamp '+lamp.id+' is good. '+(last?'That is the lot. Bring it down.':next?'Next one is round the other side. Fold down and drive.':'The next one is in reach from here.'),4.2);}
  this.keep();this.hud();
 }
 private contact(id:string,hit:number,up:boolean){
  if(hit<(up?.1:.16))return;if(up)this.save.tally.touches++;else this.save.tally.bumps++;this.keep();this.yard(/^(truss|tower|roof|lamp|wash|speakers)/.test(id)?'kit.truss_1':id.startsWith('case')||id.startsWith('low')?'kit.flight_case_1':'machine.lift_stop',.75);
  this.say(id==='person'||id==='banksman'?'Crew in the way. Stop and wait.':id.startsWith('cable')?'That is the cable. Ease away from it.':up?(id.startsWith('lamp')||id.startsWith('wash')?'You have knocked a lamp. Ease away.':/^(truss|roof)/.test(id)?'Steady. You have touched the roof. Come away a little.':'Steady. Something is touching. Go back the way you came.'):id==='stage'?'That is the stage. Back away.':id.startsWith('fence')?'That is the fence line. Back away.':id.startsWith('barrier')?'That is the barrier. Back away.':'Careful. Back away and line up again.',3.4);
  if(id.startsWith('case'))this.voice.react(['gaffer.reaction.cases']);else if(up)this.voice.react(['gaffer.reaction.watch_kit']);
 }
 private finish(){
  const r=score(this.shift,this.save.misses,this.save.tally);this.save.stars[this.save.shift-1]=Math.max(this.save.stars[this.save.shift-1],r.stars);this.turn.off();this.assist=null;this.finale=0;this.controls.clear();this.rig.quiet();this.setPhase('result');
  this.audio.setMusicCue('menu');this.audio.setAmbience('venue.festival',{fade:1.2});this.yard('kit.butterfly_latch',.6);this.voice.enter('finale','gaffer.v3.room.preview');
 }
 // ---- What the player is told ----------------------------------------------
 private guide(){
  const l=this.lamp,p=this.motion.pose,home=this.save.phase==='return',m=this.motion;
  const comeDown=()=>Math.abs(p.slew)>HOMING?'Bring the basket back round to the front of the machine.':'Hold LOWER to fold right down.';
  if(home)return !m.folded?'All fixed. '+comeDown():inBay(p)?'Stop there.':'Last job: take it home to the green bay.';if(!l)return '';
  if(this.seated){const h=this.hand,a=this.act;if(a==='clamp'&&h){const d=h.miss;return d>this.shift.ring?'Drag to swing lamp '+l.id+' on to mark '+l.id+'.':d>this.shift.spot&&h.clamp===0?'Nearly there. A touch more, then hold CLAMP.':h.clamp>0&&this.shift.creep?'It creeps as it bites. Nudge it back.':'On the mark. Hold CLAMP.';}return ACTS[a].tell;}
  const park=this.park!,there=onPark(p,park);
  if(m.folded){
   if(there)return Math.abs(p.speed)>.05?'Stop there.':'Good spot. Hold LIFT to take the basket up.';
   const e=lineUp(p,park),d=Math.hypot(e.across,e.along);if(d<5.5){const s=signalFor(p,park);return s==='left'?'The banksman wants you further left.':s==='right'?'The banksman wants you further right.':s==='back'?'Too far. Back up a little.':park.both?'Keep coming, side-on to the stage.':'Keep coming, nose to the stage.';}
   return park.both?'Drive in to the yellow box and park side-on.':'Drive in to the yellow box. Watch the banksman.';
  }
  if(!there&&!this.reachable())return 'Too far from lamp '+l.id+'. '+comeDown();
  if(p.raise<CLEAR+.02)return 'Keep going up, clear of the wheels.';
  return lampHint(seat(p,l),l.id,m.basket.floor);
 }
 private reachable(){const l=this.lamp,p=this.motion.pose;if(!l)return true;const s=lampSpot(l);return Math.hypot(s.x-p.x,s.z+BOOM.mount-p.z)<BOOM.limit-.05;}
 private readout(){
  const p=this.motion.pose,m=this.motion,out=[this.seated&&this.act==='clamp'&&this.hand?Math.round(this.hand.miss*100)+' cm OFF':m.folded?(p.speed>.03?'FWD ':p.speed<-.03?'REV ':'STOP ')+Math.abs(p.speed).toFixed(1)+' m/s':'BASKET '+m.basket.floor.toFixed(1)+' m'];
  if(!m.folded)out.push('REACH '+Math.round(clamp((m.basket.r-1.6)/(BOOM.limit-1.6),0,1)*100)+'%');out.push('LAMP '+Math.min(this.shift.lamps.length,this.save.done+1)+'/'+this.shift.lamps.length);
  if(this.shift.doors!==null){const left=this.shift.doors-this.save.tally.time;out.push(left>0?'GATES '+clock(left):'LATE '+clock(-left));}return out.map(t=>'<span>'+t+'</span>').join(' ');
 }
 private hud(){
  const d=this.root.dataset,q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!;d.phase=this.save.phase;d.shift=String(this.save.shift);d.driving=String(this.active);d.assist=String(this.assistOn);d.focus=String(this.seated);d.up=String(!this.motion.folded);d.sound=this.soundOpen?'open':'';d.view=this.viewMode;d.done=String(this.save.done);d.act=this.lamp?this.act:'';
  q('.pt-drive').hidden=!this.active;const b=q('.sl-clamp');b.hidden=!this.seated||!this.active;if(this.lastAct!==d.act){this.lastAct=d.act;if(this.lamp){b.querySelector('b')!.textContent=ACTS[this.act].label;b.setAttribute('aria-label','Hold to '+ACTS[this.act].label.toLowerCase());}}
  q('[data-pt=view]').hidden=!this.active;q('.pt-mid [data-pt=creep]').setAttribute('aria-pressed',String(this.controls.creep));this.turn.draw(this.root);
  q('.pt-sound').hidden=!this.soundOpen;q('.pt-head [data-pt=sound]').setAttribute('aria-expanded',String(this.soundOpen));
  const card=q('.sl-card'),result=this.save.phase==='result',show=this.save.phase==='brief'||result&&this.finale>CARD_AT;card.hidden=!show;q('.pt-step').hidden=!this.active;d.card=show?this.save.phase:'';if(!show)return;
  const s=this.shift;
  if(result){const r=score(s,this.save.misses,this.save.tally),next=this.save.shift<3;setHtml(card,'<p class="sl-stars" role="img" aria-label="'+r.stars+' of 3 stars">'+STARS(r.stars)+'</p><h3>'+r.total+' points</h3><ul>'+(r.lines.length?r.lines.map(l=>'<li><span>'+l.text+'</span><b>'+l.points+'</b></li>').join(''):'<li><span>Every lamp on its mark and nothing touched.</span></li>')+'</ul><div>'+(next?'<button type="button" class="main" data-sl="next">Shift '+(this.save.shift+1)+'</button>':'')+'<button type="button" data-sl="again">Do it again</button>'+photoButton('Roof Lamps')+'<button type="button" data-sl="leave">Jobs</button></div>');}
  else setHtml(card,'<div class="sl-tabs" role="group" aria-label="Shift">'+SHIFTS.map(o=>{const open=unlocked(this.save,o.id);return '<button type="button" data-sl="shift" data-value="'+o.id+'" aria-pressed="'+(o.id===this.pick)+'"'+(open?'':' disabled')+' aria-label="Shift '+o.id+', '+(open?this.save.stars[o.id-1]+' of 3 stars':'finish shift '+(o.id-1)+' first')+'">Shift '+o.id+'<small>'+(open?STARS(this.save.stars[o.id-1]):'Locked')+'</small></button>';}).join('')+'</div><h3>'+s.name+'</h3><p>'+s.brief+'</p><div><button type="button" class="main" data-sl="start">Start</button></div>');
 }
 // ---- Picture --------------------------------------------------------------
 private resize(){if(this.dead)return;const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(this.quality.ratio);this.renderer.setSize(w,h,false);}
 private shot():Shot{
  const p=this.motion.pose,tall=this.camera.aspect<.8,o=(x:number,y:number,z:number)=>{const q=at(p,x,z);return V(q.x,y,q.z);},look=this.controls.look;
  if(this.save.phase==='result'){
   // Over the crowd and in towards the players. Upright, far enough back to have every one of them in the picture.
   const lit=LAMPS.filter(l=>this.save.aims[l.id]),mid=lit.reduce((n,l)=>n+l.mark.x,0)/Math.max(1,lit.length),wide=clamp(Math.max(...lit.map(l=>l.mark.z+(Math.abs(l.mark.x-mid)+1.2)/(Math.tan(31*Math.PI/180)*this.camera.aspect))),2.4,12),u=this.reduced?1:ease((this.finale-2)/7),x=this.reduced?0:Math.sin(this.finale*.16)*1.2;
   return {eye:V(mid*u+x,lerp(4.6,3.5,u),lerp(15,tall?wide+.6:5.4,u)),target:V(tall?mid*u:mid*u+1.4,tall?lerp(3.4,1.1,u):lerp(3.4,2.5,u),-5),fov:tall?64:50};}
  if(this.save.phase==='brief'){const a=this.reduced?.4:this.time*.09;return tall?{eye:V(8.4+Math.sin(a)*1.1,3.2,21.6),target:V(9.2,.2,8),fov:60}:{eye:V(5.6+Math.sin(a)*1.3,3.1,21.4),target:V(10.6,1.7,6),fov:52};}
  const b=this.motion.basket,l=this.lamp,up=ease((p.raise-.02)/(CLEAR+.12));let low:Shot;
  if(this.viewMode==='top'){const f=up>.5?V((b.x+p.x)/2,0,(b.z+p.z)/2):o(0,0,1);return {eye:V(f.x,(tall?21:17)*look.zoom,f.z+.03),target:f,fov:46};}
  if(this.viewMode==='basket'){const h=b.heading+look.yaw,w=ease(up),q=at(b,.42*(1-w),lerp(.16,.34,w)),f=this.rig.eyes(b.heading)??V(q.x,b.floor+1.74,q.z);low={eye:f,target:V(f.x+Math.sin(h)*4,f.y-(up>.5?.1:.9)-look.pitch*3,f.z+Math.cos(h)*4),fov:tall?74:62};if(!(this.seated&&this.act==='clamp'))return low;}
  else{const d=(tall?9.2:7.6)*look.zoom,h=p.heading+Math.PI+look.yaw+.24,e=clamp(.33+look.pitch,.06,1.35),f=o(0,1.7,0);low={eye:V(f.x+Math.sin(h)*d*Math.cos(e),f.y+Math.sin(e)*d+.5,f.z+Math.cos(h)*d*Math.cos(e)),target:o(0,tall?1.1:1.5,tall?2:2.4),fov:tall?60:50};}
  if(!up)return low;
  // Behind the basket as it faces the stage, on the side away from the boom, low enough to see what is over its head.
  const f=l?lampSpot(l):null,away=clamp((b.x-p.x)/1.4,-1,1),near=f?clamp(1-Math.hypot(f.x-b.x,f.z-b.z,f.floor-b.floor)/4,0,1):0,back=(tall?lerp(6.4,4.6,near):lerp(5.4,4,near))*look.zoom,yaw=look.yaw+away*-.34,pitch=clamp(.1+look.pitch,-.35,1.2),mid=V(b.x,b.floor+(tall?1:1.15),b.z),eye=V(mid.x-Math.sin(yaw)*back*Math.cos(pitch)*-1,mid.y+Math.sin(pitch)*back,mid.z+Math.cos(yaw)*back*Math.cos(pitch));
  const see=f?V(lerp(b.x,f.x,.4),lerp(b.floor,f.floor,.3)+(tall?.9:1.25),b.z-1):V(b.x,b.floor+.6,b.z-1);const lift:Shot={eye,target:see,fov:tall?62:52};const shot=this.viewMode==='basket'?low:blendShot(low,lift,up);
  // Hands on the lamp: over the shoulder, down to the mark on the stage.
  const c=ease(this.close);if(!c||!l)return shot;const job=this.act==='clamp'?overShoulder(b,{x:l.mark.x,y:STAGE.y,z:l.mark.z},true,tall,look.zoom,l.mark.x>l.x?-1:1,clamp(Math.abs(l.mark.x-l.x)/(l.z-l.mark.z)-.45,0,.6)):{eye:V(b.x-(tall?.95:1.15),b.floor+1.75,b.z+(tall?1.5:1.35)),target:V(l.x+(tall?.12:.35),l.y-(tall?.42:.12),l.z),fov:tall?66:54};return blendShot(shot,job,c);
 }
 private frame(dt:number){
  const v=this.shot(),e=v.eye;e.x=clamp(e.x,FIELD.x0-6,FIELD.x1+6);e.z=clamp(e.z,FIELD.z0-3,FIELD.z1+4);e.y=Math.max(.5,e.y);
  // Never inside the desk tower.
  if(Math.abs(e.x+3.4)<2.8&&Math.abs(e.z-15.6)<2.2&&e.y<7)e.x=e.x>-3.4?-.6:-6.2;
  if(!this.controls.looking&&Math.max(this.wanted.eye.distanceTo(e),this.wanted.target.distanceTo(v.target))>JUMP)this.cut=true;this.wanted.eye.copy(e);this.wanted.target.copy(v.target);
  const k=this.cut||this.reduced&&!this.active?1:1-Math.exp(-dt*(this.viewMode==='basket'?14:5.5));this.cut=false;this.eye.lerp(e,k);this.target.lerp(v.target,k);this.venue.lid(this.eye.y<7.4);const b=this.motion.basket;for(const side of [0,1] as const)this.venue.see(side,this.active&&this.viewMode==='chase'&&!this.motion.folded&&hides(this.eye,b,side?1:-1),dt);this.camera.position.copy(this.eye);this.camera.lookAt(this.target);if(Math.abs(this.camera.fov-v.fov)>.02){this.camera.fov=lerp(this.camera.fov,v.fov,k);this.camera.updateProjectionMatrix();}
 }
 private pointer(){
  const p=this.motion.pose,m=this.motion,w=this.view.clientWidth,h=this.view.clientHeight,l=this.lamp;if(!this.active||this.seated)return this.way.hide();
  if(m.folded){const s=this.park??BAY;if(this.park?onPark(p,this.park):inBay(p))return this.way.hide();const d=Math.hypot(s.x-p.x,s.z-p.z);return this.way.show(s,(l?'Park · ':'Bay · ')+Math.max(1,Math.round(d))+' m',this.camera,w,h);}
  if(l&&(this.reachable()||onPark(p,this.park!))){const s=lampSpot(l),b=m.basket;if(Math.hypot(s.x-b.x,s.z-b.z,s.floor-b.floor)<2)return this.way.hide();return this.way.show({x:s.x,z:s.z,y:s.floor+BOOM.basket.rail+.25},'Lamp '+l.id+' · '+Math.hypot(s.x-b.x,s.z-b.z,s.floor-b.floor).toFixed(1)+' m',this.camera,w,h);}
  if(Math.abs(p.slew)>HOMING){const f=at(p,0,2.3);return this.way.show({x:f.x,z:f.z,y:1.6},'Front',this.camera,w,h);}this.way.hide();
 }
 /** Light in the sky: it goes a little with every lamp, and with the clock on the last shift. */
 private dusk(){const [a,b]=this.shift.sky,u=this.shift.doors===null?this.save.done/this.shift.lamps.length:clamp(this.save.tally.time/this.shift.doors,0,1);return lerp(a,b,u);}
 private lights(dt:number){
  const held=this.carry;this.carry=null;
  const still=this.reduced,result=this.save.phase==='result',t=this.finale,ids=LAMPS.filter(l=>this.save.aims[l.id]&&!(this.lamp?.id===l.id)).map(l=>l.id);
  const sky=result?1:this.dusk();this.sky+=(sky-this.sky)*(this.cut||still?1:Math.min(1,dt*(result?1.5:.6)));this.venue.light(this.sky);
  const cue=(n:number)=>still?1:clamp((t-1.9-n*.55)/.35,0,1),lamp=this.lamp,acts=this.shift.acts,done=(a:Act)=>acts.indexOf(a)<0||this.save.act>acts.indexOf(a);let i=0;
  for(const l of LAMPS){
   const lit=ids.includes(l.id),now=l.id===lamp?.id,waiting=!lit&&!now&&this.shift.lamps.includes(l.id)&&this.save.phase!=='result',powered=now?done('plug'):!(waiting&&acts.includes('plug'))||waiting&&acts.includes('free');let want=result?lit?cue(i++):0:now&&powered&&done('hang')?this.act==='check'?.55+.45*this.held:this.seated?1:.5:lit?.2:waiting&&!acts.includes('plug')?.4:0;if(!result&&lit&&this.flash>0&&l.id===this.shift.lamps[this.save.done-1])want=this.flash>.9||this.flash<.5?1:.1;
   const was=this.lit.get(l.id)??0,level=Math.abs(want-was)<.004?want:was+(want-was)*Math.min(1,dt*9),rig=this.venue.lamps.get(l.id)!;this.lit.set(l.id,level);rig.level=level;
   // Off its hook it goes down into the basket, and the spare comes up the same way.
   let hung=1;if(now&&acts.includes('free'))hung=this.act==='free'?1-this.held:this.act==='hang'?this.held:1;/* from before it comes off until it is back on they stand as for carrying it, so taking hold never starts twice */const turned=this.hand?.lamp.id===l.id?this.hand.aim:this.rest(l.id),carry=now&&(this.act==='free'||this.act==='hang')?carryLamp(hung,this.rig.frame(),this.venue.hook(l.id),Math.PI-turned.pan,turned.tilt,held):null;if(now)this.carry=carry;this.venue.fit(l.id,hung,now&&acts.includes('free')&&this.act==='free'?this.held<.25:powered,carry?.at??null,now&&this.act==='plug'?this.held:0);
   const aim:Aim=this.save.aims[l.id]??(this.hand?.lamp.id===l.id?this.hand.aim:this.rest(l.id));rig.aim(aim,result?1:0);if(carry){rig.pan.rotation.y=carry.yaw;rig.pan.updateMatrixWorld(true);}
  }
  if(result){const start=1.9+ids.length*.55;this.venue.wash(still?1:clamp((t-start)/1.6,0,1));if(!this.told.has('band')&&(still||t>1.2)){this.told.add('band');this.root.querySelector('.pt-stock')!.textContent='That night, under your lamps';this.venue.show(ids);}if(!this.told.has('cheer')&&t>start&&t<30){this.told.add('cheer');this.yard('venue.nye_crowd_cheer',.5);this.audio.play('complete');}
   if(!this.told.has('card')&&t>CARD_AT){this.told.add('card');this.hud();}if(this.told.has('band'))this.venue.dance(t,1,still);}
 }
 private rests=new Map<number,Aim>();private rest(id:number){let a=this.rests.get(id);if(!a){a=new LampHand(lampById(id)).aim;this.rests.set(id,a);}return a;}
 /** The banksman faces the machine and shows which way to bring it. */
 private banksman(dt:number){
  const a=this.guideActor,p=this.motion.pose,w=this.wave,g=this.guideWalk,r=a.root;r.visible=this.finale<1.2;
  // They walk to the next place while the player is folding down, and stop for the machine like anybody else.
  const stop=this.stop;g.go(stop.guide,stop.by);for(let left=dt;left>1e-6;left-=1/30)g.step(Math.min(left,1/30),p,this.inWay);r.position.set(g.x,0,g.z);r.rotation.y=g.yaw;
  const park=this.park,on=!g.walking&&!!park&&this.active&&this.motion.folded&&Math.hypot(p.x-g.x,p.z-g.z)<16;let want=w.signal,side=w.side;
  // An arm straight out to the side the machine has to go, which may be either of theirs; it stays that arm while it is up.
  if(on){want=signalFor(p,park);if(want!==w.signal||w.mix<.1){const s=want==='left'?1:-1;side=(Math.cos(p.heading)*Math.cos(g.yaw)+Math.sin(p.heading)*Math.sin(g.yaw))*s<0?-1:1;}}
  if(want!==w.signal&&w.mix<.1){w.signal=want;w.side=side;}else if(w.mix<.1)w.side=side;w.mix=clamp(w.mix+(on&&want===w.signal?4:-4)*dt,0,1);
  this.walk.dt=dt;const u=ease(w.mix);if(u<.01){this.walk.pose(a,0,0,.95);return;}
  const beat=this.reduced?0:this.time,hands=w.signal==='back'?[V(-.2,1.28,.33+.07*Math.sin(beat*5.2)),V(.2,1.28,.33+.07*Math.sin(beat*5.2))]:armsFor(w.signal==='on'?'come':w.signal,beat,w.side).map(h=>V(...h));
  this.walk.pose(a,0,u,.95,hands);
 }
 update(_dt:number,raw=_dt){
  if(this.dead||document.hidden||!Number.isFinite(raw))return;const total=clamp(raw,0,this.active&&!this.assistOn?PICTURE.machine:.3),/* at the crew's quicker speeds the people keep the job's time */job=this.turn.run(total,d=>{this.step(d);return !this.dead;});if(this.dead)return;
  const p=this.motion.pose,result=this.save.phase==='result';this.close=clamp(this.close+(this.seated?1:-1.4)*total*1.5,0,1);/* the basket goes where the machine has it before anybody reaches from it */this.rig.place(p,this.time);this.lights(total);
  let lamp:Grip|null=null;if(this.seated&&this.hand){this.venue.lamps.get(this.hand.lamp.id)!.grip(this.grip.at);this.grip.yaw=Math.PI-this.hand.aim.pan;this.grip.plug=this.act==='plug'?this.venue.plug(this.hand.lamp.id):null;lamp=this.act==='check'?null:this.grip;}
  const id=this.hand?.lamp.id??0;this.rig.work3d=this.seated&&this.hand&&(!this.levers.wanted||this.inHands)?{tilt:this.venue.lamps.get(id)!.tilt,yaw:this.carry?.yaw??this.grip.yaw,carry:this.carry,plug:this.act==='plug'?{at:this.venue.plug(id),thumb:this.venue.plugWay(id),way:this.venue.plugPath(id)}:null}:null;
  this.levers.see(this.rig.skin,!!this.rig.work3d,job);this.rig.sync(job,p,this.active?this.input:STILL,lamp,this.time,this.reduced);if(this.active)this.rig.sound(this.audio,total,p);
  const c=this.crosser,o=this.crosserActor;o.root.visible=this.carried.visible=!!c&&!result;if(c)this.cast.cross(this.walk,c,this.carried,this.half,job);this.cast.pass(job);
  this.banksman(job);const l=this.lamp,up=this.motion.pose.raise>.02;this.venue.target(this.shift,this.active&&this.motion.folded?this.park:null,l,!this.active||!l||!up||this.close>.7?'off':seat(p,l).ok?'good':'go',this.time,this.reduced);
  this.venue.rings(this.active&&this.seated&&this.act==='clamp'?l:null,this.shift,this.hand?.miss??9,this.time,this.reduced);const b=this.motion.basket;this.venue.follow(result?0:lerp(p.x,b.x,.5),result?-2:lerp(p.z,b.z,.5));
  const words=this.noteTime>0?this.note:this.guide();if(words!==this.words){this.words=words;this.root.querySelector('.pt-step')!.textContent=words;}if(this.soundOpen)placeSoundPanel(this.root);
  if(this.held!==this.lastTurn){this.lastTurn=this.held;this.root.querySelector<SVGElement>('.sl-turn')!.style.strokeDashoffset=String(100-this.held*100);}
  if((this.publish-=total)<=0){this.publish=.05;const d=this.root.dataset;d.boom=[p.x,p.z,p.heading,p.speed,p.steer,p.slew,p.raise,p.reach].map(n=>n.toFixed(3)).join(',');d.basket=[b.x,b.floor,b.z,b.heading,b.r].map(n=>n.toFixed(3)).join(',');d.aim=this.hand?this.hand.aim.pan.toFixed(4)+','+this.hand.aim.tilt.toFixed(4):'';d.lamp=String(l?.id??0);d.miss=(this.hand?.miss??0).toFixed(3);d.held=this.held.toFixed(2);d.tally=[this.save.tally.bumps,this.save.tally.touches,this.save.tally.cuts,Math.round(this.save.tally.time)].join(',');d.crew=c?[c.x,c.z,c.walking?1:0].map(n=>n.toFixed(2)).join(','):'';d.guide=[this.guideWalk.x,this.guideWalk.z].map(n=>n.toFixed(2)).join(',');d.calls=String(this.calls);d.tris=String(this.tris);if(this.active){const g=this.readout();if(g!==this.gauge){this.gauge=g;this.root.querySelector('.pt-gauge')!.innerHTML=g;}}}
  this.frame(total);this.cast.draw(total,this.camera,this.renderer.domElement.height);this.rig.tie();this.pointer();this.quality.frame();this.renderer.render(this.scene,this.camera);this.calls=this.renderer.info.render.calls;this.tris=this.renderer.info.render.triangles;this.root.dataset.rendered='true';
 }
 destroy(){
  if(this.dead)return;this.dead=true;this.voice.destroy();this.abort.abort();this.observer.disconnect();this.rig.dispose();this.audio.stopAllYard({fade:.15});this.audio.setAmbience(null,{fade:.4});this.audio.setMusicCue('menu');
  this.carried.removeFromParent();this.cast.dispose();this.venue.dispose();this.crew.dispose();this.others.dispose();this.crewPaint.dispose();this.quality.end();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}

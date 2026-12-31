import {shutter} from '../render/shutter';
import {photoButton} from '../ui/shift-photo';
import {setHtml,setText} from '../ui/steady-text';
import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {JobQuality} from '../render/job-quality';
import {ChapterVoice} from '../game/chapter-voice';
import {DriveControls,placeSoundPanel} from '../plant/drive-controls';
import {CREW_ROW,CrewTurn,crewPad} from '../plant/crew-turn';
import {crewLineAt} from '../game/crew-chat';
import {CrewTurnsUp} from '../render/arrivals/crew-turns-up';
import {floorOf} from '../render/arrivals/beats';
import {pedestrianRoute} from '../render/pedestrian-nav';
import {SkipEnding} from '../ui/skip-ending';
import {LastLook} from './last-look';
import {WayMarker,blendShot,type Shot} from '../plant/platform-view';
import {yardSky} from '../site-service/event-yard-wear';
import {BIN_OUT,BROOM_HOME,CHAIR,CURTAIN,HEAP,SAVE_KEY,SHIFTS,SWITCH,bayOf,score,type Point} from './chair-plan';
import {CATCH,ChairJob,MOVER,SACK,SQUARE,ahead,handleOf,inHeap,loose,type Event,type Input,type OfferId} from './chair-job';
import {ChairHand} from './chair-assist';
import {ChairHall,WHO,loadChairArt,type ChairArt} from './chair-hall';
import {freshSave,readSave,unlocked,type ChairSave,type Phase} from './chair-save';
import '../barrier/barrier-shift.css';
import '../barrier/pit-team-shift.css';
import '../scissor/lamp-focus-shift.css';
import './chair-clear-up-shift.css';
/** Chair Clear-up: the event is over and the hall has to be handed back empty.
 * The player walks it, picks the rubbish off the seats, sets chairs down square
 * by hand, tips each stack back on the mover and wheels it round to the bay, counts, sweeps and locks up. */
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u,ease=(n:number)=>{n=clamp(n,0,1);return n*n*(3-2*n);},gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z),PI=Math.PI;
/** What finishes one move, for "Next move". */
const MOVES=new Set<Event['kind']>(['litter','tip','clean','crooked','square','let-go','short','curtain','heap','shovel','stand','stage','done']);
/** Where Sam comes in from, out of the picture; how long after the first lights go; and how long the thumb is up before the last ones do. */
const IN:Point={x:3.6,z:6.2},SAM_AT=1.5,THUMB=2.2;
const CARD_AT=3.4,/** metres the wanted picture may jump before it cuts */JUMP=7;
const STARS=(n:number)=>'★★★'.slice(0,n)+'☆☆☆'.slice(0,3-n),clock=(s:number)=>{const n=Math.max(0,Math.ceil(s));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
/** What the crew say as they take a step on, and what they say when it is done. */
const PUT_DOWN=new Set<string>(['chairs','count','rows']);
type Loop=ReturnType<AudioEngine['startYardLoop']>;
export class ChairClearUpShift{
 readonly root:HTMLElement;
 private save:ChairSave;private job:ChairJob;private hand:ChairHand|null=null;private turn=new CrewTurn();private get assistOn(){return this.turn.on;}/** how many moves have been finished, by anybody: one chair on its stack, one load in the bay, one bit of rubbish */private moves=0;
 private scene=new T.Scene();private camera=new T.PerspectiveCamera(50,1,.1,60);private renderer:T.WebGLRenderer;private quality:JobQuality;private view:HTMLElement;private hall:ChairHall;private abort=new AbortController();private observer:ResizeObserver;private voice:ChapterVoice;private controls:DriveControls;private way:WayMarker;
 /** a tap over before the next picture still counts */private tapped=false;private holding=false;private pointers=new Set<number>();private letting=false;/** a thumb that was already on the stick when a chair came up over the stack */private stale=false;private staleFor=0;private wasLooking=false;private fresh=false;private kept={yaw:0,pitch:0,zoom:1};
 private above=false;private eye=V(0,5,10);private target=V(0,0,0);private up=V(0,1,0);private wanted={eye:V(0,0,0),target:V(0,0,0)};private cut=true;private close=0;/** which way the picture faces: 0 towards the stage, half a turn towards the doors */private face=0;private grip=.004;
 private note='';private noteTime=0;private words='';private gauge='';private label='';private lastTurn=-1;private time=0;private publish=0;private keepIn=1;private soundOpen=false;private dead=false;private pick:1|2|3;private reduced:boolean;private calls=0;private tris=0;
 /** Seconds into the lights going off; below zero when it is not running. */
 private finale=-1;private end:CrewTurnsUp|null=null;private look:LastLook|null=null;/** when on that clock the last look was over */private closing=-1;private readonly skipper:SkipEnding;private told=new Set<string>();private banks=[1,1,1];private roll:Loop|null=null;private shortFor=0;private sky:T.Texture;private quick=-1;
 private constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,art:ChairArt){
  let text:string|null=null;try{text=localStorage.getItem(SAVE_KEY);}catch{/* private browsing */}this.save=readSave(text);this.pick=this.save.shift;this.job=new ChairJob(this.save.hall);
  this.reduced=host.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
  this.root=document.createElement('section');this.root.className='bc-shift pit-team chair-clear-up';this.root.dataset.job='chair-clear-up';
  this.root.innerHTML='<div class="pt-view"></div><div class="cc-cut" aria-hidden="true"></div><header class="pt-head"><button type="button" data-pt="exit" aria-label="Back to workshop">‹ Back</button><div><small>AFTER THE EVENT · THE HALL</small><h2>Chair Clear-up</h2></div><button type="button" data-pt="sound" aria-label="Sound levels" aria-expanded="false">♪</button><button type="button" data-pt="view">VIEW</button></header>'
   +'<div class="pt-sound" role="group" aria-label="Sound levels" hidden>'+([['musicVolume','Music'],['ambienceVolume','Hall'],['sfxVolume','Work'],['voiceVolume','Jim']] as const).map(([k,t])=>{const v=Math.round(audio.getSettings()[k]*100);return '<label><span>'+t+'</span><input type="range" min="0" max="100" step="1" value="'+v+'" data-setting="'+k+'" aria-label="'+t+' volume"/><output data-output="'+k+'">'+v+'%</output></label>';}).join('')+'</div>'
   +'<div class="pt-top"><p class="pt-step" aria-live="polite"></p>'+CREW_ROW+'<p class="pt-stock"></p><p class="pt-voice" aria-live="polite" hidden></p></div><p class="cc-off" aria-hidden="true" hidden></p>'+crewPad()
   +'<button type="button" class="sl-clamp idle" data-sl="clamp" hidden><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45"/><circle class="sl-turn" cx="50" cy="50" r="45" pathLength="100"/></svg><b></b><small>HOLD<kbd>SPACE</kbd></small></button><div class="sl-card" hidden></div>';
  const q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!;this.view=q('.pt-view');this.way=new WayMarker(this.root);this.voice=new ChapterVoice(audio,q('.pt-voice'));
  q('.pt-stick').setAttribute('aria-label','Walk, and steer whatever you are pushing. Drag from where you touch. Keyboard W A S D');
  (q('[data-pt=horn]').firstChild as Text).data='Let go';
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.16;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.domElement.setAttribute('aria-label','3D hall after an event, full of chairs');this.view.append(this.renderer.domElement);
  this.sky=yardSky(this.renderer);this.scene.environment=this.sky;this.scene.environmentIntensity=.42;this.quality=new JobQuality('chair-clear-up',this.renderer,this.scene,1.5,()=>this.resize());
  this.hall=new ChairHall(this.scene,art,audio,who=>{if(!this.dead)void this.renderer.compileAsync(this.scene,this.camera).then(()=>this.drawOnce(who));});this.skipper=new SkipEnding(this.root,()=>{this.end?.skip();this.over();});host.append(this.root);const signal=this.abort.signal;
  this.controls=new DriveControls(this.root,this.view,this.renderer.domElement,signal,{driving:()=>this.active,manual:()=>this.manual(),press:k=>this.press(k),escape:()=>this.press(this.soundOpen?'sound':'exit'),leaving:()=>{this.letGo();this.keep();}});
  // The one button is held, not pressed: finger, mouse, or the space bar.
  const b=q<HTMLButtonElement>('.sl-clamp');b.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();e.stopPropagation();this.pointers.add(e.pointerId);this.tapped=true;try{b.setPointerCapture(e.pointerId);}catch{/* optional */}this.manual();},{signal});
  const off=(e:PointerEvent)=>{this.pointers.delete(e.pointerId);};for(const k of ['pointerup','pointercancel'] as const)window.addEventListener(k,off,{signal});b.addEventListener('lostpointercapture',off,{signal});
  window.addEventListener('keydown',e=>{if(e.key!==' '||!this.active||(e.target as HTMLElement).tagName==='INPUT')return;const t=(e.target as HTMLElement).closest?.('button');if(t&&t!==b)return;e.preventDefault();if(!e.repeat){this.holding=this.tapped=true;this.manual();}},{signal});
  window.addEventListener('keyup',e=>{if(e.key===' ')this.holding=false;},{signal});window.addEventListener('blur',()=>this.letGo(),{signal});document.addEventListener('visibilitychange',()=>this.letGo(),{signal});
  // Reading a chair over a stack, a finger down on the picture belongs to the chair, and no longer to the crew.
  this.renderer.domElement.addEventListener('pointerdown',()=>{if(this.job.aim)this.manual();},{signal});
  this.root.addEventListener('click',e=>{const t=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-sl]');if(t&&!t.disabled&&t.dataset.sl!=='clamp')this.choose(t.dataset.sl!,Number(t.dataset.value));},{signal});
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);
  // For the browser tests' player: the same plain object the rules run on.
  Object.assign(this.root,{job:()=>({hall:this.job.h,aim:this.job.aim,held:this.job.held,speed:this.job.speed,turn:this.job.turn,rigs:this.job.rigs.map(({to,tipping,speed,swing,back,over})=>({to,tipping,speed,swing,back,over})),face:this.facing,grip:this.grip,assist:this.assistOn})});
  audio.setMusicCue('loading');audio.setAmbience('venue.loading_bay',{fade:.6});void audio.preloadYard(['kit.castors_smooth','kit.curtain_slide','kit.steeldeck_1','kit.steeldeck_2','kit.barrier_1','kit.barrier_2','kit.spigot','kit.truss_pin','kit.velcro','kit.butterfly_latch','kit.rubber_ramp_1','kit.flight_case_2','machine.lift_stop','machine.tyre_squeak']);
  this.resize();this.restore();this.renderer.compile(this.scene,this.camera);
 }
 static async create(host:HTMLElement,audio:AudioEngine,exit:()=>void){
  // Approved models only. A missing model stops the job; nothing is faked.
  return new ChairClearUpShift(host,audio,exit,await loadChairArt());
 }
 private get shift(){return this.job.shift;}
 private get active(){return this.save.phase==='work'&&!this.dead&&this.quick<0;}
 private get stage(){return this.job.stages.find(s=>s.id===this.job.h.stage)!;}
 private get facing(){return this.face+(this.job.aim?0:this.controls.look.yaw);}
 private keep(){try{this.save.hall=this.job.h;localStorage.setItem(SAVE_KEY,JSON.stringify(this.save));}catch{/* storage full or private: play on */}}
 private letGo(){this.holding=this.tapped=false;this.pointers.clear();}
 private manual(){if(this.assistOn){this.crewOff();this.say('You have it.',1.6);this.hud();}}
 /** Each step the crew have a hand in counts once, however they were asked. */
 private crewCount(){if(this.assistOn&&this.save.help!==this.job.h.stage){this.save.help=this.job.h.stage;this.job.h.tally.helped++;}}
 private crewOff(){this.turn.off();this.hand=null;}
 private say(t:string,s=3){this.note=t;this.noteTime=s;}
 private yard(id:Parameters<AudioEngine['playYard']>[0],volume:number,rate=1){void this.audio.playYard(id,{volume,rate});}
 /** Put the scene in step with the save, on opening and after every change of shift. */
 private restore(){this.job=new ChairJob(this.save.hall);this.hall.lay(this.job);this.crewOff();this.finale=-1;this.noLook();this.quick=-1;this.letGo();this.controls.clear();this.controls.resetLook();this.told.clear();this.cut=true;this.close=0;this.banks=[1,1,1];this.face=this.wantFace();this.shortFor=0;if(this.save.phase==='result'){this.finale=99;this.job.done=true;this.banks=[0,0,0];}this.hall.lights(this.banks);this.pick=this.save.shift;this.hud();}
 private setPhase(p:Phase){this.save.phase=p;this.keep();this.hud();}
 private choose(k:string,n:number){
  this.audio.play('click');
  if(k==='shift'){if((n===1||n===2||n===3)&&unlocked(this.save,n)){this.pick=n;if(this.save.shift!==n){this.save=freshSave(n,this.save.stars);this.keep();this.restore();}this.hud();}return;}
  if(k==='start'){this.setPhase('work');this.cut=true;this.audio.setMusicCue(this.shift.doors===null?'loading':'timed');this.voice.enter('shift-'+this.save.shift,this.shift.doors===null?null:'shift.start');this.say(this.stage.open,5);this.root.focus({preventScroll:true});return;}
  if(k==='again'||k==='next'){const id=(k==='next'?this.save.shift+1:this.save.shift) as 1|2|3;this.voice.reset();this.audio.setMusicCue('loading');this.save=freshSave(id,this.save.stars);this.keep();this.restore();return;}
  if(k==='leave')this.press('exit');
 }
 private press(k:string){
  if(k==='exit'){this.keep();this.exit();return;}
  if(k==='sound'){this.soundOpen=!this.soundOpen;this.hud();return;}
  if(!this.active)return;
  if(k==='view'){this.above=!this.above;this.cut=true;this.controls.resetLook();this.say(this.above?'From above':'Behind you',1.4);}
  if(k==='horn'){this.manual();this.letting=true;}
  if(this.turn.press(k)){this.hand=null;this.controls.clear();this.letGo();this.crewCount();}
  this.hud();
 }
 // ---- Play -----------------------------------------------------------------
 /** The stick as the player sees it, turned into a way across the hall. */
 private across(right:number,up:number,face:number):Point{const c=Math.cos(face),s=Math.sin(face);return {x:right*c-up*s,z:-right*s-up*c};}
 /** A cut to black and up again when the next crew take over. */private swapped=0;/** Where the bit being picked up lies. */private at0=V(0,0,0);
 private step(dt:number){
  if(this.swapped>0&&(this.swapped-=dt)<=0&&this.quick<0)this.root.querySelector('.cc-cut')!.classList.remove('on');
  this.time+=dt;this.noteTime=Math.max(0,this.noteTime-dt);if(this.finale>=0)this.finale+=dt;
  if(this.quick>=0){this.quick+=dt;if(this.quick>.35&&!this.told.has('quick')){this.told.add('quick');this.job.wrapUp();this.hear();}if(this.quick>.75){this.quick=-1;this.told.delete('quick');this.root.querySelector('.cc-cut')!.classList.remove('on');this.cut=true;this.hud();}return;}
  if(!this.active)return;const j=this.job,had=!!j.aim,raw=this.controls.read(),looking=this.controls.looking;let input:Input;
  if(this.assistOn&&this.turn.over(String(this.moves)))this.hand=null,this.hud();
  if(this.assistOn){this.hand??=new ChairHand();input=this.hand.next(dt,j);if(this.hand.lost){this.hand=null;if(!this.turn.whole)this.crewOff();this.quick=0;this.root.querySelector('.cc-cut')!.classList.add('on');return;}}
  else{
   const push=Math.hypot(raw.steer,raw.throttle);if(push<.15||!had&&(this.staleFor-=dt)<0)this.stale=false;const w=this.across(raw.steer,raw.throttle,this.facing);input={x:this.stale?0:w.x,z:this.stale?0:w.z,act:this.holding||this.pointers.size>0||this.tapped,letGo:this.letting};
   if(had){const l=this.controls.look,d=this.across(-l.yaw/.006*this.grip,-l.pitch/.003*this.grip,this.face);if(looking&&!this.wasLooking)this.fresh=true;if(this.fresh){input.dx=d.x;input.dz=d.z;if(!looking&&this.wasLooking)input.release=true;}this.controls.look={yaw:0,pitch:0,zoom:1};}
  }
  this.letting=this.tapped=false;this.wasLooking=looking;{const o=j.offer();if(o?.id==='litter')this.at0=this.hall.litterSpot(j,o.of as number)??this.at0;}j.step(dt,input);
  if(!had&&j.aim){this.stale=true;this.fresh=false;this.kept={...this.controls.look};this.controls.look={yaw:0,pitch:0,zoom:1};this.yard('kit.velcro',.12,1.7);}else if(had&&!j.aim){/* a moment's grace, so a nudge does not become a stride; after that a held key walks */this.stale=true;this.staleFor=.45;this.controls.look={...this.kept};}
  this.hear();
  if(j.h.stage==='count'&&j.h.short)this.shortFor+=dt;if((this.keepIn-=dt)<=0){this.keepIn=1;this.keep();}
 }
 private hear(){const list=this.job.events;this.job.events=[];for(const e of list)this.on(e);if(list.some(e=>e.kind!=='sweep'&&e.kind!=='step'))this.hud();}
 private on(e:Event){
  if(MOVES.has(e.kind)&&!(this.job.hands.length&&(e.kind==='clean'||e.kind==='crooked')))this.moves++;
  const n=e.n??0,j=this.job;
  switch(e.kind){
   case 'litter':{const l=j.shift.litter.find(l=>!j.h.litter.includes(l.id)&&!this.told.has('l'+l.id));for(const o of j.shift.litter)if(!j.h.litter.includes(o.id)&&!this.told.has('l'+o.id)){this.told.add('l'+o.id);if(o===l)this.hall.toss(o.kind,this.at0);}this.yard('kit.velcro',.3,1.45+n*.03);if(n>=SACK)this.say('Sack is full. Tip it in the bin.',3);break;}
   case 'tip':this.yard('kit.flight_case_2',.35,1.35);this.audio.play('place');if(j.h.litter.length)this.say('That’s better. '+j.h.litter.length+' more to pick up.',2.4);break;
   case 'lift':this.yard('kit.spigot',.3,1.25+n*.12);if(n===1&&!this.told.has('carry')){this.told.add('carry');this.say(j.h.stage==='rows'?'Take it to a bare mark on the floor.':'Got it. Walk it over to the yellow tape, or grab a second one.',4);}break;
   case 'clean':this.yard('kit.steeldeck_1',.5,1.4);this.audio.play('place');if(j.h.stage!=='rows'&&n>=j.high){this.say('Dead square. That stack is full.',2.6);this.voice.react(['placement.perfect']);}else this.say('Square on.',1.1);break;
   case 'crooked':this.yard('kit.barrier_2',.4,1.35);this.say(j.h.stage==='rows'?'A bit off the mark, but it will do.':'That one is on crooked. The stack is starting to lean.',2.4);break;
   case 'miss':this.yard('kit.truss_pin',.3,.9);this.say('Not over it yet. Bring it into the frame first.',1.6);break;
   case 'full':this.say(e.id==='crew'?'Somebody is in the way. Give them a second.':'That stack is full.',1.8);break;
   case 'topple':this.yard('kit.barrier_1',.9);this.yard('kit.steeldeck_2',.5,1.2);this.say('It leaned too far and the top came off. Pick '+(n===1?'it':'them')+' up and set '+(n===1?'it':'them')+' square.',4);this.voice.react(['mistake.stack']);break;
   case 'spill':this.yard('kit.barrier_1',.9);this.yard('kit.steeldeck_2',.5,1.1);this.say('Too quick round there. The top of that stack is on the floor.',4);this.voice.react(['mistake.stack']);break;
   case 'drop':this.yard('kit.barrier_1',.7,1.15);this.say('Dropped one. Two is a handful: go a bit steadier.',3);break;
   case 'put':this.yard('kit.steeldeck_2',.3,1.5);break;
   case 'no-room':this.say('No room to put it down here.',1.6);break;
   case 'square':this.yard('kit.steeldeck_1',.45,1.2);this.say('Straight as you like.',1.8);break;
   case 'grab':case 'bin':this.yard('kit.truss_pin',.35,1.2);if(e.kind==='bin')this.say('Tipped back. Steer it over to the doors.',2.6);break;
   case 'load':this.yard('kit.rubber_ramp_1',.5,1.1);this.say('That is the balance. Back out, then take the corners gently.',4);break;
   case 'over':this.yard('kit.steeldeck_2',.35,1.3);this.say('A bit too far. The top of the stack shifted.',2.6);break;
   case 'back':this.yard('kit.steeldeck_1',.4,1);this.say('It sat back down. Hold on a little longer.',2.6);break;
   case 'unload':this.yard('kit.rubber_ramp_1',.5,1);this.audio.play('place');this.say(j.h.stage==='rows'?'Now set them out on the marks.':'In the bay. '+this.stored()+' of '+this.shift.total+' away.',3);break;
   case 'knock':this.yard(e.id==='curtain'?'kit.velcro':'kit.barrier_2',clamp(.25+n*.25,.3,.8),1.05);this.say(e.id?.startsWith('crew')?'Mind the crew.':e.id?.startsWith('chair')?'There is a chair in the way. Move it, or go round.':e.id?.startsWith('stack')?'Careful of that stack.':'Careful. Back off and line up again.',2.4);break;
   case 'shed':this.hall.shed(j,n,e.at!);this.yard('kit.velcro',.2,1.7);if(!this.told.has('shed')){this.told.add('shed');this.say('Tip it off on the floor. The cleaners are in after you.',3.4);}break;
   case 'swap':{const c=this.root.querySelector<HTMLElement>('.cc-cut')!;c.style.transition='none';c.classList.add('on');void c.offsetWidth;c.style.transition='';this.swapped=.45;this.cut=true;this.letGo();this.face=this.wantFace();}break;
   case 'curtain':this.yard('kit.curtain_slide',.8);this.say('There it is. One more chair behind the curtain.',4);break;
   case 'count':this.audio.play('click');this.say(n+' in the bay.',1.4);break;
   case 'short':this.say(n===1?'One short. There is another chair in this hall somewhere.':n+' short. There are more chairs somewhere.',5);break;
   case 'broom':this.yard('kit.truss_pin',.25,.8);this.say('Push the bits along and into the white square.',4);break;
   case 'sweep':this.yard('kit.velcro',.14,.8+n*.03);break;
   case 'slip':this.say('Lost a bit there. Turn the broom gently.',2.2);break;
   case 'heap':this.yard('kit.velcro',.22,.7);if(n>=j.h.bits.length&&n)this.say('That is all of it. Get it up off the floor.',3);break;
   case 'shovel':this.yard('kit.flight_case_2',.35,1.3);this.audio.play('place');break;
   case 'stand':this.yard('kit.steeldeck_2',.4,.9);break;
   case 'switch':this.yard('kit.butterfly_latch',.8);break;
   case 'stage':this.audio.play('complete');this.told.delete('carry');if(this.turn.whole)this.crewCount();this.say(this.stage.open,5.5);this.keep();break;
   case 'done':this.finish();break;
   case 'crew':this.yard('kit.steeldeck_1',.22,1.5);break;
  }
 }
 private stored(){return this.job.h.stacks.filter(s=>s.slot.startsWith('bay')).reduce((n,s)=>n+s.items.length,0);}
 private finish(){
  const r=score(this.shift,this.job.h.tally);this.save.stars[this.save.shift-1]=Math.max(this.save.stars[this.save.shift-1],r.stars);this.crewOff();this.finale=0;this.lastLook();this.controls.clear();this.setPhase('result');this.audio.setMusicCue('menu');this.voice.enter('finale','banter.curry');
 }
 /** Somebody not on yet is drawn once as soon as they are here, or the picture stops for a moment when they walk on. */
 private drawOnce(who:T.Object3D){
  if(this.dead||who.visible)return;const was:(()=>void)[]=[];who.traverse(o=>{if(o!==who&&!/_Far/.test(o.name)&&!/_Far/.test(o.parent?.name??''))return;const v=o.visible;was.push(()=>{o.visible=v;});o.visible=true;});this.renderer.render(this.scene,this.camera);for(const back of was)back();
 }
 // ---- The last look --------------------------------------------------------
 private noLook(){this.end?.dispose();this.look?.dispose();this.end=this.look=null;this.closing=-1;this.hall.safety.actors[0].root.visible=false;}
 /** Sam comes in along the bay for a last look before the rest of the lights go. Without their finished figure the shift ends as it always did. */
 private lastLook(){
  this.noLook();if(!this.hall.faces.skin(WHO.last))return;const j=this.job,h=j.h,bay=bayOf(this.shift,j.o).filter(s=>j.stackAt(s.id)?.items.length),mid=bay[Math.floor(bay.length/2)]??bayOf(this.shift,j.o)[0],to={x:mid.x-1.35,z:mid.z},solids=[...j.solids(),{id:'you',x:h.me.x,z:h.me.z,halfX:.22,halfZ:.22}],way=pedestrianRoute(IN,to,solids);if(!way||way.length<2)return;
  const eye=this.lookEye(to),actor=this.hall.safety.actors[0];this.look=new LastLook(way,mid,Math.atan2(eye.x-to.x,eye.z-to.z));this.scene.add(this.look.board);this.look.place(actor,this.reduced?this.look.seconds:0);
  this.end=new CrewTurnsUp(actor,this.look,{floor:floorOf(this.audio,this.voice),line:crewLineAt('chair-clear-up','last-look'),skin:()=>this.hall.faces.skin(WHO.last),reducedMotion:this.reduced});this.stand=to;
 }
 private stand:Point={x:0,z:0};
 private lookEye(to:Point){return this.camera.aspect<.8?V(to.x-3.1,1.55,to.z+.9):V(to.x-2.5,1.5,to.z+.7);}
 private over(){if(this.closing<0&&this.finale>=0)this.closing=this.finale;}
 private get looking(){return !!this.end&&this.end.stage!=='waiting'&&(this.closing<0||this.finale-this.closing<.9);}
 private get cardDue(){return this.end?this.closing>=0&&this.finale-this.closing>1.1:this.finale>CARD_AT;}
 private ending(dt:number){const e=this.end;if(!e)return;if(e.stage==='waiting'&&this.finale>SAM_AT){this.cut=true;e.start();}e.update(dt);if(e.over||e.stage==='thumbs up'&&e.wait>THUMB)this.over();}
 // ---- What the player is told ----------------------------------------------
 private guide():string{
  const j=this.job,h=j.h,o=j.offer(),n=j.hands.length,stick=o?.id as OfferId|undefined;
  if(j.aim){const e=j.off(),d=Math.hypot(e.x,e.z);if(j.aim.drop>=0)return 'Down it goes.';return d<SQUARE?'Square. Let go now.':d<CATCH?'Close. A touch more, then let go.':'Drag the chair until it sits in the frame.';}
  if(h.push==='trolley'){const d=j.dock();if(!d)return j.tucked()?'Draw it straight back, clear of the stack.':j.h.trolley.x>3.8&&j.h.crew.length?'Back it away from the bay, so the others can get in.':'Nothing to move just now. Let go of the mover.';if(j.ride.tipping)return j.ride.cart.tilt<MOVER.balance-.06?'Ease it back until it balances.':j.ride.cart.tilt<MOVER.far?'That is the balance. Let go of the button.':'Too far. Let go of the button.';const f=j.fit(d);if(f.on)return j.loaded.length?'Over the mark. Hold STAND IT.':'Arms are under. Hold TIP BACK.';if(f.along<.4&&f.along>-1.4&&Math.abs(f.across)<.6)return f.turn>.35?'Straighten up, then ease it in.':j.loaded.length?'Ease it on to the mark.':'Push the arms in under the bottom chair.';return j.loaded.length?h.stage==='rows'?'Bring it out to the yellow mark.':'Round to the bay. Slow on the corners, it sways.':'Line the mover up behind the stack.';}
  if(h.push==='bin')return stick==='stand'?'On the mark. Stand it up.':'Steer the bin over to the big doors.';
  switch(h.stage){
   case 'litter':if(h.sack>=SACK||!h.litter.length)return stick==='tip'?'Hold TIP IT IN.':'Take the sack to the green bin.';return stick==='litter'?'Hold PICK UP.':'Walk to the next bit of rubbish.';
   case 'chairs':
    if(n)return n<2&&stick==='two'?'Take another one, or carry on to the yellow tape.':j.places().length?'Walk up to the yellow tape and the chair comes up over it.':'No stack free just now. Put it down a second.';
    if(stick==='lift')return this.job.o.chairsLink?'Hold to unclip it, then lift.':'Hold LIFT.';if(stick==='square')return 'That stack is leaning. Hold SQUARE UP.';if(stick==='curtain')return 'Something behind this curtain? Give it a pull.';if(stick==='trolley')return 'Hold PUSH to take the stack mover.';if(j.inWay())return 'Your stack mover is in the way of the bay. Go and shift it.';
    if(j.dock()&&!j.places().length)return 'That stack is ready to go. Fetch the stack mover.';if(j.dock())return 'A stack is ready. Fetch the stack mover, or keep stacking.';return loose(h).length?'Fetch the next chair.':'The crew have the last few in hand.';
   case 'count':if(n)return 'Set it on the last stack in the bay.';if(h.short)return stick==='curtain'?'Hold PULL.':stick==='lift'?'Hold LIFT.':h.open?'Fetch it from behind the curtain.':this.shortFor>9?'Have you looked behind the black curtain?':'One short. Have a look round the hall.';return 'Walk along the bay. Each stack counts as you pass it.';
   case 'sweep':if(!h.broom)return stick==='broom'?'Hold BROOM.':'The broom is by the bin.';if(j.swept===h.bits.length)return stick==='shovel'?'Hold SHOVEL.':'Back to the white square to pick it up.';return h.bits.some(b=>b.on===undefined&&!inHeap(b))?'Push the broom through the bits on the floor.':'Now push the lot into the white square.';
   case 'rows':if(n)return 'Walk up to a bare mark on the floor.';if(stick==='take')return 'Hold TAKE ONE.';if(stick==='trolley')return 'Hold PUSH to take the stack mover.';if(h.stacks.some(s=>s.slot.startsWith('set')))return 'Take a chair off the stack.';return 'Fetch the marked stacks back with the stack mover.';
   case 'bin':return stick==='bin'?'Hold TIP BACK.':'Over to the green bin.';
   case 'lights':return stick==='switch'?'Hold LIGHTS OFF.':'The switch is on the wall by the big doors.';
  }
 }
 private readout(){
  const h=this.job.h,j=this.job,out:string[]=[];if(h.stage==='litter')out.push('LEFT '+h.litter.length,'SACK '+h.sack+'/'+SACK);else if(h.stage==='chairs')out.push('BAY '+this.stored()+'/'+this.shift.total,...j.hands.length?['HAND '+j.hands.length]:[]);else if(h.stage==='count')out.push('COUNTED '+j.counted+'/'+this.shift.total);else if(h.stage==='sweep')out.push('SWEPT '+j.swept+'/'+h.bits.length);else if(h.stage==='rows')out.push('SET OUT '+(this.shift.rows.length-j.marks().length)+'/'+this.shift.rows.length);else out.push(this.stage.title.toUpperCase());
  if(this.shift.doors!==null){const left=this.shift.doors-h.tally.time;out.push(left>0?'DOORS '+clock(left):'LATE '+clock(-left));}return out.map(t=>'<span>'+t+'</span>').join(' ');
 }
 private hud(){
  const d=this.root.dataset,q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!,j=this.job;d.phase=this.save.phase;d.shift=String(this.save.shift);d.driving=String(this.active);d.assist=String(this.assistOn);d.sound=this.soundOpen?'open':'';d.stage=j.h.stage;d.view=this.above?'above':'behind';
  q('.pt-drive').hidden=this.save.phase!=='work';q('.sl-clamp').hidden=this.save.phase!=='work';q('[data-pt=view]').hidden=this.save.phase!=='work';this.turn.draw(this.root);q('.pt-sound').hidden=!this.soundOpen;q('.pt-head [data-pt=sound]').setAttribute('aria-expanded',String(this.soundOpen));
  const horn=q('.pt-mid [data-pt=horn]');horn.hidden=!(j.h.push||j.hands.length&&PUT_DOWN.has(j.h.stage)&&!j.aim);{const t=horn.firstChild as Text,w=j.h.push?'Let go':'Put down';if(t.data!==w)t.data=w;}
  const card=q('.sl-card'),result=this.save.phase==='result',show=this.save.phase==='brief'||result&&this.cardDue;card.hidden=!show;q('.pt-step').hidden=this.save.phase!=='work';d.card=show?this.save.phase:'';if(!show)return;
  const s=this.shift;
  let words='';
  if(result){const r=score(s,j.h.tally),next=this.save.shift<3;words='<p class="sl-stars" role="img" aria-label="'+r.stars+' of 3 stars">'+STARS(r.stars)+'</p><h3>'+r.total+' points · '+clock(j.h.tally.time)+'</h3><ul>'+(r.lines.length?r.lines.map(l=>'<li><span>'+l.text+'</span><b>'+l.points+'</b></li>').join(''):'<li><span>Every chair square, nothing dropped, hall swept clean.</span></li>')+'</ul><div>'+(next?'<button type="button" class="main" data-sl="next">Shift '+(this.save.shift+1)+'</button>':'')+'<button type="button" data-sl="again">Do it again</button>'+photoButton('Chair Clear-up')+'<button type="button" data-sl="leave">Workshop</button></div>';}
  else words='<div class="sl-tabs" role="group" aria-label="Shift">'+SHIFTS.map(o=>{const open=unlocked(this.save,o.id);return '<button type="button" data-sl="shift" data-value="'+o.id+'" aria-pressed="'+(o.id===this.pick)+'"'+(open?'':' disabled')+' aria-label="Shift '+o.id+', '+(open?this.save.stars[o.id-1]+' of 3 stars':'finish shift '+(o.id-1)+' first')+'">Shift '+o.id+'<small>'+(open?STARS(this.save.stars[o.id-1]):'Locked')+'</small></button>';}).join('')+'</div><h3>'+s.name+'</h3><p>'+s.brief+'</p><div><button type="button" class="main" data-sl="start">Start</button></div>';
  setHtml(card,words);
 }
 // ---- Picture --------------------------------------------------------------
 private resize(){if(this.dead)return;const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(this.quality.ratio);this.renderer.setSize(w,h,false);}
 /** Facing the stage for most of the shift, and the doors for the last two jobs, which are on that wall. */
 private wantFace(){const s=this.job.h.stage;return s==='bin'||s==='lights'?PI:0;}
 private shot():Shot{
  const j=this.job,h=j.h,tall=this.camera.aspect<.8,look=this.controls.look;
  if(this.save.phase==='brief'){const a=this.reduced?.4:Math.sin(this.time*.16);return tall?{eye:V(a*1.6-.6,4.4,8.4),target:V(a*.7-.6,-1.5,.4),fov:62}:{eye:V(a*2.4+.6,4.3,9.4),target:V(a+1.6,.2,0),fov:48};}
  if(this.save.phase==='result'&&this.looking){const to=this.stand,p=this.hall.safety.actors[0].root.position,far=clamp(gap(p,to)/3,0,1),e=this.lookEye(to);return {eye:V(e.x-far*.5,e.y+far*.25,e.z-far*.3),target:V(lerp(to.x,p.x,tall?Math.min(1,far*1.4):far*.6),tall?1.02:1.28/* room over the hard hat for their words */,lerp(to.z,p.z,tall?Math.min(1,far*1.4):far*.6))/* a tall screen is narrow: it goes along with them, or the hall stands empty */,fov:tall?48:40};}
  if(this.save.phase==='result'){const u=this.reduced?1:ease(this.finale/4);return {eye:V(lerp(1.5,0,u),lerp(3.4,5,u),lerp(9.5,tall?12.5:11,u)),target:V(0,tall?-.6:.3,-1.5),fov:tall?62:50};}
  const push=h.push==='trolley'?1:0,a=this.facing,f=ahead({x:h.me.x,z:h.me.z,yaw:0},-Math.sin(a)*(1.1+push*.3),-Math.cos(a)*(1.1+push*.3));let low:Shot;
  if(this.above){const d=(tall?10.5:8)*look.zoom;low={eye:V(f.x+Math.sin(a)*.6,d,f.z+Math.cos(a)*.6),target:V(f.x,0,f.z),fov:50};}
  else{const d=(tall?7.2+push:5.7+push*.9)*look.zoom,e=clamp((tall?.53:.47)+look.pitch,.16,1.35);low={eye:V(f.x+Math.sin(a)*d*Math.cos(e),Math.min(5.5,1+Math.sin(e)*d),f.z+Math.cos(a)*d*Math.cos(e)),target:V(f.x,tall?.55:.75,f.z),fov:tall?58:50};}
  const c=ease(this.close),p=j.aimPose()??this.lastAim;if(!c||!p)return low;
  // Straight down over the stack, a little from the far side, so the chair and the frame are all there is.
  const n=j.aim?.kind==='stack'?j.stackAt(j.aim.to)?.items.length??0:0;if(j.aim)this.aimTop=(n+j.hands.length-1)*CHAIR.up+CHAIR.seat;const top=this.aimTop,x=p.x-h.me.x,z=p.z-h.me.z,l=Math.hypot(x,z)||1;
  return blendShot(low,{eye:V(p.x+x/l*.42,top+(tall?2.35:1.75),p.z+z/l*.42),target:V(p.x,top,p.z+(tall?.12:0)*Math.cos(this.face)),fov:tall?48:52},c);
 }
 private lastAim:Point|null=null;private aimTop=.5;
 private frame(dt:number){
  const p=this.job.aimPose();if(p)this.lastAim=p;const v=this.shot(),e=v.eye;if(!this.controls.looking&&Math.max(this.wanted.eye.distanceTo(e),this.wanted.target.distanceTo(v.target))>JUMP)this.cut=true;this.wanted.eye.copy(e);this.wanted.target.copy(v.target);
  const k=this.cut||this.reduced&&!this.active?1:1-Math.exp(-dt*7.5);this.cut=false;this.eye.lerp(e,k);this.target.lerp(v.target,k);const c=this.active?Math.max(ease(this.close),this.above?1:0):0;this.up.set(-Math.sin(this.facing)*c,1-c,-Math.cos(this.facing)*c).normalize();this.camera.up.copy(this.up);this.camera.position.copy(this.eye);this.camera.lookAt(this.target);if(Math.abs(this.camera.fov-v.fov)>.02){this.camera.fov=lerp(this.camera.fov,v.fov,k);this.camera.updateProjectionMatrix();}
  this.grip=2*Math.max(.8,this.eye.y-this.aimTop)*Math.tan(this.camera.fov*PI/360)/Math.max(200,this.view.clientHeight);
 }
 /** Where to go next, when it is not already under the player's hands. */
 private next():{at:Point;y?:number;text:string}|null{
  const j=this.job,h=j.h,me=h.me,m=(p:Point,t:string,y=1.2)=>({at:p,y,text:t+' · '+Math.max(1,Math.round(gap(me,p)))+' m'}),near=(l:readonly Point[])=>[...l].sort((a,b)=>gap(a,me)-gap(b,me))[0];if(j.aim||j.offer())return null;
  if(h.push==='trolley'){const d=j.dock();return d&&!j.fit(d).on&&gap(d.pose,h.trolley)>1.6?m(d.pose,j.loaded.length&&h.stage!=='rows'?'Bay':'Marks',.3):null;}if(h.push==='bin')return m(BIN_OUT,'Doors',.4);
  switch(h.stage){
   case 'litter':if(h.sack>=SACK||!h.litter.length)return m(h.bin,'Bin',1.3);{const l=near(h.litter.map(i=>j.litterAt(i)));return l&&gap(l,me)>2.4?m(l,'Rubbish'):null;}
   case 'chairs':{if(j.hands.length){const p=near(j.places().map(s=>j.poseOf(s)));return p?m(p,'Stack here',.6):null;}const d=j.dock();if(j.inWay())return m(handleOf(h.trolley),'Stack mover');if(d&&!j.places().length||d&&!loose(h).length)return m(handleOf(h.trolley),'Stack mover');const c=near(loose(h));return c&&gap(c,me)>2.4?m(c,'Chair'):null;}
   case 'count':{const s=near(h.stacks.filter(s=>!h.counted.includes(s.slot)).map(s=>j.poseOf(s.slot)));if(s&&!h.short)return m(s,'Count');if(j.hands.length){const p=near(j.places().map(s=>j.poseOf(s)));return p?m(p,'Last stack'):null;}if(h.open){const c=near(loose(h));return c?m(c,'Chair'):null;}return this.shortFor>14?m(CURTAIN.handle,'Curtain',1.4):null;}
   case 'sweep':{if(!h.broom)return m(BROOM_HOME,'Broom');const b=near(h.bits.filter(b=>b.on===undefined&&!inHeap(b)));return b?gap(b,me)>2.4?m(b,'Bits',.4):null:m(HEAP,'White square',.2);}
   case 'rows':{if(j.hands.length){const p=near(j.marks().map(i=>j.shift.rows[i]));return p?m(p,'Mark',.3):null;}const s=near(h.stacks.filter(s=>s.slot.startsWith('set')).map(s=>j.poseOf(s.slot)));return s?m(s,'Chairs'):m(handleOf(h.trolley),'Stack mover');}
   case 'bin':return m(h.bin,'Bin',1.3);case 'lights':return m(SWITCH,'Switch',1.4);
  }
 }
 private sound(){const j=this.job,v=this.active&&j.h.push?Math.abs(j.speed):0;if(v>.06&&!this.roll)this.roll=this.audio.startYardLoop('kit.castors_smooth',{volume:.01,rate:.9,fadeIn:.05});if(v<=.06&&this.roll){this.roll.stop(.12);this.roll=null;}this.roll?.setVolume(clamp(.12+v*.2,0,.55)*(j.loaded.length?1:.75));this.roll?.setRate(.72+v*.2);}
 update(_dt:number,raw=_dt){
  if(this.dead||document.hidden||!Number.isFinite(raw))return;const total=clamp(raw,0,.3);let gone=0;this.turn.run(total,d=>{gone+=d;this.step(d);return !this.dead;});if(this.dead)return;
  const j=this.job,h=j.h,aim=!!j.aim,q=<E extends Element>(s:string)=>this.root.querySelector<E>(s)!;this.close=clamp(this.close+(aim?1:-1)*total*(this.reduced?20:3.6),0,1);const want=this.wantFace();this.face+=clamp(want-this.face,-total*2.6,total*2.6);if(this.reduced)this.face=want;
  if(this.finale>=0){const b=[0,1,2].map(i=>(i===2&&this.end?this.closing>=0&&this.finale-this.closing>.4:this.reduced||this.finale>.5+i*.55)?0:1);if(b.some((n,i)=>n!==this.banks[i])){this.banks=b;this.hall.lights(b);if(this.finale<4||this.end)this.yard('machine.lift_stop',.3,1.5);}if(this.cardDue&&!this.told.has('card')){this.told.add('card');this.hud();}}
  this.hall.sync(gone,j,this.time,this.reduced,this.active);this.ending(total);this.hall.faces.update(this.active?gone:total,this.camera,this.view.clientHeight);this.skipper.shown=this.save.phase==='result'&&!!this.end&&this.closing<0;this.sound();
  if(this.root.dataset.aim!==String(aim)){this.root.dataset.aim=String(aim);this.hud();}
  const o=this.active?j.offer():null,label=aim?'DROP IT':o?.label??'',b=q<HTMLButtonElement>('.sl-clamp');if(label!==this.label){this.label=label;b.classList.toggle('idle',!label);if(label){setText(b.querySelector('b')!,label);(b.querySelector('small')!.firstChild as Text).data=aim?'TAP':label==='LET GO'?'NOW':'HOLD';b.setAttribute('aria-label',aim?'Drop the chair':label==='LET GO'?'Let go now':'Hold to '+label.toLowerCase());}}
  const off=q<HTMLElement>('.cc-off');off.hidden=!aim||!this.active;if(aim){const e=j.off(),d=Math.hypot(e.x,e.z),fit=d<SQUARE?'square':d<CATCH?'near':'far';off.dataset.fit=fit;const t=fit==='square'?'SQUARE':Math.round(d*100)+' cm off';setText(off,t);}
  const words=this.save.phase!=='work'?'':this.noteTime>0&&!aim?this.note:this.guide();if(words!==this.words){this.words=words;setText(q('.pt-step'),words);}if(this.soundOpen)placeSoundPanel(this.root);
  if(j.held!==this.lastTurn){this.lastTurn=j.held;q<SVGElement>('.sl-turn').style.strokeDashoffset=String(100-j.held*100);}
  if((this.publish-=total)<=0){this.publish=.1;const d=this.root.dataset;d.me=[h.me.x,h.me.z,h.me.yaw].map(n=>n.toFixed(2)).join(',');d.offer=o?.id??'';d.held=j.held.toFixed(2);d.hands=String(j.hands.length);d.push=h.push;d.ending=this.end?.stage??'';d.people=String([...WHO.chairs,...WHO.cleaners,WHO.last].filter(w=>this.hall.faces.skin(w)).length);d.stored=String(this.stored());d.left=String(h.litter.length);d.calls=String(this.calls);d.tris=String(this.tris);if(this.active){const g=this.readout();if(g!==this.gauge){this.gauge=g;setHtml(q('.pt-gauge'),g);}}}
  this.frame(total);const to=this.active&&this.close<.05?this.next():null;if(to)this.way.show({...to.at,y:to.y},to.text,this.camera,this.view.clientWidth,this.view.clientHeight);else this.way.hide();
  const f=this.active?h.me:this.looking?this.stand:{x:0,z:0};this.hall.follow(f.x*.75,f.z*.75);this.hall.seenFrom(this.eye.z);/* the lights are off by the end: up again for the photo, like a flash */const flash=shutter.asked&&this.banks.some(b=>!b);if(flash)this.hall.lights([1,1,1]);this.quality.frame();this.renderer.render(this.scene,this.camera);if(flash)this.hall.lights(this.banks);this.calls=this.renderer.info.render.calls;this.tris=this.renderer.info.render.triangles;this.root.dataset.rendered='true';
 }
 destroy(){
  if(this.dead)return;this.dead=true;this.noLook();this.voice.destroy();this.abort.abort();this.observer.disconnect();this.roll?.stop(.1);this.audio.stopAllYard({fade:.15});this.audio.setAmbience(null,{fade:.4});this.audio.setMusicCue('menu');
  this.hall.dispose();this.quality.end();this.scene.environment=null;this.sky.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}

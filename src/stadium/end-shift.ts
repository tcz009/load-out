import {siteLit} from '../render/day-look/site-lit';
import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {ChapterVoice} from '../game/chapter-voice';
import {BANKSMAN,approach,nextSign,signWord,type Approach,type Sign} from '../plant/banksman';
import {DriveControls,NEW_SHOT,driveGauge,placeSoundPanel} from '../plant/drive-controls';
import {GlassControls,PIT_GLASS} from '../plant/glass-controls';
import {CREW_ROW,CrewTurn,crewPad} from '../plant/crew-turn';
import {PICTURE} from '../plant/picture-time';
import {wrapAngle,type ForkInput} from '../plant/forklift-motion';
import {LeanOut,checkBoth,sideGaps} from '../plant/lean-out';
import {ManualForklift,type ForkView} from '../plant/manual-forklift';
import {WayMarker,type Shot} from '../plant/platform-view';
import {ReverseView} from '../plant/reverse-view';
import {JobQuality} from '../render/job-quality';
import type {FleetGlb} from '../render/fleet-glb';
import {Stock,V} from '../changeover/changeover-venue';
import {EndAssist,moveOf,nextTask,type Task} from './end-assist';
import {EndPointer} from './end-way';
import {CREW,EndCast,type Crew} from './end-cast';
import {BinFinish,BIN_AT,BIN_YAW} from './end-finish';
import {loadCrewSkin} from '../render/crew-skin';
import {SkipEnding} from '../ui/skip-ending';
import {EndJob,SAVE_KEY,freshSave,readSave,score,type Cue,type EndSave,type JobInput} from './end-job';
import {AHEAD,CARGO,FRONT,GUESS,LORRY,PIECES,ROW_Z,SPOT_Z,STILLAGES,bedSlot,slotX,spotX,stackSpot,standSpot} from './end-plan';
import {EndVenue,loadEndArt,type EndArtId,type Loaded} from './end-venue';
import '../barrier/barrier-shift.css';
import '../barrier/pit-team-shift.css';
import '../scissor/lamp-focus-shift.css';
import '../changeover/changeover-shift.css';
import '../plant/banksman.css';
import './end-shift.css';
import {setHtml} from '../ui/steady-text';
/** Stadium changeover, the end with no crane, by hand: a stand taken down with
 * a mate, and run out on forklifts across a floor full of them. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u;
const VIEWS:ForkView[]=['chase','cab','forks','top'],VIEW_NAME:Record<ForkView,string>={chase:'From behind',cab:'In the cab',forks:'Along the forks',top:'From above'};
const STACK={seats:'seat',decks:'deck',frame:'frame'} as const;
const STARS=(n:number)=>'★★★'.slice(0,n)+'☆☆☆'.slice(0,3-n),clock=(s:number)=>{const n=Math.max(0,Math.ceil(s));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
const SOUND:Partial<Record<Cue,readonly [string,number,number]>>={lift:['machine.forks_in',.6,1],set:['kit.pallet_1',.8,.9],row:['kit.pallet_2',.8,1],lorry:['kit.pallet_2',.9,.85],take:['kit.steeldeck_1',.45,1.1],put:['kit.steeldeck_2',.7,.95],strap:['kit.strap_pull',.7,1],strapped:['kit.ratchet',.6,1],down:['machine.lift_stop',.35,1.3],up:['machine.lift_stop',.35,1.2],bump:['kit.pallet_2',.9,.8],away:['machine.artic_pull',.6,1.1],in:['machine.air_brake',.6,1],horn:['machine.van_horn',.4,1.15],knock:['kit.pallet_1',.5,.95]};
/** Seconds of the empty floor first, and the longest anybody waits for the mate to get to the bin. */
const EMPTY_FLOOR=2.6,WAIT_MATE=14;
/** Sounds made at a place on the floor get quieter with distance. */
const heardAt=(d:number)=>clamp(1.15-d/26,.06,1);
export class EndShift{
 readonly root:HTMLElement;private job:EndJob;private assist:EndAssist|null=null;private turn=new CrewTurn();private get assistOn(){return this.turn.on;}
 private scene=new T.Scene();private camera=new T.PerspectiveCamera(50,1,.08,260);private renderer:T.WebGLRenderer;private view:HTMLElement;private stock:Stock<EndArtId>;private venue:EndVenue;private cast:EndCast;private quality:JobQuality;private lorry:FleetGlb;
 private abort=new AbortController();private observer:ResizeObserver;private voice:ChapterVoice;private controls:DriveControls;private way:WayMarker;private viewMode:ForkView='chase';private eye=V(4,4,-12);private target=V(0,1,0);private wanted={eye:V(),target:V()};private cut=true;private yaw=0;private carryView=0;
 private back=new ReverseView();private lean=new LeanOut();private lastBit=0;private need:Approach|null=null;private sign:Sign|null=null;
 private note='';private noteTime=0;private words='';private gauge='';/** where the line of figures is in the picture */private line:{left:number;right:number;top:number;bottom:number}|null=null;private time=0;private keepIn=1;private publish=0;private soundOpen=false;private dead=false;private reduced:boolean;private showing=0;private card=false;private finish:BinFinish|null=null;private readonly skipper:SkipEnding;private actKey='';private input:ForkInput={throttle:0,steer:0,lift:0};private task:Task={do:'none',k:-1};private taskIn=0;private frameMark:T.Group;private arrow:T.Mesh;private paint:T.MeshBasicMaterial;private raf=0;private last=0;private frames:number[]=[];
 private constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,loaded:Loaded,private fork:ManualForklift,crew:Crew,/** that end is clear: told once a run, for the job it belongs to */private cleared:()=>void){
  let text:string|null=null;try{text=localStorage.getItem(SAVE_KEY);}catch{/* private browsing */}const kept=readSave(text);/* Finished last time: ready to go again. */this.job=new EndJob(kept.phase==='result'?freshSave({stars:kept.stars,tip:kept.tip}):kept);
  this.reduced=document.querySelector('.reduce-motion')!==null||matchMedia('(prefers-reduced-motion: reduce)').matches;
  this.root=document.createElement('section');this.root.className='bc-shift pit-team lamp-focus end-run';this.root.dataset.job='stadium-end';this.root.tabIndex=-1;
  this.root.innerHTML='<div class="pt-view"></div><header class="pt-head"><button type="button" data-pt="exit" aria-label="Back to the stadium">‹ Back</button><div><small>STADIUM CHANGEOVER · SHIFT 1</small><h2>The no-crane end</h2></div><button type="button" data-pt="sound" aria-label="Sound levels" aria-expanded="false">♪</button><button type="button" data-pt="view">VIEW</button></header>'
   +'<div class="pt-sound" role="group" aria-label="Sound levels" hidden>'+([['musicVolume','Music'],['ambienceVolume','Site'],['sfxVolume','Kit'],['voiceVolume','Jim']] as const).map(([k,t])=>{const v=Math.round(audio.getSettings()[k]*100);return '<label><span>'+t+'</span><input type="range" min="0" max="100" step="1" value="'+v+'" data-setting="'+k+'" aria-label="'+t+' volume"/><output data-output="'+k+'">'+v+'%</output></label>';}).join('')+'</div>'
   +'<div class="pt-top"><p class="pt-step" aria-live="polite"></p>'+CREW_ROW+'<p class="pt-stock"></p><p class="pt-voice" aria-live="polite" hidden></p></div>'+crewPad()+'<div class="sl-card" hidden></div>';
  const q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!;this.view=q('.pt-view');this.way=new WayMarker(this.root);this.voice=new ChapterVoice(audio,q('.pt-voice'));this.skipper=new SkipEnding(this.root,()=>this.enough());
  q('.pt-stick').setAttribute('aria-label','Drive and steer, or walk. Drag from where you touch. Keyboard W A S D');
  const act=document.createElement('button');act.type='button';act.className='co-act';act.dataset.pt='act';act.hidden=true;act.innerHTML='<i aria-hidden="true"></i><b></b><small></small>';q('.pt-levers').append(act);
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'stadium');this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.2;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.domElement.setAttribute('aria-label','3D stadium floor covered in matting: a temporary stand being taken down, stillages in rows, forklifts at work and a lorry');this.view.append(this.renderer.domElement);
  this.stock=new Stock(loaded.art);this.lorry=loaded.lorry;this.venue=new EndVenue(this.scene,this.stock,loaded.lorry);this.cast=new EndCast(this.scene,this.stock,this.venue,fork,this.job.pairs.length*2,audio,crew);this.scene.add(fork.root);
  // The outline a piece or a stillage goes into: four thin bars, stretched to fit.
  this.paint=new T.MeshBasicMaterial({color:0x5df08a,transparent:true,opacity:.92,depthWrite:false,depthTest:false,toneMapped:false});this.frameMark=new T.Group();for(const [w,d,x,z] of [[1,.05,0,-.475],[1,.05,0,.475],[.05,1,-.475,0],[.05,1,.475,0]]){const m=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2),this.paint);m.position.set(x,0,z);m.renderOrder=6;this.frameMark.add(m);}
  this.arrow=new T.Mesh(new T.ConeGeometry(.2,.38,4).rotateX(Math.PI),new T.MeshBasicMaterial({color:0xffce49,transparent:true,opacity:.95,depthWrite:false,toneMapped:false}));this.arrow.renderOrder=6;this.scene.add(this.frameMark,this.arrow);
  host.append(this.root);const signal=this.abort.signal;this.quality=new JobQuality('stadium-end',this.renderer,this.scene,1.5,()=>this.resize());
  new GlassControls(this.root,PIT_GLASS,signal);this.controls=new DriveControls(this.root,this.view,this.renderer.domElement,signal,{driving:()=>this.active,manual:()=>this.manual(),press:(k,v,byKey)=>this.press(k,v,byKey),escape:()=>this.press(this.soundOpen?'sound':'exit',''),leaving:()=>{this.keep();this.fork.stop(false);}});
  act.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();act.classList.add('on');this.act();},{signal});for(const k of ['pointerup','pointercancel','pointerleave'] as const)act.addEventListener(k,()=>act.classList.remove('on'),{signal});
  window.addEventListener('keydown',e=>{if(e.key!==' '||!this.active||e.metaKey||e.ctrlKey||e.altKey||(e.target as HTMLElement).tagName==='INPUT'||(e.target as HTMLElement).closest?.('button:not(.co-act)'))return;e.preventDefault();if(!e.repeat)this.act();},{signal});
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-sl]');if(b&&!b.disabled)this.choose(b.dataset.sl!);},{signal});
  document.addEventListener('visibilitychange',()=>{this.last=0;if(!document.hidden)this.sit();},{signal});
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);
  audio.setMusicCue('loading');void audio.preloadYard(['kit.steeldeck','kit.pallet','kit.ratchet','kit.strap_pull','machine.forks_in','machine.forks_out','machine.lift_stop','machine.van_horn','machine.artic_pull','machine.air_brake']);
  this.resize();this.restore();this.renderer.compile(this.scene,this.camera);this.root.focus({preventScroll:true});const loop=(now:number)=>{if(this.dead)return;this.raf=requestAnimationFrame(loop);const gone=this.last?(now-this.last)/1000:0;this.last=now;this.update(gone);};this.raf=requestAnimationFrame(loop);
 }
 static async create(host:HTMLElement,audio:AudioEngine,exit:()=>void,cleared:()=>void){const [loaded,fork,...crew]=await Promise.all([loadEndArt(),ManualForklift.create(audio,CARGO.tineAt),...CREW.map(id=>loadCrewSkin(id))]);return new EndShift(host,audio,exit,loaded,fork,crew,cleared);}
 private get active(){return this.job.s.phase==='work'&&!this.dead;}
 private keep(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(this.job.save()));}catch{/* storage full or private: play on */}}
 private manual(){if(this.assistOn){this.turn.off();this.letGo();this.say('You have it.',1.6);this.hud();}}
 private letGo(){this.assist?.drop(this.job);this.assist=null;this.job.me.stop();}
 private say(t:string,s=3.6){if(!t)return;this.note=t;this.noteTime=s;}
 /** The bin back where it stands, and nobody with it. */
 private noFinish(){this.finish?.dispose();this.finish=null;this.cast.rolling=false;const b=this.venue.bin;b.position.set(BIN_AT.x,0,BIN_AT.z);b.rotation.set(0,BIN_YAW,0,'YXZ');}
 /** Seen enough: they are simply there, and the points come up. */
 private enough(){if(this.finish)this.finish.turn.skip();this.card=true;this.hud();}
 /** Once that end is clear: a look at the empty floor, then the mate rolls up with the bin, and the points after. */
 private ending(dt:number){
  this.showing+=dt;const j=this.job,f=this.finish;if(!f){if(this.showing>EMPTY_FLOOR&&(j.atBin||this.showing>WAIT_MATE)){if(j.atBin&&this.cast.skin('jake')){this.finish=new BinFinish(this.cast.mate,this.venue.bin,()=>this.cast.skin('jake'),this.audio,this.voice,this.reduced);this.finish.turn.start();this.cast.rolling=j.rolling=true;this.cut=true;}else if(!this.card){this.card=true;this.hud();}}return;}
  f.turn.update(dt);if(f.turn.stage!=='talking')this.cast.feel('jake','finish');const p=this.cast.mate.root;j.mate.x=p.position.x;j.mate.z=p.position.z;j.mate.heading=p.rotation.y;if(f.done&&!this.card){this.card=true;this.hud();}
 }
 private restore(){this.leading.reset();this.noFinish();this.letGo();this.turn.off();this.controls.clear();this.controls.resetLook();this.back.reset();this.lean.rest();this.need=null;this.sign=null;this.cut=true;this.actKey='';this.note='';this.showing=0;this.taskIn=0;this.card=this.job.s.phase==='result';this.yaw=this.aim();this.carryView=this.job.held?1:0;this.sit();this.hud();}
 /** In the seat with the engine running, or not. */
 private sit(){const on=this.active&&this.job.s.aboard;this.fork.seat(on);if(on)this.fork.start();else this.fork.stop();}
 private begin(s:EndSave){this.job=new EndJob(s);this.keep();this.restore();}
 private choose(k:string){
  this.audio.play('click');const s=this.job.s;
  if(k==='start'){this.begin({...freshSave({stars:s.stars,tip:s.tip}),phase:'work'});this.audio.setMusicCue('timed');this.root.focus({preventScroll:true});return;}
  if(k==='again'){this.voice.reset();this.audio.setMusicCue('loading');this.begin(freshSave({stars:s.stars,tip:s.tip}));return;}
  if(k==='leave')this.press('exit','');
 }
 private act(){if(!this.active)return;this.manual();this.job.press();this.hear();this.keep();this.hud();}
 private press(k:string,_v:string,byKey=false){
  if(k==='exit'){this.keep();this.exit();return;}if(k==='sound'){this.soundOpen=!this.soundOpen;this.hud();return;}if(!this.active)return;
  if(k==='view'){if(this.job.s.aboard)this.viewMode=VIEWS[(VIEWS.indexOf(this.viewMode)+1)%VIEWS.length];else this.viewMode=this.viewMode==='top'?'chase':'top';this.say(VIEW_NAME[this.viewMode],1.3);this.cut=true;this.controls.resetLook();}
  if(k==='creep')this.controls.creep=!this.controls.creep;if(k==='horn'&&this.job.s.aboard)this.fork.horn();if(k==='act'&&byKey)this.act();
  if(this.turn.press(k)){this.letGo();this.controls.clear();}this.hud();
 }
 /** Sounds and words for whatever has just happened. */
 private hear(){
  const j=this.job,at=j.s.aboard?j.motion.pose:j.me;for(const e of j.events){const n=SOUND[e.cue];if(n)void this.audio.playYard(n[0],{volume:n[1]*(e.x===undefined||e.z===undefined?1:heardAt(Math.hypot(e.x-at.x,e.z-at.z))),rate:n[2]});if(e.cue==='no')this.audio.play('invalid');if(e.say)this.say(e.say,3.4);
   if(e.cue==='down'||e.cue==='up'){this.cut=true;this.yaw=this.aim();this.controls.clear();if(this.viewMode!=='top')this.viewMode='chase';this.back.reset();this.sit();}
   if(e.cue!=='horn'&&e.cue!=='bump')this.taskIn=0;if(e.cue==='bump')this.voice.react(['mistake.bump']);if(e.cue==='late')this.voice.react(['gaffer.v3.shift.overtime']);
   if(e.cue==='done'){this.turn.off();this.letGo();this.controls.clear();this.cut=true;this.showing=0;this.card=false;this.fork.stop();this.audio.setMusicCue('menu');this.audio.play('complete');this.keep();this.cleared();}
   if(['set','row','lorry','lift','put'].includes(e.cue))this.keep();if(e.cue!=='bump'&&e.cue!=='knock')this.hud();}
  j.events=[];
 }
 // ---- Play -----------------------------------------------------------------
 private step(dt:number){
  const j=this.job;this.time+=dt;this.noteTime=Math.max(0,this.noteTime-dt);if(!this.active){j.step(dt);j.events=[];return;}
  if(this.assistOn&&this.turn.over(moveOf(j))){this.letGo();this.hud();}
  let input:JobInput;const raw=this.controls.read(),m=j.motion;
  if(this.assistOn){this.assist??=new EndAssist();const a=this.assist.next(dt,j);input=a.input;if(a.lost){this.turn.off();this.letGo();this.say('The crew cannot find a clear way from here. Move a little and ask again.',5);this.hud();}else if(a.press)j.press();}
  else{const y=this.yaw+this.controls.look.yaw,c=Math.cos(y),n=Math.sin(y),turned=(this.viewMode==='chase'||this.viewMode==='cab')&&this.back.sense<0;input={drive:turned?{...raw,steer:-raw.steer}:raw,want:{x:raw.throttle*n-raw.steer*c,z:raw.throttle*c+raw.steer*n}};}
  this.input=input.drive??{throttle:0,steer:0,lift:0};j.step(dt,input);if(j.s.aboard){this.fork.sound(dt,m.pose,this.input);this.watch(dt,raw.steer);}else this.sign=this.wave();this.hear();if((this.taskIn-=dt)<=0){this.taskIn=.25;this.task=nextTask(j);}
  if((this.keepIn-=dt)<=0){this.keepIn=1;this.keep();}
 }
 /** Over the bed, or to our other forklift while the player only watches: in, and stop. */
 private wave():Sign|null{
  const j=this.job,b=j.banks,m=j.seeing;if(!b||!m||Math.hypot(j.mate.x-b.at.x,j.mate.z-b.at.z)>.35||Math.abs(wrapAngle(m.pose.heading-b.mark.h))>.6)return null;const load=m.carried(),far=load.z-(b.lorry?LORRY.z+.3:b.mark.z);
  return !m.carrying||far>6||Math.abs(load.x-b.mark.x)>(b.lorry?6:1)?null:far<.25||b.lorry&&Math.abs(m.pose.speed)<.05&&m.pose.fork<1?'stop':'come';
 }
 /** Where the driver looks with a load they cannot see past, and what the banksman makes of it. */
 private watch(dt:number,steer:number){
  const j=this.job,m=j.motion,p=m.pose,l=j.held,tall=j.blind(l),b=j.banks;
  this.need=l&&b&&!b.lorry?approach(p,{x:l.x,y:l.y,z:l.z,yaw:l.yaw},b.mark,b.mark.h):null;const there=!!b&&Math.hypot(j.mate.x-b.at.x,j.mate.z-b.at.z)<.35;this.sign=b?.lorry?this.wave():this.need?.near&&there?nextSign(this.need,this.sign):null;
  this.back.drive(dt,p.speed,tall&&(this.viewMode==='chase'||this.viewMode==='cab'),this.assistOn?0:steer,!!this.need&&Math.abs(this.need.turn)<1.2&&this.need.left<BANKSMAN.from);
  const near=!!this.need?.near&&Math.abs(this.need.turn)<1.2,ahead=tall&&!this.back.on&&p.speed>-.05;if(!l||this.back.on){this.lean.rest();this.lastBit=0;}
  else if(tall){const gaps=()=>sideGaps(p,m.cargo,AHEAD,j.nearby());if(!this.assistOn)this.lean.offer(near?2:1,gaps());else if(!near)this.lastBit=0;else{if(!this.lastBit)this.lean.offer(1,gaps());const was=this.lastBit;this.lastBit+=dt;if(checkBoth(was,1)!==checkBoth(this.lastBit,1))this.lean.side=-this.lean.side as 1|-1;}}
  this.fork.leanDriver(ahead&&(!this.assistOn||near)?this.lean.to:0);
 }
 /** On foot, the way to what is wanted next. */
 private readonly leading=new EndPointer();
 // ---- What the player is told ------------------------------------------------
 private goal():{x:number;z:number;y:number;text:string}|null{
  const j=this.job,s=j.s,t=this.task,l=s.stillages[t.k];
  if(s.aboard){if((t.do==='fetch'||t.do==='out')&&l)return {x:l.x,z:l.z,y:2.7,text:t.do==='fetch'?'Full one':'Next for the lorry'};
   if(t.do==='row'&&j.dock>=0)return {x:slotX(j.dock),z:ROW_Z,y:1.2,text:'Its row'};if(t.do==='load'&&j.lorryHere){const n=j.freeBed();return n>=0?{x:bedSlot(n).x,z:LORRY.z,y:2.6,text:'Lorry'}:{x:LORRY.x,z:LORRY.z,y:2.6,text:'Lorry'};}if(t.do==='spot'){const n=j.freeSpot();return n>=0?{x:spotX(n),z:SPOT_Z,y:1,text:'Set it here'}:null;}return null;}
  if(j.mode==='carry'){const q=s.stillages[j.my.to],o=stackSpot(q.kind,j.my.index);return {x:q.x,z:q.z+o.z,y:o.y+.9,text:'Goes here'};}if(j.mode!=='walk')return null;
  if(t.do==='hand'||j.left>0&&t.do==='wait'){const i=this.next();if(i>=0){const c=standSpot(PIECES[i]);return {x:c.x,z:c.z,y:c.y+(PIECES[i].kind==='seats'?1.5:.7),text:PIECES[i].kind==='seats'?'Seats':PIECES[i].kind==='decks'?'Deck':'Frame'};}return null;}
  const p=j.motion.pose;return t.do==='none'?null:{x:p.x,z:p.z,y:2.8,text:'Forklift'};
 }
 /** The piece the player would be best off with next. */
 private next(){const j=this.job,near=j.nearPiece();if(near>=0)return near;return j.choose(j.my,j.me)?.piece??-1;}
 private guide(){
  const j=this.job,s=j.s,t=this.task,m=j.mode;
  if(m==='lift')return j.my.job==='fetch'?'Up to it, one each side.':'You and your mate have it. Draw it straight out.';if(m==='set')return 'Down together.';if(m==='strap')return 'That’s a full one. Strap it.';
  if(m==='carry'){const l=s.stillages[j.my.to];return 'Walk it down to the '+STACK[l.kind]+' stillage. Right over the outline, then set it down.';}
  if(m==='walk'&&j.onTheirWay)return 'You’re stood where that’s got to go. Step aside.';
  const block=t.do==='wait'?j.inTheWay:'';if(m==='drive'&&block&&j.nosedIn)return 'One of ours is after that one. Straight back out, they’ll let you by.';if(m==='walk'&&block)return block==='foot'?'Forklift wants to get by. Step out of its way.':'Your forklift’s in their way. Get in and move it.';if(m==='drive'&&block&&!j.held)return 'You’re in their way. Pull over by the stand.';
  if(m==='walk')return t.do==='hand'?j.nearPiece()>=0?'Your mate has the other end. Lift.':this.next()<0?'Let the others get by with theirs.':'Walk up to the front of the stand.':t.do==='wait'?j.left>0?'Keep it coming down.':'Give the others a minute.':'A full one’s ready to go. Get in the forklift.';
  if(j.issue)return j.issue;if(j.motion.bump&&Math.abs(this.input.throttle)>.1)return 'Too tight. Back off '+j.motion.bump+'.';const back=this.back.on;
  if(t.do==='fetch')return 'Forks low, right home in the full one, and lift.';if(t.do==='out')return j.lorryHere?'Forks low, right home, and lift. That one’s for the lorry.':'Lorry’s changing over. Get the next one ready.';
  if(t.do==='row')return this.sign&&this.need?this.need.lost?'Too wide. Back off and come again.':this.need.on?'Bang on. Lower it.':'Watch your mate.':j.blind(j.held)?back?'Tail first down the lane. Swing round and nose in for the last bit.':'You can’t see past that. Go in reverse, or lean out and take it steady.':'Drop it in its own row. Keep the lanes clear.';
  if(t.do==='load')return j.lorryHere?j.motion.pose.fork<1.2?'Square up to the lorry, then forks up over the bed.':'Nice and slow over the bed, then lower.':'Hold back. Lorry’s changing over.';
  if(t.do==='spot')return 'That one’s empty. Put it back in front of the stand.';
  return t.do==='hand'?'Nothing to run out yet. Pull over, get down and give them a hand.':'Pull over out of the lanes. Next one’s nearly full.';
 }
 private readout(){
  const j=this.job,s=j.s,out:string[]=[],left=GUESS.due-s.time;if(s.aboard)out.push(...driveGauge(j.motion.pose,j.motion.trimmed,false).match(/<span>.*?<\/span>/g)!.map(t=>t.replace(/<\/?span>/g,'')));
  out.push('STAND '+j.left+(s.aboard?'':' LEFT'),'OUT '+j.out+'/'+STILLAGES.length,(left>0?s.aboard?'':'DUE ':'LATE ')+clock(Math.abs(left)));return out.map(t=>'<span>'+t+'</span>').join(' ');
 }
 private hud(){
  const d=this.root.dataset,q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!,j=this.job,s=j.s;d.phase=s.phase;d.driving=String(this.active);d.assist=String(this.assistOn);d.mode=j.mode;d.view=this.viewMode;d.sound=this.soundOpen?'open':'';d.late=String(j.late);
  q('.pt-drive').hidden=!this.active;q('.pt-head [data-pt=view]').hidden=!this.active;q('.pt-mid [data-pt=creep]').setAttribute('aria-pressed',String(this.controls.creep));this.turn.draw(this.root);q('.pt-sound').hidden=!this.soundOpen;q('.pt-head [data-pt=sound]').setAttribute('aria-expanded',String(this.soundOpen));
  const card=q('.sl-card'),show=s.phase==='brief'||s.phase==='result'&&this.card;card.hidden=!show;q('.pt-step').hidden=!this.active;d.card=show?s.phase:'';if(!show)return;
  if(s.phase==='result'){const r=score(s);setHtml(card,'<p class="sl-stars" role="img" aria-label="'+r.stars+' of 3 stars">'+STARS(r.stars)+'</p><h3>'+r.total+' points</h3><p class="co-tip">'+(r.late?'Stage crew held '+r.late+' s. Tip £'+r.tip:'End clear in '+clock(s.time)+'. Tip £'+r.tip)+'</p><ul>'+(r.lines.length?r.lines.map(l=>'<li><span>'+l.text+'</span><b'+(l.points>0?' class="good"':'')+'>'+(l.points>0?'+':'')+l.points+'</b></li>').join(''):'<li><span>Nobody left standing, and not a scratch on anything.</span></li>')+'</ul><div><button type="button" class="main" data-sl="leave">Stadium</button><button type="button" data-sl="again">Do it again</button></div>');}
  else setHtml(card,'<h3>The end with no crane</h3><p>This stand comes down by hand. Take the rows apart with your mate, stack them on the stillages, then run them to their rows and out to the lorry. Mind the other forklifts. Stage crew are here in '+clock(GUESS.due)+'.</p><p class="co-tip">Best: '+STARS(s.stars)+'</p><div><button type="button" class="main" data-sl="start">Start</button></div>');
 }
 // ---- Picture ----------------------------------------------------------------
 private resize(){if(this.dead)return;const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(this.quality.ratio);this.renderer.setSize(w,h,false);}
 /** On foot the camera looks at the stand the whole time, so the stick always means the same. Only a long walk back to the machine turns it. */
 private aim():number{const j=this.job,me=j.me,g=j.mode==='walk'?this.goal():null;if(g?.text!=='Forklift')return 0;const d=Math.hypot(g.x-me.x,g.z-me.z);return d>3?Math.atan2(g.x-me.x,g.z-me.z):clamp(wrapAngle(this.yaw),-Math.PI,Math.PI);}
 private shot(dt:number):Shot{
  const tall=this.camera.aspect<.8,look=this.controls.look,j=this.job,s=j.s,me=j.me;
  if(s.phase==='brief'){const a=this.reduced?.3:Math.sin(this.time*.1)*1.2;return tall?{eye:V(-9+a,6.4,-12.5),target:V(1.6,-2.2,2),fov:60}:{eye:V(-8.5+a,4.6,-11.5),target:V(-4.6,.1,0),fov:52};}
  if(s.phase==='result'&&this.finish)return this.finish.shot(tall);
  if(s.phase==='result'){const a=this.reduced?0:Math.sin(this.showing*.2)*1.2;return tall?{eye:V(-10+a,5.6,-9),target:V(3,-2.6,2),fov:62}:{eye:V(-12+a,4.2,-9),target:V(5,-.4,0),fov:52};}
  if(s.aboard){
   this.carryView+=((j.motion.carrying?1:0)-this.carryView)*Math.min(1,dt*3);const p=j.motion.pose,cab=this.viewMode==='cab',turns=cab||this.viewMode==='chase',turn=turns?this.back.turn:0,blind=j.blind(j.held);
   if(cab&&blind&&!this.back.on&&!this.assistOn)look.yaw=this.lean.drag(look.yaw)?0:this.lean.hold(look.yaw);
   const c=this.fork.view(this.viewMode,p,look,this.viewMode==='forks'||cab&&blind?this.carryView:0,tall?1.35:1,turn,{lean:this.lean.lean,half:j.motion.cargo.hx,glance:0});
   if(this.viewMode==='chase'){c.eye.y+=this.carryView*(tall?1.4:1.1)*(1-turn);if(tall)c.fov+=8;
    // On the way to the lorry bed it stands a little higher, to see over the load.
    if(p.fork>.8)c.eye.y+=Math.min(1,(p.fork-.8)*1.6);}return c;}
  const to=this.aim(),turn=wrapAngle(to-this.yaw);this.yaw=this.cut?to:wrapAngle(this.yaw+clamp(turn,-dt*1.8,dt*1.8)*Math.min(1,Math.abs(turn)*2+.05));const yaw=this.yaw,g=j.mode==='carry'?this.goal():null,p=j.my.job==='idle'||j.my.job==='fetch'?me:j.my.c,/* never so far towards the stillage that one of the two carrying goes out of a narrow picture */side=tall?.6:2.4,f=g?V(p.x+clamp((g.x-p.x)*.42,-side,side),1,lerp(p.z,g.z,.42)):V(p.x,1.05,p.z);
  if(this.viewMode==='top')return {eye:V(f.x-Math.sin(yaw)*1.6,(tall?13:9.5)*look.zoom,f.z-Math.cos(yaw)*1.6),target:V(f.x+Math.sin(yaw)*.8,0,f.z+Math.cos(yaw)*.8),fov:50};
  const apart=g?Math.hypot(p.x-g.x,p.z-g.z):0,d=((tall?6.4:5.4)+apart*.45)*look.zoom,h=yaw+Math.PI+look.yaw+.12,e=clamp((tall?.62:.5)+look.pitch,.08,1.35);return {eye:V(f.x+Math.sin(h)*d*Math.cos(e),f.y+Math.sin(e)*d+.3,f.z+Math.cos(h)*d*Math.cos(e)),target:V(f.x+Math.sin(yaw)*.6,tall?.35:.75,f.z+Math.cos(yaw)*.6),fov:tall?60:52};
 }
 private frame(dt:number){
  const j=this.job;this.back.look(dt,this.reduced);this.lean.look(j.motion.pose,j.motion.cargo.hx,j.nearby(),dt);this.lean.step(dt,this.reduced);
  const v=this.shot(dt),e=v.eye,cab=this.active&&this.job.s.aboard&&this.viewMode!=='chase';if(!this.controls.looking&&Math.max(this.wanted.eye.distanceTo(e),this.wanted.target.distanceTo(v.target))>NEW_SHOT)this.cut=true;this.wanted.eye.copy(e);this.wanted.target.copy(v.target);const k=this.cut||cab||this.reduced&&!this.active?1:1-Math.exp(-dt*(this.job.s.aboard?9:5));this.cut=false;this.eye.lerp(e,k);this.target.lerp(v.target,k);this.camera.position.copy(this.eye);this.camera.up.set(0,1,0);if(this.viewMode==='top'&&this.active){const y=this.job.s.aboard?this.job.motion.pose.heading:this.yaw;this.camera.up.set(Math.sin(y),.02,Math.cos(y)).normalize();}
  this.camera.lookAt(this.target);if(Math.abs(this.camera.fov-v.fov)>.02){this.camera.fov=lerp(this.camera.fov,v.fov,k);this.camera.updateProjectionMatrix();}
 }
 private hints(){
  const j=this.job,s=j.s,on=this.active,g=on?this.goal():null,t=this.task,m=this.frameMark,carry=on&&j.mode==='carry';this.arrow.visible=!!g&&!carry&&this.leading.errand?.key!=='aside';if(g&&this.arrow.visible){this.arrow.position.set(g.x,g.y+(this.reduced?0:.08*Math.sin(this.time*4)),g.z);this.arrow.rotation.y=this.time;}
  let ok=true,at:[number,number,number,number,number]|null=null;
  if(carry){const l=s.stillages[j.my.to],o=stackSpot(l.kind,j.my.index),e=j.miss!,deep={seats:.6,decks:1.04,frame:.34}[l.kind];ok=Math.hypot(e.x,e.z)<.17;at=[l.x,l.y+o.y+.02,l.z+o.z,2.1,deep];}
  else if(on&&s.aboard&&t.do==='row'&&j.dock>=0&&j.held){at=[slotX(j.dock),.014,ROW_Z,CARGO.hx*2+.12,CARGO.hz*2+.12];ok=!!this.need?.on;}
  else if(on&&s.aboard&&t.do==='load'&&j.lorryHere&&j.held){const n=j.freeBed();if(n>=0){const b=bedSlot(n),l=j.held;ok=Math.hypot(l.x-b.x,l.z-b.z)<.35;at=[b.x,b.y+.015,b.z,CARGO.hx*2+.1,CARGO.hz*2+.1];}}
  else if(on&&s.aboard&&t.do==='spot'){const n=j.freeSpot();if(n>=0)at=[spotX(n),.014,SPOT_Z,CARGO.hx*2+.12,CARGO.hz*2+.12];}
  m.visible=!!at;if(at){m.position.set(at[0],at[1],at[2]);m.scale.set(at[3],1,at[4]);this.paint.color.setHex(ok?0x5df08a:0xffce49);}
 }
 private update(raw:number){
  if(this.dead||document.hidden||!Number.isFinite(raw))return;if(raw>0){this.frames.push(raw);if(this.frames.length>120)this.frames.shift();}const j=this.job,total=clamp(raw,0,j.mode==='drive'&&!this.assistOn?PICTURE.machine:.3),gone=this.turn.run(total,d=>{this.step(d);return !this.dead;});if(this.dead)return;const s=j.s,done=s.phase==='result';
  this.skipper.shown=done&&!this.card;
  const p=j.motion.pose;this.fork.sync(p,total,undefined,this.input);this.cast.step(done?total:gone,j,this.time,this.sign,this.camera.position);if(done)this.ending(total);this.cast.dress(total,this.camera,this.view.clientHeight,done?total:gone);
  const words=(this.active&&s.aboard&&this.sign?signWord(this.sign):'')+(this.noteTime>0?this.note:this.guide());if(words!==this.words){this.words=words;this.root.querySelector('.pt-step')!.innerHTML=words;}if(this.soundOpen)placeSoundPanel(this.root);if(this.root.dataset.mode!==j.mode)this.hud();
  const r=this.active&&!this.assistOn?j.ready():null,key=r?r.verb+'|'+r.label:'',b=this.root.querySelector<HTMLElement>('.co-act')!;if(key!==this.actKey){this.actKey=key;b.hidden=!r;if(r){b.dataset.act=r.act;b.children[1].textContent=r.verb;b.children[2].textContent=r.label;}}
  if((this.publish-=total)<=0){this.publish=.05;this.tell();}
  this.hints();this.frame(total);this.venue.step(this.camera.position,done?{x:0,z:0}:s.aboard?{x:p.x+Math.sin(p.heading)*3,z:p.z+Math.cos(p.heading)*3}:{x:j.me.x,z:Math.min(j.me.z,FRONT-1)});
  const g=this.goal(),w=this.view.clientWidth,h=this.view.clientHeight,at=s.aboard?p:j.me,far=g?Math.hypot(g.x-at.x,g.z-at.z):0;const lead=this.leading.look(total,j,this.task.do,j.mode==='walk'?this.next():-1),e=this.leading.errand,foot=!s.aboard&&lead&&e;if(!this.active||!g||(foot?lead.left<(e.key==='cab'?.9:e.key==='aside'?.35:2.2)&&(lead.last||e.key==='cab'):far<(s.aboard?4.5:2.2)))this.way.hide();else if(foot)this.way.show({x:lead.x,z:lead.z,y:lead.last?e.y:.4},e.text+' · '+Math.max(1,Math.round(lead.left))+' m',this.camera,w,h,0,{me:j.mode==='carry'?j.my.c:j.me,thing:e,last:lead.last});else this.way.show(g,g.text+' · '+Math.round(far)+' m',this.camera,w,h);
  if(!this.way.root.hidden){const [x,y]=this.way.root.style.transform.match(/-?[\d.]+/g)!.map(Number),low=w<h?200:176,b=this.line,half=this.way.root.offsetWidth/2+4;let to=Math.max(low,y);/* Under the crew row, and never behind the line of figures. */if(b&&x+half>b.left&&x-half<b.right&&to+18>b.top&&to-18<b.bottom)to=b.top-18;this.way.root.style.marginTop=(to-y).toFixed(0)+'px';}
  this.quality.frame();this.renderer.render(this.scene,this.camera);this.root.dataset.rendered='true';
 }
 /** What the scene says about itself, for tests and for screen readers' tools. */
 private tell(){
  const d=this.root.dataset,j=this.job,s=j.s,f=(...n:number[])=>n.map(v=>v.toFixed(3)).join(','),p=j.motion.pose,g=this.goal();d.aboard=String(s.aboard);d.fork=f(p.x,p.z,p.heading,p.fork,p.speed);d.me=f(j.me.x,j.me.z,j.me.heading);d.load=f(j.my.c.x,j.my.c.z,0);d.path=j.mode==='carry'?j.my.path.map(q=>f(q.x,q.z)).join(' '):'';d.next=String(j.mode==='walk'?this.next():-1);d.yaw=(this.yaw+this.controls.look.yaw).toFixed(3);d.pairs=j.pairs.map(q=>q.job+':'+q.piece+':'+q.to+':'+q.index+'@'+f(q.c.x,q.c.z,q.y)+'@'+q.who.map(w=>f(w.x,w.z)).join('/')).join(' ');d.machines=j.machines.map(m=>m.job+':'+m.load+':'+m.target+':'+m.to+'@'+f(m.motion.pose.x,m.motion.pose.z,m.motion.pose.heading,m.motion.pose.fork)+'@'+Number(m.motion.carrying)).join(' ');d.loads=s.stillages.map(l=>(l.at==='forks'&&l!==j.held?'theirs':l.at)+':'+l.pieces.length+':'+Number(l.strapped)+Number(l.sorted)+'@'+f(l.x,l.y,l.z,l.yaw)).join(' ');
  d.left=String(j.left);d.out=String(j.out);d.mine=s.mine+'/'+s.clean;d.time=s.time.toFixed(1);d.short=s.short.toFixed(1);d.bumps=String(s.bumps);d.move=moveOf(j);d.task=this.task.do+this.task.k;d.dock=j.dock+','+j.freeBed();d.lead=!s.aboard&&this.leading.lead?f(this.leading.lead.x,this.leading.lead.z):'';d.goal=g?f(g.x,g.z):'';d.ready=j.ready()?.act??'';d.back=String(this.back.on);d.sense=String((this.viewMode==='chase'||this.viewMode==='cab')?this.back.sense:1);d.sign=this.sign??'';d.lorry=(j.lorryHere?'here':'away')+j.away.toFixed(2);d.moving=String(j.machines.filter(m=>m.job!=='away'&&Math.abs(m.motion.pose.speed)>.05).length);
  const n=this.frames.length;if(n>30){const o=[...this.frames].sort((a,b)=>a-b);d.fps=(n/this.frames.reduce((a,b)=>a+b,0)).toFixed(1);d.slow=(o[Math.floor(n*.95)]*1000).toFixed(1);}d.ending=this.finish?.turn.stage??'';d.calls=String(this.renderer.info.render.calls);d.tris=String(this.renderer.info.render.triangles);
  if(this.active){const r=this.readout();if(r!==this.gauge){this.gauge=r;const e=this.root.querySelector('.pt-gauge')!;e.innerHTML=r;const b=e.getBoundingClientRect(),v=this.view.getBoundingClientRect();this.line=b.width?{left:b.left-v.left,right:b.right-v.left,top:b.top-v.top,bottom:b.bottom-v.top}:null;}}
 }
 /** For measuring people in the real picture. */
 limbs(i:number){return this.cast.limbs(i);}
 destroy(){
  if(this.dead)return;this.dead=true;cancelAnimationFrame(this.raf);this.finish?.dispose();this.voice.destroy();this.abort.abort();this.observer.disconnect();this.cast.dispose();this.fork.dispose();this.audio.stopAllYard({fade:.15});this.audio.setMusicCue('menu');
  this.quality.end();this.lorry.dispose();this.venue.dispose();this.stock.dispose();this.arrow.geometry.dispose();(this.arrow.material as T.Material).dispose();for(const m of this.frameMark.children)(m as T.Mesh).geometry.dispose();this.paint.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}

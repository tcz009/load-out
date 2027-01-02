import {siteLit} from '../render/day-look/site-lit';
import {howToStepsHtml} from '../ui/how-to';
import {HOW_TO_FLOORING} from './how-to';
import {crosses} from '../plant/in-the-way';
import {photoButton} from '../ui/shift-photo';
import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {ChapterVoice} from '../game/chapter-voice';
import {DriveControls,NEW_SHOT,driveGauge,placeSoundPanel} from '../plant/drive-controls';
import {GlassControls,PIT_GLASS} from '../plant/glass-controls';
import {CREW_ROW,CrewTurn,crewPad} from '../plant/crew-turn';
import {wrapAngle,type ForkInput} from '../plant/forklift-motion';
import {ManualForklift,type ForkView} from '../plant/manual-forklift';
import {WayMarker,type Shot} from '../plant/platform-view';
import {JobQuality} from '../render/job-quality';
import type {FleetGlb} from '../render/fleet-glb';
import {Stock,V} from '../changeover/changeover-venue';
import {markCrew} from '../venues/creative-career';
import {MatAssist,moveOf,nextTask,type Task} from './mat-assist';
import {MatPointer} from './mat-way';
import {MatCast,WHO,type MatPeople} from './mat-cast';
import {loadCrewSkin} from '../render/crew-skin';
import {MatJob,SAVE_KEY,freshSave,readSave,score,type Cue,type JobInput,type MatSave} from './mat-job';
import {SkipEnding} from '../ui/skip-ending';
import {FirstVehicle} from './first-vehicle';
import {crewLineAt} from '../game/crew-chat';
import {SafetyMan,clearSpot} from '../plant/safety-visit';
import {END,GUESS,HAND_HEIGHT,LOADS,MAT_CARGO,PITCH,SAFETY,TILES,TRUCK,rowOf,tileSpot} from './mat-plan';
import {MatVenue,loadMatArt,type Loaded,type MatArtId} from './mat-venue';
import '../barrier/barrier-shift.css';
import '../barrier/pit-team-shift.css';
import '../scissor/lamp-focus-shift.css';
import '../changeover/changeover-shift.css';
import './mat-shift.css';
import {setHtml} from '../ui/steady-text';
/** Flooring Crew, by hand. Shift 1: a short matting road over soft grass. Drive
 * the pallets in, keep the crew fed, and jump down and lay with them. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u;
type View=ForkView;const VIEWS:View[]=['chase','cab','forks','top'],VIEW_NAME:Record<View,string>={chase:'From behind',cab:'In the cab',forks:'Along the forks',top:'From above'};
const STARS=(n:number)=>'★★★'.slice(0,n)+'☆☆☆'.slice(0,3-n),clock=(s:number)=>{const n=Math.max(0,Math.ceil(s));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
const SOUND:Partial<Record<Cue,readonly [string,number,number]>>={lift:['machine.forks_in',.6,1],set:['kit.pallet_1',.8,.9],home:['kit.pallet_2',.8,1],take:['kit.rubber_ramp',.35,1.3],put:['kit.rubber_ramp',.7,.9],clunk:['kit.rubber_ramp',1,.78],kick:['kit.rubber_ramp',.6,1.12],key:['kit.ratchet',.6,1.1],over:['kit.ratchet',.5,.75],lay:['kit.rubber_ramp',.4,.85],join:['kit.ratchet',.22,1.15],down:['machine.lift_stop',.35,1.3],up:['machine.lift_stop',.35,1.2],bump:['kit.pallet_2',.9,.8]};
export class MatShift{
 readonly root:HTMLElement;private job:MatJob;private assist:MatAssist|null=null;private turn=new CrewTurn();private get assistOn(){return this.turn.on;}
 private scene=new T.Scene();private camera=new T.PerspectiveCamera(50,1,.08,170);private renderer:T.WebGLRenderer;private view:HTMLElement;private stock:Stock<MatArtId>;private venue:MatVenue;private cast:MatCast;private quality:JobQuality;private truck:FleetGlb;
 private abort=new AbortController();private observer:ResizeObserver;private voice:ChapterVoice;private controls:DriveControls;private way:WayMarker;private viewMode:View='chase';private eye=V(4,3,-12);private target=V(0,1,-4);private wanted={eye:V(),target:V()};private cut=true;private yaw=0;private carryView=0;private holdView=0;
 private note='';private noteTime=0;private words='';private gauge='';private time=0;private keepIn=1;private publish=0;private soundOpen=false;private dead=false;private reduced:boolean;private holding=false;private tapHold=0;private showing=0;private first!:FirstVehicle;private safety!:SafetyMan;private still=0;private bumps=0;private fault='';private onSam=false;private readonly skipper:SkipEnding;private card=false;private actKey='';private input:ForkInput={throttle:0,steer:0,lift:0};private task:Task={do:'none',k:-1};private taskIn=0;private frameMark:T.Group;private arrow:T.Mesh;private paint:T.MeshBasicMaterial;
 private constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,loaded:Loaded,people:MatPeople,private fork:ManualForklift,private old:(()=>void)|null){
  let text:string|null=null;try{text=localStorage.getItem(SAVE_KEY);}catch{/* private browsing */}this.job=new MatJob(readSave(text));
  this.reduced=host.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
  this.root=document.createElement('section');this.root.className='bc-shift pit-team lamp-focus mat-run';this.root.dataset.job='flooring-crew';
  this.root.innerHTML='<div class="pt-view"></div><header class="pt-head"><button type="button" data-pt="exit" aria-label="Back to Jobs">‹ Back</button><div><small>BUILD WEEK · FLOORING CREW</small><h2>Flooring Crew</h2></div><button type="button" data-pt="sound" aria-label="Sound levels" aria-expanded="false">♪</button><button type="button" data-pt="view">VIEW</button></header>'
   +'<div class="pt-sound" role="group" aria-label="Sound levels" hidden>'+([['musicVolume','Music'],['ambienceVolume','Site'],['sfxVolume','Kit'],['voiceVolume','Jim']] as const).map(([k,t])=>{const v=Math.round(audio.getSettings()[k]*100);return '<label><span>'+t+'</span><input type="range" min="0" max="100" step="1" value="'+v+'" data-setting="'+k+'" aria-label="'+t+' volume"/><output data-output="'+k+'">'+v+'%</output></label>';}).join('')+'</div>'
   +'<div class="pt-top"><p class="pt-step" aria-live="polite"></p>'+CREW_ROW+'<p class="pt-stock"></p><p class="pt-voice" aria-live="polite" hidden></p></div>'+crewPad()+'<div class="sl-card" hidden></div>';
  const q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!;this.view=q('.pt-view');this.way=new WayMarker(this.root);this.voice=new ChapterVoice(audio,q('.pt-voice'));this.skipper=new SkipEnding(this.root,()=>this.enough());
  q('.pt-stick').setAttribute('aria-label','Drive and steer, or walk. Drag from where you touch. Keyboard W A S D');
  const act=document.createElement('button');act.type='button';act.className='co-act';act.dataset.pt='act';act.hidden=true;act.innerHTML='<i aria-hidden="true"></i><b></b><small></small>';q('.pt-levers').append(act);
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'outdoors');this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.25;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.domElement.setAttribute('aria-label','3D yard at the edge of a grass field, a flatbed truck with pallets of mats, and a matting road being laid');this.view.append(this.renderer.domElement);
  this.stock=new Stock(loaded.art);this.truck=loaded.truck;this.venue=new MatVenue(this.scene,this.stock,loaded.truck);this.cast=new MatCast(this.scene,this.stock,this.venue,audio,people);this.scene.add(fork.root);this.first=new FirstVehicle(loaded.first,this.scene,audio,this.voice,this.reduced,loaded.colin);
  this.safety=new SafetyMan(this.scene,audio,SAFETY.gate,tidy=>{const said=!!this.voice.react([crewLineAt('flooring-crew',tidy?'safety-nod':'safety-word')],{ending:true});if(said&&!tidy)this.say(this.fault,5);return said;},()=>void this.renderer.compileAsync(this.scene,this.camera).then(()=>{if(!this.dead)this.safety.warm(()=>this.renderer.render(this.scene,this.camera));}));
  // The outline a mat or a pallet goes into: four thin bars, stretched to fit.
  this.paint=new T.MeshBasicMaterial({color:0x5df08a,transparent:true,opacity:.92,depthWrite:false,toneMapped:false});this.frameMark=new T.Group();for(const [w,d,x,z] of [[1,.05,0,-.475],[1,.05,0,.475],[.05,1,-.475,0],[.05,1,.475,0]]){const m=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2),this.paint);m.position.set(x,0,z);m.renderOrder=6;this.frameMark.add(m);}
  this.arrow=new T.Mesh(new T.ConeGeometry(.16,.3,4).rotateX(Math.PI),new T.MeshBasicMaterial({color:0xffce49,transparent:true,opacity:.95,depthWrite:false,toneMapped:false}));this.arrow.renderOrder=6;this.scene.add(this.frameMark,this.arrow);
  host.append(this.root);const signal=this.abort.signal;this.quality=new JobQuality('flooring-crew',this.renderer,this.scene,1.5,()=>this.resize());
  new GlassControls(this.root,PIT_GLASS,signal);this.controls=new DriveControls(this.root,this.view,this.renderer.domElement,signal,{driving:()=>this.active,manual:()=>this.manual(),press:(k,v,byKey)=>this.press(k,v,byKey),escape:()=>this.press(this.soundOpen?'sound':'exit',''),leaving:()=>{this.holding=false;this.keep();this.fork.stop(false);}});
  // The button works the moment it is touched, and knows how long it is held.
  act.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();try{act.setPointerCapture(e.pointerId);}catch{/* optional */}act.classList.add('on');this.act(true);},{signal});for(const k of ['pointerup','pointercancel','lostpointercapture'] as const)act.addEventListener(k,()=>{act.classList.remove('on');this.holding=false;},{signal});
  window.addEventListener('keydown',e=>{if(e.key!==' '||!this.active||e.metaKey||e.ctrlKey||e.altKey||(e.target as HTMLElement).tagName==='INPUT'||(e.target as HTMLElement).closest?.('button:not(.co-act)'))return;e.preventDefault();if(!e.repeat)this.act(true);},{signal});window.addEventListener('keyup',e=>{if(e.key===' ')this.holding=false;},{signal});window.addEventListener('blur',()=>{this.holding=false;},{signal});
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-sl]');if(b&&!b.disabled)this.choose(b.dataset.sl!);},{signal});
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);
  audio.setMusicCue('loading');audio.setAmbience('venue.festival',{fade:.6});void audio.preloadYard(['kit.pallet','kit.rubber_ramp','kit.ratchet','machine.forks_in','machine.forks_out','machine.lift_stop','machine.van_horn']);
  this.resize();this.restore();this.first.warm(()=>this.cast.warm(()=>{this.renderer.compile(this.scene,this.camera);this.renderer.render(this.scene,this.camera);}));
 }
 /** `old` opens the first Flooring Crew job, kept until this one is accepted. */
 static async create(host:HTMLElement,audio:AudioEngine,exit:()=>void,old:(()=>void)|null=null){const [loaded,fork,me,...crew]=await Promise.all([loadMatArt(),/* the player, who gets down later */ManualForklift.create(audio,MAT_CARGO.tineAt,undefined,'rigger'),loadCrewSkin(WHO.me),...WHO.crew.map(loadCrewSkin)]);return new MatShift(host,audio,exit,loaded,{me,crew},fork,old);}
 private get active(){return this.job.s.phase==='work'&&!this.dead;}
 /** On to the points, whoever has or has not turned up. */
 private enough(){if(this.card)return;const t=this.first.turn;if(t.stage!=='waiting'&&!this.first.done)t.skip();this.card=true;this.cut=true;this.hud();}
 private keep(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(this.job.save()));}catch{/* storage full or private: play on */}}
 private manual(){if(this.assistOn){this.turn.off();this.assist=null;this.job.me.stop();this.say('You have it.',1.6);this.hud();}}
 private say(t:string,s=3.6){if(!t)return;this.note=t;this.noteTime=s;}
 private restore(){this.leading.reset();this.assist=null;this.turn.off();this.controls.clear();this.controls.resetLook();this.cut=true;this.actKey='';this.holding=false;this.note='';this.showing=0;this.first.reset();this.safety.reset();this.job.guest=null;this.bumps=this.job.s.bumps;this.taskIn=0;this.card=this.job.s.phase==='result';this.yaw=this.aim();this.carryView=this.job.held?1:0;this.sit();this.hud();}
 /** In the seat with the engine running, or not. */
 private sit(){const on=this.active&&this.job.s.aboard;this.fork.seat(on||this.job.s.phase==='brief');if(on)this.fork.start();else this.fork.stop();}
 private begin(s:MatSave){this.job=new MatJob(s);this.keep();this.restore();}
 private choose(k:string){
  this.audio.play('click');const s=this.job.s;
  if(k==='start'){this.begin({...freshSave({stars:s.stars,tip:s.tip}),phase:'work'});this.audio.setMusicCue('timed');this.voice.enter('shift-1','gaffer.flooring.road_start');this.root.focus({preventScroll:true});return;}
  if(k==='again'){this.voice.reset();this.audio.setMusicCue('loading');this.begin(freshSave({stars:s.stars,tip:s.tip}));return;}
  if(k==='old'&&this.old){this.keep();this.old();return;}if(k==='leave')this.press('exit','');
 }
 /** The one button. `down`: a finger or a key is on it, and stays on it. */
 private act(down:boolean){if(!this.active)return;this.manual();this.holding=down;if(!down)this.tapHold=.62;this.job.press();this.hear();this.keep();this.hud();}
 private press(k:string,_v:string,byKey=false){
  if(k==='exit'){this.keep();this.exit();return;}if(k==='sound'){this.soundOpen=!this.soundOpen;this.hud();return;}if(!this.active)return;
  if(k==='view'){if(this.job.s.aboard)this.viewMode=VIEWS[(VIEWS.indexOf(this.viewMode)+1)%VIEWS.length];else this.viewMode=this.viewMode==='top'?'chase':'top';this.say(VIEW_NAME[this.viewMode],1.3);this.cut=true;this.controls.resetLook();}
  if(k==='creep')this.controls.creep=!this.controls.creep;if(k==='horn'&&this.job.s.aboard)this.fork.horn();if(k==='act'&&byKey)this.act(false);
  if(this.turn.press(k)){this.assist=null;this.holding=false;this.job.me.stop();this.controls.clear();}this.hud();
 }
 /** Sounds and words for whatever has just happened. */
 private hear(){
  for(const e of this.job.events){const n=SOUND[e.cue];if(n)void this.audio.playYard(n[0],{volume:n[1],rate:n[2]});if(e.cue==='no'||e.cue==='soft')this.audio.play('invalid');if(e.say)this.say(e.say,3.4);
   if(e.cue==='down'||e.cue==='up'){this.cut=true;this.yaw=this.aim();this.controls.clear();if(this.viewMode!=='top')this.viewMode='chase';this.sit();}
   if(e.cue==='bump')this.voice.react(['mistake.bump']);if(e.cue==='late')this.voice.react(['gaffer.v3.shift.overtime']);
   if(e.cue==='done'){this.turn.off();this.assist=null;this.controls.clear();this.holding=false;this.cut=true;this.showing=0;this.card=false;this.fork.stop();markCrew('Flooring');this.audio.setMusicCue('menu');this.voice.enter('finale','gaffer.flooring.road_complete');this.keep();}
   if(['set','home','join','lift'].includes(e.cue))this.keep();if(e.cue!=='bump')this.hud();}
  this.job.events=[];
 }
 // ---- Play -----------------------------------------------------------------
 private step(dt:number){
  const j=this.job;this.time+=dt;this.noteTime=Math.max(0,this.noteTime-dt);if(!this.active){j.step(dt);return;}
  if(this.assistOn&&this.turn.over(moveOf(j))){this.assist=null;j.me.stop();this.hud();}
  let input:JobInput;const raw=this.controls.read();
  if(this.assistOn){this.assist??=new MatAssist();const a=this.assist.next(dt,j);input=a.input;if(a.lost){this.turn.off();this.assist=null;j.me.stop();this.say('The crew cannot find a clear way from here. Move a little and ask again.',5);this.hud();}else if(a.press)j.press();}
  else{const y=this.yaw+this.controls.look.yaw,c=Math.cos(y),n=Math.sin(y);this.tapHold=Math.max(0,this.tapHold-dt);input={drive:raw,want:{x:raw.throttle*n-raw.steer*c,z:raw.throttle*c+raw.steer*n},hold:this.holding||this.tapHold>0};}
  this.input=input.drive??{throttle:0,steer:0,lift:0};j.step(dt,input);if(j.s.aboard)this.fork.sound(dt,j.motion.pose,this.input);this.hear();if((this.taskIn-=dt)<=0){this.taskIn=.25;this.task=nextTask(j);}
  if((this.keepIn-=dt)<=0){this.keepIn=1;this.keep();}
 }
 /** On foot, the way to what is wanted next. */
 private readonly leading=new MatPointer();
 // ---- What the player is told ------------------------------------------------
 private goal():{x:number;z:number;y:number;text:string}|null{
  const j=this.job,s=j.s,t=this.task,l=s.loads[t.k];
  if(s.aboard){if(t.do==='fetch'||t.do==='empty')return {x:l.x,z:l.z,y:l.y+1.5,text:t.do==='fetch'?'Full pallet':'Empty'};const b=t.do==='home'?j.bases.find(b=>b.at==='down'):null;if(b)return {x:b.x,z:b.z,y:b.y+1,text:'Stack it here'};if(t.do==='home')return {x:TRUCK.x-1,z:TRUCK.z,y:2.4,text:'Truck'};if(t.do==='bring')return t.spot?{...t.spot,y:1,text:'Set it here'}:{x:-PITCH,z:-1.2,y:1,text:'The edge'};return null;}
  if(j.mode==='carry')return j.hands<TILES?{...tileSpot(j.hands),y:.9,text:'Goes here'}:null;if(j.mode!=='walk')return null;
  if(t.do!=='hand'){const p=j.motion.pose;return {x:p.x,z:p.z,y:2.6,text:'Forklift'};}
  const on=this.leading.errand,o=s.loads[on?.key.startsWith('load-')?Number(on.key.slice(5)):-1]??s.loads.filter(l=>j.usable(l)).sort((a,b)=>Math.hypot(a.x-j.me.x,a.z-j.me.z)-Math.hypot(b.x-j.me.x,b.z-j.me.z))[0];return o?{x:o.x,z:o.z,y:1.7,text:'Mats'}:null;
 }
 private guide(){
  const j=this.job,s=j.s,t=this.task,m=j.mode;
  if(m==='kick')return 'Kick it home till it’s flush.';if(m==='join')return 'Hold to turn the key. Let go on the green.';if(m==='carry')return j.hands<TILES?'Walk it to the outline. Square on, and it drops straight in.':'Hold on. That one goes in after the next mat.';
  if(m==='walk')return t.do==='hand'?'Take a mat off the pallet and lay it.':t.do==='empty'?'Lay a few more, or go and get that empty.':t.do==='bring'||t.do==='home'?'Back in the cab.':'Lay a few more, or fetch the next pallet.';
  if(t.do==='fetch')return j.issue||'Forks up to the truck bed, drive right in, and lift.';if(t.do==='empty')return j.issue||'Forks low and right under the empty. Take it away.';if(t.do==='home'&&j.bases.some(b=>b.at==='down'))return j.issue||'Stack it on the other empty and take both, or run it back.';if(t.do==='home')return j.issue||(j.held&&j.above(j.held)?'Both back on the truck. Lift them over the bed first.':'Empty back on the truck. Lift it over the bed first.');
  if(t.do==='bring'){if(j.issue)return j.issue;if(t.spot)return 'That’s enough floor. Line up with the outline and lower it.';if(j.inTheWay)return 'Back up a touch. You’re over where they’re laying.';
   if(j.laid)return j.steady>.5?'Hold it there. They’re taking them off the forks.':'Wait for them to lay a bit more, then set it down.';const p=j.motion.pose;return j.steady>.5?'Hold it there. They’re taking them off the forks.':p.z>-7&&Math.cos(p.heading)>.7&&p.z>-5.4?j.reachable?'Stop there and hold it still.':'Forks down low, so the crew can reach the top mat.':'Take it to the edge of the grass.';}
  return t.do==='hand'?'Crew are stocked up. Stop, get down and lay some.':s.phase==='work'?'Nearly there.':'';
 }
 private readout(){
  const j=this.job,s=j.s,out:string[]=[],left=GUESS.due-s.time;if(s.aboard){const p=j.motion.pose,h=j.held;out.push(...driveGauge(p,j.motion.trimmed,false,this.controls.creep).match(/<span>.*?<\/span>/g)!.map(t=>t.replace(/<\/?span>/g,'')));if(h&&this.task.do==='bring'&&!this.task.spot&&p.z>-7)out[1]='<em data-ok="'+(p.fork>=HAND_HEIGHT.low&&p.fork<=HAND_HEIGHT.high)+'">'+out[1]+'</em>';}
  out.push('MATS '+j.laid+'/'+TILES,left>0?'DUE '+clock(left):'LATE '+clock(-left));return out.map(t=>'<span>'+t+'</span>').join(' ');
 }
 private hud(){
  const d=this.root.dataset,q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!,j=this.job,s=j.s;d.phase=s.phase;d.driving=String(this.active);d.assist=String(this.assistOn);d.mode=j.mode;d.view=this.viewMode;d.sound=this.soundOpen?'open':'';d.late=String(j.late);
  q('.pt-drive').hidden=!this.active;q('.pt-head [data-pt=view]').hidden=!this.active;q('.pt-mid [data-pt=creep]').setAttribute('aria-pressed',String(this.controls.creep));this.turn.draw(this.root);q('.pt-sound').hidden=!this.soundOpen;q('.pt-head [data-pt=sound]').setAttribute('aria-expanded',String(this.soundOpen));
  const card=q('.sl-card'),show=s.phase==='brief'||s.phase==='result'&&this.card;card.hidden=!show;q('.pt-step').hidden=!this.active;d.card=show?s.phase:'';if(!show)return;
  if(s.phase==='result'){const r=score(s);setHtml(card,'<p class="sl-stars" role="img" aria-label="'+r.stars+' of 3 stars">'+STARS(r.stars)+'</p><h3>'+r.total+' points</h3><p class="co-tip">'+(r.late?'First vehicle held '+r.late+' s. Tip £'+r.tip:'Road down in '+clock(s.time)+'. Tip £'+r.tip)+'</p><ul>'+(r.lines.length?r.lines.map(l=>'<li><span>'+l.text+'</span><b'+(l.points>0?' class="good"':'')+'>'+(l.points>0?'+':'')+l.points+'</b></li>').join(''):'<li><span>Crew never stopped, and not a scratch on anything.</span></li>')+'</ul><div><button type="button" class="main" data-sl="again">Do it again</button>'+photoButton('Flooring Crew')+'<button type="button" data-sl="leave">Jobs</button></div>');}
  else setHtml(card,'<h3>A road over the grass</h3>'+(this.old?'<button type="button" class="cr-old" data-sl="old">First version</button>':'')+howToStepsHtml(HOW_TO_FLOORING)+'<p>'+TILES+' mats on '+LOADS+' pallets. First vehicle is due in '+clock(GUESS.due)+'.</p><p class="co-tip">Best: '+STARS(s.stars)+'</p><div><button type="button" class="main" data-sl="start">Start</button></div>');
 }
 // ---- Picture ----------------------------------------------------------------
 private resize(){if(this.dead)return;const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(this.quality.ratio);this.renderer.setSize(w,h,false);}
 /** The way the camera should be facing on foot. It comes round slowly, so the stick never swaps over in the hand. */
 private aim():number{const j=this.job,me=j.me;if(j.put)return Math.round(me.heading/(Math.PI/2))*Math.PI/2;const g=this.goal(),d=g?Math.hypot(g.x-me.x,g.z-me.z):0;if(!g||d<1.2)return clamp(wrapAngle(this.yaw),-.5,.5);
  // To and fro between the pallet and the gaps it always looks up the road, so the stick means the same thing all the time. Only a long walk back to the machine turns it round.
  const to=Math.atan2(g.x-me.x,g.z-me.z);return g.text==='Forklift'&&d>4?to:clamp(Math.cos(to)>0?to:0,-.5,.5);}
 private over=0;
 private shot(dt:number):Shot{
  this.onSam=false;  const tall=this.camera.aspect<.8,look=this.controls.look,j=this.job,s=j.s,me=j.me;
  if(s.phase==='brief'){const a=this.reduced?.3:Math.sin(this.time*.12)*.6;return tall?{eye:V(-4.6+a,4.6,-14.5),target:V(2.6,-1.4,-4.5),fov:60}:{eye:V(-5+a,3.7,-13.5),target:V(4,.1,-5),fov:48};}
  if(s.phase==='result'){const face=this.first.shot(tall);if(face)return face;const a=this.reduced?0:Math.sin(this.showing*.2)*.5;return tall?{eye:V(-5.6+a,3.6,END+3.2),target:V(.6,-1.2,END-8.1),fov:62}:{eye:V(-6+a,2.7,END+2.3),target:V(1,.2,END-7.7),fov:50};}
  // Only when it takes nothing out of the player's hands.
  if(this.viewMode==='chase'&&(this.assistOn||this.still>2)){const sam=this.safety.shot(tall);if(sam){this.onSam=true;return sam;}}
  if(s.aboard){this.carryView+=((j.motion.carrying?1:0)-this.carryView)*Math.min(1,dt*3);const p=j.motion.pose,c=this.fork.view(this.viewMode,p,look,this.viewMode==='forks'?this.carryView:0,tall?1.35:1);if(this.viewMode==='chase'){
    // While the crew take mats off the forks it comes round to the side, to see them at it.
    this.holdView=clamp(this.holdView+(j.steady>.4&&this.task.do==='bring'&&!this.task.spot?dt:-dt)*(this.cut?99:1.3),0,1);const u=this.holdView*this.holdView*(3-2*this.holdView),f=V(Math.sin(p.heading),0,Math.cos(p.heading)),n=V(f.z,0,-f.x).multiplyScalar(p.x<0?1:-1),mid=V(p.x,0,p.z).addScaledVector(f,3.4).addScaledVector(n,tall?.6:0),off=V().addScaledVector(n,tall?2.8:3.9).addScaledVector(f,tall?-5.6:-4.8).multiplyScalar(look.zoom).applyAxisAngle(V(0,1,0),look.yaw);
    c.eye.lerp(mid.clone().add(off).setY((tall?4.6:3.4)*look.zoom+look.pitch*4),u);c.target.lerp(mid.setY(tall?-.1:.4),u);if(tall)c.fov+=6;}
   return c;}
  const to=this.aim(),turn=wrapAngle(to-this.yaw);this.yaw=this.cut?to:wrapAngle(this.yaw+clamp(turn,-dt*2.2,dt*2.2)*Math.min(1,Math.abs(turn)*2+.05));const yaw=this.yaw,close=!!j.put,f=close?V(tileSpot(j.put!.tile).x,.3,tileSpot(j.put!.tile).z):V(me.x,1.05,me.z);
  if(this.viewMode==='top'){const k=close?0:1.6;return {eye:V(f.x+Math.sin(yaw)*(k-1.6),(close?5.4:tall?11.5:9)*look.zoom,f.z+Math.cos(yaw)*(k-1.6)),target:V(f.x+Math.sin(yaw)*k,0,f.z+Math.cos(yaw)*k),fov:50};}
  const d=(close?tall?3.5:3:tall?5.9:5)*look.zoom,h=yaw+Math.PI+look.yaw+(close?.55:.14),on=close?0:1.3,usual=close?.75:tall?.74:.66,back=d*Math.cos(usual),from={x:f.x+Math.sin(h)*back,z:f.z+Math.cos(h)*back};
  // Their own machine stood between the camera and them would fill the picture and hide the pallet: then it goes up and looks down over it.
  const hid=j.body().some(b=>b.id==='the forklift'&&crosses(from,f,{...b,hx:b.hx+(tall?.6:1.1),hz:b.hz+.6}))?1:0;this.over+=(hid-this.over)*(this.cut||this.reduced?1:Math.min(1,dt*2.6));const e=clamp(lerp(usual,1.16,this.over)+look.pitch,.05,1.35);return {eye:V(f.x+Math.sin(h)*d*Math.cos(e),f.y+Math.sin(e)*d+.3,f.z+Math.cos(h)*d*Math.cos(e)),target:V(f.x+Math.sin(yaw)*on,close?.25:.6,f.z+Math.cos(yaw)*on),fov:tall?60:52};
 }
 private frame(dt:number){
  const v=this.shot(dt),e=v.eye,cab=this.active&&this.job.s.aboard&&this.viewMode!=='chase';if(!this.controls.looking&&Math.max(this.wanted.eye.distanceTo(e),this.wanted.target.distanceTo(v.target))>NEW_SHOT)this.cut=true;this.wanted.eye.copy(e);this.wanted.target.copy(v.target);const k=this.cut||cab||this.reduced&&!this.active?1:1-Math.exp(-dt*(this.job.s.aboard?9:6));this.cut=false;this.eye.lerp(e,k);this.target.lerp(v.target,k);this.camera.position.copy(this.eye);this.camera.up.set(0,1,0);if(this.viewMode==='top'&&this.active){const y=this.job.s.aboard?this.job.motion.pose.heading:this.yaw;this.camera.up.set(Math.sin(y),.02,Math.cos(y)).normalize();}
  this.camera.lookAt(this.target);if(Math.abs(this.camera.fov-v.fov)>.02){this.camera.fov=lerp(this.camera.fov,v.fov,k);this.camera.updateProjectionMatrix();}
 }
 private hints(){
  const j=this.job,on=this.active,g=on?this.goal():null,t=this.task,m=this.frameMark;this.arrow.visible=!!g&&j.mode!=='carry'&&!(t.do==='bring'&&j.s.aboard);if(g&&this.arrow.visible){this.arrow.position.set(g.x,g.y+(this.reduced?0:.08*Math.sin(this.time*4)),g.z);this.arrow.rotation.y=this.time;}
  let spot:{x:number;z:number}|null=null,size=1.12,ok=true;if(on&&j.mode==='carry'&&j.hands<TILES){spot=tileSpot(j.hands);const e=j.miss;ok=!!e&&Math.hypot(e.x,e.z)<.17&&Math.abs(e.yaw)<.2;}else if(on&&j.mode==='kick')spot=tileSpot(j.put!.tile);else if(on&&j.s.aboard&&t.do==='bring'&&t.spot){spot=t.spot;size=1.34;}
  m.visible=!!spot;if(spot){m.position.set(spot.x,.012,spot.z);m.scale.set(size,1,size);this.paint.color.setHex(ok?0x5df08a:0xffce49);}
 }
 update(_dt:number,raw=_dt){
  if(this.dead||document.hidden||!Number.isFinite(raw))return;const total=clamp(raw,0,.3),j=this.job;this.turn.run(total,d=>{this.step(d);return !this.dead;});if(this.dead)return;const s=j.s,done=s.phase==='result';
  if(done){this.showing+=total;if(!this.card){/* Nothing comes up the road until everybody is off it. */if(this.first.turn.stage==='waiting'){if(j.roadClear){this.first.turn.start();void this.audio.playYard('machine.van_horn',{volume:.6});}else if(this.showing>7)this.enough();}if(this.first.done)this.enough();}}
  this.visitor(total);this.first.update(total,this.camera,this.view.clientHeight);this.skipper.shown=done&&!this.card;this.root.dataset.ending=this.first.turn.stage;
  const p=j.motion.pose;this.fork.sync(p,total,undefined,this.input);this.cast.step(total,j,this.camera,this.view.clientHeight*this.renderer.getPixelRatio());
  const words=this.noteTime>0?this.note:this.guide();if(words!==this.words){this.words=words;this.root.querySelector('.pt-step')!.textContent=words;}if(this.soundOpen)placeSoundPanel(this.root);if(this.root.dataset.mode!==j.mode)this.hud();
  const r=this.active&&!this.assistOn?j.ready():null,key=r?r.verb+'|'+r.label:'',b=this.root.querySelector<HTMLElement>('.co-act')!;if(key!==this.actKey){this.actKey=key;b.hidden=!r;if(r){b.dataset.act=r.act;b.children[1].textContent=r.verb;b.children[2].textContent=r.label;}}if(r?.act==='join')b.style.setProperty('--turn',j.put!.turn.toFixed(3));
  if((this.publish-=total)<=0){this.publish=.05;this.tell();}
  this.hints();this.frame(total);this.venue.step(this.camera.position,done?{x:0,z:5}:s.aboard?p:j.me);
  const g=this.goal(),w=this.view.clientWidth,h=this.view.clientHeight,at=s.aboard?p:j.me,far=g?Math.hypot(g.x-at.x,g.z-at.z):0;const lead=this.leading.look(total,j,this.task.do),e=this.leading.errand,foot=!s.aboard&&lead&&e;if(!this.active||!g||j.put||this.onSam||(foot?lead.last&&lead.left<1.5:far<(s.aboard?3.4:1.5)))this.way.hide();else if(foot)this.way.show({x:lead.x,z:lead.z,y:lead.last?e.y:.4},e.text+' · '+Math.max(1,Math.round(lead.left))+' m',this.camera,w,h,0,{me:j.me,thing:e,last:lead.last});else this.way.show(g,g.text+' · '+Math.round(far)+' m',this.camera,w,h);
  if(!this.way.root.hidden){const [x,y]=this.way.root.style.transform.match(/-?[\d.]+/g)!.map(Number),low=w<h?206:x<450?176:0;this.way.root.style.marginTop=Math.max(0,low-y).toFixed(0)+'px';}
  this.quality.frame();this.renderer.render(this.scene,this.camera);this.root.dataset.rendered='true';
 }
 /** Rule 63. Once a shift, as the second load goes over, so there is something to look at. */
 private visitor(dt:number){
  const j=this.job,v=this.safety.visit,p=j.motion.pose;
  if(v.stage==='waiting'&&this.active&&this.safety.ready&&j.laid>=SAFETY.from&&j.laid<=SAFETY.to){this.bumps=j.s.bumps;this.safety.start(clearSpot({x:SAFETY.x,z:(rowOf(j.laid)+SAFETY.ahead)*PITCH},j.around('guest')));}
  this.safety.update(dt,()=>{const high=j.motion.carrying&&p.fork>SAFETY.high&&Math.hypot(p.x-TRUCK.x,p.z-TRUCK.z)>SAFETY.truck+1.6,knock=j.s.bumps>this.bumps;this.bumps=j.s.bumps;if(high||knock)this.fault=high?'Keep that load low.':'Mind what’s round you.';return {solids:j.around('guest'),watch:j.s.aboard?p:j.me,tidy:!high&&!knock,dodge:j.dodge(v.walk)};},this.camera,this.renderer.domElement.height);
  j.guest=v.solid;const raw=this.controls.read();this.still=this.active&&!this.holding&&!raw.throttle&&!raw.steer&&!raw.lift?this.still+dt:0;
 }
 /** What the scene says about itself, for tests and for screen readers' tools. */
 private tell(){
  const d=this.root.dataset,j=this.job,s=j.s,f=(...n:number[])=>n.map(v=>v.toFixed(3)).join(','),p=j.motion.pose,g=this.goal();d.aboard=String(s.aboard);d.fork=f(p.x,p.z,p.heading,p.fork,p.speed);d.me=f(j.me.x,j.me.z,j.me.heading);d.yaw=(this.yaw+this.controls.look.yaw).toFixed(3);d.crew=j.crew.map(h=>h.job+'@'+f(h.walk.x,h.walk.z)).join(' ');d.loads=s.loads.map(l=>l.at+':'+l.left+'@'+f(l.x,l.y,l.z,l.yaw)).join(' ');d.laid=String(j.laid);d.mine=s.mine+'/'+s.clean;d.time=s.time.toFixed(1);d.short=s.short.toFixed(1);d.bumps=String(s.bumps);d.move=moveOf(j);d.task=this.task.do+this.task.k+(this.task.spot?'@'+f(this.task.spot.x,this.task.spot.z):'');d.slot=j.mode==='carry'&&j.hands<TILES?f(tileSpot(j.hands).x,tileSpot(j.hands).z):'';d.matTurn=(j.put?.turn??0).toFixed(3);d.lead=!s.aboard&&this.leading.lead?f(this.leading.lead.x,this.leading.lead.z):'';d.goal=g?f(g.x,g.z):'';d.ready=j.ready()?.act??'';d.safety=this.safety.visit.stage+(this.safety.visit.about?'@'+f(this.safety.visit.walk.x,this.safety.visit.walk.z):'')+(this.safety.visit.tidy?'':'!');d.calls=String(this.renderer.info.render.calls);d.tris=String(this.renderer.info.render.triangles);
  if(this.active){const r=this.readout();if(r!==this.gauge){this.gauge=r;this.root.querySelector('.pt-gauge')!.innerHTML=r;}}
 }
 destroy(){
  if(this.dead)return;this.dead=true;this.voice.destroy();this.abort.abort();this.observer.disconnect();this.fork.dispose();this.audio.stopAllYard({fade:.15});this.audio.setAmbience(null,{fade:.4});this.audio.setMusicCue('menu');
  this.quality.end();this.cast.dispose();this.truck.dispose();this.first.dispose();this.safety.dispose();this.venue.dispose();this.stock.dispose();this.arrow.geometry.dispose();(this.arrow.material as T.Material).dispose();for(const m of this.frameMark.children)(m as T.Mesh).geometry.dispose();this.paint.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}

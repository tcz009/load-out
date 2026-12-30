import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {CrewChat} from '../game/crew-chat';
import {JobSound} from '../game/job-sound';
import {crewLabel} from '../game/crew-speakers';
import {CREW_ROW,CrewTurn,crewPad} from '../plant/crew-turn';
import {aimAt} from '../plant/lamp-focus';
import {DriveControls} from '../plant/drive-controls';
import {WayMarker} from '../plant/platform-view';
import {JobQuality} from '../render/job-quality';
import {photoButton} from '../ui/shift-photo';
import {markCrew} from '../venues/creative-career';
import {BOX} from '../changeover/changeover-plan';
import {LIGHTS,NEAR_ENOUGH} from './soundcheck-lights';
import {CHANNELS,HOLES,LIGHT_NAMES,UP,stepsOf,NAMES,holeAt,loadProgress,saveProgress,type Channel,type Place} from './soundcheck-plan';
import {SoundJob,type Cue} from './soundcheck-job';
import {LOOKS,LOOP,StageSound,look} from './soundcheck-sound';
import {DESK,DESK_SPOT,DRUMS,JACKS,LIGHT_SPOT,MICS,PLAYERS,SoundStage,V,faderAt,knobAt,loadSoundcheck,placeFor,spotFor,type SoundArt,type SoundModels} from './soundcheck-stage';
import '../barrier/barrier-shift.css';
import '../barrier/pit-team-shift.css';
import '../scissor/lamp-focus-shift.css';
import '../changeover/changeover-shift.css';
import './soundcheck.css';
/** Soundcheck, by ear and by hand: listen at the desk, find what is wrong, walk out and put it right, set the level. */
const clamp=T.MathUtils.clamp,STEP_KEYS=.55;
const SFX:Partial<Record<Cue,readonly [string,number,number]>>={look:['kit.butterfly_latch',.4,.9],take:['kit.cable_reel',.4,1.2],plug:['kit.butterfly_latch',.8,1.25],mend:['kit.butterfly_latch',.95,1.1]};
const SHORT={thin:'thin',buzz:'buzzing',crackle:'crackling',dead:'nothing'} as const;
const PLACE_NAME=(p:Place,ch:Channel)=>p==='source'?NAMES[ch]:p==='box'?'Stage box':p==='trunk'?'Good leads':p==='lamp'?'The light':'The desk';
export class Soundcheck{
 readonly root:HTMLElement;
 private readonly renderer:T.WebGLRenderer;private readonly camera=new T.PerspectiveCamera(50,1,.08,140);private readonly stage:SoundStage;private readonly sound:StageSound;private readonly kit:JobSound;private readonly quality:JobQuality;private readonly chat:CrewChat<'soundcheck'>;private readonly turn=new CrewTurn();
 private readonly view:HTMLElement;private readonly pad:HTMLCanvasElement;private readonly clamp:HTMLButtonElement;private clamping=false;private readonly drags=new Map<number,{x:number;y:number}>();private readonly controls:DriveControls;private readonly way:WayMarker;private readonly observer:ResizeObserver;private readonly abort=new AbortController();private readonly reduced:boolean;
 private job:SoundJob;private knob:number|null=null;private held=-1;private readonly keys=new Set<string>();private level=0;private dead=false;private ended=false;private drawn='';private words='';private lamps='';private actKey='';
 private eye=V();private target=V();private cut=true;private yaw=-Math.PI/2;private time=0;private seen='';
 constructor(host:HTMLElement,private readonly audio:AudioEngine,private readonly exit:()=>void,art:SoundArt,people:SoundModels){
  this.reduced=host.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;this.kit=new JobSound(audio);this.chat=new CrewChat(audio,'soundcheck');
  this.root=document.createElement('section');this.root.className='bc-shift pit-team wc-shift';
  this.root.innerHTML='<div class="pt-view"></div><header class="pt-head"><button type="button" data-pt="exit" aria-label="Back to Home">‹ Back</button><div><small>SHOW DAY · LIGHTS AND SOUND</small><h2>Soundcheck</h2></div></header>'
   +'<div class="pt-top"><p class="pt-step" data-testid="wc-message" aria-live="polite"></p>'+'<button type="button" class="wc-hint" data-wc="hint" hidden>Hint</button>'+CREW_ROW+'<p class="pt-voice" aria-live="polite" hidden></p></div>'+crewPad()
   +'<div class="wc-desk"><div class="wc-strips" role="group" aria-label="The lines on the desk">'+LIGHT_NAMES.map((n,i)=>'<button type="button" class="wc-light" data-lamp="'+i+'" tabindex="-1"><i class="wc-lamp" aria-hidden="true"></i><b>'+n+'</b><small></small></button>').join('')+CHANNELS.map(c=>'<button type="button" data-wc="listen" data-ch="'+c+'"><canvas aria-hidden="true"></canvas><b>'+NAMES[c]+'</b><small></small></button>').join('')+'</div><div class="wc-say"><button type="button" data-wc="fine">Sounds right</button><button type="button" data-wc="fix">Go and fix it</button></div><canvas class="wc-pad" role="img"></canvas><button type="button" class="wc-clamp" hidden>Hold CLAMP<i></i></button></div><div class="sl-card" hidden></div>';
  host.append(this.root);const q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!;this.view=q('.pt-view');this.pad=q<HTMLCanvasElement>('.wc-pad');this.clamp=q<HTMLButtonElement>('.wc-clamp');this.way=new WayMarker(this.root);q('.pt-stick').setAttribute('aria-label','Walk. Drag from where you touch. Keyboard W A S D');
  const act=document.createElement('button');act.type='button';act.className='co-act';act.dataset.pt='act';act.hidden=true;act.innerHTML='<b></b><small></small>';q('.pt-levers').append(act);
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.25;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.domElement.setAttribute('aria-label','3D festival stage: the lights and then the sound being checked');this.view.append(this.renderer.domElement);
  this.stage=new SoundStage(art,people,audio,this.reduced);this.sound=new StageSound(()=>audio.jobDesk);this.job=new SoundJob(loadProgress(),this.stage,c=>this.heard(c));this.quality=new JobQuality('soundcheck',this.renderer,this.stage.scene,1.5,()=>this.resize());
  const signal=this.abort.signal;
  this.controls=new DriveControls(this.root,this.view,this.renderer.domElement,signal,{driving:()=>this.job.walking&&!this.job.p.done,manual:()=>this.mine(),press:k=>this.press(k),escape:()=>this.exit(),leaving:()=>this.keep()});
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-wc]');if(b&&!b.disabled)this.choose(b.dataset.wc!,b.dataset.ch as Channel|undefined);},{signal});
  this.pad.addEventListener('pointerdown',e=>{if(this.held>=0)return;e.preventDefault();this.mine();this.held=e.pointerId;try{this.pad.setPointerCapture(e.pointerId);}catch{/* a made-up touch */}this.slide(e);},{signal});this.pad.addEventListener('pointermove',e=>{if(e.pointerId===this.held)this.slide(e);},{signal});
  for(const up of ['pointerup','pointercancel','lostpointercapture'] as const)this.pad.addEventListener(up,e=>{if(this.held===e.pointerId)this.held=-1;},{signal});
  this.clamp.addEventListener('pointerdown',e=>{e.preventDefault();this.mine();this.clamping=true;try{this.clamp.setPointerCapture(e.pointerId);}catch{/* a made-up touch */}},{signal});for(const up of ['pointerup','pointercancel','lostpointercapture'] as const)this.clamp.addEventListener(up,()=>{this.clamping=false;},{signal});this.clamp.addEventListener('contextmenu',e=>e.preventDefault(),{signal});
  // A light in the hands goes where a finger on the picture takes it.
  this.view.addEventListener('pointerdown',e=>{if(!this.job.aim)return;this.mine();this.drags.set(e.pointerId,{x:e.clientX,y:e.clientY});try{this.view.setPointerCapture(e.pointerId);}catch{/* a made-up touch */}},{signal});
  this.view.addEventListener('pointermove',e=>{const d=this.drags.get(e.pointerId);if(!d||!this.job.aim)return;const k=this.camera.fov*Math.PI/180/Math.max(200,this.view.clientHeight);this.job.swing((e.clientX-d.x)*k,(e.clientY-d.y)*k*.6);d.x=e.clientX;d.y=e.clientY;},{signal});
  for(const up of ['pointerup','pointercancel','lostpointercapture'] as const)this.view.addEventListener(up,e=>this.drags.delete(e.pointerId),{signal});
  window.addEventListener('keydown',e=>{
   if(e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]')||(e.target as HTMLElement).tagName==='INPUT')return;const k=e.key.toLowerCase(),way=['a','arrowleft'].includes(k)?'-':['d','arrowright'].includes(k)?'+':'';
   const tip=['w','arrowup'].includes(k)?'^':['s','arrowdown'].includes(k)?'v':'';
   if(this.job.aim&&(way||tip)){e.preventDefault();this.mine();this.keys.add(way||tip);return;}if(this.job.aim&&(k===' '||k==='c')&&!(e.target as HTMLElement).closest?.('button:not(.wc-clamp)')){e.preventDefault();this.mine();this.clamping=true;return;}
   if(way&&this.onPad){e.preventDefault();this.mine();this.keys.add(way);return;}if(e.repeat)return;
   const n=Number(k);if(n>=1&&n<=5&&(this.job.stage==='ask'||this.job.stage==='hunt')){this.choose('listen',CHANNELS[n-1]);return;}if(k==='y')this.choose('fine');else if(k==='n')this.choose('fix');
   else if(k===' '&&this.job.walking&&!(e.target as HTMLElement).closest?.('button:not(.co-act)')){e.preventDefault();this.press('act');}
  },{signal});
  window.addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(['a','arrowleft'].includes(k))this.keys.delete('-');if(['d','arrowright'].includes(k))this.keys.delete('+');if(['w','arrowup'].includes(k))this.keys.delete('^');if(['s','arrowdown'].includes(k))this.keys.delete('v');if(k===' '||k==='c')this.clamping=false;},{signal});window.addEventListener('blur',()=>{this.keys.clear();this.clamping=false;},{signal});
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);
  // The stage is what there is to hear: no music and no crowd over it.
  audio.stopMusic(.6);audio.setAmbience(null,{fade:.6});void audio.preloadYard(['kit.butterfly_latch','kit.cable_reel','venue.nye_crowd_cheer']);
  if(this.job.p.done)this.job.p.done=false;this.resize();this.draw();this.renderer.compile(this.stage.scene,this.camera);
 }
 private get onPad(){const j=this.job;return (j.stage==='set'||j.stage==='fix'&&!!j.fix||j.stage==='ask'&&j.lamp!==null&&!j.judged)&&!j.p.done;}
 private keep(){saveProgress(this.job.p);}
 // ---- whose hands ----------------------------------------------------------------------------------------------------
 /** Touch a control and the job is yours again, at once. */
 private mine(){if(!this.turn.on)return;this.turn.off();this.stage.me.stop();this.knob=this.onPad?this.job.value:null;this.draw();}
 private slide(e:PointerEvent){const r=this.pad.getBoundingClientRect();this.knob=clamp((e.clientX-r.left-20)/(r.width-40),0,1);}
 private press(k:string){
  if(k==='exit'){this.keep();this.exit();return;}if(this.job.p.done)return;if(k==='act'){this.mine();this.job.touch();this.knob=null;this.keep();this.draw();return;}
  if(this.turn.press(k)){this.stage.me.stop();this.controls.clear();this.knob=null;}this.draw();
 }
 private choose(k:string,ch?:Channel){
  if(k==='again'){this.again();return;}if(k==='leave'){this.exit();return;}if(k==='skip'){this.stage.skip();return;}if(k==='hint'){this.job.hint();this.draw();return;}
  this.mine();if(k==='listen'&&ch)this.job.choose({act:'listen',ch});else if(k==='fine'||k==='fix')this.job.choose({act:k});this.knob=null;this.keep();this.draw();
 }
 private again(){this.chat.reset();this.sound.hush();this.stage.reset();this.job=new SoundJob(SoundJob.next(this.job.p),this.stage,c=>this.heard(c));this.audio.setAmbience(null,{fade:.6});this.ended=false;this.cut=true;this.keep();this.draw();}
 /** What just happened, as something to hear, and somebody to say something about it. */
 private heard(c:Cue){
  const j=this.job,s=SFX[c];if(s)void this.audio.playYard(s[0],{volume:s[1],rate:s[2]});if(c==='wrong')this.audio.play('invalid');if(c==='set')this.audio.play('complete');if(!j)return;
  const still=()=>!this.dead&&this.job===j;
  if(c==='look'&&j.fault==='buzz')this.chat.at('buzz',still);if(c==='lit')this.chat.at('first',still);
  if(c==='done'){markCrew('Soundcheck');this.chat.at('ready',still);this.stage.finish();this.cut=true;}this.keep();
 }
 // ---- every frame ----------------------------------------------------------------------------------------------------
 private step(dt:number){
  const j=this.job;j.silent=!this.audio.jobDesk||this.audio.getSettings().sfxVolume<=.02;this.time+=dt;let want={x:0,z:0},knob=this.knob;
  if(!j.p.done){
   if(this.turn.on){if(this.turn.over(j.move)){this.stage.me.stop();this.knob=null;}else{knob=j.crew(dt);if(j.aim&&this.clamping)this.clamping=false;}}
   if(!this.turn.on){
    const way=+this.keys.has('+')-+this.keys.has('-');if(way&&this.onPad)knob=this.knob=clamp((this.knob??j.target)+way*STEP_KEYS*dt,0,1);
    if(j.aim){const side=way,down=+this.keys.has('v')-+this.keys.has('^');if(side||down)j.swing(side*.3*dt,down*.18*dt);j.hold=this.clamping;}
    if(j.walking){const r=this.controls.read(),y=this.yaw+this.controls.look.yaw,c=Math.cos(y),n=Math.sin(y);want={x:r.throttle*n-r.steer*c,z:r.throttle*c+r.steer*n};}
   }
  }
  const was=j.stage,step=j.p.step;j.advance(dt,this.onPad?knob:null);if(j.stage!==was||j.p.step!==step){this.knob=null;this.held=-1;this.clamping=false;this.drags.clear();this.keys.clear();if(!j.walking)this.controls.clear();this.controls.resetLook();}
  this.stage.playing=j.players;this.stage.at=this.sound.at;this.stage.step(dt,want);
 }
 update(raw:number){
  if(this.dead||document.hidden||!Number.isFinite(raw))return;const real=clamp(raw,0,.3),j=this.job;this.turn.run(real,d=>{this.step(d);return !this.dead;});if(this.dead)return;
  // The tune keeps its own time however fast the crew work.
  const open=j.p.done&&(this.ended||this.stage.over);this.sound.step(real,j.p.done&&!open?{}:j.plays(),j.howl);
  if(j.p.done&&!this.ended&&this.stage.over){this.ended=true;this.turn.off();this.kit.cheer(.1);this.audio.setAmbience('venue.festival',{fade:1.2});this.chat.at('gates',()=>!this.dead&&this.ended);this.cut=true;}
  this.stage.draw(real,this.camera,this.renderer.domElement.height,this.ended);this.meter();this.scopes();this.draw();this.frame(real);this.pointer();this.quality.frame();this.renderer.render(this.stage.scene,this.camera);
  if(!this.root.dataset.rendered)this.root.dataset.rendered='true';
 }
 // ---- picture --------------------------------------------------------------------------------------------------------
 private shot():{eye:T.Vector3;target:T.Vector3;fov:number}{
  const j=this.job,m=this.stage.me,tall=this.camera.aspect<.8;
  if(j.p.done){
   if(!this.ended)return tall?{eye:V(3.2,1.75,.9),target:V(5.35,.95,-2),fov:58}:{eye:V(3,1.7,.75),target:V(5.6,1.05,-2),fov:46};
   const a=this.reduced?0:Math.sin(this.time*.13)*.5;return tall?{eye:V(3.4+a,3,-5),target:V(-.6,.1,4),fov:66}:{eye:V(3.8+a,2.7,-5),target:V(-.6,.6,4),fov:54};
  }
  if(j.lamp!==null&&!j.walking){
   const l=LIGHTS[j.lamp];
   if(j.aim){/* over the shoulder, down the beam */const d=Math.hypot(l.mark.x-l.x,l.mark.z-l.z),ux=(l.mark.x-l.x)/d,uz=(l.mark.z-l.z)/d,b=tall?2.3:1.9;return {eye:V(l.x-ux*b-uz*.7,2.5,l.z-uz*b+ux*.7),target:V(l.x+ux*d*.62,.35,l.z+uz*d*.62),fov:tall?62:50};}
   if(j.fix){const f=j.fix.fault==='colour',k=tall?1.2:1;return f?{eye:V(l.x+.75*k,1.95,l.z-1.45*k),target:V(l.x,1.42,l.z),fov:tall?56:46}:{eye:V(l.x+1.15*k,1.95,l.z+.25),target:V(l.x+.05,1.42,l.z+.32),fov:tall?56:46};}
   // From out in front, where the light can be judged: the lamp, its beam, and whoever it is for.
   const mx=(l.x+l.mark.x)/2;return tall?{eye:V(mx*.8+.4,3.3,8.6),target:V(mx,.75,.2),fov:58}:{eye:V(mx*.7+.3,2.9,7.6),target:V(mx,.9,-.4),fov:48};
  }
  if(j.stage==='fix'&&j.fix){
   const ch=j.ch,f=j.fix.fault,s=f==='dead'?spotFor('box',ch):spotFor('source',ch),at=f==='dead'?V(BOX.x,.62,BOX.z):f==='thin'?V(MICS.drums.x-.25,1.25,MICS.drums.z-.1):ch==='drums'?V(MICS.drums.x,1.12,MICS.drums.z):JACKS[ch as keyof typeof JACKS].at.clone(),c=Math.cos(s.yaw),n=Math.sin(s.yaw),side=f==='dead'?.42:.85,back=f==='thin'?1.55:f==='dead'?.62:.72,up=f==='dead'?.95:f==='thin'?.75:.5,k=tall?1.25:1;
   /* the drum mic stands where that shoulder would be: from beside the amp instead */if(ch==='guitar'&&f!=='dead')return {eye:V(at.x-(tall?1.15:.95),1.45,at.z+.18),target:at.clone().add(V(.12,tall?.02:.08,.16)),fov:tall?60:48};
   // Over whichever shoulder has the clearer view of the hands.
   const w=-1;return {eye:V(at.x+w*c*side*k-n*back*k,at.y+up*k,at.z-w*n*side*k-c*back*k),target:at.clone().add(V(0,tall?-.12:0,0)),fov:tall?60:48};
  }
  if(j.walking){
   const to=j.places[0]?placeFor(j.places[0],j.step):null,far=to?Math.hypot(to.x-m.x,to.z-m.z):0;if(to&&far>1.1){const face=Math.atan2(to.x-m.x,to.z-m.z),d=Math.atan2(Math.sin(face-this.yaw),Math.cos(face-this.yaw));this.sight=d;}else this.sight=0;
   const y=this.yaw+this.controls.look.yaw,d=(tall?4.1:3.5)*this.controls.look.zoom,e=clamp(.4+this.controls.look.pitch,.05,1.3);return {eye:V(m.x-Math.sin(y)*d*Math.cos(e),1.35+Math.sin(e)*d,m.z-Math.cos(y)*d*Math.cos(e)),target:V(m.x+Math.sin(y)*1.2,.85,m.z+Math.cos(y)*1.2),fov:tall?62:52};
  }
  // At the desk: past the sound man's shoulder to the hand on the knob, and to whoever is playing beyond it.
  const solo=j.solo?PLAYERS.find(p=>p.plays.includes(j.solo!))!:null,to=solo?V(solo.x,.95,solo.z):V(DRUMS.x,.95,DRUMS.z+1);
  if(j.stage==='set'){const k=knobAt(j.ch);return tall?{eye:V(DESK_SPOT.x+1.05,2.2,DESK_SPOT.z-1.3),target:k.clone().lerp(to,.1).setY(.78),fov:62}:{eye:V(DESK_SPOT.x+.62,1.86,DESK_SPOT.z-.98),target:k.clone().lerp(to,.33).setY(.92),fov:50};}
  return tall?{eye:V(DESK.x+2.25,2.35,DESK.z-.75),target:V(DESK.x-2.2,.55,DESK.z).lerp(to,.4),fov:62}:{eye:V(DESK.x+1.9,2.1,DESK.z-.85),target:V(DESK.x-2.2,.75,DESK.z).lerp(to,.4),fov:50};
 }
 private sight=0;
 private frame(dt:number){
  const j=this.job,key=j.p.done?this.ended?'open':'end':j.walking?'walk':j.stage==='fix'?'fix':'desk';if(key!==this.seen){if(key==='walk')this.yaw=this.stage.me.heading;if(key==='open'||key==='end'||this.seen==='open')this.cut=true;this.seen=key;}
  if(key==='walk')this.yaw+=clamp(this.sight,-dt*2.2,dt*2.2)*Math.min(1,Math.abs(this.sight)*2+.05);
  const v=this.shot(),k=this.cut||this.reduced?1:1-Math.exp(-dt*5);if(key==='walk'){v.eye.x=clamp(v.eye.x,-6.6,9);v.eye.z=Math.max(v.eye.z,-5.2);}
  this.cut=false;this.eye.lerp(v.eye,k);this.target.lerp(v.target,k);this.camera.position.copy(this.eye);this.camera.lookAt(this.target);if(Math.abs(this.camera.fov-v.fov)>.02){this.camera.fov+=(v.fov-this.camera.fov)*k;this.camera.updateProjectionMatrix();}
 }
 private pointer(){
  const j=this.job,m=this.stage.me,near=j.near;if(!j.walking||j.p.done||near){this.way.hide();return;}let best:Place|null=null,d=1e9;for(const p of j.places){const s=placeFor(p,j.step),n=Math.hypot(s.x-m.x,s.z-m.z);if(n<d){d=n;best=p;}}if(!best){this.way.hide();return;}
  const s=placeFor(best,j.step);this.way.show({x:s.x,z:s.z,y:.9},PLACE_NAME(best,j.ch)+' · '+Math.max(1,Math.round(d))+' m',this.camera,this.view.clientWidth,this.view.clientHeight);
 }
 private resize(){if(this.dead)return;const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(this.quality.ratio);this.renderer.setSize(w,h,false);}
 // ---- on the screen --------------------------------------------------------------------------------------------------
 /** Buttons and words. Only touched when something has changed. */
 private draw(){
  const j=this.job,r=this.root,d=r.dataset,q=<E extends HTMLElement>(s:string)=>r.querySelector<E>(s)!,ask=j.stage==='ask'||j.stage==='hunt',judged=j.judged,lamp=j.p.done?null:j.lamp,named=j.step.do==='light'?null:j.step.ch;
  const words=j.guide();if(words!==this.words){this.words=words;q('.pt-step').textContent=words;}
  const v=this.audio.getVoiceState(),said=v.active&&v.subtitles&&v.currentCaption?(v.speaker?crewLabel(v.speaker as Parameters<typeof crewLabel>[0])+' · ':'')+v.currentCaption:'',cap=q('.pt-voice');if(cap.textContent!==said){cap.textContent=said;cap.hidden=!said;}
  d.step=String(j.p.step);d.solo=j.solo??'';d.day=String(j.p.day);d.me=this.stage.me.x.toFixed(2)+','+this.stage.me.z.toFixed(2);d.calls=String(this.renderer.info.render.calls);d.triangles=String(this.renderer.info.render.triangles);d.near=j.near??'';if(lamp!==null)d.light=String(lamp);else delete d.light;d.aim=j.aim?[j.aim.miss.toFixed(2),(aimAt(j.aim.lamp).pan-j.aim.want.pan).toFixed(4),(aimAt(j.aim.lamp).tilt-j.aim.want.tilt).toFixed(4)].join():'';if(j.aim){this.clamp.dataset.ready=String(j.aim.miss<=NEAR_ENOUGH.ring);(this.clamp.querySelector('i') as HTMLElement).style.width=(j.aim.clamp*100).toFixed(0)+'%';}
  const t=j.near,act=t?t==='desk'?'desk':t==='trunk'?'trunk':j.stage==='carry'?'swap':t:'';if(act!==this.actKey){this.actKey=act;const b=q('.co-act');b.hidden=!act;if(act){b.children[0].textContent={desk:'LISTEN',trunk:'TAKE',swap:'SWAP',source:'CHECK',box:'CHECK',lamp:'HANDS ON'}[act]!;b.children[1].textContent={desk:'at the desk',trunk:'a good lead',swap:'the lead',source:'this end',box:'the stage box',lamp:'the light'}[act]!;}}
  q('.wc-hint').hidden=!j.canHint||this.turn.on;const key=[j.stage,j.p.step,j.solo,judged,j.told,j.p.done,this.ended,this.turn.on,j.p.day,!!j.aim].join();if(key!==this.drawn){
   this.drawn=key;d.phase=j.p.done?this.ended?'complete':'ending':j.stage;d.driving=String(j.walking&&!j.p.done);d.crew=String(!j.p.done);q('.pt-drive').hidden=!j.walking||j.p.done;q('.wc-desk').hidden=j.walking||j.p.done;q('.wc-strips').hidden=!ask;q('.wc-say').hidden=!ask;this.pad.hidden=!this.onPad;this.clamp.hidden=!j.aim;
   for(const b of r.querySelectorAll<HTMLButtonElement>('.wc-light')){const i=Number(b.dataset.lamp);b.hidden=lamp===null;b.disabled=true;b.setAttribute('aria-pressed',String(i===lamp));b.dataset.state=i===lamp?'on':i<(lamp??0)?'set':'';b.querySelector('small')!.textContent=i===lamp?'this one':i<(lamp??0)?'right':'';}
   for(const b of r.querySelectorAll<HTMLButtonElement>('.wc-strips [data-ch]')){b.hidden=lamp!==null;const ch=b.dataset.ch as Channel,at=j.steps.findIndex(s=>s.do==='level'&&s.ch===ch),set=j.p.step>at,now=j.stage==='ask'&&named===ch;b.dataset.state=j.solo===ch?'on':now?'next':set?'set':'';b.setAttribute('aria-pressed',String(j.solo===ch));b.querySelector('small')!.textContent=j.solo===ch?judged&&j.told?j.fault&&named===ch?SHORT[j.fault]:'clear':'playing':now?'tap':set?'set':'';}
   const fine=q<HTMLButtonElement>('[data-wc=fine]'),fix=q<HTMLButtonElement>('[data-wc=fix]');fine.hidden=j.stage==='hunt';fine.disabled=fix.disabled=!judged;fine.textContent=lamp!==null?'Looks right':'Sounds right';fix.textContent=j.stage==='hunt'&&j.solo?'Fix the '+NAMES[j.solo].toLowerCase():'Go and fix it';
   if(this.onPad)this.pad.setAttribute('aria-label',j.stage==='fix'?j.fix!.move.say:lamp!==null?LIGHT_NAMES[lamp]+' light, up and down. A and D, or drag':NAMES[j.ch]+' level. A and D, or drag');
   const card=q('.sl-card');card.hidden=!j.p.done;if(j.p.done)card.innerHTML=this.ended?'<h3>Soundcheck done</h3><p>'+(j.p.mistakes?'Every light and every line is good. '+j.p.mistakes+(j.p.mistakes===1?' slip':' slips')+' on the way.':'Every light and every line is good, and not one slip.')+'</p><div><button type="button" class="main" data-wc="again">Next day</button>'+photoButton('Soundcheck')+'<button type="button" data-wc="leave">Workshop</button></div>':'<div><button type="button" data-wc="skip">Skip</button></div>';card.classList.toggle('wc-skip',j.p.done&&!this.ended);
  }
  this.turn.draw(r);
  const lamps=CHANNELS.map(c=>j.players.has(c)?j.p.done?'g':j.fault&&named===c&&!j.p.mended&&j.solo===c&&j.judged&&j.told?'r':'g':j.p.step>j.steps.findIndex(s=>s.do==='level'&&s.ch===c)?'d':'-').join('');if(lamps!==this.lamps){this.lamps=lamps;CHANNELS.forEach((c,i)=>this.stage.lamp(c,({g:0x6dff9a,r:0xff6a4d,d:0x1f7a45} as Record<string,number>)[lamps[i]]??0x2a3038));}
 }
 /** The little screen on each line: the last second of what is really coming down it. A good line jumps and falls, a thin
  * one hardly shows, a buzz never drops, a bad lead is full of holes, and a dead one is flat. */
 private scopes(){
  const j=this.job;if(j.p.done||j.lamp!==null||j.stage!=='ask'&&j.stage!=='hunt')return;const play=j.plays();
  this.root.querySelectorAll<HTMLButtonElement>('.wc-strips [data-ch]').forEach(b=>{
   const ch=b.dataset.ch as Channel,c=b.querySelector('canvas')!,w=c.clientWidth,h=c.clientHeight,k=Math.min(devicePixelRatio||1,2);if(!w||!h)return;if(c.width!==Math.round(w*k)||c.height!==Math.round(h*k)){c.width=Math.round(w*k);c.height=Math.round(h*k);}
   const g=c.getContext('2d')!;g.setTransform(k,0,0,k,0,0);g.fillStyle='#0a1322';g.fillRect(0,0,w,h);const p=ch==='voice'?null:play[ch]??null,talk=ch==='voice'&&j.solo==='voice',shape=p&&ch!=='voice'?look(ch,p.fault??null):null,n=Math.floor(w/3),now=Math.floor(this.sound.at/LOOP*LOOKS);g.fillStyle='#75e7a8';
   for(let i=0;i<n;i++){const at=now-(n-1-i),v=shape?shape[((at%LOOKS)+LOOKS)%LOOKS]:talk?.25+.6*Math.abs(Math.sin(at*.9)*Math.sin(at*.23)):0,tall=Math.max(1,Math.min(1,v)*(h-4));g.fillRect(i*3,(h-tall)/2,2,tall);}
  });
 }
 /** The pad under the thumb. Colours always go with a word and a place. */
 private meter(){
  if(!this.onPad){delete this.root.dataset.good;return;}const j=this.job,c=this.pad,w=c.clientWidth,h=c.clientHeight,k=Math.min(devicePixelRatio||1,2);if(!w||!h)return;if(c.width!==Math.round(w*k)||c.height!==Math.round(h*k)){c.width=Math.round(w*k);c.height=Math.round(h*k);}
  const g=c.getContext('2d')!,X=(v:number)=>20+v*(w-40),top=24,foot=h-18,tall=foot-top;g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,w,h);g.textBaseline='middle';g.textAlign='left';let word='',good=false,hot=false,done=0,right=0,value=0;
  if(j.stage==='ask'){
   value=j.up;right=1;good=j.up>=UP;done=Math.min(1,j.up);const y=top+tall/2;g.strokeStyle='#55718e';g.lineWidth=6;g.lineCap='round';g.beginPath();g.moveTo(X(0),y);g.lineTo(X(1),y);g.stroke();g.strokeStyle='#ffe3b8';g.beginPath();g.moveTo(X(0),y);g.lineTo(X(value),y);g.stroke();word=!this.stage.ready?'Hand on the fader':good?'IT IS UP: look at it':'BRING IT UP: push the fader over';
  }else if(j.stage==='set'&&j.task){
   const t=j.task,n=t.rule.near;good=t.good;hot=t.hot;done=t.done;right=t.centre;value=t.value;const o=t.off/n,want=clamp(.62+o*.105,0,1);this.level+=(clamp(want+.02*Math.sin(this.time*17)+.015*Math.sin(this.time*29),0,1)-this.level)*.35;
   const lo=.62-.105,hi=.62+.105;g.fillStyle='#203a57';g.fillRect(X(0),top,w-40,tall);g.fillStyle='#6e2f2b';g.fillRect(X(hi+.105),top,X(1)-X(hi+.105),tall);g.fillStyle='#2b6a4c';g.fillRect(X(lo),top,X(hi)-X(lo),tall);
   for(let i=0;i<32;i++){const v=(i+.5)/32;if(v>this.level)break;g.fillStyle=v>.83?'#ff7a63':v>=lo&&v<=hi?'#75e7a8':'#ffd25d';g.fillRect(X(i/32)+1,top+4,(w-40)/32-2,tall-8);}
   word=!this.stage.ready?'Hand on the knob':good?'IN THE GREEN: hold it there':o<0?'TOO QUIET: turn it up':hot?t.kind==='ring'?'HOWLING: turn it down!':'TOO LOUD: turn it down!':'A TOUCH LOUD: ease it down';
  }else if(j.fix){
   const f=j.fix,m=f.move;good=f.good;done=Math.min(1,f.held/m.hold);right=m.to;value=f.value;const y=top+tall/2;g.strokeStyle='#55718e';g.lineWidth=6;g.lineCap='round';g.beginPath();g.moveTo(X(0),y);g.lineTo(X(1),y);g.stroke();
   if(f.fault==='dead'&&j.lamp===null){g.textAlign='center';HOLES.forEach((o,i)=>{const x=X(holeAt(i)),mine=o===j.ch;g.fillStyle='#0c1420';g.strokeStyle=mine?'#91f2a6':'#7f94ac';g.lineWidth=mine?4:2;g.beginPath();g.arc(x,y-5,11,0,7);g.fill();g.stroke();g.fillStyle=mine?'#91f2a6':'#c8d6ea';g.font=(mine?'800 ':'600 ')+'10px system-ui';g.fillText(o?NAMES[o]:'spare',x,y+15);});g.textAlign='left';}
   else{g.fillStyle='#2b6a4c';const a=X(Math.max(0,m.to-m.near)),b=X(Math.min(1,m.to+m.near));g.fillRect(a-8,top,b-a+16,tall);}
   word=!this.stage.ready?'Getting hold of it':good?'THAT IS IT: hold it there':f.fault==='thin'?'Turn the mic':f.fault==='dead'&&j.lamp===null?'Lift it across':m.to<.5?'Pull it out':'Push it home';
  }
  const x=X(value),y=j.fix||j.stage==='ask'?top+tall/2-(j.fix?.fault==='dead'&&j.lamp===null?5:0):foot+3;if(j.stage==='set'){g.fillStyle='#f4f7ff';g.fillRect(x-2,top-3,4,tall+6);}g.fillStyle=j.fix?'#ffce49':'#f4f7ff';g.beginPath();g.arc(x,y,j.fix?9:8,0,7);g.fill();
  g.font='800 13px system-ui';g.fillStyle=good?'#91f2a6':hot?'#ffa08e':'#ffe08a';g.fillText(word,20,11);g.fillStyle='#31475f';g.fillRect(20,h-5,w-40,4);g.fillStyle='#ffd43b';g.fillRect(20,h-5,(w-40)*done,4);this.root.dataset.good=String(good);c.dataset.right=right.toFixed(3);
 }
 destroy(){
  if(this.dead)return;this.dead=true;this.keep();this.sound.dispose();this.kit.dispose();this.chat.destroy();this.abort.abort();this.observer.disconnect();this.quality.end();this.audio.setAmbience(null,{fade:.4});this.audio.setMusicCue('menu');this.stage.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}
export async function openSoundcheck(host:HTMLElement,audio:AudioEngine,exit:()=>void){const {art,people}=await loadSoundcheck();/* so nothing has to be worked out in the middle of the job */const day=loadProgress().day;for(const c of CHANNELS)if(c!=='voice')look(c,null);for(const s of stepsOf(day))if(s.do!=='ring'&&s.do!=='light'&&s.fault&&s.ch!=='voice')look(s.ch,s.fault);return new Soundcheck(host,audio,exit,art as SoundArt,people);}

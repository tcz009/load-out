import {siteLit} from '../render/day-look/site-lit';
import {photoButton} from '../ui/shift-photo';
import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {ChapterVoice} from '../game/chapter-voice';
import {ShowFx} from '../fx/show-fx';
import {fxQuality} from '../fx/fx-core';
import {DriveControls,NEW_SHOT,placeSoundPanel} from '../plant/drive-controls';
import {GlassControls,PIT_GLASS} from '../plant/glass-controls';
import {CREW_ROW,CrewTurn,crewPad} from '../plant/crew-turn';
import {at,wrapAngle,type Solid} from '../plant/forklift-motion';
import {StagePointer,onFoot} from './changeover-way';
import {WayMarker,type Shot} from '../plant/platform-view';
import {JobQuality} from '../render/job-quality';
import {pedestrianClear,pedestrianRoute,type PedestrianSolid} from '../render/pedestrian-nav';
import {ChangeAssist} from './changeover-assist';
import {ChangeCast,WHO} from './changeover-cast';
import {ClapsOn,FROM,FRONT} from './claps-on';
import {SkipEnding} from '../ui/skip-ending';
import {crewLineAt} from '../game/crew-chat';
import {floorOf} from '../render/arrivals/beats';
import {CrewTurnsUp} from '../render/arrivals/crew-turns-up';
import {loadCrewSkin,type CrewTemplate} from '../render/crew-skin';
import {BOX,DECK,ITEM_SIZE,MC,SHIFTS,SOCKETS,STAGE,TAPE,WING,allRisers,socketName,besideDrape,besideTower} from './changeover-plan';
import {ChangeProps,holdHands} from './changeover-props';
import {SAVE_KEY,activeRiser,beginShift,calling,castorSpot,errandOver,itemsOf,landing,readSave,riserMiss,score,shiftOf,solidsNow,targets,touch,unlocked,type ChangeSave,type Cue,type Target} from './changeover-state';
import {ChangeVenue,Stock,V,loadChangeArt,socketSpot,type ChangeArt} from './changeover-venue';
import {PUSHER,RiserMotion,pusherSpot,still,type RiserInput} from './riser-motion';
import {Follower,PACE,SecondHand,person,rollingRiser} from './stage-crew';
import {ELBOW,HANDS,StageWalk,inReach,standFor,walkable} from './stage-walk';
import {CHANGE_SHOW,actName} from './changeover-show';
import '../barrier/barrier-shift.css';
import '../barrier/pit-team-shift.css';
import '../scissor/lamp-focus-shift.css';
import './changeover-shift.css';
import {setHtml} from '../ui/steady-text';
/** Band Changeover: one act off, the next one on, against the running order.
 * The player's own hands clear the front line, push the risers, plug the leads
 * and strip the old kit in the wing while the next act plays. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u;
type View='behind'|'high'|'side';const VIEWS:View[]=['behind','high','side'],VIEW_NAME:Record<View,string>={behind:'From behind',high:'From above',side:'Along the side'};
const STARS=(n:number)=>'★★★'.slice(0,n)+'☆☆☆'.slice(0,3-n),clock=(s:number)=>{const n=Math.max(0,Math.ceil(s));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
/** Seconds the finished stage is watched before the DJ sets off, how long the thumb is up before the picture goes back to the whole stage, how
 * long that is, and the longest anybody waits for the act to be ready. */
const WATCH=1.8,THUMB_SHOT=1.6,SHOW=4.5,PATIENCE=30;
/** Where the picture of the DJ is taken from: over the pit. */
const FRONT_EYE={x:2.1,z:6.5};
/** Until the DJ is out from behind the side of the stage the picture stays on all of it. */
const OUT=6.6;
const SOUND:Partial<Record<Cue,readonly [string,number,number]>>={unplug:['kit.butterfly_latch',.5,1.25],lift:['kit.speaker_1',.4,1.2],case:['kit.flight_case_1',.7,1.05],down:['kit.speaker_2',.5,1.1],lead:['kit.cable_reel',.45,1.1],plug:['kit.butterfly_latch',.9,1.1],'brake-off':['kit.ratchet',.7,.9],'brake-on':['machine.lift_stop',.6,1.3],skirt:['kit.velcro',.8,1],dead:['kit.tape_rip',.4,.8]};
export class ChangeoverShift{
 readonly root:HTMLElement;
 private save:ChangeSave;private motion:RiserMotion|null=null;private solids:Solid[]=[];private ground:PedestrianSolid[]=[];/** the ground, and everybody standing on it */private around:PedestrianSolid[]=[];private me:StageWalk;private second=new SecondHand();private walkUp=new Follower();/** hands on the riser */private gripped=false;private pending:{thing:string;stand:{x:number;z:number}}|null=null;
 private assist:ChangeAssist|null=null;private turn=new CrewTurn();private get assistOn(){return this.turn.on;}/** errands finished, start to end: one of them is one "next move" */private errands=0;private scene=new T.Scene();private camera=new T.PerspectiveCamera(50,1,.08,140);private renderer:T.WebGLRenderer;private view:HTMLElement;private stock:Stock;private venue:ChangeVenue;private props:ChangeProps;private cast:ChangeCast;private fx:ShowFx;private quality:JobQuality;
 private abort=new AbortController();private observer:ResizeObserver;private voice:ChapterVoice;private controls:DriveControls;private way:WayMarker;private viewMode:View='behind';private eye=V(-2,3,-6);private target=V(0,1,2);private wanted={eye:V(),target:V()};private cut=true;private yaw=0;private atBox=false;
 private note='';private noteTime=0;private words='';private gauge='';private time=0;private keepIn=1;private publish=0;private soundOpen=false;private dead=false;private pick:1|2|3;private reduced:boolean;private calls=0;private late=false;private loop:ReturnType<AudioEngine['startYardLoop']>|null=null;private taps=new Map<number,{x:number;y:number;t:number;still:boolean}>();
 /** Seconds since the go; below zero until then. */
 private showing=-1;private told=new Set<string>();private rings:T.InstancedMesh;private arrows:T.InstancedMesh;private ghost:T.Mesh;private wrist=V();private actKey='';private grip=0;private light=0;private card=false;private ended=0;private last=-1;private walkOn!:ClapsOn;private end!:CrewTurnsUp;private readonly skipper:SkipEnding;
 private constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,art:ChangeArt,models:{me:CrewTemplate|null;second:CrewTemplate|null}){
  let text:string|null=null;try{text=localStorage.getItem(SAVE_KEY);}catch{/* private browsing */}this.save=readSave(text);this.pick=this.save.shift;this.me=new StageWalk(this.save.me,PACE.walk,PACE.turn);
  this.reduced=host.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
  this.root=document.createElement('section');this.root.className='bc-shift pit-team lamp-focus changeover';this.root.dataset.job='band-changeover';
  this.root.innerHTML='<div class="pt-view"></div><header class="pt-head"><button type="button" data-pt="exit" aria-label="Back to Jobs">‹ Back</button><div><small>SHOW DAY · STAGE CREW</small><h2>Band Changeover</h2></div><button type="button" data-pt="sound" aria-label="Sound levels" aria-expanded="false">♪</button><button type="button" data-pt="view">VIEW</button></header>'
   +'<div class="pt-sound" role="group" aria-label="Sound levels" hidden>'+([['musicVolume','Music'],['ambienceVolume','Crowd'],['sfxVolume','Kit'],['voiceVolume','Jim']] as const).map(([k,t])=>{const v=Math.round(audio.getSettings()[k]*100);return '<label><span>'+t+'</span><input type="range" min="0" max="100" step="1" value="'+v+'" data-setting="'+k+'" aria-label="'+t+' volume"/><output data-output="'+k+'">'+v+'%</output></label>';}).join('')+'</div>'
   +'<div class="pt-top"><p class="pt-step" aria-live="polite"></p>'+CREW_ROW+'<p class="pt-stock"></p><p class="pt-voice" aria-live="polite" hidden></p></div>'+crewPad()+'<div class="sl-card" hidden></div>';
  const q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!;this.view=q('.pt-view');this.way=new WayMarker(this.root);this.voice=new ChapterVoice(audio,q('.pt-voice'));this.skipper=new SkipEnding(this.root,()=>this.enough());
  q('.pt-stick').setAttribute('aria-label','Walk, or push and steer a riser. Drag from where you touch. Keyboard W A S D');q('.pt-trim').setAttribute('aria-label','Walk the riser sideways');
  q('[data-pt-hold=shift-left]').innerHTML='◀<small>LEFT<kbd>Z</kbd></small>';q('[data-pt-hold=shift-left]').setAttribute('aria-label','Push the riser sideways to the left');q('[data-pt-hold=shift-right]').innerHTML='▶<small>RIGHT<kbd>C</kbd></small>';q('[data-pt-hold=shift-right]').setAttribute('aria-label','Push the riser sideways to the right');
  const act=document.createElement('button');act.type='button';act.className='co-act';act.dataset.pt='act';act.hidden=true;act.innerHTML='<b></b><small></small>';q('.pt-levers').append(act);
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'outdoors',{hour:()=>this.venue?.hour??0});this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.25;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.domElement.setAttribute('aria-label','3D festival stage and wing with a band’s kit');this.view.append(this.renderer.domElement);
  this.stock=new Stock(art);this.venue=new ChangeVenue(this.scene,this.stock);this.props=new ChangeProps(this.scene,this.stock);this.cast=new ChangeCast(this.scene,this.stock,audio,models);for(const who of ['manager','front'] as const)void loadCrewSkin(WHO[who]).then(m=>{if(this.dead)return;this.cast.join(who,m);if(m)void this.renderer.compileAsync(this.scene,this.camera);});this.fx=new ShowFx(CHANGE_SHOW,this.reduced,fxQuality());this.scene.add(this.fx.group);this.fx.lightPeople(this.venue.crowd.group);
  const glow=()=>new T.MeshBasicMaterial({color:0xffce49,transparent:true,opacity:.9,depthWrite:false,toneMapped:false});this.rings=new T.InstancedMesh(new T.RingGeometry(.84,1,40).rotateX(-Math.PI/2),glow(),12);this.arrows=new T.InstancedMesh(new T.ConeGeometry(.09,.17,4).rotateX(Math.PI),glow(),12);this.ghost=new T.Mesh(new T.RingGeometry(.9,1,40).rotateX(-Math.PI/2),glow());for(const m of [this.rings,this.arrows,this.ghost]){m.frustumCulled=false;m.renderOrder=6;this.scene.add(m);}
  host.append(this.root);const signal=this.abort.signal;this.quality=new JobQuality('band-changeover',this.renderer,this.scene,1.5,()=>this.resize());
  new GlassControls(this.root,PIT_GLASS,signal);this.controls=new DriveControls(this.root,this.view,this.renderer.domElement,signal,{driving:()=>this.active,manual:()=>this.manual(),press:(k,v)=>this.press(k,v),escape:()=>this.press(this.soundOpen?'sound':this.atBox?'box':'exit',''),leaving:()=>this.keep()});
  // A short tap on the picture touches the real thing there; a drag still looks round, and under the left thumb still walks.
  this.root.addEventListener('pointerdown',e=>{const t=e.target as HTMLElement;if((t===this.renderer.domElement||t.classList.contains('pt-zone'))&&!(e.pointerType==='mouse'&&e.button))this.taps.set(e.pointerId,{x:e.clientX,y:e.clientY,t:performance.now(),still:this.taps.size===0});},{signal});
  window.addEventListener('pointermove',e=>{const t=this.taps.get(e.pointerId);if(t&&Math.hypot(e.clientX-t.x,e.clientY-t.y)>11)t.still=false;},{signal});
  window.addEventListener('pointerup',e=>{const t=this.taps.get(e.pointerId);this.taps.delete(e.pointerId);if(t?.still&&performance.now()-t.t<450)this.tap(e.clientX,e.clientY);},{signal});window.addEventListener('pointercancel',e=>{this.taps.delete(e.pointerId);},{signal});
  window.addEventListener('keydown',e=>{if(!this.active||e.repeat||e.metaKey||e.ctrlKey||e.altKey||(e.target as HTMLElement).tagName==='INPUT')return;const n=Number(e.key);if(this.atBox&&n>=1&&n<=SOCKETS.length){this.manual();this.reach('sock:'+SOCKETS[n-1].id);}else if(e.key===' '&&!(e.target as HTMLElement).closest?.('button:not(.co-act)')){e.preventDefault();this.press('act','');}},{signal});
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-sl]');if(b&&!b.disabled)this.choose(b.dataset.sl!,Number(b.dataset.value));},{signal});
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);
  audio.setMusicCue('loading');audio.setAmbience('venue.festival',{fade:.6});void audio.preloadYard(['kit.castors_rough','kit.flight_case_1','kit.steeldeck_1','kit.cable_reel','kit.velcro','kit.butterfly_latch','kit.ratchet','kit.speaker_1','kit.speaker_2','kit.tape_rip','machine.lift_stop','venue.nye_crowd_cheer']);
  this.resize();this.restore();this.renderer.compile(this.scene,this.camera);
 }
 static async create(host:HTMLElement,audio:AudioEngine,exit:()=>void){const [art,me,second]=await Promise.all([loadChangeArt(),loadCrewSkin(WHO.me),loadCrewSkin(WHO.second)]);return new ChangeoverShift(host,audio,exit,art,{me,second});}
 private get plan(){return shiftOf(this.save);}
 private get active(){return this.save.phase!=='brief'&&this.save.phase!=='result'&&!this.dead;}
 private keep(){try{this.save.me={x:this.me.x,z:this.me.z};localStorage.setItem(SAVE_KEY,JSON.stringify(this.save));}catch{/* storage full or private: play on */}}
 private manual(){if(this.assistOn){this.turn.off();this.assist=null;this.me.stop();this.say('You have it.',1.6);this.hud();}}
 private say(t:string,s=3.4){if(!t)return;this.note=t;this.noteTime=s;}
 private hear(id:string,volume:number,rate=1){void this.audio.playYard(id,{volume,rate});}
 /** Put the scene in step with the save, on opening and after every change of shift. */
 private restore(){
  const s=this.save;this.me=new StageWalk(s.me,PACE.walk,PACE.turn);this.second=new SecondHand();this.motion=null;this.pending=null;this.assist=null;this.turn.off();this.atBox=false;this.late=s.tally.time>this.plan.seconds;this.told.clear();this.controls.clear();this.controls.resetLook();this.cut=true;this.actKey='';this.yaw=0;this.sight=null;this.leading.reset();
  this.venue.layout(this.plan);this.props.layout(s);this.cast.strike();this.showing=s.phase==='strip'||s.phase==='result'?60:-1;if(this.showing>=0)this.cast.layout(s,this.plan);this.pick=s.shift;this.card=s.phase==='result';this.front();if(this.card)this.end.skip();this.refresh(true);this.hud();
 }
 /** The DJ, waiting in the wing for another go. */
 private front(){this.ended=0;this.last=-1;this.end?.dispose();this.walkOn=new ClapsOn(FRONT_EYE);/* There already while nobody is looking: a finished figure's feet stay where they stood last. */this.walkOn.place(this.cast.front.actors[0],0);this.end=new CrewTurnsUp(this.cast.front.actors[0],this.walkOn,{floor:floorOf(this.audio,this.voice),line:crewLineAt('band-changeover','act-on'),skin:()=>this.cast.people.skin(WHO.front),reducedMotion:this.reduced});}
 /** The DJ has had their moment, or the player has seen enough. */
 private enough(){if(this.card)return;if(!this.end.over)this.end.skip();this.last=Math.max(0,this.last);this.card=true;this.cut=true;this.hud();}
 private refresh(opened=false){const r=activeRiser(this.save),rolling=r&&this.save.risers[r.id].step==='rolling'?r:null;if(rolling&&!this.motion){const n=this.save.risers[rolling.id];this.motion=new RiserMotion(still(n.x,n.z,n.heading),rolling.body);const back=pusherSpot(this.motion.pose,rolling.body);this.walkUp.reset();this.gripped=opened;/* Opened part way through a push: already behind it. */if(opened){this.me.x=back.x;this.me.z=back.z;this.me.heading=n.heading;}this.controls.resetLook();this.controls.creep=false;this.me.stop();}if(!rolling&&this.motion){this.motion=null;this.loop?.stop();this.loop=null;this.controls.resetLook();}this.solids=solidsNow(this.save,rolling?.id??null);this.ground=onFoot(this.solids);this.around=[...this.ground,...this.cast.standing,person('second',this.second.walk)];}
 private choose(k:string,n:number){
  this.audio.play('click');
  if(k==='shift'){if((n===1||n===2||n===3)&&unlocked(this.save,n)){this.pick=n;if(this.save.shift!==n){this.save=beginShift(this.save,n);this.keep();this.restore();}this.hud();}return;}
  if(k==='start'){this.save.phase='clear';this.cut=true;this.audio.setMusicCue('timed');this.voice.enter('shift-'+this.save.shift,'gaffer.v3.event.changeover');this.root.focus({preventScroll:true});this.keep();this.hud();return;}
  if(k==='again'||k==='next'){const id=(k==='next'?this.save.shift+1:this.save.shift) as 1|2|3;this.voice.reset();this.audio.setMusicCue('loading');this.save=beginShift(this.save,id);this.keep();this.restore();return;}
  if(k==='leave')this.press('exit','');
 }
 private press(k:string,_v:string){
  if(k==='exit'){this.keep();this.exit();return;}if(k==='sound'){this.soundOpen=!this.soundOpen;this.hud();return;}if(!this.active)return;
  if(k==='box'){this.atBox=false;this.cut=true;}
  if(k==='view'){if(this.atBox)this.atBox=false;else{this.viewMode=VIEWS[(VIEWS.indexOf(this.viewMode)+1)%VIEWS.length];this.say(VIEW_NAME[this.viewMode],1.3);}this.cut=true;this.controls.resetLook();}
  if(k==='creep')this.controls.creep=!this.controls.creep;
  if(this.turn.press(k)){this.assist=null;this.pending=null;this.me.stop();this.controls.clear();}
  if(k==='act'){this.manual();const t=this.ready();if(t)this.reach(t.thing);}
  this.hud();
 }
 // ---- Hands -----------------------------------------------------------------
 /** What the button does just now: only ever something within arm's reach. */
 private ready():Target|null{
  const r=activeRiser(this.save);if(this.motion&&r){return riserMiss(r,this.motion.pose).inside&&this.motion.speed<.12?{thing:'brake:'+r.id+':0',x:0,z:0,y:0,reach:9,verb:'BRAKES ON',label:'hold it there'}:null;}
  if(this.atBox)return null;const h=this.me.hands(),near=targets(this.save).filter(t=>t.thing.startsWith('mark:')?Math.hypot(t.x-h.x,t.z-h.z)<=TAPE.ring:inReach(this.me,t));near.sort((a,b)=>Math.hypot(a.x-h.x,a.z-h.z)-Math.hypot(b.x-h.x,b.z-h.z));return near[0]??null;
 }
 /** Everything that answers a finger, wanted now or not, with where it is in the picture. */
 private things():{thing:string;at:T.Vector3;want:boolean;t?:Target}[]{
  const s=this.save,out:{thing:string;at:T.Vector3;want:boolean;t?:Target}[]=[];if(this.atBox)return SOCKETS.map((q,i)=>({thing:'sock:'+q.id,at:socketSpot(i),want:true}));
  for(const t of targets(s))out.push({thing:t.thing,at:V(t.x,t.y,t.z),want:true,t});
  for(const {key,item} of itemsOf(this.plan)){const n=s.items[key];if(n.at==='stage'||n.at==='wait'||n.at==='mark')out.push({thing:'item:'+key,at:V(n.x,ITEM_SIZE[item.kind].h*.6,n.z),want:false});}
  for(const r of allRisers(this.plan)){const n=s.risers[r.id];for(const i of [0,1]){const c=castorSpot(r,n,i);out.push({thing:'brake:'+r.id+':'+i,at:V(c.x,.12,c.z),want:!!this.motion&&activeRiser(s)?.id===r.id});}}
  if(this.plan.mc)out.push({thing:'mc',at:V(MC.x,1.2,MC.z),want:false});if(s.oldSteps==='on'){const t=this.props.where('oldsteps');if(t)out.push({thing:'oldsteps',at:V(t.x,.8,t.z),want:false});}return out;
 }
 private tap(cx:number,cy:number){
  if(!this.active)return;this.manual();const b=this.view.getBoundingClientRect(),q=V();let best:{thing:string;d:number}|null=null;
  for(const o of this.things()){q.copy(o.at).project(this.camera);if(q.z>1||q.z<-1)continue;const d=Math.hypot((q.x*.5+.5)*b.width+b.left-cx,(-q.y*.5+.5)*b.height+b.top-cy)*(o.want?.75:1.15);if(d<(this.atBox?64:50)&&(!best||d<best.d))best={thing:o.thing,d};}
  if(best)this.reach(best.thing);else if(this.atBox)this.press('box','');
 }
 /** Touch a thing if it is in reach, or walk over to it and touch it then. */
 private reach(thing:string){
  const t=targets(this.save).find(q=>q.thing===thing),free=!t||this.motion||this.atBox||thing.startsWith('sock');this.pending=null;if(free){this.act(thing);return;}
  const mark=thing.startsWith('mark:');// Standing where it is going down: step round first.
  const h=this.me.hands(),land=landing(this.save,thing,h),clear=!land||pedestrianClear(this.me,walkable([land]),ELBOW);if(!mark&&clear&&inReach(this.me,t)){this.act(thing);return;}
  if(mark&&clear){if(Math.hypot(h.x-t.x,h.z-t.z)<=TAPE.spot){this.act(thing);return;}}
  const down=landing(this.save,thing),stand=standFor(this.me,t,this.around,mark?HANDS:undefined,down?walkable([down])[0]:null);if(!stand||!this.me.goTo(stand,t,this.around)){this.say('No way through to that from here.');return;}this.pending={thing,stand};
 }
 private act(thing:string,mate=false){
  const h=this.me.hands(),phase=this.save.phase,d=touch(this.save,thing,{x:h.x,z:h.z,moving:!!this.motion&&!this.motion.stopped}),tally=d.s.tally;if(d.box){if(!this.assistOn){this.atBox=true;this.cut=true;this.controls.resetLook();this.me.stop();this.hud();}return;}
  this.save=d.s;if(!d.ok){if(d.say){this.audio.play('invalid');this.say(d.say,4);}if(tally!==undefined)this.keep();return;}
  if(!mate&&errandOver(this.save,d.cue))this.errands++;
  if(thing.startsWith('sock'))this.atBox=false,this.cut=true;const n=SOUND[d.cue];if(n)this.hear(...n);if(d.cue==='signal')this.audio.play('place');if(d.good){this.audio.play('complete');this.voice.react(['placement.perfect']);}
  if(!mate||this.save.phase!==phase)this.say(d.say,4);if(d.cue==='go')this.go();if(this.save.phase==='result'&&phase!=='result')this.finish(d.cue==='go');else if(d.cue==='dead')this.voice.react(['mistake.close']);this.refresh();this.keep();this.hud();
 }
 /** Everyone is clear: the stage manager gives the go and the act walks on. */
 private go(){this.showing=0;if(!this.cast.called)this.cast.layout(this.save,this.plan);this.hear('venue.nye_crowd_cheer',.6);this.voice.react([crewLineAt('band-changeover','the-go')],{ending:true});}
 private finish(now:boolean){this.card=false;this.front();const r=score(this.save),i=this.save.shift-1;this.save.stars[i]=Math.max(this.save.stars[i],r.stars);this.save.tips[i]=Math.max(this.save.tips[i],r.tip);this.turn.off();this.assist=null;this.controls.clear();this.cut=true;this.audio.setMusicCue('menu');/* Maya has just called it when there was nothing to strip, so Jim keeps out of it. */if(!now)this.voice.enter('finale','reward.finish');}
 // ---- Play -----------------------------------------------------------------
 private step(dt:number){
  this.around=[...this.ground,...this.cast.standing,person('second',this.second.walk)];this.time+=dt;this.noteTime=Math.max(0,this.noteTime-dt);if(this.showing>=0)this.showing+=dt;if(!this.active)return;
  const s=this.save,r=activeRiser(s),raw=this.controls.read();let input:RiserInput={throttle:raw.throttle,steer:raw.steer,side:raw.shift??0,creep:raw.creep};
  if(this.showing<0){s.tally.time+=dt;if(!this.late&&s.tally.time>this.plan.seconds){this.late=true;this.say('Running late. It only costs you the tip.',4);this.voice.react(['gaffer.v3.shift.overtime']);this.hud();}}
  if(this.assistOn&&this.turn.over(String(this.errands))){this.assist=null;this.me.stop();this.hud();}
  if(this.assistOn){this.assist??=new ChangeAssist();const a=this.assist.next(dt,s,this.me,this.motion,this.solids,this.around,this.gripped);input=a.riser;if(a.lost){this.turn.off();this.assist=null;this.me.stop();this.say('The crew cannot find a clear way from here. Move it a little and ask again.',5);this.hud();}else if(a.touch)this.act(a.touch);}
  if(this.motion&&r){
   const m=this.motion;if(!this.gripped)input={throttle:0,steer:0,side:0};m.step(dt,input,this.solids);const n=this.save.risers[r.id];if(n.step==='rolling')Object.assign(n,{x:m.pose.x,z:m.pose.z,heading:m.pose.heading});
   for(const e of m.events)if(e.kind==='bump')this.bump(e.id,e.hit);m.events=[];
   // The player walks round to the back of it, takes hold, and stays there.
   this.walkUp.step(dt,this.me,pusherSpot(m.pose,r.body),m.pose.heading,[...this.around,...rollingRiser(s,r,m.pose)]);if(this.walkUp.there)this.gripped=true;this.roll(m);
  }else if(!this.atBox){
   const y=this.yaw+this.controls.look.yaw,c=Math.cos(y),n=Math.sin(y),want=this.assistOn?{x:0,z:0}:{x:input.throttle*n-input.steer*c,z:input.throttle*c+input.steer*n};if(Math.hypot(want.x,want.z)>.12)this.pending=null;
   this.me.step(dt,want,this.around,s.hold?PACE.load[s.hold.kind]:1);
   if(this.pending&&!this.assistOn){const p=this.pending,t=targets(this.save).find(q=>q.thing===p.thing);if(!t||!this.me.route)this.pending=null;else if(t.thing.startsWith('mark:')?this.me.arrived&&this.me.facing:inReach(this.me,t)&&(this.me.facing||!this.me.busy)){this.pending=null;this.me.stop();this.act(t.thing);}}
  }
  const brake=this.second.step(dt,s,this.motion?.pose??null,[...this.ground,...this.cast.standing,person('me',this.me)]);if(brake)this.act(brake,true);if((this.keepIn-=dt)<=0){this.keepIn=1;this.keep();}
 }
 private bump(id:string,hit:number){if(hit<.12)return;this.save.tally.bumps++;this.keep();this.hear(id.startsWith('case')||id.startsWith('item')?'kit.flight_case_1':'kit.steeldeck_1',.85);this.say(id.startsWith('case')?'You have clipped the cases. Ease back and go round.':id.startsWith('riser')?'That is the other riser. Ease back.':id==='edge'?'That is the edge of the stage. Back away.':id.startsWith('leg')?'Clipped the way through. Ease back and line up.':id.startsWith('item')?'Mind the front line.':'Careful. Ease back from it.',3.6);this.voice.react([id.startsWith('case')?'gaffer.reaction.cases':'mistake.bump']);}
 private roll(m:RiserMotion){const v=m.speed;if(v>.04&&!this.loop)this.loop=this.audio.startYardLoop('kit.castors_rough',{volume:.01,rate:.8,fadeIn:.1});this.loop?.setVolume(clamp(v*.6,0,.6));this.loop?.setRate(.72+v*.28);if(v<=.02&&this.loop){this.loop.stop();this.loop=null;}}

 // ---- What the player is told ------------------------------------------------
 private guide(){
  const s=this.save,h=s.hold,r=activeRiser(s),items=itemsOf(this.plan);
  if(this.atBox&&h?.kind==='lead')return 'Tap '+socketName(items.find(o=>o.key===h.id)!.item.socket)+' for the '+items.find(o=>o.key===h.id)!.item.name+'.';
  if(h?.kind==='item'){const o=items.find(q=>q.key===h.id)!;return o.act==='clear'?'Take it to the open '+targets(s)[0].label+'.':'Set the '+o.item.name+' down on its green cross.';}
  if(h?.kind==='lead')return 'Walk the lead back to the stage box.';if(h?.kind==='steps')return h.id==='old'?'Steps over by the back wall.':'Steps back against the riser.';if(h?.kind==='skirt')return 'Walk the skirt along to the far corner.';if(h?.kind==='piece')return 'Take it to the open '+targets(s)[0].label+'.';
  if(r){const n=s.risers[r.id];if(n.step==='locked')return !n.brakes[0]&&!n.brakes[1]?'Hold on. The far brakes are coming off.':(s.phase==='off'?'Front line is clear. ':'')+'Take the brakes off the '+r.name+'.';if(n.step==='braking')return 'Brakes on, all four.';
   const m=riserMiss(r,this.motion?.pose??n);if(m.inside)return r.bay?'In the bay. Stop it there and put the brakes on.':m.off<.07&&m.yaw<.035?'Dead on. Stop it there and put the brakes on.':'On the marks. Ease it square, then brakes on.';
   return r.bay?'Push it through into the wing and park it in the yellow bay.':m.off<1.6?'Nearly there. Creep, and try VIEW from above.':'Bring the '+r.name+' on to the green marks.';}
  if(s.phase==='clear')return this.showing<0&&s.tally.time<6?'Front line first. Tap a mic to unplug it.':'Unplug it, then carry it to its case.';if(s.phase==='on')return targets(s)[0]?.thing.startsWith('skirt')?'Brakes are on. Fit the black skirt along the front.':'Bring the steps back to the riser.';
  if(s.phase==='set')return 'Set and plug the front line from the green crosses.';const c=calling(s);if(c)return 'Line check: “'+socketName(c.socket)+', please.” Tap the '+c.name+'.';if(s.phase==='stand')return 'Everyone clear. Get into the wing.';if(s.phase==='strip')return 'They are on. Strip the old riser into its cases.';return '';
 }
 private readout(){
  const s=this.save,out:string[]=[],r=activeRiser(s);if(this.motion&&r){const m=riserMiss(r,this.motion.pose);out.push(Math.abs(this.motion.speed).toFixed(1)+' m/s');if(m.off<2.5&&!r.bay)out.push(Math.round(m.off*100)+' cm',Math.round(m.yaw*57.3)+'°');}
  else if(s.hold?.kind==='item'){const t=targets(s)[0],h=this.me.hands();if(t?.thing.startsWith('mark:')){const d=Math.hypot(h.x-t.x,h.z-t.z);if(d<1.5)out.push(Math.round(d*100)+' cm OFF');}}
  if(this.showing<0){const left=this.plan.seconds-s.tally.time;out.push(left>0?'GO IN '+clock(left):'LATE '+clock(-left));}else out.push('SHOW ON');return out.map(t=>'<span>'+t+'</span>').join(' ');
 }
 private hud(){
  const d=this.root.dataset,q=<E extends HTMLElement>(s:string)=>this.root.querySelector<E>(s)!,s=this.save;d.phase=s.phase;d.shift=String(s.shift);d.driving=String(this.active);d.assist=String(this.assistOn);d.mode=this.motion?'push':this.atBox?'box':'walk';d.view=this.viewMode;d.sound=this.soundOpen?'open':'';d.late=String(this.late&&this.showing<0);
  q('.pt-drive').hidden=!this.active;q('.pt-head [data-pt=view]').hidden=!this.active;q('.pt-mid [data-pt=creep]').setAttribute('aria-pressed',String(this.controls.creep));this.turn.draw(this.root);q('.pt-sound').hidden=!this.soundOpen;q('.pt-head [data-pt=sound]').setAttribute('aria-expanded',String(this.soundOpen));
  const card=q('.sl-card'),result=s.phase==='result',show=s.phase==='brief'||result&&this.card;card.hidden=!show;q('.pt-step').hidden=!this.active;d.card=show?s.phase:'';if(!show)return;const p=this.plan;
  if(result){const r=score(s);setHtml(card,'<p class="sl-stars" role="img" aria-label="'+r.stars+' of 3 stars">'+STARS(r.stars)+'</p><h3>'+r.total+' points</h3><p class="co-tip">'+(r.late?'Ran '+r.late+' s late. Tip £'+r.tip:'On time. Tip £'+r.tip)+'</p><ul>'+(r.lines.length?r.lines.map(l=>'<li><span>'+l.text+'</span><b>'+l.points+'</b></li>').join(''):'<li><span>Square, tight and not a scratch.</span></li>')+'</ul><div>'+(s.shift<3?'<button type="button" class="main" data-sl="next">Shift '+(s.shift+1)+'</button>':'')+'<button type="button" data-sl="again">Do it again</button>'+photoButton('Band Changeover')+'<button type="button" data-sl="leave">Jobs</button></div>');}
  else setHtml(card,'<div class="sl-tabs" role="group" aria-label="Shift">'+SHIFTS.map(o=>{const open=unlocked(s,o.id);return '<button type="button" data-sl="shift" data-value="'+o.id+'" aria-pressed="'+(o.id===this.pick)+'"'+(open?'':' disabled')+' aria-label="Shift '+o.id+', '+(open?s.stars[o.id-1]+' of 3 stars':'finish shift '+(o.id-1)+' first')+'">Shift '+o.id+'<small>'+(open?STARS(s.stars[o.id-1]):'Locked')+'</small></button>';}).join('')+'</div><h3>'+p.name+'</h3><p>'+p.brief+'</p><table class="co-order" aria-label="Running order"><tbody><tr><td>'+p.board.start+'</td><td>'+actName(p.off)+'</td><td>off</td></tr><tr><td>'+p.board.end+'</td><td>'+actName(p.on)+'</td><td>on</td></tr></tbody></table><div><button type="button" class="main" data-sl="start">Start</button></div>');
 }
 // ---- Picture ----------------------------------------------------------------
 private resize(){if(this.dead)return;const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(this.quality.ratio);this.renderer.setSize(w,h,false);}
 private shot(dt:number):Shot{
  const tall=this.camera.aspect<.8,look=this.controls.look,s=this.save;
  if(s.phase==='brief'){const a=this.reduced?.3:Math.sin(this.time*.12);return {eye:V(-4.4+a,tall?4.2:3.1,tall?-5:-5.1),target:V(tall?.4:1.6,tall?-.7:.5,6),fov:tall?66:52};}
  if(s.phase==='result'){const near=this.frontShot(tall);if(near)return near;const a=this.reduced?0:Math.sin(this.showing*.13);return tall?{eye:V(a*1.6,3,12.6),target:V(0,-1.3,-2),fov:56}:{eye:V(-2.5+a*2,2.7,10),target:V(1.4,.7,-2),fov:50};}
  if(this.atBox)return {eye:V(BOX.x,tall?1.62:1.3,BOX.z+(tall?1.02:.72)),target:V(BOX.x,tall?.42:.53,BOX.z+(tall?.1:.02)),fov:tall?57:44};
  const r=activeRiser(s),m=this.motion;let yaw:number,f:T.Vector3;
  if(m&&r){yaw=m.pose.heading;f=V(m.pose.x,.9,m.pose.z);this.yaw=yaw;
   if(this.viewMode==='high'){const to=riserMiss(r,m.pose).off<4?at({x:m.pose.x,z:m.pose.z,heading:0},(r.to.x-m.pose.x)*.35,(r.to.z-m.pose.z)*.35):at(m.pose,0,1.2);return {eye:V(to.x-Math.sin(yaw)*1.4,(tall?12:9.2)*look.zoom,to.z-Math.cos(yaw)*1.4),target:V(to.x,0,to.z),fov:46};}
   if(this.viewMode==='side'){const e=at(m.pose,-(r.body.hx+(tall?3.2:2.7)*look.zoom),-r.body.hz*.4),t=at(m.pose,0,r.body.hz+.5);return {eye:V(e.x,2.1+look.pitch,e.z),target:V(t.x,.3,t.z),fov:tall?66:54};}
   const d=(tall?5.6:4.9)*look.zoom+r.body.hz-1,h=yaw+Math.PI+look.yaw+.22,e=clamp(.62+look.pitch,.1,1.35);return {eye:V(f.x+Math.sin(h)*d*Math.cos(e),f.y+Math.sin(e)*d+.5,f.z+Math.cos(h)*d*Math.cos(e)),target:V(f.x+Math.sin(yaw)*1.5,.3,f.z+Math.cos(yaw)*1.5),fov:tall?62:52};}
  // On foot: out towards the crowd on stage, back towards the stage from the wing, and in line with a riser about to go.
  const next=this.nearest(),far=next?Math.hypot(next.x-this.me.x,next.z-this.me.z):0;
  // Fitting the skirt is seen from the front, with both ends of the riser in the picture.
  const cloth=next?.thing.startsWith('skirt')&&this.viewMode!=='high'&&(s.hold||far<3.2)?this.plan.risersOn.find(q=>q.id===next.thing.split(':')[1]):null;
  if(cloth){const n=s.risers[cloth.id],z=n.z+cloth.body.hx;this.yaw=this.sight=Math.PI;return {eye:V(n.x+.4,2.4,z+(tall?5.3:3.8)*look.zoom),target:V(n.x,.55,z),fov:tall?68:52};}const sight=this.leading.sight(this.me);if(sight!==null)this.sight=sight;
  const wing=this.me.x>7,face=this.sight!==null?this.sight:r&&Math.hypot(s.risers[r.id].x-this.me.x,s.risers[r.id].z-this.me.z)<4.5?s.risers[r.id].heading:wing?-Math.PI/2:0,turn=wrapAngle(face-this.yaw);this.yaw=this.cut?face:wrapAngle(this.yaw+clamp(turn,-dt*2.2,dt*2.2)*Math.min(1,Math.abs(turn)*2+.05));yaw=this.yaw;f=V(this.me.x,1.05,this.me.z);const over=this.viewMode==='high'?0:.42;f.x-=Math.cos(yaw)*over;f.z+=Math.sin(yaw)*over;
  if(this.viewMode==='high'){const u=next?Math.min(far,7):0,mx=f.x+Math.sin(yaw)*u*.5,mz=f.z+Math.cos(yaw)*u*.5;return {eye:V(mx-Math.sin(yaw)*1.6,((tall?10:7.8)+u*(tall?.55:.9))*look.zoom,mz-Math.cos(yaw)*1.6),target:V(mx,0,mz),fov:52};}
  const low=this.viewMode==='side',d=(tall?4.5:3.9)*look.zoom*(low?.72:1),h=yaw+Math.PI+look.yaw+(low?.5:0),e=clamp((low?.2:.42)+look.pitch,.05,1.35);return {eye:V(f.x+Math.sin(h)*d*Math.cos(e),f.y+Math.sin(e)*d+.35,f.z+Math.cos(h)*d*Math.cos(e)),target:V(f.x+Math.sin(yaw)*1.3,.75,f.z+Math.cos(yaw)*1.3),fov:tall?62:52};
 }
 /** With the DJ as they come down to the front. Null while it is the whole stage. */
 private frontShot(tall:boolean):Shot|null{
  if(this.card||this.last>=0||this.end.stage==='waiting'||!this.cast.people.skin(WHO.front))return null;const p=this.cast.front.actors[0].root.position;if(p.x>OUT)return null;const far=this.end.here?0:clamp(Math.hypot(p.x-FRONT.x,p.z-FRONT.z)/4,0,1);
  return {eye:V(FRONT_EYE.x,1.62,FRONT_EYE.z),target:V(p.x,(tall?1.22:1.3)-far*.12,p.z),fov:(tall?42:34)+far*(tall?10:8)};
 }
 /** The act get to their places and play; then the DJ comes down to the front of them, and then it is their show. */
 private ending(dt:number){
  const t=this.end;this.ended+=dt;if(t.stage==='waiting'&&this.ended>(this.reduced?0:WATCH)){
   if(this.cast.playing){const way=pedestrianRoute(FROM,FRONT,[...this.ground,...this.cast.standing,person('me',this.me),person('second',this.second.walk)]);if(way&&way.length>1){this.walkOn.round(way);t.start();}else this.enough();}else if(this.ended>PATIENCE)this.enough();}
  t.update(dt);if(this.last>=0)this.last+=dt;else if(t.over||t.stage==='thumbs up'&&t.wait>THUMB_SHOT){this.last=0;this.cut=true;this.hear('venue.nye_crowd_cheer',.5);}if(this.last>SHOW)this.enough();
 }
 private frame(dt:number){
  const v=this.shot(dt),e=v.eye;if(this.active&&!this.atBox){const over=Math.max(0,STAGE.x0+.3-e.x,e.x-WING.x1+.3,STAGE.z0+.35-e.z);if(over>0){e.x=clamp(e.x,STAGE.x0+.3,WING.x1-.3);e.z=Math.max(e.z,STAGE.z0+.35);e.y+=over*.7;}if(this.viewMode!=='high'){const back=besideDrape(e,this.motion?this.motion.pose:this.me);e.x=back.x;e.y+=back.up;const by=besideTower(e,this.motion?this.motion.pose:this.me);e.x=by.x;e.z=by.z;e.y+=by.up;e.y=Math.min(e.y,5.6);}}
  if(!this.controls.looking&&Math.max(this.wanted.eye.distanceTo(e),this.wanted.target.distanceTo(v.target))>NEW_SHOT)this.cut=true;this.wanted.eye.copy(e);this.wanted.target.copy(v.target);const k=this.cut||this.reduced&&!this.active?1:1-Math.exp(-dt*6);this.cut=false;this.eye.lerp(e,k);this.target.lerp(v.target,k);this.camera.position.copy(this.eye);this.camera.up.set(0,1,0);if(this.viewMode==='high'&&this.active&&!this.atBox)this.camera.up.set(Math.sin(this.yaw),.02,Math.cos(this.yaw)).normalize();this.camera.lookAt(this.target);if(Math.abs(this.camera.fov-v.fov)>.02){this.camera.fov=lerp(this.camera.fov,v.fov,k);this.camera.updateProjectionMatrix();}
 }
 private pointer(){
  const s=this.save,r=activeRiser(s),w=this.view.clientWidth,h=this.view.clientHeight;if(!this.active||this.atBox){this.way.hide();return;}
  if(this.motion&&r){const m=riserMiss(r,this.motion.pose);if(m.inside)this.way.hide();else this.way.show(r.to,(r.bay?'Bay · ':'Marks · ')+m.off.toFixed(1)+' m',this.camera,w,h);return;}
  const t=this.leading.target,g=this.leading.lead;if(!t||!g||this.ready()){this.way.hide();return;}
  // Clear of the crew buttons and the words above them, and sideways of the clock.
  this.way.show(g,t.label[0].toUpperCase()+t.label.slice(1)+' · '+Math.max(1,Math.round(g.left))+' m',this.camera,w,h,0,{me:this.me,thing:{x:t.x,z:t.z,...(t.thing.startsWith('mark')||t.thing.startsWith('brake')?{half:.2,top:.25}:{half:.4,top:Math.min(1.5,t.y+.3)})},last:g.last,clear:w<h?[{x0:0,y0:0,x1:w,y1:168}]:[{x0:0,y0:0,x1:392,y1:102},{x0:w-92,y0:h*.52,x1:w,y1:h}]});
 }
 /** Light up what is wanted next, and show where a carried thing would land. */
 private hints(){
  const list=this.active&&!this.motion&&!this.atBox?targets(this.save).slice(0,12):[],m=new T.Matrix4(),q=new T.Quaternion(),pulse=this.reduced?1:1+.07*Math.sin(this.time*5);
  list.forEach((t,i)=>{const flat=t.y<.05,size=(t.thing.startsWith('brake')?.2:t.thing.startsWith('steps')||t.thing.startsWith('oldsteps')?.62:flat?.34:t.thing.startsWith('piece')||t.thing.startsWith('skirt')?.001:.46)*pulse,top=t.thing.startsWith('brake')?.42:t.thing.startsWith('piece')?t.y+.55:t.thing.startsWith('item:')?t.y/.6+.28:t.y+.62;m.compose(V(t.x,.014,t.z),q,V(size,1,size));this.rings.setMatrixAt(i,m);m.compose(V(t.x,top+(this.reduced?0:.05*Math.sin(this.time*4+i)),t.z),q,V(1,1,1));this.arrows.setMatrixAt(i,m);});
  this.rings.count=this.arrows.count=list.length;this.rings.instanceMatrix.needsUpdate=this.arrows.instanceMatrix.needsUpdate=true;
  const t=list.find(o=>o.thing.startsWith('mark:')),h=this.me.hands(),d=t?Math.hypot(h.x-t.x,h.z-t.z):9;this.ghost.visible=d<1.4;if(t&&d<1.4){this.ghost.position.set(h.x,.02,h.z);this.ghost.scale.setScalar(.24);(this.ghost.material as T.MeshBasicMaterial).color.set(d<=TAPE.spot?0x5df08a:d<=TAPE.ring?0xffce49:0xff8a5c);}
 }
 private people(dt:number){
  const s=this.save,[a,b]=this.cast.crew.actors,h=this.me.hands();this.cast.gait.dt=dt;const r=activeRiser(s),m=this.motion;a.root.position.set(this.me.x,0,this.me.z);a.root.rotation.y=this.me.heading;b.root.position.set(this.second.walk.x,0,this.second.walk.z);b.root.rotation.y=this.second.walk.heading;
  const item=s.hold?.kind==='item'?itemsOf(this.plan).find(o=>o.key===s.hold!.id)!.item.kind:null,own={x:this.me.x,z:this.me.z,heading:this.me.heading},hands=holdHands(s.hold?.kind??null,item,own);this.grip+=((hands||m?1:0)-this.grip)*Math.min(1,dt*7);
  {const k=this.cast.people.skin(WHO.me);if(k)k.wheels=!!m&&!!r&&this.gripped;}
  if(m&&r){const y=r.load==='cart'?1.02:DECK.h-.03,p=m.pose,edge=(x:number,z:number)=>{const q=at(p,x,z);return V(q.x,y,q.z);},push=clamp(this.controls.read().throttle||(m.speed>.2?.6:0),-1,1);/* Hands go on once they are there, not while they are still walking round. */if(this.gripped)this.cast.hold(a,[edge(PUSHER.x+.2,-r.body.hz),edge(PUSHER.x-.2,-r.body.hz)],.12,this.grip,.1+.1*Math.abs(push));else this.cast.hold(a,null);
   const l=(this.second.walk.x-p.x)*Math.cos(p.heading)-(this.second.walk.z-p.z)*Math.sin(p.heading),f=(this.second.walk.x-p.x)*Math.sin(p.heading)+(this.second.walk.z-p.z)*Math.cos(p.heading),back=f<-r.body.hz;const near=back?Math.abs(l)<r.body.hx&&-f-r.body.hz<.75:Math.abs(f)<r.body.hz&&Math.abs(l)-r.body.hx<.75;this.cast.hold(b,near?back?[edge(l+.2,-r.body.hz),edge(l-.2,-r.body.hz)]:[edge(Math.sign(l)*r.body.hx,f+.2),edge(Math.sign(l)*r.body.hx,f-.1)]:null,.06,1);}
  else{const t=this.ready(),low=t?.thing.startsWith('brake')?.8:0;this.crouch+=(low-this.crouch)*Math.min(1,dt*6);this.cast.hold(a,hands,s.hold?.06:this.crouch,this.grip);const n=r&&s.risers[r.id],kneel=n&&this.second.kneeling?.85:0;this.mateLow+=(kneel-this.mateLow)*Math.min(1,dt*6);this.cast.hold(b,null,this.mateLow);}
  this.wrist.set(h.x,.9,h.z);this.cast.cue(dt,this.showing>=0&&this.showing<4);
 }
 /** What the pointer is on: the camera swings gently round to the way there. */
 private leading=new StagePointer();private nearest(){return this.leading.target;}private sight:number|null=null;
 private crouch=0;private mateLow=0;
 update(_dt:number,raw=_dt){
  if(this.dead||document.hidden||!Number.isFinite(raw))return;const total=clamp(raw,0,.3),gone=this.turn.run(total,d=>{this.step(d);return !this.dead;});if(this.dead)return;
  const s=this.save,h=this.me.hands(),r=activeRiser(s),bodies=s.phase==='result'?total:gone;this.people(bodies);const lid=this.props.sync(total,s,{...h,heading:this.me.heading},this.motion&&r?{id:r.id,pose:this.motion.pose}:null,this.wrist);this.venue.openLid(lid);this.venue.sockets(this.props.used(s),calling(s)?.socket??null,this.time);
  const on=this.showing>=0;this.light+=((on?1:0)-this.light)*Math.min(1,total*1.2);this.venue.light(this.light);this.fx.update(Math.max(0,this.showing),on?Math.min(1,this.showing/3)*(s.shift===1?.35:s.shift===2?.8:1):0);if(on)this.cast.show(total,this.time,[...this.ground,person('me',this.me),person('second',this.second.walk)],this.showing>50&&!this.told.has('act'),this.reduced);if(on)this.told.add('act');else if(s.phase==='stand'){if(!this.cast.called)this.cast.layout(s,this.plan);this.cast.ready(this.time,this.reduced);}
  if(s.phase==='result')this.ending(total);this.skipper.shown=s.phase==='result'&&!this.card;this.cast.people.update(total,this.camera,this.view.clientHeight,bodies);this.venue.step(total,this.camera.position,s.phase==='result'?{x:0,z:0}:this.me);
  const words=this.noteTime>0?this.note:this.guide();if(words!==this.words){this.words=words;this.root.querySelector('.pt-step')!.textContent=words;}if(this.soundOpen)placeSoundPanel(this.root);
  const t=this.active&&!this.assistOn?this.ready():null,key=t?t.verb+'|'+t.label:'';if(key!==this.actKey){this.actKey=key;const b=this.root.querySelector<HTMLElement>('.co-act')!;b.hidden=!t;if(t){b.children[0].textContent=t.verb;b.children[1].textContent=t.label;}}
  this.leading.look(total,this.active&&!this.motion&&!this.atBox?targets(this.save):[],this.me,[...this.ground,...this.cast.standing],this.second.walk,person('second',this.second.walk));this.hints();this.frame(total);this.pointer();this.quality.frame();this.renderer.render(this.scene,this.camera);this.calls=this.renderer.info.render.calls;this.root.dataset.rendered='true';
  // Told once the picture is drawn, or a slow phone's readers get where things were a picture ago.
  if((this.publish-=total)<=0){this.publish=.05;this.tell();}
 }
 /** What the scene says about itself, for tests and for screen readers' tools. */
 private tell(){
  const d=this.root.dataset,s=this.save,p=this.motion?.pose,f=(...n:number[])=>n.map(v=>v.toFixed(3)).join(',');d.me=f(this.me.x,this.me.z,this.me.heading);d.yaw=this.yaw.toFixed(3);const lead=this.leading.lead;d.lead=lead?f(lead.x,lead.z):'';d.riser=p?f(p.x,p.z,p.heading,p.vx,p.vz,p.turn,p.castor):'';d.grip=String(this.gripped);d.active=activeRiser(s)?.id??'';d.hold=s.hold?s.hold.kind+' '+s.hold.id:'';d.targets=targets(s).map(t=>t.thing).join(' ');d.tally=[s.tally.bumps,s.tally.mc,s.tally.patch,s.tally.calls,Math.round(s.tally.time)].join(',');d.calls=String(this.calls);d.tris=String(this.renderer.info.render.triangles);d.showing=this.showing.toFixed(1);d.going=this.pending?.thing??'';d.ending=this.end.stage;d.people=String(Object.values(WHO).filter(w=>this.cast.people.skin(w)).length);
  const b=this.view.getBoundingClientRect(),q=V();d.spots=this.active?this.things().filter(o=>o.want).map(o=>{q.copy(o.at).project(this.camera);return o.thing+'@'+Math.round((q.x*.5+.5)*b.width)+','+Math.round((-q.y*.5+.5)*b.height)+(Math.abs(q.z)>1?'!':'');}).join(' '):'';
  if(this.active){const g=this.readout();if(g!==this.gauge){this.gauge=g;this.root.querySelector('.pt-gauge')!.innerHTML=g;}}
 }
 destroy(){
  if(this.dead)return;this.dead=true;this.end.dispose();this.voice.destroy();this.abort.abort();this.observer.disconnect();this.loop?.stop();this.audio.stopAllYard({fade:.15});this.audio.setAmbience(null,{fade:.4});this.audio.setMusicCue('menu');
  this.quality.end();this.fx.dispose();this.cast.dispose();this.props.dispose();this.venue.dispose();this.stock.dispose();for(const m of [this.rings,this.arrows,this.ghost]){m.geometry.dispose();(m.material as T.Material).dispose();}this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}

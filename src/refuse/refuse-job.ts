import {ChapterVoice} from '../game/chapter-voice';
import {ALL_GAFFER_CUES,type AudioEngine} from '../game/audio';
import {HAND_PAD,HandStick} from '../nye/hand-drive';
import {DRIVE_PAD,DriveControls} from '../plant/drive-controls';
import {PanelGlass} from '../venues/panel-glass';
import {afterSceneShell,sceneLoading} from '../render/scene-performance';
import {crewCue} from '../game/crew-speakers';
import {SkipEnding} from '../ui/skip-ending';
import {crewBar,crewSpeed,nextCrewSpeed} from '../ui/crew-bar';
import {drawing} from './refuse-drawing';
import {SHIFTS,STAGES,stageAt} from './refuse-plan';
import type {LorryView,RefuseScene} from './refuse-scene';
import {IDLE,type SimEvent} from './refuse-sim';
import {CHOOSE,COMPLETE,bagCount,finishTask,initialRefuse,isOpen,loadRefuse,planOf,putLorry,saveRefuse,stageOf,startShift,tasksNow} from './refuse-state';
import '../venues/venue-job.css';
import '../nye/riverside.css';
import '../nye/stadium-pyro.css';
import '../plant/drive-controls.css';
import '../toilets/toilet.css';
import './refuse.css';
/** The Rubbish Round's screen. On foot it is the crew jobs' stick and hold button;
 * in the lorry the driving stick; on the lift only the lever, big, under one thumb. */
const PAD=DRIVE_PAD.replace(/<div class="pt-mast pt-trim".*?<\/div>/,'').replace(/<button[^>]*data-pt="assist".*?<\/button>/,'').replace('<p class="pt-gauge" aria-live="off"></p>','').replace('Fork lift lever','Bin lift lever').replace('Raise forks','Raise the bin').replace('Lower forks','Bring the bin down').replace('LIFT<kbd>','UP<kbd>').replace('LOWER<kbd>','DOWN<kbd>');
const VIEWS:readonly LorryView[]=['behind','left','right','top'],VIEW_NAME:Record<LorryView,string>={behind:'View: behind',left:'View: left side',right:'View: right side',top:'View: from above'};
const HOW:Record<string,string>={bin:'Walk up to the bin and stop on the tape.',big:'Take the bag round to the big bin. Mind the punters.',push:'Heavy, and it swings. Steady up to the hooks.',drive:'Pull past the bins first, then back in.',away:'Out on to the road and away.',lever:'Lever up to raise and tip. Shake it, then bring it down gently.'};
const HOLD:Record<string,string>={'TIE IT':'Hold the button to pull it up and tie it.','NEW BAG':'Hold the button to fit the new bag.','CLEAR UP':'It spilled. Hold the button to clear up and fit the new bag.','DROP IT IN':'Hold the button: lid up, bag in.'};
const words=(event:string)=>ALL_GAFFER_CUES.find(c=>c.event===event)?.caption??'';
const YARD=['kit.castors_rough','kit.curtain_slide','kit.strap_pull','kit.drape_drop','kit.truss_pin','kit.barrier_2','kit.cable_trunk_2','kit.flight_case_1','machine.air_brake','machine.artic_idle','machine.artic_pull','machine.artic_horn','machine.reverse_beep','machine.tail_lift','machine.lift_stop','machine.hydraulic_release','machine.winch'] as const;
type Loop=ReturnType<AudioEngine['startYardLoop']>;
export class RefuseJob{
 readonly root=document.createElement('section');private readonly voice:ChapterVoice;private scene?:RefuseScene;private state=loadRefuse();private readonly ac=new AbortController();private readonly stick:HandStick;private readonly pad:DriveControls;private readonly skipper:SkipEnding;private speaker='JIM';
 private dead=false;private said='';private message='';private messageAt=0;private last=0;private key='';private toldFor='';private savedAt=0;private readonly loops=new Map<string,Loop>();private ambience='';
 constructor(host:HTMLElement,private readonly audio:AudioEngine,private readonly options:{onExit:()=>void;onShow:(live:boolean)=>void}){
  this.root.className='vt-job rv-job sp-job tc-job rr-job';this.root.dataset.testid='rubbish-round-job';
  this.root.innerHTML='<header class="vt-head"><div><small>FESTIVAL SITE · CLEANERS</small><h2>Rubbish Round</h2></div><button data-rv="exit">Save &amp; exit</button></header><main class="vt-body rv-body"><div class="vt-view rv-view"><button class="rv-look" data-rv="overview" aria-pressed="false">See it all</button></div><aside class="vt-panel rv-panel sp-panel"><div class="rv-steps"><span data-rv-text="step"></span><i><b data-rv-text="bar"></b></i></div><h3 data-rv-text="title"></h3><p data-rv-text="brief"></p><p class="rv-jim" aria-live="polite"><b data-rv-text="speaker">JIM</b><span data-rv-text="caption"></span></p><div class="rv-controls" data-rv-text="controls"></div><p class="rv-message" data-rv-text="message" aria-live="polite"></p><footer><small>Made-up game job. Not a real procedure.</small><button data-rv="restart">Restart</button></footer></aside></main><div class="tc-read" hidden><b></b><small></small></div>'+PAD;
  host.append(this.root);document.body.classList.add('has-vt-job');this.voice=new ChapterVoice(audio,{hidden:true,textContent:''});void audio.preloadYard([...YARD]).catch(()=>{});
  const on={signal:this.ac.signal},view=this.view(),full=()=>!!this.scene&&!this.scene.isOverview&&(this.you?.mode==='drive'||this.you?.mode==='lever');this.stick=new HandStick(this.root,this.ac.signal,()=>!!this.you&&!full());
  new PanelGlass(this.root,{live:d=>d.mode==='foot'&&!!d.stage&&!['choose','complete'].includes(d.stage),play:'.rv-controls',words:'.rv-steps,h3,p[data-rv-text=brief],.rv-jim',notes:'.rv-message',crew:true},this.ac.signal);this.pad=new DriveControls(this.root,view,view,this.ac.signal,{driving:full,manual:()=>this.takeOver(),press:act=>this.press(act),escape:()=>this.act('exit',''),leaving:()=>saveRefuse(this.state)});
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-rv]');if(b&&!b.disabled)this.act(b.dataset.rv!,b.dataset.id??'');},on);
  let from=0,drag=-1;view.addEventListener('pointerdown',e=>{if((e.target as HTMLElement).closest('button')||this.you?.mode==='drive'&&!this.scene?.isOverview)return;drag=e.pointerId;from=e.clientX;},on);window.addEventListener('pointermove',e=>{if(e.pointerId!==drag)return;this.scene?.orbit((from-e.clientX)*.005);from=e.clientX;},on);for(const end of ['pointerup','pointercancel'] as const)window.addEventListener(end,e=>{if(e.pointerId===drag)drag=-1;},on);
  this.skipper=new SkipEnding(view,()=>{this.scene?.skip();this.render();});this.render();void afterSceneShell().then(()=>this.open());
 }
 private get you(){return this.scene?.sim.you??null;}
 private view(){return this.root.querySelector<HTMLElement>('.rv-view')!;}
 private text(name:string){return this.root.querySelector<HTMLElement>('[data-rv-text="'+name+'"]')!;}
 private async open(){
  if(this.dead)return;const view=this.view(),loading=sceneLoading(view);
  try{const {RefuseScene}=await import('./refuse-scene'),scene=await RefuseScene.create(view,this.state,this.audio);if(this.dead){scene.destroy();return;}this.scene=scene;const sim=scene.sim;scene.onFrame=()=>this.frame();sim.onEvent=e=>this.event(e);sim.onDone=(id,byHand)=>this.landed(id,byHand);sim.onLorry=(p,bang)=>{this.state=putLorry({...this.state,bang:this.state.bang+Number(bang)},p);};loading.remove();this.arrive();this.render();}
  catch(error){console.error('Rubbish round could not load',error);loading.textContent='The job could not load. Save & exit, then open it again.';}
 }
 private close(){this.quiet();this.scene?.destroy();this.scene=undefined;this.message='';this.key='';this.toldFor='';this.voice.reset();}
 private get live(){return !!stageOf(this.state);}
 // ---- sound ----------------------------------------------------------------
 private say(event:string){this.speaker='JIM';this.said=words(event);this.voice.enter(event+':'+(++this.last),event);}
 private sound(id:typeof YARD[number],volume=.6,rate=1){void this.audio.playYard(id,{volume,rate,fallback:null}).catch(()=>{});}
 /** A running sound, on for as long as it is asked for each frame. */
 private loop(id:typeof YARD[number],on:boolean,volume=.4,rate=1){const l=this.loops.get(id);if(on&&!l)this.loops.set(id,this.audio.startYardLoop(id,{volume,rate,fadeIn:.12}));else if(on&&l){l.setVolume(volume);l.setRate(rate);}else if(!on&&l){l.stop(.18);this.loops.delete(id);}}
 private quiet(){for(const l of this.loops.values())l.stop(.1);this.loops.clear();}
 private place(id:string){if(this.ambience===id)return;this.ambience=id;this.audio.setAmbience(id||null,{fade:1.4,volume:.7});}
 private hear(){
  const sim=this.scene!.sim,y=sim.you,p=sim.lorry.pose,moving=Math.abs(p.speed),near=sim.lorryHere?1:0;this.place(sim.showOn?'venue.festival':'venue.night_yard');
  const pushed=sim.big.some(b=>b.where==='moving')?Math.max(...sim.people.filter(a=>a.with).map(a=>a.speed),0):0;this.loop('kit.castors_rough',pushed>.1,Math.min(.5,.18+pushed*.2),.85+pushed*.12);
  this.loop('machine.artic_idle',!!near&&moving<.25,.26);this.loop('machine.artic_pull',!!near&&moving>=.25,.3+Math.min(.2,moving*.05),.8+moving*.06);this.loop('machine.reverse_beep',!!near&&p.speed<-.12,.3);
  this.loop('machine.tail_lift',Math.abs(sim.lift.v)>.02&&!!sim.big.find(b=>b.where==='lift'),.45,.8+Math.abs(sim.lift.v)*1.6);this.loop('machine.winch',sim.packing!==null,.34,.8);
  const held=y?.press!=null&&this.stick.read().spray;this.loop('kit.strap_pull',held&&y!.verb==='TIE IT',.3,1.3);
 }
 private tell(text:string){if(!text)return;this.message=text;this.messageAt=performance.now();}
 private arrive(){
  const stage=stageOf(this.state);if(stage){if(stage.voice)this.say(stage.voice);else this.said=stage.caption;}
  else if(this.state.stage===COMPLETE)this.say(this.state.knocks||this.state.spills?'gaffer.reaction.teabreak':'gaffer.reaction.clean');else this.said='Show’s on, bins are filling. Somebody’s got to keep on top of it.';
 }
 // ---- every frame ------------------------------------------------------------
 private frame(){
  const scene=this.scene;if(!scene)return;const sim=scene.sim,y=sim.you;if(this.message&&performance.now()-this.messageAt>6500){this.message='';this.render();}
  if(!this.live){this.quiet();this.skipper.shown=this.state.stage===COMPLETE&&!scene.over;if(this.key!=='end'+scene.over){this.key='end'+scene.over;this.render();}return;}this.skipper.shown=false;
  const full=!!y&&!scene.isOverview&&(y.mode==='drive'||y.mode==='lever'),key=(y?y.mode+y.label+y.verb+(y.press===null?'':'!'):'')+full+sim.crewDriving;if(key!==this.key){this.key=key;this.stick.clear();this.pad.clear();this.render();}
  // Never faster than life while it is in the player's own hands.
  const mine=!!y&&this.state.hands&&!(y.mode==='drive'&&sim.crewDriving);scene.pace=mine?1:crewSpeed();
  if(full){scene.look=this.pad.look;const r=this.pad.read();sim.input={throttle:y.mode==='drive'?r.throttle:0,steer:y.mode==='drive'?r.steer:0,spray:false,lift:r.lift||(y.mode==='lever'?r.throttle:0),creep:this.pad.creep};}
  else sim.input=y?{...this.stick.read(),lift:0}:IDLE;
  if(full){const r=scene.readout,box=this.root.querySelector<HTMLElement>('.tc-read')!,v=r.text+r.hint+r.ok+r.hot;if(box.dataset.v!==v){box.dataset.v=v;box.querySelector('b')!.textContent=r.text;box.querySelector('small')!.textContent=r.hint;box.classList.toggle('ok',r.ok);box.classList.toggle('hot',r.hot);}}
  else if(y)this.info();
  const s=Math.floor(sim.time);if(s!==this.savedAt){if(s>this.savedAt)this.state={...this.state,seconds:this.state.seconds+Math.min(3,s-this.savedAt)};this.savedAt=s;sim.sync(this.state);if(s%5===0)saveRefuse(this.state);}
  this.hear();
 }
 private info(){
  const h=this.you!,info=this.root.querySelector<HTMLElement>('.sp-info'),b=this.root.querySelector<HTMLElement>('.sp-spray');if(b)b.style.setProperty('--fill',Math.round((h.press??0)*100)+'%');if(!info)return;
  const f=h.fit,[big,small]=h.press!==null?[Math.round(h.press*100)+'%',h.press<1?'keep holding':'done']:[f.on?'STOP THERE':f.off<9.95?f.off.toFixed(1)+' m':Math.round(f.off)+' m',f.on?'you’re on it':f.off<1.4?f.turn>.6?'square it up':'nearly there':'follow the arrow'];
  if(info.dataset.v!==big+small){info.dataset.v=big+small;info.querySelector('b')!.textContent=big;info.querySelector('small')!.textContent=small;info.classList.toggle('ok',f.on);}
 }
 // ---- what happened ----------------------------------------------------------
 private event(e:SimEvent){
  const s=this.state,sim=this.scene!.sim,y=sim.you,mine=!!y&&s.hands;
  if(e==='yours'&&y){const how=y.mode==='walk'?y.verb==='TIE IT'?'bin':'big':y.mode==='drive'&&s.stage==='away'?'away':y.mode;if(this.toldFor!==how&&mine)this.tell(HOW[how]);this.toldFor=how;if(mine)this.audio.play('select');}
  else if(e==='hold'&&y)this.tell(HOLD[y.verb]??'');
  else if(e==='bang')this.tell(y?.mode==='drive'||s.stage==='reverse'?'Bang on the mark. Lovely bit of reversing.':'Bang on the hooks.');
  else if(e==='tied')this.sound('kit.curtain_slide',.3,1.4);
  else if(e==='bag-in')this.sound('kit.drape_drop',.45,.9);
  else if(e==='knock'){this.state={...s,knocks:s.knocks+1};this.sound('kit.barrier_2',.35);this.tell('Mind out! Steady with it.');}
  else if(e==='mind-crew'){this.state={...s,knocks:s.knocks+1};this.sound('machine.air_brake',.5);this.tell('Whoa! Somebody’s stood there.');}
  else if(e==='spill'){this.state={...s,spills:s.spills+1};this.tell('One’s spilling over! Get to it.');}
  else if(e==='crowd-gone')this.tell('That’s everybody out. Road’s open.');
  else if(e==='lorry-in')this.sound('machine.artic_horn',.3);
  else if(e==='back-up'){this.sound('machine.air_brake',.5);this.tell('Now back it in. Check both sides.');}
  else if(e==='stopped'||e==='leaving')this.sound('machine.air_brake',.55);
  else if(e==='hooked'){this.sound('kit.truss_pin',.6);this.tell('Hooks are on. Up she goes.');}
  else if(e==='thud')this.sound('machine.lift_stop',.5);
  else if(e==='shook')this.sound('kit.barrier_2',.45,.8);
  else if(e==='slid'){this.sound('kit.drape_drop',.4,.8);this.scene!.slid();}
  else if(e==='empty'){this.sound('kit.cable_trunk_2',.35,.8);this.tell('That’s the lot out. Bring it down gently.');}
  else if(e==='down'){this.state={...s,slams:s.slams+1};this.sound('kit.flight_case_1',.7,.7);this.tell('Oi, that’s heavy! Ease off at the bottom.');}
  else if(e==='pack')this.sound('machine.hydraulic_release',.4);
  if(this.state!==s){sim.sync(this.state);saveRefuse(this.state);}this.render();
 }
 private landed(id:string,byHand:boolean){
  const was=this.state.stage;this.audio.play('place');this.state=finishTask(this.state,id,byHand);saveRefuse(this.state);this.scene!.sim.sync(this.state);
  if(this.state.stage!==was){this.message='';this.arrive();if(this.state.stage===COMPLETE){this.quiet();this.audio.play('complete');this.scene!.finish({say:line=>{if(!this.voice.react([line],{ending:true}))return false;this.speaker='ROSA';this.said=crewCue(line)?.caption??'';this.render();return true;},state:()=>this.audio.getVoiceState(),hush:()=>this.audio.stopVoice(),loud:()=>this.audio.getCrewPlaybackState()?.amplitude??0});}}this.render();
 }
 // ---- buttons ----------------------------------------------------------------
 private takeOver(){const sim=this.scene?.sim;if(!sim)return;if(this.you?.mode==='drive'&&sim.crewDriving&&!this.state.hands)this.swap(true);sim.takeOver();}
 private press(act:string){
  const scene=this.scene;if(!scene)return;if(act==='horn')this.sound('machine.artic_horn',.5);
  else if(act==='creep'){this.pad.creep=!this.pad.creep;this.root.querySelector('[data-pt=creep]')!.setAttribute('aria-pressed',String(this.pad.creep));this.audio.play('click');}
  else if(act==='view'&&this.you?.mode==='drive'){scene.view=VIEWS[(VIEWS.indexOf(scene.view)+1)%VIEWS.length];this.pad.resetLook();this.audio.play('click');this.render();}
 }
 private swap(hands:boolean){this.state={...this.state,hands};saveRefuse(this.state);this.audio.play('click');this.tell(hands?'Right, the next one’s yours.':'The crew have got it. Sit back.');const sim=this.scene!.sim;sim.sync(this.state);if(hands)sim.takeOver();else if(sim.you)sim.letCrew();this.render();}
 private act(action:string,id:string){
  if(action==='exit'){saveRefuse(this.state);this.options.onExit();return;}const scene=this.scene;if(!scene)return;
  if(action==='overview'){scene.setOverview(!scene.isOverview);this.pad.clear();this.render();return;}
  if(action==='view'){this.press('view');return;}
  if(action==='start'){const n=Number(id);if(!isOpen(this.state,n))return;this.audio.play('click');this.state=startShift(this.state,n);saveRefuse(this.state);this.reopen();return;}
  if(action==='menu'||action==='restart'){if(action==='restart'&&!confirm('Start this shift again from the beginning?'))return;this.state=action==='menu'?initialRefuse(this.state,this.state.shift):startShift(this.state,this.state.shift);saveRefuse(this.state);this.reopen();return;}
  if(action==='crew-speed'){nextCrewSpeed();this.audio.play('click');this.render();return;}
  if(action==='crew-whole'){this.swap(!this.state.hands);return;}
  if(action==='crew-next'&&scene.sim.you){this.audio.play('click');this.tell('The crew have got this one.');scene.sim.letCrew();this.render();}
 }
 private reopen(){this.close();this.savedAt=0;this.render();void this.open();}
 // ---- picture ----------------------------------------------------------------
 private render(){
  const s=this.state,scene=this.scene,sim=scene?.sim,stage=stageOf(s),i=stageAt(s.stage),list=tasksNow(s),you=stage?this.you:null,full=!!you&&!scene!.isOverview&&(you.mode==='drive'||you.mode==='lever'),plan=planOf(s),put=(k:string,v:string)=>{const e=this.text(k);if(e.textContent!==v)e.textContent=v;};
  Object.assign(this.root.dataset,{mode:full?'drive':'foot',lever:String(full&&you!.mode==='lever'),stage:s.stage,shift:String(s.shift),done:String(s.done.length),byhand:String(s.byHand),bang:String(s.bang),knocks:String(s.knocks),spills:String(s.spills),slams:String(s.slams),hands:s.hands?you?.mode??'wait':'watch',crew:String(!!sim?.crewDriving),speed:String(crewSpeed()),ready:String(!!scene)});
  this.root.querySelector<HTMLElement>('.pt-drive')!.hidden=!full;this.root.querySelector<HTMLElement>('.tc-read')!.hidden=!full;const look=this.root.querySelector<HTMLElement>('.rv-look')!;look.setAttribute('aria-pressed',String(!!scene?.isOverview));look.hidden=!stage;
  const over=s.stage===COMPLETE,at=over?STAGES.length:Math.max(0,i);put('step',stage?'SHIFT '+s.shift+' · STEP '+(i+1)+' OF '+STAGES.length:over?'SHIFT '+s.shift+' DONE':'PICK A SHIFT');this.text('bar').style.width=(at+(stage?s.done.length/Math.max(1,list.length):0))/STAGES.length*100+'%';
  const n=bagCount(s).total;put('title',stage?.title??(over?'Spotless':'Three rounds to do'));put('brief',stage?!s.hands&&stage.tap||stage.brief:over?n+' bags out of the site bins, '+n+' bags gone on the lorry. Not one left behind.':'Swap the bags while the show’s on, then empty the lot into the dustbin lorry.');put('caption',this.said||stage?.caption||'');put('message',this.message);put('speaker',this.speaker);
  const off=scene?'':' disabled',box=this.text('controls'),count='<div class="rv-count"><b>'+s.done.length+'</b> / '+list.length+'</div>';let html='',kind='wait';
  if(s.stage===CHOOSE){kind='choose';html=SHIFTS.map(p=>{const open=isOpen(s,p.n),got=s.stars[String(p.n)]??0;return '<button class="tc-shift'+(open?'':' shut')+'" data-rv="start" data-id="'+p.n+'"'+(open?off:' disabled')+'>'+drawing(p)+'<span><b>'+p.n+'. '+p.title+(got?' <i class="rr-got" aria-label="'+got+' of 3 stars">'+'★'.repeat(got)+'</i>':'')+'</b><small>'+(open?p.brief:'Finish shift '+(p.n-1)+' first.')+'</small></span></button>';}).join('');}
  else if(!stage&&scene&&!scene.over)html='<div class="rv-next"><b class="small">LAST ORDERS</b><small>Rosa’s shutting the bar</small></div>';
  else if(!stage){kind='end';const next=SHIFTS.find(p=>p.n===s.shift+1),got=s.stars[String(s.shift)]??1;html='<div class="rr-stars" role="img" aria-label="'+got+' out of 3 stars">'+[1,2,3].map(k=>'<b class="'+(k<=got?'on':'')+'">★</b>').join('')+'</div><div class="rv-score"><span><b>'+s.byHand+'</b>done by you</span><span><b>'+s.knocks+'</b>knocks</span><span><b>'+s.spills+'</b>spills</span><span><b>'+s.slams+'</b>dropped hard</span></div>'+(next?'<button class="rv-main" data-rv="start" data-id="'+next.n+'"'+off+'>Shift '+next.n+': '+next.title+'</button>':'<button class="rv-main" data-rv="exit">Back to Jobs</button>')+'<button data-rv="menu"'+off+'>Pick a shift</button>';}
  else if(full){kind='drive';html=count+(you!.mode==='drive'?'<button data-rv="view">'+VIEW_NAME[scene!.view]+'</button>':'')+crewBar({moving:you!.mode==='drive'&&sim!.crewDriving,whole:!s.hands,ready:true});}
  else if(s.hands&&you&&you.mode!=='drive'&&you.mode!=='lever'){kind='hands';html='<div class="sp-hands">'+HAND_PAD+'<div class="sp-side"><div class="sp-info"><b></b><small></small></div>'+(you.verb&&you.press!==null?'<button class="sp-spray" type="button" aria-label="Hold: '+you.verb.toLowerCase()+'">'+you.verb+'</button>':'<span class="sp-what">'+you.label+'</span>')+'</div></div>'+crewBar({moving:false,whole:false,ready:true});}
  else html='<div class="rv-next"><b class="small">CREW ON IT</b><small>'+(s.stage==='reverse'&&!sim?.lorryHere?'waiting for the public to clear':list.length-s.done.length+' still to go')+'</small></div>'+crewBar({moving:true,whole:!s.hands,ready:!!scene});
  if(box.dataset.html!==html){box.dataset.html=html;box.innerHTML=html;}box.dataset.kind=kind;
 }
 destroy(){this.dead=true;this.quiet();this.audio.setAmbience(null,{fade:.4});this.pad.clear();this.ac.abort();this.scene?.destroy();this.voice.destroy();this.options.onShow(false);document.body.classList.remove('has-vt-job');this.root.remove();}
}

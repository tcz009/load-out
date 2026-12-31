import {photoButton} from '../ui/shift-photo';
import type {CrewKitDef} from '../game/progression';
import {ChapterVoice} from '../game/chapter-voice';
import {ALL_GAFFER_CUES,type AudioEngine} from '../game/audio';
import {afterSceneShell,sceneLoading} from '../render/scene-performance';
import {HAND_PAD,HandStick} from '../nye/hand-drive';
import {DRIVE_PAD,DriveControls,driveGauge} from '../plant/drive-controls';
import type {ForkInput} from '../plant/forklift-motion';
import type {ForkView} from '../plant/manual-forklift';
import {crewBar,crewSpeed,nextCrewSpeed} from '../ui/crew-bar';
import {signWord} from '../plant/banksman';
import '../plant/banksman.css';
import {drawing} from './toilet-art';
import {SHIFTS,STAGES,stageAt,type Unit} from './toilet-plan';
import type {Hands,SceneEvent,ToiletScene} from './toilet-scene';
import {CHOOSE,COMPLETE,finishTask,initialToilets,isOpen,loadToilets,planOf,saveToilets,setDown,stageOf,startShift,tasksNow,type Drop} from './toilet-state';
import '../venues/venue-job.css';
import '../nye/riverside.css';
import '../nye/stadium-pyro.css';
import '../plant/drive-controls.css';
import './toilet.css';
/** The Toilet Compound's screen. On the forklift the view fills the phone and
 * the usual driving controls sit over it; on foot it is the stadium job's stick
 * and hold button. Anybody who would sooner watch can, piece by piece or all of it. */
const HOW:Record<Hands['kind'],string>={carry:'Walk it over and stop on the tape.',panel:'It’s three metres wide. Go round the outside, then square it up on the tape.',pair:'Your mate walks backwards. Take it wide and steady.',hose:'Walk the hose over to the stand.',cloth:'Walk along the fence. The cloth comes off the roll as you go.',walk:'Walk over and stop on the tape.'};
const HOLD:Record<string,string>={CONNECT:'Hold the button to push it on and turn it.',TIGHTEN:'Hold the button till it stops turning.','PULL TIGHT':'Hold the button to pull it tight.',OPEN:'Hold the button to open it.','ALL YOURS':'Hold the button to hand it over.'};
const VIEWS:readonly ForkView[]=['chase','cab','forks','top'],VIEW_NAME:Record<ForkView,string>={chase:'Outside',cab:'In the cab',forks:'On the forks',top:'From above'};
const words=(event:string)=>ALL_GAFFER_CUES.find(c=>c.event===event)?.caption??'';
const YARD=['machine.forks_in','machine.forks_out','kit.ratchet','kit.barrier_1','kit.barrier_2','kit.rubber_ramp','kit.curtain_slide','kit.sliding_door','kit.strap_pull','kit.cable_reel','kit.flight_case_1','machine.van_horn','venue.nye_crowd_cheer'] as const;
export class ToiletJob{
 readonly root=document.createElement('section');private readonly voice:ChapterVoice;private scene?:ToiletScene;private state=loadToilets();private readonly ac=new AbortController();private readonly stick:HandStick;private readonly pad:DriveControls;
 private lifts=0;private saidSides=false;private sidesDue=false;private readonly mine=new Set<string>();private dead=false;private said='';private message='';private last=0;private holding='';private cheer?:ReturnType<typeof setTimeout>;private toldFor='';private held=false;private messageAt=0;private working?:ReturnType<AudioEngine['startYardLoop']>;
 constructor(host:HTMLElement,private readonly audio:AudioEngine,private readonly options:{crewKit:CrewKitDef;onExit:()=>void;onShow:(live:boolean)=>void}){
  this.root.className='vt-job rv-job sp-job tc-job';this.root.dataset.testid='toilet-compound-job';
  this.root.innerHTML='<header class="vt-head"><div><small>FESTIVAL SITE · WELFARE</small><h2>Toilet Compound</h2></div><button data-rv="exit">Save &amp; exit</button></header><main class="vt-body rv-body"><div class="vt-view rv-view"><button class="rv-look" data-rv="overview" aria-pressed="false">See it all</button></div><aside class="vt-panel rv-panel sp-panel"><div class="rv-steps"><span data-rv-text="step"></span><i><b data-rv-text="bar"></b></i></div><h3 data-rv-text="title"></h3><p data-rv-text="brief"></p><p class="rv-jim" aria-live="polite"><b>JIM</b><span data-rv-text="caption"></span></p><div class="rv-controls" data-rv-text="controls"></div><p class="rv-message" data-rv-text="message" aria-live="polite"></p><footer><small>Made-up game job. Not a real procedure.</small><button data-rv="restart">Restart</button></footer></aside></main><div class="tc-read" hidden><span class="tc-sign" role="status"></span><span class="tc-num"><svg class="tc-way" viewBox="-.42 -.42 .84 .84" aria-hidden="true" hidden><path d="M-.2 .25 0-.4 .2 .25 0 .12Z"/></svg><b></b></span><small></small></div>'+DRIVE_PAD;
  host.append(this.root);document.body.classList.add('has-vt-job');this.voice=new ChapterVoice(audio,{hidden:true,textContent:''});void audio.preloadYard([...YARD]).catch(()=>{});audio.setAmbience('venue.festival',{fade:1.2});
  const on={signal:this.ac.signal},view=this.view();this.stick=new HandStick(this.root,this.ac.signal,()=>!!this.scene?.you);
  this.pad=new DriveControls(this.root,view,view,this.ac.signal,{driving:()=>!!this.scene?.driving&&!this.scene.isOverview,manual:()=>{if(this.scene?.crewDriving&&!this.state.hands)this.swap(true);this.scene?.takeOver();},press:(act)=>this.lever(act),escape:()=>options.onExit(),leaving:()=>saveToilets(this.state)});
  this.root.querySelector('[data-pt=assist]')!.remove();
  // Q and E put the head out of the left and the right, the same as a drag.
  window.addEventListener('keydown',e=>{if(!this.scene?.driving||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;const k=e.key.toLowerCase();if(k==='q'||k==='e')this.scene.leanTo(k==='q'?1:-1);},on);
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-rv]');if(b&&!b.disabled)this.act(b.dataset.rv!,b.dataset.id??'');},on);
  let from=0,drag=-1;view.addEventListener('pointerdown',e=>{if((e.target as HTMLElement).closest('button')||this.scene?.driving&&!this.scene.isOverview)return;drag=e.pointerId;from=e.clientX;},on);window.addEventListener('pointermove',e=>{if(e.pointerId!==drag)return;this.scene?.orbit((from-e.clientX)*.005);from=e.clientX;},on);for(const end of ['pointerup','pointercancel'] as const)window.addEventListener(end,e=>{if(e.pointerId===drag)drag=-1;},on);
  this.render();void afterSceneShell().then(()=>this.open());
 }
 private view(){return this.root.querySelector<HTMLElement>('.rv-view')!;}
 private text(name:string){return this.root.querySelector<HTMLElement>('[data-rv-text="'+name+'"]')!;}
 private async open(){
  if(this.dead)return;const view=this.view(),loading=sceneLoading(view);
  // The card stays until the first picture is there behind it.
  try{const {ToiletScene}=await import('./toilet-scene'),scene=await ToiletScene.create(view,this.state,this.audio,this.options.crewKit);if(this.dead){scene.destroy();return;}this.scene=scene;scene.onFrame=()=>{loading.remove();if(this.sidesDue)this.sides();this.frame();};scene.onEvent=e=>this.event(e);scene.onDone=id=>this.landed(id);scene.onDrop=(u,d,byHand)=>this.drop(u,d,byHand);this.arrive();this.render();}
  catch(error){console.error('Toilet compound could not load',error);loading.textContent='The job could not load. Save & exit, then open it again.';}
 }
 private close(){clearTimeout(this.cheer);this.quiet();this.scene?.destroy();this.scene=undefined;this.mine.clear();this.told.clear();this.message='';this.holding='';this.toldFor='';this.voice.reset();}
 // ---- sound ----------------------------------------------------------------
 private say(event:string){this.said=words(event);this.voice.enter(event+':'+(++this.last),event);}
 private sound(id:string,volume=.6,rate=1){void this.audio.playYard(id as never,{volume,rate,fallback:null}).catch(()=>{});}
 private quiet(){this.working?.stop(.1);this.working=undefined;}
 private tell(text:string){this.message=text;this.messageAt=performance.now();}
 /** Steps already announced: the player can be a step on from the rest of the crew. */
 private readonly told=new Set<string>();
 private arrive(id=this.state.stage){
  const stage=STAGES.find(q=>q.id===id);this.told.add(id);if(stage?.crew==='toilet'&&this.scene)this.scene.fork.start();
  if(stage){if(stage.voice)this.say(stage.voice);else this.said=stage.caption;}
  else if(id===COMPLETE)this.said='All yours, mate. Doors open soon.';else this.said='Toilets today. Somebody’s got to do it!';
 }
 // ---- every frame ------------------------------------------------------------
 private frame(){
  const scene=this.scene;if(!scene)return;const stage=stageOf(this.state);if(this.message&&performance.now()-this.messageAt>6500){this.message='';this.render();}
  const drive=scene.driving&&!scene.isOverview;if(this.root.dataset.mode!==(drive?'drive':'foot')||this.root.dataset.crew!==String(scene.crewDriving))this.render();
  // Never faster than life while it is in the player's own hands.
  scene.pace=(scene.driving?scene.crewDriving:!scene.you)?crewSpeed():1;
  if(drive){
   // Where it is and which way the stick works now, for a test with the real stick.
   const p=scene.motion.pose,at=[p.x,p.z,p.heading,p.speed,p.steer,p.fork].map(n=>n.toFixed(3)).join()+','+Number(scene.motion.carrying)+','+scene.back.sense+','+scene.out.side;if(this.root.dataset.at!==at)this.root.dataset.at=at;
   scene.look=this.pad.look;scene.input=this.pad.read();const r=scene.readout,box=this.root.querySelector<HTMLElement>('.tc-read')!,word=scene.sign??'',v=r.text+r.hint+r.ok+r.hot;if(box.dataset.sign!==word){box.dataset.sign=word;box.querySelector('.tc-sign')!.innerHTML=signWord(scene.sign);}if(box.dataset.v!==v){box.dataset.v=v;box.querySelector('b')!.textContent=r.text;box.querySelector('small')!.textContent=r.hint;box.classList.toggle('ok',r.ok);box.classList.toggle('hot',r.hot);}
   // Which way to go now, as the picture looks: the arrows on the ground can be behind the truck. A banksman's sign goes before it.
   const way=box.querySelector<SVGElement>('.tc-way')!,turn=scene.leadTurn===null||scene.sign?'':String(Math.round(scene.leadTurn*36/Math.PI)*5);if(way.dataset.turn!==turn){way.dataset.turn=turn;way.toggleAttribute('hidden',!turn);way.style.transform='rotate('+(turn||0)+'deg)';}
   const gauge=driveGauge(scene.motion.pose,scene.motion.trimmed,scene.crewDriving),g=this.root.querySelector<HTMLElement>('.pt-gauge')!;if(g.dataset.read!==gauge){g.dataset.read=gauge;g.innerHTML=gauge;}
  }else scene.input={throttle:0,steer:0,lift:0} satisfies ForkInput;
  if(!stage)return;
  if(stage.crew==='toilet'){if(!this.state.hands&&scene.driving&&!scene.crewDriving&&!scene.claimed.length)void scene.crewDrive();return;}
  this.crank();this.hands();
 }
 private crank(){const next=this.scene!.crank();for(const t of next)if(t.yours){this.mine.add(t.task.id);if(!this.told.has(t.task.stage))this.arrive(t.task.stage);}if(next.length)this.render();}
 private hands(){
  const scene=this.scene!,h=scene.you,key=h?h.kind+h.label+(h.press===null?'':'!'):'';scene.hand=this.stick.read();if(key!==this.holding){this.holding=key;this.stick.clear();this.render();}
  const down=!!h&&h.press!==null&&scene.hand.spray;if(down!==this.held){this.held=down;this.quiet();if(down){const id={TIGHTEN:'kit.ratchet',CONNECT:'kit.cable_reel','PULL TIGHT':'kit.strap_pull'}[h!.verb];if(id)this.working=this.audio.startYardLoop(id as never,{volume:.5,rate:h!.verb==='TIGHTEN'?1.25:1,fadeIn:.04});}}
  if(!h)return;const info=this.root.querySelector<HTMLElement>('.sp-info'),b=this.root.querySelector<HTMLElement>('.sp-spray');if(b)b.style.setProperty('--fill',Math.round((h.press??0)*100)+'%');if(!info)return;
  const f=h.fit,[big,small]=h.press!==null?[Math.round(h.press*100)+'%',h.press<1?'keep holding':'done']:[f.on?'STOP THERE':f.off<9.95?f.off.toFixed(1)+' m':Math.round(f.off)+' m',f.on?'you’re on it':f.off<1.3?f.turn>.6?'square it up':'nearly there':'follow the arrow'];
  if(info.dataset.v!==big+small){info.dataset.v=big+small;info.querySelector('b')!.textContent=big;info.querySelector('small')!.textContent=small;info.classList.toggle('ok',f.on);}
 }
 // ---- what happened ----------------------------------------------------------
 private event(e:SceneEvent){
  const scene=this.scene!,h=scene.you,s=this.state;
  if(e==='yours'&&h){const told=h.kind+h.verb;this.tell(this.toldFor===told?'':HOW[h.kind]);this.toldFor=told;this.audio.play('select');}
  else if(e==='hold'&&h)this.tell(HOLD[h.verb]??'');
  else if(e==='bang'){this.tell('Bang on the tape.');}
  else if(e==='down')this.tell('That’ll do. Squared up.');
  else if(e==='tight'){this.quiet();this.held=false;}
  else if(e==='jim-here'){this.say('gaffer.toilets.done');
   // The public are let in as he says it: a cheer once he has finished, never over him.
   this.cheer=setTimeout(()=>this.sound('venue.nye_crowd_cheer',1),3600);}
  else if(e==='door')this.sound('kit.sliding_door',.35,1.35);
  else if(e==='pickup'){this.sound('machine.forks_in',.8);this.tell(this.lifts++?'Got it. Keep it low and take it steady.':'Can’t see past it? Turn round and reverse, or go forwards nice and steady. Your banksman will see you in.');if(this.lifts>1)this.sides();}
  else if(e==='rocking')this.tell('Whoa, it’s rocking! Ease off.');
  else if(e==='over'){this.state={...s,over:s.over+1};this.sound('kit.barrier_1',.9,.6);this.tell('Over it goes! Back up so the crew can stand it up.');this.said='Well, that’s one way to empty it.';}
  else if(e==='clear')this.tell('Back right off so the crew can get to it.');
  else if(e==='upright')this.tell('Back on its feet. Go and pick it up again.');
  else if(e==='knock'){this.state={...s,knocks:s.knocks+1};if(scene.driving){this.sound('kit.flight_case_1',.5,.8);if((this.state.knocks-1)%3===0)this.say('gaffer.reaction.forklift_not_bumper');this.tell(scene.motion.bump==='crew'?'Mind the crew!':scene.motion.bump?'That’s '+scene.motion.bump+'.':'Mind out!');}else{this.sound('kit.barrier_2',.35);this.tell('Mind out! Steady with it.');}}
  saveToilets(this.state);this.render();
 }
 private drop(u:Unit,d:Drop,byHand:boolean){
  this.sound('machine.forks_out',.8);
  const text={bang:'Dead on. Look at that!',near:'That’ll do. Back out and the crew will square it up.',backwards:'Door’s facing the wrong way! Nobody wants to queue round the back. Back out, the crew will turn it.','wrong-mark':u.kind==='access'?'That’s the big accessible one. It goes on the mark with the A.':'That mark’s for a '+({wc:'toilet',access:'big accessible one',urinal:'urinal'}[d.mark?.kind??'wc'])+'. Pick it back up.',loose:'Not on a mark yet. Pick it back up and have another go.'}[d.result];
  if(byHand||d.result==='backwards')this.tell(text);const was=this.state.stage;this.state=setDown(this.state,u,d,byHand);if(d.result==='bang'&&byHand)this.audio.play('complete');else this.audio.play(d.mark&&d.result!=='wrong-mark'?'place':'invalid');
  saveToilets(this.state);this.scene!.sync(this.state);if(this.state.stage!==was)this.arrive();this.render();
 }
 private landed(id:string){
  const was=this.state.stage,byHand=this.mine.delete(id),kind=id.split('-')[0];if(kind==='block')this.sound('kit.rubber_ramp',byHand?.7:.25);else if(kind==='panel')this.sound('kit.barrier_1',byHand?.6:.2);else if(kind==='cloth')this.sound('kit.curtain_slide',byHand?.5:.2);else this.audio.play('place');
  this.state=finishTask(this.state,id,byHand);saveToilets(this.state);this.scene!.sync(this.state);if(this.state.stage!==was){if(!this.told.has(this.state.stage)&&!(this.state.hands&&this.scene!.yourStep)){this.message='';this.arrive();}if(this.state.stage===COMPLETE)this.audio.play('complete');}this.render();
 }
 // ---- buttons ----------------------------------------------------------------
 private lever(act:string){
  const scene=this.scene;if(!scene?.driving)return;if(act==='horn')scene.fork.horn();
  else if(act==='creep'){this.pad.creep=!this.pad.creep;this.root.querySelector('[data-pt=creep]')!.setAttribute('aria-pressed',String(this.pad.creep));this.audio.play('click');}
  else if(act==='view'){scene.view=VIEWS[(VIEWS.indexOf(scene.view)+1)%VIEWS.length];this.pad.resetLook();this.audio.play('click');this.render();this.sides();}
 }
 /** Said once: how to see past it from the seat. */
 private sides(){const s=this.scene;if(this.saidSides||!s||s.view!=='cab'||!s.motion.carrying||s.crewDriving)return;/* Not while they are still in the seat for want of room. */if(this.sidesDue=Math.abs(s.out.lean)<.5)return;this.saidSides=true;this.tell('Head out the side to see past it. Drag across to look down the other side.');}
 private swap(hands:boolean){this.state={...this.state,hands};saveToilets(this.state);this.audio.play('click');this.tell(hands?'Right, it’s yours.':'The crew have got it. Sit back.');this.scene!.setHands(hands);if(hands)this.scene!.takeOver();else this.mine.clear();this.render();}
 private act(action:string,id:string){
  if(action==='exit'){saveToilets(this.state);this.options.onExit();return;}const scene=this.scene;if(!scene)return;
  if(action==='overview'){scene.setOverview(!scene.isOverview);this.pad.clear();this.render();return;}
  if(action==='view'){this.lever('view');return;}
  if(action==='start'){const n=Number(id);if(!isOpen(this.state,n))return;const same=this.state.stage===CHOOSE&&this.state.shift===n;this.audio.play('click');this.state=startShift(this.state,n);saveToilets(this.state);if(same){scene.sync(this.state);this.arrive();this.render();}else{this.close();this.render();void this.open();}return;}
  if(action==='menu'||action==='restart'){if(action==='restart'&&!confirm('Start this shift again from the beginning?'))return;this.state=action==='menu'?initialToilets(this.state,this.state.shift):startShift(this.state,this.state.shift);saveToilets(this.state);this.close();this.render();void this.open();return;}
  if(action==='crew-speed'){nextCrewSpeed();this.audio.play('click');this.render();return;}
  if(action==='crew-whole'){this.swap(!this.state.hands);return;}
  if(action==='crew-next'){this.audio.play('click');if(scene.driving){this.tell('The toilet crew have got this one.');void scene.crewDrive();}else if(scene.you){scene.letCrew();this.mine.clear();this.tell('The crew have got this one.');}this.render();return;}
  if(action==='take'){const t=scene.take();if(!t)return;this.mine.add(t.id);this.render();}
 }
 // ---- picture ----------------------------------------------------------------
 private render(){
  const s=this.state,scene=this.scene,now=stageOf(s),stage=now&&s.hands&&scene?.yourStep?STAGES.find(q=>q.id===scene.yourStep)??now:now,i=stageAt(stage?.id??s.stage),list=tasksNow(s),drive=!!scene?.driving&&!scene.isOverview,you=scene?.you,put=(k:string,v:string)=>{const e=this.text(k);if(e.textContent!==v)e.textContent=v;},plan=planOf(s);
  Object.assign(this.root.dataset,{mode:drive?'drive':'foot',stage:s.stage,shift:String(s.shift),done:String(s.done.length),byhand:String(s.byHand),bang:String(s.bang),over:String(s.over),knocks:String(s.knocks),hands:s.hands?you?.kind??'wait':'watch',crew:String(!!scene?.crewDriving),speed:String(crewSpeed()),ready:String(!!scene)});
  this.root.querySelector<HTMLElement>('.pt-drive')!.hidden=!drive;this.root.querySelector<HTMLElement>('.tc-read')!.hidden=!drive;const look=this.root.querySelector<HTMLElement>('.rv-look')!;look.setAttribute('aria-pressed',String(!!scene?.isOverview));look.hidden=!stage;
  const at=s.stage===COMPLETE?STAGES.length:Math.max(0,i);put('step',stage?'SHIFT '+s.shift+' · STEP '+(i+1)+' OF '+STAGES.length:s.stage===COMPLETE?'SHIFT '+s.shift+' HANDED OVER':'PICK A SHIFT');this.text('bar').style.width=(at+(stage===now&&stage?s.done.length/Math.max(1,list.length):0))/STAGES.length*100+'%';
  put('title',stage?.title??(s.stage===COMPLETE?'All yours, ready to go':'Three compounds to build'));put('brief',stage?!s.hands&&stage.tap||stage.brief:s.stage===COMPLETE?plan.units.length+' units in, fence up, water on, cloth tight. The attendant’s got it.':'Bring them in on the forks, then swap boots and fence it off.');put('caption',this.said||stage?.caption||'');put('message',this.message);
  const off=scene?'':' disabled',box=this.text('controls');let html='',kind='wait';
  if(s.stage===CHOOSE){kind='choose';html=SHIFTS.map(p=>{const open=isOpen(s,p.n);return '<button class="tc-shift'+(open?'':' shut')+'" data-rv="start" data-id="'+p.n+'"'+(open?off:' disabled')+'>'+drawing(p)+'<span><b>'+p.n+'. '+p.title+(s.finished.includes(p.n)?' ✓':'')+'</b><small>'+(open?p.brief:'Finish shift '+(p.n-1)+' first.')+'</small></span></button>';}).join('');}
  else if(!stage){kind='end';const next=SHIFTS.find(p=>p.n===s.shift+1);html='<div class="rv-score">'+(s.byHand||s.knocks||s.over?'<span><b>'+s.byHand+'</b>done by you</span><span><b>'+s.bang+'</b>you set dead on</span><span><b>'+s.knocks+'</b>knocks</span><span><b>'+s.over+'</b>tipped over</span>':'<span><b>'+plan.units.length+'</b>placed by the crew</span>')+'</div>'+(next?'<button class="rv-main" data-rv="start" data-id="'+next.n+'"'+off+'>Shift '+next.n+': '+next.title+'</button>':'<button class="rv-main" data-rv="exit">Back to Jobs</button>')+photoButton('Toilet Compound')+'<button data-rv="menu"'+off+'>Pick a shift</button>';}
  else if(stage.crew==='toilet'){kind='drive';html='<div class="rv-count"><b>'+(s.stage==='place'?s.done.length:list.length)+'</b> / '+(s.stage==='place'?list.length:list.length)+'</div><button data-rv="view"'+off+'>'+VIEW_NAME[scene?.view??'chase']+'</button>'+crewBar({moving:!!scene?.crewDriving,whole:!s.hands,ready:!!scene});}
  else if(s.hands&&you){kind='hands';html='<div class="sp-hands">'+HAND_PAD+'<div class="sp-side"><div class="sp-info"><b></b><small></small></div>'+(you.verb&&you.press!==null?'<button class="sp-spray" type="button" aria-label="Hold: '+you.verb.toLowerCase()+'">'+you.verb+'</button>':'<span class="sp-what">'+you.label+'</span>')+'</div></div>'+crewBar({moving:false,whole:false,ready:!!scene});}
  else if(s.hands){const yours=!!scene?.yourStep,free=scene?.spare;html='<div class="rv-next"><b class="small">'+(yours?'YOU’RE UP':'CREW ON IT')+'</b><small>'+(yours?'on your way to it':list.length-s.done.length+' still to go')+'</small></div><button class="sp-take" data-rv="take"'+(free&&!yours?off:' disabled')+'>'+(free&&!yours?'Take the next one yourself':'Stand by')+'</button>'+crewBar({moving:true,whole:false,ready:!!scene});}
  else html='<div class="rv-next"><b class="small">CREW ON IT</b><small>'+(list.length-s.done.length)+' still to go</small></div>'+crewBar({moving:true,whole:true,ready:!!scene});
  if(box.dataset.html!==html){box.dataset.html=html;box.innerHTML=html;}box.dataset.kind=kind;
 }
 destroy(){this.dead=true;clearTimeout(this.cheer);this.audio.setAmbience(null,{fade:.4});this.quiet();this.pad.clear();this.ac.abort();this.scene?.destroy();this.voice.destroy();this.options.onShow(false);document.body.classList.remove('has-vt-job');this.root.remove();}
}

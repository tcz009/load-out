import {ChapterVoice} from '../game/chapter-voice';
import {ALL_GAFFER_CUES,type AudioEngine} from '../game/audio';
import {afterSceneShell,sceneLoading} from '../render/scene-performance';
import {CrewShiftTurn} from './crew-shift';
import {HAND_PAD,HandStick,pressGrade} from './hand-drive';
import {NYE_CROWD} from './nye-finale-audio';
import {RUN_ON,STAGES,TASKS,YOU,stageAt,type Job,type Task} from './stadium-pyro-plan';
import type {HandsEvent,StadiumPyroScene} from './stadium-pyro-scene';
import {COMPLETE,skipAhead,canSneak,finishTask,freeTask,initialStadiumPyro,loadStadiumPyro,marksShown,nextOff,openTasks,outCount,pickMark,pressCue,saveStadiumPyro,sneakIn,stageOf,tasksNow} from './stadium-pyro-state';
import '../venues/venue-job.css';
import './riverside.css';
import './stadium-pyro.css';
import {PanelGlass} from '../venues/panel-glass';
/** The stadium shift's screen: the riverside shift's comms and made-up show desk
 * over a full football ground, with the crew's kit in the player's own hands.
 * Anybody who would sooner watch gets the riverside way of working: tap the
 * number and the crew do it. Game cues only. */
const NAMES:Record<Job,string>={flame:'FLAME UNIT',mat:'MAT',extinguisher:'EXTINGUISHER',spot:'STILL ALIGHT?',tick:'CHECK IT’S OUT'};
/** Seconds into each recording when Jim says go. */
const GO=[2.7,2.1,2.4,2.1,2.35] as const,CUE=(k:number)=>'gaffer.pyro.cue'+(k+1);
const words=(event:string)=>ALL_GAFFER_CUES.find(c=>c.event===event)?.caption??'';
type Call={cue:number;said:number|null;asked:number};
/** Seconds after the go before Jim gives up waiting and calls it again. */
const TOO_LATE=4.2;
/** Seconds the crew are watched at it, with nothing for the player to do, before the picture moves on; and how long the van and everybody leaving is. */
const WATCH=3.5,OFF=9,FADE=350,DARK=750;
/** Longest walk to the player's next piece that is skipped in the dark, in seconds of the job. */
const FETCH=40;
/** Stages where any piece nobody has started can be taken over. */
const TAKE=['setup','mats','load'];
const HOW:Record<string,string>={push:'Up to push, down to pull back, sides to steer. Stop it on the tape.',carry:'Walk it over and stop on the tape.',spray:'Find the flame, face it and hold SPRAY till it is out.',rounds:'Walk the rows. Stand by each unit for its tick.'};
const LOOP={rolling:'kit.castors_smooth',hiss:'machine.air_brake'} as const;
export class StadiumPyroJob{
 readonly root=document.createElement('section');private readonly voice:ChapterVoice;private scene?:StadiumPyroScene;private state=loadStadiumPyro();
 private readonly ac=new AbortController();private crowd?:AbortController;private readonly byHand=new Set<string>();/** Flames the others ran on for. */private readonly helped=new Set<string>();private readonly marks=new Map<string,HTMLButtonElement>();private call?:Call;private timer=0;private dead=false;private busy=false;private readonly stick:HandStick;private readonly crew:CrewShiftTurn;private holding='';private rolling?:ReturnType<AudioEngine['startYardLoop']>;private hissAt=0;private toldFor='';private message='';private said='';private last=0;private idleFrom=0;private readonly black=document.createElement('div');
 constructor(host:HTMLElement,private readonly audio:AudioEngine,private readonly options:{onExit:()=>void;onShow:(live:boolean)=>void}){
  this.root.className='vt-job rv-job sp-job';this.root.dataset.testid='stadium-pyro-job';
  this.root.innerHTML='<header class="vt-head"><div><small>MATCH NIGHT · FOOTBALL STADIUM</small><h2>Stadium Pyro Crew</h2></div><button data-rv="exit">Save &amp; exit</button></header><main class="vt-body rv-body"><div class="vt-view rv-view"><div class="rv-marks"></div><button class="rv-look" data-rv="overview" aria-pressed="false">Whole ground</button></div><aside class="vt-panel rv-panel sp-panel"><div class="rv-steps"><span data-rv-text="step"></span><i><b data-rv-text="bar"></b></i></div><h3 data-rv-text="title"></h3><p data-rv-text="brief"></p><p class="rv-jim" aria-live="polite"><b>JIM</b><span data-rv-text="caption"></span></p><div class="pt-crew"></div><div class="rv-controls" data-rv-text="controls"></div><p class="rv-message" data-rv-text="message" aria-live="polite"></p><footer><small>Made-up show. Not a real procedure.</small><button data-rv="restart">Restart</button></footer></aside></main>';
  host.append(this.root);document.body.classList.add('has-vt-job');new PanelGlass(this.root,{live:d=>!!d.stage&&d.stage!=='complete',play:'.rv-controls',words:'.rv-steps,h3,p[data-rv-text=brief],.rv-jim',notes:'.rv-message',crew:true},this.ac.signal);
  this.voice=new ChapterVoice(audio,{hidden:true,textContent:''});void audio.preloadYard([NYE_CROWD,LOOP.rolling,LOOP.hiss]).catch(()=>{});
  this.black.className='sp-cut';this.black.setAttribute('role','status');this.view().append(this.black);
  const on={signal:this.ac.signal};this.stick=new HandStick(this.root,this.ac.signal,/* from the moment it is theirs, even while the light is still coming back */()=>!!this.scene?.you);
  this.crew=new CrewShiftTurn({root:this.root,audio,render:()=>this.render(),move:()=>this.state.stage+this.state.cue+'/'+this.state.done.length,go:()=>this.sinceGo(),cue:()=>this.press(this.state.cue),
   showing:()=>!!stageOf(this.state)?.called,state:()=>{const s=stageOf(this.state);return !s?'done':this.busy||!this.scene?'wait':s.called?'desk':s.cues?'button':'kit';},/* a piece in the player’s own hands does not keep them from handing it over */moving:()=>!!this.scene&&!this.scene.idle&&!this.scene.you,
   kit:all=>{const scene=this.scene!;if(scene.you){scene.letCrew();this.byHand.clear();return;}const open=openTasks(this.state,this.claimed());for(const t of all?open:this.claimed().length?[]:open.slice(0,1))scene.begin(t);}},this.ac.signal);
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-rv]');if(b&&!b.disabled)this.act(b.dataset.rv!,b.dataset.id??'');},on);
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();options.onExit();}else if(this.call&&/^[1-5]$/.test(e.key))this.act('cue',String(+e.key-1));},on);
  let from=0,drag=-1;const view=this.view();view.addEventListener('pointerdown',e=>{if((e.target as HTMLElement).closest('button,.sp-stick'))return;drag=e.pointerId;from=e.clientX;},on);window.addEventListener('pointermove',e=>{if(e.pointerId!==drag)return;this.scene?.orbit((from-e.clientX)*.005);from=e.clientX;},on);for(const end of ['pointerup','pointercancel'] as const)window.addEventListener(end,e=>{if(e.pointerId===drag)drag=-1;},on);
  this.render();void afterSceneShell().then(()=>this.open());
 }
 private async open(){
  if(this.dead)return;const view=this.view(),loading=sceneLoading(view);
  try{const {StadiumPyroScene}=await import('./stadium-pyro-scene'),scene=await StadiumPyroScene.create(view,this.state,id=>this.landed(id));if(this.dead){scene.destroy();return;}this.scene=scene;scene.onFrame=()=>this.frame();scene.onClock=(dt,step)=>this.crew.run(dt,step,()=>!!scene.you);scene.onHands=e=>this.hands(e);scene.onGoal=()=>{if(stageAt(this.state.stage)<0)this.roar();};loading.remove();this.arrive();this.render();}
  catch(error){console.error('Stadium could not load',error);loading.textContent='The stadium could not load. Save & exit, then open it again.';}
 }
 private view(){return this.root.querySelector<HTMLElement>('.rv-view')!;}
 private text(name:string){return this.root.querySelector<HTMLElement>('[data-rv-text="'+name+'"]')!;}
 // ---- sound --------------------------------------------------------------
 private say(event:string){this.said=words(event);this.voice.enter(event+':'+(++this.last),event);}
 private roar(){this.crowd?.abort();this.crowd=new AbortController();void this.audio.playYard(NYE_CROWD,{signal:this.crowd.signal,fallback:null}).catch(()=>{});}
 /** Something new has started: the line, the sound and, on the desk, the first call. */
 private arrive(after?:string|null){
  const stage=stageOf(this.state);clearTimeout(this.timer);this.call=undefined;this.options.onShow(!!stage?.called);
  if(stage?.called){this.said='Hands on the desk. Teams are in the tunnel.';this.timer=window.setTimeout(()=>this.callCue(),2200);}
  else if(!stage){if(this.state.ending==='football')this.say('gaffer.seating.grandstand_complete');else this.said='Lovely job. See you at the next one.';}
  else if(after)this.say(after);
  else if(stage.voice&&!(stage.id==='stand-by'&&this.state.cue))this.say(stage.voice);else this.said=stage.caption;
 }
 private callCue(){if(this.dead||!stageOf(this.state)?.called)return;
  // No call while anybody is still coming off the line.
  if(!this.scene?.lineClear){this.timer=window.setTimeout(()=>this.callCue(),400);return;}
  this.say(CUE(this.state.cue));this.call={cue:this.state.cue,said:null,asked:performance.now()};this.render();}
 /** How far through the call Jim is; negative until he says go. */
 private sinceGo():number|null{const c=this.call;if(!c)return null;const now=performance.now();if(c.said===null){let live=false;try{live=this.audio.getVoiceState().currentEvent===CUE(c.cue);}catch{/* sound is off */}if(live||now-c.asked>1500)c.said=now;else return -9;}return (now-c.said)/1000-GO[c.cue];}
 private frame(){
  this.crank();this.pad();const go=this.sinceGo();if(go!==null&&go>TOO_LATE){this.call=undefined;this.message='Missed it. Jim’s calling that one again.';this.callCue();}const desk=this.root.querySelector<HTMLElement>('.rv-desk');if(desk){const light=go===null?'wait':go<-.15?'standby':'go';if(desk.dataset.light!==light){desk.dataset.light=light;desk.querySelector('strong')!.textContent=light==='go'?'GO!':light==='standby'?'STAND BY':'LISTEN';}desk.style.setProperty('--fill',String(go===null||go<-1.4?0:Math.min(1,1+go/1.4)));}
  for(const [id,b] of this.marks){const t=[...TASKS.spot,...TASKS.tick,...tasksNow(this.state)].find(x=>x.id===id),at=id==='way'?this.scene!.way():t&&this.scene!.mark(t);b.hidden=!at;if(at)b.style.transform=`translate(${Math.round(at.x)}px,${Math.round(at.y)}px) translate(-50%,-50%)`;}
 }
 // ---- hands on -----------------------------------------------------------
 /** Hands-on, the crew keep the work coming in order and the player's own pieces come to them. */
 private crank(){
  this.moveOn();
  const scene=this.scene!,stage=stageOf(this.state);if(!stage?.jobs||!this.state.hands||this.busy||this.crew.on)return;
  if(stage.id==='check'){scene.startRounds();return;}if(stage.id==='still-alight'){scene.startRun();return;}
  this.give();
 }
 /** The next piece to whoever's turn it is. */
 private give(){
  const next=nextOff(this.state,this.claimed().filter(id=>tasksNow(this.state).some(t=>t.id===id)));if(!next)return;if(next.yours)this.byHand.add(next.task.id);this.scene!.begin(next.task,next.yours);if(!this.busy)this.render();
 }
 /** Nobody plays to stand and watch: a few seconds after the last thing in the player's hands the picture cuts to their next piece, already in their hands, or to the next job. */
 private moveOn(){
  const now=performance.now(),s=this.state.hands&&!this.busy&&!this.crew.on&&!this.scene!.you&&!document.hidden?skipAhead(this.state,[...this.byHand]):null;
  if(!s){this.idleFrom=0;return;}if(!this.idleFrom){this.idleFrom=now;return;}if(now-this.idleFrom<WATCH*1000)return;this.idleFrom=0;
  this.cut(s,s===this.state?'Yours is ready.':s.stage===this.state.stage?'The crew bring the next few.':'The crew get the rest done.');
 }
 /** Dark, everything where the saved job says, light again. */
 private cut(next:typeof this.state,words:string){
  const moved=next.stage!==this.state.stage,same=next===this.state;this.busy=true;this.state=next;saveStadiumPyro(next);this.black.textContent=words;this.black.classList.add('on');this.render();
  this.timer=window.setTimeout(()=>{if(this.dead)return;if(!same){this.byHand.clear();this.helped.clear();this.scene!.cut(next);}this.message='';
   const from=performance.now();this.fetch(()=>{this.scene!.reframe();
    this.timer=window.setTimeout(()=>{if(this.dead)return;this.black.classList.remove('on');this.busy=false;if(moved)this.arrive();this.render();},Math.max(150,DARK-(performance.now()-from)));});},FADE);
 }
 /** In the dark, and a little at a time so the phone keeps up: the walk to the player's next piece, until it is in their hands. */
 private fetch(then:()=>void,left=FETCH){
  if(this.dead)return;const scene=this.scene!,until=performance.now()+12;if(!this.state.hands||this.crew.on||!skipAhead(this.state,[...this.byHand])){then();return;}
  while(left>0&&!scene.you&&performance.now()<until){this.give();scene.hurry(.04);left-=.04;}
  if(left>0&&!scene.you)this.timer=window.setTimeout(()=>this.fetch(then,left),0);else then();
 }
 /** The stick to the scene, and the pad's own words, bar and sounds. */
 private pad(){
  const scene=this.scene!,h=scene.you,key=h?h.kind+h.label:'';scene.hand=this.stick.read();if(key!==this.holding){this.holding=key;this.stick.clear();this.render();}
  const fast=h&&(h.kind==='push')?Math.abs(h.body.speed):0;if(fast>.15&&!this.rolling)this.rolling=this.audio.startYardLoop(LOOP.rolling,{volume:.0001,fadeIn:.1});if(this.rolling){if(!h||h.kind!=='push'){this.rolling.stop(.15);this.rolling=undefined;}else{this.rolling.setVolume(Math.min(.5,fast*.2));this.rolling.setRate(.8+fast*.12);}}
  if(!h)return;if(h.hiss&&performance.now()-this.hissAt>650){this.hissAt=performance.now();void this.audio.playYard(LOOP.hiss,{volume:.4,rate:.75,fallback:null}).catch(()=>{});}
  const info=this.root.querySelector<HTMLElement>('.sp-info');if(!info)return;
  // Along the way still to go, not as the crow flies: it matters going round the tunnel.
  let away=h.fit?.off??0;if(h.route.length>1)away=h.route.reduce(([d,x,z],[a,b])=>[d+Math.hypot(a-x,b-z),a,b],[0,h.body.x,h.body.z])[0];
  const left=tasksNow(this.state).length-this.state.done.length,[big,small]=h.kind==='spray'?[Math.max(0,Math.ceil(RUN_ON-h.clock))+'s',left+' still alight']:h.kind==='rounds'?[this.state.done.length+' / 15','ticked off']:[h.fit!.on?'STOP THERE':away<9.95?away.toFixed(1)+' m':Math.round(away)+' m',h.fit!.on?'you’re on it':h.fit!.off<1.3?h.fit!.turn>.6?'square it up':'nearly there':'to the tape'];
  if(info.dataset.v!==big+small){info.dataset.v=big+small;info.querySelector('b')!.textContent=big;info.querySelector('small')!.textContent=small;info.classList.toggle('ok',!!h.fit?.on);info.classList.toggle('hot',h.kind==='spray'&&h.clock>RUN_ON-10);}
 }
 private hands(e:HandsEvent){
  if(e==='yours'){const h=this.scene!.you!;this.message=this.toldFor===h.kind?'':HOW[h.kind];this.toldFor=h.kind;this.audio.play('select');}
  else if(e==='bang'){this.state={...this.state,bang:this.state.bang+1};this.message='Bang on the tape.';}
  else if(e==='down')this.message='That’ll do. The crew squared it up.';
  else if(e==='knock'){this.state={...this.state,bumps:this.state.bumps+1};this.message='Mind out! Steady with it.';void this.audio.playYard('kit.flight_case_1',{volume:.3,fallback:null}).catch(()=>{});}
  else if(e==='grass')this.said='Oi! Off the grass. The groundsman’s watching.';
  else if(e==='help'){this.message='The others are running on to give you a hand.';for(const t of tasksNow(this.state).filter(t=>!this.state.done.includes(t.id)&&!this.claimed().includes(t.id))){this.helped.add(t.id);this.scene!.begin(t);}}
  if(e!=='hiss'){saveStadiumPyro(this.state);this.render();}
 }
 /** Back to tapping and watching, or hands on again. */
 private swap(hands:boolean){this.state={...this.state,hands};saveStadiumPyro(this.state);this.audio.play('click');this.message=hands?'Right, you’re on the kit.':'The crew have got it. Tap the number that goes next.';this.scene!.setHands(hands);if(!hands)this.byHand.clear();this.render();}
 private endLoops(){this.rolling?.stop(.1);this.rolling=undefined;}
 // ---- play ---------------------------------------------------------------
 private claimed(){return this.scene?.claimed??[];}
 private act(action:string,id:string){
  if(action==='exit'){this.options.onExit();return;}const scene=this.scene,stage=stageOf(this.state);if(!scene||this.busy)return;
  if(action==='overview'){const b=this.root.querySelector('.rv-look')!,on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',String(on));scene.setOverview(on);return;}
  if(action==='restart'){if(confirm('Start this shift again from the beginning?'))this.restart();return;}
  if(['hands','take','mark','sneak','cue'].includes(action))this.crew.mine();
  if(action==='hands'){this.swap(id==='on');return;}
  if(action==='take'){const t=freeTask(this.state,this.claimed());if(!t)return;this.byHand.add(t.id);scene.begin(t,true);this.message='Number '+t.label+' is yours.';this.render();return;}
  if(action==='sneak'){this.leave(true);return;}
  if(action==='mark'){
   const pick=pickMark(this.state,id,this.claimed());
   if(!pick.ok){if(!pick.wanted&&!pick.out)return;this.state={...this.state,mistakes:this.state.mistakes+1};saveStadiumPyro(this.state);this.audio.play('invalid');this.message=pick.out?'That one is out. Look for the flame still going.':'Not that one. Number '+pick.wanted!.label+' goes next.';this.render();return;}
   this.byHand.add(id);this.audio.play('select');this.message='';scene.begin(pick.task);this.render();return;
  }
  if(action==='cue'&&stage)this.press(Number(id));
 }
 private press(which:number){
  const stage=stageOf(this.state),scene=this.scene!;if(!stage?.cues)return;const cue=this.state.cue;
  if(stage.called){
   const go=this.sinceGo();if(go===null)return;
   if(which!==cue){this.state=pressCue(this.state,which);saveStadiumPyro(this.state);this.audio.play('invalid');this.call=undefined;clearTimeout(this.timer);this.say('gaffer.pyro.wrong');this.timer=window.setTimeout(()=>this.callCue(),3400);this.render();return;}
   if(go<-.25){this.message='Too early! Wait for Jim’s go.';this.audio.play('invalid');this.render();return;}
   const grade=pressGrade(Math.max(0,go));if(grade!=='late')this.state={...this.state,onTime:this.state.onTime+1};this.message=grade==='bang on'?'BANG ON! '+this.state.onTime+' in time.':grade==='good'?'Good call. '+this.state.onTime+' in time.':'Bit late, but they’re up.';scene.fire(cue,grade==='bang on'?1.12:grade==='good'?1:.8);this.audio.flameBurst(cue===4?2.8:1.6);if(cue===0||cue===4)this.roar();this.call=undefined;const next=pressCue(this.state,which);
   if(next.stage===stage.id){this.state=next;this.said=grade==='late'?'Sharper on the next one.':'Lovely.';this.timer=window.setTimeout(()=>this.callCue(),cue===0?5200:3200);}
   // Let the last one burn out on the desk before the step changes.
   else{this.busy=true;this.said='Look at that!';this.timer=window.setTimeout(()=>{this.busy=false;this.state=next;scene.sync(next);this.arrive();this.render();},4300);}
   saveStadiumPyro(next);this.render();return;
  }
  if(which!==cue)return;this.audio.play('click');
  if(stage.id==='home'){this.leave(false);return;}
  if(stage.id==='crew-out')cue===0?scene.radioCheck():scene.crewOut();
  if(stage.id==='stand-by')cue===0?scene.crewIn():scene.radioCheck();
  if(stage.id==='stand-back'&&cue===0)scene.standBack();
  // Nobody waits for the last ones to walk in, or to walk clear.
  if((stage.id==='stand-by'||stage.id==='stand-back')&&cue===1&&!scene.idle){this.cut(pressCue(this.state,which),stage.id==='stand-by'?'Everybody in, one on each unit.':'Everybody clear of the line.');return;}
  const was=this.state.stage,after=stage.after?.[cue]??null;this.state=pressCue(this.state,which);saveStadiumPyro(this.state);scene.sync(this.state);this.message='';
  if(this.state.stage!==was)this.arrive(after);else if(after)this.say(after);else this.said={'crew-out':'Fifteen ready. Go and get yourselves a cuppa.','stand-by':'One each. Stand by your own unit.'}[stage.id]??'Controller’s got it. Nobody goes back on.';
  this.render();
 }
 /** The van goes and so does everybody else, or everybody but number 8. */
 private leave(sneak:boolean){
  const scene=this.scene!;if(!canSneak(this.state))return;const gone=this.state.stage===COMPLETE,next=sneak?sneakIn(this.state):pressCue(this.state),done=()=>{this.state=next;scene.sync(next);this.arrive();this.render();};saveStadiumPyro(next);this.message='';
  if(gone){scene.takeSeat(false);done();return;}
  this.busy=true;this.said=sneak?'Fourteen, on the van… hang on. Where’s number '+YOU+'?':words('truck.door');if(!sneak)this.voice.enter('door:'+(++this.last),'truck.door');this.audio.play('doors');this.render();
  if(!sneak)this.timer=window.setTimeout(()=>{if(this.dead||!this.busy)return;this.audio.play('complete');this.cut(next,'And that’s everybody home.');},OFF*1000);
  void scene.sendVan(sneak).then(()=>{if(this.dead||this.state===next)return;clearTimeout(this.timer);this.busy=false;this.audio.play('complete');done();});
 }
 private landed(id:string){const was=this.state.stage;const mine=this.byHand.delete(id)||!this.helped.delete(id)&&this.state.hands&&(/^spot|^tick/.test(id))&&!!this.scene!.you;this.state=finishTask(this.state,id,mine);saveStadiumPyro(this.state);if(!this.busy)this.audio.play('place');this.scene!.sync(this.state);if(this.state.stage!==was){this.message='';this.arrive();}this.render();}
 private restart(){this.crew.turn.off();this.endLoops();this.scene!.destroy();this.scene=undefined;this.state={...initialStadiumPyro(),hands:this.state.hands};saveStadiumPyro(this.state);this.byHand.clear();this.helped.clear();this.message='';this.voice.reset();this.crowd?.abort();clearTimeout(this.timer);this.call=undefined;this.render();void this.open();}
 // ---- picture ------------------------------------------------------------
 private render(){
  const s=this.state,stage=stageOf(s),i=stageAt(s.stage),done=i<0?STAGES.length:i,put=(k:string,v:string)=>{const e=this.text(k);if(e.textContent!==v)e.textContent=v;},sneaky=s.ending==='football';
  Object.assign(this.root.dataset,{stage:s.stage,cue:String(s.cue),done:String(s.done.length),byhand:String(s.byHand),mistakes:String(s.mistakes),flames:String(outCount(s,'flame')),ending:s.ending??'',hands:s.hands?this.scene?.you?.kind??'wait':'watch',bang:String(s.bang),ontime:String(s.onTime),ready:String(!!this.scene),crew:String(!!stage)});
  put('step',!stage?sneaky?'YOU SAW NOTHING':'SHIFT COMPLETE':'STEP '+(i+1)+' OF '+STAGES.length);this.text('bar').style.width=done/STAGES.length*100+'%';
  put('title',stage?.title??(sneaky?'Best seat in the house':'All out, all home'));put('brief',stage&&(!s.hands&&stage.tap||stage.brief)||(sneaky?'Everybody else went home. You found a seat, and nobody has asked to see your ticket.':'Fifteen flames out, fifteen checked, one van on the road. You can still hear the crowd from the gate…'));put('caption',this.said||stage?.caption||'');put('message',this.message);
  const claimed=this.claimed(),mine=this.scene?.you,shown=stage?.jobs&&!s.hands?marksShown(s,claimed):[],next=stage?.jobs?openTasks(s,claimed)[0]:undefined,off=this.scene&&!this.busy?'':' disabled',box=this.text('controls');let html='';
  if(!stage)html='<div class="rv-score"><span><b>'+s.byHand+'</b>done by you</span><span><b>'+(s.hands?s.bang:s.mistakes)+'</b>'+(s.hands?'bang on the tape':'wrong picks')+'</span><span><b>'+s.onTime+' / 5</b>calls in time</span>'+(s.hands?'<span><b>'+s.bumps+'</b>knocks</span>':'')+'</div><button class="rv-main" data-rv="exit">Back to Jobs</button><button data-rv="restart"'+off+'>Work it again</button>';
  else if(stage.called)html='<div class="rv-desk" data-light="wait"><strong>LISTEN</strong><div>'+stage.cues!.map((c,k)=>'<button data-rv="cue" data-id="'+k+'" class="'+(k<s.cue?'fired':'')+'"'+(k<s.cue?' disabled':off)+' aria-label="Cue '+c+'">'+c+'</button>').join('')+'</div></div>';
  else if(stage.cues)html=(s.cue?'<p class="rv-ticked">'+stage.cues.slice(0,s.cue).map(c=>'✓ '+c.toLowerCase()).join(' &nbsp; ')+'</p>':'')+stage.cues.map((c,k)=>k===s.cue?'<button class="rv-main" data-rv="cue" data-id="'+k+'"'+off+'>'+c+'</button>':'').join('');
  else if(s.hands&&mine)html='<div class="sp-hands">'+HAND_PAD+'<div class="sp-side"><div class="sp-info"><b></b><small></small></div>'+(mine.kind==='spray'?'<button class="sp-spray" type="button" aria-label="Hold to spray">SPRAY</button>':'<span class="sp-what">'+(mine.kind==='rounds'?'CHECK EVERY ONE':(mine.kind==='push'?'UNIT ':'CARRYING ')+mine.label)+'</span>')+'</div></div>';
  else if(s.hands){const list=tasksNow(s),free=TAKE.includes(s.stage)?freeTask(s,claimed):undefined,yours=claimed.map(id=>list.find(t=>t.id===id)).find(t=>t&&this.byHand.has(t.id));
   html='<div class="rv-next"><b class="small">'+(yours?'YOU’RE ON '+yours.label:'CREW ON IT')+'</b><small>'+(yours?'coming to you now':(list.length-s.done.length)+' still to go')+'</small></div><button class="sp-take" data-rv="take"'+(free&&!yours?off:' disabled')+'>'+(free&&!yours?'Take '+free.label+' yourself':'Stand by')+'</button><button data-rv="hands" data-id="off"'+off+'>Just watch</button>';}
  else{const list=tasksNow(s),t=next??list.find(x=>!s.done.includes(x.id)),match=next?.pick==='match',lead=!next?'':next.pick==='look'?'LOOK FOR THE FLAME':next.pick==='any'?'TAP A UNIT':s.stage==='setup'||s.stage==='mats'?'NEXT OFF THE VAN':s.stage==='load'?'VAN NEEDS NEXT':'NEXT TO GO';
   html='<div class="rv-next">'+(next?'<span>'+lead+'</span><b'+(match?'':' class="small"')+'>'+(match?next.label:NAMES[next.kit])+'</b><small>'+(match?NAMES[next.kit]:next.pick==='look'?'tap the unit':shown.length+' to go in this row')+'</small>':'<span>'+(t?NAMES[t.kit]:'')+'</span><b class="small">Crew on it…</b><small>'+(list.length-s.done.length)+' still to go</small>')+'</div><div class="rv-count"><b>'+s.done.length+'</b> / '+list.length+'</div><button data-rv="hands" data-id="on" class="sp-on"'+off+'>Hands on: I’ll do it</button>';}
  if(box.dataset.html!==html){box.dataset.html=html;box.innerHTML=html;}box.dataset.kind=!stage?'end':stage.called?'desk':stage.cues?'cues':s.hands?mine?'hands':'wait':'kit';
  this.renderMarks(shown);
 }
 private renderMarks(shown:readonly Task[]){
  const s=this.state,ready=!!this.scene&&!this.busy,done=s.stage==='check'?TASKS.tick.filter(t=>s.done.includes(t.id)):[],want=new Map<string,{t?:Task;done:boolean}>();
  if(ready){for(const t of shown)want.set(t.id,{t,done:false});for(const t of done)want.set(t.id,{t,done:true});if(canSneak(s))want.set('way',{done:false});}
  const host=this.root.querySelector('.rv-marks')!;for(const [id,b] of this.marks)if(!want.has(id)){b.remove();this.marks.delete(id);}
  for(const [id,{t,done}] of want){let b=this.marks.get(id);if(!b){b=document.createElement('button');b.hidden=true;b.dataset.id=id;host.append(b);this.marks.set(id,b);}
   b.dataset.rv=t?'mark':'sneak';b.disabled=done;b.className='rv-mark '+(t?t.kit:'way')+(done?' done':'');const text=t?done?'✓':t.label:'?';if(b.textContent!==text)b.textContent=text;
   b.setAttribute('aria-label',t?NAMES[t.kit].toLowerCase()+' '+t.label+(done?', done':''):'A gate left open. You can hear the football.');}
 }
 destroy(){this.dead=true;this.endLoops();this.ac.abort();clearTimeout(this.timer);this.crowd?.abort();this.scene?.destroy();this.voice.destroy();this.options.onShow(false);document.body.classList.remove('has-vt-job');this.root.remove();}
}

import {photoButton} from '../ui/shift-photo';
import {spreadMarks} from './mark-spread';
import {ChapterVoice} from '../game/chapter-voice';
import {PYRO_GAFFER_CUES,type AudioEngine} from '../game/audio';
import {CrewChat} from '../game/crew-chat';
import {afterSceneShell,sceneLoading} from '../render/scene-performance';
import {NyeFinaleAudio} from './nye-finale-audio';
import {STAGES,stageTasks,vanFor,type Kit} from './riverside-plan';
import type {RiversideScene} from './riverside-scene';
import {COMPLETE,crewTasks,finishTask,initialRiverside,loadRiverside,nextTask,openTasks,outCount,pickMark,pressCue,saveRiverside,stageOf} from './riverside-state';
import '../venues/venue-job.css';
import './riverside.css';
import {CrewShiftTurn} from './crew-shift';
import {PanelGlass} from '../venues/panel-glass';
/** The riverside shift's screen: numbered marks over the 3D bank while kit moves,
 * and Jim on the comms calling a made-up show desk at midnight. Game cues only. */
const NAMES:Record<Kit,string>={fence:'FENCE RUN',dolly:'LIGHTING DOLLY',cable:'CABLE RUN',ramp:'CABLE RAMP',mat:'MAT',extinguisher:'EXTINGUISHER',flame:'FLAME UNIT'};
/** Seconds into each recording when Jim says go. */
const GO=[2.7,2.1,2.4,2.1,2.35] as const;
const LINE=(id:string)=>'gaffer.pyro.'+id;
const words=(id:string)=>PYRO_GAFFER_CUES.find(c=>c.event===LINE(id))?.caption??'';
type Call={cue:number;said:number|null;asked:number};
export class RiversideJob{
 readonly root=document.createElement('section');private readonly voice:ChapterVoice;private readonly chat:CrewChat<'riverside'>;private readonly finale:NyeFinaleAudio;private scene?:RiversideScene;private state=loadRiverside();
 private readonly ac=new AbortController();private readonly byHand=new Set<string>();private marks=new Map<string,HTMLButtonElement>();private readonly crew:CrewShiftTurn;private call?:Call;private timer=0;private dead=false;private busy=false;private message='';private said='';private last=0;
 constructor(host:HTMLElement,private readonly audio:AudioEngine,private readonly options:{onExit:()=>void;onShow:(live:boolean)=>void}){
  this.root.className='vt-job rv-job';this.root.dataset.testid='riverside-job';
  this.root.innerHTML='<header class="vt-head"><div><small>NEW YEAR’S EVE · RIVERSIDE</small><h2>Pyro Crew &amp; lights</h2></div><button data-rv="exit">Save &amp; exit</button></header><main class="vt-body rv-body"><div class="vt-view rv-view"><div class="rv-marks"></div><button class="rv-look" data-rv="overview" aria-pressed="false">Whole site</button></div><aside class="vt-panel rv-panel"><div class="rv-steps"><span data-rv-text="step"></span><i><b data-rv-text="bar"></b></i></div><h3 data-rv-text="title"></h3><p data-rv-text="brief"></p><p class="rv-jim" aria-live="polite"><b>JIM</b><span data-rv-text="caption"></span></p><div class="pt-crew"></div><div class="rv-controls" data-rv-text="controls"></div><p class="rv-message" data-rv-text="message" aria-live="polite"></p><footer><small>Made-up game show. Not a real procedure.</small><button data-rv="restart">Restart</button></footer></aside></main>';
  host.append(this.root);document.body.classList.add('has-vt-job');new PanelGlass(this.root,{live:d=>!!d.stage&&d.stage!=='complete',play:'.rv-controls',words:'.rv-steps,h3,p[data-rv-text=brief],.rv-jim',notes:'.rv-message',crew:true},this.ac.signal);
  // The line on screen is always shown, so the shared subtitle has nothing to add.
  this.voice=new ChapterVoice(audio,{hidden:true,textContent:''});this.chat=new CrewChat(audio,'riverside');this.finale=new NyeFinaleAudio(audio);
  const on={signal:this.ac.signal};
  this.crew=new CrewShiftTurn({root:this.root,audio,render:()=>this.render(),move:()=>this.state.stage+this.state.cue+'/'+this.state.done.length,go:()=>this.sinceGo(),cue:()=>this.press(this.state.cue),
   showing:()=>{const s=stageOf(this.state);return !!s?.called||s?.id==='show';},state:()=>{const s=stageOf(this.state);return !s?'done':this.busy||!this.scene?'wait':s.called?'desk':s.cues?'button':'kit';},moving:()=>!!this.scene&&!this.scene.idle,
   kit:all=>{const out=stageOf(this.state)!.way==='out',held=this.claimed();if(all)for(const t of crewTasks(this.state,held))this.scene!.begin(t,out);else{const t=held.length?undefined:nextTask(this.state);if(t)this.scene!.begin(t,out);}}},this.ac.signal);
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-rv]');if(b&&!b.disabled)void this.act(b.dataset.rv!,b.dataset.id??'');},on);
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();options.onExit();}else if(this.call&&/^[1-5]$/.test(e.key))void this.act('cue',String(+e.key-1));},on);
  let from=0,drag=-1;const view=this.view();view.addEventListener('pointerdown',e=>{if((e.target as HTMLElement).closest('button'))return;drag=e.pointerId;from=e.clientX;},on);window.addEventListener('pointermove',e=>{if(e.pointerId!==drag)return;this.scene?.orbit((from-e.clientX)*.005);from=e.clientX;},on);for(const end of ['pointerup','pointercancel'] as const)window.addEventListener(end,e=>{if(e.pointerId===drag)drag=-1;},on);
  this.render();const loading=sceneLoading(view);
  void afterSceneShell().then(async()=>{if(this.dead)return;try{const {RiversideScene}=await import('./riverside-scene'),scene=await RiversideScene.create(view,this.state,id=>this.landed(id));if(this.dead){scene.destroy();return;}this.scene=scene;this.clock(scene);loading.remove();this.arrive();this.render();}catch(error){console.error('Riverside could not load',error);loading.textContent='The riverside could not load. Save & exit, then open it again.';}});
 }
 /** The picture's clock, and the crew's. */
 private clock(scene:RiversideScene){scene.onFrame=()=>this.frame();scene.onClock=(dt,step)=>this.crew.run(dt,step,()=>false);}
 private view(){return this.root.querySelector<HTMLElement>('.rv-view')!;}
 private text(name:string){return this.root.querySelector<HTMLElement>('[data-rv-text="'+name+'"]')!;}
 // ---- Jim ----------------------------------------------------------------
 private say(id:string){this.said=words(id);this.voice.enter(id+':'+(++this.last),LINE(id));}
 /** The Pyro Crew's own chat, on the kit steps only: never while a line is held, cleared or called. */
 private chatter(){
  const id=this.state.stage,moment=id==='mats'?'kit':id==='flames'?'ready':id==='flames-in'?'after':id===COMPLETE?'done':null;
  if(moment)this.chat.at(moment,()=>this.state.stage===id);
 }
 /** Something new has started: the line, the sound and, at midnight, the first call. */
 private arrive(after?:string|null){
  this.chatter();const stage=stageOf(this.state),show=stage?.id==='show';clearTimeout(this.timer);this.call=undefined;
  if(stage?.id==='clear'||stage?.called)this.finale.warm();this.finale.setLive(show,show&&after!==undefined);this.options.onShow(show);
  if(stage?.called){if(after)this.say(after);else this.said='Hands on the desk.';this.timer=window.setTimeout(()=>this.callCue(),after?4200:1200);}
  else if(after)this.say(after);else if(stage?.voice)this.say(stage.voice);else this.said=stage?.caption??words('wrap');
 }
 private callCue(){if(this.dead||!stageOf(this.state)?.called)return;this.say('cue'+(this.state.cue+1));this.call={cue:this.state.cue,said:null,asked:performance.now()};this.render();}
 /** How far through the call Jim is; negative until he says go. */
 private sinceGo():number|null{const c=this.call;if(!c)return null;const now=performance.now();if(c.said===null){let live=false;try{live=this.audio.getVoiceState().currentEvent===LINE('cue'+(c.cue+1));}catch{/* sound is off */}if(live||now-c.asked>1500)c.said=now;else return -9;}return (now-c.said)/1000-GO[c.cue];}
 private frame(){
  const go=this.sinceGo(),desk=this.root.querySelector<HTMLElement>('.rv-desk');if(desk){const light=go===null?'wait':go<-.15?'standby':'go';if(desk.dataset.light!==light){desk.dataset.light=light;desk.querySelector('strong')!.textContent=light==='go'?'GO!':light==='standby'?'STAND BY':'LISTEN';}}
  const shown:{b:HTMLButtonElement;at:{x:number;y:number}}[]=[];for(const [id,b] of this.marks){const t=openTasks(this.state,[]).find(x=>x.id===id)??stageTasks(stageOf(this.state)??{} as never).find(x=>x.id===id),at=t&&this.scene!.mark(t);b.hidden=!at;if(at)shown.push({b,at});}
  spreadMarks(shown.map(m=>m.at),this.root.querySelector('.rv-marks')!.clientWidth).forEach((p,i)=>{shown[i].b.style.transform=`translate(${Math.round(p.x)}px,${Math.round(p.y)}px) translate(-50%,-50%)`;});
 }
 // ---- play ---------------------------------------------------------------
 private claimed(){return this.scene?.claimed??[];}
 private async act(action:string,id:string){
  if(action==='exit'){this.options.onExit();return;}const scene=this.scene,stage=stageOf(this.state);if(!scene||this.busy)return;
  if(action==='overview'){const b=this.root.querySelector('.rv-look')!,on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',String(on));scene.setOverview(on);return;}
  if(action==='restart'){if(confirm('Start this shift again from the beginning?')){this.restart();}return;}
  if(action==='mark'||action==='cue')this.crew.mine();
  if(action==='mark'){
   const pick=pickMark(this.state,id,this.claimed());
   if(!pick.ok){if(!pick.wanted)return;this.state={...this.state,mistakes:this.state.mistakes+1};saveRiverside(this.state);this.audio.play('invalid');this.message='Not that one. The van has number '+pick.wanted.label+' next.';this.render();return;}
   this.byHand.add(id);this.audio.play('select');this.message='';scene.begin(pick.task,stage!.way==='out');this.render();return;
  }
  if(action==='cue')this.press(Number(id));
 }
 private press(which:number){
  const stage=stageOf(this.state),scene=this.scene!;if(!stage?.cues)return;const cue=this.state.cue;
  if(stage.called){
   const go=this.sinceGo();if(go===null)return;
   if(which!==cue){this.state=pressCue(this.state,which);saveRiverside(this.state);this.audio.play('invalid');this.call=undefined;clearTimeout(this.timer);this.say('wrong');this.timer=window.setTimeout(()=>this.callCue(),3400);this.render();return;}
   if(go<-.35){this.message='Right button. Wait for Jim’s go.';this.render();return;}
   this.message='';scene.fire(cue);this.audio.flameBurst(cue===4?2.8:1.6);this.call=undefined;this.state=pressCue(this.state,which);saveRiverside(this.state);
   if(stageOf(this.state)===stage){this.said='Lovely.';this.timer=window.setTimeout(()=>this.callCue(),2300);}else this.timer=window.setTimeout(()=>{scene.sync(this.state);this.arrive(null);this.render();},2600);
   this.render();return;
  }
  if(which!==cue)return;this.audio.play('click');const after=stage.after?.[cue]??null;
  if(stage.id==='clear'){if(cue===0)scene.radioCheck();if(cue===1)void scene.clearCrews(true);}
  if(stage.id==='made-safe')void scene.clearCrews(false);
  if(stage.id==='send'){this.busy=true;this.said=stage.caption;this.render();this.audio.play('doors');void scene.sendVans().then(()=>{if(this.dead)return;this.busy=false;this.audio.play('complete');this.next(cue,'wrap');});return;}
  this.next(cue,after);
 }
 private next(which:number,after:string|null){const was=this.state.stage;this.state=pressCue(this.state,which);saveRiverside(this.state);if(this.state.stage!==was){this.scene!.sync(this.state);this.message='';this.arrive(after);}else if(after)this.say(after);this.render();}
 private landed(id:string){const was=this.state.stage;this.state=finishTask(this.state,id,this.byHand.delete(id));saveRiverside(this.state);this.audio.play('place');this.scene!.sync(this.state);if(this.state.stage!==was){this.message='';this.arrive();}this.render();}
 private restart(){this.crew.turn.off();this.scene!.destroy();this.scene=undefined;this.state=initialRiverside();saveRiverside(this.state);this.byHand.clear();this.message='';this.voice.reset();this.chat.reset();clearTimeout(this.timer);this.call=undefined;const loading=sceneLoading(this.view());this.render();void import('./riverside-scene').then(({RiversideScene})=>RiversideScene.create(this.view(),this.state,id=>this.landed(id))).then(s=>{if(this.dead){s.destroy();return;}this.scene=s;this.clock(s);loading.remove();this.arrive();this.render();});}
 // ---- picture ------------------------------------------------------------
 private render(){
  const s=this.state,stage=stageOf(s),i=STAGES.findIndex(x=>x.id===s.stage),done=i<0?STAGES.length:i,put=(k:string,v:string)=>{const e=this.text(k);if(e.textContent!==v)e.textContent=v;};
  Object.assign(this.root.dataset,{stage:s.stage,cue:String(s.cue),done:String(s.done.length),byhand:String(s.byHand),mistakes:String(s.mistakes),flames:String(outCount(s,'flame')),dollies:String(outCount(s,'dolly')),ready:String(!!this.scene),crew:String(!!stage)});
  put('step',s.stage===COMPLETE?'SHIFT COMPLETE':'STEP '+(i+1)+' OF '+STAGES.length);this.text('bar').style.width=done/STAGES.length*100+'%';
  put('title',stage?.title??'All back, all accounted for');put('brief',stage?.brief??'Fifteen flame units, twelve lighting dollies, every cable and panel. Three vans on the road.');put('caption',this.said||stage?.caption||'');put('message',this.message);
  const claimed=this.claimed(),open=stage?.kits?openTasks(s,claimed):[],next=open[0],off=this.scene&&!this.busy?'':' disabled',box=this.text('controls');let html='';
  if(!stage)html='<div class="rv-score"><span><b>'+s.byHand+'</b>placed by you</span><span><b>'+s.mistakes+'</b>wrong picks</span></div><button class="rv-main" data-rv="exit">Back to Jobs</button><button data-rv="restart"'+off+'>Work it again</button>';
  else if(stage.called)html='<div class="rv-desk" data-light="wait"><strong>LISTEN</strong><div>'+stage.cues!.map((c,k)=>'<button data-rv="cue" data-id="'+k+'" class="'+(k<s.cue?'fired':'')+'"'+(k<s.cue?' disabled':off)+' aria-label="Cue '+c+'">'+c+'</button>').join('')+'</div></div>';
  else if(stage.cues)html=(s.cue?'<p class="rv-ticked">'+stage.cues.slice(0,s.cue).map(c=>'✓ '+c.toLowerCase()).join(' &nbsp; ')+'</p>':'')+stage.cues.map((c,k)=>k===s.cue?'<button class="rv-main" data-rv="cue" data-id="'+k+'"'+off+'>'+c+'</button>':'').join('')+(stage.id==='show'?photoButton('Riverside, New Year’s Eve'):''); /* the picture is taken while it is all lit: by the finish it is back on the vans */
  else{const total=stageTasks(stage).length,t=next??stageTasks(stage).find(x=>!s.done.includes(x.id));
   html='<div class="rv-next">'+(next?'<span>'+(next.pick==='match'?(stage.way==='out'?'NEXT OFF THE VAN':'VAN NEEDS NEXT'):'TAP A MARK')+'</span><b'+(next.pick==='match'?'':' class="small"')+'>'+(next.pick==='match'?next.label:NAMES[next.kit])+'</b><small>'+(next.pick==='match'?NAMES[next.kit]:open.length+' to go here')+'</small>':'<span>'+(t?NAMES[t.kit]:'')+'</span><b class="small">Crew on it…</b><small>'+(total-s.done.length)+' still to go</small>')+'</div><div class="rv-count"><b>'+s.done.length+'</b> / '+total+'</div>';}
  if(box.dataset.html!==html){box.dataset.html=html;box.innerHTML=html;}box.dataset.kind=!stage?'end':stage.called?'desk':stage.cues?'cues':'kit';
  const host=this.root.querySelector('.rv-marks')!,want=this.scene?open:[];for(const [id,b] of this.marks)if(!want.some(t=>t.id===id)){b.remove();this.marks.delete(id);}
  for(const t of want)if(!this.marks.has(t.id)){const b=document.createElement('button');b.dataset.rv='mark';b.dataset.id=t.id;b.textContent=t.label;b.hidden=true;b.className='rv-mark '+t.kit;b.setAttribute('aria-label',NAMES[t.kit].toLowerCase()+' '+t.label+(t.pick==='match'?', '+vanFor(t).id.replace('-',' ')+' van':''));host.append(b);this.marks.set(t.id,b);}
 }
 destroy(){this.dead=true;this.chat.destroy();this.ac.abort();clearTimeout(this.timer);saveRiverside(this.state);this.finale.destroy();this.scene?.destroy();this.voice.destroy();this.options.onShow(false);document.body.classList.remove('has-vt-job');this.root.remove();}
}

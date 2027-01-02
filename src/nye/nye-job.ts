import {GlassControls} from '../plant/glass-controls';
import type {AudioEngine} from '../game/audio';
import {ChapterVoice,CHAPTER_CUES} from '../game/chapter-voice';
import {JobSound} from '../game/job-sound';
import {CREW_ROW,CrewTurn} from '../plant/crew-turn';
import {afterSceneShell,sceneLoading} from '../render/scene-performance';
import {setHtml,setText} from '../ui/steady-text';
import {HAND_PAD,HandStick} from './hand-drive';
import {NyeFinaleAudio} from './nye-finale-audio';
import type {NyeScene} from './nye-scene';
import {FAULT_POD,NYE_VARIANTS,PER_TRUCK,POD_COUNT,TRUCK_COUNT,count,faultPod,initialNye,hasNyeSave,isNyeVariant,loadNye,podLabel,saveNye,truckIds,variantOf,type NyePhase,type NyeState,type NyeVariant} from './nye-state';
import type {CrewKitDef} from '../game/progression';
import {SkipEnding} from '../ui/skip-ending';
import {freshStart} from './wheelie-plan';
import {WheelieShift,type Hands,type ShiftEvent} from './wheelie-shift';
import '../venues/venue-job.css';
import './stadium-pyro.css';
import './nye.css';
/** Big Wheelie's screen. The picture fills it; the words sit on top and the
 * controls underneath: the stick, one round button, and the three crew buttons. */
const STEPS:Record<NyePhase,[string,string]>={
 unload:['Off the lorry','The early crew did 22 pods. Ten to go: bring yours down on the tail lift.'],
 pods:['Every light has its own pod','Line up with your own number, go in together, brake on, then out.'],
 ready:['32 pods checked','Walk to the desk and light it up.'],
 show:['Happy New Year!','Look at that.'],
 strike:['Back out of the pods','Six still up there. Draw yours out while the pod creeps.'],
 pack:['Back on the lorries','Every light goes home on the lorry it came on.'],
 dispatch:['Send the lorries','Doors shut. Wave each one off.'],
 complete:['Lovely jubbly!','Every light home. Nothing left behind.'],
};
const PHASES=Object.keys(STEPS) as NyePhase[];
const HOW:Partial<Record<string,string>>={
 'feetTAKE HOLD':'Walk round behind it and take hold.','push':'It’s heavy. Ease it off, steer early, slow down for the mark.','pushpod':'The pods keep creeping. Wait for your own number, go in together with your mate and right through to the far end, then brake on.','out':'Brake’s on. Out over the step before it leaves the platform.','feetWAVE IN':'You’re done. Wave the last ones in.','pushback':'Pull back on the stick to draw it out. The pod keeps moving.',
 'feetSTRAPS OFF':'Yours is a minute away. Get the straps off the next one.','signalSTRAPS OFF':'Hold it down: ratchet open, strap off. Then the other side.','feetPICK UP':'Three spares by the desk. Read the tags: you want C16.','carry':'Take it to pod 16.','feetCHECK IT':'Pod 16 has stayed dark. See what the desk says.','feetLIGHT IT UP':'Over to the desk.','signalPLUG IN':'Hold the button to plug it in.','signalBRAKE ON':'Brake on before the lift moves.','signalLET IT DOWN':'Hold the button: down she comes.','signalTAKE IT UP':'Hold the button: up she goes.','signalBRAKE OFF':'Down. Brake off, and roll it away.','signalSEND IT':'Give the driver the nod.'};
const YARD=['kit.ratchet','kit.strap_pull','kit.castors_rough','kit.castors_smooth','kit.flight_case_1','kit.flight_case_2','kit.butterfly_latch','kit.rubber_ramp_1','kit.rubber_ramp_2','kit.steeldeck_1','kit.steeldeck_2','kit.sliding_door','kit.roller_shutter','machine.diesel_idle','machine.diesel_pull','machine.reverse_beep','machine.air_brake','machine.mast_down'] as const;
/** Somebody who has put one light in its pod knows how it goes, tomorrow as well. */
const PODS_KEY='loadout-big-wheelie-knows-pods';
const knowsPods=()=>{try{return localStorage.getItem(PODS_KEY)==='1';}catch{return false;}},learnPods=()=>{try{localStorage.setItem(PODS_KEY,'1');}catch{/* Told again next time. */}};
export class NyeJob{
 readonly root=document.createElement('section');private state:NyeState;private shift!:WheelieShift;private scene?:NyeScene;private readonly voice:ChapterVoice;private readonly finaleAudio:NyeFinaleAudio;private readonly sound:JobSound;private readonly turn=new CrewTurn();private readonly stick:HandStick;private readonly skipper:SkipEnding;private readonly ac=new AbortController();
 private dead=false;private message='';private messageAt=0;private told='';private holding='';private drawn='';private liveFor=0;private rolled=0;private last={x:0,z:0};private saveAt=0;
 constructor(host:HTMLElement,private readonly audio:AudioEngine,private readonly options:{crewKit:CrewKitDef;onExit:()=>void;onShow:(live:boolean)=>void}){
  this.finaleAudio=new NyeFinaleAudio(audio);this.sound=new JobSound(audio);this.state=this.opened('classic');
  this.root.className='vt-job sp-job nye-job';this.root.dataset.testid='nye-job';
  this.root.innerHTML='<div class="vt-view nye-view"></div><header class="bw-head"><div class="bw-title"><small data-nye="phase"></small><b data-nye="title"></b><span data-nye="brief"></span></div><button data-nye-action="exit">Save &amp; exit</button></header>'
   +'<p class="bw-say" data-nye="message" role="status"></p><div class="bw-side"><div class="nye-status" data-nye="counts"></div><details class="vt-manifest"><summary>Shift and lorries</summary><div class="bw-sheet"><label class="nye-shift-select">Big Wheelie shift<select data-nye="variant" aria-label="Big Wheelie shift" disabled>'+NYE_VARIANTS.map(v=>'<option value="'+v.id+'">'+v.name+'</option>').join('')+'</select></label><div class="nye-pods" data-nye="pods" aria-label="Where every light is"></div><div data-nye="manifest"></div><p class="nye-notice">Made-up game job. Not a real procedure.</p><div class="bw-row"><button data-nye-action="look" aria-pressed="false">See it all</button><button data-nye-action="restart">Start again</button></div></div></details></div>'
   +'<div class="bw-foot"><div class="sp-hands">'+HAND_PAD+'<div class="sp-side"><div class="sp-info"><b></b><small></small></div><div class="bw-act"></div></div></div>'+CREW_ROW+'</div>';
  host.append(this.root);document.body.classList.add('has-vt-job');this.voice=new ChapterVoice(audio,{hidden:true,textContent:''});void audio.preloadYard([...YARD]).catch(()=>{});
  new GlassControls(this.root,{},this.ac.signal).place(this.root.querySelector('.bw-foot .sp-hands')!);this.setUp();const on={signal:this.ac.signal},view=this.view();this.skipper=new SkipEnding(this.root,()=>{if(this.scene?.isWall){this.scene.skipWall();return;}this.scene?.skipEnding();this.audio.stopVoice();});this.stick=new HandStick(this.root,this.ac.signal,()=>!!this.shift.you);
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-nye-action],button[data-pt]');if(b&&!b.disabled)this.act(b.dataset.nyeAction??b.dataset.pt!);},on);
  this.root.addEventListener('change',e=>{const s=e.target as HTMLSelectElement;if(s.dataset.nye==='variant'&&isNyeVariant(s.value)&&s.value!==variantOf(this.state)){this.keep();this.start(this.opened(s.value));this.tell('Shift loaded.');}},on);
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();const d=this.root.querySelector('details')!;if(d.open)d.open=false;else this.options.onExit();}else if(e.key.toLowerCase()==='b'&&!e.repeat&&!e.metaKey&&!e.ctrlKey)this.act('assist');},on);
  let from=0,drag=-1;view.addEventListener('pointerdown',e=>{drag=e.pointerId;from=e.clientX;const d=this.root.querySelector('details')!;if(d.open)d.open=false;},on);window.addEventListener('pointermove',e=>{if(e.pointerId!==drag)return;this.scene?.orbit((from-e.clientX)*.006);from=e.clientX;},on);for(const end of ['pointerup','pointercancel'] as const)window.addEventListener(end,e=>{if(e.pointerId===drag)drag=-1;},on);
  document.addEventListener('visibilitychange',()=>{this.sound.pause(document.hidden);if(document.hidden)this.keep();},on);window.addEventListener('pagehide',()=>this.keep(),on);
  this.root.tabIndex=-1;this.root.focus({preventScroll:true});this.render();void afterSceneShell().then(()=>this.open());
 }
 private view(){return this.root.querySelector<HTMLElement>('.nye-view')!;}
 private get(name:string){return this.root.querySelector<HTMLElement>('[data-nye="'+name+'"]')!;}
 /** The saved shift, or a new one the way the early crew left it. */
 private opened(v:NyeVariant):NyeState{return hasNyeSave(v)?loadNye(v):freshStart(initialNye(v));}
 private setUp(){this.shift=new WheelieShift(this.state);this.state=this.shift.state;this.shift.onEvent=(e,id)=>this.event(e,id);this.shift.onChange=()=>this.changed();this.shift.auto=this.turn.on;this.liveFor=0;}
 private async open(){
  if(this.dead)return;const view=this.view(),loading=sceneLoading(view),shift=this.shift;
  try{const [{NyeScene},{loadWheelieCrew},{loadWheelLight},{loadLorry},{loadWall}]=await Promise.all([import('./nye-scene'),import('./wheelie-cast'),import('./wheel-light'),import('./wheelie-lorry'),import('./wheelie-wall')]),[models,lights,lorry,barrier]=await Promise.all([loadWheelieCrew(),loadWheelLight(),loadLorry(),loadWall()]);if(this.dead||shift!==this.shift)return;this.scene=new NyeScene(view,shift,models,lights,lorry,barrier,this.audio,this.options.crewKit);this.scene.onFrame=dt=>this.frame(dt);(this.get('variant') as HTMLSelectElement).disabled=false;this.root.dataset.ready='true';this.enter(this.state.phase,true);this.render();}
  catch(error){console.error('Big Wheelie could not load',error);this.tell('The job could not load. Save & exit, then open it again.');}
  finally{loading.remove();}
 }
 private start(s:NyeState){this.scene?.destroy();this.scene=undefined;this.shift.dispose();this.turn.off();this.voice.reset();this.sound.hush();this.finaleAudio.setLive(false);this.options.onShow(false);this.root.dataset.ready='false';(this.get('variant') as HTMLSelectElement).disabled=true;this.state=s;this.told='';this.drawn='';this.setUp();this.keep();this.render();void this.open();}
 private keep(){saveNye(this.state);}
 private tell(text:string){this.message=text;this.messageAt=performance.now();setText(this.get('message'),text);}
 // ---- every frame ----------------------------------------------------------------
 private frame(dt:number){
  const s=this.shift;s.hand=this.stick.read();
  this.turn.run(dt,d=>{if(this.turn.over(s.move)){s.auto=false;this.stick.clear();this.tell('Back to you.');}s.auto=this.turn.on;s.step(d);
   if(this.state.phase==='show'&&faultPod(this.state)===null){this.liveFor+=d;if(this.turn.on&&this.liveFor>20)this.endShow();}else this.liveFor=0;
   if(this.state.phase==='complete'&&this.turn.on)this.turn.off();});
  if(this.dead)return;if(this.message&&performance.now()-this.messageAt>(this.message.startsWith('Not that one')?1900:4000))this.tell('');
  this.rolling(dt);this.controls();this.skipper.shown=!!this.scene?.ending||!!this.scene?.isWall;
 }
 private rolling(dt:number){
  const s=this.shift,own=s.kit.find((_,i)=>s.holder(i)===s.me),p=own?.position,v=p?Math.hypot(p.x-this.last.x,p.z-this.last.z)/Math.max(dt,.001):0;if(p)this.last={x:p.x,z:p.z};this.rolled+=((p&&v<9?v:0)-this.rolled)*Math.min(1,dt*8);
  this.sound.loop('mine','kit.castors_smooth',this.rolled>.12,{volume:Math.min(.75,.2+this.rolled*.22),rate:.85+Math.min(.3,this.rolled*.1)});
  const others=s.crew.some((a,i)=>i>0&&s.loaded.has(a));this.sound.loop('crew','kit.castors_rough',others,{volume:.13});
  this.sound.loop('lift','machine.mast_down',s.lifting,{volume:.35});const coming=s.wagons.some(w=>w.away>.05&&w.away<45.5);this.sound.loop('truck','machine.diesel_idle',coming,{volume:.4});this.sound.loop('beep','machine.reverse_beep',coming&&(this.state.phase==='strike'||this.state.phase==='pack'),{volume:.2});
 }
 private endShow(){this.liveFor=0;this.shift.endShow();}
 private get canEnd(){return this.state.phase==='show'&&faultPod(this.state)===null&&this.liveFor>6&&!this.turn.on&&!this.scene?.isWall;}
 /** What the stick and the button do now, and how close it is. */
 private controls(){
  const s=this.shift,h=s.you,end=this.canEnd,verb=end?'BACK TO WORK':h?.verb??'',key=(h?h.kind+h.label+h.to:'')+verb;if(key!==this.holding){this.holding=key;if(!h)this.stick.clear();}
  const box=this.root.querySelector('.bw-act')!,html=verb?'<button class="sp-spray" type="button"'+(end?' data-nye-action="end"':'')+'>'+verb+'</button>':'';if(this.drawn!==html){this.drawn=html;box.innerHTML=html;}
  const b=box.querySelector<HTMLElement>('.sp-spray');if(b){b.classList.toggle('idle',!end&&!h?.ready);b.style.setProperty('--fill',Math.round((h?.press??0)*100)+'%');}
  const info=this.root.querySelector<HTMLElement>('.sp-info')!,[big,small,ok]=this.read(h);setText(info.querySelector('b')!,big);setText(info.querySelector('small')!,small);info.classList.toggle('ok',ok);
  const d=this.root.dataset;d.hands=h?h.kind:'none';d.crew=String(this.turn.on);d.move=s.move;d.wall=String(!!this.scene?.isWall);const r=(n:number)=>+n.toFixed(2);d.at=h?JSON.stringify({kind:h.kind,label:h.label,to:h.to,body:{x:r(h.body.x),z:r(h.body.z),yaw:r(h.body.yaw),speed:r(h.body.speed)},route:h.route.map(p=>p.map(r)),goal:{x:r(h.goal.x),z:r(h.goal.z),yaw:r(h.goal.yaw)},fit:h.fit,back:h.back,verb:h.verb,ready:h.ready,hold:h.hold}):'';
  this.turn.draw(this.root);this.root.querySelector<HTMLElement>('.sp-stick')!.classList.toggle('idle',!h||h.kind==='signal');
 }
 private read(h:Hands|null):[string,string,boolean]{
  if(this.state.phase==='show')return faultPod(this.state)!==null&&!h?['POD 16','it’s gone dark',false]:h?this.far(h):['00:00','Happy New Year',true];
  if(this.state.phase==='complete')return ['DONE','all home',true];
  return h?this.far(h):this.turn.on?['CREW','have got it',false]:this.shift.busy?['HANDS ON','just a second',false]:['STAND BY',this.state.phase==='dispatch'?'let the lorry pull away':'crew are clearing the way',false];
 }
 private far(h:Hands):[string,string,boolean]{
  if(h.kind==='signal')return [h.hold?Math.round(h.press*100)+'%':h.label,h.label==='STRAP'?'hold it down':h.hold?'keep holding':'all clear behind',true];const name=h.kind==='push'?h.label+' → '+h.to:h.kind==='feet'&&h.label?'THIS IS '+h.label:h.to;
  if(h.ready&&h.kind==='push'&&h.hold)return [name,'stiff one: hold it down',true];
  if(h.ready)return [name,h.verb==='BRAKE OFF'?'nearly here, brake off':h.kind==='push'?'that’s it, brake on':'you’re there',true];if(h.back)return [name,'pull back',false];const f=h.fit;if(h.verb==='BRAKE OFF')return [name,'brake’s on, not yet',true];
  return [name,f.off<1.1?f.turn>.6?'square it up':f.on?'hold it there':'nearly there':f.off<9.95?f.off.toFixed(1)+' m':Math.round(f.off)+' m',f.on];
 }
 // ---- what happened -----------------------------------------------------------------
 private event(e:ShiftEvent,id?:number){
  const h=this.shift.you,mine=id!==undefined&&this.shift.holder(id)===this.shift.me,near=mine?.7:.16;
  if(e==='yours'&&h){const k=this.shift.inPod>=0&&h.kind==='feet'?'out':h.kind==='push'?h.back?'pushback':h.verb?'pushpod':'push':h.kind==='carry'?'carry':h.kind+h.verb;if(this.told.includes(k+'|')||k==='pushpod'&&knowsPods())return;this.told+=k+'|';this.tell(HOW[k]??'');}
  else if(e==='bang'){this.audio.play('complete');this.tell('Dead on.');}
  else if(e==='down')this.tell('That’ll do.');
  else if(e==='brake'){this.sound.hit('kit.butterfly_latch',near);if(this.shift.holder(id!)===this.shift.me&&!this.shift.auto){if(this.message===HOW.pushpod)this.tell('');learnPods();}}
  else if(e==='set'){this.sound.hit('kit.butterfly_latch',.7);this.tell('Brake holds. Off again when your number is nearly here.');}
  else if(e==='off'){this.sound.hit('kit.butterfly_latch',.5,{rate:1.15});this.tell('Brake off. In as it comes level.');}
  else if(e==='grab'){if(mine)this.sound.hit('kit.flight_case_1',.25,{rate:1.3});}
  else if(e==='landed'){this.sound.land('rubber_ramp',.3);this.render();}
  else if(e==='stiff')this.tell('Stiff brake, this one. Hold it down.');
  else if(e==='behind')this.tell('Not that one. Yours is POD '+podLabel(id!)+', it’s on its way.');
  else if(e==='last')this.tell('Last one! Sam’s calling it in.');
  else if(e==='knock'){this.sound.hit('kit.flight_case_2',.45,{rate:.9});this.tell(h?.kind==='push'?'Mind out! Steady with it.':'Mind your backs!');}
  else if(e==='yellow'){this.sound.hit('kit.rubber_ramp_1',.4);this.tell('Whoa! Keep it behind the yellow line.');}
  else if(e==='wrong'){this.audio.play('invalid');this.tell('Not that one.');}
  else if(e==='wrong-case'){this.audio.play('invalid');this.tell('Wrong spare: that’s C'+podLabel(id!)+'. You want C16.');}
  else if(e==='case')this.sound.hit('kit.flight_case_1',.4);
  else if(e==='fixed'){this.audio.play('complete');this.tell('Pod 16 is back. All 32 lit!');}
  else if(e==='missed')this.tell('Never mind! The crew have got '+podLabel(id!)+'. You have the next one.');
  else if(e==='helped')this.tell('Got you! In it goes, before '+podLabel(id!)+' gets away.');
  else if(e==='round')this.tell('Pod 16 is coming round again.');
  else if(e==='ratchet')this.sound.hit('kit.ratchet',.4,{rate:.95+Math.random()*.1});
  else if(e==='strap')this.sound.hit('kit.strap_pull',.45);
  else if(e==='truck-in'||e==='truck-out')this.sound.hit('machine.air_brake',.4);
  else if(e==='ramp')this.sound.hit('kit.roller_shutter',.35);
 }
 private changed(){
  const was=this.state;this.state=this.shift.state;if(was.phase!==this.state.phase||was.cue!==this.state.cue)this.enter(this.state.phase);
  if(performance.now()-this.saveAt>400||was.phase!==this.state.phase){this.saveAt=performance.now();this.keep();}this.render();
 }
 /** A new part of the night. */
 private enter(p:NyePhase,first=false){
  const fault=faultPod(this.state),live=p==='show';if(p==='pods'||p==='ready')this.finaleAudio.warm();this.finaleAudio.setLive(live,!first&&fault===null);this.options.onShow(live);if(!first&&(p==='show'||p==='strike'))this.scene?.cut();
  if(p==='pack'||p==='dispatch')this.scene?.readyJim();
  // Jim comes round in the last pod, and the last word is his.
  if(p==='complete'&&!first&&this.scene){this.voice.enter('jim',null);this.scene.theEnd(()=>{this.voice.enter(p,CHAPTER_CUES.nye.complete);this.audio.play('complete');});return;}
  const cues=CHAPTER_CUES.nye as Record<NyePhase,string|null>;this.voice.enter(live&&this.state.cue?p+':'+(fault!==null?'fault':'restored'):p,fault!==null?null:cues[p] as never);if(p==='complete')this.audio.play('complete');
 }
 // ---- buttons -----------------------------------------------------------------------------
 private act(a:string){
  if(a==='exit'){this.keep();this.options.onExit();return;}if(!this.scene)return;
  if(a==='end'){if(this.canEnd)this.endShow();return;}
  if(a==='look'){this.scene.overview=!this.scene.overview;this.root.querySelector('[data-nye-action=look]')!.setAttribute('aria-pressed',String(this.scene.overview));this.root.querySelector('details')!.open=false;return;}
  if(a==='restart'){if(confirm('Start this Big Wheelie shift again?')){this.start(freshStart(initialNye(variantOf(this.state))));this.tell('Shift started again.');}return;}
  const changed=this.turn.press(a);if(changed===null)return;this.audio.play('click');if(changed){this.stick.clear();this.shift.auto=this.turn.on;this.tell(this.turn.whole?'The crew have got it. Sit back.':this.turn.on?'The crew have got this one.':'Right, it’s yours.');}
 }
 // ---- words ---------------------------------------------------------------------------------
 private render(){
  const s=this.state,p=s.phase,v=variantOf(s),fault=faultPod(s),d=this.root.dataset;Object.assign(d,{variant:v,fault:fault===null?'':String(fault+1),spare:s.spare??'',phase:p,manual:String(s.manual),assisted:String(s.assisted),mistakes:String(s.mistakes),sent:String(s.sent.length),packed:String(count(s,'packed')),pods:String(count(s,'pod'))});
  const sel=this.get('variant') as HTMLSelectElement;if(sel.value!==v)sel.value=v;
  setText(this.get('phase'),'BIG WHEELIE · '+(PHASES.indexOf(p)+1)+' OF '+PHASES.length);setText(this.get('title'),fault!==null?'Pod '+podLabel(FAULT_POD)+' is dark':STEPS[p][0]);setText(this.get('brief'),fault!==null?s.cue==='pending'?'See what the desk says.':'Fetch spare C16 and plug it in.':p==='complete'?s.manual+' by you, '+s.assisted+' by the crew.':STEPS[p][1]);
  const home=s.stock.filter((q,i)=>q==='returned'&&this.shift.aboardTruck(i)).length,stat=(label:string,n:number)=>'<span><b>'+n+'</b><small>'+label+'</small></span>';setHtml(this.get('counts'),p==='unload'||p==='pods'?stat('in line',count(s,'staged'))+stat('in pods',count(s,'pod')):p==='ready'||p==='show'?stat('in pods',count(s,'pod')):stat('in line',count(s,'returned')-home)+stat('on trucks',count(s,'packed')+home));
  setHtml(this.get('pods'),s.stock.map((q,i)=>'<span title="Light '+podLabel(i)+' · '+q+'" class="nye-cell '+q+(fault===i?' cue-fault':'')+'">'+podLabel(i)+'</span>').join(''));
  setHtml(this.get('manifest'),Array.from({length:TRUCK_COUNT},(_,i)=>{const ids=truckIds(i,v),on=ids.filter(q=>['truck','packed'].includes(s.stock[q])||s.stock[q]==='returned'&&this.shift.aboardTruck(q)).length;return '<p><b>Lorry '+(i+1)+'</b> · '+(s.sent.includes(i)?'sent':on+' of '+PER_TRUCK+' on board')+' · '+ids.map(podLabel).join(' ')+'</p>';}).join('')+(s.spare?'<p><b>Spare C16</b> · '+s.spare+'</p>':'')+'<p>'+count(s,'packed')+' of '+POD_COUNT+' home</p>');
 }
 destroy(){this.keep();this.dead=true;this.ac.abort();this.finaleAudio.destroy();this.sound.dispose();this.scene?.destroy();this.shift.dispose();this.voice.destroy();this.audio.stopVoice();this.options.onShow(false);document.body.classList.remove('has-vt-job');this.root.remove();}
}

import type {AudioEngine} from '../game/audio';
import {JobSound,type KitFamily} from '../game/job-sound';
import {afterSceneShell,sceneLoading} from '../render/scene-performance';
import {StadiumChangeoverScene} from './stadium-changeover-scene';
import {pitchAction,movePitch,pitchInventory,PITCH_ACTIONS,PITCH_ROUNDS,PITCH_PROTECTION_STOCK,type PitchAction,availableMoves,confirmStage,initialStadium,LOCATIONS,moveStock,nextStage,readStadium,saveStadium,stageReady,stageScore,STADIUM_STAGES,STADIUM_STOCK,summerScore,type Location,type StockId,type StadiumState} from './stadium-changeover-state';
import type {EndShift} from './end-shift';
import '../venues/venue-job.css';
import './stadium-changeover.css';
/** What the hands-on end of shift 1 clears on the board. */
const HANDS_ON_STOCK:readonly StockId[]=['S1','S2','R2'];
export class StadiumChangeoverJob{
 readonly root:HTMLElement;private state=readStadium();private scene?:StadiumChangeoverScene;private ready=false;private selected:StockId|null=null;private message='';private abort=new AbortController();
 private readonly sound:JobSound;private hands:EndShift|null=null;private opening=false;private readonly view:HTMLElement;
 constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void){
  this.root=document.createElement('section');this.root.className='vt-job stadium-job';this.root.dataset.testid='stadium-changeover';
  this.sound=new JobSound(audio);this.root.innerHTML='<header class="vt-head"><div><small>LOAD OUT / BUILD AN EVENT</small><h2>Stadium Summer Changeover</h2><p>Half-Time Pie Stadium · 5 linked shifts</p></div><button data-stadium="exit">Save &amp; exit</button></header><main class="vt-body stadium-body"><div class="vt-view stadium-view"><div class="vt-viewtag"><b data-stadium-value="view">STADIUM OVERVIEW</b><small>Drag to orbit · pinch to zoom</small></div><div class="stadium-views"><button data-stadium="overview">Overview</button><button data-stadium="plan">Plan</button><button data-stadium="yard">Truck yard</button><button data-stadium="pitch-view">Pitch crew</button></div></div><aside class="vt-panel stadium-panel"><div class="vt-phase"><small data-stadium-value="phase"></small><strong data-stadium-value="score"></strong></div><div class="vt-bar"><i data-stadium-value="progress"></i></div><div class="stadium-milestones" data-stadium-value="milestones"></div><h3 data-stadium-value="title"></h3><p class="vt-comms" data-stadium-value="brief"></p><div data-stadium-value="controls"></div><p class="stadium-feedback" data-stadium-value="message" aria-live="polite"></p><details class="vt-manifest"><summary>Tagged stock &amp; return manifest · 17 batches</summary><div data-stadium-value="manifest"></div></details><p class="stadium-disclaimer">Original game illustration inspired by public summer changeovers. Not a surveyed stadium, physical lifting plan, scaffold design or real operational guidance.</p><button data-stadium="restart">Restart summer</button></aside></main>';
  host.append(this.root);document.body.classList.add('has-vt-job');this.render();
  this.root.addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLButtonElement>('button[data-stadium]');if(b&&!b.disabled)this.act(b.dataset.stadium!,b.dataset.id);},{signal:this.abort.signal});
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!this.hands){e.stopPropagation();e.preventDefault();this.exit();}},{signal:this.abort.signal});
  this.view=this.root.querySelector<HTMLElement>('.stadium-view')!;this.show();
 }
 /** Builds the picture of the whole stadium. */
 private show(){
  const view=this.view,loading=sceneLoading(view);
  void afterSceneShell().then(async()=>{if(this.abort.signal.aborted)return;try{this.scene=new StadiumChangeoverScene(view);this.scene.sync(this.state,true);if(!await this.scene.prepare()||this.abort.signal.aborted)return;this.ready=true;loading.remove();this.render();}catch(err){if(this.abort.signal.aborted)return;this.scene?.destroy();this.scene=undefined;loading.textContent='3D stadium could not load. Save & exit, then reopen.';console.error(err);}});
 }
 /** Shift 1, the end with no crane, played by hand. The big picture makes way for it, and comes back afterwards. */
 private async byHand(){
  if(this.opening||this.hands)return;this.opening=true;this.ready=false;this.message='Walking down to the no-crane end…';this.render();
  try{
   const {EndShift}=await import('./end-shift');if(this.abort.signal.aborted)return;this.sound.hush();this.scene?.destroy();this.scene=undefined;
   const shift=await EndShift.create(this.root,this.audio,()=>this.backFromHands(),()=>this.endClear());if(this.abort.signal.aborted){shift.destroy();return;}this.hands=shift;this.root.classList.add('by-hand');
  }catch(err){console.error(err);this.message='The no-crane end could not open. Try again.';if(!this.abort.signal.aborted&&!this.scene)this.show();else this.ready=true;}
  finally{this.opening=false;if(!this.abort.signal.aborted)this.render();}
 }
 /** That end really is clear, so its three tagged batches are off the floor on the board too. */
 private endClear(){let s=this.state;if(s.stage!==0||s.mode!=='build')return;for(const id of HANDS_ON_STOCK)if(s.stock[id]!==STADIUM_STAGES[0].target[id])s=moveStock(s,id,STADIUM_STAGES[0].target[id]);if(s!==this.state){this.message='No-crane end is clear: '+HANDS_ON_STOCK.join(', ')+' all out.';this.commit(s);}}
 private backFromHands(){this.hands?.destroy();this.hands=null;this.root.classList.remove('by-hand');this.show();this.render();this.root.querySelector<HTMLElement>('[data-stadium=exit]')?.focus({preventScroll:true});}
 private value(key:string){return this.root.querySelector<HTMLElement>('[data-stadium-value="'+key+'"]')!;}
 private commit(s:StadiumState){this.state=s;this.scene?.sync(s);if(!saveStadium(s))this.message='Could not save on this device.';this.render();}
 /** Kit slides to its bay for about a second: rolling or carried, then down. */
 private hearStock(id:StockId){
  const kind=STADIUM_STOCK.find(k=>k.id===id)!.kind,still=matchMedia('(prefers-reduced-motion: reduce)').matches,KIT:Record<typeof kind,KitFamily>={seat:'steeldeck',rig:'truss',football:'barrier',stage:'steeldeck',pa:'speaker',baseball:'rubber_ramp',dugout:'steeldeck',dirt:'pallet',markers:'barrier'};
  if(!still)this.sound.run(kind==='seat'?'kit.castors_rough':'kit.pallet_jack',.75,{volume:.55});this.sound.after(still?0:.8,()=>this.sound.land(KIT[kind],.75));
 }
 private hearPitch(id:string){
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(/^(deliver|return|collect)/.test(id)){if(!still)this.sound.run('machine.diesel_pull',.9,{volume:.6});this.sound.after(still?0:.85,()=>this.sound.hit(id.startsWith('deliver')?'machine.forks_out':'machine.forks_in',.7));return;}
  if(id.endsWith('underlay'))this.sound.hit('kit.drape_drop',.6);else this.sound.build('rubber_ramp',3,.7,0,.65);
 }
 private act(action:string,id?:string){
  if(action==='exit'){this.exit();return;}if(!this.ready)return;
  if(action==='hands'){void this.byHand();return;}
  if(action==='overview'||action==='plan'||action==='yard'||action==='pitch-view'){this.scene?.focus(action==='pitch-view'?'pitch':action);this.value('view').textContent=action==='yard'?'TAGGED TRUCK YARD':action==='plan'?'STADIUM PLAN':action==='pitch-view'?'PITCH CREW · PROTECTION':'STADIUM OVERVIEW';return;}
  if(action==='restart'){if(confirm('Restart all five Stadium Summer shifts?')){this.sound.hush();this.selected=null;this.message='Original football layout restored.';this.commit(initialStadium());}return;}
  const s=this.state;
  if(action==='stock'&&STADIUM_STOCK.some(x=>x.id===id)){this.selected=id as StockId;this.message='Select the tagged destination.';this.render();return;}
  if(action==='clear'){this.selected=null;this.render();return;}
  if(action==='destination'&&this.selected&&Object.hasOwn(LOCATIONS,id??'')){
   const next=moveStock(s,this.selected,id as Location);if(next===s)return;
   this.message=next.errors>s.errors?'Incorrect destination or old event kit still on floor. Check the job plan.':this.selected+' moved to '+LOCATIONS[id as Location]+'.';if(next.errors>s.errors)this.audio.play('invalid');else this.hearStock(this.selected);if(next.errors===s.errors)this.selected=null;this.commit(next);return;
  }
  if(action==='pitch'&&id){const next=movePitch(s,id as PitchAction);if(next===s)return;this.selected=null;this.message=next.errors>s.errors?'Wrong sequence. Follow the marked game pitch-protection checkpoint.':PITCH_ACTIONS.find(a=>a.id===id)!.label+' · accounted for.';if(next.errors>s.errors)this.audio.play('invalid');else this.hearPitch(id);this.commit(next);return;}
  if(action==='assist'){const m=availableMoves(s)[0];if(!m)return;this.selected=null;this.message='Crew moved '+m.id+' to '+LOCATIONS[m.to]+'.';this.hearStock(m.id);this.commit(moveStock(s,m.id,m.to,true));return;}
  if(action==='confirm'&&stageReady(s)){this.selected=null;this.message='Client accepts the game layout. Reveal the event.';this.audio.play('complete');this.sound.cheer();this.commit(confirmStage(s));this.scene?.focus('overview');this.value('view').textContent='STADIUM OVERVIEW';return;}
  if(action==='next'&&s.mode==='show'){this.selected=null;this.message=s.stage===4?'Football ready. Every tagged batch accounted for.':'Next conversion brief received.';this.commit(nextStage(s));return;}
 }
 private render(){
  const s=this.state,stage=STADIUM_STAGES[s.stage],pitch=pitchAction(s),inventory=pitchInventory(s.pitchCursor),moves=availableMoves(s),transfers=STADIUM_STOCK.filter(k=>s.stock[k.id]!==stage.target[k.id]),btn=(action:string,label:string,id?:string,chosen=false)=>'<button type="button" data-stadium="'+action+'"'+(id?' data-id="'+id+'"':'')+(chosen?' aria-pressed="true"':'')+(!this.ready?' disabled':'')+'>'+label+'</button>';
  Object.assign(this.root.dataset,{ready:String(this.ready),stage:stage.id,mode:s.mode,remaining:String(transfers.length),score:String(stageScore(s)),pitchCursor:String(s.pitchCursor),pitchCover:inventory.whiteLaid?'white':inventory.underlayLaid?'terram':'uncovered',pitchActive:String(Boolean(pitch))});this.value('phase').textContent='SHIFT '+(s.stage+1)+' / 5';this.value('score').textContent=stageScore(s)+'/100 · '+s.errors+' corrections';this.value('progress').style.width=(s.history.length/5*100)+'%';
  this.value('milestones').innerHTML=STADIUM_STAGES.map((p,i)=>'<span class="'+(i<s.history.length?'done':i===s.stage?'active':'')+'">'+(i<s.history.length?'✓ ':i+1+' ')+p.label+'</span>').join('');
  this.value('title').textContent=s.mode==='complete'?'Summer complete · football restored':s.mode==='show'?stage.label+' · ready':stage.label;
  this.value('brief').textContent=s.mode==='complete'?'All 15 original tagged items and both pitch-protection batches returned to their original locations.':stage.brief;
  let html='';
  if(!this.ready)html='<p>Loading the real venue models…</p>';
  else if(s.mode==='complete')html='<div class="stadium-result">Summer score <strong>'+summerScore(s)+'/100</strong><p>15 / 15 original stock + 2 / 2 protection batches accounted for · five event handovers</p>'+s.history.map((h,i)=>'<p>'+STADIUM_STAGES[i].label+' · '+h.score+'/100</p>').join('')+'</div>';
  else if(s.mode==='show')html='<div class="stadium-result"><strong>'+stageScore(s)+'/100</strong><p>Layout approved · inspect the actual stadium.</p></div>'+btn('next',s.stage===4?'FINISH SUMMER':'NEXT CONVERSION');
  else if(pitch){
   const round=PITCH_ROUNDS.find(r=>s.pitchCursor>=r.from&&s.pitchCursor<r.to)!;
   const choices=PITCH_ACTIONS.slice(round.from,round.to);
   html='<section class="stadium-pitch"><strong>'+round.label+' · '+(s.pitchCursor-round.from)+' / '+(round.to-round.from)+'</strong><p>CREW BRIEF · '+pitch.label+'.</p><p>Pitch: '+(inventory.whiteLaid?'White flooring over groundsheet':inventory.underlayLaid?'Groundsheet down':'Uncovered')+'</p><div class="stadium-destinations">'+choices.map(a=>btn('pitch',a.label,a.id)).join('')+'</div></section>';
  }
  else if(stageReady(s))html='<p>All tagged items in the correct game locations.</p>'+btn('confirm','CONFIRM HANDOVER · REVEAL');
  else {const selected=this.selected&&STADIUM_STOCK.find(k=>k.id===this.selected);
   if(s.stage===0&&HANDS_ON_STOCK.some(id=>s.stock[id]!==stage.target[id]))html+='<section class="stadium-hands"><strong>The no-crane end</strong><p>Take that stand apart by hand with your mate, and run it out on the forklift. '+HANDS_ON_STOCK.join(', ')+' come off the board when it’s clear.</p>'+btn('hands','DO IT BY HAND')+'</section>';
   html+='<p class="stadium-subhead">TRANSFER BOARD · '+transfers.length+' remaining</p><div class="stadium-stock">'+transfers.map(k=>btn('stock','<b>'+k.id+' · '+k.label+'</b><small>'+LOCATIONS[s.stock[k.id]]+' → '+LOCATIONS[stage.target[k.id]]+'</small>',k.id,this.selected===k.id)).join('')+'</div>';
   if(selected)html+='<p class="stadium-subhead">MOVE '+selected.id+' · CHOOSE DESTINATION</p><div class="stadium-destinations">'+Object.entries(LOCATIONS).map(([id,label])=>btn('destination',label,id)).join('')+'</div>';
   html+=btn('assist','Crew assist · next tagged move (−3 score)');
   if(moves.length<transfers.length)html+='<small>Return obsolete event-floor kit before the next install.</small>';
  }
  this.value('controls').innerHTML=html;this.value('message').textContent=this.message;
  this.value('manifest').innerHTML=STADIUM_STOCK.map(k=>'<p><b>'+k.id+' '+k.label+'</b> · '+LOCATIONS[s.stock[k.id]]+'</p>').join('')+PITCH_PROTECTION_STOCK.map((k,i)=>'<p><b>'+k.id+' '+k.label+'</b> · '+(i?inventory.flooring:inventory.underlay)+'</p>').join('');
  for(const b of this.root.querySelectorAll<HTMLButtonElement>('.stadium-views button,[data-stadium=restart]'))b.disabled=!this.ready;
 }
 destroy(){this.sound.dispose();this.abort.abort();this.hands?.destroy();this.hands=null;saveStadium(this.state);this.scene?.destroy();this.audio.stopVoice();document.body.classList.remove('has-vt-job');this.root.remove();}
}

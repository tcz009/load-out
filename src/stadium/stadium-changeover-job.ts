import type {AudioEngine} from '../game/audio';
import {afterSceneShell,sceneLoading} from '../render/scene-performance';
import {StadiumChangeoverScene,type StadiumOrder} from './stadium-changeover-scene';
import {blockedBy,pitchAction,movePitch,pitchInventory,PITCH_ACTIONS,PITCH_ROUNDS,PITCH_PROTECTION_STOCK,type PitchAction,availableMoves,confirmStage,initialStadium,LOCATIONS,moveStock,nextStage,readStadium,saveStadium,stageReady,stageScore,STADIUM_STAGES,STADIUM_STOCK,summerScore,type Location,type StockId,type StadiumState} from './stadium-changeover-state';
import '../venues/venue-job.css';
import './stadium-changeover.css';
export class StadiumChangeoverJob{
 readonly root:HTMLElement;private state=readStadium();private scene?:StadiumChangeoverScene;private ready=false;private selected:StockId|null=null;private message='';private pace=2;private viewed=false;private abort=new AbortController();
 constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void){
  this.root=document.createElement('section');this.root.className='vt-job stadium-job';this.root.dataset.testid='stadium-changeover';
  this.root.innerHTML='<header class="vt-head"><div><small>LOAD OUT / CAREER PREVIEW</small><h2>Stadium Summer Changeover</h2><p>London Stadium inspired · 5 linked shifts</p></div><button data-stadium="exit">Save &amp; exit</button></header><main class="vt-body stadium-body"><div class="vt-view stadium-view"><div class="vt-viewtag"><b data-stadium-value="view">STADIUM OVERVIEW</b><small>Drag to orbit · pinch to zoom</small></div><div class="stadium-views"><button data-stadium="overview">Overview</button><button data-stadium="plan">Plan</button><button data-stadium="yard">Truck yard</button><button data-stadium="pitch-view">Follow crew</button></div></div><aside class="vt-panel stadium-panel"><div class="vt-phase"><small data-stadium-value="phase"></small><strong data-stadium-value="score"></strong></div><div class="vt-bar"><i data-stadium-value="progress"></i></div><div class="stadium-milestones" data-stadium-value="milestones"></div><h3 data-stadium-value="title"></h3><p class="vt-comms" data-stadium-value="brief"></p><div class="stadium-work" data-stadium-value="work" role="status"></div><div class="stadium-pace" role="group" aria-label="Crew speed"><small>CREW SPEED</small>'+[1,2,4,8].map(n=>'<button data-stadium="pace" data-id="'+n+'" aria-pressed="'+(n===2)+'">'+n+'×</button>').join('')+'</div><div data-stadium-value="controls"></div><p class="stadium-feedback" data-stadium-value="message" aria-live="polite"></p><details class="vt-manifest"><summary>Tagged stock &amp; return manifest · 17 batches</summary><div data-stadium-value="manifest"></div></details><p class="stadium-disclaimer">Original game illustration inspired by public summer changeovers. Not a surveyed stadium, physical lifting plan, scaffold design or real operational guidance.</p><button data-stadium="restart">Restart summer</button></aside></main>';
  host.append(this.root);document.body.classList.add('has-vt-job');this.render();
  this.root.addEventListener('click',e=>{const b=(e.target as Element).closest<HTMLButtonElement>('button[data-stadium]');if(b&&!b.disabled)this.act(b.dataset.stadium!,b.dataset.id);},{signal:this.abort.signal});
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();e.preventDefault();this.exit();}},{signal:this.abort.signal});
  const view=this.root.querySelector<HTMLElement>('.stadium-view')!,loading=sceneLoading(view);
  void afterSceneShell().then(async()=>{if(this.abort.signal.aborted)return;try{this.scene=new StadiumChangeoverScene(view,()=>this.work());this.scene.sync(this.state,'settle');if(!await this.scene.prepare()||this.abort.signal.aborted)return;this.ready=true;loading.remove();this.render();}catch(err){if(this.abort.signal.aborted)return;this.scene?.destroy();this.scene=undefined;loading.textContent='3D stadium could not load. Save & exit, then reopen.';console.error(err);}});
 }
 private value(key:string){return this.root.querySelector<HTMLElement>('[data-stadium-value="'+key+'"]')!;}
 private commit(s:StadiumState,order?:StadiumOrder){this.state=s;this.scene?.sync(s,order);if(order&&order!=='settle'&&!this.viewed&&this.scene?.busy)this.look('pitch-view');if(!saveStadium(s))this.message='Could not save on this device.';this.render();}
 private look(view:string){this.scene?.focus(view==='pitch-view'?'pitch':view as 'overview');this.value('view').textContent=view==='yard'?'TAGGED PALLET YARD':view==='plan'?'STADIUM PLAN':view==='pitch-view'?'FOLLOWING THE CREW':'STADIUM OVERVIEW';}
 /** The scene reports each new piece of work and when the site is clear. */
 private work(){
  const busy=Boolean(this.scene?.busy),n=this.scene?.sim.waiting??0,was=this.root.dataset.busy==='true';this.root.dataset.busy=String(busy);
  this.value('work').textContent=busy?(this.scene!.sim.activity||'Crew walking on')+(n?' · '+n+' more order'+(n>1?'s':'')+' queued':''):'';if(was!==busy&&this.ready)this.render();
 }
 private act(action:string,id?:string){
  if(action==='exit'){this.exit();return;}if(!this.ready)return;
  if(action==='overview'||action==='plan'||action==='yard'||action==='pitch-view'){this.viewed=true;this.look(action);return;}
  if(action==='pace'){this.pace=Number(id);if(this.scene)this.scene.pace=this.pace;for(const b of this.root.querySelectorAll('[data-stadium=pace]'))b.setAttribute('aria-pressed',String((b as HTMLElement).dataset.id===id));return;}
  if(action==='restart'){if(confirm('Restart all five Stadium Summer shifts?')){this.selected=null;this.message='Original football layout restored.';this.commit(initialStadium(),'settle');}return;}
  const s=this.state;
  if(action==='stock'&&STADIUM_STOCK.some(x=>x.id===id)){this.selected=id as StockId;this.message='Select the tagged destination.';this.render();return;}
  if(action==='clear'){this.selected=null;this.render();return;}
  if(action==='destination'&&this.selected&&Object.hasOwn(LOCATIONS,id??'')){
   const first=blockedBy(s,this.selected);if(first){this.message=this.selected+(s.stock[first]==='field'?' stands under '+first+'. Return '+first+' first.':' goes on top of '+first+'. Bring in '+first+' first.');this.render();return;}
   const next=moveStock(s,this.selected,id as Location);if(next===s)return;
   this.message=next.errors>s.errors?'Incorrect destination or old event kit still on floor. Check the job plan.':this.selected+' ordered to '+LOCATIONS[id as Location]+'.';this.audio.play(next.errors>s.errors?'invalid':'place');const order=next.errors===s.errors?{stock:this.selected,to:id as Location}:undefined;if(order)this.selected=null;this.commit(next,order);return;
  }
  if(action==='pitch'&&id){const next=movePitch(s,id as PitchAction);if(next===s)return;this.selected=null;this.message=next.errors>s.errors?'Wrong sequence. Follow the marked game pitch-protection checkpoint.':PITCH_ACTIONS.find(a=>a.id===id)!.label+' · ordered.';this.audio.play(next.errors>s.errors?'invalid':'place');this.commit(next,next.errors===s.errors?{pitch:id as PitchAction}:undefined);return;}
  if(action==='assist'){const m=availableMoves(s)[0];if(!m)return;this.selected=null;this.message='Crew sent to move '+m.id+' to '+LOCATIONS[m.to]+'.';this.audio.play('place');this.commit(moveStock(s,m.id,m.to,true),{stock:m.id,to:m.to});return;}
  if(action==='confirm'&&stageReady(s)&&!this.scene?.busy){this.selected=null;this.message='Client accepts the game layout. Reveal the event.';this.audio.play('complete');this.commit(confirmStage(s));this.viewed=false;this.look('overview');return;}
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
   html='<section class="stadium-pitch"><strong>'+round.label+' · '+(s.pitchCursor-round.from)+' / '+(round.to-round.from)+'</strong><p>CREW BRIEF · '+pitch.label+'.</p><p>Pitch: '+(inventory.whiteLaid?'White flooring over Terram':inventory.underlayLaid?'Terram underlay down':'Uncovered')+'</p><div class="stadium-destinations">'+choices.map(a=>btn('pitch',a.label,a.id)).join('')+'</div></section>';
  }
  else if(stageReady(s)&&this.scene?.busy)html='<p>Every order is placed. Handover opens when the crew have finished and cleared the floor.</p>';
  else if(stageReady(s))html='<p>All tagged items in the correct game locations.</p>'+btn('confirm','CONFIRM HANDOVER · REVEAL');
  else {const selected=this.selected&&STADIUM_STOCK.find(k=>k.id===this.selected);
   html='<p class="stadium-subhead">TRANSFER BOARD · '+transfers.length+' remaining</p><div class="stadium-stock">'+transfers.map(k=>btn('stock','<b>'+k.id+' · '+k.label+'</b><small>'+LOCATIONS[s.stock[k.id]]+' → '+LOCATIONS[stage.target[k.id]]+'</small>',k.id,this.selected===k.id)).join('')+'</div>';
   if(selected)html+='<p class="stadium-subhead">MOVE '+selected.id+' · CHOOSE DESTINATION</p><div class="stadium-destinations">'+Object.entries(LOCATIONS).map(([id,label])=>btn('destination',label,id)).join('')+'</div>';
   html+=btn('assist','Crew assist · next tagged move (−3 score)');
   if(moves.length<transfers.length)html+='<small>Return obsolete event-floor kit before the next install. The stage goes in before its PA, and dirt before course markers; they come out in reverse.</small>';
  }
  this.value('controls').innerHTML=html;this.value('message').textContent=this.message;
  this.value('manifest').innerHTML=STADIUM_STOCK.map(k=>'<p><b>'+k.id+' '+k.label+'</b> · '+LOCATIONS[s.stock[k.id]]+'</p>').join('')+PITCH_PROTECTION_STOCK.map((k,i)=>'<p><b>'+k.id+' '+k.label+'</b> · '+(i?inventory.flooring:inventory.underlay)+'</p>').join('');
  for(const b of this.root.querySelectorAll<HTMLButtonElement>('.stadium-views button,[data-stadium=restart]'))b.disabled=!this.ready;
 }
 destroy(){this.abort.abort();saveStadium(this.state);this.scene?.destroy();this.audio.stopVoice();document.body.classList.remove('has-vt-job');this.root.remove();}
}

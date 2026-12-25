import type {AudioEngine} from '../game/audio';
import {ExteriorScene,preloadExterior} from './exterior-scene';
import {BATCHES,TOTAL,crossingFor,SEGMENTS,IN_SEGMENTS,CHANGES,OUT_SEGMENTS,initialExterior,readExterior,writeExterior,readExteriorRecord,recordExterior,exteriorStep,panelsInstalled,panelsAvailable,scoreExterior,type ExteriorState,type Batch,type Action,type Turn} from './exterior-plan';
import './exterior.css';
const descriptions:Record<ExteriorState['phase'],string>={
 delivery:'Match the next yard tag. Fork it onto the flatbed, dispatch to the arena, then unload to the virtual crew bay.',
 'arrival-build':'Read the numbered game drawing. Match each segment’s count and arrow; all delivered panels must be used.',
 arrival:'Everyone is inside. Fictional show visitors, not a real crowd model.',
 change:'Client drawing change: return Blue 02 and Amber 02 to stock, then fit Blue 05 and Amber 05 from that stock.',
 egress:'The last guests have walked back to the station. The site is clear to collect the drawing.',
 clear:'Collect each installed segment in batches. Every panel goes back to the transport stock.',
 return:'Match the stillage tags, fork the four-panel batches back onto the flatbed and return to the yard.',
 complete:'All ten runs, both drawings and all forty panels accounted for.',
};
const phases=['delivery','arrival-build','arrival','change','egress','clear','return','complete'];
export class ExteriorJob{
 readonly root:HTMLElement;private s=readExterior();private record=readExteriorRecord();private scene:ExteriorScene|null=null;
 private abort=new AbortController();private batch:Batch|null=null;private count=2;private turn:Turn='along';private issue='';private loading=true;private pace=1;
 constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void){
  this.root=document.createElement('section');this.root.className='stadium-exterior';host.append(this.root);
  this.root.addEventListener('click',this.click,{signal:this.abort.signal});window.addEventListener('keydown',this.key,{signal:this.abort.signal,capture:true});this.render();
  void preloadExterior().then(()=>{if(this.abort.signal.aborted)return;try{this.scene=new ExteriorScene(this.s,()=>this.render());}catch{this.issue='3D view unavailable; drawing cards still play.';}this.loading=false;this.render();}).catch(()=>{if(!this.abort.signal.aborted){this.loading=false;this.issue='3D view unavailable; drawing cards still play.';this.render();}});
 }
 private key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();this.exit();}};
 private apply(a:Action){if(this.scene?.busy)return;const old=this.s.phase,result=exteriorStep(this.s,a);this.s=result.state;writeExterior(this.s);this.issue=result.issue??'';if(result.issue)this.audio.play('invalid');else this.audio.play('select');
  if(!result.issue&&(a.type==='deliver'||a.type==='return'||a.type==='assist'||a.type==='assist-return'))this.batch=null;
  if(old!=='complete'&&this.s.phase==='complete'){this.record=recordExterior(this.s);this.audio.play('complete');}
  this.render(result.issue?undefined:a);
 }
 private click=(e:Event)=>{const b=(e.target as Element).closest<HTMLButtonElement>('button[data-sx]');if(!b||b.disabled)return;const a=b.dataset.sx,id=b.dataset.id;
  if(a==='exit')return this.exit();if(a==='replay'){this.s=initialExterior();this.batch=null;this.issue='';writeExterior(this.s);this.scene?.reset(this.s);this.render();return;}
  if(a==='pace'){this.pace=Number(id);if(this.scene)this.scene.pace=this.pace;this.render();return;}
  if(a==='whole'){if(this.scene){this.scene.whole=!this.scene.whole;this.scene.wake();}this.render();return;}
  if(a==='batch'){this.batch=id as Batch;this.issue='';this.render();return;}
  if(a==='count'){this.count=Number(id);this.issue='';this.render();return;}
  if(a==='turn'){this.turn=id as Turn;this.issue='';this.render();return;}
  if(a==='assist'||a==='assist-return'||a==='advance'||a==='hold'||a==='rush'||a==='spot')return this.apply({type:a});
  if(a==='load'||a==='travel'||a==='deliver'||a==='return'){const batch=this.s.active??this.batch;if(batch&&id)return this.apply({type:a,batch,bay:id as Batch});}
  if(a==='fit'&&id)return this.apply({type:'fit',id,count:this.count,turn:this.turn});
  if(a==='remove'&&id)return this.apply({type:'remove',id});
 };
 private render(action?:Action){
  if(this.scene&&action)this.scene.update(this.s,action);
  const s=this.s,busy=this.scene?.busy??false,focus=(document.activeElement as HTMLElement|null)?.dataset,old=this.root.querySelector<HTMLElement>('.sx-main'),scroll=old?.scrollTop??0;
  this.root.dataset.phase=s.phase;this.root.dataset.transport=s.transport;this.root.dataset.busy=String(busy);
  const btn=(label:string,act:string,id='',disabled=false,pressed?:boolean)=>'<button data-sx="'+act+'" data-id="'+id+'" '+(disabled?'disabled ':'')+(pressed!==undefined?'aria-pressed="'+pressed+'" ':'')+'>'+label+'</button>';
  const batches=(selection:Batch|null,done:Batch[])=>'<div class="sx-tags">'+BATCHES.map(b=>btn(done.includes(b)?'✓ '+b:b,'batch',b,done.includes(b),selection===b)).join('')+'</div>';
  let panel='';
  if(busy)panel='<div class="sx-working"><b class="sx-activity" role="status">'+(this.scene!.activity||'Crew on the move')+'</b><span>Watch the site. The next call opens when the crew are clear.</span></div>';
  else if(s.phase==='delivery'){
   const next=BATCHES[s.delivered.length],selected=s.active??this.batch;
   panel='<div class="sx-job-head"><b>RUN '+(s.delivered.length+1)+'/10 · '+(s.transport==='yard'?'YARD LOAD':s.transport==='flatbed'?'FLATBED DISPATCH':s.transport==='crossing'?'CROSSING HOLD':'ARENA UNLOAD')+'</b><span>Next tag '+next+'</span></div>';
   if(s.transport==='yard')panel+=batches(this.batch,s.delivered)+btn(s.banksmanReady?'✓ Banksman ready':'Banksman out · ready check','spot','',s.banksmanReady)+btn('Fork stillage onto flatbed','load',this.batch??next,!this.batch||!s.banksmanReady);
   else if(s.transport==='flatbed')panel+=btn('Dispatch flatbed to arena','travel',selected??next);
   else if(s.transport==='crossing')panel+='<p class="sx-crossing">⚠ '+crossingFor(s.active)+' crossing the fictional game route.</p><div class="sx-bays">'+btn('Hold for marker','hold')+btn('Try to proceed','rush')+'</div>';
   else panel+=btn(s.banksmanReady?'✓ Banksman ready':'Banksman out · ready check','spot','',s.banksmanReady)+'<div class="sx-bays">'+[next,BATCHES[(BATCHES.indexOf(next)+1)%BATCHES.length]].map(b=>btn('Unload to bay '+b,'deliver',b,!s.banksmanReady)).join('')+'</div>';
   if(s.transport==='yard'&&s.delivered.length>=2)panel+=btn('Crew assist · two runs with game holds','assist');
  }else if(s.phase==='arrival-build'||s.phase==='change'){
   if(s.phase==='change'){const toCollect=CHANGES.filter(t=>s.installed.includes(t.id));if(toCollect.length)panel+='<div class="sx-job-head"><b>COLLECT FROM OLD DRAWING</b></div><div class="sx-bays">'+toCollect.map(t=>btn('Collect '+t.label,'remove',t.id)).join('')+'</div>';}
   const wanted=(s.phase==='arrival-build'?IN_SEGMENTS:SEGMENTS.filter(t=>t.replacement));
   panel+='<div class="sx-choice"><small>SELECT GAME PANEL COUNT</small><div class="sx-bays">'+[2,4,6,8].map(n=>btn(String(n),'count',String(n),false,this.count===n)).join('')+'</div><small>SELECT DRAWING ARROW</small><div class="sx-bays">'+btn('↔ Across','turn','across',false,this.turn==='across')+btn('↕ Along','turn','along',false,this.turn==='along')+'</div></div><div class="sx-drawing">'+wanted.map(t=>btn((s.installed.includes(t.id)?'✓ ':'')+t.label+' · '+t.count+' '+(t.turn==='across'?'↔':'↕'),'fit',t.id,s.installed.includes(t.id))).join('')+'</div>';
  }else if(s.phase==='arrival'||s.phase==='egress')panel=btn(s.phase==='arrival'?'Call egress drawing change':'Show finished · collect all','advance');
  else if(s.phase==='clear')panel='<div class="sx-drawing">'+OUT_SEGMENTS.map(t=>btn('Collect '+t.label+' · '+t.count,'remove',t.id,!s.installed.includes(t.id))).join('')+'</div>';
  else if(s.phase==='return'){panel='<div class="sx-job-head"><b>RETURN STILLAGES · '+s.returned.length+'/10</b></div>'+batches(this.batch,s.returned)+btn(s.banksmanReady?'✓ Banksman ready':'Banksman out · ready check','spot','',s.banksmanReady)+btn('Fork '+(this.batch??'tagged batch')+' onto flatbed and return','return',this.batch??'',!this.batch||!s.banksmanReady)+(s.returned.length>=2?btn('Crew assist · two returns','assist-return'):'');}
  else panel='<div class="sx-result"><b>SHIFT COMPLETE · '+scoreExterior(s)+'/100</b><p>10/10 deliveries and returns · '+TOTAL+' panels returned · '+s.mistakes+' corrections</p><small>Best '+this.record.best+'/100 · '+this.record.plays+' completed shift'+(this.record.plays===1?'':'s')+'</small></div>'+btn('Replay full shift','replay');
  this.root.innerHTML='<header class="sx-head"><div><small>LOAD OUT · STADIUM SITE CREW</small><h2>Station to Stadium</h2></div>'+btn('Exit','exit')+'</header><main class="sx-main"><div class="sx-stats"><div><b>'+s.delivered.length+'/10</b><small>RUNS IN</small></div><div><b>'+panelsInstalled(s)+'/'+TOTAL+'</b><small>FITTED</small></div><div><b>'+panelsAvailable(s)+'</b><small>STAGED</small></div><div><b>'+s.returned.length+'/10</b><small>RUNS OUT</small></div></div><div class="sx-progress"><i style="width:'+((phases.indexOf(s.phase)+1)/phases.length*100)+'%"></i></div><div class="sx-map"><span>YARD PICKUP '+(s.active??BATCHES[Math.min(s.delivered.length,9)])+'</span><i>▸ ▸ ▸</i><span>ARENA BAY '+(s.active??BATCHES[Math.min(s.delivered.length,9)])+'</span></div><div class="sx-view" data-testid="exterior-visual">'+(this.loading?'Loading actual game kit…':!this.scene?'Drawing-only mode':'')+'</div>'+(this.scene?'<div class="sx-tools"><small>SITE PACE</small>'+[1,2,4].map(n=>btn(n+'×','pace',String(n),false,this.pace===n)).join('')+btn(this.scene.whole?'Follow work':'Whole site','whole')+'</div>':'')+'<section class="sx-panel"><div class="sx-phase">'+s.phase.replace('-',' ').toUpperCase()+'</div>'+(busy?'':'<p>'+descriptions[s.phase]+'</p>')+'<p class="sx-issue" aria-live="polite" data-testid="exterior-feedback">'+this.issue+'</p>'+panel+'</section><p class="sx-note">Fictional numbered game board; not a real station/stadium map, crowd plan, route design or forklift operating instruction. Four virtual panels per tagged stillage batch.</p></main>';
  if(this.scene){this.root.querySelector('.sx-view')!.append(this.scene.root);}
  this.root.querySelector<HTMLElement>('.sx-main')!.scrollTop=scroll;
  if(focus?.sx)(this.root.querySelector<HTMLElement>('[data-sx="'+focus.sx+'"][data-id="'+(focus.id??'')+'"]:not(:disabled)')??this.root.querySelector<HTMLElement>('.sx-panel button:not(:disabled)'))?.focus({preventScroll:true});
 }
 destroy(){this.abort.abort();this.scene?.destroy();this.root.remove();}
}

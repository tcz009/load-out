import {afterSceneShell,sceneLoading} from '../render/scene-performance';
import type {AudioEngine} from '../game/audio';
import {JobSound} from '../game/job-sound';
import {ChapterVoice, CHAPTER_CUES} from '../game/chapter-voice';
import {DroneScene,type DroneView} from './drone-scene';
import {initialDrone,loadDrone,loadActiveDrone,saveDrone,eligible,moveCase,startShow,nextCue,strike,send,CASES,BAYS,CUES,DRONE_CONTRACTS,contractFor,bayFor,scoreDrone,bestDrone,type DroneVariant,type Phase,type DroneState} from './drone-state';
import '../venues/venue-job.css';
import './drone.css';
import {PanelGlass} from '../venues/panel-glass';
const brief:Record<Phase,[string,string,string]> = {
 unload:['01 · Load-in','Unload all six cases','Right lads, six cases. Count everything off the wagon.'],
 sort:['02 · Crew bay','Match kit to the labelled bays','Keep the kit organised, lads. Check the case labels.'],
 brief:['03 · Standby','Ready for the entertainment display','Lovely. All the cases accounted for. Stand by for the show!'],
 show:['04 · Live','Call the three visual cues','Here we go! Follow the cue sheet.'],
 strike:['05 · Strike','Pack each case into its original slot','Lovely that. Now let’s get the kit back in the wagon.'],
 dispatch:['06 · Dispatch','Check everything is back','Six cases back, none missing. Shut up and send it.'],
 complete:['07 · Shift complete','Show delivered. Wagon sent.','Lovely jubbly, lads. That’s a wrap!']
};
export class DroneJob{
 readonly root:HTMLElement;private voice:ChapterVoice;private scene!:DroneScene;private state=loadActiveDrone();private selected=-1;private message='';private ac=new AbortController();
 private readonly sound:JobSound;private carried=-1;private doorsShut=false;
 constructor(host:HTMLElement,private audio:AudioEngine,private options:{onExit:()=>void;onShow:(live:boolean)=>void}){
  this.root=document.createElement('section');this.root.className='vt-job drone-job';this.root.dataset.testid='drone-job';
  this.sound=new JobSound(audio);this.root.innerHTML='<header class="vt-head"><div><small>LOAD OUT / BUILD AN EVENT</small><h2>Drone Show Crew</h2><p>Load-in · show cues · strike · dispatch</p></div><button data-drone-action="exit">Save &amp; exit</button></header><main class="vt-body"><div class="vt-view drone-view"><div class="vt-viewtag"><b data-drone="viewtitle">CREW BAY</b><small>Drag to orbit · pinch to zoom</small></div><div class="drone-views"><button data-drone-action="crew">Crew bay</button><button data-drone-action="audience">Audience view</button></div></div><aside class="vt-panel drone-panel"><details class="drone-contracts"><summary>Choose or resume a show</summary><div data-drone="contracts"></div></details><div class="drone-contract-name" data-drone="contract"></div><div class="drone-phase"><small data-drone="phase"></small><h3 data-drone="title"></h3></div><p class="vt-comms" data-drone="caption"></p><p class="vt-comms" data-drone="spoken" aria-live="polite" hidden></p><div class="drone-status" data-drone="status"></div><div data-drone="controls" class="drone-controls"></div><p data-drone="message" class="drone-message" aria-live="polite"></p><details class="vt-manifest"><summary>Six-case list</summary><div data-drone="manifest"></div></details><p class="drone-notice">Made up for play. Not real flight instructions.</p><button data-drone-action="restart">Restart preview</button></aside></main>';
  host.append(this.root);document.body.classList.add('has-vt-job');new PanelGlass(this.root,{live:d=>!!d.phase&&d.phase!=='complete',play:'.drone-controls',words:'.drone-phase,.vt-comms',notes:'.drone-message'},this.ac.signal);this.voice=new ChapterVoice(this.audio,this.get('spoken'));this.render();const loading=sceneLoading(this.root.querySelector('.drone-view')!);const buttons=[...this.root.querySelectorAll<HTMLButtonElement>('button:not([data-drone-action=exit]):not(:disabled)')];buttons.forEach(b=>b.disabled=true);
 void afterSceneShell().then(()=>{if(this.ac.signal.aborted)return;try{this.scene=new DroneScene(this.root.querySelector('.drone-view')!);this.scene.onYard=(m,moving)=>this.hearYard(m,moving);this.placeBed();this.scene.sync(this.state);this.view(this.state.phase==='show'?'show':'crew');this.options.onShow(this.state.phase==='show');buttons.forEach(b=>b.disabled=false);loading.remove();this.render();}catch(error){console.error('3D scene could not load',error);loading.textContent='Unable to load 3D scene. Save & exit, then reopen.';}});
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-drone-action]');if(b&&!b.disabled)this.act(b.dataset.droneAction!,Number(b.dataset.id));},{signal:this.ac.signal});
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.options.onExit();}},{signal:this.ac.signal});
 }
 private get(name:string){return this.root.querySelector<HTMLElement>('[data-drone="'+name+'"]')!;}
 private view(v:DroneView){this.scene.focus(v);this.get('viewtitle').textContent=v==='crew'?'CREW BAY':'FROM THE CROWD';}
 private get city(){return this.state.variant==='celebration';}
 private placeBed(){this.audio.setAmbience(this.state.phase==='show'?'venue.festival':this.city?'venue.london_street':'venue.night_yard',{fade:.8,volume:.8});}
 /** City yard: castors, tail lift, doors and engine follow the scenery itself. */
 private hearYard(m:{rolling:boolean;lift:boolean;doors:boolean;pull:number},moving:number){
  this.sound.loop('roll','kit.castors_rough',m.rolling,{volume:.55});this.sound.loop('lift','machine.tail_lift',m.lift,{volume:.6});
  if(this.carried>=0&&moving!==this.carried&&this.state.phase!=='show')this.sound.land('flight_case',.7);this.carried=moving;
  if(m.doors&&!this.doorsShut)this.sound.hit('kit.barn_doors',.8);this.doorsShut=m.doors;
  this.sound.loop('van','machine.diesel_pull',m.pull>0&&m.pull<1.55,{volume:.8*Math.max(.15,1-m.pull*.55),rate:.8+m.pull*.35});
 }
 /** Cases and the wagon in the plain yard, which glide straight to their marks. */
 private hearCase(){if(this.city&&!this.still())return;if(!this.still())this.sound.run('kit.castors_smooth',.34,{volume:.5});this.sound.after(this.still()?0:.4,()=>this.sound.land('flight_case',.7));}
 private still(){return matchMedia('(prefers-reduced-motion: reduce)').matches;}
 private commit(s:DroneState){const old=this.state;this.state=s;saveDrone(s);this.selected=-1;this.scene.sync(s);
 if((old.phase==='show')!==(s.phase==='show')||old.variant!==s.variant)this.placeBed();if(old.phase!==s.phase){this.options.onShow(s.phase==='show');this.view(s.phase==='show'?'show':'crew');}this.render();}
 private act(action:string,id:number){
  const s=this.state;
  if(action==='exit'){this.options.onExit();return;}if(!this.scene)return;
  if(action==='crew'||action==='audience'){this.view(action==='crew'?'crew':'show');return;}
  if(action==='contract'){const v=(Object.keys(DRONE_CONTRACTS) as DroneVariant[])[id];if(v&&v!==(s.variant??'original')){this.sound.hush();this.carried=-1;saveDrone(s);this.voice.reset();this.message='Show selected. Your other shift is saved.';this.root.querySelector<HTMLDetailsElement>('.drone-contracts')!.open=false;this.commit(loadDrone(v));this.view(this.state.phase==='show'?'show':'crew');}return;}
  if(action==='restart'){if(confirm('Restart Drone Show Crew?')){this.sound.hush();this.carried=-1;this.voice.reset();this.message='Shift restarted.';this.commit(initialDrone(s.variant??'original'));this.view('crew');}return;}
  if(action==='select'&&eligible(s).includes(id)){this.selected=id;this.scene.sync(s,id);this.message=CASES[id]+' selected.';this.render();return;}
  if(action==='place'&&this.selected>=0){
   const next=moveCase(s,this.selected,id);if(next.mistakes>s.mistakes){this.state=next;saveDrone(next);this.audio.play('invalid');this.message='Wrong bay. Check the case label.';this.render();return;}
   if(next!==s){this.hearCase();this.message=CASES[this.selected]+' accounted for.';this.commit(next);}return;
  }
  if(action==='start'){this.message='Show is standing by.';this.commit(startShow(s));return;}
  if(action==='cue'){
   const next=nextCue(s,id);if(next.mistakes>s.mistakes){this.state=next;saveDrone(next);this.audio.play('invalid');this.message='Not that cue! Follow the cue sheet.';this.render();return;}
   if(next!==s){this.audio.play('click');this.message=CUES[id]+' · GO';this.commit(next);this.view('show');}return;
  }
  if(action==='strike'){this.message='Show complete. Back to the kit.';this.commit(strike(s));return;}
  if(action==='send'){if(!this.city||this.still())this.sound.hit('kit.barn_doors',.8);this.message='All six cases returned.';this.commit(send(s));}
 }
 private render(){
  const s=this.state,phase=s.phase,sel=this.selected,contract=contractFor(s),variant=s.variant??'original';this.root.dataset.variant=variant;this.get('contract').textContent=contract.title+' · '+contract.detail;this.get('contracts').innerHTML=(Object.keys(DRONE_CONTRACTS) as DroneVariant[]).map((v,i)=>'<button data-drone-action="contract" data-id="'+i+'" aria-pressed="'+(v===variant)+'"><b>'+DRONE_CONTRACTS[v].title+'</b><small>'+DRONE_CONTRACTS[v].detail+' · Best '+bestDrone(v)+'/100</small></button>').join('');this.root.dataset.phase=phase;this.root.dataset.cue=String(s.cue);this.root.dataset.packed=String(s.stock.filter(p=>p==='packed').length);this.root.dataset.sent=String(s.sent);
  this.get('phase').textContent=brief[phase][0];this.get('title').textContent=phase==='show'?'Call the '+contract.cues.length+' visual cues':brief[phase][1];this.get('caption').textContent='CREW BRIEF · '+brief[phase][2];this.voice.enter(phase,CHAPTER_CUES.drone[phase]);
  this.get('status').innerHTML=['truck','staged','ready','packed'].map(p=>'<span><b>'+s.stock.filter(v=>v===p).length+'</b><small>'+p+'</small></span>').join('');
  this.get('manifest').innerHTML=CASES.map((c,i)=>'<p><b>'+c+'</b> · '+s.stock[i]+' · Bay '+BAYS[bayFor(s,i)]+'</p>').join('');
  const btn=(action:string,label:string,id?:number,primary=false)=>'<button class="'+(primary?'drone-primary':'')+'" data-drone-action="'+action+'"'+(id===undefined?'':' data-id="'+id+'"')+'>'+label+'</button>';
  let html='';
  if(eligible(s).length){
   html='<small>SELECT CASE</small><div class="drone-case-grid">'+eligible(s).map(i=>'<button data-drone-action="select" data-id="'+i+'" aria-pressed="'+(i===sel)+'">'+CASES[i]+'</button>').join('')+'</div>';
   if(sel>=0)html+=phase==='sort'?'<small>MATCH THE BAY'+(variant==='original'?'':' · CHECK LIST')+'</small><div class="drone-case-grid">'+BAYS.map((n,i)=>btn('place',n,i)).join('')+'</div>':btn('place',phase==='unload'?'UNLOAD '+CASES[sel]:'PACK '+CASES[sel],sel,true);
  } else if(phase==='brief')html=btn('start','STANDBY · SHOW VIEW',undefined,true);
  else if(phase==='show')html='<div class="drone-cue-sheet">'+contract.cues.map((cue,i)=>'<span class="'+(i<s.cue?'done':i===s.cue?'next':'')+'">'+(i<s.cue?'✓ ':i===s.cue?'GO → ':'')+CUES[cue]+'</span>').join('')+'</div>'+(s.cue<contract.cues.length?'<small>NEXT CUE: '+CUES[contract.cues[s.cue]!]+'</small><div class="drone-case-grid">'+CUES.map((c,i)=>btn('cue',c,i)).join('')+'</div>':btn('strike','SHOW COMPLETE · STRIKE',undefined,true));
  else if(phase==='dispatch')html=btn('send','SHUT & SEND THE WAGON',undefined,true);
  else html='<h3>6/6 cases returned · '+contract.cues.length+'/'+contract.cues.length+' cues called</h3><p>Shift score: '+scoreDrone(s)+'/100 · Best '+bestDrone(variant)+'/100</p><p>Corrections: '+s.mistakes+' · Wagon dispatched</p>';
  this.get('controls').innerHTML=html;this.get('message').textContent=this.message;
 }
 destroy(){this.sound.dispose();this.ac.abort();saveDrone(this.state);this.scene?.destroy();this.voice.destroy();this.audio.stopVoice();this.options.onShow(false);document.body.classList.remove('has-vt-job');this.root.remove();}
}

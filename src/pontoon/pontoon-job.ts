import {afterSceneShell,sceneLoading} from '../render/scene-performance';
import type {AudioEngine} from '../game/audio';
import {JobSound,type KitFamily} from '../game/job-sound';
import {ChapterVoice, CHAPTER_CUES} from '../game/chapter-voice';
import {PontoonScene,type View} from './pontoon-scene';
import {initialPontoon,load,save,unload,place,start,strike,pack,send,label,MODULES,N,PONTOON_VARIANTS,variantOf,isPontoonVariant,batchesFor,nextBatch,nextReturnBatch,slotOf,accessSlots,type Phase,type PontoonState} from './pontoon-state';
import '../venues/venue-job.css';
import './pontoon.css';
import {PanelGlass} from '../venues/panel-glass';
const batchBriefs={ 'single-quay':['Quay-edge float pair and gangway','Middle float pair and both rail packs','Outer float pair and production kit'], 'night-turnaround':['Access float and shore fittings','First turn pieces and outer rail','Remaining float pieces','Production PA and lighting'] } as const;
const briefs:Record<Phase,[string,string,string]> = {
 unload:['01 · Load-in','Receive three batches','Right lads, wagon’s here. Get all the kit accounted for.'],
 platform:['02 · Build','Connect the six floating modules','Work out from the quay, lads. Keep the pieces together.'],
 dress:['03 · Dress','Fit access, rails and production kit','Access and rails first; then get that show kit in.'],
 ready:['04 · Standby','Riverside show ready','Lovely. Everything on the plan. Ready when you are.'],
 show:['05 · Live','Riverside Live','That’s what we came for! Enjoy the show.'],
 strike:['06 · Strike','Recover every piece','Right, show’s done. Get the kit off before the platform goes.'],
 dispatch:['07 · Dispatch','Confirm the return load','All present and accounted for? Let’s get moving.'],
 complete:['08 · Shift complete','Venue clear · truck sent','Lovely jubbly. That’s a wrap, lads.']
};
export class PontoonJob{
 readonly root:HTMLElement;private voice:ChapterVoice;private scene!:PontoonScene;private ready=false;private state=load();private message='';private ac=new AbortController();
 private readonly sound:JobSound;
 constructor(host:HTMLElement,private audio:AudioEngine,private options:{onExit:()=>void;onShow:(live:boolean)=>void}){
 this.root=document.createElement('section');this.root.className='vt-job pontoon-job';this.root.dataset.testid='pontoon-job';
 this.sound=new JobSound(audio);this.root.innerHTML='<header class="vt-head"><div><small>LOAD OUT / BUILD AN EVENT</small><h2>Pontoon Crew · Riverside Live</h2><label class="pontoon-shift-select">SHIFT <select data-pontoon="variant" aria-label="Pontoon shift"></select></label></div><button data-pontoon-action="exit">Save &amp; exit</button></header><main class="vt-body pontoon-body"><div class="vt-view pontoon-view"><div class="vt-viewtag"><b data-pontoon="view">RIVERSIDE OVERVIEW</b><small>Drag to orbit · pinch to zoom</small></div><div class="pontoon-views"><button data-pontoon-action="overview">Overview</button><button data-pontoon-action="plan">Plan view</button><button data-pontoon-action="audience">River view</button></div></div><aside class="vt-panel pontoon-panel"><div class="vt-phase"><small data-pontoon="phase"></small><strong data-pontoon="progress"></strong></div><div class="vt-bar"><i data-pontoon="bar"></i></div><h3 data-pontoon="title"></h3><p class="vt-comms" data-pontoon="caption"></p><p class="vt-comms" data-pontoon="spoken" aria-live="polite" hidden></p><div class="pontoon-counts" data-pontoon="counts"></div><div data-pontoon="controls" class="pontoon-controls"></div><p data-pontoon="message" class="pontoon-message" aria-live="polite"></p><details class="vt-manifest"><summary>Wagon list · 11 pieces</summary><div data-pontoon="manifest"></div></details><p class="pontoon-notice">Made up for play. Not real site instructions.</p><button data-pontoon-action="restart">Restart preview</button></aside></main>';
 host.append(this.root);new PanelGlass(this.root,{live:d=>!!d.phase&&d.phase!=='complete',play:'.pontoon-controls',words:'h3,.vt-comms',notes:'.pontoon-message'},this.ac.signal);(this.get('variant') as HTMLSelectElement).innerHTML=PONTOON_VARIANTS.map(v=>'<option value="'+v.id+'">'+v.name+'</option>').join('');document.body.classList.add('has-vt-job');this.voice=new ChapterVoice(this.audio,this.get('spoken'));this.render();const loading=sceneLoading(this.root.querySelector('.pontoon-view')!);const buttons=[...this.root.querySelectorAll<HTMLButtonElement>('button:not([data-pontoon-action=exit]):not(:disabled)')];buttons.forEach(b=>b.disabled=true);
 void afterSceneShell().then(async()=>{if(this.ac.signal.aborted)return;try{this.scene=new PontoonScene(this.root.querySelector('.pontoon-view')!,i=>this.act('place',i));this.scene.sync(this.state);this.focus(this.state.phase==='show'?'show':this.state.phase==='platform'?'plan':'overview');if(!await this.scene.prepare()||this.ac.signal.aborted)return;this.ready=true;this.placeBed();this.root.dataset.ready='true';this.options.onShow(this.state.phase==='show');buttons.forEach(b=>b.disabled=false);loading.remove();this.render();}catch(error){if(this.ac.signal.aborted)return;this.scene?.destroy();console.error('3D scene could not load',error);loading.textContent='Unable to load 3D scene. Save & exit, then reopen.';}});
 this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-pontoon-action]');if(b&&!b.disabled)this.act(b.dataset.pontoonAction!,Number(b.dataset.id));},{signal:this.ac.signal});
 this.root.addEventListener('change',e=>{const select=e.target as HTMLSelectElement;if(select.dataset.pontoon!=='variant'||!this.ready||!isPontoonVariant(select.value)||select.value===variantOf(this.state))return;save(this.state);this.voice.reset();this.message='Shift loaded.';this.commit(load(select.value));this.focus(this.state.phase==='show'?'show':this.state.phase==='platform'?'plan':'overview');},{signal:this.ac.signal});
 this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();e.preventDefault();this.options.onExit();}},{signal:this.ac.signal});
 }
 private get(name:string){return this.root.querySelector<HTMLElement>('[data-pontoon="'+name+'"]')!;}
 private focus(v:View){this.scene.focus(v);this.get('view').textContent=v==='overview'?'RIVERSIDE OVERVIEW':v==='plan'?'FLOATING PLATFORM PLAN':'RIVER VIEW';}
 /** The river bank while the crew works, the crowd while the show is on. */
 private placeBed(){this.audio.setAmbience(this.state.phase==='show'?'venue.festival':'venue.london_street',{fade:.8,volume:.8});}
 /** Pieces take about half a second to settle, so the contact waits for them. */
 private settle(kit:KitFamily,volume=.7){this.sound.after(matchMedia('(prefers-reduced-motion: reduce)').matches?0:.42,()=>this.sound.land(kit,volume));}
 private hear(action:string,id:number,from:PontoonState,to:PontoonState){
  if(action==='start'){this.sound.cheer();return;}
  if(action==='send'&&to.phase==='complete'){this.sound.hit('kit.barn_doors',.8);if(!matchMedia('(prefers-reduced-motion: reduce)').matches)this.sound.run('machine.diesel_pull',2.1,{volume:.75});return;}
  if(action==='unload'||action==='send'){this.settle('steeldeck',.75);return;}
  if(action==='place'||action==='pack')this.settle(id<MODULES?'steeldeck':(['steeldeck','barrier','barrier','speaker','truss'] as const)[id-MODULES]??'steeldeck',id<MODULES?.85:.65);
 }
 private commit(s:PontoonState){const old=this.state;this.state=s;save(s);this.scene.sync(s);if((old.phase==='show')!==(s.phase==='show'))this.placeBed();if(old.phase!==s.phase){this.options.onShow(s.phase==='show');this.focus(s.phase==='show'?'show':s.phase==='platform'?'plan':'overview');}this.render();}
 private act(action:string,id:number){
 const s=this.state;
 if(action==='exit'){this.options.onExit();return;}if(!this.ready)return;
 if(action==='overview'||action==='plan'||action==='audience'){this.focus(action==='audience'?'show':action);return;}
 if(action==='restart'){if(confirm('Restart Pontoon Crew?')){this.sound.hush();this.voice.reset();this.message='Shift restarted.';this.commit(initialPontoon(variantOf(s)));this.focus('overview');}return;}
 let next=s;
 if(action==='unload'){next=unload(s,id);this.message=next.mistakes>s.mistakes?'Wrong load. Check which one is next.':'Batch received.';}
 if(action==='place'){next=place(s,id);this.message=next.mistakes>s.mistakes?(s.phase==='platform'?'Not connected to the marked quay access yet. Choose an adjacent space.':variantOf(s)==='night-turnaround'?'Access and rails first; lighting before PA.':'Access and rails first.') :label(id)+' placed.';}
 if(action==='start'){next=start(s);this.message='Riverside Live · GO';}
 if(action==='strike'){next=strike(s);this.message='Show complete. Recover the kit.';}
 if(action==='pack'){next=pack(s,id);this.message=next.mistakes>s.mistakes?'Remove the dressing first, then keep the remaining platform connected.':label(id)+' packed.';}
 if(action==='send'){next=send(s,id);this.message=next.mistakes>s.mistakes?'Wrong load. Last one in goes back first.':next.sent?'11/11 pieces returned. Wagon sent.':'Load checked back in.';}
 if(next===s)return;if(next.mistakes>s.mistakes)this.audio.play('invalid');else this.hear(action,id,s,next);this.commit(next);
 }
 private render(){
 const s=this.state,{phase,stock}=s,variant=variantOf(s),batches=batchesFor(variant),built=stock.filter(p=>p==='built').length,packed=stock.filter(p=>p==='packed').length;
 this.root.dataset.variant=variant;(this.get('variant') as HTMLSelectElement).value=variant;(this.get('variant') as HTMLSelectElement).disabled=!this.ready;this.root.dataset.phase=phase;this.root.dataset.built=String(built);this.root.dataset.packed=String(packed);this.root.dataset.sent=String(s.sent);
 this.get('phase').textContent=briefs[phase][0];this.get('title').textContent=phase==='unload'&&variant!=='classic'?'Load-in · '+batches.length+' tagged batches':phase==='platform'&&variant!=='classic'?'Connect the numbered plan from its access':briefs[phase][1];this.get('caption').textContent='CREW BRIEF · '+briefs[phase][2];this.voice.enter(phase,CHAPTER_CUES.pontoon[phase]);
 const progress=phase==='unload'?stock.filter(p=>p!=='truck').length:phase==='platform'||phase==='dress'?built:phase==='strike'||phase==='dispatch'||phase==='complete'?packed:N;
 this.get('progress').textContent=progress+'/'+N;this.get('bar').style.width=(progress/N*100)+'%';
 this.get('counts').innerHTML=['truck','shore','built','packed'].map(p=>'<span><b>'+stock.filter(v=>v===p).length+'</b><small>'+p+'</small></span>').join('');
 this.get('manifest').innerHTML=variant==='classic'?stock.map((p,i)=>'<p><b>'+label(i)+'</b> · '+p+'</p>').join(''):batches.map((group,i)=>'<p><b>Batch '+(i+1)+(s.sentBatches?.includes(i)?' · SENT':'')+'</b> · '+group.map(n=>label(n)+' ('+stock[n]+')').join(', ')+'</p>').join('');
 const btn=(action:string,name:string,id?:number,done=false,primary=false)=>'<button class="'+(primary?'pontoon-primary':'')+'" data-pontoon-action="'+action+'"'+(id===undefined?'':' data-id="'+id+'"')+(done?' disabled':'')+'>'+name+'</button>';
 let html='';
 if(phase==='unload')html=variant==='classic'?'<p>Three batches · six floats and five production items.</p>'+btn('unload','UNLOAD NEXT BATCH',undefined,false,true):'<p>Next booked delivery: '+batchBriefs[variant][nextBatch(s)]+'. Match the list.</p><div class="pontoon-list">'+batches.map((group,i)=>btn('unload','Batch '+(i+1)+' · '+group.map(n=>n<MODULES?'F'+(n+1):label(n)).join(', '),i,group.every(n=>stock[n]!=='truck'))).join('')+'</div>';
 else if(phase==='platform')html='<p>Tap the highlighted spaces in 3D or use the plan below.</p><div class="pontoon-plan"><span>QUAY →</span><div>'+Array.from({length:MODULES},(_,i)=>i).sort((a,b)=>slotOf(a,variant)-slotOf(b,variant)).map(i=>btn('place',stock[i]==='built'?'✓ '+(i+1):(accessSlots(variant).includes(i)&&variant!=='classic'?'Access F':'Float ')+(i+1),i,stock[i]==='built')).join('')+'</div></div>';
 else if(phase==='dress')html=(variant==='night-turnaround'?'<p>The plan: walkway and rails, then lighting, then PA.</p>':'')+'<div class="pontoon-list">'+stock.slice(MODULES).map((p,i)=>btn('place',(p==='built'?'✓ ':'Fit ')+label(i+MODULES),i+MODULES,p==='built')).join('')+'</div>';
 else if(phase==='ready')html=btn('start','POWER ON · OPEN THE SHOW',undefined,false,true);
 else if(phase==='show')html='<p>The platform is live. Orbit around the river for the reveal.</p>'+btn('strike','SHOW COMPLETE · STRIKE',undefined,false,true);
 else if(phase==='strike')html='<div class="pontoon-list">'+stock.map((p,i)=>p==='built'?btn('pack','Pack '+label(i),i):'').reverse().join('')+'</div>';
 else if(phase==='dispatch')html=variant==='classic'?btn('send','SHUT & SEND THE WAGON',undefined,false,true):'<p>11 pieces ready. Check them back in, last one first · Batch '+((nextReturnBatch(s)??0)+1)+' next.</p><div class="pontoon-list">'+batches.map((_,i)=>btn('send','Return batch '+(i+1),i,s.sentBatches?.includes(i))).join('')+'</div>';
 else html='<h3>11/11 pieces returned</h3><p>Corrections: '+s.mistakes+' · Wagon dispatched</p>';
 this.get('controls').innerHTML=html;this.get('message').textContent=this.message;
 }
 destroy(){this.sound.dispose();this.ac.abort();save(this.state);this.scene?.destroy();this.voice.destroy();this.audio.stopVoice();this.options.onShow(false);document.body.classList.remove('has-vt-job');this.root.remove();}
}

import {NyeFinaleAudio} from './nye-finale-audio';
import {afterSceneShell,sceneLoading} from '../render/scene-performance';
import type {AudioEngine} from '../game/audio';
import {ChapterVoice, CHAPTER_CUES} from '../game/chapter-voice';
import {NyeScene,type NyeView} from './nye-scene';
import {initialNye,loadNye,saveNye,eligible,destination,moveNye,crewNye,advanceNye,count,podLabel,truckOf,POD_COUNT,TRUCK_COUNT,PER_TRUCK,type NyePhase} from './nye-state';
import '../venues/venue-job.css';
import './nye.css';
const labels:Record<NyePhase,[string,string,string]>={
 unload:['01 · Load-in','Bring lighting dollies off the trucks','Four trucks. Unload each dolly onto the marked virtual staging area.'],
 pods:['02 · Pod crew','Roll the lighting dollies into the pods','Select a dolly, roll it along the marked route and match the pod number.'],
 ready:['03 · Standby','32 pods checked and ready','The virtual light show cannot start with equipment missing.'],
 show:['04 · Midnight','Happy New Year, London!','Watch the 32 capsules light up and the sky sparkle with the fictional show.'],
 strike:['05 · Strike','Get the lighting dollies back out','Roll each dolly back into the holding area after the show.'],
 pack:['06 · Load-out','Pack the original truck loads','Keep every numbered dolly with its assigned truck. No extra stock.'],
 dispatch:['07 · Send','Close up and send the trucks','Each truck has its complete eight-dolly manifest.'],
 complete:['08 · Shift complete','Lovely jubbly! All four trucks sent.','Every lighting dolly is accounted for. Nothing left behind.']
};
const captions:Record<NyePhase,string>={unload:'Right lads, four wagons to unload. Keep the kit together.',pods:'Match the number on that dolly to the pod. Lovely and steady.',ready:'All thirty-two accounted for. Stand by, lads!',show:'Happy New Year! Look at that!',strike:'Show’s done. Everything back the way it came.',pack:'Eight dollies on each wagon. Keep the loads right.',dispatch:'All the kit’s checked. Shut up and send them out.',complete:'Lovely jubbly. That’s the shift done.'};
export class NyeJob {
 readonly root:HTMLElement;private voice:ChapterVoice;private finaleAudio:NyeFinaleAudio;private scene!:NyeScene;private state=loadNye();private selected:number|null=null;private pushes=0;private busy=false;private active=true;private ac=new AbortController();private message='';
 constructor(host:HTMLElement,private audio:AudioEngine,private options:{onExit:()=>void;onShow:(live:boolean)=>void}){
  this.finaleAudio=new NyeFinaleAudio(this.audio);this.root=document.createElement('section');this.root.className='vt-job nye-job';this.root.dataset.testid='nye-job';
  this.root.innerHTML='<header class="vt-head"><div><small>LOAD OUT / CAREER PREVIEW</small><h2>London Eye · NYE Crew</h2><p>Lighting load-in · midnight show · strike</p></div><button data-nye-action="exit">Save &amp; exit</button></header><main class="vt-body nye-body"><div class="vt-view nye-view"><div class="vt-viewtag"><b data-nye="viewtitle">SOUTH BANK OVERVIEW</b><small>Drag to orbit · pinch to zoom</small></div><div class="nye-viewbuttons"><button data-nye-action="wheel">Overview</button><button data-nye-action="pod">Pod view</button><button data-nye-action="truck">Truck bay</button></div></div><aside class="vt-panel nye-panel"><div class="nye-brief"><small data-nye="phase"></small><h3 data-nye="title"></h3><p data-nye="info"></p></div><p class="vt-comms" data-nye="caption"></p><p class="vt-comms" data-nye="spoken" aria-live="polite" hidden></p><div class="nye-status" data-nye="counts"></div><div class="nye-pods" data-nye="pods" aria-label="32 virtual capsule assignments"></div><div class="nye-controls" data-nye="controls"></div><p class="nye-message" data-nye="message" aria-live="polite"></p><details class="vt-manifest"><summary>Original truck manifests</summary><div data-nye="manifest"></div></details><p class="nye-notice">Fictional game scale and shift layout. Not a real venue procedure. Approved Jim recordings play where applicable; other crew briefs are written.</p><button data-nye-action="restart">Restart preview</button></aside></main>';
  host.append(this.root);document.body.classList.add('has-vt-job');this.voice=new ChapterVoice(this.audio,this.get('spoken'));this.render();const loading=sceneLoading(this.root.querySelector('.nye-view')!);const buttons=[...this.root.querySelectorAll<HTMLButtonElement>('button:not([data-nye-action=exit]):not(:disabled)')];buttons.forEach(b=>b.disabled=true);
 void afterSceneShell().then(()=>{if(this.ac.signal.aborted)return;try{this.scene=new NyeScene(this.root.querySelector('.nye-view')!);this.scene.sync(this.state);if(this.state.phase==='show')this.nextView();if(this.state.phase==='ready'||this.state.phase==='pods')this.finaleAudio.warm();this.finaleAudio.setLive(this.state.phase==='show',false);this.options.onShow(this.state.phase==='show');buttons.forEach(b=>b.disabled=false);loading.remove();this.render();}catch(error){console.error('3D scene could not load',error);loading.textContent='Unable to load 3D scene. Save & exit, then reopen.';}});
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-nye-action]');if(!b||b.disabled)return;void this.act(b.dataset.nyeAction!,Number(b.dataset.id));},{signal:this.ac.signal});
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.options.onExit();}},{signal:this.ac.signal});
 }
 private get(name:string){return this.root.querySelector<HTMLElement>('[data-nye="'+name+'"]')!;}
 private view(which:NyeView){this.scene.focus(which);this.get('viewtitle').textContent=which==='wheel'?'SOUTH BANK OVERVIEW':which==='pod'?'VIRTUAL POD WORK BAY':'LIGHTING TRUCK BAY';}
 private nextView(){this.view(this.state.phase==='show'||this.state.phase==='ready'||this.state.phase==='complete'?'wheel':this.state.phase==='pods'||this.state.phase==='strike'?'pod':'truck');}
 private commit(next:typeof this.state){const prior=this.state.phase;this.state=next;saveNye(next);this.selected=null;this.pushes=0;this.scene.sync(next);if(prior!==next.phase){if(next.phase==='pods'||next.phase==='ready')this.finaleAudio.warm();this.finaleAudio.setLive(next.phase==='show',prior==='ready');this.options.onShow(next.phase==='show');this.nextView();}this.render();}
 private async act(action:string,id:number){
  if(action==='exit'){this.options.onExit();return;}if(!this.scene)return;
  if(action==='wheel'||action==='pod'||action==='truck'){this.view(action);return;}
  if(this.busy)return;
  if(action==='restart'){if(confirm('Restart this London Eye shift?')){this.voice.reset();this.message='Shift restarted.';this.commit(initialNye());this.view('wheel');}return;}
  if(action==='select'){
   if(!eligible(this.state).includes(id))return;this.selected=id;this.pushes=0;this.message='Dolly '+podLabel(id)+' selected.';this.scene.sync(this.state);this.view(this.state.phase==='pods'||this.state.phase==='strike'?'pod':'truck');this.render();return;
  }
  if(action==='push'&&this.selected!==null&&this.pushes<3&&(this.state.phase==='pods'||this.state.phase==='strike')){
   this.busy=true;this.render();await this.scene.roll((this.pushes+1)/3,this.state.phase==='strike');if(!this.active)return;this.pushes++;this.busy=false;this.audio.play('click');this.message=this.pushes===3?'At the marked destination. Check the number.':'Dolly moved along the virtual route.';this.render();return;
  }
  if(action==='place'&&this.selected!==null){
   if((this.state.phase==='pods'||this.state.phase==='strike')&&this.pushes!==3)return;
   const old=this.state,next=moveNye(old,this.selected,id);
   if(next.mistakes!==old.mistakes){this.state=next;saveNye(next);this.message='Wrong destination. Check the dolly number.';this.audio.play('invalid');this.render();return;}
   this.audio.play('place');this.message='Dolly '+podLabel(this.selected)+' accounted for.';this.commit(next);return;
  }
  if(action==='crew'){this.audio.play('place');this.message='Crew moved up to four numbered dollies.';this.commit(crewNye(this.state));return;}
  if(action==='advance'){const old=this.state,next=advanceNye(old);if(next===old)return;if(old.phase==='dispatch'){this.busy=true;this.render();await this.scene.sendTruck();if(!this.active)return;this.busy=false;}this.audio.play('click');this.message=old.phase==='dispatch'?'Truck '+(old.sent.length+1)+' sent.':'';this.commit(next);return;}
 }
 private render(){
  const s=this.state,phase=s.phase,ids=eligible(s),isRoll=phase==='pods'||phase==='strike',sel=this.selected;
  this.root.dataset.phase=phase;this.root.dataset.manual=String(s.manual);this.root.dataset.assisted=String(s.assisted);this.root.dataset.sent=String(s.sent.length);this.root.dataset.packed=String(count(s,'packed'));
  this.get('phase').textContent=labels[phase][0];this.get('title').textContent=labels[phase][1];this.get('info').textContent=labels[phase][2];this.get('caption').textContent='CREW BRIEF · '+captions[phase];this.voice.enter(phase,CHAPTER_CUES.nye[phase]);
  const stat=(label:string,n:number)=>'<span><b>'+n+'</b><small>'+label+'</small></span>';this.get('counts').innerHTML=stat('staged',count(s,'staged'))+stat('in pods',count(s,'pod'))+stat('packed',count(s,'packed'))+stat('sent',s.sent.length);
  this.get('pods').innerHTML=s.stock.map((p,i)=>'<span title="Dolly '+podLabel(i)+' · '+p+'" class="nye-cell '+p+'">'+podLabel(i)+'</span>').join('');
  this.get('manifest').innerHTML=Array.from({length:TRUCK_COUNT},(_,i)=>{const sub=s.stock.slice(i*PER_TRUCK,(i+1)*PER_TRUCK),on=sub.filter(p=>p==='truck'||p==='packed').length;return '<p><b>Truck '+(i+1)+'</b> · '+on+' / '+PER_TRUCK+' dolly spaces · '+(s.sent.includes(i)?'SENT':'D'+podLabel(i*PER_TRUCK)+'–D'+podLabel(i*PER_TRUCK+PER_TRUCK-1))+'</p>';}).join('');
  const controls=this.get('controls');
  if(ids.length){
   const buttons=ids.slice(0,4).map(i=>'<button data-nye-action="select" data-id="'+i+'" aria-pressed="'+(sel===i)+'" '+(this.busy?'disabled':'')+'>D'+podLabel(i)+'</button>').join('');
   let action='';
   if(sel!==null&&isRoll){
    action=this.pushes<3?'<button class="nye-primary" data-nye-action="push" '+(this.busy?'disabled':'')+'>ROLL DOLLY · '+this.pushes+'/3 →</button>':
     '<div class="nye-destination"><button class="nye-primary" data-nye-action="place" data-id="'+sel+'">'+(phase==='pods'?'POD ':'RETURN BAY ')+podLabel(sel)+'</button><button data-nye-action="place" data-id="'+((sel+1)%POD_COUNT)+'">'+(phase==='pods'?'POD ':'RETURN BAY ')+podLabel((sel+1)%POD_COUNT)+'</button></div>';
   }else if(sel!==null){action='<button class="nye-primary" data-nye-action="place" data-id="'+destination(s,sel)+'">'+(phase==='unload'?'UNLOAD':'PACK')+' D'+podLabel(sel)+' · TRUCK '+(truckOf(sel)+1)+'</button>';}
   controls.innerHTML='<div class="nye-lane">'+buttons+'</div>'+action+'<button data-nye-action="crew" '+(this.busy?'disabled':'')+'>Crew assist · next 4 dollies</button>';
  }else if(phase==='complete'){controls.innerHTML='<p class="nye-finished">32/32 returned · 4/4 trucks dispatched</p><p>Manual moves '+s.manual+' · assisted '+s.assisted+' · corrections '+s.mistakes+'</p>';}
  else{controls.innerHTML='<button class="nye-primary" data-nye-action="advance" '+(this.busy?'disabled':'')+'>'+ (phase==='ready'?'POWER ON · MIDNIGHT SHOW':phase==='show'?'END SHOW · START STRIKE':'SHUT & SEND TRUCK '+(s.sent.length+1))+'</button>';}
  this.get('message').textContent=this.message;
 }
 destroy(){this.finaleAudio.destroy();this.active=false;this.ac.abort();saveNye(this.state);this.scene?.destroy();this.voice.destroy();this.audio.stopVoice();this.options.onShow(false);document.body.classList.remove('has-vt-job');this.root.remove();}
}

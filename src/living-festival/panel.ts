import {entranceArticulates,entrancePoseAt,type EntrancePoseEntry} from '../festival/entrance-motion';
import {guestMood} from './guest-experience';
import {experienceSummary,createLiving,restoreLiving,stepLiving,STEP_SECONDS,MAX_TICKS,livingSignature,assignLiving,admissionCounts,ENTRANCE_CLOSE_TICK,type LivingState,type LivingSave} from './simulation';
import {LivingScene} from './scene';
import {managerResult,PLAYED_CALL} from './manager';
import {WELFARE_NIA} from './crew-roster';
import {litterCounts} from './litter';
import {rideState} from './vip-rides';
import {monitoringStatus} from './monitoring';
import type {CrewMoment} from '../game/crew-chat';
import type {AudioEngine} from '../game/audio';
import {FestivalCrew} from './festival-crew';
import * as T from 'three';
import type {CreativeDraft} from '../venues/creative-plan';
import {setText} from '../ui/steady-text';
export class LivingPanel {
 readonly element=document.createElement('section');
 private scene?:LivingScene;
 private state?:LivingState;
 private crew?:FestivalCrew;
 private project='';
 private speed:LivingSave['speed']=1;
 private lastTick=0;
 private accumulator=0;
 private loaded='';
 private selected='person-3';
 private suspended=false;
 private managerMessage='';
 private monitoringItems:CreativeDraft['items']=[];
 private monitoringAcknowledged=-1;
 constructor(private parent:T.Group,private scenic:(visible:boolean)=>void,private focus:(target:T.Vector3,heading?:number,person?:string)=>void,private gates:(poses:readonly EntrancePoseEntry[])=>void=()=>{},private chat:(moment:CrewMoment<'festival'>)=>void=()=>{},private audio?:Pick<AudioEngine,'getCrewPlaybackState'|'readCrewClip'>,private redraw:()=>void=()=>{},private medic:()=>void=()=>{}){
  this.element.className='ce-living';this.element.hidden=true;
  this.element.innerHTML='<div class="lf-heading"><div><small>PRACTICE</small><strong>Living festival</strong></div><button type="button" data-lf="toggle">Let people in</button></div><p data-lf="intro">Watch the crew and guests at your stage. Five minutes, no cost and no pay.</p><button type="button" data-lf="manager-start">Start manager shift</button><section class="lf-manager lf-medic" data-lf="medic"><strong data-lf="medic-title"></strong><p data-lf="medic-text"></p><button type="button" data-lf="medic-play">Go and help</button></section><div data-lf="controls" hidden><p data-lf="stats"></p><details class="lf-manager" data-lf="experience-panel" hidden><summary data-lf="experience-score">Visitor experience</summary><p data-lf="experience-stats"></p><small data-lf="experience-kit"></small><small data-lf="experience-visits"></small></details><p data-lf="admission" hidden aria-live="polite"></p><button data-lf="gate-view" type="button" hidden>Find gate in 3D</button><p data-lf="cleaning" hidden aria-live="polite"></p><p data-lf="vip" hidden aria-live="polite"></p><section data-lf="monitoring-panel" class="lf-manager" hidden><strong>Barrier sensors</strong><p data-lf="monitoring" aria-live="polite"></p><button data-lf="monitoring-ack" type="button" hidden>Check the link</button><small>Not real pressure or safety monitoring.</small></section><div class="lf-speeds" aria-label="Festival time"><button type="button" data-lf-speed="0">Pause</button><button type="button" data-lf-speed="1">1×</button><button type="button" data-lf-speed="2">2×</button><button type="button" data-lf-speed="4">4×</button></div><section class="lf-manager" data-lf="manager" hidden><div class="lf-manager-head"><strong>Show control</strong><span data-lf="score"></span></div><p data-lf="manager-summary"></p><label>Radio call<select data-lf="call" aria-label="Open radio call"></select></label><p data-lf="call-detail"></p><label>Assign crew<select data-lf="assign-person" aria-label="Assign crew"></select></label><button type="button" data-lf="dispatch">Dispatch crew</button><p data-lf="manager-msg" role="status"></p><details class="lf-job-log"><summary>All radio calls</summary><ul data-lf="job-log"></ul></details></section><label>Inspect a person<select data-lf="person" aria-label="Festival person"></select></label><p data-lf="task"></p><button type="button" data-lf="focus">Find person in 3D</button><small>Not real event safety guidance.</small></div>';
  this.element.querySelector('[data-lf=call]')!.addEventListener('change',()=>this.renderManager());
  this.element.querySelector('[data-lf=person]')!.addEventListener('change',e=>{this.selected=(e.target as HTMLSelectElement).value;this.render();});
  this.element.addEventListener('click',e=>{
   const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button');if(!b)return;
   if(b.dataset.lfSpeed!==undefined){this.speed=Number(b.dataset.lfSpeed) as LivingSave['speed'];if(this.speed===0){this.accumulator=0;this.scene?.update((this.state?.ticks??0)*STEP_SECONDS,true);this.updateGates(0,true);this.scenic(false);}this.save();this.render();}
   if(b.dataset.lf==='medic-play'){this.save();this.medic();return;}
   if(b.dataset.lf==='dispatch'&&this.state?.manager){
    const call=this.element.querySelector<HTMLSelectElement>('[data-lf=call]')!.value,person=this.element.querySelector<HTMLSelectElement>('[data-lf=assign-person]')!.value;
    const issue=assignLiving(this.state,call,person);this.managerMessage=issue||'Crew dispatched. Watch them go to the job.';
    if(!issue){this.selected=person;this.element.querySelector<HTMLSelectElement>('[data-lf=person]')!.value=person;this.save();}
    this.render();
   }
   if(b.dataset.lf==='monitoring-ack'&&this.state){const m=monitoringStatus(this.monitoringItems,this.state.ticks);if(m.status==='review'){this.monitoringAcknowledged=Math.floor(this.state.ticks/24);this.save();this.render();}}
   if(b.dataset.lf==='gate-view'){const g=this.state?.admission?.gates[0];if(g)this.focus(new T.Vector3(g.x,.8,g.z));}
   if(b.dataset.lf==='focus'){const p=this.state?.people.find(p=>p.id===this.selected);if(p)this.focus(new T.Vector3(p.x,.88,p.z),p.heading,p.id);}
  });
 }
 private get storageKey(){return 'loadout.living-festival.v1.'+this.project;}
 sync(d:CreativeDraft,eligible:boolean){
  this.monitoringItems=d.items;
  const allowed=eligible&&d.practice&&d.family==='park'&&!!d.show&&d.show.cursor>=1&&d.show.cursor<4;
  const signature=allowed?livingSignature(d):'';
  if(this.loaded!==signature){
   if(!allowed&&this.project===d.projectId&&d.show&&d.show.cursor>=4){try{localStorage.removeItem(this.storageKey);}catch{}}
   else this.save();
   this.clear();this.loaded=signature;this.project=d.projectId;
   if(allowed){try{const raw=JSON.parse(localStorage.getItem(this.storageKey)||'null');const saved=restoreLiving(d,raw);if(saved){this.speed=saved.speed;this.start(saved.state);this.monitoringAcknowledged=Number.isInteger(raw.monitoringAcknowledged)?raw.monitoringAcknowledged:-1;}}catch{/* optional local preview */}}
  }
  this.element.hidden=!allowed;
  const hasWaste=d.items.some(i=>/^cleaning-(litter-bin|wheelie-bin|skip)$/.test(i.assetId)),hasGates=d.items.some(i=>entranceArticulates(i.assetId));
  this.element.querySelector('[data-lf=intro]')!.textContent=hasWaste?'Your guests drop litter as they go and the cleaning crew clear it. A manager shift gives you two cleaning calls on the radio. Practice only, no pay.':'Watch your crew and guests around the stage. Put a bin or a skip in when you build and a manager shift gives you two cleaning calls. Practice only, no pay.';if(hasGates)this.element.querySelector('[data-lf=intro]')!.textContent+=' Guests come in through your gates. On a manager shift you open them first, with the security call.';

  const toggle=this.element.querySelector<HTMLButtonElement>('[data-lf=toggle]')!;
  this.element.querySelector<HTMLButtonElement>('[data-lf=manager-start]')!.onclick=()=>{if(this.state)return;const state=createLiving(d,true,true,true);if(!state)return;this.speed=1;this.start(state);this.save();this.render();this.seePeople(state);this.chat('begin');};
  toggle.onclick=()=>{
   if(this.state){try{localStorage.removeItem(this.storageKey);}catch{}this.clear();this.render();return;}
   const state=createLiving(d,false,true,true);if(!state){this.element.querySelector('[data-lf=intro]')!.textContent='Put a stage in first, then let people in.';return;}
   this.speed=1;this.start(state);this.save();this.render();this.seePeople(state);this.chat('begin');
  };
  if(this.state)this.scenic(this.suspended);
  this.render();
 }
 /** You have been Nia and it went well: the call on the board is done. */
 medicHelped(){const m=this.state?.manager;if(!m||assignLiving(this.state!,PLAYED_CALL,WELFARE_NIA.id,true))return;this.managerMessage='You got them back on their feet.';this.save();this.render();}
 private renderMedic(){
  const call=this.state?.manager?.jobs.find(j=>j.id===PLAYED_CALL),now=call?.status==='open',el=this.element.querySelector<HTMLElement>('[data-lf=medic]')!;el.dataset.call=call?.status??'practice';
  setText(el.querySelector('[data-lf=medic-title]')!,call?.status==='complete'?'Back on their feet':'Somebody’s gone dizzy at the front');setText(el.querySelector('[data-lf=medic-text]')!,call?.status==='complete'?'They’re dancing again. You can play it once more if you like.':now?'The call is for you. You are Nia, the medic: walk out to them and help.':'You are Nia, the medic. Walk through the crowd, sit them down and get them some water.');
  setText(el.querySelector('[data-lf=medic-play]')!,call?.status==='complete'?'Play it again':'Go and help');
 }
 setFilmMode(active:boolean){this.suspended=active;this.element.inert=active;if(this.scene){this.scene.group.visible=!active;this.scenic(active);}}
 /** Letting people in is about the people: a high, still view over everybody and the stage they walk to. Walking along with one of them ends behind a van. */
 private seePeople(state:LivingState){
  const all=state.people,show=state.destinations.find(d=>d.kind==='show')?.cell;if(!all.length)return;
  const x=all.reduce((n,p)=>n+p.x,0)/all.length,z=all.reduce((n,p)=>n+p.z,0)/all.length;
  this.focus(new T.Vector3((x+(show?.x??x))/2,1,(z+(show?.z??z))/2),undefined,'everybody');
 }
 private start(state:LivingState){this.monitoringAcknowledged=-1;this.state=state;this.updateGates(0,true);this.crew=this.audio&&new FestivalCrew(this.audio,()=>{if(this.scene&&this.state)this.scene.update(this.state.ticks*STEP_SECONDS+this.accumulator,false,this.accumulator/STEP_SECONDS);this.redraw();},undefined,state.people);this.scene=new LivingScene(state,this.crew);this.parent.add(this.scene.group);this.scenic(false);this.accumulator=0;const select=this.element.querySelector<HTMLSelectElement>('[data-lf=person]')!;select.replaceChildren(...state.people.map(p=>new Option(p.name+' · '+p.role,p.id)));select.value=this.selected;this.managerMessage='';const assign=this.element.querySelector<HTMLSelectElement>('[data-lf=assign-person]')!;assign.replaceChildren(new Option('Choose crew',''),...state.people.filter(p=>p.kind==='crew').map(p=>new Option(p.name+' · '+p.role,p.id)));}
 private render(){
  const state=this.state;this.element.querySelector<HTMLElement>('[data-lf=controls]')!.hidden=!state;
  this.element.querySelector<HTMLElement>('[data-lf=manager-start]')!.hidden=!!state;
  setText(this.element.querySelector('[data-lf=toggle]')!,state?'Send them home':'Let people in');this.renderMedic();
  if(!state)return;
  const admission=this.element.querySelector<HTMLElement>('[data-lf=admission]')!,gateView=this.element.querySelector<HTMLElement>('[data-lf=gate-view]')!;
  const gates=state.admission;admission.hidden=gateView.hidden=!gates;
  if(gates){const c=admissionCounts(state);admission.dataset.admitted=String(c.inside+c.exited);admission.dataset.exited=String(c.exited);admission.dataset.waiting=String(c.waiting);admission.dataset.passes=String(gates.gates.reduce((n,g)=>n+g.passes,0));admission.textContent='Way in · '+(!gates.enabled?'Awaiting gate-opening call':state.ticks>=ENTRANCE_CLOSE_TICK?'Check-out':'Open')+' · '+c.waiting+' waiting · '+c.inside+' inside · '+c.exited+' checked out · '+gates.gates.length+' gate(s)';}
  const cleanup=this.element.querySelector<HTMLElement>('[data-lf=cleaning]')!,clean=state.cleaning;
  cleanup.hidden=!clean;
  if(clean){
   // Every piece dropped is on the ground, in a sack or in a bin.
   const c=state.litter?litterCounts(state.litter):undefined,old=clean.litter.filter(p=>!p.cleared).length;
   const remaining=c?c.ground:old,cleared=c?c.binned:clean.litter.length-old,dropped=c?c.dropped:clean.litter.length;
   Object.assign(cleanup.dataset,{remaining,cleared,carried:c?.carried??0,dropped});
   cleanup.textContent='Cleaning crew · '+clean.bins+' installed '+(clean.bins===1?'bin':'bins')+' · '+clean.skips+' installed '+(clean.skips===1?'skip':'skips')+' · '+clean.carts+' '+(clean.carts===1?'trolley':'trolleys')+' · '+(c?dropped+' pieces dropped: '+remaining+' on the ground, '+c.carried+' in the sack, '+cleared+' in the bin':cleared+'/'+dropped+' litter pieces cleared')+(remaining||c?.carried?'':' · All litter clear');
  }else{for(const k of ['remaining','cleared','carried','dropped'])delete cleanup.dataset[k];cleanup.textContent='';}
  const vip=this.element.querySelector<HTMLElement>('[data-lf=vip]')!,v=state.vip;vip.hidden=!v;
  if(v){const now=state.ticks*STEP_SECONDS,live=v.plans.find(p=>['arriving','waiting','leaving'].includes(rideState(p,now).phase)),inside=v.people.filter(p=>p.admitted).length,name={saloon:'saloon',limo:'stretch limo',minibus:'blacked-out minibus'};
   Object.assign(vip.dataset,{ride:live?.kind??'',inside,out:v.people.length});vip.textContent='VIP drop-off · '+(live?'The '+name[live.kind]+' is '+{arriving:'pulling in',waiting:'letting guests out',leaving:'driving away'}[rideState(live,now).phase as 'arriving']:v.plans.some(p=>p.at>now)?'Next car due soon':'All cars have been')+' · '+inside+' of '+v.people.length+' VIPs at the show';}
  const mon=monitoringStatus(this.monitoringItems,state.ticks),monPanel=this.element.querySelector<HTMLElement>('[data-lf=monitoring-panel]')!,monText=monPanel.querySelector<HTMLElement>('[data-lf=monitoring]')!,ack=monPanel.querySelector<HTMLButtonElement>('[data-lf=monitoring-ack]')!,reviewed=this.monitoringAcknowledged===Math.floor(state.ticks/24);
  monPanel.hidden=!mon.visible;monPanel.dataset.status=mon.status;monPanel.dataset.ready=String(mon.ready);monPanel.dataset.reviewed=String(reviewed);monText.textContent=mon.detail+' · '+mon.links.map(l=>l.label+': '+l.state).join(' · ')+(mon.status==='review'&&reviewed?' · Link checked':'');ack.hidden=mon.status!=='review'||reviewed;
  const xp=this.element.querySelector<HTMLElement>('[data-lf=experience-panel]')!;
  xp.hidden=!state.experience;
  if(state.experience){
   const e=experienceSummary(state);xp.dataset.mood=String(e.mood??'');xp.dataset.completed=String(e.completed);xp.dataset.queuing=String(e.queuing);
   xp.querySelector('[data-lf=experience-score]')!.textContent='Visitor mood · '+(e.mood===null?'Awaiting admission':e.mood+'/100');
   xp.querySelector('[data-lf=experience-stats]')!.textContent=e.watching+' watching · '+e.queuing+' waiting · '+e.completed+' finished activities · '+e.patrolRounds+' rounds · '+e.stageChecks+' stage checks';
   xp.querySelector('[data-lf=experience-kit]')!.textContent='Installed guest stops: '+(e.services.length?e.services.join(' · '):'Show only. Add food, seating, toilets or a funfair attraction before showtime for more choices.');
   const v=e.visits;xp.querySelector('[data-lf=experience-visits]')!.textContent='Visits: '+v.show+' show · '+v.food+' food · '+v.rest+' seating · '+v.facilities+' facilities · '+v.ride+' funfair. No career pay.';
  }
  this.renderManager();
  const secs=Math.floor(state.ticks*STEP_SECONDS),crew=state.people.filter(p=>p.kind==='crew').length,guests=state.people.length-crew,moving=state.people.filter(p=>p.path.length>0).length;
  this.element.dataset.ticks=String(state.ticks);this.element.dataset.moving=String(moving);
  this.element.querySelector('[data-lf=stats]')!.textContent=secs>=MAX_TICKS*STEP_SECONDS?'Preview complete · '+crew+' crew / '+guests+' guests':Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0')+' · '+crew+' crew · '+guests+' guests · '+moving+' walking';
  const p=state.people.find(p=>p.id===this.selected);
  this.element.querySelector('[data-lf=task]')!.textContent=p?p.name+' · '+p.task+(p.target?' → '+p.target:'')+' · '+p.visits+' activities completed'+(p.guestExperience?' · Mood '+guestMood(p.guestExperience)+'/100 · Snack need '+p.guestExperience.needs.snack+' · Break need '+p.guestExperience.needs.break+' · Facilities need '+p.guestExperience.needs.comfort+' · Entertainment need '+p.guestExperience.needs.fun:''):'Choose a person';
  for(const button of this.element.querySelectorAll<HTMLButtonElement>('[data-lf-speed]')){button.setAttribute('aria-pressed',String(Number(button.dataset.lfSpeed)===this.speed));button.disabled=state.ticks>=MAX_TICKS;}
 }
 private renderManager(){
  const m=this.state?.manager,section=this.element.querySelector<HTMLElement>('[data-lf=manager]')!;section.hidden=!m;if(!m||!this.state)return;
  const result=managerResult(m),ticks=this.state.ticks;
  section.dataset.completed=String(result.complete);section.dataset.missed=String(result.missed);
  section.querySelector('[data-lf=score]')!.textContent=result.score+'/100';
  section.querySelector('[data-lf=manager-summary]')!.textContent=result.finished?'Shift complete · '+result.complete+'/'+result.total+' resolved · '+result.missed+' missed · Practice only':result.complete+'/'+result.total+' done · '+m.jobs.filter(j=>j.status==='assigned'||j.status==='on-site').length+' crew working · '+result.missed+' missed';
  const call=section.querySelector<HTMLSelectElement>('[data-lf=call]')!,open=m.jobs.filter(j=>j.status==='open'&&j.id!==PLAYED_CALL),signature=open.map(j=>j.id).join('|');
  if(call.dataset.ids!==signature){const previous=call.value;call.replaceChildren(...(open.length?open.map(j=>new Option(j.title,j.id)):[new Option(result.finished?'Shift finished':'No open calls','')]));if(open.some(j=>j.id===previous))call.value=previous;call.dataset.ids=signature;}
  const selected=open.find(j=>j.id===call.value);
  section.querySelector('[data-lf=call-detail]')!.textContent=selected?selected.detail+' · '+Math.ceil((selected.deadline-ticks)*STEP_SECONDS)+'s left':result.finished?'Finish your show when ready.':'Assigned crew are travelling or waiting for another call.';
  (section.querySelector('[data-lf=dispatch]') as HTMLButtonElement).disabled=!selected;
  section.querySelector('[data-lf=manager-msg]')!.textContent=this.managerMessage;
  const log=section.querySelector<HTMLElement>('[data-lf=job-log]')!;
  const summary=m.jobs.map(j=>j.title+' · '+j.status+(j.personId?' · '+this.state!.people.find(p=>p.id===j.personId)?.name:'')).join('|');
  if(log.dataset.last!==summary){log.replaceChildren(...m.jobs.map(j=>{const li=document.createElement('li');li.textContent=j.title+' · '+j.status+(j.personId?' · '+this.state!.people.find(p=>p.id===j.personId)?.name:'');li.dataset.status=j.status;return li;}));log.dataset.last=summary;}
 }
 private updateGates(fraction:number,reduced:boolean){const state=this.state;this.gates(state?.admission?.gates.map(g=>({id:g.id,...entrancePoseAt(g,state.ticks+fraction,reduced)}))??[]);}
 /** What Maya, Lee and Sam have really finished so far; only a fresh one is worth a word. */
 private milestones():CrewMoment<'festival'>[]{
  const s=this.state;if(!s)return [];const done=(id:string)=>!!s.manager?.jobs.some(j=>j.id===id&&j.status==='complete');
  return ([['gates',!!s.admission?.enabled],['stage-done',done('stage')],['site-done',done('site')],['end',s.ticks>=MAX_TICKS]] as const).filter(([,yes])=>yes).map(([m])=>m);
 }
 tick(dt:number,time:number,reduced:boolean,camera?:T.PerspectiveCamera,dots=0){
  if(!this.suspended&&camera)this.scene?.view(camera);
  if(this.suspended||!this.state||!this.scene)return false;
  if(this.speed===0||this.state.ticks>=MAX_TICKS)return !!this.crew?.rest(dt,!!this.audio?.getCrewPlaybackState(),camera,dots);
  this.accumulator+=dt*this.speed;const before=this.milestones();
  while(this.accumulator>=STEP_SECONDS){stepLiving(this.state);this.accumulator-=STEP_SECONDS;}
  for(const m of this.milestones())if(!before.includes(m))this.chat(m);
  this.scene.update(this.state.ticks*STEP_SECONDS+this.accumulator,reduced,this.accumulator/STEP_SECONDS,dt,this.speed);this.crew?.update(dt,camera,dots);this.updateGates(this.accumulator/STEP_SECONDS,reduced);this.scenic(false);
  if(time-this.lastTick>.4){this.render();this.lastTick=time;this.save();}
  return true;
 }
 /** Chest height of somebody still on site, for a camera walking along with them. */
 whereIs(id:string):T.Vector3|undefined{const p=this.state?.people.find(p=>p.id===id);return p&&!p.departed&&!p.withdrawn?new T.Vector3(p.x,.88,p.z):undefined;}
 save(){if(!this.state)return;try{const data:LivingSave={version:this.state.manager?2:1,signature:this.state.signature,ticks:this.state.ticks,speed:this.speed,...(this.state.admission?{admission:true as const}:{}),...(this.state.experience?{experience:true as const}:{}),...(this.state.manager?{commands:this.state.manager.commands}:{})};localStorage.setItem(this.storageKey,JSON.stringify({...data,monitoringAcknowledged:this.monitoringAcknowledged}));}catch{/* storage failure never alters the event */}}
 clear(){this.crew?.dispose();this.crew=undefined;this.scene?.dispose();this.scene=undefined;this.state=undefined;this.updateGates(0,true);delete this.element.dataset.ticks;delete this.element.dataset.moving;this.scenic(true);}
 dispose(){this.save();this.clear();}
}

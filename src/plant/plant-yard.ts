import {earnedTicket,readCareerAwards,ticketAward} from '../game/career-rewards';
import {TICKETS,STAGES,ticketDef,courseFor,stageAllowed,readPlantProgress,savePlantProgress,recordPlantProgress,begin,step,type Action,type Course,type Run,type TicketId,type Stage} from './training';
import {PlantYardScene} from './yard-scene';
import {KIT_COMPONENT_THUMBNAILS} from '../truss/kit-bench';
import {TOURING_THUMBNAILS} from '../touring/touring-kit';
import {isDriven} from './ticket-plan';
import type {TicketRun} from './ticket-run';
import {JobSound} from '../game/job-sound';
import type {AudioEngine} from '../game/audio';
import './plant-yard.css';
const names={practice:'Training',assessment:'Practical assessment',contract:'Advanced shift'};
const direction=['North','East','South','West'];
const coord=(p:{x:number;z:number})=>p.x+4+1+String.fromCharCode(65+p.z+4);
const button=(act:Action,label:string,cls='')=>'<button type="button" data-plant-action="'+act+'" class="'+cls+'">'+label+'</button>';
export class PlantYard{
 readonly root:HTMLElement;
 private progress=readPlantProgress();private course?:Course;private run?:Run;private scene?:PlantYardScene;private lifetime=new AbortController();private saved=true;private reward=0;
 /** Forklift and scissor lift are driven: the run has the whole screen while it is on. */
 private driven?:TicketRun;private turn=0;
 private readonly sound:JobSound;
 constructor(container:HTMLElement,private opts:{audio:AudioEngine;onExit:()=>void;reducedMotion:boolean;onPractice?:(id:'forklift'|'telehandler')=>void;initialCourse?:{id:TicketId;stage:Stage}}){
  this.sound=new JobSound(opts.audio);this.root=document.createElement('section');this.root.className='plant-yard';this.root.tabIndex=-1;
  container.append(this.root);this.hub();
  this.root.addEventListener('click',this.click,{signal:this.lifetime.signal});
  window.addEventListener('keydown',this.key,{signal:this.lifetime.signal,capture:true});const initial=opts.initialCourse;if(initial&&TICKETS.some(t=>t.id===initial.id)&&STAGES.includes(initial.stage)&&stageAllowed(this.progress,initial.id,initial.stage))this.launch(initial.id,initial.stage);
 }
 /** One marked step at a time, so each sound lasts as long as the step is seen. */
 private hear(from:Run,to:Run){
  const id=this.course!.id,a=from.pose,b=to.pose,electric=id==='scissor',still=this.opts.reducedMotion,run=(sound:string,rate=1)=>{if(!still)this.sound.run(sound,.32,{volume:.6,rate,fadeIn:.04});};
  if(to.index>from.index&&to.index===this.course!.goals.length){this.sound.hush();if(id!=='height'&&!electric)this.sound.hit('machine.engine_stop',.7);return;}
  if(id!=='height')this.sound.loop('idle',electric?'machine.electric_drive':'machine.diesel_idle',true,{volume:electric?.08:.4,rate:electric?.72:.95,fadeIn:.3});
  if((a.x!==b.x||a.z!==b.z)&&id!=='height'){run(electric?'machine.electric_drive':'machine.diesel_pull',.95);if(b.z>a.z&&!electric)this.sound.hit('machine.reverse_beep',.6,{dedupeMs:700});}
  if(a.height!==b.height){if(id!=='height')run(id==='crane'?'machine.winch':'machine.mast_up',b.height>a.height?1:.8);if(b.height===0)this.sound.after(still?0:.3,()=>this.sound.hit('machine.lift_stop',.5));}
  if(a.reach!==b.reach)run('machine.boom_extend',b.reach>a.reach?1:.84);
  if(a.heading!==b.heading&&id!=='height')run(id==='crane'?'machine.crane_slew':'machine.diesel_pull',.85);
  if(to.index>from.index){const kind=this.course!.goals[from.index]?.kind;if(kind==='pickup')this.sound.hit('machine.forks_in',.7);else if(kind==='drop')this.sound.land('pallet',.7);}
 }
 private stopDriving(){this.turn++;this.driven?.destroy();this.driven=undefined;}
 private hub(){
  this.sound.hush();this.stopDriving();
  this.scene?.destroy();this.scene=undefined;this.course=undefined;this.run=undefined;this.root.dataset.mode='hub';
  const count=TICKETS.filter(t=>this.progress[t.id]?.assessment).length;
  this.root.innerHTML='<header class="plant-header"><div><span>LOAD OUT / CREW CAREER</span><h2>Plant training yard</h2></div><button data-plant-ui="exit" type="button">Back to Home</button></header><div class="plant-hub"><div class="plant-intro"><p><strong>'+count+' / 6 tickets earned</strong><br>Learn the controls, pass an assessment, then unlock the advanced job. Practice is always replayable.</p><p class="plant-warning">These are not real qualifications and do not teach real machinery or working at height.</p></div><div class="plant-ticket-grid">'+TICKETS.map(t=>{
   const img=t.image?(KIT_COMPONENT_THUMBNAILS[t.image]??TOURING_THUMBNAILS[t.image]):undefined;
   const done=Boolean(this.progress[t.id]?.assessment);
   return '<article class="plant-ticket" data-plant-ticket="'+t.id+'"><div class="plant-name">'+(img?'<img src="'+img+'" alt="" width="88" height="66" decoding="async">':'<span class="plant-icon" aria-hidden="true">'+(t.id==='forklift'?'▣':'↗')+'</span>')+'<div><span class="plant-eyebrow">'+(done?'✓ TICKET EARNED':t.pre&&!this.progress[t.pre]?.assessment?'LOCKED · HEIGHT TICKET':'TICKET')+'</span><h3>'+t.name+'</h3></div></div><p>'+t.summary+'</p><div class="plant-course-buttons">'+STAGES.map(s=>'<button type="button" data-plant-stage="'+s+'" data-ticket="'+t.id+'" '+(stageAllowed(this.progress,t.id,s)?'':'disabled')+'>'+(this.progress[t.id]?.[s]?'✓ ':'')+names[s]+'</button>').join('')+'</div>'+((t.id==='forklift'||t.id==='telehandler')?'<button class="plant-practice-link" data-plant-practice="'+t.id+'" type="button">Open full '+t.name.toLowerCase()+' driving jobs →</button>':'')+'</article>';
  }).join('')+'</div></div>';
  this.root.focus({preventScroll:true});
 }
 private launch(id:TicketId,stage:Stage){
  if(!TICKETS.some(t=>t.id===id)||!STAGES.includes(stage)||!stageAllowed(this.progress,id,stage))return;
  this.reward=0;this.saved=true;
  this.sound.hush();this.stopDriving();this.scene?.destroy();this.scene=undefined;this.course=courseFor(id,stage);this.run=begin(this.course);this.root.dataset.mode='course';
  if(isDriven(id)){void this.drive(id,this.course);return;}
  const t=ticketDef(id);
  this.root.innerHTML='<header class="plant-header"><div><span>TRAINING YARD / '+names[stage].toUpperCase()+'</span><h2>'+this.course.title+'</h2></div><button data-plant-ui="hub" type="button">Courses</button></header><div class="plant-course"><div class="plant-field"><span class="plant-field-label">NATIVE 3D YARD · <b data-plant-view>Isometric</b></span><span class="plant-target-badge" data-plant-target-badge data-status="target">TARGET</span><button type="button" data-plant-ui="camera">Change view</button><p class="plant-loading" data-plant-loading role="status">Loading native site and machine…</p></div><aside class="plant-desk"><div class="plant-objective"><span data-plant-phase></span><strong data-plant-goal></strong><p data-plant-message role="status" aria-live="polite"></p><p data-plant-reward class="plant-reward" hidden></p><button type="button" data-plant-ui="next" hidden>Next course →</button></div><div class="plant-readouts" aria-label="Current and target positions"><div>BASE <b data-plant-pos></b><b data-plant-target></b></div><div>'+(id==='height'?'LEVEL':'TOOL LEVEL')+' <b data-plant-height></b><b data-plant-th></b></div><div>REACH / TURN <b data-plant-reach></b><b data-plant-tr></b></div></div><div class="plant-controls" aria-label="Controls">'+(t.drive?'<section class="plant-drive-pad" aria-label="Move base one step"><small>MOVE BASE · ONE STEP</small>'+button('forward','▲')+button('left','◀')+'<span class="plant-drive-center">BASE</span>'+button('right','▶')+button('back','▼')+'</section>':'')+'<section class="plant-tool-pad" aria-label="Separate tool control"><small>'+(id==='height'?'LEVEL':'TOOL / PLATFORM')+'</small>'+(t.lift?button('raise',id==='height'?'▲ Level up':'▲ Raise')+button('lower',id==='height'?'▼ Level down':'▼ Lower'):'')+(t.reach?button('retract','− Reach')+button('extend','+ Reach')+button('turn-left','↶ Turn')+button('turn-right','Turn ↷'):'')+'</section>'+'</div><div class="plant-actions">'+button('check','Inspect station')+button('clear','Request green signal')+button('confirm','Confirm target','plant-confirm')+'</div><div class="plant-footer"><span data-plant-mistakes></span><button type="button" data-plant-ui="restart">Restart</button></div><details><summary>Briefing</summary><p>'+this.course.brief+'</p><small>Arrow keys move; R/F change height; E/Q reach; Z/X turn. </small></details><p class="plant-warning">Not a real operator qualification.</p></aside></div>';
  try{this.scene=new PlantYardScene(this.root.querySelector<HTMLElement>('.plant-field')!,this.opts.reducedMotion||window.matchMedia('(prefers-reduced-motion: reduce)').matches,(ok)=>{if(!ok)this.root.dataset.mode='error';this.update();});this.scene.setCourse(this.course);}catch(err){this.root.querySelector<HTMLElement>('.plant-field')!.innerHTML='<p class="plant-render-error">The 3D training yard could not start. Return to courses and try again.</p>';this.root.dataset.mode='error';console.warn('Plant yard render unavailable',err);}
  this.update();
  this.root.focus({preventScroll:true});
 }
 /** The same course, limit and save as ever, passed by driving it. */
 private async drive(id:TicketId,course:Course){
  const turn=this.turn;Object.assign(this.root.dataset,{index:'0',mistakes:'0',reward:'0'});delete this.root.dataset.result;delete this.root.dataset.pose;delete this.root.dataset.checked;
  this.root.innerHTML='<div class="tr-loading"><p role="status">Getting the '+ticketDef(id).name.toLowerCase()+' ready…</p><button data-plant-ui="hub" type="button">Courses</button></div>';this.root.focus({preventScroll:true});
  const host={audio:this.opts.audio,course,reduced:this.opts.reducedMotion,record:(mistakes:number)=>this.record(mistakes),next:(s:Stage)=>this.launch(id,s),leave:()=>this.hub()};
  try{
   const run=id==='forklift'?await (await import('./forklift-ticket')).ForkliftTicket.create(this.root,host):id==='telehandler'?await (await import('./tele-ticket')).TeleTicket.create(this.root,host):id==='cherry'?await (await import('./cherry-ticket')).CherryTicket.create(this.root,host):id==='height'?await (await import('./height-ticket')).HeightTicket.create(this.root,host):id==='crane'?await (await import('./crane-ticket')).CraneTicket.create(this.root,host):await (await import('./scissor-ticket')).ScissorTicket.create(this.root,host);
   if(turn!==this.turn||this.lifetime.signal.aborted){run.destroy();return;}this.driven=run;this.root.querySelector('.tr-loading')?.remove();
  }catch(err){if(turn!==this.turn)return;console.error('Driven ticket could not open',err);this.root.dataset.mode='error';this.root.querySelectorAll('.ticket-run').forEach(e=>e.remove());this.root.querySelector('[role=status]')!.textContent='The training yard could not load. Go back to courses and try again.';}
 }
 private record(mistakes:number){
  const c=this.course!;this.run={...this.run!,index:c.goals.length,mistakes};this.keep();Object.assign(this.root.dataset,{index:String(this.run.index),mistakes:String(mistakes),result:mistakes<=c.limit?'pass':'retry',reward:String(this.reward)});
  const next=STAGES[STAGES.indexOf(c.stage)+1];return {saved:this.saved,reward:this.reward,next:next&&this.saved&&stageAllowed(this.progress,c.id,next)?next:null};
 }
 private keep(){
  this.reward=0;this.saved=true;const next=recordPlantProgress(this.progress,this.course!,this.run!);
  if(next!==this.progress){const already=earnedTicket(readCareerAwards(),this.course!.id,this.course!.stage);this.progress=next;this.saved=savePlantProgress(next);this.reward=this.saved&&!already&&earnedTicket(readCareerAwards(),this.course!.id,this.course!.stage)?ticketAward(this.course!.stage):0;}
 }
 private field(sel:string){return this.root.querySelector<HTMLElement>(sel)!;}
 private update(){
  const c=this.course!,r=this.run!,g=c.goals[r.index],p=r.pose,t=ticketDef(c.id),complete=!g;
  this.root.dataset.index=String(r.index);this.root.dataset.pose=[p.x,p.z,p.height,p.reach,p.heading].join(',');this.root.dataset.checked=String(r.checked);this.root.dataset.mistakes=String(r.mistakes);
  this.field('[data-plant-phase]').textContent=complete?'COURSE COMPLETE':r.index+1+' / '+c.goals.length;
  this.field('[data-plant-goal]').textContent=complete?(r.mistakes<=c.limit?'✓ '+(c.stage==='assessment'?'Ticket earned':c.stage==='contract'?'Advanced shift completed':'Assessment unlocked'):'Try again to pass the assessment'):g.label;
  this.field('[data-plant-message]').textContent=r.message+(complete&&!this.saved?' Progress could not be saved on this device.':'');
  this.field('[data-plant-pos]').textContent='Current '+coord(p);this.field('[data-plant-target]').textContent=g?'Target '+coord(g.pose):'—';
  this.field('[data-plant-height]').textContent=t.lift?'Current '+p.height:'Not used';this.field('[data-plant-th]').textContent=g&&t.lift?'Target '+g.pose.height:'—';
  this.field('[data-plant-reach]').textContent=t.reach?p.reach+' · '+direction[p.heading]:'Not used';this.field('[data-plant-tr]').textContent=g&&t.reach?'Target '+g.pose.reach+(g.pose.reach?' · '+direction[g.pose.heading]:''):'—';
  this.field('[data-plant-mistakes]').textContent='Errors '+r.mistakes+(Number.isFinite(c.limit)?' / '+c.limit:' · practice');
  const controls=this.root.querySelectorAll<HTMLButtonElement>('[data-plant-action]');for(const b of controls){
   const readable:Partial<Record<Action,string>>={forward:'Move base forward one step',back:'Move base back one step',left:'Move base left one step',right:'Move base right one step'};const label=readable[b.dataset.plantAction as Action];if(label)b.setAttribute('aria-label',label);
   const action=b.dataset.plantAction;
   b.disabled=complete||!this.scene?.artReady||this.root.dataset.mode==='error'||(action==='check'?r.checked:action==='clear'?(!r.checked||!g?.signal||r.signal):!r.checked);
  }
  const award=this.field('[data-plant-reward]'),next=this.field('[data-plant-ui=next]');award.hidden=!complete;this.root.dataset.reward=String(this.reward);award.textContent=this.reward?'+'+this.reward+' hire credits · First clear':c.stage==='practice'?'Practice · No hire credits':this.saved?'No additional hire credits':'Progress not saved';const nextStage=STAGES[STAGES.indexOf(c.stage)+1];next.hidden=!complete||r.mistakes>c.limit||!this.saved||!nextStage||!stageAllowed(this.progress,c.id,nextStage);
  if(complete)this.root.dataset.result=r.mistakes<=c.limit?'pass':'retry';
  else delete this.root.dataset.result;
  this.scene?.update(r);
 }
 private doAction(action:Action){
  if(!this.course||!this.run||this.root.dataset.mode!=='course'||!this.scene?.artReady)return;
  const previous=this.run;this.run=step(this.course,previous,action);this.hear(previous,this.run);
  if(previous.index<this.course.goals.length&&this.run.index===this.course.goals.length){
   this.keep();
  }
  this.update();
 }
 private click=(e:MouseEvent)=>{
  const hit=(e.target as Element).closest<HTMLButtonElement>('button');if(!hit||hit.disabled)return;
  if(hit.dataset.plantPractice){this.opts.onPractice?.(hit.dataset.plantPractice as 'forklift'|'telehandler');return;}
  if(hit.dataset.plantStage){this.launch(hit.dataset.ticket as TicketId,hit.dataset.plantStage as Stage);return;}
  if(hit.dataset.plantUi==='exit'){this.opts.onExit();return;}
  if(hit.dataset.plantUi==='hub'){this.hub();return;}
  if(hit.dataset.plantUi==='next'&&this.course){const next=STAGES[STAGES.indexOf(this.course.stage)+1];if(next)this.launch(this.course.id,next);return;}
  if(hit.dataset.plantUi==='restart'&&this.course){this.launch(this.course.id,this.course.stage);return;}
  if(hit.dataset.plantUi==='camera'){if(this.scene)this.field('[data-plant-view]').textContent=this.scene.toggleView();return;}
  if(hit.dataset.plantAction)this.doAction(hit.dataset.plantAction as Action);
 };
 private key=(e:KeyboardEvent)=>{
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(this.course)this.hub();else this.opts.onExit();return;}
  const map:Record<string,Action>={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'forward',ArrowDown:'back',KeyR:'raise',KeyF:'lower',KeyE:'extend',KeyQ:'retract',KeyZ:'turn-left',KeyX:'turn-right'};
  if(this.course&&!this.driven&&!isDriven(this.course.id)&&map[e.code]){e.preventDefault();e.stopImmediatePropagation();const action=map[e.code];const b=this.root.querySelector<HTMLButtonElement>('[data-plant-action="'+action+'"]');if(b&&!b.disabled)this.doAction(action);}
 };
 destroy(){this.stopDriving();this.sound.dispose();this.lifetime.abort();this.scene?.destroy();this.root.remove();}
}

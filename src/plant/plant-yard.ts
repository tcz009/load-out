import {earnedTicket,readCareerAwards,ticketAward} from '../game/career-rewards';
import {TICKETS,STAGES,ticketDef,courseFor,stageAllowed,readPlantProgress,savePlantProgress,recordPlantProgress,type Course,type TicketId,type Stage} from './training';
import {KIT_COMPONENT_THUMBNAILS} from '../truss/kit-bench';
import {TOURING_THUMBNAILS} from '../touring/touring-kit';
import type {TicketRun} from './ticket-run';
import type {AudioEngine} from '../game/audio';
import './plant-yard.css';
const names={practice:'Training',assessment:'Practical assessment',contract:'Advanced shift'};
/** The six tickets on one board. Each one is driven, and has the whole screen while it is on. */
export class PlantYard{
 readonly root:HTMLElement;
 private progress=readPlantProgress();private course?:Course;private lifetime=new AbortController();private saved=true;private reward=0;
 private driven?:TicketRun;private turn=0;
 constructor(container:HTMLElement,private opts:{audio:AudioEngine;onExit:()=>void;reducedMotion:boolean;onPractice?:(id:'forklift'|'telehandler')=>void;initialCourse?:{id:TicketId;stage:Stage}}){
  this.root=document.createElement('section');this.root.className='plant-yard';this.root.tabIndex=-1;
  container.append(this.root);this.hub();
  this.root.addEventListener('click',this.click,{signal:this.lifetime.signal});
  window.addEventListener('keydown',this.key,{signal:this.lifetime.signal,capture:true});const initial=opts.initialCourse;if(initial&&TICKETS.some(t=>t.id===initial.id)&&STAGES.includes(initial.stage)&&stageAllowed(this.progress,initial.id,initial.stage))this.launch(initial.id,initial.stage);
 }
 private stopDriving(){this.turn++;this.driven?.destroy();this.driven=undefined;}
 private hub(){
  this.stopDriving();this.course=undefined;this.root.dataset.mode='hub';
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
  this.reward=0;this.saved=true;this.stopDriving();this.course=courseFor(id,stage);this.root.dataset.mode='course';void this.drive(id,this.course);
 }
 /** The same course, limit and save as ever, passed by driving it. */
 private async drive(id:TicketId,course:Course){
  const turn=this.turn;Object.assign(this.root.dataset,{index:'0',mistakes:'0',reward:'0'});delete this.root.dataset.result;
  this.root.innerHTML='<div class="tr-loading"><p role="status">Getting the '+ticketDef(id).name.toLowerCase()+' ready…</p><button data-plant-ui="hub" type="button">Courses</button></div>';this.root.focus({preventScroll:true});
  const host={audio:this.opts.audio,course,reduced:this.opts.reducedMotion,record:(mistakes:number)=>this.record(mistakes),next:(s:Stage)=>this.launch(id,s),leave:()=>this.hub()};
  try{
   const run=id==='forklift'?await (await import('./forklift-ticket')).ForkliftTicket.create(this.root,host):id==='telehandler'?await (await import('./tele-ticket')).TeleTicket.create(this.root,host):id==='cherry'?await (await import('./cherry-ticket')).CherryTicket.create(this.root,host):id==='height'?await (await import('./height-ticket')).HeightTicket.create(this.root,host):id==='crane'?await (await import('./crane-ticket')).CraneTicket.create(this.root,host):await (await import('./scissor-ticket')).ScissorTicket.create(this.root,host);
   if(turn!==this.turn||this.lifetime.signal.aborted){run.destroy();return;}this.driven=run;this.root.querySelector('.tr-loading')?.remove();
  }catch(err){if(turn!==this.turn)return;console.error('Driven ticket could not open',err);this.root.dataset.mode='error';this.root.querySelectorAll('.ticket-run').forEach(e=>e.remove());this.root.querySelector('[role=status]')!.textContent='The training yard could not load. Go back to courses and try again.';}
 }
 private record(mistakes:number){
  const c=this.course!;this.keep(mistakes);Object.assign(this.root.dataset,{index:'1',mistakes:String(mistakes),result:mistakes<=c.limit?'pass':'retry',reward:String(this.reward)});
  const next=STAGES[STAGES.indexOf(c.stage)+1];return {saved:this.saved,reward:this.reward,next:next&&this.saved&&stageAllowed(this.progress,c.id,next)?next:null};
 }
 private keep(mistakes:number){
  this.reward=0;this.saved=true;const next=recordPlantProgress(this.progress,this.course!,{done:true,mistakes});
  if(next!==this.progress){const already=earnedTicket(readCareerAwards(),this.course!.id,this.course!.stage);this.progress=next;this.saved=savePlantProgress(next);this.reward=this.saved&&!already&&earnedTicket(readCareerAwards(),this.course!.id,this.course!.stage)?ticketAward(this.course!.stage):0;}
 }
 private click=(e:MouseEvent)=>{
  const hit=(e.target as Element).closest<HTMLButtonElement>('button');if(!hit||hit.disabled)return;
  if(hit.dataset.plantPractice){this.opts.onPractice?.(hit.dataset.plantPractice as 'forklift'|'telehandler');return;}
  if(hit.dataset.plantStage){this.launch(hit.dataset.ticket as TicketId,hit.dataset.plantStage as Stage);return;}
  if(hit.dataset.plantUi==='exit'){this.opts.onExit();return;}
  if(hit.dataset.plantUi==='hub'){this.hub();return;}
 };
 private key=(e:KeyboardEvent)=>{
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(this.course)this.hub();else this.opts.onExit();return;}
 };
 destroy(){this.stopDriving();this.lifetime.abort();this.root.remove();}
}

import {TICKETS,STAGES,ticketDef,courseFor,stageAllowed,readPlantProgress,savePlantProgress,recordPlantProgress,begin,step,type Action,type Course,type Run,type TicketId,type Stage} from './training';
import {PlantYardScene} from './yard-scene';
import {KIT_COMPONENT_THUMBNAILS} from '../truss/kit-bench';
import {TOURING_THUMBNAILS} from '../touring/touring-kit';
import './plant-yard.css';
const names={practice:'Training',assessment:'Practical assessment',contract:'Advanced shift'};
const direction=['North','East','South','West'];
const coord=(p:{x:number;z:number})=>p.x+4+1+String.fromCharCode(65+p.z+4);
const button=(act:Action,label:string,cls='')=>'<button type="button" data-plant-action="'+act+'" class="'+cls+'">'+label+'</button>';
export class PlantYard{
 readonly root:HTMLElement;
 private progress=readPlantProgress();private course?:Course;private run?:Run;private scene?:PlantYardScene;private lifetime=new AbortController();private saved=true;
 constructor(container:HTMLElement,private opts:{onExit:()=>void;reducedMotion:boolean;onPractice?:(id:'forklift'|'telehandler')=>void}){
  this.root=document.createElement('section');this.root.className='plant-yard';this.root.tabIndex=-1;
  container.append(this.root);this.hub();
  this.root.addEventListener('click',this.click,{signal:this.lifetime.signal});
  window.addEventListener('keydown',this.key,{signal:this.lifetime.signal,capture:true});
 }
 private hub(){
  this.scene?.destroy();this.scene=undefined;this.course=undefined;this.run=undefined;this.root.dataset.mode='hub';
  const count=TICKETS.filter(t=>this.progress[t.id]?.assessment).length;
  this.root.innerHTML='<header class="plant-header"><div><span>LOAD OUT / CREW CAREER</span><h2>Plant training yard</h2></div><button data-plant-ui="exit" type="button">Back to Home</button></header><div class="plant-hub"><div class="plant-intro"><p><strong>'+count+' / 6 game tickets earned</strong><br>Learn the game controls, pass an assessment, then unlock the advanced job. Practice is always replayable.</p><p class="plant-warning">Fictional game qualifications only. These do not certify or teach real machinery operation or working at height.</p></div><div class="plant-ticket-grid">'+TICKETS.map(t=>{
   const img=t.image?(KIT_COMPONENT_THUMBNAILS[t.image]??TOURING_THUMBNAILS[t.image]):undefined;
   const done=Boolean(this.progress[t.id]?.assessment);
   return '<article class="plant-ticket" data-plant-ticket="'+t.id+'"><div class="plant-name">'+(img?'<img src="'+img+'" alt="" width="88" height="66" decoding="async">':'<span class="plant-icon" aria-hidden="true">'+(t.id==='forklift'?'▣':'↗')+'</span>')+'<div><span class="plant-eyebrow">'+(done?'✓ GAME TICKET EARNED':t.pre&&!this.progress[t.pre]?.assessment?'LOCKED · HEIGHT TICKET':'GAME TICKET')+'</span><h3>'+t.name+'</h3></div></div><p>'+t.summary+'</p><div class="plant-course-buttons">'+STAGES.map(s=>'<button type="button" data-plant-stage="'+s+'" data-ticket="'+t.id+'" '+(stageAllowed(this.progress,t.id,s)?'':'disabled')+'>'+(this.progress[t.id]?.[s]?'✓ ':'')+names[s]+'</button>').join('')+'</div>'+((t.id==='forklift'||t.id==='telehandler')?'<button class="plant-practice-link" data-plant-practice="'+t.id+'" type="button">Open full '+t.name.toLowerCase()+' driving jobs →</button>':'')+'</article>';
  }).join('')+'</div></div>';
  this.root.focus({preventScroll:true});
 }
 private launch(id:TicketId,stage:Stage){
  if(!stageAllowed(this.progress,id,stage))return;
  this.scene?.destroy();this.course=courseFor(id,stage);this.run=begin(this.course);this.root.dataset.mode='course';
  const t=ticketDef(id);
  this.root.innerHTML='<header class="plant-header"><div><span>TRAINING YARD / '+names[stage].toUpperCase()+'</span><h2>'+this.course.title+'</h2></div><button data-plant-ui="hub" type="button">Courses</button></header><div class="plant-course"><div class="plant-field"><span class="plant-field-label">GAME DIAGRAM · <b data-plant-view>Isometric</b></span><button type="button" data-plant-ui="camera">Change view</button></div><aside class="plant-desk"><div class="plant-objective"><span data-plant-phase></span><strong data-plant-goal></strong><p data-plant-message role="status" aria-live="polite"></p></div><div class="plant-readouts" aria-label="Current and target positions"><div>BASE <b data-plant-pos></b><b data-plant-target></b></div><div>'+(id==='height'?'GAME LEVEL':'TOOL LEVEL')+' <b data-plant-height></b><b data-plant-th></b></div><div>REACH / TURN <b data-plant-reach></b><b data-plant-tr></b></div></div><div class="plant-controls" aria-label="Game controls">'+(t.drive?button('left','← Left')+button('forward','↑ Forward')+button('right','Right →')+button('back','↓ Back'):'')+(t.lift?button('raise',id==='height'?'↑ Level up':'↑ Raise')+button('lower',id==='height'?'↓ Level down':'↓ Lower'):'')+(t.reach?button('retract','− Reach')+button('extend','+ Reach')+button('turn-left','↶ Turn')+button('turn-right','Turn ↷'):'')+'</div><div class="plant-actions">'+button('check','Inspect station')+button('clear','Request green signal')+button('confirm','Confirm target','plant-confirm')+'</div><div class="plant-footer"><span data-plant-mistakes></span><button type="button" data-plant-ui="restart">Restart</button></div><details><summary>Game briefing</summary><p>'+this.course.brief+'</p><small>Arrow keys move; R/F change height; E/Q reach; Z/X turn. Game units, not real measurements.</small></details><p class="plant-warning">Game-only assessment. No real operator qualification.</p></aside></div>';
  try{this.scene=new PlantYardScene(this.root.querySelector<HTMLElement>('.plant-field')!,this.opts.reducedMotion||window.matchMedia('(prefers-reduced-motion: reduce)').matches);this.scene.setCourse(this.course);}catch(err){this.root.querySelector<HTMLElement>('.plant-field')!.innerHTML='<p class="plant-render-error">The 3D training yard could not start. Return to courses and try again.</p>';this.root.dataset.mode='error';console.warn('Plant yard render unavailable',err);}
  this.update();
  this.root.focus({preventScroll:true});
 }
 private field(sel:string){return this.root.querySelector<HTMLElement>(sel)!;}
 private update(){
  const c=this.course!,r=this.run!,g=c.goals[r.index],p=r.pose,t=ticketDef(c.id),complete=!g;
  this.root.dataset.index=String(r.index);this.root.dataset.pose=[p.x,p.z,p.height,p.reach,p.heading].join(',');this.root.dataset.checked=String(r.checked);this.root.dataset.mistakes=String(r.mistakes);
  this.field('[data-plant-phase]').textContent=complete?'COURSE COMPLETE':r.index+1+' / '+c.goals.length;
  this.field('[data-plant-goal]').textContent=complete?(r.mistakes<=c.limit?'✓ '+(c.stage==='assessment'?'Game ticket earned':c.stage==='contract'?'Advanced shift completed':'Assessment unlocked'):'Try again to pass the assessment'):g.label;
  this.field('[data-plant-message]').textContent=r.message+(complete&&!this.saved?' Progress could not be saved on this device.':'');
  this.field('[data-plant-pos]').textContent='Current '+coord(p);this.field('[data-plant-target]').textContent=g?'Target '+coord(g.pose):'—';
  this.field('[data-plant-height]').textContent=t.lift?'Current '+p.height:'Not used';this.field('[data-plant-th]').textContent=g&&t.lift?'Target '+g.pose.height:'—';
  this.field('[data-plant-reach]').textContent=t.reach?p.reach+' · '+direction[p.heading]:'Not used';this.field('[data-plant-tr]').textContent=g&&t.reach?'Target '+g.pose.reach+(g.pose.reach?' · '+direction[g.pose.heading]:''):'—';
  this.field('[data-plant-mistakes]').textContent='Errors '+r.mistakes+(Number.isFinite(c.limit)?' / '+c.limit:' · practice');
  const controls=this.root.querySelectorAll<HTMLButtonElement>('[data-plant-action]');for(const b of controls){
   const action=b.dataset.plantAction;
   b.disabled=complete||this.root.dataset.mode==='error'||(action==='check'?r.checked:action==='clear'?(!r.checked||!g?.signal||r.signal):!r.checked);
  }
  if(complete)this.root.dataset.result=r.mistakes<=c.limit?'pass':'retry';
  else delete this.root.dataset.result;
  this.scene?.update(r);
 }
 private doAction(action:Action){
  if(!this.course||!this.run||this.root.dataset.mode!=='course')return;
  const previous=this.run;this.run=step(this.course,previous,action);
  if(previous.index<this.course.goals.length&&this.run.index===this.course.goals.length){
   const next=recordPlantProgress(this.progress,this.course,this.run);
   if(next!==this.progress){this.progress=next;this.saved=savePlantProgress(next);}
  }
  this.update();
 }
 private click=(e:MouseEvent)=>{
  const hit=(e.target as Element).closest<HTMLButtonElement>('button');if(!hit||hit.disabled)return;
  if(hit.dataset.plantPractice){this.opts.onPractice?.(hit.dataset.plantPractice as 'forklift'|'telehandler');return;}
  if(hit.dataset.plantStage){this.launch(hit.dataset.ticket as TicketId,hit.dataset.plantStage as Stage);return;}
  if(hit.dataset.plantUi==='exit'){this.opts.onExit();return;}
  if(hit.dataset.plantUi==='hub'){this.hub();return;}
  if(hit.dataset.plantUi==='restart'&&this.course){this.launch(this.course.id,this.course.stage);return;}
  if(hit.dataset.plantUi==='camera'){if(this.scene)this.field('[data-plant-view]').textContent=this.scene.toggleView();return;}
  if(hit.dataset.plantAction)this.doAction(hit.dataset.plantAction as Action);
 };
 private key=(e:KeyboardEvent)=>{
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(this.course)this.hub();else this.opts.onExit();return;}
  const map:Record<string,Action>={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'forward',ArrowDown:'back',KeyR:'raise',KeyF:'lower',KeyE:'extend',KeyQ:'retract',KeyZ:'turn-left',KeyX:'turn-right'};
  if(this.course&&map[e.code]){e.preventDefault();e.stopImmediatePropagation();const action=map[e.code];const b=this.root.querySelector<HTMLButtonElement>('[data-plant-action="'+action+'"]');if(b&&!b.disabled)this.doAction(action);}
 };
 destroy(){this.lifetime.abort();this.scene?.destroy();this.root.remove();}
}

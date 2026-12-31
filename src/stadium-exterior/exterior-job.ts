import {CrewTurn} from '../plant/crew-turn';
import {StationCrew,crewStep,stationMove} from './station-crew';
import type {AudioEngine} from '../game/audio';
import {JobSound} from '../game/job-sound';
import {ExteriorScene,preloadExterior} from './exterior-scene';
import {BATCHES,TOTAL,crossingFor,SEGMENTS,IN_SEGMENTS,CHANGES,OUT_SEGMENTS,initialExterior,writeExterior,readExteriorRecord,recordExterior,exteriorStep,panelsInstalled,panelsAvailable,scoreExterior,type ExteriorState,type Batch,type Action,type Turn} from './exterior-plan';
import './exterior.css';
import '../barrier/pit-team-shift.css';
import {DRIVE_PAD,DriveControls,driveGauge} from '../plant/drive-controls';
import type {ForkInput} from '../plant/forklift-motion';
import {StationDrive,bayFor,approachFor,type StationSave} from './station-drive';
import {RecoveryDrive,parkStation,readStation,saveStation,type RecoverySave} from './station-recovery';
import {setHtml,setList,setText} from '../ui/steady-text';
const DRIVE_KEY='loadout.stadium-first-delivery.v1';
function readDrive():StationSave|null{try{return JSON.parse(localStorage.getItem(DRIVE_KEY)??'null');}catch{return null;}}
const VIEW='<button type="button" data-pt="view">View: Yard / chase</button>',PAD=DRIVE_PAD.replace('<button type="button" data-pt="assist" aria-pressed="false">Assist<kbd>B</kbd></button>','');
const descriptions:Record<ExteriorState['phase'],string>={
 delivery:'Match the next yard tag. Fork it onto the flatbed, send it to the arena, then unload it to the crew bay.',
 'arrival-build':'Read the numbered drawing. Match each segment’s count and arrow; all delivered panels must be used.',
 arrival:'Arrival sequence is running. The moving colours are people on their way to the show.',
 change:'Client drawing change: return Blue 02 and Amber 02 to stock, then fit Blue 05 and Amber 05 from that stock.',
 egress:'The end-of-show visual is running in reverse. Confirm the show has finished before clearing the drawing.',
 clear:'Collect each installed segment in batches. Every panel goes back to the transport stock.',
 return:'Match the stillage tags, fork the four-panel batches back onto the flatbed and return to the yard.',
 complete:'All ten runs, both drawings and all forty panels accounted for.',
};
const phases=['delivery','arrival-build','arrival','change','egress','clear','return','complete'];
export class ExteriorJob{
 private readonly buttons=new CrewTurn();private readonly crew=new StationCrew();private rest=0;private ledgerFrame=0;private ledgerAt=0;
 readonly root:HTMLElement;
 private s:ExteriorState;
 private recovery:RecoverySave|null;
 private record=readExteriorRecord();private scene:ExteriorScene|null=null;
 private abort=new AbortController();private driveAbort:AbortController|null=null;private driveControls:DriveControls|null=null;private manual:StationDrive|null=null;private manualReady=false;private frame=0;private lastFrame=0;private clock=0;private lastSaved=0;private lastVehicle='';private batch:Batch|null=null;private count=2;private turn:Turn='along';private issue='';private loading=true;
 private readonly sound:JobSound;
 constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void){
  this.sound=new JobSound(audio);
  const restored=readStation();
  this.s=restored.state;this.recovery=restored.recovery;
  this.root=document.createElement('section');this.root.className='stadium-exterior';host.append(this.root);
  this.root.innerHTML='<header class="sx-head"><div><small>LOAD OUT · STADIUM SITE CREW</small><h2>Station to Stadium</h2></div><button data-sx="exit">Exit</button></header><div class="pt-crew"></div><main class="sx-main"><div class="sx-stats"></div><div class="sx-progress"><i></i></div><div class="sx-map"></div><div class="sx-view" data-testid="exterior-visual"></div><section class="sx-panel"></section><p class="sx-note">Made up for play. Not a real map, crowd plan or forklift instructions. Four panels on each tagged stillage.</p></main>';
  const prior=readDrive();
  if(this.s.phase==='delivery'&&(this.s.delivered.length===0||prior?.version===3)||
    this.s.phase==='arrival-build'&&!this.recovery&&prior?.version===3&&prior.done){
   this.manual=new StationDrive(this.s,prior);
  }
  if(this.s.phase==='return'){
   this.manual=RecoveryDrive.resume(this.s,this.recovery);
   if(this.manual&&this.s.banksmanReady)this.batch=this.manual.activeTag;
  }
  this.root.addEventListener('click',this.click,{signal:this.abort.signal});window.addEventListener('keydown',this.key,{signal:this.abort.signal,capture:true});this.render();
  void preloadExterior().then(()=>{if(this.abort.signal.aborted)return;try{this.scene=new ExteriorScene();}catch{this.issue='3D view unavailable; drawing cards still play.';}this.loading=false;this.render();this.ledgerFrame=requestAnimationFrame(this.ledger);if(this.manual)void this.beginManual();}).catch(()=>{if(!this.abort.signal.aborted){this.loading=false;this.issue='3D view unavailable; drawing cards still play.';this.render();}});
 }
 private selectedTag(){return (this.s.active??this.batch)===(this.manual?.activeTag??'01');}
 private saveManual(){
  if(!this.manual)return;
  if(this.manual instanceof RecoveryDrive){
   this.recovery=this.manual.checkpoint(this.s);
   if(!saveStation(this.s,this.recovery)){
    const warning=this.root.querySelector('.sx-issue');
    if(warning)warning.textContent='Recovery could not be saved. Keep this shift open.';
   }
   return;
  }
  try{localStorage.setItem(DRIVE_KEY,JSON.stringify(this.manual.snapshot(this.s)));}catch{/* local storage unavailable */}}
 private clearManual(){this.driveAbort?.abort();this.driveAbort=null;this.driveControls=null;cancelAnimationFrame(this.frame);this.frame=0;this.scene?.endManual();this.manualReady=false;this.manual=null;try{localStorage.removeItem(DRIVE_KEY);}catch{/* optional save */}}
 private async beginManual(){
  if(!this.manual||!this.scene||this.abort.signal.aborted)return;
  this.manualReady=false;this.issue='Loading native single F25 and DS35…';this.render();
  try{await this.scene.beginManual(this.audio);if(this.abort.signal.aborted||!this.manual)return;
   const scene=this.scene;this.driveAbort=new AbortController();this.driveControls=new DriveControls(this.root,scene.root,scene.root.querySelector('canvas')!,this.driveAbort.signal,{
    driving:()=>!!this.manual?.canDrive(this.s,this.selectedTag()),manual:()=>this.mine(),press:(a)=>{if(!this.manual)return;if(a==='assist'){this.crewPress(a);return;}if(a==='view'){scene.cycleManual(this.manual,this.s);this.driveControls?.resetLook();}else if(a==='creep'&&this.driveControls){this.driveControls.creep=!this.driveControls.creep;}else if(a==='horn')scene.manualHorn(this.manual,this.s);},escape:()=>this.exit(),leaving:()=>{scene.stopManual();this.saveManual();}
   });
   this.issue='';this.manualReady=true;this.lastFrame=performance.now();this.render();this.frame=requestAnimationFrame(this.tick);
  }catch(error){if(!this.abort.signal.aborted){this.issue='Native machinery unavailable. Exit and reopen to retry.';this.render();}}
 }
 private crewPress(k:string){if(this.s.phase==='complete'||this.loading)return;if(this.buttons.press(k)){this.crew.clear();this.rest=0;}this.buttons.draw(this.root);}
 /** The player has it again, at once. */
 private mine(){if(!this.buttons.on)return;this.buttons.off();this.crew.clear();this.buttons.draw(this.root);}
 /** The crew press the same buttons as the player: the tag, the ready check, the hold, the way back. True when they pressed one. */
 private crewWork(dt:number){
  if(!this.buttons.on)return false;const s=this.s,d=this.manual;this.rest-=dt;
  if(this.buttons.over(stationMove(s,d))||s.phase==='complete'||this.crew.lost){if(this.crew.lost)this.issue='The crew cannot see a way from here. Straighten it up and call them again.';this.mine();return true;}
  if(!d){if(this.rest>0)return false;const a=crewStep(s);this.rest=1.1;if(a)this.apply(a);else this.mine();return true;}
  const v=d.vehicle(s);if(!this.manualReady)return false;
  if(v==='done'){this.go(s.delivered.length<10?'return-next':'next-first');return true;}
  if(v==='hold'){this.go('hold');return true;}
  if((v==='yard'||v==='arena')&&!this.selectedTag()){this.go('batch',d.activeTag);return true;}
  if(d.canSpot(s)&&!s.banksmanReady){this.go('spot');return true;}
  return false;
 }
 /** Drawing work has no machine to drive, so the crew keep their own time there. */
 private ledger=(now:number)=>{
  if(this.abort.signal.aborted)return;this.ledgerFrame=requestAnimationFrame(this.ledger);const dt=Math.min(.12,(now-this.ledgerAt)/1000);this.ledgerAt=now;
  if(document.hidden||this.manual||this.loading)return;this.buttons.run(dt,d=>{this.crewWork(d);return !this.manual;});this.buttons.draw(this.root);
 };
 private tick=(now:number)=>{
  const d=this.manual,c=this.driveControls,scene=this.scene;if(!d||!c||!scene||this.abort.signal.aborted)return;
  const dt=Math.max(0,Math.min(.3,(now-this.lastFrame)/1000));this.lastFrame=now;
  if(document.hidden){scene.stopManual();this.frame=requestAnimationFrame(this.tick);return;}
  const v=d.vehicle(this.s);if(v!==this.lastVehicle){c.clear();c.resetLook();this.lastVehicle=v;}
  const priorStage=d instanceof RecoveryDrive?d.stage:null;
  // Real time on slow frames too, as in the other yard jobs: several small
  // steps, never slow motion. A frame ends early when something happens in it.
  let enabled=false,input:ForkInput={throttle:0,steer:0,lift:0},action:Action|null=null,moved=0;
  this.buttons.run(dt,step=>{
   if(this.crewWork(step))return false;
   this.clock+=step;moved+=step;
   enabled=d.canDrive(this.s,this.selectedTag());input=!enabled?{throttle:0,steer:0,lift:0}:this.buttons.on?this.crew.input(d,this.s,step):c.read();
   action=d.step(this.s,this.selectedTag(),input,step);
   if(action)this.apply(action);
   return this.manual===d&&!action&&!d.event&&d.vehicle(this.s)===v&&(!(d instanceof RecoveryDrive)||d.stage===priorStage);
  });
  if(this.manual!==d)return; // completion disposed the rig and its animation loop
  this.buttons.draw(this.root);
  if(d instanceof RecoveryDrive){
   this.root.dataset.recovery=d.stage;
   if(!action&&priorStage!==d.stage)this.saveManual();
  }
  scene.manualFrame(d,this.s,input,moved||dt,c.look,enabled);const after=d.vehicle(this.s);
  this.root.dataset.clock=this.clock.toFixed(3);this.root.dataset.manualVehicle=after;this.root.dataset.manualNative=scene.nativeManual;this.root.dataset.manualLoaded=String(d.loaded);this.root.dataset.manualCarrying=String(d.forklift.carrying);
  this.root.dataset.manualPose=JSON.stringify({fork:d.forklift.pose,truck:d.truck,cargo:d.cargo,event:d.event,motion:d.motion,loaded:d.loaded,done:d.done,board:d.board,closing:d.closing,arrived:d.arrived,followGap:d.localGap,tip:d.forklift.tip,geometry:scene.manualGeometry,tag:d.activeTag,bay:bayFor(d.activeTag),approach:approachFor(d.activeTag),issue:d.issue,pocket:d.pocket(this.s),returning:d.returning,returnStage:d.returnStage,racks:d.racks});
  const status=this.root.querySelector<HTMLElement>('.sx-manual-status');if(status){const message=d.issue||(this.buttons.on?'The crew have it. ':'')+d.prompt(this.s,this.selectedTag());status.classList.toggle('sx-blocked',!!d.issue);if(status.textContent!==message)status.textContent=message;}
  this.showPad(d.canDrive(this.s,this.selectedTag()));
  const view=this.root.querySelector<HTMLElement>('[data-pt=view]');if(view)setText(view,'View: '+scene.manualView);
  const creep=this.root.querySelector('[data-pt=creep]');if(creep)creep.setAttribute('aria-pressed',String(c.creep));
  const gauge=this.root.querySelector<HTMLElement>('.pt-gauge');if(gauge){const p=d.forklift.pose;setHtml(gauge,after==='truck'?'<span>FLATBED '+Math.abs(d.truck.speed).toFixed(1)+' m/s</span>':driveGauge(p,false,false));}
  this.root.classList.toggle('sx-truck-drive',after==='truck');
  // Arrival after a real crossing hold changes the active input machine
  // without changing the underlying ten-run game ledger.
  if(after!==v&&!action)this.render();
  if(now-this.lastSaved>600){this.lastSaved=now;this.saveManual();}
  this.frame=requestAnimationFrame(this.tick);
 };
 private key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();this.exit();}};
 private apply(a:Action){
  const old=this.s.phase,result=exteriorStep(this.s,a);
  this.s=result.state;
  const entering=old==='clear'&&this.s.phase==='return';
  const physical=this.manual instanceof RecoveryDrive;
  let saved=true;
  if(entering)this.manual=RecoveryDrive.resume(this.s,this.recovery);
  if(this.manual instanceof RecoveryDrive){
   if(!result.issue&&a.type==='return')this.manual.acceptReturn(this.s);
   if(this.s.phase==='complete'){
    this.recovery=null;
    saved=saveStation(this.s,null);
    this.clearManual();
    delete this.root.dataset.recovery;
   }else this.saveManual();
  }else{
   saved=saveStation(this.s,this.recovery);
   this.saveManual();
  }
  this.issue=result.issue??(saved?'':'Storage unavailable. This progress was not saved.');
  if(result.issue)this.audio.play('invalid');else if(a.type==='deliver'||a.type==='return')this.sound.land('steeldeck',.8);else if((a.type==='assist'||a.type==='assist-return')&&!physical)this.sound.after(matchMedia('(prefers-reduced-motion: reduce)').matches?0:.8,()=>this.sound.land('steeldeck',.8));else this.audio.play('select');
  if(!result.issue&&(a.type==='deliver'||a.type==='return'||a.type==='assist'||a.type==='assist-return'))this.batch=null;
  if(old!=='complete'&&this.s.phase==='complete'){if(saved)this.record=recordExterior(this.s);this.audio.play('complete');}
  this.render(result.issue||physical?undefined:a);
  if(entering&&this.manual&&this.scene)void this.beginManual();
 }
 private click=(e:Event)=>{const k=(e.target as Element).closest<HTMLButtonElement>('button[data-pt^="crew-"]');if(k){if(!k.disabled)this.crewPress(k.dataset.pt!);return;}
  const b=(e.target as Element).closest<HTMLButtonElement>('button[data-sx]');if(!b||b.disabled)return;this.mine();this.go(b.dataset.sx!,b.dataset.id);};
 private go(a:string,id?:string){
  if(a==='exit')return this.exit();if(a==='return-next'){if(this.manual?.startReturn(this.s)){this.batch=null;this.saveManual();this.render();}return;}
  if(a==='next-first'){
   if(this.manual?.done&&this.s.phase==='arrival-build'){
    this.recovery=parkStation(this.manual,this.s);
    if(!saveStation(this.s,this.recovery)){
     this.issue='Cannot save rack positions. Keep this checkpoint open and retry.';
     this.render();return;
    }
   }
   this.clearManual();this.render();return;
  }
  if(a==='replay'){this.recovery=null;this.clearManual();this.s=initialExterior();this.manual=new StationDrive(this.s);this.batch=null;this.issue='';writeExterior(this.s);this.render();void this.beginManual();return;}
  if(a==='batch'){this.batch=id as Batch;this.issue='';this.render();return;}
  if(a==='count'){this.count=Number(id);this.issue='';this.render();return;}
  if(a==='turn'){this.turn=id as Turn;this.issue='';this.render();return;}
  if(a==='advance'||a==='hold'||a==='rush'||a==='spot'){if(this.manual&&(a==='spot'&&(!this.manualReady||!this.manual.canSpot(this.s)||!this.selectedTag())||(a==='hold'||a==='rush')&&this.manual.vehicle(this.s)!=='hold'))return;return this.apply({type:a});}
  if(a==='load'||a==='travel'||a==='deliver'||a==='return'){if(this.manual)return;const batch=this.s.active??this.batch;if(batch&&id)return this.apply({type:a,batch,bay:id as Batch});}
  if(a==='fit'&&id)return this.apply({type:'fit',id,count:this.count,turn:this.turn});
  if(a==='remove'&&id)return this.apply({type:'remove',id});
 }
 /** The stick, or not. Nobody keeps a finger on one that is out of sight: the machine would set off by itself when it comes back. */
 private showPad(on:boolean){const pad=this.root.querySelector<HTMLElement>('.pt-drive')!;if(!on&&!pad.hidden&&pad.querySelector('.pt-stick.on,.pt-lift.on,[data-pt-hold].on'))this.driveControls?.clear();pad.hidden=!on;}
 private render(action?:Action){
  const s=this.s,old=this.root.querySelector<HTMLElement>('.sx-main'),scroll=old?.scrollTop??0;
  this.root.dataset.crew=String(s.phase!=='complete'&&!this.loading);this.root.dataset.phase=s.phase;this.root.dataset.transport=s.transport;
  const btn=(label:string,act:string,id='',disabled=false,pressed?:boolean)=>'<button data-sx="'+act+'" data-id="'+id+'" '+(disabled?'disabled ':'')+(pressed!==undefined?'aria-pressed="'+pressed+'" ':'')+'>'+label+'</button>';
  const batches=(selection:Batch|null,done:Batch[])=>'<div class="sx-tags">'+BATCHES.map(b=>btn(done.includes(b)?'✓ '+b:b,'batch',b,done.includes(b),selection===b)).join('')+'</div>';
  let panel='';
  if(this.manual){
   const v=this.manual.vehicle(s),right=this.selectedTag();
   const recovering=this.manual instanceof RecoveryDrive;
   if(recovering){
    panel='<div class="sx-job-head"><b>RETURN '+(s.returned.length+1)+' / 10 · '+(v==='truck'?'DS35':'F25')+'</b><span>Tag '+this.manual.activeTag+'</span></div><p class="sx-manual-status" aria-live="polite"></p>';
   }else panel='<div class="sx-job-head"><b>RUN '+(BATCHES.indexOf(this.manual.activeTag)+1)+' / 10 · '+(v==='yard'?'YARD F25':v==='truck'?(this.manual.returning?'EMPTY VAN RETURN':'DS35 VAN'):v==='hold'?'CROSSING HOLD':v==='arena'?'SAME F25 · ARENA':'DELIVERY COMPLETE')+'</b><span>Tag '+this.manual.activeTag+'</span></div><p class="sx-manual-status" aria-live="polite"></p>';
   if(v==='done'){if(s.delivered.length<10){panel+=btn('Return empty van and same F25 for next tag','return-next');}else panel+=btn('Continue to drawing','next-first');}
   else{
    if(recovering&&v==='arena'&&!right)panel+=batches(this.batch,s.returned);
    if(!recovering&&v==='yard'&&!right)panel+=batches(this.batch,s.delivered);
    if((v==='yard'||v==='arena')&&!s.banksmanReady)panel+=btn('Banksman out · ready check','spot','',!right||!this.manualReady);
    if(v==='hold')panel+='<div class="sx-bays">'+btn('Hold for marker','hold')+btn('Try to proceed','rush')+'</div>';
   }
  }else if(s.phase==='delivery'){
   const next=BATCHES[s.delivered.length],selected=s.active??this.batch;
   panel='<div class="sx-job-head"><b>RUN '+(s.delivered.length+1)+'/10 · '+(s.transport==='yard'?'YARD LOAD':s.transport==='flatbed'?'FLATBED DISPATCH':s.transport==='crossing'?'CROSSING HOLD':'ARENA UNLOAD')+'</b><span>Next tag '+next+'</span></div>';
   if(s.transport==='yard')panel+=batches(this.batch,s.delivered)+btn(s.banksmanReady?'✓ Banksman ready':'Banksman out · ready check','spot','',s.banksmanReady)+btn('Fork stillage onto flatbed','load',this.batch??next,!this.batch||!s.banksmanReady);
   else if(s.transport==='flatbed')panel+=btn('Dispatch flatbed to arena','travel',selected??next);
   else if(s.transport==='crossing')panel+='<p class="sx-crossing">⚠ '+crossingFor(s.active)+' crossing the route.</p><div class="sx-bays">'+btn('Hold for marker','hold')+btn('Try to proceed','rush')+'</div>';
   else panel+=btn(s.banksmanReady?'✓ Banksman ready':'Banksman out · ready check','spot','',s.banksmanReady)+'<div class="sx-bays">'+[next,BATCHES[(BATCHES.indexOf(next)+1)%BATCHES.length]].map(b=>btn('Unload to bay '+b,'deliver',b,!s.banksmanReady)).join('')+'</div>';
  }else if(s.phase==='arrival-build'||s.phase==='change'){
   if(s.phase==='change'){const toCollect=CHANGES.filter(t=>s.installed.includes(t.id));if(toCollect.length)panel+='<div class="sx-job-head"><b>COLLECT FROM OLD DRAWING</b></div><div class="sx-bays">'+toCollect.map(t=>btn('Collect '+t.label,'remove',t.id)).join('')+'</div>';}
   const wanted=(s.phase==='arrival-build'?IN_SEGMENTS:SEGMENTS.filter(t=>t.replacement));
   panel+='<div class="sx-choice"><small>SELECT PANEL COUNT</small><div class="sx-bays">'+[2,4,6,8].map(n=>btn(String(n),'count',String(n),false,this.count===n)).join('')+'</div><small>SELECT DRAWING ARROW</small><div class="sx-bays">'+btn('↔ Across','turn','across',false,this.turn==='across')+btn('↕ Along','turn','along',false,this.turn==='along')+'</div></div><div class="sx-drawing">'+wanted.map(t=>btn((s.installed.includes(t.id)?'✓ ':'')+t.label+' · '+t.count+' '+(t.turn==='across'?'↔':'↕'),'fit',t.id,s.installed.includes(t.id))).join('')+'</div>';
  }else if(s.phase==='arrival'||s.phase==='egress')panel=btn(s.phase==='arrival'?'Call egress drawing change':'Show finished · collect all','advance');
  else if(s.phase==='clear')panel='<div class="sx-drawing">'+OUT_SEGMENTS.map(t=>btn('Collect '+t.label+' · '+t.count,'remove',t.id,!s.installed.includes(t.id))).join('')+'</div>';
  else if(s.phase==='return'){panel='<div class="sx-job-head"><b>CREW RETURN · SIMPLIFIED · '+s.returned.length+'/10</b></div>'+batches(this.batch,s.returned)+btn(s.banksmanReady?'✓ Banksman ready':'Banksman out · ready check','spot','',s.banksmanReady)+btn('Fork '+(this.batch??'tagged batch')+' onto flatbed and return','return',this.batch??'',!this.batch||!s.banksmanReady);}
  else panel='<div class="sx-result"><b>SHIFT COMPLETE · '+scoreExterior(s)+'/100</b><p>10/10 deliveries and returns · '+TOTAL+' panels returned · '+s.mistakes+' corrections</p><small>Best '+this.record.best+'/100 · '+this.record.plays+' completed shift'+(this.record.plays===1?'':'s')+'</small></div>'+btn('Replay full shift','replay');
  this.root.classList.toggle('sx-manual',!!this.manual);
  this.root.querySelector<HTMLElement>('.sx-progress i')!.style.width=((phases.indexOf(s.phase)+1)/phases.length*100)+'%';
  const at=(k:string)=>this.root.querySelector<HTMLElement>(k)!;setHtml(at('.sx-stats'),'<div><b>'+s.delivered.length+'/10</b><small>RUNS IN</small></div><div><b>'+panelsInstalled(s)+'/'+TOTAL+'</b><small>FITTED</small></div><div><b>'+panelsAvailable(s)+'</b><small>STAGED</small></div><div><b>'+s.returned.length+'/10</b><small>RUNS OUT</small></div>');setHtml(at('.sx-map'),'<span>YARD PICKUP '+(this.manual?.activeTag??s.active??BATCHES[Math.min(s.delivered.length,9)])+'</span><i>▸ ▸ ▸</i><span>ARENA BAY '+(this.manual?.activeTag??s.active??BATCHES[Math.min(s.delivered.length,9)])+'</span>');
  // Only what has changed is written: a finger may be on the stick, or on another button. The view and the stick are always there, out of sight while nobody drives.
  const cut=document.createElement('template'),named=new Map<string,number>();cut.innerHTML=panel;
  const cards=[...cut.content.children].map(c=>{const kind=(c as HTMLElement).dataset.sx??c.className,n=named.get(kind)??0;named.set(kind,n+1);return [kind+n,c.outerHTML] as const;});
  setList(at('.sx-panel'),[['phase','<div class="sx-phase">'+s.phase.replace('-',' ').toUpperCase()+'</div>'],['words','<p>'+(this.manual instanceof RecoveryDrive?'Bring each tagged rack home, starting with 10.':this.manual?'One F25 follows the native DS35 van · individual physical stock tags, return lane and rear board.':descriptions[s.phase])+'</p>'],['issue','<p class="sx-issue" aria-live="polite" data-testid="exterior-feedback"></p>'],...cards,['view',VIEW],['pad',PAD]]);
  setText(at('.sx-issue'),this.issue);const status=this.root.querySelector('.sx-manual-status');if(status&&this.manual)setText(status,this.manual.prompt(s,this.selectedTag()));
  at('[data-pt=view]').hidden=!this.manual||this.manual.vehicle(s)==='done';this.showPad(!!this.manual&&this.manualReady&&this.manual.canDrive(s,this.selectedTag()));
  const view=at('.sx-view');if(!this.scene)view.textContent=this.loading?'Loading the kit…':'Drawing-only mode';else{if(this.scene.root.parentElement!==view)view.replaceChildren(this.scene.root);this.scene.update(s,action);}
  this.root.querySelector<HTMLElement>('.sx-main')!.scrollTop=scroll;this.buttons.draw(this.root);
 }
 destroy(){this.sound.dispose();this.saveManual();this.abort.abort();this.driveAbort?.abort();cancelAnimationFrame(this.frame);cancelAnimationFrame(this.ledgerFrame);this.scene?.destroy();this.root.remove();}
}

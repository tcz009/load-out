import {siteLit} from '../render/day-look/site-lit';
import type {JobLook} from '../render/day-look/job-look';
import {hallLook} from './hall-look';
import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {ChapterVoice} from '../game/chapter-voice';
import {JobQuality} from '../render/job-quality';
import {CAR_PARK_ASSETS} from '../site-service/car-park-assets';
import {Copies} from '../nye/crew-instancing';
import {compactPlantProp,loadPlantArt} from './native-plant';
import {onResize} from '../render/on-resize';
import {CREW_ROW,CrewTurn,crewPad} from './crew-turn';
import {DRIVE_PAD,DriveControls,NEW_SHOT,placeSoundPanel} from './drive-controls';
import type {Pt,Solid} from './forklift-motion';
import {WayMarker,type Shot} from './platform-view';
import {BRIEFS,FAULTS,coneLands,coneSolid,failed,faultLines,type Driven,type Fault} from './ticket-plan';
import type {Course,Stage} from './training';
import '../barrier/barrier-shift.css';
import '../barrier/pit-team-shift.css';
import '../scissor/lamp-focus-shift.css';
import './ticket-run.css';
import {setHtml} from '../ui/steady-text';
/** What both driven tickets share: the screen, the controls, the crew buttons,
 * the count of errors and the card at the end. Each machine adds its own yard. */
export const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u;
export type TicketHost={
 audio:AudioEngine;course:Course;reduced:boolean;
 /** Passed: put it in the saved tickets. */record(mistakes:number):{saved:boolean;reward:number;next:Stage|null};
 next(stage:Stage):void;leave():void;
};
const STAGE_NAME:Record<Stage,string>={practice:'PRACTICE',assessment:'ASSESSMENT',contract:'ADVANCED SHIFT'},WON:Record<Stage,string>={practice:'Assessment unlocked',assessment:'Ticket earned',contract:'Advanced shift done'};
const NAMES:Record<Driven,string>={forklift:'forklift',scissor:'scissor lift',telehandler:'telehandler',cherry:'cherry picker',height:'mobile tower',crane:'crane'};
const NOT_REAL='<p class="tr-warning">Not a real operator qualification.</p>';
const clock=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
/** One model on its feet, middle at nought, welded so that many can be drawn. */
export async function standing(url:string){const g=await loadPlantArt(url);compactPlantProp(g,true);g.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});const b=new T.Box3().setFromObject(g),c=b.getCenter(V(0,0,0));g.position.x-=c.x;g.position.y-=b.min.y;g.position.z-=c.z;const o=new T.Group();o.add(g);return o;}
/** Cones that go over when they are hit, and stay over. */
export class Cones{
 private at:{p:Pt;root:T.Group;down:number;to:Pt}[]=[];private copies:Copies;
 constructor(model:T.Object3D,scene:T.Scene){this.copies=new Copies(model,Array.from({length:16},()=>{const g=new T.Group();g.rotation.order='YXZ';g.visible=false;scene.add(g);this.at.push({p:{x:0,z:0},root:g,down:-1,to:{x:0,z:0}});return g;}));scene.add(this.copies.group);}
 static async art(){const g=await loadPlantArt(CAR_PARK_ASSETS.cone);compactPlantProp(g,true);g.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true;});return g;}
 set(list:readonly Pt[]){this.at.forEach((c,i)=>{const p=list[i];c.root.visible=!!p;c.down=-1;if(p){c.p={...p};c.to={...p};c.root.position.set(p.x,0,p.z);c.root.rotation.set(0,0,0);}});this.copies.update();}
 /** Standing ones only: one that is over has been knocked out of the way. */
 get solids():Solid[]{return this.at.flatMap((c,i)=>c.root.visible&&c.down<0?[coneSolid(c.p,i)]:[]);}
 knock(id:string,from:Pt,solids:readonly Solid[]){const c=this.at[Number(id.slice(5))];if(!c||c.down>=0)return;c.down=0;c.to=coneLands(c.p,from,solids);c.root.rotation.y=Math.atan2(c.to.x-c.p.x,c.to.z-c.p.z);}
 update(dt:number){let any=false;for(const c of this.at)if(c.down>=0&&c.down<1){any=true;c.down=Math.min(1,c.down+dt/.5);const u=1-(1-c.down)**2;c.root.position.set(lerp(c.p.x,c.to.x,u),.19*Math.min(1,u*1.4)+Math.sin(Math.PI*c.down)*.18,lerp(c.p.z,c.to.z,u));c.root.rotation.x=Math.PI/2*Math.min(1,u*1.25);}if(any)this.copies.update();}
}
export abstract class TicketRun{
 readonly root=document.createElement('section');
 protected readonly scene=new T.Scene();protected readonly camera=new T.PerspectiveCamera(50,1,.08,150);protected readonly renderer:T.WebGLRenderer;protected readonly view:HTMLElement;protected readonly controls:DriveControls;protected readonly turn=new CrewTurn();protected readonly voice:ChapterVoice;protected readonly way:WayMarker;
 protected phase:'brief'|'run'|'done'='brief';protected faults:Fault[]=[];/** the crew drove some of it */protected helped=false;/** seconds since the picture opened, and seconds driven */protected time=0;protected clock=0;/** seconds since it ended */protected after=0;protected passed=false;
 protected cut=true;protected viewAt=0;protected holding=false;protected pointers=new Set<number>();protected readonly reduced:boolean;protected dead=false;
 protected abstract readonly views:readonly string[];
 /** Indoors: the same light as the Lamp Focus job in the same hall. */
 protected readonly indoors:JobLook|null=null;
 private readonly quality:JobQuality;private readonly abort=new AbortController();private readonly observer:ResizeObserver;private raf=0;private last=0;private eye=V(0,6,-8);private target=V(0,1,0);private wantedEye=V(0,0,0);private wantedTarget=V(0,0,0);private note='';private noteTime=0;private bad=false;private words='';private gaugeWas='';private soundOpen=false;private card=false;private result:ReturnType<TicketHost['record']>|null=null;private holdWas='';private raised=0;
 constructor(container:HTMLElement,protected readonly host:TicketHost,protected readonly machine:Driven,exposure:number,/** the levers this machine has */pad=DRIVE_PAD){
  const {audio,course}=host;this.reduced=host.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches;
  this.root.className='bc-shift pit-team lamp-focus ticket-run';/* the keys go to the yard once Start has gone, not to a button nobody can see */this.root.tabIndex=-1;this.root.style.outline='none';Object.assign(this.root.dataset,{job:'plant-ticket',machine,stage:course.stage});
  this.root.innerHTML='<div class="pt-view"></div><header class="pt-head"><button type="button" data-pt="exit" aria-label="Back to courses">‹ Back</button><div><small>TRAINING YARD · '+STAGE_NAME[course.stage]+'</small><h2>'+course.title+'</h2></div><button type="button" data-pt="sound" aria-label="Sound levels" aria-expanded="false">♪</button><button type="button" data-pt="view">VIEW</button></header>'
   +'<div class="pt-sound" role="group" aria-label="Sound levels" hidden>'+([['musicVolume','Music'],['ambienceVolume','Venue'],['sfxVolume','Machines'],['voiceVolume','Jim']] as const).map(([k,t])=>{const v=Math.round(audio.getSettings()[k]*100);return '<label><span>'+t+'</span><input type="range" min="0" max="100" step="1" value="'+v+'" data-setting="'+k+'" aria-label="'+t+' volume"/><output data-output="'+k+'">'+v+'%</output></label>';}).join('')+'</div>'
   +'<div class="pt-top"><p class="pt-step" aria-live="polite"></p>'+CREW_ROW+'<p class="tr-sign" hidden></p><p class="pt-voice" aria-live="polite" hidden></p></div>'+crewPad(pad)
   +'<button type="button" class="sl-clamp" data-tr-hold aria-label="Hold" hidden><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45"/><circle class="sl-turn" cx="50" cy="50" r="45" pathLength="100"/></svg><b></b><small>HOLD<kbd>SPACE</kbd></small></button><div class="sl-card tr-card" hidden></div>';
  this.view=this.q('.pt-view');this.way=new WayMarker(this.root);this.voice=new ChapterVoice(audio,this.q('.pt-voice'));
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});const hall=machine==='scissor'||machine==='height';if(!hall)siteLit(this.renderer,'outdoors',{throws:true});Object.assign(this.renderer,{outputColorSpace:T.SRGBColorSpace,toneMapping:T.ACESFilmicToneMapping,toneMappingExposure:exposure});this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.domElement.setAttribute('aria-label','3D training yard with a '+NAMES[machine]);this.view.append(this.renderer.domElement);
  this.quality=new JobQuality('ticket-'+machine,this.renderer,this.scene,1.5,()=>this.resize());
  if(hall)this.indoors=hallLook(this.scene,this.renderer);
  container.append(this.root);const signal=this.abort.signal;
  this.controls=new DriveControls(this.root,this.view,this.renderer.domElement,signal,{driving:()=>this.phase==='run',manual:()=>this.manual(),press:k=>this.press(k),escape:()=>this.press('exit'),leaving:()=>this.letGo()});
  // One button that is held, not pressed: finger, mouse, or the space bar.
  const grip=this.q<HTMLButtonElement>('.sl-clamp');grip.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();e.stopPropagation();this.pointers.add(e.pointerId);try{grip.setPointerCapture(e.pointerId);}catch{/* optional */}this.manual();},{signal});
  const off=(e:PointerEvent)=>{this.pointers.delete(e.pointerId);};for(const k of ['pointerup','pointercancel'] as const)window.addEventListener(k,off,{signal});grip.addEventListener('lostpointercapture',off,{signal});
  window.addEventListener('keydown',e=>{if(e.key!==' '||this.phase!=='run'||(e.target as HTMLElement).tagName==='INPUT')return;const b=(e.target as HTMLElement).closest?.('button');if(b&&b!==grip&&b.checkVisibility())return;e.preventDefault();if(!e.repeat||!this.holding){this.holding=true;this.manual();}},{signal});
  window.addEventListener('keyup',e=>{if(e.key===' ')this.holding=false;},{signal});window.addEventListener('blur',()=>this.letGo(),{signal});document.addEventListener('visibilitychange',()=>this.letGo(),{signal});
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-tr]');if(b)this.choose(b.dataset.tr!);},{signal});
  this.observer=onResize(()=>this.resize());this.observer.observe(this.view);
 }
 // ---- What each machine brings --------------------------------------------------
 /** Everything back where it starts. */
 protected abstract reset():void;
 /** One small step of the job while the player has it. */
 protected abstract step(dt:number):void;
 /** People and things that carry on whoever is driving, and after the end. */
 protected abstract live(dt:number):void;
 protected abstract draw(dt:number):void;
 protected abstract guide():string;
 protected abstract gauge():string[];
 protected abstract shot():Shot;
 protected abstract goal():{x:number;z:number;text:string}|null;
 /** The button that is held, when there is something to hold. */
 protected holdFor():{text:string;done:number}|null{return null;}
 protected quiet():void{}
 /** Ready to be seen, once the machine has built its yard. */
 protected open(){this.host.audio.setMusicCue('loading');this.reset();this.resize();this.hud();this.renderer.compile(this.scene,this.camera);this.raf=requestAnimationFrame(this.loop);this.root.dataset.ready='true';}
 // ---- Play -----------------------------------------------------------------------
 protected q<E extends HTMLElement>(s:string){return this.root.querySelector<E>(s)!;}
 protected get stage(){return this.host.course.stage;}
 protected get held(){return this.holding||this.pointers.size>0;}
 private letGo(){this.holding=false;this.pointers.clear();}
 private manual(){if(this.turn.on){this.turn.off();this.say('You have it.');this.hud();}}
 protected say(t:string,s=3,bad=false){this.note=t;this.noteTime=s;this.bad=bad;}
 protected fault(f:Fault,extra=''){
  if(this.phase!=='run')return;this.faults.push(f);const {limit}=this.host.course,left=limit-this.faults.length;this.say(FAULTS[f]+'.'+(Number.isFinite(limit)?left>0?' '+left+' error'+(left===1?'':'s')+' left.':left===0?' No more errors now.':'':extra?' '+extra:''),3.6,true);
  if(failed(this.host.course,this.faults))this.end(false);
  this.hud();
 }
 protected end(passed:boolean){
  if(this.phase!=='run')return;this.phase='done';this.passed=passed;this.after=0;this.turn.off();this.controls.clear();this.letGo();this.quiet();
  // Somebody else's driving never earns the player a ticket. Practice is free for all.
  const counts=passed&&(!this.helped||this.stage==='practice');this.result=counts?this.host.record(this.faults.length):null;
  this.host.audio.setMusicCue('menu');if(passed){this.host.audio.play('complete');this.voice.enter('end',counts?this.stage==='practice'?'tutorial.finish':'reward.finish':null);}else this.host.audio.play('invalid');this.hud();
 }
 private choose(k:string){
  this.host.audio.play('click');
  if(k==='start'){this.phase='run';this.cut=true;this.voice.enter('start','shift.start');this.root.focus({preventScroll:true});this.hud();}
  if(k==='again'){this.voice.reset();this.host.audio.setMusicCue('loading');this.restart();this.phase='run';this.hud();}
  if(k==='next'&&this.result?.next)this.host.next(this.result.next);
  if(k==='leave')this.host.leave();
 }
 private restart(){this.phase='brief';this.faults=[];this.helped=false;this.clock=this.after=0;this.passed=this.card=false;this.result=null;this.note='';this.noteTime=0;this.cut=true;this.turn.off();this.controls.clear();this.controls.resetLook();this.controls.creep=false;this.letGo();this.reset();}
 private press(k:string){
  if(k==='exit'){this.host.leave();return;}
  if(k==='sound'){this.soundOpen=!this.soundOpen;this.hud();return;}
  if(this.phase!=='run')return;
  if(k==='view'){this.viewAt=(this.viewAt+1)%this.views.length;this.cut=true;this.controls.resetLook();this.say(this.views[this.viewAt],1.4);}
  if(k==='creep')this.controls.creep=!this.controls.creep;
  if(k==='horn')this.horn();
  if(this.turn.press(k)){this.controls.clear();if(this.turn.on)this.crewOn();}
  this.hud();
 }
 protected horn(){void this.host.audio.playYard('machine.van_horn',{volume:.6,rate:1.35});}
 private crewOn(){if(!this.helped&&this.stage!=='practice')this.say('The crew will show you. It only counts when you drive it all.',4);this.helped=true;this.crewStart();}
 protected crewStart(){}
 // ---- Screen -----------------------------------------------------------------------
 protected hud(){
  const d=this.root.dataset,run=this.phase==='run';d.phase=this.phase;d.driving=String(run);d.assist=String(this.turn.on);d.sound=this.soundOpen?'open':'';d.faults=this.faults.join(',');d.passed=String(this.passed);
  this.q('.pt-drive').hidden=!run;this.q('[data-pt=view]').hidden=!run;this.q('.pt-step').hidden=!run;this.q('.pt-mid [data-pt=creep]').setAttribute('aria-pressed',String(this.controls.creep));this.turn.draw(this.root);
  this.q('.pt-sound').hidden=!this.soundOpen;this.q('.pt-head [data-pt=sound]').setAttribute('aria-expanded',String(this.soundOpen));
  const card=this.q('.tr-card'),show=this.phase==='brief'||this.card;card.hidden=!show;d.card=show?this.phase:'';if(!show)return;
  const {course}=this.host,button=(k:string,t:string,main=false)=>'<button type="button" data-tr="'+k+'"'+(main?' class="main"':'')+'>'+t+'</button>';
  if(this.phase==='brief'){setHtml(card,'<h3>'+course.title+'</h3><p>'+BRIEFS[this.machine][this.stage]+'</p><div>'+button('start','Start',true)+'</div>'+NOT_REAL);return;}
  const lines=faultLines(this.faults),list=lines.length?'<ul>'+lines.map(l=>'<li><span>'+l.text+'</span><b>'+l.n+'×</b></li>').join('')+'</ul>':'',r=this.result;
  if(!this.passed)setHtml(card,'<h3>Not this time</h3><p>That is '+this.faults.length+' errors, and '+course.limit+' is the most allowed.</p>'+list+'<div>'+button('again','Have another go',true)+button('leave','Courses')+'</div>'+NOT_REAL);
  else if(!r)setHtml(card,'<h3>That is how it goes</h3><p>The crew drove some of that, so it does not count towards your ticket. Your turn.</p><div>'+button('again','Drive it yourself',true)+button('leave','Courses')+'</div>'+NOT_REAL);
  else setHtml(card,'<h3>✓ '+WON[this.stage]+'</h3><p>'+clock(this.clock)+' · '+(this.faults.length?this.faults.length+' error'+(this.faults.length===1?'':'s'):'not a scratch')+(r.reward?' · <b class="tr-reward">+'+r.reward+' hire credits</b>':'')+'</p>'+list+(r.saved?'':'<p>Progress could not be saved on this device.</p>')+'<div>'+(r.next?button('next',r.next==='assessment'?'Take the assessment':'Advanced shift',true):'')+button('again','Do it again')+button('leave','Courses')+'</div>'+NOT_REAL);
 }
 private resize(){if(this.dead)return;const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;this.camera.aspect=w/h;if(this.raised){this.raised=0;this.camera.clearViewOffset();}this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(this.quality.ratio);this.renderer.setSize(w,h,false);}
 /** Upright, the levers fill the bottom of the screen, so the picture sits a little higher: how much, in screens. */
 protected raise(){return this.tall&&this.phase==='run'&&this.viewAt===0?.055:0;}
 protected get tall(){return this.camera.aspect<.8;}
 /** How quickly the picture follows; a fixed view follows at once. */
 /** Indoors: what the light is kept on. */
 protected middle(){return {x:0,z:0};}
 protected follow(){return 7;}
 private frame(dt:number){
  const v=this.shot();if(!this.controls.looking&&Math.max(this.wantedEye.distanceTo(v.eye),this.wantedTarget.distanceTo(v.target))>NEW_SHOT)this.cut=true;this.wantedEye.copy(v.eye);this.wantedTarget.copy(v.target);
  const k=this.cut?1:1-Math.exp(-dt*this.follow());this.cut=false;this.eye.lerp(v.eye,k);this.target.lerp(v.target,k);this.camera.position.copy(this.eye);this.camera.lookAt(this.target);if(Math.abs(this.camera.fov-v.fov)>.02){this.camera.fov=lerp(this.camera.fov,v.fov,k);this.camera.updateProjectionMatrix();}
  const up=this.raise();if(up!==this.raised){const w=this.view.clientWidth,h=this.view.clientHeight;this.raised=Math.abs(up-this.raised)<.002||k===1?up:lerp(this.raised,up,k);if(this.raised)this.camera.setViewOffset(w,h,0,this.raised*h,w,h);else this.camera.clearViewOffset();}
 }
 private readonly loop=()=>{
  if(this.dead)return;this.raf=requestAnimationFrame(this.loop);const now=performance.now(),dt=this.last?clamp((now-this.last)/1000,0,.3):0;this.last=now;if(document.hidden)return;
  this.turn.run(dt,d=>{this.time+=d;this.noteTime=Math.max(0,this.noteTime-d);if(this.phase==='run'){this.clock+=d;this.step(d);}else if(this.phase==='done')this.after+=d;this.live(d);return !this.dead;});if(this.dead)return;
  if(this.phase==='done'&&!this.card&&this.after>(this.passed?2.6:1.3)){this.card=true;this.hud();}
  this.draw(dt);
  const run=this.phase==='run',words=this.noteTime>0?this.note:run?this.guide():'';if(words!==this.words){this.words=words;const e=this.q('.pt-step');e.textContent=words;e.classList.toggle('bad',this.noteTime>0&&this.bad);}
  if(run){const {limit}=this.host.course,g=[...this.gauge(),/* practice fails nobody, so nobody is counting */...Number.isFinite(limit)?['ERRORS\u00a0'+this.faults.length+'\u00a0/\u00a0'+limit]:[]].map(t=>'<span>'+t+'</span>').join(' ');if(g!==this.gaugeWas){this.gaugeWas=g;this.q('.pt-gauge').innerHTML=g;}}
  const h=run?this.holdFor():null,b=this.q('.sl-clamp'),key=h?h.text+h.done.toFixed(2):'';if(key!==this.holdWas){this.holdWas=key;b.hidden=!h;if(h){b.querySelector('b')!.textContent=h.text;b.setAttribute('aria-label','Hold: '+h.text.toLowerCase());b.querySelector<SVGElement>('.sl-turn')!.style.strokeDashoffset=String(100-h.done*100);}else this.pointers.clear();}
  if(this.soundOpen)placeSoundPanel(this.root);
  this.frame(dt);const to=run?this.goal():null,said=this.q('.pt-voice');/* what is being said comes first: the label stays under it */if(to&&!said.hidden){const t=said.parentElement!;this.way.top=t.offsetTop+said.offsetTop+said.offsetHeight;}else this.way.top=0;if(to)this.way.show(to,to.text,this.camera,this.view.clientWidth,this.view.clientHeight,this.view.clientWidth>this.view.clientHeight?244:0);else this.way.hide();
  this.quality.frame();if(this.indoors)this.indoors.frame(this.camera,this.middle());else this.renderer.render(this.scene,this.camera);Object.assign(this.root.dataset,{clock:this.time.toFixed(3),ran:this.clock.toFixed(1),calls:String(this.renderer.info.render.calls),triangles:String(this.renderer.info.render.triangles),rendered:'true'});
 };
 destroy(){if(this.dead)return;this.dead=true;cancelAnimationFrame(this.raf);this.quiet();this.voice.destroy();this.abort.abort();this.observer.disconnect();const {audio}=this.host;audio.stopAllYard({fade:.15});audio.setAmbience(null,{fade:.4});audio.setMusicCue('menu');this.scrap();this.indoors?.dispose();this.quality.end();this.scene.environment?.dispose();this.scene.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();});this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();}
 /** Give back what this machine's yard was made of. */
 protected abstract scrap():void;
}

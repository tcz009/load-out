import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {ChapterVoice} from '../game/chapter-voice';
import {DriveControls} from '../plant/drive-controls';
import {CREW_ROW,CrewTurn,crewPad} from '../plant/crew-turn';
import {wrapAngle} from '../plant/forklift-motion';
import {loadCrewSkin,type CrewTemplate} from '../render/crew-skin';
import {crewLineAt,type CrewMoment} from '../game/crew-chat';
import {addGuideButton} from '../ui/job-guide';
import {LATER,SEAT,START,TABLE,TIME} from './medic-plan';
import {MedicSim,type Phase} from './medic-sim';
import {MedicPeople} from './medic-people';
import {MedicVenue,loadMedicArt,type MedicArt} from './medic-venue';
import '../barrier/barrier-shift.css';
import '../barrier/pit-team-shift.css';
import '../scissor/lamp-focus-shift.css';
import './medic-job.css';
/** You are Nia. Opened from the living festival, it borrows that page's picture and gives it back: a phone never has two. */
export interface MedicStage{renderer:T.WebGLRenderer;ratio:()=>number;/** straight before each picture */frame:()=>void}
/** How far into the evening it is when they are back dancing: lamps on, still light enough to see who is waving. */
const EVENING=.75;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=T.MathUtils.lerp,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const WORDS:Record<Phase,string>={find:'Somebody’s gone dizzy at the front. Look for the friend waving.',hello:'There they are, in the yellow hat.',take:'Steady now.',lead:'Walk them out to the rug under the tree. No rush.',settle:'Hold on to them.',lower:'Hold the button and let them down gently.',rise:'That’s it. Comfy?',water:'They need a drink. The water is on the table.',grab:'Cold water.',carry:'Take it over to them.',offer:'Hold it out until they’ve got it.',drink:'Nice and slow.',later:'A bit later…',dance:'Look who’s dancing! Give them a wave.',wave:'All better.',done:''};
export class MedicJob{
 readonly root:HTMLElement;private sim=new MedicSim();private people:MedicPeople;private scene=new T.Scene();private camera=new T.PerspectiveCamera(50,1,.1,220);private venue:MedicVenue;private view:HTMLElement;private controls:DriveControls;private abort=new AbortController();private observer:ResizeObserver;private voice:ChapterVoice;private turn=new CrewTurn();
 private holding=false;private tapped=false;private pulse=0;private yaw:number=START.heading;private swing:number|null=START.heading;private eye=V();private aim=V();private cut=true;private time=0;private words='';private key='';private wanted:{event:string;left:number}|null=null;private pace=7;private dead=false;private finished=false;private reduced:boolean;private publish=0;private unguide:()=>void;
 /** 0 day to 1 evening: the page's light asks for it. */
 dusk=0;
 private constructor(host:HTMLElement,private audio:AudioEngine,private stage:MedicStage,private done:()=>void,private exit:()=>void,art:MedicArt,private model:CrewTemplate|null){
  this.reduced=document.documentElement.classList.contains('reduce-motion')||!!host.closest('.reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root=this.root=document.createElement('section');root.className='bc-shift pit-team lamp-focus medic-job';root.dataset.testid='medic-job';root.tabIndex=-1;root.setAttribute('aria-label','Somebody has gone dizzy. You are Nia, the medic.');
  root.innerHTML='<div class="pt-view"></div><header class="pt-head"><button type="button" data-pt="exit" aria-label="Back to the festival">‹ Back</button><div><small>FESTIVAL · FIRST AID</small><h2>You are Nia</h2></div></header><div class="pt-top"><p class="pt-step" aria-live="polite"></p>'+CREW_ROW+'<p class="pt-voice" aria-live="polite" hidden></p></div>'+crewPad()+'<div class="md-dark" aria-hidden="true"><span>A bit later…</span></div><div class="sl-card" hidden></div>';
  const q=<E extends HTMLElement>(s:string)=>root.querySelector<E>(s)!;this.view=q('.pt-view');q('.pt-stick').setAttribute('aria-label','Walk. Drag from where you touch. Keyboard W A S D');
  const act=document.createElement('button');act.type='button';act.className='md-act';act.hidden=true;act.innerHTML='<b></b><small></small>';q('.pt-levers').append(act);
  const canvas=stage.renderer.domElement;this.view.append(canvas);host.append(root);this.voice=new ChapterVoice(audio,q('.pt-voice'));this.unguide=addGuideButton(root,'open-living-festival');
  this.venue=new MedicVenue(this.scene,art);this.people=new MedicPeople(this.scene,audio,this.sim,model);const signal=this.abort.signal;
  this.controls=new DriveControls(root,this.view,canvas,signal,{driving:()=>this.playing,manual:()=>this.manual(),press:k=>this.press(k),escape:()=>this.press('exit'),leaving:()=>{this.holding=false;}});
  const down=()=>{this.manual();this.tapped=this.holding=true;act.classList.add('on');},up=()=>{this.holding=false;act.classList.remove('on');};let finger=-1;
  act.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();finger=e.pointerId;try{act.setPointerCapture(e.pointerId);}catch{/* optional */}down();},{signal});for(const k of ['pointerup','pointercancel'] as const)window.addEventListener(k,e=>{if(e.pointerId===finger){finger=-1;up();}},{signal});
  // Pressed by a screen reader there is no holding down, so one press is held for them.
  act.addEventListener('click',e=>{if(e.detail===0&&!this.holding){this.manual();this.tapped=true;this.pulse=2.6;}},{signal});
  window.addEventListener('keydown',e=>{const k=e.key,on=(e.target as HTMLElement).closest?.('button');if(!this.playing||e.metaKey||e.ctrlKey||e.altKey||(k!==' '&&!(k==='Enter'&&on===act))||on&&on!==act)return;e.preventDefault();if(!e.repeat)down();},{signal});window.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter')up();},{signal});window.addEventListener('blur',up,{signal});
  // A finger still down from the wave lifts off over the card that came up under it: that is not a press on the card.
  let onCard=false;root.addEventListener('pointerdown',e=>{onCard=!!(e.target as HTMLElement).closest('.sl-card');},{signal,capture:true});
  root.addEventListener('click',e=>{if(e.detail!==0&&!onCard)return;const k=(e.target as HTMLElement).closest<HTMLElement>('[data-md]')?.dataset.md;if(k==='again')this.again();if(k==='leave')this.exit();},{signal});
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);this.resize();this.hud();this.say('open');root.focus({preventScroll:true});
 }
 static async create(host:HTMLElement,audio:AudioEngine,stage:MedicStage,done:()=>void,exit:()=>void,gone:()=>boolean=()=>false){const [art,model]=await Promise.all([loadMedicArt(),loadCrewSkin('medic')]);if(gone())return null;return new MedicJob(host,audio,stage,done,exit,art,model);}
 private get playing(){return !this.dead&&this.sim.phase!=='done';}
 private manual(){if(this.turn.on){this.turn.off();this.hud();}}
 private press(k:string){if(k==='exit'){this.exit();return;}if(!this.playing)return;if(this.turn.press(k))this.controls.clear();this.hud();}
 private say(moment:CrewMoment<'medic-play'>){this.wanted={event:crewLineAt('medic-play',moment),left:5};}
 private again(){this.voice.reset();this.audio.play('click');this.people.dispose();this.sim=new MedicSim();this.people=new MedicPeople(this.scene,this.audio,this.sim,this.model);this.yaw=this.swing=START.heading;this.dusk=0;this.venue.light(0);this.cut=true;this.finished=false;this.turn.off();this.controls.clear();this.controls.resetLook();this.holding=this.tapped=false;this.hud();this.say('open');this.root.focus({preventScroll:true});}
 private resize(){const w=this.view.clientWidth,h=this.view.clientHeight,r=this.stage.renderer;if(!w||!h)return;r.setPixelRatio(this.stage.ratio());r.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 private cues(){for(const c of this.sim.cues.splice(0)){
  if(c==='hello')this.say('arrive');if(c==='arm'||c==='sat')this.audio.play('place');if(c==='bottle')void this.audio.playYard('kit.butterfly_latch',{volume:.25,rate:1.6});if(c==='given'){this.audio.play('place');this.say('drink');}
  if(c==='later')this.say('dancing');if(c==='wave')void this.audio.playYard('venue.nye_crowd_cheer',{volume:.35});if(c==='done'){this.audio.play('complete');if(!this.finished){this.finished=true;this.done();}this.turn.off();this.hud();}
 }}
 update(raw:number){
  if(this.dead||document.hidden||!Number.isFinite(raw))return;const s=this.sim,total=clamp(raw,0,.3);this.time+=total;this.pulse=Math.max(0,this.pulse-total);let hold=this.holding||this.pulse>0,press=this.tapped;this.tapped=false;const was=s.phase;
  const job=this.turn.run(total,dt=>{
   const look=this.yaw+this.controls.look.yaw;let want={x:0,z:0};if(this.turn.on){if(this.turn.over(this.stepName())){this.hud();return;}const c=s.crew();want=c.want;hold=c.hold;press=c.press;}
   else{const i=this.controls.read(),c=Math.cos(look),n=Math.sin(look);want={x:i.throttle*n-i.steer*c,z:i.throttle*c+i.steer*n};}
   const at=s.phase;s.step(dt,want,hold,press,look);press=false;if(s.phase!==at)this.moved(s.phase);this.follow(dt);if(!this.turn.on)hold=this.holding||this.pulse>0;
  });
  if(s.phase!==was)this.hud();this.cues();if(this.wanted&&(this.wanted.left-=total)>0){if(this.voice.react([this.wanted.event],{ending:true}))this.wanted=null;}else this.wanted=null;
  if(s.phase==='later'&&s.bottle==='none'&&!this.dusk){this.dusk=EVENING;this.cut=true;}this.venue.show(this.time,this.reduced);this.venue.light(this.dusk);const dark=s.phase==='later'?clamp(Math.min(s.at,TIME.fade-s.at)/.55,0,1):0,d=this.root.querySelector<HTMLElement>('.md-dark')!;if(d.style.opacity!==String(dark))d.style.opacity=String(dark);
  this.frame(total);this.people.update(total,this.time,this.camera,this.view.clientHeight,job,this.reduced);const a=this.playing&&!this.turn.on?s.act:null,key=a?a.verb+a.label:'';if(key!==this.key){this.key=key;const b=this.root.querySelector<HTMLElement>('.md-act')!;b.hidden=!a;if(a){b.children[0].textContent=a.verb;b.children[1].textContent=a.label;}else{this.holding=false;b.classList.remove('on');}}
  if(a)this.root.querySelector<HTMLElement>('.md-act')!.style.setProperty('--done',String(s.phase==='lower'?s.down:s.phase==='offer'?s.offer:s.phase==='wave'?clamp(s.waved/TIME.wave,0,1):0));
  if(WORDS[s.phase]!==this.words){this.words=WORDS[s.phase];const p=this.root.querySelector<HTMLElement>('.pt-step')!;p.textContent=this.words;p.hidden=!this.words;}
  this.stage.frame();this.stage.renderer.render(this.scene,this.camera);this.root.dataset.rendered='true';if((this.publish-=total)<=0){this.publish=.05;this.tell();}
 }
 /** One "next move" is one thing done by hand. */
 private stepName(){const p=this.sim.phase;return p==='find'?'1':p==='hello'||p==='take'?'2':p==='lead'?'3':p==='settle'||p==='lower'||p==='rise'?'4':p==='water'||p==='grab'?'5':p==='carry'||p==='offer'||p==='drink'?'6':'7';}
 /** The camera turns to the next place once, and after that it only follows. */
 private moved(p:Phase){/* what she said belongs to the step it was said in */if(p==='lead'||p==='later')this.voice.reset();const to=p==='lead'?SEAT:p==='water'?TABLE:p==='carry'?SEAT:null;if(to){const c=this.sim.centre;this.swing=Math.atan2(to.x-c.x,to.z-c.z);this.controls.resetLook();}}
 private follow(dt:number){const s=this.sim;if(this.swing!==null){const d=wrapAngle(this.swing-this.yaw);this.yaw=wrapAngle(this.yaw+clamp(d*2.2,-1.5,1.5)*dt);if(Math.abs(d)<.03)this.swing=null;return;}if(s.speed>.3&&!this.controls.looking){const d=wrapAngle(s.heading-this.yaw);this.yaw=wrapAngle(this.yaw+clamp(d,-1,1)*Math.max(0,Math.cos(d)+.25)*.9*dt);}}
 private frame(dt:number){
  const s=this.sim,tall=this.camera.aspect<1,c=s.centre,look=this.controls.look,y=this.yaw+look.yaw,z=look.zoom,f={x:Math.sin(y),z:Math.cos(y)};let eye:T.Vector3,aim:T.Vector3,fov=tall?56:46,pace=7;
  const sit=['settle','lower','rise'].includes(s.phase),last=s.phase==='dance'||s.phase==='wave'||s.phase==='done'||s.phase==='later'&&s.bottle==='none';
  // From Nia's side: her face and hands are the near thing, and the one she is helping is past her.
  if(sit){eye=V(SEAT.x+(tall?2.15:1.9),1.5,SEAT.z+(tall?2.75:2.5));aim=V(SEAT.x-.22,tall?.92:.8,SEAT.z+.24);pace=2.4;}
  // The bottle: one slow move round from behind her, begun on the way in, to where both hands and her face are in the picture.
  else if(s.phase==='offer'||s.phase==='drink'||s.phase==='later'&&!last||s.phase==='carry'&&s.act){eye=V(SEAT.x-(tall?1.35:1.2),1.5,SEAT.z-(tall?2.75:2.5));aim=V(SEAT.x+.12,tall?.95:.85,SEAT.z+.05);/* on a short screen the words take more of it: a step back, and the pair lower down, so they do not cover her face */const short=tall?clamp((this.camera.aspect-.47)/.09,0,1):1.5;eye.sub(aim).multiplyScalar(1+.11*short).add(aim);aim.y+=(tall?.3:.2)*short;pace=2;}
  // Two people, one picture, and the stage behind them. The card comes up under it.
  else if(last){eye=V(LATER.eye.x,LATER.eye.y,LATER.eye.z+(tall?0:.9));aim=V(LATER.eye.x-(s.phase==='done'&&!tall?1.25:0),(tall?1.55:1.45)-(s.phase==='done'?.55:0),LATER.dizzy.z);pace=2;}
  else{const back=(tall?3.5:3.2)*z*(s.led?1.12:1),up=(tall?2.55:2.2)*(.6+.4*z)+look.pitch*1.4;eye=V(c.x-f.x*back,Math.max(.7,up),c.z-f.z*back);aim=V(c.x+f.x*2.1,1.12,c.z+f.z*2.1);}
  this.pace=this.cut?pace:lerp(this.pace,pace,1-Math.exp(-dt*3));const k=this.cut?1:1-Math.exp(-dt*this.pace);if(this.cut)this.people.cut=true;this.cut=false;this.eye.lerp(eye,k);this.aim.lerp(aim,k);this.camera.position.copy(this.eye);this.camera.lookAt(this.aim);const now=lerp(this.camera.fov,fov,k);if(Math.abs(now-this.camera.fov)>.01||this.camera.fov!==fov&&k===1){this.camera.fov=now;this.camera.updateProjectionMatrix();}
 }
 private hud(){
  const d=this.root.dataset,s=this.sim,done=s.phase==='done';d.phase=s.phase;d.driving='false';d.walking=String(['find','lead','water','carry'].includes(s.phase));d.crew=String(!done);this.root.querySelector<HTMLElement>('.pt-drive')!.hidden=done;this.root.querySelector<HTMLElement>('.pt-crew')!.hidden=done;if(!done)this.turn.draw(this.root);
  const card=this.root.querySelector<HTMLElement>('.sl-card')!;if(card.hidden===done){card.hidden=!done;card.innerHTML=done?'<h3>All better</h3><p>Sat down, had a drink, back with their mates. Nicely done, Nia.</p><div><button type="button" data-md="again">Play it again</button><button type="button" class="main" data-md="leave">Back to the festival</button></div>':'';if(done)card.querySelector<HTMLButtonElement>('.main')!.focus({preventScroll:true});}
 }
 /** What it says about itself, for tests. */
 private tell(){const d=this.root.dataset,s=this.sim,n=(...v:number[])=>v.map(x=>x.toFixed(3)).join(',');d.phase=s.phase;d.me=n(s.centre.x,s.centre.z,s.heading);d.yaw=this.yaw.toFixed(3);d.goal=s.goal?n(s.goal.x,s.goal.z):'';d.down=s.down.toFixed(2);d.bottle=s.bottle;d.faults=s.faults().join('; ');d.time=s.time.toFixed(1);d.calls=String(this.stage.renderer.info.render.calls);d.tris=String(this.stage.renderer.info.render.triangles);d.skin=String(!!this.people.cast.skin('medic'));}
 destroy(){if(this.dead)return;this.dead=true;this.abort.abort();this.observer.disconnect();this.unguide();this.voice.destroy();this.people.dispose();this.venue.dispose();this.root.remove();}
}

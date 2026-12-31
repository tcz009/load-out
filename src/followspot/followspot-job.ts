import {inSteps} from '../plant/picture-time';
import {SPOT_ROUTINES,spotDesired,readSpotProgress,recordSpot,spotUnlocked,type SpotRoutine} from './followspot-routines';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {markCrew} from '../venues/creative-career';
import { FollowspotStage } from './followspot-stage';
import type {AudioPreferences} from '../game/audio-preferences';
import './followspot.css';

export interface FollowspotOptions { onExit: () => void; preferences?:()=>AudioPreferences; onShowStart?:()=>void; onVoiceActive?:(active:boolean)=>void; }
type Cue = { id: string; caption: string; duration: number; due: number };
const CUES: Cue[] = [
  { id: 'briefing', caption: 'Right, spot one. Keep it dark till I say go.', duration: 3.65, due: 0.3 },
  { id: 'standby', caption: 'Spot one, standby. Singer at the wing on your left.', duration: 3.85, due: 4.1 },
  { id: 'go', caption: 'Spot one, go.', duration: 1.54, due: 8.1 },
  { id: 'half_up', caption: 'Half up. Lovely.', duration: 1.76, due: 9.8 },
  { id: 'chorus_up', caption: 'Stay with the singer. Take it up nice and easy.', duration: 3.0, due: 15.5 },
  { id: 'fade_out', caption: 'Spot one, fade out.', duration: 1.78, due: 32 },
  { id: 'out', caption: 'And out.', duration: 1.01, due: 33.95 },
];
const GO_ANCHOR = 8.1 + 1.01;
const END_TIME = 38;
const INTRO_TIME=5.6;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const setText=(el:Element,value:string)=>{if(el.textContent!==value)el.textContent=value;};
const audioUrl = (id: string) => `${PUBLIC_BASE_URL}audio/followspot/gaffer.followspot.${id}.mp3`;

export class FollowspotJob {
  readonly root: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly fader: HTMLInputElement;
  private readonly reticle:HTMLElement;
  private readonly standbyMarker:HTMLElement;
  private stage:FollowspotStage;
  private t = 0;
  private introElapsed=0;
  private loaded=false;
  private failed=false;
  private focused=false;
  private venueOverview=false;
  private lastDraw=-1000;
  private aimX = 0;
  private aimY = 0;
  private faderValue = 0;
  private blacked = false;
  private currentCue: Cue | null = null;
  private cueCursor = 0;
  private audio: HTMLAudioElement | null = null;
  private cueRuns: Array<{ id: string; start: number; end: number }> = [];
  private good = 0;
  private brightnessGood=0;
  private onAir = 0;
  private spill = 0;
  private best = 0;
  private routine:SpotRoutine=0;
  private spotProgress=readSpotProgress();
  private activeTrack=0;
  private lastSpecial="";
  private specialTime=0;
  private specialGood=0;
  private done = false;
  private message = '';
  private readonly signal = new AbortController();
  constructor(private host: HTMLElement, private options: FollowspotOptions) {
    try { this.best = Number(localStorage.getItem('loadout.followspot.best') || 0) || 0; } catch { /* local save is optional */ }
    this.root = document.createElement('section');
    this.root.className = 'fs-job';
    this.root.dataset.phase = 'loading';
    this.root.innerHTML = `
      <header class="fs-head"><div class="fs-brand"><span class="fs-brand-icon">◎</span><div><small>LOAD OUT / MAIN STAGE</small><h2>Followspot Operator</h2></div></div><button type="button" data-fs-action="exit">Back to Home</button></header>
      <div class="fs-body">
        <div class="fs-monitor">
          <canvas tabindex="0" data-testid="followspot-monitor" aria-label="Live camera mounted beside the remote followspot: aim and follow the singer"></canvas>
          <div class="fs-viewtag"><b>SPOT 01</b><span data-testid="followspot-feed">REMOTE CAMERA · FOH</span></div>
          <div class="fs-onair" data-testid="followspot-view-status">PREVIEW · CLOSED</div><button type="button" class="fs-overview" data-fs-action="overview" data-testid="followspot-overview">FOH overview</button><button type="button" class="fs-focus" data-fs-action="focus" data-testid="followspot-focus" aria-label="Zoom into the stage">Spot zoom +</button>
          <div class="fs-reticle" aria-hidden="true"></div><div class="fs-standby-marker" aria-hidden="true"><span>STANDBY</span></div>
          <div class="fs-intro"><small>COCKNEY ENTERTAINMENT</small><h3>Main Stage</h3><p data-testid="followspot-intro-note">Loading the stage and front of house…</p><button type="button" data-fs-action="skip" data-testid="followspot-skip" disabled>Skip fly-in →</button></div>
          <div class="fs-meter" aria-hidden="true"><i></i></div>
          <p class="fs-monitor-note">Tap singer or drag to pan/tilt · arrows on Mac · live camera</p>
        </div>
        <aside class="fs-console">
          <div class="fs-console-top"><div><small>OPERATOR DESK</small><strong>SPOT 01</strong></div><span class="fs-status" data-testid="followspot-phase">STANDBY · spot closed</span></div>
          <div class="fs-cue"><small><span class="fs-cue-led"></span> GAFFER · COMMS</small><p data-testid="followspot-caption" aria-live="polite">Stand by at front of house.</p></div>
          <label class="fs-fader"><span>INTENSITY</span><output data-testid="followspot-intensity">0%</output><input type="range" min="0" max="100" step="1" value="0" data-testid="followspot-fader" aria-label="Followspot brightness" /></label>
          <div class="fs-buttons"><button type="button" data-fs-action="half" data-testid="followspot-half">50% HALF</button><button type="button" data-fs-action="full" data-testid="followspot-full">100% FULL</button><button type="button" data-fs-action="blackout" data-testid="followspot-blackout">BLACKOUT</button><button type="button" data-fs-action="restore" data-testid="followspot-restore">RESTORE</button></div>
          <p class="fs-score" data-testid="followspot-score">Track the singer. Bring the spot up only when called.</p>
          <div class="fs-routines" hidden><label>Performance (restarts) · 60% opens the next one <select data-fs-routine aria-label="Select followspot performance"></select></label><button type="button" data-fs-action="performance">Start →</button></div><div class="fs-footer"><small>Best tracking: <b data-testid="followspot-best">${this.best}%</b></small><button type="button" data-fs-action="retry" data-testid="followspot-retry">Retry cue ↻</button></div>
        </aside>
      </div>`;
    this.canvas = this.root.querySelector<HTMLCanvasElement>('.fs-monitor canvas')!;
    this.fader = this.root.querySelector<HTMLInputElement>('[data-testid="followspot-fader"]')!;
    this.reticle=this.root.querySelector('.fs-reticle')!;this.standbyMarker=this.root.querySelector('.fs-standby-marker')!;
    host.append(this.root);
    try{this.stage=new FollowspotStage(this.canvas);}catch(error){this.root.remove();throw error;}
    this.bind();this.updateRoutineMenu();this.reset();
    this.stage.ready.then(()=>{if(this.signal.signal.aborted)return;this.loaded=true;this.root.dataset.phase='intro';this.render();this.draw(true);}).catch(error=>{if(this.signal.signal.aborted)return;console.error('Followspot stage art unavailable',error);this.failed=true;this.render();});
  }
  private bind(): void {
    const s = this.signal.signal;
    this.root.addEventListener('click', (ev) => {
      const btn = (ev.target as Element).closest<HTMLButtonElement>('button'); if (!btn||btn.disabled) return;
      const act = btn.dataset.fsAction;
      if (act === 'exit') {this.options.onExit();return;}
      else if (act === 'skip') this.finishIntro();
      else if(act==='overview'){this.venueOverview=!this.venueOverview;this.stage.setVenueOverview(this.venueOverview);}
      else if(act==='focus'){this.focused=!this.focused;const a=this.stage.setFocus(this.focused,this.aimX,this.aimY,this.t);this.aimX=a.x;this.aimY=a.y;}
      else if(act==='performance'){const value=Number(this.root.querySelector<HTMLSelectElement>('[data-fs-routine]')!.value) as SpotRoutine;if(!spotUnlocked(value,this.spotProgress))return;this.routine=value;this.stage.setRoutine(value);this.reset();if(this.loaded)this.introElapsed=INTRO_TIME;this.render();this.draw(true);return;}
      else if (act === 'retry') {this.reset();if(this.loaded)this.introElapsed=INTRO_TIME;this.render();this.draw(true);return;}
      else if (act === 'blackout') { this.blacked = true; this.message = 'Blackout is on. Aim stays live.'; }
      else if (act === 'restore') { this.blacked = false; this.message = 'Restored to the fader.'; }
      else if(act==='half'||act==='full'){this.faderValue=act==='half'?50:100;this.fader.value=String(this.faderValue);}
      this.render();this.draw(true);
    }, { signal: s });
    this.fader.addEventListener('input', () => { this.faderValue = Number(this.fader.value); this.render();this.draw(true); }, { signal: s });
    let drag = false,lastX=0,lastY=0;
    const point = (e: PointerEvent,relative=false) => {
      if(!this.loaded||this.introElapsed<INTRO_TIME||this.done)return;
      const r = this.canvas.getBoundingClientRect();
      const sx=relative?(e.clientX-lastX)*2/r.width:((e.clientX-r.left)/r.width)*2-1,sy=relative?-(e.clientY-lastY)*2/r.height:1-((e.clientY-r.top)/r.height)*2;lastX=e.clientX;lastY=e.clientY;const a=this.stage.aimFromScreen(clamp(sx,-1,1),clamp(sy,-1,1),{x:this.aimX,y:this.aimY});this.aimX=a.x;this.aimY=a.y;
      this.draw(true);
    };
    this.canvas.addEventListener('pointerdown', (e) => { drag = true; try { this.canvas.setPointerCapture(e.pointerId); } catch { /* optional */ } point(e); e.preventDefault(); }, { signal: s });
    this.canvas.addEventListener('pointermove', (e) => { if (drag) point(e,true); }, { signal: s });
    for (const ev of ['pointerup', 'pointercancel'] as const) this.canvas.addEventListener(ev, () => { drag = false; }, { signal: s });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.options.onExit(); return; }
      if (!this.loaded||this.introElapsed<INTRO_TIME||this.done||(e.target as HTMLElement | null)?.closest('input, button, select, textarea, a')) return;
      const step = e.shiftKey ? 0.018 : 0.045;
      if (e.key === 'ArrowLeft') this.aimX = clamp(this.aimX - step, -1, 1);
      else if (e.key === 'ArrowRight') this.aimX = clamp(this.aimX + step, -1, 1);
      else if (e.key === 'ArrowUp') this.aimY = clamp(this.aimY - step, -1, 1);
      else if (e.key === 'ArrowDown') this.aimY = clamp(this.aimY + step, -1, 1);
      else return;
      e.preventDefault(); e.stopImmediatePropagation(); this.draw(true);
    }, { signal: s, capture: true });
  }
  private finishIntro(){if(!this.loaded)return;this.introElapsed=INTRO_TIME;this.render();this.draw(true);}
  private reset(): void {
    this.t=0;this.introElapsed=0;this.focused=false;this.venueOverview=false;this.stage.setVenueOverview(false);if(this.loaded)this.stage.setFocus(false,0,0,0);this.aimX=this.routine===0?-.42:this.stage.target(0).x;this.aimY=this.routine===0?0:this.stage.target(0).y;this.faderValue=0;this.fader.value='0';this.blacked=false;
    this.currentCue=null;this.cueCursor=0;this.cueRuns=[];this.good=0;this.onAir=0;this.activeTrack=0;this.lastSpecial="";this.specialTime=0;this.specialGood=0;this.brightnessGood=0;this.spill=0;this.done=false;this.message='';
    this.audio?.pause();this.audio=null;this.options.onVoiceActive?.(false);this.caption('');this.render();if(this.loaded)this.draw(true);
  }
  private target(t:number):{x:number;y:number}{return this.stage.target(t);}
  private caption(text:string):void{const el=this.root.querySelector<HTMLElement>('[data-testid="followspot-caption"]');if(el)el.textContent=text;}
  update(dt:number):void{
    if(!this.loaded||this.failed||this.done)return;
    inSteps(dt,d=>this.advance(d));this.render();this.draw();
  }
  /** The singer and the words keep the show's own time, however slow the picture. */
  private advance(dt:number):boolean|void{
    if(this.introElapsed<INTRO_TIME){this.introElapsed=Math.min(INTRO_TIME,this.introElapsed+dt);return;}
    this.t+=dt;
    if(this.currentCue&&this.t>=this.currentCue.due+this.currentCue.duration){this.currentCue=null;this.caption('');this.audio?.pause();this.options.onVoiceActive?.(false);}
    while(this.cueCursor<CUES.length&&this.t>=CUES[this.cueCursor]!.due){
      if(this.currentCue)break;
      const cue=CUES[this.cueCursor++]!;this.currentCue=cue;this.caption(cue.caption);this.root.dataset.cue=cue.id;this.cueRuns.push({id:cue.id,start:cue.due,end:cue.due+cue.duration});
      const prefs=this.options.preferences?.();try{if(this.routine===0&&(!prefs||prefs.voiceEnabled&&!prefs.muteAll)){const a=new Audio(audioUrl(cue.id));a.volume=prefs?clamp(prefs.masterVolume*prefs.voiceVolume,0,1):.9;this.audio=a;void a.play().then(()=>{if(this.audio===a&&this.currentCue===cue)this.options.onVoiceActive?.(true);}).catch(()=>undefined);}}catch{/* captions remain available */}
      if(cue.id==='go'){this.message='GO · follow the singer and bring the spot up.';this.options.onShowStart?.();}
      if(cue.id==='half_up')this.message='Half up · keep the singer in the pool of light.';
      if(cue.id==='chorus_up')this.message='Chorus · bring the spot up nice and easy.';
      if(cue.id==='fade_out')this.message='Fade down · stay on the singer.';
      if(cue.id==='out'){this.message='And out · beam closed.';this.faderValue=0;this.fader.value='0';}
    }
    if(this.t>=GO_ANCHOR&&this.t<33.95){
      const target=this.target(this.t),err=Math.hypot((this.aimX-target.x)*10,(this.aimY-target.y)*5);
      this.onAir+=dt;const level=this.level();const desired=spotDesired(this.routine,this.t);
      if(this.routine===0||desired>.02){this.activeTrack+=dt;if(level>.02){if(err<=.92)this.good+=dt;else this.spill+=dt;}}else if(level>.02)this.spill+=dt;
      if(Math.abs(level-desired)<=.23)this.brightnessGood+=dt;
      if(this.routine===2&&this.t>=20&&this.t<29){this.specialTime+=dt;if(err<=.92&&level>.5)this.specialGood+=dt;}
      if(this.routine===3&&this.t>=19&&this.t<22){this.specialTime+=dt;if(level<=.02)this.specialGood+=dt;}
    }
    const special=this.routine===2?(this.t>=20&&this.t<29?'HANDOFF · blue jacket':this.t>=29&&this.t<32?'RETURN · gold jacket':''):this.routine===3?(this.t>=19&&this.t<22?'BLACKOUT WINDOW · close the spot':this.t>=22&&this.t<25?'RESTORE · performer back on stage':''):this.routine===1&&this.t>=15.5&&this.t<32?'BALLAD · hold a gentle 75%':'';
    if(special!==this.lastSpecial){this.lastSpecial=special;if(special){this.message=special;this.caption(special);}else if(this.currentCue===null){this.message='Stay on the performer.';this.caption('');}}
    if(this.t>=END_TIME){this.done=true;this.finish();return false;}
  }
  private level():number{return !this.loaded||this.introElapsed<INTRO_TIME||this.blacked||this.t<GO_ANCHOR||this.done?0:this.faderValue/100;}
  private finish():void{
    const pct=this.activeTrack?Math.round(100*this.good/this.activeTrack):0,brightness=this.onAir?Math.round(this.brightnessGood*100/this.onAir):0;
    const extra=this.specialTime===0?100:Math.round(100*this.specialGood/this.specialTime);
    if(pct>=60&&brightness>=60&&extra>=60){markCrew('Followspot');this.spotProgress=recordSpot(this.routine,pct,brightness);}if(this.routine===0&&pct>this.best){this.best=pct;try{localStorage.setItem('loadout.followspot.best',String(pct));}catch{/* optional */}}
    this.message=`Debrief · tracking ${pct}% · intensity cues ${brightness}% · spill ${Math.round(this.spill*10)/10}s`;if(this.routine>=2)this.message+=' · special cue '+extra+'%';this.caption('');this.audio?.pause();this.options.onVoiceActive?.(false);
    this.root.querySelector('[data-testid="followspot-best"]')!.textContent=String(this.routine===0?this.best:(this.spotProgress[this.routine]?.tracking??0))+'%';
    this.updateRoutineMenu();

  }
  private updateRoutineMenu(){
    const selector=this.root.querySelector<HTMLSelectElement>('[data-fs-routine]')!;selector.replaceChildren(...SPOT_ROUTINES.map((name,i)=>{const option=document.createElement('option');option.value=String(i);option.disabled=!spotUnlocked(i as SpotRoutine,this.spotProgress);option.selected=i===Math.min(3,this.routine+1)&&!option.disabled;option.textContent=name+(option.disabled?' · locked':this.spotProgress[i as SpotRoutine]?' · '+this.spotProgress[i as SpotRoutine]!.tracking+'% best':'');return option;}));
  }
  private render():void{
    const intro=!this.loaded||this.introElapsed<INTRO_TIME;
    this.root.dataset.routine=String(this.routine);this.root.querySelector<HTMLElement>('.fs-routines')!.hidden=!this.done&&(!this.loaded||Object.keys(this.spotProgress).length===0);setText(this.root.querySelector('.fs-intro h3')!,SPOT_ROUTINES[this.routine]);setText(this.root.querySelector('[data-testid="followspot-best"]')!,String(this.routine===0?this.best:(this.spotProgress[this.routine]?.tracking??0))+'%');
    this.root.dataset.phase=this.failed?'error':!this.loaded?'loading':intro?'intro':this.done?'done':this.t<GO_ANCHOR?'standby':this.t<32?'live':'fade';
    const introEl=this.root.querySelector<HTMLElement>('.fs-intro')!;introEl.hidden=!intro&&!this.failed;introEl.classList.toggle('is-linking',this.loaded&&this.introElapsed/INTRO_TIME>.82);
    setText(this.root.querySelector('[data-testid="followspot-intro-note"]')!,this.failed?'Stage assets unavailable. Back to Home and reopen.':this.loaded?(this.introElapsed/INTRO_TIME>.82?'Front of house linked · connecting remote spot camera…':'Flying down to the front-of-house control position…'):'Loading the actual 3D rig and front of house…');
    (this.root.querySelector('[data-fs-action="skip"]') as HTMLButtonElement).disabled=!this.loaded;
    const disabled=intro||this.done||this.failed;this.fader.disabled=disabled;
    this.root.querySelectorAll<HTMLButtonElement>('[data-fs-action="half"],[data-fs-action="full"],[data-fs-action="blackout"],[data-fs-action="restore"]').forEach(b=>b.disabled=disabled);
    const phase=this.root.querySelector<HTMLElement>('[data-testid="followspot-phase"]')!;
    setText(phase,this.done?'SHOW COMPLETE':intro?'POSITIONING':this.root.dataset.phase==='live'?(this.blacked?'LIVE · BLACKOUT':`LIVE · ${Math.round(this.level()*100)}%`):this.root.dataset.phase==='fade'?'EXIT FADE':'STANDBY');
    setText(this.root.querySelector('[data-testid="followspot-intensity"]')!,`${Math.round(this.level()*100)}%`);
    setText(this.root.querySelector('[data-testid="followspot-view-status"]')!,this.level()>.005?'ON AIR · '+Math.round(this.level()*100)+'%':this.blacked?'BLACKOUT':'PREVIEW · CLOSED');
    setText(this.root.querySelector('[data-testid="followspot-score"]')!,this.message||'Tap or drag to follow the singer. Keep the spot dark until GO.');
    this.reticle.hidden=intro||this.done||this.venueOverview;this.standbyMarker.hidden=intro||this.t>=GO_ANCHOR||this.done;const focus=this.root.querySelector<HTMLButtonElement>('[data-fs-action=focus]')!;focus.hidden=intro||this.done||this.venueOverview;setText(focus,this.focused?'Wide view −':'Spot zoom +');focus.setAttribute('aria-pressed',String(this.focused));const view=this.root.querySelector<HTMLButtonElement>('[data-fs-action=overview]')!;view.hidden=intro||this.done;setText(view,this.venueOverview?'Remote camera →':'FOH overview');setText(this.root.querySelector('[data-testid=followspot-feed]')!,intro?'MAIN STAGE · FLY-IN':this.venueOverview?'FRONT OF HOUSE · WIDE':'TRUSS-MOUNTED CAMERA · LIVE');
    (this.root.querySelector('.fs-meter i') as HTMLElement).style.width=`${Math.min(100,this.t/END_TIME*100)}%`;
    this.root.dataset.beam=this.level()>.005?'open':'closed';
  }
  private draw(force=false):void{
    if(!this.loaded)return;const now=performance.now();if(!force&&now-this.lastDraw<24)return;this.lastDraw=now;
    const intro=clamp(this.introElapsed/INTRO_TIME,0,1);
    this.stage.draw(this.t,intro,this.aimX,this.aimY,this.level());
    const target=this.target(this.t),projected=this.stage.projectSinger(this.t);this.reticle.style.left='50%';this.reticle.style.top='50%';this.reticle.hidden=this.venueOverview||intro<1||this.done;this.standbyMarker.style.left=`${(projected.x+1)*50}%`;this.standbyMarker.style.top=`${(1-projected.y)*50}%`;
    const err=Math.hypot((this.aimX-target.x)*10,(this.aimY-target.y)*5);this.reticle.classList.toggle('on-target',err<.92);
  }
  debugState(){return {phase:this.root.dataset.phase,t:this.t,cue:this.currentCue?.id??null,cueRuns:this.cueRuns,aimX:this.aimX,aimY:this.aimY,fader:this.faderValue,level:this.level(),blacked:this.blacked,done:this.done,best:this.best,score:this.activeTrack?Math.round(100*this.good/this.activeTrack):0,routine:this.routine,spill:this.spill,introElapsed:this.introElapsed,loaded:this.loaded,brightnessScore:this.onAir?Math.round(100*this.brightnessGood/this.onAir):0,actor:this.stage.actor(this.t).toArray(),target:this.target(this.t),camera:this.stage.camera.position.toArray(),fov:this.stage.camera.fov,feed:this.stage.feed,cameraDirection:this.stage.cameraDirection,aimPoint:(this.stage as any).aimPoint.toArray()};}
  destroy():void{this.options.onVoiceActive?.(false);this.audio?.pause();this.audio=null;this.signal.abort();this.stage.destroy();this.root.remove();}
}

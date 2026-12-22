import {markCrew} from '../venues/creative-career';

import * as T from 'three';
import { loadFleetGlb, type FleetGlb } from '../render/fleet-glb';
import { BARRIER_HALF,PALLET_BELOW_SOCKET,TELE_SCENARIOS,teleScenario,readTeleProgress,recordTeleProgress,initialJob,move,handlePallet,socket, type Pose, type Job } from './job';
import './telehandler.css';

type Options={onExit:()=>void;voice:(cue:'start'|'reach'|'target'|'return')=>void;stopVoice:()=>void};
const titles={collect:'01 · Pick up',carry:'02 · Reach and land',retract:'03 · Retract',complete:'✓ Shift complete'};
const hints={collect:'Drive to the pallet with the forks down. Press Pick up when the fork guide sits in the pallet.',carry:'Drive to the stop line with the boom retracted. Raise above the barrier, extend over it, then lower onto the landing bay.',retract:'Take the forks out of the pallet. As the empty forks approach the barrier, raise them, then retract all the way.',complete:'Load landed and boom retracted. Nice one.'};
const keys:Record<string,string>={KeyW:'forward',ArrowUp:'forward',KeyS:'reverse',ArrowDown:'reverse',KeyR:'raise',KeyF:'lower',KeyE:'extend',KeyQ:'retract'};
const steps:Record<string,Partial<Pose>>={forward:{z:1.05},reverse:{z:-1.05},raise:{lift:14},lower:{lift:-14},extend:{extension:.34},retract:{extension:-.34}};
const mat=(n:number,roughness=.69)=>new T.MeshStandardMaterial({color:n,roughness});
const metal=mat(0x274252), floorMat=mat(0x707c88), yellow=mat(0xffbf31), black=mat(0x27323d), teal=mat(0x237b89), blue=mat(0x305daa), wood=mat(0xa86a33), lightWood=mat(0xc18a4d), caseBlack=mat(0x172c45), caseEdge=mat(0x9eb5c1);
function box(parent:T.Object3D,w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material){
  const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);parent.add(o);return o;
}
export class TelehandlerSideJob {
  readonly root: HTMLElement;
  private scene=new T.Scene();
  private camera=new T.OrthographicCamera();
  private renderer:T.WebGLRenderer;
  private yard=new T.Group();
  private scenery=new T.Group();
  private pallet=new T.Group();
  private fleet:FleetGlb|null=null;
  private replay:Job=initialJob();
  private scenario=TELE_SCENARIOS[0];
  private progress=readTeleProgress();
  private elapsed=0;
  private manuallyPaused=false;
  private held=new Map<number|string,string>();
  private validAt=new Map<string,number>();
  private readonly observers:ResizeObserver;
  private readonly lifetime=new AbortController();
  private done=false;
  private view:'yard'|'fork'|'side'|'overhead'='yard';
  private wheel=0;
  private message='';
  private lastDisplayed='';
  private drawPending=true;
  private viewBox:HTMLElement;
  private cuePlayed=new Set<string>();
  constructor(container:HTMLElement,private options:Options){
    this.root=document.createElement('section');
    this.root.className='tele-job';
    this.root.innerHTML=`
     <header class="tele-top"><div><small>LOAD OUT / TELEHANDLER CREW</small><h2 data-tel-title>Over the Barrier</h2></div><button type="button" data-tel-action="exit">Back to Home</button></header>
     <div class="tele-chooser"><label>Challenge <select data-tel-scenario aria-label="Telehandler challenge"></select></label><span data-tel-progress></span></div>
     <div class="tele-body">
      <div class="tele-field" data-tel-field><div class="tele-view-label">9 M TELEHANDLER · <span data-tel-cam>YARD VIEW</span></div><div class="tele-camera-controls"><label><span class="sr-only">Camera angle</span><select data-tel-view aria-label="Camera angle"><option value="yard">Yard</option><option value="fork">Forks</option><option value="side">Side</option><option value="overhead">Overhead</option></select></label><button data-tel-action="camera" type="button" class="tele-camera">Fork view</button></div></div>
      <aside class="tele-desk">
        <div class="tele-status"><span data-tel-phase></span><strong data-tel-hint></strong><p data-tel-feedback aria-live="polite"></p></div><div class="tele-time"><span data-tel-time>0:00</span><button data-tel-action="pause" aria-label="Pause telehandler" type="button">Ⅱ Pause</button></div>
        <div class="tele-readout"><span>Boom <b data-tel-angle></b></span><span>Reach <b data-tel-reach></b></span><span>Clearance <b data-tel-clear></b></span></div>
        <div class="tele-controls" aria-label="Telehandler controls">
          <button type="button" data-tel-hold="forward" title="W or up arrow">▲ Forward</button><button type="button" data-tel-hold="reverse" title="S or down arrow">▼ Reverse</button>
          <button type="button" data-tel-hold="raise" title="R">▲ Raise</button><button type="button" data-tel-hold="lower" title="F">▼ Lower</button>
          <button type="button" data-tel-hold="extend" title="E">↗ Extend</button><button type="button" data-tel-hold="retract" title="Q">↙ Retract</button>
          <button type="button" data-tel-action="pallet" class="tele-pallet">Pick up pallet</button><button type="button" data-tel-action="restart">Restart</button><button type="button" data-tel-action="next" class="tele-next" hidden>Next challenge →</button>
        </div>
        <p class="tele-keyboard">Hold a control, or use W/S to drive, R/F to lift, E/Q for reach, and Space for the pallet.</p>
      </aside>
     </div>`;
    this.viewBox=this.root.querySelector<HTMLElement>('[data-tel-field]')!;
    this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});
    this.renderer.domElement.setAttribute('aria-label','3D telehandler yard');
    this.viewBox.prepend(this.renderer.domElement);
    this.renderer.outputColorSpace=T.SRGBColorSpace;
    this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.25;
    this.scene.background=new T.Color(0xabc3d2);
    this.scene.fog=new T.Fog(0xb8c9d4,24,47);
    this.scene.add(new T.HemisphereLight(0xf2faff,0x657688,2.5));
    const sun=new T.DirectionalLight(0xffedd1,2.35);sun.position.set(-8,12,-2);this.scene.add(sun,this.yard);
    this.yard.add(this.scenery);this.buildYard();
    this.updateChooser();
    container.append(this.root);
    this.observers=new ResizeObserver(()=>this.resize());this.observers.observe(this.viewBox);
    this.bind();
    this.renderHud();
    this.setMessage('Loading the 9 m telehandler…');
    void loadFleetGlb('T9').then(fleet=>{
      if(this.done){fleet.dispose();return;}
      if(!fleet.node('ForkSocket')||!fleet.node('BoomElevation')||!fleet.node('AttachmentTilt')){fleet.dispose();throw Error('The T9 fork rig is unavailable');}
      this.fleet=fleet;this.yard.add(fleet.root);this.setMessage(this.replay.message);this.drawPending=true;this.cue('start');this.renderHud();
    }).catch(()=>{if(!this.done){this.setMessage('The telehandler model did not load. Go back and try again.');this.renderHud();}});
    this.resize();
  }
  private bind() {
    const signal=this.lifetime.signal;
    this.root.addEventListener('click',e=>{
      const hit=(e.target as Element).closest<HTMLButtonElement>('button');if(!hit)return;
      const action=hit.dataset.telAction;
      if(action==='exit')this.options.onExit();
      else if(action==='restart')this.restart();
      else if(action==='pause'){this.manuallyPaused=!this.manuallyPaused;this.held.clear();this.renderHud();}
      else if(action==='next'){const index=TELE_SCENARIOS.findIndex(s=>s.id===this.scenario.id);this.chooseScenario(TELE_SCENARIOS[(index+1)%TELE_SCENARIOS.length].id);}
      else if(action==='camera')this.setView(this.view==='fork'?'yard':'fork');
      else if(action==='pallet'){this.interact();}
      else if(hit.dataset.telHold&&e.detail===0){this.step(hit.dataset.telHold,.2);}
    },{signal});
    this.root.addEventListener('change',e=>{const el=e.target as HTMLSelectElement;if(el.matches('[data-tel-scenario]'))this.chooseScenario(el.value);if(el.matches('[data-tel-view]'))this.setView(el.value as typeof this.view);},{signal});
    this.root.addEventListener('pointerdown',e=>{
      const hit=(e.target as Element).closest<HTMLButtonElement>('[data-tel-hold]');
      const act=hit?.dataset.telHold;if(!hit||!act||hit.disabled||e.button!==0)return;
      try{hit.setPointerCapture(e.pointerId);}catch{/* capture is optional */}
      this.step(act,.11);this.held.set(e.pointerId,act);
    },{signal});
    for(const event of ['pointerup','pointercancel','lostpointercapture'] as const)window.addEventListener(event,e=>this.held.delete(e.pointerId),{signal});
    window.addEventListener('blur',()=>this.held.clear(),{signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.held.clear();},{signal});
    window.addEventListener('keydown',e=>{
      if((e.target as Element|null)?.matches('select,input'))return;
      if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat){this.manuallyPaused=!this.manuallyPaused;this.held.clear();this.renderHud();}return;}
      const act=keys[e.code];
      if(act){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat){this.step(act,.10);this.validAt.set(e.code,performance.now()+210);this.held.set(e.code,act);}}
      if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)this.interact();}
    },{signal,capture:true});
    window.addEventListener('keyup',e=>{this.held.delete(e.code);this.validAt.delete(e.code);},{signal});
  }
  private field(sel:string){return this.root.querySelector<HTMLElement>(sel)!;}
  private setMessage(text:string){if(text)this.message=text;}
  private cue(c:'start'|'reach'|'target'|'return'){
    if(this.cuePlayed.has(c))return;
    this.cuePlayed.add(c);this.options.voice(c);
  }
  private setJob(next:Job) {
    const old=this.replay;
    this.replay=next;
    if(next.message&&next.message!==old.message)this.setMessage(next.message);
    if(next.phase==='complete'&&old.phase!=='complete'){markCrew('Telehandler');recordTeleProgress(this.scenario.id,this.elapsed);this.progress=readTeleProgress();this.updateChooser();}if(next.phase!==old.phase){this.held.clear();this.drawPending=true;}
    if(next.cue&&next.cue!==old.cue)this.cue(next.cue);
    if(next.pose!==old.pose){
      const dz=next.pose.z-old.pose.z;this.wheel-=dz/.53;
      if(Math.abs(dz)+Math.abs(next.pose.lift-old.pose.lift)+Math.abs(next.pose.extension-old.pose.extension)>1e-6)this.drawPending=true;
    }
    this.renderHud();
  }
  private interact(){if(!this.fleet||this.manuallyPaused)return;this.setJob(handlePallet(this.replay));if(this.replay.phase==='retract')this.root.focus({preventScroll:true});}
  private step(action:string,dt:number){
    if(!this.fleet||this.done||this.manuallyPaused||this.replay.phase==='complete')return;
    const v=steps[action];if(!v)return;
    const s=this.replay.pose;
    this.setJob(move(this.replay,{z:s.z+(v.z??0)*dt,lift:s.lift+(v.lift??0)*dt,extension:s.extension+(v.extension??0)*dt}));
  }
  private restart(){
    this.held.clear();this.options.stopVoice();this.cuePlayed.clear();this.replay=initialJob(this.scenario.id);this.manuallyPaused=false;this.elapsed=0;this.setMessage(this.replay.message);
    this.wheel=0;this.drawPending=true;if(this.fleet)this.cue('start');this.renderHud();
  }
  private updateChooser(){const select=this.root.querySelector<HTMLSelectElement>('[data-tel-scenario]')!;select.replaceChildren();for(const s of TELE_SCENARIOS){const o=document.createElement('option');o.value=s.id;o.textContent=(this.progress[s.id]?'✓ ':'')+s.title;select.append(o);}select.value=this.scenario.id;this.field('[data-tel-title]').textContent=this.scenario.title;this.field('[data-tel-progress]').textContent=Object.keys(this.progress).length+' / '+TELE_SCENARIOS.length+' complete';}
  private chooseScenario(id:string){const s=teleScenario(id);if(s.id===this.scenario.id)return;this.scenario=s;this.scenery.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();if(o.material instanceof T.Material&&![metal,floorMat,yellow,black,teal,blue,wood,lightWood,caseBlack,caseEdge].includes(o.material as T.MeshStandardMaterial))o.material.dispose();}});this.scenery.clear();this.pallet=new T.Group();this.buildYard();this.updateChooser();this.restart();this.setMessage(s.description);this.renderHud();}
  private setView(view:typeof this.view){this.view=view;this.field('[data-tel-cam]').textContent=view==='fork'?'FORK VIEW':view==='yard'?'YARD VIEW':view==='side'?'SIDE VIEW':'OVERHEAD';const b=this.root.querySelector<HTMLButtonElement>('[data-tel-action=camera]')!;b.textContent=view==='fork'?'Yard view':'Fork view';b.setAttribute('aria-pressed',String(view==='fork'));this.root.querySelector<HTMLSelectElement>('[data-tel-view]')!.value=view;this.drawPending=true;}
  private renderHud(){
    const p=this.replay.pose,s=socket(p), phase=this.replay.phase;
    this.field('[data-tel-phase]').textContent=titles[phase];
    this.field('[data-tel-hint]').textContent=hints[phase];
    this.field('[data-tel-angle]').textContent=p.lift.toFixed(0)+'°';
    this.field('[data-tel-reach]').textContent=Math.round(p.extension*100)+'%';
    this.field('[data-tel-clear]').textContent=phase==='carry'?(s.y-PALLET_BELOW_SOCKET>this.scenario.barrierTop+.035?'Above barrier':'Below barrier'):'—';
    if(this.lastDisplayed!==this.message){this.field('[data-tel-feedback]').textContent=this.message;this.lastDisplayed=this.message;}
    this.root.dataset.phase=phase;this.root.dataset.scenario=this.scenario.id;this.root.dataset.paused=String(this.manuallyPaused);
    this.root.dataset.ready=String(Boolean(this.fleet));
    this.root.dataset.pose=[p.z.toFixed(3),p.lift.toFixed(3),p.extension.toFixed(3)].join(',');
    const pallet=this.root.querySelector<HTMLButtonElement>('[data-tel-action="pallet"]')!;
    pallet.textContent=phase==='collect'?'Pick up pallet':'Set down pallet';
    pallet.disabled=!this.fleet||this.manuallyPaused||phase==='retract'||phase==='complete';
    const pause=this.root.querySelector<HTMLButtonElement>('[data-tel-action=pause]')!;pause.textContent=this.manuallyPaused?'▶ Resume':'Ⅱ Pause';pause.setAttribute('aria-pressed',String(this.manuallyPaused));pause.setAttribute('aria-label',this.manuallyPaused?'Resume telehandler':'Pause telehandler');this.field('[data-tel-time]').textContent=Math.floor(this.elapsed/60)+':'+String(Math.floor(this.elapsed%60)).padStart(2,'0')+(this.progress[this.scenario.id]?' · best '+Math.round(this.progress[this.scenario.id].best)+'s':'');this.field('[data-tel-action=next]').hidden=phase!=='complete';
    for(const button of this.root.querySelectorAll<HTMLButtonElement>('[data-tel-hold]'))button.disabled=!this.fleet||this.manuallyPaused||phase==='complete';
  }
  private buildYard(){
    const g=this.scenery,c=this.scenario;
    this.scene.background=new T.Color(c.surface==='night'?0x15233c:c.surface==='field'?0xb7dcf2:0xabc3d2);
    box(g,42,.13,49,0,-.09,3,c.surface==='field'?mat(0x77875d):floorMat);
    for(const x of [-1.42,1.42]) {
      for(let z=-3;z<11;z+=.8)box(g,.046,.006,.52,x,0,z,yellow);
      box(g,.06,.008,1.32,x,0,c.stop-.08,mat(0xffe46b));
    }
    box(g,2.94,.009,.13,0,.003,c.stop,yellow);
    for(const x of [-1.27,1.27]){
      box(g,.08,.072,.08,x,.041,c.pickup,teal);
      box(g,.08,.072,.08,x,.041,c.target,blue);
    }
    box(g,2.94,c.barrierTop,.46,0,c.barrierTop/2,c.barrier,metal);
    box(g,3.04,.063,.51,0,c.barrierTop-.032,c.barrier,yellow);
    for(let i=-6;i<=6;i++) box(g,.102,.060,.025,i*.22,.53,c.barrier-BARRIER_HALF-.006,i%2?yellow:black);
    for(const x of [-1.34,1.34]) box(g,.25,.14,.72,x,.07,c.barrier,metal);
    box(g,2.23,c.targetTop,.96,0,c.targetTop/2,c.target,metal);
    box(g,2.34,.068,1.38,0,c.targetTop-.034,c.target,blue);
    box(g,1.25,.006,.78,-.16,c.targetTop+.004,c.target,teal);
    for(const x of [-.96,.79]) for(const z of [c.target-.46,c.target+.46])box(g,.14,.16,.14,x,c.targetTop+.075,z,yellow);
    for(const x of [-3.4,3.4])for(let z=-4;z<14;z+=2){
      box(g,.10,1.37,.10,x,.685,z,metal);
      box(g,.04,.056,1.98,x,1.32,z+.98,metal);
      box(g,.04,.052,1.98,x,.52,z+.98,metal);
    }
    box(g,.75,1.03,12,-5.45,.52,3,mat(0x4f6770));
    for(let z=-2;z<=8;z+=2.5){
      box(g,1.25,1.1,1.95,5.7,.56,z,z%2?mat(0x4f7480):mat(0x577d91));
      for(let k=0;k<4;k++)box(g,.018,.88,.025,5.065,.54,z-.65+.4*k,metal);
    }
    if(c.surface==='field'){
      for(let i=-2;i<12;i++)box(g,3.2,.018,.94,0,-.009,i,mat(0x7b8184));
      for(const [x,z,color] of [[-7,6,0xf5cc57],[7,8,0x7caee0],[-7,12,0xc96b4b]] as [number,number,number][]){const roof=new T.Mesh(new T.ConeGeometry(2.1,1.25,4),mat(color));roof.rotation.y=Math.PI/4;roof.position.set(x,3.1,z);g.add(roof);box(g,2.7,2.45,2.7,x,1.2,z,mat(0xe0ded1));}
    }else if(c.surface==='arena'){box(g,20,8,.24,0,4,13,mat(0x586b84));for(const x of [-8,-4,0,4,8])box(g,.25,8,.25,x,4,12.8,metal);}
    else if(c.surface==='night'){for(const x of [-5,5]){box(g,.14,5,.14,x,2.5,8,metal);box(g,1.1,.27,.25,x,4.8,8,yellow);const lamp=new T.PointLight(0xffe4aa,30,16);lamp.position.set(x,4.6,8);g.add(lamp);}}
    const p=this.pallet;g.add(p);
    for(const x of [-.34,0,.34])box(p,.13,.10,.82,x,.050,0,wood);
    for(let z=-.36;z<=.38;z+=.18)box(p,.96,.04,.14,0,.116,z,lightWood);
    if(c.cargo==='trackway'){for(let i=0;i<5;i++)box(p,.94,.083,.80,0,.17+i*.083,0,mat(i%2?0x55616a:0x73818b));for(const x of [-.39,.39])for(const z of [-.32,.32])box(p,.07,.5,.055,x,.36,z,yellow);return;}
    if(c.cargo==='ballast'){for(const x of [-.24,.24])box(p,.43,.45,.65,x,.36,0,mat(0xa8a7a3));for(const x of [-.24,.24])box(p,.14,.05,.14,x,.60,0,metal);return;}
    box(p,.83,.61,.65,0,.445,0,c.cargo==='rack'?mat(0x24364b):caseBlack);
    for(const x of [-.421,.421])for(const z of [-.329,.329])box(p,.035,.616,.035,x,.45,z,caseEdge);
    for(const x of [-.39,.39])box(p,.033,.026,.62,x,.757,0,caseEdge);
    for(const z of [-.33,.33]){box(p,.80,.020,.028,0,.752,z,caseEdge);box(p,.80,.035,.033,0,.16,z,caseEdge);}
    for(const x of [-.25,.25]){box(p,.10,.12,.022,x,.45,-.33,caseEdge);box(p,.065,.035,.022,x,.45,-.346,caseBlack);}
    box(p,.17,.08,.016,0,.64,-.333,yellow);
  }
  private resize(){
    const w=Math.max(1,this.viewBox.clientWidth),h=Math.max(1,this.viewBox.clientHeight);
    this.renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));
    this.renderer.setSize(w,h,false);this.drawPending=true;
  }
  update(dt:number){
    if(this.done||document.hidden)return;
    if(!this.manuallyPaused&&this.fleet&&this.replay.phase!=='complete'){this.elapsed+=dt;this.field('[data-tel-time]').textContent=Math.floor(this.elapsed/60)+':'+String(Math.floor(this.elapsed%60)).padStart(2,'0')+' · par '+this.scenario.par+'s';}
    if(!this.manuallyPaused&&this.held.size){const now=performance.now();for(const a of new Set([...this.held].filter(([k])=>typeof k==='number'||now>=(this.validAt.get(k)??0)).map(([,a])=>a)))this.step(a,dt);}
    if(!this.drawPending)return;
    this.drawPending=false;
    const job=this.replay,p=job.pose,s=socket(p),c=this.scenario;
    if(this.fleet){
      const fleet=this.fleet,angle=p.lift*Math.PI/180;
      fleet.root.position.z=p.z;
      fleet.rotate('BoomElevation','x',-angle);
      for(let i=0;i<2;i++)fleet.translate('Extension_'+i,'z',2.326*p.extension);
      fleet.rotate('AttachmentTilt','x',angle);
      for(const wheel of fleet.wheels)fleet.rotate(wheel.wheel.name,'x',this.wheel);
    }
    this.pallet.position.set(-.16,job.phase==='collect'?.006:job.phase==='carry'?s.y-PALLET_BELOW_SOCKET:c.targetTop,job.phase==='collect'?c.pickup:job.phase==='carry'?s.z:c.target);
    const a=this.viewBox.clientWidth/Math.max(1,this.viewBox.clientHeight);
    this.camera.up.set(0,1,0);
    if(this.view==='yard'){
      this.camera.position.set(13,11,-4.4);this.camera.lookAt(0,.75,3.3);
    }else if(this.view==='fork'){
      this.camera.position.set(5.5,Math.max(3.6,s.y+2.1),s.z-2.5);this.camera.lookAt(-.15,Math.max(.75,s.y*.6),s.z+.58);
    }else if(this.view==='side'){this.camera.position.set(12,4.4,3.2);this.camera.lookAt(0,1.3,3.2);}
    else{this.camera.position.set(0,18,3.4);this.camera.up.set(0,0,-1);this.camera.lookAt(0,0,3.4);}

    const wide=this.view==='fork'?3.05:7.4;
    const hh=Math.max(this.view==='fork'?2.05:4.4,wide/Math.max(a,.4));
    this.camera.left=-hh*a;this.camera.right=hh*a;this.camera.top=hh;this.camera.bottom=-hh;
    this.camera.near=.08;this.camera.far=95;this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene,this.camera);
  }
  destroy(){
    if(this.done)return;this.done=true;this.lifetime.abort();this.observers.disconnect();this.held.clear();this.options.stopVoice();this.fleet?.dispose();
    this.yard.traverse(node=>{const mesh=node as T.Mesh;if(mesh.isMesh){mesh.geometry.dispose();}});
    // Materials declared above are shared between side-job instances.
    this.yard.traverse(node=>{const mesh=node as T.Mesh;if(mesh.isMesh&&mesh.material instanceof T.Material&&![metal,floorMat,yellow,black,teal,blue,wood,lightWood,caseBlack,caseEdge].includes(mesh.material as T.MeshStandardMaterial))mesh.material.dispose();});
    this.renderer.dispose();this.root.remove();
  }
}


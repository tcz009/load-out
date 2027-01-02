import {siteLit} from '../render/day-look/site-lit';
import {markCrew} from '../venues/creative-career';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {loadFleetGlb,type FleetGlb} from '../render/fleet-glb';
import {KIT_COMPONENT_THUMBNAILS} from '../truss/kit-bench';
import {FESTIVAL_THUMBNAILS} from '../festival/festival-kit';
import {type AudioEngine} from '../game/audio';
import {kitFamilyOf} from '../ui/audio-mapping';
import {DIESEL_PLANT,ELECTRIC_PLANT,JobSound,MachineSound,SpeedReader} from '../game/job-sound';
import {type VenueSpec,type VenueFamily,seedVenue,randomVenueSeed} from './venue-plan';
import {VenueScene} from './venue-scene';
import './venue-job.css';
import {clearOf,frameTo,watchView} from './clear-view';
import {keepPicture} from '../render/keep-picture';
import {PanelGlass} from './panel-glass';
const KEY='loadout.venue-takeover.v1';
type Receipt={family:VenueFamily;seed:number;step:number};
type Saves={active?:Receipt;layouts:Receipt[]};
const validFamily=(v:unknown):v is VenueFamily=>v==='stadium'||v==='park'||v==='field'||v==='arena'||v==='expo';
export function readVenueSaves():Saves{try{const data=JSON.parse(localStorage.getItem(KEY)||'null');if(data&&Array.isArray(data.layouts)){const layouts=data.layouts.filter((r:Receipt)=>validFamily(r.family)&&Number.isInteger(r.seed)&&Number.isInteger(r.step)&&r.step>=0);return {active:layouts.find((r:Receipt)=>r.family===data.active?.family&&r.seed===data.active?.seed),layouts};}}catch{/* invalid storage */}return {layouts:[]};}
function saveVenue(receipt:Receipt){const data=readVenueSaves();try{localStorage.setItem(KEY,JSON.stringify({active:receipt,layouts:[receipt,...data.layouts.filter(r=>!(r.family===receipt.family&&r.seed===receipt.seed))].slice(0,20)}));}catch{/* optional storage */}}
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const names:Record<string,string>={stadium:'Stadium',park:'Park',field:'Festival field',arena:'Indoor arena',expo:'Exhibition hall'};
const cueFor:Record<string,string>={Ground:'gaffer.festival.ground','Load-in':'gaffer.festival.unload',Stage:'gaffer.festival.stage',Production:'gaffer.festival.production',Backline:'gaffer.festival.backline',Power:'gaffer.power.routes',Barriers:'gaffer.festival.mojo',Show:'gaffer.power.check',Perimeter:'gaffer.festival.perimeter','Second stage':'gaffer.festival.lounge'};
const label=(id:string)=>id.replace(/^(festival-|flooring-|site-|band-|power-)/,'').replaceAll('-',' ').replaceAll('_',' ').replace(/^./,x=>x.toUpperCase());
const thumbnail=(id:string)=>KIT_COMPONENT_THUMBNAILS[id]??FESTIVAL_THUMBNAILS[id];
export interface VenueOptions{onExit:()=>void;onChange:(seed:number,family:VenueFamily)=>void;onFollowspot:()=>void;onShow:()=>void;}
export class VenueTakeover{
 readonly root:HTMLElement;readonly spec:VenueSpec;
 private readonly scene=new T.Scene();private readonly camera=new T.PerspectiveCamera(45,1,.1,360);private renderer:T.WebGLRenderer;private controls:OrbitControls;private view:HTMLElement;private visuals:VenueScene;
 private readonly world=new T.Group();private readonly abort=new AbortController();private observer:{disconnect():void};private raf=0;private last=0;private ready=false;private failed='';private step=0;private busyUntil=0;private holding=false;private warning='';private dirty=true;
 private marker:T.Mesh;private targetButton:HTMLButtonElement;private vehicles=new Map<string,FleetGlb>();private truck?:FleetGlb;private truckStock:T.Group[]=[];private cargo?:T.Group;private activeVehicle?:FleetGlb;private drivePosition=V();private driveMotion?:{t:number;from:T.Vector3;to:T.Vector3};private forkView=false;
 private cameraMotion?:{start:number;from:T.Vector3;to:T.Vector3;focusFrom:T.Vector3;focusTo:T.Vector3};private said=new Set<string>();
 private sound:JobSound;private engine?:MachineSound;private speed=new SpeedReader();private heardAt=V();
 constructor(host:HTMLElement,private readonly audio:AudioEngine,private readonly options:VenueOptions,seed?:number,family?:VenueFamily){
  this.sound=new JobSound(audio);
  const saved=readVenueSaves(),f=family??saved.active?.family??'stadium',s=seed??saved.active?.seed??20261222;this.spec=seedVenue(s,f);this.step=Math.min(this.spec.tasks.length,saved.layouts.find(r=>r.family===f&&r.seed===s)?.step??0);this.visuals=new VenueScene(this.spec);
  this.root=document.createElement('section');this.root.className='vt-job';this.root.setAttribute('data-testid','venue-takeover');
  this.root.innerHTML='<header class="vt-head"><div><small>LOAD OUT / EVENT TAKEOVER</small><h2 data-vt-title></h2><p data-vt-profile></p></div><button data-vt="exit" aria-label="Back to Home">Back</button></header><main class="vt-body"><div class="vt-view" data-testid="vt-view"><div class="vt-viewtag"><b data-vt-viewtag></b><small data-vt-seed></small></div></div><aside class="vt-panel"><div class="vt-phase"><small data-testid="vt-phase"></small><strong data-testid="vt-progress"></strong></div><div class="vt-bar"><i></i></div><h3 data-testid="vt-task"></h3><p data-testid="vt-note"></p><div class="vt-choices" data-testid="vt-choices"></div><div class="vt-drive" hidden><div class="vt-drive-text"><b>Deliver to the marked ring</b><small data-vt-distance></small></div><div class="vt-dpad"><button data-vt="drive" data-dir="up" aria-label="Drive forward">▲</button><div><button data-vt="drive" data-dir="left" aria-label="Drive left">◀</button><button data-vt="drive" data-dir="down" aria-label="Reverse">▼</button><button data-vt="drive" data-dir="right" aria-label="Drive right">▶</button></div></div></div><p class="vt-comms" data-testid="vt-comms" aria-live="polite"></p><div class="vt-views"><button data-vt="site">Venue</button><button data-vt="stage">Main stage</button><button data-vt="task">Task</button><button data-vt="forks" class="vt-fork-btn" hidden>Fork view</button></div><details class="vt-manifest"><summary>Build stock & venue settings</summary><p data-vt-stock></p><div class="vt-generator"><label>Venue family<select data-vt-family><option value="stadium">Stadium</option><option value="park">Park</option><option value="field">Festival field</option><option value="arena">Indoor arena</option><option value="expo">Exhibition hall</option></select></label><label>Seed<input type="number" data-vt-seed-input min="0" max="4294967295"></label><button data-vt="load">Open seed</button><button data-vt="generate">New layout ↻</button></div><small>Same seed = same venue. Your last 20 layouts keep their own progress.</small></details><div class="vt-footer"><button data-vt="restart">Restart this venue</button><button data-vt="exit">Save & leave</button></div></aside></main>';
  host.append(this.root);document.body.classList.add('has-vt-job');this.view=this.root.querySelector('.vt-view')!;new PanelGlass(this.root,{live:d=>d.ready==='true'&&d.finished!=='true',play:'.vt-choices,.vt-drive',words:'h3,p[data-testid=vt-note],.vt-comms'},this.abort.signal);
  this.root.querySelector('[data-vt-title]')!.textContent=this.spec.name;this.root.querySelector('[data-vt-profile]')!.textContent=names[f]+' · '+this.spec.profile;
  this.root.querySelector('[data-vt-viewtag]')!.textContent=this.spec.dual?'TWO-STAGE EVENT':this.spec.family==='expo'?'EXHIBITION BUILD':'MAIN EVENT BUILD';
  this.root.querySelector('[data-vt-seed]')!.textContent='VENUE '+this.spec.seed.toString().padStart(8,'0');
  (this.root.querySelector('[data-vt-family]') as HTMLSelectElement).value=f;(this.root.querySelector('[data-vt-seed-input]') as HTMLInputElement).value=String(s);
  this.root.querySelector('[data-vt-stock]')!.textContent=`${this.spec.width} × ${this.spec.length} m game site · ${this.spec.pitchSheets} floor sheets (${this.spec.flooringPallets} pallets) · ${this.spec.heavyMats} heavy mats · ${this.spec.tasks.reduce((a,t)=>a+t.parts.length,0)} component placements. ${this.spec.sideScreens?'Side LED screens.':''}`;
  this.renderer=new T.WebGLRenderer({antialias:!matchMedia('(max-width:760px)').matches,powerPreference:'high-performance',preserveDrawingBuffer:true/* drawn only when something changes: Safari may lose a picture that stands still */});keepPicture(this.renderer);siteLit(this.renderer,this.spec.family==='expo'?'hall':'outdoors',{throws:true,plain:this.spec.family==='expo',hour:()=>this.visuals?.dusk??0});this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.04;this.view.prepend(this.renderer.domElement);this.renderer.domElement.setAttribute('aria-label','3D generated venue');
  if(this.spec.family==='expo')this.root.querySelector('[data-vt=stage]')!.textContent='Show floor';this.scene.add(this.world);this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.enableDamping=true;this.controls.maxPolarAngle=Math.PI*.47;this.controls.minDistance=4;this.controls.maxDistance=220;this.controls.addEventListener('change',()=>this.dirty=true);this.controls.addEventListener('start',()=>{this.cameraMotion=undefined;this.forkView=false;});
  this.marker=new T.Mesh(new T.RingGeometry(.82,1.03,40),new T.MeshBasicMaterial({color:0xffda57,side:T.DoubleSide,depthWrite:false}));this.marker.rotation.x=-Math.PI/2;this.marker.visible=false;this.world.add(this.marker);
  this.targetButton=document.createElement('button');this.targetButton.dataset.vt='place';this.targetButton.dataset.testid='vt-target';this.targetButton.className='vt-target';this.targetButton.textContent='PLACE HERE';this.targetButton.hidden=true;this.view.append(this.targetButton);
  this.observer=watchView(this.view,()=>this.resize(),()=>{frameTo(this.camera,this.view,1.1);this.dirty=true;});this.resize();this.cameraTo('site',true);
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-vt]');if(!b||b.disabled)return;const a=b.dataset.vt;
   if(a==='exit'){this.store();this.options.onExit();return;}if(a==='site'||a==='stage'||a==='task'){this.cameraTo(a);return;}if(a==='forks'){this.forkView=!this.forkView;this.machineCamera();return;}
   if(a==='generate'||a==='load'){this.store();const f=(this.root.querySelector('[data-vt-family]') as HTMLSelectElement).value as VenueFamily;const input=Number((this.root.querySelector('[data-vt-seed-input]') as HTMLInputElement).value);this.options.onChange(a==='generate'?randomVenueSeed():Math.floor(Math.max(0,Math.min(0xffffffff,input||0))),f);return;}
   if(a==='restart'){this.restart();return;}if(a==='next-role'&&this.step===this.spec.tasks.length){this.options.onFollowspot();return;}
   if(a==='pick')this.pick(b.dataset.id??'');else if(a==='place')this.place();else if(a==='drive')this.drive(b.dataset.dir??'');else if(a==='confirm')this.confirm();
  },{signal:this.abort.signal});
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){this.store();this.options.onExit();return;}if(this.activeVehicle&&!(e.target as HTMLElement).closest('input,select,button')){const d=({ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'} as Record<string,string>)[e.key];if(d){e.preventDefault();this.drive(d);}}},{signal:this.abort.signal});
  this.placeBed();this.store();this.render();this.raf=requestAnimationFrame(this.tick);void this.init();
 }
 /** Working site until the doors open, then the crowd. An exhibition stays a hall. */
 private placeBed(){const f=this.spec.family;this.audio.setAmbience(this.finished&&f!=='expo'?'venue.festival':f==='stadium'||f==='arena'?'venue.arena':'venue.loading_bay',{fade:this.finished?2:.6,volume:.8});}
 private stopMachine(sound=true){this.engine?.stop(sound);this.engine=undefined;this.speed.reset();}
 private get task(){return this.spec.tasks[this.step];}
 private get finished(){return this.step===this.spec.tasks.length;}
 private async init(){try{
  await this.visuals.init(this.scene,this.renderer,()=>this.root.isConnected);if(!this.root.isConnected)return;
  this.visuals.setCheckpoint(this.step,true);
  for(const code of [...new Set(this.spec.tasks.flatMap(t=>t.drive?[t.drive.code]:[]))]){
   const f=await loadFleetGlb(code);if(!this.root.isConnected){f.dispose();return;}this.vehicles.set(code,f);f.root.visible=false;this.world.add(f.root);
  }
  this.truck=await loadFleetGlb('FB18');if(!this.root.isConnected){this.truck.dispose();return;}this.world.add(this.truck.root);
  const a=V(...this.spec.serviceStart),b=V(...this.spec.serviceEnd),forward=b.clone().sub(a).normalize(),side=V(forward.z,0,-forward.x);
  this.truck.root.position.copy(a).addScaledVector(side,-3.1).addScaledVector(forward,-4.8);this.truck.root.rotation.y=Math.atan2(forward.x,forward.z);
  const loads=['flooring-heavy-pallet-loaded','flooring-pedestrian-pallet-loaded'];for(const [i,id] of loads.entries()){const cargo=this.visuals.makeCarry(id);if(cargo){cargo.rotation.y=i===0?Math.PI/2:0;cargo.position.set(0,1.18,i===0?-2.25:-5.03);this.truck.root.add(cargo);this.truckStock.push(cargo);}}
  this.ready=true;this.root.dataset.visualKitReady='true';this.updateTruck();this.render();this.cameraTo(this.finished?'stage':this.step>0?'task':'site',true);
  if(this.finished)this.options.onShow();
 }catch(e){console.error('Venue kit could not load',e);this.failed='Unable to load the 3D venue. Save & leave, then reopen.';this.render();}}
 private updateTruck(){if(this.truck)this.truck.root.visible=this.step<=2;this.truckStock.forEach((s,i)=>s.visible=this.step<=i+1&&!(this.holding&&this.task?.drive&&this.step===i+1));}
 private store(){saveVenue({family:this.spec.family,seed:this.spec.seed,step:this.step});}
 private selectCue(){const phase=this.task?.phase;if(!phase||this.said.has(phase)||!cueFor[phase]||this.spec.family==='expo'&&phase==='Load-in')return;const d=this.audio.requestVoice([cueFor[phase]]);if(d){this.said.add(phase);this.root.querySelector('[data-testid=vt-comms]')!.textContent=d.caption;}}
 private pick(id:string){if(!this.ready||this.holding||this.finished||this.busyUntil)return;const task=this.task;if(id!==task.kitId){this.warning='Wrong kit, mate. Check the task and pick the matching equipment.';this.audio.play('invalid');this.render();return;}
  if(this.warning)this.root.querySelector('[data-testid=vt-comms]')!.textContent='';this.warning='';this.holding=true;this.audio.play('pickup');this.marker.position.set(...task.target);this.marker.position.y+=.1;this.marker.visible=true;this.selectCue();
  if(task.drive){const vehicle=this.vehicles.get(task.drive.code)!;this.activeVehicle=vehicle;vehicle.root.visible=true;vehicle.root.position.set(...task.drive.start);this.drivePosition.copy(vehicle.root.position);this.stopMachine(false);this.heardAt.copy(vehicle.root.position);this.engine=new MachineSound(this.audio,task.drive.code.startsWith('E')?ELECTRIC_PLANT:DIESEL_PLANT,.85);this.engine.start();this.sound.hit('machine.forks_in',.7);const dir=V(...task.drive.target).sub(V(...task.drive.start)).normalize();vehicle.root.rotation.y=Math.atan2(dir.x,dir.z);const socket=vehicle.node('ForkSocket');this.cargo=this.visuals.makeCarry(task.drive.cargoId);if(this.cargo&&socket){this.cargo.position.set(0,-.06,0);socket.add(this.cargo);}this.forkView=false;this.machineCamera(true);this.updateTruck();}
  else this.cameraTo('task');this.render();}
 private drive(dir:string){if(!this.activeVehicle||!this.task.drive||this.driveMotion)return;const data=this.task.drive,start=V(...data.start),target=V(...data.target),forward=target.clone().sub(start).normalize(),side=V(forward.z,0,-forward.x),old=this.activeVehicle.root.position.clone();
  const from=old.clone().sub(start),u=from.dot(forward),v=from.dot(side),step=1.6,newU=T.MathUtils.clamp(u+(dir==='up'?step:dir==='down'?-step:0),-.6,start.distanceTo(target)+.8),newV=T.MathUtils.clamp(v+(dir==='left'?-step:dir==='right'?step:0),-1.8,1.8);
  const to=start.clone().addScaledVector(forward,newU).addScaledVector(side,newV);if(to.distanceTo(old)<.01)return;
  const d=to.clone().sub(old);if(dir!=='down')this.activeVehicle.root.rotation.y=Math.atan2(d.x,d.z);
  this.driveMotion={t:0,from:old,to};this.audio.play('click');this.dirty=true;this.render();}
 private nearTarget(){return !this.task?.drive||!!this.activeVehicle&&this.activeVehicle.root.position.distanceTo(V(...this.task.drive.target))<=1.22&&!this.driveMotion;}
 private place(){if(!this.holding||!this.nearTarget()||this.finished)return;this.holding=false;if(this.engine){this.stopMachine();this.sound.hit('machine.forks_out',.75);}if(this.cargo){this.cargo.removeFromParent();this.cargo=undefined;}if(this.activeVehicle){this.activeVehicle.root.visible=false;this.activeVehicle=undefined;}this.marker.visible=false;this.targetButton.hidden=true;const placed=this.task;this.step++;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,pieces=placed.parts.length;this.sound.build(kitFamilyOf(placed.parts[0]?.id??placed.kitId??''),reduced?1:pieces,Math.min(.92,.05*pieces),reduced?0:.22);this.visuals.setCheckpoint(this.step,reduced);this.busyUntil=performance.now()+(reduced?180:1100);this.store();this.updateTruck();this.selectCue();this.render();}
 private confirm(){if(!this.ready||this.finished||this.busyUntil||this.task.kitId)return;if(this.task.phase==='Show'){if(this.spec.family==='expo')markCrew('Exhibition');this.step++;this.store();this.visuals.setCheckpoint(this.step,true);this.audio.play('complete');this.placeBed();if(this.spec.family!=='expo')this.sound.cheer();this.options.onShow();this.cameraTo('stage');this.warning=this.spec.family==='expo'?'Exhibition open. Every stand is ready.':'Show ready. The venue you built is running.';this.render();}else{this.step++;this.visuals.setCheckpoint(this.step,true);this.audio.play('click');this.store();this.selectCue();this.render();}}
 private restart(){if(!this.ready)return;this.stopMachine(false);this.sound.hush();if(this.cargo){this.cargo.removeFromParent();this.cargo=undefined;}for(const f of this.vehicles.values())f.root.visible=false;this.driveMotion=undefined;this.activeVehicle=undefined;this.holding=false;this.marker.visible=false;this.targetButton.hidden=true;this.step=0;this.placeBed();this.said.clear();this.warning='';this.root.querySelector('[data-testid=vt-comms]')!.textContent='';this.busyUntil=0;this.visuals.setCheckpoint(0,true);this.updateTruck();this.store();this.cameraTo('site',true);this.render();}
 private resize(){const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;frameTo(this.camera,this.view,1.1);this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.15));this.renderer.setSize(w,h,false);this.dirty=true;}
 private cameraTo(mode:string,instant=false){instant=instant||matchMedia('(prefers-reduced-motion: reduce)').matches;if(this.activeVehicle&&mode==='task'){this.machineCamera(instant);return;}this.forkView=false;let focus=V(0,2,0),dest=V(this.spec.width*.9,this.spec.length*.66,this.spec.length*.72);
  const yaw=this.spec.stageYaw,around=(x:number,y:number,z:number)=>V(Math.cos(yaw)*x+Math.sin(yaw)*z,y,-Math.sin(yaw)*x+Math.cos(yaw)*z);
  if(mode==='stage'){if(this.spec.family==='expo'){focus=V(0,1,0);dest=focus.clone().add(V(18,15,22));}else{focus=V(...this.spec.stageCenter).add(around(0,4,4));dest=focus.clone().add(around(25,23,34));}}
  else if(mode==='task'&&this.task){focus=V(...this.task.target);focus.y+=1.4;dest=focus.clone().add(around(14,14,18));}
  if(this.camera.aspect<1.1)dest.sub(focus).multiplyScalar(mode==='site'?1.25:1.13).add(focus);
  this.controls.minDistance=mode==='site'?10:4;if(instant){this.camera.position.copy(dest);this.controls.target.copy(focus);this.controls.update();this.cameraMotion=undefined;}else this.cameraMotion={start:performance.now(),from:this.camera.position.clone(),to:dest,focusFrom:this.controls.target.clone(),focusTo:focus};this.dirty=true;}
 private machineCamera(instant=false){if(!this.activeVehicle)return;const root=this.activeVehicle.root,forward=V(0,0,1).applyQuaternion(root.quaternion),side=V(1,0,0).applyQuaternion(root.quaternion);
  const focus=root.position.clone().addScaledVector(forward,this.forkView?2.1:1.5).add(V(0,.8,0));const dest=root.position.clone().addScaledVector(forward,this.forkView?-1.1:-5.4).addScaledVector(side,this.forkView?2.4:2.9).add(V(0,this.forkView?2.7:4.6,0));this.controls.minDistance=2;
  if(instant){this.camera.position.copy(dest);this.controls.target.copy(focus);this.controls.update();this.cameraMotion=undefined;}else this.cameraMotion={start:performance.now(),from:this.camera.position.clone(),to:dest,focusFrom:this.controls.target.clone(),focusTo:focus};this.dirty=true;}
 private render(){const task=this.task;this.root.dataset.ready=String(this.ready);this.root.dataset.busy=String(!!this.busyUntil);this.root.dataset.seed=String(this.spec.seed);this.root.dataset.family=this.spec.family;this.root.dataset.step=String(this.step);this.root.dataset.finished=String(this.finished);this.root.dataset.holding=String(this.holding);this.root.dataset.phase=task?.phase??'Complete';this.root.dataset.target=task?.target.join(',')??'';this.root.dataset.near=String(this.nearTarget());this.root.dataset.total=String(this.spec.tasks.length);
  this.root.querySelector('[data-testid=vt-phase]')!.textContent=task?task.phase.toUpperCase():'SHOW READY';this.root.querySelector('[data-testid=vt-progress]')!.textContent=this.step+' / '+this.spec.tasks.length;
  (this.root.querySelector('.vt-bar i') as HTMLElement).style.width=(100*this.step/this.spec.tasks.length)+'%';
  this.root.querySelector('[data-testid=vt-task]')!.textContent=task?.label??(this.spec.family==='expo'?'Exhibition is open':'The event is alive');
  this.root.querySelector('[data-testid=vt-note]')!.textContent=this.failed||(!this.ready?'Loading registered 3D kit and venue…':task?task.note:'Your whole setup is powered, the venue is built and the show is running.');
  if(this.warning)this.root.querySelector('[data-testid=vt-comms]')!.textContent=this.warning;
  const choices=this.root.querySelector('.vt-choices')!;choices.replaceChildren();
  const button=(a:string,name:string,id?:string,image?:string)=>{const b=document.createElement('button');b.type='button';b.dataset.vt=a;if(id)b.dataset.id=id;if(image){const img=document.createElement('img');img.src=image;img.alt='';b.append(img);}const text=document.createElement('span');text.textContent=name;b.append(text);choices.append(b);};
  if(this.ready&&!this.failed){
   if(this.finished){if(this.spec.family==='expo'){button('generate','Generate another exhibition');}else button('next-role','Run Followspot Operator');}
   // Tick clears the placement cooldown before presenting an actionable button.
   // Otherwise its follow-up render can detach a visible Power On button mid-click.
   else if(this.busyUntil){const p=document.createElement('p');p.textContent='Crew placing every component…';choices.append(p);}
   else if(!task.kitId){button('confirm',task.phase==='Show'?'POWER ON · SHOWTIME':'Confirm site plan');}
   else if(!this.holding){const candidates=[task.kitId,...[...new Set(this.spec.tasks.map(t=>t.kitId).filter((x):x is string=>!!x&&x!==task.kitId))].slice(this.step%8,this.step%8+2)];for(const id of candidates.sort())button('pick',label(id),id,thumbnail(id));}
   else if(this.holding){const p=document.createElement('p');p.textContent=this.activeVehicle?'Drive to the landing ring.':'Kit selected · tap PLACE HERE in the 3D view.';choices.append(p);}
  }
  const drive=this.root.querySelector<HTMLElement>('.vt-drive')!;drive.hidden=!this.activeVehicle;const fork=this.root.querySelector<HTMLButtonElement>('.vt-fork-btn')!;fork.hidden=!this.activeVehicle;fork.textContent=this.forkView?'Follow view':'Fork view';
  this.root.querySelector('[data-vt-distance]')!.textContent=this.activeVehicle?Math.max(0,this.activeVehicle.root.position.distanceTo(V(...task.drive!.target))).toFixed(1)+' m remaining':'';
  for(const b of drive.querySelectorAll('button'))b.disabled=!!this.driveMotion;
  this.targetButton.hidden=!this.holding||!this.nearTarget();this.dirty=true;}
 private tick=()=>{if(!this.root.isConnected)return;this.raf=requestAnimationFrame(this.tick);const now=performance.now(),dt=Math.min(.15,Math.max(0,(now-this.last)/1000));if(now-this.last<30)return;this.last=now;if(!this.ready)return;
  const moving=this.driveMotion;if(moving&&this.activeVehicle){const m=moving;m.t+=dt;const a=Math.min(1,m.t/.24);this.activeVehicle.root.position.lerpVectors(m.from,m.to,a*a*(3-2*a));for(const n of ['Wheel_BL','Wheel_BR','Wheel_FL','Wheel_FR'])this.activeVehicle.rotate(n,'x',m.t*6);this.machineCamera(true);if(a>=1){this.driveMotion=undefined;this.render();}this.dirty=true;}
  if(this.engine&&this.activeVehicle){const at=this.activeVehicle.root.position,d=at.clone().sub(this.heardAt);this.heardAt.copy(at);const ahead=d.dot(V(0,0,1).applyQuaternion(this.activeVehicle.root.quaternion));this.engine.drive(dt,this.speed.read(dt,ahead),6.7);}
  if(this.cameraMotion){const m=this.cameraMotion,a=Math.min(1,(now-m.start)/500),e=a*a*(3-2*a);this.camera.position.lerpVectors(m.from,m.to,e);this.controls.target.lerpVectors(m.focusFrom,m.focusTo,e);if(a===1)this.cameraMotion=undefined;this.dirty=true;}
  if(this.busyUntil&&now>=this.busyUntil){this.busyUntil=0;this.render();}
  if(this.visuals.tick(this.scene,dt,now/1000,this.finished))this.dirty=true;this.controls.update();this.camera.updateMatrixWorld(true);if(this.visuals.updateCutaway(this.camera.position))this.dirty=true;
  if(this.marker.visible){const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;this.marker.scale.setScalar(reduced?1:1+.08*Math.sin(now/150));const p=this.marker.position.clone();p.y+=.5;p.project(this.camera);const c=clearOf(this.view);this.targetButton.style.left=Math.max(c.x+c.w*.16,Math.min(c.x+c.w*.84,(p.x*.5+.5)*this.view.clientWidth))+'px';this.targetButton.style.top=Math.max(c.y+c.h*.14,Math.min(c.y+c.h*.9,(-p.y*.5+.5)*this.view.clientHeight))+'px';this.targetButton.hidden=!this.nearTarget();if(!reduced)this.dirty=true;}
  if(this.dirty){this.renderer.render(this.scene,this.camera);this.dirty=false;}
 };
 destroy(){cancelAnimationFrame(this.raf);this.stopMachine(false);this.sound.dispose();this.abort.abort();this.observer.disconnect();this.controls.dispose();this.cargo?.removeFromParent();for(const f of this.vehicles.values())f.dispose();for(const c of this.truckStock)c.removeFromParent();this.truck?.dispose();this.visuals.dispose();this.marker.geometry.dispose();(this.marker.material as T.Material).dispose();this.renderer.dispose();this.renderer.forceContextLoss();document.body.classList.remove('has-vt-job');this.root.remove();}
}

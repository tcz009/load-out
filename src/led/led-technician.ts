import {onResize} from '../render/on-resize';
import {siteLit} from '../render/day-look/site-lit';
import {markCrew} from '../venues/creative-career';
import * as T from 'three';
import {keepPicture} from '../render/keep-picture';
import { addBox } from '../forklift/forklift-rigs';
import { instantiateEquipment } from '../render/equipment-models';
import { kitModel,loadKitModels } from '../truss/kit-models';
import { LED_RIG_PARTS,rigSteps,rigCabinetOrder,type LedRigMode } from './led-rigging-kit';
import { buildBlueprintInspectionModel } from '../truss/scene';
import { buildLedStageFrame } from './led-stage-frame';
import { blueprintKitAsset,type KitModelId } from '../truss/kit-bench';
import { human,pose } from '../barrier/barrier-shift';
import {JobSound,SPEECH_CONTACT} from '../game/job-sound';
import {kitFamilyOf} from '../ui/audio-mapping';
import type { AudioEngine } from '../game/audio';
import './led-technician.css';
import {LED_CONTRACTS,newContract,contractStep,correctMappings,feedPlan,activeFault,routeCount,readLedProgress,recordLedProgress,ledUnlocked,type LedContractId,type ContractState,type ContractAction} from './led-contracts';
const CHAINS=[[0,1,2,3,7,6,5,4],[4,5,6,7,3,2,1,0]];
type Phase='support'|'build'|'turn'|'link'|'power'|'start'|'diagnose'|'isolate'|'swap'|'retest'|'confirm'|'ready'|'contract';
type Tile={root:T.Group;face:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>;mat:T.MeshBasicMaterial;index:number;label:string;art?:T.Group};
type Move={t:number;length:number;frame:(u:number)=>void;done:()=>void};
const scenarios=[{fault:5,label:'No signal',kind:'dead'},{fault:2,label:'Wrong colours',kind:'colour'},{fault:7,label:'Corrupted signal',kind:'bands'},{fault:0,label:'No signal',kind:'dead'}] as const;
const GAP=1.12, SPARE=new T.Vector3(3.72,.55,1.70), HOLD=new T.Vector3(-3.68,.55,1.7);
const pos=(i:number)=>new T.Vector3((i%4-1.5)*GAP,1.17+Math.floor((7-i)/4)*GAP,-1.53);
const ease=(u:number)=>u*u*(3-2*u);
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const label=(i:number)=>(i<4?'A':'B')+((i%4)+1);
function normalized(g:T.Group,w:number){
 const b=new T.Box3().setFromObject(g),s=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3());const wrap=new T.Group();
 g.position.sub(new T.Vector3(c.x,b.min.y,c.z));wrap.add(g);wrap.scale.setScalar(w/Math.max(.001,s.x,s.z));return wrap;
}
function fittedTruss(id:string,dims:[number,number,number],at:[number,number,number],rotation:[number,number,number]=[0,0,0]){
 const art=buildBlueprintInspectionModel(id);art.rotation.set(...rotation,'YXZ');
 const bounds=new T.Box3().setFromObject(art),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
 art.position.sub(center);const wrap=new T.Group();wrap.add(art);
 wrap.scale.set(dims[0]/size.x,dims[1]/size.y,dims[2]/size.z);wrap.position.set(...at);return wrap;
}
function cabinet(i:number):Tile{
 const root=new T.Group();root.name='LED cabinet '+label(i);
 const original=kitModel('led-cabinet-500');
 if(original){
  const art=original.clone(true),bounds=new T.Box3().setFromObject(art),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  const wrap=new T.Group();art.position.sub(center);wrap.add(art);wrap.scale.setScalar(1.105/size.x);root.add(wrap);
  const mat=new T.MeshBasicMaterial({color:'#192331'});
  const face=new T.Mesh(new T.PlaneGeometry(1.105,1.105),mat);face.position.z=new T.Box3().setFromObject(wrap).max.z+.003;root.add(face);
  return {root,face,mat,index:i,label:label(i),art:wrap};
 }
 addBox(root,[1.105,1.105,.17],[0,0,0],'#14202d',{metal:.3});
 // Rear detail, connectors and handles visually distinguish the wiring view.
 addBox(root,[.75,.75,.035],[0,0,-.104],'#263c49',{metal:.25});
 for(const x of [-.39,.39]){addBox(root,[.08,.37,.055],[x,0,-.12],'#121f2a');addBox(root,[.06,.24,.07],[x,0,-.17],'#8799a2',{metal:.55});}
 for(const x of [-.16,.16]){addBox(root,[.17,.12,.065],[x,.17,-.127],'#182330');addBox(root,[.075,.066,.04],[x,.17,-.172],'#46afd3');addBox(root,[.13,.10,.035],[x,-.19,-.127],'#e5b04e');}
 for(const x of [-.53,.53])for(const y of [-.51,.51])addBox(root,[.045,.078,.04],[x,y,.098],'#46535d',{metal:.6});
 const mat=new T.MeshBasicMaterial({color:'#192331'});const face=new T.Mesh(new T.PlaneGeometry(1.105,1.105),mat);face.position.z=.125;root.add(face);
 return {root,face,mat,index:i,label:label(i)};
}
function testPattern(fault:'healthy'|'colour'|'bands'){
 const cv=document.createElement('canvas');cv.width=cv.height=256;const c=cv.getContext('2d')!;
 const colors=fault==='colour'?['#ac2e8a','#ff9d31','#bf71f7','#f8e883']:fault==='bands'?['#5bab5a','#242840','#5bab5a','#242840']:['#e64a58','#62c98b','#4786e8','#f8d663'];
 for(let i=0;i<4;i++){c.fillStyle=colors[i];c.fillRect(0,i*64,256,64);}
 // Pixel grid, centre registration marks and a white reference cross.
 c.globalAlpha=.13;c.fillStyle='#0d172c';for(let x=0;x<256;x+=8)c.fillRect(x,0,1,256);for(let y=0;y<256;y+=8)c.fillRect(0,y,256,1);c.globalAlpha=1;
 if(fault!=='bands'){c.strokeStyle='#f4f4ee';c.lineWidth=5;c.strokeRect(8,8,240,240);c.beginPath();c.moveTo(118,128);c.lineTo(138,128);c.moveTo(128,118);c.lineTo(128,138);c.stroke();}
 else {c.fillStyle='#121d31';c.fillRect(0,108,256,48);c.fillStyle='#ff3a64';c.fillRect(24,122,177,20);}
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;return tex;
}
export class LedTechnician{
 readonly root:HTMLElement;
 private scene=new T.Scene();
 private cam=new T.OrthographicCamera(-5,5,5,-5,.1,70);
 private renderer:T.WebGLRenderer;
 private view:HTMLElement;
 private pinsRoot:HTMLElement;
 private controls:HTMLElement;
 private observer:ResizeObserver;
 private abort=new AbortController();
 private tiles:Tile[]=[];
 private spare=cabinet(8);
 private retired:Tile|null=null;
 private scenario=0;
 private phase:Phase='build';
 private get buildOrder(){return rigCabinetOrder(this.rigMode);}
 private get supportSteps(){return rigSteps(this.rigMode);}
 private supportCount=0;private fitted:T.Group[]=[];private supportCurrent?:T.Group;private supportGhost?:T.LineSegments;
 private buildCount=0;private links=0;private layout=0;private mode:'build'|'fault'|'contract'='build';
 private contract:ContractState|null=null;
 private contractProgress=readLedProgress();
 private contractMaps:T.CanvasTexture[]=[];
 private contractCableSignature='';
 private contractResult=false;
 private angle=0;private ghosts:T.LineSegments[]=[];private cables:T.Mesh[]=[];private connectors:T.Mesh[]=[];
 private plan:HTMLElement;
 private warning='';
 private selected=-1;
 private faults=0;
 private motion?:Move;
 private tech=human('#d9e547','#b88861',true);
 private healthy=testPattern('healthy');
 private wrong=testPattern('colour');
 private banded=testPattern('bands');
 private logoMaps:T.Texture[]=[];
 private shared:T.Object3D[]=[];
 private pins:HTMLButtonElement[]=[];
 private lights:T.Mesh[]=[];
 private spotSounds:HTMLAudioElement[]=[];
 private labelTex:T.CanvasTexture[]=[];
 private t=0;
 constructor(host:HTMLElement,private audio:AudioEngine,private onExit:()=>void,logo:T.Texture,private rigMode:LedRigMode='classic'){
  this.sound=new JobSound(audio);
  this.root=document.createElement('section');this.root.className='bc-shift lt-shift';
  this.root.innerHTML='<header class="bc-head"><div><small>LOAD OUT / JOBS</small><h2>LED Technician · Wall Build</h2></div><button data-lt="exit" aria-label="Back to Home">Back</button></header><div class="bc-view lt-view"><div class="lt-pins"></div><div class="lt-plan" data-testid="led-plan"></div><div class="lt-key" hidden><i></i> Test pattern · spot the tile that doesn’t match</div></div><footer class="bc-footer"><div class="bc-brief"><small data-testid="led-count" aria-live="polite"></small><p data-testid="led-comms" aria-live="polite"></p></div><div class="lt-actions"></div></footer>';
  this.root.dataset.rigMode=rigMode;this.root.dataset.ledArt=kitModel('led-cabinet-500')?'glb':'fallback';
  host.append(this.root);this.view=this.root.querySelector('.lt-view')!;this.pinsRoot=this.root.querySelector('.lt-pins')!;this.controls=this.root.querySelector('.lt-actions')!;this.plan=this.root.querySelector('.lt-plan')!;
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'hall',{plain:true,throws:true});keepPicture(this.renderer);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;
  this.renderer.domElement.setAttribute('aria-label','3D eight-cabinet LED wall, test pattern, technician and spare');this.view.prepend(this.renderer.domElement);
  this.scene.background=new T.Color('#16283b');this.scene.add(new T.HemisphereLight(0xd2e9ff,0x647787,2.20));
  const sun=new T.DirectionalLight(0xffeccb,2.1);sun.position.set(-5,7,6);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.1,far:25});sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.02;this.scene.add(sun);
  const rim=new T.DirectionalLight(0x70b9ff,1.2);rim.position.set(5,4,-4);this.scene.add(rim);const fill=new T.DirectionalLight(0xf5faff,1.55);fill.position.set(-3,5,-7);this.scene.add(fill);
  addBox(this.scene,[60,.1,60],[0,-.07,0],'#2e4352',{shadow:false});addBox(this.scene,rigMode==='ground'?[9.5,.42,5.6]:[9.5,.42,3.45],rigMode==='ground'?[0,.22,-1.58]:[0,.22,-.5],'#1d2d40');
  addBox(this.scene,[9.5,.10,.10],[0,.46,1.19],'#53667a');
  for(const x of [-2.73,2.73]){
   this.scene.add(fittedTruss('base-plate',[.64,.11,.61],[x,.52,-1.77]));
   const p=normalized(instantiateEquipment('pa_speaker',true),.67);p.position.set(x*1.43,.45,-.67);this.shared.push(p);this.scene.add(p);
   const sub=normalized(instantiateEquipment('subwoofer',true),.88);sub.position.set(x*1.43,.44,.35);this.shared.push(sub);this.scene.add(sub);
  }
  this.scene.add(buildLedStageFrame());
  for(const x of [-1.64,-.54,.54,1.64]){
   addBox(this.scene,[.07,.27,.08],[x,3.79,-1.65],'#aebfca',{metal:.5});
   const lamp=normalized(kitModel('light-profile-static')!.clone(true),.29);lamp.position.set(x,3.47,-1.63);this.scene.add(lamp);this.shared.push(lamp);
   this.lights.push(addBox(this.scene,[.17,.12,.035],[x,3.60,-1.43],'#384759'));
  }
  if(rigMode==='classic'){addBox(this.scene,[4.58,.11,.38],[0,.57,-1.52],'#94a5ae',{metal:.5});
  for(const x of [-2.28,2.28])addBox(this.scene,[.10,2.3,.13],[x,1.65,-1.72],'#8fa1b0',{metal:.4});}
  // An abstract media feed for the in-game linking puzzle (not real wiring guidance).
  addBox(this.scene,[.58,.34,.31],[-2.85,.61,-2.48],'#273847',{metal:.25});
  addBox(this.scene,[.48,.08,.01],[-2.85,.69,-2.65],'#41a2ce');
  for(let i=0;i<8;i++){
   const ghost=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.10,1.10,.18)),new T.LineBasicMaterial({color:'#61a9c7',transparent:true,opacity:.58}));ghost.position.copy(pos(i));this.ghosts.push(ghost);this.scene.add(ghost);
   const tile=cabinet(i);tile.root.position.copy(this.stockPosition(i));this.tiles.push(tile);this.scene.add(tile.root);if(tile.art)this.shared.push(tile.art);
   const mapped=logo.clone();mapped.colorSpace=T.SRGBColorSpace;mapped.repeat.set(.25,.5);mapped.offset.set((i%4)*.25,i<4?.5:0);mapped.needsUpdate=true;this.logoMaps.push(mapped);
   const b=document.createElement('button');b.type='button';b.dataset.lt='cabinet';b.dataset.index=String(i);b.className='lt-cabinet';b.setAttribute('aria-label','Cabinet '+label(i));b.innerHTML='<span>'+label(i)+'</span>';this.pinsRoot.append(b);this.pins.push(b);
  }
  logo.dispose();
  // Visible spare and empty fault-return stand. The dolly is intended as game dressing.
  const dolly=normalized(instantiateEquipment('led_dolly',true),1.08);dolly.position.set(3.69,0,1.88);this.scene.add(dolly);this.shared.push(dolly);
  for(const x of [-4.08,-3.26])addBox(this.scene,[.11,.13,.72],[x,.095,1.71],'#d6b04e');
  if(this.spare.art)this.shared.push(this.spare.art);this.spare.root.position.copy(SPARE);this.spare.root.visible=false;this.scene.add(this.spare.root,this.tech.root);this.tech.root.position.set(2.72,.42,.15);
  this.floorLabel('LED DOLLY',3.65,2.25,'#aeeacc');this.floorLabel('FAULT RETURN',-3.62,2.25,'#ffbf78');
  this.observer=onResize(()=>this.resize());this.observer.observe(this.view);this.resize();
  this.root.addEventListener('click',e=>{
   const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-lt]');if(!b||b.disabled)return;
   const a=b.dataset.lt!;
   if(a==='exit'){this.onExit();return;}if(this.motion)return;this.warning='';
   if(a==='contract-menu'&&this.rigMode==='classic'){this.openContracts();return;}
   if(this.mode==='contract'){this.handleContract(a,b);return;}
   if(a==='support'&&this.phase==='support'){this.placeSupport(b.dataset.id!);return;}
   if(a==='rebuild'){this.resetBuild();return;}
   if(a==='fault-mode'&&this.phase==='ready'&&this.mode==='build'){this.mode='fault';this.phase='start';this.spare.root.visible=true;this.audio.requestVoice(['gaffer.led.fault_intro'],{force:true});this.refresh();return;}
   if(a==='replay'){this.reset();return;}
   if(a==='cabinet'&&this.phase==='build'){this.placeBuild(Number(b.dataset.index));return;}
   if(a==='cabinet'&&this.phase==='link'){this.linkCabinet(Number(b.dataset.index));return;}
   if(a==='power'&&this.phase==='power'){this.phase='ready';markCrew('LED');this.spot('rig-power-on',.75);this.audio.requestVoice(['gaffer.led.done'],{force:true});this.refresh();return;}
   if(a==='run'&&this.phase==='start'){this.phase='diagnose';this.audio.play('select');this.refresh();}
   if(a==='cabinet'&&this.phase==='diagnose')this.choose(Number(b.dataset.index));
   if(a==='isolate'&&this.phase==='isolate'){this.phase='swap';this.audio.play('click');this.refresh();}
   if(a==='swap'&&this.phase==='swap')this.replace();
   if(a==='retest'&&this.phase==='retest'){this.phase='confirm';this.audio.play('select');this.refresh();}
   if(a==='show'&&this.phase==='confirm'){this.phase='ready';markCrew('LED');this.spot('rig-power-on',.75);this.audio.requestVoice(['gaffer.led.fault_done'],{force:true});this.refresh();}
  },{signal:this.abort.signal});
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();this.onExit();}},{signal:this.abort.signal});
  if(this.rigMode!=='classic'){this.phase='support';this.angle=this.rigMode==='ground'?Math.PI:0;this.prepareSupport();}
  this.refresh();
  if(this.rigMode==='classic')this.audio.requestVoice(['gaffer.led.build_intro'],{force:true});
 }
 private floorLabel(text:string,x:number,z:number,col:string){
  const cv=document.createElement('canvas');cv.width=512;cv.height=104;const c=cv.getContext('2d')!;c.fillStyle='#17293e';c.fillRect(0,0,512,104);c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.font='bold 50px system-ui';c.fillText(text,256,54);
  const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;this.labelTex.push(t);const mesh=new T.Mesh(new T.PlaneGeometry(1.5,.30),new T.MeshBasicMaterial({map:t}));mesh.rotation.x=-Math.PI/2;mesh.position.set(x,.012,z);this.scene.add(mesh);
 }
 private resize(){
  const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;
  document.body.style.setProperty('--led-footer-h',this.root.querySelector('footer')!.getBoundingClientRect().height+'px');
  const a=w/h,portrait=a<.95,close=portrait&&(['diagnose','build','link','support','ready','power','contract'].includes(this.phase)),building=portrait&&this.phase==='build';
  const front=portrait?1.2:3.0;const rad=Math.hypot(front,12),theta=Math.atan2(front,12)+this.angle;this.cam.position.set(Math.sin(theta)*rad,portrait?4.55:5.7,Math.cos(theta)*rad);
  this.cam.lookAt(building?.24:portrait?0:.03,building?1.87:close?2.08:1.74,building?-.45:close?-1.10:-.18);this.cam.updateMatrixWorld();
  // A phone on its side: near enough for a fingertip to a cabinet, as far as the whole wall still fits.
  const wall=!portrait&&['build','link','diagnose','power','ready','contract'].includes(this.phase),most=wall?Math.min(3.75,Math.max(2.05,GAP*h/(2*46))):3.75;
  const hh=Math.max(most,(portrait?(building?4.05:close?3.13:4.90):4.68)/a),hw=hh*a;
  Object.assign(this.cam,{left:-hw,right:hw,top:hh,bottom:-hh});this.cam.updateProjectionMatrix();
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(w,h,false);this.align();
 }
 private align(){
  for(let i=0;i<this.pins.length;i++){const p=pos(i);p.z+=(this.phase==='link'||this.mode==='contract'&&this.contract?.phase==='route')?-.28:.13;p.project(this.cam);const b=this.pins[i];b.style.left=(p.x*.5+.5)*100+'%';b.style.top=(.5-p.y*.5)*100+'%';}
 }
 private readonly sound:JobSound;
 private spot(id:'led-panel-snap'|'rig-power-on',volume:number){
  try{const debug=this.audio.getAudioDebugState();if(debug.settings.muteAll)return;const gain=debug.gainsBase?.sfx??debug.gains?.sfx??1;
   const a=new Audio(blueprintKitAsset('audio/'+id+'.wav'));a.volume=Math.max(0,Math.min(1,volume*gain*(this.audio.speaking?SPEECH_CONTACT:1)));if(!a.volume)return;this.spotSounds.push(a);void a.play().catch(()=>{});
  }catch{/* optional game effect */}
 }
 private stockPosition(i:number):T.Vector3{
  const z=1.1+(this.buildOrder.indexOf(i)*.145);
  return new T.Vector3(3.72,.59,z);
 }
 private placeBuild(i:number){
  if(i!==this.buildOrder[this.buildCount]){this.warning='Follow the plan. Next cabinet: '+label(this.buildOrder[this.buildCount])+'.';this.audio.play('invalid');if(this.rigMode!=='flown')this.audio.requestVoice(['gaffer.led.build_wrong'],{force:true});this.refresh();return;}
  const tile=this.tiles[i],from=tile.root.position.clone(),to=pos(i);this.audio.play('pickup');
  this.animate(.82,u=>{
   const t=ease(u);tile.root.position.lerpVectors(from,to,t);tile.root.position.z+=Math.sin(t*Math.PI)*.38;
   this.tech.root.position.set(tile.root.position.x+.55,.44,tile.root.position.z+.32);pose(this.tech,t*25,true);
  },()=>{
   tile.root.position.copy(to);this.buildCount++;pose(this.tech,0);this.spot('led-panel-snap',.7);this.ghosts[i].visible=false;
   if(this.buildCount===8){this.audio.requestVoice(['gaffer.led.rear'],{force:true});this.turnAround(Math.PI,this.rigMode==='ground'&&this.supportCount<this.supportSteps.length?'support':'link');}
  });
 }
 private turnAround(target:number,next:Phase){
  this.phase='turn';
  const from=this.angle;
  this.animate(1.20,u=>{this.angle=from+(target-from)*ease(u);this.resize();},()=>{
   this.angle=target;this.phase=next;this.tech.root.position.set(2.72,.44,next==='link'||next==='support'?-2.35:.15);if(next==='support')this.prepareSupport();this.resize();
  });
 }
 private clearSupportGhost(){
  if(this.supportGhost){this.supportGhost.removeFromParent();this.supportGhost.geometry.dispose();(this.supportGhost.material as T.Material).dispose();this.supportGhost=undefined;}
 }
 private prepareSupport(){
  this.clearSupportGhost();const step=this.supportSteps[this.supportCount];if(!step)return;
  const template=kitModel(step.id as KitModelId);const model=template?template.clone(true):buildBlueprintInspectionModel(step.id);
  const wrap=new T.Group();wrap.add(model);if(template)this.shared.push(model);
  wrap.scale.setScalar(step.scale);wrap.rotation.y=step.yaw??0;wrap.position.set(...step.at);this.scene.add(wrap);
  const bounds=new T.Box3().setFromObject(wrap),dims=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  const geometry=new T.BoxGeometry(Math.max(.08,dims.x),Math.max(.08,dims.y),Math.max(.08,dims.z));
  this.supportGhost=new T.LineSegments(new T.EdgesGeometry(geometry),new T.LineBasicMaterial({color:'#ffd451'}));geometry.dispose();
  this.supportGhost.position.copy(center);this.scene.add(this.supportGhost);
  wrap.position.set(-3.1,step.id.includes('motor')?2.4:.45,-.15);this.supportCurrent=wrap;
 }
 private placeSupport(id:string){
  const step=this.supportSteps[this.supportCount],model=this.supportCurrent;if(!step||!model)return;
  if(id!==step.id){this.warning='Check the highlighted part on the plan. '+step.name+'.';this.audio.play('invalid');this.refresh();return;}
  const from=model.position.clone(),to=new T.Vector3(...step.at);this.audio.play('pickup');
  const hoisted=step.id.includes('chain-motor');
  this.animate(.65,u=>{model.position.lerpVectors(from,to,ease(u));this.sound.loop('hoist','kit.chain_run',hoisted&&u<1,{volume:.6});},()=>{
   this.clearSupportGhost();this.fitted.push(model);this.supportCurrent=undefined;this.supportCount++;if(/eye|connector/.test(step.id))this.sound.hit('kit.truss_pin',.6);else this.sound.land(kitFamilyOf(step.id)==='pallet'?'pallet':'truss',.7);
   if(this.rigMode==='ground'&&this.supportCount===10){this.audio.requestVoice(['gaffer.led.build_intro'],{force:true});this.turnAround(0,'build');}
   else if(this.supportCount===this.supportSteps.length){if(this.rigMode==='flown'){this.phase='build';this.angle=0;}else{this.phase='link';this.angle=Math.PI;}}
   else this.prepareSupport();
  });
 }
 private resetSupports(){
  this.clearSupportGhost();
  for(const wrap of [...this.fitted,...(this.supportCurrent?[this.supportCurrent]:[])]){
   for(const child of [...wrap.children]){const index=this.shared.indexOf(child);if(index>=0){this.shared.splice(index,1);}else child.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});}
   wrap.removeFromParent();
  }
  this.fitted=[];this.supportCurrent=undefined;this.supportCount=0;
 }
 private linkCabinet(i:number){
  const chain=CHAINS[this.layout%CHAINS.length];if(i!==chain[this.links]){this.warning='That skips a link. Follow the labelled signal path on the plan.';this.audio.play('invalid');this.audio.requestVoice(['gaffer.led.link_wrong'],{force:true});this.refresh();return;}
  const a=this.links?pos(chain[this.links-1]).add(new T.Vector3(.17,.17,-.25)):new T.Vector3(-2.85,.69,-2.68);
  const b=pos(i).add(new T.Vector3(-.17,.17,-.25));
  const mid=a.clone().lerp(b,.5);mid.z-=.26;mid.y-=.15;
  const curve=new T.CatmullRomCurve3([a,a.clone().add(new T.Vector3(0,-.13,-.22)),mid,b.clone().add(new T.Vector3(0,-.13,-.22)),b]);
  const g=new T.TubeGeometry(curve,24,.040,8,false);
  const line=new T.Mesh(g,new T.MeshStandardMaterial({color:'#29bcdf',metalness:.12,roughness:.64}));line.castShadow=true;this.cables.push(line);this.scene.add(line);
  const end=g.index?.count??g.attributes.position.count;g.setDrawRange(0,0);
  this.animate(.47,u=>{g.setDrawRange(0,Math.min(end,Math.floor((end*u)/3)*3));this.sound.loop('cable','kit.cable_reel',u<1,{volume:.4});},()=>{
   g.setDrawRange(0,end);const plug=addBox(this.scene,[.115,.102,.12],[b.x,b.y,b.z],'#97e7f9',{metal:.32});this.connectors.push(plug);
   this.sound.hit('kit.butterfly_latch',.5);this.links++;
   if(this.links===8){this.audio.requestVoice(['gaffer.led.power'],{force:true});this.turnAround(0,'power');}
  });
 }
 private resetBuild(silent=false){
  this.sound.hush();
  if(this.retired&&this.selected>=0){this.spare.root.position.copy(SPARE);this.tiles[this.selected]=this.retired;this.retired=null;}
  this.spare.root.visible=false;this.mode='build';if(!silent)this.layout++;this.buildCount=0;this.links=0;this.angle=0;this.phase='build';this.selected=-1;this.warning='';this.resetSupports();if(this.rigMode==='classic'){if(!silent)this.audio.requestVoice(['gaffer.led.build_intro'],{force:true});}else{this.phase='support';this.angle=this.rigMode==='ground'?Math.PI:0;this.prepareSupport();}
  this.tiles.forEach((tile,i)=>{tile.root.position.copy(this.stockPosition(i));tile.root.rotation.y=0;this.ghosts[i].visible=true;});
  for(const m of [...this.cables,...this.connectors]){this.scene.remove(m);m.geometry.dispose();(m.material as T.Material).dispose();}this.cables=[];this.connectors=[];this.tech.root.position.set(2.72,.44,.15);this.refresh();
 }
 private choose(i:number){
  const fault=scenarios[this.scenario];if(i!==fault.fault){this.faults++;this.warning='Cabinet '+label(i)+' matches the healthy panels. Look again.';this.audio.play('invalid');this.audio.requestVoice(['gaffer.led.fault_wrong'],{force:true});this.refresh();return;}
  this.selected=i;this.phase='isolate';this.audio.play('select');this.audio.requestVoice(['gaffer.led.fault_isolate'],{force:true});this.refresh();
 }
 private animate(length:number,frame:(u:number)=>void,done:()=>void){this.motion={t:0,length:reduced()?.08:length,frame,done};this.refresh();}
 private replace(onDone?:()=>void){
  const i=this.selected;if(i<0)return;
  const broken=this.tiles[i],from=broken.root.position.clone(),replacement=this.spare,spareFrom=replacement.root.position.clone(),to=pos(i);
  // Simulated removal and swap; the wall stays dark until the test.
  this.audio.play('pickup');
  this.animate(1.85,u=>{
   const first=ease(Math.min(1,u/.5)),second=ease(Math.max(0,(u-.5)/.5));
   broken.root.position.lerpVectors(from,HOLD,first);broken.root.position.z+=Math.sin(first*Math.PI)*.50;broken.root.rotation.y=.25*Math.sin(Math.PI*first);
   replacement.root.position.lerpVectors(spareFrom,to,second);replacement.root.position.z+=Math.sin(second*Math.PI)*.54;
   const carried=u<.5?broken.root.position:replacement.root.position;this.tech.root.position.set(carried.x+.58,.43,carried.z+.50);pose(this.tech,u*33,true);
  },()=>{
   broken.root.position.copy(HOLD);broken.root.rotation.y=0;this.retired=broken;replacement.root.position.copy(to);replacement.index=i;replacement.root.name='Replacement LED cabinet '+label(i);this.tiles[i]=replacement;
   this.tech.root.position.set(2.7,.43,.22);pose(this.tech,0);this.spot('led-panel-snap',.8);if(onDone)onDone();else this.phase='retest';
  });
 }
 private setFace(t:Tile,tex:T.Texture|null,color='#ffffff'){
  t.mat.map=tex;t.mat.color.set(color);t.mat.needsUpdate=true;
 }
 private refreshBuild(){
  this.root.dataset.phase=this.phase;this.root.dataset.built=String(this.buildCount);this.root.dataset.links=String(this.links);this.root.dataset.layout=String(this.layout);
  this.root.dataset.supportCount=String(this.supportCount);
  this.root.querySelector('h2')!.textContent=this.rigMode==='ground'?'LED Technician · Ground Stack':this.rigMode==='flown'?'LED Technician · Flown Wall':'LED Technician · Wall Build';
  if(this.phase==='support'){
   const step=this.supportSteps[this.supportCount];this.root.querySelector('[data-testid="led-count"]')!.textContent=this.supportCount+'/'+this.supportSteps.length+' RIGGING PIECES';
   this.root.querySelector('[data-testid="led-comms"]')!.textContent=this.warning||(this.motion?'Fitting '+step.name+'…':'Fit '+step.name+' to the highlighted position.');
   this.plan.hidden=false;this.plan.innerHTML='<b>'+ (this.rigMode==='ground'?'GROUND STACK':'FLOWN WALL')+' · SUPPORT PLAN</b><span>'+step.name+'</span>';
   this.pins.forEach(b=>b.hidden=true);this.root.querySelector<HTMLElement>('.lt-key')!.hidden=true;this.controls.innerHTML='';
   for(const tile of this.tiles)this.setFace(tile,null,'#182431');
   if(!this.motion){
    const choices=[step.id,...LED_RIG_PARTS.filter(p=>p.id!==step.id).slice(this.supportCount%5,this.supportCount%5+2).map(p=>p.id)].sort();
    for(const id of choices){const b=document.createElement('button');b.type='button';b.dataset.lt='support';b.dataset.id=id;b.textContent=LED_RIG_PARTS.find(p=>p.id===id)?.short??'Ballast';this.controls.append(b);}
   }this.resize();return;
  }
  const phase=this.phase,chain=CHAINS[this.layout%CHAINS.length],built=this.buildOrder.slice(0,this.buildCount);
  this.root.querySelector('[data-testid="led-count"]')!.textContent=phase==='ready'?'8 / 8 CABINETS · SHOW READY':phase==='link'||phase==='turn'&&this.buildCount===8?this.links+'/8 SIGNAL LINKS':phase==='power'?'WALL BUILT · ALL LINKS COMPLETE':this.buildCount+'/8 CABINETS · 4 × 2 PLAN';
  const copy=phase==='build'?(this.rigMode==='flown'?'Build from the upper row. Next on the plan: ':'Gaffer: Build from the bottom row. Next on the plan: ')+label(this.buildOrder[this.buildCount])+'.':phase==='turn'?(this.links===8?'Back to the front.':'Wall up. Let’s go round the back.'):phase==='link'?'Link the cabinets in the order on the signal plan.':phase==='power'?'All eight cabinets linked. Ready for the big power-up.':'Lovely. Full wall built, linked and powered up!';
  this.root.querySelector('[data-testid="led-comms"]')!.textContent=this.warning||(this.motion?(phase==='turn'?copy:phase==='link'?'Linking cabinet…':'Fitting cabinet…'):copy);
  this.root.querySelector<HTMLElement>('.lt-key')!.hidden=true;
  this.plan.hidden=phase==='ready'||phase==='power';
  this.plan.innerHTML=phase==='link'||phase==='turn'&&this.links<8&&this.buildCount===8?'<b>REAR · SIGNAL PLAN</b><div class="lt-plan-chain">'+chain.map((i,k)=>'<span class="'+(k<this.links?'done':k===this.links?'next':'')+'">'+label(i)+'</span>').join('<i>→</i>')+'</div>':'<b>FRONT · 4 × 2 BUILD PLAN</b><div class="lt-plan-grid">'+[0,1,2,3,4,5,6,7].map(i=>'<span class="'+(built.includes(i)?'done':i===this.buildOrder[this.buildCount]?'next':'')+'">'+label(i)+'</span>').join('')+'</div>';
  this.pins.forEach((b,i)=>{b.hidden=!!this.motion||!(phase==='link'||phase==='build'&&!built.includes(i));b.dataset.fitted=String(phase==='link'&&chain.slice(0,this.links).includes(i));b.setAttribute('aria-label','Cabinet '+label(i));});
  for(const [i,t] of this.tiles.entries()){this.setFace(t,phase==='ready'?this.logoMaps[i]:null,phase==='ready'?'#ffffff':'#182431');}
  this.controls.innerHTML='';
  const btn=(a:string,label:string)=>{const b=document.createElement('button');b.type='button';b.dataset.lt=a;b.textContent=label;this.controls.append(b);};
  if(!this.motion&&phase==='power')btn('power','Power on');
  if(!this.motion&&phase==='ready'){btn('rebuild','Build again');btn('fault-mode','Fault test');}
  if(!this.motion&&this.rigMode==='classic'&&(phase==='ready'||phase==='build'&&this.buildCount===0))btn('contract-menu','Advanced jobs');
  this.resize();
 }
 private refresh(){
  if(this.mode==='contract'){this.refreshContract();return;}
  if(this.mode==='build'){this.refreshBuild();return;}
  this.plan.hidden=true;this.root.querySelector('h2')!.textContent='LED Technician · Fault Finder';
  const fault=scenarios[this.scenario];this.root.dataset.phase=this.phase;this.root.dataset.scenario=String(this.scenario);this.root.dataset.selected=String(this.selected);
  const post=['retest','confirm','ready'].includes(this.phase);const lit=this.phase==='diagnose'||this.phase==='isolate'||this.phase==='confirm';
  for(const [i,t] of this.tiles.entries()){
   if(this.phase==='ready')this.setFace(t,this.logoMaps[i]);
   else if(lit){
    if(!post&&i===fault.fault){if(fault.kind==='dead')this.setFace(t,null,'#060a10');else this.setFace(t,fault.kind==='colour'?this.wrong:this.banded);}
    else this.setFace(t,this.healthy);
   }else this.setFace(t,null,'#182431');
  }
  this.root.querySelector('[data-testid="led-count"]')!.textContent=this.phase==='ready'?'8 / 8 CABINETS · SHOW READY':this.phase==='confirm'?'8 / 8 CABINETS PASS':this.phase==='diagnose'?'TEST PATTERN · FIND THE FAULT':this.phase==='isolate'?'FAULT LOCATED · '+label(this.selected):post?'CABINET REPLACED':'LED WALL · 8 CABINETS';
  const copy=({start:'Gaffer: One of these cabinets is playing up. Run the test pattern.',diagnose:'Which cabinet doesn’t match? Tap it on the wall.',isolate:'That’s the one. Isolate the wall before swapping it.',swap:'Wall dark. Swap the faulty cabinet for the spare.',retest:'New cabinet seated. Run the test again.',confirm:'All eight match. Put the show logo up.',ready:'Lovely. All eight firing. Show ready, mate!'} as Partial<Record<Phase,string>>)[this.phase]??'Ready.';
  this.root.querySelector('[data-testid="led-comms"]')!.textContent=this.warning||(this.motion?'Swapping cabinet…':copy);
  this.root.querySelector<HTMLElement>('.lt-key')!.hidden=this.phase!=='diagnose';
  for(const b of this.pins)b.hidden=this.phase!=='diagnose';
  this.controls.innerHTML='';
  const btn=(action:string,text:string)=>{const b=document.createElement('button');b.type='button';b.dataset.lt=action;b.textContent=text;this.controls.append(b);};
  if(!this.motion){
   if(this.phase==='start')btn('run','Run test pattern');
   if(this.phase==='isolate')btn('isolate','Isolate wall');
   if(this.phase==='swap')btn('swap','Swap cabinet');
   if(this.phase==='retest')btn('retest','Retest wall');
   if(this.phase==='confirm')btn('show','Show ready');
   if(this.phase==='ready'){btn('replay','Next fault');btn('rebuild','Build again');if(this.rigMode==='classic')btn('contract-menu','Advanced jobs');}
  }
  this.resize();
 }
 private openContracts(){
  this.resetBuild(true);this.audio.stopVoice();this.mode='contract';this.phase='contract';this.contract=null;this.contractCableSignature='';this.contractResult=false;this.buildCount=8;this.tiles.forEach((t,i)=>{t.root.position.copy(pos(i));this.ghosts[i].visible=false;});this.angle=0;this.refresh();
 }
 private startContract(id:LedContractId){
  if(!ledUnlocked(id,this.contractProgress))return;
  this.openContracts();this.contract=newContract(id,this.contractProgress[id]?.attempts??0);this.refresh();
 }
 private handleContract(action:string,b:HTMLButtonElement){
  if(action==='contract-practice'){this.contract=null;delete this.root.dataset.contract;this.resetBuild();return;}
  if(action==='contract-start'){this.startContract(b.dataset.id as LedContractId);return;}
  if(action==='contract-retry'&&this.contract){this.startContract(this.contract.id);return;}
  const state=this.contract;if(!state)return;
  let input:ContractAction|null=null;
  if(action==='cabinet')input={type:'cabinet',index:Number(b.dataset.index)};
  if(action==='contract-rotate')input={type:'rotate'};
  if(action==='contract-map-test')input={type:'test-map'};
  if(action==='contract-feed')input={type:'feed',feed:Number(b.dataset.index) as 0|1};
  if(action==='contract-undo')input={type:'undo'};
  if(action==='contract-route-test')input={type:'test-route'};
  if(action==='contract-diagnose')input={type:'diagnose',kind:b.dataset.id as 'link'|'cabinet'};
  if(action==='contract-retest')input={type:'retest'};
  if(!input)return;const result=contractStep(state,input);this.contract=result.state;this.warning=result.issue??'';
  if(result.issue){this.audio.play('invalid');this.refresh();return;}
  this.audio.play('select');
  if(result.replace!==undefined){this.selected=result.replace;this.spare.root.visible=true;this.replace(()=>{this.phase='contract';this.refresh();});return;}
  if(this.contract.phase==='complete'&&!this.contractResult){this.contractResult=true;this.contractProgress=recordLedProgress(this.contract);markCrew('LED');this.spot('rig-power-on',.75);this.audio.requestVoice(['gaffer.led.fault_done'],{force:true});}
  this.refresh();
 }
 private contractTexture(index:number,turn:number){
  const key=index*4+turn;if(this.contractMaps[key])return this.contractMaps[key];
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const g=canvas.getContext('2d')!;
  const colors=['#477aac','#396d85','#6959a0','#6a8a4d','#a25e3d','#963d79','#317971','#ba943d'];
  g.fillStyle=colors[index];g.fillRect(0,0,256,256);g.globalAlpha=.15;g.fillStyle='#102536';for(let i=0;i<256;i+=8){g.fillRect(i,0,1,256);g.fillRect(0,i,256,1);}g.globalAlpha=1;g.translate(128,128);g.rotate(turn*Math.PI/2);g.strokeStyle='#f8f8ef';g.lineWidth=6;g.strokeRect(-117,-117,234,234);g.fillStyle='#fffbe8';g.beginPath();g.moveTo(0,-99);g.lineTo(-27,-66);g.lineTo(-10,-66);g.lineTo(-10,-42);g.lineTo(10,-42);g.lineTo(10,-66);g.lineTo(27,-66);g.closePath();g.fill();g.font='900 69px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(label(index),0,9);g.font='700 20px system-ui';g.fillText('PICTURE MAP',0,74);const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;this.contractMaps[key]=texture;return texture;
 }
 private renderContractCables(state:ContractState){
  const signature=state.paths.map(r=>r.join(',')).join('|');if(signature===this.contractCableSignature)return;this.contractCableSignature=signature;
  for(const m of [...this.cables,...this.connectors]){m.removeFromParent();m.geometry.dispose();(m.material as T.Material).dispose();}this.cables=[];this.connectors=[];
  state.paths.forEach((route,feed)=>{const color=feed===0?'#35c9e5':'#f291da';for(let i=1;i<route.length;i++){const a=pos(route[i-1]).add(new T.Vector3(.17,.17,-.25)),b=pos(route[i]).add(new T.Vector3(-.17,.17,-.25)),mid=a.clone().lerp(b,.5);mid.z-=.26;mid.y-=.15;const curve=new T.CatmullRomCurve3([a,a.clone().add(new T.Vector3(0,-.1,-.22)),mid,b.clone().add(new T.Vector3(0,-.1,-.22)),b]);const line=new T.Mesh(new T.TubeGeometry(curve,16,.040,6,false),new T.MeshStandardMaterial({color,roughness:.7}));this.cables.push(line);this.scene.add(line);}});
 }
 private refreshContract(){
  const state=this.contract,count=this.root.querySelector<HTMLElement>('[data-testid="led-count"]')!,comms=this.root.querySelector<HTMLElement>('[data-testid="led-comms"]')!;this.root.dataset.phase=state?'contract-'+state.phase:'contract-menu';this.root.dataset.contract=state?.id??'';this.plan.hidden=false;this.root.querySelector<HTMLElement>('.lt-key')!.hidden=true;this.controls.innerHTML='';
  const btn=(action:string,text:string,id?:string,index?:number,disabled=false)=>{const b=document.createElement('button');b.type='button';b.dataset.lt=action;if(id!==undefined)b.dataset.id=id;if(index!==undefined)b.dataset.index=String(index);b.textContent=text;b.disabled=disabled||!!this.motion;this.controls.append(b);return b;};
  if(!state){this.root.querySelector('h2')!.textContent='LED Technician · Advanced jobs';count.textContent='THREE GRADED CONTRACTS';comms.textContent='Solve the wall, then unlock the next shift.';this.plan.innerHTML='<b>LED TECHNICAL CONTRACTS</b><p>Use the real 3D wall to map, test and recover.</p>';this.pins.forEach(b=>b.hidden=true);this.tiles.forEach((t,i)=>this.setFace(t,this.contractTexture(i,0)));for(const c of LED_CONTRACTS){const record=this.contractProgress[c.id],b=btn('contract-start',c.title,c.id,undefined,!ledUnlocked(c.id,this.contractProgress));b.className='lt-contract-job';b.title=c.brief;const small=document.createElement('small');small.textContent=(record?'★'.repeat(record.stars)+' · '+record.bestMoves+' best moves · ':'')+c.brief;b.append(small);}btn('contract-practice','Back to wall build');this.resize();return;}
  this.root.querySelector('h2')!.textContent='LED · '+LED_CONTRACTS.find(c=>c.id===state.id)!.title;this.root.dataset.correct=String(correctMappings(state));this.root.dataset.routeCount=String(routeCount(state));this.root.dataset.faultIndex=String(state.faultIndex);this.root.dataset.contractMoves=String(state.moves);this.root.dataset.contractMistakes=String(state.mistakes);
  const route=state.phase==='route',map=state.phase==='map',complete=state.phase==='complete',faultStage=['diagnose','repair-link','repair-cabinet'].includes(state.phase),isRepair=state.phase==='repair-link'||state.phase==='repair-cabinet';
  this.angle=route?Math.PI:0;const fault=faultStage?activeFault(state):null;
  this.pins.forEach((b,i)=>{b.hidden=!!this.motion||!(map||route||isRepair);b.dataset.fitted=String(map?state.mapping[i].source===i&&state.mapping[i].turn===0:route&&state.paths.some(p=>p.includes(i)));b.classList.toggle('lt-picked',state.selected===i);b.setAttribute('aria-label','Cabinet '+label(i));});
  this.tiles.forEach((t,i)=>{if(this.motion)this.setFace(t,null,'#182431');else if(complete)this.setFace(t,this.logoMaps[i]);else if(map)this.setFace(t,this.contractTexture(state.mapping[i].source,state.mapping[i].turn));else if(fault?.kind==='link'&&fault.affected.includes(i))this.setFace(t,null,'#060a10');else if(fault?.kind==='cabinet'&&fault.tile===i)this.setFace(t,this.wrong);else this.setFace(t,this.healthy);});
  this.renderContractCables(state);this.spare.root.visible=this.retired!==null||state.phase==='repair-cabinet'||!!this.motion;
  if(map){count.textContent=correctMappings(state)+'/8 MAPPED CORRECTLY';comms.textContent=this.warning||'Pick two cabinets to swap their feed labels. Rotate the selected tile so its test arrow points up.';this.plan.innerHTML='<b>FRONT · TARGET MAP</b><div class="lt-plan-grid">'+state.mapping.map((m,i)=>'<span class="'+(m.source===i&&m.turn===0?'done':state.selected===i?'next':'')+'">'+label(i)+' ↑</span>').join('')+'</div>';btn('contract-rotate',state.selected===null?'Select tile to rotate':'Rotate '+label(state.selected),undefined,undefined,state.selected===null);btn('contract-map-test','Test map');}
  else if(route){const p=feedPlan(state);count.textContent=routeCount(state)+'/8 CABINETS · TWO FEEDS';comms.textContent=this.warning||'Choose a feed. Tap adjacent cabinets to reach its endpoint using four cabinets, no shared or closed link.';this.plan.innerHTML='<b>REAR · SIGNAL PLAN</b><p>'+p.caption+'</p><div class="lt-contract-routes">'+p.starts.map((start,i)=>'<span class="'+(state.feed===i?'next':'')+'">'+(i===0?'A':'B')+': '+label(start)+' → '+label(p.ends[i])+' · '+state.paths[i].map(label).join('–')+'</span>').join('')+'</div><p>Closed: '+p.blocked.map(e=>e.map(label).join('–')).join(' / ')+'</p>';const a=btn('contract-feed','Feed A',undefined,0);a.setAttribute('aria-pressed',String(state.feed===0));const b=btn('contract-feed','Feed B',undefined,1);b.setAttribute('aria-pressed',String(state.feed===1));btn('contract-undo','Undo link');btn('contract-route-test','Test routes');}
  else if(faultStage){count.textContent='LIVE TEST · FAULT '+(state.faultIndex+1)+'/2';const paths=state.paths.map((r,i)=>(i===0?'A':'B')+': '+r.map(label).join(' → '));this.plan.innerHTML='<b>SIGNAL TEST · FRONT</b><div class="lt-contract-routes">'+paths.map(r=>'<span>'+r+'</span>').join('')+'</div><p>Spare link '+state.spareLinks+' · Spare tile '+state.spareCabinets+'</p>';if(state.phase==='diagnose'){comms.textContent=this.warning||'Read the test wall: several downstream dark panels, or one cabinet with wrong colours? Choose the fault.';btn('contract-diagnose','Signal path fault','link');btn('contract-diagnose','Cabinet fault','cabinet');}else{comms.textContent=this.warning||(state.phase==='repair-link'?'Tap the first dark cabinet in the affected path to apply the spare link.':'Tap the mismatching colour tile to swap the spare cabinet.');}}
  else if(state.phase==='verify'){count.textContent='REPAIR COMPLETE';comms.textContent=this.motion?'Swapping the cabinet…':'All test tiles match. Retest the wall before the next stage.';this.plan.innerHTML='<b>RETEST THE WALL</b><p>Spare link '+state.spareLinks+' · Spare tile '+state.spareCabinets+'</p>';btn('contract-retest','Retest');}
  else {const record=this.contractProgress[state.id];count.textContent='CONTRACT COMPLETE · '+('★'.repeat(state.mistakes===0?3:state.mistakes<=3?2:1));comms.textContent=state.moves+' moves · '+state.mistakes+' correction'+(state.mistakes===1?'':'s')+(record?' · Best '+record.bestMoves+' moves':'')+'. Show ready!';this.plan.hidden=true;btn('contract-menu','Next contract');btn('contract-retry','Replay');btn('contract-practice','Wall build');}
  if(!complete)btn('contract-menu','Jobs');this.resize();
 }
 private reset(){
  if(this.retired&&this.selected>=0){
   this.spare.root.position.copy(SPARE);this.setFace(this.spare,null,'#182431');this.retired.root.position.copy(pos(this.selected));this.tiles[this.selected]=this.retired;this.retired=null;
  }
  this.scenario=(this.scenario+1)%scenarios.length;this.phase='start';this.selected=-1;this.faults=0;this.warning='';this.t=0;this.tech.root.position.set(2.72,.42,.15);this.refresh();this.audio.requestVoice(['gaffer.led.fault_intro'],{force:true});
 }
 update(dt:number){
  if(this.motion){const m=this.motion,u=Math.min(1,(m.t+=dt)/m.length);m.frame(u);if(u===1){this.motion=undefined;m.done();this.refresh();}}
  const live=this.phase==='ready'||this.mode==='contract'&&this.contract?.phase==='complete';if(live)this.t+=dt;
  for(const [i,l] of this.lights.entries()){const m=l.material as T.MeshStandardMaterial;m.emissive.set(live?(i%2?'#ffd058':'#7fcfff'):'#000000');m.emissiveIntensity=live?1.7:0;}
  this.renderer.render(this.scene,this.cam);
 }
 destroy(){
  this.sound.dispose();
  document.body.style.removeProperty('--led-footer-h');this.abort.abort();this.observer.disconnect();this.spotSounds.forEach(a=>{a.pause();a.src=''});this.clearSupportGhost();this.shared.forEach(m=>m.removeFromParent());
  const geos=new Set<T.BufferGeometry>(),mats=new Set<T.Material>();
  this.scene.traverse(o=>{if(o instanceof T.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);}});
  for(const g of geos)g.dispose();for(const m of mats)m.dispose();
  [this.healthy,this.wrong,this.banded,...this.logoMaps,...this.labelTex,...this.contractMaps].forEach(t=>t?.dispose());
  this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}
export async function openLedTechnician(host:HTMLElement,audio:AudioEngine,onExit:()=>void,rigMode:LedRigMode='classic'){
 await loadKitModels(['light-profile-static','led-cabinet-500',...(rigMode==='classic'?[]:rigSteps(rigMode).map(step=>step.id))]);
 if(!kitModel('light-profile-static')||!kitModel('led-cabinet-500'))throw new Error('LED stage or cabinet model unavailable.');
 if(rigMode!=='classic'&&rigSteps(rigMode).some(s=>s.id!=='ballast'&&!kitModel(s.id as KitModelId)))throw new Error('Required LED rigging model unavailable.');
 const logo=await new T.TextureLoader().loadAsync(blueprintKitAsset('images/cockney-entertainment-led-wall.png'));logo.colorSpace=T.SRGBColorSpace;
 return new LedTechnician(host,audio,onExit,logo,rigMode);
}

import * as T from 'three';
import {addBox,addCylinder,buildForklift} from '../forklift/forklift-rigs';
import {FORKLIFTS} from '../forklift/forklift-data';
import {kitModel,loadKitModels} from '../truss/kit-models';
import {KIT_COMPONENT_THUMBNAILS,type KitModelId} from '../truss/kit-bench';
import type {AudioEngine} from '../game/audio';
import {ChapterVoice} from '../game/chapter-voice';
import {barrierOperationsCue} from '../game/operations-voice';
import {markCrew} from '../venues/creative-career';
import {human,pose} from './barrier-shift';
import {LOGISTICS_KIT} from './logistics-kit';
import {PIT_DOLLY_VISUAL} from './pit-variant-kit';
import {LOGISTICS_MODELS,LOGISTICS_NAMES,newLogisticsState,logisticsStep,remainingStock,logisticsWidth,slotYaw,logisticsTurnLabel,totalHardware,logisticsHardware,gateCargo,foldedCargo,isSeparateGate,readLogistics,writeLogistics,type LogisticsAction,type LogisticsJob,type LogisticsKind,type LogisticsState,type LogisticsSlot} from './logistics-plan';
import './logistics-shift.css';

export const preloadLogistics=(job?:LogisticsJob)=>loadKitModels(job?.mode?[...new Set(job.slots.map(s=>LOGISTICS_MODELS[s.kind])),'stage-hardware-tin',...(job.mode==='arena'?['pit-dolly-empty','pit-folded']:[])]:[...LOGISTICS_KIT.map(p=>p.id),'mojo-front-barrier']);
const RACK=new T.Vector3(-3.8,0,1.6),DOCK=new T.Vector3(-7.4,0,1.6);
const GATE_RACK=new T.Vector3(-3.8,0,4.0),GATE_DOCK=new T.Vector3(-7.4,0,2.2),ARENA_DOCK=new T.Vector3(-7.4,0,.25);
const CREW=new T.Vector3(-3.8,0,3.2),ARENA_CREW=new T.Vector3(-2.45,0,4.65);
const clamp=(n:number)=>T.MathUtils.clamp(n,0,1);
const ease=(n:number)=>n*n*(3-2*n);
const target=(s:LogisticsSlot)=>new T.Vector3(s.x,0,s.z);
const kindCode:Record<LogisticsKind,string>={mojo:'M','shield-high':'H','shield-low':'L','shield-person':'P','shield-vehicle':'V','pit-straight-1m':'1m','pit-angle-45':'45°','pit-angle-22p5':'22.5°','pit-angle-11p25':'11.25°','pit-angle-5p63':'5.63°','pit-reverse-angle':'REV','pit-flexible':'FLX','pit-gate-1m':'G1','pit-snake-gate':'SNAKE','pit-gate-2m':'G2','pit-end-left':'L-END','pit-end-right':'R-END','queue-belt-chrome-black':'BLACK','queue-belt-chrome-red':'RED'};
const thumbnail=(id:string)=>KIT_COMPONENT_THUMBNAILS[id]??'';
function unit(id:string,raw=false){
 const original=kitModel(id as KitModelId);if(!original)throw new Error('Barrier logistics artwork unavailable: '+id);
 const g=original.clone(true);if(raw){const root=new T.Group();root.add(g);return root;}const b=new T.Box3().setFromObject(g),c=b.getCenter(new T.Vector3());
 g.position.sub(new T.Vector3(c.x,b.min.y,c.z));const root=new T.Group();root.add(g);return root;
}
function panel(s:LogisticsSlot){
 if(s.kind.startsWith('pit-')||s.kind.startsWith('queue-'))return unit(LOGISTICS_MODELS[s.kind],true);
 const g=unit(LOGISTICS_MODELS[s.kind]),b=new T.Box3().setFromObject(g),d=b.getSize(new T.Vector3()),long=Math.max(d.x,d.z);
 if(d.z>d.x)g.rotation.y=Math.PI/2;
 g.scale.setScalar(logisticsWidth(s.kind)/Math.max(long,.01));return g;
}
type Motion={time:number;duration:number;from:T.Vector3;to:T.Vector3;kind:'forklift'|'crew';slot?:LogisticsSlot;reverse:boolean;carrier?:'main'|'gate'};
const phaseText:Record<LogisticsState['phase'],string>={
 delivery:'Read the manifest and receive the correct truck.',
 'gate-delivery':'The folded dolly is staged. Unload the separate gate carrier.',
 'gate-collect':'Folded dolly collected. Collect the empty gate carrier too.',
 'gate-return':'Main dolly returned. Bring the empty gate carrier back.',
 'gate-dispatch':'Folded dolly loaded. Dispatch the separate gate carrier.',
 pair:'Assign the two-person game crew. One person cannot take the section.',
 build:'Choose the correct kit from the stillage, read the plan and fit the matching bay.',
 collect:'All kit fitted and recorded. Call the forklift back for the empty stillage.',
 inspect:'Compare every numbered bay with the game drawing and confirm handover.',
 show:'Show time! The planned kit is in place. Enjoy the finished event, then begin strike.',
 'strike-delivery':'Call the empty stillage back for the load-out.',
 strike:'Follow the reverse game build list: release hardware, then carry the piece back together.',
 dispatch:'Every piece and hardware token is accounted for. Return the loaded stillage to the truck.',
 complete:'Lovely. All kit and hardware returned, truck dispatched. Full shift complete.',
};
export class LogisticsShift {
 readonly root:HTMLElement;
 private state:LogisticsState;
 private scene=new T.Scene();
 private renderer:T.WebGLRenderer;
 private camera=new T.OrthographicCamera(-8,8,8,-8,.1,90);
 private view:HTMLElement;
 private hud:HTMLElement;
 private brief:HTMLElement;
 private voice:ChapterVoice;
 private controls:HTMLElement;
 private plan:HTMLElement;
 private observer:ResizeObserver;
 private abort=new AbortController();
 private rack:T.Group;
 private gateRack:T.Group|null=null;
 private carryFolded:T.Group|null=null;
 private carryQueue:T.Group|null=null;
 private carryQueueCaps:T.Mesh[]=[];
 private payload:T.Group[]=[];
 private gatePayload=new Map<string,T.Group>();
 private queuePayload=new Map<string,T.Group>();
 private tin:T.Group|null=null;
 private pieces=new Map<string,T.Group>();
 private locks=new Map<string,T.Mesh>();
 private crew=[human('#e9d139','#ba845d',true),human('#ed942d','#986443',true)];
 private fork=buildForklift(FORKLIFTS[0]);
 private truck:T.Group;
 private bulbs:T.Mesh[]=[];
 private spectators:ReturnType<typeof human>[]=[];
 private motion:Motion|null=null;
 private issue='';
 private time=0;
 private dead=false;
 constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,private job:LogisticsJob){
  this.state=readLogistics(job);
  this.root=document.createElement('section');this.root.className='bc-shift bl-shift';this.root.dataset.logistics=job.id;this.root.dataset.family=job.mode??'legacy';
  this.root.innerHTML='<header class="bc-head"><div><small>LOAD OUT / BARRIER LOGISTICS</small><h2>'+job.title+'</h2></div><button type="button" data-bl="exit">Shifts</button></header><div class="bl-hud" aria-live="polite"></div><div class="bc-view bl-view"><div class="bl-plan" aria-label="Fictional drawing"></div></div><div class="bl-console"><p class="bl-brief" aria-live="polite"></p><p class="bl-voice" aria-live="polite" hidden></p><div class="bl-controls"></div><small>Game drawing only · not real site or equipment instructions.</small></div>';
  this.view=this.root.querySelector('.bl-view')!;this.hud=this.root.querySelector('.bl-hud')!;this.brief=this.root.querySelector('.bl-brief')!;this.controls=this.root.querySelector('.bl-controls')!;this.plan=this.root.querySelector('.bl-plan')!;this.voice=new ChapterVoice(this.audio,this.root.querySelector<HTMLElement>('.bl-voice')!);
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.34;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.domElement.setAttribute('aria-label','3D delivery and build area');this.view.prepend(this.renderer.domElement);host.append(this.root);
  this.scene.background=new T.Color(job.mode==='queue'?'#5a6370':'#78926f');this.scene.add(new T.HemisphereLight(0xd9ebff,0xb5aa7e,2.2));
  const sun=new T.DirectionalLight(0xfff3dc,2.4);sun.position.set(-5,12,9);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.1,far:40});sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.025;this.scene.add(sun);
  addBox(this.scene,[34,.12,28],[0,-.085,0],job.mode==='queue'?'#7c8188':'#78895b');
  addBox(this.scene,[4.1,.025,14],[-3.9,-.004,.2],'#c2b99d');
  addBox(this.scene,[12,.025,6],[1,-.001,-.45],'#a7a99f');
  for(const z of [-4.1,3.1])addBox(this.scene,[11,.018,.05],[1,.027,z],'#fff0a8');
  for(const x of [-5.9,-1.85])addBox(this.scene,[.05,.018,14],[x,.029,.2],'#e9e4ce');
  for(let n=0;n<10;n++)addBox(this.scene,[.055,.024,.38],[-5.92,.035,n*1.1-4.8],'#e6c06b');
  const shield=job.id==='shield-stillage';
  this.stage(shield);
  this.rack=job.mode==='arena'?unit('pit-dolly-empty',true):job.mode==='queue'?this.queueCart():unit(shield?'steelshield-transport-stillage':'mojo-transport-stillage');this.scene.add(this.rack);
  if(job.mode==='arena'){this.carryFolded=unit('pit-folded',true);this.carryFolded.visible=false;this.scene.add(this.carryFolded);for(let i=0;i<foldedCargo(job).length;i++){const folded=unit('pit-folded',true);folded.position.set(0,PIT_DOLLY_VISUAL.deckY+i*PIT_DOLLY_VISUAL.stackStep,0);this.rack.add(folded);this.payload.push(folded);}
   if(gateCargo(job).length){this.gateRack=this.gateCarrier();this.scene.add(this.gateRack);for(const [index,slot] of gateCargo(job).entries()){const cargo=panel(slot);cargo.position.set(0,.18,index*1.28-.64*(gateCargo(job).length-1));this.gateRack.add(cargo);this.gatePayload.set(slot.id,cargo);}}
  }
  if(job.mode==='queue'){this.carryQueue=new T.Group();this.carryQueue.visible=false;this.scene.add(this.carryQueue);for(const side of [-1,1]){addCylinder(this.carryQueue,.16,.045,[side*.64,.025,0],'#7f929b',{metal:.75,seg:16});addCylinder(this.carryQueue,.035,.87,[side*.64,.49,0],'#adb7bc',{metal:.84,seg:12});const cap=addCylinder(this.carryQueue,.06,.13,[side*.64,.91,0],'#20262b',{metal:.25});cap.material=new T.MeshStandardMaterial({color:'#20262b',metalness:.25});this.carryQueueCaps.push(cap);}for(const [index,slot] of job.slots.entries()){const cargo=new T.Group();for(const side of [-1,1]){addCylinder(cargo,.16,.045,[side*.185,.025,0],'#7f929b',{metal:.75,seg:16});addCylinder(cargo,.035,.87,[side*.185,.49,0],'#adb7bc',{metal:.84,seg:12});addCylinder(cargo,.06,.13,[side*.185,.91,0],slot.kind==='queue-belt-chrome-red'?'#a82935':'#20262b',{metal:.25});}cargo.position.set((index%2-.5)*.75,.18,(Math.floor(index/2)-1)*.43);this.rack.add(cargo);this.queuePayload.set(slot.id,cargo);}}

  for(let i=0;i<job.slots.length;i++){
   const s=job.slots[i],g=panel(s);this.pieces.set(s.id,g);this.scene.add(g);
   const base=new T.Group();const width=logisticsWidth(s.kind);
   addBox(base,[width,.018,.47],[0,.02,0],'#304b4c');for(const z of [-.23,.23])addBox(base,[width,.025,.04],[0,.038,z],'#e9c85d');
   base.rotation.y=slotYaw(s);base.position.copy(target(s));this.scene.add(base);
   const marker=new T.Mesh(new T.SphereGeometry(.075,10,8),new T.MeshStandardMaterial({color:'#edc55a',emissive:'#a96d20',emissiveIntensity:.55}));marker.position.copy(target(s)).add(new T.Vector3(.12,.24,.44).applyAxisAngle(new T.Vector3(0,1,0),slotYaw(s))); this.locks.set(s.id,marker);this.scene.add(marker);
   // Legacy training carriers keep their earlier representation. Arena uses actual folded art; queue uses posts.
   if(job.mode)continue;
   const pack=new T.Group(),len=shield?Math.min(3.6,logisticsWidth(s.kind)):1.45;
   addBox(pack,[len,.12,.94],[0,.07,0],shield?'#376c48':'#a5aeac',{metal:.62});
   for(const x of [-len*.4,len*.4])addBox(pack,[.09,.145,.96],[x,.073,0],'#687d7c',{metal:.62});
   pack.position.set(0,.24+i*.123,0);this.rack.add(pack);this.payload.push(pack);
  }
  if(job.mode!=='queue'){this.tin=unit('stage-hardware-tin');this.tin.position.set(RACK.x+1.05,0,RACK.z+.95);this.scene.add(this.tin);}

  for(const p of this.crew)this.scene.add(p.root);
  this.fork.root.rotation.y=-Math.PI/2;this.scene.add(this.fork.root);
  this.truck=this.truckArt(job.truck);if(job.mode==='arena')this.truck.scale.x=1.25;this.truck.position.set(DOCK.x,0,3.55);this.truck.rotation.y=0;this.scene.add(this.truck);
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);
  this.root.addEventListener('click',e=>{
   const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-bl]');if(!b||b.disabled)return;
   const k=b.dataset.bl;
   if(k==='exit'){this.exit();return;}
   if(k==='reset'){this.voice.reset();this.state=newLogisticsState();this.motion=null;this.issue='';writeLogistics(this.job,this.state);this.sync();return;}
   if(this.motion)return;
   let action:LogisticsAction|null=null;
   if(k==='delivery')action={type:'delivery',truck:b.dataset.value as 'Rigid'|'Artic'};
   if(k==='pair')action={type:'pair',members:Number(b.dataset.value) as 1|2};
   if(k==='select')action={type:'select',kind:b.dataset.value as LogisticsKind};
   if(k==='rotate')action={type:'rotate'};
   if(k==='deselect')action={type:'deselect'};
   if(k==='fit')action={type:'fit',slot:b.dataset.value!};
   if(k==='bolt')action={type:'bolt',...(b.dataset.value!==undefined&&b.dataset.value!==''?{count:Number(b.dataset.value)}:{})};
   if(k==='gate-transport')action={type:'gate-transport'};
   if(k==='collect')action={type:'collect'};
   if(k==='inspect')action={type:'inspect',matches:b.dataset.value==='yes'};
   if(k==='close')action={type:'close'};
   if(k==='return-rack')action={type:'return-rack'};
   if(k==='unbolt')action={type:'unbolt',slot:b.dataset.value!};
   if(k==='return')action={type:'return'};
   if(k==='dispatch')action={type:'dispatch'};
   if(action)this.act(action);
  },{signal:this.abort.signal});
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();this.exit();}},{signal:this.abort.signal});
  this.resize();this.sync();
 }
 private gateCarrier(){const g=new T.Group();addBox(g,[2.35,.15,2.45],[0,.10,0],'#788989',{metal:.6});for(const x of [-1.1,1.1]){addBox(g,[.12,.75,2.45],[x,.48,0],'#a4afb0',{metal:.7});for(const z of [-1.14,1.14])addBox(g,[.12,.8,.12],[x,.50,z],'#66757d',{metal:.7});}for(const z of [-1,1])addBox(g,[2.35,.12,.11],[0,.08,z],'#3a494e',{metal:.6});return g;}
 private queueCart(){const g=new T.Group();addBox(g,[1.8,.12,1.46],[0,.13,0],'#76868a',{metal:.6});for(const x of [-.74,.74])for(const z of [-.62,.62])addCylinder(g,.10,.08,[x,.075,z],'#303943',{rot:[0,0,Math.PI/2],seg:12});addBox(g,[1.8,.07,.07],[0,.84,-.44],'#9facb0',{metal:.7});for(const x of [-.82,.82])addBox(g,[.07,.68,.07],[x,.5,-.44],'#9facb0',{metal:.7});return g;}
 private truckArt(type:'Rigid'|'Artic'){
  const g=new T.Group(),long=type==='Artic'?5.5:4.2;
  addBox(g,[1.9,.27,long],[0,.58,-1.2],'#303d48',{metal:.6});
  addBox(g,[1.8,1.68,1.46],[0,1.4,long*.5-1.15],'#ffe04f',{metal:.2});
  addBox(g,[1.58,.6,.10],[0,1.78,long*.5-.4],'#314a56',{rough:.24});
  addBox(g,[1.86,.16,.16],[0,.68,long*.5-.39],'#34424b');
  addBox(g,[1.97,.13,long-1.65],[0,.83,-1.94],'#899494',{metal:.7});
  for(const x of [-.9,.9])for(const z of (type==='Artic'?[-3.4,-2.45,-.25,1.1]:[-2.55,-1.65,.55])){
   addCylinder(g,.41,.28,[x,.43,z],'#242b31',{rot:[0,0,Math.PI/2],seg:16});addCylinder(g,.23,.31,[x,.43,z],'#89989d',{rot:[0,0,Math.PI/2],seg:12,metal:.66});
  }
  return g;
 }
 private stage(shield:boolean){
  if(this.job.mode==='queue'){
   addBox(this.scene,[15,.035,10],[1,.05,0],'#c9c5bd');for(let x=-6;x<8;x+=1.2)addBox(this.scene,[.022,.015,10],[x,.08,0],'#9c9990');for(let z=-5;z<5;z+=1.2)addBox(this.scene,[15,.015,.022],[1,.08,z],'#9c9990');addBox(this.scene,[15,3,.15],[1,1.5,-5.0],'#e3ddcf');addBox(this.scene,[4.8,1.05,1.0],[.85,.55,-3.45],'#334655');addBox(this.scene,[4.9,.08,1.10],[.85,1.12,-3.45],'#a9b3b8',{metal:.35});for(const x of [-.6,2.3])addBox(this.scene,[.64,.37,.06],[x,1.33,-3.55],'#1b2938');for(const x of [-5,6]){addBox(this.scene,[.72,3,.72],[x,1.5,-4.4],'#b3b7b2');addBox(this.scene,[.9,.08,.9],[x,.06,-4.4],'#9b9c95');}
   const canvas=document.createElement('canvas');canvas.width=768;canvas.height=128;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#243a4e';ctx.fillRect(0,0,768,128);ctx.fillStyle='#f2e7b4';ctx.font='700 58px system-ui';ctx.textAlign='center';ctx.fillText('WELCOME / RECEPTION',384,79);const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;const mesh=new T.Mesh(new T.PlaneGeometry(4.8,.8),new T.MeshBasicMaterial({map:tex}));mesh.position.set(.8,2.2,-4.91);this.scene.add(mesh);
  }else if(shield){
   for(const x of [-.4,3.6]){const tent=new T.Group();tent.position.set(x,0,-5.7);addBox(tent,[3.1,1.8,2.4],[0,.9,0],'#d8dacb');const roof=new T.Mesh(new T.ConeGeometry(2.45,1.1,4),new T.MeshStandardMaterial({color:'#e6e9dd'}));roof.rotation.y=Math.PI/4;roof.scale.z=.83;roof.position.y=2.35;tent.add(roof);this.scene.add(tent);}
  }else{
   addBox(this.scene,[7.6,.5,2.5],[1.4,.25,-4.7],'#26333d');addBox(this.scene,[7.6,.24,2.5],[1.4,.61,-4.7],'#62727a');
   addBox(this.scene,[7.6,3.5,.12],[1.4,2.1,-5.83],'#1f2938');
   const sign=document.createElement('canvas');sign.width=768;sign.height=168;
   const ctx=sign.getContext('2d')!;ctx.fillStyle='#182b47';ctx.fillRect(0,0,768,168);ctx.fillStyle='#ffcf49';ctx.textAlign='center';ctx.font='800 68px system-ui';ctx.fillText('LOAD OUT',384,78);ctx.font='700 27px system-ui';ctx.fillStyle='#dfe9f7';ctx.fillText('COCKNEY ENTERTAINMENT',384,127);
   const texture=new T.CanvasTexture(sign);texture.colorSpace=T.SRGBColorSpace;
   const screen=new T.Mesh(new T.PlaneGeometry(5.5,1.23),new T.MeshBasicMaterial({map:texture}));screen.position.set(1.4,2.1,-5.75);this.scene.add(screen);
   for(let n=0;n<7;n++)addBox(this.scene,[.017,.017,2.45],[-2.05+n*1.13,.742,-4.7],'#8997a0');
   for(const x of [-2.2,5.0]){
    addBox(this.scene,[.18,3.5,.18],[x,2.2,-3.6],'#a6b8bf',{metal:.65});
    for(let i=0;i<3;i++){addBox(this.scene,[.9,.75,.72],[x,.95+i*.79,-4.6],'#16222b');addBox(this.scene,[.82,.65,.035],[x,.95+i*.79,-4.22],'#414a51');}
   }
   addBox(this.scene,[7.35,.17,.17],[1.4,3.95,-3.6],'#a6b8bf',{metal:.65});
   for(const [i,x] of [-1.55,-.1,1.4,2.9,4.4].entries()){
    const m=new T.Mesh(new T.SphereGeometry(.16,12,8),new T.MeshStandardMaterial({color:i%2?'#b95681':'#569cde',emissive:'#000000'}));m.position.set(x,3.78,-3.5);this.scene.add(m);this.bulbs.push(m);
   }
  }
  for(let i=0;i<8;i++){const p=human(['#8d5167','#456c99','#c7ad65','#6d674e'][i%4],['#b47f58','#7f4b35','#d4a487'][i%3]);this.spectators.push(p);this.scene.add(p.root);p.root.visible=false;}
 }
 private act(action:LogisticsAction){
  const before=this.state,{state,issue}=logisticsStep(this.job,before,action);this.state=state;this.issue=issue??'';
  if(issue){this.audio.play('invalid');writeLogistics(this.job,state);this.sync();return;}
  const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?.08:1.45;
  if(action.type==='delivery'||action.type==='collect'||action.type==='return-rack'||action.type==='dispatch'||action.type==='gate-transport'){
   const gate=action.type==='gate-transport',rack=gate?GATE_RACK:RACK,dock=gate?GATE_DOCK:gateCargo(this.job).length?ARENA_DOCK:DOCK;const reverse=action.type==='collect'||action.type==='dispatch'||gate&&['gate-collect','gate-dispatch'].includes(before.phase);
   this.motion={time:0,duration,from:reverse?rack.clone():dock.clone(),to:reverse?dock.clone():rack.clone(),kind:'forklift',reverse,carrier:gate?'gate':'main'};
   this.audio.play('pickup');
  }
  if(action.type==='fit'||action.type==='return'){
   const id=action.type==='fit'?action.slot:before.active;
   const slot=this.job.slots.find(s=>s.id===id);
   if(slot){
    const reverse=action.type==='return';
    const rack=isSeparateGate(this.job,slot.kind)?GATE_RACK:RACK;this.motion={time:0,duration:duration*.9,from:reverse?target(slot):rack.clone(),to:reverse?rack.clone():target(slot),kind:'crew',slot,reverse};
    this.audio.play('pickup');
   }
  }
  if(this.job.mode!=='queue'&&(action.type==='bolt'||action.type==='unbolt'))void this.audio.playYard('kit.barrier_1');
  if(action.type==='inspect')this.audio.play('complete');
  if(this.state.phase==='complete'){markCrew('Barriers');this.audio.play('complete');}
  writeLogistics(this.job,state);this.sync();
 }
 private resize(){
  if(this.dead)return;
  const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;
  const a=w/h,phase=this.state.phase,transport=['delivery','gate-delivery','pair','collect','gate-collect','strike-delivery','gate-return','dispatch','gate-dispatch'].includes(phase)||this.motion?.kind==='forklift';
  const show=phase==='show',centerX=transport?-4.9:show?1.85:.4,centerZ=transport?(this.job.mode?2.6:1.25):(this.job.mode?-.55:-.95);
  const hw=Math.max(transport?4.7:show?5.0:7.0,4.4*a),hh=hw/a;
  Object.assign(this.camera,{left:-hw,right:hw,top:hh,bottom:-hh});
  this.camera.position.set(centerX+(a<.9?2.8:7.0),13.5,centerZ+16);this.camera.lookAt(centerX,.55,centerZ);this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(w,h,false);this.align();
 }
 private align(){
  for(const b of this.plan.querySelectorAll<HTMLElement>('[data-slot]')){
   const s=this.job.slots.find(t=>t.id===b.dataset.slot);if(!s)continue;
   const p=target(s).add(new T.Vector3(0,.11,.62)).project(this.camera);
   b.style.left=(p.x*.5+.5)*100+'%';const index=this.job.slots.indexOf(s);b.style.top=this.job.mode?'calc('+((.5-p.y*.5)*100)+'% + '+((index%2?10:-9))+'px)':(.5-p.y*.5)*100+'%';
  }
 }
 private sync(){
  const s=this.state,total=this.job.slots.length;
  const cue=this.job.mode==='arena'&&s.phase==='build'||this.job.mode&&s.phase==='inspect'?barrierOperationsCue('pit-stillage',s.phase):this.job.mode?null:barrierOperationsCue(this.job.id,s.phase);this.voice.enter(s.phase,cue);
  this.root.dataset.phase=s.phase;this.root.dataset.busy=String(!!this.motion);this.root.dataset.installed=String(s.installed.length);this.root.dataset.placed=String(s.placed.length);
  const tokens=totalHardware(this.job);this.hud.textContent='Fitted '+s.installed.length+' / '+total+(this.job.mode==='queue'?'':' · Hardware tin '+s.bolts+' / '+(s.phase==='delivery'?0:tokens))+' · Crew '+(s.crew?'2/2':'0/2');
  this.root.dataset.folded=String(foldedCargo(this.job).filter(p=>!s.placed.includes(p.id)).length);this.root.dataset.gates=String(gateCargo(this.job).filter(p=>!s.placed.includes(p.id)).length);
  this.brief.textContent=this.issue||(this.job.mode==='arena'&&s.phase==='build'?'Match the drawing part and arrow. The folded section is carried by the pair; account for its game bolts.':this.job.mode==='arena'&&s.phase==='collect'?'Every game fitting is accounted for. Call the forklift for the empty dolly.':this.job.mode==='queue'&&s.phase==='build'?'Read the reception floor plan. Match each pair’s belt colour and facing arrow.':s.phase==='build'&&this.job.id==='shield-stillage'?'Plan: H high panel · L low panel · P pedestrian gate · V vehicle gate. Match the numbered bay and arrow.':phaseText[s.phase]);
  const B=(text:string,action:string,v='',disabled=false,pressed=false)=>'<button type="button" data-bl="'+action+'" data-value="'+v+'" '+(disabled||this.motion?'disabled ':'')+(pressed?'aria-pressed="true" ':'')+'>'+text+'</button>';
  let html='';
  if(s.phase==='delivery')html='<p class="bl-manifest">Delivery manifest: <b>'+this.job.truck+'</b> · '+total+(this.job.mode==='arena'?' total · '+foldedCargo(this.job).length+'/'+PIT_DOLLY_VISUAL.capacity+' folded on dolly · '+gateCargo(this.job).length+' separate gate cargo':this.job.mode==='queue'?' pairs / '+(total*2)+' posts on cart' :' pieces in stillage')+'</p>'+B('Receive rigid','delivery','Rigid')+B('Receive artic','delivery','Artic');
  if(s.phase==='gate-delivery')html=B('Unload separate gate carrier','gate-transport');
  if(s.phase==='gate-collect')html=B('Collect empty gate carrier','gate-transport');
  if(s.phase==='gate-return')html=B('Bring empty gate carrier back','gate-transport');
  if(s.phase==='gate-dispatch')html=B('Load gate carrier onto truck','gate-transport');
  if(s.phase==='pair')html=B('Send one','pair','1')+B('Assign two crew','pair','2');
  if(s.phase==='build'){
   if(s.active){const part=this.job.slots.find(t=>t.id===s.active)!;const count=logisticsHardware(this.job,part.kind);html=this.job.mode==='arena'?'<p>Drawing '+part.id+' · '+LOGISTICS_NAMES[part.kind]+' · '+count+' game bolt'+(count===1?'':'s')+'</p>'+B('Record 1 game bolt','bolt','1')+B('Record 2 game bolts','bolt','2'):this.job.mode==='queue'?B('Confirm '+s.active+' belt module','bolt','0'):B('Record '+s.active+' hardware from tin','bolt');}
   else{
    const kinds=[...new Set(this.job.slots.map(t=>t.kind))];
    html=(this.job.mode&&s.kind?'<p>Selected: <b>'+LOGISTICS_NAMES[s.kind]+'</b> · Match the bay below.</p>'+B('Change kit','deselect'):kinds.map(k=>{const count=remainingStock(this.job,s,k);return '<button class="bl-kit" type="button" data-bl="select" data-value="'+k+'" aria-pressed="'+(s.kind===k)+'" '+(!count||this.motion?'disabled':'')+'><img src="'+thumbnail(LOGISTICS_MODELS[k])+'" alt=""><span>'+LOGISTICS_NAMES[k]+' · '+count+'</span></button>';}).join(''));
    if(s.kind)html+=B('Turn 90° · '+logisticsTurnLabel(this.job,s.turn),'rotate')+'<div class="bl-bays">'+this.job.slots.filter(t=>!s.placed.includes(t.id)).map(t=>B(t.id+' '+kindCode[t.kind]+' '+logisticsTurnLabel(this.job,t.turn)+(t.requires?' · '+t.requires.join('+')+' first':''),'fit',t.id)).join('')+'</div>';
   }
  }
  if(s.phase==='collect')html=B(this.job.mode==='arena'?'Collect empty dolly':this.job.mode==='queue'?'Collect empty cart':'Collect empty stillage','collect');
  if(s.phase==='inspect')html=B('Not checked','inspect','no')+B('Drawing and kit match','inspect','yes');
  if(s.phase==='show')html=B('End show · start strike','close');
  if(s.phase==='strike-delivery')html=B(this.job.mode==='arena'?'Bring empty dolly back':this.job.mode==='queue'?'Bring empty cart back':'Bring empty stillage back','return-rack');
  if(s.phase==='strike'){
   if(s.active)html=B('Pair carry '+s.active+' to '+(this.job.mode==='queue'?'cart':isSeparateGate(this.job,this.job.slots.find(t=>t.id===s.active)!.kind)?'gate carrier':this.job.mode==='arena'?'dolly':'stillage'),'return');
   else html='<div class="bl-bays">'+s.installed.map(id=>B((this.job.mode==='queue'?'Release ':'Release ')+id,'unbolt',id)).join('')+'</div><small>Reverse list: '+[...s.installed].reverse().join(' → ')+'</small>';
  }
  if(s.phase==='dispatch')html=B(this.job.mode==='arena'?'Load folded dolly onto truck':this.job.mode==='queue'?'Load cart onto truck':'Load stillage onto truck','dispatch');
  if(s.phase==='complete')html='<p>FULL SHIFT COMPLETE · '+s.mistakes+' corrections</p>'+B('Play again','reset');
  this.controls.innerHTML=html;
  this.plan.hidden=!(s.phase==='build'||s.phase==='inspect'||s.phase==='strike');
  this.plan.innerHTML=this.job.slots.map(t=>{
   const fitted=s.installed.includes(t.id),placed=s.placed.includes(t.id),enabled=!this.motion&&s.phase==='build'&&s.kind&&!s.active&&!placed;
   return '<button class="bl-slot '+(fitted?'fitted':placed?'loose':'')+'" data-slot="'+t.id+'" data-bl="fit" data-value="'+t.id+'" '+(!enabled?'disabled':'')+' aria-label="'+t.id+' '+LOGISTICS_NAMES[t.kind]+' '+logisticsTurnLabel(this.job,t.turn)+'">'+t.id+' '+(this.job.mode?'':kindCode[t.kind]+' ')+logisticsTurnLabel(this.job,t.turn)+(fitted?' ✓':'')+'</button>';
  }).join('');
  this.resize();this.sceneSync();
 }
 private sceneSync(){
  const s=this.state,phase=s.phase,returning=this.motion?.kind==='crew'&&this.motion.reverse?this.motion.slot?.id:null;
  if(this.carryFolded)this.carryFolded.visible=false;if(this.carryQueue)this.carryQueue.visible=false;
  const dock=gateCargo(this.job).length?ARENA_DOCK:DOCK;const rackAt=['gate-delivery','pair','build','collect','gate-return','strike','dispatch'].includes(phase)?RACK:dock;
  this.rack.position.copy(rackAt);if(rackAt===dock)this.rack.position.y=.9;this.rack.visible=phase!=='complete';
  this.payload.forEach((p,i)=>p.visible=i<(this.job.mode==='arena'?foldedCargo(this.job).filter(t=>!s.placed.includes(t.id)&&t.id!==returning).length:this.job.slots.length-s.placed.length));
  if(this.gateRack){const at=['pair','build','collect','gate-collect','strike','dispatch','gate-dispatch'].includes(phase)?GATE_RACK:GATE_DOCK;this.gateRack.position.copy(at);if(at===GATE_DOCK)this.gateRack.position.y=.9;this.gateRack.visible=phase!=='complete';this.gatePayload.forEach((p,id)=>p.visible=!s.placed.includes(id)&&id!==returning);}
  this.queuePayload.forEach((p,id)=>p.visible=!s.placed.includes(id)&&id!==returning);
  for(const slot of this.job.slots){
   const p=this.pieces.get(slot.id)!;p.visible=s.placed.includes(slot.id);p.position.copy(target(slot));p.rotation.y=slotYaw(slot);
   this.locks.get(slot.id)!.visible=s.installed.includes(slot.id);
  }
  this.crew.forEach((p,i)=>{p.root.visible=phase!=='delivery'&&phase!=='complete';p.root.position.copy(this.job.mode?ARENA_CREW:CREW).add(new T.Vector3(i===0?-.45:.45,0,0));pose(p,0);});
  this.fork.root.position.set(-4.5,0,this.gateRack?6.1:4.5);this.fork.root.rotation.y=Math.PI;this.fork.carriage.position.y=.34;
  this.fork.root.visible=phase!=='complete';this.truck.visible=phase!=='complete';
 }
 update(dt:number){
  this.time+=dt;
  if(this.motion){
   const m=this.motion,u=clamp((m.time+=dt)/m.duration),walk=ease(u),p=m.from.clone().lerp(m.to,walk);
   if(m.kind==='forklift'){
    const carrier=m.carrier==='gate'?this.gateRack!:this.rack;carrier.visible=true;carrier.position.copy(p);carrier.position.y=(m.reverse?.9*walk:.9*(1-walk))+.12*Math.sin(Math.PI*u);
    // Follow vehicle and carrier together; its front remains toward the rack.
    this.fork.root.visible=true;this.fork.root.rotation.y=-Math.PI/2;
    this.fork.root.position.copy(p).add(new T.Vector3(2.05,0,0));this.fork.carriage.position.y=.34+carrier.position.y;
    this.fork.wheels.forEach(w=>w.spin.rotation.x=(m.reverse?-1:1)*u*14);
    if(!m.reverse&&m.carrier!=='gate')this.payload.forEach((part,i)=>part.visible=i<(this.job.mode==='arena'?foldedCargo(this.job).filter(t=>!this.state.placed.includes(t.id)).length:this.job.slots.length-this.state.placed.length));
   }else if(m.slot){
    const panel=this.pieces.get(m.slot.id)!,folded=this.job.mode==='arena'&&!isSeparateGate(this.job,m.slot.kind),carry=folded?this.carryFolded:this.job.mode==='queue'?this.carryQueue:null;
    panel.visible=!carry;panel.position.copy(p);panel.position.y+=.18*Math.sin(Math.PI*u);panel.rotation.y=slotYaw(m.slot);
    if(carry===this.carryQueue)for(const cap of this.carryQueueCaps)(cap.material as T.MeshStandardMaterial).color.set(m.slot.kind==='queue-belt-chrome-red'?'#a82935':'#20262b');
    if(carry){carry.visible=true;carry.position.copy(p);carry.position.y=folded?.32+.3*Math.sin(Math.PI*u):.12+.15*Math.sin(Math.PI*u);carry.rotation.y=slotYaw(m.slot);}
    const yaw=Math.atan2(m.to.x-m.from.x,m.to.z-m.from.z);
    const width=logisticsWidth(m.slot.kind),offset=new T.Vector3(Math.cos(slotYaw(m.slot))*width*.40,0,-Math.sin(slotYaw(m.slot))*width*.40);
    this.crew.forEach((c,i)=>{c.root.position.copy(p).addScaledVector(offset,i?1:-1);c.root.position.add(new T.Vector3(0,0,.45));c.root.rotation.y=yaw;pose(c,u*Math.PI*10,true);});
   }
   if(u===1){this.motion=null;this.sceneSync();this.sync();}
  }
  if(this.state.phase==='show'){
   this.spectators.forEach((p,i)=>{p.root.visible=true;if(this.job.mode==='queue'){p.root.visible=i<6;p.root.position.set(-2.1+((this.time*.8+i*1.0)%6.1),.08,-.85);p.root.rotation.y=Math.PI/2;}else{p.root.position.set(-.7+i*.66,0,this.job.mode==='arena'?3.65:this.job.id==='shield-stillage'?1.8:2.4);p.root.rotation.y=Math.PI;}pose(p,this.time*6+i);});
   this.bulbs.forEach((b,i)=>{const m=b.material as T.MeshStandardMaterial;m.emissive.set(i%2?'#bd478a':'#28a6ff');m.emissiveIntensity=1.6+.6*Math.sin(this.time*3+i);});
  }else{this.spectators.forEach(p=>p.root.visible=false);this.bulbs.forEach(b=>{(b.material as T.MeshStandardMaterial).emissiveIntensity=0;});}
  this.renderer.render(this.scene,this.camera);this.root.dataset.rendered='true';
 }
 destroy(){
  this.dead=true;this.voice.destroy();this.abort.abort();this.observer.disconnect();this.fork.dispose();
  // Kit and shared forklift materials belong to their caches; only dispose locally
  // authored geometry that was not cloned from one of those templates.
  this.scene.remove(this.rack);if(this.gateRack)this.scene.remove(this.gateRack);if(this.carryFolded)this.scene.remove(this.carryFolded);if(this.tin)this.scene.remove(this.tin);this.scene.remove(this.fork.root);for(const p of this.pieces.values())this.scene.remove(p);
  for(const c of this.carryQueueCaps)(c.material as T.MeshStandardMaterial).dispose();
  this.scene.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();const materials=Array.isArray(o.material)?o.material:[o.material];for(const m of materials)if(m instanceof T.MeshBasicMaterial&&m.map){m.map.dispose();m.dispose();}}});
  this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}

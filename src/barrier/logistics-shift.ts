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
import {LOGISTICS_MODELS,LOGISTICS_NAMES,newLogisticsState,logisticsStep,remainingStock,logisticsWidth,readLogistics,writeLogistics,type LogisticsAction,type LogisticsJob,type LogisticsKind,type LogisticsState,type LogisticsSlot} from './logistics-plan';
import './logistics-shift.css';

export const preloadLogistics=()=>loadKitModels([...LOGISTICS_KIT.map(p=>p.id),'mojo-front-barrier']);
const RACK=new T.Vector3(-3.8,0,1.6),DOCK=new T.Vector3(-7.4,0,1.6);
const CREW=new T.Vector3(-3.8,0,3.2);
const clamp=(n:number)=>T.MathUtils.clamp(n,0,1);
const ease=(n:number)=>n*n*(3-2*n);
const target=(s:LogisticsSlot)=>new T.Vector3(s.x,0,s.z);
const kindCode:Record<LogisticsKind,string>={mojo:'M','shield-high':'H','shield-low':'L','shield-person':'P','shield-vehicle':'V'};
const thumbnail=(id:string)=>KIT_COMPONENT_THUMBNAILS[id]??'';
function unit(id:string){
 const original=kitModel(id as KitModelId);if(!original)throw new Error('Barrier logistics artwork unavailable: '+id);
 const g=original.clone(true),b=new T.Box3().setFromObject(g),c=b.getCenter(new T.Vector3());
 g.position.sub(new T.Vector3(c.x,b.min.y,c.z));const root=new T.Group();root.add(g);return root;
}
function panel(s:LogisticsSlot){
 const g=unit(LOGISTICS_MODELS[s.kind]),b=new T.Box3().setFromObject(g),d=b.getSize(new T.Vector3()),long=Math.max(d.x,d.z);
 if(d.z>d.x)g.rotation.y=Math.PI/2;
 g.scale.setScalar(logisticsWidth(s.kind)/Math.max(long,.01));return g;
}
type Motion={time:number;duration:number;from:T.Vector3;to:T.Vector3;kind:'forklift'|'crew';slot?:LogisticsSlot;reverse:boolean};
const phaseText:Record<LogisticsState['phase'],string>={
 delivery:'Read the manifest and receive the correct truck.',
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
 private payload:T.Group[]=[];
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
  this.root=document.createElement('section');this.root.className='bc-shift bl-shift';this.root.dataset.logistics=job.id;
  this.root.innerHTML='<header class="bc-head"><div><small>LOAD OUT / BARRIER LOGISTICS</small><h2>'+job.title+'</h2></div><button type="button" data-bl="exit">Shifts</button></header><div class="bl-hud" aria-live="polite"></div><div class="bc-view bl-view"><div class="bl-plan" aria-label="Fictional drawing"></div></div><div class="bl-console"><p class="bl-brief" aria-live="polite"></p><p class="bl-voice" aria-live="polite" hidden></p><div class="bl-controls"></div><small>Game drawing only · not real site or equipment instructions.</small></div>';
  this.view=this.root.querySelector('.bl-view')!;this.hud=this.root.querySelector('.bl-hud')!;this.brief=this.root.querySelector('.bl-brief')!;this.controls=this.root.querySelector('.bl-controls')!;this.plan=this.root.querySelector('.bl-plan')!;this.voice=new ChapterVoice(this.audio,this.root.querySelector<HTMLElement>('.bl-voice')!);
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.34;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.domElement.setAttribute('aria-label','3D delivery and build area');this.view.prepend(this.renderer.domElement);host.append(this.root);
  this.scene.background=new T.Color('#78926f');this.scene.add(new T.HemisphereLight(0xd9ebff,0xb5aa7e,2.2));
  const sun=new T.DirectionalLight(0xfff3dc,2.4);sun.position.set(-5,12,9);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.1,far:40});sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.025;this.scene.add(sun);
  addBox(this.scene,[34,.12,28],[0,-.085,0],'#78895b');
  addBox(this.scene,[4.1,.025,14],[-3.9,-.004,.2],'#c2b99d');
  addBox(this.scene,[12,.025,6],[1,-.001,-.45],'#a7a99f');
  for(const z of [-4.1,3.1])addBox(this.scene,[11,.018,.05],[1,.027,z],'#fff0a8');
  for(const x of [-5.9,-1.85])addBox(this.scene,[.05,.018,14],[x,.029,.2],'#e9e4ce');
  for(let n=0;n<10;n++)addBox(this.scene,[.055,.024,.38],[-5.92,.035,n*1.1-4.8],'#e6c06b');
  const shield=job.id==='shield-stillage';
  this.stage(shield);
  this.rack=unit(shield?'steelshield-transport-stillage':'mojo-transport-stillage');this.scene.add(this.rack);
  for(let i=0;i<job.slots.length;i++){
   const s=job.slots[i],g=panel(s);this.pieces.set(s.id,g);this.scene.add(g);
   const base=new T.Group();const width=logisticsWidth(s.kind);
   addBox(base,[width,.018,.47],[0,.02,0],'#304b4c');for(const z of [-.23,.23])addBox(base,[width,.025,.04],[0,.038,z],'#e9c85d');
   base.rotation.y=s.turn*Math.PI/2;base.position.copy(target(s));this.scene.add(base);
   const marker=new T.Mesh(new T.SphereGeometry(.075,10,8),new T.MeshStandardMaterial({color:'#edc55a',emissive:'#a96d20',emissiveIntensity:.55}));marker.position.copy(target(s)).add(new T.Vector3(.12,.24,.44));this.locks.set(s.id,marker);this.scene.add(marker);
   // Counted transport contents; neutral compact bars make the remaining stock visible.
   const pack=new T.Group(),len=shield?Math.min(3.6,logisticsWidth(s.kind)):1.45;
   addBox(pack,[len,.12,.94],[0,.07,0],shield?'#376c48':'#a5aeac',{metal:.62});
   for(const x of [-len*.4,len*.4])addBox(pack,[.09,.145,.96],[x,.073,0],'#687d7c',{metal:.62});
   pack.position.set(0,.24+i*.123,0);this.rack.add(pack);this.payload.push(pack);
  }
  const tin=unit('stage-hardware-tin');tin.position.set(RACK.x+1.05,0,RACK.z+.95);this.scene.add(tin);
  for(const p of this.crew)this.scene.add(p.root);
  this.fork.root.rotation.y=-Math.PI/2;this.scene.add(this.fork.root);
  this.truck=this.truckArt(job.truck);this.truck.position.set(DOCK.x,0,3.55);this.truck.rotation.y=0;this.scene.add(this.truck);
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
   if(k==='fit')action={type:'fit',slot:b.dataset.value!};
   if(k==='bolt')action={type:'bolt'};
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
  if(shield){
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
  if(action.type==='delivery'||action.type==='collect'||action.type==='return-rack'||action.type==='dispatch'){
   const reverse=action.type==='collect'||action.type==='dispatch';
   this.motion={time:0,duration,from:reverse?RACK.clone():DOCK.clone(),to:reverse?DOCK.clone():RACK.clone(),kind:'forklift',reverse};
   this.audio.play('pickup');
  }
  if(action.type==='fit'||action.type==='return'){
   const id=action.type==='fit'?action.slot:before.active;
   const slot=this.job.slots.find(s=>s.id===id);
   if(slot){
    const reverse=action.type==='return';
    this.motion={time:0,duration:duration*.9,from:reverse?target(slot):RACK.clone(),to:reverse?RACK.clone():target(slot),kind:'crew',slot,reverse};
    this.audio.play('pickup');
   }
  }
  if(action.type==='bolt'||action.type==='unbolt')void this.audio.playYard('kit.barrier_1');
  if(action.type==='inspect')this.audio.play('complete');
  if(this.state.phase==='complete'){markCrew('Barriers');this.audio.play('complete');}
  writeLogistics(this.job,state);this.sync();
 }
 private resize(){
  if(this.dead)return;
  const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;
  const a=w/h,phase=this.state.phase,transport=['delivery','pair','collect','strike-delivery','dispatch'].includes(phase)||this.motion?.kind==='forklift';
  const show=phase==='show',centerX=transport?-4.9:show?1.85:.4,centerZ=transport?1.25:-.95;
  const hw=Math.max(transport?4.7:show?5.0:7.0,4.4*a),hh=hw/a;
  Object.assign(this.camera,{left:-hw,right:hw,top:hh,bottom:-hh});
  this.camera.position.set(centerX+(a<.9?2.8:7.0),13.5,centerZ+16);this.camera.lookAt(centerX,.55,centerZ);this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(w,h,false);this.align();
 }
 private align(){
  for(const b of this.plan.querySelectorAll<HTMLElement>('[data-slot]')){
   const s=this.job.slots.find(t=>t.id===b.dataset.slot);if(!s)continue;
   const p=target(s).add(new T.Vector3(0,.11,.62)).project(this.camera);
   b.style.left=(p.x*.5+.5)*100+'%';b.style.top=(.5-p.y*.5)*100+'%';
  }
 }
 private sync(){
  const s=this.state,total=this.job.slots.length;
  this.voice.enter(s.phase,barrierOperationsCue(this.job.id,s.phase));
  this.root.dataset.phase=s.phase;this.root.dataset.busy=String(!!this.motion);this.root.dataset.installed=String(s.installed.length);this.root.dataset.placed=String(s.placed.length);
  this.hud.textContent='Fitted '+s.installed.length+' / '+total+' · Hardware tin '+s.bolts+' / '+(s.phase==='delivery'?0:total)+' · Crew '+(s.crew?'2/2':'0/2');
  this.brief.textContent=this.issue||(s.phase==='build'&&this.job.id==='shield-stillage'?'Plan: H high panel · L low panel · P pedestrian gate · V vehicle gate. Match the numbered bay and arrow.':phaseText[s.phase]);
  const B=(text:string,action:string,v='',disabled=false,pressed=false)=>'<button type="button" data-bl="'+action+'" data-value="'+v+'" '+(disabled||this.motion?'disabled ':'')+(pressed?'aria-pressed="true" ':'')+'>'+text+'</button>';
  let html='';
  if(s.phase==='delivery')html='<p class="bl-manifest">Delivery manifest: <b>'+this.job.truck+'</b> · '+total+' pieces in stillage</p>'+B('Receive rigid','delivery','Rigid')+B('Receive artic','delivery','Artic');
  if(s.phase==='pair')html=B('Send one','pair','1')+B('Assign two crew','pair','2');
  if(s.phase==='build'){
   if(s.active)html=B('Record '+s.active+' hardware from tin','bolt');
   else{
    const kinds=[...new Set(this.job.slots.map(t=>t.kind))];
    html=kinds.map(k=>{const count=remainingStock(this.job,s,k);return '<button class="bl-kit" type="button" data-bl="select" data-value="'+k+'" aria-pressed="'+(s.kind===k)+'" '+(!count||this.motion?'disabled':'')+'><img src="'+thumbnail(LOGISTICS_MODELS[k])+'" alt=""><span>'+LOGISTICS_NAMES[k]+' · '+count+'</span></button>';}).join('');
    if(s.kind)html+=B('Turn 90° · '+(s.turn?'↕':'↔'),'rotate')+'<div class="bl-bays">'+this.job.slots.filter(t=>!s.placed.includes(t.id)).map(t=>B(t.id+' '+kindCode[t.kind]+' '+(t.turn?'↕':'↔'),'fit',t.id)).join('')+'</div>';
   }
  }
  if(s.phase==='collect')html=B('Collect empty stillage','collect');
  if(s.phase==='inspect')html=B('Not checked','inspect','no')+B('Drawing and kit match','inspect','yes');
  if(s.phase==='show')html=B('End show · start strike','close');
  if(s.phase==='strike-delivery')html=B('Bring empty stillage back','return-rack');
  if(s.phase==='strike'){
   if(s.active)html=B('Pair carry '+s.active+' back to stillage','return');
   else html='<div class="bl-bays">'+s.installed.map(id=>B('Release '+id,'unbolt',id)).join('')+'</div><small>Reverse list: '+[...s.installed].reverse().join(' → ')+'</small>';
  }
  if(s.phase==='dispatch')html=B('Load stillage onto truck','dispatch');
  if(s.phase==='complete')html='<p>FULL SHIFT COMPLETE · '+s.mistakes+' corrections</p>'+B('Play again','reset');
  this.controls.innerHTML=html;
  this.plan.hidden=!(s.phase==='build'||s.phase==='inspect'||s.phase==='strike');
  this.plan.innerHTML=this.job.slots.map(t=>{
   const fitted=s.installed.includes(t.id),placed=s.placed.includes(t.id),enabled=!this.motion&&s.phase==='build'&&s.kind&&!s.active&&!placed;
   return '<button class="bl-slot '+(fitted?'fitted':placed?'loose':'')+'" data-slot="'+t.id+'" data-bl="fit" data-value="'+t.id+'" '+(!enabled?'disabled':'')+' aria-label="'+t.id+' '+LOGISTICS_NAMES[t.kind]+' '+(t.turn?'cross':'along')+'">'+t.id+' '+kindCode[t.kind]+' '+(t.turn?'↕':'↔')+(fitted?' ✓':'')+'</button>';
  }).join('');
  this.resize();this.sceneSync();
 }
 private sceneSync(){
  const s=this.state,phase=s.phase;
  const rackAt=['pair','build','collect','strike','dispatch'].includes(phase)?RACK:DOCK;
  this.rack.position.copy(rackAt);if(rackAt===DOCK)this.rack.position.y=.9;this.rack.visible=phase!=='complete';
  this.payload.forEach((p,i)=>p.visible=i<this.job.slots.length-s.placed.length);
  for(const slot of this.job.slots){
   const p=this.pieces.get(slot.id)!;p.visible=s.placed.includes(slot.id);p.position.copy(target(slot));p.rotation.y=slot.turn*Math.PI/2;
   this.locks.get(slot.id)!.visible=s.installed.includes(slot.id);
  }
  this.crew.forEach((p,i)=>{p.root.visible=phase!=='delivery'&&phase!=='complete';p.root.position.copy(CREW).add(new T.Vector3(i===0?-.45:.45,0,0));pose(p,0);});
  this.fork.root.position.set(-4.5,0,4.5);this.fork.root.rotation.y=Math.PI;this.fork.carriage.position.y=.34;
  this.fork.root.visible=phase!=='complete';this.truck.visible=phase!=='complete';
 }
 update(dt:number){
  this.time+=dt;
  if(this.motion){
   const m=this.motion,u=clamp((m.time+=dt)/m.duration),walk=ease(u),p=m.from.clone().lerp(m.to,walk);
   if(m.kind==='forklift'){
    this.rack.visible=true;this.rack.position.copy(p);this.rack.position.y=(m.reverse?.9*walk:.9*(1-walk))+.12*Math.sin(Math.PI*u);
    // Follow vehicle and carrier together; its front remains toward the rack.
    this.fork.root.visible=true;this.fork.root.rotation.y=-Math.PI/2;
    this.fork.root.position.copy(p).add(new T.Vector3(2.05,0,0));this.fork.carriage.position.y=.34+this.rack.position.y;
    this.fork.wheels.forEach(w=>w.spin.rotation.x=(m.reverse?-1:1)*u*14);
    if(!m.reverse)this.payload.forEach((part,i)=>part.visible=i<this.job.slots.length-this.state.placed.length);
   }else if(m.slot){
    const panel=this.pieces.get(m.slot.id)!;panel.visible=true;panel.position.copy(p);panel.position.y+=.18*Math.sin(Math.PI*u);panel.rotation.y=m.slot.turn*Math.PI/2;
    const yaw=Math.atan2(m.to.x-m.from.x,m.to.z-m.from.z);
    const width=logisticsWidth(m.slot.kind),offset=new T.Vector3(Math.cos(m.slot.turn*Math.PI/2)*width*.40,0,-Math.sin(m.slot.turn*Math.PI/2)*width*.40);
    this.crew.forEach((c,i)=>{c.root.position.copy(p).addScaledVector(offset,i?1:-1);c.root.position.add(new T.Vector3(0,0,.45));c.root.rotation.y=yaw;pose(c,u*Math.PI*10,true);});
   }
   if(u===1){this.motion=null;this.sceneSync();this.sync();}
  }
  if(this.state.phase==='show'){
   this.spectators.forEach((p,i)=>{p.root.visible=true;p.root.position.set(-.7+i*.66,0,this.job.id==='shield-stillage'?1.8:2.4);p.root.rotation.y=Math.PI;pose(p,this.time*6+i);});
   this.bulbs.forEach((b,i)=>{const m=b.material as T.MeshStandardMaterial;m.emissive.set(i%2?'#bd478a':'#28a6ff');m.emissiveIntensity=1.6+.6*Math.sin(this.time*3+i);});
  }else{this.spectators.forEach(p=>p.root.visible=false);this.bulbs.forEach(b=>{(b.material as T.MeshStandardMaterial).emissiveIntensity=0;});}
  this.renderer.render(this.scene,this.camera);this.root.dataset.rendered='true';
 }
 destroy(){
  this.dead=true;this.voice.destroy();this.abort.abort();this.observer.disconnect();this.fork.dispose();
  // Kit and shared forklift materials belong to their caches; only dispose locally
  // authored geometry that was not cloned from one of those templates.
  this.scene.remove(this.rack);for(const p of this.pieces.values())this.scene.remove(p);
  this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}

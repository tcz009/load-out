import {siteLit} from '../render/day-look/site-lit';
import {markCrew} from '../venues/creative-career';
import * as T from 'three';
import {keepPicture} from '../render/keep-picture';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LIFTING_PARTS,LIFTING_CASES,RIG_PREP_PLAN,liftingCaseDims,liftingCaseSlots,liftingPart } from '../truss/lifting-kit';
import { liftingCaseShell } from '../truss/lifting-art';
import { KIT_MODEL_URLS,KIT_COMPONENT_THUMBNAILS } from '../truss/kit-bench';
import type { AudioEngine } from '../game/audio';
import {CrewChat} from '../game/crew-chat';
import '../barrier/barrier-shift.css';
import {JobSound} from '../game/job-sound';
import './rig-prep.css';
type Phase='pack'|'close'|'closing'|'ready';
type Motion={t:number;duration:number;frame:(t:number)=>void;done:()=>void};
const ease=(t:number)=>t*t*(3-2*t);
const groupNames=['SLINGS','HARDWARE','MOTOR KIT'];
const floor=(g:T.Object3D,d:[number,number,number],p:[number,number,number],color:string)=>{
 const m=new T.Mesh(new T.BoxGeometry(...d),new T.MeshStandardMaterial({color,metalness:.35,roughness:.7}));m.position.set(...p);g.add(m);return m;
};
export class RigPrep{
 readonly root:HTMLElement;
 private renderer:T.WebGLRenderer;private scene=new T.Scene();private camera=new T.OrthographicCamera(-1,1,1,-1,.01,30);
 private observer:ResizeObserver;private abort=new AbortController();private view:HTMLElement;private actions:HTMLElement;private plan:HTMLElement;
 private zones:T.Group[]=[];private cases:T.Group[]=[];private pieces:T.Group[]=[];private ghost?:T.LineSegments;
 private caseIndex=0;private packed=0;private slotIndex=0;private closed=0;private phase:Phase='pack';private motion?:Motion;private warning='';
 private readonly sound:JobSound;
 private readonly chat:CrewChat<'rig-prep'>;
 constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,private templates:Map<string,T.Group>){
  this.chat=new CrewChat(audio,'rig-prep');this.chat.at('begin',()=>this.phase!=='ready');
  this.sound=new JobSound(audio);this.root=document.createElement('section');this.root.className='bc-shift rp-shift';
  this.root.innerHTML='<header class="bc-head"><div><small>LOAD OUT / JOBS</small><h2>Rigging Prep</h2></div><button data-rp="exit" aria-label="Back to Home">Back</button></header><div class="bc-view rp-view"><div class="rp-plan"></div></div><footer class="bc-footer"><div class="bc-brief"><small data-testid="rp-count"></small><p data-testid="rp-message" aria-live="polite"></p></div><div class="rp-actions"></div></footer>';
  host.append(this.root);this.view=this.root.querySelector('.rp-view')!;this.actions=this.root.querySelector('.rp-actions')!;this.plan=this.root.querySelector('.rp-plan')!;
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'hall',{plain:true,throws:true});keepPicture(this.renderer);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.view.prepend(this.renderer.domElement);
  this.scene.background=new T.Color('#2b3d50');this.scene.add(new T.HemisphereLight(0xf0f5ff,0x8299a8,2.5));
  const key=new T.DirectionalLight(0xffedce,2.9);key.position.set(-2,5,4);this.scene.add(key);const rim=new T.DirectionalLight(0xc6e6ff,1.6);rim.position.set(4,3,-2);this.scene.add(rim);
  floor(this.scene,[12,.05,8],[0,-.028,0],'#384b5a');
  for(const [i,caseDef] of LIFTING_CASES.entries()){
   const group=new T.Group();group.position.x=(i-1)*1.02;group.visible=i===0;this.scene.add(group);this.zones.push(group);
   floor(group,[.97,.06,.78],[0,.39,0],'#293b4a');for(const x of [-.43,.43])for(const z of [-.32,.32])floor(group,[.045,.37,.045],[x,.185,z],'#687d8b');
   const model=liftingCaseShell(caseDef.id,true);const {w,d}=liftingCaseDims(caseDef.id);floor(model,[w-.04,.022,d-.04],[0,.042,0],'#1a222a');model.position.y=.42;group.add(model);this.cases.push(model);
  }
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-rp]');if(!b||b.disabled)return;const a=b.dataset.rp;
   if(a==='exit'){this.exit();return;}if(this.motion)return;
   if(a==='pack'&&this.phase==='pack')this.pack(b.dataset.id!);
   if(a==='close'&&this.phase==='close')this.closeCase();
   if(a==='replay')this.reset();
  },{signal:this.abort.signal});
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();this.exit();}},{signal:this.abort.signal});
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);this.prepareGhost();this.refresh();this.resize();
 }
 private currentCase(){return LIFTING_CASES[this.caseIndex];}
 private currentSlot(){return liftingCaseSlots(this.currentCase().id)[this.slotIndex];}
 private clearGhost(){if(!this.ghost)return;this.ghost.removeFromParent();this.ghost.geometry.dispose();(this.ghost.material as T.Material).dispose();this.ghost=undefined;}
 private prepareGhost(){
  this.clearGhost();if(this.phase!=='pack')return;const slot=this.currentSlot();if(!slot)return;
  const g=new T.BoxGeometry(slot.cw*.91,.009,slot.cd*.91);this.ghost=new T.LineSegments(new T.EdgesGeometry(g),new T.LineBasicMaterial({color:'#ffe16a'}));g.dispose();this.ghost.position.set(slot.x,.055,slot.z);this.cases[this.caseIndex].add(this.ghost);
 }
 private animate(duration:number,frame:(t:number)=>void,done:()=>void){this.motion={t:0,duration:matchMedia('(prefers-reduced-motion: reduce)').matches?.065:duration,frame,done};this.refresh();}
 private pack(id:string){
  const slot=this.currentSlot();if(id!==slot.key){this.warning='Wrong piece, mate. Match the highlighted packing slot.';this.audio.play('invalid');this.refresh();return;}
  const model=this.templates.get(id)!.clone(true),b=new T.Box3().setFromObject(model),size=b.getSize(new T.Vector3()),centre=b.getCenter(new T.Vector3());model.position.sub(new T.Vector3(centre.x,b.min.y,centre.z));
  const wrapper=new T.Group();wrapper.add(model);wrapper.scale.setScalar(Math.min(.95,slot.cw/Math.max(.001,size.x),slot.cd/Math.max(.001,size.z),slot.height/Math.max(.001,size.y)));
  const to=new T.Vector3(slot.x,.054,slot.z),from=to.clone().add(new T.Vector3(0,.25,.32));wrapper.position.copy(from);this.cases[this.caseIndex].add(wrapper);this.pieces.push(wrapper);this.warning='';this.audio.play('pickup');
  this.animate(.64,t=>wrapper.position.lerpVectors(from,to,ease(t)),()=>{
   this.packed++;this.slotIndex++;this.sound.hit(/chain/.test(id)?'kit.truss_1':/sling/.test(id)?'kit.strap_pull':/clamp|coupler/.test(id)?'kit.truss_2':'kit.truss_pin',.55);if(this.slotIndex===liftingCaseSlots(this.currentCase().id).length){this.phase='close';this.clearGhost();}else this.prepareGhost();this.refresh();
  });
 }
 private closeCase(){
  const lid=this.cases[this.caseIndex].getObjectByName('case-lid')!;const start=lid.rotation.x;this.phase='closing';
  this.animate(.72,t=>{lid.rotation.x=start*(1-ease(t));},()=>{
   lid.rotation.x=0;this.closed++;this.sound.land('flight_case',.7);this.sound.after(.22,()=>this.sound.hit('kit.butterfly_latch',.7));this.warning='';
   if(this.closed===LIFTING_CASES.length){this.phase='ready';markCrew('Rigging');this.zones.forEach(z=>z.visible=true);this.audio.play('complete');}
   else{this.caseIndex++;this.slotIndex=0;this.phase='pack';this.zones.forEach((z,i)=>z.visible=i===this.caseIndex);this.prepareGhost();}
   this.refresh();this.resize();
  });
 }
 private refresh(){
  const caseDef=this.currentCase(),slot=this.currentSlot(),caseSlots=liftingCaseSlots(caseDef.id);
  this.root.dataset.phase=this.phase;this.root.dataset.packed=String(this.packed);this.root.dataset.closed=String(this.closed);this.root.dataset.case=caseDef.id;
  this.root.querySelector('[data-testid="rp-count"]')!.textContent=this.packed+'/'+RIG_PREP_PLAN.length+' PIECES · '+this.closed+'/3 CASES'+(this.phase==='ready'?' · READY TO LOAD':'');
  const part=slot?liftingPart(slot.key):undefined;
  this.root.querySelector('[data-testid="rp-message"]')!.textContent=this.warning||(this.phase==='pack'?(this.motion?'Packing the item…':'Pack '+part!.name+' in the highlighted slot.'):this.phase==='close'?'All '+caseSlots.length+' pieces accounted for. Close the flightcase.':this.phase==='closing'?'Closing and securing the lid…':'All three cases packed and closed. Ready for the next truck load!');
  this.plan.innerHTML='<small>RIGGING PREP / '+(this.caseIndex+1)+' OF 3</small><div class="rp-progress">'+groupNames.map((n,i)=>'<span class="'+(i<this.closed?'done':i===this.caseIndex?'active':'')+'">'+n+'</span>').join('')+'</div><strong>'+(this.phase==='ready'?'READY TO LOAD':caseDef.name+' · '+this.slotIndex+'/'+caseSlots.length)+'</strong>';
  this.actions.innerHTML='';if(this.motion)return;
  const button=(a:string,text:string,id?:string,thumbnail?:string)=>{const b=document.createElement('button');b.type='button';b.dataset.rp=a;if(id)b.dataset.id=id;if(thumbnail){const img=document.createElement('img');img.src=thumbnail;img.alt='';b.append(img);}const span=document.createElement('span');span.textContent=text;b.append(span);this.actions.append(b);};
  if(this.phase==='pack'){const p=part!,choices=[p,...LIFTING_PARTS.filter(x=>x.id!==p.id).slice(this.packed%8,this.packed%8+2)].sort((a,b)=>a.short.localeCompare(b.short));for(const a of choices)button('pack',a.short,a.id,KIT_COMPONENT_THUMBNAILS[a.id]);}
  else if(this.phase==='close')button('close','Close case');
  else if(this.phase==='ready')button('replay','Play again');
  this.resize();
 }
 private resize(){
  const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;const a=w/h,ready=this.phase==='ready',x=ready?0:this.zones[this.caseIndex].position.x,hw=ready?1.65:.57,hh=Math.max(ready?.70:.42,hw/a);
  this.camera.position.set(x+.55,1.70,1.95);this.camera.lookAt(x,.68,-.04);Object.assign(this.camera,{left:-hh*a,right:hh*a,top:hh,bottom:-hh});this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(w,h,false);
 }
 private reset(){
  this.chat.reset();
  this.sound.hush();
  this.clearGhost();for(const p of this.pieces)p.removeFromParent();this.pieces=[];this.caseIndex=0;this.slotIndex=0;this.closed=0;this.packed=0;this.phase='pack';this.warning='';
  this.cases.forEach(c=>c.getObjectByName('case-lid')!.rotation.x=-Math.PI*.54);this.zones.forEach((z,i)=>z.visible=i===0);this.prepareGhost();this.refresh();
 }
 update(dt:number){if(this.motion){const m=this.motion;m.t+=dt;const t=Math.min(1,m.t/m.duration);m.frame(t);if(t===1){this.motion=undefined;m.done();}}this.renderer.render(this.scene,this.camera);}
 destroy(){this.chat.destroy();this.sound.dispose();this.abort.abort();this.observer.disconnect();this.clearGhost();const geos=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),tex=new Set<T.Texture>();const collect=(root:T.Object3D)=>root.traverse(o=>{if(o instanceof T.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);for(const x of Object.values(m))if(x instanceof T.Texture)tex.add(x);}}});collect(this.scene);for(const m of this.templates.values())collect(m);for(const g of geos)g.dispose();for(const m of mats)m.dispose();for(const t of tex)t.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();}
}
export async function openRigPrep(host:HTMLElement,audio:AudioEngine,exit:()=>void){
 const loader=new GLTFLoader(),templates=new Map<string,T.Group>();await Promise.all(LIFTING_PARTS.map(async p=>{const g=await loader.loadAsync(KIT_MODEL_URLS[p.id]);templates.set(p.id,g.scene);}));
 return new RigPrep(host,audio,exit,templates);
}

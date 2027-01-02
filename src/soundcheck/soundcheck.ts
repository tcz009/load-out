import {onResize} from '../render/on-resize';
import {siteLit} from '../render/day-look/site-lit';
import {markCrew} from '../venues/creative-career';
import * as T from 'three';
import {keepPicture} from '../render/keep-picture';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { WIRELESS_PARTS,SOUNDCHECK_STEPS,wirelessPart } from '../truss/wireless-comms-kit';
import { KIT_MODEL_URLS,KIT_COMPONENT_THUMBNAILS } from '../truss/kit-bench';
import type { AudioEngine } from '../game/audio';
import {CrewChat} from '../game/crew-chat';
import {JobSound} from '../game/job-sound';
import '../barrier/barrier-shift.css';
import './soundcheck.css';
type Family='rf'|'monitor'|'comms';
type Phase='issue'|'check'|'ready';
const families=['rf','monitor','comms'] as const;
const names:Record<Family,string>={rf:'MIC & RF',monitor:'IN-EARS',comms:'CREW COMMS'};
const targets:Record<Family,string>={rf:'Mic signal',monitor:'Monitor mix',comms:'Crew channel'};
const colours:Record<Family,string>={rf:'#65baff',monitor:'#e9bf5f',comms:'#75e7a8'};
const slots=[[-.53,.21],[0,.21],[.53,.21],[-.38,-.35],[.38,-.35]] as const;
type Move={model:T.Group;from:T.Vector3;to:T.Vector3;t:number;done:()=>void;length:number};
function makeBox(scene:T.Object3D,d:[number,number,number],p:[number,number,number],color:string){
 const model=new T.Mesh(new T.BoxGeometry(...d),new T.MeshStandardMaterial({color,metalness:.25,roughness:.65}));model.position.set(...p);scene.add(model);return model;
}
export class Soundcheck{
 readonly root:HTMLElement;
 private renderer:T.WebGLRenderer;
 private scene=new T.Scene();
 private camera=new T.OrthographicCamera(-1,1,1,-1,.01,20);
 private view:HTMLElement;private actions:HTMLElement;private plan:HTMLElement;
 private observer:ResizeObserver;private abort=new AbortController();
 private family=0;private checked=0;private index=0;private phase:Phase='issue';private warning='';
 private modelGroups:T.Group[]=[new T.Group(),new T.Group(),new T.Group()];private stock:T.Group[]=[];
 private ghost?:T.LineSegments;private move?:Move;private bars:T.Mesh[]=[];private elapsed=0;
 private readonly sound:JobSound;
 private readonly chat:CrewChat<'soundcheck'>;
 constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,private templates:Map<string,T.Group>){
  this.sound=new JobSound(audio);this.chat=new CrewChat(audio,'soundcheck');
  this.root=document.createElement('section');this.root.className='bc-shift wc-shift';
  this.root.innerHTML='<header class="bc-head"><div><small>LOAD OUT / JOBS</small><h2>Soundcheck &amp; Comms</h2></div><button data-wc="exit" aria-label="Back to Home">Back</button></header><div class="bc-view wc-view"><div class="wc-plan"></div></div><footer class="bc-footer"><div class="bc-brief"><small data-testid="wc-count"></small><p data-testid="wc-message" aria-live="polite"></p></div><div class="wc-actions"></div></footer>';
  host.append(this.root);this.view=this.root.querySelector('.wc-view')!;this.actions=this.root.querySelector('.wc-actions')!;this.plan=this.root.querySelector('.wc-plan')!;
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'hall',{plain:true,throws:true});keepPicture(this.renderer);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.view.prepend(this.renderer.domElement);
  this.scene.background=new T.Color('#26394d');this.scene.add(new T.HemisphereLight(0xe6f6ff,0x748298,2.3));
  const key=new T.DirectionalLight(0xffead4,2.5);key.position.set(-2,3,4);this.scene.add(key);const fill=new T.DirectionalLight(0xd2f2ff,1.6);fill.position.set(3,2,-3);this.scene.add(fill);
  makeBox(this.scene,[8,.05,7],[0,-.03,0],'#334653');
  // Touring workbench with visible table feet; a real test rack is reused from the preceding pack.
  makeBox(this.scene,[1.82,.08,1.12],[0,.43,0],'#273541');
  for(const x of [-.78,.78])for(const z of [-.45,.45])makeBox(this.scene,[.06,.42,.06],[x,.21,z],'#587084');
  makeBox(this.scene,[1.84,.025,.05],[0,.475,.55],'#879baa');
  makeBox(this.scene,[1.76,.37,.065],[0,.96,-.51],'#1b2834');
  for(const x of [-.82,.82]){makeBox(this.scene,[.055,.33,.055],[x,.62,-.51],'#586c7d');makeBox(this.scene,[.13,.024,.14],[x,.484,-.48],'#718596');}
  const labelCanvas=document.createElement('canvas');labelCanvas.width=768;labelCanvas.height=128;const ctx=labelCanvas.getContext('2d')!;
  ctx.fillStyle='#1b2834';ctx.fillRect(0,0,768,128);ctx.fillStyle='#d7e4ee';ctx.font='bold 38px sans-serif';ctx.textAlign='center';ctx.fillText('MIC / RF       IN-EARS       CREW COMMS',384,46);ctx.font='23px sans-serif';ctx.fillStyle='#91adca';ctx.fillText('SIMULATED SOUND CHECK',384,101);
  const tex=new T.CanvasTexture(labelCanvas);tex.colorSpace=T.SRGBColorSpace;const sign=new T.Mesh(new T.PlaneGeometry(1.65,.24),new T.MeshBasicMaterial({map:tex}));sign.position.set(0,.99,-.474);this.scene.add(sign);
  for(let f=0;f<3;f++)for(let j=0;j<5;j++){const b=makeBox(this.scene,[.052,.015,.012],[-.71+f*.60+j*.076,.795,-.468],'#324759');this.bars.push(b);}
  this.scene.add(...this.modelGroups);
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-wc]');if(!b||b.disabled)return;if(b.dataset.wc==='exit'){this.exit();return;}if(this.move)return;
   if(b.dataset.wc==='issue'&&this.phase==='issue')this.issue(b.dataset.id!);
   if(b.dataset.wc==='check'&&this.phase==='check')this.check(b.dataset.family as Family);
   if(b.dataset.wc==='replay')this.reset();
  },{signal:this.abort.signal});
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();this.exit();}},{signal:this.abort.signal});
  this.observer=onResize(()=>this.resize());this.observer.observe(this.view);this.prepare();this.refresh();this.resize();
 }
 private step(){return SOUNDCHECK_STEPS[this.index];}
 private clearGhost(){if(!this.ghost)return;this.ghost.removeFromParent();this.ghost.geometry.dispose();(this.ghost.material as T.Material).dispose();this.ghost=undefined;}
 private slotIndex(){return SOUNDCHECK_STEPS.slice(0,this.index).filter(s=>s.family===families[this.family]).length;}
 private target(){const [x,z]=slots[this.slotIndex()]??slots[0];return new T.Vector3(x,.474,z);}
 private prepare(){
  this.clearGhost();if(this.phase!=='issue')return;const geo=new T.BoxGeometry(.39,.025,.31);this.ghost=new T.LineSegments(new T.EdgesGeometry(geo),new T.LineBasicMaterial({color:'#fbd057'}));geo.dispose();this.ghost.position.copy(this.target());this.scene.add(this.ghost);
 }
 private issue(id:string){
  const step=this.step();if(id!==step.id){this.warning='That is the wrong piece of kit for this role. Check the brief.';this.audio.play('invalid');this.refresh();return;}
  const original=this.templates.get(id)!.clone(true);
  if(['wireless-handheld-mic','wireless-bodypack-tx','wireless-headset-mic','wireless-rf-paddle','wireless-iem-pack','comms-handheld-radio','comms-overear-headset','comms-beltpack'].includes(id))original.rotation.x=-Math.PI/2;
  const bounds=new T.Box3().setFromObject(original),size=bounds.getSize(new T.Vector3()),centre=bounds.getCenter(new T.Vector3());
  original.position.sub(new T.Vector3(centre.x,bounds.min.y,centre.z));const model=new T.Group();model.add(original);const factor=Math.min(1.55,.37/Math.max(size.x,size.y,size.z));model.scale.setScalar(factor);
  const to=this.target(),from=to.clone().add(new T.Vector3(0,.32,.39));model.position.copy(from);this.modelGroups[this.family].add(model);this.stock.push(model);this.warning='';this.audio.play('pickup');
  this.move={model,from,to,t:0,length:matchMedia('(prefers-reduced-motion: reduce)').matches?.08:.75,done:()=>{
   this.sound.land('flight_case',.4);this.index++;
   if(this.index===SOUNDCHECK_STEPS.length||this.step().family!==step.family){this.phase='check';this.clearGhost();if(this.family===0)this.audio.requestVoice(['gaffer.power.check'],{force:true});}else this.prepare();
   this.refresh();
  }};this.refresh();
 }
 private check(f:Family){
  if(f!==families[this.family]){this.audio.play('invalid');this.warning='That is the wrong virtual test route. Match it to the station.';this.refresh();return;}
  this.warning='';this.checked++;this.audio.stopVoice();this.audio.play('complete');
  if(this.checked===1)this.chat.at('first');else if(this.checked===families.length)this.chat.at('ready');
  if(this.checked===families.length){markCrew('Soundcheck');this.phase='ready';}
  else{this.family++;this.phase='issue';this.prepare();}
  this.refresh();this.resize();
 }
 private refresh(){
  const f=families[this.family],step=this.step();
  this.root.dataset.phase=this.phase;this.root.dataset.issued=String(this.index);this.root.dataset.checked=String(this.checked);this.root.dataset.family=f;
  this.root.querySelector('[data-testid="wc-count"]')!.textContent=this.index+'/12 DEVICES · '+this.checked+'/3 TESTS'+(this.phase==='ready'?' · SHOW READY':'');
  this.root.querySelector('[data-testid="wc-message"]')!.textContent=this.warning||(this.phase==='issue'?(this.move?'Unpacking the equipment…':step.task+'.'):this.phase==='check'?'Choose the matching simulated signal test.':'All three crew routes tested. Mic, monitors and comms ready!');
  this.plan.innerHTML='<small>SOUNDCHECK / '+(this.family+1)+' OF 3</small><div class="wc-progress">'+families.map((id,i)=>'<span class="'+(i<this.checked?'done':i===this.family?'active':'')+'">'+names[id]+'</span>').join('')+'</div><strong>'+(this.phase==='issue'?'ISSUE THE RIGHT KIT':this.phase==='check'?'CHECK THE SIGNAL':'ALL CHECKS PASSED')+'</strong>';
  // Only the current bench is on display so the old gear cannot overlap the new kit.
  this.modelGroups.forEach((g,i)=>{g.visible=i===this.family;});
  this.actions.innerHTML='';if(this.move)return;
  const button=(a:string,text:string,id?:string,thumb?:string)=>{const b=document.createElement('button');b.type='button';b.dataset.wc=a;if(id)b.dataset.id=id;if(thumb){const img=document.createElement('img');img.src=thumb;img.alt='';b.append(img);}const span=document.createElement('span');span.textContent=text;b.append(span);this.actions.append(b);return b;};
  if(this.phase==='issue'){
   const part=wirelessPart(step.id)!;const choices=[part,...WIRELESS_PARTS.filter(p=>p.id!==part.id).slice(this.index%9,this.index%9+2)].sort((a,b)=>a.short.localeCompare(b.short));
   for(const p of choices)button('issue',p.short,p.id,KIT_COMPONENT_THUMBNAILS[p.id]);
  }else if(this.phase==='check'){for(const family of families){const b=button('check',targets[family]);b.dataset.family=family;b.style.setProperty('--route-color',colours[family]);}}
  else button('replay','Play again');
  this.resize();
 }
 private resize(){
  const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;
  document.body.style.setProperty('--wc-footer-h',this.root.querySelector('footer')!.getBoundingClientRect().height+'px');
  const aspect=w/h,hw=Math.max(1.04,Math.min(1.5,aspect*1.16)),hh=Math.max(.67,hw/aspect);
  this.camera.position.set(.47,2.0,2.55);this.camera.lookAt(0,.57,-.03);Object.assign(this.camera,{left:-hh*aspect,right:hh*aspect,top:hh,bottom:-hh});this.camera.updateProjectionMatrix();
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(w,h,false);
 }
 private reset(){this.chat.reset();for(const g of this.stock)g.removeFromParent();this.stock=[];this.index=0;this.family=0;this.checked=0;this.phase='issue';this.warning='';this.prepare();this.refresh();}
 update(dt:number){
  if(this.move){const m=this.move;m.t+=dt;const t=Math.min(1,m.t/m.length);m.model.position.lerpVectors(m.from,m.to,t*t*(3-2*t));if(t===1){this.move=undefined;m.done();}}
  this.elapsed+=dt;for(const [i,light] of this.bars.entries()){const family=Math.floor(i/5),on=family<this.checked;const mat=light.material as T.MeshStandardMaterial;mat.emissive.set(on?colours[families[family]]:'#000000');mat.emissiveIntensity=on?(this.phase==='ready'?.7+.5*Math.sin(this.elapsed*4+i):.65):0;light.scale.y=on?1.0+.25*Math.sin(this.elapsed*5+i):1;}
  this.renderer.render(this.scene,this.camera);
 }
 destroy(){
  this.sound.dispose();this.chat.destroy();
  document.body.style.removeProperty('--wc-footer-h');this.abort.abort();this.observer.disconnect();this.clearGhost();
  const geos=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),textures=new Set<T.Texture>();
  const collect=(root:T.Object3D)=>root.traverse(o=>{if(o instanceof T.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);for(const v of Object.values(m))if(v instanceof T.Texture)textures.add(v);}}});
  collect(this.scene);for(const model of this.templates.values())collect(model);for(const g of geos)g.dispose();for(const m of mats)m.dispose();for(const t of textures)t.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}
export async function openSoundcheck(host:HTMLElement,audio:AudioEngine,exit:()=>void){
 const templates=new Map<string,T.Group>(),loader=new GLTFLoader();
 await Promise.all(WIRELESS_PARTS.map(async p=>{const gltf=await loader.loadAsync(KIT_MODEL_URLS[p.id]);templates.set(p.id,gltf.scene);}));
 return new Soundcheck(host,audio,exit,templates);
}

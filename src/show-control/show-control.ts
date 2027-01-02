import {siteLit} from '../render/day-look/site-lit';
import {markCrew} from '../venues/creative-career';
import * as T from 'three';
import {keepPicture} from '../render/keep-picture';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CONTROL_RACKS,CONTROL_UNITS,controlSlots,CONTROL_U,type ControlFamily,type ControlUnitId } from '../truss/show-control-kit';
import { rackChassis } from '../truss/show-control-art';
import { KIT_MODEL_URLS,KIT_COMPONENT_THUMBNAILS,blueprintKitAsset } from '../truss/kit-bench';
import type { AudioEngine } from '../game/audio';
import {JobSound} from '../game/job-sound';
import '../barrier/barrier-shift.css';
import './show-control.css';
type Phase='fit'|'patch'|'power'|'ready';
type Move={model:T.Group;from:T.Vector3;to:T.Vector3;t:number;duration:number;done:()=>void};
const labels:Record<ControlFamily,string>={audio:'AUDIO',lighting:'LIGHTING',video:'VIDEO'};
const colors:Record<ControlFamily,string>={audio:'#52baff',lighting:'#ffd265',video:'#64e0ac'};
const ramp=(t:number)=>t*t*(3-2*t);
export class ShowControl{
 readonly root:HTMLElement;
 private renderer:T.WebGLRenderer;
 private scene=new T.Scene();
 private camera=new T.OrthographicCamera(-1,1,1,-1,.01,20);
 private observer:ResizeObserver;
 private abort=new AbortController();
 private racks:T.Group[]=[];
 private installed:T.Group[]=[];
 private patchLines:T.Mesh[]=[];
 private ghost?:T.LineSegments;
 private display:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>;
 private lights:T.Mesh[]=[];
 private displayRig=new T.Group();
 private active=0;private index=0;private total=0;private patched=0;
 private phase:Phase='fit';
 private move?:Move;
 private warning='';
 private view:HTMLElement;
 private actions:HTMLElement;
 private plan:HTMLElement;
 private time=0;
 private readonly sound:JobSound;
 constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,private templates:Map<string,T.Group>,private logo:T.Texture){
  this.sound=new JobSound(audio);
  this.root=document.createElement('section');this.root.className='bc-shift sc-shift';
  this.root.innerHTML='<header class="bc-head"><div><small>LOAD OUT / JOBS</small><h2>Show Control</h2></div><button data-sc="exit" aria-label="Back to Home">Back</button></header><div class="bc-view sc-view"><div class="sc-plan"></div></div><footer class="bc-footer"><div class="bc-brief"><small data-testid="sc-count"></small><p data-testid="sc-message" aria-live="polite"></p></div><div class="sc-actions"></div></footer>';
  host.append(this.root);this.view=this.root.querySelector('.sc-view')!;this.actions=this.root.querySelector('.sc-actions')!;this.plan=this.root.querySelector('.sc-plan')!;
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'hall',{plain:true,throws:true});keepPicture(this.renderer);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.setClearColor('#14273a');this.view.prepend(this.renderer.domElement);
  this.scene.background=new T.Color('#26384b');this.scene.add(new T.HemisphereLight(0xe1f4ff,0x71839b,2.2));
  const key=new T.DirectionalLight(0xffebd2,2.6);key.position.set(-2,3,4);this.scene.add(key);const fill=new T.DirectionalLight(0xc2e5ff,1.5);fill.position.set(4,2,-3);this.scene.add(fill);
  const floor=new T.Mesh(new T.BoxGeometry(10,.04,7),new T.MeshStandardMaterial({color:'#354655',roughness:.82}));floor.position.y=-.025;this.scene.add(floor);
  for(const [i,def] of CONTROL_RACKS.entries()){const model=rackChassis(def);model.position.set((i-1)*.72,0,0);this.scene.add(model);this.racks.push(model);}
  this.display=new T.Mesh(new T.PlaneGeometry(1.88,.94),new T.MeshBasicMaterial({color:'#152331'}));this.display.position.set(0,1.01,-.64);this.displayRig.add(this.display);
  const panel=new T.Mesh(new T.BoxGeometry(1.98,1.08,.065),new T.MeshStandardMaterial({color:'#1a252f',metalness:.4,roughness:.65}));panel.position.set(0,1.01,-.688);this.displayRig.add(panel);
  const bar=new T.Mesh(new T.BoxGeometry(1.98,.12,.12),new T.MeshStandardMaterial({color:'#384b5b',metalness:.6}));bar.position.set(0,1.60,-.69);this.displayRig.add(bar);
  for(const x of [-.90,.90]){const post=new T.Mesh(new T.BoxGeometry(.075,1.56,.075),new T.MeshStandardMaterial({color:'#516377',metalness:.7}));post.position.set(x,.78,-.74);this.displayRig.add(post);const base=new T.Mesh(new T.BoxGeometry(.25,.045,.30),new T.MeshStandardMaterial({color:'#253747'}));base.position.set(x,.022,-.74);this.displayRig.add(base);}
  this.displayRig.visible=false;this.scene.add(this.displayRig);
  for(let i=0;i<6;i++){const m=new T.Mesh(new T.CylinderGeometry(.035,.038,.06,16),new T.MeshStandardMaterial({color:'#283642',emissive:0x000000}));m.rotation.x=Math.PI/2;m.position.set(-.84+i*.336,1.60,-.61);this.lights.push(m);this.displayRig.add(m);}
  this.root.addEventListener('click',e=>{const button=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-sc]');if(!button||button.disabled)return;const action=button.dataset.sc;
   if(action==='exit'){this.exit();return;}if(this.move)return;
   if(action==='fit'&&this.phase==='fit')this.fit(button.dataset.id!);
   if(action==='patch'&&this.phase==='patch')this.patch(button.dataset.family as ControlFamily);
   if(action==='power'&&this.phase==='power'){this.phase='ready';markCrew('Show control');this.audio.play('complete');this.display.material.map=this.logo;this.display.material.color.set('#ffffff');this.display.material.needsUpdate=true;this.refresh();}
   if(action==='replay')this.reset();
  },{signal:this.abort.signal});
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();this.exit();}},{signal:this.abort.signal});
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);this.prepareGhost();this.refresh();this.resize();
 }
 private rack(){return CONTROL_RACKS[this.active];}
 private slot(){return controlSlots(this.rack())[this.index];}
 private clearGhost(){if(!this.ghost)return;this.ghost.removeFromParent();this.ghost.geometry.dispose();(this.ghost.material as T.Material).dispose();this.ghost=undefined;}
 private prepareGhost(){
  this.clearGhost();if(this.phase!=='fit')return;
  const slot=this.slot();if(!slot)return;
  const geo=new T.BoxGeometry(.482,slot.unit.u*CONTROL_U-.002,slot.unit.depth);
  this.ghost=new T.LineSegments(new T.EdgesGeometry(geo),new T.LineBasicMaterial({color:'#ffcb52'}));geo.dispose();
  this.ghost.position.set(this.racks[this.active].position.x,slot.at+slot.unit.u*CONTROL_U/2,-slot.unit.depth/2);this.scene.add(this.ghost);
 }
 private fit(id:string){
  const slot=this.slot();if(id!==slot.unit.id){this.warning='Check the rack plan. That module belongs in another slot.';this.audio.play('invalid');this.refresh();return;}
  const model=this.templates.get(id)!.clone(true),to=new T.Vector3(this.racks[this.active].position.x,slot.at,0),from=to.clone().add(new T.Vector3(0,.19,.62));model.position.copy(from);model.userData.rackIdx=this.active;this.scene.add(model);this.warning='';this.audio.play('pickup');
  this.move={model,from,to,t:0,duration:matchMedia('(prefers-reduced-motion: reduce)').matches?.08:.75,done:()=>{
   model.position.copy(to);this.installed.push(model);this.index++;this.total++;this.sound.land('flight_case',.55);this.sound.after(.2,()=>this.sound.hit('kit.truss_pin',.4));
   if(this.index===controlSlots(this.rack()).length){this.phase='patch';this.clearGhost();}else this.prepareGhost();
   this.refresh();
  }};this.refresh();
 }
 private patch(family:ControlFamily){
  if(family!==this.rack().family){this.warning='Wrong destination. Match the colour and the show-control plan.';this.audio.play('invalid');this.refresh();return;}
  const x=this.racks[this.active].position.x;
  const curve=new T.CatmullRomCurve3([new T.Vector3(x+.14,.10,-.26),new T.Vector3(x+.30,.04,.11),new T.Vector3(x+.36,.025,-.22),new T.Vector3(x+.35,.03,-.62)]);
  const line=new T.Mesh(new T.TubeGeometry(curve,18,.009,8,false),new T.MeshStandardMaterial({color:colors[family]}));line.userData.rackIdx=this.active;this.scene.add(line);this.patchLines.push(line);this.patched++;this.warning='';this.sound.hit('kit.butterfly_latch',.5);
  if(this.patched===CONTROL_RACKS.length){this.phase='power';this.displayRig.visible=true;}
  else{this.active++;this.index=0;this.phase='fit';this.prepareGhost();}
  this.refresh();this.resize();
 }
 private resize(){
  const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;
  const wide=this.phase==='power'||this.phase==='ready',x=wide?0:this.racks[this.active].position.x,aspect=w/h;
  const hw=wide?1.23:Math.max(.42,Math.min(.72,aspect*.66)),hh=Math.max(wide?.82:.36,hw/aspect);
  this.camera.position.set(x+.36,.78,2.0);this.camera.lookAt(x,wide?.73:.24,-.12);Object.assign(this.camera,{left:-hh*aspect,right:hh*aspect,top:hh,bottom:-hh});this.camera.updateProjectionMatrix();
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(w,h,false);
 }
 private refresh(){
  const rack=this.rack(),slot=this.slot(),wide=this.phase==='power'||this.phase==='ready';
  this.racks.forEach((r,i)=>r.visible=wide||i===this.active);
  for(const o of [...this.installed,...this.patchLines])o.visible=wide||o.userData.rackIdx===this.active;
  this.root.dataset.phase=this.phase;this.root.dataset.rack=rack.family;this.root.dataset.installed=String(this.total);this.root.dataset.patched=String(this.patched);
  this.root.querySelector('[data-testid="sc-count"]')!.textContent=this.phase==='ready'?'13/13 FITTED · 3/3 LINKED · SHOW READY':this.total+'/13 MODULES · '+this.patched+'/3 RACKS LINKED';
  const copy=this.phase==='fit'?this.move?'Seating module into rack…':'Match the highlighted rack slot: '+slot.unit.name+'.':this.phase==='patch'?'Link this rack to the right part of the show.':this.phase==='power'?'All three racks linked. Power up the show.':'Audio, lighting and LED screens ready. Lovely jubbly!';
  this.root.querySelector('[data-testid="sc-message"]')!.textContent=this.warning||copy;
  this.plan.innerHTML='<small>SHOW CONTROL / '+(this.active+1)+' OF 3</small><div class="sc-progress">'+CONTROL_RACKS.map((r,i)=>'<span class="'+(i<this.patched?'done':i===this.active?'active':'')+'">'+labels[r.family]+'</span>').join('')+'</div><strong>'+ (this.phase==='fit'?rack.name:this.phase==='patch'?'MATCH THE ROUTE':this.phase==='ready'?'SHOW READY':'ALL RACKS LINKED')+'</strong>';
  this.actions.innerHTML='';
  const button=(action:string,text:string,data?:{id?:string;family?:ControlFamily},img?:string)=>{const b=document.createElement('button');b.type='button';b.dataset.sc=action;if(data?.id)b.dataset.id=data.id;if(data?.family)b.dataset.family=data.family;if(img){const thumbnail=document.createElement('img');thumbnail.src=img;thumbnail.alt='';b.append(thumbnail);}const t=document.createElement('span');t.textContent=text;b.append(t);this.actions.append(b);return b;};
  if(this.move)return;
  if(this.phase==='fit'){
   const choices=[slot.unit,...CONTROL_UNITS.filter(u=>u.id!==slot.unit.id).slice(this.total%9,this.total%9+2)].sort((a,b)=>a.short.localeCompare(b.short));
   for(const u of choices)button('fit',u.short,{id:u.id},KIT_COMPONENT_THUMBNAILS[u.id]);
  }else if(this.phase==='patch'){for(const f of ['audio','lighting','video'] as const)button('patch',labels[f],{family:f}).style.setProperty('--route-color',colors[f]);}
  else if(this.phase==='power')button('power','Power on');
  else button('replay','Play again');
 }
 private reset(){
  for(const m of this.installed)m.removeFromParent();this.installed=[];
  for(const l of this.patchLines){l.removeFromParent();l.geometry.dispose();(l.material as T.Material).dispose();}this.patchLines=[];
  this.active=0;this.index=0;this.total=0;this.patched=0;this.phase='fit';this.warning='';this.displayRig.visible=false;this.display.material.map=null;this.display.material.color.set('#152331');this.display.material.needsUpdate=true;
  for(const l of this.lights){(l.material as T.MeshStandardMaterial).emissive.setHex(0);}
  this.prepareGhost();this.refresh();this.resize();
 }
 update(dt:number){
  if(this.move){const m=this.move;m.t+=dt;const t=Math.min(1,m.t/m.duration);m.model.position.lerpVectors(m.from,m.to,ramp(t));if(t>=1){this.move=undefined;m.done();}}
  if(this.phase==='ready'){this.time+=dt;for(const [i,l] of this.lights.entries()){const mat=l.material as T.MeshStandardMaterial;mat.emissive.setHSL((this.time*.20+i*.13)%1,.86,.45);mat.emissiveIntensity=2.8;}}
  this.renderer.render(this.scene,this.camera);
 }
 destroy(){
  this.sound.dispose();
  this.abort.abort();this.observer.disconnect();this.clearGhost();
  const all=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),textures=new Set<T.Texture>();
  const collect=(root:T.Object3D)=>root.traverse(o=>{if(o instanceof T.Mesh){all.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);for(const v of Object.values(m))if(v instanceof T.Texture)textures.add(v);}}});
  collect(this.scene);for(const model of this.templates.values())collect(model);for(const g of all)g.dispose();for(const m of mats)m.dispose();textures.add(this.logo);for(const t of textures)t.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}
export async function openShowControl(host:HTMLElement,audio:AudioEngine,exit:()=>void){
 const loader=new GLTFLoader(),templates=new Map<string,T.Group>();
 await Promise.all(CONTROL_UNITS.map(async u=>{const gltf=await loader.loadAsync(KIT_MODEL_URLS[u.id]);templates.set(u.id,gltf.scene);}));
 const logo=await new T.TextureLoader().loadAsync(blueprintKitAsset('images/cockney-entertainment-led-wall.png'));logo.colorSpace=T.SRGBColorSpace;
 return new ShowControl(host,audio,exit,templates,logo);
}

import {onResize} from '../render/on-resize';
import {siteLit} from '../render/day-look/site-lit';
import {markCrew} from '../venues/creative-career';
import * as T from 'three';
import {keepPicture} from '../render/keep-picture';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PATCH_PLAN,SIGNAL_LEADS,signalLead } from '../truss/signal-cable-kit';
import { CONTROL_RACKS,CONTROL_UNITS,controlSlots } from '../truss/show-control-kit';
import { rackChassis } from '../truss/show-control-art';
import { KIT_MODEL_URLS,KIT_COMPONENT_THUMBNAILS,blueprintKitAsset } from '../truss/kit-bench';
import type { AudioEngine } from '../game/audio';
import {JobSound} from '../game/job-sound';
import '../barrier/barrier-shift.css';
import './patch-crew.css';
type Phase='pick'|'patch'|'route'|'ready';
type Family='audio'|'lighting'|'video';
const groups=['audio','lighting','video'] as const;
const labels:Record<Family,string>={audio:'AUDIO',lighting:'LIGHTING',video:'VIDEO'};
const portY=(i:number)=>.67-i*.134;
const makeBox=(g:T.Object3D,d:[number,number,number],at:[number,number,number],color:string)=>{
 const m=new T.Mesh(new T.BoxGeometry(...d),new T.MeshStandardMaterial({color,metalness:.35,roughness:.6}));m.position.set(...at);g.add(m);return m;
};
function caption(g:T.Object3D,text:string,w:number,h:number,at:[number,number,number],fg='#e4eef9'){
 const cv=document.createElement('canvas');cv.width=512;cv.height=100;const c=cv.getContext('2d')!;c.fillStyle='#203247';c.fillRect(0,0,512,100);c.fillStyle=fg;c.font='bold 42px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(text,256,50,490);const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}));mesh.position.set(...at);g.add(mesh);return mesh;
}
type Route={mesh:T.Mesh<T.TubeGeometry,T.MeshStandardMaterial>;time:number;length:number;count:number;done:()=>void};
export class PatchCrew {
 readonly root:HTMLElement;
 private renderer:T.WebGLRenderer;private scene=new T.Scene();
 private camera=new T.OrthographicCamera(-1,1,1,-1,.01,20);
 private observer:ResizeObserver;private abort=new AbortController();
 private plan:HTMLElement;private actions:HTMLElement;private view:HTMLElement;
 private zones:T.Group[]=[];private racks:T.Group[]=[];private portLights:T.Mesh[][]=[];
 private finale=new T.Group();private finaleCables:T.Mesh[]=[];private route?:Route;private routes:T.Mesh<T.TubeGeometry,T.MeshStandardMaterial>[]=[];private picked?:T.Group;
 private step=0;private phase:Phase='pick';private warning='';private time=0;
 private readonly sound:JobSound;
 constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,private templates:Map<string,T.Group>,private logo:T.Texture){
  this.sound=new JobSound(audio);
  this.root=document.createElement('section');this.root.className='bc-shift pc-shift';
  this.root.innerHTML='<header class="bc-head"><div><small>LOAD OUT / JOBS</small><h2>Patch Crew</h2></div><button data-pc="exit" aria-label="Back to Home">Back</button></header><div class="bc-view pc-view"><div class="pc-plan"></div></div><footer class="bc-footer"><div class="bc-brief"><small data-testid="pc-count"></small><p data-testid="pc-message" aria-live="polite"></p></div><div class="pc-actions"></div></footer>';
  host.append(this.root);this.view=this.root.querySelector('.pc-view')!;this.plan=this.root.querySelector('.pc-plan')!;this.actions=this.root.querySelector('.pc-actions')!;
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'hall',{plain:true,throws:true});keepPicture(this.renderer);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.view.prepend(this.renderer.domElement);
  this.scene.background=new T.Color('#25384c');this.scene.add(new T.HemisphereLight(0xe1f5ff,0x71839b,2.3));
  const sun=new T.DirectionalLight(0xffecd5,2.6);sun.position.set(-3,4,6);this.scene.add(sun);const rim=new T.DirectionalLight(0xb6dfff,1.6);rim.position.set(3,2,-3);this.scene.add(rim);
  makeBox(this.scene,[12,.05,8],[0,-.028,0],'#344755');
  for(const [idx,f] of groups.entries()){
   const zone=new T.Group();zone.name=f;this.zones.push(zone);this.scene.add(zone);
   const rack=CONTROL_RACKS[idx],chassis=rackChassis(rack);chassis.position.set(-.64,.02,-.08);this.racks.push(chassis);zone.add(chassis);
   for(const slot of controlSlots(rack)){const m=this.templates.get(slot.unit.id)!.clone(true);m.position.set(0,slot.at,0);chassis.add(m);}
   // Clearly marked fictional patch board on a stand, not a real electrical reference.
   makeBox(zone,[.65,.64,.07],[.59,.465,-.20],'#253442');
   for(const x of [.34,.84]){makeBox(zone,[.045,.38,.05],[x,.19,-.21],'#70818b');makeBox(zone,[.16,.035,.22],[x,.018,-.21],'#536675');}
   caption(zone,labels[f]+' PATCH POINTS',.60,.09,[.59,.785,-.158],'#ffcf57');
   const ports=PATCH_PLAN.filter(p=>p.family===f);this.portLights.push([]);
   for(const [i,p] of ports.entries()){
    const y=portY(i);makeBox(zone,[.54,.105,.035],[.59,y,-.145],'#354b5f');
    caption(zone,p.target,.37,.072,[.52,y,-.124]);
    const socket=new T.Mesh(new T.CylinderGeometry(.022,.022,.02,18),new T.MeshStandardMaterial({color:'#111821',metalness:.55}));socket.rotation.x=Math.PI/2;socket.position.set(.81,y,-.108);zone.add(socket);
    const light=new T.Mesh(new T.SphereGeometry(.012,10,8),new T.MeshStandardMaterial({color:'#385065',emissive:0x000000}));light.position.set(.88,y,-.10);zone.add(light);this.portLights[idx].push(light);
   }
   // Protected virtual cable path leading from the rack toward the labelled board.
   makeBox(zone,[1.37,.02,.22],[.04,.015,.21],'#1c2d40');
   for(const x of [-.59,.65])makeBox(zone,[.055,.025,.22],[x,.023,.21],'#d5aa47');
   zone.visible=idx===0;
  }
  // At the end, the same three racks appear together under a supported test screen.
  for(const [i,def] of CONTROL_RACKS.entries()){
   const r=rackChassis(def);r.position.set((i-1)*.72,0,0);
   for(const slot of controlSlots(def)){const model=this.templates.get(slot.unit.id)!.clone(true);model.position.y=slot.at;r.add(model);}this.finale.add(r);
  }
  // Final visual proof: the actual three racks together with every abstract
  // coloured cable route gathered in the protected show path.
  makeBox(this.finale,[2.18,.027,.18],[0,.02,.29],'#1c2d40');
  for(const [groupIndex,f] of groups.entries()){
   const cx=(groupIndex-1)*.72,ports=PATCH_PLAN.filter(p=>p.family===f);
   for(const [i,p] of ports.entries()){
    const z=.24+i*.018;
    const curve=new T.CatmullRomCurve3([new T.Vector3(cx+.14,.13+i*.012,.015),new T.Vector3(cx+.22,.055,z),new T.Vector3(cx-.18,.042,z),new T.Vector3(cx-.27,.04,.14),new T.Vector3(cx-.27,.04,-.55)]);
    const c=new T.Mesh(new T.TubeGeometry(curve,30,.007,8,false),new T.MeshStandardMaterial({color:signalLead(p.id)!.color,roughness:.66}));this.finale.add(c);this.finaleCables.push(c);
   }
  }
  makeBox(this.finale,[1.98,1.07,.065],[0,1.01,-.68],'#1d2a37');
  for(const x of [-.90,.90]){makeBox(this.finale,[.07,1.5,.07],[x,.75,-.72],'#5d7184');makeBox(this.finale,[.25,.035,.25],[x,.017,-.72],'#354755');}
  const screen=new T.Mesh(new T.PlaneGeometry(1.88,.94),new T.MeshBasicMaterial({map:logo}));screen.position.set(0,1.01,-.638);this.finale.add(screen);this.finale.visible=false;this.scene.add(this.finale);
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-pc]');if(!b||b.disabled)return;const a=b.dataset.pc;
   if(a==='exit'){this.exit();return;}if(this.route)return;
   if(a==='pick'&&this.phase==='pick')this.pick(b.dataset.id!);
   if(a==='patch'&&this.phase==='patch')this.connect(b.dataset.target!);
   if(a==='replay')this.reset();
  },{signal:this.abort.signal});
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();this.exit();}},{signal:this.abort.signal});
  this.observer=onResize(()=>this.resize());this.observer.observe(this.view);this.refresh();this.resize();
 }
 private current(){return PATCH_PLAN[Math.min(this.step,PATCH_PLAN.length-1)];}
 private familyIndex(){return groups.indexOf(this.current().family);}
 private pick(id:string){
  if(id!==this.current().id){this.warning='Wrong lead, mate. Match the cable to the requested route.';this.audio.play('invalid');this.refresh();return;}
  const original=this.templates.get(id)!.clone(true),bounds=new T.Box3().setFromObject(original),centre=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
  original.position.sub(new T.Vector3(centre.x,bounds.min.y,centre.z));const wrap=new T.Group();wrap.add(original);wrap.scale.setScalar(Math.min(1.1,.39/Math.max(size.x,size.y,size.z)));wrap.position.set(-.1,.033,.55);this.zones[this.familyIndex()].add(wrap);this.picked=wrap;
  this.warning='';this.phase='patch';this.audio.play('pickup');this.refresh();
 }
 private connect(target:string){
  const step=this.current(),f=this.familyIndex(),ports=PATCH_PLAN.filter(p=>p.family===step.family),i=ports.findIndex(p=>p.target===target);
  if(target!==step.target){this.warning='That’s not where this one goes. Look at the plan.';this.audio.play('invalid');this.refresh();return;}
  this.warning='';this.phase='route';this.audio.stopVoice();this.sound.run('kit.cable_reel',matchMedia('(prefers-reduced-motion: reduce)').matches?.08:.85,{volume:.4});
  // Game-only path: a visible jacket follows the protected route and then
  // rises to the named destination marker. No real pinout or power instruction.
  const level=.055+i*.016,y=portY(i),start=new T.Vector3(-.39,.23+i*.022,.025),end=new T.Vector3(.81,y,-.103);
  const curve=new T.CatmullRomCurve3([start,new T.Vector3(-.35,.05,.23+i*.029),new T.Vector3(-.12,level,.31+i*.025),new T.Vector3(.42,level,.31+i*.025),new T.Vector3(.75,.055,.17),end]);
  const geo=new T.TubeGeometry(curve,42,.008,9,false),lead=signalLead(step.id)!;
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:lead.color,roughness:.64,metalness:.10}));const count=geo.index?.count??geo.attributes.position.count;geo.setDrawRange(0,0);this.zones[f].add(mesh);this.routes.push(mesh);
  this.route={mesh,time:0,length:matchMedia('(prefers-reduced-motion: reduce)').matches?.08:.85,count,done:()=>{
   if(this.picked){this.picked.removeFromParent();this.picked=undefined;}
   const mat=this.portLights[f][i].material as T.MeshStandardMaterial;mat.emissive.set('#75f0b2');mat.emissiveIntensity=1.5;this.sound.hit('kit.butterfly_latch',.5);this.step++;
   if(this.step===PATCH_PLAN.length){this.phase='ready';markCrew('Patch');this.audio.play('complete');this.finale.visible=true;for(const zone of this.zones)zone.visible=false;}
   else {this.phase='pick';this.zones.forEach((z,n)=>z.visible=n===this.familyIndex());}
   this.refresh();this.resize();
  }};this.refresh();
 }
 private refresh(){
  const step=this.current(),f=this.familyIndex(),finished=this.phase==='ready';
  this.root.dataset.phase=this.phase;this.root.dataset.finalLinks=String(finished?this.finaleCables.length:0);this.root.dataset.patched=String(this.step);this.root.dataset.family=step.family;
  this.root.querySelector('[data-testid="pc-count"]')!.textContent=this.step+'/11 LEADS PATCHED'+(finished?' · SHOW READY':'');
  this.root.querySelector('[data-testid="pc-message"]')!.textContent=this.warning||(finished?'Sound, lights and video are all plugged in. Show ready!':this.phase==='pick'?step.brief+'.':this.phase==='patch'?'Now link the selected cable to '+step.target+'.':'Routing cable…');
  this.plan.innerHTML='<small>PATCH CREW / '+(f+1)+' OF 3</small><div class="pc-progress">'+groups.map((g,i)=>'<span class="'+(finished||i<f?'done':i===f?'active':'')+'">'+labels[g]+'</span>').join('')+'</div><strong>'+(finished?'ALL ROUTES LINKED':this.phase==='pick'?'SELECT THE SIGNAL LEAD':this.phase==='route'?'ROUTING CABLE':'MATCH THE PATCH POINT')+'</strong>';
  this.actions.innerHTML='';if(this.route)return;
  const button=(a:string,text:string,data?:{id?:string;target?:string},thumbnail?:string)=>{const b=document.createElement('button');b.type='button';b.dataset.pc=a;if(data?.id)b.dataset.id=data.id;if(data?.target)b.dataset.target=data.target;
   if(thumbnail){const img=document.createElement('img');img.src=thumbnail;img.alt='';b.append(img);}const span=document.createElement('span');span.textContent=text;b.append(span);this.actions.append(b);};
  if(this.phase==='pick'){const lead=signalLead(step.id)!;const choices=[lead,...SIGNAL_LEADS.filter(l=>l.id!==lead.id).slice(this.step%8,this.step%8+2)].sort((a,b)=>a.short.localeCompare(b.short));for(const l of choices)button('pick',l.short,{id:l.id},KIT_COMPONENT_THUMBNAILS[l.id]);}
  else if(this.phase==='patch')for(const p of PATCH_PLAN.filter(p=>p.family===step.family))button('patch',p.target,{target:p.target});
  else if(finished)button('replay','Play again');
  this.resize();
 }
 private resize(){
  const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;document.body.style.setProperty('--pc-footer-h',this.root.querySelector('footer')!.getBoundingClientRect().height+'px');const aspect=w/h,ready=this.phase==='ready',hw=ready?1.24:1.04,hh=Math.max(ready?.87:.60,hw/aspect);
  this.camera.position.set(.32,ready?1.85:1.40,3.25);this.camera.lookAt(0,ready?.69:.39,-.02);Object.assign(this.camera,{left:-hh*aspect,right:hh*aspect,top:hh,bottom:-hh});this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(w,h,false);
 }
 private reset(){if(this.picked){this.picked.removeFromParent();this.picked=undefined;}for(const m of this.routes){m.removeFromParent();m.geometry.dispose();m.material.dispose();}this.routes=[];for(const lamps of this.portLights)for(const l of lamps)(l.material as T.MeshStandardMaterial).emissive.setHex(0);this.step=0;this.time=0;this.phase='pick';this.warning='';this.finale.visible=false;this.zones.forEach((z,i)=>z.visible=i===0);this.refresh();}
 update(dt:number){
  if(this.route){const r=this.route;r.time+=dt;const t=Math.min(1,r.time/r.length);r.mesh.geometry.setDrawRange(0,Math.floor(r.count*t/3)*3);if(t>=1){r.mesh.geometry.setDrawRange(0,r.count);this.route=undefined;r.done();}}
  if(this.phase==='ready'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){this.time=Math.min(2.2,this.time+dt);this.camera.position.x=.32-.55*(this.time/2.2);this.camera.lookAt(0,.69,-.02);}
  this.renderer.render(this.scene,this.camera);
 }
 destroy(){document.body.style.removeProperty('--pc-footer-h');this.audio.stopVoice();this.sound.dispose();this.abort.abort();this.observer.disconnect();const gs=new Set<T.BufferGeometry>(),ms=new Set<T.Material>(),ts=new Set<T.Texture>();const collect=(root:T.Object3D)=>root.traverse(o=>{if(o instanceof T.Mesh){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){ms.add(m);for(const x of Object.values(m))if(x instanceof T.Texture)ts.add(x);}}});collect(this.scene);for(const m of this.templates.values())collect(m);for(const g of gs)g.dispose();for(const m of ms)m.dispose();ts.add(this.logo);for(const t of ts)t.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();}
}
export async function openPatchCrew(host:HTMLElement,audio:AudioEngine,exit:()=>void){
 const loader=new GLTFLoader(),templates=new Map<string,T.Group>();const ids=[...SIGNAL_LEADS.map(x=>x.id),...CONTROL_UNITS.map(x=>x.id)];
 await Promise.all(ids.map(async id=>{const g=await loader.loadAsync(KIT_MODEL_URLS[id]);templates.set(id,g.scene);}));
 const logo=await new T.TextureLoader().loadAsync(blueprintKitAsset('images/cockney-entertainment-led-wall.png'));logo.colorSpace=T.SRGBColorSpace;
 return new PatchCrew(host,audio,exit,templates,logo);
}

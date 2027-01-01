import {siteLit} from '../render/day-look/site-lit';
import {markCrew} from '../venues/creative-career';
import * as T from 'three';
import {keepPicture} from '../render/keep-picture';
import { addBox, addCylinder } from '../forklift/forklift-rigs';
import { instantiateEquipment } from '../render/equipment-models';
import { kitModel,loadKitModels } from '../truss/kit-models';
import { human,pose } from '../barrier/barrier-shift';
import type { AudioEngine } from '../game/audio';
import './cable-crew.css';
const P=(x:number,z:number,y=.065)=>new T.Vector3(x,y,z);
const PATH=[P(-3.05,4.18),P(-1.6,2.22),P(-1.6,-1.17),P(-1.6,-3.9)];
const RAMPS=[P(-1.6,.54,0),P(-1.6,-.54,0)];
const STOCK=P(2.45,2.85,0);
const ease=(n:number)=>n*n*(3-2*n);
const Y=new T.Vector3(0,1,0);
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
type Phase='start'|'route'|'ramps'|'test'|'ready';
type Motion={t:number;length:number;frame:(u:number)=>void;done:()=>void};
function normal(g:T.Group,width:number,axis:'width'|'height'='width'){
 const b=new T.Box3().setFromObject(g);const size=b.getSize(new T.Vector3()), c=b.getCenter(new T.Vector3());
 const wrap=new T.Group();g.position.sub(new T.Vector3(c.x,b.min.y,c.z));wrap.add(g);
 wrap.scale.setScalar(width/Math.max(.001,axis==='height'?size.y:Math.max(size.x,size.z)));return wrap;
}
export class CableCrew {
 readonly root:HTMLElement;
 private scene=new T.Scene();
 private cam=new T.OrthographicCamera(-6,6,6,-6,.1,100);
 private renderer:T.WebGLRenderer;
 private view:HTMLElement;
 private controls:HTMLElement;
 private markerRoot:HTMLElement;
 private observer:ResizeObserver;
 private abort=new AbortController();
 private phase:Phase='start';
 private routed=0;private installed=0;private motion?:Motion;
 private reelLoop:ReturnType<AudioEngine['startYardLoop']>|null=null;
 private t=0;private warning='';
 private cableMeshes:T.Mesh[]=[];
 private rampModels:T.Group[]=[];
 private shared:T.Object3D[]=[];
 private guide=new T.Group();
 private stagePixels:T.Mesh[]=[];
 private lights:T.Mesh[]=[];
 private beams:T.Mesh[]=[];
 private screen:T.Mesh;
 private tech=human('#d5de41','#c18b65',true);
 private guests=[human('#477d96','#b67d56'),human('#b65254','#edc29a'),human('#d29b40','#925d41')];
 private lamp:T.Mesh;
 private pins:{el:HTMLButtonElement;pos:T.Vector3}[]=[];
 constructor(host:HTMLElement,private audio:AudioEngine,private onExit:()=>void){
  this.root=document.createElement('section');this.root.className='bc-shift cc-shift';
  this.root.innerHTML='<header class="bc-head"><div><small>LOAD OUT / JOBS</small><h2>Cable Crew · Power Up</h2></div><button data-cc="exit" aria-label="Back to Home">Back</button></header><div class="bc-view cc-view"><div class="cc-pins"></div></div><footer class="bc-footer"><div class="bc-brief"><small data-testid="cable-count" aria-live="polite"></small><p data-testid="cable-comms" aria-live="polite"></p></div><div class="cc-actions"></div></footer>';
  host.append(this.root);
  this.view=this.root.querySelector('.cc-view')!;this.controls=this.root.querySelector('.cc-actions')!;this.markerRoot=this.root.querySelector('.cc-pins')!;
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'outdoors');keepPicture(this.renderer);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;
  this.renderer.domElement.setAttribute('aria-label','3D stage, front of house, cable path and pedestrian crossing');this.view.prepend(this.renderer.domElement);
  this.cam.position.set(6,11,13);this.cam.lookAt(0,.65,-.25);
  this.scene.background=new T.Color('#76877a');this.scene.add(new T.HemisphereLight(0xe6f3ff,0xb4a376,1.75));
  const sun=new T.DirectionalLight(0xfff1d7,2.7);sun.position.set(-5,10,6);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:.1,far:32});sun.shadow.normalBias=.024;sun.shadow.mapSize.set(1024,1024);this.scene.add(sun);
  const base=(size:[number,number,number],pos:[number,number,number],color:string)=>addBox(this.scene,size,pos,color,{shadow:false});
  base([80,.10,80],[0,-.077,0],'#788a78');
  base([11.8,.025,2.25],[0,-.01,0],'#9ca5a4');
  for(const z of [-1.04,1.04])base([11.6,.02,.055],[0,.023,z],'#e8e4c7');
  for(const x of [-4.85,-4.2,-3.55,-2.9,2.9,3.55,4.2,4.85])base([.22,.018,1.40],[x,.022,0],'#d3d6cb');
  base([3.1,.03,2.25],[-2.95,-.006,3.85],'#4a5a67');base([2.0,.03,1.98],[2.38,-.006,2.85],'#657580');
  const dock=(name:string,x:number,z:number,col:string,w=1.35)=>{
   const cv=document.createElement('canvas');cv.width=512;cv.height=120;const c=cv.getContext('2d')!;c.fillStyle='#1c2e42';c.fillRect(0,0,512,120);c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.font='bold 53px sans-serif';c.fillText(name,256,62);
   const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;const obj=new T.Mesh(new T.PlaneGeometry(w,.32),new T.MeshBasicMaterial({map}));obj.rotation.x=-Math.PI/2;obj.position.set(x,.035,z);this.scene.add(obj);
  };
  dock('FRONT OF HOUSE',-2.95,4.75,'#ffdb70',2.6);dock('RAMP STOCK',2.38,3.75,'#ffdb70',1.8);dock('WALKWAY',3.78,.03,'#f4eee1',1.52);
  // Genuine game desk, speaker and ramp models.
  const keep=(g:T.Group,x:number,y:number,z:number)=>{g.position.set(x,y,z);this.scene.add(g);this.shared.push(g);return g;};
  addBox(this.scene,[2.1,.11,.83],[-2.95,.71,3.45],'#c9c7b7');
  for(const x of [-3.81,-2.09])addBox(this.scene,[.10,.67,.65],[x,.35,3.45],'#223447');
  keep(normal(kitModel('foh-lighting-desk')!.clone(true),1.62),-2.93,.79,3.45);
  keep(normal(instantiateEquipment('cable_trunk',true),1.0),-4.39,0,4.0);
  const reel=new T.Group();addBox(reel,[.64,.09,.54],[0,.05,0],'#242d38');for(const x of [-.30,.30])addCylinder(reel,.33,.075,[x,.40,0],'#dfbb53',{rot:[0,0,Math.PI/2]});addCylinder(reel,.24,.54,[0,.40,0],'#242931',{rot:[0,0,Math.PI/2]});for(let i=0;i<10;i++)addCylinder(reel,.252,.012,[-.25+i*.054,.40,0],'#48515a',{rot:[0,0,Math.PI/2]});reel.position.copy(PATH[0]).setY(0);this.scene.add(reel);
  // Stage with real stage speakers, a simple four-chord truss and LED wall.
  addBox(this.scene,[6.7,.45,2.65],[.35,.23,-4.12],'#253346');
  for(const x of [-2.6,3.25]){
   keep(normal(instantiateEquipment('subwoofer',true),.85),x,.46,-4.15);
   keep(normal(instantiateEquipment('pa_speaker',true),1.0,'height'),x,1.0,-4.15);
   for(const dx of [-.12,.12])for(const dz of [-.12,.12])addCylinder(this.scene,.032,3.05,[x+dx,2,-5.20+dz],'#c6d3dc',{metal:.65});
   for(let i=0;i<8;i++)for(const side of [-1,1]){
    const y=.62+i*.34;
    const br=addBox(this.scene,[.025,.44,.025],[x,y,-5.2+side*.12],'#bfccd6',{metal:.6,rot:[0,0,((i%2)?1:-1)*.56]});
   }
  }
  for(const y of [3.35,3.60])for(const z of [-5.32,-5.08]) addCylinder(this.scene,.032,5.75,[.32,y,z],'#c7d3dc',{metal:.6,rot:[0,0,Math.PI/2]});
  for(let i=0;i<16;i++)for(const z of [-5.32,-5.08])addBox(this.scene,[.42,.027,.03],[-2.38+i*.36,3.48,z],'#c6d0d9',{metal:.55,rot:[0,0,(i%2?-1:1)*.68]});
  addBox(this.scene,[.30,.30,.30],[-2.60,3.48,-5.20],'#c9d5db',{metal:.5});addBox(this.scene,[.30,.30,.30],[3.25,3.48,-5.20],'#c9d5db',{metal:.5});
  addBox(this.scene,[5.22,1.98,.16],[.32,1.79,-5.00],'#172238');
  for(let x=0;x<4;x++)for(let y=0;y<2;y++)this.stagePixels.push(addBox(this.scene,[1.27,.93,.07],[-1.61+x*1.28,1.29+y*.95,-4.87],'#263247',{shadow:false}));
  const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=480;const ctx=canvas.getContext('2d')!;
  const gradient=ctx.createLinearGradient(0,0,1280,480);gradient.addColorStop(0,'#111e48');gradient.addColorStop(.55,'#254d79');gradient.addColorStop(1,'#171a43');ctx.fillStyle=gradient;ctx.fillRect(0,0,1280,480);
  ctx.fillStyle='#ffce4c';ctx.textAlign='center';ctx.font='900 120px system-ui';ctx.fillText('COCKNEY',640,201);ctx.font='800 100px system-ui';ctx.fillText('ENTERTAINMENT',640,320);ctx.fillStyle='#cceafe';ctx.font='bold 43px system-ui';ctx.fillText('THE SHOW IS READY',640,417);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  this.screen=new T.Mesh(new T.PlaneGeometry(5.02,1.79),new T.MeshBasicMaterial({map}));this.screen.position.set(.32,1.79,-4.795);this.screen.visible=false;this.scene.add(this.screen);
  for(const [i,x] of [-1.8,-.4,1.0,2.4].entries()){
   keep(normal(kitModel('light-profile-static')!.clone(true),.38),x,2.91,-5.1);
   this.lights.push(addBox(this.scene,[.23,.17,.07],[x,3.05,-4.88],'#4e5d6c'));
   const m=new T.Mesh(new T.ConeGeometry(.65,3.4,12,1,true),new T.MeshBasicMaterial({color:i%2?'#e95cb9':'#59d9ff',transparent:true,opacity:.14,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));
   m.position.set(x,1.99,-3.87);m.rotation.x=Math.PI*.19;m.visible=false;this.beams.push(m);this.scene.add(m);
  }
  this.lamp=addBox(this.scene,[.15,.15,.15],[-2.07,.86,3.10],'#e9a63e');
  // Cable route is a visual planning puzzle; this is not a real electrical instruction.
  for(let i=0;i<PATH.length-1;i++){
   const a=PATH[i],b=PATH[i+1],delta=b.clone().sub(a),n=Math.ceil(delta.length()/.45);
   for(let j=1;j<=n;j++){const point=a.clone().lerp(b,j/n);const dash=base([.075,.014,.17],[point.x,.026,point.z],'#f1c657');dash.rotation.y=Math.atan2(delta.x,delta.z);}
  }
  for(let i=0;i<2;i++){const art=keep(normal(instantiateEquipment('cable_ramp',true),1.10),STOCK.x+i*.48,0,STOCK.z);this.rampModels.push(art);}
  this.scene.add(this.tech.root,this.guide);this.tech.root.position.copy(PATH[0]).setY(0);this.tech.root.position.x-=.42;
  for(const g of this.guests){g.root.visible=false;this.scene.add(g.root);}
  addBox(this.guide,[1.0,.02,1.12],[0,.03,0],'#e5bd4c',{shadow:false});this.guide.visible=false;
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);this.resize();
  this.root.addEventListener('click',e=>{
   const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-cc]');if(!b||b.disabled)return;
   const a=b.dataset.cc!;if(a==='exit'){this.onExit();return;}if(this.motion)return;
   this.warning='';
   if(a==='replay'){this.reset();return;}
   if(a==='early'){this.warning='Not yet, mate. Finish the cable route and cover the crossing.';this.audio.play('invalid');this.audio.requestVoice(['gaffer.cable.early'],{force:true});this.refresh();return;}
   if(a==='wrong'){this.warning='Keep the cable on the marked run. Leave the public walkway clear.';this.audio.play('invalid');this.audio.requestVoice(['gaffer.cable.shortcut'],{force:true});this.refresh();return;}
   if(a==='begin'&&this.phase==='start'){this.phase='route';this.audio.play('pickup');this.refresh();}
   if(a==='next'&&this.phase==='route')this.pull();
   if(a==='ramp'&&this.phase==='ramps')this.cover();
   if(a==='test'&&this.phase==='test')this.power();
  },{signal:this.abort.signal});
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();this.onExit();}},{signal:this.abort.signal});
  this.refresh();
  this.audio.requestVoice(['gaffer.cable.intro'],{force:true});
 }
 private resize(){
  const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;
  const ratio=w/h,portrait=ratio<.95;this.cam.position.set(portrait?3.2:6.8,10.5,13);
  this.cam.lookAt(portrait?-.25:0,portrait?.65:1.08,-.60);this.cam.updateMatrixWorld();
  const hh=Math.max(5.73,(portrait?5.70:5.2)/ratio),hw=hh*ratio;Object.assign(this.cam,{top:hh,bottom:-hh,left:-hw,right:hw});this.cam.updateProjectionMatrix();this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(w,h,false);this.align();
 }
 private align(){for(const {el,pos} of this.pins){const p=pos.clone().project(this.cam);const rect=el.getBoundingClientRect(),w=this.view.clientWidth;const min=Math.min(48,Math.max(13,(rect.width/2+6)/Math.max(1,w)*100));el.style.left=Math.max(min,Math.min(100-min,(p.x*.5+.5)*100))+'%';el.style.top=Math.max(9,Math.min(90,(.5-p.y*.5)*100))+'%';}}
 private pin(action:string,label:string,pos:T.Vector3,subtle=false){const el=document.createElement('button');el.type='button';el.className='cc-pin'+(subtle?' cc-alternative':'');el.dataset.cc=action;el.textContent=label;this.markerRoot.append(el);this.pins.push({el,pos});}
 private animate(length:number,frame:(u:number)=>void,done:()=>void){this.motion={t:0,length:reduced()?.07:length,frame,done};this.refresh();}
 private pull(){
  const a=PATH[this.routed],b=PATH[this.routed+1],delta=b.clone().sub(a);
  const cable=new T.Mesh(new T.CylinderGeometry(.049,.049,delta.length(),10),new T.MeshStandardMaterial({color:'#21252b',roughness:.7}));cable.castShadow=true;this.scene.add(cable);this.cableMeshes.push(cable);
  cable.quaternion.setFromUnitVectors(Y,delta.clone().normalize());const start=this.tech.root.position.clone();const end=b.clone().setY(0);end.x+=.29;this.tech.root.rotation.y=Math.atan2(delta.x,delta.z);
  this.audio.play('pickup');
  this.reelLoop=this.audio.startYardLoop('kit.cable_reel');
  this.animate(1.25,u=>{const t=ease(u);cable.scale.y=Math.max(.001,t);cable.position.copy(a).addScaledVector(delta,t*.5);this.tech.root.position.lerpVectors(start,end,t);pose(this.tech,t*34,true);},()=>{this.reelLoop?.stop();this.reelLoop=null;pose(this.tech,0);this.routed++;void this.audio.playYard(this.routed%2?'kit.cable_trunk_1':'kit.cable_trunk_2',{volume:.6});if(this.routed===3)this.phase='ramps';if(this.routed===3)this.audio.requestVoice(['gaffer.cable.ramps'],{force:true});});
 }
 private cover(){
  const g=this.rampModels[this.installed],from=g.position.clone(),to=RAMPS[this.installed];this.audio.play('pickup');
  this.animate(.82,u=>{let t=ease(u);g.position.lerpVectors(from,to,t);g.position.y+=Math.sin(Math.PI*t)*.34;this.tech.root.position.copy(g.position).setY(0);this.tech.root.position.x+=.62;pose(this.tech,t*24,true);},()=>{pose(this.tech,0);this.installed++;void this.audio.playYard(this.installed===1?'kit.rubber_ramp_1':'kit.rubber_ramp_2');if(this.installed===2)this.phase='test';});
 }
 private power(){markCrew('Cable');this.phase='ready';this.t=0;this.audio.play('complete');this.audio.requestVoice(['gaffer.cable.done'],{force:true});this.refresh();}
 private reset(){
  for(const m of this.cableMeshes){this.scene.remove(m);m.geometry.dispose();(m.material as T.Material).dispose();}this.cableMeshes=[];
  this.rampModels.forEach((g,i)=>g.position.set(STOCK.x+i*.48,0,STOCK.z));this.tech.root.position.copy(PATH[0]).setY(0);this.tech.root.position.x-=.42;this.guests.forEach(g=>g.root.visible=false);
  this.phase='start';this.routed=0;this.installed=0;this.warning='';this.t=0;this.refresh();this.audio.requestVoice(['gaffer.cable.intro'],{force:true});
 }
 private refresh(){
  this.root.dataset.phase=this.phase;this.root.dataset.routed=String(this.routed);this.root.dataset.ramps=String(this.installed);
  this.root.querySelector('[data-testid="cable-count"]')!.textContent=this.phase==='ready'?'SHOW POWERED UP':this.routed+'/3 CABLE RUN · '+this.installed+'/2 RAMPS';
  const copy={start:'Gaffer: Run the cable from front of house to the stage. Keep the walkway clear.',route:'Follow the marked route, one section at a time.',ramps:'Cable’s down. Cover both halves of the crossing.',test:'Route complete and crossing covered. Test the show.',ready:'Lovely. Crossing clear, lights on, show ready!'}[this.phase];
  this.root.querySelector('[data-testid="cable-comms"]')!.textContent=this.warning|| (this.motion?'Working…':copy);
  this.markerRoot.innerHTML='';this.pins=[];this.controls.innerHTML='';this.guide.visible=false;
  const button=(a:string,label:string,disabled=false)=>{const b=document.createElement('button');b.type='button';b.dataset.cc=a;b.textContent=label;b.disabled=disabled;this.controls.append(b);};
  if(!this.motion){
   if(this.phase==='start')this.pin('begin','Start cable run',PATH[0].clone().setY(1.55));
   if(this.phase==='route'){this.pin('next','Pull to marker '+(this.routed+1),PATH[this.routed+1].clone().setY(.54));if(this.routed===0)this.pin('wrong','Shortcut?',P(.8,1.8,.42),true);}
   if(this.phase==='ramps'){const s=RAMPS[this.installed];this.guide.position.copy(s);this.guide.visible=true;this.pin('ramp','Fit ramp '+(this.installed+1),s.clone().setY(.42));}
   if(this.phase==='test')button('test','Power on');
   if(this.phase==='ready')button('replay','Play again');
   if(['start','route','ramps'].includes(this.phase))button('early','Test show');
  }
  this.screen.visible=this.phase==='ready';for(const pixel of this.stagePixels)pixel.visible=this.phase!=='ready';
  for(const beam of this.beams)beam.visible=this.phase==='ready';
  (this.lamp.material as T.MeshStandardMaterial).color.set(this.phase==='ready'?'#55f38c':'#f1bf43');this.align();
 }
 update(dt:number,_raw=dt){
  if(this.motion){const m=this.motion;const u=Math.min(1,(m.t+=dt)/m.length);m.frame(u);if(u===1){this.motion=undefined;m.done();this.refresh();}}
  if(this.phase==='ready'){this.t+=dt;
   this.lights.forEach((l,i)=>{const m=l.material as T.MeshStandardMaterial;m.emissive.set(i%2?'#fa67c6':'#6be8ff');m.emissiveIntensity=1.6+Math.sin(this.t*3+i)*.45;});
   this.beams.forEach((b,i)=>{b.rotation.z=Math.sin(this.t*.6+i)*.15;});
   this.guests.forEach((g,i)=>{const q=this.t-i*.6;g.root.visible=q>=0&&q<8;if(g.root.visible){g.root.position.set(-5.4+q*1.45,Math.abs(Math.sin(q*12))*.025,(i-1)*.31);g.root.rotation.y=Math.PI/2;pose(g,q*12);}});
  }else for(const l of this.lights){const m=l.material as T.MeshStandardMaterial;m.emissive.set('#000000');m.emissiveIntensity=0;}
  this.renderer.render(this.scene,this.cam);
 }
 destroy(){
  this.reelLoop?.stop();this.reelLoop=null;this.abort.abort();this.observer.disconnect();for(const g of this.shared)this.scene.remove(g);
  const geos=new Set<T.BufferGeometry>(),mats=new Set<T.Material>();
  this.scene.traverse(o=>{if(o instanceof T.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);}});
  geos.forEach(g=>g.dispose());mats.forEach(m=>{if(m instanceof T.MeshBasicMaterial)m.map?.dispose();m.dispose()});this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}
export async function openCableCrew(host:HTMLElement,audio:AudioEngine,onExit:()=>void):Promise<CableCrew>{
 await loadKitModels(['foh-lighting-desk','light-profile-static']);if(!kitModel('foh-lighting-desk')||!kitModel('light-profile-static'))throw new Error('Cable Crew kit unavailable');
 return new CableCrew(host,audio,onExit);
}

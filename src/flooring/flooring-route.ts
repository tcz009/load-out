import {siteLit} from '../render/day-look/site-lit';
import {markCrew} from '../venues/creative-career';
import * as T from 'three';
import {keepPicture} from '../render/keep-picture';
import { human,pose } from '../barrier/barrier-shift';
import { FirstCrew,type FirstModels } from './first-crew';
import { addBox,addCylinder } from '../forklift/forklift-rigs';
import type { AudioEngine } from '../game/audio';
import {JobSound} from '../game/job-sound';
import { appendTile,checkpointCount,validRoute,recordFlooringProgress, type RouteContract } from './route-plan';

type Phase='plan'|'building'|'ready'|'open';
const ease=(x:number)=>x*x*(3-2*x);
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
/** Advanced shifts: route selection is a real constrained plan, then the scene builds that exact path. */
export class AdvancedFlooringRoute{
 readonly root:HTMLElement;private readonly scene=new T.Scene();private readonly renderer:T.WebGLRenderer;private readonly camera=new T.OrthographicCamera(-5,5,5,-5,.1,80);
 private phase:Phase='plan';private path:number[];private message='';private elapsed=0;private cells:T.Mesh[]=[];private panels:T.Group[]=[];private guests:ReturnType<typeof human>[]=[];private observer:ResizeObserver;private abort=new AbortController();private view:HTMLElement;private cursor=0;private reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 private readonly sound:JobSound;private readonly crew:FirstCrew;
 constructor(host:HTMLElement,private readonly contract:RouteContract,private audio:AudioEngine,private exit:()=>void,models:FirstModels){
  this.sound=new JobSound(audio);
  this.path=[contract.start];
  this.root=document.createElement('section');this.root.className='floor-route';this.root.dataset.route=contract.id;
  this.root.innerHTML='<header class="route-brief"><div><small>FLOORING CREW · ADVANCED CONTRACT</small><h3>'+contract.title+'</h3><p>'+contract.caption+'</p></div><button data-route-action="exit">Shifts</button></header><div class="route-scene" aria-label="3D festival site route preview"></div><div class="route-planner"><div class="route-meta"><strong data-route-stock></strong><small data-route-checkpoints></small></div><div class="route-grid" aria-label="Site plan"></div><p class="route-legend"><span>▣ Fenced</span><span>● Checkpoint</span><span>■ Planned</span></p></div><div class="route-footer"><p data-route-message aria-live="polite"></p><div class="route-buttons"><button data-route-action="undo">Undo tile</button><button data-route-action="reset">Reset</button><button data-route-action="submit">Build route</button><button data-route-action="open" hidden>Open route</button><button data-route-action="again" hidden>Play again</button></div></div>';
  host.append(this.root);this.view=this.root.querySelector('.route-scene')!;
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'outdoors');keepPicture(this.renderer);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.view.append(this.renderer.domElement);
  const scene=this.scene;scene.background=new T.Color('#88a3bb');scene.fog=new T.Fog('#88a3bb',20,48);scene.add(new T.HemisphereLight(0xe8f5ff,0x9d805f,2.1));const sun=new T.DirectionalLight(0xffecd3,2.5);sun.position.set(-5,10,7);scene.add(sun);
  const turf=document.createElement('canvas');turf.width=turf.height=256;const g=turf.getContext('2d')!;
  g.fillStyle='#718954';g.fillRect(0,0,256,256);let seed=813;const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  for(let i=0;i<4000;i++){g.fillStyle=['#59713e','#88a45d','#93aa66'][i%3];g.globalAlpha=.23;g.fillRect(random()*256,random()*256,1+random()*4,1+random()*2);}g.globalAlpha=1;
  const grass=new T.CanvasTexture(turf);grass.colorSpace=T.SRGBColorSpace;grass.wrapS=grass.wrapT=T.RepeatWrapping;grass.repeat.set(6,6);
  const field=new T.Mesh(new T.PlaneGeometry(60,60),new T.MeshStandardMaterial({map:grass,roughness:1}));field.rotation.x=-Math.PI/2;field.position.y=-.04;scene.add(field);
  for(let i=0;i<contract.cols*contract.rows;i++){
   const p=this.location(i),blocked=contract.blocked.includes(i),mat=new T.MeshStandardMaterial({color:blocked?'#7c5a42':'#9d9a6a',roughness:.9});
   const base=new T.Mesh(new T.BoxGeometry(1.2,.045,1.2),mat);base.position.copy(p);base.position.y=.01;scene.add(base);this.cells.push(base);
   if(blocked){
    for(const z of [-.5,.5]){addBox(scene,[1.15,.06,.055],[p.x,.53,p.z+z],'#c3cbd1');for(const x of [-.5,0,.5])addBox(scene,[.052,.65,.05],[p.x+x,.33,p.z+z],'#ccd0ce');addBox(scene,[1.15,.06,.055],[p.x,.16,p.z+z],'#b2b9bb');}
    for(const x of [-.5,.5]){addBox(scene,[.055,.06,1.10],[p.x+x,.53,p.z],'#c3cbd1');addBox(scene,[.055,.06,1.10],[p.x+x,.16,p.z],'#b2b9bb');}addBox(scene,[.74,.38,.74],[p.x,.19,p.z],'#574839');
   }
   if(i===contract.start||i===contract.finish||contract.checkpoints.includes(i)){
    const color=i===contract.start?'#34b493':i===contract.finish?'#d2a536':'#5d9bd3';const ring=new T.Mesh(new T.RingGeometry(.43,.57,32),new T.MeshBasicMaterial({color,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.copy(p);ring.position.y=.055;scene.add(ring);
   }
   const panel=new T.Group();panel.position.copy(p);panel.position.y=.05;panel.visible=false;
   addBox(panel,[1.17,.075,1.17],[0,.035,0],'#cddbd8');for(let k=-2;k<=2;k++)addBox(panel,[1.06,.015,.018],[0,.08,k*.22],'#899a95');for(const x of [-.48,.48])for(const z of [-.48,.48])addBox(panel,[.11,.024,.08],[x,.087,z],'#44575c');scene.add(panel);this.panels.push(panel);
  }
  for(let i=0;i<3;i++){
   const x=-4.9+i*.72;addBox(scene,[.52,.105,1.1],[x,.06,2.9],'#605c46');for(let n=0;n<5;n++)addBox(scene,[.56,.055,1.1],[x,.18+n*.056,2.9],'#cddbd8');
  }
  const start=this.location(contract.start),finish=this.location(contract.finish);
  for(const x of [-.68,.68]){addBox(scene,[.09,2.1,.09],[finish.x+x,1.05,finish.z],'#bfcbd0');addBox(scene,[.09,1.2,.09],[start.x+x,.60,start.z],'#bfcbd0');}addBox(scene,[1.45,.25,.12],[finish.x,2.1,finish.z],'#e5b651');
  for(const x of [-4.8,4.8])for(const z of [-3.3,0,3.3]){
   addBox(scene,[.29,.07,.29],[x,.035,z],'#374348');const cone=new T.Mesh(new T.ConeGeometry(.115,.35,12),new T.MeshStandardMaterial({color:'#f47832'}));cone.position.set(x,.23,z);scene.add(cone);addCylinder(scene,.078,.065,[x,.24,z],'#f5eee3');
  }
  this.crew=new FirstCrew(scene,audio,models.slice(0,1),[{x:-4.1,z:2,face:{x:0,z:0}}]);
  for(let i=0;i<4;i++){const guest=human(['#446bea','#d67652','#59ac99','#c59cde'][i],['#b17a53','#d39a73'][i%2]);guest.root.visible=false;scene.add(guest.root);this.guests.push(guest);}
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button');if(!b||b.disabled)return;
   if(b.dataset.routeAction==='exit')return this.exit();
   if(b.dataset.routeAction==='again'||b.dataset.routeAction==='reset'){this.path=[contract.start];this.phase='plan';this.elapsed=0;this.message='';this.cursor=0;this.guests.forEach(g=>g.root.visible=false);}
   else if(this.phase==='plan'&&b.dataset.routeAction==='undo'){this.path=this.path.slice(0,Math.max(1,this.path.length-1));this.message='';}
   else if(this.phase==='plan'&&b.dataset.cell!==undefined){
    const result=appendTile(contract,this.path,Number(b.dataset.cell));this.path=result.path;this.message=result.issue||'';this.audio.play(result.issue?'invalid':'select');
   }else if(this.phase==='plan'&&b.dataset.routeAction==='submit'){
    if(!validRoute(contract,this.path)){this.message='Finish a connected route to the destination, including the numbered checkpoints.';this.audio.play('invalid');}
    else{this.phase='building';this.elapsed=0;this.cursor=0;this.message='Crew laying your approved plan…';this.audio.play('pickup');}
   }else if(this.phase==='ready'&&b.dataset.routeAction==='open'){
    this.phase='open';this.elapsed=0;recordFlooringProgress(contract.id,this.path.length);markCrew('Flooring');this.audio.play('complete');this.message=this.path.length<=contract.gold?'Gold plan! Route open, stock used efficiently.':'Route open. Try again to use fewer panels.';
   }
   this.refresh();
  },{signal:this.abort.signal});
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);this.refresh();this.resize();
 }
 private location(i:number){return V((i%this.contract.cols-(this.contract.cols-1)/2)*1.24,0,(Math.floor(i/this.contract.cols)-(this.contract.rows-1)/2)*1.24);}
 private resize(){const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;const a=w/h,ww=Math.max(5.2,4.1*a);this.camera.position.set(7,11,12);this.camera.lookAt(0,.2,0);Object.assign(this.camera,{left:-ww,right:ww,top:ww/a,bottom:-ww/a});this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(w,h,false);}
 private refresh(){
  const c=this.contract;this.root.dataset.phase=this.phase;this.root.dataset.stock=String(c.stock-this.path.length);this.root.dataset.panels=String(this.path.length);
  this.root.querySelector('[data-route-stock]')!.textContent=(c.stock-this.path.length)+' / '+c.stock+' panels left';
  this.root.querySelector('[data-route-checkpoints]')!.textContent=checkpointCount(c,this.path)+' / '+c.checkpoints.length+' checkpoints';
  this.root.querySelector('[data-route-message]')!.textContent=this.message||(this.phase==='plan'?'Start at the crew entrance. Touch adjacent squares to choose your route.':this.phase==='ready'?'All panels fitted. Open the route to the crowd.':'');
  const grid=this.root.querySelector<HTMLElement>('.route-grid')!;const focused=grid.contains(document.activeElement)?(document.activeElement as HTMLElement).dataset.cell:undefined;grid.style.gridTemplateColumns='repeat('+c.cols+',minmax(0,1fr))';grid.replaceChildren();
  for(let i=0;i<c.cols*c.rows;i++){const b=document.createElement('button'),p=this.path.indexOf(i),check=c.checkpoints.indexOf(i);b.type='button';b.dataset.cell=String(i);b.className='route-cell'+(c.blocked.includes(i)?' blocked':p>=0?' laid':'')+(this.path.at(-1)===i?' active':'');b.disabled=this.phase!=='plan';b.textContent=i===c.start?'IN':i===c.finish?'OUT':check>=0?String(check+1):c.blocked.includes(i)?'▣':p>=0?'✓':'·';b.setAttribute('aria-label','Tile '+i+(p>=0?', planned':c.blocked.includes(i)?', fenced off':check>=0?', checkpoint '+(check+1):''));grid.append(b);}
  if(focused!==undefined&&this.phase==='plan')grid.querySelector<HTMLButtonElement>('[data-cell="'+focused+'"]')?.focus({preventScroll:true});
  for(let i=0;i<this.cells.length;i++){const mat=this.cells[i].material as T.MeshStandardMaterial;mat.color.set(c.blocked.includes(i)?'#7c5a42':this.phase==='plan'&&this.path.includes(i)?'#5ebc9d':'#9d9a6a');this.panels[i].visible=this.phase!=='plan'&&this.path.indexOf(i)>=0&&this.path.indexOf(i)<this.cursor;}
  const btn=(name:string)=>this.root.querySelector<HTMLButtonElement>('[data-route-action='+name+']')!;
  btn('undo').hidden=btn('reset').hidden=btn('submit').hidden=this.phase!=='plan';btn('undo').disabled=this.path.length<=1;btn('open').hidden=this.phase!=='ready';btn('again').hidden=this.phase!=='open';
 }
 update(dt:number){
  if(this.phase==='building'){
   this.elapsed+=dt;const step=this.reduced?.04:.24;
   const n=Math.min(this.path.length,Math.floor(this.elapsed/step)+1);if(n!==this.cursor){this.cursor=n;if(n%2||n===this.path.length)this.sound.land('rubber_ramp',.65);this.refresh();}
   if(this.cursor===this.path.length){this.phase='ready';this.message='';this.refresh();}
  }
  if(this.phase==='open'){
   this.elapsed+=dt;for(let i=0;i<this.guests.length;i++){const guest=this.guests[i],t=(this.elapsed-i*.38)*1.72,segment=Math.floor(t);guest.root.visible=t>=0&&segment<this.path.length-1;if(!guest.root.visible)continue;
    const a=this.location(this.path[segment]),b=this.location(this.path[segment+1]);guest.root.position.copy(a).lerp(b,ease(t-segment));guest.root.position.y=.135;guest.root.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);pose(guest,t*9);}
  }
  this.crew.step(dt);this.renderer.render(this.scene,this.camera);
 }
 destroy(){this.crew.dispose();this.sound.dispose();this.abort.abort();this.observer.disconnect();const gs=new Set<T.BufferGeometry>(),ms=new Set<T.Material>(),textures=new Set<T.Texture>();this.scene.traverse(o=>{if(o instanceof T.Mesh){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m);}});for(const m of ms)if('map'in m&&m.map instanceof T.Texture)textures.add(m.map);textures.forEach(t=>t.dispose());gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();}
}

import {siteLit} from '../render/day-look/site-lit';
import {markCrew,readTraining} from '../venues/creative-career';
import {SITE_SHIFTS,readSiteShifts,recordSiteShift,siteShiftAvailable,type SiteShiftId} from './site-progression';
import {openAccessRound,type AccessRound} from './access-round';
import {openPhysicalAccessRound,type PhysicalAccessRound} from './physical-access-round';
import {ChippyCrew} from './chippy-crew';
import './crew-view.css';
import * as T from 'three';
import {keepPicture} from '../render/keep-picture';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {SITE_PARTS,SITE_PLAN} from '../truss/site-access-kit';
import {KIT_MODEL_URLS,KIT_COMPONENT_THUMBNAILS} from '../truss/kit-bench';
import type {AudioEngine} from '../game/audio';
import {JobSound} from '../game/job-sound';
import '../barrier/barrier-shift.css';
import '../rig-prep/rig-prep.css';
type P=[number,number,number];
const box=(g:T.Object3D,dim:P,pos:P,color:number)=>{const a=new T.Mesh(new T.BoxGeometry(...dim),new T.MeshStandardMaterial({color,roughness:.78}));a.position.set(...pos);g.add(a);return a;};
const route=[new T.Vector3(0,0,-4.5),new T.Vector3(0,0,-1.4),new T.Vector3(0,0,1.2)];
const arrows=[{key:'forward',x:0,z:1,label:'↑ Drive'},{key:'back',x:0,z:-1,label:'↓ Reverse'},{key:'left',x:1,z:0,label:'← Left'},{key:'right',x:-1,z:0,label:'Right →'}];
class IntroSiteAccess{
 readonly root:HTMLElement;private view:HTMLElement;private actions:HTMLElement;private renderer:T.WebGLRenderer;private scene=new T.Scene();private camera=new T.OrthographicCamera(-1,1,1,-1,.01,100);
 private observer:ResizeObserver;private abort=new AbortController();private placed:T.Group[]=[];private markers:T.Group=new T.Group();private cart:T.Group;private marker:T.Mesh;private index=0;private waypoint=0;private phase:'set'|'drive'|'ready'='set';private active:string|null=null;private message='';private motion?:{model:T.Group;from:T.Vector3;to:T.Vector3;t:number;done:()=>void};private front=false;private reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 private readonly sound:JobSound;
 constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,private templates:Map<string,T.Group>,private more:()=>void){
  this.sound=new JobSound(audio);
  this.root=document.createElement('section');this.root.className='bc-shift rp-shift sa-shift';
  this.root.innerHTML='<header class="bc-head sa-head"><div><small>LOAD OUT / JOBS</small><h2>Site Access Crew</h2></div><div class="sa-head-actions"><button data-sa="camera">Camera</button><button data-sa="shifts">Shifts</button><button data-sa="exit" aria-label="Back to Home">Back</button></div></header><div class="bc-view rp-view"><div class="rp-plan"><small>SITE ACCESS CREW</small><strong data-sa-plan></strong></div></div><footer class="bc-footer"><div class="bc-brief"><small data-testid="sa-count"></small><p data-testid="sa-message" aria-live="polite"></p></div><div class="rp-actions"></div></footer>';
  host.append(this.root);this.view=this.root.querySelector('.bc-view')!;this.actions=this.root.querySelector('.rp-actions')!;this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'outdoors',{throws:true});keepPicture(this.renderer);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.view.prepend(this.renderer.domElement);
  this.scene.background=new T.Color('#79909d');this.scene.add(new T.HemisphereLight(0xf3f4ff,0x729077,2.5));const sun=new T.DirectionalLight(0xffe7bf,3.0);sun.position.set(6,9,5);this.scene.add(sun);const rim=new T.DirectionalLight(0xc8e3ff,1.1);rim.position.set(-5,7,-7);this.scene.add(rim);
  box(this.scene,[18,.09,19],[0,-.07,-1],0x566c4a);box(this.scene,[5.6,.07,15],[0,-.01,-1.6],0x687380);
  for(let z=-8;z<5;z+=.9){box(this.scene,[.09,.012,.42],[-2.65,.033,z],0xe8e5d8);box(this.scene,[.09,.012,.42],[2.65,.033,z],0xe8e5d8);}
  // Perimeter panels frame the crew lane; these are static environment scenery.
  const fence=new T.Group();this.scene.add(fence);
  const steel=0xb1bcc1;for(const x of [-5.55,5.55])for(let z=-7.8;z<3.5;z+=2.1){
   for(const end of [z,z+2.04]){box(fence,[.054,1.8,.054],[x,.9,end],steel);box(fence,[.35,.08,.25],[x,.04,end],0x263137);}
   for(const y of [.14,1.76])box(fence,[.04,.04,2.04],[x,y,z+1.02],steel);
   for(let dz=.15;dz<2;dz+=.17)box(fence,[.014,1.60,.012],[x,.95,z+dz],steel);
   for(let y=.2;y<1.77;y+=.18)box(fence,[.012,.012,2.04],[x,y,z+1.02],steel);
  }
  for(let x=-5.5;x<5.5;x+=.78)for(const z of [-8.8,4.6])box(this.scene,[.045,.008,.36],[x,.04,z],0x9aa48b);
  for(let z=-7.8;z<4.0;z+=.7){box(this.scene,[.06,.012,.3],[0,.035,z],0xbfc2b9);}
  // Entrance fence runs flank the gate without blocking the vehicle's check path.
  for(const sign of [-1,1]){for(const x of [sign*1.22,sign*2.64]){box(fence,[.05,1.75,.05],[x,.875,3],steel);box(fence,[.23,.08,.38],[x,.04,3],0x313d43);}
   for(const y of [.16,1.70])box(fence,[1.42,.04,.04],[sign*1.93,y,3],steel);
   for(let x=1.32;x<2.64;x+=.12)box(fence,[.012,1.54,.012],[sign*x,.93,3],steel);
   for(let y=.25;y<1.7;y+=.15)box(fence,[1.39,.012,.012],[sign*1.93,y,3],steel);
  }
  // Mark each equipment bay, keeping the central driving lane clear.
  for(const p of SITE_PLAN){if(p.id==='site-fence-clamp'||p.id==='site-mesh-gate')continue;box(this.scene,[1.8,.015,1.65],[p.x,.018,p.z],0x65745e);}
  this.scene.add(this.markers);this.marker=new T.Mesh(new T.RingGeometry(.48,.66,44),new T.MeshBasicMaterial({color:0xffd74c,side:T.DoubleSide}));this.marker.rotation.x=-Math.PI/2;this.marker.position.y=.055;this.markers.add(this.marker);
  this.cart=this.templates.get('site-utility-cart')!.clone(true);this.cart.position.set(0,.04,-7.2);this.cart.visible=false;this.scene.add(this.cart);
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-sa]');if(!b||b.disabled)return;const key=b.dataset.sa!;
   if(key==='exit'){this.exit();return;}if(key==='shifts'){this.more();return;}if(key==='camera'){this.front=!this.front;this.resize();return;}if(this.motion)return;
   if(key==='pick'&&this.phase==='set'){this.active=b.dataset.id!;this.refresh();}
   else if(key==='place'&&this.phase==='set')this.place();
   else if(key==='drive'&&this.phase==='drive')this.drive(b.dataset.id!);
   else if(key==='restart')this.reset();
  },{signal:this.abort.signal});
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){this.exit();return;}if(this.phase!=='drive'||this.motion)return;const k=({ArrowUp:'forward',ArrowDown:'back',ArrowLeft:'left',ArrowRight:'right'} as Record<string,string>)[e.key];if(k){e.preventDefault();this.drive(k);}}, {signal:this.abort.signal});
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);this.refresh();this.resize();
 }
 private move(model:T.Group,to:T.Vector3,done:()=>void){this.motion={model,from:model.position.clone(),to,t:0,done};this.refresh();}
 private place(){const p=SITE_PLAN[this.index];if(this.active!==p.id){this.message='Not that item. Check the plan and choose the correct kit.';this.audio.play('invalid');this.refresh();return;}
  const model=this.templates.get(p.id)!.clone(true);model.position.set(p.x,.9,p.z+.8);model.rotation.y=p.rot;this.scene.add(model);this.placed.push(model);this.message='';this.audio.play('pickup');const y=p.id==='site-fence-clamp'?.99:.045;
  this.move(model,new T.Vector3(p.x,y,p.z),()=>{this.index++;this.active=null;if(p.id==='site-fence-clamp')this.sound.hit('kit.truss_pin',.6);else this.sound.land(/sign|cone/.test(p.id)?'rubber_ramp':'barrier',.65);if(this.index===SITE_PLAN.length){this.phase='drive';this.cart.visible=true;}this.refresh();});
 }
 private drive(key:string){const d=arrows.find(a=>a.key===key);if(!d)return;
  const target=route[this.waypoint];const old=this.cart.position;const next=old.clone().add(new T.Vector3(d.x*1.55,0,d.z*1.55));next.x=Math.max(-1.3,Math.min(1.3,next.x));next.z=Math.max(-7.2,Math.min(1.4,next.z));
  if(next.distanceTo(old)<.05){this.message='End of the marked lane. Turn back towards the checkpoint.';this.audio.play('invalid');this.refresh();return;}
  this.cart.rotation.y=Math.atan2(d.x,d.z);this.message='';this.move(this.cart,next,()=>{if(Math.hypot(next.x-target.x,next.z-target.z)<1.15){this.waypoint++;this.audio.play('click');if(this.waypoint===route.length){this.phase='ready';markCrew('Site access');recordSiteShift('induction',3);this.audio.play('complete');}}this.refresh();});
 }
 private refresh(){const p=SITE_PLAN[this.index];this.root.dataset.phase=this.phase;this.root.dataset.placed=String(this.index);this.root.dataset.waypoint=String(this.waypoint);
  const t=this.phase==='set'?new T.Vector3(p.x,0,p.z):route[this.waypoint];this.marker.visible=!!t&&this.phase!=='ready';if(t)this.marker.position.set(t.x,.06,t.z);this.marker.scale.setScalar(this.phase==='drive'?1.8:1);
  this.root.querySelector('[data-sa-plan]')!.textContent=this.phase==='set'?p.task:this.phase==='drive'?'Drive through the three marked checkpoints':'SITE READY · ROUTE CHECKED';
  this.root.querySelector('[data-testid="sa-count"]')!.textContent=this.index+'/'+SITE_PLAN.length+' KIT PLACED · '+this.waypoint+'/3 ROUTE CHECKS';
  this.root.querySelector('[data-testid="sa-message"]')!.textContent=this.message||(this.phase==='set'?'Choose the kit shown on the plan, then place it in the marked bay.':this.phase==='drive'?'Easy directional driving. Follow the yellow rings along the crew lane.':'All site equipment placed and the utility route is complete.');
  this.actions.replaceChildren();if(this.motion)return;
  const button=(action:string,label:string,id?:string,thumbnail?:string)=>{const b=document.createElement('button');b.type='button';b.dataset.sa=action;if(id)b.dataset.id=id;if(thumbnail){const img=document.createElement('img');img.src=thumbnail;img.alt='';b.append(img);}b.append(document.createTextNode(label));if(id===this.active)b.style.borderColor='#ffd25d';this.actions.append(b);};
  if(this.phase==='set'){const correct=SITE_PARTS.find(x=>x.id===p.id)!;const alternatives=SITE_PARTS.filter(x=>x.id!==p.id&&x.id!=='site-utility-cart');const choices=[correct,alternatives[this.index%alternatives.length],alternatives[(this.index+3)%alternatives.length]].sort((a,b)=>a.short.localeCompare(b.short));for(const x of choices)button('pick',x.short,x.id,KIT_COMPONENT_THUMBNAILS[x.id]);button('place','Place selected');}
  else if(this.phase==='drive')for(const a of arrows)button('drive',a.label,a.key);
  else button('restart','Play again');
  this.resize();
 }
 private resize(){const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;const aspect=w/h,driving=this.phase==='drive',centerZ=driving?this.cart.position.z+1.1:-1.2,wide=driving?3.4:7.4,hh=Math.max(driving?3.3:6.15,wide/aspect);this.camera.position.set(this.front?0:driving?3.2:11,driving?6.1:11,centerZ+(driving?-9:15));this.camera.lookAt(0,.6,centerZ);Object.assign(this.camera,{left:-hh*aspect,right:hh*aspect,top:hh,bottom:-hh});this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(w,h,false);}
 private reset(){for(const m of this.placed)m.removeFromParent();this.placed=[];this.index=0;this.waypoint=0;this.cart.visible=false;this.cart.position.set(0,.04,-7.2);this.cart.rotation.y=0;this.phase='set';this.active=null;this.message='';this.refresh();}
 update(dt:number){this.sound.loop('cart','machine.diesel_idle',this.phase==='drive',{volume:this.motion?.34:.12,rate:this.motion?1.1:.95,fadeIn:.2});if(this.motion){const m=this.motion;m.t+=dt;const t=Math.min(1,m.t/(this.reduced?.08:.65));m.model.position.lerpVectors(m.from,m.to,t*t*(3-2*t));if(t===1){this.motion=undefined;m.done();}else if(this.phase==='drive'){const z=this.cart.position.z+1.1;this.camera.position.z=z-9;this.camera.lookAt(0,.6,z);}}this.renderer.render(this.scene,this.camera);}
 destroy(){this.sound.dispose();this.abort.abort();this.observer.disconnect();const geos=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),tex=new Set<T.Texture>();const collect=(root:T.Object3D)=>root.traverse(o=>{if(o instanceof T.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);for(const t of Object.values(m))if(t instanceof T.Texture)tex.add(t);}}});collect(this.scene);for(const m of this.templates.values())collect(m);for(const g of geos)g.dispose();for(const m of mats)m.dispose();for(const t of tex)t.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();}
}

type ActiveShift=IntroSiteAccess|AccessRound|ChippyCrew|PhysicalAccessRound;
/** The original route still launches directly. "Shifts" opens the ranked jobs menu.
 * A separate Chippy tile may pass mode='chippy' to this same managed overlay. */
export class SiteAccess{
 readonly root:HTMLElement;private menu:HTMLElement;private active:ActiveShift|null=null;private opening=false;private destroyed=false;private request=0;private abort=new AbortController();
 constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,private mode:'site'|'chippy'){
  this.root=document.createElement('section');this.root.className='bc-hub site-shift-hub';this.menu=document.createElement('div');this.menu.className='bc-hub-menu';this.root.append(this.menu);host.append(this.root);
  this.menu.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button');if(!b||b.disabled)return;const action=b.dataset.shifts;if(action==='exit'){this.exit();return;}if(action==='physical-delivery'){void this.start('delivery',false,true);return;}if(action==='site'||action==='chippy'){/* Whatever was still loading is not wanted any more. */this.request++;this.opening=false;this.mode=action;this.renderMenu();return;}const id=b.dataset.shift as SiteShiftId;if(id)void this.start(id);},{signal:this.abort.signal});
  this.menu.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();this.exit();}},{signal:this.abort.signal});
  this.renderMenu();
 }
 private renderMenu(){
  const results=readSiteShifts(),trained=readTraining().includes('Site access');
  const jobs=SITE_SHIFTS.filter(j=>this.mode==='site'?!j.id.startsWith('chippy'):j.id.startsWith('chippy'));
  this.menu.innerHTML='<header class="bc-head"><div><small>LOAD OUT / JOBS</small><h2>'+(this.mode==='site'?'Site Access Crew':'Chippy Crew')+'</h2></div><button type="button" data-shifts="exit">Back to Home</button></header><div class="bc-hub-body"><h3>Pick your shift</h3><p>Earn a clear result to unlock harder jobs. These are not real qualifications.</p><div class="bc-hub-grid">'+jobs.map(j=>{const allowed=siteShiftAvailable(j.id,results,trained);const stars=results[j.id]??(j.id==='induction'&&trained?3:0);return '<button type="button" data-shift="'+j.id+'"'+(!allowed?' disabled':'')+'><div class="bc-job-copy"><small>'+j.rank+(stars?' · '+'★'.repeat(stars):'')+(!allowed?' · LOCKED':'')+'</small><strong>'+j.title+'</strong><span>'+j.detail+(!allowed?' Finish the previous shift first.':'')+'</span></div></button>';}).join('')+'</div><p><button type="button" data-shifts="'+(this.mode==='site'?'chippy':'site')+'">'+(this.mode==='site'?'Chippy Crew →':'← Site Access Crew')+'</button></p>'+(this.mode==='site'&&siteShiftAvailable('delivery',results,trained)?'<p><button type="button" data-shifts="physical-delivery">3D Delivery Round (pilot)</button></p>':'')+'<p data-sa-loadstatus aria-live="polite"></p></div>';
 }
 private back(){this.active?.destroy();this.active=null;this.menu.hidden=false;this.renderMenu();this.menu.querySelector<HTMLElement>('button[data-shift]:not([disabled])')?.focus({preventScroll:true});}
 async start(id:SiteShiftId,throwOnError=false,physical=false){
  if(this.active||this.opening||this.destroyed||!siteShiftAvailable(id,readSiteShifts(),readTraining().includes('Site access')))return;
  this.opening=true;const token=++this.request;const status=this.menu.querySelector<HTMLElement>('[data-sa-loadstatus]');if(status)status.textContent='Loading shift…';
  try{
   let shift:ActiveShift;
   if(id==='induction'){
    const loader=new GLTFLoader(),templates=new Map<string,T.Group>();
    await Promise.all(SITE_PARTS.map(async p=>{const asset=await loader.loadAsync(KIT_MODEL_URLS[p.id]);templates.set(p.id,asset.scene);}));
    if(this.destroyed||token!==this.request)return;
    shift=new IntroSiteAccess(this.root,this.audio,this.exit,templates,()=>this.back());
   }else if(id==='delivery'&&physical)shift=await openPhysicalAccessRound(this.root,this.audio,this.exit,()=>this.back());
   else if(id==='delivery'||id==='clearance')shift=await openAccessRound(this.root,this.audio,this.exit,()=>this.back(),id);
   else shift=new ChippyCrew(this.root,this.audio,this.exit,()=>this.back(),id);
   if(this.destroyed||token!==this.request){shift.destroy();return;}
   this.active=shift;this.menu.hidden=true;shift.root.tabIndex=-1;shift.root.focus({preventScroll:true});
  }catch(error){if(!this.destroyed&&status)status.textContent='Could not load this shift. Try again.';if(throwOnError)throw error;console.error(error);}
  finally{if(token===this.request)this.opening=false;}
 }
 update(dt:number){this.active?.update(dt);}
 destroy(){this.destroyed=true;this.request++;this.abort.abort();this.active?.destroy();this.active=null;this.root.remove();}
}
export async function openSiteAccess(host:HTMLElement,audio:AudioEngine,exit:()=>void,mode:'site'|'chippy'='site'){
 const workshop=new SiteAccess(host,audio,exit,mode);
 if(mode==='site'&&!readSiteShifts().induction&&!readTraining().includes('Site access'))/* The menu is up already, so nothing here waits for the models: every button on it has to work. */void workshop.start('induction');
 return workshop;
}

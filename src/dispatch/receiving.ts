import {siteLit} from '../render/day-look/site-lit';
import * as T from 'three';
import {keepPicture} from '../render/keep-picture';
import {disposeSceneResources} from '../render/dispose-scene';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {type DeliveryReceipt,deliveryBatches,deliveredStock,writeDelivery} from '../game/dispatch-receiving';
import {dispatchJob} from '../game/levels/dispatch-jobs';
import {equipmentDef} from '../game/equipment';
import {requireComponent} from '../truss/components';
import {KIT_MODEL_URLS,KIT_COMPONENT_MODELS,KIT_COMPONENT_THUMBNAILS} from '../truss/kit-bench';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {instantiateEquipment} from '../render/equipment-models';
import {type AudioEngine} from '../game/audio';
import {JobSound} from '../game/job-sound';
import '../barrier/barrier-shift.css';
import '../rig-prep/rig-prep.css';
const urls=KIT_MODEL_URLS as Record<string,string>;const direct=(id:string)=>urls[id]??FESTIVAL_MODEL_URLS[id];
const box=(g:T.Object3D,d:number[],p:number[],color:number)=>{const m=new T.Mesh(new T.BoxGeometry(d[0],d[1],d[2]),new T.MeshStandardMaterial({color,roughness:.65}));m.position.set(p[0],p[1],p[2]);g.add(m);return m;};
function fit(model:T.Group,max:number){const b=new T.Box3().setFromObject(model),size=b.getSize(new T.Vector3()),centre=b.getCenter(new T.Vector3());model.position.sub(new T.Vector3(centre.x,b.min.y,centre.z));const g=new T.Group();g.add(model);g.scale.setScalar(max/Math.max(.001,size.x,size.y,size.z));return g;}
export class DeliveryReceiving{
 readonly root:HTMLElement;private view:HTMLElement;private actions:HTMLElement;private scene=new T.Scene();private renderer:T.WebGLRenderer;private camera=new T.OrthographicCamera(-1,1,1,-1,.01,70);
 private abort=new AbortController();private resizeObserver:ResizeObserver;private display=new T.Group();private incoming=new T.Group();private batches;private level;private busy=false;private moving:T.Group[]=[];private elapsed=0;private token=0;private checked:number;private loader=new GLTFLoader();private loaded=new Map<string,T.Group>();private done=false;
 private readonly sound:JobSound;
 constructor(host:HTMLElement,private receipt:DeliveryReceipt,private audio:AudioEngine,private exit:()=>void,private studio:(stock:Record<string,number>,name:string)=>void){
  this.sound=new JobSound(audio);
  this.level=dispatchJob(receipt.jobId)!;this.batches=deliveryBatches(this.level);this.checked=receipt.checked;
  this.root=document.createElement('section');this.root.className='bc-shift rp-shift delivery-shift';
  this.root.innerHTML='<header class="bc-head"><div><small>LOAD OUT / VENUE RECEIVING</small><h2></h2></div><button data-dr="exit" aria-label="Back to Home">Back</button></header><div class="bc-view rp-view"><div class="rp-plan"><small>CHECK DELIVERED STOCK</small><strong data-dr-plan></strong><div style="margin-top:5px;color:#aac9e8;font-size:.76rem">CARRIER &nbsp; → &nbsp; EXPECTED KIT PREVIEW</div></div></div><footer class="bc-footer"><div class="bc-brief"><small data-testid="delivery-count"></small><p data-testid="delivery-message" aria-live="polite"></p></div><div class="rp-actions"></div></footer>';
  this.root.querySelector('h2')!.textContent=this.level.title;host.append(this.root);this.view=this.root.querySelector('.bc-view')!;this.actions=this.root.querySelector('.rp-actions')!;
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'hall',{plain:true,throws:true});keepPicture(this.renderer);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.view.prepend(this.renderer.domElement);this.scene.background=new T.Color('#34495b');this.scene.add(new T.HemisphereLight(0xeaf3ff,0x738a98,2.6));const l=new T.DirectionalLight(0xffedce,3);l.position.set(-4,6,5);this.scene.add(l);const r=new T.DirectionalLight(0xc5dfff,1.5);r.position.set(5,4,-4);this.scene.add(r);
  box(this.scene,[10,.08,8],[0,-.04,0],0x45596a);for(const x of [-1.45,1.45]){box(this.scene,[2.5,.08,2.4],[x,.49,0],0x233a4c);for(const side of [-1,1])box(this.scene,[2.4,.022,.036],[x,.543,side*1.11],x<0?0x9fbad2:0xe6c34e);for(const z of [-.98,.98])for(const dx of [-1.05,1.05])box(this.scene,[.10,.48,.10],[x+dx,.24,z],0x768a9b);}
  this.scene.add(this.display,this.incoming);
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-dr]');if(!b||b.disabled)return;const a=b.dataset.dr;
   if(a==='exit'){this.exit();return;}if(a==='studio'&&this.checked===this.batches.length){this.studio(deliveredStock(this.level,this.checked),this.level.title);return;}if(this.busy)return;if(a==='receive')this.receive();}, {signal:this.abort.signal});
  this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(this.view);void this.next();this.resize();
 }
 private async model(id:string,carrier:boolean){const key=carrier?'carrier:'+id:id;const cached=this.loaded.get(key);if(cached)return cached.clone(true);const url=carrier?(direct(id+'-open')??direct(id)):direct(KIT_COMPONENT_MODELS[id]??id);
  if(url){const gltf=await this.loader.loadAsync(url);if(this.abort.signal.aborted){disposeSceneResources(gltf.scene);throw new DOMException('Delivery closed','AbortError');}this.loaded.set(key,gltf.scene);return gltf.scene.clone(true);}
  if(carrier){return instantiateEquipment(id,true);}
  throw Error('Missing delivered art '+id);
 }
 private async next(){const token=++this.token;
  if(this.checked===this.batches.length){this.done=true;this.busy=false;this.refresh();return;}
  this.display.clear();this.incoming.clear();this.moving=[];this.busy=true;this.refresh();
  const batch=this.batches[this.checked];try{const model=fit(await this.model(batch.carrierId,true),2.1);if(token!==this.token)return;model.position.set(-1.45,.53,0);this.display.add(model);
   if(batch.componentId){const original=await this.model(batch.componentId,false);if(token!==this.token)return;const cols=Math.ceil(Math.sqrt(batch.count)),rows=Math.ceil(batch.count/cols),size=Math.min(1.35,2.1/Math.max(cols,rows));
    for(let n=0;n<batch.count;n++){const fitted=fit(original.clone(true),size*.88);fitted.position.set(1.45+(n%cols-(cols-1)/2)*size,.53,(Math.floor(n/cols)-(rows-1)/2)*size);fitted.visible=true;this.incoming.add(fitted);this.moving.push(fitted);}
   }
   this.busy=false;this.refresh();
  }catch(err){if(token!==this.token)return;console.error(err);if(token===this.token){this.busy=false;this.root.querySelector('[data-testid=delivery-message]')!.textContent='Artwork unavailable. Back to Home and resume this delivery to retry.';this.actions.replaceChildren();}}
 }
 private receive(){if(this.checked>=this.batches.length)return;this.busy=true;this.receiving=true;this.elapsed=0;this.audio.play('pickup');this.refresh();for(const m of this.moving){m.visible=true;m.userData.target=m.position.clone();m.position.x=-.9;m.position.y=.85;}}
 private refresh(){const batch=this.batches[this.checked],stock=deliveredStock(this.level,this.checked),total=Object.values(stock).reduce((a,b)=>a+b,0);
  this.root.dataset.checked=String(this.checked);this.root.dataset.total=String(this.batches.length);this.root.dataset.ready=String(this.done);this.root.dataset.stock=JSON.stringify(stock);
  this.root.querySelector('[data-dr-plan]')!.textContent=batch?equipmentDef(batch.carrierId).name:'DELIVERY CHECKED';
  this.root.querySelector('[data-testid=delivery-count]')!.textContent=this.checked+'/'+this.batches.length+' CHECKS · '+total+' BLUEPRINT PIECES RECEIVED';
  this.root.querySelector('[data-testid=delivery-message]')!.textContent=this.done?'Exact delivered stock is ready for Blueprint Studio.':this.busy?'Checking the delivered equipment…':batch.componentId?'Preview: '+batch.count+' × '+requireComponent(batch.componentId).name+'. Confirm to receive this stock.':'Check carrier as delivered. No linked Blueprint stock will be invented.';
  this.actions.replaceChildren();const button=(a:string,label:string,thumb?:string)=>{const b=document.createElement('button');b.type='button';b.dataset.dr=a;if(thumb){const img=document.createElement('img');img.src=thumb;img.alt='';b.append(img);}b.append(document.createTextNode(label));this.actions.append(b);};
  if(this.done&&total>0)button('studio','Build with delivered kit');else if(!this.busy&&!this.done)button('receive',batch.componentId?'Receive '+batch.count+' × '+requireComponent(batch.componentId).short:'Check carrier',batch.componentId?KIT_COMPONENT_THUMBNAILS[batch.componentId]:undefined);
 }
 private resize(){const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;const a=w/h,hh=Math.max(1.8,3.2/a);this.camera.position.set(3.1,5.6,7.5);this.camera.lookAt(0,.8,0);Object.assign(this.camera,{left:-hh*a,right:hh*a,top:hh,bottom:-hh});this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.setSize(w,h,false);}
 update(dt:number){
  this.sound.loop('roll','kit.castors_smooth',this.receiving,{volume:.5});
  if(this.receiving){this.elapsed+=dt;const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?.09:.75,t=Math.min(1,this.elapsed/duration);for(const m of this.moving){const target=m.userData.target as T.Vector3;m.position.lerpVectors(new T.Vector3(-.9,.85,target.z),target,t*t*(3-2*t));}
   if(t>=1){this.receiving=false;this.checked++;this.receipt={...this.receipt,checked:this.checked};writeDelivery(this.receipt);this.sound.land('flight_case',.65);this.root.dataset.checked=String(this.checked);window.setTimeout(()=>{if(!this.abort.signal.aborted)void this.next();},matchMedia('(prefers-reduced-motion: reduce)').matches?0:280);}
  }
  this.renderer.render(this.scene,this.camera);
 }
 private receiving=false;
 destroy(){this.sound.dispose();this.abort.abort();this.token++;this.resizeObserver.disconnect();this.display.clear();this.incoming.clear();this.moving=[];disposeSceneResources([this.scene,...this.loaded.values()]);this.loaded.clear();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();}
}

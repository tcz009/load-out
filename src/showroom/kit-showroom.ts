import {entranceMotion,CLOSED_ENTRANCE,type EntrancePose,type EntrancePivot} from '../festival/entrance-motion';
import { DISPATCH_JOBS } from '../game/levels/dispatch-jobs';
import * as THREE from 'three';
import {keepPicture} from '../render/keep-picture';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createKitCatalog, kitSearch, type KitRecord, type KitKind } from './kit-catalog';
import { fitRigArt } from '../truss/kit-models';
import { buildBlueprintInspectionModel } from '../truss/scene';
import { instantiateEquipment } from '../render/equipment-models';
import './kit-showroom.css';

const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const kindNames={all:'All kit',cargo:'Truck kit',blueprint:'Blueprint',reference:'References'};
const status=(i:KitRecord)=>i.kind==='reference'?'Reference only':i.kind==='cargo'&&DISPATCH_JOBS.some(j=>j.manifest.some(m=>m.typeId===i.id))?'Touring delivery':i.cargoContents?.length?'Packed forklift load':i.kind==='blueprint'&&(/^(?:entry-|blms-|mojo-(?:high-fence|sight-screen|security-walkway|serving-)|pit-)/.test(i.id)&&!/^pit-(?:folded|dolly-)/.test(i.id))?'Blueprint / event kit':i.catalogOnly?'Catalogue only':i.kind==='cargo'?'Game cargo':'Game Blueprint';
export class KitShowroom {
  readonly root=document.createElement('section');
  private items=createKitCatalog();
  private kind:KitKind|'all'='all';
  private selected:KitRecord|null=null;
  private approved=false;
  private renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
  private scene=new THREE.Scene();
  private camera=new THREE.PerspectiveCamera(34,1,.01,300);
  private controls:OrbitControls;
  private model:THREE.Group|null=null;
  private gateMotion?:ReturnType<typeof entranceMotion>;private gatePose:EntrancePose={...CLOSED_ENTRANCE};
  private token=0;
  private disposed=false;
  private rotation=false;
  private radius=1;
  private resize:ResizeObserver;
  private environment:THREE.WebGLRenderTarget;
  private stage:HTMLElement;
  private list:HTMLElement;
  private family:HTMLSelectElement;
  private query:HTMLInputElement;
  constructor(host:HTMLElement,private options:{onExit:()=>void}){
    keepPicture(this.renderer);
    this.root.className='ks-root';
    this.root.innerHTML=`<header class="ks-head"><div><small>COCKNEY ENTERTAINMENT · LOAD OUT</small><h1>Kit Showroom</h1><p>Every piece. Every angle.</p></div><button type="button" data-ks="exit">← Back</button></header>
      <div class="ks-tabs" aria-label="Kit categories">${Object.entries(kindNames).map(([k,v])=>`<button type="button" data-kind="${k}" aria-pressed="${k==='all'}">${v} <b>${this.items.filter(i=>k==='all'||k===i.kind).length}</b></button>`).join('')}</div>
      <div class="ks-layout"><aside class="ks-catalog"><div class="ks-filters"><label>Find kit<input type="search" placeholder="Search equipment…" aria-label="Search kit"></label><label>Category<select aria-label="Filter category"></select></label></div><p class="ks-count" aria-live="polite"></p><div class="ks-list"></div></aside>
      <div class="ks-inspect"><div class="ks-detail"></div><div class="ks-stage" data-kit-state="loading"><div class="ks-state" role="status">Loading model…</div><div class="ks-hint">Drag to orbit · pinch or scroll to zoom</div></div>
      <div class="ks-views"><button type="button" data-ks="reset">3/4 view</button><button type="button" data-ks="front">Front</button><button type="button" data-ks="side">Side</button><button type="button" data-ks="top">Top</button><button type="button" data-ks="spin" aria-pressed="false">↻ Spin</button></div><div class="ks-gate" hidden></div><div class="ks-notes"></div></div></div>`;
    this.stage=this.root.querySelector('.ks-stage')!;
    this.list=this.root.querySelector('.ks-list')!;
    this.family=this.root.querySelector('select')!;
    this.query=this.root.querySelector('input')!;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.0;
    this.scene.background=new THREE.Color(0x172742);
    const pmrem=new THREE.PMREMGenerator(this.renderer);
    const room=new RoomEnvironment();this.environment=pmrem.fromScene(room,.04);room.dispose();pmrem.dispose();
    this.scene.environment=this.environment.texture;
    this.scene.add(new THREE.HemisphereLight(0xf0f7ff,0x1b2637,1.5));
    for(const [x,y,z,intensity] of [[5,7,4,2.3],[-5,4,1,1.1],[2,5,-6,1.5]]){const l=new THREE.DirectionalLight(0xffffff,intensity);l.position.set(x,y,z);this.scene.add(l);}
    this.stage.prepend(this.renderer.domElement);
    this.renderer.domElement.setAttribute('aria-label','Interactive 3D equipment preview');
    this.controls=new OrbitControls(this.camera,this.renderer.domElement);
    this.controls.enablePan=true;this.controls.enableDamping=false;this.controls.addEventListener('change',this.render);
    host.append(this.root);
    this.resize=new ResizeObserver(()=>this.fitCanvas());this.resize.observe(this.stage);
    this.root.addEventListener('click',this.click);
    this.root.addEventListener('keydown',this.keydown);
    this.query.addEventListener('input',()=>this.renderList());
    this.family.addEventListener('change',()=>this.renderList());
    this.renderFamilies();this.renderList();void this.select(this.items[0]);this.fitCanvas();
  }
  private render=()=>{if(!this.disposed)this.renderer.render(this.scene,this.camera);};
  private fitCanvas(){const w=Math.max(1,this.stage.clientWidth),h=Math.max(1,this.stage.clientHeight);this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.render();}
  private renderFamilies(){const fam=[...new Set(this.items.filter(i=>this.kind==='all'||i.kind===this.kind).map(i=>i.family))].sort();this.family.innerHTML='<option value="all">All categories</option>'+fam.map(f=>`<option value="${esc(f)}">${esc(f)}</option>`).join('');}
  private renderList(){
    const shown=kitSearch(this.items,this.kind,this.query.value,this.family.value);
    this.root.querySelector('.ks-count')!.textContent=shown.length+(shown.length===1?' piece found':' pieces found');
    this.list.innerHTML=shown.map(i=>`<button type="button" class="ks-card" data-key="${esc(i.key)}" aria-pressed="${i.key===this.selected?.key}">${i.thumbnail?`<img loading="lazy" src="${esc(i.thumbnail)}" alt="">`:''}<strong>${esc(i.name)}</strong><small>${status(i)}</small></button>`).join('')||'<p class="ks-empty">No matching equipment.</p>';
  }
  private click=(e:MouseEvent)=>{
    const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button');if(!b||!this.root.contains(b))return;
    if(b.dataset.kind){this.kind=b.dataset.kind as KitKind|'all';this.root.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach(t=>t.setAttribute('aria-pressed',String(t===b)));this.renderFamilies();this.renderList();return;}
    if(b.dataset.key){const item=this.items.find(i=>i.key===b.dataset.key);if(item)void this.select(item);return;}
    switch(b.dataset.ks){case 'exit':this.options.onExit();break;case 'compare':if(this.selected){this.approved=!this.approved;void this.load();}break;
      case 'gate-front':case 'gate-rear':case 'gate-rotor':this.moveGate(b.dataset.ks.slice(5) as EntrancePivot);break;
      case 'spin':this.rotation=!this.rotation;b.setAttribute('aria-pressed',String(this.rotation));break;
      case 'reset':case 'front':case 'side':case 'top':this.view(b.dataset.ks);break;}
  };
  private keydown=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.stopPropagation();this.options.onExit();return;}if(e.key==='Tab'){const nodes=[...this.root.querySelectorAll<HTMLElement>('button,input,select')].filter(el=>el.offsetParent!==null);const first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}};
  private async select(i:KitRecord){this.selected=i;this.approved=false;this.list.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.key===i.key)));await this.load();}
  private detail(){
    const i=this.selected!;
    this.root.querySelector('.ks-detail')!.innerHTML=`<small>${esc(i.family)}${i.family.toLowerCase().includes(status(i).toLowerCase())?'':' · '+status(i)}</small><h2>${esc(i.name)}</h2><p>${this.approved?(i.approvedUrl?.endsWith('-open.glb')?'Open case · actual linked contents':'Supplied comparison model (not used in gameplay)'):i.source==='reference'?'Assembly reference — not extra stock':i.source==='glb'?'Actual registered 3D asset':'Actual game-generated 3D model'}</p>`;
    const stock=[...(i.contents??[]).map(c=>`<li>${c.count} × ${esc(this.items.find(a=>a.kind==='blueprint'&&a.id===c.componentId)?.name??c.componentId)}</li>`),...(i.cargoContents??[]).map(c=>`<li>${c.count} × ${esc(this.items.find(a=>a.kind==='cargo'&&a.id===c.equipmentId)?.name??c.equipmentId)}</li>`)].join('');
    this.root.querySelector('.ks-notes')!.innerHTML=`<p>${esc(i.description)}</p>${stock?`<h3>Linked contents</h3><ul>${stock}</ul>`:''}<small>Asset ID: ${esc(i.id)}</small>${i.approvedUrl?`<button type="button" data-ks="compare">${i.approvedUrl?.endsWith('-open.glb')?(this.approved?'Close case':'Open case'):this.approved?'Return to game model':'Compare supplied 3D artwork'}</button>`:''}`;
  }
  private release(model:THREE.Group){model.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of (Array.isArray(o.material)?o.material:[o.material])){if(!model.userData.sharedTextures)for(const v of Object.values(m))if(v instanceof THREE.Texture)v.dispose();m.dispose();}}});}
  private moveGate(kind:EntrancePivot){if(!this.gateMotion?.kinds.includes(kind))return;this.gatePose[kind]=kind==='rotor'?this.gatePose.rotor+Math.PI/2:this.gatePose[kind]?0:kind==='front'?1.40:-1.40;this.gateMotion.set(this.gatePose);this.renderGateControls();this.render();}
  private renderGateControls(){const panel=this.root.querySelector<HTMLElement>('.ks-gate')!;const motion=this.gateMotion;panel.hidden=!motion?.active;if(!motion?.active){panel.replaceChildren();return;}const angles=motion.angles();panel.dataset.front=String(angles.front??0);panel.dataset.rear=String(angles.rear??0);panel.dataset.rotor=String(angles.rotor??0);panel.innerHTML='<p>Game articulation · inspect the moving parts</p>'+motion.kinds.map(kind=>'<button type="button" data-ks="gate-'+kind+'"'+(kind==='rotor'?'':' aria-pressed="'+Boolean(this.gatePose[kind])+'"')+'>'+(kind==='rotor'?'Turn cross':(this.gatePose[kind]?'Close ':'Open ')+(kind==='front'?'front leaf':'rear leaf'))+'</button>').join('');}
  private async load(){
    const i=this.selected!;const generation=++this.token;
    this.gateMotion=undefined;this.gatePose={...CLOSED_ENTRANCE};this.renderGateControls();this.detail();this.stage.dataset.kitState='loading';this.stage.querySelector('.ks-state')!.textContent='Loading model…';
    if(this.model){this.scene.remove(this.model);this.release(this.model);this.model=null;this.render();}
    try{
      let model:THREE.Group;
      const url=this.approved?i.approvedUrl:i.modelUrl;
      if(url){model=(await new GLTFLoader().loadAsync(url)).scene; if(!this.approved)fitRigArt(i.id,model);}
      else if(i.kind==='blueprint'){model=buildBlueprintInspectionModel(i.id);}
      else{
        model=instantiateEquipment(i.id,true);model.userData.sharedTextures=true;
        model.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry=o.geometry.clone();o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();}});
      }
      if(this.disposed||generation!==this.token){this.release(model);return;}
      const bounds=new THREE.Box3().setFromObject(model);
      if(bounds.isEmpty()){this.release(model);throw Error('Empty 3D model');}
      const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
      const group=new THREE.Group();group.userData.sharedTextures=model.userData.sharedTextures;group.add(model);
      model.position.sub(center);this.radius=Math.max(size.length()/2,.05);
      this.model=group;this.scene.add(group);this.gateMotion=entranceMotion(model);this.renderGateControls();this.view('reset');
      this.stage.dataset.kitState='ready';this.stage.querySelector('.ks-state')!.textContent='';
      this.render();
    }catch(e){if(!this.disposed&&generation===this.token){this.stage.dataset.kitState='error';this.stage.querySelector('.ks-state')!.textContent='Model could not be opened';console.error('Kit model',i.id,e);}}
  }
  private view(mode:string){const dir=mode==='front'?new THREE.Vector3(0,.05,1):mode==='side'?new THREE.Vector3(1,.05,0):mode==='top'?new THREE.Vector3(0,1,.001):new THREE.Vector3(1,.7,1.3);const r=this.radius;const aspect=Math.min(1,this.camera.aspect);this.camera.position.copy(dir.normalize().multiplyScalar(r/Math.sin(THREE.MathUtils.degToRad(17))*1.05/aspect));this.controls.target.set(0,0,0);this.camera.near=Math.max(.001,r/500);this.camera.far=r*100+10;this.camera.updateProjectionMatrix();this.controls.minDistance=r*.35;this.controls.maxDistance=r*20;this.controls.update();this.render();}
  update(dt:number){if(this.rotation&&this.model){this.model.rotation.y+=dt*.55;this.render();}}
  destroy(){this.disposed=true;this.token++;this.resize.disconnect();this.controls.dispose();if(this.model)this.release(this.model);this.environment.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();}
}

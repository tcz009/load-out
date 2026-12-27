import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import type {AudioEngine} from '../game/audio';
import {JobSound} from '../game/job-sound';
import {KIT_MODEL_URLS} from '../truss/kit-bench';
import {markCrew} from '../venues/creative-career';
import {CrewView,cube,sign} from './crew-view';
import {CELL_COUNT,ROW_COUNT,DEPOT,SITE_LOAD,blockedCell,workItems,startAccess,driveAccess,loadAccess,unloadAccess,accessStars,recordSiteShift,type AccessJob,type AccessState,type Cargo,type Cell} from './site-progression';
const cellPosition=(cell:Cell)=>new T.Vector3((cell.x-(CELL_COUNT-1)/2)*1.65,.035,(cell.z-(ROW_COUNT-1)/2)*1.65);
const DIRS=[{id:'up',label:'↑ North',dx:0,dz:-1},{id:'left',label:'← West',dx:-1,dz:0},{id:'right',label:'East →',dx:1,dz:0},{id:'down',label:'↓ South',dx:0,dz:1}];
const key=(c:Cell)=>c.x+':'+c.z;
export class AccessRound{
 readonly root:HTMLElement;private view:CrewView;private state:AccessState;private cart:T.Group;private grid=new Map<string,T.Mesh>();private blocks=new Map<string,T.Group>();private items=new Map<Cargo,T.Group>();private load:T.Group;private target=new T.Group();
 private motion?:{from:T.Vector3,to:T.Vector3,t:number};private reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 private readonly sound:JobSound;
 constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,private back:()=>void,private job:AccessJob,cart:T.Group){
  this.sound=new JobSound(audio);
  this.state=startAccess(job);this.view=new CrewView(host,{department:'SITE ACCESS CREW',title:job==='delivery'?'The Delivery Round':'Last Route Check',exit,back,width:9.4,height:12.5,className:'access-round',mapView:true});this.root=this.view.root;this.view.scene.background=new T.Color(0x70865b);
  const scene=this.view.scene;cube(scene,[32,.08,32],[0,-.08,0],0x75885f);cube(scene,[9,.06,12.4],[0,-.015,0],0x4f5b61);
  for(let z=0;z<ROW_COUNT;z++)for(let x=0;x<CELL_COUNT;x++){
   const p=cellPosition({x,z});const tile=cube(scene,[1.56,.035,1.56],[p.x,.012,p.z],0x68747c);this.grid.set(key({x,z}),tile);
   if(blockedCell(this.state,{x,z})&&!workItems(job).some(i=>key(SITE_LOAD[i].bay)===key({x,z}))){
    const g=new T.Group();g.position.copy(p);for(const dx of [-.42,.42]){cube(g,[.18,.8,.18],[dx,.4,0],0xf3a33c);cube(g,[.40,.08,.4],[dx,.04,0],0x252f35);}
    cube(g,[1.2,.18,.10],[0,.58,0],0xe57639);cube(g,[1.1,.08,.12],[0,.56,0],0xf1e2be);scene.add(g);this.blocks.set(key({x,z}),g);
   }
  }
  const depot=cellPosition(DEPOT);sign(scene,'DEPOT','#163957','#f2dc7e',1.48,.53,[depot.x,.055,depot.z+.47],true);
  for(const item of workItems(job)){
   const p=cellPosition(SITE_LOAD[item].bay);const g=new T.Group();g.position.copy(p);
   if(job==='clearance'){cube(g,[1.05,.18,.82],[0,.09,0],0x6c5133);cube(g,[.90,.6,.72],[0,.46,0],item==='stillage'?0x4f5964:0xddd7c2);for(const x of [-.44,.44])cube(g,[.045,.74,.75],[x,.42,0],0xa1b2b8,.45);}
   else {cube(g,[1.42,.04,1.42],[0,.015,0],0x32666e);}
   sign(g,item==='signs'?'SIGNS':item==='clamps'?'CLAMPS':item==='stillage'?'STILLAGE':'RAMP','#122846','#ffffff',1.5,.50,[0,.055,.51],true);scene.add(g);this.items.set(item,g);
  }
  this.cart=cart;const b=new T.Box3().setFromObject(cart),s=b.getSize(new T.Vector3());cart.scale.setScalar(1.26/Math.max(s.x,s.z));cart.position.copy(cellPosition(DEPOT));scene.add(cart);
  this.load=new T.Group();cube(this.load,[.52,.32,.43],[0,.16,0],0xd7a444);cube(this.load,[.04,.33,.44],[-.16,.16,0],0x252c35);cube(this.load,[.04,.33,.44],[.16,.16,0],0x252c35);scene.add(this.load);
  const ring=new T.Mesh(new T.RingGeometry(.64,.73,40),new T.MeshBasicMaterial({color:0xfcd465,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;this.target.add(ring);scene.add(this.target);
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-action-crew]');if(!b||this.motion)return;const action=b.dataset.actionCrew!;
   if(action==='drive'){const d=DIRS.find(d=>d.id===b.dataset.id);if(d)this.drive(d.dx,d.dz);}
   else if(action==='load')this.change(loadAccess(this.state,b.dataset.id as Cargo));
   else if(action==='unload')this.change(unloadAccess(this.state));
   else if(action==='restart'){this.state=startAccess(job);this.cart.position.copy(cellPosition(DEPOT));this.refresh();}
  },{signal:this.view.abort.signal});
  this.view.renderer.domElement.addEventListener('pointerup',e=>{if(this.motion||this.state.complete||!e.isPrimary)return;const rect=this.view.renderer.domElement.getBoundingClientRect();const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),this.view.camera);const hit=ray.intersectObjects([...this.grid.values()],false)[0];if(!hit)return;const cell=[...this.grid.entries()].find(([,m])=>m===hit.object)?.[0].split(':').map(Number);if(!cell)return;const dx=cell[0]-this.state.cell.x,dz=cell[1]-this.state.cell.z;if(Math.abs(dx)+Math.abs(dz)===1)this.drive(dx,dz);},{signal:this.view.abort.signal});
  this.root.addEventListener('keydown',e=>{const d=DIRS.find(d=>({up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight'}[d.id])===e.key);if(d&&!this.motion){e.preventDefault();this.drive(d.dx,d.dz);}},{signal:this.view.abort.signal});
  this.refresh();
 }
 private drive(dx:number,dz:number){const next=driveAccess(this.state,dx,dz);if(next.moves>this.state.moves){this.cart.rotation.y=Math.atan2(dx,dz);this.motion={from:this.cart.position.clone(),to:cellPosition(next.cell),t:0};}this.change(next);}
 private change(next:AccessState){if(next.mistakes>this.state.mistakes)this.audio.play('invalid');else if(next.complete&&!this.state.complete){this.audio.play('complete');recordSiteShift(this.job,accessStars(next));markCrew('Site access');}else this.audio.play('click');this.state=next;this.refresh();}
 private refresh(){const s=this.state;this.root.dataset.job=s.job;this.root.dataset.phase=s.complete?'ready':'drive';this.root.dataset.moves=String(s.moves);this.root.dataset.cargo=s.cargo||'';this.root.dataset.returned=String(s.returned.length);this.root.dataset.errors=String(s.mistakes);this.root.dataset.cell=key(s.cell);
  this.view.label('rank',this.job==='delivery'?'SHIFT 02 · DELIVERY ROUND':'SHIFT 03 · ROUTE RECOVERY');
  const cargo=s.cargo?SITE_LOAD[s.cargo].label:'EMPTY CART';this.view.label('plan',s.complete?'SHIFT COMPLETE · '+accessStars(s)+'/3 ★':cargo+' · '+(s.job==='delivery'?'Match the delivery bays':'Recover kit beside obstacles'));
  this.view.label('count',s.returned.length+'/2 KIT CHECKED IN · '+s.moves+' MOVES · '+s.mistakes+' MISTAKES');this.view.label('message',s.message);
  for(let z=0;z<ROW_COUNT;z++)for(let x=0;x<CELL_COUNT;x++){const c={x,z},tile=this.grid.get(key(c))!;(tile.material as T.MeshStandardMaterial).color.set(blockedCell(s,c)?0xa45c42:key(c)===key(DEPOT)?0x3d6e62:0x68747c);}
  for(const [item,g] of this.items){g.visible=this.job==='delivery'||(!s.returned.includes(item)&&s.cargo!==item);}
  this.load.visible=!!s.cargo;this.target.visible=!!s.cargo&&!s.complete;
  if(s.cargo){const p=cellPosition(this.job==='delivery'?SITE_LOAD[s.cargo].bay:DEPOT);this.target.position.set(p.x,.07,p.z);}
  this.view.actions.replaceChildren();this.view.resize();if(this.motion)return;
  if(s.complete){this.view.button('restart','Play again');return;}
  for(const d of DIRS)this.view.button('drive',d.label,d.id);
  if(!s.cargo)for(const item of workItems(s.job).filter(i=>!s.returned.includes(i)))this.view.button('load',(s.job==='delivery'?'Load ':'Recover ')+SITE_LOAD[item].label,item);
  else this.view.button('unload',this.job==='delivery'?'Deliver cargo':'Return to depot');
 }
 update(dt:number){this.sound.loop('cart','machine.diesel_idle',!this.state.complete,{volume:this.motion?.34:.12,rate:this.motion?1.1:.95,fadeIn:.2});if(this.motion){const m=this.motion;m.t+=dt;const n=Math.min(1,m.t/(this.reduced?.07:.25));this.cart.position.lerpVectors(m.from,m.to,n*n*(3-2*n));if(n===1){this.motion=undefined;this.refresh();}}
  this.load.position.copy(this.cart.position).add(new T.Vector3(0,.25,-.30).applyAxisAngle(new T.Vector3(0,1,0),this.cart.rotation.y));this.load.rotation.y=this.cart.rotation.y;this.view.render();
 }
 destroy(){this.sound.dispose();this.view.destroy();}
}
export async function openAccessRound(host:HTMLElement,audio:AudioEngine,exit:()=>void,back:()=>void,job:AccessJob){const asset=await new GLTFLoader().loadAsync(KIT_MODEL_URLS['site-utility-cart']);return new AccessRound(host,audio,exit,back,job,asset.scene);}

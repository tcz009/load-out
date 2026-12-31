import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {kitModel,loadKitModels} from './kit-models';
import {KIT_COMPONENT_THUMBNAILS,type KitModelId} from './kit-bench';
import {human,pose} from '../barrier/barrier-shift';
import {ProperCrew} from '../render/proper-crew';
import {RAISED_STAGE_BATCHES,RAISED_STAGE_STOCK,RAISED_STAGE_SAVE,newRaisedStage,readRaisedStage,raisedStageStep,CREW_GROUND,CREW_WAY,CREW_PACE,CREW_TURN,alongWay,type StagePiece} from './raised-stage-plan';
import './raised-stage-job.css';
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const escapeText=(s:string)=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]!));
/** One existing WebGL renderer, native kit templates, no destructive disposal of shared geometry. */
export class RaisedStageJob{
 readonly el=document.createElement('section');
 private scene=new T.Scene();private cam=new T.PerspectiveCamera(43,1,.1,100);private controls:OrbitControls;
 private groups=RAISED_STAGE_BATCHES.map(()=>new T.Group());private flight=new T.Group();private chains:T.Mesh[]=[];
 private crew=[human('#e9a43c','#af7656',true),human('#b4c438','#d0aa89',true),human('#e38e29','#8e634c',true)];
 private readonly proper=new ProperCrew([['rigger',this.crew[0]],['maya',this.crew[1]],['lee',this.crew[2]]]);private owned=new Set<T.BufferGeometry>();private mats=new Set<T.Material>();private state;private busy=0;private issue='';private loaded=false;private dead=false;private dirty=true;private time=0;private aspect=0;/** How far the two who go up have walked; null before the job has been drawn. */private walked:number|null=null;
 private readonly ambient=new T.HemisphereLight(0xf2f5ff,0x827974,2);private readonly sun=new T.DirectionalLight(0xfff2db,2.4);private readonly glow=new T.DirectionalLight(0x7baeff,0);
 private readonly originalLabel:string|null;
 constructor(private root:HTMLElement,private renderer:T.WebGLRenderer,private close:()=>void,private storage:Pick<Storage,'getItem'|'setItem'>|null,private cue:()=>void){
  this.state=readRaisedStage(storage);this.el.className='tm-raised-stage';this.el.dataset.testid='raised-stage-job';this.el.setAttribute('role','dialog');this.el.setAttribute('aria-modal','true');this.el.setAttribute('aria-label','Raised stage job');
  this.el.innerHTML='<header><div><small>STAGE CREW / CONSTRUCTION SHIFT</small><h2>Raised stage build</h2></div><button data-rs="exit">Back to hub</button></header><div class="rs-view-controls"><button data-rs="front">Front</button><button data-rs="view-frame">Frame detail</button><button data-rs="view-rig">Rig detail</button><button data-rs="rear">Backstage</button></div><div class="rs-status" aria-live="polite"></div><footer><div class="rs-brief"></div><div class="rs-stock"></div><div class="rs-controls"><button data-rs="reset">Restart</button><small>Drag to orbit, pinch/wheel zoom</small></div></footer>';
  root.classList.add('tm-raised-open');root.append(this.el);this.originalLabel=renderer.domElement.getAttribute('aria-label');renderer.domElement.setAttribute('aria-label','Raised stage 3D construction view');
  this.controls=new OrbitControls(this.cam,renderer.domElement);this.controls.enableDamping=true;this.controls.minDistance=2.5;this.controls.maxDistance=35;this.controls.maxPolarAngle=Math.PI*.49;this.controls.addEventListener('change',()=>this.dirty=true);
  this.scene.background=new T.Color(0xb1c5d6);this.scene.fog=new T.Fog(0xb1c5d6,35,70);
  this.sun.position.set(-7,13,8);this.glow.position.set(2,7,5);this.scene.add(this.ambient,this.sun,this.glow);
  this.groups.forEach(g=>this.scene.add(g));this.groups[4].add(this.flight);
  // Aluminium rim is integrated into the deck batch as original visual trim,
  // not extra counted equipment. Keep the black platform surface distinct.
  for(const z of [-3,3]){const rim=this.box([8,.105,.035],[0,1.956,z],0xaab9c3);this.scene.remove(rim);this.groups[2].add(rim);}
  for(const x of [-4,4]){const rim=this.box([.035,.105,6],[x,1.956,0],0xaab9c3);this.scene.remove(rim);this.groups[2].add(rim);}
  const ground=this.box([60,.15,60],[0,-.105,0],0x858c77);ground.receiveShadow=true;
  this.box([18,.035,13],[0,-.01,0],0x575b58);
  for(let x=-8;x<=8;x+=2)this.box([.8,.012,.055],[x,.021,5.4],0xbfb89f);
  for(const [i,c] of this.crew.entries()){c.root.position.set(-5+i*.7,0,3.9);this.scene.add(c.root);c.root.traverse(o=>{if(o instanceof T.Mesh){this.owned.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])this.mats.add(m);}});}
  this.el.addEventListener('click',this.click);this.view('front');this.render();
  void loadKitModels([...new Set(RAISED_STAGE_BATCHES.flatMap(b=>b.stock.map(s=>s.id)))]).then(()=>{
   if(this.dead)return;
   for(const [i,b] of RAISED_STAGE_BATCHES.entries())for(const part of b.stock){const o=this.model(part);if(!o){this.issue='Native kit could not load. Reopen the shift to retry.';this.render();return;}(part.flown?this.flight:this.groups[i]).add(o);}
   for(const x of [-2.8,2.8]){const c=this.box([.025,1,.025],[x,3.75,2.7],0x3b3b37);this.scene.remove(c);this.groups[4].add(c);this.chains.push(c);}
   this.loaded=true;this.sync();this.render();
  });
 }
 private box(size:StagePiece['position'],pos:StagePiece['position'],color:number){const geo=new T.BoxGeometry(...size),mat=new T.MeshStandardMaterial({color,roughness:.7,metalness:.1});this.owned.add(geo);this.mats.add(mat);const m=new T.Mesh(geo,mat);m.position.set(...pos);this.scene.add(m);return m;}
 private model(part:StagePiece){const source=kitModel(part.id as KitModelId);if(!source)return null;const wrapper=new T.Group(),inner=new T.Group();const art=source.clone(true);inner.add(art);inner.rotation.set(...part.rotation??[0,0,0]);wrapper.add(inner);wrapper.updateMatrixWorld(true);const b=new T.Box3().setFromObject(wrapper),c=b.getCenter(new T.Vector3()),d=b.getSize(new T.Vector3());inner.position.sub(new T.Vector3(c.x,b.min.y,c.z));if(part.size)wrapper.scale.set(part.size[0]/Math.max(.001,d.x),part.size[1]/Math.max(.001,d.y),part.size[2]/Math.max(.001,d.z));wrapper.position.set(...part.position);wrapper.name=part.id;return wrapper;}
 private view(which:string){const aspect=Math.max(.4,this.renderer.domElement.clientWidth/Math.max(1,this.renderer.domElement.clientHeight)),factor=Math.max(1,.85/aspect);this.cam.aspect=aspect;this.aspect=aspect;
  // Beside the card on a phone held sideways: the stage stands in the middle of what is left.
  const w=this.renderer.domElement.clientWidth,h=this.renderer.domElement.clientHeight,card=matchMedia('(orientation:landscape) and (max-height:500px)').matches?this.el.querySelector<HTMLElement>('footer')!.offsetWidth+10:0;
  if(card)this.cam.setViewOffset(w,h,card/2,0,w,h);else this.cam.clearViewOffset();this.cam.updateProjectionMatrix();
  const [x,y,z,tx,ty,tz]=which==='frame'?[8,3,11,0,.95,0]:which==='rig'?[7,8,9,0,4.4,0]:which==='rear'?[-12,8,-13,0,2.5,0]:[10,8,18,0,2.9,0];
  this.controls.target.set(tx,ty,tz);this.cam.position.set(tx+(x-tx)*factor,ty+(y-ty)*factor,tz+(z-tz)*factor);this.controls.update();this.dirty=true;
 }
 private save(){try{this.storage?.setItem(RAISED_STAGE_SAVE,JSON.stringify(this.state));}catch{}}
 private click=(ev:Event)=>{const b=(ev.target as Element).closest<HTMLButtonElement>('[data-rs]');if(!b||b.disabled)return;const action=b.dataset.rs!;
  if(action==='exit'){this.close();return;}
  if(['front','view-frame','view-rig','rear'].includes(action)){this.view(action.replace('view-',''));return;}
  if(action==='reset'){this.state=newRaisedStage();this.issue='';this.busy=0;this.save();this.sync();this.render();return;}
  if(!this.loaded||this.busy)return;
  const res=raisedStageStep(this.state,action);this.state=res.state;this.issue=res.issue;this.save();
  if(!res.issue){this.busy=reduced()?0:1.15;this.cue();this.sync();}
  this.render();
 };
 private sync(){
  this.groups.forEach((g,i)=>g.visible=i<this.state.step);
  this.flight.position.y=this.state.step>=5?2.66:0;
  for(const chain of this.chains){const y=5.47,lower=2.65+this.flight.position.y;chain.scale.y=Math.max(.03,y-lower);chain.position.y=(y+lower)/2;}
  // Once the side access is there the two of them walk up it. Coming back to a finished stage, or with movement turned down, they are up there already.
  const phase=this.state.step,up=phase>=6,first=this.walked===null||reduced();if(!up)this.walked=0;else if(this.walked===null||!this.loaded||reduced())this.walked=Infinity;this.walked??=0;
  this.placeCrew(0,first);
  this.glow.intensity=this.state.completed?1.5:0;this.scene.background=new T.Color(this.state.completed?0x667c97:0xb1c5d6);this.dirty=true;
 }
 private placeCrew(dt:number,snap=reduced()){
  const busy=this.busy>0,up=this.state.step>=6;if(up&&this.walked!==null&&!(busy&&this.state.step===6))this.walked+=dt*CREW_PACE;
  for(const [i,p] of this.crew.entries()){
   const way=up&&this.walked?CREW_WAY[i]:null,s=way?alongWay(way,this.walked!):null,on=!!s&&!s.there,[x,y,z]=s?s.at:CREW_GROUND[i],face=on?s!.turn:this.state.step>=4||busy?Math.PI:.35-i*.35,r=p.root.rotation;
   p.root.position.set(x,y,z);
   // They turn on their feet at a person's pace, never round in one frame.
   const left=Math.atan2(Math.sin(face-r.y),Math.cos(face-r.y)),most=dt*CREW_TURN;r.y+=snap?left:Math.max(-most,Math.min(most,left));
   pose(p,on?this.walked!*4:busy||(!snap&&Math.abs(left)>.1)?this.time*7:0,busy&&!s);
  }
 }
 private render(){
  const step=this.state.step,current=RAISED_STAGE_BATCHES[step],stock=RAISED_STAGE_BATCHES.slice(0,step).reduce((n,b)=>n+b.stock.length,0);
  Object.assign(this.el.dataset,{ready:String(this.loaded),step:String(step),stock:String(stock),complete:String(this.state.completed),busy:String(this.busy>0),mistakes:String(this.state.mistakes)});
  this.el.querySelector('.rs-status')!.textContent=this.issue||(!this.loaded?'Loading native kit…':'');
  this.el.querySelector('.rs-brief')!.innerHTML='<span>BUILD '+stock+' / '+RAISED_STAGE_STOCK+' KIT · CHECKPOINT '+Math.min(step+1,RAISED_STAGE_BATCHES.length)+' / '+RAISED_STAGE_BATCHES.length+'</span><strong>'+escapeText(current?.brief??'Lovely. Stage built and handover complete.')+'</strong><progress value="'+step+'" max="'+RAISED_STAGE_BATCHES.length+'"></progress>';
  const choices=current?[current,...RAISED_STAGE_BATCHES.filter((b,i)=>i>step).slice(0,2)].sort((a,b)=>a.label.localeCompare(b.label)):[];
  this.el.querySelector('.rs-stock')!.innerHTML=choices.map(b=>'<button data-rs="'+b.id+'" '+(!this.loaded||this.busy?'disabled':'')+'>'+((b.stock[0]&&KIT_COMPONENT_THUMBNAILS[b.stock[0].id])?'<img src="'+KIT_COMPONENT_THUMBNAILS[b.stock[0].id]+'" alt="">':'<span aria-hidden="true">✓</span>')+'<strong>'+escapeText(b.label)+'</strong><small>'+b.stock.length+' kit</small></button>').join('');
 }
 update(dt:number){if(this.dead)return;const a=Math.max(.4,this.renderer.domElement.clientWidth/Math.max(1,this.renderer.domElement.clientHeight));if(Math.abs(a-this.aspect)>.05)this.view('front');this.time+=dt;this.controls.update();
  if(this.busy>0){this.busy=Math.max(0,this.busy-dt);const index=this.state.step-1,g=this.groups[index],ease=1-(1-Math.min(1,this.busy/1.15))**3;
   if(index===4){this.flight.position.y=2.66*(1-ease);for(const chain of this.chains){const lower=2.65+this.flight.position.y;chain.scale.y=Math.max(.03,5.47-lower);chain.position.y=(5.47+lower)/2;}}
   else if(g)g.position.y=ease*.60;
   this.dirty=true;
   if(!this.busy){if(g)g.position.y=0;this.sync();this.render();}
  }
  this.placeCrew(dt);this.proper.update(dt,this.cam,this.renderer.domElement.height);if(this.proper.count)this.dirty=true;this.el.dataset.people3d=String(this.proper.count);
  if(this.dirty){this.renderer.render(this.scene,this.cam);this.dirty=false;}
 }
 dispose(){if(this.dead)return;this.dead=true;this.proper.dispose();this.controls.dispose();for(const g of this.owned)g.dispose();for(const m of this.mats)m.dispose();this.scene.clear();this.el.remove();this.root.classList.remove('tm-raised-open');if(this.originalLabel)this.renderer.domElement.setAttribute('aria-label',this.originalLabel);}
}

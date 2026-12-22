import {PUBLIC_BASE_URL} from '../assets/public-base';
import {markCrew} from '../venues/creative-career';
import * as T from 'three';
import { instantiateEquipment } from '../render/equipment-models';
import { addBox, addCylinder } from '../forklift/forklift-rigs';
import { kitModel, loadKitModels } from '../truss/kit-models';
import type { AudioEngine } from '../game/audio';
import './barrier-shift.css';

const RACK = new T.Vector3(-3.4,0,2.8);
type Kind='ped'|'mojo'|'met'|'chapter'|'heras'|'foot';
type Slot={pos:T.Vector3;yaw:number;width:number;kind:Kind};
const slot=(kind:Kind,x:number,z:number,yaw=Math.PI/2,width=2.26,y=0):Slot=>({kind,pos:new T.Vector3(x,y,z),yaw,width});
type JobId='ped'|'mojo'|'chapter'|'met'|'heras';
type Job={id:JobId;title:string;kit:string;description:string;cue:string;done:string;finish:string;sign:string;slots:Slot[]};
const JOBS:Job[]=[
 {id:'ped',title:'Open the Gates',kit:'Pedestrian barriers',description:'Four peds · festival queue',cue:'Four peds along that line, mate. Let’s get ’em in.',done:'GATES OPEN',finish:'Lovely. Look at ’em using your queue.',sign:'FESTIVAL ENTRY',slots:[3.5,1.24,-1.02,-3.28].map(z=>slot('ped',1.18,z))},
 {id:'mojo',title:'Front of Stage',kit:'Pit barriers',description:'Four pit barrier sections · concert pit',cue:'Keep that front-of-stage line tight. Four pit barriers, nice and straight.',done:'SHOW READY',finish:'That’s the front secure. Bring up the lights!',sign:'COCKNEY ENTERTAINMENT',slots:[-2.25,-.75,.75,2.25].map(x=>slot('mojo',x,-1.4,0,1.5))},
 {id:'chapter',title:'Keep the Crossing Clear',kit:'Chapter 8 barriers',description:'Four roadwork barriers · two sides',cue:'Two each side of the crossing. Leave the middle clear.',done:'CROSSING OPEN',finish:'That’s it. Pedestrians can cross now.',sign:'SAFE CROSSING',slots:[slot('chapter',1.32,1.0),slot('chapter',1.32,-1.26),slot('chapter',-2.32,1.0),slot('chapter',-2.32,-1.26)]},
 {id:'met',title:'Secure the Service Lane',kit:'Met mesh barriers',description:'Four mesh barriers · an L-shaped bay',cue:'Keep the delivery lane clear. Run the Mets up and round the corner.',done:'BAY READY',finish:'Lovely. Delivery lane clear and the kit bay fenced off.',sign:'SERVICE ACCESS',slots:[slot('met',1.45,2.9,Math.PI/2,2.25),slot('met',1.45,.65,Math.PI/2,2.25),slot('met',1.45,-1.6,Math.PI/2,2.25),slot('met',2.58,-2.725,0,2.25)]},
 {id:'heras',title:'Fence the Perimeter',kit:'Heras fencing',description:'Three separate feet · then two tall panels',cue:'Feet first, mate. Then slot the two Heras panels into their bases.',done:'PERIMETER COMPLETE',finish:'Both fence panels seated. Nice tidy perimeter.',sign:'CREW COMPOUND',slots:[slot('foot',1.40,3.1,0,.70),slot('foot',1.40,0,0,.70),slot('foot',1.40,-3.1,0,.70),slot('heras',1.40,1.55,Math.PI/2,3.0,.075),slot('heras',1.40,-1.55,Math.PI/2,3.0,.075)]}
];
const KIND:Record<Kind,string>={ped:'barrier',mojo:'Pit barrier',met:'Met',chapter:'Chapter 8',heras:'Heras panel',foot:'Heras foot'};
const THUMB={ped:'review-ped-barrier',mojo:'mojo-front-barrier',chapter:'review-chapter-8',met:'review-met-barrier',heras:'heras_fence'} as const;
const MODEL={ped:'review-ped-barrier',mojo:'mojo-front-barrier',chapter:'review-chapter-8',met:'review-met-barrier'} as const;

const GATE_Z=-5.05, LANE=-.48, TAU=Math.PI*2;
const ease=(n:number)=>n*n*(3-2*n);
const up=new T.Vector3(0,1,0);
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const white='#c9d5d6', blue='#1f3050', yellow='#ffcc48';
type Person={root:T.Group;legs:T.Group[];arms:T.Group[]};
type Move={index:number;t:number; panel:T.Group; from:T.Vector3; to:T.Vector3; reverse:boolean; length:number};

export function human(top:string, skin:string, crew=false):Person {
 const root=new T.Group(), legs:T.Group[]=[], arms:T.Group[]=[];
 const mesh=(g:T.Group,geo:T.BufferGeometry,p:[number,number,number],color:string)=>{
  const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.75}));m.position.set(...p);m.castShadow=true;g.add(m);return m;
 };
 const ink='#26364b';
 mesh(root,new T.CapsuleGeometry(.24,.22,4,10),[0,.93,0],top).scale.set(1,.93,.64);
 if(crew){
  addBox(root,[.34,.055,.32],[0,.86,0],white);
  for(const x of [-.118,.118])addBox(root,[.043,.27,.31],[x,1.01,0],white);
 }
 mesh(root,new T.SphereGeometry(.185,12,8),[0,1.34,.015],skin).scale.y=1.1;
 if(crew){mesh(root,new T.SphereGeometry(.195,12,8,0,TAU,0,Math.PI/2),[0,1.39,.015],yellow);addBox(root,[.39,.043,.34],[0,1.389,.053],yellow);}
 else mesh(root,new T.SphereGeometry(.186,12,8,0,TAU,0,Math.PI/2),[0,1.38,.008],'#453128');
 for(const x of [-.12,.12]){
  const leg=new T.Group();leg.position.set(x,.70,0);legs.push(leg);root.add(leg);
  mesh(leg,new T.CapsuleGeometry(.083,.36,4,7),[0,-.24,0],ink);
  addBox(leg,[.17,.124,.263],[0,-.63,.046],'#303033',{rough:.95});
  const arm=new T.Group();arm.position.set(x*2.13,1.12,0);arms.push(arm);root.add(arm);
  mesh(arm,new T.CapsuleGeometry(.059,.24,4,7),[0,-.164,.018],top);
  mesh(arm,new T.SphereGeometry(.068,8,6),[0,-.33,.037],skin);
 }
 return {root,legs,arms};
}
export function pose(p:Person,t:number,carry=false){
 p.legs.forEach((g,i)=>{g.rotation.x=Math.sin(t+(i?Math.PI:0))*.34;});
 p.arms.forEach((g,i)=>{g.rotation.x=carry?-1.05:-Math.sin(t+(i?Math.PI:0))*.24;});
}
function panelArt(piece:Slot):T.Group {
 const g=piece.kind==='heras'||piece.kind==='foot'?instantiateEquipment(piece.kind==='heras'?'heras_fence':'fence_foot',true):kitModel(MODEL[piece.kind])!.clone(true);
 const b=new T.Box3().setFromObject(g),size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());
 const width=Math.max(size.x,size.z);
 g.position.sub(new T.Vector3(center.x,b.min.y,center.z));
 const p=new T.Group();p.add(g);
 if(size.z>size.x)p.rotation.y=Math.PI/2;
 const wrap=new T.Group();wrap.add(p);wrap.scale.setScalar(piece.width/Math.max(width,.01));
 return wrap;
}
class BarrierJob {
 readonly root:HTMLElement;
 private scene=new T.Scene();
 private camera=new T.OrthographicCamera(-6,6,6,-6,.1,90);
 private renderer:T.WebGLRenderer;
 private view:HTMLElement;
 private pick:HTMLButtonElement;
 private target:HTMLButtonElement;
 private undo:HTMLButtonElement;
 private exit:HTMLButtonElement;
 private restart:HTMLButtonElement;
 private progress:HTMLElement;
 private comms:HTMLElement;
 private crew=human('#d8e241','#b87d55',true);
 private visitors:Person[]=[];
 private stack:T.Group[]=[];
 private fitted:T.Group[]=[];
 private guide=new T.Group();
 private gate:T.Group[]=[];
 private gateLamp:T.Mesh;
 private stageLights:T.Mesh[]=[];
 private delivery?:T.Group;
 private move?:Move;
 private walkBack?:{from:T.Vector3;t:number;duration:number};
 private selected=false;
 private open=false;
 private time=0;
 private abort=new AbortController();
 private observer:ResizeObserver;
 constructor(host:HTMLElement,private audio:AudioEngine,private onExit:()=>void,private job:Job){
  this.root=document.createElement('section');this.root.className='bc-shift';this.root.dataset.job=job.id;
  this.root.innerHTML='<header class="bc-head"><div><small>LOAD OUT / BARRIER CREW</small><h2>'+job.title+'</h2></div><button data-bc="exit" aria-label="Back to shifts">Shifts</button></header><div class="bc-view" data-testid="barrier-view"><div class="bc-pins"><button class="bc-pin" data-bc="pick">Pick up barrier</button><button class="bc-pin bc-fit" data-bc="fit" hidden>Hook it on</button></div></div><footer class="bc-footer"><div class="bc-brief"><small data-testid="barrier-count" aria-live="polite"></small><p data-testid="barrier-comms" aria-live="polite"></p></div><button data-bc="undo" hidden>Undo</button><button data-bc="replay" hidden>Play again</button></footer>';
  this.view=this.root.querySelector('.bc-view')!;
  this.pick=this.root.querySelector('[data-bc="pick"]')!;
  this.target=this.root.querySelector('[data-bc="fit"]')!;
  this.undo=this.root.querySelector('[data-bc="undo"]')!;
  this.exit=this.root.querySelector('[data-bc="exit"]')!;
  this.restart=this.root.querySelector('[data-bc="replay"]')!;
  this.progress=this.root.querySelector('[data-testid="barrier-count"]')!;
  this.comms=this.root.querySelector('[data-testid="barrier-comms"]')!;
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;
  this.renderer.domElement.setAttribute('aria-label','3D '+job.kit+' · '+job.title);
  this.view.prepend(this.renderer.domElement);host.append(this.root);
  this.camera.position.set(6.4,9.8,12.4);this.camera.up.copy(up);this.camera.lookAt(-.45,.46,-.72);this.camera.updateMatrixWorld();
  this.scene.background=new T.Color('#6e885b');this.scene.fog=new T.Fog('#6e885b',30,50);
  this.scene.add(new T.HemisphereLight(0xe4f2ff,0xc2a678,2.1));
  const light=new T.DirectionalLight(0xfff2db,2.6);light.position.set(-5,9,5);light.castShadow=true;
  Object.assign(light.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:.3,far:36});light.shadow.mapSize.set(1024,1024);
  light.shadow.normalBias=.024;light.shadow.intensity=.63;this.scene.add(light);
  const base=(size:[number,number,number],pos:[number,number,number],col:string)=>addBox(this.scene,size,pos,col,{shadow:false});
  base([84,.10,84],[0,-.08,0],job.id==='chapter'?'#717879':job.id==='met'?'#7a817e':job.id==='mojo'?'#606c75':'#809562');
  base([3.65,.025,17],[-.52,-.015,-.1],job.id==='chapter'?'#454e55':'#b7b69b');
  base([3.10,.024,16.9],[-.52,-.001,-.1],job.id==='chapter'?'#566067':'#c3c3ac');
  base([3.05,.024,3.35],[-3.58,-.002,2.9],'#626f71');
  for(const x of [-2.08,1.04])base([.038,.016,11.35],[x,.022,.78],'#dad5ae');
  for(let i=0;i<5;i++)base([.34,.017,.075],[-1.35+i*.43,.028,4.87],'#e2dbc4');
  for(let i=0;i<(job.id==='ped'||job.id==='heras'?13:0);i++){
   const x=i%2?-6.6:6.5,z=4-i*1.40;
   for(const [j,dx,dz] of [[0,0,0],[1,.29,.20],[2,-.22,-.24]]){
    const m=new T.Mesh(new T.IcosahedronGeometry(.75,1),new T.MeshStandardMaterial({color:['#537645','#61834d','#65844a'][j],roughness:1,flatShading:true}));
    m.position.set(x+dx,.41+j*.10,z+dz);m.scale.set(1,.77,1.24);m.castShadow=true;this.scene.add(m);
   }
  }
  const gateStructure=new T.Group();this.scene.add(gateStructure);
  for(const x of [-2.18,1.18]){
   addBox(gateStructure,[.29,.18,.41],[x,.09,GATE_Z],'#414c5b');
   addBox(gateStructure,[.18,2.39,.20],[x,1.19,GATE_Z],blue);
   addBox(gateStructure,[.25,.075,.25],[x,2.07,GATE_Z],yellow);
  }
  addBox(gateStructure,[3.6,.37,.25],[-.50,2.26,GATE_Z],blue);
  const board=document.createElement('canvas');board.width=768;board.height=86;
  const ctx=board.getContext('2d')!;ctx.fillStyle='#172743';ctx.fillRect(0,0,768,86);
  ctx.fillStyle=yellow;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 45px system-ui';ctx.fillText(job.sign,384,46);
  const tex=new T.CanvasTexture(board);tex.colorSpace=T.SRGBColorSpace;
  const sign=new T.Mesh(new T.PlaneGeometry(3.43,.335),new T.MeshBasicMaterial({map:tex}));
  sign.position.set(-.5,2.257,GATE_Z+.132);gateStructure.add(sign);
  this.gateLamp=addBox(gateStructure,[.20,.16,.12],[1.18,1.86,GATE_Z+.11],'#eea63b');
  for(const [x,dir] of [[-2.08,1],[1.08,-1]]){
   const g=new T.Group();g.position.set(x,.055,GATE_Z);
   for(const y of [.235,.91])addBox(g,[1.5,.063,.069],[dir*.75,y,0],white,{metal:.48});
   for(let k=0;k<7;k++)addBox(g,[.044,.68,.049],[dir*(.045+k*.23),.57,0],white,{metal:.42});
   addBox(g,[.22,.095,.107],[dir*1.40,.83,.008],yellow);
   this.gate.push(g);gateStructure.add(g);
  }
  if(job.id==='mojo'){
   gateStructure.visible=false;
   addBox(this.scene,[6.8,.46,2.5],[0,.23,-3.48],blue);
   addBox(this.scene,[5.4,1.65,.14],[0,1.29,-4.65],'#17233d');
   for(const x of [-3,3]){
    addBox(this.scene,[.13,2.75,.14],[x,1.7,-4.55],white,{metal:.55});
    addBox(this.scene,[.62,.85,.55],[x,.92,-3.55],'#162235');
   }
   addBox(this.scene,[6.15,.12,.14],[0,3.02,-4.55],white,{metal:.55});
   for(const x of [-2,-.66,.66,2]){
    addBox(this.scene,[.31,.34,.29],[x,2.73,-4.49],blue);
    this.stageLights.push(addBox(this.scene,[.23,.23,.055],[x,2.71,-4.32],'#40516b'));
   }
   const scr=new T.Mesh(new T.PlaneGeometry(4.9,1.25),new T.MeshBasicMaterial({map:tex}));scr.position.set(0,1.47,-4.565);this.scene.add(scr);
  }
  if(job.id==='chapter'){
   for(let x=-1.9;x<1.0;x+=.52)base([.28,.018,3.95],[x,.035,-.2],'#dedad1');
   for(const x of [-2.68,1.78]){addBox(this.scene,[.13,1.3,.13],[x,.65,-3.3],white);addBox(this.scene,[.27,.58,.25],[x,1.44,-3.3],blue);this.stageLights.push(addBox(this.scene,[.18,.18,.07],[x,1.5,-3.15],'#e19a46'));}
  }
  if(job.id==='met'||job.id==='heras'){
   base([3.4,.035,6.5],[3.45,.009,.28],'#586872');
   for(const x of [2.7,3.9])for(const z of [-.55,1.15]){addBox(this.scene,[.81,.085,.81],[x,.043,z],'#a98c54');addBox(this.scene,[.69,.63,.69],[x,.35,z],z<0?'#27394a':'#555c62');}
   if(job.id==='met'){
    this.delivery=new T.Group();addBox(this.delivery,[.85,.20,1.28],[0,.43,0],'#edbd45');addBox(this.delivery,[.81,.62,.67],[0,.78,-.31],blue);addBox(this.delivery,[.73,.11,.62],[0,.59,.38],yellow);
    for(const x of [-.38,.38])for(const z of [-.43,.43])addCylinder(this.delivery,.15,.12,[x,.15,z],'#222a30',{rot:[0,0,Math.PI/2]});this.delivery.position.set(-.5,0,6.7);this.scene.add(this.delivery);
   }
  }
  // Real game kit; each job has only its own pieces.
  for(const piece of [...job.slots].reverse()){
   const m=panelArt(piece);this.stack.push(m);this.scene.add(m);
  }
  for(const x of [-4.58,-2.22]){
   addBox(this.scene,[.06,.10,1.20],[x,.065,2.98],yellow);
   addBox(this.scene,[.16,.11,.14],[x,.07,3.50],blue);
  }
  for(const z of [-2.6,.7,3.7]){
   const flagX=-5.3;
   addCylinder(this.scene,.05,2.35,[flagX,1.175,z],white,{seg:8});
   addBox(this.scene,[.57,.38,.025],[flagX+.29,2.11,z],z===.7?'#edaa40':'#275d7a');
  }
  this.scene.add(this.crew.root,this.guide);this.restock();
  for(const s of job.slots)for(const q of [-.32,0,.32]){
   const mark=addBox(this.scene,[s.width*.15,.018,.052],[s.pos.x+Math.cos(s.yaw)*s.width*q,.021,s.pos.z-Math.sin(s.yaw)*s.width*q],'#e6bb57',{shadow:false});mark.rotation.y=s.yaw;
  }
  addBox(this.guide,[.44,.022,2.21],[0,.027,0],'#eab53b',{shadow:false});
  for(const z of [-1.06,1.06])addBox(this.guide,[.64,.028,.10],[0,.042,z],'#fff1a3',{shadow:false});
  for(const x of [-.29,.29])addBox(this.guide,[.052,.027,2.16],[x,.041,0],'#fff1a3',{shadow:false});
  for(let i=0;i<6;i++){const v=human(['#ae5260','#3d83a1','#e09946','#5c638f','#2d7570','#aa6644'][i],['#955936','#e2b78a','#a97049'][i%3]);v.root.visible=false;this.visitors.push(v);this.scene.add(v.root);}
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);this.resize();
  this.root.addEventListener('click',e=>{
   const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-bc]');if(!b||b.disabled)return;
   if(b===this.exit){this.onExit();return;}
   if(b===this.restart){this.reset();return;}
   if(this.move||this.open)return;
   if(b===this.pick){this.selected=true;this.audio.play('pickup');this.sync();if(e.detail===0)this.target.focus();}
   if(b===this.target&&this.selected)this.start(false,e.detail===0);
   if(b===this.undo){
    if(this.selected){this.selected=false;this.sync();if(e.detail===0)this.pick.focus();}
    else if(this.fitted.length)this.start(true,e.detail===0);
   }
  },{signal:this.abort.signal});
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();this.onExit();}},{signal:this.abort.signal});
  this.sync();
  this.audio.requestVoice(['gaffer.barrier.'+this.job.id+'_intro'],{force:true});
 }
 private rackPosition(i:number):T.Vector3{
 const kind=this.job.slots[this.stack.length-1-i].kind;
 if(kind==='foot')return RACK.clone().add(new T.Vector3((i%2?-.42:.42),0,1.05+Math.floor((i-2)/2)*.47));
 return RACK.clone().add(new T.Vector3(0,0,-.3+i*.29));
 }
 private restock(){
  for(const [i,m] of this.stack.entries())if(!this.fitted.includes(m)&&m!==this.move?.panel){m.position.copy(this.rackPosition(i));m.rotation.y=0;}
  this.crew.root.position.set(RACK.x-.2,0,RACK.z+.72);this.crew.root.rotation.y=.30;pose(this.crew,0);
 }
 private reset(){
  this.fitted=[];this.move=undefined;this.walkBack=undefined;this.selected=false;this.open=false;this.time=0;
  this.gate.forEach(g=>g.rotation.y=0);if(this.delivery)this.delivery.position.z=6.7;for(const l of this.stageLights){const m=l.material as T.MeshStandardMaterial;m.emissive.set('#000000');m.emissiveIntensity=0;}this.visitors.forEach(v=>v.root.visible=false);this.restock();this.sync();this.audio.requestVoice(['gaffer.barrier.'+this.job.id+'_intro'],{force:true});this.pick.focus({preventScroll:true});
 }
 private resize(){
  const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;
  const a=w/h;
  const portrait=a<.95;
  this.camera.position.set(portrait?4.0:6.4,9.8,12.4);
  this.camera.lookAt(portrait?-.95:-.45,.46,-.72);this.camera.updateMatrixWorld();
  const hh=Math.max(this.job.id==='mojo'?5.6:5.1,(portrait?(this.job.id==='ped'?4.95:5.5):4.65)/a),hw=hh*a;
  Object.assign(this.camera,{left:-hw,right:hw,top:hh,bottom:-hh});this.camera.updateProjectionMatrix();
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));this.renderer.setSize(w,h,false);this.align();
 }
 private pin(b:HTMLElement,v:T.Vector3){const p=v.clone().project(this.camera);b.style.left=Math.max(20,Math.min(80,(p.x*.5+.5)*100))+'%';b.style.top=Math.max(8,Math.min(89,(.5-p.y*.5)*100))+'%';}
 private align(){
  this.pin(this.pick,RACK.clone().add(new T.Vector3(-.04,1.61,-.18)));
  const s=this.job.slots[Math.min(this.fitted.length,this.job.slots.length-1)];this.pin(this.target,s.pos.clone().add(new T.Vector3(.37,.64,0)));
 }
 private keyboardAfterMove=false;
 private start(reverse:boolean,keyboard:boolean){
  const index=reverse?this.fitted.length-1:this.fitted.length, panel=reverse?this.fitted[index]:this.stack[this.stack.length-1-index];
  if(!panel)return;
  this.keyboardAfterMove=keyboard;
  this.walkBack=undefined;
  this.move={index,t:0,panel,from:panel.position.clone(),to:reverse?this.rackPosition(this.stack.length-1-index):this.job.slots[index].pos,reverse,length:reduce()?.07:Math.min(1.62,1.05+index*.17)};
  this.selected=false;this.sync();
 }
 private sync(){
  const count=this.fitted.length;
  this.root.dataset.placed=String(count);this.root.dataset.phase=this.open?'open':this.move?'carry':this.selected?'place':'pick';
  const next=this.job.slots[Math.min(count,this.job.slots.length-1)], label=KIND[next.kind];
  this.progress.textContent=this.open?this.job.done:count+' / '+this.job.slots.length+' PIECES';
  if(this.job.id==='ped'&&!this.open)this.progress.textContent=count+' / 4 BARRIERS';
  this.pick.textContent='Pick up '+label;this.target.textContent=next.kind==='foot'?'Place foot':next.kind==='heras'?'Fit panel':'Hook it on';
  this.comms.textContent=this.open?this.job.finish:this.move?(this.move.reverse?'Returning the piece…':'Carrying the piece…'):this.selected?'Tap the marked spot to fit it.':count?'Pick up the next '+label+'.':'Gaffer: '+this.job.cue;
  this.pick.hidden=this.open||!!this.move||this.selected;this.target.hidden=this.open||!!this.move||!this.selected;
  this.undo.hidden=this.open||!!this.move||(!this.selected&&!count);
  this.restart.hidden=!this.open;
  this.guide.visible=!this.open&&this.selected;
  if(count<this.job.slots.length){this.guide.position.copy(next.pos).setY(.025);this.guide.rotation.y=next.yaw-Math.PI/2;this.guide.scale.set(1,1,next.width/2.26);}
  (this.gateLamp.material as T.MeshStandardMaterial).color.set(this.open?'#50ee91':'#f3ae43');
  this.align();
 }
 update(dt:number){
  if(this.move){
   const m=this.move;m.t+=dt;const u=Math.min(1,m.t/m.length),walk=ease(T.MathUtils.clamp((u-.11)/.76,0,1));
   m.panel.position.lerpVectors(m.from,m.to,walk);m.panel.position.y+=.31*Math.sin(Math.PI*T.MathUtils.clamp(u,0,1))**.72;
   m.panel.rotation.y=(m.reverse?1-walk:walk)*this.job.slots[m.index].yaw;
   const yaw=Math.atan2(m.to.x-m.from.x,m.to.z-m.from.z);
   this.crew.root.rotation.y=yaw;
   this.crew.root.position.copy(m.panel.position).setY(Math.abs(Math.sin(walk*7*TAU))*.035);
   this.crew.root.position.x-=Math.sin(yaw)*.45;this.crew.root.position.z-=Math.cos(yaw)*.45;
   pose(this.crew,u*7*TAU,true);
   if(u===1){
    m.panel.position.copy(m.to);this.move=undefined;
    if(m.reverse){this.fitted.pop();this.audio.play('undo');}
    else{
     this.fitted.push(m.panel);void this.audio.playYard(this.fitted.length%2?'kit.barrier_1':'kit.barrier_2');
     if(this.fitted.length===this.job.slots.length){this.open=true;markCrew('Barriers');this.time=0;this.audio.play('complete');this.audio.requestVoice(['gaffer.barrier.'+this.job.id+'_done'],{force:true});}
    }
    const here=this.crew.root.position.clone().setY(0);
    if(!this.open&&!m.reverse)this.walkBack={from:here,t:0,duration:reduce()?.06:.68};
    else if(m.reverse)this.restock();
    if(this.open){this.crew.root.position.copy(here);this.crew.root.rotation.y=-.32;pose(this.crew,0);}
    this.sync();
    if(this.keyboardAfterMove)(this.open?this.restart:this.pick).focus({preventScroll:true});
   }
  }
  if(this.walkBack&&!this.move){
   const w=this.walkBack, to=RACK.clone().add(new T.Vector3(-.2,0,.72));
   const u=Math.min(1,(w.t+=dt)/w.duration);
   this.crew.root.position.lerpVectors(w.from,to,ease(u));
   this.crew.root.rotation.y=Math.atan2(to.x-w.from.x,to.z-w.from.z);pose(this.crew,u*5*TAU);
   if(u===1){this.walkBack=undefined;this.crew.root.rotation.y=.30;pose(this.crew,0);}
  }
  if(this.open){
   this.time+=dt;const t=this.time;
   const swing=ease(T.MathUtils.clamp(t/.85,0,1))*1.51;
   this.gate[0].rotation.y=swing;this.gate[1].rotation.y=-swing;
   if(this.stageLights.length)for(const [i,l] of this.stageLights.entries()){
    const mat=l.material as T.MeshStandardMaterial;mat.emissive.set(this.job.id==='mojo'?['#21bfff','#e842b1','#f9dd63','#21bfff'][i%4]:'#4bee8d');mat.emissiveIntensity=this.job.id==='mojo'?1.4+.65*Math.sin(t*4+i):1.8;
   }
   if(this.delivery)this.delivery.position.z=Math.max(-4.2,6.7-t*1.8);
   for(let i=0;i<this.visitors.length;i++){
    const p=this.visitors[i],q=t-i*.46;
    p.root.visible=q>=0&&(this.job.id==='mojo'||q<9.9)&&this.job.id!=='met'&&this.job.id!=='heras';if(!p.root.visible)continue;
    if(this.job.id==='mojo')p.root.position.set(-2.05+i*.82,Math.abs(Math.sin(q*7))*.024,Math.max(.25,5.05-q*1.32));
    else p.root.position.set(LANE+(i%2?-.17:.17),Math.abs(Math.sin(q*14))*.025,5.05-q*1.32);
    p.root.rotation.y=Math.PI;pose(p,q*13);
   }
  }
  this.renderer.render(this.scene,this.camera);
 }
 destroy(){
  this.abort.abort();this.observer.disconnect();
  for(const m of this.stack)this.scene.remove(m); // Shared model resources belong to the game kit cache.
  const geos=new Set<T.BufferGeometry>(),mats=new Set<T.Material>();
  this.scene.traverse(o=>{if(o instanceof T.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);}});
  for(const g of geos)g.dispose();
  for(const m of mats){if(m instanceof T.MeshBasicMaterial)m.map?.dispose();m.dispose();}
  this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();
 }
}
export class BarrierShift {
 readonly root:HTMLElement;
 private menu:HTMLElement;
 private active:BarrierJob|null=null;
 private abort=new AbortController();
 constructor(host:HTMLElement,private audio:AudioEngine,private onExit:()=>void){
  this.root=document.createElement('section');this.root.className='bc-hub';
  this.menu=document.createElement('div');this.menu.className='bc-hub-menu';
  this.menu.innerHTML='<header class="bc-head"><div><small>LOAD OUT / CREW WORKSHOP</small><h2>Barrier Crew</h2></div><button type="button" data-bch="exit">Back to Home</button></header><div class="bc-hub-body"><h3>Pick your shift</h3><p>One job at a time. Choose the kit and set up the site.</p><div class="bc-hub-grid">'+JOBS.map((j,i)=>'<button type="button" data-job="'+j.id+'"><img src="'+PUBLIC_BASE_URL+'assets/blueprint-kit/images/'+THUMB[j.id]+'.png" alt=""/><div class="bc-job-copy"><small>SHIFT '+String(i+1).padStart(2,'0')+' · '+j.kit+'</small><strong>'+j.title+'</strong><span>'+j.description+'</span></div></button>').join('')+'</div></div>';
  this.root.append(this.menu);host.append(this.root);
  this.menu.addEventListener('click',e=>{const button=(e.target as HTMLElement).closest<HTMLButtonElement>('button');if(!button)return;if(button.dataset.bch==='exit'){this.onExit();return;}const job=JOBS.find(j=>j.id===button.dataset.job);if(job)this.start(job);},{signal:this.abort.signal});
 }
 private start(job:Job){if(this.active)return;this.audio.play('click');this.menu.hidden=true;this.active=new BarrierJob(this.root,this.audio,()=>this.menuBack(),job);}
 private menuBack(){this.active?.destroy();this.active=null;this.menu.hidden=false;this.menu.querySelector<HTMLButtonElement>('button[data-job]')?.focus();}
 update(dt:number){this.active?.update(dt);}
 destroy(){this.abort.abort();this.active?.destroy();this.root.remove();}
}
export async function openBarrierShift(host:HTMLElement,audio:AudioEngine,onExit:()=>void):Promise<BarrierShift>{
 await loadKitModels(Object.values(MODEL));
 if(!Object.values(MODEL).every(id=>kitModel(id)))throw new Error('Barrier art unavailable.');
 return new BarrierShift(host,audio,onExit);
}

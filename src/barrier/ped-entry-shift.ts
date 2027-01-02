import './barrier-shift.css';
import {onResize} from '../render/on-resize';
import {siteLit} from '../render/day-look/site-lit';
import {inSteps} from '../plant/picture-time';
import * as T from 'three';
import {addBox} from '../forklift/forklift-rigs';
import {kitModel,loadKitModels} from '../truss/kit-models';
import type {KitModelId} from '../truss/kit-bench';
import type {AudioEngine} from '../game/audio';
import {CrewChat} from '../game/crew-chat';
import {markCrew} from '../venues/creative-career';
import {entranceMotion} from '../festival/entrance-motion';
import {makeMojoCrew} from './mojo-crew-actor';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewTemplate} from '../render/crew-skin';
import {CrewWalk,type Script} from './section-carry';
import {ENTRY_RACK as RACK,entryCarry,entryStock as stockPos,entryWalk} from './ped-entry-carry';
import {both,gateBuild,gatePartSolid,gatePartStock,splitGate,GATE_AWAY,GATE_PARTS,type GatePart} from './ped-entry-gate';
import {trainingKitArt} from './training-kit-art';
import {PedestrianActors} from '../render/pedestrian-actors';
import {type PedestrianSolid} from '../render/pedestrian-nav';
import {ENTRY_DEMO_GUESTS,ENTRY_GATE_Z,ENTRY_QUEUE_MARK,ENTRY_ROUTE,PED_ENTRY_DRAWING,initialPedEntry,pedEntryNext,pedEntryReturn,pedEntryStep,pedEntryRailSolid,pedEntryGateSolids,recordPedEntryComplete,type EntryPiece,type EntryLane,type PedEntryState,type PedEntryAction} from './ped-entry-plan';

/** Terry carries the Peds, Rosa gives a hand with the gates, the other two have a gate each. */
const PEOPLE=['terry','rosa','lee','maya'] as const;
export const preloadPedEntry=()=>Promise.all([Promise.all(PEOPLE.map(id=>loadCrewSkin(id).catch(()=>null))),loadKitModels(['entry-lineup-gate'])]).then(([people])=>people);
const v=(x:number,z:number,y=0)=>new T.Vector3(x,y,z),position=(p:EntryPiece)=>v(p.x,p.z);
const CREW_REST=v(-6.6,3.9),GATE_REST=[v(-3.0,-8.5),v(-3.0,-9.9)],FOLDED=Math.PI/2*.995,GATE_POST=[v(-3.0,-4.8),v(3.0,-4.8)],SHIP_OFFSET=8.5;
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
type Carry={piece:EntryPiece;reverse:boolean;target:PedEntryState;run:Script};
type Visitor={lane:EntryLane;index:number;actor:ReturnType<typeof makeMojoCrew>['actors'][number];visible:boolean;done:boolean;leg:number};
function sign(parent:T.Object3D,text:string,width:number,height:number,x:number,y:number,z:number,yaw=0){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const ctx=canvas.getContext('2d')!;
 ctx.fillStyle='#183147';ctx.fillRect(0,0,512,128);ctx.fillStyle='#f4f6f6';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+(text.length>12?44:57)+'px sans-serif';ctx.fillText(text,256,64);
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;const mat=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide});const mesh=new T.Mesh(new T.PlaneGeometry(width,height),mat);mesh.position.set(x,y,z);mesh.rotation.y=yaw;parent.add(mesh);return mesh;
}
function stockRack(){
 // Two skids with the floor open between them, so whoever lifts one off stands on the ground, and a back to lean on.
 const rack=new T.Group(),color='#52666e';for(const x of [-.8,.8])addBox(rack,[.10,.12,2.62],[x,.065,.02],color);
 addBox(rack,[2.4,.12,.1],[0,.065,-1.27],color);for(const x of [-1.19,1.19])addBox(rack,[.10,.74,.10],[x,.39,-1.27],color);
 addBox(rack,[2.4,.1,.1],[0,.52,-1.27],color);sign(rack,'PED STOCK',1.65,.26,0,.66,-1.28,Math.PI);return rack;
}
function stockGate(){
 const original=kitModel('entry-lineup-gate' as KitModelId);if(!original)throw new Error('Entry line-up gate artwork unavailable.');
 return splitGate(original.clone(true));
}
export class PedEntryShift{
 readonly root:HTMLElement;private state=initialPedEntry();private scene=new T.Scene();private camera=new T.OrthographicCamera(-8,8,8,-8,.1,100);
 private readonly renderer:T.WebGLRenderer;private readonly view:HTMLElement;private readonly observer:ResizeObserver;
 private readonly controller=new AbortController();private readonly action:HTMLElement;private readonly counter:HTMLElement;private readonly note:HTMLElement;private readonly status:HTMLElement;
 private readonly models=new Map<string,T.Group>();private readonly gateParts=new Map<string,Record<GatePart,T.Group>>();private readonly gates=new Map<EntryLane,ReturnType<typeof entranceMotion>>();private readonly gatesAngle:[number,number]=[0,0];private readonly lamp:T.Mesh[]=[];
 private readonly rack=stockRack();private readonly sharedModels:T.Group[]=[];
 private readonly crew=makeMojoCrew('crew',2);private readonly stewards=makeMojoCrew('steward',2);private readonly publicCrew=Array.from({length:3},()=>makeMojoCrew('performer',2));
 private readonly visitors:Visitor[]=[];private readonly pedestrians=new PedestrianActors();
 private readonly cast:CrewCast;private readonly gait=new CrewWalk();private rest:Script|null=null;
 private guide=new T.Group();private move:Carry|null=null;private selectedBay:string|null=null;private delivery=0;private delivering=false;
 private issue='';private time=0;private demoElapsed=0;private closeView=false;private dead=false;private lastUI='';
 private dragPointer:number|null=null;private readonly ray=new T.Raycaster();private readonly ground=new T.Plane(new T.Vector3(0,1,0),0);private readonly ghost=new T.Mesh(new T.BoxGeometry(1,.9,.12),new T.MeshBasicMaterial({color:0xb0dcce,wireframe:true,transparent:true,opacity:.82}));
 private readonly chat:CrewChat<'ped-entry'>;
 constructor(host:HTMLElement,private audio:AudioEngine,private onExit:()=>void,people:readonly (CrewTemplate|null)[]=[]){
  this.cast=new CrewCast(audio);[...this.crew.actors,...this.stewards.actors].forEach((a,i)=>this.cast.add(PEOPLE[i],a,people[i]??null));
  this.chat=new CrewChat(audio,'ped-entry');
  this.root=document.createElement('section');this.root.className='bc-shift pe-shift';this.root.dataset.pedEntry='specialist';
  this.root.innerHTML='<header class="bc-head"><div><small>LOAD OUT / PED CREW SPECIALIST</small><h2>Festival Entry Lanes</h2></div><button data-pe="exit">Shifts</button></header><div class="bc-view"><div class="bc-hud"><span>2 CREW · PUBLIC ENTRY</span><button data-pe="camera" aria-pressed="false">Crew view</button></div></div><div class="bc-challenge"><div class="bc-challenge-actions"></div><p class="bc-challenge-message" role="status" aria-live="polite"></p></div><footer class="bc-footer"><div><small data-pe-counter></small><p data-pe-note></p></div></footer>';
  this.view=this.root.querySelector('.bc-view')!;this.action=this.root.querySelector('.bc-challenge-actions')!;this.counter=this.root.querySelector('[data-pe-counter]')!;this.note=this.root.querySelector('[data-pe-note]')!;this.status=this.root.querySelector('.bc-challenge-message')!;
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'outdoors');this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;this.renderer.domElement.setAttribute('aria-label','3D public entry queue drawing and actual line-up gates');this.view.prepend(this.renderer.domElement);host.append(this.root);
  this.scene.background=new T.Color(0xa3b78b);this.scene.add(new T.HemisphereLight(0xe9f4fb,0x77855b,2.6));const sun=new T.DirectionalLight(0xfff2dc,2.25);sun.position.set(-9,17,-8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:.5,far:45});sun.shadow.normalBias=.025;this.scene.add(sun);
  this.buildScene();
  this.root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-pe]');if(b&&!b.disabled)this.click(b);},{signal:this.controller.signal});
  const canvas=this.renderer.domElement;canvas.style.touchAction='none';
  canvas.addEventListener('pointerdown',e=>{if(this.state.phase!=='build'||!this.state.selected||this.move)return;this.dragPointer=e.pointerId;canvas.setPointerCapture(e.pointerId);this.drag(e,false);},{signal:this.controller.signal});
  canvas.addEventListener('pointermove',e=>{if(this.dragPointer===e.pointerId)this.drag(e,false);},{signal:this.controller.signal});
  canvas.addEventListener('pointerup',e=>{if(this.dragPointer!==e.pointerId)return;this.dragPointer=null;this.drag(e,true);this.ghost.visible=false;},{signal:this.controller.signal});
  canvas.addEventListener('pointercancel',()=>{this.dragPointer=null;this.ghost.visible=false;},{signal:this.controller.signal});
  this.observer=onResize(()=>this.resize());this.observer.observe(this.view);this.reset();this.resize();this.audio.requestVoice(['gaffer.barrier.ped_intro'],{force:true});
 }
 private buildScene(){
  addBox(this.scene,[28,.1,34],[0,-.1,-5],'#91a57a',{rough:.9});
  addBox(this.scene,[7.2,.06,17.7],[0,-.045,-2.4],'#c7cfcb',{rough:.93});
  addBox(this.scene,[13.2,.08,1.0],[0,-.025,5.8],'#aab8b6',{rough:.92});
  addBox(this.scene,[13.4,.08,1.35],[0,-.025,-6.8],'#aab8b6',{rough:.92});
  for(const x of [-3.6,3.6])addBox(this.scene,[.065,.015,12.2],[x,.008,-.7],'#e7ece9');
  addBox(this.scene,[2.68,.035,5.6],[RACK.x,-.01,1.65],'#819293');addBox(this.scene,[5.2,.035,3.1],[0,-.01,-4.25+GATE_AWAY],'#819293');
  for(const x of [-3.2,3.2])addBox(this.scene,[.18,2.55,.19],[x,1.275,-6.1],'#29414c');
  addBox(this.scene,[6.7,.74,.18],[0,2.28,-6.1],'#203c53');sign(this.scene,'PUBLIC ENTRY',6.35,.66,0,2.28,-5.995);
  for(const [lane,x] of [[0,-1.15],[1,1.15]] as const){
   sign(this.scene,'GATE '+(lane===0?'A':'B'),1.53,.27,x,.19,-5.6).rotation.x=-Math.PI/2;
   sign(this.scene,'LANE '+(lane===0?'A':'B'),1.7,.30,x,.035,4.85).rotation.x=-Math.PI/2;
   const pole=x+.85;addBox(this.scene,[.10,1.03,.10],[pole,.515,-5.46],'#33474b');const lamp=new T.Mesh(new T.BoxGeometry(.25,.26,.25),new T.MeshStandardMaterial({color:'#e6aa4d'}));lamp.position.set(pole,1.16,-5.46);this.scene.add(lamp);this.lamp.push(lamp);
  }
  for(const x of [-4.7,4.7]){
   addBox(this.scene,[1.27,1.55,1.22],[x,.775,-6.92],'#d1d5d1');addBox(this.scene,[1.48,.28,1.43],[x,1.62,-6.92],'#557d8e');
   for(const z of [-4.6,1.68,4.3]){addBox(this.scene,[.10,.7,.10],[x+Math.sign(x)*1.1,.35,z],'#42545e');addBox(this.scene,[.31,.17,.13],[x+Math.sign(x)*1.1,.75,z],'#5a6c72');}
  }
  this.scene.add(this.rack);sign(this.scene,'GATE STOCK',1.5,.24,0,.015,-8.2).rotation.x=-Math.PI/2;
  for(const p of PED_ENTRY_DRAWING){let g:T.Group;if(p.kind==='ped')g=trainingKitArt('ped',2.26);else{const made=stockGate();g=made.root;this.gateParts.set(p.id,made.parts);}
   if(p.kind==='gate'){this.sharedModels.push(g);const motion=entranceMotion(g);if(!motion.active||!motion.kinds.includes('front')||!motion.kinds.includes('rear'))throw new Error('Missing articulated gate leaves.');this.gates.set(p.lane!,motion);}
   this.models.set(p.id,g);this.scene.add(g);
   const marking=new T.Mesh(new T.PlaneGeometry(p.kind==='ped'?.12:1.25,p.kind==='ped'?2.14:2.35),new T.MeshBasicMaterial({color:p.kind==='ped'?0xa8baa9:0x9db4b2,transparent:true,opacity:.88,side:T.DoubleSide}));marking.rotation.x=-Math.PI/2;marking.position.copy(position(p));marking.position.y=.012;this.scene.add(marking);
  }
  this.guide.add(new T.Mesh(new T.BoxGeometry(.10,.035,2.2),new T.MeshBasicMaterial({color:0xc4e1ca})));this.guide.visible=false;this.scene.add(this.guide);
  this.ghost.visible=false;this.scene.add(this.ghost);
  for(const a of this.crew.actors)this.scene.add(a.root);
  for(const [i,a] of this.stewards.actors.entries()){this.scene.add(a.root);a.root.position.copy(GATE_POST[i]);a.root.rotation.y=i===0?Math.PI/2:-Math.PI/2;}
  const shirts=[0x557391,0xc7a15b,0x4d8b72,0xa85252,0xd28a48,0x8d6699];
  for(const [i,a] of this.publicCrew.flatMap(p=>p.actors).entries()){const lane=(i<3?0:1) as EntryLane;this.scene.add(a.root);a.root.visible=false;a.root.traverse(o=>{if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial&&o.material.color.getHex()===0x473568)o.material.color.setHex(shirts[i]);});this.visitors.push({lane,index:i%3,actor:a,visible:false,done:false,leg:0});}
 }
 private positionStock(offset:number){
  this.rack.position.copy(v(RACK.x,RACK.z+offset));
  for(const [id,g] of this.models){const p=PED_ENTRY_DRAWING.find(p=>p.id===id)!;if(p.kind==='gate'){g.position.copy(position(p));g.position.z-=offset;for(const k of GATE_PARTS)this.gateParts.get(id)![k].position.copy(gatePartStock(k));}else{g.position.copy(stockPos(p));g.position.z+=offset;}g.rotation.y=0;}
 }
 private click(b:HTMLButtonElement){
  const key=b.dataset.pe;if(key==='exit'){this.onExit();return;}if(key==='camera'){this.closeView=!this.closeView;b.textContent=this.closeView?'Site view':'Crew view';b.setAttribute('aria-pressed',String(this.closeView));this.frame();return;}
  if(this.move||this.delivering)return;
  if(key==='replay'){this.reset();return;}
  if(key==='delivery'){this.delivering=true;this.delivery=0;this.issue='';this.audio.play('pickup');this.sync();return;}
  if(key==='bay'){this.selectedBay=b.dataset.id??null;this.issue='';this.audio.play('click');this.sync();return;}
  if(key==='fit'){this.handle({type:'fit',id:this.selectedBay??''});return;}
  if(key==='return'){this.handle({type:'return',id:b.dataset.id??''});return;}
  if(key==='inspect'){this.handle({type:'inspect',clear:b.dataset.correct==='yes'});return;}
  if(key==='open'||key==='close'){this.handle({type:key,lane:Number(b.dataset.lane) as EntryLane});return;}
  if(key==='begin-strike'&&this.gatesAngle.some(x=>x>.04))return;
  if(key==='pick'||key==='turn'||key==='cancel'||key==='begin-strike')this.handle({type:key});
 }
 private drag(e:PointerEvent,drop:boolean){
  const next=pedEntryNext(this.state);if(!next)return;const r=this.renderer.domElement.getBoundingClientRect();
  const ndc=new T.Vector2((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);this.ray.setFromCamera(ndc,this.camera);const at=new T.Vector3();if(!this.ray.ray.intersectPlane(this.ground,at))return;this.ghost.position.copy(at).setY(.45);this.ghost.rotation.y=this.state.orientation==='along'?next.yaw:next.yaw+Math.PI/2;this.ghost.visible=!drop;
  if(drop){const hit=at.distanceTo(position(next))<1.25;this.selectedBay=hit?next.id:'access';this.handle({type:'fit',id:this.selectedBay});}
 }
 private handle(a:PedEntryAction){const result=pedEntryStep(this.state,a);if(result.error){this.issue=result.error;this.audio.play('invalid');this.sync();return;}
  if(a.type==='fit'||a.type==='return'){const piece=PED_ENTRY_DRAWING.find(p=>p.id===a.id)!;this.selectedBay=null;this.issue='';this.move={piece,reverse:a.type==='return',target:result.state,run:this.carry(piece,a.type==='return')};this.rest=null;this.audio.play('pickup');this.sync();return;}
  this.state=result.state;this.issue='';if(a.type==='cancel')this.selectedBay=null;if(a.type==='inspect'){this.demoElapsed=0;this.audio.requestVoice(['gaffer.barrier.ped_done'],{force:true});this.chat.at('guests',()=>this.state.phase==='demo');}
  this.audio.play('click');this.sync();
 }
 private solids(skip?:EntryPiece):PedestrianSolid[]{
  const z=this.rack.position.z,result:PedestrianSolid[]=[{id:'rack-back',x:RACK.x,z:z-1.27,halfX:1.25,halfZ:.06},...[-.8,.8].map((x,i)=>({id:'rack-skid-'+i,x:RACK.x+x,z:z+.02,halfX:.06,halfZ:1.31})),...GATE_POST.map((p,i)=>({id:'steward-'+i,x:p.x,z:p.z,halfX:.2,halfZ:.2})),
   ...[-4.7,4.7].map((x,i)=>({id:'kiosk-'+i,x,z:-6.92,halfX:.74,halfZ:.72})),...[-3.2,3.2].map((x,i)=>({id:'arch-'+i,x,z:-6.1,halfX:.1,halfZ:.1}))];
  for(const p of PED_ENTRY_DRAWING){if(p===skip)continue;if(this.state.installed.includes(p.id)){if(p.kind==='ped')result.push(pedEntryRailSolid(p));else result.push(...pedEntryGateSolids(p,this.gatesAngle[p.lane!]));}
   else{const g=this.models.get(p.id)!;if(p.kind==='gate')result.push(...GATE_PARTS.map(k=>gatePartSolid(p.id,k,g,this.gateParts.get(p.id)![k])));else result.push({id:p.id+'-supply',x:g.position.x,z:g.position.z,halfX:1.13,halfZ:.05});}}
  return result;
 }
 private walker(i:number,solids:PedestrianSolid[]){const a=this.crew.actors[i];return {actor:a,gait:this.gait,solids,move:(to:T.Vector3,q:readonly PedestrianSolid[],budget:number)=>this.pedestrians.move(a.root,to,q,budget)};}
 private mate(i:number):PedestrianSolid{const p=this.crew.actors[i].root.position;return {id:'crew-'+i,x:p.x,z:p.z,halfX:.16,halfZ:.16};}
 private carry(piece:EntryPiece,home:boolean):Script{
  const solids=this.solids(piece);if(piece.kind==='ped')return entryCarry({...this.walker(0,[...solids,this.mate(1)]),model:this.models.get(piece.id)!,piece,home});
  const [a,b]=this.crew.actors;return gateBuild({crew:[a,b],gait:this.gait,piece,root:this.models.get(piece.id)!,parts:this.gateParts.get(piece.id)!,home,solids,move:(who,to,q,budget)=>this.pedestrians.move(who.root,to,q,budget),landed:()=>this.audio.play('place')});
 }
 /** Between pieces they wait by whatever is wanted next. */
 private waiting():Script{
  const s=this.state,next=s.phase==='strike'||s.phase==='demo'||s.phase==='ready-strike'||s.phase==='inspect'?pedEntryReturn(s):pedEntryNext(s),q=this.solids();
  return both(entryWalk(this.walker(0,q),next?.kind==='gate'?GATE_REST[0]:CREW_REST,Math.PI/2,[...q,this.mate(1)]),entryWalk(this.walker(1,q),GATE_REST[1],Math.PI/2,q));
 }
 private advanceCrew(dt:number){
  const q=dt*(reduce()?26:1),m=this.move;this.gait.dt=q;
  if(!m){this.rest??=this.waiting();if(this.rest.next(q).done)for(const a of this.crew.actors)this.gait.pose(a);return;}
  if(m.piece.kind==='ped')this.gait.pose(this.crew.actors[1]);
  if(!m.run.next(q).done)return;
  this.state=m.target;this.move=null;this.audio.play(m.reverse?'undo':'place');if(this.state.phase==='complete'){recordPedEntryComplete(this.state);markCrew('Barriers');this.audio.play('complete');}this.sync();
 }
 /** A leaf lies flat against the mesh until its gate is up, and again before it comes apart. */
 private advanceLeaves(dt:number){
  for(const p of PED_ENTRY_DRAWING){if(p.kind!=='gate')continue;const lane=p.lane!,flat=this.state.open[lane]||!this.state.installed.includes(p.id)||this.move?.piece===p,to=flat?FOLDED:0;
   this.gatesAngle[lane]+=T.MathUtils.clamp(to-this.gatesAngle[lane],-dt*2.6,dt*2.6);this.gates.get(lane)?.set({front:this.gatesAngle[lane],rear:-this.gatesAngle[lane],rotor:0});}
 }
 private updateDemo(dt:number){
  for(const lane of [0,1] as const){(this.lamp[lane].material as T.MeshStandardMaterial).color.set(this.state.open[lane]?'#4ad38a':'#e6aa4d');
  }
  if(this.state.phase!=='demo')return;
  this.demoElapsed+=dt;const solids=this.solids();
  for(const lane of [0,1] as const){
   const queue=this.visitors.filter(p=>p.lane===lane),route=ENTRY_ROUTE(lane);
   for(const [index,person] of queue.entries()){
    if(person.done)continue;
    if(!person.visible){
     if(this.demoElapsed<index*(reduce()?.20:.75))continue;
     person.visible=true;person.actor.root.visible=true;this.pedestrians.move(person.actor.root,v(route[0].x,route[0].z),solids,0,true);person.leg=1;
    }
    const p=person.actor.root,before=p.position.clone(),waiting=ENTRY_QUEUE_MARK(lane,index);
    if(person.leg===2){
     const previous=queue[index-1];const clear=!previous||previous.done||previous.leg>=4;
     if(this.state.open[lane]&&this.gatesAngle[lane]>=1.48&&clear)person.leg=3;
     else{person.actor.pose(0,false,0,.04);continue;}
    }
    const goal=person.leg===1?waiting:person.leg===3?route[2]:route[3];
    const arrived=this.pedestrians.move(p,v(goal.x,goal.z),solids,dt*(reduce()?44:2.65));
    const d=p.position.clone().sub(before);if(d.lengthSq()>.00002)p.rotation.y=Math.atan2(d.x,d.z);person.actor.pose(this.time*10+person.index,!!d.lengthSq()&&!reduce(),0,.04);
    if(arrived){
     if(person.leg===1)person.leg=2;
     else if(person.leg===3)person.leg=4;
     else if(person.leg===4){person.done=true;p.visible=false;this.state=pedEntryStep(this.state,{type:'admit',lane}).state;this.sync();}
    }
   }
  }
 }
 private reset(){this.chat.reset();this.state=initialPedEntry();this.issue='';this.selectedBay=null;this.move=null;this.delivery=0;this.delivering=false;this.demoElapsed=0;this.gatesAngle[0]=this.gatesAngle[1]=FOLDED;this.gates.forEach(g=>g.set({front:FOLDED,rear:-FOLDED,rotor:0}));this.positionStock(SHIP_OFFSET);[CREW_REST,GATE_REST[1]].forEach((p,i)=>{const a=this.crew.actors[i];this.pedestrians.move(a.root,p,this.solids(),0,true);a.root.rotation.y=Math.PI/2;});this.stewards.actors.forEach(a=>a.pose(0,false,0,0));this.rest=null;this.visitors.forEach(p=>{p.visible=false;p.done=false;p.leg=0;p.actor.root.visible=false;});this.lastUI='';this.dragPointer=null;this.ghost.visible=false;this.sync();}
 private sync(){
  const s=this.state,total=PED_ENTRY_DRAWING.length,next=pedEntryNext(s),ret=pedEntryReturn(s);
  this.root.dataset.phase=this.delivering?'delivery-moving':this.move?'carry':s.phase;this.root.dataset.placed=String(s.installed.length);this.root.dataset.returned=String(s.phase==='strike'||s.phase==='complete'?total-s.installed.length:0);this.root.dataset.gateOpen=s.open.join(',');this.root.dataset.laneCounts=s.admitted.join(',');this.root.dataset.gateArt='articulated-lineup';this.root.dataset.planBay=next?.id??'';this.root.dataset.orientation=s.orientation;
  const button=(text:string,key:string,attrs='')=>'<button type="button" data-pe="'+key+'" '+attrs+'>'+text+'</button>';
  let html='',note='',count='',status=this.issue;
  if(this.delivering){count='DELIVERY · SUPPLY MOVING IN';note='The counted Ped stack and the parts of two gates move into their supply bays.';}
  else if(this.move){count=this.move.reverse?'RETURNING KIT':'CREW CARRY';note=this.move.piece.kind==='gate'?this.move.reverse?'Two crew taking the gate apart: handrail, mesh side, then the floor.':'Two crew putting the gate together: floor, mesh side, then the handrail.':'Solo crew taking one Ped barrier along the drawing.';}
  else if(s.phase==='delivery'){count='DELIVERY READY';note='Receive 9 galvanised Peds and 2 line-up gates.';html=button('Receive the counted kit','delivery');}
  else if(s.phase==='build'){count=s.installed.length+' / '+total+' PIECES FITTED';note=next?.label??'';if(!s.selected){html=button('Pick up '+(next?.kind==='gate'?'the gate parts':'one Ped barrier'),'pick');status||='Read the next numbered bay on the drawing.';}else{
    html=button('Access route','bay','data-id="access" aria-pressed="'+(this.selectedBay==='access')+'"')+button('Marked bay '+(next?.kind==='gate'?next.lane===0?'A':'B':s.installed.length+1),'bay','data-id="'+next!.id+'" aria-pressed="'+(this.selectedBay===next?.id)+'"')+button(s.orientation==='along'?'Along drawing ✓':'Turn to drawing ↻','turn')+button('Fit to drawing','fit')+button('Cancel','cancel');status||='Turn to match, then drag to the marker or use the drawing bay buttons.';}}
  else if(s.phase==='inspect'){count='DRAWING COMPLETE · CHECK';note='Both gates are fitted to the two queue lanes.';html=button('Fill the open route','inspect','data-correct="no"')+button('Both gate mouths clear','inspect','data-correct="yes"');}
  else if(s.phase==='demo'){count='STEWARD GATE DEMO';note='Lane A '+s.admitted[0]+'/3 · Lane B '+s.admitted[1]+'/3 guests passed';for(const lane of [0,1] as const){const name=lane===0?'A':'B';if(s.demonstrated[lane])html+=button('Lane '+name+' demo done','done','disabled');else if(!s.open[lane])html+=button('Open lane '+name,'open','data-lane="'+lane+'"');else html+=button('Close lane '+name,'close','data-lane="'+lane+'" '+(s.admitted[lane]===ENTRY_DEMO_GUESTS?'':'disabled'));}status||='Stewards operate the two gates; guests only pass an open gate.';}
  else if(s.phase==='ready-strike'){count='DEMO COMPLETE · GATES CLOSING';note='Six people through; the lanes are clear.';html=button('Begin reverse get-out','begin-strike',this.gatesAngle.some(x=>x>.04)?'disabled':'');}
  else if(s.phase==='strike'){count=(total-s.installed.length)+' / '+total+' RETURNED';note='Return the marked piece to its delivery bay.';html=button('Leave in route','return','data-id="wrong"')+button('Return '+(ret?.kind==='gate'?'gate '+(ret.lane===0?'A':'B'):'Ped barrier'),'return','data-id="'+ret?.id+'"');}
  else{count='SPECIALIST COMPLETE';note='All 9 Peds and both gates returned. Entry-lane specialist recorded.';html=button('Play again','replay');}
  this.counter.textContent=count;this.note.textContent=note;this.status.textContent=status;
  if(html!==this.lastUI){this.lastUI=html;this.action.innerHTML=html;}
  this.guide.visible=s.phase==='build'&&s.selected&&!this.move;if(next&&this.guide.visible){this.guide.position.copy(position(next));this.guide.rotation.y=next.kind==='ped'?next.yaw-Math.PI/2:0;}
  this.projectTarget();this.pedestrians.publish(this.root);
 }
 private frame(){
  const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;const a=w/h;
  const focus=this.closeView?(this.move?this.models.get(this.move.piece.id)!.position:this.state.phase==='demo'||this.state.phase==='ready-strike'?v(0,-2.8,.5):this.crew.actors[0].root.position).clone():v(0,-.12,.55);
  focus.y=.6;this.camera.position.copy(focus).add(this.closeView?new T.Vector3(3.5,7,7):a<.95?new T.Vector3(.8,15,8):new T.Vector3(7,13,14));this.camera.lookAt(focus);
  const hh=this.closeView?Math.max(3.4,2.6/a):Math.max(7.7,8.0/a),hw=hh*a;Object.assign(this.camera,{left:-hw,right:hw,top:hh,bottom:-hh});this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();this.projectTarget();
 }
 private projectTarget(){const next=pedEntryNext(this.state);if(!next)return;const q=position(next).project(this.camera);this.view.dataset.targetX=String((q.x*.5+.5)*this.view.clientWidth);this.view.dataset.targetY=String((.5-q.y*.5)*this.view.clientHeight);}
 private resize(){const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));this.renderer.setSize(w,h,false);this.frame();const footer=this.root.querySelector('.bc-footer')!.getBoundingClientRect().height,controls=this.root.querySelector('.bc-challenge')!.getBoundingClientRect().height;document.documentElement.style.setProperty('--bc-caption-offset',String(Math.round(footer+controls))+'px');this.renderer.render(this.scene,this.camera);}
 update(dt:number){
  if(this.dead)return;inSteps(dt,d=>this.advance(d));if(this.dead)return;
  this.root.dataset.gateAngles=this.gatesAngle.map(a=>a.toFixed(3)).join(',');this.root.dataset.guestVisible=String(this.visitors.filter(p=>p.actor.root.visible).length);this.root.dataset.guestInGate=String(this.visitors.filter(p=>p.actor.root.visible&&Math.abs(p.actor.root.position.z-ENTRY_GATE_Z)<1.15).length);this.root.dataset.moving=String(!!this.move);this.pedestrians.publish(this.root);
  this.cast.update(dt);if(this.closeView)this.frame();this.renderer.render(this.scene,this.camera);this.root.dataset.rendered='true';
 }
 private advance(dt:number){
  this.time+=dt;
  if(this.delivering){this.delivery=Math.min(1,this.delivery+dt*(reduce()?8:.85));this.positionStock(SHIP_OFFSET*(1-this.delivery));if(this.delivery===1){this.delivering=false;this.state=pedEntryStep(this.state,{type:'delivery'}).state;this.sync();}}
  this.advanceCrew(dt);this.advanceLeaves(dt);
  if(this.state.phase==='demo'||this.state.phase==='ready-strike'){this.updateDemo(dt);if(this.state.phase==='ready-strike')this.sync();}
  return !this.dead;
 }
 destroy(){this.dead=true;this.chat.destroy();this.controller.abort();this.observer.disconnect();this.audio.stopVoice();this.cast.dispose();this.crew.dispose();this.stewards.dispose();this.publicCrew.forEach(c=>c.dispose());this.sharedModels.forEach(g=>{g.removeFromParent();g.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});});document.documentElement.style.removeProperty('--bc-caption-offset');const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>();this.scene.traverse(o=>{if(o instanceof T.Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});for(const g of geometries)g.dispose();for(const m of materials){if(m instanceof T.MeshBasicMaterial)m.map?.dispose();m.dispose();}this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();}
}

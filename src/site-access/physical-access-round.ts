import '../barrier/barrier-shift.css';
import {siteLit} from '../render/day-look/site-lit';
import {inSteps} from '../plant/picture-time';
import * as T from 'three';
import {welded} from '../render/scene-performance';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import type {AudioEngine} from '../game/audio';
import {DriveControls} from '../plant/drive-controls';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {rollingWheels} from '../site-service/rolling-wheels';
import {buildEventYard,loadYardDressing,yardLight,type EventYard} from '../site-service/event-yard';
import type {ViewBox} from '../site-service/site-view';
import {physicalCartFrame} from './physical-cart-camera';
import {disposePlantTree} from '../plant/native-plant';
import {KIT_MODEL_URLS} from '../truss/kit-bench';
import {markCrew} from '../venues/creative-career';
import {recordSiteShift} from './site-progression';
import {cube,sign} from './crew-view';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewTemplate} from '../render/crew-skin';
import {YardHand} from '../site-service/small-crew';
import {CrewView,type Block} from '../site-service/crew-view';
import {setTail,tailBoard} from './cart-tail';
import {CRATES,HANDLE,HANDOFF,cartSolids,CrewHandoff,bedPose,slotPose,waitPose,parked,type CrateId,type Stock} from './site-access-handoff';
import {APRON,OBSTACLE,WORK,CartDrive,freshStock,readPhysicalSave,writePhysicalSave,stockOnBed,siteCount,terminal,resultStars,transferAllowed,type WorkId,type Snapshot,type Transfer} from './physical-cart-state';
import '../barrier/pit-team-shift.css';
import './physical-access-round.css';
import {JobQuality} from '../render/job-quality';
const H=HANDOFF, IDS=Object.keys(WORK) as WorkId[], V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z), Y=V(0,1,0);
/** Who waits at which bay: depot, signs, clamps. */
export const WHO=['sam','lee','terry'] as const;
const label=(id:CrateId)=>id==='signs'?'Exit signs':'Fence clamps';
const yard:EventYard={name:'Site Access delivery yard',ground:[{w:90,d:90,top:-.018,x:0,z:0,kind:'grass',tint:'#b9c9a2'},{w:30,d:38,top:0,x:0,z:0,kind:'track',tint:'#b7bbb4',tile:5}],lines:[[.08,38,-14.94,0],[.08,38,14.94,0],[30,.08,0,-18.94],[30,.08,0,18.94]],
 venue:{x:28,z:-12,id:'site-access-cart-yard',name:'Service yard',profile:'service',accent:'#50758a'},trees:{x:0,w:68,l:68,seed:37,gap:{x:0,z:-34}},light:{x:0,z:0,reach:22},
 props:[['cabin',-20,0,-10,Math.PI/2],['van',20,0,9,0],['fire',-17,0,-11,0],['bin',-17,0,-12,0],['barrier',-17,0,3,Math.PI/2],['barrier',-17,0,5.4,Math.PI/2]],
 wear:{x:0,z:0,w:30,d:38,drain:[-12,11,3],walkway:[-18,0,2,12],tracks:[[[0,-13],[3,-7],[8,-2],[8,12]],[[0,-13],[-3,-7],[-8,-2],[-8,12]]],stains:[[0,-13,.5,.35],[8,12,.4,.3],[-8,12,.4,.3]]}};
const marks=IDS.map(id=>({...WORK[id],w:2.55,d:3.9,name:id==='depot'?'DEPOT':id.toUpperCase()}));
export function makeStock(id:CrateId){
 const g=new T.Group();g.name='stock-'+id;cube(g,[.52,.32,.43],[0,.16,0],id==='signs'?0xd7a444:0x8b9da4);
 for(const x of [-.16,.16])cube(g,[.04,.325,.44],[x,.1625,0],0x252c35);
 // An upright handle on each end.
 for(const m of [-1,1]){cube(g,[.03,.2,.03],[m*HANDLE.x,HANDLE.y,HANDLE.z],0x252c35);for(const y of [-.085,.085])cube(g,[.055,.03,.03],[m*(HANDLE.x-.02),HANDLE.y+y,HANDLE.z],0x252c35);}
 sign(g,id.toUpperCase(),'#203040','#ffffff',.40,.105,[0,.19,-.222]).rotation.y=Math.PI;
 sign(g,id.toUpperCase(),'#203040','#ffffff',.40,.105,[0,.19,.222]);
 return g;
}
function makeYardScene(scene:T.Scene){
 scene.add(welded(buildEventYard(yard,marks)));
 const o=OBSTACLE;cube(scene,[o.hx*2,.14,o.hz*2],[o.x,.07,o.z],0x696768);
 for(const x of [-1.15,0,1.15])for(const z of [o.z-1.25,o.z+.1,o.z+1.35]){
  cube(scene,[.83,.84,1.05],[x,.56,z],0x354553,.15);
  for(const a of [-.36,.36])cube(scene,[.045,.85,1.065],[x+a,.56,z],0xb9c6ca,.5);
 }
 for(const z of [o.z-o.hz+.08,o.z+o.hz-.08]){
  cube(scene,[o.hx*2,.14,.12],[0,.90,z],0xf28b2c);
  for(const x of [-1.47,0,1.47])cube(scene,[.12,.94,.13],[x,.48,z],0xe58132);
 }
 sign(scene,'KIT BLOCKED','#993e24','#fff7e1',2.2,.44,[0,1.12,o.z-o.hz],false);
 for(const id of IDS){const w=WORK[id],t=H.table,tx=w.x+t.x,tz=w.z+t.z;
  cube(scene,[t.hx*2,.07,t.hz*2],[tx,H.top-.035,tz],0xabb7bb,.55);
  for(const x of [-.23,.23])for(const z of [-.66,.66])cube(scene,[.07,H.top-.07,.07],[tx+x,(H.top-.07)/2,tz+z],0x4a5562,.4);
  const txt=sign(scene,id==='depot'?'COLLECT HERE':id.toUpperCase(),'#173c42','#ffffff',.62,.24,[tx,.45,tz-.82]);txt.rotation.y=Math.PI;
  cube(scene,[.11,.008,.75],[w.x,.014,w.z+1.15],0xf3d46b);
  for(const side of [-1,1]){const m=cube(scene,[.11,.008,.44],[w.x+side*.14,.014,w.z+1.46],0xf3d46b);m.rotation.y=-side*.68;}
 }
 for(const x of [-15.2,15.2])for(let z=-18;z<=18;z+=3){cube(scene,[.13,.95,.13],[x,.475,z],0xe5d49f);cube(scene,[.07,.065,2.94],[x,.64,z],0xb3a469);}
 for(const z of [-19.2,19.2])for(let x=-14;x<=14;x+=2.8){cube(scene,[.13,.95,.13],[x,.475,z],0xe5d49f);cube(scene,[2.74,.065,.07],[x,.64,z],0xb3a469);}
}
export class PhysicalAccessRound{
 readonly root:HTMLElement;
 private scene=new T.Scene();private view:HTMLElement;private renderer:T.WebGLRenderer;private camera=new T.PerspectiveCamera(50,1,.06,180);
 private abort=new AbortController();private observer:ResizeObserver;private controls:DriveControls;
 private cart:T.Group;private wheels:T.Group[];private rolls:T.Group[]=[];private drive:CartDrive;
 private crates:Record<CrateId,T.Group>;private crews=IDS.map(()=>makeMojoCrew('crew',1));private cast:CrewCast;private hands:YardHand[];private tail:T.Group;private crewView=new CrewView(-Math.PI*.75);private gone=0;
 private stock:Stock;private mistakes=0;private complete=false;private active:CrewHandoff|null=null;private activeWork:WorkId|null=null;private activeTask:Transfer|null=null;
 private savedTimer=0;private contactLatch=false;private dead=false;private overview=false;private direction=1;private note='Collect one crate at the depot, follow the open route and return.';
 private engine:ReturnType<AudioEngine['startYardLoop']>|null=null;
 constructor(host:HTMLElement,private audio:AudioEngine,private exit:()=>void,private back:()=>void,cart:T.Group,dressing:T.Group,people:readonly (CrewTemplate|null)[]){
  this.cast=new CrewCast(audio);IDS.forEach((_,i)=>this.cast.add(WHO[i],this.crews[i].actors[0],people[i]));this.hands=this.wire();
  const saved=readPhysicalSave();this.drive=new CartDrive(saved?.cart);this.drive.distance=saved?.distance??0;this.stock=saved?.stock??freshStock();this.mistakes=saved?.mistakes??0;this.complete=saved?.complete??false;if(saved)this.note=this.complete?'Both original crates delivered; empty cart returned and parked.':stockOnBed(this.stock)?'Cargo on cart. Drive to its labelled bay.':siteCount(this.stock)===2?'Both crates delivered. Return to depot.':'Carry on from where you left off.';
  this.root=document.createElement('section');this.root.className='bc-shift rp-shift sc-shift physical-access-round';
  this.root.innerHTML='<header class="bc-head sc-head"><div><small>LOAD OUT / SITE ACCESS CREW</small><h2>The Delivery Round · 3D</h2></div><div class="sc-head-actions"><button data-pt="view">View</button><button data-pt="shifts">Shifts</button><button data-pt="exit">Back</button></div></header><div class="bc-view rp-view physical-cart-view"><div class="physical-cart-markers" aria-hidden="true"><span data-bay="depot">DEPOT</span><span data-bay="signs">SIGNS</span><span data-bay="clamps">CLAMPS</span></div><div class="rp-plan"><small data-cart-target></small><strong data-cart-state></strong></div></div><footer class="bc-footer sc-footer"><div class="bc-brief"><small data-cart-result></small><p data-cart-note aria-live="polite"></p></div><div class="physical-cart-console"><div class="pt-stick" role="group" aria-label="Drag to drive and steer, or use W A S D"><i>▲</i><i>▼</i><i>◀</i><i>▶</i><b></b></div><div class="physical-cart-buttons"><button data-pt="creep" aria-pressed="false">Creep</button><button data-pt="load-signs">Load signs</button><button data-pt="load-clamps">Load clamps</button><button data-pt="unload">Deliver cargo</button><button data-pt="restart" hidden>Play again</button><button data-pt="recover" hidden>Save checkpoint &amp; return</button></div></div></footer>';
  this.view=this.root.querySelector('.physical-cart-view')!;
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'outdoors',{throws:true});this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
  yardLight(this.scene,yard.light,this.renderer);this.quality=new JobQuality('access-round',this.renderer,this.scene,1.5,()=>this.resize());makeYardScene(this.scene);this.scene.add(welded(dressing));
  this.cart=cart;this.cart.name='site-utility-cart';this.tail=tailBoard(cart);this.wheels=rollingWheels(cart,{rear:{z:-.91,r:.33,x:[.4875,.7725]},front:{z:.91,r:.33,x:[.4875,.7725]}});
  if(this.wheels.length!==4||this.wheels.some(w=>!w.children.length))throw Error('Cart wheels did not separate.');
  for(const w of this.wheels){const roll=new T.Group();for(const child of [...w.children])roll.add(child);w.add(roll);this.rolls.push(roll);}
  this.crates={signs:makeStock('signs'),clamps:makeStock('clamps')};
  this.scene.add(cart,...Object.values(this.crates));IDS.forEach((id,i)=>{const actor=this.crews[i].actors[0],w=waitPose(WORK[id]);actor.root.position.set(w.x,0,w.z);actor.root.rotation.y=w.heading;this.scene.add(actor.root);this.hands[i].hands();});
  for(const object of [cart,...Object.values(this.crates)])object.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});
  this.syncCart();this.placeStock();
  this.renderer.domElement.setAttribute('aria-label','Site Access 3D cart gameplay');this.view.prepend(this.renderer.domElement);host.append(this.root);
  this.controls=new DriveControls(this.root,this.view,this.renderer.domElement,this.abort.signal,{driving:()=>!this.dead&&!this.complete&&!this.active,manual:()=>this.audioOn(),press:(act)=>this.press(act),escape:()=>this.leave(false),leaving:()=>{this.drive.stop();this.save();this.audioOff();}});
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);this.resize();this.publish();
  void this.audio.preloadYard(['machine.diesel_idle','kit.pallet_1']);
 }
 private q<TEl extends HTMLElement=HTMLElement>(s:string){return this.root.querySelector<TEl>(s)!;}
 private wire(){return IDS.map((_,i)=>{const h=new YardHand(this.crews[i].actors[0],()=>this.cast.skin(WHO[i]),()=>this.active?.ground??[]);h.pace=1.22;return h;});}
 private syncCart(){const p=this.drive.pose;this.cart.position.set(p.x,0,p.z);this.cart.rotation.y=p.heading;
  // Exact measured rib top .859 with model root y=0.
  this.wheels.forEach((w,i)=>{w.rotation.y=i>=2?p.steer*.57:0;this.rolls[i].rotation.x=p.roll;});this.cart.updateMatrixWorld(true);}
 /** The tail board stays down until there is something on the cart. */
 private placeStock(){setTail(this.tail,stockOnBed(this.stock)?0:1);for(const id of CRATES){const g=this.crates[id],where=this.stock[id];this.scene.attach(g);
  if(where==='bed'){const q=bedPose(this.drive.pose);g.position.set(q.x,H.bed,q.z);g.rotation.y=q.heading;g.updateMatrixWorld(true);this.cart.attach(g);}
  else{const q=slotPose(WORK[where==='site'?id:'depot'],id);g.position.set(q.x,H.top,q.z);g.rotation.y=q.heading;g.updateMatrixWorld(true);}
 }}
 private snapshot():Snapshot{const p=this.drive.pose;return{version:1,cart:{...p,speed:0,steer:0},stock:this.active?.checkpoint()??{...this.stock},distance:this.drive.distance,mistakes:this.mistakes,complete:this.complete};}
 private save(){writePhysicalSave(this.snapshot());}
 private audioOn(){if(this.dead||this.complete||this.active)return;if(!this.engine)this.engine=this.audio.startYardLoop('machine.diesel_idle',{volume:.12,fadeIn:.2});}
 private audioOff(){this.engine?.stop(.18);this.engine=null;}
 private error(message:string){this.note=message;this.mistakes++;this.audio.play('invalid');this.save();this.publish();}
 private workAt():WorkId{return [...IDS].sort((a,b)=>Math.hypot(this.drive.pose.x-WORK[a].x,this.drive.pose.z-WORK[a].z)-Math.hypot(this.drive.pose.x-WORK[b].x,this.drive.pose.z-WORK[b].z))[0]!;}
 private begin(t:Transfer){
  if(this.active||this.complete)return;const invalid=transferAllowed(this.stock,this.drive.pose,t);if(invalid){this.error(invalid);return;}
  this.controls.clear();this.drive.stop();this.audioOff();this.syncCart();
  const crate=this.crates[t.id];this.scene.attach(crate);crate.updateMatrixWorld(true);
  const handoff=new CrewHandoff(this.hands[IDS.indexOf(t.work)],this.crates,this.cart,this.tail,this.stock);
  this.active=handoff;if(!handoff.begin({...t,cart:{...this.drive.pose},work:WORK[t.work]})){this.active=null;this.placeStock();this.error('The crew could not set that down properly.');return;}
  this.activeWork=t.work;this.activeTask=t;this.crewView=new CrewView(-Math.PI*.75);this.note='Crew handling '+label(t.id)+' · cart locked';this.save();this.publish();
 }
 private settle(){const h=this.active;if(!h||h.busy||h.phase==='blocked')return;this.stock=h.checkpoint();this.active=null;this.activeWork=this.activeTask=null;this.placeStock();void this.audio.playYard(siteCount(this.stock)%2?'kit.pallet_2':'kit.pallet_1',{volume:.7});this.note=stockOnBed(this.stock)?'Cargo on cart. Drive to its labelled bay.':siteCount(this.stock)===2?'Both crates delivered. Return the empty cart to the depot.':'Cargo checked in. Return to the depot for the other crate.';this.save();this.publish();}
 private completeIfReady(){if(this.complete||this.active||!terminal(this.stock,this.drive.pose)||this.drive.distance<96)return;this.complete=true;this.drive.stop();this.controls.clear();this.audioOff();recordSiteShift('delivery',resultStars(this.mistakes));markCrew('Site access');this.audio.play('complete');this.note='Both original crates delivered; empty cart returned and parked.';this.save();this.publish();}
 private press(act:string){
  if(act==='view'){this.overview=!this.overview;this.controls.resetLook();this.publish();return;}
  if(act==='shifts'||act==='exit'){this.leave(act==='shifts');return;}
  if(act==='recover'&&this.active?.phase==='blocked'){this.leave(true);return;}
  if(act==='restart'&&this.complete){this.stock=freshStock();this.drive=new CartDrive();this.mistakes=0;this.complete=false;this.contactLatch=false;this.syncCart();this.placeStock();this.note='New delivery round.';this.save();this.publish();return;}
  if(this.active||this.complete)return;
  if(act==='creep'){this.controls.creep=!this.controls.creep;this.publish();return;}
  if(act==='horn'){void this.audio.playYard('machine.van_horn',{volume:.7,dedupeMs:400});return;}
  if(act==='load-signs'||act==='load-clamps'){this.begin({kind:'load',id:act==='load-signs'?'signs':'clamps',work:this.workAt()});return;}
  if(act==='unload'){const id=stockOnBed(this.stock);if(!id){this.error('No cargo on the cart.');return;}this.begin({kind:'unload',id,work:this.workAt()});}
 }
 private leave(shifts:boolean){this.controls.clear();this.drive.stop();this.save();this.audioOff();if(shifts)this.back();else this.exit();}
 private quality:JobQuality;
 private resize(){const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(this.quality.ratio);this.renderer.setSize(w,h,false);}
 /** What can stand between the camera and whoever is at work. */
 private blocks():Block[]{const w=this.activeWork;return w?[...cartSolids(this.drive.pose).map(s=>({x:s.x,z:s.z,halfX:s.hx,halfZ:s.hz,yaw:s.yaw,height:s.y1})),{x:WORK[w].x+H.table.x,z:WORK[w].z+H.table.z,halfX:H.table.hx,halfZ:H.table.hz,height:H.top}]:[];}
 /** Close on whoever has the crate. */
 private cameraFrame(dt:number){const w=this.activeWork,t=this.activeTask;if(!w||!t)return;const a=this.crews[IDS.indexOf(w)].actors[0].root,c=this.crates[t.id].getWorldPosition(V(0,0,0)),p=this.drive.pose,stand={x:p.x+Math.sin(p.heading)*H.behind,z:p.z+Math.cos(p.heading)*H.behind},mark={x:WORK[w].x+H.mark,z:slotPose(WORK[w],t.id).z};
  const work:ViewBox[]=[[c.x,c.z,.36,.36,c.y+H.crate.h]];this.crewView.frame(this.camera,dt,{people:[{x:a.position.x,z:a.position.z,yaw:a.rotation.y}],work:work.filter(([x,z])=>Math.hypot(x-a.position.x,z-a.position.z)<1.4),blocks:this.blocks(),soon:[stand,mark]},null);}
 private viewCamera(dt=0){const p=this.drive.pose,h=p.heading,abs=Math.abs;let boxes:ViewBox[],offset:T.Vector3;
  if(this.overview){boxes=[[0,0,APRON.halfX,APRON.maxZ,2.1]];offset=V(15,40,-31);}
  else{const cart:ViewBox=[p.x,p.z,abs(Math.cos(h))*.815+abs(Math.sin(h))*1.60,abs(Math.sin(h))*.815+abs(Math.cos(h))*1.60,2.0];
   const nearby=this.workAt(),station=WORK[nearby],table=(id:WorkId):ViewBox=>[WORK[id].x+H.table.x,WORK[id].z+H.table.z,H.table.hx,H.table.hz,H.top+H.crate.h];
   if(Math.abs(p.speed)<.15&&Math.hypot(p.x-station.x,p.z-station.z)<3){const c=waitPose(station);boxes=[cart,table(nearby),[c.x,c.z,.35,.35,1.84]];offset=V(-4.8,6.8,-7.8*this.direction).applyAxisAngle(Y,h);}
   else{boxes=[cart,[p.x+Math.sin(h)*5*this.direction,p.z+Math.cos(h)*5*this.direction,1.3,1.3,.8]];offset=V(3.8,7.2,-8.2*this.direction).applyAxisAngle(Y,h);}
   offset.applyAxisAngle(Y,this.controls.look.yaw);}
  const frame=physicalCartFrame(boxes,offset,this.camera.fov,this.camera.aspect,this.overview);if(this.activeWork&&!this.overview)this.cameraFrame(dt);else{this.camera.position.copy(frame.eye);this.camera.lookAt(frame.focus);}this.camera.updateMatrixWorld(true);
  if(this.scene.fog instanceof T.Fog){this.scene.fog.near=frame.fogNear;this.scene.fog.far=frame.fogFar;}
  const target=stockOnBed(this.active?.checkpoint()??this.stock)??'depot',near=this.workAt();
  for(const id of IDS){const w=WORK[id],label=this.q<HTMLElement>('[data-bay='+id+']'),screen=V(w.x,.15,w.z+2.25).project(this.camera),visible=!this.active&&(this.overview||id===target||id===near)&&screen.z>-1&&screen.z<1&&Math.abs(screen.x)<.9&&Math.abs(screen.y)<.82;label.hidden=!visible;if(visible){label.style.left=(screen.x+1)*50+'%';label.style.top=(1-screen.y)*50+'%';}}
 }
 private publish(){
  const p=this.drive.pose,s=this.active?.checkpoint()??this.stock,loaded=stockOnBed(s),phase=this.complete?'ready':this.active?.phase==='blocked'?'blocked':this.active?'handoff':'drive';
  Object.assign(this.root.dataset,{job:'delivery',mode:'physical',phase,returned:String(siteCount(s)),errors:String(this.mistakes),cargo:loaded??'',stock:JSON.stringify(s),cartX:p.x.toFixed(4),cartZ:p.z.toFixed(4),heading:p.heading.toFixed(5),speed:p.speed.toFixed(4),distance:this.drive.distance.toFixed(3),parked:String(parked(p,WORK[this.workAt()])),handoff:this.active?.phase??'idle',task:this.activeWork?this.hands[IDS.indexOf(this.activeWork)].note:'',crew3d:WHO.filter(w=>this.cast.skin(w)).join(),handError:Math.max(...this.hands.map(h=>h.maxHandError)).toFixed(6),view:this.overview?'overview':'travel'});
  const goal=WORK[loaded??'depot'],distance=Math.hypot(p.x-goal.x,p.z-goal.z);this.q('[data-cart-target]').textContent=this.complete?'DELIVERY COMPLETE':(loaded?'DESTINATION · '+loaded.toUpperCase():siteCount(s)===2?'RETURN TO DEPOT':'COLLECT AT DEPOT')+' · '+distance.toFixed(0)+'m';
  this.q('[data-cart-state]').textContent=this.active?'CREW HANDOFF · CART LOCKED':(p.speed>.03?'FWD ':p.speed<-.03?'REV ':'STOP ')+Math.abs(p.speed).toFixed(1)+' m/s';
  this.q('[data-cart-result]').textContent=siteCount(s)+'/2 KIT DELIVERED · '+this.drive.distance.toFixed(1)+'m · '+this.mistakes+' MISTAKES'+(this.complete?' · '+resultStars(this.mistakes)+'/3 ★':'');
  const note=this.active?.phase==='blocked'?'Crew stopped: '+this.active.reason+'. Save and reopen the settled checkpoint.':this.note;
  const text=this.q('[data-cart-note]');if(text.textContent!==note)text.textContent=note;
  this.q<HTMLButtonElement>('[data-pt=creep]').setAttribute('aria-pressed',String(this.controls.creep));
  for(const act of ['creep','load-signs','load-clamps','unload']){const b=this.q<HTMLButtonElement>('[data-pt='+act+']');b.hidden=this.complete;b.disabled=!!this.active;}
  this.q<HTMLButtonElement>('[data-pt=restart]').hidden=!this.complete;this.q<HTMLButtonElement>('[data-pt=recover]').hidden=this.active?.phase!=='blocked';
  this.q<HTMLElement>('.pt-stick').classList.toggle('locked',!!this.active||this.complete);
 }
 /** Everything but the picture, in small steps, with the stick held for each of them. */
 private advance(dt:number){
  if(this.active){this.active.tick(dt);if(this.active.phase==='blocked'){this.drive.stop();this.controls.clear();}else if(!this.active.busy)this.settle();}
  else if(!this.complete){const u=this.controls.read(),travel=this.drive.step(u,dt);if(this.drive.pose.speed<-.03)this.direction=-1;else if(this.drive.pose.speed>.03)this.direction=1;
   if(this.drive.blocked){this.note='Blocked by '+this.drive.blocked+'. Choose another clear route.';if(!this.contactLatch){this.contactLatch=true;this.error(this.note);}}
   else if(Math.abs(u.throttle)<.05||travel>.015)this.contactLatch=false;this.syncCart();this.completeIfReady();
   if(travel>.001)this.audioOn();if(this.engine)this.engine.setVolume(.09+.28*Math.min(1,Math.abs(this.drive.pose.speed)/3.3));}
  return !this.dead;
 }
 update(dt:number){if(this.dead)return;
  this.gone=inSteps(dt,d=>this.advance(d),()=>{if(this.active)return false;const u=this.controls.read();return Math.hypot(u.throttle,u.steer)>.05&&'steering';});if(this.dead)return;
  this.savedTimer+=dt;if(this.savedTimer>=1){this.savedTimer=0;this.save();}
  this.publish();this.viewCamera(dt);this.cast.update(dt,this.camera,this.renderer.domElement.height,this.gone);for(const h of this.hands)h.fists();this.quality.frame();this.renderer.render(this.scene,this.camera);
 }
 destroy(){if(this.dead)return;this.dead=true;this.save();this.audioOff();this.abort.abort();this.observer.disconnect();this.cast.dispose();for(const c of this.crews)c.dispose();this.quality.end();this.scene.environment?.dispose();disposePlantTree(this.scene);this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();}
}
export async function openPhysicalAccessRound(host:HTMLElement,audio:AudioEngine,exit:()=>void,back:()=>void){
 const people=WHO.map(w=>loadCrewSkin(w)),cart=(await new GLTFLoader().loadAsync(KIT_MODEL_URLS['site-utility-cart'])).scene;
 let dressing:T.Group|undefined;
 try{dressing=await loadYardDressing(yard);return new PhysicalAccessRound(host,audio,exit,back,cart,dressing,await Promise.all(people));}
 catch(e){disposePlantTree(cart);if(dressing)disposePlantTree(dressing);throw e;}
}


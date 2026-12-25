import * as T from 'three';
import {kitModel,loadKitModels} from '../truss/kit-models';
import {buildForklift,buildFlatbed} from '../forklift/forklift-rigs';
import {FORKLIFTS,FLATBEDS} from '../forklift/forklift-data';
import {BATCHES,SEGMENTS,type Action,type ExteriorState} from './exterior-plan';
import {ARENA,ARENA_GAP,CREW,CROSSING_HALF,CROSSING_X,FENCES,GATE,GUESTS,LANE,PANEL_WIDTH,PORTICO_SOLIDS,SHELTER,SITES,STATION,padCentre,rackSlot,type Site} from './exterior-layout';
import {ExteriorSim} from './exterior-sim';
import {PeopleBatch} from './exterior-people';

export const preloadExterior=()=>loadKitModels(['review-ped-barrier']);
const colours=[0x5bb5f6,0xffba51,0xc6d8e2];
type Part=[number,number,number,number,number,number];
/** Open stillage frame: skids leave a real pocket for the forks. */
const FRAME:Part[]=[[0,.155,0,2.34,.05,.95],[-.98,.07,0,.12,.14,.95],[.98,.07,0,.12,.14,.95],...[-1,1].flatMap(x=>[-1,1].map((z):Part=>[x*1.19,.62,z*.44,.06,.98,.06])),[-1.19,1.09,0,.06,.06,.9],[1.19,1.09,0,.06,.06,.9]];
const VIEW=new T.Vector3(9,19,21).normalize(),TILT=VIEW.y;
/** Fictional diorama that only draws ExteriorSim; nothing here moves by itself. */
export class ExteriorScene{
 readonly root=document.createElement('div');readonly sim:ExteriorSim;pace=1;whole=false;
 private scene=new T.Scene();private camera=new T.OrthographicCamera(-1,1,1,-1,.1,260);
 private renderer=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});
 private room=new T.Group();private markers=new Map<string,T.Mesh>();private panels:{local:T.Matrix4;batch:T.InstancedMesh}[]=[];private frames:T.InstancedMesh;
 private truck=buildFlatbed(FLATBEDS.dropside35);private door=new T.Group();private forks:Record<Site,ReturnType<typeof buildForklift>>={yard:buildForklift(FORKLIFTS[0]),bay:buildForklift(FORKLIFTS[0])};private carriage=0;
 private crew=new PeopleBatch(CREW+1,true);private public=new PeopleBatch(GUESTS+2,false);private bike=new T.Group();
 private ownedGeo=new Set<T.BufferGeometry>();private ownedMat=new Set<T.Material>();
 private observer:ResizeObserver;private frame=0;private resizing=0;private last=0;private destroyed=false;private reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;private view={x:-24,z:0,w:25,d:21};private snap=true;private assist=1;private held=false;private wasBusy=false;private label='';private published=0;
 constructor(state:ExteriorState,private changed:()=>void){
  this.sim=new ExteriorSim(state);
  this.root.className='sx-scene';this.root.dataset.testid='stadium-exterior-scene';
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));this.renderer.setClearColor(0x253e55);this.renderer.outputColorSpace=T.SRGBColorSpace;this.root.append(this.renderer.domElement);
  this.renderer.domElement.setAttribute('aria-label','Fictional stadium and station game board');
  this.scene.add(this.room,new T.HemisphereLight(0xf1f5ff,0x526779,2.2));const sun=new T.DirectionalLight(0xffefc8,2.1);sun.position.set(-20,44,24);this.scene.add(sun);
  this.buildGround();this.buildBuildings();this.buildFences();
  this.scene.add(this.truck.root,this.forks.yard.root,this.forks.bay.root,this.crew.group,this.public.group,this.bike);this.carriage=this.forks.yard.carriage.position.y;
  // Hinged nearside cab door over a dark opening, so the banksman visibly climbs out.
  const opening=this.box(-1.075,1.72,3.86,.03,1.56,.94,0x15202b);this.truck.root.add(opening);this.door.position.set(-1.11,0,4.34);this.truck.root.add(this.door);
  for(const [y,h,c] of [[1.36,.84,0xffb81c],[2.14,.70,0x1b3557]] as const)this.door.add(this.box(0,y,-.48,.055,h,.95,c));this.door.add(this.box(-.04,1.62,-.82,.04,.05,.16,0xe8eef3));
  this.room.remove(opening);
  this.frames=new T.InstancedMesh(this.geo(new T.BoxGeometry(1,1,1)),this.mat(0x49657a),BATCHES.length*FRAME.length);this.frames.frustumCulled=false;this.scene.add(this.frames);
  const source=kitModel('review-ped-barrier');if(!source)throw new Error('Exterior native artwork unavailable: review-ped-barrier');
  const art=source.clone(true),bounds=new T.Box3().setFromObject(art),c=bounds.getCenter(new T.Vector3());const shift=new T.Matrix4().makeTranslation(-c.x,-bounds.min.y,-c.z);
  art.updateMatrixWorld(true);art.traverse(o=>{if(!(o instanceof T.Mesh))return;const batch=new T.InstancedMesh(o.geometry,o.material,this.sim.panels.length);batch.frustumCulled=false;this.panels.push({local:shift.clone().multiply(o.matrixWorld),batch});this.scene.add(batch);});
  const wheel=this.geo(new T.TorusGeometry(.31,.035,6,20)),dark=this.mat(0x111926);for(const z of [-.55,.6]){const m=new T.Mesh(wheel,dark);m.position.set(0,.33,z);m.rotation.y=Math.PI/2;this.bike.add(m);}
  for(const [x,y,z,w,h,d,col] of [[0,.62,0,.05,.06,1.15,0x2f9e78],[0,.8,-.3,.05,.4,.05,0x2f9e78],[0,.98,-.32,.16,.06,.26,0x1b242c],[0,.86,.5,.05,.5,.05,0x2f9e78],[0,1.1,.5,.5,.05,.05,0x1b242c],[0,.92,-.72,.46,.42,.46,0x8ae0b3]] as const)this.bike.add(this.box(x,y,z,w,h,d,col));
  this.observer=new ResizeObserver(()=>{this.resizing||=requestAnimationFrame(()=>{this.resizing=0;this.resize();});});this.observer.observe(this.root);
  this.sync(state);
 }
 get busy(){return this.sim.busy&&!this.held;}
 get activity(){return this.sim.activity;}
 private geo<G extends T.BufferGeometry>(g:G){this.ownedGeo.add(g);return g;}
 private mat(color:number,extra:T.MeshStandardMaterialParameters={}){const m=new T.MeshStandardMaterial({color,roughness:.84,...extra});this.ownedMat.add(m);return m;}
 private box(x:number,y:number,z:number,w:number,h:number,d:number,color:number){const mesh=new T.Mesh(this.geo(new T.BoxGeometry(w,h,d)),this.mat(color));mesh.position.set(x,y,z);this.room.add(mesh);return mesh;}
 private decal(x:number,z:number,w:number,d:number,label:string,ink='#f7f8eb',fill='rgba(0,0,0,0)',upright=0){const c=document.createElement('canvas');c.width=512;c.height=Math.max(32,Math.round(512*d/w));const ctx=c.getContext('2d');if(!ctx)return;ctx.fillStyle=fill;ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle=ink;ctx.font='bold '+Math.round(Math.min(c.height*.72,820/label.length))+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,256,c.height*.54);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;const m=new T.MeshBasicMaterial({map,transparent:true});this.ownedMat.add(m);const mesh=new T.Mesh(this.geo(new T.PlaneGeometry(w,d)),m);if(upright)mesh.position.set(x,upright,z);else{mesh.rotation.x=-Math.PI/2;mesh.position.set(x,.075,z);}this.room.add(mesh);}
 private buildGround(){
  this.box(-1,-.45,3,88,.8,72,0x6c8a77);const road=0x4d5760,length=LANE.east-LANE.west,mid=(LANE.south+LANE.north)/2,w=4.4;
  for(const z of [LANE.south,LANE.north])this.box((LANE.east+LANE.west)/2,.0,z,length,.06,w,road);
  for(const side of [-1,1]){const ring=new T.Mesh(this.geo(new T.RingGeometry(LANE.r-w/2,LANE.r+w/2+.9,36,1,side>0?-Math.PI/2:Math.PI/2,Math.PI)),this.mat(road));ring.rotation.x=-Math.PI/2;ring.position.set(side>0?LANE.east:LANE.west,.031,mid);this.room.add(ring);}
  for(let x=LANE.west+2;x<LANE.east;x+=4)if(Math.abs(x-CROSSING_X)>3.4)for(const z of [LANE.south-w/2+.25,LANE.south+w/2-.25,LANE.north-w/2+.25,LANE.north+w/2-.25])this.box(x,.035,z,2,.012,.09,0xe9dfb4);
  // Compounds sit flush with the lane: no kerb between the forklift and the deck.
  this.box(-26.4,.0,1.75,20.4,.06,17.1,0x7d868c);this.box(-.6,.0,1.75,20.4,.06,17.1,0x7d868c);
  this.box(CROSSING_X,.0,-7.6,5.4,.05,36,0xaeb0a6);for(const z of [LANE.south,LANE.north])for(let i=0;i<5;i++)this.box(CROSSING_X-CROSSING_HALF+.5+i*.95,.04,z,.5,.014,w,0xf3f2e8);
  this.box(CROSSING_X-CROSSING_HALF-1.1,.04,LANE.south,.28,.014,w,0xf3f2e8);this.box(8.5,.0,23.4,59,.06,26.2,0x9a9f9f);this.box(CROSSING_X,.0,11.5,5.4,.05,3,0xaeb0a6);
  for(const site of ['yard','bay'] as const){for(const [i,b] of BATCHES.entries()){const p=rackSlot(site,b);this.box(p.x,.035,p.z,2.5,.014,1.1,colours[i%3]);this.decal(p.x,p.z+(p.row===0?-1.9:1.1),1.5,.9,b);}
   this.decal(SITES[site].cx,-4.8,8,1.5,site==='yard'?'YARD PICK-UP':'ARENA BAY');}
  for(const p of SEGMENTS){const {x,z}=padCentre(p),l=p.count*PANEL_WIDTH;this.markers.set(p.id,this.box(x,.04,z,p.turn==='across'?l:.7,.014,p.turn==='across'?.7:l,p.zone==='blue'?0x55b6f5:0xf5c054));}
 }
 private walls(b:{x:number;z:number;w:number;d:number;h:number;door:number},color:number,roof:number,label:string){
  const l=b.x-b.w/2,r=b.x+b.w/2,s=b.z+b.d/2,n=b.z-b.d/2,side=(b.w-b.door)/2;
  this.box(b.x,.02,b.z,b.w,.05,b.d,0x222b33);this.box(b.x,b.h/2,n,b.w,b.h,.15,color);this.box(l,b.h/2,b.z,.15,b.h,b.d,color);this.box(r,b.h/2,b.z,.15,b.h,b.d,color);
  this.box(l+side/2,b.h/2,s,side,b.h,.15,color);this.box(r-side/2,b.h/2,s,side,b.h,.15,color);this.box(b.x,b.h-.3,s,b.door,.6,.15,color);this.box(b.x,b.h+.1,b.z,b.w+.6,.2,b.d+.6,roof);
  this.decal(b.x,s+.1,Math.min(b.w-.4,5),.62,label,'#f7f8eb','#344960',b.h-.28);
 }
 private buildBuildings(){
  this.walls(STATION,0x7c6550,0xd4b795,'STATION');this.walls(SHELTER,0x57707c,0xc9d6d8,'TRAM STOP');
  const {x,z,r,h}=ARENA,arc=Math.PI*2-2*ARENA_GAP,skin=this.mat(0x7f91a0,{side:T.DoubleSide}),shell=new T.Mesh(this.geo(new T.CylinderGeometry(r,r,h,72,1,true,ARENA_GAP,arc)),skin);shell.position.set(x,h/2,z);this.room.add(shell);
  const over=new T.Mesh(this.geo(new T.CylinderGeometry(r,r,h-3.2,12,1,true,-ARENA_GAP,ARENA_GAP*2)),skin);over.position.set(x,3.2+(h-3.2)/2,z);this.room.add(over);
  for(const [radius,y,thick,col] of [[r+.35,h,.45,0xcbd6da],[r-2.4,h+.26,.12,0x31475c]] as const){const m=new T.Mesh(this.geo(new T.CylinderGeometry(radius,radius,thick,72)),this.mat(col));m.position.set(x,y,z);this.room.add(m);}
  for(let i=1;i<24;i++){const a=ARENA_GAP+arc*i/24,m=this.box(x+Math.sin(a)*(r+.08),h/2,z+Math.cos(a)*(r+.08),.35,h-.4,.3,0xd2d7dd);m.rotation.y=a;}
  this.box(x,.02,z+r-3,ARENA.door,.05,6,0x222b33);for(const p of PORTICO_SOLIDS)this.box(p.x,1.6,p.z,p.halfX*2,3.2,p.halfZ*2,0x4b6273);
  const depth=ARENA.portico+.5;this.box(x,3.3,z+r+ARENA.portico/2-.15,ARENA.door+1.4,.25,depth,0xcbd6da);this.decal(x,z+r+ARENA.portico+.14,5.6,.95,'ARENA','#f7f8eb','#284358',3.95);
 }
 private buildFences(){
  const post=this.geo(new T.BoxGeometry(1,1,1)),steel=this.mat(0xc3ced4),parts:Part[]=[],yaws:number[]=[];
  for(const [,x1,z1,x2,z2] of FENCES){const l=Math.hypot(x2-x1,z2-z1),yaw=-Math.atan2(z2-z1,x2-x1),n=Math.max(1,Math.round(l/2));for(const y of [.35,1.65]){parts.push([(x1+x2)/2,y,(z1+z2)/2,l,.05,.05]);yaws.push(yaw);}
   for(let i=0;i<=n;i++){parts.push([x1+(x2-x1)*i/n,.88,z1+(z2-z1)*i/n,.07,1.76,.07]);yaws.push(yaw);}
   const mesh=new T.Mesh(this.geo(new T.PlaneGeometry(l,1.3)),this.mat(0xb8c7ce,{transparent:true,opacity:.2,side:T.DoubleSide,depthWrite:false}));mesh.position.set((x1+x2)/2,1,(z1+z2)/2);mesh.rotation.y=yaw;this.room.add(mesh);}
  for(const s of [-1,1]){parts.push([GATE.x+s*GATE.half,1.05,GATE.z,.14,2.1,.14]);yaws.push(0);}
  const batch=new T.InstancedMesh(post,steel,parts.length),d=new T.Object3D();parts.forEach((p,i)=>{d.position.set(p[0],p[1],p[2]);d.rotation.y=yaws[i];d.scale.set(p[3],p[4],p[5]);d.updateMatrix();batch.setMatrixAt(i,d.matrix);});this.room.add(batch);
  this.decal(GATE.x,GATE.z+1,2.6,.7,'CREW GATE');
 }
 private resize(){if(this.destroyed)return;this.renderer.setSize(Math.max(1,this.root.clientWidth),Math.max(1,this.root.clientHeight),false);this.wake();}
 /** New or replayed shift: stand everything where that save left it. */
 reset(s:ExteriorState){this.held=false;this.sim.settle(s);this.snap=true;this.sync(s);}
 update(s:ExteriorState,action?:Action){
  if(action){if(this.held||this.reduced)this.sim.finish();this.held=false;this.assist=action.type==='assist'||action.type==='assist-return'?2:1;this.sim.apply(action,s);}
  this.sync(s);
 }
 private sync(s:ExteriorState){
  for(const p of SEGMENTS)this.markers.get(p.id)!.visible=s.phase==='arrival-build'||s.phase==='arrival'?!p.replacement:s.phase==='change'||s.phase==='egress'||s.phase==='clear';
  if(this.reduced){
   // Reduced motion cuts to the same collision-checked result; a crowd phase
   // holds one still frame of guests on their routes until the next action.
   if(s.phase==='arrival'||s.phase==='egress'){for(let i=0;i<60*400&&this.sim.guestsWalking!==GUESTS;i++)this.sim.tick();while(this.sim.guestsWalking===GUESTS)this.sim.tick();this.held=true;}else this.sim.finish();
   this.snap=true;
  }
  this.wasBusy=this.busy;this.wake();
 }
 wake(){if(!this.frame&&!this.destroyed){this.last=performance.now();this.frame=requestAnimationFrame(this.animate);}}
 private animate=(now:number)=>{
  this.frame=0;if(this.destroyed)return;const dt=Math.min(.1,Math.max(0,(now-this.last)/1000)),scene=dt*this.pace*this.assist;this.last=now;
  if(!this.reduced&&this.sim.active)this.sim.step(scene);
  this.truck.setDropsideOpen(this.sim.truck.board);this.truck.updateDropside(this.reduced?1:scene);
  const moving=this.draw(dt);this.publish(now);
  if(this.wasBusy!==this.busy){this.wasBusy=this.busy;this.changed();}
  if(this.label!==this.activity){this.label=this.activity;const el=document.querySelector('.stadium-exterior .sx-activity');if(el&&this.label)el.textContent=this.label;}
  if(moving||!this.reduced&&this.sim.active)this.frame=requestAnimationFrame(this.animate);
 };
 private draw(dt:number){
  const s=this.sim,t=s.truck;this.truck.root.position.set(t.x,0,t.z);this.truck.root.rotation.y=t.yaw;this.truck.setWheelRoll(t.roll);this.door.rotation.y=t.door*1.25;
  for(const k of ['yard','bay'] as const){const f=s.forks[k],rig=this.forks[k];rig.root.position.set(f.x,0,f.z);rig.root.rotation.y=f.yaw;rig.carriage.position.y=this.carriage+f.lift-.2;for(const w of rig.wheels)w.spin.rotation.x=f.roll;}
  const m=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),one=new T.Vector3(1,1,1),part=new T.Matrix4(),none=new T.Quaternion();
  [...s.racks.values()].forEach((r,i)=>{m.compose(new T.Vector3(r.x,r.y,r.z),q.setFromAxisAngle(up,r.yaw),one);FRAME.forEach((p,k)=>{part.compose(new T.Vector3(p[0],p[1],p[2]),none,new T.Vector3(p[3],p[4],p[5]));this.frames.setMatrixAt(i*FRAME.length+k,part.premultiply(m));});});this.frames.instanceMatrix.needsUpdate=true;
  s.panels.forEach((p,i)=>{m.compose(new T.Vector3(p.x,p.y+.04,p.z),q.setFromAxisAngle(up,p.yaw),one);for(const a of this.panels)a.batch.setMatrixAt(i,part.multiplyMatrices(m,a.local));});for(const a of this.panels)a.batch.instanceMatrix.needsUpdate=true;
  this.crew.sync([...s.crew,s.banksman]);this.public.sync([...s.guests,s.fan,s.courier]);
  this.bike.visible=s.courier.visible;this.bike.position.set(s.courier.x-Math.cos(s.courier.yaw)*.55,0,s.courier.z+Math.sin(s.courier.yaw)*.55);this.bike.rotation.y=s.courier.yaw;
  return this.aim(dt);
 }
 private aim(dt:number){
  const w=Math.max(1,this.root.clientWidth),h=Math.max(1,this.root.clientHeight),aspect=w/h,f=this.whole?{x:-1,z:3,w:84,d:62}:{...this.sim.focus,d:this.sim.focus.w>40?32:this.sim.focus.w===28?17:26},v=this.view,k=this.snap||this.reduced?1:1-Math.exp(-dt*3.2);
  let left=0;for(const key of ['x','z','w','d'] as const){v[key]+=(f[key]-v[key])*k;left=Math.max(left,Math.abs(f[key]-v[key]));}this.snap=false;
  const half=Math.max(v.w/2/aspect,v.d/2*TILT);this.camera.top=half;this.camera.bottom=-half;this.camera.right=half*aspect;this.camera.left=-half*aspect;
  this.camera.position.set(v.x,0,v.z).addScaledVector(VIEW,110);this.camera.lookAt(v.x,0,v.z);this.camera.updateProjectionMatrix();this.renderer.render(this.scene,this.camera);return left>.02;
 }
 /** Read-only truth about the drawn frame for diagnostics and browser proof. */
 private publish(now:number){
  const s=this.sim,d=this.root.dataset;d.busy=String(this.busy);d.guests=String(s.guestsWalking);d.pedestrianRule='solid-surfaces';d.pedestrianViolations=String(s.violations);d.pedestrianStalls=String(s.stalls);
  if(now-this.published<90&&this.busy)return;this.published=now;const n=(v:number)=>Math.round(v*100)/100,p=(o:{x:number;z:number})=>[n(o.x),n(o.z)];
  d.motion=JSON.stringify({truck:p(s.truck),yard:p(s.forks.yard),bay:p(s.forks.bay),banksman:s.banksman.visible?p(s.banksman):null,racks:Object.fromEntries([...s.racks].map(([b,r])=>[b,[...p(r),r.at]])),guests:s.guests.filter(g=>g.visible).map(p),activity:s.activity});
 }
 destroy(){this.destroyed=true;cancelAnimationFrame(this.frame);cancelAnimationFrame(this.resizing);this.observer.disconnect();this.forks.yard.dispose();this.forks.bay.dispose();this.truck.dispose();this.crew.dispose();this.public.dispose();for(const p of this.panels)p.batch.dispose();this.frames.dispose();for(const g of this.ownedGeo)g.dispose();for(const m of this.ownedMat){if(m instanceof T.MeshBasicMaterial)m.map?.dispose();m.dispose();}this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();}
}

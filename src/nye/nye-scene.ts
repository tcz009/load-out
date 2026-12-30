import * as T from 'three';
import {vehicleDef} from '../game/vehicles';
import {disposePlantTree} from '../plant/native-plant';
import {WayMarker} from '../plant/platform-view';
import {JobQuality} from '../render/job-quality';
import {VehicleRig,GROUND_Y} from '../render/vehicle-model';
import {V,clamp,lerp} from '../site-service/crew-verbs';
import {yardSky} from '../site-service/event-yard-wear';
import {Copies} from './crew-instancing';
import {NyeFinale,eyeShowColour} from './nye-finale';
import {POD_COUNT,faultPod,podLabel} from './nye-state';
import {NumberPlates,beamMesh,eyeArt,vanRamp} from './riverside-art';
import {LAMP,Pods,bigRim,guides,lightUnit,platform,spareCase,surroundings} from './wheelie-art';
import {BAR,EDGE,POD,SPARES,TRUCK,TRUCKS,podAt,truckX} from './wheelie-plan';
import {WheelieCast,type WheelieModels} from './wheelie-cast';
import type {Hands,WheelieShift} from './wheelie-shift';
import type {AudioEngine} from '../game/audio';
import type {CrewKitDef} from '../game/progression';
import {releaseBorrowedResources,type Owned} from '../render/dispose-scene';
import {JimComesRound} from './jim-comes-round';
/** Big Wheelie in 3D. The shift itself moves everybody and everything; this only
 * draws where they are, and keeps the camera behind whatever the player is doing. */
const PI=Math.PI;
/** After midnight: a moment on the platform with the pods lighting up, then the whole wheel from over the water. */
const WIDE_AFTER=5;
/** The camera never goes further into a truck than this. */
const IN=TRUCK.tail+1.2;
/** How long the job shows itself before the camera goes to your shoulder. */
const OPENING=4.6;
export class NyeScene{
 readonly world=new T.Scene();private readonly wide=new T.Scene();private readonly renderer:T.WebGLRenderer;private readonly camera=new T.PerspectiveCamera(55,1,.1,170);private readonly far=new T.PerspectiveCamera(43,1,.1,180);
 readonly cast:WheelieCast;private readonly units:Copies;private readonly pods:Pods;private readonly rim=bigRim();private readonly plates=new NumberPlates(Array.from({length:POD_COUNT},(_,i)=>podLabel(i)));private readonly beams=beamMesh(POD_COUNT);
 private readonly trucks:{rig:VehicleRig;home:T.Vector3;ramp:T.Object3D;rolling:boolean}[]=[];private readonly lens:T.MeshBasicMaterial[]=[];private readonly tips:T.Mesh[]=[];
 private readonly moon=new T.DirectionalLight(0xfff0d8,2.5);private readonly guide=guides();private readonly way:WayMarker;private readonly quality:JobQuality;
 private readonly finale:NyeFinale;private readonly eye=eyeArt();private readonly reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 private eyeAt=V(0,6,-20);private lookAt=V(0,1,0);private framed=false;private look=0;private raf=0;private dead=false;private last=performance.now();private time=0;private level=0;private showAt=-1;private observer:ResizeObserver;
 /** See the lot from up high. */ overview=false;/** Real seconds since the last frame, before anything is drawn. */ onFrame?:(dt:number)=>void;
 constructor(private readonly host:HTMLElement,private readonly shift:WheelieShift,models:WheelieModels,private readonly audio:AudioEngine,private readonly kit:CrewKitDef){
  const phone=matchMedia('(max-width:760px)').matches||matchMedia('(max-height:460px)').matches;
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});Object.assign(this.renderer,{outputColorSpace:T.SRGBColorSpace,toneMapping:T.ACESFilmicToneMapping,toneMappingExposure:1.14});this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;
  this.renderer.domElement.setAttribute('aria-label','3D boarding platform under a big wheel, New Year’s Eve');host.prepend(this.renderer.domElement);
  const {world}=this;world.background=new T.Color(0x0a1226);world.fog=new T.Fog(0x0a1226,46,120);world.environment=yardSky(this.renderer);world.environmentIntensity=.2;
  this.moon.castShadow=true;Object.assign(this.moon.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:1,far:60});this.moon.shadow.mapSize.set(1024,1024);this.moon.shadow.normalBias=.03;
  const purple=new T.PointLight(0x9a5cff,70,34,1.6);purple.position.set(0,7,12);const warm=new T.PointLight(0xffc98a,26,20,1.7);warm.position.set(9,4,-3);
  world.add(this.moon,this.moon.target,new T.HemisphereLight(0x9fb4e6,0x4a3d5c,1.25),purple,warm);
  world.add(platform(),surroundings(),this.rim.group);this.pods=new Pods(this.plates,Array.from({length:POD_COUNT},(_,i)=>podLabel(i)));world.add(this.pods.group,this.beams);
  const unit=lightUnit();this.cast=new WheelieCast(shift,models,audio,unit,world);shift.seen=p=>this.inShot(p);
unit.traverse(o=>{if(o instanceof T.Mesh&&o.material instanceof T.MeshBasicMaterial)this.lens.push(o.material);});
  shift.kit.forEach((root,i)=>{const back=this.plates.plate(podLabel(i),.24);back.rotation.y=PI;back.position.set(-.02,.72,-BAR.back+.05);const nose=this.plates.plate(podLabel(i),.2);nose.position.set(.3,.38,.225);root.add(back,nose);this.tips.push(nose);world.add(root);});
  this.units=new Copies(unit,shift.kit);world.add(this.units.group);
  shift.spares.forEach((c,i)=>{c.add(spareCase('C'+podLabel(SPARES[i])));world.add(c);});
  for(const t of TRUCKS){
   const def=vehicleDef('rigid18'),rig=new VehicleRig(def,{primary:['#efc638','#e8edf2','#3f7fd0','#d8552e'][t],stripe:'#142138'}),k=TRUCK.scale,home=V(truckX(t)-def.grid[0]/2*k,-GROUND_Y*k,TRUCK.tail-def.grid[2]*k);
   rig.root.scale.setScalar(k);rig.root.position.copy(home);rig.setCameraSide(-1);world.add(rig.root);void rig.loadFleetModel().then(()=>{if(!this.dead){rig.fleetModel?.setVisible('TailLift',false);rig.fleetModel?.setShadows(true,true);this.host.dataset.trucks=String(1+Number(this.host.dataset.trucks??0));}}).catch(()=>{});
   const ramp=vanRamp(TRUCK.ramp,TRUCK.deck,1.95);world.add(ramp);this.trucks.push({rig,home,ramp,rolling:false});
  }
  world.add(this.guide.tape,this.guide.feet,this.guide.arrow);this.way=new WayMarker(host);
  this.finale=new NyeFinale(phone);this.finale.group.visible=true;this.wide.background=new T.Color(0x061324);this.wide.add(this.finale.group,this.eye.group,new T.HemisphereLight(0xe1edff,0x34435a,.85));
  this.quality=new JobQuality('big-wheelie',this.renderer,world,phone?1.5:1.6,()=>this.resize());
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host);this.resize();this.raf=requestAnimationFrame(()=>this.loop());
  // Midnight comes without a hitch: its picture is made ready now.
  void this.renderer.compileAsync(this.wide,this.far).catch(()=>{});
 }
 /** Swing the view round with a finger. */
 orbit(by:number){this.look=clamp(this.look+by,-PI,PI);}
 cut(){this.framed=false;this.look=0;}
 private get upright(){return this.host.clientHeight>this.host.clientWidth;}
 private resize(){const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);for(const c of [this.camera,this.far]){c.aspect=w/h;c.updateProjectionMatrix();}this.renderer.setPixelRatio(this.quality.ratio);this.renderer.setSize(w,h,false);this.framed=false;}
 private loop(){if(this.dead)return;this.raf=requestAnimationFrame(()=>this.loop());const now=performance.now(),dt=Math.min(.1,(now-this.last)/1000);this.last=now;if(document.hidden)return;this.time+=dt;this.onFrame?.(dt);if(!this.dead)this.draw(dt);}
 /** The whole wheel over the water. */
 get isWide(){return this.shift.state.phase==='show'&&faultPod(this.shift.state)===null&&this.time-this.showAt>WIDE_AFTER;}
 private draw(dt:number){
  const s=this.shift,state=s.state,live=state.phase==='show',fault=faultPod(state);
  if(live&&this.showAt<0)this.showAt=this.time-(state.cue==='restored'?1:0);if(!live)this.showAt=-1;if(live&&fault!==null)this.showAt=Math.max(this.showAt,this.time-2);
  this.level+=((live?1:0)-this.level)*Math.min(1,dt*1.6);this.quality.frame();
  if(this.isWide){this.drawWide(fault);return;}
  // A light in its pod is on: before midnight that is how you see which ones are done.
  s.seat.forEach((id,i)=>{const on=id!==null&&!s.holder(id)&&!live;this.lamps[i]=clamp(this.lamps[i]+(on?dt:-dt)*1.5,0,1);});
  const t=this.time;for(const m of this.lens)m.color.setHex(0x8fa2b8).lerp(this.white,this.level);
  this.pods.set(s.turn,i=>s.number(i),i=>Math.max(this.lamps[i]*.34,this.level<.02||fault!==null&&i===s.dark||s.seat[i]===null?0:this.level*(.75+.25*Math.sin(t*2.4+i*.4))),(i,c)=>{eyeShowColour(t,i/POD_COUNT,c);c.lerp(this.steady,1-this.level);});this.rim.spin(s.turn);this.lightBeams(t,fault);
  s.wagons.forEach((w,i)=>{const {rig,home,ramp}=this.trucks[i],seen=w.here,rolling=w.away>.05&&w.away<45.5;rig.root.visible=ramp.visible=seen;if(!seen)return;rig.root.position.z=home.z-w.away;rig.setDoorOpenness(w.door,true);if(rolling!==this.trucks[i].rolling){this.trucks[i].rolling=rolling;rig.setDriving(rolling);}rig.update(dt);this.setRamp(ramp,i,w.ramp,w.away);});
  this.units.update();const c=this.camera.position;this.tips.forEach((p,i)=>{const k=s.kit[i].position;p.visible=Math.hypot(k.x-c.x,k.z-c.z)<13;});
  this.jim?.update(dt,this.camera);this.view(dt);this.guides();s.passing.shown(()=>{this.cast.update(dt,this.camera,this.renderer.domElement.height);this.renderer.render(this.world,this.camera);});this.stamp('platform');
 }
 private readonly white=new T.Color(0xffffff);/** What a pod looks like with its light on and no show running, and how far up each one is. */private readonly steady=new T.Color(0xffd9a0);private readonly lamps:number[]=Array(POD_COUNT).fill(0);
 /** Any of this pod is in the picture. */
 private inShot(p:number){if(this.isWide)return false;const q=podAt(p,this.shift.turn),b=this.ball;b.center.set(q.x,q.y+1,q.z+POD.long/2);return this.frustum.setFromProjectionMatrix(this.sight.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse)).intersectsSphere(b);}
 private readonly ball=new T.Sphere(new T.Vector3(),3);private readonly sight=new T.Matrix4();private readonly frustum=new T.Frustum();
 private lightBeams(t:number,fault:number|null){
  const on=this.level>.02;this.beams.visible=on;if(!on)return;const o=new T.Object3D(),c=new T.Color();(this.beams.material as T.ShaderMaterial).uniforms.level.value=this.level*1.5;
  for(let i=0;i<POD_COUNT;i++){const p=podAt(i,this.shift.turn),lit=(fault===null||i!==this.shift.dark)&&this.shift.seat[i]!==null;o.position.set(p.x+LAMP.x,p.y+LAMP.y+.2,p.z+POD.stand+.04);o.rotation.set(.3+.12*Math.sin(t*.9+i),0,.14*Math.sin(t*.7+i*.6));o.scale.set(lit?1.1:.001,lit?7:.001,lit?1.1:.001);o.updateMatrix();this.beams.setMatrixAt(i,o.matrix);eyeShowColour(t,i/POD_COUNT,c);this.beams.setColorAt(i,c.lerp(this.white,.35));}
  this.beams.instanceMatrix.needsUpdate=true;if(this.beams.instanceColor)this.beams.instanceColor.needsUpdate=true;
 }
 /** 1 is down on the ground, 0 is stowed in the back. */
 private setRamp(r:T.Object3D,t:number,down:number,away:number){const u=1-down;r.rotation.set(0,-PI/2,0);r.rotateZ(-Math.atan2(TRUCK.deck,TRUCK.ramp)*(1-u));r.position.set(truckX(t),lerp(TRUCK.deck/2-.022,TRUCK.deck-.03,u),TRUCK.tail+TRUCK.ramp*(.5-u)-away);}
 private drawWide(fault:number|null){
  const age=this.reduced?5.45:Math.max(0,this.time-this.showAt-WIDE_AFTER),wide=this.far.aspect,col=new T.Color(),u=this.reduced?1:Math.min(1,age/9),e=u*u*(3-2*u),at=V(wide<1.1?0:-6*e,14+2*e,1);
  for(let i=0;i<POD_COUNT;i++){if(i===fault)col.setHex(0x050910);else eyeShowColour(age,i/32,col);this.eye.pods.setColorAt(i,col);}this.eye.pods.instanceColor!.needsUpdate=true;this.finale.update(age,fault);
  this.far.position.copy(at).add(V(7,8,wide<1.1?78:62));this.far.lookAt(at);this.way.hide();this.framed=false;this.renderer.render(this.wide,this.far);this.stamp('wheel');
 }
 private stamp(view:string){const d=this.host.dataset;if(d.view!==view)d.view=view;const live=String(this.shift.state.phase==='show');if(d.renderedShow!==live)d.renderedShow=live;}
 // ---- where the camera is -----------------------------------------------------
 private aim(eye:T.Vector3,at:T.Vector3,k:number,lens:number){
  const was=this.lookAt.clone().sub(this.eyeAt).setY(0),now=at.clone().sub(eye).setY(0);if(!this.framed||was.dot(now)<0)k=1;this.framed=true;this.eyeAt.lerp(eye,k);this.lookAt.lerp(at,k);this.camera.position.copy(this.eyeAt);this.camera.lookAt(this.lookAt);
  const f=lerp(this.camera.fov,lens,k===1?1:Math.min(1,k*1.4));if(Math.abs(f-this.camera.fov)>.02){this.camera.fov=f;this.camera.updateProjectionMatrix();}
  const t=this.lookAt;this.moon.target.position.set(t.x,0,t.z);this.moon.position.set(t.x-7,20,t.z-11);
 }
 /** Jim comes round in the last pod. Got ready while the trucks are still being loaded, so he is never late. */
 private jim:JimComesRound|null=null;private readonly borrowed=new Set<Owned>();
 readyJim(){this.jim??=new JimComesRound(this.world,this.shift,{kit:this.kit,reducedMotion:this.reduced,voice:()=>this.audio.getVoicePlaybackState()});}
 theEnd(said:()=>void){this.readyJim();this.jim!.onStopped=said;this.jim!.start();}
 get ending(){return !!this.jim?.on;}
 skipEnding(){this.jim?.skip();}
 private jimShot(k:number):boolean{
  const j=this.jim;if(!j?.shown)return false;const tall=this.upright,{x,z}=j.at,t=V(x,tall?1.3:1.02,z);
  if(j.stage==='riding')this.aim(V(x-1.5,1.75,EDGE-(tall?3.6:3.5)),t,k*.5,tall?50:44);
  else if(j.stage==='stepping off')this.aim(V(x-.9,1.65,z-(tall?3.3:3.4)),t,k*.6,tall?50:44);
  else this.aim(V(x-.35,1.6,z-(tall?2.7:2.15)),V(x,tall?1.32:1.42,z),k*.7,tall?42:40);
  return true;
 }
 private view(dt:number){
  if(this.jimShot(this.reduced?1:1-Math.exp(-dt*4.2)))return;
  const s=this.shift,h=s.you,k=this.reduced?1:1-Math.exp(-dt*4.2),tall=this.upright;
  if(this.overview){const d=V(Math.sin(this.look),0,-Math.cos(this.look));this.aim(V(0,tall?27:17,-4).addScaledVector(d,tall?25:21),V(0,0,-4),k,tall?58:46);return;}
  if(h&&h.kind!=='signal'){this.follow(h,k);return;}
  const p=s.me.root.position,phase=s.state.phase;
  if(phase==='show'||phase==='ready'&&!h){const a=this.look;this.aim(V(Math.sin(a)*9+3,3.2,-7.5),V(0,3.2,7.5),k,tall?66:52);return;}
  if(phase==='dispatch'&&h||phase==='complete'){this.aim(V(p.x+3.4+Math.sin(this.look)*3,3.6,-4.4),V(p.x-1.2,1.1,-14),k,tall?58:46);return;}
  // Coming on: past the last truck, over the lights already in line, to the pods the early crew have filled.
  if(phase==='unload'&&!s.auto&&s.time<OPENING){const t=TRUCKS.find(t=>s.wagons[t].here)??0,x=truckX(t),side=x>0?1:-1;this.aim(V(x+side*(tall?1.5:2.4),tall?4.5:3.8,-9.6),V(x-side*(tall?1.9:3.4),tall?1.1:.9,tall?2:1.4),1,tall?66:56);return;}
  // Waiting your turn at the trucks: all four, and who is on them.
  if((phase==='unload'||phase==='pack')&&p.z<-5&&!s.busy&&!s.auto||phase==='dispatch'&&!h){const a=this.look;this.aim(V(p.x*.35+Math.sin(a)*6,tall?6.4:4.8,-2.6+(1-Math.cos(a))*3),V(p.x*.1,.7,-13.6),k*.6,tall?66:52);return;}
  // The crew have it: over your own person's shoulder, a bit higher and further back.
  const yaw=(p.z<-6.6&&(phase==='unload'||phase==='pack')?PI:0)+this.look,f=V(Math.sin(yaw),0,Math.cos(yaw));this.aim(V(clamp(p.x,-7,7),tall?5.6:4.6,p.z).addScaledVector(f,-7.4),V(clamp(p.x,-7,7),.8,p.z).addScaledVector(f,1.6),k*.6,tall?58:48);
 }
 /** Close behind the player's shoulders, never inside a truck. */
 private follow(h:Hands,k:number){
  const b=h.body,tall=this.upright,yaw=b.yaw+this.look,f=V(Math.sin(yaw),0,Math.cos(yaw)),/* With a pod to meet: further back, so there is night sky and wheel either side of it. */pod=h.kind==='push'&&this.shift.target>=0&&!h.back,back=pod?tall?6.3:4.9:h.kind==='push'?4.3:3.9,near=this.roomBehind(b,f,back,tall),eye=V(b.x-f.x*near,tall?2.75:2.45,b.z-f.z*near);
  // Up on a truck or its ramp: between the open doors, not out behind one of them.
  if(b.z<TRUCK.foot+1.2&&eye.z<TRUCK.foot)for(const t of TRUCKS)if(this.shift.wagons[t].here&&Math.abs(b.x-truckX(t))<1.35)eye.x=clamp(eye.x,truckX(t)-.75,truckX(t)+.75);
  if(eye.z<IN&&TRUCKS.some(t=>this.shift.wagons[t].here&&Math.abs(eye.x-truckX(t))<1.5)){eye.y+=(IN-eye.z)*.55;eye.z=IN;}
  // Turned round at the edge: the camera stays on the platform, and looks down over them.
  if(b.z<EDGE&&eye.z>EDGE-.5){eye.y+=(eye.z-EDGE+.5)*.6;eye.z=EDGE-.5;}
  // The higher it has to look from, the nearer to the player it looks.
  const on=Math.max(.3,2.5-Math.max(0,eye.y-(tall?2.75:2.45))*1.6);this.aim(eye,V(b.x+f.x*on,pod?1.02:.72,b.z+f.z*on),k,tall?pod?68:62:52);
 }
 /** Whoever or whatever is in the way behind the player goes round behind the camera: it comes in closer for them, and drifts back out. */
 private room=9;private roomAt=0;
 private roomBehind(b:{x:number;z:number},f:T.Vector3,back:number,tall:boolean):number{
  const s=this.shift;let free=back;const look=(x:number,z:number,size:number)=>{const dx=b.x-x,dz=b.z-z,behind=dx*f.x+dz*f.z,side=Math.abs(dx*f.z-dz*f.x);if(behind>1.5&&behind<back+.6&&side<size+(tall?.75:1.25))free=Math.min(free,Math.max(3.3,behind-size-.35));};
  for(const a of s.all)if(a!==s.me&&a.root.visible&&Math.abs(a.root.position.y)<.3)look(a.root.position.x,a.root.position.z,.35);
  s.kit.forEach((k,id)=>{if(k.visible&&s.holder(id)!==s.me&&k.position.z<EDGE)look(k.position.x,k.position.z,.6);});
  const dt=Math.min(.1,Math.max(0,this.time-this.roomAt));this.roomAt=this.time;this.room=free<this.room?free:Math.min(free,this.room+dt*1.1);return this.room;
 }
 /** Tape where it goes, an arrow the way there, and a pointer when it is out of shot. */
 private guides(){
  const h=this.overview?null:this.shift.you,{tape,feet,arrow,paint}=this.guide;tape.visible=feet.visible=arrow.visible=false;if(!h||h.kind==='signal'){this.way.hide();return;}
  const mark=h.kind==='push'?tape:feet;mark.visible=true;mark.position.set(h.goal.x,h.kind==='push'&&h.goal.z>EDGE?.03:0,h.goal.z);mark.rotation.y=h.goal.yaw;paint.color.setHex(h.ready||h.fit.on?0x63ef9c:0xffcf59);
  const [x,z]=h.route[0]??[h.goal.x,h.goal.z],b=h.body,dx=x-b.x,dz=z-b.z,d=Math.hypot(dx,dz);
  if(d>1.3&&!h.ready){const at=h.back?1.25:Math.min(d-.3,1.75);arrow.visible=true;arrow.position.set(b.x+dx/d*at,.06+.02*Math.sin(this.time*5),b.z+dz/d*at);arrow.rotation.y=Math.atan2(dx,dz);}
  if(h.fit.off>3.4)this.way.show({x:h.goal.x,z:h.goal.z,y:h.goal.z>EDGE?1.5:1},h.to,this.camera,this.host.clientWidth,this.host.clientHeight,this.upright?0:150);else this.way.hide();
 }
 destroy(){
  this.dead=true;cancelAnimationFrame(this.raf);this.observer.disconnect();this.quality.end();for(const t of this.trucks)t.rig.dispose();this.plates.dispose();this.cast.dispose();this.jim?.dispose(this.borrowed);this.world.environment?.dispose();disposePlantTree(this.world);disposePlantTree(this.wide);releaseBorrowedResources(this.borrowed);
  this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();this.way.root.remove();
 }
}

import * as T from 'three';
import {disposePlantTree} from '../plant/native-plant';
import {WayMarker} from '../plant/platform-view';
import {ColourWave} from '../render/colour-wave';
import {JobQuality} from '../render/job-quality';
import {V,clamp,lerp} from '../site-service/crew-verbs';
import {yardSky} from '../site-service/event-yard-wear';
import {NyeFinale,WHEEL_REST,eyeShowColour,wheelPlace} from './nye-finale';
import {POD_COUNT,faultPod,podLabel} from './nye-state';
import {NumberPlates,beamMesh,eyeArt} from './riverside-art';
import {LAMP,Pods,bigRim,guides,platform,spareCase,surroundings} from './wheelie-art';
import {walkway} from './wheelie-walk';
import {RiverWall,WALL_TIME} from './wheelie-wall';
import {EDGE,FAR,LORRY,PITCH,POD,SILL,SPARES,TRUCK,TRUCKS,WAIT_Z,levelAt,podAt,RIM} from './wheelie-plan';
import {Lorry,type LorryArt} from './wheelie-lorry';
import {WheelLights,type WheelLightArt} from './wheel-light';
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
const WALL_AFTER=1.4,WIDE_AFTER=WALL_AFTER+WALL_TIME;
/** How long the job shows itself before the camera goes to your shoulder. */
const OPENING=4.6;
export class NyeScene{
 readonly world=new T.Scene();private readonly wide=new T.Scene();private readonly renderer:T.WebGLRenderer;private readonly camera=new T.PerspectiveCamera(55,1,.1,170);private readonly far=new T.PerspectiveCamera(43,1,.1,180);
 readonly cast:WheelieCast;private readonly units:WheelLights;private readonly pods:Pods;/** One slow wash of colour over everything while they work, quicker for the show. */private readonly wave=new ColourWave();private readonly rim=bigRim(this.wave);private readonly wall:RiverWall;private readonly purple=new T.PointLight(0x9a5cff,70,34,1.6);private readonly plates=new NumberPlates(Array.from({length:POD_COUNT},(_,i)=>podLabel(i)));private readonly beams=beamMesh(POD_COUNT);
 private readonly trucks:Lorry[]=[];
 private readonly moon=new T.DirectionalLight(0xfff0d8,2.5);private readonly guide=guides();private readonly way:WayMarker;private readonly quality:JobQuality;
 private readonly finale:NyeFinale;private readonly eye=eyeArt(this.wave);private readonly reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 private eyeAt=V(0,6,-20);private lookAt=V(0,1,0);private framed=false;private look=0;private raf=0;private dead=false;private last=performance.now();private time=0;private level=0;private showAt=-1;private observer:ResizeObserver;
 /** See the lot from up high. */ overview=false;/** Real seconds since the last frame, before anything is drawn. */ onFrame?:(dt:number)=>void;
 constructor(private readonly host:HTMLElement,private readonly shift:WheelieShift,models:WheelieModels,lights:WheelLightArt,lorry:LorryArt,barrier:T.Object3D,private readonly audio:AudioEngine,private readonly kit:CrewKitDef){
  const phone=matchMedia('(max-width:760px)').matches||matchMedia('(max-height:460px)').matches;
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});Object.assign(this.renderer,{outputColorSpace:T.SRGBColorSpace,toneMapping:T.ACESFilmicToneMapping,toneMappingExposure:1.14});this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;
  this.renderer.domElement.setAttribute('aria-label','3D boarding platform under a big wheel, New Year’s Eve');host.prepend(this.renderer.domElement);
  const {world}=this;world.background=new T.Color(0x0a1226);world.fog=new T.Fog(0x0a1226,46,120);world.environment=yardSky(this.renderer);world.environmentIntensity=.2;
  this.moon.castShadow=true;Object.assign(this.moon.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:1,far:60});this.moon.shadow.mapSize.set(1024,1024);this.moon.shadow.normalBias=.03;
  const {purple}=this;purple.position.set(0,7,12);const warm=new T.PointLight(0xffc98a,26,20,1.7);warm.position.set(9,4,-3);
  world.add(this.moon,this.moon.target,new T.HemisphereLight(0x9fb4e6,0x4a3d5c,1.25),purple,warm);
  world.add(platform(this.wave),walkway(),surroundings(this.wave),this.rim.group);this.pods=new Pods(this.plates,Array.from({length:POD_COUNT},(_,i)=>podLabel(i)));world.add(this.pods.group,this.beams);
  this.cast=new WheelieCast(shift,models,audio,lights.near,world);shift.seen=p=>this.inShot(p);
  for(const k of shift.kit)world.add(k);this.units=new WheelLights(lights,shift.kit,shift.tied);world.add(this.units.group);
  shift.spares.forEach((c,i)=>{c.add(spareCase('C'+podLabel(SPARES[i])));world.add(c);});
  for(const t of TRUCKS){const l=new Lorry(lorry,['#efc638','#e8edf2','#3f7fd0','#d8552e'][t]);world.add(l.root);this.trucks.push(l);}host.dataset.trucks=String(this.trucks.length);
  world.add(this.guide.tape,this.guide.feet,this.guide.arrow);this.way=new WayMarker(host);
  this.finale=new NyeFinale(phone,this.wave);this.finale.group.visible=true;this.wide.background=new T.Color(0x061324);this.wide.add(this.finale.group,this.eye.group,new T.HemisphereLight(0xe1edff,0x34435a,.85));
  this.quality=new JobQuality('big-wheelie',this.renderer,world,phone?1.5:1.6,()=>this.resize());
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(host);this.resize();this.raf=requestAnimationFrame(()=>this.loop());
  // Midnight comes without a hitch: its pictures are made ready now.
  this.wall=new RiverWall(this.wave,this.finale,lights.far,barrier);void this.renderer.compileAsync(this.wall.scene,this.far).catch(()=>{});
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
 /** Back along the river wall, to see every pod come on. */
 get isWall(){const u=this.time-this.showAt;return this.shift.state.phase==='show'&&faultPod(this.shift.state)===null&&u>WALL_AFTER&&u<=WIDE_AFTER;}
 skipWall(){if(this.isWall)this.showAt=this.time-WIDE_AFTER-.01;}
 private draw(dt:number){
  const s=this.shift,state=s.state,live=state.phase==='show',fault=faultPod(state);
  if(live&&this.showAt<0)this.showAt=this.time-(state.cue==='restored'?1:0);if(!live)this.showAt=-1;if(live&&fault!==null)this.showAt=Math.max(this.showAt,this.time-2);
  this.level+=((live?1:0)-this.level)*Math.min(1,dt*1.6);this.quality.frame();
  // The wash is three times as slow while there is work to do.
  const wall=this.isWall;this.wave.step(dt*(live&&fault===null?1:.32),live&&fault===null?1:.55);
  if(!wall)this.wall.lend(false);
  if(this.isWide){this.drawWide(fault);return;}
  if(wall){this.wall.draw(this.far,this.time-this.showAt-WALL_AFTER,this.time,p=>s.seat[p]!==null,p=>s.seat[p]!==null&&s.byYou.has(s.seat[p]!),this.reduced);this.way.hide();this.framed=false;this.renderer.render(this.wall.scene,this.far);this.stamp('wall');return;}
  this.wave.mix(this.dusk,.05,.5,this.purple.color);
  // A light in its pod is on: before midnight that is how you see which ones are done.
  s.seat.forEach((id,i)=>{const on=id!==null&&!s.holder(id)&&!live;this.lamps[i]=clamp(this.lamps[i]+(on?dt:-dt)*1.5,0,1);});
  const t=this.time;this.units.glow(this.level);
  this.pods.set(s.turn,i=>s.number(i),i=>Math.max(this.lamps[i]*.34,this.level<.02||fault!==null&&i===s.dark||s.seat[i]===null?0:this.level*(.75+.25*Math.sin(t*2.4+i*.4))),(i,c)=>{const q=podAt(i,s.turn);this.wave.mix(this.steady,q.y/(2*RIM),q.x/(2*RIM)+.5,c);});this.rim.spin(s.turn);this.lightBeams(t,fault);
  s.wagons.forEach((w,i)=>this.trucks[i].set(w));
  for(const id of s.tied){const p=s.kit[id].position,d=this.knot.copy(p).sub(this.camera.position),far=d.length();if(far>9||d.dot(this.camera.getWorldDirection(this.facing))<-.8)s.untie(id);}
  this.units.update(dt,this.camera.position,s.kit.findIndex((_,i)=>s.holder(i)===s.me));
  this.jim?.update(dt,this.camera);this.passed=-1;this.view(dt);if(this.passed>=0)this.pods.numbers[s.number(this.passed)-1].visible=false;this.guides();s.passing.shown(()=>{this.cast.update(dt,this.camera,this.renderer.domElement.height);this.renderer.render(this.world,this.camera);});this.stamp('platform');
 }
 private readonly white=new T.Color(0xffffff);/** What a pod looks like with its light on and no show running, and how far up each one is. */private readonly steady=new T.Color(0xffd9a0);private readonly dusk=new T.Color(0x9a5cff);private readonly lamps:number[]=Array(POD_COUNT).fill(0);
 /** Any of this pod is in the picture. */
 private inShot(p:number){if(this.isWide||this.isWall)return false;const q=podAt(p,this.shift.turn),b=this.ball;b.center.set(q.x,q.y+1,q.z+POD.long/2);return this.frustum.setFromProjectionMatrix(this.sight.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse)).intersectsSphere(b);}
 private readonly ball=new T.Sphere(new T.Vector3(),3);private readonly sight=new T.Matrix4();private readonly frustum=new T.Frustum();
 private lightBeams(t:number,fault:number|null){
  const on=this.level>.02;this.beams.visible=on;if(!on)return;const o=new T.Object3D(),c=new T.Color();(this.beams.material as T.ShaderMaterial).uniforms.level.value=this.level*1.5;
  for(let i=0;i<POD_COUNT;i++){const p=podAt(i,this.shift.turn),lit=(fault===null||i!==this.shift.dark)&&this.shift.seat[i]!==null;o.position.set(p.x+POD.side+LAMP.x,p.y+LAMP.y+.2,p.z+POD.stand+LAMP.z);o.rotation.set(.3+.12*Math.sin(t*.9+i),0,.14*Math.sin(t*.7+i*.6));o.scale.set(lit?1.1:.001,lit?7:.001,lit?1.1:.001);o.updateMatrix();this.beams.setMatrixAt(i,o.matrix);eyeShowColour(t,i/POD_COUNT,c);this.beams.setColorAt(i,c.lerp(this.white,.35));}
  this.beams.instanceMatrix.needsUpdate=true;if(this.beams.instanceColor)this.beams.instanceColor.needsUpdate=true;
 }
 private drawWide(fault:number|null){
  const age=this.reduced?5.45:Math.max(0,this.time-this.showAt-WIDE_AFTER),wide=this.far.aspect,col=new T.Color(),u=this.reduced?1:Math.min(1,age/9),e=u*u*(3-2*u),at=V(wide<1.1?0:-6*e,14+2*e,1);
  for(let i=0;i<POD_COUNT;i++){if(i===fault)col.setHex(0x050910);else if(this.wave.on)this.wave.mix(WHEEL_REST,...wheelPlace(i/32),col);else eyeShowColour(age,i/32,col);this.eye.pods.setColorAt(i,col);}this.eye.pods.instanceColor!.needsUpdate=true;this.finale.update(age,fault);
  this.far.position.copy(at).add(V(7,8,wide<1.1?78:62));this.far.lookAt(at);this.way.hide();this.framed=false;this.renderer.render(this.wide,this.far);this.stamp('wheel');
 }
 private stamp(view:'platform'|'wall'|'wheel'){const d=this.host.dataset;if(d.view!==view)d.view=view;const live=String(this.shift.state.phase==='show');if(d.renderedShow!==live)d.renderedShow=live;}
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
  if(h&&h.kind!=='signal'){this.followed=this.time;this.follow(h,k);return;}
  // Just taking hold: it does not go anywhere for that.
  if(!s.auto&&s.state.phase==='pods'&&!s.undoing&&this.time-this.followed<1.3&&s.me.root.position.z<SILL)return;
  // Bent over the straps: over the shoulder, near enough to see the hands.
  if(s.undoing){const q=s.me.root.position,y=s.me.root.rotation.y,f=V(Math.sin(y),0,Math.cos(y)),side=V(-f.z,0,f.x),u=s.kit[s.undoing.id].position;this.aim(V(q.x,tall?2.15:1.95,q.z).addScaledVector(f,-(tall?1.25:1.1)).addScaledVector(side,.95),V(u.x,.42,u.z+.25),k,tall?56:46);return;}
  const p=s.me.root.position,phase=s.state.phase;
  if(phase==='show'||phase==='ready'&&!h){const a=this.look;this.aim(V(Math.sin(a)*9+3,3.2,-7.5),V(0,3.2,7.5),k,tall?66:52);return;}
  if(phase==='dispatch'&&h||phase==='complete'){this.aim(V(p.x+3.4+Math.sin(this.look)*3,3.6,-4.4),V(p.x-1.2,1.1,-14),k,tall?58:46);return;}
  // Coming on: past the last truck, over the lights already in line, to the pods the early crew have filled.
  if(phase==='unload'&&!s.auto&&s.time<OPENING){const u=s.time/OPENING;this.aim(V(lerp(.9,.2,u),lerp(1.7,2.2,u)+levelAt(FAR[0].tail),FAR[0].tail+lerp(6.2,7.4,u)),V(0,1.75+levelAt(FAR[0].tail),FAR[0].tail),1,tall?64:52);return;}
  // Going down on the tail lift: still in the back of the lorry behind you, looking down over your shoulder.
  if(phase==='unload'){const w=s.wagons.find(w=>w.here&&w.away<.1&&Math.abs(p.x-w.x)<LORRY.half&&p.z>w.tail-1.2&&p.z<w.tail+LORRY.plate+.4);if(w){this.aim(V(clamp(p.x+.25,w.x-.6,w.x+.6),levelAt(w.tail)+LORRY.floor+2,Math.min(w.tail-.35,p.z-2.5)),V(p.x,p.y+.9,p.z+1.1),k,tall?64:52);return;}}
  // Waiting your turn at the trucks: all four, and who is on them.
  if(phase==='pack'&&p.z<-5&&!s.busy&&!s.auto||phase==='dispatch'&&!h){const a=this.look;this.aim(V(p.x*.35+Math.sin(a)*6,tall?6.4:4.8,TRUCK.foot+10.4+(1-Math.cos(a))*3),V(p.x*.1,.7,TRUCK.foot-.6),k*.6,tall?66:52);return;}
  // Just off the brake: the camera stays where it is, in the doorway behind you.
  if(p.z>SILL+.5&&!s.auto){this.aim(V(p.x+.3,1.9,p.z-2.7),V(p.x,.95,p.z+2.3),k,tall?68:52);return;}
  // The crew have it: over your own person's shoulder, a bit higher and further back.
  const yaw=(p.z<-6.6&&phase==='pack'?PI:0)+this.look,f=V(Math.sin(yaw),0,Math.cos(yaw));this.aim(V(clamp(p.x,-7,7),(tall?5.6:4.6)+p.y*.4,p.z).addScaledVector(f,-7.4),V(clamp(p.x,-7,7),.8+p.y,p.z).addScaledVector(f,1.6),k*.6,tall?58:48);
 }
 /** Close behind the player's shoulders, never inside a truck. */
 private follow(h:Hands,k:number){
  // On the way out of a pod it is in there with you, behind you, under the roof and clear of the light: one clean cut, not a swing through everybody.
  if(this.shift.inPod>=0&&h.body.z>EDGE-.2){const x=this.shift.door(this.shift.inPod),q=h.body;if(!this.leaving){this.leaving=true;this.framed=false;}this.leftAt=this.time;this.leftPod=this.shift.inPod;this.aim(V(x-.4,2,Math.min(q.z+3.1,SILL+POD.back-.15)),V(lerp(x-.1,q.x,.4),.85,q.z-2.4),k,this.upright?64:52);return;}
  const b=h.body,tall=this.upright,yaw=b.yaw+this.look,f=V(Math.sin(yaw),0,Math.cos(yaw)),/* With a pod to meet: further back, so there is night sky and wheel either side of it. */pod=h.kind==='push'&&this.shift.target>=0&&!h.back,back=pod?tall?6.3:4.9:h.kind==='push'?4.3:3.9,near=this.roomBehind(b,f,back,tall),floor=this.floor+=(this.shift.me.root.position.y-this.floor)*Math.min(1,k*2),high=(tall?2.75:2.45)+floor,eye=V(b.x-f.x*near,high,b.z-f.z*near);
  // Inside a lorry with you: under its roof and between its sides. Otherwise it stays outside one.
  for(const w of this.shift.wagons){if(!w.here||w.away>.1||Math.abs(eye.x-w.x)>LORRY.half+.1)continue;const inside=b.z<w.tail+1&&Math.abs(b.x-w.x)<LORRY.half;if(eye.z<w.tail+.3){if(inside){eye.y=Math.min(eye.y,levelAt(w.tail)+LORRY.floor+2.05);eye.x=clamp(eye.x,w.x-.8,w.x+.8);eye.z=Math.max(eye.z,w.tail-LORRY.body+.3);}else eye.z=w.tail+.3;}}
  // At the doorway: up over your own shoulder, off to the side your mate is not on, so the one inside is seen; then down
  // and in through the doorway behind you, under its roof, all in one move.
  const p=this.shift.target,atDoor=pod&&p>=0&&b.z>WAIT_Z-.9&&Math.abs(this.shift.door(p)-b.x)<1.9;this.door=clamp(this.door+(atDoor?1:-1)*Math.min(.1,Math.max(0,this.time-this.doorAt))*.9,0,1);this.doorAt=this.time;
  const w=T.MathUtils.smoothstep(this.door,0,1),into=T.MathUtils.smoothstep(b.z,SILL-.3,SILL+2.5),aside=this.shift.me.root.position.x<b.x?-1:1;
  if(pod&&w>0)eye.lerp(V(b.x+aside*lerp(tall?2.9:2.5,-.08,into),lerp(tall?4.6:3.3,2.32,into),b.z-lerp(tall?3.1:2.6,2.9,into)),w);
  // Its number is read by then, and would only swing past the camera.
  this.passed=pod&&w>.5&&into>.25?p:-1;
  // Just out of a pod: it comes out through the doorway after you, and stays behind you. Turned round at the edge any other
  // time: it stays on the platform, and swings out to the side of you.
  if(this.leaving){const door=this.shift.door(this.leftPod),z=b.z+3.1,out=T.MathUtils.smoothstep(SILL-.3-z,0,1.2);
   if(b.z<EDGE-3.7||this.time-this.leftAt>6||h.kind!=='feet'||Math.abs(b.x-door)>2.6&&out<.5){this.leaving=false;if(out<.5)this.framed=false;}
   else{eye.set(lerp(door-.15,b.x-f.x*1.2,out),2+.3*out,z);this.aim(eye,V(lerp(door+(b.x-door)*.7,b.x+f.x*1.2,out),.85,b.z-2.4),k,tall?64:52);return;}}
  if(b.z<EDGE&&eye.z>EDGE-.5){const over=eye.z-EDGE+.5;eye.z=EDGE-.5;eye.y+=over*.18;eye.x+=(b.x>0?-1:1)*over*.8;}
  // The higher it has to look from, the nearer to the player it looks.
  const on=Math.max(.3,2.5-Math.max(0,eye.y-high)*1.6);const look=V(b.x+f.x*on,(pod?1.02:.72)+floor,b.z+f.z*on);if(pod&&w>0)look.lerp(V(b.x+aside*lerp(.1,0,into),lerp(.7,.9,into),b.z+lerp(.75,1.5,into)),w);this.aim(eye,look,k,tall?pod?68:62:52);
 }
 /** Whoever or whatever is in the way behind the player goes round behind the camera: it comes in closer for them, and drifts back out. */
 private readonly knot=V(0,0,0);private readonly facing=V(0,0,0);private floor=0;private followed=-9;private leaving=false;private leftAt=-99;private leftPod=0;/** The pod whose number the camera is about to go under, or -1. */private passed=-1;private door=0;private doorAt=0;private room=9;private roomAt=0;
 private roomBehind(b:{x:number;z:number},f:T.Vector3,back:number,tall:boolean):number{
  const s=this.shift;let free=back;const look=(x:number,z:number,size:number)=>{const dx=b.x-x,dz=b.z-z,behind=dx*f.x+dz*f.z,side=Math.abs(dx*f.z-dz*f.x);if(behind>1.5&&behind<back+.6&&side<size+(tall?.75:1.25))free=Math.min(free,Math.max(3.3,behind-size-.35));};
  for(const a of s.all)if(a!==s.me&&a.root.visible&&Math.abs(a.root.position.y-s.me.root.position.y)<.3)look(a.root.position.x,a.root.position.z,.35);
  s.kit.forEach((k,id)=>{if(k.visible&&s.holder(id)!==s.me&&k.position.z<EDGE)look(k.position.x,k.position.z,.6);});
  const dt=Math.min(.1,Math.max(0,this.time-this.roomAt));this.roomAt=this.time;this.room=free<this.room?free:Math.min(free,this.room+dt*1.1);return this.room;
 }
 /** Tape where it goes, an arrow the way there, and a pointer when it is out of shot. */
 private guides(){
  const h=this.overview?null:this.shift.you,{tape,feet,arrow,posts,paint}=this.guide;tape.visible=feet.visible=arrow.visible=false;if(!h||h.kind==='signal'){this.way.hide();return;}
  const mark=h.kind==='push'?tape:feet;mark.visible=true;mark.position.set(h.goal.x,h.kind==='push'&&h.goal.z>EDGE?.03:this.shift.ground(h.goal.x,h.goal.z),h.goal.z);mark.rotation.y=h.goal.yaw;/* Only in a pod: never standing over the water before it comes. */const at=h.goal.z>EDGE?this.shift.target:0;if(h.kind==='push'&&(at<0||h.goal.z>EDGE&&Math.abs(this.shift.door(at)-h.goal.x)>1.6))mark.visible=false;posts.visible=mark===tape&&h.goal.z>EDGE;paint.color.setHex(h.ready||h.fit.on?0x63ef9c:0xffcf59);
  const [x,z]=h.route[0]??[h.goal.x,h.goal.z],b=h.body,dx=x-b.x,dz=z-b.z,d=Math.hypot(dx,dz);
  if(d>1.3&&!h.ready){const at=h.back?1.25:Math.min(d-.3,1.75);arrow.visible=true;arrow.position.set(b.x+dx/d*at,this.shift.ground(b.x+dx/d*at,b.z+dz/d*at)+.06+.02*Math.sin(this.time*5),b.z+dz/d*at);arrow.rotation.y=Math.atan2(dx,dz);}
  /* Near enough to read the number on the pod itself: the label would only say it again. */const own=this.shift.target,told=h.kind==='push'&&own>=0&&Math.abs(this.shift.door(own)-b.x)<PITCH*1.3&&b.z>0;if(h.fit.off>3.4&&!told)this.way.show({x:h.goal.x,z:h.goal.z,y:h.goal.z>EDGE?1.5:1},h.to,this.camera,this.host.clientWidth,this.host.clientHeight,this.upright?0:150);else this.way.hide();
 }
 destroy(){
  this.dead=true;cancelAnimationFrame(this.raf);this.observer.disconnect();this.quality.end();this.plates.dispose();this.cast.dispose();this.jim?.dispose(this.borrowed);this.world.environment?.dispose();disposePlantTree(this.world);disposePlantTree(this.wide);disposePlantTree(this.wall.scene);releaseBorrowedResources(this.borrowed);
  this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();this.way.root.remove();
 }
}

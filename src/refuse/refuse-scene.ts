import {siteLit} from '../render/day-look/site-lit';
import * as T from 'three';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {STRIDE,walkPhase} from '../barrier/mojo-motion';
import {dressSurface} from '../barrier/working-site-visuals';
import {actorLimbPose} from '../living-festival/actor-geometry';
import {Copies,Squad} from '../nye/crew-instancing';
import {disposePlantTree} from '../plant/native-plant';
import {audienceMesh,woodland} from '../render/event-scenery';
import {JobQuality} from '../render/job-quality';
import {V,clamp,lerp,type Actor} from '../site-service/crew-verbs';
import {yardSky} from '../site-service/event-yard-wear';
import {dress} from '../toilets/toilet-art';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewSkinId,type CrewTemplate} from '../render/crew-skin';
import {CrewTurnsUp} from '../render/arrivals/crew-turns-up';
import type {Floor} from '../render/arrivals/beats';
import {pedestrianRoute} from '../render/pedestrian-nav';
import {crewLineAt} from '../game/crew-chat';
import type {AudioEngine} from '../game/audio';
import {CabDoor,DOOR} from './cab-door';
import {CupInTheBin} from './cup-in-the-bin';
import {CASTORS,CLEANERS,LID_AT,LORRY_CREW,dressPublic,farStage,hedge,loadRefuseArt,type RefuseArt} from './refuse-art';
import {signalHands} from './refuse-banksman';
import {STUCK,fitOf} from './lorry-drive';
import {BIG,BODY,CONCOURSE,LORRY,TURNING,local,type Point,type Spot} from './refuse-plan';
import {HOOKED_Y,LID_OPEN,liftAt,litterHeight,poseLift,posePacker,poseWheels} from './refuse-rig';
import {RefuseRats} from './refuse-rats';
import {RatsView} from './refuse-rats-view';
import {RefuseSim,SLUNG,shoulder,type Agent} from './refuse-sim';
import {CHOOSE,COMPLETE,levelFor,type RefuseState} from './refuse-state';
import {frameTo,watchView} from '../venues/clear-view';
/** Draws the round exactly as the simulation has it, and films whatever the player is doing. */
const PI=Math.PI,turned=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** Who is on it. Nobody twice: the player and the cleaner beside them, the two off the lorry, and Rosa from the bar at the end. The other cleaners stay plain, and the picture never goes in close on them. */
export const WHO={me:'jake',mate:'terry',lever:'colin',banksman:'rigger',bar:'rosa'} as const satisfies Record<string,CrewSkinId>;
/** Rosa comes round the end of the bar and over to this bin: by it, and which way they then look. */
const BAR={x:13.1,z:-1.1},LAST_BIN={x:6.2,z:-4.1},BY_BIN={x:6.72,z:-4.78},TO_US=-2.75;
/** Seconds the empty field is looked at before Rosa sets off, and how long the thumb is up before the score. */
const LOOK=1.2,THUMB=1.9;
export type LorryView='behind'|'left'|'right'|'top';
/** Longest an arm will stretch, shoulder to wrist. */
const ARM=.6;
type Walk={x:number;z:number;phase:number;dx:number;dz:number;reach:number;lean:number;hands:[T.Vector3,T.Vector3]};
const SKY=[{sky:0xb9d3e4,sun:0xfff0d6,power:2.9,fill:1.35,env:.45},{sky:0xe0c9ae,sun:0xffd29a,power:2.7,fill:1.15,env:.42},{sky:0x6d7ba6,sun:0xffb98a,power:1.55,fill:1.25,env:.4}] as const;
export class RefuseScene{
 readonly world=new T.Scene();readonly renderer:T.WebGLRenderer;private readonly camera=new T.PerspectiveCamera(50,1,.12,200);private readonly quality:JobQuality;readonly sim:RefuseSim;
 private readonly crews:ReturnType<typeof makeMojoCrew>[]=[];private readonly actors=new Map<Agent,Actor>();private readonly walks=new Map<Agent,Walk>();private readonly squads:Squad[]=[];private readonly copies:Copies[]=[];
 private readonly liners:T.Group[]=[];private readonly rubbish:T.Group[]=[];private readonly spills:T.Group[]=[];private readonly oldBags:T.Group[]=[];private readonly carried:T.Group[]=[];private readonly rolls:T.Group[]=[];private readonly falling:{root:T.Group;t:number;x:number}[]=[];
 private readonly bins:{root:T.Group;lid:T.Group;castors:T.Group[];wheels:T.Group[];fills:T.Group[];x:number;z:number;yaw:number}[]=[];
 private readonly stage=farStage();private readonly crowd:ReturnType<typeof audienceMesh>;private readonly tape=new T.Group();private readonly arrow:T.Mesh;private readonly bay:T.Group;private readonly sun:T.DirectionalLight;
 private raf=0;private last=performance.now();private dead=false;private readonly observer:{disconnect():void};private newSize=false;private eyeAt=V(0,9,14);private lookAt=V(0,1,0);private framed=false;private overview=false;private orbitBy=0;private wasShot='';private lead:Agent|null=null;private leadAt=0;
 private readonly reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;view:LorryView='behind';look={yaw:0,pitch:0,zoom:1};/** How fast the crew work while they have it. */pace=1;
 /** For anybody steering by the numbers: which way the arrow points from where they face, and how far is left. */way={turn:0,off:0};
 readout={text:'',hint:'',ok:false,hot:false};onFrame?:()=>void;
 private readonly people:CrewCast;private readonly finished=new Map<Agent,CrewSkinId>();private readonly door:CabDoor;private readonly rosa=makeMojoCrew('performer',1);private cup:CupInTheBin|null=null;private end:CrewTurnsUp|null=null;private waited=0;/** the ending has been seen, or there is none to see */over=true;
 /** Rats, when the rubbish is left. They look at the round; it does not know they are there. */readonly rats:RefuseRats;private readonly ratsView:RatsView;
 static async create(host:HTMLElement,state:RefuseState,audio:AudioEngine):Promise<RefuseScene>{const sim=new RefuseSim(state),[art,me,mate]=await Promise.all([loadRefuseArt(sim.plan.things),loadCrewSkin(WHO.me),loadCrewSkin(WHO.mate)]);return new RefuseScene(host,sim,art,audio,me,mate);}
 private constructor(private readonly host:HTMLElement,sim:RefuseSim,private readonly art:RefuseArt,audio:AudioEngine,me:CrewTemplate|null,mate:CrewTemplate|null){if(import.meta.env.DEV)(window as any).__rr=this;
  this.sim=sim;const p=sim.plan,light=SKY[p.n-1];
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'outdoors',{hour:()=>[0,.3,.62][this.sim.plan.n-1]});Object.assign(this.renderer,{outputColorSpace:T.SRGBColorSpace,toneMapping:T.ACESFilmicToneMapping,toneMappingExposure:1.12});this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFShadowMap;
  this.renderer.domElement.setAttribute('aria-label','3D festival site with bins, cleaners and a dustbin lorry');host.prepend(this.renderer.domElement);
  this.world.background=new T.Color(light.sky);this.world.fog=new T.Fog(light.sky,50,125);this.world.environment=yardSky(this.renderer);this.world.environmentIntensity=light.env;
  this.sun=new T.DirectionalLight(light.sun,light.power);this.sun.castShadow=true;Object.assign(this.sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:70});this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.normalBias=.03;this.world.add(this.sun,this.sun.target,new T.HemisphereLight(0xe3efff,0x7c8460,light.fill));
  this.quality=new JobQuality('rubbish-round',this.renderer,this.world,1.5,()=>this.resize());
  this.buildGround();
  // Kit: one drawing for every kind, however many there are.
  const spots=(n:number)=>Array.from({length:n},()=>{const g=new T.Group();g.rotation.order='YXZ';this.world.add(g);return g;}),stand=(g:T.Group,s:Spot)=>{g.position.set(s.x,0,s.z);g.rotation.y=s.yaw;return g;};
  for(const [kind,model] of Object.entries(art.things)){const list=p.things.filter(t=>t.model===kind),roots=spots(list.length);list.forEach((t,i)=>stand(roots[i],t));this.copy(model,roots);}
  this.copy(art.site,spots(p.litter.length).map((g,i)=>stand(g,p.litter[i])));
  const n=p.litter.length;this.liners.push(...spots(n));this.rubbish.push(...spots(n));this.spills.push(...spots(n));this.oldBags.push(...spots(n));p.litter.forEach((l,i)=>{for(const g of [this.liners[i],this.rubbish[i],this.spills[i]])stand(g,l);});
  this.copy(art.liner,this.liners);this.copy(art.rubbish,this.rubbish);this.copy(art.litter,this.spills);this.carried.push(...spots(sim.cleaners.length));this.rolls.push(...spots(sim.cleaners.length));this.copy(art.roll,this.rolls);
  for(let i=0;i<4;i++)this.falling.push({root:spots(1)[0],t:9,x:0});this.copy(art.bag,[...this.oldBags,...this.carried,...this.falling.map(f=>f.root)]);
  for(const b of sim.big){const root=new T.Group(),part=(x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);root.add(g);return g;},castors=CASTORS.map(([x,z])=>part(x,0,z));this.world.add(root);
   this.bins.push({root,lid:part(0,LID_AT.y,LID_AT.z),castors,wheels:castors.map(c=>{const w=new T.Group();w.position.set(0,.1,-.04);c.add(w);return w;}),fills:[0,1,2].map(()=>part()),x:b.x,z:b.z,yaw:b.yaw});}
  this.copy(art.bin.body,this.bins.map(b=>b.root));this.copy(art.bin.lid,this.bins.map(b=>b.lid));this.copy(art.bin.castor,this.bins.flatMap(b=>b.castors));this.copy(art.bin.wheel,this.bins.flatMap(b=>b.wheels));art.bin.fills.forEach((f,i)=>this.copy(f,this.bins.map(b=>b.fills[i])));
  this.world.add(art.lorry.root);this.door=new CabDoor(art.lorry.root);this.people=new CrewCast(audio);
  // People.
  const team=(list:Agent[],role:'crew'|'performer',wear:(a:Actor,i:number)=>void)=>{const made:Actor[]=[];while(made.length<list.length){const c=makeMojoCrew(role,2);this.crews.push(c);made.push(...c.actors);}list.forEach((a,i)=>{if(!this.finished.has(a))wear(made[i],i);this.actors.set(a,made[i]);this.walks.set(a,{x:a.x,z:a.z,phase:0,dx:0,dz:0,reach:0,lean:0,hands:[V(-.2,.9,.3),V(.2,.9,.3)]});});const plain=list.filter(a=>!this.finished.has(a));for(const a of list)if(this.finished.has(a))this.world.add(this.actors.get(a)!.root);if(plain.length){const s=new Squad(plain.map(a=>this.actors.get(a)!));this.squads.push(s);this.world.add(s.group);}};
  const cast:[Agent,CrewSkinId,CrewTemplate|null|undefined][]=[[sim.cleaners[0],WHO.me,me],[sim.cleaners[1],WHO.mate,mate],[sim.crew[0],WHO.lever,undefined],[sim.crew[1],WHO.banksman,undefined]];for(const [a,who,model] of cast)if(model!==null)this.finished.set(a,who);
  team([...sim.cleaners,...sim.crew],'crew',(a,i)=>dress(a,i<sim.cleaners.length?CLEANERS:LORRY_CREW));team(sim.public,'performer',(a,i)=>dressPublic(a.root,i));
  // Without a model they are dressed like the rest of the crew.
  cast.forEach(([a,who,model],i)=>{const put=(m:CrewTemplate|null)=>{if(this.dead)return;if(m){this.people.add(who,this.actors.get(a)!,m,13+i*16);if(i>1)void this.renderer.compileAsync(this.world,this.camera);}else{this.finished.delete(a);dress(this.actors.get(a)!,i<2?CLEANERS:LORRY_CREW);}};if(model)put(model);else if(model===undefined)void loadCrewSkin(who).then(put);});
  const bar=this.rosa.actors[0];bar.root.visible=false;this.world.add(bar.root);void loadCrewSkin(WHO.bar).then(m=>{if(this.dead||!m)return;this.people.add(WHO.bar,bar,m,71);void this.renderer.compileAsync(this.world,this.camera);});
  this.crowd=audienceMesh(Array.from({length:90},(_,i)=>({position:V(-14+(i*7.3)%28,0,-27-(i*3.7)%7),seated:false,yaw:PI})),p.n*7);this.crowd.reveal(1);this.crowd.group.traverse(o=>{o.frustumCulled=false;});this.world.add(this.crowd.group);
  this.arrow=this.buildTape();this.bay=this.buildBay();this.rats=new RefuseRats(sim,this.reduced);this.ratsView=new RatsView(this.rats,()=>void this.renderer.compileAsync(this.world,this.camera));this.world.add(this.ratsView.group);
  this.observer=watchView(host,()=>{this.newSize=true;},()=>frameTo(this.camera,host));this.resize();this.raf=requestAnimationFrame(()=>this.loop());
 }
 private copy(model:T.Object3D,roots:T.Object3D[]){const c=new Copies(model,roots);this.copies.push(c);this.world.add(c.group);}
 private buildGround(){
  const p=this.sim.plan,flat=(w:number,d:number,x:number,z:number,y:number,kind:'grass'|'track',tile:number,tint:number)=>{const m=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-PI/2),new T.MeshStandardMaterial());dressSurface(m,kind,w/tile,d/tile);(m.material as T.MeshStandardMaterial).color.setHex(tint);m.position.set(x,y,z);m.receiveShadow=true;this.world.add(m);};
  flat(170,170,0,0,0,'grass',5,0xb4c79a);flat(44,CONCOURSE.z1-CONCOURSE.z0+1.4,0,(CONCOURSE.z0+CONCOURSE.z1)/2,.006,'track',4,0xc4bba3);flat(90,6.2,0,p.road,.007,'track',4,0xa9acac);
  const x0=Math.min(...p.big.map(b=>b.x),p.stop.x)-3,x1=Math.max(...p.big.map(b=>b.x),p.stop.x)+3;flat(x1-x0,p.road-1.2,(x0+x1)/2,(p.road+1.2)/2,.005,'track',4,0xb7b1a2);
  const trees=woodland(56,74,17);trees.group.position.set(0,0,-4);this.world.add(trees.group);const h=hedge(110);h.position.set(0,0,p.road+6.4);h.frustumCulled=false;this.world.add(h);this.stage.root.position.set(1,0,-41);this.world.add(this.stage.root);
 }
 private buildTape(){
  const m=new T.MeshBasicMaterial({color:0xffcf59,transparent:true,opacity:.95,depthWrite:false,side:T.DoubleSide}),strip=(w:number,d:number,x:number,z:number)=>{const o=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-PI/2),m);o.position.set(x,.03,z);this.tape.add(o);};for(const s of [-1,1]){strip(.07,1,s*.5,0);strip(1.07,.07,0,s*.5);}this.tape.visible=false;
  const s=new T.Shape([new T.Vector2(-.2,-.25),new T.Vector2(0,.4),new T.Vector2(.2,-.25),new T.Vector2(0,-.12)]),a=new T.Mesh(new T.ShapeGeometry(s).rotateX(PI/2),new T.MeshBasicMaterial({color:0x7ee0ff,transparent:true,opacity:.95,depthWrite:false,side:T.DoubleSide}));a.visible=false;this.world.add(this.tape,a);return a;
 }
 /** Where the lorry stops: two long lines, and a wide one across the back. */
 private buildBay(){const g=new T.Group(),m=new T.MeshBasicMaterial({color:0xffcf59,transparent:true,opacity:.9,depthWrite:false}),strip=(w:number,d:number,x:number,z:number)=>{const o=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-PI/2),m);o.position.set(x,.026,z);g.add(o);};for(const s of [-1,1]){strip(.12,9.4,s*1.52,0);strip(.9,.2,s*1.05,LORRY.front+.12);}strip(3.16,.26,0,-LORRY.rear-.3);const p=this.sim.plan.stop;g.position.set(p.x,0,p.z);g.rotation.y=p.yaw;g.visible=false;this.world.add(g);return g;}
 // ---- people --------------------------------------------------------------------
 /** Poses somebody from how far they really moved, so the standing foot stays put. */
 private person(a:Agent,dt:number){
  const actor=this.actors.get(a)!,w=this.walks.get(a)!,r=actor.root;r.visible=!a.gone;r.position.set(a.x,a.aboard??0,a.z);r.rotation.y=a.yaw;{const who=this.finished.get(a),k=who?this.people.skin(who):null;if(k)k.wheels=a.act.kind==='push'&&!!a.with;}
  let mx=a.x-w.x,mz=a.z-w.z,d=Math.hypot(mx,mz);w.x=a.x;w.z=a.z;if(d>.5)d=0;const on=d>1e-5&&dt>0;if(!on)mx=mz=0;w.phase+=walkPhase(d);if(a.gone)return;
  const c=Math.cos(a.yaw),n=Math.sin(a.yaw),k=Math.min(1,dt*9),gx=on?(mx*c-mz*n)/d*STRIDE:0,gz=on?(mx*n+mz*c)/d*STRIDE:0;w.dx+=(gx-w.dx)*k;w.dz+=(gz-w.dz)*k;
  const walking=on||Math.hypot(w.dx,w.dz)>.02,natural=[-1,1].map(s=>{const h=actorLimbPose(s as -1|1,w.phase,walking).hand;return V(h[0],h[1],h[2]);}),want=this.hands(a),ease=Math.min(1,dt*10);
  // Only the hands that are doing something leave their own swing.
  w.reach+=((want?1:0)-w.reach)*ease;w.lean+=((want?.lean??0)-w.lean)*ease;natural.forEach((h,i)=>{w.hands[i].lerp(want?.at[i]??h,Math.min(1,dt*13));});
  const extra={gait:{x:w.dx,z:w.dz},lean:w.lean};if(w.reach<.02){actor.pose(w.phase,walking,0,0,.76,extra);return;}
  actor.pose(w.phase,walking,want?.crouch??0,w.reach,.8,{...extra,hands:w.hands.map((h,i)=>{const s=actor.shoulders[i],v=h.clone().sub(s),l=v.length();return l>ARM?s.clone().addScaledVector(v,ARM/l):h;})});
 }
 /** Where each wrist wants to be, in their own frame; undefined leaves that arm to swing. */
 private hands(a:Agent):{at:[T.Vector3|undefined,T.Vector3|undefined];lean?:number;crouch?:number}|null{
  const {kind,u,at,signal}=a.act,own=(x:number,y:number,z:number)=>{const dx=x-a.x,dz=z-a.z,c=Math.cos(a.yaw),s=Math.sin(a.yaw);return V(dx*c-dz*s,y,dx*s+dz*c);},pair=(p:T.Vector3,gap:number,y=0):[T.Vector3,T.Vector3]=>[p.clone().add(V(-gap,y,0)),p.clone().add(V(gap,-y,0))];
  if(kind==='door'||kind==='climb'){const o=DOOR.wide*this.sim.door,r=kind==='door'?.47:.5,q=local(this.sim.lorry.pose,DOOR.x+r*Math.sin(o)+.03,DOOR.z1-r*Math.cos(o)),h=own(q.x,kind==='door'?1.32:1.45-(a.aboard??0),q.z);if(kind==='climb'&&u>.55)return null;return {at:h.x<0?[h,undefined]:[undefined,h],lean:.04};}
  if(kind==='bag'&&!at)return {at:[V(SLUNG.x,SLUNG.y-.02,SLUNG.z+.13),undefined]};
  if(kind==='push'&&a.with){const g=a.with,l=local(g,.3,-.66),r=local(g,-.3,-.66);return {at:[own(r.x,1.13,r.z),own(l.x,1.13,l.z)],lean:.05};}
  if(!at){if(kind==='signal'&&signal){const [r,l]=signalHands(signal,this.sim.time);return {at:[V(r[0],r[1],r[2]),V(l[0],l[1],l[2])]};}
   if(kind==='lever'){const g=this.lever(),h=own(g.x,g.y,g.z);return {at:h.x<0?[h,undefined]:[undefined,h],lean:.03};}return null;}
  const p=own(at.x,at.y,at.z);if(kind==='tie')return {at:pair(p,.07,.05*Math.sin(u*34)),lean:clamp((p.z-.45)*.6+(1.1-p.y)*.3,0,.26),crouch:clamp((1-p.y)*1.3,0,.45)};
  if(kind==='line')return {at:pair(p.add(V(0,.35*(1-u),-.12)),.2),lean:.12};if(kind==='drop')return u<.55?{at:pair(p,.06),lean:.08*u}:{at:[undefined,undefined]};if(kind==='hook')return {at:pair(p,.12,.04*Math.sin(u*20)),lean:.1};return null;
 }
 private lever(){return this.art.lorry.lever.localToWorld(V(1.32,.24,0));}
 // ---- everything else -----------------------------------------------------------
 private bagAt(g:T.Group,neck:{x:number;y:number;z:number},yaw:number,tilt=0,flat=1){g.visible=true;g.rotation.set(tilt,yaw,0);g.scale.set(1,1,flat);g.position.set(neck.x,neck.y,neck.z).sub(V(0,.73,0).applyEuler(g.rotation));if(g.position.y<0)g.position.y=0;}
 private place(dt:number){
  const sim=this.sim,rig=this.art.lorry;for(const a of sim.people)this.person(a,dt);
  sim.litter.forEach((l,i)=>{
   const held=l.pull>0,g=this.oldBags[i];this.liners[i].visible=!held&&l.line>.05;this.liners[i].position.y=.32*(1-Math.min(1,l.line));this.rubbish[i].visible=!held&&l.full>.02;this.rubbish[i].position.y=litterHeight(l.full);this.spills[i].visible=l.spilled;
   g.visible=false;if(l.neck){this.bagAt(g,l.neck,l.at.yaw);const s=held&&l.neck.y<1.75?.78:1;g.scale.set(s,1,s);}else if(l.bag)this.bagAt(g,{...l.bag,y:.73},l.at.yaw+.6);
  });
  sim.cleaners.forEach((a,i)=>{
   const g=this.carried[i],roll=this.rolls[i];g.visible=roll.visible=false;if(a.act.kind==='roll'){const h=this.actors.get(a)!.hands[1].getWorldPosition(V(0,0,0));roll.visible=true;roll.position.set(h.x,h.y-.07,h.z);roll.rotation.set(0,a.yaw+PI/2,-.95);}
   if(a.act.kind==='bag')this.bagAt(g,shoulder(a),a.yaw,.34,.74);else if(a.act.kind==='drop'&&a.act.at)this.bagAt(g,a.act.at,a.yaw,.34*(1-a.act.u),lerp(.74,1,a.act.u));
  });
  rig.root.visible=sim.lorryHere;const p=sim.lorry.pose;rig.root.position.set(p.x,0,p.z);rig.root.rotation.y=p.yaw;poseWheels(rig,p.rolled,-p.steer);this.door.open=sim.door;const lifting=sim.big.find(b=>b.where==='lift');poseLift(rig,lifting?sim.lift.u:0);rig.lever.rotation.x=lifting?-.42*clamp(sim.lift.v*4,-1,1):0;posePacker(rig,sim.packing??0);rig.load.visible=sim.load>0&&!(sim.packing!==null&&sim.packing>.6);
  const flash=sim.lorryHere&&sim.time*1.7%1<.5;for(const b of this.art.beacons){const m=b.material as T.MeshStandardMaterial;m.emissive.setHex(0xff9a1f);m.emissiveIntensity=flash?2.6:.15;}rig.root.updateMatrixWorld(true);
  sim.big.forEach((b,i)=>{
   const v=this.bins[i],q=v.root,up=b.where==='lift'&&liftAt(sim.lift.u).hooked;if(up){rig.socket.updateWorldMatrix(true,false);q.position.copy(rig.socket.localToWorld(V(0,HOOKED_Y,0)));rig.socket.getWorldQuaternion(q.quaternion);}else{q.position.set(b.x,0,b.z);q.quaternion.setFromAxisAngle(V(0,1,0),b.yaw);}
   v.lid.rotation.x=-LID_OPEN*b.lid;const level=b.where==='lift'?Math.ceil(levelFor(b.bags)*Math.min(1,sim.lift.left<=0?0:sim.lift.left+.2)):levelFor(b.bags);v.fills.forEach((f,k)=>{f.visible=k+1===level;});
   // Swivel wheels trail behind whichever way each corner is really going.
   const dx=b.x-v.x,dz=b.z-v.z,w=turned(b.yaw-v.yaw),c=Math.cos(b.yaw),s=Math.sin(b.yaw),lx=dx*c-dz*s,lz=dx*s+dz*c;v.x=b.x;v.z=b.z;v.yaw=b.yaw;if(Math.hypot(dx,dz)<1)CASTORS.forEach(([x,z],k)=>{const mx=lx+w*z,mz=lz-w*x,d=Math.hypot(mx,mz);if(d<.0008)return;const o=v.castors[k];o.rotation.y+=turned(Math.atan2(mx,mz)-o.rotation.y)*Math.min(1,d*14);v.wheels[k].rotation.x+=d/.1;});
  });
  for(const f of this.falling){f.root.visible=f.t<1;if(f.t>=1)continue;f.t+=dt*1.7;const a=rig.root.localToWorld(V(f.x,2.35,-4.05)),b=rig.root.localToWorld(V(f.x*.8,1.15,-3.55)),k=Math.min(1,f.t);this.bagAt(f.root,{x:lerp(a.x,b.x,k),y:lerp(a.y,b.y,k*k)+.3,z:lerp(a.z,b.z,k)},p.yaw+f.x*3,2.4-k,.9);}
  this.stage.show(sim.showOn&&sim.state.stage!==COMPLETE,sim.time);this.crowd.group.visible=sim.showOn;
 }
 /** A bag slides out of the tipped bin and into the back. */
 slid(){const f=this.falling.find(o=>o.t>=1);if(f){f.t=0;f.x=.45*Math.sin(this.sim.time*9);}}
 // ---- which way ------------------------------------------------------------------
 private pointTheWay(){
  const sim=this.sim,y=sim.you,paint=(this.tape.children[0] as T.Mesh).material as T.MeshBasicMaterial;this.bay.visible=sim.state.stage==='reverse'&&sim.lorryHere&&!sim.comingIn;this.tape.visible=this.arrow.visible=false;if(!y||!y.goal||y.press!==null)return;
  const bin=y.agent.with,at=bin??y.agent,g=y.goal,near=y.fit.off<1.4;this.way={off:y.fit.off,turn:turned((y.fit.off<.32?g.yaw:Math.atan2(g.x-at.x,g.z-at.z))-at.yaw)};this.tape.visible=true;this.tape.position.set(g.x,0,g.z);this.tape.rotation.y=g.yaw;this.tape.scale.set(bin?BIG.hx*2+.1:.8,1,bin?1.4:.8);paint.color.setHex(y.fit.on?0x5df09a:0xffcf59);paint.opacity=this.reduced?.95:.75+.25*Math.sin(sim.time*5);if(near)return;
  const next=sim.nextStep()??g,dx=next.x-at.x,dz=next.z-at.z,l=Math.hypot(dx,dz)||1,o=Math.min(bin?2.3:1.7,l*.8);this.way.turn=turned(Math.atan2(dx,dz)-at.yaw);this.arrow.visible=true;this.arrow.position.set(at.x+dx/l*o,.05,at.z+dz/l*o);this.arrow.rotation.y=Math.atan2(dx,dz);this.arrow.scale.setScalar(bin?2:1.7);
 }
 private read(){
  const sim=this.sim,y=sim.you,r=this.readout;Object.assign(r,{text:'',hint:'',ok:false,hot:false});if(!y)return;const p=sim.lorry.pose;
  if(y.mode==='drive'){if(sim.state.stage==='away'){r.text='OUT OF THE GATE';r.hint='follow the road';return;}if(sim.comingIn){r.text='DRIVE FORWARD';r.hint='on past the bins, then back to them';return;}
   const s=sim.signal;if(s){r.text=s.text;r.ok=s.signal==='hold';r.hot=s.signal==='left'||s.signal==='right'||s.signal==='forward';r.hint=s.signal==='hold'?'let go, that’s it':s.signal==='forward'?'then straight back again':Math.hypot(p.x-sim.plan.stop.x,p.z-sim.plan.stop.z)>9?'your banksman’s waiting at the bins':'watch your banksman';}return;}
  if(y.mode==='lever'){const l=sim.lift,u=l.u;if(l.left<=0){r.text=u<.2?'EASY…':'BRING IT DOWN';r.hint=u<.2?'gently on to its wheels':'it’s empty';r.ok=true;}else if(l.left<=STUCK+1e-6&&u>.8){r.text='SHAKE IT';r.hint='down and up, quick as you like';r.hot=true;}else if(u>.97){r.text='HOLD IT THERE';r.hint='let it slide out';r.ok=true;}else{r.text=u<.15?'RAISE IT':'TIP IT RIGHT OVER';r.hint=Math.round(u*100)+'% up';}}
 }
 // ---- filming --------------------------------------------------------------------
 setOverview(on:boolean){this.overview=on;this.orbitBy=0;}get isOverview(){return this.overview;}
 orbit(by:number){this.orbitBy=clamp(this.orbitBy+by,-1.3,1.3);}
 private resize(){const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight);frameTo(this.camera,this.host);this.renderer.setPixelRatio(this.quality.ratio);this.renderer.setSize(w,h,false);this.framed=false;}
 private get upright(){return this.camera.aspect<1;}
 private aim(eye:T.Vector3,at:T.Vector3,k:number,fov:number){this.framed=true;this.eyeAt.lerp(eye,k);this.lookAt.lerp(at,k);this.camera.position.copy(this.eyeAt);this.camera.lookAt(this.lookAt);const f=lerp(this.camera.fov,fov,Math.max(k,.12));if(Math.abs(f-this.camera.fov)>.01){this.camera.fov=f;this.camera.updateProjectionMatrix();}}
 /** Far enough off to fit this much in, whatever shape the screen is. */
 private fitting(at:T.Vector3,dir:T.Vector3,wide:number,high:number){const tv=Math.tan(46*PI/360),far=Math.max(wide/2/(tv*this.camera.aspect),high/2/tv)+2;return at.clone().addScaledVector(dir.normalize().applyAxisAngle(V(0,1,0),this.orbitBy),far);}
 private film(dt:number){
  const sim=this.sim,y=sim.you,p=sim.lorry.pose,light=(x:number,z:number)=>{this.sun.target.position.set(x,0,z);this.sun.position.set(x-11,sim.plan.n===3?13:20,z+13);},on=(x:number,yy:number,z:number)=>{const q=local(p,x,z);return V(q.x,yy,q.z);};
  const shot=this.overview?'all':y?y.mode==='drive'?'drive-'+this.view+(sim.state.stage==='reverse'&&!sim.comingIn):y.mode==='lever'?'lever':'foot':sim.state.stage;const cut=!this.framed||this.reduced||shot!==this.wasShot&&(shot.startsWith('drive')||this.wasShot.startsWith('drive')||shot==='lever'||this.wasShot==='lever'||this.wasShot==='all'||shot==='all');if(shot!==this.wasShot)this.orbitBy=0;this.wasShot=shot;const k=(rate:number)=>cut?1:1-Math.exp(-dt*rate);
  if(!this.over&&!this.overview&&this.end&&this.end.stage!=='waiting'){const r=this.rosa.actors[0].root.position,far=clamp(Math.hypot(r.x-BY_BIN.x,r.z-BY_BIN.z)/4,0,1),t=this.upright;this.aim(V(5.45-far*.5,1.5+far*.35,-7.75-far*1.6),V(lerp(6.6,r.x-.6,far),t?1.06:1.14,lerp(-4.6,r.z,far)),this.wasShot==='rosa'&&!this.reduced?1-Math.exp(-dt*5):1,t?46:38);this.wasShot='rosa';light(r.x,r.z);return;}
  if(this.overview||sim.state.stage===CHOOSE||sim.state.stage===COMPLETE){const at=V(0,.5,sim.plan.corner?3:0),wide=this.overview?32:20;this.aim(this.fitting(at,V(.12,this.overview?1.1:.55,1),wide,this.overview?24:12),at,k(2.4),46);light(0,2);return;}
  if(y?.mode==='drive'){
   const back=sim.state.stage==='reverse'&&!sim.comingIn,left=back?clamp(fitOf(p,sim.plan.stop).along,0,9):0,z=this.look.zoom,yaw=this.look.yaw;
   // Head out of the window, either side, looking down the length of it.
   if(this.view==='left'||this.view==='right'){const s=this.view==='left'?1:-1;this.aim(on(2.35*s,2.35,3.9),on(1.75*s,1.0,-9),1,this.upright?74:56);}
   else if(this.view==='top'){const h=(this.upright?25:15)*z,at=on(0,0,back?-3.5-left*.4:2);this.aim(at.clone().add(on(0,h,-.2)).sub(on(0,0,0)),at,cut?1:1-Math.exp(-dt*8),50);}
   else{const d=(back?(this.upright?12.5:10.5)+left*1.1:12)*z,h=(back?5.6+left*.42:5.4)*z*(1+this.look.pitch),q=V(-Math.sin(p.yaw+yaw)*d,h,-Math.cos(p.yaw+yaw)*d),at=on(back?sim.plan.side*.7:0,back?.9:1.8,back?-4.6-left*.45:3);this.aim(on(back?sim.plan.side*.7:0,0,back?-3:0).add(q),at,cut?1:1-Math.exp(-dt*7),this.upright?64:50);}
   light(p.x,p.z);return;}
  if(y?.mode==='lever'||!y&&sim.big.some(b=>b.where==='lift')){const s=1+(this.upright?.35:0),a=this.orbitBy,o=V(4.1*s,2.5*s,-3.6*s).applyAxisAngle(V(0,1,0),a),at=on(.35,1.75,-4.5);this.aim(on(.35+o.x,o.y+.4,-4.5+o.z),at,k(3),this.upright?56:48);light(p.x,p.z);return;}
  if(y){const b=y.agent.with??y.agent,yaw=b.yaw+this.orbitBy,f=V(Math.sin(yaw),0,Math.cos(yaw)),still=y.press!==null,side=still?1.5:0,solids=sim.solids(y.agent.with).filter(s=>s.halfX>1||s.halfZ>1);let d=y.agent.with?5.4:still?3:4.5,eye=V(0,0,0);
   for(;d>1.7;d-=.2){eye=V(b.x-f.x*d-f.z*side,2.3+d*.26,b.z-f.z*d+f.x*side);if(!solids.some(s=>{const c=Math.cos(s.yaw??0),n=Math.sin(s.yaw??0),x=eye.x-s.x,z=eye.z-s.z;return Math.abs(x*c-z*n)<s.halfX+.3&&Math.abs(x*n+z*c)<s.halfZ+.3&&(s.id.startsWith('barrier')?eye.y<1.3:true);}))break;}
   this.aim(eye,V(b.x+f.x*(still?1.2:3.4),still?1:.8,b.z+f.z*(still?1.2:3.4)),k(4.8),this.upright?60:52);light(b.x,b.z);return;}
  // Just watching: stay with one person for a while, then go to whoever is busiest.
  const busy=(a:Agent)=>a.gone?-9:(a.with?5:0)+(({tie:4,line:4,drop:4,hook:5,bag:3} as Record<string,number>)[a.act.kind]??(a.script?1:0));const known=[...this.finished.keys()],best=(known.length?known:[...sim.cleaners,...sim.crew]).sort((a,b)=>busy(b)-busy(a))[0],since=sim.time-this.leadAt;if(!this.lead||this.lead.gone||since>7||busy(this.lead)<1||since>1.2&&busy(best)>busy(this.lead)+1){this.lead=best;this.leadAt=sim.time;}
  const a=this.lead,at=V(a.x,1,a.z);this.aim(this.fitting(at,V(.35,.6,1),5.4,3.6),at,k(2.2),46);light(a.x,a.z);
 }
 // ---- the ending ------------------------------------------------------------------
 /** The last of it has gone out of the gate: Rosa shuts the bar. */
 finish(floor:Floor){
  const actor=this.rosa.actors[0],solids=[...this.sim.solids(),...this.sim.people.filter(a=>!a.gone).map(a=>({id:a.id,x:a.x,z:a.z,halfX:.24,halfZ:.24}))],way=pedestrianRoute(BAR,BY_BIN,solids);if(!way||way.length<2||!this.people.skin(WHO.bar)){this.over=true;return;}
  this.cup=new CupInTheBin(way,LAST_BIN,TO_US);this.world.add(this.cup.cup);/* There already while nobody is looking: a finished figure's feet stay where they stood last. */this.cup.place(actor,this.reduced?this.cup.seconds:0);this.end=new CrewTurnsUp(actor,this.cup,{floor,line:crewLineAt('rubbish-round','last-orders'),skin:()=>this.people.skin(WHO.bar),reducedMotion:this.reduced});this.waited=0;this.over=false;
 }
 skip(){if(!this.over){this.end?.skip();this.over=true;}}
 private ending(dt:number){const e=this.end;if(!e)return;if(e.stage==='waiting'&&(this.waited+=dt)>LOOK)e.start();e.update(dt);if(e.over||e.stage==='thumbs up'&&e.wait>THUMB)this.over=true;}
 // ---- running ----------------------------------------------------------------------
 private loop(){
  if(this.dead)return;this.raf=requestAnimationFrame(()=>this.loop());const now=performance.now(),gone=Math.min(.75,(now-this.last)/1000);this.last=now;if(document.hidden)return;
  // With the next picture, once: inside the observer itself Safari complains when the phone is turned.
  if(this.newSize){this.newSize=false;this.resize();}
  // Real time on slow pictures too: several small steps, never slow motion.
  const run=gone*this.pace,n=Math.max(1,Math.ceil(run/.05)),live=this.sim.state.stage!==CHOOSE&&this.sim.state.stage!==COMPLETE;for(let i=0;i<n;i++){if(live){this.sim.step(run/n);this.rats.step(run/n);}else this.sim.time+=run/n;this.place(run/n);}
  this.ending(gone);this.people.update(gone*(live?this.pace:1),this.camera,this.host.clientHeight);this.read();this.pointTheWay();this.squads.forEach(s=>s.update());for(const c of this.copies)c.update();this.film(gone);this.ratsView.update(run,this.camera);this.quality.frame(now);this.renderer.render(this.world,this.camera);
  const you=this.sim.you?.agent,body=you?.with??you;
  Object.assign(this.host.dataset,{rendered:'true',you:body?[body.x,body.z,body.yaw].map(n=>n.toFixed(3)).join(' '):'',rats:String(this.ratsView.shown),people:String([...this.finished.values(),WHO.bar].filter(w=>this.people.skin(w)).length),ending:this.end?.stage??'',door:this.sim.door.toFixed(2),turn:this.way.turn.toFixed(2),off:this.way.off.toFixed(2),clock:this.sim.time.toFixed(1),calls:String(this.renderer.info.render.calls),triangles:String(this.renderer.info.render.triangles)});this.onFrame?.();
 }
 destroy(){this.dead=true;this.ratsView.dispose();this.end?.dispose();this.cup?.dispose();this.people.dispose();this.rosa.dispose();cancelAnimationFrame(this.raf);this.observer.disconnect();this.quality.end();for(const c of this.crews)c.dispose();for(const o of this.crowd.owned)o.dispose();this.world.environment?.dispose();this.world.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();});disposePlantTree(this.world);this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();}
}

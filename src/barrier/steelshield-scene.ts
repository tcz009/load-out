import * as T from 'three';
import type {AudioEngine} from '../game/audio';
import {addBox} from '../forklift/forklift-rigs';
import {loadFleetGlb,type FleetGlb} from '../render/fleet-glb';
import {ManualForklift} from '../plant/manual-forklift';
import {F25,type Solid} from '../plant/forklift-motion';
import {PedestrianActors,SITE_WALK} from '../render/pedestrian-actors';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import {makeMojoCrew} from './mojo-crew-actor';
import {CrewWalk,tween,wrists,type CrewActor,type Script} from './section-carry';
import {logisticsWidth,slotYaw,type LogisticsJob,type LogisticsState} from './logistics-plan';
import {ARRIVE,BAYS,CHAINED,HOLD,LANDED,LORRY,SITE,START,STILLAGE,TMF,WORKED,deliveryAt,loadingAt,siteRun,type DeliveryPose,type MachinePose} from './steelshield-moves';
import {FOLDED,STACKS,TIN,crewBeats,stowY,stowYaw,stowZ,type CrewBeat,type PanelPose,type PersonPose} from './steelshield-crew';
import {SteelDrive} from './steelshield-drive';
import {SteelshieldWheel} from './steelshield-wheel';
import {TruckForklift} from './truck-forklift';
import {CrewSkin,loadCrewSkin} from '../render/crew-skin';
/** Drives the lorry and its forklift: the same person at the levers and on foot. */const LORRY_DRIVER='colin';
type Deps={scene:T.Scene;root:HTMLElement;audio:AudioEngine;job:LogisticsJob;pieces:ReadonlyMap<string,T.Group>;kit:(id:string)=>T.Group;people:PedestrianActors;view:HTMLElement;canvas:HTMLElement;exit:()=>void;stage:(text:string)=>void;crew:(k:string)=>void};
/** Who works the truck forklift. Only a preference: it is not part of the saved job. */
export type Hands='drive'|'watch';const HANDS_KEY='loadout.steelshield.hands.v1';
/** Where one of the pair stands to see the driver in, clear of both rows. */
const SIGNAL=V0(-5.2,-3.9);function V0(x:number,z:number){return new T.Vector3(x,0,z);}
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),Q=Math.PI/2;
/** Yard work at a pace worth watching; nothing is skipped. */
const RATE=1.4,ON_FOOT=1.25,CREW_PACE=1.75;
/** Clear of both machines while they work, by the front of the lorry. */
const WAIT=[V(-5.1,0,-5.5),V(-4.1,0,-5.3)],REST=[V(-4.35,0,-.2),V(-4.35,0,1.35)],DOOR=V(-9.35,0,LORRY.z-1.15);
/** Half the room a standing mate takes up. */
const MATE=.2;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
type Clock={kind:'unload'|'load';t:number;full:boolean;/** the player has given the word */go:boolean;/** the site forklift is already back in its place */parked?:boolean};
/** The SteelShield job as it really turns up: a lorry with its own crew, its own
 * forklift hung on the back, the site forklift helping, and two stillages. */
export class SteelshieldScene{
 readonly lorry=new T.Group();readonly stillages:T.Group[];readonly siteRoot=new T.Group();
 private glb:FleetGlb|null=null;private tmf:TruckForklift|null=null;private site:ManualForklift|null=null;private wheels:{node:T.Object3D;rest:T.Quaternion}[]=[];
 private tin:T.Group;private crew=makeMojoCrew('steelshield',2);private driver=makeMojoCrew('steelshield',1);private onFoot:CrewSkin|null=null;private gait=new CrewWalk();
 private clock:Clock|null=null;private script:Script|null=null;private carried:string|null=null;private aboard=true;private atWork=false;
 private stacks:string[][]=[[],[]];private shownY=new Map<string,number>();private pose:DeliveryPose=deliveryAt(WORKED);private away=true;private roll=0;private dead=false;private stage='';private last:LogisticsState|null=null;
 /** The player's own turn at the wheel, and where they left the machine afterwards. */
 private drive:SteelDrive|null=null;private wheel:SteelshieldWheel;private left:{x:number;z:number;heading:number;fork:number}|null=null;private leaveFull=true;private mast=0;private round=0;private look=0;hands:Hands='drive';
 private loops:ReturnType<AudioEngine['startYardLoop']>[]=[];private beep=0;private lastSite:MachinePose|null=null;private lastTmf:MachinePose|null=null;private road:T.Mesh[]=[];
 constructor(private d:Deps){
  this.stillages=BAYS.map(()=>{const s=d.kit('steelshield-transport-stillage');s.rotation.y=Q;d.scene.add(s);return s;});
  this.tin=d.kit('stage-hardware-tin');d.scene.add(this.tin,this.lorry,this.siteRoot);
  // The track the lorry comes in and goes out on.
  this.road.push(addBox(d.scene,[4.4,.02,60],[LORRY.x,-.012,0],'#8d918c'));for(const x of [-2.12,2.12])this.road.push(addBox(d.scene,[.08,.012,60],[LORRY.x+x,.004,0],'#e9e4ce'));
  for(const a of [...this.crew.actors,...this.driver.actors]){a.root.visible=false;d.scene.add(a.root);}
  try{if(localStorage.getItem(HANDS_KEY)==='watch')this.hands='watch';}catch{/* private mode */}
  this.wheel=new SteelshieldWheel(d.root,d.view,d.canvas,d.scene,{horn:()=>this.site?.horn(),site:()=>{if(this.drive?.callSite())this.wheel.say('Site forks are coming for the front one. Give them room.');},assist:()=>d.crew('assist'),manual:()=>{this.crewDrive(false);d.crew('manual');},exit:d.exit,leaving:()=>{}});
 }
 async load(){
  const [glb,tmf,site,colin]=await Promise.all([loadFleetGlb('FB26'),TruckForklift.create(LORRY_DRIVER),ManualForklift.create(this.d.audio,STILLAGE.pocket,SITE.forkTip,'terry'),loadCrewSkin(LORRY_DRIVER)]);
  if(this.dead){glb.dispose();tmf.dispose();site.dispose();return;}
  // GUESS: plain dark green lorry, nobody's livery.
  glb.setPaint('#2f4a3a');glb.setShadows(true,true);glb.root.rotation.y=Math.PI;this.glb=glb;this.lorry.add(glb.root);
  glb.root.traverse(o=>{if(o.name.startsWith('Wheel_'))this.wheels.push({node:o,rest:o.quaternion.clone()});});
  this.tmf=tmf;tmf.mount.position.set(0,0,-LORRY.tail+TMF.tailGap);tmf.mount.rotation.y=Math.PI;this.lorry.add(tmf.mount);this.d.scene.add(tmf.root);
  if(colin)this.onFoot=new CrewSkin(this.driver.actors[0],colin,3);
  this.site=site;this.siteRoot.add(site.root);this.apply(0);
 }
 /** True while the player has to wait for the kit. */
 get busy(){return !!this.script||!!this.drive||!!this.clock?.go&&!this.freed;}
 /** The picture belongs to the lorry and the machines. */
 get machinesOn(){return !!this.drive||!!this.clock?.go&&!this.freed;}
 /** Something on screen is still moving, whether or not the player can carry on. */
 get lively(){return !!this.script||!!this.clock||!!this.drive;}
 /** The driving camera, while somebody is driving. */
 get camera():T.PerspectiveCamera|null{return this.drive&&this.wheel.active?this.wheel.camera:null;}
 get driving(){return !!this.drive;}
 /** The crew have the wheel. */
 get crewDriving(){return !!this.drive?.assistOn;}
 crewDrive(on:boolean){if(this.drive&&this.drive.assistOn!==on)this.drive.toggleAssist();}
 /** What the forklift is on, for counting one move at a time. */
 get driveMove(){const d=this.drive;return d?[d.stage,d.target,d.carrying].join():'';}
 choose(h:Hands){this.hands=h;try{localStorage.setItem(HANDS_KEY,h);}catch{/* private mode */}}
 resize(){this.wheel.resize();}
 private get freed(){const c=this.clock;if(!c)return true;return c.kind==='unload'?c.t>=LANDED:!c.full&&c.t>=WORKED-CHAINED;}
 private say(s:string){if(s!==this.stage){this.stage=s;this.d.root.dataset.motionStage=s;this.d.stage(s);}}
 /** Put everything where a saved game says it is. Called on every state change. */
 sync(s:LogisticsState){
  this.last=s;
  const placed=new Set(s.placed),here=['pair','build','collect','strike','dispatch'].includes(s.phase);
  const want=STACKS.map(l=>l.filter(id=>!placed.has(id)&&id!==this.carried)),same=want.every((l,i)=>l.length===this.stacks[i].length&&l.every(id=>this.stacks[i].includes(id)));
  if(!same)this.stacks=want;
  if(!this.clock&&!this.script&&!this.drive){
   if(s.phase==='delivery'||s.phase==='strike-delivery'){this.clock={kind:'unload',t:0,full:s.phase==='delivery',go:false};this.aboard=s.phase==='delivery';this.away=false;this.pose=deliveryAt(0);}
   else {this.away=!here;this.pose=this.stood();this.aboard=s.phase==='complete';}
  }
  const show=!this.aboard;for(const [i,a] of this.crew.actors.entries())if(show&&!a.root.visible){this.d.people.move(a.root,REST[i],this.solids(s),0,true);a.root.visible=true;a.root.rotation.y=Q;}
  if(this.aboard)for(const a of this.crew.actors)a.root.visible=false;
  this.atWork=this.lively;this.apply(0);
 }
 restart(){this.halt();this.stacks=[[],[]];this.shownY.clear();}
 private halt(){this.endDrive();this.left=null;this.clock=null;this.script=null;this.carried=null;this.quiet();this.stage='';delete this.d.root.dataset.motionStage;}
 unload(s:LogisticsState){if(this.clock?.kind!=='unload')this.clock={kind:'unload',t:0,full:s.phase==='delivery',go:true};this.away=false;this.clock.go=true;if(reduced())this.clock.t=this.hands==='drive'?START-.05:WORKED-.05;}
 reload(full:boolean){
  // The film of the load starts with the machine nose out. Left the other way round, it is driven for them instead.
  if(this.hands==='drive'||this.left&&Math.sin(this.left.heading)<0){this.leaveFull=full;this.startDrive('load');return;}
  this.left=null;this.clock={kind:'load',t:reduced()?WORKED-.05:-1.1,full,go:true};}
 /** Everything stood where it is between deliveries. */
 private stood():DeliveryPose{const p=deliveryAt(WORKED);if(this.left)p.tmf={...p.tmf,...this.left};return p;}
 private startDrive(kind:'unload'|'load'){
  this.clock=null;this.mast=0;this.round=0;this.drive=new SteelDrive(kind,kind==='load'?this.left??undefined:undefined);if(this.hands==='watch')this.drive.toggleAssist();
  this.wheel.begin(this.drive);this.site?.start();this.pose=this.driven(0);this.say(this.hands==='watch'?'Forklift at work':'You have the forklift');
 }
 private endDrive(){if(!this.drive)return;this.drive=null;this.wheel.end();this.site?.stop();this.tmf?.driver.setFirstPerson(false);for(const k of ['drive','assist','carrying','siteForks'])delete this.d.root.dataset[k];}
 private driven(dt:number):DeliveryPose{
  const d=this.drive!,v=d.view(),p=deliveryAt(START),want=d.reachFor?1:0;this.mast+=T.MathUtils.clamp(want-this.mast,-dt*1.6,dt*1.6);if(d.stage==='hung'||v.mast<1)this.mast=v.mast;
  p.tmf={x:v.x,z:v.z,heading:v.heading,y:v.y,fork:v.fork,reach:TMF.reach*this.mast,steer:-d.motion.pose.steer*d.motion.chassis.maxSteer,rolled:d.motion.pose.roll*.34};p.site=d.siteMachine;p.chains=0;
  p.stillages=d.boxes.map((b,i)=>({x:b.at.x,y:b.at.y,z:b.at.z,on:d.carrying===i||i===1&&d.siteCarrying?'forks' as const:b.at.y>1?'lorry' as const:'ground' as const}));p.driver={...p.driver,seat:true,out:true,busy:false,climb:0};return p;
 }
 /** Everything hard in the yard the player could drive into. */
 private hard():Solid[]{
  const out:Solid[]=[{id:'wall',x:0,z:-8.4,hx:9.2,hz:1},{id:'box',x:-8.65,z:-6.2,hx:.8,hz:.9},{id:'edge',x:-22,z:0,hx:4,hz:60},{id:'edge',x:16,z:0,hx:4,hz:60},{id:'edge',x:0,z:24,hx:40,hz:4},{id:'edge',x:0,z:-19,hx:40,hz:4}];
  for(const s of this.solids())if(s.id.startsWith('welfare')||s.id.startsWith('panel-'))out.push({id:s.id.startsWith('panel-')?'panel':'tent',x:s.x,z:s.z,hx:s.halfX,hz:s.halfZ,yaw:s.yaw??0});
  for(const a of this.crew.actors)if(a.root.visible)out.push({id:'person',x:a.root.position.x,z:a.root.position.z,hx:.24,hz:.24,y1:1.8});return out;
 }
 private driveFrame(dt:number){
  const d=this.drive!,read=this.wheel.read(),hard=this.hard();let left=dt;
  while(left>1e-4&&d.stage!=='done'){const s=Math.min(1/40,left);left-=s;const r=d.step(read,s,hard);if(r.say)this.wheel.say(r.say);
   if(r.event==='pickup')this.sound('kit.barrier_1',.7);else if(r.event==='home'||r.event==='drop')this.sound('kit.steeldeck_2',.7);else if(r.event==='down'||r.event==='hung')this.sound('machine.lift_stop',.6);else if(r.event==='bump'&&r.say)this.sound('kit.barrier_2',.8);}
  this.pose=this.driven(dt);const v=d.view();this.site?.sound(dt,{...d.motion.pose,fork:v.fork-v.y},d.input);this.wheel.frame(d,this.tmf!,dt);
  const p=d.motion.pose,s=this.d.root.dataset;s.motionStage=d.stage==='hung'?'Forklift down off the lorry':d.stage==='mount'?'Forklift back on the lorry':d.stage==='park'?'Park up':d.motion.carrying?'Carry the stillage':'In under the stillages';
  s.fork=[p.x,p.z,p.heading,p.fork,p.speed,p.shift].map(n=>n.toFixed(3)).join(',');s.drive=d.stage;s.carrying=String(d.motion.carrying);s.assist=String(d.assistOn);s.knocks=String(d.knocks);s.siteForks=d.siteDone?'done':d.site?'working':'parked';
  if(d.stage!=='done')return false;
  if(d.kind==='unload'){this.left={x:v.x,z:v.z,heading:v.heading,fork:p.fork};this.endDrive();this.pose=this.stood();return true;}
  // Hung and home: chains on, everybody aboard, and away, exactly as when the crew do it.
  this.endDrive();this.left=null;this.clock={kind:'load',t:WORKED-START,full:this.leaveFull,go:true,parked:true};return true;
 }
 fit(id:string){this.take(id,false);}
 strike(id:string){this.take(id,true);}
 /** From here the panel belongs to the pair, even before they reach it. */
 private take(id:string,back:boolean){
  const slot=this.d.job.slots.find(q=>q.id===id)!,bay=slot.id.startsWith('A')?0:1,layer=back?this.stacks[bay].length:Math.max(0,this.stacks[bay].indexOf(id)),beats=crewBeats(slot,layer,CREW_PACE),list=back?[...beats].reverse():beats;
  if(!back)this.stacks[bay]=this.stacks[bay].filter(x=>x!==id);this.carried=id;this.panel(id,list[0].at(back?1:0).panel);this.script=this.carry(id,back,bay,layer,list);
 }
 private *carry(id:string,back:boolean,bay:0|1,layer:number,list:CrewBeat[]):Script{
  // Nobody walks in among the machines: wait until both have parked.
  while(this.clock||this.drive)yield;
  const first=list[0].at(back?1:0);this.say(back?'Back to the panel':'Over to the stillage');yield* this.walkTo(first.people,back?id:undefined);
  this.sound('kit.barrier_1',.6);const from=this.crew.actors.map(q=>q.root.position.clone());yield* tween(.35,u=>this.place(first.people.map((p,i)=>({...p,x:T.MathUtils.lerp(from[i].x,p.x,u),z:T.MathUtils.lerp(from[i].z,p.z,u),reach:p.reach*u,crouch:p.crouch*u}))));
  for(const b of list){this.say(b.name);yield* tween(b.t,u=>{const f=b.at(back?1-u:u);this.panel(id,f.panel);this.place(f.people);},false);if(b.name==='Walk it up'||b.name==='Down on the line')this.sound(back?'kit.barrier_2':'kit.steeldeck_2',.55);}
  const end=list[list.length-1].at(back?0:1);this.sound('kit.barrier_2',.8);yield* tween(.3,u=>this.place(end.people.map(p=>({...p,reach:p.reach*(1-u),crouch:p.crouch*(1-u)}))));
  if(back){this.stacks[bay].push(id);this.shownY.set(id,stowY(layer));}this.carried=null;
 }
 private *walkTo(goals:readonly PersonPose[],skip?:string):Script{
  let stuck=0;while(true){const dt=yield,from=this.crew.actors.map(a=>a.root.position.clone());let done=true;const solids=this.solids(undefined,skip);
   this.crew.actors.forEach((a,i)=>{const g=goals[i],there=this.go(a,V(g.x,0,g.z),solids,dt/CREW_PACE*SITE_WALK);this.face(a,there?g.yaw:null,dt);if(!there||Math.abs(Math.sin((g.yaw-a.root.rotation.y)/2))>.04)done=false;this.gait.pose(a);});
   if(done)return;stuck=this.crew.actors.some((a,i)=>a.root.position.distanceTo(from[i])>.004)?0:stuck+dt;if(stuck>6){goals.forEach((g,i)=>this.crew.actors[i].root.position.set(g.x,0,g.z));return;}}
 }
 /** Everybody else on foot is as solid as the kit: nobody walks through a mate. */
 private go(a:CrewActor,goal:T.Vector3,solids:readonly PedestrianSolid[],budget:number){
  const mates=[...this.crew.actors,...this.driver.actors].flatMap((o,k)=>o===a||!o.root.visible?[]:[{id:'mate-'+k,x:o.root.position.x,z:o.root.position.z,halfX:MATE,halfZ:MATE}]);
  return this.d.people.move(a.root,goal,[...solids,...mates],budget);
 }
 private before=new WeakMap<T.Object3D,T.Vector3>();
 /** Look where you are going, or, once there, at the work. */
 private face(a:CrewActor,yaw:number|null,dt:number){
  const r=a.root,b=this.before.get(r)??r.position.clone(),m=r.position.clone().sub(b);this.before.set(r,r.position.clone());const want=yaw??(m.x*m.x+m.z*m.z>1e-7?Math.atan2(m.x,m.z):r.rotation.y);
  r.rotation.y+=T.MathUtils.clamp(Math.atan2(Math.sin(want-r.rotation.y),Math.cos(want-r.rotation.y)),-dt*8,dt*8);
 }
 private place(people:readonly PersonPose[]){this.crew.actors.forEach((a,i)=>{const p=people[i];a.root.visible=true;a.root.position.set(p.x,0,p.z);a.root.rotation.y=p.yaw;this.before.set(a.root,a.root.position.clone());this.gait.pose(a,p.crouch,p.reach,.9,wrists(a,p.hands),p.crouch*.26);});}
 private panel(id:string,p:PanelPose){const g=this.d.pieces.get(id)!,k=g.scale.x;g.visible=true;g.scale.z=k*T.MathUtils.lerp(FOLDED,1,p.props);g.position.set(p.x,p.y,p.z);g.rotation.set(p.flat*Q,p.yaw,0,'YXZ');}
 /** Kit that is not in anyone's hands: on its stillage, or stood in its bay. */
 private stock(dt:number){
  const s=this.pose.stillages;this.stillages.forEach((g,i)=>{g.visible=!this.away;g.position.set(s[i].x,s[i].y,s[i].z);g.rotation.set(0,Q,0);this.ride(g,i);});
  this.tin.visible=!this.away;this.tin.position.set(s[1].x+TIN.x,s[1].y+STILLAGE.base,s[1].z+TIN.z);this.tin.rotation.set(0,Q,0);this.ride(this.tin,1);
  for(const [bay,list] of this.stacks.entries())list.forEach((id,layer)=>{
   const slot=this.d.job.slots.find(q=>q.id===id)!,kind=slot.kind,yaw=stowYaw(kind),h=kind==='shield-high'?3.3:2.4,to=stowY(layer),from=this.shownY.get(id)??to,y=Math.abs(to-from)<.002?to:from+(to-from)*Math.min(1,dt*5);this.shownY.set(id,dt?y:to);
   this.panel(id,{x:s[bay].x-Math.sin(yaw)*h/2,y:s[bay].y+(dt?y:to),z:s[bay].z+stowZ(kind)-Math.cos(yaw)*h/2,yaw,flat:1,props:0});this.ride(this.d.pieces.get(id)!,bay);if(this.away)this.d.pieces.get(id)!.visible=false;});
  for(const slot of this.d.job.slots)if(slot.id!==this.carried&&!this.stacks.some(l=>l.includes(slot.id)))this.panel(slot.id,{x:slot.x,y:0,z:slot.z,yaw:slotYaw(slot),flat:0,props:1});
 }
 /** Turn and lean a piece with the stillage it is on: on the player's forks that is not always square. */
 private ride(o:T.Object3D,i:number){
  const b=this.drive?.boxes[i].at;if(!b||b.yaw===Q&&!b.pitch)return;const to=new T.Quaternion().setFromEuler(new T.Euler(-(b.pitch??0),b.yaw,0,'YXZ')).multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),-Q)),c=V(b.x,b.y,b.z);
  o.position.sub(c).applyQuaternion(to).add(c);o.quaternion.premultiply(to);
 }
 private apply(dt:number){
  const p=this.pose;this.lorry.visible=!this.away;this.lorry.position.set(LORRY.x,0,p.lorryZ);
  for(const w of this.wheels)w.node.quaternion.copy(w.rest).multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),-p.lorryZ/.49));
  if(this.tmf){this.tmf.root.visible=!this.away;this.tmf.pose(p.tmf,dt,p.chains,this.drive?.motion.pose,this.drive?.input);this.tmf.driver.root.visible=p.driver.seat;}
  if(this.site){const f=p.site,root={x:f.x-Math.sin(f.heading)*SITE.axle,z:f.z-Math.cos(f.heading)*SITE.axle};this.site.sync({x:root.x,z:root.z,heading:f.heading,speed:this.speed(f,this.lastSite,dt),steer:-f.steer/F25.maxSteer,roll:f.rolled/.35,fork:f.fork,tilt:0,shift:0} as never,dt);}
  this.stock(dt);this.walkDriver(dt);
 }
 private speed(now:MachinePose,last:MachinePose|null,dt:number){return last&&dt?(now.rolled-last.rolled)/dt:0;}
 private walkDriver(dt:number){
  const a=this.driver.actors[0],q=this.pose.driver,r=a.root;r.visible=!this.away&&q.out&&!q.seat;if(!r.visible)return;
  this.gait.dt=dt;const y=q.climb*.55;r.position.set(q.x+q.climb*.72,y,q.z);this.face(a,q.busy||q.climb>0?Q:null,dt);
  if(q.busy){const w=.25*Math.sin(this.roll*7);a.pose(0,false,.35,1,.95+w*.3);}else if(q.climb>0)a.pose(0,false,.3,.8,1.2);else this.gait.pose(a);this.onFoot?.update(dt);
 }
 /** Where each of the crew wants to be when nobody has asked them for anything. */
 private idle(dt:number){
  if(this.drive){this.alongside(dt);return;}
  const c=this.clock;this.gait.dt=dt;const boarding=c?.kind==='load'&&c.full;
  if(c?.kind==='unload'&&this.aboard&&c.t>ARRIVE+.6){this.aboard=false;this.crew.actors.forEach((a,i)=>{a.root.visible=true;a.root.position.set(DOOR.x,0,DOOR.z);this.d.people.move(a.root,DOOR.clone().add(V(0,0,i*.6)),[],0,true);a.root.rotation.y=Q;});}
  const solids=this.solids(),machines=!!c&&(c.kind==='load'||c.t<WORKED-.1);
  this.crew.actors.forEach((a,i)=>{
   if(!a.root.visible)return;const goal=boarding?DOOR:machines?WAIT[i]:REST[i],there=this.go(a,goal,solids,dt*SITE_WALK);this.face(a,there?Q*.6:null,dt);this.gait.pose(a);
   if(boarding&&Math.hypot(a.root.position.x-DOOR.x,a.root.position.z-DOOR.z)<.35){a.root.visible=false;this.aboard=this.crew.actors.every(b=>!b.root.visible);}
  });
 }
 /** While the player drives: one sees them in, the other walks the line and looks over every bay. */
 private alongside(dt:number){
  const [a,b]=this.crew.actors,p=this.pose.tmf,solids=this.solids();this.gait.dt=dt;
  if(a.root.visible){const there=this.go(a,SIGNAL,solids,dt*SITE_WALK),far=Math.hypot(p.x-a.root.position.x,p.z-a.root.position.z);this.face(a,there?Math.atan2(p.x-a.root.position.x,p.z-a.root.position.z):null,dt);
   if(there&&far<11&&this.drive!.stage==='work'&&Math.abs(this.drive!.motion.pose.speed)>.08)a.pose(0,false,0,.85,1.3+.22*Math.sin(this.roll*4.2));else this.gait.pose(a);}
  if(b.root.visible){const slot=this.d.job.slots[this.round%this.d.job.slots.length],n=slotYaw(slot),goal=V(slot.x+Math.sin(n)*1.05,0,slot.z+Math.cos(n)*1.05),there=this.go(b,goal,solids,dt*1.5);this.face(b,there?n+Math.PI:null,dt);
   if(!there){this.look=0;this.gait.pose(b);}else{this.look+=dt;const u=Math.sin(Math.PI*Math.min(1,this.look/2.2));this.gait.pose(b,u*.8,u*.5);if(this.look>2.4){this.look=0;this.round++;}}}
 }
 solids(s?:LogisticsState,skip?:string):PedestrianSolid[]{
  const p=this.pose,out:PedestrianSolid[]=[-.4,3.6].map(x=>({id:'welfare-tent-'+x,x,z:-5.7,halfX:1.55,halfZ:1.2}));
  for(const slot of this.d.job.slots)if(slot.id!==this.carried&&slot.id!==skip&&!this.stacks.some(l=>l.includes(slot.id))){const n=slotYaw(slot);out.push({id:'panel-'+slot.id,x:slot.x+Math.sin(n)*.03,z:slot.z+Math.cos(n)*.03,halfX:logisticsWidth(slot.kind)/2,halfZ:.36,yaw:n});}
  const f=p.site,mid=(SITE.rear+SITE.forkTip)/2-SITE.axle;out.push({id:'site-forklift',x:f.x+Math.sin(f.heading)*mid,z:f.z+Math.cos(f.heading)*mid,halfX:SITE.half+.05,halfZ:(SITE.forkTip-SITE.rear)/2,yaw:f.heading});
  if(this.away)return out;
  p.stillages.forEach((q,i)=>{if(q.y<1)out.push({id:'stillage-'+i,x:q.x,z:q.z,halfX:STILLAGE.hx,halfZ:STILLAGE.hz});});
  const m=p.tmf,c=(TMF.tip-TMF.tail)/2;out.push({id:'truck-forklift',x:m.x+Math.sin(m.heading)*c,z:m.z+Math.cos(m.heading)*c,halfX:TMF.half,halfZ:(TMF.tip+TMF.tail)/2,yaw:m.heading});
  out.push({id:'lorry',x:LORRY.x,z:p.lorryZ-(LORRY.tail+LORRY.front)/2,halfX:LORRY.side,halfZ:(LORRY.front-LORRY.tail)/2});return out;
 }
 private words(p:DeliveryPose,c:Clock){
  const off=c.kind==='unload';if(!off&&c.t<0)return 'Stand clear, machines working';const t=off?c.t:WORKED-c.t;
  if(t<ARRIVE)return off?'Lorry coming in':'Lorry away';
  if(t<HOLD)return off?(p.driver.busy?'Chains off the forklift':'Crew out of the cab'):(p.driver.busy?'Chains on':'Driver back to the cab');
  if(p.tmf.y>0)return off?'Forklift down off the lorry':'Forklift back on the lorry';
  if(p.stillages.some(s=>s.on==='forks'))return off?'Stillages off, both forklifts':'Stillages on, both forklifts';
  return off?(t>LANDED?'Machines parking up':'Round to the side of the lorry'):(p.stillages.every(s=>s.on==='lorry')?'Round to the back of the lorry':'In under the stillages');
 }
 /** One frame. Returns true if anything moved. */
 update(raw:number){
  if(!this.tmf)return false;const dt=Math.min(.12,raw);this.roll+=dt;let done=false;
  const c=this.clock;
  if(this.drive)done=this.driveFrame(dt);
  else if(c){
   const t=c.kind==='unload'?c.t:WORKED-c.t,rate=reduced()?60:t<ARRIVE?1:t<HOLD?(c.go?ON_FOOT:1):RATE;
   // It stands chained on the back of the lorry until the player takes delivery.
   const mine=c.kind==='unload'&&c.go&&this.hands==='drive',stop=c.kind==='unload'&&!c.go?CHAINED:mine?START:WORKED;c.t=Math.min(stop,c.t+dt*rate);
   this.pose=c.kind==='unload'?deliveryAt(c.t):loadingAt(Math.max(0,c.t));if(c.parked)this.pose.site=siteRun(0).pose;this.say(this.words(this.pose,c));if(this.left&&c.kind==='unload')this.left=null;
   if(mine&&c.t>=START)this.startDrive('unload');
   else    if(c.t>=WORKED&&(c.kind==='unload'||this.aboard||!c.full||reduced())){this.clock=null;done=true;if(c.kind==='load'){this.away=true;this.pose=deliveryAt(WORKED);if(c.full)this.aboard=true;}else if(this.aboard){this.aboard=false;}if(this.aboard)for(const a of this.crew.actors)a.root.visible=false;}
  }
  this.apply(dt);this.engines(dt);
  this.gait.dt=dt*(reduced()?26:CREW_PACE);
  if(this.script){const waiting=!!this.clock,step=this.gait.dt;if(waiting){this.idle(dt);this.gait.dt=step;}if(this.script.next(step).done){this.script=null;done=true;}}
  else this.idle(dt);
  this.crewSeen();if(done&&!this.lively){this.stage='';delete this.d.root.dataset.motionStage;if(this.last)this.sync(this.last);}
  this.d.root.dataset.lorry=this.away?'away':this.pose.lorryZ>LORRY.z+.02?'arriving':this.pose.lorryZ<LORRY.z-.02?'leaving':'parked';
  this.d.root.dataset.lorryForklift=this.away?'away':this.pose.tmf.y>0?'on-lorry':'on-ground';this.d.root.dataset.stillages=this.away?'away':this.pose.stillages.map(s=>s.on).join(' ');
  return true;
 }
 private crewSeen(){if(!this.aboard)for(const a of this.crew.actors)if(!a.root.visible&&!(this.clock?.kind==='load'&&this.clock.full)){a.root.visible=true;}}
 private sound(id:string,volume:number){void this.d.audio.playYard(id,{volume});}
 private engines(dt:number){
  const p=this.pose,a=this.d.audio,moving=(n:MachinePose,l:MachinePose|null)=>l?(n.rolled-l.rolled):0,s=moving(p.site,this.lastSite),m=this.drive||p.tmf.y>0?0:moving(p.tmf,this.lastTmf);this.lastSite=p.site;this.lastTmf=p.tmf;
  const on=this.drive?!!this.drive.site&&!this.drive.siteDone:!!this.clock&&!reduced()&&(this.clock.go||p.lorryZ>LORRY.z+.02);
  if(on&&!this.loops.length)this.loops=[a.startYardLoop('machine.diesel_idle',{volume:.55,rate:.95,fadeIn:.3}),a.startYardLoop('machine.diesel_pull',{volume:.0001,rate:.8,fadeIn:.2})];
  if(!on)this.quiet();else {const k=Math.min(1,(Math.abs(s)+Math.abs(m)+(p.lorryZ!==LORRY.z?.06:0))/Math.max(.001,dt)/5);this.loops[1]?.setVolume(k>.03?.15+k*.55:.0001);this.loops[1]?.setRate(.75+k*.4);}
  if(on&&(s<-.002||m<-.002)){this.beep+=dt;if(this.beep>.85){this.beep=0;this.sound('machine.reverse_beep',.6);}}else this.beep=.6;
 }
 private quiet(){for(const l of this.loops)l.stop(.2);this.loops=[];}
 dispose(){this.dead=true;this.drive=null;this.wheel.dispose();this.quiet();this.crew.dispose();this.onFoot?.dispose();this.driver.dispose();this.tmf?.dispose();this.site?.dispose();this.glb?.dispose();for(const m of this.road){m.geometry.dispose();m.removeFromParent();}for(const s of [...this.stillages,this.tin,this.lorry,this.siteRoot])s.removeFromParent();}
}

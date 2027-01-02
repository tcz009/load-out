import * as T from 'three';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk} from '../barrier/section-carry';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {addBox} from '../forklift/forklift-rigs';
import {Copies} from '../nye/crew-instancing';
import {welded} from '../render/scene-performance';
import {buildPalletArt} from '../render/pallet-models';
import {Crosser,PERSON} from '../scissor/scissor-plan';
import {YARD_PROP_URLS,briefly,buildEventYard,loadYardDressing,yardLight,type EventYard} from '../site-service/event-yard';
import {TOURING_MODEL_URLS} from '../touring/touring-kit';
import {BANKSMAN,approach,armsFor,comingAt,footprint,nextSign,signWord,stepClear,type Approach,type Sign} from './banksman';
import {ForkliftAssist,ForkliftMotion,axle,overlaps,wrapAngle,type ForkInput,type Pt,type Solid,type StillagePose} from './forklift-motion';
import {ManualForklift,type ForkView} from './manual-forklift';
import {uprightSeat} from './seat-eye';
import {disposePlantTree} from './native-plant';
import type {Shot} from './platform-view';
import {ReverseView,cannotSeePast} from './reverse-view';
import {drawIn} from './draw-in';
import {LeanOut,checkBoth,sideGaps} from './lean-out';
import {CARRY,CASES,FORK_COURSES,forwards,PICK,SUBS,YARD,forkSteps,joinSteps,mayCross,onMark,parkedUp,partStart,yardSolids,type ForkCourse,type ForkPart} from './ticket-plan';
import {banksmanSpot} from './ticket-mate';
import {TicketCast,halfOf,loadTicketCrew,type TicketModels} from './ticket-cast';
import {Cones,TicketRun,V,clamp,lerp,standing,type TicketHost} from './ticket-run';
/** The forklift ticket, driven: pick the cases up, back out, and let the
 * banksman see you on to the mark. On the last stage the load is too tall to see
 * past, so that one goes backwards down the lane. */
const PI=Math.PI,IDLE:ForkInput={throttle:0,steer:0,lift:0};
const TICKET_YARD:EventYard={
 name:'Training yard',ground:[{w:90,d:90,top:-.012,x:0,z:0,kind:'grass',tint:'#b9c9a2',tile:6},{w:27,d:19,top:0,x:0,z:.6,kind:'track',tint:'#c8c8c0'}],
 venue:{x:0,z:-5.4,id:'plant-ticket-yard',profile:'service',name:'Event service yard',accent:'#497489'},
 trees:{x:0,w:32,l:30,seed:61},light:{x:0,z:1,reach:13},
 props:[['cabin',9.4,0,10.1,0],['van',-9,0,-8.2,PI/2],['fire',12.4,0,-6.6,0],['bin',12.4,0,-7.7,0]],
 wear:{x:0,z:.6,w:27,d:19,tracks:[[[5,5],[5,.6],[2.4,-1.2],[-8,-1.2]],[[-5,5],[-5,.6],[-2.4,-1.2],[8,-1.2]]],stains:[[4.6,-1.6,.5,.35],[-4.9,-1.4,.45,.3],[.4,3.2,.35,.25]]},
};
type Art={stack:T.Group;sub:T.Group;cone:T.Group;fence:T.Group;trunk:T.Group};
async function loadArt(cases:number):Promise<Art>{
 const [wash,sub,cone,fence,trunk]=await Promise.all([standing(TOURING_MODEL_URLS['v3-light-wash-quad-case']),standing(FESTIVAL_MODEL_URLS['festival-subwoofer']),Cones.art(),standing(YARD_PROP_URLS.barrier),standing(YARD_PROP_URLS.trunk)]);
 const stack=new T.Group(),pallet=buildPalletArt('pallet').clone(true);pallet.scale.setScalar(.5);pallet.position.y=.075;pallet.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true;});stack.add(pallet);
 for(let i=0;i<cases;i++){const c=wash.clone(true);c.position.y=.15+i*.63;stack.add(c);}
 // Banded to the pallet both ways before a machine goes near it.
 const tall=cases*.63+.05,mid=.12+tall/2,top=.16+cases*.63,band=(x:number)=>{for(const z of [-.474,.474])addBox(stack,[.032,tall,.006],[x,mid,z],'#1f2a36');addBox(stack,[.032,.006,.954],[x,top,0],'#1f2a36');};band(-.3);band(.3);
 for(const x of [-.534,.534])addBox(stack,[.006,tall,.032],[x,mid,0],'#1f2a36');addBox(stack,[1.074,.006,.032],[0,top+.007,0],'#1f2a36');
 const two=new T.Group();for(let i=0;i<2;i++){const s=sub.clone(true);s.position.y=i*.81;two.add(s);}
 return {stack,sub:two,cone,fence,trunk};
}
export class ForkliftTicket extends TicketRun{
 protected readonly views=['From behind','From the cab','By the forks','From above'];
 private readonly c:ForkCourse;private motion:ForkliftMotion;private load:StillagePose={x:0,z:0,y:0,yaw:0};private readonly stack=new T.Group();private readonly fixed:Solid[];private readonly cones:Cones;private readonly copies:Copies[]=[];
 private readonly crew=makeMojoCrew('crew',2);private readonly walk=new CrewWalk();private readonly trunk:T.Group;private readonly half:T.Vector3;private readonly cast:TicketCast;private crosser:Crosser|null=null;
 private readonly back=new ReverseView();private readonly out=new LeanOut();private lastBit=0;private carryView=0;private readonly look=V(0,0,0);/** 0 to 1 as the picture goes up and back, to show what is behind */private rise=0;private levers:ForkInput=IDLE;private issue='';private hitAt=-9;
 private part:ForkPart='fetch';/** it went down off the mark and wants moving */private astray=false;private robot:ForkliftAssist|null=null;private tries=0;private fade=0;
 private need:Approach|null=null;private sign:Sign|null=null;private signWas='';private readonly spot:Pt;private there=false;private arms=0;private shown:Sign|null=null;private pointing=1;private readonly hands=[V(0,0,0),V(0,0,0)];private readonly veil=document.createElement('div');
 static async create(container:HTMLElement,host:TicketHost){
  // Approved models only. If one is missing the ticket does not open; nothing is faked.
  const [fork,art,dressing,people]=await Promise.all([ManualForklift.create(host.audio,CASES.tineAt,undefined,'terry'),loadArt(Math.round((FORK_COURSES[host.course.stage].cargo.loaded-.15)/.63)),briefly(loadYardDressing(TICKET_YARD)),loadTicketCrew('forklift')]);return new ForkliftTicket(container,host,fork,art,dressing instanceof T.Object3D?dressing:null,people);
 }
 private constructor(container:HTMLElement,host:TicketHost,private readonly fork:ManualForklift,art:Art,dressing:T.Object3D|null,people:TicketModels){
  super(container,host,'forklift',1.2);const c=this.c=FORK_COURSES[host.course.stage];this.motion=new ForkliftMotion(c.start.x,c.start.z,c.start.heading,c.cargo);this.fixed=yardSolids(c);this.spot=banksmanSpot(c)??{x:c.mark.x+2.6,z:c.mark.z-1.5};
  yardLight(this.scene,TICKET_YARD.light,this.renderer);const box=(p:Pt,w:number,d:number)=>({x:p.x,z:p.z,w,d,name:''});
  this.scene.add(welded(buildEventYard(TICKET_YARD,[box(c.mark,1.62,1.4),box({x:c.park.x,z:c.park.z+.19},2.1,3.1)])));if(dressing)this.scene.add(welded(dressing));
  if(c.walk){const {from,to}=c.walk,m=addBox(this.scene,[1.1,.006,Math.abs(to.z-from.z)+.7],[from.x,.008,(from.z+to.z)/2],'#3f8f5c');m.castShadow=false;m.receiveShadow=true;}
  const place=(model:T.Object3D,at:{x:number;z:number;yaw?:number;sx?:number}[])=>{if(!at.length)return;const k=new Copies(model,at.map(p=>{const g=new T.Group();g.position.set(p.x,0,p.z);g.rotation.y=p.yaw??0;g.scale.x=p.sx??1;return g;}));k.update();this.copies.push(k);this.scene.add(k.group);};
  place(art.sub,c.blocks.filter(b=>b.kind==='subs'));
  const {x0,x1,z0,z1}=YARD,nx=10,nz=6,w=(x1-x0)/nx,d=(z1-z0)/nz;place(art.fence,[...[z0,z1].flatMap(z=>Array.from({length:nx},(_,i)=>({x:x0+w*(i+.5),z,sx:w/2.3}))),...[x0,x1].flatMap(x=>Array.from({length:nz},(_,i)=>({x,z:z0+d*(i+.5),yaw:PI/2,sx:d/2.3})))]);
  const lots=c.blocks.filter(b=>b.kind==='cases').map(b=>{const g=new T.Group();g.position.set(b.x,0,b.z);return g;});this.stack.rotation.order='YXZ';const stacks=new Copies(art.stack,[this.stack,...lots]);this.copies.push(stacks);this.scene.add(stacks.group);
  this.cones=new Cones(art.cone,this.scene);this.trunk=new T.Group();/* what one person carries: the same size as in the halls */art.trunk.scale.set(.74,.8,.8);this.trunk.add(art.trunk);this.half=halfOf(this.trunk);this.scene.add(this.trunk,fork.root,...this.crew.actors.map(a=>a.root));this.cast=new TicketCast('forklift',this.crew.actors,people,host.audio);
  this.veil.className='tr-veil';this.view.append(this.veil);
  host.audio.setAmbience('venue.loading_bay',{fade:.6});void host.audio.preloadYard(['machine.diesel_idle','machine.diesel_pull','machine.mast_up','machine.reverse_beep','machine.lift_stop','machine.hydraulic_release','kit.pallet_1','kit.flight_case_1']);
  this.open();
 }
 protected reset(){
  const c=this.c;this.motion=new ForkliftMotion(c.start.x,c.start.z,c.start.heading,c.cargo);this.load={...c.load,y:0,yaw:0};this.cones.set(c.cones);this.crosser=c.walk?new Crosser(c.walk):null;this.back.reset();this.out.rest();this.carryView=this.lastBit=this.rise=0;this.part='fetch';this.astray=false;this.robot=null;this.tries=this.fade=0;this.need=null;this.sign=null;this.issue='';this.levers=IDLE;this.hitAt=-9;
  const a=this.crew.actors[0].root;a.position.set(this.spot.x,0,this.spot.z);a.rotation.y=Math.atan2(c.start.x-this.spot.x,c.start.z-this.spot.z);this.crew.actors[1].root.visible=this.trunk.visible=!!this.crosser;if(this.crosser)this.crew.actors[1].root.rotation.y=this.crosser.heading;
 }
 private get reach(){const l=this.motion.carried(),a=axle(this.motion.pose);return Math.hypot(l.x-a.x,l.z-a.z);}
 private get kind():ForkView{return (['chase','cab','forks','top'] as const)[this.viewAt];}
 private solids(people=true):Solid[]{const a=this.crew.actors[0].root.position;return [...this.fixed,...this.cones.solids,...people?[{id:'person',x:a.x,z:a.z,hx:PERSON,hz:PERSON,y1:1.85},...this.crosser?[this.crosser.solid()]:[]]:[]];}
 private covers=(x:number,z:number,gap:number)=>footprint(axle(this.motion.pose),this.motion.pose.heading,this.motion.carrying?this.c.cargo:null,this.reach,gap).some(r=>overlaps(r,{x,z,hx:PERSON,hz:PERSON,yaw:0}));
 // ---- Driving ---------------------------------------------------------------------
 protected override crewStart(){this.robot=null;this.tries=0;}
 private crewDrive(dt:number):ForkInput{
  const m=this.motion;
  if(this.fade>0){const was=this.fade;this.fade+=dt/.7;if(was<.5&&this.fade>=.5){
    const p=partStart(this.c,this.part);if(this.astray){this.astray=false;this.part='in';Object.assign(p,partStart(this.c,'in'));}
    const carry=this.part==='out'||this.part==='in',hold=this.motion.save();this.motion=new ForkliftMotion(p.x,p.z,p.heading,this.c.cargo);if(carry)this.motion.restore({...hold,pose:{...this.motion.pose,fork:CARRY,tilt:0,shift:0},hold:{x:0,z:this.c.load.z-partStart(this.c,'out').z,yaw:0},carrying:true,trimmed:false});else this.motion.pose.fork=PICK;
    if(carry)this.load=this.motion.carried();this.back.reset();this.cut=true;}
   if(this.fade>=1)this.fade=0;return IDLE;}
  if(!this.robot){
   if(this.turn.over(this.part)){this.hud();return IDLE;}
   const steps=forkSteps(this.c,this.part),from=this.part==='set'?steps:this.astray?null:joinSteps(steps,m.pose);
   if(!from){if(++this.tries>4){this.turn.off();this.say('The crew cannot get to it from here. Over to you.',4);this.hud();return IDLE;}this.fade=.001;return IDLE;}
   this.robot=new ForkliftAssist(from);}
  let input=this.robot.input(m,this.load,dt);if(this.robot.done){this.robot=null;}
  // Give way to whoever is crossing where it is going.
  const c=this.crosser,across=Math.sin(m.pose.heading);if(c&&input.throttle&&m.carrying&&Math.abs(across)>.5){const way=Math.sign(across*input.throttle),r=footprint(axle(m.pose),m.pose.heading,CASES,this.reach,0).flatMap(b=>{const e=Math.abs(Math.cos(b.yaw))*b.hx+Math.abs(Math.sin(b.yaw))*b.hz;return [(b.x-c.x)*way-e,(b.x-c.x)*way+e];}),go=-Math.max(...r)-.75;if(go<1.6&&!mayCross(c,go,Math.max(...r)-Math.min(...r)+1.5,1.4))input={...input,throttle:0};}
  return input;
 }
 protected step(dt:number){
  const m=this.motion,c=this.c,raw=this.controls.read();let input:ForkInput;
  if(this.turn.on)input=this.crewDrive(dt);else{this.robot=null;this.fade=0;/* the stick is the wheel: right is right, in every view, whichever way it is going */input={throttle:raw.throttle,steer:raw.steer,lift:raw.lift,creep:raw.creep};}
  const k=this.motion;
  // Forks still under a load that is down on its mark: it does not come back up.
  if(this.part==='park'&&input.lift>0&&k.pose.fork>PICK&&Math.hypot(k.pose.x-this.load.x,k.pose.z-this.load.z)<4.2)input={...input,lift:0};
  const v=k.pose.speed;k.bump=null;const r=k.step(input,dt,this.solids(),[],this.load);if(r.stillage)this.load=r.stillage;this.issue=r.issue??'';this.levers=input;
  if(k.bump&&Math.abs(v)>.25)this.touched(k.bump);
  if(k.carrying&&!this.turn.on)this.ease(dt,input);
  // Going for the pallet it lines itself up the same way, so a thumb does not have to be exact.
  else if(this.part==='fetch'&&!this.turn.on&&k.pose.speed>.12&&Math.abs(input.steer)<.9){const q=k.pose,was={...q},solids=this.solids(),l=this.load,e=k.entry(l);if(e.inserted<.1)drawIn(q,{x:l.x,z:l.z,heading:l.yaw},dt,{from:5.2,across:.75,yaw:.6,slide:.13,turn:.2},()=>k.overlap(q,solids,l)<=k.overlap(was,solids,l)+1e-6);}
  if(r.event==='pickup'){this.part='out';this.astray=false;void this.host.audio.playYard('kit.pallet_1',{volume:.6});this.hud();}
  if(r.event==='drop')this.dropped();
  const p=k.pose,tall=k.carrying&&cannotSeePast(c.cargo,p.fork);
  if(k.carrying){
   const need=this.need=approach(p,this.load,c.mark,0),face=Math.sign(c.mark.x-c.end.x)*PI/2,past=forwards(c)?Math.abs(wrapAngle(p.heading-face))<.4:Math.abs(axle(p).x-c.end.x)<1.7||(axle(p).x-c.mark.x)*Math.sign(c.end.x-c.mark.x)>3.2;
   if(this.part==='out'&&(past||need.near&&Math.abs(need.turn)<1.2))this.part='in';
   const ok=onMark(c,this.load,this.stage).ok;if(this.part==='in'&&ok)this.part='set';else if(this.part==='set'&&!ok)this.part='in';
   this.sign=(this.part==='in'||this.part==='set')&&need.near&&this.there?nextSign(need,this.sign):null;
  }else{this.need=null;this.sign=null;}
  const near=!!this.need?.near&&Math.abs(this.need.turn)<1.2;
  this.back.drive(dt,p.speed,/* only from the seat: from outside the picture stays behind the machine, and left stays left */tall&&this.kind==='cab',this.turn.on?0:raw.steer,!!this.need&&Math.abs(this.need.turn)<1.2&&this.need.left<BANKSMAN.from);
  // Going forwards with it the driver's head goes out of the side, and over to the other for the last bit.
  if(!tall||this.back.on){this.out.rest();this.lastBit=0;}
  else{this.out.offer(near?2:1,sideGaps(p,CASES,this.reach,this.solids()));if(this.turn.on&&near){const was=this.lastBit;this.lastBit+=dt;if(checkBoth(was,1)!==checkBoth(this.lastBit,1))this.out.pick(-this.out.side as 1|-1);}}
  this.fork.leanDriver(tall&&!this.back.on&&p.speed>-.05?this.out.to:0);
  if(this.part==='park'&&p.fork<.3&&parkedUp(c,p))this.end(true);
 }
 private touched(id:string){
  if(this.time-this.hitAt<1&&!id.startsWith('cone'))return;this.hitAt=this.time;
  if(id.startsWith('cone')){this.cones.knock(id,axle(this.motion.pose),this.solids());void this.host.audio.playYard('machine.lift_stop',{volume:.4,rate:1.3});this.fault('cone');}
  else if(id==='person')this.fault('cut','Stop and let them by.');
  else{void this.host.audio.playYard('kit.flight_case_1',{volume:.8});this.voice.react(['gaffer.reaction.cases']);this.fault('hit','Come away from it and line up again.');}
 }
 private dropped(){
  void this.host.audio.playYard('kit.pallet_1',{volume:.8});const {ok}=onMark(this.c,this.load,this.stage);
  if(ok){this.part='park';this.host.audio.play('place');this.say('That’s down lovely. Forks low, straight back into the box.',3.4);this.voice.react(['placement.perfect']);}
  else{this.part='fetch';this.astray=true;this.fault('mark','Pick it up and have another go.');}
  this.hud();
 }
 /** The last couple of metres with it on: a light touch on the wheel, only while it is moving. */
 private ease(dt:number,input:ForkInput){
  const m=this.motion,p=m.pose,{mark}=this.c;if(p.speed<.12||Math.abs(input.steer)>.75)return;const dx=mark.x-this.load.x,dz=mark.z-this.load.z,turn=wrapAngle(-p.heading),c=Math.cos(p.heading),s=Math.sin(p.heading),off=dx*c-dz*s;if(Math.hypot(dx,dz)>3.2||Math.abs(turn)>.5||Math.abs(off)>1)return;
  const over=clamp(off,-.16*dt,.16*dt)*Math.min(1,p.speed*1.4),next={...p,x:p.x+c*over,z:p.z-s*over,heading:p.heading+clamp(turn,-.16*dt,.16*dt)},solids=this.solids();if(m.overlap(next,solids,this.load)<=m.overlap(p,solids,this.load)+1e-6){Object.assign(p,next);this.load=m.carried();}
 }
 // ---- People ----------------------------------------------------------------------
 protected live(dt:number){
  const c=this.crosser;if(c){
   // Still standing at their end with a machine on its way over: they wave it across first. Nobody sits waiting for somebody who has not set off.
   if(!c.walking&&this.motion.carrying&&Math.abs(axle(this.motion.pose).x-c.x)<5.2&&Math.abs(Math.sin(this.motion.pose.heading))>.5)c.stay(7);
   const cut=c.step(dt,this.covers);if(cut)this.fault('cut','Stop short of the green walkway and let them by.');
   const a=this.crew.actors[1],by=wrapAngle(c.heading-a.root.rotation.y);this.walk.dt=dt;this.cast.trunk(this.walk,{x:c.x,z:c.z,yaw:a.root.rotation.y+clamp(by,-dt*4.1,dt*4.1)},this.trunk,this.half);}
  this.guideIn(dt);this.cast.pass(dt);this.cones.update(dt);
  const l=this.load;this.stack.position.set(l.x,l.y,l.z);this.stack.rotation.set(-(l.pitch??0),l.yaw,0);
 }
 /** The banksman: beside the mark, facing the driver, stepping clear of anything that comes near. */
 private guideIn(dt:number){
  const a=this.crew.actors[0],q=a.root.position,m=this.motion,p=m.pose,cargo=m.carrying?this.c.cargo:null,reach=this.reach,done=this.phase==='done',risk=!done&&comingAt(p,cargo,reach,q);let to:Pt|null=this.spot,quick=1.25;
  if(risk){to=stepClear(q,p,cargo,reach,this.solids(false));quick=2.4;}else if(Math.abs(p.speed)>.1&&comingAt(p,cargo,reach,this.spot,2.6,.35))to=null;
  const d=to?Math.hypot(to.x-q.x,to.z-q.z):0;if(to&&d>.02){const go=Math.min(d,dt*quick),x=q.x+(to.x-q.x)/d*go,z=q.z+(to.z-q.z)/d*go;if(!this.covers(x,z,.04)){q.x=x;q.z=z;}}
  const seat=Math.atan2((done?this.camera.position.x:p.x-Math.sin(p.heading)*.24)-q.x,(done?this.camera.position.z:p.z-Math.cos(p.heading)*.24)-q.z),by=wrapAngle(seat-a.root.rotation.y);a.root.rotation.y+=clamp(by,-dt*4.1,dt*4.1);this.there=!risk&&d<.45&&Math.abs(by)<.5;
  this.walk.dt=dt;
  if(done){this.arms=clamp(this.arms+dt*4,0,1);const up=this.passed;this.walk.pose(a,0,this.arms,.76,[V(-.2,up?1.02:.9,.12),up?V(.34,1.62+Math.sin(this.after*5)*.03,.26):V(.2,.9,.12)]);return;}
  const want=risk?null:this.sign;
  if(want!==this.shown&&(want||(this.arms-=dt*6)<=0)){const from=this.shown;this.shown=want;this.arms=Math.max(0,this.arms);if(want&&!from)armsFor(want,this.time,this.pointing).forEach((h,i)=>this.hands[i].set(...h));if(want==='left'||want==='right'){const l=want==='left'?1:-1;this.pointing=l*Math.cos(p.heading-a.root.rotation.y)>0?1:-1;}}
  else if(want===this.shown)this.arms=clamp(this.arms+(want?dt*5:-dt*5),0,1);
  if(this.shown)armsFor(this.shown,this.time,this.pointing).forEach((h,i)=>this.hands[i].lerp(V(...h),Math.min(1,dt*11)));
  this.walk.pose(a,0,this.arms,.76,this.shown?this.hands:undefined);
 }
 // ---- Picture and words -------------------------------------------------------------
 protected override hud(){super.hud();if(this.phase==='run')this.fork?.start();}
 protected override quiet(){this.fork?.stop();}
 protected override horn(){this.fork.horn();}
 protected draw(dt:number){
  const p=this.motion.pose;this.fork.sync(p,dt,undefined,this.levers);if(this.phase==='run')this.fork.sound(dt,p,this.levers);this.cast.draw(dt,this.camera,this.renderer.domElement.height);for(const c of this.copies)c.update();this.carryView+=((this.motion.carrying?1:0)-this.carryView)*Math.min(1,dt*3);this.back.look(dt,this.reduced);{const to=this.phase==='run'&&(this.part==='out'||this.part==='park'||p.speed<-.15)&&p.speed<.1?1:0;this.rise+=clamp(to-this.rise,-dt/1.3,dt/1.3);}this.out.look(p,CASES.hx,this.solids(),dt);this.out.step(dt,this.reduced);
  this.veil.style.opacity=String(this.fade>0?Math.min(1,2.4*Math.min(this.fade,1-this.fade)):0);
  const word=this.phase==='run'?signWord(this.sign):'';if(word!==this.signWas){this.signWas=word;const e=this.q('.tr-sign');e.innerHTML=word;e.hidden=!word;}
  const n=(...a:number[])=>a.map(v=>v.toFixed(3)).join(','),c=this.crosser,b=this.crew.actors[0].root.position;Object.assign(this.root.dataset,{fork:n(p.x,p.z,p.heading,p.fork,p.speed,p.steer),view:this.kind,/* how far the picture has turned away from the way the machine points */facing:wrapAngle(Math.atan2(this.camera.getWorldDirection(this.look).x,this.look.z)-p.heading).toFixed(2),carrying:String(this.motion.carrying),load:n(this.load.x,this.load.z,this.load.yaw),part:this.part,sign:this.sign??'',mate:n(b.x,b.z),crew:c?n(c.x,c.z,c.dir,c.wait):''});
 }
 protected guide(){
  const p=this.motion.pose,m=this.motion;if(this.issue)return this.issue;
  if(this.part==='fetch'){const e=m.entry(this.load);return e.engaged?'Forks are in. Lift it up.':p.fork>.3?'Forks right down first.':e.inserted>-1.4&&!e.square&&e.inserted<.4?e.offset>0?'Bit to the left. Line up with the pallet.':'Bit to the right. Line up with the pallet.':e.inserted>-1.4&&e.square?'Lined up. Drive right in.':this.astray?'Back off and go in square to pick it up again.':'Drive to the cases, square on to the pallet.';}
  if(p.fork>.75)return 'Too high to drive with. Bring it down low.';
  const on=forwards(this.c),w=this.crosser;if(this.part==='out'&&p.fork<.16)return 'Lift it clear of the ground.';
  if(w?.walking&&(this.part==='out'&&!on||this.part==='in'&&on)&&Math.abs(w.z+1.2)<2.6&&Math.abs(p.x-w.x)<5.5&&(w.x-p.x)*Math.sin(p.heading)*(on?1:-1)>-1)return 'Crew on the walkway. Let them by.';
  if(this.part==='out')return p.z>2.2?on?'Got it. Straight back out.':'You can’t see past that. Reverse straight out.':on?'Keep going back, and swing round to face the cones.':'Swing the tail round and back down the lane.';
  if(this.part==='set')return 'That’s the one. Lower it down.';
  if(this.part==='in')return this.need?.lost?'Too far over. Back off and come again.':this.sign?'Watch the banksman.':on?'Down through the cones, then in to the banksman.':'Far enough. Now nose in to the banksman.';
  return 'Straight back into the yellow box and stop.';
 }
 protected gauge(){const v=this.motion.pose.speed;return [(v>.05?'FWD ':v<-.05?'REV ':'STOP ')+Math.abs(v).toFixed(1)+' m/s','FORKS '+this.motion.pose.fork.toFixed(1)+' m'];}
 protected goal(){
  const p=this.motion.pose,c=this.c,far=(q:Pt)=>' · '+Math.max(1,Math.round(Math.hypot(q.x-p.x,q.z-p.z)))+' m',to=this.part==='fetch'?{...this.load,text:'Cases'}:this.part==='out'?{...c.end,text:forwards(c)?'Back round':'Back to here'}:this.part==='park'?{...c.park,text:'Park'}:{...c.mark,text:'Mark'};
  return Math.hypot(to.x-p.x,to.z-p.z)<(this.part==='park'?1.6:3.4)||this.sign?null:{x:to.x,z:to.z,text:to.text+far(to)};
 }
 protected shot():Shot{
  const p=this.motion.pose,tall=this.tall,c=this.c;
  if(this.phase==='brief'){const s=Math.sign(c.start.x)||1,a=this.reduced?0:Math.sin(this.time*.2)*.9;return {eye:V(c.start.x-s*(tall?4.2:5)+a,tall?3.6:3,c.start.z-(tall?5.2:3.4)),target:V(c.start.x+(tall?0:s*1.2),tall?.1:.9,c.start.z+2.4),fov:tall?62:52};}
  if(this.phase==='done'){this.fork.setOperatorVisible(true);const b=this.crew.actors[0].root.position,x=p.x-b.x,z=p.z-b.z,d=Math.hypot(x,z)||1,s=Math.sign(c.mark.x-b.x);if(this.passed)return {eye:V(b.x+x/d*3.1,1.75,b.z+z/d*3.1),target:V(b.x+s*(tall?.2:.9),tall?.75:1.15,b.z),fov:tall?58:46};}
  const cab=this.kind==='cab',look=this.controls.look,wide=tall?this.kind==='chase'?1.24:1.35:1;if(cab&&this.motion.carrying&&!this.back.on&&!this.turn.on)look.yaw=this.out.drag(look.yaw)?0:this.out.hold(look.yaw);
  const v=this.fork.view(this.kind,p,look,this.carryView,wide,cab?this.back.turn:0,{lean:this.out.lean,half:CASES.hx,glance:0});
  if(cab&&tall)uprightSeat(v,(1-this.carryView)*(1-this.back.turn));
  // The picture of the jobs everybody likes driving: always behind the machine, never swinging round it.
  // Going backwards it only goes up and back a little, so what is behind comes into the bottom of it.
  if(this.kind==='chase'){const k=this.rise*this.rise*(3-2*this.rise),x=Math.sin(p.heading),z=Math.cos(p.heading);v.eye.add(V(-x*k*1.1,k*(tall?2.6:2),-z*k*1.1));v.target.add(V(-x*k*1.5,-k*.3,-z*k*1.5));if(tall)v.fov*=1.22;}
  if(this.kind==='forks'&&tall&&this.carryView<1){const s=Math.sin(p.heading),q=Math.cos(p.heading),at=(a:number,l:number,y:number)=>V(p.x+s*a+q*l,y,p.z+q*a-s*l),k=1-this.carryView;v.eye.lerp(at(-.42,-2.32,p.fork+1.13),k);v.target.lerp(at(2.1,-.22,p.fork+.12),k);v.fov=lerp(v.fov,76,k);}
  return v;
 }
 protected override follow(){return this.kind==='chase'||this.phase!=='run'?this.phase==='run'?6:3:30;}
 protected scrap(){this.cast.dispose();this.fork.dispose();this.crew.dispose();disposePlantTree(this.scene);}
}

import * as T from 'three';
import {drawIn} from './draw-in';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk} from '../barrier/section-carry';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {addBox} from '../forklift/forklift-rigs';
import {MachineSound} from '../game/job-sound';
import {Copies} from '../nye/crew-instancing';
import {welded} from '../render/scene-performance';
import {YARD_PROP_URLS,briefly,buildEventYard,loadYardDressing,yardLight,type EventYard} from '../site-service/event-yard';
import {BARRIER_HALF} from '../telehandler/job';
import {TeleAssist} from '../telehandler/tele-assist';
import {T9,forkHeight,type TeleInput} from '../telehandler/tele-motion';
import {LandingGuide,TeleRig,teleEase,teleShot,timberPallet,type TeleView} from '../telehandler/tele-rig';
import {LINE,YARD,yardEnd,type TeleShift} from '../telehandler/tele-shift';
import {TOURING_MODEL_URLS} from '../touring/touring-kit';
import {armsFor,signWord,type Sign} from './banksman';
import {BOOM_PAD} from './drive-controls';
import {at,wrapAngle} from './forklift-motion';
import {disposePlantTree} from './native-plant';
import type {Shot} from './platform-view';
import {TELE_COURSES,teleParked,teleShift,type TeleCourse} from './tele-ticket-plan';
import {TicketCast,loadTicketCrew,type TicketModels} from './ticket-cast';
import {GUESSES} from './ticket-plan';
import {Cones,TicketRun,V,clamp,standing,type TicketHost} from './ticket-run';
import '../telehandler/telehandler.css';
/** The telehandler ticket, driven: pick a pallet up at the side, bring it round
 * to the line, reach over the barrier and set it on the deck, then park up. The
 * machine, its levers, its rules and its words are the Telehandler Crew job's. */
const PI=Math.PI,IDLE:TeleInput={throttle:0,steer:0,lift:0};
const GROUND:EventYard={
 name:'Telehandler yard',ground:[{w:90,d:90,top:-.012,x:0,z:2,kind:'grass',tint:'#b9c9a2',tile:6},{w:18,d:26,top:0,x:0,z:2,kind:'track',tint:'#c8c8c0'}],
 venue:{x:0,z:17.5,id:'plant-ticket-yard',profile:'service',name:'Event service yard',accent:'#497489'},
 trees:{x:0,w:30,l:34,seed:61},light:{x:0,z:1,reach:13},
 props:[['cabin',-11.2,0,9,PI/2],['van',11,0,-4,0],['fire',9.2,0,10.6,0],['bin',9.2,0,9.4,0]],
 wear:{x:0,z:2,w:18,d:26,tracks:[[[-3.4,1],[-3.4,-3],[0,-4.6],[0,3]],[[3.4,1],[3.4,-3],[0,-4.6],[0,3]]],stains:[[2.6,-1.6,.5,.35],[-2.2,-4.4,.45,.3],[.4,1.2,.35,.25]]},
};
type Art={load:T.Group;cone:T.Group;fence:T.Group;deck:T.Group};
/** Stretch a standing model to a size, feet on the ground. */
function sized(g:T.Object3D,w:number,h:number,d:number){const s=new T.Box3().setFromObject(g).getSize(V(0,0,0)),o=new T.Group();o.add(g);o.scale.set(w/Math.max(.01,s.x),h/Math.max(.01,s.y),d/Math.max(.01,s.z));return o;}
async function loadArt(top:number):Promise<Art>{
 const [box,cone,fence,deck,leg,brace]=await Promise.all([standing(TOURING_MODEL_URLS['v3-light-wash-quad-case']),Cones.art(),standing(YARD_PROP_URLS.barrier),standing(FESTIVAL_MODEL_URLS['festival-deck-2x2']),standing(FESTIVAL_MODEL_URLS['festival-standard-1p5m']),standing(FESTIVAL_MODEL_URLS['festival-diagonal'])]);
 const load=new T.Group();timberPallet(load,new T.MeshStandardMaterial({color:0xa86a33,roughness:.7}),new T.MeshStandardMaterial({color:0xc18a4d,roughness:.7}));const c=sized(box,.9,.64,.78);c.position.y=.137;load.add(c);load.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});
 // A braced deck on scaffold legs, at the size the boom can touch.
 const tower=new T.Group(),thick=.16,top0=sized(deck,2.34,thick,1.38);top0.position.y=top-thick;tower.add(top0);const h=top-thick,x=1.06,z=.58;
 for(const sx of [-x,x])for(const sz of [-z,z]){const l=sized(leg.clone(true),.16,h,.16);l.position.set(sx,0,sz);tower.add(l);}
 for(const sz of [-z,z]){const b=sized(brace.clone(true),x*2,h,.08);b.position.set(0,0,sz);tower.add(b);}
 for(const gx of [-.96,.79])for(const gz of [-.46,.46])addBox(tower,[.14,.155,.14],[gx,top+.078,gz],'#f2c452');
 return {load,cone,fence,deck:tower};
}
type Part='collect'|'carry'|'retract'|'park';
export class TeleTicket extends TicketRun{
 protected readonly views=['From behind','From the cab','By the forks','From the side','From above'];
 private readonly c:TeleCourse;private shift:TeleShift;private readonly cones:Cones;private readonly copies:Copies[]=[];private readonly pallet:T.Group;private readonly landing=new LandingGuide();private readonly engine:MachineSound;
 private readonly crew=makeMojoCrew('crew',1);private readonly walk=new CrewWalk();private readonly cast:TicketCast;private robot:TeleAssist|null=null;private levers:TeleInput=IDLE;private readonly close={reach:0,near:0};/** the picture only comes round for the forks once it is nearly there */private nearer=1;
 private took={x:0,z:0};private hitAt=-9;private sign:Sign|null=null;private signWas='';private shown:Sign|null=null;private arms=0;private readonly hands=[V(0,0,0),V(0,0,0)];private inside=false;
 static async create(container:HTMLElement,host:TicketHost){
  // Approved models only. If one is missing the ticket does not open; nothing is faked.
  const top=TELE_COURSES[host.course.stage].shift.targetTop,[rig,art,dressing,people]=await Promise.all([TeleRig.create(),loadArt(top),briefly(loadYardDressing(GROUND)),loadTicketCrew('telehandler')]);return new TeleTicket(container,host,rig,art,dressing instanceof T.Object3D?dressing:null,people);
 }
 private constructor(container:HTMLElement,host:TicketHost,private readonly rig:TeleRig,art:Art,dressing:T.Object3D|null,people:TicketModels){
  super(container,host,'telehandler',1.2,BOOM_PAD);this.root.classList.add('tele-job');const c=this.c=TELE_COURSES[host.course.stage],s=c.shift;this.shift=teleShift(c);this.engine=new MachineSound(host.audio);this.engine.duck=false;
  yardLight(this.scene,GROUND.light,this.renderer);this.scene.add(welded(buildEventYard(GROUND,[{x:c.park.x,z:c.park.z+.8,w:2.6,d:5.7,name:''}])));if(dressing)this.scene.add(welded(dressing));
  const paint=(w:number,d:number,x:number,z:number)=>{const m=addBox(this.scene,[w,.008,d],[x,.008,z],'#f2c452');m.castShadow=false;m.receiveShadow=true;};paint(2.94,.13,LINE,s.stop+T9.long);for(const x of [-1.42,1.42])paint(.06,2.6,x+LINE,s.stop+T9.long-1.3);
  const end=yardEnd(s),side=YARD.side,deep=end-YARD.back,nx=7,nz=10,w=side*2/nx,d=deep/nz,fences:{x:number;z:number;yaw:number;sx:number;sy:number}[]=[...[YARD.back,end].flatMap(z=>Array.from({length:nx},(_,i)=>({x:-side+w*(i+.5),z,yaw:0,sx:w/2.3,sy:1}))),...[-side,side].flatMap(x=>Array.from({length:nz},(_,i)=>({x,z:YARD.back+d*(i+.5),yaw:PI/2,sx:d/2.3,sy:1})))];
  const size=new T.Box3().setFromObject(art.fence).getSize(V(0,0,0));for(const x of [-.76,.76])fences.push({x,z:s.barrier,yaw:0,sx:1.52/size.x,sy:s.barrierTop/size.y});
  const k=new Copies(art.fence,fences.map(p=>{const g=new T.Group();g.position.set(p.x,0,p.z);g.rotation.y=p.yaw;g.scale.set(p.sx,p.sy,p.yaw?1:Math.min(1,BARRIER_HALF*2/size.z));return g;}));k.update();this.copies.push(k);this.scene.add(k.group);
  art.deck.position.set(0,0,s.target);this.scene.add(welded(art.deck));this.pallet=art.load;this.cones=new Cones(art.cone,this.scene);this.scene.add(this.pallet,this.landing.root,rig.root,...this.crew.actors.map(a=>a.root));this.cast=new TicketCast('telehandler',this.crew.actors,people,host.audio);
  host.audio.setAmbience('venue.loading_bay',{fade:.6});void host.audio.preloadYard(['machine.ignition','machine.diesel_idle','machine.diesel_pull','machine.mast_up','machine.boom_extend','machine.reverse_beep','machine.lift_stop','machine.hydraulic_release','machine.forks_in','machine.forks_out','kit.pallet_1','kit.flight_case_1','kit.barrier_1','machine.van_horn']);
  this.open();
 }
 private get part():Part{return this.shift.phase==='complete'?'park':this.shift.phase as Part;}
 private get kind():TeleView{return (['chase','cab','forks','side','top'] as const)[this.viewAt];}
 protected reset(){
  const c=this.c;this.shift=teleShift(c);this.cones.set(c.cones);this.robot=null;this.levers=IDLE;this.close.reach=this.close.near=0;this.hitAt=-9;this.sign=null;this.rig.settle();
  const a=this.crew.actors[0].root,p=this.shift.motion.pose;a.position.set(c.mate.x,0,c.mate.z);a.rotation.y=Math.atan2(p.x-c.mate.x,p.z-c.mate.z);
 }
 protected override crewStart(){this.robot=null;}
 protected step(dt:number){
  const s=this.shift,m=s.motion,raw=this.controls.read();let input:TeleInput={throttle:raw.throttle,steer:raw.steer,lift:raw.lift,reach:raw.reach,creep:raw.creep};
  if(this.turn.on){
   this.robot??=new TeleAssist();const a=this.robot.next(dt,s,{park:this.c.park,solids:s.solids});
   if(this.turn.over(a.doing==='reach'?'carry':a.doing)){this.robot=null;input=IDLE;this.hud();}else input=a.input;
   if(a.lost){this.turn.off();this.robot=null;this.say('The crew cannot find a clear way from here. Move it out a little and ask again.',5);this.hud();}
  }else this.robot=null;
  if(!this.turn.on)this.ease(dt,input);
  this.levers=input;const was=s.phase;if(s.driving)s.step(dt,input);else{m.step(dt,input,s);if(m.refused)this.say(m.refused,2.2);s.events.push(...m.events);m.events=[];}
  for(const e of s.events){
   if(e.kind==='bump')this.touched(e.id,e.hit,e.by==='drive');
   else if(e.kind==='pickup'){this.took={x:e.load.x,z:e.load.z};void this.host.audio.playYard('machine.forks_in',{volume:.9});}
   else if(e.kind==='drop'){void this.host.audio.playYard('kit.pallet_1',{volume:.8});
    if(e.on==='platform'){this.host.audio.play('place');this.voice.react(['placement.perfect']);}
    // Only a nudge up and straight back down again is nobody's mistake.
    else if(Math.hypot(e.load.x-this.took.x,e.load.z-this.took.z)>1)this.fault('mark','Pick it up and have another go.');}
  }s.events=[];if(s.phase!==was){if(s.phase==='complete')this.say('That’s in lovely. Boom down and back into your box.',3.4);this.hud();}
  this.sign=this.ask();
  if(s.phase==='complete'&&m.stowed&&m.pose.lift<5&&teleParked(this.c,m.pose))this.end(true);
 }
 /** On the way in to the pallet and up to the line it draws itself straight, only while it is being driven there. */
 private ease(dt:number,input:TeleInput){
  const s=this.shift,m=s.motion,p=m.pose;if(!m.stowed||p.reach>.03||p.speed<.12||Math.abs(input.steer)>.9)return;const clear=()=>m.clear(s.solids),r={across:.9,yaw:.6,slide:.13,turn:.16};
  if(s.phase==='collect'){const l=s.job,h=l.yaw;if(m.entry(l).inserted<.1)drawIn(p,{x:l.x-LINE*Math.cos(h),z:l.z+LINE*Math.sin(h),heading:h},dt,{...r,from:9.5},clear);}
  else if(s.phase==='carry')drawIn(p,{x:0,z:this.c.shift.stop,heading:0},dt,{...r,from:5.5},clear);
 }
 private touched(id:string,hit:number,driving:boolean){
  if(id.startsWith('cone')){const s=this.shift,p=s.motion.pose;this.cones.knock(id,p,s.solids);const i=s.solids.findIndex(q=>q.id===id);if(i>=0)s.solids.splice(i,1);void this.host.audio.playYard('machine.lift_stop',{volume:.4,rate:1.3});this.fault('cone');return;}
  void this.host.audio.playYard(id==='load'?'kit.pallet_1':id==='fence'||id==='barrier'?'kit.barrier_1':'machine.lift_stop',{volume:clamp(.35+hit*.35,.35,.9)});
  // The pallet and the corner guides are there to be felt for. Anything else only counts when it is more than a nudge.
  if(id==='load'||id==='guide'||id==='platform'&&this.shift.phase==='retract'||hit<(driving?GUESSES.knock:GUESSES.boomKnock)||this.time-this.hitAt<1)return;this.hitAt=this.time;
  if(id==='person')this.fault('cut','Stop and let them by.');else this.fault('hit','Come away from it and line up again.');
 }
 /** What the banksman shows on the way up to the line. */
 private ask():Sign|null{
  const s=this.shift,p=s.motion.pose,room=this.c.shift.stop-p.z;if(s.phase!=='carry'||!s.motion.stowed||room>6||Math.abs(p.heading)>.6||Math.abs(p.x)>2.2)return null;
  const off=s.aim(),was=this.sign,side=was==='left'||was==='right';if(room>.5&&Math.abs(off)>(side?.16:.3))return off>0?'right':'left';return room<.15+Math.abs(p.speed)*.35?'stop':room<1.8?'slow':'come';
 }
 protected live(dt:number){
  this.cones.update(dt);const a=this.crew.actors[0],q=a.root.position,p=this.shift.motion.pose,done=this.phase==='done',to=Math.atan2((done?this.camera.position.x:p.x)-q.x,(done?this.camera.position.z:p.z)-q.z);a.root.rotation.y+=clamp(wrapAngle(to-a.root.rotation.y),-dt*4.1,dt*4.1);this.walk.dt=dt;this.cast.pass(dt);
  if(done){this.arms=clamp(this.arms+dt*4,0,1);const up=this.passed;this.walk.pose(a,0,this.arms,.76,[V(-.2,up?1.02:.9,.12),up?V(.34,1.62+Math.sin(this.after*5)*.03,.26):V(.2,.9,.12)]);return;}
  const want=this.sign;if(want!==this.shown&&(want||(this.arms-=dt*6)<=0)){this.shown=want;this.arms=Math.max(0,this.arms);}else if(want===this.shown)this.arms=clamp(this.arms+(want?dt*5:-dt*5),0,1);
  if(this.shown){const l=this.shown==='left'?1:-1,side=l*Math.cos(p.heading-a.root.rotation.y)>0?1:-1;armsFor(this.shown,this.time,side).forEach((h,i)=>this.hands[i].lerp(V(...h),Math.min(1,dt*11)));}
  this.walk.pose(a,0,this.arms,.76,this.shown?this.hands:undefined);
 }
 protected override quiet(){this.engine?.stop();}
 protected override horn(){this.engine.horn();}
 private sound(dt:number){
  const p=this.shift.motion.pose;if(this.phase!=='run')return;if(!this.engine.running)this.engine.start();this.engine.drive(dt,p.speed,T9.forward,p.liftRate>.3);
  if(Math.abs(p.reachRate)>.006)this.engine.hydraulics(p.reachRate>0?1:.84,'','machine.boom_extend');else if(Math.abs(p.liftRate)>.3)this.engine.hydraulics(p.liftRate>0?1:.82,'');else this.engine.hydraulics(null,p.reach<.01&&p.lift<.2?'machine.lift_stop':'machine.hydraulic_release');
 }
 protected draw(dt:number){
  const s=this.shift,m=s.motion,p=m.pose;const cab=this.phase==='run'&&this.kind==='cab';if(cab!==this.inside){this.inside=cab;this.rig.inside(cab);}
  this.rig.pose(p,dt,this.reduced);this.rig.place(this.pallet,s.loads[0],m.load?p:null);this.landing.show(s,this.phase==='run');this.sound(dt);this.cast.draw(dt,this.camera,this.renderer.domElement.height);teleEase(this.close,s,dt,this.reduced,false);{const to=s.phase==='carry'&&this.c.shift.stop-p.z>3?0:1;this.nearer=this.reduced?to:clamp(this.nearer+clamp(to-this.nearer,-.8*dt,.8*dt),0,1);}
  const word=this.phase==='run'?signWord(this.sign):'';if(word!==this.signWas){this.signWas=word;const e=this.q('.tr-sign');e.innerHTML=word;e.hidden=!word;}
  const n=(...a:number[])=>a.map(v=>v.toFixed(3)).join(','),l=s.loads[0];Object.assign(this.root.dataset,{tele:n(p.x,p.z,p.heading,p.lift,p.reach,p.speed,p.steer,p.liftRate,p.reachRate),load:n(l.x,l.z,l.yaw,l.y),carrying:String(!!m.load),part:this.part,sign:this.sign??''});
 }
 protected guide(){
  const s=this.shift;if(s.message)return s.message;if(s.phase!=='complete')return s.guide();const m=s.motion,p=m.pose;
  if(p.reach>.02)return 'Bring the boom right in.';if(!m.stowed||p.lift>=5&&teleParked(this.c,p))return 'Boom right down.';
  return teleParked(this.c,p)?'Stop there.':'Back it into the yellow box, boom down.';
 }
 protected gauge(){const p=this.shift.motion.pose,v=p.speed;return [p.reach>.035?'OUT '+Math.round(p.reach*100)+'%':(v>.05?'FWD ':v<-.05?'REV ':'STOP ')+Math.abs(v).toFixed(1)+' m/s','FORKS '+Math.max(0,forkHeight(p)-.09).toFixed(1)+' m'];}
 protected goal(){
  const s=this.shift,p=s.motion.pose,c=this.c;if(this.kind==='top')return null;if(s.phase==='complete'){const d=Math.hypot(c.park.x-p.x,c.park.z-p.z);return d<1.6?null:{x:c.park.x,z:c.park.z,text:'Park · '+Math.max(1,Math.round(d))+' m'};}
  const k=s.mark;return k&&!this.sign?{x:k.x,z:k.z,text:k.text+' · '+Math.max(1,Math.round(k.away))+' m'}:null;
 }
 protected shot():Shot{
  const p=this.shift.motion.pose,tall=this.tall,c=this.c.shift;
  if(this.phase==='brief'){const a=this.reduced?0:Math.sin(this.time*.2)*.8,o=at(p,tall?4.4:4.9,5.6),t=at(p,0,tall?.6:1.4);return {eye:V(o.x+a,tall?3.4:2.9,o.z),target:V(t.x,tall?.2:1,t.z),fov:tall?60:50};}
  if(this.phase==='done'&&this.passed){const b=this.crew.actors[0].root.position,x=p.x-b.x,z=p.z-b.z,d=Math.hypot(x,z)||1,s=Math.sign(-b.x);return {eye:V(b.x+x/d*3.1,1.75,b.z+z/d*3.1),target:V(b.x+s*(tall?.2:.9),tall?.75:1.15,b.z),fov:tall?58:46};}
  const v=teleShot(this.kind,p,c,this.controls.look,tall,{...this.close,near:this.close.near*this.nearer});
  // Upright the machine has to be in the middle, and a bit smaller, or it stands in front of what it is going to.
  if(tall&&this.kind==='chase'){const k=1-this.close.reach,x=Math.sin(p.heading),z=Math.cos(p.heading),on=V(-x*.9+z*.55,1,-z*.9-x*.55).multiplyScalar(k);v.eye.add(on);v.target.add(V(z*.55*k,.1*k,-x*.55*k));}
  return v;
 }
 protected override follow(){return this.phase!=='run'?3:this.kind==='cab'||this.kind==='forks'?30:7;}
 protected scrap(){this.engine.stop(false);this.cast.dispose();this.rig.dispose();this.crew.dispose();disposePlantTree(this.scene);}
}

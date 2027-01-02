import * as T from 'three';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk} from '../barrier/section-carry';
import {BanksmanWalk} from '../boom/banksman-walk';
import {carryLamp,type Carry} from '../boom/basket-crew';
import {BoomAssist} from '../boom/boom-assist';
import {BOOM,BoomMotion,CLEAR,HOMING,boomRect,lineUp,type BoomInput} from '../boom/boom-motion';
import {ACTS,BOX,FIELD,LAMPS,PERSON,STAGE,gently,guideSolid,lampById,lampHint,lampSpot,onPark,seat,signalFor,solidsOf,type Act,type Signal} from '../boom/boom-plan';
import {BoomRig,type Grip} from '../boom/boom-rig';
import {RoofVenue,loadRoofArt,type RoofArt} from '../boom/boom-venue';
import {addBox} from '../forklift/forklift-rigs';
import {Crosser} from '../scissor/scissor-plan';
import {AtLevers} from './at-levers';
import {armsFor} from './banksman';
import {CHERRY_COURSES,cherryParked,type CherryCourse} from './cherry-ticket-plan';
import {at,overlaps,type Solid} from './forklift-motion';
import {LampHand,type Aim} from './lamp-focus';
import {blendShot,overShoulder,type Shot} from './platform-view';
import {TicketCast,halfOf,loadTicketCrew,type TicketModels} from './ticket-cast';
import {GUESSES} from './ticket-plan';
import {Cones,TicketRun,V,clamp,lerp,type TicketHost} from './ticket-run';
import '../boom/roof-lamps-shift.css';
/** The cherry picker ticket, driven: in to the stage, the basket up to the roof
 * by stick and levers, one lamp seen to by hand, folded down and put away. The
 * machine, the roof and the lamp are the ones in the Roof Lamps job. */
const PI=Math.PI,STILL:BoomInput={throttle:0,steer:0,lift:0,sway:0,push:0,reach:0},ease=(n:number)=>{n=clamp(n,0,1);return n*n*(3-2*n);};
type Part='drive'|'up'|'lamp'|'down'|'home';
type Crew=ReturnType<typeof makeMojoCrew>;
export class CherryTicket extends TicketRun{
 protected readonly views=['Behind the machine','From the basket','From above'];
 private readonly c:CherryCourse;private motion:BoomMotion;private readonly fixed:Solid[];private readonly venue:RoofVenue;private readonly cones:Cones;private readonly walk=new CrewWalk();private readonly guideWalk=new BanksmanWalk();private readonly trunk=new T.Group();private readonly half:T.Vector3;private readonly cast:TicketCast;private crosser:Crosser|null=null;
 private hand:LampHand|null=null;private aim:Aim|null=null;private robot:BoomAssist|null=null;private input:BoomInput=STILL;private act=0;/** the lamp is done */private done=false;private seated=false;/** 0 to 1 through the job in hand */private part01=0;private tick=0;private close=0;private readonly levers=new AtLevers();private carry:Carry|null=null;private readonly grip:Grip={at:V(0,0,0),yaw:0};private readonly rests=new Map<number,Aim>();private level=0;private wave={signal:'on' as Signal,side:1,mix:0};private hitAt=-9;private rise=0;private readonly box=new T.Group();
 static async create(container:HTMLElement,host:TicketHost){
  // Approved kit only: a missing model stops the ticket.
  const crew=makeMojoCrew('crew',2),others=makeMojoCrew('steward',1),[art,rig,cone,people]=await Promise.all([loadRoofArt(),BoomRig.create(crew.actors[0]),Cones.art(),loadTicketCrew('roof')]);return new CherryTicket(container,host,art,rig,crew,others,cone,people);
 }
 private constructor(container:HTMLElement,host:TicketHost,art:RoofArt,private readonly rig:BoomRig,private readonly crew:Crew,private readonly others:Crew,cone:T.Group,people:TicketModels){
  super(container,host,'cherry',1.15);this.root.classList.add('roof-lamps');const c=this.c=CHERRY_COURSES[host.course.stage];this.motion=new BoomMotion(c.start);this.fixed=solidsOf(c.shift);this.venue=new RoofVenue(this.scene,art);this.venue.show([]);this.venue.layout(c.shift);this.venue.wash(0);this.cones=new Cones(cone,this.scene);
  const box=art.trunk.clone(true);box.position.y=0;box.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true;});this.trunk.add(box);this.trunk.scale.set(.72,.8,.8);this.half=halfOf(this.trunk);this.scene.add(rig.root,crew.actors[1].root,others.actors[0].root,this.trunk);
  this.cast=new TicketCast('roof',[...crew.actors,...others.actors],people,host.audio);rig.skin=this.cast.skin(0);
  // Its own box, painted once the lamp is done, so there is only ever one yellow box to look for.
  for(const [w,d,x,z] of [[BOX.w,.08,0,BOX.mid+BOX.d/2],[BOX.w,.08,0,BOX.mid-BOX.d/2],[.08,BOX.d,BOX.w/2,BOX.mid],[.08,BOX.d,-BOX.w/2,BOX.mid]]){const m=addBox(this.box,[w,.008,d],[x,.02,z],'#ffce49');m.castShadow=false;m.receiveShadow=true;}this.box.position.set(c.home.x,0,c.home.z);this.box.rotation.y=c.home.heading;this.scene.add(this.box);
  const q=(s:string,label:string)=>this.q(s).setAttribute('aria-label',label);q('.pt-stick','Drive and steer. With the basket up it moves the basket, and at the lamp it nudges the lamp. Drag from where you touch. Keyboard W A S D');q('.pt-levers .pt-lift','Basket lever. Slide up to raise, down to lower; further is faster');q('[data-pt-hold=up]','Raise basket');q('[data-pt-hold=down]','Lower basket');q('.pt-trim','Boom reach');
  for(const [k,sign,name,label] of [['tilt-back','⇤','BOOM IN','Slide the boom in'],['tilt-forward','⇥','BOOM OUT','Slide the boom out']] as const){const b=this.q('[data-pt-hold='+k+']');b.setAttribute('aria-label',label);b.firstChild!.textContent=sign;b.querySelector('small')!.firstChild!.textContent=name;}
  host.audio.setAmbience('venue.loading_bay',{fade:.6});void host.audio.preloadYard(['machine.electric_drive','machine.mast_up','machine.boom_extend','machine.crane_slew','machine.lift_stop','machine.hydraulic_release','machine.reverse_beep','machine.van_horn','kit.ratchet','kit.butterfly_latch','kit.truss_pin_clack','kit.flight_case_1','kit.truss_1']);
  this.open();
 }
 private get lamp(){return lampById(this.c.shift.lamps[0]);}private get park(){return this.c.shift.parks[0];}private get job():Act{return this.c.shift.acts[Math.min(this.act,this.c.shift.acts.length-1)];}
 protected reset(){
  const c=this.c,p=(this.motion=new BoomMotion(c.start)).pose;this.motion.face=PI;this.hand=new LampHand(this.lamp);this.aim=null;this.robot=null;this.input=STILL;this.act=this.part01=this.close=this.rise=this.level=0;this.done=this.seated=false;this.carry=null;this.hitAt=-9;this.cones.set(c.cones);this.guideWalk.put(this.park.guide,p);
  this.crosser=c.shift.walk?new Crosser(c.shift.walk):null;const o=this.crew.actors[1].root;o.visible=this.trunk.visible=!!this.crosser;if(this.crosser)o.rotation.y=this.crosser.heading;
 }
 private get part():Part{const m=this.motion;if(this.done)return m.folded?'home':'down';if(this.seated)return 'lamp';if(!m.folded)return this.reachable()||onPark(m.pose,this.park)?'up':'down';return onPark(m.pose,this.park)?'up':'drive';}
 private reachable(){const p=this.motion.pose,s=lampSpot(this.lamp);return Math.hypot(s.x-p.x,s.z+BOOM.mount-p.z)<BOOM.limit-.05;}
 private inWay=(x:number,z:number,gap:number)=>overlaps(boomRect(this.motion.pose),{x,z,hx:PERSON+gap,hz:PERSON+gap,yaw:0});
 /** The lamp is off its hook and somebody is holding it. */
 private get inHands(){return this.seated&&!!this.carry&&(this.job==='hang'||this.job==='free'&&this.part01>0);}
 protected override crewStart(){this.robot=null;}
 protected step(dt:number){
  const m=this.motion,p=m.pose,lamp=this.lamp,h=this.hand,s=this.c.shift,raw=this.controls.read(),floor=[...this.fixed,...this.cones.solids,guideSolid(this.park.guide)];let hold=this.held;
  const near=!this.done&&!m.folded&&seat(p,lamp,this.seated?.02:0).ok;if(near!==this.seated){this.seated=near;this.controls.look={yaw:0,pitch:0,zoom:1};if(near)this.host.audio.play('place');else this.part01=0;this.root.dataset.focus=String(near);}
  const aiming=near&&this.job==='clamp';let input:BoomInput={throttle:raw.throttle,steer:raw.steer,lift:raw.lift,creep:raw.creep,sway:raw.steer,push:raw.throttle,reach:-(raw.tilt??0)};
  if(this.turn.on){
   this.robot??=new BoomAssist();const a=this.robot.next(dt,m,{park:this.done?null:this.park,home:this.c.home,lamp:this.done?null:lamp,hand:h,act:this.done?null:this.job,shift:s,solids:floor,crosser:this.crosser});
   if(this.turn.over(a.doing+Number(this.done)+(a.doing==='lamp'?this.job:''))){this.robot=null;input=STILL;hold=false;this.hud();}else{input=a.input;hold=a.hold;if(this.rig.ready)h?.swing(a.swing.pan,a.swing.tilt);else if(aiming)hold=false;}
   if(a.stay)this.crosser?.stay(a.stay);if(a.lost){this.turn.off();this.robot=null;this.say('The crew cannot find a clear way from here. Move it out a little and ask again.',5);this.hud();}
  }else if(aiming&&h){
   // Pointing the lamp, the whole screen is the lamp: it follows the finger, and the stick is for the last few centimetres.
   const look=this.controls.look,k=this.camera.fov*PI/180/Math.max(200,this.view.clientHeight),on=this.rig.ready?1:0;if(!on)hold=false;h.swing(-look.yaw/.006*k*on,look.pitch/.003*k*on);this.controls.look={yaw:0,pitch:0,zoom:look.zoom};h.swing(raw.steer*.2*dt*on,-raw.throttle*.13*dt*on);input={...STILL,lift:raw.lift,reach:input.reach,creep:raw.creep};
  }else if(near&&hold)input=STILL;
  if(!this.turn.on&&!this.done&&!m.folded)input=gently(input,seat(p,lamp));
  /* with a lamp in both hands nobody drives; from the lamp they step back to the levers first */if(this.inHands&&this.rig.skin)input=STILL;this.levers.ask(dt,input,m.still);if(!this.levers.there)input=STILL;
  this.input=input;m.step(dt,input,this.crosser?[...floor,this.crosser.solid()]:floor);
  for(const e of m.events){
   if(e.kind==='bump'||e.kind==='touch')this.touched(e.id,e.hit,e.kind==='touch',floor);
   else if(e.kind==='landed')this.say(this.done?'Folded away. Now back into the yellow box.':'Folded away. Let go of the stick, then drive.',2.6);
   else if(e.kind==='top')this.say('That is as high as it goes.',2);
   else if(e.kind==='limit')this.say('That is as far as it will reach. Come back in, or park closer.',3);
   else if(e.kind==='centre')this.say('Bring the basket round to the front of the machine first.',3.2);
   else if(e.kind==='higher')this.say('Up a little more first, clear of the wheels.',2.4);
  }m.events=[];
  if(h&&!this.done){if(near)this.work(dt,hold,h);else h.step(dt,false,s,this.time);}
  if(this.done&&m.folded&&m.stopped&&cherryParked(this.c,p))this.end(true);
 }
 /** Hands on the lamp: every job is a hold, and letting go lets it slip back. */
 private work(dt:number,hold:boolean,h:LampHand){
  const act=this.job,rule=ACTS[act],s=this.c.shift,click=()=>{if(this.time-this.tick>.36){this.tick=this.time;void this.host.audio.playYard('kit.ratchet',{volume:.5,rate:.9+this.part01*.35});}};
  if(act==='clamp'){
   const was=h.clamp,tight=h.step(dt,hold,s,this.time);this.part01=h.clamp;if(h.clamp>was)click();if(hold&&!tight&&h.miss>s.ring)this.say(was>0?'It has slipped off. Bring the light back to the mark.':'Get the light on the mark first.',1.2);
   if(!tight)return;const good=h.miss<=s.spot;this.aim={...h.aim};void this.host.audio.playYard('kit.butterfly_latch',{volume:.9});if(good)this.voice.react(['placement.perfect']);this.say((good?'Spot on. ':Math.round(h.miss*100)+' cm off, but it will do. ')+'Bring it down.',3.2);
  }else{
   h.step(dt,false,s,this.time);/* nothing comes off, goes on or clicks in before the hands are on it */if(!this.rig.ready)hold=false;const was=this.part01;this.part01=clamp(was+(hold?dt/rule.hold:-dt*.8),0,1);if(hold&&this.part01>was)click();if(this.part01<1)return;
   void this.host.audio.playYard('kit.truss_pin_clack',{volume:.85});this.say(rule.done,2.2);
  }
  this.part01=0;this.holding=false;this.pointers.clear();this.host.audio.play('place');
  if(++this.act>=s.acts.length){this.done=true;this.seated=false;this.hand=null;this.root.dataset.focus='false';this.host.audio.play('complete');}this.hud();
 }
 private touched(id:string,hit:number,up:boolean,floor:readonly Solid[]){
  if(id.startsWith('cone')){this.cones.knock(id,this.motion.pose,floor);void this.host.audio.playYard('machine.lift_stop',{volume:.4,rate:1.3});if(hit>GUESSES.knock)this.fault('cone');return;}
  if(hit<(up?.12:GUESSES.knock)||this.time-this.hitAt<1)return;this.hitAt=this.time;void this.host.audio.playYard(/^(truss|tower|roof|lamp|wash|speakers)/.test(id)?'kit.truss_1':'machine.lift_stop',{volume:.75});
  if(id==='person'||id==='banksman')this.fault('cut','Stop and let them by.');else if(up){this.voice.react(['gaffer.reaction.watch_kit']);this.fault('over','Ease away from it.');}else this.fault('hit','Back away and line up again.');
 }
 protected live(dt:number){
  const c=this.crosser,p=this.motion.pose;this.cones.update(dt);if(this.phase==='done')this.motion.step(dt,STILL,this.fixed);
  this.walk.dt=dt;if(c){if(c.step(dt,this.inWay))this.fault('cut','Give way at the green walkway.');this.cast.cross(this.walk,c,this.trunk,this.half,dt);}this.cast.pass(dt);
  const a=this.others.actors[0],g=this.guideWalk,w=this.wave,r=a.root;g.go(this.park.guide,this.park.by);g.step(dt,p,this.inWay);r.position.set(g.x,0,g.z);r.rotation.y=g.yaw;this.walk.dt=dt;
  if(this.phase==='done'){this.walk.pose(a,0,clamp(this.after*4,0,1),.95,[V(-.2,1.02,.12),this.passed?V(.34,1.62+Math.sin(this.after*5)*.03,.26):V(.2,.95,.12)]);return;}
  // An arm straight out to the side the machine has to go; it stays that arm while it is up.
  const on=!g.walking&&!this.done&&this.phase==='run'&&this.motion.folded&&Math.hypot(p.x-g.x,p.z-g.z)<16;let want=w.signal,side=w.side;if(on){want=signalFor(p,this.park);if(want!==w.signal||w.mix<.1)side=(Math.cos(p.heading)*Math.cos(g.yaw)+Math.sin(p.heading)*Math.sin(g.yaw))*(want==='left'?1:-1)<0?-1:1;}
  if(want!==w.signal&&w.mix<.1){w.signal=want;w.side=side;}else if(w.mix<.1)w.side=side;w.mix=clamp(w.mix+(on&&want===w.signal?4:-4)*dt,0,1);const u=ease(w.mix);if(u<.01){this.walk.pose(a,0,0,.95);return;}
  const beat=this.reduced?0:this.time;this.walk.pose(a,0,u,.95,w.signal==='back'?[V(-.2,1.28,.33+.07*Math.sin(beat*5.2)),V(.2,1.28,.33+.07*Math.sin(beat*5.2))]:armsFor(w.signal==='on'?'come':w.signal,beat,w.side).map(q=>V(...q)));
 }
 private rest(id:number){let a=this.rests.get(id);if(!a){a=new LampHand(lampById(id)).aim;this.rests.set(id,a);}return a;}
 private lights(dt:number){
  const held=this.carry;this.carry=null;const s=this.c.shift,[from,to]=s.sky;this.venue.light(lerp(from,to,this.phase==='done'&&this.passed?1:this.done?.8:0));const acts=s.acts,past=(a:Act)=>acts.indexOf(a)<0||this.done||this.act>acts.indexOf(a);
  for(const l of LAMPS){
   const mine=l.id===this.lamp.id,now=mine&&!this.done,rig=this.venue.lamps.get(l.id)!,want=mine?this.done?1:past('plug')&&past('hang')?this.seated?1:.5:0:0;if(mine){this.level+=(want-this.level)*Math.min(1,dt*9);rig.level=this.level;}else rig.level=0;
   let hung=1;if(now&&acts.includes('free'))hung=this.job==='free'?1-this.part01:this.job==='hang'?this.part01:1;const turned=mine?this.aim??this.hand?.aim??this.rest(l.id):this.rest(l.id),carry=now&&(this.job==='free'||this.job==='hang')?carryLamp(hung,this.rig.frame(),this.venue.hook(l.id),PI-turned.pan,turned.tilt,held):null;if(now)this.carry=carry;
   this.venue.fit(l.id,hung,now&&this.job==='free'?this.part01<.25:!mine||past('plug'),carry?.at??null,now&&this.job==='plug'?this.part01:0);rig.aim(turned,0);if(carry){rig.pan.rotation.y=carry.yaw;rig.pan.updateMatrixWorld(true);}
  }
 }
 protected draw(dt:number){
  const p=this.motion.pose,run=this.phase==='run',id=this.lamp.id;this.close=clamp(this.close+(this.seated?1:-1.4)*dt*1.5,0,1);this.rig.place(p,this.time);this.lights(dt);
  let lamp:Grip|null=null;if(this.seated&&this.hand){this.venue.lamps.get(id)!.grip(this.grip.at);this.grip.yaw=PI-this.hand.aim.pan;this.grip.plug=this.job==='plug'?this.venue.plug(id):null;lamp=this.grip;}
  this.rig.work3d=lamp&&(!this.levers.wanted||this.inHands)?{tilt:this.venue.lamps.get(id)!.tilt,yaw:this.carry?.yaw??this.grip.yaw,carry:this.carry,plug:this.job==='plug'?{at:this.venue.plug(id),thumb:this.venue.plugWay(id),way:this.venue.plugPath(id)}:null}:null;
  this.levers.see(this.rig.skin,!!this.rig.work3d,dt);this.rig.sync(dt,p,run?this.input:STILL,lamp,this.time,this.reduced);if(run)this.rig.sound(this.host.audio,dt,p);
  const m=this.motion,up=p.raise>.02,b=m.basket;this.venue.target(this.c.shift,run&&m.folded&&!this.done?this.park:null,this.done?null:this.lamp,!run||this.done||!up||this.close>.7?'off':seat(p,this.lamp).ok?'good':'go',this.time,this.reduced);this.venue.rings(run&&this.seated&&this.job==='clamp'?this.lamp:null,this.c.shift,this.hand?.miss??9,this.time,this.reduced);this.venue.follow(lerp(p.x,b.x,.5),lerp(p.z,b.z,.5));this.box.visible=this.done;
  const e=lineUp(p,this.done?this.c.home:this.park),to=run&&m.folded&&(p.speed<-.15||Math.hypot(e.across,e.along)<4)?1:0;this.rise+=clamp(to-this.rise,-dt/1.3,dt/1.3);
  this.cast.draw(dt,this.camera,this.renderer.domElement.height);this.rig.tie();
  const n=(...a:number[])=>a.map(v=>v.toFixed(3)).join(','),c=this.crosser,d=this.root.dataset;Object.assign(d,{boom:n(p.x,p.z,p.heading,p.speed,p.steer,p.slew,p.raise,p.reach,p.turn),basket:n(b.x,b.floor,b.z,b.heading,b.r),aim:this.hand?this.hand.aim.pan.toFixed(4)+','+this.hand.aim.tilt.toFixed(4):'',lamp:String(this.done?0:id),act:this.done?'':this.job,miss:(this.hand?.miss??0).toFixed(3),held:this.part01.toFixed(2),part:this.part,up:String(!m.folded),crew:c?n(c.x,c.z,c.walking?1:0,c.dir):'',mate:n(this.guideWalk.x,this.guideWalk.z)});
 }
 protected guide(){
  const l=this.lamp,m=this.motion,p=m.pose,down=()=>Math.abs(p.slew)>HOMING?'Bring the basket back round to the front of the machine.':'Hold LOWER to fold right down.';
  if(this.done)return !m.folded?down():cherryParked(this.c,p)?'Stop there.':'Straight back into the yellow box.';
  if(this.seated){const h=this.hand;if(this.job!=='clamp'||!h)return ACTS[this.job].tell;const d=h.miss,s=this.c.shift;return d>s.ring?'Drag to swing the lamp on to its mark.':d>s.spot&&!h.clamp?'Nearly there. A touch more, then hold CLAMP.':h.clamp&&s.creep?'It creeps as it bites. Nudge it back.':'On the mark. Hold CLAMP.';}
  const there=onPark(p,this.park);
  if(m.folded){
   if(there)return Math.abs(p.speed)>.05?'Stop there.':'Good spot. Hold LIFT to take the basket up.';const c=this.crosser;if(c?.walking&&Math.hypot(c.x-p.x,c.z-p.z)<4.5)return 'Crew on the walkway. Let them by.';
   const e=lineUp(p,this.park);if(Math.hypot(e.across,e.along)<5.5){const s=signalFor(p,this.park);return s==='left'?'The banksman wants you further left.':s==='right'?'The banksman wants you further right.':s==='back'?'Too far. Back up a little.':this.park.both?'Keep coming, side-on to the stage.':'Keep coming, nose to the stage.';}
   return this.park.both?'Drive in to the yellow box and park side-on.':'Drive in to the yellow box. Watch the banksman.';}
  if(!there&&!this.reachable())return 'Too far from the lamp. '+down();if(p.raise<CLEAR+.02)return 'Keep going up, clear of the wheels.';return lampHint(seat(p,l),l.id,m.basket.floor);
 }
 protected gauge(){const p=this.motion.pose,m=this.motion;return [this.seated&&this.job==='clamp'&&this.hand?Math.round(this.hand.miss*100)+' cm OFF':m.folded?(p.speed>.03?'FWD ':p.speed<-.03?'REV ':'STOP ')+Math.abs(p.speed).toFixed(1)+' m/s':'BASKET '+m.basket.floor.toFixed(1)+' m',...m.folded?[]:['REACH '+Math.round(clamp((m.basket.r-1.6)/(BOOM.limit-1.6),0,1)*100)+'%']];}
 protected override holdFor(){return this.seated&&!this.done?{text:ACTS[this.job].label,done:this.part01}:null;}
 protected goal():{x:number;z:number;y?:number;text:string}|null{
  const p=this.motion.pose,m=this.motion;if(this.seated)return null;
  if(m.folded){const s=this.done?this.c.home:this.park;if(this.done?cherryParked(this.c,p):onPark(p,this.park))return null;return {x:s.x,z:s.z,text:'Park · '+Math.max(1,Math.round(Math.hypot(s.x-p.x,s.z-p.z)))+' m'};}
  if(!this.done&&(this.reachable()||onPark(p,this.park))){const s=lampSpot(this.lamp),b=m.basket,d=Math.hypot(s.x-b.x,s.z-b.z,s.floor-b.floor);return d<2?null:{x:s.x,z:s.z,y:s.floor+BOOM.basket.rail+.25,text:'Lamp · '+d.toFixed(1)+' m'};}
  if(Math.abs(p.slew)>HOMING){const f=at(p,0,2.3);return {x:f.x,z:f.z,y:1.6,text:'Front'};}return null;
 }
 protected override quiet(){this.rig?.quiet();}
 protected shot():Shot{
  const v=this.raw(),e=v.eye;e.x=clamp(e.x,FIELD.x0-6,FIELD.x1+6);e.z=clamp(e.z,FIELD.z0-3,FIELD.z1+4);e.y=Math.max(.5,e.y);this.venue.lid(e.y<7.4);return v;
 }
 private raw():Shot{
  const p=this.motion.pose,tall=this.tall,o=(x:number,y:number,z:number)=>{const q=at(p,x,z);return V(q.x,y,q.z);},look=this.controls.look;
  if(this.phase==='brief'){const a=this.reduced?0:Math.sin(this.time*.2)*.9,q=o(tall?4.2:4.9,0,tall?6.4:5.4),t=o(0,0,tall?.6:1.8);return {eye:V(q.x+a,3.1,q.z),target:V(t.x,tall?.2:1.2,t.z),fov:tall?62:52};}
  if(this.phase==='done'&&this.passed){const b=this.guideWalk,x=p.x-b.x,z=p.z-b.z,d=Math.hypot(x,z)||1;return {eye:V(b.x+x/d*3.3,1.75,b.z+z/d*3.3),target:V(b.x+(tall?.3:.8),tall?.75:1.15,b.z),fov:tall?58:46};}
  const b=this.motion.basket,l=this.lamp,up=ease((p.raise-.02)/(CLEAR+.12));let low:Shot;
  if(this.viewAt===2){const f=up>.5?V((b.x+p.x)/2,0,(b.z+p.z)/2):o(0,0,1);return {eye:V(f.x,(tall?21:17)*look.zoom,f.z+.03),target:f,fov:46};}
  if(this.viewAt===1){const h=b.heading+look.yaw,w=ease(up),q=at(b,.42*(1-w),lerp(.16,.34,w)),f=this.rig.eyes(b.heading)??V(q.x,b.floor+1.74,q.z);low={eye:f,target:V(f.x+Math.sin(h)*4,f.y-(up>.5?.1:.9)-look.pitch*3,f.z+Math.cos(h)*4),fov:tall?74:62};if(!(this.seated&&this.job==='clamp'))return low;}
  else{const d=(tall?9.2:7.6)*look.zoom,h=p.heading+PI+look.yaw+.24,e=clamp(.33+look.pitch,.06,1.35),f=o(0,1.7,0),k=ease(this.rise);low={eye:V(f.x+Math.sin(h)*d*Math.cos(e),f.y+Math.sin(e)*d+.5+k*(tall?2.8:2.2),f.z+Math.cos(h)*d*Math.cos(e)),target:o(0,tall?1.1:1.5,(tall?2:2.4)-k*(this.done?2.6:.8)),fov:tall?62:50};}
  if(!up)return low;
  // Behind the basket as it faces the stage, on the side away from the boom, low enough to see what is over its head.
  const f=this.done?null:lampSpot(l),away=clamp((b.x-p.x)/1.4,-1,1),near=f?clamp(1-Math.hypot(f.x-b.x,f.z-b.z,f.floor-b.floor)/4,0,1):0,back=(tall?lerp(6.4,4.6,near):lerp(5.4,4,near))*look.zoom,yaw=look.yaw+away*-.34,pitch=clamp(.1+look.pitch,-.35,1.2),mid=V(b.x,b.floor+(tall?1:1.15),b.z),eye=V(mid.x+Math.sin(yaw)*back*Math.cos(pitch),mid.y+Math.sin(pitch)*back,mid.z+Math.cos(yaw)*back*Math.cos(pitch)),see=f?V(lerp(b.x,f.x,.4),lerp(b.floor,f.floor,.3)+(tall?.9:1.25),b.z-1):V(b.x,b.floor+.6,b.z-1),shot=this.viewAt===1?low:blendShot(low,{eye,target:see,fov:tall?62:52},up);
  const c=ease(this.close);if(!c)return shot;return blendShot(shot,this.job==='clamp'?overShoulder(b,{x:l.mark.x,y:STAGE.y,z:l.mark.z},true,tall,look.zoom,l.mark.x>l.x?-1:1,clamp(Math.abs(l.mark.x-l.x)/(l.z-l.mark.z)-.45,0,.6)):{eye:V(b.x-(tall?.95:1.15),b.floor+1.75,b.z+(tall?1.5:1.35)),target:V(l.x+(tall?.12:.35),l.y-(tall?.42:.12),l.z),fov:tall?66:54},c);
 }
 protected override follow(){return this.viewAt===1&&this.phase==='run'?14:5.5;}
 protected scrap(){this.cast.dispose();this.rig.dispose();this.venue.dispose();this.crew.dispose();this.others.dispose();}
}

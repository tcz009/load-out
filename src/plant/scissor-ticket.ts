import {AtLevers} from './at-levers';
import * as T from 'three';
import {lookReady} from '../render/day-look/job-look';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk} from '../barrier/section-carry';
import {addBox} from '../forklift/forklift-rigs';
import {FocusVenue,loadFocusArt,type FocusArt} from '../scissor/focus-venue';
import {ScissorAssist} from '../scissor/scissor-assist';
import {LIFT,ScissorMotion,liftRect,lineUp,type LiftInput} from '../scissor/scissor-motion';
import {BAY,Crosser,HALL,LAMPS,PERSON,REACH,STAGE,gently,lampById,lampSpot,onSpot,reachSide,tooClose,underLamp} from '../scissor/scissor-plan';
import {ScissorRig} from '../scissor/scissor-rig';
import {at,overlaps,wrapAngle,type Solid} from './forklift-motion';
import {LampHand,type Aim} from './lamp-focus';
import {blendShot,overShoulder,type Shot} from './platform-view';
import {GUESSES,LIFT_COURSES,Steady,hallSolids,liftParked,type LiftCourse} from './ticket-plan';
import {TicketCast,atLamp,halfOf,loadTicketCrew,type AtLamp,type TicketModels} from './ticket-cast';
import {Cones,TicketRun,V,clamp,lerp,type TicketHost} from './ticket-run';
/** The scissor lift ticket, driven: over to the mark, let it settle, up, one lamp
 * pointed and clamped by hand, right down, and home. */
/** So far along the way it points, and so far up. */
const at2=(h:number,along:number,up:number)=>V(Math.sin(h)*along,up,Math.cos(h)*along);
type Part='drive'|'steady'|'up'|'lamp'|'down'|'home';
const PI=Math.PI,STILL:LiftInput={throttle:0,steer:0,lift:0};
export class ScissorTicket extends TicketRun{
 protected readonly views=['Behind the lift','From the platform','From above'];
 private readonly c:LiftCourse;private motion=new ScissorMotion(BAY.x,BAY.z,BAY.heading);private readonly fixed:Solid[];private readonly venue:FocusVenue;private readonly cones:Cones;private readonly walk=new CrewWalk();private readonly trunk=new T.Group();private readonly half:T.Vector3;private readonly cast:TicketCast;private atLamp:AtLamp|null=null;private crosser:Crosser|null=null;
 private hand:LampHand|null=null;private aim:Aim|null=null;private steady=new Steady();private assist:ScissorAssist|null=null;private levers:LiftInput=STILL;private stood=new AtLevers();private high=0;/** 0 to 1 as the picture goes up, so the box is seen and not the back of the lift */private rise=0;private house=1;private pulled=false;private clicked=0;private done=false;private readonly rests=new Map<number,Aim>();private readonly grip={at:V(0,0,0),yaw:0};
 private readonly level=document.createElement('div');private readonly bubble=document.createElement('b');private part:Part='drive';/** painted once the lamp is done, so there is only ever one yellow box to look for */private readonly box=new T.Group();
 protected override middle(){return this.motion.pose;}
 static async create(container:HTMLElement,host:TicketHost){const crew=makeMojoCrew('crew',2),[art,rig,cone,people]=await Promise.all([loadFocusArt(),ScissorRig.create(crew.actors[0]),Cones.art(),loadTicketCrew('scissor'),lookReady()]);return new ScissorTicket(container,host,art,rig,crew,cone,people);}
 private constructor(container:HTMLElement,host:TicketHost,art:FocusArt,private readonly rig:ScissorRig,private readonly crew:ReturnType<typeof makeMojoCrew>,cone:T.Group,people:TicketModels){
  super(container,host,'scissor',1.4);this.c=LIFT_COURSES[host.course.stage];this.fixed=hallSolids(this.c);this.venue=new FocusVenue(this.scene,art,this.indoors?.light);this.venue.layout(this.c.shift);this.cones=new Cones(cone,this.scene);
  this.indoors?.dress({still:[],moving:24});const box=art.trunk.clone(true);box.position.y=0;box.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true;});this.trunk.add(box);this.trunk.scale.set(.74,.8,.8);this.half=halfOf(this.trunk);this.cast=new TicketCast('scissor',crew.actors,people,host.audio);rig.skin=this.cast.skin(0);this.scene.add(rig.root,crew.actors[1].root,this.trunk);
  for(const [w,d,x,z] of [[1.7,.07,0,1.25],[1.7,.07,0,-1.25],[.07,2.57,.82,0],[.07,2.57,-.82,0]]){const m=addBox(this.box,[w,.008,d],[x,.008,z],'#f2c452');m.castShadow=false;m.receiveShadow=true;}this.box.position.set(this.c.park.x,0,this.c.park.z);this.scene.add(this.box);
  this.level.className='tr-level';this.level.hidden=true;this.level.setAttribute('aria-hidden','true');this.level.append(document.createElement('i'),this.bubble);this.root.append(this.level);
  this.q('.pt-stick').setAttribute('aria-label','Drive and steer, or nudge the lamp when you are up at it. Drag from where you touch. Keyboard W A S D');this.q('[data-pt-hold=up]')?.setAttribute('aria-label','Raise platform');this.q('[data-pt-hold=down]')?.setAttribute('aria-label','Lower platform');
  host.audio.setAmbience('venue.warehouse',{fade:.6});void host.audio.preloadYard(['machine.electric_drive','machine.mast_up','machine.lift_stop','machine.hydraulic_release','machine.reverse_beep','machine.van_horn','kit.ratchet','kit.butterfly_latch','kit.flight_case_1','kit.truss_1']);
  this.open();
 }
 private get lamp(){return lampById(this.c.lamp);}
 private get spot(){return this.done?this.c.park:lampSpot(this.lamp);}
 protected reset(){
  this.motion=new ScissorMotion(BAY.x,BAY.z,BAY.heading);this.hand=new LampHand(this.lamp);this.aim=null;this.done=this.pulled=false;this.steady=new Steady();this.assist=null;this.levers=STILL;this.stood=new AtLevers();this.high=this.rise=0;this.house=1;this.part='drive';this.cones.set(this.c.cones);
  const w=this.c.shift.walk,o=this.crew.actors[1].root;this.crosser=w?new Crosser(w):null;o.visible=this.trunk.visible=!!w;o.position.set(0,0,0);if(this.crosser)o.rotation.y=this.crosser.heading;
 }
 private get focusing(){return this.phase==='run'&&!this.done&&!this.motion.lowered&&underLamp(this.motion.pose,this.spot)&&reachSide(this.motion.pose.floor,this.lamp)===0;}
 private now():Part{const m=this.motion;if(this.done)return m.lowered?'home':'down';if(!underLamp(m.pose,this.spot))return m.lowered?'drive':'down';return this.focusing?'lamp':this.steady.set||!m.lowered?'up':'steady';}
 private inWay=(x:number,z:number,gap:number)=>overlaps(liftRect(this.motion.pose),{x,z,hx:PERSON+gap,hz:PERSON+gap,yaw:0});
 protected override crewStart(){this.assist=null;}
 protected step(dt:number){
  const m=this.motion,p=m.pose,raw=this.controls.read(),was=this.part;let input:LiftInput={throttle:raw.throttle,steer:raw.steer,lift:raw.lift,creep:raw.creep},hold=this.held;const floor=[...this.fixed,...this.cones.solids];
  this.part=this.now();if(this.part!==was){this.root.dataset.focus=String(this.part==='lamp');if(this.part==='lamp'||was==='lamp')this.controls.look={yaw:0,pitch:0,zoom:1};}
  if(this.turn.on){
   this.assist??=new ScissorAssist();const a=this.assist.next(dt,m,{spot:this.spot,hand:this.done?null:this.hand,shift:this.c.shift,solids:floor,crosser:this.crosser}),settle=a.doing==='up'&&m.lowered&&!this.steady.set,doing=settle?'steady':a.doing;
   if(this.turn.over(doing+(this.done?1:0))){this.assist=null;input=STILL;hold=false;this.hud();}
   else{input=settle?STILL:a.input;hold=settle||a.clamp;this.hand?.swing(a.swing.pan,a.swing.tilt);}
   if(a.stay)this.crosser?.stay(a.stay);
   if(a.lost){this.turn.off();this.assist=null;this.say('The crew cannot find a clear way from here. Move it out a little and ask again.',5);this.hud();}}
  else if(this.part==='lamp'&&this.hand){
   // Up at the lamp the whole screen is the lamp: it follows the finger, and the stick is for the last few centimetres.
   const look=this.controls.look,k=this.camera.fov*Math.PI/180/Math.max(200,this.view.clientHeight);this.hand.swing(-look.yaw/.006*k,look.pitch/.003*k);this.controls.look={yaw:0,pitch:0,zoom:look.zoom};this.hand.swing(input.steer*.2*dt,-input.throttle*.13*dt);input={...input,throttle:0,steer:0};}
  // Nobody goes up until it is steady.
  if(!this.done&&m.lowered&&input.lift>.1&&!this.steady.set){if(!this.pulled&&underLamp(p,this.spot)){/* only for going up while it is still rocking; otherwise it just waits the moment out */if(this.stage!=='practice'&&(!m.stopped||Math.abs(this.steady.bubble)>GUESSES.bubble))this.fault('early');else this.say('Let the bubble settle. It goes up by itself after that.',1.8);}else if(!this.pulled)this.say('Get it in the yellow box first.',2);this.pulled=true;input={...input,lift:0};}else if(input.lift<=.1)this.pulled=false;
  if(!this.turn.on&&!this.done)input=gently(input,p,this.spot,this.lamp);
  /* from the lamp they step back to the levers first */this.stood.ask(dt,input,m.stopped);if(!this.stood.there)input=STILL;
  this.levers=input;m.step(dt,input,this.crosser?[...floor,this.crosser.solid()]:floor);
  const set=this.steady.set;this.steady.step(dt,p.speed,Math.abs(p.speed)>.03,this.part==='steady');if(!this.turn.on)this.ease(dt);if(this.steady.set&&!set){void this.host.audio.playYard('kit.butterfly_latch',{volume:.7});this.say('Steady as a rock. Take it up.',2.6);}
  for(const e of m.events){
   // The last few centimetres down are not "up": nobody loses a point for being keen.
   if(e.kind==='raised'){if(p.floor>LIFT.down+.15)this.fault('raised','Lower right down before you move.');}
   else if(e.kind==='overhead'){void this.host.audio.playYard('kit.truss_1',{volume:.8});this.fault('over','Come down a little.');}
   else if(e.kind==='bump'&&e.id.startsWith('cone')){this.cones.knock(e.id,p,floor);void this.host.audio.playYard('machine.lift_stop',{volume:.4,rate:1.3});if(e.hit>GUESSES.knock)this.fault('cone');}
   else if(e.kind==='bump'&&e.hit>GUESSES.knock){if(e.id==='person')this.fault('cut','Stop and let them by.');else{void this.host.audio.playYard(e.id.startsWith('case')?'kit.flight_case_1':'machine.lift_stop',{volume:.8});if(e.id.startsWith('case'))this.voice.react(['gaffer.reaction.cases']);this.fault('hit','Come away from it and line up again.');}}
   else if(e.kind==='top')this.say('That is as high as it goes.',2);
  }m.events=[];
  const h=this.hand;if(h&&this.phase==='run'){
   const before=h.clamp,on=this.part==='lamp'&&hold,tight=h.step(dt,on,this.c.shift,this.time);if(h.clamp>before&&this.time-this.clicked>.34){this.clicked=this.time;void this.host.audio.playYard('kit.ratchet',{volume:.55,rate:.9+h.clamp*.35});}
   if(on&&!tight&&h.miss>this.c.shift.ring)this.say(before>0?'It has slipped off. Bring the light back to the mark.':'Get the light on the mark first.',1.2);
   if(tight){const good=h.miss<=this.c.shift.spot;this.aim={...h.aim};this.hand=null;this.done=true;void this.host.audio.playYard('kit.butterfly_latch',{volume:.9});this.host.audio.play(good?'complete':'place');if(good)this.voice.react(['placement.perfect']);this.say((good?'Spot on. ':Math.round(h.miss*100)+' cm off, but it will do. ')+'Lower right down.',3.4);}
  }
  if(this.done&&m.lowered&&m.stopped&&liftParked(this.c,p))this.end(true);
 }
 /** The last metre or two into a box: it draws itself straight, only while it is being driven there. */
 private ease(dt:number){
  const m=this.motion,p=m.pose;if(this.part!=='drive'&&this.part!=='home'||Math.abs(p.speed)<.1)return;const q=this.spot,back=this.done&&Math.abs(wrapAngle(p.heading-q.heading))>PI/2,s={...q,heading:back?q.heading+PI:q.heading},e=lineUp(p,s);if(Math.hypot(e.across,e.along)>2.1||Math.abs(e.yaw)>.7||Math.abs(e.across)>.9)return;
  const k=Math.min(1,Math.abs(p.speed)*1.5)*dt,over=clamp(-e.across,-.22*k,.22*k),was={x:p.x,z:p.z,heading:p.heading};p.x+=Math.cos(s.heading)*over;p.z-=Math.sin(s.heading)*over;p.heading=wrapAngle(p.heading+clamp(-e.yaw,-.34*k,.34*k));if(!m.clear([...this.fixed,...this.cones.solids,...this.crosser?[this.crosser.solid()]:[]],.03))Object.assign(p,was);
 }
 protected live(dt:number){
  const c=this.crosser,o=this.crew.actors[1],won=this.phase==='done'&&this.passed;this.cones.update(dt);
  if(this.phase==='done')this.motion.step(dt,STILL,this.fixed);
  this.walk.dt=dt;this.cast.pass(dt);
  // Passed: one of the crew stands in the light you set.
  if(won&&this.after>.9){const l=this.lamp;o.root.visible=true;this.trunk.visible=false;o.root.position.set(l.mark.x,STAGE.y,l.mark.z);o.root.rotation.y=0;this.cast.free(this.walk,1);const u=clamp((this.after-1.2)*3,0,1);this.walk.pose(o,0,u,.76,[V(-.2,1.02,.12),V(.34,lerp(.95,1.62,u)+Math.sin(this.after*5)*.03,.26)]);return;}
  if(!c)return;if(c.step(dt,this.inWay))this.fault('cut','Give way at the green walkway.');
  this.cast.trunk(this.walk,{x:c.x,z:c.z,yaw:o.root.rotation.y+clamp(wrapAngle(c.heading-o.root.rotation.y),-dt*4.1,dt*4.1)},this.trunk,this.half);
 }
 private rest(id:number){let a=this.rests.get(id);if(!a){a=new LampHand(lampById(id)).aim;this.rests.set(id,a);}return a;}
 protected draw(dt:number){
  const p=this.motion.pose,run=this.phase==='run',won=this.phase==='done'&&this.passed&&this.after>.9,lit=this.part==='lamp'||won;
  const want=won?.12:this.part==='lamp'&&run?.3:run&&this.high>.5?.6:1;this.house+=(want-this.house)*Math.min(1,dt*3);this.venue.house(this.house);
  for(const l of LAMPS){const mine=l.id===this.c.lamp,rig=this.venue.lamps.get(l.id)!;rig.level=mine?lit?1:this.done?.22:0:0;rig.aim(mine?this.aim??this.hand?.aim??this.rest(l.id):this.rest(l.id),won&&mine?1:0);}
  let lamp:{at:T.Vector3;yaw:number}|null=null;if(run&&this.part==='lamp'&&this.hand){this.venue.lamps.get(this.c.lamp)!.grip(this.grip.at);this.grip.yaw=Math.PI-this.hand.aim.pan;lamp=this.grip;}
  this.rig.lampWork=this.atLamp=lamp&&!this.stood.wanted?atLamp(this.venue.lamps.get(this.c.lamp)!.tilt,p,lamp.yaw,this.atLamp):null;this.stood.see(this.rig.skin,!!this.atLamp,dt);this.rig.sync(dt,p,run?this.levers:STILL,lamp,this.time,this.reduced);this.cast.draw(dt,this.camera,this.renderer.domElement.height);if(run)this.rig.sound(this.host.audio,dt,p);
  this.venue.target(this.done?null:this.c.lamp,this.c.shift);this.venue.rings(run&&this.high>.4&&!this.done?this.lamp:null,this.c.shift,this.hand?.miss??9,this.time,this.reduced);this.venue.follow(won?0:p.x,won?-3:p.z);
  this.box.visible=this.done;const show=run&&this.part==='steady'&&Math.abs(p.speed)<.05;this.level.hidden=!show;if(show){this.bubble.style.transform='translateX('+(this.steady.bubble*80).toFixed(1)+'px)';this.level.classList.toggle('ok',Math.abs(this.steady.bubble)<GUESSES.bubble);}
  {const e=lineUp(p,this.spot),to=run&&this.motion.lowered&&(Math.hypot(e.across,e.along)<3.2||p.speed<-.1||this.part==='home')?1:0;this.rise+=clamp(to-this.rise,-dt/1.2,dt/1.2);}
  // Driving about, the picture is up among the steel: whatever hangs between it and the lift is looked through.
  {const near=run&&this.viewAt===0&&!this.high?3.6:.08;if(near!==this.camera.near){this.camera.near=near;this.camera.updateProjectionMatrix();}}
  const n=(...a:number[])=>a.map(v=>v.toFixed(3)).join(','),c=this.crosser,d=this.root.dataset;Object.assign(d,{lift:n(p.x,p.z,p.heading,p.floor,p.speed,p.steer),aim:this.hand?this.hand.aim.pan.toFixed(4)+','+this.hand.aim.tilt.toFixed(4):'',lamp:String(this.done?0:this.c.lamp),miss:(this.hand?.miss??0).toFixed(3),clamp:(this.hand?.clamp??0).toFixed(2),part:this.part,steady:this.steady.done.toFixed(2),crew:c?n(c.x,c.z,c.walking?1:0,c.dir):''});
 }
 protected guide(){
  const p=this.motion.pose,l=this.lamp;
  if(this.part==='home')return liftParked(this.c,p)?'Stop there.':'Last bit: back it into the yellow box.';
  if(this.part==='down')return this.done?'Lower right down before you move.':'Lower right down, then line up again.';
  if(this.part==='drive'&&tooClose(p,this.spot))return 'A touch too close. Back it up a bit.';
  if(this.part==='steady')return !this.motion.stopped?'Stop there.':'Let the bubble settle.';
  if(this.part==='up')return reachSide(p.floor,l)>0?'Too high. Come down to the lamp.':'Take it up until the lamp is in reach.';
  if(this.part==='lamp'&&this.hand){const m=this.hand.miss,s=this.c.shift;return m>s.ring?'Drag to swing the lamp on to its mark.':m>s.spot&&!this.hand.clamp?'Nearly there. A touch more, then hold CLAMP.':this.hand.clamp&&s.creep?'It creeps as it bites. Nudge it back.':'On the mark. Hold CLAMP.';}
  const e=lineUp(p,this.spot);if(Math.hypot(e.across,e.along)<1.5)return Math.abs(e.yaw)>REACH.yaw?'Turn square to the stage.':Math.abs(e.across)>REACH.across?'A bit too far '+(e.across>0?'left':'right')+' of the box.':e.along<0?'Forward a little.':'Back a little.';
  const c=this.crosser;if(c&&c.walking&&Math.abs(c.x-p.x)<4&&Math.abs(c.z-p.z)<3)return 'Crew on the walkway. Let them by.';
  return 'Through the cones to the yellow box, nose to the stage.';
 }
 protected gauge(){const p=this.motion.pose;return [this.part==='lamp'&&this.hand?Math.round(this.hand.miss*100)+' cm OFF':this.motion.lowered?(p.speed>.03?'FWD ':p.speed<-.03?'REV ':'STOP ')+Math.abs(p.speed).toFixed(1)+' m/s':'PLATFORM '+p.floor.toFixed(1)+' m'];}
 protected override holdFor(){return this.part==='lamp'&&this.hand?{text:'CLAMP',done:this.hand.clamp}:null;}
 protected goal(){const s=this.spot,p=this.motion.pose;return this.part==='drive'||this.part==='home'&&!liftParked(this.c,p)?{x:s.x,z:s.z,text:(this.done?'Park':'Lamp')+' · '+Math.max(1,Math.round(Math.hypot(s.x-p.x,s.z-p.z)))+' m'}:null;}
 protected override quiet(){this.rig?.quiet();}
 protected shot():Shot{
  const v=this.raw(),e=v.eye,over=Math.max(0,Math.abs(e.x)-(HALL.x1+5),e.z-(HALL.z1-.7),HALL.z0+.7-e.z);if(over>0){e.x=clamp(e.x,HALL.x0-5,HALL.x1+5);e.z=clamp(e.z,HALL.z0+.7,HALL.z1-.7);e.y+=over*.35;}e.y=Math.min(e.y,this.phase==='run'&&this.viewAt===2?14:HALL.h-.5);this.venue.cutaway(e.x);return v;
 }
 private raw():Shot{
  const p=this.motion.pose,tall=this.tall,o=(x:number,y:number,z:number)=>{const q=at(p,x,z);return V(q.x,y,q.z);},look=this.controls.look,l=this.lamp;this.high=0;
  if(this.phase==='brief'){const a=this.reduced?.4:this.time*.09;return tall?{eye:V(-3+Math.sin(a)*1.2,4.4,13.4),target:V(7.3,.4,3.2),fov:62}:{eye:V(-1+Math.sin(a)*1.4,4.6,14.2),target:V(12,1.5,5.2),fov:54};}
  if(this.phase==='done'&&this.passed&&this.after>.9)return {eye:V(l.mark.x+.5,STAGE.y+1.6,l.mark.z+3.4),target:V(l.mark.x+(tall?0:.8),STAGE.y+(tall?.7:1.05),l.mark.z),fov:tall?58:46};
  let low:Shot;
  if(this.viewAt===2){const f=o(0,0,1.2);low={eye:V(f.x,(tall?14:11)*look.zoom,f.z+.02),target:f,fov:46};}
  else if(this.viewAt===1){const q=o(.05,LIFT.down+2.02,-.5),h=p.heading+look.yaw;low={eye:q,target:V(q.x+Math.sin(h)*4,q.y-2-look.pitch*3,q.z+Math.cos(h)*4),fov:tall?74:60};}
  else{const d=(tall?6.3:5.2)*look.zoom,h=p.heading+Math.PI+look.yaw+.3,e=clamp(.4+look.pitch,.08,1.35),f=o(0,1.25,.5);low={eye:V(f.x+Math.sin(h)*d*Math.cos(e),f.y+Math.sin(e)*d+.55,f.z+Math.cos(h)*d*Math.cos(e)),target:o(0,tall?1:1.15,tall?1.5:1.8),fov:tall?64:52};const k=this.rise*this.rise*(3-2*this.rise);low.eye.add(at2(p.heading,-1.2*k,(tall?2.9:2.3)*k));low.target.add(at2(p.heading,(this.part==='home'?-2:-.9)*k,-.7*k));}
  const up=clamp((p.floor-LIFT.down-.25)/Math.max(.5,l.y-REACH.low-.15-LIFT.down-.25),0,1);this.high=up;if(!up||this.viewAt===2)return low;
  return blendShot(low,overShoulder(p,{x:l.mark.x,y:STAGE.y,z:l.mark.z},onSpot(p,lampSpot(l)),tall,look.zoom,1,/* nearer the middle, so the head is not in front of the light */tall?-.4:-.2),up);
 }
 protected override follow(){return this.viewAt===1&&this.phase==='run'?14:6;}
 protected scrap(){this.cast.dispose();this.rig.dispose();this.venue.dispose();this.crew.dispose();}
}

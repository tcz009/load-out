import * as T from 'three';
import {lookReady} from '../render/day-look/job-look';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk} from '../barrier/section-carry';
import {addBox} from '../forklift/forklift-rigs';
import {FocusVenue,loadFocusArt,type FocusArt} from '../scissor/focus-venue';
import {HALL,LAMPS,STAGE,lampById} from '../scissor/scissor-plan';
import {TowerClimber,climbAt} from '../tower/tower-climber';
import {TOWER,WAY,type TowerInput} from '../tower/tower-motion';
import {TowerRig} from '../tower/tower-rig';
import {DRIVE_PAD} from './drive-controls';
import {at,wrapAngle} from './forklift-motion';
import {HeightCrew,newHeightJob,runHeight,towerParked,towerSpot,type HeightJob,type HeightPart} from './height-job';
import {aimAt,type Aim} from './lamp-focus';
import {lineUp} from './platform-lift';
import type {Shot} from './platform-view';
import {TicketCast,atLamp,halfOf,loadTicketCrew,type AtLamp,type Room,type TicketModels} from './ticket-cast';
import {Cones,TicketRun,V,clamp,lerp,type TicketHost} from './ticket-run';
/** The working at height ticket, by hand: push the mobile tower under the lamp,
 * put its brakes on, climb it, do the lamp up, and take it away again.
 * GUESS: the whole order is ours. Game fun, not a way of working. */
const PI=Math.PI,STILL:TowerInput={throttle:0,steer:0,climb:0,hold:false},ROOM:Room={x:.3,z:.56,box:.3,behind:.56,least:.1,back:-.13};
const PAD=DRIVE_PAD.replace(/<button[^>]*data-pt="horn".*?<\/button>/,'').replace(/aria-label="Fork lift lever[^"]*"/,'aria-label="Climbing lever. Slide up to climb, down to come down"').replace('Raise forks','Climb up').replace('Lower forks','Climb down').replace('>LIFT<','>CLIMB<').replace('>LOWER<','>DOWN<');
const smooth=(u:number)=>{u=clamp(u,0,1);return u*u*(3-2*u);};
export class HeightTicket extends TicketRun{
 protected readonly views=['Behind the tower','From the side','From above'];
 private job:HeightJob;private readonly venue:FocusVenue;private readonly cones:Cones;private readonly walk=new CrewWalk();private readonly stroll=new CrewWalk();private readonly cast:TicketCast;private readonly climber:TowerClimber|null;private readonly trunk=new T.Group();private readonly half:T.Vector3;private readonly box=new T.Group();
 private robot=new HeightCrew();private input:TowerInput=STILL;private at:AtLamp|null=null;private house=1;private rise=0;private up=0;private jump=true;private click=0;private readonly rests=new Map<number,Aim>();private gone='';
 protected override middle(){return this.job.m.pose;}
 static async create(container:HTMLElement,host:TicketHost){const crew=makeMojoCrew('crew',2),[art,rig,cone,people]=await Promise.all([loadFocusArt(),TowerRig.create(),Cones.art(),loadTicketCrew('height'),lookReady()]);return new HeightTicket(container,host,art,rig,crew,cone,people);}
 private constructor(container:HTMLElement,host:TicketHost,art:FocusArt,private readonly rig:TowerRig,private readonly crew:ReturnType<typeof makeMojoCrew>,cone:T.Group,people:TicketModels){
  super(container,host,'height',1.4,PAD);this.job=newHeightJob(host.course.stage);this.venue=new FocusVenue(this.scene,art,this.indoors?.light);this.venue.layout(this.job.c.shift);this.cones=new Cones(cone,this.scene);
  this.indoors?.dress({still:[],moving:24});const box=art.trunk.clone(true);box.position.y=0;box.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true;});this.trunk.add(box);this.trunk.scale.set(.74,.8,.8);this.half=halfOf(this.trunk);this.scene.add(rig.root,crew.actors[0].root,crew.actors[1].root,this.trunk);
  this.cast=new TicketCast('height',crew.actors,people,host.audio);const skin=this.cast.skin(0);this.climber=skin?new TowerClimber(skin,this.walk):null;
  for(const [w,d,x,z] of [[1.9,.07,0,1.25],[1.9,.07,0,-1.25],[.07,2.57,.92,0],[.07,2.57,-.92,0]]){const m=addBox(this.box,[w,.008,d],[x,.008,z],'#f2c452');m.castShadow=false;m.receiveShadow=true;}this.scene.add(this.box);
  this.q('.pt-stick').setAttribute('aria-label','Push and steer the tower. Drag from where you touch. Keyboard W A S D');
  host.audio.setAmbience('venue.warehouse',{fade:.6});void host.audio.preloadYard(['machine.lift_stop','kit.ratchet','kit.butterfly_latch','kit.flight_case_1','kit.truss_1','kit.pallet_1']);
  this.open();
 }
 private get spot(){return this.job.done?this.job.c.park:towerSpot(this.job.c);}
 private get lamp(){return lampById(this.job.c.lamp);}
 protected reset(){
  this.job=newHeightJob(this.stage);this.robot=new HeightCrew();this.input=STILL;this.at=null;this.house=1;this.rise=this.up=0;this.jump=true;this.cones.set(this.job.c.cones);this.job.cones=this.cones.solids;this.gone='';
  const x=this.job.cross,o=this.crew.actors[1].root;o.visible=this.trunk.visible=!!x;o.position.set(0,0,0);if(x)o.rotation.y=x.heading;
 }
 protected override crewStart(){this.robot=new HeightCrew();}
 protected step(dt:number){
  const j=this.job,raw=this.controls.read(),p=j.m.pose;let i:TowerInput={throttle:raw.throttle,steer:raw.steer,climb:raw.lift,hold:this.held,creep:raw.creep};
  if(this.turn.on){const r=this.robot.next(dt,j);if(this.turn.over(j.part)){i=STILL;this.hud();}else i=r.input;if(r.lost){this.turn.off();this.robot=new HeightCrew();i=STILL;this.say('The crew cannot find a clear way from here. Push it out a little and ask again.',5);this.hud();}}
  // Down from the lamp: they step back to the hatch first.
  if(j.m.atop&&i.climb<0&&this.climber&&!this.climber.back)i={...i,climb:0},this.at=null,this.gone='down';else if(!i.climb)this.gone='';
  this.input=i;j.cones=this.cones.solids;const was=j.part;runHeight(j,dt,i);const play=(s:Parameters<typeof this.host.audio.playYard>[0],volume:number,rate=1)=>void this.host.audio.playYard(s,{volume,rate});
  for(const e of j.told.splice(0)){
   if(e.kind==='cone'){this.cones.knock(e.id!,p,[...j.fixed,...j.cones]);play('machine.lift_stop',.4,1.3);if(e.hard)this.fault('cone');}
   else if(e.kind==='cut'){if(e.hard)this.fault('cut','Stop and let them by.');}
   else if(e.kind==='hit'){play(e.id?.startsWith('case')?'kit.flight_case_1':'kit.truss_1',.7);if(e.hard){if(e.id?.startsWith('case'))this.voice.react(['gaffer.reaction.cases']);this.fault('hit','Come away from it and line up again.');}}
   else if(e.kind==='kick')play('kit.butterfly_latch',.6,1.15);else if(e.kind==='rung')play('kit.truss_1',.16,1.6);else if(e.kind==='hatch')play('kit.pallet_1',.5,1.2);
   else if(e.kind==='locked')this.say('All four brakes are on. Up you go.',3);else if(e.kind==='unlocked')this.say('Brakes off. Push it back to the yellow box.',3);
   else if(e.kind==='loose')this.say(j.part==='brakes'?'Brakes first, all four. Hold BRAKES.':'Get it under the lamp first.',2.4);else if(e.kind==='braked')this.say(j.done||j.part!=='brakes'?'The brakes are on. Hold BRAKES to take them off.':'The brakes are going on. Hold BRAKES.',2.4);
   else if(e.kind==='worked'){play('kit.butterfly_latch',.9);this.host.audio.play('complete');this.voice.react(['placement.perfect']);this.say('That is tight. Back down through the hatch.',3.4);}
  }
  if(was!==j.part&&j.part==='brakes')play('machine.lift_stop',.3,1.1);if(j.part==='work'&&i.hold&&this.time-this.click>.36){this.click=this.time;play('kit.ratchet',.55,.9+j.work*.35);}
  if(j.part==='done')this.end(true);
 }
 protected live(dt:number){
  const x=this.job.cross,o=this.crew.actors[1],won=this.phase==='done'&&this.passed;this.cones.update(dt);this.stroll.dt=dt;this.cast.pass(dt);
  if(won&&this.after>.9){const l=this.lamp;o.root.visible=true;this.trunk.visible=false;o.root.position.set(l.mark.x,STAGE.y,l.mark.z);o.root.rotation.y=0;this.cast.free(this.stroll,1);const u=clamp((this.after-1.2)*3,0,1);this.stroll.pose(o,0,u,.76,[V(-.2,1.02,.12),V(.34,lerp(.95,1.62,u)+Math.sin(this.after*5)*.03,.26)]);return;}
  if(x)this.cast.trunk(this.stroll,{x:x.x,z:x.z,yaw:o.root.rotation.y+clamp(wrapAngle(x.heading-o.root.rotation.y),-dt*4.1,dt*4.1)},this.trunk,this.half);
 }
 private rest(id:number){let a=this.rests.get(id);if(!a){const l=lampById(id),q=aimAt(l);a=id===this.job.c.lamp?{pan:q.pan+.12,tilt:Math.min(1.1,q.tilt+.3)}:q;this.rests.set(id,a);}return a;}
 protected draw(dt:number){
  const j=this.job,m=j.m,p=m.pose,run=this.phase==='run',won=this.phase==='done'&&this.passed&&this.after>.9;this.rig.pose(m,dt);
  const want=won?.12:run&&j.part==='work'?.55:1;this.house+=(want-this.house)*Math.min(1,dt*3);this.venue.house(this.house);
  for(const l of LAMPS){const mine=l.id===j.c.lamp,rig=this.venue.lamps.get(l.id)!;rig.level=mine?won?1:j.done?.3:j.part==='work'?.35:0:0;const a=this.rest(l.id),b=aimAt(l),u=mine?smooth(j.work):0;rig.aim({pan:lerp(a.pan,b.pan,u),tilt:lerp(a.tilt,b.tilt,u)},won&&mine?1:0);}
  const tilt=this.venue.lamps.get(j.c.lamp)!.tilt;tilt.updateWorldMatrix(true,false);this.at=m.atop&&!j.done&&this.gone!=='down'?atLamp(tilt,{x:p.x,z:p.z,heading:p.heading,floor:TOWER.deck},PI-aimAt(this.lamp).pan,this.at,ROOM):null;
  this.climber?.pose(m,dt,run?this.input.throttle:0,this.at,this.jump);this.jump=false;this.cast.draw(dt,this.camera,this.renderer.domElement.height);
  this.venue.target(null,j.c.shift);this.venue.rings(null,j.c.shift,9,this.time,this.reduced);this.venue.follow(won?0:p.x,won?-3:p.z);const s=this.spot;this.box.position.set(s.x,0,s.z);this.box.rotation.y=s.heading;
  {const e=lineUp(p,s),near=run&&m.way<=0&&(Math.hypot(e.across,e.along)<3||p.speed<-.1)?1:0;this.rise+=clamp(near-this.rise,-dt/1.2,dt/1.2);const high=m.way>.15?1:0;this.up+=clamp(high-this.up,-dt/1.1,dt/1.1);}
  const n=(...a:number[])=>a.map(v=>v.toFixed(3)).join(','),x=j.cross;Object.assign(this.root.dataset,{tower:n(p.x,p.z,p.heading,p.speed,p.steer),brakes:m.brakes.map(b=>b?1:0).join(''),round:m.rounds.toFixed(2),way:(m.way/(WAY.in+WAY.up+WAY.off)).toFixed(3),hatch:m.hatch.toFixed(2),work:j.work.toFixed(2),part:j.part,lampdone:String(j.done),crew:x?n(x.x,x.z,x.walking?1:0,x.dir):''});
 }
 protected guide(){
  const j=this.job,m=j.m,p=m.pose;const on:Record<HeightPart,string>={push:'',brakes:'Under the lamp. Hold BRAKES, all four.',climb:m.way>0?'Keep climbing. The hatch shuts behind you.':'Brakes on. Slide CLIMB up.',work:'Hold CLAMP to do the lamp up.',down:'Slide the lever DOWN, back through the hatch.',off:'Down. Hold BRAKES to take them off.',home:'',done:'Lovely.'};
  if(on[j.part])return on[j.part];if(j.part==='home'&&towerParked(j.c,p))return 'Stop there.';
  const x=j.cross;if(x?.walking&&Math.abs(x.x-p.x)<4&&Math.abs(x.z-p.z)<3.4)return 'Crew on the walkway. Let them by.';
  const e=lineUp(p,this.spot);if(!j.done&&Math.hypot(e.across,e.along)<1.5)return Math.abs(e.yaw)>.25?'Turn it square to the stage.':Math.abs(e.across)>.28?'A bit too far '+(e.across>0?'left.':'right.'):e.along<-.3?'Forward a little.':e.along>.3?'Back a little.':'Stop there.';
  return j.done?'Push it back to the yellow box.':'Push it through the cones, in under the lamp.';
 }
 protected gauge(){const j=this.job,m=j.m,v=m.pose.speed;return [m.way>0?'UP '+m.height.toFixed(1)+' m':(v>.03?'FWD ':v<-.03?'BACK ':'STOP ')+Math.abs(v).toFixed(1)+' m/s','BRAKES '+m.brakes.filter(Boolean).length+'/4'];}
 protected override holdFor(){const j=this.job;return j.part==='brakes'||j.part==='off'?{text:'BRAKES',done:j.m.rounds}:j.part==='work'?{text:'CLAMP',done:j.work}:null;}
 protected goal(){const j=this.job,s=this.spot,p=j.m.pose,far=Math.hypot(s.x-p.x,s.z-p.z);return (j.part==='push'||j.part==='home')&&far>.9?{x:s.x,z:s.z,text:(j.done?'Park':'Lamp')+' · '+Math.max(1,Math.round(far))+' m'}:null;}
 protected override horn(){}
 protected shot():Shot{
  const v=this.raw(),e=v.eye,over=Math.max(0,Math.abs(e.x)-(HALL.x1+5),e.z-(HALL.z1-.7),HALL.z0+.7-e.z);if(over>0){e.x=clamp(e.x,HALL.x0-5,HALL.x1+5);e.z=clamp(e.z,HALL.z0+.7,HALL.z1-.7);e.y+=over*.35;}e.y=Math.min(e.y,this.phase==='run'&&this.viewAt===2?14:HALL.h-.5);this.venue.cutaway(e.x);return v;
 }
 private raw():Shot{
  const j=this.job,p=j.m.pose,tall=this.tall,look=this.controls.look,l=this.lamp,o=(x:number,y:number,z:number)=>{const q=at(p,x,z);return V(q.x,y,q.z);};
  if(this.phase==='brief'){const a=this.reduced?.4:this.time*.09;return {eye:o(-3.4+Math.sin(a)*.8,tall?2.9:2.6,-5.4),target:o(tall?0:-1.9,tall?.7:1.5,.2),fov:tall?66:54};}
  if(this.phase==='done'&&this.passed&&this.after>.9)return {eye:V(l.mark.x+.5,STAGE.y+1.6,l.mark.z+3.4),target:V(l.mark.x+(tall?0:.8),STAGE.y+(tall?.7:1.05),l.mark.z),fov:tall?58:46};
  let low:Shot;const k=smooth(this.rise);
  if(this.viewAt===2){const f=o(0,0,.6);low={eye:V(f.x,(tall?13:10.5)*look.zoom,f.z+.02),target:f,fov:46};}
  else{const side=this.viewAt===1,d=(tall?6.6:5.6)*look.zoom,h=p.heading+PI+look.yaw+(side?1.15:.38),e=clamp(.34+look.pitch,.06,1.35),f=o(0,1.3,-.2);low={eye:V(f.x+Math.sin(h)*d*Math.cos(e),f.y+Math.sin(e)*d+.5+k*1.1,f.z+Math.cos(h)*d*Math.cos(e)),target:o(0,tall?1:1.3,(tall?1.3:1.6)-k*.9),fov:tall?66:54};}
  const u=smooth(this.up);if(!u||this.viewAt===2)return low;
  // Going up: close in from behind their shoulder, and it rises with them.
  const c=climbAt(j.m.way),top=smooth((c.y-.6)/1.6),d=(tall?3.5:2.9)*look.zoom,h=p.heading+PI+look.yaw-.62,high={eye:o(0,c.y+1.5+top*.35-look.pitch,c.z),target:o(tall?0:.5,c.y+(tall?.75:1)+top*.2,c.z+.2),fov:tall?62:50};high.eye.x+=Math.sin(h)*d;high.eye.z+=Math.cos(h)*d;
  return {eye:low.eye.lerp(high.eye,u),target:low.target.lerp(high.target,u),fov:lerp(low.fov,high.fov,u)};
 }
 protected override follow(){return 6;}
 protected scrap(){this.cast.dispose();this.rig.dispose();this.venue.dispose();this.crew.dispose();}
}

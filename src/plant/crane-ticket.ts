import * as T from 'three';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk} from '../barrier/section-carry';
import {CRANE,under,type CraneInput} from '../crane/crane-motion';
import {CraneRig} from '../crane/crane-rig';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {addBox} from '../forklift/forklift-rigs';
import {MachineSound} from '../game/job-sound';
import {Copies} from '../nye/crew-instancing';
import {welded} from '../render/scene-performance';
import {YARD_PROP_URLS,briefly,buildEventYard,loadYardDressing,yardLight,type EventYard} from '../site-service/event-yard';
import {TOURING_MODEL_URLS} from '../touring/touring-kit';
import {armsFor,signWord,type Sign} from './banksman';
import {craneMove,craneTarget,newCraneJob,runCrane,type CraneJob} from './crane-job';
import {craneSide,craneView} from './crane-view';
import {CRANE_COURSES,TRUSS,type CraneCourse} from './crane-ticket-plan';
import {wrapAngle} from './forklift-motion';
import {disposePlantTree} from './native-plant';
import type {Shot} from './platform-view';
import {TicketCast,loadTicketCrew,type TicketModels} from './ticket-cast';
import {CASES} from './ticket-plan';
import {TicketRun,V,clamp,lerp,standing,type TicketHost} from './ticket-run';
/** The crane ticket, driven: legs down, hook on, up a little and let it settle,
 * over what is in the way, down on the mark, and the hook back over the front. */
const PI=Math.PI,IDLE:CraneInput={swing:0,out:0,hoist:0},HALF=11.4;
const GROUND:EventYard={
 name:'Crane yard',ground:[{w:90,d:90,top:-.012,x:0,z:0,kind:'grass',tint:'#b9c9a2',tile:6},{w:25,d:25,top:0,x:0,z:0,kind:'track',tint:'#c8c8c0'}],
 venue:{x:0,z:19,id:'plant-ticket-yard',profile:'service',name:'Event service yard',accent:'#497489'},
 trees:{x:0,w:34,l:34,seed:61},light:{x:0,z:0,reach:14},
 props:[['cabin',-9,0,14.2,0],['van',9,0,14,PI/2],['fire',13.2,0,3,0],['bin',13.2,0,1.8,0]],
 wear:{x:0,z:0,w:25,d:25,tracks:[[[0,10],[0,4],[0,-4]]],stains:[[2.6,3.4,.5,.35],[-3.2,-2.4,.45,.3],[.4,7.2,.35,.25]]},
};
const TRUSS_URL=PUBLIC_BASE_URL+'assets/blueprint-kit/models/box-2.glb';
type Art={truss:T.Group;cases:T.Group;fence:T.Group;deck:T.Group|null};
function sized(g:T.Object3D,w:number,h:number,d:number){const s=new T.Box3().setFromObject(g).getSize(V(0,0,0)),o=new T.Group();o.add(g);o.scale.set(w/Math.max(.01,s.x),h/Math.max(.01,s.y),d/Math.max(.01,s.z));return o;}
async function loadArt(c:CraneCourse):Promise<Art>{
 const [truss,wash,fence,deck,leg]=await Promise.all([standing(TRUSS_URL),standing(TOURING_MODEL_URLS['v3-light-wash-quad-case']),standing(YARD_PROP_URLS.barrier),standing(FESTIVAL_MODEL_URLS['festival-deck-2x2']),standing(FESTIVAL_MODEL_URLS['festival-standard-1p5m'])]),cases=new T.Group();
 for(let i=0;i<3;i++){const q=sized(wash.clone(true),CASES.hx*2,.67,CASES.hz*2);q.position.y=i*.67;cases.add(q);}
 let stage:T.Group|null=null;if(c.deck){stage=new T.Group();const d=c.deck,top=sized(deck,d.hx*2,.16,d.hz*2);top.position.y=d.y-.16;stage.add(top);for(const x of [-1.2,1.2])for(const z of [-1.2,1.2]){const l=sized(leg.clone(true),.16,d.y-.16,.16);l.position.set(x,0,z);stage.add(l);}}
 return {truss,cases,fence,deck:stage};
}
export class CraneTicket extends TicketRun{
 protected readonly views=['The whole lift','From the cab','Near the load','From above'];
 private readonly c:CraneCourse;private job:CraneJob;private readonly truss:T.Group;private readonly copies:Copies[]=[];private readonly engine:MachineSound;
 private readonly crew=makeMojoCrew('crew',1);private readonly walk=new CrewWalk();private readonly cast:TicketCast;private readonly hands=[V(0,0,0),V(0,0,0)];private sign:Sign|null=null;private signWas='';private shown:Sign|null=null;private arms=0;private side=0;private wide=0;private hoisting=0;
 private readonly markBox=new T.Group();private readonly shade:T.Mesh;
 static async create(container:HTMLElement,host:TicketHost){
  // Approved models only. If one is missing the ticket does not open; nothing is faked.
  const c=CRANE_COURSES[host.course.stage],[rig,art,dressing,people]=await Promise.all([CraneRig.create(),loadArt(c),briefly(loadYardDressing(GROUND)),loadTicketCrew('crane')]);return new CraneTicket(container,host,rig,art,dressing instanceof T.Object3D?dressing:null,people);
 }
 private constructor(container:HTMLElement,host:TicketHost,private readonly rig:CraneRig,art:Art,dressing:T.Object3D|null,people:TicketModels){
  super(container,host,'crane',1.2);const c=this.c=CRANE_COURSES[host.course.stage];this.job=newCraneJob(host.course.stage);this.engine=new MachineSound(host.audio);this.engine.duck=false;
  yardLight(this.scene,GROUND.light,this.renderer);this.scene.add(welded(buildEventYard(GROUND,[])));if(dressing)this.scene.add(welded(dressing));
  const place=(model:T.Object3D,at:{x:number;z:number;yaw?:number;sx?:number}[])=>{if(!at.length)return;const k=new Copies(model,at.map(p=>{const g=new T.Group();g.position.set(p.x,0,p.z);g.rotation.y=p.yaw??0;g.scale.x=p.sx??1;return g;}));k.update();this.copies.push(k);this.scene.add(k.group);};
  const n=10,w=HALF*2/n;place(art.fence,[...[-HALF,HALF].flatMap(z=>Array.from({length:n},(_,i)=>({x:-HALF+w*(i+.5),z,sx:w/2.3}))),...[-HALF,HALF].flatMap(x=>Array.from({length:n},(_,i)=>({x,z:-HALF+w*(i+.5),yaw:PI/2,sx:w/2.3}))),...c.blocks.filter(b=>b.kind==='barrier')]);place(art.cases,c.blocks.filter(b=>b.kind==='cases'));
  if(art.deck&&c.deck){art.deck.position.set(c.deck.x,0,c.deck.z);this.scene.add(welded(art.deck));}
  const hx=TRUSS.hx+.22,hz=TRUSS.hz+.24;for(const [a,d,x,z] of [[hx*2,.09,0,hz],[hx*2,.09,0,-hz],[.09,hz*2,hx,0],[.09,hz*2,-hx,0]]){const m=addBox(this.markBox,[a,.008,d],[x,.012,z],'#f2c452');m.castShadow=false;m.receiveShadow=true;}this.markBox.position.set(c.mark.x,c.mark.y,c.mark.z);this.markBox.rotation.y=c.mark.yaw;
  this.shade=new T.Mesh(new T.PlaneGeometry(TRUSS.hx*2,TRUSS.hz*2),new T.MeshBasicMaterial({color:0x17202a,transparent:true,opacity:.3,depthWrite:false}));this.shade.rotation.order='YXZ';this.shade.rotation.x=-PI/2;
  this.truss=art.truss;this.scene.add(this.markBox,this.shade,this.truss,rig.root,this.crew.actors[0].root);this.cast=new TicketCast('crane',this.crew.actors,people,host.audio);
  const q=(s:string,t:string)=>this.q(s).setAttribute('aria-label',t);q('.pt-stick','Swing the crane left and right, and move the hook out and in. Drag from where you touch. Keyboard W A S D');q('.pt-levers .pt-lift','Hook lever. Slide up to raise, down to lower; further is faster');q('[data-pt-hold=up]','Raise hook');q('[data-pt-hold=down]','Lower hook');
  host.audio.setAmbience('venue.loading_bay',{fade:.6});void host.audio.preloadYard(['machine.ignition','machine.diesel_idle','machine.diesel_pull','machine.crane_slew','machine.boom_extend','machine.mast_up','machine.lift_stop','machine.hydraulic_release','machine.van_horn','kit.ratchet','kit.truss_1','kit.truss_pin_clack','kit.barrier_1','kit.flight_case_1']);
  this.open();
 }
 protected reset(){this.job=newCraneJob(this.stage);this.sign=this.shown=null;this.arms=this.side=this.wide=this.hoisting=0;const a=this.crew.actors[0].root,m=this.c.mate;a.position.set(m.x,0,m.z);a.rotation.y=Math.atan2(-m.x,CRANE.slewZ-m.z);}
 protected step(dt:number){
  const j=this.job,raw=this.controls.read(),slow=raw.creep?.4:1;let input:CraneInput={swing:raw.steer*slow,out:raw.throttle*slow,hoist:raw.lift*slow},hold=this.held;
  if(this.turn.on){if(this.turn.over(j.part)){input=IDLE;hold=false;this.hud();}else{const a=craneMove(j);input=a.input;hold=a.hold;}}
  else if(j.part==='legs'&&Math.hypot(input.swing,input.out,input.hoist)>.3)this.say('Legs down first. Hold LEGS.',1.4);
  const was=j.part;this.hoisting=j.m.pose.h;runCrane(j,dt,input,hold);this.hoisting=(j.m.pose.h-this.hoisting)/dt;
  for(const e of j.told.splice(0)){
   if(e.kind==='hit'||e.kind==='touch'){void this.host.audio.playYard(e.id?.startsWith('load')?'kit.flight_case_1':e.id?.startsWith('barrier')?'kit.barrier_1':'kit.truss_1',{volume:e.kind==='hit'?.8:.35});if(e.kind==='hit')this.fault('hit',j.part==='hook'||j.part==='home'?'Hook up a bit, then round.':'Take it up a bit, then over.');else this.say('Up a bit. It is touching.',1.8);}
   else if(e.kind==='off'){void this.host.audio.playYard('kit.truss_1',{volume:.7});this.fault('mark','Lift it and have another go.');}
   else if(e.kind==='legs'){void this.host.audio.playYard('machine.lift_stop',{volume:.8});this.say('Legs are down. Hook over to the truss.',2.6);}
   else if(e.kind==='hooked'){void this.host.audio.playYard('kit.truss_pin_clack',{volume:.9});this.host.audio.play('place');this.say('Hooked on. Up a little, and let it settle.',2.8);}
   else if(e.kind==='steady')this.say('Nice and steady. Up and over.',2.2);
   else if(e.kind==='down'&&j.part==='carry'){void this.host.audio.playYard('kit.truss_1',{volume:.75});this.host.audio.play('place');this.voice.react(['placement.perfect']);this.say('Lovely. Hook up, then back over the front.',3);}
   else if(e.kind==='top')this.say('That is as high as the hook goes.',1.8);else if(e.kind==='limit')this.say('That is as far as it goes.',1.8);
  }
  if(j.part!==was){this.pointers.clear();this.holding=false;}this.sign=this.ask();if(j.part==='done')this.end(true);
 }
 /** What the banksman shows while there is something on the hook. Left and right are the driver's. */
 private ask():Sign|null{
  const j=this.job,m=j.m,t=craneTarget(j);if(j.part!=='carry'||!t||!m.flying)return null;const g=m.load,s=Math.sin(m.pose.slew),c=Math.cos(m.pose.slew),dx=t.x-g.x,dz=t.z-g.z,right=-dx*c+dz*s,out=dx*s+dz*c,was=this.sign,side=was==='left'||was==='right';
  if(Math.hypot(dx,dz)>3.4)return null;if(Math.abs(right)>(side?.16:.3))return right>0?'right':'left';if(Math.abs(out)>.28)return out>0?'come':'slow';return g.y-this.c.mark.y<.05?'stop':'slow';
 }
 protected live(dt:number){
  const a=this.crew.actors[0],q=a.root.position,done=this.phase==='done',g=done?{x:this.camera.position.x,z:this.camera.position.z}:this.job.m.hook,to=Math.atan2(g.x-q.x,g.z-q.z);a.root.rotation.y+=clamp(wrapAngle(to-a.root.rotation.y),-dt*4.1,dt*4.1);this.walk.dt=dt;this.cast.pass(dt);
  if(done){this.arms=clamp(this.arms+dt*4,0,1);const up=this.passed;this.walk.pose(a,0,this.arms,.76,[V(-.2,up?1.02:.9,.12),up?V(.34,1.62+Math.sin(this.after*5)*.03,.26):V(.2,.9,.12)]);return;}
  const want=this.sign;if(want!==this.shown&&(want||(this.arms-=dt*6)<=0)){this.shown=want;this.arms=Math.max(0,this.arms);}else if(want===this.shown)this.arms=clamp(this.arms+(want?dt*5:-dt*5),0,1);
  if(this.shown){const l=this.shown==='left'?1:-1,side=l*Math.cos(this.job.m.pose.slew-a.root.rotation.y)>0?1:-1;armsFor(this.shown,this.time,side).forEach((h,i)=>this.hands[i].lerp(V(...h),Math.min(1,dt*11)));}
  this.walk.pose(a,0,this.arms,.76,this.shown?this.hands:undefined);
 }
 protected override quiet(){this.engine?.stop();}
 protected override horn(){this.engine.horn();}
 protected draw(dt:number){
  const j=this.job,m=j.m,p=m.pose,l=m.load,run=this.phase==='run';this.rig.pose(m,j.legs,dt);this.truss.position.set(l.x,l.y,l.z);this.truss.rotation.y=l.yaw;
  // The dark patch is right under the load, so it is plain where it will come down.
  const f=m.floor(l.x,l.z),up=l.y-f.y;this.shade.visible=run&&m.flying;this.shade.position.set(l.x,f.y+.016,l.z);this.shade.rotation.y=l.yaw;(this.shade.material as T.MeshBasicMaterial).opacity=.42-clamp(up/6,0,.2);this.markBox.visible=j.part!=='home'||!run;
  const side=craneSide(j,this.side);if(j.part==='legs')this.wide=side;this.side=side;this.wide+=clamp(side-this.wide,-dt*1.8,dt*1.8);
  if(run){if(!this.engine.running)this.engine.start();const busy=j.part==='legs'?j.legs>0&&j.legs<1:Math.abs(p.vs)>.03||Math.abs(p.vr)>.06||Math.abs(this.hoisting)>.06;this.engine.drive(dt,0,1,busy);if(j.part==='legs')this.engine.hydraulics(busy?1:null,'machine.hydraulic_release');else if(Math.abs(p.vs)>.03)this.engine.hydraulics(1,'','machine.crane_slew');else if(Math.abs(p.vr)>.06)this.engine.hydraulics(p.vr>0?1:.84,'','machine.boom_extend');else if(Math.abs(this.hoisting)>.06)this.engine.hydraulics(this.hoisting>0?1:.84,'');else this.engine.hydraulics(null,'');}
  this.cast.draw(dt,this.camera,this.renderer.domElement.height);const word=run?signWord(this.sign):'';if(word!==this.signWas){this.signWas=word;const e=this.q('.tr-sign');e.innerHTML=word;e.hidden=!word;}
  const n=(...a:number[])=>a.map(v=>v.toFixed(4)).join(',');Object.assign(this.root.dataset,{crane:n(p.slew,p.r,p.h,p.vs,p.vr,p.vh,p.sx,p.sz),load:n(l.x,l.y,l.z,l.yaw),legs:j.legs.toFixed(2),proof:j.proof.toFixed(2),hooked:String(m.hooked),flying:String(m.flying),part:j.part,sign:this.sign??''});
 }
 protected guide(){
  const j=this.job,m=j.m,p=m.pose,t=craneTarget(j),g=m.hook,d=t?Math.hypot(t.x-g.x,t.z-g.z):0,s=Math.sin(p.slew),c=Math.cos(p.slew),right=t?-(t.x-g.x)*c+(t.z-g.z)*s:0;
  if(j.part==='legs')return 'Hold LEGS to put the legs down.';
  const way=()=>Math.abs(right)>.35?'Swing '+(right>0?'right':'left')+(j.part==='hook'?' to the truss.':' to the yellow box.'):(t!.x-g.x)*s+(t!.z-g.z)*c>0?'Stick up: hook further out.':'Stick down: hook nearer.';
  if(j.part==='hook')return d>.32?way():'Right over it. Lower the hook.';
  if(j.part==='lift')return !m.flying?'Lift it a little.':'Let it settle.';
  if(j.part==='carry')return !m.flying?'Down. The slings are coming off.':d>.3?m.load.y<this.c.high-.5?'Up high enough to clear everything.':way():m.sway>.16?'Let it hang still.':'Over the box. Lower it gently.';
  return p.h<3.3?'Hook up, out of the way.':'Swing the hook back over the front.';
 }
 protected gauge(){const j=this.job,m=j.m;return j.part==='legs'?['LEGS '+Math.round(j.legs*100)+'%']:[(m.hooked?'LOAD ':'HOOK ')+Math.max(0,m.hooked?m.load.y:m.pose.h-.45).toFixed(1)+' m','OUT '+m.pose.r.toFixed(1)+' m'];}
 protected override holdFor(){return this.job.part==='legs'?{text:'LEGS',done:this.job.legs}:null;}
 protected goal():{x:number;z:number;y?:number;text:string}|null{
  const j=this.job,t=craneTarget(j),g=j.m.hook;if(j.part==='home'){const u=under(this.c.start.slew,this.c.start.r);return {x:u.x,z:u.z,y:3.6,text:'Front'};}
  if(!t||j.part==='legs'||j.part==='lift')return null;const d=Math.hypot(t.x-g.x,t.z-g.z);return d<1.1?null:{x:t.x,z:t.z,y:j.part==='carry'?this.c.mark.y:.5,text:(j.part==='hook'?'Truss':'Mark')+' · '+d.toFixed(1)+' m'};
 }
 protected shot():Shot{
  const m=this.job.m,p=m.pose,tall=this.tall,look=this.controls.look,g=m.hook,s=Math.sin(p.slew),c=Math.cos(p.slew),at=(out:number,right:number,y:number)=>V(s*out-c*right,y,CRANE.slewZ+c*out+s*right);
  if(this.phase==='brief'){const a=this.reduced?.6:.6+Math.sin(this.time*.18)*.14;return {eye:V(Math.sin(a)*(tall?15:12.5),4.6,Math.cos(a)*(tall?15:12.5)),target:V(0,tall?1.2:3.1,0),fov:tall?64:54};}
  if(this.phase==='done'&&this.passed){/* past the deck, not across it */const b=this.c.mate,w=Math.atan2(-b.x,-b.z)+(this.c.deck?1.15:0);return {eye:V(b.x+Math.sin(w)*3.1,1.75,b.z+Math.cos(w)*3.1),target:V(b.x+(tall?.35:.8)*(this.c.deck?Math.cos(w):1),tall?.75:1.15,b.z-(this.c.deck?(tall?.35:.8)*Math.sin(w):0)),fov:tall?58:46};}
  const body=m.hooked?m.load.y+.3:p.h,turn=(v:Shot)=>{if(!look.yaw&&!look.pitch)return v;const d=v.eye.clone().sub(v.target),h=Math.atan2(d.x,d.z)+look.yaw,e=clamp(Math.asin(d.y/d.length())+look.pitch,.04,1.4),n=d.length();v.eye.set(v.target.x+Math.sin(h)*n*Math.cos(e),Math.max(.6,v.target.y+Math.sin(e)*n),v.target.z+Math.cos(h)*n*Math.cos(e));return v;};
  // Every picture looks out along the boom, so right is always right and up is always further out.
  if(this.viewAt===3){const q=at(p.r*.62,0,0);return {eye:at(p.r*.62-.6,0,(tall?21:15)*look.zoom),target:q,fov:50};}
  if(this.viewAt===1){const e=this.rig.eyes(p.slew);return turn({eye:e,target:V(lerp(e.x,g.x,.6),lerp(3,body,.55),lerp(e.z,g.z,.6)),fov:tall?74:62});}
  if(this.viewAt===2){const back=(tall?4.6:3.9)*look.zoom;return turn({eye:at(p.r-back,1.5,body+2.3),target:V(g.x,Math.max(.2,body-.5),g.z),fov:tall?62:52});}
  // The legs go down in full sight. After that: high on the side the hook is going to, with the boom at the edge.
  if(this.job.part==='legs')return turn({eye:V((tall?10.5:8.5)*look.zoom,tall?4.6:3.6,(tall?11.5:9.5)*look.zoom),target:V(0,tall?.9:1.6,0),fov:tall?62:52});
  const v=craneView(this.job,this.wide,this.camera.aspect,look.zoom);return turn({eye:V(v.eye.x,v.eye.y,v.eye.z),target:V(v.target.x,v.target.y,v.target.z),fov:v.fov});
 }
 protected override follow(){return this.viewAt===1&&this.phase==='run'?14:6;}
 protected scrap(){this.engine.stop(false);this.cast.dispose();this.rig.dispose();this.crew.dispose();disposePlantTree(this.scene);}
}

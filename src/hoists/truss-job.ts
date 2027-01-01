import {overlaps,type Solid} from '../plant/forklift-motion';
import {LampHand,aimAt} from '../plant/lamp-focus';
import {Crosser,PERSON} from '../scissor/scissor-plan';
import {LIFT,ScissorMotion,liftRect} from '../scissor/scissor-motion';
import {HoistRig} from './hoist-motion';
import {BEAMS,HALL,LIFT_TOP,REST,RIG_PARTS,SHIFTS,WORK,chainsOf,controlAt,lampAt,overhead,runEnd,score,solidsOf,stepsOf,trolleyStart,lengthAt,underRun,type ShiftPlan,type Step,type TrussSave} from './truss-plan';
import {PinHand,SlideHand,type PinEvent} from './truss-hands';
import {ABOARD,MATE,RigHands,RigMate,atBeam,inParking,markOf,onMark,type RigEvent} from './truss-rigging';
import {PushMotion,docked} from './truss-push';
/** One shift of Truss and Hoists, played by its controls and nothing else. The
 * screen, "Crew does it" and the tests all drive this same thing. */
export type JobInput={throttle:number;steer:number;/** every motor */all:number;/** one for each motor */levers:readonly number[];creep:boolean;/** hand movement in metres at the work: x to the right, y up */drag:{x:number;y:number};/** lamp in hand, radians */swing:{pan:number;tilt:number};hold:boolean;tap:boolean;clip:boolean;call:boolean};
export const STILL:JobInput={throttle:0,steer:0,all:0,levers:[],creep:false,drag:{x:0,y:0},swing:{pan:0,tilt:0},hold:false,tap:false,clip:false,call:false};
export type JobEvent={kind:'step';done:Step}|{kind:'pin';what:PinEvent}|{kind:'rig';what:RigEvent}|{kind:'over';id:string}|{kind:'raised'}|{kind:'top'}|{kind:'handed'}|{kind:'bump';id:string;hit:number}|{kind:'cut'}|{kind:'under'}|{kind:'touch';id:string}|{kind:'taut';hoist:number}|{kind:'landed'}|{kind:'tilt'}|{kind:'hung'}|{kind:'called'}|{kind:'finished'};
/** Seconds: a length lifted off its trolley, a rest at the right height before it counts, a call that keeps people back. */
export const TIMES={setDown:2,look:1.1,call:6.5,callAgain:10} as const;
/** GUESS: how level and how near the crew want it to work on. */
export const FLOAT={near:.12,level:.14} as const;
/** One end this much above the other is a fright. GUESS */
export const FRIGHT=.42;
/** Nobody walks through the run while it is low; above this they can pass under it. */
export const HEAD=1.95;
/** Lamp hung first, then pointed. */
/** What there is to do in a rig step: drive to the mark, go up, work at the beam, come down. */
export type RigStage='drive'|'up'|'hands'|'down';
export type LampWork={slide:SlideHand;hand:LampHand|null};
const round=(n:number)=>Math.round(n*1e4)/1e4;
export class TrussJob{
 readonly plan:ShiftPlan;readonly steps:Step[];events:JobEvent[]=[];time=0;
 push:PushMotion|null=null;/** 0 to 1 while a length is being set down */setting=0;pin:PinHand|null=null;hook:SlideHand|null=null;light:LampWork|null=null;cable:SlideHand|null=null;/** metres of cable the hand has pulled that have still to run out */private owed=0;rig:HoistRig;
 /** 0 to 1 while it hangs still at the right height */look=0;/** somebody is under it and nothing will move */stopped=false;held=0;private again=0;private fright=false;
 readonly lift:ScissorMotion;hands:RigHands|null=null;readonly mate:RigMate;private lifted:Solid[]=[];
 readonly walkers:{who:Crosser;during:'lay'|'fly'}[];private fixed:Solid[]=[];private above:Solid[];
 constructor(readonly save:TrussSave,/** one of the shifts, unless it is a bar the player drew */plan:ShiftPlan=SHIFTS[save.shift-1]){
  this.plan=plan;this.steps=stepsOf(this.plan);const p=this.plan;this.above=overhead(p);
  this.lift=new ScissorMotion(p.bay.x,p.bay.z,p.bay.heading,LIFT_TOP,ABOARD);this.lift.restore(save.rig);const chains=chainsOf(p);this.mate=new RigMate(p.hoists[chains[Math.min(chains.length-1,save.step)]]);if(this.lift.pose.floor>LIFT.down+LIFT.travel)this.mate.pass=1;
  this.rig=new HoistRig(p.x0,runEnd(p),p.hoists,p.rates,p.slack,BEAMS.y-1.15,save.hooks.length?save.hooks:undefined);
  this.walkers=p.walks.map(w=>({who:new Crosser(w.path),during:w.during}));this.begin();
 }
 get step():Step|null{return this.steps[this.save.step]??null;}
 get working(){return this.save.phase==='work';}
 /** The lift is still about: nothing is laid out until it is away. GUESS: the crew lay theirs then. */
 get rigging(){const d=this.step?.do;return d==='rig'||d==='park';}
 /** Lengths lying in the run. */
 get laid(){if(this.rigging)return [];const n=this.done('lay');return this.plan.lengths.map((_,i)=>i).filter(i=>{const k=this.plan.lay.indexOf(i);return k<0||k<n;});}
 get mark(){const s=this.step;return s?.do==='rig'?markOf(this.plan.hoists[s.hoist]):this.plan.bay;}
 get rigPart():RigStage|null{
  if(this.step?.do!=='rig')return null;const p=this.lift.pose;if(this.hands?.done)return 'down';if(!onMark(p,this.mark))return 'drive';if(atBeam(p.floor))return 'hands';
  return !this.lift.lowered||Math.abs(p.speed)<.03?'up':'drive';
 }
 /** This hoist's chain hangs from the beam. The crew's are up before the shift. */
 chainUp(i:number){const s=this.step;return !chainsOf(this.plan).includes(i)||!this.rigging||s?.do==='park'||s?.do==='rig'&&(i<s.hoist||i===s.hoist&&!!this.hands?.done);}
 /** What the lift can meet: everything on the floor but the truss, the roof steel, the red pipe and the crew member. */
 get liftSolids():Solid[]{return [...this.lifted,this.mate.solid];}
 done(k:Step['do']){return this.steps.slice(0,this.save.step).filter(s=>s.do===k).length;}
 count(k:Step['do']){return this.steps.filter(s=>s.do===k).length;}
 /** How far each of the player's pins is in. The crew's are already home. */
 pinDepth(i:number){const n=this.done('pin');return i<n?1:i===n&&this.pin?this.pin.depth:0;}
 clipped(i:number){return i<this.done('pin');}
 get target(){return this.step?.do==='float'?{at:WORK,near:FLOAT.near,level:FLOAT.level}:{at:this.plan.trim,near:this.plan.near,level:this.plan.level};}
 get hoisting(){const d=this.step?.do;return d==='float'||d==='fly';}
 /** Height of the middle, from the line it should stop on. */
 get off(){return this.rig.height(this.rig.middle)-this.target.at;}
 /** Somebody is under the truss while it is being flown. Working beside it at shoulder height is not this. */
 get under(){return this.walkers.some(w=>w.during==='fly'&&this.active(w)&&underRun(this.plan,w.who));}
 /** Somebody is about to be. */
 get coming(){return this.walkers.some(w=>w.during==='fly'&&this.active(w)&&w.who.walking&&!underRun(this.plan,w.who)&&[.5,1,1.6,2.2].some(d=>underRun(this.plan,w.who.ahead(d))));}
 active(w:{during:'lay'|'fly'}){const d=this.step?.do;return w.during==='lay'?d==='lay':d==='fly'&&this.rig.height(this.rig.middle)>HEAD;}
 private begin(){
  const s=this.step,p=this.plan,t=this.save;this.push=null;this.pin=null;this.hook=null;this.light=null;this.cable=null;this.owed=0;this.setting=0;this.look=0;this.stopped=false;this.fright=false;
  /* the timbers come out with the first length: not drawn before, so not in the way before */const floor=solidsOf(p,this.laid).filter(o=>!this.rigging||!o.id.startsWith('timber'));this.fixed=[...floor,{id:'lift',...liftRect(this.lift.pose),y1:LIFT.down+LIFT.rail}];this.hands=null;
  if(this.rigging){const mid=(HALL.z0+HALL.z1)/2;this.lifted=[...floor,...BEAMS.xs.map((x,i):Solid=>({id:'steel-'+i,x,z:mid,hx:BEAMS.half,hz:(HALL.z1-HALL.z0)/2,y0:BEAMS.y+BEAMS.under})),...this.above.filter(o=>o.id==='pipes')];}
  if(!s)return;if(s.do==='rig'){this.hands=new RigHands(t.rig.did,t.rig.part);this.mate.go(p.hoists[s.hoist]);}
  if(s.do==='lay')this.push=new PushMotion(p.lengths[s.length],trolleyStart(p,s.length));
  if(s.do==='pin')this.pin=new PinHand(p.pin,s.corner,t.pin);
  if(s.do==='hook'){const x=p.hoists[s.hoist];this.hook=new SlideHand(x+(s.hoist%2?.62:-.55),x,Math.max(p.x0+.2,x-1),Math.min(runEnd(p)-.2,x+1));}
  if(s.do==='lamp'){const l=p.lamps[s.lamp];this.light={slide:new SlideHand(l.x+l.off,l.x,...this.room(s.lamp)),hand:null};}
  if(s.do==='cable'){const {from,to}=this.cableEnds;this.cable=new SlideHand(from,to,from,to+.2);}
 }
 /** How far a light can be slid: a good reach either way, and never through the light next to it. */
 private room(n:number):[number,number]{
  const l=this.plan.lamps[n],from=l.x+l.off,others=this.plan.lamps.flatMap((o,i)=>i===n?[]:[this.save.lamps[i]?.x??o.x+o.off]),gap=.35;
  return [Math.max(l.x-1.2,...others.filter(x=>x<from).map(x=>x+gap)),Math.min(l.x+1.2,...others.filter(x=>x>from).map(x=>x-gap))];
 }
 /** GUESS: the cable goes on at the left end and is run along past every light. */
 get cableEnds(){const l=this.plan.lamps;return {from:this.plan.x0+.3,to:(l.length?Math.max(...l.map(q=>q.x)):this.plan.x0+1)+.35};}
 private finish(){
  const s=this.step!;this.save.step++;this.save.pin=0;this.events.push({kind:'step',done:s});
  if(this.save.step>=this.steps.length){this.save.final={height:round(Math.abs(this.rig.height(this.rig.middle)-this.plan.trim)),level:round(Math.abs(this.rig.tilt))};this.save.phase='result';const i=this.save.shift-1;this.save.stars[i]=Math.max(this.save.stars[i],this.result().stars);this.events.push({kind:'finished'});}
  this.begin();
 }
 result(){return score(this.plan,{hooks:this.save.hookMiss,lamps:this.save.lamps.map(l=>l.miss),...this.save.final},this.save.tally);}
 /** Everything the trolley can meet just now. */
 get solids(){return [...this.fixed,...this.walkers.filter(w=>this.active(w)).map(w=>w.who.solid())];}
 update(dt:number,i:JobInput){
  this.time+=dt;const s=this.step,t=this.save.tally;this.walk(dt,i.call);if(!this.working||!s)return;t.time+=dt;
  if(s.do==='rig'||s.do==='park'){this.stepLift(dt,i);return;}
  if(s.do==='lay')this.stepLay(dt,i,s.length);
  else if(s.do==='pin'){
   for(const what of this.pin!.step(dt,i)){this.events.push({kind:'pin',what});if(what==='glance')t.glances++;if(what==='refused')t.refused++;if(what==='clipped'){this.finish();return;}}this.save.pin=this.pin!.depth;
  }else if(s.do==='hook'){if(this.hook!.step(dt,i.drag.x,i.hold)){this.save.hookMiss.push(round(this.hook!.miss));this.finish();}}
  else if(s.do==='lamp')this.stepLamp(dt,i,s.lamp);
  else if(s.do==='cable'){/* It runs at its own speed after the hand, so a quick stroke is worth as much as a slow one on any phone. */const run=this.cableEnds.to-this.cable!.at;this.owed=Math.max(-1,Math.min(run+.1,this.owed+i.drag.x));const go=Math.max(-4*dt,Math.min(4*dt,this.owed));this.owed-=go;this.cable!.step(dt,go,false);if(this.cable!.at>=this.cableEnds.to-.12)this.finish();}
  else this.stepHoists(dt,i);
 }
 private stepLift(dt:number,i:JobInput){
  const l=this.lift,t=this.save,at=this.rigPart,had=this.mate.pass;
  // Both hands are busy at the beam, and the platform waits on the floor until the chain has been handed up.
  const wait=at==='up'&&l.lowered&&this.mate.pass<1,still=at==='hands'||wait;this.mate.step(dt,l.pose,at==='up'&&l.lowered&&l.stopped);if(had<MATE.hung&&this.mate.pass>=MATE.hung)this.events.push({kind:'handed'});
  l.step(dt,still?{throttle:0,steer:0,/* the last hand's width to the top, once they are near enough to start */lift:at==='hands'&&l.pose.floor<LIFT_TOP-.004?1:0}:{throttle:i.throttle,steer:i.steer,lift:i.all,creep:i.creep},this.liftSolids);
  for(const e of l.events){if(e.kind==='raised'){t.tally.raised++;this.events.push({kind:'raised'});}else if(e.kind==='top')this.events.push({kind:'top'});else if(e.kind==='overhead'){t.tally.bumps++;this.events.push({kind:'over',id:e.id});}else if(e.kind==='bump'&&e.hit>.16){t.tally.bumps++;this.events.push({kind:'bump',id:e.id,hit:e.hit});}}l.events=[];
  // Up there everything is within a short arm's reach or it is not: the platform comes in true to its mark on the way up.
  if(at==='hands'||at==='up'&&!l.lowered){const q=l.pose,m=this.mark,k=dt*(at==='hands'?.15:.045),near=(d:number)=>Math.max(-k,Math.min(k,d)),turn=m.heading-q.heading;q.x+=near(m.x-q.x);q.heading+=near(Math.atan2(Math.sin(turn),Math.cos(turn)));}
  if(l.lowered&&at==='drive')this.mate.back();
  if(at==='hands')for(const what of this.hands!.step(dt,i.drag))this.events.push({kind:'rig',what});
  t.rig={pose:l.save().pose,did:this.hands?.did??0,part:this.hands?.part??0};
  if(!l.lowered||!l.stopped)return;if(this.step!.do==='park'?inParking(l.pose,this.plan.bay)&&!i.throttle:this.hands!.done){t.rig={...t.rig,did:0,part:0};this.finish();}
 }
 private stepLay(dt:number,i:JobInput,length:number){
  const p=this.push!,x=lengthAt(this.plan,length);
  if(this.setting>0){this.setting+=dt/TIMES.setDown;const k=Math.min(1,dt*6);p.pose.x+=(x-p.pose.x)*k;p.pose.z-=p.pose.z*k;p.pose.heading+=(-Math.PI/2-p.pose.heading)*k;if(this.setting>=1)this.finish();return;}
  p.step(dt,i,this.solids);for(const e of p.events)if(e.hit>.18){this.save.tally.bumps++;this.events.push({kind:'bump',...e});}p.events=[];
  if(docked(p.pose,x)){this.setting=.001;p.pose.speed=p.pose.turn=0;if(p.pose.heading>0)p.pose.heading-=Math.PI;}
 }
 private stepLamp(dt:number,i:JobInput,n:number){
  const w=this.light!,s=this.plan;
  if(!w.hand){if(w.slide.step(dt,i.drag.x,i.hold)){w.hand=new LampHand(lampAt(s,n,w.slide.at));this.events.push({kind:'hung'});}return;}
  w.hand.swing(i.swing.pan,i.swing.tilt);if(w.hand.step(dt,i.hold,s.focus,this.time)){this.save.lamps.push({x:round(w.slide.at),aim:{...w.hand.aim},miss:round(w.hand.miss)});this.finish();}
 }
 private stepHoists(dt:number,i:JobInput){
  const r=this.rig,under=this.under,q=this.target,t=this.save.tally;
  if(under&&!this.stopped&&r.moving){t.under++;this.events.push({kind:'under'});}this.stopped=under;
  r.step(dt,i.levers,i.all,i.creep,under,this.above);this.save.hooks=r.hoists.map(h=>round(h.hook));
  for(const e of r.events){if(e.kind==='touch'){t.touches++;this.events.push({kind:'touch',id:e.id});}else if(e.kind==='taut')this.events.push({kind:'taut',hoist:Number(e.id)});else this.events.push({kind:'landed'});}r.events=[];
  const lean=Math.abs(r.tilt);if(!this.fright&&lean>FRIGHT){this.fright=true;t.tilts++;this.events.push({kind:'tilt'});}else if(lean<FRIGHT*.6)this.fright=false;
  // Stop and look: still, on the line, level, no slack chain, and clear underneath.
  const quiet=!r.moving&&!i.all&&!i.levers.some(Boolean)&&!under;this.look=quiet&&Math.abs(this.off)<=q.near&&lean<=q.level?this.look+dt/TIMES.look:0;if(this.look>=1)this.finish();
 }
 /** GUESS: a call keeps anybody who is not already under it back for a few seconds. */
 private walk(dt:number,call:boolean){
  this.held=Math.max(0,this.held-dt);this.again=Math.max(0,this.again-dt);if(call&&this.canCall){this.held=TIMES.call;this.again=TIMES.callAgain;this.events.push({kind:'called'});}
  for(const w of this.walkers){
   if(!this.active(w)||this.held>0&&w.during==='fly'&&!underRun(this.plan,w.who,.1))continue;
   const p=this.push,inWay=(x:number,z:number,gap:number)=>w.during==='lay'&&!!p&&p.parts.some(q=>overlaps(q.rect,{x,z,hx:PERSON+gap,hz:PERSON+gap,yaw:0}));
   if(w.who.step(dt,inWay)&&this.working&&!this.setting){this.save.tally.cuts++;this.events.push({kind:'cut'});}
  }
 }
 get canCall(){return this.step?.do==='fly'&&this.again<=0;}
 /** Height of the underside at x, for a run still on its blocks or on its chains. */
 bottom(x:number){return this.done('hook')<this.plan.hoists.length?REST:this.rig.height(x);}
 get control(){return controlAt(this.plan);}
 /** Where the lamp in hand should point. */
 get wanted(){return this.light?.hand?aimAt(this.light.hand.lamp):null;}
}
